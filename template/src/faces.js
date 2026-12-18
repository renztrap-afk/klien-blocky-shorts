// Drawn faces, swapped per beat. Units: head studs, origin = face centre, y down.
import * as THREE from 'three';
export const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const FW = 1000, FH = 620, FU = 555, K = '#0d0b0b', WH = '#fbfaf7';
export const el = (g, x, y, rx, ry, fill, lw = 0, rot = 0, st = K) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = st; g.stroke(); } };
export const ln = (g, pts, lw = 0.02, st = K) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineWidth = lw; g.strokeStyle = st; g.stroke(); };
export const qd = (g, x0, y0, cx, cy, x1, y1, lw = 0.02, st = K) => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.lineWidth = lw; g.strokeStyle = st; g.stroke(); };
export const poly = (g, pts, fill, lw = 0, st = K) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = st; g.stroke(); } };

const FACES = {
  deadpan(g) {
    el(g, -0.235, -0.03, 0.212, 0.146, WH, 0.018, 0.10); el(g, 0.235, 0.0, 0.195, 0.136, WH, 0.018, -0.14);
    el(g, -0.215, -0.03, 0.026, 0.026, K); el(g, 0.215, 0.0, 0.026, 0.026, K);
    ln(g, [-0.42, -0.235, -0.04, -0.125], 0.017); ln(g, [0.40, -0.20, 0.05, -0.145, 0.03, -0.12], 0.017);
    qd(g, -0.10, 0.345, 0.0, 0.315, 0.10, 0.35, 0.018); ln(g, [-0.09, 0.325, 0.09, 0.325], 0.012);
  },
  smirk(g) { el(g, -0.2, -0.03, 0.13, 0.12, WH, 0.018); el(g, 0.2, -0.03, 0.13, 0.12, WH, 0.018); el(g, -0.15, -0.02, 0.03, 0.03, K); el(g, 0.25, -0.02, 0.03, 0.03, K); qd(g, -0.1, 0.3, 0.1, 0.4, 0.24, 0.26, 0.02); },
  scream(g) {
    for (const s of [-1, 1]) {
      el(g, s * 0.30, -0.13, 0.085, 0.13, WH, 0.026, s * 0.15); el(g, s * 0.295, -0.12, 0.036, 0.042, K);
      qd(g, s * 0.22, -0.36, s * 0.31, -0.41, s * 0.41, -0.33, 0.018); qd(g, s * 0.25, 0.06, s * 0.31, 0.085, s * 0.40, 0.03, 0.016);
      ln(g, [s * 0.43, 0.03, s * 0.47, -0.02], 0.014); ln(g, [s * 0.45, 0.06, s * 0.50, 0.01], 0.014);
    }
    const m = [-0.30, 0.13, 0.30, 0.13, 0.43, 0.50, -0.43, 0.50]; poly(g, m, K, 0.03);
    g.save(); g.beginPath(); g.moveTo(m[0], m[1]); for (let i = 2; i < 8; i += 2) g.lineTo(m[i], m[i + 1]); g.closePath(); g.clip();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.roundRect(-0.27 + i * 0.11, 0.125, 0.10, 0.135, 0.03); g.fillStyle = WH; g.fill(); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) poly(g, [s * (0.31 + i * 0.035), 0.16 + i * 0.1, s * (0.36 + i * 0.035), 0.16 + i * 0.1, s * (0.39 + i * 0.035), 0.245 + i * 0.1, s * (0.305 + i * 0.035), 0.245 + i * 0.1], WH);
    el(g, 0.0, 0.46, 0.12, 0.06, '#f08a9a'); g.restore();
    for (const s of [-1, 1]) { ln(g, [s * 0.40, 0.10, s * 0.53, 0.40], 0.014); ln(g, [s * 0.50, 0.44, s * 0.50, 0.55], 0.012); }
  },
  pain(g) {
    for (const s of [-1, 1]) { el(g, s * 0.24, -0.09, 0.085, 0.052, WH, 0.018, -s * 0.16); el(g, s * 0.235, -0.085, 0.028, 0.03, K); qd(g, s * 0.13, -0.24, s * 0.25, -0.22, s * 0.35, -0.12, 0.02); qd(g, s * 0.18, 0.0, s * 0.25, 0.015, s * 0.31, -0.02, 0.013); }
    g.beginPath(); g.moveTo(-0.36, 0.40); g.quadraticCurveTo(-0.22, 0.10, 0, 0.11); g.quadraticCurveTo(0.22, 0.10, 0.36, 0.40); g.quadraticCurveTo(0, 0.30, -0.36, 0.40); g.closePath(); g.fillStyle = K; g.fill(); g.lineWidth = 0.025; g.strokeStyle = K; g.stroke();
    g.save(); g.clip(); for (let i = 0; i < 6; i++) { g.beginPath(); g.roundRect(-0.26 + i * 0.09, 0.10 + Math.abs(i - 2.5) * 0.018, 0.082, 0.075, 0.02); g.fillStyle = WH; g.fill(); } el(g, 0.02, 0.36, 0.14, 0.05, '#c8343f'); g.restore();
  },
  sideeye(g) {
    el(g, -0.16, -0.06, 0.13, 0.125, WH, 0.02); el(g, 0.22, -0.05, 0.15, 0.135, WH, 0.02); el(g, -0.08, -0.05, 0.034, 0.036, K); el(g, 0.31, -0.04, 0.034, 0.036, K); ln(g, [-0.2, 0.33, 0.14, 0.31], 0.018);
    for (const [x, y] of [[-0.40, 0.02], [-0.36, 0.14], [0.44, 0.1]]) qd(g, x, y, x + 0.04, y + 0.06, x, y + 0.07, 0.014);
  },
  laughshut(g) {
    qd(g, -0.36, -0.05, -0.25, -0.27, -0.12, -0.06, 0.022); qd(g, 0.10, -0.07, 0.22, -0.27, 0.36, -0.06, 0.022);
    g.beginPath(); g.moveTo(-0.27, 0.14); g.quadraticCurveTo(0, 0.24, 0.30, 0.09); g.quadraticCurveTo(0.26, 0.38, -0.02, 0.38); g.quadraticCurveTo(-0.22, 0.36, -0.27, 0.14); g.closePath(); g.fillStyle = WH; g.fill(); g.lineWidth = 0.022; g.strokeStyle = K; g.stroke();
    for (const x of [-0.14, 0, 0.14]) ln(g, [x, 0.20, x * 0.95, 0.36], 0.008); qd(g, 0.28, 0.05, 0.34, 0.08, 0.32, 0.14, 0.016);
  },
  laugh(g) {
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 0.215, -0.10); g.rotate(s * 0.06); g.beginPath(); g.moveTo(-0.155, -0.03); g.lineTo(0.155, -0.03); g.quadraticCurveTo(0.15, 0.145, 0, 0.145); g.quadraticCurveTo(-0.15, 0.145, -0.155, -0.03); g.closePath(); g.fillStyle = WH; g.fill(); g.lineWidth = 0.034; g.strokeStyle = K; g.stroke();
      g.save(); g.clip(); el(g, 0.03, 0.0, 0.052, 0.07, K); g.restore(); g.beginPath(); g.moveTo(-0.17, -0.03); g.quadraticCurveTo(0, -0.17, 0.17, -0.04); g.lineWidth = 0.03; g.stroke(); g.restore();
    }
    ln(g, [-0.40, -0.20, -0.44, -0.25], 0.028); ln(g, [0.40, -0.20, 0.44, -0.26], 0.028);
    g.beginPath(); g.moveTo(-0.31, 0.11); g.quadraticCurveTo(0, 0.17, 0.33, 0.09); g.quadraticCurveTo(0.34, 0.50, 0.0, 0.51); g.quadraticCurveTo(-0.30, 0.49, -0.31, 0.11); g.closePath(); g.fillStyle = K; g.fill(); g.lineWidth = 0.034; g.strokeStyle = K; g.stroke();
    g.save(); g.clip(); poly(g, [-0.29, 0.10, 0.31, 0.08, 0.28, 0.215, -0.26, 0.235], WH); el(g, 0, 0.50, 0.24, 0.11, WH); qd(g, -0.18, 0.40, 0.02, 0.31, 0.2, 0.40, 0.014, '#d06a86'); g.restore(); qd(g, 0.33, 0.04, 0.40, 0.07, 0.385, 0.14, 0.026);
  },
  smile(g) {
    for (const s of [-1, 1]) { el(g, s * 0.22, -0.07, 0.072, 0.092, WH, 0.014); el(g, s * 0.22 + 0.028, -0.06, 0.042, 0.06, K); el(g, s * 0.22 + 0.042, -0.085, 0.014, 0.018, WH); qd(g, s * 0.22 - 0.09, -0.24, s * 0.22, -0.29, s * 0.22 + 0.09, -0.23, 0.016); }
    qd(g, -0.17, 0.22, 0.02, 0.36, 0.22, 0.17, 0.022); qd(g, 0.20, 0.14, 0.25, 0.16, 0.24, 0.21, 0.014);
  },
  grin(g) {
    for (const s of [-1, 1]) { el(g, s * 0.21, -0.07, 0.034, 0.055, K); for (const [x, y] of [[0.30, 0.09], [0.36, 0.06], [0.33, 0.14]]) el(g, s * x, y, 0.011, 0.011, '#7a3a22'); }
    g.beginPath(); g.moveTo(-0.2, 0.17); g.quadraticCurveTo(0, 0.23, 0.22, 0.15); g.quadraticCurveTo(0.16, 0.36, 0, 0.36); g.quadraticCurveTo(-0.16, 0.35, -0.2, 0.17); g.closePath(); g.fillStyle = WH; g.fill(); g.lineWidth = 0.02; g.strokeStyle = K; g.stroke();
  },
  beam(g) {
    qd(g, -0.31, -0.03, -0.22, -0.17, -0.12, -0.04, 0.022); qd(g, 0.12, -0.04, 0.22, -0.17, 0.31, -0.03, 0.022);
    g.beginPath(); g.moveTo(-0.23, 0.13); g.quadraticCurveTo(0, 0.2, 0.25, 0.11); g.quadraticCurveTo(0.18, 0.38, 0, 0.38); g.quadraticCurveTo(-0.18, 0.37, -0.23, 0.13); g.closePath(); g.fillStyle = K; g.fill(); g.save(); g.clip(); poly(g, [-0.24, 0.1, 0.26, 0.08, 0.22, 0.2, -0.2, 0.22], WH); el(g, 0, 0.37, 0.12, 0.06, '#e2707f'); g.restore(); g.lineWidth = 0.02; g.strokeStyle = K; g.stroke();
  },
  grit(g) {
    el(g, -0.22, -0.07, 0.15, 0.13, WH, 0.018, 0.12); el(g, 0.22, -0.07, 0.15, 0.13, WH, 0.018, -0.12); el(g, -0.13, -0.05, 0.034, 0.038, K); el(g, 0.31, -0.05, 0.034, 0.038, K); ln(g, [-0.36, -0.27, -0.08, -0.2], 0.022); ln(g, [0.36, -0.27, 0.08, -0.2], 0.022);
    g.beginPath(); g.roundRect(-0.24, 0.16, 0.48, 0.17, 0.05); g.fillStyle = WH; g.fill(); g.lineWidth = 0.02; g.strokeStyle = K; g.stroke(); ln(g, [-0.24, 0.245, 0.24, 0.245], 0.012); for (const x of [-0.14, -0.05, 0.05, 0.14]) ln(g, [x, 0.165, x, 0.325], 0.01);
  },
  wide(g) { for (const s of [-1, 1]) { el(g, s * 0.21, -0.08, 0.155, 0.155, WH, 0.024); el(g, s * 0.21 + 0.015, -0.08, 0.042, 0.042, K); } ln(g, [-0.08, 0.28, 0.09, 0.28], 0.02); },
  sweat(g) {
    for (const s of [-1, 1]) { el(g, s * 0.185 + 0.06, -0.12, 0.15, 0.14, WH, 0.018); el(g, s * 0.185 + 0.15, -0.11, 0.034, 0.036, K); } ln(g, [-0.02, 0.27, 0.3, 0.25], 0.018);
    for (const [x, y] of [[-0.22, 0.05], [-0.15, 0.10], [-0.23, 0.15]]) { g.beginPath(); g.arc(x, y, 0.035, 0.2, 3.6); g.lineWidth = 0.014; g.strokeStyle = K; g.stroke(); }
  },
  cry(g) {
    for (const s of [-1, 1]) { el(g, s * 0.22, -0.10, 0.06, 0.05, WH, 0.018); el(g, s * 0.22, -0.095, 0.022, 0.022, K); qd(g, s * 0.1, -0.24, s * 0.22, -0.24, s * 0.33, -0.15, 0.02); }
    g.beginPath(); g.moveTo(-0.27, 0.42); g.quadraticCurveTo(-0.24, 0.07, 0, 0.07); g.quadraticCurveTo(0.24, 0.07, 0.27, 0.42); g.quadraticCurveTo(0, 0.33, -0.27, 0.42); g.closePath(); g.fillStyle = K; g.fill(); g.save(); g.clip(); poly(g, [-0.2, 0.07, 0.2, 0.07, 0.17, 0.165, -0.17, 0.165], WH); for (const x of [-0.08, 0, 0.08]) ln(g, [x, 0.06, x, 0.165], 0.009); el(g, 0, 0.38, 0.13, 0.06, '#c8343f'); g.restore(); g.lineWidth = 0.024; g.strokeStyle = K; g.stroke();
  },
  neutral(g) { for (const s of [-1, 1]) { el(g, s * 0.21, -0.07, 0.085, 0.10, WH, 0.016); el(g, s * 0.21 + 0.01, -0.06, 0.036, 0.044, K); qd(g, s * 0.21 - 0.09, -0.22, s * 0.21, -0.25, s * 0.21 + 0.09, -0.22, 0.016); } ln(g, [-0.10, 0.27, 0.10, 0.27], 0.02); },
  sad(g) { for (const s of [-1, 1]) { el(g, s * 0.21, -0.05, 0.085, 0.085, WH, 0.016); el(g, s * 0.21, -0.02, 0.036, 0.04, K); ln(g, [s * 0.10, -0.25, s * 0.33, -0.17], 0.02); } qd(g, -0.15, 0.33, 0, 0.23, 0.15, 0.33, 0.022); },
  worried(g) { for (const s of [-1, 1]) { el(g, s * 0.21, -0.07, 0.11, 0.12, WH, 0.018); el(g, s * 0.21, -0.05, 0.034, 0.038, K); ln(g, [s * 0.09, -0.27, s * 0.33, -0.21], 0.02); } qd(g, -0.13, 0.31, -0.02, 0.25, 0.12, 0.30, 0.02); for (const [x, y] of [[0.40, -0.04], [0.43, 0.09]]) qd(g, x, y, x + 0.04, y + 0.06, x, y + 0.07, 0.014); },
  angry(g) { for (const s of [-1, 1]) { el(g, s * 0.2, -0.05, 0.12, 0.085, WH, 0.018); el(g, s * 0.17, -0.04, 0.036, 0.036, K); poly(g, [s * 0.36, -0.27, s * 0.05, -0.11, s * 0.06, -0.05, s * 0.36, -0.19], K); } qd(g, -0.16, 0.30, 0, 0.22, 0.16, 0.30, 0.026); },
};
export const FACE_NAMES = Object.keys(FACES);
// extras drawn over every face of one person: { moustache: '#cfcfcf', glasses: true, brows: '#444' }
function extras(g, x) {
  if (x.glasses) { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.215, -0.07, 0.185, 0.175, 0, 0, 7); g.lineWidth = 0.03; g.strokeStyle = '#1a1a1c'; g.stroke(); } ln(g, [-0.04, -0.09, 0.04, -0.09], 0.028, '#1a1a1c'); for (const s of [-1, 1]) ln(g, [s * 0.40, -0.09, s * 0.52, -0.12], 0.026, '#1a1a1c'); }
  if (x.moustache) { g.beginPath(); g.moveTo(0, 0.085); g.bezierCurveTo(0.12, 0.03, 0.26, 0.07, 0.31, 0.19); g.bezierCurveTo(0.20, 0.15, 0.10, 0.165, 0, 0.15); g.bezierCurveTo(-0.10, 0.165, -0.20, 0.15, -0.31, 0.19); g.bezierCurveTo(-0.26, 0.07, -0.12, 0.03, 0, 0.085); g.closePath(); g.fillStyle = x.moustache; g.fill(); g.lineWidth = 0.014; g.strokeStyle = K; g.stroke(); }
}
export function makeFaces(names, x = {}) {
  const o = {};
  for (const n of names) { if (!FACES[n]) throw new Error(`no face named "${n}". Faces: ${FACE_NAMES.join(', ')}`); const c = cv(FW, FH), g = c.getContext('2d'); g.translate(FW / 2, FH / 2); g.scale(FU, FU); g.lineCap = g.lineJoin = 'round'; FACES[n](g); extras(g, x); const t = tex(c); t.premultiplyAlpha = true; o[n] = t; }
  return o;
}
