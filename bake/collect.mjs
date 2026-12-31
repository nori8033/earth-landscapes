// Loaded before the bundled main.js (see view.mjs). Receives the generated
// scene and writes the site's view pack and landscape outline into BAKE_OUT.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { savedBake, saveBake, sceneKey } from './key.mjs'
import { run, shared } from './worker.mjs'
import { visibilityJobs, OPAQUE } from './visibility.mjs'
import { anyHit, buildBvh, sunPath, receivers, CASTS, VISIBLE } from './casters.mjs'
import { coverMap } from './cover.mjs'
import { landscapeOutlineFile } from './landscape-outline-file.mjs'
import { encodeUnit, flatNormals, quantize, writePack } from '../pack.mjs'

const DEG = 180 / Math.PI
// Pixels per degree at the deepest supported zoom (10x on a 1440 line display).
const DENSITY = 343
const PIXELS = +process.env.BAKE_PIXELS || 2 * Math.round(DENSITY * DEG)
const RAYS = +process.env.BAKE_RECEIVERS || 250000

const started = performance.now()
const log = (text) => console.log(`  ${text} (${((performance.now() - started) / 1000).toFixed(0)} s)`)

// Every drawn mesh with what the viewer must know to rebuild it. Buildings with
// moving parts (`live`) are not packed, since the viewer builds them itself, but
// they hide the sky and the ground like any other.
export function collect({ scene, terraceGroup, detailGroup }) {
  scene.updateMatrixWorld(true)
  const meshes = [],
    moving = []
  ;(function walk(object, kind, live) {
    if (object.userData.sky) return
    live ||= !!object.userData.live
    if (object === terraceGroup) kind = 'terrace'
    if (object === detailGroup) kind = 'detail'
    if (object.isMesh) {
      if (object.isInstancedMesh) throw Error('Instanced meshes are not packed: ' + object.name)
      const material = object.material
      if (!live && !material.userData.recipe) throw Error('Mesh without a material recipe: ' + object.name)
      ;(live ? moving : meshes).push({ mesh: object, kind, material })
    }
    for (const child of object.children) walk(child, kind, live)
  })(scene, null, false)
  return { meshes, moving }
}

function soup(meshes) {
  let total = 0
  for (const m of meshes) {
    const g = m.mesh.geometry
    m.first = total
    m.count = (g.index ? g.index.count : g.attributes.position.count) / 3
    total += m.count
  }
  const triangles = new Float32Array(new SharedArrayBuffer(total * 36))
  for (const m of meshes) {
    const g = m.mesh.geometry,
      e = m.mesh.matrixWorld.elements,
      p = g.attributes.position,
      index = g.index?.array
    for (let i = 0; i < m.count * 3; i++) {
      const v = index ? index[i] : i
      const x = p.getX(v),
        y = p.getY(v),
        z = p.getZ(v)
      const o = m.first * 9 + i * 3
      triangles[o] = e[0] * x + e[4] * y + e[8] * z + e[12]
      triangles[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
      triangles[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    }
  }
  return triangles
}

// Connected pieces of one mesh. A shadow needs the whole of a small closed
// part, not only the faces which the sample rays happened to meet.
function expand(triangles, m, keep, limit = 256) {
  const parent = new Int32Array(m.count).map((_, i) => i)
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const seen = new Map()
  for (let t = 0; t < m.count; t++)
    for (let k = 0; k < 3; k++) {
      const o = (m.first + t) * 9 + k * 3
      const key = `${Math.round(triangles[o] * 500)},${Math.round(triangles[o + 1] * 500)},${Math.round(triangles[o + 2] * 500)}`
      const other = seen.get(key)
      if (other === undefined) seen.set(key, t)
      else parent[find(t)] = find(other)
    }
  const size = new Int32Array(m.count),
    hit = new Uint8Array(m.count)
  for (let t = 0; t < m.count; t++) {
    const r = find(t)
    size[r]++
    if (keep[m.first + t]) hit[r] = 1
  }
  for (let t = 0; t < m.count; t++) {
    const r = find(t)
    if (hit[r] && size[r] <= limit) keep[m.first + t] = 1
  }
}

// How each vertex attribute is stored. The building record seeds the window
// pattern, so it must survive exactly. Others default to 1/4096.
const STORAGE = { position: 'pos', normal: 'i16', tone: 'u16', building: 'f32' }

// Position steps per metre: 1 mm at most, since parts a centimetre proud of a
// wall must stay proud of it, and finer for what is close to the eye.
const steps = (nearest) => 2 ** Math.max(10, Math.min(13, Math.ceil(Math.log2(60000 / Math.max(nearest, 1)))))

// Can the normals be rebuilt from the faces?
function flat(entries) {
  const corners = new Float64Array(9)
  for (const { m, t } of entries) {
    const g = m.mesh.geometry,
      p = g.attributes.position,
      n = g.attributes.normal
    if (!n) return false
    const v = [0, 1, 2].map((k) => (g.index ? g.index.array[t * 3 + k] : t * 3 + k))
    v.forEach((i, k) => {
      corners[k * 3] = p.getX(i)
      corners[k * 3 + 1] = p.getY(i)
      corners[k * 3 + 2] = p.getZ(i)
    })
    const face = flatNormals(corners, [0, 1, 2])
    if (!face[0] && !face[1] && !face[2]) continue
    for (const i of v) if (n.getX(i) * face[0] + n.getY(i) * face[1] + n.getZ(i) * face[2] < 0.999) return false
  }
  return true
}

const ARRAYS = { pos: Int32Array, fix: Int32Array, i16: Int16Array, u16: Uint16Array, f32: Float32Array }

// Merge the triangles of one unit into indexed columns with shared vertices.
function weld(entries, scale, smooth) {
  const layout = entries[0].layout
  const stride = layout.reduce((n, a) => n + a[1], 0)
  const vertices = []
  const record = new Int32Array(stride),
    floats = new Float32Array(record.buffer)
  const lookup = new Map()
  const index = new Int32Array(entries.length * 3)
  let n = 0
  entries.forEach(({ m, t }, i) => {
    const g = m.mesh.geometry
    for (let k = 0; k < 3; k++) {
      const v = g.index ? g.index.array[t * 3 + k] : t * 3 + k
      let w = 0
      for (const [name, size, type] of layout) {
        const a = g.attributes[name]
        for (let c = 0; c < size; c++, w++) {
          const value = a.array[v * a.itemSize + c]
          if (type === 'f32') floats[w] = value
          else record[w] = quantize(value, type, scale)
        }
      }
      const key = String.fromCharCode(...new Uint16Array(record.buffer))
      let at = lookup.get(key)
      if (at === undefined) {
        lookup.set(key, (at = n++))
        vertices.push(record.slice())
      }
      index[i * 3 + k] = at
    }
  })
  const attributes = []
  const bits = new Int32Array(1),
    float = new Float32Array(bits.buffer)
  let w = 0
  for (const [name, size, type] of layout) {
    // Flat normals are rebuilt by the viewer. They still separate the vertices.
    if (smooth || name !== 'normal') {
      const data = new ARRAYS[type](n * size)
      for (let i = 0; i < n; i++)
        for (let c = 0; c < size; c++) {
          const value = vertices[i][w + c]
          if (type === 'f32') {
            bits[0] = value
            data[i * size + c] = float[0]
          } else data[i * size + c] = value
        }
      attributes.push({ size, data })
    }
    w += size
  }
  return { count: n, index, attributes }
}

// Does a point lie in the view which opens with the page?
function opening(view) {
  const az = (view?.angle ?? 134.4) / DEG,
    el = (view?.pitch ?? 3.75) / DEG,
    fov = view?.fov ?? 17
  const axis = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]
  // Half of the diagonal of a wide window, plus a margin for looking about.
  const half = Math.atan(Math.tan(fov / 2 / DEG) * 2.3) * DEG + 6
  return (x, y, z) => {
    const d = Math.hypot(x, y, z)
    return d < 1 || Math.acos(Math.max(-1, Math.min(1, (x * axis[0] + y * axis[1] + z * axis[2]) / d))) * DEG <= half
  }
}

// Faces of the traffic lamps in plain sight, for the overlay which lights them.
// Nothing, not even a leaf, may stand between such a face and the eye.
function litLenses(triangles, meshes) {
  const lamps = meshes.filter((m) => m.material.userData.lamp)
  if (!lamps.length) return undefined
  const own = new Set(lamps.map((m) => m.first))
  const items = []
  for (const { first, count } of meshes)
    if (!own.has(first)) for (let t = first; t < first + count; t++) items.push(t)
  const bvh = buildBvh(triangles, items)
  const out = {}
  for (const { material, first, count } of lamps) {
    const faces = (out[material.userData.lamp] ??= [])
    for (let t = first; t < first + count; t++) {
      const c = triangles.subarray(t * 9, t * 9 + 9)
      const u = [c[3] - c[0], c[4] - c[1], c[5] - c[2]],
        v = [c[6] - c[0], c[7] - c[1], c[8] - c[2]]
      const facing =
        (u[1] * v[2] - u[2] * v[1]) * c[0] + (u[2] * v[0] - u[0] * v[2]) * c[1] + (u[0] * v[1] - u[1] * v[0]) * c[2]
      if (facing >= 0) continue
      const x = (c[0] + c[3] + c[6]) / 3,
        y = (c[1] + c[4] + c[7]) / 3,
        z = (c[2] + c[5] + c[8]) / 3
      const distance = Math.hypot(x, y, z)
      if (anyHit(triangles, bvh, 0, 0, 0, x / distance, y / distance, z / distance, distance - 0.5) >= 0) continue
      for (const value of c) faces.push(Math.round(value * 1000) / 1000)
    }
  }
  return out
}

globalThis.__pack = async (context) => {
  const { view, site, extent } = context
  const { meshes, moving } = collect(context)
  const out = process.env.BAKE_OUT
  const metadata = context.manifest()
  const scene = sceneKey(process.env.BAKE_ALGORITHM, context, metadata, meshes, moving)
  const key = process.env.BAKE_KEY
  const previous = !process.env.BAKE_FORCE && savedBake(out, site)
  if (previous?.scene === scene) {
    saveBake(out, { ...previous, key })
    log('Reused ' + site + ' (unchanged scene)')
    return
  }
  // In a preflight, a scene mismatch is work for a matrix runner.
  if (process.env.BAKE_PLAN) return
  const triangles = soup(meshes)
  // Everything which stands on the site; the packed meshes keep their places.
  const all = [...meshes, ...moving]
  const standing = moving.length ? soup(all) : triangles
  const count = triangles.length / 9
  log(`${meshes.length} meshes, ${count} triangles`)

  // What the eye can see. Parts which a switch can hide never hide others.
  const flags = shared(new Uint8Array(count))
  for (const { kind, material, first, count } of meshes)
    if (!kind && !material.alphaTest && !material.transparent) flags.fill(OPAQUE, first, first + count)
  const visible = new Uint8Array(new SharedArrayBuffer(count))
  await run('rasterize', { triangles, flags, visible }, visibilityJobs(PIXELS + (PIXELS % 2)))
  let seen = 0
  for (const v of visible) seen += v
  log(`${seen} visible`)

  // What shades it at some hour of some season. City blocks are shaded from
  // the height raster and may also cast their own shadows.
  const isCity = (material) => material.userData.recipe[0] === 'city'
  const casting = shared(new Uint8Array(count))
  const items = []
  for (const { mesh, material, first, count } of meshes)
    for (let t = first; t < first + count; t++) {
      const casts = mesh.castShadow || isCity(material)
      casting[t] = (casts ? CASTS : 0) | (visible[t] ? VISIBLE : 0)
      if (casts) items.push(t)
    }
  const bvh = buildBvh(triangles, items)
  const points = shared(receivers(triangles, casting, RAYS, extent * 1.5))
  const hit = new Uint8Array(new SharedArrayBuffer(count))
  const directions = sunPath(view?.lat ?? 35.6895)
  const samples = points.length / 3
  const jobs = Array.from({ length: 64 }, (_, i) => ({
    from: Math.floor((samples * i) / 64),
    to: Math.floor((samples * (i + 1)) / 64),
    directions,
    reach: extent * 3,
  }))
  const tree = { order: shared(bvh.order), box: shared(bvh.box), link: shared(bvh.link) }
  await run('cast', { triangles, flags: casting, ...tree, points, keep: hit }, jobs)
  for (const m of meshes) if (m.mesh.castShadow || isCity(m.material)) expand(triangles, m, hit)
  let hidden = 0
  for (let t = 0; t < count; t++) hidden += hit[t] && !visible[t]
  log(`${hidden} hidden shadow casters`)

  // Group by everything the viewer needs to draw a mesh, then split the large
  // groups into azimuth sectors, so that the camera and the lights cull them.
  const groups = [],
    lookup = new Map()
  for (const m of meshes) {
    const { mesh, material, kind } = m
    const layout = Object.entries(mesh.geometry.attributes)
      .map(([name, a]) => [name, a.itemSize, STORAGE[name] ?? 'fix'])
      .sort((a, b) => a[0].localeCompare(b[0]))
    const city = isCity(material)
    const info = {
      recipe: material.userData.recipe,
      matrix: mesh.matrixWorld.elements.map((v) => +v.toFixed(7)),
      name: mesh.name || undefined,
      ink: mesh.userData.ink,
      modelId: mesh.userData.modelId ?? mesh.parent.userData.modelId,
      cast: mesh.castShadow || undefined,
      cityCast: city || undefined,
      kind: kind ?? undefined,
      occluder: mesh.userData.occluder || mesh.parent.userData.occluder || undefined,
      layout,
    }
    const key = JSON.stringify(info)
    let group = lookup.get(key)
    if (group === undefined) lookup.set(key, (group = groups.push({ info, entries: [] }) - 1))
    const bulky = mesh.geometry.userData.bulky
    const thick = bulky ? new Set(bulky) : null
    const casts = mesh.castShadow || city
    for (let t = 0; t < m.count; t++) {
      const global = m.first + t
      if (!visible[global] && !(casts && hit[global])) continue
      const solid = thick ? thick.has(t * 3) : true
      const b = global * 9
      const x = (triangles[b] + triangles[b + 3] + triangles[b + 6]) / 3,
        y = (triangles[b + 1] + triangles[b + 4] + triangles[b + 7]) / 3,
        z = (triangles[b + 2] + triangles[b + 5] + triangles[b + 8]) / 3
      // 0 visible slender, 1 visible bulky, 2 hidden bulky, 3 hidden slender.
      const order = visible[global] ? (solid ? 1 : 0) : solid ? 2 : 3
      groups[group].entries.push({ m, t, order, global, x, y, z, layout })
    }
  }

  const initial = opening(view)
  const units = []
  groups.forEach((group, g) => {
    const split = group.entries.length > 6000
    const sectors = new Map()
    for (const e of group.entries) {
      const near = Math.hypot(e.x, e.z) < 40
      const sector = !split || near ? -1 : Math.floor(((Math.atan2(e.x, -e.z) * DEG + 360) % 360) / 15)
      if (!sectors.has(sector)) sectors.set(sector, [])
      sectors.get(sector).push(e)
    }
    for (const entries of sectors.values()) {
      entries.sort((a, b) => a.order - b.order || a.global - b.global)
      const t = [0, 0, 0, 0]
      let first = false
      let nearest = Infinity
      for (const e of entries) {
        t[e.order]++
        first ||= e.order < 2 && initial(e.x, e.y, e.z)
        nearest = Math.min(nearest, Math.hypot(e.x, e.y, e.z))
      }
      units.push({ g, t, entries, nearest, initial: first })
    }
  })

  const manifest = {
    ...metadata,
    site,
    lenses: litLenses(standing, all),
    groups: groups.map((g) => g.info),
  }
  mkdirSync(out, { recursive: true })
  const stats = { site, key, scene, triangles: count, visible: seen, casters: hidden, packs: [] }
  const cover = coverMap(standing, Math.min(extent, 230) * 1.12)
  for (const [name, first] of [
    ['pack0', true],
    ['pack1', false],
  ]) {
    const chunks = [],
      headers = []
    if (first) {
      chunks.push(cover.data)
      if (context.heights) chunks.push(context.heights)
    }
    for (const unit of units) {
      if (unit.initial !== first) continue
      const scale = steps(unit.nearest)
      const smooth = !flat(unit.entries)
      const welded = weld(unit.entries, scale, smooth)
      headers.push({ g: unit.g, n: welded.count, t: unit.t, s: scale, f: smooth ? undefined : 1 })
      chunks.push(...encodeUnit(welded))
    }
    const header = first
      ? { ...manifest, cover: { size: cover.size, extent: cover.extent }, heights: context.heights?.byteLength, units: headers }
      : { units: headers }
    const data = gzipSync(writePack(header, chunks), { level: 9 })
    writeFileSync(join(out, name + '.bin.gz'), data)
    stats.packs.push({ name, units: headers.length, bytes: data.length })
    log(`${name}: ${headers.length} units, ${(data.length / 1024).toFixed(0)} KiB`)
  }

  const landscapeOutline = await landscapeOutlineFile(standing, all)
  writeFileSync(join(out, 'landscape-outline.bin.gz'), landscapeOutline)
  stats.landscapeOutline = landscapeOutline.length
  log(`landscape outline ${(landscapeOutline.length / 1024).toFixed(0)} KiB`)
  stats.seconds = Math.ceil((performance.now() - started) / 1000)
  saveBake(out, stats)
}
