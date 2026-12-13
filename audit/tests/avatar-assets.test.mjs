import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const name of ['doctor_male_ready', 'doctor_female_long_hair']) {
  test(`${name} has embedded textures, valid vertex colors and a moving speech shape`, () => {
    const file = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    assert.equal(file.readUInt32LE(8), file.length);
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    assert.ok(gltf.images.length && gltf.images.every(image => Number.isInteger(image.bufferView)));
    let speechShape = false;
    for (const mesh of gltf.meshes) {
      const index = mesh.extras?.targetNames?.indexOf('viseme_aa');
      for (const primitive of mesh.primitives) {
        const position = gltf.accessors[primitive.targets?.[index]?.POSITION];
        if (position?.min[1] < -0.01) speechShape = true;
        for (const [semantic, id] of Object.entries(primitive.attributes)) {
          const attr = gltf.accessors[id];
          if (semantic.startsWith('COLOR_') && attr.componentType !== 5126) {
            assert.equal(attr.normalized, true, `${mesh.name} ${semantic} must be normalized`);
          }
        }
      }
    }
    assert.ok(speechShape, 'the jaw should visibly lower when speaking');
  });
}
