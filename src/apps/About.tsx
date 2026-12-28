"use client";
import { animate, motion, useMotionTemplate, useMotionValue, useTransform } from "motion/react";
import { ArrowUpRight, ChevronRight, Copy, FileText, Mail } from "lucide-react";
import { useRef } from "react";
import { site } from "@/config/site";
import { copy, mailto } from "@/lib/contact";
import { useReduced, useT } from "@/store/ui";
import { AppIcon, GITHUB } from "@/os/icons";
import { osStores } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Experience } from "./Experience";
import { Header } from "./ui";
import { asset } from "@/lib/asset";

export const GH = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>;
export default function About({ host }: AppProps) {
  const t = useT(), p = site.person, l = site.links;
  return (
    <div className="app about"><Header title="" /><div className="scroll ab" onScroll={(e) => e.currentTarget.parentElement!.toggleAttribute("data-under", e.currentTarget.scrollTop > 24)}>
      <Lanyard />
      <div className="ab-main">
        <h1>{p.name}</h1><p className="ab-role">{t.l(p.role)}</p>
        <div className="ab-act">
          {l.email && <a href={mailto()}><Mail />{t("Mail", "邮件")}</a>}{l.github && <a href={l.github} target="_blank" rel="noreferrer"><GH />GitHub</a>}{l.linkedin && <a href={l.linkedin} target="_blank" rel="noreferrer"><b>in</b>LinkedIn</a>}{l.resume && <a href={asset(l.resume)} target="_blank" rel="noreferrer"><FileText />{t("Résumé", "简历")}</a>}
          <button onClick={() => (host === "space" ? window.open(l.ucsdplans, "_blank") : osStores[host].getState().open("safari", { tab: "live" }))}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/ucsdplans.png")} alt="" />UCSDPlans</button>
        </div>
        <div className="ab-intro">{site.intro[t.lang].map((x) => <p key={x}>{x}</p>)}</div>
        {host !== "space" && <button className="ab-idea" onClick={() => osStores[host].getState().open("ideas")}><AppIcon id="ideas" size={44} /><span><b>{t("Brainstorm with me", "一起头脑风暴")}</b><small>{t("Mix two topics, get a question, add your thought.", "选两个话题，得到一个问题，写下你的想法。")}</small></span><ChevronRight /></button>}
        <h2>{t("Experience", "经历")}</h2><Experience />
        <h2>{t("Education", "教育")}</h2>
        <dl className="list"><div><dt>{t("School", "学校")}</dt><dd>{t.l(p.schoolLong)}</dd></div><div><dt>{t("Major", "专业")}</dt><dd>{t.l(p.major)}</dd></div><div><dt>{t("Minor", "辅修")}</dt><dd>{t.l(p.minor)}</dd></div><div><dt>{t("Location", "所在地")}</dt><dd>{t.l(p.location)}</dd></div>
          {l.email && <div><dt>{t("Email", "邮箱")}</dt><dd><button onClick={() => copy(l.email, t("Email copied", "邮箱已复制"), "about")}>{l.email}<Copy /></button></dd></div>}{l.spotify && <div><dt>Spotify</dt><dd><a href={l.spotify} target="_blank" rel="noreferrer">{t("Listening profile", "我的主页")}<ArrowUpRight /></a></dd></div>}</dl>
        <h2>{t("Interests", "兴趣")}</h2><ul className="tags">{site.interests.map((x) => <li key={x.en}>{t.l(x)}</li>)}</ul>
        <h2>{t("Works with", "使用工具")}</h2><ul className="tags">{site.skills.map((x) => <li key={x}>{x}</li>)}<li>{t.l(site.skillsNote)}</li></ul>
      </div></div></div>
  );
}

/** A card on a strap. Drag it: it swings, turns over, and settles. */
function Lanyard() {
  const t = useT(), p = site.person, still = useReduced(), ry = useMotionValue(0), rx = useMotionValue(0), swing = useMotionValue(0), y = useMotionValue(0), drag = useRef<{ x: number; y: number; r: number; t: number; moved: boolean } | null>(null);
  const gx = useTransform(ry, (v) => 50 + Math.sin((v * Math.PI) / 180) * 60), sheen = useMotionTemplate`linear-gradient(105deg, transparent ${useTransform(gx, (v) => v - 26)}%, rgba(255,255,255,.16) ${gx}%, transparent ${useTransform(gx, (v) => v + 26)}%)`;
  const settle = (to: number) => { const s = { type: "spring" as const, stiffness: 90, damping: still ? 30 : 11 }; animate(ry, to, s); animate(rx, 0, s); animate(swing, 0, { type: "spring", stiffness: 60, damping: still ? 30 : 5 }); animate(y, 0, s); };
  const flip = () => settle((Math.round(ry.get() / 180) + 1) * 180);
  return (
    <div className="lan" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (drag.current) { const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y; if (Math.hypot(dx, dy) > 5) drag.current.moved = true; ry.set(drag.current.r + dx * 0.8); swing.set(dx * 0.06); y.set(Math.max(-10, Math.min(46, dy * 0.4))); rx.set(-dy * 0.08); } else if (e.pointerType === "mouse" && !still && !ry.isAnimating()) rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8); }}>
      <motion.div className="lan-rig" style={{ rotate: swing, y }}><div className="strap" /><div className="clip" />
        <motion.div className="card3" role="button" tabIndex={0} aria-label={t("Name card. Drag to turn it", "名片，拖动可翻转")} style={{ rotateY: ry, rotateX: rx }} data-nodrag
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); ry.stop(); swing.stop(); y.stop(); drag.current = { x: e.clientX, y: e.clientY, r: ry.get(), t: performance.now(), moved: false }; }}
          onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d) return; if (!d.moved) { flip(); return; } const v = (e.clientX - d.x) / Math.max(16, performance.now() - d.t); settle(Math.round((ry.get() + v * 60) / 180) * 180); }} onPointerCancel={() => { drag.current = null; settle(Math.round(ry.get() / 180) * 180); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } }}>
          <div className="face front" data-photo={!!p.headshot || undefined}>{p.headshot && /* eslint-disable-next-line @next/next/no-img-element */ <img className="shot" src={asset(p.headshot)} alt={p.name} draggable={false} />}<i className="slot" /><div className="mono">{!p.headshot && p.monogram}</div><div><b>{p.name}</b><span>{t.l(p.major)}</span><span>{t.l(p.school)}</span></div><motion.i className="sheen" style={{ background: sheen }} /></div>
          <div className="face back"><i className="slot" /><p>{t("If found, please return to a desk with too many browser tabs open.", "如有拾获，请送回一张开着太多网页的书桌。")}</p><small>{t("A personal name card, not a university ID.", "这是个人名片，并非学校证件。")}</small></div>
        </motion.div></motion.div>
    </div>
  );
}
