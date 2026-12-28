"use client";
import { useEffect, useState } from "react";
export interface NoteDoc { id: string; folder: string; date: string; en: { title: string; body: string }; zh: { title: string; body: string } }
let memo: Promise<NoteDoc[]> | null = null;
export function useNotes() {
  const [n, set] = useState<NoteDoc[] | null>(null);
  useEffect(() => { let live = true; (memo ??= fetch("/api/notes").then((r) => { if (!r.ok) throw 0; return r.json(); })).then((x) => live && set(x)).catch(() => { memo = null; }); return () => { live = false; }; }, []);
  return n;
}
