// Mitaka's east approach. Metres from the visitor path, north is -Z.
// Footprints and woodland clearings traced from GSI standard map and orthophoto.
export default function mitaka({ T, box, ring, path, shape, startSection, tree: plant }) {
  const { sin, cos, PI, hypot, abs, max, min } = Math
  let seed = 675391
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const road = '505357',
    pavement = '5a616c',
    concrete = 'b1aca1',
    steel = 'brushedAluminium',
    wall = 'patina',
    dark = '41403e',
    bark = '504438',
    white = 'eae8db',
    green = '38542c',
    ivy = '527036'
  const signs = [-1, 1]
  // Camera just inside the north kerb for an oblique view of the stair.
  const dx = -2.9,
    dz = 1.36
  const tree = (x, z, ...args) => plant(x + dx, z + dz, ...args)
  const reset = startSection(dx, dz, 0)

  // GSI DEM5A, 56.3 m here. Gentle rising ground west of the museum
  // and a shallow fall towards the south-east, beyond the level visitor paths.
  function ground(x, z) {
    const west = min(1, max(0, (-x - 34) / 46))
    const east = min(1, max(0, (x - 27) / 29)) * min(1, max(0, z / 33))
    return -0.056 + west * 0.95 - east * 0.62
  }
  const surface = new T.PlaneGeometry(1, 1, 48, 48)
  const pts = surface.attributes.position
  for (let i = 0; i < pts.count; i++) {
    const x = (i % 49) * 7 - 168,
      z = Math.floor(i / 49) * 7 - 168
    pts.setXYZ(i, x, ground(x, z), z)
  }
  shape('grass', surface, 0, 0, 0)

  // Main avenue, T-junction at the museum, and perimeter maintenance walk.
  path(road, 24.2, -103, 24.2, 86, 5.2, 0.006)
  path(pavement, -9.4, 0, 115, 0, 3.74, 0.012)
  box(road, -11.2, -0.015, 0, 8.8, 0.069, 8.87)
  path(pavement, -10.42, 0, -4.4, -10.3, 2.05, 0.026)
  path(road, -4.4, -9.75, 21.95, -9.75, 2.2, 0.031)
  path(road, 24.15, 86, -16, 86, 3, 0.021)
  path(road, -15, 85, -15, 110, 2.05, 0.018)
  path(pavement, -34, -67, 115, -67, 4.4, 0.013)
  graded(pavement, -56, -67, -34, -67, 4.4)
  // Graded stretches over the gentle breaks in slope on the far edges.
  function graded(key, x, z, X, Z, w) {
    const y = ground(x, z) + 0.081,
      Y = ground(X, Z) + 0.081
    const l = hypot(X - x, Z - z)
    shape(
      key,
      new T.BoxGeometry(w, 0.14, hypot(l, Y - y)).rotateX(Math.atan2(y - Y, l)),
      (x + X) / 2,
      (y + Y) / 2 - 0.07,
      (z + Z) / 2,
      1,
      1,
      1,
      Math.atan2(X - x, Z - z),
    )
  }
  path(road, 115, -69, 115, 0, 4.1, 0.023)
  graded(road, 115, 0, 115, 32, 4.1)
  graded(pavement, 115, 30, 85, 30, 3.61)
  graded(road, -56, -67, -56, -102, 3)
  graded(road, -57, -102, -34, -102, 3)
  path(road, -34, -102, 26, -102, 3, 0.034)
  path(road, -15, 108, 26, 108, 3, 0.025)
  path(pavement, 24.2, 85, 24.2, 109, 3.1, 0.032)
  for (let j = 0; j < 28; j++) {
    const a = -1.08 + (j * PI) / 14,
      b = a + 0.227
    path(road, -24.4 + 9 * cos(a), 9 * sin(a), -24.4 + 9 * cos(b), 9 * sin(b), 1.26, 0.004 + 0.003 * (j % 2))
  }
  // Edged granite kerbs with dark joints, shallow drainage channel and steel grates.
  for (const s of signs) {
    for (let i = 0; i < 28; i++)
      box(i % 7 ? '8d8b83' : concrete, -6.35 + i, 0.015, s * 1.865, 0.986, 0.13, 0.165)
    path(dark, -6.85, s * 1.749, 21.58, s * 1.749, 0.061, 0.015)
    for (let i = 0; i < 3; i++) {
      const x = -3.43 + i * 9.43
      box(dark, x, 0.006, s * 1.57, 0.693, 0.023, 0.31)
      for (let k = -8; k <= 8; k++) box('8d8b83', x + k * 0.039, 0.022, s * 1.57, 0.014, 0.011, 0.294)
    }
    for (const [z, Z] of [
      [-64.8, -2],
      [2, 84],
    ])
      path(concrete, 24.2 + 2.6 * s, z, 24.2 + 2.6 * s, Z, 0.16, 0.094)
  }
  function line(key, x, y, z, X, Y, Z, r) {
    const v = new T.Vector3(X - x, Y - y, Z - z)
    const bar = new T.CylinderGeometry(r, r, v.length(), 6, 1, true)
    bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    shape(key, bar, (x + X) / 2, (y + Y) / 2, (z + Z) / 2)
  }
  // Timber stakes linked by loose dark ropes at the woodland boundary.
  function rope(x, z, X, Z) {
    const n = Math.ceil(hypot(x - X, z - Z) / 2.16)
    for (let i = 0; i <= n; i++) {
      const px = x + ((X - x) * i) / n,
        pz = z + ((Z - z) * i) / n
      ring(bark, px, -0.083, pz, 0.061, 0.67, 0.056, 9)
      ring('8d8b83', px, 0.589, pz, 0.05, 0.008, 0.049, 9)
      ring(dark, px, 0.468, pz, 0.068, 0.044, 0.068, 10)
      if (i === n) break
      for (let j = 0; j < 5; j++) {
        const q = j / 5,
          t = (j + 1) / 5
        line(
          dark,
          px + ((X - x) * q) / n,
          0.49 - 0.53 * q * (1 - q),
          pz + ((Z - z) * q) / n,
          px + ((X - x) * t) / n,
          0.49 - 0.53 * t * (1 - t),
          pz + ((Z - z) * t) / n,
          0.012,
        )
      }
    }
  }
  rope(-6.7, 2.54, 20, 2.54)
  rope(-6.7, 2.54, -13.9, 5.06)
  rope(-6.53, -2.52, 4.16, -2.52)
  rope(-13.98, -5.1, -9.6, -5.16)

  // 4D2U theatre and lower utility wing. Lobby faces the main avenue.
  box('c7c8bf', 13.2, 2.46, -23.76, 15.13, 5.01, 26.21)
  box(wall, 13.2, 5.03, -23.76, 15.36, 0.19, 26.49)
  box('c7c8bf', 13.2, 5.75, -29.17, 14.62, 1.32, 14.55)
  box(wall, 13.2, 6.44, -29.17, 14.78, 0.16, 14.69)
  box(dark, 13.2, 0.15, -10.6, 15.22, 0.34, 0.19)
  for (let j = 0; j < 13; j++) box('8d8b83', 5.88 + j * 1.22, 2.6, -10.636, 0.021, 4.53, 0.024)
  for (let j = 1; j <= 4; j++) box(concrete, 13.2, j * 1.06, -10.642, 15.12, 0.018, 0.026)
  for (let j = 0; j < 4; j++) {
    const x = 7.92 + 3.31 * j
    box('8d8b83', x, 1.23, -10.604, 1.13, 0.62, 0.13)
    for (let i = 0; i < 8; i++) box(dark, x, 1.02 + 0.062 * i, -10.52, 1, 0.027, 0.051)
  }
  box('c7c8bf', -1.44, 1.86, -19.3, 9.56, 3.84, 12.21)
  box(white, -1.44, 3.81, -19.3, 9.93, 0.27, 12.5)
  box(concrete, -1.44, 0.18, -19.22, 9.68, 0.43, 12.27)
  box(wall, 4.51, 1.68, -19.5, 2.45, 3.44, 3.41)
  for (let j = 0; j < 3; j++) {
    const x = -4.8 + j * 3.2
    box(dark, x, 2.94, -13.17, 2.26, 0.82, 0.1)
    for (const s of signs) box('glass', x + s * 0.53, 2.93, -13.104, 1, 0.71, 0.056)
    box(concrete, x, 2.51, -13.1, 2.34, 0.12, 0.23)
  }
  box(dark, 1.67, 1.15, -13.075, 1.39, 2.36, 0.11)
  box(concrete, 1.67, 1.1, -13, 1.19, 2.22, 0.071)
  box(steel, 1.32, 1.02, -12.947, 0.056, 0.33, 0.08)
  box(wall, 1.67, 2.41, -12.63, 1.83, 0.14, 1.22)
  box('lamp', 1.67, 2.32, -12.65, 0.44, 0.053, 0.12)
  path(pavement, 1.67, -13.17, 1.67, -10.4, 1.54, 0.019)
  // Sills, sash rails, handrail and drains below the small west wing.
  for (let i = 0; i < 3; i++) {
    const x = -4.8 + i * 3.2
    for (const s of signs) {
      box('8d8b83', x + s * 0.54, 2.94, -13.066, 0.035, 0.75, 0.034)
      box('8d8b83', x, 2.94 + s * 0.24, -13.053, 2.13, 0.024, 0.036)
    }
    if (i < 2) {
      for (let j = 0; j < 8; j++) box(dark, x, 0.61 + j * 0.034, -13.158, 0.52, 0.019, 0.042)
      box(concrete, x, 0.924, -13.118, 0.61, 0.056, 0.18)
    }
  }
  for (const x of [0.87, 2.46]) {
    for (const z of [-12.92, -11.09]) ring(steel, x, 0.026, z, 0.023, 0.807, 0.023, 8)
    line(steel, x, 0.83, -12.96, x, 0.83, -11.03, 0.031)
  }
  for (const [x, z] of [
    [6, -10.32],
    [20.52, -10.32],
  ]) {
    ring('8d8b83', x, -0.08, z, 0.075, 5.1, 0.075, 10)
    for (let i = 0; i < 5; i++) {
      box(dark, x, i + 0.45, z - 0.105, 0.085, 0.043, 0.24)
      ring(dark, x, i + 0.45, z, 0.087, 0.037, 0.087, 10)
    }
  }
  for (let j = 1; j < 10; j++) box(concrete, 5.622, 2.51, -10.64 - 1.22 * j, 0.049, 4.74, 0.026)
  for (let j = 1; j <= 4; j++) box(concrete, 5.622, j * 1.06, -16.6, 0.044, 0.024, 11.92)
  for (const x of [-6.04, 3.15]) {
    ring('8d8b83', x, 0, -13.01, 0.061, 3.77, 0.061, 8)
    for (let j = 0; j < 4; j++) ring(dark, x, 0.21 + j * 1.09, -13.01, 0.07, 0.038, 0.07, 8)
  }
  box('paving', 21.92, -0.061, -21, 2.5, 0.16, 19.62)
  box(white, 22.15, 3.62, -20, 3.35, 0.36, 17.9)
  box(concrete, 22.17, 3.43, -20, 3.52, 0.069, 18.1)
  for (const z of [-13.4, -20, -26.6]) {
    box('c7c8bf', 22.64, 1.74, z, 0.42, 3.49, 0.56)
    box('lamp', 22.11, 3.37, z, 0.26, 0.089, 0.51)
  }
  for (let i = 0; i < 6; i++)
    box(i === 2 || i === 3 ? '8b2630' : 'glass', 20.82, 1.54, -16.51 - i, 0.09, 3.08, 0.96)
  // Research buildings beyond the avenue, including the recessed entrance and roof plant.
  function lab(x, z, w, d, h) {
    box(concrete, x, h / 2 - 0.35, z, w, h + 0.7, d)
    box('sandWindow', x, h / 2 + 0.29, z, w + 0.14, h - 0.9, d + 0.14)
    box(wall, x, h - 0.18, z, w + 0.38, 0.47, d + 0.38)
    box(concrete, x + w * 0.24, h + 0.77, z, w * 0.21, 1.64, d * 0.49)
    for (let i = 0; i < 4; i++)
      box(dark, x + w * 0.24, h + 0.32 + i * 0.31, z + d * 0.25, w * 0.18, 0.12, 0.076)
    for (let i = 1; i < h / 3.5; i++) box(concrete, x, i * 3.5, z, w + 0.26, 0.26, d + 0.26)
    for (const s of signs) {
      for (let j = 0; j <= w / 5; j++) box(wall, x - w / 2 + j * 5, h / 2, z + (s * d) / 2, 0.25, h, 0.38)
      for (let j = 0; j <= d / 5; j++) box(wall, x + (s * w) / 2, h / 2, z - d / 2 + j * 5, 0.38, h, 0.25)
    }
  }
  lab(83.8, 38, 30, 13, 7)
  lab(8, 119, 41.3, 16.1, 7)
  lab(84, -19.4, 47.1, 22.18, 10.5)
  lab(72, -81.5, 43, 15.67, 17.5)
  lab(-8, -94, 49.3, 16.2, 10.5)
  lab(14.28, -52, 26.31, 10.11, 7)
  lab(37.91, 14.17, 12, 7.88, 3.5)
  lab(72.32, 14.17, 21.61, 7.88, 3.5)
  for (const s of signs) {
    box(wall, 60.44, 1.65, -18.96 + 4 * s, 2.78, 3.37, 0.63)
    box(dark, 60.56, 1.5, -18.96 + 1.26 * s, 0.095, 3, 2.46)
    box('glass', 60.48, 1.62, -18.96 + 1.26 * s, 0.093, 2.62, 2.28)
  }
  box(wall, 59.5, 3.43, -18.96, 4.14, 0.38, 10.06)
  path(pavement, 25, -19, 62, -19, 5.42, 0.024)

  // The lane has no overhead cabling. Low lights are shielded under the trees.
  for (const [x, z] of [
    [6.64, 2.38],
    [20.3, -4.73],
    [27.43, 16],
    [27.43, -40],
    [52, -2.3],
  ]) {
    ring(dark, x, -0.08, z, 0.13, 0.48, 0.093, 10)
    ring('8d8b83', x, 0.34, z, 0.072, 3.21, 0.049, 10)
    ring(dark, x, 3.47, z, 0.14, 0.13, 0.22, 12)
    ring('lamp', x, 3.59, z, 0.199, 0.18, 0.233, 12)
    ring(dark, x, 3.77, z, 0.29, 0.165, 0.087, 12)
  }
  // Planet plaques along the southern stretch of the avenue.
  for (const [i, z] of [6, 8, 11, 15, 33, 49, 68, 78].entries()) {
    ring(steel, 27.35, 0, z, 0.027, 1.04, 0.027, 9)
    for (const [r, key, shift] of [
      [0.36, dark, 0],
      [0.337, white, 0.032],
      [0.18, i % 2 ? '356384' : '8b4536', 0.052],
    ])
      shape(key, new T.CylinderGeometry(r, r, 0.03, 28).rotateZ(0.83), 27.35 - shift, 1 + shift, z)
  }

  // Tall deciduous canopy around the clearing; retain the low gap to the south.
  const grove = [
    [-3.6, 6.1, 19],
    [-11.7, 9.4, 17],
    [-16.9, 10.2, 20],
    [-24.2, 12.5, 18],
    [-2.3, -6.3, 16],
    [6.4, -4.8, 19],
    [11.52, -5.6, 18],
    [19.15, -6.1, 21],
    [-19.3, -13.6, 16],
    [-29.2, -13.5, 19],
    [-13, -12.7, 16],
    [-38, 1.22, 19],
    [1.91, 7.73, 21],
    [8.35, 5.6, 17],
    [15.33, 6.56, 16],
    [18.89, 4.78, 18],
    [5.48, 13, 18],
    [16.6, 13.83, 20],
    [27.93, 5.7, 20],
    [30.11, -5.55, 21],
    [34.9, -7.28, 19],
    [44.62, 5.53, 19],
    [30.23, -11.45, 15],
    [-10.4, -21.82, 21],
  ]
  for (const [x, z, h] of grove) tree(x, z, h, true, false, false, ground(x, z))
  for (let i = 0; i < 225; i++) {
    const x = rand() * 125 - 64,
      z = rand() * 104 - 41
    if (abs(x - 24.2) < 3.95 || abs(z) < 4.1 || (abs(z + 19) < 3.91 && x > 24)) continue
    if ((z < 15 && x > -37 && x < 20 && z > -12) || (z < -11 && x > -7 && x < 22)) continue
    if ((z < 20 && z > 9 && x > 30 && x < 45) || (z < 0 && x > 56)) continue
    tree(x, z, 10 + rand() * 13, false, rand() < 0.05, false, ground(x, z))
  }

  // Mixed shrubs, low bamboo grass and leaf litter on the shaded verges.
  const clump = new T.IcosahedronGeometry(1, 0)
  const shrub = new T.IcosahedronGeometry(1, 1)
  const leafTips = shrub.attributes.position
  for (let i = 0; i < leafTips.count; i++) {
    const x = leafTips.getX(i),
      y = leafTips.getY(i),
      z = leafTips.getZ(i)
    const f = 0.94 + sin(13 * x - 25 * z + 18 * y) * 0.112
    leafTips.setXYZ(i, x * f, y * f, z * f)
  }
  for (let i = 0; i < 195; i++) {
    const x = rand() * 94 - 44,
      z = rand() * 61 - 22
    if (
      hypot(x, z) < 15 ||
      (z > 8 && z < 19 && x > 30) ||
      (x > 24 && abs(z + 19) < 4.3) ||
      abs(z) < 4.92 ||
      abs(x - 24) < 4 ||
      (z < 0 && x > -33 && x < 22 && z < -7.22) ||
      (z > 0 && x < -14 && z < 10) ||
      (z < 0 && x < -7 && x > -36)
    )
      continue
    const r = rand() * 1.43 + 0.44
    for (let j = 0; j < 4; j++)
      shape(
        rand() < 0.52 ? green : ivy,
        clump,
        x + r * rand(),
        r * rand() * 0.58,
        z + r * rand(),
        r,
        r * (0.57 + rand() * 0.49),
        r * 0.86,
        rand() * PI,
      )
  }
  // Wooded perimeter behind the research lawns. A dense lower storey
  // breaks up the long sight lines between high crowns.
  for (let i = 0; i < 310; i++) {
    const a = (i * PI * 2) / 310
    const r = 72 + rand() * 15
    const x = r * sin(a),
      z = r * cos(a)
    if ((x > 0 && abs(z) < 46) || (x > 21 && x < 27) || (x < -49 && z < -61)) continue
    const size = 4 + rand() * 4
    shape(i % 3 ? green : '2c4527', clump, x, 1.9, z, size, 5 + rand() * 9, size, rand() * PI)
  }
  for (let i = 0; i < 29; i++)
    shape(
      i % 3 ? green : '2c4527',
      clump,
      126 + rand() * 15,
      2.1,
      -47 + i * 3.5,
      8,
      8 + rand() * 10,
      8,
      rand() * PI,
    )
  for (let i = 0; i < 38; i++) {
    const x = -68 + rand() * 99,
      z = -48 - rand() * 15
    if (abs(x - 24) > 4 && x < -9) tree(x, z, 12 + rand() * 8, false, false, false, ground(x, z))
  }
  for (let i = 0; i < 44; i++) {
    const x = rand() * 74 - 42,
      z = rand() * 34 + 12
    if (abs(x - 24.2) > 3.87 && !(x > 30 && z < 20))
      tree(x, z, 4.5 + rand() * 7, false, false, false, ground(x, z))
  }
  for (const [x, z, h] of [
    [-38, -14, 9],
    [-38, -4, 9],
    [-36, 10, 9],
    [-18, -20, 10],
    [-20, -15, 12],
    [0, -28, 22],
    [3, -31, 23],
    [-8, -25, 21],
    [33, 7, 12],
    [48, 7, 13],
    [58, 6, 18],
    [80, 7, 15],
    [88, -6, 19],
    [93, 6, 19],
    [109, -7, 18],
    [50, -8, 13],
  ]) {
    tree(x, z, h, false, false, false, ground(x, z))
  }
  for (const [x, z] of [
    [5.4, 56],
    [17, 57],
    [28, 59],
    [-38, 8],
    [-22, 48],
    [38, 37],
    [47, 25],
    [99, -5],
    [110, 6],
  ]) {
    tree(x, z, 9 + sin(x) * 2, false, false, false, ground(x, z))
  }
  const leaves = new Map()
  function blade(key, a, b, c) {
    if (!leaves.has(key)) leaves.set(key, [])
    leaves.get(key).push(...a, ...b, ...c)
  }
  // Individual lanceolate leaves and rough shaded cores on the foreground shrubs.
  for (let i = 0; i < 100; i++) {
    const x = rand() * 32 - 13,
      z = i % 3 === 0 ? -6 - rand() * 2 : 4.85 + rand() * 9
    if ((z < 0 && x < 0) || (x < -5 && z < 7)) continue
    const r = 0.28 + rand() * 0.76
    // Low sprays on projecting twigs obscure the woody centre.
    shape(green, shrub, x, r * 0.06, z, r * 0.63, r * 0.47, r * 0.69, r * PI)
    for (let j = 0; j < 49; j++) {
      const a = j * 2.4,
        t = rand(),
        d = r * Math.sqrt(1 - t * t)
      const px = x + d * cos(a),
        pz = z + d * sin(a),
        h = r * (0.15 + 0.76 * t)
      const c = 0.167 * cos(a),
        s = 0.167 * sin(a)
      const tip = [px + c, h + 0.05 + 0.067 * rand(), pz + s]
      const left = [px - s * 0.46, h, pz + c * 0.46],
        right = [px + s * 0.46, h, pz - c * 0.46]
      const k = rand() < 0.48 ? green : ivy
      blade(k, left, tip, right)
      const crotch = [x+(px-x)*0.39, h*0.26-0.048, z+(pz-z)*0.39]
      blade(green,crotch,left,right)
      blade(green,crotch,right,left)
      blade(k, right, tip, left)
    }
  }
  for (let i = 0; i < 1850; i++) {
    const x = rand() * 27 - 11.7,
      z = (1.96 + rand() ** 2 * 3) * (i % 2 ? -1 : 1)
    if ((x < -6.84 && abs(z) < 4.51) || (z < 0 && abs(z + (x + 10.42) * 1.71) < 2.27)) continue
    const size = rand() * 0.18 + 0.078
    for (let j = 0; j < 5; j++) {
      const a = rand() * PI * 2,
        l = size * (0.31 + rand()),
        w = 0.014 + 0.015 * rand()
      const tip = [x + cos(a) * l, l * (0.45 + rand()), z + sin(a) * l]
      const A = [x - w * sin(a), -0.064, z + w * cos(a)],
        B = [x + w * sin(a), -0.064, z - w * cos(a)]
      const k = rand() < 0.6 ? ivy : rand() < 0.48 ? green : '819348'
      blade(k, A, tip, B)
      blade(k, B, tip, A)
    }
  }
  // Low leaf rosettes spread around the tree bases. Two tapered triangles
  // per leaf give the understory a serrated outline even when zoomed in.
  for (const [x, z] of grove) {
    if (hypot(x, z) > 23) continue
    const r = 0.81 + 0.4 * rand()
    shape('37431d', clump, x, -0.055, z, r, 0.078, r * 0.76, rand() * PI)
    for (let k = 0; k < 45; k++) {
      const a = rand() * 2 * PI,
        d = 0.35 + rand() * 1.71
      const px = x + cos(a) * d,
        pz = z + sin(a) * d
      if (abs(pz) < 2.38 || (pz < -8.4 && px > 0) || (px < -14 && abs(pz) < 9.53)) continue
      for (let j = 0; j < 8; j++) {
        const b = j * 2.4 + rand(),
          l = 0.065 + rand() * 0.22,
          h = 0.49 * l + rand() * 0.28
        const c = l * cos(b),
          s = l * sin(b),
          k = rand() < 0.47 ? '819348' : ivy
        const A = [px, -0.069, pz],
          B = [px + c * 0.54 - s * 0.16, h, pz + s * 0.54 + c * 0.16],
          C = [px + c * 0.54 + s * 0.16, h, pz + s * 0.54 - c * 0.16],
          D = [px + c, h * 0.79, pz + s]
        blade(k, A, B, C)
        blade(k, B, D, C)
      }
    }
  }
  for (let i = 0; i < 3400; i++) {
    const x = rand() * 28 - 6.81,
      z = (1.745 - rand() ** 4 * 1.64) * (i % 2 ? -1 : 1)
    const a = rand() * PI * 2,
      l = 0.034 + rand() * 0.058,
      b = sin(a) * l,
      c = cos(a) * l
    const k = ['947750', '886446', 'b69a58', bark][i % 4]
    const center = [x - b * 0.42, 0.02, z + c * 0.42]
    blade(k, [x - c, 0.013, z - b], center, [x + c, 0.014, z + b])
  }
  for (const [key, v] of leaves) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    shape(key, g, 0, 0, 0)
  }
  reset()
}
