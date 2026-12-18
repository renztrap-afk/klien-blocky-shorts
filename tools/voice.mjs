// The narration and the time of every word.
//   node tools/voice.mjs <film>                              speak film/story.js's script with this computer's own voice
//   node tools/voice.mjs <film> --engine edge                a natural online voice (needs "pip install edge-tts")
//   node tools/voice.mjs <film> --file my-voice.wav          your own recording, or the output of any other voice tool
//   node tools/voice.mjs <film> --list                       the voices each engine has here
// Options: --voice <name>   --rate <engine's own speed: system -10..10, edge like +25%, say/espeak words a minute>
//          --tempo 1.2      speed the finished voice up or down without changing its pitch
//          --words whisper|estimate   how to time the words of a recording (default: whisper if installed, else estimate)
// Writes audio/voice.wav (48 kHz mono) and audio/words.json ([[start, end, "word"], ...], one entry per word of the script).
// The captions, the cuts and the film's length all follow that file, so run tools/sound.mjs again afterwards.
//
// Privacy: "system" voices run on this computer. "edge" sends your script to Microsoft's online speech service.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
import { args, filmDir, loadFilm, ffmpeg, ffmpegPath, readWav, writeWav, say, fail } from './lib.mjs';

const { pos, opt } = args(), dir = filmDir(pos[0]), { story, tl } = await loadFilm(dir), words = tl.scriptWords(story.script), norm = tl.norm;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blocky-voice-')), run = (cmd, a, o = {}) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true, ...o });
const has = (cmd, a = ['--version']) => { try { return run(cmd, a, { timeout: 20000 }).status === 0; } catch { return false; } };
const python = ['python', 'python3', 'py'].find(p => has(p)) || 'python';
const engine = opt.file ? 'file' : opt.engine || 'system';
if (!words.length) fail('film/story.js has an empty script.');

// ---- Windows: the built-in speech voices. Each word reports where it starts, on the engine's own clock: a bookmark
// at the very end of the text gives that clock's reading for the end of the file, which turns the readings into seconds.
const PS = `Add-Type -AssemblyName System.Speech
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition 'using System; using System.Text; using System.Globalization; using System.Speech.Synthesis; public static class BlockyTts { public static string Voices() { var sb = new StringBuilder(); using (var s = new SpeechSynthesizer()) foreach (var v in s.GetInstalledVoices()) sb.Append(v.VoiceInfo.Name + " (" + v.VoiceInfo.Culture + ", " + v.VoiceInfo.Gender + ")\\n"); return sb.ToString(); } public static string Run(string text, string file, string voice, int rate) { var sb = new StringBuilder(); using (var s = new SpeechSynthesizer()) { if (!String.IsNullOrEmpty(voice)) s.SelectVoice(voice); s.Rate = rate; s.SpeakProgress += (o, e) => sb.Append("W\\t").Append(e.AudioPosition.TotalSeconds.ToString("F4", CultureInfo.InvariantCulture)).Append("\\t").Append(e.Text).Append("\\n"); s.BookmarkReached += (o, e) => sb.Append("END\\t").Append(e.AudioPosition.TotalSeconds.ToString("F4", CultureInfo.InvariantCulture)).Append("\\n"); s.SetOutputToWaveFile(file); var pb = new PromptBuilder(); pb.AppendText(text); pb.AppendBookmark("end"); s.Speak(pb); s.SetOutputToNull(); } return sb.ToString(); } }'
if ($env:BLOCKY_LIST) { [BlockyTts]::Voices() } else { [BlockyTts]::Run([IO.File]::ReadAllText($env:BLOCKY_TEXT), $env:BLOCKY_OUT, $env:BLOCKY_VOICE, [int]$env:BLOCKY_RATE) }`;
const ps = env => { const r = run('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(PS, 'utf16le').toString('base64')], { env: { ...process.env, ...env } }); if (r.status !== 0) fail('The Windows voice failed:\n' + (r.stderr || r.error || '').toString().slice(0, 800)); return r.stdout; };
// ---- edge-tts: natural voices from Microsoft's online service, with word times
const EDGE = `import asyncio, edge_tts, inspect, json, sys
text, voice, rate, out = open(sys.argv[1], encoding='utf8').read(), sys.argv[2], sys.argv[3], sys.argv[4]
async def main():
    kw = {'boundary': 'WordBoundary'} if 'boundary' in inspect.signature(edge_tts.Communicate.__init__).parameters else {}
    marks = []
    with open(out, 'wb') as f:
        async for c in edge_tts.Communicate(text, voice, rate=rate, **kw).stream():
            if c['type'] == 'audio': f.write(c['data'])
            elif c['type'] == 'WordBoundary': marks.append([c['offset'] / 1e7, (c['offset'] + c['duration']) / 1e7, c['text']])
    print(json.dumps(marks))
asyncio.run(main())`;

if (opt.list) {
  if (process.platform === 'win32') say('system (Windows):\n  ' + ps({ BLOCKY_LIST: '1' }).trim().split('\n').join('\n  '));
  if (process.platform === 'darwin') say('system (macOS say):\n  ' + run('say', ['-v', '?']).stdout.split('\n').filter(l => /en[_-]/.test(l)).map(l => l.split(/\s{2,}/)[0]).join(', '));
  if (has('espeak-ng')) say('espeak-ng:  en-us, en-gb, ... (espeak-ng --voices)');
  if (has('edge-tts')) say('edge (online), English:\n  ' + run('edge-tts', ['--list-voices']).stdout.split('\n').filter(l => /^en-/.test(l)).map(l => l.split(/\s+/)[0]).join(', ') + '\n  good narrators: en-US-ChristopherNeural, en-US-GuyNeural, en-US-AndrewNeural, en-US-AriaNeural');
  process.exit(0);
}

// ---- 1. get a recording, and word marks if the engine gives them
const textFile = path.join(tmp, 'script.txt'), text = story.script.replace(/\s+/g, ' ').trim(); fs.writeFileSync(textFile, text);
let raw = path.join(tmp, 'raw.wav'), marks = null, how = '';
if (engine === 'file') { raw = path.resolve(String(opt.file)); if (!fs.existsSync(raw)) fail('No such file: ' + raw); how = 'your recording'; }
else if (engine === 'edge') {
  if (!has(python, ['-c', 'import edge_tts'])) fail('edge-tts is not installed. Install it with:  pip install edge-tts\n(or use the offline voice: leave out --engine)');
  const voice = opt.voice || 'en-US-ChristopherNeural', rate = String(opt.rate || '+22%'); raw = path.join(tmp, 'raw.mp3'); fs.writeFileSync(path.join(tmp, 'edge.py'), EDGE);
  say(`Sending the script to Microsoft's online speech service (voice ${voice}, rate ${rate})...`);
  const r = run(python, [path.join(tmp, 'edge.py'), textFile, voice, /^[+-]/.test(rate) ? rate : '+' + rate, raw], { timeout: 120000 }); if (r.status !== 0) fail('edge-tts failed (is this computer online?):\n' + (r.stderr || '').slice(-800));
  marks = JSON.parse(r.stdout.trim().split('\n').pop()).map(([a, b, w]) => ({ t0: a, t1: b, text: w })); how = `edge-tts ${voice}`;
} else if (process.platform === 'win32') {
  const out = ps({ BLOCKY_TEXT: textFile, BLOCKY_OUT: raw, BLOCKY_VOICE: String(opt.voice || ''), BLOCKY_RATE: String(opt.rate ?? 3) });
  const lines = out.split(/\r?\n/).map(l => l.split('\t')), ev = lines.filter(l => l[0] === 'W' && Number.isFinite(+l[1])), endMark = +(lines.find(l => l[0] === 'END') || [0, 0])[1], k = endMark > 0 ? readWav(raw).seconds / endMark : 1;
  marks = ev.map((l, i) => ({ t0: +l[1] * k, t1: ev[i + 1] ? +ev[i + 1][1] * k : +l[1] * k + 0.3, text: l[2] || '' })).filter(m => norm(m.text)); how = 'Windows voice ' + (opt.voice || '(default)');
} else if (process.platform === 'darwin') {
  const aiff = path.join(tmp, 'raw.aiff'), r = run('say', [...(opt.voice ? ['-v', String(opt.voice)] : []), '-r', String(opt.rate || 215), '-o', aiff, '-f', textFile]); if (r.status !== 0) fail('"say" failed: ' + r.stderr); raw = aiff; how = 'macOS voice ' + (opt.voice || '(default)');
} else {
  if (!has('espeak-ng')) fail('No offline voice found. Install one (sudo apt install espeak-ng), or use --engine edge, or give your own recording with --file.');
  const r = run('espeak-ng', ['-v', String(opt.voice || 'en-us'), '-s', String(opt.rate || 185), '-w', raw, '-f', textFile]); if (r.status !== 0) fail('espeak-ng failed: ' + r.stderr); how = 'espeak-ng';
}

// ---- 2. to 48 kHz mono, optional tempo, silence trimmed from both ends
if (!ffmpegPath()) fail('ffmpeg was not found (see the README).');
const tempo = +(opt.tempo || 1), wav48 = path.join(tmp, 'v48.wav'), chain = []; for (let k = tempo; Math.abs(k - 1) > 1e-3;) { const s = Math.max(0.5, Math.min(2, k)); chain.push(`atempo=${s.toFixed(4)}`); k /= s; if (chain.length > 4) break; }
ffmpeg(['-i', raw, '-ac', '1', '-ar', '48000', ...(chain.length ? ['-af', chain.join(',')] : []), '-c:a', 'pcm_s16le', wav48]);
let a = readWav(wav48).ch[0]; const R = 48000, win = 480, env = new Float32Array(Math.ceil(a.length / win));
for (let i = 0; i < env.length; i++) { let s = 0; const e = Math.min(a.length, (i + 1) * win); for (let j = i * win; j < e; j++) s += a[j] * a[j]; env[i] = Math.sqrt(s / (e - i * win)); }
const peakEnv = env.reduce((m, x) => Math.max(m, x), 0), th = Math.max(0.004, peakEnv * 0.035); let i0 = 0, i1 = env.length - 1; while (i0 < i1 && env[i0] < th) i0++; while (i1 > i0 && env[i1] < th) i1--;
const lead = Math.max(0, i0 * win - Math.round(0.03 * R)), end = Math.min(a.length, (i1 + 1) * win + Math.round(0.18 * R)); a = a.slice(lead, end); const shift = lead / R;
let peak = 0; for (const x of a) peak = Math.max(peak, Math.abs(x)); const gain = peak > 0 ? 0.7 / peak : 1; for (let i = 0; i < a.length; i++) a[i] *= gain;   // peaks at -3 dB
const seconds = a.length / R;

// ---- 3. the time of every script word
// line up spoken tokens with script words (edit distance on the words), so a voice that reads "10" as "ten" still lines up
function align(tokens) {
  const A = words.map(norm), B = tokens.map(t => norm(t.text)), n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  const cost = (x, y) => x === y ? 0 : x.startsWith(y) || y.startsWith(x) || x.endsWith(y) || y.endsWith(x) ? 0.4 : 1;
  for (let i = 0; i <= n; i++) D[i][0] = i * 0.7; for (let j = 0; j <= m; j++) D[0][j] = j * 0.7;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + cost(A[i - 1], B[j - 1]), D[i - 1][j] + 0.7, D[i][j - 1] + 0.7);
  const got = new Array(n).fill(null); let i = n, j = m, hits = 0;
  while (i > 0 && j > 0) { const c = cost(A[i - 1], B[j - 1]); if (Math.abs(D[i][j] - (D[i - 1][j - 1] + c)) < 1e-6) { if (c < 1) { got[i - 1] = got[i - 1] ? { t0: tokens[j - 1].t0, t1: got[i - 1].t1 } : { t0: tokens[j - 1].t0, t1: tokens[j - 1].t1 }; hits++; } i--; j--; } else if (Math.abs(D[i][j] - (D[i][j - 1] + 0.7)) < 1e-6) { if (got[i - 1]) got[i - 1].t0 = Math.min(got[i - 1].t0, tokens[j - 1].t0); j--; } else i--; }
  // a word the voice's marks skipped is fitted between its neighbours
  for (let k = 0; k < n; k++) if (!got[k]) { let q = k + 1; while (q < n && !got[q]) q++; const tA = k > 0 ? got[k - 1].t1 : 0, tB = q < n ? got[q].t0 : seconds; got[k] = { t0: tA, t1: tA + (tB - tA) / (q - k) }; }
  return { got, hits };
}
// no marks: the longest pauses in the recording are taken as the ends of its sentences, and each sentence's words are
// spread over its stretch of speech in proportion to their length
function estimate() {
  const hop = win / R, v = Array.from(env.slice(Math.floor(lead / win), Math.ceil(end / win)), x => x > th), gaps = []; let st = -1;
  for (let i = 0; i <= v.length; i++) { if (i < v.length && !v[i]) { if (st < 0) st = i; } else if (st >= 0) { if ((i - st) * hop >= 0.16 && st > 0 && i < v.length) gaps.push([st * hop, i * hop]); st = -1; } }
  const sent = []; let cur = []; words.forEach((w, k) => { cur.push(k); if (/[.!?]["')\]]?$/.test(w)) { sent.push(cur); cur = []; } }); if (cur.length) sent.push(cur);
  let use = gaps.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, sent.length - 1).sort((a, b) => a[0] - b[0]); const groups = use.length === sent.length - 1 ? sent : [words.map((_, k) => k)]; if (groups.length === 1) use = [];
  const spans = groups.map((_, i) => [i ? use[i - 1][1] : 0, i < use.length ? use[i][0] : seconds - 0.15]), got = new Array(words.length);
  groups.forEach((g, i) => { const wt = g.map(k => 0.55 + 0.11 * norm(words[k]).length), sum = wt.reduce((a, b) => a + b, 0), [a, b] = spans[i]; let t = a; g.forEach((k, j) => { const d = (b - a) * wt[j] / sum; got[k] = { t0: t, t1: t + d }; t += d; }); });
  return got;
}
let timed, note = '';
if (marks && marks.length) { for (const m of marks) { m.t0 = Math.max(0, m.t0 / tempo - shift); m.t1 = Math.max(0, m.t1 / tempo - shift); } const r = align(marks); timed = r.got; note = `${r.hits} of ${words.length} words timed by the voice engine`; if (r.hits < words.length * 0.8) note += ' (low: check the captions in the preview)'; }
else {
  const wantWhisper = opt.words !== 'estimate' && has('whisper', ['--help']);
  if (opt.words === 'whisper' && !wantWhisper) fail('whisper is not installed (pip install openai-whisper), so it cannot time the words. Leave out --words to estimate them.');
  if (wantWhisper) {
    const f = path.join(tmp, 'trim.wav'); writeWav(f, [a], R); say('Finding the words in the recording with whisper (the first run downloads its model)...');
    const r = run('whisper', [f, '--model', String(opt.model || 'base'), '--language', 'en', '--word_timestamps', 'True', '--output_format', 'json', '--output_dir', tmp], { timeout: 600000 });
    const jf = path.join(tmp, 'trim.json'); if (r.status === 0 && fs.existsSync(jf)) { const toks = JSON.parse(fs.readFileSync(jf, 'utf8')).segments.flatMap(s => (s.words || []).map(w => ({ t0: w.start, t1: w.end, text: w.word }))); const al = align(toks); timed = al.got; note = `${al.hits} of ${words.length} words found by whisper`; }
    else say('whisper failed, so the word times are estimated instead.\n' + (r.stderr || '').slice(-300));
  }
  if (!timed) { timed = estimate(); note = 'word times are ESTIMATED from where the voice is loud: check the captions in the preview, and install whisper for exact times'; }
}
// tidy: in order, no overlaps, every word at least 50 ms and none lasting through the pause after it
const out = []; let prev = 0; for (let k = 0; k < words.length; k++) { let t0 = Math.max(prev, timed[k].t0), t1 = Math.max(t0 + 0.05, timed[k].t1); const next = timed[k + 1]; if (next && next.t0 > t0 + 0.05) t1 = Math.min(t1, next.t0); t1 = Math.min(t1, t0 + 0.25 + 0.09 * norm(words[k]).length); t1 = Math.min(Math.max(t1, t0 + 0.05), seconds); out.push([+t0.toFixed(3), +t1.toFixed(3), words[k]]); prev = t0 + 0.02; }

fs.mkdirSync(path.join(dir, 'audio'), { recursive: true }); writeWav(path.join(dir, 'audio', 'voice.wav'), [a], R); fs.writeFileSync(path.join(dir, 'audio', 'words.json'), '[\n' + out.map(w => '  ' + JSON.stringify(w)).join(',\n') + '\n]\n');
fs.rmSync(tmp, { recursive: true, force: true });
const wps = words.length / (out[out.length - 1][1] - out[0][0]), T = tl.timeline(story, out, 60);
say(`voice: ${how}  ${seconds.toFixed(2)} s  ${words.length} words  ${wps.toFixed(1)} words a second`);
say(`timing: ${note}`);
if (wps < 3.9) say(`The style speaks at about 4.2-4.8 words a second. To match it:  --tempo ${(4.5 / wps * tempo).toFixed(2)}`);
say(`film: ${T.dur.toFixed(2)} s, cuts at ${T.shots.map(s => s.t0.toFixed(2)).join(' ')}`); for (const p of T.problems) say('problem: ' + p);
say(`wrote ${path.join(dir, 'audio', 'voice.wav')} and words.json. Next: node tools/sound.mjs "${dir}"`);
