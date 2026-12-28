import { NextResponse } from "next/server";
import { site } from "@/config/site";
export const revalidate = 3600;
export async function GET() {
  const h: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "portfolio" }; if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const u = site.github.user, get = async (p: string) => { const r = await fetch(`https://api.github.com/${p}`, { headers: h, next: { revalidate }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    const [me, repos] = await Promise.all([get(`users/${u}`), get(`users/${u}/repos?per_page=60&sort=pushed`)]);
    return NextResponse.json({ login: me.login, avatar: me.avatar_url, since: me.created_at, bio: me.bio, repos: (repos as Record<string, unknown>[]).filter((r) => !r.fork && !r.private && !site.github.hidden.includes(r.name as string)).map((r) => ({ name: r.name, about: r.description, lang: r.language, url: r.html_url, pushed: r.pushed_at, stars: r.stargazers_count })) });
  } catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); }
}
