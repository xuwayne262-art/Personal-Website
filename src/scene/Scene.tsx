"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { reducedNow, usePrefs, useUI, type Focus } from "@/store/ui";
import { DESK, VIEWS, casePose, deskPose, devicePose, listenPose, marketPose, screenFrame, writePose, type Pose, type Stage } from "./rig";
import { BUD_X, HINGE_Z, SEAM, SCREENS, layoutOf, place, type LayoutName } from "./placement";
import { NIGHT, PAPER, REACH, deskMaterial, dusk, glow, grounded, lamplight, materials, screenMaterial, studio } from "./materials";
import lights from "./lights.json";
import { Car, useCar } from "./car";
import { Pencil, pad, setPencil } from "./pencil";
import { glassRects, pods, screens, useGlass, usePods, useStage, wake } from "./stage";
import { ROCKET_STAGES, flight, launch, makeRocket, onFlight, rocketView, useFlight, type Rocket } from "./rocket";
import { SoftFocus } from "./softFocus";
import { asset } from "@/lib/asset";

const cap = { dpr: 2 }; // the sharpness this machine can keep up with; survives a re-render of <Canvas>
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** A sprung hinge: leaves gently, runs a few degrees past, and settles. */
const hinge = (x: number) => (x >= 1 ? 1 : 1 - Math.exp(-6 * x) * (Math.cos(7 * x) + (6 / 7) * Math.sin(7 * x)));
const ease5 = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const smooth = (x: number) => x * x * (3 - 2 * x);

const LABEL = { ipad: ["iPad", "iPad"], iphone: ["iPhone", "iPhone"], monitor: ["Markets", "行情"], airpods: ["AirPods Pro", "AirPods Pro"], car: ["Ferrari F40, drag to drive", "法拉利 F40，拖动驾驶"], rocket: ["Starship", "星舰"], pencil: ["Pick up the pencil", "拿起铅笔"] } as const;
type Hit = keyof typeof LABEL;

export default function Scene() {
  const quality = usePrefs((s) => s.quality), focus = useUI((s) => s.focus), stage = useStage((s) => s.stage);
  const low = quality === "low" || (quality === "auto" && typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 4) <= 2);
  const dpr = typeof window === "undefined" ? 1 : Math.min(devicePixelRatio || 1, low ? 1 : 2, cap.dpr);
  const inDevice = focus === "ipad" || focus === "iphone";
  return (
    <Canvas className="scene" frameloop="demand" dpr={dpr} aria-hidden="true"
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", premultipliedAlpha: true, toneMapping: THREE.NeutralToneMapping }}
      camera={{ fov: 24, near: 0.5, far: 900 }} style={{ pointerEvents: inDevice ? "none" : "auto" }}
      onCreated={({ gl }) => gl.setClearColor(PAPER, 1)}>
      {stage && <World low={low} />}
    </Canvas>
  );
}

function World({ low }: { low: boolean }) {
  const { gl, scene, camera, invalidate, setDpr } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const stage = useStage((s) => s.stage)!;
  const kit = useMemo(() => {
    const root = new THREE.Group(), gain = { ipad: { value: 0.3 }, iphone: { value: 0.3 }, monitor: { value: 0.28 } };
    const mats = materials(); const plain = grounded(new THREE.MeshPhysicalMaterial().copy(mats.white)); plain.vertexColors = false;
    const g = Object.fromEntries(["ipad", "ipad_stand", "iphone", "iphone_stand", "monitor", "monitor_stand", "pencil", "airpods", "car", "rocket"].map((n) => { const o = new THREE.Group(); o.name = n; o.matrixAutoUpdate = false; root.add(o); return [n, o]; }));
    const lid = new THREE.Group(), lidIn = new THREE.Group(); lid.position.set(0, SEAM, HINGE_Z); lidIn.position.set(0, -SEAM, -HINGE_Z); lid.add(lidIn);
    const buds = { l: new THREE.Group(), r: new THREE.Group() };
    g.airpods.add(lid, buds.l, buds.r); buds.l.position.set(-BUD_X, 1, 0); buds.r.position.set(BUD_X, 1, 0);
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); desk.renderOrder = -1; root.add(desk);
    const hits: THREE.Mesh[] = [];
    const hit = (n: Hit, parent: THREE.Object3D, w: number, h: number, d: number, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.name = n; m.position.y = y; parent.add(m); hits.push(m); };
    hit("ipad", g.ipad, 29, 22.4, 1); hit("iphone", g.iphone, 7.6, 15.4, 1.2); hit("monitor", g.monitor, 18.2, 12, 1.6); hit("monitor", g.monitor_stand, 9.5, 6, 7, 2.5); hit("airpods", g.airpods, 7, 5.6, 3.4); hit("car", g.car, 27.4, 8.2, 14.4, 4); hit("rocket", g.rocket, 12.6, 31, 8, 14.6); hit("pencil", g.pencil, 17, 1.4, 2.2);
    const pencil = new Pencil(g.pencil, root); setPencil(pencil);
    return { car: new Car(g.car), pencil, root, g, lid, lidIn, buds, desk, mats, plain, gain, hits, rocket: null as Rocket | null, lips: [] as THREE.BufferGeometry[], tex: {} as Partial<Record<LayoutName, THREE.Texture[]>>, stages: [] as THREE.Object3D[] };
  }, []);
  const st = useRef({ key: "" as string, from: null as Pose | null, p: 1, dur: 1.15, px: 0, py: 0, tx: 0, ty: 0, f: { ipad: 0, iphone: 0 }, idle: 0, slow: 0, n: 0, az: 0.35, el: 0.27, taz: 0.35, tel: 0.27, zoom: 1, tzoom: 1, arc: 0, was: "" as string, seat: "" as string, night: 0, room: null as null | { day: THREE.Texture; dark: THREE.WebGLRenderTarget | null }, auto: false, hover: null as Hit | null, layout: "" as string, loaded: false });

  useEffect(() => { useGlass.setState({ on: !low }); return () => useGlass.setState({ on: false }); }, [low]);
  // studio light
  useEffect(() => { const rt = studio(gl); scene.environment = rt.texture; scene.environmentIntensity = 0.92; st.current.room = { day: rt.texture, dark: null }; wake.fn = () => invalidate(); onFlight(() => invalidate()); return () => { scene.environment = null; st.current.room?.dark?.dispose(); st.current.room = null; rt.dispose(); wake.fn = () => {}; }; }, [gl, scene, invalidate]);
  // iOS takes the context away in the background. three.js uploads its own files again, but the studio light was painted on the lost GPU: paint it again.
  useEffect(() => {
    const c = gl.domElement; let late: ReturnType<typeof setTimeout> | undefined;
    const giveUp = () => { clearTimeout(late); if (!gl.getContext().isContextLost()) return; if (document.hidden) return; late = setTimeout(() => gl.getContext().isContextLost() && !document.hidden && useUI.getState().set({ webgl: false, ready: true }), 5000); };
    const back = () => { clearTimeout(late); const s = st.current, rt = studio(gl); s.room = { day: rt.texture, dark: null }; scene.environment = rt.texture; s.night = s.night >= 0.5 ? 0.999 : 0.001; invalidate(); };
    c.addEventListener("webglcontextlost", giveUp); c.addEventListener("webglcontextrestored", back); document.addEventListener("visibilitychange", giveUp);
    return () => { clearTimeout(late); c.removeEventListener("webglcontextlost", giveUp); c.removeEventListener("webglcontextrestored", back); document.removeEventListener("visibilitychange", giveUp); };
  }, [gl, scene, invalidate]);

  // geometry
  const fetchRocket = useRef<(() => Promise<void> | undefined) | null>(null);
  useEffect(() => {
    let live = true; const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    // a phone's desk has no rocket on it, so a phone never downloads one
    let asked: Promise<void> | undefined; fetchRocket.current = () => asked ??= new Promise((done) => {
      loader.load(asset("/models/rocket.glb"), (r) => { if (!live) return; kit.rocket = makeRocket(r.scene, kit.g.rocket); kit.stages = ["booster", "ship"].flatMap((n) => kit.g.rocket.getObjectByName(n) ?? []); const seen = new Set<THREE.Material>(); kit.g.rocket.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial; if (m?.isMeshPhysicalMaterial && !seen.has(m)) { seen.add(m); grounded(m, REACH.rocket, 0.8, o.parent!.name === "pad" && !Object.hasOwn(m, "customProgramCacheKey")); } }); invalidate(); done(); }, undefined, () => { asked = undefined; done(); });
    });
    loader.load(asset("/models/desk.glb"), (gltf) => {
      if (!live) return;
      for (const node of [...gltf.scene.children]) {
        const n = node.name, dev = n.split("_")[0] as "ipad" | "iphone" | "monitor";
        node.traverse((o) => {
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          const name = (m.material as THREE.Material).name; (m.material as THREE.Material).dispose();
          m.material = n.endsWith("_screen") ? screenMaterial(kit.gain[dev]) : name === "white" && !m.geometry.attributes.color ? kit.plain : kit.mats[name] ?? kit.plain;
        });
        if (n === "case_lid" || n === "case_base") seam(node, kit.lips);
        const parent = n.endsWith("_stand") ? kit.g[n] : ["ipad", "iphone", "monitor", "pencil"].includes(dev) ? kit.g[dev]
          : n === "case_lid" || n === "lid_hinge" ? kit.lidIn : n.startsWith("case_") ? kit.g.airpods : kit.buds[n.endsWith("_l") ? "l" : "r"];
        parent.add(node);
      }
      st.current.loaded = true; invalidate();
      // hold the poster until the first real frame is on the glass
      const late = new Promise((r) => setTimeout(r, 1500)), rocket = layoutOf(st.current.layout as LayoutName)?.rocket ? fetchRocket.current?.() : undefined;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        invalidate(); Promise.race([Promise.resolve(rocket), late]).then(() => { invalidate(); setTimeout(() => live && useUI.getState().set({ ready: true }), 60); });
        // the car is the one object nobody has to wait for
        loader.load(asset("/models/car.glb"), (car) => {
          if (!live) return;
          kit.car.attach(car.scene, kit.mats);
          invalidate();
        }, undefined, () => {});
        // compile the glass shader while nothing is moving, so the first panel opens without a hitch
        setTimeout(() => { if (!live || low) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), glassMaterial()); m.position.set(0, -50, 0); gl.compileAsync(m, cam, scene).finally(() => { m.geometry.dispose(); }); }, 900);
      }));
    }, undefined, () => live && useUI.getState().set({ webgl: false, ready: true }));
    return () => { live = false; kit.rocket?.dispose(); kit.car.dispose(); kit.pencil.dispose(); kit.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); Object.values(kit.mats).forEach((m) => m.dispose()); Object.values(kit.tex).flat().forEach((t) => t!.dispose()); };
  }, [kit, invalidate]);

  // arrange for this viewport
  useEffect(() => {
    const M = place(stage.layout);
    for (const [n, o] of Object.entries(kit.g)) { o.visible = !!M[n]; if (M[n]) { o.matrix.copy(M[n]); o.matrixWorldNeedsUpdate = true; } }
    kit.car.reset(stage); kit.pencil.reset(stage); if (st.current.loaded && M.rocket) fetchRocket.current?.();
    // where the lamp stands, which screens glow, and where the pencil lies
    const L = layoutOf(stage.layout), dirs = (["ipad", "iphone", "monitor"] as const).map((n) => { const c = L[n]; if (!c) return [0, 0, 1, 0]; const a = (c.yaw * Math.PI) / 180, flat = n === "iphone" && !c.stand, out = flat ? 0 : (n === "ipad" ? 9 : 6) * c.scale; return [c.pos[0] + Math.sin(a) * out, c.pos[2] + Math.cos(a) * out, (n === "ipad" ? 17 : n === "monitor" ? 12 : 8) * c.scale, n === "ipad" ? 0.2 : 0.13]; });
    glow.screens.value.forEach((v, i) => v.fromArray(dirs[i])); glow.heart.value.fromArray(lights.pool[stage.layout]);
    if (L.pencil) { const a = (L.pencil.yaw * Math.PI) / 180; glow.rest.value.set(L.pencil.pos[0], L.pencil.pos[2], Math.cos(a), -Math.sin(a)); }
    const [w, d, z] = DESK[stage.layout]; kit.desk.scale.set(w, 1, d); kit.desk.position.set(0, 0, z);
    // the lights the maps were baked under, for the shade of everything that moves
    { const q = lights.scale[stage.layout], at = (l: { pos: number[]; power: number }) => (l.power * l.pos[1]) / (Math.PI * Math.hypot(...l.pos) ** 3), sun = at(lights.key), [x, y, z] = lights.key.pos, [a, b] = lights.key.size; glow.sun.value.set(x * q, y * q, z * q, Math.sqrt((a * b) / Math.PI) * q); glow.share.value = sun / (sun + at(lights.fill) + Math.PI * lights.sky); glow.bulb.value.fromArray(lights.lamp[stage.layout]); }
    REACH.car.value = 0.9 * (L.car?.scale ?? 1); if (L.rocket) { const k = L.rocket.scale, foot = (y: number) => end.set(-4.1, y, 0).applyMatrix4(M.rocket); REACH.rocket.value = 0.9 * k; glow.mast.value[0].set(...foot(0).toArray(), 1.25 * k); glow.mast.value[1].set(...foot(28.5).toArray(), 0); }
    // both maps come together, so turning the lights down never waits for one
    let on = true; const use = ([day, night]: THREE.Texture[]) => { (kit.desk.material as THREE.Material).dispose(); const m = deskMaterial(day, night); m.uniforms.size.value.set(w, d); kit.desk.material = m; kit.desk.visible = true; invalidate(); };
    const have = kit.tex[stage.layout], load = (n: string) => new THREE.TextureLoader().loadAsync(asset(`/img/${n}-${stage.layout}.webp`)).then((t) => { t.format = THREE.RedFormat; t.anisotropy = 4; return t; }); if (have) use(have);
    else { kit.desk.visible = false; Promise.all([load("shadow"), load("night").catch(() => null)]).then(([a, b]) => { kit.tex[stage.layout] = b ? [a, b] : [a, a]; if (on) use(kit.tex[stage.layout]!); }, () => {}); }
    cam.fov = VIEWS[stage.layout].fov; cam.updateProjectionMatrix(); st.current.layout = stage.layout; invalidate(); return () => { on = false; };
  }, [stage, kit, cam, invalidate]);

  // pointer: parallax, hover label, selection
  useEffect(() => {
    const el = gl.domElement, ray = new THREE.Raycaster(), v = new THREE.Vector2(), label = document.getElementById("hover-label");
    const pick = (e: PointerEvent) => { v.set((e.clientX / stage.vw) * 2 - 1, 1 - (e.clientY / stage.vh) * 2); ray.setFromCamera(v, cam); return (ray.intersectObjects(kit.hits.filter((h) => h.parent!.visible), false)[0]?.object.name as Hit) ?? null; };
    const show = (h: Hit | null, e?: PointerEvent) => {
      const s = st.current; if (label) { if (h && e?.pointerType === "mouse") { label.textContent = LABEL[h][usePrefs.getState().lang === "zh" ? 1 : 0]; label.style.transform = `translate(${Math.min(e.clientX, stage.vw - label.offsetWidth - 22)}px,${Math.min(e.clientY, stage.vh - 52)}px)`; } label.dataset.on = String(!!h && e?.pointerType === "mouse"); }
      if (s.hover !== h) { s.hover = h; el.style.cursor = h ? "pointer" : "default"; }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !reducedNow()) { st.current.tx = (e.clientX / stage.vw) * 2 - 1; st.current.ty = (e.clientY / stage.vh) * 2 - 1; invalidate(); }
      if (e.target === el && useUI.getState().focus !== "car" && !writing() && !drive?.on) show(pick(e), e); else show(null);
    };
    let down: { x: number; y: number } | null = null, turn: { id: number; x: number; y: number; vx: number; t: number } | null = null;
    const swing = (dx: number, dy: number) => { const s = st.current; s.taz -= dx; s.tel = clamp(s.tel + dy, 0.07, 1.42); invalidate(); };
    const zoom = (k: number) => { const s = st.current; s.tzoom = clamp(s.tzoom * k, 0.75, 2.1); invalidate(); };
    // on the desk, a drag that starts on the car drives it; in the car view two fingers or the wheel come closer
    let drive: { id: number; on: boolean; t: number } | null = null; const fingers = new Map<number, { x: number; y: number }>(), floor = new THREE.Plane(), at = new THREE.Vector3();
    const ground = (e: { clientX: number; clientY: number }, y = 3 * kit.car.k) => { v.set((e.clientX / stage.vw) * 2 - 1, 1 - (e.clientY / stage.vh) * 2); ray.setFromCamera(v, cam); floor.set(new THREE.Vector3(0, 1, 0), -y); return ray.ray.intersectPlane(floor, at); };
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const wheel = (e: WheelEvent) => { if (useUI.getState().focus === "car") { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0014))); } };
    const steer = (e: PointerEvent) => {
      if (!drive || e.pointerId !== drive.id || !down) return; if (!drive.on && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return; const g = ground(e); if (!g) return;
      if (!drive.on) { drive.on = true; kit.car.grab(g.x, g.z); show(null); el.style.cursor = "grabbing"; } else kit.car.dragTo(g.x, g.z, Math.max(0.004, (e.timeStamp - drive.t) / 1000)); drive.t = e.timeStamp;
    };
    // with the pencil in hand the whole desk is paper
    let pen = -1; const writing = () => useUI.getState().focus === "pencil", force = (e: PointerEvent) => (e.pointerType === "pen" ? e.pressure : 0);
    const nib = (e: PointerEvent) => {
      if (!writing()) return; const all = e.type === "pointermove" && pen === e.pointerId ? (e.getCoalescedEvents?.() ?? []) : []; for (const q of all.length ? all : [e]) { const g = ground(q, 0); if (g) { if (pen === e.pointerId) kit.pencil.draw(g.x, g.z, force(e)); else if (pen < 0) kit.pencil.over(g.x, g.z); } }
    };
    const pd = (e: PointerEvent) => { if (e.button > 0) return; if (writing()) { if (pen < 0 && e.button === 0) { const g = ground(e, 0); if (g) { pen = e.pointerId; el.setPointerCapture(pen); kit.pencil.press(g.x, g.z, force(e)); } } return; } fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size > 1) { down = null; if (turn) turn.vx = 0; return; } if (useUI.getState().focus === "desk" && pick(e) === "car") { drive = { id: e.pointerId, on: false, t: e.timeStamp }; el.setPointerCapture(e.pointerId); } down = { x: e.clientX, y: e.clientY }; if (useUI.getState().focus === "car") { turn = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, t: e.timeStamp }; el.setPointerCapture(e.pointerId); el.style.cursor = "grabbing"; } };
    const pull = (e: PointerEvent) => { nib(e); steer(e); const f = fingers.get(e.pointerId); if (f) { const was = fingers.size === 2 ? spread() : 0; f.x = e.clientX; f.y = e.clientY; if (fingers.size === 2) { if (was && useUI.getState().focus === "car") zoom(spread() / was); if (turn) { turn.x = e.clientX; turn.y = e.clientY; } return; } } if (!turn || e.pointerId !== turn.id) return; const k = 4.4 / Math.min(stage.vw, 900), dx = (e.clientX - turn.x) * k, dt = Math.max(1, e.timeStamp - turn.t); turn.vx = turn.vx * 0.5 + (dx / dt) * 0.5; swing(dx, (e.clientY - turn.y) * k * 0.6); turn.x = e.clientX; turn.y = e.clientY; turn.t = e.timeStamp; };
    const drop = (e: PointerEvent) => { if (pen === e.pointerId) { pen = -1; kit.pencil.up(); } fingers.delete(e.pointerId); if (drive?.id === e.pointerId) { if (drive.on) { kit.car.release(e.timeStamp - drive.t > 90); down = null; el.style.cursor = "default"; } drive = null; } if (turn && e.pointerId === turn.id) { if (e.timeStamp - turn.t < 60) swing(turn.vx * 190, 0); turn = null; el.style.cursor = "grab"; } };
    const keys = (e: KeyboardEvent) => { if (useUI.getState().focus !== "car") return; const d = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, 0.14], ArrowDown: [0, -0.14] }[e.key]; if (d) { e.preventDefault(); swing(d[0], d[1]); } };
    const pu = (e: PointerEvent) => {
      if (e.button > 0 || writing() || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return; const h = pick(e), ui = useUI.getState(); show(null);
      if (ui.focus === "car") { const p = kit.car.partAt(ray); if (p) { if (p !== "body") useCar.getState().toggle(p); return; } }
      if (!h && ui.focus === "desk") return; if (e.pointerType !== "mouse") swallow();
      if (!h) { ui.setFocus("desk"); return; }
      if (h === "rocket" && ui.focus === "rocket") { launch(); return; }
      ui.setFocus(h === "monitor" ? "market" : h);
    };
    addEventListener("pointermove", move); el.addEventListener("pointerdown", pd); el.addEventListener("pointermove", pull); el.addEventListener("pointerup", drop); el.addEventListener("pointercancel", drop); el.addEventListener("pointerup", pu); addEventListener("keydown", keys); el.addEventListener("wheel", wheel, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); removeEventListener("keydown", keys); el.removeEventListener("pointermove", pull); el.removeEventListener("pointerup", drop); el.removeEventListener("pointercancel", drop); removeEventListener("pointermove", move); el.removeEventListener("pointerdown", pd); el.removeEventListener("pointerup", pu); };
  }, [gl, cam, kit, stage, invalidate]);

  const glass = useRef(new Map<string, { mesh: THREE.Mesh; key: string }>());
  const soft = useRef<SoftFocus | null>(null);
  useEffect(() => () => { soft.current?.dispose(); soft.current = null; }, []);
  const budPath = useMemo(() => makeBudPath(stage), [stage]);

  // wake on state changes
  const focus = useUI((s) => s.focus), pstate = usePods((s) => s.state), night = useUI((s) => s.night);
  useEffect(() => { invalidate(); }, [focus, pstate, night, invalidate]);

  useFrame((_, raw) => {
    const s = st.current, dt = clamp(raw, 0, 1 / 20), ui = useUI.getState(), reduced = reducedNow(); let busy = false;
    // ---- AirPods clock
    if (pods.dir) {
      pods.t = clamp(pods.t + (pods.dir * dt * pods.speed) / pods.seconds, 0, 1); busy = true;
      if (pods.t === 1 && pods.dir === 1) { pods.dir = 0; usePods.getState().set("connected"); }
      if (pods.t === 0 && pods.dir === -1) { pods.dir = 0; usePods.getState().set("idle"); }
    }
    // ---- Starship clock
    if (flight.on) {
      flight.T += dt * flight.speed; busy = true; if (flight.T >= flight.seconds) { flight.T = 0; flight.on = false; flight.speed = 1; }
      const n = flight.on ? ROCKET_STAGES.findLastIndex((x) => flight.T >= x[0]) : -1; if (useFlight.getState().stage !== n) useFlight.setState({ stage: n, flown: useFlight.getState().flown || !flight.on });
    }
    kit.rocket?.pose(flight.T, cam); for (let i = 0; i < kit.stages.length; i++) { const o = kit.stages[i]; rod(i, axle.compose(o.position, o.quaternion, o.scale).premultiply(kit.g.rocket.matrix), 1, 0, i ? 9.5 : 14.4, 0.9, o.visible && kit.g.rocket.visible ? 1 : 0); }
    // ---- camera
    s.px += (s.tx - s.px) * (1 - Math.exp(-dt * 4)); s.py += (s.ty - s.py) * (1 - Math.exp(-dt * 4));
    if (Math.abs(s.tx - s.px) + Math.abs(s.ty - s.py) > 0.002 && ui.focus === "desk") busy = true;
    const key = ui.focus + stage.layout + stage.vw + "x" + stage.vh;
    if (s.key !== key) {
      const resized = !s.key || s.was === ui.focus || s.seat !== stage.layout; s.seat = stage.layout;
      s.from = s.key ? { pos: cam.position.clone(), quat: cam.quaternion.clone() } : null; s.p = !s.from || resized || reduced ? 1 : 0; s.key = key;
      // straight from one device to the other: lean back a little on the way, so both are in view as they trade places
      const dev = (f: string) => f === "ipad" || f === "iphone"; s.arc = s.p === 0 && dev(ui.focus) && dev(s.was) && s.was !== ui.focus ? 1 : 0; s.was = ui.focus;
      s.dur = s.arc ? 1.3 : ui.focus === "airpods" ? 1.25 : 1.15; if (ui.focus === "car") { const b = kit.car.best(stage); s.az = s.taz = b.az; s.el = b.el; s.tel = Math.min(b.el, 0.3); s.zoom = s.tzoom = 1; }
    }
    if (s.p < 1) { s.p = Math.min(1, s.p + dt / s.dur); busy = true; }
    if (ui.focus === "car") { const k = 1 - Math.exp(-dt * 7); s.az += (s.taz - s.az) * k; const up = kit.car.clear(stage, s.az, s.tel, s.tzoom); s.el += (up - s.el) * k; s.zoom += (s.tzoom - s.zoom) * k; if (Math.abs(s.taz - s.az) + Math.abs(up - s.el) + Math.abs(s.tzoom - s.zoom) > 0.0012) busy = true; }
    if (kit.car.update(dt)) busy = true;
    kit.pencil.take(ui.focus === "pencil"); if (kit.pencil.update(dt)) busy = true; glow.held.value = kit.pencil.hold; rod(2, kit.g.pencil.matrix, 0, 8.3, -7.9, 0.44, kit.pencil.hold);
    // ---- the lights: the studio goes out, then a lamp comes on
    const late = ui.night ? 1 : 0; if (s.night !== late) {
      s.night = reduced ? late : clamp(s.night + Math.sign(late - s.night) * dt / 1.5, 0, 1); busy = true; const room = s.room, dark = s.night >= 0.5; if (room && dark && !room.dark) room.dark = lamplight(gl);
      if (room) scene.environment = dark ? room.dark!.texture : room.day; const up = smooth(span(s.night, 0.5, 1)); scene.environmentIntensity = dark ? 0.06 + 1.1 * up : lerp(0.92, 0.05, smooth(span(s.night, 0, 0.5)));
      dusk.value = smooth(span(s.night, 0, 0.5)); glow.lamp.value = up; gl.setClearColor(tone.lerpColors(PAPER, NIGHT, dusk.value), 1);
      // the car notices the dark
      if (late && s.night > 0.6 && !s.auto && !useCar.getState().open.lamps) { s.auto = true; useCar.getState().toggle("lamps"); } if (!late && s.auto) { s.auto = false; if (useCar.getState().open.lamps) useCar.getState().toggle("lamps"); }
    }
    { const c = kit.car, a = Math.cos(c.yaw), b = -Math.sin(c.yaw); glow.beam.value.set(c.x + a * 12.5 * c.k, c.z + b * 12.5 * c.k, a, b); glow.lit.value = c.light * dusk.value * 0.75;
      glow.car.value.set(c.x, c.z, a, b); glow.ride.value.set(c.lift / c.k, c.k, c.parts.length && kit.g.car.visible ? (30 * c.k + 1.4 * c.lift) ** 2 : 0); }
    const e = inOut(s.p), to = ui.focus === "car" ? kit.car.view(stage, s.az, s.el, s.zoom) : ui.focus === "rocket" ? rocketView(stage, flight.T, reduced) : ui.focus === "pencil" && pad(stage) ? writePose(stage, pad(stage)!) : target(ui.focus, stage, s.px, s.py, kit.buds.r);
    if (s.from && s.p < 1) { cam.position.lerpVectors(s.from.pos, to.pos, e); cam.quaternion.slerpQuaternions(s.from.quat, to.quat, e); if (s.arc) glance(cam, s.from, to, e); }
    else { cam.position.copy(to.pos); cam.quaternion.copy(to.quat); }
    // the earbud passes close to the lens; everywhere else a far near-plane keeps depth precise
    const near = ui.focus === "airpods" || s.p < 1 ? 0.5 : ui.focus === "car" ? 3 : 6; if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    for (const d of ["ipad", "iphone"] as const) {
      const goal = ui.focus === d ? 1 : 0, was = s.f[d]; s.f[d] = s.p >= 1 ? goal : goal ? Math.max(was, e) : Math.min(was, 1 - e);
      kit.gain[d].value = lerp(0.3, 0.18, s.f[d]);
    }
    // ---- live HTML on the physical screens
    for (const d of ["ipad", "iphone", "monitor"] as const) { const el = screens[d]; if (el) project(el, d, stage, cam, d === "monitor" ? 0 : s.f[d], s.p >= 1, ui.focus === d); }
    // ---- AirPods pose
    const t = pods.t, open = span(t, 0.12, 0.46);
    kit.lid.rotation.x = -THREE.MathUtils.degToRad(104) * hinge(open);
    for (const g of kit.lips) { const c = open > 0.08 ? g.userData.open : g.userData.shut; if (g.attributes.color !== c) g.setAttribute("color", c); }
    kit.mats.led.emissiveIntensity = 2.6 * smooth(span(t, 0.22, 0.32)) * (t >= 1 ? 0.65 : 1);
    budPath(kit.buds.r, t); kit.buds.r.visible = t < 0.955;
    // ---- glass slabs behind spatial panels
    const wantGlass = !low && usePrefs.getState().spatial;
    for (const [id, g] of glass.current) if (!glassRects.has(id) || !wantGlass) { scene.remove(g.mesh); g.mesh.geometry.dispose(); (g.mesh.material as THREE.Material).dispose(); glass.current.delete(id); }
    if (wantGlass) for (const [id, el] of glassRects) if (slab(id, el, glass.current, scene, cam, stage)) busy = true;

    // ---- draw
    const covered = stage.full && s.p >= 1 && (ui.focus === "ipad" || ui.focus === "iphone") && (ui.focus === "ipad" || stage.phone);
    gl.domElement.style.visibility = covered ? "hidden" : "visible";
    if (!covered) {
      const blur = ui.focus === "airpods" && !low ? ease5(span(t, 0.34, 0.6)) * (1 - ease5(span(t, 0.84, 1))) : 0;
      if (blur > 0.01) { soft.current ??= new SoftFocus(); soft.current.render(gl, scene, cam, kit.buds.r, blur); }
      else gl.render(scene, cam);
    }
    // ---- adapt resolution only if motion is genuinely slow
    if (raw > 0.25) { s.n = 0; s.slow = 0; } // the first frame after a rest carries the whole rest in it
    else if (busy) { s.n++; s.slow = lerp(s.slow, raw, 0.12); if (s.n > 24 && s.slow > 0.045 && gl.getPixelRatio() > 1) { cap.dpr = Math.max(1, gl.getPixelRatio() - 0.5); setDpr(cap.dpr); s.n = 0; } }
    if (busy && !document.hidden) invalidate();
  }, 1);

  return <primitive object={kit.root} />;
}

/** The hairline where the lid meets the case: while it is shut no light gets in, so the two lips are dark. */
function seam(node: THREE.Object3D, list: THREE.BufferGeometry[]) {
  node.updateMatrixWorld(true); const v = new THREE.Vector3();
  node.traverse((o) => {
    const g = (o as THREE.Mesh).geometry, p = g?.attributes.position, c = g?.attributes.color; if (!p || !c) return; const open = c.clone(), shut = c.clone();
    for (let i = 0; i < p.count; i++) { const d = Math.abs(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y - SEAM), k = 0.16 + 0.84 * smooth(clamp((d - 0.012) / 0.05, 0, 1)); if (k < 1) shut.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
    g.userData = { open, shut }; g.setAttribute("color", shut); list.push(g);
  });
}

const axle = new THREE.Matrix4(), end = new THREE.Vector3();
/** Tells the desk where a round thing that moves is, so its shade goes with it: its two ends on its own axis (0 is x, 1 is y), its radius, and how much it counts. */
function rod(i: number, m: THREE.Matrix4, axis: 0 | 1, from: number, to: number, r: number, on: number) {
  const a = glow.rods.value[2 * i], b = glow.rods.value[2 * i + 1], ring = glow.ring.value[i]; ring.set(0, 0); if (!on) return; const e = m.elements, k = Math.hypot(e[0], e[1], e[2]);
  end.set(0, 0, 0).setComponent(axis, from).applyMatrix4(m); a.set(end.x, end.y, end.z, r * k); end.set(0, 0, 0).setComponent(axis, to).applyMatrix4(m); b.set(end.x, end.y, end.z, 0);
  // how far from its foot the shade can fall under either light; high up it has spread out to nothing
  let far = 0, near = 1; for (const L of [glow.sun.value, glow.bulb.value]) { near = Math.min(near, clamp((0.6 * L.y - Math.min(a.y, b.y)) / (0.25 * L.y), 0, 1)); for (const q of [a, b]) { const s = q.y / Math.max(L.y - q.y, 0.25 * L.y); far = Math.max(far, Math.hypot(q.x + (q.x - L.x) * s - a.x, q.z + (q.z - L.z) * s - a.z) + 1.4 * L.w * s); } }
  ring.set((far + r * k + 1) ** 2, on * near);
}

/** The tap that moved the camera ends in a click, which would land on whatever has just appeared under the finger. Let that one go. */
function swallow() {
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault(); off(); }, off = () => { clearTimeout(id); removeEventListener("click", stop, true); }, id = setTimeout(off, 400); addEventListener("click", stop, true);
}

const tone = new THREE.Color(), eye = new THREE.Vector3(), face = new THREE.Matrix4(), turnTo = new THREE.Quaternion();
function target(f: Focus, s: Stage, px: number, py: number, bud: THREE.Object3D): Pose {
  if (f === "ipad" || f === "iphone") return devicePose(s, f in layoutOf(s.layout) ? f : "iphone");
  if (f === "market") return marketPose(s);
  if (f === "airpods") { const a = casePose(s), b = listenPose(s), k = ease5(span(pods.t, 0.74, 1));
    // your head follows the earbud a little as it rises, then you lean back
    const w = 0.22 * ease5(span(pods.t, 0.26, 0.5)) * (1 - ease5(span(pods.t, 0.6, 0.86)));
    if (w > 0.001) { eye.copy(bud.position).applyMatrix4(place(s.layout).airpods); turnTo.setFromRotationMatrix(face.lookAt(a.pos, eye, new THREE.Vector3(0, 1, 0))); a.quat.slerp(turnTo, w); a.pos.lerp(eye, w * 0.18); }
    return { pos: a.pos.lerp(b.pos, k), quat: a.quat.slerp(b.quat, k) }; }
  return deskPose(s, px * 0.05, -py * 0.022);
}

/** Turn from one device to the other the way a person does: the eye travels between them while the head leans back. */
function glance(cam: THREE.Camera, a: Pose, b: Pose, e: number) {
  const ahead = (p: Pose) => new THREE.Vector3(0, 0, -34).applyQuaternion(p.quat).add(p.pos), at = ahead(a).lerp(ahead(b), e), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  cam.position.add(eye.copy(cam.position).sub(at).normalize().multiplyScalar(Math.sin(Math.PI * e) * 14)); cam.quaternion.setFromRotationMatrix(face.lookAt(cam.position, at, up));
}

const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
/** Maps an HTML element onto a physical display with a true perspective matrix. */
function project(el: HTMLElement, d: "ipad" | "iphone" | "monitor", s: Stage, cam: THREE.PerspectiveCamera, f: number, settled: boolean, mine: boolean) {
  const fr = screenFrame(s, d); if (!fr) { el.style.display = "none"; return; }
  const D = s.dom[d], W = lerp(D.w, D.fw, f), H = lerp(D.h, D.fh, f), far = !D.keep && !mine, glass = far ? D.w : (D.cw ?? D.w), tall = (glass * D.h) / D.w, w = far ? D.w : D.fw, h = far ? D.h : D.fh, radius = (SCREENS[d].r / fr.w) * D.w * (s.full && (d === "ipad" || s.phone) ? 1 - f : 1);
  // a phone on its side trades its upright screen for a wide one: dip to black while the layout changes
  if (!D.keep && el.dataset.far !== String(far)) { if (el.dataset.far) el.animate([{ filter: "brightness(0)" }, { filter: "brightness(0)", offset: 0.25 }, { filter: "none" }], 520); el.dataset.far = String(far); }
  // the display is a little larger than the layout on some screens; its margin is dark, never the desk
  if (d !== "monitor") el.style.boxShadow = `0 0 0 ${Math.ceil(5 + Math.max(0, (glass - w) / 2, (tall - h) / 2))}px ${el.dataset.wall === "light" ? "#dcdde1" : "#000"}`;
  el.style.display = ""; el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.borderRadius = `${radius}px`;
  // local display plane (px, y down) -> clip space
  const k = fr.w / glass, kx = D.keep ? (k * W) / w : k, ky = D.keep ? (k * H) / h : k;
  A.set(kx, 0, 0, (-w / 2) * kx, 0, -ky, 0, (h / 2) * ky, 0, 0, 1, 0, 0, 0, 0, 1);
  M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(fr.m).multiply(A);
  B.set(s.vw / 2, 0, 0, s.vw / 2, 0, -s.vh / 2, 0, s.vh / 2, 0, 0, 1, 0, 0, 0, 0, 1); M.premultiply(B);
  const e = M.elements, q = e[15] || 1;
  if (settled && f === 1) { const sc = e[0] / q, x = e[12] / q, y = e[13] / q, one = Math.abs(sc - 1) < 0.004; el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) scale(${one ? 1 : sc.toFixed(5)})`; }
  else el.style.transform = `matrix3d(${[e[0], e[1], 0, e[3], e[4], e[5], 0, e[7], 0, 0, 1, 0, e[12], e[13], 0, e[15]].map((n) => (n / q).toFixed(9)).join(",")})`;
}

/** Monotone cubic through (time, value) keys: every stop is passed through, none is stopped at. */
function through(K: [number, number][]) {
  const n = K.length, d = K.slice(1).map((k, i) => (k[1] - K[i][1]) / (k[0] - K[i][0])), m = K.map((_, i) => (i === 0 ? 0 : i === n - 1 ? d[n - 2] : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => { let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = clamp((x - K[i][0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; };
}

/** The right earbud: drawn up out of its well, turned to face you as it comes, then past your shoulder and into your ear. One unbroken move. */
function makeBudPath(s: Stage) {
  const base = place(s.layout).airpods, inv = base.clone().invert(), c = casePose(s), k = layoutOf(s.layout).airpods!.scale;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quat), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quat), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quat);
  const at = (f: number, r: number, u: number) => c.pos.clone().addScaledVector(fwd, f).addScaledVector(right, r).addScaledVector(up, u).applyMatrix4(inv);
  const narrow = s.vw < s.vh, rest = new THREE.Vector3(BUD_X, 1, 0);
  // straight up until the stem is clear of the case, then a long arc toward the eye
  const path = new THREE.CatmullRomCurve3([rest, new THREE.Vector3(BUD_X, 2.5, 0), new THREE.Vector3(BUD_X + 0.05, 4.3, 0.2), at(16.5, narrow ? 0.35 : 1.1, 0.7), at(13.8, narrow ? 0.5 : 1.5, 0.35), at(6.2, 1.35, 0.2), at(1.6, 1.75, 0.05), at(-3, 2.2, -0.1)], false, "centripetal");
  const when = through([[0, 0], [0.13, 1], [0.24, 2], [0.5, 3], [0.68, 4], [0.84, 5], [0.93, 6], [1, 7]]);
  const q0 = new THREE.Quaternion(), qi = new THREE.Quaternion().setFromRotationMatrix(inv.clone().scale(new THREE.Vector3(k, k, k)));
  // face-on, stem down, tip toward the head and slightly behind
  const show = qi.clone().multiply(c.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, -0.62, 0.14)));
  const ear = qi.clone().multiply(c.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.6, -0.22)));
  const lean = new THREE.Quaternion(), E = new THREE.Euler();
  return (o: THREE.Group, t: number) => {
    const b = span(t, 0.27, 0.95); if (b <= 0) { o.position.copy(rest); o.quaternion.copy(q0); return; }
    path.getPoint(when(b) / 7, o.position);
    o.quaternion.slerpQuaternions(q0, show, ease5(span(b, 0.12, 0.6))).slerp(ear, ease5(span(b, 0.54, 0.97)));
    // weight: it lags behind its own movement, then catches up
    const w = Math.sin(span(b, 0.14, 0.92) * Math.PI); o.quaternion.multiply(lean.setFromEuler(E.set(0.16 * w * Math.sin(b * 7.4), 0.24 * w * Math.sin(b * 5.2 + 0.5), -0.1 * w * Math.cos(b * 6.1))));
  };
}

const glassMaterial = () => new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.27, ior: 1.32, thickness: 1.1, color: "#ffffff", attenuationColor: new THREE.Color("#5d626e"), attenuationDistance: 0.62, specularIntensity: 1, envMapIntensity: 1.1, dispersion: 0.4 });
/** A real slab of glass, refracting the desk, held exactly behind an HTML panel. */
function slab(id: string, el: HTMLElement, all: Map<string, { mesh: THREE.Mesh; key: string }>, scene: THREE.Scene, cam: THREE.PerspectiveCamera, s: Stage) {
  const r = el.getBoundingClientRect(), D = 9 + (Number(el.dataset.depth) || 0) * 0.25, k = (2 * D * Math.tan((cam.fov * Math.PI) / 360)) / s.vh;
  const o = Number(getComputedStyle(el).opacity) * Number(getComputedStyle(el.parentElement!).opacity), rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 30, sc = el.offsetWidth ? r.width / el.offsetWidth : 1, key = `${el.offsetWidth}x${el.offsetHeight}x${D}x${s.vh}`;
  let g = all.get(id);
  if (!g) { g = { mesh: new THREE.Mesh(undefined, glassMaterial()), key: "" }; all.set(id, g); scene.add(g.mesh); }
  if (g.key !== key) {
    g.key = key; g.mesh.geometry.dispose(); const w = el.offsetWidth * k, h = el.offsetHeight * k, b = 9 * k, R = Math.max(rad * k - b, 0.01), x = w / 2 - b, y = h / 2 - b, sh = new THREE.Shape();
    sh.moveTo(-x + R, -y).lineTo(x - R, -y).absarc(x - R, -y + R, R, -Math.PI / 2, 0, false).lineTo(x, y - R).absarc(x - R, y - R, R, 0, Math.PI / 2, false).lineTo(-x + R, y).absarc(-x + R, y - R, R, Math.PI / 2, Math.PI, false).lineTo(-x, -y + R).absarc(-x + R, -y + R, R, Math.PI, Math.PI * 1.5, false);
    g.mesh.geometry = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: b, bevelThickness: b * 0.8, bevelSegments: 8, curveSegments: 20 });
  }
  const nx = ((r.left + r.width / 2) / s.vw) * 2 - 1, ny = 1 - ((r.top + r.height / 2) / s.vh) * 2, hh = (k * s.vh) / 2;
  g.mesh.position.set(nx * hh * (s.vw / s.vh), ny * hh, -D).applyMatrix4(cam.matrixWorld); g.mesh.quaternion.copy(cam.quaternion); g.mesh.scale.setScalar(Math.max(0.001, sc)); g.mesh.visible = o > 0.02;
  // draw once more after the panel settles, so glass and HTML end on the same pixel
  const now = `${r.left.toFixed(1)},${r.top.toFixed(1)},${r.width.toFixed(1)},${o.toFixed(2)}`, moved = g.mesh.userData.at !== now; g.mesh.userData.at = now;
  return moved || el.dataset.moving === "true";
}
