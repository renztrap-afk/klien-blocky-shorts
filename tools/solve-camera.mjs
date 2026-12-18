// Find where a real camera stood, from points you can name in its picture.
// Use it to learn from footage you admire (where is the camera, how long is the lens, how does it move between two
// moments) or to measure a real room so you can build it as a set. It is a small bundle adjustment: you list points of
// the scene (corners of a window, of a table, of a door), say where each one appears in one or more frames, and it
// finds every camera, any coordinate you did not know, and optionally the lens's curvature.
//
//   node tools/solve-camera.mjs problem.json [--out solved.json]
//   node tools/solve-camera.mjs --grab video.mp4 1.35 3.75 6.6 [--out frames]   save frames (1080 x 1920) to pick points on
//   node tools/solve-camera.mjs --selftest                                      prove the solver on a made-up scene
//
// problem.json (studs: y is up; pixels: x from the left, y from the top; see tools/examples/camera-solve.json):
//   { "image": [1080, 1920],
//     "lens": { "k": 0.2224, "solve": false },            the lens's curvature; "solve": true finds it (needs many points)
//     "unknowns": { "roomWidth": 20 },                    sizes you do not know, with a first guess
//     "points": { "winBL": [-5.37, 0.5, 0],               a known point
//                 "tableCorner": [2.68, 2.22, null],      null = this coordinate is unknown, find it
//                 "wallEnd": ["roomWidth", 0, 0] },       a name = one of the unknowns above (shared by several points)
//     "frames": [{ "name": "wide", "guess": { "from": [0, 5, 25], "to": [0, 4, 0], "f": 1500 },
//                  "see": { "winBL": [132, 868], "tableCorner": [888, 1158] } }] }
// Each frame needs 6 or more points spread over the picture and not all on one flat surface. A point may carry a
// weight: [888, 1158, 0.5] for one you are unsure of. Good solves end with an error under about 8 pixels.
// The cameras it prints are in the film's own form: paste one into a shot as cam(...) or use its p / yaw / pitch / f.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { args, ffmpeg, ffmpegPath, say, fail } from './lib.mjs';

// ---- the film's camera model (src/engine.js): yaw 0 looks along -z; the lens bends the picture by 1 + k r^2
export function project(c, P, k, W = 1080, H = 1920) {
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]], cr = Math.cos(c.roll || 0), sr = Math.sin(c.roll || 0);
  const r = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr], u = [u0[0] * cr - r0[0] * sr, u0[1] * cr - r0[1] * sr, u0[2] * cr - r0[2] * sr], d = [P[0] - c.p[0], P[1] - c.p[1], P[2] - c.p[2]];
  const z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (z < 0.05) return null; const x = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z, y = (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z, m = 1 + k * (x * x + y * y);
  return [W / 2 + c.f * x * m, H / 2 - c.f * y * m];
}
const look = (from, to) => { const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d); return { yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1] / l) }; };

// ---- least squares by Levenberg-Marquardt with a numeric Jacobian (the problems are small: tens of numbers)
function levmar(fun, x0, { iters = 200, tol = 1e-10 } = {}) {
  let x = x0.slice(), r = fun(x), cost = r.reduce((s, v) => s + v * v, 0), lam = 1e-3; const n = x.length;
  for (let it = 0; it < iters; it++) {
    const J = Array.from({ length: r.length }, () => new Float64Array(n));
    for (let j = 0; j < n; j++) { const h = 1e-6 * Math.max(1, Math.abs(x[j])), xs = x.slice(); xs[j] += h; const r2 = fun(xs); for (let i = 0; i < r.length; i++) J[i][j] = (r2[i] - r[i]) / h; }
    const A = Array.from({ length: n }, () => new Float64Array(n)), g = new Float64Array(n);
    for (let i = 0; i < r.length; i++) { const Ji = J[i]; for (let a = 0; a < n; a++) { if (!Ji[a]) continue; g[a] += Ji[a] * r[i]; for (let b = a; b < n; b++) A[a][b] += Ji[a] * Ji[b]; } } for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) A[a][b] = A[b][a];
    let better = false;
    for (let tries = 0; tries < 12 && !better; tries++) {
      const M = A.map((row, a) => { const q = Float64Array.from(row); q[a] += lam * (row[a] + 1e-9); return q; }), b = Float64Array.from(g, v => -v), dx = solve(M, b); if (!dx) { lam *= 10; continue; }
      const xn = x.map((v, j) => v + dx[j]), rn = fun(xn), cn = rn.reduce((s, v) => s + v * v, 0);
      if (cn < cost) { const gain = cost - cn; x = xn; r = rn; cost = cn; lam = Math.max(lam / 4, 1e-9); better = true; if (gain < tol * (1 + cost)) return { x, cost, iters: it + 1 }; } else lam *= 6;
    }
    if (!better) break;
  }
  return { x, cost, iters };
}
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; if (Math.abs(A[p][i]) < 1e-14) return null; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; if (!f) continue; b[k] -= f * b[i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; } } const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; } return x; }

export function solveCameras(prob) {
  const [W, H] = prob.image || [1080, 1920], lens = prob.lens || {}, names = Object.keys(prob.unknowns || {}), x0 = [], slot = {};
  for (const n of names) { slot['u:' + n] = x0.length; x0.push(+prob.unknowns[n]); }
  for (const [pn, c] of Object.entries(prob.points)) c.forEach((v, i) => { if (v === null) { slot[`p:${pn}:${i}`] = x0.length; x0.push([0, 4, 6][i]); } else if (typeof v === 'string' && !(('u:' + v) in slot)) fail(`point "${pn}" uses "${v}", which is not listed under "unknowns"`); });
  const kSlot = lens.solve ? x0.length : -1; if (lens.solve) x0.push(lens.k ?? 0);
  const cams = prob.frames.map(fr => { const g = fr.guess || {}, from = g.from || g.p || [0, 6, 20], a = g.to ? look(from, g.to) : { yaw: g.yaw || 0, pitch: g.pitch || 0 }, s = x0.length; x0.push(from[0], from[1], from[2], a.yaw, a.pitch, g.roll || 0, Math.log(g.f || 1500)); for (const pn in fr.see) if (!prob.points[pn]) fail(`frame "${fr.name}" sees "${pn}", which is not listed under "points"`); if (Object.keys(fr.see).length < 6) say(`warning: frame "${fr.name}" has only ${Object.keys(fr.see).length} points; 6 or more make a solid solve`); return s; });
  const pt = (x, pn) => prob.points[pn].map((v, i) => v === null ? x[slot[`p:${pn}:${i}`]] : typeof v === 'string' ? x[slot['u:' + v]] : v), camOf = (x, s) => ({ p: [x[s], x[s + 1], x[s + 2]], yaw: x[s + 3], pitch: x[s + 4], roll: x[s + 5], f: Math.exp(x[s + 6]) }), kOf = x => kSlot >= 0 ? x[kSlot] : lens.k ?? 0;
  const fun = x => { const r = []; prob.frames.forEach((fr, i) => { const c = camOf(x, cams[i]); for (const [pn, o] of Object.entries(fr.see)) { const q = project(c, pt(x, pn), kOf(x), W, H), w = o[2] ?? 1; if (!q) r.push(2000 * w, 2000 * w); else r.push((q[0] - o[0]) * w, (q[1] - o[1]) * w); } r.push(x[cams[i] + 5] * 60); }); return r; };   // a soft pull toward a level horizon
  const { x, iters } = levmar(fun, x0), out = { lens: { k: +kOf(x).toFixed(4) }, unknowns: {}, points: {}, frames: [] }; let sum = 0, cnt = 0;
  for (const n of names) out.unknowns[n] = +x[slot['u:' + n]].toFixed(3);
  for (const pn in prob.points) if (prob.points[pn].some(v => v === null || typeof v === 'string')) out.points[pn] = pt(x, pn).map(v => +v.toFixed(3));
  prob.frames.forEach((fr, i) => { const c = camOf(x, cams[i]), errs = Object.entries(fr.see).map(([pn, o]) => { const q = project(c, pt(x, pn), kOf(x), W, H); return [pn, q ? Math.hypot(q[0] - o[0], q[1] - o[1]) : 9999]; }).sort((a, b) => b[1] - a[1]), rms = Math.sqrt(errs.reduce((s, e) => s + e[1] ** 2, 0) / errs.length); sum += errs.reduce((s, e) => s + e[1] ** 2, 0); cnt += errs.length;
    out.frames.push({ name: fr.name, rms: +rms.toFixed(2), worst: [errs[0][0], +errs[0][1].toFixed(1)], cam: { p: c.p.map(v => +v.toFixed(3)), yaw: +c.yaw.toFixed(4), pitch: +c.pitch.toFixed(4), roll: +c.roll.toFixed(4), f: Math.round(c.f) } }); });
  out.rms = +Math.sqrt(sum / Math.max(1, cnt)).toFixed(2); out.iterations = iters; return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { pos, opt } = args();
  if (opt.grab) {
    if (!ffmpegPath()) fail('ffmpeg was not found (see the README).'); const video = path.resolve(String(opt.grab)), out = path.resolve(opt.out || 'frames'); if (!fs.existsSync(video)) fail('No such file: ' + video); fs.mkdirSync(out, { recursive: true });
    for (const t of pos) { const f = path.join(out, `t_${(+t).toFixed(2)}.png`); ffmpeg(['-ss', String(+t), '-i', video, '-frames:v', '1', '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2', f]); say(f); }
    say('Open a frame in any picture editor and read off the pixel position of each point (x from the left, y from the top).'); process.exit(0);
  }
  if (opt.selftest) {
    // a made-up room: known points, three cameras, clicks that are off by up to a pixel and a half, rough first guesses
    const pts = { a: [-5, 0.5, 0], b: [5, 0.5, 0], c: [-5, 9.6, 0], d: [5, 9.6, 0], e: [-8.5, 4, 1.5], f: [8.5, 4, 1.5], g: [-2.9, 2.2, 11], h: [2.7, 2.2, 11], i: [2.7, 2.2, 13.6], j: [-2.9, 0, 13.6], k: [10.8, 8.2, 8.4], l: [10.8, 0, 13.7], m: [10.8, 16.8, 0], n: [-11.4, 9.4, 0] };
    const truth = [{ p: [-4, 6, 28], ...look([-4, 6, 28], [0, 4, 2]), roll: -0.01, f: 1900 }, { p: [-13, 9.5, 14], ...look([-13, 9.5, 14], [4, 3, 4]), roll: 0, f: 1200 }, { p: [6.5, 12, 19], ...look([6.5, 12, 19], [2, 2, 5]), roll: 0.015, f: 1350 }], K = 0.2224; let s = 9; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5; };
    const prob = { image: [1080, 1920], lens: { k: K }, unknowns: { tableZ: 10 }, points: { ...pts, g: [-2.9, 2.2, 'tableZ'], h: [2.7, 2.2, 'tableZ'], e: [null, 4, 1.5] }, frames: truth.map((c, i) => ({ name: 'cam' + (i + 1), guess: { from: [c.p[0] + 3, c.p[1] - 2, c.p[2] + 4], to: [0, 3, 5], f: 1500 }, see: Object.fromEntries(Object.entries(pts).map(([n, P]) => [n, project(c, P, K)]).filter(([, q]) => q && q[0] > -200 && q[0] < 1280 && q[1] > -200 && q[1] < 2120).map(([n, q]) => [n, [q[0] + rnd() * 3, q[1] + rnd() * 3]])) })) };
    const r = solveCameras(prob); let worst = 0; r.frames.forEach((f, i) => { const t = truth[i], dp = Math.hypot(f.cam.p[0] - t.p[0], f.cam.p[1] - t.p[1], f.cam.p[2] - t.p[2]), df = Math.abs(f.cam.f - t.f) / t.f * 100; worst = Math.max(worst, dp); say(`${f.name}: ${Object.keys(prob.frames[i].see).length} points, error ${f.rms} px, camera found ${dp.toFixed(2)} studs from the truth, lens ${df.toFixed(1)}% off`); });
    say(`unknown table edge: ${r.unknowns.tableZ} (truth 11)   unknown couch end: ${r.points.e[0]} (truth -8.5)`); const pass = worst < 0.6 && r.rms < 3 && Math.abs(r.unknowns.tableZ - 11) < 0.3; say(pass ? 'selftest passed' : 'SELFTEST FAILED'); process.exit(pass ? 0 : 1);
  }
  if (!pos[0]) fail('Give the problem file:  node tools/solve-camera.mjs problem.json   (see the comment at the top of this file, and tools/examples/camera-solve.json)');
  const prob = JSON.parse(fs.readFileSync(path.resolve(pos[0]), 'utf8')), r = solveCameras(prob);
  say(`solved in ${r.iterations} steps · overall error ${r.rms} px${r.rms > 10 ? '  (high: look at the worst point of each frame; a wrong click or a wrong known size is the usual cause)' : ''}`);
  if ((prob.lens || {}).solve) say(`lens k = ${r.lens.k}`); for (const [n, v] of Object.entries(r.unknowns)) say(`${n} = ${v}`); for (const [n, v] of Object.entries(r.points)) say(`${n} = [${v.join(', ')}]`);
  for (const f of r.frames) say(`${f.name}: error ${f.rms} px (worst: ${f.worst[0]} ${f.worst[1]} px)\n  { p: [${f.cam.p.join(', ')}], yaw: ${f.cam.yaw}, pitch: ${f.cam.pitch}, roll: ${f.cam.roll}, f: ${f.cam.f} }`);
  if (opt.out) { fs.writeFileSync(path.resolve(String(opt.out)), JSON.stringify(r, null, 2)); say('wrote ' + path.resolve(String(opt.out))); }
}
