// Fixed eye at the world origin. Only solid, permanent facades write depth.
// Each cell stores an upper bound on depth over its *entire* area. Never
// use isolated depth samples: at high zoom even a narrow gap can be visible.
export function landscapeDepth(size = 1024) {
  const faces = Array.from({ length: 4 }, () => new Float32Array(size * size).fill(Infinity))
  const half = size / 2
  function triangle(write, ax, ay, az, bx, by, bz, cx, cy, cz) {
    // Project onto a horizontal cube face. Queries outside it stay visible.
    const swap = Math.abs(ax) > Math.abs(az)
    const sign = (swap ? ax : az) < 0 ? -1 : 1
    const a = sign * (swap ? ax : az),
      b = sign * (swap ? bx : bz),
      c = sign * (swap ? cx : cz)
    const near = Math.min(a, b, c)
    if (near < 1) return false
    const x = half + (half * (swap ? az : ax)) / a,
      y = half + (half * ay) / a
    const u = half + (half * (swap ? bz : bx)) / b,
      v = half + (half * by) / b
    const s = half + (half * (swap ? cz : cx)) / c,
      t = half + (half * cy) / c
    const x0 = Math.floor(Math.min(x, u, s)),
      x1 = Math.floor(Math.max(x, u, s))
    const y0 = Math.floor(Math.min(y, v, t)),
      y1 = Math.floor(Math.max(y, v, t))
    const grid = faces[(swap ? 2 : 0) + (sign < 0 ? 1 : 0)]
    if (!write) {
      if (x0 < 0 || y0 < 0 || x1 >= size || y1 >= size) return false
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          if (grid[j * size + i] >= near) return false
        }
      }
      return true
    }
    if (x1 - x0 < 1 || y1 - y0 < 1) return false
    const far = Math.max(a, b, c) * 1.0001 + 0.05
    const k = (u - x) * (t - y) > (v - y) * (s - x) ? 1 : -1
    const dx = (y - v) * k,
      dy = (u - x) * k,
      ex = (v - t) * k,
      ey = (s - u) * k,
      fx = (t - y) * k,
      fy = (x - s) * k
    // Minimum signed distance at all four corners plus a rasterization margin.
    const gap = (m, n) => 0.51 * (Math.abs(m) + Math.abs(n))
    const p = gap(dx, dy),
      q = gap(ex, ey),
      r = gap(fx, fy)
    for (let j = Math.max(0, y0); j <= Math.min(size - 1, y1); j++) {
      for (let i = Math.max(0, x0); i <= Math.min(size - 1, x1); i++) {
        const l = i + 0.5,
          h = j + 0.5
        if (
          (l - x) * dx + (h - y) * dy > p &&
          (l - u) * ex + (h - v) * ey > q &&
          (l - s) * fx + (h - t) * fy > r
        ) {
          const offset = j * size + i
          if (grid[offset] > far) grid[offset] = far
        }
      }
    }
    return false
  }
  return triangle
}

// Only the landscape camera stays at the origin. The sun and the catalogue
// orbit camera must still see the complete models.
export function trimLandscape(scene, shadowCameras, T) {
  const depth = landscapeDepth()
  scene.updateMatrixWorld(true)
  const meshes = []
  scene.traverse((m) => {
    if (!m.isMesh) return
    if (m.geometry.attributes.building || m.parent.userData.modelId || m.userData.modelId) meshes.push(m)
  })
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (const write of [true, false])
    for (const mesh of meshes) {
      const g = mesh.geometry,
        pos = g.attributes.position
      if (g.index || mesh.material.alphaTest || mesh.material.transparent) continue
      const ids = write ? null : new Uint32Array(pos.count)
      let count = 0
      for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
        b.fromBufferAttribute(pos, i + 1).applyMatrix4(mesh.matrixWorld)
        c.fromBufferAttribute(pos, i + 2).applyMatrix4(mesh.matrixWorld)
        if (!depth(write, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z) && !write) {
          ids[count++] = i
          ids[count++] = i + 1
          ids[count++] = i + 2
        }
      }
      if (write) continue
      const bulky = g.userData.bulky
      const slender = bulky && bulky.length < pos.count * 0.8
      if (count > pos.count * 0.95 && !slender) continue
      if (mesh.castShadow) {
        const cast = (layer, geometry) => {
          const caster = mesh.clone(false)
          caster.geometry = geometry
          caster.layers.set(layer)
          for (const camera of [shadowCameras].flat()) if (layer === 1) camera.layers.enable(1)
          mesh.parent.add(caster)
        }
        // Railings and mullions are below the resolution of the wide map.
        if (slender) {
          cast(2, g)
          if (bulky.length) {
            const simple = new T.BufferGeometry()
            simple.setAttribute('position', pos)
            simple.setAttribute('normal', g.attributes.normal)
            simple.setIndex(new T.BufferAttribute(bulky, 1))
            cast(3, simple)
          }
        } else cast(1, g)
        mesh.castShadow = false
      }
      if (count > pos.count * 0.95) continue
      if (!count) {
        // A later camera turn can reactivate sectors, even if completely hidden.
        delete mesh.userData.sector
        mesh.visible = false
        continue
      }
      const subset = new T.BufferGeometry()
      for (const [key, attr] of Object.entries(g.attributes)) subset.setAttribute(key, attr)
      subset.setIndex(new T.BufferAttribute(ids.slice(0, count), 1))
      mesh.geometry = subset
    }
}

// Split large continuous meshes into spatial batches without duplicating
// vertex buffers. Bounds include every vertex, including across tile edges.
export function tiledMesh(parent, geometry, material, size, shadows, T) {
  const position = geometry.attributes.position
  const index = geometry.index?.array
  const tiles = new Map()
  const n = index?.length ?? position.count
  const point = new T.Vector3()
  for (let i = 0; i < n; i += 3) {
    const a = index ? index[i] : i
    const key = Math.floor(position.getX(a) / size) * 65536 + Math.floor(position.getZ(a) / size)
    let tile = tiles.get(key)
    if (!tile) {
      tile = { box: new T.Box3(), indices: [] }
      tiles.set(key, tile)
    }
    for (let j = i; j < i + 3; j++) {
      const id = index ? index[j] : j
      tile.indices.push(id)
      tile.box.expandByPoint(point.fromBufferAttribute(position, id))
    }
  }
  for (const { box, indices } of tiles.values()) {
    const g = new T.BufferGeometry()
    for (const [key, attr] of Object.entries(geometry.attributes)) g.setAttribute(key, attr)
    g.setIndex(indices)
    g.boundingBox = box
    g.boundingSphere = box.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = shadows
    parent.add(mesh)
  }
}
