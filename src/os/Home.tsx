"use client";
import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { Avatar } from "@/apps/ui";
import { useT, useUI, type AppId } from "@/store/ui";
import { useMarket } from "@/lib/market";
import { MiniQuote } from "@/apps/market-ui";
import { feedback } from "@/lib/sound";
import { apps, homeApps } from "./registry";
import { AppIcon } from "./icons";
import { local, useDevice } from "./ctx";

export function Home({ behind }: { behind: boolean }) {
  const d = useDevice(), { kind, use } = d, t = useT(), set = homeApps[kind], overlay = use((s) => s.overlay);
  const [menu, setMenu] = useState<{ id: AppId; x: number; y: number } | null>(null), y0 = useRef<number | null>(null);
  const symbol = useMarket((s) => s.symbol), open = (id: AppId, p?: Record<string, string>) => { feedback("open"); use.getState().open(id, p); };
  const icon = (id: AppId, dock = false) => <Icon key={id} id={id} dock={dock} onOpen={() => open(id)} onMenu={(x, y) => setMenu({ id, x, y })} />;
  return (
    <div className="home" data-behind={behind || overlay === "spotlight" || undefined} inert={behind || undefined}
      onPointerDown={(e) => { y0.current = local(d, e.clientX, e.clientY).y; }} onPointerUp={(e) => { if (y0.current !== null && local(d, e.clientX, e.clientY).y - y0.current > 60 && y0.current > 60) use.getState().setOverlay("spotlight"); y0.current = null; }}>
      <div className="home-main">
        <div className="widgets">
          <button className="widget w-me" onClick={() => open("about")}><Avatar /><span><b>{site.person.name}</b><small>{t.l(site.person.major)}</small><small>{t.l(site.person.school)}</small></span></button>
          <button className="widget w-plans" onClick={() => open("safari", { tab: "live" })}>
            <span className="w-top">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/ucsdplans.png" alt="" width={34} height={34} /><b>UCSDPlans</b></span>
            <span className="w-big">1,000+</span><small>{t("users in its first month", "上线首月用户")}</small>
          </button>
          {kind === "ipad" && <button className="widget w-market" onClick={() => open("stocks", { symbol })}><MiniQuote symbol={symbol} /></button>}
        </div>
        <div className="grid">{set.grid.map((id) => icon(id))}</div>
      </div>
      <button className="search-pill glass" onClick={() => use.getState().setOverlay("spotlight")}><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.600" /><path d="m10.500 10.500 3 3" /></svg>{t("Search", "搜索")}</button>
      <nav className="dock glass" aria-label={t("Dock", "程序坞")}>{set.dock.map((id) => icon(id, true))}</nav>
      {menu && <IconMenu {...menu} onClose={() => setMenu(null)} open={open} />}
    </div>
  );
}

function Icon({ id, dock, onOpen, onMenu }: { id: AppId; dock: boolean; onOpen: () => void; onMenu: (x: number, y: number) => void }) {
  const d = useDevice(), t = useT(), hold = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false), shown = d.use((s) => !!s.wins[id]?.shown);
  const name = t.l(apps[id].name);
  return (
    <button className="icon" data-icon={id} data-open={shown || undefined} aria-label={name}
      onPointerDown={(e) => { held.current = false; const p = local(d, e.clientX, e.clientY); hold.current = setTimeout(() => { held.current = true; onMenu(p.x, p.y); }, 460); }}
      onPointerMove={(e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 5) clearTimeout(hold.current); }} onPointerUp={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)} onPointerLeave={() => clearTimeout(hold.current)}
      onClick={() => { if (held.current) { held.current = false; return; } onOpen(); }} onContextMenu={(e) => { e.preventDefault(); clearTimeout(hold.current); const p = local(d, e.clientX, e.clientY); onMenu(p.x, p.y); }}>
      <AppIcon id={id} />{!dock && <span className="icon-name">{name}</span>}
    </button>
  );
}

function IconMenu({ id, x, y, onClose, open }: { id: AppId; x: number; y: number; onClose: () => void; open: (id: AppId, p?: Record<string, string>) => void }) {
  const d = useDevice(), t = useT(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector("button")?.focus({ preventScroll: true });
    const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); }, k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    const id = setTimeout(() => addEventListener("pointerdown", f), 60); addEventListener("keydown", k, true); return () => { clearTimeout(id); removeEventListener("pointerdown", f); removeEventListener("keydown", k, true); };
  }, [onClose]);
  const go = (p?: Record<string, string>) => { onClose(); open(id, p); };
  const extra: Partial<Record<AppId, [string, Record<string, string>][]>> = {
    safari: [[t("UCSDPlans, live", "UCSDPlans 官网"), { tab: "live" }], [t("Course search demo", "选课演示"), { tab: "demo" }], [t("Case study", "案例介绍"), { tab: "case" }]],
    stocks: [["NVDA", { symbol: "NVDA" }], ["SK hynix", { symbol: "000660.KS" }]], notes: [[t("Why I built UCSDPlans", "为什么做 UCSDPlans"), { note: "why-ucsdplans" }]],
    settings: [[t("Wallpaper", "墙纸"), { page: "wallpaper" }], [t("Language", "语言"), { page: "language" }]],
  };
  const W = 236; return (
    <div className="ctx-menu glass" ref={ref} role="menu" style={{ left: Math.min(d.w - W - 12, Math.max(12, x - 40)), top: Math.min(d.h - 210, y + 42), width: W }}>
      <button role="menuitem" onClick={() => go()}>{t("Open", "打开")} {t.l(apps[id].name)}</button>
      {extra[id]?.map(([n, p]) => <button role="menuitem" key={n} onClick={() => go(p)}>{n}</button>)}
      {apps[id].pop && d.kind === "ipad" && <button role="menuitem" onClick={() => { onClose(); useUI.getState().popOut(id); }}>{t("Float Above the Desk", "悬浮在桌面上方")}</button>}
    </div>
  );
}
