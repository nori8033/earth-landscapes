// The ALMA antenna at any pointing, placed by the Chajnantor scene.
export function antenna({ T, shape }, x, y, z, az, el, detail, scale = 1) {
  const fine = detail === 2,
    medium = detail >= 1
  const n = fine ? 96 : medium ? 36 : 20,
    m = fine ? 32 : medium ? 16 : 10
  const white = 'efefeb',
    rim = 'bdc1c7',
    frame = 'a1aab3',
    shade = '88929b',
    dark = '3c424e',
    black = '151924'
  const tau = 2 * Math.PI,
    { sin, cos } = Math
  const batches = new Map()
  const V = (...args) => new T.Vector3(...args)
  function tri(k, a, b, c) {
    if (!batches.has(k)) batches.set(k, [])
    batches.get(k).push(...a, ...b, ...c)
  }
  function face(k, a, b, c, d) {
    tri(k, a, b, c)
    tri(k, a, c, d)
  }
  function rod(k, a, b, r, count = 4) {
    const p = V(...a),
      q = V(...b),
      axis = q.clone().sub(p).normalize()
    const u = V()
      .crossVectors(axis, Math.abs(axis.y) > 0.97 ? V(1, 0, 0) : V(0, 1, 0))
      .normalize()
      .multiplyScalar(r)
    const v = V().crossVectors(axis, u)
    const at = (o, t) => o.clone().addScaledVector(u, cos(t)).addScaledVector(v, sin(t)).toArray()
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count,
        b = ((i + 1) * tau) / count
      face(k, at(p, a), at(p, b), at(q, b), at(q, a))
      if (r > 0.1) {
        tri(k, p.toArray(), at(p, b), at(p, a))
        tri(k, q.toArray(), at(q, a), at(q, b))
      }
    }
  }
  function block(k, x, y, z, w, h, d) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      e = y + h / 2,
      f = z - d / 2,
      g = z + d / 2
    face(k, [a, c, f], [a, e, f], [b, e, f], [b, c, f])
    face(k, [a, c, g], [b, c, g], [b, e, g], [a, e, g])
    for (const X of [a, b]) face(k, [X, c, f], [X, c, g], [X, e, g], [X, e, f])
    for (const Y of [c, e]) face(k, [a, Y, f], [a, Y, g], [b, Y, g], [b, Y, f])
  }
  function loft(k, fn, count = m) {
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count,
        b = (tau * (i + 1)) / count
      face(k, fn(a, 0), fn(b, 0), fn(b, 1), fn(a, 1))
    }
  }
  // Conical azimuth pedestal, levelling feet and drive bearing.
  const base = (k, a, b, u, v) => loft(k, (t, j) => [cos(t) * (j ? v : u), j ? b : a, sin(t) * (j ? v : u)])
  base(rim, 0, 2.35, 2.65, 1.61)
  base(rim, 2.35, 2.54, 1.65, 1.65)
  base(dark, 2.54, 2.7, 1.54, 1.54)
  base(frame, 2.7, 3.1, 1.65, 2.35)
  if (medium) {
    base(shade, 0, 0.11, 2.72, 2.72)
    base(frame, 0.67, 0.71, 2.39, 2.38)
    for (let i = 0; i < 12; i++) {
      let a = (i * tau) / 12
      rod(rim, [2.65 * cos(a), 0, 2.65 * sin(a)], [1.61 * cos(a), 2.35, 1.61 * sin(a)], 0.022)
      block(shade, 2.62 * cos(a), 0.16, 2.62 * sin(a), 0.24, 0.32, 0.24)
    }
  }
  const pivot = 7.15,
    tilt = (el * tau) / 360
  block(rim, 0, 3.56, -0.34, 5.2, 1.1, 3.22)
  block('9da7b3', 0, 4.54, -0.34, 3.8, 1.12, 2.41)
  block(shade, 0, 4.1, -0.34, 3.8, 0.15, 3.1)
  // Fork side plates, elevation bearings and receiver cabin
  for (const s of [-1, 1]) {
    const section = [
      [-2, 3.12],
      [1.3, 3.12],
      [1.46, 7.22],
      [1, 8.33],
      [0, 8.72],
      [-1.07, 8.35],
      [-1.64, 7.45],
    ]
    for (let i = 0; i < section.length; i++) {
      const [a, b] = section[i],
        [c, d] = section[(i + 1) % section.length]
      face(rim, [s * 1.87, b, a], [s * 2.7, b, a], [s * 2.7, d, c], [s * 1.87, d, c])
      for (const X of [1.87, 2.7]) tri(rim, [s * X, b, a], [s * X, d, c], [s * X, 5, 0])
    }
    rod(rim, [s * 1.61, pivot, 0], [s * 2.79, pivot, 0], 1.32, m)
    if (medium) {
      rod(white, [s * 2.78, pivot, 0], [s * 2.84, pivot, 0], 1.1, m)
      rod(shade, [s * 2.83, pivot, 0], [s * 2.88, pivot, 0], 0.24, 12)
      block(rim, s * 2.72, 4.72, -0.39, 0.14, 1.3, 1.64)
      block(white, s * 2.83, 4.72, -0.39, 0.14, 1.22, 1.56)
      for (let j = 0; j < 5; j++) block(shade, s * 2.91, 4.4 + j * 0.1, -0.39, 0.036, 0.038, 1)
    }
  }
  block(rim, 0, 3.27, -2.82, 5.22, 0.23, 1.88)
  if (medium) {
    block(dark, 0, 3.16, -2.97, 5.2, 0.08, 1.5)
    for (const s of [-1, 1]) {
      block(white, s * 1.92, 3.95, -2.49, 1.19, 1.25, 0.97)
      for (let j = 0; j < 8; j++) block(shade, s * 1.92, 3.68 + j * 0.075, -2.99, 0.9, 0.04, 0.046)
      for (let i = 0; i <= 3; i++) rod(shade, [s * i * 0.85, 3.26, -3.68], [s * i * 0.85, 4.39, -3.68], 0.035)
      for (let j = 0; j < 3; j++) {
        let h = 3.5 + j * 0.44
        rod(frame, [s * 2.55, h, -3.68], [s * 2.55, h, -2.85], 0.039)
        rod(frame, [s * 2.55, h, -3.68], [0, h, -3.68], 0.039)
      }
      rod(dark, [s * 2.1, 3.15, -2.66], [s * 1.47, 2.75, -0.88], 0.1)
    }
  }
  // Hooded lighting below the service deck and cabling at the drive.
  if (medium)
    for (const s of [-1, 1]) {
      block(dark, s * 2.39, 3.03, -2.42, 0.25, 0.16, 0.39)
      block('lamp', s * 2.39, 2.934, -2.42, 0.18, 0.075, 0.27)
      for (let i = 0; i < 3; i++) {
        const a = s * (1.35 + 0.13 * i)
        rod(dark, [a, 3.25, -2.43], [a, 2.89, -2.36], 0.052)
        rod(dark, [a, 2.89, -2.36], [s * 1.31, 2.81, -1.02], 0.052)
      }
    }
  if (fine) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        let a = (i * tau) / 9
        rod(
          dark,
          [s * 2.83, pivot + 0.88 * cos(a), 0.88 * sin(a)],
          [s * 2.87, pivot + 0.88 * cos(a), 0.88 * sin(a)],
          0.046,
          6,
        )
      }
      block(shade, s * 2.73, 3.34, 0.41, 0.14, 0.17, 1.15)
      block('e99f2e', s * 2.8, 3.34, 0.41, 0.04, 0.105, 0.9)
    }
    for (let i = 0; i < 14; i++) {
      const X = -1.58 + i * 0.24
      block('9da7b3', X, 3.56, 1.295, 0.038, 0.85, 0.028)
    }
    for (const s of [-1, 1]) {
      block(frame, s * 1.64, 3.46, 1.312, 0.13, 0.7, 0.14)
      rod('9da7b3', [s * 1.35, 3.38, 1.302], [s * 1.35, 3.85, 1.302], 0.036)
    }
    for (let i = 0; i < 36; i++) {
      const a = (tau * i) / 36
      rod(shade, [1.635 * cos(a), 2.4, 1.635 * sin(a)], [1.679 * cos(a), 2.4, 1.679 * sin(a)], 0.041, 5)
    }
  }
  const P = (u, v, w) => [u, pivot + v * cos(tilt) + w * sin(tilt), w * cos(tilt) - v * sin(tilt)]
  const R = (a, r, d) => P(r * cos(a), r * sin(a), d)
  rod(white, P(0, 0, -2.1), P(0, 0, 1.58), 1.82, m)
  // Parabolic primary, central receiver opening, and segmented backup structure.
  const f = (r) => 1.87 + (r * r) / 19.2
  const shell = (k, a, b, u, v, count = n) => loft(k, (t, j) => R(t, j ? b : a, j ? v : u), count)
  shell(black, 0.35, 0.35, 1.61, 1.89)
  shell(black, 0, 0.35, 1.84, 1.84)
  shell(white, 1.68, 3.18, 1.08, 1.24)
  shell(rim, 3.18, 5.94, 1.24, 3.19)
  shell(white, 5.94, 6, 3.19, f(6))
  const nr = fine ? 18 : medium ? 7 : 4
  const tones = ['aaabb4', 'b9bac4', 'c6c8d1', 'ced0da', 'd6d9e1', 'e0e2e8', 'e9ebf0', 'f4f5f9', 'fbfbfd']
  for (let j = 0; j < nr; j++) {
    const r = 0.35 + (5.65 * j) / nr,
      b = 0.35 + (5.65 * (j + 1)) / nr
    for (let i = 0; i < n; i++) {
      let a = (tau * i) / n,
        c = (tau * (i + 1)) / n
      const variation = ((Math.floor(i / (fine ? 3 : 1)) * 7 + Math.floor(j / 3) * 3) % 5) * 0.138 - 0.28
      const level = Math.floor(4.88 - (r + 0.24) * sin((a + c) * 0.5) * 0.74 + variation)
      face(tones[Math.max(0, Math.min(8, level))], R(a, r, f(r)), R(a, b, f(b)), R(c, b, f(b)), R(c, r, f(r)))
    }
    if (fine && j % 3 === 2) shell(shade, b - 0.012, b, f(b - 0.012) + 0.005, f(b) + 0.005)
  }
  if (medium) {
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      rod(frame, R(a, 3.18, 1.24), R(a, 5.95, 3.18), 0.055)
      rod(white, R(a, 5.95, 3.18), R(a, 6, f(6)), 0.08)
      if (fine) {
        for (let j = 0; j < nr; j++) {
          const b = 0.35 + (5.65 * j) / nr,
            c = 0.35 + (5.65 * (j + 1)) / nr
          if (j < 6 && i % 2) continue
          face(
            shade,
            R(a, b, f(b) + 0.006),
            R(a, c, f(c) + 0.006),
            R(a + 0.003, c, f(c) + 0.006),
            R(a + 0.003, b, f(b) + 0.006),
          )
        }
      }
    }
    shell(white, 5.93, 6.04, f(6) + 0.012, f(6) + 0.012)
  }
  // Curved quadripod with triangulated side chords and a suspended secondary.
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    const A = R(a, 5.99, f(6)),
      B = R(a, 4.67, 5.27),
      C = R(a, 2.62, 6.34),
      D = R(a, 0.24, 6.59)
    const chain = medium ? [A, B, C, D] : [A, C, D]
    for (let j = 1; j < chain.length; j++) rod(white, chain[j - 1], chain[j], medium ? 0.064 : 0.095)
    if (medium)
      for (const s of [-1, 1]) {
        const E = R(a + s * 0.12, 4.43, 4.85),
          F = R(a + s * 0.23, 2.64, 5.94)
        for (const [p, q] of [
          [A, E],
          [E, F],
          [F, D],
          [B, E],
          [C, F],
          [B, F],
        ])
          rod(shade, p, q, 0.036, 3)
      }
  }
  if (fine)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      for (const s of [-1, 1]) {
        const p = R(a + s * 0.112, 4.43, 4.82)
        rod(shade, p, R(a + s * 0.17, 4.14, f(4.14)), 0.026)
        rod(dark, R(a + s * 0.17, 4.14, f(4.14)), R(a + s * 0.17, 4.14, f(4.14) + 0.09), 0.072, 8)
      }
    }
  rod(white, P(0, 0, 6.54), P(0, 0, 6.91), 0.32, m)
  shell(shade, 0.38, 0.25, 6.53, 6.25, m)
  shell(dark, 0.25, 0, 6.25, 6.21, m)
  for (const [k, coords] of batches) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    shape(k, g, x, y, z, scale, scale, scale, az)
  }
}
