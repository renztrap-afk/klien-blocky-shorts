// Start a new film: a copy of the working demo film that you then change.
//   node tools/new-film.mjs <folder> [--title "My story"]
// The folder can be anywhere. It gets the whole engine, so the film keeps working even if this skill is updated later.
import fs from 'node:fs'; import path from 'node:path';
import { args, HOME, say, fail } from './lib.mjs';

const { pos, opt } = args(); if (!pos[0]) fail('Give the folder for the new film:\n  node tools/new-film.mjs my-film --title "My story"');
const dir = path.resolve(pos[0]), src = path.join(HOME, 'template'), SKIP = new Set(['render', 'stills', 'snaps', 'compare', 'node_modules', '.blocky.json']);
if (dir === src || dir.startsWith(src + path.sep)) fail('Pick a folder outside the skill\'s template folder.');
if (fs.existsSync(dir) && fs.readdirSync(dir).length && !opt.force) fail(`"${dir}" already has files in it. Pick an empty or new folder (or add --force to write into it).`);
const copy = (a, b) => { const st = fs.statSync(a); if (st.isDirectory()) { fs.mkdirSync(b, { recursive: true }); for (const f of fs.readdirSync(a)) if (!SKIP.has(f)) copy(path.join(a, f), path.join(b, f)); } else fs.copyFileSync(a, b); };
copy(src, dir);
// sound made for the demo story does not belong to a new story
for (const f of ['voice.wav', 'words.json', 'mix.wav']) if (opt.title) fs.rmSync(path.join(dir, 'audio', f), { force: true });
fs.rmSync(path.join(dir, 'audio', 'stems'), { recursive: true, force: true });
fs.writeFileSync(path.join(dir, '.blocky.json'), JSON.stringify({ skill: HOME }, null, 2) + '\n');     // where render.js finds the browser driver
fs.writeFileSync(path.join(dir, '.gitignore'), 'render/\nstills/\nsnaps/\ncompare/\nnode_modules/\n.blocky.json\n');
if (opt.title) { const f = path.join(dir, 'film', 'story.js'), s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace(/title: '[^']*'/, `title: ${JSON.stringify(String(opt.title)).replace(/^"|"$/g, "'").replace(/\\"/g, '"')}`)); }
const T = n => `node "${path.join(HOME, 'tools', n)}" "${dir}"`;
say(`New film in ${dir}

It is a copy of the demo ("The wallet"), ready to play. Change these three files to make it yours:
  film/story.js    what the voice says, the captions, where the picture cuts
  film/people.js   who is in it
  film/shots.js    the camera and the acting of every shot

Then:
  ${T('preview.mjs')}        watch it in the browser, with sound
  ${T('stills.mjs')}         one still of every shot, to check
  ${T('voice.mjs')}          the narration and the time of every word
  ${T('sound.mjs')}          music and sound effects, mixed with the voice
  cd "${dir}" && node render.js              the finished MP4 in render/`);
