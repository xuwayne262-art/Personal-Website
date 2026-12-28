"use client";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { startMarket } from "@/lib/market";
import { useAudio } from "@/lib/audio";
import { feedback } from "@/lib/sound";
import { apply, connect, disconnect, syncRoute } from "@/lib/route";
import { Device } from "@/os/Device";
import { apps } from "@/os/registry";
import { AppIcon } from "@/os/icons";
import { Guard } from "@/os/Window";
import { MonitorScreen } from "@/apps/market-ui";
import Stocks from "@/apps/Stocks";
import { frontApp, osStores } from "@/store/os";
import { pods, screens, usePods, useStage, wake } from "@/scene/stage";
import { usePrefs, useT, useUI, type Focus } from "@/store/ui";
import { Panel } from "@/spatial/Panel";
import { AudioPanel } from "@/spatial/AudioPanel";
import { Work } from "@/spatial/Work";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });
const hasWebGL = () => { try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); if (!g) return false; g.getExtension("WEBGL_lose_context")?.loseContext(); return true; } catch { return false; } };

/** True while an app is open on the device in hand. */
const useFront = (f: Focus) => { const a = osStores.ipad((s) => !!frontApp(s) || !!s.overlay), b = osStores.iphone((s) => !!frontApp(s) || !!s.overlay); return f === "ipad" ? a : f === "iphone" && b; };

export default function Experience() {
  const t = useT(), { focus, touched, work, ready, webgl, spatial, banner } = useUI(), stage = useStage((s) => s.stage), pod = usePods((s) => s.state), lang = usePrefs((s) => s.lang), [on, setOn] = useState(false);

  useEffect(() => {
    usePrefs.persist.rehydrate(); useStage.getState().update(); const up = () => useStage.getState().update(); addEventListener("resize", up); addEventListener("orientationchange", up);
    const gl = new URLSearchParams(location.search).get("webgl") !== "0" && hasWebGL(); useUI.getState().set({ webgl: gl, ...(gl ? {} : { ready: true }) });
    apply(location.pathname, location.search); const un = syncRoute(); startMarket(() => { const f = useUI.getState().focus; return f === "market" || !!osStores.ipad.getState().wins.stocks?.shown || !!osStores.iphone.getState().wins.stocks?.shown; }); setOn(true);
    const vis = () => { if (!document.hidden) wake.fn(); }; document.addEventListener("visibilitychange", vis);
    const jump = (e: Event) => { const d = (e as CustomEvent).detail, k = useStage.getState().stage?.phone ? "iphone" : "ipad"; osStores[k].getState().open(d.app, d.params); useUI.getState().setFocus(k); }; addEventListener("wx-open", jump);
    return () => { un(); removeEventListener("resize", up); removeEventListener("orientationchange", up); document.removeEventListener("visibilitychange", vis); removeEventListener("wx-open", jump); };
  }, []);
  useEffect(() => { document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; }, [lang]);

  // the AirPods: walking up to the case starts the sequence; walking away mid-way undoes it
  useEffect(() => {
    const focus = useUI.getState().focus; // read live: the address bar may have moved it since this render
    if (focus === "airpods" && (usePods.getState().state === "idle" || usePods.getState().state === "returning")) connect(matchMedia("(prefers-reduced-motion: reduce)").matches || usePrefs.getState().motion === "reduced" || webgl === false);
    if (focus !== "airpods" && usePods.getState().state === "playing") disconnect(3); wake.fn();
  }, [focus, webgl]);
  useEffect(() => { if (webgl !== false) return; const pod = usePods.getState().state; if (pod === "playing") { pods.t = 1; usePods.getState().set("connected"); } if (pod === "returning") { pods.t = 0; usePods.getState().set("idle"); } }, [pod, webgl]);
  const was = useRef(pod);
  useEffect(() => {
    if (pod === "connected") feedback("connect");
    // once the earbud is back and the lid is shut, step away from the case
    if (pod === "idle" && was.current === "returning" && useUI.getState().focus === "airpods") useUI.getState().setFocus("desk"); was.current = pod;
  }, [pod]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const ui = useUI.getState(), S = ui.focus === "ipad" || ui.focus === "iphone" ? osStores[ui.focus].getState() : null;
      if (e.key === "Escape") {
        if (ui.work) return ui.set({ work: false }); if (S?.overlay) return S.setOverlay(null); if (S && Object.values(S.wins).some((w) => w!.shown)) { const f = Object.values(S.wins).filter((w) => w!.shown).sort((a, b) => b!.z - a!.z)[0]!; return S.hide(f.id); }
        if (ui.focus !== "desk") return ui.setFocus("desk"); const top = [...ui.spatial].sort((a, b) => b.z - a.z)[0]; if (top) ui.closeSpatial(top.id);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); const f = S ? ui.focus as "ipad" : useStage.getState().stage?.phone ? "iphone" : "ipad"; if (!S) ui.setFocus(f); osStores[f].getState().setOverlay("spotlight"); }
    }; addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);

  const go = (f: Focus) => useUI.getState().setFocus(f), leave = () => { useAudio.getState().pause(); disconnect(); };
  const phone = !!stage?.phone, vw = stage?.vw ?? 0, vh = stage?.vh ?? 0, inDevice = focus === "ipad" || focus === "iphone", inApp = useFront(focus), settledFull = inDevice && !!stage?.full && (focus === "ipad" || phone);
  const objects: [Focus, string][] = [...(phone ? [] : [["ipad", t("Open the iPad", "打开 iPad")] as [Focus, string]]), ["iphone", t("Open the iPhone", "打开 iPhone")], ["airpods", t("Open the AirPods", "打开 AirPods")], ["market", t("Open the market display", "打开行情显示器")]];
  const short = vh < 500, mk = { w: Math.min(980, vw - (short ? 110 : phone ? 20 : 80)), h: Math.min(660, vh - (short ? 76 : 150)) }, au = short ? { w: Math.min(600, vw - 60), h: Math.min(280, vh - 80) } : { w: Math.min(330, vw - 20), h: Math.min(480, vh - (phone ? 124 : 110)) };

  return (
    <div className="stage" data-focus={focus} data-ready={ready} data-layout={stage?.layout} data-phone={phone || undefined} data-fallback={webgl === false || undefined}>
      <h1 className="sr">{site.person.name}. {t("An interactive desk. Use Quick View for a plain summary.", "交互式书桌。使用“快速浏览”可查看简明介绍。")}</h1>
      <nav className="sr-nav" aria-label={t("Objects on the desk", "桌上的物品")} hidden={focus !== "desk" || work}>{objects.map(([f, l]) => <button key={f} onClick={() => go(f)}>{l}</button>)}</nav>
      {/* everything on the physical displays sits under the canvas and shows through its glass */}
      {on && stage && <div className="under" inert={work || undefined}>
        {inDevice && <button className="outside" aria-label={t("Back to the desk", "返回桌面")} tabIndex={-1} onClick={() => go("desk")} />}
        {!phone && <div className="slot3" data-on={focus === "ipad"} data-show={webgl !== false || focus === "ipad"}><Device kind="ipad" w={focus === "ipad" ? stage.dom.ipad.fw : stage.dom.ipad.w} h={focus === "ipad" ? stage.dom.ipad.fh : stage.dom.ipad.h} /></div>}
        <div className="slot3" data-on={focus === "iphone"} data-show={webgl !== false || focus === "iphone"}><Device kind="iphone" w={focus === "iphone" ? stage.dom.iphone.fw : stage.dom.iphone.w} h={focus === "iphone" ? stage.dom.iphone.fh : stage.dom.iphone.h} /></div>
        {webgl !== false && <div className="slot3" inert><div className="mon-wrap" ref={(n) => { screens.monitor = n; }}><MonitorScreen /></div></div>}
      </div>}
      {webgl && <Scene />}
      {webgl === false && <Flat />}
      <div id="hover-label" className="hover-label glass-lite" aria-hidden="true" />

      <AnimatePresence>
        {ready && !touched && focus === "desk" && !work && <motion.p key="hint" className="hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.7, duration: 0.6 }}>{t("Tap a device to explore.", "点按设备开始探索。")}</motion.p>}
        {focus === "desk" && !work && <motion.button key="quick" className="quick glass-lite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => useUI.getState().set({ work: true, touched: true })}>{t("Just the work", "只看作品")}</motion.button>}
        {focus !== "desk" && !work && !(settledFull && inApp) && !(short && (focus === "market" || pod === "connected")) && <motion.button key="back" className="to-desk glass-lite" data-full={settledFull} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }} exit={{ opacity: 0 }} onClick={() => go("desk")} aria-label={t("Back to the desk", "返回桌面")}><ChevronDown /><span>{t("Desk", "桌面")}</span></motion.button>}
        {focus === "airpods" && pod === "playing" && <motion.button key="skip" className="skip glass-lite" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0 }} onClick={() => { pods.speed = 12; wake.fn(); }}>{t("Skip", "跳过")}</motion.button>}
      </AnimatePresence>

      {stage && focus === "market" && <Panel key={`mk${vw}${vh}`} id="market" className="flush" label={t("Markets", "行情")} x={(vw - mk.w) / 2} y={short ? 14 : Math.max(phone ? 58 : 26, (vh - mk.h) / 2 - 22)} w={mk.w} h={mk.h} delay={0.45} onClose={() => go("desk")} onReturn={phone ? undefined : () => { osStores.ipad.getState().open("stocks"); go("ipad"); }} returnLabel={t("Open on iPad", "在 iPad 上打开")}><Guard name="Stocks"><Stocks host="space" /></Guard></Panel>}
      {stage && focus === "airpods" && pod === "connected" && <Panel key={`ap${vw}${vh}`} id="audio" label={t("Audio", "音频")} x={phone ? (vw - au.w) / 2 : Math.min(vw - 380, vw * 0.56)} y={short ? 14 : Math.max(phone ? 60 : 20, (vh - au.h) / 2 - 20)} w={au.w} h={au.h} onClose={() => go("desk")}><AudioPanel onDisconnect={leave} /></Panel>}
      {stage && spatial.filter((s) => !s.min && focus === "desk").map((s) => { const V = apps[s.id].view, rank = spatial.filter((o) => o.z > s.z).length; return <Panel key={s.id} id={s.id} className="flush" label={t.l(apps[s.id].name)} x={s.x} y={s.y} w={s.w} h={s.h} z={s.z} depth={rank} onFocus={() => rank && useUI.getState().raise(s.id)} onMove={(x, y) => useUI.getState().patchSpatial(s.id, { x, y })} onClose={() => useUI.getState().closeSpatial(s.id)} onMin={() => useUI.getState().patchSpatial(s.id, { min: true })} onReturn={() => { useUI.getState().closeSpatial(s.id); osStores.ipad.getState().open(s.id); go("ipad"); }} returnLabel={t("Return to iPad", "放回 iPad")}><Guard name={t.l(apps[s.id].name)}><V host="space" /></Guard></Panel>; })}
      {focus === "desk" && spatial.some((s) => s.min) && <div className="shelf glass-lite">{spatial.filter((s) => s.min).map((s) => <button key={s.id} aria-label={`${t("Restore", "恢复")} ${t.l(apps[s.id].name)}`} onClick={() => useUI.getState().raise(s.id)}><AppIcon id={s.id} size={40} /></button>)}</div>}
      {banner && !inDevice && <div className="toast glass-lite" role="status"><b>{banner.title}</b>{banner.body && <span>{banner.body}</span>}</div>}
      <AnimatePresence>{work && <motion.div className="work-wrap" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ type: "spring", stiffness: 260, damping: 32 }}><Work onClose={() => useUI.getState().set({ work: false })} /></motion.div>}</AnimatePresence>
    </div>
  );

  /** No WebGL: a still of the same desk, with the same objects to press. */
  function Flat() {
    const L = stage?.layout ?? "wide"; if (inDevice) return null;
    return <div className="flat">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/img/poster-${L}.webp`} alt={t("A white desk with an iPad, an iPhone, AirPods and a small market display", "白色书桌，上面有 iPad、iPhone、AirPods 和小型行情显示器")} /><div className="flat-nav">{objects.map(([f, l]) => <button key={f} className="btn" onClick={() => go(f)}>{l}</button>)}</div></div>;
  }
}
