// Camera and timing helpers for film/shots.js. Pure maths, no imports.
// A camera is { p: [x, y, z], yaw, pitch, roll (radians), f (focal length in pixels at 1080x1920), aperture, focus }.
//   f 1100-1300 = wide (the lens bends lines, rooms look big)    f 1500 = normal    f 2000+ = long (flat, calm)
//   aperture = lens radius in studs: 0.03 deep focus, 0.06 normal, 0.09+ shallow.   focus = distance to the sharp plane.

export const D = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = {
  io: x => { x = clamp(x); return x * x * (3 - 2 * x); },                                   // soft start and stop
  out: x => 1 - Math.pow(1 - clamp(x), 3),                                                  // fast start, soft landing
  in: x => Math.pow(clamp(x), 3),
  ioq: x => { x = clamp(x); return x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2; }, // snappy
  back: x => { x = clamp(x); const c = 1.5; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }, // overshoots, then settles
  lin: x => clamp(x),
};

// deep blend of two poses or cameras; words (faces) switch halfway
export const blend = (a, b, t) => {
  if (typeof a === 'number' && typeof b === 'number') return mix(a, b, t);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => blend(x, b[i] ?? x, t));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a ? (k in b ? blend(a[k], b[k], t) : (t < 0.5 ? a[k] : undefined)) : (t >= 0.5 ? b[k] : undefined); return o; }
  return t < 0.5 ? a : b;
};
// key poses over time: keys(t, [[time, pose], [time, pose, ease.back], ...]) holds, then moves with the ease of the key it arrives at
export function keys(t, K, def = ease.io) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) return blend(K[i][1], K[i + 1][1], (K[i + 1][2] || def)((t - K[i][0]) / (K[i + 1][0] - K[i][0])));
  return K[K.length - 1][1];
}
// a camera path: one smooth curve through the keys that keeps moving through each key, so the camera never parks.
// It never overshoots a key either: after a fast swing the camera lands on the next key instead of swinging past it.
export function path(t, K) {
  const n = K.length; if (n === 1) return cam(K[0][1]);
  let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++;
  const t0 = K[i][0], t1 = K[i + 1][0], u = clamp((t - t0) / (t1 - t0)), h = t1 - t0, F = ['p0', 'p1', 'p2', 'yaw', 'pitch', 'roll', 'f', 'aperture', 'focus'];
  const g = (c, k) => k[0] === 'p' && k.length === 2 ? c.p[+k[1]] : k === 'f' ? Math.log(c.f) : (c[k] ?? (k === 'aperture' ? 0.06 : k === 'focus' ? 20 : 0));
  const sec = (j, k) => (g(K[j + 1][1], k) - g(K[j][1], k)) / (K[j + 1][0] - K[j][0]);
  const T = (j, k) => { if (j <= 0) return sec(0, k) * 0.8; if (j >= n - 1) return sec(n - 2, k) * 0.8; const a = sec(j - 1, k), b = sec(j, k); if (a * b <= 0) return 0; const m = (g(K[j + 1][1], k) - g(K[j - 1][1], k)) / (K[j + 1][0] - K[j - 1][0]); return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(a), 3 * Math.abs(b)); };
  const o = { p: [0, 0, 0] };
  for (const k of F) { const a = g(K[i][1], k), b = g(K[i + 1][1], k), u2 = u * u, u3 = u2 * u, v = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * T(i, k) + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * T(i + 1, k); if (k[0] === 'p' && k.length === 2) o.p[+k[1]] = v; else o[k] = k === 'f' ? Math.exp(v) : v; }
  return o;
}
export const cam = (o, d = {}) => ({ aperture: 0.06, focus: 20, roll: 0, ...o, ...d, p: (d.p || o.p).slice() });
export const shift = (c, dx, dy, dz, d = {}) => cam(c, { ...d, p: [c.p[0] + dx, c.p[1] + dy, c.p[2] + dz] });
// a camera at p looking at a point; roll in degrees; focus lands on the point unless you give another
export const aim = (p, to, f = 1500, roll = 0, d = {}) => { const x = to[0] - p[0], y = to[1] - p[1], z = to[2] - p[2]; return { p: p.slice(), yaw: Math.atan2(x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), roll: roll * D, f, aperture: 0.06, focus: Math.hypot(x, y, z), ...d }; };
// a camera on a circle around a point: angle 0 looks along -z, 90 looks along -x (degrees)
export const orbit = (centre, radius, angle, height, f = 1500, roll = 0, d = {}) => aim([centre[0] + Math.sin(angle * D) * radius, centre[1] + height, centre[2] + Math.cos(angle * D) * radius], centre, f, roll, d);
// hand-held life: slow, smooth, tiny. a = amount (1 is normal, 2 for tense close-ups)
export const hh = (c, t, a = 1, s = 0) => { const n = (f, k) => Math.sin(t * f + k + s) * 0.6 + Math.sin(t * f * 2.17 + k * 2.3 + s) * 0.4; c.yaw += a * 0.0016 * n(1.7, 0); c.pitch += a * 0.0014 * n(2.1, 2); c.roll += a * 0.0016 * n(1.3, 4); c.p[1] += a * 0.012 * n(1.9, 1); return c; };
// a hit: the camera jolts at t0 and settles in about half a second. a = strength (0.3 nudge, 1 hard)
export const hit = (c, t, t0, a = 1) => { const x = t - t0; if (x < 0 || x > 0.6) return c; const e = Math.exp(-x * 11) * a; c.pitch += e * 0.030 * Math.cos(x * 62); c.yaw += e * 0.022 * Math.sin(x * 71 + 1); c.roll += e * 0.045 * Math.cos(x * 50 + 0.6); return c; };
// move the sharp plane between two distances (focus pulls read best in 1/distance)
export const pull = (near, far, k) => 1 / (1 / near + (1 / far - 1 / near) * clamp(k));
// picture effects for a shot's post(t): the blurred rush that opens a film, and the white-out before the ending
export const whipIn = (t, t0, len = 0.20, amount = 0.30) => amount * Math.pow(1 - clamp((t - t0) / len), 1.6);
export const whiteOut = (t, tEnd, len = 0.5) => ease.in((t - (tEnd - len)) / len);
