"use client";
import { ChevronLeft, ChevronRight, Contrast, Info, Languages, Palette, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { site, wallpapers } from "@/config/site";
import { feedback } from "@/lib/sound";
import { useAudio } from "@/lib/audio";
import { usePrefs, useT, useUI, type Quality } from "@/store/ui";
import { places } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Avatar, Header, useSize } from "./ui";

const Sw = ({ on, set, label, sub }: { on: boolean; set: (v: boolean) => void; label: string; sub?: string }) => <label className="row"><span>{label}{sub && <small>{sub}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => { set(e.target.checked); feedback(); }} /><i className="sw" /></label>;
export default function Settings({ params }: AppProps) {
  const t = useT(), p = usePrefs(), [ref, w] = useSize(), narrow = w < 640, [page, setPage] = useState(params?.page ?? "look"), [open, setOpen] = useState(!!params?.page), a = useAudio(), [sure, setSure] = useState(false);
  useEffect(() => { if (params?.page) { setPage(params.page); setOpen(true); } }, [params]);
  useEffect(() => { places.settings = open ? { page } : undefined; }, [open, page]);
  const pages: [string, string, React.ReactNode, string][] = [["look", t("Appearance", "外观"), <Contrast key="1" />, "#3478f6"], ["wallpaper", t("Wallpaper", "墙纸"), <Palette key="2" />, "#33b1c4"], ["language", t("Language", "语言"), <Languages key="3" />, "#8e8e93"], ["sound", t("Sound", "声音"), <Volume2 key="4" />, "#ff3b52"], ["motion", t("Motion & Graphics", "动态与画质"), <Sparkles key="5" />, "#7d5cf0"], ["reset", t("Reset", "还原"), <RotateCcw key="6" />, "#8e8e93"], ["info", t("About This Website", "关于本站"), <Info key="7" />, "#5b5e66"]];
  const pick = <T extends string>(cur: T, set: (v: T) => void, o: [T, string, string?][]) => <div className="group" role="radiogroup">{o.map(([v, l, s]) => <button key={v} className="row" role="radio" aria-checked={cur === v} onClick={() => { set(v); feedback(); }}><span>{l}{s && <small>{s}</small>}</span><i className="tick" /></button>)}</div>;
  return (
    <div className="app settings split" ref={ref} data-narrow={narrow} data-open={open}>
      <aside className="side" inert={(narrow && open) || undefined}><Header title={t("Settings", "设置")} large /><div className="scroll">
        <div className="set-me"><Avatar /><span><b>{site.person.name}</b><small>{t("Personal website", "个人网站")}</small></span></div>
        <div className="group nav">{pages.map(([id, l, ic, c]) => <button key={id} className="row" aria-current={!narrow && page === id} onClick={() => { setPage(id); setOpen(true); }}><em style={{ background: c }}>{ic}</em><span>{l}</span><ChevronRight /></button>)}</div></div></aside>
      <main className="detail" inert={(narrow && !open) || undefined}><Header left={narrow && <button className="nav-back" onClick={() => setOpen(false)}><ChevronLeft />{t("Settings", "设置")}</button>} title={pages.find((x) => x[0] === page)?.[1] ?? ""} /><div className="scroll set-d">
        {page === "look" && <>{pick(p.theme, (theme) => p.set({ theme }), [["dark", t("Dark", "深色")], ["light", t("Light", "浅色")]])}<p className="fine">{t("Changes the apps. The moon button on the desk turns its lights down.", "仅影响应用界面。桌面上的月亮按钮可以关灯。")}</p></>}
        {page === "wallpaper" && <><div className="walls" role="radiogroup" aria-label={t("Wallpaper", "墙纸")}>{wallpapers.map((x) => <button key={x.id} role="radio" aria-checked={p.wallpaper === x.id} onClick={() => p.set({ wallpaper: x.id })}><i style={{ background: x.css }} />{t.l(x.name)}</button>)}</div></>}
        {page === "language" && pick(p.lang, (lang) => p.set({ lang }), [["en", "English"], ["zh", "简体中文"]])}
        {page === "sound" && <><div className="group"><Sw on={p.sounds} set={(sounds) => p.set({ sounds })} label={t("Sound Effects", "音效")} sub={t("Quiet taps when you press things", "点按时的轻微声音")} /><Sw on={a.playing} set={(v) => (v ? a.play() : a.pause())} label={t("Background Audio", "背景音乐")} sub={t("Original music made for this site", "本站原创音乐")} /><label className="row"><span>{t("Volume", "音量")}</span><input type="range" min="0" max="1" step="0.01" value={p.volume} onChange={(e) => p.set({ volume: +e.target.value })} /></label></div><p className="fine">{t("The site is silent until you turn something on.", "在你开启之前，网站保持静音。")}</p></>}
        {page === "motion" && <><div className="group"><Sw on={p.motion === "reduced"} set={(v) => p.set({ motion: v ? "reduced" : "auto" })} label={t("Reduce Motion", "减弱动态效果")} sub={t("Fades instead of movement. Your system setting is always followed.", "以淡入淡出代替移动，并始终遵循系统设置。")} /><Sw on={p.spatial} set={(spatial) => p.set({ spatial })} label={t("Refracting Glass", "折射玻璃")} sub={t("Floating panels bend what is behind them", "悬浮面板会折射背后的画面")} /></div><h2>{t("Graphics", "画质")}</h2>{pick<Quality>(p.quality, (quality) => p.set({ quality }), [["auto", t("Automatic", "自动")], ["high", t("High", "高")], ["low", t("Battery Saver", "省电"), t("Lower resolution, simple glass", "较低分辨率，简化玻璃效果")]])}</>}
        {page === "reset" && <><div className="group"><button className="row danger" onClick={() => { if (!sure) { setSure(true); return; } p.reset(); setSure(false); useUI.getState().notify(t("Preferences reset", "已还原偏好设置"), undefined, "settings"); }}><span>{sure ? t("Tap again to reset everything", "再次点按以确认还原") : t("Reset All Preferences", "还原所有偏好设置")}</span></button></div><p className="fine">{t("Also clears saved stories. All of it is kept only in this browser.", "同时清除已收藏的文章。所有内容仅保存在此浏览器中。")}</p></>}
        {page === "info" && <><dl className="list"><div><dt>{t("Made by", "作者")}</dt><dd>{site.person.name}</dd></div><div><dt>{t("Built with", "技术")}</dt><dd>Next.js, React, three.js, Blender</dd></div><div><dt>{t("Market data", "行情数据")}</dt><dd>{t("Shown beside each price", "显示在每个价格旁")}</dd></div><div><dt>{t("Tracking", "追踪")}</dt><dd>{t("None by this site", "本站不追踪")}</dd></div></dl><p className="fine">{t("Ferrari F40: LEGO set 10248 as an LDraw model by Magnus Forsberg, with parts from the LDraw Parts Library, both CC BY 2.0. Converted, coloured and lit for this site.", "法拉利 F40：乐高 10248，LDraw 模型作者 Magnus Forsberg，零件来自 LDraw 零件库，均采用 CC BY 2.0，经转换、上色与布光后用于本站。")}</p><p className="fine">{t("Starship: an original 1:500 model from published dimensions. Unofficial, not connected with SpaceX.", "星舰：依据公开尺寸原创制作的 1:500 模型。非官方，与 SpaceX 无关。")}</p><p className="fine">{t.l(site.disclaimer)}</p></>}
      </div></main></div>
  );
}
