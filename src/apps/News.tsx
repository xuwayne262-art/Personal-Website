"use client";
import { Bookmark, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { topics, type Topic } from "@/config/feeds";
import { osStores } from "@/store/os";
import { usePrefs, useT, useUI } from "@/store/ui";
import type { AppProps } from "@/os/registry";
import type { Story } from "../../app/api/news/route";
import { Header, useSize } from "./ui";

let memo: { stories: Story[]; failed: string[]; at: number } | null = null;
export default function News({ host }: AppProps) {
  const t = useT(), [ref, w] = useSize(), [data, setData] = useState(memo), [bad, setBad] = useState(false), [top, setTop] = useState<Topic | "top" | "saved">("top"), { bookmarks, set } = usePrefs();
  const load = useCallback(() => { setBad(false); fetch("/api/news").then((r) => { if (!r.ok) throw 0; return r.json(); }).then((j) => { memo = j; setData(j); }).catch(() => setBad(true)); }, []);
  useEffect(() => { if (!memo || Date.now() - memo.at > 15 * 60e3) load(); }, [load]);
  const saved = (u: string) => bookmarks.some((b) => b.url === u), mark = (s: { title: string; url: string; source: string }) => set({ bookmarks: saved(s.url) ? bookmarks.filter((b) => b.url !== s.url) : [{ title: s.title, url: s.url, source: s.source }, ...bookmarks].slice(0, 60) });
  const ago = (x: number) => { const m = (x - Date.now()) / 60000, f = new Intl.RelativeTimeFormat(t.locale, { numeric: "auto" }); return m > -60 ? f.format(Math.round(m), "minute") : m > -1440 ? f.format(Math.round(m / 60), "hour") : f.format(Math.round(m / 1440), "day"); };
  const open = (s: { title: string; url: string; source: string }) => { if (host === "space") window.open(s.url, "_blank", "noopener"); else osStores[host].getState().open("safari", { url: s.url, title: s.title, source: s.source }); };
  const list = data?.stories.filter((s) => (top === "top" ? s.topics.some((x) => x !== "business") : s.topics.includes(top as Topic))) ?? [];
  // the front page takes at most three from any one source, so no feed can fill it
  const front = top === "top" ? list.filter((s, i) => list.slice(0, i).filter((x) => x.source === s.source).length < 3).slice(0, 26) : list.slice(0, 40);
  const Item = ({ s, lead }: { s: Story; lead?: boolean }) => <article className="nw-i" data-lead={lead}>{lead && s.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => e.currentTarget.remove()} />}<div><small className="nw-s">{s.source}{s.company && <i>{t("Company release", "公司发布")}</i>}</small><h3><button onClick={() => open(s)}>{s.title}</button></h3>{(lead || w > 760) && s.summary && <p>{s.summary}</p>}<footer><time dateTime={new Date(s.at).toISOString()}>{ago(s.at)}</time><button aria-pressed={saved(s.url)} aria-label={saved(s.url) ? t("Remove from Saved", "取消收藏") : t("Save", "收藏")} onClick={() => mark(s)}><Bookmark fill={saved(s.url) ? "currentColor" : "none"} /></button></footer></div></article>;
  return (
    <div className="app news" ref={ref} data-narrow={w < 640}>
      <Header title={t("News", "新闻")} large sub={new Date().toLocaleDateString(t.locale, { month: "long", day: "numeric" })} right={<button aria-label={t("Refresh", "刷新")} onClick={() => { memo = null; load(); }}><RotateCw /></button>} />
      <nav className="chips nw-t" aria-label={t("Topics", "主题")}>{topics.map((x) => <button key={x.id} aria-pressed={x.id === top} onClick={() => setTop(x.id)}>{t.l(x.name)}</button>)}</nav>
      <div className="scroll" key={top}>
        {top === "saved" ? bookmarks.length ? <div className="nw-l">{bookmarks.map((b) => <article key={b.url} className="nw-i"><div><small className="nw-s">{b.source}</small><h3><button onClick={() => open(b)}>{b.title}</button></h3><footer><span /><button aria-pressed aria-label={t("Remove from Saved", "取消收藏")} onClick={() => mark(b)}><Bookmark fill="currentColor" /></button></footer></div></article>)}</div> : <div className="empty"><b>{t("Nothing saved yet", "暂无收藏")}</b><span>{t("Tap the bookmark on a story to keep it here, in this browser.", "点按文章上的书签图标，即可保存在此浏览器中。")}</span></div>
          : bad && !data ? <div className="empty"><b>{t("The news feeds could not be reached", "无法连接新闻源")}</b><span>{t("Check your connection and try again.", "请检查网络后重试。")}</span><button className="btn" onClick={load}>{t("Try Again", "重试")}</button></div>
          : !data ? <div className="nw-l">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="nw-sk" />)}</div>
          : front.length ? <><div className="nw-l">{front.map((s, i) => <Item key={s.id} s={s} lead={i === 0} />)}</div><p className="fine">{t("Headlines from the publishers’ own RSS feeds. Company releases are marked.", "标题来自媒体自己的 RSS 源，公司发布内容已标注。")}{data.failed.length > 0 && ` ${t("Not reachable right now:", "暂时无法连接：")} ${data.failed.join(", ")}.`}</p></>
          : <div className="empty"><b>{t("No recent stories on this topic", "该主题暂无最新报道")}</b></div>}
      </div></div>
  );
}
