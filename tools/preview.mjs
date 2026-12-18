// Watch a film in your browser while you work on it: it plays from its code, with sound, and reloads when a file changes.
//   node tools/preview.mjs <film> [--port 4173] [--no-open]
// Space plays, the arrow keys step frames and shots, the bar scrubs. While playing it draws a fast half-size picture;
// when you pause, the frame sharpens to full quality in a second or two. Stop the tool with Ctrl+C.
import { spawn } from 'node:child_process';
import { args, filmDir, serve, loadFilm, say } from './lib.mjs';

const { pos, opt } = args(), dir = filmDir(pos[0]);
let srv; for (const p of [+(opt.port || 4173), 0]) { try { srv = await serve(dir, { port: p, watch: true }); break; } catch (e) { if (!p) throw e; } }
const { T, story } = await loadFilm(dir);
say(`"${story.title || 'Untitled'}"  ${T.dur.toFixed(2)} s, ${T.shots.length} shots${T.draft ? '  (draft timing: no voice yet)' : ''}`);
for (const p of T.problems) say('problem: ' + p);
say(`\nPreview: ${srv.url}/\n(leave this running; press Ctrl+C to stop)`);
if (!opt['no-open']) { const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', srv.url + '/']] : process.platform === 'darwin' ? ['open', [srv.url + '/']] : ['xdg-open', [srv.url + '/']]; try { spawn(cmd, a, { stdio: 'ignore', detached: true }).on('error', () => { }).unref(); } catch { } }
process.on('SIGINT', async () => { await srv.close(); process.exit(0); });
