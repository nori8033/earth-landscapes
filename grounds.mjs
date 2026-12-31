import { placePart } from './tokyo-parts.mjs'
import { panes } from './asset/building/JP/13101/facade.mjs'
// Local metres, Y up. Batch repeated architectural details by surface treatment.
import * as T from 'three/webgpu'
// Parts slimmer than this in two directions leave no mark in the wide shadow map.
const SLENDER = 0.7
export function grounds({ scene, surface, model, angle, random, depth, plant, plainColor = () => null }) {
  const group = new T.Group()
  group.position.set(0, -1.7, depth)
  group.rotation.y = (-angle * Math.PI) / 180
  scene.add(group)
  const batches = new Map()
  const cube = new T.BoxGeometry()
  const vector = new T.Vector3()
  let section
  function startSection(x, z, angle) {
    section = { x, z, angle }
    return () => {
      section = null
    }
  }
  // One stable lighting value per pane, including both triangles of a face.
  const glazing = new Map()
  // Polished curved surfaces need the source mesh's shared vertex normals.
  const smoothNormals = []
  // Normals which a model file brings, to keep its curved surfaces smooth.
  const supplied = []
  const coordsByKey = new Map()
  const tones = [],
    bulky = new Map()
  function shape(key, geo, x, y, z, w = 1, h = 1, d = 1, turn = 0) {
    // Plain colours share one mesh and one shader, with the paint per vertex.
    const tone = plainColor(key)
    if (tone) key = 'plain'
    if (!geo.boundingBox) geo.computeBoundingBox()
    const { min, max } = geo.boundingBox
    const thick = [(max.x - min.x) * w, (max.y - min.y) * h, (max.z - min.z) * d].filter((v) => Math.abs(v) >= SLENDER)
    const total = geo.index?.count ?? geo.attributes.position.count
    if (thick.length > 1) {
      if (!bulky.has(key)) bulky.set(key, [])
      const first = (batches.get(key)?.length ?? 0) / 3
      for (let j = 0; j < total; j++) bulky.get(key).push(first + j)
    }
    if (tone) for (let j = 0; j < total; j++) tones.push(...tone)
    if (section) {
      const c = Math.cos(section.angle),
        s = Math.sin(section.angle)
      const localX = x
      x = section.x + c * x + s * z
      z = section.z + c * z - s * localX
      turn += section.angle
    }
    if (!batches.has(key)) batches.set(key, [])
    const module = panes[key]
    if ((module || key === 'flag' || key === 'botany' || key.startsWith('spray-')) && !coordsByKey.has(key)) coordsByKey.set(key, [])
    const mapped = coordsByKey.get(key)
    const points = batches.get(key),
      a = geo.attributes.position
    const litPane = key === 'glass' || module
    if (litPane && !glazing.has(key)) glazing.set(key, [])
    const pane = litPane ? Math.abs(Math.sin(x * 35.37 + y * 18.23 + z * 24.61) * 1673.21) % 1 : 0
    const c = Math.cos(turn),
      s = Math.sin(turn)
    for (let j = 0; j < (geo.index?.count ?? a.count); j++) {
      if (litPane) glazing.get(key).push(pane)
      const index = geo.index ? geo.index.getX(j) : j
      if (mapped) {
        const span = Math.abs(geo.attributes.normal.getX(index)) > 0.5 ? d : w
        const cols = module ? Math.max(1, Math.round(span / module[0])) : 1
        const rows = module ? Math.max(1, Math.round(h / module[1])) : 1
        mapped.push(geo.attributes.uv.getX(index) * cols, geo.attributes.uv.getY(index) * rows)
      }
      if (key === 'cloudGate') {
        vector.fromBufferAttribute(geo.attributes.normal, index)
        vector.set(vector.x / w, vector.y / h, vector.z / d).normalize()
        smoothNormals.push(c * vector.x + s * vector.z, vector.y, c * vector.z - s * vector.x)
      }
      vector.fromBufferAttribute(a, index)
      points.push(
        x + c * w * vector.x + s * d * vector.z,
        y + h * vector.y,
        z + c * d * vector.z - s * w * vector.x,
      )
    }
  }
  function box(k, x, y, z, w, h, d, t = 0) {
    shape(k, cube, x, y, z, w, h, d, t)
  }
  function ring(k, x, y, z, r, h, top = r, n = 48) {
    shape(k, new T.CylinderGeometry(top, r, h, n), x, y + h / 2, z)
  }
  function arc(k, x, y, z, r, t, start = 0, len = Math.PI, turn = 0) {
    shape(k, new T.TorusGeometry(r, t, 5, 24, len).rotateZ(start), x, y, z, 1, 1, 1, turn)
  }
  function dome(k, x, y, z, r, h) {
    shape(k, new T.SphereGeometry(1, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), x, y, z, r, h, r)
  }
  function path(k, x, z, X, Z, width, level = 0.015) {
    box(
      k,
      (x + X) / 2,
      level - 0.025,
      (z + Z) / 2,
      width,
      0.05,
      Math.hypot(X - x, Z - z),
      Math.atan2(X - x, Z - z),
    )
  }
  const part = (...args) => placePart(shape, ...args)
  // Triangles of a decoded model file (glb.mjs), already in the model's metres.
  function mesh(name, { position, normal, uv, pane, bulky: thick }) {
    const tone = plainColor(name)
    const key = tone ? 'plain' : name
    if (!batches.has(key)) batches.set(key, [])
    const points = batches.get(key),
      first = points.length / 3,
      count = position.length / 3
    for (let i = 0; i < position.length; i++) points.push(position[i])
    if (tone) for (let i = 0; i < count; i++) tones.push(...tone)
    if (!bulky.has(key)) bulky.set(key, [])
    for (let i = 0; i < count; i++) if (!thick || thick[i]) bulky.get(key).push(first + i)
    const module = panes[key]
    if (module || key === 'flag' || key === 'botany' || key.startsWith('spray-')) {
      if (!coordsByKey.has(key)) coordsByKey.set(key, [])
      for (let i = 0; i < count * 2; i++) coordsByKey.get(key).push(uv?.[i] ?? 0)
    }
    if (key === 'glass' || module) {
      if (!glazing.has(key)) glazing.set(key, [])
      for (let i = 0; i < count; i++) glazing.get(key).push(pane?.[i] ?? 0)
    }
    if (key === 'cloudGate') for (let i = 0; i < normal.length; i++) smoothNormals.push(normal[i])
    else if (normal) supplied.push([key, first, normal])
  }
  model({ part, box, ring, arc, dome, path, tree: plant, shape, mesh, T, random, startSection })
  for (const [key, coords] of batches) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    if (coordsByKey.has(key))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(coordsByKey.get(key), 2))
    if (glazing.has(key)) geometry.setAttribute('pane', new T.Float32BufferAttribute(glazing.get(key), 1))
    if (key === 'plain') geometry.setAttribute('tone', new T.Float32BufferAttribute(tones, 4))
    if (key === 'cloudGate') geometry.setAttribute('normal', new T.Float32BufferAttribute(smoothNormals, 3))
    else geometry.computeVertexNormals()
    for (const [name, first, normal] of supplied)
      if (name === key) geometry.attributes.normal.array.set(normal, first * 3)
    geometry.userData.bulky = new Uint32Array(bulky.get(key) ?? [])
    const mesh = new T.Mesh(geometry, surface(key))
    mesh.name = key
    group.add(mesh)
  }
  return group
}
