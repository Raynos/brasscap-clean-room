// A live Lazy K melee with the game's existing media adapter and real inputs.
// Run from the project root against the lane's headless Vite server.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {browserUrlAsync,connect,closeSession} from './cdp.mjs';

const session='train-fight-'+process.pid;
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu';
const p=await connect(await browserUrlAsync(session));
const src=name=>readFileSync('tools/media/'+name+'.js','utf8');
const dir='.shots';
const foes=Number(process.argv[2]||2);
const label=process.argv[3]||'fight';
mkdirSync(dir,{recursive:true});
p.on(m=>{if(m.method==='Runtime.exceptionThrown')console.log(m.params.exceptionDetails.exception?.description?.slice(0,500))});
try {
  await p.send('Emulation.setDeviceMetricsOverride',{width:402,height:874,deviceScaleFactor:3,mobile:true});
  await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:true,virtualNow:true};'+src('init'));
  await p.open('http://127.0.0.1:5315/?media&new&opening=none&touch&tier=phone');
  for(let attempt=0;;attempt++){
    try {
      await p.eval(`new Promise((ok,fail)=>{let n=0; const t=setInterval(()=>{if(window.__bc?.game?.frames>4){clearInterval(t);ok(true)}else if(++n>450){clearInterval(t);fail(document.body.innerText.slice(-500))}},300)})`,150000);
      break;
    } catch(err){if(attempt===2 || !String(err).includes('navigated'))throw err}
  }
  await p.eval(src('runner')+'\n'+src('adapter')+'\n(()=>{'+src('shots')+`
    MEDIA.shots=MEDIA_SHOTS;
    MEDIA.find('hud/fight').setup=async(M,A)=>{
      MS.late(A);
      await MS.spot(M,A,[425,300],[380,300],{secs:.24,boom:4.5,pitch:-.18,clip:true});
      A.g.combat.setStance('melee');
      A.spawn('tin_cutthroat',421.6,299.4,{level:16,aggro:true});
      if(${foes}>1)A.spawn('tin_gunhand',418,302.1,{level:16,aggro:true});
      if(${foes}===4){
        A.spawn('tin_bruiser',420.4,301.7,{level:16,aggro:true});
        A.spawn('tin_cutthroat',419,298.6,{level:16,aggro:true});
      }
      await M.secs(.35);
    };
    MEDIA.start('hud/fight','p',{fast:true});
  })();true`);
  console.log(await p.eval('MEDIA.done.then(()=>[MEDIA.status,MEDIA.error,innerWidth,innerHeight,devicePixelRatio,MEDIA.A.g.gfx.tier.name])',150000));
  if(!await p.eval('MEDIA.status==="done"'))throw Error('Fight setup failed');
  for(let i=0;i<32;i++){
    if(i%9===0)await p.eval('MEDIA.A.tap("attack");true');
    await p.eval('MEDIA.step(4)',60000);
    const frame=await p.eval(`(()=>{
      const g=MEDIA.A.g,fx=g.vfx;
      const boxes=(q)=>Array.from(document.querySelectorAll(q)).filter(e=>e.getClientRects().length&&getComputedStyle(e).opacity!=='0').map(e=>e.getBoundingClientRect());
      const labels=boxes('.plates .plate:not(.barred)');
      const nums=boxes('.nums span');
      const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      return [labels.length,nums.some(n=>labels.some(b=>overlap(n,b))),g.mobs.list.map(m=>m.hp),fx.stars.filter(s=>s.live).map(s=>[s.cross,s.n]),fx.facets.n];
    })()`);
    console.log('simulated',i,JSON.stringify(frame));
    if(frame[3].length||i%4===0)writeFileSync(dir+'/'+label+'-'+i+'.jpg',await p.shot(402,874,.67,88));
  }
} finally {
  p.close();
  await closeSession(session);
}
