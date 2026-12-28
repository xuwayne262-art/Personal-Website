"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { ago, frontPage, useNews } from "@/lib/news";
import { reducedNow, useT, useUI, type AppId } from "@/store/ui";
import { useDevice } from "./ctx";
import { asset } from "@/lib/asset";

type Open = (id: AppId, p?: Record<string, string>) => void;

/** Real headlines, each one opens its story. */
export function NewsWidget({ open }: { open: Open }) {
  const t = useT(), { data, bad, load } = useNews(), ready = useUI((s) => s.ready);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  const list = data ? frontPage(data.stories, 1, 3, ["chips", "memory", "ai"]) : [];
  return (
    <div className="widget w-news">
      <button className="w-hd" onClick={() => open("news")}><b>{t("News", "新闻")}</b><small>{new Date().toLocaleDateString(t.locale, { weekday: "long", month: "long", day: "numeric" })}</small></button>
      {list.length ? list.map((s) => <button key={s.id} className="w-nl" onClick={() => open("safari", { url: s.url, title: s.title, source: s.source })}><span>{s.title}</span><small>{s.source} · {ago(s.at, t.locale)}</small></button>)
        : bad || data ? <button className="w-nl" onClick={() => open("news")}><span>{t("Headlines are not available right now.", "暂时无法获取新闻。")}</span></button> : [0, 1, 2].map((i) => <i key={i} className="w-sk" />)}
    </div>
  );
}

/** The photo library, one picture at a time. It only turns over while the iPad is in hand. */
export function PhotoWidget({ open }: { open: Open }) {
  const t = useT(), { active } = useDevice(), [i, set] = useState(0), all = site.photos, p = all[i % all.length];
  useEffect(() => { if (!active || all.length < 2) return; const id = setInterval(() => { if (!document.hidden && !reducedNow()) set((x) => x + 1); }, 6500); return () => clearInterval(id); }, [active, all.length]);
  return <button className="widget w-photo" aria-label={`${t("Photos", "照片")}: ${t.l(p.name)}`} onClick={() => open("photos", { photo: p.id })}>
    <AnimatePresence initial={false}><motion.img key={p.id} src={asset(`/photos/${p.id}-thumb.jpg`)} alt="" draggable={false} initial={{ opacity: 0, scale: 1.07 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: [0.3, 0.1, 0.2, 1] }} /></AnimatePresence><b>{t.l(p.name)}</b></button>;
}
