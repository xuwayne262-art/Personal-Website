"use client";
import { Matrix4, Quaternion, Vector3 } from "three";
import { DESK, SCREENS, VIEWS, layoutOf, place, type DeviceName, type LayoutName } from "./placement";

export interface Stage {
  vw: number; vh: number; layout: LayoutName;
  /** A phone, either way up: only the iPhone is on the desk. */
  phone: boolean;
  /** Touch screens and small windows get the device's screen edge to edge; desktops see it framed by the device. */
  full: boolean;
  /** Logical size of each device's interface: on the desk, and once focused. `cw` is how wide the glass is by then, where that differs. */
  dom: Record<DeviceName, { w: number; h: number; fw: number; fh: number; keep: boolean; cw?: number }>;
}

export function measure(vw: number, vh: number, coarse: boolean): Stage {
  const small = Math.min(vw, vh), phone = small < 600 && (vw < 600 || vh < 500);
  const layout: LayoutName = phone ? (vw > vh ? "land" : "phone") : vw < vh * 1.02 ? "tall" : "wide";
  const full = phone || coarse || vw < 900;
  const portrait = layout === "tall";
  const S = SCREENS.ipad, asp = portrait ? S.h / S.w : S.w / S.h;
  // iPad
  let ipad;
  if (full) { const w = Math.max(vw, vh * asp); ipad = { w, h: w / asp, fw: vw, fh: vh }; }
  else { const r = framed("ipad", vw, vh, portrait), w = Math.max(r.w, 1024); ipad = { w, h: w / asp, fw: w, fh: w / asp }; }
  const P = SCREENS.iphone, pasp = P.w / P.h;
  let iphone;
  if (phone) { const w = vw > vh ? 402 : Math.max(vw, vh * pasp); iphone = { w, h: w / pasp, fw: vw, fh: vh, cw: Math.max(vw, vh * pasp) }; }
  else iphone = { w: 402, h: 402 / pasp, fw: 402, fh: 402 / pasp };
  const m = { w: 640, h: 640 * (SCREENS.monitor.h / SCREENS.monitor.w) };
  // close enough in shape: keep one layout from desk to hand and let perspective take up the slack, so nothing reflows on the way.
  // On a phone the iPhone is the main thing on the desk, so its screen is never stretched there to match the browser's shape.
  const same = (d: { w: number; h: number; fw: number; fh: number; cw?: number }, slack = 0.24) => ({ ...d, keep: Math.abs(Math.log((d.w / d.h) / (d.fw / d.fh))) < slack });
  return { vw, vh, layout, phone, full, dom: { ipad: same(ipad), iphone: same(iphone, phone ? 0.02 : 0.24), monitor: same({ ...m, fw: m.w, fh: m.h }) } };
}

/** The on-screen rectangle a focused device's display should land on. */
export function framed(d: DeviceName, vw: number, vh: number, portrait: boolean) {
  const S = SCREENS[d], bw = portrait ? S.bh : S.bw, bh = portrait ? S.bw : S.bh, sw = portrait ? S.h : S.w, sh = portrait ? S.w : S.h;
  const m = Math.max(14, Math.min(26, vh * 0.026)), k = Math.min((vh - 2 * m) / bh, (vw - 2 * 60) / bw);
  const w = Math.round(sw * k); return { w, h: w * (sh / sw), k };
}

export interface Pose { pos: Vector3; quat: Quaternion }
const look = (eye: Vector3, at: Vector3, up: Vector3): Pose => ({ pos: eye, quat: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, at, up)) });
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const rad = Math.PI / 180;

export function deskPose(s: Stage, ax = 0, ay = 0): Pose {
  const v = VIEWS[s.layout], t = Math.tan((v.fov * rad) / 2), asp = s.vw / s.vh;
  const d = Math.max(v.hw / (t * asp), v.hh / t), p = v.pitch * rad + ay;
  const at = V(...v.target);
  return look(V(at.x + d * Math.cos(p) * Math.sin(ax), at.y + d * Math.sin(p), at.z + d * Math.cos(p) * Math.cos(ax)), at, V(0, 1, 0));
}

/** Frame of a device's display: origin at its centre, x right, y up as the visitor reads it. */
export function screenFrame(s: Stage, d: DeviceName) {
  const L = layoutOf(s.layout), c = d === "monitor" ? L.monitor : L[d]; if (!c) return null;
  const S = SCREENS[d], portrait = d === "ipad" && !!c.portrait;
  const m = place(s.layout)[d].clone();
  if (portrait) m.multiply(new Matrix4().makeRotationZ(-Math.PI / 2));
  m.multiply(new Matrix4().makeTranslation(0, 0, S.z));
  return { m, w: portrait ? S.h : S.w, h: portrait ? S.w : S.h, portrait, k: c.scale };
}

export function devicePose(s: Stage, d: "ipad" | "iphone"): Pose {
  const f = screenFrame(s, d)!, t = Math.tan((VIEWS[s.layout].fov * rad) / 2);
  const c = new Vector3().setFromMatrixPosition(f.m), x = V(0, 0, 0), y = V(0, 0, 0), n = V(0, 0, 0); f.m.extractBasis(x, y, n); n.normalize(); y.normalize();
  const cover = d === "ipad" ? s.full : s.phone;
  const rh = cover ? Math.max(s.vh, s.vw * (f.h / f.w)) : framed(d, s.vw, s.vh, f.portrait).h;
  const dist = (f.h * f.k * (s.vh / rh)) / (2 * t);
  return look(c.clone().addScaledVector(n, dist), c, y);
}

const rel = (s: Stage, o: "monitor" | "airpods" | "car", lift: number) => { const c = layoutOf(s.layout)[o]!; return { at: V(c.pos[0], lift * c.scale, c.pos[2]), yaw: c.yaw * rad, k: c.scale }; };

/** Leaning over the clear part of the desk, to draw on it. */
export function writePose(s: Stage, at: Vector3): Pose {
  const tall = s.layout === "tall", t = Math.tan((VIEWS[s.layout].fov * rad) / 2), d = Math.max((tall ? 15 : 19) / (t * (s.vw / s.vh)), (tall ? 12 : 10.5) / t), p = 60 * rad;
  return look(V(at.x, d * Math.sin(p), at.z + d * Math.cos(p)), at, V(0, 1, 0));
}
export function marketPose(s: Stage): Pose {
  const near = monitorPose(s); if (s.phone || s.vw < 1000) return near;
  // room for more than one panel: lean toward the display without losing the rest of the desk
  const all = deskPose(s); return { pos: all.pos.clone().lerp(near.pos, 0.3), quat: all.quat.clone().slerp(near.quat, 0.3) };
}
function monitorPose(s: Stage): Pose {
  const { at, yaw, k } = rel(s, "monitor", 6.6), t = Math.tan((VIEWS[s.layout].fov * rad) / 2), asp = s.vw / s.vh;
  const d = Math.max((15 * k) / (t * Math.min(asp, 1.7)), (13 * k) / t), y = yaw * 0.55, p = 16 * rad;
  return look(V(at.x + d * Math.cos(p) * Math.sin(y), at.y + d * Math.sin(p), at.z + d * Math.cos(p) * Math.cos(y)), at, V(0, 1, 0));
}
export function casePose(s: Stage): Pose {
  const { at, yaw, k } = rel(s, "airpods", 3.0), t = Math.tan((VIEWS[s.layout].fov * rad) / 2), asp = s.vw / s.vh;
  const d = Math.max((6.4 * k) / (t * Math.min(asp, 1.5)), (6.2 * k) / t), y = yaw * 0.7, p = 22 * rad;
  return look(V(at.x + d * Math.cos(p) * Math.sin(y), at.y + d * Math.sin(p), at.z + d * Math.cos(p) * Math.cos(y)), at, V(0, 1, 0));
}
/** Leaning back once the earbud is in, so the audio panel has room. */
export function listenPose(s: Stage): Pose {
  const a = casePose(s), b = deskPose(s); return { pos: a.pos.clone().lerp(b.pos, 0.5), quat: a.quat.clone().slerp(b.quat, 0.5) };
}
export { DESK, SCREENS, VIEWS };
