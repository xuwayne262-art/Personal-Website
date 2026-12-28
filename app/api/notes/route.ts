import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
export const dynamic = "force-static";
/** Reads content/notes/<id>.<en|zh>.md at build time. A note with only one language is shown in both. */
export async function GET() {
  const dir = path.join(process.cwd(), "content/notes"), out: Record<string, { id: string; folder: string; date: string } & Record<string, unknown>> = {};
  for (const f of (await readdir(dir)).sort()) {
    const m = /^(.+)\.(en|zh)\.md$/.exec(f); if (!m) continue; const raw = await readFile(path.join(dir, f), "utf8"), h = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw); if (!h) continue;
    const meta = Object.fromEntries(h[1].split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
    const e = (out[m[1]] ??= { id: m[1], folder: meta.folder, date: meta.date }); e[m[2]] = { title: meta.title, body: h[2].trim() };
  }
  return NextResponse.json(Object.values(out).map((e) => ({ ...e, en: e.en ?? e.zh, zh: e.zh ?? e.en })).sort((a, b) => b.date.localeCompare(a.date)));
}
