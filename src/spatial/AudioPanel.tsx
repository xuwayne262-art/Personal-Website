"use client";
import { ChevronRight, SkipBack, SkipForward, Volume1, Volume2, Waves } from "lucide-react";
import { tracks, useAudio } from "@/lib/audio";
import { usePrefs, useT, useUI } from "@/store/ui";
import { site } from "@/config/site";
import { SPOTIFY } from "@/os/icons";
import { Bars, PlayIcon } from "@/os/StatusBar";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export function AudioPanel({ onDisconnect }: { onDisconnect: () => void }) {
  const t = useT(), a = useAudio(), vol = usePrefs((s) => s.volume), set = usePrefs((s) => s.set), amb = a.track.id === "ambient";
  return (
    <div className="ap">
      <header>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/buds.webp" alt="" width={104} height={78} /><div><b>AirPods Pro</b><span className="dot" data-on>{t("Connected", "已连接")}</span><small>{t("A simulation. Nothing pairs with your device.", "仅为模拟，不会与你的设备配对。")}</small></div></header>
      <div className="ap-now"><span className="ap-art" style={{ background: a.track.art }}>{a.playing && <Bars on />}</span><div><b>{t.l(a.track.title)}</b><small>{t.l(a.track.by)}</small></div></div>
      {amb ? <div className="ap-gap" /> : <label className="ap-seek"><input type="range" min="0" max="1" step="0.001" value={a.length ? a.time / a.length : 0} aria-label={t("Position", "播放位置")} aria-valuetext={mmss(a.time)} onChange={(e) => a.seek(+e.target.value)} style={{ ["--v" as string]: a.length ? a.time / a.length : 0 }} /><span>{mmss(a.time)}</span><span>{a.length ? `−${mmss(a.length - a.time)}` : "–:––"}</span></label>}
      <div className="ap-ctl"><button aria-label={t("Previous", "上一首")} onClick={() => a.next(-1)}><SkipBack fill="currentColor" strokeWidth={0} /></button><button className="big" aria-label={a.playing ? t("Pause", "暂停") : t("Play", "播放")} onClick={a.toggle}><PlayIcon on={a.playing} /></button><button aria-label={t("Next", "下一首")} onClick={() => a.next(1)}><SkipForward fill="currentColor" strokeWidth={0} /></button></div>
      {a.error && <p className="ap-err" role="alert">{t("The audio did not load.", "音频加载失败。")}</p>}
      <label className="ap-vol"><Volume1 /><input type="range" min="0" max="1" step="0.01" value={vol} aria-label={t("Volume", "音量")} onChange={(e) => set({ volume: +e.target.value })} style={{ ["--v" as string]: vol }} /><Volume2 /></label>
      {site.links.spotify && <button className="ap-sp" onClick={() => useUI.getState().addGadget("music")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SPOTIFY} /></svg><span><b>{t("My playlist", "我的歌单")}</b><small>{site.playlist.name}</small></span><ChevronRight /></button>}
      <footer><button aria-pressed={amb && a.playing} onClick={() => (amb ? (a.playing ? a.pause() : a.play()) : a.play(tracks.find((x) => x.id === "ambient")))}><Waves />{t("Ambient", "环境音")}</button><button onClick={onDisconnect}>{t("Disconnect", "断开连接")}</button></footer>
    </div>
  );
}
