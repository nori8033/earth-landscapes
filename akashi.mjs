import { grounds } from './grounds.mjs'
import { fetchData } from './assets.mjs'
import * as T from 'three/webgpu'

// GSI terrain in east/south metres. The axes are denser around Hitomaruyama.
export async function akashiRegion(path, eye, { scene, surface, city, plant, signal, random }) {
  const read = async (name) => {
    const data = await fetchData(path + '/' + name)
    return name.endsWith('.bin') ? new Int16Array(data) : JSON.parse(new TextDecoder().decode(data))
  }
  const [dem, { axis, buildings, roads }] = await Promise.all([read('dem.bin'), read('streets.json')])
  const n = axis.length
  const [ex, ey, ez] = eye
  const coord = (x) => {
    let a = 0,
      b = n - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (axis[m] < x) a = m
      else b = m
    }
    return a + Math.max(0, Math.min(0.99999, (x - axis[a]) / (axis[b] - axis[a])))
  }
  function alt(x, z) {
    const u = coord(x),
      v = coord(z),
      j = Math.floor(u) + Math.floor(v) * n
    const row = (i) => dem[i] + (dem[i + 1] - dem[i]) * (u % 1)
    return 0.1 * (row(j) + (row(j + n) - row(j)) * (v % 1))
  }
  const land = new T.PlaneGeometry(1, 1, n - 1, n - 1)
  const pos = land.attributes.position
  for (let i = 0; i < pos.count; i++)
    pos.setXYZ(i, axis[i % n] - ex, (dem[i] ? dem[i] * 0.1 : -2) - ey, axis[Math.floor(i / n)] - ez)
  land.computeVertexNormals()
  scene.add(new T.Mesh(land, surface('hills')))
  const sea = new T.Mesh(new T.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), surface('water'))
  sea.position.y = -ey
  scene.add(sea)
  // Clip the footprint along a ridge parallel to its longest side.
  // Split each triangle, preserving the notches of L-shaped houses.
  const tiles = new Map()
  function pitch(points, faces, level, x, z) {
    const sides = points.map((p, i) => p.clone().sub(points[(i + 1) % points.length]))
    const axis = sides.reduce((a, b) => (a.lengthSq() > b.lengthSq() ? a : b)).normalize()
    const cross = new T.Vector2(-axis.y, axis.x)
    const distances = points.map((p) => p.dot(cross))
    const lo = Math.min(...distances),
      hi = Math.max(...distances)
    const mid = (lo + hi) / 2,
      half = (hi - lo) / 2
    if (half < 8 || half > 61) return
    const seed = Math.abs(Math.sin(x * 137.7 - z * 14.2) * 502.12) % 1
    // Slate tiles, pale standing-seam roofs and occasional red clay.
    const colors = [
      '657381',
      '667582',
      '839398',
      '687882',
      '93a7ac',
      '54646c',
      'bfcaca',
      '94aaaa',
      'a1afb6',
      'e1e2d6',
      'c8d3d2',
      'c0d2d6',
      'e6e4d9',
      'd8dfdc',
      'a09e94',
      '687a88',
      '587381',
      '7298a7',
    ]
    const color = seed < 0.014 ? 'a66751' : colors[Math.floor(seed * colors.length)]
    if (!tiles.has(color)) tiles.set(color, [])
    const out = tiles.get(color)
    const signed = (p) => p.dot(cross) - mid
    const vertex = (p, foot = false) => [
      p.x / 8 - ex,
      level / 8 - ey + 0.04 + (foot ? 0 : ((half - Math.abs(signed(p))) * (0.34 + seed * 0.18)) / 8),
      -p.y / 8 - ez,
    ]
    function clip(p, q) {
      return p.clone().lerp(q, signed(p) / (signed(p) - signed(q)))
    }
    for (const indices of faces)
      for (const sign of [-1, 1]) {
        const poly = []
        for (let i = 0; i < 3; i++) {
          const p = points[indices[i]],
            q = points[indices[(i + 1) % 3]]
          if (sign * signed(p) >= 0) poly.push(p)
          if (signed(p) * signed(q) < 0) poly.push(clip(p, q))
        }
        for (let i = 2; i < poly.length; i++)
          out.push(...vertex(poly[0]), ...vertex(poly[i - 1]), ...vertex(poly[i]))
      }
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        q = points[(i + 1) % points.length]
      const edge = signed(p) * signed(q) < 0 ? [p, clip(p, q), q] : [p, q]
      for (let j = 1; j < edge.length; j++) {
        const a = edge[j - 1],
          b = edge[j]
        out.push(
          ...vertex(a, true),
          ...vertex(b, true),
          ...vertex(b),
          ...vertex(a, true),
          ...vertex(b),
          ...vertex(a),
        )
      }
    }
  }
  const triangles = [],
    runs = [],
    map = new Uint8Array(2048 * 2048)
  for (const [height, kind, p] of buildings) {
    const pts = []
    let x = 0,
      z = 0
    for (let j = 0; j < p.length; j += 2) {
      x += p[j]
      z += p[j + 1]
      pts.push(new T.Vector2(Math.round(p[j] * 8), Math.round(-p[j + 1] * 8)))
    }
    x /= pts.length
    z /= pts.length
    // B000020 includes the Maiko tower (OSM way 400448367).
    if (Math.hypot(x - 2362, z - 2815) < 22 && height > 290) continue
    const top = Math.round(8 * (alt(x, z) + height)),
      base = Math.round(8 * (alt(x, z) - 1.2))
    if (T.ShapeUtils.isClockWise(pts)) pts.reverse()
    const roofs = T.ShapeUtils.triangulateShape(pts, [])
    if (kind === 2 && height < 10 && Math.hypot(x, z) < 1070) pitch(pts, roofs, top, x, z)
    const start = triangles.length
    for (let j = 0; j < pts.length; j++) {
      const a = pts[j],
        b = pts[(j + 1) % pts.length]
      triangles.push(
        a.x,
        a.y,
        base,
        b.x,
        b.y,
        base,
        b.x,
        b.y,
        top,
        base,
        top,
        a.x,
        a.y,
        base,
        b.x,
        b.y,
        top,
        a.x,
        a.y,
        top,
        base,
        top,
      )
      const index = Math.floor(1024 + a.x / 32) + 2048 * Math.floor(1024 - a.y / 32)
      map[index] = Math.max(map[index], Math.round((top / 8 + 53) / 1.2))
    }
    for (const face of roofs) {
      for (const j of face) triangles.push(pts[j].x, pts[j].y, top)
      triangles.push(base, top)
    }
    runs.push([(triangles.length - start) / 11, kind])
    if (height > 60) signal(new T.Vector3(x - ex, top / 8 - ey, -ez + z), 'low', random())
  }
  city(new Int32Array(triangles), map, runs)
  const road = [],
    rail = []
  for (const [w, p] of roads) {
    for (let j = 2; j < p.length; j += 2) {
      const x = p[j - 2],
        z = p[j - 1],
        dx = p[j] - x,
        dz = p[j + 1] - z,
        l = Math.hypot(dx, dz)
      if (l < 0.1) continue
      const steps = Math.ceil(l / 8)
      function point(i, side) {
        const u = x + (i * dx) / steps,
          v = z + (i * dz) / steps,
          d = (side * (w || 3.5)) / 2 / l
        return [u - ex - dz * d, alt(u, v) - ey + (w ? 0.11 : 1.1), v - ez + dx * d]
      }
      for (let i = 0; i < steps; i++) {
        const a = point(i, -1),
          b = point(i, 1),
          c = point(i + 1, 1),
          d = point(i + 1, -1)
        ;(w ? road : rail).push(...a, ...b, ...c, ...a, ...c, ...d)
      }
    }
  }
  for (const [arr, key] of [
    [road, '686766'],
    [rail, '897969'],
    ...Array.from(tiles, ([key, arr]) => [arr, key]),
  ]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(arr, 3))
    g.computeVertexNormals()
    scene.add(new T.Mesh(g, surface(key)))
  }
  // JR and Sanyo Electric Railway run side by side on the elevated section.
  grounds({
    scene,
    surface,
    angle: 0,
    depth: 0,
    random,
    model: ({ box }) => {
      for (const [w, p] of roads) {
        if (w) continue
        let offset = 0
        for (let j = 2; j < p.length; j += 2) {
          const x = p[j - 2],
            z = p[j - 1],
            dx = p[j] - x,
            dz = p[j + 1] - z,
            l = Math.hypot(dx, dz)
          if (l < 0.1 || Math.abs(x) > 710 || z < 0 || z > 390) continue
          const a = Math.atan2(dx, dz),
            y = 12 - ey + 1.7
          function beam(k, t, h, d, width, height, length) {
            box(
              k,
              x - ex + (dx * t + dz * d) / l,
              y + h,
              z - ez + (dz * t - dx * d) / l,
              width,
              height,
              length,
              a,
            )
          }
          beam('84827c', l / 2, -0.94, 0, 4.15, 1.64, l + 0.1)
          beam('534840', l / 2, -0.03, 0, 3.56, 0.23, l)
          for (const side of [-1, 1]) {
            beam('969897', l / 2, 0.15, 0.62 * side, 0.12, 0.15, l)
            beam('aba7a1', l / 2, 0.18, 1.99 * side, 0.14, 0.68, l)
          }
          beam('504f4b', l / 2, 5.15, 0, 0.041, 0.054, l)
          for (let t = offset; t < l; t += 29) {
            beam('908f89', t, -5.3, 0, 1.55, 8.4, 1.38)
            beam('666567', t, 3.14, 1.83, 0.14, 6.43, 0.14)
            beam('74716b', t, 6, 0.76, 0.14, 0.2, 2.45)
          }
          offset = (((offset - l) % 29) + 29) % 29
        }
      }
    },
  })
  const trees = []
  for (let j = 0; j < 210; j++) {
    const a = random() * Math.PI * 2,
      r = 29 + random() * 96,
      x = r * Math.sin(a),
      z = r * Math.cos(a)
    if ((z > 0 && Math.abs(x) < 38) || z > 29) continue
    trees.push([x - ex, z - ez, 6 + random() * 8, r < 54, random() < 0.22, false])
  }
  for (let i = 0; i < 120; i++) {
    const x = random() * 770 - 400,
      z = 510 + Math.sin(x * 0.02) * 12 + random() * 25
    trees.push([x - ex, z - ez, 6 + random() * 6, false, false, false])
  }
  plant(scene, trees, (x, z) => alt(x + ex, z + ez) - ey)
}
