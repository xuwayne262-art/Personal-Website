"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { site, type L } from "@/config/site";
import type { AppId } from "@/store/ui";

export interface AppProps { params?: Record<string, string>; host: "ipad" | "iphone" | "space" }
const code: (() => Promise<unknown>)[] = [];
/** A file that is gone means a new version is out: load the page again, once. */
const fetchApp = (f: () => Promise<{ default: ComponentType<AppProps> }>) => () => f().catch((e) => { try { const k = "wx-reload", last = Number(sessionStorage.getItem(k) ?? 0); if (navigator.onLine && Date.now() - last > 60e3) { sessionStorage.setItem(k, String(Date.now())); location.reload(); return new Promise<never>(() => {}); } } catch { /* storage blocked: show the message instead */ } throw e; });
const lazy = (f: () => Promise<{ default: ComponentType<AppProps> }>) => (code.push(f), dynamic(fetchApp(f), { ssr: false, loading: () => <div className="app-loading" /> }));
export const preload = () => code.forEach((f) => void f().catch(() => {}));

export const apps: Record<AppId, { name: L; view: ComponentType<AppProps>; pop?: boolean; tint?: string }> = {
  safari: { name: { en: "Safari", zh: "Safari 浏览器" }, view: lazy(() => import("@/apps/Safari")) },
  about: { name: { en: "About Me", zh: "关于我" }, view: lazy(() => import("@/apps/About")), pop: true },
  stocks: { name: { en: "Stocks", zh: "股市" }, view: lazy(() => import("@/apps/Stocks")), pop: true },
  news: { name: { en: "News", zh: "新闻" }, view: lazy(() => import("@/apps/News")), pop: true },
  notes: { name: { en: "Notes", zh: "备忘录" }, view: lazy(() => import("@/apps/Notes")), pop: true },
  files: { name: { en: "Files", zh: "文件" }, view: lazy(() => import("@/apps/Files")), pop: true },
  calendar: { name: { en: "Calendar", zh: "日历" }, view: lazy(() => import("@/apps/Calendar")), pop: true },
  mail: { name: { en: "Mail", zh: "邮件" }, view: lazy(() => import("@/apps/Mail")), pop: true },
  settings: { name: { en: "Settings", zh: "设置" }, view: lazy(() => import("@/apps/Settings")) },
  linkedin: { name: { en: "LinkedIn", zh: "领英" }, view: lazy(() => import("@/apps/LinkedIn")) },
  github: { name: { en: "GitHub", zh: "GitHub" }, view: lazy(() => import("@/apps/GitHub")), pop: true },
  ideas: { name: { en: "Ideas", zh: "灵感" }, view: lazy(() => import("@/apps/Ideas")), pop: true },
  photos: { name: { en: "Photos", zh: "照片" }, view: lazy(() => import("@/apps/Photos")), pop: true },
  instagram: { name: { en: "Instagram", zh: "Instagram" }, view: lazy(() => import("@/apps/Instagram")), pop: true },
  spotify: { name: { en: "Spotify", zh: "Spotify" }, view: lazy(() => import("@/apps/Spotify")), pop: true },
};
export const visible = (id: AppId) => (id === "linkedin" ? !!site.links.linkedin : id === "github" ? !!site.links.github : id === "mail" ? !!site.links.email : id === "instagram" ? !!site.links.instagram : id === "spotify" ? !!site.links.spotify : id === "photos" ? site.photos.length > 0 : true);
export const homeApps: Record<"ipad" | "iphone", { grid: AppId[]; dock: AppId[] }> = {
  ipad: { grid: (["news", "calendar", "photos", "files", "instagram", "linkedin", "github", "settings"] as AppId[]).filter(visible), dock: (["safari", "about", "ideas", "stocks", "notes", "spotify", "mail"] as AppId[]).filter(visible) },
  iphone: { grid: (["about", "ideas", "stocks", "news", "calendar", "photos", "files", "instagram", "linkedin", "github", "settings"] as AppId[]).filter(visible), dock: (["safari", "notes", "spotify", "mail"] as AppId[]).filter(visible) },
};
