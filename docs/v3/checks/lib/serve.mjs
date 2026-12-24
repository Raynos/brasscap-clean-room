// Serves the built game, and the worktree's .shots (the bot's map), on the
// judge's port. Counts what each page load asks for: GET /__count gives [path,
// bytes, when it was asked for (ms)], POST resets. GET /__dist: the folder served.
// GET /__build: that and the build's name, which every check prints (build() in chrome.mjs).
// `?probe` on the page puts lib/meter.js and lib/probe.js in front of the game,
// for a browser this folder cannot drive (Safari in the iPhone simulator); what
// they post to /__log is kept in .shots/checks/probe.jsonl.
// Text, code and wasm go out squeezed, as a host sends them (JUDGE_RAW=1: as
// they lie on disk, which is how every load number before the ninth was taken:
// about 5 MB more on the line than a player would get). The count is what went out.
import { createServer } from 'node:http';
import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../../..');
const DIST = join(ROOT, process.env.JUDGE_DIST ?? 'dist');
const LOG = join(ROOT, '.shots/checks/probe.jsonl');
mkdirSync(join(ROOT, '.shots/checks'), { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.opus': 'audio/ogg' };
let count = [];
const SQUEEZE = process.env.JUDGE_RAW ? /^$/ : /\.(html|js|css|json|svg|wasm)$/;
const small = new Map(); // (once a file, and again if it is built anew)
const squeezed = (f, at) => {
  let z = small.get(f);
  if (z?.at !== at) small.set(f, (z = { at, body: gzipSync(readFileSync(f), { level: 6 }) }));
  return z.body;
};
const port = Number(process.env.JUDGE_PORT ?? 5310);
createServer((q, r) => {
  const url = new URL(q.url, 'http://x');
  const u = decodeURIComponent(url.pathname);
  if (u === '/__count') {
    if (q.method === 'POST') count = [];
    r.end(JSON.stringify(count));
    return;
  }
  if (u === '/__dist') { r.end(DIST); return; }
  if (u === '/__build') { // (which build this is: tools/build-name.ts wrote it into the folder)
    const f = join(DIST, 'build.txt');
    r.writeHead(200, { 'content-type': 'application/json' });
    r.end(JSON.stringify({ dist: DIST, name: existsSync(f) ? readFileSync(f, 'utf8').trim() : null }));
    return;
  }
  if (u === '/__log') {
    let s = '';
    q.on('data', (d) => (s += d));
    q.on('end', () => { appendFileSync(LOG, s + '\n'); r.end('ok'); });
    return;
  }
  const f = normalize(u.startsWith('/.shots/') ? join(ROOT, u) : join(DIST, u.endsWith('/') ? u + 'index.html' : u));
  if (!f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) {
    count.push([u, 404, Date.now()]);
    r.writeHead(404);
    r.end('no');
    return;
  }
  const st = statSync(f), zip = SQUEEZE.test(f) && /gzip/.test(q.headers['accept-encoding'] ?? '') ? squeezed(f, st.mtimeMs) : null;
  const n = zip?.length ?? st.size;
  count.push([u, n, Date.now()]);
  if (f.endsWith('index.html') && url.searchParams.has('probe')) {
    const js = ['meter.js', 'probe.js'].map((x) => `<script>${readFileSync(join(HERE, x), 'utf8')}</script>`).join('');
    r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
    r.end(readFileSync(f, 'utf8').replace(/<head>/i, '<head>' + js));
    return;
  }
  r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'content-length': n, 'cache-control': 'no-cache', ...(zip && { 'content-encoding': 'gzip', vary: 'accept-encoding' }) });
  if (zip) r.end(zip); else createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`judge: ${DIST} on ${port}, pid ${process.pid}`));
