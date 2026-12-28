"use client";
import { create } from "zustand";
import { watchlist } from "@/config/site";
import type { Quote, Range } from "./server/market";
export type { Quote, Range };
export const RANGES: Range[] = ["1D", "1W", "1M", "3M", "1Y", "5Y", "ALL"];
export interface Chart { points: { t: number; v: number }[]; intraday: boolean }
type C = Chart | { error: string } | "loading";

/** One feed for the whole site: the Stocks app, the widget and the monitor on the desk all read this. */
interface M { symbol: string; range: Range; status: "loading" | "live" | "none" | "error"; charts: boolean; quotes: Record<string, Quote>; missing: string[]; chart: Record<string, C>; at: number; hold: number; select: (s: string) => void; setRange: (r: Range) => void; refresh: () => Promise<void>; need: (s: string, r: Range) => void }
export const useMarket = create<M>((set, get) => ({
  symbol: "NVDA", range: "1D", status: "loading", charts: false, quotes: {}, missing: [], chart: {}, at: 0, hold: 0,
  select: (symbol) => set({ symbol, hold: Date.now() }), setRange: (range) => set({ range }),
  refresh: async () => {
    try { const r = await fetch("/api/market/quotes", { signal: AbortSignal.timeout(12000) }); const j = await r.json(); set({ status: j.configured ? (Object.keys(j.quotes).length ? "live" : "error") : "none", charts: !!j.charts, quotes: j.quotes, missing: j.missing, at: Date.now() }); }
    catch { set({ status: Object.keys(get().quotes).length ? "live" : "error" }); }
  },
  need: (s, r) => {
    const k = `${s}:${r}`, have = get().chart[k]; if (have === "loading" || (have && "points" in have) || !get().charts) return; set({ chart: { ...get().chart, [k]: "loading" } });
    fetch(`/api/market/chart?symbol=${encodeURIComponent(s)}&range=${r}`).then(async (x) => { const j = await x.json(); set({ chart: { ...get().chart, [k]: x.ok ? j : { error: j.error } } }); if (x.status === 429) setTimeout(() => { const c = { ...get().chart }; delete c[k]; set({ chart: c }); }, 61000); }).catch(() => set({ chart: { ...get().chart, [k]: { error: "offline" } } }));
  },
}));
/** Starts the clock once: refresh each minute, and move the monitor on now and then unless someone is choosing or not looking. */
let started = false;
export function startMarket(busy: () => boolean) {
  if (started) return; started = true; useMarket.getState().refresh();
  setInterval(() => { if (!document.hidden && useMarket.getState().status !== "none") useMarket.getState().refresh(); }, 60000);
  setInterval(() => {
    const m = useMarket.getState(); if (document.hidden || busy() || Date.now() - m.hold < 30000) return;
    const list = watchlist.filter((w) => w.rotate && (m.status === "live" ? m.quotes[w.symbol] : m.status === "none" ? w.exchange !== "KRX" : true)); if (list.length) useMarket.setState({ symbol: list[(list.findIndex((w) => w.symbol === m.symbol) + 1) % list.length].symbol });
  }, 45000);
}
export const money = (v: number, c: string) => new Intl.NumberFormat("en-US", { minimumFractionDigits: c === "KRW" ? 0 : 2, maximumFractionDigits: c === "KRW" ? 0 : 2 }).format(v);
export const signed = (v: number, d = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
export const short = (v: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
