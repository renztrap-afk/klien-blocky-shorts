// Who is in the film, and the things they handle. Pure data; src/cast.js builds the people from it.
//
//   build   'kid' | 'small' | 'teen' | 'adult' | 'big'          scale: overrides the build's size (adult is 1.30, kid 0.92)
//   skin    any colour
//   hair    'bald' 'buzz' 'short' 'messy' 'swoop' 'curly' 'afro' 'long' 'bun' 'sides'   or { style, color, seed }
//           or your own model: { file: 'assets/hair/mine.glb', fit: 1.15, y: 0 }
//   hat     'beanie' or { kind: 'beanie', color }
//   top     'tee' 'shirt' 'hoodie' 'coat' 'tank' 'vest' 'plaid' 'denim' 'jacket' 'gown'   or { kind, color, ... }
//   pants   'jeans' or { kind: 'plain', color, crease, cuff, rips }
//   shoes   'white' 'black' 'brown' 'orange' 'teal' 'jet' or { color, sole }
//   face    extras drawn over every expression: { glasses: true, moustache: '#d8d8d8' }
// Expressions are chosen per pose in film/shots.js (face: 'smile'); the list is in references/characters.md.
const SKIN = '#b4613f', PALE = '#e9c7a0';

export const people = {
  boy: { build: 'kid', skin: SKIN, hair: { style: 'messy', color: '#23150e' }, top: { kind: 'tee', color: '#c8281e', stripe: '#f4f1ea' }, pants: 'jeans', shoes: 'white' },
  mum: { build: 'adult', scale: 1.24, skin: SKIN, hair: { style: 'long', color: '#1c110b' }, top: { kind: 'hoodie', color: '#4f8f86' }, pants: { kind: 'plain', color: '#2b2c33', denim: true }, shoes: 'black' },
  man: { build: 'big', scale: 1.28, skin: PALE, hair: { style: 'sides', color: '#d9d9d6' }, face: { glasses: true, moustache: '#e3e2de' }, top: { kind: 'shirt', color: '#c9b48a' }, pants: { kind: 'plain', color: '#5b4632', crease: true }, shoes: 'brown' },
  // ten years later: the boy grown up, and the same man at work
  grown: { build: 'adult', scale: 1.22, skin: SKIN, hair: { style: 'messy', color: '#23150e' }, top: 'gown', pants: { kind: 'plain', color: '#b9cfd6' }, shoes: { color: '#e9e6df', sole: '#d9d5cc' } },
  doctor: { build: 'big', scale: 1.28, skin: PALE, hair: { style: 'sides', color: '#f0f0ee' }, face: { glasses: true, moustache: '#f2f1ee' }, top: 'coat', pants: { kind: 'plain', color: '#3a3f4a', crease: true }, shoes: 'black' },
};

// kinds: wallet phone mug book box ball note envelope clipboard coin, or { file: 'assets/models/x.glb', size: 1 }
export const props = {
  wallet: { kind: 'wallet', color: '#6b3d20' },
  book: { kind: 'book', color: '#2f5fa8' },
  clipboard: 'clipboard',
};
