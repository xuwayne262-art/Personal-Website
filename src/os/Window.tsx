"use client";
import { animate, useMotionValue, useMotionValueEvent, type MotionValue } from "motion/react";
import { Component, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { reducedNow, useT, useUI } from "@/store/ui";
import type { Rect, Win } from "@/store/os";
import { apps } from "./registry";
import { AppIcon } from "./icons";
import { local, useDevice, within } from "./ctx";
import { feedback } from "@/lib/sound";

/**
 * A window is one pose: centre, scale, visible size, corner radius, and how much
 * of the app's icon is showing. Opening, closing, dragging, resizing and the app
 * switcher all just send that pose somewhere new on a spring, so any of them can
 * be interrupted halfway by any other and keep its velocity.
 */
interface Pose { cx: number; cy: number; s: number; w: number; h: number; r: number; icon: number; o: number }
const KEYS = ["cx", "cy", "s", "w", "h", "r", "icon", "o"] as const;
const SPRING = { type: "spring" as const, stiffness: 330, damping: 33, mass: 1 };
/** Opening arrives without a wobble; closing keeps a little life as it lands on the icon. */
const OPEN = { type: "spring" as const, stiffness: 250, damping: 29.5, mass: 1 };
const SHUT = { type: "spring" as const, stiffness: 270, damping: 27, mass: 1 };
const SLIDE = { type: "spring" as const, stiffness: 260, damping: 31, mass: 1 };
/** The strip of darkness between two apps as they slide past. */
export const GAP = 26;

/** The gesture bar drives windows directly; this lets it reach the pose, bring a neighbour in from one side, and put it back. */
export interface Handle { mv: Record<(typeof KEYS)[number], MotionValue<number>>; beside: (cx: number) => void; park: (cx: number) => void }
export const poses = new Map<string, Handle>();

export const AppWindow = memo(function AppWindow({ win, index, count }: { win: Win; index: number; count: number }) {
  const d = useDevice(), t = useT(), app = apps[win.id], { use, w: DW, h: DH, kind } = d;
  const overlay = use((s) => s.overlay), sw = overlay === "switcher";
  const el = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), ic = useRef<HTMLDivElement>(null);
  const rect: Rect = useMemo(() => (win.mode === "float" && win.rect ? win.rect : { x: 0, y: 0, w: DW, h: DH }), [win.mode, win.rect, DW, DH]);
  const mv = usePose(), raf = useRef(0), alive = useRef(true), [hidden, setGone] = useState(false), gone = useRef(false), turn = useRef(0), box = useRef(rect); box.current = rect;

  const setHidden = useCallback((v: boolean) => { gone.current = v; setGone(v); if (el.current) el.current.style.visibility = v ? "hidden" : "visible"; }, []);
  // while the window is out, its place on the Home Screen stays empty
  const os = useRef<Element | null>(null), slot = useCallback((away: boolean) => (os.current ??= el.current?.closest(".os") ?? null)?.querySelector(`[data-icon="${win.id}"]`)?.toggleAttribute("data-away", away), [win.id]);
  const paint = useCallback(() => {
    raf.current = 0; const e = el.current; if (!e) return; const { w: W, h: H } = box.current, p = read(mv), iy = Math.max(0, (H - p.h) / 2), ix = Math.max(0, (W - p.w) / 2);
    e.style.transform = `translate3d(${p.cx - W / 2}px,${p.cy - H / 2}px,0) scale(${p.s})`; e.style.clipPath = `inset(${iy}px ${ix}px round ${Math.max(0, p.r)}px)`; e.style.opacity = String(p.o);
    e.style.setProperty("--r", `${Math.max(0, p.r)}px`);
    if (ic.current) { const k = Math.max(p.w, p.h) / 60; ic.current.style.transform = `translate(-50%,-50%) scale(${k})`; ic.current.style.opacity = String(p.icon); ic.current.style.visibility = p.icon > 0.004 ? "inherit" : "hidden"; }
  }, [mv]);
  const queue = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(paint); }, [paint]);
  for (const k of KEYS) useMotionValueEvent(mv[k], "change", queue); // eslint-disable-line react-hooks/rules-of-hooks

  const go = useCallback((to: Partial<Pose>, o: object = SPRING) => {
    if (reducedNow()) { const same = Math.abs(mv.o.get() - (to.o ?? 1)) < 0.01; for (const k of KEYS) if (k !== "o" && to[k] !== undefined && to.o !== 0) { mv[k].stop(); mv[k].set(to[k]!); } mv.icon.set(0); if (!same) return animate(mv.o, to.o ?? 1, { duration: 0.16 }); paint(); return undefined; }
    return Promise.all(KEYS.filter((k) => to[k] !== undefined).map((k) => animate(mv[k], to[k]!, k === "icon" || k === "o" ? { duration: (o as { fade?: number }).fade ?? 0.2, ease: "easeOut" } : o === OPEN ? { ...o, velocity: mv[k].getVelocity() * 0.15 } : o)));
  }, [mv, paint]);

  const iconPose = useCallback((): Partial<Pose> => {
    const root = el.current!.closest<HTMLElement>(".os")!, i = root.querySelector<HTMLElement>(`[data-icon="${win.id}"] .app-icon`), { w: W, h: H } = box.current, m = Math.min(W, H);
    if (!i) return { cx: DW / 2, cy: DH / 2, s: 0.86, o: 0, icon: 0, w: W, h: H, r: 40 };
    const b = within(i, root), s = b.w / m; return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, s, w: m, h: m, r: (b.w * 0.235) / s, icon: 1, o: 1 };
  }, [win.id, DW, DH]);
  const fullR = kind === "iphone" ? 0 : win.mode === "float" ? 26 : 0;
  const restPose = useCallback((): Pose => { const { x, y, w, h } = box.current; return { cx: x + w / 2, cy: y + h / 2, s: 1, w, h, r: fullR, icon: 0, o: 1 }; }, [fullR]);
  const cardPose = useCallback((off: number): Partial<Pose> => {
    const { w: W, h: H } = box.current, phone = kind === "iphone", s = Math.min((DW * (phone ? 0.68 : 0.5)) / W, (DH * (phone ? 0.68 : 0.56)) / H), step = phone ? DW * 0.72 : DW * 0.54;
    return { cx: DW / 2 + (index - (count - 1)) * step + off, cy: DH * 0.49, s, w: W, h: H, r: (phone ? 40 : 22) / s, icon: 0, o: 1 };
  }, [kind, DW, DH, index, count]);

  /** Jump to a pose while out of sight. */
  const put = useCallback((p: Partial<Pose>) => { for (const k of KEYS) if (p[k] !== undefined) { mv[k].stop(); mv[k].jump(p[k]!); } paint(); }, [mv, paint]);
  /** Go somewhere and disappear there, unless something else happens on the way. */
  const leave = useCallback((to: Partial<Pose>, o: object, landed = true) => {
    const me = ++turn.current, done = () => { if (alive.current && turn.current === me) { setHidden(true); slot(false); } }; if (!landed) slot(false);
    const a = go(to, o); if (a) Promise.resolve(a).then(done); else done();
  }, [go, setHidden, slot]);
  useEffect(() => {
    const k = `${kind}:${win.id}`, side = (cx: number): Pose => ({ ...restPose(), cx });
    poses.set(k, { mv, beside: (cx) => { if (gone.current) { turn.current++; setHidden(false); put(side(cx)); } }, park: (cx) => leave(side(cx), SLIDE, false) }); return () => { poses.delete(k); };
  }, [kind, win.id, mv, put, leave, restPose, setHidden]);
  // first paint starts at the icon, or at the side when another app sent us here
  const born = useRef(false), was = useRef({ shown: false, sw: false, mode: win.mode, rect });
  const from = useCallback((): Partial<Pose> => { const r = restPose(); return win.via === "left" || win.via === "right" ? { ...r, cx: r.cx + (win.via === "left" ? -1 : 1) * (DW + GAP) } : { ...r, ...iconPose() }; }, [win.via, DW, restPose, iconPose]);
  useLayoutEffect(() => { if (!born.current) { born.current = true; put(from()); } }, [put, from]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; cancelAnimationFrame(raf.current); raf.current = 0; }; }, []);
  useEffect(() => () => { slot(false); }, [slot]);

  useEffect(() => {
    const prev = was.current; was.current = { shown: win.shown, sw, mode: win.mode, rect };
    if (sw) {
      turn.current++; if (gone.current) { const c = cardPose(d.scroll.get()); put({ ...c, cx: c.cx! - DW * 0.3, o: 0 }); setHidden(false); }
      go(cardPose(d.scroll.get()), { ...SPRING, fade: 0.16 }); return;
    }
    if (win.shown) {
      turn.current++; slot(true);
      if (gone.current) { put(from()); setHidden(false); }
      if (prev.shown && prev.mode !== win.mode) { mv.s.set((mv.s.get() * prev.rect.w) / rect.w); mv.w.set(rect.w); mv.h.set(rect.h); }
      else if (prev.shown && (prev.rect.w !== rect.w || prev.rect.h !== rect.h)) { put(restPose()); return; }
      go(restPose(), prev.sw || prev.shown ? SPRING : win.via === "icon" ? OPEN : SLIDE);
    } else if (gone.current) { return; }
    else if (win.via === "icon" && !prev.sw) leave(iconPose(), { ...SHUT, fade: 0.2 });
    else if (win.via === "left" || win.via === "right") leave({ ...restPose(), cx: DW / 2 + (win.via === "left" ? -1 : 1) * (DW + GAP) }, SLIDE, false);
    else { const cx = mv.cx.get(); leave({ cx: cx + Math.sign(Math.round((cx - DW / 2) / 10)) * DW * 0.3, s: mv.s.get() * 0.92, o: 0 }, { ...SPRING, fade: 0.2 }, false); }
  }, [win.shown, win.mode, rect, sw, index, count]); // eslint-disable-line react-hooks/exhaustive-deps
  useMotionValueEvent(d.scroll, "change", (v) => { if (sw) { const p = cardPose(v); mv.cx.stop(); mv.cx.set(p.cx!); } });

  // ---- moving a window by its toolbar, resizing by its corner (iPad)
  const float = win.mode === "float";
  const startMove = (e: React.PointerEvent) => {
    if (kind !== "ipad" || sw || (e.target as HTMLElement).closest("button,a,input,textarea,select,[data-nodrag]") || !(e.target as HTMLElement).closest("[data-drag]")) return;
    document.body.toggleAttribute("data-dragging", true); use.getState().raise(win.id); const p0 = local(d, e.clientX, e.clientY); let r = rect, lifted = float, base = { x: rect.x, y: rect.y }, moved = false; const id = e.pointerId;
    const mm = (m: PointerEvent) => {
      if (m.pointerId !== id) return; if (!m.buttons) { up(m); return; } const p = local(d, m.clientX, m.clientY), dx = p.x - p0.x, dy = p.y - p0.y; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true;
      if (!lifted) { if (dy < 26) return; lifted = true; const w = Math.min(780, DW * 0.68), h = Math.min(620, DH * 0.7); r = { w, h, x: p.x - w * (p0.x / DW), y: Math.max(28, p.y - 24) }; base = { x: r.x - dx, y: r.y - dy }; use.getState().setMode(win.id, "float", r); return; }
      r = { ...r, x: Math.min(DW - 90, Math.max(90 - r.w, base.x + dx)), y: Math.min(DH - 70, Math.max(26, base.y + dy)) }; box.current = r;
      mv.cx.stop(); mv.cy.stop(); mv.cx.set(r.x + r.w / 2); mv.cy.set(r.y + r.h / 2);
    };
    const up = (m: PointerEvent) => { if (m.pointerId !== id) return; document.body.removeAttribute("data-dragging"); removeEventListener("pointermove", mm); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (moved && lifted) use.getState().setMode(win.id, "float", r); };
    addEventListener("pointermove", mm); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  const startSize = (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation(); document.body.toggleAttribute("data-dragging", true); use.getState().raise(win.id); const p0 = local(d, e.clientX, e.clientY), r0 = { ...rect }; let r = r0;
    const mm = (m: PointerEvent) => { if (!m.buttons) { up(); return; } const p = local(d, m.clientX, m.clientY), w = Math.min(DW - r0.x, Math.max(360, r0.w + p.x - p0.x)), h = Math.min(DH - r0.y, Math.max(320, r0.h + p.y - p0.y)); if (r0.x < 40 && r0.x + w > DW - 24 && r0.y + h > DH - 24) { use.getState().setMode(win.id, "full"); return; } r = { ...r0, w, h, y: Math.max(26, r0.y) }; use.getState().setMode(win.id, "float", r); };
    const up = () => { document.body.removeAttribute("data-dragging"); removeEventListener("pointermove", mm); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); }; addEventListener("pointermove", mm); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  // ---- a card in the switcher: tap to open, flick up to quit, drag to browse
  const card = (e: React.PointerEvent) => {
    e.preventDefault(); const p0 = local(d, e.clientX, e.clientY), s0 = d.scroll.get(), c0 = mv.cy.get(), t0 = performance.now(); let axis = "", last = p0;
    d.scroll.stop();
    const mm = (m: PointerEvent) => { const p = local(d, m.clientX, m.clientY), dx = p.x - p0.x, dy = p.y - p0.y; last = p; if (!axis && Math.hypot(dx, dy) > 6) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; if (axis === "x") d.scroll.set(s0 + dx); if (axis === "y") { mv.cy.stop(); mv.cy.set(c0 + Math.min(dy, dy * 0.2)); } };
    const up = (m: PointerEvent) => {
      removeEventListener("pointermove", mm); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); const dx = last.x - p0.x, dy = last.y - p0.y, v = dy / (performance.now() - t0);
      if (m.type === "pointercancel") { animate(mv.cy, c0, SPRING); return; } if (!axis) { use.getState().open(win.id); return; }
      if (axis === "y") { if (dy < -DH * 0.18 || v < -0.6) { animate(mv.cy, -DH * 0.6, SPRING); setTimeout(() => { use.getState().close(win.id); if (!Object.keys(use.getState().wins).length) use.getState().home(); }, 180); } else animate(mv.cy, c0, SPRING); }
      else { const step = kind === "iphone" ? DW * 0.72 : DW * 0.54, vx = dx / (performance.now() - t0), i = Math.round((d.scroll.get() + vx * 160) / step); animate(d.scroll, Math.max(0, Math.min(count - 1, i)) * step, SPRING); }
    };
    addEventListener("pointermove", mm); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };

  const View = app.view, name = t.l(app.name), st = use.getState;
  return (
    <div ref={el} className="win" data-float={float || undefined} data-id={win.id} role="region" aria-label={name} inert={(!win.shown && !sw) || !d.active || undefined}
      style={{ width: rect.w, height: rect.h, zIndex: win.z, visibility: hidden ? "hidden" : "visible", ["--st" as string]: `${float ? 0 : d.st}px`, ["--lead" as string]: kind === "ipad" ? "84px" : "0px", ["--home" as string]: float ? "0px" : `${d.bar}px` }}
      onPointerDownCapture={() => win.shown && float && st().raise(win.id)} onPointerDown={startMove}>
      <div ref={body} className="win-body" inert={sw || undefined}><Guard name={name}><View params={win.params} host={kind} /></Guard></div>
      <div className="win-edge" />
      {kind === "ipad" && !sw && <WinControls win={win} />}
      {kind === "ipad" && <div className="win-size" onPointerDown={startSize} role="presentation" />}
      <div ref={ic} className="win-icon" aria-hidden="true"><AppIcon id={win.id} size={60} /></div>
      {sw && <div className="win-card" role="button" tabIndex={0} aria-label={name} onPointerDown={card} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); st().open(win.id); } if (e.key === "Delete" || e.key === "Backspace") st().close(win.id); }} />}
    </div>
  );
});
function usePose() {
  const cx = useMotionValue(0), cy = useMotionValue(0), s = useMotionValue(1), w = useMotionValue(0), h = useMotionValue(0), r = useMotionValue(0), icon = useMotionValue(0), o = useMotionValue(1);
  return useMemo(() => ({ cx, cy, s, w, h, r, icon, o }), [cx, cy, s, w, h, r, icon, o]);
}
const read = (mv: Record<(typeof KEYS)[number], MotionValue<number>>) => Object.fromEntries(KEYS.map((k) => [k, mv[k].get()])) as unknown as Pose;

function WinControls({ win }: { win: Win }) {
  const { use, w, h } = useDevice(), t = useT(), [menu, setMenu] = useState(false), s = use.getState, float = win.mode === "float", ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!menu) return; const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, [menu]);
  const toggle = () => { setMenu(false); if (float) s().setMode(win.id, "full"); else {
      // each new window lands a step down and to the right of the last, so none hides another
      const W = Math.min(820, w * 0.72), H = Math.min(660, h * 0.76), n = Object.values(s().wins).filter((x) => x!.id !== win.id && x!.mode === "float").length % 4; s().setMode(win.id, "float", { x: (w - W) / 2 + (n - 1) * 34, y: Math.max(30, (h - H) / 2 - 34 + n * 30), w: W, h: H });
    } };
  return (
    <div className="win-ctl" ref={ref} data-nodrag onContextMenu={(e) => { e.preventDefault(); setMenu(true); }}>
      <button className="c-red" aria-label={t("Close window", "关闭窗口")} onClick={() => { feedback(); s().hide(win.id); setTimeout(() => !s().wins[win.id]?.shown && s().close(win.id), 480); }}><i /></button>
      <button className="c-yel" aria-label={t("Minimize", "最小化")} onClick={() => { feedback(); s().hide(win.id); }}><i /></button>
      <button className="c-grn" aria-label={float ? t("Full screen", "全屏") : t("Make a window", "窗口化")} onClick={toggle}><i /></button>
      {apps[win.id].pop && <button className="c-more" aria-label={t("Window options", "窗口选项")} aria-expanded={menu} onClick={() => setMenu(!menu)}><i /></button>}
      {menu && <div className="ctx-menu glass" role="menu">
        <button role="menuitem" onClick={toggle}>{float ? t("Enter Full Screen", "进入全屏") : t("Show as Window", "以窗口显示")}</button>
        <button role="menuitem" onClick={() => { setMenu(false); s().close(win.id); useUI.getState().popOut(win.id); }}>{t("Float Above the Desk", "悬浮在桌面上方")}</button>
      </div>}
    </div>
  );
}

export class Guard extends Component<{ children: ReactNode; name: string }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <div className="empty"><b>{this.props.name} stopped responding.</b><button className="btn" onClick={() => this.setState({ bad: false })}>Try again</button></div> : this.props.children; }
}
