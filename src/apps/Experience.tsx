"use client";
import { site } from "@/config/site";
import { span } from "@/lib/when";
import { useT } from "@/store/ui";

/** The jobs in src/config/site.ts, newest first, on one line of time. */
export function Experience() {
  const t = useT();
  return <ol className="xp">{site.experience.map((x) => (
    <li key={x.org.en}><b>{t.l(x.role)}</b><span>{t.l(x.org)}{t(", ", "，")}{t.lang === "en" ? x.kind.en.toLowerCase() : x.kind.zh}</span><small>{span(x, t.locale)} · {t.l(x.place)}</small><p>{t.l(x.did)}</p>{x.skill && <em>{t.l(x.skill)}</em>}</li>
  ))}</ol>;
}
