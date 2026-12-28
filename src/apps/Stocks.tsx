"use client";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { watchlist } from "@/config/site";
import { RANGES, money, short, signed, useMarket } from "@/lib/market";
import { usePrefs, useT } from "@/store/ui";
import { places } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Line, NoFeed, TradingView, company, tvHas, useStatusText } from "./market-ui";
import { Header, useSize } from "./ui";

export default function Stocks({ params, host }: AppProps) {
  const { symbol, select, quotes, status } = useMarket(), t = useT(), [ref, w] = useSize(), narrow = w < 640, [open, setOpen] = useState(!narrow || !!params?.symbol || host === "space");
  useEffect(() => { if (params?.symbol) { select(params.symbol); setOpen(true); } }, [params, select]);
  useEffect(() => { places.stocks = open ? { symbol } : undefined; }, [open, symbol]);
  return (
    <div className="app stocks split" ref={ref} data-narrow={narrow} data-open={open}>
      <aside className="side" inert={(narrow && open) || undefined}>
        <Header title={t("Stocks", "股市")} large sub={new Date().toLocaleDateString(t.locale, { month: "long", day: "numeric" })} />
        <div className="scroll"><ul className="wl">{watchlist.map((c) => { const q = quotes[c.symbol]; return (
          <li key={c.symbol}><button aria-current={c.symbol === symbol && !narrow} onClick={() => { select(c.symbol); setOpen(true); }}><span><b>{c.symbol.replace(".KS", "")}</b><small>{t(c.name, c.zh)}</small></span>{q ? <span className="wl-r"><b>{money(q.price, c.currency)}</b><em data-up={q.change >= 0}>{signed(q.pct)}%</em></span> : <span className="wl-r"><small>{c.exchange}</small></span>}</button></li>); })}</ul>
          <p className="fine">{status === "live" ? t("Prices may be delayed. Not investment advice.", "行情可能有延迟，不构成投资建议。") : status === "none" ? t("Charts come from TradingView and are delayed. Not investment advice.", "图表由 TradingView 提供，数据有延迟，不构成投资建议。") : t("Not investment advice.", "不构成投资建议。")}</p></div>
      </aside>
      <main className="detail" inert={(narrow && !open) || undefined}><Detail symbol={symbol} glass={host === "space"} back={narrow ? () => setOpen(false) : undefined} /></main>
    </div>
  );
}

function Detail({ symbol, glass, back }: { symbol: string; glass: boolean; back?: () => void }) {
  const m = useMarket(), c = company(symbol), q = m.quotes[symbol], t = useT(), st = useStatusText(symbol), dark = usePrefs((s) => s.theme === "dark"), key = `${symbol}:${m.range}`, ch = m.chart[key], { need } = m;
  useEffect(() => { if (m.charts) need(symbol, m.range); }, [symbol, m.range, m.charts, need]);
  const line = ch && ch !== "loading" && "points" in ch ? ch : null, base = m.range === "1D" ? q?.prev : line?.points[0]?.v, last = q?.price ?? line?.points.at(-1)?.v, chg = base && last ? last - base : (q?.change ?? 0), pct = base ? (chg / base) * 100 : (q?.pct ?? 0);
  const cell = (k: string, v?: string) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>, f = (v?: number) => (v === undefined ? undefined : money(v, c.currency));
  return (
    <>
      <Header left={back && <button className="nav-back" onClick={back}><ChevronLeft />{t("Watchlist", "自选股")}</button>} title="" />
      <div className="scroll st-d">
        <div className="st-h"><h2>{c.symbol.replace(".KS", "")}</h2><span>{t(c.name, c.zh)}</span></div>
        {q && <div className="st-px"><strong>{money(q.price, c.currency)}</strong><em data-up={chg >= 0}>{signed(chg, c.currency === "KRW" ? 0 : 2)} ({signed(pct)}%)</em><small>{c.exchange} · {c.currency}</small></div>}
        <p className="dot" data-on={st.open}>{st.text}{q && ` · ${t("as of", "截至")} ${new Date(q.at).toLocaleString(t.locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${q.source}${q.delayed ? ` (${t("delayed", "延迟")})` : ""}`}</p>
        {m.charts ? <>
          <div className="seg" role="tablist" aria-label={t("Time range", "时间范围")}>{RANGES.map((r) => <button key={r} role="tab" aria-selected={r === m.range} onClick={() => m.setRange(r)}>{r === "ALL" ? t("ALL", "全部") : r}</button>)}</div>
          <div className="st-c">{line ? <Line key={key} data={line} up={chg >= 0} base={m.range === "1D" ? base : undefined} currency={c.currency} label={`${c.name} ${m.range}: ${signed(pct)}%`} /> : ch === "loading" || !ch ? <div className="tv-wait" /> : <div className="empty"><b>{(ch as { error: string }).error === "busy" ? t("The data provider is busy", "数据源繁忙") : t("No chart for this range", "该时间范围暂无图表")}</b><span>{(ch as { error: string }).error === "busy" ? t("It will try again in a minute.", "一分钟后会自动重试。") : t("The current data plan does not include it.", "当前数据方案未包含。")}</span></div>}</div>
        </> : m.status === "none" && tvHas(symbol) ? <div className="st-tv"><TradingView symbol={symbol} dark={dark || glass} /></div>
          : m.status === "loading" ? <div className="st-c"><div className="tv-wait" /></div>
          : <NoFeed symbol={symbol} why={!tvHas(symbol) && m.status === "none" ? t("The free chart feed does not carry Korean listings.", "免费图表数据不包含韩国上市股票。") : undefined} />}
        {q && <dl className="stats">{[cell(t("Open", "开盘"), f(q.open)), cell(t("High", "最高"), f(q.high)), cell(t("Low", "最低"), f(q.low)), cell(t("Prev close", "昨收"), f(q.prev)), cell(t("Volume", "成交量"), q.volume ? short(q.volume) : undefined), cell(t("Market cap", "市值"), q.cap ? `${short(q.cap)} ${c.currency}` : undefined)]}</dl>}
        <section className="st-about"><h3>{t("About", "公司简介")}</h3><p>{t.l(c.about)}</p></section>
      </div>
    </>
  );
}
