# Lighting

## How it works

There is no baked light and no ray tracer. Each frame is the average of many ordinary renders (56 for the final
picture). Every one of those renders uses:

- four shadowed spot lights, placed by the set's `lightSample(i, n)` at a different spot each time: a random point on
  a ceiling panel, on the window, on the storefront opening, plus two "bounce" lights;
- a different point on the lens (depth of field), instant in the shutter (motion blur) and sub-pixel offset.

Averaged, the point lights become area lights: shadows are soft where the lamp is big and near, contact shadows stay
crisp. The bounce lights come from tracing photons through the set when it loads (`traceVPLs`): where light from the
lamps and windows lands, a small coloured emitter is left, so a red shirt near a white wall tints it and the room is
never black in the corners. Sample `i` always uses the same random numbers, so there is no noise and no flicker.

Numbers from the clinic (`src/clinic.js`), as a guide for a new set:

| Source | Light (r, g, b flux) | Notes |
|---|---|---|
| Ceiling panels (8) | 3900, 3960, 4080 | the main light: cool white from above |
| Window | 700, 760, 860 | sky, slightly blue |
| Open storefront | 1700, 1800, 1960 | the brightest daylight in the room |
| Front fill | 2150, 2110, 2040 | a soft source behind the usual camera side, so faces are not flat grey |
| Bounce lights | 360 traced, 3 bounces | diffuse only (their highlights would sparkle) |
| Ambient | 0.062, 0.061, 0.060 | a floor under the shadows, nothing more |

Hospital: a warm ceiling panel (2780, 2700, 2540), the bedside lamp (130, 82, 40, strong close up), soft daylight
from the left (900, 960, 1050), 320 bounce lights, ambient 0.085.

Other parts of the look: spot lights fall off like flat emitters (cosine times a softened inverse square); the room's
reflection map is used for reflections only (its diffuse part is cut to 10% indoors, full for `outdoor` people);
glossy floors, the glass table and the window are real planar mirrors, blurred a little and smudged; a filmic tone
curve with a long shoulder; bloom on the brightest parts only.

## What you control per shot

| Setting | Effect |
|---|---|
| `key: { to, from, color, size, angle }` | an extra soft lamp aimed at a point. Use it when the room's light misses someone: a person outside seen through the window, a face turned away from the panels. Default colour 1750, 1700, 1600; raise to 3000+ for a strong key |
| `light: 0.8` | dim or brighten the set's main light |
| `sky: 1.2` | clinic: the sky seen through the glass |
| `lamp: 0` | hospital: bedside lamp off |
| `outdoor: ['name']` | that person is lit by the sky |
| `grade: { expo, sat, con, gam, tint, lift, vig, bloom, bloomTh }` | exposure, saturation, contrast, gamma, colour tint, lifted blacks, vignette, bloom amount and threshold |
| `mirrors: [...]` | which glossy surfaces reflect |
| `post: t => ({ white, flash: [r, g, b, amount], zoomBlur })` | a white-out, a colour flash, a zoom blur, over time |

The sets' own grades, as starting points:

| Look | expo | sat | con | vig | bloom | Also |
|---|---|---|---|---|---|---|
| Clinic room | 1.0 | 1.08 | 1.13 | 0.20 | 0.05 above 1.4 | blacks lifted by -0.02 (deeper) |
| Street | 1.0 | 1.08 | 1.14 | 0.22 | 0.04 above 1.6 | |
| Hospital | 0.98 | 1.08 | 1.13 | 0.22 | 0.05 above 1.6 | a slightly warm tint 1.01, 1.0, 0.985 |

## Fixing a shot

| Problem | Do |
|---|---|
| A face is dark | turn the person toward the camera side, or add a `key` aimed at the head from above the camera |
| Someone outside is a silhouette | add them to `outdoor`; in room mode also give a `key` aimed at them |
| The shot is flat | move the camera so a window or lamp is behind the subject and add a `key` from the side |
| Too bright or washed out | `grade: { ...G, expo: 0.9 }`, or `light: 0.85` |
| Reflections missing on the floor | add `'floor'` to `mirrors` |
| Grain or banding in a still | you are looking at preview quality; take the still at 48 samples or more |
| Shadows look hard | fewer than about 24 samples; the final render uses 56 |

Samples: 6 at half size while the preview plays, 48 when it pauses, 56 for the render (`SAMPLES=` changes it; 32 is a
fair fast render, above 64 you will not see a difference).
