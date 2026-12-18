// Story + word timings -> when every caption, shot and sound cue happens.
// Pure JavaScript with no imports: the film page and the Node tools both use it, so they always agree.

export const norm = w => String(w).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']/g, '');
export const scriptWords = text => String(text).split(/\s+/).filter(w => norm(w));
const isKey = w => /[A-Z]/.test(w) && w === w.toUpperCase();           // an ALL-CAPS word is a keyword

// Draft timings for a script that has no voice yet: about `wps` words a second, a breath after punctuation.
export function estimate(script, wps = 4.5, start = 0.02) {
  const out = []; let t = start;
  for (const w of scriptWords(script)) {
    const letters = norm(w).length, d = (0.55 + 0.11 * letters) / (wps * 1.02);
    out.push([+t.toFixed(3), +(t + d * 0.92).toFixed(3), w]); t += d;
    if (/[.!?]["')]?$/.test(w)) t += 0.16; else if (/[,;:]$/.test(w)) t += 0.07;
  }
  return out;
}

// One caption cue from its text: "this BOY" -> top "this", bottom "BOY" (coloured). "was waiting" -> two white lines.
// "KEPT IT" -> one coloured line. A "|" forces where the white text breaks: "when|an old man".
export function layout(text) {
  const forced = text.includes('|'), words = scriptWords(text.replace(/\|/g, ' '));
  let k = words.length; while (k > 0 && isKey(words[k - 1])) k--;                 // keyword = the capitals at the end
  const lead = words.slice(0, k), key = words.slice(k);
  if (key.length) return lead.length ? { top: lead.join(' '), bottom: key.join(' '), key: true } : { top: '', bottom: key.join(' '), key: true };
  if (forced) { const [a, b] = text.split('|').map(s => s.trim()); return { top: a, bottom: b, key: false }; }
  if (lead.length < 2) return { top: '', bottom: lead.join(' '), key: false };
  let best = 1, bd = 1e9; const len = a => a.join(' ').length;                    // balance the two lines
  for (let i = 1; i < lead.length; i++) { const d = Math.abs(len(lead.slice(0, i)) - len(lead.slice(i))); if (d < bd) { bd = d; best = i; } }
  return { top: lead.slice(0, best).join(' '), bottom: lead.slice(best).join(' '), key: false };
}

export const PALETTE = ['cyan', 'green', 'orange', 'pink', 'yellow', 'red'];

// story: { script, cues: [ {shot:'name'} | 'caption text' | ['caption text', 'colour'] ], ending?, tail?, wps?, lead? }
// words: [[start, end, 'word'], ...] from tools/voice.mjs, one per word of the script (or null for a draft).
export function timeline(story, words, fps = 60) {
  const sw = scriptWords(story.script), snap = t => Math.round(t * fps) / fps, problems = [];
  let draft = false;
  if (!words || words.length !== sw.length) { if (words) problems.push(`audio/words.json has ${words.length} words but the script has ${sw.length}: using draft timings (run tools/voice.mjs again)`); words = estimate(story.script, story.wps); draft = true; }
  const W = words.map(([t0, t1, w], i) => ({ t0, t1, w: sw[i], n: norm(sw[i]) }));
  const lead = story.lead ?? 0.04, cues = [], shots = []; let wi = 0, pending = null, colour = 0;
  for (const c of story.cues) {
    if (c && !Array.isArray(c) && typeof c === 'object') { pending = c; continue; }
    const [text, col] = Array.isArray(c) ? c : [c], cw = scriptWords(text.replace(/\|/g, ' '));
    for (let j = 0; j < cw.length; j++) if (!W[wi + j] || W[wi + j].n !== norm(cw[j])) { problems.push(`caption "${text}": word "${cw[j]}" does not match the script word "${W[wi + j]?.w ?? '(end of script)'}" (word ${wi + j + 1})`); break; }
    const first = W[Math.min(wi, W.length - 1)], lastW = W[Math.min(wi + cw.length, W.length) - 1];
    const t0 = Math.max(cues.length ? cues[cues.length - 1].t0 + 1 / fps : 0, first.t0 - lead), L = layout(text);
    const cue = { t0, t1: lastW.t1, ...L, colour: L.key ? (col || PALETTE[colour++ % PALETTE.length]) : null, w0: wi, w1: wi + cw.length };
    if (pending) { shots.push({ name: pending.shot, t0: shots.length ? snap(t0 + (pending.offset || 0)) : 0, cue: cues.length }); pending = null; }
    cues.push(cue); wi += cw.length;
  }
  if (wi !== W.length) problems.push(`the captions cover ${wi} words but the script has ${W.length}`);
  if (!shots.length) shots.push({ name: 'main', t0: 0, cue: 0 });
  const lastEnd = W[W.length - 1].t1, end = story.ending && story.ending.kind !== 'none' ? story.ending : null;
  const tEnd = snap(lastEnd + (end ? (end.gap ?? 0.08) : 0)), dur = snap(tEnd + (end ? (end.hold ?? 0.85) : (story.tail ?? 0.4)));
  if (end) shots.push({ name: 'ending', t0: tEnd, ending: true });
  shots.forEach((s, i) => { s.t1 = i + 1 < shots.length ? shots[i + 1].t0 : dur; s.index = i; });
  for (const s of shots) if (s.t1 - s.t0 > 3.2 && !s.ending) problems.push(`shot "${s.name}" is ${(s.t1 - s.t0).toFixed(1)} s long: the style cuts every 1-2.5 s`);
  const T = { fps, dur, draft, words: W, cues, shots, problems, lastWord: lastEnd };
  // time a word is spoken: T.word('wallet') or T.word('the', 2) for its second use; inside a shot use s.word(...)
  T.word = (w, nth = 1, from = 0, to = W.length) => { let k = 0; for (let i = from; i < to; i++) if (W[i].n === norm(w) && ++k === nth) return W[i].t0; throw new Error(`the word "${w}" (use ${nth}) is not in ${from || to < W.length ? 'this shot' : 'the script'}`); };
  T.shot = name => { const s = shots.find(s => s.name === name); if (!s) throw new Error('no shot named ' + name); return s; };
  for (const s of shots) {
    const next = shots[s.index + 1], w0 = s.cue != null ? cues[s.cue].w0 : W.length, w1 = next && next.cue != null ? cues[next.cue].w0 : W.length;
    s.word = (w, nth = 1) => T.word(w, nth, w0, w1); s.at = u => s.t0 + (s.t1 - s.t0) * u; s.dur = s.t1 - s.t0;
  }
  return T;
}
