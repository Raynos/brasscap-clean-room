// Portraits of the three drifters in the game. Start Vite, then run with
// BASE_URL and AGENT_BROWSER_SESSION set to a private server and browser.
import { browserUrl, closeSession, connect } from '../media/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const { BASE_URL: url, AGENT_BROWSER_SESSION: session } = process.env;
if (!session || !url) throw Error('Set BASE_URL and AGENT_BROWSER_SESSION');
const actors = ['courier', 'spike', 'survey'];
const only = process.argv[2];
if (only && !actors.includes(only)) throw Error('Choose courier, spike or survey');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const width = 960, height = 1200;

// Run on the people page. Keep the animation frozen after solving the arms.
// The camera sees the same sunlit side of Main Street in all three cards.
function pose(actor) {
  const { game: g, THREE: T } = window.__bc;
  const p = window.__people, f = p.folks[0], a = p.anims[0], b = f.rig.bones;
  const deg = Math.PI / 180;
  const neck = 3, headBone = 4, coatBack = 17; // src/chars/skeleton.ts
  const [turn, glance, chin, lift, distance] = [
    [-39, 31, -3, 1.394, 2.12], [26, -18, 0, 1.446, 1.88], [-43, 41, -2, 1.346, 2.09]
  ][actor];
  const from = -22;
  f.root.rotation.y = (from+turn)*deg;
  f.root.updateMatrixWorld(true);
  a.seed = [2.3, 4.5, 3.6][actor];
  const world = (x, y, z) => f.root.localToWorld(new T.Vector3(x, y, z));
  let handle;
  if (actor === 0) {
    const strap = new T.Object3D();
    strap.position.set(-.059, 1.369, .165);
    strap.rotation.z = .46;
    f.root.add(strap);
    a.grip('R', strap, .6);
    a.hold('L', world(.303, 1.063, -.014));
  } else if (actor === 1) {
    handle = new T.Object3D();
    handle.position.set(-.242, 1.453, .213);
    handle.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-.06, .59, -.805).normalize());
    f.root.add(handle);
    a.grip('R', handle, .12);
    a.hold('L', world(.174, 1.015, .146));
  } else {
    Object.assign(f.face.mood, { wide: .22, browUp: .07, smileL: .13 });
    const strap = new T.Object3D();
    strap.position.set(-.092, 1.258, .167);
    strap.rotation.z = .74;
    f.root.add(strap);
    a.grip('R', strap, .63);
  }
  for (let i = 0; i < 40; i++) p.step(1 / 60);
  if (actor === 2) {
    a.hold('L', world(.119, .987, .12));
    for (let i = 0; i < 6; i++) p.step(1 / 60);
  }
  const head = new T.Quaternion().setFromEuler(new T.Euler(chin*deg, (from+turn+glance)*deg, [-.035, .018, -.055][actor], 'YXZ'));
  b[headBone].quaternion.copy(b[neck].getWorldQuaternion(new T.Quaternion()).invert()).multiply(head);
  if (handle) {
    // The spare back panel carries the hammer. Transform its bind-pose
    // grip to the same point used by the hand's IK target.
    const hammer = b[coatBack];
    handle.updateWorldMatrix(true, false);
    const m = hammer.parent.matrixWorld.clone().invert().multiply(handle.matrixWorld);
    const [x, y, z] = f.parts.hammer;
    m.multiply(new T.Matrix4().makeTranslation(-x, -y, -z)).multiply(f.rig.skeleton.boneInverses[coatBack].clone().invert());
    m.decompose(hammer.position, hammer.quaternion, hammer.scale);
  }
  f.root.updateMatrixWorld(true);
  const at = f.root.position.clone();
  at.y += lift;
  const cam = g.gfx.camera;
  const rise = .115;
  g.fly = [at.x + distance*Math.sin(from*deg), at.y+rise, at.z+distance*Math.cos(from*deg),
    from-180, -Math.atan2(rise, distance)/deg, 33];
  cam.position.set(...g.fly.slice(0, 3));
  const gaze = cam.position.clone();
  gaze.y = f.eyes(new T.Vector3()).y+.02;
  for (let i = 0; i < 12; i++) f.update(1 / 60, cam, gaze);
  return f.level;
}

mkdirSync('.shots', {recursive:true});
mkdirSync('public/title', {recursive:true});
const page = await connect(browserUrl(session));
try {
  await page.viewport(width, height, 1);
  for (const [id, actor] of actors.entries()) {
    if (only && actor !== only) continue;
    const body = id === 0 ? 'drifter' : actor;
    const mood = id === 0 ? 'wry' : 'plain';
    // A low lamp on the street lights the eyes under the bowler.
    const fill = actor === 'survey' ? '&lamp=-.28,1.84,1.06,4' : '';
    await page.open(url+'?tier=desktop&new&peace&hand&oldbody&fly=226,30,66,0,0&light=sun&level=near&dist=2.02&spot=233,94&people='+body+'-h&mood='+mood+fill);
    const ready = 'window.__people?.ready && __people.folks[0].near==="here"';
    for (let i = 0; i < 300 && !await page.eval(ready); i++) await sleep(200);
    if (!await page.eval(ready)) throw Error('Missing near mesh for ' + body);
    console.log(actor, await page.eval('('+pose.toString()+')('+id+')'));
    await sleep(1250);
    const source = '.shots/'+actor+'-portrait.png';
    const dest = 'public/title/'+actor+'.webp';
    const snap = await page.send('Page.captureScreenshot', {format:'png'});
    writeFileSync(source, Buffer.from(snap.data, 'base64'));
    // Encode off to the side so a failed run leaves the previous card intact.
    let picture;
    for (let q = 91; q >= 55; q -= 3) {
      picture = execFileSync('magick', [source, '-resize', '480x600', '-strip', '-quality', String(q), 'webp:-']);
      if (picture.length <= 35000) break;
    }
    if (picture.length > 35000) throw Error(actor + ' portrait exceeds 35 kB');
    writeFileSync(dest, picture);
    console.log(dest, picture.length);
  }
} finally {
  page.close();
  await closeSession(session);
}
