"use client";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Download, FileText, LayoutGrid, List, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { osStores, places } from "@/store/os";
import { useT, useUI } from "@/store/ui";
import { fileTree, type FileItem } from "@/content/files";
import type { AppProps } from "@/os/registry";
import { AppIcon } from "@/os/icons";
import { Header, useSize } from "./ui";
import { asset } from "@/lib/asset";

type Loc = { folder?: string; file?: string };
export default function Files({ params, host }: AppProps) {
  const tree = fileTree(), t = useT(), [ref, w] = useSize(), [hist, setHist] = useState<{ list: Loc[]; i: number }>({ list: [{}], i: 0 }), [view, setView] = useState<"grid" | "list">("grid"), [q, setQ] = useState("");
  const loc = hist.list[hist.i], folder = tree.find((f) => f.id === loc.folder), file = tree.flatMap((f) => f.items).find((x) => x.id === loc.file);
  const go = (l: Loc) => { setQ(""); setHist((h) => ({ list: [...h.list.slice(0, h.i + 1), l], i: h.i + 1 })); };
  const open = (f: FileItem, dir?: string) => {
    if (f.kind === "note" || f.kind === "app") { const S = osStores[host === "iphone" ? "iphone" : "ipad"].getState(); if (host === "space") useUI.getState().setFocus("ipad"); if (f.kind === "note") S.open("notes", { note: f.note! }); else S.open(f.app!.id, f.app!.params); return; }
    go({ folder: dir, file: f.id });
  };
  useEffect(() => { if (params?.file) { const d = tree.find((f) => f.items.some((x) => x.id === params.file)), f = d?.items.find((x) => x.id === params.file); if (f && (f.kind === "note" || f.kind === "app")) go({ folder: d!.id }); else if (f) go({ folder: d!.id, file: f.id }); } }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { places.files = loc.file ? { file: loc.file } : undefined; }, [loc.file]);
  const hits = q ? tree.flatMap((d) => d.items.filter((f) => (f.name.en + f.name.zh).toLowerCase().includes(q.toLowerCase())).map((f) => ({ f, d: d.id }))) : null;
  const items = hits ?? folder?.items.map((f) => ({ f, d: folder.id })) ?? null;
  const Thumb = ({ f }: { f: FileItem }) => f.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={asset(f.src!)} alt="" loading="lazy" /> : f.kind === "app" ? <AppIcon id={f.app!.id} size={58} /> : <span className="paper"><FileText />{f.kind === "note" ? "MD" : f.kind.toUpperCase()}</span>;
  return (
    <div className="app files" ref={ref} data-narrow={w < 560}>
      <Header left={<><button aria-label={t("Back", "后退")} disabled={!hist.i} onClick={() => setHist((h) => ({ ...h, i: h.i - 1 }))}><ChevronLeft /></button><button aria-label={t("Forward", "前进")} disabled={hist.i >= hist.list.length - 1} onClick={() => setHist((h) => ({ ...h, i: h.i + 1 }))}><ChevronRight /></button></>}
        title={file ? t.l(file.name) : folder ? t.l(folder.name) : t("Files", "文件")} right={file ? file.src && <a href={asset(file.src)} download aria-label={t("Download", "下载")}><Download /></a> : <button aria-label={view === "grid" ? t("Show as list", "列表显示") : t("Show as grid", "图标显示")} onClick={() => setView(view === "grid" ? "list" : "grid")}>{view === "grid" ? <List /> : <LayoutGrid />}</button>} />
      <AnimatePresence mode="wait" initial={false}><motion.div key={`${hist.i}${loc.folder}${loc.file}${!!q}`} className="scroll" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
        {file ? <div className="fl-prev">{file.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={asset(file.src!)} alt={t.l(file.name)} /> : file.preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={asset(file.preview)} alt={t.l(file.name)} /> : file.kind === "pdf" ? <iframe src={asset(file.src!)} title={t.l(file.name)} /> : <pre>{t.l(file.text!)}</pre>}</div> : <>
          <label className="field"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search files", "搜索文件")} aria-label={t("Search files", "搜索文件")} /></label>
          <div className="fl" data-view={view}>{items ? items.map(({ f, d }) => <button key={f.id} onClick={() => open(f, d)}><span className="th"><Thumb f={f} /></span><span><b>{t.l(f.name)}</b><small>{{ image: t("Image", "图片"), note: t("Note", "备忘录"), app: t("Opens in Safari", "在 Safari 中打开"), pdf: "PDF", text: t("Text", "文本") }[f.kind]}</small></span></button>)
            : tree.map((f) => <button key={f.id} onClick={() => go({ folder: f.id })}><span className="th"><svg className="fold" viewBox="0 0 80 62" aria-hidden="true"><path d="M4 12a6 6 0 0 1 6-6h17c2.500 0 4 .8 5.500 2.500L36 12h34a6 6 0 0 1 6 6v8H4Z" fill="#2b87e3" /><path d="M4 22a5 5 0 0 1 5-5h62a5 5 0 0 1 5 5v29a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill="#58b1f7" /></svg></span><span><b>{t.l(f.name)}</b><small>{f.items.length} {f.items.length === 1 ? t("item", "项") : t("items", "项")}</small></span></button>)}</div>
          {hits && !hits.length && <p className="nc-none">{t("No files match.", "没有匹配的文件。")}</p>}</>}
      </motion.div></AnimatePresence>
    </div>
  );
}
