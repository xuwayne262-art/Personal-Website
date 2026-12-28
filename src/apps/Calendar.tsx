"use client";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { week, type Ev } from "@/content/week";
import { osStores } from "@/store/os";
import { useT, useUI } from "@/store/ui";
import type { AppProps } from "@/os/registry";
import { Header, useSize } from "./ui";

export default function Calendar({ host }: AppProps) {
  const t = useT(), [ref, w] = useSize(), narrow = w < 640, today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []), [off, setOff] = useState(0), [day, setDay] = useState((today.getDay() + 6) % 7), [sel, setSel] = useState<Ev | null>(null), sc = useRef<HTMLDivElement>(null);
  const mon = new Date(today); mon.setDate(today.getDate() - ((today.getDay() + 6) % 7) + off * 7); const dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
  useEffect(() => { sc.current?.scrollTo({ top: 52 * 0.6 }); }, []);
  const cols = narrow ? [day] : [0, 1, 2, 3, 4, 5, 6], a = 8, b = 22, H = 52, hour = (h: number) => new Date(2020, 0, 1, Math.floor(h), Math.round((h % 1) * 60)).toLocaleTimeString(t.locale, { hour: "numeric", minute: h % 1 ? "2-digit" : undefined });
  return (
    <div className="app cal" ref={ref} data-narrow={narrow}>
      <Header title={mon.toLocaleDateString(t.locale, { month: "long", year: "numeric" })} right={<><button className="txt" onClick={() => { setOff(0); setDay((today.getDay() + 6) % 7); }}>{t("Today", "今天")}</button><button aria-label={t("Previous week", "上一周")} onClick={() => setOff(off - 1)}><ChevronLeft /></button><button aria-label={t("Next week", "下一周")} onClick={() => setOff(off + 1)}><ChevronRight /></button></>} />
      <div className="cal-days">{dates.map((d, i) => { const now = +d === +today; return <button key={i} aria-pressed={narrow ? i === day : undefined} disabled={!narrow} data-now={now} onClick={() => setDay(i)}><small>{d.toLocaleDateString(t.locale, { weekday: narrow ? "narrow" : "short" })}</small><b>{d.getDate()}</b></button>; })}</div>
      <p className="cal-note">{t("An illustrative week, not my live schedule.", "这是示意性的一周，并非我的实时日程。")}</p>
      <div className="scroll" ref={sc}><div className="cal-grid" style={{ height: (b - a) * H + 12 }}>
        {Array.from({ length: b - a }, (_, i) => <div key={i} className="cal-h" style={{ top: i * H + 8 }}><span>{hour(a + i)}</span></div>)}
        <div className="cal-cols">{cols.map((c) => <div key={c}>{week.filter((e) => e.day.includes(c)).map((e) => <button key={e.id} className="ev" style={{ top: (e.from - a) * H + 8, height: (e.to - e.from) * H - 2, ["--c" as string]: e.color }} aria-pressed={sel?.id === e.id} onClick={() => setSel(e)}><b>{t.l(e.name)}</b><small>{hour(e.from)}</small></button>)}</div>)}</div>
      </div></div>
      {sel && <div className="cal-pop glass" role="dialog" aria-label={t.l(sel.name)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setSel(null); } }}><i style={{ background: sel.color }} /><div><b>{t.l(sel.name)}</b><small>{hour(sel.from)} – {hour(sel.to)}</small><p>{t.l(sel.about)}</p>{sel.app && <button className="btn" onClick={() => { if (host === "space") useUI.getState().setFocus("ipad"); osStores[host === "iphone" ? "iphone" : "ipad"].getState().open(sel.app!.id, sel.app!.params); }}>{t.l(sel.app.label)}</button>}</div><button autoFocus aria-label={t("Close", "关闭")} onClick={() => setSel(null)}><X /></button></div>}
    </div>
  );
}
