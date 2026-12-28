"use client";
import { ChevronLeft, Folder, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { noteFolders } from "@/content/folders";
import { useNotes } from "@/lib/content";
import { useT } from "@/store/ui";
import { places } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Header, useSize } from "./ui";

export default function Notes({ params }: AppProps) {
  const { notes, bad, retry } = useNotes(), t = useT(), [ref, w] = useSize(), narrow = w < 660, [id, setId] = useState<string | null>(params?.note ?? null), [folder, setFolder] = useState("all"), [q, setQ] = useState(""), [open, setOpen] = useState(!!params?.note);
  useEffect(() => { if (params?.note) { setId(params.note); setOpen(true); } }, [params]);
  useEffect(() => { places.notes = open && id ? { note: id } : undefined; }, [open, id]);
  const list = useMemo(() => (notes ?? []).filter((n) => (folder === "all" || n.folder === folder) && (!q || (n[t.lang].title + n[t.lang].body).toLowerCase().includes(q.toLowerCase()))), [notes, folder, q, t.lang]);
  const cur = notes?.find((n) => n.id === id) ?? (narrow ? undefined : list[0]), date = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(t.locale, { month: "long", day: "numeric", year: "numeric" });
  const folders = noteFolders.filter((f) => notes?.some((n) => n.folder === f.id));
  return (
    <div className="app notes split" ref={ref} data-narrow={narrow} data-open={open}>
      <aside className="side" inert={(narrow && open) || undefined}>
        <Header title={t("Notes", "备忘录")} large />
        <div className="scroll">
          <label className="field"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search", "搜索")} aria-label={t("Search notes", "搜索备忘录")} /></label>
          <div className="chips">{[{ id: "all", name: { en: "All", zh: "全部" } }, ...folders].map((f) => <button key={f.id} aria-pressed={folder === f.id} onClick={() => setFolder(f.id)}>{t.l(f.name)}</button>)}</div>
          <ul className="nl">{list.map((n) => <li key={n.id}><button aria-current={!narrow && cur?.id === n.id} onClick={() => { setId(n.id); setOpen(true); }}><b>{n[t.lang].title}</b><span>{n[t.lang].body.replace(/[#*_|>`]|\[ \]|^\s*-\s/gm, "").replace(/\s+/g, " ").slice(0, 70)}</span><small><Folder />{t.l(noteFolders.find((f) => f.id === n.folder)?.name ?? { en: n.folder, zh: n.folder })}</small></button></li>)}</ul>
          {notes && !list.length && <p className="nc-none">{t("No notes match.", "没有匹配的备忘录。")}</p>}
        </div>
      </aside>
      <main className="detail" inert={(narrow && !open) || undefined}>
        <Header left={narrow && <button className="nav-back" onClick={() => setOpen(false)}><ChevronLeft />{t("Notes", "备忘录")}</button>} title="" />
        <div className="scroll">{cur ? <article className="prose" key={cur.id + t.lang}><time>{date(cur.date)}</time><h1>{cur[t.lang].title}</h1><Markdown remarkPlugins={[gfm]} components={{ a: (p) => <a href={p.href} target="_blank" rel="noreferrer">{p.children}</a> }}>{cur[t.lang].body}</Markdown></article> : bad ? <div className="empty"><b>{t("The notes could not be loaded", "备忘录加载失败")}</b><button className="btn" onClick={retry}>{t("Try Again", "重试")}</button></div> : notes ? null : <div className="tv-wait" />}</div>
      </main>
    </div>
  );
}
