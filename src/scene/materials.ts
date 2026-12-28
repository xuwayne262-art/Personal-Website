import * as THREE from "three";

/** Vertex alpha says how much sky a corner sees: no sky, no reflection. */
function open(m: THREE.MeshPhysicalMaterial) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <aomap_fragment>", `#include <aomap_fragment>
    float sky = smoothstep( 0.18, 0.75, vColor.a ); reflectedLight.indirectSpecular *= sky;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= sky;
    #endif`); };
  return m;
}

/** A white photo studio: a big overhead softbox, two side cards, and black flags so metal and glass have something to describe. */
export function studio(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), geo: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const card = (w: number, h: number, pos: [number, number, number], v: number, tint = 0xffffff) => {
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide });
    const q = new THREE.Mesh(g, m); q.position.set(...pos); q.lookAt(0, 0, 0); s.add(q); geo.push(g); mats.push(m);
  };
  const g = new THREE.SphereGeometry(60, 48, 32), c: number[] = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 60, x = p.getX(i) / 60;
    // ceiling mid-grey, horizon darker, floor is the lit white desk
    const v = y < -0.05 ? 0.98 : THREE.MathUtils.lerp(0.34, 0.66, Math.min(1, Math.max(0, y) * 1.3)) * (1 - 0.18 * Math.abs(x));
    c.push(v, v, v * 1.01);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); s.add(new THREE.Mesh(g, m)); geo.push(g); mats.push(m);
  card(34, 22, [-16, 34, -10], 5.2, 0xfffdf9); // key, high and behind
  card(9, 26, [38, 12, 12], 2.6, 0xfbfcff);    // right strip
  card(6, 22, [-40, 9, 14], 1.9);              // left strip
  card(26, 5, [4, 22, 34], 1.5);               // front bounce
  card(8, 34, [30, 6, -34], 0.05); card(8, 34, [-32, 4, -26], 0.05); card(50, 3, [0, -1.5, 44], 0.12); // flags
  const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(s, 0.012); pm.dispose();
  geo.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose());
  return rt;
}

/** The same room after dark: one warm lamp overhead and a cool window to the side. */
export function lamplight(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), all: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
  const add = (g: THREE.BufferGeometry, color: THREE.Color, side: THREE.Side = THREE.DoubleSide) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side })); s.add(m); all.push(m); return m; };
  const card = (w: number, h: number, pos: [number, number, number], v: number, tint: string) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.Color(tint).multiplyScalar(v)); m.position.set(...pos); m.lookAt(0, 0, 0); };
  add(new THREE.SphereGeometry(60, 32, 24), new THREE.Color("#0b0d14").multiplyScalar(1.6), THREE.BackSide);
  const floor = add(new THREE.CircleGeometry(40, 40), new THREE.Color("#5a4a38").multiplyScalar(0.5)); floor.rotation.x = -Math.PI / 2; floor.position.y = -4;
  card(17, 13, [-10, 34, 2], 8.5, "#ffe3c2"); card(7, 28, [40, 13, 4], 2.6, "#a9c4ff"); card(4, 24, [-42, 10, 8], 1.8, "#93aeff"); card(12, 40, [-36, 16, -28], 1.5, "#b9ccff"); card(20, 3, [0, 20, 36], 1.7, "#ffeedd");
  const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(s, 0.012); pm.dispose(); all.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); return rt;
}

export const PAPER = new THREE.Color("#f1f1f2"), NIGHT = new THREE.Color("#0c0c10");
/** 0 by day, 1 with the lights down. Shared by every surface that is not lit by the studio. */
export const dusk = { value: 0 };
/** What throws light onto the desk after dark. Positions are on the desk, in centimetres. */
export const glow = {
  lamp: { value: 0 }, heart: { value: new THREE.Vector3(0, 0, 40) },
  screens: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0)) }, // x, z, reach, strength
  beam: { value: new THREE.Vector4(0, 0, 1, 0) }, lit: { value: 0 }, // nose x, z, heading x, z
  fire: { value: new THREE.Vector3(0, 0, 0) },
  rest: { value: new THREE.Vector4(0, 0, 1, 0) }, held: { value: 0 }, tip: { value: new THREE.Vector4() },
};

/** The desk is the background: same colour, multiplied by light baked in Cycles, so there is no edge to find. */
export function deskMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, paper: { value: PAPER }, dark: { value: NIGHT }, size: { value: new THREE.Vector2(1, 1) }, shade: { value: new THREE.Color("#8d9099") }, k: { value: 1 }, n: dusk, ...glow },
    vertexShader: "varying vec2 vUv,w; void main(){ vUv=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform vec3 paper,shade,dark,heart,fire; uniform float k,n,lamp,lit,held; uniform vec4 screens[3],beam,rest,tip; varying vec2 vUv,w;
      float seg(vec2 p,vec2 a,vec2 b,out float t){ vec2 d=b-a; t=clamp(dot(p-a,d)/max(dot(d,d),1e-4),0.,1.); return length(p-a-d*t); }
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ float l=pow(texture2D(map,vUv).r,2.2); l=mix(1.,l,k);
        // the pencil's own shade leaves with it, and a softer one follows its tip
        if(held>0.){ vec2 r=w-rest.xy; r=vec2(dot(r,rest.zw),dot(r,vec2(-rest.w,rest.z))); float m=(1.-smoothstep(9.,11.5,abs(r.x)))*(1.-smoothstep(1.5,3.4,abs(r.y))); vec2 side=vec2(-rest.w,rest.z), st=vec2(1.,-1.)/size; float f=clamp((r.y+4.4)/8.8,0.,1.);
          float a=pow(texture2D(map,vUv+side*(-4.4-r.y)*st).r,2.2), b=pow(texture2D(map,vUv+side*(4.4-r.y)*st).r,2.2); l=mix(l,mix(a,b,f),m*held);
          float t,d=seg(w,tip.xy,tip.zw,t); l*=1.-.32*held*(1.-t)*exp(-pow(d/(.26+t*1.9),2.)); }
        // occluded light keeps a trace of the room's cooler fill
        vec3 c=paper*mix(shade*.42,vec3(1.),clamp(l,0.,1.));
        if(n>0.){
          float q=length((w-heart.xy)*vec2(1.,1.25))/heart.z, pool=lamp*pow(max(0.,1.-q*q),2.2); vec3 e=vec3(1.,.78,.55)*pool*.46;
          for(int i=0;i<3;i++){ vec4 s=screens[i]; float d=length((w-s.xy)*vec2(.8,1.))/s.z; e+=vec3(.55,.68,1.)*s.w*exp(-d*d*3.); }
          if(lit>0.){ vec2 r=w-beam.xy; float a=dot(r,beam.zw), b=abs(dot(r,vec2(-beam.w,beam.z))); e+=vec3(1.,.84,.58)*lit*smoothstep(-.6,1.6,a)*exp(-a/15.)*exp(-pow(b/(1.5+max(a,0.)*.34),2.)); }
          if(fire.z>0.){ float d=length(w-fire.xy); e+=vec3(1.,.44,.13)*fire.z*(.9*exp(-d*d/90.)+.35*exp(-d/20.)); }
          vec2 rim=smoothstep(vec2(0.),vec2(.2),min(vUv,1.-vUv)); c=mix(c,dark+c*e*rim.x*rim.y,n); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)/255.; }`,
  });
}

/** Glass over a live interface. The page's own HTML shows through; only the reflection is drawn. */
export function screenMaterial(gain: { value: number }) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, envMapIntensity: 1, ior: 1.5 });
  m.blending = THREE.NoBlending; m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; m.toneMapped = false;
  m.onBeforeCompile = (s) => {
    s.uniforms.gain = gain;
    s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float gain;\nvoid main() {").replace("#include <dithering_fragment>",
      "#include <dithering_fragment>\n float lum=dot(gl_FragColor.rgb,vec3(.333))*gain; gl_FragColor=vec4(gl_FragColor.rgb*gain,clamp(lum*.35,0.,1.));");
  };
  return m;
}

/** Woven acoustic mesh: fine perforations laid over the black openings. */
function grille(m: THREE.MeshPhysicalMaterial) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <color_fragment>",
      `#include <color_fragment>
      vec2 g=vec2(vP.x+vP.z*.6,vP.y)*GRID; g.x+=mod(floor(g.y),2.)*.5; float d=length(fract(g)-.5), w=fwidth(g.y);
      diffuseColor.rgb*=mix(.55,mix(.18,1.7,smoothstep(.24,.24+max(w,.08),d)),clamp(1.6-w*2.2,0.,1.));`.replace("GRID", "vec2(34.)"));
  };
  return m;
}

export function materials() {
  const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  return {
    alu: P({ color: "#d3d5d8", metalness: 1, roughness: 0.3 }),
    aluDark: P({ color: "#3a3b3f", metalness: 1, roughness: 0.34 }),
    aluSpace: P({ color: "#4b4c51", metalness: 1, roughness: 0.31 }),
    chamfer: P({ color: "#d9dadd", metalness: 1, roughness: 0.12 }),
    bandDark: P({ color: "#2c2d30", metalness: 0.2, roughness: 0.55 }),
    iris: P({ color: "#10152a", roughness: 0.08, clearcoat: 1, envMapIntensity: 1.6 }),
    mesh: grille(P({ color: "#141416", roughness: 0.55 })),
    glass: P({ color: "#040405", roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.8 }),
    lens: P({ color: "#07090f", roughness: 0.03, clearcoat: 1, envMapIntensity: 1.2 }),
    black: P({ color: "#0b0b0c", roughness: 0.6 }),
    white: P({ color: "#f3f3f2", roughness: 0.14, clearcoat: 0.6, clearcoatRoughness: 0.06, envMapIntensity: 1.28, vertexColors: true }),
    silicone: P({ envMapIntensity: 1.2, color: "#e9e9ea", roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5, sheenColor: "#ffffff" }),
    matte: P({ color: "#f4f4f3", roughness: 0.5, envMapIntensity: 1.28 }),
    steel: P({ color: "#dcdde0", metalness: 1, roughness: 0.16 }),
    band: P({ color: "#a9abb0", metalness: 0.4, roughness: 0.5 }),
    gold: P({ color: "#d9b36a", metalness: 1, roughness: 0.25 }),
    // the brick-built car carries its colours, and the light reaching each corner, in its vertices
    // (colour) and how open it is (alpha), so shine fades in the joints as daylight does
    brick: open(P({ vertexColors: true, roughness: 0.24, clearcoat: 0.06, clearcoatRoughness: 0.12, ior: 1.85, specularIntensity: 0.34, envMapIntensity: 1.3, side: THREE.DoubleSide })),
    rubber: open(P({ vertexColors: true, roughness: 0.62, specularIntensity: 0.6, envMapIntensity: 1, side: THREE.DoubleSide })),
    chrome: open(P({ vertexColors: true, metalness: 0.9, roughness: 0.22, envMapIntensity: 1.35, side: THREE.DoubleSide })),
    clear: P({ color: 0x4a4a4c, vertexColors: true, roughness: 0.04, transparent: true, opacity: 0.68, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false }),
    led: P({ color: "#e9e9e9", roughness: 0.4, emissive: "#5dff8f", emissiveIntensity: 0 }),
  } as Record<string, THREE.MeshPhysicalMaterial>;
}
