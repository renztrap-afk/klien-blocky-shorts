# Characters

Contents: the body · describing a person · hair · faces · poses · pose helpers · hands and props · acting

## The body

Sizes are in studs (a stud is about 28 cm). A person faces +z; their left is +x. Before scaling:

| Part | Size |
|---|---|
| Torso | 2 wide, 2 tall, 1 deep; its centre is the person's position `p` |
| Head | about 1.3 wide and 1.2 tall, sitting 1.04 above the torso centre: a big head on a small body |
| Arms | 1.40 long, shoulders 1.40 out and 0.60 up from the torso centre; they bend in a smooth arc, no hard elbow |
| Legs | 1.74 long, hips 0.94 below the torso centre and 0.49 out |
| Standing | torso centre 2.98 above the floor; ankles (the leg's reach target) 0.34 above it |

Everything is multiplied by the person's size `S` = their own scale x the set's scale (the hospital is built 1.4 times
larger, so people there are scaled up by 1.4). Read it at run time as `c.cast.boy.S`.

## Describing a person (`film/people.js`)

```js
boy: { build: 'kid', skin: '#b4613f', hair: { style: 'messy', color: '#23150e' },
       top: { kind: 'tee', color: '#c8281e', stripe: '#f4f1ea' }, pants: 'jeans', shoes: 'white' },
man: { build: 'big', scale: 1.28, skin: '#e9c7a0', hair: { style: 'sides', color: '#d9d9d6' },
       face: { glasses: true, moustache: '#e3e2de' }, top: { kind: 'shirt', color: '#c9b48a' },
       pants: { kind: 'plain', color: '#5b4632', crease: true }, shoes: 'brown' },
```

| Field | Values |
|---|---|
| `build` | `adult` (scale 1.30), `big` (1.34, larger head), `teen` (1.10), `kid` (0.92), `small` (0.84). `scale` overrides the size. |
| `skin` | any colour. The film used `#b4613f` and `#e9c7a0`. |
| `top` | `tee` (`color`, `stripe`), `shirt` (`color`, `sleeves: 'short'`), `hoodie`, `coat` (white coat or jacket: `color`, `shirt`, `tie`, `pens`), `tank`, `vest` (`color`, `trim`, `panel`), `plaid`, `denim` (`inner`), `jacket`, `gown` |
| `pants` | `jeans` (`color`), or `{ kind: 'plain', color, crease, denim, rips, cuff }` |
| `shoes` | `white black brown orange teal jet`, or `{ color: '#...', sole: '#...' }` |
| `face` | extras on every expression: `glasses: true`, `moustache: '#colour'` |
| `head` | `{ w, d, h, n, r }` to reshape the head (n = how square: 2.5 round, 3.4 boxy) |

Clothes are painted on canvases at load: folds, seams, collars, pockets, a cloth bump. To add an outfit, add a
painter to `TOPS` or `PANTS` in `src/cast.js`; the torso canvas is 2048 x 700 (x = 0 and 2048 are the back centre,
1024 the front), the limb canvas 1280 x 640 (y = 0 is the shoulder or hip).

Tell people apart at a glance: different heights, different top colours, different hair. Blocky faces are similar, so
silhouette and colour do the work.

## Hair

Built in code, shaped to the head: `bald buzz short messy swoop curly afro long bun sides`.
`{ style: 'curly', color: '#3b2314', seed: 4, size: 1.2 }` (seed changes the locks; size is for curly and afro).
A hat: `hat: 'beanie'` or `{ kind: 'beanie', color: '#15191c' }`.

Your own hair or hat model (one you made or may use):

```js
hair: { file: 'assets/hair/mine.glb', fit: 1.15, y: 0.05, color: '#402010' }
```
`fit` = its width as a multiple of the head's, `y` raises it, `color` repaints it (leave out to keep its texture).
The model is centred on the head, so model it around a head-sized box. Do not put models from game catalogs or other
creators into a film you publish unless their licence allows it.

## Faces

A face is a drawing swapped per pose: `face: 'smile'`.

| Mood | Faces |
|---|---|
| Calm | `neutral`, `deadpan`, `smile`, `smirk`, `sideeye` |
| Happy | `grin`, `beam`, `laugh`, `laughshut` |
| Alarm | `wide`, `worried`, `sweat`, `scream` |
| Hurt, sad | `pain`, `grit`, `cry`, `sad` |
| Anger | `angry`, `grit` |

Change the face on the word that changes the feeling. Add a face by adding a drawing function to `FACES` in
`src/faces.js` (units are head widths, origin at the face centre, y down).

## Poses

A pose is a plain object; `person.pose(pose)` applies it. Angles are degrees, positions are world studs.

```js
{ p: [x, y, z],                 // torso centre
  r: [yaw, pitch, roll],        // yaw 0 faces +z, 90 faces +x; pitch + leans forward (-90 = lying on the back)
  head: [yaw, pitch, roll],     // relative to the body; pitch + looks down.  Or  look: [x, y, z]  (a world point)
  aL: { to: [x, y, z], pole: [x, y, z], hand: [x, y, z] },   // left arm reaches for a point (the wrist)
  aR: { fk: [x, y, z], bend: 20 },                           // or plain angles: x - = forward, z = out
  lL: { to: [x, y, z], pole: [x, y, z], foot: [pitch, yaw, roll] },   // left leg: ankle target, knee direction
  face: 'smile' }
```

- `to` is where the wrist or ankle goes; the limb bends to reach it (and stretches no further than its length).
- `pole` is the world direction the elbow or knee points. Elbows down and back: `[0, -1, -1]`. Knees forward: the way
  the person faces. A wrong pole is why an arm crosses the chest or a knee bends sideways.
- `foot` is in world degrees; pitch + points the toes down. Give it for every planted foot or it follows the shin.
- A limb you leave out hangs straight.

## Pose helpers (`src/poses.js`)

Each returns a pose you then change. `who` is the person (for their size).

| Helper | Gives |
|---|---|
| `stand(who, [x, z], yaw, { ground, stance, lean })` | standing, arms relaxed |
| `walk(who, [x, z], yaw, phase)` / `run(...)` | a step cycle: `phase` in radians, one turn = two steps. Move `[x, z]` yourself: about 1.1 S per radian walking, 1.6 S running |
| `sit(who, [x, z], yaw, seatY, { edge, swing, lean })` | sitting: feet on the floor if they reach, hanging if not (`swing` kicks them), flat on a deep seat |
| `crouch(who, [x, z], yaw)` | down on hands and feet |
| `lie(who, [x, z], yaw, surfaceY, { raise, knees })` | on the back; yaw = direction from head to feet; `raise` props the chest up |
| `reach(pose, 'R', [x, y, z])`, `lookAt(pose, [x, y, z])` | one arm to a point; the head to a point |
| `with_(pose, { face: 'wide' })`, `tremble(pose, t, 0.3)` | a changed copy; a shiver |
| `keys(t, [[time, pose], [time, pose, ease.back]])` | blend between poses over time |
| `put(person, pose, t, life)` | apply the pose with breathing and small weight shifts (life 1 = normal, 0.4 for someone running) |
| `ahead(x, z, yaw, forward, left)`, `facing(from, to)` | a point relative to someone; the yaw that turns one point toward another |

Always place people with `put`, not `pose`, so nobody is a statue.

## Hands and props

Hands are open claws; a thing sits in the curl about 0.45 below the wrist.

```js
c.cast.boy.hold('R', c.props.wallet, { p: [0, -0.5, 0.2], r: [80, 0, 0], s: 1.1 });   // in a hand
place(c.props.wallet, [x, y, z], [rx, ry, rz], 1);                                      // in the world
```
Props are listed in `film/people.js`: `wallet phone mug book box ball note envelope clipboard coin`, or a model
`{ file: 'assets/models/x.glb', size: 1 }`, or a function `THREE => Object3D`. They are chunky on purpose: hands are
big and the picture is small. A prop not placed or held in a frame is hidden in that frame.
`person.handAt('R')` gives a hand's world position (for an effect or another person's reach).

## Acting

- One clear action per shot, timed to its word: `ease.back((t - s.word('same')) / 0.3)` makes a 0.3 s move that
  overshoots and settles, starting on the word.
- Anticipate and settle: the head turns before the body; a hand arrives, overshoots a little, rests.
- Background people keep living: a swinging foot, a head following the action.
- Reactions sell the story. Cut to, or keep in frame, the face that feels what just happened.
- Check a raised arm does not cover the face from the camera's side; use the far arm or lower the hand.
