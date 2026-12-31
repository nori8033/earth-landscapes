// Which hidden triangles still shade something the eye sees? Rays leave visible
// surface points towards the sun's whole yearly path; whatever they hit stays.

const LEAF = 4
export const CASTS = 1
export const VISIBLE = 2
export const OPAQUE = 4

// Median-split bounding volume hierarchy over the triangles named in `items`.
export function buildBvh(triangles, items) {
  const n = items.length
  const order = Uint32Array.from(items)
  const centre = new Float32Array(3 * (triangles.length / 9))
  for (const t of order)
    for (let a = 0; a < 3; a++) centre[t * 3 + a] = (triangles[t * 9 + a] + triangles[t * 9 + 3 + a] + triangles[t * 9 + 6 + a]) / 3
  const capacity = Math.max(1, Math.ceil((2 * n) / LEAF) * 2 + 8)
  const box = new Float32Array(capacity * 6),
    // Inner node: child index of the right subtree, 0 count. Leaf: first item.
    link = new Uint32Array(capacity * 2)
  let used = 0
  function build(from, to) {
    const node = used++
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity]
    for (let i = from; i < to; i++) {
      const t = order[i],
        b = t * 9
      for (let k = 0; k < 9; k += 3) {
        const x = triangles[b + k],
          y = triangles[b + k + 1],
          z = triangles[b + k + 2]
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
        if (z < z0) z0 = z
        if (z > z1) z1 = z
      }
      for (let a = 0; a < 3; a++) {
        const c = centre[t * 3 + a]
        if (c < low[a]) low[a] = c
        if (c > high[a]) high[a] = c
      }
    }
    box.set([x0, y0, z0, x1, y1, z1], node * 6)
    if (to - from <= LEAF) {
      link[node * 2] = from
      link[node * 2 + 1] = to - from
      return node
    }
    let axis = 0
    for (let a = 1; a < 3; a++) if (high[a] - low[a] > high[axis] - low[axis]) axis = a
    const middle = (from + to) >> 1
    // Quickselect the median centroid along the widest axis.
    let left = from,
      right = to - 1
    while (left < right) {
      const pivot = centre[order[(left + right) >> 1] * 3 + axis]
      let i = left,
        j = right
      while (i <= j) {
        while (centre[order[i] * 3 + axis] < pivot) i++
        while (centre[order[j] * 3 + axis] > pivot) j--
        if (i <= j) {
          const s = order[i]
          order[i++] = order[j]
          order[j--] = s
        }
      }
      if (middle <= j) right = j
      else if (middle >= i) left = i
      else break
    }
    build(from, middle)
    link[node * 2] = build(middle, to)
    link[node * 2 + 1] = 0
    return node
  }
  if (n) build(0, n)
  return { order, box, link }
}

// Index of a triangle crossing the ray within `reach`, or -1. Not necessarily
// the nearest: any occluder serves as a shadow or visibility test.
export function anyHit(triangles, { order, box, link }, ox, oy, oz, dx, dy, dz, reach, stack = new Int32Array(64)) {
  if (!order.length) return -1
  const ix = 1 / dx,
    iy = 1 / dy,
    iz = 1 / dz
  let top = 0
  stack[top++] = 0
  while (top) {
    const node = stack[--top],
      b = node * 6
    let a = (box[b] - ox) * ix,
      c = (box[b + 3] - ox) * ix
    let enter = a < c ? a : c,
      exit = a < c ? c : a
    a = (box[b + 1] - oy) * iy
    c = (box[b + 4] - oy) * iy
    enter = Math.max(enter, a < c ? a : c)
    exit = Math.min(exit, a < c ? c : a)
    a = (box[b + 2] - oz) * iz
    c = (box[b + 5] - oz) * iz
    enter = Math.max(enter, a < c ? a : c)
    exit = Math.min(exit, a < c ? c : a)
    if (exit < Math.max(enter, 0) || enter > reach) continue
    const count = link[node * 2 + 1]
    if (!count) {
      stack[top++] = link[node * 2]
      stack[top++] = node + 1
      continue
    }
    const first = link[node * 2]
    for (let i = first; i < first + count; i++) {
      const t = order[i],
        p = t * 9
      const ax = triangles[p],
        ay = triangles[p + 1],
        az = triangles[p + 2]
      const e1x = triangles[p + 3] - ax,
        e1y = triangles[p + 4] - ay,
        e1z = triangles[p + 5] - az
      const e2x = triangles[p + 6] - ax,
        e2y = triangles[p + 7] - ay,
        e2z = triangles[p + 8] - az
      const px = dy * e2z - dz * e2y,
        py = dz * e2x - dx * e2z,
        pz = dx * e2y - dy * e2x
      const det = e1x * px + e1y * py + e1z * pz
      if (det > -1e-12 && det < 1e-12) continue
      const inverse = 1 / det
      const sx = ox - ax,
        sy = oy - ay,
        sz = oz - az
      const u = (sx * px + sy * py + sz * pz) * inverse
      if (u < 0 || u > 1) continue
      const qx = sy * e1z - sz * e1y,
        qy = sz * e1x - sx * e1z,
        qz = sx * e1y - sy * e1x
      const v = (dx * qx + dy * qy + dz * qz) * inverse
      if (v < 0 || u + v > 1) continue
      const distance = (e2x * qx + e2y * qy + e2z * qz) * inverse
      if (distance > 0 && distance < reach) return t
    }
  }
  return -1
}

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// World directions (+X east, +Y up, -Z north) of the sun through the year.
export function sunPath(latitude, turn = 0) {
  const rad = Math.PI / 180,
    lat = latitude * rad,
    out = []
  const c = Math.cos(turn * rad),
    s = Math.sin(turn * rad)
  for (const declination of [-23.44, -17.6, -8.8, 0, 8.8, 17.6, 23.44]) {
    const d = declination * rad
    for (let h = -180; h < 180; h += 4) {
      const hour = h * rad
      const up = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(hour)
      // Shadows have faded out below this height.
      if (up < 0.02) continue
      const east = -Math.cos(d) * Math.sin(hour)
      const north = Math.cos(lat) * Math.sin(d) - Math.sin(lat) * Math.cos(d) * Math.cos(hour)
      // The standalone frame may be rotated about the vertical.
      out.push([east * c - north * s, up, -(north * c + east * s)])
    }
  }
  return out
}

// Random points on visible surfaces, more where they fill more of the sky.
export function receivers(triangles, flags, budget, reach) {
  const count = flags.length
  const weight = new Float64Array(count)
  let total = 0
  for (let t = 0; t < count; t++) {
    if (!(flags[t] & VISIBLE)) continue
    const b = t * 9
    const e1x = triangles[b + 3] - triangles[b],
      e1y = triangles[b + 4] - triangles[b + 1],
      e1z = triangles[b + 5] - triangles[b + 2]
    const e2x = triangles[b + 6] - triangles[b],
      e2y = triangles[b + 7] - triangles[b + 1],
      e2z = triangles[b + 8] - triangles[b + 2]
    const nx = e1y * e2z - e1z * e2y,
      ny = e1z * e2x - e1x * e2z,
      nz = e1x * e2y - e1y * e2x
    const cx = (triangles[b] + triangles[b + 3] + triangles[b + 6]) / 3,
      cy = (triangles[b + 1] + triangles[b + 4] + triangles[b + 7]) / 3,
      cz = (triangles[b + 2] + triangles[b + 5] + triangles[b + 8]) / 3
    const d = Math.hypot(cx, cy, cz)
    if (d > reach || d < 0.05) continue
    weight[t] = Math.abs(nx * cx + ny * cy + nz * cz) / (2 * d * d * d)
    total += weight[t]
  }
  const next = random(1234567)
  const points = []
  let carry = next()
  for (let t = 0; t < count; t++) {
    if (!weight[t]) continue
    carry += (weight[t] / total) * budget
    for (; carry >= 1; carry--) {
      let u = next(),
        v = next()
      if (u + v > 1) {
        u = 1 - u
        v = 1 - v
      }
      points.push(t, u, v)
    }
  }
  return new Float32Array(points)
}

// One slice of receivers against every sun direction.
export function cast({ triangles, flags, order, box, link, points, keep }, { from, to, directions, reach }) {
  const bvh = { order, box, link }
  const stack = new Int32Array(64)
  for (let i = from; i < to; i++) {
    const t = points[i * 3],
      u = points[i * 3 + 1],
      v = points[i * 3 + 2],
      b = t * 9
    const p = [0, 1, 2].map((a) => triangles[b + a] * (1 - u - v) + triangles[b + 3 + a] * u + triangles[b + 6 + a] * v)
    const e1 = [0, 1, 2].map((a) => triangles[b + 3 + a] - triangles[b + a]),
      e2 = [0, 1, 2].map((a) => triangles[b + 6 + a] - triangles[b + a])
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const length = Math.hypot(...n)
    if (!length) continue
    n = n.map((x) => x / length)
    const d = Math.hypot(...p)
    // The side of the surface the eye looks at.
    if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0) n = n.map((x) => -x)
    // The receiver must be seen itself, so discard points behind something.
    const gap = 0.002 + d * 2e-5
    const o = p.map((x, a) => x + n[a] * gap),
      back = p.map((x, a) => x - n[a] * gap)
    if (anyHit(triangles, bvh, 0, 0, 0, o[0] / d, o[1] / d, o[2] / d, d * 0.999 - 0.01, stack) >= 0) continue
    for (const s of directions) {
      // The shadow map also darkens faces turned away from the sun, so look for
      // the far side of the wall behind them.
      const from = n[0] * s[0] + n[1] * s[1] + n[2] * s[2] > 0 ? o : back
      const hit = anyHit(triangles, bvh, from[0], from[1], from[2], s[0], s[1], s[2], reach, stack)
      if (hit >= 0 && flags[hit] & CASTS) keep[hit] = 1
    }
  }
}
