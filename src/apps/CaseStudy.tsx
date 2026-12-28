"use client";
import { site } from "@/config/site";
import { caseStudy } from "@/content/case-study";
import { useT } from "@/store/ui";
import { asset } from "@/lib/asset";

export function CaseStudy({ openDemo, openLive }: { openDemo?: () => void; openLive?: () => void }) {
  const t = useT();
  return (
    <article className="case">
      <header>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/ucsdplans.png")} alt="" width={64} height={64} /><h1>UCSDPlans</h1><p>{t.l(caseStudy.lead)}</p>
        <div className="case-go">{openLive ? <button className="btn pri" onClick={openLive}>{t("Visit the live site", "访问网站")}</button> : <a className="btn pri" href={site.links.ucsdplans} target="_blank" rel="noreferrer">{t("Visit the live site", "访问网站")}</a>}{openDemo && <button className="btn" onClick={openDemo}>{t("Try the demo", "体验演示")}</button>}</div></header>
      <dl className="case-n">{caseStudy.numbers.map((n) => <div key={n.v}><dt>{n.v}</dt><dd>{t.l(n.l)}</dd></div>)}</dl>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <figure><img src={asset("/files/ucsdplans-course.webp")} alt={t("A UCSDPlans course page for ECON 100A showing its average grade, prerequisites and instructor", "UCSDPlans 上 ECON 100A 的课程页，显示平均成绩、先修要求与教师")} loading="lazy" width={1770} height={1105} /><figcaption>{t("A course page: past grades, prerequisites, who is teaching, and how full it is.", "课程页：历史成绩、先修要求、授课教师和选课人数。")}</figcaption></figure>
      {caseStudy.sections.map((s) => <section key={s.h.en}><h2>{t.l(s.h)}</h2>{s.p.map((p) => <p key={p.en}>{t.l(p)}</p>)}{s.list && <ul>{s.list.map((x) => <li key={x.h.en}><b>{t.l(x.h)}</b> {t.l(x.p)}</li>)}</ul>}</section>)}
      <p className="fine">{t.l(site.ucsdplans.independence)}</p>
    </article>
  );
}
