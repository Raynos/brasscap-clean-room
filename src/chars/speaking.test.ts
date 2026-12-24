import { expect, it } from 'vitest';
import { Group, Vector3 } from 'three';
import { NPCS } from '../game/data/npcs';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { SPEAKERS, mayGesture, type SpokenLine } from './speaking';
import { DialogueMotion } from './dialogueMotion';
import { VOICED, type Voiced } from '../story/voices';
import { scriptLine } from '../story/script';

const words: SpokenLine = {who:'amos', text:'Let it go. It’s only a dollar.', seconds:3};
function actor() {
  const h = buildHumanoid(lookFor('townsman_b'),17);
  const anim = new HumanAnim(h);
  anim.seed = 0;
  const step = (frames:number) => {
    for (let i=0;i<frames;i++) anim.update(1/60);
    return h.rig.rot.slice();
  };
  return {h,anim,step};
}

it('gives every named speaker two different beats, with quiet in between', () => {
  const pairs = new Set<string>();
  const {anim,step} = actor();
  for (const {id} of NPCS) {
    const [a,b,side] = SPEAKERS[id];
    pairs.add(a+'/'+b);
    expect(a).not.toBe(b);
    anim.say({...words,who:id});
    const first = step(25), quiet = step(65), last = step(63);
    const f = (side>0?B.foreL:B.foreR)*3, l = (side>0?B.foreR:B.foreL)*3;
    expect(first[f],id).toBeLessThan(quiet[f]-.26);
    expect(last[l],id).toBeLessThan(quiet[l]-.23);
    step(28);
    expect(anim['speech']).toBeNull();
  }
  expect(pairs.size).toBe(NPCS.length);
});

it('follows a muted 20 Hz track, including silence, and cuts on skip', () => {
  const {anim,step} = actor();
  const loud = Array.from({length:60},(_,i)=>i>=11&&i<20 ? 1 : 0);
  anim.say({...words,loudAt:t=>loud[Math.floor(t*20)]});
  const silent = step(22), stressed = step(28);
  expect(stressed[B.foreR*3]).toBeLessThan(silent[B.foreR*3]-.45);
  expect(stressed[B.head*3]).toBeLessThan(silent[B.head*3]-.02);
  anim.say(null);
  expect(anim['speech']).toBeNull();
  expect(step(1)[B.foreR*3]).toBeGreaterThan(stressed[B.foreR*3]+.38);
});

it('turns a listener to the live speaker in a moving frame without a hand gesture', () => {
  const speaker = actor(), listener = actor();
  const parent = new Group();
  parent.add(speaker.h.root);
  parent.position.set(2,0,2);
  speaker.step(1);
  listener.anim.say(words,speaker.anim);
  const left = listener.step(23);
  parent.position.x = -2;
  const right = listener.step(20);
  expect(left[B.head*3+1]).toBeGreaterThan(.3);
  expect(right[B.head*3+1]).toBeLessThan(-.3);
  expect(Math.abs(left[B.foreR*3]-right[B.foreR*3])).toBeLessThan(.2);
});

it('keeps staged hands still and gives Amos one free hand at the table', () => {
  for (const scene of ['hand','river','nine','lift','ledger','cord','knock','wakes','count','dollar'])
    expect(mayGesture({...words,scene})).toBe(false);
  const {anim,h,step} = actor();
  const pot = new Vector3(.21,1.11,.32);
  anim.hold('L',pot);
  anim.say({...words,id:'4.12',scene:'dollar'});
  const atRest = step(1), lift = step(83);
  expect(lift[B.foreR*3]).toBeLessThan(atRest[B.foreR*3]-.8);
  expect(h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(pot)).toBeLessThan(.002);
  expect(step(92)[B.foreR*3]).toBeGreaterThan(lift[B.foreR*3]+.8);
});

it('keeps a drawn gun, a duel and a blow in control of the arms', () => {
  for (const action of ['gun','duel_ready','flinch']) {
    const a = actor(), b = actor();
    for (const {anim} of [a,b]) {
      if (action==='gun') anim.carry = 'pistol';
      else anim.play(action,{mirror:false});
    }
    a.anim.say(words);
    const x = a.step(14), y = b.step(14);
    expect(x[B.foreR*3],action).toBeCloseTo(y[B.foreR*3],5);
  }
});

it('hands a line to its speaker, then releases both bodies on a skip', () => {
  const d = new DialogueMotion();
  const a = actor(), b = actor(), c = actor();
  const line = d.line('4.12',0,'dollar')!;
  expect(line.who).toBe('amos');
  d.cue(line,a.anim,b.anim);
  expect(b.anim['speech']!.listenerTarget).toBe(a.h.rig.bones[B.head]);
  d.cue(words,c.anim,a.anim);
  expect(b.anim['speech']).toBeNull();
  expect(a.anim['speech']!.listenerTarget).toBe(c.h.rig.bones[B.head]);
  d.cut();
  expect(a.anim['speech']).toBeNull();
  expect(c.anim['speech']).toBeNull();
  expect(a.anim.inDialogue).toBe(false);
  expect(c.anim.inDialogue).toBe(false);
});

it('uses Story’s exact 20 Hz samples only for a matching read', () => {
  const d = new DialogueMotion(), voices = VOICED as Record<string,Voiced>;
  const previous = voices['4_12'];
  try {
    voices['4_12'] = {text:scriptLine('4.12').text, secs:.15, loud:'0_0'};
    const line = d.line('4.12',0,'rim')!;
    expect(line.seconds).toBe(.15);
    expect(line.loudAt!(.05)).toBeCloseTo(.5);
    expect(line.loudAt!(.075)).toBeCloseTo(1);
    voices['4_12'].text = 'A different take.';
    expect(d.line('4.12',0,'rim')!.loudAt).toBeUndefined();
  } finally {
    if (previous) voices['4_12'] = previous;
    else delete voices['4_12'];
  }
});

it.runIf(!!process.env.MOTION)('times an active speaker (MOTION=1)', () => {
  const {anim,step} = actor();
  step(100);
  for (const before of [true,false]) {
    if (before) anim.play('talk');
    const start = process.threadCpuUsage();
    for (let i=0;i<30;i++) {
      if (!before) anim.say(words);
      step(178);
    }
    const {user,system} = process.threadCpuUsage(start);
    expect(user).toBeGreaterThan(0);
    console.log(before?'loop':'speech', {cpuMs:(user+system)/5340000});
    anim.stop('talk');
    step(40);
  }
});

it('keeps both hands below the face through both accents and while waiting for the next line', {timeout:60000},()=>{
  const {h,anim}=actor(), dialogue=new DialogueMotion();
  anim.loose=1;
  const face=new Vector3(), tip=new Vector3(),lens=new Vector3();
  let lowest=Infinity, offender='',amos=Infinity,active=Infinity,activeAmos=Infinity;
  for(const who of Object.keys(SPEAKERS)){
    for(const seed of [0,3,7,11]){
      anim.seed=seed;
      dialogue.cue({...words,who,loudAt:()=>1},anim);
      // The last words can stay up until the player taps. Sample a whole
      // idle cycle after the voice stops, including the look under the brim.
      for(let i=0;i<260;i++){
        anim.update(i<90?1/30:.115);
        const b=h.rig.bones;
        b[B.head].localToWorld(face.set(0,-.018,.086));
        for(const hand of [B.handL,B.handR]){
          for(const y of [-.055,-.177]){
            b[hand].localToWorld(tip.set(0,y,.025));
            // Test the two camera shoulders and both ends of the conversation boom.
            for(const s of [-1,1]){
              lens.set(s*.2,1.6,s<0?1.55:1.9);
              const t=(tip.z-lens.z)/(face.z-lens.z);
              const dx=Math.abs(tip.x-lens.x-t*(face.x-lens.x));
              if(dx>.153)continue;
              const clearance=lens.y+t*(face.y-lens.y)-tip.y-.052;
              if(clearance<lowest){lowest=clearance;offender=who+' '+seed+' '+i+' '+hand}
              if(who==='amos')amos=Math.min(amos,clearance);
              if(i<89){
                active=Math.min(active,clearance);
                if(who==='amos')activeAmos=Math.min(activeAmos,clearance);
              }
            }
          }
        }
      }
      expect(anim.inDialogue).toBe(true);
      dialogue.cut();
      expect(anim.inDialogue).toBe(false);
    }
  }
  if(process.env.MOTION)console.log('talk clearance',{lowest,offender,amos,active,activeAmos});
  expect(lowest,offender).toBeGreaterThan(.02);
});
