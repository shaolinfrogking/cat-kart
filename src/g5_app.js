/* ===================== AUDIO ===================== */
const audio = { ctx: null, master: null, music: null, sfx: null, muted: false, step: 0, next: 0, tune: -1, eng: null, engG: null };
function ensureAudio() {
  if (audio.ctx) { if (audio.ctx.state === "suspended") audio.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = new AC(); audio.ctx = c;
  audio.master = c.createGain(); audio.master.gain.value = audio.muted ? 0 : 0.24; audio.master.connect(c.destination);
  audio.music = c.createGain(); audio.music.gain.value = 0.5; audio.music.connect(audio.master);
  audio.sfx = c.createGain(); audio.sfx.gain.value = 0.9; audio.sfx.connect(audio.master);
  // engine drone
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = "sawtooth"; o.frequency.value = 50; f.type = "lowpass"; f.frequency.value = 500; g.gain.value = 0;
  o.connect(f); f.connect(g); g.connect(audio.master); o.start();
  audio.eng = o; audio.engG = g;
  const nb = c.createBuffer(1, 4096, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < 4096; i++) d[i] = Math.random() * 2 - 1; audio.noise = nb;
}
function setMuted(m) { audio.muted = m; if (audio.master) audio.master.gain.value = m ? 0 : 0.24; try { localStorage.setItem("catkart.muted", m ? "1" : "0"); } catch (e) {} const b = document.getElementById("btnMute"); if (b) b.textContent = m ? "MUTED" : "SOUND"; }
function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
function tone(type, f, dur, vol, slide, dest, when) {
  if (!audio.ctx || audio.muted) return;
  const c = audio.ctx, t0 = when || c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || audio.sfx); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, vol, f0, f1, dest, when) {
  if (!audio.ctx || audio.muted) return;
  const c = audio.ctx, t0 = when || c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = audio.noise; s.loop = true; f.type = "bandpass"; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(dest || audio.sfx); s.start(t0); s.stop(t0 + dur + 0.02);
}
const seq = (arr, t) => arr.forEach((n, i) => setTimeout(() => tone("square", midi(n), 0.11, 0.12), i * (t || 70)));
const sfx = {
  throw() { noise(0.12, 0.2, 2000, 600); tone("square", 600, 0.1, 0.08, 300); },
  drop() { tone("triangle", 220, 0.15, 0.2, 110); noise(0.08, 0.12, 500, 200); },
  boost() { tone("sawtooth", 220, 0.35, 0.12, 880); noise(0.3, 0.12, 1200, 3000); },
  puff() { noise(0.45, 0.25, 3000, 800); tone("sine", 900, 0.3, 0.08, 1400); },
  hit() { tone("square", 380, 0.35, 0.16, 90); noise(0.25, 0.22, 900, 150); },
  hitOther() { tone("square", 300, 0.18, 0.08, 120); noise(0.12, 0.1, 800, 200); },
  itemGot() { seq([76, 81, 88], 50); },
  box() { tone("square", 1200, 0.05, 0.08, 1800); noise(0.06, 0.08, 4000); },
  count() { tone("square", 440, 0.22, 0.14); },
  go() { tone("square", 880, 0.45, 0.16); tone("square", 1320, 0.45, 0.06); },
  lap() { seq([72, 76, 79, 84], 70); },
  finalLap() { seq([79, 79, 84, 84, 88], 90); },
  win() { seq([72, 76, 79, 84, 79, 84, 88], 110); },
  lose() { seq([67, 64, 60, 55], 140); },
  bump() { tone("square", 120, 0.07, 0.1, 70); },
  hop() { tone("square", 300, 0.08, 0.07, 500); },
  jump() { tone("square", 200, 0.4, 0.12, 900); },
  land() { noise(0.12, 0.18, 300, 100); },
  charge(n) { tone("square", n ? 1400 : 1000, 0.06, 0.06); },
  menu() { tone("square", 990, 0.05, 0.08); },
  pick() { seq([84, 91], 60); },
};
/* chiptune: 3 tunes, 64 steps each (0 = rest) */
const TUNES = [
  { bpm: 150, lead: [72,0,74,76, 79,0,76,0, 77,76,74,72, 74,0,0,0, 72,0,74,76, 79,0,81,0, 79,77,76,74, 72,0,0,0, 76,0,77,79, 81,0,79,0, 77,0,76,0, 74,0,72,0, 71,0,72,74, 76,0,74,0, 72,0,71,0, 72,0,79,0],
    roots: [48, 48, 53, 55, 48, 45, 53, 55, 53, 53, 48, 45, 50, 55, 48, 55], drum: "k.h.s.h.k.hks.h." },
  { bpm: 138, lead: [69,0,72,0, 74,0,76,74, 72,0,69,0, 67,0,69,0, 69,0,72,0, 74,0,76,79, 76,0,74,0, 72,0,0,0, 81,0,79,0, 76,0,74,0, 76,0,79,0, 76,74,72,0, 69,0,72,74, 76,0,72,0, 74,0,71,0, 69,0,0,0],
    roots: [45, 45, 41, 43, 45, 45, 41, 43, 41, 43, 45, 45, 41, 43, 40, 45], drum: "k..sk.s.k..sk.ss" },
  { bpm: 126, lead: [76,0,76,79, 0,76,0,74, 72,0,74,0, 76,0,0,0, 76,0,76,79, 0,81,0,79, 76,0,74,0, 72,0,0,0, 84,0,83,0, 81,0,79,0, 81,0,79,76, 74,0,76,0, 72,0,74,76, 79,0,76,0, 74,0,72,0, 71,0,0,0],
    roots: [48, 48, 45, 45, 41, 41, 43, 43, 48, 48, 45, 45, 41, 43, 48, 48], drum: "k.hsk.hsk.hsk.hs" },
];
function musicTick() {
  if (!audio.ctx || audio.muted) return;
  const want = (S.mode === "countdown" || S.mode === "race" || S.mode === "finished" || S.mode === "results") && S.T ? S.T.def.music : (S.mode === "final" ? 2 : -1);
  if (want !== audio.tune) { audio.tune = want; audio.step = 0; audio.next = audio.ctx.currentTime + 0.05; }
  if (want < 0 || S.paused) { audio.next = audio.ctx.currentTime + 0.05; return; }
  const tu = TUNES[want], sd = 60 / tu.bpm / 2, c = audio.ctx;
  while (audio.next < c.currentTime + 0.12) {
    const i = audio.step % 64, t = audio.next;
    const n = tu.lead[i]; if (n) tone("square", midi(n), sd * 0.85, 0.06, 0, audio.music, t);
    const root = tu.roots[Math.floor(i / 4)]; if (i % 2 === 0) tone("triangle", midi(root + ((i % 8) === 4 ? 12 : 0)), sd * 1.6, 0.11, 0, audio.music, t);
    if (i % 4 === 2 && n) tone("square", midi(n - 12 + 4), sd * 0.6, 0.025, 0, audio.music, t);
    const dch = tu.drum[i % 16];
    if (dch === "k") tone("sine", 140, 0.12, 0.16, 45, audio.music, t);
    if (dch === "s") noise(0.09, 0.09, 1800, 700, audio.music, t);
    if (dch === "h") noise(0.03, 0.04, 7000, 0, audio.music, t);
    audio.step++; audio.next += sd;
  }
}
function engineTick() {
  if (!audio.ctx || !audio.engG) return;
  const racing = S.mode === "countdown" || S.mode === "race" || S.mode === "finished";
  const v = S.player ? Math.abs(S.player.v) : 0;
  const tgt = racing && !audio.muted && !S.paused ? 0.022 + v * 0.006 : 0;
  audio.engG.gain.setTargetAtTime(tgt, audio.ctx.currentTime, 0.05);
  audio.eng.frequency.setTargetAtTime(45 + v * 32 + (S.player && S.player.boost > 0 ? 30 : 0), audio.ctx.currentTime, 0.05);
}

/* ===================== INPUT ===================== */
const keys = Object.create(null);
const pad = { left: false, right: false, gas: false, brake: false, hop: false, item: false };
const just = { hop: false, item: false, itemBack: false };
const inputs = {
  left: () => keys["arrowleft"] || keys["a"] || pad.left,
  right: () => keys["arrowright"] || keys["d"] || pad.right,
  gas: () => keys["arrowup"] || keys["w"] || keys["x"] || pad.gas,
  brake: () => keys["arrowdown"] || keys["s"] || keys["z"] || pad.brake,
  hop: () => keys["shift"] || keys["c"] || keys["v"] || pad.hop,
  hopPressed: false, itemPressed: false, itemBack: false,
};
const GAME_KEYS = ["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "w", "a", "s", "d", "x", "z", "c", "v", "e", "shift", "enter", "m", "p", "escape"];
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (GAME_KEYS.includes(k)) e.preventDefault();
  ensureAudio();
  if (e.repeat) return;
  keys[k] = true;
  if (k === "shift" || k === "c" || k === "v") just.hop = true;
  if (k === " " || k === "e") { just.item = true; just.itemBack = !!inputs.brake(); }
  if (k === "m") setMuted(!audio.muted);
  if ((k === "p" || k === "escape") && (S.mode === "race" || S.mode === "countdown")) S.paused = !S.paused;
  menuKey(k);
});
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; for (const k in pad) pad[k] = false; });
document.addEventListener("visibilitychange", () => { if (document.hidden && (S.mode === "race" || S.mode === "countdown")) S.paused = true; });

function isTouchDevice() { try { if (matchMedia("(pointer: coarse)").matches) return true; } catch (e) {} return ("ontouchstart" in window) || (navigator.maxTouchPoints || 0) > 0; }
function isIOS() { return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
let useTouch = isTouchDevice();

function bindBtn(id, prop) {
  const el = document.getElementById(id), ptrs = new Set();
  const down = ev => {
    ev.preventDefault(); ev.stopPropagation(); ensureAudio();
    if (ptrs.has(ev.pointerId)) return; ptrs.add(ev.pointerId);
    try { el.setPointerCapture(ev.pointerId); } catch (e) {}
    if (ptrs.size === 1) { pad[prop] = true; el.classList.add("held"); if (prop === "hop") just.hop = true; if (prop === "item") { just.item = true; just.itemBack = !!inputs.brake(); } }
    if (S.paused) S.paused = false;
  };
  const up = ev => { if (!ptrs.has(ev.pointerId)) return; ptrs.delete(ev.pointerId); if (ptrs.size === 0) { pad[prop] = false; el.classList.remove("held"); } };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
  el.addEventListener("touchstart", ev => ev.preventDefault(), { passive: false });
  el.addEventListener("touchend", ev => ev.preventDefault(), { passive: false });
  el.addEventListener("contextmenu", ev => ev.preventDefault());
}
[["btnL", "left"], ["btnR", "right"], ["btnG", "gas"], ["btnB", "brake"], ["btnH", "hop"], ["btnI", "item"]].forEach(([a, b]) => bindBtn(a, b));

/* ===================== LAYOUT ===================== */
const wrapEl = document.getElementById("wrap"), touchEl = document.getElementById("touch");
function layout() {
  const vv = window.visualViewport;
  const ww = Math.round(vv ? vv.width : innerWidth), hh = Math.round(vv ? vv.height : innerHeight);
  const portrait = hh > ww;
  document.body.classList.toggle("portrait", portrait);
  document.body.classList.toggle("landscape", !portrait);
  document.body.classList.toggle("touch-ui", useTouch);
  touchEl.classList.toggle("on", useTouch);
  const top = (portrait && useTouch) ? 48 : 0;
  const dock = (portrait && useTouch) ? Math.max(250, Math.min(320, Math.round(hh * 0.36))) : 0;
  const fit = Math.min(ww / W, Math.max(60, hh - dock - top) / H);
  const ints = Math.floor(fit + 1e-6);
  const sc = ints >= 1 && ints / fit >= 0.92 ? ints : fit;
  wrapEl.style.width = Math.round(W * sc) + "px"; wrapEl.style.height = Math.round(H * sc) + "px";
}
addEventListener("resize", layout);
addEventListener("orientationchange", () => setTimeout(layout, 100));
if (window.visualViewport) visualViewport.addEventListener("resize", layout);
["touchmove", "gesturestart", "gesturechange", "dblclick"].forEach(ev => document.addEventListener(ev, e => { if (!(e.target.closest && e.target.closest(".panel"))) e.preventDefault(); }, { passive: false }));
cv.addEventListener("pointerdown", e => { e.preventDefault(); ensureAudio(); if (S.paused) S.paused = false; });

const btnFS = document.getElementById("btnFS");
if (!isIOS() && (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && useTouch) {
  btnFS.classList.add("show");
  btnFS.addEventListener("click", e => {
    e.preventDefault(); const r = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (r.requestFullscreen || r.webkitRequestFullscreen).call(r);
  });
  document.addEventListener("fullscreenchange", () => { btnFS.textContent = document.fullscreenElement ? "EXIT" : "FULL"; setTimeout(layout, 60); });
}
document.getElementById("btnMute").addEventListener("click", e => { e.preventDefault(); ensureAudio(); setMuted(!audio.muted); });

/* ===================== RECORDS (localStorage) ===================== */
let REC = null;
function getRec() {
  if (REC) return REC;
  try { REC = JSON.parse(localStorage.getItem("catkart.v1") || "null"); } catch (e) { REC = null; }
  if (!REC || typeof REC !== "object") REC = {};
  REC.lap = REC.lap || {}; REC.race = REC.race || {}; REC.trophy = REC.trophy || {}; REC.plays = REC.plays || 0; REC.wins = REC.wins || 0;
  return REC;
}
function saveRec() { try { localStorage.setItem("catkart.v1", JSON.stringify(getRec())); } catch (e) {} }
function loadGhost(ti) { try { const g = JSON.parse(localStorage.getItem("catkart.ghost" + ti) || "null"); return Array.isArray(g) ? g : null; } catch (e) { return null; } }
function saveGhost(ti, data) { try { localStorage.setItem("catkart.ghost" + ti, JSON.stringify(data)); } catch (e) {} }
const TROPHY_RANK = { gold: 3, silver: 2, bronze: 1 };

/* ===================== FLOW / OVERLAYS ===================== */
const titleEl = document.getElementById("titleScreen"), resEl = document.getElementById("resultScreen"), finEl = document.getElementById("finalScreen");
let menuSel = 0, menuLevel = "main";
function setOverlay(which) {
  titleEl.classList.toggle("on", which === "title");
  resEl.classList.toggle("on", which === "results");
  finEl.classList.toggle("on", which === "final");
  document.body.classList.toggle("on-title", which === "title");
  document.body.classList.toggle("on-overlay", which === "results" || which === "final");
}
function menuButtons() { return Array.from(document.querySelectorAll(menuLevel === "main" ? "#tmenuMain .mbtn" : menuLevel === "track" ? "#tmenuTrack .mbtn" : (S.mode === "final" ? "#finalPanel .mbtn" : "#resultPanel .mbtn"))); }
function paintSel() { const b = menuButtons(); b.forEach((x, i) => x.classList.toggle("sel", i === menuSel)); }
function menuKey(k) {
  const inMenu = S.mode === "title" || S.mode === "results" || S.mode === "final";
  if (!inMenu) return;
  const b = menuButtons(); if (!b.length) return;
  if (k === "arrowdown" || k === "arrowright" || k === "s" || k === "d") { menuSel = (menuSel + 1) % b.length; paintSel(); sfx.menu(); }
  if (k === "arrowup" || k === "arrowleft" || k === "w" || k === "a") { menuSel = (menuSel - 1 + b.length) % b.length; paintSel(); sfx.menu(); }
  if (k === "enter" || k === " ") { b[menuSel] && b[menuSel].click(); }
}
function refreshTitle() {
  const R = getRec(), unlocked = !!R.divaUnlocked;
  const diva = document.querySelector('#tmenuMain [data-act="diva"]');
  diva.classList.toggle("locked", !unlocked);
  diva.textContent = unlocked ? "Diva Cup (hard)" : "Diva Cup 🔒";
  const tro = (c) => R.trophy[c] ? { gold: "🏆 GOLD", silver: "🥈 SILVER", bronze: "🥉 BRONZE" }[R.trophy[c]] : "-";
  const hint = document.getElementById("titleHint");
  const kb = useTouch ? "" : '<br><span class="gold">KEYS:</span> ←→ STEER · ↑ GAS · ↓ BRAKE · SHIFT/C HOP+DRIFT · SPACE ITEM · M SOUND';
  hint.innerHTML = (menuLevel === "track" ? "PICK A TRACK · RACE YOUR BEST-TIME GHOST" : (unlocked ? "" : "WIN BIRTHDAY CUP GOLD TO UNLOCK THE DIVA CUP<br>")) +
    'BIRTHDAY CUP: ' + tro("gp") + ' · DIVA CUP: ' + tro("diva") + kb +
    '<br><span class="blink">' + (useTouch ? "TAP A BUTTON TO RACE" : "PRESS ENTER TO RACE") + "</span>";
  document.getElementById("tmenuMain").style.display = menuLevel === "main" ? "flex" : "none";
  document.getElementById("tmenuTrack").classList.toggle("on", menuLevel === "track");
  document.querySelectorAll("#tmenuTrack [data-trk]").forEach(b => { const t = b.dataset.trk; if (t === "back") return; const best = R.race["tt" + t]; b.textContent = (+t + 1) + " " + TRACK_DEFS[+t].short + (best ? " · " + fmtTime(best) : ""); });
  paintSel();
}
document.querySelectorAll("#tmenuMain .mbtn").forEach((b, i) => b.addEventListener("click", e => {
  e.preventDefault(); ensureAudio(); menuSel = i; paintSel();
  const act = b.dataset.act;
  if (act === "gp") startCup("gp");
  else if (act === "diva") { if (getRec().divaUnlocked) startCup("diva"); else { sfx.lose(); menuSel = 0; paintSel(); document.getElementById("titleHint").innerHTML = '<span style="color:#ff8cc6">LOCKED: WIN GOLD IN THE BIRTHDAY CUP FIRST!</span>'; setTimeout(refreshTitle, 1800); } }
  else if (act === "tt") { menuLevel = "track"; menuSel = 0; refreshTitle(); sfx.menu(); }
}));
document.querySelectorAll("#tmenuTrack .mbtn").forEach((b, i) => b.addEventListener("click", e => {
  e.preventDefault(); ensureAudio();
  const t = b.dataset.trk;
  if (t === "back") { menuLevel = "main"; menuSel = 2; refreshTitle(); sfx.menu(); return; }
  S.cup = "tt"; S.race = +t; S.points = [0, 0, 0, 0, 0]; startRace(+t);
}));

function goTitle() {
  S.mode = "title"; S.paused = false; S.cup = "gp"; S.race = 0; S.points = [0, 0, 0, 0, 0]; S.autopilot = false;
  menuLevel = "main"; menuSel = 0; setOverlay("title"); refreshTitle();
}
function startCup(c) {
  S.cup = c; S.race = 0; S.points = [0, 0, 0, 0, 0]; S.cupHits = 0;
  const R = getRec(); R.plays++; saveRec();
  sfx.pick(); startRace(0);
}
function startRace(i) {
  S.race = i; setupRace(i); S.mode = "countdown"; S.t = 0; S.paused = false;
  setOverlay("none"); menuLevel = "game";
  for (const k in pad) pad[k] = false;
  document.querySelectorAll("#touch button").forEach(b => b.classList.remove("held"));
}

function estFinish(k) {
  if (k.finished) return k.finishTime;
  const left = LAPS * S.T.n - k.prog;
  return S.raceT + Math.max(0, left) * 8 / (k.maxV * 0.88);
}

function showRaceResults() {
  if (S.mode !== "finished") return;
  S.mode = "results";
  const T = S.T, pl = S.player, R = getRec();
  const rows = S.racers.map(k => ({ k, time: estFinish(k), done: k.finished })).sort((a, b) => a.time - b.time);
  const cupMode = S.cup !== "tt";
  const recs = [];
  if (!S.cheated) {
    const key = (cupMode ? S.cup : "tt") + T.ti;
    const bl = Math.min.apply(null, pl.laps.length ? pl.laps : [Infinity]);
    if (isFinite(bl) && (!R.lap[key] || bl < R.lap[key])) { R.lap[key] = Math.round(bl); recs.push('<span class="new">NEW BEST LAP ' + fmtTime(bl) + "!</span>"); }
    else if (R.lap[key]) recs.push("BEST LAP " + fmtTime(R.lap[key]) + " (THIS RACE " + fmtTime(bl) + ")");
    if (!R.race[key] || pl.finishTime < R.race[key]) {
      const was = R.race[key]; R.race[key] = pl.finishTime;
      recs.push('<span class="new">NEW RECORD ' + fmtTime(pl.finishTime) + (was ? " (WAS " + fmtTime(was) + ")" : "") + "!</span>");
      if (!cupMode) { saveGhost(T.ti, S.ghostRec); recs.push('<span class="new">GHOST SAVED: RACE IT NEXT TIME</span>'); }
    } else recs.push("RECORD TO BEAT " + fmtTime(R.race[key]));
    saveRec();
  } else recs.push("(TEST RUN: RECORDS NOT SAVED)");
  let html = "";
  if (cupMode) {
    rows.forEach((r, i) => { S.points[r.k.id] += POINTS[i]; });
    S.lastResults = rows.map((r, i) => ({ name: r.k.P.name, place: i + 1, time: r.time, done: r.done, pts: POINTS[i] }));
    const last = S.race >= TRACK_DEFS.length - 1;
    html += "<h1>RACE " + (S.race + 1) + "/3 RESULTS</h1><h2>" + CUPS[S.cup].name + " · " + T.name + "</h2>";
    html += '<table class="standings">' + rows.map((r, i) => '<tr class="' + (r.k.isPlayer ? "me" : "") + '"><td>' + ORD[i] + '</td><td><span class="sw" style="background:' + r.k.P.css + '"></span>' + r.k.P.name + '</td><td class="r">' + (r.done ? fmtTime(r.time) : "~" + fmtTime(r.time)) + '</td><td class="r">+' + POINTS[i] + '</td><td class="r">' + S.points[r.k.id] + " PTS</td></tr>").join("") + "</table>";
    html += '<div class="rec">' + recs.join("<br>") + "</div>";
    html += '<div class="btnrow"><button class="mbtn sel" id="btnNext" type="button">' + (last ? "SEE CUP RESULTS ▶" : "NEXT RACE ▶") + "</button></div>";
    resEl.querySelector(".panel").innerHTML = html;
    document.getElementById("btnNext").addEventListener("click", e => { e.preventDefault(); sfx.pick(); if (last) showFinal(); else startRace(S.race + 1); });
  } else {
    html += "<h1>TIME TRIAL</h1><h2>" + T.name + "</h2>";
    html += '<table class="standings">' + pl.laps.map((l, i) => '<tr><td>LAP ' + (i + 1) + '</td><td class="r">' + fmtTime(l) + "</td></tr>").join("") + '<tr class="me"><td>TOTAL</td><td class="r">' + fmtTime(pl.finishTime) + "</td></tr></table>";
    html += '<div class="rec">' + recs.join("<br>") + "</div>";
    html += '<div class="btnrow"><button class="mbtn sel" id="btnRetry" type="button">RETRY</button><button class="mbtn" id="btnTT" type="button">TRACKS</button><button class="mbtn" id="btnHome" type="button">TITLE</button></div>';
    resEl.querySelector(".panel").innerHTML = html;
    document.getElementById("btnRetry").addEventListener("click", e => { e.preventDefault(); startRace(S.race); });
    document.getElementById("btnTT").addEventListener("click", e => { e.preventDefault(); goTitle(); menuLevel = "track"; menuSel = S.race; refreshTitle(); });
    document.getElementById("btnHome").addEventListener("click", e => { e.preventDefault(); goTitle(); });
  }
  menuSel = 0; setOverlay("results");
}

function showFinal() {
  S.mode = "final";           // terminal state: nothing advances from here except the button
  S.paused = false;
  const R = getRec();
  const table = RACERS.map((P, id) => ({ P, id, pts: S.points[id] })).sort((a, b) => b.pts - a.pts || (a.id === 0 ? -1 : 1));
  const place = table.findIndex(r => r.id === 0);
  const tro = ["gold", "silver", "bronze"][place] || null;
  let unlockMsg = "";
  if (!S.cheated) {
    if (tro && (!R.trophy[S.cup] || TROPHY_RANK[tro] > TROPHY_RANK[R.trophy[S.cup]])) R.trophy[S.cup] = tro;
    if (tro === "gold") R.wins++;
    if (S.cup === "gp" && tro === "gold" && !R.divaUnlocked) { R.divaUnlocked = true; unlockMsg = '<div class="rec"><span class="new">★ DIVA CUP UNLOCKED! FASTER, NASTIER RIVALS ★</span></div>'; }
    if (S.cup === "diva" && tro === "gold") unlockMsg = '<div class="rec"><span class="new">★ QUEEN OF THE DIVA CUP. HAPPY BIRTHDAY CAT! ★</span></div>';
    saveRec();
  }
  const head = tro === "gold" ? "CAT WINS THE CUP!" : tro ? "CAT MAKES THE PODIUM!" : "SO CLOSE, CAT!";
  const trLine = tro ? '<div class="trophy ' + tro + '-t">' + { gold: "🏆 GOLD TROPHY", silver: "🥈 SILVER TROPHY", bronze: "🥉 BRONZE TROPHY" }[tro] + "</div>" : '<div class="trophy none-t">NO TROPHY THIS TIME</div>';
  let html = "<h1>" + head + "</h1><h2>" + CUPS[S.cup].name + " · FINAL STANDINGS</h2>";
  html += '<div class="final-top"><img id="finalFace" alt="Cat" src="' + ASSET_FACE + '"><div>' + trLine + '<div class="trophy" style="color:#fff">' + ORD[place] + " PLACE · " + S.points[0] + ' PTS</div><div class="rec">HAPPY BIRTHDAY CAT!</div></div></div>';
  html += '<table class="standings">' + table.map((r, i) => '<tr class="' + (r.id === 0 ? "me" : "") + '"><td>' + ORD[i] + '</td><td><span class="sw" style="background:' + r.P.css + '"></span>' + r.P.name + '</td><td class="r">' + r.pts + " PTS</td></tr>").join("") + "</table>";
  html += unlockMsg;
  html += '<div class="btnrow"><button class="mbtn sel" id="btnAgain" type="button">PLAY AGAIN FROM THE START</button></div>';
  finEl.querySelector(".panel").innerHTML = html;
  document.getElementById("btnAgain").addEventListener("click", e => { e.preventDefault(); sfx.pick(); goTitle(); });
  menuSel = 0; setOverlay("final");
  sfx.win();
}

/* ===================== MAIN LOOP ===================== */
let lastT = 0, acc = 0, fpsN = 0, fpsT = 0, fps = 0, frameMs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastT) lastT = ts;
  let dt = Math.min(100, ts - lastT); lastT = ts;
  fpsN++; fpsT += dt; if (fpsT >= 1000) { fps = fpsN * 1000 / fpsT; fpsN = 0; fpsT = 0; }
  const t0 = performance.now();
  const running = (S.mode === "countdown" || S.mode === "race" || S.mode === "finished" || S.mode === "results") && !S.paused;
  if (running) {
    acc += dt;
    let steps = 0;
    while (acc >= 1000 / 60 && steps < 4) {
      inputs.hopPressed = just.hop; inputs.itemPressed = just.item; inputs.itemBack = just.itemBack; just.hop = just.item = just.itemBack = false;
      stepRace(); acc -= 1000 / 60; steps++;
    }
    if (steps >= 4) acc = 0;
  } else { acc = 0; just.hop = just.item = false; }
  if (S.mode !== "title") render();
  musicTick(); engineTick();
  frameMs = frameMs * 0.9 + (performance.now() - t0) * 0.1;
}

/* ===================== TEST HOOKS ===================== */
window.__ck = {
  get mode() { return S.mode; }, S, getRec, fmtTime,
  fps: () => fps, frameMs: () => frameMs,
  state: () => { const p = S.player; return p ? { mode: S.mode, cup: S.cup, race: S.race, track: S.T && S.T.name, x: p.x, y: p.y, a: p.a, v: p.v, z: p.z, prog: p.prog, lap: p.lapMax + 1, place: p.place + 1, item: p.item, itemN: p.itemN, roulette: p.roulette, boost: p.boost, drift: p.drift, dcharge: p.dcharge, spin: p.spin, wobble: p.wobble, blind: p.blind, finished: p.finished, raceT: S.raceT, points: S.points.slice(), n: S.T.n, objs: S.objs.map(o => o.kind), paused: S.paused } : { mode: S.mode }; },
  racers: () => S.racers.map(k => ({ name: k.P.name, x: k.x, y: k.y, v: k.v, prog: k.prog, place: k.place + 1, item: k.item, spin: k.spin, wobble: k.wobble, blind: k.blind, finished: k.finished, lap: k.lapMax + 1 })),
  giveItem: (it) => { S.player.item = it; S.player.itemN = it === "triple" ? 3 : 1; S.player.roulette = 0; },
  setAuto: (b) => { S.autopilot = !!b; S.forceAuto = !!b; },
  skipLaps: (nl) => { S.cheated = true; for (const k of S.racers) { k.prog += nl * S.T.n; k.lapMax += nl; } },
  placeAhead: (name, dist) => { const k = S.racers.find(r => r.P.name === name); const p = S.player, T = S.T; const i = (p.idx + (dist || 6)) % T.n; k.x = T.P[i].x; k.y = T.P[i].y; k.a = T.tan[i]; k.idx = i; k.prog = p.prog + (dist || 6); k.v = 0.5; k.inv = 0; return k.P.name; },
  freeze: (name, b) => { const k = S.racers.find(r => r.P.name === name); if (b) { if (k._mv === undefined) k._mv = k.maxV; k.maxV = 0.0001; } else if (k._mv !== undefined) { k.maxV = k._mv; delete k._mv; } },
  setSkill: (v) => { S.autoSkill = v; },
  runSteps: (n) => { let i = 0; while (i < n && (S.mode === "countdown" || S.mode === "race" || S.mode === "finished")) { inputs.hopPressed = false; inputs.itemPressed = false; stepRace(); i++; } return S.mode; },
  boxes: () => S.T.boxes.map(b => ({ x: b.x, y: b.y, t: b.t })),
  reset: () => { try { localStorage.removeItem("catkart.v1"); for (let i = 0; i < 3; i++) localStorage.removeItem("catkart.ghost" + i); } catch (e) {} REC = null; refreshTitle(); },
};

/* ===================== BOOT ===================== */
buildSprites();
try { if (localStorage.getItem("catkart.muted") === "1") setMuted(true); } catch (e) {}
layout();
goTitle();
requestAnimationFrame(frame);
