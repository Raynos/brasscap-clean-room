// Draw the game's sound offline, with its own engine, into .shots/audio/wav/<name>.wav (32-bit float, stereo, 48 kHz).
//   node tools/audio/bench.mjs jobs <jobs.json> ... [{ "name": "...", secs, events, mute... }]
//   node tools/audio/bench.mjs each                  every effect six times over, and every loop, on its own
//   node tools/audio/bench.mjs replay <log.jsonl> <name> <from> <secs> [mute,mute]
// BENCH_SRC=/.shots/before/audio draws with a copy of an older engine; BENCH_OUT=before/ puts its files in a folder;
// BENCH_KEEP=1 leaves alone what is there.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { ab, browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const OUT = `${root}.shots/audio/wav/` + (process.env.BENCH_OUT ?? "");
mkdirSync(OUT, { recursive: true });

function wav(file, data) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(48000 * 8, 28);
  h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([h, data]));
}

/** One bench: its server, its browser. `run(name, job)` draws one file. */
export async function bench() {
  const server = await createServer({
    root, configFile: false, cacheDir: `${root}node_modules/.vite-bench`, logLevel: 'error',
    server: { host: '127.0.0.1', port: Number(process.env.BENCH_PORT) || 5309, strictPort: false, hmr: false, watch: null },
    plugins: [{
      name: 'wav',
      configureServer(s) {
        s.middlewares.use('/__wav/', (req, res) => {
          const bits = [];
          req.on('data', (b) => bits.push(b));
          req.on('end', () => { wav(OUT + decodeURIComponent(req.url.slice(1)) + '.wav', Buffer.concat(bits)); res.end('ok'); });
        });
      },
    }],
  });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  process.env.AGENT_BROWSER_ARGS = '--mute-audio,--autoplay-policy=no-user-gesture-required';
  let P;
  const open = async () => {
    P = await connect(await browserUrlAsync('bc-bench'));
    P.on((m) => { if (m.method === 'Runtime.exceptionThrown') console.log('thrown: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 500)); });
    await P.open(`${url}tools/audio/bench.html` + (process.env.BENCH_SRC ? "?src=" + process.env.BENCH_SRC : ""));
    for (let i = 0; i < 100 && !(await P.eval('!!window.bench')); i++) await new Promise((r) => setTimeout(r, 200));
  };
  // (a browser nobody speaks to through its own tool is shut after two minutes)
  const awake = setInterval(() => void ab('bc-bench', 'get', 'url').catch(() => undefined), 30000);
  await open();
  /** Ask the page; if the browser has gone (this Mac is busy), open another and ask again. */
  const ask = async (js) => {
    for (let go = 0; ; go++) {
      try { return await P.eval(js, 1800000); } catch (e) {
        if (go > 3 || !/closed|cannot open|Target/.test(String(e))) throw e;
        await closeSession('bc-bench');
        await new Promise((r) => setTimeout(r, 2000));
        await open();
      }
    }
  };
  return {
    eval: ask,
    async run(name, job) {
      if (process.env.BENCH_BARE) job = { ...job, bare: true };
      const r = await ask(`bench.render(${JSON.stringify(name)}, ${JSON.stringify(job)})`);
      if (r.errors.length) console.log(`${name}: ${r.errors.length} errors, first ${r.errors[0]}`);
      return `${OUT}${name}.wav${process.env.BENCH_BYTES ? `  held ${(r.peak / 1e6).toFixed(1)} MB at most, made ${(r.made / 1e6).toFixed(1)} MB` : ''}`;
    },
    async close() { clearInterval(awake); P.close(); await closeSession('bc-bench'); await server.close(); },
  };
}

/** The part of a recorded play from `from` for `secs`: what was already going when it begins goes from its start. */
export function slice(file, from, secs) {
  const all = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const live = new Map();
  let music = null, amb = null, ear = null;
  const calls = new Map();
  const out = [];
  for (const e of all) {
    const [t, k, a, b, c] = e;
    if (t >= from + secs) break;
    if (t >= from) { out.push([t - from + 0.001, ...e.slice(1)]); continue; }
    if (k === 'loop') live.set(a, { name: b, o: { ...c } });
    else if (k === 'stop') live.delete(a);
    else if (k === 'setVol' && live.has(a)) live.get(a).o.vol = b;
    else if (k === 'setPitch' && live.has(a)) live.get(a).o.pitch = b;
    else if (k === 'setPos' && live.has(a)) live.get(a).o.pos = b;
    else if (k === 'music') music = [a, b];
    else if (k === 'amb') amb = a;
    else if (k === 'ear') ear = [a, b];
    else if (k === 'call') calls.set(a, b);
  }
  const first = [];
  if (ear) first.push([0, 'ear', ...ear]);
  if (amb) first.push([0, 'amb', amb]);
  for (const [k, v] of calls) first.push([0, 'call', k, v]);
  if (music) first.push([0, 'music', ...music]);
  for (const [id, l] of live) first.push([0, 'loop', id, l.name, l.o]);
  return [...first, ...out];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, a, b, c, d, e] = process.argv.slice(2);
  const B = await bench();
  try {
    if (what === 'jobs') for (const f of process.argv.slice(3)) for (const j of JSON.parse(readFileSync(f, 'utf8'))) console.log(await B.run(j.name, j));
    else if (what === 'replay') console.log(await B.run(b, { secs: Number(d), events: slice(a, Number(c), Number(d)), mute: e ? e.split(',') : [] }));
    else if (what === 'each') {
      const names = await B.eval('bench.SFX_NAMES');
      const loops = await B.eval('bench.LOOP_NAMES');
      const only = a ? a.split(',') : null;
      const ear = [0, 'ear', [0, 0, 0], [0, 0, -1]];
      const GAP = 6;
      const done = (n) => process.env.BENCH_KEEP && existsSync(`${OUT}${n}.wav`);
      for (const n of names) {
        if ((only && !only.includes(n)) || done(`sfx-${n}`)) continue;
        await B.run(`sfx-${n}`, { secs: GAP * 6, events: [ear, ...[0, 1, 2, 3, 4, 5].map((i) => [i * GAP + 0.02, 'play', n, { pos: [0, 0, -3] }])] });
      }
      for (const n of loops) {
        if ((only && !only.includes(n)) || done(`loop-${n}`)) continue;
        await B.run(`loop-${n}`, { secs: 14, events: [ear, [0, 'loop', 1, n, { pos: [0, 0, -3] }]] });
      }
    }
  } finally { await B.close(); }
  process.exit(0);
}
