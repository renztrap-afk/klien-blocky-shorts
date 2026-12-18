# Captions and sound

## Captions

They are written once, in `film/story.js`, as `cues`: the script again, cut into pieces, with shot markers.

```js
cues: [
  { shot: 'waiting' }, 'this BOY', 'was waiting', 'at a CLINIC',
  { shot: 'drops' }, 'when an|old man', 'dropped his WALLET',
  { shot: 'tempted' }, 'he could|have', ['KEPT IT', 'pink'],
]
```

| You write | You get |
|---|---|
| `'this BOY'` | white "this" over a coloured "BOY" |
| `'was waiting'` | two white lines, split near the middle |
| `'when an\|old man'` | two white lines, split where the bar is |
| `'KEPT IT'` | one coloured line, centred |
| `['got SICK', 'red']` | the keyword in the colour you name |
| `{ shot: 'drops' }` | the picture cuts to that shot when the next caption starts |
| `{ shot: 'drops', offset: -0.1 }` | the cut lands 0.1 s before that caption |

Rules the tools enforce: every word of the script appears once, in order (capitals and punctuation do not matter). A
mismatch is reported with the word and its position.

Colours: `cyan green orange pink yellow red amber`. Leave the colour out and keywords take turns through
cyan, green, orange, pink, yellow, red. Name one when the colour means something (red for danger, green for money
or relief).

The look, in numbers (`src/captions.js`; override any of them with `story.captions = { size: 84 }`):

| Setting | Value |
|---|---|
| Font | Montserrat Bold, 78 px, squeezed to 96.5% width |
| Lines | baselines at y 1341 and 1447 of 1920; a single line at 1393 |
| Outline | 13-15 px black, with a soft drop shadow 4 px right, 6 px down |
| Colours | cyan `#02fdf7`, green `#23fd00`, orange `#fda901`, pink `#fd3fb4`, yellow `#fdf901`, red `#fd0d05`, amber `#fd8a05` |
| Entrance | pops from 90% to 100% size in 0.10 s |
| Timing | appears 0.04 s before its first word; stays until the next caption; gone during a pause over 0.6 s |
| Width | a line wider than 980 px shrinks to fit |

Because captions cover y 1270 to 1470 (66% to 77% of the height), compose faces and key objects above or below that
band.

Pacing: a caption about every 0.7 s (1 to 4 words). A keyword on every second or third caption. A cut on a caption
change, every 1 to 2.5 s; the tools warn about a shot over 3.2 s.

## Voice

`tools/voice.mjs` makes `audio/voice.wav` (48 kHz mono, peaks at -3 dB, silence trimmed) and `audio/words.json`.

| Engine | Command | Word times | Notes |
|---|---|---|---|
| This computer's voice | (default) | exact on Windows; estimated on Mac and Linux | offline; robotic but clear. Windows: `--rate 3` is the default (about 4.6 words/s) |
| edge-tts | `--engine edge` | exact | natural voices; the script is sent to Microsoft's online service. `--voice en-US-ChristopherNeural --rate +22%` is the default |
| A recording | `--file voice.wav` | exact with whisper installed, else estimated | the user's own voice, or the output of any other voice tool |

`--list` shows the voices. `--tempo 1.15` speeds a finished voice up without changing its pitch. The tool prints the
speed in words a second: aim for 4.2 to 4.8.

Estimated times place each sentence between the recording's longest pauses and spread its words by length. They are
usually within 0.2 s. Check them in the preview; for exact times install whisper (`pip install openai-whisper`).

After a new voice, every cut moves. Run `tools/sound.mjs` again and re-check stills at word-timed moments.

## Music and sound effects

`tools/sound.mjs` synthesises everything from sine waves and noise, so nothing in the mix needs a licence.

```js
sound: {
  music: { mood: 'warm', level: 0.5 },      // warm (92 bpm), bright (116), tense (100), sad (72), or 'none'
  cuts: 'whoosh',                           // a soft sound 0.14 s before every cut; false for none
  cues: [
    { on: 'wallet', play: 'drop' },         // on a spoken word; nth: 2 for its second use
    { on: 'ten', play: 'riser', before: 0.35 },
    { at: 'ending', play: 'sparkle' },      // or at: 3.2 (seconds), or shot: 'doctor'
    { on: 'door', play: 'file:audio/door.wav', level: 0.8 },   // your own file
  ],
}
```

Effects: `whoosh boom drop thud chime ding sparkle riser swell pop tick heartbeat glass`.
Use them the way the picture moves: a whoosh on a fast camera move or cut, a boom on the turn, a drop or thud on an
impact, a riser into a time jump, a chime or sparkle on the payoff. Six to ten cues in 12 seconds is plenty.

Your own music: `music: { file: 'audio/track.mp3', level: 0.4 }` (a track you have the right to use).

The mix: the music sits under the voice and dips by 60% while it speaks; the result is brought to -16 LUFS with peaks
under -2 dB (`--loudness -14` for louder). It is exactly as long as the film. Stems are in `audio/stems/`.

You cannot hear. Tell the user so and ask them to listen in the preview before a render.

## The ending card

```js
ending: { kind: 'moments', moments: [{ shot: 'gives', at: 0.72, crop: [150, 520, 780] }, { shot: 'doctor', at: 0.8 }],
          icon: 'heart', ring: 1, flash: [0.16, 0.62, 0.22], hold: 0.85 }
```

The last shot whites out over 0.5 s, a colour flashes (green by default), and two moments of the film appear side by
side over a blurred copy, with a ring drawn round one and a beating icon. It lasts `hold` seconds (0.85 in the
reference style).

- `moments`: the shot and how far into it (0 to 1). Pick the action and the payoff.
- `crop: [left, top, width]` of the 1080 x 1920 frame shown in the 540 x 740 cell (height = width x 1.37). Check it
  with a still at the ending.
- `ring`: 0 or 1 (which cell), or `null`. `icon`: `heart`, `star` or `none`.
- `ending: { kind: 'none' }` ends on the last shot, 0.4 s after the last word.
