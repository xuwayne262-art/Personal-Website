// Print /resume to the PDF the site links to, plus a picture of it for the Files app: node tools/resume.mjs  (needs the site running, BASE=http://localhost:3100)
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
await p.goto(`${process.env.BASE ?? "http://localhost:3100"}/resume`, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "/tmp/resume.png" });
await p.pdf({ path: "public/files/wayne-xu-resume.pdf", preferCSSPageSize: true, printBackground: true, tagged: true });
execFileSync(process.env.PYTHON ?? "python3", ["-c", "from PIL import Image; Image.open('/tmp/resume.png').convert('RGB').save('public/files/wayne-xu-resume.webp',quality=86)"]);
await b.close();
