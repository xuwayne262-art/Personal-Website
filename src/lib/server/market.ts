import "server-only";
import { watchlist } from "@/config/site";
import { marketState } from "@/lib/hours";

/**
 * Server-side market data. Keys never reach the browser.
 *
 *   TWELVEDATA_API_KEY   quotes and charts
 *   FINNHUB_API_KEY      optional: US quotes and market capitalisation, so Twelve Data's credits go to charts
 *
 * With neither key the API says so, and the interface switches to TradingView's
 * free embeddable charts. Nothing here ever invents or estimates a price.
 */
export interface Quote { symbol: string; price: number; change: number; pct: number; open?: number; high?: number; low?: number; prev?: number; volume?: number; cap?: number; currency: string; at: number; source: string; delayed: boolean }
export type Range = "1D" | "1W" | "1M" | "3M" | "1Y" | "5Y" | "ALL";

const TD = process.env.TWELVEDATA_BASE_URL || "https://api.twelvedata.com", FH = process.env.FINNHUB_BASE_URL || "https://finnhub.io/api/v1";
const td = () => process.env.TWELVEDATA_API_KEY, fh = () => process.env.FINNHUB_API_KEY;
export const configured = () => !!(td() || fh());
export const chartsConfigured = () => !!td();

type Entry = { at: number; ttl: number; value: unknown }; const g = globalThis as { __mkt?: Map<string, Entry>; __mktP?: Map<string, Promise<unknown>> };
const cache = (g.__mkt ??= new Map()), flying = (g.__mktP ??= new Map());
/** Serves from memory while fresh; on failure keeps serving the last good answer, marked with its own time. */
async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key); if (hit && Date.now() - hit.at < hit.ttl) return hit.value as T;
  if (!flying.has(key)) flying.set(key, load().then((value) => { cache.set(key, { at: Date.now(), ttl, value }); return value; }).finally(() => flying.delete(key)));
  try { return (await flying.get(key)) as T; } catch (e) { if (hit) return hit.value as T; throw e; }
}
async function json(url: string, revalidate: number) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), next: { revalidate } }); if (!r.ok) throw new Error(`upstream ${r.status}`); return r.json();
}
const num = (x: unknown) => { const n = typeof x === "string" ? parseFloat(x) : (x as number); return Number.isFinite(n) ? n : undefined; };
/** 005930.KS -> 005930:KRX */
const tdSymbol = (s: string) => (s.endsWith(".KS") ? s.replace(".KS", ":KRX") : s);

export async function quotes(): Promise<{ quotes: Record<string, Quote>; missing: string[] }> {
  const out: Record<string, Quote> = {}, us = watchlist.filter((w) => w.currency === "USD"), kr = watchlist.filter((w) => w.currency === "KRW");
  if (fh()) await Promise.all(us.map(async (w) => {
    try {
      const open = marketState(w.exchange).open, q = await cached(`fh:${w.symbol}`, open ? 60e3 : 15 * 60e3, () => json(`${FH}/quote?symbol=${w.symbol}&token=${fh()}`, 60)) as Record<string, number>;
      if (!q.c || !q.t) return; const p = (await cached(`fhp:${w.symbol}`, 24 * 3600e3, () => json(`${FH}/stock/profile2?symbol=${w.symbol}&token=${fh()}`, 86400)).catch(() => null)) as { marketCapitalization?: number } | null;
      out[w.symbol] = { symbol: w.symbol, price: q.c, change: q.d, pct: q.dp, open: q.o, high: q.h, low: q.l, prev: q.pc, cap: p?.marketCapitalization ? p.marketCapitalization * 1e6 : undefined, currency: "USD", at: q.t * 1000, source: "Finnhub", delayed: false };
    } catch { /* reported as missing */ }
  }));
  const rest = [...us, ...kr].filter((w) => !out[w.symbol]);
  // one request per market: a plan without Korean data fails that request alone. 15 minutes keeps a free key inside its daily credits.
  if (td()) for (const group of [rest.filter((w) => w.currency === "USD"), rest.filter((w) => w.currency === "KRW")]) {
    if (!group.length) continue;
    try {
      const open = marketState(group[0].exchange).open, r = await cached(`td:${group.map((w) => w.symbol)}`, open ? 15 * 60e3 : 60 * 60e3, async () => { const j = await json(`${TD}/quote?symbol=${group.map((w) => tdSymbol(w.symbol)).join(",")}&apikey=${td()}`, 300); if (j.status === "error" && !Object.values(j).some((v) => typeof v === "object")) throw new Error(j.message); return j; }) as Record<string, Record<string, unknown>>;
      for (const w of group) {
        const q = (group.length === 1 ? r : r[tdSymbol(w.symbol)]) as Record<string, unknown> | undefined, price = num(q?.close), prev = num(q?.previous_close); if (!q || q.status === "error" || price === undefined) continue;
        out[w.symbol] = { symbol: w.symbol, price, change: num(q.change) ?? (prev ? price - prev : 0), pct: num(q.percent_change) ?? (prev ? (price / prev - 1) * 100 : 0), open: num(q.open), high: num(q.high), low: num(q.low), prev, volume: num(q.volume), currency: w.currency, at: (num(q.last_quote_at) ?? num(q.timestamp) ?? 0) * 1000, source: "Twelve Data", delayed: true };
      }
    } catch { /* reported as missing */ }
  }
  return { quotes: out, missing: watchlist.filter((w) => !out[w.symbol]).map((w) => w.symbol) };
}

const PLAN: Record<Range, { interval: string; size: number; ttl: number }> = {
  "1D": { interval: "5min", size: 78, ttl: 10 * 60e3 }, "1W": { interval: "30min", size: 65, ttl: 30 * 60e3 }, "1M": { interval: "1day", size: 23, ttl: 6 * 3600e3 }, "3M": { interval: "1day", size: 64, ttl: 6 * 3600e3 },
  "1Y": { interval: "1day", size: 253, ttl: 12 * 3600e3 }, "5Y": { interval: "1week", size: 261, ttl: 24 * 3600e3 }, ALL: { interval: "1month", size: 5000, ttl: 24 * 3600e3 },
};
export async function chart(symbol: string, range: Range) {
  const p = PLAN[range];
  return cached(`c:${symbol}:${range}`, p.ttl, async () => {
    const j = await json(`${TD}/time_series?symbol=${tdSymbol(symbol)}&interval=${p.interval}&outputsize=${p.size}&timezone=UTC&order=ASC&apikey=${td()}`, Math.round(p.ttl / 1000));
    if (j.status === "error" || !Array.isArray(j.values)) throw new Error(j.message || "no data");
    let points = (j.values as { datetime: string; close: string }[]).map((v) => ({ t: Math.floor(Date.parse(v.datetime.length > 10 ? v.datetime.replace(" ", "T") + "Z" : v.datetime + "T00:00:00Z") / 1000), v: parseFloat(v.close) })).filter((x) => Number.isFinite(x.t) && Number.isFinite(x.v)).sort((a, b) => a.t - b.t);
    if (range === "1D" && points.length) { const last = points[points.length - 1].t; points = points.filter((x) => x.t > last - 9 * 3600); }
    if (!points.length) throw new Error("no data"); return { points, intraday: p.interval.endsWith("min"), source: "Twelve Data" };
  });
}
