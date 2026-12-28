"use client";
import { ExternalLink, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { useT } from "@/store/ui";
import { GH } from "./About";
import { Avatar, Header } from "./ui";
import { asset } from "@/lib/asset";

interface Repo { name: string; about: string | null; lang: string | null; url: string; pushed: string; stars: number }
export default function GitHub() {
  const t = useT(), [d, set] = useState<{ login: string; since: string; repos: Repo[] } | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { fetch("/api/github", { signal: AbortSignal.timeout(12000) }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(set).catch(() => setBad(true)); }, []);
  return (
    <div className="app gh"><Header title="GitHub" right={<a href={site.links.github} target="_blank" rel="noreferrer" aria-label={t("Open GitHub", "打开 GitHub")}><ExternalLink /></a>} /><div className="scroll"><div className="gh-in">
      <div className="gh-me"><Avatar /><div><h1>{site.person.name}</h1><a href={site.links.github} target="_blank" rel="noreferrer">@{site.github.user}</a></div></div>
      <section className="gh-pin">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/ucsdplans.png")} alt="" /><div><b>UCSDPlans</b><p>{t.l(site.ucsdplans.tagline)} Next.js, React, TypeScript, Supabase.</p><a href={site.links.ucsdplans} target="_blank" rel="noreferrer">ucsdplans.com</a></div></section>
      <h2>{t("Public repositories", "公开仓库")}</h2>
      {bad ? <div className="empty"><b>{t("GitHub did not answer", "GitHub 暂无响应")}</b><a className="btn" href={site.links.github} target="_blank" rel="noreferrer"><GH />{t("Open the profile", "打开主页")}</a></div> : !d ? <div className="nw-sk" /> : <ul>{d.repos.map((r) => <li key={r.name}><a href={r.url} target="_blank" rel="noreferrer"><b>{r.name}</b>{r.about && <p>{r.about}</p>}<small>{r.lang}{r.stars > 0 && <><Star />{r.stars}</>} <time>{t("Updated", "更新于")} {new Date(r.pushed).toLocaleDateString(t.locale, { month: "short", day: "numeric", year: "numeric" })}</time></small></a></li>)}</ul>}
    </div></div></div>
  );
}
