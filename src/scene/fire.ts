import * as THREE from "three";
import { reducedNow, usePrefs } from "@/store/ui";
import { dusk } from "./materials";

/**
 * Everything that burns under the rocket: flame, sparks, smoke, and the light they throw.
 * Nothing is simulated from frame to frame. A particle's birth, path and heat all follow from its number
 * and the flight clock, so a flight can be paused, skipped or replayed and always looks the same.
 * Lengths are the rocket's own centimetres; the pad's concrete is y = 0 and the table is y = -0.84.
 */
export interface P { pos: THREE.Vector3; quat: THREE.Quaternion }
export interface Course { seconds: number; booster: (T: number, o: P) => P; ship: (T: number, o: P) => P; b: (T: number) => number; s: (T: number) => number }

const clamp = THREE.MathUtils.clamp, smooth = (x: number) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
/** How bright the engines are, with a flicker kept too small to flash. */
export const blaze = { value: 0 };
/** Three burning things that light their surroundings: booster flame, ship flame, fire on the pad. From (xyz, strength) to (xyz, scale of the model), in the world. */
const lampA = { value: [0, 1, 2].map(() => new THREE.Vector4()) }, lampB = { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) };

/** Noise, made once and tiling: rounded billows (height, then its slope both ways) and wisps. */
function grain() {
  const S = 128, d = new Uint8Array(S * S * 4), h = new Float32Array(S * S), rnd = (x: number, y: number, k: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  const cells = (u: number, v: number, n: number, k: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let m = 1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = (i + a + n) % n, Y = (j + b + n) % n, p = i + a + rnd(X, Y, k) - x, q = j + b + rnd(X, Y, k + 9) - y; m = Math.min(m, p * p + q * q); } return 1 - Math.sqrt(m); };
  const value = (u: number, v: number, n: number, k: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), g = smooth(y - j), c = (a: number, b: number) => rnd((i + a) % n, (j + b) % n, k); return (c(0, 0) * (1 - f) + c(1, 0) * f) * (1 - g) + (c(0, 1) * (1 - f) + c(1, 1) * f) * g; };
  const at = (i: number, j: number) => h[((j + S) % S) * S + ((i + S) % S)], slope = (x: number) => 127.5 + 127.5 * clamp(x * 6, -1, 1);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S; h[j * S + i] = cells(u, v, 4, 1) * 0.58 + cells(u, v, 9, 2) * 0.28 + cells(u, v, 19, 3) * 0.14; d[(j * S + i) * 4 + 3] = 255 * clamp((value(u, v, 4, 4) * 0.5 + value(u, v, 8, 5) * 0.27 + value(u, v, 16, 6) * 0.15 + value(u, v, 32, 7) * 0.08 - 0.5) * 1.5 + 0.5, 0, 1); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; d[o] = 255 * clamp(at(i, j) * 1.25 - 0.1, 0, 1); d[o + 1] = slope(at(i + 1, j) - at(i - 1, j)); d[o + 2] = slope(at(i, j + 1) - at(i, j - 1)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** Where each vehicle was when a particle left it. Rows: booster and its tilt; ship and the booster's burn; the way the ship's exhaust points and its burn. */
const RATE = 40;
function record(c: Course) {
  const N = Math.ceil(c.seconds * RATE) + 1, d = new Float32Array(N * 12), t = new THREE.DataTexture(d, N, 3, THREE.RGBAFormat, THREE.FloatType), o: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, v = new THREE.Vector3();
  const write = () => { for (let i = 0; i < N; i++) { const T = i / RATE; c.booster(T, o); v.set(0, -1, 0).applyQuaternion(o.quat); d.set([o.pos.x, o.pos.y, o.pos.z, Math.atan2(v.x, -v.y)], i * 4); c.ship(T, o); v.set(0, -1, 0).applyQuaternion(o.quat); d.set([o.pos.x, o.pos.y, o.pos.z, c.b(T)], (N + i) * 4); d.set([v.x, v.y, v.z, c.s(T)], (2 * N + i) * 4); } t.needsUpdate = true; };
  return { t, N, write };
}

// Colours below are chosen as they look on the glass, and go there as they are; only a pass that renders in linear light (lin) needs them converted. k under 1 lets the light add up, as it does at night.
const LAY = "if(lin>.5) c=sRGBTransferEOTF(vec4(c,1.)).rgb; gl_FragColor=vec4(c*al,al*k);";
const HEAT = `vec3 heat(float h,float n){ h=clamp(h,0.,1.1); vec3 c=mix(vec3(.52,.11,.03),vec3(.93,.27,.03),smoothstep(0.,.26,h)); c=mix(c,vec3(1.,.5,.07),smoothstep(.2,.48,h)); c=mix(c,vec3(1.,.74,.22),smoothstep(.44,.7,h)); c=mix(c,vec3(1.,.9,.54),smoothstep(.66,.88,h)); return mix(c,mix(vec3(1.,.965,.77),vec3(1.,.985,.92),n),smoothstep(.86,1.04,h)); }`;
const TRACK = (N: number) => `uniform highp sampler2D path; uniform float T;
  vec4 at(float t,int r){ float x=clamp(t*${RATE}.,0.,${N - 1}.); int i=int(x); return mix(texelFetch(path,ivec2(i,r),0),texelFetch(path,ivec2(min(i+1,${N - 1}),r),0),x-float(i)); }
  vec4 dice(vec2 p){ vec4 q=fract(p.xyxy*vec4(.1031,.103,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
  // A stream always holds the same number of particles. Slot 0 is the oldest, so the newest and hottest are drawn last without sorting.
  float tb,a; vec4 r,q; void born(float slot,float count,float per,float kind){ float k=floor(T*count/per)-count+1.+slot; tb=k*per/count; a=T-tb; vec2 key=vec2(mod(k,1009.),floor(k/1009.)+kind*37.+1.); r=dice(key); q=dice(key+vec2(.37,211.)); }
  void none(){ gl_Position=vec4(2.,2.,2.,1.); }`;

/** Flame. To the pixels go heat, strength and place in the noise (vs), then distance from the engines, height over what it burns on, and how far the noise runs across one sprite (vk). */
const flameVertex = (N: number) => `attribute vec3 inst; uniform sampler2D noise; uniform float calm,big; varying vec2 u; varying vec4 vs,vk; ${TRACK(N)}
  void main(){ u=position.xy; vs=vec4(1.); vk=vec4(9.); float kind=inst.z, per=kind<.5?.46:kind<1.5?.36:kind<2.5?.6:.4; born(inst.x,inst.y,per,kind); if(tb<=0.){ none(); return; }
    bool ship=kind>.5&&kind<1.5; vec4 B=at(tb,0),S=at(tb,1),D=at(tb,2),g; vec3 o=ship?S.xyz:B.xyz, d=ship?D.xyz:vec3(sin(B.w),-cos(B.w),0.), e1=normalize(cross(d,vec3(.02,.03,1.))), e2=cross(e1,d), w=ship?(at(tb+.025,1)-at(tb-.025,1)).xyz*20.:(at(tb+.025,0)-at(tb-.025,0)).xyz*20.;
    float burn=ship?D.w:S.w, life=per*(.3+.7*r.y), e=a/life, size,hot,al,tall,lat=0.,flow,low=-9.,fine=1.; vec3 p,v; if(e>=1.){ none(); return; }
    float full=smoothstep(0.,.75,burn); bool thin=ship&&tb<9.;
    if(kind<1.5){ if(r.x>=smoothstep(0.,.45,burn)){ none(); return; }
      // out of one of the engines, merging with its neighbours, then torn apart by eddies that whole clumps share
      float m=q.x*(ship?(tb>9.?3.:6.):(tb>6.?13.:33.)), sp=q.w*6.28318, wide=q.z*sqrt(q.z), len=(ship?5.8:12.5)*(.35+.65*burn); vec2 ring=ship?(m<3.?vec2(.23,3.):vec2(.55,3.)):(m<3.?vec2(.2,3.):m<13.?vec2(.49,10.):vec2(.764,20.)); float an=(floor(q.y*ring.y)+.2)*6.28318/ring.y; g=textureLod(noise,vec2(tb*2.6,an*.159),0.);
      float vm=(ship?23.5:37.)*(.55+.45*burn), v0=vm*(.84+.32*r.z)*(.88+.24*g.r), s=v0*(1.-exp(-1.2*a))/1.2, f=s/len;
      vec2 l=vec2(cos(an),sin(an))*ring.x*(1.-.3*smoothstep(0.,2.6,s))+vec2(cos(sp),sin(sp))*wide*(.06+(thin?.15:.075)*s)*(.5+g.r)+(g.yz*2.-1.)*s*.08*(.4+.6*calm);
      v=w+d*v0*exp(-1.2*a); l*=1.-.3*smoothstep(.5,1.1,f); p=o+w*a+d*(.1+s)+e1*l.x+e2*l.y; size=(thin?1.15:ship?.8:1.)*mix(.15,.62,smoothstep(0.,1.,f))*(.6+.6*q.z); tall=1.+min(2.6,v0*.065); fine=1.7; flow=30.*T+25.*log(max(.1,1.-1.2*s/vm));
      hot=1.12-1.02*pow(f,1.2)-.42*wide*smoothstep(0.,1.5,s)+(g.a-.5)*(thin?.2:.55)*smoothstep(.12,.7,f)-.08*r.w-.4*(1.-full); al=smoothstep(0.,.02,a)*(1.-smoothstep(.6,1.,e))*smoothstep(-.02,.45,hot)*smoothstep(0.,.3,at(T,ship?2:1).w)*(1.-smoothstep(.55,1.12,f)); vk.x=s;
      // it ends on the deck of the mount, or on the steel roof under it that splits the flame in two
      if(!ship){ float c=length(p.xz); al*=smoothstep(-.12,.3,p.y-(c<1.1?1.02-abs(p.x):c<2.35?3.1:0.)); }
    } else if(kind<2.5){ float yn=B.y-.1, st=smoothstep(0.,.6,burn)*(1.-smoothstep(4.6,12.5,yn))*(tb<6.?1.:.62); if(st<.03){ none(); return; }
      // it has met the ground: out through the openings between the legs, mostly left and right, or across the deck once the engines are above it
      bool deck=q.w<.7*smoothstep(3.6,5.4,yn), side=q.x<.6; float sd=r.w<.5?-1.:1., an=deck?q.y*6.28318:(side?(sd>0.?0.:3.14159):sd*1.5708)+(q.y-.5)*(side?1.3:1.15); g=textureLod(noise,vec2(an*.318+.3,tb*1.5),0.);
      float vm=(deck?14.:side?20.:14.)*mix(.35,1.,st), v0=vm*(.3+.95*r.z)*(.55+.9*g.r), s=v0*(1.-exp(-3.1*a))/3.1, up=(1.5+(deck?6.:side?15.:3.)*g.a*g.a)*(.35+q.z); vec3 away=vec3(cos(an),0.,sin(an)); size=mix(deck?.5:.26,1.02,smoothstep(0.,.9,e))*(.6+.7*q.z)*mix(.4,1.,st); tall=1.+min(1.2,v0*exp(-3.1*a)*.1); lat=an*2.4; fine=1.6; flow=13.*T+4.2*log(max(.06,1.-2.4*s/vm)); low=deck?3.08:0.;
      p=away*((deck?.35+.8*q.z:.35+.5*q.z)+s); p.y=low+.05+size*.4+.5*a+up*a*a; if(!deck&&side) p.z+=(q.w-.5)*2.4*(1.-.3*e); lat+=(p.y-low)*.8; if(length(p.xz)>2.3) low=min(low,0.); v=away*v0*exp(-3.1*a)+vec3(0.,.5+2.*up*a,0.);
      hot=1.04-.92*pow(s/(vm*.4),.8)-.08*(p.y-low)+(g.a-.5)*.5-.3*e*e-.4*(1.-full); al=smoothstep(0.,deck?.015:.04,a)*(1.-smoothstep(.4,1.,e))*smoothstep(-.05,.5,hot)*.8*smoothstep(0.,.3,st);
    } else { if(r.x>=smoothstep(4.9,4.98,tb)*(1.-smoothstep(5.12,5.42,tb))){ none(); return; }
      // the stages part: the ship's engines light against the booster and blow out through the open ring
      float an=(floor(q.y*15.)+r.w*.5)*6.28318/15.; g=textureLod(noise,vec2(an*.7,tb*2.6),0.); float v0=mix(4.,21.,r.z)*(.35+1.1*g.r), s=v0*(1.-exp(-4.2*a))/4.2; vec3 side=e1*cos(an)+e2*sin(an), away=normalize(side+d*(.6*q.z-.05)); p=o-d*(14.2+.4*q.x)+w*a*.8+side*.7+away*s; v=away*v0*exp(-4.2*a); size=mix(.18,.8,sqrt(e))*(.6+.7*q.z); tall=1.+min(1.8,v0*exp(-4.2*a)*.14); lat=an*2.; fine=1.7; flow=13.*T+3.*log(max(.06,1.-4.2*s/24.)); hot=1.1-.75*e-.1*s+(g.a-.5)*.5; al=smoothstep(0.,.015,a)*(1.-smoothstep(.2,1.,e))*smoothstep(-.05,.5,hot)*.75; }
    if(al<.01){ none(); return; } size*=big;
    // stretched along the way it moves on the screen
    vec4 mv=modelViewMatrix*vec4(p,1.); vec2 ax=(modelViewMatrix*vec4(v,0.)).xy, si; float K=length(modelViewMatrix[0].xyz), sv=length(ax); ax=sv>.01*K?ax/sv:vec2(0.,1.); si=vec2(-ax.y,ax.x); if(kind<1.5) lat=dot(mv.xy-(modelViewMatrix*vec4(o+w*a,1.)).xy,si)/K;
    vec2 off=ax*position.y*tall+si*position.x; mv.xy+=off*size*K; vs=vec4(hot,al*.9,fine*vec2(lat*.24,flow*.17)+vec2(r.w,q.y)*.05); vk=vec4(vk.x,low>-1.?p.y+off.y*size-low:1.,fine*size*vec2(.24,-.17*tall)); gl_Position=projectionMatrix*mv; }`;
const flameFragment = `uniform float lin; uniform sampler2D noise; uniform float n; varying vec2 u; varying vec4 vs,vk; ${HEAT}
  void main(){ float e=1.-length(u); if(e<=0.) discard; vec2 p=vs.zw+u*vk.zw; float t=texture2D(noise,p).a*.58+texture2D(noise,p*2.3+.4).a*.42-.5, al=vs.y*smoothstep(0.,.5,e*1.4+t*mix(.4,1.8,smoothstep(.4,4.,vk.x))-mix(.74,.08,smoothstep(.02,.9,vs.x)))*smoothstep(0.,.5,e)*smoothstep(0.,.3,vk.y); if(al<.004) discard;
    vec3 c=heat(vs.x*(.93+.1*e)+t*mix(1.,.4,smoothstep(.55,1.,vs.x)),n); c=mix(mix(c,vec3(.8,.64,1.),.45-.2*n),c,clamp(smoothstep(0.,1.1,vk.x)+e*.5,0.,1.)); float k=mix(1.,.82,n); ${LAY} }`;

/** The white heart of each flame: a sheet that always faces you, with the light of the whole depth in it. */
const heartVertex = `attribute vec3 o,d,dim; varying vec2 q; varying vec3 vd; void main(){ vd=dim; q=vec2(position.x*2.,uv.y*dim.x/dim.y); vec3 a=normalize((modelViewMatrix*vec4(d,0.)).xyz), c=(modelViewMatrix*vec4(o+d*(.06+uv.y*dim.x),1.)).xyz, s=normalize(cross(a,normalize(c))); c+=s*position.x*dim.y*2.*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*vec4(c,1.); }`;
const heartFragment = `uniform float lin; uniform sampler2D noise; uniform float T,n; varying vec2 q; varying vec3 vd; ${HEAT}
  void main(){ float L=vd.x/vd.y, s=q.y, g=s/L; vec4 z=texture2D(noise,vec2(q.x*.13+.3,s*.085-T*3.3)), y=texture2D(noise,vec2(q.x*.31+.7,s*.19-T*5.2)); float x=abs(q.x+((z.a-.5)*1.5+(y.a-.5)*.9)*(.04+.07*s)), w=mix(.92,.7,smoothstep(0.,2.2,s))*mix(1.,.4,smoothstep(1.6,L,s)), rr=x/w;
    float core=exp(-pow(rr,2.6)*1.6)*(1.-smoothstep(.4,1.,g+(z.a-.5)*.5));
    // standing shocks, where the jet keeps over- and under-shooting the air around it
    float c0=abs(fract(s*.78)-.5)*2., dia=smoothstep(-.05,.9,c0-rr*1.15)*exp(-s*.3)*smoothstep(.15,.6,s), al=vd.z*smoothstep(.1,.85,core)*smoothstep(0.,.12,s)*.94; if(al<.004) discard;
    vec3 c=heat(.72+.27*core+.26*dia-.55*g*g+(y.r-.45)*.2*smoothstep(.4,3.,s),n); c=mix(c,vec3(.82,.68,1.),.45*(1.-smoothstep(0.,.95,s))*smoothstep(.35,1.05,rr)); float k=mix(1.,.8,n); ${LAY} }`;

/** Sparks are thrown out with the exhaust, fall, bounce once and skid. */
const sparkVertex = (N: number) => `attribute float slot; uniform float count; varying vec2 u,vk; ${TRACK(N)}
  float ground(vec2 p){ return abs(p.x+1.6)<6.6&&abs(p.y)<5.?.03:-.81; }
  void main(){ u=position.xy; vk=vec2(0.); born(slot,count,1.25,9.); float life=.35+.9*r.y*r.y; if(tb<=0.||a>life||r.x>=at(tb,1).w*(1.-smoothstep(4.,9.,at(tb,0).y))*(tb<4.?1.:.6)){ none(); return; }
    float an=q.x<.6?(r.w<.5?0.:3.14159)+(q.y-.5)*1.7:q.y*6.28318, v0=mix(7.,25.,r.z*r.z), G=26., vy=mix(1.5,12.5,q.z*q.z), dg=1.3; vec3 o=vec3(cos(an),0.,sin(an))*(.9+q.w), h=vec3(cos(an),0.,sin(an))*v0; o.y=.35+.9*q.w;
    float f=ground(o.xz+h.xz*.35), t1=(vy+sqrt(vy*vy+2.*G*max(0.,o.y-f)))/G; vec3 p,v; if(a<t1){ p=o+h*(1.-exp(-dg*a))/dg; p.y=o.y+vy*a-.5*G*a*a; v=h*exp(-dg*a); v.y=vy-G*a; }
    else { float b=a-t1, up=.34*(G*t1-vy), t2=2.*up/G, c=min(b,t2); vec3 g=h*exp(-dg*t1)*.55; p=o+h*(1.-exp(-dg*t1))/dg+g*(1.-exp(-2.4*b))/2.4; p.y=f+max(0.,up*c-.5*G*c*c); v=g*exp(-2.4*b); v.y=b<t2?up-G*b:0.; }
    vec4 m0=modelViewMatrix*vec4(p,1.), m1=modelViewMatrix*vec4(p-v*.032,1.); float K=length(modelViewMatrix[0].xyz); vec2 ax=m0.xy-m1.xy; float ln=length(ax); ax=ln>1e-4?ax/ln:vec2(0.,1.); float e=a/life, wd=(.03+.034*q.w)*K; m0.xy+=ax*position.y*(wd+.5*ln)-ax*.5*ln+vec2(-ax.y,ax.x)*position.x*wd; vk=vec2(1.02-.85*e*e,(1.-smoothstep(.55,1.,e))*smoothstep(0.,.03,a)); gl_Position=projectionMatrix*m0; }`;
const sparkFragment = `uniform float lin; uniform float n; varying vec2 u,vk; ${HEAT} void main(){ float al=vk.y*smoothstep(0.,.5,(1.-u.x*u.x)*(1.-pow(abs(u.y),3.)))*mix(.12,1.,.5+.5*u.y); if(al<.01) discard; vec3 c=heat(mix(vk.x*.72,vk.x,n),n); float k=mix(1.,.2,n); ${LAY} }`;

/** Distance (in model units) and direction from a point to the nearest part of a lamp. */
const LAMP = `uniform vec4 lampA[3],lampB[3]; vec3 lampTo(vec3 p,int i,out float d){ vec3 a=lampA[i].xyz,b=lampB[i].xyz-a; vec3 l=a+b*clamp(dot(p-a,b)/max(dot(b,b),1e-5),0.,1.)-p; float m=max(length(l),1e-4); d=m/lampB[i].w; return l/m; }`;
const smokeVertex = `attribute vec4 c; attribute vec3 d; varying vec2 u,vr; varying vec3 vd,vw; varying float vy; void main(){ u=position.xy; vd=d; float t=(d.y-.5)*d.z*1.1+d.y*40.; vr=vec2(cos(t),sin(t)); vy=c.y+position.y*c.w; float K=length(modelMatrix[0].xyz); vec4 mv=modelViewMatrix*vec4(c.xyz,1.); mv.xy+=position.xy*c.w*K; vw=(vec4(mv.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz; mv.z+=c.w*K*.35; gl_Position=projectionMatrix*mv; }`;
const smokeFragment = `uniform float lin; uniform sampler2D noise; uniform float n; varying vec2 u,vr; varying vec3 vd,vw; varying float vy; ${LAMP}
  void main(){ float r=dot(u,u), e=1.-sqrt(r); if(e<=0.) discard; mat2 R=mat2(vr.x,vr.y,-vr.y,vr.x); vec2 p=R*u*(.15+.08*vd.y)+vd.y*vec2(7.3,3.7); vec4 z=texture2D(noise,p), y=texture2D(noise,p*2.7+.31); float hgt=z.r*.68+y.r*.32, wisp=z.a*.6+y.a*.4, d=smoothstep(0.,.44,e*1.45+(hgt-.55)*1.15+(wisp-.5)*1.1-.22)*smoothstep(0.,mix(.8,.22,smoothstep(.1,.5,vd.x)),e), al=d*vd.x*smoothstep(0.,1.1,vy+.84+(wisp-.5)); if(al<.004) discard;
    vec2 g=((z.yz*2.-1.)*.67+(y.yz*2.-1.)*.42)*R; vec3 N=normalize(vec3(u*mix(.3,.95,smoothstep(.12,.5,vd.x))-g,sqrt(1.-r)+.3)); float l=(dot(N,vec3(-.435,.773,.406))*.5+.5)*(.72+.4*hgt);
    vec3 c=mix(mix(vec3(.5,.515,.55),vec3(.955,.96,.97),smoothstep(.15,.95,l)),mix(vec3(.13,.105,.1),vec3(.54,.44,.35),smoothstep(.2,.95,l))*mix(.3,1.,exp(-.1*max(0.,vy))),n);
    // lit from inside: hot where the flame is, falling off through the cloud
    float w=0.; for(int i=0;i<3;i++){ float s; vec3 t=lampTo(vw,i,s); float face=dot(N,(viewMatrix*vec4(t,0.)).xyz)*.5+.5; w+=lampA[i].w*(.2+.35*face+.65*face*face+.45*(1.-d))*(1./(1.+s*s*.09)+.8*exp(-s*s*.14)); }
    c=mix(mix(c,mix(vec3(1.,.42,.12),vec3(1.,.7,.34),smoothstep(.35,1.3,w)),clamp((w-.12)*1.15,0.,.92)),c+mix(vec3(1.,.36,.08),vec3(1.,.62,.27),smoothstep(.15,.9,w))*w*1.7,n); al*=1.-.4*smoothstep(.4,1.3,w); float k=1.; ${LAY} }`;
interface Puff { at: number; life: number; from: THREE.Vector3; go: THREE.Vector3; r0: number; r1: number; a: number; seed: number }
function puffs(course: Course) {
  const L: Puff[] = [], rnd = (() => { let x = 7; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; })(), o: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // rolling out from under the mount: mostly left and right, where the steel roof sends it, and lower toward you
  for (let i = 0; i < 132; i++) { const k = i % 4, side = k < 2, near = k === 2, an = (side ? k * Math.PI : near ? Math.PI / 2 : -Math.PI / 2) + (rnd() - 0.5) * 1.5, lead = Math.min(1, 0.35 + i / 50), d = side ? 4 + rnd() * 6 : 2.6 + rnd() * 4.4; L.push({ at: 0.42 + (i / 132) ** 1.4 * 3.1, life: 2.8 + rnd() * 2.4, from: V(Math.cos(an) * (near ? 2.3 : 1.7), 0.5, Math.sin(an) * (near ? 2.3 : 1.7)), go: V(Math.cos(an) * d, (near ? 0.5 + rnd() * 0.9 : 0.9 + rnd() * 2.1) * lead, Math.sin(an) * d), r0: 0.6, r1: ((near ? 1.7 : 2.2) + rnd() * 1.9) * (0.55 + 0.45 * lead), a: near ? 0.6 : 0.8, seed: rnd() }); }
  // the trail it climbs on, close enough together to read as one
  for (let i = 0; i < 116; i++) { const at = 1.5 + (i / 116) * 3.4; course.booster(at, o); const y = o.pos.y - 8.4 - rnd() * 3; if (y < 0.6) continue; L.push({ at: at + 0.16, life: 1.7 + rnd() * 1.5, from: V(o.pos.x + (rnd() - 0.5) * 1.5, y, (rnd() - 0.5) * 1.5), go: V((rnd() - 0.5) * 2.6, -1.6 + rnd(), (rnd() - 0.5) * 2.6), r0: 0.8 + rnd() * 0.5, r1: 1.9 + rnd() * 1.9, a: 0.3, seed: rnd() }); }
  // the stages part
  for (let i = 0; i < 48; i++) { const at = 4.96 + rnd() * 0.34, a = rnd() * 6.283; course.booster(at, o); L.push({ at, life: 0.9 + rnd() * 0.8, from: V(Math.cos(a) * 1.1, 13.4 + rnd() * 1.4, Math.sin(a) * 1.1).applyQuaternion(o.quat).add(o.pos), go: V(Math.cos(a) * (0.8 + rnd() * 3.6), -0.4 - rnd() * 2, Math.sin(a) * (0.8 + rnd() * 3.6)), r0: 0.6, r1: 1.7 + rnd() * 1.5, a: 0.26, seed: rnd() }); }
  // the booster's landing burn: a thin trail, then a cloud round the mount. Then the ship's
  for (let i = 0; i < 40; i++) { const at = 9.6 + (i / 40) * 1.1; course.booster(at, o); L.push({ at: at + 0.2, life: 1.3 + rnd() * 0.9, from: V(o.pos.x + (rnd() - 0.5) * 0.8, o.pos.y - 6, (rnd() - 0.5) * 0.8), go: V((rnd() - 0.5) * 1.8, 0.4, (rnd() - 0.5) * 1.8), r0: 0.9, r1: 1.9 + rnd() * 0.9, a: 0.2, seed: rnd() }); }
  for (let i = 0; i < 64; i++) { const a = rnd() * 6.283, d = 2.4 + rnd() * 4.4; L.push({ at: 10.45 + (i / 64) * 1.25, life: 1.7 + rnd() * 1.6, from: V(Math.cos(a) * 1.8, 0.7, Math.sin(a) * 1.8), go: V(Math.cos(a) * d, 0.6 + rnd() * 1.4, Math.sin(a) * d), r0: 0.6, r1: 1.7 + rnd() * 1.5, a: 0.62, seed: rnd() }); }
  for (let i = 0; i < 40; i++) { const at = 14.4 + (i / 40) * 1.9; course.ship(at, o); L.push({ at: at + 0.15, life: 1 + rnd(), from: V((rnd() - 0.5) * 1.2, -4.8, (rnd() - 0.5) * 1.2).applyQuaternion(o.quat).add(o.pos), go: V((rnd() - 0.5) * 7, -2.4 + rnd() * 1.6, (rnd() - 0.5) * 7), r0: 1, r1: 2 + rnd() * 1.2, a: 0.13, seed: rnd() }); }
  return L;
}

/** The shade a cloud lays on the table: where its middle is, how far it reaches, how dense it is. */
const shadeVertex = `uniform vec4 under; varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(under.x+u.x*under.z,-.8,under.y+u.y*under.z,1.); }`;
const shadeFragment = `uniform float lin; uniform vec4 under; uniform float n; varying vec2 u; void main(){ float r=1.-dot(u,u); if(r<=0.) discard; float al=under.w*r*r*mix(1.,.5,n), k=1.; vec3 c=mix(vec3(.4,.42,.48),vec3(.03),n); ${LAY} }`;

/** A lens, or an eye, sees light spill around something this bright. */
const haloVertex = `uniform vec4 spot; varying vec2 u; void main(){ u=position.xy; vec4 mv=modelViewMatrix*vec4(spot.xyz,1.); mv.xy+=position.xy*spot.w*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*mv; }`;
const haloFragment = `uniform float lin; uniform float bright,n; varying vec2 u; void main(){ float r=length(u); if(r>1.) discard; float al=bright*pow(1.-r,2.6), k=mix(1.,.15,n); vec3 c=mix(vec3(1.,.72,.42),vec3(1.,.5,.2),n); ${LAY} }`;

/** Puts firelight on a material of the rocket or its pad. Called from its onBeforeCompile. */
export function firelit(s: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, { lampA, lampB, fireNight: dusk });
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFire;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFire=(modelMatrix*vec4(position,1.)).xyz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vFire; uniform float fireNight; ${LAMP}`).replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
    if(lampA[0].w+lampA[1].w+lampA[2].w>0.){ vec3 fn=inverseTransformDirection(normal,viewMatrix); float fe=0.; for(int i=0;i<3;i++){ float fd; vec3 fl=lampTo(vFire,i,fd); fe+=lampA[i].w*max(0.,dot(fn,fl)*.8+.2)/(1.+fd*fd*.16); } totalEmissiveRadiance+=(diffuseColor.rgb*.9+.03)*mix(vec3(1.,.27,.05),vec3(1.,.55,.2),clamp(fe,0.,1.))*fe*mix(.6,3.6,fireNight); }`);
}

export interface Fire { all: THREE.Group; pose: (T: number, cam: THREE.Camera) => void; retrace: () => void; dispose: () => void }
export function makeFire(root: THREE.Object3D, course: Course): Fire {
  const all = new THREE.Group(), track = record(course), noise = grain(), clock = { value: 0 }, calm = { value: 1 }, big = { value: 1 }, lin = { value: 0 }, geos: THREE.BufferGeometry[] = [], mats: THREE.Material[] = []; all.visible = false; root.add(all);
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); geos.push(g); return g; };
  /** Nothing shows in the corners of a round sprite, so an eight-sided one paints a sixth less. */
  const disc = () => { const g = quad(), k = Math.SQRT2 - 1; g.setAttribute("position", new THREE.Float32BufferAttribute([k, 1, -k, 1, -1, k, -1, -k, -k, -1, k, -1, 1, -k, 1, k].flatMap((x, i) => (i % 2 ? [x, 0] : [x])), 3)); g.deleteAttribute("uv"); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); return g; };
  const add = (g: THREE.BufferGeometry, order: number, vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) => { const m = new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { T: clock, n: dusk, lin, noise: { value: noise }, path: { value: track.t }, ...uniforms }, vertexShader, fragmentShader }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.onBeforeRender = (gl) => { lin.value = gl.getRenderTarget() ? 1 : 0; }; mats.push(m); all.add(o); return o; };
  const live = (g: THREE.InstancedBufferGeometry, name: string, n: number, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };

  // flame: booster, ship, splash and staging, in one draw
  const flames = disc(), flame = add(flames, 5, flameVertex(track.N), flameFragment, { calm, big }), sparks = quad(), count = { value: 0 }, spark = add(sparks, 7, sparkVertex(track.N), sparkFragment, { count }); let few: boolean | null = null;
  const size = () => {
    const q = usePrefs.getState().quality, less = q === "low" || (q === "auto" && (navigator.hardwareConcurrency ?? 4) <= 2) || Math.min(innerWidth, innerHeight) < 500; if (few === less) return; few = less; big.value = less ? 1.25 : 1;
    const n = [2300, 700, 1000, 300].map((x) => (less ? x >> 1 : x)), a = new Float32Array(n.reduce((x, y) => x + y) * 3); let i = 0; n.forEach((c, kind) => { for (let j = 0; j < c; j++) a.set([j, c, kind], 3 * i++); }); flames.setAttribute("inst", new THREE.InstancedBufferAttribute(a, 3)); flames.instanceCount = i;
    count.value = sparks.instanceCount = less ? 190 : 380; sparks.setAttribute("slot", new THREE.InstancedBufferAttribute(new Float32Array(count.value).map((_, i) => i), 1));
  };
  const hearts = quad(), heartO = live(hearts, "o", 2, 3), heartD = live(hearts, "d", 2, 3), heartS = live(hearts, "dim", 2, 3), heart = add(hearts, 6, heartVertex, heartFragment); hearts.instanceCount = 2;
  const spot = { value: new THREE.Vector4() }, bright = { value: 0 }, ring = disc(), halo = add(ring, 9, haloVertex, haloFragment, { spot, bright }); ring.instanceCount = 1; (halo.material as THREE.Material).depthTest = false;
  const under = { value: new THREE.Vector4() }, floor = disc(), shade = add(floor, 2, shadeVertex, shadeFragment, { under }); floor.instanceCount = 1;
  // smoke, in two layers: what is behind the fire, and what rolls in front of it
  let list = puffs(course); const N = list.length, layer = [3, 8].map((order) => { const g = disc(); return { g, c: live(g, "c", N, 4), d: live(g, "d", N, 3), mesh: add(g, order, smokeVertex, smokeFragment, { lampA, lampB }), n: 0 }; });
  const order = list.map((_, i) => i), now = new Float32Array(N * 5), eye = new THREE.Vector3(), inv = new THREE.Matrix4(), b0: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, s0: P = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, bd = new THREE.Vector3(), sd = new THREE.Vector3(), w = new THREE.Vector3();
  const recent = (f: (T: number) => number, T: number, back: number) => T > 0 && (f(T) > 0.01 || f(Math.max(0, T - back / 2)) > 0.01 || f(Math.max(0, T - back)) > 0.01);

  /** Light runs from a point down the flame for a length, but never into the ground. */
  const shine = (i: number, from: THREE.Vector3, down: THREE.Vector3, length: number, k: number) => {
    w.copy(from).applyMatrix4(root.matrixWorld); lampA.value[i].set(w.x, w.y, w.z, k);
    w.copy(from).addScaledVector(down, length); w.y = Math.max(w.y, 0.6); w.applyMatrix4(root.matrixWorld); lampB.value[i].set(w.x, w.y, w.z, root.matrixWorld.getMaxScaleOnAxis());
  };
  const PAD = new THREE.Vector3(0, 2, 0);
  const pose = (T: number, cam: THREE.Camera) => {
    if (T > 0 && clock.value === 0) { size(); calm.value = reducedNow() ? 0 : 1; } clock.value = T; all.visible = T > 0;
    const b = course.b(T), s = course.s(T), flick = 1 + (0.02 + 0.03 * calm.value) * (Math.sin(T * 41) * 0.6 + Math.sin(T * 67 + 1) * 0.4);
    flame.visible = recent(course.b, T, 0.7) || recent(course.s, T, 0.5); spark.visible = recent(course.b, T, 1.3); heart.visible = Math.max(b, s) > 0.01; blaze.value = Math.max(b, s * 0.8) * flick;
    course.booster(T, b0); bd.set(0, -1, 0).applyQuaternion(b0.quat); course.ship(T, s0); sd.set(0, -1, 0).applyQuaternion(s0.quat);
    const reach = Math.min(9 * b, Math.max(2.1, (b0.pos.y - 0.9) * 1.03));
    heartO.setXYZ(0, b0.pos.x, b0.pos.y - 0.04, b0.pos.z); heartD.setXYZ(0, bd.x, bd.y, bd.z); heartS.setXYZ(0, reach, T > 6 ? 0.62 : 0.84, Math.min(1, b * 1.3));
    heartO.setXYZ(1, s0.pos.x, s0.pos.y, s0.pos.z); heartD.setXYZ(1, sd.x, sd.y, sd.z); heartS.setXYZ(1, 4.4 * s, T > 9 ? 0.42 : 0.6, Math.min(1, s * 1.25)); heartO.needsUpdate = heartD.needsUpdate = heartS.needsUpdate = true;
    shine(0, b0.pos, bd, reach * 0.8, b * flick * 0.9); shine(1, s0.pos, sd, 3.4, s * flick * 0.6); shine(2, PAD, bd, 0, b * (1 - smooth((b0.pos.y - 4.6) / 7)) * flick * 0.95);
    if (s > b) spot.value.set(s0.pos.x + sd.x * 1.4, s0.pos.y + sd.y * 1.4, s0.pos.z + sd.z * 1.4, 4.5); else spot.value.set(b0.pos.x + bd.x * 1.8, Math.max(1, b0.pos.y + bd.y * 1.8), b0.pos.z, 8);
    bright.value = Math.max(b, s * 0.7) * 0.42 * dusk.value * flick; halo.visible = bright.value > 0.004;
    // smoke, far to near; the order hardly changes from one frame to the next
    eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(root.matrixWorld).invert()); const el = Math.hypot(eye.x, eye.z) || 1; let any = false;
    for (let i = 0; i < N; i++) {
      const p = list[i], age = T - p.at, o = i * 5; if (age <= 0 || age >= p.life || (few && (i >> 2) % 2)) { now[o + 3] = -1; continue; } any = true;
      const g = 1 - Math.exp(-age * 1.5), x = (now[o] = p.from.x + p.go.x * g), y = (now[o + 1] = Math.max(p.from.y < 2 ? 0.2 : -9, p.from.y + p.go.y * g + age * 0.16)), z = (now[o + 2] = p.from.z + p.go.z * g); now[o + 3] = age; now[o + 4] = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
    }
    layer[0].n = layer[1].n = 0; let sum = 0, mx = 0, mz = 0, wide = 0;
    if (any) {
      for (let i = 1; i < N; i++) { const q = order[i], d = now[q * 5 + 4]; let j = i - 1; while (j >= 0 && now[order[j] * 5 + 4] < d) { order[j + 1] = order[j]; j--; } order[j + 1] = q; }
      for (let j = 0; j < N; j++) { const i = order[j], o = i * 5, age = now[o + 3]; if (age < 0) continue; const p = list[i], low = p.from.y < 2, l = layer[low && (p.go.x * eye.x + p.go.z * eye.z) / el > 0.8 ? 1 : 0], q = l.n++, x = now[o], z = now[o + 2], k = (few ? 1 - (1 - p.a) ** 1.6 : p.a) * smooth(age / 0.2) * (1 - age / p.life) ** 1.15; l.c.setXYZW(q, x, now[o + 1], z, (p.r0 + (p.r1 - p.r0) * (1 - Math.exp(-age * 1.7))) * (few ? 1.1 : 1)); l.d.setXYZ(q, k, p.seed, age); if (low) { sum += k; mx += k * x; mz += k * z; wide += k * (x * x + z * z); } }
    }
    shade.visible = sum > 0.05; if (sum) { mx /= sum; mz /= sum; under.value.set(mx + 0.7, mz + 0.4, 2.4 + 2 * Math.sqrt(Math.max(0, wide / sum - mx * mx - mz * mz)), 0.42 * (1 - Math.exp(-sum / 14))); }
    for (let k = 0; k < 2; k++) { const l = layer[k]; l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.c.needsUpdate = l.d.needsUpdate = l.n > 0; }
  };
  track.write(); size();
  return { all, pose, retrace: () => { track.write(); list = puffs(course); }, dispose: () => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); noise.dispose(); track.t.dispose(); lampA.value.forEach((v) => (v.w = 0)); blaze.value = 0; } };
}
