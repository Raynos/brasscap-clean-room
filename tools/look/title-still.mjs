// The loading pictures: the first frame of the title's own camera (src/game/front.ts titleDrift), with four people in the street.
//   node tools/look/title-still.mjs <out> <d|p> [http://127.0.0.1:5203]
// Eight moments at twice the size: <out>-d-0.jpg to -7.jpg. Take the best to public/loading-d.jpg (1280x800) or
// loading-p.jpg (540x1174). Ada stands, Sato writes, Walt (kessler) coils his lariat, Pim runs; the faceted walkers are hidden.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname;
const { browserUrlAsync, closeSession, connect } = await import(`${root}tools/media/cdp.mjs`);
const src = (n) => readFileSync(`${root}tools/media/${n}.js`, 'utf8');
const cast = `[{"id":"larkin","x":231.0,"z":44.2,"yaw":3.75,"stand":1},
 {"id":"sato","x":229.6,"z":45.0,"yaw":2.75},
 {"id":"kessler","x":225.5,"z":44.4,"yaw":3.45},
 {"id":"pim","x":229.6,"z":54.0,"yaw":-2.35,"run":4.6,"leg":6}]`;
const [, , out, view, url = 'http://127.0.0.1:5203'] = process.argv;
const [w, h, s] = view === 'p' ? [540, 1174, 2] : [1280, 800, 2];
const session = `title-still-${process.pid}`;
const p = await connect(await browserUrlAsync(session));
p.on((m) => { if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description?.slice(0, 300)); });
try {
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile: false });
  await p.initScript(`window.__MEDIA_OPTS={fresh:true,touch:false,virtualNow:true};${src('init')}`);
  await p.open(`${url}/?media&new&opening=none`);
  for (let go = 0; ; go++) {
    try {
      await p.eval(`new Promise((ok,fail)=>{let n=0;const t=setInterval(()=>{if(window.__bc?.game?.frames>4){clearInterval(t);ok(true)}else if(++n>450){clearInterval(t);fail(document.body.innerText.slice(-500))}},300)})`, 150000);
      break;
    } catch (e) {
      if (go > 2 || !String(e).includes('navigated')) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  await p.eval(`${src('runner')}\n${src('adapter')}\n(()=>{${src('shots')}
    MEDIA.shots=MEDIA_SHOTS;
    MEDIA.find('hud/fight').setup=async(M,A)=>{
      A.god();const g=A.g,CAST=${cast};window.G=g;
      const T=A.THREE,F=new T.Vector3(228,257.5,26),L=new T.Vector3(228,251,100);
      await A.put(M,228,24,0);
      MS.late(A);A.hideClutter?.();
      window.ACT=[];g.rpg.npcs.placeAll=()=>{};const TL=[...Object.values(g.rpg),...Object.values(g)].find(v=>v&&Array.isArray(v.folk)&&Array.isArray(v.drifters));
      for(const c of CAST){
        const a=g.rpg.npcs.list.find(n=>n.def.id===c.id);ACT.push(a);
        a.place='still';g.rpg.npcs.homes?.delete(a);a.linger=0;
        const y=g.terrain.heightAt(c.x,c.z);
        a.moveTo(c.x,y,c.z,c.yaw,g);
        if(!a.human)a.build(g);
        const put=()=>{ if(c.run||c.stand)return; const q=c.yaw; a.setRound([{x:c.x,z:c.z,yaw:q,act:'work',label:'at it',dwell:[900,900]},{x:c.x,z:c.z,yaw:q,act:'work',label:'at it',dwell:[900,900]}]); };
        put();
        if(c.stand)a.led=()=>({x:c.x,z:c.z,yaw:c.yaw,speed:0});if(c.run){let t=0;a.led=(dt)=>{t+=dt;const k=(t*c.run)%c.leg;return{x:c.x+Math.sin(c.yaw)*k,z:c.z+Math.cos(c.yaw)*k,yaw:c.yaw,speed:c.run}}}
      }
      A._every.push(()=>{g.cam.cine={from:F,at:L,fov:55,cut:true};
        g.player.human&&(g.player.human.root.visible=false);
        A.THREE&&g.rpg.npcs.list.forEach(n=>{if(!ACT.includes(n)&&n.human&&n.pos.z<75)n.human.root.visible=false});
        TL?.folk.forEach(f=>{if(f.human&&f.pos.z<100)f.human.root.visible=false});TL?.drifters.forEach(f=>{if(f.root&&f.pos.z<100)f.root.visible=false});ACT.forEach(a=>{a.barkLeft=0;if(a.human&&'pin' in a.human)a.human.pin='near'})});
      A.trailer.hud(false);
      await M.secs(.3);
    };
    MEDIA.start('hud/fight','${view}',{fast:true});
  })();true`);
  console.log(view, await p.eval('MEDIA.done.then(()=>[MEDIA.status,MEDIA.error])', 150000));
  const step = async (n) => { for (let i = 0; i < n; i += 6) await p.eval('MEDIA.step(6)', 60000); };
  await new Promise((r) => setTimeout(r, 6000));
  await step(120); await new Promise((r) => setTimeout(r, 5000)); await step(60);
  for (let k = 0; k < 8; k++) {
    await step(k ? 18 : 60);
    console.log(k, JSON.stringify(await p.eval(`(()=>{const c=G.gfx.camera;return {cam:c.position.toArray().map(v=>+v.toFixed(1)),fov:c.fov,who:ACT.map(a=>[a.def.id,a.doing,+a.pos.x.toFixed(1),+a.pos.y.toFixed(1),+a.pos.z.toFixed(1),a.human?.level??'none',a.anim?.work?.job??null])}})()`)));
    writeFileSync(`${out}-${view}-${k}.jpg`, await p.shot(w, h, 1, 100));
  }
} finally {
  p.close();
  await closeSession(session);
}
