// The waiting crowd belongs to the quest. The scene borrows the passengers,
// including Sam on the step, so the last shot carries over into play.
import { Group, Mesh, Vector3 } from 'three';
import { clearView } from '../chars/folk/still';
import { lookFor } from '../chars/looks';
import { crossing } from '../game/boarding-logic';
import type { Game } from '../game/game';
import { UNDERHALT_STRIP } from '../game/rpg/logic';
import { disposeTree } from '../render/dispose';
import { setPoints } from '../world/underhalt-points';
import { Cast, type Actor } from './actors';
import { SAM_ABOARD } from './drifters';
import { BOXES, COACH, SAM, WAITING, WEN } from './passengers';
import { waitingPlaces } from './platform';
import { group } from './props/passenger';
import { coachRoom, type CoachRoom } from './sets/nine';
import { atDoor, onStep } from './step';
import { DECK, station } from './underhalt';
import { Carriers } from './waiting';

export function coachPlaces(room: CoachRoom) {
  const places = room.seats.map(p => ({ at: new Vector3(p.x, p.y - 0.46, p.z), yaw: p.yaw, seat: 0.46 }));
  // Three beyond each end of the bench, six in the aisle.
  for (const side of [-1, 1]) {
    for (const [x, z] of [[-0.78, 3.34], [0.91, 3.57], [0.18, 4.23]] as const) {
      places.push({ at: new Vector3(x, 1.2, side * z), yaw: -Math.sign(x) * 1.26, seat: 0 });
    }
  }
  for (let i = 0; i < 6; i++) {
    const sign = i % 2 ? 1 : -1;
    places.push({ at: new Vector3(0.082 * sign, 1.2, (i - 2.5) * 0.88), yaw: sign * 1.71, seat: 0 });
  }
  return places;
}

/** She has the coach up: eleven at the windows of its left side with their hands on the frames, ten at their backs. */
export function windowPlaces() {
  return Array.from({ length: 21 }, (_, i) => {
    const near = i < 11;
    const z = near ? (i - 5) * 0.86 : (i - 15.5) * 0.92;
    return { at: new Vector3(near ? 0.93 : 0.36, 1.2, z), yaw: Math.PI / 2 + 0.22 * Math.sin(i * 2.1), seat: 0, fine: near, turn: 0.35 * Math.sin(i * 1.7), ...(near && i % 3 !== 1 ? { wave: i % 2 ? 'L' as const : 'R' as const } : {}) };
  });
}

const _him = new Vector3();

export class Passengers {
  private readonly cast: Cast;
  readonly sam: Actor;
  readonly wen: Actor;
  readonly inside: Mesh[] = [];
  private readonly seated: Mesh;
  private readonly pressed: Mesh;
  private readonly room: CoachRoom;
  private readonly coach: Group;
  pull = 0;
  helping = false;
  travelling = false;
  constructor(g: Game) {
    const cars = g.train.vehicles, coach = cars[4]!;
    this.coach = coach.node;
    this.room = coachRoom(coach.model)!;
    this.room.setState('free');
    const seats = group(COACH, coachPlaces(this.room));
    coach.node.add(seats);
    this.pressed = group(COACH, windowPlaces());
    this.pressed.visible = false;
    coach.node.add(this.pressed);
    this.inside.push((this.seated = seats), this.pressed);
    for (const [i, car] of [2, 5].entries()) {
      // Ten more in each box are invisible from outside it.
      const door = group(BOXES[i]!.slice(0, 3), [-0.51, 0.2, 0.91].map((z, j) =>
        ({ at: new Vector3(j === 1 ? 0.82 : 1.12, 1.17, z), yaw: 1.28 + j * 0.33, seat: 0 })));
      cars[car]!.node.add(door);
      this.inside.push(door);
    }
    this.cast = new Cast(() => g.gfx);
    this.sam = this.cast.bring('sam', SAM_ABOARD, SAM.lamp, coach.node);
    this.wen = this.cast.bring('wen', lookFor('wen'), WEN.lamp, coach.node);
    onStep(this.sam, coach.node, this);
    atDoor(this.wen);
  }
  /** The train moves underneath the cut. Sam and Wen change floors
   * once, without asking for either actor a second time. */
  ashore(deck: Group | null): void {
    if (this.sam.root.parent === (deck ?? this.coach)) return;
    if (deck) {
      deck.add(this.sam.root, this.wen.root);
      this.sam.root.position.copy(station([5.6, 3.4, DECK]));
      this.wen.root.position.copy(station([1.5, 5.6, DECK]));
      this.sam.root.rotation.y = 2.74;
      this.wen.root.rotation.y = 1.57;
    } else {
      this.coach.add(this.sam.root, this.wen.root);
      this.sam.at(1.07, 1.19, 5.81, 1.02);
      this.wen.at(-0.61, 1.19, 5.69, 1.21);
    }
  }
  /** Where the twenty-one are: on the benches, or at the windows. */
  lifted(up: boolean): void {
    this.seated.visible = !up;
    this.pressed.visible = up;
  }
  update(dt: number, close = false): void {
    for (const a of [this.sam, this.wen]) {
      const h = a.human;
      if ('pin' in h) h.pin = this.travelling || a === this.wen ? 'far' : close ? 'near' : 'mid';
    }
    this.cast.update(dt);
  }
  dispose(): void {
    this.cast.clear();
    this.inside.forEach(m => disposeTree(m));
    this.room.setState('empty');
  }
}

export class Platform {
  readonly root = new Group();
  readonly far = group(WAITING, waitingPlaces());
  readonly carriers: Carriers;
  constructor(g: Game) {
    g.gfx.scene.add(this.root);
    this.root.add(this.far);
    this.carriers = new Carriers(this.root);
  }
  dispose(): void {
    this.carriers.dispose();
    disposeTree(this.root);
  }
}

export class Boarding {
  private platform?: Platform;
  private passengers?: Passengers;
  private filming = false;
  private points?: boolean;
  /** Only the live completion of the switch objective requests a scene.
   * A save at the following step already has the 48 aboard. */
  pending = false;
  /** The names are read out: whoever was in the cars stands on the platform now, whatever the quest says. */
  ashore = false;
  constructor(private readonly g: Game) {}

  take(): { platform: Platform; riders: Passengers } {
    this.filming = true;
    this.pending = false;
    this.platform ??= new Platform(this.g);
    this.passengers ??= new Passengers(this.g);
    for (const m of this.passengers.inside) clearView(m, null);
    this.passengers.lifted(false);
    return { platform: this.platform, riders: this.passengers };
  }

  release(): void {
    this.passengers?.ashore(null);
    this.filming = false;
    this.points = undefined;
    this.update(0);
  }

  private clearDeck(): void {
    this.platform?.dispose();
    this.platform = undefined;
  }

  update(dt: number): void {
    if (this.filming) return;
    const g = this.g, step = this.ashore ? 'halt' : crossing(g.state.save.quests);
    const green = step === 'hand' || step === 'aboard' || step === 'halt';
    if (this.points !== green && g.world?.dresser) {
      setPoints(g.world.dresser.hinges, green ? 1 : 0);
      this.points = green;
    }
    if (step !== 'hand') this.pending = false;
    if (step === 'platform' && g.player.pos.distanceToSquared(landing) < 100 ** 2) {
      this.platform ??= new Platform(g);
      this.platform.carriers.update(dt);
    } else if (this.platform) this.clearDeck();

    if (step === 'hand' || step === 'aboard') {
      const p = this.passengers ??= new Passengers(g);
      p.travelling = step === 'aboard';
      p.helping = false;
      p.pull = 0;
      p.sam.root.visible = p.wen.root.visible = true;
      for (const m of p.inside) m.visible = true;
      p.lifted(!!g.queen?.hasCoach);
      for (const m of p.inside) clearView(m, g.gfx.camera.position, _him.copy(g.player.pos).setY(g.player.pos.y + 1.4));
      p.update(dt);
    } else if (this.passengers) {
      this.passengers.dispose();
      this.passengers = undefined;
    }
  }
}

const landing = new Vector3().copy(UNDERHALT_STRIP);
