import { createRenderer, initWebGPU } from './webgpu.mjs'
import { palette } from './surface-palette.mjs'
import { readPack } from './pack.mjs'
import { landscapeProgram } from './gpu-pipelines.mjs'
import { loadLandscape, usePackedGPU } from './gpu-load.mjs'
import { createLandscapeRenderer } from './gpu-renderer.mjs'
import { openingLayers, partialView } from './opening.mjs'
import { finishes, loadSwatches, textured } from './tokyo-surfaces.mjs'
import treeTags from './asset/tokyo/data/trees.json'
import { loadKit } from './tokyo-parts.mjs'
import { trimLandscape, tiledMesh } from './visibility.mjs'
import { createViewer, OVERSCAN, shadowPause } from './viewer.mjs'
import { skyCover } from './occlusion.mjs'
import { lamplight, lampCentres } from './lamplight.mjs'
import { sunShadows } from './shadows.mjs'
import { lensOverlay } from './lenses.mjs'
import { addUnits, fetchPack, packBlocks } from './viewpack.mjs'
import { fetchData } from './assets.mjs'
import { deckLayer, noise, fbm } from './deck.mjs'
import { solarDay } from './sun.mjs'
import { readLandscapeOutline } from './landscape-outline.mjs'
import { sunlight } from './sunrise.mjs'
import regions from './asset/region/index.json'
import { akashiRegion } from './akashi.mjs'
import { relativeCenter, visibleAnchor } from './placements.mjs'
import { prepareCity, unpackCity } from './city-data.mjs'
import { crossings, trafficPhase } from './marunouchi-signals.mjs'
import { forecourt, palaceGardens, easternTower } from './marunouchi.mjs'
import { fujiSummit, roofline, rooftop } from './kitanomaru.mjs'
import { panes } from './asset/building/JP/13101/facade.mjs'
import { herbarium } from './garden.mjs'
import { forest, sprays } from './woodland.mjs'
import { gardenMeshes, contactMap } from './yerkes.mjs'
import catalog from './asset/catalog.json'
import { grounds as assemble } from './grounds.mjs'
import { surroundings as square } from './asset/building/JP/13101/B000004/surroundings.mjs'
import { surroundings as garden } from './asset/building/US/WI/B000005/surroundings.mjs'
import { decodeModel, loadModel, modelOf, landmarkOf } from './glb.mjs'
import { listed, picker } from './listed.mjs'
import { bindClock as postOfficeClock } from './asset/building/JP/13101/B000008/clock.mjs'
import { bindClock as elizabethClock } from './asset/building/GB/Westminster/B000049/clock.mjs'
import { cloudMirror as cloudGateMirror, mirrorImages as cloudGateImages } from './asset/building/US/Chicago/B000048/mirror.mjs'
import plaza from './asset/landscape/JP/13101/L000002/layout.json'
import lawn from './asset/landscape/US/WI/L000003/layout.json'
import layout from './asset/landscape/JP/13101/L000001/layout.json'
import * as T from 'three/webgpu'
import {
  vec4,
  positionLocal,
  cameraPosition,
  uniform,
  positionWorld,
  normalize,
  vec3,
  vec2,
  float,
  attribute,
  abs,
  mix,
  smoothstep,
  fract,
  floor,
  dot,
  sin,
  clamp,
  length,
  max,
  min,
  pow,
  sqrt,
  exp,
  normalWorld,
  uv,
  screenUV,
  output,
  fwidth,
  texture,
  reflect,
} from 'three/tsl'
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector('canvas')
const rad = Math.PI / 180,
  V = (...args) => new T.Vector3(...args),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(20, 1, 1, 22000)
const params = new URLSearchParams(location.search)
const target = document.documentElement.dataset.model || params.get('asset')
// Buildings are GLB files. These few also need code: clock hands and a mirror.
const clocks = []
const clockwork = { B000008: postOfficeClock, B000049: elizabethClock }
let cloudMirror, mirrorImages
let mirrorModel
async function buildingModel(item) {
  const model = await loadModel(item.path)
  if (item.id === 'B000048') {
    cloudMirror = cloudGateMirror
    mirrorImages = cloudGateImages
    mirrorModel = item.id
  }
  return { model: modelOf(model), bindClock: clockwork[item.id] }
}
const landmarkModel = async (id) => landmarkOf(await loadModel(catalog.find((o) => o.id === id).path))
let landmarkModels
const loadLandmarks = async () =>
  (landmarkModels ??= Object.fromEntries(
    await Promise.all(['B000001', 'B000002', 'B000003'].map(async (id) => [id, await landmarkModel(id)])),
  ))
const direct = catalog.find((o) => o.id === target && o.landscape)
const landscapes = catalog.filter((o) => o.id.startsWith('L'))
const requested =
  direct?.landscape || document.documentElement.dataset.landscape || params.get('landscape') || 'L000001'
const locationItem = landscapes.find((v) => v.id === requested)
if (!locationItem) {
  document.getElementById('load').textContent =
    '指定された地点を読み込めません。ページを再読み込みしてください。'
  throw new Error('Unknown landscape ' + requested)
}
const region = regions[locationItem.region]
const isTokyo = locationItem.region === 'R000001'
const isAkashi = locationItem.region === 'R000003'
const customSite = !isTokyo && !isAkashi && locationItem.region !== 'R000002'
const view = isTokyo
  ? locationItem.id === plaza.id
    ? plaza
    : null
  : locationItem.id === lawn.id
    ? lawn
    : require(`./asset/landscape/${locationItem.path.slice(16)}/layout.json`)
const buildings = catalog.filter((o) => o.landscape === region.frame && (!o.catalogOnly || o === direct))
const [eyeX, eyeY, eyeZ] = view?.eye || [0, customSite ? 1.7 : 0, 0]
const winter = view?.winter
// The clock is local civil time of this day, at first the solstice.
let date = winter ? '2026-12-21' : '2026-06-21'
let solar
function setDay(next) {
  date = next
  solar = solarDay({ ...(view ?? {}), date })
  const { rise, noon, set } = solar
  const presetTimes = [rise + 20, noon, set - 16, Math.max(set + 90, 1260)]
  document.querySelectorAll('[data-t]').forEach((button, i) => {
    button.dataset.t = Math.max(0, Math.min(1439, Math.round(presetTimes[i])))
  })
  const stops = [
    [rise - 70, '354571'],
    [rise, 'ef9967'],
    [rise + 95, '77c8f6'],
    [noon, 'a3def6'],
    [set - 95, '88c3eb'],
    [set, 'ffb26c'],
    [set + 66, '354571'],
  ]
  $('time').style.background =
    'linear-gradient(90deg,' + stops.map(([time, c]) => '#' + c + ' ' + time / 14.4 + '%').join(',') + ')'
  $('date').value = date
  if (view?.timeZone) $('zone').textContent = 'UTC' + (solar.offset >= 0 ? '+' : '') + solar.offset
}
setDay(date)
function buildingCenter(o) {
  if (isTokyo) return relativeCenter(o, plaza, [eyeX, eyeY, eyeZ])
  return [o.center[0] - eyeX, (o.base ?? 0) - eyeY, o.center[1] - eyeZ]
}
// bake/view.mjs runs this module under Node to collect the generated geometry.
const packing = typeof __PACK__ !== 'undefined' && __PACK__
// The landscape views draw the prebaked view pack. `?live` regenerates them.
const packed = !packing && !direct && !params.has('live')
// ?embed draws the landscape alone, over a transparent sky, for a host page
// which shows its own (landscape-host.mjs). A host of the same origin may share
// its GPUDevice and hear of each new picture.
const embed = params.has('embed')
let host
try {
  host = embed && window.parent !== window ? window.parent.cityLandscapeHosts?.[params.get('host')] : undefined
} catch {}
const renderer = createRenderer({
  canvas,
  alpha: embed,
  // 24-bit depth cannot keep a mullion apart from its wall a few km away.
  reversedDepthBuffer: true,
  device: host?.device,
})
if (embed) {
  renderer.setClearColor(0x000000, 0)
  document.documentElement.style.background = document.body.style.background = canvas.style.background = 'transparent'
  $('hud').hidden = true
}
renderer.onDeviceLost = () => {
  showError(new Error('WebGPU との接続が切れました。ページを再読み込みしてください。'))
}

renderer.outputColorSpace = T.LinearSRGBColorSpace
const sun = uniform(V()),
  sunDisc = uniform(1),
  day = uniform(1),
  dusk = uniform(0),
  lamps = uniform(1),
  warm = uniform(0)
const horizon = uniform(V()),
  zenith = uniform(V()),
  sunRGB = uniform(V())
const direction = normalize(positionWorld),
  range = length(positionWorld),
  sd = length(direction.sub(sun))
const halo = exp(sd.mul(-5)).mul(dusk.mul(0.58).add(0.13))
const air = horizon.add(sunRGB.mul(halo))
const mat = (c) => {
  let m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide })
  // Not the colour node: the shadow pass reads that too, and the colour itself
  // reads the shadow maps.
  m.outputNode = vec4(max(c, vec3(0)), output.a)
  return m
}
// Every landscape material can be rebuilt from a small recipe, so the prebaked
// view pack only needs geometry. Equal recipes share one shader.
const materials = new Map()
function material(...recipe) {
  const key = JSON.stringify(recipe)
  let m = materials.get(key)
  if (!m) {
    m = makers[recipe[0]](...recipe.slice(1))
    m.userData.recipe = recipe
    materials.set(key, m)
  }
  return m
}
const fog = (rgb, d = 0.00022) =>
  mix(
    rgb,
    air,
    float(1)
      .sub(exp(range.mul(-d)))
      .mul(0.9),
  )
// Sum skylight and sunlight in linear light, then return to the display values
// the palettes are written in. Shaded faces keep their hue and gain contrast.
const lit = (base) =>
  base.mul(day.mul(0.72).add(0.2)).mul(
    sqrt(
      max(dot(normalWorld, sun), 0)
        .mul(vec3(0.98, 0.83, 0.62))
        .mul(day)
        .add(vec3(0.462, 0.548, 0.722)),
    ),
  )
// Lamps are brighter than white paper at night. Tone mapping handles the rest.
const emission = float(1.3).sub(day.mul(0.3))
function add(g, m) {
  if (!g.index && g.attributes.position.count > 100000) {
    const buckets = Array.from({ length: 36 }, () => []),
      p = g.attributes.position.array
    for (let j = 0; j < p.length; j += 9)
      buckets[Math.floor(((Math.atan2(p[j], -p[j + 2]) / rad + 360) % 360) / 10)].push(j / 3)
    for (const bucket of buckets) {
      if (!bucket.length) continue
      const sub = new T.BufferGeometry()
      for (const [key, attr] of Object.entries(g.attributes)) {
        const stride = attr.itemSize * 3,
          data = new Float32Array(bucket.length * stride)
        for (let i = 0; i < bucket.length; i++)
          for (let j = 0; j < stride; j++) data[i * stride + j] = attr.array[bucket[i] * attr.itemSize + j]
        sub.setAttribute(key, geometry(data, attr.itemSize))
      }
      const mesh = new T.Mesh(sub, m)
      mesh.castShadow = m.userData.recipe?.[0] === 'city'
      mesh.userData.sector = buckets.indexOf(bucket) * 10 + 5
      scene.add(mesh)
    }
    return
  }
  const mesh = new T.Mesh(g, m)
  mesh.castShadow = m.userData.recipe?.[0] === 'city'
  scene.add(mesh)
  return mesh
}
function geometry(a, n = 3) {
  return new T.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)
}
function triangles(arr) {
  let g = new T.BufferGeometry()
  g.setAttribute('position', geometry(arr))
  g.computeVertexNormals()
  return g
}
const cloudLevel = uniform(0.52),
  lightLevel = uniform(0.66),
  finish = uniform(0)
function skyColor(direction) {
  const sd = length(direction.sub(sun))
  const air = horizon.add(sunRGB.mul(exp(sd.mul(-5)).mul(dusk.mul(0.58).add(0.13))))
  const patch = direction.xz.div(max(0.014, direction.y.add(0.094))).mul(vec2(2.15, 2.6))
  const veil = smoothstep(0.395, 0.66, fbm(patch.add(fbm(patch.mul(0.52)).mul(2.3))))
    .mul(cloudLevel)
    .mul(smoothstep(0.015, 0.14, direction.y))
  const clouds = mix(
    vec3(0.065, 0.084, 0.14),
    mix(vec3(0.8, 0.83, 0.89), vec3(1, 0.99, 0.96), noise(patch.mul(1.3))),
    day,
  ).add(vec3(0.57, 0.27, 0.14).mul(dusk))
  return mix(mix(air, zenith, pow(clamp(direction.y.mul(2.6), 0, 1), 0.68)), clouds, veil).add(
    sunRGB.mul(
      exp(sd.mul(-78))
        .mul(0.65)
        .add(float(1).sub(smoothstep(0.00445, 0.00485, sd))),
    ).mul(sunDisc),
  )
}
const dome = add(new T.SphereGeometry(19000, 48, 24), mat(skyColor(direction)))
dome.renderOrder = 10
dome.userData.sky = true
dome.visible = !embed
// Estimate direct light visibility by walking toward the sun over the height raster.
const cast = uniform(1),
  autoLight = uniform(1),
  office = uniform(0.7),
  residential = uniform(0.7),
  towerPower = uniform(1)
function shadowField(heights) {
  const map = new T.DataTexture(new Uint8Array(heights.buffer), 2048, 2048, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const start = positionWorld.add(normalWorld.mul(5))
  let blocked = float(0)
  for (const distance of [6, 13, 22, 34, 48, 66, 88, 114, 146, 184, 230, 288, 356, 440, 540]) {
    const q = start.add(sun.mul(distance))
    const top = texture(map, q.xz.add(vec2(eyeX, eyeZ)).div(8192).add(0.5))
      .r.mul(306)
      .sub(53 + eyeY)
    const edge = distance * 0.042 + 2
    blocked = max(blocked, smoothstep(-edge, edge, top.sub(q.y).sub(1.7)))
  }
  return blocked.mul(smoothstep(0.025, 0.18, sun.y)).mul(cast)
}
// Reuse the local depth maps while orbiting. Fade before the edge of each one.
const extent = view === lawn ? 85 : view === plaza ? 198 : customSite || isAkashi ? 105 : 440
const shadows = sunShadows(renderer, { extent, near: isTokyo ? 105 : 0, range })
const shadowFactor = float(1).sub(
  float(1)
    .sub(shadows.visibility)
    .mul(day)
    .mul(cast)
    .mul(smoothstep(0.015, 0.12, sun.y)),
)
let shadowTime,
  shadowMode,
  shadowExact = false,
  shadowDrawn = 0
function moveSun(time, exact = false) {
  const mode = inspecting ? selected : 'landscape'
  const moved = mode !== shadowMode
  if (!moved && time === shadowTime && (shadowExact || !exact)) return false
  const now = performance.now()
  if (!moved) {
    // Shadows have faded out completely below this height, see shadowFactor.
    if (sun.value.y < 0.015) return false
    // While the clock runs, shadows take a limited share of the GPU's time. The
    // still picture always waits for the exact sun.
    if (!exact && now - shadowDrawn < shadowPause(viewer.stats.gpu, isTokyo ? 2 : 1)) return false
  }
  shadowTime = time
  shadowMode = mode
  shadowExact = moved || exact
  shadowDrawn = now
  shadows.aim(
    V(0, inspecting ? 0 : view === lawn ? 6 : view ? 24 : -15, !inspecting && view === lawn ? -31 : 0),
    sun.value,
    shadowExact,
  )
  return true
}
// A magnified view gets the fine shadow map over the surface it rests on.
const raycaster = new T.Raycaster()
function fitShadows() {
  if (inspecting || camera.fov > 15) return shadows.focus(null)
  const hits = []
  for (const y of [0, -0.6, 0.6])
    for (const x of [0, -0.7, 0.7]) {
      raycaster.setFromCamera({ x, y }, camera)
      const hit = raycaster.intersectObjects(scene.children, true).find((h) => !h.object.userData.sky)
      if (hit) hits.push(hit)
    }
  if (!hits.length) return shadows.focus(null)
  // The surfaces about as far as the middle one; anything well behind or in
  // front is left to the wide map.
  const depths = hits.map((h) => h.distance).sort((a, b) => a - b)
  const depth = depths[depths.length >> 1]
  // Far facades would darken visibly as the view comes to rest, so they keep
  // the wide map while turning and at rest alike.
  if (depth > 400) return shadows.focus(null)
  const group = hits.filter((h) => Math.abs(h.distance - depth) < depth * 0.25).map((h) => h.point)
  const centre = group.reduce((sum, p) => sum.add(p), V()).divideScalar(group.length)
  const half = depth * Math.tan((camera.fov * rad) / 2) * Math.hypot(1, camera.aspect)
  const spread = Math.max(...group.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z)))
  return shadows.focus({ centre, radius: Math.max(half, spread) * 1.25 })
}
// Openness to the sky, from a height map of the finished site.
const cover = skyCover({ extent: Math.min(extent, 230) * 1.12 })
const openness = (options) => cover.openness({ range, ...options })
const lampMap = lamplight({ extent: Math.min(extent, 230) * 1.12 })
// Reflected street light, tinted by the surface it falls on.
const lamplit = (base) =>
  base.mul(vec3(0.62, 0.47, 0.29)).mul(lampMap.strength).mul(float(1).sub(day))
// Shared by every plain hex colour. The alpha channel carries a metallic sheen.
const glossy = new Set(['silver', '9da7b3', '747981'])
const patterned = new Set(
  '38542c 527036 c69f87 caa48c c6a189 c39c84 c1ae92 ccbda5 a9593b 505357 5a616c 914f43 374053 d7b491 e0cdb6'.split(' '),
)
const plainColor = (key) => {
  // Ground surfaces keep their own mesh, because they are left out of the shadows.
  if ((isTokyo && finishes[key]) || patterned.has(key) || view?.groundSurfaces?.includes(key) || !/^[0-9a-f]{6}$/.test(key)) return null
  const c = new T.Color('#' + key).convertLinearToSRGB()
  return [c.r, c.g, c.b, glossy.has(key) ? 1 : 0]
}
const grounds = (options) => assemble({ ...options, plainColor })
const hotel = uniform(0.5),
  retail = uniform(0.5),
  publicUse = uniform(0.5),
  medical = uniform(0.5),
  serviceUse = uniform(0.5),
  useMap = uniform(0)
function city(source, heights, runs) {
  const { bin, grids, kinds } = runs ? prepareCity(source, runs, isTokyo ? buildings : null) : source
  const n = bin.length / 11,
    xyz = new Float32Array(n * 9),
    attrs = new Float32Array(n * 9),
    categories = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const j = i * 11,
      base = bin[j + 9] / 8,
      top = bin[j + 10] / 8
    categories.fill(kinds[i], i * 3, i * 3 + 3)
    for (let k = 0; k < 9; k += 3) {
      const l = i * 9 + k
      xyz[l] = bin[j + k] / 8 - eyeX
      xyz[l + 1] = bin[j + k + 2] / 8 - eyeY
      xyz[l + 2] = -bin[j + k + 1] / 8 - eyeZ
      attrs[l] = base - eyeY
      attrs[l + 1] = top - eyeY
      attrs[l + 2] = Math.abs(Math.sin(top * 2.34 + base * 8.12))
    }
  }
  const g = triangles(xyz)
  g.setAttribute('building', geometry(attrs))
  g.setAttribute('facade', geometry(grids))
  g.setAttribute('usageCode', geometry(categories, 1))
  cityHeights = heights
  add(g, material('city'))
  if (!view) roofDetails(source.roofs?.bin ?? bin, source.roofs?.grids ?? grids)
}
// One shader for the generic blocks. Geometry carries facade, building and usage.
let cityHeights
function cityMaterial() {
  const heights = cityHeights
  const layoutUV = attribute('facade', 'vec3')
  // Interpolating even identical seeds introduces sub-ulp drift. The room
  // hash amplifies it into visible speckles. Only facade coordinates vary.
  const meta = attribute('building', 'vec3').toVarying().setInterpolation('flat'),
    seed = meta.z
  const code = attribute('usageCode', 'float').toVarying().setInterpolation('flat')
  const is = (i) => float(1).sub(smoothstep(0.1, 0.4, abs(code.sub(i))))
  const officeMask = is(1),
    housing = is(2),
    lodging = is(3),
    shop = is(4),
    civic = is(5),
    hospital = is(6),
    mixed = is(7),
    industrial = is(8)
  const plane = dot(positionWorld.xz, vec2(normalWorld.z, normalWorld.x.negate()))
  const rel = positionWorld.y.sub(meta.x)
  const baseShop = mixed.mul(float(1).sub(smoothstep(3.8, 4.1, rel)))
  const store = shop.add(baseShop),
    home = housing.add(mixed.sub(baseShop))
  const style = fract(seed.mul(7.23)),
    glazed = officeMask.mul(style.mul(0.45).add(0.55)).add(shop.mul(0.24)),
    ribbon = civic.add(hospital).mul(0.86).add(industrial.mul(0.5))
  const grid = layoutUV.xy
  const uv0 = fract(grid),
    cell = abs(uv0.sub(0.5)),
    aa = clamp(fwidth(grid).mul(0.52), 0.0004, 0.32)
  const line = (d, w, a) => float(1).sub(smoothstep(float(w).sub(a), float(w).add(a), d))
  const hash = (p) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(4375.52))
  const id = floor(grid),
    rnd = hash(id.add(seed)),
    byfloor = hash(vec2(id.y, seed.mul(9))),
    room = hash(vec2(floor(id.x.div(4)), id.y).add(seed))
  const vertical = float(1).sub(smoothstep(0.08, 0.25, abs(normalWorld.y)))
  const display = store.mul(float(1).sub(smoothstep(5, 8, rel)))
  // A detached house has more wall between its openings than a balcony facade.
  const house = isAkashi ? housing.mul(float(1).sub(smoothstep(11, 15, meta.y.sub(meta.x)))) : float(0)
  const bayWidth = mix(0.136, 0.247, room)
  const opening = house.mul(smoothstep(0.11, 0.17, rnd))
  const w = float(0.31)
    .add(glazed.mul(0.162))
    .add(ribbon.mul(0.14))
    .sub(lodging.mul(0.048))
    .sub(store.mul(0.12))
    .add(display.mul(0.29))
    .add(home.mul(0.061))
    .sub(house.mul(0.371))
    .add(opening.mul(bayWidth))
  const h = float(0.35)
    .add(glazed.mul(0.083))
    .sub(ribbon.mul(0.095))
    .sub(industrial.mul(0.107))
    .sub(store.mul(0.15))
    .add(display.mul(0.245))
    .sub(house.mul(0.35))
    .add(opening.mul(mix(0.156, 0.237, byfloor)))
  const aperture = (offset) => line(cell.x, w.add(offset), aa.x).mul(line(cell.y, h.add(offset), aa.y))
  const pane = aperture(-0.017),
    frame = aperture(0.017).sub(pane)
  const midbar = line(cell.x, 0.012, aa.x).mul(smoothstep(0.44, 0.46, seed))
  const topbar = line(abs(uv0.y.sub(0.72)), 0.013, aa.y)
  const bars = max(midbar, topbar)
  const facadeUV = vec2(plane, positionWorld.y)
  const joints = line(abs(fract(grid.y).sub(0.04)), 0.014, aa.y)
  const jointX = line(abs(fract(grid.x).sub(0.02)), 0.013, aa.x)
  const groove = line(abs(uv0.y.sub(0.93)), 0.049, aa.y).mul(ribbon)
  const grain = noise(facadeUV.mul(2))
    .sub(0.5)
    .mul(0.065)
    .add(
      noise(facadeUV.mul(vec2(0.54, 0.09)))
        .sub(0.5)
        .mul(0.09),
    )
  const surface = clamp(seed.mul(0.93).add(finish), 0, 1)
  const wall = mix(
    mix(vec3(0.29, 0.32, 0.375), vec3(0.94, 0.9, 0.82), surface),
    mix(vec3(0.22, 0.29, 0.36), vec3(0.52, 0.62, 0.71), surface),
    glazed,
  )
  const cladding = mix(
    wall,
    isAkashi
      ? mix(vec3(0.93, 0.917, 0.86), vec3(0.62, 0.675, 0.69), seed).mul(style.mul(0.19).add(0.84))
      : vec3(0.8, 0.745, 0.665).mul(seed.mul(0.43).add(0.57)),
    home.add(lodging.mul(0.68)),
  )
  const tile = cladding.add(grain).mul(
    float(1)
      .sub(joints.mul(0.23))
      .sub(jointX.mul(0.14).mul(float(1).sub(house)))
      .sub(groove.mul(0.28)),
  )
  const skyRay = reflect(direction, normalWorld)
  const reflected = fbm(skyRay.xz.mul(12).add(skyRay.y.mul(37)))
  const scatter = clamp(
    reflected.mul(0.65).add(rnd.mul(0.16)).add(skyRay.y.mul(1.9)).add(seed.mul(0.22)),
    0,
    1,
  )
  const horizonLine = fbm(vec2(skyRay.x.add(skyRay.z.mul(0.81)).mul(85), seed.mul(8)))
    .mul(0.19)
    .sub(0.143)
  const mirrored = smoothstep(horizonLine.sub(0.003), horizonLine.add(0.002), skyRay.y)
  const reflection = mix(vec3(0.055, 0.132, 0.206), vec3(0.57, 0.77, 0.93), scatter)
    .mul(0.65)
    .add(air.mul(0.22))
    .mul(mirrored.mul(0.45).add(0.55))
  const glass = mix(vec3(0.014, 0.03, 0.068), reflection.mul(mix(0.53, 1.18, glazed)), day).add(
    vec3(0.67, 0.36, 0.14).mul(dusk).mul(scatter),
  )
  const shade = smoothstep(0.54, 0.6, room).mul(smoothstep(0.36, 0.4, uv0.y.add(rnd.mul(0.43)).sub(0.36)))
  const slats = sin(uv0.y.mul(115))
    .mul(0.055)
    .mul(float(1).sub(smoothstep(0.014, 0.04, aa.y)))
  // Stable room/floor thresholds let the same rooms light up when rewinding.
  const work = officeMask.add(civic).add(hospital)
  const occupancy = office
    .mul(officeMask)
    .add(residential.mul(home))
    .add(lodging.mul(hotel))
    .add(retail.mul(store))
    .add(civic.mul(publicUse))
    .add(medical.mul(hospital))
    .add(serviceUse.mul(industrial))
  const active = mix(lightLevel, clamp(occupancy.mul(lightLevel.div(0.66)), 0, 1), autoLight)
  // Correlate lighting by suite in offices, pairs of bays in homes and individual hotel rooms.
  const unit = hash(vec2(floor(id.x.div(2)), id.y).add(seed))
  const key = mix(
    mix(mix(room.mul(0.53).add(byfloor.mul(0.41)).add(rnd.mul(0.06)), unit, home), rnd, lodging),
    byfloor.mul(0.32).add(room.mul(0.68)),
    store,
  )
  // Leave a few dim service bays and occupied suites overnight.
  const nightAuto = autoLight.mul(float(1).sub(day))
  const service = smoothstep(0.82, 0.93, hash(vec2(floor(id.x.div(3)), seed)))
    .mul(work)
    .mul(0.39)
  const afterHours = service
    .add(work.mul(0.055))
    .add(hospital.mul(0.11))
    .add(display.mul(0.08))
    .mul(nightAuto)
    .mul(clamp(lightLevel.div(0.66), 0, 1))
  const light = max(smoothstep(0.98, 1.02, key.add(active.mul(0.97))), afterHours).mul(lamps)
  const shadeCity = shadowField(heights)
  const direct = smoothstep(0.035, 0.45, dot(normalWorld, sun))
  const shadow = shadeCity.mul(direct.mul(0.37).add(0.09))
  const sunlit = float(1).sub(shadow)
  const facing = max(0, dot(skyRay, sun))
  const spec = pow(facing, 250).mul(day).mul(float(1).sub(shadeCity)).mul(glazed.mul(0.42).add(0.22))
  const bulb = mix(
    vec3(1, 0.62, 0.32),
    vec3(0.82, 0.93, 1),
    clamp(work.mul(0.65).add(rnd.mul(0.32)).add(store.mul(0.3)).add(hospital.mul(0.11)), 0, 1),
  )
  const power = light.mul(float(1).sub(day.mul(0.92))).mul(rnd.mul(0.35).add(0.65))
  const litGlass = glass.mul(float(1).sub(shadow.mul(0.58))).add(sunRGB.mul(spec))
  // Fine blinds, horizontal ceiling strips and desk shadows only when resolved.
  const detail = float(1).sub(smoothstep(0.04, 0.17, max(aa.x, aa.y)))
  const strip = line(abs(uv0.y.sub(0.7)), 0.018, aa.y).mul(line(cell.x, 0.205, aa.x))
  const desk = line(abs(uv0.y.sub(0.25)), 0.06, aa.y).mul(line(abs(uv0.x.sub(rnd)), 0.21, aa.x))
  const interior = bulb.mul(
    uv0.y
      .mul(0.44)
      .add(0.63)
      .add(detail.mul(strip.mul(0.57).sub(desk.mul(0.47)))),
  )
  const inside = mix(litGlass, interior.mul(emission), power)
  const windows = mix(inside, inside.mul(0.57).add(day.mul(0.24)).add(slats), shade).mul(
    float(1).sub(bars.mul(0.62)),
  )
  const belt = smoothstep(0, 0.035, grid.y).mul(smoothstep(0, 0.035, layoutUV.z.sub(grid.y)))
  const seams = line(abs(fract(plane.mul(0.54)).sub(0.5)), 0.018, clamp(fwidth(plane).mul(0.28), 0.001, 0.5))
  const louvres = cladding
    .add(grain)
    .mul(float(0.79).sub(seams.mul(0.18)))
    .add(
      sin(rel.mul(12))
        .mul(0.033)
        .mul(float(1).sub(smoothstep(0.06, 0.25, fwidth(rel)))),
    )
  const casing = lit(tile)
    .mul(sunlit)
    .mul(float(1).sub(frame.mul(0.66)))
  // When a pixel spans several windows, retain the expected luminous area.
  const footprint = max(aa.x, aa.y)
  const unresolved = smoothstep(0.17, 0.72, footprint).mul(float(1).sub(day))
  const litFraction = clamp(active.sub(0.16).mul(1.38).add(afterHours).add(byfloor.sub(0.5).mul(0.27)), 0, 1)
  const groupLight = mix(light, litFraction.mul(lamps), smoothstep(0.34, 1.15, footprint))
  const coverage = w.mul(h).mul(4).mul(0.81)
  const meanWindow = mix(litGlass, bulb.mul(emission), groupLight.mul(0.85))
  const coarse = mix(casing, meanWindow, coverage)
  const rail = home
    .sub(house)
    .mul(max(line(abs(uv0.y.sub(0.12)), 0.042, aa.y), line(abs(uv0.y.sub(0.37)), 0.018, aa.y)))
    .mul(detail)
  const curtain = lodging
    .mul(smoothstep(0.13, 0.23, cell.x))
    .mul(detail)
    .mul(0.6)
  const roomGlass = mix(
    windows,
    lit(vec3(0.75, 0.689, 0.6))
      .mul(sunlit)
      .add(bulb.mul(power).mul(0.35)),
    curtain,
  )
  const front = mix(mix(casing, roomGlass, pane), coarse, unresolved)
  const outer = mix(lit(louvres).mul(sunlit), mix(front, casing.mul(0.88), rail), belt)
  const shadeLow = isAkashi
    ? day.mul(0.21).add(0.87)
    : smoothstep(-18, 55, positionWorld.y).mul(0.35).add(0.65)
  const rgb = mix(lit(tile).mul(sunlit), outer, vertical).mul(shadeLow)
  const tint = vec3(0.25, 0.68, 0.99)
    .mul(officeMask)
    .add(vec3(1, 0.68, 0.28).mul(housing))
    .add(vec3(0.81, 0.52, 1).mul(lodging))
    .add(vec3(1, 0.37, 0.43).mul(shop))
    .add(vec3(0.25, 0.83, 0.72).mul(civic))
    .add(vec3(0.96, 0.96, 0.96).mul(hospital))
    .add(vec3(0.8, 0.88, 0.33).mul(mixed))
    .add(vec3(0.56, 0.62, 0.69).mul(industrial))
  return mat(mix(fog(rgb, 0.000205), tint.mul(0.77).add(rgb.mul(0.24)), useMap))
}
let state = 41278
function random() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return state / 4294967296
}
function ground(dem, park, far) {
  const alt = (x, y) =>
    dem[
      Math.max(0, Math.min(500, Math.round(y / 16) + 250)) * 501 +
        Math.max(0, Math.min(500, Math.round(x / 16) + 250))
    ] /
      10 -
    43
  const land = new T.PlaneGeometry(8000, 8000, 500, 500)
  land.rotateX(-Math.PI / 2)
  const pos = land.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, alt(pos.getX(i), -pos.getZ(i)) - 0.6)
  land.computeVertexNormals()
  const turf = material('ground', 'turf')
  tiledMesh(scene, land, turf, 512, false, T)
  for (const kind of ['water', 'paths']) {
    const arr = []
    for (const face of park[kind]) for (const [x, y] of face) arr.push(x, alt(x, y) + 0.55, -y)
    add(triangles(arr), material('ground', kind))
  }
  sites.find((s) => s[0] === '富士山').splice(1, 3, ...fujiSummit(far))
  for (let layer = 0; layer < 3; layer++) {
    let arr = [],
      r = 5000 + layer * 2500
    function pt(t, base) {
      let a = (t * Math.PI) / 2048
      return [r * Math.sin(a), base ? -500 : (far[layer * 4096 + (t % 4096)] * r) / 1e5, -r * Math.cos(a)]
    }
    for (let i = 0; i < 4096; i++)
      arr.push(...pt(i), ...pt(i + 1), ...pt(i, 1), ...pt(i + 1), ...pt(i + 1, 1), ...pt(i, 1))
    add(triangles(arr), material('far', layer))
  }
  const nearby = [],
    greenery = [],
    shades = [],
    crowns = [],
    rounded = [],
    tints = [],
    tree = new T.IcosahedronGeometry(1, 0).attributes.position
  const tagged = []
  for (const [index, [x, y]] of park.trees.entries()) {
    if (x * x + y * y < 3000) continue
    let size = 3 + random() * 5,
      base = alt(x, y) + size * 0.9,
      tint = random()
    const tag = treeTags[index]
    if (tag && Math.hypot(x - tag[1], y - tag[2]) < 0.2) {
      tagged.push([tag[0], x, alt(x, y) - 0.55, -y, (size * 2.28 + 2) / 10, tint * 6.28])
      continue
    }
    const r = Math.hypot(x, y)
    if (r < 255) {
      nearby.push([x, -y, 2 + size * 2.28, r < 102])
      continue
    }
    for (let l = 0; l < (x * x + y * y < 140000 ? 4 : 1); l++) {
      let h = base + size * (l ? 0.7 : 0),
        r = size * (l ? 0.62 : 1.08),
        cx = x + (l ? Math.sin(l * 2.1) * r : 0),
        cy = y + (l ? Math.cos(l * 2.1) * r : 0)
      if (x * x + y * y < 600 * 600) {
        const m = Math.hypot(cx, cy),
          dx = cy / m,
          dz = cx / m
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          greenery.push(cx + dx * r * 1.18 * u, h + r * 1.49 * v, -cy + dz * r * 1.18 * u)
          shades.push(u, v, tint)
        }
      }
      for (let i = 0; i < tree.count; i++) {
        let dh = tree.getY(i)
        rounded.push(tree.getX(i), dh, tree.getZ(i))
        crowns.push(cx + r * tree.getX(i), h + dh * r * 1.25, -cy + r * tree.getZ(i))
        tints.push(
          0.13 + tint * 0.17 + dh * 0.064,
          0.31 + tint * 0.17 + dh * 0.105,
          0.21 - tint * 0.086 + dh * 0.054,
        )
      }
    }
  }
  const stand = grounds({
    scene, angle: 0, depth: 0, surface,
    model({ part }) {
      for (const [key, x, y, z, scale, turn] of tagged)
        part(key, x, y, z, { foliage: 'spray-' + key }, scale, scale, scale, turn)
    },
  })
  stand.position.y = 0
  tokyoTrees(scene, nearby, (x, z) => alt(x, -z) - 0.55)
  const twigs = triangles(greenery)
  twigs.setAttribute('crown', geometry(shades))
  add(twigs, material('ground', 'foliage'))
  const g = triangles(crowns)
  // Light a crown as one round mass rather than as twenty facets.
  g.setAttribute('normal', geometry(rounded))
  g.setAttribute('leaf', geometry(tints))
  add(g, material('ground', 'crowns'))
}
function groundMaterial(kind) {
  const dapple = () => shadowFactor.mul(0.48).add(0.52).mul(openness())
  if (kind === 'turf') {
    const cover = fbm(positionWorld.xz.mul(0.18)).add(noise(positionWorld.xz.mul(2)).mul(0.21))
    return mat(fog(lit(mix(vec3(0.16, 0.255, 0.105), vec3(0.39, 0.46, 0.24), cover)).mul(dapple())))
  }
  if (kind === 'water') return mat(fog(air.mul(vec3(0.4, 0.62, 0.8))))
  if (kind === 'paths') return mat(fog(lit(textured('paths', vec3(0.67, 0.64, 0.55), sun)).mul(dapple())))
  if (kind === 'crowns')
    return mat(
      fog(
        lit(attribute('leaf', 'vec3'))
          .mul(fbm(positionWorld.xz.add(positionWorld.y).mul(2.4)).mul(1.6).add(0.18))
          .mul(openness({ foliage: true })),
      ),
    )
  const leaf = attribute('crown', 'vec3'),
    P = leaf.xy.add(leaf.z.mul(7))
  const rough = fbm(P.mul(4.5))
    .mul(0.48)
    .add(fbm(P.mul(38)).mul(0.26))
  const amount = rough.sub(length(leaf.xy)).add(0.47)
  const tint = mix(vec3(0.1, 0.26, 0.18), vec3(0.39, 0.46, 0.15), leaf.z)
  const foliage = mat(fog(tint.mul(rough.mul(2.7).add(leaf.y.mul(0.28))).mul(day.mul(0.91).add(0.14))))
  foliage.opacityNode = smoothstep(0.001, 0.05, amount)
  foliage.alphaTest = 0.45
  return foliage
}
const farMaterial = (layer) => mat(mix(vec3(0.04, 0.068, 0.13), air.mul(0.65 + layer * 0.1), day.add(0.12)))
const terraceGroup = new T.Group(),
  detailGroup = new T.Group()
scene.add(terraceGroup, detailGroup)
const cube = new T.BoxGeometry()
function box(arr, x, y, z, w, h, d, angle = 0) {
  let sinA = Math.sin(angle),
    cosA = Math.cos(angle)
  const q = cube.attributes.position
  for (const i of cube.index.array) {
    const px = q.getX(i) * w,
      pz = q.getZ(i) * d
    arr.push(x + px * cosA + pz * sinA, y + q.getY(i) * h, z - px * sinA + pz * cosA)
  }
}
function part(group, arr, m) {
  if (!arr.length) return
  group.add(new T.Mesh(triangles(arr), m))
}
function roofDetails(bin, grids) {
  const close = grounds({
    scene: detailGroup,
    angle: 0,
    depth: 0,
    surface,
    model: (api) => roofline(bin, api, grids),
  })
  close.position.y = 0
  for (const mesh of close.children) mesh.castShadow = true
  const towers = [],
    steel = [],
    vents = [],
    visited = new Set()
  for (let i = 0; i < bin.length; i += 11) {
    let top = bin[i + 10] / 8
    if (top < 6 || bin[i + 2] !== bin[i + 10] || bin[i + 5] !== bin[i + 10] || bin[i + 8] !== bin[i + 10])
      continue
    let area =
      Math.abs(
        (bin[i + 3] - bin[i]) * (bin[i + 7] - bin[i + 1]) - (bin[i + 6] - bin[i]) * (bin[i + 4] - bin[i + 1]),
      ) / 128
    if (area < 155) continue
    // Keep the entire equipment housing inside a single roof triangle.
    const edge = (a, b) => Math.hypot(bin[i + a] - bin[i + b], bin[i + a + 1] - bin[i + b + 1]) / 8
    const ab = edge(0, 3),
      bc = edge(3, 6),
      ca = edge(6, 0),
      perimeter = ab + bc + ca
    const radius = (2 * area) / perimeter
    if (radius < 4.6) continue
    const incenter = (k) => (bin[i + k] * bc + bin[i + k + 3] * ca + bin[i + k + 6] * ab) / (8 * perimeter)
    const x = incenter(0),
      z = -incenter(1)
    if (Math.hypot(x, z) > 2350) continue
    let key = Math.round(x / 75) + '_' + Math.round(z / 75) + '_' + top
    if (visited.has(key)) continue
    visited.add(key)
    let h = 2 + random() * 4,
      w = Math.min(6 + random() * 7, 2 * Math.sqrt(radius * radius - 3.2 ** 2) - 0.4),
      a = Math.atan2(bin[i + 4] - bin[i + 1], bin[i + 3] - bin[i])
    box(towers, x, top + h / 2, z, w, h, 6, a)
    box(steel, x, top + h, z, w + 0.4, 0.38, 6.4, a)
    for (let j = -1; j <= 1; j++)
      box(vents, x + j * 1.8 * Math.cos(a), top + h + 0.65, z - j * 1.8 * Math.sin(a), 1.5, 1.3, 1.8, a)
    if (random() < 0.46) {
      let len = 5 + random() * 11
      box(steel, x, top + h + len / 2, z, 0.24, len, 0.24)

      for (let j = 1; j <= 3; j++)
        box(steel, x, top + h + len * 0.67 + j * 0.82, z, 2.5 - j * 0.32, 0.13, 0.14, a)
    }
  }
  part(detailGroup, towers, material('roof', 'towers'))
  part(detailGroup, steel, material('roof', 'steel'))
  part(detailGroup, vents, material('roof', 'vents'))
}
function roofMaterial(kind) {
  if (kind === 'towers') return mat(fog(lit(vec3(0.37, 0.43, 0.48).add(sin(positionWorld.y.mul(14)).mul(0.045)))))
  return mat(fog(lit(kind === 'steel' ? vec3(0.19, 0.23, 0.27) : vec3(0.61, 0.62, 0.63))))
}
const deckSurface = (key) => (key === 'deck' || key === 'roofFelt' ? material('deck', key) : surface(key))
function deckMaterial(key) {
  const top = key === 'deck'
  const p = positionLocal.xz
  const { color, shade } = deckLayer(p, sun, top)
  return mat(lit(textured(key, color, sun)).mul(float(1).sub(shade.mul(0.44).mul(day).mul(cast))))
}
function terrace() {
  grounds({ scene: terraceGroup, model: rooftop, angle: 0, depth: 0, surface: deckSurface })
}
for (const [key, val] of [
  ['cloud', cloudLevel],
  ['finish', finish],
  ['lit', lightLevel],
]) {
  $(key).oninput = (e) => {
    val.value = +e.target.value / 100
    draw()
  }
}
$('roof').onclick = () => {
  $('roof').classList.toggle('on', (terraceGroup.visible = !terraceGroup.visible))
  draw()
}
$('kit').onchange = (e) => {
  detailGroup.visible = e.target.checked
  draw()
}

// Octagonal eaves aligned to the OSM ring. Y=0 is the observer's eye.
function budokan() {
  const x = -290.4,
    z = -200.2,
    offset = 8.7 * rad
  const copper = [],
    ridges = [],
    ochre = [],
    edge = [],
    drum = [],
    fins = [],
    plinth = [],
    dark = [],
    orb = []
  const quad = (dst, a, b, c, d) => dst.push(...a, ...b, ...c, ...a, ...c, ...d)
  const circle = (a, r, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]
  const vertex = (k, t, r, y, lift = 0) => {
    const a = offset + (k * Math.PI) / 4,
      b = a + Math.PI / 4
    return [
      x + r * ((1 - t) * Math.cos(a) + t * Math.cos(b)),
      y + lift * (2 * t - 1) ** 2,
      z + r * ((1 - t) * Math.sin(a) + t * Math.sin(b)),
    ]
  }
  function band(dst, bottom, top, n = 16) {
    for (let k = 0; k < 8; k++)
      for (let j = 0; j < n; j++) {
        const p = (i, row) => vertex(k, i / n, ...row)
        quad(dst, p(j, bottom), p(j, top), p(j + 1, top), p(j + 1, bottom))
      }
  }
  // Radial slope is steepest towards the lantern. The corners lift near the rim.
  const slope = (r) => {
    const t = (r - 4) / 52
    return [r, 16.45 - 14.35 * (1 - (1 - t) ** 1.47), 0.07 + 1.53 * t ** 3]
  }
  for (let j = 0; j < 32; j++) {
    const inner = slope(4 + (j * 52) / 32),
      outer = slope(4 + ((j + 1) * 52) / 32)
    band(copper, inner, outer, 32)
    for (let i = 0; i < 8; i++) {
      const point = (t, row, up) => {
        let a = vertex(i, t, ...row)
        a[1] += up
        return a
      }
      for (let side of [-1, 1]) {
        const L = side === 1 ? 0 : 1
        quad(
          ridges,
          point(L, inner, 0.31),
          point(L, outer, 0.31),
          point(L + (side * 0.28) / outer[0], outer, 0.02),
          point(L + (side * 0.28) / inner[0], inner, 0.02),
        )
      }
    }
  }
  band(ridges, [55.9, 2.16, 1.6], [56.09, 2.3, 1.6])
  band(ochre, [56, 0.14, 1.6], [56, 2.16, 1.6])
  band(edge, [56, -0.12, 1.6], [56, 0.14, 1.6])
  band(dark, [53, -0.41, 1.6], [56, -0.12, 1.6])
  // Layered fascia and closely spaced divisions under the turned-up corners.
  for (const y of [0.26, 0.43, 1.88, 2.04]) band(edge, [56.055, y, 1.6], [56.055, y + 0.062, 1.6], 32)
  for (let k = 0; k < 8; k++)
    for (let j = 0; j < 64; j++) {
      const u = j / 64
      quad(
        edge,
        vertex(k, u, 56.063, 0.48, 1.6),
        vertex(k, u, 56.063, 1.88, 1.6),
        vertex(k, u + 0.001, 56.063, 1.88, 1.6),
        vertex(k, u + 0.001, 56.063, 0.48, 1.6),
      )
    }
  band(drum, [4, 16.4], [3.76, 16.85])
  band(edge, [3.85, 16.85], [3.85, 19.43])
  band(ridges, [4, 19.43], [4, 19.68])
  band(copper, [4, 19.68], [2.42, 19.96])
  band(dark, [2.42, 19.94], [2.42, 20.25])
  for (let k = 0; k < 8; k++)
    for (let n = 0; n < 13; n++) {
      const t = n / 13
      quad(
        fins,
        vertex(k, t, 3.91, 16.9),
        vertex(k, t, 3.91, 19.41),
        vertex(k, t + 0.024, 3.91, 19.41),
        vertex(k, t + 0.024, 3.91, 16.9),
      )
    }
  for (let j = 0; j < 5; j++) {
    let y = 16.98 + j * 0.48
    band(fins, [3.94, y], [3.94, y + 0.053])
  }
  // Golden ornament, 5.15 m diameter, 3.35 m high. Cubic curve of revolution.
  const concrete = [],
    blades = [],
    gallery = []
  // Recessed wall, projecting gallery, upper ventilation screens and angled struts.
  band(plinth, [39, -19], [39, -7])
  band(gallery, [39, -7], [51, -5.9])
  band(dark, [51, -5.9], [51, -1.22])
  band(dark, [51, -1.22], [54, -0.26, 1.6])
  band(concrete, [39, -8], [43, -7.35])
  band(concrete, [43, -7.35], [43, -6.95])
  band(concrete, [51.2, -5.95], [51.2, -5.56])
  band(blades, [51.2, -1.36], [51.2, -1.08])
  for (let k = 0; k < 8; k++) {
    const angle = offset + ((k + 0.5) * Math.PI) / 4
    for (let i = 0; i < 65; i++) {
      let [xx, yy, zz] = vertex(k, i / 65, 51.24, -3.47)
      box(blades, xx, yy, zz, 0.48, 4.27, 0.16, -angle)
    }
    for (let i = 0; i < 18; i++) {
      const [xx, yy, zz] = vertex(k, i / 18, 39.2, -11.6)
      box(concrete, xx, yy, zz, 0.48, 8.4, 0.22, -angle)
    }
    for (let t of [0.048, 0.5, 0.952]) {
      const a = V(...vertex(k, t, 39.1, -10.5)),
        b = V(...vertex(k, t, 54.7, -0.46, 1.15)),
        v = b.clone().sub(a)
      const rib = new T.BoxGeometry(0.91, v.length(), 1.04)
      rib.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()))
      rib.translate(...a.lerp(b, 0.5).toArray())
      for (const i of rib.index.array)
        concrete.push(...rib.attributes.position.array.subarray(i * 3, i * 3 + 3))
    }
  }
  const curve = new T.CatmullRomCurve3(
    [
      [1.97, 0],
      [2.48, 0.42],
      [2.575, 0.95],
      [2.31, 1.65],
      [1.6, 2.12],
      [0.55, 2.57],
      [0.12, 2.86],
      [0, 3.35],
    ].map(([r, h]) => V(r, h, 0)),
  )
  const g = new T.LatheGeometry(
    curve.getPoints(40).map((v) => new T.Vector2(v.x, v.y)),
    112,
  )
  g.translate(x, 20.025, z)
  add(g, material('budokan', 'gleam'))
  const coat = material('budokan', 'coat')
  const paint = (arr, c) => {
    add(triangles(arr), coat).userData.ink = c
  }
  const panelAxes = []
  for (let i = 0; i < 8; i++) {
    const angle = offset + ((i + 0.5) * Math.PI) / 4
    panelAxes.push([Math.cos(angle), Math.sin(angle)])
  }
  const roofMesh = triangles(copper),
    axes = []
  for (let i = 0; i < copper.length; i += 9) {
    const theta = Math.atan2(
      copper[i + 2] + copper[i + 5] + copper[i + 8] - 3 * z,
      copper[i] + copper[i + 3] + copper[i + 6] - 3 * x,
    )
    const axis = panelAxes[(Math.floor((theta - offset) / (Math.PI / 4)) + 8) % 8]
    for (let j = 0; j < 3; j++) axes.push(...axis, 0)
  }
  roofMesh.setAttribute('panelAxis', geometry(axes))
  add(roofMesh, material('budokan', 'verdigris'))
  paint(concrete, [0.72, 0.7, 0.62])
  paint(blades, [0.43, 0.44, 0.42])
  paint(plinth, [0.18, 0.23, 0.24])
  paint(gallery, [0.29, 0.26, 0.22])
  paint(ridges, [0.27, 0.46, 0.415])
  paint(ochre, [0.74, 0.55, 0.29])
  paint(edge, [0.125, 0.144, 0.142])
  paint(fins, [0.36, 0.38, 0.345])
  paint(drum, [0.18, 0.26, 0.24])
  paint(dark, [0.13, 0.105, 0.092])
}

function budokanMaterial(part) {
  if (part === 'gleam') {
    const facet = abs(normalWorld.y),
      shine = pow(max(dot(reflect(direction, normalWorld), sun), 0), 32)
    const gleam = vec3(0.93, 0.693, 0.269)
      .mul(facet.mul(0.55).add(0.41))
      .add(vec3(1, 0.98, 0.74).mul(shine))
    return mat(fog(gleam.mul(day.mul(0.79).add(0.33))))
  }
  const shade = shadowFactor.mul(0.36).add(0.64).mul(openness())
  if (part === 'coat')
    return mat(fog(lit(uniform(V()).onObjectUpdate(({ object }) => V(...object.userData.ink))).mul(shade)))
  const x = -290.4,
    z = -200.2
  const loc = positionWorld.xz.sub(vec2(x, z))
  // Use one axis per roof plane so the parallel panel seams follow its slope.
  const side = attribute('panelAxis', 'vec3').xy
  const u = dot(loc, vec2(side.y, side.x.negate()))
  const seam = abs(fract(u.mul(1.42)).sub(0.5))
  const w = clamp(fwidth(u).mul(0.8), 0.002, 0.42)
  const lines = float(1)
    .sub(smoothstep(float(0.028).sub(w), float(0.028).add(w), seam))
    .mul(float(1).sub(smoothstep(0.15, 0.4, w)))
  const patina = noise(loc.mul(0.43))
    .mul(0.047)
    .add(noise(loc.mul(3.3)).mul(0.032))
  const runoff = noise(vec2(u.mul(4), length(loc).mul(0.18)))
    .sub(0.5)
    .mul(0.074)
  const verdigris = vec3(0.455, 0.62, 0.55).add(patina).add(runoff).sub(lines.mul(0.12))
  const roofLight = day
    .mul(0.79)
    .add(0.18)
    .mul(clamp(dot(normalWorld, sun).mul(0.32).add(0.78), 0.5, 1.15))
  return mat(fog(verdigris.mul(roofLight).mul(shade)))
}
const landmarkPaint = {
  red: [0.99, 0.225, 0.074],
  ivory: [0.98, 0.965, 0.905],
  white: [0.905, 0.927, 0.96],
  cold: [0.73, 0.82, 0.9],
  steel: [0.43, 0.5, 0.6],
  slate: [0.16, 0.21, 0.27],
  black: [0.075, 0.09, 0.123],
  glass: [0.095, 0.205, 0.26],
  azure: [0.23, 0.39, 0.51],
  shine: [0.52, 0.68, 0.76],
  ochre: [0.58, 0.41, 0.295],
  sand: [0.8, 0.736, 0.613],
  stone: [0.68, 0.64, 0.56],
  tile: [0.15, 0.274, 0.28],
  patina: [0.29, 0.45, 0.426],
  bronze: [0.42, 0.32, 0.18],
  gold: [0.98, 0.74, 0.3],
  pale: [0.87, 0.844, 0.73],
  warm: [1, 0.89, 0.6],
}
// Parts read their paint from the object, so a landmark needs one or two shaders.
function landmarkMaterial(id, [hx, hy, hz], kind) {
  const paint = landmarkPaint
  const pane = kind === 'pane'
  const own = (pick) => uniform(pick('steel')).onObjectUpdate(({ object }) => pick(object.name))
  let rgb = lit(own((name) => V(...paint[name])))
  if (id === 1 || id === 2) {
    const y = positionWorld.y.sub(hy)
    const light =
      id === 1
        ? mix(vec3(1, 0.23, 0.04), vec3(1, 0.68, 0.21), smoothstep(145, 330, y))
        : mix(vec3(0.015, 0.43, 1), vec3(0.72, 0.94, 1), smoothstep(377, 603, y))
    const k = own((name) => ({ black: 0.07, slate: 0.16, steel: 0.36, glass: 0.26, warm: 1 })[name] ?? 0.89)
    const luminous = mix(light, vec3(1, 0.91, 0.64), own((name) => Number(name === 'warm')))
      .mul(emission)
      .mul(towerPower)
      .mul(float(1).sub(day))
      .mul(sin(y.mul(0.108)).mul(0.19).add(0.87))
      .mul(k)
    rgb = rgb.add(luminous)
  } else if (pane) {
    const uv = vec2(
      positionWorld.x.mul(0.84).add(positionWorld.z.mul(0.49)).div(3.2),
      positionWorld.y.add(38).div(4.35),
    )
    const random = fract(sin(dot(floor(uv), vec2(63.72, 11.87))).mul(4318.827))
    const on = smoothstep(
      0.94,
      1,
      random.add(mix(float(0.6), office, autoLight).mul(lightLevel).mul(1.38)),
    )
      .mul(lamps)
      .mul(float(1).sub(day.mul(0.94)))
    rgb = mix(
      rgb.add(air.mul(0.19).mul(day)).add(random.mul(0.08).mul(day)),
      mix(vec3(1, 0.64, 0.24), vec3(0.96, 0.97, 1), random).mul(emission),
      on,
    )
  }
  return mat(fog(rgb, id === 6 ? 0.00017 : 0.000045))
}
// Local east/up/south metres. Parts sharing a material are batched per landmark.
const places = [],
  beacons = []
function builder(id, name, center, focus, radius, detached = false) {
  const root = new T.Group(),
    parts = {},
    home = V(...center)
  root.position.copy(home)
  const item = { root, name, focus: V(...focus).add(home), radius, id }
  if (!detached) {
    scene.add(root)
    places[id] = item
  }
  function face(key, a, b, c, d) {
    const out = (parts[key] ??= [])
    out.push(...a, ...b, ...c)
    if (d) out.push(...a, ...c, ...d)
  }
  function beacon(p, type = 'red', phase = 0) {
    if (!detached) signal(home.clone().add(V(...p)), type, phase, item)
  }
  function finish() {
    const finishes = (key) => {
      const pane = id !== 1 && id !== 2 && ['glass', 'azure', 'shine'].includes(key)
      return material('landmark', id, home.toArray(), pane ? 'pane' : 'solid')
    }
    for (const [key, a] of Object.entries(parts)) {
      const mesh = new T.Mesh(triangles(a), finishes(key))
      mesh.userData.ink = landmarkPaint[key]
      mesh.name = key
      root.add(mesh)
    }
  }
  return { face, beacon, finish, root }
}
let inspecting = false,
  selected = 1,
  yaw = 0.55,
  tilt = 0.1,
  zoom = 1
const modelScene = new T.Scene()
function landmarks(grid) {
  terrace()
  const first = scene.children.length
  budokan()
  for (const mesh of scene.children.slice(first)) {
    mesh.castShadow = true
    mesh.userData.modelId = siteModels.get(sites[3]).id
  }
  for (const { asset, view, origin, focus, radius } of layout) {
    landmarkModels[asset](builder(view, sites[view][0], origin, focus, radius))
    const item = places[view]
    item.root.userData.modelId = asset
    item.asset = asset
    item.copy = item.root.clone()
    modelScene.add(item.copy)
  }
  for (const light of beacons) {
    const { x, y, z } = light.pos,
      D = Math.hypot(x, z)
    for (let r = 12; r < D - 14; r += 3) {
      const i = Math.floor(1024 + (x * r) / D / 4),
        j = Math.floor(1024 + (z * r) / D / 4)
      if (i < 0 || j < 0 || i >= 2048 || j >= 2048) break
      if (grid[i + j * 2048] * 1.2 - 53 > (r / D) * y + 2) {
        light.blocked = true
        break
      }
    }
  }
}
function signal(pos, type, phase, owner) {
  const e = document.createElement('i')
  e.className = type
  e.style.animationDelay = -phase * 1.6 + 's'
  e.dataset.site = owner?.id || 0
  $('signals').append(e)
  const lamp = { pos, e, owner, type, phase, distance: pos.length() }
  beacons.push(lamp)
  return lamp
}
function signals() {
  $('lenses').style.visibility = inspecting ? 'hidden' : ''
  if (trafficLenses.size && !inspecting) trafficLenses.project(camera, innerWidth, innerHeight)
  const brightness = 1 - smooth(-6, 0, Math.asin(sun.value.y) / rad)
  $('signals').hidden = brightness <= 0 || $('blink').value === 'off'
  $('signals').style.opacity = brightness
  $('signals').classList.toggle('steady', $('blink').value === 'steady')
  $('status').textContent = brightness <= 0 && $('blink').value !== 'off' ? '昼間消灯' : ''
  if ($('signals').hidden) return
  const zoom = inspecting
    ? 1.12
    : Math.min(1.4, Math.pow(Math.tan(16 * rad) / Math.tan(fov * 0.5 * rad), 0.28))
  const gain = Number($('gain').value) / 100
  for (const { pos, e, owner, blocked, distance, type } of beacons) {
    let hide = inspecting ? owner?.id !== selected : blocked
    if (!hide && owner) {
      const v = pos.clone().sub(owner.root.position)
      v.y = 0
      hide = v.length() > 3 && v.dot(camera.position.clone().sub(owner.root.position)) < 0
    }
    const q = pos.clone().project(camera)
    e.hidden = !!hide || q.z > 1 || q.z < 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1
    if (!e.hidden) {
      const low = type === 'low',
        d = inspecting ? 1000 : distance
      const attenuation = 1 / (1 + Math.pow(d / (low ? 2300 : 3600), 1.8))
      const diameter = Math.max(0.92, Math.min(3.2, (low ? 1.68 : 2.35) * zoom * Math.pow(2100 / d, 0.32)))
      const power = Math.min(
        1,
        gain * attenuation * Math.min(1.2, Math.pow(zoom, 0.65)) * (low ? 0.89 : 1.24),
      )
      e.style.setProperty('--diameter', diameter.toFixed(2) + 'px')
      e.style.setProperty('--power', power.toFixed(3))
      e.style.left = (1 + q.x) * 50 + '%'
      e.style.top = (1 - q.y) * 50 + '%'
    }
  }
}
$('blink').onchange = draw
$('gain').oninput = draw
function solo(on) {
  const place = places[selected]
  if (on && place && !place.copy) {
    const index = selected
    materialize(place).then(() => selected === index && solo(true))
    return
  }
  if (direct && !on) {
    const url = new URL(
      document.documentElement.dataset.staticSite
        ? 'landscape/' + view.id + '/index.html'
        : 'index.html?landscape=' + view.id,
      document.baseURI,
    )
    location.assign(url)
    return
  }
  $('level').value = 0
  if (!on && inspecting && gpuView) viewer.cancelStill()
  inspecting = on
  tracking = false
  zoom = 1
  if ((view || places[selected]?.shared) && on)
    zoom = places[selected].tall ? 0.86 : Math.min(2, 1.12 * Math.max(1, innerWidth / innerHeight))
  if (on && places[selected].bounds) {
    const { bounds: b, yaw: a, radius: r } = places[selected]
    const w = Math.abs(Math.cos(a)) * b.x + Math.abs(Math.sin(a)) * b.z
    const d = Math.abs(Math.sin(a)) * b.x + Math.abs(Math.cos(a)) * b.z
    const aspect = innerWidth / innerHeight
    zoom = Math.min(
      3,
      (2.45 * (r - d / 9)) / Math.max(w / aspect, (b.y + d * 0.15) * 1.24) / Math.min(aspect, 1),
    )
  }
  yaw = view || places[selected]?.shared ? places[selected]?.yaw || 0 : selected === 6 ? 2.58 : 0.55
  tilt = view ? 0.15 : selected === 6 ? 0.28 : 0.095
  $('hud').classList.toggle('isolated', on)
  $('title').textContent = on ? places[selected].name : view?.title || '科学技術館 屋上'
  $('solo').textContent = on ? (view ? '← 景観に戻る' : '← 屋上に戻る') : '単体表示'
  camera.clearViewOffset()
  camera.position.set(0, 0, 0)
  draw()
}
$('solo').onclick = () => solo(!inspecting)
$('level').oninput = draw
function isolate() {
  const { focus: center, radius } = places[selected]
  const focus = center.clone()
  focus.y += radius * 0.0094 * Number($('level').value)
  for (const other of places) if (other?.copy) other.copy.visible = other.id === selected
  tilt = Math.min(1.49, Math.max(-1.49, tilt))
  zoom = Math.max(0.5, Math.min(18, zoom))
  const dir = V(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt))
  camera.position.copy(focus).addScaledVector(dir, radius * 4)
  camera.fov = (2 * Math.atan(1.55 / (4 * zoom * Math.min(1, innerWidth / innerHeight)))) / rad
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.085, innerWidth, innerHeight)
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  modelScene.background = new T.Color(
    ...zenith.value
      .clone()
      .lerp(horizon.value, 0.55)
      .toArray(),
  )
  $('mag').textContent = zoom.toFixed(1) + '×'
  pendingFrame = viewer.show(modelScene, camera, sceneKey(yaw, tilt, zoom, $('level').value), false)
  signals()
}
function magnify(k) {
  if (inspecting) zoom /= k
  else fov *= k
  draw()
}
let az = view?.angle ?? 134.4,
  el = view?.pitch ?? 3.75,
  fov = view?.fov ?? 17,
  tracking = false,
  playing = false,
  show = true,
  showModels = false
function point(a, e) {
  return V(Math.sin(a * rad) * Math.cos(e * rad), Math.sin(e * rad), -Math.cos(a * rad) * Math.cos(e * rad))
}
let sites = [
  ['丸の内', 1016, -995, 99],
  ['東京タワー', -680, -3656, 308],
  ['東京スカイツリー', 5228, 2061, 592],
  ['日本武道館', -290.4, 200.2, 23.38],
  ['東京ドーム', -92, 1565, 24],
  ['富士山', 0, 0, 0],
  ['九段会館', -150, 300, 48],
  ['日比谷', 544, -1989, 150],
  ['西新宿', -5570, -250, 200],
  ['池袋', -3069, 4169, 225],
  ['太陽', 1, 1, 1],
]
if (view) {
  document.title = view.title + ' ｜ Earth Landscapes'
  $('title').textContent = view.title
  $('loc').textContent =
    (view.lat < 0 ? '南緯 ' : '北緯 ') +
    Math.abs(view.lat) +
    '°　' +
    (view.lon < 0 ? '西経 ' : '東経 ') +
    Math.abs(view.lon) +
    '°'
  $('toplink').nextSibling.textContent = view.region
  $('load').textContent = view.title + 'を準備中…'
  if (!view.timeZone) $('zone').textContent = view.zone
  $('time').value = view === lawn ? 600 : 900
  $('roof').style.display = 'none'
  for (const id of ['kit', 'towers', ...(view === lawn ? ['uses', 'blink', 'gain'] : [])])
    $(id).closest('label').style.display = 'none'
  if (view === lawn) {
    $('sources').innerHTML = '<a href="https://yerkesobservatory.org/" target="_blank">Yerkes Observatory</a>'
  }
  if (customSite || isAkashi) {
    const sources = $('sources')
    sources.replaceChildren()
    for (const [title, url] of view.sources) {
      const link = document.createElement(url ? 'a' : 'span')
      link.textContent = title
      if (url) {
        link.href = url
        link.target = '_blank'
        link.rel = 'noopener'
      }
      if (sources.childNodes.length) sources.append(' ・ ')
      sources.append(link)
    }
    if (customSite) $('uses').closest('label').style.display = 'none'
    if (view.windows === false) {
      $('light').hidden = true
      for (const key of ['lit', 'autoLight']) $(key).closest('label').style.display = 'none'
    }
    $('time').value = view.time ?? (winter ? 690 : 615)
  }
  if (direct) {
    $('jump').style.display = 'none'
    $('uses').closest('label').style.display = 'none'
  }
  if (view === lawn) $('cast').closest('label').firstChild.textContent = '日照と木漏れ日'
  $('jump').length = 1
  for (const o of buildings)
    if (o.center && isTokyo) {
      const [x, z] = o.center
      if (!view.sites.some((s) => s[0] === o.name))
        view.sites.push([
          o.name,
          (view.angle + Math.atan2(x, -z) / rad + 360) % 360,
          Math.atan2(o.height * 0.62, Math.hypot(x, z)) / rad,
        ])
    }
  sites = view.sites.map(([name, a, e], i) => {
    $('jump').add(new Option(name, i))
    return [name, Math.sin(a * rad), Math.cos(a * rad), Math.tan(e * rad)]
  })
  sites.push(['太陽', 1, 1, 1])
}
// Use the actual placement, not a name match against the entire catalogue.
// Budokan is built inside this landscape and has no standalone catalogue entry.
const siteModels = new Map()
if (!view) {
  for (const ref of layout)
    siteModels.set(
      sites[ref.view],
      catalog.find((o) => o.id === ref.asset),
    )
  // The station model already includes its offset from the plaza origin.
  const sunSite = sites.pop()
  for (const o of buildings) {
    const [x, y, z] = relativeCenter(o.center ? o : { ...o, center: [0, -105] }, plaza, [eyeX, eyeY, eyeZ])
    const site = [o.name, x, -z, y + (o.facadeHeight ?? o.height ?? 35) * 0.91]
    $('jump').add(new Option(o.name, sites.length))
    sites.push(site)
    siteModels.set(site, o)
  }
  sites.push(sunSite)
  siteModels.set(sites[3], { id: 'L000001/budokan', name: sites[3][0] })
} else {
  for (const o of buildings) {
    const site =
      customSite && o.id === view.building.id
        ? sites[0]
        : o.center
          ? sites.find((s) => s[0] === o.name)
          : sites[view === lawn ? 1 : 0]
    if (site) siteModels.set(site, o)
  }
}
// A panorama rotates about a fixed eye. Test occlusion once, in world space,
// independently of camera direction and the rendering sector culling.
// The fixed eye can also be screened by foliage outside the solid-mesh ray test.
// Keep those destinations selectable, but omit both kinds of floating label.
const hiddenByTrees = new Set(view?.hiddenByTrees)
const anchors = new Map()
function findModelAnchors() {
  scene.updateMatrixWorld(true)
  const meshes = []
  scene.traverse((obj) => {
    if (
      obj.isMesh &&
      obj.layers.isEnabled(0) &&
      (obj.geometry.attributes.building ||
        obj.userData.occluder ||
        obj.userData.modelId ||
        obj.parent.userData.modelId ||
        obj.parent === detailGroup)
    )
      meshes.push(obj)
  })
  for (const [site, model] of siteModels) {
    if (hiddenByTrees.has(model.id)) continue
    const pos = V(site[1], site[3], -site[2])
    const center = model.center && buildingCenter(model)
    // The center of an open span or courtyard can lie in empty space.
    // A local point on the structure remains valid when the eye moves.
    if (model.anchor) {
      pos.copy(
        V(...model.anchor)
          .applyAxisAngle(V(0, 1, 0), (model.rotation || 0) * rad)
          .add(V(...center)),
      )
    } else if (center && !customSite) {
      pos.set(center[0], center[1] + (model.facadeHeight ?? model.height) * 0.83, center[2])
    }
    let hit = visibleAnchor(meshes, model.id, pos, customSite ? 0 : center ? model.height : 0)
    if (!hit && customSite && center) {
      hit = visibleAnchor(
        meshes,
        model.id,
        V(center[0], center[1] + model.height * 0.55, center[2]),
        model.height,
      )
    }
    if (hit) anchors.set(site, hit)
  }
}
const labelOrder = [...sites].reverse()
const modelOrder = [...siteModels.keys(), ...labelOrder.filter((s) => !siteModels.has(s))]
for (let site of sites) {
  let btn = document.createElement('button')
  btn.textContent = site[0]
  $('marks').append(btn)
  site[4] = btn
  btn.onclick = () => {
    tracking = site[0] === '太陽'
    az = Math.atan2(site[1], site[2]) / rad
    el = Math.atan2(site[3], Math.hypot(site[1], site[2])) / rad
    if (view) {
      if (inspecting) solo(false)
      const i = sites.indexOf(site)
      const siteModel = places[i] ? i : (view === lawn || view === plaza) && i < 3 ? 0 : null
      $('solo').hidden = siteModel === null
      if (siteModel !== null) selected = siteModel
      el *= 0.62
      fov = tracking ? 42 : 45
      if (isAkashi && !tracking) {
        el = [2, 48, -17, 1, 2, 0][i]
        fov = [16, 72, 39, 24, 22, 32][i]
      }
      if (customSite && !tracking) {
        el = view.sites[i][2]
        fov = view.sites[i][3] ?? (i === 0 ? view.fov : 42)
      }
      if (view === plaza && !tracking) {
        const building = buildings.find((o) => o.name === site[0] && o.center)
        if (building) {
          const [x, z] = building.center
          const roof = Math.atan2(building.height, Math.max(25, Math.hypot(x, z) - 36)) / rad
          el = roof * 0.49
          fov = Math.max(41, roof + 11)
        }
      }
      if (view === plaza && i === 0) {
        el = 7.1
        fov = Math.min(60, Math.max(21, (34 * innerHeight) / innerWidth))
      }
      draw()
      return
    }
    const id = sites.indexOf(site)
    $('solo').hidden = !places[id]
    if (places[id]) {
      selected = id
      if (id === 1) {
        el = 4.48
        fov = 2.1
      }
      if (id === 2) {
        el = 4.4
        fov = 5.5
      }
      if (id === 6) {
        el = 1.25
        fov = 19
      }
      if (inspecting) solo(true)
    } else {
      if (inspecting) solo(false)
      fov = 42
    }
    if (places[id]?.shared) {
      el *= 0.52
      fov = Math.max(7, Math.abs(el) * 3.4)
    }
    if (id === 0) {
      el = view?.pitch ?? 3.75
      fov = 17
    }
    if (id === 7) {
      az = 164.5
      el = 2.1
      fov = 17.1
    }
    if (id === 8 || id === 9) {
      el = 2.5
      fov = 16
    }
    if (site[0] === '富士山') fov = 5
    if (site[0] === '日本武道館') {
      el = 1.65
      fov = Math.min(72, Math.max(8.8, (23 * innerHeight) / innerWidth))
    }
    draw()
  }
}
for (let i = -10; i <= 10; i++) $('compass').append(document.createElement('span'))
const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
// Coalesce rapid camera/clock changes while the GPU is still drawing. Only
// submit the latest view, so releasing a drag doesn't replay stale positions.
let queued = false
const quick = packed && !target && usePackedGPU(params)
let preparingGPU = quick
let gpuView, pendingFrame
// Everything that changes the picture except the direction of view.
// Bumped when geometry arrives, so that resting pictures are drawn again.
let revision = 0
const sceneKey = (...rest) =>
  [
    revision,
    lightKey,
    inspecting && selected,
    inspecting ? null : lightPhase,
    ...[lamps, lightLevel, cloudLevel, finish, cast, autoLight, useMap, towerPower].map((u) => u.value),
    terraceGroup.visible,
    detailGroup.visible,
    ...rest,
  ].join()
const viewer = createViewer(renderer, {
  night: () => 1 - day.value,
  onRest: () => {
    const moved = moveSun(lightKey, true)
    return fitShadows() || moved
  },
  onSample: (i) => (shadows.turn.value = i * 2.4),
  transparent: embed,
  onPresent: () => host?.onFrame?.(),
  onSettled: () => {
    canvas.dataset.settled = 'true'
    report()
  },
})
const gauge = params.has('perf') ? document.body.appendChild(document.createElement('pre')) : null
if (gauge)
  gauge.style.cssText =
    'position:fixed;left:8px;bottom:8px;margin:0;padding:6px 9px;font:11px/1.5 monospace;color:#dff;background:#012b;z-index:9;pointer-events:none'
function report() {
  if (!gauge) return
  const { gpu, still, renders, reused, quality, samples } = viewer.stats
  gauge.textContent = `GPU ${gpu.toFixed(1)} ms/frame（移動中の解像度 ${Math.round(quality * 100)}%）
描画 ${renders} 回・使い回し ${reused} 回・蓄積 ${samples} 枚（1枚 ${still.toFixed(1)} ms）`
}
// A host may set a time between minutes, which the slider drops.
let scripted
function clockMinute() {
  return scripted && scripted.shown === $('time').value ? scripted.minute : +$('time').value
}
function draw() {
  if (preparingGPU || queued || opening?.busy) return
  queued = true
  if (pendingFrame) pendingFrame.then(() => requestAnimationFrame(frame))
  else requestAnimationFrame(frame)
}
function frame() {
  queued = false
  canvas.dataset.settled = 'false'
  report()
  let t = clockMinute()
  for (const update of clocks) update(t)
  const [east, north, up] = solar.direction(t)
  const altitude = Math.asin(up) / rad
  // Shading follows the sun up to an hour per second. Faster playback eases
  // into one fixed afternoon light, and the exact sun returns when it slows.
  const fast = playing && +$('speed').value > 3600
  if (fast && !steady) steady = { light: solar.direction(solar.noon + 120), minute: Math.round(solar.noon + 120) }
  blend = Math.max(0, Math.min(1, blend + (fast ? 0.25 : -0.25)))
  if (!blend && !fast) steady = null
  lightKey = blend ? 'steady ' + blend : date + ' ' + t
  sunDisc.value = 1 - blend
  let light = [east, north, up]
  if (blend) {
    light = light.map((v, i) => v + (steady.light[i] - v) * blend)
    const size = Math.hypot(...light) || 1
    light = light.map((v) => v / size)
    if (blend === 1) t = steady.minute
    if (blend < 1) requestAnimationFrame(draw)
  }
  sun.value.set(light[0], light[2], -light[1])
  if (inspecting && (view === plaza || places[selected]?.shared))
    sun.value.applyAxisAngle(V(0, 1, 0), plaza.angle * rad)
  if (!gpuView || inspecting) moveSun(lightKey)
  if (!direct) cover.active.value = lampMap.active.value = Number(!inspecting)
  let h = Math.asin(light[2]) / rad
  const d = (day.value = smooth(-5, 12, h)),
    u = (dusk.value = smooth(-9, 0, h) * (1 - smooth(0, 13, h)))
  sunRGB.value.set(1, 0.59 + 0.37 * d, 0.2 + 0.68 * d).multiplyScalar(smooth(-1, 0, h))
  horizon.value
    .set(0.08, 0.125, 0.24)
    .lerp(V(0.83, 0.917, 0.99), d)
    .lerp(V(1, 0.64, 0.41), u * 0.8)
  zenith.value
    .set(0.012, 0.021, 0.07)
    .lerp(V(0.12, 0.44, 0.8), d)
    .lerp(V(0.27, 0.28, 0.53), u * 0.65)
  // Local civil time.  The endpoints meet at midnight.
  const curve = (values) => {
    const i = values.findIndex(([minute]) => minute > t),
      [a, x] = values[i - 1],
      [b, y] = values[i]
    return x + (y - x) * smooth(a, b, t)
  }
  hotel.value = curve([
    [0, 0.6],
    [180, 0.2],
    [420, 0.48],
    [720, 0.18],
    [1080, 0.55],
    [1260, 0.85],
    [1440, 0.6],
  ])
  retail.value = curve([
    [0, 0.15],
    [180, 0.05],
    [480, 0.24],
    [630, 0.9],
    [1080, 0.95],
    [1260, 0.8],
    [1340, 0.31],
    [1440, 0.15],
  ])
  publicUse.value = curve([
    [0, 0.1],
    [180, 0.05],
    [510, 0.73],
    [1080, 0.7],
    [1260, 0.25],
    [1440, 0.1],
  ])
  medical.value = curve([
    [0, 0.25],
    [180, 0.2],
    [510, 0.71],
    [1080, 0.8],
    [1260, 0.5],
    [1440, 0.25],
  ])
  serviceUse.value = curve([
    [0, 0.14],
    [210, 0.09],
    [500, 0.43],
    [1080, 0.48],
    [1260, 0.21],
    [1440, 0.14],
  ])
  office.value = curve([
    [0, 0.35],
    [210, 0.235],
    [300, 0.24],
    [360, 0.31],
    [540, 0.78],
    [990, 0.82],
    [1110, 0.72],
    [1260, 0.57],
    [1380, 0.43],
    [1440, 0.35],
  ])
  residential.value = curve([
    [0, 0.38],
    [240, 0.065],
    [430, 0.41],
    [640, 0.21],
    [930, 0.23],
    [1080, 0.53],
    [1230, 0.81],
    [1350, 0.69],
    [1440, 0.38],
  ])
  $('clock').textContent = clockText(clockMinute())
  $('alt').textContent = '太陽高度 ' + altitude.toFixed(1) + '°'
  sites.at(-1).splice(1, 3, east, north, up)
  if (tracking) {
    az = Math.atan2(east, north) / rad
    el = altitude
  }
  showSunlight()
  $('elev').textContent = '仰角 ' + el.toFixed(1) + '°　縦画角 ' + fov.toFixed(1) + '°'
  $('sun').classList.toggle('on', tracking)
  az = ((az % 360) + 360) % 360
  el = Math.max(-89, Math.min(89, el))
  fov = Math.max(0.65, Math.min(80, fov))
  if (inspecting) {
    isolate()
    $('load').style.display = 'none'
    return
  }
  camera.fov = fov
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  camera.lookAt(point(az, el))
  camera.updateMatrixWorld()
  if (opening) $('marks').hidden = false
  // Keep the horizon available for labels on short landscape displays.
  const labelMin = Math.min(110, innerHeight * 0.29)
  const labelMax = innerHeight - Math.min(150, innerHeight * 0.41)
  let busy = []
  for (let site of showModels ? modelOrder : labelOrder) {
    const [name, x, y, z, b] = site
    const building = siteModels.get(site)
    const model = showModels && building
    // A catalogue direction can be behind a nearer facade. Both Tokyo label
    // modes must point to a surface actually seen from this particular eye.
    const needsSurface = model || (isTokyo && building)
    if ((building && hiddenByTrees.has(building.id)) || (needsSurface && !anchors.has(site))) {
      b.hidden = true
      continue
    }
    const q = (needsSurface ? anchors.get(site).clone() : V(x, z, -y))
        .normalize()
        .multiplyScalar(1000)
        .project(camera),
      left = (innerWidth * (1 + q.x)) / 2
    let top = (innerHeight * (1 - q.y)) / 2 - 30
    b.hidden =
      (!model && (!show || (!view && siteModels.get(site)?.landscape))) ||
      q.z > 1 ||
      q.z < 0 ||
      left < 0 ||
      left > innerWidth ||
      top < labelMin ||
      top > labelMax ||
      (name === '太陽' && altitude < 0)
    if (b.hidden) continue
    const width = model ? b.offsetWidth / 2 + 4 : 64
    const center = Math.max(width, Math.min(innerWidth - width, left))
    const collision = () =>
      busy.some(([a, c, w]) => Math.abs(a - center) < width + w + 6 && Math.abs(c - top) < 56)
    let lift = 0
    while (model && collision() && top > labelMin + 58) {
      lift += 58
      top -= 58
    }
    if (collision()) {
      b.hidden = true
      continue
    }
    b.style.left = center + 'px'
    b.style.top = top + 'px'
    b.style.setProperty('--lift', lift + 'px')
    b.style.setProperty('--anchor', left - center + 'px')
    busy.push([center, top, width])
  }
  $('picked').hidden = !(showModels && pickAhead)
  if (!$('picked').hidden) $('picked').textContent = pickedText()
  $('az').textContent = az.toFixed(1) + '°'
  $('mag').textContent = (42 / fov).toFixed(1) + '×'
  document.querySelectorAll('#compass span').forEach((span, i) => {
    let v = (Math.floor(az / 5) + i - 10) * 5
    span.style.left = 175 + (v - az) * 4 + 'px'
    span.textContent =
      v % 45 === 0
        ? ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][(v / 45 + 8) % 8]
        : v % 15 === 0
          ? (v + 360) % 360
          : ''
  })
  for (const o of scene.children)
    if (o.userData.sector !== undefined) {
      const halfAngle = Math.atan(Math.tan((fov * rad) / 2) * camera.aspect * OVERSCAN) / rad
      o.visible =
        Math.abs(el) + fov / 2 > 65 ||
        Math.abs(((o.userData.sector - az + 540) % 360) - 180) <
          halfAngle / Math.max(0.3, Math.cos((Math.abs(el) + fov / 2) * rad)) + 27
    }
  signals()
  if (opening) {
    const current = [+az.toFixed(6), el, fov, clockMinute(), innerWidth, innerHeight].join()
    if (opening.view === current && opening.date === date && opening.next < 2) {
      $('marks').hidden = $('signals').hidden = true
      $('lenses').style.visibility = 'hidden'
      opening.busy = true
      const stage = opening.next++
      const hidden = opening.layers.slice(stage + 1).flat()
      pendingFrame = partialView(scene, opening.backdrop, hidden, () =>
        viewer.show(scene, camera, sceneKey('opening', stage), true, true))
      pendingFrame.then(() => {
        $('preview')?.remove()
        $('load').style.display = 'none'
        performance.mark(stage ? 'city:near' : 'city:ground')
        // Yield to the compositor before compiling the next set of materials.
        requestAnimationFrame(() => {
          opening.busy = false
          draw()
        })
      }, fail)
      return
    }
    // A drag or a time change invalidates the fixed preview immediately.
    opening.backdrop.dispose()
    opening = null
  }
  if (gpuView) {
    pendingFrame = gpuView
      .render(camera, [
        ...sun.value,
        day.value,
        ...sunRGB.value,
        0,
        ...horizon.value,
        0,
        ...zenith.value,
        0,
        cloudLevel.value,
        dusk.value,
        sunDisc.value,
        0,
        lamps.value,
        lightLevel.value,
        autoLight.value,
        finish.value,
        office.value,
        residential.value,
        hotel.value,
        retail.value,
        publicUse.value,
        medical.value,
        serviceUse.value,
        1.3 - 0.3 * day.value,
        cast.value,
        towerPower.value,
        useMap.value,
        t,
      ])
      .then(() => {
        // A reduced picture is followed by the full one.
        const reduced = pixelRatio() < fullRatio()
        pixelBudget = Infinity
        // Give the quick picture time to reach the screen before the full one is
        // queued, or a slow GPU would show only the latter.
        if (reduced)
          return requestAnimationFrame(() => setTimeout(window.onresize, Math.min(300, viewer.stats.gpu / 4)))
        canvas.dataset.settled = 'true'
        report()
        if (sharp) return
        sharp = true
        mark('full-frame')
        if (params.get('atmosphere') !== '0') gpuView.startAtmosphere(() => !inspecting)
      })
  } else pendingFrame = viewer.show(scene, camera, sceneKey())
  if (!firstFrame)
    firstFrame = pendingFrame.then(() => {
      performance.mark('city:first-frame')
      $('preview')?.remove()
      for (const task of afterFirstFrame) task()
    }, fail)
  $('load').style.display = 'none'
}
let firstFrame, opening
const afterFirstFrame = []
// A large or dense screen gets its first 3D picture with this many pixels, so
// that it appears soon; the full picture follows.
let pixelBudget = 640 * 360,
  sharp = false
const fullRatio = () => Math.min(2, devicePixelRatio)
const pixelRatio = () => Math.min(fullRatio(), Math.sqrt(pixelBudget / (innerWidth * innerHeight)))
let lightKey = '',
  blend = 0,
  steady = null
const clockText = (minute) =>
  [Math.floor(minute / 60) % 24, Math.floor(minute % 60)].map((v) => String(v).padStart(2, '0')).join(':')
// When the sun is actually in sight here, past the buildings, trees and hills.
let landscapeOutline, sunlightShown, sunlightTimer
function showSunlight() {
  if (sunlightShown === date || (playing && +$('speed').value > 600)) return
  clearTimeout(sunlightTimer)
  sunlightTimer = setTimeout(() => {
    sunlightShown = date
    const periods = landscapeOutline ? sunlight(landscapeOutline, solar) : null
    const horizon = '地平線 ' + clockText(solar.rise + 0.5) + '–' + clockText(solar.set + 0.5)
    const margin = (e) => (e < 1 ? '±1分未満' : '±' + Math.ceil(e) + '分')
    let text = horizon
    if (periods && !periods.length) text = '終日、太陽は地景に隠れます　（' + horizon + '）'
    else if (periods) {
      const first = periods[0],
        last = periods.at(-1)
      text =
        '太陽が見える ' +
        clockText(first.rise + 0.5) +
        '（' +
        margin(first.riseError) +
        '）– ' +
        clockText(last.set + 0.5) +
        '（' +
        margin(last.setError) +
        '）' +
        (periods.length > 1 ? '　途中で' + (periods.length - 1) + '回隠れる' : '') +
        '　／ ' +
        horizon
    }
    $('sunlight').textContent = text
    $('sunlight').title = (periods ?? []).map((p) => clockText(p.rise + 0.5) + '–' + clockText(p.set + 0.5)).join('、')
  }, 200)
}
$('uses').onchange = (e) => {
  useMap.value = Number(e.target.checked)
  $('legend').hidden = !e.target.checked
  draw()
}
for (const [id, u] of [
  ['autoLight', autoLight],
  ['cast', cast],
  ['towers', towerPower],
]) {
  $(id).onchange = (e) => {
    u.value = Number(e.target.checked)
    draw()
  }
}
const pointers = new Map()
function sep() {
  let [a, b] = pointers.values()
  return b ? Math.hypot(a.x - b.x, a.y - b.y) : 1
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, e)
}
canvas.onpointermove = (e) => {
  const old = pointers.get(e.pointerId)
  if (!old) return
  tracking = false
  let before = sep()
  pointers.set(e.pointerId, e)
  if (pointers.size > 1) magnify(before / Math.max(1, sep()))
  else if (inspecting) {
    yaw -= (e.x - old.x) * 0.008
    tilt += (e.y - old.y) * 0.006
  } else {
    az -= ((e.x - old.x) * fov) / innerHeight
    el += ((e.y - old.y) * fov) / innerHeight
  }
  draw()
}
canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
canvas.onwheel = (e) => {
  e.preventDefault()
  magnify(Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.0015))))
  draw()
}
$('zin').onclick = () => {
  magnify(1 / 1.5)
  draw()
}
$('zout').onclick = () => {
  magnify(1.5)
  draw()
}
$('home').onclick = () => {
  if (direct) return solo(true)
  solo(false)
  $('solo').hidden = !view
  if (view) selected = 0
  tracking = false
  az = view?.angle ?? 134.4
  el = view?.pitch ?? 3.75
  fov = view?.fov ?? 17
  draw()
}
$('light').onclick = () => {
  lamps.value = 1 - lamps.value
  $('light').classList.toggle('on', !!lamps.value)
  $('light').textContent = '窓の照明 ' + (lamps.value ? 'ON' : 'OFF')
  draw()
}
$('time').oninput = () => {
  scripted = null
  draw()
}
$('sun').onclick = () => {
  tracking = !tracking
  if (!tracking) el = 0
  draw()
}
$('modelIds').onclick = () => {
  showModels = !showModels
  if (showModels && !anchors.size) findModelAnchors()
  if (showModels && view?.objects)
    picking ??= listedSources()
      .then((sources) => picker(...sources))
      .then((pick) => {
        pickAhead = pick
        draw()
      }, console.warn)
  $('modelIds').classList.toggle('on', showModels)
  $('modelIds').setAttribute('aria-pressed', String(showModels))
  for (const [site, model] of siteModels) {
    const btn = site[4]
    btn.classList.toggle('model', showModels)
    btn.textContent = showModels ? model.name : site[0]
    if (showModels) {
      const code = document.createElement('small')
      code.textContent = model.id
      btn.prepend(code)
    }
  }
  draw()
}
$('labels').onclick = () => {
  show = !show
  $('labels').classList.toggle('on', show)
  draw()
}
// Playback in minutes of the site's clock, running over into other days.
let ticked, owed
$('play').onclick = () => {
  playing = !playing
  $('play').textContent = playing ? 'Ⅱ' : '▶'
  ticked = performance.now()
  owed = 0
  draw()
}
$('speed').onchange = draw
setInterval(() => {
  if (!playing) return
  const now = performance.now()
  // Seconds of the site per second of the viewer.
  owed += (Math.min(500, now - ticked) / 60000) * +$('speed').value
  ticked = now
  const whole = Math.floor(owed)
  if (!whole) return
  owed -= whole
  const minute = Math.floor(clockMinute()) + whole,
    days = Math.floor(minute / 1440)
  if (days) setDay(new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10))
  $('time').value = minute - days * 1440
  draw()
}, 90)
$('date').onchange = (e) => {
  if (!e.target.value) return
  setDay(e.target.value)
  draw()
}
for (const b of document.querySelectorAll('[data-t]'))
  b.onclick = () => {
    $('time').value = b.dataset.t
    draw()
  }
for (const [i, [title]] of (view?.views ?? []).entries()) $('jump').add(new Option(title, 'view-' + i))
$('jump').onchange = (e) => {
  if (e.target.value.startsWith('view-')) {
    if (inspecting) solo(false)
    tracking = false
    const preset = view.views[Number(e.target.value.slice(5))]
    az = preset[1]
    el = preset[2]
    fov = preset[3]
    e.target.value = ''
    draw()
    return
  }
  if (e.target.value !== '') {
    sites[+e.target.value][4].click()
    e.target.value = ''
  }
}
window.onkeydown = (e) => {
  if (e.key.toLowerCase() === 'h') {
    $('hud').hidden = !$('hud').hidden
    return
  }
  if (e.target.tagName === 'INPUT') return
  let k = e.key
  if (!k.startsWith('Arrow')) return
  if (inspecting) {
    yaw += { ArrowRight: 0.2, ArrowLeft: -0.2 }[k] || 0
    tilt += { ArrowUp: 0.1, ArrowDown: -0.1 }[k] || 0
    draw()
    return
  }
  tracking = false
  az += (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) * fov * 0.25
  el += (k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0) * fov * 0.25
  draw()
}
// The front bays use metre coordinates in the building frame. A whole
// suite switches together, even when the view is rotated or time is rewound.
const schedules = {
  B000041: { occupancy: publicUse, width: 53.2, rooms: 10, base: 7.7, height: 4.16 },
  B000042: { occupancy: medical, width: 53.4, rooms: 14, base: 26.24, height: 3.85 },
  B000043: { occupancy: office, width: 47.1, rooms: 11, base: 0, height: 3.53 },
  B000536: { occupancy: publicUse },
}
function scheduledLight(room, schedule) {
  const threshold = fract(sin(dot(room.add(0.5), vec2(66.37, 31.72))).mul(12871.233))
  const lit = smoothstep(threshold.sub(0.025), threshold.add(0.025), schedule.occupancy)
  return mix(float(1), lit, autoLight)
}
function glazing([w, h, rx, ry, glass, wall], key, schedule) {
  const tone = (hex) => {
    const c = new T.Color('#' + hex).convertLinearToSRGB()
    return uniform(c)
  }
  // Coordinates stay attached to each bay in both panorama and orbit views.
  const grid = uv()
  const p = abs(fract(grid).sub(0.5))
  const aa = clamp(fwidth(grid), 0.003, 0.12)
  const edge = (v, size, delta) => float(1).sub(smoothstep(float(size).sub(delta), float(size).add(delta), v))
  const half = uniform(new T.Vector2(rx * 0.5, ry * 0.5))
  const pane = edge(p.x, half.x, aa.x)
    .mul(edge(p.y, half.y, aa.y))
    .mul(float(1).sub(abs(normalWorld.y)))
  const post = key === 'postWindow'
  const curtain = key === 'blueWindow' || key === 'atriumWindow' || key === 'silverWindow'
  const shop = key === 'shopWindow' || key === 'atriumWindow' || key === 'libraryWindow'
  const frame = post ? 0.025 : curtain ? 0.006 : 0.014
  const bar = edge(p.x, frame, aa.x).add(edge(p.y, post ? 0.025 : 0.009, aa.y))
  const cell = floor(grid)
  const seed = noise(cell.add(0.5).add(floor(positionLocal.y.mul(0.2)).mul(0.17)))
  const floorSeed = noise(vec2(cell.y, floor(cell.x.div(5))))
  const eye = normalize(positionWorld.sub(cameraPosition))
  const ray = reflect(eye, normalWorld)
  const wave = seed
    .sub(0.5)
    .mul(0.025)
    .add(sin(grid.x.mul(6.28)).mul(0.004))
  const rayHeight = ray.y.add(wave)
  const angle = ray.xz.mul(11)
  // Fold the reflected landscape outline at bay boundaries, with sky above the roof line.
  const building = floor(angle)
  const roofLine = noise(building).mul(0.49).add(0.058)
  const sky = smoothstep(roofLine.sub(0.06), roofLine.add(0.045), rayHeight)
  const reflected = mix(horizon, zenith, clamp(rayHeight.mul(1.12), 0, 1))
  const reflectedFloors = smoothstep(0.76, 0.93, fract(rayHeight.mul(67))).mul(0.062)
  const cityTone = vec3(0.14, 0.185, 0.22)
    .add(noise(building.add(4)).mul(0.19))
    .sub(reflectedFloors)
  const mirror = mix(cityTone, reflected, sky)
  const glint = pow(max(dot(ray, sun), 0), 170).mul(0.61)
  const shade = shadowFactor.mul(0.39).add(0.61)
  const scatter = pow(clamp(float(1).sub(abs(dot(eye, normalWorld))), 0, 1), 3)
  const glassTone = mix(tone(glass), mirror, scatter.mul(0.27).add(curtain ? 0.55 : 0.35))
  const blindHeight = smoothstep(0.58, 0.84, seed).mul(floorSeed.mul(0.55).add(0.38))
  const slats = sin(grid.y.mul(131))
    .mul(0.039)
    .mul(float(1).sub(smoothstep(0.01, 0.06, aa.y)))
  const blinds = smoothstep(float(1).sub(blindHeight), float(1.025).sub(blindHeight), fract(grid.y))
  const shadeCloth = vec3(0.72, 0.695, 0.64).add(slats)
  const daylightGlass = mix(
    glassTone.add(glint).add(seed.sub(0.5).mul(0.106)),
    shadeCloth,
    blinds.mul(shop ? 0.16 : curtain ? 0.18 : 0.39),
  )
    .mul(day.mul(0.93).add(0.109))
    .mul(shade)
  let active = smoothstep(shop ? 0.12 : 0.37, shop ? 0.23 : 0.48, seed.mul(0.54).add(floorSeed.mul(0.46)))
  if (schedule) {
    const room = vec2(floor(cell.x.div(2)), cell.y)
    active = scheduledLight(room, schedule).mul(seed.mul(0.35).add(0.65))
  } else if (customSite) {
    // Parcel, storey and room stay fixed when panning or moving the clock.
    const parcel = attribute('pane', 'float')
    const room = floor(vec2(cell.x.div(2), cell.y))
    const r = fract(sin(dot(room, vec2(66.37, 31.72)).add(parcel.mul(253))).mul(12871.233))
    const chance =
      key === 'atriumWindow' ? residential : key === 'hotelWindow' ? hotel : shop ? retail : office
    const occupancy = mix(float(1), chance, autoLight)
    active = smoothstep(r.sub(0.065), r.add(0.065), occupancy).mul(seed.mul(0.41).add(0.59))
  }
  const glow = lamps
    .mul(lightLevel)
    .mul(mix(float(1), float(1).sub(day), autoLight))
    .mul(active)
  const strip = edge(abs(fract(grid.y).sub(0.73)), 0.026, aa.y)
  const bulbs = mix(vec3(0.68, 0.82, 1), vec3(1, 0.748, 0.456), shop ? float(0.88) : floorSeed)
  const inside = bulbs.mul(glow).mul(emission).mul(fract(grid.y).mul(0.4).add(0.63).add(strip.mul(0.48)))
  const trim = clamp(bar, 0, 1).mul(float(1).sub(smoothstep(0.038, 0.12, max(aa.x, aa.y))))
  const window = mix(daylightGlass.add(inside), tone(wall).mul(day.mul(0.63).add(0.09)), trim)
  const bevel = smoothstep(half.y.sub(0.055), half.y, p.y)
    .mul(0.22)
    .add(smoothstep(half.x.sub(0.045), half.x, p.x).mul(0.2))
  const wallTone = tone(wall).add(noise(cell).sub(0.5).mul(0.046)).add(finish.mul(0.28))
  const ambient = openness()
  const rgb = mix(lit(wallTone).mul(shade).mul(ambient), window.mul(float(1).sub(bevel)).mul(ambient.mul(0.5).add(0.5)), pane)
  return mat(fog(rgb))
}
function tokyoTrees(group, trees, level, street = false) {
  const { bark, canopy } = forest(trees, level, { horizon: false, street })
  const scale = street ? 1 : 0.65
  const wood = material('tree', 'wood', scale),
    leaves = material('tree', 'leaves', scale)
  if (isTokyo) {
    tiledMesh(group, bark, wood, street ? 64 : 80, true, T)
    tiledMesh(group, canopy, leaves, street ? 64 : 80, true, T)
    return
  }
  for (const mesh of [new T.Mesh(bark, wood), new T.Mesh(canopy, leaves)]) {
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
}
const foliageSheets = new Map()
function foliageSheet(scale) {
  if (!foliageSheets.has(scale)) foliageSheets.set(scale, sprays(scale))
  return foliageSheets.get(scale)
}
const treeSets = new Map()
function treeMaterial(part, scale) {
  if (!treeSets.has(scale)) treeSets.set(scale, treeMaterials(foliageSheet(scale)))
  return treeSets.get(scale)[part]
}
function treeMaterials(map) {
  const leaf = texture(map, uv())
  const info = attribute('spray', 'vec3')
  const rim = pow(max(dot(direction, sun), 0), 5)
  const green =
    view === lawn
      ? mix(vec3(0.105, 0.216, 0.163), vec3(0.32, 0.425, 0.16), info.y)
      : mix(vec3(0.135, 0.245, 0.093), vec3(0.365, 0.438, 0.123), info.y)
  const trans = (view === lawn ? vec3(0.22, 0.28, 0.1) : vec3(0.35, 0.36, 0.075)).mul(rim).mul(leaf.r)
  const skyLight = info.x.mul(0.93).add(0.15).mul(leaf.r.mul(1.3).add(0.15))
  const daylight = day.mul(0.98).add(0.105)
  const light = shadowFactor.mul(0.59).add(0.41).mul(openness({ foliage: true }))
  const leaves = mat(
    fog(
      green
        .add(trans)
        .mul(skyLight)
        .mul(light)
        .mul(daylight)
        .add(lamplit(green.mul(leaf.r.mul(1.7))))
        .add(green.mul(skyLight).mul(vec3(0.075, 0.07, 0.09)).mul(float(1).sub(day))),
    ),
  )
  leaves.opacityNode = leaf.a
  leaves.alphaTest = 0.39
  leaves.maskShadowNode = leaf.a.greaterThan(0.39)
  const barkNoise = fbm(positionWorld.xz.mul(13).add(positionWorld.y.mul(1.7)))
  const wood = mat(
    fog(
      lit((view === lawn ? vec3(0.35, 0.327, 0.289) : vec3(0.27, 0.213, 0.16)).mul(barkNoise.add(0.46))).mul(
        light,
      ),
    ),
  )
  return { wood, leaves }
}
// The planting record is also needed to shade the lawn under each trunk.
let gardenTrees, gardenSet
function gardenMaterial(part) {
  gardenSet ??= gardenMaterials(foliageSheet(0.62), contactMap(gardenTrees))
  return gardenSet[part]
}
function gardenMaterials(map, contact) {
  const { wood, leaves } = treeMaterials(map)
  const daylight = day.mul(0.98).add(0.105)
  const light = shadowFactor.mul(0.59).add(0.41).mul(openness())
  const xz = positionLocal.xz
  const contactShade = texture(contact, xz.div(256).add(0.5)).r
  const mottled = fbm(xz.mul(0.35))
    .mul(0.49)
    .add(fbm(xz.mul(3.6)).mul(0.33))
    .add(noise(xz.mul(39)).mul(0.18))
  const turfColor = mix(vec3(0.215, 0.302, 0.091), vec3(0.52, 0.59, 0.244), smoothstep(0.17, 0.84, mottled))
  const stripes = sin(
    xz.x
      .mul(0.85)
      .add(xz.y.mul(0.19))
      .add(fbm(xz.mul(0.035))),
  ).mul(0.018)
  const undergrowth = turfColor.add(stripes).mul(contactShade.mul(0.73).add(0.27))
  const patch = fbm(xz.mul(1.45)).sub(0.5).mul(0.15)
  const roughness = fbm(xz.mul(26)).sub(0.5).mul(0.21)
  const litGround = daylight.mul(light).mul(sun.y.mul(0.38).add(0.68)).mul(patch.add(roughness).add(1))
  const turf = mat(fog(undergrowth.mul(litGround).add(lamplit(undergrowth))))
  const grass = mat(undergrowth.add(noise(positionLocal.xz.mul(158)).sub(0.45).mul(0.23)).mul(litGround))
  const path = mat(
    fog(
      vec3(0.775, 0.715, 0.64)
        .add(mottled.sub(0.5).mul(0.22))
        .mul(litGround)
        .mul(contactShade.mul(0.4).add(0.6)),
    ),
  )
  return { leaves, wood, turf, grass, path }
}
const trafficLenses = lensOverlay($('lenses'))
let lightPhase = '',
  trafficTimer
function updateTraffic() {
  const now = performance.now()
  const tick = Math.floor(now / 500)
  const phase = trafficPhase(tick)
  clearTimeout(trafficTimer)
  if (phase !== lightPhase) {
    lightPhase = phase
    const lit = phase.split(' ')
    trafficLenses.light(lit)
  }
  let next = tick + 1
  while (trafficPhase(next) === phase) next++
  trafficTimer = setTimeout(updateTraffic, next * 500 - now + 1)
}
// A material is immutable for a given finish in this viewer. Reuse its node graph.
const surface = (key) => material('surface', key)
function createSurface(key, building) {
  const schedule = schedules[building]
  if (key.startsWith('spray-')) {
    const foliage = new T.TextureLoader()
    const map = packing ? new T.Texture() : foliage.load('asset/tokyo/foliage/' + key.slice(6) + '.webp', () => draw())
    map.flipY = false
    const leaf = texture(map, uv())
    const m = mat(fog(lit(leaf.rgb).mul(shadowFactor.mul(0.48).add(0.52))))
    m.opacityNode = leaf.a
    m.alphaTest = 0.41
    return m
  }
  if (key.startsWith('traffic')) {
    const lens = mat(fog(vec3(0.055, 0.075, 0.08)))
    lens.userData.lamp = key.slice(7)
    trafficLenses.lamp(key.slice(7))
    return lens
  }
  if (key === 'cloudGate') return cloudMirror({ mat, fog, day, sun, skyColor, lamps })
  if (key === 'rampart') {
    const p = positionLocal
    const row = p.y.mul(1.18).add(noise(p.xz.mul(.72)).mul(.12))
    const joints = vec2(p.x.mul(.62).add(noise(vec2(floor(row), 3)).mul(4)), row)
    const edge = abs(fract(joints).sub(.5))
    const groove = smoothstep(.432,.49,max(edge.x,edge.y))
    const stone = vec3(.27,.277,.24).add(noise(floor(joints)).mul(.23))
      .add(fbm(p.xy.mul(7)).mul(.13)).sub(groove.mul(.135))
    return mat(fog(lit(stone)))
  }
  if (key === 'botany') {
    const sprig = texture(herbarium(T), uv())
    const shade = shadowFactor.mul(0.44).add(0.56).mul(openness({ foliage: true }))
    const detail = noise(positionWorld.xz.mul(24).add(positionWorld.y.mul(16))).mul(0.19).add(0.90)
    const lift = smoothstep(0, 0.56, positionLocal.y).mul(0.33).add(0.67)
    const colour = sprig.rgb.mul(day.mul(0.88).add(0.105)).mul(shade).mul(lift).mul(detail)
    const leaves = mat(fog(colour))
    leaves.opacityNode = sprig.a
    leaves.alphaTest = 0.35
    leaves.maskShadowNode = sprig.a.greaterThan(0.35)
    return leaves
  }
  if (key === 'water' || key === 'thames') {
    const v = normalize(positionWorld.sub(cameraPosition))
    const p = positionWorld.xz.mul(vec2(0.48, 2.8))
    const ripples = fbm(p)
      .sub(0.48)
      .mul(0.21)
      .mul(float(1).sub(smoothstep(1, 10, fwidth(p.y))))
    const glint = pow(max(0, dot(reflect(v, vec3(0, 1, 0)), sun)), 70).mul(day)
    const river = key === 'thames'
    const deep = river ? vec3(0.25, 0.214, 0.159) : vec3(0.035, 0.18, 0.245)
    const shallow = river ? vec3(0.43, 0.48, 0.5) : vec3(0.32, 0.54, 0.64)
    const rgb = mix(deep, shallow, pow(clamp(v.y.add(1), 0, 1), 6)).add(ripples)
    const wave = noise(positionWorld.xz.mul(vec2(0.21, 1.76)))
    const highlight = smoothstep(0.68, 0.94, wave)
      .mul(day)
      .mul(0.21)
      .mul(float(1).sub(smoothstep(1, 6, fwidth(p.y))))
    return mat(fog(rgb.mul(day.mul(0.91).add(0.09)).add(glint.mul(0.46)).add(highlight), 0.000105))
  }
  if (key === 'hills') {
    const land = fbm(positionWorld.xz.mul(0.04)).mul(0.68).add(noise(positionWorld.xz).mul(0.31))
    const tone = mix(vec3(0.075, 0.165, 0.13), vec3(0.39, 0.5, 0.3), land)
    return mat(fog(lit(tone), 0.000135))
  }
  if (key === 'flag') {
    const distance = length(uv().sub(0.5).mul(vec2(1.5, 1)))
    const cloth = mix(vec3(0.77, 0.033, 0.156), vec3(0.98, 0.976, 0.954), smoothstep(0.29, 0.31, distance))
    return mat(fog(lit(cloth).mul(shadowFactor.mul(0.31).add(0.69))))
  }
  if (panes[key]) return glazing(panes[key], key, schedule)
  const c = new T.Color(key === 'plain' ? 0 : '#' + (palette[key] || key)).convertLinearToSRGB()
  const tone = key === 'plain' ? attribute('tone', 'vec4') : null
  let base = tone ? tone.rgb : uniform(c)
  const samplePoint = positionWorld.xz.add(positionWorld.y)
  const grain = noise(samplePoint.mul(13)).sub(0.5)
  if (key === 'limestone') {
    const p = positionLocal
    const u = dot(p.xz, vec2(normalWorld.z, normalWorld.x.negate()))
    const slab = p.y.mul(4.4)
    const blocks = vec2(u.mul(2.2).add(noise(vec2(floor(slab), 0.72))), slab)
    const joint = abs(fract(blocks).sub(0.5))
    const aa = clamp(fwidth(blocks), 0.01, 0.46)
    const groove = smoothstep(vec2(0.467, 0.452).sub(aa), vec2(0.467, 0.452).add(aa), joint)
    const face = vec2(u, p.y)
    const moss = fbm(face.mul(vec2(0.9, 0.46)))
      .mul(0.73)
      .add(fbm(face.mul(6)).mul(0.37))
    const variation = noise(floor(blocks)).sub(0.5).mul(0.204)
    base = mix(base, vec3(0.251, 0.251, 0.192), smoothstep(0.49, 0.88, moss))
      .add(variation)
      .sub(max(groove.x, groove.y).mul(0.175))
      .add(grain.mul(0.23))
  } else if (key === 'sarsen' || key === 'bluestone') {
    const p = positionLocal
    const uvStone = vec2(p.x.add(p.z.mul(0.67)), p.y.add(p.z.mul(0.52)).sub(p.x.mul(0.31)))
    const veins = fbm(uvStone.mul(vec2(2.3, 0.68)))
    const pits = fbm(uvStone.mul(10)).add(noise(uvStone.mul(61)).mul(0.44))
    const lichen = smoothstep(0.61, 0.77, veins.mul(0.83).add(pits.mul(0.29)).add(normalWorld.y.mul(0.16)))
    base = mix(base, vec3(0.74, 0.748, 0.658), lichen.mul(0.59))
    base = base.add(pits.sub(0.66).mul(0.32)).add(veins.sub(0.5).mul(0.28))
    base = base.sub(smoothstep(0.62, 0.89, noise(uvStone.mul(28))).mul(0.11))
    base = base.mul(smoothstep(-0.2, 1.14, p.y).mul(0.26).add(0.74))
  } else if (key === '38542c' || key === '527036') {
    base = base.mul(fbm(samplePoint.mul(18)).add(0.59)).add(grain.mul(0.127))
  } else if (key === 'grass') {
    const turf = fbm(samplePoint.mul(0.29))
      .mul(0.55)
      .add(0.57)
      .add(fbm(samplePoint.mul(9)).mul(0.26))
    const stripes = sin(positionWorld.x.add(positionWorld.z.mul(0.39)).mul(1.03)).mul(0.026)
    base = base.mul(turf).add(stripes).add(grain.mul(0.18))
  } else if (key === 'clay' || key === 'dryGrass') {
    const dry = fbm(samplePoint.mul(0.095))
    const clumps = fbm(samplePoint.mul(1.6)).mul(0.31)
    const patch = smoothstep(0.66, 0.96, dry.add(clumps))
    base = mix(base, vec3(0.45, 0.47, 0.26), patch.mul(0.63))
      .add(clumps.sub(0.14))
      .add(grain.mul(0.2))
  } else if (key === 'patina') {
    const bands = fbm(vec2(samplePoint.x.mul(5), samplePoint.y.mul(0.65)))
    const corrosion = smoothstep(0.72, 0.92, bands.add(grain.mul(0.35)))
    base = mix(base, vec3(0.47, 0.28, 0.147), corrosion)
      .add(grain.mul(0.1))
      .add(bands.sub(0.46).mul(0.17))
  } else if (key === 'snow') {
    base = base.mul(fbm(samplePoint.mul(0.28)).mul(0.12).add(0.94)).add(grain.mul(0.084))
  } else if (key === 'paving' || ['c69f87', 'caa48c', 'c6a189', 'c39c84'].includes(key)) {
    const p = positionLocal.xz
    const tile = key === 'paving'
      ? p.mul(view?.id === 'L000005' ? vec2(6.6, 6.6) : vec2(0.95, 0.64))
      : p.add(vec2(51.995, 0.935)).div(1.49)
    const line = abs(fract(tile).sub(0.5))
    const aa = max(fwidth(tile), vec2(0.001))
    const mortar = smoothstep(vec2(0.494).sub(aa), vec2(0.494).add(aa), line).mul(
      clamp(vec2(0.012).div(aa), 0, 1),
    )
    const verge = max(abs(abs(p.x).sub(23)).sub(8.5), abs(p.y.add(15)).sub(42))
    const border = float(1).sub(smoothstep(0, 0.57, verge))
    const flecks = fbm(p.mul(6)).sub(0.5).mul(0.11)
    base = base
      .add(flecks)
      .add(noise(floor(tile)).sub(0.5).mul(0.072))
      .sub(max(mortar.x, mortar.y).mul(0.24))
      .sub(border.mul(view === plaza ? 0.17 : 0))
  } else if (key === 'c1ae92' || key === 'ccbda5' || key === 'a9593b') {
    const p = positionLocal.xz
    const fine = noise(p.mul(123)).sub(0.5).mul(0.24)
    const stone = noise(p.mul(41)).sub(0.5).mul(0.19)
    const wear = fbm(p.mul(0.81)).sub(0.5).mul(0.15)
    base = base.add(wear).add(fine.add(stone).mul(float(1).sub(smoothstep(0.011, 0.083, length(fwidth(p))))))
    if (key === 'a9593b') {
      const row = p.y.mul(8)
      const joints = vec2(p.x.mul(4).add(floor(row).mul(0.5)), row)
      const edge = abs(fract(joints).sub(0.5))
      const lines = smoothstep(0.43, 0.49, max(edge.x, edge.y))
      base = base.add(noise(floor(joints)).sub(0.5).mul(0.12)).sub(lines.mul(0.12))
    }
  } else if (key === 'shingle') {
    // Mixed grey shingle at Tajirihama. Fade individual stones into
    // mottled aggregates once their projected size drops below a pixel.
    const p = positionLocal.xz
    const footprint = length(fwidth(p))
    const gravel = noise(p.mul(vec2(16, 23))).sub(.5)
    const flecks = noise(p.mul(48)).sub(.5)
    const clusters = noise(p.mul(3.1)).sub(.5)
    const drift = noise(p.mul(.54)).sub(.5)
    const wet = smoothstep(6.45, 7.78, positionLocal.y.negate().add(drift.mul(.35)))
    base = base.add(drift.mul(.072))
      .add(clusters.mul(.145))
      .add(gravel.mul(.68).mul(float(1).sub(smoothstep(.06,.38,footprint))))
      .add(flecks.mul(.49).mul(float(1).sub(smoothstep(.02,.12,footprint))))
      .mul(float(.566).sub(wet.mul(.205)))
  } else if (key === '505357' || key === '5a616c') {
    const p = positionLocal.xz
    const fines = noise(p.mul(88)).sub(0.5)
    const aggregate = noise(p.mul(29)).sub(0.5)
    const wear = fbm(p.mul(0.39)).sub(0.5)
    const aa = length(fwidth(p))
    base = base
      .add(wear.mul(0.107))
      .add(aggregate.mul(0.103).mul(float(1).sub(smoothstep(0.02, 0.1, aa))))
      .add(fines.mul(0.159).mul(float(1).sub(smoothstep(0.004, 0.035, aa))))
  } else if (key === 'brick' || key === '914f43' || key === '374053') {
    const roof = key === '374053'
    const p = positionLocal
    const row = p.y.mul(roof ? 8.4 : 12.5)
    const col = p.x
      .add(p.z)
      .mul(roof ? 3.8 : 4.4)
      .add(floor(row).mul(0.5))
    const grid = vec2(col, row)
    const aa = clamp(fwidth(grid), 0.001, 1)
    const joint = abs(fract(grid).sub(0.5))
    const edge = smoothstep(vec2(0.46, 0.44).sub(aa), vec2(0.46, 0.44).add(aa), joint)
    const detail = float(1).sub(smoothstep(0.22, 0.82, max(aa.x, aa.y)))
    const tone = noise(floor(grid)).sub(0.5).mul(0.122)
    base = base.add(tone.add(max(edge.x, edge.y).mul(roof ? -0.065 : 0.14)).mul(detail)).add(finish.mul(0.24))
    if (roof) base = base.add(abs(normalWorld.y).mul(0.092))
  } else if (key === 'buff') {
    const row = positionWorld.y.mul(11)
    const col = dot(positionWorld.xz, vec2(0.8, 1.04)).mul(4).add(floor(row).mul(0.5))
    base = base
      .add(
        noise(floor(vec2(col, row)))
          .sub(0.5)
          .mul(0.09),
      )
      .add(smoothstep(0.86, 1, fract(row)).mul(0.075))
      .add(finish.mul(0.32))
  } else if (key === 'silver') {
    base = base.add(normalWorld.y.mul(0.18)).sub(smoothstep(0.82, 1, fract(positionWorld.y.mul(4))).mul(0.06))
  }
  if (isTokyo) base = textured(key, base, sun)
  let rgb = lit(base.add(grain.mul(0.035)))
  // Stone courses, streaks below projections and reflected tree line.
  const p = positionLocal
  const weather = fbm(p.xz.mul(2.7).add(p.y.mul(0.21)))
  const occlusion =
    key === 'paving' || key === 'grass' || key === 'snow' || key === 'shingle'
      ? float(1)
      : smoothstep(0.05, 1.7, p.y).mul(0.29).add(0.71)
  if (key === 'buff' || key === 'd7b491' || key === 'e0cdb6' || key === '374053') {
    const course = fract(p.y.mul(5.6))
    const groove = smoothstep(0.87, 0.98, course).mul(
      float(1).sub(smoothstep(0.1, 0.47, fwidth(p.y).mul(5.6))),
    )
    const stains = weather.sub(0.54).mul(0.23).sub(groove.mul(0.12))
    rgb = rgb.mul(stains.add(1))
  }
  const ray = normalize(positionWorld.sub(cameraPosition))
  const spec = reflect(ray, normalWorld)
  if (key === 'brushedAluminium') {
    const reflected = mix(horizon, zenith, clamp(spec.y, 0, 1))
    const roofLine = fbm(spec.xz.mul(24)).mul(0.22)
    const steel = mix(
      vec3(0.48, 0.441, 0.396).mul(day),
      reflected,
      smoothstep(roofLine.sub(0.21), roofLine.add(0.08), spec.y),
    )
    const broad = pow(max(0, dot(spec, sun)), 8).mul(0.37)
    const shine = pow(max(0, dot(spec, sun)), 92).mul(0.44)
    const brush = noise(vec2(p.x.add(p.z).mul(0.54), p.y.mul(170)))
      .sub(0.5)
      .mul(0.05)
    rgb = rgb.mul(0.59).add(steel.mul(0.48)).add(broad.add(shine).add(brush).mul(day))
  }
  if (tone || key === 'silver' || key === '9da7b3' || key === '747981') {
    const sheen = pow(max(dot(spec, sun), 0), 18).mul(day)
    const metal = rgb
      .mul(0.83)
      .add(mix(horizon, zenith, clamp(spec.y, 0, 1)).mul(0.18))
      .add(sheen.mul(0.26))
    rgb = tone ? mix(rgb, metal, tone.a) : metal
  }
  if (key === 'glass') {
    const crest = fbm(spec.xz.mul(41)).mul(view === plaza ? 0.19 : 0.28)
    const sky = mix(horizon, zenith, clamp(spec.y, 0, 1))
    rgb = mix(
      vec3(0.08, 0.119, 0.113).mul(day),
      sky.mul(0.59),
      smoothstep(crest.sub(0.025), crest, spec.y),
    ).add(weather.mul(0.049))
    if (customSite || isAkashi) {
      const pane = attribute('pane', 'float')
      const reflection = sky
        .mul(0.09)
        .add(vec3(0.062, 0.084, 0.097))
        .mul(day)
      rgb = rgb.mul(pane.mul(0.19).add(0.91)).add(reflection)
    } else if (view === plaza) {
      const pane = noise(floor(vec2(p.x.mul(0.81), p.y.mul(0.19))))
      const blinds = smoothstep(0.47, 0.52, fract(p.y.mul(0.19))).mul(smoothstep(0.65, 0.72, pane))
      rgb = rgb.add(vec3(0.11, 0.15, 0.18).add(pane.mul(0.085)).add(blinds.mul(0.083)).mul(day))
    }
  }
  const exposure = smoothstep(0, 0.38, dot(normalWorld, sun))
  const loss = float(1).sub(shadowFactor).mul(exposure.mul(0.35).add(0.12))
  // The street glow of a large city never lets the foreground go black.
  const skyglow = base.mul(vec3(0.05, 0.05, 0.062)).mul(float(1).sub(day))
  rgb = rgb
    .mul(occlusion)
    .mul(float(1).sub(loss))
    .mul(openness())
    .add(lamplit(base))
    .add(skyglow)
  const night = float(1).sub(day)
  if (key === 'westminster') {
    const y = positionLocal.y
    const wash = smoothstep(0, 4, y).mul(float(1).sub(smoothstep(9, 42, y).mul(0.67)))
    rgb = rgb.add(vec3(0.5, 0.24, 0.05).mul(night).mul(wash))
  }
  if (key === 'glass' || key === 'lamp') {
    const glow = (key === 'lamp' ? night.mul(0.92) : lamps.mul(lightLevel).mul(mix(float(1), night, autoLight))).mul(
      emission,
    )
    if (key === 'glass' && schedule?.width) {
      const { width, rooms, base, height } = schedule
      const room = floor(vec2(p.x.add(width / 2).mul(rooms / width), p.y.sub(base).div(height)))
      const tint = mix(vec3(0.68, 0.8, 1), vec3(1, 0.76, 0.49), noise(room.add(17.5)))
      rgb = rgb.add(tint.mul(glow).mul(scheduledLight(room, schedule)).mul(0.82))
    } else if (key === 'glass' && (customSite || isAkashi)) {
      const pane = attribute('pane', 'float')
      const room = mix(vec3(1, 0.615, 0.29), vec3(0.86, 0.888, 0.93), pane)
      const strength = pane
        .mul(0.55)
        .add(0.26)
        .mul(smoothstep(0.04, 0.27, pane).mul(0.87).add(0.13))
      rgb = rgb.add(room.mul(glow).mul(strength))
    } else rgb = rgb.add((key === 'lamp' ? vec3(1, 0.85, 0.58) : vec3(1, 0.73, 0.39)).mul(glow))
  }
  if (key === 'brushedAluminium') {
    const wash = pow(max(dot(spec, normalize(vec3(0.28, -0.76, 0.59))), 0), 6)
      .add(pow(max(dot(spec, normalize(vec3(-0.57, -0.65, 0.48))), 0), 19))
      .mul(fbm(spec.xz.mul(8)).mul(0.78).add(0.65))
    rgb = rgb.add(
      vec3(0.09, 0.15, 0.26)
        .add(vec3(0.71, 0.41, 0.105).mul(wash))
        .mul(night),
    )
  }
  if (key === 'brushedAluminium') rgb = rgb.mul(mix(0.35, 1, smoothstep(-1, -0.25, normalWorld.y)))
  if (key === 'shell')
    rgb = rgb.add(vec3(0.28, 0.24, 0.195).mul(night).mul(abs(normalWorld.y).mul(0.46).add(0.54)))
  if (key === 'pearl') rgb = rgb.add(vec3(0.7, 0.84, 1).mul(night))
  if (key === 'snow') rgb = rgb.add(vec3(0.052, 0.079, 0.13).mul(night))
  if (key === 'opalGlass')
    rgb = rgb.add(
      vec3(0.49, 0.82, 0.84)
        .mul(lamps)
        .mul(lightLevel)
        .mul(1.24)
        .mul(mix(float(1), night, autoLight)),
    )
  if (key === 'paving' && !direct && view?.pools) {
    for (const [x, z] of view.pools) {
      const glow = float(1).sub(smoothstep(0, 14, length(positionWorld.xz.sub(vec2(x, z)))))
      rgb = rgb.add(vec3(0.39, 0.23, 0.1).mul(night).mul(glow))
    }
  }
  if (key === 'paving') rgb = rgb.add(vec3(0.12, 0.102, 0.081).mul(night))
  if (key === 'brick' || key === 'e0cdb6') {
    const wash = sin(p.x.mul(1.55))
      .mul(0.147)
      .add(0.87)
      .add(smoothstep(11, 17, p.y).mul(0.13))
    const pool = float(1).sub(smoothstep(0.2, 6, abs(p.y.sub(5))))
    const flood = wash.add(pool.mul(0.24)).mul(key === 'brick' ? 0.81 : 1.1)
    rgb = rgb.add(vec3(0.44, 0.231, 0.094).mul(night).mul(office.add(0.32)).mul(flood))
  }
  return mat(fog(rgb, isAkashi ? 0.000085 : 0.00022))
}

function blockedFromPlaza(pos, grid) {
  const d = Math.hypot(pos.x, pos.z)
  const a = plaza.angle * rad
  const toward = -pos.x * Math.sin(a) - pos.z * Math.cos(a)
  if (
    toward > 90 &&
    (Math.abs(pos.x * Math.cos(a) - pos.z * Math.sin(a)) * 90) / toward < 155 &&
    (pos.y * 90) / toward < 20
  )
    return true
  for (let r = 6; r < d - 9; r += 3) {
    const i = Math.floor(1024 + (eyeX + (pos.x * r) / d) / 4),
      j = Math.floor(1024 + (eyeZ + (pos.z * r) / d) / 4)
    if (grid[i + j * 2048] * 1.2 - 53 - eyeY > (pos.y * r) / d + 1.5) return true
  }
  return false
}
async function loadCity() {
  const load = (path, Type) => fetchData(path).then((buf) => (Type ? new Type(buf) : JSON.parse(new TextDecoder().decode(buf))))
  const here = locationItem.path + '/',
    shared = region.path + '/'
  // The bake reads the complete sources. The viewer only needs the triangles
  // which can be seen from this eye, prepared by bake-city.mjs.
  const source = packing
    ? Promise.all([
        load(shared + 'city.bin', Int16Array),
        load(shared + 'extra.bin', Int32Array),
        load(shared + 'uses.json'),
      ])
    : fetchData(here + 'city.bin').then(unpackCity)
  const [town, heights, entries, dem, park, far] = await Promise.all([
    source,
    load(shared + 'height.bin', Int16Array),
    load(view ? shared + 'placements.json' : here + 'lights.json'),
    ...(view
      ? []
      : [
          load(shared + 'dem.bin', Int16Array),
          load(shared + 'park.json'),
          load(here + 'far.bin', Int16Array),
        ]),
  ])
  if (packing) {
    const merged = new Int32Array(town[0].length + town[1].length)
    merged.set(town[0])
    merged.set(town[1], town[0].length)
    city(merged, heights, town[2])
  } else city(town, heights)
  const grid = new Uint8Array(heights.buffer)
  if (!view) {
    ground(dem, park, far)
    await loadLandmarks()
    landmarks(grid)
  }
  for (const entry of entries) {
    const [code, height, lights] = view ? [entry[0], entry[2], entry[3]] : entry
    let seed = 0
    for (const c of code) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0
    // The Otemachi block includes the east tower and the Mitsui headquarters.
    const lamps = code === '13101-bldg-2858'
      ? [[814,-555,119.5,'red'], [850,-500,119.5,'low'], [881,-505,161.5,'red'], [912,-577,161.5,'low']]
      : lights
    for (const [x, y, h, type] of lamps) {
      const pos = V(x - eyeX, h - eyeY, -y - eyeZ)
      if (view && (pos.length() > 2200 || blockedFromPlaza(pos, grid))) continue
      const light = signal(pos, type, (seed * 0.61803398875) % 1)
      light.e.dataset.building = code
      light.e.dataset.height = height
    }
  }
}
const makers = {
  surface: createSurface,
  deck: deckMaterial,
  city: cityMaterial,
  ground: groundMaterial,
  far: farMaterial,
  budokan: budokanMaterial,
  roof: roofMaterial,
  landmark: landmarkMaterial,
  tree: treeMaterial,
  garden: gardenMaterial,
}
function modelOptions(scene) {
  return { scene, surface, angle: isTokyo ? plaza.angle : 0, depth: view === lawn ? -17 : 0, random }
}
// Resolve on both paths so old baked geometry and standalone models agree.
function surfaceFor(id, key) {
  return schedules[id] && (panes[key] || key === 'glass') ? material('surface', key, id) : surface(key)
}
// A catalogue building at its place in the landscape.
async function standing(o, options, finishFor = surfaceFor) {
  const building = await buildingModel(o)
  const group = grounds({ ...options, model: building.model, surface: key => finishFor(o.id, key) })
  // Parts which move with the clock are never packed.
  // The post office clock faces the station and is occluded from the roof.
  // Keep KITTE static there, so it can be culled like every other tower.
  if (building.bindClock && (o.id !== 'B000008' || view === plaza || direct || options.scene !== scene)) {
    clocks.push(building.bindClock(group))
    group.userData.live = o.id
  }
  group.userData.modelId = o.id
  if (view === lawn) group.position.y += 1.32
  else {
    group.position.set(...buildingCenter(o))
    if (!isTokyo || o.rotation != null) group.rotation.y = (o.rotation ?? 0) * rad
  }
  for (const mesh of group.children) mesh.castShadow = mesh.name !== 'snow'
  return group
}
// The same model centred on the origin, for the single model view.
function standalone(copy) {
  copy.rotation.set(0, 0, 0)
  copy.position.set(0, 0, 0)
  const bounds = new T.Box3().setFromObject(copy)
  const size = bounds.getSize(V())
  copy.position.sub(bounds.getCenter(V()))
  return { copy, size }
}
// Packed views only build a model when it is first shown on its own.
let modelSwatches
async function materialize(place) {
  place.pending ??= (async () => {
    if (gpuView && isTokyo) await (modelSwatches ??= loadSwatches())
    const ref = !view && layout.find((l) => l.asset === place.asset)
    if (ref) {
      const { asset, view: index, origin, focus, radius } = ref
      const item = builder(index, sites[index][0], origin, focus, radius, true)
      ;(await loadLandmarks())[asset](item)
      item.root.userData.modelId = asset
      place.copy = item.root
    } else {
      const o = catalog.find((c) => c.id === place.asset)
      const group = await standing(o, modelOptions(new T.Group()))
      place.copy = standalone(group).copy
    }
    modelScene.add(place.copy)
  })()
  return place.pending
}
// Restore a site from its view pack, without generating anything.
const packParent = (kind) => (kind === 'terrace' ? terraceGroup : kind === 'detail' ? detailGroup : scene)
const packOptions = { material, surfaceFor, parent: packParent, split: isTokyo }
async function restore(pack, options = packOptions) {
  canvas.dataset.refined = 'false'
  const { header } = pack
  const blocks = packBlocks(pack)
  cover.load(blocks.cover, header.cover.size)
  if (header.cityShade)
    cityHeights = blocks.heights ?? cityHeights ?? new Uint8Array(await fetchData(region.path + '/height.bin'))
  gardenTrees = header.trees
  if (header.lenses) trafficLenses.set(header.lenses)
  if (header.mirror) await buildingModel(catalog.find((o) => o.id === header.mirror))
  header.sites.forEach((value, i) => sites[i].splice(1, 3, ...value))
  header.places.forEach((p, i) => {
    if (!p) return
    places[i] = { ...p, focus: V(...p.focus), bounds: p.bounds && V(...p.bounds), root: p.home && { position: V(...p.home) } }
    if (p.asset === target) selected = i
  })
  for (const b of header.beacons) {
    const lamp = signal(V(...b.pos), b.type, b.phase, places[b.owner])
    lamp.blocked = b.blocked
    if (b.building) Object.assign(lamp.e.dataset, { building: b.building, height: b.height })
  }
  for (const [i, p] of header.anchors) anchors.set(sites[i], V(...p))
  lampMap.draw(header.lamps.map((c) => V(...c)))
  for (const id of header.live) {
    const o = catalog.find((c) => c.id === id)
    await standing(o, modelOptions(scene), options.surfaceFor)
  }
  keepNear(addUnits(pack, blocks.offset, header.groups, options))
  if (customSite && !beacons.length) for (const key of ['blink', 'gain']) $(key).closest('label').style.display = 'none'
  if (view) {
    selected = 0
    $('solo').hidden = false
  }
}
// The rest of the sphere follows while the first view is already on screen.
// The near plane is 1 m, against depth fighting far away, unless something in
// sight stands closer than it would leave room for in the corners of a wide view.
function keepNear(distance) {
  camera.near = Math.max(0.2, Math.min(camera.near, distance * 0.55))
}
async function refine(groups, incoming) {
  const rest = (await incoming) ?? await fetchPack(locationItem.path + '/view/pack1.bin')
  keepNear(addUnits(rest, rest.offset, groups, packOptions))
  revision++
  shadowMode = undefined
  if (trafficLenses.size) {
    trafficLenses.collect(scene)
    lightPhase = ''
    updateTraffic()
  }
  draw()
  canvas.dataset.refined = 'true'
}
// A location described by a list of objects instead of code of its own.
async function listedSources() {
  const read = async (name) => {
    const response = await fetch(locationItem.path + '/' + name, { cache: 'no-cache' })
    if (!response.ok) throw Error('Missing ' + name)
    return response
  }
  const json = async (name) => (await read(name)).json()
  const loadPlaced = async (name) => {
    const item = catalog.find((o) => o.id === name && o.landscape)
    if (!item) return decodeModel(await (await read(name)).arrayBuffer())
    await buildingModel(item)
    return loadModel(item.path)
  }
  return [view, await json(view.objects), loadPlaced, view.edits ? await json(view.edits) : []]
}
const listedScene = async () => listed(...(await listedSources()))
// With model IDs shown, such a location also names what is at the centre.
let pickAhead, picking
function pickedText() {
  const hit = pickAhead([eyeX, eyeY, eyeZ], point(az, el).toArray())
  if (!hit) return '空'
  const kind = { building: '建物', water: '水面', wood: '樹林', tree: '樹木', model: 'モデル' }
  const what = hit.item ? [kind[hit.item.type], hit.item.name, hit.item.id].filter(Boolean).join('  ') : '地面'
  return `${what}\n${hit.at.map((v) => v.toFixed(6)).join(', ')}  ・  ${Math.round(hit.distance)} m`
}
async function placeBuildings() {
  const options = modelOptions(scene)
  if (!direct && customSite) {
    const trees = []
    const { model, level } = view.objects
      ? await listedScene()
      : { model: (await import(`./asset/landscape/${locationItem.path.slice(16)}/scene.mjs`)).default, level: () => 0 }
    const beacon = (x, y, z, type = 'low') =>
      signal(V(x - eyeX, y - eyeY, z - eyeZ), type, Math.abs(x + z) % 1)
    const group = grounds({
      ...options,
      model: (api) => model({ ...api, beacon }),
      plant: (...args) => trees.push(args),
    })
    group.position.set(-eyeX, -eyeY, -eyeZ)
    for (const mesh of group.children) {
      mesh.castShadow = !['snow', 'grass', 'paving', 'water', 'thames'].includes(mesh.name) &&
        !view.groundSurfaces?.includes(mesh.name)
      mesh.userData.occluder = true
    }
    if (!beacons.length) for (const key of ['blink', 'gain']) $(key).closest('label').style.display = 'none'
    if (trees.length) tokyoTrees(group, trees, level, !view.objects)
  } else if (!direct && view === lawn) {
    const trees = []
    const group = grounds({ ...options, model: garden, plant: (...args) => trees.push(args) })
    for (const mesh of group.children) mesh.castShadow = true
    gardenTrees = trees
    gardenMeshes(group, trees, (part) => material('garden', part))
  } else if (!direct && view === plaza) {
    const trees = []
    const group = grounds({
      ...options,
      model: (api) => {
        square(api)
        // This tagged camphor is in the station frame, outside the hand-planted avenue.
        const [key, east, north] = treeTags[398]
        const a = plaza.angle * rad
        api.part(key, east * Math.cos(a) - north * Math.sin(a), 0,
          -east * Math.sin(a) - north * Math.cos(a), { foliage: 'spray-' + key })
        forecourt(api)
        crossings(api)
      },
      plant: (...args) => trees.push(args),
    })
    for (const mesh of group.children) mesh.castShadow = mesh.name !== 'paving' && mesh.name !== 'grass'
    tokyoTrees(group, trees, () => 0, true)
    const grove = []
    const gardens = grounds({ ...options, model: palaceGardens, plant: (...args) => grove.push(args) })
    tokyoTrees(gardens, grove, () => 0)
  }
  if (isTokyo && !direct) {
    const east = grounds({ ...options, model: easternTower, angle: 12.5 })
    east.position.set(897 - eyeX, -39.25 - eyeY, 541 - eyeZ)
    for (const mesh of east.children) mesh.userData.occluder = true
  }
  for (const o of direct ? [direct] : buildings) {
    const group = await standing(o, options)
    if (o.id === 'B000020') {
      group.updateMatrixWorld(true)
      for (const x of [-995.5, 995.5])
        for (const z of [-18, 18])
          for (const y of [298, 206, 113]) {
            const p = V(x, y, z).applyMatrix4(group.matrixWorld)
            signal(p, y === 298 ? 'medium' : 'low', 0.3)
          }
    }
    const i = o.catalogOnly || (!o.center && view) ? 0 : sites.findIndex((s) => siteModels.get(s) === o)
    const { copy, size } = standalone(group.clone())
    modelScene.add(copy)
    const facing = o.center ? Math.atan2(-o.center[0], -o.center[1]) : 0
    places[i] = {
      name: o.name,
      id: i,
      focus: V(),
      copy,
      radius: Math.max(size.x, size.y, size.z) * 0.49,
      yaw: o.previewAzimuth != null ? o.previewAzimuth * rad : facing + (o.center?.[0] > 0 ? 0.16 : -0.16),
      tall: !!o.center,
      bounds: customSite || isAkashi ? size : null,
      shared: !view,
      asset: o.id,
    }
    if (o.id === target) selected = i
  }
  if (!direct && view) selected = 0
  if (view) $('solo').hidden = false
  if (direct) solo(true)
}
const mark = (name) => performance.mark('city:' + name)
// Without a pack (a fresh checkout before the bake) the site is generated here.
async function generate(device) {
  if (!direct && isTokyo) await Promise.all([device, loadKit(requested).then(loadCity)])
  else await device
  mark('data')
  if (!direct && isAkashi)
    await akashiRegion(region.path, view.eye, { scene, surface, city, plant: tokyoTrees, signal, random })
  await placeBuildings()
  mark('models')
  if (packing) return exportView()
  if (isTokyo && !direct) trimLandscape(scene, shadows.cameras, T)
  if (!direct) cover.capture(renderer, scene)
  if (!direct) lampMap.collect(scene)
  mark('maps')
  return true
}
async function start() {
  mark('start')
  const boot = quick && (host?.landscapeBoot ?? window.landscapeBoot ?? loadLandscape(locationItem))
  delete window.landscapeBoot
  const loadPack = async (i) => {
    const bytes = await boot?.packs?.[i]
    return bytes ? readPack(bytes) : fetchPack(locationItem.path + '/view/pack' + i + '.bin')
  }
  const init = async () => {
    if (boot?.device) renderer.backend.parameters.device = await boot.device
    await initWebGPU(renderer)
  }
  const device = packing ? null : Promise.all([init(), isTokyo && !quick && loadSwatches()])
  const preparation =
    quick &&
    device
      .then(() => {
        return host?.landscapeProgram ?? landscapeProgram(renderer.backend.device)
      })
      .catch((error) => {
        console.warn('Landscape pipeline unavailable', error)
        return null
      })
  const remaining =
    quick &&
    Promise.all([
      loadPack(1),
      host?.landscapeOutline ?? window.landscapeOutline ?? fetchData(locationItem.path + '/view/landscape-outline.bin').then(readLandscapeOutline),
      boot.heights,
      boot.images,
    ]).catch((error) => {
      console.warn(error)
      return null
    })
  const fetched = packed && loadPack(0).catch((e) => console.warn(e))
  const pack = await fetched
  if (quick && host) delete host.landscapeBoot
  if (pack) {
    await device
    mark('data')
    const assets = await remaining
    const program = await preparation
    if (program) mark('pipelines')
    if (program && assets?.[3]) {
      const [rest, contour, heights, images] = assets
      if (heights) cityHeights = new Uint8Array(heights)
      landscapeOutline = contour
      const options = {
        ...packOptions,
        surfaceFor: (_, key) => options.material('surface', key),
        nearLimit: camera.near / 0.55,
        material: (...recipe) => new T.MeshBasicMaterial({ userData: { recipe }, side: T.DoubleSide }),
      }
      await restore(pack, options)
      keepNear(addUnits(rest, rest.offset, pack.header.groups, options))
      mark('decoded')
      if (pack.header.mirror) images.cloudGate = mirrorImages()
      gpuView = createLandscapeRenderer({
        device: renderer.backend.device,
        canvas,
        scene,
        program,
        images,
        heights: cityHeights,
        landmarkPaint,
        schedules,
        shadows,
        eye: [eyeX, eyeY, eyeZ],
        extent,
        embed,
        stats: viewer.stats,
        host,
      })
      canvas.dataset.refined = 'true'
      addEventListener('pagehide', (event) => {
        if (!event.persisted) gpuView.dispose()
      })
    } else {
      if (quick && isTokyo) await loadSwatches()
      await restore(pack)
    }
    mark('models')
  } else {
    if (quick && isTokyo) await loadSwatches()
    if (!(await generate(device))) return
  }
  if (!pack && (showModels || (isTokyo && !direct))) findModelAnchors()
  $('info').textContent = 'WebGPU  /  Three.js r' + T.REVISION
  // Only the packed view draws its first picture reduced. A host takes the
  // picture as soon as it is announced, so it gets the full one.
  if (!gpuView || embed) pixelBudget = Infinity
  window.onresize = () => {
    viewer.resize(innerWidth, innerHeight, pixelRatio())
    draw()
  }
  if (trafficLenses.size) {
    trafficLenses.collect(scene)
    updateTraffic()
  }
  // What a host asked for while the landscape was loading, and from here on
  // each thing as it asks, also before the first picture has arrived.
  if (host) {
    follow(host.state)
    host.follow = follow
  }
  preparingGPU = false
  window.onresize()
  const announce = () => tell('city:ready')
  if (!pack || gpuView) afterFirstFrame.push(announce)
  if (pack && !gpuView) {
    const preview = $('preview')
    let incoming
    if (isTokyo && preview?.dataset.view && !embed && !target && !params.has('part')) {
      camera.fov = fov
      camera.aspect = innerWidth / innerHeight
      camera.lookAt(point(az, el))
      const backdrop = new T.CanvasTexture(preview)
      backdrop.generateMipmaps = false
      backdrop.minFilter = T.LinearFilter
      opening = {
        view: preview.dataset.view, date, next: 0, backdrop,
        layers: openingLayers(scene, terraceGroup, detailGroup, camera),
      }
      incoming = fetchPack(locationItem.path + '/view/pack1.bin').catch(() => null)
    }
    afterFirstFrame.push(() => refine(pack.header.groups, incoming).then(announce, fail))
    afterFirstFrame.push(async () => {
      landscapeOutline = readLandscapeOutline(await fetchData(locationItem.path + '/view/landscape-outline.bin'))
      sunlightShown = undefined
      draw()
    })
  }
  if (!target && !embed && isTokyo && params.has('part')) {
    const focus = view === plaza
      ? { station: [66.57, 3.32, 6],
          signal: [245.89, 3.87, 7], lamp: [78.41, 2, 12] }
      : { air: [4.1, -18, 32], guard: [110, -8, 27], kudanBay: [10, 9, 18] }
    const look = focus[params.get('part')]
    if (Array.isArray(look)) {
      window.cityLandscape.look(...look)
      window.cityLandscape.time(740)
    }
  }
  if (target && !view) {
    const ref = layout.find((l) => l.asset === target)
    if (ref) {
      sites[ref.view][4].click()
      solo(true)
    } else if (params.has('east')) {
      az = Math.atan2(+params.get('east'), +params.get('north')) / rad
      el = 0
      fov = 18
    }
  }
}
// Everything besides the meshes which the viewer needs to restore this site.
function exportView() {
  findModelAnchors()
  const live = new Set()
  scene.traverse((o) => o.userData.live && live.add(o.userData.live))
  return globalThis.__pack({
    T,
    scene,
    view,
    site: locationItem.id,
    extent,
    terraceGroup,
    detailGroup,
    heights: isTokyo || !cityHeights ? undefined : new Uint8Array(cityHeights.buffer),
    manifest: () => ({
      places: Array.from(places, (p) =>
        p
          ? {
              name: p.name,
              id: p.id,
              asset: p.asset,
              focus: p.focus.toArray(),
              radius: p.radius,
              yaw: p.yaw,
              tall: p.tall,
              shared: p.shared,
              bounds: p.bounds?.toArray(),
              home: p.root?.position.toArray(),
            }
          : null,
      ),
      beacons: beacons.map((b) => ({
        pos: b.pos.toArray(),
        type: b.type,
        phase: b.phase,
        owner: b.owner?.id,
        blocked: b.blocked,
        building: b.e.dataset.building,
        height: b.e.dataset.height,
      })),
      sites: sites.map((s) => s.slice(1, 4)),
      anchors: [...anchors].map(([site, p]) => [sites.indexOf(site), p.toArray()]),
      lamps: lampCentres(scene, Math.min(extent, 230) * 1.12).map((c) => c.toArray()),
      trees: gardenTrees,
      cityShade: !!cityHeights,
      live: [...live],
      mirror: mirrorModel,
    }),
  })
}
function tell(type, message) {
  if (host) window.parent.postMessage({ type, message }, location.origin)
}
function fail(error) {
  console.error(error)
  tell('city:error', String(error?.message ?? error))
}
function follow({ look, minute, date }) {
  if (date) window.cityLandscape.date(date)
  if (look) window.cityLandscape.look(...look)
  if (minute !== undefined) window.cityLandscape.time(minute)
}
// The lamps drawn over the canvas as page elements, for a host which copies the
// canvas. Null while there can be none.
function overlaidLamps() {
  const layer = $('signals'),
    lenses = $('lenses')
  const paths =
    lenses.style.visibility === 'hidden'
      ? []
      : [...lenses.children].filter((path) => path.style.display !== 'none' && path.getAttribute('d'))
  if (layer.hidden && !lenses.children.length) return null
  const dots = []
  if (!layer.hidden)
    for (const { e } of beacons) {
      if (e.hidden) continue
      const style = getComputedStyle(e)
      // The computed opacity follows the lamp's blinking.
      const alpha = style.opacity * layer.style.opacity
      if (alpha > 0.01) dots.push({ e, style, alpha })
    }
  return {
    // Changes whenever the lamps look different.
    key: [
      ...dots.map((d) => d.e.style.left + d.e.style.top + d.alpha.toFixed(2)),
      ...paths.map((path) => path.getAttribute('d')),
    ].join(),
    draw(context, width, height) {
      const sx = width / innerWidth,
        sy = height / innerHeight
      context.save()
      context.scale(sx, sy)
      for (const path of paths) {
        context.fillStyle = path.getAttribute('fill')
        context.fill(new Path2D(path.getAttribute('d')))
      }
      for (const { e, style, alpha } of dots) {
        context.globalAlpha = alpha
        context.fillStyle = style.backgroundColor
        // The glow is the computed box shadow: its colour, then its blur.
        const glow = style.boxShadow.match(/(rgba?\([^)]*\)) \S+ \S+ (\S+)px/)
        context.shadowColor = glow?.[1] ?? 'transparent'
        context.shadowBlur = (glow?.[2] ?? 0) * sx
        context.beginPath()
        context.arc(
          (parseFloat(e.style.left) / 100) * innerWidth,
          (parseFloat(e.style.top) / 100) * innerHeight,
          parseFloat(style.width) / 2,
          0,
          2 * Math.PI,
        )
        context.fill()
      }
      context.restore()
    },
  }
}
// Scripted views for tests and embedding hosts.
window.cityLandscape = {
  lamps: overlaidLamps,
  site: { id: locationItem.id, path: locationItem.path, sun: view ?? {} },
  look(azimuth, altitude, verticalFov) {
    az = azimuth
    el = altitude
    fov = verticalFov
    tracking = false
    draw()
  },
  time(minute) {
    const wrapped = ((minute % 1440) + 1440) % 1440
    $('time').value = wrapped
    scripted = { shown: $('time').value, minute: wrapped }
    draw()
  },
  date(day) {
    setDay(day)
    draw()
  },
  get view() {
    return { az, el, fov, minute: clockMinute(), date }
  },
}
window.onerror = (msg) => {
  $('load').textContent = msg
}
function showError(error) {
  fail(error)
  $('preview')?.remove()
  $('load').style.display = 'grid'
  $('load').textContent = error.message
}
start().catch(showError)

const library = $('library')
$('browse').onclick = async () => {
  if (!library.hasAttribute('src'))
    library.src = document.documentElement.dataset.staticSite ? 'library/index.html' : 'library.html'
  library.hidden = false
}
window.addEventListener('message', (e) => {
  if (e.source !== library.contentWindow || !e.data?.closeLibrary) return
  library.hidden = true
  const { id, x, z } = e.data
  if (!id) return
  if (id.startsWith('L') || view || catalog.some((o) => o.id === id && o.landscape)) {
    const staticSite = document.documentElement.dataset.staticSite
    const path = id.startsWith('L')
      ? 'landscape/' + id + '/index.html'
      : id === 'P'
        ? 'landscape/L000001/index.html'
        : 'building/' + id + '/index.html'
    const url = new URL(staticSite ? path : 'index.html', document.baseURI)
    if (!staticSite) url.searchParams.set(id.startsWith('L') ? 'landscape' : 'asset', id)
    if (id === 'P') url.search = new URLSearchParams({ asset: id, east: x, north: z })
    location.assign(url)
    return
  }
  const ref = layout.find((l) => l.asset === id)
  if (ref) {
    sites[ref.view][4].click()
    solo(true)
  } else if (id === 'P' && Number.isFinite(x) && Number.isFinite(z)) {
    solo(false)
    $('solo').hidden = true
    az = Math.atan2(x, z) / rad
    el = 2.5
    fov = 17
    draw()
  } else $('home').click()
})
