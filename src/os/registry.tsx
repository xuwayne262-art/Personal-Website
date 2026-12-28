"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { site, type L } from "@/config/site";
import type { AppId } from "@/store/ui";

export interface AppProps { params?: Record<string, string>; host: "ipad" | "iphone" | "space" }
const lazy = (f: () => Promise<{ default: ComponentType<AppProps> }>) => dynamic(f, { ssr: false, loading: () => <div className="app-loading" /> });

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
};
export const visible = (id: AppId) => (id === "linkedin" ? !!site.links.linkedin : id === "github" ? !!site.links.github : id === "mail" ? !!site.links.email : true);
export const homeApps: Record<"ipad" | "iphone", { grid: AppId[]; dock: AppId[] }> = {
  ipad: { grid: (["news", "calendar", "files", "github", "linkedin", "settings"] as AppId[]).filter(visible), dock: (["safari", "about", "stocks", "notes", "mail"] as AppId[]).filter(visible) },
  iphone: { grid: (["about", "stocks", "news", "calendar", "files", "github", "linkedin", "settings"] as AppId[]).filter(visible), dock: (["safari", "notes", "mail", "about"] as AppId[]).filter(visible).slice(0, 3) },
};
