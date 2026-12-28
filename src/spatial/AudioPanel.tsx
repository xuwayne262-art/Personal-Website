"use client";
import { Player } from "@/apps/Spotify";
import { useSpotify } from "@/lib/spotify";
import { Bars } from "@/os/StatusBar";
import { useT } from "@/store/ui";
import { asset } from "@/lib/asset";

/** The AirPods and what is playing through them: one panel, with the playlist as its body. */
export function AudioPanel({ onDisconnect }: { onDisconnect: () => void }) {
  const t = useT(), playing = useSpotify((s) => s.playing);
  return (
    <div className="ap">
      <header>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset("/img/buds.webp")} alt="" width={92} height={69} draggable={false} />
        <div><b>AirPods Pro{playing && <Bars on />}</b><span className="dot" data-on role="status">{playing ? t("Playing", "正在播放") : t("Connected", "已连接")}</span></div>
        <button onClick={onDisconnect}>{t("Disconnect", "断开连接")}</button></header>
      <Player />
      <small className="ap-note">{t("Pick any song. Full songs if you are signed in to Spotify, previews if not. The AirPods are a simulation.", "点选任意歌曲。登录 Spotify 可听完整歌曲，否则为试听片段。AirPods 仅为模拟。")}</small>
    </div>
  );
}
