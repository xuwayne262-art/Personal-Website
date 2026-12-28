"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { L } from "@/config/site";

export type Focus = "desk" | "ipad" | "iphone" | "market" | "airpods" | "car" | "rocket" | "pencil";
/** Views that are about one object and nothing else. */
export const alone = (f: Focus) => f === "car" || f === "rocket" || f === "pencil";
/** Glass panels that float over the desk. Any of them can be open at once; the last one is in front. */
export type Gadget = "market" | "audio";
export type AppId = "safari" | "about" | "stocks" | "news" | "notes" | "files" | "calendar" | "mail" | "settings" | "linkedin" | "github" | "instagram" | "spotify" | "photos" | "ideas";
export type Lang = "en" | "zh";
export type Quality = "auto" | "high" | "low";

/** Preferences: kept in this browser only. */
interface Prefs {
  theme: "dark" | "light"; wallpaper: string; lang: Lang; sounds: boolean; music: boolean;
  motion: "auto" | "reduced"; quality: Quality; spatial: boolean; dim: number; volume: number;
  bookmarks: { title: string; url: string; source: string }[];
  set: (p: Partial<Prefs>) => void; reset: () => void;
}
const defaults = { theme: "dark" as const, wallpaper: "black", lang: "en" as Lang, sounds: false, music: true, motion: "auto" as const, quality: "auto" as Quality, spatial: true, dim: 1, volume: 0.6, bookmarks: [] };
export const usePrefs = create<Prefs>()(persist((set) => ({ ...defaults, set: (p) => set(p), reset: () => set(defaults) }), { name: "wx-prefs", version: 1, skipHydration: true }));

export interface Note { id: number; title: string; body?: string; app?: AppId; at: number }
interface UI {
  focus: Focus; night: boolean; touched: boolean; work: boolean; ready: boolean; webgl: boolean | null;
  /** where a spatial app window came from, so it can be sent back */
  spatial: { id: AppId; x: number; y: number; w: number; h: number; z: number; min: boolean }[];
  gadgets: Gadget[]; gz: Partial<Record<Gadget, number>>; addGadget: (g: Gadget) => void; dropGadget: (g: Gadget) => void;
  notes: Note[]; banner: Note | null;
  setFocus: (f: Focus) => void; set: (p: Partial<UI>) => void;
  notify: (title: string, body?: string, app?: AppId) => void;
  popOut: (id: AppId) => void; closeSpatial: (id: AppId) => void; patchSpatial: (id: AppId, p: Partial<UI["spatial"][number]>) => void; raise: (id: AppId) => void;
}
let nid = 0, z = 1;
export const useUI = create<UI>((set, get) => ({
  focus: "desk", night: false, touched: false, work: false, ready: false, webgl: null, spatial: [], gadgets: [], gz: {}, notes: [], banner: null,
  setFocus: (focus) => { const g = focus === "market" ? "market" : focus === "airpods" ? "audio" : null; set({ focus, touched: true }); if (g) get().addGadget(g); },
  addGadget: (g) => { if (get().gadgets.at(-1) !== g || (get().gz[g] ?? 0) < z) set({ gadgets: [...get().gadgets.filter((x) => x !== g), g], gz: { ...get().gz, [g]: ++z } }); },
  dropGadget: (g) => { const gadgets = get().gadgets.filter((x) => x !== g), f = get().focus; set({ gadgets, ...(!gadgets.length && (f === "market" || f === "airpods") ? { focus: "desk" } : {}) }); },
  set: (p) => set(p),
  notify: (title, body, app) => {
    const n = { id: ++nid, title, body, app, at: Date.now() };
    set({ banner: n, notes: [n, ...get().notes].slice(0, 20) });
    setTimeout(() => get().banner?.id === n.id && set({ banner: null }), 3600);
  },
  popOut: (id) => {
    if (id === "stocks") { set({ focus: "desk", touched: true }); get().addGadget("market"); return; }
    if (id === "spotify") { get().setFocus("airpods"); return; } // the playlist lives in the AirPods panel, which connects them first
    const vw = innerWidth, vh = innerHeight, w = Math.min(760, vw - 24), h = Math.min(560, vh - 150), n = get().spatial.length;
    set({ focus: "desk", touched: true, spatial: [...get().spatial.filter((s) => s.id !== id), { id, w, h, x: (vw - w) / 2 + n * 28, y: Math.max(20, (vh - h) / 2 - 30 + n * 24), z: ++z, min: false }] });
  },
  closeSpatial: (id) => set({ spatial: get().spatial.filter((s) => s.id !== id) }),
  patchSpatial: (id, p) => set({ spatial: get().spatial.map((s) => (s.id === id ? { ...s, ...p } : s)) }),
  raise: (id) => set({ spatial: get().spatial.map((s) => (s.id === id ? { ...s, z: ++z, min: false } : s)) }),
}));

/** t("English", "中文") — both languages side by side, so neither can drift. */
export function useT() {
  const lang = usePrefs((s) => s.lang);
  return Object.assign((en: string, zh: string) => (lang === "zh" ? zh : en), { l: (x: L) => x[lang], lang, locale: lang === "zh" ? "zh-CN" : "en-US" });
}
export function useReduced() {
  const m = usePrefs((s) => s.motion);
  return m === "reduced" || (typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
}
export const reducedNow = () => usePrefs.getState().motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
