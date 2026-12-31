import { nursery } from '../../../../../garden.mjs'
// Shirakawa Park. Coordinates follow the park's paving grid, five degrees off true north.
// The observer stands on the east apron of the raised fountain terrace at (-8, -15).
export default function shirakawa({ T, box, ring, shape, startSection, tree, beacon }) {
  const turn = Math.PI / 36
  const { sin, cos, PI } = Math
  const c = cos(turn),
    s = sin(turn)
  const east = (x, z) => (x + 8) * c + (z + 15) * s
  const south = (x, z) => (z + 15) * c - (x + 8) * s
  const end = startSection(east(0, 0), south(0, 0), turn)
  const road = -0.8,
    field = -0.56,
    terrace = 0
  const dark = '41484b',
    steel = 'd2d8da',
    trim = '818e91',
    granite = '928e84',
    timber = '846042'
  const V = (...xyz) => new T.Vector3(...xyz)
  let seed = 23106
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let cropSeed = 23106
  const jitter = () => (cropSeed = (cropSeed * 16807) % 2147483647) / 2147483647
  const sprig = nursery(T, shape, jitter)
  function hedge(x, y, z, w, h, d) {
    const alongZ = d > w
    const length = alongZ ? d : w,
      across = alongZ ? w : d
    const cols = Math.ceil(length / 0.24)
    for (let j = 0; j < cols; j++) {
      const u = ((j + 0.1 + 0.8 * jitter()) / cols - 0.5) * length
      for (const side of [-1, 1]) {
        const v = side * (across * 0.5 - 0.1 - jitter() * 0.19)
        const dx = alongZ ? v : u,
          dz = alongZ ? u : v
        sprig(
          jitter() < 0.67 ? 0 : 1,
          x + dx,
          y,
          z + dz,
          0.53 + jitter() * 0.27,
          h * (0.81 + jitter() * 0.35),
          Math.atan2(-8 - x - dx, -15 - z - dz) + jitter() - 0.5,
        )
      }
    }
  }
  function plant(x, z, h, y = road, oak = false) {
    tree(east(x, z), south(x, z), h, Math.hypot(x + 8, z + 15) < 45, false, oak, y)
  }
  // Endpoints of beams, handrails and other oriented details are in local metres.
  function beam(key, a, b, w, d = w) {
    const delta = b.clone().sub(a)
    const center = a.clone().lerp(b, 0.5)
    const geo = new T.BoxGeometry(w, delta.length(), d)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), delta.normalize()))
    shape(key, geo, center.x, center.y, center.z)
  }
  function slab(key, x, z, w, d, top, thickness = 0.09, angle = 0) {
    box(key, x, top - thickness / 2, z, w, thickness, d, angle)
  }
  function bench(x, z, angle, y = terrace) {
    function piece(key, a, h, b, w, height, d) {
      box(
        key,
        x + a * cos(angle) + b * sin(angle),
        y + h,
        z + b * cos(angle) - a * sin(angle),
        w,
        height,
        d,
        angle,
      )
    }
    for (const a of [-1.05, 1.05]) {
      piece(dark, a, 0.22, 0, 0.09, 0.44, 0.55)
      piece(dark, a, 0.6, -0.25, 0.075, 0.6, 0.06)
      piece(dark, a, 0.04, 0, 0.16, 0.08, 0.59)
    }
    for (let j = 0; j < 5; j++) piece(timber, 0, 0.445, -0.18 + j * 0.11, 2.55, 0.055, 0.096)
    for (let j = 0; j < 3; j++) piece(timber, 0, 0.61 + j * 0.11, -0.22, 2.55, 0.09, 0.06)
  }
  function light(x, z, y = road, h = 5.2) {
    ring(granite, x, y, z, 0.21, 0.29, 0.2, 10)
    ring(dark, x, y + 0.25, z, 0.087, h - 0.25, 0.069, 10)
    box(dark, x, y + h - 0.22, z, 1.09, 0.08, 0.14)
    for (const dir of [-1, 1]) {
      box(dark, x + dir * 0.4, y + h, z, 0.47, 0.38, 0.42)
      box('lamp', x + dir * 0.4, y + h, z + 0.214, 0.39, 0.26, 0.02)
      box('lamp', x + dir * 0.4, y + h, z - 0.214, 0.39, 0.26, 0.02)
      box('lamp', x + dir * 0.4, y + h - 0.19, z, 0.36, 0.025, 0.35)
    }
  }

  // GSI elevation tiles put the water plaza about 0.8 m above the museum forecourt.
  slab('grass', 0, 36, 920, 820, road - 0.05, 0.28)
  slab('paving', -32, -73, 154, 87, road)
  slab('paving', 10, -132, 29, 64, road - 0.02)
  slab('paving', -50, -34, 114, 12, road + 0.01)
  slab('paving', -41.5, -11, 103, 40, terrace, 0.91)
  // Bands of darker setts and shallow runs of steps on three sides.
  for (const z of [-28, -6, 1.5, 8]) slab(granite, -41.5, z, 103, 0.33, 0.008, 0.025)
  for (const x of [-82, -6]) slab(granite, x, -10, 0.38, 37, 0.009, 0.025)
  for (let i = 0; i < 5; i++) {
    slab('abaea9', -41.5, -31.22 - 0.42 * i, 103, 0.44, -0.14 * i, 0.33)
    slab(granite, -41.5, -31.406 - 0.42 * i, 103, 0.04, -0.14 * i + 0.008, 0.12)
    slab('abaea9', 10.18 + 0.38 * i, -11, 0.39, 40, -0.14 * i, 0.32)
  }
  for (let i = 0; i < 4; i++) {
    slab('a49e92', -41.5, 9.22 + 0.43 * i, 103, 0.45, -0.13 * i, 0.32)
    slab(granite, -41.5, 9.41 + 0.43 * i, 103, 0.042, -0.13 * i + 0.008, 0.1)
  }
  for (let i = 0; i < 3; i++) {
    const w = 44 - 11 * i,
      z = -6 + i * 5.2
    slab(granite, -40, z, w, 0.35, 0.01, 0.04)
    for (const sign of [-1, 1]) slab(granite, -40 + (sign * w) / 2, (9 + z) / 2, 0.35, 9 - z, 0.01, 0.04)
  }
  for (const [x, z, rotation] of [
    [-3, -26, 0],
    [1, -26, 0],
    [5.5, -24.5, -0.52],
    [7.5, -21, -1.2],
    [-86, -24, 0.55],
    [-82, -26, 0],
    [-78, -26, 0],
  ])
    bench(x, z, rotation)
  for (const [x, z, y] of [
    [-8, -36, road],
    [-69, -33, road],
    [-87, -8, 0],
    [6, -5, 0],
    [-87, 13, field],
    [4, 14, field],
    [-72, 96, field],
    [1, 93, field],
    [24, -30, road],
    [33, -7, -0.4],
  ])
    light(x, z, y)

  // Equatorial sundial. The gnomon points to the north celestial pole.
  function sundial() {
    const x = -0.2,
      z = -15.7
    const latitude = (35.164328 * PI) / 180
    const axis = V(s * cos(latitude), sin(latitude), -c * cos(latitude))
    const across = V(c, 0, s)
    const down = V(s * sin(latitude), -cos(latitude), -c * sin(latitude))
    const center = V(x, 2.56, z)
    ring(dark, x, 0, z, 3.38, 0.11, 3.38, 12)
    ring('grass', x, 0.11, z, 3.23, 0.03, 3.23, 12)
    ring('36404c', x, 0.14, z, 1.02, 0.61, 0.84, 12)
    ring('silver', x, 0.75, z, 0.52, 0.16, 0.5, 32)
    // Two intersecting rectangular-section hoops. Their inner surfaces carry the time scale.
    function band(u, v, halfAngle, width) {
      const normal = u.clone().cross(v)
      const data = []
      const corners = (t) => {
        const radial = u.clone().multiplyScalar(cos(t)).addScaledVector(v, sin(t))
        return [
          [1.53, -1],
          [1.69, -1],
          [1.69, 1],
          [1.53, 1],
        ].map(([r, side]) =>
          center
            .clone()
            .addScaledVector(radial, r)
            .addScaledVector(normal, (side * width) / 2),
        )
      }
      const quad = (p, q, r, t) => data.push(...p, ...q, ...r, ...p, ...r, ...t)
      let prev = corners(-halfAngle)
      quad(prev[3], prev[2], prev[1], prev[0])
      for (let j = 1; j <= 96; j++) {
        const next = corners(halfAngle * (j / 48 - 1))
        for (let i = 0; i < 4; i++) quad(prev[i], next[i], next[(i + 1) % 4], prev[(i + 1) % 4])
        prev = next
      }
      quad(...prev)
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(data, 3))
      shape('brushedAluminium', geo, 0, 0, 0)
    }
    band(down, across, 1.73, 0.42)
    band(down, axis, PI / 2, 0.23)
    const endpoint = center.clone().addScaledVector(axis, 2.24)
    beam('silver', center.clone().addScaledVector(axis, -2.04), endpoint, 0.048)
    beam(
      'silver',
      endpoint.clone().addScaledVector(axis, -0.34).addScaledVector(across, -0.17),
      endpoint,
      0.05,
    )
    beam(
      'silver',
      endpoint.clone().addScaledVector(axis, -0.34).addScaledVector(across, 0.17),
      endpoint,
      0.05,
    )
    for (let j = -38; j <= 38; j++) {
      const hour = (j * PI) / 72
      const middle = center
        .clone()
        .addScaledVector(down, 1.527 * cos(hour))
        .addScaledVector(across, 1.527 * sin(hour))
      beam(
        dark,
        middle.clone().addScaledVector(axis, -0.2),
        middle.clone().addScaledVector(axis, j % 6 ? -0.09 : 0.11),
        j % 6 ? 0.009 : 0.018,
      )
    }
    for (let i = 0; i < 380; i++) {
      const a = jitter() * 2 * PI,
        r = 1.1 + 2 * jitter()
      if (Math.abs(r * cos(a) - 1.77) < 0.4 && Math.abs(r * sin(a)) < 0.4) continue
      sprig(7, x + r * sin(a), 0.13, z + r * cos(a), 0.25 + jitter() * 0.22, 0.028 + jitter() * 0.066)
    }
    // Low chain around the twelve-sided grass bed and the tilted stone information stand.
    const chainPoint = (i) => V(x + 3.04 * sin((PI * i) / 6), 0.46, z + 3.04 * cos((PI * i) / 6))
    for (let i = 0; i < 12; i++) {
      const p = chainPoint(i),
        q = chainPoint(i + 1)
      ring(timber, p.x, 0.12, p.z, 0.061, 0.38, 0.06, 8)
      let prev = p
      for (let j = 1; j <= 6; j++) {
        const next = p.clone().lerp(q, j / 6)
        next.y -= 0.105 * sin((PI * j) / 6)
        beam(dark, prev, next, 0.018)
        prev = next
      }
      ring('5f4b39', p.x, 0.49, p.z, 0.076, 0.027, 0.075, 9)
    }
    box(granite, x, 0.34, z + 1.77, 0.76, 0.41, 0.65)
    shape(granite, new T.BoxGeometry(0.77, 0.14, 0.76).rotateX(0.65), x, 0.56, z + 1.77)
    shape(dark, new T.BoxGeometry(0.58, 0.023, 0.56).rotateX(0.65), x, 0.624, z + 1.82)
  }
  sundial()

  // "Niji no mai, Shirakawa". The shallow basin bows out towards the open field.
  function fountain() {
    const front = (x) => -7.9 - 0.0048 * (x + 40) * (x + 40)
    const vertices = []
    for (let i = 0; i < 34; i++) {
      const x = -57 + i,
        a = front(x),
        b = front(x + 1)
      vertices.push(
        x,
        0.34,
        a,
        x + 1,
        0.34,
        b,
        x,
        0.34,
        -21.6,
        x + 1,
        0.34,
        b,
        x + 1,
        0.34,
        -21.6,
        x,
        0.34,
        -21.6,
      )
      beam(granite, V(x, 0.19, a), V(x + 1, 0.19, b), 0.39, 0.28)
      beam('c1bdb4', V(x, 0.39, a), V(x + 1, 0.39, b), 0.08, 0.36)
    }
    const water = new T.BufferGeometry()
    water.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape('water', water, 0, 0, 0)
    for (const x of [-57, -23]) {
      box(granite, x, 0.195, -15.42, 0.3, 0.39, 12.53)
      box('c1bdb4', x, 0.384, -15.42, 0.38, 0.085, 12.55)
      for (let j = 0; j < 12; j++) box(dark, x, 0.19, -21 + j, 0.307, 0.38, 0.018)
    }
    box(granite, -40, 0.21, -21.62, 34, 0.43, 0.33)
    box('38542c', -40, 0.48, -23.25, 33.7, 0.82, 2.48)
    // Nozzles and opposing arrays of fine parabolic jets.
    for (let j = 0; j < 9; j++) {
      const x = -54 + 3.5 * j
      ring('a49e92', x, 0.33, -15.6, 0.22, 0.17, 0.21, 10)
      ring('lamp', x, 0.49, -15.6, 0.13, 0.02, 0.13, 10)
    }
    for (let i = 0; i < 65; i++) {
      const x = -55.7 + i * 0.49
      const height = 1.35 + 2.15 * Math.sin((i * PI) / 32) ** 2
      for (const j of [0, 1]) {
        const z = j ? -20.77 : front(x) - 0.82
        const jet = new T.QuadraticBezierCurve3(
          V(x, 0.44, z),
          V(x, 0.43 + height * 2, z + (j ? 1 : -1) * 0.92),
          V(x - (x + 40) * 0.095, 0.33, -15.4),
        )
        ring('a49e92', x, 0.33, z, 0.042, 0.16, 0.033, 6)
        shape(
          i % 3 ? 'c4d5dd' : 'e2edf1',
          new T.TubeGeometry(jet, 15, 0.021 + random() * 0.012, 3, false),
          0,
          0,
          0,
        )
      }
    }
    // Central plume breaks up above the smaller paired fans.
    for (let i = 0; i < 33; i++) {
      const theta = i * 2.4,
        spread = 0.2 + (0.9 * i) / 33
      const peak = 7.5 + sin(i * 3.7) * 0.82 - i * 0.094
      const jet = new T.QuadraticBezierCurve3(
        V(-40, 0.41, -15.6),
        V(-40, peak * 2, -15.6),
        V(-40 + cos(theta) * spread, 0.38, -15.6 + sin(theta) * spread),
      )
      shape(i % 3 ? 'c4d5dd' : 'e2edf1', new T.TubeGeometry(jet, 17, 0.027, 3, false), 0, 0, 0)
    }
    // Folded silver monument extending behind the fountain.
    const corners = [
      [-67, 0],
      [-68.4, 8.9],
      [-63, 1.1],
      [-56, 6.3],
      [-46, 3.82],
      [-24, 10.9],
      [-18.25, 0.22],
    ]
    for (let i = 0; i < corners.length - 1; i++) {
      const [x1, y1] = corners[i],
        [x2, y2] = corners[i + 1]
      const length = Math.hypot(x2 - x1, y2 - y1)
      const angle = Math.atan2(y2 - y1, x2 - x1)
      shape(
        'silver',
        new T.BoxGeometry(length + 0.25, 1.06, 0.96).rotateZ(angle),
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        -27.4,
      )
      for (let j = 1; j < length / 1.8; j++) {
        const t = (j * 1.8) / length
        shape(
          trim,
          new T.BoxGeometry(0.024, 1.068, 0.968).rotateZ(angle),
          x1 + (x2 - x1) * t,
          y1 + (y2 - y1) * t,
          -27.4,
        )
      }
    }
    for (const x of [-67, -46, -18.25]) {
      const h = x === -46 ? 3.65 : 0.56
      box(granite, x, h / 2, -27.4, 2.6, h, 2.42)
      slab('c1bdb4', x, -27.4, 2.85, 2.64, h + 0.05)
    }
    slab('grass', -40, -25, 38, 5.6, 0.14)
    hedge(-40, 0.44, -23.25, 33.7, 0.78, 2.48)
  }
  fountain()

  // The rocket exhibit uses separate orange tank sections, an exposed shell and a white fairing.
  function rocket() {
    const blue = '246489',
      orange = 'd98c3b',
      white = 'eeeae2',
      insulation = 'd0b66a'
    function body(key, x, length, r, tip = r, z = -59) {
      const geo = new T.CylinderGeometry(tip, r, length, 36).rotateZ(-PI / 2)
      shape(key, geo, x, 2.8, z)
    }
    body(orange, -36.5, 6.1, 2.6)
    body(insulation, -34.1, 1.58, 2.615)
    body(orange, -25.74, 10.22, 2.6)
    body(insulation, -28.45, 1.4, 2.63)
    body(insulation, -20, 1.8, 2.62, 2)
    body(white, -17.15, 4, 2)
    body(orange, -14.8, 1.45, 2.02)
    body(white, -9.34, 9.51, 2.6)
    body(white, -2.65, 3.95, 2.59, 0.97)
    body(white, -0.44, 0.51, 0.98, 0.51)
    body(white, -0.112, 0.18, 0.51, 0.17)
    for (const x of [-13.96, -10.1, -6.89, -4.65, -2.38]) body('abaea9', x, 0.046, x === -2.38 ? 1.7 : 2.63)
    body(trim, -42.9, 11.2, 2.6, 2.6, -68.7)
    for (let j = 0; j <= 12; j++) body(steel, -48.55 + j * 0.94, 0.078, 2.68, 2.68, -68.7)
    for (let j = 0; j < 16; j++) {
      const a = (PI * j) / 8
      box(steel, -42.94, 2.8 + cos(a) * 2.6, -68.7 + sin(a) * 2.6, 11.28, 0.107, 0.107)
    }
    for (const x of [-35.7, -28.4, -21, -13.4, -10, -6.8]) {
      const radius = x === -21 ? 2.45 : 2.64
      const cradle = new T.TorusGeometry(radius, 0.125, 5, 24, PI).rotateZ(PI).rotateY(PI / 2)
      shape(blue, cradle, x, 2.8, -59)
      box(blue, x, 0.09, -59, 0.27, 0.32, 5.3)
      box(granite, x, -0.43, -59, 1.1, 0.73, 5.15)
      for (const sign of [-1, 1])
        beam(blue, V(x, 0.08, -59 + sign * 2.02), V(x, 1.98, -59 + sign * 2.49), 0.2)
    }
    for (const z of [-56.91, -61.09]) box(blue, -19, 0.22, z, 35.4, 0.16, 0.15)
    for (let j = 0; j < 23; j++) ring(trim, -46 + 2.05 * j, road, -55, 0.036, 0.91, 0.036, 6)
    for (const h of [-0.41, -0.08, 0.12]) box(steel, -23.45, h, -55, 45.12, 0.047, 0.047)
    for (const x of [-36, -2]) light(x, -54.5, road, 4.15)
    // Lobed fairing seams, access ports and the bolted thermal collars.
    for (let i = 0; i < 12; i++) {
      const a = (PI * i) / 6
      const at = (x, r) => V(x, 2.8 + r * sin(a), -59 + r * cos(a))
      beam('abaea9', at(-13.96, 2.602), at(-4.63, 2.602), 0.015)
      beam('abaea9', at(-4.63, 2.599), at(-0.68, 0.979), 0.015)
      for (const x of [-10.1, -6.89]) {
        const p = at(x, 2.6)
        shape(white, new T.IcosahedronGeometry(0.103, 0), p.x, p.y, p.z)
      }
    }
    for (const x of [-28.44, -34.12])
      for (let i = -10; i < 11; i++) body('b69e62', x + i * 0.058, 0.025, 2.638)
    for (const x of [-12.8, -7.75]) {
      shape('d2d8da', new T.SphereGeometry(0.36, 10, 7), x, 2.86, -56.42, 1.4, 0.8, 0.64)
      box('abaea9', x, 3.03, -56.39, 0.16, 0.025, 0.07)
    }
    for (let i = 0; i < 3; i++) box(blue, -16.43 + i * 0.32, 1.65, -57.35, 0.18, 0.22, 0.15)
    box(granite, -36.7, -0.42, -59, 2.6, 0.72, 4.3)
    box(blue, -36.7, 0.12, -59, 2.54, 0.23, 4.3)
    for (let i = 0; i < 36; i++) {
      const a = (i * PI) / 18
      box('b69e62', -33.37, 2.8 + 2.17 * cos(a), -59 + 2.17 * sin(a), 0.18, 0.14, 0.14)
    }
  }
  rocket()

  // Covered train court, barrel vault, two dark-brown coaches and the B6 locomotive.
  function railway() {
    const mid = 33.8
    const crown = (x) => 7.55 - 0.016 * (x - mid) ** 2
    for (let j = 0; j < 30; j++) {
      const x = mid - 14 + (j * 28) / 30
      const a = V(x, crown(x), -65),
        b = V(x + 28 / 30, crown(x + 28 / 30), -65)
      beam(trim, a, b, 0.22, 27)
      box(dark, x, crown(x) - 0.17, -65, 0.095, 0.21, 27)
      for (const z of [-78.35, -65, -51.58]) {
        const offset = V(0, -0.18, z + 65)
        beam(dark, a.clone().add(offset), b.clone().add(offset), 0.28, 0.23)
      }
    }
    for (let j = 0; j < 5; j++) {
      box('lamp', 25 + j * 4.5, crown(25 + j * 4.5) - 0.45, -55, 0.13, 0.09, 1.42)
    }
    for (const x of [22.5, 30, 37.5, 45])
      for (const z of [-77, -65, -53]) ring(dark, x, road, z, 0.17, crown(x) - road - 0.12, 0.16, 12)
    for (const x of [25.5, 33.8, 42]) {
      slab(granite, x, -65, 3.65, 22.5, road + 0.08)
      for (const sign of [-1, 1]) box(dark, x + sign * 0.54, road + 0.15, -65, 0.085, 0.16, 22.3)
      if (x === 33.8) {
        shape('36404c', new T.CylinderGeometry(0.94, 0.94, 7.4, 20).rotateX(PI / 2), x, 1.28, -64)
        ring('36404c', x, 2, -60.9, 0.26, 0.86, 0.37, 12)
        box(dark, x, 1.18, -68.31, 2.72, 3.1, 2.16)
        box('glass', x, 1.96, -67.18, 2.33, 0.9, 0.09)
        box(dark, x, 0.07, -64.7, 2.86, 0.68, 10)
        continue
      }
      box('4b332f', x, 1.21, -65, 2.78, 2.83, 19.8)
      for (const side of [-1, 1]) {
        box(granite, x + side * 1.4, 1.14, -65, 0.035, 0.065, 19.36)
        for (const z of [-73.87, -56.13]) box('5f4b39', x + side * 1.41, 1.24, z, 0.044, 2.38, 0.92)
      }
      shape(dark, new T.CylinderGeometry(1.41, 1.41, 19.89, 20).rotateX(PI / 2), x, 2.5, -65, 1, 0.32, 1)
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 15; j++) box('glass', x + sign * 1.4, 1.67, -73.47 + j * 1.2, 0.043, 0.92, 0.91)
        for (const z of [-72.89, -71.2, -58.8, -57.1])
          shape(dark, new T.CylinderGeometry(0.475, 0.475, 1.81, 12).rotateZ(PI / 2), x, -0.16, z)
      }
      box(dark, x, 1.22, -55, 0.97, 2.3, 0.17)
      box('glass', x, 1.69, -54.86, 0.56, 0.67, 0.14)
    }
  }
  railway()

  // Frosted railings flank the granite path into the museum.
  slab('818e91', 10, -65, 19.95, 44, road + 0.025)
  for (const x of [0, 20]) {
    box('8faaa8', x, road + 0.61, -65, 0.097, 1.22, 28)
    for (let j = 0; j <= 16; j++) box(steel, x, road + 0.68, -51 - 1.75 * j, 0.09, 1.36, 0.07)
    box(steel, x, road + 1.25, -65, 0.165, 0.055, 28)
  }
  for (let j = 0; j <= 9; j++) {
    const x = 2 + j * 1.75
    ring('silver', x, road, -76, 0.095, 0.76, 0.075, 10)
    ring(steel, x, road + 0.58, -76, 0.09, 0.08, 0.09, 10)
  }
  for (const x of [-26, 34]) {
    const width = x < 0 ? 51 : 27
    box('c1bdb4', x, road + 0.45, -48.8, width, 0.89, 5)
    for (let j = 1; j < width / 1.5; j++)
      box('a49e92', x - width / 2 + j * 1.5, road + 0.45, -46.294, 0.019, 0.9, 0.025)
    for (let j = 0; j < 3; j++) box('a49e92', x, road + 0.18 + j * 0.25, -46.29, width, 0.016, 0.02)
    box('38542c', x, road + 1.04, -48.8, width - 0.38, 0.4, 4.75)
    hedge(x, road + 1.02, -48.8, width - 0.38, 0.66, 4.75)
  }
  plant(-26, -42, 10.5, road)
  // Flowers and ivy spill over the retaining walls behind the seats.
  for (const [x, z, len] of [
    [-1, -28, 13],
    [-80, -28, 14],
    [8.8, -17, 8],
  ]) {
    const alongZ = x > 0
    box('c1bdb4', x, 0.45, z, alongZ ? 1.85 : len, 0.9, alongZ ? len : 1.85)
    box('38542c', x, 0.95, z, alongZ ? 1.68 : len - 0.1, 0.32, alongZ ? len - 0.1 : 1.68)
    hedge(x, 0.84, z, alongZ ? 1.7 : len - 0.14, 0.48, alongZ ? len - 0.14 : 1.7)
    for (let i = 0; i < len * 8; i++) {
      const t = (jitter() - 0.5) * (len - 0.4)
      const v = jitter() * 1.36 - 0.68
      const dx = alongZ ? v : t,
        dz = alongZ ? t : v
      sprig(
        i % 5 === 0 ? 3 : 4,
        x + dx,
        1.04,
        z + dz,
        0.28 + 0.3 * jitter(),
        0.28 + jitter() * 0.18,
        Math.atan2(-8 - x - dx, -15 - z - dz) + jitter() - 0.5,
      )
    }
    for (let i = 1; i < len / 0.24; i++) {
      const t = i * 0.24 - len / 2
      box(granite, alongZ ? x - 0.928 : x + t, 0.45, alongZ ? z + t : z + 0.928, 0.011, 0.89, 0.011)
    }
    for (let i = 1; i <= 3; i++) box(granite, x, 0.22 * i, z, alongZ ? 1.86 : len, 0.012, alongZ ? len : 1.86)
  }
  for (const x of [28, 52]) light(x, -42, road)

  // Date palms beside the southeast steps, distinct from the perimeter broadleaves.
  function palm(x, z, h) {
    ring('5f4b39', x, 0.07, z, 0.43, h, 0.275, 13)
    for (let j = 1; j < h / 0.156; j++) {
      const radius = 0.43 - ((j * 0.156) / h) * 0.145 + random() * 0.055
      ring(j % 3 ? timber : '5f4b39', x, j * 0.156, z, radius, 0.106, radius - 0.049, 10)
    }
    const crowns = [[], [], []]
    for (let i = 0; i < 34; i++) {
      const angle = i * 2.4
      const length = 1.72 + 1.3 * sin((i * PI) / 34)
      const along = V(cos(angle), 0, sin(angle)),
        side = V(-sin(angle), 0, cos(angle))
      const point = (t) =>
        V(x, h - 0.6 + i * 0.027 + 3.56 * t - (5.23 - i * 0.095) * t * t, z).addScaledVector(
          along,
          length * t,
        )
      const leaves = crowns[i < 9 ? 0 : i < 24 ? 1 : 2]
      for (let j = 0; j < 22; j++) {
        const t = j / 22,
          p = point(t),
          q = point(t + 1 / 22)
        const width = 0.05 * (1 - t) + 0.016
        const mid = p.clone().addScaledVector(side, width)
        leaves.push(...p, ...q, ...mid, ...mid, ...q, ...p)
        for (const sign of [-1, 1]) {
          const tip = point(t + 0.1).addScaledVector(side, sign * (0.23 + random() * 0.24) * (1 - 0.57 * t))
          tip.y -= 0.4 + random() * 0.15
          leaves.push(...p, ...q, ...tip, ...tip, ...q, ...p)
        }
      }
    }
    for (let j = 0; j < 3; j++) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(crowns[j], 3))
      shape(['38542c', '527036', '798e37'][j], g, 0, 0, 0)
    }
  }
  slab(granite, 1.5, 1, 12, 10, 0.11, 0.15)
  slab('grass', 1.5, 1, 11.67, 9.67, 0.14)
  palm(-1.4, -1.4, 4.6)
  palm(4, -1.1, 5.7)
  palm(1.6, 3.4, 5.15)
  for (const sign of [-1, 1]) {
    box(dark, 1.5, 0.365, 1 + sign * 4.6, 11.4, 0.025, 0.025)
    box(dark, 1.5 + sign * 5.7, 0.365, 1, 0.025, 0.025, 9.2)
    for (let j = 0; j <= 6; j++) ring(timber, -4.2 + 1.9 * j, 0.13, 1 + sign * 4.6, 0.048, 0.34, 0.048, 7)
    for (let j = 1; j <= 4; j++) ring(timber, 1.5 + 5.7 * sign, 0.13, -3.6 + 1.84 * j, 0.048, 0.34, 0.048, 7)
  }

  // Nagoya City Art Museum. The west colonnade runs diagonally into the south wing.
  function artMuseum() {
    slab('paving', 64, 23, 72, 97, -0.29, 0.66)
    slab('paving', 25, -9, 34, 8, -0.78)
    box('c1bdb4', 81, 6.85, 42, 36, 14.3, 53)
    box('atriumWindow', 68, 6.23, 14, 21, 13, 7)
    box('c1bdb4', 86, 6.84, 7.72, 18, 14.3, 17)
    for (let x = 60; x < 79; x += 1.6) box(steel, x, 6.35, 10.43, 0.13, 13.3, 0.29)
    for (let i = 0; i < 5; i++) box('glass', 79.6 + 2.95 * i, 10, -0.96, 1.42, 1.65, 0.48)
    for (const sign of [-1, 1])
      shape('seaWindow', new T.BoxGeometry(6, 0.24, 42).rotateZ(sign * 0.58), 84 - sign * 2.4, 15.55, 41)
    const point = (dx, h, dz) => V(42 + dx * 0.914 + dz * 0.406, h, -5 + dz * 0.914 - dx * 0.406)
    for (let i = 0; i < 9; i++) {
      const z = i * 3.62
      for (const sign of [-1, 1]) {
        const x = sign * 3.35
        beam(granite, point(x, -0.29, z), point(x, 14.23, z), 0.69)
        for (const h of [6.24, 13.91]) if (i < 8) beam(granite, point(x, h, z), point(x, h, z + 3.62), 0.64)
      }
      beam('abaea9', point(-3.35, 13.91, z), point(3.35, 13.91, z), 0.67)
    }
    for (const x of [34.2, 41.8]) for (const z of [-13, -5.4]) box(dark, x, 1.75, z, 0.195, 4.1, 0.195)
    for (const z of [-13, -5.4]) {
      beam('38542c', V(34.2, 3.71, z), V(41.8, 3.71, z), 0.21)
      beam(trim, V(34.2, 3.71, z), V(38, 5.6, z), 0.21)
      beam(trim, V(41.8, 3.71, z), V(38, 5.6, z), 0.21)
    }
    for (const x of [34.2, 38, 41.8]) box(trim, x, x === 38 ? 5.6 : 3.71, -9.2, 0.18, 0.18, 7.85)
    // Red blades in the entrance court.
    for (const dx of [-1, 1]) beam('bf4932', V(49, 3.5, -11), V(49 + dx * 1.56, -0.24, -10.6), 0.36, 0.6)
    box('c1bdb4', 59.5, 6.4, 36.1, 11, 13.4, 32.7, 0.418)
    box('seaWindow', 54.6, 7.8, 38.4, 0.44, 7.9, 30, 0.418)
  }
  artMuseum()

  // Sandy recreation ground with a curved perimeter, enclosed by groves.
  slab('grass', -35, 64, 222, 117, field - 0.07, 0.44)
  const court = new T.CircleGeometry(1, 80).rotateX(-PI / 2)
  const points = court.attributes.position
  for (let i = 1; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i)
    points.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.72, 0, Math.sign(z) * Math.abs(z) ** 0.72)
  }
  shape('clay', court, -40, field, 51, 66, 1, 42)
  slab('paving', -41.4, 11.55, 108, 1.78, field + 0.015)
  slab('paving', -40, 99, 115, 8, field + 0.008)
  slab('paving', -121, -5, 53, 8, road + 0.03)
  slab('paving', 26, 4, 5, 91, road + 0.019, 0.436)
  for (let j = 0; j < 3; j++) slab('paving', -40, 110 + j * 2, 8, 2, field + 0.13 * j)
  // The park boundary has mature broadleaf crowns, with breaks at the three footpaths.
  for (let i = 0; i < 28; i++) {
    const x = -155 + i * 10
    if (x < -110 || x > 49) plant(x, -79 + random() * 19, 14 + random() * 5)
    plant(x, 105 + random() * 11, 13 + random() * 7, field, i % 4 === 0)
    if (i % 2 === 0) plant(x + 3, 119 + random() * 12, 14 + random() * 7)
  }
  for (let i = 0; i < 20; i++) {
    const z = -52 + i * 8
    plant(-149 + random() * 16, z, 14 + random() * 7, road, i % 4 === 0)
    plant(-122 + random() * 9, z + 4, 14 + random() * 8, road, i % 3 === 0)
    if (z > 14) plant(35 + random() * 4, z, 13 + random() * 6, field, i % 4 === 0)
    plant(120 + random() * 9, z, 13 + random() * 8)
  }
  for (let i = 0; i < 15; i++) {
    const x = -99 + i * 8.6
    if (x < -61 || x > 17) plant(x, -125, 12 + random() * 6, road)
    if (x < -90 || x > 2) plant(x, 92 + random() * 5, 10 + random() * 6, field)
  }
  for (const [x, z, h] of [
    [-82, -40, 15],
    [-95, -33, 18],
    [-93, -17, 16],
    [-103, 1, 18],
    [-90, 16, 11],
    [-105, 23, 15],
    [51, -41, 19],
    [60, -35, 17],
    [47, -26, 18],
    [38, -29, 14],
    [24, -27, 16],
    [14, -28, 14],
    [16, -20, 16],
    [18, -1, 16],
    [13, 4, 13],
    [20, 9, 14],
    [28, 15, 17],
    [32, 22, 14],
    [23, 85, 14],
  ]) {
    plant(x, z, h, road, true)
  }
  // Avenue visible through the museum, aligning the gap in the north street wall.
  for (let j = 0; j < 8; j++) for (const x of [1, 21]) plant(x, -117 - j * 14, 8 + random() * 3, road)

  // Principal blocks on Fushimi-dori and beyond the tree belt. Rounded dimensions
  // and roof levels from Nagoya Naka-ku PLATEAU 2022, with set-backs at street edges.
  function block(x, z, w, d, h, skin = 'silverWindow', levels = 0) {
    const occupied = h - 3.2
    box(skin, x, occupied / 2 - 1, z, w, occupied + 2, d)
    slab('abaea9', x, z, w + 0.65, d + 0.65, occupied + 0.34, 0.47)
    box(trim, x, occupied + 1.6, z, w * 0.65, 3.2, d * 0.52)
    if (levels)
      for (let j = 1; j < levels; j++) slab('abaea9', x, z, w + 0.54, d + 0.54, (j * occupied) / levels, 0.27)
  }
  const offices = [
    [-250, -138, 52, 31, 60],
    [-236, -95, 32, 21, 32],
    [-236, -37, 29, 14, 40],
    [-232, -8, 22, 13, 29],
    [-280, 28, 25, 12, 37],
    [-280, 77, 24, 13, 44],
    [-240, 71, 40, 26, 33],
    [-121, -171, 45, 45, 53],
    [-157, -274, 24, 42, 55],
    [-122, -275, 40, 43, 63],
    [-70, -154, 20, 24, 39],
    [-58, -185, 31, 25, 41],
    [-31, -159, 19, 31, 46],
    [-14, -158, 12, 27, 37],
    [-7, -195, 24, 15, 21],
    [-7, -217, 22, 21, 36],
    [31, -159, 12, 27, 38],
    [38, -197, 21, 12, 22],
    [38, -218, 22, 24, 39],
    [43, -262, 26, 18, 56],
    [70, -262, 20, 21, 64],
    [53, -424, 49, 43, 77],
    [73, -181, 12, 9, 31],
    [101, -210, 29, 33, 40],
    [150, -261, 32, 18, 58],
    [141, -184, 14, 16, 44],
    [156, -183, 12, 10, 43],
    [140, -148, 15, 11, 41],
    [259, -181, 24, 43, 62],
    [182, -94, 19, 12, 45],
    [176, -39, 18, 19, 45],
    [198, -35, 17, 18, 45],
    [186, -16, 31, 7, 36],
    [179, 13, 36, 14, 42],
    [176, 43, 28, 13, 31],
    [170, 74, 27, 19, 46],
    [162, 153, 15, 15, 37],
  ]
  const skins = ['pearlWindow', 'postWindow', 'silverWindow', 'seaWindow', 'blueWindow']
  offices.forEach(([x, z, w, d, h], i) => block(x, z, w, d, h, skins[i % skins.length]))
  block(51, -164, 25, 38, 54, 'hotelWindow', 15)
  block(90, -152, 42, 21, 50, 'hotelWindow', 14)
  block(-244, -191, 40, 22, 99, 'blueWindow', 28)
  block(-248, -363, 49, 58, 151, 'bronzeWindow', 40)
  block(218, 145, 42, 43, 101, 'pearlWindow', 28)
  // Central fire station with a tall, almost solid service wall and louvred crown.
  block(-249, -65, 47, 30, 75, 'pearlWindow', 13)
  box('abaea9', -225, 34, -73.75, 1.5, 71, 12.55)
  for (let i = 0; i < 12; i++) slab(granite, -224.7, -58.6, 3.6, 17.3, 6.41 + i * 5.17, 1.75)
  for (let i = 0; i < 6; i++) box(trim, -224.22, 34, -78 + i * 2, 0.12, 70, 0.045)
  box(trim, -249, 73, -65, 44, 10, 29)
  for (let j = 0; j < 21; j++) box('abaea9', -226.86, 73, -78 + j * 1.3, 0.32, 9.6, 0.32)
  shape('silver', new T.CylinderGeometry(1.55, 1.55, 0.5, 20).rotateZ(PI / 2), -226.51, 74, -64)
  // Rooftops with sightlines clear of the main museum and foreground crowns.
  for (const dz of [-11, 11]) beacon(east(-227, -65 + dz), 78.3, south(-227, -65 + dz), 'low')
  for (const dx of [-9, 9]) beacon(east(218 + dx, 135), 101.3, south(218 + dx, 135), 'low')
  // Understorey and a second line of mature trees screen the roads at the park boundary.
  for (let j = 0; j < 32; j++) {
    const x = -158 + j * 9 + random() * 3
    plant(x, 132 + random() * 9, 12 + random() * 9, road, j % 4 === 0)
    plant(x, 116 + random() * 11, 5 + random() * 7, field, j % 5 === 0)
  }
  for (let i = 0; i < 24; i++) {
    const z = -113 + i * 10
    plant(-167 + random() * 11, z, 11 + random() * 8, road, i % 5 === 0)
    plant(139 + random() * 6, z, 12 + random() * 7, road, i % 5 === 0)
  }
  for (let i = 0; i < 16; i++) plant(53 + i * 5, -104 + random() * 14, 12 + random() * 6, road, i % 4 === 0)
  for (let i = 0; i < 9; i++) plant(63 + i * 5, -17 + random() * 6, 12 + random() * 5, road)
  for (let i = 0; i < 8; i++) plant(25 + i * 3, 24 + random() * 29, 11 + random() * 5, road)
  // Dense hedges at the southern edge, and the elevated expressway behind them.
  box('38542c', -23, 1, 130, 230, 3.55, 7)
  box('38542c', -153, 0.6, 0, 6, 3.5, 218)
  box('38542c', 118, 0.6, -54, 6, 3.5, 94)
  for (let j = 0; j < 60; j++) {
    const x = -135 + j * 3.8
    shape(j % 3 ? '527036' : '38542c', new T.IcosahedronGeometry(2, 0), x, 2 + random(), 127, 1.7, 0.75, 1)
  }
  slab(granite, -30, 190, 426, 21, 10.6, 2.5, 0.04)
  for (let j = 0; j < 13; j++) box(trim, -196 + j * 30, 3.73, 190, 1.7, 9.5, 5.7)
  // Small blocks only visible through openings in the distant canopy.
  for (let i = 0; i < 31; i++) {
    const x = -328 + i * 21
    block(x, 238 + random() * 13, 12 + random() * 7, 19, 10 + random() * 19, skins[i % 5])
  }
  end()
}
