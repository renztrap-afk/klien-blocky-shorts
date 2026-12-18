// Small effects any set can play. Each one is listed once in film/shots.js (events: [...]) with the time it happens,
// and is drawn as a pure function of the film time: before its time nothing, after it whatever it left behind.
//   { set: 'clinic', kind: 'burst', t, at: [x, y, z], n: 24, shape: 'lump', color: '#fff', size: 0.1, speed: 4, up: 3 }
//   { set: 'clinic', kind: 'flash', t, at: [x, y, z], size: 2.6, color: [9, 4.2, 1.2], lights: [x, y, z] }
import * as THREE from 'three';
import { rng, cv, tex } from './faces.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), GRAV = 30;       // studs per second squared (a stud is about 28 cm)
const SHAPES = {
  lump: (s, r) => { const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position, k = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.30 * Math.sin(x / s * 3.1 + k) * Math.sin(y / s * 2.7 + k * 2) + 0.16 * Math.sin(z / s * 4.3 + k); p.setXYZ(i, x * n * 1.15, y * n * 0.85, z * n); } g.computeVertexNormals(); return g; },
  ball: s => new THREE.SphereGeometry(s, 12, 8),
  chip: (s, r) => { const sh = new THREE.Shape(), n = 4 + Math.floor(r() * 2), a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.7) / n * 6.283, d = s * (0.55 + r() * 0.6); i ? sh.lineTo(Math.cos(a) * d, Math.sin(a) * d) : sh.moveTo(Math.cos(a) * d, Math.sin(a) * d); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: s * 0.12, bevelEnabled: false }); },
  paper: s => new THREE.BoxGeometry(s * 1.6, s * 2.2, s * 0.03),
  coin: s => new THREE.CylinderGeometry(s, s, s * 0.16, 20).rotateX(Math.PI / 2),
};
let FLASH;
export function flashTex() { if (FLASH) return FLASH; const c = cv(256, 256), g = c.getContext('2d'); g.translate(128, 128); const q = g.createRadialGradient(0, 0, 2, 0, 0, 80); q.addColorStop(0, '#fff'); q.addColorStop(0.25, 'rgba(255,220,150,.9)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); g.fillStyle = 'rgba(255,220,160,.95)'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = i % 2 ? 16 : 60 + 60 * Math.abs(Math.sin(i * 2.3)); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); return FLASH = tex(c); }

export function makeFx(scene, kinds = {}) {
  const root = new THREE.Group(), items = [], fx = { root, light: null }; scene.add(root); let seed = 40;
  const point = (at, t, ctx) => { const p = typeof at === 'function' ? at(t, ctx) : at; return p.isVector3 ? p : V(p[0], p[1], p[2]); };
  const make = {
    // bits thrown from a point: they fly, fall and (stay: true) lie where they land
    burst(e) {
      const r = rng(e.seed || ++seed), n = e.n ?? 24, size = e.size ?? 0.1, shape = SHAPES[e.shape || 'lump']; if (!shape) throw new Error(`burst: no shape "${e.shape}". Shapes: ${Object.keys(SHAPES).join(', ')}`);
      const cols = [].concat(e.color || '#fbfaf8'), mats = cols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: e.rough ?? 0.6, metalness: e.metal ?? 0, side: THREE.DoubleSide })), dir = e.dir || [0, 0, 0], sp = e.speed ?? 4, up = e.up ?? 3, ground = e.ground ?? 0.03, flat = ['chip', 'paper', 'coin'].includes(e.shape);
      const bits = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(shape(size * (0.5 + r() * r() * 1.4), r), mats[i % mats.length]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.gi = false; root.add(m); const a = r() * 6.283, d = Math.sqrt(r()); bits.push({ m, v: V(Math.cos(a) * d * sp + dir[0], up * (0.4 + r() * 0.9) + dir[1], Math.sin(a) * d * sp + dir[2]), w: V(r() * 14 - 7, r() * 14 - 7, r() * 10 - 5), a: r() * 6, dl: r() * (e.over ?? 0.04), yaw: r() * 6.283 }); }
      if (typeof e.at === 'function') throw new Error('burst: "at" must be a fixed point [x, y, z], so every frame agrees where it started'); const p0 = point(e.at);
      return t => {
        for (const b of bits) { const u = t - e.t - b.dl; if (u <= 0) { b.m.visible = false; continue; } const h = p0.y - ground, uL = (b.v.y + Math.sqrt(Math.max(0, b.v.y * b.v.y + 2 * GRAV * Math.max(h, 0)))) / GRAV, landed = u >= uL, k = Math.min(u, uL);
          b.m.visible = !landed || e.stay !== false; b.m.position.set(p0.x + b.v.x * k, Math.max(ground, p0.y + b.v.y * k - GRAV / 2 * k * k), p0.z + b.v.z * k);
          if (landed && flat) b.m.rotation.set(-Math.PI / 2, 0, b.yaw); else b.m.rotation.set(b.a + b.w.x * k, b.w.y * k, b.w.z * k); } };
    },
    // a short bright star (a spark, a camera flash, an impact). lights: a point it lights up while it lasts.
    flash(e) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(...(e.color || [9, 4.2, 1.2])) })); m.frustumCulled = false; m.rotation.order = 'YXZ'; root.add(m);
      const life = e.life ?? 0.085, size = e.size ?? 2.6, L = e.light || [7500, 3600, 1200];
      return (t, ctx, cam) => { const u = t - e.t, on = u >= -0.012 && u < life; m.visible = on; if (!on) return; const k = Math.max(0, 1 - Math.max(u, 0) / life), p = point(e.at, t, ctx);
        m.position.copy(p); m.rotation.set(cam.pitch, -cam.yaw, e.t * 7); m.scale.setScalar(size * (0.55 + 0.45 * k)); if (e.lights) fx.light = { p: p.clone(), to: V(...e.lights), c: L.map(x => x * k) }; };
    },
    ...kinds,
  };
  fx.add = e => { if (!make[e.kind]) throw new Error(`no effect "${e.kind}" in this set. Effects: ${Object.keys(make).join(', ')}`); if (!(e.t >= 0)) throw new Error(`the ${e.kind} event needs a time t`); items.push(make[e.kind](e)); };
  fx.update = (t, ctx, cam, on = true) => { fx.light = null; root.visible = on; if (on) for (const f of items) f(t, ctx, cam); };
  return fx;
}
