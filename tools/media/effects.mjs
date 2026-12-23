// Run with the lane's Vite server on 5315. No sound and no visible window.
// Usage: nice -n 15 node tools/media/effects.mjs 1 0 6 12 18
import { mkdirSync,writeFileSync } from 'node:fs';
import { browserUrlAsync,connect,closeSession } from './cdp.mjs';

const [step='1',...groups]=process.argv.slice(2);
const dest='docs/v3/build/choices/effects';
mkdirSync(dest,{recursive:true});
const session='train-fx-'+process.pid;
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu';
const p=await connect(await browserUrlAsync(session));
p.on(m=>{if(m.method==='Runtime.exceptionThrown')console.error(m.params.exceptionDetails.exception?.description)});
try {
  for(const phone of [true,false]){
    const label=phone?'simulated':'desktop';
    await p.send('Emulation.setDeviceMetricsOverride',{width:phone?402:1440,height:phone?874:900,deviceScaleFactor:phone?3:1,mobile:phone});
    await p.open('http://127.0.0.1:5315/tools/media/effects.html?tier='+(phone?'phone':'desktop'));
    if(phone && !await p.eval('innerWidth===402 && innerHeight===874 && devicePixelRatio===3')) throw Error('Bad simulated viewport');
    for(const group of groups){
      for(let light=0;light<3;light++){
        const data=await p.eval('strip('+Number(group)+','+light+')');
        const file=dest+'/'+step+'-'+label+'-'+['day','shade','mine'][light]+'-'+group+'.jpg';
        writeFileSync(file,Buffer.from(data,'base64'));
        console.log(file,Math.round(data.length*.75));
      }
    }
    if(phone)console.log('simulated phone',JSON.stringify(await p.eval('measure()')));
  }
}finally{
  p.close();
  await closeSession(session);
}
