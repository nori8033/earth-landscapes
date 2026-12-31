// East and south distances from the local mapping datum on Bennelong Point.
export default function sydney({ T, box, ring, shape, tree, startSection, beacon }) {
  const ox = 76.827,
    oz = -58.563
  const pi = Math.PI,
    gray = '46525a',
    stone = 'b89b89',
    steel = '343d43',
    beige = 'd9c9b4',
    deck = 'ad8f79',
    white = 'e9e4d9'
  const cube = new T.BoxGeometry(),
    V = (x, y, z) => new T.Vector3(x, y, z)
  let seed = 21654
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function bar(k, a, b, d, w = d) {
    const l = b.clone().sub(a)
    const g = cube
      .clone()
      .scale(w, d, l.length())
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), l.normalize()))
    shape(k, g, ...a.clone().lerp(b, 0.5).toArray())
  }
  function land(k, pts, y, base = -7) {
    const outline = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)))
    shape(
      k,
      new T.ExtrudeGeometry(outline, { depth: y - base, bevelEnabled: false }).rotateX(-pi / 2),
      0,
      base,
      0,
    )
  }
  box('water', 0, -3.9, 0, 15000, 0.6, 15000)
  // Distant headlands beyond Farm Cove and the North Shore.
  const rise = new T.IcosahedronGeometry(1, 1)
  for (let j = 0; j < 44; j++) {
    const a = (2 * pi * j) / 44
    shape(
      'hills',
      rise,
      2900 * Math.sin(a),
      -38,
      2900 * Math.cos(a),
      450 + rand() * 240,
      59 + rand() * 62,
      650,
    )
  }
  const done = startSection(56.827, -130.563, (-13 * pi) / 180)
  land(
    'paving',
    [
      [-68, -71],
      [-60, -90],
      [-34, -106],
      [0, -113],
      [38, -106],
      [61, -87],
      [66, -47],
      [66, 110],
      [25, 129],
      [-13, 134],
      [-52, 173],
      [-68, 166],
    ],
    0,
  )
  for (let i = -11; i <= 10; i++) box(stone, i * 6, 0.016, 98, 0.165, 0.032, 56)
  for (let i = 0; i < 10; i++) box(stone, -1, 0.015, 72 + i * 6, 132, 0.03, 0.24)
  for (let i = 0; i < 6; i++) box(stone, -40 - i * 3, 0.015, 132 + i * 6, 53 - i * 6, 0.03, 0.24)
  for (let i = -11; i < -3; i++) box(stone, i * 6, 0.015, 132, 0.24, 0.03, 15)
  // Fan paving in the forecourt. Vary stone tones in staggered concentric rows.
  const texture = ['bfa893', 'cdb49f', 'd5bca1', 'cdb49f', 'c5af9b', beige]
  const stones = new Map()
  for (let j = -4; j < 5; j++)
    for (let i = -5; i <= 4; i++) {
      const cx = -26 + i * 2.6,
        cz = 140 + j * 1.3
      if ((cx + 26) ** 2 + (cz - 140) ** 2 > 50 || cx + cz > 118) continue
      for (let k = 0; k < 9; k++) {
        const a = 1.3 * Math.SQRT2 + k * 0.14444
        const count = 18
        for (let t = 0; t < count; t++) {
          const start = (t + 0.035) / count - 0.5,
            end = (t + 0.965) / count - 0.5
          const p = (v, r) => [
            cx + Math.sin((v * pi) / 2) * 1.83848,
            0.012,
            cz + (Math.cos((v * pi) / 2) - 1) * 1.83848 + r - 1.84,
          ]
          const A = p(start, a + 0.006),
            B = p(start, a + 0.138),
            C = p(end, a + 0.138),
            D = p(end, a + 0.006)
          const key = texture[Math.floor(rand() * texture.length)]
          if (!stones.has(key)) stones.set(key, [])
          stones.get(key).push(...A, ...B, ...C, ...C, ...D, ...A)
        }
      }
    }
  for (const [key, array] of stones) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(array, 3))
    shape(key, geo, 0, 0, 0)
  }
  // Low stone parapet follows the western waterfront.
  for (const x of [-66, 65]) {
    box(stone, x, 0.4, 5, 1, 0.8, 206)
    box(beige, x, 0.82, 5, 1.07, 0.096, 206)
  }
  box(stone, -57, 0.38, 108, 18, 0.76, 1)
  box(beige, -57, 0.8, 108, 18.1, 0.1, 1.09)
  for (let x = -62; x < 56; x += 12) {
    if (Math.abs(x + 26) < 16) continue
    for (const z of [125, 127]) {
      ring(steel, x, 0, z, 0.13, 0.91, 0.13, 10)
      ring('lamp', x, 0.87, z, 0.14, 0.064, 0.14, 10)
      ring(gray, x, 0.94, z, 0.134, 0.058, 0.134, 10)
    }
  }
  done()
  const city = startSection(ox, oz, 0)
  land(
    'grass',
    [
      [-220, 120],
      [-121, 70],
      [-56, 53],
      [27, 55],
      [129, 139],
      [175, 235],
      [151, 440],
      [236, 584],
      [482, 611],
      [524, 136],
      [640, 96],
      [696, 330],
      [857, 600],
      [980, 2200],
      [-1960, 2200],
      [-1300, 445],
      [-523, 406],
      [-263, 380],
    ],
    -0.12,
  )
  land(
    'paving',
    [
      [-120, -3],
      [-105, -60],
      [-80, -53],
      [-80, 50],
      [-145, 245],
      [-218, 305],
      [-221, 393],
      [-272, 391],
      [-230, 133],
      [-173, 85],
    ],
    -3.42,
  )
  // Tarpeian Precinct, sandstone cliff above the vehicle bays.
  land(
    'a68769',
    [
      [-152, 194],
      [-107, 103],
      [-64, 67],
      [-25, 61],
      [19, 64],
      [105, 130],
      [120, 208],
      [29, 287],
      [-126, 318],
    ],
    10.7,
  )
  // Weathered sandstone shelves, railings and tumbled ground cover.
  land(
    'paving',
    [
      [-208, 118],
      [-78, 29],
      [34, 30],
      [101, 97],
      [70, 178],
      [-90, 99],
      [-160, 199],
    ],
    -0.038,
  )
  const wall = [
    [-152, 194],
    [-107, 103],
    [-64, 67],
    [-25, 61],
    [19, 64],
    [105, 130],
  ]

  const scrub = new T.IcosahedronGeometry(1, 0)
  for (let j = 1; j < wall.length; j++) {
    const [x, z] = wall[j - 1],
      dx = wall[j][0] - x,
      dz = wall[j][1] - z,
      l = Math.hypot(dx, dz)
    const point = (t, y, r) => V(x + dx * t + (r * dz) / l, y, z + dz * t - (r * dx) / l)
    bar(gray, point(0, 12, 0.1), point(1, 12, 0.1), 0.088)
    bar(gray, point(0, 11.17, 0.1), point(1, 11.17, 0.1), 0.063)
    bar(stone, point(0, 0.34, 1.5), point(1, 0.34, 1.5), 0.91, 1.36)
    bar(beige, point(0, 0.84, 1.5), point(1, 0.84, 1.5), 0.1, 1.41)
    // Tool marks cut across stratified rock. Small offsets break up the cliff face.
    const colors = ['a68769', '9e7753', 'ac8866', '9e7753', '86604a', '997452', '907755']
    const n = Math.ceil(l / 1.25),
      m = 22
    const sections = []
    for (let v = 0; v <= m; v++) {
      const band = []
      for (let u = 0; u <= n; u++) {
        const t = u / n
        const h = -0.1 + (10.88 * v) / m
        const crack = Math.sin(t * l * 0.72 + h * 0.064) * 0.13 + Math.sin(t * l * 1.33) * 0.087
        const seam = Math.sin(h * 6.4 + t) * 0.075
        band.push(
          point(
            t,
            h + (v === 0 || v === m ? 0 : rand() * 0.11 + Math.sin(t * 4 + h * 0.25) * 0.17),
            0.43 + crack + seam + rand() * 0.12,
          ),
        )
      }
      sections.push(band)
    }
    for (let v = 0; v < m; v++)
      for (let u = 0; u < n; u++) {
        const a = sections[v][u],
          b = sections[v][u + 1],
          c = sections[v + 1][u + 1],
          d = sections[v + 1][u]
        const key =
          colors[
            Math.floor(2.7 + 0.9 * Math.sin(u * 0.44 + v * 0.12) + 0.61 * Math.cos(u * 0.71) + rand() * 1.6)
          ]
        const g = new T.BufferGeometry()
        g.setAttribute(
          'position',
          new T.Float32BufferAttribute(
            [a, d, b, c, b, d].flatMap((p) => p.toArray()),
            3,
          ),
        )
        shape(key, g, 0, 0, 0)
        if (v === 2 || v === 6 || v === 13 || v === 19) bar('86604a', a, b, 0.033, 0.025)
      }
    for (let i = 0; i < l; i += 1.1) {
      const t = i / l
      bar(gray, point(t, 10.7, 0.1), point(t, 12, 0.1), 0.057)
      const p = point(t, 10.61, 0.78)
      shape(
        i % 3 < 1 ? '38542c' : '527036',
        scrub,
        p.x,
        p.y,
        p.z,
        0.8 + rand() * 0.72,
        0.36 + rand() * 0.63,
        0.84 + rand() * 0.55,
      )
      if (rand() < 0.46) {
        for (let k = 0; k < 3 + rand() * 9; k++) {
          shape('38542c', scrub, p.x + 0.44 * rand(), p.y - k * 0.38, p.z - 0.33, 0.58 - k * 0.04, 0.66, 0.54)
        }
      }
    }
    for (let i = 4; i < l; i += 13) {
      const p = point(i / l, 0, 3)
      ring(steel, p.x, 0, p.z, 0.077, 4.6, 0.065, 10)
      ring(gray, p.x, 4.5, p.z, 0.31, 0.23, 0.135, 12)
      ring('lamp', p.x, 4.41, p.z, 0.25, 0.1, 0.31, 12)
      ring(gray, p.x, 0, p.z, 0.157, 0.49, 0.13, 10)
    }
  }
  for (let j = 0; j < 142; j++) {
    const x = rand() * 168 - 94,
      z = 92 + rand() * 121
    tree(x + ox, z + oz, 8 + rand() * 14, j < 18, false, j % 5 === 0, 10.7)
  }
  for (let j = 0; j < 43; j++) {
    const x = rand() * 102 - 66,
      z = 79 + Math.max(0, x - 7) * 0.67 + rand() * 13
    tree(x + ox, z + oz, 7 + rand() * 11, j < 5, false, j % 4 === 0, 10.7)
  }
  for (let j = 0; j < 60; j++)
    tree(ox + 120 + rand() * 30, oz + 210 + rand() * 282, 9 + rand() * 13, false, false, false)
  // Campbells Cove, Dawes Point and Kirribilli.
  land(
    'a3927d',
    [
      [-574, 370],
      [-544, 196],
      [-549, -33],
      [-467, -184],
      [-469, -298],
      [-537, -434],
      [-655, -423],
      [-656, -260],
      [-1116, -222],
      [-1229, 502],
      [-472, 501],
    ],
    -0.83,
  )
  land(
    'grass',
    [
      [-2400, -1652],
      [2050, -1900],
      [900, -1070],
      [530, -974],
      [342, -834],
      [232, -721],
      [40, -811],
      [-164, -807],
      [-240, -809],
      [-291, -790],
      [-346, -806],
      [-381, -872],
      [-461, -960],
      [-1179, -963],
      [-2370, -1080],
    ],
    2,
  )
  // Northern abutment and the sandstone retaining wall at Bradfield Park.
  land('a3927d', [[-371,-900],[-346,-803],[-290,-786],[-227,-810],[-221,-859]], 2.34)
  for (const [x,z,X,Z] of [[-371,-900,-346,-803],[-346,-803,-290,-786],[-290,-786,-227,-810]]) {
    bar(beige,V(x,2.43,z),V(X,2.43,Z),.43,1.3)
    bar(steel,V(x,3.42,z),V(X,3.42,Z),.095)
    const n=Math.ceil(Math.hypot(x-X,z-Z)/3.5)
    for(let i=0;i<=n;i++)box(steel,x+(X-x)*i/n,2.98,z+(Z-z)*i/n,.096,1.02,.096)
  }
  for (let j = 0; j < 68; j++) {
    const x = rand() * 1260 - 1110,
      z = -1105 - rand() * 295
    const h = rand() * rand() * 85 + 19
    box(j % 3 ? 'gridWindow' : 'pearlWindow', x, h * 0.5, z, 27, h, 28)
  }
  const skins = ['silverWindow', 'seaWindow', 'pearlWindow', 'blueWindow', 'bronzeWindow', 'gridWindow']
  function tower(x, z, w, d, h, style, turn = 0.1) {
    box(skins[style], x, h / 2, z, w, h, d, turn)
    box(gray, x, h + 0.62, z, w + 0.5, 1.24, d + 0.5, turn)
    box('929392', x, h + 2.2, z, w * 0.58, 3.4, d * 0.62, turn)
    if (h > 120) beacon?.(ox + x, h + 4, oz + z, 'low')
  }
  for (let j = 0; j < 23; j++) {
    const x = -1450 + rand() * 700,
      z = 280 + rand() * 150
    tower(x, z, 41 + rand() * 23, 49, 62 + rand() * 88, j % 6)
  }
  for (const [x, z, h] of [
    [-746, 413, 128],
    [-645, 389, 97],
    [-715, 365, 112],
    [-823, 327, 96],
    [-964, 233, 119],
    [-992, 321, 151],
    [-1047, 236, 186],
    [-1180, 347, 161],
    [-1357, 206, 124],
  ])
    tower(x, z, 41, 49, h, Math.floor(rand() * 5))
  for (let j = 0; j < 58; j++)
    tower(-1180 + rand() * 1193, 682 + rand() * 533, 32 + rand() * 35, 48, 43 + rand() * 124, j % 6)
  for (const [x, z, w, d, h, i] of [
    [-352, 720, 53, 60, 227, 2],
    [-284, 818, 53, 48, 160, 3],
    [-655, 492, 54, 59, 263, 1],
    [-624, 437, 42, 39, 198, 0],
    [-586, 590, 55, 60, 230, 1],
    [-780, 589, 71, 56, 180, 0],
    [-762, 433, 43, 50, 139, 2],
    [-216, 334, 31, 52, 70, 0],
    [-263, 451, 36, 32, 129, 4],
    [-544, 554, 55, 53, 140, 2],
  ])
    tower(x, z, w, d, h, i)
  for (let i = 0; i < 5; i++) {
    box('blueWindow', -355 + i * 2, i * 42 + 21, 563, 52 + 4 * i, 42, 65, i * 0.12)
    box(gray, -355 + i * 2, i * 42 + 42, 563, 53 + 4 * i, 1, 66, i * 0.12)
  }
  // The Rocks climbs westward from the passenger terminal to the bridge approach.
  // Several retaining levels avoid a single vertical break at the shoreline.
  for (let j = 0; j < 11; j++) {
    const z = 306 - j * 51
    const x = -557 + Math.max(0, 188 - z) * 0.21
    const y = 6 + 8 * Math.sin(j * 0.28)
    box('847765', x - 73, y * 0.47 - 1, z, 111, y, 55, 0.11)
    for (let i = 0; i < 7; i++) {
      const u = x - 28 - rand() * 92,
        v = z - 24 + rand() * 48,
        h = 6 + rand() * 11
      box(i % 3 ? 'sandWindow' : 'hotelWindow', u, y + h * 0.5 - 1, v, 13, h, 12, 0.19)
      shape(
        i % 3 ? '75554b' : '615e59',
        new T.CylinderGeometry(0.53, 1, 2.4, 4).rotateY(pi / 4),
        u,
        y + h,
        v,
        10,
        1,
        9,
        0.19,
      )
    }
    for (let i = 0; i < 24; i++) {
      const r = 3 + rand() * 7
      shape(
        i % 2 ? '38542c' : '527036',
        scrub,
        x - 6 - rand() * 43,
        rand() * 7 + y * 0.54,
        z + rand() * 53 - 27,
        r,
        r * 0.89,
        r,
        i,
      )
    }
  }
  // Passenger Terminal, stepped glazed galleries, circular lookout and apron.
  box('827c74', -537, -2, 121, 49, 4, 245)
  box('bronzeWindow', -543, 7, 118, 28, 15, 197)
  for (let j = 0; j < 4; j++) box('998d7c', -541, 1 + j * 4.7, 118, 33, 0.72, 201)
  for (let j = 0; j < 33; j++) {
    box(gray, -525, 6, 22 + j * 6, 0.68, 13, 0.76)
    box('d3c9b9', -514, -1, 4 + j * 7, 0.8, 4, 0.83)
  }
  ring(steel, -538, 0, 31, 10, 26, 10, 24)
  for (let j = 0; j < 5; j++) ring('b2a99a', -538, 8 + j * 4.1, 31, 11, 0.81, 11, 24)
  for (let j = 0; j < 7; j++) {
    const x = -504 + j * 1.7,
      z = -22 - j * 19
    box('96745c', x, 4, z, 18, 10, 18, 0.08)
    for (let v = 0; v < 4; v++) box('bronzeWindow', x + 9, 4, z + v * 4 - 6, 1, 7, 2.9)
    for (const s of [-1, 1])
      shape(
        '5e5550',
        cube
          .clone()
          .rotateZ(0)
          .scale(11, 0.47, 19)
          .rotateZ(-s * 0.33),
        x + 5 * s,
        10.35,
        z,
        1,
        1,
        1,
        0.08,
      )
  }
  for (let i = 0; i < 78; i++) {
    const x = -502 - rand() * 51,
      z = -202 - rand() * 199,
      h = 6 + rand() * 9
    shape(i % 3 ? '38542c' : '527036', scrub, x, 6, z, h, h * 0.95, h, i)
  }
  // Rounded glass near Barangaroo, and the diagonal fins of Salesforce Tower.
  for (const [x, z, h, r] of [
    [-1104, 252, 171, 22],
    [-1172, 321, 206, 19],
    [-1281, 280, 256, 18],
  ]) {
    for (let j = 0; j < 12; j++) {
      const a = (j * pi) / 6
      box('seaWindow', x + r * Math.sin(a), h * 0.5, z + r * Math.cos(a), r * 0.55, h, 3, a)
      box('c9d0cc', x + r * 1.08 * Math.sin(a), h * 0.5, z + r * 1.08 * Math.cos(a), 0.64, h, 0.61, a)
    }
    ring(gray, x, h, z, r + 1, 2, r + 1, 24)
  }
  for (let j = 0; j < 4; j++) {
    const a = V(-624, 55 + 52 * j, 467 + (j % 2) * 51),
      b = V(-624, 107 + 52 * j, 518 - (j % 2) * 51)
    bar(white, a, b, 1.75)
    if (j % 2 === 0) bar(white, a, V(-626, a.y, 514), 1.02)
  }
  for (let i = 0; i < 3; i++) {
    const x = -195 - 14 * i,
      z = 156 + i * 66
    box('atriumWindow', x, 23, z + 4, 27, 46, 48, 0.16)
    for (let j = 0; j <= 11; j++) box(beige, x, 5 + j * 3.74, z + 4, 31, 0.48, 51, 0.16)
  }
  // Lower concourse. A curved stone edge, continuous railings and bar umbrellas.
  const promenade = [
    [-101, -34],
    [-119, 39],
    [-126, 56],
    [-141, 73],
    [-159, 84],
    [-181, 92],
    [-202, 106],
    [-220, 129],
    [-242, 222],
  ]
  land('paving', [...promenade, [-221, 333], [-151, 215], [-78, 67], [-83, -21]], -0.04)
  for (let j = 1; j < promenade.length; j++) {
    const [x, z] = promenade[j - 1],
      [X, Z] = promenade[j]
    const dx = X - x,
      dz = Z - z,
      l = Math.hypot(dx, dz)
    const point = (v, h, w) => V(x + (dx * v) / l + (dz * w) / l, h, z + (dz * v) / l - (dx * w) / l)
    bar(stone, point(0, 0.22, 1), point(l, 0.22, 1), 0.6, 1)
    bar(beige, point(0, 0.56, 1), point(l, 0.56, 1), 0.085, 1.07)
    for (const h of [0.74, 0.99, 1.16]) bar(steel, point(0, h, 1), point(l, h, 1), 0.06)
    for (let i = 0; i < l; i += 2.6) {
      bar(steel, point(i, 0.5, 1), point(i, 1.18, 1), 0.093)
    }
    for (let i = 2; i < l; i += 7) {
      const q = point(i, 0, -5.5)
      ring(gray, q.x, -3.6, q.z, 0.113, 5, 0.113, 8)
      ring(white, q.x, 0.1, q.z, 3.77, 0.86, 0.65, 8)
      ring(beige, q.x, 0.95, q.z, 0.7, 0.53, 0.2, 8)
    }
    for (let i = 1.5; i < l; i += 15) {
      const q = point(i, 0, 1)
      ring(gray, q.x, 0, q.z, 0.091, 3.66, 0.07, 8)
      shape('lamp', new T.SphereGeometry(0.35, 12, 8), q.x, 3.86, q.z)
      ring(gray, q.x, 4.11, q.z, 0.26, 0.11, 0.047, 10)
    }
  }
  // The shaded arcade below the concourse follows the curve of the quay.
  for (let j = 1; j < promenade.length; j++) {
    const [x, z] = promenade[j - 1],
      [X, Z] = promenade[j]
    const a = Math.atan2(X - x, Z - z),
      n = Math.ceil(Math.hypot(X - x, Z - z) / 3.4)
    for (let k = 0; k < n; k++) {
      const u = x + ((X - x) * k) / n - 3.1 * Math.cos(a),
        v = z + ((Z - z) * k) / n + 3.1 * Math.sin(a)
      box(steel, u, -1.76, v, 5.8, 0.46, 3.64, a)
      ring('605345', u, -1.56, v, 0.08, 1.75, 0.072, 8)
      ring('a38a6d', u, -0.64, v, 0.61, 0.09, 0.61, 18)
      for (const side of [-1, 1]) {
        box('695147', u + side * 0.88 * Math.cos(a), -0.99, v - side * 0.88 * Math.sin(a), 0.5, 0.63, 0.5, a)
        box(
          'a1886a',
          u + side * 0.88 * Math.cos(a),
          -0.65,
          v - side * 0.88 * Math.sin(a),
          0.54,
          0.09,
          0.54,
          a,
        )
      }
    }
  }
  // Rounded north facade of the Bennelong Apartments.
  for (let k = 0; k < 14; k++) {
    const h = 6.4 + k * 2.95
    for (let j = 0; j < 12; j++) {
      const a = (pi * (j - 5.5)) / 12
      const x = -190 - Math.sin(a) * 13,
        z = 137 - Math.cos(a) * 13
      box('atriumWindow', x, h + 1.42, z, 3.55, 2.84, 0.32, a)
      box(beige, x, h, z, 4.19, 0.36, 3.2, a)
      box(steel, x - 1.63 * Math.cos(a), h + 1.42, z + 1.63 * Math.sin(a), 0.105, 2.94, 0.52, a)
      box(gray, x - 1.5 * Math.sin(a), h + 0.95, z - 1.5 * Math.cos(a), 4.14, 0.078, 0.102, a)
    }
  }
  for (let j = 0; j < 9; j++) {
    ring(deck, -191 + 0.51 * j, 0, 122 + j * 0.21, 0.3, 6.7, 0.3, 12)
  }
  ring(gray, -190, 47.4, 137, 13.5, 0.62, 13.5, 28)
  for (let j = 0; j < 12; j++) {
    const x = -197 + j * 2.4,
      z = 119 - j * 1.1
    tree(ox + x, oz + z, 6 + 3 * rand(), true, false, false)
  }
  for (let i = 0; i < 30; i++) {
    const x = rand() * 766 - 1060,
      z = -1021 - rand() * 488
    tower(x, z, 22 + rand() * 26, 31, 29 + rand() * 87, i % 6)
  }
  for (let j = 0; j < 130; j++) {
    const x = j * 9 - 900
    const h = 8 + rand() * 14
    shape('38542c', scrub, x, 8, -981 + rand() * 31, h, h * 0.9, h)
    const levels = 2 + Math.floor(rand() * 6),
      z = -1000 - 66 * rand()
    box(j % 4 ? 'pearlWindow' : 'sandWindow', x, levels * 2, z, 14, 4 * levels, 16)
    box(gray, x, levels * 4 + 0.2, z, 14.5, 0.53, 16.4)
  }
  const bridgeSeed = seed
  // Overlapping hipped roofs on the Kirribilli foreshore, visible beneath
  // the through arch. Keep clear of the road cut at the northern pylon.
  for (let j=0; j<109; j++) {
    const x=-1024+10.7*j
    if(x>-371 && x<-192) continue
    const z=x<-370 ? -993 : -868
    const rise=x<-370 ? 2.4 : 2.1
    for(let row=0;row<3;row++){
      const u=x+rand()*4, v=z-row*29-rand()*12
      const height=7+Math.floor(rand()*3)*3.2+row*4.1
      const w=8+rand()*2.5
      box(j%3?'pearlWindow':'sandWindow',u,rise+height/2-.3,v,w,height+1,14)
      const roof=new T.CylinderGeometry(.39,1,1,4).rotateY(pi/4)
      shape((j+row)%3?'895044':gray,roof,u,rise+height+1.46,v,w*.77,2.9,10.8)
    }
    if(j%3)tree(ox+x,oz+z+7+rand()*11,7+rand()*9,false,false,false,2)
  }
  // Palms outside the Bennelong apartments at the head of East Circular Quay.
  const leaf=new T.PlaneGeometry(1,1,2,6)
  for(let k=0;k<leaf.attributes.position.count;k++){
    const t=Math.floor(k/3)/6
    leaf.attributes.position.setXYZ(k, (k%3-1)*.26*Math.sin(pi*t), 1.6*Math.sin(pi*t)-.87*t, 3.14*t)
  }
  for(let j=0;j<6;j++){
    const x=-211.3-j*3.7,z=141+j*15.3,h=8.1+rand()*3.2
    ring('72523e',x,-.19,z,.24,h,.16,10)
    for(let k=0;k<19;k++) shape(k%3?'46632d':'627738',leaf,x,h-.28,z,1,.66+rand()*.66,.81+rand()*.32,k*2.4)
  }
  seed = bridgeSeed
  city()
  // Twin arch trusses, 28 arch panels, deck hangers and paired granite pylons.
  for (const x of [-7, 7]) beacon?.(ox - 427 + x * 0.47, 146, oz - 610 - x * 0.88, 'low')
  const bridge = startSection(ox - 427, oz - 610, (62 * pi) / 180)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const x = 352 + 33 * i
      const grade = Math.min(23, 1.7 + (x - 352) * 0.067)
      box('726c5c', side * x, grade / 2 - 3, 0, 34, grade + 5, 128 + Math.min(160, i * 13))
      box('59603e', side * x, grade - 0.34, 0, 34, 1.1, 128 + Math.min(160, i * 13))
      for (let j = 0; j < 5; j++) {
        const z = 33 + rand() * (24 + Math.min(67, i * 6))
        const r = 5 + rand() * 7
        shape('38542c', scrub, side * (x + rand() * 30), grade + r * 0.33, z, r, r * 0.86, r)
      }
    }
  }
  bridge()
}
