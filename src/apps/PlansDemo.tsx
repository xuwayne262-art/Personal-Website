"use client";
import { Check, ChevronLeft, Plus, Search, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { site } from "@/config/site";
import { useT } from "@/store/ui";
import { useSize } from "./ui";
import { asset } from "@/lib/asset";

/** A small working copy of UCSDPlans, on a slice of its own published data (public/data/courses.json). */
type Sec = [string, string, [string, number, number][], number, number];
interface Course { k: string; t: string; u: string; d: string; p: string | null; g: number; n: number; m: number[] | null; h: [string, number][]; i: [string, number, number][]; s: Sec[] }
interface Data { meta: { term: string; read: string; years: string; gradeRecords: number; catalog: number; subjects: Record<string, string> }; courses: Course[] }
let memo: Promise<Data> | null = null;
const DAYS = ["M", "Tu", "W", "Th", "F"], COLORS = ["#182B49", "#00786b", "#8a4b12", "#6a3d8a", "#a32f3d", "#2d6a9f"];
const letter = (g: number) => (g >= 3.85 ? "A" : g >= 3.5 ? "A−" : g >= 3.15 ? "B+" : g >= 2.85 ? "B" : g >= 2.5 ? "B−" : g >= 2.15 ? "C+" : g >= 1.85 ? "C" : g >= 1.5 ? "C−" : "D");
const tone = (g: number) => (g >= 3.85 ? ["#d5efdf", "#0b5a32"] : g >= 3.5 ? ["#e0f3e2", "#1d6b32"] : g >= 3.15 ? ["#fdf0c4", "#7a5200"] : g >= 2.5 ? ["#ffe8cf", "#9a3a0a"] : ["#fbdcd9", "#972018"]);
const time = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")}${m < 720 ? "a" : "p"}`;
const days = (s: string) => DAYS.filter((d) => (d === "M" ? s.includes("M") : d === "W" ? s.includes("W") : d === "F" ? s.includes("F") : d === "Tu" ? s.includes("Tu") : s.includes("Th")));
const clash = (a: Sec, b: Sec) => a[2].some(([d1, s1, e1]) => b[2].some(([d2, s2, e2]) => s1 < e2 && s2 < e1 && days(d1).some((d) => days(d2).includes(d))));
const when = (s: Sec) => s[2].map(([d, a, b]) => `${d} ${time(a)}–${time(b)}`).join(", ");
const Badge = ({ g, big }: { g: number; big?: boolean }) => <span className="pd-badge" data-big={big} style={{ background: tone(g)[0], color: tone(g)[1] }}>{letter(g)}</span>;

export function PlansDemo() {
  const t = useT(), [ref, w] = useSize(), narrow = w < 760, [data, setData] = useState<Data | null>(null), [bad, setBad] = useState(false), [q, setQ] = useState(""), [sub, setSub] = useState("ECON"), [open, setOpen] = useState<string | null>(null), [sort, setSort] = useState<"code" | "grade">("code");
  const [plan, setPlan] = useState<{ k: string; s: string }[]>([]), [pane, setPane] = useState<"find" | "week">("find"), [pref, setPref] = useState<"late" | "days">("late"), [said, setSaid] = useState("");
  useEffect(() => { (memo ??= fetch("/data/courses.json").then((r) => r.json())).then((d: Data) => ({ ...d, courses: d.courses.map((c) => ({ ...c, t: c.t.replace(/\s*\(\d+\)\s*Tags:.*$/i, "") })) })).then(setData).catch(() => { memo = null; setBad(true); }); }, []);
  const by = useMemo(() => new Map(data?.courses.map((c) => [c.k, c])), [data]);
  const list = useMemo(() => {
    if (!data) return []; const s = q.trim().toLowerCase().replace(/\s+/g, " "), tight = s.replace(/\s/g, "");
    const l = data.courses.filter((c) => (s ? c.k.toLowerCase().replace(" ", "").startsWith(tight) || c.t.toLowerCase().includes(s) || c.i.some((p) => p[0].toLowerCase().includes(s)) || c.s.some((x) => x[1].toLowerCase().includes(s)) : c.k.startsWith(sub + " ")));
    return sort === "grade" ? [...l].sort((a, b) => b.g - a.g) : l;
  }, [data, q, sub, sort]);
  const picked = plan.map((p, i) => ({ c: by.get(p.k)!, s: by.get(p.k)!.s.find((x) => x[0] === p.s)!, color: COLORS[i % 6] })), units = picked.reduce((a, x) => a + (parseFloat(x.c.u) || 0), 0);
  const bad2 = new Set(picked.flatMap((a, i) => picked.flatMap((b, j) => (j > i && clash(a.s, b.s) ? [a.c.k, b.c.k] : []))));
  const toggle = (c: Course, s = c.s.find((x) => !picked.some((p) => clash(p.s, x))) ?? c.s[0]) => { setSaid(""); setPlan((p) => (p.some((x) => x.k === c.k && x.s === s[0]) ? p.filter((x) => x.k !== c.k) : p.length >= 6 && !p.some((x) => x.k === c.k) ? p : [...p.filter((x) => x.k !== c.k), { k: c.k, s: s[0] }])); };
  /** Every combination of sections, scored: no clashes first, then the chosen preference. At most 6^6. */
  const arrange = () => {
    let best: { s: Sec[]; v: number } | null = null; const cs = picked.map((p) => p.c);
    const walk = (i: number, got: Sec[]) => { if (i === cs.length) { const m = got.flatMap((x) => x[2]), used = new Set(m.flatMap((x) => days(x[0]))).size, first = Math.min(...m.map((x) => x[1])), v = pref === "late" ? -first + used * 5 : used * 600 - first / 10; if (!best || v < best.v) best = { s: got, v }; return; } for (const s of cs[i].s) if (!got.some((g) => clash(g, s))) walk(i + 1, [...got, s]); };
    walk(0, []); if (!best) { setSaid(t("No combination of these lectures avoids a clash. Try swapping one course.", "这些课程无法排出不冲突的组合，请换一门试试。")); return; }
    const b = best as { s: Sec[] }; setPlan(cs.map((c, i) => ({ k: c.k, s: b.s[i][0] }))); setSaid(t("Arranged with no clashes.", "已排出无冲突的课表。"));
  };
  if (bad) return <div className="empty pd"><b>{t("The course data did not load.", "课程数据加载失败。")}</b></div>;
  const c = open ? by.get(open) : null;
  const find = c ? <Detail c={c} back={() => setOpen(null)} toggle={toggle} plan={plan} /> : (
    <div className="pd-find">
      <label className="pd-search"><Search /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ECON 100A, organic chemistry…", "ECON 100A、organic chemistry…")} aria-label={t("Search courses", "搜索课程")} />{q && <button aria-label={t("Clear", "清除")} onClick={() => setQ("")}><X /></button>}</label>
      {!q && <div className="pd-subs">{data && Object.entries(data.meta.subjects).map(([s, name]) => <button key={s} title={name} aria-pressed={s === sub} onClick={() => setSub(s)}>{s}</button>)}</div>}
      <div className="pd-meta"><span>{list.length} {t("courses", "门课程")}</span><button onClick={() => setSort(sort === "code" ? "grade" : "code")}>{sort === "code" ? t("Sort: course number", "排序：课程编号") : t("Sort: best grades", "排序：平均成绩")}</button></div>
      <ul>{list.map((x) => { const on = plan.some((p) => p.k === x.k); return <li key={x.k}><button className="pd-row" onClick={() => setOpen(x.k)}><Badge g={x.g} /><span><b>{x.k}</b><span>{x.t}</span><small>{x.g.toFixed(2)} GPA · {x.n} {t("terms", "个学期")} · {when(x.s[0])}</small></span></button><button className="pd-add" data-on={on} aria-label={`${on ? t("Remove", "移除") : t("Add", "添加")} ${x.k}`} onClick={() => toggle(x)}>{on ? <Check /> : <Plus />}</button></li>; })}</ul>
      {data && !list.length && <p className="pd-none">{t("Nothing matches. The demo carries 15 subjects; the real site has all of them.", "没有匹配结果。演示仅包含 15 个学科，完整数据请访问网站。")}</p>}
    </div>);
  const week = (
    <div className="pd-week">
      <div className="pd-wh"><b>{data?.meta.term}</b><span>{units} {t("units", "学分")}{bad2.size > 0 && <em> · {t("time clash", "时间冲突")}</em>}</span></div>
      <Week picked={picked} bad={bad2} onPick={(k) => { setOpen(k); setPane("find"); }} />
      {picked.length === 0 ? <p className="pd-none">{t("Add a few courses to see your week.", "添加几门课程，即可查看一周课表。")}</p> : <div className="pd-opt"><div className="seg"><button aria-selected={pref === "late"} onClick={() => setPref("late")}>{t("Later starts", "晚点开始")}</button><button aria-selected={pref === "days"} onClick={() => setPref("days")}>{t("Fewer days", "天数更少")}</button></div><button className="pd-go" onClick={arrange}><Sparkles />{t("Arrange my week", "自动排课")}</button></div>}
      <p className="pd-said" role="status">{said}</p>
    </div>);
  return (
    <div className="pd" ref={ref} data-narrow={narrow}>
      <header>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/ucsdplans.png")} alt="" width={26} height={26} /><b>UCSDPlans</b><span>{t("Demo", "演示")}</span><a href={site.links.ucsdplans} target="_blank" rel="noreferrer">{t("Open the real site", "打开网站")}</a></header>
      {narrow && <div className="seg pd-panes"><button aria-selected={pane === "find"} onClick={() => setPane("find")}>{t("Courses", "课程")}</button><button aria-selected={pane === "week"} onClick={() => setPane("week")}>{t("My week", "我的课表")} {plan.length > 0 && `(${plan.length})`}</button></div>}
      <div className="pd-cols">{(!narrow || pane === "find") && find}{(!narrow || pane === "week") && week}</div>
      <footer>{t(`Real UCSDPlans data: ${data?.meta.term ?? ""} lectures as listed on ${data?.meta.read ?? ""}, grades ${data?.meta.years ?? ""} from the UCSD Associated Students archive. A slice for demonstration; past averages do not predict a grade.`, `数据来自 UCSDPlans：${data?.meta.term ?? ""} 讲座信息（${data?.meta.read ?? ""} 读取），成绩数据为 ${data?.meta.years ?? ""} 年 UCSD 学生会公开档案。仅作演示；历史平均分不代表未来成绩。`)}</footer>
    </div>
  );
}

function Detail({ c, back, toggle, plan }: { c: Course; back: () => void; toggle: (c: Course, s?: Sec) => void; plan: { k: string; s: string }[] }) {
  const t = useT(), m = c.m ?? [], top = Math.max(...m, 1), lo = Math.min(...c.h.map((x) => x[1])) - 0.15, hi = Math.max(...c.h.map((x) => x[1])) + 0.15;
  return (
    <div className="pd-detail">
      <button className="nav-back" onClick={back}><ChevronLeft />{t("Courses", "课程")}</button>
      <div className="pd-dh"><Badge g={c.g} big /><div><b>{c.k}</b> {c.u && <span>{c.u} {t("units", "学分")}</span>}<h2>{c.t}</h2></div></div>
      <p>{t("Historical average", "历史平均")} <b>{c.g.toFixed(2)} GPA</b>, {c.n} {t("graded terms", "个计分学期")}</p>{c.d && <p className="pd-desc">{c.d}{c.d.length >= 420 && "…"}</p>}{c.p && <p className="pd-pre"><b>{t("Prerequisites", "先修要求")}</b> {c.p}</p>}
      {c.m && <><h3>{t("Grade distribution", "成绩分布")}</h3><div className="pd-dist" role="img" aria-label={["A", "B", "C", "D", "F"].map((l, i) => `${l} ${m[i]}%`).join(", ")}>{["A", "B", "C", "D", "F"].map((l, i) => <div key={l}><span>{Math.round(m[i])}%</span><i style={{ height: Math.round((m[i] / top) * 80) }} /><b>{l}</b></div>)}</div></>}
      {c.h.length > 2 && <><h3>{t("Average by term", "各学期平均")}</h3><svg className="pd-trend" viewBox="0 0 300 70" role="img" aria-label={c.h.map((x) => `${x[0]} ${x[1]}`).join(", ")}><path d={c.h.map((x, i) => `${i ? "L" : "M"}${10 + (i / (c.h.length - 1)) * 280} ${52 - ((x[1] - lo) / (hi - lo)) * 42}`).join("")} />{c.h.map((x, i) => <circle key={i} cx={10 + (i / (c.h.length - 1)) * 280} cy={52 - ((x[1] - lo) / (hi - lo)) * 42} r="2.500" />)}<text x="10" y="67">{c.h[0][0]}</text><text x="290" y="67" textAnchor="end">{c.h.at(-1)![0]}</text></svg></>}
      <h3>{t("Winter 2027 lectures", "2027 冬季讲座")}</h3><ul className="pd-secs">{c.s.map((s) => { const on = plan.some((p) => p.k === c.k && p.s === s[0]); return <li key={s[0]}><button aria-pressed={on} onClick={() => toggle(c, s)}><span><b>{when(s)}</b><small>{s[1] || t("Instructor not listed", "教师未公布")} · {s[3]}/{s[4]} {t("enrolled", "已选")}</small></span>{on ? <Check /> : <Plus />}</button></li>; })}</ul>
      <h3>{t("Who has taught it", "历任教师")}</h3><ul className="pd-profs">{c.i.map((p) => <li key={p[0]}><Badge g={p[1]} /><span>{p[0]}</span><small>{p[1].toFixed(2)} · {p[2]} {p[2] === 1 ? t("term", "个学期") : t("terms", "个学期")}</small></li>)}</ul>
    </div>
  );
}

function Week({ picked, bad, onPick }: { picked: { c: Course; s: Sec; color: string }[]; bad: Set<string>; onPick: (k: string) => void }) {
  const t = useT(), a = 480, b = 1260, y = (m: number) => ((m - a) / (b - a)) * 100;
  return <div className="pd-cal"><div className="pd-hrs">{[8, 10, 12, 14, 16, 18, 20].map((h) => <span key={h} style={{ top: `${y(h * 60)}%` }}>{((h + 11) % 12) + 1}{h < 12 ? "a" : "p"}</span>)}</div>{DAYS.map((d, i) => <div key={d} className="pd-day"><b>{[t("Mon", "一"), t("Tue", "二"), t("Wed", "三"), t("Thu", "四"), t("Fri", "五")][i]}</b><div>{picked.flatMap((p) => p.s[2].filter((m) => days(m[0]).includes(d)).map((m, j) => <button key={p.c.k + j} data-bad={bad.has(p.c.k)} style={{ top: `${y(Math.max(a, m[1]))}%`, height: `${y(Math.min(b, m[2])) - y(Math.max(a, m[1]))}%`, background: p.color }} onClick={() => onPick(p.c.k)}><span>{p.c.k}</span><small>{time(m[1])}</small></button>))}</div></div>)}</div>;
}
