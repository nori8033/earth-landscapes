// Letter outlines, Noto Sans CJK JP (SIL Open Font License).
function lettering({ T, shape }, glyphs, key, width, height, pitch, x, y, z, angle = 0) {
  glyphs.forEach((contours, i) => {
    const path = new T.ShapePath()
    for (const line of contours) {
      path.moveTo(line[0], line[1])
      for (let j = 2; j < line.length; j += 2) path.lineTo(line[j], line[j + 1])
      path.currentPath.closePath()
    }
    const u = (i - (glyphs.length - 1) / 2) * pitch - width / 2
    shape(
      key,
      new T.ShapeGeometry(path.toShapes(true)),
      x + u * Math.cos(angle),
      y - height * 0.39,
      z - u * Math.sin(angle),
      width / 1000,
      height / 1000,
      1,
      angle,
    )
  })
}
// prettier-ignore
const glyphs = [[[458,840,458,661,96,661,96,186,171,186,171,248,458,248,458,-79,537,-79,537,248,825,248,825,191,902,191,902,661,537,661,537,840],[171,322,171,588,458,588,458,322],[825,322,537,322,537,588,825,588]],[[457,840,457,701,162,701,162,370,52,370,52,297,425,297,305,122,43,-16,67,-48,85,-81,373,77,502,278,662,50,923,-78,946,-42,972,-10,722,99,570,297,949,297,949,370,846,370,846,701,533,701,533,840],[237,370,237,628,457,628,457,520,454,445,445,370],[768,370,523,370,531,444,533,519,533,628,768,628]],[[671,287,745,184,813,75,604,65,407,56,493,294,570,547,487,566,416,302,328,53,207,49,214,-29,507,-12,850,9,874,-40,892,-84,966,-48,872,130,739,317],[490,840,490,702,128,702,128,436,113,198,31,-39,65,-58,95,-81,184,175,203,436,203,630,951,630,951,702,567,702,567,840]],[[497,621,819,621,819,542,497,542],[497,754,819,754,819,675,497,675],[429,810,429,485,889,485,889,810],[331,429,331,364,471,364,383,251,271,163,299,141,323,117,390,169,454,232,555,232,452,102,329,6,356,-16,379,-41,516,79,624,232,721,232,637,76,523,-41,554,-61,579,-84,698,53,783,232,861,232,840,60,816,-8,804,-17,786,-19,752,-18,701,-14,713,-45,718,-76,774,-78,817,-76,849,-70,875,-51,909,39,934,264,935,283,936,294,503,294,526,328,546,364,961,364,961,429],[34,178,63,103,204,172,359,249,343,315,241,269,241,552,349,552,349,624,241,624,241,832,170,832,170,624,53,624,53,552,170,552,170,237,96,204,34,178]]]

// Ginowan Seaside Park. Central Plaza, with the gym at the WSW corner.
export default function park(api) {
  const { box: b, ring, tree, shape, T, startSection, random: r } = api
  const rad = Math.PI / 180,
    sin = Math.sin,
    cos = Math.cos
  const stone = 'dcd6c9',
    white = 'f4f1e6',
    trim = '9e988c',
    shade = '495362',
    tile = 'b97757',
    tin = '527f73',
    dark = '674737',
    wood = 'a36f47',
    steel = 'silver',
    road = '505357',
    leaf = '38542c'
  function tri(k, a, c, d, e) {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([a, c, d, ...(e ? [a, d, e] : [])].flat(), 3))
    shape(k, g, 0, 0, 0)
  }
  function rod(k, a, c, w, n = 5, top = w) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...c)
    shape(
      k,
      new T.CylinderGeometry(top, w, p.distanceTo(q), n).applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()),
      ),
      ...p.lerp(q, 0.5).toArray(),
    )
  }
  function point(angle, d) {
    return [sin(angle * rad) * d, -cos(angle * rad) * d]
  }
  b('grass', 0, -0.41, 0, 710, 0.63, 710)
  b('c1ae92', -34, -0.133, -9, 135, 0.24, 160)
  b(road, -28, -0.065, 105, 296, 0.12, 79, 0.21)
  b(road, 19.4, -0.05, 63, 13, 0.096, 73, 0.21)
  b(road, 1, -0.04, 89, 51, 0.072, 14, 0.21)
  for (let i = 0; i < 16; i++) {
    const a = rad * (41 + i * 18.7)
    b('paving', 12 + 14 * sin(a), -0.012, 27 + 14 * cos(a), 4.59, 0.24, 0.24, a)
  }
  for (let s of [-1, 1]) {
    b('paving', 19.4 + s * 6.38, 0.042, 63 - s * 1.36, 0.25, 0.17, 54, 0.21)
    b(white, 19.4 + s * 5.87, 0.004, 63 - s * 1.26, 0.117, 0.008, 54, 0.21)
  }
  ring(road, 12, -0.065, 27, 14, 0.06, 14, 44)
  ring('paving', 12, -0.04, 27, 5, 0.066)
  ring('grass', 12, 0.021, 27, 4.72, 0.08)
  tree(12, 27, 5.7, true, false, true)
  // Interlocking clay and sand paving across the observation area.
  let end = startSection(0, 0, 15 * rad)
  b('ccbda5', -4, -0.034, -1, 47, 0.055, 46)
  for (let j = -24; j <= 24; j++) {
    const z = j * 0.48
    for (let i = -21; i <= 21; i++) {
      const x = i * 0.55

      b(r() < 0.45 ? 'c1ae92' : r() < 0.67 ? 'ccbda5' : 'c9b095', x, -0.014, z, 0.542, 0.029, 0.472)
    }
  }
  for (let i = -1; i < 2; i++) {
    b('bb8f79', -11, -0.002, i * 8 + 2.4, 34, 0.011, 0.38)
    b('bb8f79', -6 + i * 8, 0.001, 0, 0.38, 0.011, 30)
  }
  end()
  // Low A-frame marking the central square, facing the path.
  end = startSection(-1.98, -4.08, 26 * rad)
  for (let s of [-1, 1]) {
    for (let t of [-1, 1]) rod(dark, [s * 0.92, 0.005, t * 0.39], [s * 0.92, 0.92, 0], 0.039, 7)
    b(wood, 0, 0.74, s * 0.07, 1.9, 0.35, 0.05)
    b('6b9d8c', 0, 0.74, s * 0.102, 1.86, 0.31, 0.021)
    b(wood, s * 0.92, 0.29, 0, 0.06, 0.057, 0.59)
    ring(steel, s * 0.92, 0.92, 0, 0.04, 0.02, 0.04, 8)
  }
  lettering(api, glyphs, white, 0.29, 0.253, 0.432, 0, 0.74, 0.118)
  end()
  function bed(x, z, h, oak = true) {
    ring(trim, x, -0.02, z, 1.45, 0.11, 1.44, 16)
    ring('674737', x, 0.08, z, 1.3, 0.025, 1.29, 16)
    tree(x, z, h, true, false, oak, 0.086)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.095 + 0.4
      rod(
        '987550',
        [x + cos(a) * 0.97, 0.09, z + sin(a) * 0.97],
        [x + cos(a) * 0.125, 1.39, z + sin(a) * 0.125],
        0.048,
        6,
      )
    }
    ring(dark, x, 1.33, z, 0.193, 0.09, 0.193, 9)
    ring(dark, x, 1.27, z, 0.168, 0.023, 0.168, 9)
    for (let i = 0; i < 56; i++) {
      const t = r() * 6.283,
        R = 0.42 + r() * 0.84,
        X = x + R * cos(t),
        Z = z + R * sin(t)
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4 + t,
          dx = cos(a),
          dz = sin(a)
        tri(
          j % 2 ? leaf : '527036',
          [X, 0.095, Z],
          [X + dx * 0.083 + dz * 0.043, 0.18, Z + dz * 0.083 - dx * 0.043],
          [X + dx * 0.17, 0.16 + r() * 0.12, Z + dz * 0.17],
          [X + dx * 0.083 - dz * 0.043, 0.18, Z + dz * 0.083 + dx * 0.043],
        )
      }
    }
  }
  for (let [a, d, h, oak] of [
    [182, 10.7, 5.95, true],
    [230, 18.5, 5.2, true],
    [282, 20.2, 7.5, false],
    [302, 23, 4.2, true],
    [335, 21.6, 5.4, true],
    [18, 14.7, 4.65, true],
    [46, 14.5, 4.7, true],
    [115, 11.7, 4.96, true],
    [196, 23, 6.6, true],
    [140, 17, 4.75, true],
  ])
    bed(...point(a, d), h, oak)
  function palm(x, z, h) {
    const R = h * 0.035
    ring('99775c', x, 0, z, R, h, R * 0.59, 9)
    for (let j = 1; j < 12; j++)
      ring(dark, x, j * h * 0.07, z, R * (1.04 - j * 0.026), 0.043, R * (1 - j * 0.026), 8)
    ring('527036', x, h - 0.57, z, R * 0.72, 0.6, R * 0.8, 8)
    for (let i = 0; i < 13; i++) {
      const a = i * 2.397,
        dx = cos(a),
        dz = sin(a),
        k = [leaf, '527036', '729139'][i % 3]
      const len = h * (0.34 + r() * 0.15),
        lift = i / 13
      function P(t, v = 0) {
        return [
          x + dx * len * t - dz * v,
          h + len * t * (0.86 + lift * 0.58 - t * 1.26) - Math.abs(v) * 0.43,
          z + dz * len * t + dx * v,
        ]
      }
      for (let j = 0; j < 9; j++) {
        const t = j / 9
        for (let s of [-1, 1]) {
          const w = s * len * (0.021 + 0.119 * sin(t * 3.14))
          tri(k, P(t), P(t + 0.11), P(t + 0.24, w * 0.91), P(t + 0.138, w))
        }
      }
    }
  }
  for (let [x, z, h] of [
    [-35, 41, 4.9],
    [-38, 43, 5.8],
    [-42, 46, 6.2],
    [-49, 48, 5.5],
    [-39, -3.2, 5.4],
    [-43, -6, 6.6],
    [-48, -10, 4.9],
    [-51, -13, 5.5],
    [23, 12, 4.5],
    [23, 17, 6.1],
    [25, 22, 5.2],
    [-19, 54, 6],
    [-5, 53, 6.6],
  ])
    palm(x, z, h)
  function hedge(x, z, w, a, h = 1) {
    const done = startSection(x, z, a)
    b(trim, 0, 0.1, 0, w + 0.35, 0.23, 1.59)
    b(leaf, 0, 0.32, 0, w, h * 0.52, 1.28)
    const g = new T.IcosahedronGeometry(1, 0)
    for (let i = 0; i < w * 5; i++) {
      let X = r() * w - w * 0.5,
        Z = r() - 0.5,
        y = h * (0.55 + r() * 0.28)
      shape([leaf, '527036', '729139'][i % 3], g, X, y, Z, 0.38, 0.29, 0.43, i)
      for (let j = 0; j < 18; j++) {
        let t = r() * 6.28,
          q = r() * 1.78,
          p = 0.34 * sin(q)
        let u = X + cos(t) * p,
          v = Z + sin(t) * p,
          Y = y + 0.26 * cos(q)
        let a = cos(t) * 0.117,
          c = sin(t) * 0.117
        tri(
          [leaf, '527036', '729139', '91a63d'][j % 4],
          [u, Y, v],
          [u + a * 0.65 + c * 0.37, Y + 0.078, v + c * 0.65 - a * 0.37],
          [u + a, Y + 0.085 + r() * 0.064, v + c],
          [u + a * 0.65 - c * 0.37, Y + 0.036, v + c * 0.65 + a * 0.37],
        )
      }
      if (i % 3 === 1) shape(i % 2 ? 'd0522b' : 'd67554', g, X, y + 0.28, Z, 0.099, 0.089, 0.112)
    }
    done()
  }
  for (let s of [-1, 1]) {
    hedge(-72.2 + 33.6 + s * 5.34, 19.1 - 9 + s * 19.95, 10, 105 * rad + s * 0.74)
  }
  for (let i = 0; i < 2; i++) hedge(14.7 + i * 4, 6 + i * 12, 6, -78 * rad, 0.82)
  hedge(14.4, -15.1, 4.42, 0.21, 0.74)
  hedge(11.4, -28.5, 6.1, 0.21, 0.74)
  hedge(-22, 29, 7, 0.23, 0.68)
  hedge(-20, -10, 5, -1.2, 0.82)
  function standard(x, z, h) {
    ring(shade, x, 0.01, z, 0.16, 0.9, 0.13, 8)
    ring('647e80', x, 0.8, z, 0.09, h - 0.8, 0.063, 9)
    b(shade, x, h, z, 1.34, 0.065, 0.09)
    for (let t of [-1, 1]) {
      ring('lamp', x + t * 0.42, h - 0.19, z, 0.194, 0.38, 0.24, 10)
      ring(tin, x + t * 0.42, h + 0.19, z, 0.34, 0.205, 0.06, 10)
    }
  }
  for (const [a, d, h] of [
    [154, 39, 5.1],
    [179, 35, 5.1],
    [211, 33, 5.6],
    [300, 44, 5.3],
    [323, 35, 5.1],
    [8, 39, 5.35],
    [54, 16.3, 4.15],
    [110, 22.1, 4.65],
    [132, 35.5, 5],
    [271, 55, 5.5],
  ])
    standard(...point(a, d), h)
  function bench(x, z, a) {
    const done = startSection(x, z, a)
    for (let s of [-1, 1]) {
      b(shade, s * 0.88, 0.213, 0, 0.11, 0.43, 0.53)
      b(trim, s * 0.88, 0.039, 0, 0.32, 0.09, 0.67)
    }
    for (let j = -2; j <= 2; j++) b(wood, 0, 0.469, 0.114 * j, 2.46, 0.092, 0.104)
    done()
  }
  bench(-3, 12.44, 0.21)
  bench(15.81, -8, 0.21)
  bench(-9, -18, 0.45)
  bench(-9.5, 24, 0.22)
  function roof(w, d, y, h) {
    b(white, 0, y - 0.13, 0, 2 * w, 0.24, 2 * d)
    b(tile, 0, y, 0, 2 * w + 0.18, 0.15, 2 * d + 0.18)
    const l = w - d,
      A = [-l, y + h, 0],
      B = [l, y + h, 0]
    rod(tile, A, B, 0.13)
    for (let s of [-1, 1]) {
      const P = [s * w, y, s * d],
        Q = [-s * w, y, s * d],
        R = [s * w, y, -s * d]
      tri('a9593b', P, Q, s > 0 ? A : B, s > 0 ? B : A)
      tri('a9593b', P, R, s < 0 ? A : B)
      for (let q of [-1, 1]) rod(tile, [s * w, y, q * d], s < 0 ? A : B, 0.139, 7)
      for (let j = 1; j <= 16; j++) {
        let t = j / 17,
          x = w - d * t,
          Y = y + t * h + 0.012,
          Z = d * (1 - t)
        rod(tile, [-x, Y, s * Z], [x, Y, s * Z], 0.025, 4)
        rod(tile, [s * x, Y, -Z], [s * x, Y, Z], 0.025, 4)
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 15 + i * 1.19,
      z = 44 + i * 5.53
    b(white, x, 0.017, z, 0.137, 0.017, 2.1, 0.21)
  }
  for (let i = 0; i < 21; i++) {
    let x = -55 + i * 5.81,
      z = 126 - x * 0.21
    b(tin, x, 1.24, z, 6.2, 2.47, 0.43, 0.21)
    b(white, x, 2.5, z, 6.2, 0.17, 0.57, 0.21)
    if (i % 3) tree(x, 5 + z, 7 + r() * 3, false, false, false)
  }
  // Backstop, planted tennis court boundary and floodlights.
  end = startSection(55, 0, 12 * rad)
  b('grass', 0, -0.09, 0, 34, 0.19, 109)
  for (let j = -1; j <= 1; j++) {
    const z = 35 * j
    b('647e80', 0, 0.02, z, 16, 0.03, 30)
    for (let s of [-1, 1]) {
      b(white, s * 5.5, 0.04, z, 0.062, 0.014, 23.8)
      b(white, 0, 0.04, z + s * 11.88, 11, 0.014, 0.06)
    }
    b(shade, 0, 0.55, z, 12, 0.99, 0.068)
  }
  for (let i = -17; i <= 17; i++) b(tin, -14.5, 2.7, i * 3, 0.082, 5.46, 0.082)
  for (let y of [0.14, 2.72, 5.4]) b(tin, -14.5, y, 0, 0.075, 0.087, 102.08)
  for (let i = -170; i <= 170; i++) {
    let z = i * 0.3
    b(tin, -14.5, 2.76, z, 0.011, 5.28, 0.012)
  }
  for (let i = 0; i <= 24; i++) b(tin, -14.5, 0.14 + 0.219 * i, 0, 0.013, 0.013, 102)
  for (let s of [-1, 1]) {
    for (let i = 0; i <= 10; i++) b(tin, i * 2.9 - 14.5, 2.7, s * 51, 0.082, 5.46, 0.082)
    for (let y of [0.14, 2.72, 5.4]) b(tin, 0, y, s * 51, 29.04, 0.087, 0.075)
  }

  for (let j = -2; j <= 2; j++) {
    const z = j * 20
    ring(trim, -12, 0, z, 0.157, 13, 0.116, 8)
    b(trim, -12, 12.73, z, 0.17, 0.13, 3)
    for (let u = -1; u <= 1; u++) b(shade, -12, 13.1, z + u * 0.9, 0.72, 0.79, 0.8)
  }
  end()
  for (let i = -16; i <= 16; i++) tree(35 + 0.21 * i * 3, i * 3, 5.2 + r() * 2.34, false, false, false)
  for (let i = -15; i <= 14; i++) tree(68 + 0.21 * i * 4, 4 * i, 5 + r() * 5, false, false, false)
  for (let j = -9; j <= 9; j++) {
    let x = 32.5 + 0.21 * j * 5,
      z = j * 5
    b('527036', x, 0.58, z, 1.71, 1.29, 5.36, 0.21)
    for (let i = 0; i < 7; i++)
      shape(
        i % 2 ? '527036' : leaf,
        new T.IcosahedronGeometry(1),
        x - 0.43 + r() * 0.41,
        1.22 + r() * 0.47,
        z + i * 0.68 - 2.1,
        1.18,
        0.69,
        1.34,
        i,
      )
  }

  // West lawn, southern parking and the Mashiki neighbourhood.
  for (let i = 0; i < 42; i++) {
    const a = 195 + r() * 137,
      d = 94 + r() * 51
    tree(...point(a, d), 5 + r() * 7, false, false, false)
  }
  for (let i = 0; i < 28; i++) {
    const a = r() < 0.5 ? 116 + r() * 35 : 178 + r() * 48
    tree(...point(a, 64 + r() * 28), 5 + r() * 6, false, false, false)
  }
  for (let j = 0; j < 2; j++)
    for (let i = -10; i < 12; i++) {
      const x = i * 17 + r() * 4,
        z = 179 + j * 32 - 0.22 * x + r() * 13
      const w = 11 + r() * 5,
        h = 7.2 + 3.4 * Math.floor(r() * (j ? 6 : 3)),
        m = ['squareWindow', 'gridWindow', 'postWindow'][Math.floor(r() * 3)]
      b(m, x, h * 0.5, z, w, h, 14, 0.219)
      b(stone, x, h, z, w + 0.6, 0.56, 14.71, 0.219)
      b(stone, x + 1, h + 1.08, z, 4.6, 2.1, 6, 0.219)
      if (i % 2 === 0) for (let y = 3.4; y < h; y += 3.4) b(stone, x - 1.54, y, z - 6.86, w, 0.32, 1.82, 0.219)
    }
  for (let i = 0; i < 16; i++) tree(-70 - r() * 45, -51 - i * 3, 7 + r() * 6, false, false, false)
  for (let i = 0; i < 35; i++) {
    const a = 277 + r() * 47
    tree(...point(a, 58 + r() * 39), 3.5 + r() * 5.7, false, false, false)
  }
  for (let j = 0; j < 26; j++) {
    const a = j < 13 ? 107 + r() * 45 : 214 + r() * 26
    tree(...point(a, 38 + r() * 31), 3.1 + r() * 6.1, false, false, false)
  }
  for (let i = 0; i < 15; i++) {
    const x = -89 + i * 12,
      z = 132 - 0.22 * x
    b('grass', x, -0.03, z, 13, 0.21, 5, 0.21)
    tree(x, z, 5 + r() * 6, false, false, false)
    standard(x + 4, z, 7.1)
  }
  for (let j = 0; j < 10; j++) {
    const x = 84 + j * 12,
      z = 58 + r() * 22,
      w = 9 + r() * 3,
      h = 5.8 + Math.floor(r() * 5) * 3.4
    b(j % 2 ? 'postWindow' : 'squareWindow', x, h * 0.5, z, w, h, 13, 0.21)
    b(stone, x, h, z, w + 0.41, 0.51, 13.61, 0.21)
    b(white, x + 1, h + 0.86, z, 5.86, 1.71, 4.71, 0.21)
  }
}
