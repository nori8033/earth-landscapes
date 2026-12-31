// Builds a location from a list of objects (generated.json) instead of its own
// code. The format is described in docs/sites.md.
import * as T from 'three/webgpu'
import { panes } from './asset/building/JP/13101/facade.mjs'

const RAD = Math.PI / 180
// The Earth falls away from the horizontal; refraction wins a little back.
const curvature = (x, z) => ((x * x + z * z) / (2 * 6371000)) * 0.87
// Trees nearer than this get trunks and leaves; farther ones only a crown.
const NEAR_TREES = 150
const WINDOWS = ['wardWindow', 'gridWindow', 'squareWindow', 'sandWindow']
const WALLS = ['c9c2b4', 'b7b0a4', 'd6d0c4', 'a89f92', 'bcae9c']
const CROWNS = ['3d5033', '495838', '53643a', '606d3b']

// FNV-1a: the same object looks the same however often the list is rebuilt.
function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Metres east and south of the location's own latitude and longitude.
export function localFrame({ lat, lon }) {
  const north = 111132,
    east = 111320 * Math.cos(lat * RAD)
  return {
    point: ([a, b]) => [(b - lon) * east, (lat - a) * north],
    degrees: (x, z) => [lat - z / north, lon + x / east],
  }
}

// Heights in metres from grids listed finest first. A grid's rows run from
// north to south and each row from west to east, edges included.
function elevation(grids, frame) {
  const inside = (g, lat, lon) => {
    const [south, west, north, east] = g.bounds
    return lat >= south && lat <= north && lon >= west && lon <= east
  }
  function sample(x, z) {
    const [lat, lon] = frame.degrees(x, z)
    const g = grids.find((grid) => inside(grid, lat, lon))
    if (!g) return null
    const [south, west, north, east] = g.bounds
    const r = ((north - lat) / (north - south)) * (g.rows.length - 1),
      c = ((lon - west) / (east - west)) * (g.rows[0].length - 1)
    const i = Math.min(g.rows.length - 2, Math.floor(r)),
      j = Math.min(g.rows[0].length - 2, Math.floor(c))
    const u = c - j,
      v = r - i
    const top = (g.rows[i][j] ?? 0) * (1 - u) + (g.rows[i][j + 1] ?? 0) * u,
      bottom = (g.rows[i + 1][j] ?? 0) * (1 - u) + (g.rows[i + 1][j + 1] ?? 0) * u
    return top * (1 - v) + bottom * v
  }
  const origin = sample(0, 0) ?? 0
  return { inside, origin, height: (x, z) => (sample(x, z) ?? origin) - origin - curvature(x, z) }
}

const area = (ring) =>
  ring.reduce((sum, [x, z], i) => {
    const [X, Z] = ring[(i + 1) % ring.length]
    return sum + (X * z - x * Z) / 2
  }, 0)
// Outer rings run anticlockwise seen from above, holes the other way, so that
// every wall faces away from its building.
function rings(points, holes, frame) {
  const turn = (ring, sign) => {
    const out = ring.map(frame.point)
    const last = out.length - 1
    if (out[0][0] === out[last][0] && out[0][1] === out[last][1]) out.pop()
    return Math.sign(area(out)) === sign ? out : out.reverse()
  }
  return [turn(points, 1), ...holes.map((hole) => turn(hole, -1))]
}
function within([outer, ...holes], x, z) {
  const inside = (ring) =>
    ring.reduce((odd, [ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]
      return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !odd : odd
    }, false)
  return inside(outer) && !holes.some(inside)
}

// Triangles collected per finish and handed over in one piece.
function batches() {
  const list = new Map()
  function add(finish, corners, uv, pane) {
    let b = list.get(finish)
    if (!b) list.set(finish, (b = { position: [], uv: [], pane: [] }))
    for (let i = 0; i < corners.length; i++) {
      b.position.push(...corners[i])
      b.uv.push(...(uv?.[i] ?? [0, 0]))
      b.pane.push(pane ?? 0)
    }
  }
  // A horizontal polygon at the height given for each corner, facing up.
  function cap(finish, shape, level) {
    const flat = shape.map((ring) => ring.map(([x, z]) => new T.Vector2(x, -z)))
    const corners = shape.flat()
    for (const face of T.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
      let tri = face.map((i) => corners[i])
      if (area(tri) < 0) tri = tri.reverse()
      add(finish, tri.map(([x, z]) => [x, level(x, z), z]))
    }
  }
  const flush = (mesh) => {
    for (const [finish, b] of list) mesh(finish, b)
  }
  return { add, cap, flush }
}

// Where an outline's walls begin and end. They reach down to the lowest corner,
// so that a slope leaves no gap.
function levels(shape, ground, height, minHeight) {
  const corners = shape[0].map(([x, z]) => ground(x, z))
  const floor = corners.reduce((a, b) => a + b) / corners.length
  return { bottom: minHeight ? floor + minHeight : Math.min(...corners), top: floor + height }
}

function placement(item, frame, ground) {
  const [x, z] = frame.point(item.at)
  return new T.Matrix4().compose(
    new T.Vector3(x, ground(x, z) + (item.base ?? 0), z),
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (item.rotation ?? 0) * RAD),
    new T.Vector3().setScalar(item.scale ?? 1),
  )
}

function building(item, shape, ground, out) {
  const outer = shape[0]
  const { bottom, top } = levels(shape, ground, item.height, item.minHeight)
  const seed = hash(item.id)
  const windows = item.windows ?? (item.color || item.height < 12 ? false : WINDOWS[seed % WINDOWS.length])
  if (windows && !panes[windows]) throw Error(`generated.json: unknown windows "${windows}" (${item.id})`)
  const paint = item.color ?? WALLS[seed % WALLS.length]
  const module = windows ? panes[windows] : null
  for (const ring of shape)
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[(i + 1) % ring.length]
      const quad = [
        [ax, bottom, az],
        [bx, bottom, bz],
        [bx, top, bz],
        [ax, top, az],
      ]
      const cols = module ? Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / module[0])) : 1,
        rows = module ? Math.max(1, Math.round((top - bottom) / module[1])) : 1
      const uv = [
        [0, 0],
        [cols, 0],
        [cols, rows],
        [0, rows],
      ]
      const pane = Math.abs(Math.sin((ax + bx) * 17.7 + top * 18.23 + (az + bz) * 12.3) * 1673.21) % 1
      for (const tri of [
        [0, 1, 2],
        [0, 2, 3],
      ])
        out.add(
          windows || paint,
          tri.map((k) => quad[k]),
          tri.map((k) => uv[k]),
          pane,
        )
    }
  const roof = item.roofColor ?? '8d877e'
  if (item.roof === 'pyramid') {
    const x = outer.reduce((s, p) => s + p[0], 0) / outer.length,
      z = outer.reduce((s, p) => s + p[1], 0) / outer.length
    const apex = [x, top + (item.roofHeight ?? 3), z]
    for (let i = 0; i < outer.length; i++) {
      const [ax, az] = outer[i],
        [bx, bz] = outer[(i + 1) % outer.length]
      out.add(roof, [[ax, top, az], [bx, top, bz], apex])
    }
  } else if (!item.roof || item.roof === 'flat') out.cap(roof, shape, () => top)
  else throw Error(`generated.json: unknown roof "${item.roof}" (${item.id})`)
}

// A tree: [x, z, height, close, conifer, oak] for the leafy planting, or a
// single crown where trunks could not be made out.
function tree(x, z, height, conifer, ground, plant, crown, pick) {
  const distance = Math.hypot(x, z)
  if (distance < NEAR_TREES) return plant(x, z, height, distance < 60, conifer, false)
  const radius = height * (conifer ? 0.22 : 0.36)
  crown(CROWNS[pick % CROWNS.length], x, ground(x, z) + height * 0.55, z, radius, height * 0.45)
}

const centre = (item) =>
  item.at ?? [0, 1].map((k) => ring(item).reduce((sum, p) => sum + p[k], 0) / ring(item).length)
const ring = (item) => item.footprint ?? item.area
function movedTo(item, at) {
  if (item.at) return { ...item, at }
  const from = centre(item)
  const shift = (points) => points.map((p) => p.map((v, k) => v + at[k] - from[k]))
  const out = { ...item, [item.footprint ? 'footprint' : 'area']: shift(ring(item)) }
  if (item.holes) out.holes = item.holes.map(shift)
  return out
}

// The user's changes (edits.json) laid over the generated list. A change whose
// object is gone, as after generating again, is reported and skipped.
export function applyEdits(items, edits) {
  const byId = new Map()
  const add = (item, file) => {
    if (!item.id || byId.has(item.id)) throw Error(`${file}: missing or repeated id "${item.id}"`)
    byId.set(item.id, item)
  }
  for (const item of items) add(item, 'generated.json')
  const warnings = []
  for (const { op, note, ...change } of edits) {
    if (op === 'add') {
      add(change, 'edits.json')
      continue
    }
    if (!['hide', 'set', 'move', 'replace'].includes(op)) throw Error(`edits.json: unknown op "${op}" (${change.id})`)
    const item = byId.get(change.id)
    if (!item) {
      warnings.push(`edits.json: no object "${change.id}" to ${op}${note ? ` (${note})` : ''}`)
    } else if (op === 'hide') byId.delete(item.id)
    else if (op === 'set') byId.set(item.id, { ...item, ...change })
    else if (op === 'move') byId.set(item.id, movedTo(item, change.at))
    else {
      // The model stands where the object was, unless `at` says otherwise.
      byId.set(item.id, { type: 'model', at: centre(item), ...change })
    }
  }
  return { items: [...byId.values()], warnings }
}

// `loadModel(name)` resolves a catalogue ID or a file beside the list to the
// decoded GLB of glb.mjs.
export async function listed(layout, data, loadModel, edits = []) {
  const frame = localFrame(layout)
  const grids = data.terrain ?? []
  const terrain = elevation(grids, frame)
  const { items, warnings } = applyEdits(data.items ?? [], edits)
  for (const warning of warnings) console.warn(warning)
  const models = new Map()
  for (const item of items)
    if (item.type === 'model' && !models.has(item.model)) models.set(item.model, await loadModel(item.model))

  function model(api) {
    const out = batches()
    const ico = new T.IcosahedronGeometry(1, 0)
    const crown = (color, x, y, z, r, h) => api.shape(color, ico, x, y, z, r, h, r)
    const ground = terrain.height
    grids.forEach((grid, level) => {
      const [south, west, north, east] = grid.bounds
      const rows = grid.rows.length - 1,
        cols = grid.rows[0].length - 1
      const at = (i, j) => {
        const [x, z] = frame.point([north - ((north - south) * i) / rows, west + ((east - west) * j) / cols])
        return [x, (grid.rows[i][j] ?? 0) - terrain.origin - curvature(x, z), z]
      }
      const finer = grids.slice(0, level)
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < cols; j++) {
          const lat = north - ((north - south) * (i + 0.5)) / rows,
            lon = west + ((east - west) * (j + 0.5)) / cols
          if (finer.some((g) => terrain.inside(g, lat, lon))) continue
          const a = at(i, j),
            b = at(i + 1, j),
            c = at(i + 1, j + 1),
            d = at(i, j + 1)
          const corners = [grid.rows[i][j], grid.rows[i + 1][j], grid.rows[i + 1][j + 1], grid.rows[i][j + 1]]
          const surface = corners.includes(null) ? 'water' : (grid.surface ?? 'grass')
          out.add(surface, [a, b, c])
          out.add(surface, [a, c, d])
        }
    })
    if (!grids.length) {
      const disc = Array.from({ length: 96 }, (_, i) => {
        const a = (i / 96) * 2 * Math.PI
        return [2000 * Math.cos(a), -2000 * Math.sin(a)]
      })
      out.cap(data.ground ?? 'grass', [disc], () => -0.05)
    }
    for (const item of items) {
      if (item.type === 'building') {
        building(item, rings(item.footprint, item.holes ?? [], frame), ground, out)
      } else if (item.type === 'water') {
        const shape = rings(item.area, item.holes ?? [], frame)
        const surface = Math.min(...shape[0].map(([x, z]) => ground(x, z)))
        out.cap('water', shape, () => surface + 0.05)
      } else if (item.type === 'wood') {
        const shape = rings(item.area, item.holes ?? [], frame)
        const random = generator(hash(item.id))
        const step = Math.max(3, item.spacing ?? 8)
        const xs = shape[0].map((p) => p[0]),
          zs = shape[0].map((p) => p[1])
        for (let z = Math.min(...zs); z < Math.max(...zs); z += step)
          for (let x = Math.min(...xs); x < Math.max(...xs); x += step) {
            const X = x + (random() - 0.5) * step,
              Z = z + (random() - 0.5) * step,
              height = (item.height ?? 10) * (0.75 + 0.5 * random()),
              pick = Math.floor(random() * CROWNS.length)
            if (within(shape, X, Z)) tree(X, Z, height, item.leaves === 'needle', ground, api.tree, crown, pick)
          }
      } else if (item.type === 'tree') {
        const [x, z] = frame.point(item.at)
        tree(x, z, item.height ?? 8, item.leaves === 'needle', ground, api.tree, crown, hash(item.id))
      } else if (item.type === 'model') {
        const place = placement(item, frame, ground)
        const turn = new T.Matrix3().getNormalMatrix(place)
        const p = new T.Vector3()
        const moved = (values, matrix, direction) => {
          const out = new Float32Array(values.length)
          for (let i = 0; i < values.length; i += 3) {
            p.fromArray(values, i)
            if (direction) p.applyMatrix3(matrix).normalize()
            else p.applyMatrix4(matrix)
            p.toArray(out, i)
          }
          return out
        }
        for (const mesh of models.get(item.model).meshes)
          api.mesh(mesh.name, {
            ...mesh,
            position: moved(mesh.position, place),
            normal: mesh.normal && moved(mesh.normal, turn, true),
          })
      } else throw Error(`unknown type "${item.type}" (${item.id})`)
    }
    out.flush(api.mesh)
  }
  return { model, level: terrain.height }
}

// Distance along a ray to the walls and top of an extruded outline.
function prism(shape, bottom, top) {
  return ({ origin: o, direction: d }) => {
    let nearest = Infinity
    for (const ring of shape)
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length]
        const det = d.x * (az - bz) - d.z * (ax - bx)
        const t = ((ax - o.x) * (az - bz) - (az - o.z) * (ax - bx)) / det,
          s = (d.x * (az - o.z) - d.z * (ax - o.x)) / det
        const y = o.y + t * d.y
        if (t > 0 && s >= 0 && s <= 1 && y >= bottom && y <= top) nearest = Math.min(nearest, t)
      }
    const t = (top - o.y) / d.y
    if (t > 0 && within(shape, o.x + t * d.x, o.z + t * d.z)) nearest = Math.min(nearest, t)
    return nearest
  }
}

async function solid(item, frame, ground, loadModel) {
  if (item.type === 'building' || item.type === 'wood') {
    const shape = rings(item[item.type === 'wood' ? 'area' : 'footprint'], item.holes ?? [], frame)
    const roof = item.roof === 'pyramid' ? (item.roofHeight ?? 3) / 2 : 0
    const { bottom, top } = levels(shape, ground, item.height ?? 10, item.minHeight)
    return prism(shape, bottom, top + roof)
  }
  if (item.type === 'tree') {
    const [x, z] = frame.point(item.at)
    const height = item.height ?? 8,
      foot = ground(x, z),
      radius = height * 0.3
    return ({ origin: o, direction: d }) => {
      const a = d.x * d.x + d.z * d.z,
        b = (o.x - x) * d.x + (o.z - z) * d.z,
        c = (o.x - x) ** 2 + (o.z - z) ** 2 - radius * radius
      const t = (-b - Math.sqrt(b * b - a * c)) / a
      const y = o.y + t * d.y
      return t > 0 && y >= foot && y <= foot + height ? t : Infinity
    }
  }
  if (item.type === 'model') {
    const box = new T.Box3()
    const p = new T.Vector3()
    for (const { position } of (await loadModel(item.model)).meshes)
      for (let i = 0; i < position.length; i += 3) box.expandByPoint(p.fromArray(position, i))
    const place = placement(item, frame, ground)
    const inverse = place.clone().invert()
    return (ray) => {
      const local = ray.clone().applyMatrix4(inverse)
      return local.intersectBox(box, p) ? p.applyMatrix4(place).distanceTo(ray.origin) : Infinity
    }
  }
  return () => Infinity // water is found where the ray meets the ground
}

function groundAhead(ray, ground) {
  const p = new T.Vector3()
  const below = (t) => ray.at(t, p).y < ground(p.x, p.z)
  for (let previous = 0, t = 1; t < 30000; previous = t, t += Math.max(1, t * 0.01))
    if (below(t)) {
      for (let i = 0; i < 12; i++) {
        const middle = (previous + t) / 2
        if (below(middle)) t = middle
        else previous = middle
      }
      return t
    }
  return Infinity
}

// Says what stands straight ahead of a point, for writing into edits.json:
// the nearest object or the ground, and the latitude and longitude there.
// Takes the same arguments as listed().
export async function picker(layout, data, loadModel, edits = []) {
  const frame = localFrame(layout)
  const ground = elevation(data.terrain ?? [], frame).height
  const { items } = applyEdits(data.items ?? [], edits)
  const solids = []
  for (const item of items) solids.push([item, await solid(item, frame, ground, loadModel)])
  const waters = items.filter((i) => i.type === 'water').map((i) => [i, rings(i.area, i.holes ?? [], frame)])
  return (origin, direction) => {
    const ray = new T.Ray(new T.Vector3(...origin), new T.Vector3(...direction).normalize())
    let item,
      distance = groundAhead(ray, ground)
    for (const [candidate, hit] of solids) {
      const t = hit(ray)
      if (t < distance) [item, distance] = [candidate, t]
    }
    if (distance === Infinity) return null
    const p = ray.at(distance, new T.Vector3())
    item ??= waters.find(([, shape]) => within(shape, p.x, p.z))?.[0]
    return { item, distance, at: frame.degrees(p.x, p.z) }
  }
}
