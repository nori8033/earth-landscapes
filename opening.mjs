// Draw the same meshes throughout startup. The outline supplies any pixels
// still waiting for geometry. Keep complete buildings together across finishes.
import * as T from 'three/webgpu'
import { CASTERS } from './shadows.mjs'

const ground = new Set(['paving', 'grass', 'paths', 'turf', 'deck', 'roofFelt', '585959', '515663', '535658'])

export function openingLayers(scene, terrace, detail, camera) {
  const buckets = [[], [], []]
  const buildings = new Map()
  const axis = camera.getWorldDirection(new T.Vector3())
  const sphere = new T.Sphere()
  const cone = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)
  scene.updateMatrixWorld()
  scene.traverseVisible(mesh => {
    if (!mesh.isMesh || !mesh.layers.isEnabled(0)) return
    const recipe = mesh.material.userData.recipe ?? []
    const model = mesh.userData.modelId ?? mesh.parent.userData.modelId
    if (mesh.userData.sky) {
      buckets[2].push(mesh)
    } else if (model) {
      if (!buildings.has(model)) buildings.set(model, { meshes: [], bounds: new T.Sphere() })
      const { meshes, bounds } = buildings.get(model)
      meshes.push(mesh)
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
      bounds.union(sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld))
    } else if (mesh.parent === terrace || recipe[0] === 'ground' || ground.has(mesh.name)) {
      buckets[0].push(mesh)
    } else if (mesh.parent === detail || recipe[0] === 'tree' || mesh.name?.startsWith('spray-')) {
      buckets[1].push(mesh)
    } else buckets[2].push(mesh)
  })
  // Prefer the central half of the view and nearby buildings extending into it.
  for (const { meshes, bounds: { center, radius } } of buildings.values()) {
    const near = center.length() - radius < 200
    const edge = Math.asin(Math.min(1, radius / Math.max(1, center.length())))
    const front = center.angleTo(axis) < cone * (near ? 1 : 0.5) + edge
    buckets[front ? 1 : 2].push(...meshes)
  }
  return buckets
}

// Layer zero belongs to the eye. The two shadow cameras still see the
// deferred meshes, so the ground receives its final shadows immediately.
export function partialView(scene, backdrop, hidden, render) {
  const old = scene.background
  const masks = hidden.map(m => m.layers.mask)
  try {
    scene.background = backdrop
    for (const mesh of hidden) mesh.layers.set(CASTERS.both)
    return render()
  } finally {
    scene.background = old
    hidden.forEach((mesh, i) => { mesh.layers.mask = masks[i] })
  }
}
