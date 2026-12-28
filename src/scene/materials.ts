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

/** The part of a round lamp (centre, radius) that a rod hides from P, by the nearest approach of its axis to the line of sight. A nib narrows to nothing at its first end. */
const ROD = `float rod(vec3 P,vec4 L,vec4 a,vec4 b,bool nib){ vec3 u=L.xyz-P, v=b.xyz-a.xyz, q=P-a.xyz; float A=dot(u,u), B=dot(u,v), C=dot(v,v), D=dot(u,q), E=dot(v,q);
        float s=clamp((B*E-C*D)/max(A*C-B*B,1e-3),0.,1.), t=clamp((B*s+E)/C,0.,1.); s=clamp((B*t-D)/A,0.,1.);
        float d=length(q+u*s-v*t), r=max(L.w*s,.02), R=nib?a.w*min(1.,.1+t*7.):a.w; return smoothstep(-r,r,d+R)-smoothstep(-r,r,d-R); }`;

/** How far up from the desk its own shade reaches, in centimetres. Small things need less. */
export const REACH = { desk: { value: 0.9 }, car: { value: 0.5 }, rocket: { value: 0.5 } };
/** The desk under an object is dark, so what faces it from close above gets little light. Worked out from where each point is now, so it lets go as a piece lifts off. The rocket's pad is a small desk of its own: the tower and the stages shade it. */
export function grounded(m: THREE.MeshPhysicalMaterial, reach = REACH.desk, amount = 0.8, pad = false) {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, gl) => {
    patch.call(m, s, gl); s.uniforms.reach = reach; if (pad) Object.assign(s.uniforms, { rods: glow.rods, ring: glow.ring, mast: glow.mast, sun: glow.sun, bulb: glow.bulb, share: glow.share, n: dusk });
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform float reach; ${pad ? `uniform vec4 rods[6],mast[2],sun,bulb; uniform vec2 ring[3]; uniform float share,n;\n${ROD}` : ""}\nvoid main() {`).replace("#include <opaque_fragment>", `
      { vec3 up = viewMatrix[1].xyz; float y = cameraPosition.y - dot( vViewPosition, up ), face = dot( normal, up ); outgoingLight *= 1.0 - ${amount.toFixed(2)} * ( 0.5 - 0.5 * face ) * exp( - max( y, 0.0 ) / reach );
        ${pad ? `vec3 P = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz; vec4 L = mix( sun, bulb, step( 0.5, n ) ); float o = 0.55 * rod( P, L, mast[0], mast[1], false );
        for( int i = 0; i < 2; i ++ ) if( ring[i].y > 0.0 ) o = max( o, ring[i].y * rod( P, L, rods[2*i], rods[2*i+1], false ) ); outgoingLight *= 1.0 - o * max( face, 0.0 ) * mix( share, 0.8, n );` : ""} }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}grounded${amount}${pad}`; return m;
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
/** What throws light onto the desk, and what stands in its way. Positions are on the desk, in centimetres. */
export const glow = {
  lamp: { value: 0 }, heart: { value: new THREE.Vector3(0, 0, 40) },
  screens: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0)) }, // x, z, reach, strength
  beam: { value: new THREE.Vector4(0, 0, 1, 0) }, lit: { value: 0 }, // nose x, z, heading x, z
  fire: { value: new THREE.Vector3(0, 0, 0) },
  rest: { value: new THREE.Vector4(0, 0, 1, 0) }, held: { value: 0 },
  // the two lights the maps were baked under: centre and radius, and how much of the desk's light is theirs
  sun: { value: new THREE.Vector4(0, 100, 0, 20) }, share: { value: 0.5 }, bulb: { value: new THREE.Vector4(0, 60, 0, 10) },
  // what moves, so its shade is worked out live: the car (x, z, heading x, z; height off the desk, scale, reach squared) and three rods (booster, ship, pencil), each two ends, with a radius, how far its shade can reach and how much it counts
  car: { value: new THREE.Vector4(0, 0, 1, 0) }, ride: { value: new THREE.Vector3(0, 1, 0) },
  rods: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, ring: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, mast: { value: [new THREE.Vector4(), new THREE.Vector4()] },
};

/** Room light that gets under things whatever the lamp does, as a share of the lamp straight below it. tools/models/build.py bakes with the same number. */
const ROOM = (0.14 / 0.86).toFixed(4);
/** The desk is the background: same colour, multiplied by light baked in Cycles, so there is no edge to find. One map by day, one under the lamp. */
export function deskMaterial(day: THREE.Texture, night: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: day }, dim: { value: night }, paper: { value: PAPER }, dark: { value: NIGHT }, size: { value: new THREE.Vector2(1, 1) }, shade: { value: new THREE.Color("#8d9099") }, n: dusk, ...glow },
    vertexShader: "varying vec2 vUv,w; void main(){ vUv=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `uniform sampler2D map,dim; uniform vec2 size; uniform vec3 paper,shade,dark,heart,fire,ride; uniform float n,lamp,lit,held,share; uniform vec4 screens[3],beam,rest,sun,bulb,car,rods[6]; uniform vec2 ring[3]; varying vec2 vUv,w;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float baked(sampler2D t,vec2 u){ return pow(texture2D(t,u).r,2.2); }
      float rect(vec2 p,vec2 b,float r){ vec2 e=abs(p)-b+r; return length(max(e,0.))+min(max(e.x,e.y),0.)-r; }
      // how far outside the shade of an upright box a point lies, and how soft that edge is: p is the desk in the car's frame, v how far the way to the lamp drifts per unit of height
      vec2 box(vec2 p,vec2 v,vec2 c,vec2 b,vec2 y,float r,float soft){ p-=c; vec2 m=-p/v, k=b/abs(v); float t0=max(m.x-k.x,m.y-k.y), t1=min(m.x+k.x,m.y+k.y), t=.5*(t0+t1);
        // a line that passes the box comes nearest to one of its corners
        if(t0>t1){ vec2 g=vec2(-v.y,v.x), c1=sign(dot(p,g))*sign(g)*(b-.29*r); t=dot(c1-p,v)/dot(v,v); } t=clamp(t,y.x,y.y); float s=max(soft*t,.03); return vec2(rect(p+v*t,b,r),s); }
      // two shades grow together without a notch between them
      vec2 join(vec2 a,vec2 b){ float h=clamp(.5+.5*(b.x-a.x)/1.6,0.,1.); vec2 m=mix(b,a,h); m.x-=1.6*h*(1.-h); return m; }
      ${ROD}
      vec2 turn(vec2 v){ return vec2(dot(v,car.zw),dot(v,vec2(-car.w,car.z))); }
      float blocked(vec4 L,bool near){ float o=0.;
        if(near){ vec2 p=turn(w-car.xy)/ride.y, v=turn(L.xz-w)/L.y, up=vec2(ride.x); v+=vec2(lessThan(abs(v),vec2(1e-3)))*2e-3; float s=L.w/L.y;
          vec2 e=join(join(box(p,v,vec2(CAR0),vec2(CAR1),vec2(CAR2)+up,CAR3,s),box(p,v,vec2(HULL0),vec2(HULL1),vec2(HULL2)+up,HULL3,s)),join(box(p,v,vec2(ROOF0),vec2(ROOF1),vec2(ROOF2)+up,ROOF3,s),box(p,v,vec2(WING0),vec2(WING1),vec2(WING2)+up,WING3,s))); o=1.-smoothstep(-e.y,e.y,e.x); }
        for(int i=0;i<3;i++){ vec2 z=w-rods[2*i].xz; if(dot(z,z)<ring[i].x) o=max(o,ring[i].y*rod(vec3(w.x,0.,w.y),L,rods[2*i],rods[2*i+1],i==2)); }
        return o; }
      // the sky the car hides: its floor just above the desk, its sides, and four tyres that touch
      float covered(){ vec2 p=turn(w-car.xy)/ride.y; float d=rect(p-vec2(0.,.04),vec2(12.88,5.46),0.), g=ride.x+.68, t=d<0.?g:ride.x+8.32, W=10.9+d;
        float o=.5*max(0.,W/sqrt(W*W+g*g)-d/sqrt(d*d+t*t))/(1.+max(d,0.)*.145); p.x=abs(p.x+.28); p.y=abs(p.y-.06);
        return 1.-(1.-clamp(o,0.,1.))*(1.-.9*exp(-max(rect(p-vec2(7.57,5.2),vec2(1.31,.6),0.),0.)/1.1)*max(0.,1.-ride.x/3.)); }
      // l is what the still things leave of the light; k of it comes from the lamp
      float live(float l,float k,float sky,float hid){ float d=clamp(l-1.+k,0.,k); return (l-d)*(1.-sky)+d*(1.-hid); }
      void main(){ float l=baked(map,vUv), m=baked(dim,vUv);
        // the pencil's own shade leaves with it
        if(held>0.){ vec2 r=w-rest.xy; r=vec2(dot(r,rest.zw),dot(r,vec2(-rest.w,rest.z))); float o=held*(1.-smoothstep(9.,11.5,abs(r.x)))*(1.-smoothstep(1.5,3.4,abs(r.y)));
          if(o>0.){ vec2 side=vec2(-rest.w,rest.z)*vec2(1.,-1.)/size, a=vUv+side*(-4.4-r.y), b=vUv+side*(4.4-r.y); float f=clamp((r.y+4.4)/8.8,0.,1.); l=mix(l,mix(baked(map,a),baked(map,b),f),o); m=mix(m,mix(baked(dim,a),baked(dim,b),f),o); } }
        vec2 p=w-car.xy; bool near=dot(p,p)<ride.z; float sky=near?covered():0.;
        // occluded light keeps a trace of the room's cooler fill
        vec3 c=vec3(0.);
        if(n<1.){ c=paper*mix(shade*.42,vec3(1.),live(l,share,sky,blocked(sun,near))); if(fire.z>0.){ float d=length(w-fire.xy); c=1.-(1.-c)*(1.-vec3(.5,.2,.03)*fire.z*exp(-d*d/60.)); } }
        if(n>0.){
          vec3 u=vec3(bulb.x-w.x,bulb.y,bulb.z-w.y); float f=bulb.y*bulb.y/dot(u,u); f*=f; f/=f+${ROOM};
          float q=length((w-heart.xy)*vec2(1.,1.25))/heart.z, pool=lamp*pow(max(0.,1.-q*q),2.2), touch=mix(1.,max(l,m)*(1.-sky),.75); vec3 e=vec3(0.);
          for(int i=0;i<3;i++){ vec4 s=screens[i]; float d=length((w-s.xy)*vec2(.8,1.))/s.z; e+=vec3(.55,.68,1.)*s.w*exp(-d*d*3.); }
          if(lit>0.){ vec2 r=w-beam.xy; float a=dot(r,beam.zw), b=abs(dot(r,vec2(-beam.w,beam.z))); e+=vec3(1.,.84,.58)*lit*smoothstep(-.6,1.6,a)*exp(-a/15.)*exp(-pow(b/(1.5+max(a,0.)*.34),2.)); }
          if(fire.z>0.){ float d=length(w-fire.xy); e+=vec3(1.,.44,.13)*fire.z*(.9*exp(-d*d/90.)+.35*exp(-d/20.)); }
          e*=touch; if(pool>0.) e+=vec3(1.,.78,.55)*pool*.46*mix(vec3(.045,.05,.075),vec3(1.),live(m,f,sky,blocked(bulb,near)));
          vec2 rim=smoothstep(vec2(0.),vec2(.2),min(vUv,1.-vUv)); c=mix(c,dark+paper*e*rim.x*rim.y,n); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)/255.; }`.replace(/(CAR|HULL|ROOF|WING)(\d)/g, (_, b: string, i: string) => ([] as number[]).concat(BOXES[b][+i]).map((v) => v.toFixed(2)).join(",")),
  });
}
/** The car as four rounded boxes (middle, half size, heights, corner), fitted to ray-cast shadows of the real one by tools/models/car_shadow.py, like the numbers in covered(). In its own centimetres, nose to +x. */
const BOXES: Record<string, (number | number[])[]> = { CAR: [[0.22, 0.08], [13.51, 6.36], [1.3, 2.74], 2.18], HULL: [[-1.16, 0.14], [11.36, 5.7], [2.8, 5.7], 0.2], ROOF: [[-7.3, 0], [3.4, 5.5], [3.4, 6.94], 1.8], WING: [[-12.51, 0.15], [1.1, 6.45], [5.2, 7.87], 0.64] };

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
  const all = {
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
  for (const [n, m] of Object.entries(all)) grounded(m, ["brick", "rubber", "chrome", "clear"].includes(n) ? REACH.car : REACH.desk);
  return all;
}
