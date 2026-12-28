// Re-render the loading stills and the link preview from the real scene: node tools/shots/posters.mjs  (needs the site running, BASE=http://localhost:3100)
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const jobs = [["poster-wide", 1440, 900, 1.25], ["poster-tall", 834, 1194, 1.4], ["poster-phone", 430, 932, 2], ["poster-short", 390, 664, 2], ["poster-land", 932, 430, 1.5], ["og", 1200, 630, 1]].filter(([n]) => process.argv.length < 3 || process.argv.includes(n));
await Promise.all(jobs.map(async ([n, w, h, d]) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, reducedMotion: "reduce", timezoneId: "America/Los_Angeles" })).newPage();
  await p.goto(process.env.BASE ?? "http://localhost:3100"); await p.waitForSelector('.stage[data-ready="true"]'); await p.addStyleTag({ content: (n === "og" ? "" : ".name,") + ".quick,.lights,.hint,.w-nl,.tv,.nf-clock small,.nf-why,.nofeed .btn,.mon .dot,.mon-idle>small,.w-market .mini>:not(.w-top){visibility:hidden!important}.tv,.lights{display:none!important}" }); await p.waitForTimeout(2500);
  await p.screenshot({ path: `/tmp/${n}.png` });
  execFileSync(process.env.PYTHON ?? "python3", ["-c", `from PIL import Image; i=Image.open('/tmp/${n}.png').convert('RGB'); i.save('public/img/${n === "og" ? "og.jpg" : n + ".webp"}',quality=${n === "og" ? 90 : 82})`]);
}));
await b.close();
