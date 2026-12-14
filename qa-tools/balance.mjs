import puppeteer from "puppeteer-core";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 640, height: 480 });
await p.goto("file:///workspace/cat-kart/cat-kart.html"); await sleep(500);
const cups = +(process.argv[2] || 4);
for (const cup of (process.argv[3] || "gp,diva").split(",")) for (const skill of (process.argv[4] || "0.93,1.0").split(",").map(Number)) {
  const res = await p.evaluate(async (cup, skill, cups) => {
    const out = { places: [], racePlaces: [], times: [] };
    for (let c = 0; c < cups; c++) {
      __ck.S.forceAuto = true; __ck.setSkill(skill); startCup(cup);
      for (let r = 0; r < 3; r++) {
        __ck.runSteps(20000);
        const place = __ck.S.lastResults.findIndex(x => x.name === "CAT") + 1; out.racePlaces.push(place); out.times.push(Math.round(__ck.S.player.finishTime / 60));
        if (r < 2) startRace(r + 1); else showFinal();
      }
      const pts = __ck.S.points.slice(); const sorted = pts.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0] || (a[1] === 0 ? -1 : 1));
      out.places.push(sorted.findIndex(x => x[1] === 0) + 1);
      goTitle();
    }
    return out;
  }, cup, skill, cups);
  console.log(cup, "skill", skill, "cup finish:", res.places.join(","), "| race places:", res.racePlaces.join(","), "| times(s):", res.times.join(","));
}
await p.evaluate(() => __ck.reset());
await b.close();
