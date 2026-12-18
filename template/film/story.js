// The story: what the narrator says, how it is cut into captions, and where the picture cuts.
// Pure data. The film page and every tool read this file, so keep it free of imports.
//
// A made-up demo story (the people and events are fictional). Replace all of it with yours.
export const story = {
  title: 'The wallet',

  // Exactly what the voice says. tools/voice.mjs speaks this and writes the time of every word to audio/words.json.
  script: 'This boy was waiting at a clinic when an old man dropped his wallet. He could have kept it. Instead he ran out the door and gave it back. Ten years later that boy got sick, and his doctor was the same man.',

  // The script again, cut into captions of 1-4 words, in order, with a { shot } marker wherever the picture cuts.
  //   'was waiting'        two white lines (split in the middle; force the split with |)
  //   'this BOY'           white lead-in over a coloured keyword: the capitals are the keyword
  //   ['KEPT IT', 'pink']  pick the colour yourself: cyan green orange pink yellow red amber (default: they take turns)
  // Every word of the script must appear once, in order. Punctuation and capitals do not matter.
  cues: [
    { shot: 'waiting' }, 'this BOY', 'was waiting', 'at a CLINIC',
    { shot: 'drops' }, 'when an|old man', 'dropped his WALLET',
    { shot: 'tempted' }, 'he could|have', ['KEPT IT', 'pink'],
    { shot: 'runs' }, 'instead|he ran', 'out the DOOR',
    { shot: 'gives' }, 'and gave|it', ['BACK', 'green'],
    { shot: 'sick' }, 'ten years|later', 'that boy', ['got SICK', 'red'],
    { shot: 'doctor' }, 'and his|doctor', 'was the', ['SAME MAN', 'cyan'],
  ],

  // The last 0.85 s: two moments of the film side by side, a ring around one, a beating icon. kind: 'none' ends on the last shot.
  ending: { kind: 'moments', moments: [{ shot: 'gives', at: 0.72, crop: [170, 330, 780] }, { shot: 'doctor', at: 0.85, crop: [150, 400, 780] }], icon: 'heart', ring: 1, hold: 0.85 },

  // Sound cues for tools/sound.mjs: a sound on a word, or at a time. See references/captions-and-sound.md.
  sound: {
    music: { mood: 'warm', level: 0.5 },
    cues: [
      { on: 'this', play: 'whoosh', level: 0.8 },
      { on: 'wallet', play: 'drop' },
      { on: 'kept', play: 'boom', level: 0.7 },
      { on: 'instead', play: 'whoosh' },
      { on: 'back', play: 'chime' },
      { on: 'ten', play: 'riser', before: 0.35 },
      { on: 'sick', play: 'boom', level: 0.6 },
      { on: 'same', play: 'chime', level: 1.1 },
      { at: 'ending', play: 'sparkle' },
    ],
  },
};
