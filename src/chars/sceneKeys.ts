import type { Vector3 } from 'three';
import type { ClipDef, Key } from './humanAnim';

export type XYZ = [number,number,number];
export type Cue = [number,string];
export type Frame = [number,...XYZ];

export function clip(dur: number, cues: Cue[], keys: Key[]): ClipDef {
  return { dur, hold:true, fadeIn:0, fadeOut:0,
    events:cues.map(([t,name]) => ({t:t/dur,name})),
    keys:keys.map(k => ({...k,t:k.t/dur})) };
}

// The turn starts at the eyes. Body and head angles below are absolute
// intentions, so the face can stay on a mark while the shoulders turn.
export function pose(t:number, hips:XYZ, bend:number, turn:number, roll:number,
  pitch:number, look:number, tilt=0, arms?:Key['r']): Key {
  return { t, hips, r:{
    hips:[0,0,0], spine:[bend*.62,turn*.39,roll*.65], chest:[bend*.38,turn*.61,roll*.35],
    neck:[(pitch-bend)*.35,(look-turn)*.34,0], head:[(pitch-bend)*.65,(look-turn)*.66,tilt-roll],
    ...arms,
  }};
}

export const ease = (t:number,a:number,b:number) => {
  const u = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
export function path(out: Vector3, t: number, marks: Frame[]) {
  let i=1;
  while (i<marks.length-1 && t>marks[i][0]) i++;
  const a=marks[i-1], b=marks[i], k=ease(t,a[0],b[0]);
  return out.set(a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2]),a[3]+k*(b[3]-a[3]));
}
