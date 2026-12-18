// Two-line captions: a white lead-in over an ALL-CAPS coloured keyword, popping in on the spoken word.
// What they say and when comes from film/story.js and audio/words.json (see timeline.js). This file only draws.
export const COLOURS = { cyan: '#02fdf7', green: '#23fd00', orange: '#fda901', pink: '#fd3fb4', yellow: '#fdf901', red: '#fd0d05', amber: '#fd8a05', white: '#ffffff' };
export const STYLE = { font: 'MontserratB', size: 78, squeeze: 0.965, top: 1341, bottom: 1447, single: 1393, pop: 0.10, maxWidth: 980 };

function word(g, s, y, col, k, S) {
  g.save(); g.translate(540, y); g.font = `700 ${S.size}px ${S.font}`; g.letterSpacing = '-0.5px';
  const fit = Math.min(1, S.maxWidth / (g.measureText(s).width * S.squeeze));             // a long line shrinks instead of leaving the frame
  g.scale(S.squeeze * k * fit, k * fit); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.miterLimit = 2;
  g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 7; g.shadowOffsetX = 4; g.shadowOffsetY = 6; g.lineWidth = 15; g.strokeStyle = '#050505'; g.strokeText(s, 0, 0);
  g.shadowColor = 'transparent'; g.lineWidth = 13; g.strokeText(s, 0, 0); g.fillStyle = col; g.fillText(s, 0, 0); g.restore();
}
// T = the film's timeline, style = story.captions (any of STYLE's settings)
export function drawCaptions(g, t, T, style = {}) {
  const S = { ...STYLE, ...style }, C = T.cues; let i = -1; while (i < C.length - 1 && t >= C[i + 1].t0) i++; if (i < 0) return;
  const c = C[i], next = C[i + 1], end = next ? (next.t0 - c.t1 > 0.6 ? c.t1 + 0.3 : next.t0) : c.t1 + 0.3; if (t >= end) return;       // gone during a pause and after the last word
  const x = Math.min(1, (t - c.t0) / S.pop), k = 0.90 + 0.10 * (1 - Math.pow(1 - x, 3)) + 0.018 * Math.sin(Math.PI * x), col = c.key ? (COLOURS[c.colour] || c.colour) : '#ffffff';
  if (c.top) { word(g, c.top, S.top, '#ffffff', k, S); word(g, c.bottom, S.bottom, col, k, S); } else word(g, c.bottom, S.single, col, k, S);
}
