"use client";
import { animate, useMotionValue } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { wallpapers } from "@/config/site";
import { frontApp, fullApp, osStores, recents, type OS } from "@/store/os";
import { usePrefs, useT, useUI } from "@/store/ui";
import { screens } from "@/scene/stage";
import { Ctx, local, type DeviceCtx } from "./ctx";
import { AppWindow, GAP, poses, type Handle } from "./Window";
import { apps } from "./registry";
import { Home } from "./Home";
import { StatusBar } from "./StatusBar";
import { ControlCenter, NotificationCenter, Spotlight, Banner } from "./Overlays";

/** One device's whole operating system, as ordinary HTML at the device's logical resolution. */
export function Device({ kind, w, h }: { kind: OS["kind"]; w: number; h: number }) {
  const root = useRef<HTMLDivElement>(null), use = osStores[kind], scroll = useMotionValue(0), active = useUI((s) => s.focus === kind);
  const { theme, wallpaper, dim } = usePrefs(), wins = use((s) => s.wins), overlay = use((s) => s.overlay), t = useT();
  const phone = kind === "iphone", st = phone ? (h < 600 ? 30 : 52) : 28, bar = phone ? 24 : 20;
  const ctx = useMemo<DeviceCtx>(() => ({ kind, w, h, use, root, scroll, active, st, bar }), [kind, w, h, use, scroll, active, st, bar]);
  const paper = wallpapers.find((x) => x.id === wallpaper) ?? wallpapers[0], light = paper.id === "paper";
  const list = recents({ wins }), covered = !!fullApp({ wins }), back = use((s) => s.back);
  const [home, setHome] = useState(true);
  useLayoutEffect(() => { if (overlay === "switcher") { const step = w * (phone ? 0.72 : 0.54), at = list.findIndex((x) => x.id === frontApp({ wins } as OS)); scroll.jump(at < 0 ? 0 : (list.length - 1 - at) * step); if (!list.length) use.getState().setOverlay(null); } }, [overlay]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setHome(!covered || overlay === "switcher"); }, [covered, overlay]);

  return (
    <Ctx.Provider value={ctx}>
      <div className={`os os-${kind}${!phone && h > w ? " tall" : phone && h > w && (w < 350 || h < 640) ? (h < 590 ? " tiny" : " tiny roomy") : phone && h > w && h < 760 ? (h < 712 ? " snug low" : " snug") : ""}`} ref={(n) => { root.current = n; screens[kind] = n; }} data-theme={theme} data-slide={(!overlay && ["left", "right"].includes(wins[fullApp({ wins })!]?.via ?? "")) || undefined} data-short={phone && h < 500 ? (h < 372 ? "less" : true) : undefined} data-wall={light ? "light" : "dark"} style={{ background: paper.css, ["--sat" as string]: `${st}px`, ["--dw" as string]: `${w}px`, ["--dh" as string]: `${h}px` }} lang={t.lang === "zh" ? "zh-CN" : "en"}
        inert={!active || undefined} aria-label={phone ? "iPhone" : "iPad"} role="region">
        <Home behind={!home} />
        {list.map((x, i) => <AppWindow key={x.id} win={x} index={i} count={list.length} />)}
        {overlay === "switcher" && <button className="sw-bg" aria-label={t("Back to Home Screen", "返回主屏幕")} onClick={() => use.getState().home()} />}
        <StatusBar onDark={!covered && overlay !== "switcher" ? !light : overlay === "switcher" ? !light : theme === "dark"} />
        {back && covered && !overlay && <button className="st-back" onClick={() => use.getState().goBack()}><ChevronLeft />{t.l(apps[back.from].name)}</button>}
        {TopEdge()}
        {HomeBar({ tone: covered ? theme : light ? "light" : "dark" })}
        {overlay === "control" && <ControlCenter />}
        {overlay === "notifications" && <NotificationCenter />}
        {overlay === "spotlight" && <Spotlight />}
        {active && <Banner />}
        <div className="dim" style={{ opacity: (1 - dim) * 0.75 }} />
      </div>
    </Ctx.Provider>
  );

  function TopEdge() {
    // pull down from the top: right side for Control Center, left for notifications
    const start = (e: React.PointerEvent) => {
      const p0 = local(ctx, e.clientX, e.clientY), side = p0.x > w * (phone ? 0.62 : 0.7) ? "control" : p0.x < w * (phone ? 0.38 : 0.3) ? "notifications" : null; if (!side) return;
      const mm = (m: PointerEvent) => { if (local(ctx, m.clientX, m.clientY).y - p0.y > 26) { off(); use.getState().setOverlay(side); } };
      const off = () => { removeEventListener("pointermove", mm); removeEventListener("pointerup", off); removeEventListener("pointercancel", off); };
      addEventListener("pointermove", mm); addEventListener("pointerup", off); addEventListener("pointercancel", off);
    };
    return <div className="top-edge" onPointerDown={start} style={{ height: st - 8 }}>
      <button aria-label={t("Notification Center", "通知中心")} onClick={() => use.getState().setOverlay(overlay === "notifications" ? null : "notifications")} />
      <button aria-label={t("Control Center", "控制中心")} onClick={() => use.getState().setOverlay(overlay === "control" ? null : "control")} />
    </div>;
  }

  function HomeBar({ tone }: { tone: "dark" | "light" }) {
    const down = (e: React.PointerEvent) => {
      e.preventDefault(); const S = use.getState(), id = frontApp(S); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      const p0 = local(ctx, e.clientX, e.clientY), pose = id ? poses.get(`${kind}:${id}`)?.mv : null, t0 = performance.now(), base = pose && { cx: pose.cx.get(), cy: pose.cy.get(), s: pose.s.get(), r: pose.r.get() };
      // neighbours in the order the apps were used: the older one waits on the left, the newer one on the right
      const full = id && S.wins[id]!.mode === "full" && !S.overlay, line = recents(S).filter((x) => x.mode === "full"), at = line.findIndex((x) => x.id === id), off = w + GAP, soft = phone ? 40 : 20;
      const L = full && at > 0 ? line[at - 1].id : null, R = full && at >= 0 && at < line.length - 1 ? line[at + 1].id : null, side: [Handle | undefined, number][] = [[poses.get(`${kind}:${L}`), -off], [poses.get(`${kind}:${R}`), off]];
      let last = p0, vy = 0, vx = 0, tl = t0, axis = "";
      const mm = (m: PointerEvent) => {
        const p = local(ctx, m.clientX, m.clientY), now = performance.now(), dt = Math.max(1, now - tl); vx = vx * 0.6 + ((p.x - last.x) / dt) * 0.4; vy = vy * 0.6 + ((p.y - last.y) / dt) * 0.4; last = p; tl = now;
        const dx = p.x - p0.x, dy = p.y - p0.y; if (!axis && Math.hypot(dx, dy) > 7) axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y";
        if (!pose || !base || !axis) return; for (const k of ["cx", "cy", "s", "r"] as const) pose[k].stop();
        if (axis === "x") {
          if (!full) return; root.current?.setAttribute("data-swipe", "x"); const x = (dx > 0 && !L) || (dx < 0 && !R) ? dx * 0.22 : dx, r = Math.min(1, Math.abs(x) / 50) * soft; pose.cx.set(base.cx + x); pose.r.set(r);
          for (const [n, o] of side) if (n) { n.beside(base.cx + o); for (const k of ["cx", "s", "r"] as const) n.mv[k].stop(); n.mv.cx.set(base.cx + o + x); n.mv.r.set(r); }
          return;
        }
        root.current?.setAttribute("data-swipe", "y"); const q = Math.min(1, Math.max(0, -dy) / h), s = 1 - 0.62 * (1 - Math.pow(1 - q, 1.7)); pose.s.set(base.s * s); pose.cx.set(base.cx + dx * 0.7); pose.cy.set(base.cy + dy * 0.62); pose.r.set(Math.max(base.r, Math.min(1, q * 9) * (phone ? 46 : 26)));
      };
      const up = (m: PointerEvent) => {
        removeEventListener("pointermove", mm); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); root.current?.removeAttribute("data-swipe"); const dx = last.x - p0.x, dy = last.y - p0.y, idle = performance.now() - tl > 90; if (idle) { vx = 0; vy = 0; }
        if (!axis && m.type === "pointercancel") return; if (!axis) { if (S.overlay) S.setOverlay(null); else if (id) S.home(); return; }
        if (axis === "x") {
          const go = full && m.type !== "pointercancel" ? (dx > 0 && L && (dx > w * 0.3 || vx > 0.35) ? L : dx < 0 && R && (-dx > w * 0.3 || vx < -0.35) ? R : null) : null;
          for (const [n, o] of side) if (n && n !== poses.get(`${kind}:${go}`)) n.park((go ? (dx > 0 ? 1 : -1) * off : 0) + w / 2 + o);
          if (go) { S.swap(go, dx > 0 ? "left" : "right"); return; }
        } else if (-dy > 14 || vy < -0.2) {
          if (Object.keys(S.wins).length && -dy > h * 0.16 && Math.abs(vy) < 0.25) { S.setOverlay("switcher"); return; }
          if (-dy > h * 0.07 || vy < -0.35) { if (id) S.home(); else if (S.overlay) S.setOverlay(null); else if (Object.keys(S.wins).length) S.setOverlay("switcher"); return; }
        }
        if (pose && base) (["cx", "cy", "s", "r"] as const).forEach((k) => animate(pose[k], base[k], { type: "spring", stiffness: 340, damping: 34 }));
      };
      addEventListener("pointermove", mm); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    };
    return <button className="home-bar" data-tone={tone} aria-label={t("Home. Swipe up and hold for the app switcher", "主屏幕。上滑并停留可打开应用切换器")} onPointerDown={down} onDoubleClick={() => Object.keys(use.getState().wins).length && use.getState().setOverlay("switcher")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); use.getState().home(); } }}><i /></button>;
  }
}
