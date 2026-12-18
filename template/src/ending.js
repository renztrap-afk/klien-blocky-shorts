// The ending card: two framed moments from the film side by side over a blurred copy, a ring drawn around one of
// them, falling specks and a beating icon, opened by a colour flash. Set in film/story.js:
//   ending: { kind: 'moments', moments: [{ shot: 'gives', at: 0.7, crop: [120, 330, 840] }, { shot: 'doctor', at: 0.5 }],
//             icon: 'heart', ring: 1, flash: [0.16, 0.62, 0.22], hold: 0.85 }
// crop = [left, top, width] of the 1080 x 1920 frame to show in the cell. ring = which cell gets the ring (0, 1 or null).
import * as THREE from 'three';
import { W, H } from './engine.js';
import { cv, rng } from './faces.js';

const ICONS = {
  heart: g => { const p = new Path2D('M0,86 C-118,8 -108,-84 -52,-84 C-22,-84 -6,-64 0,-46 C6,-64 22,-84 52,-84 C108,-84 118,8 0,86 Z'); g.shadowColor = 'rgba(255,40,30,.8)'; g.shadowBlur = 46; const q = g.createLinearGradient(0, -90, 0, 90); q.addColorStop(0, '#ff6a5a'); q.addColorStop(0.45, '#f5302c'); q.addColorStop(1, '#b3101a'); g.fillStyle = q; g.fill(p); g.shadowColor = 'transparent'; g.save(); g.clip(p); g.globalAlpha = 0.55; g.fillStyle = '#ffd5cc'; g.beginPath(); g.ellipse(-50, -52, 30, 17, -0.6, 0, 7); g.fill(); g.restore(); },
  star: g => { const p = new Path2D(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? 42 : 96; i ? p.lineTo(Math.cos(a) * d, Math.sin(a) * d) : p.moveTo(Math.cos(a) * d, Math.sin(a) * d); } p.closePath(); g.shadowColor = 'rgba(255,200,30,.8)'; g.shadowBlur = 46; const q = g.createLinearGradient(0, -96, 0, 96); q.addColorStop(0, '#fff29a'); q.addColorStop(0.5, '#ffc928'); q.addColorStop(1, '#e08a0a'); g.fillStyle = q; g.fill(p); g.shadowColor = 'transparent'; },
};
export const ENDING_ICONS = Object.keys(ICONS);

export function makeEnding(engine, E, T) {
  const M = E.moments || []; if (M.length !== 2) throw new Error('ending: give two moments, e.g. moments: [{ shot: "first", at: 0.5 }, { shot: "last", at: 0.5 }]');
  if (E.icon && E.icon !== 'none' && !ICONS[E.icon]) throw new Error(`ending: no icon "${E.icon}". Icons: ${ENDING_ICONS.join(', ')}, none`);
  const times = M.map(m => m.t ?? T.shot(m.shot).at(m.at ?? 0.5)), crops = [M[0].crop || [120, 330, 840], M[1].crop || [90, 420, 900]];
  const A = cv(W, H), B = cv(W, H), out = cv(W, H), tx = new THREE.CanvasTexture(out); tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; let key = '';
  const grab = (t, render, tier, n, c) => { const f = render(t, n); engine.capTex.image.getContext('2d').clearRect(0, 0, W, H); f.white = 0; f.flash = null; f.zoomBlur = 0; engine.present(f, tier, n); c.getContext('2d').drawImage(engine.r.domElement, 0, 0); };
  return { times, draw(t, s, render, tier, n, anySet) {
    if (key !== tier + n) { grab(times[0], render, tier, n, A); grab(times[1], render, tier, n, B); key = tier + n; }
    const g = out.getContext('2d'), u = (t - s.t0) / (s.t1 - s.t0), z = 1.10 - 0.07 * (1 - Math.pow(1 - u, 3)), y0 = 572, h = 740;
    g.save(); g.filter = 'blur(34px) brightness(.62) saturate(1.15)'; for (const [im, x] of [[A, 0], [B, 540]]) g.drawImage(im, 200, 500, 640, 900, x - 60, -120, 660, 2160); g.restore();
    const cell = (im, x, [sx, sy, sw]) => { g.save(); g.beginPath(); g.rect(x, y0, 540, h); g.clip(); const w = sw / z, hh = w * h / 540; g.drawImage(im, sx + (sw - w) / 2, sy + (sw * h / 540 - hh) / 2, w, hh, x, y0, 540, h); g.restore(); }; cell(A, 0, crops[0]); cell(B, 540, crops[1]);
    g.fillStyle = '#fff'; g.fillRect(0, y0 - 5, W, 6); g.fillRect(0, y0 + h, W, 6); g.fillRect(537, y0, 6, h);
    const ring = E.ring === undefined ? 1 : E.ring; if (ring === 0 || ring === 1) { g.lineWidth = 15; g.strokeStyle = u < 0.35 ? '#ff5a1c' : '#f0321c'; g.beginPath(); g.arc(ring ? 846 : 234, y0 + 360, 215 * (1 + 0.12 * Math.max(0, 1 - u * 4)), -1.2, -1.2 + 6.2832 * Math.min(1, u * 4 + 0.5)); g.stroke(); }
    const r = rng(5); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const x = r() * W, y = ((r() + u * (0.12 + r() * 0.25)) % 1) * H, l = 8 + r() * 26; g.lineWidth = 2 + r() * 3; g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.3, y + l); g.stroke(); } g.globalAlpha = 1;
    const icon = ICONS[E.icon ?? 'heart']; if (icon) { const beat = 1 + 0.12 * Math.exp(-Math.pow((u * 2.1 % 1 - 0.18) * 9, 2)) + 0.5 * Math.max(0, 1 - u * 7); g.save(); g.translate(536, 1350); g.scale(1.85 * beat, 1.85 * beat); icon(g); g.restore(); }
    tx.needsUpdate = true; const k = Math.exp(-u * 5.2), fl = E.flash || [0.16, 0.62, 0.22];
    engine.present({ set: anySet, t, camAt: () => ({ f: 1e6 }), grade: { bloom: 0, vig: 0.2 }, flash: [fl[0], fl[1], fl[2], 0.62 * k], k: 0 }, tier, n, tx);
  } };
}
