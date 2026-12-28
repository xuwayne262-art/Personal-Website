"use client";
import { ExternalLink } from "lucide-react";
import { site } from "@/config/site";
import { useT, useUI } from "@/store/ui";
import { osStores } from "@/store/os";
import type { AppProps } from "@/os/registry";
import { Avatar, Header } from "./ui";
import { asset } from "@/lib/asset";

/** Instagram does not allow a live feed here without a sign-in, so this is a door to the real profile, not a copy of it. */
export default function Instagram({ host }: AppProps) {
  const t = useT(), url = site.links.instagram, name = url.replace(/\/+$/, "").split("/").pop()!;
  const photo = (id: string) => { if (host === "space") useUI.getState().popOut("photos"); else osStores[host].getState().open("photos", { photo: id }); };
  return (
    <div className="app ig"><Header title={name} /><div className="scroll"><div className="ig-in">
      <div className="ig-me"><span className="ig-ring"><Avatar /></span><div><h1>{name}</h1><p>{site.person.name}</p><p>{t.l(site.person.location)}</p></div></div>
      <a className="btn pri" href={url} target="_blank" rel="noreferrer">{t("Open on Instagram", "在 Instagram 中打开")}<ExternalLink /></a>
      {site.photos.length > 0 && <><h2>{t("From my Photos", "来自我的照片")}</h2><div className="ph-g">{site.photos.map((x) => <button key={x.id} aria-label={t.l(x.name)} onClick={() => photo(x.id)}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset(`/photos/${x.id}-thumb.jpg`)} alt={t.l(x.alt)} loading="lazy" draggable={false} /></button>)}</div></>}
      <p className="fine">{t("Posts and messages are on Instagram itself.", "帖子与私信请前往 Instagram 查看。")}</p>
    </div></div></div>
  );
}
