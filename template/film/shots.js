// The pictures: one entry per { shot } named in film/story.js. Times come from the voice, so nothing here is a fixed
// second: use s.t0 / s.t1 (the shot's start and end), s.at(0.5) (halfway), s.word('wallet') (when that word is said).
//
// A shot is { set, cam(t), act(t, c) } plus optional settings (all listed in references/sets.md and references/camera.md):
//   mode: 'street'            the clinic seen from outside            outdoor: ['man']   people standing in daylight
//   hide: ['sofa2']           take a part of the set away             move: { car1: [4.4, 0, 0] }
//   key: { to: [x, y, z] }    an extra soft lamp on someone           mirrors: ['floor', 'table', 'window']
//   shutter: 1 / 60           more motion blur                        post: t => ({ white, flash, zoomBlur })
// c in act(t, c) holds c.cast (the people) and c.props.
import { aim, path, hh, hit, pull, ease, mix, clamp } from '../src/camera.js';
import { stand, sit, walk, run, lie, put, keys, with_, tremble, ahead, facing, lookAt, STAND } from '../src/poses.js';
import { place } from '../src/props.js';
import { G } from '../src/clinic.js';
import { H } from '../src/hospital.js';

export function build(T) {
  const S = n => T.shot(n), seat = G.couch.seat, front = G.couch.z1;
  // ---- where things happen (studs; x along the window wall, z into the room, street at z < 0)
  const BOY = [-1.3, front - 0.85], MUM = [1.75, front - 1.15];                 // on the couch under the window
  const A = [-0.4, 7.6], B = [-9.0, 4.3], yawAB = facing(A, B);                 // the man's walk round the couch to the way out
  const tDrop = S('drops').word('dropped') + 0.10, at = ease.lin((tDrop - S('drops').t0) / S('drops').dur);
  const pocket = (x, z, y) => { const [bx, bz] = ahead(x, z, yawAB, -0.62, -0.48); return [bx, y - 1.0, bz]; };
  const dropFrom = pocket(mix(A[0], B[0], at), mix(A[1], B[1], at), STAND * 1.28), tLand = tDrop + Math.sqrt(2 * dropFrom[1] / 30), REST = [dropFrom[0] + 0.25, 0.02, dropFrom[2] + 0.35];
  const PICK = [REST[0] + 0.5, REST[2] + 0.6];                                   // where the boy stands with it
  const MAN2 = [-21.5, -6.2], BOY2 = [-18.9, -5.7];                              // outside, on the pavement

  const couch = (c, t, look) => {                                                // the two on the couch, alive in every room shot
    const b = sit(c.cast.boy, BOY, 0, seat, { swing: 0.8 * Math.sin(t * 6.5), lean: 2 }); b.face = 'smile'; b.head = [14 * Math.sin(t * 1.9), 2, 0];
    put(c.cast.boy, look ? lookAt(with_(b, { face: 'wide' }), look) : b, t, 1.4);
    const m = sit(c.cast.mum, MUM, -4, seat, { lean: 4 }), [hx, hz] = ahead(MUM[0], MUM[1], -4, 0.75, 0); m.head = [0, 30, 0]; m.face = 'neutral';
    put(c.cast.mum, m, t, 1); place(c.props.book, [hx, seat + 1.05, hz], [8, 0, 0], 1.1);
  };

  const shots = {
    // 1. A long lens from deep in the room, pushing in. The film opens on a blurred rush (automatic on the first shot).
    waiting: { set: 'clinic', mirrors: ['floor', 'table', 'shelf'], shutter: 1 / 60,
      cam: t => { const s = S('waiting'), u = s.dur; return hh(path(t, [[s.t0, aim([-10.4, 6.6, 29.6], [-0.2, 4.0, 3.4], 1900, -1.8, { aperture: 0.09 })], [s.t0 + 0.25, aim([-9.9, 6.2, 28.6], [-0.3, 4.0, 3.5], 1920, -0.8, { aperture: 0.09 })], [s.t0 + u * 0.6, aim([-8.6, 5.7, 26.2], [-0.5, 4.0, 3.6], 1950, 0, { aperture: 0.09 })], [s.t1, aim([-7.2, 5.1, 22.8], [-0.7, 4.05, 3.7], 1980, 0.6, { aperture: 0.09 })]]), t, 0.6); },
      act(t, c) { couch(c, t); } },

    // 2. The man crosses close to the lens and walks off; the camera sinks to the floor, where the wallet lands.
    drops: { set: 'clinic', mirrors: ['floor', 'table'],
      cam: t => { const s = S('drops'), k = ease.io((t - tDrop + 0.1) / 0.45), far = [REST[0] - 3.1, 0.25, REST[2] - 7.3];
        const c = path(t, [[s.t0, aim([-6.6, 3.6, 14.2], [-2.2, 3.9, 7.4], 1300, 1.5)], [tDrop - 0.15, aim([-5.6, 2.4, 13.0], [-5.6, 2.6, 6.6], 1300, 0.4)], [tLand + 0.1, aim([REST[0] + 1.5, 0.95, REST[2] + 3.75], far, 1320, -0.6)], [s.t1, aim([REST[0] + 1.35, 0.85, REST[2] + 3.3], far, 1380, -1.4)]]);
        c.focus = pull(Math.hypot(c.p[0] - mix(A[0], B[0], at), c.p[2] - mix(A[1], B[1], at)), Math.hypot(c.p[0] - REST[0], c.p[1], c.p[2] - REST[2]), k); c.aperture = 0.10; return hit(hh(c, t, 1.2), t, tLand, 0.35); },
      act(t, c) {
        const s = S('drops'), u = ease.lin((t - s.t0) / s.dur), x = mix(A[0], B[0], u), z = mix(A[1], B[1], u), m = walk(c.cast.man, [x, z], yawAB, 1.6 + u * 5.6); m.face = 'neutral'; m.r[1] = 9; put(c.cast.man, m, t, 0.5);
        const f = t - tDrop, w = c.props.wallet;                                    // in his back pocket, then falling, then on the floor
        if (f < 0) place(w, pocket(x, z, m.p[1]), [80, yawAB, 0]); else if (t < tLand) place(w, [dropFrom[0] + 0.6 * f, dropFrom[1] - 15 * f * f, dropFrom[2] + 0.85 * f], [80 + 520 * f, yawAB + 200 * f, 60 * f]);
        else { const b = t - tLand, hop = Math.max(0, 0.28 * Math.sin(Math.min(1, b / 0.22) * Math.PI)) * Math.exp(-b * 3); place(w, [REST[0], REST[1] + hop, REST[2]], [0, 28, 0]); }
        couch(c, t, t > tLand ? [REST[0], 0.3, REST[2]] : null);
      } },

    // 3. Close on the boy with the wallet: a slow push with a little tilt, the room soft behind him.
    tempted: { set: 'clinic', mirrors: ['floor'],
      cam: t => { const s = S('tempted'), u = ease.out((t - s.t0) / s.dur); return hh(aim([PICK[0] + mix(-3.2, -2.5, u), mix(4.2, 4.45, u), PICK[1] + mix(4.5, 3.5, u)], [PICK[0], 3.78, PICK[1]], mix(1480, 1560, u), mix(2.5, -1.5, u), { aperture: 0.085 }), t, 1.6); },
      act(t, c) {
        const s = S('tempted'), yaw = facing(PICK, [PICK[0] - 2.8, PICK[1] + 4]), b = stand(c.cast.boy, PICK, yaw), [hx, hz] = ahead(PICK[0], PICK[1], yaw, 0.85, -0.75), y = b.p[1] + 0.2, [lx, lz] = ahead(0, 0, yaw, 0, 1);
        b.aR = { to: [hx, y, hz], pole: [-lx, -1, -lz], hand: [-70, 0, 0] };
        const tk = s.word('kept'), look = keys(t, [[s.t0, { head: [-16, 26, 0], face: 'wide' }], [tk - 0.12, { head: [-16, 26, 0], face: 'wide' }], [tk + 0.1, { head: [24, 2, -4], face: 'sideeye' }], [s.t1, { head: [28, 0, -4], face: 'sideeye' }]]);
        put(c.cast.boy, { ...b, ...look }, t, 1.2); c.cast.boy.hold('R', c.props.wallet, { p: [0, -0.5, 0.3], r: [0, 0, 0], s: 1.15 });
        const m = sit(c.cast.mum, MUM, -4, seat, { lean: -4 }); m.head = [0, 26, 0]; m.face = 'neutral'; put(c.cast.mum, m, t, 1);
      } },

    // 4. Outside: the man walks toward the lens, and behind him the boy runs out. The camera backs away.
    runs: { set: 'clinic', mode: 'street', outdoor: ['boy', 'man'], shutter: 1 / 50,
      cam: t => { const s = S('runs'), u = ease.lin((t - s.t0) / s.dur); const c = aim([mix(-26.6, -28.6, u), mix(3.0, 2.7, u), mix(-8.4, -7.8, u)], [-17.5, mix(3.9, 3.6, u), mix(-4.2, -5.0, u)], mix(1500, 1600, u), mix(-1.5, 1, u), { aperture: 0.055 }); c.focus = Math.hypot(c.p[0] - mix(MAN2[0] + 3.4, MAN2[0] + 0.6, u), c.p[2] - MAN2[1]) + 1.2; return hh(c, t, 1.8); },
      act(t, c) {
        const s = S('runs'), u = ease.lin((t - s.t0) / s.dur), from = [-13.2, 2.8], to = [BOY2[0] + 2.4, -3.0], yaw = facing(from, to), x = mix(from[0], to[0], u), z = mix(from[1], to[1], u);
        const b = run(c.cast.boy, [x, z], yaw, u * 7.2); b.face = 'grit'; put(c.cast.boy, b, t, 0.4); c.cast.boy.hold('R', c.props.wallet, { p: [0, -0.5, 0.2], r: [80, 0, 0] });
        const mx = mix(MAN2[0] + 3.4, MAN2[0] + 0.6, u), m = walk(c.cast.man, [mx, MAN2[1]], -90, 0.8 + u * 3.0); m.face = 'neutral'; put(c.cast.man, m, t, 0.5);
      } },

    // 5. Over the boy's shoulder: he holds it up, the man turns, and his face changes.
    gives: { set: 'clinic', mode: 'street', outdoor: ['boy', 'man'],
      cam: t => { const s = S('gives'), u = ease.io((t - s.t0) / s.dur); return hh(aim([mix(-14.9, -15.6, u), mix(4.5, 4.8, u), mix(-9.8, -9.2, u)], [-21.0, mix(5.0, 5.2, u), -6.0], mix(1560, 1680, u), mix(1.2, -0.8, u), { aperture: 0.085 }), t, 1.2); },
      act(t, c) {
        const s = S('gives'), k = ease.back((t - s.t0 - 0.05) / 0.3), turn = ease.io((t - s.t0) / 0.32), yb = facing(BOY2, MAN2), ym = mix(-90, facing(MAN2, BOY2) - 14, turn), tb = s.word('back');
        const b = stand(c.cast.boy, BOY2, yb), up = [mix(BOY2[0] - 0.5, BOY2[0] - 1.0, k), mix(2.4, 4.55, k), BOY2[1] - 0.7]; b.aR = { to: up, pole: [0.2, -1, -0.4], hand: [0, 0, 0] }; b.head = [0, -20, 0]; b.face = t > tb ? 'beam' : 'smile';
        put(c.cast.boy, b, t, 1); c.cast.boy.hold('R', c.props.wallet, { p: [0, -0.52, 0.16], r: [90, 0, 0], s: 1.1 });
        const m = stand(c.cast.man, MAN2, ym); m.head = [0, 20 * turn, 0]; m.face = t < tb - 0.1 ? 'wide' : 'smile'; const pat = ease.io((t - s.t0 - 0.2) / 0.3), [px, pz] = ahead(MAN2[0], MAN2[1], ym, mix(-0.5, 0.9, pat), -1.3);
        m.aR = { to: [px, m.p[1] - mix(1.5, 0.4, pat), pz], pole: [-0.4, -0.6, 0.6] }; put(c.cast.man, m, t, 1);
      } },

    // 6. Ten years later, the hospital: high over the bed, drifting down.
    sick: { set: 'hospital',
      cam: t => { const s = S('sick'), u = ease.io((t - s.t0) / s.dur); return hh(aim([mix(-8.4, -5.6, u), mix(16.2, 13.4, u), mix(21.5, 16.4, u)], [-0.4, 5.9, mix(4.2, 3.2, u)], mix(1380, 1500, u), mix(-2.2, 0.6, u), { aperture: 0.07 }), t, 1); },
      act(t, c) { patient(c, t, 'sweat'); } },

    // 7. We start on the patient's face and swing over to the doctor at the bedside, who holds up the old wallet.
    doctor: { set: 'hospital', key: { to: [4.6, 8.0, 5.2], from: [-9, 13, 15], color: [900, 860, 800] },
      cam: t => { const s = S('doctor'), tp = s.word('doctor') + 0.05, D0 = [4.5, 6.7, 7.4];
        return hh(path(t, [[s.t0, aim([-2.8, 12.6, 9.6], [-0.5, 7.3, 2.6], 1420, 1.5, { aperture: 0.09 })], [tp - 0.22, aim([-2.5, 12.0, 9.0], [-0.4, 7.3, 2.7], 1480, 0.8, { aperture: 0.09 })], [tp + 0.2, aim([2.2, 8.9, 16.4], D0, 1640, -0.4, { aperture: 0.08 })], [s.t1, aim([1.6, 8.6, 15.4], [D0[0], D0[1] + 0.1, D0[2]], 1760, -1.2, { aperture: 0.08 })]]), t, 1.1); },
      act(t, c) {
        const s = S('doctor'), tw = s.word('same') - 0.25, show = ease.back((t - tw) / 0.32), DOC = [4.9, 7.4], yaw = mix(facing(DOC, [-1.5, 6.5]), facing(DOC, [1.2, 15]), ease.io((t - tw + 0.1) / 0.3)), d = stand(c.cast.doctor, DOC, yaw, { ground: H.floor }), Sd = c.cast.doctor.S, [fx, fz] = ahead(DOC[0], DOC[1], yaw, 0.9 * Sd, 0), [lx, lz] = ahead(0, 0, yaw, 0, Sd);
        d.head = [0, 6, 0]; d.face = t > tw + 0.15 ? 'smile' : 'neutral'; d.r[1] = 5;
        d.aL = { to: [fx + 0.8 * lx, d.p[1] - 0.2 * Sd, fz + 0.8 * lz], pole: [lx, -1, lz], hand: [0, -40, 0] }; d.aR = { to: [fx - mix(1.2, 1.5, show) * lx, d.p[1] + mix(-1.0, 1.0, show) * Sd, fz - mix(1.2, 1.5, show) * lz], pole: [-lx, -1, -lz], hand: [0, 0, 0] };
        put(c.cast.doctor, d, t, 1); c.cast.doctor.hold('L', c.props.clipboard, { p: [0, -0.45, 0.2], r: [70, 0, 0] }); if (show > 0.02) c.cast.doctor.hold('R', c.props.wallet, { p: [0, -0.52, 0.16], r: [90, 0, 0], s: 1.1 });
        patient(c, t, 'worried');
      } },
  };

  function patient(c, t, face) {                                                   // in bed: propped up, a hand on his chest
    const g = c.cast.grown, S1 = g.S, p = lie(g, [-0.42, 4.9], H.bed.yaw, H.bed.top, { raise: 24 }), br = 0.03 * Math.sin(t * 3.2);
    p.face = face; p.head = [10 * Math.sin(t * 1.3), 18, 0]; p.aL = { to: [p.p[0] + 0.25 * S1, p.p[1] + (0.62 + br) * S1, p.p[2] + 0.1 * S1], pole: [1, 0.2, 0.6], hand: [0, -90, 0] };
    p.lR = { to: [p.p[0] - 0.55 * S1, H.bed.top + 0.42 * S1, p.p[2] + 1.75 * S1], pole: [-0.2, 1, 0], foot: [-12, H.bed.yaw - 6, 0] };
    put(g, face === 'sweat' ? tremble(p, t, 0.12) : p, t, 0.8);
  }

  // things that happen once and leave a mark, with the time they happen
  const events = [{ set: 'clinic', kind: 'flash', t: tLand, at: [REST[0], 0.25, REST[2]], size: 1.5, color: [3.2, 2.8, 1.8], life: 0.14 }];
  return { shots, events };
}
