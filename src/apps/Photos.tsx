"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { useT } from "@/store/ui";
import { places } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Header } from "./ui";
import { asset } from "@/lib/asset";

/** A small library. Tap a picture to open it; swipe, use the arrows, or pull it down to go back. */
export default function Photos({ params }: AppProps) {
  const t = useT(), all = site.photos, [at, setAt] = useState<number | null>(null), p = at === null ? null : all[at];
  useEffect(() => { const i = all.findIndex((x) => x.id === params?.photo); if (i >= 0) setAt(i); }, [params, all]);
  useEffect(() => { places.photos = p ? { photo: p.id } : undefined; }, [p]);
  const step = (d: number) => setAt((i) => (i === null ? i : Math.min(all.length - 1, Math.max(0, i + d))));
  return (
    <div className="app photos" onKeyDown={(e) => { if (at === null) return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); if (e.key === "Escape") { e.stopPropagation(); setAt(null); } }}>
      <Header title={t("Photos", "照片")} large sub={t(`${all.length} photos`, `${all.length} 张照片`)} />
      <div className="scroll"><div className="ph-g">{all.map((x, i) => <button key={x.id} aria-label={t.l(x.name)} onClick={() => setAt(i)}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset(`/photos/${x.id}-thumb.jpg`)} alt={t.l(x.alt)} loading="lazy" draggable={false} /></button>)}</div></div>
      <AnimatePresence>{p && <motion.div className="ph-v" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        <header><button autoFocus onClick={() => setAt(null)}><ChevronLeft />{t("Library", "图库")}</button><b>{t.l(p.name)}</b><span>{at! + 1} / {all.length}</span></header>
        <motion.img key={p.id} src={asset(`/photos/${p.id}.jpg`)} alt={t.l(p.alt)} data-nodrag drag dragSnapToOrigin dragElastic={0.55} dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}
          onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 700) setAt(null); else if (i.offset.x < -70 || i.velocity.x < -500) step(1); else if (i.offset.x > 70 || i.velocity.x > 500) step(-1); }} />
        <nav><button aria-label={t("Previous photo", "上一张")} disabled={at === 0} onClick={() => step(-1)}><ChevronLeft /></button><button aria-label={t("Next photo", "下一张")} disabled={at === all.length - 1} onClick={() => step(1)}><ChevronRight /></button></nav>
      </motion.div>}</AnimatePresence>
    </div>
  );
}
