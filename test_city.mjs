import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { test } from 'node:test'
import * as T from 'three/webgpu'
import { packCity, roofPlates, unpackCity, visibleCity } from './city-data.mjs'
import { grounds } from './grounds.mjs'
import { trimLandscape } from './visibility.mjs'

// Eighths of a metre: east, north, height; then the base and top of the block.
const wall = (y, half, top) => [-half, y, 0, half, y, 0, 0, y, top, 0, top]
const sample = () => {
  const bin = new Int32Array([...wall(800, 640, 4000), ...wall(4000, 80, 400), ...wall(-4000, 80, 400)])
  return { bin, grids: Float32Array.from({ length: 27 }, (_, i) => i * 0.37), kinds: new Uint8Array([1, 2, 8]) }
}

test('Prepared city data survives the round trip exactly', () => {
  const city = sample()
  const packed = packCity([city, city])
  const copy = unpackCity(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength))
  for (const part of [copy, copy.roofs])
    for (const key of ['bin', 'grids', 'kinds']) assert.deepEqual(part[key], city[key])
})

test('Only blocks completely behind others are left out', () => {
  const seen = visibleCity(sample(), [0, 1, 0])
  assert.deepEqual([...seen.kinds], [1, 8])
  assert.deepEqual([...seen.grids.slice(9)], [...sample().grids.slice(18)])
})

test('Installed viewpoint data is complete and keeps roofs in source order', async () => {
  const base = 'asset/landscape/JP/13101/'
  for (const id of ['L000001', 'L000002']) {
    const raw = gunzipSync(await readFile(base + id + '/city.bin.gz'))
    const city = unpackCity(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
    assert.ok(city.kinds.length > 40000 && city.kinds.length < 120000)
    assert.ok(city.kinds.every((k) => k >= 1 && k <= 8))
    assert.ok(city.grids.every(Number.isFinite))
    assert.equal(!!city.roofs, id === 'L000001')
    if (city.roofs) assert.equal(roofPlates(city.roofs).kinds.length, city.roofs.kinds.length)
  }
})

const build = (model, plainColor) =>
  grounds({ scene: new T.Scene(), angle: 0, depth: 0, model, plainColor, surface: () => new T.MeshBasicMaterial() })

test('Plain colours share a mesh without losing a vertex or their paint', () => {
  const model = ({ box }) => {
    box('ff0000', 0, 1, 0, 2, 2, 2)
    box('00ff00', 5, 1, 0, 0.1, 9, 0.1)
    box('paving', 0, 0, 0, 9, 0.1, 9)
  }
  const apart = build(model)
  const merged = build(model, (key) => (key === 'paving' ? null : key === 'ff0000' ? [1, 0, 0, 0] : [0, 1, 0, 0]))
  assert.deepEqual(merged.children.map((m) => m.name), ['plain', 'paving'])
  const positions = apart.children.slice(0, 2).flatMap((m) => [...m.geometry.attributes.position.array])
  const plain = merged.children[0].geometry
  assert.deepEqual([...plain.attributes.position.array], positions)
  assert.deepEqual([...plain.attributes.tone.array.slice(36 * 4, 36 * 4 + 4)], [0, 1, 0, 0])
  // The thin mast is left out of the wide shadow map, the block is not.
  assert.deepEqual([...plain.userData.bulky], Array.from({ length: 36 }, (_, i) => i))
})

test('Fine and wide shadow maps receive different casters', () => {
  const scene = new T.Scene()
  const group = build(({ box }) => {
    box('ff0000', 0, 1, -30, 2, 2, 2)
    for (let i = 0; i < 9; i++) box('ff0000', i, 1, -30, 0.1, 9, 0.1)
  })
  group.userData.modelId = 'B'
  scene.add(group)
  group.children[0].castShadow = true
  trimLandscape(scene, [], T)
  const casters = group.children.filter((m) => m.castShadow)
  const on = (layer) => {
    const layers = new T.Layers()
    layers.set(layer)
    return casters.filter((m) => m.layers.test(layers))
  }
  assert.equal(on(0).length, 0)
  assert.equal(on(2)[0].geometry.attributes.position.count, 360)
  assert.equal(on(3)[0].geometry.index.count, 36)
})
