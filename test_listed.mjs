import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { grounds } from './grounds.mjs'
import { applyEdits, listed, localFrame, picker } from './listed.mjs'

const layout = { lat: 35, lon: 136 }
const { degrees } = localFrame(layout)
// A square, given by its centre and side in metres east and south.
const square = (x, z, side) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => degrees(x + (i * side) / 2, z + (j * side) / 2))

async function build(data, loadModel) {
  const scene = await listed(layout, data, loadModel)
  const trees = []
  const group = grounds({
    scene: new T.Scene(),
    angle: 0,
    depth: 0,
    model: scene.model,
    plant: (...tree) => trees.push(tree),
    surface: () => new T.MeshBasicMaterial({ side: T.FrontSide }),
  })
  group.position.set(0, 0, 0)
  group.updateMatrixWorld()
  return { group, trees, level: scene.level }
}
function hit(group, from, to) {
  const origin = new T.Vector3(...from)
  const ray = new T.Raycaster(origin, new T.Vector3(...to).sub(origin).normalize())
  return ray.intersectObjects(group.children)[0]
}

test('Walls and roofs face outwards, also around a courtyard', async () => {
  const { group } = await build({
    items: [{ id: 'a', type: 'building', height: 10, windows: false, footprint: square(0, -50, 20), holes: [square(0, -50, 6)] }],
  })
  // From outside on all four sides, from above, and from inside the courtyard.
  for (const [from, to] of [
    [[0, 5, 0], [0, 5, -50]],
    [[0, 5, -100], [0, 5, -50]],
    [[-50, 5, -50], [0, 5, -50]],
    [[50, 5, -50], [0, 5, -50]],
    [[6, 40, -44], [6, 0, -44]],
    [[0, 5, -50], [10, 5, -50]],
  ])
    assert.ok(hit(group, from, to), `nothing seen from ${from} towards ${to}`)
  assert.equal(hit(group, [0, 40, -50], [0, 0, -50]).object.name, 'grass', 'The courtyard is open')
})

test('Objects stand on the terrain, and a wood is planted the same way each time', async () => {
  // A plane rising one metre in ten towards the north.
  const bounds = [...degrees(-1000, 1000), ...degrees(1000, -1000)]
  const rows = Array.from({ length: 3 }, (_, i) => Array(3).fill(200 - 100 * i))
  const data = {
    terrain: [{ bounds, rows }],
    items: [{ id: 'w', type: 'wood', height: 9, area: square(0, -80, 40) }],
  }
  const first = await build(data),
    second = await build(data)
  assert.ok(Math.abs(first.level(0, -100) - 10) < 0.05)
  assert.ok(first.trees.length > 15)
  assert.deepEqual(first.trees, second.trees)
  assert.ok(first.trees.every(([x, z]) => Math.abs(x) <= 20 && z >= -100 && z <= -60))
})

test('A model file is turned and set down at its coordinates', async () => {
  const position = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
  const load = async () => ({ meshes: [{ name: 'brick', position }] })
  const { group } = await build(
    { items: [{ id: 'm', type: 'model', model: 'x.glb', at: degrees(30, -40), rotation: 90, scale: 2 }] },
    load,
  )
  const box = new T.Box3().setFromObject(group.getObjectByName('brick'))
  for (const [value, expected] of [[box.min.x, 30], [box.min.z, -42], [box.max.z, -40], [box.max.y - box.min.y, 2]])
    assert.ok(Math.abs(value - expected) < 0.01, `${value} != ${expected}`)
})

test('A repeated id or an unknown type is reported', async () => {
  const tree = { id: 't', type: 'tree', at: degrees(0, -20) }
  await assert.rejects(build({ items: [tree, tree] }), /repeated id "t"/)
  await assert.rejects(build({ items: [{ id: 'u', type: 'statue' }] }), /unknown type "statue"/)
})

test('Edits hide, change, move, add and replace objects', () => {
  const items = [
    { id: 'a', type: 'building', height: 10, footprint: square(0, -50, 20) },
    { id: 'b', type: 'building', height: 10, footprint: square(50, 0, 20) },
    { id: 'c', type: 'tree', at: degrees(0, -20) },
    { id: 'd', type: 'wood', area: square(0, 80, 40), holes: [square(0, 80, 10)] },
  ]
  const before = JSON.stringify(items)
  const { items: out, warnings } = applyEdits(items, [
    { op: 'set', id: 'a', height: 31, note: 'taller' },
    { op: 'replace', id: 'b', model: 'x.glb', rotation: 90 },
    { op: 'hide', id: 'c' },
    { op: 'move', id: 'd', at: degrees(100, 80) },
    { op: 'add', id: 'user:1', type: 'tree', at: degrees(10, -10), height: 12 },
    { op: 'set', id: 'gone', height: 5, note: 'shed' },
  ])
  const byId = Object.fromEntries(out.map((i) => [i.id, i]))
  assert.deepEqual(Object.keys(byId), ['a', 'b', 'd', 'user:1'])
  assert.equal(byId.a.height, 31)
  assert.equal(byId.b.type, 'model')
  assert.deepEqual(byId.b.at.map((v) => v.toFixed(6)), degrees(50, 0).map((v) => v.toFixed(6)))
  for (const points of [byId.d.area, byId.d.holes[0]]) {
    const [, lon] = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
    assert.ok(Math.abs(lon - degrees(100, 80)[1]) < 1e-9)
  }
  assert.deepEqual(warnings, ['edits.json: no object "gone" to set (shed)'])
  assert.equal(JSON.stringify(items), before, 'The generated list is left as it was')
  assert.throws(() => applyEdits(items, [{ op: 'remove', id: 'a' }]), /unknown op "remove"/)
  assert.throws(() => applyEdits(items, [{ op: 'add', id: 'a', type: 'tree' }]), /repeated id "a"/)
})

test('The picker names what is straight ahead and where', async () => {
  const data = {
    items: [
      { id: 'near', type: 'building', height: 10, footprint: square(0, -50, 20) },
      { id: 'far', type: 'building', height: 80, footprint: square(0, -200, 20) },
      { id: 'pond', type: 'water', area: square(60, 0, 40) },
      { id: 'oak', type: 'tree', at: degrees(-30, 0), height: 10 },
      { id: 'box', type: 'model', model: 'x.glb', at: degrees(0, 80), rotation: 45, scale: 4 },
    ],
  }
  const position = new Float32Array([-1, 0, -1, 1, 2, 1, 1, 0, -1])
  const pick = await picker(layout, data, async () => ({ meshes: [{ name: 'brick', position }] }))
  const eye = [0, 1.7, 0]
  const see = (x, y, z) => pick(eye, [x, y - eye[1], z])
  assert.equal(see(0, 5, -40).item.id, 'near')
  assert.ok(Math.abs(see(0, 5, -40).distance - 40) < 1)
  assert.equal(see(0, 35, -140).item.id, 'far', 'Seen over the nearer building')
  assert.equal(see(-30, 6, 0).item.id, 'oak')
  assert.equal(see(0, 3, 76).item.id, 'box')
  assert.equal(see(60, 0, 0).item.id, 'pond')
  const ground = see(-10, 0, 10)
  assert.equal(ground.item, undefined)
  assert.deepEqual(ground.at.map((v) => v.toFixed(5)), degrees(-10, 10).map((v) => v.toFixed(5)))
  assert.equal(see(1, 10, 0), null, 'Open sky')
})
