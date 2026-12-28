"use client";
import { create } from "zustand";
import { useAudio } from "./audio";

/** What this site uses of Spotify's iFrame API. It reports playing or paused, never which song. */
export interface Controller { addListener: (e: string, f: (x: { data: { isPaused: boolean } }) => void) => void; pause: () => void; resume: () => void; destroy: () => void }
interface Api { createController: (el: HTMLElement, o: object, f: (c: Controller) => void) => void }

let api: Promise<Api> | null = null;
/** Spotify's own player. It is only fetched when someone opens it, and it never starts by itself. */
export const loadSpotify = () => (api ??= new Promise<Api>((ok, no) => {
  const s = document.createElement("script"), late = setTimeout(() => no(new Error("late")), 9000); s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true;
  (window as unknown as { onSpotifyIframeApiReady: (a: Api) => void }).onSpotifyIframeApiReady = (a) => { clearTimeout(late); ok(a); };
  s.onerror = () => { clearTimeout(late); no(new Error("blocked")); }; document.head.append(s);
}).catch((e) => { api = null; throw e; }));

/** The player a visitor last used, wherever it sits: the AirPods panel, the iPad or the iPhone. */
interface S { current: Controller | null; playing: boolean; report: (c: Controller, playing: boolean) => void; drop: (c: Controller) => void; toggle: () => void }
export const useSpotify = create<S>((set, get) => ({
  current: null, playing: false,
  report: (c, playing) => {
    const s = get(); if (!playing) { if (s.current === c && s.playing) set({ playing: false }); return; }
    // one thing plays at a time
    if (s.current && s.current !== c && s.playing) s.current.pause(); if (useAudio.getState().playing) useAudio.getState().pause();
    if (s.current !== c || !s.playing) set({ current: c, playing: true });
  },
  drop: (c) => { if (get().current === c) set({ current: null, playing: false }); },
  toggle: () => { const { current, playing } = get(); if (playing) current?.pause(); else current?.resume(); },
}));
useAudio.subscribe((s, p) => { if (s.playing && !p.playing && useSpotify.getState().playing) useSpotify.getState().current?.pause(); });
