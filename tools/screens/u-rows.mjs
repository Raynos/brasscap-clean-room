// One muted screens browser, Vite on 5313. Real title, load and first hint.
// The town, quest, inventory, train and opponents are staged for comparison.
// Groups can be repeated with e.g. node tools/screens/u-rows.mjs phone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const out = '.shots/rows';
mkdirSync(out,{recursive:true});
const base = 'http://127.0.0.1:5313/';
const page = await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
const read = code => page.eval(code,60000);
const act = code => read('(()=>{'+code+';return true})()');
const want = name => process.argv.length === 2 || process.argv.slice(2).includes(name);
async function check(name, run) {
  try { await run(); }
  catch (e) {
    console.error(name, e);
    process.exitCode = 1;
    await shot('error-'+name,0).catch(()=>{});
  }
}
let width, height, dpr;
async function viewport(w,h,d) {
  width=w; height=h; dpr=d;
  await page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:d,mobile:d>1});
  await page.send('Emulation.setTouchEmulationEnabled',{enabled:d>1,maxTouchPoints:d>1?5:1});
}
async function until(condition, ms=90000) {
  const end = Date.now()+ms;
  for (;;) {
    if (await read('!!('+condition+')')) return;
    if (Date.now() >= end) throw Error('Never saw '+condition+': '+await read('document.body.innerText.slice(0,400)'));
    await sleep(120);
  }
}
async function tap(selector) {
  const hit = await read(`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)});
    if(!el) return;
    const b=el.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2;
    return el.contains(document.elementFromPoint(x,y)) ? {x,y,id:1} : null;
  })()`);
  if (!hit) throw Error('Covered or missing target '+selector);
  await page.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[hit]});
  await page.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function shot(name, pause=400) {
  if (pause) await sleep(pause);
  writeFileSync(out+'/'+name+'.jpg',await page.shot(width,height,dpr===3?2/3:1,91));
  console.log(name,await read(`(()=>{
    const on = el => el.checkVisibility({opacityProperty:true,visibilityProperty:true});
    const texts = [...document.querySelectorAll('.region,.tracker p,.coach.on,.prompt.on .tx,#story .hint.on,.gun-guide,.boarding .msg,.target.on .nm')];
    const targets = [...document.querySelectorAll('.actions .btn,.prompt.on .k')].filter(on);
    return {layout:document.getElementById('ui').className,
      text:texts.filter(on).map(e=>e.textContent.trim()).filter(Boolean),
      buttons:targets.map(b=>b.getAttribute('aria-label')||b.className)};
  })()`));
}
async function opening() {
  await viewport(402,874,3);
  await page.open(base+'?title&touch&tier=phone');
  await until('document.querySelector(".ts-still img")?.naturalWidth');
  await shot('u1-title');
  await act('document.querySelector("[data-front=new]").click()');
  if (await read('!!document.querySelector(".ts-confirm")')) {
    await sleep(550);
    await act('document.querySelector("[data-front=new]").click()');
  }
  await until('[...document.querySelectorAll("[data-drifter] img")].filter(e=>e.naturalWidth).length===3');
  await shot('u1-choice');
  await act('document.querySelector("[data-drifter]").click()');
  await until('[...document.querySelectorAll(".boarding .bar")].some(e=>+e.getAttribute("aria-valuenow")>=10)');
  await shot('u2',0);
  await until('window.__bc?.game.frames>2 && document.querySelector("#story .hint.on")');
  await shot('u11',350);
  await check('first-stroke',async()=>{
    const thumb = (type,y) => page.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:80,y,id:1}]:[]});
    await thumb('touchStart',714);
    try {
      await thumb('touchMove',644);
      await until('__bc.game.story.opening.walked && !document.querySelector("#story .hint.on[data-action=move]")',2200);
    } finally { await thumb('touchEnd'); }
    await shot('u11-later');
  });
  await tunnel();
}
async function tunnel() {
  // A forward stroke can put the player on a flatcar, where the roll
  // would be unnecessary. Stage a roof just short of the real portal.
  await act(`
    const {game:g,THREE}=__bc, op=g.story.opening, tr=g.train, v=tr.vehicles[7];
    const top=v.model.decks[0];
    tr.jump(op.mouth+v.off-65);
    op.put(v,new THREE.Vector3(0,top.y+.06,top.maxZ-1.1));
    g.player.yaw=v.yaw;g.cam.director.cutTo(v.yaw,-.12);
    window.tunnelTest=()=>({t:g.time,roll:op.sinceRoll,through:op.through,
      y:tr.toLocal(v,g.player.pos,new THREE.Vector3()).y,
      car:tr.vehicles.indexOf(tr.riding),hint:document.querySelector('#story .hint.on')?.innerText});
  `);
  await until('__bc.game.story.opening.warned',20000);
  console.log('shout',await read('tunnelTest()'));
  await until('document.querySelector("#story .hint.on[data-action=dodge] small svg") && __bc.game.story.opening.rollCue',7500);
  await shot('u11-roll',90);
  await tap('.b-dodge[data-does=dodge]');
  await until('__bc.game.story.opening.sinceRoll < 1',1400);
  await until('__bc.game.story.opening.through',6000);
  console.log('through',await read('tunnelTest()'));
  await shot('u11-through',250);
}
async function stage(phone) {
  await viewport(...(phone?[402,874,3]:[1440,900,1]));
  await page.open(base+'?new&opening=none&lvl=12&gear&peace&poi=brasscap'+(phone?'&touch&tier=phone':''));
  await until('window.__bc?.game.frames>15');
  await act(`
    window.g=__bc.game;window.h=g.hud;window.r=g.rpg;window.p=r.panels;window.s=g.state;
    window.q=sel=>h.root.querySelector(sel);
    s.save.quests.mq01={state:'done',objective:6,count:0};
    s.save.quests.mq02={state:'active',objective:1,count:0};
    r.quests.bump();
    window.move=(x,y,z,yaw=0)=>{g.player.teleport(x,y,z,yaw);g.cam.director.cutTo(yaw)};
    window.foe=()=>{
      const a=g.player.pos;
      window.m=g.mobs.spawn('tin_cutthroat',a.x+1,a.y,a.z+6,3.14,{camp:'proof',level:9,rare:false});
      m.alerted=true;m.setAggro(true);m.cut(1,25);m.sunder(.5,.4,25);g.mobs.focus=m;g.mobs.focusT=20;
      s.addBuff('power',.12,30,'proof');s.addBuff('armor',25,30,'proof2')
    };
    for(const id of ['coat_serape','hat_vaquero','rev_navy','boots_jinglebob','silver_ore','beans','pocket_watch'])s.giveItem(id);
    h.reset()
  `);
}
async function phone() {
  await stage(true);
  await until('q(".region").textContent && g.time>5');
  await shot('u3-rest');
  await act('move(228,g.terrain.heightAt(228,55)+.1,55,0)');
  await shot('u6-town',1200);
  await act('p.open("map")');
  await check('paper',()=>until('p.map.survey.prints && p.map.survey.page',15000));
  await shot('u7',850);
  await act('p.close();p.open("character")');
  await check('rider',()=>until('h.portrait?.sized && h.portrait.canvas===p.riderCanvas',15000));
  await shot('u8-rider',900);
  await act('p.close();p.open("bags")');
  await shot('u8-bag');
  await act('p.close();p.open("chat")');
  await shot('u10-chat');
  await act('p.close();p.openShop("shop_gunsmith","fitch")');
  await sleep(500);
  await check('stock',async()=>{
    await tap('[data-act=stock][data-arg=rev_navy]');
    await until('p.shop.sel==="rev_navy" && q(".shop .receipt")',4000);
  });
  await shot('u10-shop');
  await act(`p.close();const a=r.npcs.get('fitch').pos;move(a.x+1.7,a.y,a.z,-Math.PI/2)`);
  await sleep(900);
  await act('s.save.hp=Math.round(s.maxHp*.55)');
  await shot('u3-hurt');
  await act('s.save.hp=s.maxHp');
  await act('r.talkTo(r.npcs.get("fitch"));p.tickTalk(10)');
  await shot('u10-talk',1100);
  await act('p.close();move(228,g.terrain.heightAt(228,98)+.2,98,Math.PI);g.combat.setStance("gun")');
  await check('bearing',()=>until('q(".gun-guide:not([hidden])")',9000));
  await shot('u9',1200);
  await act('g.combat.setStance("melee");move(228,g.terrain.heightAt(228,97)+.2,97)');
  await sleep(850);
  await act('foe()');
  await check('combat',()=>until('g.mobs.inCombat>0',5000));
  await shot('u3-fight',750);
  await viewport(874,402,3);
  await shot('u4',900);
  await act('g.mobs.despawn(m);h.reset()');
  await viewport(402,874,3);
  await act('move(186,120.4,101,0)');
  await check('mine',()=>until('q(".region").textContent==="The Hollow"',14000));
  await shot('u6-mine');
  await act('move(186,60.4,101,0)');
  await shot('u6-lower',3400);
  await act(`g.train.hold('proof',0);g.train.speed=0;
    g.train.jump(g.train.path.nearestXZ(354,475).s);
    move(323,21.95,472.4,1.2)`);
  await check('underhalt',()=>until('q(".region").textContent==="Underhalt"',12000));
  await shot('u6-underhalt');
  await act('g.train.hold("proof",null)');
  if (want('lift')) await check('lift',descent);
}
async function descent() {
  // The lever moves the real cage. Step in and out at the two landings.
  await act(`
    window.drop=g.rides.lift('long_drop');
    drop.park(1);
    s.save.quests.mq06={state:'active',objective:1,count:0};
    s.setFlag('lift_long_drop',1);
    r.quests.bump();
    move(drop.def.x,drop.def.stops[1]+.18,drop.def.z-2.6)
  `);
  await until('q(".region").textContent==="Brasscap" && !q(".region").hidden && g.player.grounded',25000);
  await act(`move(drop.def.x,drop.def.stops[1]+.18,drop.def.z)`);
  await until('drop.riding',8000);
  await act(`
    window.changes=[];window.samples=[];
    __bc.bus.on('player:respawned',()=>samples.push({correction:g.time}));
    const l=r.regionLabel, original=l.sample;
    l.sample=function(next,dt,now){
      const name=original.call(l,next,dt,now);
      if(drop.y<30) samples.push({t:g.time,dt,now,next,name,age:l.age,aboard:drop.aboard(),riding:drop.riding,z:g.player.pos.z});
      return name;
    };
    const label=q(".region");
    const sample=()=>changes.push({name:label.textContent,hidden:label.hidden,y:g.player.pos.y,t:g.time});
    sample();
    window.eye=new MutationObserver(sample);
    eye.observe(label,{attributes:true,childList:true,subtree:true,characterData:true});
    drop.lever(-1);
  `);
  await until('drop.y<135 && !q(".region").hidden',80000);
  await shot('lift-mid',0);
  await until('drop.at===0 && drop.riding',60000);
  await sleep(500);
  await act('q(".bugle-turn")?.click();window.arrived=g.time;g.cam.director.cutTo(0,-.18)');
  await until('g.time-arrived>.1',6000);
  await shot('lift-foot',80);
  // A footing correction can put the rider out before a thumb moves.
  // Walk only if still inside. Time the first grounded sample outside.
  if (await read('drop.aboard()')) {
    await act('window.walkAt=g.time;__bc.input.inject.move(0,1)');
    try {
      await until('g.player.pos.z>drop.def.z+2 || g.time-walkAt>2',5000);
    } finally { await act('__bc.input.inject.move(0,0)'); }
  }
  await act('window.out=g.player.pos.z');
  await until('q(".region").textContent==="The Sorrow"',14000).catch(async e=>{
    console.log('Landing',await read('({changes,samples,foot:g.player.pos,riding:drop.riding,scene:g.story.director.scene?.id})'));
    throw e;
  });
  const log = await read('eye.disconnect();({changes,samples,out})');
  log.offAt = log.samples.find(s => s.next==='sorrow' && !s.aboard && !s.riding)?.t;
  writeFileSync(out+'/lift.json',JSON.stringify(log,null,2)+'\n');
  console.log('Long Drop',log.changes,'out at',log.offAt,log.out);
  await shot('lift-landed',150);
  if (!log.offAt || log.changes.at(-1).name!=='The Sorrow' ||
      log.changes.slice(0,-1).some(c=>c.name!=='Brasscap') || log.changes.at(-1).t-log.offAt < 1.98)
    throw Error('Premature change on the Long Drop');
  await act('g.train.jump(g.train.haltS+24)');
  await shot('u6-train',700);
}
async function desktop() {
  await stage(false);
  await until('h.root.classList.contains("bar-idle")',25000);
  await shot('u5-idle');
  await page.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:322,y:308});
  await until('!h.root.classList.contains("bar-idle")');
  await shot('u5-keys');
  await act('foe()');
  await until('q(".rider-fx").innerText.includes("+12%") && q(".foe-fx").innerText.includes("Bleeding")',10000);
  await shot('u5-fight');
}
try {
  for (const [name,run] of Object.entries({opening,phone,desktop})) {
    if (want(name)) await check(name,run);
  }
  if (process.argv.slice(2).includes('tunnel')) await check('tunnel',async()=>{
    await viewport(402,874,3);
    await page.open(base+'?new&opening=roof&tier=phone&touch&peace');
    await until('window.__bc?.game.story?.opening.on && __bc.game.time>3');
    await tunnel();
  });
  if (want('lift') && !want('phone')) { await stage(true); await check('lift',descent); }
} finally { page.close(); }
