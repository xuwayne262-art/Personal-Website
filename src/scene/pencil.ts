"use client";
import * as THREE from "three";
import { create } from "zustand";
import { reducedNow } from "@/store/ui";
import { dusk } from "./materials";
import { layoutOf, place } from "./placement";
import type { Stage } from "./rig";
import { wake } from "./stage";

/** The pencil can be picked up, and it writes on the desk. What you draw stays there until you wipe it off or leave the page. */
export const INKS = ["#1c1d21", "#2f6fea", "#e2352b", "#1f9d55", "#f2a516"];
export const usePencil = create<{ ink: string; marked: boolean }>(() => ({ ink: INKS[0], marked: false }));

const W = 64, D = 48, PX = 32, TIP = 8.32;
const HELD = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-0.44, -0.74, -0.51).normalize());
const LEAN = new THREE.Vector3(-0.44, -0.74, -0.51).normalize();

/** Middle of the part of the desk you draw on, in front of everything else. */
export const pad = (s: Stage) => { const p = layoutOf(s.layout).pencil; return p ? new THREE.Vector3(s.layout === "tall" ? 0 : p.pos[0], 0, p.pos[2] + (s.layout === "tall" ? 8 : 3)) : null; };

export class Pencil {
  private paper: HTMLCanvasElement | null = null; private g: CanvasRenderingContext2D | null = null; private tex: THREE.CanvasTexture | null = null; private sheet: THREE.Mesh;
  private rest = new THREE.Matrix4(); private p0 = new THREE.Vector3(); private q0 = new THREE.Quaternion(); private one = new THREE.Vector3(1, 1, 1);
  /** 0 lying on the desk, 1 in the hand */
  hold = 0; private goal = 0; private lift = 1; private down = false;
  readonly tip = new THREE.Vector3(); private to = new THREE.Vector3(); private last: { x: number; y: number; mx: number; my: number; w: number } | null = null; private mid = new THREE.Vector3();
  readonly far = new THREE.Vector3(); private pos = new THREE.Vector3(); private quat = new THREE.Quaternion();

  constructor(private node: THREE.Object3D, root: THREE.Object3D) {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: null }, n: dusk },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      // ink by day, chalk by lamplight
      fragmentShader: "uniform sampler2D map; uniform float n; varying vec2 vUv; void main(){ vec4 t=texture2D(map,vUv); if(t.a<.004) discard; gl_FragColor=vec4(mix(t.rgb,1.-(1.-t.rgb)*.42,n),t.a); }" }));
    this.sheet.renderOrder = -0.4; this.sheet.visible = false; root.add(this.sheet);
  }
  reset(s: Stage) {
    const m = place(s.layout).pencil, c = pad(s); if (!m || !c) { this.sheet.visible = false; return; }
    this.rest.copy(m); m.decompose(this.p0, this.q0, new THREE.Vector3()); if (!this.mid.equals(c)) { this.mid.copy(c); this.wipe(); } this.sheet.position.set(c.x, 0.04, c.z); this.sheet.visible = usePencil.getState().marked;
    this.to.set(c.x + 4, 0, c.z); this.tip.copy(this.to);
  }
  take(on: boolean) { const g = on ? 1 : 0; if (g === this.goal) return; this.goal = g; if (!on) this.up(); wake.fn(); }
  over(x: number, z: number) { this.to.set(x, 0, z); if (!this.down) wake.fn(); }
  private px(x: number, z: number) { return { x: (x - this.mid.x + W / 2) * PX, y: (z - this.mid.z + D / 2) * PX }; }
  press(x: number, z: number, force: number) {
    if (!this.g) {
      const c = (this.paper = document.createElement("canvas")); c.width = W * PX; c.height = D * PX; this.g = c.getContext("2d")!; this.g.lineCap = this.g.lineJoin = "round";
      this.tex = new THREE.CanvasTexture(c); this.tex.anisotropy = 8; (this.sheet.material as THREE.ShaderMaterial).uniforms.map.value = this.tex;
    }
    const q = this.px(x, z), w = this.width(force, 0), g = this.g; this.down = true; this.over(x, z); this.last = { ...q, mx: q.x, my: q.y, w };
    g.fillStyle = g.strokeStyle = usePencil.getState().ink; g.beginPath(); g.arc(q.x, q.y, w / 2, 0, 7); g.fill(); this.show();
  }
  private width(force: number, speed: number) { return force ? 2.4 + force * 6 : Math.max(3, 6 - speed * 0.05); }
  draw(x: number, z: number, force: number) {
    const l = this.last, g = this.g; this.over(x, z); if (!l || !g) return; const q = this.px(x, z), d = Math.hypot(q.x - l.x, q.y - l.y); if (d < 0.8) return;
    const w = l.w + (this.width(force, d) - l.w) * 0.35, mx = (l.x + q.x) / 2, my = (l.y + q.y) / 2; g.lineWidth = w; g.beginPath(); g.moveTo(l.mx, l.my); g.quadraticCurveTo(l.x, l.y, mx, my); g.stroke(); this.last = { ...q, mx, my, w }; this.show();
  }
  up() { const l = this.last; if (l && this.g) { this.g.lineWidth = l.w; this.g.beginPath(); this.g.moveTo(l.mx, l.my); this.g.lineTo(l.x, l.y); this.g.stroke(); this.show(); } this.last = null; this.down = false; wake.fn(); }
  private show() { this.tex!.needsUpdate = true; this.sheet.visible = true; if (!usePencil.getState().marked) usePencil.setState({ marked: true }); wake.fn(); }
  wipe() { this.g?.clearRect(0, 0, W * PX, D * PX); if (this.tex) this.tex.needsUpdate = true; this.sheet.visible = false; usePencil.setState({ marked: false }); wake.fn(); }

  update(dt: number) {
    if (!this.goal && !this.hold) return false; const still = reducedNow(), k = still ? 1 : 1 - Math.exp(-dt * 7), f = this.down || still ? 1 : 1 - Math.exp(-dt * 20);
    this.hold += (this.goal - this.hold) * k; if (Math.abs(this.goal - this.hold) < 0.002) this.hold = this.goal; this.tip.lerp(this.to, f); const up = this.down ? 0 : 1; this.lift += (up - this.lift) * (still ? 1 : 1 - Math.exp(-dt * 26));
    const h = this.hold * this.hold * (3 - 2 * this.hold); this.pos.copy(LEAN).multiplyScalar(-TIP).add(this.tip); this.pos.y += 0.06 + this.lift * 0.9; this.far.copy(LEAN).multiplyScalar(-15).add(this.tip);
    this.node.matrix.compose(this.pos.lerp(this.p0, 1 - h).setY(this.pos.y + Math.sin(h * Math.PI) * 1.6), this.quat.copy(this.q0).slerp(HELD, h), this.one); if (!this.hold) this.node.matrix.copy(this.rest); this.node.matrixWorldNeedsUpdate = true;
    return this.hold !== this.goal || this.tip.distanceToSquared(this.to) > 1e-4 || Math.abs(up - this.lift) > 0.004;
  }
  dispose() { this.tex?.dispose(); this.sheet.geometry.dispose(); (this.sheet.material as THREE.Material).dispose(); }
}
let current: Pencil | null = null;
export const setPencil = (p: Pencil | null) => { current = p; };
export const wipe = () => current?.wipe();
if (process.env.NEXT_PUBLIC_TEST_HOOKS && typeof window !== "undefined") Object.assign(window, { __pc: () => current });
