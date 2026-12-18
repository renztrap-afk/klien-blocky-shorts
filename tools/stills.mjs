// Stills from a film, for checking it without rendering video.
//   node tools/stills.mjs <film>                      one still from the middle of every shot, and a contact sheet
//   node tools/stills.mjs <film> --per 3              three stills a shot (start, middle, end)
//   node tools/stills.mjs <film> --t 1.2,3.5,7        stills at these seconds
//   node tools/stills.mjs <film> --shot drops --per 5 stills of one shot
//   node tools/stills.mjs <film> --cast               every person from the front and the back, and all of them together
// Options: --out <folder> (default <film>/stills)  --samples 48 (quality; 16 is a fast look)  --no-captions  --live (preview quality)
import fs from 'node:fs'; import path from 'node:path';
import { args, filmDir, openFilm, ffmpeg, ffmpegPath, say, fail } from './lib.mjs';

const { pos, opt } = args(), dir = filmDir(pos[0]), out = path.resolve(opt.out || path.join(dir, 'stills')), per = Math.max(1, +(opt.per || 1));
const film = await openFilm(dir, { quality: opt.live ? 'live' : 'final', samples: +(opt.samples || 48), captions: !opt['no-captions'], query: opt.cast ? '&look=cast' + (typeof opt.cast === 'string' ? '&set=' + encodeURIComponent(opt.cast) : '') : '' });
say(`ready in ${(film.loadMs / 1000).toFixed(1)} s · ${film.info.dur.toFixed(2)} s film${film.info.draft ? ' (draft timing)' : ''} · graphics: ${film.info.gpu}`);
if (/swiftshader|llvmpipe|software/i.test(film.info.gpu)) say('WARNING: the browser is drawing without the graphics card, so this will be very slow. See "Slow or software rendering" in the README.');
for (const p of film.info.problems) say('problem: ' + p);

let jobs = [];
if (opt.cast) for (const s of film.info.shots) { if (s.name === 'cast_all') jobs.push({ t: s.t0 + 0.5, name: 'cast_all' }); else { jobs.push({ t: s.t0, name: s.name + '_front' }); jobs.push({ t: s.t0 + 0.55, name: s.name + '_back' }); } }
else if (opt.t) jobs = String(opt.t).split(',').map(x => ({ t: +x, name: `t_${(+x).toFixed(2)}` }));
else for (const [i, s] of film.info.shots.entries()) { if (opt.shot && s.name !== opt.shot) continue; const d = s.t1 - s.t0; for (let k = 0; k < per; k++) { const u = per === 1 ? 0.5 : 0.06 + 0.88 * k / (per - 1); jobs.push({ t: s.t0 + d * u, name: `${String(i + 1).padStart(2, '0')}_${s.name.replace(/[^\w-]+/g, '_')}${per > 1 ? '_' + (k + 1) : ''}` }); } }
if (!jobs.length) { await film.close(); fail(opt.shot ? `No shot named "${opt.shot}". Shots: ${film.info.shots.map(s => s.name).join(', ')}` : 'Nothing to draw.'); }
fs.mkdirSync(out, { recursive: true }); const files = []; let bad = 0;
for (const j of jobs) { const a = Date.now(); try { const f = path.join(out, j.name + '.jpg'); fs.writeFileSync(f, await film.still(j.t)); files.push(f); say(`${j.name}.jpg  t=${j.t.toFixed(2)} s  ${Date.now() - a} ms`); } catch (e) { bad++; say(`FAILED t=${j.t.toFixed(2)}: ${String(e.message).slice(0, 700)}`); } }
await film.close();
// a contact sheet: every still in one picture, to read the whole film at a glance
if (files.length > 1 && ffmpegPath() && !opt['no-sheet']) {
  const cols = Math.min(files.length, +(opt.cols || (files.length <= 4 ? files.length : files.length <= 10 ? 5 : 6))), rows = Math.ceil(files.length / cols), list = path.join(out, '_list.txt');
  fs.writeFileSync(list, files.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\nduration 1`).join('\n'));
  try { ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=360:640,tile=${cols}x${rows}:padding=6:margin=6:color=0x111114`, '-frames:v', '1', '-q:v', '3', path.join(out, 'sheet.jpg')]); say('contact sheet: ' + path.join(out, 'sheet.jpg')); } catch (e) { say('(no contact sheet: ' + String(e.message).slice(0, 200) + ')'); }
  fs.rmSync(list, { force: true });
}
say(`${files.length} still${files.length === 1 ? '' : 's'} in ${out}`); process.exit(bad ? 1 : 0);
