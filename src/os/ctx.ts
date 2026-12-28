"use client";
import { createContext, useContext } from "react";
import type { MotionValue } from "motion/react";
import type { OSStore } from "@/store/os";

export interface DeviceCtx { kind: "ipad" | "iphone"; w: number; h: number; use: OSStore; root: React.RefObject<HTMLDivElement | null>; scroll: MotionValue<number>; active: boolean; st: number; bar: number }
export const Ctx = createContext<DeviceCtx | null>(null);
export const useDevice = () => useContext(Ctx)!;

/** Client pixels to this device's own logical pixels, however it is scaled on the desk. */
export function local(d: DeviceCtx, x: number, y: number) {
  const r = d.root.current!.getBoundingClientRect(); return { x: ((x - r.left) / r.width) * d.w, y: ((y - r.top) / r.height) * d.h };
}
/** An element's box in the device's logical space, ignoring any transform on the device. */
export function within(el: HTMLElement, root: HTMLElement) {
  let x = 0, y = 0, e: HTMLElement | null = el;
  while (e && e !== root) { x += e.offsetLeft - e.scrollLeft * (e === el ? 0 : 1); y += e.offsetTop - e.scrollTop * (e === el ? 0 : 1); e = e.offsetParent as HTMLElement | null; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}
