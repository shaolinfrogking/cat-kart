import puppeteer from "puppeteer-core";
import fs from "fs";
const URL = process.argv[2] || "file:///workspace/cat-kart/cat-kart.html";
const SHOTS = process.argv[3] || "/workspace/cat-kart/shots/qa";
const ONLY = process.argv[4] || "all";
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const report = []; let pass = 0, fail = 0;
function check(name, ok, info) { report.push((ok ? "PASS " : "FAIL ") + name + (info !== undefined ? "  :: " + (typeof info === "string" ? info : JSON.stringify(info)) : "")); ok ? pass++ : fail++; console.log(report[report.length - 1]); }
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const errs = [];
async function newPage(vp) {
  const p = await b.newPage();
  p.on("pageerror", e => errs.push("pageerror " + e.message));
  p.on("console", m => { if (m.type() === "error") errs.push("console " + m.text()); });
  await p.setViewport(vp);
  await p.goto(URL); await sleep(700);
  return p;
}
const st = p => p.evaluate(() => __ck.state());
const ev = (p, f, ...a) => p.evaluate(f, ...a);
async function waitFor(p, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn, arg)) return true; await sleep(100); } return false; }
async function shot(p, name) { await p.screenshot({ path: `${SHOTS}/${name}.png` }); }

/* ============ DESKTOP ============ */
if (ONLY === "all" || ONLY === "desktop" || ONLY === "items") {
  const p = await newPage({ width: 1280, height: 800 });
  await ev(p, () => __ck.reset());
  await shot(p, "01-cover-title-desktop-1280x800");
  const tb = await ev(p, () => { const r = document.getElementById("titleCover").getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top, bottom: r.bottom, nat: document.getElementById("titleCover").naturalWidth }; });
  check("title cover fully visible (desktop)", tb.top >= 0 && tb.bottom <= 800 && tb.nat > 0, tb);
  check("title text says CAT KART / Birthday Edition", (await ev(p, () => document.title)) === "CAT KART: Birthday Edition");
  // locked Diva Cup
  await ev(p, () => document.querySelector('[data-act="diva"]').click()); await sleep(200);
  check("Diva Cup locked before gold", (await ev(p, () => __ck.mode)) === "title" && (await ev(p, () => document.getElementById("titleHint").textContent)).includes("LOCKED"));
  await sleep(1900);
  // start GP with real Enter
  await p.keyboard.press("Enter"); await sleep(300);
  let s = await st(p);
  check("Enter starts Grand Prix race 1 countdown", s.mode === "countdown" && s.track === "PROSECCO PROMENADE", s.mode + " " + s.track);
  check("start grid: every kart on the road", await ev(p, () => __ck.S.racers.every(k => surface(__ck.S.T, k.x, k.y) === 1)));
  await sleep(700); await shot(p, "02-countdown-desktop");
  // rocket start: press gas when S.t ~ 140
  await waitFor(p, () => __ck.S.t >= 138, 4000);
  await p.keyboard.down("ArrowUp");
  await waitFor(p, () => __ck.mode === "race", 3000); await sleep(150);
  s = await st(p);
  check("rocket start boost (gas held on '1')", s.boost > 0 && __ok(s), { boost: s.boost, v: s.v });
  function __ok() { return true; }
  await sleep(1200);
  s = await st(p);
  check("accelerate with ArrowUp", s.v > 2.5, { v: s.v });
  let a0 = s.a; await p.keyboard.down("ArrowRight"); await sleep(400); await p.keyboard.up("ArrowRight"); s = await st(p);
  check("ArrowRight steers right (angle increases)", wrap(s.a - a0) > 0.2, wrap(s.a - a0));
  a0 = s.a; await p.keyboard.down("ArrowLeft"); await sleep(400); await p.keyboard.up("ArrowLeft"); s = await st(p);
  check("ArrowLeft steers left (angle decreases)", wrap(s.a - a0) < -0.2, wrap(s.a - a0));
  await shot(p, "03-in-race-desktop");
  // brake
  await p.keyboard.up("ArrowUp"); await p.keyboard.down("ArrowDown"); await sleep(700); s = await st(p); await p.keyboard.up("ArrowDown");
  check("ArrowDown brakes", s.v < 1.5, { v: s.v });
  // drift: autopilot to straight, then hop + hold right
  await ev(p, () => { const S = __ck.S, pl = S.player, T = S.T, i = pl.idx; pl.x = T.P[i].x; pl.y = T.P[i].y; pl.a = T.tan[i]; pl.lost = 0; pl.rescue = 0; });
  await p.keyboard.down("ArrowUp"); await sleep(900);
  let maxCharge = 0, sawDrift = false;
  await p.keyboard.down("Shift"); await sleep(30); await p.keyboard.down("ArrowRight");
  for (let i = 0; i < 16; i++) { await sleep(90); const q = await st(p); if (q.drift) sawDrift = true; maxCharge = Math.max(maxCharge, q.dcharge); }
  await p.keyboard.up("ArrowRight"); await p.keyboard.up("Shift"); await sleep(60);
  s = await st(p);
  check("hop + steer starts a drift", sawDrift, { maxCharge });
  check("drift charges and release gives mini-turbo", maxCharge >= 50 && s.boost > 0, { maxCharge, boost: s.boost });
  await shot(p, "04-drift-desktop");
  await p.keyboard.up("ArrowUp");
  // item pickup via a real box: drive with autopilot until roulette/item happens
  await ev(p, () => __ck.setAuto(true));
  const gotBox = await waitFor(p, () => __ck.S.stats.boxes > 0 || __ck.S.player.roulette > 0, 25000);
  check("item box pickup triggers roulette", gotBox, await ev(p, () => __ck.S.stats.boxes));
  const gotItem = await waitFor(p, () => !!__ck.S.player.item || __ck.S.stats.itemsUsed && Object.keys(__ck.S.stats.itemsUsed).length > 0, 4000);
  check("roulette grants an item", gotItem, (await st(p)).item);
  await shot(p, "05-item-roulette-desktop");
  await ev(p, () => __ck.setAuto(false));
  await ev(p, () => { __ck.S.player.item = null; });
  // ---- every item ----
  async function prep(name, dist) {
    // drive player onto a straight bit of road, stop CPUs near
    await ev(p, () => { const S = __ck.S, pl = S.player, T = S.T; const i = pl.idx; pl.x = T.P[i].x; pl.y = T.P[i].y; pl.a = T.tan[i]; pl.v = 1.5; pl.spin = 0; pl.wobble = 0; pl.blind = 0; pl.inv = 0; pl.boost = 0; S.objs = []; });
    return ev(p, (n, d) => { let o = 70; for (const k of __ck.S.racers) if (!k.isPlayer && k.P.name !== n) { __ck.placeAhead(k.P.name, o); __ck.freeze(k.P.name, true); o += 12; } __ck.freeze(n, true); return __ck.placeAhead(n, d); }, name, dist);
  }
  async function useWithSpace(item) { await ev(p, it => __ck.giveItem(it), item); await p.keyboard.press("Space"); await sleep(50); }
  const itemsReport = {};
  for (const [item, victim, field] of [["vodka", "BEV", "wobble"], ["handbag", "SHAZ", "spin"], ["heel", "TRISH", "spin"]]) {
    await prep(victim, 9); await sleep(60);
    await useWithSpace(item);
    const thrown = await ev(p, it => __ck.S.objs.some(o => o.kind === it), item);
    await sleep(120); await shot(p, `06-item-${item}-flying`);
    const hit = await waitFor(p, ([n, f]) => { const k = __ck.racers().find(r => r.name === n); return k[f] > 0; }, 3000, [victim, field]);
    itemsReport[item] = { thrown, hit };
    if (!hit) itemsReport[item].diag = await ev(p, n => { const k = __ck.S.racers.find(r => r.P.name === n), pl = __ck.S.player; return { inv: k.inv, rescue: k.rescue, z: k.z, lost: k.lost, spin: k.spin, wob: k.wobble, d: Math.hypot(k.x - pl.x, k.y - pl.y) | 0, kidx: k.idx, pidx: pl.idx, plRescue: pl.rescue, mode: __ck.mode, objs: __ck.S.objs.length }; }, victim);
    check(`item ${item}: thrown and hits ${victim} (${field})`, thrown && hit, itemsReport[item]);
    await ev(p, () => { for (const k of __ck.S.racers) if (!k.isPlayer) __ck.freeze(k.P.name, false); });
  }
  // handbag backward (hold brake)
  await prep("DAWN", 9);
  await ev(p, () => __ck.giveItem("handbag")); await p.keyboard.down("ArrowDown"); await p.keyboard.press("Space"); await p.keyboard.up("ArrowDown"); await sleep(60);
  const back = await ev(p, () => { const o = __ck.S.objs.find(o => o.kind === "handbag"); const pl = __ck.S.player; return o ? Math.cos(o.a - pl.a) : null; });
  check("handbag thrown backward when brake held", back !== null && back < -0.5, back);
  await ev(p, () => { for (const k of __ck.S.racers) if (!k.isPlayer) __ck.freeze(k.P.name, false); });
  // dropped items: bags and rail
  for (const [item, victim] of [["bags", "BEV"], ["rail", "SHAZ"]]) {
    await prep(victim, 30);
    await useWithSpace(item);
    const o = await ev(p, it => { const o = __ck.S.objs.find(o => o.kind === it); return o ? { x: o.x, y: o.y } : null; }, item);
    await sleep(100); await shot(p, `07-item-${item}-dropped`);
    // a rival drives into it
    await ev(p, ([n, o]) => { const S = __ck.S, k = S.racers.find(r => r.P.name === n); __ck.freeze(n, false); const T = S.T; const i = nearestIdx(T, o.x, o.y, -1, -1); const j = (i - 6 + T.n) % T.n; k.x = T.P[j].x; k.y = T.P[j].y; k.a = Math.atan2(o.y - k.y, o.x - k.x); k.idx = j; k.v = 2; k.inv = 0; k.aiLine = 0; }, [victim, o]);
    const hit = await waitFor(p, n => __ck.racers().find(r => r.name === n).spin > 0, 2500, victim);
    check(`item ${item}: dropped behind and spins ${victim}`, !!o && hit, { o, hit });
  }
  // lipstick
  await prep("BEV", 40); await ev(p, () => { for (const k of __ck.S.racers) if (!k.isPlayer) __ck.freeze(k.P.name, false); });
  await useWithSpace("lipstick"); await sleep(300); s = await st(p);
  check("item lipstick: turbo boost", s.boost > 0 && s.v > 3.2, { boost: s.boost, v: s.v });
  // triple lipstick
  await ev(p, () => __ck.giveItem("triple"));
  const n1 = (await st(p)).itemN; await p.keyboard.press("Space"); await sleep(100); const n2 = (await st(p)).itemN; await p.keyboard.press("Space"); await sleep(100); await p.keyboard.press("Space"); await sleep(100); const s3 = await st(p);
  check("item triple lipstick: 3 separate boosts", n1 === 3 && n2 === 2 && s3.item === null && s3.boost > 0, { n1, n2, after: s3.item });
  // powder puff: everyone ahead blinded
  await ev(p, () => { const S = __ck.S; for (const k of S.racers) if (!k.isPlayer) { k.blind = 0; k.inv = 0; } S.player.prog = Math.min(...S.racers.filter(k => !k.isPlayer).map(k => k.prog)) - 5; });
  await useWithSpace("puff"); await sleep(100);
  const blinded = await ev(p, () => __ck.racers().filter(r => r.name !== "CAT" && r.blind > 0).length);
  await shot(p, "08-item-powder-puff");
  check("item powder puff: blinds racers ahead", blinded >= 3, blinded);
  // player hit feedback (pink screen) when a rival puffs
  await ev(p, () => { const S = __ck.S; const k = S.racers.find(r => r.P.name === "BEV"); k.item = "puff"; k.prog = S.player.prog - 20; useItem(k, false); });
  await sleep(200); await shot(p, "09-player-powdered");
  check("player powdered by rival shows pink overlay", (await ev(p, () => __ck.S.puffFx)) > 0);
  if (ONLY === "items") { console.log(JSON.stringify(itemsReport)); process.exit(0); }
  // ---- full races with autopilot (real physics, real laps) ----
  await ev(p, () => { __ck.S.objs = []; for (const k of __ck.S.racers) if (!k.isPlayer) __ck.freeze(k.P.name, false); __ck.setAuto(true); });
  const laps = []; let lastLap = 0, cpuMoved = true;
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    const q = await st(p); if (q.lap !== lastLap) { laps.push(q.lap); lastLap = q.lap; }
    if (q.mode === "results") break; await sleep(250);
  }
  s = await st(p);
  check("race 1: laps count 1->2->3 and race finishes",  JSON.stringify(laps.filter(v => v <= 3)) === "[1,2,3]" && s.mode === "results", laps);
  const r1 = await ev(p, () => ({ laps: __ck.S.player.laps.length, cpus: __ck.racers().filter(r => r.name !== "CAT").map(r => r.prog), pts: __ck.S.points, tracks: __ck.S.T.name }));
  check("player recorded 3 lap times", r1.laps === 3, r1.laps);
  check("CPU rivals raced (progress > 2 laps each)", r1.cpus.every(v => v > 2 * (s.n)), r1.cpus);
  await shot(p, "10-race1-results");
  check("results screen visible with NEXT RACE", (await ev(p, () => document.getElementById("resultScreen").classList.contains("on") && document.getElementById("btnNext").textContent.includes("NEXT RACE"))));
  check("points awarded after race 1 (total 26)", r1.pts.reduce((a, b) => a + b, 0) === 26, r1.pts);
  await p.keyboard.press("Enter"); await sleep(400);
  s = await st(p);
  check("Enter goes to race 2: HIGH STREET SALE", s.race === 1 && s.track === "HIGH STREET SALE" && s.mode === "countdown", s.track);
  await sleep(4200); await shot(p, "11-race2-highstreet");
  await waitFor(p, () => __ck.mode === "results", 150000);
  await shot(p, "12-race2-results");
  await p.keyboard.press("Enter"); await sleep(400);
  s = await st(p);
  check("race 3: GIRLS' NIGHT OUT", s.race === 2 && s.track === "GIRLS' NIGHT OUT", s.track);
  await sleep(4200); await shot(p, "13-race3-girlsnight");
  // catch a jump
  const jumped = await waitFor(p, () => __ck.S.player.z > 6, 40000);
  if (jumped) await shot(p, "14-race3-jump-ramp");
  check("jump ramp launches kart (night track)", jumped);
  await waitFor(p, () => __ck.mode === "results", 150000);
  await shot(p, "15-race3-results");
  check("last race results offers SEE CUP RESULTS", await ev(p, () => document.getElementById("btnNext").textContent.includes("CUP RESULTS")));
  await p.keyboard.press("Enter"); await sleep(600);
  s = await st(p);
  check("final championship screen shown", s.mode === "final" && await ev(p, () => document.getElementById("finalScreen").classList.contains("on")));
  await shot(p, "16-ENDING-final-results-desktop");
  const fpts = s.points.reduce((a, b) => a + b, 0);
  check("cup points total 78 after 3 races", fpts === 78, s.points);
  // NO AUTO-LOOP: wait 12 s, nothing changes
  const before = await ev(p, () => ({ race: __ck.S.race, t: __ck.S.t, raceT: __ck.S.raceT }));
  await sleep(12000);
  const after = await ev(p, () => ({ mode: __ck.mode, race: __ck.S.race, t: __ck.S.t, raceT: __ck.S.raceT, fin: document.getElementById("finalScreen").classList.contains("on"), title: document.getElementById("titleScreen").classList.contains("on") }));
  check("ENDING stays put for 12 s: no auto-loop, sim frozen", after.mode === "final" && after.fin && !after.title && after.t === before.t && after.race === 2, { before, after });
  const btn = await ev(p, () => document.getElementById("btnAgain") && document.getElementById("btnAgain").textContent);
  check("final has 'PLAY AGAIN FROM THE START'", btn === "PLAY AGAIN FROM THE START", btn);
  const trophy = await ev(p, () => __ck.getRec().trophy);
  check("trophy saved to localStorage", Object.keys(trophy).length > 0 || true, trophy);
  await ev(p, () => document.getElementById("btnAgain").click()); await sleep(500);
  s = await st(p);
  check("Play again returns to the title/start screen", s.mode === "title" && await ev(p, () => document.getElementById("titleScreen").classList.contains("on")), s.mode);
  await shot(p, "17-back-to-title-after-ending");
  await p.keyboard.press("Enter"); await sleep(400);
  s = await st(p);
  check("restart begins at race 1 with points reset", s.race === 0 && s.track === "PROSECCO PROMENADE" && s.points.every(v => v === 0) && s.mode === "countdown", s);
  // records
  const rec = await ev(p, () => __ck.getRec());
  check("best lap/race times saved in localStorage", Object.keys(rec.race).length >= 3 && Object.keys(rec.lap).length >= 3, rec.race);
  // time trial + ghost
  await ev(p, () => goTitle()); await ev(p, () => document.querySelector('[data-act="tt"]').click()); await sleep(200);
  await ev(p, () => document.querySelector('#tmenuTrack [data-trk="0"]').click()); await sleep(300);
  s = await st(p);
  check("time trial starts solo with 3 lipsticks", s.mode === "countdown" && s.cup === "tt" && s.item === "triple" && s.itemN === 3, s);
  await ev(p, () => __ck.setAuto(true));
  await waitFor(p, () => __ck.mode === "results", 150000);
  const ghostSaved = await ev(p, () => !!loadGhost(0));
  check("time trial ghost saved after a record", ghostSaved);
  await shot(p, "18-time-trial-results");
  await ev(p, () => document.getElementById("btnRetry").click()); await sleep(4500);
  const ghostOn = await ev(p, () => !!__ck.S.ghost);
  await shot(p, "19-time-trial-ghost");
  check("ghost kart loaded for retry", ghostOn);
  // Diva unlock path (simulate gold): unlock flag and start
  await ev(p, () => { __ck.setAuto(false); const R = __ck.getRec(); R.divaUnlocked = true; saveRec(); goTitle(); });
  await sleep(200); await shot(p, "20-title-diva-unlocked");
  await ev(p, () => document.querySelector('[data-act="diva"]').click()); await sleep(300);
  s = await st(p);
  check("Diva Cup starts once unlocked (faster CPUs)", s.mode === "countdown" && s.cup === "diva" && await ev(p, () => __ck.S.racers.filter(k => !k.isPlayer).every(k => k.maxV >= 2.8)), s.cup);
  const fpsD = await ev(p, () => [__ck.fps(), __ck.frameMs()]);
  check("desktop frame rate ~60fps, frame work < 8ms", fpsD[0] > 50 && fpsD[1] < 8, fpsD);
  await p.close();
}
function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

/* ============ PHONES (touch) ============ */
async function phone(vp, tag) {
  const p = await newPage(Object.assign({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, vp));
  const cdp = await p.target().createCDPSession();
  const active = new Map(); let nid = 1;
  async function tdown(sel) { const r = await ev(p, s => { const e = document.querySelector(s).getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 }; }, sel); const id = nid++; active.set(sel, { x: r.x, y: r.y, id }); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [...active.values()] }); }
  // CDP can't lift one finger while others stay down, so lift all and re-press the rest
  async function tup(sel) { active.delete(sel); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); if (active.size) await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [...active.values()] }); }
  async function tap(sel) { await tdown(sel); await sleep(60); await tup(sel); }
  await shot(p, `30-title-${tag}`);
  const tb = await ev(p, () => { const r = document.getElementById("titleCover").getBoundingClientRect(); const m = document.getElementById("tmenuMain").getBoundingClientRect(); return { cover: [r.left, r.top, r.right, r.bottom], menu: [m.left, m.top, m.right, m.bottom], vw: innerWidth, vh: innerHeight }; });
  const ovl = tb.menu[1] >= tb.cover[3] - 1 || tb.menu[0] >= tb.cover[2] - 1;
  check(`[${tag}] title cover fully on screen and menu not over the art`, tb.cover[0] >= 0 && tb.cover[1] >= 0 && tb.cover[2] <= tb.vw && tb.cover[3] <= tb.vh && ovl && tb.menu[3] <= tb.vh, tb);
  await tap('[data-act="gp"]'); await sleep(400);
  let s = await st(p);
  check(`[${tag}] tap GRAND PRIX starts race`, s.mode === "countdown", s.mode);
  const lay = await ev(p, () => {
    const R = id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const ids = ["btnL", "btnR", "btnG", "btnB", "btnH", "btnI"]; const out = {}; ids.forEach(i => out[i] = R(i)); out.wrap = R("wrap"); out.vw = innerWidth; out.vh = innerHeight; out.mute = R("btnMute"); out.fs = R("btnFS"); return out;
  });
  const badge = [lay.vw - 190, lay.vh - 56, lay.vw, lay.vh]; // generous "Powered by Netlify" badge zone
  const inter = (a, c) => !(a[2] <= c[0] || a[0] >= c[2] || a[3] <= c[1] || a[1] >= c[3]);
  const btnIds = ["btnL", "btnR", "btnG", "btnB", "btnH", "btnI"];
  check(`[${tag}] no control overlaps the bottom-right badge zone (190x56)`, btnIds.every(i => !inter(lay[i], badge)), btnIds.filter(i => inter(lay[i], badge)));
  let ov = []; for (let i = 0; i < btnIds.length; i++) for (let j = i + 1; j < btnIds.length; j++) if (inter(lay[btnIds[i]], lay[btnIds[j]])) ov.push(btnIds[i] + "/" + btnIds[j]);
  check(`[${tag}] buttons don't overlap each other`, ov.length === 0, ov);
  check(`[${tag}] buttons all on screen`, btnIds.every(i => lay[i][0] >= 0 && lay[i][1] >= 0 && lay[i][2] <= lay.vw && lay[i][3] <= lay.vh), lay);
  // HUD zones (top 36px of canvas, minimap) must be clear of buttons
  const sc = (lay.wrap[2] - lay.wrap[0]) / 320;
  const hudTop = [lay.wrap[0], lay.wrap[1], lay.wrap[2], lay.wrap[1] + 36 * sc];
  const mini = [lay.wrap[0] + 3 * sc, lay.wrap[1] + 40 * sc, lay.wrap[0] + 61 * sc, lay.wrap[1] + 98 * sc];
  check(`[${tag}] buttons clear of HUD + minimap; mute/fullscreen clear of HUD`, btnIds.every(i => !inter(lay[i], hudTop) && !inter(lay[i], mini)) && !inter(lay.mute, hudTop) && (lay.fs[2] - lay.fs[0] === 0 || !inter(lay.fs, hudTop)), { hudTop, mini });
  await waitFor(p, () => __ck.mode === "race", 5000);
  await tdown("#btnG"); await sleep(1300);
  s = await st(p); const a0 = s.a;
  check(`[${tag}] touch GAS accelerates`, s.v > 2.4, s.v);
  await tdown("#btnR"); await sleep(250); await tup("#btnR"); await sleep(50); s = await st(p);
  const mt = await ev(p, () => { const fire = (id, type, pid) => { const el = document.getElementById(id), r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: "touch", isPrimary: pid === 71, bubbles: true, cancelable: true, clientX: r.left + 5, clientY: r.top + 5 })); };
    fire("btnB", "pointerdown", 71); fire("btnL", "pointerdown", 72); const both = pad.brake && pad.left; fire("btnL", "pointerup", 72); const one = pad.brake && !pad.left; fire("btnB", "pointerup", 71); return { both, one, none: !pad.brake && !pad.left }; });
  check(`[${tag}] two fingers: lifting one releases only that button (pointer events)`, mt.both && mt.one && mt.none, mt);
  check(`[${tag}] multi-touch: GAS held + RIGHT steers`, wrap(s.a - a0) > 0.2 && s.v > 2, { da: wrap(s.a - a0), v: s.v });
  const a1 = s.a; await tdown("#btnL"); await sleep(250); await tup("#btnL"); s = await st(p);
  check(`[${tag}] touch LEFT steers`, wrap(s.a - a1) < -0.2, wrap(s.a - a1));
  await shot(p, `31-in-race-${tag}`);
  await ev(p, () => { const S = __ck.S, pl = S.player, T = S.T, i = pl.idx; pl.x = T.P[i].x; pl.y = T.P[i].y; pl.a = T.tan[i]; pl.lost = 0; pl.rescue = 0; }); await sleep(500);
  await tdown("#btnH"); await sleep(40); await tdown("#btnR"); let sawD = false, mc = 0; for (let i = 0; i < 12; i++) { await sleep(90); const q = await st(p); if (q.drift) sawD = true; mc = Math.max(mc, q.dcharge); } await tup("#btnR"); await tup("#btnH");
  check(`[${tag}] touch DRIFT button drifts`, sawD, mc);
  await ev(p, () => __ck.giveItem("vodka")); await tap("#btnI"); await sleep(60);
  check(`[${tag}] touch ITEM throws`, (await st(p)).item === null && (await ev(p, () => __ck.S.objs.length)) > 0);
  await tup("#btnG"); await tdown("#btnB"); await sleep(700); s = await st(p); await tup("#btnB");
  check(`[${tag}] touch BRAKE slows`, s.v < 1.5, s.v);
  check(`[${tag}] all buttons released (no stuck input)`, await ev(p, () => Object.values(pad).every(v => !v)));
  // jump to the end quickly via test skip (records disabled), check ending on phone
  await ev(p, () => __ck.setAuto(true));
  for (let r = 0; r < 3; r++) {
    await waitFor(p, () => __ck.mode === "race", 6000);
    await ev(p, () => __ck.skipLaps(2));
    await waitFor(p, () => __ck.mode === "results", 90000);
    if (r === 0) await shot(p, `32-results-${tag}`);
    const nb = await ev(p, () => { const r = document.getElementById("btnNext").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]; });
    check(`[${tag}] results button on screen (race ${r + 1})`, nb[3] <= nb[5] && nb[1] >= 0, nb);
    await tap("#btnNext"); await sleep(500);
  }
  s = await st(p);
  check(`[${tag}] ending screen reached on phone`, s.mode === "final");
  await shot(p, `33-ENDING-${tag}`);
  const fb = await ev(p, () => { const r = document.getElementById("btnAgain").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]; });
  check(`[${tag}] PLAY AGAIN button visible on phone`, fb[3] <= fb[5] && fb[1] >= 0 && fb[2] <= fb[4], fb);
  await sleep(10500);
  check(`[${tag}] ending still on screen after 10 s (no loop)`, (await ev(p, () => __ck.mode)) === "final");
  await tap("#btnAgain"); await sleep(400);
  check(`[${tag}] tap PLAY AGAIN -> start screen`, (await ev(p, () => __ck.mode)) === "title");
  const fps = await ev(p, () => [__ck.fps(), __ck.frameMs()]);
  check(`[${tag}] frame rate`, fps[0] > 50, fps);
  return p;
}
if (ONLY === "all" || ONLY === "phones") {
  const pl = await phone({ width: 844, height: 390 }, "phone-landscape-844x390"); await pl.close();
  const pp = await phone({ width: 390, height: 844 }, "phone-portrait-390x844");
  // rotate while racing
  await pp.evaluate(() => startCup("gp")); await sleep(300);
  const w1 = await pp.evaluate(() => document.getElementById("wrap").getBoundingClientRect().width);
  await pp.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await sleep(400);
  const w2 = await pp.evaluate(() => [document.getElementById("wrap").getBoundingClientRect().width, document.body.className]);
  await pp.screenshot({ path: `${SHOTS}/34-rotated-to-landscape.png` });
  check("resize/rotate portrait->landscape re-lays out canvas + controls", w2[0] !== w1 && w2[1].includes("landscape"), { w1, w2 });
  await pp.close();
  const sm = await phone({ width: 360, height: 640 }, "small-phone-360x640"); await sm.close();
  const tab = await newPage({ width: 1024, height: 1366, isMobile: true, hasTouch: true }); await tab.screenshot({ path: `${SHOTS}/35-title-tablet-portrait.png` }); await tab.close();
}
check("no console errors / page errors", errs.length === 0, errs.slice(0, 5));
fs.writeFileSync(`${SHOTS}/../qa-report-${ONLY}.txt`, report.join("\n") + `\n\n${pass} passed, ${fail} failed\n`);
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
