// Runs in the game's page: writes down every call the game makes to the sound engine, and where the ear is, so that
// the same minutes can be played again offline (bench.mjs replay), as loud and as fast as they were, on a busy Mac too.
//   record.mjs puts it in before the game starts; window.__rec.take() hands over what is new.
(async () => {
  if (window.__rec) return 'already recording';
  const { audio } = await import('/src/audio/index.ts');
  const t0 = performance.now();
  const ev = [];
  const now = () => Math.round(performance.now() - t0) / 1000;
  const r3 = (p) => (p ? [p.x, p.y, p.z].map((v) => Math.round(v * 100) / 100) : undefined);
  const put = (...a) => ev.push([now(), ...a]);
  const was = { play: audio.play, loop: audio.loop, music: audio.music, setAmbience: audio.setAmbience, setListener: audio.setListener };
  let id = 0;
  let ear = 0;
  let amb = '';
  audio.play = function (name, o = {}) {
    put('play', name, { ...o, pos: r3(o.pos) });
    return was.play.call(audio, name, o);
  };
  audio.loop = function (name, o = {}) {
    const h = was.loop.call(audio, name, o);
    const me = ++id;
    put('loop', me, name, { ...o, pos: r3(o.pos) });
    const last = {};
    for (const k of ['setVol', 'setPitch', 'setPos', 'stop']) {
      const f = h[k].bind(h);
      h[k] = (v) => {
        const s = JSON.stringify(k === 'setPos' ? r3(v) : typeof v === 'number' ? Math.round(v * 100) / 100 : v);
        if (last[k] !== s && (k === 'stop' || now() - (last[k + 't'] ?? -1) > 0.1)) {
          last[k] = s;
          last[k + 't'] = now();
          put(k, me, s === undefined ? undefined : JSON.parse(s));
        }
        return f(v);
      };
    }
    return h;
  };
  audio.music = function (s, push) {
    put('music', s, push);
    return was.music.call(audio, s, push);
  };
  audio.setAmbience = function (a) {
    const s = JSON.stringify(Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 50) / 50 : v])));
    if (s !== amb) put('amb', JSON.parse((amb = s)));
    return was.setAmbience.call(audio, a);
  };
  audio.setListener = function (p, f) {
    if (now() - ear > 0.1) {
      ear = now();
      put('ear', r3(p), r3(f));
    }
    return was.setListener.call(audio, p, f);
  };
  // whatever else a later engine has (voice, tracks, the place): written down by name
  for (const k of Object.keys(audio)) {
    if (k in was || typeof audio[k] !== 'function' || /^(unlock|update|setVolumes|stats|init|dispose)$/.test(k)) continue;
    const f = audio[k];
    let last = '';
    let at = -1;
    audio[k] = function (...a) {
      try {
        // (the train says where it is every frame: ten times a second is enough)
        if (k === 'setTrain' && a[0] && now() - at < 0.1) return f.apply(audio, a);
        at = now();
        const s = JSON.stringify(a, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
        if (s !== last && s.length < 2000) put('call', k, JSON.parse((last = s)));
      } catch { /* something that cannot be written down */ }
      return f.apply(audio, a);
    };
  }
  let step = '';
  setInterval(() => {
    const g = window.__bc?.game;
    if (!g?.player) return;
    // (a scene's own clock, which runs slow when the machine does)
    const d = g.story?.director;
    if (d?.scene) put('clock', d.scene.id, Math.round(d.t * 1000) / 1000);
    const q = Object.entries(g.state.save.quests ?? {}).filter(([k, v]) => k.startsWith('mq') && v.state !== 'done' && v.state !== 'completed').map(([k, v]) => `${k}.${v.objective ?? v.state}`).join(' ');
    const p = g.player.pos;
    const s = `${q}${g.train?.riding ? ' on the train' : ''}${g.horse?.mounted ? ' riding' : ''}${g.mobs?.inCombat ? ' fighting' : ''}${g.story?.director?.scene ? ' scene ' + g.story.director.scene.id : ''}`;
    if (s !== step) put('at', (step = s), [Math.round(p.x), Math.round(p.y), Math.round(p.z)]);
  }, 50);
  window.__rec = { take: () => JSON.stringify(ev.splice(0, 4000)), left: () => ev.length };
  return 'recording';
})();
