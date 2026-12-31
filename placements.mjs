import { Raycaster, Vector3 } from 'three/webgpu'

// Convert the authoring frame into east/up/south metres relative to the eye.
// Positive local X follows the tracks south, positive Z faces Marunouchi.
export function relativeCenter(item, frame, eye) {
  const [x, z] = item.center ?? [0, 0]
  const angle = (frame.angle * Math.PI) / 180
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [
    frame.eye[0] - eye[0] + x * c - z * s,
    (item.groundElevation == null ? frame.eye[1] - 1.7 : item.groundElevation - 43) - eye[1],
    frame.eye[2] - eye[2] + x * s + z * c,
  ]
}

// Match the source geometry before translating it into either observer's frame.
// The mesh runs and the PLATEAU catalogue are in different orders.
export function replacementRows(bin, runs, buildings) {
  const centers = buildings.map((o) => o.sourceCenter).filter(Boolean)
  const replaced = new Set()
  let offset = 0
  for (const [index, [count]] of runs.entries()) {
    let west = Infinity,
      east = -Infinity,
      north = -Infinity,
      south = Infinity
    const stop = offset + count * 11
    for (; offset < stop; offset += 11)
      for (let k = 0; k < 9; k += 3) {
        west = Math.min(west, bin[offset + k])
        east = Math.max(east, bin[offset + k])
        south = Math.min(south, bin[offset + k + 1])
        north = Math.max(north, bin[offset + k + 1])
      }
    if (centers.some(([x, y]) => Math.hypot((west + east) / 16 - x, (south + north) / 16 - y) < 1))
      replaced.add(index)
  }
  return replaced
}

// Anchor at the actual first surface. A building visible only at its crown
// still gets a marker there, never on the facade blocking its lower floors.
export function visibleAnchor(meshes, id, position, height) {
  const ray = new Raycaster()
  const origin = new Vector3()
  for (const lift of height ? [0, 0.12] : [0, -0.17, -0.4]) {
    const target = position.clone()
    target.y += (height || position.y) * lift
    ray.set(origin, target.normalize())
    const hit = ray.intersectObjects(meshes, false)[0]
    if (hit && (hit.object.userData.modelId ?? hit.object.parent?.userData.modelId) === id) return hit.point
  }
  return null
}
