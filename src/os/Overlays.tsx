"use client";
import { AnimatePresence, motion } from "motion/react";
import { Contrast, Languages, Maximize, Minimize, Moon, Music2, Sparkles, Sun, Volume2, VolumeX, Wind, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { site, watchlist } from "@/config/site";
import { usePrefs, useT, useUI, type AppId } from "@/store/ui";
import { useSpotify } from "@/lib/spotify";
import { useNow } from "@/lib/clock";
import { feedback } from "@/lib/sound";
import { useNotes } from "@/lib/content";
import { fileTree } from "@/content/files";
import { AppIcon, SPOTIFY } from "./icons";
import { apps, visible } from "./registry";
import { useDevice } from "./ctx";
import { PlayIcon } from "./StatusBar";

const drop = { initial: { opacity: 0, y: -26, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { type: "spring" as const, stiffness: 340, damping: 30 } };

function Scrim({ children, label }: { children: React.ReactNode; label: string }) {
  const { use } = useDevice(), ref = useRef<HTMLDivElement>(null), close = () => use.getState().setOverlay(null);
  useEffect(() => { const was = document.activeElement as HTMLElement | null; ref.current?.querySelector<HTMLElement>("input,button:not(.scrim-x)")?.focus({ preventScroll: true }); return () => was?.focus?.({ preventScroll: true }); }, []);
  return <motion.div ref={ref} className="scrim" role="dialog" aria-label={label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>{children}</motion.div>;
}

/** Every control here changes something real on the site. */
export function ControlCenter() {
  const p = usePrefs(), t = useT(), { use } = useDevice(), s = useSpotify(), [fs, setFs] = useState(false), can = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
  useEffect(() => { const f = () => setFs(!!document.fullscreenElement); f(); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const T = ({ on, icon, name, act }: { on: boolean; icon: React.ReactNode; name: string; act: () => void }) => <button className="cc-t glass" data-on={on} aria-pressed={on} onClick={() => { feedback(); act(); }}><span>{icon}</span>{name}</button>;
  return (
    <Scrim label={t("Control Center", "控制中心")}><motion.div className="cc" {...drop} style={{ transformOrigin: "100% 0" }}>
      {visible("spotify") && <div className="cc-music glass">
        <button className="cc-list" onClick={() => { feedback(); use.getState().open("spotify"); }}><span className="cc-art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SPOTIFY} /></svg></span><span><b>{site.playlist.name}</b><small>{s.playing ? t("Playing on Spotify", "正在 Spotify 播放") : s.current ? t("Paused", "已暂停") : t("My playlist on Spotify", "我在 Spotify 上的歌单")}</small></span></button>
        {s.current && <button aria-label={s.playing ? t("Pause", "暂停") : t("Play", "播放")} onClick={s.toggle}><PlayIcon on={s.playing} /></button>}
      </div>}
      <Slider name={t("Brightness", "亮度")} icon={<Sun />} v={(p.dim - 0.3) / 0.7} set={(v) => p.set({ dim: 0.3 + v * 0.7 })} />
      <Slider name={t("Volume", "音量")} icon={p.volume ? <Volume2 /> : <VolumeX />} v={p.volume} set={(v) => p.set({ volume: v })} />
      <div className="cc-grid">
        <T on={p.theme === "dark"} icon={<Moon />} name={t("Dark", "深色")} act={() => p.set({ theme: p.theme === "dark" ? "light" : "dark" })} />
        <T on={p.sounds} icon={<Music2 />} name={t("Sounds", "音效")} act={() => p.set({ sounds: !p.sounds })} />
        <T on={p.motion === "reduced"} icon={<Wind />} name={t("Less Motion", "减弱动态")} act={() => p.set({ motion: p.motion === "reduced" ? "auto" : "reduced" })} />
        <T on={p.spatial} icon={<Sparkles />} name={t("Real Glass", "真实玻璃")} act={() => p.set({ spatial: !p.spatial })} />
        <T on={p.lang === "zh"} icon={<Languages />} name={p.lang === "zh" ? "中文" : "English"} act={() => p.set({ lang: p.lang === "zh" ? "en" : "zh" })} />
        {can ? <T on={fs} icon={fs ? <Minimize /> : <Maximize />} name={t("Full Screen", "全屏")} act={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})} />
          : <T on={p.quality === "high"} icon={<Contrast />} name={t("High Quality", "高画质")} act={() => p.set({ quality: p.quality === "high" ? "auto" : "high" })} />}
      </div>
    </motion.div></Scrim>
  );
}
function Slider({ name, icon, v, set }: { name: string; icon: React.ReactNode; v: number; set: (v: number) => void }) {
  const put = (n: number) => set(Math.round(Math.min(1, Math.max(0, n)) * 100) / 100), at = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); put(1 - (e.clientY - r.top) / r.height); };
  return <div className="cc-s glass" role="slider" tabIndex={0} aria-orientation="vertical" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e); }}
    onKeyDown={(e) => { const d = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key]; if (d) { e.preventDefault(); put(v + d); } }}><span className="cc-fill" style={{ height: `${v * 100}%` }} /><i>{icon}</i></div>;
}

export function NotificationCenter() {
  const { notes, set } = useUI(), t = useT(), now = useNow(), { use } = useDevice();
  return (
    <Scrim label={t("Notification Center", "通知中心")}><motion.div className="nc" {...drop}>
      <div className="nc-date">{now?.toLocaleDateString(t.locale, { weekday: "long", month: "long", day: "numeric" })}</div>
      <div className="nc-time">{now?.toLocaleTimeString(t.locale, { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/, "")}</div>
      {notes.length === 0 ? <p className="nc-none">{t("Nothing new. Things you do here, like copying an address, show up in this list.", "暂无通知。你在这里的操作（例如复制地址）会显示在此处。")}</p>
        : <><div className="nc-head"><b>{t("This visit", "本次访问")}</b><button aria-label={t("Clear all", "全部清除")} onClick={() => set({ notes: [] })}><X /></button></div>
          <AnimatePresence>{notes.map((n) => <motion.button layout key={n.id} className="nc-item glass" exit={{ opacity: 0, x: 80 }} drag="x" dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 90) set({ notes: notes.filter((x) => x.id !== n.id) }); }} onClick={() => n.app && use.getState().open(n.app)}>{n.app && <AppIcon id={n.app} size={36} />}<span><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span><time>{ago(n.at, now, t.locale)}</time></motion.button>)}</AnimatePresence></>}
    </motion.div></Scrim>
  );
}
const ago = (at: number, now: Date | null, l: string) => { const m = Math.round((at - (now?.getTime() ?? at)) / 60000); return new Intl.RelativeTimeFormat(l, { numeric: "auto", style: "short" }).format(Math.min(0, m), "minute"); };

/** iPad banner. On iPhone the Dynamic Island does this job. */
export function Banner() {
  const b = useUI((s) => s.banner), { kind, h } = useDevice(); if (kind === "iphone" && h >= 600) return null;
  return <AnimatePresence>{b && <motion.div key={b.id} className="banner glass" role="status" initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -90, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>{b.app && <AppIcon id={b.app} size={38} />}<span><b>{b.title}</b>{b.body && <small>{b.body}</small>}</span></motion.div>}</AnimatePresence>;
}

export function Spotlight() {
  const { use } = useDevice(), t = useT(), [q, setQ] = useState(""), { notes } = useNotes(), [sel, setSel] = useState(0);
  type R = { key: string; app: AppId; title: string; sub: string; p?: Record<string, string> };
  const res = useMemo<R[]>(() => {
    const flat = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), s = flat(q.trim()), hit = (...x: string[]) => x.some((v) => flat(v).includes(s)), out: R[] = [];
    for (const [id, a] of Object.entries(apps) as [AppId, (typeof apps)[AppId]][]) if (visible(id) && (!s || hit(a.name.en, a.name.zh))) out.push({ key: id, app: id, title: t.l(a.name), sub: t("App", "应用") });
    if (!s) return out;
    // what someone hiring would type
    if (site.links.resume && hit("resume", "cv", "简历")) out.unshift({ key: "cv", app: "files", title: t("Résumé", "简历"), sub: "PDF", p: { file: "resume-pdf" } });
    if (hit("email", "contact", "hire", "message", "邮箱", "联系")) out.unshift({ key: "ct", app: "mail", title: t("Write to Wayne", "写信给 Wayne"), sub: site.links.email });
    if (hit("experience", "internship", "work", "job", "education", "school", "major", "经历", "实习", "工作", "教育", "专业")) out.unshift({ key: "ex", app: "about", title: t("Experience and education", "经历与教育"), sub: site.person.name });
    if (hit("dark", "light", "appearance", "theme", "深色", "浅色", "外观")) out.push({ key: "s0", app: "settings", title: t("Appearance", "外观"), sub: t("Settings", "设置"), p: { page: "look" } });
    if (hit("projects", "portfolio", "ucsdplans", "course", "选课", "case study", "案例", "项目")) out.push({ key: "p1", app: "safari", title: "UCSDPlans", sub: t.l(site.ucsdplans.tagline), p: { tab: "live" } }, { key: "p2", app: "safari", title: t("UCSDPlans case study", "UCSDPlans 案例介绍"), sub: "Safari", p: { tab: "case" } });
    if (hit("wallpaper", "墙纸")) out.push({ key: "s1", app: "settings", title: t("Wallpaper", "墙纸"), sub: t("Settings", "设置"), p: { page: "wallpaper" } });
    if (hit("language", "中文", "语言", "chinese")) out.push({ key: "s2", app: "settings", title: t("Language", "语言"), sub: t("Settings", "设置"), p: { page: "language" } });
    for (const w of watchlist) if (hit(w.symbol, w.name, w.zh)) out.push({ key: w.symbol, app: "stocks", title: t(w.name, w.zh), sub: `${w.symbol} · ${w.exchange}`, p: { symbol: w.symbol } });
    for (const n of notes ?? []) { const x = n[t.lang]; if (hit(x.title, x.body)) out.push({ key: n.id, app: "notes", title: x.title, sub: t("Note", "备忘录"), p: { note: n.id } }); }
    for (const f of fileTree()) for (const i of f.items) if (i.id !== "resume-pdf" && hit(i.name.en, i.name.zh)) out.push({ key: i.id, app: "files", title: t.l(i.name), sub: t.l(f.name), p: { file: i.id } });
    if (hit(...site.interests.flatMap((i) => [i.en, i.zh]), ...site.skills)) out.push({ key: "me", app: "about", title: site.person.name, sub: t("Interests and skills", "兴趣与技能") });
    return out.slice(0, 12);
  }, [q, notes, t]);
  const go = (r?: R) => { if (r) use.getState().open(r.app, r.p); };
  return (
    <Scrim label={t("Search", "搜索")}><motion.div className="spot" {...drop}>
      <div className="spot-in glass"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.600" /><path d="m10.500 10.500 3 3" /></svg><input value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder={t("Search apps, notes, companies", "搜索应用、备忘录、公司")} aria-label={t("Search", "搜索")} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(res[sel]); } if (e.key === "ArrowDown") { e.preventDefault(); setSel(Math.min(res.length - 1, sel + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setSel(Math.max(0, sel - 1)); } }} /></div>
      {!q.trim() ? <div className="spot-apps glass">{res.slice(0, 8).map((r) => <button key={r.key} onClick={() => go(r)}><AppIcon id={r.app} size={54} /><small>{r.title}</small></button>)}</div>
        : <div className="spot-res glass" role="listbox" aria-label={t("Results", "结果")}>{res.map((r, i) => <button key={r.key} role="option" aria-selected={i === sel} onClick={() => go(r)} onPointerEnter={() => setSel(i)}><AppIcon id={r.app} size={36} /><span><b>{r.title}</b><small>{r.sub}</small></span></button>)}{!res.length && <p className="nc-none">{t("No results for", "没有结果：")} “{q}”</p>}</div>}
    </motion.div></Scrim>
  );
}
