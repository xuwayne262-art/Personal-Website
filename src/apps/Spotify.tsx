"use client";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { useAudio } from "@/lib/audio";
import { SPOTIFY } from "@/os/icons";
import { usePrefs, useT } from "@/store/ui";
import type { AppProps } from "@/os/registry";
import { Header } from "./ui";

interface Controller { addListener: (e: string, f: (x: { data: { isPaused: boolean } }) => void) => void; pause: () => void; destroy: () => void }
interface Api { createController: (el: HTMLElement, o: object, f: (c: Controller) => void) => void }
let api: Promise<Api> | null = null;
/** Spotify's own player. It is only fetched when someone opens this, and it never starts by itself. */
const load = () => (api ??= new Promise<Api>((ok, no) => {
  const s = document.createElement("script"), late = setTimeout(() => no(new Error("late")), 9000); s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true;
  (window as unknown as { onSpotifyIframeApiReady: (a: Api) => void }).onSpotifyIframeApiReady = (a) => { clearTimeout(late); ok(a); };
  s.onerror = () => { clearTimeout(late); no(new Error("blocked")); }; document.head.append(s);
}).catch((e) => { api = null; throw e; }));

export function Player() {
  const box = useRef<HTMLDivElement>(null), t = useT(), theme = usePrefs((s) => s.theme), [state, set] = useState<"loading" | "ok" | "bad">("loading");
  useEffect(() => {
    let live = true, c: Controller | null = null; const el = document.createElement("div"); box.current!.append(el); const host = box.current!;
    load().then((a) => live && a.createController(el, { uri: `spotify:playlist:${site.playlist.id}`, width: "100%", height: "100%", theme: "dark" }, (x) => {
      if (!live) { x.destroy(); return; } c = x; set("ok"); const f = host.querySelector("iframe"); if (f) f.title = `Spotify: ${site.playlist.name}`;
      // one thing plays at a time
      x.addListener("playback_update", (e) => { if (!e.data.isPaused && useAudio.getState().playing) useAudio.getState().pause(); });
    })).catch(() => live && set("bad"));
    const un = useAudio.subscribe((s, p) => { if (s.playing && !p.playing) c?.pause(); });
    return () => { live = false; un(); c?.destroy(); host.replaceChildren(); };
  }, [theme]);
  return <div className="sp-box" data-state={state}><div ref={box} className="sp-frame" />{state !== "ok" && <div className="sp-wait">{state === "bad" ? <><b>{t("Spotify did not load", "Spotify 未能加载")}</b><a className="btn" href={`https://open.spotify.com/playlist/${site.playlist.id}`} target="_blank" rel="noreferrer">{t("Open the playlist", "打开歌单")}<ArrowUpRight /></a></> : <i />}</div>}</div>;
}

export default function Spotify({ host }: AppProps) {
  const t = useT();
  return (
    <div className="app sp" data-host={host}>{host !== "space" && <Header title="Spotify" />}<div className="sp-in">
      <header><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SPOTIFY} /></svg><div><h1>{site.playlist.name}</h1><p>{t("A playlist of mine on Spotify", "我在 Spotify 上的歌单")}</p></div></header>
      <Player />
      <footer><small>{t("Full songs if you are signed in to Spotify, short previews if not.", "登录 Spotify 可听完整歌曲，否则为试听片段。")}</small><a className="btn" href={site.links.spotify} target="_blank" rel="noreferrer">{t("My profile", "我的主页")}<ArrowUpRight /></a></footer>
    </div></div>
  );
}
