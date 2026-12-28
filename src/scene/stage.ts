"use client";
import { create } from "zustand";
import { measure, type Stage } from "./rig";

/** Viewport-derived layout, plus the AirPods sequence, shared by the canvas and the DOM around it. */
export const useStage = create<{ stage: Stage | null; update: () => void }>((set, get) => ({
  stage: null,
  update: () => {
    const vw = document.documentElement.clientWidth, vh = window.innerHeight, coarse = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
    const p = get().stage; if (p && p.vw === vw && p.vh === vh) return;
    // a phone keyboard shrinks the window; that is not a new layout
    if (p && coarse && p.vw === vw && document.activeElement?.matches("input,textarea")) return;
    set({ stage: measure(vw, vh, coarse) });
  },
}));

/** Time in the AirPods sequence: 0 = case closed, 1 = connected. Runs either way, at any speed. */
export const pods = { t: 0, dir: 0 as -1 | 0 | 1, speed: 1, seconds: 5.2 };
export const usePods = create<{ state: "idle" | "playing" | "connected" | "returning"; set: (s: "idle" | "playing" | "connected" | "returning") => void }>((set) => ({ state: "idle", set: (state) => set({ state }) }));
export const wake = { fn: () => {} };
/** Imperative per-frame registry: DOM nodes that ride on a physical screen. */
export const screens: Partial<Record<"ipad" | "iphone" | "monitor", HTMLDivElement | null>> = {};
/** True while the scene really draws a slab of glass behind each panel. */
export const useGlass = create<{ on: boolean }>(() => ({ on: false }));
export const glassRects = new Map<string, HTMLElement>();
// used by the screenshot scripts in tools/, never in production builds
if (process.env.NEXT_PUBLIC_TEST_HOOKS && typeof window !== "undefined") Object.assign(window, { __wx: { pods, usePods, wake, useStage } });
