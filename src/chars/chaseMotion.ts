import { Mesh, Object3D, Vector3 } from 'three';
import { makeLit } from '../render/lit';
import { disposeTree } from '../render/dispose';
import { MeshBuilder } from './build';
import type { ClipDef } from './humanAnim';
import type { Humanoid } from './humanoid';
import { clip, pose, ease } from './sceneKeys';
import { holdPoint } from './sitting';

const glance = (t:number, turn:number, look:number) =>
  pose(t,[0,0,0],.08,turn,-.11*turn,0,look,-.08);

export const CHASE_CLIPS: Record<string,ClipDef> = {
  foreman_look: {
    ...clip(1.05,[],[glance(0,0,0),glance(.21,-.38,-1.55),glance(.43,-1.04,-2.43),
      glance(.65,-.92,-2.23),glance(.91,-.24,-.24),glance(1,0,0)]),
    hold:false, fadeIn:.12, fadeOut:.1,
  },
  foreman_shot: {
    ...clip(1.7,[[1.4,'fire']],[
      glance(0,0,0),glance(.34,-.56,-1.76),
      pose(.71,[0,0,0],-.12,-1.17,-.17,.1,-2.54,0,
        {armR:[-.51,.06,-1.15],foreR:[-1.7,.18,0]}),
      pose(1.3,[0,0,0],-.16,-1.59,-.19,.13,-2.85,-.11,
        {armR:[-.75,.14,-1.39],foreR:[-1.45,.26,0]}),
      pose(1.46,[0,0,0],-.24,-1.45,-.24,.02,-2.68,-.14),
      glance(1.7,-.6,-1.65)]),
    hold:false,fadeIn:.15,fadeOut:.18,
  },
  take_deed: {
    ...clip(1.85,[[.33,'flap'],[1.1,'deed'],[1.69,'tuck']],[
      pose(0,[0,0,0],0,0,0,.18,0),
      pose(.33,[.03,-.045,.05],.19,-.14,-.04,.6,-.06),
      pose(.68,[.02,-.02,.03],.1,.09,.03,.28,0),
      pose(.89,[-.02,-.037,.065],.22,.16,.055,.46,.11),
      pose(1.1,[0,-.01,0],-.07,.18,.05,.17,-.16),
      pose(1.35,[0,-.02,-.055],-.06,-.05,-.06,.5,-.18),
      pose(1.63,[.034,-.03,-.05],.15,.21,.14,.59,.19),
      pose(1.85,[0,0,0],.03,.02,0,.03,0)]),
    hold:false,fadeIn:.12,fadeOut:.12,
  },
};

const p = new Vector3(), at = new Vector3();

/** Lay the pocket's moving outer leaf over the baked leather for the take.
 * It rides the same swaying barrel as the pocket. */
export class Deed {
  readonly flap: Mesh;
  readonly paper: Mesh;
  readonly mark: {x:number; y:number; z:number; yaw:number};
  private left = {point:new Vector3(),wrist:false};
  private right = {point:new Vector3(),wrist:false};
  constructor(private h:Humanoid, horse:Object3D, side:number) {
    const s = side < 0 ? -1 : 1;
    const body = horse.getObjectByName('body');
    const old = body && !horse.getObjectByName('bight');
    const z = old ? -.4 : -.336;
    horse.localToWorld(at.set(.92*s,0,z));
    horse.localToWorld(p.set(0,0,z)).sub(at);
    this.mark = {x:at.x,y:at.y,z:at.z,yaw:Math.atan2(p.x,p.z)};
    const leather = new MeshBuilder().box(0,-.074,0,.014,.153,.229,0x633421);
    for(const i of [-1,1]) {
      leather.box(.012*s,-.085,i*.062,.01,.177,.023,0x321d15);
      leather.box(.021*s,-.141,i*.062,.012,.032,.038,0xc7964e);
    }
    this.flap = new Mesh(leather.geometry(),makeLit({rim:.15}));
    this.flap.name = 'deed-flap';
    this.flap.position.set((old ? .37 : .424)*s,1.445-(body ? 1.2 : 0),z+(body ? .1 : 0));
    (body ?? horse).add(this.flap);
    const sheet = new MeshBuilder().box(.085,.064,0,.18,.139,.005,0xf2dbac);
    for (const dir of [-1,1]) {
      for (let i=0;i<4;i++) sheet.box(.083,.108-i*.017,dir*.003,.124-i*.009,.004,.002,0x77462b);
      sheet.box(.146,.023,dir*.004,.028,.026,.005,0xa13b23);
    }
    this.paper = new Mesh(sheet.geometry(),makeLit({rim:.12}));
    this.paper.name='lazy-k-deed';
    this.paper.visible=false;
    h.root.add(this.paper);
  }

  hands(t:number) {
    const {h,flap,paper}=this;
    const side = Math.sign(flap.position.x);
    const open=ease(t,.33,.68)*(1-ease(t,1,1.28));
    flap.rotation.z=side*(.08+open*2.04);
    const grip=this.left.point;
    flap.localToWorld(grip.set(.016*side,-.138,.063*side));
    grip.lerp(h.sockets.handL.getWorldPosition(p),1-ease(t,.02,.33)*(1-ease(t,1.17,1.51)));
    if(t<1.51) holdPoint(h,'L',this.left);

    const take=this.right.point;
    flap.parent!.localToWorld(take.copy(flap.position).add(p.set(.038*side,.018,-.066*side)));
    take.lerp(h.root.localToWorld(p.set(-.17,1.54,.31)),ease(t,.88,1.1));
    take.lerp(h.root.localToWorld(p.set(-.15,1.29,.34)),ease(t,1.1,1.29));
    take.lerp(h.root.localToWorld(p.set(.077,1.36,.172)),ease(t,1.43,1.65));
    take.lerp(h.sockets.handR.getWorldPosition(p),1-ease(t,.41,.84)*(1-ease(t,1.68,1.85)));
    if(t>.41) holdPoint(h,'R',this.right);
    paper.visible=t>=.85 && t<1.7;
    if(paper.visible){
      paper.position.copy(h.root.worldToLocal(h.sockets.handR.getWorldPosition(p)));
      paper.rotation.set(.54*ease(t,1.01,1.28),-.36,-.17+.36*ease(t,1.43,1.67));
      paper.scale.y=ease(t,.85,1.1)*(1-ease(t,1.55,1.7));
      paper.scale.x=1-.88*ease(t,1.47,1.7);
    }
  }

  end() { disposeTree(this.flap); disposeTree(this.paper); }
}
