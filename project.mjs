import fs from 'node:fs'
import { decodeModel } from './glb.mjs'
import { Vector3 as Vec } from 'three'
const read = (f) => JSON.parse(fs.readFileSync(f))
const registry = new Map(read('asset/catalog.json').map((e) => [e.id, e]))
const dir = registry.get(process.argv[2] || 'L000001').path + '/'
const palette = {
  red: 'f54e27',
  ivory: 'fff4e4',
  white: 'f1f6ff',
  cold: 'ccd7e5',
  steel: '8194aa',
  slate: '424e67',
  black: '181d22',
  glass: '35506a',
  azure: '38557e',
  shine: '84a0b4',
  ochre: 'aa8062',
  sand: 'cebfaa',
  stone: 'aa9e87',
  tile: '234243',
  patina: '47716c',
  bronze: '755734',
  gold: 'fcb632',
  pale: 'e3d7b7',
  warm: 'ffd58e',
}
for (const {
  asset,
  view: id,
  origin: [X, Y, Z],
} of read(dir + 'layout.json')) {
  const item = registry.get(asset),
    file = fs.readFileSync(item.path + '/model.glb'),
    model = decodeModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const deg = 180 / Math.PI,
    axis = Math.atan2(X, -Z) * deg
  const eye = new Vec(-X, -Y, -Z),
    dist = eye.length(),
    sun = new Vec(-0.65, 0.66, -0.42).normalize()
  const paths = [],
    signals = [],
    styles = new Map()
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity
  function project({ x, y, z }) {
    x += X
    y += Y
    z += Z
    const a = 1000 * (((Math.atan2(x, -z) * deg - axis + 540) % 360) - 180),
      h = -1000 * Math.atan2(y, Math.hypot(x, z)) * deg
    l = Math.min(l, a)
    r = Math.max(r, a)
    t = Math.min(t, h)
    b = Math.max(b, h)
    return [+a.toFixed(2), +h.toFixed(2)]
  }
  function surface(k, pts, n, hollow) {
    const m = pts.reduce((p, q) => p.add(q), new Vec()).divideScalar(pts.length)
    const v = eye.clone().sub(m),
      depth = v.length()
    v.normalize()
    if (n.dot(v) < 0) {
      if (hollow) return // the near side of a tube or solid hides this one
      n.negate()
    }
    const depthFactor = Math.min(1, Math.max(0, 0.5 + (m.x * X + m.z * Z) / dist / (id === 2 ? 34 : 48)))
    const shine = Math.max(0, n.dot(sun)) * 0.51 + 0.57 + 0.13 * n.y - 0.26 * depthFactor
    const f = Math.round(shine * 24),
      band = Math.round((0.82 + 0.18 * Math.sin(m.y * 0.108)) * 10)
    const tag = k + f + 'h' + band
    if (!styles.has(tag)) {
      const color = palette[k].match(/../g).map((x) => parseInt(x, 16))
      const day = color.map((c, i) =>
        Math.min(255, Math.round((c * f) / 24 + [5, 10, 19][i] * (1.27 - f / 24))),
      )
      const nightBase = id === 1 ? [255, 119, 42] : id === 2 ? [91, 177, 255] : [55, 65, 82]
      const night = (k === 'warm' ? [255, 236, 172] : k === 'glass' ? [28, 44, 67] : nightBase).map((x) =>
        Math.min(255, Math.round((((x * f) / 22) * band) / 10)),
      )
      styles.set(tag, [
        '.' + tag + '{color:rgb(' + day + ')}',
        '.night .' + tag + '{color:rgb(' + night + ')}',
      ])
    }
    paths.push([
      depth,
      '<path class="' + tag + '" d="M' + pts.map((p) => project(p).join(',')).join(' ') + 'Z"/>',
    ])
  }
  // Join the two triangles of a flat rectangle again, so that both halves are
  // painted at the same depth.
  const same = (p, q) => p.distanceToSquared(q) < 1e-10
  const facing = ([a, b, c]) => b.clone().sub(a).cross(c.clone().sub(a)).normalize()
  function join(first, second) {
    if (!first || first.length !== 3 || facing(first).dot(facing(second)) < 0.9999) return null
    const apart = second.filter((q) => !first.some((p) => same(p, q)))
    const alone = first.findIndex((p) => !second.some((q) => same(p, q)))
    if (apart.length !== 1 || alone < 0) return null
    const [a, b, c] = [0, 1, 2].map((i) => first[(alone + i) % 3])
    return [a, b, apart[0], c]
  }
  // Sorts triangles into the pieces which hang together by their corners, and
  // tells which pieces face every way at once: tubes and closed solids.
  function enclosed(triangles) {
    const parent = triangles.map((_, i) => i),
      corners = new Map()
    const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])))
    triangles.forEach((triangle, i) => {
      for (const p of triangle) {
        const key = p.toArray().join()
        if (corners.has(key)) parent[root(i)] = root(corners.get(key))
        else corners.set(key, i)
      }
    })
    const sums = new Map()
    triangles.forEach(([a, b, c], i) => {
      const normal = b.clone().sub(a).cross(c.clone().sub(a))
      const sum = sums.get(root(i)) ?? { normal: new Vec(), area: 0 }
      sum.normal.add(normal)
      sum.area += normal.length()
      sums.set(root(i), sum)
    })
    return triangles.map((_, i) => sums.get(root(i)).normal.length() < 0.001 * sums.get(root(i)).area)
  }
  for (const { name, position } of model.meshes) {
    const triangles = []
    for (let i = 0; i < position.length; i += 9)
      triangles.push([0, 3, 6].map((o) => new Vec().fromArray(position, i + o)))
    const hollow = enclosed(triangles)
    const paint = (points, i) => points && surface(name, points, facing(points), hollow[i])
    let held = null
    triangles.forEach((next, i) => {
      const quad = join(held, next)
      if (quad) paint(quad, i)
      else paint(held, i - 1)
      held = quad ? null : next
    })
    paint(held, triangles.length - 1)
  }
  for (const [p, type, phase] of model.beacons) {
    const [x, y] = project(new Vec(...p))
    signals.push({ x, y, type, phase })
  }
  const box = [Math.floor(l) - 10, Math.floor(t) - 10, Math.ceil(r - l) + 22, Math.ceil(b - t) + 22]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    box.join(' ') +
    '" width="' +
    Math.round((1200 * box[2]) / box[3]) +
    '" height="1200" stroke-linejoin="round" stroke-width="' +
    (id === 6 ? 2 : 0.45) +
    '"><title>' +
    item.name +
    '</title><style>path{fill:currentColor;stroke:currentColor}' +
    [...styles.values()].flat().join('') +
    '</style>' +
    paths
      .sort((a, b) => b[0] - a[0])
      .map((p) => p[1])
      .join('') +
    '</svg>'
  fs.writeFileSync(dir + asset + '.svg', svg)
  fs.writeFileSync(
    dir + asset + '.json',
    JSON.stringify(
      { asset, label: item.name, azimuth: (axis + 360) % 360, unitsPerDegree: 1000, viewBox: box, signals },
      null,
      2,
    ),
  )
}
