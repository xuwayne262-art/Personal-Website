import { Matrix4, Vector3 } from "three";
import layouts from "./layouts.json";
import anchors from "./anchors.json";

/** Where every object stands. The same maths runs in tools/models/build.py, so baked shadows line up. */
export type LayoutName = keyof typeof layouts;
export type DeviceName = "ipad" | "iphone" | "monitor";
interface Spot { pos: number[]; yaw: number; tilt: number; roll: number; scale: number; portrait?: boolean; stand?: boolean }
export const layoutOf = (n: LayoutName) => layouts[n] as unknown as Partial<Record<"ipad" | "iphone" | "airpods" | "monitor" | "pencil" | "car" | "rocket", Spot>>;

const rad = Math.PI / 180;
const T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
const Rx = (d: number) => new Matrix4().makeRotationX(d * rad);
const Ry = (d: number) => new Matrix4().makeRotationY(d * rad);
const Rz = (d: number) => new Matrix4().makeRotationZ(d * rad);
const mul = (...m: Matrix4[]) => m.reduce((a, b) => a.clone().multiply(b));

export const BUD_X = 1.52, SEAM = 0.74, HINGE_Z = -1.05;

export function place(name: LayoutName) {
  const L = layoutOf(name), out: Record<string, Matrix4> = {};
  for (const [n, c] of Object.entries(L)) {
    const base = mul(T(c.pos[0], c.pos[1], c.pos[2]), Ry(c.yaw), new Matrix4().makeScale(c.scale, c.scale, c.scale));
    if (n === "ipad") {
      const h = c.portrait ? 28.16 : 21.55, t = c.tilt * rad;
      const up = new Vector3(0, Math.cos(t), -Math.sin(t)), o = new Vector3(0, Math.sin(t), Math.cos(t));
      const ctr = new Vector3(0, anchors.rest[1], anchors.rest[0]).addScaledVector(up, h / 2).addScaledVector(o, 0.3);
      out.ipad = mul(base, T(ctr.x, ctr.y, ctr.z), Rx(-c.tilt), c.portrait ? Rz(90) : new Matrix4());
      out.ipad_stand = base;
    } else if (n === "iphone") {
      if (c.stand) { out.iphone = mul(base, T(0, 10.4, -1.75), Rx(-c.tilt), T(0, -1.1, 1)); out.iphone_stand = base; }
      else out.iphone = mul(base, T(0, 0.72, 0), Rx(-90 + 1.9));
    } else if (n === "monitor") { out.monitor = mul(base, T(0, 7.9, -0.9), Rx(-c.tilt)); out.monitor_stand = base; }
    else if (n === "airpods") out.airpods = mul(base, T(0, 2.36, 0));
    else if (n === "car") out.car = base;
    else if (n === "rocket") out.rocket = base;
    else if (n === "pencil") out.pencil = mul(base, T(0, 0.446, 0));
  }
  return out;
}

/** Physical screens, in centimetres, and how far their surface sits in front of the device's centre. */
export const SCREENS: Record<DeviceName, { w: number; h: number; z: number; r: number; bw: number; bh: number }> = {
  ipad: { w: 26.48, h: 19.86, z: 0.2824, r: 0.96, bw: 28.16, bh: 21.55 },
  iphone: { w: 6.66, h: 14.48, z: 0.4605, r: 0.95, bw: 7.19, bh: 15.0 },
  monitor: { w: 16.7, h: 10.1, z: 0.329, r: 0.3, bw: 17.6, bh: 11 },
};
/** The baked light map's footprint on the desk: width, depth, centre z. */
export const DESK: Record<LayoutName, [number, number, number]> = { wide: [122, 88, 0], tall: [76, 84, 6], phone: [40, 44, 3], land: [68, 58, -2] };

/** Opening view per layout: what to look at, from which direction, and how much must stay in frame. */
export const VIEWS: Record<LayoutName, { target: [number, number, number]; pitch: number; hw: number; hh: number; fov: number }> = {
  wide: { target: [-3.18, 10.06, 1], pitch: 23.77, hw: 38.67, hh: 18, fov: 24 },
  tall: { target: [-1.19, 10.72, 4], pitch: 28.24, hw: 21.7, hh: 26, fov: 24 },
  phone: { target: [-0.83, 5.22, 1], pitch: 24.92, hw: 9.07, hh: 17.5, fov: 24 },
  land: { target: [-1.96, 7.94, 0], pitch: 17, hw: 18, hh: 12, fov: 24 },
};
