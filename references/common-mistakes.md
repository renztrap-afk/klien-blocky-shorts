# Common mistakes

## In the picture

| You see | Cause | Fix |
|---|---|---|
| A huge blurred shape or stripes across the frame | the camera is inside furniture or right against someone | move it: the glass table fills x -2.9 to 2.7, z 10.9 to 13.7 under y 2.3; keep 3 studs from a walking person |
| A dark brown or black frame | the camera is outside the room or in a wall | clinic walls: x 10.85, z 0 and z 34; hospital: x -21.6 and 22, z 0 and 40 |
| Arms crossed over the chest or face | hand targets closer together than the shoulders, or a wrong `pole` | spread the targets, or point `pole` down and out; from a low camera, lower the hands |
| A raised arm hides the face | the near arm is the one raised | raise the far arm, or move the camera to the other shoulder |
| Someone floats or sinks | the torso height does not match their size | use `stand`/`sit`/`lie` with the person (they read `S`); in the hospital pass `ground: H.floor` |
| A sitter's legs go through the seat | the seat is deeper than their thighs | sit them at the front edge (`edge` defaults to knee length) or let the helper lay the legs flat |
| Feet point the wrong way | no `foot` on an IK leg | `foot: [0, yaw, 0]` for a planted foot |
| A person is a tiny figure | lens too wide for the distance | frame height = distance x 1920 / f; move in or use a longer lens |
| A person is cut in half by the frame edge | aim point at their feet or over their head | aim at the chest (y about 3.4 x S) or the head |
| The subject is under the captions | composed for the middle of the frame | aim lower or higher so they sit above y 1270 |
| Somebody outside is black | not listed in `outdoor`, or no light reaches them | `outdoor: ['name']`, and a `key` when looking out from inside |
| A flat grey face | lit only from above | turn them toward the camera side or add a `key` |
| The camera lurches past its target | keys too far apart in too little time | `path` already refuses to overshoot; if it still feels wrong, add a key halfway |
| Nothing moves in a still shot | a fixed `aim` | ease every number with `mix(a, b, u)` and wrap in `hh` |
| A prop is missing | not placed this frame | `place(...)` or `hold(...)` every frame it should be seen; props reset each frame |
| A prop is the wrong size in the hospital | world scale | `place` scales props with the set; a held prop scales with the hand. Pass `s` to adjust |
| Hair pokes through, or the scalp shows | a custom head shape | change `head` back toward the build's, or pick another style |

## In the timing

| You see | Cause | Fix |
|---|---|---|
| "word X does not match the script" | the cues and the script differ | make `cues` contain exactly the script's words, in order |
| "audio/words.json has N words but the script has M" | the script changed after the voice | run `tools/voice.mjs` again, then `tools/sound.mjs` |
| An action happens off its word | a fixed number of seconds | use `s.word('...')`, `s.t0`, `s.at(0.5)` |
| A sound is late or early | the mix is older than the voice | run `tools/sound.mjs` again |
| Captions drift on a recording | estimated word times | install whisper, or use an engine that gives times |
| "the word X is not in this shot" | `s.word` looks only inside that shot's captions | use `T.word('x')` for any word of the film, or move the shot marker |
| The film is on "draft timing" | no `audio/words.json` | fine for building pictures; make the voice before judging pace |

## In the code

| Symptom | Cause | Fix |
|---|---|---|
| The page shows "This film has a problem" | an error in a film file; the message names it | fix that line; the preview reloads |
| A frame differs between preview and render | state kept between frames, or `Math.random()`/`Date.now()` in `cam`/`act` | compute everything from `t`; for randomness use a seeded `rng` |
| Chunk seams flicker | the same: a frame that depends on which frame was drawn before | as above |
| "no shot named", "no part", "no face named" | a typo; the message lists the valid names | use one from the list |
| A fixed time like `t > 3.2` | timings change with every voice | times come from the shot: `t > s.word('kept')` |

## On the computer

| Symptom | Cause | Fix |
|---|---|---|
| Stills take many seconds each; the tools warn about software drawing | the browser is not using the graphics card | update the graphics driver; on a laptop give the browser the fast graphics card; on Linux try `BLOCKY_GPU_FLAGS="--use-angle=vulkan"` |
| "No browser would start" | the first browser found cannot run headless here | install Google Chrome, or set `BLOCKY_BROWSER` to another browser's program |
| "The browser driver is not installed" | `npm install` not run | run it in the skill folder |
| "ffmpeg was not found" | not installed or not on the PATH | install it and open a new terminal, or set `FFMPEG` |
| A render with two browsers fails or crawls | the graphics card is out of memory | `node render.js` (one browser) |
| The render stops halfway | anything | run `node render.js` again: finished chunks are kept |
| The MP4 is silent | no `audio/mix.wav` | make the voice and the sound, run `node render.js` again (the picture is kept) |

## In the process

- Rendering to check a pose. A still shows the same pixels in a quarter second.
- Writing all the shots before looking at one. Take stills after the first shot; the same mistakes repeat otherwise.
- Tuning a film on draft timing and then voicing it. Voice early, once the script is settled.
- Copying a reference's script, captions or shot list. Study it, then write and stage your own.
- Saying it is done without having looked at the stills.
