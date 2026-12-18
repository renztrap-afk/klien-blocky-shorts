# Camera

The rule of the style: **the camera never stops.** Every shot moves from its first frame to its last, and the move
means something: closer as tension rises, down to the thing that fell, round to the face that reacts.

## A camera

```js
{ p: [x, y, z], yaw, pitch, roll,   // radians; yaw 0 looks along -z
  f: 1500,                           // focal length in pixels of the 1080 x 1920 frame
  aperture: 0.06,                    // lens radius in studs: how soft the out-of-focus parts are
  focus: 20 }                        // distance to the sharp plane
```

You rarely write angles. `aim(from, to, f, rollDegrees, { aperture })` points a camera at a place and focuses on it.

| Lens `f` | Look | Used for (numbers from the film this came from) |
|---|---|---|
| 950-1200 | wide; lines bend, rooms feel big, near things loom | action close to the lens, overhead views (1111-1207) |
| 1250-1500 | normal | most shots (1238-1473) |
| 1900-2100 | long; flat, calm, background pulled close | the opening view across the room (2030-2110) |

How much fits: at distance d the frame is d x 1920 / f studs tall and d x 1080 / f wide. A standing adult is about
6.5 tall. So at f 1500, an adult fills the height from 5 studs away, and a head-and-shoulders close-up is 3 away.

| Aperture | Look |
|---|---|
| 0.035-0.05 | nearly everything sharp: wide action |
| 0.06-0.09 | the subject sharp, the room soft: the default |
| 0.10-0.12 | very shallow: close-ups, an object in the foreground |

The lens also curves the picture slightly (`k: 0.2224`, like a phone's wide lens). Set a shot's `k: 0` for straight
lines.

## Moves (`src/camera.js`)

```js
// a path through keys: the camera glides through every key without stopping, and never swings past one
cam: t => hh(path(t, [
  [s.t0, aim([-6.6, 3.6, 14.2], [-2.2, 3.9, 7.4], 1300, 1.5)],
  [tDrop, aim([-5.6, 2.4, 13.0], [-5.6, 2.6, 6.6], 1300, 0.4)],
  [s.t1, aim([-4.4, 0.85, 11.0], [-9.0, 0.25, 0.3], 1380, -1.4)],
]), t, 1.2)

// or one eased move: mix() every number between a start and an end
cam: t => { const u = ease.out((t - s.t0) / s.dur);
  return hh(aim([mix(-8.6, -7.9, u), mix(4.2, 4.45, u), mix(12.8, 11.8, u)], head, mix(1480, 1560, u), mix(2.5, -1.5, u)), t, 1.6); }
```

| Helper | Does |
|---|---|
| `aim(from, to, f, roll, extra)` | a camera at `from` looking at `to`, focused on it |
| `orbit(centre, radius, angle, height, f)` | a camera on a circle round a point (angle in degrees) |
| `path(t, [[time, cam], ...])` | one smooth curve through the keys |
| `shift(cam, dx, dy, dz, extra)` | the same camera, moved |
| `hh(cam, t, amount)` | hand-held life: 0.6 calm, 1.2 normal, 1.6-1.8 tense or running |
| `hit(cam, t, t0, strength)` | a jolt at `t0` that settles in half a second: 0.35 a small landing, 0.55 a shove, 1 a crash |
| `pull(near, far, k)` | a focus distance moving from `near` to `far` as k goes 0 to 1 |
| `ease.io / out / in / back / ioq / lin` | how a 0-to-1 move is paced (`back` overshoots and settles) |
| `whipIn`, `whiteOut` | the blurred rush that opens a film and the white-out before the ending (both automatic) |

Typical amounts in a 1.5-second shot: a push-in of 1 to 4 studs, a rise or drop of 0.3 to 2, a lens change of 5%
(1500 to 1580), a roll creeping 2 or 3 degrees (start at +1.5, end at -1). Small, steady and never zero.

## The moves the style uses

| Move | How | When |
|---|---|---|
| Push-in with a roll creep | eased `mix` toward the subject, roll 2.5 to -1.5 | a face thinking, the default |
| Long-lens drift | f 2000+, moving 6 to 8 studs closer from far away | the opening |
| Drop to the floor | `path` from chest height to y about 0.9, aimed past the object | something falls |
| Lead or follow | the camera moves the way the person does, at their speed | walking, running |
| Swing | `path` with two aims 0.4 s apart | from the patient to the doctor; reveals |
| Rack focus | `c.focus = pull(a, b, ease.io((t - t0) / 0.5))` | from a person to the thing they dropped |
| Impact | `hit(cam, t, tHit, 0.35)` on the word | landings, slams |

Shutter: `shutter: 1 / 80` by default, `1 / 60` for a soft opening, `1 / 50` for running. Blur comes from real motion
during the shutter, so a fast move blurs by itself.

## Composing for a phone

- Captions cover 66% to 77% of the way down (y 1270-1470). Faces go above; hands and props above or below.
- The subject's eyes sit in the upper third.
- Check the line from the camera to the face: a raised arm, another person or a bed in between hides it. Move the
  camera to the other side or raise it.
- Keep the camera out of furniture: not inside the glass table (x -2.9 to 2.7, z 10.9 to 13.7, under y 2.3), not
  inside the couch, not through a wall (the clinic's right wall is x 10.85).
- Depth in every shot: something near and soft, the subject sharp, something bright behind (a window, a lamp).

## Learning a camera from footage

`tools/solve-camera.mjs` finds where a real camera stood from points you can name in its frame (the corners of a
window, a table, a door). Give it 6 or more points per frame and it returns `{ p, yaw, pitch, roll, f }` in this
film's own form, plus any size you did not know and the lens curvature. A good solve ends under about 8 pixels of
error; the solves behind this skill's sets ended at 3 to 9. Run `--selftest` to see it work, and read the comment at
the top of the tool for the file format. `--grab video.mp4 1.35 3.75` saves frames to pick points on.

`tools/compare.mjs <film> --ref video.mp4` then puts a reference beside your film at the same moments. Use both to
learn how a shot was framed and how far the camera travelled, then stage your own shot.
