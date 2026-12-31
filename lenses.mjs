// Lit traffic lamps, drawn over the picture. The scene keeps them dark, so a
// change of phase costs no rendering. The eye never moves, so which faces look
// towards it is settled once.
import * as T from 'three/webgpu'

const COLORS = { Red: '#ff5a46', Stop: '#ff5a46', Amber: '#ffc62e', Green: '#3dffd8', Walk: '#3dffd8' }

export function lensOverlay(svg) {
  const lamps = new Map() // key -> { path, corners }
  let baked = false
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    normal = new T.Vector3(),
    q = new T.Vector4(),
    clip = new T.Matrix4()
  // The path is made on first collection, so that baking needs no document.
  function lamp(key) {
    let found = lamps.get(key)
    if (!found) lamps.set(key, (found = { path: null, corners: [] }))
    return found
  }
  function pathFor(key) {
    const entry = lamp(key)
    if (!entry.path) {
      entry.path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      entry.path.setAttribute('fill', COLORS[key.replace(/^(along|across)/, '')])
      entry.path.style.display = 'none'
      svg.append(entry.path)
    }
    return entry
  }
  return {
    lamp,
    get size() {
      return lamps.size
    },
    // Faces the bake found in sight: { key: [x, y, z, ...] }.
    set(faces) {
      baked = true
      for (const [key, values] of Object.entries(faces)) {
        const { corners } = pathFor(key)
        corners.length = 0
        for (let i = 0; i < values.length; i += 3) corners.push(new T.Vector3(values[i], values[i + 1], values[i + 2]))
      }
    },
    // Without a bake: every face turned to the eye, of meshes whose material
    // carries userData.lamp.
    collect(scene) {
      if (baked) return
      for (const { corners } of lamps.values()) corners.length = 0
      scene.updateMatrixWorld()
      scene.traverse((mesh) => {
        const key = mesh.material?.userData.lamp
        if (!key || !(mesh.layers.mask & 1)) return
        const { position } = mesh.geometry.attributes,
          index = mesh.geometry.index,
          { start, count } = mesh.geometry.drawRange
        const end = Math.min(start + count, index ? index.count : position.count)
        const turn = Math.sign(mesh.matrixWorld.determinant())
        for (let i = start; i + 2 < end; i += 3) {
          for (const [k, v] of [a, b, c].entries())
            v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld)
          normal.subVectors(b, a).cross(q.copy(c).sub(a))
          if (normal.dot(a) * turn < 0) pathFor(key).corners.push(a.clone(), b.clone(), c.clone())
        }
      })
    },
    light(lit) {
      for (const [key, { path }] of lamps) if (path) path.style.display = lit.includes(key) ? '' : 'none'
    },
    project(camera, width, height) {
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      for (const { path, corners } of lamps.values()) {
        if (!path) continue
        let d = ''
        for (let i = 0; i < corners.length; i += 3) {
          const points = []
          for (let k = 0; k < 3; k++) {
            const v = corners[i + k]
            q.set(v.x, v.y, v.z, 1).applyMatrix4(clip)
            if (q.w <= 0 || Math.abs(q.x) > q.w * 1.1 || Math.abs(q.y) > q.w * 1.1) break
            points.push(`${(((q.x / q.w) * 0.5 + 0.5) * width).toFixed(1)} ${((0.5 - (q.y / q.w) * 0.5) * height).toFixed(1)}`)
          }
          if (points.length === 3) d += 'M' + points.join('L') + 'Z'
        }
        path.setAttribute('d', d)
      }
    },
  }
}
