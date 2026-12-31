// The forecourt scenery around Tokyo Station; the building is model.glb.
import { nursery } from '../../../../../garden.mjs'

export function surroundings({ part, box, ring, path, tree, shape, T, random }) {
  const lead = '575a62'
  box('paving', 0, -0.2, 0, 1600, 0.4, 1600)
  // Granite enclosure, clipped shrubs and flagpoles on the forecourt.
  box('afa89d', 0, 0.22, -80, 20, 0.44, 6)
  box('38542c', 0, 0.56, -80, 19, 0.24, 5.4)
  for (let i = -19; i <= 19; i++) ring('afa89d', i * 0.5, 0.36, -77, 0.09, 0.96, 0.13, 8)
  box('b6ac99', 0, 1.36, -77, 19.7, 0.18, 0.28)
  // Low clipped borders around the central entrance. Use a separate seed
  // to preserve the established street-tree positions.
  let seed = 1914
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sprig = nursery(T, shape, next)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 49; i++) {
      const u = s * (1.93 + i * 0.175)
      for (const a of [0, 1.57, 3.14, 4.71]) {
        sprig(0, u, 0.04, -76.31 + 0.22 * Math.cos(a), 0.83, 0.72 + 0.12 * next(), a + next() * 0.34)
      }
    }
    // Cloud-pruned pines: a bare trunk with flat cushions on alternate sides.
    for (const [x, h] of [
      [3.36, 2.43],
      [8.68, 4.52],
    ]) {
      ring('5a5044', s * x, 0, -76.48, 0.15, h * 0.9, 0.055, 9)
      const spread = Math.sqrt(h / 4.52)
      for (const [dx, up, radius] of [
        [-0.7, 0.34, 1.3],
        [0.66, 0.5, 1.15],
        [-0.34, 0.69, 1.0],
        [0.08, 0.88, 0.76],
      ]) {
        const cx = s * (x + dx * spread),
          y = h * up,
          r = radius * spread,
          n = Math.round(110 * r * r) + 12
        box('5a5044', (s * x + cx) / 2, y - 0.05, -76.48, Math.abs(cx - s * x), 0.07, 0.07)
        for (let k = 0; k < n; k++) {
          const a = k * 2.39996,
            q = Math.sqrt((k + 0.5) / n)
          sprig(0, cx + Math.sin(a) * r * q, y - 0.14 * q * q, -76.48 + Math.cos(a) * r * q * 0.8, 0.52, 0.34 + 0.18 * next(), a)
        }
      }
    }
    for (const x of [4.4, 6, 8.6, 10.3])
      tree(s * x, -79 - Math.cos(x) * 1.4, 2.9 + 1.8 * Math.sin(x * 3) ** 2, true)
    ring('9da7b3', s * 6.52, 0, -76, 0.073, 11, 0.048, 10)
    ring('afa89d', s * 6.52, 0, -76, 0.35, 0.91, 0.24, 12)
    const flag = new T.PlaneGeometry(2.14, 1.44, 32, 12)
    const p = flag.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 1.07
      p.setY(i, p.getY(i) - (2.14 - u) * 0.58 + 0.09 * Math.sin(u * 4))
      p.setZ(i, 0.19 * Math.sin(u * 5) * (2.14 - u))
    }
    shape('flag', flag, s * 6.52 - 1.07, 10.14, -76)
    for (const x of [6.1, 10.8]) ring(lead, s * x, 0, -24, 0.064, 0.84, 0.071, 8)
    box(lead, s * 8.45, 0.84, -24, 4.7, 0.075, 0.075)
    box('675e57', s * 8.45, 0.63, -24, 1.84, 0.37, 0.12)
  }
  for (const s of [-1, 1]) {
    box('grass', s * 23, 0.042, -15, 17, 0.08, 84)
    for (const x of [14.5, 31.5]) box('afa89d', s * x, 0.055, -15, 0.19, 0.11, 84)
    for (const z of [-57, 27]) box('afa89d', s * 23, 0.055, z, 17, 0.11, 0.19)
    path('585959', s * 52, -69, s * 52, 48, 19)
    for (let i = 0; i < 9; i++) {
      const z = -58 + i * 11
      tree(s * 36, z, 7 + random() * 3, true)
      box('443d32', s * 36, 0.016, z, 2.12, 0.032, 2.12)
      part('grate', s * 36, 0, z)
      part('post', s * 14.3, 0, z)
      if (i < 8) part('chain', s * 14.3, 0, z)
      if (i % 2 === 0) part('lamp', s * 32, 0, z)
    }
    // Preserve the random sequence for the plaza. The avenue is planted in palaceGardens.
    for (let i = 0; i < 23; i++) random()
  }
  path('515663', -170, -70, 170, -70, 13)
  path('555960', -240, 44, 240, 44, 18)
}
