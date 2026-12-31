import { nursery } from '../../../../../garden.mjs'
// Axes follow the museum facade. The long approach connects the science plaza,
// Sunpiazza and the subway stairways, with the service road behind the park.
export default function winter({ T, box, ring, shape, startSection, beacon }) {
  const angle = (115 * Math.PI) / 180
  const end = startSection(-62.35, 22.46, angle)
  let seed = 2277
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const snow = 'snow',
    bark = '51483f',
    metal = '526170'
  const mound = new T.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)
  const clump = new T.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2)
  function drift(x, z, w, h, d) {
    shape(snow, h > 0.4 ? mound : clump, x, -0.04, z, w, h, d)
  }
  // Damp slush around each ploughed edge has a darker value than fresh snow.
  const slush = new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2)
  function contact(x, z, w, d) {
    shape('a6b1bc', slush, x, 0.019, z, w, 0.005, d)
    shape('8f979f', slush, x, 0.022, z, w * 0.81, 0.007, d * 0.81)
  }
  const field = (key, x, z, w, d, y, turn = 0) =>
    shape(key, new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, y, z, 1, 1, 1, turn)
  field(snow, 0, 0, 2100, 2100, -0.05)
  const pave = (x, z, w, d, y, turn = 0) => field('paving', x, z, w, d, y, turn)
  pave(-6, 45, 26, 38, 0)
  pave(21, 49, 57, 8, 0.004, 0.08)
  pave(-1.5, 73, 12, 34, 0.006)
  pave(-31.6, 38.4, 65, 6, 0.003, -0.42)
  pave(-19, 74, 39, 5, 0.005, 0.52)
  pave(-19, 95, 6, 68, 0.009)
  pave(-10, 86, 18, 5, 0.013)
  pave(-53, 53, 6, 55, 0.007, 0.22)
  pave(-36, 22, 46, 9, 0.009)
  pave(-32, 66, 56, 6, 0.008)
  pave(22, 65, 40, 29, -0.002)
  pave(46, 89, 6, 79, 0.002)
  pave(16, 63, 28, 8, 0.011, -0.59)
  // Light granite square with dark aggregate surrounds and tactile route.
  for (let i = 0; i < 14; i++) box('969aa2', -6, 0.009, 28 + i * 2.75, 26, 0.018, 0.107)
  for (let i = 0; i < 10; i++) box('969aa2', -18.4 + i * 2.75, 0.009, 45.87, 0.106, 0.016, 35.74)
  for (let k = 0; k < 4; k++) {
    box('c49878', -2.16 + k * 0.08, 0.023, 38.95, 0.065, 0.015, 24)
    box('c49878', 23.16, 0.026, 50.85 + k * 0.08, 50.36, 0.018, 0.065, 0.08)
  }
  // Windrows left by ploughs: irregular crown and a steeper cut on the path side.
  function bank(x, z, X, Z, width, height, side = 1) {
    const length = Math.hypot(X - x, Z - z),
      n = Math.ceil(length / 0.64),
      p = [],
      idx = []
    const cross = [
      [-1, -0.15],
      [-0.87, 0.42],
      [-0.67, 0.85],
      [-0.27, 1],
      [0.29, 0.78],
      [0.74, 0.27],
      [1.14, -0.13],
    ]
    for (let i = 0; i <= n; i++) {
      const q = i / n,
        s = Math.min(1, Math.min(i, n - i) * 0.43)
      const ridge = height * (0.77 + rand() * 0.3 + 0.11 * Math.sin(i * 0.57)) * s
      for (const [u, v] of cross) {
        const d = width * (u + rand() * 0.17 + Math.cos(i * 0.36) * 0.06) * side
        p.push(
          x + q * (X - x) + (d * (Z - z)) / length,
          v * ridge - 0.095 + rand() * 0.085,
          z + q * (Z - z) - (d * (X - x)) / length,
        )
      }
      if (i === 0) continue
      for (let j = 0; j < cross.length - 1; j++) {
        const a = (i - 1) * cross.length + j,
          b = a + cross.length
        if (side > 0) idx.push(a, b, a + 1, a + 1, b, b + 1)
        else idx.push(a, a + 1, b, a + 1, b + 1, b)
      }
      if (i % 2 === 1) {
        const d = side * width * -0.82
        contact(
          x + q * (X - x) + (d * (Z - z)) / length,
          z + q * (Z - z) - (d * (X - x)) / length,
          0.31 + 0.46 * s,
          0.41 + 0.38 * s,
        )
      }
      if (rand() < 0.47) {
        const d = side * width * (rand() * 0.24 - 1.07)
        drift(
          x + q * (X - x) + (d * (Z - z)) / length,
          z + q * (Z - z) - (d * (X - x)) / length,
          0.22 + rand() * 0.66,
          0.11 + rand() * 0.24,
          0.22 + rand() * 0.63,
        )
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(idx)
    shape(snow, geo, 0, 0, 0)
  }
  bank(-20, 26, -20, 46, 2.3, 1.5, -1)
  bank(-19.9, 56, -18.3, 64, 2.2, 1.26, -1)
  bank(7, 29, 8.8, 46, 2.08, 1.39)
  bank(8, 56, 6, 72, 2.54, 1.03)
  bank(5.7, 72, 5.7, 91, 2.01, 1.45)
  bank(-10.8, 79, -10.6, 91, 2.3, 1.37, -1)
  bank(-40, 64, -30, 59, 1.74, 1.32)
  bank(-10.3, 91, 38, 90, 2.02, 1.72, -1)
  bank(-18, 63, -10, 64, 2.1, 1.3, -1)
  bank(12, 42, 48, 41, 1.72, 1.26)
  bank(12, 55, 42, 51, 1.6, 1.08, -1)
  bank(40, 58, 39, 114, 1.6, 1.05)

  // The dial face lies in the equatorial plane. Its needle points north at the local latitude.
  const sx = -8.5,
    sz = 50.8
  const v = (...p) => new T.Vector3(...p)
  const from = v(0, 1, 0),
    to = (p, q, r, color, n = 8, r2 = r) => {
      const delta = q.clone().sub(p),
        mid = p.clone().lerp(q, 0.5)
      const cyl = new T.CylinderGeometry(r2, r, delta.length(), n)
      cyl.applyQuaternion(new T.Quaternion().setFromUnitVectors(from, delta.normalize()))
      shape(color, cyl, ...mid.toArray())
    }
  const shank = '747981'
  const C = v(sx, 2.12, sz),
    lat = (43.036 * Math.PI) / 180
  const axis = v(0.9063 * Math.cos(lat), Math.sin(lat), 0.4226 * Math.cos(lat))
  const east = v(-0.4226, 0, 0.9063)
  const down = v(0.9063 * Math.sin(lat), -Math.cos(lat), 0.4226 * Math.sin(lat))
  const point = (angle, r, h = 0) =>
    C.clone()
      .addScaledVector(east, Math.sin(angle) * r)
      .addScaledVector(down, Math.cos(angle) * r)
      .addScaledVector(axis, h)
  contact(sx, sz, 2.62, 2.43)
  ring('776e6a', sx, 0, sz, 2.24, 0.32)
  ring('51483f', sx, 0.32, sz, 2.27, 0.23)
  ring('d8dde2', sx, 0.55, sz, 2.2, 0.04)
  contact(sx, sz, 2.62, 2.43)
  ring('776e6a', sx, 0.59, sz, 1.44, 0.03)
  ring('d8dde2', sx, 0.62, sz, 1.36, 0.025)
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8
    box('776e6a', sx + 1.68 * Math.sin(a), 0.603, sz + 1.68 * Math.cos(a), 0.23, 0.026, 0.59, a)
    contact(sx, sz, 2.62, 2.43)
    ring('776e6a', sx + 2.01 * Math.sin(a), 0.596, sz + 2.01 * Math.cos(a), 0.142, 0.018, 0.142, 9)
  }
  // Broad flat graduated band and legs, in brushed aluminium.
  for (let i = 0; i < 48; i++) {
    const a = Math.PI * ((i + 0.5) / 48 - 0.5),
      normal = point(a, 1).sub(C)
    const tangent = v().crossVectors(normal, axis).normalize()
    const m = new T.Matrix4().makeBasis(tangent, normal, axis)
    shape('silver', new T.BoxGeometry(0.121, 0.118, 0.345).applyMatrix4(m), ...point(a, 1.778).toArray())
    const target = point(a, 1.71)
    if (i % 2 === 0)
      to(
        target.clone().addScaledVector(axis, 0.18),
        target.clone().addScaledVector(axis, i % 4 ? -0.01 : -0.17),
        0.012,
        metal,
      )
    if (i % 4 === 0) to(point(a, 1.775, 0.17), point(a, 1.775, 0.194), 0.035, shank)
  }
  to(C.clone().addScaledVector(axis, -2.29), C.clone().addScaledVector(axis, 1.56), 0.031, 'silver', 12)
  for (const sign of [-1, 1]) {
    const a = point(sign * 0.77, 1.79)
    const foot = a.clone().addScaledVector(axis, -0.9)
    foot.y = 0.614
    to(a, foot, 0.14, shank, 5)
    to(a, point(sign * 1.57, 1.77), 0.062, 'silver', 6)
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * Math.PI) / 13
    if (i !== 6 && i !== 7)
      drift(
        sx + 3.5 * Math.sin(a),
        sz + 2.88 * Math.cos(a),
        0.82 + rand() * 0.61,
        0.24 + rand() * 0.37,
        0.88 + rand() * 0.54,
      )
  }

  // Sunpiazza Aquarium. Its glazed lift tower is between the two bridges, just above the stairs.
  const ice = 'd8dde2',
    frame = '9ca7ae',
    trim = 'ebeef0',
    blue = '182d5d'
  const ax = 70,
    az = 23
  ring(ice, ax, 0, az, 3.78, 14.6, 3.78, 18)
  for (let k = 0; k < 18; k++) {
    const a = (k * Math.PI) / 9
    const x = ax + Math.sin(a) * 3.72,
      z = az + Math.cos(a) * 3.72
    for (let tier = 0; tier < 3; tier++) {
      box('atriumWindow', x, 3.68 + tier * 4.31, z, 1.02, 3.89, 0.19, a)
      box(trim, x, 3.68 + tier * 4.31, z, 1.06, 0.08, 0.23, a)
      box(trim, x, 3.68 + tier * 4.31, z, 0.072, 3.9, 0.234, a)
    }
  }
  ring(metal, ax, 14.6, az, 3.91, 0.47)
  ring(blue, ax, 15, az, 3.94, 4.97)
  ring('415363', ax, 19.97, az, 3.94, 1.6)
  ring(metal, ax, 21.57, az, 4, 0.21)
  ring(snow, ax, 21.78, az, 4.04, 0.26)
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6
    box(frame, ax + 4.42 * Math.sin(a), 21.8, az + 4.42 * Math.cos(a), 0.073, 0.083, 0.98, a)
    box('lamp', ax + 4.93 * Math.sin(a), 21.74, az + 4.93 * Math.cos(a), 0.19, 0.14, 0.23, a)
  }
  // Raised 水族館 lettering follows the curvature of the drum.
  const word = [
    '404837 033306 435481 6381 4387',
    '1012 0232 1207 12333727 5042 5181 53636548 5383 4585 6588',
    '1002 1032 1223 1713333515 1434 0726 2638 6061 42418182 535878 53737454 557577',
  ]
  for (let i = 0; i < 3; i++) {
    for (const stroke of word[i].split(' ')) {
      const pt = (j) => {
        const a = -1.07 + (i - 1) * 0.39 + (+stroke[j] - 4) * 0.038
        return v(ax + 3.984 * Math.sin(a), 17.01 - +stroke[j + 1] * 0.18, az + 3.984 * Math.cos(a))
      }
      for (let j = 2; j < stroke.length; j += 2) to(pt(j - 2), pt(j), 0.085, trim, 6)
    }
  }
  // Smaller katakana on the band above the aquarium name.
  const brand = [
    '0383 2025 606537',
    '0112 077381',
    '101677 0371 6567 6172 8172',
    '018171 444627',
    '0383 2025 606537 6071 7081',
  ]
  for (const [i, ch] of brand.entries()) {
    for (const path of ch.split(' ')) {
      const pt = (j) => {
        const a = -1.07 + (i - 2) * 0.24 + (+path[j] - 4) * 0.023
        return v(ax + 3.982 * Math.sin(a), 18.45 - +path[j + 1] * 0.101, az + 3.982 * Math.cos(a))
      }
      for (let j = 2; j < path.length; j += 2) to(pt(j - 2), pt(j), 0.047, ice, 5)
    }
  }
  // Cream cladding wraps the walkway and blue entrance box.
  function bridge(x, z, w, d, y) {
    box(ice, x, y, z, w, 4.2, d)
    box('atriumWindow', x, y + 0.33, z, w + 0.062, 1.98, d + 0.073)
    box(snow, x, y + 2.2, z, w + 0.13, 0.2, d + 0.13)
    for (let i = 0; i <= w / 2; i++) box(trim, x - w / 2 + i * 2, y, z + d / 2, 0.17, 4.18, 0.24)
    for (let i = 0; i <= d / 2; i++) box(trim, x - w / 2, y, z - d / 2 + i * 2, 0.24, 4.18, 0.17)
    box(trim, x, y + 0.71, z, w + 0.19, 0.11, d + 0.19)
    for (let i = 0; i < 4; i++) box(frame, x, y - 1.96 + i * 0.29, z, w + 0.18, 0.038, d + 0.18)
  }
  bridge(53.8, 23, 28, 5.4, 10.2)
  bridge(70, 33.8, 5.1, 16, 10.2)
  bridge(81.5, 41, 18, 5, 10.2)
  box('atriumWindow', 42.6, 7.2, 23, 7, 14.4, 8)
  for (let i = -2; i <= 2; i++) box(ice, 42.6 + i * 1.57, 7.2, 27.06, 0.095, 14.4, 0.22)
  for (let i = 0; i <= 12; i++) box(ice, 42.6, 1.2 * i, 27, 7.1, 0.072, 0.22)
  for (const x of [45, 62, 75, 85]) ring(ice, x, 0, x > 70 ? 41 : 23, 0.55, 8.25)
  box(ice, 82, 0, 37, 21, 5.7, 13)
  box(blue, 80, 4.69, 35, 15, 4.14, 12)
  box('atriumWindow', 81, 4.26, 41.21, 9, 2.87, 0.42)
  box('38719b', 79, 6.35, 41, 14, 0.91, 4.17)
  box(trim, 79, 6.82, 41, 14.18, 0.15, 4.22)
  for (let step = 0; step < 16; step++)
    box(step % 2 ? ice : snow, 73, 0.087 * step, 46.9 - step * 0.3, 21, 0.174 * step + 0.04, 0.34)
  for (const z of [26, 42]) {
    box('776e6a', 59, 0.82, z, 3, 1.7, 7)
    box(snow, 59, 1.75, z, 3.13, 0.29, 7.22)
  }
  // The stepped shopping frontage above the festival plaza.
  box(ice, 82, 7.28, 4, 42, 14.56, 25)
  box('atriumWindow', 61.03, 6.04, 2, 1, 9.6, 17.2)
  box(ice, 108, 9.2, 34, 32, 18.4, 53)
  box(ice, 92, 7.24, 56, 30, 14.48, 30, -0.76)
  box(ice, 89, 6.55, 93, 32, 13.1, 50, 0.76)
  for (const [z, a] of [
    [56, -0.76],
    [93, 0.76],
  ]) {
    const x = z === 56 ? 92 : 89
    for (let k = 0; k < 2; k++)
      box(
        k ? 'gridWindow' : 'shopWindow',
        x,
        3.86 + k * 6.45,
        z,
        z === 56 ? 30.33 : 32.4,
        3.78,
        z === 56 ? 30.36 : 50.4,
        a,
      )
    box(snow, x, z === 56 ? 14.6 : 13.22, z, z === 56 ? 30.51 : 32.62, 0.24, z === 56 ? 30.5 : 50.6, a)
  }
  for (let k = 0; k < 4; k++) {
    box(ice, 131, 1.65 + k * 4.95, 70, 56, 4.82, 94, -0.76)
    box('seaWindow', 131, 2.81 + k * 4.95, 70, 56.34, 2.15, 94.26, -0.76)
  }
  box(ice, 119, 14.2, 132, 66, 28.4, 81, -0.76)
  box('shopWindow', 119, 6.1, 132, 66.34, 10.2, 81.3, -0.76)
  for (let j = 0; j < 4; j++) box(frame, 119, 14 + 4 * j, 132, 66.62, 0.35, 81.68, -0.76)
  // Circular fountain, folded park benches, railings around the lowered court.
  ring('776e6a', 24, 0, 68, 6, 0.39)
  ring(snow, 24, 0.39, 68, 6.13, 0.29)
  ring(ice, 24, 0.68, 68, 0.88, 0.75)
  ring(snow, 24, 1.43, 68, 0.92, 0.23, 0.4)
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3
    const x = 24 + 9.3 * Math.sin(a),
      z = 68 + 9.3 * Math.cos(a)
    for (const d of [-1, 1])
      box(metal, x + d * 0.85 * Math.cos(a), 0.24, z - d * 0.85 * Math.sin(a), 0.09, 0.48, 0.57, a)
    box('51483f', x, 0.51, z, 2.33, 0.09, 0.61, a)
    box(snow, x, 0.61, z, 2.46, 0.16, 0.71, a)
    box('776e6a', x + 0.22 * Math.sin(a), 0.75, z + 0.22 * Math.cos(a), 2.32, 0.49, 0.08, a)
    box(snow, x + 0.22 * Math.sin(a), 1.03, z + 0.22 * Math.cos(a), 2.34, 0.1, 0.16, a)
  }
  for (const [x, z, w, d] of [
    [47.6, 65, 0.93, 24],
    [47.6, 27, 0.93, 20],
    [52.1, 53, 9, 0.93],
  ]) {
    box(ice, x, 0.26, z, w, 0.52, d)
    box(snow, x, 0.56, z, w + 0.1, 0.16, d + 0.1)
    box(metal, x, 1.25, z, w > d ? w : 0.12, 0.1, d > w ? d : 0.12)
    const n = Math.round(Math.max(w, d) / 0.32)
    for (let i = 0; i <= n; i++)
      box(
        metal,
        x + (w > d ? w * (i / n - 0.5) : 0),
        0.84,
        z + (d > w ? d * (i / n - 0.5) : 0),
        0.056,
        0.76,
        0.056,
      )
  }

  // Tapered branches in alternating forks. Fine twigs are reserved for nearby crowns.
  function branch(p, q, r, depth) {
    const delta = q.clone().sub(p)
    const cylinder = new T.CylinderGeometry(r * 0.64, r, delta.length(), depth >= 3 ? 6 : 3, 1, true)
    cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(from, delta.normalize()))
    shape(bark, cylinder, ...p.clone().lerp(q, 0.5).toArray())
    if (depth >= 3 && Math.abs(delta.y) < 0.82) {
      to(
        p.clone().addScaledVector(from, r),
        q.clone().addScaledVector(from, r * 0.67),
        r * 0.54,
        snow,
        4,
        r * 0.32,
      )
    }
  }
  function bare(x, z, h, tier) {
    const sway = rand() * 2 * Math.PI
    const spine = (t) => v(x + Math.sin(sway) * h * t * 0.067, h * t, z + Math.cos(sway) * h * t * 0.042)
    branch(v(x, 0, z), spine(0.34), h * 0.024, 4)
    branch(spine(0.337), spine(0.68), h * 0.017, 4)
    const fork = (p, a, dist, thickness, n, tilt) => {
      const q = p.clone().add(v(Math.sin(a) * dist, dist * tilt, Math.cos(a) * dist))
      branch(p, q, thickness, n)
      if (tier === 4 && n === 1 && Math.sin(a * 21) > 0.1) {
        const bud = p.clone().lerp(q, 0.5)
        const tip = bud.clone().add(v(dist * 0.47 * Math.cos(a), dist * 0.74, -dist * 0.62 * Math.sin(a)))
        branch(bud, tip, thickness * 0.38, 0)
      }
      if (n > 0) {
        const bend = rand() - 0.5
        for (const s of [-1, 1])
          fork(
            q,
            a + bend + s * (0.23 + rand() * 0.97),
            dist * (0.45 + rand() * 0.42),
            thickness * 0.61,
            n - 1,
            0.22 + rand() * 1.45,
          )
      }
    }
    for (let i = 0; i < 10; i++)
      fork(
        spine(0.29 + i * 0.042),
        i * 2.4 + sway,
        h * (0.178 - i * 0.008),
        h * (0.013 - i * 0.0007),
        tier,
        0.11 + rand() * 0.78 + i * 0.102,
      )
    drift(x, z, h * 0.206, h * 0.056, h * 0.19)
    contact(x, z, h * 0.223, h * 0.206)
  }
  // Irregular whorls keep the spruces open between overlapping snow-covered branches.
  function spruce(x, z, h) {
    branch(v(x, 0, z), v(x, h, z), h * 0.021, 3)
    for (let i = 0; i < 9; i++) {
      const y = h * (0.12 + 0.098 * i),
        r = h * (0.225 - 0.019 * i)
      ring('2d4947', x, y, z, r * 0.67, h * 0.116, r * 0.38, 7)
      for (let j = 0; j < 8; j++) {
        const a = j * 0.785 + i * 1.89 + rand() * 0.32
        const len = r * (0.34 + rand() * 0.83),
          tier = y + h * (rand() * 0.074)
        const p = v(x, tier + 0.57 * r, z),
          q = v(x + len * Math.sin(a), tier, z + len * Math.cos(a))
        const d = q.clone().sub(p)
        const geo = new T.CylinderGeometry(0.021 * r, 0.32 * r, d.length(), 5, 1, true)
        geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(from, d.normalize()))
        const mid = p.clone().lerp(q, 0.5)
        shape(i % 2 ? '2d4947' : '334c43', geo, ...mid.toArray())
        if (rand() < 0.6) shape(snow, geo, mid.x, mid.y + 0.089 * r, mid.z, 0.93, 0.91, 0.93)
        if (z > 90 && x > -19) {
          const tip = mid.clone().lerp(q, 0.41)
          for (const sign of [-1, 1]) {
            const sub = tip
              .clone()
              .add(v(sign * Math.cos(a) * r * 0.23, -r * 0.19, -sign * Math.sin(a) * r * 0.23))
            to(mid, sub, 0.105 * r, '334c43', 3, 0.01)
          }
        }
      }
    }
    drift(x, z, 1.77, 0.42, 1.66)
  }
  for (const [x, z, h] of [
    [-20, 43, 9],
    [-23.2, 41, 10],
    [-26.8, 38, 8.5],
    [14.6, 42, 10],
    [29, 42, 11],
    [-18, 62, 8],
    [9, 68, 9],
    [-13, 84, 9],
    [25, 94, 10],
    [8, 56, 6],
    [-24, 58, 11],
  ])
    bare(x, z, h, 4)
  for (const [x, z, h] of [
    [-38, 43, 10],
    [-45, 46, 10],
    [-30, 62, 9],
    [-25, 81, 8],
    [-30, 91, 10],
    [-40, 57, 7],
    [-56, 55, 10],
    [34, 55, 8],
    [39, 66, 9],
    [17, 83, 7],
    [15, 91, 8],
    [31, 87, 10],
    [28, 101, 9],
    [39, 98, 10],
  ])
    bare(x, z, h, 3)
  for (let j = 0; j < 15; j++) spruce(-66 - rand() * 39, 26 + rand() * 90, 5 + rand() * 8)
  for (let j = 0; j < 10; j++) spruce(-16 + j * 5, 92 + rand() * 7, 5 + rand() * 5)
  for (const [x, z] of [
    [-30, 43],
    [-21, 76],
    [12, 61],
    [38, 63],
    [42, 90],
    [-12, 93],
    [17, 79],
    [24, 43],
  ]) {
    contact(x, z, 0.39, 0.35)
    ring(metal, x, 0, z, 0.119, 4.22, 0.073, 10)
    ring(frame, x, 0, z, 0.188, 0.67, 0.13, 10)
    box(metal, x - 0.39, 4.16, z, 0.82, 0.089, 0.093)
    box(frame, x - 0.78, 4.23, z, 0.37, 0.14, 0.57)
    box('lamp', x - 0.78, 4.13, z, 0.34, 0.1, 0.55)
    box(snow, x - 0.78, 4.35, z, 0.42, 0.126, 0.61)
  }

  // Subway entry and covered routes, looking southeast.
  const subway = (x, z, w, d, a) => {
    const panel = (color, u, h, v, width, height, depth) =>
      box(
        color,
        x + u * Math.cos(a) + v * Math.sin(a),
        h,
        z + v * Math.cos(a) - u * Math.sin(a),
        width,
        height,
        depth,
        a,
      )
    panel(frame, 0, 1.81, 0, w, 3.62, d)
    panel('atriumWindow', 0, 2.12, 0, w + 0.13, 1.82, d + 0.09)
    panel(ice, 0, 3.53, 0, w + 0.3, 0.32, d + 0.3)
    panel(metal, 0, 3.76, 0, w + 0.35, 0.19, d + 0.35)
    panel(snow, 0, 4, 0, w + 0.42, 0.35, d + 0.42)
    for (const side of [-1, 1]) {
      const n = Math.ceil(w / 1.58)
      for (let i = 0; i <= n; i++) panel(ice, (i / n - 0.5) * w, 1.78, (side * d) / 2, 0.16, 3.56, 0.27)
      panel(ice, 0, 1.04, (side * d) / 2, w, 0.21, 0.23)
      panel('atriumWindow', 0, 1.36, side * (d / 2 + 0.16), 3.91, 2.72, 0.27)
      for (const k of [-1, 0, 1]) panel(trim, k * 1.91, 1.37, side * (d / 2 + 0.35), 0.11, 2.74, 0.14)
      panel('lamp', 0, 3.04, side * (d / 2 + 0.3), 4.2, 0.62, 0.13)
      panel('38719b', 1.7, 3.04, side * (d / 2 + 0.4), 0.56, 0.49, 0.07)
      panel('38719b', 0, 1.19, side * (d / 2 + 0.36), 3.91, 0.12, 0.16)
    }
  }
  subway(-37, 81, 19, 9, -0.62)
  subway(68, 124, 15, 8, -0.76)
  subway(-17, 114, 5, 5, 0)
  for (const [x, z, w, a] of [
    [-86, 66, 34, -0.03],
    [-79, 114, 24, 0],
    [-56, 80, 28, -0.86],
    [-48, 94, 13, -1.42],
  ]) {
    box(ice, x, 3.17, z, w, 0.53, 5, a)
    box(snow, x, 3.63, z, w + 0.15, 0.41, 5.15, a)
    for (let j = 0; j <= Math.floor(w / 4); j++) {
      const u = (j * w) / Math.floor(w / 4) - w / 2
      ring(frame, x + u * Math.cos(a), 0, z - u * Math.sin(a), 0.18, 3, 0.18, 7)
      box('lamp', x + u * Math.cos(a), 2.87, z - u * Math.sin(a), 0.37, 0.076, 1.13, a)
    }
  }
  // Police box and the ploughed parking lots on the far side of the park.
  box(ice, 39, 2.26, 113, 7, 4.52, 11)
  box('atriumWindow', 38, 1.91, 107.49, 4.26, 2.91, 0.21)
  box(metal, 39, 4.38, 113, 7.72, 0.41, 11.55)
  box(snow, 39, 4.81, 113, 7.83, 0.47, 11.65)
  field(metal, 0, 138, 475, 18, -0.023)
  field(metal, -129, 54, 21, 389, -0.028)
  field('969aa2', 0, 110, 47, 19, -0.022)
  field('969aa2', -83, 91, 55, 40, -0.019)
  for (const [x, z] of [
    [-116, 125],
    [52, 126],
    [-23, 126],
    [-115, 13],
    [-112, 67],
    [32, 147],
    [29, 124],
  ]) {
    ring(metal, x, 0, z, 0.125, 8.31, 0.084, 9)
    box(metal, x, 8.21, z + 1.11, 0.098, 0.12, 2.24)
    box('lamp', x, 8.13, z + 2.18, 0.41, 0.16, 0.76)
  }
  // Cleared bays beyond the walks, with low concrete stops and plough ridges.
  for (const [cx, cz, n] of [
    [1.2, 110, 10],
    [-83, 91, 17],
  ]) {
    for (const side of [-1, 1]) {
      const z = cz + side * 6.1
      for (let i = 0; i <= n; i++) {
        const x = cx + (i - n / 2) * 2.7
        field(ice, x, z, 0.103, 5, -0.012)
        if (i === n) continue
        for (const shift of [0.68, 2.02]) box('787b7e', x + shift, 0.045, z + side * 1.41, 0.58, 0.13, 0.18)
        drift(
          x + 1.26,
          z + side * 2.96,
          1.72,
          0.51 + 0.14 * Math.sin(i * 3.8 + side),
          0.48 + 0.26 * Math.cos(i * 1.7),
        )
      }
    }
  }
  // The timber canopy stands just off the station walk.
  for (const x of [14, 18]) for (const z of [76, 80]) box(bark, x, 1.5, z, 0.22, 3, 0.22)
  box(bark, 16, 2.97, 78, 5.11, 0.29, 5.11)
  shape(snow, new T.CylinderGeometry(0.14, 3.69, 1.2, 4).rotateY(Math.PI / 4), 16, 3.66, 78)
  box(bark, 16, 0.54, 78, 4.13, 0.21, 1.31)
  for (const z of [77, 79]) box(metal, 16, 0.21, z, 3.41, 0.42, 0.68)

  // Walkway edges, the three-headed pole near the dial and the low museum railings.
  bank(-24, 70, -34, 71, 1.23, 0.76)
  bank(-13, 78, -23, 83, 1.41, 0.93)
  bank(-24, 92, -42, 89, 1.36, 1.19)
  bank(-24, 99, -37, 103, 2.45, 1.79)
  bank(-31, 58, -48, 48, 1.53, 1.04)
  bank(-26, 44, -47, 34, 1.97, 1.24)
  bank(-26, 27, -38, 23, 1.71, 0.96)
  bank(38, 100, 12, 103, 1.19, 1.26)
  bank(-10, 122, -46, 123, 1.76, 1.42)
  for (const [x, z] of [
    [-14.1, 43],
    [-47, 28],
  ]) {
    ring(metal, x, 0, z, 0.11, 4.61, 0.077, 10)
    box(frame, x, 4.54, z, 1.73, 0.1, 0.14)
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 0.65
      box(metal, u, 4.94, z, 0.44, 0.55, 0.22, 0.4)
      box('lamp', u + 0.053, 4.94, z + 0.126, 0.36, 0.41, 0.062, 0.4)
      box(snow, u, 5.26, z, 0.47, 0.113, 0.29, 0.4)
    }
  }
  for (let j = 0; j < 21; j++) {
    const x = 12.5 + j * 0.91
    shape(metal, new T.TorusGeometry(0.48, 0.048, 5, 13, Math.PI), x, 0.09, 38.3, 1, 1, 1, Math.PI / 2)
    if (j % 2 === 0) drift(x, 38, 0.89, 0.46, 0.68)
  }
  box(metal, 21.7, 0.07, 38.72, 19, 0.1, 0.18)
  box(metal, 21.7, 0.07, 37.86, 19, 0.1, 0.18)
  const spray = nursery(T, shape, rand)
  // Snow-covered evergreen groundcover peeks through seams in the drift.
  for (let j = 0; j < 88; j++) {
    const a = j * 0.373,
      rx = 3.64 + rand() * 0.61,
      rz = 2.98 + rand() * 0.69
    const x = sx + rx * Math.sin(a),
      z = sz + rz * Math.cos(a)
    if (Math.abs(Math.cos(a)) < 0.16) continue
    const h = 0.26 + rand() * 0.17
    for (let i = 0; i < 10; i++) {
      const theta = i * 2.4 + a,
        r = 0.28 * Math.sqrt(i / 10)
      spray(
        i % 4 === 0 ? 6 : 0,
        x + r * Math.sin(theta),
        0.004,
        z + r * Math.cos(theta),
        0.39,
        h * (1.15 - r),
        theta,
      )
    }
    if (j % 3) shape(snow, clump, x - 0.04, h * 0.53, z + 0.057, 0.4, h * 0.71, 0.38)
  }
  // Additional clusters behind the entrance stairs and on the edge of the wooded lot.
  for (const [x, z, h] of [
    [-33, 99, 14],
    [-24, 97, 11],
    [-44, 110, 12],
    [-23, 119, 9],
    [-28, 94, 8],
    [-60, 46, 12],
    [-55, 32, 10],
    [-70, 52, 10],
    [-51, 52, 11],
    [-38, 27, 10],
    [-44, 26, 11],
    [-66, 36, 12],
    [-58, 94, 14],
    [-46, 109, 10],
    [-7, 95, 9],
    [4, 92, 9],
    [35, 88, 11],
    [45, 82, 13],
    [21, 90, 13],
    [7, 95, 12],
    [-12.5, 41, 6.4],
    [-31, 29, 9],
    [-13.5, 76, 6.6],
    [34, 38, 10],
  ])
    bare(x, z, h, x < -30 ? 2 : 3)
  for (let i = 0; i < 31; i++) {
    const x = -32 + rand() * 19,
      z = 90 + rand() * 12
    drift(x, z, 1.17 + rand(), 0.33 + rand() * 0.7, 1.27 + rand())
  }
  // The white shop wall has a ventilated upper parking level and a recessed arcade.
  for (let j = 0; j < 15; j++) {
    const a = -0.76,
      u = -29 + j * 4.13
    const X = 119 + u * Math.cos(a) - Math.sin(a) * 40.7,
      Z = 132 - u * Math.sin(a) - Math.cos(a) * 40.7
    box('415363', X, 25.9, Z, 3.88, 2.22, 0.44, a)
    box(frame, X, 25.97, Z, 4.22, 0.12, 0.54, a)
    box(ice, X, 10.02, Z, 0.33, 20.04, 0.68, a)
  }
  for (let i = 0; i < 6; i++) {
    const x = 64 + i * 2.51
    box(ice, x, 3.63, 42, 0.31, 7.26, 0.34)
    box('lamp', x + 1.06, 7.99, 42, 1.34, 0.11, 0.21)
  }
  box('38719b', 69, 5.67, 43.22, 10.38, 1.29, 0.39)
  box(ice, 69, 6.38, 43.22, 10.47, 0.15, 0.46)
  box('atriumWindow', 69, 3.68, 43.19, 10.15, 2.54, 0.18)
  for (let k = 0; k < 4; k++) {
    const z = 43.74 + k * 0.78
    box(metal, 74, 4.1 - 0.44 * k, z, 0.091, 1.29, 0.1)
    box(metal, 65, 4.1 - 0.44 * k, z, 0.091, 1.29, 0.1)
  }
  for (const x of [65, 74]) to(v(x, 4.77, 43.74), v(x, 3.45, 46.08), 0.073, metal)

  // Secondary buildings keep an integer storey count across the glazing and the projecting floor slabs.
  function building(
    x,
    z,
    w,
    d,
    h,
    key = 'squareWindow',
    frame = '99918c',
    a = 0,
    floors = Math.round(h / 4),
  ) {
    const pitch = h / floors
    for (let j = 0; j < floors; j++) box(key, x, (j + 0.5) * pitch, z, w, pitch, d, a)
    box(frame, x, h, z, w + 0.3, 0.55, d + 0.3, a)
    box(snow, x, h + 0.39, z, w + 0.4, 0.27, d + 0.4, a)
    if (w < 12) {
      ring(metal, x + 1.84, h, z - 2, 0.17, 1.66, 0.17, 8)
      ring(frame, x + 1.84, h + 1.66, z - 2, 0.27, 0.12, 0.2, 8)
    } else {
      box(frame, x, h + 1.2, z, w * 0.32, 2.3, d * 0.41, a)
      box(snow, x, h + 2.43, z, w * 0.32 + 0.2, 0.21, d * 0.41 + 0.2, a)
    }
    for (let j = 1; j < floors; j++) box(frame, x, (h * j) / floors, z, w + 0.18, 0.24, d + 0.18, a)
  }
  // Atsubetsu municipal offices, post office, schools and hospital.
  box(ice, -74, 6.2, 189, 56, 12.4, 52)
  for (const [y, h] of [
    [1.18, 1.41],
    [5.8, 2.47],
    [10.02, 1.05],
  ])
    box('bronzeWindow', -74, y, 189, 56.42, h, 52.24)
  for (const x of [-90, -61]) box(ice, x, 6.21, 162.6, 15, 12.42, 4)
  box(frame, -74, 12.54, 189, 56.62, 0.39, 52.62)
  box('397c79', -85, 3.54, 157, 2.07, 7.08, 1.5)
  building(-36, -82, 29, 84, 25, 'bronzeWindow', metal)
  building(-75, -158, 48, 28, 21, 'seaWindow')
  building(-175, 177, 58, 44, 16, 'gridWindow', ice)
  building(113, -73, 67, 81, 17, 'pearlWindow')
  building(180, -61, 45, 70, 14, 'gridWindow', ice, -0.25)
  building(46, 195, 34, 42, 36, 'seaWindow')
  building(-12, 194, 59, 53, 12, 'postWindow', trim)
  building(202, 142, 87, 109, 29, 'gridWindow', 'bcb7b2', -0.76)
  building(237, 54, 87, 94, 31, 'gridWindow', 'bcb7b2', -0.76)
  building(277, 154, 114, 109, 24, 'seaWindow', 'bcb7b2', -0.76)
  building(13, 290, 47, 35, 44, 'pearlWindow', 'bcb7b2', -0.43)
  building(-83, 272, 31, 32, 41, 'gridWindow', 'bcb7b2', -0.43)
  // Aoba housing and the compact detached homes south of the park.
  for (const [x, z, f] of [
    [-298, 277, 5],
    [-299, 241, 6],
    [-295, 201, 5],
    [-295, 162, 5],
    [-258, 107, 7],
    [-239, 48, 5],
  ])
    building(x, z, 96, 14, f * 3.3, 'postWindow', 'bcb7b2', 0, f)
  for (const [x, z] of [
    [125, -161],
    [161, -148],
    [199, -136],
    [171, -254],
    [191, -197],
    [-11, -291],
    [29, -288],
  ])
    building(x, z, 31, 16, 32, 'pearlWindow', 'bcb7b2', -0.32, 10)
  for (let j = 0; j < 16; j++) {
    const z = -145 + j * 18
    for (const x of [-155, -173, -195]) {
      const h = x === -155 && j % 4 === 0 ? 13 : 6.3 + rand() * 1.3
      building(x, z + rand() * 4, 9.5, 11.7, h, j % 3 ? 'postWindow' : 'sandWindow', j % 2 ? '99918c' : frame)
    }
  }
  for (let j = 0; j < 10; j++)
    building(-255 + j * 27, -271 + rand() * 70, 18, 14, 9 + 4 * (j % 4), j % 3 ? 'postWindow' : 'seaWindow')
  for (const [x, z, w, d, h] of [
    [268, -124, 44, 25, 31],
    [267, -161, 49, 35, 12],
    [248, -44, 37, 70, 29],
    [314, -9, 81, 42, 8],
    [180, 295, 62, 59, 27],
    [-182, 248, 54, 38, 32],
  ])
    building(x, z, w, d, h)
  // Long-range roof lights use world metres, separately from the rotating facade section.
  function roofLight(x, y, z) {
    ring(metal, x, y, z, 0.08, 0.6, 0.08, 7)
    beacon?.(
      -62.35 + Math.cos(angle) * x + Math.sin(angle) * z,
      y + 0.65,
      22.46 + Math.cos(angle) * z - Math.sin(angle) * x,
      'low',
    )
  }
  // Premist Tower, 30 storeys, 98.51 m at the highest point.
  const turn = (-25 * Math.PI) / 180
  const corner = (x, z) => [
    82 + Math.cos(turn) * x + Math.sin(turn) * z,
    392 + Math.cos(turn) * z - Math.sin(turn) * x,
  ]
  box('silverWindow', 82, 48, 392, 27, 96, 26.5, turn)
  for (let i = 1; i <= 30; i++) {
    box(ice, 82, 3.2 * i, 392, 29, 0.39, 28.5, turn)
    if (i < 30) box('747981', 82, 3.2 * i + 0.64, 392, 28.97, 0.94, 28.46, turn)
  }
  for (const sign of [-1, 1]) {
    for (const x of [-13.5, 0, 13.5]) {
      const [X, Z] = corner(x, sign * 13.95)
      box(ice, X, 48.1, Z, 1.07, 96.2, 0.82, turn)
      if (x < 0 && sign < 0) roofLight(X, 96.31, Z)
    }
    for (const z of [-12.7, -3, 12.7]) {
      const [X, Z] = corner(14 * sign, z)
      box(ice, X, 48.1, Z, 0.85, 96.2, 1.08, turn)
    }
  }
  box(ice, 82, 97.26, 392, 15, 2.5, 18, turn)
  // Hotel Emisia: clipped corners and the taller ribs of the illuminated crown.
  building(366, 267, 76, 52, 23, 'gridWindow', 'bcb7b2', -0.08)
  box('hotelWindow', 365, 63, 267, 32, 78, 29, -0.08)
  box('hotelWindow', 365, 63, 267, 27, 78, 34, -0.08)
  box('atriumWindow', 365, 108, 267, 30, 12, 30, -0.08)
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 - 0.08
    for (let j = -3; j <= 3; j++) {
      const x = 365 + Math.sin(a) * 15.21 + j * 3.9 * Math.cos(a),
        z = 267 + Math.cos(a) * 15.21 - j * 3.9 * Math.sin(a)
      box('bcb7b2', x, 107.87, z, 1.33, 15.86, 1.49, a)
      box('lamp', x, 103.24, z, 0.4, 0.29, 1.7, a)
      if (k === 2 && Math.abs(j) === 3) roofLight(x, 115.8, z)
    }
  }
  box(ice, 365, 114.27, 267, 30, 0.57, 30, -0.08)
  end()
}
