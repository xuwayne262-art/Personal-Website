// node tools/shots/shot.mjs <outdir> <name:WxH:path[:touch][:steps]> ...   steps: ;-separated "click=sel" "wait=ms" "key=Escape" "eval=js" "shot=name"
import { chromium } from "playwright-core";
const [out, ...jobs] = process.argv.slice(2), base = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const run = async (job) => {
  const [name, size, path, mode = "", ...rest] = job.split("|"), [w, h] = size.split("x").map(Number), touch = mode.includes("t"), t0 = Date.now();
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR ?? 1), hasTouch: touch, isMobile: touch, reducedMotion: mode.includes("m") ? "no-preference" : "reduce", locale: mode.includes("z") ? "zh-CN" : "en-US", timezoneId: "America/Los_Angeles" });
  const p = await c.newPage(), log = [];
  if (process.env.PREFS) await p.addInitScript((x) => localStorage.setItem("wx-prefs", JSON.stringify({ state: JSON.parse(x), version: 1 })), process.env.PREFS);
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver|tradingview-widget.com|THREE.Clock|KHR_parallel/.test(m.text()) && log.push(`${m.type()}: ${m.text().slice(0, 260)}`)); p.on("pageerror", (e) => log.push("PAGE ERROR " + String(e).slice(0, 400)));
  await p.goto(base + path, { waitUntil: "commit" }); await p.waitForSelector('.stage[data-ready="true"]', { timeout: 15000 }).catch(() => log.push("never ready"));
  await p.waitForTimeout(1500);
  for (const s of (rest.join("|") || "").split(";;").filter(Boolean)) {
    const i = s.indexOf("="), k = s.slice(0, i), v = s.slice(i + 1);
    try {
      if (k === "click") await p.locator(v).first().click({ timeout: 6000 }); else if (k === "wait") await p.waitForTimeout(+v); else if (k === "key") await p.keyboard.press(v); else if (k === "type") await p.keyboard.type(v);
      else if (k === "eval") console.log(name, "→", JSON.stringify(await p.evaluate(v))); else if (k === "shot") await p.screenshot({ path: `${out}/${name}-${v}.jpg`, type: "jpeg", quality: 88 });
      else if (k === "drag") { const [x, y, X, Y, n = 8] = v.split(",").map(Number); await p.mouse.move(x, y); await p.mouse.down(); for (let j = 1; j <= n; j++) { await p.mouse.move(x + ((X - x) * j) / n, y + ((Y - y) * j) / n); await p.waitForTimeout(16); } await p.mouse.up(); }
      else if (k === "rclick") await p.locator(v).first().click({ button: "right", timeout: 6000 });
    } catch (e) { log.push(`step ${s}: ${String(e).slice(0, 200)}`); }
  }
  await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 }); console.log(name, Date.now() - t0 + "ms", [...new Set(log)].join("\n   ") || "clean"); await c.close();
};
const q = [...jobs]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); })); await b.close();
