// Which triangles can the fixed eye ever see? The whole sphere is rasterized as
// six cube faces at the pixel density of the deepest supported zoom, in two
// passes: nearest depth of the opaque surfaces, then every triangle which
// reaches that depth anywhere is kept. Cut-outs never hide what is behind them.

export const OPAQUE = 1
const TILE = 1024
const TOLERANCE = 1 - 2e-6
const NEAR = 0.05

// Camera frames of the six faces: right, up, forward.
export const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, -1]],
  [[-1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0, 0, 1], [0, 1, 0], [1, 0, 0]],
  [[0, 0, -1], [0, 1, 0], [-1, 0, 0]],
  [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
]

// Screen triangles of one job: x, y in pixels of the quadrant and w = 1 / depth.
function project(triangles, count, face, quadrant, size) {
  const [r, u, f] = FACES[face]
  const half = size / 2
  const ox = (quadrant & 1) * half,
    oy = (quadrant >> 1) * half
  let data = new Float64Array(9 << 12),
    ids = new Uint32Array(1 << 12),
    n = 0
  const poly = [],
    clipped = []
  for (let t = 0; t < count; t++) {
    const b = t * 9
    let front = 0,
      left = 0,
      right = 0,
      low = 0,
      high = 0
    poly.length = 0
    for (let k = 0; k < 3; k++) {
      const x = triangles[b + k * 3],
        y = triangles[b + k * 3 + 1],
        z = triangles[b + k * 3 + 2]
      const cx = x * r[0] + y * r[1] + z * r[2],
        cy = x * u[0] + y * u[1] + z * u[2],
        cz = x * f[0] + y * f[1] + z * f[2]
      poly.push(cx, cy, cz)
      if (cz > NEAR) front++
      if (cx < -cz) left++
      if (cx > cz) right++
      if (cy < -cz) low++
      if (cy > cz) high++
    }
    if (!front || left === 3 || right === 3 || low === 3 || high === 3) continue
    let points = poly
    if (front < 3) {
      clipped.length = 0
      for (let k = 0; k < 3; k++) {
        const a = k * 3,
          c = ((k + 1) % 3) * 3
        const az = poly[a + 2],
          cz = poly[c + 2]
        if (az > NEAR) clipped.push(poly[a], poly[a + 1], az)
        if (az > NEAR !== cz > NEAR) {
          const s = (NEAR - az) / (cz - az)
          clipped.push(poly[a] + (poly[c] - poly[a]) * s, poly[a + 1] + (poly[c + 1] - poly[a + 1]) * s, NEAR)
        }
      }
      points = clipped
    }
    const m = points.length / 3
    for (let k = 1; k + 1 < m; k++) {
      if (n === ids.length) {
        const grown = new Float64Array(data.length * 2)
        grown.set(data)
        data = grown
        const more = new Uint32Array(ids.length * 2)
        more.set(ids)
        ids = more
      }
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity
      const out = n * 9
      for (let v = 0; v < 3; v++) {
        const p = (v === 0 ? 0 : k + v - 1) * 3
        const w = 1 / points[p + 2]
        const x = (points[p] * w + 1) * half - ox,
          y = (points[p + 1] * w + 1) * half - oy
        data[out + v * 3] = x
        data[out + v * 3 + 1] = y
        data[out + v * 3 + 2] = w
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
      // Keep a half-pixel margin, so a sliver on the seam is tested on both sides.
      if (x1 < -1 || y1 < -1 || x0 > half + 1 || y0 > half + 1) continue
      ids[n++] = t
    }
  }
  return { data, ids, n }
}

// Sample points of a small or thin triangle, as barycentric weights.
const SAMPLES = [
  [1 / 3, 1 / 3, 1 / 3],
  [0.9, 0.05, 0.05],
  [0.05, 0.9, 0.05],
  [0.05, 0.05, 0.9],
  [0.475, 0.475, 0.05],
  [0.05, 0.475, 0.475],
  [0.475, 0.05, 0.475],
]

const BLOCK = 8
const BLOCKS = TILE / BLOCK
const BUCKETS = 4096

// Screen triangles ordered from near to far, so that most of what is hidden can
// be rejected a block of pixels at a time.
function nearestFirst(data, n) {
  const bucket = new Uint16Array(n),
    start = new Uint32Array(BUCKETS + 1)
  for (let i = 0; i < n; i++) {
    const o = i * 9
    const w = Math.max(data[o + 2], data[o + 5], data[o + 8])
    // Logarithmic in depth, from 5 cm to beyond the far hills.
    const b = Math.max(0, Math.min(BUCKETS - 1, Math.floor((Math.log(20 / w) / Math.log(20 * 40000)) * BUCKETS)))
    bucket[i] = b
    start[b + 1]++
  }
  for (let b = 1; b <= BUCKETS; b++) start[b] += start[b - 1]
  const order = new Uint32Array(n)
  for (let i = 0; i < n; i++) order[start[bucket[i]]++] = i
  return order
}

export function rasterize({ triangles, flags, visible }, { face, quadrant, size }) {
  const count = flags.length
  const half = size / 2
  const { data, ids, n } = project(triangles, count, face, quadrant, size)
  const across = Math.ceil(half / TILE)
  const bins = Array.from({ length: across * across }, () => [])
  for (const i of nearestFirst(data, n)) {
    const o = i * 9
    const x0 = Math.min(data[o], data[o + 3], data[o + 6]) - 1,
      x1 = Math.max(data[o], data[o + 3], data[o + 6]) + 1,
      y0 = Math.min(data[o + 1], data[o + 4], data[o + 7]) - 1,
      y1 = Math.max(data[o + 1], data[o + 4], data[o + 7]) + 1
    const a = Math.max(0, Math.floor(x0 / TILE)),
      b = Math.min(across - 1, Math.floor(x1 / TILE)),
      c = Math.max(0, Math.floor(y0 / TILE)),
      d = Math.min(across - 1, Math.floor(y1 / TILE))
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) bins[y * across + x].push(i)
  }
  // w = 1 / depth, so larger is nearer and 0 is empty. `floor` holds a lower
  // bound of the depth buffer over each block.
  const depth = new Float32Array(TILE * TILE)
  const floor = new Float32Array(BLOCKS * BLOCKS)
  // A block wholly covered by one near surface keeps only its plane until some
  // other triangle needs the pixels: depth = a + b x + c y from the corner.
  const planes = new Float64Array(BLOCKS * BLOCKS * 3)
  const plane = new Int32Array(BLOCKS * BLOCKS) // owner + 1, or 0
  const used = new Uint8Array(BLOCKS * BLOCKS)
  const materialize = (block) => {
    const u = (block % BLOCKS) * BLOCK,
      v = Math.floor(block / BLOCKS) * BLOCK
    const [a, b, c] = [planes[block * 3], planes[block * 3 + 1], planes[block * 3 + 2]]
    for (let y = 0; y < BLOCK; y++)
      for (let x = 0; x < BLOCK; x++) depth[(v + y) * TILE + u + x] = a + b * x + c * y
    plane[block] = 0
  }
  for (let tile = 0; tile < bins.length; tile++) {
    const list = bins[tile]
    if (!list.length) continue
    const ox = (tile % across) * TILE,
      oy = Math.floor(tile / across) * TILE
    const width = Math.min(TILE, half - ox),
      height = Math.min(TILE, half - oy)
    depth.fill(0)
    floor.fill(0)
    plane.fill(0)
    used.fill(0)
    for (let pass = 0; pass < 2; pass++) {
      if (pass === 1)
        for (let j = 0; j < height; j += BLOCK)
          for (let i = 0; i < width; i += BLOCK) {
            // Lazy blocks already hold their bound.
            if (plane[(j / BLOCK) * BLOCKS + i / BLOCK]) continue
            let least = Infinity
            for (let y = j; y < Math.min(height, j + BLOCK); y++)
              for (let x = i; x < Math.min(width, i + BLOCK); x++) least = Math.min(least, depth[y * TILE + x])
            floor[(j / BLOCK) * BLOCKS + i / BLOCK] = least
          }
      for (const i of list) {
        const id = ids[i]
        if (pass === 0 ? !(flags[id] & OPAQUE) : visible[id]) continue
        const o = i * 9
        const ax = data[o] - ox,
          ay = data[o + 1] - oy,
          aw = data[o + 2],
          bx = data[o + 3] - ox,
          by = data[o + 4] - oy,
          bw = data[o + 5],
          cx = data[o + 6] - ox,
          cy = data[o + 7] - oy,
          cw = data[o + 8]
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
          x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)),
          y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
          y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
        if (area !== 0 && x0 <= x1 && y0 <= y1) {
          const s = area > 0 ? 1 : -1
          // Edge functions and their horizontal and vertical steps.
          const d0 = -(cy - by) * s,
            d1 = -(ay - cy) * s,
            d2 = -(by - ay) * s
          const e0 = (cx - bx) * s,
            e1 = (ax - cx) * s,
            e2 = (bx - ax) * s
          const inverse = 1 / (area * s)
          const dwx = (d0 * aw + d1 * bw + d2 * cw) * inverse,
            dwy = (e0 * aw + e1 * bw + e2 * cw) * inverse
          const nearest = Math.max(aw, bw, cw) * (pass === 0 ? 1 : 1 / TOLERANCE)
          // Edge and depth values at the first pixel centre.
          const g0 = e0 * (y0 + 0.5 - by) + d0 * (x0 + 0.5 - bx),
            g1 = e1 * (y0 + 0.5 - cy) + d1 * (x0 + 0.5 - cx),
            g2 = e2 * (y0 + 0.5 - ay) + d2 * (x0 + 0.5 - ax)
          const g = (g0 * aw + g1 * bw + g2 * cw) * inverse
          blocks: for (let v = y0 & -BLOCK; v <= y1; v += BLOCK) {
            // Only the columns the triangle crosses within this row of blocks,
            // which matters for long slanted slivers.
            let from = x0,
              to = x1
            if (x1 - x0 > 4 * BLOCK) {
              let low = Infinity,
                high = -Infinity
              const lower = v,
                upper = v + BLOCK
              for (let k = 0; k < 3; k++) {
                const px = k === 0 ? ax : k === 1 ? bx : cx,
                  py = k === 0 ? ay : k === 1 ? by : cy,
                  qx = k === 0 ? bx : k === 1 ? cx : ax,
                  qy = k === 0 ? by : k === 1 ? cy : ay
                if (Math.max(py, qy) < lower || Math.min(py, qy) > upper) continue
                const rise = qy - py
                const s0 = rise ? Math.max(0, Math.min(1, (lower - py) / rise)) : 0,
                  s1 = rise ? Math.max(0, Math.min(1, (upper - py) / rise)) : 1
                const m = px + (qx - px) * s0,
                  n = px + (qx - px) * s1
                low = Math.min(low, m, n)
                high = Math.max(high, m, n)
              }
              from = Math.max(x0, Math.floor(low - 1))
              to = Math.min(x1, Math.ceil(high + 1))
            }
            for (let u = from & -BLOCK; u <= to; u += BLOCK) {
              const block = (v / BLOCK) * BLOCKS + u / BLOCK
              if (pass === 0 ? nearest <= floor[block] : nearest < floor[block]) continue
              const left = Math.max(u, x0),
                right = Math.min(u + BLOCK - 1, x1),
                top = Math.max(v, y0),
                bottom = Math.min(v + BLOCK - 1, y1)
              const wide = right - left,
                tall = bottom - top
              const f0 = g0 + d0 * (left - x0) + e0 * (top - y0),
                f1 = g1 + d1 * (left - x0) + e1 * (top - y0),
                f2 = g2 + d2 * (left - x0) + e2 * (top - y0)
              // An edge wholly outside, or all three wholly inside, this part.
              const h0 = d0 * wide,
                h1 = d1 * wide,
                h2 = d2 * wide,
                k0 = e0 * tall,
                k1 = e1 * tall,
                k2 = e2 * tall
              if (f0 + Math.max(0, h0) + Math.max(0, k0) < 0) continue
              if (f1 + Math.max(0, h1) + Math.max(0, k1) < 0) continue
              if (f2 + Math.max(0, h2) + Math.max(0, k2) < 0) continue
              const inside =
                f0 + Math.min(0, h0) + Math.min(0, k0) >= 0 &&
                f1 + Math.min(0, h1) + Math.min(0, k1) >= 0 &&
                f2 + Math.min(0, h2) + Math.min(0, k2) >= 0
              const w = g + dwx * (left - x0) + dwy * (top - y0)
              const whole = wide === BLOCK - 1 && tall === BLOCK - 1
              const least = w + Math.min(0, dwx * wide) + Math.min(0, dwy * tall)
              if (pass === 0) {
                // Cover an empty block, or all of an earlier plane, at once.
                if (inside && whole) {
                  const at = block * 3
                  const above =
                    !plane[block] ||
                    least >= planes[at] + Math.max(0, planes[at + 1] * 7) + Math.max(0, planes[at + 2] * 7)
                  if (above && (plane[block] || !used[block])) {
                    planes[at] = w
                    planes[at + 1] = dwx
                    planes[at + 2] = dwy
                    plane[block] = id + 1
                    used[block] = 1
                    if (least > floor[block]) floor[block] = least
                    continue
                  }
                }
                if (plane[block]) materialize(block)
                used[block] = 1
              } else if (plane[block]) {
                // Its own plane is in front wherever it is.
                if (plane[block] === id + 1) {
                  visible[id] = 1
                  break blocks
                }
                materialize(block)
              }
              for (let y = 0; y <= tall; y++) {
                let p0 = f0 + e0 * y,
                  p1 = f1 + e1 * y,
                  p2 = f2 + e2 * y,
                  z = w + dwy * y
                let offset = (top + y) * TILE + left
                for (let x = 0; x <= wide; x++, offset++, p0 += d0, p1 += d1, p2 += d2, z += dwx) {
                  if (!inside && (p0 < 0 || p1 < 0 || p2 < 0)) continue
                  if (pass === 0) {
                    if (z > depth[offset]) depth[offset] = z
                  } else if (z >= depth[offset] * TOLERANCE) {
                    visible[id] = 1
                    break blocks
                  }
                }
              }
              // A wholly covered block can hide what comes after this triangle.
              if (pass === 0 && inside && whole && least > floor[block]) floor[block] = least
            }
          }
        }
        if (pass === 0 || visible[id]) continue
        // Triangles smaller or thinner than a pixel can slip between pixel
        // centres. Test a few of their points against the surrounding pixels.
        const longest = Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - bx, cy - by), Math.hypot(ax - cx, ay - cy))
        if (Math.abs(area) > 16 && Math.abs(area) > longest * 1.5) continue
        for (const [p, q, r] of SAMPLES) {
          const x = ax * p + bx * q + cx * r,
            y = ay * p + by * q + cy * r,
            w = aw * p + bw * q + cw * r
          if (x < -0.5 || y < -0.5 || x > width + 0.5 || y > height + 0.5) continue
          const i0 = Math.min(width - 1, Math.max(0, Math.floor(x - 0.5))),
            j0 = Math.min(height - 1, Math.max(0, Math.floor(y - 0.5)))
          const i1 = Math.min(width - 1, i0 + 1),
            j1 = Math.min(height - 1, j0 + 1)
          for (const [a, b] of [[i0, j0], [i1, j0], [i0, j1], [i1, j1]]) {
            const block = Math.floor(b / BLOCK) * BLOCKS + Math.floor(a / BLOCK)
            if (plane[block]) materialize(block)
          }
          const farthest = Math.min(depth[j0 * TILE + i0], depth[j0 * TILE + i1], depth[j1 * TILE + i0], depth[j1 * TILE + i1])
          if (w >= farthest * TOLERANCE) {
            visible[id] = 1
            break
          }
        }
      }
    }
  }
}

export function visibilityJobs(size) {
  const jobs = []
  for (let face = 0; face < 6; face++) for (let quadrant = 0; quadrant < 4; quadrant++) jobs.push({ face, quadrant, size })
  return jobs
}
