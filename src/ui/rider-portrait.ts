import * as THREE from 'three/webgpu';
import { float, renderOutput, select, texture, vec4, vertexIndex } from 'three/tsl';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Game } from '../game/game';
import type { Rig } from '../chars/rig';
import type { EquipSlot } from '../game/rules/inventory';
import { retire } from '../render/dispose';
import { dressPortrait } from './portrait-kit';

// Pose copies of the two live rigs. Geometry, textures, kit and shaders belong
// to the game. A paused attack, fall or ride must not pose the portrait.
function stand(model: { root: THREE.Group; rig: Rig }, x: number, z: number, yaw: number) {
  const copy = clone(model.root) as THREE.Group;
  copy.visible = true;
  copy.position.set(x, 0, z);
  copy.rotation.set(0, yaw, 0);
  const bones: Record<string, THREE.Bone> = {};
  copy.traverse(node => {
    if (!(node instanceof THREE.Bone)) return;
    const i = model.rig.index[node.name];
    if (i === undefined) return;
    bones[node.name] = node;
    node.position.copy(model.rig.rest[i]!);
    node.rotation.set(0, 0, 0, 'ZXY');
  });
  return { copy, bones };
}

export class RiderPortrait {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-2, 2, 1, -1, .1, 20);
  private observer: ResizeObserver;
  private target?: THREE.CanvasTarget;
  /** Drawn here first, and then to the canvas in the screen's own colours. The renderer does the same by itself, but
   *  writes the program of that second step only as it draws: 230 ms. */
  private plate?: THREE.RenderTarget;
  private print?: THREE.QuadMesh;
  private ctx?: CanvasRenderingContext2D;
  private turn = 0;
  private riderYaw = .32;
  private t = 0;
  private wait = 0;
  private dirty = true;
  private clothes?: THREE.Mesh;
  private drawnClothes?: THREE.BufferGeometry;
  private sized = false;
  private gone = false;
  /** Its programs: not asked for, being made, made. Lamps of its own, so none of the game's will do. */
  private made: 0 | 1 | 2 = 0;
  /** Set while they are being made: what it is made of is let go of after that. */
  private making?: Promise<void>;
  /** There is a picture on the canvas: it comes up over the still print behind it (panels.css). */
  get painted(): boolean {
    return this.canvas.classList.contains('painted');
  }
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private rider: ReturnType<typeof stand>;
  private mare: ReturnType<typeof stand>;
  private undress: () => void;
  private shadow = new THREE.CircleGeometry(1, 32);
  private shade = new THREE.MeshBasicMaterial({ color: 0x392214, transparent: true, opacity: .45 });
  private viewport = new THREE.Vector4();

  constructor(private g: Game, readonly canvas: HTMLCanvasElement) {
    const { scene, camera } = this;
    this.rider = stand(g.player.human, -.58, .5, .32);
    this.mare = stand(g.horse.body, .48, -.25, -.54);
    const b = this.rider.bones;
    b.armL!.rotation.z = .16;
    b.armR!.rotation.z = -.16;
    b.foreL!.rotation.x = -.21;
    b.foreR!.rotation.x = -.13;
    b.thighL!.rotation.z = .09;
    b.thighR!.rotation.z = -.09;
    const slot = canvas.dataset.slot as EquipSlot | undefined;
    this.undress = dressPortrait(g.player.human, this.rider.copy, b, g.state.save, slot, canvas.dataset.preview);
    this.clothes = this.rider.copy.children.find((o): o is THREE.Mesh =>
      o instanceof THREE.Mesh && o.name.endsWith('.mid.wear'));
    if (slot === 'boots') this.riderYaw = .8;
    if (slot === 'ranged' || slot === 'ranged2') this.riderYaw = -.04;
    scene.add(this.mare.copy, this.rider.copy);
    scene.background = new THREE.Color(0xeabd83);
    scene.add(new THREE.HemisphereLight(0xfff1de, 0xffd0a1, 2.1));
    const key = new THREE.DirectionalLight(0xffedce, 3.4);
    key.position.set(-4, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffd097, 2.6);
    rim.position.set(2, 3, -4);
    scene.add(rim);
    camera.position.set(0, 1.64, 6);
    camera.lookAt(0, .97, 0);
    for (const m of [this.rider, this.mare]) {
      const blob = new THREE.Mesh(this.shadow, this.shade);
      blob.rotation.x = -Math.PI / 2;
      blob.scale.set(.46, m === this.mare ? 1.15 : .36, 1);
      m.copy.add(blob);
    }
    if (g.gfx.stat.backend === 'webgpu') {
      const { renderer } = g.gfx;
      this.target = new THREE.CanvasTarget(canvas);
      this.plate = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, samples: renderer.samples });
      const ink = new THREE.NodeMaterial();
      ink.name = 'portrait print';
      ink.fragmentNode = renderOutput(texture(this.plate.texture), renderer.toneMapping, renderer.outputColorSpace);
      // (`QuadMesh.render` lends this to its material for the length of the draw: a program made before it is another one)
      ink.vertexNode = vec4(select(vertexIndex.equal(2), float(3), float(-1)), select(vertexIndex.equal(0), float(3), float(-1)), 0, 1);
      this.print = new THREE.QuadMesh(ink);
    } else this.ctx = canvas.getContext('2d')!;
    this.observer = new ResizeObserver(entries => {
      const { width, height } = entries[0]!.contentRect;
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio, 800 / width, 660 / height);
      const w = Math.round(width * scale), h = Math.round(height * scale);
      // Three listens for depth-buffer resize only on the current target.
      if (this.target) {
        const renderer = g.gfx.renderer;
        const prev = renderer.getCanvasTarget();
        renderer.setCanvasTarget(this.target);
        try { this.target.setSize(w, h, false); }
        finally { renderer.setCanvasTarget(prev); }
        this.plate!.setSize(w, h);
      } else { canvas.width = w; canvas.height = h; }
      this.sized = true;
      // The taller desktop frame is width-limited. Keep a hand of room
      // for the brim and the boots in the wider phone frame.
      const half = Math.max(1.10, 1.10 * height / width);
      camera.top = half;
      camera.bottom = -half;
      camera.right = half * width / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      this.dirty = true;
    });
    this.observer.observe(canvas);
    let x = 0, moved = 0;
    canvas.onpointerdown = e => { moved = 0; x = e.clientX; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      moved += Math.abs(e.clientX - x);
      this.turn += (e.clientX - x) * .016;
      x = e.clientX;
      this.dirty = true;
    };
    canvas.parentElement!.onclick = e => {
      if (e.detail && moved > 4) return;
      this.turn += Math.PI / 4;
      this.dirty = true;
    };
  }

  get ready(): boolean {
    return this.made === 2;
  }

  draw(dt: number): void {
    if (!this.sized || this.made === 1) return;
    // A new wardrobe can arrive after the still portrait was painted.
    if (this.clothes && this.drawnClothes !== this.clothes.geometry) {
      this.drawnClothes = this.clothes.geometry;
      this.dirty = true;
    }
    if (!this.reduced.matches) this.t += dt;
    if (!this.dirty && (this.reduced.matches || (this.wait -= dt) > 0)) return;
    this.wait = .05;
    this.dirty = false;
    const { scene, camera, rider, mare, t } = this;
    rider.copy.rotation.y = this.riderYaw + this.turn;
    mare.copy.rotation.y = -.54 + this.turn;
    // Broadside the muzzle extends past the saddle by a full yard. Ease
    // both figures inward at the edge without changing the rider's scale.
    const side = Math.sin(mare.copy.rotation.y);
    const reach = (side > 0 ? 1.36 : 1.08) * Math.abs(side) + .12;
    const shift = Math.max(0, .48 + reach - camera.right);
    mare.copy.position.x = .48 - shift;
    rider.copy.position.x = Math.max(.59 - camera.right, -.58 - shift * .35);
    rider.bones.chest!.rotation.x = Math.sin(t * 2) * .018;
    rider.bones.head!.rotation.y = -.23 + Math.sin(t * .84) * .17;
    mare.bones.neck1!.rotation.x = .09 + Math.sin(t * 1.4) * .06;
    mare.bones.head!.rotation.y = .33 + Math.sin(t * .65) * .24;
    mare.bones.tail1!.rotation.z = Math.sin(t * 2.4) * .16;
    const renderer = this.g.gfx.renderer;
    if (this.target) {
      const print = this.print!;
      if (this.made === 2) {
        this.on(this.plate!, () => renderer.render(scene, camera));
        this.on(null, () => renderer.render(print, print.camera));
        this.canvas.classList.add('painted');
      } else {
        // (seven of them: drawn at once, the picture stood for up to three seconds)
        this.made = 1;
        this.dirty = true;
        const done = () => { this.made = 2; };
        this.making = this.on(this.plate!, () => renderer.compileAsync(scene, camera))
          .then(() => (this.gone ? undefined : this.on(null, () => renderer.compileAsync(print, print.camera))))
          .then(done, done);
      }
    } else {
      // WebGL can only draw to its original canvas. Copy the small viewport
      // before the main render replaces it, in this same animation frame.
      const src = renderer.domElement;
      const { width, height } = this.canvas;
      const k = Math.min(1, src.width / width, src.height / height);
      const w = Math.floor(k * width), h = Math.floor(k * height);
      renderer.getViewport(this.viewport);
      renderer.setViewport(0, 0, w / renderer.getPixelRatio(), h / renderer.getPixelRatio());
      try {
        renderer.render(scene, camera);
        this.ctx!.drawImage(src, 0, 0, w, h, 0, 0, width, height);
        this.canvas.classList.add('painted');
      } finally { renderer.setViewport(this.viewport); }
    }
  }

  /** Something done with the renderer on the plate, or on the canvas (null), and the renderer as it was after. */
  private on<T>(plate: THREE.RenderTarget | null, act: () => T): T {
    const { renderer } = this.g.gfx;
    const was = renderer.getCanvasTarget(), to = renderer.getRenderTarget(), { toneMapping, outputColorSpace } = renderer;
    renderer.setCanvasTarget(this.target!);
    renderer.setRenderTarget(plate);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.ColorManagement.workingColorSpace;
    try { return act(); }
    finally {
      renderer.toneMapping = toneMapping;
      renderer.outputColorSpace = outputColorSpace;
      renderer.setRenderTarget(to);
      renderer.setCanvasTarget(was);
    }
  }

  dispose(): void {
    this.gone = true;
    this.observer.disconnect();
    const free = () => {
      this.undress();
      this.target?.dispose();
      this.plate?.dispose();
      (this.print?.material as THREE.Material | undefined)?.dispose();
      retire(this.scene);
      this.scene.traverse(o => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
      this.shade.dispose();
      this.shadow.dispose();
    };
    // (closed while its programs are being made: they are still asking for its canvas)
    if (this.made === 1) void this.making!.then(free);
    else free();
    if (this.canvas.parentElement) this.canvas.parentElement.onclick = null;
    this.canvas.onpointerdown = this.canvas.onpointermove = null;
  }
}
