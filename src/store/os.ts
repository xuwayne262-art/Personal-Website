"use client";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import { useUI, type AppId } from "./ui";

export interface Rect { x: number; y: number; w: number; h: number }
export interface Win { id: AppId; shown: boolean; mode: "full" | "float"; rect: Rect | null; z: number; params?: Record<string, string>; at: number; via: Via }
/** How a window comes and goes: out of its icon, from one side when one app hands over to another, or quietly. */
export type Via = "icon" | "left" | "right" | "away";
export type Overlay = null | "control" | "notifications" | "spotlight" | "switcher";
export interface OS {
  kind: "ipad" | "iphone"; wins: Partial<Record<AppId, Win>>; overlay: Overlay;
  /** The app that sent the visitor to the one in front, for the small link beside the clock. */
  back: { from: AppId; to: AppId } | null; goBack: () => void;
  /** Slide to a neighbouring app; `side` is where that app comes from. */
  swap: (id: AppId, side: "left" | "right") => void;
  open: (id: AppId, params?: Record<string, string>) => void;
  home: () => void; hide: (id: AppId) => void; close: (id: AppId) => void; raise: (id: AppId) => void;
  setMode: (id: AppId, mode: Win["mode"], rect?: Rect) => void; setOverlay: (o: Overlay) => void;
}
let z = 1;
const make = (kind: OS["kind"]) => create<OS>((set, get) => ({
  kind, wins: {}, overlay: null, back: null,
  open: (id, params) => {
    const S = get(), w = S.wins[id], f = fullApp(S), wins = { ...S.wins }, cards = S.overlay === "switcher";
    // one full-screen app opening another slides across; everything else grows out of its icon
    const slide = !cards && !!f && f !== id && w?.mode !== "float";
    if (slide) wins[f] = { ...wins[f]!, shown: false, via: "left" };
    if (cards) for (const x of Object.values(wins)) if (x!.id !== id && x!.mode === "full") wins[x!.id] = { ...x!, shown: false, via: "away" };
    wins[id] = { id, mode: "full", rect: null, ...w, shown: true, via: slide ? "right" : "icon", z: ++z, params: params ? { ...params, _k: String(z) } : w?.params, at: Date.now() };
    set({ overlay: null, wins, back: slide && !S.overlay ? { from: f, to: id } : f === id ? S.back : null });
  },
  swap: (id, side) => {
    const { wins } = get(), f = fullApp(get()); if (!wins[id]) return;
    set({ overlay: null, back: null, wins: { ...wins, ...(f ? { [f]: { ...wins[f]!, shown: false, via: side === "left" ? "right" as const : "left" as const } } : {}), [id]: { ...wins[id]!, shown: true, via: side, z: ++z } } });
  },
  goBack: () => { const b = get().back; if (b && get().wins[b.from]) get().swap(b.from, "left"); },
  home: () => { const via = get().overlay === "switcher" ? "away" : "icon"; set({ overlay: null, back: null, wins: map(get().wins, (w) => (w.shown || via === "away" ? { ...w, shown: false, via } : w)) }); },
  hide: (id) => { patch(set, get, id, { shown: false, via: "icon" }); set({ back: null }); },
  close: (id) => { const n = { ...get().wins }; delete n[id]; const b = get().back; set({ wins: n, back: b && (b.from === id || b.to === id) ? null : b }); },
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
/** The full-screen app on show, whatever floats above it. */
export const fullApp = (s: Pick<OS, "wins">): AppId | null => Object.values(s.wins).filter((w) => w!.shown && w!.mode === "full").sort((a, b) => b!.z - a!.z)[0]?.id ?? null;
/** Oldest first: the order the gesture bar and the app switcher move through. */
export const recents = (s: Pick<OS, "wins">) => Object.values(s.wins).filter(Boolean).map((w) => w!).sort((a, b) => a.at - b.at);

/** Where the visitor is inside an app (the note, the photo, the company), so the other device can pick it up there. */
export const places: Partial<Record<AppId, Record<string, string>>> = {};
/** Put one device down and pick up the other, with the same app open at the same place. */
export function handOff(from: OS["kind"]) {
  const to = from === "ipad" ? "iphone" : "ipad", id = frontApp(osStores[from].getState()), S = osStores[to].getState();
  if (S.overlay) S.setOverlay(null); if (id) S.open(id, places[id]); useUI.getState().setFocus(to);
}
