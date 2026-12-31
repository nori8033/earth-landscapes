// Metres relative to the observation deck. The arm facing east points slightly north.
export const apothem = 8.7
export const bearings = Array.from({ length: 5 }, (_, i) => Math.PI * 0.51 + i * Math.PI * 0.4)
const span = apothem * Math.tan(Math.PI / 5)
export const postPitch = (apothem - 0.12) * Math.tan(Math.PI / 5) / 4
export function rooftop({ part, box, shape, T, startSection }) {
  const steel = '9da7b3',
    dark = '535658',
    concrete = 'c9c5b8'
  const radius = apothem / Math.cos(Math.PI / 5)
  shape('deck', new T.CylinderGeometry(radius, radius, 6.4, 5).rotateY(bearings[0] - Math.PI / 5), 0, -3.2, 0)
  const unit = (x, y, z, w) => part('air', x, y, z, {}, w / 3.03)
  // Rail centreline is inset from the outside edge of the pentagon.
  // All five runs meet on the same corner posts.
  const railSpan = postPitch * 4
  for (const [i, a] of bearings.entries()) {
    const end = startSection(0, 0, a)
    part('deckEdge', -railSpan, 0, apothem - 0.12)
    for (let j = 0; j < 8; j++) part('guard', -railSpan + j * postPitch, 0, apothem - 0.12)
    // Lower wings, waterproofing, parapet caps and service runs.
    const y = -3.95,
      len = 32,
      center = apothem + len / 2
    box('d3d2ca', 0, y - 11, center, 16, 22, len)
    // Perforated outer screen sits clear of the recessed wall behind it.
    for (let j = -4.5; j <= 4.5; j++) part('star', j * 1.5, y - 1.5, apothem + len + 0.42)
    box('roofFelt', 0, y, center, 15.75, 0.082, len)
    for (const d of [-1, 1]) {
      box(concrete, 7.89 * d, y + 0.31, center, 0.23, 0.64, len)
      box(steel, 7.89 * d, y + 0.66, center, 0.31, 0.06, len)
      box(dark, 7.46 * d, y + 0.07, center, 0.23, 0.049, len)
      part('roofRun', 7 * d, y, center)
    }
    box(concrete, 0, y + 0.33, apothem + len, 16, 0.68, 0.26)
    box(steel, 0, y + 0.68, apothem + len, 16, 0.07, 0.32)
    if (i === 2 || i === 3) {
      for (let j = 0; j < 3; j++) unit(-3.4 + j * 3.4, y + 0.041, 32, 3.03)
      part('airCap', 3.7, y, 22)
    }
    if (i === 1 || i === 4) unit(3, y + 0.041, 14, 2.87)
    if (i === 2) {
      // Service wing connecting the pair of west arms.
      box('d3d2ca', 0, -14.3, 40, 54, 20, 11.5)
      box('roofFelt', 0, -4.24, 40, 53.8, 0.1, 11.3)
      for (let j = -2; j <= 2; j++) unit(j * 3.5, -4.18, 42, 3.2)
    }
    end()
  }
}

// Retain PLATEAU elevations and plan outlines. Only decorate exterior wall edges.
// The city data uses east/north/elevation in eighths of a metre.
export function roofline(bin, { box, ring, startSection }, grids) {
  for (let i = 0; i < bin.length; i += 11) {
    const top = bin[i + 10] / 8,
      base = bin[i + 9] / 8
    if (top - base < 12 || top < -17 || Math.hypot(bin[i], bin[i + 1]) > 235 * 8) continue
    const ids = [i, i + 3, i + 6].filter((j) => bin[j + 2] === bin[i + 10])
    if (ids.length !== 2) continue
    const [p, q] = ids
    const dx = (bin[q] - bin[p]) / 8,
      dy = (bin[q + 1] - bin[p + 1]) / 8
    const span = Math.hypot(dx, dy)
    if (span < 2) continue
    const x = (bin[q] + bin[p]) / 16,
      z = -(bin[q + 1] + bin[p + 1]) / 16
    const end = startSection(x, z, Math.atan2(dy, dx))
    const museum = z > 77 && x > 90
    const trim = museum ? 'c9c5b8' : 'bcbdb7'
    box(trim, 0, top + 0.22, 0, span + 0.16, 0.49, 0.29)
    box('747981', 0, top + 0.51, 0, span + 0.22, 0.09, 0.38)
    box('606462', 0, top - 0.38, 0, span, 0.19, 0.33)
    const offset = (i / 11) * 9
    const floors = grids?.[offset + 2] ?? 0
    if (span > 8 && floors > 0) {
      const bays = Math.max(grids[offset], grids[offset + 3], grids[offset + 6])
      const bottom = Math.min(bin[i + 2], bin[i + 5], bin[i + 8]) / 8
      const step = (top - bottom - 0.55) / floors
      const depth = Math.min(3, floors) * step + 0.4
      for (let k = 2; k < bays; k += 2) {
        const u = span * (k / bays - 0.5)
        box(trim, u, top - depth / 2, 0, 0.16, depth, 0.39)
        box('9da7b3', u, top + 0.66, 0, 0.074, 0.41, 0.096)
      }
      box('9da7b3', 0, top + 0.86, 0, span, 0.063, 0.081)
      for (let j = 1; j <= Math.min(3, floors); j++) box(trim, 0, top - 0.4 - j * step, 0, span, 0.18, 0.34)
      if (museum) {
        box('535658', 0, top - 1.46, 0, span, 1.51, 0.41)
        box(trim, 0, top, 0, span, 0.41, 3.22)
      }
    }
    end()
  }
  // Screened stair cores and louvred plant, approximated on the broad roof plates.
  for (const [x, z, y, a, w, d, h] of [
    [87, -91, -3.875, 0.84, 8, 4, 2.82],
    [114, -33, -6.125, 0.64, 14, 4, 2.31],
    [131, 109, -11.625, 0.37, 31, 12, 2.6],
    [112, 38, -1.375, 1.28, 9, 5, 2.71],
    [161, 15, -3.875, 1.36, 12, 6, 2.17],
    [67, 151, -10.75, 0.42, 9, 4, 2.38],
  ]) {
    const end = startSection(x, z, a)
    box('bcbdb7', 0, y + h / 2, 0, w, h, d)
    box('747981', 0, y + h, 0, w + 0.44, 0.17, d + 0.43)
    for (const s of [-1, 1]) {
      box('535658', 0, y + h * 0.47, (d * s) / 2, w - 0.88, h * 0.61, 0.18)
      for (let j = 0; j < 7; j++)
        box('9da7b3', 0, y + h * (0.18 + j * 0.091), (d * s) / 2, w - 0.86, 0.066, 0.24)
      for (const u of [-0.29, 0, 0.29]) {
        ring('9da7b3', w * u, y + h, 0.25 * s * d, 0.61, 0.46, 0.65, 14)
        ring('535658', w * u, y + h + 0.46, 0.25 * s * d, 0.52, 0.052, 0.52, 14)
      }
    }
    end()
  }
}

// The label and jump target use exactly the same radial samples as the far mesh.
export function fujiSummit(far) {
  const count = 4096, step = 2 * Math.PI / count
  const ridge = far.subarray(2 * count, 3 * count)
  let peak = Math.round(248 * count / 360)
  for (let i = peak + 1; i <= Math.round(249 * count / 360); i++) {
    if (ridge[i] > ridge[peak]) peak = i
  }
  return [Math.sin(peak * step), Math.cos(peak * step), ridge[peak] / 1e5]
}
