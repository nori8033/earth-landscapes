// Approach to the visitors' gallery. Local +Z points northeast from the
// centre of the telescope. Convert plant coordinates separately from the mesh.
export default function palomar({ T, shape, box, ring, tree, random, startSection }) {
  const a = (130.5 * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  const ox = -33.72,
    oz = 33.95
  const end = startSection(ox, oz, a)
  const ex = -ox * c + oz * s,
    ez = -oz * c - ox * s
  const { sin, cos, hypot, min, max, abs, floor } = Math
  const mix = (x, y, t) => x + (y - x) * t
  const clamp = (t) => max(0, min(1, t))
  const tau = 2 * Math.PI
  // USGS 3DEP bare earth, decimetres above 1694 m at 15 m spacing.
  // The concrete apron, cut around the approach and steps are below DEM resolution.
  const heights = [
    [
      -100, -97, -102, -105, -99, -89, -83, -70, -55, -39, -41, -51, -59, -49, -39, -36, -29, -27, -32, -23,
      -5,
    ],
    [-78, -83, -90, -94, -87, -76, -65, -49, -39, -28, -25, -33, -38, -35, -22, -13, -10, -9, -9, -6, 6],
    [-57, -70, -79, -79, -69, -57, -44, -38, -24, -12, -13, -14, -14, -16, 1, 18, 17, 13, 13, 20, 29],
    [-40, -57, -66, -63, -50, -29, -8, -1, -4, 1, 1, 4, 7, 6, 17, 33, 38, 36, 35, 43, 48],
    [-25, -42, -49, -43, -17, 12, 27, 29, 26, 22, 16, 17, 19, 20, 31, 44, 55, 56, 54, 56, 56],
    [-5, -18, -23, -13, 16, 33, 39, 39, 37, 35, 31, 28, 33, 40, 55, 67, 68, 59, 53, 51, 47],
    [18, 8, 9, 23, 35, 41, 48, 47, 44, 39, 38, 35, 41, 51, 62, 68, 62, 48, 34, 30, 24],
    [29, 24, 25, 31, 39, 42, 46, 49, 48, 41, 39, 34, 34, 41, 42, 40, 31, 22, 13, 6, -1],
    [29, 21, 18, 23, 30, 37, 46, 48, 43, 37, 32, 27, 24, 23, 20, 16, 9, 0, -12, -22, -30],
    [13, 7, 3, 4, 9, 16, 23, 23, 24, 20, 15, 10, 9, 11, 4, -4, -11, -21, -32, -46, -55],
    [-8, -10, -12, -10, -7, -4, 0, 3, 3, 1, -1, -4, -6, -4, -10, -19, -27, -36, -49, -64, -73],
    [-24, -24, -26, -25, -23, -21, -18, -15, -13, -13, -15, -16, -17, -16, -20, -29, -37, -47, -60, -75, -87],
    [-38, -36, -38, -39, -38, -35, -33, -32, -30, -30, -31, -29, -28, -26, -29, -38, -47, -57, -70, -84, -97],
    [
      -51, -51, -51, -50, -49, -48, -47, -46, -44, -43, -42, -41, -39, -34, -36, -45, -54, -66, -78, -90,
      -103,
    ],
    [
      -63, -63, -62, -59, -58, -59, -57, -57, -58, -54, -49, -45, -43, -39, -41, -47, -55, -67, -80, -93,
      -106,
    ],
    [
      -75, -73, -71, -68, -68, -68, -67, -64, -63, -62, -53, -46, -42, -39, -40, -43, -52, -64, -77, -90,
      -104,
    ],
    [
      -86, -83, -80, -78, -77, -76, -75, -72, -70, -64, -52, -46, -44, -41, -41, -44, -54, -63, -74, -87,
      -101,
    ],
    [
      -98, -93, -88, -87, -84, -83, -80, -76, -71, -66, -58, -53, -50, -47, -47, -53, -62, -67, -76, -89,
      -106,
    ],
    [
      -107, -101, -98, -95, -91, -87, -82, -76, -72, -68, -64, -61, -59, -58, -61, -66, -74, -81, -89, -98,
      -114,
    ],
    [
      -114, -106, -99, -96, -91, -86, -82, -77, -74, -71, -71, -70, -72, -74, -78, -83, -88, -96, -104, -115,
      -128,
    ],
    [
      -106, -100, -95, -91, -86, -81, -78, -75, -74, -75, -77, -80, -84, -89, -93, -99, -106, -115, -125,
      -132, -142,
    ],
  ]
  function elevation(x, z) {
    const u = clamp((x + 100) / 300) * 20,
      v = clamp((z + 100) / 300) * 20
    const i = min(19, floor(u)),
      j = min(19, floor(v))
    const at = (row) => mix(heights[row][i], heights[row][i + 1], u - i)
    return mix(at(j), at(j + 1), v - j) * 0.1 - 0.53
  }
  function grade(x, z) {
    const ramp = (0.42 * (ez - z)) / (ez - 33.4)
    const apron = 3.52 - clamp((z - 21) / 12.4) * 3.1
    const terrain = mix(apron, elevation(x, z), clamp((hypot(x, z) - 22) / 15))
    const bank = mix(apron, ramp, clamp((z - 32) / 1.4))
    return mix(terrain, bank, clamp((9 - abs(x)) / 5) * clamp((55 - z) / 8) * clamp((z - 14) / 7))
  }
  const triangles = new Map()
  function face(k, ...pts) {
    if (!triangles.has(k)) triangles.set(k, [])
    const arr = triangles.get(k)
    for (let i = 1; i < pts.length - 1; i++) arr.push(...pts[0], ...pts[i], ...pts[i + 1])
  }
  const walk = new T.CatmullRomCurve3(
    [
      [0, 33.37, 2.43],
      [0.08, 38.6, 2.28],
      [1.43, 44, 1.69],
      [ex, ez, 1.28],
      [11.4, 54, 1.18],
      [26, 63, 1.18],
      [45, 70, 1.18],
      [67, 73, 1.18],
      [93, 69, 1.18],
      [125, 61, 1.18],
      [178, 46, 1.18],
      [245, 27, 1.18],
      [265, 21, 1.18],
      [287, 11, 1.18],
    ].map(([x, z, w]) => new T.Vector3(x, w, z)),
  )
  const points = walk.getSpacedPoints(550)
  const path = points.map((p, i) => {
    const n = points[min(points.length - 1, i + 1)]
      .clone()
      .sub(points[max(0, i - 1)])
      .normalize()
    const y = mix((0.42 * (ez - p.z)) / (ez - 33.4), elevation(p.x, p.z), clamp((p.x - ex) / 10))
    return { x: p.x, z: p.z, w: p.y, y, dx: n.z, dz: -n.x }
  })
  function nearest(x, z) {
    let best = Infinity,
      p
    for (const q of path) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2
      if (d < best) {
        best = d
        p = q
      }
    }
    return [Math.sqrt(best) - p.w, p]
  }
  function sample(x, z) {
    const [d, p] = nearest(x, z)
    const rough =
      sin(x * 1.62 + z * 0.7) * 0.028 + sin(z * 2 + x * 0.15) * 0.023 + sin(x * 0.46 - z * 0.27) * 0.058
    const slope = grade(x, z) + rough
    return mix(p.y - 0.036, slope, clamp((d - 0.27) / 2.8))
  }
  // Fine spacing near the eye for the drainage swales at the stone kerbs.
  const axis = [-225, -155, -125, -100, -85, -70, -55, -40, -32, -26, -20]
  for (let i = -17; i <= 17; i++) axis.push(i)
  axis.push(
    20,
    23,
    27,
    32,
    38,
    46,
    55,
    65,
    75,
    85,
    100,
    115,
    130,
    145,
    160,
    175,
    190,
    210,
    240,
    265,
    290,
    315,
    340,
  )
  const rows = axis.map((dz) =>
    axis.map((dx) => {
      const x = ex + dx,
        z = ez + dz
      return [x, sample(x, z), z]
    }),
  )
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < axis.length; i++)
      face('clay', rows[j - 1][i - 1], rows[j][i - 1], rows[j][i], rows[j - 1][i])
  // Interpolate the rendered triangle at each root or piece of gravel.
  function cell(v) {
    const i = max(0, axis.findIndex((k) => k > v) - 1)
    return [i, clamp((v - axis[i]) / (axis[i + 1] - axis[i]))]
  }
  function ground(x, z) {
    const [i, u] = cell(x - ex),
      [j, v] = cell(z - ez)
    const low = rows[j][i][1],
      high = rows[j + 1][i + 1][1]
    return (
      low * (1 - max(u, v)) + high * min(u, v) + abs(v - u) * (v > u ? rows[j + 1][i][1] : rows[j][i + 1][1])
    )
  }
  // The granite edging is made from individual dressed blocks of varying width.
  function edge(p, side, d = 0, h = 0) {
    const r = side * (p.w + d)
    return [p.x + p.dx * r, p.y + h, p.z + p.dz * r]
  }
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1],
      q = path[i]
    face('505357', edge(p, -1), edge(q, -1), edge(q, 1), edge(p, 1))
    for (const side of [-1, 1]) {
      const w = 0.251 + random() * 0.086,
        h = 0.007 + random() * 0.032
      const a = edge(p, side, -0.009, h),
        b = edge(q, side, -0.009, h),
        c = edge(q, side, w, h),
        d = edge(p, side, w, h)
      const k = ['sarsen', 'ab9f91', 'b2a796', 'sarsen'][floor(random() * 4)]
      const top = [a, b, c, d]
      if (side < 0) top.reverse()
      face(k, ...top)
      if (i > 125) continue
      for (let j = 0; j < 4; j++) {
        const u = top[j],
          v = top[(j + 1) % 4]
        const low = (t) => [t[0], t[1] - 0.19, t[2]]
        face(k, v, u, low(u), low(v))
      }
    }
  }
  // At the far end the footpath enters the parking apron behind the woods.
  const lot = path[path.length - 1]
  box('505357', lot.x + 18, lot.y - 0.19, lot.z - 5, 45, 0.42, 42, 0.33)
  // Narrow transverse cracks in the asphalt, with offsets at the joints.
  for (const index of [4, 11, 17, 24, 28, 39, 52, 63, 77]) {
    const p = path[index]
    let last = edge(p, -1, 0, 0.004)
    for (let j = 1; j <= 13; j++) {
      const r = ((2 * j) / 13 - 1) * p.w,
        d = 0.039 * sin(j * index) + 0.023 * sin(1.3 * j)
      const point = [p.x + p.dx * r - d * p.dz, p.y + 0.004, p.z + p.dz * r + d * p.dx]
      const offset = (t) => [t[0] - 0.013 * p.dz, t[1], t[2] + 0.013 * p.dx]
      face('373839', last, offset(last), offset(point), point)
      last = point
    }
  }
  // Dry grass tufts, leaf litter and scattered gravel on the shoulders.
  for (let i = 0; i < 6300; i++) {
    const r = 2 + random() ** 1.6 * 22,
      t = random() * tau
    const x = ex + r * sin(t),
      z = ez + r * cos(t)
    const [d] = nearest(x, z)
    if (d < 0.33 || (z < 33.5 && abs(x) < 3.8)) continue
    const y = ground(x, z) + 0.006
    const w = 0.014 + random() * 0.055
    if (i % 3 === 0) {
      for (let j = 0; j < 4; j++) {
        const dx = (random() - 0.5) * 0.14,
          dz = (random() - 0.5) * 0.14
        face(
          j % 2 ? 'aa914b' : 'bca668',
          [x + dx, y - 0.098, z + dz],
          [x + dx + 0.035, y - 0.09, z + dz - 0.024],
          [x + dx * 2.5, y + w * (1 + random()), z + dz * 2],
        )
      }
    } else {
      const k = ['968266', 'c7b9a7', 'aa914b', 'b2a796'][i % 4]
      const dx = w * cos(t * 31),
        dz = w * sin(t * 31)
      face(
        k,
        [x - dx, y - 0.014, z - dz],
        [x - 0.47 * dz, y + 0.018, z + 0.47 * dx],
        [x + dx, y - 0.008, z + dz],
        [x + 0.31 * dz, y + 0.013, z - 0.31 * dx],
      )
    }
  }
  function plant(x, z, h, type = 0, close = true, sink = 0) {
    tree(ox + c * x + s * z, oz + c * z - s * x, h, close, type === 1, type === 2, ground(x, z) - sink)
  }
  // Manzanita by the steps, black oaks in the clearing, pines along the path.
  for (const [x, z, h, k] of [
    [6.64, 32, 4.25, 2],
    [7.78, 31.8, 4, 2],
    [10.3, 31.1, 3.45, 2],
    [-8.25, 26.4, 2.25, 2],
    [-12, 26, 2.7, 2],
    [20, 26, 4.7, 2],
    [34, 22, 8, 2],
    [-22, 22, 8, 2],
    [11, 46.65, 6.3, 1],
    [11.5, 47.4, 6.6, 1],
    [10.1, 44.8, 3.1, 2],
    [-1.25, 51.6, 12.7, 0],
    [-3, 53.4, 9.8, 1],
    [-5.5, 55.3, 12.4, 1],
    [2.5, 57, 13.1, 1],
    [-2.6, 49, 1.43, 2],
    [-2.8, 46.8, 1.2, 2],
    [-4.3, 46.9, 2.2, 2],
    [16, 44, 11, 1],
    [27, 40, 10, 2],
    [22, 48, 8, 1],
    [30, 47, 10, 1],
    [-9, 48.4, 7, 1],
    [-12, 46, 8, 1],
    [-20, 50, 13, 1],
    [-17, 43, 6, 2],
    [7.1, 59, 7.6, 1],
    [9.5, 61, 12.9, 1],
    [11.3, 63, 11, 1],
    [17.4, 64.4, 13, 1],
    [35, 86, 13, 1],
    [48, 97, 14, 1],
    [16, 49.4, 9, 0],
    [23, 53, 9, 0],
    [30, 54, 10, 0],
    [35, 57, 9, 0],
    [27, 72, 12, 1],
    [37, 77, 16, 1],
    [43, 81, 13, 1],
    [45, 61, 11, 1],
    [59, 61, 12, 1],
    [30, 31, 8, 2],
    [26, 37, 12, 0],
    [-24, 40, 9, 2],
    [-30, 36, 8, 1],
  ])
    plant(x, z, h, k)
  for (let i = 0; i < 96; i++) {
    const t = random() * tau,
      r = 40 + random() * 100
    const x = ex + r * cos(t),
      z = ez + r * sin(t)
    if (hypot(x, z) < 35 || nearest(x, z)[0] < 4 || (x > 5 && x < 100 && z > 15 && z < 54)) continue
    plant(x, z, 5 + random() * 10, 0, false)
  }
  // Sink overlapping short crowns into the slope to get broad, low scrub
  // with the same leaf sprays and shadow gaps as the tree line above.
  function scrub(x, z, r, h, count = 1) {
    for (let i = 0; i < count; i++) {
      const t = i * 2.4,
        spread = r * Math.sqrt(i / count) * 0.79
      const u = x + spread * cos(t),
        v = z + spread * sin(t)
      const height = r * (count === 1 ? 2.45 : 1.29) + 0.38 * h
      plant(u, v, height, 0, false, height - h * (1 - (0.35 * spread) / r))
    }
  }
  for (const [x, z, r, h] of [
    [-5.9, 34.5, 2.12, 1.48],
    [-7.6, 33.8, 1.41, 1.19],
    [-2.9, 48.8, 2.28, 1.07],
    [-1.73, 48, 1.64, 0.87],
    [-3.8, 49.7, 1.92, 1.13],
    [6.68, 35.7, 1.07, 0.76],
    [10.4, 33, 1.98, 1.31],
    [12.6, 35.8, 1.46, 0.74],
    [11.8, 44.8, 1.79, 1.26],
    [10.6, 46.2, 1.39, 1.76],
    [9.1, 45.1, 1.21, 0.93],
    [-4.9, 53.1, 2.18, 1.57],
  ])
    scrub(x, z, r, h, 5)
  for (let i = 0; i < 102; i++) {
    const t = random() * tau,
      r = 19 + random() * 22
    const x = ex + r * cos(t),
      z = ez + r * sin(t)
    if (
      nearest(x, z)[0] < 2.6 ||
      hypot(x, z) < 26 ||
      (x > -7 && x < 10 && z < ez) ||
      (x > 9 && x < 35 && z < 40)
    )
      continue
    scrub(x, z, 1.5 + random() * 2.1, 1.25 + random() * 2.5)
  }
  // Broken second line of evergreen scrub downhill, below the tree canopy.
  for (let i = 0; i < 78; i++) {
    const t = (tau * i) / 78,
      r = 50 + random() * 9
    const x = ex + r * cos(t),
      z = ez + r * sin(t)
    if (hypot(x, z) < 27 || nearest(x, z)[0] < 5) continue
    scrub(x, z, 3 + random() * 2, 3 + random() * 3)
  }
  scrub(11.77, 48.8, 1.14, 1.35, 3)
  scrub(3.2, 55.8, 1.93, 1.03, 3)
  scrub(4.95, 56.7, 1.1, 0.61, 2)
  // Pale branch tips and last season's red leaves on the manzanitas.
  // Set each fan on the sampled slope so the lower shoots meet the soil.
  let twigSeed = 37526
  const dry = () => (twigSeed = Math.imul(twigSeed,16807) >>> 0) / 4294967296
  for(const [cx,cz,r,h] of [[-5.91,34.37,2.15,1.36],[-2.8,48.8,2.12,1.23],[-1.68,48,1.67,1.12],[6.76,35.61,1.18,.68],[10.43,33.13,1.91,1.16],[11.3,46.66,1.66,1.41]]){
    for(let j=0;j<115;j++){
      const a=j*2.4,u=.44+.55*dry(),x=cx+cos(a)*u*r,z=cz+sin(a)*u*r
      if(nearest(x,z)[0]<.38)continue
      const y=ground(x,z)-.042,H=h*(1.17-.48*u*u)*(.72+dry()*.52)
      const tx=x+.18*cos(a),tz=z+.18*sin(a)
      face('76583b',[x-.011,y,z],[x+.011,y,z],[tx,y+H,tz])
      face('856946',[x,y,z+.011],[x,y,z-.011],[tx,y+H,tz])
      for(let i=0;i<5;i++){
        const t=a+2.4*i,L=.07+.102*dry(),X=tx-.18*i*.077*cos(a),Z=tz-.18*i*.077*sin(a),Y=y+H*(1-i*.077)
        const tip=[X+L*cos(t),Y+.104*dry(),Z+L*sin(t)]
        const left=[X-.027*sin(t),Y,Z+.027*cos(t)],right=[X+.027*sin(t),Y,Z-.027*cos(t)]
        const k=['97713b','79752d','9b633b','b89a57'][i%4]
        face(k,left,tip,right)
        face(k,right,tip,left)
      }
    }
  }
  // Shoulder stones along the north path are set in broken, uncut margins.
  for(let i=3;i<92;i++){
    const p=path[i]
    for(const side of [-1,1]){
      const w=.045+dry()*.078
      const [x,,z]=edge(p,side,.295+dry()*.081)
      const y=ground(x,z)-.014
      const A=[x-w,y,z],B=[x,y,z+w],C=[x+w,y,z],D=[x,y,z-w]
      const top=[x+w*.25,y+w*.64,z+w*.25]
      face('ab9f91',A,B,top)
      face('b2a796',B,C,top)
      face('968266',C,D,top)
      face('ab9f91',D,A,top)
    }
  }
  // Hooded, green litter bin beside the northward bend.
  const bx = 12.55,
    bz = 52.38,
    by = ground(bx, bz)
  function drum(k, y, h, r, r2 = r) {
    ring(k, bx, by + y, bz, r, h, r2, 32)
  }
  drum('184539', -0.075, 0.83, 0.318)
  for (const y of [0.04, 0.31, 0.69, 0.754]) drum('235347', y, 0.033, 0.333)
  drum('182921', 0.76, 0.25, 0.297)
  for (let i = 0; i < 6; i++) {
    const t = (i * tau) / 6
    box('235347', bx + 0.3 * sin(t), by + 0.89, bz + 0.3 * cos(t), 0.079, 0.28, 0.056, t)
  }
  drum('184539', 1.01, 0.044, 0.34)
  drum('235347', 1.054, 0.119, 0.337, 0.21)
  drum('184539', 1.173, 0.016, 0.21)
  for (let j = 0; j < 24; j++) {
    const t = (j * tau) / 24
    box('235347', bx + 0.318 * sin(t), by + 0.392, bz + 0.318 * cos(t), 0.007, 0.654, 0.006, t)
    if (j % 4 === 0)
      box('747981', bx + 0.328 * sin(t), by + 0.768, bz + 0.328 * cos(t), 0.018, 0.018, 0.015, t)
  }

  for (const [key, vertices] of triangles) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    shape(key, geo, 0, 0, 0)
  }
  end()
}
