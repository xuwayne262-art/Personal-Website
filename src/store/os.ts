"use client";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type { AppId } from "./ui";

export interface Rect { x: number; y: number; w: number; h: number }
export interface Win { id: AppId; shown: boolean; mode: "full" | "float"; rect: Rect | null; z: number; params?: Record<string, string>; at: number }
export type Overlay = null | "control" | "notifications" | "spotlight" | "switcher";
export interface OS {
  kind: "ipad" | "iphone"; wins: Partial<Record<AppId, Win>>; overlay: Overlay;
  open: (id: AppId, params?: Record<string, string>) => void;
  home: () => void; hide: (id: AppId) => void; close: (id: AppId) => void; raise: (id: AppId) => void;
  setMode: (id: AppId, mode: Win["mode"], rect?: Rect) => void; setOverlay: (o: Overlay) => void;
}
let z = 1;
const make = (kind: OS["kind"]) => create<OS>((set, get) => ({
  kind, wins: {}, overlay: null,
  open: (id, params) => {
    const w = get().wins[id];
    set({ overlay: null, wins: { ...get().wins, [id]: { id, mode: "full", rect: null, ...w, shown: true, z: ++z, params: params ? { ...params, _k: String(z) } : w?.params, at: Date.now() } } });
  },
  home: () => set({ overlay: null, wins: map(get().wins, (w) => ({ ...w, shown: false })) }),
  hide: (id) => patch(set, get, id, { shown: false }),
  close: (id) => { const n = { ...get().wins }; delete n[id]; set({ wins: n }); },
  raise: (id) => { if (get().wins[id]?.z !== z) patch(set, get, id, { z: ++z }); },
  setMode: (id, mode, rect) => patch(set, get, id, { mode, z: ++z, ...(rect ? { rect } : {}) }),
  setOverlay: (overlay) => set({ overlay }),
}));
const map = (w: OS["wins"], f: (x: Win) => Win) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, f(v!)])) as OS["wins"];
function patch(set: StoreApi<OS>["setState"], get: () => OS, id: AppId, p: Partial<Win>) {
  const w = get().wins[id]; if (w) set({ wins: { ...get().wins, [id]: { ...w, ...p } } });
}
export type OSStore = UseBoundStore<StoreApi<OS>>;
export const osStores: Record<OS["kind"], OSStore> = { ipad: make("ipad"), iphone: make("iphone") };
/** Front-most visible app, or null on the home screen. */
export const frontApp = (s: OS): AppId | null => Object.values(s.wins).filter((w) => w!.shown).sort((a, b) => b!.z - a!.z)[0]?.id ?? null;
