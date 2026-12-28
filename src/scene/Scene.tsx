"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { reducedNow, usePrefs, useUI, type Focus } from "@/store/ui";
import { DESK, VIEWS, casePose, deskPose, devicePose, listenPose, marketPose, screenFrame, type Pose, type Stage } from "./rig";
import { BUD_X, HINGE_Z, SEAM, SCREENS, layoutOf, place, type LayoutName } from "./placement";
import { deskMaterial, materials, screenMaterial, studio, PAPER } from "./materials";
import { glassRects, pods, screens, usePods, useStage, wake } from "./stage";
import { SoftFocus } from "./softFocus";

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outBack = (x: number) => 1 + 2.1 * Math.pow(x - 1, 3) + 1.1 * Math.pow(x - 1, 2);
const smooth = (x: number) => x * x * (3 - 2 * x);

const LABEL = { ipad: ["iPad", "iPad"], iphone: ["iPhone", "iPhone"], monitor: ["Markets", "行情"], airpods: ["AirPods Pro", "AirPods Pro"] } as const;
type Hit = keyof typeof LABEL;

export default function Scene() {
  const quality = usePrefs((s) => s.quality), focus = useUI((s) => s.focus), stage = useStage((s) => s.stage);
  const low = quality === "low" || (quality === "auto" && typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 4) <= 2);
  const dpr = typeof window === "undefined" ? 1 : Math.min(devicePixelRatio || 1, low ? 1 : 2);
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
    const mats = materials(); const plain = mats.white.clone(); plain.vertexColors = false;
    const g = Object.fromEntries(["ipad", "ipad_stand", "iphone", "iphone_stand", "monitor", "monitor_stand", "pencil", "airpods"].map((n) => { const o = new THREE.Group(); o.name = n; o.matrixAutoUpdate = false; root.add(o); return [n, o]; }));
    const lid = new THREE.Group(), lidIn = new THREE.Group(); lid.position.set(0, SEAM, HINGE_Z); lidIn.position.set(0, -SEAM, -HINGE_Z); lid.add(lidIn);
    const buds = { l: new THREE.Group(), r: new THREE.Group() };
    g.airpods.add(lid, buds.l, buds.r); buds.l.position.set(-BUD_X, 1, 0); buds.r.position.set(BUD_X, 1, 0);
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); desk.renderOrder = -1; root.add(desk);
    const hits: THREE.Mesh[] = [];
    const hit = (n: Hit, parent: THREE.Object3D, w: number, h: number, d: number, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.name = n; m.position.y = y; parent.add(m); hits.push(m); };
    hit("ipad", g.ipad, 29, 22.4, 1); hit("iphone", g.iphone, 7.6, 15.4, 1.2); hit("monitor", g.monitor, 18.2, 12, 1.6); hit("monitor", g.monitor_stand, 9.5, 6, 7, 2.5); hit("airpods", g.airpods, 7, 5.6, 3.4);
    return { root, g, lid, lidIn, buds, desk, mats, plain, gain, hits, lips: [] as THREE.BufferGeometry[], tex: {} as Partial<Record<LayoutName, THREE.Texture>> };
  }, []);
  const st = useRef({ key: "" as string, from: null as Pose | null, p: 1, dur: 1.15, px: 0, py: 0, tx: 0, ty: 0, f: { ipad: 0, iphone: 0 }, idle: 0, slow: 0, n: 0, hover: null as Hit | null, layout: "" as string, loaded: false });

  // studio light
  useEffect(() => { const rt = studio(gl); scene.environment = rt.texture; scene.environmentIntensity = 0.92; wake.fn = () => invalidate(); return () => { scene.environment = null; rt.dispose(); wake.fn = () => {}; }; }, [gl, scene, invalidate]);

  // geometry
  useEffect(() => {
    let live = true; const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load("/models/desk.glb", (gltf) => {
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
      requestAnimationFrame(() => requestAnimationFrame(() => {
        invalidate(); setTimeout(() => live && useUI.getState().set({ ready: true }), 60);
        // compile the glass shader while nothing is moving, so the first panel opens without a hitch
        setTimeout(() => { if (!live || low) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), glassMaterial()); m.position.set(0, -50, 0); gl.compileAsync(m, cam, scene).finally(() => { m.geometry.dispose(); }); }, 900);
      }));
    }, undefined, () => useUI.getState().set({ webgl: false }));
    return () => { live = false; kit.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); Object.values(kit.mats).forEach((m) => m.dispose()); Object.values(kit.tex).forEach((t) => t!.dispose()); };
  }, [kit, invalidate]);

  // arrange for this viewport
  useEffect(() => {
    const M = place(stage.layout);
    for (const [n, o] of Object.entries(kit.g)) { o.visible = !!M[n]; if (M[n]) { o.matrix.copy(M[n]); o.matrixWorldNeedsUpdate = true; } }
    const [w, d, z] = DESK[stage.layout]; kit.desk.scale.set(w, 1, d); kit.desk.position.set(0, 0, z);
    const use = (t: THREE.Texture) => { (kit.desk.material as THREE.Material).dispose(); kit.desk.material = deskMaterial(t); kit.desk.visible = true; invalidate(); };
    const have = kit.tex[stage.layout]; if (have) use(have);
    else { kit.desk.visible = false; new THREE.TextureLoader().load(`/img/shadow-${stage.layout}.webp`, (t) => { t.generateMipmaps = true; t.anisotropy = 4; kit.tex[stage.layout] = t; use(t); }); }
    cam.fov = VIEWS[stage.layout].fov; cam.updateProjectionMatrix(); st.current.layout = stage.layout; invalidate();
  }, [stage, kit, cam, invalidate]);

  // pointer: parallax, hover label, selection
  useEffect(() => {
    const el = gl.domElement, ray = new THREE.Raycaster(), v = new THREE.Vector2(), label = document.getElementById("hover-label");
    const pick = (e: PointerEvent) => { v.set((e.clientX / stage.vw) * 2 - 1, 1 - (e.clientY / stage.vh) * 2); ray.setFromCamera(v, cam); return (ray.intersectObjects(kit.hits.filter((h) => h.parent!.visible), false)[0]?.object.name as Hit) ?? null; };
    const show = (h: Hit | null, e?: PointerEvent) => {
      const s = st.current; if (label) { if (h && e?.pointerType === "mouse") { label.textContent = LABEL[h][usePrefs.getState().lang === "zh" ? 1 : 0]; label.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; } label.dataset.on = String(!!h && e?.pointerType === "mouse"); }
      if (s.hover !== h) { s.hover = h; el.style.cursor = h ? "pointer" : "default"; }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !reducedNow()) { st.current.tx = (e.clientX / stage.vw) * 2 - 1; st.current.ty = (e.clientY / stage.vh) * 2 - 1; invalidate(); }
      if (e.target === el) show(pick(e), e); else show(null);
    };
    let down: { x: number; y: number } | null = null;
    const pd = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const pu = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return; const h = pick(e), ui = useUI.getState(); show(null);
      if (!h) { if (ui.focus !== "desk") ui.setFocus("desk"); return; }
      ui.setFocus(h === "monitor" ? "market" : h);
    };
    addEventListener("pointermove", move); el.addEventListener("pointerdown", pd); el.addEventListener("pointerup", pu);
    return () => { removeEventListener("pointermove", move); el.removeEventListener("pointerdown", pd); el.removeEventListener("pointerup", pu); };
  }, [gl, cam, kit, stage, invalidate]);

  const glass = useRef(new Map<string, { mesh: THREE.Mesh; key: string }>());
  const soft = useRef<SoftFocus | null>(null);
  useEffect(() => () => { soft.current?.dispose(); soft.current = null; }, []);
  const budPath = useMemo(() => makeBudPath(stage), [stage]);

  // wake on state changes
  const focus = useUI((s) => s.focus), pstate = usePods((s) => s.state);
  useEffect(() => { invalidate(); }, [focus, pstate, invalidate]);

  useFrame((_, raw) => {
    const s = st.current, dt = Math.min(raw, 1 / 20), ui = useUI.getState(), reduced = reducedNow(); let busy = false;
    // ---- AirPods clock
    if (pods.dir) {
      pods.t = clamp(pods.t + (pods.dir * dt * pods.speed) / pods.seconds, 0, 1); busy = true;
      if (pods.t === 1 && pods.dir === 1) { pods.dir = 0; usePods.getState().set("connected"); }
      if (pods.t === 0 && pods.dir === -1) { pods.dir = 0; usePods.getState().set("idle"); }
    }
    // ---- camera
    s.px += (s.tx - s.px) * (1 - Math.exp(-dt * 4)); s.py += (s.ty - s.py) * (1 - Math.exp(-dt * 4));
    if (Math.abs(s.tx - s.px) + Math.abs(s.ty - s.py) > 0.002 && ui.focus === "desk") busy = true;
    const key = ui.focus + stage.layout + stage.vw + "x" + stage.vh;
    if (s.key !== key) {
      const resized = s.key && !s.key.startsWith(ui.focus + stage.layout) ? false : true;
      s.from = s.key ? { pos: cam.position.clone(), quat: cam.quaternion.clone() } : null; s.p = !s.from || resized || reduced ? 1 : 0; s.key = key;
      s.dur = ui.focus === "airpods" ? 1.0 : 1.15;
    }
    if (s.p < 1) { s.p = Math.min(1, s.p + dt / s.dur); busy = true; }
    const e = inOut(s.p), to = target(ui.focus, stage, s.px, s.py);
    if (s.from && s.p < 1) { cam.position.lerpVectors(s.from.pos, to.pos, e); cam.quaternion.slerpQuaternions(s.from.quat, to.quat, e); }
    else { cam.position.copy(to.pos); cam.quaternion.copy(to.quat); }
    // the earbud passes close to the lens; everywhere else a far near-plane keeps depth precise
    const near = ui.focus === "airpods" || s.p < 1 ? 0.5 : 6; if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    for (const d of ["ipad", "iphone"] as const) {
      const goal = ui.focus === d ? 1 : 0, was = s.f[d]; s.f[d] = s.p >= 1 ? goal : goal ? Math.max(was, e) : Math.min(was, 1 - e);
      kit.gain[d].value = lerp(0.3, 0.18, s.f[d]);
    }
    // ---- live HTML on the physical screens
    for (const d of ["ipad", "iphone", "monitor"] as const) { const el = screens[d]; if (el) project(el, d, stage, cam, d === "monitor" ? 0 : s.f[d], s.p >= 1); }
    // ---- AirPods pose
    const t = pods.t, open = span(t, 0.14, 0.34);
    kit.lid.rotation.x = -THREE.MathUtils.degToRad(104) * (open >= 1 ? 1 : clamp(outBack(open), 0, 1.06) * smooth(Math.min(1, open * 1.6)));
    for (const g of kit.lips) { const c = open > 0.12 ? g.userData.open : g.userData.shut; if (g.attributes.color !== c) g.setAttribute("color", c); }
    kit.mats.led.emissiveIntensity = 2.6 * smooth(span(t, 0.27, 0.32)) * (t >= 1 ? 0.65 : 1);
    budPath(kit.buds.r, t); kit.buds.r.visible = t < 0.94;
    // ---- glass slabs behind spatial panels
    const wantGlass = !low && usePrefs.getState().spatial;
    for (const [id, g] of glass.current) if (!glassRects.has(id) || !wantGlass) { scene.remove(g.mesh); g.mesh.geometry.dispose(); (g.mesh.material as THREE.Material).dispose(); glass.current.delete(id); }
    if (wantGlass) for (const [id, el] of glassRects) if (slab(id, el, glass.current, scene, cam, stage)) busy = true;

    // ---- draw
    const covered = stage.full && s.p >= 1 && (ui.focus === "ipad" || ui.focus === "iphone") && (ui.focus === "ipad" || stage.phone);
    gl.domElement.style.visibility = covered ? "hidden" : "visible";
    if (!covered) {
      const blur = ui.focus === "airpods" && !low ? smooth(span(t, 0.4, 0.56)) * (1 - smooth(span(t, 0.86, 1))) : 0;
      if (blur > 0.01) { soft.current ??= new SoftFocus(); soft.current.render(gl, scene, cam, kit.buds.r, blur); }
      else gl.render(scene, cam);
    }
    // ---- adapt resolution only if motion is genuinely slow
    if (busy) { s.n++; s.slow = lerp(s.slow, raw, 0.12); if (s.n > 24 && s.slow > 0.034 && gl.getPixelRatio() > 1) { setDpr(Math.max(1, gl.getPixelRatio() - 0.5)); s.n = 0; } }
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

function target(f: Focus, s: Stage, px: number, py: number): Pose {
  if (f === "ipad" || f === "iphone") return devicePose(s, f in layoutOf(s.layout) ? f : "iphone");
  if (f === "market") return marketPose(s);
  if (f === "airpods") { const a = casePose(s), b = listenPose(s), k = smooth(span(pods.t, 0.8, 1)); return { pos: a.pos.lerp(b.pos, k), quat: a.quat.slerp(b.quat, k) }; }
  return deskPose(s, px * 0.05, -py * 0.022);
}

const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
/** Maps an HTML element onto a physical display with a true perspective matrix. */
function project(el: HTMLElement, d: "ipad" | "iphone" | "monitor", s: Stage, cam: THREE.PerspectiveCamera, f: number, settled: boolean) {
  const fr = screenFrame(s, d); if (!fr) { el.style.display = "none"; return; }
  const D = s.dom[d], w = lerp(D.w, D.fw, f), h = lerp(D.h, D.fh, f), radius = (SCREENS[d].r / fr.w) * D.w * (s.full && (d === "ipad" || s.phone) ? 1 - f : 1);
  el.style.display = ""; el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.borderRadius = `${radius}px`;
  // local display plane (px, y down) -> clip space
  const k = fr.w / D.w;
  A.set(k, 0, 0, (-w / 2) * k, 0, -k, 0, (h / 2) * k, 0, 0, 1, 0, 0, 0, 0, 1);
  M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(fr.m).multiply(A);
  B.set(s.vw / 2, 0, 0, s.vw / 2, 0, -s.vh / 2, 0, s.vh / 2, 0, 0, 1, 0, 0, 0, 0, 1); M.premultiply(B);
  const e = M.elements, q = e[15] || 1;
  if (settled && f === 1) { const sc = e[0] / q, x = e[12] / q, y = e[13] / q, one = Math.abs(sc - 1) < 0.004; el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) scale(${one ? 1 : sc.toFixed(5)})`; }
  else el.style.transform = `matrix3d(${[e[0], e[1], 0, e[3], e[4], e[5], 0, e[7], 0, 0, 1, 0, e[12], e[13], 0, e[15]].map((n) => (n / q).toFixed(9)).join(",")})`;
}

/** The right earbud: out of its well, turned to face you, then past your shoulder and into your ear. */
function makeBudPath(s: Stage) {
  const base = place(s.layout).airpods, inv = base.clone().invert(), c = casePose(s), k = layoutOf(s.layout).airpods!.scale;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quat), up = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quat), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quat);
  const at = (f: number, r: number, u: number) => c.pos.clone().addScaledVector(fwd, f).addScaledVector(right, r).addScaledVector(up, u).applyMatrix4(inv);
  const rest = new THREE.Vector3(BUD_X, 1, 0), lift = new THREE.Vector3(BUD_X, 4.6, 0.25), narrow = s.vw < s.vh;
  const P = [rest, lift, at(15, narrow ? 0.4 : 1.4, 0.4), at(6, 1.35, 0.25), at(1.2, 1.9, 0.1), at(-3, 2.1, 0)];
  const path = new THREE.CatmullRomCurve3(P.slice(1), false, "centripetal");
  const q0 = new THREE.Quaternion(), qi = new THREE.Quaternion().setFromRotationMatrix(inv.clone().scale(new THREE.Vector3(k, k, k)));
  // face-on, stem down, tip toward the head and slightly behind
  const show = qi.clone().multiply(c.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, -0.5, 0.12)));
  const ear = qi.clone().multiply(c.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0.55, -0.18)));
  const spin = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  return (o: THREE.Group, t: number) => {
    const a = smooth(span(t, 0.36, 0.5)), b = span(t, 0.48, 0.94);
    if (b <= 0) { o.position.lerpVectors(rest, lift, a); o.quaternion.copy(q0); return; }
    // drifts, hangs for a beat, then accelerates past the camera
    const u = b < 0.55 ? 0.42 * inOut(b / 0.55) : 0.42 + 0.58 * Math.pow((b - 0.55) / 0.45, 2.1);
    path.getPoint(u, o.position);
    const r = inOut(span(b, 0, 0.56)); o.quaternion.slerpQuaternions(q0, show, r).multiply(spin.setFromAxisAngle(Y, (1 - r) * r * 3.2));
    o.quaternion.slerp(ear, smooth(span(b, 0.55, 0.9)));
  };
}

const glassMaterial = () => new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.27, ior: 1.32, thickness: 1.1, color: "#ffffff", attenuationColor: new THREE.Color("#5d626e"), attenuationDistance: 0.62, specularIntensity: 1, envMapIntensity: 1.1, dispersion: 0.4 });
/** A real slab of glass, refracting the desk, held exactly behind an HTML panel. */
function slab(id: string, el: HTMLElement, all: Map<string, { mesh: THREE.Mesh; key: string }>, scene: THREE.Scene, cam: THREE.PerspectiveCamera, s: Stage) {
  const r = el.getBoundingClientRect(), D = 9 + (Number(el.dataset.depth) || 0) * 0.25, k = (2 * D * Math.tan((cam.fov * Math.PI) / 360)) / s.vh;
  const o = Number(getComputedStyle(el).opacity), rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 30, sc = el.offsetWidth ? r.width / el.offsetWidth : 1, key = `${el.offsetWidth}x${el.offsetHeight}x${D}x${s.vh}`;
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
