"use client";
import { create } from "zustand";
import { usePrefs } from "@/store/ui";
import type { L } from "@/config/site";
import { asset } from "@/lib/asset";

/** Original audio made for this site (tools/audio/compose.py). Nothing loads or plays until a visitor presses play. */
export interface Track { id: string; src: string; title: L; by: L; art: string }
export const tracks: Track[] = [
  { id: "first-light", src: asset("/audio/first-light.m4a"), title: { en: "First Light", zh: "晨光" }, by: { en: "Original piece for this site", zh: "本站原创音乐" }, art: "radial-gradient(circle at 30% 25%, #f7e3c4, #c98f6b 45%, #3b2b3d)" },
  { id: "low-tide", src: asset("/audio/low-tide.m4a"), title: { en: "Low Tide", zh: "退潮" }, by: { en: "Original piece for this site", zh: "本站原创音乐" }, art: "radial-gradient(circle at 70% 25%, #cfe6ea, #4e8799 48%, #14283a)" },
  { id: "ambient", src: asset("/audio/shoreline.m4a"), title: { en: "Shoreline", zh: "海岸" }, by: { en: "Ambient noise", zh: "环境音" }, art: "linear-gradient(160deg,#dfe3e6,#8d99a3 55%,#444c55)" },
];
let el: HTMLAudioElement | null = null;
interface A { playing: boolean; track: Track; time: number; length: number; error: boolean; toggle: () => void; play: (t?: Track) => void; pause: () => void; next: (d?: 1 | -1) => void; seek: (x: number) => void }
export const useAudio = create<A>((set, get) => {
  const node = () => {
    if (el) return el; el = new Audio(); el.preload = "none"; el.volume = usePrefs.getState().volume;
    el.addEventListener("timeupdate", () => set({ time: el!.currentTime })); el.addEventListener("durationchange", () => set({ length: Number.isFinite(el!.duration) ? el!.duration : 0 }));
    el.addEventListener("play", () => set({ playing: true, error: false })); el.addEventListener("pause", () => set({ playing: false })); el.addEventListener("error", () => set({ playing: false, error: true }));
    el.addEventListener("ended", () => { if (get().track.id === "ambient") { el!.currentTime = 0; el!.play(); } else get().next(1); });
    usePrefs.subscribe((s) => { if (el) el.volume = s.volume; });
    return el;
  };
  return {
    playing: false, track: tracks[0], time: 0, length: 0, error: false,
    play: (t) => { const n = node(), tr = t ?? get().track; if (!n.src.endsWith(tr.src)) { n.src = tr.src; set({ track: tr, time: 0 }); } n.loop = tr.id === "ambient"; n.play().catch(() => set({ playing: false })); },
    pause: () => el?.pause(), toggle: () => (get().playing ? get().pause() : get().play()),
    next: (d = 1) => { const m = tracks.filter((x) => x.id !== "ambient"), i = m.findIndex((x) => x.id === get().track.id); get().play(m[(i + d + m.length) % m.length] ?? m[0]); },
    seek: (x) => { if (el && el.duration) { el.currentTime = x * el.duration; set({ time: el.currentTime }); } },
  };
});
