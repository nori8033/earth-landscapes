// Rebuild the meshes of a prebaked view pack (see bake/collect.mjs).
import * as T from 'three/webgpu'
import { readPack, decodeUnit, ranges } from './pack.mjs'
import { fetchData } from './assets.mjs'
import { CASTERS } from './shadows.mjs'

export const fetchPack = async (path) => readPack(await fetchData(path))

// The raw blocks which precede the units of the first pack.
export function packBlocks({ header, bytes, offset }) {
  const take = (length) => {
    const block = bytes.slice(offset, offset + length)
    offset += (length + 3) & ~3
    return block
  }
  const cover = header.cover && new Uint16Array(take(header.cover.size ** 2 * 2).buffer)
  const heights = header.heights ? take(header.heights) : null
  return { cover, heights, offset }
}

// One mesh per unit for the camera, plus the casters the shadow maps need.
// `split` keeps fine detail out of the wide map, where a near cascade exists.
// Returns the distance of the closest thing in sight, for the near plane.
export function addUnits({ header, bytes }, offset, groups, { material, surfaceFor, parent, split, nearLimit = Infinity }) {
  let nearest = Infinity
  const point = new T.Vector3()
  for (const unit of header.units) {
    const group = groups[unit.g]
    const { attributes, index, offset: next } = decodeUnit(unit, group.layout, bytes, offset)
    offset = next
    const shared = {}
    for (const [name, [data, size]] of Object.entries(attributes)) shared[name] = new T.BufferAttribute(data, size)
    const indices = new T.BufferAttribute(index, 1)
    const sphere = new T.BufferGeometry().setAttribute('position', shared.position)
    sphere.computeBoundingSphere()
    const m = surfaceFor && group.recipe[0] === 'surface'
      ? surfaceFor(group.modelId, group.recipe[1])
      : material(...group.recipe)
    const add = ([start, count], layer) => {
      if (!count) return
      const geometry = new T.BufferGeometry()
      for (const [name, attribute] of Object.entries(shared)) geometry.setAttribute(name, attribute)
      geometry.setIndex(indices)
      geometry.setDrawRange(start, count)
      geometry.boundingSphere = sphere.boundingSphere
      const mesh = new T.Mesh(geometry, m)
      mesh.matrixAutoUpdate = false
      mesh.matrix.fromArray(group.matrix)
      mesh.matrixWorld.copy(mesh.matrix)
      if (group.name) mesh.name = group.name
      if (group.ink) mesh.userData.ink = group.ink
      if (group.modelId) mesh.userData.modelId = group.modelId
      if (group.occluder) mesh.userData.occluder = true
      if (layer) {
        mesh.layers.set(layer)
        mesh.castShadow = true
      }
      parent(group.kind).add(mesh)
      return mesh
    }
    const range = ranges(unit.t)
    const [start, count] = range.visible
    const matrix = new T.Matrix4().fromArray(group.matrix)
    // A sphere wholly beyond the largest possible near clip cannot shrink it.
    const world = Number.isFinite(nearLimit) && sphere.boundingSphere.clone().applyMatrix4(matrix)
    if (!world || world.center.length() - world.radius < Math.min(nearLimit, nearest)) {
      for (let i = start; i < start + count; i++)
        nearest = Math.min(nearest, point.fromBufferAttribute(shared.position, index[i]).applyMatrix4(matrix).length())
    }
    const fine = split && range.slender
    // City blocks shade themselves from the height raster, and cast onto the
    // landscape like any other model.
    const casts = group.cast || group.cityCast
    const visible = add(range.visible)
    if (visible) visible.castShadow = !!casts && !fine
    if (!casts) continue
    // Railings and mullions are below the resolution of the wide map.
    if (fine) {
      add(range.all, CASTERS.near)
      add(range.bulky, CASTERS.far)
    } else add(range.hidden, CASTERS.both)
  }
  return nearest
}
