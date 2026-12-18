// Pose helpers for film/shots.js. Pure maths, no imports.
//
// A pose is a plain object in world units (studs) and degrees:
//   p     [x, y, z]            the middle of the torso
//   r     [yaw, pitch, roll]   yaw 0 faces +z, 90 faces +x; pitch + leans forward (90 = face down, -90 = on the back)
//   head  [yaw, pitch, roll]   relative to the body; pitch + looks down.   Or  look: [x, y, z]  to look at a point.
//   aL aR lL lR   the person's own left/right arm and leg, each either
//       { to: [x, y, z], pole: [x, y, z] }   reach for a point (wrist or ankle); pole = where the elbow or knee points
//       { fk: [x, y, z], bend }              plain angles: arms x - = forward, z = out to the side; bend = elbow/knee
//     arms take  hand: [x, y, z]  (wrist turn);  legs take  foot: [pitch, yaw, roll]  in world degrees (pitch + = toes down)
//   face  the name of a drawn face
// A person's size is `S` (their scale times the set's scale). Every helper below works in multiples of S.

import { ease, blend, keys, D } from './camera.js';
export { ease, blend, keys };

export const ANKLE = 0.34;                    // ankle height above the ground, x S (the reach target of a leg)
export const STAND = 2.98;                    // torso-centre height when standing, x S
const sz = who => typeof who === 'number' ? who : who.S;
const fwd = yaw => [Math.sin(yaw * D), Math.cos(yaw * D)], lft = yaw => [Math.cos(yaw * D), -Math.sin(yaw * D)];
// a point `f` ahead of and `l` to the left of someone at (x, z) facing yaw
export const ahead = (x, z, yaw, f = 0, l = 0) => [x + fwd(yaw)[0] * f + lft(yaw)[0] * l, z + fwd(yaw)[1] * f + lft(yaw)[1] * l];
export const facing = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]) / D;   // yaw that turns (x, z) `from` toward `to`
export const cp = o => JSON.parse(JSON.stringify(o));
export const with_ = (pose, o) => ({ ...cp(pose), ...o });

export function stand(who, [x, z], yaw = 0, o = {}) {
  const S = sz(who), g = o.ground ?? 0, F = fwd(yaw), w = (o.stance ?? 0.5) * S;
  const leg = side => { const [fx, fz] = ahead(x, z, yaw, 0.06 * S, side * w); return { to: [fx, g + ANKLE * S, fz], pole: [F[0], 0.15, F[1]], foot: [0, yaw + side * 7, 0] }; };
  return { p: [x, g + STAND * S, z], r: [yaw, o.lean ?? 2, 0], head: [0, 0, 0], aL: { fk: [-3, 0, 8], bend: 14 }, aR: { fk: [-3, 0, -8], bend: 14 }, lL: leg(1), lR: leg(-1) };
}

// phase in radians: one full turn is two steps. Move [x, z] yourself: about 1.1 S per radian for a walk, 1.6 S for a run.
export function walk(who, [x, z], yaw, phase, o = {}) {
  const S = sz(who), g = o.ground ?? 0, run = !!o.run, st = Math.sin(phase), c = Math.cos(phase), F = fwd(yaw), stride = (run ? 1.25 : 0.88) * S, lift = (run ? 0.75 : 0.42) * S, w = 0.46 * S;
  const leg = (side, s) => { const [fx, fz] = ahead(x, z, yaw, st * s * stride, side * w); return { to: [fx, g + ANKLE * S + lift * Math.max(0, c * s), fz], pole: [F[0], 0.25, F[1]], foot: [Math.max(0, -st * s) * 38 + (run ? 10 : 0), yaw, 0] }; };
  const sw = (run ? 46 : 26) * st;
  return { p: [x, g + (run ? 2.70 : 2.79) * S + 0.055 * S * Math.abs(c), z], r: [yaw + 4 * st, run ? 15 : 7, 2 * st], head: [-4 * st, run ? -8 : -2, 0], lL: leg(1, 1), lR: leg(-1, -1), aL: { fk: [sw, 0, 8], bend: run ? 85 : 26 }, aR: { fk: [-sw, 0, -8], bend: run ? 85 : 26 } };
}
export const run = (who, at, yaw, phase, o = {}) => walk(who, at, yaw, phase, { ...o, run: true });

// seatY = the top of the seat. edge = how far in front of the person's middle the seat ends (default: knees at the edge).
// Feet go on the floor if they reach it; if not they hang (swing: -1..1 kicks them); on a deep seat the legs lie out flat.
export function sit(who, [x, z], yaw, seatY, o = {}) {
  const S = sz(who), g = o.ground ?? 0, F = fwd(yaw), L = lft(yaw), y = seatY + 1.13 * S, hipY = y - 0.94 * S, edge = o.edge ?? 0.92 * S, drop = hipY - (g + ANKLE * S), w = (o.knees ?? 0.56) * S, k = o.swing || 0;
  const flat = edge > 1.45 * S, onFloor = !flat && drop < 1.5 * S;
  const leg = (side, q) => {
    if (flat) { const [fx, fz] = ahead(x, z, yaw, 1.60 * S, side * w); return { to: [fx, seatY + 0.36 * S, fz], pole: [0, 1, 0], foot: [-72, yaw + side * 12, 0] }; }
    if (onFloor) { const [fx, fz] = ahead(x, z, yaw, Math.max(edge + 0.12 * S, Math.sqrt(Math.max(0.05, (1.64 * S) ** 2 - drop ** 2)) * 0.96), side * w); return { to: [fx, g + ANKLE * S, fz], pole: [F[0] * 0.5, 1, F[1] * 0.5], foot: [0, yaw + side * 10, 0] }; }
    const [fx, fz] = ahead(x, z, yaw, edge + (0.16 + 0.42 * q) * S, side * w); return { to: [fx, hipY - (0.86 - 0.30 * Math.max(0, q)) * S, fz], pole: [F[0] * 0.5, 1, F[1] * 0.5], foot: [-22 - 26 * q, yaw + side * 8, 0] };
  };
  const hand = side => { const [hx, hz] = ahead(x, z, yaw, 0.50 * S, side * 1.34 * S); return { to: [hx, seatY + 0.50 * S, hz], pole: [L[0] * side * 0.6 - F[0], 0.1, L[1] * side * 0.6 - F[1]], hand: [0, 0, 0] }; };   // hands on the seat beside the legs
  return { p: [x, y, z], r: [yaw, o.lean ?? -6, 0], head: [0, 4, 0], aL: hand(1), aR: hand(-1), lL: leg(1, k), lR: leg(-1, -k) };
}

// down on hands and feet, back raised
export function crouch(who, [x, z], yaw, o = {}) {
  const S = sz(who), g = o.ground ?? 0, F = fwd(yaw), L = lft(yaw);
  const arm = side => { const [hx, hz] = ahead(x, z, yaw, 0.87 * S, side * 1.25 * S); return { to: [hx, g + 0.78 * S, hz], pole: [L[0] * side, 0, L[1] * side] }; };
  const leg = side => { const [fx, fz] = ahead(x, z, yaw, 0.38 * S, side * 0.54 * S); return { to: [fx, g + 0.49 * S, fz], pole: [F[0] + L[0] * side * 0.4, 0.7, F[1] + L[1] * side * 0.4], foot: [0, yaw, 0] }; };
  return { p: [x, g + 1.87 * S, z], r: [yaw, o.lean ?? 34, 0], head: [0, 12, 0], aL: arm(1), aR: arm(-1), lL: leg(1), lR: leg(-1) };
}

// on the back on a bed or the floor. yaw = the direction from head to feet. raise = how far the chest is propped up.
export function lie(who, [x, z], yaw, surfaceY, o = {}) {
  const S = sz(who), raise = o.raise ?? 10, knees = o.knees ?? 0;
  const leg = side => { const [fx, fz] = ahead(x, z, yaw, (2.5 - 0.7 * knees) * S, side * 0.46 * S); return { to: [fx, surfaceY + 0.40 * S, fz], pole: [0, 1, 0], foot: [knees ? -10 : -78, yaw + side * 8, 0] }; };
  const arm = side => { const [hx, hz] = ahead(x, z, yaw, 0.75 * S, side * 1.5 * S); return { to: [hx, surfaceY + 0.42 * S, hz], pole: [lft(yaw)[0] * side, -0.5, lft(yaw)[1] * side], hand: [0, side * -90, 0] }; };
  return { p: [x, surfaceY + (0.52 + Math.sin(raise * D)) * S, z], r: [yaw, -(90 - raise), 0], head: [0, 8, 0], aL: arm(1), aR: arm(-1), lL: leg(1), lR: leg(-1) };
}

// reach an arm ('L' or 'R') to a world point. The elbow points down and out unless you give a pole.
export const reach = (pose, side, to, o = {}) => ({ ...pose, ['a' + side]: { to, pole: o.pole || [side === 'L' ? 0.5 : -0.5, -1, -0.2], hand: o.hand || [0, 0, 0] } });
export const lookAt = (pose, point) => { const q = { ...pose, look: point }; delete q.head; return q; };

// Pose a person with a little life added: breathing and tiny weight shifts, so nobody is ever a statue.
export function put(person, pose, t, life = 1) {
  const q = cp(pose), s = (person.spec.seed || 1) * 1.7;
  q.p[1] += life * 0.012 * person.S * Math.sin(t * 5.2 + s);
  if (q.r) { q.r[1] += life * 0.7 * Math.sin(t * 4.1 + s); q.r[2] = (q.r[2] || 0) + life * 0.6 * Math.sin(t * 3.3 + s * 2); }
  if (q.head) { q.head[0] += life * 1.6 * Math.sin(t * 3.1 + s); q.head[1] += life * 1.2 * Math.sin(t * 4.7 + s); }
  person.pose(q); return person;
}
// fear, pain or effort: a fast shiver. a = amount (0.2 held tension, 1 violent)
export const tremble = (pose, t, a = 1) => { const q = cp(pose); q.p[0] += a * 0.012 * Math.sin(t * 71); q.p[1] += a * 0.014 * Math.sin(t * 83 + 1); q.head = q.head || [0, 0, 0]; q.head[0] += a * 1.4 * Math.sin(t * 64); q.head[2] += a * 1.3 * Math.sin(t * 77 + 2); return q; };
