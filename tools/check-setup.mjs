// Is this computer ready? Checks Node, the browser driver, a browser that can draw with the graphics card, ffmpeg and
// the voices you can use, then (unless --quick) draws one full-quality frame of the demo and says how long a render takes.
//   node tools/check-setup.mjs [--quick]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module';
import { HOME, browsers, gpuFlags, ffmpegPath, openFilm, args, say } from './lib.mjs';

const { opt } = args(); let bad = 0, warn = 0;
const ok = (m) => say('  ok    ' + m), no = (m, fix) => { bad++; say('  FAIL  ' + m + (fix ? '\n        -> ' + fix : '')); }, hm = (m, fix) => { warn++; say('  note  ' + m + (fix ? '\n        -> ' + fix : '')); };
const has = (cmd, a = ['--version']) => { try { const r = spawnSync(cmd, a, { encoding: 'utf8', timeout: 15000, windowsHide: true }); return r.status === 0 ? (r.stdout || r.stderr || '').split('\n')[0].trim() : null; } catch { return null; } };

say(`klien-blocky-shorts setup check  (${os.type()} ${os.release()}, ${os.arch()})\n`);
const major = +process.versions.node.split('.')[0]; major >= 20 ? ok(`Node ${process.versions.node}`) : no(`Node ${process.versions.node} is too old`, 'install Node 20 or newer from https://nodejs.org');
let pup = null; try { pup = createRequire(path.join(HOME, 'x.js'))('puppeteer-core'); ok('browser driver (puppeteer-core) installed'); } catch { no('the browser driver is not installed', `run:  cd "${HOME}"  then  npm install`); }
const list = browsers(); list.length ? ok('browser: ' + list[0] + (list.length > 1 ? `  (+${list.length - 1} more)` : '')) : no('no Chrome, Edge or Chromium found', 'install Google Chrome, or set BLOCKY_BROWSER to the browser program');
const ff = ffmpegPath(), fp = ffmpegPath('ffprobe'); ff ? ok('ffmpeg: ' + (has(ff, ['-version']) || ff).slice(0, 60)) : no('ffmpeg not found', 'install it from https://ffmpeg.org/download.html (Windows: "winget install Gyan.FFmpeg", Mac: "brew install ffmpeg") and open a new terminal');
fp ? ok('ffprobe found') : hm('ffprobe not found (it comes with ffmpeg)', 'tools/compare.mjs needs it');

say('\nVoices (tools/voice.mjs):');
if (process.platform === 'win32') has('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices().Count']) ? ok('Windows system voices (offline, with exact word times)') : hm('Windows system voices are not available');
if (process.platform === 'darwin') has('say', ['-v', '?']) ? ok('macOS "say" voices (offline)') : hm('"say" is not available');
has('espeak-ng') ? ok('espeak-ng (offline, robotic)') : process.platform === 'linux' ? hm('espeak-ng not found', 'install it for an offline voice: sudo apt install espeak-ng') : 0;
has('edge-tts', ['--version']) ? ok('edge-tts (natural online voices; sends your script to Microsoft)') : say('  -     edge-tts not installed (optional: natural online voices, "pip install edge-tts")');
has('whisper', ['--help']) ? ok('whisper (finds word times in any recording)') : say('  -     whisper not installed (optional: exact word times for your own recordings, "pip install openai-whisper")');
say('  You can always use your own recording:  node tools/voice.mjs <film> --file my-voice.wav');

if (pup && list.length && !opt.quick) {
  say('\nDrawing one frame of the demo (this starts a browser and builds two sets; about 20 seconds)...');
  try {
    const film = await openFilm(path.join(HOME, 'template'), { samples: 56, quiet: true }), gpu = film.info.gpu; const a = Date.now(); const jpg = await film.still(1.0); const ms1 = Date.now() - a; const b = Date.now(); await film.still(2.0); await film.still(6.0); const ms = (Date.now() - b) / 2; await film.close();
    ok(`browser started: ${film.exe}`); if (process.platform === 'win32') ok('Direct3D 11 flag in use: ' + gpuFlags().includes('--use-angle=d3d11'));
    /swiftshader|llvmpipe|software|basic render/i.test(gpu) ? no('the browser draws WITHOUT the graphics card: ' + gpu, 'update the graphics driver; on a laptop set the browser to the "high performance" graphics card; on Linux try BLOCKY_GPU_FLAGS="--use-angle=vulkan" or "--use-gl=egl"') : ok('graphics card: ' + gpu);
    jpg.length > 20000 ? ok(`a full-quality frame drew in ${Math.round(ms)} ms (first frame ${ms1} ms)`) : no('the test frame came out empty');
    const fps = 1000 / ms; say(`\nRender speed here: about ${fps.toFixed(1)} frames a second, so a 12-second film (720 frames) takes about ${Math.ceil(720 / fps / 60)} minute${Math.ceil(720 / fps / 60) === 1 ? '' : 's'}, a 30-second film about ${Math.ceil(1800 / fps / 60)}.`);
  } catch (e) { no('the demo frame could not be drawn: ' + String(e.message).slice(0, 400)); }
}
say(bad ? `\n${bad} thing${bad === 1 ? '' : 's'} to fix before you can make a film.` : `\nReady.${warn ? ' (' + warn + ' optional note' + (warn === 1 ? '' : 's') + ' above)' : ''}  Next:  node tools/new-film.mjs my-film --title "My story"`);
process.exit(bad ? 1 : 0);
