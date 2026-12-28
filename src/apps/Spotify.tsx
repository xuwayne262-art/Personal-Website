"use client";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { loadSpotify, useSpotify, type Controller } from "@/lib/spotify";
import { SPOTIFY } from "@/os/icons";
import { useT } from "@/store/ui";
import { Header } from "./ui";

/** Spotify drops the song list below 352px, so in a shorter space the whole player is drawn smaller, and only in a very short one does it fold up. */
const FULL = 352, LEAST = 0.68;

export function Player() {
  const frame = useRef<HTMLDivElement>(null), t = useT(), [state, set] = useState<"loading" | "ok" | "bad">("loading");
  useEffect(() => {
    let live = true, c: Controller | null = null; const el = document.createElement("div"), host = frame.current!; host.append(el);
    loadSpotify().then((a) => live && a.createController(el, { uri: `spotify:playlist:${site.playlist.id}`, width: "100%", height: "100%", theme: "dark" }, (x) => {
      if (!live) { x.destroy(); return; } c = x; set("ok"); const f = host.querySelector("iframe"); if (f) f.title = `Spotify: ${site.playlist.name}`;
      x.addListener("playback_update", (e) => live && useSpotify.getState().report(x, !e.data.isPaused));
    })).catch(() => live && set("bad"));
    const box = host.parentElement!, fit = () => {
      const w = box.clientWidth, h = box.clientHeight, k = Math.min(1, h / FULL); if (!w || !h) return;
      const small = k < LEAST; host.style.cssText = small ? `width:${w}px;height:152px;top:${Math.max(0, (h - 152) / 2)}px` : `width:${w / k}px;height:${h / k}px;transform:scale(${k})`;
    }, ro = new ResizeObserver(fit); ro.observe(box); fit();
    return () => { live = false; ro.disconnect(); if (c) { useSpotify.getState().drop(c); c.destroy(); } host.replaceChildren(); };
  }, []);
  return <div className="sp-box" data-state={state}><div ref={frame} className="sp-frame" />{state !== "ok" && <div className="sp-wait">{state === "bad" ? <><b>{t("Spotify did not load", "Spotify 未能加载")}</b><a className="btn" href={`https://open.spotify.com/playlist/${site.playlist.id}`} target="_blank" rel="noreferrer">{t("Open the playlist", "打开歌单")}<ArrowUpRight /></a></> : <i role="status" aria-label={t("Loading", "加载中")} />}</div>}</div>;
}

export default function Spotify() {
  const t = useT();
  return (
    <div className="app sp"><Header title="Spotify" /><div className="sp-in">
      <header><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SPOTIFY} /></svg><div><h1>{site.playlist.name}</h1><p>{t("A playlist of mine on Spotify", "我在 Spotify 上的歌单")}</p></div></header>
      <Player />
      <footer><small>{t("Full songs if you are signed in to Spotify, short previews if not.", "登录 Spotify 可听完整歌曲，否则为试听片段。")}</small><a className="btn" href={site.links.spotify} target="_blank" rel="noreferrer">{t("My profile", "我的主页")}<ArrowUpRight /></a></footer>
    </div></div>
  );
}
