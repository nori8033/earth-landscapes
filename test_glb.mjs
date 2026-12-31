import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { decodeModel, modelOf } from './glb.mjs'
import { grounds } from './grounds.mjs'

// A file as a 3D editor writes it: indexed, moved and mirrored by its node.
function sample() {
  const position = new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0])
  const index = new Uint16Array([0, 1, 2, 0])
  const bin = Buffer.concat([Buffer.from(position.buffer), Buffer.from(index.buffer)])
  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'editor' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ translation: [10, 0, 0], children: [1] }, { mesh: 0, scale: [-1, 1, 1] }],
    meshes: [{ primitives: [0, 1].map((material) => ({ attributes: { POSITION: 0 }, indices: 1, material })) }],
    materials: [{ name: 'glass.001' }, { name: 'My paint', pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 6 },
    ],
    buffers: [{ byteLength: bin.length }],
  })
  const text = Buffer.from(json + ' '.repeat((4 - (json.length % 4)) % 4))
  const file = Buffer.alloc(28 + text.length + bin.length)
  file.writeUInt32LE(0x46546c67, 0)
  file.writeUInt32LE(2, 4)
  file.writeUInt32LE(file.length, 8)
  file.writeUInt32LE(text.length, 12)
  file.writeUInt32LE(0x4e4f534a, 16)
  text.copy(file, 20)
  file.writeUInt32LE(bin.length, 20 + text.length)
  file.writeUInt32LE(0x004e4942, 24 + text.length)
  bin.copy(file, 28 + text.length)
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
}

test('A GLB from another tool keeps its placement, facing and finishes', () => {
  const model = decodeModel(sample())
  assert.deepEqual(model.meshes.map((m) => m.name), ['glass', 'ff0000'])
  // Mirroring would turn the face away; the corner order is swapped back.
  assert.deepEqual([...model.meshes[0].position], [10, 0, 0, 10, 2, 0, 8, 0, 0])
  const group = grounds({
    scene: new T.Scene(),
    angle: 0,
    depth: 0,
    model: modelOf(model),
    surface: () => new T.MeshBasicMaterial(),
  })
  const glass = group.getObjectByName('glass').geometry
  assert.equal(glass.attributes.pane.count, 3)
  assert.equal(glass.attributes.normal.getZ(0), 1)
  assert.equal(glass.userData.bulky.length, 3)
})
