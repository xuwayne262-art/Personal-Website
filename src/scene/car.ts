"use client";
import * as THREE from "three";
import { create } from "zustand";
import { layoutOf, place } from "./placement";
import { DESK, VIEWS, deskPose } from "./rig";
import type { Pose, Stage } from "./rig";
import { wake } from "./stage";
import { reducedNow } from "@/store/ui";

/** The brick-built car: it opens, its lamps come up, and it drives where you pull it. */
export type CarPart = "doors" | "nose" | "cover" | "lamps";
export const useCar = create<{ open: Record<CarPart, boolean>; toggle: (p: CarPart) => void; shut: () => void }>((set, get) => ({
  open: { doors: false, nose: false, cover: false, lamps: false },
  toggle: (p) => { set({ open: { ...get().open, [p]: !get().open[p] } }); wake.fn(); },
  shut: () => { set({ open: { doors: false, nose: false, cover: false, lamps: false } }); wake.fn(); },
}));

const clamp = THREE.MathUtils.clamp, rad = Math.PI / 180, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Hinged pieces: which button moves them, which way they turn, how far, and how springy they are. */
const HINGES: Record<string, { part: CarPart; axis: "y" | "z"; to: number; k: number; c: number }> = {
  door_l: { part: "doors", axis: "y", to: -62, k: 60, c: 11 }, door_r: { part: "doors", axis: "y", to: 62, k: 60, c: 11 },
  cover: { part: "cover", axis: "z", to: -48, k: 42, c: 10.5 }, nose: { part: "nose", axis: "z", to: -52, k: 42, c: 10.5 },
  lamp_0: { part: "lamps", axis: "z", to: 50, k: 120, c: 17 }, lamp_1: { part: "lamps", axis: "z", to: 50, k: 120, c: 17 },
};
/** Hinge and axle points in the car's own centimetres, as tools/models/car.py prints them. The compressed file no longer carries them. */
const PIVOT: Record<string, [number, number, number]> = {
  door_l: [3.68, 1.76, -5.11], door_r: [3.68, 1.76, 5.29], cover: [-3.52, 7.76, 0.09], nose: [12.48, 1.68, 0.09], lamp_0: [10.08, 4.24, 4.89], lamp_1: [10.08, 4.24, -4.71],
  wheel_0: [7.28, 2.16, 5.53], wheel_1: [7.28, 2.16, -5.35], wheel_2: [-8.72, 2.16, -5.35], wheel_3: [-8.72, 2.16, 5.53],
};
/** This many of its twelve corners out of sight, and nobody would find it again. */
const LOST = 7;
const HALF = { l: 13.7, w: 7.1 }, AXLE = 8, WHEEL = 1.55;

interface Foot { x: number; z: number; yaw: number; hx: number; hz: number; top?: number }
/** How tall each object stands, so a hop clears it. */
const TOP: Record<string, (c: { stand?: boolean }) => number> = { ipad: () => 25, iphone: (c) => (c.stand ? 20 : 2), airpods: () => 5.6, monitor: () => 16, pencil: () => 1, rocket: () => 32 };
/** Room each object needs on the desk: half sizes and the offset of its middle, before scale. Unknown objects are ignored. */
const FEET: Record<string, (c: { portrait?: boolean; stand?: boolean }) => [number, number, number, number][]> = {
  ipad: (c) => [[c.portrait ? 10.8 : 14.1, 2.6, 0, 0], [7, 6.2, 0, 0]], iphone: (c) => (c.stand ? [[4.7, 4.7, 0, 0]] : [[3.7, 7.6, 0, 0]]), airpods: () => [[3.2, 1.4, 0, 0]], monitor: () => [[8.9, 1.8, 0, 0], [4.6, 4.2, 0, 0]], pencil: () => [[8.4, 0.5, 0, 0]], rocket: () => [[6.8, 5.2, -1.6, 0]],
};
/** Solid boxes in each object's own space, for seeing what stands between the eye and the car. */
const SOLID: Record<string, number[]> = { ipad: [-14.1, -10.8, -0.4, 14.1, 10.8, 0.4], iphone: [-3.6, -7.5, -0.5, 3.6, 7.5, 0.5], monitor: [-8.8, -5.5, -0.5, 8.8, 5.5, 0.5], monitor_stand: [-4.5, 0, -4, 4.5, 6, 4], ipad_stand: [-7, 0, -6, 7, 3, 6], iphone_stand: [-4.6, 0, -4.6, 4.6, 5, 4.6], airpods: [-3.1, -2.4, -1.2, 3.1, 4.6, 1.2], rocket: [-5.6, 0, -2.6, 1.6, 31, 2.6] };

const ax = (yaw: number): [number, number, number, number] => [Math.cos(yaw), -Math.sin(yaw), Math.sin(yaw), Math.cos(yaw)]; // forward (x, z), side (x, z)
/** Shortest push that takes A out of B, or null when they do not touch. */
function push(A: Foot, B: Foot): [number, number] | null {
  const a = ax(A.yaw), b = ax(B.yaw), dx = A.x - B.x, dz = A.z - B.z; let best = Infinity, out: [number, number] = [0, 0];
  for (const [nx, nz] of [[a[0], a[1]], [a[2], a[3]], [b[0], b[1]], [b[2], b[3]]]) {
    const r = (F: Foot, f: number[]) => F.hx * Math.abs(f[0] * nx + f[1] * nz) + F.hz * Math.abs(f[2] * nx + f[3] * nz), d = dx * nx + dz * nz, o = r(A, a) + r(B, b) - Math.abs(d);
    if (o <= 0) return null; if (o < best) { best = o; const s = d < 0 ? -1 : 1; out = [nx * s * o, nz * s * o]; }
  }
  return out;
}

export class Car {
  /** where it stands now, in desk centimetres */
  x = 0; z = 0; yaw = 0; k = 1;
  /** how high a hop has taken it; its shade is drawn by the desk, from all of these */
  lift = 0;
  /** how bright its lamps are, 0 to 1 */
  light = 0;
  readonly parts: THREE.Mesh[] = [];
  private node: Record<string, THREE.Object3D> = {}; private turn: Record<string, { a: number; v: number }> = {}; 
  private lamp = new THREE.MeshBasicMaterial({ color: 0x2a2a28, toneMapped: false }); private glow: THREE.Mesh[] = []; private faces: THREE.Object3D[] = [];
  private feet: Foot[] = []; private edge: [number, number, number][] = []; private roll = 0; private steer = 0; private stage: Stage | null = null;
  private solids: { inv: THREE.Matrix4; b: number[] }[] = [];
  private pull: { hx: number; hz: number; tx: number; tz: number; vx: number; vz: number; side: 1 | -1 | 0; held: boolean; ox: number; oz: number; gx: number; gz: number } | null = null;
  private home: { x: number; z: number; yaw: number } | null = null; private seen = { x: 0, z: 0, yaw: 0 };
  private hop: { t: number; x: number; z: number; X: number; Z: number; up: number; yaw: number; turn: number } | null = null;

  constructor(readonly root: THREE.Object3D) {
    if (process.env.NEXT_PUBLIC_TEST_HOOKS) Object.assign((window as unknown as { __wx: object }).__wx ?? {}, { car: this, useCar });
  }
  dispose() { this.lamp.dispose(); }

  /** Sorts the file's pieces ("door_l__brick") onto their hinges. */
  attach(scene: THREE.Object3D, mats: Record<string, THREE.Material>) {
    const at = (n: string) => (this.node[n] ??= new THREE.Group());
    for (const o of [...scene.children]) {
      const n = o.name.split("__")[0], g = at(n), h = new THREE.Vector3(...(PIVOT[n] ?? [0, 0, 0])); g.position.copy(h); o.position.sub(h);
      if (HINGES[n]) o.scale.multiplyScalar(1.004); // a hair larger, so the faces inside the seam never glint through it
      o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const k = (m.material as THREE.Material).name; (m.material as THREE.Material).dispose(); m.material = mats[k === "lens" ? "clear" : k] ?? mats.brick; m.userData.part = HINGES[n]?.part; this.parts.push(m); });
      g.add(o);
    }
    this.root.add(at("body"));
    for (const n of Object.keys(this.node)) if (n !== "body") { const p = n.startsWith("lamp") ? at("nose") : at("body"); this.node[n].position.sub(p.position); p.add(this.node[n]); this.turn[n] = { a: 0, v: 0 }; if (n.startsWith("lamp")) this.lampFace(n, mats.rubber); }
  }

  /** Two round lenses in a black housing, tucked under each lamp cover and facing forward once it is up. */
  private lampFace(n: string, black: THREE.Material) {
    const g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.86, 1.42), black); box.position.set(1.02, -0.14, 0); box.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(24 * 4).map((_, i) => (i % 4 === 3 ? 0.8 : 0.03)), 4)); g.add(box);
    for (const z of [-0.36, 0.36]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 12).scale(0.32, 1, 1), this.lamp); l.position.set(1.27, -0.14, z); g.add(l); }
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6).rotateY(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform float k; varying vec2 q; void main(){ float d=1.-clamp(length(q),0.,1.); gl_FragColor=vec4(1.,.9,.62,d*d*d*.75*k); }" }));
    halo.position.set(1.45, -0.14, 0); g.add(halo); this.glow.push(halo);
    g.rotation.z = -50 * rad; g.visible = false; g.name = "face"; this.node[n].add(g); this.faces.push(g);
  }

  /** Back to its place in this layout, with fresh knowledge of what stands around it. */
  reset(s: Stage) {
    const c = layoutOf(s.layout).car, moved = this.stage?.layout === s.layout && this.home !== null; this.stage = s; if (!c) return; const home = { x: c.pos[0], z: c.pos[2], yaw: c.yaw * rad }; if (!moved) Object.assign(this, home, { k: c.scale }); this.home = home; this.pull = null; this.hop = null; this.lift = 0; this.steer = 0;
    this.feet = Object.entries(layoutOf(s.layout)).flatMap(([n, q]) => { if (n === "car" || !FEET[n]) return []; const y = q.yaw * rad, f = ax(y); return FEET[n](q).map(([hx, hz, ox, oz]) => ({ x: q.pos[0] + (f[0] * ox + f[2] * oz) * q.scale, z: q.pos[2] + (f[1] * ox + f[3] * oz) * q.scale, yaw: y, hx: hx * q.scale, hz: hz * q.scale, top: TOP[n](q) * q.scale })); });
    this.solids = Object.entries(place(s.layout)).flatMap(([n, m]) => (SOLID[n] ? [{ inv: m.clone().invert(), b: SOLID[n] }] : []));
    // the part of the desk that is on screen, as four lines the car stays inside
    const P = deskPose(s), cam = new THREE.PerspectiveCamera(VIEWS[s.layout].fov, s.vw / s.vh, 1, 900); cam.position.copy(P.pos); cam.quaternion.copy(P.quat); cam.updateMatrixWorld();
    const [, d, cz] = DESK[s.layout], hit = (u: number, v: number) => { const q = new THREE.Vector3(u, v, 0.5).unproject(cam).sub(cam.position); const t = q.y < -1e-3 ? -cam.position.y / q.y : 1e4; return [cam.position.x + q.x * t, cam.position.z + q.z * t]; };
    const bl = hit(-0.97, -0.9), br = hit(0.97, -0.9), ml = hit(-0.97, -0.2), mr = hit(0.97, -0.2);
    const line = (a: number[], b: number[]): [number, number, number] => { const nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz), g = (ml[0] + mr[0]) / 2 * nx + (ml[1] + mr[1]) / 2 * nz - (a[0] * nx + a[1] * nz) < 0 ? -1 : 1; return [(nx / l) * g, (nz / l) * g, ((a[0] * nx + a[1] * nz) / l) * g]; };
    this.edge = [line(bl, ml), line(br, mr), [0, -1, -bl[1]], [0, 1, cz - d / 2 + d * 0.06]];
    // the window changed size around it: it stays where it was driven, as long as that is still on the desk and in view
    if (moved && (!this.settle() || this.hidden(P.pos) >= LOST)) Object.assign(this, home); this.seen = { x: this.x, z: this.z, yaw: this.yaw };
    this.write();
  }

  /** Take hold of it at a point on the desk. */
  grab(x: number, z: number) { this.pull = { hx: 0, hz: 0, tx: x, tz: z, vx: 0, vz: 0, side: 0, held: true, ox: x, oz: z, gx: this.x - x, gz: this.z - z }; }
  dragTo(x: number, z: number, dt: number) { const p = this.pull; if (!p?.held) return; const w = Math.exp(-dt * 18); p.vx = p.vx * w + ((x - p.tx) / dt) * (1 - w); p.vz = p.vz * w + ((z - p.tz) / dt) * (1 - w); p.tx = x; p.tz = z; wake.fn(); }
  release(still: boolean) { const p = this.pull; if (!p) return; p.held = false; const v = Math.hypot(p.vx, p.vz), m = 70 * this.k + 12; if (still || reducedNow()) p.vx = p.vz = 0; else if (v > m) { p.vx *= m / v; p.vz *= m / v; } wake.fn(); }
  get driving() { return !!this.pull || !!this.hop; }

  private foot(): Foot { return { x: this.x, z: this.z, yaw: this.yaw, hx: HALF.l * this.k + 0.2, hz: HALF.w * this.k + 0.2 }; }
  /** Nudge it out of anything it touches. False when there is no way out. */
  private settle() {
    for (let i = 0; i < 10; i++) {
      let hit = false; const f = this.foot(), a = ax(f.yaw);
      for (const o of this.feet) { const m = push({ ...f, x: this.x, z: this.z }, o); if (m) { this.x += m[0] * 1.01; this.z += m[1] * 1.01; hit = true; } }
      for (const [nx, nz, d] of this.edge) { const r = f.hx * Math.abs(a[0] * nx + a[1] * nz) + f.hz * Math.abs(a[2] * nx + a[3] * nz), o = d + r - (this.x * nx + this.z * nz); if (o > 0) { this.x += nx * o; this.z += nz * o; hit = true; } }
      if (!hit) return true;
    }
    return false;
  }
  /** Dragged to the far side of something: is there room there, and is the way really blocked? */
  private over() {
    const p = this.pull!, X = p.tx + p.gx, Z = p.tz + p.gz, dx = X - this.x, dz = Z - this.z, n = Math.ceil(Math.hypot(dx, dz) / 1.5); if (!p.held || n * 1.5 < 14 * this.k) return false;
    let up = 0; for (let i = 1; i < n; i++) { const f = { ...this.foot(), x: this.x + (dx * i) / n, z: this.z + (dz * i) / n }; for (const o of this.feet) if (push(f, o)) up = Math.max(up, o.top!); }
    if (!up) return false; const at = { x: this.x, z: this.z }, far = Math.hypot(dx, dz); const yaw = this.yaw; let to: { X: number; Z: number; turn: number } | null = null, near = far * 0.55;
    // the nearest open spot to the pointer
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57]) for (let r = 0; r <= 12 && r < near; r += 3) for (let i = 0; i < (r ? 8 : 1); i++) { this.x = X + r * Math.cos((i * Math.PI) / 4); this.z = Z + r * Math.sin((i * Math.PI) / 4); this.yaw = yaw + turn; if (!this.settle()) continue; const d = Math.hypot(this.x - X, this.z - Z) + Math.abs(turn) * 1.5; if (d < near) { near = d; to = { X: this.x, Z: this.z, turn }; } }
    Object.assign(this, at, { yaw }); if (!to) return false; this.hop = { t: 0, ...at, ...to, yaw, up: up + 3 }; return true;
  }
  private fly(dt: number) {
    const h = this.hop!, p = this.pull; h.t = reducedNow() ? 1 : Math.min(1, h.t + dt / (0.55 + h.up * 0.016)); const s = (a: number, b: number) => THREE.MathUtils.smoothstep(h.t, a, b), e = s(0.18, 0.82); this.x = h.x + (h.X - h.x) * e; this.z = h.z + (h.Z - h.z) * e; this.yaw = h.yaw + h.turn * e; this.lift = h.up * s(0, 0.36) * (1 - s(0.64, 1)); this.steer *= Math.exp(-dt * 8);
    if (h.t >= 1) { this.hop = null; this.lift = 0; if (p?.held) { p.ox = p.tx; p.oz = p.tz; p.gx = this.x - p.tx; p.gz = this.z - p.tz; p.side = 0; } else if (p) { this.pull = null; this.rest(); } }
    return true;
  }
  /** Come to a stop. Left behind the iPad, where nobody would see it, it hops back to where it last stood in view. */
  private rest() {
    if (!this.stage || this.hidden(deskPose(this.stage).pos) < LOST) { this.seen = { x: this.x, z: this.z, yaw: this.yaw }; return false; }
    const { x, z, yaw } = this.seen, dx = x - this.x, dz = z - this.z, n = Math.ceil(Math.hypot(dx, dz) / 1.5); if (!n) return false;
    let up = 0; for (let i = 1; i < n; i++) for (const o of this.feet) if (push({ ...this.foot(), x: this.x + (dx * i) / n, z: this.z + (dz * i) / n }, o)) up = Math.max(up, o.top!);
    this.hop = { t: 0, x: this.x, z: this.z, X: x, Z: z, yaw: this.yaw, turn: wrap(yaw - this.yaw), up: up + 3 }; return true;
  }
  private drive(dt: number) {
    if (this.over()) return this.fly(dt); const p = this.pull!; const A = (AXLE + 3) * this.k;
    if (!p.held) { const f = Math.exp(-dt * 4.2); p.vx *= f; p.vz *= f; p.tx += p.vx * dt; p.tz += p.vz * dt; }
    const mx = p.tx - p.ox, mz = p.tz - p.oz; let f = ax(this.yaw);
    // pulled by whichever end leads: nose first, or tail first when you draw it backwards
    const along = (mx * f[0] + mz * f[1]) / (Math.hypot(mx, mz) || 1);
    if (Math.hypot(mx, mz) > 0.02) { if (!p.side) p.side = along >= -0.2 ? 1 : -1; else if (along * p.side < -0.35) p.side = -p.side as 1 | -1; }
    if (!p.side) { if (p.held) return true; this.pull = null; return this.rest(); }
    const g = 1 - Math.exp(-dt * 13), sx = mx * g, sz = mz * g, was = { x: this.x, z: this.z, yaw: this.yaw }; p.ox += sx; p.oz += sz;
    const s = p.side, hx = this.x + f[0] * A * s + sx, hz = this.z + f[1] * A * s + sz, rx = this.x - f[0] * A * s, rz = this.z - f[1] * A * s;
    const l = Math.hypot(hx - rx, hz - rz) || 1, dx = (hx - rx) / l, dz = (hz - rz) / l;
    this.x = hx - dx * A; this.z = hz - dz * A; this.yaw = Math.atan2(-dz * s, dx * s);
    if (!this.settle()) Object.assign(this, was);
    // whatever the desk refused, the pull forgets, so it never springs loose later
    const ex = this.x - (hx - dx * A), ez = this.z - (hz - dz * A); if (Math.hypot(ex, ez) > 1e-3 && !p.held) { p.vx *= 0.6; p.vz *= 0.6; }
    f = ax(this.yaw); const ds = (this.x - was.x) * f[0] + (this.z - was.z) * f[1], dy = wrap(this.yaw - was.yaw);
    this.roll -= ds / (WHEEL * this.k); const goal = Math.abs(ds) > 1e-4 ? clamp(Math.atan((16 * this.k * dy) / ds), -0.6, 0.6) : this.steer; this.steer += (goal - this.steer) * (1 - Math.exp(-dt * 12));
    if (!p.held && Math.hypot(p.vx, p.vz) < 0.25 && Math.hypot(p.tx - p.ox, p.tz - p.oz) < 0.02) { this.pull = null; return this.rest(); }
    return true;
  }

  /** One frame. True while something is still moving. */
  update(dt: number) {
    let busy = false; if (this.hop) busy = this.fly(dt); else if (this.pull && this.stage) busy = this.drive(dt); else if (Math.abs(this.steer) > 0.002) { this.steer *= Math.exp(-dt * 5); busy = true; } else this.steer = 0;
    const open = useCar.getState().open, still = reducedNow();
    for (const [n, h] of Object.entries(HINGES)) {
      const t = this.turn[n], g = this.node[n]; if (!t || !g) continue; const goal = open[h.part] ? 1 : 0;
      if (still) { t.a = goal; t.v = 0; } else if (Math.abs(goal - t.a) + Math.abs(t.v) > 0.0006) { for (let i = 0; i < 4; i++) { const q = dt / 4; t.v += (h.k * (goal - t.a) - h.c * t.v) * q; t.a += t.v * q; } if (t.a < 0) { t.a = 0; t.v *= -0.22; } busy = true; } else { t.a = goal; t.v = 0; }
      g.rotation[h.axis] = h.to * rad * t.a;
    }
    const lit = this.turn.lamp_0 ? clamp((this.turn.lamp_0.a - 0.55) / 0.45, 0, 1) : 0; this.light = lit; this.lamp.color.setRGB(0.1 + lit * 2.2, 0.1 + lit * 1.75, 0.095 + lit * 1.05); for (const q of this.faces) q.visible = this.turn.lamp_0.a > 0.12; for (const q of this.glow) { q.visible = lit > 0.01; ((q.material as THREE.ShaderMaterial).uniforms.k as { value: number }).value = lit; }
    for (let i = 0; i < 4; i++) { const w = this.node[`wheel_${i}`]; if (w) { w.rotation.order = "YZX"; w.rotation.y = w.position.x > 0 ? this.steer : 0; w.rotation.z = this.roll; } }
    this.write(); return busy;
  }
  private write() { this.root.matrix.makeRotationY(this.yaw).scale(new THREE.Vector3(this.k, this.k, this.k)).setPosition(this.x, this.lift, this.z); this.root.matrixWorldNeedsUpdate = true; }

  // ---------------------------------------------------------------- looking at it
  /** The eye for an orbit angle, height and closeness. */
  view(s: Stage, az: number, el: number, zoom: number): Pose {
    const t = Math.tan((VIEWS[s.layout].fov * rad) / 2), asp = s.vw / s.vh, k = this.k, up = Math.max(this.turn.cover?.a ?? 0, (this.turn.nose?.a ?? 0) * 0.5), d = Math.max((16.5 * k) / (t * Math.min(asp, 1.9)), (11.5 * k) / t) * (1 + 0.24 * up) / zoom;
    // keep the car above the card on a tall screen
    const at = new THREE.Vector3(this.x, (3 + 1.6 * up) * k, this.z), pos = new THREE.Vector3(at.x + d * Math.cos(el) * Math.sin(az), at.y + d * Math.sin(el), at.z + d * Math.cos(el) * Math.cos(az));
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, at, new THREE.Vector3(0, 1, 0))), drop = new THREE.Vector3(0, -1, 0).applyQuaternion(quat).multiplyScalar(d * t * 0.09); pos.add(drop); return { pos, quat };
  }
  /** How many of the car's corners something else hides from here. */
  private hidden(eye: THREE.Vector3) {
    const f = ax(this.yaw), k = this.k, a = new THREE.Vector3(), b = new THREE.Vector3(); let n = 0;
    for (const u of [-13.4, 0, 13.4]) for (const w of [-7, 7]) for (const h of [0.3, 7]) {
      const px = this.x + (f[0] * u + f[2] * w) * k, pz = this.z + (f[1] * u + f[3] * w) * k;
      for (const q of this.solids) { a.copy(eye).applyMatrix4(q.inv); b.set(px, h * k, pz).applyMatrix4(q.inv).sub(a); let t0 = -0.02, t1 = 1; const A = a.toArray(), D = b.toArray(), pad = 0.7; for (let i = 0; i < 3 && t0 <= t1; i++) { const lo = q.b[i] - pad, hi = q.b[i + 3] + pad; if (Math.abs(D[i]) < 1e-9) { if (A[i] < lo || A[i] > hi) t1 = -1; } else { const p = (lo - A[i]) / D[i], r = (hi - A[i]) / D[i]; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); } } if (t0 <= t1) { n++; break; } }
    }
    return n;
  }
  /** The lowest eye height, at or above the one asked for, from which nothing stands in front. */
  clear(s: Stage, az: number, el: number, zoom: number) { for (let e = el; e < 1.42; e += 0.06) if (!this.hidden(this.view(s, az, e, zoom).pos)) return e; return 1.42; }
  /** Where to stand on arrival: front three-quarter if it is free, otherwise the nearest open side. */
  best(s: Stage) {
    let out = { az: 0.6, el: 0.3 }, score = Infinity; const nose = Math.atan2(Math.cos(this.yaw), -Math.sin(this.yaw));
    for (let i = 0; i < 48; i++) { const az = (i / 48) * 2 * Math.PI - Math.PI, el = this.clear(s, az, 0.3, 1), off = Math.abs(Math.abs(wrap(az - nose)) - 0.75), v = (el - 0.3) * 3.2 + off * 0.9 + Math.abs(wrap(az)) * 0.22; if (v < score) { score = v; out = { az, el }; } }
    return out;
  }
  /** Which openable piece is under a ray. */
  partAt(ray: THREE.Raycaster): CarPart | "body" | null { const h = ray.intersectObjects(this.parts, false)[0]; return h ? ((h.object.userData.part as CarPart) ?? "body") : null; }
}
