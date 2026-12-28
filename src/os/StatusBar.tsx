"use client";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { useT, useUI } from "@/store/ui";
import { useAudio } from "@/lib/audio";
import { useSpotify } from "@/lib/spotify";
import { useNow } from "@/lib/clock";
import { useDevice } from "./ctx";

/** Real values only: the visitor's clock, their connection, and their battery where the browser shares it. */
export function StatusBar({ onDark }: { onDark: boolean }) {
  const { kind, h } = useDevice(), now = useNow(), t = useT(), phone = kind === "iphone";
  const [online, setOnline] = useState(true), [bat, setBat] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    const f = () => setOnline(navigator.onLine); f(); addEventListener("online", f); addEventListener("offline", f);
    type B = EventTarget & { level: number; charging: boolean }; const n = navigator as Navigator & { getBattery?: () => Promise<B> }; let b: B | null = null; const g = () => b && setBat({ level: b.level, charging: b.charging });
    n.getBattery?.().then((x) => { b = x; g(); b.addEventListener("levelchange", g); b.addEventListener("chargingchange", g); }).catch(() => {});
    return () => { removeEventListener("online", f); removeEventListener("offline", f); b?.removeEventListener("levelchange", g); b?.removeEventListener("chargingchange", g); };
  }, []);
  const time = now?.toLocaleTimeString(t.locale, { hour: "numeric", minute: "2-digit", hour12: false }).replace(/^24/, "00") ?? "";
  const t12 = now && t.lang === "en" ? now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/, "") : time;
  return (
    <div className={`status ${phone ? "status-phone" : "status-pad"}`} data-dark={onDark} data-short={h < 600 || undefined}>
      <span className="st-time">{t12}{!phone && now && <em>{now.toLocaleDateString(t.locale, { weekday: "short", month: "short", day: "numeric" })}</em>}</span>
      {phone && h >= 600 && <Island />}
      <span className="st-right">
        <svg className="st-wifi" viewBox="0 0 20 14" data-off={!online} aria-label={online ? t("Online", "已联网") : t("Offline", "离线")}><path d="M10 13.200 7.300 10a4 4 0 0 1 5.400 0Z" /><path d="M10 5.900c1.900 0 3.600.700 4.900 1.900l1.400-1.700A9.300 9.300 0 0 0 10 3.600a9.300 9.300 0 0 0-6.300 2.500l1.400 1.700A7.200 7.200 0 0 1 10 5.900Z" transform="translate(0 1.200)" /><path d="M10 2.300c2.900 0 5.600 1.100 7.600 2.900L19 3.500A13.300 13.300 0 0 0 10 0 13.300 13.300 0 0 0 1 3.500l1.400 1.700A11.300 11.300 0 0 1 10 2.300Z" /></svg>
        <span className="st-bat" data-low={bat && bat.level <= 0.2 && !bat.charging ? true : undefined} data-chg={bat?.charging || undefined} aria-label={bat ? `${t("Battery", "电池")} ${Math.round(bat.level * 100)}%` : undefined}><i style={{ width: `${(bat?.level ?? 1) * 100}%` }} />{bat && <b>{Math.round(bat.level * 100)}</b>}</span>
      </span>
    </div>
  );
}

/** Grows when something is really happening: a banner, or music playing. */
function Island() {
  const { w } = useDevice(), banner = useUI((s) => s.banner), a = useAudio(), s = useSpotify(), playing = a.playing || s.playing, toggle = s.playing ? s.toggle : a.toggle, t = useT(), mode = banner ? "note" : playing ? "music" : "rest";
  return (
    <motion.div className="island" data-mode={mode} initial={false} animate={mode === "note" ? { width: Math.min(366, w - 20), height: banner?.body ? 74 : 58, borderRadius: 34 } : mode === "music" ? { width: 196, height: 35, borderRadius: 18 } : { width: 112, height: 33, borderRadius: 17 }} transition={{ type: "spring", stiffness: 380, damping: 32 }} role="status">
      <AnimatePresence mode="popLayout" initial={false}>
        {mode === "note" && <motion.div key="n" className="is-note" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }}><b>{banner!.title}</b>{banner!.body && <span>{banner!.body}</span>}</motion.div>}
        {mode === "music" && <motion.button key="m" className="is-music" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={toggle} aria-label={playing ? t("Pause", "暂停") : t("Play", "播放")}><span className="is-art" style={{ background: s.playing ? "#1ed760" : a.track.art }} /><Bars on={playing} /></motion.button>}
      </AnimatePresence>
    </motion.div>
  );
}
export const Bars = ({ on }: { on: boolean }) => <span className="bars" data-on={on}>{[0, 1, 2, 3].map((i) => <i key={i} style={{ animationDelay: `${i * -0.21}s` }} />)}</span>;
export const PlayIcon = ({ on }: { on: boolean }) => (on ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />);
