"use client";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, ChevronLeft, ChevronRight, Copy, ExternalLink, Lock, Plus, RotateCw, Share, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { usePrefs, useT, useUI } from "@/store/ui";
import { places } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { PlansDemo } from "./PlansDemo";
import { CaseStudy } from "./CaseStudy";
import { useSize } from "./ui";
import { asset } from "@/lib/asset";

type Page = { kind: "live" | "demo" | "case" | "start" } | { kind: "article"; url: string; title: string; source: string };
interface Tab { id: number; past: Page[]; page: Page; next: Page[]; key: number }
let n = 0; const tab = (page: Page): Tab => ({ id: ++n, past: [], page, next: [], key: 0 });
const host = new URL(site.links.ucsdplans).host;

export default function Safari({ params, host: device }: AppProps) {
  const t = useT(), prefs = usePrefs(), [ref, w] = useSize(), compact = w < 700, notify = useUI((s) => s.notify);
  const [tabs, setTabs] = useState<Tab[]>(() => [tab({ kind: (params?.tab as "live") || "live" })]), [cur, setCur] = useState(() => n), [menu, setMenu] = useState<"" | "share" | "books">(""), [load, setLoad] = useState(0), [grid, setGrid] = useState(false);
  const T = tabs.find((x) => x.id === cur) ?? tabs[0], page = T.page, patch = (f: (t: Tab) => Tab) => setTabs((l) => l.map((x) => (x.id === T.id ? f(x) : x)));
  const go = useCallback((p: Page) => { setMenu(""); setGrid(false); setTabs((l) => l.map((x) => (x.id === cur ? { ...x, past: [...x.past, x.page], page: p, next: [] } : x))); }, [cur]);
  const add = (p: Page = { kind: "start" }) => { const x = tab(p); setTabs((l) => [...l, x]); setCur(x.id); setMenu(""); setGrid(false); };
  const shut = (id: number) => { const l = tabs.filter((x) => x.id !== id); if (!l.length) { const x = tab({ kind: "start" }); setTabs([x]); setCur(x.id); } else { setTabs(l); if (id === T.id) setCur(l[Math.max(0, tabs.findIndex((x) => x.id === id) - 1)].id); } };
  // opened from the home screen, a widget, search or News
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; if (!params?.url) return; }
    if (params?.url) add({ kind: "article", url: params.url, title: params.title, source: params.source });
    else if (params?.tab) { const e = tabs.find((x) => x.page.kind === params.tab); if (e) setCur(e.id); else add({ kind: params.tab as "live" }); }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { places.safari = page.kind === "article" ? { url: page.url, title: page.title, source: page.source } : page.kind === "start" ? undefined : { tab: page.kind }; }, [page]);
  // progress: real for the live frame, brief for pages that are already here
  useEffect(() => { setLoad(0.12); if (page.kind === "live") { const a = setTimeout(() => setLoad((v) => Math.max(v, 0.55)), 250), b = setTimeout(() => setLoad((v) => Math.max(v, 0.8)), 1600); return () => { clearTimeout(a); clearTimeout(b); }; } const a = setTimeout(() => setLoad(1), 180); return () => clearTimeout(a); }, [T.id, page, T.key]);

  // a press anywhere else puts the menu away, the page in the frame included
  useEffect(() => { if (!menu) return; const f = (e: Event) => { if (e.type === "blur" || !(e.target as Element).closest?.(".pop,[aria-expanded=true]")) setMenu(""); }; addEventListener("pointerdown", f); addEventListener("blur", f); return () => { removeEventListener("pointerdown", f); removeEventListener("blur", f); }; }, [menu]);
  const info = (p: Page) => p.kind === "live" ? { url: host, title: "UCSDPlans", open: site.links.ucsdplans } : p.kind === "demo" ? { url: t("UCSDPlans demo", "UCSDPlans 演示"), title: t("UCSDPlans demo", "UCSDPlans 演示"), open: site.links.ucsdplans } : p.kind === "case" ? { url: t("Case study", "案例介绍"), title: t("Case study: UCSDPlans", "案例：UCSDPlans"), open: "" } : p.kind === "article" ? { url: new URL(p.url).host.replace(/^www\./, ""), title: p.title, open: p.url } : { url: "", title: t("Start Page", "起始页"), open: "" };
  const I = info(page), link = I.open || (typeof location !== "undefined" ? location.origin + "/ipad/safari" + (page.kind === "case" || page.kind === "demo" ? `?tab=${page.kind}` : "") : "");
  const share = async () => { if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: I.title, url: link }); } catch { /* dismissed */ } } else setMenu(menu === "share" ? "" : "share"); };
  const books = <div className="pop glass" role="menu"><b>{t("Bookmarks", "书签")}</b>{([["live", "UCSDPlans"], ["demo", t("Course search demo", "选课演示")], ["case", t("Case study", "案例介绍")]] as const).map(([k, l]) => <button role="menuitem" key={k} onClick={() => go({ kind: k })}><Fav />{l}</button>)}{prefs.bookmarks.map((b) => <button role="menuitem" key={b.url} onClick={() => go({ kind: "article", ...b })}><BookOpen />{b.title}</button>)}</div>;
  const shareMenu = <div className="pop glass" role="menu"><b>{I.title}</b><button role="menuitem" onClick={() => { navigator.clipboard?.writeText(link).then(() => notify(t("Link copied", "链接已复制"), link, "safari")); setMenu(""); }}><Copy />{t("Copy Link", "拷贝链接")}</button>{I.open && <a role="menuitem" href={I.open} target="_blank" rel="noreferrer" onClick={() => setMenu("")}><ExternalLink />{t("Open in Your Browser", "在你的浏览器中打开")}</a>}</div>;
  const nav = <><button aria-label={t("Back", "后退")} disabled={!T.past.length} onClick={() => patch((x) => ({ ...x, page: x.past.at(-1)!, past: x.past.slice(0, -1), next: [x.page, ...x.next] }))}><ChevronLeft /></button><button aria-label={t("Forward", "前进")} disabled={!T.next.length} onClick={() => patch((x) => ({ ...x, page: x.next[0], next: x.next.slice(1), past: [...x.past, x.page] }))}><ChevronRight /></button></>;
  const field = <div className="sf-url"><span className="sf-addr">{I.url ? <><Lock className="lock" /><span>{I.url}</span></> : <span className="ph">{t("Pick a page below", "请选择下方页面")}</span>}</span><button aria-label={t("Reload", "重新载入")} onClick={() => patch((x) => ({ ...x, key: x.key + 1 }))}><RotateCw /></button>{load < 1 && <i className="sf-load" style={{ transform: `scaleX(${load})` }} />}</div>;

  return (
    <div className="app safari" ref={ref} data-compact={compact}>
      {!compact && <header className="sf-bar" data-drag>
        <div className="sf-l">{nav}</div>{field}
        <div className="sf-r"><button aria-label={t("Bookmarks", "书签")} aria-expanded={menu === "books"} onClick={() => setMenu(menu === "books" ? "" : "books")}><BookOpen /></button><button aria-label={t("Share", "共享")} aria-expanded={menu === "share"} onClick={share}><Share /></button><button aria-label={t("New tab", "新建标签页")} onClick={() => add()}><Plus /></button>{menu === "books" ? books : menu === "share" ? shareMenu : null}</div>
      </header>}
      {!compact && tabs.length > 1 && <div className="sf-tabs" role="tablist">{tabs.map((x) => <div key={x.id} role="tab" aria-selected={x.id === T.id} tabIndex={0} onClick={() => setCur(x.id)} onKeyDown={(e) => e.key === "Enter" && setCur(x.id)}><button aria-label={t("Close tab", "关闭标签页")} onClick={(e) => { e.stopPropagation(); shut(x.id); }}><X /></button><Fav k={x.page.kind} /><span>{info(x.page).title}</span></div>)}</div>}
      <div className="sf-view">
        {tabs.map((x) => <section key={x.id} className="sf-page" hidden={x.id !== T.id} aria-label={info(x.page).title}><AnimatePresence mode="popLayout" initial={false}><motion.div key={`${x.page.kind}${x.key}`} className="sf-in" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}><View page={x.page} go={go} onLoad={() => setLoad(1)} mobile={device === "iphone"} /></motion.div></AnimatePresence></section>)}
        {grid && <div className="sf-grid" role="dialog" aria-label={t("Tabs", "标签页")}>{tabs.map((x) => <div key={x.id} className="sf-card"><button onClick={() => { setCur(x.id); setGrid(false); }}><Fav k={x.page.kind} big /><b>{info(x.page).title}</b><small>{info(x.page).url}</small></button><button className="x" aria-label={t("Close tab", "关闭标签页")} onClick={() => shut(x.id)}><X /></button></div>)}<button className="sf-card new" onClick={() => add()}><Plus />{t("New Tab", "新标签页")}</button></div>}
      </div>
      {compact && <footer className="sf-foot"><div className="sf-row glass">{nav}{field}<button aria-label={t("Share", "共享")} aria-expanded={menu === "share"} onClick={share}><Share /></button><button aria-label={t("Bookmarks", "书签")} aria-expanded={menu === "books"} onClick={() => setMenu(menu === "books" ? "" : "books")}><BookOpen /></button><button className="sf-count" aria-label={`${tabs.length} ${t("tabs", "个标签页")}`} onClick={() => setGrid(!grid)}><i>{tabs.length}</i></button></div>{menu === "books" ? books : menu === "share" ? shareMenu : null}</footer>}
    </div>
  );
}

function Fav({ k = "live", big }: { k?: Page["kind"]; big?: boolean }) { return k === "article" || k === "start" ? <BookOpen className="fav" /> : /* eslint-disable-next-line @next/next/no-img-element */ <img className="fav" data-big={big} src={asset("/img/ucsdplans.png")} alt="" />; }

function View({ page, go, onLoad, mobile }: { page: Page; go: (p: Page) => void; onLoad: () => void; mobile: boolean }) {
  const t = useT();
  if (page.kind === "live") return <Live onLoad={onLoad} go={go} mobile={mobile} />;
  if (page.kind === "demo") return <PlansDemo />;
  if (page.kind === "case") return <CaseStudy openDemo={() => go({ kind: "demo" })} openLive={() => go({ kind: "live" })} />;
  if (page.kind === "article") return <div className="sf-art"><small>{page.source}</small><h1>{page.title}</h1><p>{t("Publishers generally do not allow their articles to be shown inside another site, so this one opens in your own browser.", "媒体通常不允许在其他网站内嵌显示文章，因此这篇会在你自己的浏览器中打开。")}</p><a className="btn pri" href={page.url} target="_blank" rel="noreferrer">{t("Read at", "前往阅读：")} {new URL(page.url).host.replace(/^www\./, "")}<ExternalLink /></a></div>;
  return <div className="sf-start"><h2>{t("Favorites", "个人收藏")}</h2><div>{([["live", "UCSDPlans"], ["demo", t("Course search demo", "选课演示")], ["case", t("Case study", "案例介绍")]] as const).map(([k, l]) => <button key={k} onClick={() => go({ kind: k })}><Fav big /><span>{l}</span></button>)}</div></div>;
}

/** The real ucsdplans.com, in a frame, for as long as it permits that. Signing in happens on the real site only. */
function Live({ onLoad, go, mobile }: { onLoad: () => void; go: (p: Page) => void; mobile: boolean }) {
  const t = useT(), [state, setState] = useState<"wait" | "ok" | "no">("wait"), [tip, setTip] = useState(true), done = useRef(false);
  useEffect(() => { let live = true; fetch("/api/embed").then((r) => r.json()).then((j) => { if (live && (j.allowed === false || (j.reachable === false && !(j.allowed === null && done.current)))) { setState("no"); onLoad(); } }).catch(() => {}); const id = setTimeout(() => { if (live && !done.current) { setState("no"); onLoad(); } }, 14000); return () => { live = false; clearTimeout(id); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === "no") return <div className="sf-off">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/files/ucsdplans-home.webp")} alt={t("The UCSDPlans home page", "UCSDPlans 首页")} /><div><b>{t("The live site did not load here", "网站未能在此加载")}</b><p>{t("This is a picture of its home page. You can try the working demo, or open the real thing.", "这是首页截图。你可以体验可用的演示，或直接打开网站。")}</p><button className="btn pri" onClick={() => go({ kind: "demo" })}>{t("Try the demo", "体验演示")}</button><button className="btn" onClick={() => go({ kind: "case" })}>{t("Case study", "案例介绍")}</button><a className="btn" href={site.links.ucsdplans} target="_blank" rel="noreferrer">{t("Open ucsdplans.com", "打开 ucsdplans.com")}</a></div></div>;
  return <>
    {state === "wait" && <div className="sf-blank">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/ucsdplans.png")} alt="" width={56} /></div>}
    <iframe title="UCSDPlans" src={site.links.ucsdplans} loading="eager" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => { done.current = true; setState("ok"); onLoad(); }} />
    {state === "ok" && tip && <div className="sf-tip glass"><span>{mobile ? t("This is the live site.", "这是实时网站。") : t("This is the live site. Sign-in only works on ucsdplans.com itself.", "这是实时网站。登录功能仅在 ucsdplans.com 上可用。")}</span><button onClick={() => go({ kind: "case" })}>{t("Case study", "案例介绍")}</button><a href={site.links.ucsdplans} target="_blank" rel="noreferrer">{t("Open", "打开")}</a><button aria-label={t("Dismiss", "关闭")} onClick={() => setTip(false)}><X /></button></div>}
  </>;
}
