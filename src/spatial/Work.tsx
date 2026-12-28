"use client";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { site } from "@/config/site";
import { aiHabits, aiLead } from "@/content/ideas";
import { span } from "@/lib/when";
import { copy, mailto } from "@/lib/contact";
import { useT, useUI } from "@/store/ui";
import { asset } from "@/lib/asset";

/** Quick View: the whole professional story on one page, for people with two minutes. */
export function Work({ onClose }: { onClose?: () => void }) {
  const t = useT(), p = site.person, l = site.links, ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (onClose) ref.current?.focus({ preventScroll: true }); }, [onClose]);
  const Nav = ({ to, children }: { to: string; children: React.ReactNode }) => <a href={`#${to}`} onClick={(e) => { e.preventDefault(); document.getElementById(to)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{children}</a>;
  return (
    <div className="work" ref={ref} tabIndex={-1} role={onClose ? "dialog" : undefined} aria-modal={onClose ? true : undefined} aria-label={t("Just the work", "只看作品")}>
      <nav><b>{p.monogram}</b><Nav to="w-about">{t("About", "关于")}</Nav><Nav to="w-plans">UCSDPlans</Nav><Nav to="w-exp">{t("Experience", "经历")}</Nav><Nav to="w-ai">{t("With AI", "与 AI")}</Nav><Nav to="w-contact">{t("Contact", "联系")}</Nav>{l.resume && <a href={asset(l.resume)} target="_blank" rel="noreferrer">{t("Résumé", "简历")}</a>}{onClose ? <button onClick={onClose} aria-label={t("Back to the desk", "返回桌面")}><X /></button> : <a className="end" href="/">{t("See the desk", "查看桌面")}</a>}</nav>
      <main>
        <header id="w-about"><h1>{p.name}</h1><p>{t("Business Economics at UC San Diego. I\u00a0build products and follow the chip industry.", "就读于 UC San Diego 商业经济学专业。我做产品，也关注芯片行业。")}</p><small>{t.l(p.location)}</small></header>
        <section id="w-plans"><h2>UCSDPlans</h2><div className="wk-lead"><p>{t("A course planner for UC San Diego students. It brings past grades, professors, seats and requirements into one page per course, then shows whether the classes fit in a week.", "为 UC San Diego 学生做的选课工具。它把历史成绩、教师、名额与毕业要求按课程汇总到一页，并显示这些课能否排进同一周。")}</p>
          <ul><li><b>1,000+</b>{t("users in the first month", "上线首月用户")}</li><li><b>11,131</b>{t("grade records", "条成绩记录")}</li><li><b>8,377</b>{t("courses", "门课程")}</li></ul></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <a className="wk-shot" href={l.ucsdplans} target="_blank" rel="noreferrer"><img src={asset("/files/ucsdplans-home.webp")} alt={t("UCSDPlans home page with course search and the Winter 2027 calendar", "UCSDPlans 首页，包含课程搜索与 2027 冬季校历")} width={1770} height={1105} loading="lazy" /></a>
          <p className="wk-links"><a href={l.ucsdplans} target="_blank" rel="noreferrer">{t("Visit ucsdplans.com", "访问 ucsdplans.com")}<ArrowUpRight /></a><a href="/ipad/safari?tab=case" onClick={(e) => { if (!onClose) return; e.preventDefault(); dispatchEvent(new CustomEvent("wx-open", { detail: { app: "safari", params: { tab: "case" } } })); useUI.getState().set({ work: false }); }}>{t("Read the case study", "阅读案例介绍")}</a></p></section>
        <section id="w-exp"><h2>{t("Experience", "经历")}</h2><dl>{site.experience.map((x) => <div key={x.org.en}><dt>{span(x, t.locale)}<small>{t.l(x.kind)}{t(", ", "，")}{t.l(x.place)}</small></dt><dd><b>{t.l(x.role)}{t(", ", "，")}{t.l(x.org)}</b><p>{t.l(x.did)}{x.org.en === "UCSDPlans" && t(" Designed, built and run by me with Next.js, React, TypeScript and Supabase.", "由我设计、开发并运营，使用 Next.js、React、TypeScript 与 Supabase。")}</p></dd></div>)}
          <div><dt>{t("Education", "教育")}</dt><dd><b>{t.l(p.schoolLong)}</b><p>{t.l(p.major)}{t(", minor in ", "，辅修")}{t.l(p.minor)}</p></dd></div>
          <div><dt>{t("Works with", "使用工具")}</dt><dd><p>{[...site.skills, t.l(site.skillsNote)].join(", ")}</p></dd></div>
          <div><dt>{t("Follows", "关注领域")}</dt><dd><p>{t("Equity research, semiconductor manufacturing, DRAM and HBM memory, artificial intelligence.", "股票研究、半导体制造、DRAM 与 HBM 存储、人工智能。")}</p></dd></div></dl></section>
        <section id="w-ai"><h2>{t("How I work with AI", "我怎么和 AI 一起工作")}</h2><p className="wk-say">{t.l(aiLead)}</p><dl>{aiHabits.map((x) => <div key={x.h.en}><dt>{t.l(x.h)}</dt><dd><p>{t.l(x.p)}</p></dd></div>)}</dl>
          <p className="wk-links"><a href="/ipad/ideas" onClick={(e) => { if (!onClose) return; e.preventDefault(); dispatchEvent(new CustomEvent("wx-open", { detail: { app: "ideas" } })); useUI.getState().set({ work: false }); }}>{t("Brainstorm with me", "一起头脑风暴")}</a></p></section>
        <section id="w-contact"><h2>{t("Contact", "联系")}</h2><p className="wk-links big">{l.email && <a href={mailto()}>{l.email}</a>}{l.email && <button onClick={() => copy(l.email, t("Email copied", "邮箱已复制"))}>{t("Copy", "复制")}</button>}</p><p className="wk-links">{l.linkedin && <a href={l.linkedin} target="_blank" rel="noreferrer">LinkedIn<ArrowUpRight /></a>}<a href={l.github} target="_blank" rel="noreferrer">GitHub<ArrowUpRight /></a>{l.resume && <a href={asset(l.resume)} target="_blank" rel="noreferrer">{t("Résumé", "简历")}<ArrowUpRight /></a>}</p></section>
        <footer>{t.l(site.disclaimer)}</footer>
      </main></div>
  );
}
