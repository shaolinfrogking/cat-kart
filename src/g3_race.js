/* ===================== RACE SIMULATION ===================== */
const MAXV = 3.0, ACC = 0.052, OFF_MAX = 1.3, BOOST_MAX = 4.4, REV_MAX = -1.0;
const ITEM_W = { // index = race position 0..4  (rubber-banded odds, back markers get the good stuff)
  vodka:   [4, 4, 3, 2, 1],
  lipstick:[0, 2, 3, 3, 2],
  triple:  [0, 0, 1, 3, 5],
  puff:    [0, 1, 2, 3, 4],
  heel:    [0, 2, 3, 4, 4],
  handbag: [3, 3, 2, 2, 1],
  bags:    [5, 3, 2, 1, 0],
  rail:    [3, 2, 1, 0, 0],
};
const CUPS = {
  gp:   { name: "BIRTHDAY CUP", cpu: [[0.84, 0.86, 0.875, 0.89], [0.86, 0.875, 0.89, 0.905], [0.875, 0.89, 0.905, 0.92]], rubber: 0.08, itemAgg: 0.8 },
  diva: { name: "DIVA CUP",     cpu: [[0.94, 0.955, 0.97, 0.985], [0.95, 0.965, 0.98, 0.995], [0.96, 0.975, 0.99, 1.005]], rubber: 0.12, itemAgg: 1.6 },
  tt:   { name: "TIME TRIAL",   cpu: [[], [], []], rubber: 0, itemAgg: 0 },
};
const POINTS = [10, 7, 5, 3, 1];

const S = {
  mode: "title", cup: "gp", race: 0, T: null, racers: [], objs: [], parts: [], t: 0, raceT: 0,
  points: [0, 0, 0, 0, 0], msgs: [], shake: 0, puffFx: 0, finishT: 0, ghost: null, ghostRec: [],
  camA: 0, camX: 0, camY: 0, autopilot: false, paused: false, lastResults: null, newRec: {},
  stats: { itemsUsed: {}, hitsLanded: 0, hitsTaken: 0, boxes: 0, drifts: 0, rocket: false },
};

function msg(text, col, dur) { S.msgs.push({ text, col: col || "#ffd76a", t: dur || 70, max: dur || 70 }); if (S.msgs.length > 3) S.msgs.shift(); }
function part(x, y, z, vx, vy, vz, col, life, size) { if (S.parts.length < 400) S.parts.push({ x, y, z, vx, vy, vz, col, life, max: life, size: size || 2 }); }
function burst(x, y, z, cols, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * (sp || 1.6); part(x, y, z + Math.random() * 4, Math.cos(a) * s, Math.sin(a) * s, 0.6 + Math.random() * 1.6, cols[i % cols.length], 26 + Math.random() * 20, 2); } }

function mkRacer(id, isPlayer) {
  return { id, P: RACERS[id], isPlayer, x: 0, y: 0, a: 0, v: 0, z: 0, vz: 0, idx: 0, prog: 0, lapMax: 0, lapStart: 0, laps: [],
    finished: false, finishTime: 0, place: 0, item: null, itemN: 0, roulette: 0, spin: 0, spinA: 0, wobble: 0, blind: 0, boost: 0, boostCol: 0,
    inv: 0, drift: 0, dcharge: 0, hopHeld: false, lean: 0, maxV: MAXV, aiLine: 0, aiLineT: 0, aiItemT: 0, lost: 0, offroad: false, air: false,
    gasStart: -1, stall: 0, steerVis: 0, frame: 0, lastHitBy: -1, rescue: 0 };
}

function setupRace(ti) {
  const T = S.T = getTrack(ti);
  S.objs = []; S.parts = []; S.msgs = []; S.t = 0; S.raceT = 0; S.finishT = 0; S.shake = 0; S.puffFx = 0;
  S.ghostRec = []; S.autopilot = S.forceAuto || false; S.newRec = {};
  for (const b of T.boxes) b.t = 0;
  const cup = CUPS[S.cup];
  const ids = S.cup === "tt" ? [0] : [1, 2, 3, 4, 0];   // Cat starts at the back of the grid in a cup
  S.racers = ids.map((id, slot) => {
    const k = mkRacer(id, id === 0);
    const gi = (T.n - 4 - slot * 5 + T.n) % T.n, lat = (slot % 2 ? 1 : -1) * T.roadW * 0.2;
    const p = T.P[gi], a = T.tan[gi];
    k.x = p.x - Math.sin(a) * lat; k.y = p.y + Math.cos(a) * lat; k.a = a; k.idx = gi; k.prog = gi - T.n;
    if (!k.isPlayer) {
      const ci = id - 1; k.maxV = MAXV * cup.cpu[ti][ci]; k.aiLine = (Math.random() - 0.5) * 0.4; k.aiItemT = 80 + Math.random() * 200;
    }
    return k;
  });
  S.player = S.racers.find(r => r.isPlayer);
  if (S.cup === "tt") { S.player.item = "triple"; S.player.itemN = 3; }
  S.ghost = S.cup === "tt" ? loadGhost(ti) : null;
  S.camA = S.player.a; S.camX = S.player.x - Math.cos(S.camA) * CAM_D; S.camY = S.player.y - Math.sin(S.camA) * CAM_D;
  S.stats = { itemsUsed: {}, hitsLanded: 0, hitsTaken: 0, boxes: 0, drifts: 0, rocket: false };
  rankRacers();
}

const trackCache = {};
function getTrack(i) { return trackCache[i] || (trackCache[i] = buildTrack(i)); }

function rankRacers() {
  const arr = S.racers.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.prog - a.prog;
  });
  arr.forEach((k, i) => k.place = i);
  S.order = arr;
}

function pickItem(place, nRacers) {
  if (nRacers <= 1) return "lipstick";
  const pi = Math.round(place * 4 / Math.max(1, nRacers - 1));
  let tot = 0; for (const k in ITEM_W) tot += ITEM_W[k][pi];
  let r = Math.random() * tot;
  for (const k in ITEM_W) { r -= ITEM_W[k][pi]; if (r <= 0) return k; }
  return "vodka";
}

/* ---- input for a racer: player reads controls, CPUs think ---- */
function aiInput(k, T) {
  const n = T.n, look = 7 + Math.floor(Math.max(0, k.v) * 3.2);
  k.aiLineT--;
  if (k.aiLineT <= 0) { k.aiLine = (Math.random() - 0.5) * 0.45; k.aiLineT = 120 + Math.random() * 200; }
  let ti = (k.idx + look) % n;
  let lat = k.aiLine * T.roadW;
  // dodge dropped hazards ahead
  for (const o of S.objs) {
    if (o.kind !== "bags" && o.kind !== "rail") continue;
    const d = Math.hypot(o.x - k.x, o.y - k.y);
    if (d < 70) {
      const a = T.tan[k.idx], olat = (o.x - T.P[k.idx].x) * -Math.sin(a) + (o.y - T.P[k.idx].y) * Math.cos(a);
      if (Math.abs(olat - lat) < 14) lat = olat > 0 ? olat - 18 : olat + 18;
    }
  }
  lat = clamp(lat, -T.roadW * 0.38, T.roadW * 0.38);
  const p = T.P[ti], a = T.tan[ti];
  const tx = p.x - Math.sin(a) * lat, ty = p.y + Math.cos(a) * lat;
  const des = Math.atan2(ty - k.y, tx - k.x);
  const diff = wrapAng(des - k.a);
  let steer = clamp(diff * 2.6, -1, 1);
  if (k.wobble > 0) steer += Math.sin(S.t * 0.2 + k.id) * 0.4;
  // corner speed
  const c = Math.abs(wrapAng(T.tan[(k.idx + 24) % n] - T.tan[(k.idx + 4) % n]));
  const slow = clamp((c - 0.55) * 0.42, 0, 0.42);
  let mv = k.maxV;
  if (!k.isPlayer) {
    const behind = (S.player.prog - k.prog);
    const rb = CUPS[S.cup].rubber;
    mv *= 1 + clamp(behind / 260, -rb * 0.8, rb);
    if (S.player.finished) mv = k.maxV;
  } else mv = MAXV;
  const target = mv * (1 - slow);
  const gas = k.v < target + 0.02;
  const brake = k.v > target + 0.45;
  return { steer, gas, brake: brake && !gas, hop: false, hopHeld: false, item: false, back: false, target: mv };
}

function aiItems(k, T) {
  if (!k.item || k.roulette > 0) return false;
  k.aiItemT -= CUPS[S.cup].itemAgg;
  const it = k.item;
  if (it === "lipstick" || it === "triple") return k.aiItemT < 60 && Math.abs(wrapAng(T.tan[(k.idx + 20) % T.n] - T.tan[k.idx])) < 0.3;
  if (it === "puff") return k.place > 0 && k.aiItemT < 100;
  if (it === "bags" || it === "rail") {
    for (const o of S.racers) if (o !== k && o.prog < k.prog && k.prog - o.prog < 14) return true;
    return k.aiItemT < -200;
  }
  // throwables: someone in front, roughly ahead
  for (const o of S.racers) {
    if (o === k || o.finished) continue;
    const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy);
    if (it === "heel" && o.place === k.place - 1 && k.aiItemT < 120) return true;
    if (d < 110 && d > 10 && Math.abs(wrapAng(Math.atan2(dy, dx) - k.a)) < 0.25 && k.aiItemT < 140) return true;
    if (it === "handbag" && d < 50 && o.prog < k.prog && k.aiItemT < 60) { k._back = true; return true; }
  }
  return k.aiItemT < -260;
}

function useItem(k, back) {
  const it = k.item; if (!it || k.roulette > 0) return;
  const T = S.T;
  S.stats.itemsUsed[it] = (S.stats.itemsUsed[it] || 0) + (k.isPlayer ? 1 : 0);
  const ca = Math.cos(k.a), sa = Math.sin(k.a);
  const spawn = (kind, dir, sp, life) => {
    const a = k.a + (dir < 0 ? Math.PI : 0);
    S.objs.push({ kind, x: k.x + Math.cos(a) * 9, y: k.y + Math.sin(a) * 9, z: 4, vz: 1.2, a, v: sp, life, owner: k.id, age: 0, idx: k.idx, target: null, spin: 0 });
    return S.objs[S.objs.length - 1];
  };
  if (it === "vodka") { spawn("vodka", back ? -1 : 1, back ? 2.8 : Math.max(0, k.v) + 4.0, 120); sfx.throw(); }
  else if (it === "handbag") { spawn("handbag", back ? -1 : 1, back ? 3.0 : Math.max(0, k.v) + 5.0, 150); sfx.throw(); }
  else if (it === "heel") {
    const o = spawn("heel", 1, Math.max(0, k.v) + 4.2, 300);
    o.target = S.order[k.place - 1] ? S.order[k.place - 1].id : null; sfx.throw();
  }
  else if (it === "bags" || it === "rail") {
    const o = { kind: it, x: k.x - ca * 12, y: k.y - sa * 12, z: 0, vz: 0, a: T.tan[k.idx], v: 0, life: 3000, owner: k.id, age: 0 };
    S.objs.push(o); sfx.drop();
  }
  else if (it === "lipstick" || it === "triple") { k.boost = 80; k.boostCol = 2; sfx.boost(); burst(k.x, k.y, 4, ["#ff4f8a", "#ffe24a", "#fff"], 10, 1.2); }
  else if (it === "puff") {
    sfx.puff(); let hit = 0;
    for (const o of S.racers) {
      if (o === k || o.finished) continue;
      if (o.prog > k.prog && o.prog - k.prog < T.n * 0.7) {
        o.blind = 160; o.v *= 0.75; hit++;
        burst(o.x, o.y, 8, ["#ffd2e6", "#ffffff", "#f07ab4"], 16, 1.0);
        if (o.isPlayer) { S.puffFx = 160; msg("POWDERED!", "#ff8cc6"); S.stats.hitsTaken++; }
      }
    }
    if (k.isPlayer) { msg(hit ? "POWDER PUFF! " + hit + " HIT" : "POWDER PUFF!", "#ff8cc6"); S.stats.hitsLanded += hit; }
  }
  if (it === "triple" && k.itemN > 1) k.itemN--; else { k.item = null; k.itemN = 0; }
  if (k.isPlayer && it !== "puff") { const lab = { vodka: "VODKA!", handbag: "HANDBAG!", heel: "STILETTO!", bags: "BAGS DROPPED", rail: "RAIL DROPPED", lipstick: "LIPPY TURBO!", triple: "LIPPY TURBO!" }[it]; if (lab) msg(lab, "#ffffff", 40); }
}

function hitRacer(k, kind, byId) {
  if (k.inv > 0 || k.rescue > 0) return false;
  k.inv = 50; k.drift = 0; k.dcharge = 0; k.boost = 0;
  if (kind === "vodka") { k.wobble = 120; k.v *= 0.5; }
  else if (kind === "rail") { k.spin = 60; k.v *= 0.25; }
  else { k.spin = kind === "bags" ? 44 : 52; k.v *= 0.35; }
  burst(k.x, k.y, 6, kind === "vodka" ? ["#cfe8f4", "#ffffff", "#8fd0ff"] : ["#ffe24a", "#ffffff", "#ff5fa8"], 18, 1.8);
  if (k.isPlayer) {
    S.shake = 14; S.stats.hitsTaken++;
    msg({ vodka: "WOBBLY!", rail: "TANGLED IN THE RAIL!", bags: "BAGGED!", handbag: "HANDBAGGED!", heel: "HEELED!" }[kind] || "OUCH!", "#ff6070");
    sfx.hit();
  } else {
    sfx.hitOther(k);
    if (byId === 0) { S.stats.hitsLanded++; msg("GOTCHA " + k.P.name + "!", "#7dff8a", 50); }
  }
  return true;
}

function stepRacer(k, inp, T) {
  k.frame++;
  if (k.inv > 0) k.inv--;
  if (k.wobble > 0) k.wobble--;
  if (k.blind > 0) k.blind--;
  if (k.boost > 0) k.boost--;
  if (k.rescue > 0) { k.rescue--; k.v = 0; if (k.rescue === 0) k.inv = 60; return; }
  // item roulette
  if (k.roulette > 0) { k.roulette--; if (k.roulette === 0) { k.item = k.pending; k.itemN = k.item === "triple" ? 3 : 1; if (k.isPlayer) sfx.itemGot(); } }
  const surf = surface(T, k.x, k.y);
  k.offroad = surf !== 1 && k.z <= 0;
  k.deep = surf === 2 && k.z <= 0;
  let max = k.isPlayer ? (S.autopilot && S.autoSkill ? MAXV * S.autoSkill : MAXV) : (inp.target || k.maxV);
  if (k.offroad) max = Math.min(max, k.deep ? 0.7 : OFF_MAX);
  if (k.blind > 0) max *= 0.84;
  if (k.wobble > 0) max *= 0.82;
  if (k.boost > 0) max = BOOST_MAX;
  // pads
  for (const pd of T.pads) {
    const dx = k.x - pd.x, dy = k.y - pd.y, f = dx * Math.cos(pd.a) + dy * Math.sin(pd.a), s = -dx * Math.sin(pd.a) + dy * Math.cos(pd.a);
    if (Math.abs(f) < 9 && Math.abs(s - pd.lat) < pd.w / 2 && k.z <= 0.5) {
      if (pd.type === "boost" && k.boost < 50) { k.boost = 60; k.boostCol = 1; if (k.isPlayer) sfx.boost(); }
      if (pd.type === "jump" && k.v > 1.2 && k.vz <= 0) { k.vz = 3.0; k.z = 1; k.jumped = true; if (k.isPlayer) sfx.jump(); }
    }
  }
  if (k.stall > 0) { k.stall--; k.v *= 0.8; k.spinA += 0.2; }
  else if (k.spin > 0) {
    k.spin--; k.v *= 0.95; k.spinA += 0.42;
    if (k.spin === 0) k.spinA = 0;
  } else {
    if (inp.gas) { if (k.v < max) k.v = Math.min(max, k.v + ACC * (k.v < 1.2 ? 1.5 : 1)); else k.v = Math.max(max, k.v - 0.07); }
    else if (inp.brake) { k.v = Math.max(REV_MAX, k.v - (k.v > 0 ? 0.13 : 0.04)); }
    else { k.v *= 0.985; if (Math.abs(k.v) < 0.03) k.v = 0; if (k.v > max) k.v = Math.max(max, k.v - 0.07); }
    if (k.boost > 0) k.v = Math.max(k.v, max * 0.98);
    const sf = clamp(Math.abs(k.v) / 1.3, 0, 1) * (k.v < 0 ? -1 : 1);
    let steer = inp.steer;
    if (k.wobble > 0) steer += Math.sin(k.frame * 0.22) * 0.55;
    // hop & drift
    if (inp.hop && k.z <= 0 && k.v > 0.6) { k.vz = 1.15; k.z = 0.5; k.hopHeld = true; if (k.isPlayer) sfx.hop(); }
    if (!inp.hopHeld) k.hopHeld = false;
    if (k.drift) {
      if (!inp.hopHeld || k.v < 1.1 || k.deep) {
        // release: mini-turbo
        if (k.dcharge >= 110) { k.boost = 75; k.boostCol = 3; if (k.isPlayer) { sfx.boost(); msg("SUPER TURBO!", "#ffa040", 40); } }
        else if (k.dcharge >= 50) { k.boost = 40; k.boostCol = 4; if (k.isPlayer) sfx.boost(); }
        k.drift = 0; k.dcharge = 0;
      } else {
        const d = k.drift;
        k.a += (0.027 * d + 0.022 * steer) * sf;
        const inward = steer * d;
        if (!k.offroad) k.dcharge += inward > 0.3 ? 1.9 : inward < -0.3 ? 0.7 : 1.2;
        k.v = k.v > max ? Math.max(max, k.v - 0.06) : k.v - 0.004;
        if (k.isPlayer && k.dcharge >= 50 && k.dcharge - 1.9 < 50) sfx.charge(0);
        if (k.isPlayer && k.dcharge >= 110 && k.dcharge - 1.9 < 110) sfx.charge(1);
      }
    } else {
      k.a += steer * 0.052 * sf;
    }
    if (k.z <= 0 && k.vz <= 0 && k.landed && k.hopHeld && Math.abs(steer) > 0.35 && k.v > 1.5 && !k.drift) {
      k.drift = steer > 0 ? 1 : -1; k.dcharge = 0; if (k.isPlayer) S.stats.drifts++;
    }
    k.steerVis = lerp(k.steerVis, k.drift ? k.drift * 1.6 + steer * 0.4 : steer, 0.3);
  }
  // vertical
  k.landed = false;
  if (k.z > 0 || k.vz > 0) { k.z += k.vz; k.vz -= k.jumped ? 0.16 : 0.27; if (k.z <= 0) { k.z = 0; k.vz = 0; k.landed = true; if (k.jumped) { k.jumped = false; if (k.isPlayer) sfx.land(); } } }
  // move (drifting slides a touch to the outside)
  let mx = Math.cos(k.a) * k.v, my = Math.sin(k.a) * k.v;
  if (k.drift) { const s = -k.drift * 0.32 * clamp(k.v / 3, 0, 1); mx += -Math.sin(k.a) * s; my += Math.cos(k.a) * s; }
  k.x = clamp(k.x + mx, 6, TEX - 6); k.y = clamp(k.y + my, 6, TEX - 6);
  // progress tracking
  const ni = nearestIdx(T, k.x, k.y, k.idx, 14);
  let dlt = ni - k.idx; if (dlt > T.n / 2) dlt -= T.n; if (dlt < -T.n / 2) dlt += T.n;
  k.prog += dlt; k.idx = ni;
  const far = Math.hypot(T.P[ni].x - k.x, T.P[ni].y - k.y);
  if (k.deep) k.lost += 3; else if (far > 60) k.lost++; else k.lost = 0;
  if (k.lost > (k.isPlayer ? 90 : 40)) {   // rescued back onto the road
    const gi = nearestIdx(T, k.x, k.y, -1, -1);
    let d2 = gi - k.idx; if (d2 > T.n / 2) d2 -= T.n; if (d2 < -T.n / 2) d2 += T.n;
    k.prog += d2; k.idx = gi;
    k.x = T.P[gi].x; k.y = T.P[gi].y; k.a = T.tan[gi]; k.v = 0; k.lost = 0; k.rescue = 40; k.spin = 0; k.drift = 0;
    if (k.isPlayer) { msg(T.def.theme === "sea" ? "SPLASH! FISHED OUT" : "BACK ON TRACK", "#9fe8ff", 50); sfx.land(); }
  }
  // effects
  if (k.offroad && Math.abs(k.v) > 0.6 && (k.frame & 3) === 0) part(k.x - Math.cos(k.a) * 5, k.y - Math.sin(k.a) * 5, 1, -Math.cos(k.a) * 0.3 + rnd(-0.3, 0.3), -Math.sin(k.a) * 0.3 + rnd(-0.3, 0.3), 0.8, T.def.theme === "sea" ? "#f6e4a8" : T.def.theme === "city" ? "#c8c4d0" : "#8a5ab0", 18, 2);
  if (k.boost > 0 && (k.frame & 1) === 0) part(k.x - Math.cos(k.a) * 7, k.y - Math.sin(k.a) * 7, 3, -Math.cos(k.a) * 0.5, -Math.sin(k.a) * 0.5, 0.2, k.boostCol === 2 ? "#ff4f8a" : k.boostCol === 3 ? "#ffa040" : k.boostCol === 4 ? "#6fd8ff" : "#ffe24a", 14, 3);
  if (k.drift && (k.frame & 1) === 0) {
    const sc = k.dcharge >= 110 ? "#ffa040" : k.dcharge >= 50 ? "#6fd8ff" : "#e8e8f0";
    for (const s of [-1, 1]) part(k.x - Math.cos(k.a) * 6 - Math.sin(k.a) * s * 5, k.y - Math.sin(k.a) * 6 + Math.cos(k.a) * s * 5, 1, rnd(-0.3, 0.3), rnd(-0.3, 0.3), 0.9, sc, 12, 2);
  }
}

function lapCheck(k) {
  const T = S.T, lapNow = Math.floor(k.prog / T.n);
  if (lapNow > k.lapMax) {
    k.lapMax = lapNow;
    if (lapNow >= 1) { k.laps.push(S.raceT - k.lapStart); k.lapStart = S.raceT; }
    if (lapNow >= LAPS && !k.finished) {
      k.finished = true; k.finishTime = S.raceT;
      if (k.isPlayer) onPlayerFinish();
    } else if (k.isPlayer && lapNow >= 1) {
      if (lapNow === LAPS - 1) { msg("FINAL LAP!", "#ff8cc6", 90); sfx.finalLap(); } else { msg("LAP " + (lapNow + 1), "#ffd76a", 70); sfx.lap(); }
    }
  }
}

function collideKarts() {
  const R = S.racers;
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j]; if (Math.abs(a.z - b.z) > 6) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 8.5 && d > 0.01) {
      const push = (8.5 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      if (a.boost > 0 && b.boost <= 0) b.v *= 0.8; else if (b.boost > 0 && a.boost <= 0) a.v *= 0.8; else { a.v *= 0.97; b.v *= 0.97; }
      if ((a.isPlayer || b.isPlayer) && (S.t & 7) === 0) sfx.bump();
    }
  }
}

function stepObjects() {
  const T = S.T;
  for (const o of S.objs) {
    o.age++; o.life--;
    if (o.kind === "vodka" || o.kind === "handbag" || o.kind === "heel") {
      if (o.kind === "heel" && o.target !== null) {
        const tk = S.racers.find(r => r.id === o.target);
        if (tk && !tk.finished) { const des = Math.atan2(tk.y - o.y, tk.x - o.x); o.a += clamp(wrapAng(des - o.a), -0.09, 0.09); }
      } else {
        // thrown items hold the lane they were thrown in and follow the road round bends
        const ni = nearestIdx(T, o.x, o.y, o.idx || 0, 10); o.idx = ni;
        const back = Math.cos(o.a - T.tan[ni]) < 0;
        if (o.lat === undefined) { const p = T.P[ni], a = T.tan[ni]; o.lat = clamp((o.x - p.x) * -Math.sin(a) + (o.y - p.y) * Math.cos(a), -T.roadW * 0.4, T.roadW * 0.4); }
        const j = (ni + (back ? -5 : 5) + T.n) % T.n, a2 = T.tan[j];
        const tx = T.P[j].x - Math.sin(a2) * o.lat, ty = T.P[j].y + Math.cos(a2) * o.lat;
        o.a += clamp(wrapAng(Math.atan2(ty - o.y, tx - o.x) - o.a), -0.1, 0.1);
      }
      o.x += Math.cos(o.a) * o.v; o.y += Math.sin(o.a) * o.v; o.spin += 0.4;
      o.z += o.vz; o.vz -= 0.15; if (o.z < 1) { o.z = 1; o.vz = Math.abs(o.vz) * 0.5; }
      if (o.x < 0 || o.y < 0 || o.x > TEX || o.y > TEX) o.life = 0;
    }
    if (o.life <= 0) continue;
    for (const k of S.racers) {
      if (k.finished && !k.isPlayer) continue;
      if (o.owner === k.id && o.age < 30) continue;
      if (k.z > 7) continue;
      let hit;
      if (o.kind === "rail") {
        const ux = -Math.sin(o.a), uy = Math.cos(o.a), dx = k.x - o.x, dy = k.y - o.y;
        const along = clamp(dx * ux + dy * uy, -13, 13);
        hit = Math.hypot(dx - ux * along, dy - uy * along) < 6;
      } else hit = Math.hypot(k.x - o.x, k.y - o.y) < (o.kind === "bags" ? 7 : 7.5);
      if (hit) { if (hitRacer(k, o.kind, o.owner) || o.kind !== "rail") o.life = 0; if (o.life <= 0) break; }
    }
  }
  // projectiles destroy dropped hazards
  for (const a of S.objs) if (a.life > 0 && (a.kind === "vodka" || a.kind === "handbag" || a.kind === "heel"))
    for (const b of S.objs) if (b.life > 0 && b !== a && (b.kind === "bags" || b.kind === "rail") && Math.hypot(a.x - b.x, a.y - b.y) < 9) { a.life = 0; b.life = 0; burst(b.x, b.y, 4, ["#ffffff", "#ff5fa8", "#f4c64a"], 12, 1.4); }
  S.objs = S.objs.filter(o => { if (o.life <= 0 && o.kind === "vodka") burst(o.x, o.y, 3, ["#cfe8f4", "#ffffff"], 6, 1); return o.life > 0; });
  // item boxes
  for (const b of T.boxes) {
    if (b.t > 0) { b.t--; continue; }
    for (const k of S.racers) {
      if (Math.hypot(k.x - b.x, k.y - b.y) < 8.5 && k.z < 8) {
        b.t = 200; burst(b.x, b.y, 6, ["#ff5fa8", "#f4c64a", "#8fe8ff", "#ffffff"], 14, 1.6);
        if (!k.item && k.roulette <= 0) {
          k.pending = pickItem(k.place, S.racers.length); k.roulette = k.isPlayer ? 66 : 40;
          if (k.isPlayer) { sfx.box(); S.stats.boxes++; }
        } else if (k.isPlayer) sfx.box();
        break;
      }
    }
  }
  // particles
  for (const p of S.parts) { p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vz -= 0.08; if (p.z < 0) { p.z = 0; p.vz *= -0.3; } p.life--; }
  S.parts = S.parts.filter(p => p.life > 0);
}

function readPlayerInput() {
  const steer = (inputs.right() ? 1 : 0) - (inputs.left() ? 1 : 0);
  return { steer, gas: inputs.gas(), brake: inputs.brake(), hop: inputs.hopPressed, hopHeld: inputs.hop(), item: inputs.itemPressed, back: inputs.itemBack || inputs.brake() };
}

function stepRace() {
  const T = S.T; S.t++;
  const pl = S.player;
  if (S.mode === "countdown") {
    const inp = readPlayerInput();
    if (inp.gas) { if (pl.gasStart < 0) pl.gasStart = S.t; } else pl.gasStart = -1;
    if (S.t === 1 || S.t === 61 || S.t === 121) sfx.count();
    if (S.t >= 180) {
      S.mode = "race"; S.raceT = 0; sfx.go(); msg("GO!", "#7dff8a", 50);
      if (pl.gasStart > 0 && pl.gasStart >= 128 && pl.gasStart <= 168) { pl.boost = 70; pl.boostCol = 1; pl.v = 2.5; S.stats.rocket = true; msg("ROCKET START!", "#ffa040", 60); sfx.boost(); }
      else if (pl.gasStart > 0 && pl.gasStart < 100) { pl.stall = 45; msg("TOO EAGER!", "#ff6070", 50); }
      for (const k of S.racers) if (!k.isPlayer && Math.random() < 0.4) { k.boost = 40; k.boostCol = 1; }
    }
    updateCamera(true);
    stepObjects();
    return;
  }
  S.raceT++;
  for (const k of S.racers) {
    let inp;
    if (k.isPlayer && !k.finished && !S.autopilot) inp = readPlayerInput();
    else {
      inp = aiInput(k, T);
      if (k.isPlayer && S.autopilot) inp.target = MAXV * (S.autoSkill || 1) * (inp.target / MAXV);
      if (!k.isPlayer || S.autopilot) { const ui = aiItems(k, T); if (ui && (!k.isPlayer || !k.finished)) { useItem(k, !!k._back); k._back = false; k.aiItemT = 60 + Math.random() * 220; } }
    }
    if (k.isPlayer && !k.finished && !S.autopilot && inp.item) useItem(k, inp.back);
    stepRacer(k, inp, T);
    lapCheck(k);
  }
  collideKarts();
  stepObjects();
  rankRacers();
  if (S.cup === "tt" && !pl.finished && (S.raceT & 1) === 0) S.ghostRec.push(Math.round(pl.x * 10), Math.round(pl.y * 10), Math.round(pl.a * 100));
  updateCamera(false);
  if (S.shake > 0) S.shake--;
  if (S.puffFx > 0) S.puffFx--;
  if (S.mode === "finished") {
    S.finishT++;
    if (S.finishT === 200) showRaceResults();
  }
}

function updateCamera(snap) {
  const pl = S.player;
  const targetA = pl.a + (pl.spin > 0 ? 0 : 0) + (pl.drift ? pl.drift * 0.12 : 0);
  if (snap) S.camA = targetA; else S.camA += wrapAng(targetA - S.camA) * (pl.spin > 0 ? 0.06 : 0.2);
  const cd = CAM_D + (pl.boost > 0 ? 4 : 0);
  S.camX = pl.x - Math.cos(S.camA) * cd; S.camY = pl.y - Math.sin(S.camA) * cd;
}

function onPlayerFinish() {
  S.mode = "finished"; S.finishT = 0;
  const pl = S.player;
  // estimate finish times for anyone still racing (used for results when they haven't crossed yet)
  const place = S.racers.filter(r => r.finished).length;
  const ord = ["1ST", "2ND", "3RD", "4TH", "5TH"][place - 1] || "";
  if (S.cup === "tt") { msg("FINISH! " + fmtTime(pl.finishTime), "#ffd76a", 200); }
  else msg("FINISH! " + ord + " PLACE", place === 1 ? "#ffd76a" : "#ffffff", 200);
  if (place <= 3) sfx.win(); else sfx.lose();
}

function fmtTime(fr) {
  if (fr == null || !isFinite(fr)) return "--:--.--";
  const s = fr / 60, m = Math.floor(s / 60), ss = s - m * 60;
  return m + ":" + (ss < 10 ? "0" : "") + ss.toFixed(2);
}
