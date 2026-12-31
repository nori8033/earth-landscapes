// The crest of the old Tajirihama revetment is the height datum.
// Local x runs towards the bay, z follows the seawall towards the southwest.
export default function tajirihama({ box, shape, ring, path, startSection, tree, T }) {
  const pi = Math.PI,
    rad = pi / 180,
    s = Math.sin,
    c = Math.cos
  let seed = 22212
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const axis = new T.Vector3(0, 1, 0)
  function limb(k, a, b, r, t = r, n = 6) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const g = new T.CylinderGeometry(t, r, v.length(), n, 1, true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, v.normalize()))
    shape(k, g, ...a.map((x, i) => (x + b[i]) * 0.5))
  }
  const shore = startSection(0, 0, -32.6 * rad)
  const stone = 'b6b5ae',
    wood = '544538',
    asphalt = '505357'
  // Subdivide the long edges near the eye to avoid precision loss at the near clipping plane.
  function strip(k, x, y, z, w, h, d) {
    shape(k, new T.BoxGeometry(w, h, d, 1, 1, 24), x, y, z)
  }
  function slope(k, x, y, X, Y, z = 0, len = 1500) {
    const g = new T.BoxGeometry(Math.hypot(X - x, Y - y), 0.027, len, 1, 1, 24).rotateZ(Math.atan2(Y - y, X - x))
    shape(k, g, (x + X) * 0.5, (y + Y) * 0.5, z)
  }
  // DEM5A, z15/28975/12999, checked against sections normal to the coastline.
  strip('grass', -525, -3.21, 0, 1000, 1, 1600)
  strip('clay', -31.2, -2.786, 0, 28, 0.181, 1290)
  strip('paving', -19, -2.688, 0, 2.03, 0.082, 970)
  strip(asphalt, -9.57, -1.492, 0, 8.14, 0.31, 1250)
  strip('e3e3df', -13.32, -1.331, 0, 0.12, 0.026, 1230)
  slope(stone, -17.7, -2.68, -13.57, -1.344)
  strip('84979d', -5.65, -0.714, 0, 0.62, 1.422, 1230)
  strip(stone, -5.65, -0.062, 0, 0.683, 0.128, 1230)
  slope(stone, -5.36, -0.034, -5.01, -0.807)
  slope(stone, -5.01, -0.807, -4.63, -1.42)
  strip('dryGrass', -0.44, -1.56, 0, 10.42, 0.334, 1420)
  slope('clay', 4.56, -1.39, 6.42, -1.76)
  for (let j = -80; j <= 80; j++) {
    const z = j * 1.405
    for (let i = 0; i < 5; i++) {
      const h = -1.82 - i * 0.42
      box(i % 2 ? '84979d' : stone, 6.99 + i * 1.08, h - 0.284, z, 1.083, 0.567, 1.377)
    }
  }
  slope(stone, 6.4, -1.85, 12, -4.08)
  const beach = [[11.75,-3.83], [33,-5.49], [44,-6.27], [57,-7.36], [67,-8.97]]
  for (let i = 1; i < beach.length; i++) slope('shingle', ...beach[i-1], ...beach[i])
  // Small clusters of drift gravel behind the toe of the stepped revetment.
  const gravel = new T.OctahedronGeometry(0.068)
  for (let i = 0; i < 420; i++) {
    const z = Math.sin(i * 239.41) * 56
    const x = 5.02 + 0.97 * Math.cos(i * 2.67) ** 2
    shape('746455', gravel, x, -1.36 - (x - 4.56) * 0.198, z)
  }
  box('water', 7900, -7.964, 0, 15700, 0.128, 27800)
  // Grades meet the water only at the outer edge of the foreshore.
  // Foreshore shingle, interrupted lines of surf and two ranks of armour.
  const pebble = new T.OctahedronGeometry(1)
  for (let i = 0; i < 5300; i++) {
    const x = 12 + rand() ** 1.8 * 48
    const z = (rand() - .5) * (44 + x * 2.8)
    const j = beach.findIndex(([edge]) => edge > x)
    const [a, b] = beach[j - 1], [u, v] = beach[j]
    const y = b + (x - a) * (v - b) / (u - a)
    const r = .025 + rand() ** 2 * .065
    shape(pick(['505357','404245','585857','6a6866','a6a49c','474949']),
      pebble, x, y + .022, z, r, .44 * r, r * .76, rand() * 6)
  }
  // The defences and planting use a separate sequence from the shingle.
  seed = 1853070080
  const wave = new T.PlaneGeometry(1, 1).rotateX(-pi / 2)
  for (let j = -146; j <= 146; j++) {
    const z = j * 1.44,
      x = 60.2 + s(z * 0.257) * 0.415 + rand() * 0.33
    shape('c4cccf', wave, x, -7.875, z, 0.38 + rand() * 0.57, 1, 1.57, 0.15 * c(z * 0.26))
    if (rand() < 0.62) shape('abc6cb', wave, x + rand() * 2, -7.886, z + 0.15, 0.23, 1, rand() * 1.04)
  }
  function concrete(x, y, z, size, near) {
    const color = pick(['84979d', '746e66', '5a616c', 'b6b5ae'])
    const q = new T.Quaternion().setFromEuler(new T.Euler(rand() * 6, rand() * 6, rand() * 6))
    for (const [a, b, d] of [
      [1, 1, 1],
      [-1, 1, -1],
      [1, -1, -1],
      [-1, -1, 1],
    ]) {
      const v = new T.Vector3(a, b, d).applyQuaternion(q).normalize()
      const g = new T.CylinderGeometry(0.269, 0.499, 1.19, near ? 4 : 3)
      g.translate(0, 0.493, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, v))
      shape(color, g, x, y, z, size, size, size)
    }
  }
  for (let j = -4; j < 5; j++) {
    const center = j * 146 - 58
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 49; i++) {
        const z = center + i * 2.17 - 52 + rand()
        const x = 129 + row * 3.4 + rand() * 1.76 - s(z * 0.008) * 4
        if ((Math.abs(j) < 2 || j === 2) && row !== 2)
          concrete(x, -7.02 + rand() * 0.82, z, 1.45 + rand() * 0.78, false)
        else shape('84979d', pebble, x, -7.09, z, 3, 1.68 + rand(), 2.31, rand() * 6)
      }
    box('5a616c', 132 - s(center * 0.008) * 4, -7.62, center, 7.7, 1.89, 104)
    if (Math.abs(j) < 2)
      for (let i = 0; i < 2; i++)
        for (let k = 0; k < 33; k++) {
          const z = j * 148 + k * 1.62 - 21 + rand() * 0.39
          concrete(46.9 + i * 1.89 + rand(), -5.77 + 0.38 * rand(), z, 1.12 + 0.32 * rand(), true)
        }
  }
  // Phoenix palms, with overlapping leaflets along arching central ribs.
  function palm(x, y, z, h, detail) {
    const tip = [x + rand() * 0.31, y + h, z + rand() * 0.29]
    ring(stone, x, y, z, 0.682, 0.048, 0.69, 16)
    limb(wood, [x, y, z], tip, 0.235, 0.193, 11)
    for (let i = 0; i < 31; i++) {
      const t = i / 31
      ring(
        i > 23 ? '544538' : '746455',
        x + t * (tip[0] - x),
        y + t * h,
        z + t * (tip[2] - z),
        i > 23 ? 0.305 : 0.22,
        h * 0.03,
        i > 23 ? 0.287 : 0.205,
        9,
      )
    }
    for (let i = 0; i < (detail ? 25 : 22); i++) {
      const a = 2.4 * i + rand() * 0.23,
        u = i / (detail ? 25 : 22),
        L = 1.334 + u * 1.52
      const frond = (t) => [
        tip[0] + L * s(a) * t,
        tip[1] + (5.74 - u * 2.48) * t - 3.11 * t * t,
        tip[2] + L * c(a) * t,
      ]
      const k = pick(['38542c', '527036', '6b813d', '425b32'])
      for (let j = 0; j < 6; j++) limb(k, frond(j / 6), frond((j + 1) / 6), detail ? 0.026 : 0.138, 0.021, 3)
      if (!detail) continue
      for (let j = 1; j < 18; j++) {
        const t = j / 18,
          p = frond(t)
        for (const sign of [-1, 1]) {
          const d = (0.16 + 0.224 * s(pi * t)) * (1 + rand() * 0.33)
          limb(
            k,
            p,
            [
              p[0] + d * (c(a) * sign + 0.69 * s(a)),
              p[1] - 0.082 - rand() * 0.154,
              p[2] + d * (0.69 * c(a) - s(a) * sign),
            ],
            0.061,
            0.004,
            3,
          )
        }
      }
    }
  }
  for (const z of [24, 51, 82, 131, -31, -57, -93, -119])
    palm(1.92 + rand() * 1.18, -1.399, z, 4.33 + rand() * 1.31, Math.abs(z) < 34)
  // Branch cards are UV windows on the shared procedural botany atlas.
  function card(slot, tilt) {
    const g = new T.PlaneGeometry(1, 1)
    if (slot === 6) {
      const pos = g.attributes.position
      // Keep the base of each spray narrow, like a fan of needles.
      pos.setX(2, -0.136)
      pos.setX(3, 0.136)
      pos.setY(0, 0.39 + tilt * 0.19)
      pos.setY(1, 0.39 - tilt * 0.19)
    }
    g.rotateX(tilt)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, ((slot % 4) + uv.getX(i)) / 4, (1 - Math.floor(slot / 4) + uv.getY(i)) / 2)
    return g
  }
  const tuft = card(7, 0),
    sprigs = Array.from({ length: 11 }, (_, i) => card(6, (i - 5) * 0.196).rotateZ(i * 2.4))
  for (let i = 0; i < 950; i++) {
    const z = (rand() < 0.5 ? 1 : -1) * (9.65 + rand() ** 2 * 77)
    const x = rand() < 0.63 ? rand() * 1.03 - 4.72 : rand() * 9.34 - 4.64
    const h = 0.037 + rand() ** 2 * 0.129
    shape('botany', tuft, x, -1.408 + h / 2, z, h * 2.39, h, h, rand() * 6)
  }
  const leaves = ['38542c', '527036', '425b32', '324829', '314430']
  const clump = new T.DodecahedronGeometry(1)
  // The coastal pine belt has open trunks around the plaza and wind-bent tops.
  function pine(x, z, h, detailed, opening) {
    const y = -2.72,
      a = rand() * 6.28,
      lean = rand() * 2.29
    const stem = (t) => [x + lean * t * s(a) + 0.54 * s(5 * t), y + h * t, z + lean * t * c(a) + 0.34 * s(t * 8)]
    const bark = rand() < 0.5 ? wood : '594c42'
    for (let i = 0; i < 4; i++)
      limb(bark, stem(i / 4), stem(i / 4 + 0.258), 0.196 - i * 0.039, 0.16 - i * 0.038, 6)
    for (let i = 0; i < (detailed ? 11 : 6); i++) {
      const t = rand(),
        b = i * 2.41 + a
      const p = stem(0.39 + t * 0.55),
        r = 1.12 + rand() * 1.66 - 0.68 * t
      const end = [p[0] + s(b) * r, p[1] + 1.18 + rand(), p[2] + c(b) * r]
      const elbow = [p[0] + s(b) * r * 0.65, p[1] + 0.39, p[2] + c(b) * r * 0.73]
      limb(bark, p, elbow, 0.069, 0.033, 4)
      limb(bark, elbow, end, 0.04, 0.016, 3)
      const n = detailed ? 10 : 7
      for (let j = 0; j < n; j++) {
        const q = b + j * 2.4
        const radius = rand() * 1.43
        const e = [end[0] + s(q) * radius, end[1] + rand() - 0.55, end[2] + c(q) * radius]
        if (detailed && radius > 1.12) limb(bark, elbow, e, 0.023, 0.009, 3)
        const scale = opening ? 0.92 : 1.27
        shape(
          'botany',
          pick(sprigs),
          ...e,
          (1.32 + rand() * 1.7) * scale,
          (1.04 + rand() * 0.92) * scale,
          1.53,
          q,
        )
        if (j % 2 === 0) shape('botany', sprigs[4], ...e, 2.44, 1.61, 2, q + pi / 2)
      }
    }
  }
  for (let j = -17; j <= 17; j++)
    for (let row = 0; row < 3; row++) {
      const z = j * 4.11 + rand() * 3.8,
        x = -21.5 - row * 5.78 - rand() * 4.34
      const opening = z < -9 && z > -45
      if ((opening && row > 0 && rand() < 0.48) || Math.abs(z - 2) < 2.23) continue
      pine(x, z, (opening ? 7.1 : 8.92) + rand() * 3.45, Math.abs(z) < 46 && row < 2, opening)
    }
  function thicket(x, z, h) {
    const a = 32.6 * rad
    tree(c(a) * x - s(a) * z, s(a) * x + c(a) * z, h, false, false, false, -2.73)
  }
  for (const sign of [-1, 1])
    for (let j = 0; j < 44; j++) {
      const z = sign * (66 + j * 5.94)
      thicket(-22 - rand() * 3.18, z, 11 + rand() * 3.88)
      if (j > 13) shape(pick(leaves), clump, -27, 1.15, z, 6, 5.3 + rand() * 2.7, 6.14, rand())
      if (j === 43)
        for (let i = 0; i < 33; i++)
          shape(pick(leaves), clump, -26, 1.45, z + sign * 9 * i, 9, 6 + rand() * 3.48, 9, rand())
    }
  for (let j = -74; j <= 74; j++) {
    const z = j * 2.03
    if (Math.abs(z) > 43) {
      if (j % 2 === 0) thicket(-19.8 + Math.sin(z) * 1.34, z + Math.cos(z) * 1.61, 6 + rand() * 3.9)
    } else {
      if (j === 1) continue
      ring(wood, -17.91, -2.77, z, 0.081, 1.21, 0.079, 8)
      if (j !== 0 && j !== 1 && j !== 21)
        for (const y of [-2.25, -1.78]) limb(wood, [-17.91, y, z], [-17.91, y, z + 2.03], 0.054)
    }
  }
  for (const sign of [-1, 1])
    for (let j = 0; j < 36; j++) {
      const z = sign * (51 + j * 4.18)
      for (let i = 0; i < 9; i++) {
        const r = 1.6 * rand()
        shape(
          'botany',
          pick(sprigs),
          -18.14 + rand() * 1.45,
          r - 1.65,
          z + 4 * rand(),
          5.51,
          3.68,
          3.31,
          rand() * pi,
        )
      }
    }
  // Paved approaches, plaza and the far hedge on the landward side of the grove.
  box(asphalt, -62, -2.733, 98, 32, 0.09, 205)
  path('paving', -17.94, 2, -52, 2, 4.24, -2.621)
  ring('paving', -54, -2.73, -1, 10.5, 0.15, 10.49)
  for (let i = 0; i < 42; i++) {
    const a = (i * pi) / 21
    if (i % 10 > 1) shape('5a616c', clump, -54 + 9 * c(a), -2.605, -1 + 9 * s(a), 0.44, 0.294, 0.419, a)
  }
  // Stair up to the cycle path, aligned with the opening in the log fence.
  for (let i = 0; i < 9; i++) {
    const y = -1.36 - 0.147 * i
    box(stone, -13.83 - i * 0.427, y - 0.56, 2.03, 0.43, 1.12, 4.008)
  }
  for (const z of [0.045, 4.015]) {
    for (let i = 0; i <= 4; i++) {
      const x = -13.78 - i * 0.965
      ring('e3e3df', x, -1.646 - 0.328 * i, z, 0.043, 1.19, 0.043, 8)
    }
    limb('e3e3df', [-13.78, -0.456, z], [-17.64, -1.768, z], 0.048)
  }
  // Grass and gravel margins around the pine grove.
  for (let i = 0; i < 850; i++) {
    const x = -20 - rand() * 16,
      z = (rand() - 0.5) * 95
    if (Math.abs(z - 2) < 2.25) continue
    const h = 0.245 + rand() * 0.367
    shape('botany', tuft, x, -2.796 + h / 2, z, h * 2.1, h, h, rand() * 6)
  }
  for (let i = 0; i < 96; i++) {
    const z = (i - 48) * 1.03
    shape('sarsen', pebble, -20.09, -2.635, z, 0.203, 0.133, 0.49, rand() * 0.17)
  }
  for (let j = -7; j <= 7; j++) {
    const z = j * 14.9
    box('84979d', -5.347, -0.418, z, 0.038, 0.808, 0.018)
    box('84979d', -5.01, -0.812, z, 0.174, 0.085, 0.31)
    box('505357', -4.908, -0.819, z, 0.058, 0.051, 0.21)
  }
  for (let i = -32; i <= 32; i++) shape(pick(leaves), clump, -93, 1.6, i * 6.2, 6, 4 + rand() * 3.7, 6.82, rand())
  for (let i = -10; i <= 10; i++) thicket(-78, i * 5.86, 9 + rand() * 3.8)
  for (let j = -13; j <= 12; j++) {
    if (j > -5 && j < 1) continue
    ring('84979d', -45.2, -2.7, j * 14, 0.086, 4, 0.065, 8)
    ring('lamp', -45.2, 1.3, j * 14, 0.195, 0.37, 0.237, 10)
  }
  shore()
  // Distant horizon, scaled down about the eye to stay within the scene camera.
  // Summit of Mt Fuji at 31 degrees true, about 70 km across the coastal plain.
  const horizon = [
    [0, 2.45],
    [6, 2.1],
    [12, 1.48],
    [20, 0.84],
    [24, 0.81],
    [28, 1.81],
    [30, 2.69],
    [32, 2.71],
    [34, 1.94],
    [37, 1.05],
    [42, 0.55],
    [49, 0.48],
    [58, 0.22],
    [69, 0.25],
    [82, 0.06],
    [96, -0.19],
    [111, -0.19],
    [124, -0.35],
    [137, -0.35],
    [151, -0.35],
    [176, -0.3],
    [202, -0.3],
    [225, 0.21],
    [280, 2.38],
    [342, 2.14],
    [360, 2.45],
  ]
  const positions = []
  for (let i = 1; i < horizon.length; i++) {
    const [a, h] = horizon[i - 1],
      [b, H] = horizon[i]
    const count = Math.ceil((b - a) * 3)
    for (let j = 0; j <= count; j++) {
      const u = j / count,
        t = (a + u * (b - a)) * rad,
        el = h + (H - h) * u + rand() * 0.079
      const r = 3390
      positions.push([r * s(t), 1.7 + r * Math.tan(el * rad), -r * c(t)])
    }
  }
  const coords = []
  for (let i = 1; i < positions.length; i++) {
    const a = positions[i - 1],
      b = positions[i],
      A = [a[0], -45, a[2]],
      B = [b[0], -45, b[2]]
    coords.push(...A, ...B, ...b, ...A, ...b, ...a)
  }
  const ridges = new T.BufferGeometry()
  ridges.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  shape('697f97', ridges, 0, 0, 0)
  // Late-June patches in the upper gullies of Mt Fuji.
  const cap = []
  for (let i = 0; i < 31; i++) {
    const a = 29.86 + i * 0.076,
      b = a + 0.049 + rand() * 0.04
    const apex = 2.657 + rand() * 0.047
    const drop = 0.075 + rand() * 0.242
    const foot = (a - 31) * 1.42 + 31
    const point = (deg, h) => [3373 * s(deg * rad), 1.7 + 3373 * Math.tan(h * rad), -3373 * c(deg * rad)]
    cap.push(...point(a, apex), ...point(b, apex + 0.016), ...point(foot, apex - drop))
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(cap, 3))
  shape('c4cccf', geom, 0, 0, 0)
}
