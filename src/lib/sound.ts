"use client";
import { usePrefs } from "@/store/ui";
let ctx: AudioContext | null = null;
/** Interface sounds, synthesised on the spot. Off until switched on in Settings. */
export function feedback(kind: "tap" | "open" | "connect" = "tap") {
  if (!usePrefs.getState().sounds) return;
  try {
    ctx ??= new AudioContext(); if (ctx.state !== "running") void ctx.resume(); const now = ctx.currentTime, notes = kind === "connect" ? [660, 990] : kind === "open" ? [420] : [1500];
    notes.forEach((f, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(), at = now + i * 0.11; o.type = "sine"; o.frequency.setValueAtTime(f, at); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === "tap" ? 0.025 : 0.05, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + (kind === "tap" ? 0.045 : 0.34)); o.connect(g).connect(ctx!.destination); o.start(at); o.stop(at + 0.4); });
  } catch { /* audio unavailable */ }
}

let roar: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
/** Engine rumble, 0 to 1. Silent unless sound effects are switched on. */
export function rumble(level: number) {
  if (level <= 0.001 || !usePrefs.getState().sounds) { if (roar) { roar.src.stop(); roar = null; } return; }
  try {
    ctx ??= new AudioContext(); if (ctx.state !== "running") void ctx.resume();
    if (!roar) {
      const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = v * 3.2; }
      const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain(); src.buffer = b; src.loop = true; low.type = "lowpass"; low.frequency.value = 260; gain.gain.value = 0; src.connect(low).connect(gain).connect(ctx.destination); src.start(); roar = { gain, src };
    }
    roar.gain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.09);
  } catch { /* audio unavailable */ }
}
