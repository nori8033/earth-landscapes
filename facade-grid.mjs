// Packed coordinates are eighths of a metre. Pair wall triangles by their
// common diagonal, so the two halves always share one grid, even out of order.
const pitch = [0, 3.85, 3.07, 3.33, 4.59, 3.85, 3.85, 3.07, 4.95]
export function facadeGrid(bin, runs) {
  const out = new Float32Array((bin.length / 11) * 9)
  const distance = (i, j) => Math.hypot(bin[i] - bin[j], bin[i + 1] - bin[j + 1])
  let start = 0
  for (const [count, kind] of runs) {
    const stop = start + count * 11
    const base = bin[start + 9],
      top = bin[start + 10]
    const seed = Math.abs(Math.sin((top / 8) * 2.34 + (base / 8) * 8.12))
    const bay = [2, 1.8 + ((seed * 7.23) % 1) * 1.1, 3.55, 3.55, 3.8, 2.4, 2.4, 3.55, 3.1][kind]
    const roofAreas = new Map()
    for (let j = start; j < stop; j += 11) {
      const z = bin[j + 2]
      if (z !== bin[j + 5] || z !== bin[j + 8]) continue
      const area =
        Math.abs(
          (bin[j + 3] - bin[j]) * (bin[j + 7] - bin[j + 1]) -
            (bin[j + 6] - bin[j]) * (bin[j + 4] - bin[j + 1]),
        ) / 128
      roofAreas.set(z, (roofAreas.get(z) || 0) + area)
    }
    const diagonals = new Map(),
      spans = new Map()
    // Envelope above each setback. A narrow face alone needn't be a shaft.
    function span(level) {
      if (spans.has(level)) return spans.get(level)
      let x = Infinity,
        y = Infinity,
        u = -Infinity,
        v = -Infinity
      for (let j = start; j < stop; j += 11)
        for (let k = j; k < j + 9; k += 3) {
          if (bin[k + 2] <= level) continue
          x = Math.min(x, bin[k])
          y = Math.min(y, bin[k + 1])
          u = Math.max(u, bin[k])
          v = Math.max(v, bin[k + 1])
        }
      const size = Math.hypot(u - x, v - y) / 8
      spans.set(level, size)
      return size
    }
    for (let j = start; j < stop; j += 11) {
      if (bin[j + 2] === bin[j + 5] && bin[j + 2] === bin[j + 8]) continue
      for (let k = 0; k < 3; k++) {
        let a = j + k * 3,
          b = j + ((k + 1) % 3) * 3
        const c = j + ((k + 2) % 3) * 3
        if (bin[a + 2] > bin[b + 2]) [a, b] = [b, a]
        if (bin[b + 2] - bin[a + 2] < 22 || distance(a, b) < 12) continue
        const side = distance(a, c) <= 2 ? 0 : distance(b, c) <= 2 ? 1 : -1
        if (side < 0) continue
        const key = [bin[a], bin[a + 1], bin[a + 2], bin[b], bin[b + 1], bin[b + 2]].join(',')
        const other = diagonals.get(key)
        if (!other) {
          diagonals.set(key, { j, c, side })
          continue
        }
        if (side === other.side) continue
        diagonals.delete(key)
        const upper = side === 0 ? c : other.c,
          lower = side === 1 ? c : other.c
        const bottom = Math.max(bin[a + 2], bin[lower + 2]),
          roof = Math.min(bin[b + 2], bin[upper + 2])
        const height = (roof - bottom) / 8,
          width = distance(a, b) / 8
        if (height < 2.85) continue
        if (bottom > base + 16) {
          const area = roofAreas.get(roof)
          if (height < 4 || (height <= 10 && area && area < 380)) continue
          const size = span(bottom)
          if (size < 19 || (height <= 10 && size < span(base) * 0.55) || (height <= 6 && size < 32))
            continue
        }
        // Reserve a parapet and fit only whole storeys and bays.
        const floors = Math.max(1, Math.round((height - 0.55) / pitch[kind]))
        const cols = Math.max(1, Math.round(width / bay))
        for (const face of [j, other.j])
          for (let i = face; i < face + 9; i += 3) {
            const offset = (face / 11) * 9 + i - face
            out[offset] = distance(i, a) <= 2 ? 0 : cols
            out[offset + 1] = (((bin[i + 2] - bottom) / 8 - 0.15) * floors) / (height - 0.55)
            out[offset + 2] = floors
          }
      }
    }
    // PLATEAU also triangulates walls with extra vertices on the roof line.
    // Join only across sloping diagonals, never around corners or up a setback.
    const neighbors = new Map(),
      edges = new Map()
    for (let j = start; j < stop; j += 11) {
      if (out[(j / 11) * 9 + 2]) continue
      for (let k = 0; k < 3; k++) {
        let a = j + k * 3,
          b = j + ((k + 1) % 3) * 3
        if (bin[a + 2] > bin[b + 2]) [a, b] = [b, a]
        if (bin[b + 2] - bin[a + 2] < 22 || distance(a, b) <= 2) continue
        const key = [bin[a], bin[a + 1], bin[a + 2], bin[b], bin[b + 1], bin[b + 2]].join(',')
        const prev = edges.get(key)
        if (prev === undefined) edges.set(key, j)
        else {
          if (!neighbors.has(j)) neighbors.set(j, [])
          if (!neighbors.has(prev)) neighbors.set(prev, [])
          neighbors.get(j).push(prev)
          neighbors.get(prev).push(j)
        }
      }
    }
    for (const first of neighbors.keys()) {
      const faces = new Set([first]),
        points = []
      for (const j of faces) {
        for (const other of neighbors.get(j)) faces.add(other)
        neighbors.delete(j)
        points.push(j, j + 3, j + 6)
      }
      if (faces.size < 3) continue
      // Fit one horizontal axis to the full span. Reject pitched roofs,
      // steps and incomplete walls rather than clipping panes at their edges.
      const farthest = (origin) =>
        points.reduce((a, b) => (distance(origin, a) > distance(origin, b) ? a : b))
      const a = farthest(first),
        b = farthest(a),
        width = distance(a, b)
      if (width < 12) continue
      const dx = (bin[b] - bin[a]) / width,
        dy = (bin[b + 1] - bin[a + 1]) / width
      const along = (i) => (bin[i] - bin[a]) * dx + (bin[i + 1] - bin[a + 1]) * dy
      let bottom = Infinity,
        roof = -Infinity
      for (const i of points) {
        bottom = Math.min(bottom, bin[i + 2])
        roof = Math.max(roof, bin[i + 2])
      }
      // A podium can support another occupied block. Keep the same
      // minimum envelope as the paired walls and skip short rooftop units.
      if (bottom > base + 16 && (roof - bottom <= 80 || span(bottom) < 19)) continue
      if (
        points.some(
          (i) =>
            Math.abs((bin[i] - bin[a]) * dy - (bin[i + 1] - bin[a + 1]) * dx) > 2 ||
            Math.min(roof - bin[i + 2], bin[i + 2] - bottom) > 4,
        )
      )
        continue
      if (
        [a, b].some((end) =>
          [bottom, roof].some(
            (z) => !points.some((i) => distance(i, end) <= 2 && Math.abs(bin[i + 2] - z) <= 4),
          ),
        )
      )
        continue
      // Restrict openings to the height shared by all edge vertices.
      const middle = (roof + bottom) / 2
      for (const i of points) {
        const z = bin[i + 2]
        if (z < middle) bottom = Math.max(bottom, z)
        else roof = Math.min(roof, z)
      }
      if (roof - bottom < 23) continue
      const floors = Math.max(1, Math.round(((roof - bottom) / 8 - 0.55) / pitch[kind]))
      const cols = Math.max(1, Math.round(width / 8 / bay))
      for (const j of faces)
        for (let i = j; i < j + 9; i += 3) {
          const off = (j / 11) * 9 + i - j
          out[off] = (along(i) / width) * cols
          out[off + 1] = (((bin[i + 2] - bottom) / 8 - 0.15) * floors) / ((roof - bottom) / 8 - 0.55)
          out[off + 2] = floors
        }
    }
    start = stop
  }
  return out
}
