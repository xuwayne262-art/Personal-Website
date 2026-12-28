"use client";
import { AnimatePresence, motion } from "motion/react";
import { site } from "@/config/site";
import { Guard } from "@/os/Window";
import { AppIcon } from "@/os/icons";
import Stocks from "@/apps/Stocks";
import Spotify from "@/apps/Spotify";
import { usePods } from "@/scene/stage";
import type { Stage } from "@/scene/rig";
import { osStores } from "@/store/os";
import { useT, useUI, type Gadget } from "@/store/ui";
import { AudioPanel } from "./AudioPanel";
import { Panel } from "./Panel";

interface Slot { x: number; y: number; w: number; h: number; folded?: boolean }
const BAR = 78, CTL = 54, FOLD = 46;
/** Where each open panel sits. Side by side when there is room, one above the other on a tall screen, folded to a title when there is not. */
export function arrange(vw: number, vh: number, phone: boolean, open: Gadget[]): Partial<Record<Gadget, Slot>> {
  const out: Partial<Record<Gadget, Slot>> = {}, n = open.length, short = vh < 500; if (!n) return out;
  const stack = (list: Gadget[], x: number, w: number, top: number, room: number, tall: number) => { // the last one is open, the rest are titles above it
    const k = list.length - 1, h = Math.min(tall, room - k * (FOLD + 8)), y = top + (room - h - k * (FOLD + 8)) * 0.42;
    list.forEach((g, i) => { out[g] = i < k ? { x, y: y + i * (FOLD + 8), w, h: FOLD, folded: true } : { x, y: y + k * (FOLD + 8), w, h }; });
  };
  if (short) { const w = Math.min(640, vw - 150); stack(open, (vw - w) / 2 - 14, w, 12, vh - CTL - 14, 320); return out; }
  if (phone) { stack(open, 10, vw - 20, 58, vh - 58 - CTL - BAR, open.at(-1) === "market" ? 640 : 500); return out; }
  const big = open.includes("market"), side = (["audio", "music"] as Gadget[]).filter((g) => open.includes(g)), W = { audio: 330, music: 372 } as Record<Gadget, number>, room = vh - BAR - CTL - 18;
  if (vw >= 1000 && vw > vh) {
    const both = side.length === 2, fold = both && big && vw < 1240, cols = side.length ? (fold ? W.music : side.reduce((a, g) => a + W[g], 0) + (both ? 24 : 0)) : 0;
    if (big) { const w = Math.min(side.length ? 760 : 940, vw - 64 - (cols ? cols + 24 : 0)), h = Math.min(640, room), x0 = (vw - w - (cols ? cols + 24 : 0)) / 2; out.market = { x: x0, y: 14 + (room - h) * 0.45, w, h }; let x = x0 + w + 24; if (fold) stack(open.filter((g) => g !== "market"), x, cols, out.market.y, h, 640); else for (const g of side) { const sh = Math.min(g === "audio" ? 500 : 560, h); out[g] = { x, y: out.market.y + (h - sh) / 2, w: W[g], h: sh }; x += W[g] + 24; } }
    else { let x = Math.min(vw - cols - 40, vw * (both ? 0.5 : 0.56)); for (const g of side) { const h = Math.min(g === "audio" ? 500 : 560, room); out[g] = { x, y: 14 + (room - h) * 0.45, w: W[g], h }; x += W[g] + 24; } }
    return out;
  }
  const sh = Math.min(470, big ? (room - CTL - 20) * 0.5 : room), mh = big ? Math.min(620, side.length ? room - CTL - 10 - sh : room) : 0, all = mh + (big && side.length ? CTL + 10 : 0) + (side.length ? sh : 0), y = 18 + Math.max(0, room - all) * 0.4;
  if (big) { const w = Math.min(740, vw - 44); out.market = { x: (vw - w) / 2, y, w, h: mh }; }
  const w = Math.min(366, (vw - 44 - 20) / 2), total = side.length * w + (side.length - 1) * 20; side.forEach((g, i) => { out[g] = { x: (vw - total) / 2 + i * (w + 20), y: y + (big ? mh + CTL + 10 : 0), w, h: sh }; });
  return out;
}

export function Gadgets({ stage, onDisconnect }: { stage: Stage; onDisconnect: () => void }) {
  const t = useT(), focus = useUI((s) => s.focus), work = useUI((s) => s.work), wanted = useUI((s) => s.gadgets), gz = useUI((s) => s.gz), pod = usePods((s) => s.state), { addGadget: add, dropGadget: drop, setFocus } = useUI.getState();
  const open = wanted.filter((g) => g !== "audio" || pod === "connected"), at = arrange(stage.vw, stage.vh, stage.phone || stage.vh < 500, open);
  // panels step aside while you use a device, look at the car or put the earbud in, and are there when you come back
  const away = work || focus === "ipad" || focus === "iphone" || focus === "car" || focus === "rocket" || pod === "playing" || (pod === "returning" && focus === "airpods");
  const names: Record<Gadget, string> = { market: t("Markets", "行情"), audio: "AirPods", music: "Spotify" };
  const base = (g: Gadget) => ({ ...at[g]!, id: g, z: gz[g] ?? 0, depth: open.length - 1 - open.indexOf(g), away, label: names[g], onFocus: () => add(g), onClose: () => drop(g) });
  const shut = (g: Gadget) => at[g]!.folded && <Folded name={names[g]} onOpen={() => add(g)} />;
  const pick = (g: Gadget) => { if (open.includes(g)) drop(g); else if (g === "audio" && pod !== "connected") setFocus("airpods"); else add(g); };
  return <>
    {open.includes("market") && <Panel key="market" {...base("market")} className="flush" delay={focus === "market" && open.length === 1 ? 0.3 : 0} onReturn={stage.phone ? undefined : () => { osStores.ipad.getState().open("stocks"); drop("market"); setFocus("ipad"); }} returnLabel={t("Open on iPad", "在 iPad 上打开")}>{shut("market")}<div className="gd-in" inert={at.market!.folded || undefined}><Guard name="Stocks"><Stocks host="space" /></Guard></div></Panel>}
    {open.includes("audio") && <Panel key="audio" {...base("audio")}>{shut("audio")}<div className="gd-in" inert={at.audio!.folded || undefined}><AudioPanel onDisconnect={onDisconnect} /></div></Panel>}
    {open.includes("music") && <Panel key="music" {...base("music")}>{shut("music")}<div className="gd-in" inert={at.music!.folded || undefined}><Guard name="Spotify"><Spotify host="space" /></Guard></div></Panel>}
    <AnimatePresence>{open.length > 0 && !away && <motion.nav key="bar" className="gd-bar glass-lite" aria-label={t("Panels", "面板")} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.35 } }} exit={{ opacity: 0, y: 10 }}>
      {(["market", "audio", "music"] as Gadget[]).filter((g) => g !== "music" || site.links.spotify).map((g) => <button key={g} aria-pressed={open.includes(g)} aria-label={names[g]} title={names[g]} onClick={() => pick(g)}>{g === "audio" ? <span className="app-icon gd-pods">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/buds.webp" alt="" draggable={false} /></span> : <AppIcon id={g === "market" ? "stocks" : "spotify"} size={42} />}<i /></button>)}
    </motion.nav>}</AnimatePresence>
  </>;
}
function Folded({ name, onOpen }: { name: string; onOpen: () => void }) { return <button className="gd-fold" onClick={onOpen}>{name}</button>; }
