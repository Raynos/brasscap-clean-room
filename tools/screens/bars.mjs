// Simulate a marked acolyte under the Deacon's persistent bar. Run on
// Vite with the muted screens browser, without starting a second game.
import { browserUrl, connect } from '../media/cdp.mjs';
const p = await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
try {
  await p.open('http://127.0.0.1:5313/?title&touch&tier=phone');
  await p.eval(`(async()=>{
    for (const file of ['hud','phone','play']) await import('/src/ui/'+file+'.css');
    await import('/src/story/story.css');
    const root = document.createElement('div');
    root.id='ui';
    const label = document.createElement('div');
    label.className = 'region';
    root.innerHTML='<div class="target on"><div class="nm"><em>10</em> Acolyte</div><div class="nm state"></div><div class="bar-hp"><b></b><i></i></div></div><div class="bossbar on"><div class="nm"><em>The Deacon</em></div><div class="hp"><b></b><i></i></div></div>';
    root.append(label);
    document.body.replaceChildren(root);
  })()`);
  for (const [width,height] of [[402,874],[874,402],[375,667],[667,375]]) {
    await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:3,mobile:true});
    const [boss,foe,bottom,voice] = await p.eval(`(()=>{
      const ui=document.querySelector('#ui');
      ui.className='ph '+(innerHeight>innerWidth?'portrait':'landscape');
      const box = s => ui.querySelector(s).getBoundingClientRect();
      const label = ui.querySelector('.region');
      for (const name of ['', 'Stagecoach Draw', '']) {
        label.textContent = name;
        if (!!box('.region').height !== !!name) throw Error('Place label left an empty strip or hid its name');
      }
      return [box('.bossbar .hp').bottom,box('.target .nm').top,box('.target').bottom,parseFloat(getComputedStyle(ui).getPropertyValue('--row-say'))];
    })()`);
    console.log({width,height,boss,foe,bottom,voice});
    if (!(boss>0 && foe-boss>=6 && voice-bottom>=4)) throw Error('Names, health or speech overlap');
  }
  await p.eval(`document.querySelector('#ui').innerHTML =
    '<div class="prompt on"><span class="k">F</span><span class="tx">Mount</span></div>' +
    '<div id="story"><div class="sub"><b>June</b>He’s running! Take the bay! She bites!</div></div>'`);
  for (const [width,height,k] of [[1280,720,.85],[1600,900,1],[2560,1440,1.6]]) {
    await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    const [gap,restored] = await p.eval(`(async()=>{
      const ui=document.querySelector('#ui'), sub=ui.querySelector('.sub');
      ui.className='desktop';
      ui.style.setProperty('--k','${k}');
      const edge=()=>ui.querySelector('.prompt').getBoundingClientRect().bottom;
      const rest=edge();
      sub.classList.add('on');
      const gap=sub.getBoundingClientRect().top-edge();
      sub.classList.remove('on');
      await Promise.all(ui.querySelector('.prompt').getAnimations().map(a=>a.finished));
      return [gap,Math.abs(rest-edge())<1];
    })()`);
    console.log({width,height,gap,restored});
    if (gap < 8 || !restored) throw Error('Mount overlaps June or stays raised after her line');
  }
} finally { p.close(); }
