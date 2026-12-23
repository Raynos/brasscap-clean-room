// Hand tools only. Town owns every surface. Each rigid assembly is one draw, shared
// between workers. Coordinates are metres in the worker's frame, +z forward.
import * as THREE from 'three';
import { MeshBuilder } from './build';
import { handTools, type HandJob } from './handWork';
import { makeLit } from '../render/lit';

export const JOBS = ['sweep', 'crate', 'wipe', 'smoke', 'paper', 'hammer', 'saw', 'pump', 'cards', 'horse'] as const;
export type Job = typeof JOBS[number];
export type Task = Job | HandJob;
const pine = 0xc08349, oak = 0x744626, dark = 0x41271d, steel = 0x455057, brass = 0xd69849;
const paper = 0xf7e2b0, red = 0xa63523, blue = 0x48747a;
const cache = new Map<Task, THREE.BufferGeometry[]>();
let material: THREE.ShaderMaterial | undefined;

function build(job: Task) {
  const tool = new MeshBuilder(), extra = new MeshBuilder();
  switch (job) {
    case 'sweep':
      tool.rod([0,.17,0], [0,1.49,-.43], .017, .02, 8, pine);
      for(let i=-6;i<=6;i++) tool.rod([i*.017,.012,0], [i*.005,.27,-.032], .016,.009,5,i%2?0xc38c3c:0xe0b857);
      for(const y of [.18,.21]) tool.box(0,y,-.019,.125,.023,.044,red);
      break;
    case 'crate':
      for(let j=-1;j<=1;j++) tool.box(0,j*.095,0,.55,.09,.34,j===0?pine:0xb17037);
      for(const i of [-1,1]) {
        for(const k of [-1,1]) {
          tool.box(i*.242,0,k*.18,.059,.33,.028,oak);
          tool.box(0,i*.141,k*.18,.49,.046,.026,oak);
          tool.box(i*.277,k*.117,0,.028,.04,.34,dark);
        }
        tool.rod([i*.288,0,-.09],[i*.288,0,.09],.023,.023,8,oak);
      }
      tool.push().rotate(0,0,.46).box(0,0,.184,.49,.043,.027,0x85502a).pop();
      tool.box(0,.147,0,.49,.018,.32,pine);
      break;
    case 'wipe':
      tool.box(0,.014,0,.19,.028,.145,blue).box(.023,.034,0,.14,.023,.11,0x95bcc0);
      break;
    case 'smoke':
      tool.rod([0,0,-.061],[0,0,.084],.011,.01,8,0x7d4421);
      tool.rod([0,0,.078],[0,0,.092],.011,.011,8,0xff6021);
      break;
    case 'paper':
      for(const i of [-1,1]){
        tool.push().rotate(0,i*.24,0).box(i*.136,0,0,.272,.39,.006,paper);
        for(const face of [-1,1]){
          tool.box(i*.135,.145,face*.004,.226,.028,.002,dark);
          for(let k=0;k<12;k++)for(const x of [.076,.19])
            tool.box(i*x,.098-k*.022,face*.004,k%4?.1:.076,.006,.002,oak);
          tool.box(i*.077,.04,face*.006,.095,.11,.002,red);
        }
        tool.pop();
      }
      break;
    case 'hammer':
      tool.rod([0,0,-.083],[0,0,.247],.019,.015,8,oak);
      tool.box(0,0,.22,.068,.146,.065,steel,.5).box(0,.045,.22,.074,.021,.072,brass,.4);
      break;
    case 'saw':
      tool.box(0,0,.24,.015,.108,.47,0x93a0a0,.65);
      for(let i=0;i<22;i++)tool.push().translate(0,-.053,i*.02+.02).rotate(.75,0,0).box(0,0,0,.014,.016,.016,steel).pop();
      tool.box(0,0,-.034,.044,.14,.09,red).box(0,0,-.065,.052,.09,.037,oak);
      break;
    case 'pump':
      tool.rod([0,0,0],[0,0,-.4],.028,.021,8,steel);
      tool.rod([-.17,0,-.39],[.17,0,-.39],.023,.023,8,pine);
      break;
    case 'cards':
      tool.box(0,0,0,.079,.006,.116,paper).box(0,.004,0,.066,.003,.098,red);
      extra.box(0,0,0,.086,.052,.12,paper).box(0,.027,0,.068,.004,.1,red);
      break;
    case 'horse':
      tool.box(0,0,.039,.14,.078,.043,oak).box(0,0,.069,.132,.071,.018,0xd3ad69);
      tool.box(0,0,0,.104,.041,.042,dark);
      break;
    default:
      handTools(job, tool, extra);
  }
  return [tool,extra].map(m=>m.geometry());
}

export function workTools(job: Task) {
  let shapes = cache.get(job);
  if (!shapes) cache.set(job, shapes = build(job));
  material ??= makeLit({ rim:.25 });
  return shapes.map(g => g.index?.count ? new THREE.Mesh(g, material) : new THREE.Group());
}
