"use client";
import { usePrefs } from "@/store/ui";
let ctx: AudioContext | null = null;
/** Interface sounds, synthesised on the spot. Off until switched on in Settings. */
export function feedback(kind: "tap" | "open" | "connect" = "tap") {
  if (!usePrefs.getState().sounds) return;
  try {
    ctx ??= new AudioContext(); const now = ctx.currentTime, notes = kind === "connect" ? [660, 990] : kind === "open" ? [420] : [1500];
    notes.forEach((f, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(), at = now + i * 0.11; o.type = "sine"; o.frequency.setValueAtTime(f, at); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === "tap" ? 0.025 : 0.05, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + (kind === "tap" ? 0.045 : 0.34)); o.connect(g).connect(ctx!.destination); o.start(at); o.stop(at + 0.4); });
  } catch { /* audio unavailable */ }
}
