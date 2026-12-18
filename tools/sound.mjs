// Music and sound effects, made from scratch in code (nothing sampled, nothing to license), mixed with the voice.
//   node tools/sound.mjs <film>            -> audio/mix.wav (48 kHz stereo, exactly as long as the film) and audio/stems/
// What plays is set in film/story.js:
//   sound: { music: { mood: 'warm', level: 0.5 },            moods: warm tense bright sad, or 'none'
//            // or your own track (one you may use):  music: { file: 'audio/track.mp3', level: 0.4 }
//            cuts: 'whoosh',                                  a soft sound on every cut (false for none)
//            cues: [{ on: 'wallet', play: 'drop' },           on a spoken word (nth: 2 = its second use)
//                   { at: 3.2, play: 'boom', level: 0.7 },    at a time, or at: 'ending'
//                   { shot: 'doctor', play: 'riser', before: 0.4 },   at a cut, starting 0.4 s early
//                   { on: 'door', play: 'file:audio/door.wav' }] }    your own sound file
// Effects: whoosh boom drop thud chime ding sparkle riser pop tick heartbeat glass swell
// Options: --no-voice (music and effects only)   --loudness -16 (LUFS; -14 is louder)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
import { args, filmDir, loadFilm, ffmpeg, ffmpegPath, readWav, writeWav, say, fail } from './lib.mjs';

const { pos, opt } = args(), dir = filmDir(pos[0]), { story, T } = await loadFilm(dir), R = 48000, N = Math.round(T.dur * R), S = story.sound || {};
const buf = (n = N) => [new Float32Array(n), new Float32Array(n)], rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// add a mono or stereo clip into a stereo buffer at time t, with a level and a left-right position (-1..1)
function add(dst, src, t, level = 1, pan = 0) { const o = Math.round(t * R), L = src[0], Rr = src[1] || src[0], gl = level * Math.cos((pan + 1) * Math.PI / 4) * 1.414, gr = level * Math.sin((pan + 1) * Math.PI / 4) * 1.414; for (let i = Math.max(0, -o); i < L.length && o + i < dst[0].length; i++) { dst[0][o + i] += L[i] * (src[1] ? level : gl); dst[1][o + i] += Rr[i] * (src[1] ? level : gr); } }
// a resonant filter swept over time: lp / bp / hp of white noise or any signal
function svf(x, fc, q, type = 'bp') { const y = new Float32Array(x.length); let lo = 0, bd = 0; for (let i = 0; i < x.length; i++) { const f = 2 * Math.sin(Math.PI * Math.min(0.24, (typeof fc === 'function' ? fc(i / x.length) : fc) / R)), hi = x[i] - lo - q * bd; bd += f * hi; lo += f * bd; y[i] = type === 'lp' ? lo : type === 'hp' ? hi : bd; } return y; }
const white = (n, seed) => { const r = rng(seed), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r() * 2 - 1; return a; };
const tone = (d, f, env, shape = Math.sin) => { const n = Math.round(d * R), a = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const u = i / n; ph += TAU * (typeof f === 'function' ? f(u) : f) / R; a[i] = shape(ph) * env(u, i / R); } return a; };
const bell = (f, d, parts = [[1, 1, 1], [2.76, 0.5, 1.6], [5.4, 0.25, 2.4], [8.93, 0.12, 3.4]]) => { const n = Math.round(d * R), a = new Float32Array(n); for (const [m, amp, fall] of parts) for (let i = 0; i < n; i++) { const t = i / R; a[i] += amp * Math.sin(TAU * f * m * t) * Math.exp(-t * fall * 3.2 / d * 1.5) * Math.min(1, t * 400); } return a; };

// ---- sound effects, each built from noise and sine waves
const FX = {
  whoosh: (sd = 1) => { const d = 0.5, x = svf(white(d * R, 11 * sd), u => 350 + 3200 * Math.sin(Math.PI * u) ** 2, 0.5), o = buf(x.length); for (let i = 0; i < x.length; i++) { const u = i / x.length, e = Math.sin(Math.PI * u) ** 2 * 0.9, p = u * 2 - 1; o[0][i] = x[i] * e * (1 - p * 0.6); o[1][i] = x[i] * e * (1 + p * 0.6); } return o; },
  boom: () => { const d = 1.3, a = tone(d, u => 88 * Math.exp(-u * 1.6) + 34, (u, t) => Math.exp(-t * 3.2) * Math.min(1, t * 300)), n = svf(white(d * R, 5), 180, 0.9, 'lp'); for (let i = 0; i < a.length; i++) a[i] = Math.tanh((a[i] * 1.5 + n[i] * 0.9 * Math.exp(-i / R * 9)) * 1.3) * 0.9; return [a]; },
  thud: () => { const d = 0.35, a = tone(d, u => 150 * Math.exp(-u * 3) + 50, (u, t) => Math.exp(-t * 16) * Math.min(1, t * 600)); return [a]; },
  drop: () => { const d = 0.45, a = tone(d, u => 170 * Math.exp(-u * 4) + 60, (u, t) => Math.exp(-t * 20) * Math.min(1, t * 700)), c = svf(white(d * R, 9), 2600, 0.6); for (let i = 0; i < a.length; i++) { const t = i / R; a[i] = a[i] * 0.9 + c[i] * 0.55 * Math.exp(-t * 60) + (t > 0.13 ? Math.sin(TAU * 120 * (t - 0.13)) * 0.3 * Math.exp(-(t - 0.13) * 30) + c[i] * 0.2 * Math.exp(-(t - 0.13) * 80) : 0); } return [a]; },
  chime: () => { const o = buf(Math.round(1.9 * R)); add(o, [bell(1318.5, 1.5)], 0, 0.5, -0.25); add(o, [bell(1975.5, 1.6)], 0.11, 0.42, 0.25); return o; },
  ding: () => [bell(1568, 1.4).map(x => x * 0.55)],
  sparkle: () => { const o = buf(Math.round(1.7 * R)), r = rng(31); for (let i = 0; i < 11; i++) add(o, [bell(2200 + r() * 3600, 0.5 + r() * 0.5, [[1, 1, 1], [2.4, 0.4, 2]])], i * 0.09 + r() * 0.06, 0.16 + r() * 0.12, r() * 1.6 - 0.8); return o; },
  riser: () => { const d = 0.95, x = svf(white(d * R, 3), u => 400 + 5200 * u * u, 0.45), s = tone(d, u => 180 + 900 * u * u, u => u * u * 0.35); for (let i = 0; i < x.length; i++) { const u = i / x.length; x[i] = (x[i] * u * u * 0.8 + s[i]) * Math.min(1, (1 - u) * 40); } return [x]; },
  swell: () => { const d = 1.4, x = svf(white(d * R, 8), u => 900 + 2600 * u, 0.7, 'hp'); for (let i = 0; i < x.length; i++) { const u = i / x.length; x[i] *= u ** 3 * 0.45 * Math.min(1, (1 - u) * 30); } return [x]; },
  pop: () => [tone(0.14, u => 620 * Math.exp(-u * 3) + 140, (u, t) => Math.exp(-t * 30) * Math.min(1, t * 900) * 0.8)],
  tick: () => { const x = svf(white(0.05 * R, 2), 3800, 0.5); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / R * 160) * 0.8; return [x]; },
  heartbeat: () => { const o = buf(Math.round(0.8 * R)), b = tone(0.3, u => 70 * Math.exp(-u * 2) + 38, (u, t) => Math.exp(-t * 14) * Math.min(1, t * 400)); add(o, [b], 0, 0.95); add(o, [b], 0.24, 0.65); return o; },
  glass: () => { const d = 1.1, o = buf(Math.round(d * R)), r = rng(17), x = svf(white(0.25 * R, 4), 5200, 0.5, 'hp'); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / R * 18) * 0.8; add(o, [x], 0, 1); for (let i = 0; i < 16; i++) add(o, [bell(2400 + r() * 5200, 0.25 + r() * 0.5, [[1, 1, 1], [1.7, 0.5, 1.5]])], 0.02 + r() * 0.5, 0.10 + r() * 0.12, r() * 1.6 - 0.8); return o; },
};

// ---- music: a four-chord loop played by a soft pluck, a pad and a bass. Plain harmony anyone may use.
const MOODS = {
  warm: { bpm: 92, chords: [[60, 64, 67], [59, 62, 67], [57, 60, 64], [53, 57, 60]], bass: [36, 43, 45, 41], pluck: 1, pad: 1, shaker: 0.5 },
  bright: { bpm: 116, chords: [[55, 59, 62], [57, 62, 66], [52, 55, 59], [48, 52, 55]], bass: [43, 38, 40, 36], pluck: 1.2, pad: 0.7, shaker: 1, clap: 1 },
  tense: { bpm: 100, chords: [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]], bass: [33, 29, 26, 28], pluck: 0.5, pad: 1.2, shaker: 0.3, pulse: 1 },
  sad: { bpm: 72, chords: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], bass: [38, 34, 41, 36], pluck: 0.9, pad: 1.1, shaker: 0 },
};
const hz = m => 440 * 2 ** ((m - 69) / 12);
function music(mood, seconds) {
  const M = MOODS[mood]; if (!M) fail(`sound.music.mood "${mood}" is not one of: ${Object.keys(MOODS).join(', ')}, none`);
  const o = buf(Math.round(seconds * R)), wet = buf(o[0].length), beat = 60 / M.bpm, bar = beat * 4, r = rng(7), note = (f, d, bright = 0.35) => tone(d, f, (u, t) => Math.exp(-t * 4.2 / d * 1.6) * Math.min(1, t * 250), ph => Math.sin(ph) + bright * Math.sin(2 * ph) + bright * 0.4 * Math.sin(3 * ph));
  for (let b = 0; b * bar < seconds; b++) {
    const c = M.chords[b % 4], t0 = b * bar;
    // pad: the chord held, slow to arrive
    for (const m of c) { const p = tone(bar * 1.08, hz(m), u => Math.sin(Math.PI * clamp(u * 1.1)) ** 1.5 * 0.085 * M.pad, ph => Math.sin(ph) + 0.3 * Math.sin(2 * ph + 0.5)); add(o, [p], t0, 1, (m % 3 - 1) * 0.5); }
    add(o, [tone(bar * 0.98, hz(M.bass[b % 4]), (u, t) => Math.min(1, t * 60) * Math.exp(-u * 1.2) * 0.26)], t0, 1, 0);
    if (M.pulse) for (let k = 0; k < 8; k++) add(o, [tone(beat * 0.4, hz(M.bass[b % 4] + 12), (u, t) => Math.exp(-t * 14) * 0.16 * Math.min(1, t * 400))], t0 + k * beat / 2, 1, 0);
    // pluck: the chord's notes one after another, up and back
    const order = [0, 1, 2, 1, 0, 2, 1, 2]; for (let k = 0; k < 8; k++) { const m = c[order[(k + b) % 8]] + (k % 4 === 2 ? 12 : 0) + 12, n = note(hz(m), beat * 1.4); add(o, [n], t0 + k * beat / 2, 0.10 * M.pluck * (k % 2 ? 0.7 : 1), (k % 4 - 1.5) * 0.3); add(wet, [n], t0 + k * beat / 2, 0.05 * M.pluck, -(k % 4 - 1.5) * 0.3); }
    if (M.shaker) for (let k = 0; k < 8; k++) { const x = svf(white(0.06 * R, 100 + b * 8 + k), 6500, 0.6, 'hp'); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / R * 70); add(o, [x], t0 + k * beat / 2, 0.035 * M.shaker * (k % 2 ? 1 : 0.55), r() * 0.8 - 0.4); }
    if (M.clap) for (const k of [1, 3]) { const x = svf(white(0.12 * R, 300 + b * 4 + k), 1500, 0.7); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / R * 34); add(o, [x], t0 + k * beat, 0.11, 0.1); }
  }
  // a little room: three echoes of the plucks
  for (const [dl, g] of [[0.117, 0.42], [0.251, 0.3], [0.397, 0.2]]) add(o, wet, dl, g);
  return o;
}

// ---- the film's own sounds
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blocky-sound-')), decode = f => { const p = path.resolve(dir, f); if (!fs.existsSync(p)) fail('No such sound file: ' + p); const w = path.join(tmp, 'd' + Math.random().toString(36).slice(2) + '.wav'); ffmpeg(['-i', p, '-ac', '2', '-ar', String(R), '-c:a', 'pcm_s16le', w]); return readWav(w).ch; };
if (!ffmpegPath()) fail('ffmpeg was not found (see the README).');
const sfx = buf(), cues = [...(S.cues || [])], cutSound = S.cuts === undefined ? 'whoosh' : S.cuts;
if (cutSound) for (const s of T.shots.slice(1)) if (!s.ending) cues.push({ at: s.t0, play: cutSound, level: 0.3, before: 0.14, quiet: true });
const made = {}, log = [];
for (const c of cues) {
  let t; try { t = c.on ? T.word(c.on, c.nth || 1) : c.shot ? T.shot(c.shot).t0 : c.at === 'ending' ? (T.shots.find(s => s.ending) || { t0: T.lastWord }).t0 : c.at === 'start' ? 0 : +c.at; } catch (e) { fail('sound cue ' + JSON.stringify(c) + ': ' + e.message); }
  if (!Number.isFinite(t)) fail('sound cue ' + JSON.stringify(c) + ' needs "on" (a word), "shot" or "at" (seconds)');
  const name = String(c.play || ''), clip = name.startsWith('file:') ? (made[name] ||= decode(name.slice(5))) : FX[name] ? (made[name] ||= FX[name]()) : fail(`sound cue ${JSON.stringify(c)}: no effect "${name}". Effects: ${Object.keys(FX).join(', ')}, or file:<path>`);
  t = Math.max(0, t - (c.before || 0) + (c.after || 0)); add(sfx, clip, t, 0.5 * (c.level ?? 1), c.pan || 0); if (!c.quiet) log.push(`${t.toFixed(2)} ${name}`);
}
const m = S.music === 'none' || S.music === false ? null : typeof S.music === 'string' ? { mood: S.music } : S.music || { mood: 'warm' };
let mus = buf(); if (m && m.mood !== 'none') { if (m.file) add(mus, decode(m.file), -(m.start || 0), 1); else mus = music(m.mood || 'warm', T.dur + 0.5).map(a => a.subarray(0, N)); }
// the music fades in, and ends with the film
for (let i = 0; i < N; i++) { const t = i / R, g = Math.min(1, t / 0.12) * Math.min(1, (T.dur - t) / 0.5); mus[0][i] *= g; mus[1][i] *= g; }

// ---- the voice, and the music ducking under it
const vf = path.join(dir, 'audio', 'voice.wav'), useVoice = !opt['no-voice'] && fs.existsSync(vf), voice = new Float32Array(N);
if (useVoice) { const v = readWav(vf); if (v.rate !== R) fail('audio/voice.wav should be 48 kHz: make it with tools/voice.mjs'); voice.set(v.ch[0].subarray(0, N)); }
const level = (m && m.level !== undefined ? m.level : 0.5) * 0.9, duck = new Float32Array(N); { let e = 0; const up = 1 - Math.exp(-1 / (0.03 * R)), down = 1 - Math.exp(-1 / (0.35 * R)); for (let i = 0; i < N; i++) { const x = Math.abs(voice[i]); e += (x > e ? up : down) * (x - e); duck[i] = 1 - 0.6 * clamp(e / 0.12); } }
const mix = buf(); for (let i = 0; i < N; i++) for (const c of [0, 1]) mix[c][i] = voice[i] * 0.95 + mus[c][i] * level * duck[i] + sfx[c][i];
for (const c of [0, 1]) for (let i = 0; i < N; i++) mix[c][i] = Math.tanh(mix[c][i] * 0.9) / 0.9;          // gentle limit, no hard clipping

// ---- write, then bring the mix to a steady loudness
const out = path.join(dir, 'audio'), stems = path.join(out, 'stems'), pre = path.join(tmp, 'pre.wav'); fs.mkdirSync(stems, { recursive: true });
writeWav(path.join(stems, 'music.wav'), mus, R); writeWav(path.join(stems, 'sfx.wav'), sfx, R); writeWav(pre, mix, R);
const target = +(opt.loudness || -16), ex = ffmpegPath(), meas = spawnSync(ex, ['-hide_banner', '-i', pre, '-af', `loudnorm=I=${target}:TP=-2:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' }), j = /\{[\s\S]*\}/.exec(meas.stderr || '');
let note = '';
try { const q = JSON.parse(j[0]); ffmpeg(['-i', pre, '-af', `loudnorm=I=${target}:TP=-2:LRA=11:measured_I=${q.input_i}:measured_TP=${q.input_tp}:measured_LRA=${q.input_lra}:measured_thresh=${q.input_thresh}:offset=${q.target_offset}:linear=true`, '-ar', String(R), '-ac', '2', '-c:a', 'pcm_s16le', path.join(out, 'mix.wav')]); note = `loudness ${q.input_i} -> ${target} LUFS`; }
catch { fs.copyFileSync(pre, path.join(out, 'mix.wav')); note = 'loudness left as mixed (ffmpeg could not measure it)'; }
fs.rmSync(tmp, { recursive: true, force: true });
say(`mix: ${T.dur.toFixed(2)} s  voice ${useVoice ? 'yes' : 'NO (run tools/voice.mjs first for narration)'}  music ${m ? (m.file || m.mood || 'warm') : 'none'}  ${note}`);
say('sounds: ' + (log.join(' · ') || 'none') + (cutSound ? `  (+ a soft ${cutSound} on each cut)` : ''));
if (T.draft) say('NOTE: the film is on draft timing, so these sounds will be off once a voice is made. Run this again after tools/voice.mjs.');
say('wrote ' + path.join(out, 'mix.wav'));
