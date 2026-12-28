"use client";
import dynamic from "next/dynamic";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ChevronDown, Moon, Smartphone, Sun, Tablet } from "lucide-react";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { site } from "@/config/site";
import { startMarket } from "@/lib/market";
import { feedback } from "@/lib/sound";
import { apply, connect, disconnect, syncRoute } from "@/lib/route";
import { Device } from "@/os/Device";
import { apps, preload } from "@/os/registry";
import { AppIcon } from "@/os/icons";
import { Guard } from "@/os/Window";
import { MonitorScreen } from "@/apps/market-ui";
import { frontApp, handOff, osStores } from "@/store/os";
import { pods, screens, usePods, useStage, wake } from "@/scene/stage";
import { alone, usePrefs, useT, useUI, type Focus } from "@/store/ui";
import { Panel } from "@/spatial/Panel";
import { CarCard } from "@/spatial/CarCard";
import { Gadgets } from "@/spatial/Gadgets";
import { PencilCard } from "@/spatial/PencilCard";
import { RocketCard } from "@/spatial/RocketCard";
import { Work } from "@/spatial/Work";
import { asset } from "@/lib/asset";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });
const flat = () => useUI.getState().set({ webgl: false, ready: true });
class Safe extends Component<{ children: ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } componentDidCatch() { flat(); } render() { return this.state.bad ? null : this.props.children; } }
const hasWebGL = () => { try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); if (!g) return false; g.getExtension("WEBGL_lose_context")?.loseContext(); return true; } catch { return false; } };

/** True while an app is open on the device in hand. */
const useFront = (f: Focus) => { const a = osStores.ipad((s) => !!frontApp(s) || !!s.overlay), b = osStores.iphone((s) => !!frontApp(s) || !!s.overlay); return f === "ipad" ? a : f === "iphone" && b; };

export default function Experience() {
  const t = useT(), { focus, night, touched, work, ready, webgl, spatial, gadgets, banner } = useUI(), stage = useStage((s) => s.stage), pod = usePods((s) => s.state), lang = usePrefs((s) => s.lang), calm = usePrefs((s) => s.motion), [on, setOn] = useState(false);

  useEffect(() => {
    usePrefs.persist?.rehydrate(); useStage.getState().update(); const up = () => useStage.getState().update(); addEventListener("resize", up); addEventListener("orientationchange", up);
    const gl = new URLSearchParams(location.search).get("webgl") !== "0" && hasWebGL(); useUI.getState().set({ webgl: gl, ...(gl ? {} : { ready: true }) });
    apply(location.pathname, location.search); const un = syncRoute(); startMarket(() => { const u = useUI.getState(); return u.focus !== "desk" || u.work || !u.ready || u.gadgets.includes("market"); }); setOn(true);
    const vis = () => { if (!document.hidden) wake.fn(); }; document.addEventListener("visibilitychange", vis);
    const jump = (e: Event) => { const d = (e as CustomEvent).detail, k = useStage.getState().stage?.phone ? "iphone" : "ipad"; osStores[k].getState().open(d.app, d.params); useUI.getState().setFocus(k); }; addEventListener("wx-open", jump);
    return () => { un(); removeEventListener("resize", up); removeEventListener("orientationchange", up); document.removeEventListener("visibilitychange", vis); removeEventListener("wx-open", jump); };
  }, []);
  useEffect(() => { if (!webgl || ready) return; const id = setTimeout(flat, 20000); return () => clearTimeout(id); }, [webgl, ready]);
  useEffect(() => { document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; }, [lang]);

  // the window changed shape: an iPad narrowed to a phone hands its app to the iPhone, and nothing floats off the edge
  useEffect(() => {
    if (!stage) return; const ui = useUI.getState(), S = osStores.ipad.getState(), { fw, fh } = stage.dom.ipad, fit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    if (stage.phone) { if (ui.focus === "ipad") handOff("ipad"); else if (ui.focus === "rocket" || ui.focus === "pencil") ui.setFocus("desk"); }
    for (const w of Object.values(S.wins)) { const r = w!.rect; if (w!.mode !== "float" || !r) continue; const n = { ...r, w: Math.min(r.w, fw), h: Math.min(r.h, fh - 26) }; n.x = fit(r.x, 90 - n.w, fw - 90); n.y = fit(r.y, 26, fh - 70); if (n.x !== r.x || n.y !== r.y || n.w !== r.w || n.h !== r.h) S.setMode(w!.id, "float", n); }
    for (const p of ui.spatial) { const w = Math.min(p.w, stage.vw - 24), h = Math.min(p.h, stage.vh - 90), x = fit(p.x, 80 - w, stage.vw - 80), y = fit(p.y, 12, Math.max(12, stage.vh - h - 60)); if (x !== p.x || y !== p.y || w !== p.w || h !== p.h) ui.patchSpatial(p.id, { x, y, w, h }); }
  }, [stage]);

  // fetch every app's code once the desk has settled, so the first tap on an icon opens the app and not a blank window
  useEffect(() => { if (!ready) return; const id = setTimeout(preload, 1200); return () => clearTimeout(id); }, [ready]);

  // the AirPods: walking up to the case starts the sequence; walking away mid-way undoes it
  useEffect(() => {
    const focus = useUI.getState().focus; // read live: the address bar may have moved it since this render
    if (focus === "airpods" && (usePods.getState().state === "idle" || usePods.getState().state === "returning")) connect(matchMedia("(prefers-reduced-motion: reduce)").matches || usePrefs.getState().motion === "reduced" || webgl === false);
    if (focus !== "airpods" && usePods.getState().state === "playing") { disconnect(3); useUI.getState().dropGadget("audio"); } wake.fn();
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
        if (e.defaultPrevented) return;
        if (ui.work) return ui.set({ work: false }); if (S?.overlay) return S.setOverlay(null); if (S && Object.values(S.wins).some((w) => w!.shown)) { const f = Object.values(S.wins).filter((w) => w!.shown).sort((a, b) => b!.z - a!.z)[0]!; return S.hide(f.id); }
        const last = ui.gadgets.at(-1); if (last && !S && !alone(ui.focus) && usePods.getState().state !== "playing") return ui.dropGadget(last);
        if (ui.focus !== "desk") return ui.setFocus("desk"); const top = [...ui.spatial].sort((a, b) => b.z - a.z)[0]; if (top) ui.closeSpatial(top.id);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); const f = S ? ui.focus as "ipad" : useStage.getState().stage?.phone ? "iphone" : "ipad"; if (!S) ui.setFocus(f); osStores[f].getState().setOverlay("spotlight"); }
    }; addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);

  const go = (f: Focus) => useUI.getState().setFocus(f), leave = () => { useUI.setState({ gadgets: useUI.getState().gadgets.filter((g) => g !== "audio") }); disconnect(); }, clear = () => { useUI.setState({ gadgets: [] }); go("desk"); };
  const phone = !!stage?.phone, vw = stage?.vw ?? 0, vh = stage?.vh ?? 0, inDevice = focus === "ipad" || focus === "iphone", inApp = useFront(focus), settledFull = inDevice && !!stage?.full && (focus === "ipad" || phone);
  const objects: [Focus, string][] = [...(phone ? [] : [["ipad", t("Open the iPad", "打开 iPad")] as [Focus, string]]), ["iphone", t("Open the iPhone", "打开 iPhone")], ["airpods", t("Open the AirPods", "打开 AirPods")], ["market", t("Open the market display", "打开行情显示器")], ["car", t("Look at the Ferrari F40", "看看法拉利 F40")], ...(phone ? [] : [["rocket", t("Launch the Starship", "发射星舰")], ["pencil", t("Draw on the desk", "在桌面上画画")]] as [Focus, string][])];
  const short = vh < 500, panels = gadgets.some((g) => g !== "audio" || pod === "connected");

  return (
    <MotionConfig reducedMotion={calm === "reduced" ? "always" : "user"}><div className="stage" data-focus={focus} data-ready={ready || work} data-layout={stage?.layout} data-night={(night && webgl !== false) || undefined} data-phone={phone || undefined} data-fallback={webgl === false || undefined}>
      <h1 className="sr">{site.person.name}. {t("An interactive desk. Use “Just the work” for a plain summary.", "交互式书桌。点按“只看作品”可查看简明介绍。")}</h1>
      <nav className="sr-nav" aria-label={t("Objects on the desk", "桌上的物品")} hidden={focus !== "desk" || work}>{objects.map(([f, l]) => <button key={f} onClick={() => go(f)}>{l}</button>)}</nav>
      {/* everything on the physical displays sits under the canvas and shows through its glass */}
      {on && stage && <div className="under" inert={work || undefined}>
        {inDevice && <button className="outside" aria-label={t("Back to the desk", "返回桌面")} tabIndex={-1} onClick={() => go("desk")} />}
        {!phone && <div className="slot3" data-on={focus === "ipad"} data-show={webgl !== false || focus === "ipad"}><Device kind="ipad" w={focus === "ipad" || stage.dom.ipad.keep ? stage.dom.ipad.fw : stage.dom.ipad.w} h={focus === "ipad" || stage.dom.ipad.keep ? stage.dom.ipad.fh : stage.dom.ipad.h} /></div>}
        <div className="slot3" data-on={focus === "iphone"} data-show={webgl !== false || focus === "iphone"}><Device kind="iphone" w={focus === "iphone" || stage.dom.iphone.keep ? stage.dom.iphone.fw : stage.dom.iphone.w} h={focus === "iphone" || stage.dom.iphone.keep ? stage.dom.iphone.fh : stage.dom.iphone.h} /></div>
        {webgl !== false && <div className="slot3" inert><div className="mon-wrap" ref={(n) => { screens.monitor = n; }}><MonitorScreen /></div></div>}
      </div>}
      {webgl && <Safe><Scene /></Safe>}
      {webgl === false && <Flat />}
      <div id="hover-label" className="hover-label glass-lite" aria-hidden="true" />

      <AnimatePresence>
        {ready && !touched && focus === "desk" && !work && <motion.p key="hint" className="hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.7, duration: 0.6 }}>{t("Tap anything on the desk.", "点按桌上的任意物品。")}</motion.p>}
        {ready && focus === "desk" && !work && !panels && <motion.p key="name" className="name" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><b>{site.person.name}</b><span>{phone ? t("Built UCSDPlans", "UCSDPlans 作者") : t.l(site.person.role)}</span></motion.p>}
        {focus === "desk" && !work && !panels && <motion.button key="quick" className="quick glass-lite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => useUI.getState().set({ work: true, touched: true })}>{t("Just the work", "只看作品")}</motion.button>}
        {(focus !== "desk" || panels) && !work && !(settledFull && inApp) && !(short && panels && !inDevice && !alone(focus)) && <motion.button key="back" className="to-desk glass-lite" data-panels={(panels && !inDevice && !alone(focus)) || undefined} data-full={settledFull} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }} exit={{ opacity: 0 }} onClick={() => (inDevice || alone(focus) ? go("desk") : clear())} aria-label={t("Back to the desk", "返回桌面")}><ChevronDown /><span>{t("Desk", "桌面")}</span></motion.button>}
        {inDevice && !phone && !work && !(settledFull && inApp) && <motion.button key="other" className="to-desk to-other glass-lite" data-full={settledFull} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.6 } }} exit={{ opacity: 0 }} onClick={() => handOff(focus)} aria-label={focus === "ipad" ? t("Switch to the iPhone", "切换到 iPhone") : t("Switch to the iPad", "切换到 iPad")}>{focus === "ipad" ? <Smartphone /> : <Tablet />}<span>{focus === "ipad" ? "iPhone" : "iPad"}</span></motion.button>}
        {focus === "airpods" && pod === "playing" && <motion.button key="skip" className="skip glass-lite" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.6 } }} exit={{ opacity: 0 }} onClick={() => { pods.speed = 12; wake.fn(); }}>{t("Skip", "跳过")}</motion.button>}
        {focus === "rocket" && <RocketCard key="rocket" />}
        {focus === "car" && <CarCard key="car" />}
        {focus === "pencil" && <PencilCard key="pencil" />}
        {webgl && ready && !work && (focus === "desk" ? !panels : alone(focus)) && <motion.button key="lights" className="lights glass-lite" data-solo={focus !== "desk" || undefined} aria-pressed={night} aria-label={night ? t("Turn the lights up", "开灯") : t("Turn the lights down", "关灯")} title={night ? t("Turn the lights up", "开灯") : t("Turn the lights down", "关灯")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { feedback(); useUI.getState().set({ night: !night }); }}>{night ? <Sun /> : <Moon />}</motion.button>}
      </AnimatePresence>

      {on && stage && <Gadgets stage={stage} onDisconnect={leave} />}
      {stage && spatial.filter((s) => !s.min && !inDevice && !alone(focus) && pod !== "playing").map((s) => { const V = apps[s.id].view, rank = spatial.filter((o) => o.z > s.z).length; return <Panel key={s.id} id={s.id} dense={spatial.length > 1} className="flush" label={t.l(apps[s.id].name)} x={s.x} y={s.y} w={s.w} h={s.h} z={s.z} depth={rank} onFocus={() => rank && useUI.getState().raise(s.id)} onMove={(x, y) => useUI.getState().patchSpatial(s.id, { x, y })} onClose={() => useUI.getState().closeSpatial(s.id)} onMin={() => useUI.getState().patchSpatial(s.id, { min: true })} onReturn={() => { useUI.getState().closeSpatial(s.id); osStores.ipad.getState().open(s.id); go("ipad"); }} returnLabel={t("Return to iPad", "放回 iPad")}><Guard name={t.l(apps[s.id].name)}><V host="space" /></Guard></Panel>; })}
      {focus === "desk" && !panels && spatial.some((s) => s.min) && <div className="shelf glass-lite">{spatial.filter((s) => s.min).map((s) => <button key={s.id} aria-label={`${t("Restore", "恢复")} ${t.l(apps[s.id].name)}`} onClick={() => useUI.getState().raise(s.id)}><AppIcon id={s.id} size={40} /></button>)}</div>}
      {banner && !inDevice && <div className="toast glass-lite" role="status"><b>{banner.title}</b>{banner.body && <span>{banner.body}</span>}</div>}
      <AnimatePresence>{work && <motion.div className="work-wrap" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ type: "spring", stiffness: 260, damping: 32 }}><Work onClose={() => useUI.getState().set({ work: false })} /></motion.div>}</AnimatePresence>
    </div></MotionConfig>
  );

  /** No WebGL: a still of the same desk, with the same objects to press. */
  function Flat() {
    const L = stage?.layout ?? "wide"; if (inDevice) return null;
    return <div className="flat">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={asset(`/img/poster-${L}.webp`)} alt={t("A white desk with an iPad, an iPhone, AirPods and a small market display", "白色书桌，上面有 iPad、iPhone、AirPods 和小型行情显示器")} /><div className="flat-nav">{objects.map(([f, l]) => <button key={f} className="btn" onClick={() => go(f)}>{l}</button>)}</div></div>;
  }
}
