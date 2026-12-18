// Accumulation renderer: every film frame is the average of N full renders. Each render uses a different point on the
// lens, a different instant inside the shutter, a different sub-pixel offset and a different small group of shadowed
// lights (window sky, ceiling panels, sun, and bounce lights found by tracing photons through the set). The average
// has soft area shadows, real bounce light, true depth of field and motion blur, with no noise and no flicker:
// sample i always uses the same random numbers, so a frame depends only on t.
import * as THREE from 'three';

export const W = 1080, H = 1920;
export const LENS_K = 0.2224;                       // lens curvature (barrel distortion) of a phone-style wide lens; tools/solve-camera.mjs can measure one
export const NSPOT = 4;                             // shadowed spot lights per sample (plus one sun)

// ---- shader patches: spot lights become small flat emitters (cosine falloff, softened inverse square)
const C = THREE.ShaderChunk;
C.lights_pars_begin = C.lights_pars_begin
  .replace('float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );',
    'float distanceFalloff = 1.0 / ( lightDistance * lightDistance + decayExponent );')
  .replace('return smoothstep( coneCosine, penumbraCosine, angleCosine );',
    'return max( angleCosine, 0.0 ) * smoothstep( coneCosine, coneCosine + 0.12, angleCosine );');
// bounce lights (spots 2 and up) are diffuse only: their highlights would sparkle
C.lights_fragment_begin = C.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\n\t\tspecKeep = reflectedLight.directSpecular;').replace('SpotLight spotLight;', 'SpotLight spotLight;\n\tvec3 specKeep = vec3( 0.0 );')
  .replace(/(vSpotLightCoord\[ i \] \) : 1\.0;\s*#endif\s*RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);)/, '$1\n\t\t#if UNROLLED_LOOP_INDEX >= 2\n\t\t\treflectedLight.directSpecular = specKeep;\n\t\t#endif');
if (!C.lights_fragment_begin.includes('directSpecular = specKeep')) console.error('bounce patch failed');
// the room's own environment map is used for reflections only: its diffuse light comes from the bounce lights
C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );',
  '#ifdef EXTERIOR\n iblIrradiance += getIBLIrradiance( geometryNormal );\n#else\n iblIrradiance += getIBLIrradiance( geometryNormal ) * 0.10;\n#endif');

const fract = x => x - Math.floor(x);
const G1 = 0.6180339887498949, R2a = 0.7548776662466927, R2b = 0.5698402909980532;
export const seq = (i, d) => fract(0.5 + (i + 1) * [G1, R2a, R2b, 0.8191725133961645, 0.6710436067037893, 0.5497004779019703, 0.8566748838545029, 0.7338918566271260][d % 8] + d * 0.137);

const FS = new THREE.PlaneGeometry(2, 2);
class Pass {
  constructor(frag, uniforms, opt = {}) {
    this.m = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...opt });
    this.s = new THREE.Scene(); const q = new THREE.Mesh(FS, this.m); q.frustumCulled = false; this.s.add(q);
    this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  draw(r, target) { r.setRenderTarget(target); r.render(this.s, this.c); }
}

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.info.autoReset = false;
    this.tiers = {};
    this.cam = new THREE.PerspectiveCamera(60, W / H, 0.12, 400);
    this.vcam = new THREE.PerspectiveCamera(60, W / H, 0.12, 400);
    this.addPass = new Pass('varying vec2 vUv; uniform sampler2D a; void main(){ vec3 c = texture2D(a, vUv).rgb; c = min(c, vec3(14.)); if(any(isnan(c))) c = vec3(0.); gl_FragColor = vec4(c, 1.); }',
      { a: { value: null } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.downPass = new Pass(`varying vec2 vUv; uniform sampler2D a; uniform vec2 px; uniform float n; uniform float th;
      void main(){ vec3 c = vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c += texture2D(a, vUv + vec2(float(i),float(j))*px).rgb;
      c = c / 9. / n; if(th > 0.){ float l = max(c.r, max(c.g, c.b)); c *= smoothstep(th, th*2.2, l); } gl_FragColor = vec4(c, 1.); }`,
      { a: { value: null }, px: { value: new THREE.Vector2() }, n: { value: 1 }, th: { value: 0 } });
    this.upPass = new Pass(`varying vec2 vUv; uniform sampler2D a; uniform vec2 px; uniform float w;
      void main(){ vec3 c = vec3(0.); c += texture2D(a, vUv + px*vec2(-1.,-1.)).rgb + texture2D(a, vUv + px*vec2(1.,-1.)).rgb + texture2D(a, vUv + px*vec2(-1.,1.)).rgb + texture2D(a, vUv + px*vec2(1.,1.)).rgb;
      c += 2.*(texture2D(a, vUv + px*vec2(-1.,0.)).rgb + texture2D(a, vUv + px*vec2(1.,0.)).rgb + texture2D(a, vUv + px*vec2(0.,-1.)).rgb + texture2D(a, vUv + px*vec2(0.,1.)).rgb) + 4.*texture2D(a, vUv).rgb;
      gl_FragColor = vec4(c/16.*w, 1.); }`,
      { a: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.final = new Pass(FINAL, {
      acc: { value: null }, bloom: { value: null }, cap: { value: null }, over: { value: null }, n: { value: 1 }, f: { value: 1400 }, k: { value: LENS_K },
      expo: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, gam: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, bl: { value: 0.1 },
      white: { value: 0 }, flash: { value: new THREE.Vector4(0, 0, 0, 0) }, zoomBlur: { value: 0 }, vig: { value: 0.12 }, overMix: { value: 0 }, capOn: { value: 1 } });
    const ct = this.capTex = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: W, height: H }));
    ct.colorSpace = THREE.NoColorSpace; ct.generateMipmaps = false; ct.minFilter = THREE.LinearFilter; ct.premultiplyAlpha = true;
    this.final.m.uniforms.cap.value = ct;
    this.stats = {};
  }
  tier(name) {
    if (this.tiers[name]) return this.tiers[name];
    const s = name === 'live' ? 0.5 : 1, w = Math.round(W * s), h = Math.round(H * s);
    const mk = (w, h, type, depth) => { const t = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: !!depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); return t; };
    const T = { w, h, samp: mk(w, h, THREE.HalfFloatType, true), acc: mk(w, h, THREE.FloatType), bloom: [] };
    const ms = name === 'live' ? 0.5 : 0.66, mw = Math.round(w * ms), mh = Math.round(h * ms);
    const mir = () => { const t = mk(mw, mh, THREE.HalfFloatType, true); t.depthTexture = new THREE.DepthTexture(mw, mh); t.depthTexture.type = THREE.UnsignedIntType; return t; };
    T.mir = [mir(), mir(), mir()];
    let bw = W >> 1, bh = H >> 1; for (let i = 0; i < 6; i++) { T.bloom.push(mk(bw, bh, THREE.HalfFloatType)); bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); }
    return this.tiers[name] = T;
  }
  // one shadow-light rig per scene, always the same number of lights so shaders compile once
  static addLights(scene, o = {}) {
    const L = { spots: [], amb: new THREE.AmbientLight(0xffffff, 0) }; scene.add(L.amb);
    for (let i = 0; i < NSPOT; i++) {
      const s = new THREE.SpotLight(0xffffff, 0, 0, 1.3, 1, 1.2); s.castShadow = true; s.shadow.mapSize.set(o.spotMap || 1024, o.spotMap || 1024);
      s.shadow.camera.near = 0.15; s.shadow.camera.far = o.far || 70; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.05; s.shadow.radius = 1.2;
      scene.add(s, s.target); L.spots.push(s);
    }
    const d = L.sun = new THREE.DirectionalLight(0xffffff, 0); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const b = o.sunBox || 26;
    Object.assign(d.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 1, far: 160 }); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.05; d.shadow.radius = 1;
    if (o.sun) scene.add(d, d.target); else L.sun = null; return L;
  }
  setLights(set, i, n) {
    const L = set.lights, S = set.lightSample(i, n);
    for (let k = 0; k < NSPOT; k++) {
      const s = L.spots[k], q = S.spots[k];
      if (!q) { s.intensity = 0; continue; }
      s.position.copy(q.p); s.target.position.copy(q.p).add(q.d); s.target.updateMatrixWorld(); s.color.setRGB(q.c[0], q.c[1], q.c[2], THREE.LinearSRGBColorSpace); s.intensity = 1;
      s.angle = q.a || 1.36; s.decay = q.soft ?? 1.5;
    }
    const d = L.sun; if (!d) { /* this set has no direct sun */ } else if (S.sun) { d.position.copy(S.sun.at).addScaledVector(S.sun.d, -70); d.target.position.copy(S.sun.at); d.target.updateMatrixWorld(); d.color.setRGB(...S.sun.c, THREE.LinearSRGBColorSpace); d.intensity = 1; } else d.intensity = 0;
    L.amb.color.setRGB(...(S.amb || [0, 0, 0]), THREE.LinearSRGBColorSpace); L.amb.intensity = 1;
  }
  placeCamera(c, jx, jy, lx, ly) {
    const cam = this.cam; cam.fov = 2 * Math.atan(H / 2 / c.f) * 180 / Math.PI; cam.aspect = W / H; cam.near = c.near || 0.12;
    cam.position.set(c.p[0], c.p[1], c.p[2]);
    const { r, u, f } = basis(c.yaw, c.pitch, c.roll);
    const m = cam.matrix; const R = c.aperture || 0; const dx = lx * R, dy = ly * R;
    cam.position.addScaledVector(r, dx).addScaledVector(u, dy);
    m.makeBasis(r, u, f.clone().negate()); cam.quaternion.setFromRotationMatrix(m);
    cam.updateProjectionMatrix(); const P = cam.projectionMatrix.elements, d = c.focus || 20;
    P[8] += -P[0] * dx / d - jx * 2 / W; P[9] += -P[5] * dy / d - jy * 2 / H;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
  }
  mirror(set, M, target, jit) {
    const r = this.r, cam = this.cam, v = this.vcam, N = M.n || new THREE.Vector3(0, 1, 0), P0 = M.at || new THREE.Vector3(0, M.y, 0), h = cam.position.clone().sub(P0).dot(N);
    if (h <= 0.02) return false;
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    v.position.copy(cam.position).addScaledVector(N, -2 * h); f.addScaledVector(N, -2 * f.dot(N)); u.addScaledVector(N, -2 * u.dot(N));
    const rr = new THREE.Vector3().crossVectors(f, u); v.matrix.makeBasis(rr, u, f.clone().negate()); v.quaternion.setFromRotationMatrix(v.matrix);
    v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = cam.far; v.updateProjectionMatrix(); v.updateMatrixWorld(true);
    M.u.mPV.value.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
    // clip everything under the mirror plane (oblique near plane)
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(N, P0.clone().addScaledVector(N, -0.01)).applyMatrix4(v.matrixWorldInverse);
    const cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix.elements, q = new THREE.Vector4();
    q.x = (Math.sign(cp.x) + P[8]) / P[0]; q.y = (Math.sign(cp.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
    cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const hid = M.hide.filter(o => o.visible); hid.forEach(o => o.visible = false);
    r.setRenderTarget(target); r.render(set.scene, v);
    hid.forEach(o => o.visible = true);
    M.u.mTex.value = target.texture; M.u.mJit.value.set(jit[0], jit[1]); M.u.mOn.value = 1; return true;
  }
  // frame: { set, camAt(t), grade, shutter, t, n, tier }
  accumulate(fr, tier, i0, i1, n) {
    const r = this.r, T = this.tier(tier);
    if (i0 === 0) { r.setRenderTarget(T.acc); r.setClearColor(0, 1); r.clear(); }
    const set = fr.set;
    for (let i = i0; i < i1; i++) {
      const ts = fr.t + (seq(i, 0) - 0.5) * (fr.shutter ?? 1 / 90);
      fr.pose(ts); set.scene.updateMatrixWorld(true);
      const c = fr.camAt(ts), a = 2 * Math.PI * seq(i, 1), q = Math.sqrt(seq(i, 2));
      this.placeCamera(c, seq(i, 3) - 0.5, seq(i, 4) - 0.5, q * Math.cos(a), q * Math.sin(a));
      this.setLights(set, i, n); r.shadowMap.needsUpdate = true;
      const g = 2 * Math.PI * seq(i, 5), gr = Math.sqrt(-2 * Math.log(1 - 0.97 * seq(i, 6)));
      const fresh = tier !== 'live' || i === i0; // the preview reuses one mirror image for all passes of a frame
      if (fresh) set.mirrors.forEach(M => { M.u.mOn.value = 0; M.u.mTex.value = null; });
      let mk = 0; if (!fresh) set.mirrors.forEach(M => M.u.mJit.value.set(Math.cos(g) * gr, Math.sin(g) * gr)); else set.mirrors.forEach(M => { if (fr.mirrors && fr.mirrors.includes(M.name) && mk < T.mir.length) this.mirror(set, M, T.mir[mk++], [Math.cos(g) * gr, Math.sin(g) * gr]); });
      r.setRenderTarget(T.samp); r.render(set.scene, this.cam);
      this.addPass.m.uniforms.a.value = T.samp.texture; r.autoClear = false; this.addPass.draw(r, T.acc); r.autoClear = true;
    }
  }
  present(fr, tier, n, over) {
    const r = this.r, T = this.tier(tier), g = fr.grade || {}, u = this.final.m.uniforms, D = this.downPass.m.uniforms;
    let src = T.acc, sw = T.w, sh = T.h;
    T.bloom.forEach((b, i) => { D.a.value = src.texture; D.px.value.set(0.8 / sw, 0.8 / sh); D.n.value = i ? 1 : n; D.th.value = i ? 0 : (g.bloomTh ?? 1.1); this.downPass.draw(r, b); src = b; sw = b.width; sh = b.height; });
    r.autoClear = false;
    for (let i = T.bloom.length - 1; i > 0; i--) { const U = this.upPass.m.uniforms; U.a.value = T.bloom[i].texture; U.px.value.set(1 / T.bloom[i].width, 1 / T.bloom[i].height); U.w.value = 0.85; this.upPass.draw(r, T.bloom[i - 1]); }
    r.autoClear = true;
    u.acc.value = T.acc.texture; u.bloom.value = T.bloom[0].texture; u.n.value = n; u.f.value = fr.camAt(fr.t).f; u.k.value = fr.k ?? LENS_K;
    u.expo.value = g.expo ?? 1; u.sat.value = g.sat ?? 1; u.con.value = g.con ?? 1; u.gam.value = g.gam ?? 1; u.tint.value.set(...(g.tint || [1, 1, 1])); u.lift.value.set(...(g.lift || [0, 0, 0])); u.bl.value = g.bloom ?? 0.1;
    u.white.value = fr.white || 0; u.flash.value.set(...(fr.flash || [0, 0, 0, 0])); u.zoomBlur.value = fr.zoomBlur || 0; u.vig.value = g.vig ?? 0.1;
    u.over.value = over || null; u.overMix.value = over ? 1 : 0;
    this.capTex.needsUpdate = true; this.final.draw(r, null);
  }
}

export function basis(yaw, pitch, roll) {
  const f = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const r0 = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), u0 = new THREE.Vector3().crossVectors(r0, f), c = Math.cos(roll), s = Math.sin(roll);
  return { f, r: r0.clone().multiplyScalar(c).addScaledVector(u0, s), u: u0.clone().multiplyScalar(c).addScaledVector(r0, -s) };
}

const FINAL = `varying vec2 vUv; uniform sampler2D acc, bloom, cap, over; uniform float n, f, k, expo, sat, con, gam, bl, white, zoomBlur, vig, overMix, capOn; uniform vec3 tint, lift; uniform vec4 flash;
vec2 warp(vec2 uv){ vec2 p = (uv - .5) * vec2(${W}., ${H}.) / f; float rd = length(p); if(rd < 1e-5) return uv; float r = rd; for(int i=0;i<5;i++) r = r - (r*(1.+k*r*r) - rd)/(1.+3.*k*r*r); return .5 + p*(r/rd) * f / vec2(${W}., ${H}.); }
vec3 tone(vec3 x){ // filmic curve with a long soft shoulder; keeps saturated blues and skin from going grey
  x = max(x, 0.); float a = 0.74; vec3 t = min(x, vec3(a)); vec3 o = max(x - a, 0.); return t + (1. - a) * (1. - exp(-o / (1. - a))); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(vec3(.0031308), c)); }
void main(){
  vec2 uv = warp(vUv); vec3 c;
  if(zoomBlur > 0.001){ c = vec3(0.); vec2 d = (uv - vec2(.5, .58)); for(int i=0;i<24;i++){ float s = 1. - zoomBlur * (float(i)/23. - .25); c += texture2D(acc, vec2(.5,.58) + d*s).rgb; } c /= 24.*n; }
  else c = texture2D(acc, uv).rgb / n;
  c += texture2D(bloom, uv).rgb * bl;
  c *= expo * tint * (1. + white * white * 3.5); vec2 q = vUv - .5; c *= 1. - vig * smoothstep(.25, .85, length(q*vec2(1., .9))*1.25);
  c = tone(c); float l = dot(c, vec3(.2126,.7152,.0722)); c = max(mix(vec3(l), c, sat), 0.);
  c = srgb(clamp(c, 0., 1.)); c = pow(c, vec3(gam)); c = (c - .5) * con + .5 + lift;
  if(overMix > 0.){ vec4 o = texture2D(over, vUv); c = mix(c, o.rgb, o.a * overMix); }
  c = mix(c, vec3(1., .985, .955), white * .42); c = mix(c, flash.rgb, flash.a);
  vec4 t = texture2D(cap, vUv); c = c * (1. - t.a) + t.rgb;
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;

// ---- photon tracing: where light from the windows, panels and sun lands, small "bounce" emitters are left behind
export function traceVPLs(meshes, sources, { count = 240, bounces = 2, seed = 7, gain = 1, desat = 0 } = {}) {
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rc = new THREE.Raycaster(); rc.far = 120; const out = []; const total = sources.reduce((a, b) => a + lum(b.flux), 0);
  const vis = meshes.filter(m => m.isMesh && m.userData.gi !== false);
  for (const src of sources) {
    const nP = Math.max(6, Math.round(count * lum(src.flux) / total));
    for (let i = 0; i < nP; i++) {
      const e = src.emit(fract(0.5 + i * R2a), fract(0.5 + i * R2b), rnd(), rnd()); let p = e.p, d = e.d, pw = src.flux.map(x => x / nP);
      for (let b = 0; b < bounces; b++) {
        rc.set(p, d); const h = rc.intersectObjects(vis, false).find(h => !h.object.material.transparent); if (!h) break;
        const nn = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (nn.dot(d) > 0) nn.negate();
        const al = h.object.userData.albedo || h.object.material.color; const A = Array.isArray(al) ? al : [al.r, al.g, al.b];
        const al1 = lum(A); pw = pw.map((x, j) => x * (A[j] + (al1 - A[j]) * desat)); p = h.point.clone().addScaledVector(nn, 0.12);
        out.push({ p, d: nn, c: pw.map(x => x * gain / Math.PI), a: 1.4, soft: 5 });
        if (lum(pw) < 1e-4) break;
        d = cosDir(nn, rnd(), rnd());
      }
    }
  }
  // shuffle so any subset is representative
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export function cosDir(n, a, b) {
  const t = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(t, n).normalize(), y = new THREE.Vector3().crossVectors(n, x);
  const r = Math.sqrt(a), p = 2 * Math.PI * b; return new THREE.Vector3().addScaledVector(x, r * Math.cos(p)).addScaledVector(y, r * Math.sin(p)).addScaledVector(n, Math.sqrt(Math.max(0, 1 - a))).normalize();
}

// a material that also shows a blurred planar reflection (tile floor, glass table top)
export function mirrorMaterial(mat, { y, n = [0, 1, 0], f0 = 0.04, strength = 1, rough = 0.02, tintRefl = [1, 1, 1] }) {
  const u = { mTex: { value: null }, mPV: { value: new THREE.Matrix4() }, mJit: { value: new THREE.Vector2() }, mOn: { value: 0 }, mF0: { value: f0 }, mStr: { value: strength }, mRough: { value: rough }, mN: { value: new THREE.Vector3(...n) }, mTint: { value: new THREE.Vector3(...tintRefl) } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D mTex; uniform mat4 mPV; uniform vec2 mJit; uniform float mOn, mF0, mStr, mRough; uniform vec3 mTint, mN;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); } float smudge(vec2 p){ return vn(p*.55)*.5 + vn(p*1.7+7.)*.3 + vn(p*5.3+3.)*.2; }`)
      /* highlights come from the mirror image itself */.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);')
      .replace('#include <opaque_fragment>', `
      if(mOn > .5){ vec3 V = normalize(cameraPosition - vWPos); float c = clamp(dot(V, mN), 0., 1.); float F = mF0 + (1. - mF0) * pow(1. - c, 5.); float sm = mN.y > .5 ? smudge(vWPos.xz) : .5; F *= mix(.62, 1.30, smoothstep(.25, .75, sm));
        float dist = length(cameraPosition - vWPos); vec3 wp = vWPos; vec3 toR = normalize(vec3(-V.x, V.y, -V.z));
        // a rough surface tilts each facet a little: move the lookup point along the surface (more for far reflections)
        vec3 side = normalize(vec3(-V.z, 0., V.x)), fwd = normalize(vec3(-V.x, 0., -V.z));
        wp += (side * mJit.x * .55 + fwd * mJit.y * 2.2 * (1. / max(c, .25)) * .5) * mRough * dist * .5;
        vec4 q = mPV * vec4(wp, 1.); vec2 uvm = q.xy / q.w * .5 + .5; vec3 rr = texture2D(mTex, clamp(uvm, .002, .998)).rgb;
        outgoingLight = outgoingLight * (1. - F * mStr) + min(rr, vec3(6.)) * mTint * F * mStr; diffuseColor.a = max(diffuseColor.a, F * mStr * 1.0); }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'mirror'; mat.envMapIntensity = 0; mat.userData.mirror = u; return u;
}
