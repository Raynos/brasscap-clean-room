// The purse, quest by quest, as docs/v3/build/money.md has it: npx tsx tools/money.ts
import { readFileSync } from 'node:fs';
import { LADDER, purse, sideJob } from '../src/game/data/purse';

const n = (x: number) => String(Math.round(x));
const line = (cells: string[]) => console.log(`| ${cells.join(' | ')} |`);
for (const way of ['road', 'most'] as const) {
  console.log(`\n${way}: the ladder not bought`);
  line(['After', 'Lv', 'Jobs', 'Kills', 'Found', 'Fun', 'All', 'Food', 'Gear', 'Left', 'Side']);
  for (const r of purse(way)) line([r.id, r.level, r.quests, r.kills, r.found, r.pastimes, r.earned, r.food, r.gear, r.left, sideJob(r.level)].map((x) => (typeof x === 'number' ? n(x) : x)));
  console.log(`\n${way}: the ladder bought, in order`);
  line(['After', 'Bought', 'Left', 'Next', 'Price', 'Jobs']);
  let had = 0;
  for (const r of purse(way, LADDER)) {
    line([r.id, r.bought.slice(had).join(', ') || '-', n(r.left), r.next?.id ?? '-', r.next ? n(r.next.price) : '-', r.short.toFixed(1)]);
    had = r.bought.length;
  }
}
console.log('\nreal runs (public/chapters): the purse on taking on each quest');
for (let i = 2; i <= 13; i++) {
  const s = JSON.parse(readFileSync(new URL(`../public/chapters/${String(i).padStart(2, '0')}.json`, import.meta.url), 'utf8'));
  console.log(i, 'level', s.level, '$', s.money);
}
