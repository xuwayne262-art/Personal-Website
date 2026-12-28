"use client";
import { useEffect, useState } from "react";
export interface NoteDoc { id: string; folder: string; date: string; en: { title: string; body: string }; zh: { title: string; body: string } }
let memo: Promise<NoteDoc[]> | null = null;
export function useNotes() {
  const [n, set] = useState<NoteDoc[] | null>(null), [bad, setBad] = useState(false), [turn, setTurn] = useState(0);
  useEffect(() => { let live = true; setBad(false); (memo ??= fetch("/api/notes", { signal: AbortSignal.timeout(12000) }).then((r) => { if (!r.ok) throw 0; return r.json(); })).then((x) => live && set(x)).catch(() => { memo = null; if (live) setBad(true); }); return () => { live = false; }; }, [turn]);
  return { notes: n, bad, retry: () => setTurn((x) => x + 1) };
}
