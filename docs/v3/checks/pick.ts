import './stub.ts';
const { pickInteractable } = await import('../../../src/game/rpg/logic.ts') as any;
const npc = { id: 'npc', pos: { x: 0, y: 0, z: 0 }, radius: 3, label: '', use() {} };
for (const d of [1.0, 1.4, 1.8, 2.4]) {
  for (const R of [1.5, 2.8, 4]) {
    let n = 0, mare = 0;
    for (let i = 0; i < 60000; i++) {
      const a = i * 2.399963, r = R * Math.sqrt((i + 0.5) / 60000);
      // she stands anywhere within R of the drifter, but not on the speaker
      const mx = Math.sin(a) * r, mz = d + Math.cos(a) * r;
      if (Math.hypot(mx, mz) < 0.9) continue;
      const pick = pickInteractable([npc, { id: 'mare', pos: { x: mx, y: 0, z: mz }, radius: 2.8, priority: 0.25, label: '', use() {} }], 0, 0, d, 0, -1);
      n++; if (pick?.id === 'mare') mare++;
    }
    console.log(`drifter ${d} m from the speaker and facing them, mare somewhere within ${R} m: the button mounts her ${(100 * mare / n).toFixed(0)}%`);
  }
}
