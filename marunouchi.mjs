// Forecourt canopies and access structures in station-relative metres.
export function forecourt({ part, box, ring, path, tree, shape, T, startSection }) {
  const silver = '9da7b3',
    dark = '41474b',
    curb = 'bab7ad',
    stripe = 'eeeef0'
  // Black louvred street structure in front of the former post office.
  const end = startSection(131, -3, -0.23)
  box('363635', 0, 7.5, 0, 16, 10.5, 12)
  for (const d of [-1, 1]) {
    for (let j = -34; j <= 34; j++) box('4a4843', j * 0.231, 7.57, d * 6, 0.055, 10.4, 0.18)
    for (let j = -24; j <= 24; j++) box(dark, d * 8, 7.57, j * 0.244, 0.18, 10.4, 0.055)
    for (let k = -2; k <= 2; k++) box(curb, k * 3, 1.24, d * 4.8, 0.52, 2.48, 0.52)
  }
  for (let j = -4; j <= 4; j++) box(curb, 0, 12.85, j * 1.42, 16, 0.21, 0.18)
  end()
  for (const s of [-1, 1]) {
    // Side lanes and zebra crossings. Road markings sit above the paving.
    const x = s * 68
    path('535658', x, -54, x, 25, 12, 0.03)
    path('535658', x, -48, s * 194, -48, 10, 0.032)
    path('535658', s * 149, -44, s * 149, 36, 15, 0.034)
    path('535658', s * 60, 22, s * 141.5, 22, 11, 0.033)
    for (let i = 0; i < 8; i++) {
      box(stripe, x - 4.55 + 1.31 * i, 0.052, 5, 0.58, 0.019, 5.3)
    }
    for (let i = 0; i < 11; i++) {
      if (i !== 8 && i !== 9) box(stripe, x, 0.05, -38 + i * 5, 0.094, 0.017, 2.41)
      box(stripe, s * (74 + i * 6), 0.052, 22, 3, 0.016, 0.091)
    }
    // The open circular balustrades beside the two rotundas.
    const cx = s * 88,
      cz = -26
    ring(curb, cx, 0.04, cz, 12.71, 0.31, 12.71, 64)
    ring(dark, cx, 0.35, cz, 11.7, 0.05, 11.7, 64)
    part('skylight', cx, 0.375, cz, { pane: '7895a2' })
    for (const h of [0.46, 0.97, 1.38]) {
      const rail = new T.TorusGeometry(11.94, 0.062, 5, 72).rotateX(Math.PI / 2)
      shape(silver, rail, cx, h, cz)
    }
    for (let j = 0; j < 48; j++) {
      const a = (j * Math.PI) / 24
      box(silver, cx + 11.94 * Math.sin(a), 0.87, cz + 11.94 * Math.cos(a), 0.078, 1.01, 0.075, a)
    }
    // Steel and glass pedestrian shelters parallel to the curb.
    for (const [u, z, n] of [
      [s * 61, -21, 9],
      [s * 118, -18, 10],
    ]) {
      const len = n * 4.2
      for (let j = 0; j < n; j++) part('canopy', u, 0, z - len / 2 + j * 4.2)
      const v = z + len / 2
      ring(silver, u, 0.08, v, 0.11, 3.35, 0.14, 10)
      box('747981', u, 3.27, v, 4.51, 0.19, 0.19)
    }
    for (const z of [-43, 10]) {
      for (const u of [s * 59, s * 77, s * 129]) {
        ring(dark, u, 0, z, 0.102, 6.54, 0.071, 10)
        box(dark, u + s * 0.94, 6.38, z, 2.14, 0.12, 0.14)
        box('lamp', u + s * 1.57, 6.27, z, 1.12, 0.095, 0.31)
      }
    }
    for (let i = 0; i < 10; i++) {
      const u = s * (48 + 10.6 * i)
      if (i !== 2 && i !== 7 && i !== 9) tree(u, 31, 6.8 + 0.92 * Math.sin(i * 2), true)
      if (i % 2 === 0) box(curb, u, 0.28, 32, 5.73, 0.55, 0.62)
    }
    for (let i = 0; i < 5; i++) {
      if (s > 0 && i < 3) continue // Keep the louvred structure clear.
      tree(s * 131, 6 - i * 9, 6.51 + Math.sin(i * 3), true)
    }
  }
}

// Gyoko-dori, looking west from the plaza. The moat revetments sit below
// the sightline to the trees in Kokyo Gaien, on either side of the crossing.
export function palaceGardens({ part, box, ring, tree, path }) {
  let seed = 68166
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  path('7e7b76', 0, 53, 0, 459, 17, 0.06)
  path('b2ab9e', 0, 53, 0, 209, 7.4, 0.068)
  for (const sign of [-1, 1]) {
    path('9d9b94', sign * 7.8, 53, sign * 7.8, 407, 0.35, 0.078)
    path('68696a', sign * 18.4, 53, sign * 18.4, 410, 10.8, 0.07)
    path('d0cdc2', sign * 13, 53, sign * 13, 407, 0.16, 0.095)
    for (let i = 0; i < 31; i++) box('d7d5c7', sign * 18.4, 0.093, 65 + 11 * i, 0.13, 0.02, 4.6)
    for (let i = 0; i < 7; i++) box('c4c3bb', sign * (13.7 + 1.5 * i), 0.091, 57, 1.01, 0.02, 5)
    for (const [a, b] of [
      [59, 133],
      [154, 215],
      [238, 307],
      [327, 401],
    ]) {
      path('grass', sign * 10.9, a, sign * 10.9, b, 3.9, 0.108)
      path('aaa79f', sign * 8.9, a, sign * 8.9, b, 0.16, 0.13)
      for (let z = a + 4; z < b; z += 12) {
        tree(sign * 10.95, z, 9.2 + rand() * 4.4, z < 139, false, false, 0.095, true)
        tree(sign * 25.5, z + 2, 9 + rand() * 5, false, false, false, 0, true)
        if (z + 8 < b && (z - a - 4) % 24 === 0) {
          const x = sign * 8.5
          box('464744', x, 0.24, z + 6, 0.26, 0.48, 0.26)
          ring('393e3a', x, 0.48, z + 6, 0.079, 3.7, 0.057, 8)
          ring('lamp', x, 4.18, z + 6, 0.17, 0.65, 0.29, 6)
          ring('393e3a', x, 4.83, z + 6, 0.32, 0.13, 0.08, 6)
          part('bench', sign * 9.35, 0.067, z + 3, {}, 1, 1, 1, Math.PI / 2)
        }
      }
    }
    box('water', sign * 107, -0.06, 434, 185, 0.09, 44)
    box('a29785', sign * 13, 0.56, 434, 0.64, 1.1, 45)
    box('rampart', sign * 108, -1.65, 459, 186, 4.2, 5)
    box('grass', sign * 136, 0.08, 529, 242, 0.12, 144)
    for (let i = 0; i < 32; i++) {
      const x = sign * (22 + i * 6 + rand() * 4)
      tree(x, 468 + rand() * 70, 5 + rand() * 8, false)
    }
  }
  path('676665', -180, 408, 180, 408, 13, 0.14)
  path('827f77', -200, 461, 200, 461, 10, 0.16)
  for (let i = -10; i <= 10; i++) box('d6d1c5', i * 1.15, 0.185, 404, 0.6, 0.04, 5.3)
  box('grass', 0, 0.1, 570, 490, 0.12, 195)
  box('grass', 0, 1.05, 627, 470, 2.24, 146)
  // Low ground cover behind the forecourt screens the base of the distant city.
  for (let band = 0; band < 2; band++) {
    for (let i = -24; i <= 24; i++) {
      tree(i * 3.1 + rand() * 1.8, 535 + band * 13 + rand() * 6, 3.2 + rand() * 4, false)
    }
  }
  for (let layer = 0; layer < 4; layer++) {
    for (let i = -26; i <= 26; i++) {
      const x = i * 8 + rand() * 6
      const z = 561 + layer * 46 + rand() * 28
      const h = layer === 0 ? 6 + rand() * 4 : 13 + rand() * 8 + Math.cos(x * 0.046 + layer) * 2.4
      tree(x, z, h, false, false, false, 2.17)
    }
  }
}

// The PLATEAU replacement for Mitsui spans both towers. Keep the eastern
// glass tower in the regional scene without attaching it to the HQ model.
export function easternTower({ box }) {
  box('atriumWindow', 0, 8, 0, 49, 16, 67)
  box('blueWindow', 0, 103, 0, 47, 174, 65)
  box('576878', 0, 195, 0, 47, 10, 65)
  for (const sign of [-1, 1]) {
    for (let i = -14; i <= 14; i++) box('94a8b7', i * 1.65, 107.9, sign * 32.62, 0.21, 184.2, 0.44)
    for (let i = -19; i <= 19; i++) box('91a6b6', sign * 23.62, 107.9, i * 1.69, 0.44, 184.2, 0.21)
  }
}
