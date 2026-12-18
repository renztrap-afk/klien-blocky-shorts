// People from a list of plain descriptions (film/people.js): painted clothes, drawn faces, hair made in code.
// Everything here is drawn at load time on canvases, so there are no outfit files to ship or license.
import * as THREE from 'three';
import { Person } from './rig.js';
import { rng, cv, tex, el, ln, poly, makeFaces } from './faces.js';
import { makeHair, loadHair, beanie } from './hair.js';

// clothes are painted unwrapped around the body: x = 0 and W are the back centre, x = W/2 the front centre.
// torso canvas: y = 0 is the shoulders, y = H the hem.   limb canvas: y = 0 is the shoulder or hip, y = H the wrist or ankle.
const TW = 2048, TH = 700, U = TW / 5.86, LW = 1280, LH = 640;        // U = pixels per stud around the torso
const torso = f => { const c = cv(TW, TH), g = c.getContext('2d'); f(g, TW, TH, TW / 2); return tex(c); };
const limbC = f => { const c = cv(LW, LH), g = c.getContext('2d'); f(g, LW, LH, LW / 2); return tex(c); };
export const SKIN = '#b4613f', PALE = '#e9c7a0', TAN = '#d19a6b', DEEP = '#6e3d24';
const INK = '#17120f';
// a colour made darker (k < 0) or lighter (k > 0)
export const tone = (hex, k) => { const c = new THREE.Color(hex), t = k < 0 ? 0 : 1, a = Math.abs(k); return '#' + new THREE.Color(c.r + (t - c.r) * a, c.g + (t - c.g) * a, c.b + (t - c.b) * a).getHexString(); };

function folds(g, w, h, n, seed, dark, light, L = 120) {
  const r = rng(seed); g.lineCap = 'round'; g.filter = 'blur(3px)';
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = (r() - 0.5) * 1.6 + Math.PI / 2, l = L * (0.4 + r()), b = (r() - 0.5) * l * 0.5;
    for (const [c, o] of [[dark, 0], [light, 6]]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + b + o, y + Math.sin(a) * l / 2, x + Math.cos(a) * l + o, y + Math.sin(a) * l); g.lineWidth = 5 + r() * 7; g.strokeStyle = c; g.stroke(); }
  }
  g.filter = 'none';
}
function ink(g, w, h, n, seed, col) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 60; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.5, y + (r() - 0.5) * 26, x + l, y + (r() - 0.5) * 30); g.lineWidth = 2 + r() * 2.5; g.strokeStyle = col; g.stroke(); } }
function steps(g, w, h, n, seed, col = 'rgba(38,42,48,0.62)', px = 13) { // the stair-stepped marks of a low-resolution template
  const r = rng(seed); g.fillStyle = col;
  for (let i = 0; i < n; i++) { let x = Math.round(r() * w / px) * px, y = Math.round((0.05 + 0.8 * r()) * h / px) * px; const k = 3 + Math.floor(r() * 5), d = r() < 0.5 ? 1 : -1; for (let j = 0; j < k; j++) { const l = 1 + Math.floor(r() * 3); g.fillRect(x, y, l * px, px); x += l * px; if (r() < 0.7) y += d * px; } }
}
function scoop(g, cx, half, depth, skin, lw = 7, flat = 0.55) { g.beginPath(); g.moveTo(cx - half, -20); g.bezierCurveTo(cx - half * 1.02, depth * flat, cx - half * 0.72, depth, cx, depth); g.bezierCurveTo(cx + half * 0.72, depth, cx + half * 1.02, depth * flat, cx + half, -20); g.closePath(); g.fillStyle = skin; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
function plaidFill(g, w, h, s = 1, main = '#a01222') {
  const mc = new THREE.Color(main), rgba = `rgba(${Math.round(mc.r * 255)},${Math.round(mc.g * 255)},${Math.round(mc.b * 255)},.82)`;
  g.fillStyle = '#d9d5cf'; g.fillRect(0, 0, w, h); const T = 340 * s, P = [[0, 74, rgba], [92, 40, 'rgba(48,46,50,.78)'], [150, 66, 'rgba(245,243,238,.9)'], [232, 56, 'rgba(120,118,112,.62)'], [300, 16, 'rgba(20,18,20,.85)']];
  for (let x = -T; x < w + T; x += T) for (const [o, l, c] of P) { g.fillStyle = c; g.fillRect(x + o * s, 0, l * s, h); }
  g.globalAlpha = 0.62; for (let y = -T; y < h + T; y += T) for (const [o, l, c] of P) { g.fillStyle = c; g.fillRect(0, y + o * s + 40, w, l * s); } g.globalAlpha = 1;
}
function mottled(g, w, h, seed) { const r = rng(seed); g.filter = 'blur(6px)'; for (let i = 0; i < 180; i++) el(g, r() * w, r() * h, 12 + r() * 50, 8 + r() * 28, r() < 0.5 ? 'rgba(220,238,250,.28)' : 'rgba(70,120,165,.22)'); g.filter = 'none'; }

// a sleeve: the arm in skin, covered by cloth down to `len` of its length (0.42 short, 0.72 three-quarter, 1 long)
const sleeve = (skin, len, paint, edge) => limbC((g, w, h) => { g.fillStyle = skin; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h * len); g.clip(); paint(g, w, h); g.restore(); if (edge) edge(g, w, h * len); });
const plain = (g, w, h, c, seed, n = 40, L = 130) => { g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, n, seed, 'rgba(0,0,0,0.26)', 'rgba(255,255,255,0.20)', L); };
const necks = (g, w, m, skin, half, depth, band) => { if (band) { scoop(g, m, U * (half + 0.10), U * (depth + 0.09), band, 6); for (const b of [0, w]) scoop(g, b, U * (half + 0.16), U * 0.16, band, 6, 0.7); } scoop(g, m, U * half, U * depth, skin, 5); for (const b of [0, w]) scoop(g, b, U * (half + 0.06), U * 0.07, skin, 4, 0.7); };

// Tops. Each returns { torso, arm } textures. o = { color, ... }, skin = the person's skin colour.
export const TOPS = {
  tee(skin, o = {}) {                                 // plain T-shirt; o.stripe = a chest stripe colour
    const c = o.color || '#2f7fd0', sd = o.seed || 3;
    return { torso: torso((g, w, h, m) => { plain(g, w, h, c, sd, 44, 150); if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(0, h * 0.34, w, h * 0.13); g.fillStyle = tone(o.stripe, 0.5); g.fillRect(0, h * 0.50, w, h * 0.035); } ln(g, [0, h - 34, w, h - 34], 4, 'rgba(0,0,0,.35)'); necks(g, w, m, skin, 0.34, 0.27, tone(c, -0.28)); }),
      arm: sleeve(skin, 0.42, (g, w, h) => plain(g, w, h * 0.42, c, sd + 7, 14, 80), (g, w, y) => { ln(g, [0, y - 22, w, y - 22], 4, 'rgba(0,0,0,.35)'); ln(g, [0, y, w, y], 7, INK); }) };
  },
  shirt(skin, o = {}) {                               // button-up with a collar and a chest pocket; o.sleeves = 'long' | 'short'
    const c = o.color || '#e9e4d8', sd = o.seed || 13, long = o.sleeves !== 'short', d = tone(c, -0.45);
    return { torso: torso((g, w, h, m) => { plain(g, w, h, c, sd, 40, 140); ln(g, [m - 15, 0, m - 15, h], 4, d); ln(g, [m + 15, 0, m + 15, h], 4, d); for (let y = U * 0.62; y < h - 20; y += U * 0.42) el(g, m, y, 9, 9, tone(c, 0.6), 3, 0, d);
        poly(g, [m - U * 0.80, U * 0.66, m - U * 0.38, U * 0.66, m - U * 0.38, U * 1.02, m - U * 0.59, U * 1.10, m - U * 0.80, U * 1.02], null, 4, d);
        for (const s of [-1, 1]) poly(g, [m + s * 8, 0, m + s * U * 0.60, 0, m + s * U * 0.50, U * 0.40, m + s * U * 0.14, U * 0.48], tone(c, 0.35), 6); necks(g, w, m, skin, 0.28, 0.24); for (const b of [0, w]) scoop(g, b, U * 0.60, U * 0.24, tone(c, 0.35), 6, 0.7), scoop(g, b, U * 0.44, U * 0.09, skin, 4, 0.7); }),
      arm: sleeve(skin, long ? 1 : 0.46, (g, w, h) => plain(g, w, h, c, sd + 7, 26, 100), (g, w, y) => { if (long) { g.fillStyle = tone(c, 0.25); g.fillRect(0, y - 70, w, 70); ln(g, [0, y - 70, w, y - 70], 5, d); el(g, w * 0.5, y - 36, 9, 9, tone(c, 0.6), 3, 0, d); } else ln(g, [0, y, w, y], 7, INK); }) };
  },
  hoodie(skin, o = {}) {                              // hood, drawstrings and a front pocket
    const c = o.color || '#6b7785', sd = o.seed || 17, d = tone(c, -0.4);
    return { torso: torso((g, w, h, m) => { plain(g, w, h, c, sd, 50, 170); poly(g, [m - U * 0.58, h * 0.60, m + U * 0.58, h * 0.60, m + U * 0.80, h * 0.86, m - U * 0.80, h * 0.86], tone(c, -0.06), 6, d);
        g.fillStyle = tone(c, -0.12); g.fillRect(0, h - 74, w, 74); for (let x = 0; x < w; x += 14) ln(g, [x, h - 72, x, h], 5, 'rgba(0,0,0,.30)'); ln(g, [0, h - 76, w, h - 76], 6, d);
        for (const b of [0, w]) scoop(g, b, U * 0.98, U * 0.84, tone(c, -0.10), 7, 0.75); scoop(g, m, U * 0.60, U * 0.54, tone(c, -0.22), 7); scoop(g, m, U * 0.36, U * 0.30, skin, 5);
        for (const s of [-1, 1]) { ln(g, [m + s * U * 0.26, U * 0.42, m + s * U * 0.22, U * 1.16], 9, tone(c, 0.55)); el(g, m + s * U * 0.22, U * 1.20, 8, 16, tone(c, 0.7), 3); } }),
      arm: sleeve(skin, 1, (g, w, h) => plain(g, w, h, c, sd + 7, 34, 110), (g, w, y) => { g.fillStyle = tone(c, -0.12); g.fillRect(0, y - 66, w, 66); for (let x = 0; x < w; x += 14) ln(g, [x, y - 64, x, y], 5, 'rgba(0,0,0,.30)'); ln(g, [0, y - 68, w, y - 68], 6, d); }) };
  },
  coat(skin, o = {}) {                                // a doctor's coat (or a suit jacket in another colour) over a shirt and tie
    const c = o.color || '#f2f1ed', sd = o.seed || 19, d = tone(c, -0.55), sh = o.shirt || '#9fc3e0', tie = o.tie ?? '#b3202a';
    return { torso: torso((g, w, h, m) => { g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 44, sd, 'rgba(70,74,90,0.24)', 'rgba(255,255,255,0.55)', 170);
        poly(g, [m - U * 0.46, 0, m, h * 0.60, m + U * 0.46, 0], sh, 0); if (tie) { poly(g, [m - 26, U * 0.30, m + 26, U * 0.30, m + 38, h * 0.50, m, h * 0.58, m - 38, h * 0.50], tie, 5); poly(g, [m - 30, U * 0.20, m + 30, U * 0.20, m + 22, U * 0.36, m - 22, U * 0.36], tone(tie, -0.2), 5); }
        for (const s of [-1, 1]) { poly(g, [m + s * U * 0.46, 0, m + s * U * 0.86, 0, m + s * U * 0.62, U * 0.74, m + s * 6, h * 0.60], tone(c, 0.3), 6, d); poly(g, [m + s * U * 0.44, h * 0.70, m + s * U * 0.92, h * 0.70, m + s * U * 0.92, h * 0.94, m + s * U * 0.44, h * 0.94], null, 5, d); }
        ln(g, [m, h * 0.60, m, h], 6, d); for (const y of [0.68, 0.80, 0.92]) el(g, m + 26, h * y, 11, 11, tone(c, -0.2), 3, 0, d);
        poly(g, [m + U * 0.50, U * 0.84, m + U * 0.86, U * 0.84, m + U * 0.86, U * 1.16, m + U * 0.50, U * 1.16], null, 5, d); if (o.pens !== false) for (const [x, k] of [[0.60, '#1c4fa0'], [0.68, '#b3202a'], [0.76, '#1a1a1c']]) ln(g, [m + U * x, U * 0.70, m + U * x, U * 0.90], 10, k);
        necks(g, w, m, skin, 0.26, 0.19); for (const b of [0, w]) { scoop(g, b, U * 0.62, U * 0.30, tone(c, 0.3), 6, 0.7); scoop(g, b, U * 0.42, U * 0.10, skin, 4, 0.7); } }),
      arm: sleeve(skin, 1, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 30, sd + 7, 'rgba(70,74,90,0.26)', 'rgba(255,255,255,0.55)', 110); }, (g, w, y) => { ln(g, [0, y - 40, w, y - 40], 5, d); el(g, w * 0.5, y - 20, 8, 8, tone(c, -0.2), 3, 0, d); }) };
  },
  tank(skin, o = {}) {                                // a ribbed vest top, bare arms
    const c = o.color || '#f1efec';
    return { torso: torso((g, w, h, m) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 46, 3, 'rgba(96,92,100,0.24)', 'rgba(255,255,255,0.6)', 170); g.fillStyle = 'rgba(110,106,112,.10)'; for (let x = 0; x < w; x += 9) g.fillRect(x, 0, 3, h);
        scoop(g, m, U * 0.60, U * 0.74, skin); for (const b of [0, w]) scoop(g, b, U * 0.50, U * 0.34, skin);
        for (const q of [0.25, 0.75]) { const x = w * q; g.beginPath(); g.moveTo(x - U * 0.60, -20); g.bezierCurveTo(x - U * 0.52, U * 0.5, x - U * 0.36, U * 1.18, x, U * 1.2); g.bezierCurveTo(x + U * 0.36, U * 1.18, x + U * 0.52, U * 0.5, x + U * 0.60, -20); g.closePath(); g.fillStyle = skin; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); } }),
      arm: limbC((g, w, h) => { g.fillStyle = skin; g.fillRect(0, 0, w, h); }) };
  },
  vest(skin, o = {}) {                                // a varsity vest: bare shoulders, a white upper sleeve and a wristband
    const c = o.color || '#a5121b', trim = o.trim || '#1f7a55';
    return { torso: torso((g, w, h, m) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 40, 11, 'rgba(0,0,0,0.38)', 'rgba(255,255,255,0.18)', 140); ink(g, w, h, 12, 5, 'rgba(0,0,0,.40)');
        g.beginPath(); g.moveTo(m - U * 0.52, 0); g.lineTo(m - U * 0.36, h); g.lineTo(m + U * 0.36, h); g.lineTo(m + U * 0.52, 0); g.closePath(); g.fillStyle = o.panel || '#3c4742'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#150a0a'; g.stroke();
        ln(g, [m - U * 0.30, 30, m - U * 0.22, h], 14, trim); ln(g, [m + U * 0.30, 30, m + U * 0.22, h], 14, trim); el(g, m - U * 0.46, h * 0.42, 14, 14, '#e8e4df', 4);
        ln(g, [5, 0, 5, h], 9, '#14090a'); ln(g, [w - 5, 0, w - 5, h], 9, '#14090a'); ln(g, [0, h - 26, w, h - 26], 8, '#14090a'); ln(g, [0, h - 8, w, h - 8], 14, '#e9e5e0');
        for (const x of [0.25, 0.75]) ln(g, [w * x - U * 0.42, 0, w * x - U * 0.40, U * 1.0, w * x, U * 1.18, w * x + U * 0.40, U * 1.0, w * x + U * 0.42, 0], 10, '#14090a');
        scoop(g, m, U * 0.56, U * 0.50, '#efebe6', 8); scoop(g, m, U * 0.40, U * 0.34, skin, 6); for (const b of [0, w]) { scoop(g, b, U * 0.62, U * 0.26, '#efebe6', 8, 0.7); scoop(g, b, U * 0.42, U * 0.12, skin, 5, 0.7); } }),
      arm: limbC((g, w, h) => {
        g.fillStyle = skin; g.fillRect(0, 0, w, h); g.fillStyle = '#f0ede9'; g.fillRect(0, 0, w, h * 0.50); folds(g, w, h * 0.46, 26, 21, 'rgba(110,110,125,0.35)', 'rgba(255,255,255,0.7)', 90); ink(g, w, h * 0.42, 14, 8, 'rgba(60,62,74,.55)');
        g.fillStyle = INK; g.fillRect(0, h * 0.43, w, 9); g.fillRect(0, h * 0.475, w, 9); g.fillRect(0, h * 0.50, w, 6);
        g.fillStyle = '#efece8'; g.fillRect(0, h * 0.70, w, h * 0.23); g.fillStyle = '#2d2e30'; g.fillRect(0, h * 0.735, w, h * 0.16); g.fillStyle = INK; g.fillRect(0, h * 0.695, w, 6); g.fillRect(0, h * 0.93, w, 6); }) };
  },
  plaid(skin, o = {}) {                               // a checked shirt, short sleeves; o.color = the main stripe
    const c = o.color || '#a01222';
    return { torso: torso((g, w, h, m) => {
        plaidFill(g, w, h, 1, c); folds(g, w, h, 30, 41, 'rgba(10,8,10,0.26)', 'rgba(255,255,255,0.18)', 140); ln(g, [m, 0, m, h], 6, '#1a1414');
        for (const s of [-1, 1]) { poly(g, [m + s * 8, 0, m + s * U * 0.60, 0, m + s * U * 0.48, U * 0.40, m + s * U * 0.14, U * 0.46], '#e9e5e0', 6); poly(g, [m + s * U * 0.34, U * 0.62, m + s * U * 0.80, U * 0.62, m + s * U * 0.78, U * 0.96, m + s * U * 0.57, U * 1.06, m + s * U * 0.36, U * 0.96], null, 5); }
        scoop(g, m, U * 0.30, U * 0.30, skin, 6); for (const b of [0, w]) scoop(g, b, U * 0.46, U * 0.10, skin, 5, 0.7); }),
      arm: limbC((g, w, h) => {
        g.fillStyle = skin; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h * 0.50); g.clip(); plaidFill(g, w, h, 0.9, c); folds(g, w, h * 0.5, 16, 43, 'rgba(10,8,10,0.28)', 'rgba(255,255,255,0.18)', 90); g.restore();
        g.fillStyle = '#e6e2dc'; g.fillRect(0, h * 0.455, w, h * 0.05); g.fillStyle = '#141010'; g.fillRect(0, h * 0.50, w, 6); g.fillRect(0, h * 0.452, w, 4); }) };
  },
  denim(skin, o = {}) {                               // an open denim jacket over a white tee, three-quarter sleeves
    const c = o.color || '#8fb7d8', N = tone(c, -0.45);
    return { torso: torso((g, w, h, m) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); mottled(g, w, h, 51); folds(g, w, h, 46, 52, 'rgba(40,80,120,0.34)', 'rgba(240,250,255,0.42)', 120);
        g.beginPath(); g.moveTo(m - U * 0.50, 0); g.lineTo(m - U * 0.40, h); g.lineTo(m + U * 0.40, h); g.lineTo(m + U * 0.50, 0); g.closePath(); g.fillStyle = o.inner || '#f1efec'; g.fill(); g.lineWidth = 6; g.strokeStyle = N; g.stroke();
        for (const s of [-1, 1]) { poly(g, [m + s * U * 0.50, 0, m + s * U * 0.94, 0, m + s * U * 0.84, U * 0.5, m + s * U * 0.47, U * 0.62], tone(c, 0.2), 5, N); poly(g, [m + s * U * 0.56, U * 0.8, m + s * U * 0.92, U * 0.8, m + s * U * 0.92, U * 1.12, m + s * U * 0.74, U * 1.2, m + s * U * 0.56, U * 1.12], null, 4, N); }
        ln(g, [0, U * 0.5, U * 0.95, U * 0.5], 4, N); ln(g, [w, U * 0.5, w - U * 0.95, U * 0.5], 4, N); ln(g, [0, h - 60, m - U * 0.42, h - 60], 5, N); ln(g, [w, h - 60, m + U * 0.42, h - 60], 5, N);
        scoop(g, m, U * 0.34, U * 0.24, skin, 4); for (const b of [0, w]) scoop(g, b, U * 0.42, U * 0.08, skin, 4, 0.7); }),
      arm: limbC((g, w, h) => { g.fillStyle = skin; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h * 0.72); g.clip(); g.fillStyle = c; g.fillRect(0, 0, w, h); mottled(g, w, h, 61); folds(g, w, h, 40, 62, 'rgba(40,80,120,0.36)', 'rgba(240,250,255,0.42)', 100); g.restore(); ln(g, [0, h * 0.72, w, h * 0.72], 7, N); ln(g, [0, h * 0.62, w, h * 0.62], 4, N); }) };
  },
  jacket(skin, o = {}) {                              // a dark quilted jacket
    const c = o.color || '#1d2327';
    return { torso: torso((g, w, h, m) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 46, 71, 'rgba(0,0,0,0.5)', 'rgba(130,150,165,0.16)', 130);
        for (const b of [0, w, m]) for (let i = 0; i < 4; i++) { const q = U * (0.46 + i * 0.16), d = U * (0.30 + i * 0.19); g.beginPath(); g.moveTo(b - q, 6); g.bezierCurveTo(b - q * 0.8, d, b - q * 0.3, d * 1.18, b, d * 1.18); g.bezierCurveTo(b + q * 0.3, d * 1.18, b + q * 0.8, d, b + q, 6); g.lineWidth = 9; g.strokeStyle = 'rgba(3,5,7,.8)'; g.stroke(); }
        ln(g, [0, h * 0.66, w, h * 0.68], 5, 'rgba(90,105,118,.4)'); ln(g, [0, h * 0.8, w, h * 0.8], 5, 'rgba(0,0,0,.6)'); for (let x = 0; x < w; x += 15) ln(g, [x, h - 62, x, h], 6, 'rgba(0,0,0,.55)'); ln(g, [0, h - 66, w, h - 66], 6, 'rgba(0,0,0,.8)');
        for (const b of [0, w]) scoop(g, b, U * 0.4, U * 0.08, skin, 4); scoop(g, m, U * 0.4, U * 0.2, skin, 4); }),
      arm: limbC((g, w, h) => { g.fillStyle = skin; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h * 0.60); g.clip(); g.fillStyle = tone(c, -0.3); g.fillRect(0, 0, w, h); folds(g, w, h * 0.6, 22, 81, 'rgba(0,0,0,.6)', 'rgba(120,135,150,.15)', 90); g.restore(); ln(g, [0, h * 0.6, w, h * 0.6], 6, '#050607'); }) };
  },
  gown(skin, o = {}) {                                // a hospital gown: pale, small dots, short loose sleeves
    const c = o.color || '#cfe3ea', d = tone(c, -0.35);
    const dots = (g, w, h) => { const r = rng(5); g.fillStyle = tone(c, -0.22); for (let y = 30; y < h; y += 58) for (let x = (y / 58 % 2) * 29; x < w; x += 58) el(g, x + r() * 4, y + r() * 4, 6, 6, tone(c, -0.22)); };
    return { torso: torso((g, w, h, m) => { g.fillStyle = c; g.fillRect(0, 0, w, h); dots(g, w, h); folds(g, w, h, 40, 23, 'rgba(60,90,110,0.22)', 'rgba(255,255,255,0.40)', 170); ln(g, [0, h - 24, w, h - 24], 5, d); necks(g, w, m, skin, 0.36, 0.22, tone(c, -0.14)); for (const b of [0, w]) ln(g, [b, 0, b, h], 8, d); }),
      arm: sleeve(skin, 0.50, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); dots(g, w, h); folds(g, w, h * 0.5, 14, 29, 'rgba(60,90,110,0.24)', 'rgba(255,255,255,0.40)', 80); }, (g, w, y) => { ln(g, [0, y - 20, w, y - 20], 4, d); ln(g, [0, y, w, y], 7, INK); }) };
  },
};

// Trousers. Each returns one leg texture; o.seed makes the two legs differ.
export const PANTS = {
  jeans: (o = {}) => limbC((g, w, h, m) => {
    const seed = o.seed || 5;
    g.fillStyle = o.color || '#5d7796'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0);
    for (const [p, c] of [[0, 'rgba(150,172,200,.45)'], [0.12, 'rgba(40,56,84,.25)'], [0.3, 'rgba(34,48,74,.40)'], [0.5, 'rgba(160,180,206,.50)'], [0.7, 'rgba(34,48,74,.40)'], [0.88, 'rgba(40,56,84,.25)'], [1, 'rgba(150,172,200,.45)']]) gr.addColorStop(p, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, h); folds(g, w, h, 46, seed, 'rgba(24,36,60,0.30)', 'rgba(190,206,228,0.26)', 130);
    const r = rng(seed); g.globalAlpha = 0.13; for (let i = 0; i < 15000; i++) { g.fillStyle = r() < 0.5 ? '#fff' : '#101830'; g.fillRect(r() * w, r() * h, 2, 4); } g.globalAlpha = 0.10; g.strokeStyle = '#0f1a33'; g.lineWidth = 1.4; for (let x = -h; x < w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); } g.globalAlpha = 1;
    for (const x of [w * 0.25, w * 0.75]) { ln(g, [x - 5, 0, x - 5, h], 2.5, 'rgba(22,32,54,.75)'); ln(g, [x + 5, 0, x + 5, h], 2, 'rgba(22,32,54,.5)'); }
    g.strokeStyle = 'rgba(20,30,52,.85)'; g.lineWidth = 4; g.beginPath(); g.moveTo(m - 190, 40); g.quadraticCurveTo(m - 150, 150, m + 10, 160); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(m - 178, 40); g.quadraticCurveTo(m - 140, 138, m + 10, 147); g.stroke();
    for (const b of [0, w]) { g.beginPath(); g.moveTo(b - 120, 90); g.lineTo(b + 120, 90); g.lineTo(b + 112, 225); g.lineTo(b, 262); g.lineTo(b - 112, 225); g.closePath(); g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(b - 120, 120); g.quadraticCurveTo(b, 150, b + 120, 120); g.lineWidth = 2; g.stroke(); }
    ink(g, w, h, 22, seed + 5, 'rgba(15,20,30,0.75)'); steps(g, w, h, 15, seed + 9); g.fillStyle = 'rgba(214,220,228,.8)'; for (let x = 0; x < w; x += 6) g.fillRect(x, h - 5 - 6 * r(), 3, 14);
  }),
  // plain trousers: o = { color, seed, denim: true (speckle), rips: true, cuff: a colour for a turned-up cuff, crease: true }
  plain: (o = {}) => limbC((g, w, h, m) => {
    const c = o.color || '#232325', dark = new THREE.Color(c).getHSL({}).l < 0.3;
    g.fillStyle = c; g.fillRect(0, 0, w, h); folds(g, w, h, 40, o.seed || 31, dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.26)', dark ? 'rgba(150,150,160,0.16)' : 'rgba(255,255,255,0.24)', 130); const r = rng(o.seed || 4);
    if (o.denim) { g.globalAlpha = 0.28; for (let i = 0; i < 16000; i++) { g.fillStyle = r() < 0.5 ? '#8a8a90' : '#000'; g.fillRect(r() * w, r() * h, 2, 3 + r() * 5); } g.globalAlpha = 1; }
    if (o.crease) ln(g, [m, 30, m, h], 4, 'rgba(0,0,0,.30)');
    if (o.rips) for (let i = 0; i < 2; i++) { const x = m + (r() - 0.5) * 260, y = h * (0.35 + r() * 0.4); el(g, x, y, 46 + r() * 40, 12 + r() * 12, o.skin || SKIN, 0, (r() - 0.5) * 0.4); ln(g, [x - 60, y - 6, x + 60, y + 3], 3, '#0b0b0c'); }
    if (o.cuff) { g.fillStyle = o.cuff; g.fillRect(0, h - 46, w, 46); ln(g, [0, h - 50, w, h - 50], 8, '#0c1010'); }
  }),
};
const SHOES = { black: '#262524', white: '#efece8', orange: '#a3551a', teal: '#34dcc4', jet: '#0e0f10', brown: '#5a3a24' };
function shoeTex(kind) {                              // a named pair (black = worn trainers, orange = with toe cap and laces) or any colour
  const c = cv(1024, 256), g = c.getContext('2d'), m = 512, r = rng(3); g.fillStyle = SHOES[kind] || kind; g.fillRect(0, 0, 1024, 256);
  if (kind === 'black') { for (let i = 0; i < 64; i++) { g.fillStyle = ['#8f8a84', '#c9c4bd', '#55504c', '#141313', '#141313'][Math.floor(r() * 5)]; g.fillRect(Math.round(r() * 64) * 16, Math.round(r() * 13) * 16, 16 * (2 + Math.floor(r() * 5)), 16); } g.fillStyle = '#d4cfc8'; for (const y of [40, 88, 136]) g.fillRect(m - 64, y, 128, 18); }
  else if (kind === 'orange') { folds(g, 1024, 256, 16, 8, 'rgba(60,20,0,.4)', 'rgba(255,190,110,.35)', 60); el(g, m, 290, 175, 170, '#f1eee9'); for (let i = 0; i < 4; i++) ln(g, [m - 70, 22 + i * 24, m + 70, 34 + i * 24], 10, '#f1eee9'); ln(g, [0, 236, 1024, 236], 26, '#f1eee9'); }
  else if (kind === 'white') { folds(g, 1024, 256, 18, 9, 'rgba(110,110,122,.35)', 'rgba(255,255,255,.7)', 70); ink(g, 1024, 256, 12, 4, 'rgba(70,70,80,.6)'); }
  else { folds(g, 1024, 256, 14, 10, 'rgba(0,0,0,.40)', 'rgba(255,255,255,.24)', 70); for (let i = 0; i < 4; i++) ln(g, [m - 60, 30 + i * 26, m + 60, 40 + i * 26], 8, 'rgba(255,255,255,.55)'); }
  return tex(c);
}
function soleTex() { const c = cv(256, 256), g = c.getContext('2d'), r = rng(8); g.fillStyle = '#d9d6d1'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 10) for (let x = 0; x < 256; x += 10) { g.fillStyle = r() < 0.5 ? '#9b968f' : '#f4f2ee'; g.fillRect(x + r() * 4, y + r() * 4, 5 + r() * 3, 4 + r() * 3); } const t = tex(c, { repeat: true }); t.repeat.set(4, 1); return t; }
function wrinkleBump() {
  const c = cv(1024, 1024), g = c.getContext('2d'), r = rng(77); g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024); g.lineCap = 'round'; g.save(); g.scale(2, 2);
  for (let i = 0; i < 90; i++) { g.filter = `blur(${3 + Math.round(r() * 5)}px)`; const x = r() * 512, y = r() * 512, a = (r() - 0.5) * 2 + 1.57, l = 40 + r() * 120; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 60, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineWidth = 6 + r() * 14; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.28)'; g.stroke(); }
  g.restore(); g.filter = 'none'; const im = g.getImageData(0, 0, 1024, 1024), d = im.data; for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) { const i = (y * 1024 + x) * 4, w = ((x >> 2) + (y >> 2)) % 2 ? 7 : -7, q = w * (0.6 + 0.4 * Math.sin(x * 1.57) * Math.sin(y * 1.57)) + (r() - 0.5) * 5; d[i] += q; d[i + 1] += q; d[i + 2] += q; } g.putImageData(im, 0, 0);
  return tex(c, { data: true, repeat: true });
}

const std = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.62, ...o });

// body types: the look comes from a big head on a small body. Change scale or head in a person's description to taste.
export const BUILDS = {
  adult: { scale: 1.30, headY: 0.10, head: { w: 1.30, d: 1.20, h: 1.22, n: 2.7, r: 0.16 } },
  big: { scale: 1.34, headY: 0.13, head: { w: 1.36, d: 1.28, h: 1.34, n: 2.5, r: 0.17 } },
  teen: { scale: 1.10, headY: 0.09, head: { w: 1.26, d: 1.16, h: 1.20, n: 3.0, r: 0.15 } },
  kid: { scale: 0.92, headY: 0.08, head: { w: 1.22, d: 1.12, h: 1.16, n: 3.4, r: 0.14 } },
  small: { scale: 0.84, headY: 0.08, head: { w: 1.22, d: 1.12, h: 1.16, n: 3.4, r: 0.14 } },
};
const kindOf = (v, def) => typeof v === 'string' ? { kind: v } : { kind: def, ...(v || {}) };

// people: { name: { build, scale, skin, hair, hat, top, pants, shoes, face, head } }  ->  { name: Person }
export async function makeCast(people) {
  const bump = wrinkleBump(); bump.repeat.set(3, 1); const cloth = (map, o) => std(map, { roughness: 0.72, bumpMap: bump, bumpScale: 2.6, ...o });
  const gloss = { roughness: 0.46, clearcoat: 0.06, clearcoatRoughness: 0.4 }, soleT = soleTex(), P = {}; let n = 0;
  for (const [name, s] of Object.entries(people)) {
    const b = BUILDS[s.build || 'adult']; if (!b) throw new Error(`${name}: no build "${s.build}". Builds: ${Object.keys(BUILDS).join(', ')}`);
    const skin = s.skin || SKIN, top = kindOf(s.top, 'tee'), pants = kindOf(s.pants, 'jeans'), shoes = kindOf(s.shoes || 'white', 'white'); n++;
    if (!TOPS[top.kind]) throw new Error(`${name}: no top "${top.kind}". Tops: ${Object.keys(TOPS).join(', ')}`);
    if (!PANTS[pants.kind]) throw new Error(`${name}: no pants "${pants.kind}". Pants: ${Object.keys(PANTS).join(', ')}`);
    const T = TOPS[top.kind](skin, { seed: n * 10 + 3, ...top }), arm = () => top.kind === 'tank' ? std(T.arm, gloss) : cloth(T.arm);
    const leg = k => cloth(PANTS[pants.kind]({ skin, ...pants, seed: (pants.seed || n * 10) + k }));
    const person = new Person({ ...b, scale: s.scale ?? b.scale, seed: s.seed ?? n, hem: s.hem ?? (top.kind === 'coat' || top.kind === 'gown' ? 0.07 : 0.05), cuff: s.cuff ?? pants.kind === 'jeans', head: { ...b.head, ...(s.head || {}) },
      mats: { skin: new THREE.MeshPhysicalMaterial({ color: skin, ...gloss }), face: new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, premultipliedAlpha: true }),
        torso: cloth(T.torso), armL: arm(), armR: arm(), legL: leg(0), legR: leg(10), shoe: std(shoeTex(shoes.color || shoes.kind), { roughness: 0.5 }), sole: shoes.sole ? std(null, { color: shoes.sole }) : new THREE.MeshStandardMaterial({ map: soleT, roughness: 0.8 }) },
      // faces are drawn the first time they are used: any name from faces.js works, with this person's extras on top
      faces: new Proxy({}, { get: (o, k) => o[k] || (o[k] = makeFaces([k], s.face || {})[k]) }) });
    person.name = name; person.setFace(s.expression || 'neutral');
    const hair = typeof s.hair === 'string' ? { style: s.hair } : s.hair;
    if (hair && (hair.file || hair.mesh)) person.hair = person.wear(await loadHair(person.hd, hair), { centre: true, y: hair.y, scale: hair.scale });
    else if (hair) { const m = makeHair(person.hd, { seed: n * 7, ...hair }); if (m) person.hair = person.wear(m); }
    const hat = typeof s.hat === 'string' ? { kind: s.hat } : s.hat; if (hat) { if (hat.kind !== 'beanie') throw new Error(`${name}: the only built-in hat is "beanie" (load any other as hair: { file })`); person.hat = person.wear(beanie(person.hd, hat.color)); }
    // outdoors a person takes the sky's light; indoors the room's. Sets and shots switch this (see shots: outdoor).
    person.lit = (env, outdoor, fill = 0.8) => { if (person._env === env && person._out === outdoor && person._fill === fill) return; const again = person._out !== outdoor || !person._env; person._env = env; person._out = outdoor; person._fill = fill;
      person.root.traverse(o => { const m = o.material; if (!o.isMesh || !m.isMeshStandardMaterial) return; m.envMap = env; m.envMapIntensity = outdoor ? (m.metalness > 0.5 ? 1.3 : fill) : m.metalness > 0.5 ? 1.1 : m.map && m.roughness > 0.6 ? 0.3 : 0.7; if (outdoor) m.defines = { ...(m.defines || {}), EXTERIOR: '' }; else if (m.defines) delete m.defines.EXTERIOR; if (again) m.needsUpdate = true; }); };
    P[name] = person;
  }
  return P;
}
