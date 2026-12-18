// Shared by the tools: find the film, serve it to a browser, find a browser and ffmpeg, read the story and its timings.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');          // the skill's own folder
export const say = (...a) => console.log(...a);
export function fail(msg) { console.error('\n' + msg + '\n'); process.exit(1); }

// ---- command line:  node tools/x.mjs <film folder> [more] --flag value --switch
export function args(argv = process.argv.slice(2)) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2), eq = k.indexOf('='); if (eq > 0) opt[k.slice(0, eq)] = k.slice(eq + 1); else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) opt[k] = argv[++i]; else opt[k] = true; } else pos.push(a); }
  return { pos, opt };
}
// the film folder: the one named, or the current folder if it is a film
export function filmDir(name) {
  const d = path.resolve(name || '.');
  if (!fs.existsSync(path.join(d, 'film', 'story.js')) || !fs.existsSync(path.join(d, 'index.html'))) fail(`"${d}" is not a film folder (it has no film/story.js).\nMake one with:  node "${path.join(HOME, 'tools', 'new-film.mjs')}" <folder>`);
  return d;
}

// ---- the story and its timings, the same way the page computes them
export async function loadFilm(dir) {
  const bust = '?v=' + Date.now(), { story } = await import(pathToFileURL(path.join(dir, 'film', 'story.js')).href + bust), tl = await import(pathToFileURL(path.join(dir, 'src', 'timeline.js')).href + bust);
  const wf = path.join(dir, 'audio', 'words.json'), words = fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : null;
  return { story, words, T: tl.timeline(story, words, 60), tl };
}

// ---- a tiny static server for the film folder (browsers will not load modules from file://)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.css': 'text/css' };
export async function serve(dir, { port = 0, watch = false } = {}) {
  const root = path.resolve(dir), listeners = new Set();
  const srv = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]);
    if (url === '/__changes') { if (!watch) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); r.write('retry: 2000\n\n'); listeners.add(r); q.on('close', () => listeners.delete(r)); return; }
    const f = path.join(root, url === '/' ? 'index.html' : url);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
    const st = fs.statSync(f), type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', range = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (range) { const a = +range[1], b = range[2] ? +range[2] : st.size - 1; r.writeHead(206, { 'content-type': type, 'content-range': `bytes ${a}-${b}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'cache-control': 'no-store' }); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
    r.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok, no) => { srv.once('error', no); srv.listen(port, '127.0.0.1', ok); });
  if (watch) { let timer = 0; const ping = () => { clearTimeout(timer); timer = setTimeout(() => { for (const r of listeners) r.write('data: changed\n\n'); }, 150); }; for (const d of ['src', 'film', 'audio', 'assets']) { const p = path.join(root, d); if (fs.existsSync(p)) try { fs.watch(p, { recursive: true }, ping); } catch { fs.watch(p, ping); } } try { fs.watch(path.join(root, 'index.html'), ping); } catch { } }
  return { url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise(r => { for (const l of listeners) l.end(); srv.close(r); srv.closeAllConnections?.(); }) };
}

// ---- browsers: Chrome first, then Edge, then Chromium. BLOCKY_BROWSER names one outright.
export function browsers() {
  const out = [], add = f => { if (f && fs.existsSync(f) && !out.includes(f)) out.push(f); }, E = process.env;
  add(E.BLOCKY_BROWSER); add(E.CHROME_PATH);
  if (process.platform === 'win32') { const roots = [E.PROGRAMFILES, E['PROGRAMFILES(X86)'], E.LOCALAPPDATA].filter(Boolean); for (const r of roots) add(path.join(r, 'Google/Chrome/Application/chrome.exe')); for (const r of roots) add(path.join(r, 'Microsoft/Edge/Application/msedge.exe')); for (const r of roots) add(path.join(r, 'Chromium/Application/chrome.exe')); }
  else if (process.platform === 'darwin') { for (const r of ['/Applications', path.join(os.homedir(), 'Applications')]) { add(path.join(r, 'Google Chrome.app/Contents/MacOS/Google Chrome')); add(path.join(r, 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge')); add(path.join(r, 'Chromium.app/Contents/MacOS/Chromium')); } }
  else { for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable']) { const w = spawnSync('which', [n], { encoding: 'utf8' }); if (w.status === 0) add(w.stdout.trim()); } add('/snap/bin/chromium'); }
  return out;
}
// the graphics card must do the drawing. Direct3D 11 is the reliable path on Windows; elsewhere the browser's default is used.
export const gpuFlags = () => ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(process.env.BLOCKY_GPU_FLAGS ? process.env.BLOCKY_GPU_FLAGS.split(/\s+/).filter(Boolean) : [])];

export function puppeteer() {
  for (const base of [path.join(process.cwd(), 'x.js'), path.join(HOME, 'x.js')]) { try { return createRequire(base)('puppeteer-core'); } catch { } }
  fail(`The browser driver is not installed yet. In the skill folder run:\n  cd "${HOME}"\n  npm install`);
}
// start a headless browser on the first installed one that works (some PCs have a browser that will not start headless)
export async function launch(extra = []) {
  const P = puppeteer(), list = browsers(), errors = [];
  if (!list.length) fail('No Chrome, Edge or Chromium was found. Install Google Chrome, or set BLOCKY_BROWSER to the browser program.');
  for (const exe of list) { try { const b = await P.launch({ executablePath: exe, headless: 'new', protocolTimeout: 0, args: ['--force-device-scale-factor=1', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', ...gpuFlags(), ...extra] }); b.exe = exe; return b; } catch (e) { errors.push(`${exe}: ${String(e.message).split('\n')[0]}`); } }
  fail('No browser would start:\n  ' + errors.join('\n  '));
}
// open the film page and wait until it can draw. quality 'final' = full size, n samples a frame; 'live' = the preview's quality.
export async function openFilm(dir, { quality = 'final', samples = 48, captions = true, quiet = false, query = '' } = {}) {
  const srv = await serve(dir), browser = await launch(), page = await browser.newPage(); let pageError = null;
  page.on('console', m => { if (!quiet && ['error', 'warn', 'warning'].includes(m.type()) && !/GPU stall|Canvas2D|willReadFrequently|favicon|Failed to load resource|X3577|Film problems/.test(m.text())) say('  [' + m.type() + ']', m.text().slice(0, 1200)); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon|audio\/(words\.json|mix\.wav|voice\.wav)/.test(r.url())) say(`  missing file (${r.status()}): ${r.url()}`); });
  page.on('pageerror', e => { pageError = String(e.stack || e).slice(0, 1500); }); page.on('requestfailed', r => { if (!/favicon|words\.json|\.wav/.test(r.url())) say('  missing file:', r.url()); });
  await page.setViewport({ width: 1080, height: 1920 }); const t0 = Date.now();
  await page.goto(`${srv.url}/index.html?q=${quality}&n=${samples}&ln=${samples}${captions ? '' : '&cap=0'}&ui=0${query}`);
  const close = async () => { await browser.close().catch(() => { }); await srv.close(); };
  try { await page.waitForFunction('window.READY === true || window.ERR', { timeout: 300000 }); } catch { await close(); fail('The film page did not finish loading in 5 minutes.' + (pageError ? '\n' + pageError : '')); }
  const err = await page.evaluate(() => window.ERR); if (err) { await close(); fail('The film has a problem:\n' + err); }
  const info = await page.evaluate(() => ({ ...window.__film, gpu: (() => { const gl = window.__engine.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; })() }));
  // draw second t and return the picture as a JPEG buffer
  const still = async (t, q = 0.93) => { const e = await page.evaluate(t => { try { window.renderOut(t); const gl = window.__engine.r.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return window.ERR || null; } catch (e) { return String(e.stack || e); } }, +t); if (e) throw new Error(e); const d = await page.evaluate(q => document.getElementById('c').toDataURL('image/jpeg', q), q); return Buffer.from(d.split(',')[1], 'base64'); };
  return { page, browser, info, still, close, loadMs: Date.now() - t0, exe: browser.exe };
}

// ---- ffmpeg / ffprobe: on the PATH, or named by FFMPEG
export function ffmpegPath(name = 'ffmpeg') {
  const env = process.env[name.toUpperCase()]; if (env && fs.existsSync(env)) return env;
  if (name === 'ffprobe' && process.env.FFMPEG) { const p = path.join(path.dirname(process.env.FFMPEG), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'); if (fs.existsSync(p)) return p; }
  return spawnSync(name, ['-version'], { encoding: 'utf8' }).status === 0 ? name : null;
}
export function ffmpeg(a, o = {}) { const exe = ffmpegPath(); if (!exe) fail('ffmpeg was not found. Install it (https://ffmpeg.org/download.html) and make sure "ffmpeg -version" works in a terminal, or set FFMPEG to its full path.'); const r = spawnSync(exe, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 28, ...o }); if (r.status !== 0) throw new Error('ffmpeg failed: ' + (r.stderr || r.error || '').toString().slice(-1500)); return r; }

// ---- WAV in and out (16-bit or float in, mono/stereo float arrays inside)
export function readWav(file) {
  const b = fs.readFileSync(file); if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(file + ' is not a WAV file');
  let p = 12, fmt = null, data = null; while (p + 8 <= b.length) { const id = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }; if (id === 'data') { data = b.subarray(p + 8, Math.min(b.length, p + 8 + n)); break; } p += 8 + n + (n & 1); }
  if (!fmt || !data) throw new Error(file + ' has no sound data'); const bytes = fmt.bits / 8, frames = Math.floor(data.length / (bytes * fmt.ch)), ch = Array.from({ length: fmt.ch }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) for (let c = 0; c < fmt.ch; c++) { const o = (i * fmt.ch + c) * bytes; ch[c][i] = fmt.tag === 3 ? (bytes === 4 ? data.readFloatLE(o) : data.readDoubleLE(o)) : bytes === 2 ? data.readInt16LE(o) / 32768 : bytes === 3 ? data.readIntLE(o, 3) / 8388608 : bytes === 4 ? data.readInt32LE(o) / 2147483648 : (data[o] - 128) / 128; }
  return { rate: fmt.rate, ch, frames, seconds: frames / fmt.rate };
}
export function writeWav(file, ch, rate = 48000) {
  const n = ch[0].length, b = Buffer.alloc(44 + n * ch.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * ch.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch.length, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * ch.length * 2, 28); b.writeUInt16LE(ch.length * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * ch.length * 2, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch.length; c++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ch[c][i] * 32767))), 44 + (i * ch.length + c) * 2);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b);
}
