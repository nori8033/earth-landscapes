import { kits, loadKit } from './tokyo-parts.mjs'
import { readFile } from 'node:fs/promises'
import { rooftop, roofline } from './kitanomaru.mjs'
import { trafficPhase, crossings } from './marunouchi-signals.mjs'
import { forecourt } from './marunouchi.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { forest } from './woodland.mjs'
import * as T from 'three/webgpu'
import { grounds } from './grounds.mjs'
import { surroundings } from './asset/building/JP/13101/B000004/surroundings.mjs'
import { loadModel, modelOf } from './glb.mjs'
import { level } from './yerkes.mjs'

// Kit parts which are built into a building's GLB file.
const inModels = 'station postal postalClock maruType hotelType shop kudanBay wardBay hallBay'.split(' ')
const bytes = async (path) => new Uint8Array(await readFile(path)).buffer
await Promise.all(Object.keys(kits).map((id) => loadKit(id, bytes)))
const building = async (path) => modelOf(await loadModel(path, bytes))
const observatory = await building('asset/building/US/WI/B000005')
const station = await building('asset/building/JP/13101/B000004')

test('The lawn meets the observer and the observatory terrace', () => {
  assert.equal(level(0, 17), 0)
  for (const [x, z] of [
    [-27, -49],
    [15, -31],
    [42, -27],
    [42, -71],
  ])
    assert.equal(level(x, z), 1.32)
})

test('Trees have reproducible, finite, textured geometry', () => {
  const grove = [
    [2, -36, 9, true],
    [11, 52, 20, true, false, true],
    [32, 46, 20, true, true],
    [-40, 70, 14, false],
  ]
  const { bark, canopy } = forest(grove, level)
  const other = forest(grove, level)
  for (const g of [bark, canopy]) {
    assert.ok(g.attributes.position.count > 0)
    for (const attr of Object.values(g.attributes)) {
      assert.equal(attr.count, g.attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
  }
  assert.deepEqual(canopy.attributes.position.array, other.canopy.attributes.position.array)
  assert.ok(canopy.attributes.uv.array.every((v) => v >= 0 && v <= 1))
  assert.ok(canopy.index.array.every((i) => i < canopy.attributes.position.count))
})

test('Tokyo groves stay local and use fewer branches at distance', () => {
  const options = { horizon: false }
  const oak = (close, street) => forest([[36, -14, 9, close]], () => 0, { ...options, street }).canopy
  assert.equal(forest([], () => 0, options).canopy.index.count, 0)
  assert.ok(oak(false, false).index.count < oak(true, false).index.count)
  const street = oak(true, true)
  const park = oak(true, false)
  street.computeBoundingBox()
  park.computeBoundingBox()
  assert.ok(street.boundingBox.min.y > park.boundingBox.min.y)
  assert.ok(street.boundingBox.max.x - street.boundingBox.min.x < 11)
})

test('Marunouchi station and forecourt have finite geometry and mapped flags', () => {
  const options = {
    scene: new T.Scene(),
    angle: 0,
    depth: 0,
    random: () => 0.5,
    surface: () => new T.MeshBasicMaterial(),
    plant: () => {},
  }
  const building = grounds({ ...options, model: station })
  const plaza = grounds({ ...options, model: surroundings })
  for (const mesh of [...building.children, ...plaza.children]) {
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
  }
  const bounds = new T.Box3().setFromObject(building)
  assert.ok(bounds.min.x < -150 && bounds.max.x > 150)
  assert.ok(bounds.min.z < -130 && bounds.max.z < -75)
  const flag = plaza.getObjectByName('flag').geometry.attributes
  assert.equal(flag.uv.count, flag.position.count)
})

test('All plaza facades have usable coordinates in standalone and landscape views', async () => {
  const catalog = JSON.parse(await readFile(new URL('./asset/catalog.json', import.meta.url), 'utf8'))
  for (const item of catalog.filter((o) => o.landscape === 'L000002' && o.center)) {
    const model = await building(item.path)
    const group = grounds({
      scene: new T.Scene(),
      angle: 107.3,
      depth: 0,
      model,
      surface: () => new T.MeshBasicMaterial(),
    })
    for (const mesh of group.children) {
      const a = mesh.geometry.attributes
      assert.ok(a.position.array.every(Number.isFinite), item.name + ' ' + mesh.name)
      if (mesh.name.endsWith('Window')) {
        assert.equal(a.uv.count, a.position.count)
        assert.ok(a.uv.array.every(Number.isFinite))
      }
    }
    const bounds = new T.Box3().setFromObject(group)
    assert.ok(Math.abs(bounds.max.y + 1.7 - item.height) < 9, item.name)
  }
})

test('Near-field geometry survives batching on each site', () => {
  const wall = new Int32Array([640, 64, -48, 760, 64, -48, 760, 64, -228, -228, -48])
  for (const model of [rooftop, (api) => roofline(wall, api), forecourt, crossings, observatory]) {
    const group = grounds({
      scene: new T.Scene(),
      angle: 0,
      depth: 0,
      model,
      random: () => 0.5,
      plant: () => {},
      surface: () => new T.MeshBasicMaterial(),
    })
    assert.ok(group.children.length > 0)
    for (const mesh of group.children) {
      for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    }
  }
})

test('Tokyo models keep their world position and replace their source mesh only once', async () => {
  const { relativeCenter, replacementRows } = await import('./placements.mjs')
  const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
  const catalog = await read('asset/catalog.json')
  const plaza = await read('asset/landscape/JP/13101/L000002/layout.json')
  const items = catalog.filter((o) => o.landscape === plaza.id && o.center)
  const base = 'asset/region/R000001/'
  const runs = await read(base + 'uses.json')
  const load = async (name, type) => {
    const b = await readFile(base + name)
    return new type(b.buffer, b.byteOffset, b.byteLength / type.BYTES_PER_ELEMENT)
  }
  const near = await load('city.bin', Int16Array)
  const far = await load('extra.bin', Int32Array)
  const all = new Int32Array(near.length + far.length)
  all.set(near)
  all.set(far, near.length)
  const replaced = replacementRows(all, runs, items)
  // The club and the adjoining trust tower share one PLATEAU footprint.
  const matched = items.filter(item => !item.independent)
  const sources = new Set(matched.map(item => item.plateau.buildingID))
  assert.equal(sources.size, matched.length - 1)
  assert.equal(replaced.size, sources.size)
  for (const item of items) {
    const a = relativeCenter(item, plaza, plaza.eye)
    const b = relativeCenter(item, plaza, [0, 0, 0])
    assert.ok(a.every((value, i) => Math.abs(value + plaza.eye[i] - b[i]) < 1e-6))
    if (item.independent) {
      assert.equal(item.sourceCenter, undefined)
      assert.equal(item.plateau, undefined)
      assert.ok(b.every(Number.isFinite) && item.height > 0)
      continue
    }
    // A podium shared by several towers can move the source centre far
    // from the tower. In that case check against the actual roof vertices.
    if (Math.hypot(b[0] - item.sourceCenter[0], b[2] + item.sourceCenter[1]) >= 50) {
      const [row] = replacementRows(all, runs, [item])
      const offset = runs.slice(0, row).reduce((sum, [n]) => sum + n * 11, 0)
      let closest = Infinity
      for (let i = offset; i < offset + runs[row][0] * 11; i += 11)
        for (let k = i; k < i + 9; k += 3)
          if (all[k + 2] / 8 >= b[1] + item.height * 0.9)
            closest = Math.min(closest, Math.hypot(b[0] - all[k] / 8, b[2] + all[k + 1] / 8))
      assert.ok(closest < 50, item.name)
    }
  }
})

test('Model IDs require an unobstructed surface at the wall or crown', async () => {
  const { visibleAnchor } = await import('./placements.mjs')
  const far = new T.Mesh(new T.BoxGeometry(8, 20, 8))
  far.userData.modelId = 'building'
  far.position.set(0, 10, -40)
  const near = new T.Mesh(new T.BoxGeometry(4, 18, 4))
  near.position.set(0, 9, -20)
  far.updateMatrixWorld()
  near.updateMatrixWorld()
  const point = new T.Vector3(0, 16.6, -40)
  assert.equal(visibleAnchor([far, near], 'building', point, 20), null)
  near.position.x = 12
  near.updateMatrixWorld()
  assert.equal(visibleAnchor([near, far], 'building', point, 20).z, -36)
})

test('The Fuji marker uses the highest vertex on the rendered summit ridge', async () => {
  const { fujiSummit } = await import('./kitanomaru.mjs')
  const data = await readFile('asset/landscape/JP/13101/L000001/far.bin')
  const far = new Int16Array(data.buffer, data.byteOffset, data.length / 2)
  const [east, north, slope] = fujiSummit(far)
  const bearing = (Math.atan2(east, north) * 180) / Math.PI + 360
  assert.ok(bearing > 248 && bearing < 249)
  const index = Math.round((bearing * 4096) / 360)
  assert.equal(slope, far[8192 + index] / 1e5)
  assert.equal(slope, Math.max(...far.slice(8192 + index - 5, 8192 + index + 6)) / 1e5)
})

test('The palace garden leaves the avenue open and blocks the distant street level', async () => {
  const { palaceGardens } = await import('./marunouchi.mjs')
  const trees = []
  const group = grounds({
    scene: new T.Scene(), angle: 0, depth: 0, model: palaceGardens,
    surface: () => new T.MeshBasicMaterial(), plant: (...args) => trees.push(args),
  })
  const ray = new T.Raycaster(new T.Vector3(0, 1.7, 0), new T.Vector3(0, 0, 1))
  const wall = group.children.find((mesh) => mesh.name === 'rampart')
  assert.equal(ray.intersectObject(wall).length, 0)
  assert.ok(wall.geometry.attributes.position.array.every((v,i) => i % 3 !== 1 || v < 1))
  assert.ok(trees.every(([x,z]) => z > 450 || Math.abs(x) > 8))
  assert.ok(trees.some(([x, z, h]) => Math.abs(x) < 8 && z > 680 && h > 16))
})

test('Corner piers leave glazing exposed on all four tower faces', async () => {
  // Local centre, height of a typical floor, and half-spans of the glazed block.
  for (const [id, x, z, y, w, d] of [
    ['B000556', 0, 0, 83, 27.5, 38],
    ['B000579', 0, 0, 25, 12.5, 19],
    ['B000587', 7, 0, 70, 14, 27],
    ['B000589', -2, -2, 79, 25.5, 34.5],
  ]) {
    const model = await building('asset/building/JP/13101/' + id)
    const group = grounds({
      scene: new T.Scene(), model, angle: 0, depth: 0,
      surface: () => new T.MeshBasicMaterial(), random: () => 0.5,
    })
    group.position.set(0, 0, 0)
    group.updateMatrixWorld()
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let exposed = 0
      for (let i = -8; i <= 8; i++) {
        const origin = new T.Vector3(x + dx * 100 + dz * w * i / 10, y, z + dz * 100 + dx * d * i / 10)
        const ray = new T.Raycaster(origin, new T.Vector3(-dx, 0, -dz))
        const [hit] = ray.intersectObjects(group.children)
        if (hit?.object.name.endsWith('Window')) exposed++
      }
      assert.ok(exposed >= 8, `${id} face ${dx},${dz}: ${exposed}/17 samples hit glazing`)
    }
  }
})

test('Marunouchi traffic lights interlock and pedestrians clear before yellow', () => {
  for (let tick = 0; tick < 120; tick++) {
    const lights = trafficPhase(tick).split(' ')
    assert.equal(trafficPhase(tick + 120), trafficPhase(tick))
    assert.ok(lights.includes('alongRed') || lights.includes('acrossRed'))
    for (const axis of ['along', 'across']) {
      const on = color => lights.includes(axis + color)
      assert.equal(['Red', 'Green', 'Amber'].filter(on).length, 1)
      if (!on('Green')) assert.ok(on('Stop') && !on('Walk'))
      if (on('Walk')) assert.ok(!on('Stop'))
    }
  }
  for (const [tick, light] of [[0,'alongGreen'], [35,'alongWalk'], [37,'alongWalk'],
    [46,'alongStop'], [50,'alongAmber'], [56,'alongRed'], [59,'acrossRed'], [60,'acrossGreen']])
    assert.ok(trafficPhase(tick).includes(light))
  assert.ok(!trafficPhase(36).includes('alongWalk'))
})

test('Tokyo parts placed by code coincide with their recorded anchors in the two observer frames', async () => {
  const read = async name => JSON.parse(await readFile('asset/' + name + '.json', 'utf8'))
  const slots = await read('tokyo/data/model-slots')
  const catalog = await read('catalog')
  const plaza = await read('landscape/JP/13101/L000002/layout')
  const { relativeCenter } = await import('./placements.mjs')
  const rad = Math.PI / 180
  const found = []
  function inspect(site, model, id) {
    const center = id ? relativeCenter(catalog.find(o => o.id === id), plaza, plaza.eye) : [0, -1.7, 0]
    const angle = site === 'L000001' ? 0 : -plaza.angle * rad
    const base = new T.Matrix4().makeRotationY(angle).setPosition(...center)
    let frame = base, rotation = angle
    const noop = () => {}
    model({
      box: noop, shape: noop, ring: noop, arc: noop, dome: noop, path: noop, tree: noop, random: () => 0.5, T,
      startSection(x, z, turn) {
        rotation = angle + turn
        frame = base.clone().multiply(new T.Matrix4().makeRotationY(turn).setPosition(x, 0, z))
        return () => { frame = base; rotation = angle }
      },
      part(key, x, y, z, _, scale = 1) {
        if (slots.some(s => s.key === key))
          found.push({ site, key, point: new T.Vector3(x, y, z).applyMatrix4(frame), rotation, scale })
      },
    })
  }
  inspect('L000001', rooftop)
  inspect('L000002', surroundings)
  inspect('L000002', crossings)
  // The parts of the buildings themselves are now inside their GLB files.
  const code = slots.filter((s) => !inModels.includes(s.key))
  assert.equal(found.length, code.length)
  for (const slot of code) {
    const point = new T.Vector3(slot.east, slot.up, slot.south)
    const i = found.findIndex(f => f.key === slot.key && f.site === slot.site &&
      f.point.distanceTo(point) < 0.01 && Math.cos(f.rotation - slot.yaw_y_deg * rad) > 0.999999 &&
      Math.abs(f.scale - slot.scale_x) < 0.001)
    assert.notEqual(i, -1, slot.slot + ' ' + slot.key)
    found.splice(i, 1)
  }
  assert.equal(found.length, 0)
})

test('All Tokyo kit records have a unique id, a complete source and a preview', async () => {
  const root = 'asset/tokyo/'
  const { createHash } = await import('node:crypto')
  const catalog = JSON.parse(await readFile(root + 'catalog.json', 'utf8'))
  assert.equal(new Set(catalog.map(r => r.id)).size, 77)
  const active = new Set([...Object.values(kits).flatMap((s) => s.split(' ')), ...inModels])
  for (const row of catalog) {
    const bytes = await readFile(root + row.path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, row.id)
    for (const path of [row.preview, row.alpha, row.normal, row.orm, row.runtime].filter(Boolean))
      assert.ok((await readFile(root + path)).length, path)
    if (row.kind === 'part') assert.equal(active.has(row.key), row.integration !== '配置保留', row.id)
  }
})

test('No rear-facing signal lens contributes to the traffic overlay', () => {
  const count = { signal: [0, 0], pedHead: [0, 0] }
  let facing
  crossings({
    box() {}, ring() {},
    startSection(x, z, angle) {
      const normal = new T.Vector3(0, 0, 1).applyAxisAngle(new T.Vector3(0, 1, 0), angle)
      facing = normal.dot(new T.Vector3(-x, 0, -z)) > 0
      return () => {}
    },
    part(key, x, y, z, finishes) {
      count[key][Number(facing)]++
      for (const paint of Object.values(finishes)) assert.equal(paint.startsWith('traffic'), facing)
    },
  })
  for (const [back, front] of Object.values(count)) assert.ok(back && front)
})
