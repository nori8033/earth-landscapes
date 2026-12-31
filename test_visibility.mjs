import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { landscapeDepth, tiledMesh, trimLandscape } from './visibility.mjs'

const wall = [-5, -5, -10, 5, -5, -10, 0, 5, -10]
const behind = [-1, -1, -20, 1, -1, -20, 0, 1, -20]

test('fixed-eye occlusion only rejects fully covered triangles in each compass direction', () => {
  for (let rotation = 0; rotation < 4; rotation++) {
    const turn = (coords) =>
      coords.flatMap((v, i) => {
        if (i % 3) return []
        return new T.Vector3(...coords.slice(i, i + 3))
          .applyAxisAngle(new T.Vector3(0, 1, 0), (rotation * Math.PI) / 2)
          .toArray()
      })
    const depth = landscapeDepth(128)
    depth(true, ...turn(wall))
    assert.equal(depth(false, ...turn(behind)), true)
    assert.equal(depth(false, ...turn(wall)), false)
    assert.equal(depth(false, ...turn(behind.map((x) => x * 0.25))), false)
    assert.equal(depth(false, ...turn(behind.map((x) => -x))), false)
    assert.equal(depth(false, ...turn([...behind.slice(0, 6), 0, 10.001, -20])), false)
    assert.equal(depth(false, ...turn([...behind.slice(0, 6), 50, 0, -20])), false)
  }
})

test('shadow and standalone geometry stay intact when trimming the landscape', () => {
  const scene = new T.Scene()
  const mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial())
  const original = mesh.geometry
  original.setAttribute('position', new T.Float32BufferAttribute([...wall, ...behind], 3))
  mesh.userData.modelId = 'station'
  mesh.castShadow = true
  scene.add(mesh)
  const camera = new T.OrthographicCamera()
  trimLandscape(scene, camera, T)
  assert.deepEqual([...mesh.geometry.index.array], [0, 1, 2])
  assert.equal(mesh.castShadow, false)
  const caster = scene.children.find((m) => m.castShadow)
  assert.equal(caster.geometry, original)
  assert.equal(caster.geometry.attributes.position.count, 6)
  assert.equal(caster.layers.test(camera.layers), true)
  assert.equal(caster.layers.test(new T.PerspectiveCamera().layers), false)
})

test('spatial batches keep every triangle and include vertices outside the starting tile', () => {
  for (const indexed of [true, false]) {
    const parent = new T.Group()
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([...wall, ...behind], 3))
    if (indexed) g.setIndex([2, 1, 0, 5, 4, 3])
    tiledMesh(parent, g, new T.MeshBasicMaterial(), 8, true, T)
    assert.equal(parent.children.length, 2)
    assert.deepEqual(
      parent.children.flatMap((m) => [...m.geometry.index.array]),
      indexed ? [2, 1, 0, 5, 4, 3] : [0, 1, 2, 3, 4, 5],
    )
    for (const { geometry } of parent.children) {
      assert.equal(geometry.attributes.position, g.attributes.position)
      for (const i of geometry.index.array) {
        const p = new T.Vector3().fromBufferAttribute(g.attributes.position, i)
        assert.ok(geometry.boundingBox.containsPoint(p))
      }
    }
  }
})
