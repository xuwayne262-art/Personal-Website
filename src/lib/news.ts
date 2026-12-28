"use client";
import { create } from "zustand";
import type { Topic } from "@/config/feeds";
import type { Story } from "../../app/api/news/route";

interface Data { stories: Story[]; failed: string[]; at: number }
interface News { data: Data | null; bad: boolean; load: (force?: boolean) => void }
let busy = false;
/** One copy of the headlines, shared by the News app and the iPad's Home Screen. Kept for fifteen minutes. */
export const useNews = create<News>((set, get) => ({
  data: null, bad: false,
  load: (force) => {
    const d = get().data; if (busy || (!force && d && Date.now() - d.at < 15 * 60e3)) return; busy = true; set({ bad: false, ...(force ? { data: null } : {}) });
    fetch("/api/news", { signal: AbortSignal.timeout(12000) }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((data: Data) => set({ data })).catch(() => set({ bad: true })).finally(() => { busy = false; });
  },
}));
/** The front page takes at most `each` stories from any one source, so no feed can fill it. */
export const frontPage = (stories: Story[], each: number, n: number, only?: Topic[]) => { const seen: Record<string, number> = {}; return stories.filter((s) => (only ? s.topics.some((x) => only.includes(x)) && !/\b(affair|divorce|dating)\b/i.test(s.title + s.summary) : s.topics.some((x) => x !== "business")) && (seen[s.source] = (seen[s.source] ?? 0) + 1) <= each).slice(0, n); };
export const ago = (at: number, locale: string) => { const m = Math.min(0, (at - Date.now()) / 60000), f = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }); return m > -60 ? f.format(Math.round(m), "minute") : m > -1440 ? f.format(Math.round(m / 60), "hour") : f.format(Math.round(m / 1440), "day"); };
