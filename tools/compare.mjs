// Side by side: a reference video on the left, your film on the right, at the same moments.
//   node tools/compare.mjs <film> --ref reference.mp4                 one pair at the middle of every shot
//   node tools/compare.mjs <film> --ref reference.mp4 --every 0.5     a pair every half second
//   node tools/compare.mjs <film> --ref reference.mp4 --t 1.2,4,7.5   pairs at these seconds of the film
// Options: --offset 0.3   the reference starts 0.3 s later than the film      --out <folder> (default <film>/compare)
//          --samples 24   quality of the film's side                           --no-captions
// The reference can be any video: a Short whose camera work you are studying, an earlier render of your own film, a
// storyboard animatic. Study a reference, do not copy it: keep it out of anything you publish.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { args, filmDir, openFilm, ffmpeg, ffmpegPath, say, fail } from './lib.mjs';

const { pos, opt } = args(), dir = filmDir(pos[0]); if (!opt.ref || opt.ref === true) fail('Give the reference video:  --ref path/to/video.mp4');
const ref = path.resolve(String(opt.ref)); if (!fs.existsSync(ref)) fail('No such file: ' + ref); if (!ffmpegPath()) fail('ffmpeg was not found (see the README).');
const out = path.resolve(opt.out || path.join(dir, 'compare')), offset = +(opt.offset || 0); fs.mkdirSync(out, { recursive: true });
const probe = ffmpegPath('ffprobe'), refDur = probe ? +spawnSync(probe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ref], { encoding: 'utf8' }).stdout.trim() || 0 : 0;
const film = await openFilm(dir, { samples: +(opt.samples || 24), captions: !opt['no-captions'] });
let times = opt.t ? String(opt.t).split(',').map(Number) : opt.every ? Array.from({ length: Math.floor(film.info.dur / +opt.every) + 1 }, (_, i) => +(i * +opt.every).toFixed(3)) : film.info.shots.map(s => (s.t0 + s.t1) / 2);
times = times.filter(t => t >= 0 && t < film.info.dur); say(`${times.length} pairs · film ${film.info.dur.toFixed(2)} s · reference ${refDur ? refDur.toFixed(2) + ' s' : '(length unknown)'}`);
const pairs = [];
for (const t of times) {
  const name = `t_${t.toFixed(2)}`, mine = path.join(out, name + '_film.jpg'), theirs = path.join(out, name + '_ref.jpg'), pair = path.join(out, name + '.jpg'), rt = t + offset;
  fs.writeFileSync(mine, await film.still(t));
  const haveRef = rt >= 0 && (!refDur || rt < refDur);
  if (haveRef) ffmpeg(['-ss', rt.toFixed(3), '-i', ref, '-frames:v', '1', '-vf', 'scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2:color=black', '-q:v', '3', theirs]);
  // the pair: reference | film, each 540 x 960, with the time printed by the file name
  ffmpeg(haveRef ? ['-i', theirs, '-i', mine, '-filter_complex', '[1]scale=540:960[b];[0][b]hstack=inputs=2', '-q:v', '3', pair] : ['-i', mine, '-vf', 'scale=540:960,pad=1080:960:540:0:color=black', '-q:v', '3', pair]);
  fs.rmSync(mine, { force: true }); fs.rmSync(theirs, { force: true }); pairs.push(pair); say(`${name}.jpg  reference ${haveRef ? rt.toFixed(2) + ' s' : '(past its end)'}  |  film ${t.toFixed(2)} s`);
}
await film.close();
if (pairs.length > 1) { const cols = Math.min(pairs.length, 4), rows = Math.ceil(pairs.length / cols), list = path.join(out, '_list.txt'); fs.writeFileSync(list, pairs.map(f => `file '${f.replace(/\\/g, '/')}'\nduration 1`).join('\n')); try { ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=540:480,tile=${cols}x${rows}:padding=6:margin=6:color=0x111114`, '-frames:v', '1', '-q:v', '3', path.join(out, 'sheet.jpg')]); say('all pairs on one sheet: ' + path.join(out, 'sheet.jpg')); } catch { } fs.rmSync(list, { force: true }); }
say(`left = reference, right = your film. ${pairs.length} pair${pairs.length === 1 ? '' : 's'} in ${out}`);
