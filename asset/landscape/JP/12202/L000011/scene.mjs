// Survey origin is the lawn northeast of the former fog signal house, 24 m above MSL.
// Horizontal distances in metres, +x east, +z south.
export default function ({ T, box, ring, shape, tree, startSection }) {
  const pi = Math.PI,
    tau = 2 * pi,
    angle = 0.265
  const wall = 'f5f5f1',
    trim = 'd0d1cd',
    iron = '434b51',
    granite = '908b82'
  const sea = -24.1
  let state = 12202
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const outline = [
    [-43, 7.4],
    [0.5, -5.1],
    [11.2, 34.8],
    [-3, 55.4],
    [-36, 70],
    [-46, 38],
    [-43, 7.4],
  ]
  function line(k, a, b, y, h, w) {
    box(
      k,
      (a[0] + b[0]) / 2,
      y,
      (a[1] + b[1]) / 2,
      w,
      h,
      Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.01,
      Math.atan2(b[0] - a[0], b[1] - a[1]),
    )
  }
  function rod(k, a, b, d) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const g = new T.BoxGeometry(d, v.length(), d)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    shape(k, g, ...a.map((x, i) => (x + b[i]) / 2))
  }
  function hoop(k, x, y, z, r, t) {
    shape(k, new T.TorusGeometry(r, t, 4, 32).rotateX(pi / 2), x, y, z)
  }
  function ground(k, points, y) {
    const poly = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
    shape(k, new T.ShapeGeometry(poly).rotateX(-pi / 2), 0, y, 0)
  }

  // Stop at the geometrical sea horizon (about 18 km). Use spherical drop
  // at each annulus to preserve the dip to the horizon.
  const dip = (d) => (d * d) / 12742000
  for (const [a, b] of [
    [0, 300],
    [300, 2000],
    [2000, 6000],
    [6000, 11000],
    [11000, 15000],
    [15000, 18130],
  ]) {
    const disk = new T.RingGeometry(a, b, 96).rotateX(-pi / 2)
    const pts = disk.attributes.position
    for (let j = 0; j < pts.count; j++) pts.setY(j, -dip(Math.hypot(pts.getX(j), pts.getZ(j))))
    shape('water', disk, 0, sea, 0)
  }

  const terrain = new Map(),
    slope = []
  // Level the lighthouse enclosure only. Keep the uplands behind the north bay.
  const alt = (i, j) => {
    const y = (heights[j][i] || 0) - 2 + sea
    return xs[i] >= -50 && xs[i] <= 14 && zs[j] >= -6 && zs[j] <= 70 ? Math.min(-0.1, y) : y
  }
  const thicket = new T.IcosahedronGeometry(1, 0)
  const rock = new T.DodecahedronGeometry(1, 0),
    shrub = new T.OctahedronGeometry(1, 0),
    pebble = new T.TetrahedronGeometry(1, 0)
  for (let j = 1; j < zs.length; j++)
    for (let i = 1; i < xs.length; i++) {
      const x = xs[i],
        z = zs[j],
        X = xs[i - 1],
        Z = zs[j - 1]
      const a = alt(i, j),
        b = alt(i - 1, j),
        c = alt(i, j - 1),
        d = alt(i - 1, j - 1)
      if (Math.max(a, b, c, d) < sea) continue
      const beach = z < -66 && a < sea + 3.6
      const k = beach ? 'd0b48c' : a < sea + 5 ? 'sarsen' : z < -120 || x < -100 ? 'hills' : 'grass'
      if (!terrain.has(k)) terrain.set(k, [])
      terrain.get(k).push(x, a, z, x, c, Z, X, b, z, X, b, z, x, c, Z, X, d, Z)
      if (beach || a < sea + 3) continue
      if (x < -160 && z < -120) {
        shape(
          pick(['38542c', '527036', 'hills']),
          shrub,
          x,
          a + 1,
          z,
          18 + rand() * 19,
          3 + rand() * 3.9,
          19 + rand() * 13,
          rand() * pi,
        )
        if (x < -470 && z < -700 && rand() < 0.2) {
          const q = rand()
          const w = 8 + q * 11,
            h = 5.1 + 3.6 * Math.abs(Math.cos(x)),
            t = Math.sin(z) * 0.38
          box(q < 0.2 ? 'sandWindow' : q < 0.5 ? trim : wall, x, a + h * 0.45, z, w, h, 10, t)
          box(q < 0.7 ? iron : granite, x, a + h, z, w + 1, 0.95, 11, t)
        }
      } else if (z < -7 || x > 15 || (x > 5 && z < 7)) {
        const size = 0.51 + rand() * 0.77
        const near = Math.hypot(x, z) < 34
        if (near || (x < 54 && x > 0 && z < 36)) {
          slope.push([x, z, a, b, c, d])
        } else if (x > 0 || z > -64) {
          shape(
            pick(['38542c', '527036', 'grass']),
            thicket,
            x,
            a - 0.25,
            z,
            size,
            0.36 + rand() * 0.46,
            size * 0.84,
            rand() * pi,
          )
        }
        if (near && a > -6 && (z < -9 || x > 8) && rand() < 0.34)
          tree(x, z, 1.1 + rand() * 0.52, false, false, false, a - 0.99)
      }
    }
  for (const [key, data] of terrain) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    shape(key, g, 0, 0, 0)
  }
  // Sandstone outcrops and the line of breaking water north and east of the headland.
  for (const [x, z, w, d, n] of [
    [-49, -60, 46, 7, 85],
    [17, -49, 28, 8, 83],
    [47, -39, 12, 8, 44],
    [65, -23, 17, 7, 64],
    [76, 10, 16, 20, 95],
    [92, 19, 10, 7, 32],
    [73, 40, 8, 13, 50],
    [58, 68, 16, 9, 50],
    [95, -47, 4, 4, 23],
    [145, -16, 14, 6, 33],
    [168, 29, 8, 19, 53],
  ]) {
    for (let i = 0; i < n; i++) {
      const X = x + w * (rand() * 2 - 1),
        Z = z + d * (rand() * 2 - 1),
        s = 0.3 + rand() ** 2 * 3.4
      shape(
        pick(['514b42', '696155', 'sarsen', 'bluestone']),
        x > 90 ? rock : thicket,
        X,
        sea - 0.16,
        Z,
        1.45 * s,
        0.23 + s * 0.54,
        s,
        0.32 + rand() * 0.7,
      )
      for (let j = 0; j < 2; j++)
        shape(
          pick(['aec9c6', 'd5e5e8', '74a9ad']),
          shrub,
          X + rand() * 3,
          sea + 0.02,
          Z + rand() * 4 - 2,
          1 + rand() * 3.2,
          0.06 + rand() * 0.12,
          0.16 + rand() * 0.46,
          Math.atan2(X, -Z) + (rand() - 0.5) * 0.7,
        )
    }
  }
  for (let i = 0; i < 395; i++) {
    const x = 14 + rand() * 560,
      z = rand() * 820 - 460
    shape(
      pick(['87aeb5', '74a9ad', 'aec9c6']),
      shrub,
      x,
      sea,
      z,
      0.7 + rand() * 4,
      0.045 + rand() * 0.15,
      0.19 + rand() * 0.42,
      Math.atan2(x, -z) + (rand() - 0.5) * 0.51,
    )
  }
  // Kimigahama crescent, offshore surf and the short arm at the north end.
  const shore = [
    [-247, -211],
    [-287, -305],
    [-282, -465],
    [-286, -556],
    [-245, -665],
    [-181, -783],
    [-74, -895],
    [23, -966],
  ]
  for (let i = 1; i < shore.length; i++) {
    const a = shore[i - 1],
      b = shore[i]
    for (let j = 0; j < 18; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / 18,
        z = a[1] + ((b[1] - a[1]) * j) / 18
      shape(
        j % 3 ? 'aec9c6' : 'd5e5e8',
        thicket,
        x + 2 * Math.sin(j),
        sea + 0.05,
        z,
        1.7,
        0.39,
        5.1 + (j % 4),
        Math.atan2(b[0] - a[0], b[1] - a[1]),
      )
    }
  }
  for (let j = 0; j < 48; j++) {
    shape(
      j % 3 ? 'aec9c6' : 'd5e5e8',
      shrub,
      -211 + 1.16 * j + 2 * Math.cos(13 * j),
      sea + 0.15,
      -568 - 2 * j + Math.sin(3 * j),
      3,
      0.72,
      9,
      0.53,
    )
  }
  line('bluestone', [14, -1070], [252, -1097], sea + 0.96, 2.3, 9)
  // Perimeter wall and the raised grass and shingle court.
  ground('grass', outline, 0)
  ground(
    '696155',
    [
      [-44, 12],
      [-35, 10],
      [-7, 12],
      [-1, 14],
      [0.15, 25],
      [4, 33],
      [-2, 54],
      [-35, 67],
      [-45, 35],
    ],
    0.014,
  )
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1],
      b = outline[i],
      h = i > 2 ? 1.77 : 0.87
    line('sarsen', a, b, -2.54, 5.17, 0.53)
    line(wall, a, b, h * 0.5, h, 0.36)
    line(trim, a, b, h - 0.16, 0.046, 0.419)
    line(wall, a, b, h - 0.06, 0.12, 0.45)
    line(trim, a, b, 0.083, 0.151, 0.386)
    const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2.41)
    for (let j = 1; j < n; j++)
      box(
        'b7bab7',
        a[0] + ((b[0] - a[0]) * j) / n,
        h + 0.001,
        a[1] + ((b[1] - a[1]) * j) / n,
        0.442,
        0.002,
        0.009,
        Math.atan2(b[0] - a[0], b[1] - a[1]),
      )
  }
  // Stations on the outer rail. Return the handrail and paved walk together
  // around the headland, with one common post at every panel junction.
  const walk=[
    [-49,34,-1.4],[-48,8,-2.94],[-46,4,-3.1],[-1,-11,-2.92],[3,-11,-2.83],[5.9,-9,-2.73],
    [6.19,-5.1,-2.6],[16.94,35,-1.08],[16.97,37,-1.1],[16.38,39,-1.23],
    [1.8,60,-1.94],[-35,76,-1.32],[-40,75,-1.27],[-42,72,-1.26],[-49,41,-1.4],[-49,34,-1.4]
  ]
  for(let i=1;i<walk.length;i++){
    const [x,z,y]=walk[i-1],[X,Z,Y]=walk[i]
    const l=Math.hypot(X-x,Z-z),n=Math.ceil(l/2.32)
    const station=(j,h,w=0)=>[x+(X-x)*j/n-(Z-z)*w/l,y+(Y-y)*j/n+h,z+(Z-z)*j/n+(X-x)*w/l]
    const angle=Math.atan2(X-x,Z-z)
    for(let j=0;j<n;j++){
      const [u,h,v]=station(j,0)
      box(iron,u,h+.54,v,.086,1.11,.086,angle)
      box('b7bab7',u,h+.067,v,.166,.16,.166,angle)
      for(const lift of [.41,.74,1.055])rod(iron,station(j,lift),station(j+1,lift),.044)
      for(const [k,w,dy,d] of [['sarsen',1.98,-.78,1.59],['b7bab7',1.91,.025,.095]]){
        const slope=Math.atan2(Y-y,l)
        const g=new T.BoxGeometry(w,d,Math.hypot(l,Y-y)/n+.047).rotateX(-slope)
        shape(k,g,...station(j+.5,dy,.82),1,1,1,angle)
      }
    }
    ring('b7bab7',x,y-1.3,z,.14,1.37,.14,10)
    ring(iron,x,y+1.07,z,.068,.041,.037,10)
  }
  for (let i = 0; i < 2450; i++) {
    const x = rand() * 21 - 21,
      z = rand() * 17 + 14,
      s = 0.043 + 0.062 * rand()
    shape(pick(['sarsen', '696155', 'c7b9a5']), pebble, x, 0.013, z, s, s * 0.32, s * 0.8, rand() * pi)
  }
  for (const [a, b] of [
    [
      [-31, 9.6],
      [-7, 12],
    ],
    [
      [-7, 12],
      [-1, 14],
    ],
    [
      [-1, 14],
      [0.15, 25],
    ],
  ]) {
    line(granite, a, b, 0.043, 0.092, 0.14)
    line('38542c', a, b, 0.008, 0.045, 0.31)
  }
  for (const [x, z] of [
    [-3, 10],
    [0.5, 12],
    [1.82, 17],
    [-1.4, 11.5],
    [2.04, 5.1],
  ]) {
    box('sarsen', x, 0.086, z, 0.57, 0.18, 0.46, angle)
    box('908b82', x, 0.18, z, 0.49, 0.014, 0.41, angle)
  }
  verge()
  fogHouse()
  antenna()
  bell()
  groundsBuildings()

  // A cropped lawn, with taller tussocks along the shingle edging and exposed parapet.
  function verge() {
    const banks = new Map()
    function clump(x, z, h, n, base = 0) {
      for (let i = 0; i < n; i++) {
        const a = rand() * tau,
          w = 0.008 + h * 0.083,
          l = h * (0.56 + rand() * 0.74)
        const ux = Math.cos(a),
          uz = Math.sin(a),
          f = rand() * 0.107
        const X = x + f * ux,
          Z = z + f * uz
        const k = pick(['687b35', '527036', '84974e', 'b5ac63', '718147'])
        if (!banks.has(k)) banks.set(k, [])
        banks
          .get(k)
          .push(
            X - uz * w,
            base - 0.01,
            Z + ux * w,
            X + uz * w,
            base - 0.01,
            Z - ux * w,
            X + l * (ux * 0.57 - 0.19),
            base + l,
            Z + l * uz * 0.56,
          )
      }
    }
    for (let i = 0; i < 5000; i++) {
      const x = 5.9 - rand() * 19,
        z = rand() * 19 - 4.8
      if (x > 1.7 + z * 0.268 || z < -4.76 - 0.28 * x || (x < -0.1 && z > 13 + 0.09 * x)) continue
      clump(x, z, 0.026 + rand() * 0.061, 4)
    }
    for (let i = 0; i < 208; i++) {
      const z = rand() * 26 - 4.5
      clump(1.43 + z * 0.268 - rand() * 0.32, z, 0.064 + rand() * 0.13, 12)
      const x = -rand() * 12
      clump(x, -4.44 - 0.28 * x + rand() * 0.3, 0.068 + rand() * 0.085, 8)
      clump(x - 1, 13.69 + 0.3 * x - rand() * 0.37, 0.08 + rand() * 0.21, 12)
    }
    for (let i = 0; i < 58; i++) {
      const x = -3.1 + rand() * 6,
        z = 8 + rand() * 4
      clump(x, z, 0.13 + rand() * 0.22, 23)
    }
    // Sample the same diagonal as the DEM triangles, to root each tuft on the slope.
    for (const [x, z, a, b, c, d] of slope) {
      for (let i = 0; i < 15; i++) {
        const u = rand(),
          v = rand()
        const y = u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (b - d) * (1 - v) + (c - d) * (1 - u)
        clump(x - 4 * u, z - 4 * v, 0.15 + rand() * 0.38, 6, y - 0.048)
      }
    }
    for (const [k, data] of banks) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
      shape(k, g, 0, 0, 0)
    }
  }

  function fogHouse() {
    const end = startSection(-4.02, 22.64, angle)
    // 1910 riveted steel envelope. Circular-segment barrel vault spans seven metres.
    box(trim, 0, 1.95, 0, 7, 3.9, 14)
    box('a4a6a3', 0, 0.416, 0, 7.11, 0.832, 14.11)
    box(wall, 0, 2.37, 0, 7.015, 3.04, 14.015)
    const R = 5.12,
      theta = Math.asin(3.5 / R),
      cy = 3.9 - R * Math.cos(theta)
    const roof = new T.Shape()
    roof.absarc(0, cy, R, pi / 2 - theta, pi / 2 + theta, false)
    shape(
      wall,
      new T.ExtrudeGeometry(roof, { depth: 14, bevelEnabled: false, curveSegments: 32 }),
      0,
      0,
      -7,
    )
    function rib(r, z, depth) {
      const g = new T.CylinderGeometry(r, r, depth, 32, 1, true, -theta, 2 * theta).rotateX(-pi / 2)
      shape(trim, g, 0, cy, z)
    }
    for (let i = -4; i <= 4; i++) rib(R + 0.018, 1.75 * i, 0.045)
    for (let i = -4; i <= 4; i += 2)
      for (let s of [-1, 1]) {
        rod(trim, [s * 3.14, 4.46, i * 1.75], [s * 2.81, 4.55, i * 1.75], 0.05)
        rod(trim, [s * 3.14, 4.46, i * 1.75], [s * 3.08, 4.25, i * 1.75], 0.036)
      }
    for (let sign of [-1, 1]) {
      box(trim, sign * 3.5, 3.91, 0, 0.095, 0.115, 14.11)
      box(trim, sign * 3.15, 4.46, 0, 0.049, 0.06, 14.07)
      for (let j = -4; j <= 4; j++) box(trim, sign * 3.51, 2.36, j * 1.748, 0.035, 3.04, 0.046)
      for (const y of [0.84, 1.83, 2.91]) box(trim, 3.51 * sign, y, 0, 0.03, 0.033, 14)
      for (let i = -2; i <= 2; i++) {
        const x = i * 1.741,
          h = cy + Math.sqrt(R * R - x * x)
        box(trim, x, (h + 0.82) / 2, 7.019 * sign, 0.046, h - 0.82, 0.036)
        for (let j = 0.91; j < h; j += 0.12) box('b7bab7', x, j, 7.04 * sign, 0.024, 0.024, 0.019)
      }
      for (const y of [0.84, 1.83, 2.91, 3.9]) box(trim, 0, y, 7.013 * sign, 7.06, 0.046, 0.056)
    }
    function windowAt(x, z, t, door = false) {
      const w = door ? 0.85 : 0.93,
        y = door ? 1.37 : 1.89,
        h = door ? 2.68 : 2.12
      const part = (k, u, Y, v, W, H, D) =>
        box(k, x + Math.cos(t) * u + Math.sin(t) * v, Y, z + Math.cos(t) * v - Math.sin(t) * u, W, H, D, t)
      part(trim, 0, y, 0.047, w + 0.17, h + 0.14, 0.11)
      part(wall, 0, y, 0.119, w, h, 0.08)
      part('glass', 0, 1.905, 0.17, w - 0.08, 1.85, 0.036)
      for (let s of [-1, 1]) part(wall, s * (w / 2 + 0.013), y, 0.154, 0.081, h, 0.171)
      part(wall, 0, 1.9, 0.209, 0.048, 1.91, 0.045)
      for (let i = 0; i <= 4; i++) part(wall, 0, 0.973 + i * 0.466, 0.211, w, 0.058, 0.055)
      if (door) part(iron, 0.28, 1, 0.248, 0.045, 0.19, 0.045)
      else part(trim, 0, 0.883, 0.17, w + 0.13, 0.086, 0.25)
      const crossSection = new T.Shape()
      crossSection.absarc(0, 0, 0.78, 0.47, pi - 0.47, false)
      crossSection.absarc(0, 0, 0.705, pi - 0.47, 0.47, true)
      const hood = new T.ExtrudeGeometry(crossSection, {
        depth: 0.47,
        bevelEnabled: false,
        curveSegments: 14,
      })
      shape(wall, hood, x, door ? 2.19 : 2.41, z, 1, 1, 1, t)
      const back = new T.Shape()
      back.absarc(0, 0, 0.74, 0.47, pi - 0.47, false)
      shape(
        'b7bab7',
        new T.ShapeGeometry(back),
        x + 0.06 * Math.sin(t),
        door ? 2.19 : 2.41,
        z + 0.06 * Math.cos(t),
        1,
        1,
        1,
        t,
      )
    }
    windowAt(1.52, -7, pi)
    windowAt(-1.64, -7, pi, true)
    windowAt(0, 7, 0, true)
    for (let i = -1; i <= 1; i++)
      for (let s of [-1, 1]) windowAt(s * 3.5, i * 4.4, (s * pi) / 2, s === -1 && i === 0)
    box(wall, 0, 5.08, 0.45, 1.22, 0.94, 1.24)
    ring(wall, 0, 5.53, 0.45, 0.385, 0.5)
    shape(wall, new T.TorusGeometry(0.56, 0.4, 16, 18, pi / 2), 0.56, 6.01, 0.45, 1, 1, 1, pi)
    shape(wall, new T.CylinderGeometry(0.73, 0.4, 0.48, 40).rotateZ(-pi / 2), 0.8, 6.57, 0.45)
    shape(iron, new T.CylinderGeometry(0.747, 0.747, 0.088, 40).rotateZ(-pi / 2), 1.05, 6.57, 0.45)
    shape('24272b', new T.CylinderGeometry(0.67, 0.67, 0.02, 40).rotateZ(-pi / 2), 1.1, 6.57, 0.45)
    end()
  }

  function antenna() {
    const end = startSection(5.4, 37.65, angle)
    const beam = '69747a'
    for (let i = 0; i < 12; i++) {
      const y = 1.7 * i,
        w = 1.12 - i * 0.038,
        W = w - 0.038
      for (let s of [-1, 1])
        for (let t of [-1, 1]) {
          rod(beam, [w * s, y, w * t], [W * s, y + 1.7, W * t], 0.107)
          rod(iron, [w * s, y, w * t], [W * s, y + 1.7, -W * t], 0.048)
          rod(iron, [w * s, y, w * t], [-W * s, y + 1.7, W * t], 0.048)
        }
      for (let s of [-1, 1]) {
        box(beam, 0, y, w * s, w * 2, 0.08, 0.08)
        box(beam, w * s, y, 0, 0.08, 0.08, w * 2)
      }
    }
    for (let s of [-1, 1]) box(iron, s * 0.27, 10, 0, 0.058, 20, 0.058)
    for (let i = 1; i < 70; i++) box(iron, 0, i * 0.29, 0, 0.62, 0.038, 0.043)
    for (const y of [16.7, 20.4]) {
      ring(beam, 0, y, 0, 2.01, 0.15)
      for (let i = 0; i < 16; i++) {
        const x = 1.96 * Math.cos((tau * i) / 16),
          z = 1.96 * Math.sin((tau * i) / 16)
        rod(beam, [x, y, z], [x, y + 1.3, z], 0.05)
        if (i % 2 === 0) rod(beam, [x, y, z], [x * 0.38, y - 1.4, z * 0.38], 0.096)
      }
      for (let i = 1; i < 4; i++) hoop(beam, 0, y + 0.43 * i, 0, 1.96, 0.029)
    }
    ring(beam, 1.6, 20.4, 0.73, 0.088, 6.4, 0.025, 8)
    ring(iron, -1.72, 20.4, -0.64, 0.049, 3.8, 0.016, 8)
    box('silver', 0, 22.2, 0, 3.7, 0.067, 0.07)
    box(granite, 1.1, 1.33, -4.48, 3.35, 2.66, 3.16)
    box(iron, 1.85, 1.19, -6.088, 1.18, 2.35, 0.097)
    box('b7bab7', 1.85, 1.19, -6.158, 1.06, 2.23, 0.061)
    for (let i = 0; i < 9; i++) box(iron, 0.31, 1.56 + i * 0.059, -6.09, 0.84, 0.037, 0.086)
    for (let j = 0; j < 8; j++) box(iron, -2 + j * 0.77, 1.15, -2.42, 0.052, 2.3, 0.05)
    for (let i = 1; i < 5; i++) box(iron, 0.68, i * 0.51, -2.42, 5.44, 0.034, 0.044)
    box(trim, 1.1, 2.75, -4.48, 3.72, 0.18, 3.6)
    end()
  }

  function bell() {
    const end = startSection(-9.7, 1.94, angle)
    box('sarsen', 0, 0.4, 0, 2.82, 0.8, 1.83)
    box(granite, 0, 0.84, 0, 2.85, 0.094, 1.86)
    const profile = [
      [0.49, 1.02],
      [0.5, 1.07],
      [0.43, 1.14],
      [0.35, 1.29],
      [0.307, 1.67],
      [0.26, 1.81],
      [0.15, 1.87],
      [0.074, 1.91],
    ]
    shape(
      'bc9460',
      new T.LatheGeometry(
        profile.map((a) => new T.Vector2(...a)),
        36,
      ),
      0,
      0,
      0,
    )
    const blue = '508ba3'
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 6; i++)
        for (let side of [-1, 1]) {
          const stone = pick(['696155', 'sarsen', '908b82', 'bluestone'])
          box(stone, (i - 2.5) * 0.464, 0.14 + j * 0.26, 0.92 * side, 0.456, 0.252, 0.063)
          if (i < 4) box(stone, 1.42 * side, 0.14 + j * 0.26, (i - 1.5) * 0.453, 0.063, 0.252, 0.444)
        }
    for (let [r, y] of [
      [0.497, 1.048],
      [0.411, 1.171],
      [0.315, 1.52],
      [0.3, 1.702],
    ])
      hoop('a99778', 0, y, 0, r, 0.017)
    ring(iron, 0, 0.89, 0, 0.051, 0.3)
    for (let j = 0; j < 9; j++) rod(iron, [0, 2.24 - j * 0.096, 1.18], [0, 2.14 - j * 0.096, 1.19], 0.022)
    for (const s of [-1, 1]) {
      box(blue, 0.61 * s, 0.91, 0, 0.27, 0.08, 1.46)
      for (let t of [-1, 1]) {
        box(blue, s * 0.61, 1.01, t * 0.52, 0.21, 0.17, 0.24)
        ring(iron, s * 0.64, 0.945, t * 0.659, 0.033, 0.045, 0.029, 6)
      }
      for (const t of [-1, 1]) rod(blue, [s * 0.61, 0.95, t * 0.59], [s * 0.46, 1.98, 0], 0.095)
    }
    box(blue, 0, 1.99, 0, 1.04, 0.1, 0.12)
    rod('696155', [0, 1.99, -0.2], [0, 2.25, 1.18], 0.067)
    rod(iron, [0, 1.99, -0.05], [0, 1.84, 0], 0.082)
    box(iron, 0.17, 2.035, 0, 0.16, 0.075, 0.2)
    // Cast cheeks flare into the footplates on the old signal bell.
    for (const s of [-1,1]) {
      const cheek=new T.Shape()
      cheek.moveTo(-.64,.97)
      cheek.bezierCurveTo(-.34,1.14,-.23,1.47,-.11,1.95)
      cheek.lineTo(.11,1.95)
      cheek.bezierCurveTo(.23,1.47,.34,1.14,.64,.97)
      cheek.lineTo(.42,.97)
      cheek.lineTo(0,1.61)
      cheek.lineTo(-.42,.97)
      cheek.closePath()
      shape(blue,new T.ExtrudeGeometry(cheek,{depth:.082,bevelEnabled:false}).rotateY(pi/2),s*.54-.041,0,0)
      shape(iron,new T.CylinderGeometry(.081,.081,.18,12).rotateZ(pi/2),s*.507,1.98,0)
    }
    box('a99778', 1.05, 0.9, 1.42, 0.99, 0.61, 0.07, -0.42)
    for (let s of [-1, 1]) box('696155', 1.05 + s * 0.301, 0.44, 1.42 + s * 0.134, 0.069, 0.88, 0.069, -0.42)
    end()
    for (let i = 0; i < 9; i++)
      tree(-12.5 - rand() * 3.7, 0.8 + rand() * 5.1, 2.6 + rand() * 1.9, true, i % 2 === 0, false, -0.36)
    for (let i = 0; i < 14; i++)
      tree(-11.68 - rand() * 1.72, 0.12 + rand() * 5.3, 1.73 + rand(), false, false, false, -0.89)
    for (let i = 0; i < 22; i++)
      shape(pick(['38542c', '527036']), rock, -12 - rand() * 3, 0.39, rand() * 5.4, 0.7, 0.67, 0.92, rand())
    box('sarsen', -10.5, 0.92, 5.7, 0.47, 1.82, 0.83, 0.3)
    // The weathered inscription on the upright is not legible in the photograph.
    box(granite,-10.5,.081,5.7,.72,.16,1.06,.3)
    for (let i = 0; i < 8; i++)
      shape('sarsen', rock, -10.5 + rand(), 0.07, 5.05 + rand() * 1.44, 0.27, 0.26, 0.37, rand() * pi)
    // The centenary plaque faces the lawn. Keep the three original lines
    // and alignment, including the right-aligned attribution on the last line.
    const plaque=startSection(-9.77,4.83,pi/2+.3)
    for(const s of [-1,1])box(trim,.268*s,.166,0,.103,.332,.105)
    box(trim,0,.45,0,.92,.396,.093)
    box('343f56',0,.45,.051,.696,.251,.017)
    if(typeof document!=='undefined'){
      // Convert text coverage into horizontal runs on the same mesh as the
      // lettering. The sign therefore follows the scene's lighting and depth.
      const canvas=document.createElement('canvas')
      canvas.width=512
      canvas.height=180
      const ctx=canvas.getContext('2d')
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      for(const [label,x,y,size] of [
        ['昭和四十九年十一月十五日',256,34,29],
        ['犬吠埼灯台百年祭記念',256,91,43],
        ['銚子市長 嶋田 隆',344,146,30],
      ]){
        ctx.font='600 '+size+'px "Yu Mincho","Noto Serif CJK JP",serif'
        ctx.fillText(label,x,y)
      }
      const pixels=ctx.getImageData(0,0,512,180).data
      const ink=new T.PlaneGeometry(1,1)
      for(let y=0;y<180;y++){
        const filled=x=>x<512&&pixels[(512*y+x)*4+3]>90
        for(let x=0;x<512;){
          if(!filled(x)){x++;continue}
          const left=x
          while(filled(x))x++
          shape(wall,ink,((left+x)*.5-256)*.00135,.45+(89.5-y)*.00135,.061,(x-left)*.00135,.00139,1)
        }
      }
    }
    plaque()
  }

  function groundsBuildings() {
    for (const [x, z, w, d, h] of [
      [-26.25, 12.61, 16, 9.5, 5.94],
      [-11, 51, 16, 11, 6.4],
      [-31, 55, 11, 8, 3.8],
    ]) {
      const end = startSection(x, z, angle)
      box('e1e4e2', 0, h * 0.5, 0, w, h, d)
      box(trim, 0, 0.31, 0, w + 0.09, 0.62, d + 0.08)
      box(trim, 0, h, 0, w + 0.47, 0.24, d + 0.48)
      for (let y = 0.9; y < h; y += 0.66) box(trim, 0, y, 0, w + 0.031, 0.021, d + 0.031)
      for (let s of [-1, 1]) {
        box('glass', s * w * 0.31, 1.24, -d / 2 - 0.056, 1.39, 2.48, 0.097)
        box(iron, s * w * 0.31, 2.48, -d / 2 - 0.095, 1.56, 0.105, 0.22)
        box('glass', w / 2 + 0.061, 1.24, s * d * 0.31, 0.12, 2.48, 1.24)
        box(iron, w / 2 + 0.11, h - 1, s * d * 0.34, 0.23, 0.23, 0.23)
        for (const t of [-1, 1]) {
          box(iron, w / 2 + 0.14, 1.25, s * d * 0.31 + t * 0.64, 0.12, 2.54, 0.068)
          box(iron, s * w * 0.31 + t * 0.74, 1.25, -d / 2 - 0.08, 0.074, 2.51, 0.11)
        }
        box(iron, w / 2 + 0.14, 2.51, s * d * 0.31, 0.12, 0.07, 1.36)
        box(trim, w / 2 + 0.14, 1.18, s * d * 0.31, 0.12, 0.052, 1.22)
        box(iron, w / 2 + 0.17, 1.14, s * d * 0.31 + 0.36, 0.12, 0.24, 0.05)
        box('lamp', w / 2 + 0.14, h - 1.1, s * d * 0.34, 0.22, 0.095, 0.213)
      }
      end()
    }
    // Low gatehouse with a hipped tile roof, beside the white postbox.
    const finish = startSection(-39, 40, 0.32)
    box(wall, 0, 1.64, 0, 6.61, 3.28, 5.44)
    box(iron, 0, 1.33, -2.77, 2.51, 2.67, 0.16)
    box('glass', 0, 1.29, -2.89, 2.21, 2.48, 0.12)
    const roof = new T.CylinderGeometry(0.47, 1, 1.56, 4).rotateY(pi / 4)
    shape('374053', roof, 0, 4, 0, 5.35, 1, 4.66)
    box(iron, 0, 3.21, 0, 7.54, 0.16, 6.62)
    box(iron, 0, 4.79, 0, 3.71, 0.15, 3.28)
    ring(wall, 3.65, 0, -2.22, 0.26, 1.41)
    ring(wall, 3.65, 1.41, -2.22, 0.34, 0.12, 0.25)
    box(iron, 3.65, 1.23, -2.48, 0.32, 0.072, 0.034)
    finish()
    tree(-42, 34, 3.6, true, true, false, 0)
    tree(-44, 32, 3.9, true, false, false, 0)
    box('shopWindow', -91, 3.24, 57, 31, 7.3, 56, 0.31)
    box(trim, -91, 6.94, 57, 32, 0.38, 57, 0.31)
    for (let i = 0; i < 14; i++)
      box(
        pick(['e1e4e2', granite, 'silver']),
        -126 - rand() * 113,
        2,
        rand() * 51 + 30,
        11,
        6 + rand() * 6,
        13,
        0.34,
      )
  }
}

// GSI DEM5A at the cape, DEM10B on the far shores. Quantized metres above MSL + 2.
// prettier-ignore
const xs = [-2350, -2300, -2250, -2200, -2150, -2100, -2050, -2000, -1950, -1900, -1850, -1800, -1750, -1700, -1650, -1600, -1550, -1500, -1450, -1400, -1350, -1300, -1250, -1200, -1150, -1100, -1050, -1000, -950, -900, -850, -800, -750, -700, -650, -600, -550, -500, -450, -400, -350, -300, -250, -200, -150, -138, -126, -114, -102, -98, -94, -90, -86, -82, -78, -74, -70, -66, -62, -58, -54, -50, -46, -42, -38, -34, -30, -26, -22, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86, 90, 94, 98, 102, 106, 110, 114, 118, 122, 126, 130, 134, 138, 150, 200, 250, 300, 350, 400]
// prettier-ignore
const zs = [-2100, -2050, -2000, -1950, -1900, -1850, -1800, -1750, -1700, -1650, -1600, -1550, -1500, -1450, -1400, -1350, -1300, -1250, -1200, -1150, -1100, -1050, -1000, -950, -900, -850, -800, -750, -700, -650, -600, -550, -500, -450, -400, -350, -300, -250, -240, -230, -220, -210, -200, -190, -180, -170, -160, -150, -140, -130, -126, -122, -118, -114, -110, -106, -102, -98, -94, -90, -86, -82, -78, -74, -70, -66, -62, -58, -54, -50, -46, -42, -38, -34, -30, -26, -22, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 82, 86, 90, 94, 98, 102, 106, 110, 114, 118, 122, 126, 130, 134, 138, 142, 146, 150, 154, 158, 162, 166, 170, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000, 1050]
// prettier-ignore
const heights = [
  '2222qrrqmqsrpnqrrqrstuuuuutttttssrqpnmjhfdc95443',
  '2222prrqlmqllqrrrqrrtuuuuuuuutttssqnmklkhfca765433332110000000000000000000000000000000000001222101134442',
  '2222rrrrmljiprrrqqrstuvvvvvvuutsrrpomnmlheb966544333332221',
  '2222ssrqlihhrrrppqrstuvzwvvvvutsrrrrqpomhfca76654444333322221',
  '2222rsrrnjhhrrporrsttuwAyxwvuutsrrrrrqonifca7765544444333332221',
  '2222rssrrnhhproprrrsstvxwwwvvutsrrrrqponiheb876666555544443333210000000000000000000000000000000000000000024441',
  '2222sssrrnhhlnmprqrssstuuvwwvutssrrrqomklieb9987766665554444333322111',
  '2222rrrrrqhhkknoppqsrrrsuvvvvuttssrqpomlmkfdba98777766655554444333331',
  '2222orrsrrkhhjlmoqrrrrrsuuuvvuutssrponmnnkifbbaa99998887777776666554432',
  '2222lqrrrrmhhjjmprrrrrrstttuuvutssrqonnonmifbbaaaaaaaa9988877666554433331',
  '2222klorrojghhknpqqqrrssssttuuuttsrqpopponmleeeedddcccbbbbaaaaaa99887665442111',
  '2222khkqpkhgghmnopqqqrrrrrsttuuutsrrqqqqponmlllllkkjihgfedccbbaaaa99999988776655444344443210000001333332',
  '2222rjgjljhgfhmnopqqrrrrrrsttuuuttsrrrrqqponmmmmmmmmllkjiihgggfffeedddccccccccccccccccbaa9887665543200000000040002',
  '2222smhghhgffhnopqqrrrrrrrstttttttssssrrqponlllllkkkkkkkkjjjjiiihhhgggfffeeddcccbbaaa999888776655442111000000001',
  '2222snjgfffedgknopqrrrrrrssssstttttsssrrqponlkkjjiiiiiihhhhgggfeeddcccccccccbbbaaa999888776665544332',
  '2222srrkgfffglmmopqqqqrrrrsssssssttssssrqpnmlkkjjiiiiiihhhgfedccbbbbccbbbbaaa999888777666655554444333332223321',
  '2222ssrnjggggknnoppppqrrrrrsrrrrrssssssrrpnlkkjjjjjiiiiiiiiihhhhhggfedccbbbbbaaaaaaaaa999999999888888777766544',
  '2222srsrlgggghnnooooopqqrrrrrrqqrrrrrrrrrpnlkkkjjjjjjjjjiiiiiiiiiiiihhhhhhhhhhhhhhhhggffedcccbbbaaa99998877765',
  '2222srrrkgggghmnnnnnopqrrrrrrqqqqrqqqrrqqpnlkkjjjjjjjjjjjjjjjiiiiiiiiiiiiiiihhhhhhggedcccbbbbbbaaaa99998888776',
  '2222rrqqngggghlmmmmnoprrrrrrqqppqqqppqqqonmkiiihhhhhhhhhhhhhggggggffeeeeedddcccbbbaaaa999888877777666666666555403',
  '2222qrqpomhggghkkkmnoqrrrrrrrppopppoopppnnljfecbbbbaaaaaaa999999888877777777776666555554444333332210000000000003',
  '2222nqrqnggggghijkmnpqrrrrrrqpooooonnooonlkhbaa988877777666666655555444433333210000000000000000000000000000000035',
  '2222knoqohhggghgikmnoqqrqqrrqponoonnmnonmjic988766655554444333332222110000000000000000000000013332',
  '2222cdgnnmlhggghijmnooppqqqqponmnnnmimnmjhea76554443333221',
  '2222ccgnjkmghgghhhkmnnooppqqponmmmkifjlgdca85543332221',
  '2222bclighkhhggggghjkmnoopppponmmhfecccbb9864331',
  '2222bceffghhgggggghhkmnnooppoonnmgcbbbba98642',
  '2222bccefghgggfffgggilmnnoooonnmlfbaa9997643',
  '2222bccefggggffffffggjmnnnnnnnnmjdba98876431',
  '2222bcceffggggfeeeefghimmnnnnnnmjebba976543',
  '2222bcdeffghgggfgggffggimmnnmmmlifcba976532',
  '2222bcdeggghghhghihgffghlmmmmmkjgfdca997532',
  '2222bcdfhjlnjghnnnlhgfgghlmmlkigfedcbbb974',
  '2222cchhmrrpjrnrponhgffgghkkjhhgfeededca74',
  '2222cmmnorrrrqppnmjhgggfgghhhhhggihjkiea74',
  '2222loqqqrqrqommkihhhhggggghhhhhjlllmjea752',
  '2222jnpppqqrqonmqrprqplhgggggghhjmmmmmgb852',
  '2222lnnoppqrppqrtuuwwvsohggggghhkmmmlmfb852',
  '2222mmnopqqqqqqstuvxxwtphhgggghhkmmmlmfb852',
  '2222nmoppqqqqqqstuvyyxuqihhhhghhkmmmmmfb962',
  '2222onoppqqrqrrsuvwzAyvqkhhhhhhhkmmmmleb962',
  '2222popppqrrqrrsuvwzBzxrmhhhhhhhkmmmmjec963',
  '2222poqqqqrrrrstuwxACBysohhhhhhhkmmmmifd963',
  '2222qpqqqqrrrsstvxyBDCzupjhhhhhhkmnmmigda64',
  '2222rprqqrrrrstuvxzCEDAvqmjhhhhhkmnmmjhea75',
  '2222rqrrrrsrssuuwyADFEBwsomihhhhkmnnmliea85',
  '2222rrrrrrssstuvwzBEGFCxuqomhhhhkmnnmmjfb86',
  '2222rrsrrrssttuvxACEHGEywsqnhhhhkmnnnmkfba63',
  '2222qssssssstuvwzBDFHHFzxurohhhhkmnnnmlgcb73',
  '2222qtsssssttuvxADEGIHGAywsphhhhkmnnnmlhcc74',
  '2222qttsssstuuvxADFHIHHAzwsphhhhkmnnnmmhdc84',
  '2222qttsssstuuwyBEFHIIHAzxtphhhhkmnnnmmidc840000001',
  '2222rtttssttuvwyBEGHJIHBAxtphhhhkmnnnnmied8500001121',
  '2222rttttsttuvwzCEGHJIHBAxtphhhhkmnnnnmied9500002331',
  '2222rttttsttuvwzCFGHJIHBByuphhhhkmnnnnmied9510002331',
  '2222rtttttttuvxzDFGIJJHCByuphhhhlmnnnnmjfe9630003332',
  '2222rutttttuvvxADGHIJJHCByuphhhhlmnnnnmjfea631002221',
  '2222ruuttttuvvxAEGHIKJHDCzuphhhilmnnnnmjgea643',
  '2222ruuttttuvwyBEGHIKJHDCzvphhhimmnnnnmjhfa743',
  '2222ruuutttuvwyBFGHJKKIDDzvphhhjmmnonnmjhfb7541',
  '2222suuuttuuvwyCFHIJKKIEDzvohhhjmnnonnmjifb7642',
  '2222suuuutuuvwzCGHIJLKIEEAvohhhkmnnonnmjigb8653',
  '2222suuuutuuwxzDGHIJLKIFEAvohhhlmnnonnmjjgc876422222222',
  '2222suuuutuvwxADGHIKLLIFFAvohhhlmnnoonmjjhc887544444433',
  '2222suvuutuvwyADGIJKLLJGFBvnhhhmmnnoonmkkhd987654444444322221',
  '2222suvuutuvwyAEHIJKMLJGGBvnhhhmmnnoonmklid9876555444444433332221000000000000000000122',
  '2222suvvuuvvwzBEHIJKMLJGGBvnhhhmmnooonmklje9876655555554444433332000000000000000000233',
  '2222suvvuuvvxzBEHIJLMMKHHCvmhhhmnnooonmklje9876655555555555444333333233222100012000001',
  '2222suvvuuvvxACFHJKLMMKHHCwmhhimnnooonmlmkfa87665555555555555444444444443333333321',
  '2222suvvuuvvxACFHJKLMMKHHDwmhhimnnooonmlmkfa98765555555555555554555555544444454431',
  '2222suvvuuvvxBCFHJKLNMKHIDwlhhimnnooonmlmlga987666555555555555555666666655558a854310000232',
  '2222suwvuuvwyBDGIJKMNMLHIDwlhhimnnooonnmmlgaa9776666555555555566678888888878cfc8543332',
  '2222suwvuuvwyCDGIJLMNNLIIExlhhimnnooonnmmmhbba877666665555565667899aaaabbbbcfiga654433',
  '2222suwvuuwwyCEGIKLMNNLIJExmhhimnnooonnmmmhbcba87777766656666789abbbcdefghhhjljfa75443',
  '2222suwvuvwwyDEHIKLMNNMIJExmhhimnnooonnmmmicdca9888777666666789bccddfgijklllmmlhc96543',
  '2222suwvuvwwzDEHIKLNONMJJFynhiimnnoooonmmmjcddba8888877767778acdeffgikmnoooonnlid9654333333',
  '2222suwvuvwwzEFHJKMNOOMJJFyohiimnooooonmmmkdedca998888877789bdfghijkmnooppoonnlhd9755443333',
  '2222ruwvuvwxzEFHJKMNOOMJKGyphjimnooooonnmmleigebaa988888889begijklmnoppppppoonlhda987654333',
  '2222ruwvuvwxzEGIJLMNOONKKGzrhjjmnooooonnnmlfnkgdcba9999999bdgikmnnoppqqqqppoonlifdccb8654333322',
  '2222ruwvuvwxAFGIJLMNPONKKHzshkjmnooooonnnmmfonifdcbbaaaaaacehkmnoppqqqqqqqpponmkigfeca754443322332',
  '2222rtwvuvwyAFGIKLMOPPNLLHzshkkmnooooonnnmmgpplifeddcbbcbbdfilnppqqqqqqqqqpponnmljhfdb8654443333331',
  '2222rtwwuvxyAFGIKLNOPPOLLHAthllmnooooonnnmmgppmlhgfeeddeddefjmopqqqqqqqqqqqponnmljihfda765443333332',
  '2222qswwvvxyAGHIKMNOPPOMMIAuhlmmnooooonnnmmgppookjihgggggffgjmoqqqqqqqqqqqqpoonnmkjihfc965544433332',
  '2222qrwwvvwzBGHJKMNOPPOMMIBvhlmmnoopoonnnmmgppppnmljijjjjihhjmoqqqqqqqqqqqqpooonmlkkjiea7554444332',
  '2222prwwvvwzBGHJLMNOQQONNIBvhlmmnoopoonnnmmfqpppoonlllllmljijmoqqqqqqqqqqqqppoonmllllkgc8654444332',
  '2222oqwwvvwzBHHJLMOPQQPNNJCwhlmnnoopoonnnmmfqppqqppnnoononlkknpqqqqqqqqqqqqppoonmmmmmlie9654443222',
  '2222npvwvvwzCHIJLMOPQQPONJDwhlmnnoopoonnnmmeqqpqqqqpppppponmlnpqqqqqqqqqqqqqpoonmmmmmliea654433',
  '2222novxvvwzCHIKLNOPRRPOOJDwhlmnnoopoonnnmmeqqqqrrqqqqqqqppolnpqqqqqqqqqqqqqppoonmmmmlid8554333',
  '2222mouxvvwzCIIKLNOPRRQPOJExhlnnooopoonnnmmeqqqqqqqqqqqqqqqpnopqqqqqqqqqqqqqppoonnmmmljc75544331122',
  '2222lnuxwvwzCIJKMNOPSSQPPJEwilmnooppoonnnmmdqqqqqqqqqqqqqqqpopqqqqqqqqqqqqqqqpoonnmmmljc65544333344',
  '2222lntxwvwzDIJKMNPQSSRQPJFwilmnooppoonnmmmdqqqqqqqqqqqqqqqqppqqqqqqqqqqqqqqqpoonnmllljc64443332122',
  '2222knsxwvwzDIJLMNPQTTRQQJGvjkmnooppoonmmmmdqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpooonnlkihfa64443221',
  '2222kmrxwvwzDIJLMOPQTTRQQJGvjkmnooppoonmmmmdqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpooonmkigdb75433322',
  '2222jmqwwvwzDIKLNOPRUUSRQJGukjmnooppoonmmmmdrqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqponnnnljheb8543332221',
  '2222imqwxvwADIKLNOQRUUSRRKHukjmnoopponnmmmmdrrrqrrrrqqqqqqqqqqqqqqqqqqqqqqppnnnnnlkifa654331112222',
  '2222impvxwwADIKLNOQSUVTRRKHuljmnoopponnmmmmcrrrrrrrrqqqqqqqqqqqqqqqqqqqqqqponmmmmlkie8544330002333',
  '2222hmpuywwADILLNPQTVVTSRKHvljmnoopponnmmmmcrrrrrrrrqqqqqqqqqqqqqqqqqqqqqponmlllkjifb6543330001111',
  '2222gmpuywwADILLNPQTVWUSRLHvljmnoopponnmmmmcrrrrrrrrqqqqqqqqqqqqqqqqqqqqponmkjihgfeb7544332',
  '2222gmptywwADILLOPRUWWUTRLIvmjmnoopponmlmmmcrrrrrrrrqqqqqqqqqqqqqqqqqppppomkihebba86544111122',
  '2222gmqtywwAEILLOPRUWXVURMIvmjmooopponmlmmmcrrrrrrrqqqqqqqqqqqqqqpponnnnnmkigea87755433',
  '2222gmqsxxwAEIMMOPRVXXWURMIvmjmooopponmlmmmcrrrrrrqqqqqqqqqqqqqqpomkjiijjigfdb865444333',
  '2222gmqsxxwBEIMMOQSVXYWVRMHvnknooopponmlmmmcrrrrrrrrrrrrqqqqqqqpoligeddeeedca875443331',
  '2222fmqswywBFIMMPQSWYYXWRNHwnknooopponmlmmlcrrrrrrrrrrrrqqqqqqqpoliecbabbba98765431',
  '2222fmqtwyxBFINMPQSWYZXWSNHwnjnooppponmklmlbrrrrrrrrrrrqqqqqqqqppmieba9998876554331',
  '2222fnrtvzxCFINMPRTXZZYXSNGwnjnooppponmklmlbrrrrrrrrrrqqqqqqqqqppokfb9988776554431',
  '2222enruvzyCGJNNPRTXZ-YXSNGwojnooppponmkllkbrrrrrrrrrrqqqqqqqqqqpomieb987765544331',
  '2222enruvzyDGJNNQSUX--ZYTMFwojnooppponmkklkbrrrrrrrrrqqqqqqqqqqqponlhda8766544331000002',
  '2222enrvvzzDHJONQTUX-_ZYTMFwojnooppponmkkkjbrrrrrrrqqqqqqqqqqqqqppomkgc976554410000000000000002',
  '2222enrvuzzDHKOOQTVX__-ZTMFxpjnnoppponmkjkjbrrrrqqqqqqqqqqqqqqqqppnmkiea76544310000000000000002',
  '2222dnswuyzEIKOOQUVX__-ZTMExpjnnoppponmkjjibrrrrqqqqqqqqqqqqqqqqppnmkjgd8554331',
  '2222dmswuyAEILOOQUWX!!_-TLExpknnoppponmkijicrrrqppppppqqqqqqqqqqqponmljhb64431',
  '2222dmrwvyAEJLOOQVWY!!_-TLExqkmnoppponmkiihcrrrpoooooopppqqqqqqqpppoonljd74331',
  '2222clrwvyBEJMOPQWXY$$_-TLExqkmnoppponmlhihcqqqommmmmnoopppppppppppponlid72',
  '2222ckqwvyBEKMPPQWYY$$!-TKEyqlmnoppponmlhhgcoppmlllklmnnoonmmlmnnnooonlha62',
  '2222cjpwvyBFKNPPQXYZ%%!-TKEyrlmnoppponmlhhgcmnnljjjjlmmmnlkjiijjkklmmjg902311',
  '2222cjpwvyBFLOPQQXZ-%%$_TJEyrlmnoppponmlggfcjlljhiijklllljhgffffffggg90002552',
  '2222ciowwyBFLOPQRYZ-&%$-TIEysmmnoppponmlggfbhjjhgghijllkjgedddbaaaaa960002452',
  '2222chnwwyCFLPPQRY-_&&%-TIEysmmnoppponnmgfebfhhfffghikkjigdccb8665554311123431',
  '2222chmwwyCGMPQRSY-!&&%-THEytmmnopqponnmgfdadfedeefghiiiigdba97544333333333452',
  '2222cgmwwyCGMQQRSZ_$((%-TGEztnmnopqponnmgedabdccddeegghhhgda975333333332223342',
  '2222chlwxyCGMQQRTZ_$((&-TGEztnlnopqponnmgec99aaabccdeffggfc9864333333331013331',
  '2222cjkwxzCGMQRSU-!%))&-TFEztnlnopqponnmgdb8887799abcddeeeb9864332111111013333222',
  '2222ckkvxzCGNQRSU-$&))&-TFDzunlnopqponnmgda766556789abcccca87543110000000133345531',
  '2222clkvyzCHNQRSV-$(*)&-TFDzunlnopqponnmfd9654444566899aaa987542000000000133456531',
  '2222cmkvyzDHNRRTV-%(+*&-SEDzuolnopqponnmfc85223333445678998876430000000001333322221',
  '2222bomtyAEIORTVY!(,.,(!NDzxtonnopqpoonjb7000133444444444333344444433333333344443333221',
  '2222bsvxzCFJORSUXZ$,+)(!LCzvtrpopqqpoml6',
  '2222bdxyADFJMOPSSVX-%$!!YECCwurqrrqonj9',
  '2222abcpzDFIIKNOPTTVZYWPNIEBxvtssrponl2',
  '22229aabyBDEFJJLORQQTSQOJFDBxvutsqponi',
  '222289abwyBDFFHKMNMMNNLKHDAAxwwusqonmg1',
  '2222689abwBDDEFHIIIIIHIFEzwzyxwtrpnlgb2',
  '2222578abczBCDEFFFFFFEECAwwyyxvtrpnjd4',
  '22224679adxzBCCCDDEEDDCzwwwwxwusqpnjd',
  '22224578abnxzyxBCCCDCCAywwvwwwusqrqpe',
  '222235688actywwyzABCCBAyxwwvvvtrqrrsf05',
  '2222346678bqxvxzAABCBAzzyxwvttsqqqpj8',
  '2222244567aqtvBBCCCCBAyxxwwvusrqonmd6',
  '2222033348bppxAAzzACBzyxvuuvutrqonlc4',
  '2222000058ckmvwvvuzBAyxwuttuutrqonlc5',
  '2222000048chjnmkmrxyxvvvtsssttsqpnlc5',
  '2222030259ddcdehgmqssrstsrqrsssrpond6',
  '22220503699ba8acbdjjlnoprqppqrsrqonf7',
].map(row => Array.from(row, c => '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_!$%&()*+,./:;<=>?@[]^{}|'.indexOf(c)))
