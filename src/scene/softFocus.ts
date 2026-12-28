import * as THREE from "three";

/** Shallow depth of field for the AirPods sequence: everything but the subject falls out of focus. */
export class SoftFocus {
  private a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  private b = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private c = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private u = { t: { value: null as THREE.Texture | null }, sharp: { value: null as THREE.Texture | null }, dir: { value: new THREE.Vector2() }, k: { value: 0 } };
  private v = "varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }";
  private blur = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: this.v, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    fragmentShader: "uniform sampler2D t; uniform vec2 dir; varying vec2 q; void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-8;i<=8;i++){ float x=float(i)/8.; float g=exp(-3.*x*x); s+=texture2D(t,q+dir*x)*g; w+=g; } gl_FragColor=s/w; }" });
  private out = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: this.v, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    fragmentShader: "uniform sampler2D t,sharp; uniform float k; varying vec2 q; void main(){ gl_FragColor=mix(texture2D(sharp,q),texture2D(t,q),smoothstep(0.,.35,k));\n#include <colorspace_fragment>\n }" });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
  private size = new THREE.Vector2();

  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, subject: THREE.Object3D, k: number) {
    gl.getDrawingBufferSize(this.size); const { x: w, y: h } = this.size;
    if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w >> 1, h >> 1); this.c.setSize(w >> 1, h >> 1); }
    const vis = subject.visible; subject.visible = false; gl.setRenderTarget(this.a); gl.clear(); gl.render(scene, cam); subject.visible = vis;
    const r = 0.012 * k;
    this.pass(gl, this.blur, this.a.texture, this.b, (r * h) / w, 0); this.pass(gl, this.blur, this.b.texture, this.c, 0, r);
    this.u.t.value = this.c.texture; this.u.sharp.value = this.a.texture; this.u.k.value = k; this.quad.material = this.out; gl.setRenderTarget(null); gl.render(this.quad, this.cam);
    // the subject, alone and sharp
    if (vis) {
      const hid: THREE.Object3D[] = [], keep = new Set<THREE.Object3D>(); for (let o: THREE.Object3D | null = subject; o; o = o.parent) keep.add(o);
      for (const p of keep) if (p !== subject) for (const c of p.children) if (!keep.has(c) && c.visible) { c.visible = false; hid.push(c); }
      const auto = gl.autoClear; gl.autoClear = false; gl.clearDepth(); gl.render(scene, cam); gl.autoClear = auto; hid.forEach((o) => (o.visible = true));
    }
  }
  private pass(gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, from: THREE.Texture, to: THREE.WebGLRenderTarget, x: number, y: number) {
    this.u.t.value = from; this.u.dir.value.set(x, y); this.quad.material = m; gl.setRenderTarget(to); gl.render(this.quad, this.cam);
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.c.dispose(); this.blur.dispose(); this.out.dispose(); this.quad.geometry.dispose(); }
}
