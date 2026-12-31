import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import * as T from 'three/webgpu'
import { grounds } from './grounds.mjs'
import { decodeModel, loadModel, modelOf } from './glb.mjs'
import { listed } from './listed.mjs'

const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
const catalog = await read('asset/catalog.json')
const regions = await read('asset/region/index.json')
const byId = new Map(catalog.map((item) => [item.id, item]))
test('Unique IDs and regional coordinate frames', () => {
  assert.equal(byId.size, catalog.length)
  for (const [id, region] of Object.entries(regions)) {
    assert.equal(region.path, 'asset/region/' + id)
    assert.equal(byId.get(region.frame)?.region, id)
    assert.ok(region.origin.length === 3 && region.origin.every(Number.isFinite))
  }
})
function validate(draw) {
  let seed = 845
  const finite = (...v) => assert.ok(v.every(Number.isFinite))
  const group = grounds({
    scene: new T.Scene(),
    angle: 0,
    depth: 0,
    random: () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    surface: () => new T.MeshBasicMaterial(),
    plant: (x, z, h) => {
      finite(x, z, h)
      assert.ok(h > 0)
    },
    model: (api) => draw({ ...api, beacon: (x, y, z) => finite(x, y, z) }),
  })
  assert.ok(group.children.length)
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position
    assert.ok(p.count && p.count % 3 === 0 && p.array.every(Number.isFinite), mesh.name)
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
  }
}
for (const item of catalog.filter((item) => item.region && item.id >= 'L000004')) {
  test(item.name, async () => {
    const layout = await read(item.path + '/layout.json')
    assert.equal(layout.id, item.id)
    assert.equal(layout.title, item.name)
    assert.ok(layout.sources.length >= 2)
    assert.ok(
      [layout.lat, layout.lon, layout.offset, layout.fov, layout.angle, layout.pitch].every(Number.isFinite),
    )
    assert.ok(Math.abs(layout.lat) <= 90 && Math.abs(layout.lon) <= 180)
    assert.ok(
      layout.sites.length &&
        layout.sites.every(([name, a, h]) => name && Number.isFinite(a) && Math.abs(h) <= 90),
    )
    const models = catalog.filter((b) => b.landscape === regions[item.region].frame)
    if (layout.objects) {
      const bytes = async (file) => new Uint8Array(await readFile(file)).buffer
      const scene = await listed(
        layout,
        await read(item.path + '/' + layout.objects),
        async (name) =>
          byId.has(name) ? loadModel(byId.get(name).path, bytes) : decodeModel(await bytes(item.path + '/' + name)),
        layout.edits ? await read(item.path + '/' + layout.edits) : [],
      )
      validate(scene.model)
      return
    }
    assert.ok(models.length)
    for (const b of models) {
      assert.ok(b.center.every(Number.isFinite) && b.height > 0)
      validate(modelOf(await loadModel(b.path, async (file) => new Uint8Array(await readFile(file)).buffer)))
    }
    if (layout.building) {
      const listed = [layout.building, ...(layout.models ?? [])]
      assert.deepEqual(new Set(models.map((m) => m.id)), new Set(listed.map((m) => m.id)))
      for (const spec of listed) {
        const b = byId.get(spec.id)
        for (const [key, value] of Object.entries(spec)) assert.deepEqual(b[key], value)
        if (spec !== layout.building && !spec.catalogOnly)
          assert.ok(layout.sites.some(([name]) => name === spec.name), 'Missing model label for ' + spec.id)
      }
      validate((await import('./' + item.path + '/scene.mjs')).default)
    }
  })
}

import { solarDay } from './sun.mjs'
test('Solstice sun: local noon, hemispheres and daylight duration', () => {
  const tokyo = solarDay()
  const sydney = solarDay({ lat: -33.86, lon: 151.21, offset: 10 })
  const sapporo = solarDay({ lat: 43.04, lon: 141.47, offset: 9, winter: true })
  const fukuoka = solarDay({ lat: 33.58, lon: 130.4, offset: 9 })
  for (const site of [tokyo, sydney, sapporo, fukuoka]) {
    // Sunrise and sunset are the upper limb on a sea horizon, refraction included.
    for (const minute of [site.rise, site.set])
      assert.ok(Math.abs((Math.asin(site.position(minute).up) * 180) / Math.PI + 0.833) < 1e-4)
    assert.ok(site.direction(site.rise)[0] > 0 && site.direction(site.set)[0] < 0)
  }
  assert.ok(sydney.direction(sydney.noon)[1] > 0 && tokyo.direction(tokyo.noon)[1] < 0)
  assert.ok(sapporo.set - sapporo.rise < 550 && tokyo.set - tokyo.rise > 850)
  assert.ok(fukuoka.set > tokyo.set + 20)
})

test('Sunrise on any date matches published times within a minute', () => {
  const clock = (h, m) => h * 60 + m
  // National Astronomical Observatory of Japan and USNO values.
  const tokyo = solarDay({ lat: 35.6581, lon: 139.7414, date: '2026-12-28' })
  assert.ok(Math.abs(tokyo.rise - clock(6, 50)) <= 1 && Math.abs(tokyo.set - clock(16, 35)) <= 1)
  const london = solarDay({ lat: 51.478, lon: -0.0015, offset: 1, date: '2026-06-21', timeZone: 'Europe/London' })
  assert.ok(Math.abs(london.rise - clock(4, 43)) <= 1 && Math.abs(london.set - clock(21, 21)) <= 1)
  // Summer time is applied per date.
  assert.equal(solarDay({ offset: 1, date: '2026-01-10', timeZone: 'Europe/London' }).offset, 0)
})

import { insert } from './bake/landscape-outline.mjs'
import { readLandscapeOutline, writeLandscapeOutline, visibleFraction, COLUMNS } from './landscape-outline.mjs'
import { sunlight } from './sunrise.mjs'
test('Landscape outline spans merge, round-trip and hide the sun behind a wall', () => {
  const spans = []
  insert(spans, 1, 2, 100, 100)
  insert(spans, 4, 5, 50, 50)
  insert(spans, 1.5, 4.5, 80, 80)
  assert.deepEqual(spans, [1, 5, 100, 50])
  // A 20 degree wall all around the eastern half.
  const columns = Array.from({ length: COLUMNS }, (_, c) => (c < COLUMNS / 2 ? [-8, 20, 300, 300] : [-8, 0, 900, 900]))
  const landscapeOutline = readLandscapeOutline(writeLandscapeOutline([columns]).buffer)
  assert.equal(visibleFraction(landscapeOutline, 90, 19, 0.27), 0)
  assert.ok(visibleFraction(landscapeOutline, 90, 21, 0.27) > 0.999)
  assert.ok(Math.abs(visibleFraction(landscapeOutline, 90, 20, 0.27) - 0.5) < 0.02)
  const day = solarDay({ lat: 35.69, lon: 139.75, date: '2026-03-20' })
  const [first] = sunlight(landscapeOutline, day)
  // It comes out above the wall roughly 100 minutes after the flat horizon.
  assert.ok(first.rise - day.rise > 80 && first.rise - day.rise < 130)
  assert.ok(first.riseError > 0 && first.riseError < 3)
  assert.ok(Math.abs(first.set - day.set) < 3)
})

test('foliage dims only what solid surfaces leave open', () => {
  const columns = (spans) => Array.from({ length: COLUMNS }, () => spans)
  // Solid up to 10 degrees, and a disc centred on that edge.
  const share = (foliage) => {
    const landscapeOutline = readLandscapeOutline(writeLandscapeOutline([columns([0, 10, 100, 100]), columns(foliage)]).buffer)
    return visibleFraction(landscapeOutline, 90, 10, 0.27)
  }
  // Behind the solid half, foliage changes nothing; over the open half it
  // leaves a third of the light.
  assert.ok(Math.abs(share([9, 10, 100, 100]) - 0.5) < 0.01)
  assert.ok(Math.abs(share([10, 11, 100, 100]) - 0.165) < 0.01)
  assert.ok(Math.abs(share([9, 11, 100, 100]) - 0.165) < 0.01)
})

test('Summer time changes during the day, and civil times convert both ways', () => {
  const zones = { 'America/Chicago': -6, 'Australia/Sydney': 10, 'Europe/London': 0 }
  const chicago = (date, minute) =>
    new Date(solarDay({ lat: 41.9, lon: -87.6, offset: -6, date, timeZone: 'America/Chicago' }).instant(minute)).toISOString()
  // Before the clocks go forward, after it, and a time which they skip.
  assert.equal(chicago('2026-03-08', 30), '2026-03-08T06:30:00.000Z')
  assert.equal(chicago('2026-03-08', 180), '2026-03-08T08:00:00.000Z')
  assert.equal(chicago('2026-03-08', 150), '2026-03-08T08:30:00.000Z')
  // Back again: the hour which comes twice is read as the first.
  assert.equal(chicago('2026-11-01', 30), '2026-11-01T05:30:00.000Z')
  assert.equal(chicago('2026-11-01', 90), '2026-11-01T06:30:00.000Z')
  assert.equal(chicago('2026-11-01', 150), '2026-11-01T08:30:00.000Z')
  for (const [timeZone, offset] of Object.entries(zones)) {
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    for (const date of ['2026-03-08', '2026-03-29', '2026-04-05', '2026-10-04', '2026-10-25', '2026-11-01']) {
      const day = solarDay({ offset, date, timeZone })
      let changed = 0
      for (let minute = 0; minute < 1440; minute++) {
        const [h, m] = clock.format(day.instant(minute)).split(':').map(Number)
        if (h * 60 + m !== minute) changed++
      }
      // Only the skipped hour of a spring day reads differently.
      assert.ok(changed === 0 || changed === 60, `${timeZone} ${date}: ${changed}`)
    }
  }
})

import { collect } from './bake/collect.mjs'
test('Buildings with moving parts stand in the bake without being packed', () => {
  const mesh = (name, recipe) => {
    const material = new T.MeshBasicMaterial()
    if (recipe) material.userData.recipe = [recipe]
    return Object.assign(new T.Mesh(new T.BoxGeometry(), material), { name })
  }
  const scene = new T.Scene(),
    tower = new T.Group(),
    dome = mesh('dome')
  tower.userData.live = 'B000049'
  dome.userData.sky = true
  tower.add(mesh('shaft'), mesh('minuteHand'))
  scene.add(mesh('hall', 'surface'), tower, dome)
  const { meshes, moving } = collect({ scene })
  assert.deepEqual(meshes.map((m) => m.mesh.name), ['hall'])
  assert.deepEqual(moving.map((m) => m.mesh.name), ['shaft', 'minuteHand'])
})

import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { siteKey } from './bake/key.mjs'
test("A view pack is baked again when the site's own data change", async (t) => {
  const site = await mkdtemp(join(tmpdir(), 'site-'))
  t.after(() => rm(site, { recursive: true }))
  const common = createHash('sha256').update('generator')
  const write = (name, text) => writeFile(join(site, name), text)
  const keys = []
  await write('layout.json', '{}')
  keys.push(siteKey(common, site))
  for (const [name, text] of [['far.bin', 'terrain'], ['lights.json', '[]'], ['far.bin', 'higher terrain']]) {
    await write(name, text)
    keys.push(siteKey(common, site))
  }
  assert.equal(new Set(keys).size, keys.length)
  // What the bake writes, and the compressed copies, do not count.
  await mkdir(join(site, 'view'))
  await write('view/bake.json', '{}')
  await write('far.bin.gz', 'copy')
  assert.equal(siteKey(common, site), keys.at(-1))
})

import { saveBake, savedBake, sceneKey } from './bake/key.mjs'
test('A cached view requires the correct site, manifest and all three intact files', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pack-'))
  t.after(() => rm(dir, { recursive: true }))
  const names = ['pack0.bin.gz', 'pack1.bin.gz', 'landscape-outline.bin.gz']
  for (const name of names) await writeFile(join(dir, name), name)
  const site = 'L000001'
  saveBake(dir, { site, key: 'inputs', scene: 'scene' })
  assert.equal(savedBake(dir, site).scene, 'scene')
  assert.equal(savedBake(dir, 'L000002'), null)
  for (const name of names) {
    await writeFile(join(dir, name), 'x'.repeat(name.length))
    assert.equal(savedBake(dir, site), null)
    await rm(join(dir, name))
    assert.equal(savedBake(dir, site), null)
    await writeFile(join(dir, name), name)
  }
  await writeFile(join(dir, 'bake.json'), '{')
  assert.equal(savedBake(dir, site), null)
})

test('Scene reuse depends on the actual inputs to visibility, shadows, packing and labels', () => {
  const setup = () => {
    const scene = new T.Scene()
    const obj = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
    obj.material.userData.recipe = ['surface', 'abc123']
    scene.add(obj)
    return collect({ scene }).meshes[0]
  }
  const a = setup(), b = setup()
  const context = { site: 'L000001', extent: 440, view: { lat: 35 }, heights: new Uint8Array(1) }
  const metadata = { anchors: [] }
  const key = (obj = a, algorithm = '1') => sceneKey(algorithm, context, metadata, [obj], [b])
  assert.equal(key(), key(setup()))
  const keys = [key(), key(a, '2')]
  for (const change of [
    () => context.view.lat++,
    () => context.heights[0]++,
    () => metadata.anchors.push([0, [1, 2, 3]]),
    () => a.mesh.geometry.attributes.position.array[0]++,
    () => a.mesh.geometry.index.array[0]++,
    () => a.mesh.matrixWorld.elements[12]++,
    () => a.material.userData.recipe[1] = 'glass',
    () => a.material.transparent = true,
    () => a.mesh.castShadow = true,
    () => a.mesh.geometry.userData.bulky = [0],
    () => b.mesh.geometry.attributes.position.array[0]++,
  ]) {
    change()
    keys.push(key())
  }
  assert.equal(new Set(keys).size, keys.length)
})
