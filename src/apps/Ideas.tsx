"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Mail, Shuffle, X } from "lucide-react";
import { useRef, useState } from "react";
import { create } from "zustand";
import { site } from "@/config/site";
import { aiHabits, aiLead, aiMade, ask, pairs, topics, type TopicId } from "@/content/ideas";
import { mailto } from "@/lib/contact";
import { feedback } from "@/lib/sound";
import type { AppProps } from "@/os/registry";
import { useStage } from "@/scene/stage";
import { useReduced, useT, useUI } from "@/store/ui";
import { Header, useSize } from "./ui";

/** Positions are fractions of the board, so the same board fits the iPad and the iPhone. */
interface Note { id: number; x: number; y: number; r: number; pair?: [TopicId, TopicId]; text?: string }
let next = 1;
const useBoard = create<{ notes: Note[]; asked: string[] }>(() => ({ notes: [], asked: [] }));
const topic = (id: TopicId) => topics.find((x) => x.id === id)!;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const MOST = 5;

export default function Ideas({ params }: AppProps) {
  const t = useT(), [tab, setTab] = useState(params?.tab === "ai" ? "ai" : "board");
  return (
    <div className="app ideas"><Header title={<div className="seg id-seg" role="tablist"><button role="tab" aria-selected={tab === "board"} onClick={() => setTab("board")}>{t("Brainstorm", "头脑风暴")}</button><button role="tab" aria-selected={tab === "ai"} onClick={() => setTab("ai")}>{t("Me and AI", "我和 AI")}</button></div>} />
      {tab === "board" ? <Board /> : <WithAI />}</div>
  );
}

function Board() {
  const t = useT(), still = useReduced(), [ref, w] = useSize(), { notes } = useBoard(), [pick, setPick] = useState<TopicId | null>(null), [near, setNear] = useState<TopicId | null>(null), [text, setText] = useState(""), small = w < 560;
  const held = useRef<{ x: number; y: number; moved: boolean } | null>(null), [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const home = (i: number) => small ? { x: [0.19, 0.5, 0.81][i % 3], y: i < 3 ? 0.11 : 0.27 } : { x: 0.1 + i * 0.16, y: i % 2 ? 0.2 : 0.13 };
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0.04, 0.96), y: clamp((e.clientY - r.top) / r.height, 0.04, 0.94) }; };
  const add = (n: Omit<Note, "id" | "x" | "y" | "r">) => useBoard.setState((s) => {
    const k = next++, spots = small ? [[0.46, 0.49], [0.55, 0.81], [0.4, 0.68], [0.6, 0.57], [0.44, 0.85]] : [[0.5, 0.58], [0.22, 0.66], [0.78, 0.63], [0.36, 0.72], [0.66, 0.74]], [x, y] = spots[(k - 1) % spots.length];
    return { notes: [...s.notes, { ...n, id: k, x, y, r: ((k * 37) % 7) - 3 }].slice(-MOST) };
  });
  const mix = (a: TopicId, b: TopicId) => {
    if (a === b) return; feedback(); setPick(null);
    const old = notes.find((n) => n.pair && n.pair.includes(a) && n.pair.includes(b)); if (old) { lift(old.id); return; }
    useBoard.setState((s) => ({ asked: [...s.asked, [a, b].sort().join()] })); add({ pair: [a, b] });
  };
  const surprise = () => { const { asked } = useBoard.getState(), left = pairs.filter((p) => !asked.includes([...p].sort().join())), from = left.length ? left : pairs, p = from[Math.floor(Math.random() * from.length)]; if (!left.length) useBoard.setState({ asked: [] }); mix(p[0], p[1]); };
  const lift = (id: number) => useBoard.setState((s) => ({ notes: [...s.notes.filter((n) => n.id !== id), ...s.notes.filter((n) => n.id === id)] }));
  const hit = (p: { x: number; y: number }, not: string) => { const r = ref.current!; return topics.find((o, i) => o.id !== not && Math.hypot((home(i).x - p.x) * r.clientWidth, (home(i).y - p.y) * r.clientHeight) < 52)?.id ?? null; };
  const down = (e: React.PointerEvent, id: string) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); held.current = { x: e.clientX, y: e.clientY, moved: false }; setDrag({ id, ...at(e) }); };
  const move = (e: React.PointerEvent) => { const h = held.current; if (!h || (!h.moved && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 6)) return false; h.moved = true; return true; };
  const words = (n: Note) => n.pair ? t.l(ask(...n.pair)) : n.text!;
  const body = notes.map((n) => (n.pair ? `${t.l(topic(n.pair[0]).name)} + ${t.l(topic(n.pair[1]).name)}: ` : "") + words(n)).join("\n\n");
  const send = () => { const x = text.trim(); if (!x) return; add({ text: x }); setText(""); feedback(); };
  return (
    <>
      <div className="id-board" ref={ref} data-small={small}>
        {!notes.length && <p className="id-hint">{t("Drop one topic on another, or tap two of them.", "把一个话题拖到另一个上面，或点按任意两个。")}</p>}
        {topics.map((o, i) => { const h = home(i), d = drag?.id === o.id && held.current?.moved ? drag : null, p = d ?? h; return (
          <motion.button key={o.id} className="id-t" data-near={near === o.id || undefined} aria-pressed={pick === o.id} style={{ ["--c" as string]: o.c, zIndex: d ? 60 : 2 }} initial={false} animate={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} transition={d || still ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 24 }}
            onPointerDown={(e) => down(e, o.id)} onPointerMove={(e) => { if (move(e)) { const q = at(e); setDrag({ id: o.id, ...q }); setNear(hit(q, o.id)); } }}
            onPointerUp={(e) => { const moved = held.current?.moved, on = moved ? hit(at(e), o.id) : null; held.current = null; setDrag(null); setNear(null); if (on) mix(o.id, on); else if (!moved) { if (pick && pick !== o.id) mix(pick, o.id); else setPick(pick ? null : o.id); } }}
            onPointerCancel={() => { held.current = null; setDrag(null); setNear(null); }} onClick={(e) => { if (e.detail) return; if (pick && pick !== o.id) mix(pick, o.id); else setPick(pick ? null : o.id); }}>{t.l(o.name)}</motion.button>); })}
        <AnimatePresence>{notes.map((n, i) => { const d = drag?.id === "n" + n.id && held.current?.moved ? drag : null, p = d ?? n; return (
          <motion.div key={n.id} className="id-n" data-own={!n.pair || undefined} style={{ zIndex: 5 + i, x: "-50%", y: "-50%", left: `${p.x * 100}%`, top: `${p.y * 100}%`, ...(n.pair && { ["--a" as string]: topic(n.pair[0]).c, ["--b" as string]: topic(n.pair[1]).c }) }}
            initial={still ? { opacity: 0, rotate: n.r } : { opacity: 0, scale: 0.4, rotate: n.r - 14 }} animate={{ opacity: 1, scale: d ? 1.05 : 1, rotate: d ? 0 : n.r }} exit={{ opacity: 0, scale: still ? 1 : 0.7 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}
            onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; down(e, "n" + n.id); }} onPointerMove={(e) => { if (move(e)) setDrag({ id: "n" + n.id, ...at(e) }); }}
            onPointerUp={(e) => { const moved = held.current?.moved; if (!held.current) return; held.current = null; setDrag(null); if (moved) { const q = at(e); useBoard.setState((s) => ({ notes: s.notes.map((x) => (x.id === n.id ? { ...x, ...q } : x)) })); } lift(n.id); }} onPointerCancel={() => { held.current = null; setDrag(null); }}>
            <small>{n.pair ? <><i style={{ background: topic(n.pair[0]).c }} />{t.l(topic(n.pair[0]).name)}<i style={{ background: topic(n.pair[1]).c }} />{t.l(topic(n.pair[1]).name)}</> : t("Your thought", "你的想法")}</small><p>{words(n)}</p>
            <button aria-label={t("Remove this note", "移除这张便签")} onClick={() => useBoard.setState((s) => ({ notes: s.notes.filter((x) => x.id !== n.id) }))}><X /></button>
          </motion.div>); })}</AnimatePresence>
      </div>
      <form className="id-bar" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <button type="button" onClick={surprise} aria-label={t("Surprise me", "随机一个问题")}><Shuffle />{!small && t("Surprise me", "随机一个")}</button>
        <label><input value={text} maxLength={160} onChange={(e) => setText(e.target.value)} placeholder={notes.length ? t("What do you think?", "你怎么看？") : t("Add a thought", "写下想法")} aria-label={t("Your thought", "你的想法")} /><button aria-label={t("Add to the board", "贴到白板上")} disabled={!text.trim()}><ArrowUp /></button></label>
        {site.links.email && notes.length > 0 && <a href={mailto(t("An idea from your website", "来自你网站的一个想法"), body)} aria-label={t("Email this board to Wayne", "用邮件把白板发给 Wayne")}><Mail />{!small && t("Email Wayne", "发邮件")}</a>}
      </form>
    </>
  );
}

function WithAI() {
  const t = useT(), phone = useStage((s) => !!s.stage?.phone);
  return (
    <div className="scroll id-ai"><div>
      <h1>{t("I like working with AI.", "我喜欢和 AI 一起工作。")}</h1><p className="id-lead">{t.l(aiLead)}</p>
      <ol>{aiHabits.map((x) => <li key={x.h.en}><h2>{t.l(x.h)}</h2><p>{t.l(x.p)}</p></li>)}</ol>
      <h2 className="id-h">{t("What I asked for", "我提过的要求")}</h2>
      <div className="group">{aiMade.filter((x) => !(phone && x.to === "pencil")).map((x) => <button key={x.to} className="row" onClick={() => { feedback(); useUI.getState().setFocus(x.to); }}><span>{t.l(x.ask)}</span><b>{t.l(x.go)}</b></button>)}</div>
    </div></div>
  );
}
