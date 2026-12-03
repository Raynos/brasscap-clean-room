#!/usr/bin/env node
// Builds docs/look/budget.md from the runs of tools/budget.sh kept in
// docs/look/ (budget-base.tsv, and budget-after.tsv when there is one), or
// checks a run against the ceilings at the top of that doc.
//
//   node tools/budget-report.mjs                 rewrite docs/look/budget.md
//   node tools/budget-report.mjs --check [tsv]   exit 1 if a golden view is
//                                                over a ceiling (default
//                                                .shots/budget-check.tsv)
//
// The ceilings are the doc's own: edit the table at its top and the next
// rewrite keeps them, as it keeps everything from a "## Notes" heading on.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOC = join(ROOT, 'docs/look/budget.md');
const VIEWS = { p: 'phone', d: 'desktop' };
const VIEW_SIZE = { p: '402x874 at dpr 2', d: '1440x900 at dpr 1' };
const START = { phone: { draws: 300, tris: 900000 }, desktop: { draws: 600, tris: 2000000 } };

/** the ceilings table at the top of the doc (or the starting ones) */
export function ceilings(doc) {
  const out = structuredClone(START);
  for (const m of (doc ?? '').matchAll(/^\| (phone|desktop) +\| +([\d,]+) +\| +([\d,]+) +\|/gm)) {
    out[m[1]] = { draws: Number(m[2].replace(/,/g, '')), tris: Number(m[3].replace(/,/g, '')) };
  }
  return out;
}

/** a budget.sh run: { commit, date, rows: [{ view, id, draws, shadow, tris, med, p95, frames }] } */
export function readRun(file) {
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const head = lines[0]?.startsWith('#') ? lines.shift().slice(1).trim().split(' ') : [];
  const rows = lines.map((l) => {
    const [view, id, draws, shadow, tris, med, p95, frames] = l.split('\t');
    return { view, id, draws: +draws, shadow: +shadow, tris: +tris, med: +med, p95: +p95, frames: +frames };
  });
  return { commit: head[0] ?? '?', date: head[1] ?? '?', rows };
}

/** the rows over their view's ceiling, as lines */
export function overs(run, ceil) {
  const out = [];
  for (const r of run.rows) {
    const c = ceil[VIEWS[r.view]];
    if (!c) continue;
    if (r.draws > c.draws) out.push(`${VIEWS[r.view]} ${r.id}: ${r.draws} draws (ceiling ${c.draws})`);
    if (r.tris > c.tris) out.push(`${VIEWS[r.view]} ${r.id}: ${r.tris} triangles (ceiling ${c.tris})`);
  }
  return out;
}

const M = (n) => (n / 1e6).toFixed(2) + 'M';
/** Short names, so the tables fit 80 columns. */
const SHORT = { 'mission-from-boot-hill': 'boot-hill view' };
const short = (id) => SHORT[id] ?? id;
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
/** a markdown table, columns padded; the first left-aligned, the rest right */
function table(head, rows) {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (r) => '| ' + r.map((c, i) => (i ? lpad(c, w[i]) : pad(c, w[i]))).join(' | ') + ' |';
  const rule = '|' + w.map((n, i) => (i ? '-'.repeat(n + 1) + ':' : '-'.repeat(n + 2))).join('|') + '|';
  return [line(head), rule, ...rows.map(line)].join('\n');
}

function viewTable(view, base, after) {
  const b = base.rows.filter((r) => r.view === view);
  if (!b.length) return '';
  const a = new Map((after?.rows ?? []).filter((r) => r.view === view).map((r) => [r.id, r]));
  if (!a.size) {
    return table(['lens', 'draws', 'shadow', 'tris', 'ms med', 'ms p95'],
      b.map((r) => [short(r.id), r.draws, r.shadow, M(r.tris), r.med.toFixed(1), r.p95.toFixed(1)]));
  }
  const x = (r, k, f = (v) => v) => (r ? f(r[k]) : '-');
  return table(['lens', 'draw', 'aft', 'shad', 'aft', 'tris', 'aft', 'p95', 'aft'],
    b.map((r) => {
      const n = a.get(r.id);
      return [short(r.id), r.draws, x(n, 'draws'), r.shadow, x(n, 'shadow'), M(r.tris), x(n, 'tris', M), r.p95.toFixed(1), x(n, 'p95', (v) => v.toFixed(1))];
    }));
}

/** Wrap prose at 80 columns. */
function wrap(text, width = 76) {
  const lines = [];
  let line = '';
  for (const w of text.split(' ')) {
    if (line && line.length + 1 + w.length > width) {
      lines.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

function sum(run, view, k) {
  return run.rows.filter((r) => r.view === view).reduce((s, r) => s + r[k], 0);
}

function write() {
  const old = existsSync(DOC) ? readFileSync(DOC, 'utf8') : '';
  const ceil = ceilings(old);
  const base = readRun(join(ROOT, 'docs/look/budget-base.tsv'));
  if (!base) throw new Error('no docs/look/budget-base.tsv: run tools/budget.sh -l base first');
  const after = readRun(join(ROOT, 'docs/look/budget-after.tsv'));
  const out = [];
  out.push('# Render budget of the golden lenses', '');
  out.push('What each golden frame (tools/media/shots.js) costs to draw, measured by');
  out.push('tools/budget.sh and written by tools/budget-report.mjs. Do not edit the');
  out.push('tables below by hand, only the ceilings.', '');
  out.push('## Ceilings', '');
  out.push('`npm run budget:check` fails when a golden view goes over these.', '');
  out.push(table(['view', 'draws', 'triangles'], Object.entries(ceil).map(([v, c]) => [v, c.draws, c.tris])), '');
  out.push('## How it is measured', '');
  out.push('- The golden lens is the fly camera (`?fly=x,y,z,fov&look=x,y,z`, HUD');
  out.push('  off), the drifter parked where the golden frame parks him, on a new');
  out.push('  save (the golden frames use the late save, so a few quest props and');
  out.push('  camps may differ). The storm lens holds the dust storm at full.');
  out.push('- Draws and triangles are `renderer.info` for one whole frame: the');
  out.push('  shadow passes, the scene and the post passes (Gfx.render resets it');
  out.push('  once a frame). "shadow" (shad) is the shadow passes alone. Each is');
  out.push('  the median over 5 s of frames, after 4 s to settle. The phone run');
  out.push('  has `?touch`, so it gets the phone quality, which redraws the near');
  out.push('  shadow map every other frame: its counts are read from the frames');
  out.push('  that do (the dearer half).');
  out.push('- Frame times are the time between frames over those 5 s, in the');
  out.push('  shared headless browser on a dev machine: they move with whatever');
  out.push('  else runs, so read them as a rough guide; draws and triangles are');
  out.push('  steady.');
  out.push('- Columns: draw(s) and tris(angles) per frame, shad(ow) the draws');
  out.push('  of the shadow passes within them, ms med and p95 the median and');
  out.push('  95th percentile frame time; "aft" is the same after the cull work.', '');
  out.push(`## Baseline${after ? ' and after the cull work' : ''}`, '');
  out.push(`Baseline measured at commit ${base.commit} on ${base.date}.`);
  if (after)
    out.push(
      after.commit === base.commit
        ? `"after" measured on the same commit with the cull work on top (then\nuncommitted), on ${after.date}.`
        : `"after" measured at commit ${after.commit} on ${after.date}.`,
    );
  out.push('');
  for (const v of ['p', 'd']) {
    const t = viewTable(v, base, after);
    if (!t) continue;
    out.push(`### ${VIEWS[v][0].toUpperCase() + VIEWS[v].slice(1)}, ${VIEW_SIZE[v]}`, '', t, '');
    const tot = (run) => `${sum(run, v, 'draws')} draws, ${M(sum(run, v, 'tris'))} triangles`;
    out.push(wrap(`All ${VIEWS[v]} lenses together: ${tot(base)}${after ? `; after, ${tot(after)}` : ''}.`), '');
    const run = after ?? base;
    const c = ceil[VIEWS[v]];
    const over = run.rows.filter((r) => r.view === v && (r.draws > c.draws || r.tris > c.tris));
    const tag = (r) => `${short(r.id)} (${[r.draws > c.draws ? 'draws' : '', r.tris > c.tris ? 'tris' : ''].filter(Boolean).join(', ')})`;
    out.push(over.length ? wrap(`Over the ceiling${after ? ' after' : ''}, ${over.length} of ${run.rows.filter((r) => r.view === v).length}: ${over.map(tag).join('; ')}.`) : 'Every lens is under the ceiling.', '');
  }
  // the hand-written notes at the end (from "## Notes" on) are kept
  const notes = old.indexOf('\n## Notes');
  if (notes >= 0) out.push(old.slice(notes + 1).trimEnd(), '');
  writeFileSync(DOC, out.join('\n'));
}

function check(file) {
  const doc = existsSync(DOC) ? readFileSync(DOC, 'utf8') : '';
  const run = readRun(file);
  if (!run) { console.error(`no run at ${file}`); process.exit(2); }
  const o = overs(run, ceilings(doc));
  for (const l of o) console.log('over: ' + l);
  console.log(o.length ? `${o.length} over the ceiling` : `all ${run.rows.length} golden views under the ceiling`);
  process.exit(o.length ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--check');
  if (i > 0) check(resolve(process.argv[i + 1] ?? join(ROOT, '.shots/budget-check.tsv')));
  else write();
}
