from pathlib import Path
p=Path('pages/faces/page.ts')
s=p.read_text().replace("import { darkPicture } from '../../src/look/dark';","import { dress, mesa } from './mesa';")
s=s.replace("const ask =", "mesa();\nconst ask =").replace("bare: ask.has('bare')","worn:true, bare: ask.has('bare')").replace("scene.add(person.group);","await dress(person,ask.has('far')); scene.add(person.group);")
s=s[:s.index("  const dark =")]+"  const dark = null;\n"+s[s.index("  const draw ="):]
s=s[:s.index("(ask.has('body') ?")]+"open().catch((e:Error)=>{ console.error(e); document.body.dataset.fail=e.message; });\n"
s=s.replace("1.25), roll", "1.55), roll").replace("y: -.03, fov","y: -.052, fov")
p.write_text(s)
p=Path('src/faces/light.ts')
s=p.read_text().replace("this.scene.backgroundNode = behind(rig.behind);","this.scene.backgroundNode = null; this.scene.background = (rig as any).plate;")
p.write_text(s)
