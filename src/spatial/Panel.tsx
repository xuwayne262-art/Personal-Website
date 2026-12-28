"use client";
import { animate, motion, useMotionValue, useTransform, useVelocity } from "motion/react";
import { Minus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { glassRects, useGlass, wake } from "@/scene/stage";
import { reducedNow, usePrefs, useT, useUI } from "@/store/ui";

interface P { id: string; x: number; y: number; w: number; h: number; z?: number; depth?: number; label: string; children: ReactNode; onClose?: () => void; onMin?: () => void; onReturn?: () => void; returnLabel?: string; onFocus?: () => void; onMove?: (x: number, y: number) => void; className?: string; delay?: number; away?: boolean; folded?: boolean; dense?: boolean }
/** A window in the room. The HTML is the content; a refracting slab of glass is rendered behind it in the scene. */
export function Panel(p: P) {
  const t = useT(), ref = useRef<HTMLDivElement>(null), x = useMotionValue(p.x), y = useMotionValue(p.y), vx = useVelocity(x), tilt = useTransform(vx, [-1600, 0, 1600], [3.5, 0, -3.5], { clamp: true }), [moving, setMoving] = useState(false), drawn = useGlass((s) => s.on), real = usePrefs((s) => s.spatial) && drawn, webgl = useUI((s) => s.webgl), [gone, setGone] = useState(false);
  useEffect(() => { const e = ref.current!; glassRects.set(p.id, e); wake.fn(); return () => { glassRects.delete(p.id); wake.fn(); }; }, [p.id]);
  const first = useRef(true);
  useEffect(() => { // when another panel opens beside this one, it slides over to make room
    if (first.current || reducedNow()) { first.current = false; x.set(p.x); y.set(p.y); return; }
    const s = { type: "spring" as const, stiffness: 170, damping: 24 }, a = animate(x, p.x, s), b = animate(y, p.y, s); return () => { a.stop(); b.stop(); };
  }, [p.x, p.y, x, y]);
  // the slab of glass follows the HTML, so keep drawing until a new size or place has settled
  useEffect(() => { let id = 0; const end = performance.now() + 480, f = () => { wake.fn(); if (performance.now() < end) id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [p.x, p.y, p.w, p.h, p.away]);
  useEffect(() => { const f = () => { wake.fn(); requestAnimationFrame(() => wake.fn()); }; const a = x.on("change", f), b = y.on("change", f); return () => { a(); b(); }; }, [x, y]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && ref.current?.contains(document.activeElement) && p.onClose) { e.stopImmediatePropagation(); out(p.onClose); } }; addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true); }); // eslint-disable-line react-hooks/exhaustive-deps
  const out = (f: () => void) => { setGone(true); setTimeout(f, reducedNow() ? 0 : 190); };
  const drag = (e: React.PointerEvent) => {
    e.preventDefault(); p.onFocus?.(); setMoving(true); document.body.toggleAttribute("data-dragging", true); const x0 = x.get() - e.clientX, y0 = y.get() - e.clientY; let lx = e.clientX, ly = e.clientY, tl = performance.now(), wx = 0, wy = 0; x.stop(); y.stop();
    const mm = (m: PointerEvent) => { if (!m.buttons) { up(); return; } const n = performance.now(), d = Math.max(1, n - tl); wx = wx * 0.6 + ((m.clientX - lx) / d) * 0.4; wy = wy * 0.6 + ((m.clientY - ly) / d) * 0.4; lx = m.clientX; ly = m.clientY; tl = n; x.set(x0 + m.clientX); y.set(y0 + m.clientY); };
    const up = () => {
      removeEventListener("pointermove", mm); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); document.body.removeAttribute("data-dragging"); if (performance.now() - tl > 80) wx = wy = 0;
      const cx = Math.min(innerWidth - 80, Math.max(80 - p.w, x.get() + wx * 110)), cy = Math.min(innerHeight - 110, Math.max(12, y.get() + wy * 110)), s = { type: "spring" as const, stiffness: 210, damping: 26 };
      animate(x, cx, { ...s, velocity: wx * 1000 }); animate(y, cy, { ...s, velocity: wy * 1000 }).then(() => { setMoving(false); p.onMove?.(cx, cy); });
    };
    addEventListener("pointermove", mm); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  return (
    <motion.section className="panel-wrap" data-folded={p.folded || undefined} inert={p.away || undefined} style={{ x, y, width: p.w, zIndex: 30 + (p.z ?? 0), rotateY: tilt }} onPointerDown={p.folded ? undefined : p.onFocus} role="dialog" aria-label={p.label}
      initial={{ opacity: 0, scale: 0.97 }} animate={gone || p.away ? { opacity: 0, scale: 0.98 } : { opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 27, delay: gone || p.away ? 0 : (p.delay ?? 0) }} onUpdate={() => wake.fn()}>
      <motion.div ref={ref} className={`panel ${p.className ?? ""}`} data-theme="dark" data-space data-moving={moving} data-depth={p.depth ?? 0} data-dense={p.dense || undefined} data-real={(real && webgl !== false) || undefined} style={{ height: p.h }}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}>
        <i className="panel-light" /><div className="panel-in">{p.children}</div><i className="panel-edge" />
      </motion.div>
      <div className="panel-ctl">
        {p.onClose && <button className="pc-x" aria-label={t("Close", "关闭")} onClick={() => out(p.onClose!)}><X /></button>}
        <div className="pc-bar" onPointerDown={drag} role="presentation"><i /></div>
        {p.onMin && <button className="pc-x" aria-label={t("Minimize", "最小化")} onClick={() => out(p.onMin!)}><Minus /></button>}
        {p.onReturn && <button className="pc-back" onClick={() => out(p.onReturn!)}>{p.returnLabel}</button>}
      </div>
    </motion.section>
  );
}
