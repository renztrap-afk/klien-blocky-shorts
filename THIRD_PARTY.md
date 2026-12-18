# Third-party work in this skill

The skill's own code and documents are MIT licensed (see `LICENSE`, Copyright (c) 2026 klien). The parts below were
made by other people and keep their own licences. The full licence texts are in `licenses/`.

**This project is not affiliated with, endorsed by or sponsored by Roblox Corporation.** "Roblox" is a trademark of
Roblox Corporation. The blocky people are an original design drawn in code; no Roblox asset files, catalog files or
logos are included. One example picture shows catalog hair from an earlier film; see "The example picture" below.

## What you must credit

If a film you publish shows the car (it is parked outside the clinic), credit it, for example in the description:

> Car: "Generic passenger car pack" by comrade1280 (CC BY 4.0), repainted.
> https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5

Nothing else in the skill needs a credit in your film, though crediting is always welcome.

## The parts

| Part | Where | Author | Licence | Changes |
|---|---|---|---|---|
| Generic passenger car pack | `template/assets/models/cars.glb` | comrade1280 on Sketchfab, https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5 | CC BY 4.0 (`licenses/CC-BY-4.0.txt`). Credit required. | The file is Sketchfab's GLB download of the pack, unchanged (it names the author, licence and source inside). The films use the SUV from it, turned and scaled, and repainted in code (dark grey metallic body, black glass). |
| three.js r187 and its add-ons (GLTFLoader, HDRLoader, BufferGeometryUtils, SkeletonUtils, RoundedBoxGeometry) | `template/vendor/` | three.js authors, https://threejs.org | MIT (`licenses/three.js-LICENSE.txt`) | None. |
| The film renderer `render.js` | `template/render.js` | Adapted from the film template of VideoHub, Copyright (c) 2026 VideoHub contributors | MIT (`licenses/VideoHub-LICENSE.txt`) | Made to run on its own: finds the browser and the film's length itself, redraws only when the film changed, joins the sound. |
| Montserrat Bold | `template/assets/fonts/Montserrat-Bold.ttf` | The Montserrat Project Authors, https://github.com/JulietaUla/Montserrat | SIL Open Font License 1.1 (`licenses/Montserrat-OFL-1.1.txt`) | None. |
| Suburban Parking Area (sky and reflections for the street) | `template/assets/tex/street_1k.hdr`, `street_soft.jpg` | Poly Haven, https://polyhaven.com/a/suburban_parking_area | CC0 1.0 (`licenses/CC0-1.0.txt`) | Resized; a blurred copy made for the backdrop. |
| Asphalt015, Wood092, Plaster001, Plaster002, Plaster003 | `template/assets/tex/asphalt*.jpg`, `orangewood.jpg`, `wood_n.jpg`, `plaster*.jpg`, `stucco*.jpg` | ambientCG, https://ambientcg.com | CC0 1.0 (`licenses/CC0-1.0.txt`) | Resized and renamed. |
| puppeteer-core (installed by `npm install`, not included) | `node_modules/` | Google | Apache-2.0 | None. |

## The example picture

`docs/example-covered-his-sons.jpg` shows four stills from "He covered his sons", an earlier film by klien made with
this engine. It is a picture only: none of that film's script, voice, sound or video is in this repository.

- The film retells a Short by the YouTube creator Tyler (youtube.com/shorts/o6q2CjYHFCQ). The caption words in the
  picture follow that Short.
- The three boys in it wear hair from the Roblox catalog: " Short Black Hair" by vhex's Area, "Brown Messy Hair" by
  Main Apparel and "Black Curly Hair" by Virelia UGC. Those items are pictured, not included; the skill builds hair in
  code and cannot make them.

## Tools the skill can call but does not include

These are installed by you, if you want them, and have their own terms:

- **ffmpeg** (https://ffmpeg.org): encodes the video and measures loudness.
- **A Chromium browser** (Google Chrome, Microsoft Edge or Chromium): draws the frames.
- **Your computer's own speech voices** (Windows, macOS) or **espeak-ng**: the offline narration. Check the terms of a
  voice before using it in something you sell.
- **edge-tts** (optional, https://github.com/rany2/edge-tts): natural voices through Microsoft's online speech
  service. It sends your script to that service; its use is subject to Microsoft's terms.
- **whisper** (optional, https://github.com/openai/whisper): finds word times in a recording.

## What is made by the skill itself

Everything else: the engine, the rig, the faces, the clothes, the hair, both sets and their dressing, the props, the
captions, the music and every sound effect (synthesised from sine waves and noise by `tools/sound.mjs`), and the demo
story "The wallet", which is fiction.
