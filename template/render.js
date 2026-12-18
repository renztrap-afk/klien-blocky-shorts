// Renders this film to an MP4 with a headless Chrome/Edge (puppeteer-core) and ffmpeg.
//
//   node render.js                    -> render/<folder name>.mp4  (1080 x 1920, 60 fps, with audio/mix.wav if it is there)
//   node render.js 2                  -> two browsers at once (faster if the graphics card has the memory; default 1)
//   ONLY=2,3 node render.js           -> draw only chunks 2 and 3 again (a chunk is 2 seconds), then run it once more to join
//   (a render that was stopped carries on where it was; after any change to the film it starts again by itself)
//   PREVIEW=1 node render.js          -> half size, 30 fps, 12 samples: render/preview/video.mp4 (a quick look at the motion)
//   node render.js snap 1.5 4 8.2     -> snaps/<t>.jpg stills
// Settings (environment): SAMPLES (renders averaged into each frame, default 56), FPS (60), DUR (seconds; default: the
// film's own length from film/story.js and audio/words.json), BLOCKY_BROWSER (a browser program), BLOCKY_ENCODER
// (auto | nvenc | amf | qsv | videotoolbox | vaapi | x264), FFMPEG (the ffmpeg program).
//
// How it works: every frame is a pure function of its time, so the film is cut into 2-second chunks that can be drawn
// in any order, kept if a render is stopped, and drawn again one at a time. The page has one 1080 x 1920 canvas; its
// pixels are read straight from the graphics card, handed to a Web Worker and sent to this script over a local
// WebSocket, and ffmpeg gets raw RGBA (lossless until the final encode).
//
// Adapted from the film template of VideoHub. MIT License, Copyright (c) 2026 VideoHub contributors; the full
// notice is in CREDITS.md next to this file (and in licenses/VideoHub-LICENSE.txt of the klien-blocky-shorts skill).
// It still answers to VideoHub's names (VIDEOHUB_ENCODER, VIDEOHUB_BROWSER, WK, ONLY, PREVIEW), so the film can be
// queued there, but it needs none of that.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn, spawnSync, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

// puppeteer-core: from this folder's node_modules, else from the skill that made this film (.blocky.json, written by
// tools/new-film.mjs, or BLOCKY_SHORTS_HOME), else from a VideoHub install
function load(name) {
  const homes = []; try { homes.push(JSON.parse(fs.readFileSync(path.join(__dirname, '.blocky.json'), 'utf8')).skill); } catch (e) { }
  homes.push(process.env.BLOCKY_SHORTS_HOME, path.join(__dirname, '..'), process.env.VIDEOHUB_DIR, process.env.VIDEOHUB_HOME);
  const tries = [() => require(name)];
  for (const d of homes.filter(Boolean)) tries.push(() => require(require.resolve(name, { paths: [d] })));
  for (const t of tries) { try { return t(); } catch (e) { } }
  return null;
}
function loadPuppeteer() {
  const p = load('puppeteer-core'); if (p) return p;
  console.error('The browser driver (puppeteer-core) was not found. Run "npm install" in this film folder, or in the klien-blocky-shorts skill folder.');
  process.exit(2);
}
// every installed browser that can be started, best first: the one named by BLOCKY_BROWSER, then Chrome, Edge, Chromium
function browserPaths() {
  const E = process.env, c = [E.BLOCKY_BROWSER, E.CHROME, E.CHROME_PATH, E.VIDEOHUB_BROWSER];
  if (process.platform === 'win32') { const roots = [E.PROGRAMFILES, E['PROGRAMFILES(X86)'], E.LOCALAPPDATA].filter(Boolean); for (const app of ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'Chromium/Application/chrome.exe']) for (const r of roots) c.push(path.join(r, app)); }
  for (const dir of ['/Applications', path.join(os.homedir(), 'Applications')]) for (const name of ['Google Chrome', 'Microsoft Edge', 'Chromium']) c.push(path.join(dir, name + '.app', 'Contents', 'MacOS', name));
  for (const dir of (E.PATH || '').split(path.delimiter)) for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable']) { if (dir && !/snap|flatpak/i.test(dir)) c.push(path.join(dir, name)); }
  const ok = x => {
    if (!fs.existsSync(x) || /[\\/](snap|flatpak)[\\/]/i.test(x)) return false;
    try { const real = fs.realpathSync(x), st = fs.statSync(real); if (!st.isFile() || /[\\/](snap|flatpak)[\\/]/i.test(real)) return false; fs.accessSync(real, fs.constants.X_OK); if (st.size < 65536 && /snap run|\/snap\/|flatpak run/.test(String(fs.readFileSync(real, 'utf8')))) return false; } catch { return false; }
    return true;
  };
  const found = [...new Set(c.filter(Boolean))].filter(ok);
  if (!found.length) { console.error('No Chrome, Edge or Chromium was found. Install Google Chrome, or set BLOCKY_BROWSER to the browser program.'); process.exit(2); }
  return found;
}
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const PREVIEW = process.env.PREVIEW === '1';
const FPS = +(process.env.FPS || 60), CH = 120, VW = 1080, VH = 1920;
let DUR = +(process.env.DUR || 0);                   // 0 = ask the film (filmLength below)
const PAGE = process.env.PAGE || 'index.html';
// the film is ES modules + WebGL: it is served from this folder over a local port, at full quality (?q=final)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
let pageURL = null;
function servePage() { return new Promise(ok => { const root = __dirname, s = require('http').createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); s.unref(); s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${s.address().port}/${PAGE}?q=final&ui=0&n=${process.env.SAMPLES || (PREVIEW ? 12 : 56)}`)); }); }
// the film's length: the same sum the page does, from the story and the voice's word times
async function filmLength() {
  const { story } = await import(pathToFileURL(path.join(__dirname, 'film', 'story.js')).href), { timeline } = await import(pathToFileURL(path.join(__dirname, 'src', 'timeline.js')).href);
  const wf = path.join(__dirname, 'audio', 'words.json'), T = timeline(story, fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : null, 60);
  if (T.draft) console.log('NOTE: no voice timings (audio/words.json): rendering with draft timing.'); for (const p of T.problems) console.log('problem: ' + p);
  return T.dur;
}
const fps = PREVIEW ? Math.min(FPS, 30) : FPS, scale = PREVIEW ? 0.5 : 1; let TOTAL = 0;
const OUT = path.join(__dirname, PREVIEW ? 'render/preview' : 'render/chunks');

// ---------- encoders (the table VideoHub uses; quality checked against a lossless reference)
const ENCODER_ARGS = {
  nvenc: [['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', '20', '-b:v', '0', '-maxrate', '250M', '-bufsize', '500M', '-level', '5.2', '-spatial-aq', '1', '-temporal-aq', '1', '-rc-lookahead', '32', '-bf', '3', '-b_ref_mode', 'middle']],
  amf: [['-c:v', 'h264_amf', '-usage', 'transcoding', '-quality', 'quality', '-rc', 'cqp', '-qp_i', '14', '-qp_p', '16', '-qp_b', '18', '-bf', '3'],
    ['-c:v', 'h264_amf', '-usage', 'transcoding', '-quality', 'quality', '-rc', 'cqp', '-qp_i', '14', '-qp_p', '16', '-qp_b', '18']],
  qsv: [['-c:v', 'h264_qsv', '-preset', 'veryslow', '-global_quality', '18', '-look_ahead', '1']],
  vaapi: [['-vaapi_device', '/dev/dri/renderD128', '-vf', 'format=nv12,hwupload', '-c:v', 'h264_vaapi', '-qp', '18']],
  videotoolbox: [['-c:v', 'h264_videotoolbox', '-q:v', '65'], ['-c:v', 'h264_videotoolbox', '-b:v', '10M']],
  x264: [['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16']],
  lossless: [['-c:v', 'libx264rgb', '-preset', 'ultrafast', '-qp', '0']],   // for checks only (huge files)
};
const probe = args => spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=640x360:r=30', '-frames:v', '5', '-pix_fmt', 'yuv420p', ...args, '-f', 'null', '-'], { stdio: 'ignore', timeout: 20000, windowsHide: true }).status === 0;
function pickEncoder() {
  const want = String(process.env.BLOCKY_ENCODER || process.env.VIDEOHUB_ENCODER || 'auto').toLowerCase();
  const works = n => { const candidates = ENCODER_ARGS[n] || []; return (n === 'videotoolbox' && os.arch?.() !== 'arm64' ? [...candidates].reverse() : candidates).find(probe) || null; };
  if (want === 'x264' || want === 'lossless') return { name: want, args: ENCODER_ARGS[want][0] };
  for (const n of want === 'auto' ? (process.env.VIDEOHUB_ENCODER_ORDER?.split(',') || ({ Linux: ['nvenc', 'vaapi', 'qsv'], Darwin: ['videotoolbox'] })[os.type?.()] || ['nvenc', 'amf', 'qsv']) : [want]) { const a = works(n); if (a) return { name: n, args: a }; }
  if (want !== 'auto') console.log(`encoder ${want} does not work on this PC: using x264`);
  return { name: 'x264', args: ENCODER_ARGS.x264[0] };
}
let ENC = null;
// ffmpeg for one chunk: raw RGBA frames or PNG screenshots in, the chosen encoder out
function encoder(input, out) {
  const inArgs = input === 'raw' ? ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${VW}x${VH}`, '-framerate', String(fps), '-i', '-']
    : ['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-'];
  // RGB → YUV with the BT.601 matrix (what x264 got before; old and new chunks of a film match) and the file says so:
  // left to itself AMF marks its output BT.709, so players showed BT.601 colours as BT.709 (a visible shift)
  const size = input === 'raw' && scale !== 1 ? `${Math.round(VW * scale)}:${Math.round(VH * scale)}:flags=bicubic:` : '';
  const encodeArgs = [...ENC.args], filterAt = encodeArgs.indexOf('-vf'), extraFilter = filterAt >= 0 ? encodeArgs.splice(filterAt, 2)[1] : '';
  const pix = ENC.name === 'lossless' ? ['-pix_fmt', 'rgb24'] : ['-vf', `scale=${size}out_color_matrix=bt601:out_range=tv${extraFilter ? ',' + extraFilter : ''}`, '-pix_fmt', 'yuv420p', '-colorspace', 'smpte170m', '-color_range', 'tv'];
  if (ENC.name === 'lossless' && size) pix.unshift('-vf', `scale=${size.slice(0, -1)}`);
  return spawn(FFMPEG, ['-y', '-loglevel', 'error', ...inArgs, ...encodeArgs, ...pix, '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
}

// ---------- page side of the raw path (runs in the page): is the canvas the whole picture? then read it every frame
// and pass it to a worker that sends it over the WebSocket; at most 2 frames in flight (the script acks each one)
function pageRaw(VW, VH, url) {
  try { window.renderOut(0); } catch (e) { return 'renderOut(0) failed'; }
  const cs = [...document.querySelectorAll('canvas')];
  if (cs.length !== 1) return cs.length + ' canvases on the page';
  const c = cs[0];
  if (c.width !== VW || c.height !== VH) return `the canvas is ${c.width}x${c.height}, not ${VW}x${VH}`;
  const r = c.getBoundingClientRect();
  if (Math.round(r.left) || Math.round(r.top) || Math.round(r.width) !== VW || Math.round(r.height) !== VH) return 'the canvas is not shown at 0,0 at full size';
  for (let e = c; e && e !== document.documentElement; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.opacity !== '1' || s.filter !== 'none' || s.mixBlendMode !== 'normal' || s.clipPath !== 'none' || (s.maskImage && s.maskImage !== 'none')) return 'the canvas or a parent has opacity, a filter, a blend mode or a mask';
  }
  for (const e of document.body.querySelectorAll('*')) {
    if (e === c || e.contains(c) || /^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT|TITLE)$/.test(e.tagName)) continue;
    const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) continue;
    const b = e.getBoundingClientRect(); if (b.width > 0 && b.height > 0 && b.right > 0 && b.bottom > 0 && b.left < VW && b.top < VH) return `another visible element (<${e.tagName.toLowerCase()}>) over the page`;
  }
  for (const e of [document.documentElement, document.body, c.parentElement]) for (const ps of ['::before', '::after']) { const s = e && getComputedStyle(e, ps); if (s && s.content && s.content !== 'none' && s.content !== 'normal') return 'a ::before/::after element on the page'; }
  let read, flip = false;
  const g = c.getContext('2d');   // the page's own context (null when it is WebGL)
  if (g) {
    const cs2 = g.getContextAttributes ? g.getContextAttributes().colorSpace : 'srgb';
    if (cs2 && cs2 !== 'srgb') return 'the canvas colour space is ' + cs2;
    read = () => g.getImageData(0, 0, VW, VH).data.buffer;
  } else {
    const gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return 'the canvas has no 2D or WebGL context';
    flip = true;   // WebGL rows come bottom-up; read in the same task as the drawing (no preserveDrawingBuffer needed)
    read = () => { const px = new Uint8Array(VW * VH * 4); gl.readPixels(0, 0, VW, VH, gl.RGBA, gl.UNSIGNED_BYTE, px); return px.buffer; };
  }
  const src = `let ws;onmessage=e=>{const m=e.data;if(m.url){ws=new WebSocket(m.url);ws.binaryType='arraybuffer';ws.onopen=()=>postMessage({open:1});ws.onmessage=()=>postMessage({ack:1});ws.onerror=()=>postMessage({err:'the frame socket failed'});ws.onclose=()=>postMessage({err:'the frame socket closed'});return}
const px=new Uint8Array(m.buf),W=m.w*4;if(m.flip){const t=new Uint8Array(W);for(let a=0,b=m.h-1;a<b;a++,b--){const A=a*W,B=b*W;t.set(px.subarray(A,A+W));px.copyWithin(A,B,B+W);px.set(t,B)}}
const u=new Uint32Array(m.buf);for(let i=0;i<u.length;i++)if((u[i]>>>24)!==255){postMessage({err:'transparent pixels in frame '+m.f});return}ws.send(new Blob([px]))}`;   // a Blob, not the ArrayBuffer: ~2.5x faster through Chromium's socket (measured)
  const wk = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  const st = { inflight: 0, err: null, wake: null, open: false };
  wk.onmessage = e => { const d = e.data; if (d.ack) st.inflight--; if (d.err) st.err = d.err; if (d.open) st.open = true; const w = st.wake; st.wake = null; if (w) w(); };
  wk.onerror = e => { st.err = 'worker: ' + (e.message || e); const w = st.wake; st.wake = null; if (w) w(); };
  const wait = () => new Promise(r => { st.wake = r; });
  window.__vhRaw = {
    open: async () => { wk.postMessage({ url }); while (!st.open && !st.err) await wait(); if (st.err) throw new Error(st.err); },
    chunk: async (a, b, fps) => {
      const errors = [];
      for (let f = a; f < b; f++) {
        while (st.inflight >= 2 && !st.err) await wait();
        if (st.err) throw new Error(st.err);
        try { window.renderOut(f / fps); } catch (e) { if (errors.length < 20) errors.push('t=' + f / fps + ' ' + (e.stack || e)); }
        const buf = read(); st.inflight++; wk.postMessage({ buf, flip, w: VW, h: VH, f }, [buf]);
      }
      while (st.inflight > 0 && !st.err) await wait();
      if (st.err) throw new Error(st.err);
      return errors;
    },
  };
  return null;
}

// ---------- one browser per worker: the page, and how it hands over frames
async function openPage(br, sockets, id) {
  const p = await br.newPage();
  p.on('pageerror', e => console.error('PAGE ERROR', e.message));
  await p.setViewport({ width: VW, height: VH, deviceScaleFactor: 1 });
  await p.goto(pageURL);
  await p.waitForFunction('window.READY === true || window.ERR', { timeout: 300000 });
  const bad = await p.evaluate(() => window.ERR); if (bad) throw new Error('The film has a problem:\n' + bad);
  const cdp = await p.target().createCDPSession();
  const shot = async (t, format = 'png') => {
    const err = await p.evaluate(t => { try { window.renderOut(t); return null; } catch (e) { return String(e.stack || e); } }, t);
    if (err) console.error('t=' + t, err);
    const { data } = await cdp.send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 92 } : {}), optimizeForSpeed: true, clip: { x: 0, y: 0, width: VW, height: VH, scale } });
    return Buffer.from(data, 'base64');
  };
  let raw = null;
  if (sockets && (process.env.BLOCKY_TRANSPORT || process.env.VIDEOHUB_TRANSPORT) !== 'png') {
    const why = await p.evaluate(pageRaw, VW, VH, `ws://127.0.0.1:${sockets.port}/?w=${id}`).catch(e => 'page check failed: ' + e.message);
    if (why) console.log(`[w${id}] frames: PNG screenshots (${why})`);
    else {
      const conn = sockets.wait(id);
      await p.evaluate(() => window.__vhRaw.open());
      raw = await conn;
      console.log(`[w${id}] frames: raw canvas pixels`);
    }
  }
  return { page: p, shot, raw };
}

// the frame server: one WebSocket per worker page (a minimal built-in server: no package needed, and it streams each
// frame to ffmpeg as it arrives, unmasked in place, instead of collecting 8 MB messages first; the "ws" package spent
// ~15 ms of this script's single thread per 1080p frame doing that and capped renders at ~30 fps)
function frameServer() {
  const http = require('http'), crypto = require('crypto');
  return new Promise((resolve, reject) => {
    const waiting = new Map();   // worker id → the page that is about to connect (a restarted page connects again)
    const srv = http.createServer((q, r) => { r.writeHead(404); r.end(); });
    srv.on('upgrade', (req, sock) => {
      const id = new URL(req.url, 'http://x').searchParams.get('w'), w = waiting.get(id), key = req.headers['sec-websocket-key'];
      if (!w || !key) return sock.destroy();
      waiting.delete(id); sock.setNoDelay(true);
      sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
      w(wsConn(sock));
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve({ port: srv.address().port, close: () => srv.close(), wait: id => new Promise(r => waiting.set(String(id), r)) }));
  });
}
// XOR the client mask into b in place (phase = payload bytes already unmasked), 4 bytes at a time where aligned
function unmask(b, m, ph) {
  let i = 0; const n = b.length;
  while (i < n && ((b.byteOffset + i) & 3)) { b[i] ^= m[(ph + i) & 3]; i++; }
  const words = (n - i) >> 2;
  if (words) { const k = (ph + i) & 3, m32 = new Uint32Array(new Uint8Array([m[k], m[(k + 1) & 3], m[(k + 2) & 3], m[(k + 3) & 3]]).buffer)[0], u = new Uint32Array(b.buffer, b.byteOffset + i, words); for (let j = 0; j < words; j++) u[j] ^= m32; i += words * 4; }
  while (i < n) { b[i] ^= m[(ph + i) & 3]; i++; }
}
// a WebSocket connection read as a stream: c.onData(piece) for each piece of a binary message, c.onEnd() when it ends
function wsConn(sock) {
  const c = { sock, onData: null, onEnd: null, closed: false, send: t => { const b = Buffer.from(t); sock.write(Buffer.concat([Buffer.from([0x81, b.length]), b])); } };
  let head = null, left = 0, mask = null, ph = 0, op = 0, fin = false, ctl = null, cop = 0;
  const done = () => {
    if (ctl) { const o = cop; const body = Buffer.concat(ctl); ctl = null; if (o === 8) { c.closed = true; sock.end(); } else if (o === 9) sock.write(Buffer.concat([Buffer.from([0x8a, body.length]), body])); return; }
    if (fin && c.onEnd) c.onEnd();
  };
  sock.on('data', d => {
    let buf = head ? Buffer.concat([head, d]) : d, i = 0; head = null;
    while (i < buf.length) {
      if (left > 0) {
        const n = Math.min(left, buf.length - i), piece = buf.subarray(i, i + n);
        unmask(piece, mask, ph); ph = (ph + n) & 3; left -= n; i += n;
        if (ctl) ctl.push(Buffer.from(piece)); else if (c.onData) c.onData(piece);
        if (!left) done();
        continue;
      }
      if (buf.length - i < 2) { head = Buffer.from(buf.subarray(i)); break; }
      const b0 = buf[i], b1 = buf[i + 1], l7 = b1 & 0x7f, hl = 2 + (l7 === 126 ? 2 : l7 === 127 ? 8 : 0) + (b1 & 0x80 ? 4 : 0);
      if (buf.length - i < hl) { head = Buffer.from(buf.subarray(i)); break; }
      const len = l7 === 126 ? buf.readUInt16BE(i + 2) : l7 === 127 ? Number(buf.readBigUInt64BE(i + 2)) : l7;
      mask = b1 & 0x80 ? Buffer.from(buf.subarray(i + hl - 4, i + hl)) : Buffer.alloc(4); ph = 0; i += hl; left = len;
      const o = b0 & 0x0f;
      if (o >= 8) { ctl = []; cop = o; } else { if (o) op = o; fin = !!(b0 & 0x80); }
      if (!left) done();
    }
  });
  sock.on('close', () => { c.closed = true; }); sock.on('error', () => { c.closed = true; });
  return c;
}

// one chunk through the raw path: frames arrive in order on the socket and go to ffmpeg piece by piece. A frame is acked
// (the page keeps at most 2 in flight) once ffmpeg's pipe holds at most one frame; above two frames the socket pauses
// and resumes on 'drain'
async function rawChunk(w, a, b, tmp, hold) {
  const FRAME = VW * VH * 4, ff = hold.ff = encoder('raw', tmp), s = w.raw, sock = s.sock;
  let n = 0, got = 0, acks = 0, paused = false, bad = null;
  const flush = () => { if (ff.stdin.writableLength <= FRAME) for (; acks > 0; acks--) s.send('k'); };
  const onDrain = () => { if (paused) { paused = false; sock.resume(); } flush(); };
  ff.stdin.on('drain', onDrain); ff.stdin.on('error', () => { });
  s.onData = piece => { got += piece.length; ff.stdin.write(piece); if (!paused && ff.stdin.writableLength > 2 * FRAME) { paused = true; sock.pause(); } };
  s.onEnd = () => { n++; if (got !== FRAME && !bad) bad = `frame ${n} has ${got} bytes, not ${FRAME}`; got = 0; acks++; flush(); };
  const closed = new Promise(r => ff.on('close', r));
  try {
    const errors = await Promise.race([w.page.evaluate((a, b, fps) => window.__vhRaw.chunk(a, b, fps), a, b, fps), closed.then(code => { throw new Error('ffmpeg stopped (code ' + code + ')'); })]);
    for (const e of errors) console.error(e);
    if (bad) throw new Error(bad);
    if (n !== b - a) throw new Error(`chunk got ${n} of ${b - a} frames`);
  } catch (e) { try { ff.kill(); } catch (x) { } throw e; }
  finally { s.onData = s.onEnd = null; ff.stdin.off('drain', onDrain); paused = false; sock.resume(); }   // resume before end(): a paused socket would keep the last frame back
  ff.stdin.end(); return { ff, code: await closed };
}
async function shotChunk(w, a, b, tmp, hold) {
  const ff = hold.ff = encoder('png', tmp), closed = new Promise(r => ff.on('close', r));
  for (let f = a; f < b; f++) { const buf = await w.shot(f / fps); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); return { ff, code: await closed };
}

(async () => {
  const puppeteer = loadPuppeteer(), exes = browserPaths(); pageURL = await servePage();
  if (!DUR) DUR = await filmLength(); TOTAL = Math.round(DUR * fps);
  // 2D canvases are drawn in software: Chromium moves a canvas that is read back often (the raw path) to software
  // drawing anyway, and with both paths on the same rasteriser raw frames and screenshots are pixel-identical (WebGL is
  // not affected)
  // The graphics card must do the drawing. Direct3D 11 is the reliable path on Windows; elsewhere the browser's own default is used.
  const flags = ['--force-device-scale-factor=1', '--hide-scrollbars', '--disable-accelerated-2d-canvas', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(process.env.BLOCKY_GPU_FLAGS ? process.env.BLOCKY_GPU_FLAGS.split(/\s+/).filter(Boolean) : [])];
  // some PCs have a browser that will not start headless: the first one that starts is used from then on
  let exe = null; const launch = async () => { const errs = []; for (const x of exe ? [exe] : exes) { try { const b = await puppeteer.launch({ executablePath: x, headless: 'new', protocolTimeout: 0, args: flags }); exe = x; return b; } catch (e) { errs.push(x + ': ' + String(e.message).split('\n')[0]); } } throw new Error('No browser would start:\n  ' + errs.join('\n  ')); };

  if (process.argv[2] === 'snap') {
    const br = await launch(), w = await openPage(br, null, 0), dir = path.join(__dirname, 'snaps'); fs.mkdirSync(dir, { recursive: true });
    for (const a of process.argv.slice(3)) fs.writeFileSync(path.join(dir, `${a}.jpg`), await w.shot(+a, 'jpeg'));
    await br.close(); return;
  }

  const W = Math.max(1, +process.argv[2] || +process.env.WK || 1);
  fs.mkdirSync(OUT, { recursive: true });
  const chunkFrames = PREVIEW ? TOTAL : CH, nCh = Math.ceil(TOTAL / chunkFrames);
  const cf = c => path.join(OUT, `c_${String(c).padStart(3, '0')}.mp4`);
  const only = !PREVIEW && process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  // A chunk already on disk is kept, so a stopped render carries on where it was. Chunks are only good for the film as it
  // was when they were drawn: render/chunks.json holds a fingerprint of the film's files, its length and its quality, and
  // when that changes every chunk is drawn again. ONLY=... is the exception: it redraws just the chunks you name.
  const stamp = (() => { const h = require('crypto').createHash('sha1'), add = f => { if (fs.statSync(f).isDirectory()) { for (const x of fs.readdirSync(f).sort()) add(path.join(f, x)); } else if (/\.(js|mjs|json|html)$/.test(f)) h.update(f.slice(__dirname.length)).update(fs.readFileSync(f)); else h.update(f.slice(__dirname.length) + fs.statSync(f).size); };
    for (const d of ['index.html', 'src', 'film', 'assets', 'audio/words.json']) { const f = path.join(__dirname, d); if (fs.existsSync(f)) add(f); } return JSON.stringify({ film: h.digest('hex'), frames: TOTAL, fps, samples: String(process.env.SAMPLES || 56) }); })();
  const sf = path.join(__dirname, 'render', 'chunks.json'), same = fs.existsSync(sf) && fs.readFileSync(sf, 'utf8') === stamp;
  if (!PREVIEW && !only && !process.env.VIDEOHUB_JOB && (!same || process.env.FRESH === '1')) { let n = 0; for (const f of fs.readdirSync(OUT)) if (/^c_\d+\.mp4/.test(f)) { fs.rmSync(path.join(OUT, f)); n++; } if (n) console.log('the film changed since the last render: drawing every chunk again'); }
  if (!PREVIEW) fs.writeFileSync(sf, stamp);
  if (only) for (const c of only) fs.rmSync(cf(c), { force: true });
  const queue = []; for (let c = 0; c < nCh; c++) if ((PREVIEW || !fs.existsSync(cf(c))) && (!only || only.includes(c))) queue.push(c);
  console.log(`${queue.length}/${nCh} chunks to render (${DUR.toFixed(2)} s, ${TOTAL} frames)`);
  const join = () => {
    const list = path.join(__dirname, 'render', 'list.txt'), video = path.join(__dirname, 'render', 'video.mp4'), name = process.env.NAME || path.basename(__dirname), out = path.join(__dirname, 'render', name + '.mp4'), mix = path.join(__dirname, 'audio', 'mix.wav');
    for (let c = 0; c < nCh; c++) if (!fs.existsSync(cf(c))) { console.log(`chunk ${c} is missing: run "node render.js" to draw it`); return; }
    fs.writeFileSync(list, Array.from({ length: nCh }, (_, c) => `file '${cf(c).split(path.sep).join('/')}'`).join('\n'));
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
    if (process.env.VIDEOHUB_JOB) return;   // VideoHub's queue adds the sound itself
    if (fs.existsSync(mix)) execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', video, '-i', mix, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(DUR), '-movflags', '+faststart', out]);
    else { fs.copyFileSync(video, out); console.log('NOTE: no audio/mix.wav, so the video is silent. Make the sound with tools/voice.mjs and tools/sound.mjs, then run this again (the picture is kept).'); }
    console.log('done: ' + out);
  };
  if (!queue.length) { if (!PREVIEW && !only) join(); console.log('done 0s'); return; }
  ENC = pickEncoder(); console.log(`encoder: ${ENC.name} (${ENC.args[1]})`);
  const sockets = (process.env.BLOCKY_TRANSPORT || process.env.VIDEOHUB_TRANSPORT) === 'png' ? null : await frameServer().catch(e => { console.log('frames: PNG screenshots (' + e.message + ')'); return null; });
  const T0 = Date.now(); let done = 0, frames = 0;
  // a chunk that takes far longer than it should (a hung page or ffmpeg) is killed and rendered again, up to 3 times
  const budget = n => 60000 + n * 2000;
  await Promise.all(Array.from({ length: Math.min(W, queue.length) }, async (_, id) => {
    let br = await launch(), w = await openPage(br, sockets, id);
    const restart = async () => { try { await Promise.race([br.close(), new Promise(r => setTimeout(r, 5000))]); } catch (e) { } try { br.process() && br.process().kill(); } catch (e) { } br = await launch(); w = await openPage(br, sockets, id); };
    while (queue.length) {
      const c = queue.shift(), a = c * chunkFrames, b = Math.min(TOTAL, a + chunkFrames), tmp = cf(c) + '.tmp.mp4';
      for (let attempt = 1; ; attempt++) {
        const hold = {}; let timer = null;
        const run = (w.raw ? rawChunk(w, a, b, tmp, hold) : shotChunk(w, a, b, tmp, hold)).then(r => r.code);
        const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error(`chunk ${c} took longer than ${budget(b - a) / 1000}s`), { timeout: true })), budget(b - a)); });
        try {
          const code = await Promise.race([run, timeout]);
          if (code !== 0) throw new Error(`ffmpeg failed on chunk ${c} (code ${code})`);
          break;
        } catch (e) {
          run.catch(() => { }); try { hold.ff && hold.ff.kill(); } catch (x) { }
          if (/transparent pixels/.test(e.message) && w.raw) { console.log(`[w${id}] frames: PNG screenshots (${e.message})`); w.raw = null; continue; }   // the screenshot shows the page behind: not the same picture
          if (attempt >= 4) throw e;
          console.log(`[w${id}] chunk ${c}: ${e.message}; trying again (${attempt}/3)`);
          await restart();
        } finally { clearTimeout(timer); }
      }
      fs.renameSync(tmp, cf(c));
      done++; frames += b - a; console.log(`[w${id}] chunk ${c} ok — ${done} done, ${queue.length} queued, ${((Date.now() - T0) / 1000).toFixed(0)}s`);
    }
    await br.close();
  }));
  if (sockets) sockets.close();
  const sec = (Date.now() - T0) / 1000;
  console.log(`rendered ${frames} frames in ${sec.toFixed(1)}s (${(frames / sec).toFixed(1)} fps, encoder ${ENC.name})`);

  if (PREVIEW) { const v = path.join(OUT, 'video.mp4'), mix = path.join(__dirname, 'audio', 'mix.wav'); if (fs.existsSync(mix)) { execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', cf(0), '-i', mix, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', String(DUR), v]); fs.rmSync(cf(0)); } else fs.renameSync(cf(0), v); console.log('preview done: ' + v); return; }
  if (only) { console.log('partial done: run "node render.js" to join the film again'); return; }
  join();
  console.log('done', sec.toFixed(0) + 's');
})().catch(e => { console.error(e.stack || e); process.exit(1); });
