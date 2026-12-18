# Sets

Contents: the clinic · the street · the hospital · what a shot may ask of a set · events · building a new set

All positions are studs (about 28 cm). y is up. Import the numbers instead of retyping them:
`import { G } from '../src/clinic.js'` and `import { H } from '../src/hospital.js'`.

## The clinic waiting room (`set: 'clinic'`)

x runs along the window wall (0 = the middle of the window), z runs from that wall into the room. The floor is y = 0.

| Thing | Where |
|---|---|
| Room | x from -36 to 10.85 (the right wall), z from 0 (window wall) to 34, ceiling 16.8 |
| Window | x -5.37 to 5.37, up to y 9.62, in the wall at z = 0. The street is behind it |
| Open storefront | x -27 to -11.41, up to y 9.4: the way out to the street |
| Long couch (blue) | x -8.52 to 8.54, z 0.55 to 4.58. Seat top y 2.04, arms 2.86, back 3.99. People sit facing +z |
| Second couch `sofa2` | against the right wall from z 13.91, facing -x. Can be hidden |
| Glass table | x -2.92 to 2.68, z 10.94 to 13.66, top y 2.22. A camera must not sit inside it |
| Door | in the right wall, z 8.43 to 13.73, 8.25 high |
| Ceiling lights | eight panels at y 14.5, x 3.2 and -12.5, z 3.4, 12.4, 21.4, 30 |
| Dressing | skirting, two pictures and plants on the right wall, magazines and a mug on the table, dust in the light |

Where things happen well:
- On the long couch: sit at z = 4.58 - 0.9 x S so the knees reach the edge (`sit(who, [x, G.couch.z1 - 0.9 * S], 0, G.couch.seat)`).
- The open floor between the couch and the table (z 5 to 10) and left of the table (x under -3.5).
- The establishing view: a long lens (f 1900-2100) from z 24 to 31 looking at the couch, the window bright behind.
- Close-ups looking back at the window have the street as a soft, bright background: good depth.

Mirrors (glossy reflections) a shot can turn on: `floor`, `table`, `shelf` (the table's lower shelf), `window`.
Default `['floor', 'table']`. Each one costs a second render of the scene per sample, so use `window` only when the
glass is in the shot.

## The street (`set: 'clinic', mode: 'street'`)

The same place seen from outside. z is negative out here.

| Thing | Where |
|---|---|
| Building front | blue stucco wall at z = -0.86, 17 high; the window and the open storefront as above |
| Pavement and road | z from -0.86 down to -40; parking lines near z -18 |
| Car `car1` | a grey SUV, 17.4 long, centred at x -3.3, z -12.2, pointing along x. A second one at x 2.3, z -28.5 |
| Sky light | strongest around x -22, z -6 (in front of the storefront): stage outdoor action there |

List everyone who stands outside in `outdoor: ['boy', 'man']` so they take the sky's light, not the room's.
In street mode the room is still there: you see its lit inside through the storefront and window.
Looking out from inside (room mode) at someone on the pavement works too: list them in `outdoor` and give them a
`key` light, because the room's lights do not reach them.

## The hospital room (`set: 'hospital'`)

The floor is y = -1 (`H.floor`). The headwall is z = 0; the room runs to z = 40 and from x -21.6 to 22; ceiling 20.
It is built 1.4 times larger than the clinic, so people are scaled by 1.4 here (`personScale`): give `ground: H.floor`
to `stand`/`walk`, and read sizes from `c.cast.name.S`.

| Thing | Where |
|---|---|
| Bed | centred on x -0.8, from z 0.65 to 13.5, turned 6 degrees (`H.bed.yaw`). Mattress top y 4.62, half-width 3.7. Pillow at z 0.45 to 3 |
| Night stand and lamp | x 5.05 to 9.35, z up to 3.15, top y 4.53; the lit lamp shade at (7.0, 8.0, 1.5) |
| Chair | at (10.6, 4.2), turned toward the bed, seat y 2.1 |
| Steel trolley | at (-8.4, 3.4), top about y 4.5 |
| Headwall | orange wood to y 6.45, pale panel with sockets to 12.45, a green canopy with a strip light above the bed |

- In bed: `lie(who, [-0.42, 4.75], H.bed.yaw, H.bed.top, { raise: 12 })` puts the head on the pillow.
- A visitor or doctor stands beside the bed past the night stand: x about 4.9, z 5 to 8, facing the patient.
- Cameras: high over the foot of the bed looking down its length (f 1400-1500); or above the pillow for a face; or
  across the bed at someone standing on the far side (keep the camera above y 8 so the person in bed does not cover them).
- Mirror: `floor` (dark glossy tiles). `lamp: 0` turns the bedside lamp off.

## What a shot may ask of a set

```js
drops: { set: 'clinic', cam, act,
  mode: 'street',                         // clinic only: 'room' (default) or 'street'
  outdoor: ['man'],                       // people in daylight
  hide: ['sofa2'],                        // clinic parts: sofa2, car1, glass
  move: { car1: [4.4, 0, 0] },            // shift a part by this much for the shot
  key: { to: [x, y, z], from: [x, y, z], color: [1750, 1700, 1600], size: 3, angle: 0.62 },   // an extra soft lamp
  light: 1,                               // the main light's strength (0.8 dimmer, 1.2 brighter)
  sky: 1.2,                               // clinic: the sky's brightness through the glass
  mirrors: ['floor', 'table', 'window'],
  grade: { expo: 1, sat: 1.08, con: 1.13, vig: 0.2, bloom: 0.05, bloomTh: 1.4, lift: [-0.02, -0.02, -0.02], tint: [1, 1, 1] },
  shutter: 1 / 60,                        // motion blur: 1/80 default, 1/50 for fast action, 0 for none
  k: 0.2224,                              // lens curvature (0 = straight lines)
  sizes: { boy: 0.9 },                    // per-person size tweak for this shot
  noEvents: true,                         // ignore the film's events (a flashback to before the window broke)
  dust: false,                            // clinic: no dust specks
  post: t => ({ white: 0, flash: [r, g, b, amount], zoomBlur: 0 }),
}
```

These settings replace the old habit of testing a shot's name in the set's code: a set never needs to know which
shot it is in.

## Events: things that happen once and leave a mark

Listed once, in `build()`'s return value, with the time they happen. Because each is a pure function of time, every
later shot shows the result without being told.

```js
return { shots, events: [
  { set: 'clinic', kind: 'shatter', t: S('crash').word('smashed'), from: [3.2, 5.0] },   // the window breaks; glass stays on the couch and floor
  { set: 'clinic', kind: 'burst', t: tHit, at: [5.4, 3.5, 1.6], n: 26, shape: 'lump', color: '#fbfaf8', size: 0.1, speed: 4, up: 3 },
  { set: 'clinic', kind: 'flash', t: tLand, at: [x, y, z], size: 1.5, color: [3.2, 2.8, 1.8], life: 0.14, lights: [x, y, z] },
] };
```

| Kind | What it does |
|---|---|
| `burst` | `n` bits fly from a fixed point, fall (gravity 30 studs/s²) and stay on `ground` (or vanish with `stay: false`). `shape`: `lump chip ball paper coin`. `dir: [x, y, z]` pushes them one way |
| `flash` | a bright star for `life` seconds (a glint, a spark, a camera flash). `at` may be a function `(t, c) => point`. `lights` = a point it lights up while it lasts |
| `shatter` | clinic only: the window bursts into the room from the point `from: [x, y]` |

Pair an impact with the camera: `hit(cam, t, tHit, 0.35)` and a `boom` or `drop` sound cue on the same word.

## Building a new set

A set is a function `async engine => set`. Study `src/hospital.js` (the shorter one). It must give:

| Property | What |
|---|---|
| `scene` | a `THREE.Scene` with the geometry |
| `lights` | `Engine.addLights(scene, { far })`: the fixed group of four shadowed spot lights the engine drives |
| `lightSample(i, n)` | for sample `i` of `n`: `{ spots: [up to 4 of { p, d, c, a, soft }], amb: [r, g, b] }`: where the light comes from this time. Averaged over the samples this is what makes soft shadows (see `lighting.md`) |
| `mirrors` | `[{ name, y, hide: [meshes], u: mirrorMaterial(material, { y, f0, rough }) }]` for glossy flat surfaces |
| `env` | an environment map for reflections on skin and plastic |
| `personScale`, `stage` | how much people are scaled here; a clear spot for the cast turntable: `{ at: [x, z], ground, room }` |
| `enter(shot, c)`, `update(t, shot, c)` | optional: read the shot's settings; run effects (`makeFx(scene)`) |
| `grades`, `mirrorsFor(shot)` | optional defaults |

Use `src/kit.js` to build (`box` with rounded edges, `quiltBox` for cushions, `tileTex`, `loadTex`, `bake` to merge
static parts). Trace bounce light with `traceVPLs(meshes, sources, { count: 320, bounces: 3 })`.
Register it: `return { shots, events, sets: { kitchen: makeKitchen } }` from `film/shots.js`.

What makes a set look real here: rounded edges on everything (`rad: 0.03` or more), a texture or drawn pattern on
every large surface, a glossy floor with a mirror, light that comes from visible lamps and windows, and small
dressing in the corners (skirting, frames, plants, things on tables). Use CC0 textures (Poly Haven, ambientCG) and
list them in the film's credits file.
