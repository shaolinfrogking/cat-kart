import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.goto("file:///workspace/cat-kart/cat-kart.html");
await new Promise(r => setTimeout(r, 500));
const url = await p.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 640; c.height = 300; const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  g.fillStyle = "#6c6a78"; g.fillRect(0, 0, 640, 300);
  let x = 4;
  for (let id = 0; id < 5; id++) { g.drawImage(SPR.kart[id]["0_0"], 4 + id * 110, 4, 102, 90); }
  for (let l = -2; l <= 2; l++) g.drawImage(SPR.kart[0][l + "_1"], 4 + (l + 2) * 80, 100, 68, 60);
  g.drawImage(SPR.portrait, 420, 100, 78, 84);
  let i = 0; for (const k in SPR.icon) { g.drawImage(SPR.icon[k], 4 + i * 50, 200, 48, 48); i++; }
  g.drawImage(SPR.box[0], 410, 200, 54, 54);
  i = 0; for (const k in SPR.scen) { g.drawImage(SPR.scen[k], 470 + (i % 4) * 42, 190 + Math.floor(i / 4) * 55, SPR.scen[k].width, SPR.scen[k].height); i++; }
  return c.toDataURL();
});
const fs = await import("fs"); fs.writeFileSync("/tmp/sheet.png", Buffer.from(url.split(",")[1], "base64"));
await b.close();
