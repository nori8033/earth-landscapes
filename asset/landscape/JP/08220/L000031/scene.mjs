export default function tsukuba({ box: b, shape, T, tree: plant, path, ring: r, startSection, beacon }) {
  const pi = Math.PI,
    rad = pi / 180,
    gray = '939c9e',
    slab = 'd9d6cc',
    road = '666464',
    brick = '9b8a83',
    dark = '49484b'
  let seed = 814
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  function plane(k, y, points) {
    const g = new T.ShapeGeometry(new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))).rotateX(-pi / 2)
    shape(k, g, 0, y, 0)
  }
  function bank(points, k, width, y) {
    points.forEach(([x, z], i) => {
      if (i) path(k, ...points[i - 1], x, z, width, y)
    })
  }

  // GSI DEM horizon at quarter-degree spacing from -14 degrees. Slopes in 0.0001.
  const p = []
  const at = (i, v) => [
    2040 * Math.sin(rad * (i * 0.25 - 14)),
    26.76 + v * 0.204,
    -2040 * Math.cos(rad * (i * 0.25 - 14)),
  ]
  for (let i = 1; i < horizon.length; i++) {
    const a = at(i - 1, -230),
      c = at(i, -230),
      d = at(i, horizon[i]),
      e = at(i - 1, horizon[i - 1])
    p.push(...a, ...c, ...d, ...a, ...d, ...e)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.computeVertexNormals()
  shape('537586', g, 0, 0, 0)
  // Carriageways, parking court and the raised tiled square.
  const reset = startSection(0, 0, 28 * rad)
  path(road, -260, -56, 440, -56, 13, 0.021)
  path(road, -157, -370, -157, 420, 25, 0.03)
  path(brick, -81, -370, -81, 22, 7, 0.018)
  b(road, -6, 0.015, -36, 105, 0.12, 17)
  for (let i = 0; i < 38; i++) b(slab, -56 + i * 2.62, 0.09, -39, 0.088, 0.025, 4.8)
  b(brick, 39, 0.156, 19.5, 43, 0.36, 41)
  for (let i = 0; i <= 10; i++) b(slab, 19 + i * 4.08, 0.353, 20, 0.49, 0.048, 39.5)
  for (let i = 0; i <= 9; i++) b(slab, 39, 0.361, 2.8 + i * 4.02, 41, 0.04, 0.49)
  const mirror = [
    [-34, 5],
    [-14, 4],
    [18, 1],
    [20, 34],
    [12, 44],
    [-34, 5],
  ]
  plane('water', 0.21, mirror)
  bank(mirror, slab, 0.97, 0.43)
  r('36552d', 2, 0.2, 24, 4.15, 0.085)
  for (let i = 0; i < 7; i++)
    b('b9b5ac', 37.8 - i * 0.21, 0.22 + i * 0.055, 39 + i * 0.63, 32 - i * 1.45, 0.4, 0.83)
  reset()
  // Pedestrian axis is rotated forty-five degrees from the exhibition grid.
  const court = startSection(62, 35, -17 * rad)
  b(brick, 0, 0.062, 0, 56, 0.176, 22)
  b(brick, -9, 0.08, -11.7, 30, 0.19, 5)
  for (let i = 0; i < 8; i++) b(slab, -24 + i * 4, 0.19, -12, 0.4, 0.05, 4.8)
  for (let i = 0; i <= 14; i++) b(slab, -28 + i * 4, 0.167, 0, 0.46, 0.03, 22)
  for (let i = 0; i <= 5; i++) b(slab, 0, 0.173, -10 + i * 4, 56, 0.03, 0.48)
  b(slab, 16, 0.47, 1, 5, 0.67, 5)

  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      for (let axis = 0; axis < 3; axis++) {
        const v = [1.45 * s, 1.45 * t]
        v.splice(axis, 0, 0)
        const size = [0.56, 0.56, 0.56]
        size[axis] = 3.47
        shape(
          'b9b5ac',
          new T.BoxGeometry(...size)
            .translate(...v)
            .rotateZ(0.74)
            .rotateX(0.46),
          16,
          3.53,
          1,
        )
      }
    }
  for (let i = 0; i < 3; i++) {
    r(slab, 10 + 3 * i, 0.18, -10, 0.088, 12.7, 0.058, 9)
    r(gray, 10 + 3 * i, 12.87, -10, 0.113, 0.2, 0.12, 8)
  }
  court()
  path(brick, -39, 18, 139, 69, 13, 0.062)
  for (let i = 0; i < 8; i++) {
    const x = -29 + 18 * i,
      z = 25 + 5.17 * i
    r(gray, x, 0.05, z, 0.086, 4.7, 0.067, 8)
    r('lamp', x, 4.75, z, 0.235, 0.31, 0.23, 9)
    r(dark, x, 5.06, z, 0.38, 0.17, 0.09, 9)
  }

  path(brick, 120, 63, 251, 306, 17, 0.082)
  path(brick, 144, -164, 207, 305, 6, 0.078)
  path(brick, -192, 51, -18, 72, 6, 0.07)
  b(road, -117, 0.016, 40, 79, 0.1, 98, -0.25)
  for (let i = 0; i < 27; i++)
    for (let j = 0; j < 4; j++) {
      const a = -31 + j * 19,
        z = -41 + i * 3
      b(slab, -117 + 0.969 * a - 0.247 * z, 0.076, 40 + 0.247 * a + 0.969 * z, 5.3, 0.019, 0.11, -0.25)
    }
  // Central Park. The small western basin opens to the main pond beneath the bridge.
  const pond = [
    [-2, 51],
    [81, 76],
    [140, 189],
    [120, 232],
    [95, 249],
    [70, 225],
    [63, 199],
    [72, 161],
    [51, 141],
    [32, 133],
    [19, 105],
    [6, 99],
    [11, 79],
    [-11, 72],
    [-2, 51],
  ]
  const ground = new T.Shape(
    [
      [-1850, -1850],
      [1850, -1850],
      [1850, 1850],
      [-1850, 1850],
    ].map(([x, z]) => new T.Vector2(x, z)),
  )
  ground.holes.push(new T.Path(pond.map(([x, z]) => new T.Vector2(x, -z))))
  shape('grass', new T.ShapeGeometry(ground).rotateX(-pi / 2), 0, -0.04, 0)
  plane('water', -1.32, pond)
  for (let i = 1; i < pond.length; i++) {
    const [x, z] = pond[i - 1],
      [X, Z] = pond[i]
    b(
      road,
      0.5 * (x + X),
      -0.64,
      0.5 * (z + Z),
      0.67,
      1.64,
      Math.hypot(X - x, Z - z) + 0.43,
      Math.atan2(X - x, Z - z),
    )
  }

  bank(pond, 'b9b5ac', 0.68, 0.23)
  bank(
    [
      [33, 62],
      [81, 76],
      [140, 189],
      [120, 232],
    ],
    brick,
    5.1,
    0.26,
  )
  const bridge = startSection(25.2, 104.6, -15 * rad)
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) b(road, -4.25 + s * 2, -0.58, -35 + i * 7, 1.12, 1.74, 1.11)
  b(brick, -4.25, 0.39, -24.1, 6.4, 0.48, 30.5)
  for (let i = 0; i < 5; i++) b(slab, -4.25, 0.32 - i * 0.051, -39.5 - i * 0.56, 6.65, 0.62 - i * 0.08, 0.63)
  for (const s of [-1, 1]) {
    const x = -4.25 + s * 3.08
    b(slab, x, 1.31, -25, 0.14, 0.135, 27.7)
    for (let i = 0; i <= 14; i++) b(gray, x, 0.96, -38.85 + (27.7 * i) / 14, 0.12, 0.74, 0.13)
  }
  b(brick, -4.25, 0.4, 18.8, 7, 0.48, 16)
  bridge()
  // Station district in the 16:9 south view. The first line of sight runs
  // past Central Park, the last past the former government housing towers.
  function station(x, z, extra = 0) {
    return z > 0 && x < (0.851 + extra) * z && x > -(1.63 + extra) * z
  }
  // Mature deciduous avenues, then patches of the high central park canopy.
  function tree(x, z, ...args) {
    let wet = false
    for (let i = 1; i < pond.length; i++) {
      const [u, v] = pond[i - 1],
        [U, V] = pond[i]
      if (v > z !== V > z && x < u + ((U - u) * (z - v)) / (V - v)) wet = !wet
    }
    if (!wet) plant(x, z, ...args)
  }
  function row(x, z, X, Z, n, h, j = 3) {
    for (let i = 0; i < n; i++) {
      const t = (i + rand() * 0.46) / n
      tree(
        x + (X - x) * t + j * (rand() - 0.5),
        z + (Z - z) * t + j * (rand() - 0.5),
        h * (0.74 + 0.45 * rand()),
        false,
        false,
        false,
      )
    }
  }
  row(-49, 4, 21, 26, 9, 11)
  row(-65, 19, 11, 42, 10, 13)
  row(40, 55, 117, 78, 11, 15)
  row(57, 64, 93, 73, 6, 12)
  row(100, 42, 128, 61, 5, 13)
  row(112, -41, 157, 34, 11, 13)
  row(125, -66, 150, 43, 11, 16)
  row(110, 81, 171, 185, 12, 17)
  row(91, 82, 153, 188, 14, 15)
  row(-65, -18, -167, -202, 21, 16)
  row(-64, -15, 115, -114, 20, 14)
  row(-84, -33, 120, -139, 22, 15)
  row(-109, -43, 89, -155, 19, 14)
  row(-144, -96, 41, -195, 18, 14)
  row(-201, 9, -75, -61, 17, 16)
  row(-161, 113, -141, -2, 16, 18)
  row(-71, -9, -99, 109, 17, 16)
  row(-46, 12, -70, 104, 13, 14)
  row(-127, 92, -19, 129, 13, 16)
  row(-40, 50, -8, 118, 11, 14)
  row(-17, 105, 9, 150, 8, 12)
  row(12, 130, 63, 155, 9, 17)
  row(51, 146, 84, 244, 12, 16)
  for (let i = 0; i < 60; i++) {
    const a = (i * 2 * pi) / 60,
      d = 238 + 65 * rand()
    const height = 12 + rand() * 9
    if (!station(Math.sin(a), Math.cos(a)))
      tree(Math.sin(a) * d, Math.cos(a) * d, height, false, false, false)
  }
  row(120, -75, 152, 82, 24, 18, 12)
  row(166, -104, 199, 93, 27, 16, 45)
  row(152, 94, 231, 135, 16, 17, 33)
  row(58, 145, 101, 275, 17, 18, 18)
  row(147, 182, 117, 241, 10, 20, 15)
  row(-147, -42, -207, -133, 14, 21, 18)
  row(-85, 43, -201, 102, 22, 20, 24)
  row(-35, 103, 13, 130, 9, 18, 14)
  row(-157, -99, -202, -203, 16, 20, 16)
  row(-108, -130, 126, -213, 24, 16, 28)
  row(48, -168, 169, -110, 15, 16, 28)
  // Hedges around the cafe and the central walk.
  for (const [x, z, X, Z] of [
    [64, 26, 70, 11],
    [70, 11, 86, 16],
    [11, 41, 37, 48],
    [-10, 56, 0, 49],
    [35, 58, 91, 75],
  ]) {
    const n = Math.ceil(Math.hypot(X - x, Z - z))
    for (let i = 0; i < n; i++)
      shape(
        i % 5 ? '527036' : '38542c',
        new T.IcosahedronGeometry(1),
        x + ((X - x) * i) / n,
        0.72,
        z + ((Z - z) * i) / n,
        1.05,
        0.74 + 0.44 * rand(),
        1.19,
      )
  }

  row(106, 13, 130, 47, 9, 15, 8)
  row(114, -102, 146, -44, 14, 19, 17)
  row(161, -65, 156, 58, 21, 17, 21)
  row(128, 80, 165, 173, 19, 16, 20)
  row(-32, -39, 129, -125, 23, 15, 11)
  row(-42, 42, -58, 95, 15, 16, 15)
  row(-29, 48, -9, 112, 14, 17, 12)
  row(-130, 116, -89, 35, 18, 18, 17)
  row(2, 133, 57, 171, 16, 17, 14)
  row(81, 263, 144, 194, 16, 18, 12)
  row(-126, -93, 31, -182, 21, 16, 14)
  for (let i = 0; i < 137; i++) {
    const a = i * 2.39996,
      d = 295 + rand() * 123
    const height = 13 + rand() * 13
    if (!station(Math.sin(a), Math.cos(a)))
      tree(Math.sin(a) * d, Math.cos(a) * d, height, false, false, false)
  }
  // University Avenue, the trees surrounding the Azuma schoolyard,
  // and the narrower green corridors through former block 70.
  const continueSeed = seed
  path(road, -182, 155, 63, 625, 15, 0.041)
  path(road, -128, 594, 343, 351, 22, 0.07)
  path(road, -99, 867, 461, 578, 23, 0.06)
  path(road, -375, 276, -116, 801, 26, 0.03)
  path(brick, -320, 245, -159, 556, 5, 0.019)
  b('c1ae92', -43, 0.007, 292, 86, 0.07, 70, 0.47)
  row(-172, 151, -8, 472, 33, 18, 4)
  row(-145, 173, -55, 338, 18, 16, 6)
  row(-77, 367, 78, 293, 13, 14, 6)
  row(47, 228, 123, 370, 15, 16, 6)
  row(-98, 176, 2, 195, 12, 14, 7)
  row(83, 270, 115, 426, 17, 16, 10)
  row(-336, 242, -183, 537, 31, 18, 9)
  row(-328, 222, -197, 155, 13, 18, 12)
  row(-278, 261, -225, 195, 12, 20, 21)
  row(-195, 260, -177, 335, 12, 18, 12)
  row(-258, 285, -200, 376, 12, 19, 15)
  row(-247, 377, -161, 525, 20, 20, 18)
  row(-154, 414, -41, 504, 14, 16, 16)
  row(-149, 564, 6, 470, 17, 16, 9)
  row(-138, 585, -26, 780, 19, 17, 9)
  row(-67, 682, 31, 681, 11, 20, 13)
  row(196, 500, 281, 670, 19, 16, 8)
  row(-368, 556, -176, 886, 24, 15, 40)
  row(-360, 706, -446, 421, 23, 15, 30)
  row(-235, 922, 311, 711, 33, 16, 7)
  // Measured tower height 88 m. Lights flank the mechanical crown.
  for (const side of [-1, 1]) beacon(183 + side * 18.7, 85.55, 761 - side * 9.54, 'low')
  seed = continueSeed
  // Azuma Park, the east avenue and the former housing estate.
  path(road, 196, -100, 151, 108, 10, 0.033)
  path(road, 151, 108, 271, 337, 10, 0.035)
  path(road, 243, -184, 456, 221, 13, 0.038)
  path(road, 332, -462, 672, 118, 28, 0.045)
  path(road, 343, 351, 672, 118, 22, 0.043)
  row(205, -105, 161, 105, 23, 19, 6)
  row(160, 109, 265, 319, 26, 18, 8)
  row(264, -149, 449, 213, 36, 19, 9)
  row(320, -118, 276, 89, 18, 17, 9)
  row(374, 14, 424, 118, 15, 19, 8)
  row(385, 24, 489, -27, 12, 18, 8)
  row(455, 112, 532, 63, 11, 19, 6)
  row(443, -239, 648, 125, 35, 20, 12)
  row(328, 313, 671, 132, 37, 17, 9)
  seed = continueSeed
  // Keep generated roofs and office blocks outside the surveyed east sector.
  function east(x, z) {
    return x > 0 && z > -0.61 * x && z < 1.39 * x
  }
  // Distant residential quarters and the taller commercial centre around Tsukuba Station.
  function block(x, z, w, d, h, key, turn = 0.4887) {
    if (east(x, z) || station(x, z, 0.16)) return
    b(key, x, h * 0.5, z, w, h, d, turn)
    b('b9b5ac', x, h + 0.3, z, w + 0.64, 0.64, d + 0.64, turn)
    b(road, x, h + 0.69, z, w - 0.61, 0.16, d - 0.61, turn)
    if (h > 21) for (let i = 1; i <= 3; i++) b(slab, x, (h * i) / 4, z, w + 0.26, 0.71, d + 0.26, turn)
    if (h > 18) b(slab, x + w * 0.19, h + 1.7, z, 5.2, 2, 5.8, turn)
  }
  // Varied low pitched roofs ring the centre. Local subdivision axes follow the avenues.
  const houses = ['edeee9', 'b9b5ac', 'b9a391', 'd1ad8b', 'd9d6cc', '939c9e']
  const roofs = ['666464', '55758a', '49484b', 'a65f4c', '76675d']
  for (let i = 0; i < 487; i++) {
    const a = i * 2.39996,
      d = 337 + rand() * 532
    const x = Math.sin(a) * d,
      z = Math.cos(a) * d,
      turn = x > 90 && z < -50 ? 0.4887 : -0.276
    const h = 6.4 + rand() * 5.5,
      w = 10 + rand() * 12,
      depth = 9 + rand() * 6
    const key = roofs[Math.floor(rand() * 5)]
    const wall = houses[Math.floor(rand() * 6)]
    if (east(x, z) || station(x, z, 0.08)) continue
    b(wall, x, h * 0.5, z, w, h, depth, turn)
    for (const s of [-1, 1]) {
      const v = depth * 0.25 * s
      shape(
        key,
        new T.BoxGeometry(w + 0.88, 0.3, 0.61 * depth).rotateX(s * 0.4),
        x + v * Math.sin(turn),
        h + depth * 0.09,
        z + v * Math.cos(turn),
        1,
        1,
        1,
        turn,
      )
      const offset = depth * 0.51 * s
      b(
        i % 4 ? '374451' : 'glass',
        x + offset * Math.sin(turn),
        h - 1.73,
        z + offset * Math.cos(turn),
        w * 0.61,
        1.71,
        0.34,
        turn,
      )
    }
  }
  const skins = [
    'gridWindow',
    'asahiWindow',
    'sandWindow',
    'wardWindow',
    'hotelWindow',
    'suiteWindow',
    'squareWindow',
    'pearlWindow',
  ]
  for (let i = 0; i < 358; i++) {
    const a = i * 2.39996,
      d = 367 + rand() * 855
    const h = (10 + rand() * 14) * (Math.cos(a) < -0.23 ? 1.24 : 1)
    block(
      Math.sin(a) * d,
      Math.cos(a) * d,
      18 + 33 * rand(),
      14 + 11 * rand(),
      h,
      skins[Math.floor(rand() * 8)],
      i % 3 ? 0.4887 : -0.276,
    )
  }
  for (let i = 0; i < 29; i++) {
    const a = (92 + rand() * 177) * rad,
      d = 412 + rand() * 565
    block(
      Math.sin(a) * d,
      -Math.cos(a) * d,
      32 + rand() * 38,
      20 + rand() * 12,
      20 + rand() * 24,
      skins[Math.floor(rand() * 8)],
    )
  }
  for (const [x, z, w, d, h] of [[-311, 32, 71, 24, 25]]) {
    block(x, z, w, d, h, 'suiteWindow')
  }
}
const horizon = [
  -15, -10, -1, 2, 14, 26, 35, 54, 54, 84, 88, 105, 105, 115, 112, 114, 119, 119, 136, 137, 152, 152, 172,
  192, 200, 230, 231, 254, 258, 279, 311, 327, 370, 370, 403, 403, 441, 441, 471, 471, 498, 498, 473, 473,
  460, 460, 467, 479, 479, 494, 494, 498, 498, 464, 464, 442, 435, 435, 415, 415, 401, 401, 394, 394, 381,
  381, 355, 355, 328, 326, 308, 308, 306, 306, 279, 279, 252, 252, 233, 228, 228, 259, 259, 271, 271, 271,
  295, 293, 306, 306, 306, 304, 306, 306, 339, 336, 344, 377, 377, 407, 423, 423, 423, 399, 395, 395, 391,
  388, 377, 377, 375, 375, 375, 360, 360, 338, 336, 336, 333, 304, 303, 303, 288, 297, 297, 294, 294, 292,
  292, 289, 289, 289, 278, 289, 291, 291, 291, 265, 257, 258, 260, 269, 267, 271, 273, 271, 264, 264, 264,
  217, 212, 208, 197, 196, 186, 186, 185, 168, 172, 172, 187, 188, 197, 198, 204, 204, 214, 216, 214, 204,
  204, 188, 194, 195, 194, 193, 192, 200, 214, 226, 229, 244, 263, 265, 284, 286, 284, 281, 281, 281, 273,
  273, 258, 258, 239, 228, 192, 177, 187, 188, 190, 190, 183, 183, 159, 159, 152, 127, 127, 123, 108, 100, 90,
  90, 83, 88, 88, 92, 92, 86, 95, 95, 101, 101, 101, 92, 98, 98, 88, 96, 96, 96, 89, 99, 99, 99, 82, 83, 82,
  73, 56, 52, 52, 36, 36, 0, -16, -16, -24, -24, -26, -26, -25,
]
