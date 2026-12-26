// The honest bot: plays the thirteen quests with what a player has.
//
// THE RULE. It may read anything in the game. It may change the game only
// through `hands` below: the stick, the look, the buttons, and clicks on
// buttons that are on the page. No teleports, no flags, no emitted events, no
// given items, no healing, no god mode. When it cannot get on it writes a
// stall and tries again; after `giveUp` seconds on one step it stops there.
// On a phone the hands are thumbs.js: pointer events on the page's own controls.
//
// It knows the ground from tools/bots/navmap.ts (a player learns it by eye).
// Run it with tools/bots/player.sh.
(() => {
  if (window.__pl) return 'already here';
  const { game: g, input, THREE, bus } = window.__bc;
  const Q = g.rpg.quests;
  const P = (window.__pl = { miss: null, out: [], stalls: [], steps: [], done: null, t0: performance.now(), deaths: 0, now: '' });
  const secs = () => (performance.now() - P.t0) / 1000;
  const f0 = (v) => Math.round(v);
  const log = (s) => P.out.push(`${secs().toFixed(0).padStart(5)}s L${g.state.level} ${s}`);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pl = () => g.player.pos;
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ================================================================ the hands: the only things that act
  const hands = window.__thumbs?.(g, input) ?? {
    stick: (x, y) => input.inject.move(x, y),
    look: (dx, dy) => input.inject.look(dx, dy),
    tap: (a) => input.inject.tap(a),
    hold: (a, on) => input.inject.hold(a, on),
    click: (el) => el?.click(),
  };

  P.miss = hands.miss ?? null;

  /** Turn the eye toward a heading and pitch, as fast as a thumb would. */
  const turn = (yaw, pitch = null, rate = 0.3) => {
    const d = wrap(yaw - g.cam.yaw);
    const dx = -Math.max(-rate, Math.min(rate, d));
    const dy = pitch === null ? 0 : Math.max(-rate, Math.min(rate, pitch - g.cam.pitch));
    hands.look(dx, dy);
    return Math.abs(d);
  };
  /** Push the stick toward a world direction, whatever way the eye looks. */
  const push = (wx, wz, k = 1) => {
    const y = g.cam.yaw;
    const n = Math.hypot(wx, wz) || 1;
    hands.stick((-(wx * Math.cos(y) - wz * Math.sin(y)) / n) * k, ((wx * Math.sin(y) + wz * Math.cos(y)) / n) * k);
  };
  const still = () => hands.stick(0, 0);

  bus.on('player:died', ({ source }) => {
    P.deaths++;
    const hits = taps.filter((t) => t[0].startsWith('HIT') && secs() - t[1] < 15).map((t) => t[0].slice(4)).join(', ');
    P.diedDry = tonics() === 0 ? P.now : null;
    log(`DIED (${source}) with ${tonics()} of healing left, hit by ${hits} at ${f0(pl().x)},${f0(pl().y)},${f0(pl().z)} on ${P.now}`);
  });
  bus.on('quest:accepted', ({ questId }) => log(`took ${questId}`));
  bus.on('quest:completed', ({ questId }) => log(`handed in ${questId}, $${g.state.save.money}`));
  bus.on('player:levelup', ({ level }) => log(`level ${level}`));

  /** A stall is logged once per step and reason; again only counts. */
  const stall = (why) => {
    const same = P.stalls.find((s) => s.at === P.now && s.why.replace(/[\d.-]+/g, '#') === why.replace(/[\d.-]+/g, '#'));
    if (same) {
      same.times++;
      return;
    }
    P.stalls.push({ at: P.now, why, times: 1, t: f0(secs()), pos: [f0(pl().x), f0(pl().y), f0(pl().z)] });
    log(`STALL ${P.now}: ${why} (at ${f0(pl().x)},${f0(pl().y)},${f0(pl().z)})`);
  };

  // ================================================================ the ground
  let N = null;
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const loadNav = async () => {
    const meta = await (await fetch('/.shots/nav.json')).json();
    const buf = await (await fetch('/.shots/nav.bin')).arrayBuffer();
    const n = meta.n;
    N = { n, xs: meta.xs, zs: meta.zs, ys: new Float32Array(buf, 0, n), to: new Int32Array(buf, n * 4, n * 8), walk: new Uint8Array(buf, n * 36, n), hop: new Uint8Array(buf, n * 37, n), col: new Map(), bad: new Map() };
    // (in the river one is borne at the chest, whatever lies under him: his spots are up there, not on the bed)
    if (g.player.bed) for (let i = 0; i < n; i++) if (N.ys[i] < 7.05 && Math.abs(g.player.bed(N.xs[i], N.zs[i]) - N.ys[i]) < 1) N.ys[i] = 7.05;
    for (let i = 0; i < n; i++) {
      const k = N.xs[i] * 1000 + N.zs[i];
      const c = N.col.get(k);
      if (c) c.push(i);
      else N.col.set(k, [i]);
    }
    // the ways that are not walked: lifts and ladders
    N.ways = new Map();
    const way = (a, b, w) => {
      if (a < 0 || b < 0) return;
      N.ways.set(a, [...(N.ways.get(a) ?? []), { to: b, ...w }]);
    };
    for (const l of meta.lifts) {
      const at = l.stops.map((y, i) => near({ x: l.x, y, z: l.z + (l.sides[i] || 1) * 2.6 }, 4, 2));
      l.stops.forEach((_, i) => l.stops.forEach((__, j) => i !== j && way(at[i], at[j], { kind: 'lift', l, from: i, stop: j, cost: 30 })));
    }
    for (const l of meta.ladders) {
      const [t, b] = [l.top, l.bottom].map(([x, y, z]) => near({ x, y, z }, 3, 1.6));
      way(b, t, { kind: 'ladder', id: `ladder:${l.id}:bottom`, up: true, cost: 14 });
      way(t, b, { kind: 'ladder', id: `ladder:${l.id}:top`, up: false, cost: 10 });
    }
    // the wires, one way: downhill
    for (const z of g.zipline.lines) {
      const [t, b] = [z.def.top, z.def.bottom];
      const y = ground(t[0], t[2]);
      way(near({ x: t[0], y, z: t[2] }, 3, 3), near({ x: b[0], y: b[1] - 3, z: b[2] }, 5, 4), { kind: 'zip', z, id: `zip:${z.def.id}`, cost: 40 });
    }
    return n;
  };
  /** The spot nearest a point. */
  const near = (p, r = 3, dy = 2.5) => {
    let best = -1;
    let bd = 1e9;
    const [x0, z0] = [Math.round(p.x), Math.round(p.z)];
    for (let x = x0 - r; x <= x0 + r; x++)
      for (let z = z0 - r; z <= z0 + r; z++)
        for (const i of N.col.get(x * 1000 + z) ?? []) {
          const e = Math.abs(N.ys[i] - p.y);
          if (e > dy) continue;
          const d = Math.hypot(x - p.x, z - p.z) + e * 1.5;
          if (d < bd) (bd = d), (best = i);
        }
    return best;
  };
  const locked = (w) => w.kind === 'lift' && ((w.l.lock && !g.state.getFlag(w.l.lock)) || (w.l.lockDown && w.stop < w.from && !g.state.getFlag(w.l.lockDown)));

  /** The way from here to within `r` of there: A* over the spots, or null. */
  const plan = (goal, r, dy = 3) => {
    const s = near(pl(), 3, 2.5);
    if (s < 0) return null;
    // on a perch the map does not join to anything: any spot by him will do to start from
    const G = new Map([[s, 0]]);
    const from = new Map();
    const h = (i) => Math.max(0, Math.hypot(N.xs[i] - goal.x, N.zs[i] - goal.z) - r);
    const heap = [[h(s), s]];
    const [px, pz] = [Math.round(pl().x), Math.round(pl().z)];
    for (let x = px - 2; x <= px + 2; x++)
      for (let z = pz - 2; z <= pz + 2; z++)
        for (const i of N.col.get(x * 1000 + z) ?? []) {
          if (i === s || Math.abs(N.ys[i] - pl().y) > 2.6) continue;
          const c = 12 + 6 * Math.hypot(x - pl().x, z - pl().z);
          G.set(i, c);
          heap.push([c + h(i), i]);
        }
    heap.sort((a, b) => a[0] - b[0]);
    const shut = new Set();
    const up = (i) => {
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[i][0] <= heap[c][0]) break;
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return top;
    };
    let end = -1;
    while (heap.length) {
      const [, i] = pop();
      if (shut.has(i)) continue;
      shut.add(i);
      if (h(i) <= 0 && Math.abs(N.ys[i] - goal.y) < dy) {
        end = i;
        break;
      }
      const gi = G.get(i);
      const go = (j, c, w) => {
        if (j < 0 || shut.has(j)) return;
        const t = gi + c + (N.bad.get(j) ?? 0);
        if (t >= (G.get(j) ?? Infinity)) return;
        G.set(j, t);
        from.set(j, { i, w });
        heap.push([t + h(j), j]);
        up(heap.length - 1);
      };
      let sides = 0;
      for (let k = 0; k < 8; k++) if (N.to[i * 8 + k] >= 0) sides++;
      for (let k = 0; k < 8; k++) {
        const j = N.to[i * 8 + k];
        if (j < 0) continue;
        const len = k & 1 ? 1.414 : 1;
        // off the edges where there is a middle, and no drops for choice
        const fall = N.ys[i] - N.ys[j];
        go(j, len * (sides < 8 ? 1.7 : 1) + (N.hop[i] & (1 << k) ? 9 : 0) + (fall > 1 ? 3 + fall * 2 : 0));
      }
      for (const w of N.ways.get(i) ?? []) if (!locked(w)) go(w.to, w.cost, w);
    }
    if (end < 0) return null;
    const path = [];
    for (let i = end; i !== undefined; i = from.get(i)?.i) path.push({ n: i, x: N.xs[i], y: N.ys[i], z: N.zs[i], w: from.get(i)?.w });
    return path.reverse();
  };

  /** Is there floor that way (no walking backwards off a mesa in a fight)? */
  const safe = (wx, wz, d = 2) => {
    const n = Math.hypot(wx, wz) || 1;
    // on a car the map is no use: the roof goes on ahead and astern, not to the sides
    const v = g.train.riding;
    if (v) {
      const l = g.train.toLocal(v, new THREE.Vector3(pl().x + (wx / n) * Math.min(d, 1.4), pl().y, pl().z + (wz / n) * Math.min(d, 1.4)), new THREE.Vector3());
      return Math.abs(l.x) < 1.15;
    }
    // all the way there and a pace beyond: he slides a little when he stops
    for (const k of [d / 2, d, d + 1.2]) {
      const p = { x: pl().x + (wx / n) * k, y: pl().y, z: pl().z + (wz / n) * k };
      if (near(p, 0, 1.4) < 0) return false;
    }
    return true;
  };

  // ================================================================ fighting
  const foes = (r = 40) => g.mobs.list.filter((m) => !m.dead && !m.gone && !m.burrowed && !m.invulnerable && m.wpos.distanceTo(pl()) < r);
  /** Where to stand for him: a bird's is the floor under it. */
  const under = (m) => {
    const y = m.def.rig === 'flyer' ? g.physics.groundY(m.wpos.x, m.wpos.y, m.wpos.z, 20) : m.wpos.y;
    return { x: m.wpos.x, y: y > -1e4 ? y : m.wpos.y, z: m.wpos.z };
  };
  /** Given up for now (on a ledge there is no way to): let be, unless he comes to hand. */
  // (one on the stair overhead stays within four metres for good: after four tries he is walked away from as well)
  const left = (m) => (shy.get(m.uid) ?? 0) > secs() && (m.wpos.distanceTo(pl()) > 4 || ((far.get(m.uid) ?? 0) > 3 && Math.abs(m.wpos.y - pl().y) > 2));
  const aggro = (r = 34) => foes(r).filter((m) => m.aggro && Math.abs(m.wpos.y - pl().y) < 14 && !left(m));
  const sees = (m) => {
    const c = m.center(new THREE.Vector3());
    return g.physics.lineOfSight(new THREE.Vector3(pl().x, pl().y + 1.5, pl().z), c);
  };
  let side = 1;
  let rolled = '';
  /** Off a mark painted on the floor, a third of a second after it shows, as eyes and a thumb would. */
  const lit = new WeakMap();
  const offMarks = () => {
    const on = [];
    for (const b of g.mobs.bombs) {
      if (!b.live) continue;
      // (sticks are used again: a longer fuse than last time is a new one)
      const was = lit.get(b);
      if (!was || b.fuse > was.fuse + 0.05) lit.set(b, { t: secs(), fuse: b.fuse, blind: Math.random() < 0.12 });
      else was.fuse = b.fuse;
      const k = lit.get(b);
      if (k.blind || secs() - k.t < 0.3 || Math.abs(b.at.y - pl().y) > 3) continue;
      if (flat(b.at, pl()) < b.radius + 0.8) on.push(b);
    }
    if (!on.length) return false;
    let best = null;
    for (let i = 0; i < 12; i++) {
      const [wx, wz] = [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)];
      if (!safe(wx, wz, 2.5)) continue;
      const to = { x: pl().x + wx * 4, z: pl().z + wz * 4 };
      const clear = Math.min(...g.mobs.bombs.filter((b) => b.live).map((b) => flat(b.at, to) - b.radius));
      if (!best || clear > best.clear) best = { wx, wz, clear };
    }
    if (!best) return false;
    push(best.wx, best.wz);
    if (on.some((b) => b.fuse < 0.6 && flat(b.at, pl()) < b.radius)) hands.tap('dodge');
    return true;
  };
  /** What the card tells him to do just now ("Shoot the bells silent", "Get a lamp post between you and Crowe"). */
  let told = '';
  const card = () => {
    const line = document.querySelector('.main.task p')?.textContent ?? '';
    if (line !== told) (told = line), line && log(`the card: ${line}`);
    return line;
  };
  const system = (k) => (P[`sys:${k}`] ??= g.systems.find((x) => k in x));
  /** The part of a boss's fight that is not hitting him, as the card has it. True: this beat is spent. */
  const bidden = (m) => {
    const line = card();
    const p = pl();
    // (a barrel down the roof: over it)
    if (g.train.riding && g.trainFight?.barrels?.coming(p)) {
      if (secs() - (P.leapt ?? -9) > 0.9) (P.leapt = secs()), hands.tap('jump');
      return false;
    }
    if (/bells/i.test(line)) {
      const e = g.gfx.camera.position;
      const at = (system('bells')?.bells ?? []).filter((b) => b.tolling).map((b) => new THREE.Vector3(b.pos.x, b.pos.y - 0.42, b.pos.z));
      const b = at.filter((q) => g.physics.lineOfSight(e, q)).sort((x, y) => x.distanceTo(p) - y.distanceTo(p))[0];
      if (g.combat.stance !== 'gun') hands.tap('ranged');
      if (b) {
        still();
        if (turn(Math.atan2(b.x - e.x, b.z - e.z), Math.atan2(b.y - e.y, Math.hypot(b.x - e.x, b.z - e.z)), 0.45) < 0.05) hands.tap('attack');
        return true;
      }
      // none in sight from here: to the middle of the nave
      if (at.length) push(94 - p.x, 219.2 - p.z);
      return !!at.length;
    }
    if (/lamp post/i.test(line)) {
      const posts = (system('crowe')?.posts ?? []).filter((q) => !q.down);
      const q = posts.sort((a, b) => flat(a, p) - flat(b, p))[0];
      if (!q) return false;
      const k = Math.max(0.1, flat(q, m.wpos));
      const to = { x: q.x + ((q.x - m.wpos.x) / k) * 2.4, z: q.z + ((q.z - m.wpos.z) / k) * 2.4 };
      turn(Math.atan2(m.wpos.x - p.x, m.wpos.z - p.z), 0, 0.4);
      if (flat(to, p) > 0.6) push(to.x - p.x, to.z - p.z);
      else still();
      return true;
    }
    // (the last of him: run after run, straight. Behind a post while one stands, else across his line, and a roll as he comes)
    if (/cannot stop/i.test(line)) {
      const d = Math.max(0.1, flat(m.wpos, p));
      const [ux, uz] = [(p.x - m.wpos.x) / d, (p.z - m.wpos.z) / d];
      turn(Math.atan2(-ux, -uz), 0, 0.5);
      const went = P.crowe ?? { x: m.wpos.x, z: m.wpos.z, t: secs(), v: 0, side: 1 };
      const dt = secs() - went.t;
      if (dt > 0.12) P.crowe = { x: m.wpos.x, z: m.wpos.z, t: secs(), v: flat(went, m.wpos) / dt, side: went.side };
      else P.crowe ??= went;
      const comes = P.crowe.v > 5 && d < 11;
      const at = { x: 393, z: 422 };
      // (round the middle of the hall, not into its wall)
      if (flat(at, p) > 15) P.crowe.side = -uz * (at.x - p.x) + ux * (at.z - p.z) > 0 ? 1 : -1;
      const k = P.crowe.side;
      const away = d < 9 ? 0.5 : 0;
      push(-uz * k + ux * away, ux * k + uz * away);
      if (comes && secs() - (P.rolled ?? -9) > 0.9) (P.rolled = secs()), hands.tap('dodge');
      return true;
    }
    return false;
  };
  /** One beat of a fight with `m`: eye on it, off the line of a blow, hit it. */
  /** What his body and his hands are at, and where a foe is from him: for the log, when nothing he does tells. */
  const hands_ = () => {
    const q = g.player, c = g.combat, e = g.state.save.equipped;
    return `mode ${q.mode} ghost ${!!q.ghost} grounded ${q.grounded} stance ${c.stance} busy ${!!c.busy} loading ${!!c.loading} ${c.gunSlot} ${e[c.gunSlot]} clips ${JSON.stringify(c.clips)} hp ${f0(g.state.hp)} heal ${tonics()} scene ${!!g.story.director.scene} page ${document.querySelector('.page.open, dialog[open]')?.id ?? ''} marks ${offMarks.on ?? 0}`;
  };
  const spot = (m) => {
    const p = pl(), k = m.center(new THREE.Vector3()), e = g.gfx.camera.position, d = k.clone().sub(e), far = d.length();
    const w = g.physics.shot(e, d.clone().normalize(), far);
    return `he ${p.toArray().map((v) => v.toFixed(1))} foe ${m.wpos.toArray().map((v) => v.toFixed(1))} ${m.wpos.distanceTo(p).toFixed(1)} m, eye ${e.toArray().map((v) => v.toFixed(1))}, ${sees(m) ? 'seen' : 'hidden'}, a shot from the eye ${w ? `ends at ${w.dist.toFixed(1)} of ${far.toFixed(1)} m` : 'goes through'}, targetable ${m.targetable} hp ${f0(m.hp)} of ${m.maxHp}`;
  };
  const beat = (m, o = {}) => {
    // (the last blow is asked for on the screen: a press by itself, not a trigger held down)
    if (g.bossStage?.run) {
      still();
      if (secs() - (P.staged ?? -9) > 0.6) (P.staged = secs()), hands.tap('interact');
      return;
    }
    if ((m.def.boss || m.def.elite) && secs() - (P.tick ?? -9) > 1) {
      P.tick = secs();
      (P.boss ??= []).push([f0(secs()), m.def.id, f0(m.hp), m.maxHp, m.mem.phase ?? 0, f0(g.state.hp), +(m.wpos.distanceTo(pl())).toFixed(1), sees(m) ? 1 : 0, +g.story.clock.toFixed(1)]);
      if (P.boss.length === 1 || P.boss.at(-2)[1] !== m.def.id) log(`fights ${m.def.id} (level ${m.level}, ${m.maxHp} hp) wearing ${JSON.stringify(g.state.save.equipped)}`);
    }
    const p = pl();
    const c = m.center(new THREE.Vector3());
    // (over what he stands behind)
    if (o.hat) c.y = m.wpos.y + m.height * 0.9;
    const d = m.wpos.distanceTo(p);
    const gun = !!g.state.weapon('ranged');
    if (g.state.hp < g.state.maxHp * 0.55) hands.tap('heal');
    const [dx, dz] = [m.wpos.x - p.x, m.wpos.z - p.z];
    if (!o.melee && offMarks()) return;
    if (m.def.boss && bidden(m)) return;
    // the blow you can see coming
    for (const x of g.mobs.list) {
      if (x.dead || !x.aggro || x.wpos.distanceTo(p) > 24) continue;
      const t = x.landsIn();
      if (!(t > 0.05 && t < 0.38)) continue;
      const far = x.cur && /spit|shot|throw|leap|swoop/.test(x.cur.kind);
      if (!far && x.wpos.distanceTo(p) > Math.max((x.def.range || 2) + 2.5, 4)) continue;
      const key = `${x.uid}:${Math.round(performance.now() / 300 + t * 3)}`;
      if (key === rolled) break;
      rolled = key;
      // not every one: about what a fair player gets
      if (Math.random() > 0.65) break;
      const [ax, az] = [dz * side, -dx * side];
      if (safe(ax, az, 3.5)) {
        push(ax, az);
        hands.tap('dodge');
        return;
      }
      side = -side;
    }
    const e = g.gfx.camera.position;
    const [ex, ey, ez] = [c.x - e.x, c.y - e.y, c.z - e.z];
    const off = turn(Math.atan2(ex, ez), Math.atan2(ey, Math.hypot(ex, ez)), 0.4);
    if (gun && !o.melee) {
      if (g.combat.stance !== 'gun') hands.tap('ranged');
      const line = sees(m);
      // (a coach gun is for across a table: further off, the other gun, or go to him)
      const eq = g.state.save.equipped;
      const inHand = eq[g.combat.gunSlot] ?? eq.ranged ?? eq.ranged2 ?? '';
      const coach = String(inHand).startsWith('coach_');
      const other = String((g.combat.gunSlot === 'ranged' ? eq.ranged2 : eq.ranged) ?? 'coach_');
      if (coach && d > 8 && !other.startsWith('coach_') && secs() - (P.swapped ?? -9) > 3) {
        P.swapped = secs();
        hands.tap('ranged');
      }
      if (Math.random() < 0.03) side = -side;
      // (right under him no camera tilts so far up: back, till the sight comes on him. He stood there and shot nothing)
      const steep = Math.atan2(ey, Math.hypot(dx, dz)) > 0.9;
      const k = steep ? -1 : !line || (o.close && d > 1.6) || d > (coach ? 6 : 22) ? 1 : d < (coach ? 3 : 6) ? -1 : 0;
      let [wx, wz] = [dz * side * 0.6 + dx * k, -dx * side * 0.6 + dz * k];
      if (!safe(wx, wz)) (side = -side), ([wx, wz] = [dz * side * 0.6, -dx * side * 0.6]);
      if (safe(wx, wz)) push(wx, wz, 0.8);
      else still();
      if (off < 0.12 && line && d < 45) hands.tap('attack');
      return;
    }
    if (gun && g.combat.stance === 'gun') hands.tap('melee');
    if (d > 2.1) {
      if (safe(dx, dz)) push(dx, dz);
      else still();
    } else still();
    if (d < 2.7) hands.tap('attack');
  };
  /** Fight until nobody is after you. Somebody he cannot get a line on is walked round to, or let be a while. */
  const shy = new Map();
  const far = new Map();
  const fight = async (max = 60) => {
    const t0 = secs();
    let blind = 0;
    let on = { uid: -1, hp: 0, t: 0 };
    while (secs() - t0 < max && !g.state.dead) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      // (a drink, also while he looks for a line on somebody: with nobody to strike he forgot it, and was shot dead with ten in the bag)
      if (g.state.hp < g.state.maxHp * 0.55) hands.tap('heal');
      // (the Deacon goes down the well at his last third, and is not to be hurt till he is followed)
      const well = g.rpg.interact.get('deacon_well');
      if (well?.enabled?.()) {
        // (at a run, past whoever is about: a walk stops for them, and to stop for them is to come back here, for good)
        await goto(well.pos, 2.4, { run: true, max: 40, until: () => picked()?.id === 'deacon_well' || !well.enabled() });
        await press((x) => x.id === 'deacon_well');
        continue;
      }
      const list = aggro()
        // (aboard, the ones two cars off are for when he gets there)
        .filter((m) => m.def.boss || !g.train.riding || g.train.speed < 3 || m.wpos.distanceTo(pl()) < 12)
        .sort((a, b) => a.wpos.distanceTo(pl()) - b.wpos.distanceTo(pl()));
      const m = list.find(sees) ?? list[0];
      if (!m || (!sees(m) && m.wpos.distanceTo(pl()) > 16)) break;
      // on the train the fight is along the cars: go to him, and use the blade
      if (g.train.riding && g.train.speed > 3) {
        const v = g.train.riding;
        const [me, him] = [pl(), m.wpos].map((q) => g.train.toLocal(v, q, new THREE.Vector3()).z);
        // (a blade that has not told for five seconds does not reach: the gun, from where he is)
        if (on.uid !== m.uid || m.hp < on.hp) on = { uid: m.uid, hp: m.hp, t: secs() };
        if (secs() - on.t > 5 && flat(m.wpos, pl()) < 25) {
          for (let t = 0; t < 40 && !m.dead && !g.state.dead && g.train.riding; t++) {
            beat(m);
            await sleep(70);
          }
          if (secs() - on.t < 14) continue;
          on.t = secs();
        }
        if (Math.abs(him - me) > 3) await roofs(Math.sign(him - me), () => m.dead || !g.train.riding || flat(m.wpos, pl()) < 2.8, 12);
        for (let t = 0; t < 30 && !m.dead && !g.state.dead && g.train.riding && flat(m.wpos, pl()) < 6; t++) {
          beat(m, { melee: true });
          await sleep(70);
        }
        continue;
      }
      // nothing he does tells on this one: on with the errand
      if (on.uid !== m.uid || m.hp < on.hp) on = { uid: m.uid, hp: m.hp, t: secs() };
      else if (secs() - on.t > 8 && m.def.boss && !g.train.riding && m.wpos.y - pl().y > 2.5) {
        // (under the boards she stands on: up to her, by whatever way there is)
        log(`goes up to ${m.def.id}: she is ${f0(m.wpos.y - pl().y)} m up`);
        still();
        await goto(() => (m.dead ? null : { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }), 3, { run: true, max: 40, dy: 1.6, foe: m });
        on.t = secs();
        continue;
      }
      else if (secs() - on.t > 12 && !m.def.boss && !g.train.riding) {
        // (twice from here is enough: up to him, and the blade)
        const tries = (far.get(m.uid) ?? 0) + 1;
        far.set(m.uid, tries);
        if (tries % 3 === 2 && Math.abs(m.wpos.y - pl().y) < 9) {
          log(`goes up to ${m.def.id}: no shot has told on him | ${hands_()} | ${spot(m)}`);
          still();
          await goto(() => (m.dead ? null : { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }), sees(m) ? 1.8 : 0.6, { run: true, max: sees(m) ? 15 : 40, dy: 1.6, foe: m });
          for (let t = 0; t < 60 && !m.dead && !g.state.dead && m.wpos.distanceTo(pl()) < 5; t++) {
            beat(m, { melee: true });
            await sleep(70);
          }
          on = { uid: m.uid, hp: m.hp, t: secs() };
          continue;
        }
        shy.set(m.uid, secs() + 45);
        log(`lets ${m.def.id} be: 12 s and not a scratch (${f0(m.wpos.y - pl().y)} m up)`);
        log(`  ${hands_()} | ${spot(m)}`);
        // A man under the bridge can be within four metres. Then left()
        // deliberately keeps him in the fight. Give the frame back before
        // picking again, or neither of us can take another step.
        still();
        await sleep(100);
        break;
      }
      blind = sees(m) ? 0 : blind + 1;
      if (blind > 14) {
        blind = 0;
        still();
        await goto(() => (m.dead ? null : under(m)), 3, { run: true, max: 6, dy: 4, until: () => m.dead || sees(m), foe: m });
        if (!m.dead && !sees(m)) shy.set(m.uid, secs() + 30);
        await sleep(60);
        continue;
      }
      // (four seconds of shots into the rail he stands behind: go to him)
      beat(m, { close: secs() - on.t > 4, hat: secs() - on.t > 3 });
      await sleep(70);
    }
    still();
    await alive();
    await mend();
  };
  /** The heal in the bags, tonics only. */
  const tonics = () => g.state.save.bags.reduce((n, b) => n + (P.item?.(b?.id)?.heal ?? 0) * (b?.count ?? 0), 0);
  /** After a fight, as anybody does: a drink, or something to eat, before walking on into the next. */
  const mend = async () => {
    const low = () => g.state.hp < g.state.maxHp * 0.7 && !g.state.dead && !aggro(24).length && !g.story.director.scene;
    let ate = 0;
    for (let t = 0; t < 14 && low(); t++) {
      still();
      if (tonics()) hands.tap('heal');
      const i = g.state.save.bags.findIndex((b) => P.item?.(b?.id)?.healOverTime);
      if (i < 0 && !tonics()) return;
      if (i >= 0 && ate < 3 && !g.rpg.panels.isOpen && !g.train.riding) {
        ate++;
        const id = g.state.save.bags[i].id;
        hands.tap('bags');
        await sleep(500);
        hands.click(pn(`[data-act="pick"][data-arg="${i}"]`));
        await sleep(250);
        hands.click(pn(`[data-act="use"][data-arg="${id}"]`));
        await sleep(250);
        hands.click(pn('[data-act="close"]'));
        await sleep(400);
      }
      for (let k = 0; k < 20 && low(); k++) await sleep(150);
    }
  };
  const alive = async () => {
    if (!g.state.dead) return false;
    still();
    for (let i = 0; g.state.dead && i < 100; i++) await sleep(200);
    await sleep(1200);
    return true;
  };

  // ================================================================ getting about
  const picked = () => g.rpg.prompted;
  /** Press the prompt `test` likes, if it is the one up. */
  const press = async (test) => {
    const it = picked();
    if (!it || !test(it)) return false;
    hands.tap('interact');
    await sleep(350);
    return true;
  };

  const lift = async (w) => {
    const L = g.rides.lift(w.l.id);
    const c = { x: w.l.x, z: w.l.z };
    for (let t = 0; t < 400; t++) {
      if (g.state.dead) return false;
      if (L.at === w.from) break;
      if (L.at >= 0) await press((it) => it.id.startsWith(`lift:${w.l.id}:call`));
      still();
      await sleep(250);
    }
    const aim = async (p, stop) => {
      for (let t = 0; t < 90 && !stop(); t++) {
        const [dx, dz] = [p.x - pl().x, p.z - pl().z];
        if (Math.hypot(dx, dz) < 0.35) break;
        turn(Math.atan2(dx, dz));
        push(dx, dz, 0.6);
        await sleep(50);
      }
      still();
    };
    const dir = w.stop > w.from ? 'up' : 'down';
    const lever = { x: c.x - (dir === 'up' ? 1 : -1) * 0.5, z: c.z + 0.1 };
    await aim(lever, () => false);
    for (let hop = w.from; hop !== w.stop; hop += w.stop > w.from ? 1 : -1) {
      let went = false;
      for (let t = 0; t < 25 && !went; t++) {
        // look at the lever and pull it
        turn(dir === 'up' ? -Math.PI / 2 : Math.PI / 2, 0, 0.6);
        went = await press((it) => it.id === `lift:${w.l.id}:${dir}`);
        if (!went) await sleep(150);
        went = went || L.at < 0;
      }
      if (!went) return stall(`the ${w.l.id} lever would not come up (prompt: ${picked()?.id})`), false;
      for (let t = 0; t < 400 && L.at < 0; t++) {
        if (g.story.director.waiting) tapScene();
        await sleep(200);
      }
    }
    const s = w.l.sides[w.stop] || 1;
    await aim({ x: c.x, z: c.z }, () => false);
    await aim({ x: c.x, z: c.z + s * 3 }, () => false);
    return true;
  };
  const ladder = async (w) => {
    for (let t = 0; t < 30 && g.ladders.phase === 'off'; t++) {
      const it = g.rpg.interact.get(w.id);
      const [dx, dz] = [it.pos.x - pl().x, it.pos.z - pl().z];
      turn(Math.atan2(dx, dz), 0, 0.6);
      if (Math.hypot(dx, dz) > 0.7) push(dx, dz, 0.5);
      else still();
      await press((i) => i.id === w.id);
      await sleep(80);
    }
    for (let t = 0; t < 300 && g.ladders.phase !== 'off'; t++) {
      hands.stick(0, w.up ? 1 : -1);
      await sleep(80);
    }
    still();
    return g.ladders.phase === 'off';
  };

  const zip = async (w) => {
    for (let t = 0; t < 60 && g.zipline.phase === 'idle'; t++) {
      const [dx, dz] = [w.z.stand.x - pl().x, w.z.stand.z - pl().z];
      turn(Math.atan2(dx, dz), 0, 0.6);
      if (Math.hypot(dx, dz) > 1.2) push(dx, dz, 0.5);
      else still();
      await press((i) => i.id === w.id);
      await sleep(80);
    }
    still();
    if (g.zipline.phase === 'idle') return false;
    for (let t = 0; t < 500 && g.zipline.phase !== 'idle'; t++) await sleep(100);
    await sleep(900);
    return true;
  };

  /** The pause menu's own button. */
  const unstick = async (why) => {
    P.unstuck = (P.unstuck ?? 0) + 1;
    const p = [f0(pl().x), f0(pl().y), f0(pl().z)];
    still();
    hands.hold('sprint', false);
    hands.tap('pause');
    await sleep(700);
    const button = pn('[data-act="unstuck"]');
    if (!button || !g.rpg.panels.isOpen) {
      stall('could not open Pause for Unstuck');
      return;
    }
    hands.click(button);
    await sleep(1200);
    if (g.rpg.panels.isOpen) hands.click(pn('[data-act="resume"]'));
    await sleep(500);
    log(`UNSTUCK pressed (${why}) at ${p}: now at ${f0(pl().x)},${f0(pl().y)},${f0(pl().z)}`);
  };
  /** Walk to within r of a point. Fights what comes. False: no way, or it took too long. */
  const goto = async (goal, r = 2, o = {}) => {
    // (nobody walks anywhere across country from the roof of a moving train)
    // (nor in the air between two cars, where nobody is riding for a moment)
    if (g.train.speed > 3 && (g.train.riding || g.train.vehicles.some((v) => v.pos.distanceTo(pl()) < 7 && pl().y > v.pos.y + 1))) return false;
    const t0 = secs();
    const max = o.max ?? 240;
    let blocked = 0;
    while (secs() - t0 < max) {
      if (await alive()) o.died = true;
      const to = typeof goal === 'function' ? goal() : goal;
      if (!to) return false;
      if (flat(pl(), to) <= r && Math.abs(pl().y - to.y) < (o.dy ?? 3)) return still(), true;
      if (o.until?.()) return still(), true;
      const path = plan(to, r, o.dy ?? 3);
      if (!path) {
        // (on top of Rosa's bluff: the way down is the rope he came up by)
        const rope = g.rpg.interact.list.find((x) => /^lariat:.*:top$/.test(x.id) && Math.hypot(x.pos.x - pl().x, x.pos.z - pl().z) < 9 && Math.abs(x.pos.y - pl().y) < 3);
        if (rope && blocked < 12) {
          blocked++;
          push(rope.pos.x - pl().x, rope.pos.z - pl().z, 0.6);
          for (let t = 0; t < 30 && Math.hypot(rope.pos.x - pl().x, rope.pos.z - pl().z) > 1.2; t++) await sleep(60), push(rope.pos.x - pl().x, rope.pos.z - pl().z, 0.6);
          still();
          if (await press((x) => x.id === rope.id)) {
            await sleep(600);
            for (let t = 0; t < 60 && g.player.mode === 'ride'; t++) await sleep(100);
          }
          continue;
        }
        // (nor for a bag that fell where nobody can walk)
        if (o.bag && blocked >= 2) return log(`a bag lies out of reach at ${f0(to.x)},${f0(to.y)},${f0(to.z)}`), still(), false;
        // (after a foe with no floor of the map's under it: that is no reason to press Unstuck. Its name, and on with the errand)
        if (o.foe && blocked >= 2 && near(pl(), 3, 2.5) >= 0) {
          const m = o.foe;
          const seen = g.physics.lineOfSight(new THREE.Vector3(pl().x, pl().y + 1.5, pl().z), m.center(new THREE.Vector3()));
          log(`no way on foot to ${m.def.id} at ${m.wpos.x.toFixed(1)},${m.wpos.y.toFixed(1)},${m.wpos.z.toFixed(1)} (${m.burrowed ? 'burrowed, ' : ''}${seen ? 'seen' : 'not seen'}, floor under it ${g.physics.groundY(m.wpos.x, m.wpos.y + 0.6, m.wpos.z, 30).toFixed(1)}): from ${f0(pl().x)},${f0(pl().y)},${f0(pl().z)}`);
          shy.set(m.uid, secs() + 45);
          return still(), false;
        }
        if (++blocked === 3 && near(pl(), 3, 2.5) < 0) {
          // (on a ledge of a cliff the map has no spot for: off it, as anybody would, before a word of Unstuck)
          const from = pl().clone();
          for (let k = 0; k < 8 && near(pl(), 3, 2.5) < 0 && !g.state.dead; k++) {
            const yaw = (k * 3 * Math.PI) / 4;
            for (let t = 0; t < 25; t++) {
              push(Math.sin(yaw), Math.cos(yaw));
              if (t % 9 === 8 && g.player.grounded) hands.tap('jump');
              await sleep(100);
            }
            for (let t = 0; t < 60 && !g.player.grounded; t++) await sleep(100);
          }
          still();
          if (g.state.dead || near(pl(), 3, 2.5) >= 0) {
            log(`off a ledge at ${f0(from.x)},${f0(from.y)},${f0(from.z)}: now at ${f0(pl().x)},${f0(pl().y)},${f0(pl().z)}`);
            blocked = 0;
            continue;
          }
          await unstick('nowhere to walk to from here');
          continue;
        }
        // (on ground the map does not join to there: as a person would, Unstuck twice, which is the hitching post; not over and over)
        if (blocked === 4 && secs() - (P.posted ?? -999) > 120) {
          P.posted = secs();
          await unstick(`no way on foot to ${f0(to.x)},${f0(to.y)},${f0(to.z)}`);
          if (!plan(to, r, o.dy ?? 3)) await unstick('and again, for the post');
          continue;
        }
        if (blocked > 3) return stall(`no way on foot to ${f0(to.x)},${f0(to.y)},${f0(to.z)}`), still(), false;
        // off the map a little (a crate, a kerb): shuffle and look again
        push(Math.random() - 0.5, Math.random() - 0.5);
        await sleep(500);
        still();
        continue;
      }
      let i = 1;
      let best = 1e9;
      let since = secs();
      let jumps = 0;
      const planned = secs();
      while (i < path.length) {
        if (g.state.dead || o.until?.()) break;
        if (g.rpg.panels.isOpen || g.story.page.sheetUp || g.story.director.scene) break;
        const hot = aggro(26).filter((m) => sees(m) || m.wpos.distanceTo(pl()) < 9);
        if (hot.length && !o.run && secs() > (P.deaf ?? 0)) {
          const asked = secs();
          await fight();
          // Nobody it can get at (a man under the stair it stands on): walk on
          // for a while. Asking again at once plans the whole map every time.
          if (secs() - asked < 0.2) P.deaf = secs() + 4;
          break;
        }
        const q = path[i];
        if (q.w) {
          still();
          const ok = q.w.kind === 'lift' ? await lift(q.w) : q.w.kind === 'zip' ? await zip(q.w) : await ladder(q.w);
          if (!ok) N.bad.set(q.n, (N.bad.get(q.n) ?? 0) + 200);
          break;
        }
        // look a few spots on, so corners are rounded rather than ticked off
        const d = flat(pl(), q);
        // on a stair: every step of it, at a walk, and no jumping (there is nothing beside it)
        const stair = Math.abs(q.y - (path[i - 1]?.y ?? q.y)) > 0.35 || Math.abs((path[i + 1]?.y ?? q.y) - q.y) > 0.35 || Math.abs((path[i + 2]?.y ?? q.y) - q.y) > 0.8;
        if (d < (stair ? 0.4 : 0.75) || (!stair && i + 1 < path.length && !path[i + 1].w && flat(pl(), path[i + 1]) < d)) {
          i++;
          best = 1e9;
          since = secs();
          jumps = 0;
          continue;
        }
        if (d < best - 0.1) (best = d), (since = secs());
        const ahead = path[Math.min(path.length - 1, i + (stair ? 2 : 4))];
        turn(Math.atan2(ahead.x - pl().x, ahead.z - pl().z), -0.12, 0.16);
        push(q.x - pl().x, q.z - pl().z, stair ? 0.55 : 1);
        const long = path.length - i > 14 && !stair;
        hands.hold('sprint', long);
        if (q.y - pl().y > 0.55 && d < 1.6 && g.player.grounded) {
          const half = g.physics.groundY((q.x + pl().x) / 2, Math.max(q.y, pl().y) + 0.6, (q.z + pl().z) / 2, 3);
          const step = half - pl().y;
          if (!(step > 0.15 && step < (q.y - pl().y) * 0.8)) hands.tap('jump');
        }
        if (secs() - since > (stair ? 2 : 1.1) && g.player.grounded) {
          hands.tap('jump');
          since = secs() - 0.3;
          if (++jumps > 4) {
            for (let k = i; k < Math.min(path.length, i + 3); k++) N.bad.set(path[k].n, (N.bad.get(path[k].n) ?? 0) + 12);
            break;
          }
        }
        // (what it wants and cannot, for whoever reads the log)
        if (!P.rest || flat(P.rest.at, pl()) > 1.5) P.rest = { at: pl().clone(), t: secs() };
        else if (secs() - P.rest.t > 12) {
          P.rest = null;
          log(`gets no further at ${pl().x.toFixed(1)},${pl().y.toFixed(1)},${pl().z.toFixed(1)}: to spot ${i} of ${path.length} at ${q.x},${q.y.toFixed(1)},${q.z}, ${stair ? 'as a stair' : 'on the flat'}, ${g.player.mode}, ${g.player.grounded ? 'on its feet' : 'in the air'}, goal ${f0(to.x)},${f0(to.y)},${f0(to.z)}`);
        }
        if (typeof goal === 'function' && secs() - planned > 2.5) break;
        await sleep(50);
      }
      hands.hold('sprint', false);
      await scenes();
      await sleep(30);
    }
    still();
    return false;
  };

  // ================================================================ talk, pages, scenes
  const tapScene = () => hands.click(document.querySelector('#story .tap.on'));
  /** Let a scene play, and answer it when it asks. */
  const scenes = async () => {
    for (let t = 0; t < 1200; t++) {
      const S = g.story;
      if (S.page.sheetUp && !S.director.scene) {
        hands.click(document.querySelector('#story .paper button'));
        await sleep(400);
        continue;
      }
      if (!S.director.scene || S.director.scene.free) return;
      still();
      if (S.director.waiting) tapScene();
      await sleep(120);
    }
    stall(`scene ${g.story.director.scene?.id} never ended`);
  };
  const pn = (sel) => document.querySelector('#ui > .pn')?.querySelector(sel);
  /** The better of two rewards, as anybody would judge it: the one that beats what is worn by more. */
  const converse = async () => {
    const panels = g.rpg.panels;
    for (let i = 0; i < 160 && panels.isOpen; i++) {
      const t = panels.talk;
      if (!t) {
        hands.click(pn('[data-act="close"]') ?? pn('.pn-x'));
        await sleep(250);
        continue;
      }
      const s = t.steps[t.i];
      if (s.k === 'line') hands.click(pn('.pn-dlg'));
      else if (s.k === 'offer') hands.click(pn(s.q.kind === 'main' || window.__plo?.also?.includes(s.q.id) ? '[data-act="accept"]' : '[data-act="later"]'));
      else {
        if (!t.choice && s.q.rewards.choice.length) {
          hands.click(pn('[data-act="choose"]'));
          await sleep(150);
        }
        hands.click(pn('[data-act="collect"]'));
      }
      await sleep(130);
    }
  };
  const talk = async (npc) => {
    const a = () => g.rpg.npcs.get(npc);
    for (let tries = 0; tries < 6; tries++) {
      // (2.3: the nearest spot of its map to Sam on the platform is 2.03 m from him, and it stood there for good; the last of it is walked below)
      if (!(await goto(() => a()?.pos && { x: a().pos.x, y: a().pos.y, z: a().pos.z }, 2.3, { max: 420 }))) return false;
      await fight(20);
      for (let t = 0; t < 40; t++) {
        await scenes();
        const p = a().pos;
        const [dx, dz] = [p.x - pl().x, p.z - pl().z];
        turn(Math.atan2(dx, dz), -0.05, 0.6);
        if (Math.hypot(dx, dz) > 1.7) push(dx, dz, 0.5);
        else still();
        if (await press((it) => it.id === `npc:${npc}`)) break;
        await sleep(60);
      }
      still();
      for (let w = 0; w < 10 && !g.rpg.panels.isOpen; w++) await sleep(100);
      if (g.rpg.panels.isOpen) {
        await converse();
        await sleep(500);
        await scenes();
        return true;
      }
    }
    stall(`${npc} would not talk (prompt ${picked()?.id ?? 'none'}, ${flat(a().pos, pl()).toFixed(1)} m off)`);
    return false;
  };

  /** Before a job, with money in hand and little left to drink: to whoever sells tonics nearest. */
  const provision = async () => {
    const SELL = ['shop_doc', 'shop_general', 'shop_candlewick'];
    const lvl = g.state.level;
    if (g.train.riding || tonics() > g.state.maxHp * 1.5 || g.state.save.money < 120 || secs() - (P.shopped ?? -999) < 240) return;
    P.shopped = secs();
    const by = (n) => Math.hypot(n.pos.x - pl().x, (n.pos.y - pl().y) * 3, n.pos.z - pl().z) + (n.def.shop === 'shop_general' ? 40 : 0);
    const who = g.rpg.npcs.list.filter((n) => SELL.includes(n.def.shop) && !(n.def.shop === 'shop_candlewick' && lvl < 13)).sort((a, b) => by(a) - by(b))[0];
    // (nobody walks out of the cavern, with Crowe in sight, for a bottle: only where the shop is not much out of the way)
    const w = wpOf(P.now.split('.')[0]);
    // (but after dying with nothing left to drink, anybody goes for some)
    const dry = tonics() === 0 && (P.diedDry ?? null) === P.now;
    const errand = dry ? 1200 : w ? Math.hypot(w.x - pl().x, ((w.y ?? pl().y) - pl().y) * 3, w.z - pl().z) : 999;
    if (!who || by(who) > Math.min(dry ? 1400 : 700, Math.max(150, errand * 1.2))) return;
    const at0 = tonics();
    if (!(await goto(() => ({ x: who.pos.x, y: who.pos.y, z: who.pos.z }), 2, { max: dry ? 700 : 300 }))) return;
    if (dry) (P.diedDry = null), (P.since = secs());
    for (let t = 0; t < 40 && !g.rpg.panels.isOpen; t++) {
      const [dx, dz] = [who.pos.x - pl().x, who.pos.z - pl().z];
      turn(Math.atan2(dx, dz), -0.05, 0.6);
      if (Math.hypot(dx, dz) > 1.7) push(dx, dz, 0.5);
      else still();
      await press((it) => it.id === `npc:${who.def.id}`);
      await sleep(60);
    }
    still();
    await sleep(500);
    hands.click(pn('[data-act="trade"]'));
    await sleep(500);
    const had = g.state.save.money;
    for (const [id, need] of [['tonic_great', 16], ['tonic_strong', 11], ['tonic', 6], ['tonic_small', 1]]) {
      if (lvl < need) continue;
      const row = pn(`[data-act="stock"][data-arg="${id}"]`);
      if (!row) continue;
      hands.click(row);
      await sleep(250);
      // (no more than a third of what he has)
      for (let n = 0; n < 6 && g.state.save.money > had * 0.67 + P.item(id).price; n++) {
        hands.click(pn('[data-act="buy"]'));
        await sleep(220);
      }
      break;
    }
    for (let k = 0; k < 6 && g.rpg.panels.isOpen; k++) {
      hands.click(pn('[data-act="close"]'));
      await sleep(300);
    }
    log(`bought at ${who.def.shop}: $${had - g.state.save.money}, ${at0} to ${tonics()} of healing in the bags`);
  };

  /** Between fights: wear what is better, from the bags, by the buttons. */
  const dress = async () => {
    const slots = { melee: 'dmg', ranged: 'dmg', hat: 'armor', coat: 'armor', boots: 'armor', charm: 'armor', tool: 'dmg', thrown: 'dmg' };
    // what the numbers on the card come to: damage a second for a weapon, cover for clothes
    const worth = (it) => {
      if (!it) return -1;
      const fine = ['common', 'fine', 'rare', 'epic', 'legendary'].indexOf(it.rarity);
      if (it.rpm && it.mag) return ((it.damage * (it.pellets ?? 1) * it.mag) / ((it.mag * 60) / it.rpm + (it.reload ?? 0))) * (1 + it.reqLevel * 0.08) + fine;
      if (it.swingTimes) return ((it.damage * it.swingMults.reduce((a, b) => a + b, 0)) / it.swingTimes.reduce((a, b) => a + b, 0)) * (1 + it.reqLevel * 0.08) + fine;
      return (it.armor ?? 0) * 5 + (it.maxHp ?? 0) + (it.power ?? 0) * 200 + (it.crit ?? 0) * 200 + (it.damage ?? 0) + it.reqLevel * 2 + fine;
    };
    if (g.rpg.panels.isOpen || g.state.dead || aggro().length) return;
    const bags = g.state.save.bags;
    const want = [];
    for (let i = 0; i < bags.length; i++) {
      const s = bags[i];
      const def = s && P.item?.(s.id);
      if (!def?.slot || !(def.slot in slots)) continue;
      if (def.reqLevel > g.state.level) continue;
      const on = P.item(g.state.save.equipped[def.slot] ?? '');
      if (worth(def) > worth(on)) want.push({ id: s.id, slot: def.slot, v: worth(def) });
    }
    // no room left: what is no better than what is worn goes (a player sells it; this one drops it)
    const full = () => __bc.game.state.inv.free < 3;
    if (!want.length && !full()) return;
    want.sort((a, b) => b.v - a.v);
    const once = new Set();
    hands.tap('bags');
    // (a Mac with other work on it takes its time to open them)
    for (let t = 0; t < 30 && !g.rpg.panels.isOpen; t++) await sleep(100);
    await sleep(500);
    for (const w of want) {
      if (once.has(w.slot) || !g.rpg.panels.isOpen) continue;
      once.add(w.slot);
      const i = g.state.save.bags.findIndex((s) => s?.id === w.id);
      hands.click(pn(`[data-act="pick"][data-arg="${i}"]`));
      await sleep(250);
      hands.click(pn(`[data-act="equip"][data-arg^="${w.id}"]`));
      await sleep(300);
      log(`wears ${w.id}${g.state.save.equipped[w.slot] === w.id ? '' : ' (did not take)'}`);
    }
    for (let n = 0; n < 10 && full() && g.rpg.panels.isOpen; n++) {
      const spare = g.state.save.bags.map((b, i) => ({ i, id: b.id, def: P.item(b.id) }))
        .filter((b) => b.def && (b.def.slot ? worth(b.def) <= worth(P.item(g.state.save.equipped[b.def.slot] ?? '')) : b.def.kind !== 'quest' && b.def.kind !== 'consumable' && b.def.kind !== 'ammo'))
        .sort((a, b) => (b.def.slot ? 1 : 0) - (a.def.slot ? 1 : 0))[0];
      if (!spare) break;
      const had = g.state.save.bags.length;
      hands.click(pn(`[data-act="pick"][data-arg="${spare.i}"]`));
      await sleep(250);
      hands.click(pn(`[data-act="drop"][data-arg="${spare.i}"]`));
      await sleep(300);
      hands.click(pn('[data-act="mok"]'));
      await sleep(300);
      log(`drops ${spare.id}${g.state.save.bags.length < had ? '' : ' (still there)'}`);
      if (g.state.save.bags.length >= had && n > 3) break;
    }
    for (let t = 0; t < 8 && g.rpg.panels.isOpen; t++) {
      hands.click(pn('.pn-x'));
      await sleep(250);
    }
  };

  // ================================================================ the steps
  const ground = (x, z) => g.terrain.heightAt(x, z);
  const wpOf = (id) => {
    const w = Q.waypoints().find((x) => x.questId === id);
    return w && { x: w.x, y: w.y ?? ground(w.x, w.z), z: w.z, poi: w.poi };
  };
  const at = (id) => (Q.stateOf(id) === 'active' ? g.state.save.quests[id].objective : -1);

  const hunt = async (id, oi, ids) => {
    const w = wpOf(id);
    const is = (m) => !ids || ids.includes(m.def.id) || ids.includes(m.def.rareOf);
    const spots = P.spawns.filter((s) => (!ids || ids.includes(s.def)) && w && Math.hypot(s.x - w.x, s.z - w.z) < 130).map((s) => ({ x: s.x, y: s.y ?? ground(s.x, s.z), z: s.z }));
    let k = 0;
    const t0 = secs();
    while (at(id) === oi && secs() - t0 < 420) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      await alive();
      if (aggro().length) await fight();
      if (at(id) !== oi) break; // the eighth man releases the bay, not a trip back for loot
      await loot();
      const m = foes(70).filter((x) => is(x) && !left(x)).sort((a, b) => a.wpos.distanceTo(pl()) - b.wpos.distanceTo(pl()))[0];
      if (m) {
        const seen = () => m.dead || m.gone || (m.wpos.distanceTo(pl()) < 24 && sees(m));
        const ok = await goto(() => (m.dead ? null : under(m)), 5, { until: seen, max: 60, dy: 6, foe: m });
        for (let t = 0; t < 400 && !m.dead && !m.gone && !g.state.dead && at(id) === oi && (sees(m) || t < 20); t++) {
          beat(m);
          await sleep(70);
        }
        still();
        if (!ok && !m.dead) await sleep(400);
        continue;
      }
      // one asleep in the ground: its dust shows where, and walking over it brings it up
      const low = g.mobs.list.filter((x) => x.burrowed && !x.dead && !x.gone && is(x) && x.wpos.distanceTo(pl()) < 40).sort((a, b) => a.wpos.distanceTo(pl()) - b.wpos.distanceTo(pl()))[0];
      if (low) {
        await goto(() => ({ x: low.wpos.x, y: low.wpos.y, z: low.wpos.z }), 1.5, { until: () => !low.burrowed || low.dead || low.aggro, max: 40, dy: 6, foe: low });
        await sleep(600);
        if (low.burrowed && !low.aggro && k++ > 6) return stall(`${low.def.id} will not come up`), false;
        continue;
      }
      const s = spots.length ? spots[k++ % spots.length] : w;
      if (!s) return stall('nobody to hunt, and no waypoint'), false;
      await goto(s, 9, { until: () => foes(45).some(is), max: 200, dy: 8 });
      if (!spots.length) await sleep(1000);
    }
    return at(id) !== oi;
  };
  /** Not grown enough for the next job: what a person does, hunt what is near and worth it. */
  const earn = async (level) => {
    const L = g.state.level;
    log(`the next job wants level ${level}: out hunting`);
    const of = new Map(P.data.ENEMIES.map((e) => [e.id, e]));
    const mid = (e) => { const [a, b] = e.band.split('-').map(Number); return (a + (b ?? a)) / 2; };
    const good = P.spawns.filter((s) => {
      const e = of.get(s.def);
      return s.respawn !== 0 && !s.unlessFlag && !s.ifFlag && e && !e.boss && !s.def.startsWith('elite_') && Math.abs(mid(e) - L) <= 2.5;
    });
    const t0 = secs();
    const been = new Set();
    while (g.state.level < level && secs() - t0 < 700) {
      await alive();
      const s = good.filter((x) => !been.has(x)).map((x) => ({ x: x.x, y: x.y ?? ground(x.x, x.z), z: x.z, s: x })).sort((a, b) => flat(a, pl()) + 3 * Math.abs(a.y - pl().y) - flat(b, pl()) - 3 * Math.abs(b.y - pl().y))[0];
      if (!s) {
        if (!been.size) return stall('nothing near its level to hunt');
        been.clear();
        continue;
      }
      been.add(s.s);
      await goto(s, 9, { until: () => foes(30).some((m) => sees(m)), max: 120, dy: 8 });
      for (let k = 0; k < 6 && g.state.level < level; k++) {
        const m = foes(34).filter(sees).sort((a, b) => a.wpos.distanceTo(pl()) - b.wpos.distanceTo(pl()))[0];
        if (!m) break;
        for (let t = 0; t < 300 && !m.dead && !m.gone && !g.state.dead && (sees(m) || t < 20); t++) {
          beat(m);
          await sleep(70);
        }
        still();
        await fight();
        await loot();
        await sleep(30);
      }
      await mend();
      await sleep(30);
    }
  };
  const loot = async () => {
    const bags = (g.pickups.bags ?? []).filter((b) => b.live && flat(b.group.position, pl()) < 22 && Math.abs(b.group.position.y - pl().y) < 3);
    for (const b of bags.slice(0, 4)) {
      if (aggro().length) return;
      await goto({ x: b.group.position.x, y: b.group.position.y, z: b.group.position.z }, 0.8, { max: 8, until: () => !b.live, bag: true });
    }
  };
  const useProp = async (key, reach = 1.4) => {
    for (let tries = 0; tries < 5; tries++) {
      const it = g.rpg.interact.get(key);
      if (!it) return false;
      if (!(await goto(() => ({ x: it.pos.x, y: it.pos.y, z: it.pos.z }), reach, { max: 300, dy: 3 }))) return false;
      for (let t = 0; t < 30; t++) {
        turn(Math.atan2(it.pos.x - pl().x, it.pos.z - pl().z), -0.2, 0.6);
        if (flat(it.pos, pl()) > 0.9) push(it.pos.x - pl().x, it.pos.z - pl().z, 0.4);
        else still();
        if (await press((x) => x.id === key)) return true;
        await sleep(60);
      }
      still();
      await fight(20);
    }
    stall(`${key}: the prompt never came (saw ${picked()?.id ?? 'none'})`);
    return false;
  };

  // ---- the train
  const along = (v, z) => {
    const c = g.train.toWorld(v, new THREE.Vector3(0, 0, z), new THREE.Vector3());
    return c;
  };
  /** Go forward (or back) along the cars until `stop`. */
  const roofs = async (dir, stop, max = 90) => {
    const t0 = secs();
    // g.player.speed is what the stick asks for: getting anywhere is measured on the car
    let was = 1e9;
    let gain = 9;
    let stuck = 0;
    while (!stop() && secs() - t0 < max && !g.state.dead) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      if (g.story.director.scene) {
        await scenes();
        continue;
      }
      const v = g.train.riding;
      if (!v) {
        still();
        if (!g.story.opening.on && g.player.grounded && secs() - t0 > 3) return false;
        await sleep(60);
        continue;
      }
      // (a man on the roof above is for when you are up there)
      const lz = g.train.toLocal(v, pl(), new THREE.Vector3()).z;
      gain += (Math.min(9, Math.abs(lz - was) / 0.07) - gain) * 0.4;
      was = lz;
      const m = foes(9).find((x) => Math.abs(x.wpos.y - pl().y) < 0.9 && (stuck < 3 || flat(x.wpos, pl()) < 2.6));
      if (m) {
        beat(m, { melee: true });
        if (flat(m.wpos, pl()) > 2.6 && gain < 0.7) stuck++;
        await sleep(70);
        continue;
      }
      if (/GET DOWN/i.test(document.querySelector('#story .hint.on')?.textContent ?? '') && !P.ducked) {
        P.ducked = true;
        setTimeout(() => hands.tap('dodge'), 1600);
      }
      const yaw = v.yaw + (dir > 0 ? 0 : Math.PI);
      turn(yaw, -0.1, 0.4);
      // back to the middle of the car as you go
      const l = g.train.toLocal(v, pl(), new THREE.Vector3());
      const s = Math.max(-0.5, Math.min(0.5, -l.x * 0.6));
      push(Math.sin(yaw) + Math.cos(v.yaw) * s, Math.cos(yaw) - Math.sin(v.yaw) * s);
      stuck = gain < 0.9 && g.player.grounded ? stuck + 1 : 0;
      if (stuck > 8) {
        if (picked()?.kind === 'train' && picked().label === 'Climb up') hands.tap('interact');
        else hands.tap('jump');
        stuck = 0;
      }
      await sleep(60);
    }
    still();
    return stop();
  };
  const board = async (id) => {
    const w = wpOf(id) ?? { x: 264, y: 21, z: 206 };
    // (in the air over the roofs is not off the train: it went to look for the line, from the roof, in the tunnel)
    for (let k = 0; k < 25 && !g.train.riding && (k < 8 || !g.player.grounded); k++) await sleep(100);
    if (g.train.riding) return true;
    for (let tries = 0; tries < 4 && !g.train.riding; tries++) {
      // a spot beside the line, near where the quest says
      let best = null;
      let bd = 1e9;
      const p = [0, 0, 0];
      for (let s = 0; s < g.train.path.length; s += 2) {
        g.train.path.at(s, p);
        const e = Math.hypot(p[0] - w.x, p[2] - w.z);
        if (e < 70 && e < bd && g.world.rail.kindAt(s) === 'grade') (bd = e), (best = { x: p[0], y: p[1], z: p[2] });
      }
      // she stands and waits (Underhalt): up to the side of a carriage, from whichever side can be walked to
      let beside = false;
      if (Math.abs(g.train.speed) < 0.2) {
        const cars = g.train.vehicles.filter((v) => v.model.kind === 'coach' && flat(v.pos, w) < 60).sort((a, b) => flat(a.pos, pl()) - flat(b.pos, pl()));
        for (const v of cars) {
          for (const [x, z] of [[2.7, 0], [-2.7, 0], [2.7, 3], [-2.7, 3], [2.7, -3], [-2.7, -3]]) {
            const q = g.train.toWorld(v, new THREE.Vector3(x, 1.2, z), new THREE.Vector3());
            if (Math.abs(q.y - pl().y) > 4) continue;
            if ((beside = await goto({ x: q.x, y: q.y, z: q.z }, 1.8, { max: 60 }))) break;
          }
          if (beside) break;
        }
      }
      if (!beside && (!best || !(await goto(best, 3.4, { max: 420 })))) return stall('could not get to the line'), false;
      for (let t = 0; t < 1800 && !g.train.riding; t++) {
        // (a train that stands and waits: aboard first, whoever is shooting)
        const waits = g.train.speed < 0.2 && picked()?.id.startsWith('train:');
        if (!waits && aggro(18).length) await fight(20);
        const v = g.train.vehicles.map((x) => x).sort((a, b) => flat(a.pos, pl()) - flat(b.pos, pl()))[0];
        turn(Math.atan2(v.pos.x - pl().x, v.pos.z - pl().z), 0, 0.3);
        if (picked()?.id.startsWith('train:') && g.train.vehicles.indexOf(v) >= 2) hands.tap('interact');
        await sleep(70);
      }
      await sleep(900);
    }
    return !!g.train.riding;
  };

  /** Off the train where it slows for the Halt, onto the side with ground beside it. */
  /** Up to the cab, open her up, and ease off for the last of the way: she never stops, so he steps down at a walk. */
  const drive = async (id, oi, w) => {
    const t0 = secs();
    while (at(id) === oi && g.train.riding && !g.state.dead && secs() - t0 < 400) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      if (g.train.riding !== g.train.loco) {
        await roofs(1, () => at(id) !== oi || g.train.riding === g.train.loco, 90);
        continue;
      }
      if (!g.train.driving) {
        const it = g.rpg.interact.get('train:throttle');
        if (it) push(it.pos.x - pl().x, it.pos.z - pl().z, 0.6);
        await press((x) => x.id === 'train:throttle');
        await sleep(300);
        continue;
      }
      hands.stick(0, flat(w, pl()) < 200 ? -1 : 1);
      await sleep(100);
    }
    still();
    log(`drove ${f0(secs() - t0)} s, ${f0(flat(w, pl()))} m from the mark at ${g.train.speed.toFixed(1)} m/s`);
    return at(id) !== oi;
  };
  const leaveTrain = async () => {
    const t0 = secs();
    if (g.train.driving) hands.tap('dodge');
    while (g.train.riding && secs() - t0 < 220) {
      const v = g.train.riding;
      const p = pl();
      const [sx, sz] = [Math.cos(v.yaw), -Math.sin(v.yaw)];
      const k = [1, -1].find((q) => {
        const y = g.physics.groundY(p.x + sx * q * 4, p.y + 0.5, p.z + sz * q * 4, 12);
        return y > p.y - 5.5;
      });
      if (k && g.train.speed < 7) {
        const [dx, dz] = [sx * k, sz * k];
        turn(Math.atan2(dx, dz), 0, 0.8);
        push(dx, dz);
        await sleep(120);
        hands.tap('jump');
        for (let t = 0; t < 12; t++) (push(dx, dz), await sleep(60));
      } else still();
      await sleep(100);
    }
    still();
    await sleep(800);
    if (g.train.riding) stall('could not get off the train');
    else log(`off the train after ${f0(secs() - t0)} s`);
  };

  const duel = async (key) => {
    let won = null;
    const off = bus.on('duel:finished', (e) => (won = e.won));
    for (let tries = 0; tries < 8 && !won; tries++) {
      won = null;
      if (!g.duels.active) {
        const st = g.duels.stands.find((s) => s.def.id === key);
        if (!(await goto({ x: st.pos.x, y: st.pos.y, z: st.pos.z }, 3, { max: 200 }))) break;
        await press((it) => it.id === `duel:${key}`);
        await sleep(400);
      }
      for (let t = 0; won === null && t < 900 && (g.duels.active || t < 60); t++) {
        const run = g.duels.run;
        if (run?.phase === 'draw') {
          if (run.drew < 0) await sleep(190), hands.tap('attack');
          else if (run.t >= run.cock && document.querySelector('.ret')?.classList.contains('hot')) hands.tap('attack');
        }
        await sleep(30);
      }
      if (won === false) log('lost the draw');
      await alive();
      await sleep(900);
    }
    off();
    return !!won;
  };

  /** The bottles on a fence: stand at the post, press it, and shoot what is still up, one after another. */
  const shoot = async (id, oi, act) => {
    const A = g.extras.activities;
    for (let tries = 0; tries < 6 && at(id) === oi; tries++) {
      if (!(await useProp(`extras:act:${act}`))) return false;
      await sleep(600);
      for (let t = 0; t < 1200 && A.run && at(id) === oi; t++) {
        still(); // (whatever pressed the post may still lean on the stick, and he walked off the line)
        if (g.combat.stance !== 'gun' && t % 8 === 0) hands.tap('ranged');
        const e = g.gfx.camera.position;
        const b = A.run.targets.filter((x) => !x.hit).sort((p, q) => flat(p, pl()) - flat(q, pl()))[0];
        if (b) {
          const [dx, dy, dz] = [b.x - e.x, b.y + 0.22 - e.y, b.z - e.z];
          const [yaw, pitch] = [Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz))];
          turn(yaw, pitch, 0.35);
          if (Math.abs(wrap(yaw - g.cam.yaw)) < 0.012 && Math.abs(pitch - g.cam.pitch) < 0.012 && A.run.phase === 'run') hands.tap('attack');
        }
        await sleep(60);
      }
      await sleep(1200);
      if (at(id) === oi) log(`${act}: not good enough, going again`);
    }
    return at(id) !== oi;
  };

  const chase = async (id, oi) => {
    const F = g.story.chase;
    const t0 = secs();
    let [way, drawn, was, moved] = [null, -9, { x: 0, z: 0 }, secs()];
    while (at(id) === oi && secs() - t0 < 200) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      if (await alive()) continue;
      if (!F.body || F.caught || g.horse.state === 'vault') {
        still();
        await sleep(120);
        continue;
      }
      if (aggro(16).length && !g.horse.mounted) await fight(15);
      if (!g.horse.mounted) {
        const h = g.horse.pos;
        const d = flat(h, pl());
        if (g.horse.present && d < 14 && secs() - t0 < 45) {
          push(h.x - pl().x, h.z - pl().z);
          turn(Math.atan2(h.x - pl().x, h.z - pl().z), 0, 0.3);
          if (d < 2.7) {
            // once: the same key gets him down again
            still();
            hands.tap('mount');
            await sleep(1300);
          }
          await sleep(120);
          continue;
        }
        // no horse: whistle, and go after him on foot by the ground there is
        if (Math.random() < 0.3) (hands.tap('mount'), await sleep(1300));
        if (!g.horse.present || flat(g.horse.pos, pl()) > 14) await goto(() => ({ x: F.pos.x, y: F.pos.y, z: F.pos.z }), 4, { run: true, max: 5, dy: 5, until: () => at(id) !== oi || g.horse.mounted });
        continue;
      }
      // straight at him when he is close and the ground runs to him, else by the way there is
      const gap = flat(F.pos, pl());
      if (secs() - drawn > 0.8) {
        drawn = secs();
        way = gap > 9 ? plan({ x: F.pos.x, y: F.pos.y, z: F.pos.z }, 4, 6) : null;
      }
      let to = F.pos;
      if (way) {
        let k = 0;
        for (let i = 1; i < way.length; i++) if (flat(pl(), way[i]) < flat(pl(), way[k])) k = i;
        to = way[Math.min(way.length - 1, k + 7)];
      }
      const [dx, dz] = [to.x - pl().x, to.z - pl().z];
      turn(Math.atan2(dx, dz), -0.1, 0.25);
      push(dx, dz);
      hands.hold('sprint', gap > 9);
      // wedged: what a player does is open the menu and press Unstuck
      if (flat(pl(), was) > 1.5) (was = { x: pl().x, z: pl().z }), (moved = secs());
      else if (secs() - moved > 5) {
        await unstick('on the horse');
        moved = secs();
      }
      await sleep(60);
    }
    hands.hold('sprint', false);
    still();
    if (g.horse.mounted) hands.tap('mount');
    await sleep(900);
    return at(id) !== oi;
  };

  const lasso = async (id, oi, key) => {
    if (!g.state.weapon('tool')) {
      await dress();
      if (!g.state.weapon('tool')) stall('the lariat is in the bags and will not go on');
    }
    const t0 = secs();
    const posts = P.data.LARIAT_POSTS;
    while (at(id) === oi && secs() - t0 < 240) {
      await sleep(20); // every turn gives the page a frame, whatever below comes back at once
      await alive();
      let to = null;
      if (key === 'lariat:anchor') {
        const w = wpOf(id);
        const a = g.rpg.interact.list.filter((x) => x.id.startsWith('lariat:') && x.id.endsWith(':foot') && flat(x.pos, w) < 80).sort((p, q) => flat(p.pos, w) - flat(q.pos, w))[0];
        if (!a) return stall('no bluff to haul up'), false;
        if (!(await useProp(a.id))) return false;
        for (let t = 0; t < 80 && at(id) === oi; t++) {
          hands.stick(0, 1);
          await sleep(100);
        }
        still();
        continue;
      }
      if (key === 'lariat:post') {
        const w = wpOf(id);
        const p = posts.map((q) => ({ ...q, y: ground(q.x, q.z) })).sort((a, b) => flat(a, w) - flat(b, w))[f0(secs()) % 3];
        to = () => p;
      } else {
        const m = foes(120).filter((x) => x.def.id === 'tin_rider').sort((a, b) => a.wpos.distanceTo(pl()) - b.wpos.distanceTo(pl()))[0];
        if (m) to = () => (under(m));
        else {
          const s = P.spawns.find((x) => x.def === 'tin_rider');
          await goto(s ? { x: s.x, y: s.y ?? ground(s.x, s.z), z: s.z } : wpOf(id), 14, { run: true, max: 120, until: () => foes(60).some((x) => x.def.id === 'tin_rider') });
          await sleep(300);
          continue;
        }
      }
      if (flat(to(), pl()) > 8) await goto(to, 7, { run: true, max: 40 });
      for (let t = 0; t < 14; t++) {
        turn(Math.atan2(to().x - pl().x, to().z - pl().z), -0.05, 0.6);
        await sleep(50);
      }
      still();
      hands.tap('lariat');
      await sleep(1500);
    }
    return at(id) !== oi;
  };

  /** The Queen: do what the card says about each of her moves, and shoot her the rest of the time. */
  const queen = async (id, oi) => {
    const t0 = secs();
    let was = '';
    while (at(id) === oi && secs() - t0 < 900) {
      await sleep(70);
      if (await alive()) continue;
      if (!g.train.riding) {
        still();
        // (between two cars nobody rides: down on something first, and only then off the train)
        for (let t = 0; t < 40 && !g.train.riding && !g.state.dead && (!g.player.grounded || t < 8); t++) await sleep(80);
        if (!g.train.riding && !g.state.dead) {
          const off = secs();
          log(`off the train at ${pl().toArray().map(f0)}`);
          await board(id);
          log(`${g.train.riding ? 'aboard again' : 'still off'} after ${f0(secs() - off)} s`);
        }
        continue;
      }
      if (g.story.director.scene && !g.story.director.scene.free) {
        await scenes();
        continue;
      }
      // (the last blow is a button on the screen, wherever she and the lens are: it stood there once for nine minutes with nobody to press it)
      if (g.bossStage?.run) {
        still();
        if (secs() - (P.staged ?? -9) > 0.6) (P.staged = secs()), hands.tap('interact');
        continue;
      }
      const v = g.train.riding;
      const line = document.querySelector('.main.task p')?.textContent ?? '';
      if (line !== was) (was = line), line && log(`her card: ${line}`);
      const p = pl();
      const e = g.gfx.camera.position;
      const look = (c, k = 0.45) => turn(Math.atan2(c.x - e.x, c.z - e.z), Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)), k);
      const along = (k) => push(Math.sin(v.yaw) * k, Math.cos(v.yaw) * k);
      const l = g.train.toLocal(v, p, new THREE.Vector3());
      const car = g.train.vehicles.indexOf(v);
      if (g.state.hp < g.state.maxHp * 0.6) hands.tap('heal');
      if (g.combat.stance !== 'gun') hands.tap('ranged');
      if (/next car|get off this car/i.test(line)) {
        await roofs(car > g.train.vehicles.length / 2 ? 1 : -1, () => g.train.riding !== v || at(id) !== oi, 6);
        still();
        continue;
      }
      if (/tail/i.test(line) && g.mobs.underBlow) hands.tap('jump');
      else if (g.mobs.underBlow || /off the mark/i.test(line)) {
        along(l.z > 0 ? -1 : 1);
        if (g.mobs.underBlow) hands.tap('dodge');
        continue;
      }
      if (/heard the brass/i.test(line)) {
        // away from the plate that rang, to the other end of this car
        const q = g.queen.brass?.plates?.filter((x) => !x.gone).sort((x, y) => x.t - y.t)[0];
        if (q && q.v === v && flat(q.pos, p) < 6) along(q.at.z > l.z ? -1 : 1);
        else still();
      } else if (/keep moving/i.test(line)) along(Math.floor(secs() / 1.4) % 2 ? 0.8 : -0.8);
      else still();
      const m = g.queen.mob;
      let c = null;
      if (/hit the brass/i.test(line)) {
        const q = (g.queen.brass?.plates ?? []).filter((x) => !x.gone && flat(x.pos, p) > 6 && flat(x.pos, p) < 30 && g.physics.lineOfSight(e, x.pos)).sort((x, y) => flat(x.pos, p) - flat(y.pos, p))[0];
        if (q) c = q.pos;
      }
      if (!c && m && !m.dead && !m.burrowed) c = m.center(new THREE.Vector3());
      if (c && look(c) < 0.15) hands.tap('attack');
    }
    return at(id) !== oi;
  };

  const step = async (id, oi, o) => {
    const w = wpOf(id);
    switch (o.type) {
      case 'reach':
        if (g.train.riding && w) return drive(id, oi, w);
        return goto(w, Math.max(2, (o.radius ?? 12) * 0.6), { max: 500, until: () => at(id) !== oi, dy: 9 });
      case 'talk':
        return talk(o.npc);
      case 'kill': {
        const ids = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
        if (id === 'mq13') return queen(id, oi);
        if (ids[0] === 'boss_bess') {
          for (let t = 0; t < 200 && at(id) === oi; t++) {
            if (await alive()) await board(id);
            if (!g.train.riding && !(await board(id))) return false;
            await roofs(1, () => at(id) !== oi || (g.train.vehicles.indexOf(g.train.riding) <= 1 && !foes(9).length), 60);
            const m = foes(14)[0];
            if (m) beat(m, { melee: true });
            await sleep(70);
          }
          return at(id) !== oi;
        }
        if (w) await goto(w, 26, { max: 500, dy: 12, until: () => at(id) !== oi || foes(40).some((m) => ids.includes(m.def.id)) });
        return hunt(id, oi, ids);
      }
      case 'collect': {
        const pk = Q.pickups().find((p) => p.questId === id && p.item === o.item);
        if (pk) {
          if (w) await goto(w, 12, { max: 500, dy: 9 });
          return useProp(`pickup:${id}:${o.item}`);
        }
        await loot();
        if (at(id) !== oi) return true;
        const from = P.drops(o.item);
        if (!from.length) return stall(`${o.item}: nothing drops it, and it is not lying anywhere`), false;
        return hunt(id, oi, from);
      }
      case 'interact': {
        if (w) await goto(w, 12, { max: 500, dy: 9 });
        return useProp(o.id);
      }
      case 'event': {
        const key = o.key ?? '';
        if (key === 'opening:hand') {
          const [c0, op] = [g.story.clock, g.story.opening];
          let hand = 0;
          const ok = await roofs(1, () => {
            if (!hand && g.story.director.scene) hand = g.story.clock;
            return at(id) !== oi;
          }, 150);
          log(`the opening, on the game's own clock: roofs from ${f0(c0)} s to ${f0(hand)} s, over at ${f0(g.story.clock)} s, hauled back ${op.caught ?? 0} times`);
          return ok;
        }
        if (key === 'foreman:caught') return chase(id, oi);
        if (key.startsWith('lariat:')) {
          if (w) await goto(w, 22, { max: 500, dy: 9 });
          return lasso(id, oi, key);
        }
        if (key === 'train:engine') {
          if (!g.train.riding && !(await board(id))) return false;
          return roofs(1, () => at(id) !== oi, 120);
        }
        if (key === 'queen:driven_off') return queen(id, oi);
        if (key === 'scene:cord' || o.event === 'train:captured') {
          for (let t = 0; t < 60 && at(id) === oi; t++) {
            if (!g.train.riding && !(await board(id))) return false;
            await roofs(1, () => at(id) !== oi || g.train.riding === g.train.loco, 60);
            const it = g.rpg.interact.get(key === 'scene:cord' ? 'story:cord' : 'train:throttle');
            if (it && !g.train.driving) push(it.pos.x - pl().x, it.pos.z - pl().z, 0.6);
            await press((x) => x.id === 'story:cord' || x.id === 'train:throttle');
            if (g.train.driving) hands.stick(0, 1);
            await scenes();
            await sleep(500);
          }
          return at(id) !== oi;
        }
        if (key.startsWith('scene:')) {
          const who = { rim: 'amos', dollar: 'amos' }[key.slice(6)];
          const n = who && g.rpg.npcs.get(who);
          if (n) await goto(() => ({ x: n.pos.x, y: n.pos.y, z: n.pos.z }), 2.5, { max: 500, until: () => g.story.director.scene });
          else if (w && flat(w, pl()) > 12) {
            if (g.train.riding) await leaveTrain();
            await goto(w, 2.5, { max: 500, until: () => g.story.director.scene });
          } else await fight(20);
          still();
          let asked = secs();
          const moved = { x: 1e9, z: 1e9, hx: 1e9, hz: 1e9, told: 0 };
          for (let t = 0; t < 700 && at(id) === oi; t++) {
            // (a scene that has played is not one that will not start)
            const from = secs();
            await scenes();
            // (nor is a snake on the way)
            if (secs() - from > 1 || aggro().length) asked = secs();
            // (a walk of a hundred and fifty metres is no stall while either of the two gets on)
            if (n) {
              if (Math.hypot(pl().x - moved.x, pl().z - moved.z) > 1.5 || Math.hypot(n.pos.x - moved.hx, n.pos.z - moved.hz) > 1.5) (asked = secs()), Object.assign(moved, { x: pl().x, z: pl().z, hx: n.pos.x, hz: n.pos.z });
              if (secs() - moved.told > 5) (moved.told = secs()), log(`with ${who}: I at ${pl().x.toFixed(1)},${pl().z.toFixed(1)}, he at ${n.pos.x.toFixed(1)},${n.pos.z.toFixed(1)}, ${flat(n.pos, pl()).toFixed(1)} m apart`);
            }
            // (whoever leads the way has gone on: after them)
            if (n && !g.story.director.scene && flat(n.pos, pl()) > 3.5) {
              await goto(() => ({ x: n.pos.x, y: n.pos.y, z: n.pos.z }), 2.5, { max: 60, until: () => g.story.director.scene });
              if (Math.hypot(pl().x - moved.x, pl().z - moved.z) > 1.5) asked = secs();
            }
            if (!g.story.director.scene && secs() - asked > 15) {
              const m = g.mobs.list.filter((x) => x.aggro && !x.dead).map((x) => `${x.def.id} ${f0(x.wpos.distanceTo(pl()))} m`);
              stall(`${key} will not start (${g.player.mode}, ${g.player.grounded ? 'standing' : 'off the ground'}, panel ${g.rpg.panels.isOpen}, after me: ${m.join(', ') || 'nobody'})`);
              if (aggro().length) await fight(20);
            }
            await sleep(120);
          }
          return at(id) !== oi;
        }
        if (o.event === 'ride:ended') {
          const L = N && g.rides.lift(key);
          if (L) {
            const here = L.def.stops.reduce((b, y, i) => (Math.abs(y - pl().y) < Math.abs(L.def.stops[b] - pl().y) ? i : b), 0);
            const land = { x: L.def.x, y: L.def.stops[here], z: L.def.z + (L.def.sides[here] || 1) * 2.6 };
            if (!(await goto(land, 1.2, { max: 420 }))) return false;
            const meta = { id: key, x: L.def.x, z: L.def.z, sides: L.def.sides };
            return lift({ kind: 'lift', l: meta, from: here, stop: here === 0 ? L.def.stops.length - 1 : here - 1 });
          }
          if (key === 'ore_cart') {
            if (!(await useProp('cart:ore_line', 2))) return false;
            for (let t = 0; t < 900 && at(id) === oi; t++) {
              if (t % 12 === 0) hands.stick(0, 1);
              await sleep(200);
            }
            still();
            return at(id) !== oi;
          }
        }
        if (o.event === 'activity:finished') {
          if (w) await goto(w, 12, { max: 500, dy: 9 });
          return shoot(id, oi, key);
        }
        if (o.event === 'train:boarded') return board(id);
        if (o.event === 'duel:finished') return duel(key);
      }
    }
    stall(`does not know how to do ${o.type} ${o.event ?? ''} ${o.key ?? ''}`);
    return false;
  };

  // where the experience comes from: kills the step asks for, other kills, and all the rest (quests, places, activities)
  const PAID = { asked: [0, 0], others: [0, 0], rest: 0, last: 0 };
  bus.on('xp:gained', (e) => {
    PAID.rest += e.amount;
    PAID.last = e.amount;
    setTimeout(() => (PAID.last = 0), 0);
  });
  bus.on('enemy:killed', (e) => {
    const [q, i] = (P.now ?? '').split('.');
    const o = Q.def(q)?.objectives[+i];
    const wants = o?.type === 'kill' && [o.enemy].flat().includes(e.defId);
    const to = wants ? PAID.asked : PAID.others;
    to[0]++;
    to[1] += PAID.last;
    PAID.rest -= PAID.last;
    PAID.last = 0;
  });
  const MAINS = Array.from({ length: 13 }, (_, i) => `mq${String(i + 1).padStart(2, '0')}`);
  // how he comes off a moving train: what the last second of it was
  const trail = [];
  let up = false;
  const taps = [];
  const tap0 = hands.tap;
  hands.tap = (a) => {
    taps.push([a, secs()]);
    if (taps.length > 40) taps.shift();
    return tap0(a);
  };
  let jump = null;
  let leapt = 0;
  bus.on('player:damaged', (e) => {
    // (which blow it was, too: whoever of that name is in the middle of one)
    const m = g.mobs.list.find((x) => x.def.id === e.source && x.cur);
    taps.push([`HIT ${e.source}${m ? ` (${m.cur.name ?? m.cur.id ?? m.cur.kind}${m.cur.move ? ` ${m.cur.move}` : ''})` : ''} ${f0(e.amount)}`, secs()]);
  });
  setInterval(() => {
    const v = g.train.riding;
    // (asked to: over the side once on this step, to see what the game does about it)
    if (jump && v && P.now === jump && secs() - P.since > 25 && g.player.mode === 'move' && g.player.grounded && !g.story.playing) {
      jump = null;
      leapt = secs();
      log(`over the side at ${P.now}, on purpose`);
      g.player.launch(Math.cos(v.yaw) * 9, 5, -Math.sin(v.yaw) * 9, 0.6);
    } else if (leapt && secs() - leapt > 1.2 && (v || secs() - leapt > 40)) (log(`${v ? 'back aboard' : 'still off the train'} ${f0(secs() - leapt)} s after, health ${f0(g.state.hp)} of ${f0(g.state.maxHp)}`), (leapt = 0));
    if (v) {
      const l = g.train.toLocal(v, pl(), new THREE.Vector3());
      trail.push(`${g.train.vehicles.indexOf(v)}:${l.x.toFixed(1)},${l.y.toFixed(1)},${l.z.toFixed(1)} ${g.player.mode}`);
      if (trail.length > 12) trail.shift();
      up = true;
    } else if (up && g.player.grounded) {
      up = false;
      if (g.train.speed > 3) log(`CAME OFF THE TRAIN: ${trail.slice(-8).join(' | ')} || ${taps.filter((t) => secs() - t[1] < 2.5).map((t) => `${t[0]} ${(t[1] - secs()).toFixed(1)}`).join(', ')}`);
    }
  }, 100);

  P.start = async (o = {}) => {
    const giveUp = o.giveUp ?? 900;
    jump = o.jump || null;
    // the game's own tables, bundled beside the page by serve.sh
    P.data = await import('/.shots/data.js');
    const { SPAWNS, DUNGEON_SPAWNS, LOOT, ENEMIES } = P.data;
    P.spawns = [...SPAWNS, ...DUNGEON_SPAWNS];
    P.item = P.data.getDef;
    P.drops = (item) => {
      const t = new Set(LOOT.filter((x) => [...x.rolls, ...(x.oneOf ?? [])].some((e) => e.id === item)).map((x) => x.id));
      return ENEMIES.filter((e) => t.has(e.loot)).map((e) => e.id);
    };
    log(`the ground: ${await loadNav()} spots`);
    for (const id of [...MAINS, ...(o.also ?? [])]) {
      if (Q.stateOf(id) === 'done') continue;
      if (id === o.also?.[0]) log('finished all thirteen; and now the rest');
      const began = secs();
      while (Q.stateOf(id) !== 'done') {
        await alive();
        await scenes();
        if (g.rpg.panels.isOpen) await converse();
        const def = Q.def(id);
        const s = Q.stateOf(id);
        const key = `${id}.${s === 'active' ? at(id) : s}`;
        if (P.now !== key) {
          P.now = key;
          P.since = secs();
          log(`${key} ${s === 'active' ? def.objectives[at(id)].text : ''}`);
        } else if (secs() - P.since > giveUp) {
          P.done = `stopped at ${key} after ${giveUp} s of trying`;
          log(P.done);
          still();
          return;
        }
        if (s === 'locked') {
          P.done = `stopped: ${id} is locked at level ${g.state.level}`;
          log(P.done);
          return;
        }
        if (id !== 'mq01') await dress();
        if (id !== 'mq01' && !g.state.dead && !aggro().length) await provision();
        // (the step can be done, or the quest ready, by the time the shopping is)
        if (Q.stateOf(id) !== s) continue;
        const oi = at(id);
        if (g.train.riding && !g.story.opening.on && (s !== 'active' || !(['mq08', 'mq13'].includes(id) || key === 'mq12.2'))) await leaveTrain();
        if (s === 'active') await step(id, oi, def.objectives[oi]);
        else if (s === 'available' && g.state.level < def.level) await earn(def.level);
        else if (s === 'available') await talk(def.giver);
        else if (s === 'ready' && def.turnIn !== 'auto') await talk(def.turnIn);
        if (at(id) !== oi || Q.stateOf(id) !== s) P.steps.push({ key, secs: f0(secs() - P.since) });
        // a step it cannot do at all: no use trying it five times a second
        const stuck = P.stalls.find((x) => x.at === key);
        await sleep(stuck ? Math.min(5000, 400 * stuck.times) : 200);
      }
      log(`== ${id} done in ${f0(secs() - began)} s, level ${g.state.level}, ${P.deaths} deaths so far`);
      log(`   $${g.state.save.money}; experience: ${PAID.asked[1]} from ${PAID.asked[0]} kills asked for, ${PAID.others[1]} from ${PAID.others[0]} others, ${PAID.rest} from the rest`);
      Object.assign(PAID, { asked: [0, 0], others: [0, 0], rest: 0 });
    }
    P.done = o.also?.length ? `finished all thirteen, and ${o.also}` : 'finished all thirteen';
    log(P.done);
  };
  P.poll = () => {
    const p = pl();
    // (a boss by the second: wall s, who, health, of, phase, mine, metres off, seen, game s)
    for (const b of (P.boss ?? []).slice(P.bossAt ?? 0)) P.out.push(`    boss ${b.join(' ')}`);
    P.bossAt = P.boss?.length ?? 0;
    return JSON.stringify({ out: P.out.splice(0), done: P.done, now: P.now, pos: [f0(p.x), f0(p.y), f0(p.z)], hp: f0(g.state.hp), t: f0(secs()) });
  };
  P.start(window.__plo).catch((e) => {
    P.done = `the bot broke: ${e.stack}`;
    log(P.done);
  });
  return 'started';
})();
