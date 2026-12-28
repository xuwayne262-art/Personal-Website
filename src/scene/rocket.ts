import * as THREE from "three";
import { create } from "zustand";
import { rumble } from "@/lib/sound";
import { VIEWS, layoutOf, place } from "./placement";
import type { Pose, Stage } from "./rig";
import { dusk, glow } from "./materials";
import hinges from "./rocket-hinges.json";

/**
 * Starship V3 at 1:500, in centimetres. The whole flight is a pure function of T, in seconds:
 * lift-off, staging, the booster's catch, the ship's catch, and the stack standing as it began.
 */
export const flight = { T: 0, on: false, speed: 1, seconds: 18 };
export const useFlight = create<{ stage: number; flown: boolean }>(() => ({ stage: -1, flown: false }));
export const ROCKET_STAGES: [number, string, string][] = [
  [0, "Ignition", "点火"], [1.2, "Lift-off", "起飞"], [5, "The stages separate", "两级分离"], [7.6, "The booster comes back", "助推器返回"], [11.2, "Booster caught", "助推器被接住"],
  [12.7, "The ship comes back", "飞船返回"], [16.2, "Ship caught", "飞船被接住"], [17.4, "Ready to fly again", "可再次起飞"],
];
let wakeUp = () => {};
export function launch() { if (flight.on) return; flight.on = true; flight.T = 0; flight.speed = 1; useFlight.setState({ stage: 0 }); wakeUp(); }
export function skip() { if (flight.on) flight.speed = 9; }
export const onFlight = (f: () => void) => { wakeUp = f; };

const clamp = THREE.MathUtils.clamp, span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10), step = (t: number, a: number, b: number) => ease(span(t, a, b));
/** Smooth monotone curve through (time, value) keys: no overshoot between them. */
function curve(K: [number, number][]) {
  const n = K.length, d = K.slice(1).map((k, i) => (k[1] - K[i][1]) / (k[0] - K[i][0])), m = K.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => { if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (x - K[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; };
}

// ---- the vehicle in space. Metres on the real thing times 0.2.
const BASE = 16.2 * 0.2, SHIP = 72.3 * 0.2, WIND = (32 * Math.PI) / 180, UP = 5.0;
const wind = new THREE.Vector3(Math.cos(WIND), 0, Math.sin(WIND)), belly = new THREE.Quaternion().setFromUnitVectors(wind, new THREE.Vector3(0, -1, 0));
const bY = curve([[1.2, 0], [2.2, 3.2], [3.2, 13], [4.2, 29], [5, 45], [6, 57], [7, 61], [8, 56], [9.2, 34], [10.3, 10], [11.2, 2.8], [11.7, 2.8], [12.7, 0]]);
const bX = curve([[3, 0], [5, 2.4], [6.4, 9], [7.6, 11], [9.2, 6], [10.6, 1.1], [11.3, 0]]);
const bTilt = curve([[3, 0], [4.8, -0.07], [5.6, -0.5], [6.6, -1.5], [7.8, -0.45], [9, 0.16], [10.2, -0.1], [11.1, 0]]);
const sY = curve([[UP, 45], [5.6, 56], [6.4, 82], [7.4, 140]]), sX = curve([[UP, 2.4], [7.4, 16]]);
const rY = curve([[11.8, 84], [13.2, 42], [14.4, 17], [15.3, 6.2], [16.2, 1.2], [16.5, 1.2], [17.4, 0]]), rX = curve([[11.8, 11], [13.6, 5], [15, 2.4], [16.1, 0]]);
/** On a narrow screen the ship comes home from closer in, so it stays in the picture. */
let close = 1;
const flop = curve([[14, 1], [14.7, 0.45], [15.25, -0.1], [16, 0]]);
const carriage = curve([[0, 24.5], [5.5, 24.5], [8, 17.35], [11.7, 17.35], [12.7, 14.55], [13.2, 14.55], [15.2, 25.7], [16.5, 25.7], [17.4, 24.5]]);
const arms = curve([[0, 0.2], [1.1, 0.72], [10.5, 0.72], [11.25, 0], [12.7, 0], [13.2, 0.7], [15.5, 0.62], [16.25, 0], [17.4, 0], [18, 0.2]]);
const bBurn = (T: number) => (T < 1.2 ? step(T, 0.25, 0.9) : 1) * (1 - step(T, 4.75, 5.05)) + 0.8 * step(T, 9.3, 9.6) * (1 - step(T, 11.3, 11.8)) + 0.45 * step(T, 6.4, 6.6) * (1 - step(T, 7.2, 7.5));
const sBurn = (T: number) => step(T, 4.9, 5.15) * (1 - step(T, 7.2, 7.4)) + 0.8 * step(T, 14.2, 14.5) * (1 - step(T, 16.2, 16.7));

interface P { pos: THREE.Vector3; quat: THREE.Quaternion }
const Z = new THREE.Vector3(0, 0, 1), I = new THREE.Quaternion(), v1 = new THREE.Vector3();
function boosterAt(T: number, o: P) { const c = 8; o.quat.setFromAxisAngle(Z, bTilt(T)); o.pos.set(0, c, 0).applyQuaternion(o.quat); o.pos.set(bX(T) - o.pos.x, BASE + bY(T) + c - o.pos.y, 0); return o; }
function shipAt(T: number, o: P) {
  if (T <= UP) { boosterAt(T, o); o.pos.add(v1.set(0, SHIP, 0).applyQuaternion(o.quat)); return o; }
  if (T < 9.5) { o.quat.setFromAxisAngle(Z, -0.07 - 0.16 * step(T, 5, 7)); o.pos.set(sX(T) + 0.6, BASE + SHIP + sY(T), 0); return o; }
  const k = flop(T), c = 5; o.quat.copy(I).slerp(belly, Math.abs(k)); if (k < 0) o.quat.invert();
  o.pos.set(0, c, 0).applyQuaternion(o.quat); const x = rX(T) * close; o.pos.set(x - o.pos.x, BASE + SHIP + rY(T) + c - o.pos.y, x * 0.25 - o.pos.z); return o;
}

// ---- how you see it
const others = ["ipad", "iphone", "monitor", "airpods", "car", "pencil"];
const SIZE: Record<string, [number, number, number]> = { ipad: [14, 11, 0.4], iphone: [3.6, 7.5, 0.5], monitor: [8.8, 5.5, 0.5], airpods: [3.1, 2.4, 1.2], car: [13.6, 8.1, 7], pencil: [8.3, 0.4, 0.4] };
let angle: { key: string; az: number; el: number } | null = null;
/** Stand where nothing else on the desk is in the way. */
function clearing(s: Stage) {
  const key = `${s.layout}${s.vw}x${s.vh}`; if (angle?.key === key) return angle;
  const c = layoutOf(s.layout).rocket!, M = place(s.layout), cam = new THREE.PerspectiveCamera(VIEWS[s.layout].fov, s.vw / s.vh, 0.5, 900), v = new THREE.Vector3(); let best = { key, az: 0, el: 0.12 }, low = Infinity;
  for (const el of [0.1, 0.18, 0.28, 0.4]) for (let i = 0; i <= 12; i++) for (const sg of [1, -1]) {
    const az = sg * i * 0.1, p = frame(s, az, el, 0); cam.position.copy(p.pos); cam.quaternion.copy(p.quat); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const far = v.setFromMatrixPosition(M.rocket).applyMatrix4(cam.matrixWorldInverse).z; let bad = Math.abs(az) * 0.6 + el * 1.2 + 1.5 * Math.max(0, -(az - (c.yaw * Math.PI) / 180) - 0.25) + 0.5 * Math.max(0, az - (c.yaw * Math.PI) / 180 - 0.5); // the tower stands on its left: do not look through it
    for (const n of others) { const m = M[n]; if (!m) continue; const [x, y, z] = SIZE[n]; let hit = 0; for (let j = 0; j < 27; j++) { v.set(((j % 3) - 1) * x, n === "car" ? (((j / 3) | 0) % 3) * 0.5 * y : (((j / 3 | 0) % 3) - 1) * y, (((j / 9) | 0) - 1) * z).applyMatrix4(m); const d = v.clone().applyMatrix4(cam.matrixWorldInverse).z; if (d < far - 1) continue; if (d > -1) { hit += 2; continue; } v.project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) hit += Math.abs(v.x) < 0.45 / Math.max(0.6, s.vw / s.vh) + 0.1 && v.y > -0.75 ? 3 : 0.35; } bad += hit * 0.5; }
    if (bad < low) { low = bad; best = { key, az, el }; }
  }
  return (angle = best);
}
function frame(s: Stage, az: number, el: number, lift: number): Pose {
  const c = layoutOf(s.layout).rocket!, k = c.scale, t = Math.tan((VIEWS[s.layout].fov * Math.PI) / 360), asp = s.vw / s.vh, short = s.vh < 500;
  const d = Math.max((short ? 22.5 : 21.8) / t, 9.4 / (t * asp)) * k, low = Math.min(12.4, 10.6 + Math.max(0, 9.4 / asp - 21.8) * 0.2), a = (c.yaw * Math.PI) / 180;
  const at = new THREE.Vector3(c.pos[0] - 1.6 * k * Math.cos(a), c.pos[1] + (low + lift) * k, c.pos[2] + 1.6 * k * Math.sin(a)), pos = new THREE.Vector3(at.x + d * Math.cos(el) * Math.sin(az), c.pos[1] + (low + lift * 0.55) * k + d * Math.sin(el), at.z + d * Math.cos(el) * Math.cos(az));
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, at, new THREE.Vector3(0, 1, 0))) };
}
const follow = curve([[1.4, 0], [3, 8], [5.2, 41], [6.4, 50], [7.4, 48], [9.4, 22], [11, 2], [11.8, 0], [12.3, 4], [13.2, 33], [14.6, 14], [16, 2], [17, 0]]);
export function rocketView(s: Stage, T: number, still: boolean): Pose {
  const a = clearing(s), p = frame(s, a.az, a.el, still ? 0 : follow(T)); if (still) return p;
  const k = layoutOf(s.layout).rocket!.scale, sh = 0.05 * k * bBurn(T) * (T < 5 ? 1 - step(T, 2.4, 4.6) : 0.35); if (sh > 0) { p.pos.x += sh * Math.sin(T * 61); p.pos.y += sh * Math.sin(T * 73 + 1); }
  return p;
}

// ---- surfaces
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vn(p);p=p*2.03+17.1;w*=.5;}return a;}`;
function skin(o: THREE.MeshPhysicalMaterialParameters, body: string, sky = true) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o });
  m.customProgramCacheKey = () => body + sky;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;\n${NOISE}\nfloat rgh=0.,mtl=-1.;`).replace("#include <color_fragment>", `#include <color_fragment>\n${body}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+rgh,.05,1.);").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif(mtl>=0.) metalnessFactor=mtl;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=smoothstep(.8,.45,vP.y)*(.55+.6*vn(vP.xz*9.));").replace("#include <aomap_fragment>", sky ? "#include <aomap_fragment>\nreflectedLight.indirectSpecular*=smoothstep(.05,.7,vColor.a);" : "#include <aomap_fragment>");
  };
  return m;
}
/** Rolled steel rings, 1.83 m tall, each welded once up its side; no two take the light quite alike. */
const RINGS = `float an=atan(vP.z,vP.x), hull=smoothstep(.03,.0,abs(length(vP.xz)-.9)); if(vP.y>7.5) hull=1.;
  float ry=vP.y/.366, ri=floor(ry), fy=fwidth(ry), seam=1.-smoothstep(0.,.018+fy,min(fract(ry),1.-fract(ry)));
  float sx=fract(an/6.28318+h1(vec2(ri,3.))), fx=fwidth(an)*.16; seam=max(seam,(1.-smoothstep(0.,.0012+fx,min(sx,1.-sx)))*step(fx,.2));
  float tone=h1(vec2(ri,9.)), grain=vn(vec2(an*26.,vP.y*3.))-.5; float near_=clamp(1.3-fy*2.2,0.,1.);
  diffuseColor.rgb*=mix(1.,(.93+.12*tone+.05*grain)*(1.-.2*seam),hull*near_);
  float nx=normalize(vNormal).x; diffuseColor.rgb*=mix(1.,.6+.72*exp(-pow((nx+.38)*3.1,2.))+.3*exp(-pow((nx-.62)*5.,2.))+.05*(tone-.5),hull*.85); rgh=hull*near_*((tone-.5)*.1+seam*.16+grain*.05);`;
/** Hexagonal ceramic tiles on the windward side. A tile is there or it is not, which is what makes the edge ragged. */
const TILES = `${RINGS} float wa=mod(an-${WIND.toFixed(4)}+9.42478,6.28318)-3.14159; float rad=max(length(vP.xz),.12);
  vec2 g=vec2(wa*.9,vP.y)/.118, s=vec2(1.,1.7320508), ha=mod(g,s)-s*.5, hb=mod(g+s*.5,s)-s*.5, hx=dot(ha,ha)<dot(hb,hb)?ha:hb, id=g-hx; vec2 ax=abs(hx);
  float edge=.5-max(dot(ax,s*.5),ax.x), aw=fwidth(g.y)*.9, lim=1.62+.5*smoothstep(8.4,10.2,vP.y)+.05*sin(id.y*.33)+.05*(h1(floor(id*3.))-.5);
  float on=step(abs(id.x*.118/.9),lim)*step(.05,vP.y); float line=(1.-smoothstep(.0,.05+aw,edge))*clamp(1.4-aw*2.,0.,1.), hv=h1(floor(id*7.)+2.);
  vec3 tc=mix(vec3(.013,.0135,.015),vec3(.034,.034,.036),hv*hv)*(1.-.6*line)+vec3(.02)*step(.985,hv);
  diffuseColor.rgb=mix(diffuseColor.rgb,tc*vColor.r,on); mtl=mix(1.,0.,on); rgh=mix(rgh,.24+.12*hv,on);`;
const FLAP = `vec2 g=vec2(length(vP.xz),vP.y)/.118, s=vec2(1.,1.7320508), ha=mod(g,s)-s*.5, hb=mod(g+s*.5,s)-s*.5, hx=dot(ha,ha)<dot(hb,hb)?ha:hb, id=g-hx; vec2 ax=abs(hx); float aw=fwidth(g.y)+fwidth(g.x);
  float line=(1.-smoothstep(0.,.05+aw,.5-max(dot(ax,s*.5),ax.x)))*clamp(1.4-aw,0.,1.); diffuseColor.rgb*=(.8+.5*h1(floor(id*7.)))*(1.-.55*line);`;

const plume = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, T: { value: 0 }, len: { value: 1 }, hot: { value: 0 } },
  vertexShader: `uniform float k,T,len; varying float vv,vf; varying vec2 q; void main(){ float v=uv.y; vv=v; q=vec2(uv.x*6.2832,v); float r=mix(.86,1.18,smoothstep(0.,.18,v))*mix(1.,.34,smoothstep(.2,1.,v)); r*=1.+.05*sin(v*34.-T*46.);
    vec3 p=vec3(position.x*r,-v*len,position.z*r); vec4 mv=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*vec3(position.x,.12,position.z)); vf=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float k,T,hot; varying float vv,vf; varying vec2 q; ${NOISE}
    void main(){ float n=fbm(vec2(sin(q.x)*2.+cos(q.x)*1.3,q.y*5.-T*13.)), soft=pow(vf,mix(1.25,.8,hot)); float body=(1.-smoothstep(.3,1.,vv+n*.42-.2)); float dia=.5+.5*cos(vv*42.);
      vec3 outer=mix(vec3(1.,.47,.1),vec3(.93,.2,.16),smoothstep(.15,.95,vv+n*.2)), core=mix(vec3(1.,.93,.7),vec3(1.,.66,.2),vv*1.2)+dia*.06;
      float a=k*body*soft*mix(.86,.95,hot)*smoothstep(0.,.02,vv+.012); gl_FragColor=vec4(mix(outer,core,hot),a*(.72+.4*n)); #include <colorspace_fragment>
    }`.replace("#include <colorspace_fragment>\n", "\n#include <colorspace_fragment>\n").replace(/vec3\(([\d.]+),([\d.]+),([\d.]+)\)/g, (_, r, g, b) => `vec3(${[r, g, b].map((x: string) => Math.pow(Number(x), 2.2).toFixed(4)).join(",")})`),
});

// ---- smoke: every puff's place, size and light follow from its birth and the clock
interface Puff { at: number; life: number; from: THREE.Vector3; go: THREE.Vector3; r0: number; r1: number; a: number; hot: number; seed: number }
function puffs() {
  const L: Puff[] = [], rnd = (() => { let x = 7; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; })(), o: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // rolling out of the trench both ways, then round the whole pad
  for (let i = 0; i < 96; i++) { const u = i / 96, side = i % 2 ? 1 : -1, a = rnd() * 6.283, wide = i % 3 === 0, d = 4 + rnd() * 5.5; L.push({ at: 0.35 + u * 3.1, life: 3 + rnd() * 2.2, from: V((rnd() - 0.5) * 1.6, 0.5, wide ? 0 : side * 1.6), go: wide ? V(Math.cos(a) * d, 1.2 + rnd() * 1.8, Math.sin(a) * d * 0.8) : V((rnd() - 0.5) * 5, 0.8 + rnd() * 1.8, side * d), r0: 0.7, r1: 2.1 + rnd() * 1.7, a: 0.9, hot: 1, seed: rnd() }); }
  // the column it climbs on
  for (let i = 0; i < 54; i++) { const at = 1.35 + (i / 54) * 3.5; boosterAt(at, o); const y = o.pos.y - 3.4 - rnd() * 3; if (y < 1) continue; L.push({ at: at + 0.12, life: 2 + rnd() * 1.4, from: V(o.pos.x + (rnd() - 0.5) * 0.5, y, (rnd() - 0.5) * 0.5), go: V((rnd() - 0.5) * 2.2, -1.2, (rnd() - 0.5) * 2.2), r0: 0.65, r1: 1.7 + rnd() * 0.9, a: 0.62, hot: 0.7, seed: rnd() }); }
  // staging
  for (let i = 0; i < 16; i++) { boosterAt(5, o); const a = rnd() * 6.283; L.push({ at: 4.95 + rnd() * 0.25, life: 1.1 + rnd() * 0.6, from: V(o.pos.x + 1, o.pos.y + SHIP, 0), go: V(Math.cos(a) * 3.4, (rnd() - 0.4) * 2, Math.sin(a) * 3.4), r0: 0.4, r1: 1.7, a: 0.5, hot: 0.8, seed: rnd() }); }
  // the booster's landing burn, then the ship's
  for (let i = 0; i < 40; i++) { const at = 9.7 + (i / 40) * 1.9; boosterAt(at, o); const low = at > 10.4, a = rnd() * 6.283, d = 2 + rnd() * 3.4; L.push({ at: at + 0.1, life: 1.6 + rnd() * 1.2, from: V(o.pos.x, low ? 1.4 : o.pos.y - 2.6, 0), go: low ? V(Math.cos(a) * d, 0.8 + rnd(), Math.sin(a) * d) : V((rnd() - 0.5) * 1.6, 0.6, (rnd() - 0.5) * 1.6), r0: 0.45, r1: 1.5 + rnd(), a: 0.6, hot: 0.7, seed: rnd() }); }
  for (let i = 0; i < 44; i++) { const at = 14.4 + (i / 44) * 2; shipAt(at, o); v1.set(0, -2.6, 0).applyQuaternion(o.quat).add(o.pos); L.push({ at: at + 0.1, life: 0.7 + rnd() * 0.6, from: v1.clone(), go: V((rnd() - 0.5) * 2.4, -1.4 + rnd(), (rnd() - 0.5) * 2.4), r0: 0.45, r1: 1.2 + rnd() * 0.7, a: 0.34, hot: 0.6, seed: rnd() }); }
  return L;
}

export interface Rocket { pose: (T: number, cam: THREE.Camera) => void; dispose: () => void }
export function makeRocket(src: THREE.Object3D, root: THREE.Object3D): Rocket {
  const H = hinges as Record<string, number[]>, W = THREE.MeshPhysicalMaterial, S = { envMapIntensity: 1.12, metalness: 1 };
  const mats: Record<string, THREE.MeshPhysicalMaterial> = {
    steel: skin({ ...S, color: "#cfd1d4", roughness: 0.27 }, RINGS), ship: skin({ ...S, color: "#d3d5d8", roughness: 0.24 }, TILES), flap: skin({ color: "#191a1c", roughness: 0.5 }, FLAP), tile: skin({ color: "#141517", roughness: 0.6 }, ""),
    titanium: skin({ ...S, color: "#77797e", roughness: 0.4 }, ""), engine: skin({ ...S, color: "#8b8681", roughness: 0.3 }, ""), soot: skin({ color: "#161617", roughness: 0.85, side: THREE.DoubleSide }, ""), dark: skin({ color: "#1b1c1f", roughness: 0.6 }, ""),
    concrete: new W({ color: "#f1f1f0", vertexColors: true, roughness: 0.5, envMapIntensity: 1.2 }), matte: new W({ color: "#c9cbce", vertexColors: true, roughness: 0.55 }), tower: skin({ color: "#71757d", metalness: 0.2, roughness: 0.5, envMapIntensity: 1.3 }, ""), lamp: new W({ color: "#ffffff", vertexColors: true, roughness: 0.25 }),
  };
  const fire = { b: [mats.engine.clone(), mats.soot.clone()], s: [mats.engine.clone(), mats.soot.clone()] };
  for (const [k, o] of [["engine", 0], ["soot", 1]] as const) for (const w of ["b", "s"] as const) { const m = fire[w][o]; m.onBeforeCompile = mats[k].onBeforeCompile; m.customProgramCacheKey = mats[k].customProgramCacheKey; m.emissive.set("#ff7a26"); m.emissiveIntensity = 0; }
  const G: Record<string, THREE.Group> = {}, all: THREE.BufferGeometry[] = [], v = new THREE.Vector3(); src.updateMatrixWorld(true);
  const node = (n: string) => (G[n] ??= Object.assign(new THREE.Group(), { name: n }));
  for (const [n, p] of [["pad", ""], ["carriage", ""], ["booster", ""], ["ship", ""], ["arm_l", "carriage"], ["arm_r", "carriage"], ["fin_0", "booster"], ["fin_1", "booster"], ["fin_2", "booster"], ["flap_fl", "ship"], ["flap_fr", "ship"], ["flap_al", "ship"], ["flap_ar", "ship"]]) {
    (p ? node(p) : root).add(node(n)); const h = H[n] ?? [0, 0, 0], q = p ? H[p] ?? [0, 0, 0] : [0, 0, 0]; G[n].position.set(h[0] - q[0], h[1] - q[1], h[2] - q[2]);
  }
  src.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; let holder: THREE.Object3D | null = m; while (holder && !holder.name.includes("__")) holder = holder.parent; const [n, mat] = (holder?.name ?? "pad__matte").replace(/\.\d+$/, "").split("__"), h = H[n] ?? [0, 0, 0];
    // back to plain centimetres, so patterns land on real coordinates and hinges turn where they should
    const g = m.geometry.clone(), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); a[i * 3] = v.x - h[0]; a[i * 3 + 1] = v.y - h[1]; a[i * 3 + 2] = v.z - h[2]; }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); all.push(g); (m.material as THREE.Material).dispose(); m.geometry.dispose();
    const w = n === "booster" ? "b" : n === "ship" ? "s" : null; G[n].add(new THREE.Mesh(g, w && mat === "engine" ? fire[w][0] : w && mat === "soot" ? fire[w][1] : mats[mat] ?? mats.dark));
  });
  // plumes: a coloured sheath and a pale core
  const tube = new THREE.CylinderGeometry(1, 1, 1, 40, 48, true); all.push(tube);
  { const uv = tube.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  const jet = (g: THREE.Object3D, r: number) => [0, 1].map((hot) => { const m = new THREE.Mesh(tube, plume()); m.material.uniforms.hot.value = hot; m.scale.set(r * (hot ? 0.62 : 1), 1, r * (hot ? 0.62 : 1)); m.frustumCulled = false; m.renderOrder = 4 + hot; g.add(m); return m; });
  const jb = jet(G.booster, 0.92), js = jet(G.ship, 0.72);
  // smoke
  const list = puffs(), N = list.length, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); all.push(geo);
  const c4 = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), d4 = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute("c", c4); geo.setAttribute("d", d4);
  const smoke = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { n: dusk, blaze },
    vertexShader: `attribute vec4 c,d; varying vec2 u; varying vec4 vd; varying float hy0; void main(){ u=position.xy; vd=d; hy0=c.y+position.y*c.w; vec4 mv=modelViewMatrix*vec4(c.xyz,1.); float k=length(modelMatrix[0].xyz); mv.xy+=position.xy*c.w*k; mv.z+=c.w*k*.35; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float n,blaze; varying vec2 u; varying vec4 vd; varying float hy0; ${NOISE}
      void main(){ float r=length(u); if(r>1.) discard; float s=vd.y*61.; vec2 p=u*1.5+s; float nz=fbm(p+vec2(0.,-vd.w*.5)), n2=fbm(p*2.1+nz*1.6+9.); float d=1.-smoothstep(.38,1.,r+(nz-.5)*.95+(n2-.5)*.3); if(d*vd.x<.004) discard;
        vec2 e=vec2(.09,0.); float hx=fbm(p+e.xy+vec2(0.,-vd.w*.5))-nz, hy=fbm(p+e.yx+vec2(0.,-vd.w*.5))-nz; float z=sqrt(max(0.,1.-r*r)); vec3 N=normalize(vec3(u.x*.9-hx*5.,u.y*.9-hy*5.,z+.35));
        float l=clamp(dot(N,normalize(vec3(-.45,.8,.42)))*.55+.5,0.,1.); vec3 col=mix(vec3(.2,.215,.25),vec3(.9,.905,.92),smoothstep(.12,1.,l)); col*=mix(vec3(1.),vec3(.05,.05,.07)+vec3(.5,.24,.1)*blaze*(.4+.6*l),n); col=mix(col,vec3(1.,.42,.1),vd.z*(.35+.65*(1.-r))*(.6+.6*n2));
        gl_FragColor=vec4(col,d*vd.x*smoothstep(0.,1.2,hy0+(nz-.5)));
        #include <colorspace_fragment>
      }`,
  }));
  smoke.frustumCulled = false; smoke.renderOrder = 3; root.add(smoke);
  const o: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, live: { p: Puff; age: number; x: number; y: number; z: number; w: number }[] = [], eye = new THREE.Vector3(), inv = new THREE.Matrix4(); let last = -1;
  const pose = (T: number, cam: THREE.Camera) => {
    if (T === 0 && last === 0) return; last = T; close = clamp((cam as THREE.PerspectiveCamera).aspect / 1.1, 0.4, 1);
    boosterAt(T, o); G.booster.position.copy(o.pos); G.booster.quaternion.copy(o.quat); shipAt(T, o); G.ship.position.copy(o.pos); G.ship.quaternion.copy(o.quat); G.ship.visible = T < 7.4 || T > 11.8;
    G.carriage.position.y = carriage(T); const a = arms(T); G.arm_l.rotation.y = -a; G.arm_r.rotation.y = a;
    const steer = step(T, 7.4, 8) * (1 - step(T, 11, 11.6)); for (let i = 0; i < 3; i++) G[`fin_${i}`].quaternion.setFromAxisAngle(v.fromArray(H[`fin_${i}`]).setY(0).normalize(), steer * 0.32 * Math.sin(T * (2.6 + i * 0.7) + i * 2));
    // flaps fold back against the air and trim it all the way down
    const fall = step(T, 11.8, 12.3) * (1 - step(T, 14.6, 15.4)); for (const [n, i] of [["flap_fl", 0], ["flap_fr", 1], ["flap_al", 2], ["flap_ar", 3]] as const) G[n].rotation.y = (i % 2 ? 1 : -1) * (i < 2 ? 1 : 1) * fall * (0.5 + 0.22 * Math.sin(T * 5.3 + i * 1.7));
    const b = bBurn(T), s = sBurn(T), fl = 1 + 0.05 * Math.sin(T * 57) + 0.04 * Math.sin(T * 91), sea = 1 - 0.35 * step(T, 9, 9.4);
    for (const [j, k, L] of [[jb, b, 8.6 * sea], [js, s, 5.2]] as const) j.forEach((m, i) => { const u = m.material.uniforms; m.visible = k > 0.01; u.k.value = Math.min(1, k * 1.25); u.T.value = T; u.len.value = L * (0.35 + 0.65 * k) * fl * (i ? 0.62 : 1); });
    // on the mount the flame has only the height of the table to live in
    const h = G.booster.position.y - 0.3; for (const m of jb) m.material.uniforms.len.value = Math.min(m.material.uniforms.len.value, Math.max(2.6, h * 1.02));
    fire.b[0].emissiveIntensity = 1.5 * b; fire.b[1].emissiveIntensity = 1.5 * b; fire.s[0].emissiveIntensity = 1.4 * s; fire.s[1].emissiveIntensity = 1.4 * s;
    { const y = Math.min(b ? G.booster.position.y : 1e3, s ? G.ship.position.y - 6 : 1e3); blaze.value = Math.max(b, s * 0.8) * fl; glow.fire.value.set(root.matrix.elements[12], root.matrix.elements[14], blaze.value * Math.exp(-Math.max(0, y - 3) / 22)); }
    // smoke, far to near
    live.length = 0; inv.copy(root.matrixWorld).invert(); eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv);
    if (T > 0) for (const p of list) { const age = T - p.at; if (age <= 0 || age >= p.life) continue; const g = 1 - Math.exp(-age * 1.5), x = p.from.x + p.go.x * g, y = Math.max(0.3, p.from.y + p.go.y * g + age * 0.16), z = p.from.z + p.go.z * g; live.push({ p, age, x, y, z, w: (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 }); }
    live.sort((m, n) => n.w - m.w); geo.instanceCount = live.length; smoke.visible = live.length > 0;
    live.forEach(({ p, age, x, y, z }, i) => { const u = age / p.life; c4.setXYZW(i, x, y, z, p.r0 + (p.r1 - p.r0) * (1 - Math.exp(-age * 1.7))); d4.setXYZW(i, p.a * smoothIn(age / 0.18) * (1 - u) ** 1.1, p.seed, p.hot * Math.exp(-age * 5), age); }); c4.needsUpdate = d4.needsUpdate = true;
    rumble(T > 0 ? Math.max(b * (T < 5 ? 1 - 0.7 * step(T, 2.5, 5) : 0.6), 0.4 * s * (T > 9 ? 1 : 0)) : 0);
  };
  return { pose, dispose: () => { rumble(0); all.forEach((g) => g.dispose()); Object.values(mats).forEach((m) => m.dispose()); [...fire.b, ...fire.s, ...jb.map((m) => m.material), ...js.map((m) => m.material), smoke.material as THREE.Material].forEach((m) => m.dispose()); } };
}
const blaze = { value: 0 };
const smoothIn = (x: number) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
if (process.env.NEXT_PUBLIC_TEST_HOOKS && typeof window !== "undefined") Object.assign(window, { __rk: { flight, launch, skip, useFlight, wake: () => wakeUp() } });
