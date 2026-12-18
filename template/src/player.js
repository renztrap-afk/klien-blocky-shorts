// The preview player around the film's canvas: play with sound, scrub, step frames, jump to shots.
// It only calls window.renderOut(t); the film never depends on it. (?ui=0 or ?q=final hides it.)
export async function startPlayer({ T, story, shots, dur, fps }) {
  const $ = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const bar = $('div', 'bar'), play = $('button', 'play', '▶'), time = $('span', 'time'), scrub = $('input'), side = $('div', 'side'), note = $('div', 'note');
  scrub.type = 'range'; scrub.min = 0; scrub.max = dur; scrub.step = 1 / fps; scrub.value = 0;
  const loopB = $('button', '', 'Loop shot'), half = $('button', '', '0.5x'), snap = $('button', '', 'Save frame');
  bar.append(play, scrub, time, loopB, half, snap); document.body.append(side, bar); document.body.classList.add('ui');
  side.append($('h1', '', story.title || 'Untitled'), note);
  // sound: the mix if there is one, else the bare voice
  let audio = null; for (const f of ['audio/mix.wav', 'audio/voice.wav']) { const ok = await fetch(f, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => false); if (ok) { audio = new Audio(f + '?v=' + Date.now()); audio.preload = 'auto'; break; } }
  const notes = []; if (T.draft) notes.push('Draft timing: no voice yet (or it does not match the script). Run tools/voice.mjs.'); if (!audio) notes.push('No sound yet. Run tools/voice.mjs, then tools/sound.mjs.'); notes.push(...T.problems);
  note.textContent = notes.join('\n'); note.style.display = notes.length ? 'block' : 'none';
  const list = $('div', 'shots'); side.append(list); const rows = shots.map(s => { const r = $('button', 'shot'); r.append($('b', '', s.name), $('i', '', `${s.t0.toFixed(2)} s · ${(s.t1 - s.t0).toFixed(2)} s`)); r.onclick = () => seek(s.t0 + 1e-3); list.append(r); return r; });
  side.append($('p', 'keys', 'Space play · ← → one frame · Shift ← → half a second · ↑ ↓ shot · L loop · S save frame'));

  let t = 0, playing = false, t0 = 0, w0 = 0, rate = 1, loop = false, raf = 0;
  const shotAt = x => { let s = shots[0]; for (const q of shots) if (x >= q.t0 - 1e-6) s = q; return s; };
  const show = () => { const s = shotAt(t); time.textContent = `${t.toFixed(2)} / ${dur.toFixed(2)} s   f ${Math.round(t * fps)}`; scrub.value = t; rows.forEach((r, i) => r.classList.toggle('on', shots[i] === s)); };
  const paint = () => { window.renderOut(t); show(); };
  function seek(x) { t = Math.min(Math.max(x, 0), dur - 1 / fps); if (playing) { t0 = t; w0 = performance.now(); if (audio) audio.currentTime = t; } else history.replaceState(null, '', '#t=' + t.toFixed(3)); paint(); }
  function tick() {
    if (!playing) return; let x = audio && !audio.paused ? audio.currentTime : t0 + (performance.now() - w0) / 1000 * rate; const s = shotAt(t);
    if (loop && x >= s.t1 - 1 / fps) { x = s.t0; t0 = x; w0 = performance.now(); if (audio) audio.currentTime = x; }
    if (x >= dur - 1 / fps) { stop(); t = 0; paint(); return; }
    t = x; paint(); raf = requestAnimationFrame(tick);
  }
  function start() { playing = true; play.textContent = '❚❚'; t0 = t; w0 = performance.now(); if (audio) { audio.playbackRate = rate; audio.currentTime = t; audio.play().catch(() => { }); } raf = requestAnimationFrame(tick); }
  function stop() { playing = false; play.textContent = '▶'; cancelAnimationFrame(raf); if (audio) audio.pause(); history.replaceState(null, '', '#t=' + t.toFixed(3)); paint(); }
  play.onclick = () => playing ? stop() : start(); scrub.oninput = () => seek(+scrub.value);
  loopB.onclick = () => { loop = !loop; loopB.classList.toggle('on', loop); }; half.onclick = () => { rate = rate === 1 ? 0.5 : 1; half.classList.toggle('on', rate !== 1); if (playing) { stop(); start(); } };
  snap.onclick = () => { window.renderOut(t); document.getElementById('c').toBlob(b => { const a = $('a'); a.href = URL.createObjectURL(b); a.download = `frame_${t.toFixed(2)}s.png`; a.click(); }); };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && e.key !== ' ') return; const i = shots.indexOf(shotAt(t));
    if (e.key === ' ') { e.preventDefault(); play.onclick(); } else if (e.key === 'ArrowRight') seek(t + (e.shiftKey ? 0.5 : 1 / fps)); else if (e.key === 'ArrowLeft') seek(t - (e.shiftKey ? 0.5 : 1 / fps));
    else if (e.key === 'ArrowDown') { e.preventDefault(); seek((shots[i + 1] || shots[i]).t0 + 1e-3); } else if (e.key === 'ArrowUp') { e.preventDefault(); seek((t - shots[i].t0 > 0.3 ? shots[i] : shots[i - 1] || shots[0]).t0 + 1e-3); }
    else if (e.key === 'l' || e.key === 'L') loopB.onclick(); else if (e.key === 's' || e.key === 'S') snap.onclick();
  });
  // the preview tool tells the page when a film file changed: reload at the same moment
  try { const es = new EventSource('/__changes'); es.onmessage = () => { sessionStorage.setItem('t', t); location.reload(); }; es.onerror = () => es.close(); } catch { }
  const h = /t=([\d.]+)/.exec(location.hash), kept = sessionStorage.getItem('t'); sessionStorage.removeItem('t'); seek(kept != null ? +kept : h ? +h[1] : 0);
}
