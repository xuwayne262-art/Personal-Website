import { XMLParser } from "fast-xml-parser";
import { NextResponse } from "next/server";
import { feeds, keywords, type Topic } from "@/config/feeds";
export const revalidate = 900;
export interface Story { id: string; title: string; url: string; source: string; at: number; summary: string; image?: string; topics: Topic[]; company?: boolean }

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", processEntities: true, htmlEntities: true });
const text = (x: unknown): string => (typeof x === "string" ? x : typeof x === "number" ? String(x) : x && typeof x === "object" && "#text" in x ? text((x as Record<string, unknown>)["#text"]) : "");
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&(rsquo|lsquo|#39|apos);/g, "’").replace(/\s+/g, " ").trim();
const https = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href.replace(/^http:/, "https:") : ""; } catch { return ""; } };
const base = process.env.NEWS_FEED_PROXY; // tests only: serves saved feeds from a local folder

export async function GET() {
  const failed: string[] = [];
  const lists = await Promise.all(feeds.map(async (f) => {
    try {
      const r = await fetch(base ? `${base}?u=${encodeURIComponent(f.url)}` : f.url, { signal: AbortSignal.timeout(7000), next: { revalidate }, headers: { "User-Agent": "Mozilla/5.0 (compatible; RSS reader)", Accept: "application/rss+xml, application/xml, text/xml" } });
      if (!r.ok) throw new Error(String(r.status));
      const x = parser.parse(await r.text()), raw = x?.rss?.channel?.item ?? x?.feed?.entry ?? [], items = (Array.isArray(raw) ? raw : [raw]).slice(0, 25);
      return items.map((i: Record<string, unknown>): Story | null => {
        const link = i.link as unknown, url = https(text(link) || ((link as Record<string, string>)?.["@href"] ?? "")), title = plain(text(i.title)), at = Date.parse(text(i.pubDate) || text(i.published) || text(i.updated)), all = plain(text(i.description) || text(i.summary)).replace(/\s*The post .{3,200}? appeared first on .*$/i, "").replace(/\s*\{[a-z]+\}/gi, "").trim();
        if (!url || !title || !Number.isFinite(at) || at > Date.now() + 864e5 || /\/(iplayer|sounds)\//.test(url)) return null;
        const m = [i["media:thumbnail"], i["media:content"], i.enclosure].flat().find((q) => (q as Record<string, string>)?.["@url"] && !/\.(mp3|mp4|m4a)/.test((q as Record<string, string>)["@url"])) as Record<string, string> | undefined;
        const topics = new Set<Topic>([f.topic]); for (const [k, re] of Object.entries(keywords)) if (re!.test(title)) topics.add(k as Topic);
        return { id: url, title, url, source: f.source, at: Math.min(at, Date.now()), summary: all.length > 190 ? all.slice(0, 190).replace(/\s\S*$/, "") + "…" : all, image: m ? https(m["@url"]) || undefined : undefined, topics: [...topics], company: f.company };
      }).filter(Boolean) as Story[];
    } catch { failed.push(f.source); return []; }
  }));
  // same story filed twice, or one feed crowding out the rest
  const seen = new Set<string>(), stories = lists.flat().sort((a, b) => b.at - a.at).filter((s) => { const k = s.title.toLowerCase().replace(/\W+/g, ""), u = s.url.replace(/[?#].*$/, ""); if (seen.has(k) || seen.has(u)) return false; seen.add(k).add(u); return true; }).slice(0, 120);
  return NextResponse.json({ stories, failed, at: Date.now() }, { status: stories.length ? 200 : 502, headers: { "Cache-Control": stories.length ? "public, s-maxage=900, stale-while-revalidate=3600" : "no-store" } });
}
