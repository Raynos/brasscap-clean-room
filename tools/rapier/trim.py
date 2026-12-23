"""Build the Brasscap subset of the Rapier js-v0.21.0 bindings (Apache-2.0).

The line ranges refer to the exact upstream commit verified by build.sh.
No solver code or implementation of a game call is changed.
"""
from pathlib import Path
import shutil


root = Path('tmp/rapier-min')
root.mkdir(exist_ok=True)
src = root / 'src'
shutil.copytree('tmp/rapier-js/bindings/typescript/src', src, dirs_exist_ok=True)
for file in ('Cargo.toml', 'Cargo.lock'):
    shutil.copyfile(Path('tools/rapier') / file, root / file)


def omit(file, *ranges):
    path = src / file
    lines = enumerate(path.read_text().splitlines(True), 1)
    path.write_text(''.join(line for i, line in lines if not any(a <= i <= b for a, b in ranges)))


# Imports, FEM parameters, soft mesh construction and tear events.
omit('lib.rs', (12, 13))
omit('dynamics/integration_parameters.rs', (1, 1), (55, 124))
omit('geometry/collider_set.rs', (190, 270), (421, 549))
collider = src / 'geometry/collider_set.rs'
collider.write_text(collider.read_text().replace(', RawSoftMeshBindingMode', '')
                    .replace('use rapier::dynamics::SoftMeshBinding;', ''))
omit('pipeline/event_queue.rs', (1, 1), (152, 159))
(src / 'control/mod.rs').write_text(
    'pub use self::character_controller::RawKinematicCharacterController;\nmod character_controller;\n'
)
modules = src / 'dynamics/mod.rs'
skip = {'mod impulse_joint;', 'mod multibody_joint;', 'mod joint;', 'pub use self::joint::*;'}
modules.write_text(''.join(line for line in modules.read_text().splitlines(True) if line.strip() not in skip))

# World.step needs real sets even when they are empty. Removing a rigid body
# also asks the joint sets to enumerate their members.
for name in ['soft_body', 'impulse_joint', 'multibody_joint']:
    cls = ''.join(x.capitalize() for x in name.split('_')) + 'Set'
    path = src / 'dynamics' / (name + ('_set' if name != 'soft_body' else '') + '.rs')
    code = f"""use wasm_bindgen::prelude::*;
use rapier::dynamics::{cls};
#[wasm_bindgen]
pub struct Raw{cls}(pub(crate) {cls});
#[wasm_bindgen]
impl Raw{cls} {{
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {{ Self({cls}::new()) }}
"""
    if name != 'soft_body':
        old = path.read_text()
        code = 'use crate::utils::{self, FlatHandle};\n' + code
        code += old[old.index('    pub fn contains('):].rsplit('}', 1)[0]
    path.write_text(code + '}\n')

# The JS World always constructs and frees both pipelines.
for name, cls in [('debug_render_pipeline', 'RawDebugRenderPipeline'),
                  ('serialization_pipeline', 'RawSerializationPipeline')]:
    (src / 'pipeline' / (name + '.rs')).write_text(f"""use wasm_bindgen::prelude::*;
#[wasm_bindgen]
pub struct {cls};
#[wasm_bindgen]
impl {cls} {{
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {{ Self }}
}}
""")
