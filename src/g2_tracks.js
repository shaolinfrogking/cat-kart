/* ===================== TRACKS ===================== */
const TRACK_DEFS = [
  {
    name: "PROSECCO PROMENADE", short: "PROSECCO PROM", theme: "sea",
    pts: [[200,820],[190,520],[250,320],[420,200],[620,230],[800,180],[890,300],[840,460],[690,520],[700,680],[860,760],[820,890],[600,900],[400,880]],
    roadW: 58, boxes: [0.18, 0.47, 0.74], pads: [[0.33, "boost", 0], [0.86, "boost", -10]],
    scen: ["palm", "umbrella", "palm", "tyres"], music: 0,
    tag: "Sunny seaside sprint. Sweeping bends, sand slows you down.",
  },
  {
    name: "HIGH STREET SALE", short: "HIGH ST SALE", theme: "city",
    pts: [[170,860],[140,600],[230,400],[160,220],[320,120],[470,200],[540,400],[680,300],[820,150],[910,320],[830,520],[890,720],[770,890],[540,820],[370,900]],
    roadW: 50, boxes: [0.12, 0.40, 0.66, 0.88], pads: [[0.25, "boost", 0], [0.55, "boost", 8], [0.78, "boost", -8]],
    scen: ["lamp", "sale", "lamp", "bunting"], music: 1,
    tag: "Tight shopping streets, chicanes and hairpins. Drift or die.",
  },
  {
    name: "GIRLS' NIGHT OUT", short: "GIRLS' NIGHT", theme: "night",
    pts: [[512,900],[270,870],[140,720],[240,560],[140,390],[220,180],[400,130],[520,330],[650,140],[830,180],[910,380],[770,520],[890,700],[770,890]],
    roadW: 56, boxes: [0.15, 0.42, 0.62, 0.84], pads: [[0.06, "jump", 0], [0.30, "boost", 0], [0.53, "jump", 0], [0.72, "boost", 6], [0.93, "jump", 0]],
    scen: ["neonlamp", "cocktail", "neonlamp", "bunting"], music: 2,
    tag: "Neon night, big jumps and a cheeky shortcut-free hairpin.",
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}
function densePath(pts, step) {
  const n = pts.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < 24; k++) raw.push(catmull(p0, p1, p2, p3, k / 24));
  }
  raw.push(raw[0]);
  const out = [raw[0].slice()];
  for (let i = 1; i < raw.length; i++) {
    let a = out[out.length - 1], b = raw[i];
    let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (d >= step) {
      const t = step / d;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(a);
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  }
  // drop the last if it nearly duplicates the first
  const l = out[out.length - 1];
  if (Math.hypot(l[0] - out[0][0], l[1] - out[0][1]) < step * 0.5) out.pop();
  return out.map(p => ({ x: p[0], y: p[1] }));
}

function strokeLoop(g, P, w, col, dash, off) {
  g.lineWidth = w; g.strokeStyle = col; g.lineJoin = "round"; g.lineCap = "round";
  g.setLineDash(dash || []); g.lineDashOffset = off || 0;
  g.beginPath(); g.moveTo(P[0].x, P[0].y);
  for (let i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y);
  g.closePath(); g.stroke(); g.setLineDash([]);
}

function paintSky(theme) {
  const PW = 1024, [c, g] = mkCanvas(PW, HOR);
  const R = mkRand(theme.length * 977 + 13);
  const band = (cols) => { const bh = HOR / cols.length; cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, Math.floor(i * bh), PW, Math.ceil(bh) + 1); }); };
  const wrapRect = (x, y, w, h) => { g.fillRect(x, y, w, h); if (x + w > PW) g.fillRect(x - PW, y, w, h); if (x < 0) g.fillRect(x + PW, y, w, h); };
  if (theme === "sea") {
    band(["#2a78e8", "#3888f0", "#4a9cf6", "#5eaefa", "#76c0fc", "#90d2ff", "#aadfff", "#c4ecff"]);
    // clouds
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(R() * PW), y = 6 + Math.floor(R() * 26), w = 30 + Math.floor(R() * 40);
      g.fillStyle = "#ffffff"; wrapRect(x, y, w, 6); wrapRect(x + 6, y - 4, w - 14, 4); wrapRect(x + 12, y - 7, w - 28, 3);
      g.fillStyle = "#d8eaff"; wrapRect(x + 2, y + 6, w - 4, 2);
    }
    // distant headland + ferris wheel + pier
    g.fillStyle = "#5aa070";
    for (let x = 0; x < PW; x += 2) { const h = 6 + Math.round(5 * Math.sin(x / 70) + 3 * Math.sin(x / 23)); if (x % 1024 < 520) g.fillRect(x, HOR - 10 - h, 2, h); }
    g.fillStyle = "#3a5a8a"; for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; g.fillRect(760 + Math.round(Math.cos(an) * 14), HOR - 30 + Math.round(Math.sin(an) * 14), 2, 2); }
    g.fillRect(759, HOR - 30, 2, 20); g.fillRect(740, HOR - 12, 50, 2);
    // sea strip
    g.fillStyle = "#2f7fd0"; g.fillRect(0, HOR - 10, PW, 10);
    g.fillStyle = "#5aa8f0"; for (let i = 0; i < 80; i++) wrapRect(Math.floor(R() * PW), HOR - 9 + Math.floor(R() * 9), 4 + Math.floor(R() * 6), 1);
  } else if (theme === "city") {
    band(["#3a2a6a", "#5a3478", "#843c82", "#b04c7c", "#d86a6a", "#f08a5a", "#f8aa5e", "#fcc878"]);
    g.fillStyle = "#ffe8a0"; g.fillRect(300, HOR - 26, 18, 18); g.fillStyle = "#fff4c8"; g.fillRect(303, HOR - 23, 12, 12);
    for (let layer = 0; layer < 2; layer++) {
      let x = 0;
      while (x < PW) {
        const w = 18 + Math.floor(R() * 30), h = (layer ? 10 : 22) + Math.floor(R() * (layer ? 14 : 22));
        g.fillStyle = layer ? "#2a1c3a" : "#4a2c58"; wrapRect(x, HOR - h, w, h);
        if (layer) { g.fillStyle = "#ffd87a"; for (let wy = HOR - h + 3; wy < HOR - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (R() < 0.35) wrapRect(wx, wy, 2, 2); }
        x += w + (layer ? 1 : 4);
      }
    }
  } else {
    band(["#05030f", "#0a0620", "#120a2e", "#1a0e3c", "#24124a", "#301656", "#3c1a62", "#4a1e6c"]);
    g.fillStyle = "#ffffff"; for (let i = 0; i < 120; i++) g.fillRect(Math.floor(R() * PW), Math.floor(R() * (HOR - 20)), 1, 1);
    g.fillStyle = "#fff6d8"; g.fillRect(620, 8, 14, 14); g.fillRect(618, 10, 18, 10); g.fillStyle = "#0a0620"; g.fillRect(626, 7, 10, 12);
    let x = 0;
    while (x < PW) {
      const w = 16 + Math.floor(R() * 28), h = 14 + Math.floor(R() * 30);
      g.fillStyle = "#140a24"; wrapRect(x, HOR - h, w, h);
      const wc = R() < 0.5 ? "#ff4fd0" : "#4ff0ff";
      g.fillStyle = wc; for (let wy = HOR - h + 3; wy < HOR - 2; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (R() < 0.3) wrapRect(wx, wy, 2, 1);
      if (R() < 0.3) { g.fillStyle = wc; wrapRect(x + 2, HOR - h - 2, w - 4, 1); }
      x += w + 2;
    }
  }
  return c;
}

function buildTrack(ti) {
  const D = TRACK_DEFS[ti];
  let P = densePath(D.pts, 8); const n = P.length;
  { // put the start/finish line on the straightest stretch so the grid isn't on a bend
    const t0 = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n]; return Math.atan2(b.y - a.y, b.x - a.x); });
    let best = 0, bv = 1e9;
    for (let i = 0; i < n; i++) { let v = 0; for (let k = -30; k <= 12; k += 3) v += Math.abs(wrapAng(t0[(i + k + n) % n] - t0[i])); if (v < bv) { bv = v; best = i; } }
    P = P.slice(best).concat(P.slice(0, best));
  }
  const tan = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n]; return Math.atan2(b.y - a.y, b.x - a.x); });
  const roadW = D.roadW, curbW = roadW + 10;
  const R = mkRand(ti * 7919 + 3);
  const [c, g] = mkCanvas(TEX, TEX);
  let outside, offA, offB, asphalt;
  if (D.theme === "sea") {
    outside = "#2f7fd0";
    g.fillStyle = outside; g.fillRect(0, 0, TEX, TEX);
    g.fillStyle = "#4a98e4"; for (let i = 0; i < 2500; i++) g.fillRect(Math.floor(R() * TEX), Math.floor(R() * TEX), 6 + Math.floor(R() * 8), 2);
    strokeLoop(g, P, 300, "#e8f4ff"); strokeLoop(g, P, 286, "#d8c890");
    strokeLoop(g, P, 270, "#ecd690");
    offA = "#d8c27a"; offB = "#f6e4a8";
    for (let i = 0; i < 30000; i++) { g.fillStyle = R() < 0.5 ? offA : offB; const x = Math.floor(R() * TEX), y = Math.floor(R() * TEX); g.fillRect(x, y, 2, 2); }
    // re-flood the sea outside the sand (specks above painted it)
    const [mc, mg] = mkCanvas(TEX, TEX); strokeLoop(mg, P, 286, "#fff");
    const sand = mg.getImageData(0, 0, TEX, TEX).data;
    const im = g.getImageData(0, 0, TEX, TEX), d = im.data, so = hex(outside), s2 = hex("#4a98e4");
    for (let i = 0; i < TEX * TEX; i++) if (sand[i * 4] < 100) { const wv = ((i % TEX) + ((i / TEX) | 0) * 3) % 37 < 3; const cc = wv ? s2 : so; d[i * 4] = cc[0]; d[i * 4 + 1] = cc[1]; d[i * 4 + 2] = cc[2]; }
    g.putImageData(im, 0, 0);
    asphalt = "#6c6a78";
    strokeLoop(g, P, curbW, "#f4f4f4"); strokeLoop(g, P, curbW, "#e02a3a", [8, 8]);
  } else if (D.theme === "city") {
    outside = "#3c3846";
    g.fillStyle = "#423e4c"; g.fillRect(0, 0, TEX, TEX);
    for (let i = 0; i < 260; i++) { // rooftops
      const x = Math.floor(R() * TEX), y = Math.floor(R() * TEX), w = 30 + Math.floor(R() * 60), h = 30 + Math.floor(R() * 60);
      g.fillStyle = ["#5a4c5e", "#4c5466", "#6a5048", "#504a5a"][Math.floor(R() * 4)]; g.fillRect(x, y, w, h);
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x, y + h - 4, w, 4);
    }
    strokeLoop(g, P, 150, "#a8a4b0");
    // paving grid
    const [mc, mg] = mkCanvas(TEX, TEX); strokeLoop(mg, P, 150, "#fff");
    const pm = mg.getImageData(0, 0, TEX, TEX).data;
    const im = g.getImageData(0, 0, TEX, TEX), d = im.data;
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
      const i = y * TEX + x; if (pm[i * 4] < 100) continue;
      if (x % 16 === 0 || y % 16 === 0) { d[i * 4] -= 26; d[i * 4 + 1] -= 26; d[i * 4 + 2] -= 22; }
    }
    g.putImageData(im, 0, 0);
    offA = "#a8a4b0";
    asphalt = "#4a4856";
    strokeLoop(g, P, curbW, "#f4f4f4"); strokeLoop(g, P, curbW, "#2860d8", [8, 8]);
  } else {
    outside = "#0e0820";
    g.fillStyle = outside; g.fillRect(0, 0, TEX, TEX);
    for (let i = 0; i < 20000; i++) { g.fillStyle = R() < 0.92 ? "#1a1030" : "#ff4fd0"; g.fillRect(Math.floor(R() * TEX), Math.floor(R() * TEX), 2, 2); }
    strokeLoop(g, P, 140, "#1e1236");
    const [mc, mg] = mkCanvas(TEX, TEX); strokeLoop(mg, P, 140, "#fff");
    const pm = mg.getImageData(0, 0, TEX, TEX).data;
    const im = g.getImageData(0, 0, TEX, TEX), d = im.data;
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
      const i = y * TEX + x; if (pm[i * 4] < 100) continue;
      const chk = ((x >> 4) + (y >> 4)) & 1;
      if (chk) { d[i * 4] = 0x2a; d[i * 4 + 1] = 0x16; d[i * 4 + 2] = 0x48; }
    }
    g.putImageData(im, 0, 0);
    asphalt = "#2c2a3c";
    strokeLoop(g, P, curbW, "#4ff0ff"); strokeLoop(g, P, curbW, "#ff4fd0", [8, 8]);
  }
  strokeLoop(g, P, roadW, asphalt);
  if (D.theme === "city") strokeLoop(g, P, 2, "#f4f4f4", [10, 12]);
  if (D.theme === "night") { strokeLoop(g, P, roadW - 6, "rgba(255,79,208,0.25)", [2, 30]); }

  // checkered start/finish line
  const p0 = P[0], a0 = tan[0], nx = -Math.sin(a0), ny = Math.cos(a0), fx = Math.cos(a0), fy = Math.sin(a0);
  const sq = 4;
  for (let s = -roadW / 2; s < roadW / 2; s += sq) for (let r = 0; r < 3; r++) {
    g.fillStyle = ((Math.floor((s + 100) / sq) + r) & 1) ? "#ffffff" : "#111118";
    const x = p0.x + nx * s + fx * (r * sq - 6), y = p0.y + ny * s + fy * (r * sq - 6);
    g.save(); g.translate(x, y); g.rotate(a0); g.fillRect(0, 0, sq + 0.6, sq + 0.6); g.restore();
  }
  // pads
  const pads = [];
  for (const [fr, type, lat] of D.pads) {
    const i = Math.floor(fr * n), p = P[i], a = tan[i];
    pads.push({ i, type, lat, x: p.x, y: p.y, a, w: type === "jump" ? roadW : 22 });
    g.save(); g.translate(p.x - Math.sin(a) * lat, p.y + Math.cos(a) * lat); g.rotate(a);
    if (type === "boost") {
      g.fillStyle = "#ff9a1a"; g.fillRect(-10, -11, 20, 22);
      g.fillStyle = "#ffe24a"; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-8 + k * 6, -8); g.lineTo(-3 + k * 6, 0); g.lineTo(-8 + k * 6, 8); g.lineTo(-5 + k * 6, 8); g.lineTo(0 + k * 6, 0); g.lineTo(-5 + k * 6, -8); g.fill(); }
    } else {
      for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? "#ffffff" : "#ff4fd0"; g.fillRect(-12 + k * 4, -roadW / 2, 4, roadW); }
      g.fillStyle = "#ffe24a"; g.fillRect(10, -roadW / 2, 3, roadW);
    }
    g.restore();
  }
  // subtle per-pixel dither noise for a 16-bit texture feel
  const im = g.getImageData(0, 0, TEX, TEX), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const nz = ((i * 2654435761) >>> 28) - 8; d[i] = clamp(d[i] + nz, 0, 255); d[i + 1] = clamp(d[i + 1] + nz, 0, 255); d[i + 2] = clamp(d[i + 2] + nz, 0, 255); }
  g.putImageData(im, 0, 0);
  const tex = new Uint32Array(g.getImageData(0, 0, TEX, TEX).data.buffer.slice(0));

  // drivable mask (asphalt + curbs)
  const [mc, mg] = mkCanvas(TEX, TEX);
  mg.fillStyle = "#000"; mg.fillRect(0, 0, TEX, TEX); strokeLoop(mg, P, curbW, "#fff");
  const md = mg.getImageData(0, 0, TEX, TEX).data, mask = new Uint8Array(TEX * TEX);
  const deepW = D.theme === "sea" ? 286 : D.theme === "city" ? 150 : 140;
  mg.fillStyle = "#000"; mg.fillRect(0, 0, TEX, TEX); strokeLoop(mg, P, deepW, "#fff");
  const dd = mg.getImageData(0, 0, TEX, TEX).data;
  for (let i = 0; i < TEX * TEX; i++) mask[i] = md[i * 4] > 127 ? 1 : dd[i * 4] > 127 ? 0 : 2;

  // item boxes: rows of 4 across the road
  const boxes = [];
  for (const fr of D.boxes) {
    const i = Math.floor(fr * n), p = P[i], a = tan[i];
    for (const lat of [-0.33, -0.11, 0.11, 0.33]) boxes.push({ x: p.x - Math.sin(a) * lat * roadW, y: p.y + Math.cos(a) * lat * roadW, t: 0, i });
  }
  // scenery along both sides
  const scen = [];
  for (let i = 6; i < n; i += 9) {
    const a = tan[i], side = (i / 9) % 2 ? 1 : -1;
    const k = D.scen[Math.floor(R() * D.scen.length)];
    const off = (curbW / 2 + 14 + R() * 20) * side;
    const x = P[i].x - Math.sin(a) * off, y = P[i].y + Math.cos(a) * off;
    // keep scenery off every part of the road
    let ok = true;
    for (let j = 0; j < n; j += 2) if (Math.hypot(P[j].x - x, P[j].y - y) < curbW / 2 + 10) { ok = false; break; }
    if (ok) scen.push({ x, y, k });
  }
  return { ti, def: D, name: D.name, P, n, tan, tex, mask, outside: hex32(outside), roadW, boxes, scen, pads, sky: paintSky(D.theme), texCanvas: c };
}

function nearestIdx(T, x, y, hint, win) {
  const n = T.n; let best = hint, bd = 1e12;
  if (hint < 0 || win < 0) { for (let i = 0; i < n; i++) { const d = (T.P[i].x - x) ** 2 + (T.P[i].y - y) ** 2; if (d < bd) { bd = d; best = i; } } return best; }
  for (let k = -win; k <= win; k++) { const i = (hint + k + n) % n; const d = (T.P[i].x - x) ** 2 + (T.P[i].y - y) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
function surface(T, x, y) { const xi = x | 0, yi = y | 0; if (xi < 0 || yi < 0 || xi >= TEX || yi >= TEX) return 2; return T.mask[yi * TEX + xi]; }
function onRoad(T, x, y) { return surface(T, x, y) === 1; }
