import { Vector3, type Object3D } from 'three';
import { B } from './skeleton';
import type { Humanoid } from './humanoid';

// Upper arm lift, elbow fold, spread, palm roll, nod, shoulder lift.
// A speaker has two different accents. A minus sign on the side means right.
const accents = {
  offer: [.42, 1.31, .25, 1.24, -.075, .018],
  hush: [.6, .88, .24, -.67, .08, -.012],
  count: [.22, 1.78, .16, .24, .12, .012],
  shrug: [.12, 1.34, .48, 1.11, -.1, .049],
  insist: [.34, 1.63, .26, -.27, .15, .026],
  aside: [.29, 1.09, .55, .36, -.06, .009],
  heart: [.13, 2.1, .17, -.52, .094, .032],
  point: [.73, .85, .17, -.18, .046, .022],
} as const;
type Accent = keyof typeof accents;
type Pair = readonly [Accent, Accent, number, number];
export const SPEAKERS: Record<string, Pair> = {
  larkin: ['hush','point',-1,.94], amos: ['offer','hush',-1,1],
  sam: ['heart','aside',1,.79], fitch: ['count','point',-1,.86],
  odalys: ['offer','count',1,.92], mags: ['aside','insist',-1,1.04],
  tobias: ['shrug','hush',1,.89], wicks: ['point','count',1,.87],
  pruitt: ['hush','heart',-1,.79], kessler: ['insist','hush',-1,1],
  june: ['heart','offer',1,.98], ignacio: ['offer','aside',-1,.95],
  jubal: ['aside','point',1,.94], rosa: ['count','offer',1,.88],
  sato: ['hush','count',1,.74], wen: ['insist','heart',1,.86],
  agnes: ['heart','count',-1,.8], pim: ['point','shrug',-1,1.02],
  doc: ['count','hush',-1,.82], player: ['aside','hush',-1,.78],
  jim: ['shrug','offer',-1,.94], bess: ['point','insist',1,.95],
  crowe: ['count','aside',-1,.76], hand: ['point','aside',1,1],
  nettie: ['heart','point',1,1], hobb: ['insist','point',1,.93],
  deacon: ['offer','heart',-1,.86], foreman: ['point','hush',-1,.88],
};

export interface SpokenLine {
  who: string;
  text: string;
  seconds: number;
  id?: string;
  scene?: string;
  loudAt?: (seconds: number) => number;
}

const still = new Set(['hand','river','coach','nine','lift','ledger','cord','knock','wakes','wake','she wakes','count']);
export function mayGesture(line: SpokenLine): boolean {
  if (line.scene === 'dollar') return line.id === '4.12' && line.who === 'amos';
  return !still.has(line.scene ?? '');
}

const clamp = (v: number, limit = 1) => Math.max(-limit, Math.min(limit, v));
const smooth = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x*x*(3-2*x);
const pulse = (t: number, peak: number, width: number) => smooth(1 - Math.abs(t - peak) / width);
const eye = new Vector3();

/** A fresh clock for every cut, including a repeat of the same words. When
 * listening, turn to the live head, even on a different moving parent. */
export class Speaking {
  private t = 0;
  private level = 0;
  private readonly allowed: boolean;
  private readonly pair: Pair;
  private readonly end: number;
  private readonly question: boolean;
  private readonly stress: number;

  constructor(readonly line: SpokenLine, readonly listenerTarget?: Object3D) {
    this.allowed = mayGesture(line);
    this.pair = SPEAKERS[line.who] ?? SPEAKERS.player;
    this.question = /\?["'”]?\s*$/.test(line.text);
    this.stress = /!/.test(line.text) ? 1 : this.question ? .93 : .81;
    const tail = line.text.split(/[,.:;!?—]+/).filter(s => s.trim()).pop() ?? '';
    this.end = line.seconds - Math.min(.53, line.seconds * .29, .25 + .018 * tail.length);
  }

  advance(h: Humanoid, dt: number, free: boolean, heldL: boolean, heldR: boolean) {
    const t = this.t += dt, {seconds, loudAt, scene} = this.line;
    if (t >= seconds) return false;
    if (!free || !this.allowed) return true;
    const { rot, off } = h.rig;
    const fade = smooth(t/.21) * smooth((seconds-t)/.24);
    if (this.listenerTarget) {
      h.root.worldToLocal(this.listenerTarget.getWorldPosition(eye));
      const yaw = clamp(Math.atan2(eye.x, eye.z), 1.04) - rot[B.hips*3+1] - rot[B.chest*3+1] - rot[B.spine*3+1];
      const pitch = clamp(Math.atan2(1.58-eye.y, Math.hypot(eye.x,eye.z)), .29);
      for (const i of [B.neck, B.head]) {
        const k = i === B.head ? .61 : .39;
        rot[i*3+1] += fade * (k*yaw - rot[i*3+1]);
        rot[i*3] += fade * (k*pitch - rot[i*3]);
      }
      return true;
    }
    const dollar = scene === 'dollar';
    const first = Math.min(seconds*.34,.38);
    const last = !dollar && seconds > 1.29 && t > (first+this.end)*.5;
    const hit = dollar ? pulse(t,seconds*.47,seconds*.47) :
      pulse(t,last ? this.end : first,Math.min(.47,seconds*.44));
    const amplitude = loudAt && !dollar ? Math.max(0,clamp(loudAt(t))) : hit * (last ? this.stress : .96);
    // The shoulders and wrist follow a phrase, not every individual vowel.
    this.level += (amplitude - this.level) * (1-Math.exp(-dt*(amplitude>this.level ? 18 : 8)));
    const [a,b,side,gain] = this.pair;
    const sign = last ? -side : side;
    const [lift,fold,out,roll,nod,rise] = accents[last ? b : a];
    const change = !dollar && seconds > 1.29 ? smooth(Math.abs(t-(first+this.end)*.5)/.23) : 1;
    const weight = fade * gain * this.level * change * (loudAt && !dollar ? .56 + .44*hit : 1);
    rot[B.head*3] += weight * (last && this.question ? -.16 : nod);
    rot[B.head*3+2] -= weight * sign * .083;
    if ((sign > 0 ? heldL : heldR) || !weight) return true;
    const arm = (sign > 0 ? B.armL : B.armR) * 3;
    if (!dollar) {
      rot[B.chest*3+1] -= sign * weight * .13;
      rot[B.chest*3+2] += sign * weight * .045;
    }
    off[arm+1] += weight * rise;
    rot[arm] += (-lift-rot[arm]) * weight;
    rot[arm+1] += (-sign*(fold>2 ? .76 : .22)-rot[arm+1]) * weight;
    rot[arm+2] += (sign*out-rot[arm+2]) * weight;
    rot[arm+3] += (-fold-rot[arm+3]) * weight;
    rot[arm+6] += weight * .21;
    rot[arm+7] += sign * weight * roll;
    return true;
  }
}
