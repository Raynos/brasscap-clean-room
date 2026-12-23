// The combat actors in isolation. Same fixed clock, bodies, weapons and terrain
// for both takes. Capture only the body signal, without HUD, marks or damage.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const warning=[0,.08,.15,.38,.7,.9,.97,1];
const hit=[0,.05,.09,.14,.2,.26,.32,.42];
const walk=[0,.8,2.3,3.8,4.2,4.5,4.8,5.1];
const fall=[0,.14,.31,.46,.63,.78,1,1.4];
const pause=[0,.15,.32,.54,.8,1.1,1.35,1.6];
const take=(who,action,times=warning)=>[who,action,times];
const boss=(who,action,time=1)=>take(who,action,time===1?warning:[0,.08,.15,.4,.65*time,time-.14,time-.04,time]);
const deacon='boss_deacon',bess='boss_bess',hobb='boss_ma_hobb',crowe='boss_crowe';
const gun='tin_gunhand',rifle='tin_rifleman',rust='rustler_gun';
const hero=(action,times)=>take('drifter',action,times);
const pet=['drifter','amos','larkin'].map(id=>take(id,'pet',[0,.31,.65,1.18,1.82,2.63,2.99,3.3]));
const street=['townswoman_a','townsman_b','miner'].map(id=>take(id,'shots',[0,.15,.27,.54,.73,.98,1.33,1.79]));
const duel=['elite_dandy_jim','amos','drifter'].map(id=>take(id,'duel',[0,.2,.48,1.2,2.39,2.62,3.06,3.76]));
const leads=['drifter','amos','larkin'];
const roof=leads.map(id=>take(id,'roof',[0,.65,.9,.95,1,1.067,1.167,1.35]));
const rungs=['drifter',...leads].map((id,i)=>take(id,i?'climb':'before climb',[0,2,4,6,9,12,15,23].map(f=>f/60)));
const recovery=leads.map(id=>take(id,'recovery',[0,.105,.22,.32,.42,.54,.67,.8]));
const deed=leads.map(id=>take(id,'deed',[0,.34,.64,.89,1.1,1.33,1.61,1.84]));
const volley=[0,.18,.33,.40,.48,.64,.89,1.11];
const siege=[take(gun,'trough',volley),take(rifle,'rail',volley),take('kessler','window',volley)];
const shots={
  releaseFist:[take(bess,'steam',[0,.15,.39,.74,1.18,1.4,1.5,1.68])],
  deed,profileDeed:deed,siege,profileSiege:siege,
  peer:[take(gun,'peek trough',volley),take(rifle,'peek rail',volley)],
  breakaway:[take('tin_rider','foreman_look',[0,.18,.32,.45,.55,.7,.92,1.1]),
    take('tin_rider','foreman_shot',[0,.34,.69,1.1,1.4,1.47,1.6,1.89]),
    take(gun,'break',[0,.21,.39,.6,.86,1.09,1.36,1.7])],
  roof,profileRoof:roof,recovery,profileRecovery:recovery,rungs,profileRungs:rungs,
  pass:['old','brisk','heavy','regular','tired'].map((walk,i)=>take(
    ['townsman_a','townswoman_a','townsman_b','townswoman_b','miner'][i],walk,[0,.12,.24,.36,.48,.6,.72,.84])),
  saddle:['front','left','right'].map(side=>take('tin_rider',side,[0,.1,.15,.25,.39,.56,.75,1.25])),
  duel,profileDuel:duel,
  shutters:['shop','street'].map(view=>take('fitch',view,[.24,2.15,4.2,4.65,4.93,5.65,21.14,22.6])),
  pet,profilePet:pet,
  hatReturn:['slip','put on','back'].map((label,i)=>hero('cord '+label,i?[.87,2.12,2.31,2.47,2.63,2.78,2.95,3.31]:[0,.16,.31,.41,.49,.57,.68,.89])),
  release:[[bess,1.4],[crowe,1.2],[deacon,2.65]].map(([id,t])=>take(id,id===deacon?'bell':'steam',[0,.15,t*.43,t*.68,t-.08,t,t+.09,t+.24])),
  profile:[boss(deacon,'bell',1.55),boss(bess,'steam'),boss(crowe,'charge'),boss(hobb,'kegs',1.8)],
  bess:[boss(bess,'slam',1.2),boss(bess,'heavy'),boss(bess,'coals')],
  crowe:[boss(crowe,'charge'),boss(crowe,'slam',1.1),boss(crowe,'shot')],
  deacon:[boss(deacon,'shot'),boss(deacon,'fan'),boss(deacon,'bell',1.55)],
  hobb:[boss(hobb,'throw',.9),boss(hobb,'kegs',1.8),boss(hobb,'slash')],
  vents:[boss(bess,'steam'),boss(crowe,'steam'),boss(crowe,'rocks',1.4)],
  blades:[boss(bess,'slash'),boss(crowe,'heavy',1.2),boss(crowe,'slash')],
  stance:[deacon,bess,hobb,crowe].map(id=>take(id,'walk',walk)),
  flinches:[take(rust,'arm',hit),take(rifle,'leg',hit),take(gun,'head',hit)],
  hats:[gun,rust,rifle].map(id=>take(id,'hat',[0,.11,.22,.36,.5,.68,.84,1.26])),
  impacts:['head','arm','chest','leg'].map(zone=>take(gun,zone,hit)),
  ledge:[gun,rifle,rust].map(id=>take(id,'edge',[0,.25,.39,.53,.65,.76,.9,1.32])),
  ground:[take(gun,'slope',fall),take(rifle,'step',fall),take(rust,'edge',fall)],
  gang:[take(rifle,'cover',pause),take(gun,'reload',[0,.07,.13,.21,.29,.35,.42,.52]),take(rust,'retreat',pause)],
  profileGang:[take(rifle,'cover',pause),take(gun,'reload',[0,.07,.13,.21,.29,.35,.42,.52]),take(rust,'shout',[0,.07,.13,.21,.29,.41,.52,.69])],
  rally:[take(gun,'shout',[0,.07,.13,.21,.29,.41,.52,.69]),take(rifle,'panic',pause),take(rust,'stagger',fall)],
  town:street,profileTown:street,
  profileLoad:['drifter','amos','larkin'].map(id=>take(id,'moving reload',[0,.17,.32,.55,.664,.89,1.25,1.6])),
  draw:[hero('draw',[0,.07,.14,.22,.3,.41,.53,.68]),hero('holster',[0,.09,.19,.27,.4,.5,.62,.73]),hero('moving reload',[0,.17,.32,.55,.664,.89,1.25,1.6])],
  drifter:['left','right','back'].map(side=>hero(side,hit)),
  dodge:[hero('roll',[0,.09,.17,.25,.32,.42,.52,.65]),hero('landing',[0,.11,.22,.31,.39,.47,.58,.72]),hero('sabre',[0,.08,.18,.24,.275,.34,.39,.51])],
  last:[hero('rise',[0,.14,.27,.38,.51,.63,.74,.86]),hero('last',fall),hero('fall',fall)],
};

function studio(A,M,build,lit,HumanAnim,models,HumanBody,enemies,BodyDraw,buildWeapon,fairAttack,reactionOf,Mob) {
  const T=A.THREE,g=A.g,p=g.player;
  const tick=g.cam.update.bind(g.cam);
  let dog,alarm,draw,passing,rider,roofTick,horse,cover,foreman;
  let body,h,anim,clock,action,ground,gun,who,corpse,profile,baseline,release,ledge;
  g.cam.update=(dt,pl)=>{
    tick(dt,pl);
    if(g.combat.held)g.combat.held.mesh.visible=false;
    p.human.root.visible=false;
  };
  const flat=p.pos.clone();
  const marks={bell:'bell',kegs:'blast',rocks:'rockfall',steam:'steam'};
  // Render the same instant from both sides of the actual window. Advance
  // the shop clock alone between exposures, including the twenty-second wait.
  window.windowStudy=async()=>{
    const town=g.rpg.town, hinges=g.world.dresser.hinges;
    A.place(226,87,0,250.4);
    await M.step(24);
    const crew=town.workers, update=crew.update.bind(crew);
    const actor=[...crew.staff.values()].find(row=>row.root.name==='guns-bench');
    const stand=hinges.stand('guns-shutters');
    if(!actor||!stand)throw Error('Fitch or his window missing');
    crew.update=()=>{};
    const {x,y,z}=stand;
    const shot=new window.StreetAlarm();
    shot.shot(p.pos);
    let time=0;
    window.windowFrame=async(t,row)=>{
      while(time<t-1e-6){
        const dt=Math.min(1/60,t-time);
        shot.tick(dt);time+=dt;
        update(g.gfx.scene,p.pos,dt,!!shot.remaining,shot.remaining?shot:undefined,baseline?undefined:hinges);
      }
      const subject=new T.Vector3(x+.42,y+1.25,z);
      const from=new T.Vector3(x+4.48,y+1.46,z);
      if(row===0){
        subject.set(x+.14,y+1.1,z);
        from.set(x-1.26,y+1.55,z+2.61);
        if(t<3){
          subject.copy(actor.root.position);subject.y+=1.08;
          from.copy(subject).add(new T.Vector3(1.8,1.44,2.43));
        }
      }
      g.cam.director.ask('study',{rank:'scene',from,subject,fov:68,fovTall:68,fixed:true,blend:0});
      await M.step(3);
    };
  };
  window.start=(id,act,times)=>{
    if(h)(rider?body:h).root.removeFromParent();
    if(dog)dog.root.removeFromParent();
    dog=null;
    horse?.root.removeFromParent();horse=null;
    if(gun)gun.mesh.removeFromParent();
    if(anim?.off)anim.off.mesh.removeFromParent();
    if(ground)ground.removeFromParent();
    action=act;who=id;
    cover={rail:1.2,trough:.7,window:'window'}[act.replace('peek ','')];
    foreman=act.startsWith('foreman_');
    const def=enemies.get(id);
    passing=def?-1:['old','brisk','heavy','regular','tired'].indexOf(act);
    rider=id==='tin_rider';
    body=rider?new window.RiderBody(def,act==='right'?18:19,g.physics):def?new HumanBody(def,act==='duel'?7:19):null;
    if(body && id==='boss_bess' && models.painted)body.become(models.painted);
    const human=rider?body.man:body;
    h=human?.human??models[passing>=0?'pass_'+id:id];
    anim=human?.anim??new HumanAnim(h);
    if(baseline&&act!=='duel'){anim.fight=undefined;anim.gang=undefined}
    if(!body){anim.loose=1;anim.seed=17}
    if(id.startsWith('job_')){
      anim.seed=window.workSeed[id];
      anim.setJob(act,true);
    }
    alarm=null;
    if(act==='shots'){
      anim.seed={townswoman_a:401,townsman_b:424,miner:447}[id]*.37;
      anim.speed=1.45;
      alarm=new window.StreetAlarm();
      alarm.shot(flat.clone().add(new T.Vector3(-5,0,1)));
    }
    const root=rider?body.root:h.root;
    root.position.copy(flat);root.rotation.y=0;
    g.gfx.scene.add(root);
    if(passing>=0){
      anim.walk=act;anim.loose=0;anim.seed=(401+passing*23)*.37;
      anim.speed=1.45*(.85+((passing*37)%10)/30);
      root.position.z-=anim.speed*1.5;
    }
    if(rider){body.setMove(6,0);body.aim(.9,0)}
    if(act.endsWith('climb')){
      // Real coach, real Climb up launch, sampled in the car's moving frame.
      const model=window.coachStudy;
      ground=model.mesh;
      ground.position.copy(flat);g.gfx.scene.add(ground);
      const v={node:ground,model,pos:flat,yaw:0};
      const speed=new T.Vector3();
      const player={anim,platformVel:new T.Vector3(),pos:root.position,
        launch(x,y,z){speed.set(x,y,z);root.rotation.y=Math.atan2(x,z)}};
      const train=Object.assign(Object.create(window.TrainStudy.prototype),{
        g:{player,cam:{fovPunch:0},sound:{cue(){}}},speed:0,riding:v,
      });
      root.position.add(new T.Vector3(1.018,1.205,5.78));
      gun=buildWeapon('sabre');h.sockets.handR.add(gun.mesh);
      anim.weapon=gun;anim.carry='blade';anim.seed=0;
      for(let k=0;k<30;k++)anim.update(1/60);
      train.climb(v);
      if(!anim.trainClimb)throw Error('Climb up did not start');
      if(act==='before climb')anim.trainClimb=undefined;
      let k=0;
      roofTick=at=>{
        while(k<Math.round(at*60)){
          k++;
          speed.y-=26/60;
          root.position.addScaledVector(speed,1/60);
          anim.speed=Math.hypot(speed.x,speed.z);
          anim.vy=speed.y;anim.grounded=k/60<.08;
          anim.update(1/60);
        }
      };
      clock=0;return;
    }
    if(act==='roof'){
      const m=new build.MeshBuilder();
      m.box(0,1.75,-2.45,4,3.5,4.8,0x814525);
      m.box(0,3.55,-2.45,4.3,.10,4.9,0xb97941);
      for(let i=0;i<12;i++)m.box(0,3.60,-.2-.4*i,4.32,.018,.37,0xbd8649);
      ground=new T.Mesh(m.geometry(),lit.makeLit({rim:.12,grain:true}));
      ground.position.copy(flat);
      g.gfx.scene.add(ground);
      anim.seed=0;
      let k=0;
      roofTick=at=>{
        const arc=window.roofArc;
        while(k<=arc.jump+Math.round(at*60)){
          const f=arc.frames[k++];
          h.root.position.set(flat.x,flat.y+f.y,flat.z+f.z);
          anim.speed=f.speed;anim.vy=f.vy;anim.grounded=f.grounded;
          if(f.impact)anim.land(f.impact);
          anim.update(1/60);
        }
      };
      roofTick(0);clock=0;return;
    }
    const floor=['slope','step','edge'].includes(act);
    corpse=null;
    if(floor){
      h.root.position.y+=1.1;
      const m=new build.MeshBuilder();
      if(act==='slope')m.box(0,-.1,0,4,.2,5,0x936c48);
      else if(act==='step'){
        m.box(0,-.24,0,4,.19,5,0x805130);
        m.box(0,-.08,-1.12,4,.16,2.94,0xbf8454);
      }else m.box(.96,-.09,0,2.48,.18,4,0x965331);
      ground=new T.Mesh(m.geometry(),lit.makeLit({rim:.12,grain:true}));
      ground.position.copy(h.root.position);
      if(act==='slope')ground.rotation.x=-.26;
      g.gfx.scene.add(ground);
      const pos=h.root.position;
      const groundY=(x,y,z)=>flat.y+1.1+(act==='slope'?(z-flat.z)*Math.tan(.26):
        act==='step'?(z-flat.z>.35?-.145:0):x-flat.x<-.28?-1.1:0);
      corpse=Object.assign(Object.create(Mob.prototype),{def,body,pos,lean:[0,0],leanTo:[0,0],
        leanAt:-1,deadT:0,yaw:0,vel:new T.Vector3(),host:{physics:{groundY}}});
    }
    gun=null;
    if(['draw','holster','moving reload','sabre'].includes(act)){
      gun=buildWeapon(act==='sabre'?'sabre':'revolvers');
      h.sockets.handR.add(gun.mesh);
      anim.weapon=gun;anim.carry=act==='sabre'?'blade':'pistol';
    }
    if(cover){
      const m=new build.MeshBuilder();
      const wood=0x93562e,dark=0x60351f,trim=0xc38d58;
      if(cover===.7){
        for(let j=0;j<4;j++)m.box(0,.185+j*.14,.88,2.44,.138,.066,wood+j*0x060502);
        m.box(0,.656,.88,2.54,.088,.11,trim).box(0,.656,.49,2.54,.088,.09,trim);
        for(const x of [-1.1,-.71,.71,1.1])m.box(x,.36,.93,.09,.7,.056,dark);
      } else if(cover===1.2){
        for(const x of [-.83,.83])m.box(x,.635,.7,.13,1.27,.15,dark);
        for(let i=0;i<3;i++)m.box(0,.35+i*.39,.78,3.1,.14,.08,wood);
      } else {
        for(let i=0;i<18;i++){
          const y=i*.16+.08;
          if(i<8||i>15)m.box(0,y,.34,4,.155,.09,wood);
          else for(const x of [-1.28,1.28])m.box(x,y,.34,1.44,.155,.09,wood);
        }
        for(const x of [-.61,.61])m.box(x,1.94,.41,.11,1.41,.16,dark);
        for(const y of [1.27,2.6])m.box(0,y,.4,1.43,.08,.25,trim);
        h.root.position.y+=.61;
        gun=buildWeapon('coachgun');anim.weapon=gun;anim.carry='rifle';h.sockets.handR.add(gun.mesh);
      }
      ground=new T.Mesh(m.geometry(),lit.makeLit({rim:.1}));
      ground.position.copy(flat);g.gfx.scene.add(ground);
      anim.siege(-1,cover);
    }
    if(act==='pet'){
      dog=new window.Dog();
      dog.root.position.copy(flat);dog.root.position.z+=1.42;
      dog.root.rotation.y=Math.PI;
      dog.headAt=out=>dog.rig.bones[2].localToWorld(out.set(0,.121,.015));
      dog.petting=true;
      g.gfx.scene.add(dog.root);
      dog.update(1/60);
    }
    if(act==='moving reload'){
      anim.aim=1;
      if(id!=='amos'){
        anim.off=buildWeapon('revolvers');
        h.sockets.handL.add(anim.off.mesh);
        anim.gunsOut=2;
      }else{
        gun.mesh.removeFromParent();
        anim.weapon=gun=buildWeapon('lever');h.sockets.handR.add(gun.mesh);anim.carry='rifle';
      }
    }
    if(act==='duel'){
      gun=body?.weapon??buildWeapon('revolvers');
      if(!body)h.sockets.handR.add(gun.mesh);
      anim.weapon=gun;anim.carry='pistol';anim.gunsOut=0;
      gun.mesh.visible=false;
      draw=new BodyDraw(h,anim);
      anim.play('lean',{exclusive:false});
    }
    if(act==='rise'||act==='recovery')anim.play('death_back');
    if(act==='moving reload'||act==='retreat'){anim.speed=2;anim.moveAngle=act==='retreat'?Math.PI:0}
    if(act==='landing'){anim.grounded=false;anim.vy=-3}
    if(act==='holster')anim.aim=1;
    if(act==='reload')body.aim(1,0);
    for(let i=0;i<90;i++){
      if(passing>=0)root.position.z+=anim.speed/60;
      body?body.update(1/60):anim.update(1/60);
    }
    clock=0;
    if(act==='duel')anim.play('duel_ready',{exclusive:false});
    if(act==='deed'){
      horse=new window.RiderBody(enemies.get('tin_rider'),5).horse;
      horse.seat.clear();horse.root.position.copy(flat);g.gfx.scene.add(horse.root);
      horse.update(1/60);
      const m=anim.takeDeed(horse.root,1);
      root.position.set(m.x,m.y,m.z);root.rotation.y=m.yaw;anim.update(0);
    }
    if(foreman){body.aim(0,0);anim.play(act)}
    if(act==='break'){body.signal('panic',1.35);body.setMove(5,0,0)}
    if(alarm&&!baseline)anim.shelter=alarm;
    const windup=release?times[5]:times.at(-1);
    if(act==='draw'){new BodyDraw(h,anim).draw(gun);anim.aim=1}
    if(act==='holster'){new BodyDraw(h,anim).away(gun,()=>gun.mesh.removeFromParent());anim.aim=0}
    if(act==='sabre')anim.play('slash_1',{land:{at:.275,hit:.35}});
    if(act==='roll')anim.play('roll');
    if(act.startsWith('cord ')){
      if(!baseline)for(let i=0;i<2;i++){
        anim.play('roll');
        for(let j=0;j<90;j++)anim.update(1/60);
      }
      anim.play('roll');
    }
    if(act==='rise'||act==='recovery'){
      if(act==='recovery'&&!baseline)anim.getUp();
      else anim.play('rise_back',{speed:.95/.8});
    }
    if(act==='last')anim.play('death_back');
    if(act==='fall')anim.play('death_fwd');
    if(rider&&!foreman){
      const from={front:0,left:Math.PI/2,right:-Math.PI/2}[act];
      body.flinch(.82,from);body.die(from);body.aim(0,0);
    }else if(['left','right','back'].includes(act)){
      const r=reactionOf('flinch',{left:1.57,right:-1.57,back:Math.PI}[act],true);
      anim.play(r.clip,{mirror:r.mirror});
    }
    if(['head','arm','chest','leg'].includes(act))body.flinch(.82,0,baseline?undefined:{site:act,left:false});
    if(act==='stagger')body.stagger(1.57);
    if(act==='hat')body.die(0,false,true);
    if(floor){body.die({slope:0,step:Math.PI,edge:1.57}[act]);if(baseline)anim.surface=undefined}
    if(passing<0&&['heavy','slam','slash','coals','throw','charge','shot','fan'].includes(act)){
      const kind={slam:'aoe',slash:'melee',heavy:'melee',coals:'spit',fan:'shot'}[act]??act;
      body.attack(fairAttack({kind,anim:act,windup,shots:act==='fan'?6:id==='boss_crowe'?2:3,fuse:1.6}));
      if(kind==='shot'){body.signal?.(act,windup);body.aim(1,0)}
    }
    if(marks[act])body.signal?.(marks[act],windup);
    if(act==='retreat')body.aim(1,0);
    if(act==='shout'||act==='panic'||act==='reload'){
      body.signal?.(act,{shout:.62,panic:1.35,reload:.5}[act]);
    }
  };
  window.frame=async t=>{
    if(action==='roof'||action.endsWith('climb')){roofTick(t);clock=t}
    while(clock<t-1e-6){
      const dt=Math.min(1/60,t-clock);
      clock+=dt;
      if(corpse){
        corpse.deadT=clock;
        const p=corpse.pos;
        corpse.settle(corpse.host.physics.groundY(p.x,p.y+.6,p.z),dt);
        corpse.lie(dt);
      }
      if(alarm&&!baseline){alarm.tick(dt);anim.speed=alarm.pace(anim.seed)}
      if(dog){
        dog.wag=dog.sit=1-Math.exp(-clock*9);
        dog.root.position.z=flat.z+1.05+.37*Math.max(0,1-clock/.6);
        dog.speed=clock<.6?.77:0;
        dog.update(dt);
        if(!baseline)anim.pet(dog);
      }
      if(action==='moving reload'&&!baseline){
        anim.loading.set(clock,.32,1.024/(gun.twoHanded?6:3),1.6,.256);
        if(anim.off)anim.gunsOut=(anim.off.mesh.visible=anim.loading.weight<.8)?2:1;
      }
      if(action==='duel'&&clock>=2.4){
        const t=clock-2.4;
        if(t<dt){
          anim.stop('duel_ready');
          gun.mesh.visible=true;anim.gunsOut='auto';
        }
        const aim=Math.min(1,t*1.15/1.3);
        if(body)body.aim(aim,0);else anim.aim=aim;
        if(t<1.3)draw.at(gun,33*Math.min(1,t/(1.3*.96)));
        else if(t-dt<1.3){draw.finish();anim.fire()}
      }
      if(horse)horse.update(dt);
      if(cover){
        const peek=action.startsWith('peek ');
        anim.siege(clock-.4,cover,peek);
        if(!peek&&clock>=.4&&clock-dt<.4)anim.fire();
      }
      if(action==='break'){anim.siegeRun(clock);h.root.position.z+=dt*5}
      if(foreman&&action==='foreman_shot'&&clock>=1.4&&clock-dt<1.4)body.fire();
      if(rider)body.setMove(foreman?8:0,0);
      if(passing>=0)h.root.position.z+=anim.speed*dt;
      if(action==='walk')body.setMove(clock>=4?1.8:0,0,0);
      if(action==='landing'){
        if(!anim.grounded&&clock>=.3)anim.land(5);
        anim.grounded=clock>=.3;
        h.root.position.y=flat.y+Math.max(0,1.1-clock*3.7);
        if(anim.grounded)anim.vy=0;
      }
      if(action==='retreat'&&clock>=1&&clock-dt<1)body.fire();
      body?body.update(dt,0,action==='cover'):anim.update(dt);
      h.face?.update(dt);
    }
    h.root.updateMatrixWorld(true);
    const at=(rider?body:h).root.position.clone(),s=rider?body.root.scale.y:h.root.scale.y;
    let angle=-.63,up=1,d=2.6,ahead=.05,rise=.25;
    if(who.startsWith('boss_')){d=3.25;angle=-.48;up=1.14}
    if(who.startsWith('job_')){d=action==='sweep'?2.43:1.77;angle=-.35;up=action==='sweep'?.89:1.24;rise=.44;ahead=.24}
    if(['slope','step','edge','rise','last','fall'].includes(action)){
      d=5.1;angle=action==='edge'?.32:-1.19;up=.68;rise=1.45;
      if(action==='edge'){at.x=flat.x-(.36+1.31*Math.min(1,t/.78))*s;at.y=flat.y+.68;rise=1.32;angle=-.73;d=5.58}
      else ahead=['fall','step'].includes(action)?.61:-.61;
    }
    if(['draw','holster','moving reload'].includes(action)){angle=-.98;d=2.19}
    if(action==='hat'){angle=-.65;d=4.1;up=1.23;ahead=-.78;rise=.32}
    if(action.startsWith('cord ')){
      angle=action==='cord back'?2.69:action==='cord slip'?1.76:1.27;
      up=action==='cord slip'?.94:1.45;
      d=action==='cord slip'?3.94:2.83;
      rise=.14;
    }
    if(action==='duel'){angle=0;d=3.46;up=.96;rise=.05}
    if(passing>=0){angle=0;d=3/s;up=.94;rise=.22;ahead=0}
    if(rider){
      angle=action==='front'?2.62:action==='right'?1.04:-1.04;
      const u=Math.min(1,t/.62);
      up=1.18-.50*u;d=6.74;rise=1.76;ahead=.18+u*1.39;
      at.x+=(action==='left'?-1:1)*u*.85;
    }
    if(action==='roll'){angle=-1.16;d=3.56;up=.84}
    if(action==='landing'){angle=-1.06;d=3.13}
    if(action==='sabre'){angle=-.27;d=3.72}
    if(release){angle=who==='boss_bess'?2.31:who==='boss_crowe'?-1.06:.76;d=2.98;rise=.16}
    if(profile){angle=-Math.PI/2;d=4.04;rise=.1}
    if(dog){angle=profile?-Math.PI/2:-1.06;up=.88;d=4.66;ahead=.46;rise=.48}
    if(ledge){angle=0;d=5.86;rise=.22}
    if(action==='roof'){angle=profile?-Math.PI/2:2.65;d=profile?3.94:3.55;rise=.34;up=.93;ahead=.045}
    if(action.endsWith('climb')){angle=profile?1.39:-.46;d=3.45;rise=.43;up=.96;ahead=-.08}
    if(action==='recovery'){angle=profile?Math.PI/2:.78;d=profile?5.03:4.2;rise=.69;up=.72;ahead=-.34}
    if(cover){
      angle=profile?(action==='window'?.67:-1.33):action==='window'?-.22:-.35;
      up=action==='window'?1.24:.94;d=action==='window'?3.55:3.41;
      rise=profile?.53:.55;ahead=.31;
    }
    if(foreman){angle=-1.95;up=1.87;d=4.75;rise=.73;ahead=-.05;at.x=(rider?body:h).root.position.x}
    if(action==='break'){angle=-2.24;up=.94;d=3.67;rise=.35}
    if(horse){angle=profile?.09:2.38;d=2.58;up=1.27;rise=.35;at.x-=.28;ahead=-.02}
    at.y+=up*s;at.z+=ahead*s;
    const from=at.clone().add(new T.Vector3(d*Math.sin(angle)*s,rise,d*Math.cos(angle)*s));
    g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:53,fovTall:53,fixed:true,blend:0});
    if(!body||models.painted===h)h.update?.(0,g.gfx.camera);
    await M.step(2);
  };
  // The media clock is frozen between frames. Measure the animator on
  // the real browser clock, including IK and cloth, excluding the renderer.
  window.timePose=()=>{
    const now=()=>Performance.prototype.now.call(performance);
    const step=i=>{
      if(alarm){alarm.tick(1/60);anim.speed=alarm.pace(anim.seed)}
      if(action==='moving reload')anim.loading.set((i%96)/60,.32,1.024/3,1.6,.256);
      if(action==='steam'&&i%84===0)body.signal('steam',1.4);
      if(action==='reload'&&i%30===0)body.signal('reload',.5);
      if(body)body.update(1/60);else anim.update(1/60);
    };
    for(let i=0;i<1200;i++)step(i);
    const samples=[];
    for(let j=0;j<9;j++){
      const begin=now();
      for(let i=0;i<600;i++)step(i);
      samples.push((now()-begin)/600);
    }
    samples.sort((a,b)=>a-b);
    return {who,action,median:samples[4],max:samples[8]};
  };
  window.sheet=document.createElement('canvas');
  const ctx=sheet.getContext('2d');
  window.board=(name,rows)=>{
    ledge=name.startsWith('ledge');
    release=name.startsWith('release');
    profile=name.startsWith('profile')||name.startsWith('flinches');
    baseline=name.endsWith('before');
    const close=name.startsWith('workers');
    sheet.width=8*(close?232:166);sheet.height=rows*380+44;
    ctx.fillStyle='#1c1715';ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.fillStyle='#ffe2b2';ctx.font='bold 22px system-ui';
    ctx.fillText(name.replaceAll('_',' ').toUpperCase()+'    /    SIMULATED    402 × 874    3×',10,30);
  };
  window.expose=async(data,i,j,t,label)=>{
    const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
    const close=sheet.width===8*232;
    const x=(close?232:166)*i,y=44+j*380;
    if(close){
      const height=img.width*356/230;
      ctx.drawImage(img,0,(img.height-height)/2,img.width,height,x+1,y,230,356);
    }else ctx.drawImage(img,x+1,y,164,356);
    ctx.fillStyle='#ffe2b2';ctx.font='bold 14px system-ui';
    ctx.fillText(!i?label.toUpperCase():t.toFixed(2)+' s',x+5,y+373,157);
  };
}
const kit=name=>readFileSync('tools/media/'+name+'.js','utf8');
const P=await connect(browserUrl(process.env.MEDIA_SESSION));
try {
  await P.viewport(402,874,3);
  await P.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};\n'+kit('init'));
  await P.open('http://127.0.0.1:5311/?media&tier=phone&opening=none',{poll:true});
  await P.eval([kit('runner'),kit('adapter'),kit('shots'),kit('clips'),readFileSync('tools/look/strips.js','utf8'),
    "MEDIA.shots=MEDIA_SHOTS;MEDIA.clips=LOOK_STRIPS;window.ST=ST;MEDIA.start('strip/revolver-draw','p',{fast:true});void 0"].join('\n'));
  if(await P.eval('MEDIA.done',180000)!=='done') throw Error(await P.eval('MEDIA.error'));
  await P.eval(`(async()=>{
    const M=MEDIA,A=M.A,g=A.g;
    A.third(true);A.emptyStreet();A.marks(false);M.camFree();
    const {makeFolk}=await import('/src/chars/folk/folk.ts');
    const models={};
    if(${process.argv.some(a=>/rungs|all/i.test(a))}){
      window.coachStudy=(await import('/src/world/props/rolling.ts')).buildCoach();
      window.TrainStudy=(await import('/src/game/train.ts')).Train;
    }
    if(${process.argv.includes('releaseFist')})models.painted=await makeFolk('bess-h',{tier:g.gfx.tier.name,renderer:g.gfx.renderer});
    const {buildHumanoid}=await import('/src/chars/humanoid.ts'),{lookFor}=await import('/src/chars/looks.ts');
    const {NPC_LOOKS}=await import('/src/game/rpg/looks.ts');
    models.kessler=buildHumanoid(NPC_LOOKS.kessler,3);
    if(${process.argv.includes('trades')}){
      const {NPCS}=await import('/src/game/data/npcs.ts');
      const {trades}=await import('/src/chars/handWork.ts');
      const {newBody}=await import('/src/chars/folk/cast.ts');
      window.workSeed={};window.trades=[];
      for(const [i,def] of NPCS.entries()){
        const id='job_'+def.id,look=NPC_LOOKS[def.look],seed=101+17*i;
        models[id]=await newBody(def.look,look,seed,g.gfx)??buildHumanoid(look,seed);
        window.workSeed[id]=1+i*3.7;
        // After the 1.5 s warmup, catch both ends of this worker's first full look up.
        const glance=4.5-2*((window.workSeed[id]*.618034)%1);
        window.trades.push([id,trades[def.id],[0,.24,.46,.7,1.04,1.48,glance+.6,glance+1.85]]);
      }
    }
    window.StreetAlarm=(await import('/src/chars/shelter.ts')).StreetAlarm;
    window.RiderBody=(await import('/src/game/mobs/body.ts')).RiderBody;
    for(const [i,id] of ['townsman_a','townswoman_a','townsman_b','townswoman_b','miner'].entries())
      models['pass_'+id]=buildHumanoid(lookFor(id),401+i*23);
    for(const id of ['townswoman_a','townsman_b','miner'])models[id]=buildHumanoid(lookFor(id),401);
    for(const id of ['drifter','amos','larkin'])models[id]=await makeFolk(id+'-h',{tier:g.gfx.tier.name,renderer:g.gfx.renderer});
    (${studio})(A,M,await import('/src/chars/build.ts'),await import('/src/render/lit.ts'),
      (await import('/src/chars/humanAnim.ts')).HumanAnim,models,
      (await import('/src/game/mobs/body.ts')).HumanBody,(await import('/src/game/data/enemies.ts')).ENEMY_BY_ID,
      (await import('/src/game/body-draw.ts')).BodyDraw,(await import('/src/chars/weapons.ts')).buildWeapon,
      (await import('/src/game/mobs/fair-logic.ts')).fairAttack,(await import('/src/game/blows-logic.ts')).reactionOf,
      (await import('/src/game/mobs/mob.ts')).Mob);
  })()`,120000);
  const [take,...names]=process.argv.slice(2);
  if(names.includes('trades')){
    const list=await P.eval('window.trades');
    const groups=[];
    for(let i=0;i<list.length;i+=4){
      const name='workers'+(1+i/4);
      shots[name]=list.slice(i,i+4);
      groups.push(name);
    }
    names.splice(names.indexOf('trades'),1,...groups);
  }
  if(names.some(n=>/roof|all/i.test(n))){
    await import('tsx/esm');
    const {roofArc}=await import('./roof.ts');
    const arc=await roofArc();
    await P.eval(`window.roofArc=${JSON.stringify(arc)}; void 0`);
  }
  if(take==='cost'){
    for(const [id,act] of [[crowe,'steam'],[gun,'reload'],['drifter','moving reload'],['townswoman_a','shots']]){
      console.log(await P.eval(`start('${id}','${act}',[0,1.4]);timePose()`,60000));
    }
  }
  if(names.some(n=>/pet|all/i.test(n))){
    const dog=process.env.MOTION_DOG_MODULE||'/src/chars/townDog.ts';
    await P.eval(`import('${dog}').then(m=>{window.Dog=m.TownDogBody})`);
  }
  const dir='.shots/motion/fight-'+take;
  mkdirSync(dir,{recursive:true});
  for(const name of names.includes('all')?Object.keys(shots):names){
    const rows=shots[name];
    await P.eval(`board('${name}  /  ${take}',${rows.length})`);
    if(name==='shutters'){
      await P.eval('windowStudy()',60000);
      for(const [i,t] of rows[0][2].entries()) for(const [j,[who,act]] of rows.entries()){
        await P.eval(`windowFrame(${t},${j})`,60000);
        const photo=await P.shot(402,874,.5,90);
        await P.eval(`expose('${photo.toString('base64')}',${i},${j},${t},'${who} / ${act}')`);
      }
    } else for(const [j,[who,act,times]] of rows.entries()){
      await P.eval(`start('${who}','${act}',${JSON.stringify(times)})`);
      for(const [i,t] of times.entries()){
        await P.eval(`frame(${t})`,60000);
        const photo=await P.shot(402,874,.5,90);
        writeFileSync(dir+'/'+name+'-'+j+'-'+i+'.jpg',photo);
        const label=who.replace(/^(boss_|tin_|rustler_)/,'')+' / '+act;
        await P.eval(`expose('${photo.toString('base64')}',${i},${j},${t},'${label}')`);
      }
    }
    const dest='docs/v3/build/choices/motion/fight-'+name+'-'+take+'-simulated.jpg';
    for(const quality of [.82,.76,.7,.64,.58]){
      const data=await P.eval("sheet.toDataURL('image/jpeg',"+quality+").split(',')[1]");
      if(Buffer.byteLength(data,'base64')>=400000)continue;
      writeFileSync(dest,Buffer.from(data,'base64'));
      console.log(dest,Buffer.byteLength(data,'base64'));
      break;
    }
  }
} finally { P.close() }
