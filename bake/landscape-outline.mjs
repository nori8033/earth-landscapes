// Exact blocked elevation spans per azimuth column. A vertical half-plane cuts a
// triangle in a segment whose elevation is monotonic, so its ends suffice.

const DEG = 180 / Math.PI
export const COLUMNS = 43200 // 0.5 arc minutes
export const FLOOR = -8 // degrees; lower directions never hide the sky
const GAP = 0.25 / 60

// Inserts [lo, hi] into a column of disjoint [lo, hi, dlo, dhi] records.
export function insert(spans, lo, hi, dlo, dhi, gap = GAP) {
  let i = 0
  while (i < spans.length && spans[i + 1] < lo - gap) i += 4
  let j = i
  while (j < spans.length && spans[j] <= hi + gap) {
    if (spans[j] < lo) {
      lo = spans[j]
      dlo = spans[j + 2]
    }
    if (spans[j + 1] > hi) {
      hi = spans[j + 1]
      dhi = spans[j + 3]
    }
    j += 4
  }
  if (j === i + 4) {
    spans[i] = lo
    spans[i + 1] = hi
    spans[i + 2] = dlo
    spans[i + 3] = dhi
  } else spans.splice(i, j - i, lo, hi, dlo, dhi)
}

// Columns first..last-1 for every listed triangle.
export function scan(triangles, items, first, last, gap) {
  const columns = Array.from({ length: last - first }, () => [])
  const step = 360 / COLUMNS
  const px = [0, 0, 0],
    py = [0, 0, 0],
    pz = [0, 0, 0],
    azimuth = [0, 0, 0]
  const ends = new Float64Array(4)
  for (const t of items) {
    const b = t * 9
    for (let k = 0; k < 3; k++) {
      px[k] = triangles[b + k * 3]
      py[k] = triangles[b + k * 3 + 1]
      pz[k] = triangles[b + k * 3 + 2]
      azimuth[k] = Math.atan2(px[k], -pz[k]) * DEG
    }
    // Does the ground projection surround the eye?
    let signs = 0
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3
      signs += Math.sign(px[k] * pz[j] - pz[k] * px[j])
    }
    let from, to
    if (Math.abs(signs) === 3) {
      from = 0
      to = COLUMNS - 1
    } else {
      let low = 0,
        high = 0
      for (let k = 1; k < 3; k++) {
        const d = ((azimuth[k] - azimuth[0] + 540) % 360) - 180
        low = Math.min(low, d)
        high = Math.max(high, d)
      }
      from = Math.ceil((azimuth[0] + low) / step - 0.5)
      to = Math.floor((azimuth[0] + high) / step - 0.5)
    }
    for (let c = from; c <= to; c++) {
      const column = ((c % COLUMNS) + COLUMNS) % COLUMNS
      if (column < first || column >= last) continue
      const theta = ((column + 0.5) * step) / DEG
      const sin = Math.sin(theta),
        cos = Math.cos(theta)
      let n = 0
      for (let k = 0; k < 3 && n < 4; k++) {
        const j = (k + 1) % 3
        const a = px[k] * cos + pz[k] * sin,
          e = px[j] * cos + pz[j] * sin
        if (a >= 0 === e >= 0) continue
        const s = a / (a - e)
        const x = px[k] + (px[j] - px[k]) * s,
          y = py[k] + (py[j] - py[k]) * s,
          z = pz[k] + (pz[j] - pz[k]) * s
        ends[n++] = x * sin - z * cos
        ends[n++] = y
      }
      if (n < 4) continue
      let [r0, y0, r1, y1] = ends
      if (r0 < 0 && r1 < 0) continue
      // Clip at the vertical axis, where the elevation reaches the pole.
      if (r0 < 0) {
        y0 += ((y1 - y0) * -r0) / (r1 - r0)
        r0 = 0
      } else if (r1 < 0) {
        y1 += ((y0 - y1) * -r1) / (r0 - r1)
        r1 = 0
      }
      const e0 = Math.atan2(y0, r0) * DEG,
        e1 = Math.atan2(y1, r1) * DEG
      const d0 = Math.hypot(r0, y0),
        d1 = Math.hypot(r1, y1)
      const up = e1 > e0
      const hi = up ? e1 : e0
      if (hi < FLOOR) continue
      const lo = Math.max(FLOOR, up ? e0 : e1)
      insert(columns[column - first], lo, hi, up ? d0 : d1, up ? d1 : d0, gap)
    }
  }
  return columns
}
