// A real fight, or a real duel, on the simulated phone frame, stepped by the media kit's fixed clock: a film and a sheet of it.
//   node tools/look/foe-fight.mjs lamp tin_cutthroat,tin_gunhand out     the foes in the lamplit gallery of the mine
//   node tools/look/foe-fight.mjs sun tin_bruiser out                    the same on Main Street
//   node tools/look/foe-fight.mjs duel elite_dandy_jim out               the duel on Main Street, won: every frame about the hit
// The foes are struck with real blows; whoever still stands at a third of the film is felled. The dead lie six seconds and sink for three.
// LENS=1 puts the first foe between the lens and the drifter instead, to see that body thin out.
// Writes <out>.mp4 and <out>.jpg. Needs the dev server up (BASE_URL, default http://127.0.0.1:5303/). SECS: how long (default 15).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const [place, who, out] = process.argv.slice(2);
const root = new URL('../../', import.meta.url).pathname;
const src = (n) => readFileSync(`${root}tools/media/${n}.js`, 'utf8');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5303/';
const dir = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'foe-fight-'));
mkdirSync(dir, { recursive: true });
const session = `people-fight-${process.pid}`;
const p = await connect(await browserUrlAsync(session));
p.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description?.slice(0, 400));
});
const STEP = 4; // sixtieths of a second between two pictures
const n = Math.round((Number(process.env.SECS ?? 15) * 60) / STEP);
try {
  await p.send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 3, mobile: true });
  await p.initScript(`window.__MEDIA_OPTS={fresh:true,touch:true,virtualNow:true};${src('init')}`);
  await p.open(`${base}?media&new&opening=none&touch&tier=phone`);
  // (the dev server may load the page a second time on its first visit)
  for (let go = 0; ; go++) {
    try {
      await p.eval(`new Promise((ok,fail)=>{let n=0;const t=setInterval(()=>{if(window.__bc?.game?.frames>4){clearInterval(t);ok(true)}else if(++n>450){clearInterval(t);fail(document.body.innerText.slice(-500))}},300)})`, 150000);
      break;
    } catch (e) {
      if (go > 2 || !String(e).includes("navigated")) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  await p.eval(`${src('runner')}\n${src('adapter')}\n(()=>{${src('shots')}
    MEDIA.shots=MEDIA_SHOTS;
    const who=${JSON.stringify(who.split(','))}, place=${JSON.stringify(place)};
    MEDIA.find('hud/fight').setup=async(M,A)=>{
      MS.late(A);A.god();
      const g=A.g;
      window.FOES=[];
      if(place==='duel'){
        await MS.spot(M,A,[228,76],[228,59],{secs:.6});
        A.cameraFree();
        const st=g.duels.stands.find(s=>s.def.enemy===who[0]);
        window.STAND=st;window.FIRST=st.body;
        g.duels.start(st.def.id);
        return;
      }
      const [x,z,y,yaw]=place==='lamp'?[166.7,76.6,121.5,250*Math.PI/180]:[230.5,97,undefined,Math.PI];
      await A.put(M,x,z,yaw,y);
      window.HOLD={yaw:yaw+${process.env.LENS ? 0 : 0.55},pitch:-.2,boom:${process.env.LENS ? 4 : 5.2},clip:true};
      M.cam(HOLD);
      g.combat.setStance('melee');
      who.forEach((k,i)=>{
        const a=yaw+(i-(who.length-1)/2)*.42;
        const m=A.spawn(k,x+Math.sin(a)*(2.6+.5*i),z+Math.cos(a)*(2.6+.5*i),{level:14,aggro:true,...(y===undefined?{}:{y})});
        FOES.push(m);
      });
      await M.secs(.3);
    };
    MEDIA.start('hud/fight','p',{fast:true});
  })();true`);
  console.log('simulated phone', await p.eval('MEDIA.done.then(()=>[MEDIA.status,MEDIA.error,innerWidth,innerHeight,devicePixelRatio,MEDIA.A.g.gfx.tier.name])', 150000));
  if (!(await p.eval('MEDIA.status==="done"'))) throw Error('the fight could not be set up');
  // (a card about the place may come up first: it is let go by)
  for (let i = 0; i < 60; i++) {
    const up = await p.eval(`(()=>{const c=[...document.querySelectorAll('small')].find(e=>e.textContent==='Skip'&&e.getClientRects().length&&getComputedStyle(e.closest('button,div')??e).opacity!=='0');if(c)(c.closest('button,.xcard')??c).click();return !!c})()`);
    if (!up && i > 4) break;
    await p.eval('MEDIA.step(6)', 60000);
  }
  if (process.env.LENS) await p.eval(`(()=>{const g=MEDIA.A.g,m=FOES[0],c=g.gfx.camera.position,q=g.player.pos;m.def={...m.def,speed:0};m.wpos.set(c.x*.45+q.x*.55,q.y,c.z*.45+q.z*.55);m.pos.copy(m.wpos);return true})()`);
  const seen = [];
  for (let i = 0, k = 0; k < n; i++) {
    const t = (i * STEP) / 60;
    if (place === 'duel') {
      await p.eval(`(()=>{const d=MEDIA.A.g.duels,r=d.run;if(r&&r.phase==='draw'&&r.t>.2)d.tapped=true;return true})()`);
    } else {
      if (i % 9 === 0 && i < n / 3 && !process.env.LENS) await p.eval('MEDIA.A.tap("attack");true');
      // (one more blow of the ordinary kind)
      if (i > n / 3 && !process.env.LENS) await p.eval(`(()=>{const g=MEDIA.A.g,m=FOES.find(m=>m&&!m.dead);if(m&&${i}%9===4){const d=m.wpos.clone().sub(g.player.pos).setY(0).normalize();const at=m.wpos.clone();at.y+=1.2;g.mobs.damage(m,m.maxHp*2,{dir:d,point:at,kind:'melee',stagger:1})}return true})()`);
    }
    // (the lens looks past the drifter at whoever is struck, and stays on them for three seconds once they are down)
    if (place !== 'duel' && !process.env.LENS) await p.eval(`(()=>{
      const g=MEDIA.A.g,q=g.player.pos;
      FOES.forEach(m=>{if(m.dead)m.downAt??=${i}});
      const m=FOES.find(m=>m.dead&&${i}-m.downAt<${(3 * 60) / STEP})??FOES.find(m=>!m.dead)??FOES[FOES.length-1];
      const to=Math.atan2(m.wpos.x-q.x,m.wpos.z-q.z)+.5,d=Math.atan2(Math.sin(to-HOLD.yaw),Math.cos(to-HOLD.yaw));
      HOLD.yaw+=d*.16;
      if(m.dead&&window.OVER!==m){
        // (from the drifter's side of the body, a little to the right of them, 3.4 m off)
        window.OVER=m;const a=Math.atan2(q.x-m.wpos.x,q.z-m.wpos.z)+.6,from=m.wpos.clone();
        from.x+=Math.sin(a)*3.4;from.y+=1.75;from.z+=Math.cos(a)*3.4;
        window.AT=m.wpos.clone();
        g.cam.director.ask('fight-film',{rank:'scene',from,subject:AT,fov:58,fovTall:58,blend:0,fixed:true});
      }else if(!m.dead&&window.OVER){window.OVER=null;g.cam.director.drop('fight-film');}
      if(m.dead){AT.copy(m.wpos);AT.y+=.55;}
      return true})()`);
    await p.eval(`MEDIA.step(${STEP})`, 60000);
    const row = await p.eval(`(()=>{const g=MEDIA.A.g,d=g.duels,m=${place === 'duel' ? '[STAND.mob]' : 'FOES'};return [d.run?d.run.phase:'',d.run?+d.run.t.toFixed(2):0,m.map(m=>m?[m.body.constructor.name,(m.body.human??m.body.man?.human)?.constructor.name,(m.body.human??m.body.man?.human)?.level??'v2',m.dead?'dead':Math.round(m.hp),+(m.body.materials[0].uniforms.uOpacity?.value??1).toFixed(2),+(m.body.materials[0].uniforms.uFlash?.value??0).toFixed(2)].join(' '):'-'),window.FIRST&&STAND.mob?STAND.mob.body===FIRST:null]})()`);
    // of a duel only what comes from a second before the draw on is kept
    if (place === 'duel' && !seen.length && row[0] !== 'draw') {
      if (i > 900) throw Error('the duel never came to the draw');
      continue;
    }
    seen.push(row);
    writeFileSync(join(dir, `${String(k++).padStart(4, '0')}.jpg`), await p.shot(402, 874, 1, 88));
  }
  let last = '';
  seen.forEach((r, i) => {
    const s = JSON.stringify([r[0], r[2], r[3]]);
    if (s !== last) console.log(((i * STEP) / 60).toFixed(2), s);
    last = s;
  });
  const every = Math.max(1, Math.floor(n / 12));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(60 / STEP), '-i', join(dir, '%04d.jpg'), '-vf', 'scale=402:-2,format=yuv420p', '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', `${out}.mp4`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(dir, '%04d.jpg'), '-vf', `select=not(mod(n\\,${every})),scale=300:-2,tile=6x2`, '-frames:v', '1', '-q:v', '4', `${out}.jpg`]);
  console.log(`${out}.mp4 ${out}.jpg`);
} finally {
  p.close();
  await closeSession(session);
}
