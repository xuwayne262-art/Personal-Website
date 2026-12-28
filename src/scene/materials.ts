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

export const PAPER = new THREE.Color("#f1f1f2");

/** The desk is the background: same colour, multiplied by light baked in Cycles, so there is no edge to find. */
export function deskMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, paper: { value: PAPER }, shade: { value: new THREE.Color("#8d9099") }, k: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform sampler2D map; uniform vec3 paper,shade; uniform float k; varying vec2 vUv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ float l=pow(texture2D(map,vUv).r,2.2); l=mix(1.,l,k);
        // occluded light keeps a trace of the room's cooler fill
        vec3 c=paper*mix(shade*.42,vec3(1.),clamp(l,0.,1.));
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
