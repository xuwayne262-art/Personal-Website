"use client";
import { apps, visible } from "@/os/registry";
import { frontApp, osStores } from "@/store/os";
import { alone, reducedNow, useUI, type AppId, type Focus } from "@/store/ui";
import { useStage, pods, usePods } from "@/scene/stage";

/** The address bar follows the desk: / , /ipad/stocks , /iphone , /market , /airpods , /work */
const pathNow = () => {
  const u = useUI.getState(); if (u.work) return "/work"; if (u.focus === "desk") return "/"; if (u.focus === "market" || u.focus === "airpods" || alone(u.focus)) return `/${u.focus}`;
  const a = frontApp(osStores[u.focus].getState()); return `/${u.focus}${a ? `/${a}` : ""}`;
};
let applying = false;
export function apply(path: string, search = "") {
  const [a, b] = path.split("/").filter(Boolean), ui = useUI.getState(); applying = true;
  try {
    if (a === "work") { ui.set({ work: true }); return; }
    ui.set({ work: false }); let f = (["ipad", "iphone", "market", "airpods", "car", "rocket", "pencil"].includes(a) ? a : "desk") as Focus; if (f === "ipad" && useStage.getState().stage?.phone) f = "iphone"; if ((f === "pencil" || f === "rocket") && useStage.getState().stage?.phone) f = "desk";
    if (f === "ipad" || f === "iphone") { const S = osStores[f].getState(); if (b && b in apps && visible(b as AppId)) { const q = Object.fromEntries(new URLSearchParams(search)); if (frontApp(S) !== b || Object.keys(q).length) S.open(b as AppId, Object.keys(q).length ? q : undefined); } else if (frontApp(S)) S.home(); }
    if (f !== ui.focus) { if (f === "desk") useUI.setState({ focus: f, gadgets: [] }); else ui.setFocus(f); }
    if (f === "airpods" && usePods.getState().state === "idle") connect();
  } finally { applying = false; }
}
export function connect(instant = reducedNow()) { usePods.getState().set("playing"); pods.speed = instant ? 40 : 1; pods.dir = 1; }
export function disconnect(speed = 1.25) { usePods.getState().set("returning"); pods.speed = speed; pods.dir = -1; }
export function syncRoute() {
  const push = () => { if (applying) return; const p = pathNow(); if (location.pathname !== p) history.pushState(null, "", p); document.title = title(p); };
  const un = [useUI.subscribe(push), osStores.ipad.subscribe(push), osStores.iphone.subscribe(push)], pop = () => apply(location.pathname, location.search);
  addEventListener("popstate", pop); return () => { un.forEach((f) => f()); removeEventListener("popstate", pop); };
}
const title = (p: string) => { const b = p.split("/")[2] as AppId; return b && apps[b] ? `${apps[b].name.en} — Wayne Xu` : p === "/work" ? "Quick View — Wayne Xu" : "Wayne Xu"; };
