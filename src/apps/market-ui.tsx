"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { watchlist } from "@/config/site";
import { marketState } from "@/lib/hours";
import { money, signed, useMarket, type Chart, type Range } from "@/lib/market";
import { useNow } from "@/lib/clock";
import { useT } from "@/store/ui";

export const company = (s: string) => watchlist.find((w) => w.symbol === s) ?? watchlist[0];
const tv = (s: string) => { const w = company(s); return `${w.exchange}:${s.replace(".KS", "")}`; };
/** TradingView's free embeds do not carry Korean listings. */
export const tvHas = (s: string) => company(s).exchange !== "KRX";
export const tvLink = (s: string) => `https://www.tradingview.com/symbols/${tv(s).replace(":", "-")}/`;

export function useStatusText(symbol: string) {
  const now = useNow(), t = useT(); if (!now) return { open: false, text: "", short: "" }; const x = company(symbol).exchange, s = marketState(x, now), kr = x === "KRX";
  return { open: s.open, short: s.open ? t("Open", "交易中") : s.label === "pre" ? (kr ? t("Opens 9:00 AM Seoul", "首尔 9:00 开盘") : t("Opens 9:30 AM ET", "纽约 9:30 开盘")) : t("Closed", "休市"),
    text: s.open ? t("Regular session open", "常规时段交易中") : s.label === "pre" ? (kr ? t("Regular session opens 9:00 AM in Seoul", "常规时段首尔时间 9:00 开盘") : t("Regular session opens 9:30 AM in New York", "常规时段纽约时间 9:30 开盘")) : t("Regular session closed", "常规时段休市") };
}

/** A line chart drawn from real points only. Hover or drag for the crosshair; drag with two fingers for a span. */
export const Line = memo(function Line({ data, base, up, currency, axis = true, interactive = true, height, label }: { data: Chart; base?: number; up: boolean; currency: string; axis?: boolean; interactive?: boolean; height?: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [h, setH] = useState(height ?? 0), [i, setI] = useState<number | null>(null), t = useT();
  useEffect(() => { const e = ref.current!, o = new ResizeObserver(() => { setW(e.clientWidth); setH(e.clientHeight); }); o.observe(e); return () => o.disconnect(); }, []);
  const p = data.points, R = axis ? 58 : 0, B = axis ? 24 : 0, W = Math.max(1, w - R), H = Math.max(1, h - B);
  const g = useMemo(() => {
    let lo = Infinity, hi = -Infinity; for (const q of p) { lo = Math.min(lo, q.v); hi = Math.max(hi, q.v); } if (base !== undefined) { lo = Math.min(lo, base); hi = Math.max(hi, base); }
    const pad = (hi - lo || hi * 0.01) * 0.1; lo -= pad; hi += pad; const x = (k: number) => (p.length < 2 ? W / 2 : (k / (p.length - 1)) * W), y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
    const step = nice((hi - lo) / 4), ticks: number[] = []; for (let v = Math.ceil(lo / step) * step; v < hi; v += step) ticks.push(v);
    return { x, y, ticks, d: p.map((q, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(q.v).toFixed(1)}`).join("") };
  }, [p, W, H, base]);
  const color = up ? "var(--up)" : "var(--down)", id = `g${up ? "u" : "d"}`, cur = i !== null ? p[i] : null;
  const when = (s: number, full = false) => new Date(s * 1000).toLocaleString(t.locale, data.intraday ? { month: full ? "short" : undefined, day: full ? "numeric" : undefined, hour: "numeric", minute: "2-digit" } : { month: "short", day: full ? "numeric" : undefined, year: "numeric", timeZone: "UTC" });
  const move = (cx: number) => { const r = ref.current!.getBoundingClientRect(); setI(Math.max(0, Math.min(p.length - 1, Math.round((((cx - r.left) / r.width) * w / W) * (p.length - 1))))); };
  return (
    <div className="line" ref={ref} role="img" aria-label={label} tabIndex={interactive ? 0 : -1} data-nodrag style={height ? { height } : undefined}
      onPointerMove={interactive ? (e) => (e.pointerType === "mouse" || e.buttons) && move(e.clientX) : undefined} onPointerDown={interactive ? (e) => move(e.clientX) : undefined} onPointerLeave={() => setI(null)} onPointerUp={(e) => e.pointerType !== "mouse" && setI(null)}
      onKeyDown={interactive ? (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setI(Math.max(0, Math.min(p.length - 1, (i ?? p.length - 1) + (e.key === "ArrowRight" ? 1 : -1)))); } } : undefined}>
      {w > 0 && <svg width={w} height={h} aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {axis && g.ticks.map((v) => <g key={v}><line x1="0" x2={W} y1={g.y(v)} y2={g.y(v)} className="ln-grid" /><text x={W + 8} y={g.y(v) + 4}>{money(v, v >= 1000 ? "KRW" : currency)}</text></g>)}
        {axis && p.length > 4 && [0.08, 0.38, 0.68].map((f) => { const k = Math.round(f * (p.length - 1)); return <text key={f} x={g.x(k)} y={h - 6}>{when(p[k].t)}</text>; })}
        <path d={`${g.d}L${g.x(p.length - 1)} ${H}L${g.x(0)} ${H}Z`} fill={`url(#${id})`} /><path d={g.d} fill="none" stroke={color} strokeWidth={axis ? 2 : 2.4} strokeLinejoin="round" strokeLinecap="round" />
        {base !== undefined && <line x1="0" x2={W} y1={g.y(base)} y2={g.y(base)} className="ln-base" />}
        {cur && <g><line x1={g.x(i!)} x2={g.x(i!)} y1="0" y2={H} className="ln-x" /><circle cx={g.x(i!)} cy={g.y(cur.v)} r="4.500" fill={color} stroke="var(--bg)" strokeWidth="2" /></g>}
      </svg>}
      {cur && <div className="ln-tip" style={{ left: Math.min(w - 74, Math.max(74, g.x(i!))) }}><b>{money(cur.v, currency)}</b> {when(cur.t, true)}</div>}
    </div>
  );
});
const nice = (x: number) => { const e = Math.pow(10, Math.floor(Math.log10(x || 1))), f = x / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; };

/** TradingView's own free embed: real, delayed prices without an API key. */
export const TradingView = memo(function TradingView({ symbol, dark, compact = false }: { symbol: string; dark: boolean; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), t = useT(), [state, setState] = useState<"loading" | "ok" | "bad">("loading");
  useEffect(() => {
    const e = document.createElement("div"); e.className = "tradingview-widget-container"; ref.current!.replaceChildren(e); setState("loading"); const box = document.createElement("div"); box.className = "tradingview-widget-container__widget"; box.style.height = "100%"; const s = document.createElement("script");
    s.src = "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js"; s.async = true;
    s.textContent = JSON.stringify({ symbols: [[company(symbol).name, `${tv(symbol)}|1D`]], chartOnly: false, width: "100%", height: "100%", autosize: true, locale: t.lang === "zh" ? "zh_CN" : "en", colorTheme: dark ? "dark" : "light", isTransparent: true, showVolume: false, showMA: false, hideDateRanges: compact, hideMarketStatus: false, hideSymbolLogo: true, scalePosition: compact ? "no" : "right", scaleMode: "Normal", fontFamily: "-apple-system, BlinkMacSystemFont, Inter, sans-serif", fontSize: compact ? "12" : "11", noTimeScale: compact, valuesTracking: "1", changeMode: "price-and-percent", chartType: "area", lineWidth: 2, lineType: 0, dateRanges: ["1d|5", "1w|30", "1m|60", "3m|1D", "12m|1D", "60m|1W", "all|1M"] });
    s.onerror = () => setState("bad"); e.append(box, s);
    const seen = new MutationObserver(() => { const f = e.querySelector("iframe"); if (f) { f.title = `${company(symbol).name} — TradingView`; f.addEventListener("load", () => setState("ok")); seen.disconnect(); } }); seen.observe(e, { childList: true, subtree: true }); const bail = setTimeout(() => setState((x) => (x === "loading" ? "bad" : x)), 12000);
    return () => { seen.disconnect(); clearTimeout(bail); if (e.querySelector("iframe")) { e.remove(); return; } e.hidden = true; document.body.append(e); s.onload = s.onerror = () => setTimeout(() => e.remove(), 3000); }; // TradingView's script looks for its own place when it lands, so a late one still gets to find it
  }, [symbol, dark, compact, t.lang]);
  return <div className="tv" data-state={state}><div className="tv-in" ref={ref} />{state === "bad" && <NoFeed symbol={symbol} compact={compact} />}{state === "loading" && <div className="tv-wait" aria-label={t("Loading", "加载中")} />}</div>;
});

/** What a screen says when there is no price to show: who, where, and whether that market is open. Never a made-up number. */
export function NoFeed({ symbol, compact, why }: { symbol: string; compact?: boolean; why?: string }) {
  const c = company(symbol), t = useT(), now = useNow(), s = now ? marketState(c.exchange, now) : null, st = useStatusText(symbol);
  return (
    <div className="nofeed" data-compact={compact || undefined}>
      <div><b>{t(c.name, c.zh)}</b><span>{c.symbol} · {c.exchange} · {c.currency}</span></div>
      <p className="nf-clock">{s?.clock}<small>{c.exchange === "KRX" ? t("Seoul", "首尔") : t("New York", "纽约")} · {st.text}</small></p>
      <p className="nf-why">{why ?? t("Prices are not available right now.", "暂时无法获取行情。")}</p>
      {!compact && <a className="btn" href={tvLink(symbol)} target="_blank" rel="noreferrer">{t("View on TradingView", "在 TradingView 查看")}</a>}
    </div>
  );
}

export function MiniQuote({ symbol }: { symbol: string }) {
  const q = useMarket((s) => s.quotes[symbol]), chart = useMarket((s) => s.chart[`${symbol}:1D`]), need = useMarket((s) => s.need), charts = useMarket((s) => s.charts), c = company(symbol), t = useT(), st = useStatusText(symbol);
  useEffect(() => { if (q) need(symbol, "1D"); }, [q, symbol, need, charts]);
  const ok = chart && chart !== "loading" && "points" in chart;
  return <span className="mini"><span className="w-top"><b>{c.symbol.replace(".KS", "")}</b><small>{t(c.name, c.zh)}</small></span>{q ? <><span className="mini-line">{ok && <Line data={chart} up={q.change >= 0} currency={c.currency} axis={false} interactive={false} base={q.prev} />}</span><span className="w-big">{money(q.price, c.currency)}</span><small data-up={q.change >= 0}>{signed(q.pct)}% · {st.short}</small></> : <><span className="mini-ex">{c.exchange}</span><small className="dot" data-on={st.open}>{st.short}</small></>}</span>;
}

/** The interface on the physical monitor. Large type, one company, one line. */
export function MonitorScreen() {
  const { symbol, quotes, status, chart, need, charts } = useMarket(), q = quotes[symbol], c = company(symbol), t = useT(), st = useStatusText(symbol), now = useNow(), ch = chart[`${symbol}:1D`];
  useEffect(() => { if (q) need(symbol, "1D"); }, [q, symbol, need, charts]);
  const line = ch && ch !== "loading" && "points" in ch ? ch : null, up = (q?.change ?? 0) >= 0;
  return (
    <div className="mon" data-theme="dark">
      <div className="mon-in" key={symbol}>
        <header><div><b>{c.symbol.replace(".KS", "")}</b><span>{t(c.name, c.zh)}</span></div><span className="dot" data-on={st.open}>{st.short}</span></header>
        {q ? <><div className="mon-px"><strong>{money(q.price, c.currency)}</strong><em data-up={up}>{signed(q.pct)}%</em><small>{c.currency}</small></div><div className="mon-line">{line && <Line data={line} up={up} currency={c.currency} axis={false} interactive={false} base={q.prev} />}</div><footer>{q.source}{q.delayed && ` · ${t("delayed", "延迟")}`}<span>{t("Updated", "更新于")} {new Date(q.at).toLocaleString(t.locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></footer></>
          : status === "none" && tvHas(symbol) ? <div className="mon-tv"><TradingView symbol={symbol} dark compact /></div>
          : <div className="mon-idle"><MonClock x={c.exchange} now={now} /><footer>{status === "loading" ? t("Connecting", "正在连接") : t("Prices unavailable", "暂无行情")}<span>{c.exchange} · {c.currency}</span></footer></div>}
      </div>
    </div>
  );
}
function MonClock({ x, now }: { x: "NASDAQ" | "NYSE" | "KRX"; now: Date | null }) {
  const t = useT(), s = now ? marketState(x, now) : null; if (!s) return null; const [h, m] = s.clock.split(":").map(Number), r = x === "KRX" ? [540, 930] : [570, 960], at = Math.min(1, Math.max(0, (h * 60 + m - r[0]) / (r[1] - r[0])));
  return <><strong className="mon-clock">{s.clock}</strong><small>{x === "KRX" ? t("Seoul", "首尔") : t("New York", "纽约")}</small><div className="mon-day" data-on={s.open}><i style={{ width: `${s.label === "closed" ? 0 : at * 100}%` }} /></div></>;
}
export type { Range };
