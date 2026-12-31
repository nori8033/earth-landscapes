import { nursery } from '../../../../../garden.mjs'
// Nakanoshima. Metres measured along the local street grid (OSM).
// The observer is on the Science Museum side of the street.
export default function island({ box, ring, shape, T, path, startSection, tree, beacon }) {
  const metal = '838e9a',
    bright = 'c4c7cd',
    dark = '414f5e',
    black = '24272a',
    stone = '9c9a94',
    pearl = 'e5e7eb'
  const bronze = '79614e',
    sand = 'c8b5a6',
    granite = '9f7772',
    curb = 'b7b2ac',
    slate = '5a616c'
  let state = 731
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  let bedSeed = 2727
  const scatter = () => (bedSeed = (bedSeed * 16807) % 2147483647) / 2147483647
  const leaf = nursery(T, shape, scatter)
  const axis = 0.54,
    c = Math.cos(axis),
    s = Math.sin(axis)
  const east = (x, z) => x * c + z * s,
    south = (x, z) => z * c - x * s
  const section = (x, z, a = 0) => startSection(east(x, z), south(x, z), axis + a)
  const plant = (x, z, h, oak = false, y = 0) =>
    tree(east(x, z), south(x, z), h, Math.hypot(x, z) < 44, false, oak, y)
  const rod = (k, p, q, r = 0.074) => {
    const a = new T.Vector3(...p),
      b = new T.Vector3(...q)
    const geo = new T.CylinderGeometry(r, r, a.distanceTo(b), 6, 1, true)
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()),
    )
    shape(k, geo, ...a.lerp(b, 0.5).toArray())
  }
  function slab(k, points, h) {
    const profile = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
    shape(k, new T.ShapeGeometry(profile).rotateX(-Math.PI / 2), 0, h, 0)
  }
  function rail(x, z, X, Z, y = 0, n = 10) {
    for (const level of [0.38, 0.98, 1.18])
      rod(metal, [x, y + level, z], [X, y + level, Z], level === 1.18 ? 0.048 : 0.023)
    for (let i = 0; i <= n; i++)
      box(metal, x + ((X - x) * i) / n, y + 0.59, z + ((Z - z) * i) / n, 0.077, 1.18, 0.077)
  }
  function lantern(x, z, h, y) {
    ring(dark, x, y, z, 0.13, 0.42, 0.12, 10)
    ring(slate, x, y + 0.4, z, 0.082, h - 0.41, 0.048, 10)
    ring('lamp', x, y + h - 0.08, z, 0.14, 0.21, 0.31, 12)
    ring(metal, x, y + h + 0.13, z, 0.34, 0.118, 0.087, 12)
  }
  function seat(x, z, len, y = 0) {
    for (let j = -3; j <= 3; j++) box(bronze, x, y + 0.455, z + j * 0.086, len, 0.064, 0.075)
    for (const dx of [-0.39, 0.39]) {
      box(dark, x + dx * len, y + 0.213, z, 0.098, 0.432, 0.48)
      box(metal, x + dx * len, y + 0.038, z, 0.31, 0.073, 0.53)
    }
  }
  const court = section(0, 0)
  // The Tosabori and Dojima banks diverge on the west side of the island.
  const banks = [
    [-930, -138, -85, 193, 255],
    [-478, -211, -135, 141, 202],
    [-315, -262, -194, 136, 196],
    [-164, -272, -199, 132, 191],
    [-83, -271, -194, 129, 188],
    [51, -258, -183, 105, 164],
    [107, -252, -168, 93, 145],
    [209, -216, -133, 73, 125],
    [278, -192, -107, 56, 99],
    [353, -159, -78, 71, 109],
    [495, -98, -24, 128, 185],
    [930, 56, 130, 288, 355],
  ]
  function band(k, first, last, h) {
    const side = (i) => banks.map((b) => [b[0], typeof i === 'number' ? b[i] : i(b)])
    slab(k, [...side(first), ...side(last).reverse()], h)
  }
  band('93918b', () => -1000, 1, -1.36)
  band('water', 1, 2, -4)
  band(curb, 2, 3, -1.36)
  band('water', 3, 4, -4)
  band('93918b', 4, () => 1000, -1.36)
  for (let j = 1; j < 5; j++)
    for (let i = 1; i < banks.length; i++) {
      const [x] = banks[i - 1],
        [X] = banks[i]
      const z = banks[i - 1][j],
        Z = banks[i][j]
      box(
        stone,
        (x + X) / 2,
        -2.83,
        (z + Z) / 2,
        Math.hypot(X - x, Z - z) + 0.35,
        3.56,
        1.32,
        Math.atan2(z - Z, X - x),
      )
    }
  for (const [x, z, len] of [
    [-163, -235, 80],
    [94, -211, 84],
    [-163, 161, 65],
    [83, 128, 67],
  ]) {
    box(stone, x, -1.66, z, 16, 1.28, len)
    for (const dx of [-7.89, 7.89]) {
      box(dark, x + dx, -0.53, z, 0.19, 1.11, len)
      box(metal, x + dx, 0.055, z, 0.27, 0.15, len)
    }
  }
  // 常安裏町通 ends at Naniwa-suji in the west. The eastern
  // continuation is offset across Taminobashi-suji, then turns behind the shops.
  const roadZ = (x) => -5.76 - x * 0.019
  path(slate, -158, roadZ(-158), 80, roadZ(80), 7.2, -1.328)
  path(slate, 78, roadZ(78), 93, -13, 7.24, -1.326)
  path(slate, 92, -13, 168, 8, 7.06, -1.325)
  for (const side of [-1, 1]) {
    const z = -13 + side * 2.62
    path(pearl, 94, z + 0.56, 165, z + 20.17, 0.123, -1.29)
    path('paving', 94, z + 0.56 + side * 2.15, 166, z + 20.44 + side * 2.15, 2.12, -1.18)
  }
  path(slate, 94, -176, 86, -10, 13.45, -1.314)
  path(slate, 86, -11, 84, 96, 13.45, -1.315)
  path(slate, -162, -200, -164, 135, 21, -1.314)
  path('grass', -162, -200, -164, 135, 5.8, -1.17)
  path('paving', -176, -139, -177, 110, 5.6, -1.16)
  rail(-174.1, -67, -174.6, 59, -1.16, 38)
  for (let i = 0; i < 9; i++) {
    box(pearl, 75.7, -1.312, -10.73 + i * 0.79, 3.3, 0.05, 0.39)
    box(pearl, -149, -1.312, -6.1 + i * 0.79, 3.3, 0.05, 0.39)
  }
  // Tree-lined median and the low fence across the T intersection.
  for (let i = -6; i <= 6; i++) {
    const z = i * 8.7 - 1
    plant(-163 - z * 0.006, z, 9.2 + 1.4 * Math.sin(i * 1.4), false, -1.17)
    box('38542c', -163 - z * 0.006, -0.85, z, 2.96, 0.74, 8.76)
    if (i % 3 === 0) lantern(-158.7, z + 5.14, 8.7, -1.36)
  }
  box(stone, -181, -0.39, 0, 0.36, 1.95, 156)
  for (let i = -5; i <= 5; i++) {
    const z = i * 9.47 - 9.77
    if (i) plant(78 - z * 0.038, z, 6.74 + 1.73 * Math.sin(i * 2.27), true, -1.36)
    if (i < -1) plant(94 - z * 0.041, z + 5.1, 7.87 + Math.sin(i), false, -1.36)
  }
  // Kerb returns at the junctions and the planted setback of the corner shops.
  for (const side of [-1, 1]) {
    path('paving', -151, -3.1 + side * 5.17, -151 + side * 0.39, -3.1 + side * 57, 2.4, -1.157)
    path('paving', 77.5, -7.28 + side * 4.44, 77.5 - side * 1.77, -7.28 + side * 56, 2.49, -1.152)
    path(pearl, -154, -3 + side * 5.7, -154, -3 + side * 56, 0.17, -1.29)
    path(pearl, 80.12, -8.3 + side * 5.62, 80.12 - side * 1.8, -8.3 + side * 56, 0.17, -1.29)
    box(pearl, side === 1 ? 72.81 : -146.54, -1.318, side === 1 ? -5.53 : -4.64, 0.35, 0.05, 3.16)
  }
  for (const [x, z] of [
    [-142, -11],
    [-127, -12],
    [-106, -11.9],
    [-83, -12.4],
    [-66, -12.57],
    [99, -19],
    [104, -17.2],
    [116, -14.5],
    [122, -12],
  ]) {
    const h = 5.63 + Math.sin(x * 1.4)
    box(stone, x, -1.12, z, 4.6, 0.48, 1.59)
    box('grass', x, -0.87, z, 4.42, 0.13, 1.5)
    plant(x, z, h, false, -0.81)
  }
  box('paving', 9, -0.702, 38, 140, 1.4, 79)
  box(curb, 9, -0.7, -1.49, 140, 1.41, 0.34)
  for (let i = -4; i <= 4; i++) {
    const x = i * 7 + 0.45
    ring(metal, x, 0, -1.23, 0.093, 0.7, 0.093, 12)
    ring('silver', x, 0.64, -1.23, 0.098, 0.084, 0.098, 12)
    ring('lamp', x, 0.72, -1.23, 0.074, 0.035, 0.074, 12)
  }
  // The decking ends to the west at the circular flights of red granite steps.
  for (let i = 0; i < 12; i++) {
    const r = 9.31 - i * 0.361
    ring(granite, -23.6, i * 0.158, 12, r, 0.159, r, 72)
    ring(sand, -23.6, i * 0.158 + 0.135, 12, r + 0.028, 0.025, r + 0.028, 72)
  }
  ring(stone, -23.6, 1.9, 12, 3.9, 0.38, 3.9, 46)
  ring('grass', -23.6, 2.26, 12, 3.75, 0.08, 3.75, 46)
  for (let i = 0; i < 3; i++) plant(-24.7 + 1.54 * i, 11.5 + Math.sin(i * 3), 4.2 + 2 * rand(), i === 1, 2.28)
  // Inlaid arcs stop before the approach to the front doors.
  for (const [r, width, finish] of [
    [6.5, 0.17, stone],
    [6.73, 0.072, sand],
    [11.2, 0.11, granite],
  ]) {
    shape(
      finish,
      new T.RingGeometry(r, r + width, 64, 1, 0.16, Math.PI * 0.91).rotateX(-Math.PI / 2),
      -9,
      0.014,
      28.4,
    )
  }
  for (let i = -2; i <= 2; i++) box(stone, -19 + i * 2.16, 0.006, 25.7, 2.07, 0.026, 1.05)
  // Garden separating the two museum entrances and the path toward the river.
  slab(
    'grass',
    [
      [19, 26],
      [27, 17],
      [35, 14],
      [41, 29],
      [55, 49],
      [49, 63],
      [32, 51],
      [29, 35],
    ],
    0.026,
  )
  const edge = [
    [19, 26],
    [27, 17],
    [35, 14],
    [41, 29],
    [55, 49],
    [49, 63],
    [32, 51],
    [29, 35],
    [19, 26],
  ]
  for (let i = 1; i < edge.length; i++) {
    const [x, z] = edge[i - 1],
      [X, Z] = edge[i]
    box(
      granite,
      (x + X) / 2,
      0.09,
      (z + Z) / 2,
      0.39,
      0.18,
      Math.hypot(X - x, Z - z) + 0.13,
      Math.atan2(X - x, Z - z),
    )
  }
  for (const [x, z, h] of [
    [27, 20, 4.2],
    [30, 22, 6.8],
    [34, 17, 4.5],
    [36, 21, 6],
    [40, 33, 7.8],
    [45, 40, 7],
    [48, 49, 8],
    [34, 32, 3],
  ])
    plant(x, z, h, x === 30 || x === 45)
  // A tilted solar exhibit on the edge of the planting.
  box(stone, 23.8, 0.5, 22.9, 1.53, 0.96, 1.02)
  shape('b74b34', new T.CylinderGeometry(0.51, 0.51, 2.35, 28).rotateZ(1.42), 23.8, 1.49, 22.9)
  for (let i = 0; i < 5; i++) {
    const x = 63 + i * 1.2
    ring('silver', x, 0, 63, 0.145, 0.68, 0.145, 10)
  }
  seat(28, 15.1, 3.42)
  for (const [x, z] of [
    [17, 23],
    [-28, 21],
    [-34, 20],
    [25, 15],
    [51, 34],
    [-37, 9],
    [13, 0.74],
    [-14, 1.2],
  ])
    lantern(x, z, 4.12, 0)
  for (let i = -3; i < 5; i++) {
    const x = -45 + i * 3.61
    const h = 4 + rand() * 5
    plant(x, 7.4 + rand() * 3, h, i % 3 === 0)
  }
  box('grass', -42, 0.032, 8.7, 26, 0.092, 6)
  // Connecting deck, broad plaza stairs, access ramp and handrails.
  box(granite, 35.2, 1.53, 3.5, 24.4, 3.1, 7.8)
  for (let i = 0; i < 5; i++) box('79614e', 22.99, 0.32 + i * 0.611, 3.5, 0.051, 0.026, 7.77)
  for (let i = 0; i < 6; i++) box('79614e', 22.99, 1.55, -0.23 + i * 1.51, 0.046, 3.08, 0.026)
  for (let i = 0; i < 17; i++) {
    box(granite, 33.05, (3.103 - i * 0.179) / 2, 7.58 + i * 0.347, 20.54, 3.103 - i * 0.179, 0.369)
    box(curb, 33.05, 3.098 - i * 0.179, 7.76 + i * 0.347, 20.54, 0.025, 0.057)
  }
  for (const x of [23.13, 32, 42.13]) {
    rod(metal, [x, 4.1, 7.47], [x, 1.11, 13.13], 0.053)
    for (let i = 0; i < 4; i++) box(metal, x, 3.54 - 0.99 * i, 7.6 + i * 1.81, 0.062, 1.15, 0.062)
  }
  box(black, 32.47, 2.78, -10.88, 5.18, 0.77, 23.66)
  box(slate, 32.47, 3.21, -10.88, 5.03, 0.18, 23.66)
  for (const x of [29.94, 35]) {
    box(slate, x, 3.65, -10.88, 0.19, 0.82, 23.66)
    rail(x, -22.7, x, 0.91, 3.25, 24)
    for (let i = 0; i < 4; i++) box('lamp', x + 0.1, 3.74, -3.7 - i * 5, 0.09, 0.094, 0.43)
  }
  for (let i = 0; i < 37; i++) box(metal, 32.47, 3.301, -22.32 + i * 0.622, 4.94, 0.011, 0.018)
  for (let i = -3; i <= 3; i++) box(metal, 32.47 + i * 0.621, 3.302, -10.92, 0.018, 0.012, 23.31)
  // Fascia, transverse floor beams and the shoes over the two roadside piers.
  for (const x of [30.8, 34]) {
    box(black, x, 0.5, -14, 0.54, 3.86, 0.64)
    box(dark, x, 2.35, -14, 0.83, 0.24, 0.96)
    box(slate, x, -1.16, -14, 0.84, 0.39, 0.92)
  }
  for (let i = 0; i < 13; i++) box(black, 32.47, 2.38, -21.71 + i * 1.82, 5.15, 0.25, 0.134)
  for (const x of [29.91, 35.03]) {
    box('34373a', x, 3.07, -10.88, 0.14, 1.75, 23.64)
    box(metal, x, 3.94, -10.88, 0.169, 0.044, 23.66)
    for (let i = 1; i < 16; i++) box(black, x, 3.1, -22.68 + i * 1.48, 0.15, 1.58, 0.023)
  }
  // Stair-side coping along the landing. The handrail turns down at each end.
  for (const x of [23.13, 32, 42.13]) {
    rod(metal, [x, 1.11, 13.13], [x, 1.11, 13.48], 0.053)
    rod(metal, [x, 1.11, 13.48], [x, 0.07, 13.48], 0.043)
  }
  rail(23.06, -0.36, 29.87, -0.36, 3.08, 10)
  rail(35, -0.36, 47, -0.36, 3.08, 10)
  rail(23.06, -0.36, 23.06, 7.24, 3.08, 8)
  for (let i = 0; i < 31; i++) {
    const z = 4 + i * 0.78
    box(granite, 43.92, 1.5 - i * 0.049, z, 3.08, 3.1 - i * 0.098, 0.84)
    box(metal, 42.42, 3.58 - i * 0.098, z, 0.067, 1.14, 0.067)
  }
  rod('silver', [42.42, 4.16, 4], [42.42, 1.22, 27.4], 0.055)
  court()
  // The National Museum of Art is mainly underground. Only the glass entry
  // and stainless-steel canes are above the plaza.
  const art = section(0, 0)
  const V = (x, y, z) => new T.Vector3(x, y, z)
  function tube(curve, r, n = 23, k = 'silver') {
    shape(k, new T.TubeGeometry(curve, n, r, 7, false), 0, 0, 0)
  }
  // Tapered glazed pavilion. Shorter ribs frame the lobby, taller ones
  // continue over the glass and fan out above the circulation ramp.
  const arch = (a, t) =>
    V(
      47 + 9 * t - 10.4 * Math.cos(a),
      0.11 + Math.sin(a) * (11.5 - 1.57 * t),
      9 + 17 * t - 3.3 * Math.sin(a / 2),
    )
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const pts = Array.from({ length: 15 }, (_, j) => arch((Math.PI * j) / 14, t))
    tube(new T.CatmullRomCurve3(pts), 0.14, 18)
    if (!i) continue
    for (let j = 0; j < 14; j++) {
      const a = pts[j],
        b = pts[j + 1],
        q = arch((Math.PI * j) / 14, (i - 1) / 8),
        r = arch((Math.PI * (j + 1)) / 14, (i - 1) / 8)
      const p = new T.BufferGeometry().setFromPoints([a, q, b, b, q, r])
      shape('glass', p.translate(-a.x, -a.y, -a.z), a.x, a.y, a.z)
    }
  }
  for (let j = 0; j <= 14; j++) {
    const a = arch((Math.PI * j) / 14, 0),
      b = arch((Math.PI * j) / 14, 1)
    rod(metal, a.toArray(), b.toArray(), 0.082)
  }
  for (let j = -5; j <= 5; j++) {
    const h = 11.42 * Math.sqrt(1 - (j / 5.62) ** 2)
    const z = 6.92 - j * 0.3
    box('atriumWindow', 47 + j * 1.87, h / 2, z, 1.91, h, 0.23, 0.16)
    box(metal, 47 + j * 1.87 - 0.926, h / 2, z + 0.14, 0.11, h, 0.25, 0.16)
  }
  box('shopWindow', 40, 2.11, 12, 5.21, 4.23, 6.62, 0.43)
  box('silver', 39.81, 4.28, 12, 5.91, 0.2, 7.33, 0.43)
  for (let j = 0; j < 7; j++) {
    box(bright, 36.1 + j * 0.456, 2.1, 9.5 + j * 0.99, 0.124, 4.18, 0.123)
    box('lamp', 36.51 + j * 0.455, 4.12, 9.5 + j * 0.99, 0.19, 0.096, 0.48)
  }
  // Each arc bends from the low southern prow towards the northwest.
  const ribs = []
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const curve = new T.CubicBezierCurve3(
      V(63 - t * 4, 0.12, 64 - t * 23),
      V(61 - t * 2, 9 - t * 6, 29 - t * 17),
      V(65 - t * 4, 32 - t * 16, -2 + t * 6),
      V(31 + 12 * t, 33 - 16 * t, 22 + 10 * t),
    )
    tube(curve, i === 0 || i === 8 ? 0.25 : 0.158, 36)
    ribs.push(curve)
  }
  for (let j = 0; j < 8; j++) {
    const pts = ribs.map((r, i) => r.getPoint(Math.min(1, 0.26 + 0.101 * j + 0.003 * i)))
    tube(new T.CatmullRomCurve3(pts), 0.077, 10, metal)
  }
  tube(new T.CatmullRomCurve3(ribs.map((r) => r.getPoint(1))), 0.097, 12)
  for (const t of [0.44, 0.64, 0.83, 1])
    rod(metal, ribs[0].getPoint(t).toArray(), ribs[8].getPoint(Math.max(0.1, t - 0.16)).toArray(), 0.077)
  for (let i = 0; i < 4; i++) {
    const t = i / 3
    const apex = ribs[0].getPoint(0.95 - t * 0.28)
    const foot = ribs[8].getPoint(0.98 - t * 0.34)
    rod('silver', apex.toArray(), foot.toArray(), 0.114)
    rod(metal, foot.toArray(), [40 + t * 11, 10.8, 16 - t * 4.9], 0.119)
  }
  for (let i = 0; i < 5; i++) {
    const curve = new T.CubicBezierCurve3(
      V(61, 0, 58 - i * 3),
      V(52, 3 + i * 1.5, 29),
      V(41, 17 - i, 6),
      V(61 + i * 0.75, 20 - i * 1.9, 1 + i * 0.4),
    )
    tube(curve, 0.169)
  }
  for (let i = 0; i < 5; i++) {
    const curve = new T.CubicBezierCurve3(
      V(61 - i * 1.7, 0, 32),
      V(47 - i * 2.4, 16.2, 26),
      V(31 + i, 0.2 + 17 - i, 18),
      V(36 + i * 0.5, 1, 6),
    )
    tube(curve, 0.156)
  }
  for (let j = 0; j < 7; j++) {
    const t = j / 6
    rod(bright, [61 + t * 2, 20 - 7 * t, 1 + t * 1.6], [63, 0.1, 11 + t * 22], 0.091)
  }
  for (let i = 0; i < 4; i++) {
    const x = 38.35 + i * 2.27
    tube(
      new T.CubicBezierCurve3(
        V(x, 0, 24.3 + i * 0.76),
        V(x - 1.26, 14, 18),
        V(x + 0.53, 14, 11),
        V(x + 5.06, 0, 6.4),
      ),
      0.14,
      21,
    )
  }
  for (let i = 0; i < 4; i++) {
    const x = 58.69 + i * 1.31
    rod(metal, [x, 0.1, 61], [x, 2.51, 35], 0.119)
  }
  // Flush display cases at the public approach and the trees along the curb.
  for (let i = 0; i < 3; i++) {
    box(black, 47 + i * 1.47, 1.27, 40, 1.47, 2.57, 0.37)
    box(i === 0 ? pearl : dark, 47 + i * 1.47, 1.32, 40.19, 1.26, 2.14, 0.073)
  }
  for (let i = 0; i < 8; i++) plant(69.5, 4 + i * 8, 6 + rand() * 4.5)
  art()

  // The black precast panels, recessed window and planted upper walk of
  // the Nakanoshima Museum of Art, seen from the opposite side of the street.
  const cube = section(32, -55, -0.035)
  const wall = '29292e'
  box('blueWindow', 0, 4.71, 0, 64, 12.16, 61)
  box(curb, 0, 2.45, 30, 76, 1.59, 12.6)
  box(stone, 0, 0.27, 30, 69, 3.27, 5.07)
  for (let i = -4; i <= 4; i++) {
    box('gridWindow', i * 7.33, 0.23, 32.65, 6.42, 2.92, 0.3)
    box(black, i * 7.33, 6.68, 31.03, 0.29, 6.98, 0.32)
    box('lamp', i * 7.33, 9.27, 32.96, 1.09, 0.153, 0.33)
  }
  box(black, 0, 22.74, 0, 68, 26.1, 67)
  for (let i = 0; i < 50; i++) {
    const x = (i - 24.5) * 1.36
    for (let j = 0; j < 13; j++) {
      const tone = rand() > 0.7 ? '2c2c32' : wall
      box(tone, x, 10.697 + j * 2.006, 33.522, 1.331, 1.979, 0.12)
    }
    box('34373a', -34.04, 22.74, x * 0.985, 0.084, 26.1, 0.046)
  }
  box(dark, -7.2, 30.26, 33.64, 11.74, 10.3, 0.16)
  box('atriumWindow', -7.2, 30.27, 33.77, 11.23, 9.86, 0.18)
  for (let j = 0; j < 7; j++) {
    const x = -12.78 + j * 1.86
    box(metal, x, 30.27, 33.86, 0.081, 9.86, 0.11)
    if (j < 6) rod(metal, [x, 32.8, 33.87], [x + 1.86, 30.41, 33.87], 0.057)
  }
  box('atriumWindow', -34.11, 27.1, -1, 0.13, 16.63, 5.02)
  box('atriumWindow', -34.11, 20.18, -6, 0.13, 2.77, 6.43)
  for (let side of [-1, 1]) {
    box('grass', side * 19, 3.37, 34.41, 31, 0.31, 2.81)
    rail(side * 3.76, 36.15, side * 34.9, 36.15, 3.26, 22)
    for (let i = 0; i < 8; i++) {
      const x = side * (4.43 + 4.18 * i + 0.74 * (scatter() - 0.5)),
        z = 35 - rand() * 1.59
      const u = 32 + x - z * 0.035,
        v = z - 55 + x * 0.035
      plant(u, v, 1.86 + rand() * 2.47, false, 3.49)
    }
  }
  // Ground-level perimeter strip and its small lamps.
  for (let i = -4; i <= 4; i++) {
    const x = i * 7.2
    if (!i) continue
    box(stone, x, -1.12, 40.62, 6.89, 0.56, 3.26)
    box('grass', x, -0.81, 40.62, 6.71, 0.11, 3.11)
    lantern(x + 2.58, 41.88, 3.76, -0.78)
    plant(x + 30.58, -14.2 + x * 0.035, 3.85 + rand() * 2.56, false, -0.86)
  }
  cube()
  const curbSection = section(0, 0)
  // Cast-iron drains and joints parallel to the plaza's street edge.
  box(metal, 0, 0.006, -0.747, 65, 0.022, 0.177)
  for (let i = -30; i <= 30; i++) {
    box(dark, i * 0.24, 0.022, -0.747, 0.034, 0.011, 0.14)
    box(stone, i * 0.48, 0.003, -1.12, 0.019, 0.018, 0.479)
  }
  for (const col of [-1, 1]) {
    const x = col * 8.7
    ring(metal, x, 0.001, 4.23, 0.349, 0.016, 0.349, 26)
    ring(dark, x, 0.017, 4.23, 0.317, 0.008, 0.317, 26)
    for (let j = -3; j <= 3; j++)
      box(metal, x, 0.026, 4.23 + j * 0.081, Math.sqrt(0.334 - j * j * 0.025), 0.007, 0.027)
  }
  for (const [a, b] of [
    [-53, -17],
    [-17, 16],
    [16, 29.96],
    [35, 75],
  ]) {
    rail(a, -1.315, b, -1.315, 0, Math.round((b - a) / 1.64))
    box('b4c6d7', (a + b) / 2, 0.209, -1.316, b - a, 0.272, 0.046)
  }
  // Tactile strips, stringers and descending handrails at the end of
  // the raised court. The lower landing feeds the street-level footpath.
  rail(-53, -1.315, -60.97, -1.315, 0, 5)
  box('paving', -63, -1.264, 0.13, 4.55, 0.236, 2.98)
  for (let i = 0; i < 7; i++) {
    const x = -61.17 - i * 0.337,
      h = 1.12 - i * 0.16
    box(stone, x, -1.28 + h / 2, 0.09, 0.342, h, 2.89)
    box(bright, x - 0.133, -1.269 + h, 0.09, 0.061, 0.021, 2.88)
  }
  for (const z of [-1.315, 1.41]) {
    rod(metal, [-61, 1.15, z], [-63.46, 0.025, z], 0.045)
    rod(metal, [-63.46, 0.025, z], [-63.46, -1.16, z], 0.041)
    ring(metal, -61, -0.15, z, 0.044, 1.31, 0.044, 10)
  }
  box(sand, -60.56, 0.011, 0.09, 0.31, 0.025, 2.65)
  box(stone, -59.51, 0.38, 2.31, 2.98, 0.79, 1.62)
  plant(-59.24, 2.33, 5.17, false, 0.79)
  // Raised planting. Grass blades and low box hedges break up the tree line.
  function border(x, z, len, y, h, width = 0.91) {
    const blades = []
    for (let i = 0; i < len * 7; i++) {
      const u = x + (rand() - 0.5) * len,
        v = z + (rand() - 0.5) * width
      const size = h * (0.46 + 0.58 * rand())
      for (let k = 0; k < 7; k++) {
        const a = k * 2.41 + i * 0.55
        const w = 0.041 + rand() * 0.06
        const dx = Math.sin(a),
          dz = Math.cos(a)
        blades.push(
          u - w * dz,
          y,
          v + w * dx,
          u + w * dz,
          y,
          v - w * dx,
          u + dx * size * 0.51,
          y + size * (0.73 + 0.41 * rand()),
          v + dz * size * 0.51,
        )
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
    shape('8a9349', g, 0, 0, 0)
    // Clipped and trailing foliage on the two terrace levels.
    for (let j = 0; j < Math.ceil(len * 6); j++) {
      const u = x + ((j + scatter()) * len) / Math.ceil(len * 6) - len / 2
      const v = z + (scatter() - 0.5) * width * 0.79
      const angle = Math.atan2(-u, -v) + (scatter() - 0.5) * 1.9
      const colour = j % 6 === 0 ? 6 : scatter() > 0.66 ? 1 : 0
      leaf(colour, u, y, v, 0.53 + 0.44 * scatter(), h * (0.68 + 0.49 * scatter()), angle)
      leaf(7, u, y, v, 0.33 + 0.28 * scatter(), h * (0.51 + 0.21 * scatter()), angle + 1.1)
    }
  }
  // Cut stone along the rear curb and a narrow shrub bed in front of the stair wall.
  box(granite, 21, 0.213, 4.74, 3.49, 0.47, 7.16)
  box('grass', 21, 0.46, 4.74, 3.31, 0.072, 6.99)
  for (let i = 0; i < 5; i++) border(21, 2 + i * 1.37, 3.17, 0.48, 0.54)
  plant(20.81, 6.72, 4.28, false, 0.49)
  seat(19.11, 8.92, 3.61)
  border(25, 20.51, 3.36, 0.035, 0.67)
  border(36, 28.37, 7.18, 0.035, 0.92)
  border(-40, 6.49, 23, 0.082, 0.83)
  border(-23.6, 10.79, 5.96, 2.29, 0.63)
  for (let i = 0; i <= 6; i++) seat(-50 + i * 3.32, 4.54, 3.17)
  // Drainage grates, white outer lane markings and intermittent inner curb lines.
  for (const side of [-1, 1]) {
    // Interrupt the pavement, kerb and paint together at the service drive.
    const runs =
      side === -1
        ? [
            [-152, -20.56],
            [-13.28, 78.4],
          ]
        : [[-152, 78.4]]
    for (const [a, b] of runs) {
      const offset = side * 2.14
      const A = Math.max(-146, a),
        B = Math.min(73, b)
      path(pearl, A, roadZ(A) + offset, B, roadZ(B) + offset, 0.136, -1.303)
      for (let x = A; x < B - 2; x += 4)
        path(pearl, x, roadZ(x) + side * 2.49, x + 2, roadZ(x + 2) + side * 2.49, 0.138, -1.303)
      const edge = side * 3.68
      path(curb, a, roadZ(a) + edge, b, roadZ(b) + edge, 0.29, -1.122)
      const mid = side * 4.82
      box('paving', (a + b) / 2, -1.259, roadZ((a + b) / 2) + mid, b - a, 0.23, 2.04, 0.019)
    }
    const sideZ = side * 3.78 - 5.76
    for (let i = -8; i <= 8; i++) {
      const x = i * 6.1 + 1.55,
        drain = sideZ - x * 0.019 - side * 0.56
      if (side < 0 && x > -21 && x < -13) continue
      box(dark, x, -1.321, drain, 0.6, 0.035, 0.31)
      for (let j = -4; j < 5; j++) box(metal, x + j * 0.067, -1.298, drain, 0.031, 0.009, 0.27)
    }
  }
  curbSection()
  const garden = section(32, -55, -0.035)
  for (let i = -4; i <= 4; i++) {
    if (!i) continue
    border(i * 7.2, 41.54, 6.51, -0.78, 0.68)
    border(i * 7.2, 39.75, 6.18, -0.78, 0.56)
  }
  for (const side of [-1, 1]) {
    border(19 * side, 35.83, 30, 3.45, 0.67)
    for (let j = 0; j <= 24; j++) {
      const x = side * (4.2 + j * 1.2)
      const drop = Math.pow(rand(), 2) * 1.33 + 0.27
      if (j % 3 !== 0) rod('38542c', [x, 3.58, 36.29], [x + 0.12, 3.58 - drop, 36.44], 0.052)
    }
    for (let i = 0; i < 16; i++) {
      const x = side * (2.68 + i * 1.94)
      box(curb, x, 2.45, 36.32, 0.033, 1.57, 0.041)
      box(metal, x, 2.45, 36.315, 0.012, 1.59, 0.022)
    }
  }
  garden()
  // Inlaid stone ribbons in the approach to the planetarium. The gentle
  // curvature continues across the south path to the art pavilion.
  const paths = section(0, 0)
  function ribbon(x, z, w, h, func, k) {
    const pts = []
    for (let i = 0; i <= 56; i++) pts.push([x + (i * w) / 56, z + func(i / 56)])
    const edge = pts.map(([u, v]) => [u, v + h]).reverse()
    slab(k, [...pts, ...edge], 0.007)
  }
  for (let i = 0; i < 3; i++)
    ribbon(
      16 + i * 1.44,
      18.3 - i * 1.34,
      36 - i * 2.41,
      0.18,
      (t) => 47 * t * t + 1.56 * Math.sin(11 * t + i * 0.13),
      stone,
    )
  // Recessed entrance mats.
  box(slate, -19, 0.019, 25.84, 8.7, 0.031, 1.32)
  for (let j = 0; j < 21; j++) box(metal, -19, 0.039, 25.26 + j * 0.058, 8.63, 0.01, 0.017)
  // Short rail and signage on the raised garden side.
  rail(38.92, 54.4, 39.09, 62, 0.08, 9)
  for (let i = 0; i < 5; i++) plant(33.4 + i * 3.71, 75.1 - i * 0.42, 6.35 + rand() * 2.1)
  for (let j = 0; j < 3; j++) {
    const x = -39.8 - j * 3.8
    box(stone, x, 0.36, 16.25, 3.73, 0.78, 5.23)
    box('grass', x, 0.76, 16.25, 3.46, 0.115, 4.97)
    plant(x, 15.88, 4.19 + 2.91 * rand(), j === 0, 0.76)
    border(x, 14.61, 3.17, 0.78, 0.71)
  }
  border(47.28, 60.68, 10.3, 0.088, 0.84)
  border(41.36, 47.91, 9.31, 0.092, 0.96)
  for (let i = 0; i < 6; i++) {
    plant(39.6 + i * 1.61, 54 + i * 1.17, 1.43 + rand() * 2.71, i === 3)
  }
  paths()
  const street = section(0, 0)
  // Service drive and the low guard rail between the museums.
  // The lane passes the glass podium of Qross and doglegs behind it
  // towards Nakanoshima-dori at the Osaka University site.
  path(slate, -17, -6, -11, -118, 6.23, -1.317)
  path(slate, -10.9, -118, -33, -120, 6.23, -1.318)
  path(slate, -33, -120, -32, -175, 6.23, -1.319)
  path(slate, -84, -180, 19, -170, 9.41, -1.321)
  for (const [x, z] of [
    [-11, -118],
    [-33, -120],
  ])
    ring(slate, x, -1.35, z, 3.12, 0.035, 3.12, 20)
  for (const side of [-1, 1]) {
    const dx = side * 2.63
    path(pearl, -16.78 + dx, -10.39, -11 + dx, -117.98 + dx, 0.127, -1.29)
    path(pearl, -11 + dx, -117.98 + dx, -33 + dx, -120 + dx, 0.127, -1.29)
    path(pearl, -33 + dx, -120 + dx, -32 + dx, -169, 0.127, -1.29)
    const walk = side * 4.05
    path('paving', -16.8 + walk, -10.3, -11 + walk, -117.92 + walk, 1.91, -1.15)
    path('paving', -11 + walk, -117.92 + walk, -33 + walk, -120 + walk, 1.91, -1.15)
    path('paving', -33 + walk, -120 + walk, -32 + walk, -169, 1.91, -1.15)
    path(curb, -16.8 + side * 3.19, -9.58, -11 + side * 3.19, -117.9 + side * 3.19, 0.18, -1.121)
  }
  for (let j = 0; j < 5; j++) {
    const z = -48.5 - j * 14.4
    lantern(-20.83 - z * 0.054, z, 4.79, -1.16)
  }
  box('paving', -5.58, -1.26, -54, 6.44, 0.2, 82)
  box('paving', -7.09, -1.267, -12.98, 10.9, 0.2, 3.99)
  // Chamfer the two corners where the side drive meets the footway.
  slab(
    curb,
    [
      [-20.57, -9.04],
      [-21.32, -9.53],
      [-20.18, -10.86],
      [-19.89, -10.78],
    ],
    -1.118,
  )
  slab(
    curb,
    [
      [-13.28, -9.06],
      [-12.41, -9.57],
      [-13.22, -10.65],
      [-13.6, -10.63],
    ],
    -1.118,
  )
  for (let j = 0; j < 9; j++) {
    const z = -16.86 - j * 6.13
    box(metal, -6.3, -1.01, z, 4.19, 0.33, 5.96)
    box('grass', -6.3, -0.84, z, 4.04, 0.07, 5.78)
    plant(-6.3, z, 4.43 + rand() * 3.6, false, -0.84)
    border(-6.3, z + 2.09, 4.01, -0.8, 0.92, 1.13)
  }
  for (let i = 0; i < 7; i++) {
    const x = -10 + i * 1.38
    ring(dark, x, -1.34, -10, 0.056, 0.85, 0.058, 9)
    ring(bright, x, -0.63, -10, 0.06, 0.047, 0.06, 9)
  }
  for (let j = 0; j < 24; j++) {
    const z = -13.6 - j * 3.2
    box(slate, -9.29, -0.87, z, 0.09, 0.64, 0.09)
    if (j !== 23) box(metal, -9.29, -0.55, z - 1.6, 0.062, 0.061, 3.31)
  }
  box(stone, -29, -1.24, -38, 18.3, 0.27, 6.77)
  for (let j = 0; j < 4; j++) plant(-22.5 - j * 4.3, -36, 5.64 + rand() * 2.82, false, -1.03)
  box(metal, -22.89, 0.34, -28, 1.13, 3.45, 4.23)
  for (let j = 0; j < 13; j++) box(dark, -22.3, -0.95 + j * 0.2, -28, 0.054, 0.082, 3.84)
  // Power and telephone wires with a slight sag over the service road.
  // Return along the cross streets. End spans are behind N4 and the
  // art museum, even when zoomed along the wire run from the plaza.
  const poles = [
    [-149, -41],
    ...[-149, -122, -96, -72, -41, -5, 25, 53, 77].map((x) => [x, roadZ(x) - 4.08]),
    [95, -18],
    [97, -50],
  ]
  const contacts = new Map()
  for (const [i, [x, z]] of poles.entries()) {
    ring(metal, x, -1.36, z, 0.18, 12.3, 0.13, 12)
    ring(stone, x, -1.36, z, 0.198, 2, 0.182, 12)
    // Turn each crossarm with the span so the three phases keep
    // their spacing on the return around the corner.
    const [px, pz] = poles[i - 1] ?? poles[i]
    const [nx, nz] = poles[i + 1] ?? poles[i]
    const turn = Math.atan2(pz - nz, nx - px)
    box(dark, x, 9.96, z, 0.1, 0.125, 2.57, turn)
    box(dark, x, 8.8, z, 0.1, 0.125, 1.42, turn)
    if (i % 3 !== 0) ring(stone, x - 0.25, 7.75, z + 0.4, 0.33, 0.9, 0.33, 10)
    for (const [j, y, r] of [
      [-1, 10.39, 0.023],
      [0, 10.39, 0.023],
      [1, 10.39, 0.023],
      [0.57, 8.88, 0.036],
    ]) {
      const tip = V(x + j * Math.sin(turn), y, z + j * Math.cos(turn))
      if (y > 9) ring(pearl, tip.x, 10.06, tip.z, 0.072, 0.34, 0.086, 8)
      if (i) {
        const start = contacts.get(j)
        const mid = start.clone().lerp(tip, 0.5)
        mid.y -= start.distanceTo(tip) * (0.049 + j * 0.004)
        tube(new T.QuadraticBezierCurve3(start, mid, tip), r, 10, dark)
      }
      contacts.set(j, tip)
    }
    rod(metal, [x, 6.37, z], [x, 6.69, z + 1.36], 0.065)
    box(metal, x, 6.68, z + 1.36, 0.37, 0.13, 0.86)
    box('lamp', x, 6.59, z + 1.36, 0.31, 0.09, 0.71)
  }
  street()
  // Local rectangles also provide sight lines to the rooftop lights. Omit
  // the far corners when the line of sight passes through a nearer building.
  const distantBuildings = [
    [-10, 45, 65, 39, 31, 0],
    [-42, 43, 16, 27, 31, 0],
    [32, -55, 68, 67, 35.8, -0.035],
    [49, 17, 21, 15, 10, 0],
  ]
  function block(x, z, w, d, h, a = 0) {
    distantBuildings.push([x, z, w, d, h, a])
    return section(x, z, a)
  }
  const stoneWhite = 'e1e1e4',
    beige = 'b7aaa0'
  // Kansai Electric Power headquarters. A tall open frame and roof screens
  // project above the paired, slightly recessed office wings.
  const kepco = block(138, -40, 57, 48, 194, -0.36)
  box('atriumWindow', 0, 7.1, 0, 58, 16.9, 50)
  box('bronzeWindow', 0, 93.2, 0, 53, 157.4, 44.9)
  box(beige, 0, 15, 0, 58.6, 1.19, 48.5)
  for (let i = 0; i <= 34; i++) {
    const y = 15.6 + i * 4.55
    box(beige, 0, y, 0, 54.4, 1.24, 46.7)
    box(dark, 0, y - 0.62, 0, 54.44, 0.18, 46.77)
  }
  for (let sign of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      const high = i % 2 === 0
      box(beige, i * 6.85, high ? 96 : 86, sign * 23.3, high ? 1.52 : 0.72, high ? 195 : 173, 1.61)
      box(dark, i * 6.85, 86, sign * 24.16, 0.23, 171, 0.12)
    }
    for (let i = -3; i <= 3; i++) {
      const high = i % 2 !== 0
      box(beige, sign * 27, high ? 96 : 86, i * 5.8, high ? 1.68 : 1.26, high ? 195 : 173, 1.25)
      box(dark, sign * 27.88, 86, i * 5.8, 0.084, 171, 0.18)
    }
    box(beige, 0, 193, 23.3 * sign, 56.2, 1.79, 1.64)
    box(beige, 27 * sign, 193, 0, 1.74, 1.79, 46.82)
    box(beige, 0, 174.1, 23.3 * sign, 56.2, 1.92, 1.53)
    box(beige, 27 * sign, 174.1, 0, 1.63, 1.92, 46.82)
  }
  box(dark, 0, 182.5, 0, 29.3, 20, 25.83)
  for (let i = 0; i < 25; i++) box(metal, 0, 173 + i * 0.784, 0, 29.7, 0.26, 26.21)
  for (let i = 0; i < 3; i++)
    shape(pearl, new T.SphereGeometry(1.8, 14, 9), -14.5, 178 + 4.4 * i, 1, 1, 1.02, 1)
  for (let i = 0; i < 4; i++) {
    box(metal, -29.1, 11.32, i * 4.22 - 7.4, 0.87, 24.88, 0.92)
    box(metal, -24.2 + i * 5, 11.32, 25.41, 0.95, 24.88, 0.71)
  }
  box(beige, -20.9, 11.22, 17.8, 17, 25.13, 15.63)
  for (let i = 0; i < 6; i++) {
    box(dark, -29.46, 14.78, 12.65 + i * 2.22, 0.19, 16.34, 1.01)
    box(dark, -26.82 + i * 2.28, 14.78, 25.67, 1.01, 16.34, 0.19)
  }
  // Roof truss on the southwest elevation.
  box('b74b34', -20.39, 193.3, 24.4, 13.84, 1.06, 0.52)
  box('b74b34', -27.3, 184.8, 24.4, 0.74, 17.94, 0.52)
  kepco()
  // Nakanoshima Qross, glass podium, vertical white blades on the R&D
  // tower and horizontal ribbons on the lower hospital wing.
  const labs = block(-38.3, -77.4, 37.5, 54.4, 84.6, -0.042)
  box('atriumWindow', 0, 7.8, 0, 38, 18.38, 55)
  box(black, 0, 16.85, 0, 38.58, 2.17, 55.64)
  box('blueWindow', 0, 51.03, 0, 36.47, 66.79, 53.54)
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      box(stoneWhite, i * 3.59, 51.2, side * 26.96, 1.66, 66.58, 1.08)
      box(dark, i * 3.59 + 0.93, 51.2, side * 26.91, 0.085, 66.65, 0.94)
      box(black, i * 3.59, 7.28, side * 27.54, 0.39, 17.44, 0.42)
      box('lamp', i * 3.59, 5.62, side * 27.99, 1.64, 0.19, 0.16)
    }
    for (let i = -7; i <= 7; i++) {
      box(stoneWhite, side * 18.28, 51.2, i * 3.77, 1.17, 66.58, 1.68)
      box(black, side * 19.07, 7.1, i * 3.77, 0.44, 17.33, 0.34)
    }
  }
  box(stoneWhite, 0, 84.42, 0, 37.83, 0.53, 55.16)
  box(metal, 0, 6, 0, 41, 0.35, 58)
  labs()
  const med = block(-77.3, -79, 38, 55, 60.6, -0.042)
  box('blueWindow', 0, 29.5, 0, 38.61, 61.69, 54.75)
  for (let i = 0; i <= 10; i++) box(stoneWhite, 0, 6.42 + i * 5.32, 0, 39, 2.04, 55.28)
  med()
  for (const [x, z] of [
    [115, 44],
    [-91, -26],
  ]) {
    const n4 = x < 0,
      w = n4 ? 62 : 36,
      d = n4 ? 22 : 18,
      h = n4 ? 114.84 : 87.94,
      floors = n4 ? 32 : 25
    const end = block(x, z, w, d, h, n4 ? 0.011 : -0.021)
    box('shopWindow', 0, 3.12, 0, w - 2, 9, d - 1.73)
    box('hotelWindow', 0, (h + 6.1) / 2, 0, w - 2.8, h - 6.1, d - 2.84)
    for (let i = 0; i <= floors; i++) {
      const y = 6.8 + ((h - 7.8) * i) / floors
      box(n4 ? 'd8c9b9' : bright, 0, y, 0, w, 1.04, d)
      for (const side of [-1, 1]) {
        box(metal, 0, y + 0.63, d * 0.499 * side, w, 0.11, 0.098)
        box('silver', side * w * 0.499, y + 0.63, 0, 0.086, 0.12, d)
      }
    }
    box(pearl, 0, h - 0.42, 0, w + 0.38, 0.86, d + 0.38)
    box(slate, 0, h + 0.95, 0, w * 0.63, 1.95, d * 0.58)
    for (const side of [-1, 1]) {
      for (let j = -4; j <= 4; j++) {
        box(stone, j * (w / 9.55), h / 2, d * 0.44 * side, 0.3, h, 1.39)
        box('lamp', j * (w / 9.55), 6, side * (d * 0.5 - 0.2), 0.47, 0.11, 0.53)
      }
      for (let j = -2; j <= 2; j++) box(pearl, side * (w / 2 - 0.94), h / 2, (d * j) / 5, 1.14, h, 0.22)
      for (let j = -3; j <= 3; j++) box(beige, j * (w / 7.11), 2.63, side * (d / 2 - 0.36), 0.83, 8.03, 1.07)
    }
    end()
  }
  const chapel = block(-46, -23, 11.6, 22, 12.32, -0.03)
  box(stone, 0, 3.68, 0, 11.6, 10, 22)
  const roof = new T.Shape()
  roof.moveTo(-6.1, 8.54)
  roof.lineTo(0, 11.98)
  roof.lineTo(6.1, 8.54)
  shape(stone, new T.ExtrudeGeometry(roof, { depth: 22.4, bevelEnabled: false }), 0, 0, -11.2)
  for (let side of [-1, 1]) {
    shape(metal, new T.BoxGeometry(7.45, 0.27, 23.35).rotateZ(-side * 0.515), 3.1 * side, 10.26, 0)
    for (let i = 0; i < 3; i++) box('gridWindow', side * 4.32, 0.66 + i * 3.32, 11.06, 1.21, 1.91, 0.12)
    for (let i = -2; i <= 2; i++) box('gridWindow', side * 5.85, 5.6, i * 3.88, 0.19, 3.12, 1.38)
  }
  box(stoneWhite, 0, 6.23, 11.57, 3.6, 15.21, 1.84)
  for (let sign of [-1, 1])
    shape(pearl, new T.BoxGeometry(2.51, 0.23, 2.22).rotateZ(-sign * 0.72), sign * 0.94, 14.54, 11.6)
  const apex = new T.Shape()
  apex.moveTo(-1.8, 13.77)
  apex.lineTo(0, 15.33)
  apex.lineTo(1.8, 13.77)
  shape(stoneWhite, new T.ExtrudeGeometry(apex, { depth: 1.82, bevelEnabled: false }), 0, 0, 10.66)
  box(metal, 0, 15.94, 11.65, 0.16, 1.8, 0.16)
  box(metal, 0, 16.16, 11.65, 1.23, 0.16, 0.16)
  shape('glass', new T.CircleGeometry(0.57, 22), 0, 10.17, 12.52)
  shape('silver', new T.TorusGeometry(0.6, 0.053, 6, 21), 0, 10.17, 12.58)
  for (let i = 0; i < 2; i++) box('blueWindow', 0, 4.01 + i * 3.56, 12.49, 0.86, 1.72, 0.1)
  box(bronze, 0, 0.21, 12.54, 1.89, 3.14, 0.19)
  box(metal, 0, 1.91, 12.7, 2.32, 0.15, 1.05)
  chapel()
  const offices = block(-28, -22, 8.66, 21, 16.82, -0.024)
  box(stoneWhite, 0, 7.67, 0, 8.66, 18.08, 21)
  for (let j = -1; j <= 1; j++) {
    box(metal, 4.413, 7.65, j * 6.97 - 3.49, 0.056, 18.04, 0.14)
    for (let n = 0; n < 3; n++) {
      const y = 1.55 + n * 6.12
      box(curb, 4.389, y, j * 6.97, 0.099, 0.83, 1.34)
      for (let k = -2; k <= 2; k++) box(slate, 4.452, y + k * 0.12, j * 6.97, 0.053, 0.054, 1.03)
    }
  }
  for (let k = 1; k < 3; k++) box(metal, 4.388, -1.36 + k * 6.12, 0, 0.11, 0.14, 21)
  for (let j = 0; j < 5; j++) {
    box('gridWindow', 0.76, 0.31 + j * 3.62, 10.64, 6.62, 1.64, 0.32)
    box(curb, 0.76, -0.6 + j * 3.62, 10.66, 6.98, 0.26, 0.64)
    box(curb, 4.352, 0.49 + j * 3.62, 0, 0.059, 0.031, 21)
  }
  box('shopWindow', 1, 0.42, 10.9, 5.27, 3.41, 0.26)
  box(slate, 1, 2.29, 11.59, 6.31, 0.24, 1.88)
  offices()
  // Surrounding street blocks. Centres and facade extents from OSM,
  // with approximate floor heights where only building:levels was given.
  const blocks = [
    [520, 66, 74, 75, 199, -0.38],
    [418, 25, 62, 70, 200, -0.38],
    [296, -17, 33, 85, 140, -0.33],
    [259, -33, 34, 83, 160, -0.35],
    [349, -1, 31, 85, 46, -0.35],
    [206, 167, 42, 40, 57, 0.25],
    [187, -373, 46, 71, 120, -0.31],
    [231, -259, 40, 43, 100, -0.35],
    [79, -320, 45, 57, 115, -0.18],
    [-534, -25, 64, 97, 104, 0.37],
    [-19, -368, 60, 41, 177, -0.33],
    [14, -307, 45, 40, 50, -0.08],
    [-399, -283, 25, 43, 135, 0.3],
    [-427, -269, 22, 37, 110, 0.36],
    [186, 41, 39, 38, 68, -0.26],
    [-139, -28, 16, 26, 47, 0],
    [-188, -135, 20, 62, 56, 0.01],
    [-91, 17, 10, 23, 52, 0.03],
    [-139, 54, 18, 14, 43, -0.01],
    [104, 67, 24, 16, 39, 0.01],
    [-138, 68, 17, 13, 39, 0.02],
    [107, 199, 27, 33, 53, 0.3],
    [334, 144, 46, 20, 106, 0.27],
    [338, 431, 26, 29, 151, -0.38],
    [258, 144, 19, 35, 69, -0.09],
    [-124, 200, 51, 11, 49, 0.06],
    [20, 221, 28, 33, 63, 0.15],
    [50, 215, 21, 40, 44, 0.2],
    [-222, 355, 49, 50, 106, -0.05],
    [-222, 255, 37, 57, 92, -0.05],
    [-318, 242, 17, 33, 42, 0],
    [201, -80, 74, 38, 78, -0.35],
    [-239, -322, 74, 59, 64, 0.11],
    [-321, -315, 45, 50, 168, 0.13],
    [-103, -346, 70, 95, 57, -0.01],
    [28, 355, 28, 23, 117, -0.17],
    [410, -300, 37, 70, 174, -0.37],
    [-80, 17, 11, 22, 22, 0.03],
    [-68, 15, 8, 27, 4, 0],
    [-16, -143, 24, 35, 36, -0.01],
    [-136, 11, 21, 16, 9.3, -0.01],
    [-103, 18, 12, 29, 17, 0.01],
    [129, 9, 4, 17, 8.1, -0.31],
    [143, 14, 11, 17, 8.2, -0.28],
    [154, 17, 10, 17, 10.4, -0.31],
    [99, 21, 13, 13, 14, -0.03],
    [115, 14, 15, 21, 32, -0.31],
    [100, 11, 14, 5, 30, -0.07],
    [100, 2, 14, 12, 6, -0.06],
    [105, -1, 6, 10, 14, -0.26],
    [5, 102, 22, 10, 11, 0.15],
    [24, 99, 14, 10, 14, 0.16],
    [-21, 107, 27, 12, 10, 0.15],
    [-132, 35, 33, 29, 25, 0],
    [-492, 69, 103, 74, 49, 0.32],
    [-713, 36, 25, 63, 78, 0.06],
    [146, 50, 12, 28, 36, -0.01],
    [105, 85, 24, 6, 8, 0.19],
    [156, 182, 44, 46, 24, 0.34],
    [128, 194, 8, 37, 35, 0.35],
    [68, 206, 13, 7, 32, -0.03],
    [178, 133, 28, 9, 32, 0.36],
    [177, 274, 34, 17, 36, -0.09],
    [138, 147, 18, 9, 6, 0.34],
    [103, 160, 16, 11, 22, 0.31],
    [99, 219, 10, 7, 30, 0.32],
    [82, 269, 31, 19, 40, 0.29],
    [198, 233, 41, 12, 49, 0.26],
    [118, 277, 12, 13, 45, 0.09],
    [70, 220, 13, 22, 36, 0.18],
    [-109, 83, 11, 22, 13, 0.05],
    [-116, 61, 22, 18, 10, 0.05],
    [-123, 89, 9, 31, 18, 0.05],
  ]
  const skins = ['blueWindow', 'silverWindow', 'seaWindow', 'pearlWindow', 'bronzeWindow', 'gridWindow']
  for (const [x, z, w, d, h, a] of blocks) {
    const finish = block(x, z, w, d, h - 1.36, a)
    // End the upper glazing at the cornice and start on a complete floor above the shops.
    const hasShop = Math.hypot(x, z) < 200 && h > 10
    const base = hasShop ? 3.58 : -1.36
    const span = h - 1.8 - base
    const skin = skins[Math.abs(x * 13 + z * 31) % skins.length]
    box(skin, 0, base + span / 2, 0, w, span, d)
    box(metal, 0, h - 1.59, 0, w + 0.57, 0.46, d + 0.57)
    if (h > 20) box(dark, 0, h + 0.29, 0, w * 0.56, 3.31, d * 0.54)
    if (hasShop) {
      box('shopWindow', 0, 1.12, 0, w + 0.67, 4.93, d + 0.67)
      box(curb, 0, base, 0, w + 0.55, 0.24, d + 0.55)
      for (const sign of [-1, 1]) {
        const nx = Math.max(2, Math.round(w / 4.12)),
          nz = Math.max(2, Math.round(d / 4.12))
        for (let i = 0; i <= nx; i++)
          box(bright, (i / nx - 0.5) * w, h / 2 - 1.36, (sign * d) / 2, 0.34, h, 0.42)
        for (let i = 1; i < nz; i++)
          box(bright, (sign * w) / 2, h / 2 - 1.36, (i / nz - 0.5) * d, 0.42, h, 0.34)
      }
    }
    finish()
  }
  // Test segments in the local coordinates of each potentially intervening block.
  function visible(x, y, z) {
    for (const [cx, cz, w, d, h, a] of distantBuildings) {
      const co = Math.cos(a),
        si = Math.sin(a)
      let near = 0,
        far = 1
      for (const [u, v, r] of [
        [cx * co - cz * si, x * co - z * si, w / 2],
        [cx * si + cz * co, x * si + z * co, d / 2],
      ]) {
        if (Math.abs(v) < 1e-6) {
          if (Math.abs(u) > r) far = -1
          continue
        }
        const A = (u - r) / v,
          B = (u + r) / v
        near = Math.max(near, Math.min(A, B))
        far = Math.min(far, Math.max(A, B))
      }
      if (near < far && 1.7 + near * (y - 1.7) < h) return false
    }
    return true
  }
  for (const [x, z, w, d, h, a] of distantBuildings) {
    if (h + 1.36 < 60) continue
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const u = x + sx * (w / 2 + 0.11) * Math.cos(a) + sz * (d / 2 + 0.11) * Math.sin(a)
        const v = z + sz * (d / 2 + 0.11) * Math.cos(a) - sx * (w / 2 + 0.11) * Math.sin(a)
        for (let y = h + 0.37; y > 51; y -= 64)
          if (visible(u, y, v)) beacon?.(east(u, v), y, south(u, v), h > 150 && y > h - 1 ? 'mid' : 'low')
      }
  }
}
