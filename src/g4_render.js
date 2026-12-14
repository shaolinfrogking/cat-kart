/* ===================== RENDERING ===================== */
const GH = H - HOR;
const groundImg = ctx.createImageData(W, GH);
const gbuf = new Uint32Array(groundImg.data.buffer);
const PANO = 1340;
let fogCol = [0, 0, 0];

function drawSky() {
  const T = S.T, sky = T.sky;
  let ox = ((S.camA / (Math.PI * 2)) * PANO) % 1024; if (ox < 0) ox += 1024;
  ox = Math.floor(ox);
  ctx.drawImage(sky, -ox, 0);
  if (1024 - ox < W) ctx.drawImage(sky, 1024 - ox, 0);
}

function drawGround() {
  const T = S.T, tex = T.tex, out = T.outside;
  const ca = Math.cos(S.camA), sa = Math.sin(S.camA);
  const cx0 = S.camX, cy0 = S.camY;
  const hz = fogCol;
  for (let r = 0; r < GH; r++) {
    const z = CAM_H * FOCAL / (r + 0.6);
    const sc = z / FOCAL;
    const dx = -sa * sc, dy = ca * sc;
    let wx = cx0 + ca * z - dx * (W / 2), wy = cy0 + sa * z - dy * (W / 2);
    const row = r * W;
    for (let x = 0; x < W; x++) {
      const u = wx | 0, v = wy | 0;
      gbuf[row + x] = (u >= 0 && v >= 0 && u < TEX && v < TEX) ? tex[(v << 10) | u] : out;
      wx += dx; wy += dy;
    }
    if (r < 16) { // distance haze to hide far-row shimmer
      const f = (16 - r) / 16 * 0.75, nf = 1 - f, hr = hz[0] * f, hg = hz[1] * f, hb = hz[2] * f;
      for (let x = 0; x < W; x++) {
        const c = gbuf[row + x];
        gbuf[row + x] = 0xff000000 | ((((c >> 16) & 255) * nf + hb) << 16) | ((((c >> 8) & 255) * nf + hg) << 8) | (((c & 255) * nf + hr) | 0);
      }
    }
  }
  ctx.putImageData(groundImg, 0, HOR + (S.shake > 0 ? (S.shake & 1) : 0));
}

function project(x, y) {
  const dx = x - S.camX, dy = y - S.camY, ca = Math.cos(S.camA), sa = Math.sin(S.camA);
  const f = dx * ca + dy * sa; if (f < 3) return null;
  const s = -dx * sa + dy * ca;
  const sc = FOCAL / f;
  return { f, sx: W / 2 + s * sc, sy: HOR + CAM_H * sc, sc };
}

const SCEN_W = { palm: 20, umbrella: 17, lamp: 6, neonlamp: 6, sale: 22, cocktail: 22, bunting: 22, tyres: 12 };

function drawSprites() {
  const T = S.T, list = [];
  const add = (x, y, z, img, ww, extra) => { const p = project(x, y); if (!p || p.f > 900) return; const w = ww * p.sc; if (w < 1) return; list.push(Object.assign({ p, img, w, z }, extra || {})); };
  for (const s of T.scen) add(s.x, s.y, 0, SPR.scen[s.k], SCEN_W[s.k]);
  const bf = Math.floor(S.t / 8) % 4;
  for (const b of T.boxes) if (b.t <= 0) add(b.x, b.y, 3 + Math.sin(S.t * 0.08 + b.x) * 1.2, SPR.box[(bf + Math.floor(b.x)) % 4], 6.2, { shadow: true });
  for (const o of S.objs) add(o.x, o.y, o.z, SPR.icon[o.kind], o.kind === "rail" ? 11 : o.kind === "bags" ? 7 : 5.5, { rot: (o.kind === "vodka" || o.kind === "handbag" || o.kind === "heel") ? o.spin : 0, shadow: true });
  for (const k of S.racers) {
    const rel = wrapAng(k.a - S.camA);
    let lean = clamp(Math.round(k.steerVis * 1.3 + rel * 2.4), -2, 2);
    const f = (Math.abs(k.v) > 0.2 && (k.frame >> 2) & 1) ? 1 : 0;
    add(k.x, k.y, k.z, SPR.kart[k.id][lean + "_" + f], 8, { rot: k.spinA, kart: k, shadow: true, flash: k.inv > 0 && (k.inv >> 2) & 1, alpha: k.rescue > 0 ? 0.5 : 1 });
  }
  if (S.ghost && S.mode !== "countdown") {
    const gi = Math.min(Math.floor(S.raceT / 2), Math.floor(S.ghost.length / 3) - 1) * 3;
    if (gi >= 0) add(S.ghost[gi] / 10, S.ghost[gi + 1] / 10, 0, SPR.kart[0]["0_" + ((S.t >> 2) & 1)], 8, { alpha: 0.4 });
  }
  for (const p of S.parts) { const pp = project(p.x, p.y); if (pp && pp.f < 600) list.push({ p: pp, part: p, z: p.z }); }
  list.sort((a, b) => b.p.f - a.p.f);
  for (const s of list) {
    const { p } = s;
    if (s.part) { const sz = Math.max(1, Math.round(s.part.size * p.sc * 0.35)); ctx.globalAlpha = clamp(s.part.life / s.part.max * 1.5, 0, 1); ctx.fillStyle = s.part.col; ctx.fillRect(Math.round(p.sx - sz / 2), Math.round(p.sy - s.z * p.sc - sz), sz, sz); ctx.globalAlpha = 1; continue; }
    const w = Math.max(1, Math.round(s.w)), h = Math.max(1, Math.round(s.w * s.img.height / s.img.width));
    const x = Math.round(p.sx - w / 2), y = Math.round(p.sy - h - s.z * p.sc);
    if (y > H || x > W || x + w < 0) continue;
    if (s.shadow) { ctx.fillStyle = "rgba(0,0,0,0.35)"; const sw = Math.round(w * 0.8), sh = Math.max(1, Math.round(w * 0.14)); ctx.fillRect(Math.round(p.sx - sw / 2), Math.round(p.sy - sh / 2), sw, sh); }
    if (s.alpha !== undefined) ctx.globalAlpha = s.alpha;
    if (s.flash) ctx.globalAlpha = 0.45;
    if (s.rot) { ctx.save(); ctx.translate(Math.round(p.sx), Math.round(y + h / 2)); ctx.rotate(s.rot); ctx.drawImage(s.img, -w / 2, -h / 2, w, h); ctx.restore(); }
    else ctx.drawImage(s.img, x, y, w, h);
    ctx.globalAlpha = 1;
    if (s.kart && !s.kart.isPlayer && p.f < 260 && S.mode !== "countdown") {
      const k = s.kart;
      text(ctx, k.P.name, Math.round(p.sx), y - 9, k.P.css === "#1c1a22" ? "#e8b43c" : "#ffffff", 1, "c");
      if (k.blind > 0) { ctx.fillStyle = "rgba(255,210,230,0.8)"; ctx.fillRect(x - 2, y + 2, w + 4, Math.round(h * 0.4)); }
    }
  }
}

/* ---------- HUD ---------- */
let minimap = null;
function buildMinimap(T) {
  const sz = 58, [c, g] = mkCanvas(sz, sz);
  let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
  for (const p of T.P) { mnx = Math.min(mnx, p.x); mny = Math.min(mny, p.y); mxx = Math.max(mxx, p.x); mxy = Math.max(mxy, p.y); }
  const s = (sz - 8) / Math.max(mxx - mnx, mxy - mny);
  const ox = (sz - (mxx - mnx) * s) / 2, oy = (sz - (mxy - mny) * s) / 2;
  const tr = (x, y) => [ox + (x - mnx) * s, oy + (y - mny) * s];
  g.fillStyle = "rgba(10,8,20,0.55)"; g.fillRect(0, 0, sz, sz);
  g.lineJoin = "round"; g.lineWidth = 4; g.strokeStyle = "#101018"; g.beginPath();
  T.P.forEach((p, i) => { const [x, y] = tr(p.x, p.y); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke();
  g.lineWidth = 2; g.strokeStyle = "#d8d4e4"; g.stroke();
  const [sx, sy] = tr(T.P[0].x, T.P[0].y); g.fillStyle = "#ffffff"; g.fillRect(Math.round(sx) - 2, Math.round(sy) - 1, 4, 2);
  minimap = { c, tr, ti: T.ti };
}

const ORD = ["1ST", "2ND", "3RD", "4TH", "5TH"];
const ORD_COL = ["#ffd76a", "#dfe6ee", "#e39a5a", "#c8b8d8", "#c8b8d8"];
function drawHUD() {
  const pl = S.player, T = S.T;
  // portrait + position
  ctx.fillStyle = "#e8b43c"; ctx.fillRect(3, 3, 30, 32); ctx.fillStyle = "#16141c"; ctx.fillRect(4, 4, 28, 30);
  ctx.drawImage(SPR.portrait, 5, 5);
  if (S.cup !== "tt") {
    textO(ctx, ORD[pl.place], 37, 6, ORD_COL[pl.place], 2);
    text(ctx, "/" + S.racers.length, 37, 24, "#ffffff", 1);
  } else {
    textO(ctx, "TIME", 37, 6, "#9fe8ff", 1); textO(ctx, "TRIAL", 37, 16, "#9fe8ff", 1);
  }
  // lap + time
  const lap = clamp(pl.lapMax + 1, 1, LAPS);
  textO(ctx, "LAP " + lap + "/" + LAPS, W / 2, 5, lap === LAPS ? "#ff8cc6" : "#ffffff", 1, "c");
  textO(ctx, fmtTime(pl.finished ? pl.finishTime : S.raceT), W / 2, 15, "#ffd76a", 1, "c");
  const best = getRec().race[(S.cup === "tt" ? "tt" : S.cup) + T.ti];
  if (best) text(ctx, "BEST " + fmtTime(best), W / 2, 25, "#9fe8ff", 1, "c");
  // item slot
  const ix = W - 34, iy = 3;
  ctx.fillStyle = "#e8b43c"; ctx.fillRect(ix, iy, 31, 31); ctx.fillStyle = "#1a1224"; ctx.fillRect(ix + 2, iy + 2, 27, 27);
  let ic = null;
  if (pl.roulette > 0) ic = ITEM_KEYS[Math.floor(S.t / 4) % ITEM_KEYS.length];
  else if (pl.item) ic = pl.item;
  if (ic) ctx.drawImage(SPR.icon[ic], ix + 3, iy + 3, 25, 25);
  if (pl.item === "triple" && pl.itemN > 1) textO(ctx, "×" + pl.itemN, ix + 30, iy + 24, "#ffffff", 1, "r");
  if (pl.item && pl.roulette <= 0) text(ctx, ITEMS[pl.item].label, W - 3, iy + 34, "#ffd76a", 1, "r");
  // minimap
  if (!minimap || minimap.ti !== T.ti) buildMinimap(T);
  const mx = 3, my = 40;
  ctx.drawImage(minimap.c, mx, my);
  for (const k of S.racers.slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0))) {
    const [x, y] = minimap.tr(k.x, k.y);
    ctx.drawImage(SPR.dot[k.id], Math.round(mx + x - 3), Math.round(my + y - 3));
  }
  // speed / drift charge bar (bottom center, small)
  const spd = clamp(Math.abs(pl.v) / BOOST_MAX, 0, 1);
  ctx.fillStyle = "rgba(10,8,20,0.6)"; ctx.fillRect(W / 2 - 31, H - 9, 62, 6);
  ctx.fillStyle = pl.boost > 0 ? "#ff8a3a" : "#7dff8a"; ctx.fillRect(W / 2 - 30, H - 8, Math.round(60 * spd), 4);
  if (pl.drift) { const c = pl.dcharge >= 110 ? "#ffa040" : pl.dcharge >= 50 ? "#6fd8ff" : "#e8e8f0"; ctx.fillStyle = c; ctx.fillRect(W / 2 - 30, H - 12, Math.round(60 * clamp(pl.dcharge / 110, 0, 1)), 2); }
  // wrong way
  const tdot = Math.cos(pl.a - T.tan[pl.idx]);
  if (S.mode === "race" && tdot < -0.4 && Math.abs(pl.v) > 0.4 && (S.t >> 4) & 1) textO(ctx, "WRONG WAY!", W / 2, 58, "#ff6070", 2, "c");
  // countdown
  if (S.mode === "countdown") {
    const n = 3 - Math.floor(S.t / 60);
    if (n >= 1) { const sc = 4 + ((S.t % 60) < 8 ? 1 : 0); textO(ctx, String(n), W / 2, 70, ["#7dff8a", "#ffd76a", "#ff6070"][n - 1], sc, "c"); }
    if (S.t < 110) {
      ctx.fillStyle = "rgba(10,6,20,0.75)"; ctx.fillRect(0, 150, W, 34);
      textO(ctx, (S.cup === "tt" ? "TIME TRIAL" : CUPS[S.cup].name + "  RACE " + (S.race + 1) + "/3"), W / 2, 155, "#ff8cc6", 1, "c");
      textO(ctx, T.name, W / 2, 167, "#ffd76a", 1, "c");
    }
    if (S.t > 100 && S.t < 175) text(ctx, "HOLD GAS ON 1 FOR A ROCKET START", W / 2, H - 22, "#9fe8ff", 1, "c");
  }
  // messages
  let my2 = 84;
  for (const m of S.msgs) {
    const a = clamp(m.t / 15, 0, 1); ctx.globalAlpha = a;
    const sc = m.text.length > 16 ? 1 : 2;
    textO(ctx, m.text, W / 2, my2, m.col, sc, "c");
    ctx.globalAlpha = 1; my2 += sc * 10 + 4; m.t--;
  }
  S.msgs = S.msgs.filter(m => m.t > 0);
  // powder puff blindness
  if (S.puffFx > 0) {
    const a = clamp(S.puffFx / 60, 0, 1) * 0.85;
    ctx.globalAlpha = a;
    for (let i = 0; i < 9; i++) { const x = (i * 71 + 30) % W, y = 70 + (i * 37) % 120, r = 30 + (i * 13) % 26; ctx.fillStyle = i % 2 ? "#ffd2e6" : "#f7b6d4"; ctx.fillRect(x - r, y - r / 2, r * 2, r); ctx.fillRect(x - r / 2, y - r, r, r * 2); }
    ctx.globalAlpha = 1;
  }
  // boost speed lines
  if (pl.boost > 0) {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 6; i++) { const y = HOR + 20 + ((i * 47 + S.t * 9) % 130); ctx.fillRect(i % 2 ? 2 : W - 30, y, 28, 1); }
  }
  if (S.paused) { ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, W, H); textO(ctx, "PAUSED", W / 2, 90, "#ffd76a", 2, "c"); text(ctx, useTouch ? "TAP TO RESUME" : "P TO RESUME", W / 2, 116, "#ffffff", 1, "c"); }
  if (audio.muted && !useTouch) text(ctx, "MUTED", 3, 101, "#ff8cc6", 1);
}

function render() {
  const T = S.T;
  if (!T) { ctx.fillStyle = "#0d1524"; ctx.fillRect(0, 0, W, H); return; }
  fogCol = T.def.theme === "sea" ? [196, 236, 255] : T.def.theme === "city" ? [252, 200, 120] : [74, 30, 108];
  drawSky();
  drawGround();
  drawSprites();
  drawHUD();
}
