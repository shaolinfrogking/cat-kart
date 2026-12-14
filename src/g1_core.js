"use strict";
/* ===================== CAT KART: Birthday Edition =====================
   Original 16-bit style kart racer. Mode-7 style ground, sprite karts.
   ===================================================================== */
const W = 320, H = 224;
const HOR = 64;            // horizon line
const FOCAL = 170;         // projection focal length (px)
const CAM_H = 22;          // camera height (world units)
const CAM_D = 34;          // camera distance behind kart
const SPR_K = 1.2;         // sprite size multiplier
const TEX = 1024;
const LAPS = 3;
const ROAD_W = 56;         // asphalt width
const CURB_W = 66;         // asphalt + curbs

const cv = document.getElementById("c");
const ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function wrapAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function mkRand(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgba32(r, g, b, a) { return ((a === undefined ? 255 : a) << 24 | b << 16 | g << 8 | r) >>> 0; }
function hex32(c) { const [r, g, b] = hex(c); return rgba32(r, g, b); }
function mkCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; return [c, g]; }

/* ---------- 8x8 font ---------- */
const FONT = {};
(function buildFont() {
  const hx = {
    " ": "0000000000000000", "A": "183C66667E666600", "B": "7C66667C66667C00", "C": "3C66606060663C00",
    "D": "786C6666666C7800", "E": "7E60607C60607E00", "F": "7E60607C60606000", "G": "3C6660606E663C00",
    "H": "6666667E66666600", "I": "3C18181818183C00", "J": "1E0C0C0C6C6C3800", "K": "666C7870786C6600",
    "L": "6060606060607E00", "M": "63777F6B63636300", "N": "6666767E6E666600", "O": "3C66666666663C00",
    "P": "7C66667C60606000", "Q": "3C6666666C663E00", "R": "7C66667C786C6600", "S": "3C66603C06663C00",
    "T": "7E18181818181800", "U": "6666666666663C00", "V": "66666666663C1800", "W": "6363636B7F776300",
    "X": "66663C183C666600", "Y": "6666663C18181800", "Z": "7E060C1830607E00", "0": "3C666E7666663C00",
    "1": "1838181818183C00", "2": "3C66060C18307E00", "3": "3C66061C06663C00", "4": "0C1C3C6C7E0C0C00",
    "5": "7E607C0606663C00", "6": "3C66607C66663C00", "7": "7E060C1818181800", "8": "3C66663C66663C00",
    "9": "3C66663E06663C00", "&": "3C668C3C72663B00", "!": "1818181818001800", ".": "0000000000181800",
    "/": "00060C1830600000", ":": "0018180000181800", "-": "0000007E00000000", "'": "1818180000000000",
    "?": "3C66060C18001800", "+": "0018187E18180000", "×": "00663C183C660000", "%": "62660C1830664600",
    "(": "0C18303030180C00", ")": "30180C0C0C183000", ",": "0000000000181830", "<": "0C18306030180C00",
    ">": "30180C060C183000", "#": "6C6CFE6CFE6C6C00", "*": "00663CFF3C660000",
  };
  for (const [ch, h] of Object.entries(hx)) {
    const rows = [];
    for (let i = 0; i < 8; i++) rows.push(parseInt(h.substr(i * 2, 2), 16));
    FONT[ch] = rows;
  }
})();
const fontCache = new Map();
function glyph(ch, col) {
  const key = ch + col;
  let c = fontCache.get(key);
  if (c) return c;
  const rows = FONT[ch] || FONT["?"];
  const [cc, g] = mkCanvas(8, 8);
  g.fillStyle = col;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((rows[y] >> (7 - x)) & 1) g.fillRect(x, y, 1, 1);
  fontCache.set(key, cc);
  return cc;
}
function text(g, s, x, y, col, sc, align) {
  sc = sc || 1; s = String(s).toUpperCase();
  const w = s.length * 8 * sc;
  let px = x;
  if (align === "c") px = Math.round(x - w / 2);
  if (align === "r") px = Math.round(x - w);
  for (let i = 0; i < s.length; i++) g.drawImage(glyph(s[i], col || "#fff"), px + i * 8 * sc, y, 8 * sc, 8 * sc);
}
function textO(g, s, x, y, col, sc, align, oc) {
  sc = sc || 1;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [1, 2], [0, 2], [-1,2]])
    text(g, s, x + dx * sc, y + dy * sc, oc || "#100818", sc, align);
  text(g, s, x, y, col, sc, align);
}

/* ---------- tiny pixel-art builder (with auto outline) ---------- */
function Pix(w, h) {
  const d = new Array(w * h).fill(null);
  const o = {
    w, h, d,
    r(x, y, ww, hh, c) { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (i >= 0 && j >= 0 && i < w && j < h) d[j * w + i] = c; return o; },
    p(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = c; return o; },
    clr(x, y) { if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = null; return o; },
    rows(x0, y0, rows, pal) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch !== "." && pal[ch]) o.p(x0 + i, y0 + j, pal[ch]); } }); return o; },
    outline(col) {
      col = col || "#120a14";
      const add = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (d[y * w + x]) continue;
        if ((x > 0 && d[y * w + x - 1] && d[y * w + x - 1] !== col) || (x < w - 1 && d[y * w + x + 1] && d[y * w + x + 1] !== col) ||
            (y > 0 && d[(y - 1) * w + x] && d[(y - 1) * w + x] !== col) || (y < h - 1 && d[(y + 1) * w + x] && d[(y + 1) * w + x] !== col)) add.push(y * w + x);
      }
      for (const i of add) d[i] = col;
      return o;
    },
    canvas() {
      const [c, g] = mkCanvas(w, h);
      const im = g.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        if (!d[i]) continue;
        const [r, gg, b] = hex(d[i]);
        im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      return c;
    },
  };
  return o;
}
function flipH(c) { const [f, g] = mkCanvas(c.width, c.height); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return f; }

/* ---------- characters ---------- */
const RACERS = [
  { name: "CAT",   kart: "#1c1a22", kartHi: "#3a3644", trim: "#e8b43c", jacket: "#16141c", jacketHi: "#e8b43c", hair: "#a8804e", hairHi: "#d6b071", hairSh: "#76552f", skin: "#f3c9a6", num: "#e8b43c", css: "#e8b43c" },
  { name: "BEV",   kart: "#16a596", kartHi: "#5fe0cf", trim: "#f4f4f4", jacket: "#0f6a62", jacketHi: "#9ff2e4", hair: "#5a3820", hairHi: "#86593a", hairSh: "#3c2414", skin: "#eab48e", num: "#f4f4f4", css: "#16a596" },
  { name: "SHAZ",  kart: "#ef7820", kartHi: "#ffb15e", trim: "#fff0c8", jacket: "#a84a12", jacketHi: "#ffd08a", hair: "#a43c22", hairHi: "#d8653e", hairSh: "#702414", skin: "#f0c09a", num: "#fff0c8", css: "#ef7820" },
  { name: "TRISH", kart: "#8848d6", kartHi: "#bf8cff", trim: "#ffe4ff", jacket: "#5a2c98", jacketHi: "#e0b8ff", hair: "#e9dca6", hairHi: "#fff6d2", hairSh: "#b8a670", skin: "#f6d2b8", num: "#ffe4ff", css: "#8848d6" },
  { name: "DAWN",  kart: "#de3448", kartHi: "#ff7c8c", trim: "#ffe2e2", jacket: "#981c2c", jacketHi: "#ffb0b8", hair: "#2a1c1c", hairHi: "#4c3434", hairSh: "#140c0c", skin: "#c88a64", num: "#ffe2e2", css: "#de3448" },
];

/* Kart seen from behind, 32x30. lean -2..2, f = animation frame 0/1 */
function makeKart(P, lean, f) {
  const p = Pix(34, 30), L = lean;
  const hx = 17 + Math.round(L * 0.6);
  // front wheels peeking (shift with steering)
  const fw = L * 1;
  p.r(3 + fw, 12, 5, 6, "#1a1a1e").r(26 + fw, 12, 5, 6, "#1a1a1e");
  p.r(4 + fw, 13, 1, 4, "#3a3a42").r(29 + fw, 13, 1, 4, "#3a3a42");
  // long hair streaming behind (wind)
  const wv = f ? 1 : 0;
  p.r(hx - 7, 8, 14, 10, P.hair);
  p.r(hx - 8 - wv, 10, 2, 6, P.hair).r(hx + 6 + wv, 10, 2, 6, P.hair);
  p.r(hx - 9 - wv, 13, 1, 4, P.hairSh).r(hx + 8 + wv, 13, 1, 4, P.hairSh);
  // shoulders / jacket
  p.r(hx - 9, 11, 18, 7, P.jacket);
  p.r(hx - 9, 11, 2, 6, P.jacketHi).r(hx + 7, 11, 2, 6, P.jacketHi);
  // hair down the back (over the jacket)
  p.r(hx - 5, 8, 10, 11, P.hair);
  p.r(hx - 4, 9, 1, 9, P.hairHi).r(hx - 1, 8, 1, 10, P.hairHi).r(hx + 2, 9, 1, 8, P.hairHi);
  p.r(hx - 5, 18, 10, 1, P.hairSh).r(hx - 3 + wv, 19, 6, 1, P.hairSh);
  // head (back of head, hair) + swept-back crown
  p.r(hx - 5, 1, 10, 9, P.hair).r(hx - 4, 0, 8, 1, P.hair);
  p.r(hx - 3, 1, 2, 6, P.hairHi).r(hx + 1, 2, 1, 6, P.hairHi);
  p.r(hx - 5, 7, 1, 3, P.hairSh).r(hx + 4, 7, 1, 3, P.hairSh);
  // ears with BIG GOLD HOOPS (Cat's signature; rivals get small studs/hoops)
  p.r(hx - 6, 5, 1, 2, P.skin).r(hx + 5, 5, 1, 2, P.skin);
  if (P.name === "CAT") {
    const G = "#f4c64a", Gd = "#b07c18";
    // big gold hoops, drawn last-ish so they sit over the hair
    for (const [cx, m] of [[hx - 7, -1], [hx + 6, 1]]) {
      const ring = [[0, 6], [m, 6], [-m, 7], [2 * m, 7], [-m, 8], [2 * m, 8], [-m, 9], [2 * m, 9], [0, 10], [m, 10]];
      for (const [dx, dy] of ring) p.p(cx + dx, dy + 1, dy >= 9 ? Gd : G);
    }
  } else {
    p.p(hx - 6, 7, "#e8e8f0").p(hx + 5, 7, "#e8e8f0");
  }
  // arms to the wheel
  p.r(hx - 11, 14, 3, 4, P.jacket).r(hx + 8, 14, 3, 4, P.jacket);
  p.r(hx - 11, 17, 2, 2, P.skin).r(hx + 9, 17, 2, 2, P.skin);
  // seat back
  p.r(10, 17, 14, 4, "#26222c").r(11, 17, 12, 1, "#3a3440");
  // body
  p.r(5, 19, 24, 6, P.kart);
  p.r(5, 19, 24, 1, P.kartHi).r(5, 19, 2, 6, P.kartHi);
  p.r(5, 22, 24, 1, P.trim);
  // number plate + engine
  p.r(12, 21, 10, 6, "#2c2c34").r(13, 22, 8, 3, P.num);
  p.r(15, 23, 4, 1, "#2c2c34");
  p.r(10, 25, 2, 3, "#b8bcc8").r(22, 25, 2, 3, "#b8bcc8");
  p.p(10, 27, "#6a6e78").p(23, 27, "#6a6e78");
  // rear tyres
  const tread = f ? 1 : 0;
  for (const tx of [0, 27]) {
    p.r(tx, 18, 7, 11, "#18181c");
    for (let y = 18 + tread; y < 29; y += 2) p.r(tx + 1, y, 5, 1, "#34343c");
    p.r(tx === 0 ? 5 : 27, 21, 2, 5, P.trim === "#e8b43c" ? "#e8b43c" : "#9aa0ac");
  }
  return p.outline().canvas();
}

/* Cat's HUD portrait (24x26): long browny-blonde hair, gold hoops, pink lips, black top, gold necklace */
function makePortrait() {
  const p = Pix(26, 28);
  const H1 = "#a8804e", HH = "#d6b071", HS = "#76552f", S = "#f3c9a6", SS = "#dba585";
  p.r(3, 3, 20, 22, H1);                 // hair mass behind
  p.r(2, 10, 2, 14, H1).r(22, 10, 2, 14, H1);
  p.r(2, 18, 1, 6, HS).r(23, 18, 1, 6, HS);
  p.r(7, 5, 12, 13, S);                  // face
  p.clr(7, 5).clr(18, 5).p(7, 17, H1).p(18, 17, H1);
  p.r(8, 17, 10, 1, S);
  p.r(5, 1, 16, 4, H1).r(6, 0, 14, 1, H1);// swept-back top
  p.r(8, 1, 1, 4, HH).r(11, 0, 1, 4, HH).r(15, 1, 1, 3, HH).r(18, 2, 1, 3, HH);
  p.r(6, 5, 1, 8, HS).r(19, 5, 1, 8, HS);
  p.r(5, 4, 2, 14, H1).r(19, 4, 2, 14, H1);
  p.r(5, 6, 1, 10, HH).r(20, 7, 1, 10, HH);
  p.r(9, 8, 3, 1, "#7a5232").r(14, 8, 3, 1, "#7a5232");      // brows
  p.r(9, 10, 2, 2, "#3a2418").r(15, 10, 2, 2, "#3a2418");    // eyes
  p.p(10, 10, "#ffffff").p(16, 10, "#ffffff");
  p.r(8, 10, 1, 1, "#c08a8a").r(17, 10, 1, 1, "#c08a8a");    // soft eye makeup
  p.p(12, 12, SS).p(13, 13, SS);                             // nose
  p.r(8, 13, 2, 1, "#f2a0a8").r(16, 13, 2, 1, "#f2a0a8");    // blush
  p.r(10, 15, 6, 1, "#e05c80").r(11, 16, 4, 1, "#c8466a");   // smile, glossy pink
  p.p(11, 15, "#ffb6c8");
  p.r(11, 18, 4, 3, S).r(11, 20, 4, 1, SS);                  // neck
  p.r(4, 21, 18, 7, "#16141c").r(9, 21, 8, 2, S);            // black top
  p.r(9, 22, 1, 1, "#e8b43c").r(16, 22, 1, 1, "#e8b43c").r(10, 23, 6, 1, "#e8b43c").p(13, 24, "#f4c64a"); // necklace
  p.r(4, 22, 1, 6, "#e8b43c").r(21, 22, 1, 6, "#e8b43c");    // gold trim
  const G = "#f4c64a", Gd = "#b07c18";                       // BIG gold hoops
  for (const [x0, s] of [[4, 1], [21, -1]]) {
    p.p(x0 + s, 12, G).p(x0, 13, G).p(x0, 14, G).p(x0, 15, G).p(x0 + s, 16, Gd).p(x0 + 2 * s, 16, Gd).p(x0 + 3 * s, 15, G).p(x0 + 3 * s, 14, G);
  }
  return p.outline().canvas();
}

/* ---------- items ---------- */
const ITEMS = {
  vodka:   { label: "VODKA",    desc: "Throw it: hit rivals wobble" },
  lipstick:{ label: "LIPSTICK", desc: "Turbo boost" },
  puff:    { label: "POWDER",   desc: "Blinds everyone ahead" },
  heel:    { label: "STILETTO", desc: "Homes in on the racer ahead" },
  handbag: { label: "HANDBAG",  desc: "Fast throw (hold brake: back)" },
  bags:    { label: "SHOPPING", desc: "Drop bags behind you" },
  rail:    { label: "RAIL",     desc: "Drop a clothes rail" },
  triple:  { label: "3 LIPPY",  desc: "Three turbo boosts" },
};
const ITEM_KEYS = ["vodka", "lipstick", "puff", "heel", "handbag", "bags", "rail", "triple"];

function makeItemIcon(k) {
  const p = Pix(16, 16);
  if (k === "vodka") {
    p.r(7, 0, 2, 2, "#d02a3a").r(7, 2, 2, 3, "#cfe8f4").r(5, 5, 6, 10, "#cfe8f4").r(6, 4, 4, 1, "#cfe8f4");
    p.r(6, 6, 1, 8, "#ffffff").r(5, 8, 6, 4, "#f4f4f4").r(6, 9, 4, 2, "#d02a3a").r(9, 6, 1, 8, "#9cc4d8");
  } else if (k === "lipstick" || k === "triple") {
    const one = (x) => {
      p.r(x + 1, 1, 3, 2, "#ff4f8a").r(x + 1, 3, 3, 3, "#e0285e").p(x + 3, 1, null);
      p.r(x, 6, 5, 3, "#f4c64a").r(x, 9, 5, 6, "#c88e20").r(x + 1, 9, 1, 6, "#f4d878").r(x, 8, 5, 1, "#ffe8a0");
    };
    if (k === "triple") { one(0); one(5); one(10); } else { p.r(6, 0, 4, 3, "#ff4f8a").r(6, 3, 4, 4, "#e0285e").r(9, 0, 1, 1, null); p.r(5, 7, 6, 3, "#f4c64a").r(5, 10, 6, 5, "#c88e20").r(6, 10, 1, 5, "#f4d878"); }
  } else if (k === "puff") {
    p.r(2, 5, 12, 8, "#f07ab4").r(3, 4, 10, 1, "#f07ab4").r(3, 13, 10, 1, "#c8508c");
    p.r(4, 6, 8, 5, "#ffd2e6").r(5, 7, 3, 2, "#ffffff").r(2, 9, 12, 1, "#f4c64a");
    p.r(9, 1, 5, 4, "#ffe0ee").r(10, 0, 3, 1, "#ffe0ee");
  } else if (k === "heel") {
    p.r(1, 9, 9, 3, "#e0285e").r(9, 4, 4, 6, "#e0285e").r(12, 4, 2, 2, "#f4c64a");
    p.r(11, 10, 1, 5, "#f4c64a").r(1, 12, 6, 1, "#901838").r(2, 8, 5, 1, "#ff6f9e").r(10, 3, 3, 1, "#ff6f9e");
  } else if (k === "handbag") {
    p.r(3, 2, 10, 1, "#7a5a20").r(3, 2, 1, 4, "#7a5a20").r(12, 2, 1, 4, "#7a5a20");
    p.r(1, 6, 14, 9, "#1e1a24").r(1, 6, 14, 2, "#3a3444").r(6, 8, 4, 3, "#f4c64a").r(7, 9, 2, 1, "#a87418");
  } else if (k === "bags") {
    p.r(1, 5, 7, 10, "#ff5fa8").r(2, 2, 1, 3, "#f4f4f4").r(6, 2, 1, 3, "#f4f4f4").r(2, 2, 5, 1, "#f4f4f4").r(2, 7, 2, 5, "#ffa6d0");
    p.r(8, 7, 7, 8, "#1fb7a8").r(9, 4, 1, 3, "#f4c64a").r(13, 4, 1, 3, "#f4c64a").r(9, 4, 5, 1, "#f4c64a").r(9, 9, 2, 4, "#7fe8dc");
  } else if (k === "rail") {
    p.r(1, 2, 14, 1, "#c8ccd8").r(1, 2, 1, 13, "#c8ccd8").r(14, 2, 1, 13, "#c8ccd8").r(0, 14, 3, 1, "#8a8e98").r(13, 14, 3, 1, "#8a8e98");
    p.r(3, 4, 3, 8, "#e0285e").r(6, 4, 3, 9, "#f4c64a").r(9, 4, 3, 7, "#1fb7a8").r(12, 4, 2, 8, "#8848d6");
    p.r(3, 3, 11, 1, "#6a6e78");
  }
  return p.outline().canvas();
}

function makeItemBox(f) {
  const p = Pix(18, 18);
  const c1 = ["#ff5fa8", "#f4c64a", "#8fe8ff", "#b88cff"][f % 4];
  p.r(1, 1, 16, 16, c1).r(2, 2, 14, 14, "#2a1430").r(3, 3, 12, 12, "#4a2258");
  p.r(2, 2, 14, 1, "#ffffff").r(2, 2, 1, 6, "#ffffff");
  p.rows(5, 4, ["..###...", ".##.##..", "....##..", "...##...", "...##...", "........", "...##..."], { "#": "#ffffff" });
  return p.outline().canvas();
}

/* Scenery billboards */
function makeScenery(kind) {
  if (kind === "palm") {
    const p = Pix(28, 46);
    for (let y = 12; y < 46; y++) { const x = 13 + Math.round(Math.sin(y / 9) * 2); p.r(x, y, 3, 1, (y % 4 < 2) ? "#9a6a38" : "#7a4e26"); }
    const G = "#2fa848", Gd = "#1c7a32";
    p.r(4, 8, 20, 3, G).r(1, 10, 6, 3, G).r(21, 10, 6, 3, G).r(0, 12, 3, 3, Gd).r(25, 12, 3, 3, Gd);
    p.r(8, 4, 12, 4, G).r(11, 1, 6, 3, Gd).r(6, 11, 4, 4, Gd).r(18, 11, 4, 4, Gd).r(12, 10, 4, 3, "#6a4a1a");
    return p.outline().canvas();
  }
  if (kind === "umbrella") {
    const p = Pix(30, 32);
    for (let i = 0; i < 6; i++) p.r(1 + i * 5 - (i === 0 ? 0 : 0), 6 - (i > 0 && i < 5 ? 2 : 0), 5, 4 + (i > 0 && i < 5 ? 2 : 0), i % 2 ? "#ffffff" : "#ff5fa8");
    p.r(4, 2, 22, 2, "#ff5fa8").r(9, 1, 12, 1, "#ffffff");
    p.r(14, 10, 2, 22, "#e8e8f0");
    p.r(4, 26, 22, 4, "#3a8ad8").r(4, 26, 22, 1, "#8ac8ff");
    return p.outline().canvas();
  }
  if (kind === "lamp" || kind === "neonlamp") {
    const p = Pix(12, 48);
    const c = kind === "lamp" ? "#3a3a48" : "#40204a";
    p.r(5, 6, 2, 42, c).r(2, 44, 8, 4, c).r(1, 2, 10, 4, c);
    p.r(2, 6, 8, 2, kind === "lamp" ? "#ffe890" : "#ff7ad0");
    return p.outline().canvas();
  }
  if (kind === "sale") {
    const [c, g] = mkCanvas(44, 40);
    const p = Pix(44, 40);
    p.r(4, 22, 3, 18, "#3a3a48").r(37, 22, 3, 18, "#3a3a48");
    p.r(0, 0, 44, 24, "#d02a3a").r(2, 2, 40, 20, "#ff4058").r(0, 0, 44, 2, "#ffffff");
    g.drawImage(p.outline().canvas(), 0, 0);
    text(g, "SALE", 22, 4, "#ffffff", 1, "c"); text(g, "50%", 22, 13, "#ffe890", 1, "c");
    return c;
  }
  if (kind === "cocktail") {
    const [c, g] = mkCanvas(40, 48);
    const p = Pix(40, 48);
    p.r(18, 26, 4, 22, "#30203a").r(0, 0, 40, 28, "#1a0e26").r(1, 1, 38, 26, "#2a1440");
    p.r(8, 4, 24, 2, "#ff4fd0").r(9, 6, 22, 1, "#ff4fd0").r(11, 7, 18, 2, "#ff4fd0").r(14, 9, 12, 2, "#ff4fd0").r(18, 11, 4, 10, "#ff4fd0").r(12, 21, 16, 2, "#ff4fd0");
    p.r(25, 1, 2, 6, "#8ff0ff").r(27, 2, 3, 3, "#ffe24a");
    g.drawImage(p.canvas(), 0, 0);
    return c;
  }
  if (kind === "bunting" || kind === "cake") {
    const [c, g] = mkCanvas(40, 44);
    const p = Pix(40, 44);
    p.r(3, 16, 3, 28, "#e8e8f0").r(34, 16, 3, 28, "#e8e8f0");
    p.r(0, 0, 40, 18, "#1c1a22").r(1, 1, 38, 16, "#2a2436").r(0, 0, 40, 1, "#e8b43c").r(0, 17, 40, 1, "#e8b43c");
    g.drawImage(p.outline().canvas(), 0, 0);
    text(g, "HAPPY", 20, 1, "#ffd76a", 1, "c"); text(g, "B'DAY", 20, 9, "#ff8cc6", 1, "c");
    return c;
  }
  if (kind === "tyres") {
    const p = Pix(24, 16);
    for (const [x, y] of [[0, 8], [8, 8], [16, 8], [4, 0], [12, 0]]) { p.r(x, y, 8, 8, "#1c1c22").r(x + 2, y + 2, 4, 4, "#3c3c46").r(x + 1, y, 6, 1, "#4a4a56"); }
    p.r(2, 10, 4, 1, "#ff5fa8").r(18, 10, 4, 1, "#ff5fa8");
    return p.outline().canvas();
  }
  return Pix(4, 4).r(0, 0, 4, 4, "#fff").canvas();
}

/* Projectile / hazard sprites (world) */
function makeHazard(k, f) {
  if (k === "bags" || k === "rail" || k === "vodka" || k === "handbag" || k === "heel") return makeItemIcon(k);
  return makeItemIcon("vodka");
}

const SPR = {};
function buildSprites() {
  SPR.kart = RACERS.map(P => {
    const set = {};
    for (let l = -2; l <= 2; l++) for (let f = 0; f < 2; f++) set[l + "_" + f] = makeKart(P, l, f);
    return set;
  });
  SPR.portrait = makePortrait();
  SPR.icon = {}; for (const k of ITEM_KEYS) SPR.icon[k] = makeItemIcon(k);
  SPR.box = [0, 1, 2, 3].map(makeItemBox);
  SPR.scen = {};
  for (const k of ["palm", "umbrella", "lamp", "neonlamp", "sale", "cocktail", "bunting", "tyres"]) SPR.scen[k] = makeScenery(k);
  // mini racer heads for the HUD/minimap
  SPR.dot = RACERS.map(P => { const p = Pix(6, 6); p.r(0, 0, 6, 6, P.css).r(1, 1, 4, 2, P.hair); return p.outline().canvas(); });
}
