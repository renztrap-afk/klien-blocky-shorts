# klien-blocky-shorts

A Claude skill that makes vertical story Shorts with blocky people, written as code and rendered on your own computer.

- **1080 x 1920, 60 fps**, with narration, captions, music and sound effects.
- **Blocky, Roblox-like people** with bendy limbs, claw hands and drawn cartoon faces. Clothes and hair are made in code.
- **Detailed sets** (a clinic waiting room with the street outside, and a hospital room) with soft bounced light, glossy
  floor reflections, depth of field and motion blur.
- **A camera that never stops**, and two-line captions: a white lead-in over an ALL-CAPS coloured keyword.

You tell Claude the story. Claude writes the script, the captions, the cast and every shot as three.js code, checks
its own stills, and gives you a preview in your browser and then an MP4.

![Stills from "He covered his sons"](docs/example-covered-his-sons.jpg)

*Stills from "He covered his sons", the 28-second film this skill was made from. That film retells a Short by another
creator, so its script, caption text and voice are not in this repository, and the boys' hair in it came from the
Roblox catalog. The skill makes hair in code instead, and ships the demo below. Credits: [THIRD_PARTY.md](THIRD_PARTY.md).*

![Stills from the demo film](docs/demo-stills.jpg)

The demo film in `template/` is a 10-second made-up story, "The wallet". It is fiction.

This project is not affiliated with Roblox. See [THIRD_PARTY.md](THIRD_PARTY.md).

## Requirements

| You need | Why | Get it |
|---|---|---|
| **Node.js 20 or newer** | runs the tools | https://nodejs.org |
| **ffmpeg** | makes the MP4 and the sound mix | Windows: `winget install Gyan.FFmpeg` · Mac: `brew install ffmpeg` · Linux: `sudo apt install ffmpeg` |
| **Google Chrome or Microsoft Edge** | draws the frames | you probably have one |
| **A graphics card** | each frame is 56 full renders | any dedicated card from the last few years; integrated graphics work but are slow |
| **Claude** with skills (Claude Code, or the Claude desktop app) | writes the film | |

Optional, for a better voice: `pip install edge-tts` (natural online voices; your script is sent to Microsoft's
speech service), `pip install openai-whisper` (exact word times for your own recordings).

About 60 MB of disk for the skill, and 25 MB for each film.

## Install

```
git clone https://github.com/renztrap-afk/klien-blocky-shorts "$HOME/.claude/skills/klien-blocky-shorts"
cd "$HOME/.claude/skills/klien-blocky-shorts"
npm install
node tools/check-setup.mjs
```

These lines work as written in PowerShell, bash and zsh.

`npm install` adds one thing, the browser driver (puppeteer-core). It does not download a browser.
`check-setup` tells you what is missing, draws one test frame, and says how long a render takes on your computer.

To use the skill in one project only, clone it into that project's `.claude/skills/` folder instead.

## Quick start

**With Claude:** open Claude Code and say what you want:

> Make a blocky short about a girl who finds a lost dog outside a clinic and waits with it until the owner comes back.

Or paste the brief from [PROMPT.md](PROMPT.md) with the blanks filled in.

**By hand,** to see the demo work first (run these in the skill folder):

```
node tools/new-film.mjs "$HOME/blocky-films/my-first"
node tools/preview.mjs "$HOME/blocky-films/my-first"     # opens in your browser: Space plays it. Ctrl+C stops the tool
node tools/voice.mjs "$HOME/blocky-films/my-first"       # narration and the time of every word
node tools/sound.mjs "$HOME/blocky-films/my-first"       # music and sound effects, mixed with the voice
node tools/stills.mjs "$HOME/blocky-films/my-first"      # one still of every shot, in the film's stills folder
cd "$HOME/blocky-films/my-first"
node render.js                                           # the MP4: render/my-first.mp4
```

The 10-second demo is about 620 frames. At 0.27 seconds a frame (measured on an RTX 4060) its render takes about
3 minutes.

## What is in a film

`new-film` copies the demo into a folder of your own. Three files are the film; change them to make yours:

| File | Holds |
|---|---|
| `film/story.js` | what the narrator says, how it is cut into captions, where the picture cuts, the sound cues, the ending card |
| `film/people.js` | the cast (build, skin, hair, clothes, face extras) and the props |
| `film/shots.js` | for every shot: which set, the camera move, the acting |

The rest of the folder is the engine (`src/`), the textures, font and car (`assets/`), three.js (`vendor/`) and
`render.js`. A film keeps its own copy, so it still works if the skill changes later.

The voice sets the timing. `tools/voice.mjs` writes the time of every word; captions, cuts, sound and the film's
length all follow. Change the script, run voice and sound again, and everything is back in sync.

## The tools

All are run as `node tools/<name>.mjs <film folder>`.

| Tool | Does |
|---|---|
| `check-setup.mjs` | checks Node, ffmpeg, the browser, the graphics card and the voices; times a frame |
| `new-film.mjs <folder> --title "..."` | starts a film from the demo |
| `preview.mjs` | plays the film in your browser with sound; reloads when you change a file |
| `stills.mjs` | stills of every shot and a contact sheet. `--per 3`, `--shot name`, `--t 1.5,4`, `--cast` |
| `voice.mjs` | the narration and word times: your computer's voice, `--engine edge`, or `--file your-recording.wav` |
| `sound.mjs` | music and sound effects made in code, mixed with the voice to -16 LUFS |
| `compare.mjs --ref video.mp4` | a reference video and your film side by side at the same moments |
| `solve-camera.mjs problem.json` | finds where a real camera stood from points in its picture |

In the film folder: `node render.js` (the MP4), `PREVIEW=1 node render.js` (a fast half-size pass),
`ONLY=2,3 node render.js` (redraw two-second chunks 2 and 3 after a fix), `node render.js 2` (two browsers at once, if
your graphics card has 8 GB or more).

## How it looks this good in a browser

Each frame is the average of 56 complete renders. Every one uses a different point on the lens, a different instant
inside the shutter, a different sub-pixel offset and a different small group of shadowed lights, including bounce
lights found by tracing photons through the set. Averaged, that gives soft shadows, light that bounces, real depth of
field and motion blur, with no noise and no flicker. The floors and the glass are real mirrors. Clothes, faces and
hair are painted on canvases when the film loads.

More in `references/`: story, captions and sound, characters, sets, camera, lighting, a quality checklist and common
mistakes.

## Slow or software rendering

If a tool warns that the browser is drawing without the graphics card:

- Update the graphics driver.
- Laptop with two graphics chips: in the system's graphics settings give Chrome (or Edge) the high-performance one.
- Windows: the tools ask the browser for Direct3D 11. Mac and Linux use the browser's default.
- Linux: try `BLOCKY_GPU_FLAGS="--use-angle=vulkan"` or `"--use-gl=egl"` before the command.
- Another browser: `BLOCKY_BROWSER="/path/to/browser"`.

## What has been tested

Made and tested on Windows 10 with an NVIDIA RTX 4060, Chrome, Node 24 and ffmpeg 9. There, from a fresh copy of this
repository: the install, the setup check, a new film, the voice (Windows voice, edge-tts, a recording), the sound mix,
stills of every shot and both sets, the preview player in the browser, the compare tool and the camera solver all ran.
The render script was run as a half-size pass.

Not tested: macOS and Linux (browser flags, the `say` and `espeak-ng` voices), AMD and Intel graphics, whisper word
timing, a model of your own as hair. The code paths are there; expect to report a bug or two.

## Publishing your films

- Use a script, a voice and music you have the right to use. The music and effects from `tools/sound.mjs` are made in
  code and are yours.
- If the car is in your film, credit it: `Car: "Generic passenger car pack" by comrade1280 (CC BY 4.0), repainted.`
- Do not call a film "Roblox" or use Roblox logos or catalog items. The people here are an original design.
- A story about real people needs facts you can source and your own words.

## Credits

- Skill, engine, sets, characters, sound: klien, MIT licence.
- Car model: "Generic passenger car pack" by comrade1280 on Sketchfab, CC BY 4.0, repainted.
- `render.js` is adapted from VideoHub's film template, MIT, Copyright (c) 2026 VideoHub contributors.
- [three.js](https://threejs.org) (MIT), [Montserrat](https://github.com/JulietaUla/Montserrat) (SIL Open Font
  License), [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) textures (CC0).

Full details and licence texts: [THIRD_PARTY.md](THIRD_PARTY.md) and `licenses/`.

## Licence

MIT. Copyright (c) 2026 klien. See [LICENSE](LICENSE).
