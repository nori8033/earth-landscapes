import { nursery } from '../../../../../garden.mjs'
// Jaipur observatory enclosure. Metres east and south of the viewing point.
// Paths, walls and dial centres follow OpenStreetMap, with garden details
// and the unmarked instruments placed from aerial and ground photographs.
export default function jaipur({ T, box, ring, shape, tree, startSection, random }) {
  const { sin, cos, PI, atan2, hypot } = Math
  const tau = PI * 2
  const ochre = 'dfb165',
    cream = 'f0d293',
    trim = 'fae9cb',
    marble = 'e7dfce',
    red = '974f3e',
    paving = 'c39c84',
    shade = '855636',
    dark = '392d2b',
    iron = '343331',
    brass = 'c79948',
    peach = 'bc7859'
  const cube = new T.BoxGeometry()
  function bar(k, a, b, w, d = w) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a))
    const len = axis.length()
    // Scale along the longitudinal axis before rotation.
    const beam = cube.clone().scale(w, len, d)
    beam.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    shape(k, beam, ...a.map((v, i) => (v + b[i]) / 2))
  }
  function solid(k, points, depth, x = 0, y = 0, z = 0, tilt = 0, turn = 0) {
    const face = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)))
    const g = depth
      ? new T.ExtrudeGeometry(face, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
      : new T.ShapeGeometry(face)
    shape(k, g.rotateX(tilt), x, y, z, 1, 1, 1, turn)
  }
  const floor = (k, p, h) =>
    solid(
      k,
      p.map(([x, z]) => [x, -z]),
      0,
      0,
      h,
      0,
      -PI / 2,
    )
  function arch(w, h) {
    return [
      [-w / 2, 0],
      [-w / 2, h - w * 0.35],
      [-w * 0.46, h - w * 0.24],
      [-w * 0.3, h - w * 0.13],
      [0, h],
      [w * 0.3, h - w * 0.13],
      [w * 0.46, h - w * 0.24],
      [w / 2, h - w * 0.35],
      [w / 2, 0],
    ]
  }
  function segment(p, q) {
    const [x, z] = p,
      [X, Z] = q
    return [hypot(X - x, Z - z), startSection((X + x) / 2, (Z + z) / 2, atan2(z - Z, X - x))]
  }
  let seed=37632
  const foliage=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296
  const sprig=nursery(T,shape,foliage)
  function hedge(p, q, h = 0.61) {
    const [w, end] = segment(p, q)
    const near = Math.min(hypot(...p), hypot(...q)) < 12
    box('38542c', 0, h * 0.41, 0, w, h * 0.82, 0.52)
    box('527036', 0, h * 0.54, 0, w, h * 0.67, 0.599)
    const n = Math.ceil(w / (near ? 0.49 : 1.42))
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5 - n / 2) * w) / n
      box(
        '527036',
        x,
        h * 0.59,
        random() * 0.029 - 0.015,
        w / n + 0.035,
        h * (0.7 + random() * 0.12),
        0.54 + random() * 0.062,
      )
    }
    // Clipped outer faces with twig ends projecting over the stone edging.
    const steps=Math.ceil(w/(near?.19:.42))
    for(let i=0;i<steps;i++){
      const x=w*((i+.5)/steps-.5)
      for(const side of [-1,1])sprig(1,x,.026,.242*side,.51,h*(.99+foliage()*.1),side*PI/2+foliage()*.43-.21)
      sprig(0,x,.44*h,0,.56,h*(.61+foliage()*.11),foliage()*PI)
      if(near)for(const side of [-1,1])sprig(7,x,.012,.324*side,.17,.054+foliage()*.05)
    }
    end()
  }
  function lawn(p, clip = true, pierced = false) {
    if(!pierced)floor('grass',p,.012)
    else cutCourt('grass',p,.012)
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]
      const [w, end] = segment(a, b)
      box('ad8165', 0, 0.025, 0, w, 0.085, 0.15)
      end()
      if (clip) hedge(a, b)
    })
  }
  const bowlZ=[-1.9,7.1]
  function cutCourt(key,outline,height){
    const court=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
    for(const z of bowlZ){
      const hole=new T.Path()
      hole.absarc(-21,-z,2.84,0,tau,true)
      court.holes.push(hole)
    }
    shape(key,new T.ShapeGeometry(court,32).rotateX(-PI/2),0,height,0)
  }
  cutCourt(paving,[[-120,-94],[-120,94],[120,94],[120,-94]],0)
  lawn([
    [-7.4, -5.1],
    [-7.4, 3.9],
    [31.9, 3.9],
    [31.9, -5.1],
  ])
  lawn([
    [35.6, -4.9],
    [35.6, 3.3],
    [57.1, 3.2],
    [57.1, -4.9],
  ])
  lawn([
    [-7.8, 9],
    [-7.6, 17.9],
    [-0.3, 17.7],
    [-0.8, 52.3],
    [12.85, 54.8],
    [12.85, 17.6],
    [4.1, 17.6],
    [4, 9],
  ])
  lawn([
    [25, -8.5],
    [32, -8.5],
    [32, -32.6],
    [27.7, -32.6],
    [27.7, -42.6],
    [25, -42.6],
  ])
  lawn(
    [
      [35.2, -32.7],
      [35.6, -8.1],
      [61.5, -8.7],
      [64.5, -34.7],
      [69.5, -33.9],
      [67.9, -16.7],
      [92, -11.2],
      [98, -37.2],
      [71, -44.9],
      [39, -52],
      [39.8, -33.1],
    ],
    false,
  )
  lawn(
    [
      [60, -5],
      [61, 66],
      [73, 69],
      [87, 7],
      [74, 3],
      [75, -2],
    ],
    false,
  )
  lawn([
    [-11, -7.1],
    [-31.7, -7.1],
    [-31.7, 16.5],
    [-11, 16.5],
  ],true,true)
  lawn([
    [-36, -8],
    [-55, -8],
    [-59, 4],
    [-54, 8],
    [-36, 8],
  ])
  lawn([
    [-36, 12],
    [-46, 12],
    [-46, 38],
    [-42, 39],
    [-42, 16],
    [-36, 16],
  ])
  lawn(
    [
      [-49, 40],
      [-50, 11],
      [-55, 11],
      [-60, -8],
      [-88, -8],
      [-101, 27],
    ],
    false,
  )
  lawn([
    [-44, -32],
    [-50, -33],
    [-53, -13],
    [-41, -13],
    [-41, -16],
    [-45, -16],
  ])
  // Borders and the paths between the raised platforms.
  for (const s of [-1, 1]) {
    box(paving, -21 + s * 5.94, 0.031, 2.6, 1.49, 0.05, 19.04)
    box(paving, -21, 0.032, 2.6 + s * 9.62, 12.98, 0.05, 1.48)
  }
  // Red sandstone flagging between the lawns.
  for (let i = -10; i < 10; i++)
    for (let j = 0; j < 4; j++) {
      box(
        ['af7666', 'b77c68', 'b57a63'][Math.floor(random() * 3)],
        i * 1.4,
        0.005,
        4.82 + j * 1.02,
        1.39,
        0.014,
        1.007,
      )
    }
  function bench(x, z, t) {
    const end = startSection(x, z, t)
    const green = '235754'
    for (const a of [-0.76, 0.76]) {
      bar(green, [a, 0.02, 0.31], [a, 0.46, 0.15], 0.055)
      bar(green, [a, 0.02, -0.28], [a, 0.46, -0.15], 0.055)
      bar(green, [a, 0.42, -0.23], [a, 0.92, -0.39], 0.04)
      bar(green, [a, 0.44, 0.15], [a, 0.66, 0.15], 0.035)
      box(green, a, 0.66, -0.07, 0.06, 0.04, 0.48)
      for(const v of [-.28,.31])box(green,a,.025,v,.11,.034,.115)
      shape(green,new T.TorusGeometry(.078,.016,5,16).rotateY(PI/2),a,.575,.057)
      box(green,a,.417,0,.061,.048,.48)
    }
    for (let i = 0; i < 6; i++) {
      box(green, 0, 0.45, i * 0.082 - 0.21, 1.85, 0.045, 0.073)
      box(green, 0, 0.58 + i * 0.061, -0.25 - i * 0.02, 1.85, 0.053, 0.04)
    }
    end()
  }
  for (const x of [7, 11, 24, 28]) bench(x, -4.14, 0)
  for (const z of [-15, -11, 9, 15, 32]) bench(60, z, -PI / 2)

  // The great inscribed circle in the northern observing court.
  box(marble, 9, 0.085, -25.6, 31.8, 0.17, 31.8)
  function annulus(k, x, y, z, r, R, depth, n = 48) {
    const points = []
    for (let i = 0; i <= n; i++) points.push([R * cos((i * tau) / n), R * sin((i * tau) / n)])
    for (let i = n; i >= 0; i--) points.push([r * cos((i * tau) / n), r * sin((i * tau) / n)])
    solid(k, points, depth, x, y, z, PI / 2)
  }
  for (const r of [14.5, 15.05]) annulus(shade, 9, 0.182, -25.6, r, r + 0.075, 0.02, 100)
  for (let i = 0; i < 180; i++) {
    const t = (tau * i) / 180
    box(red, 9 + 14.8 * sin(t), 0.184, -25.6 + 14.8 * cos(t), 0.033, 0.02, i % 5 ? 0.17 : 0.48, t)
  }
  for (let i = 0; i < 2; i++) box(shade, 9, 0.181, -25.6, 0.14, 0.016, 31.6, (i * PI) / 2)
  function railing(p, q, y = 0.04, h = 0.79) {
    const [w, end] = segment(p, q)
    const n = Math.ceil(w / 1.74)
    for (let i = 0; i <= n; i++) {
      const x = w * (i / n - 0.5)
      box(iron, x, y + h / 2, 0, 0.042, h, 0.042)
      ring(brass, x, y + h, 0, 0.046, 0.068, 0.035, 6)
      if (i < n)
        for (let a = 0; a < 3; a++)
          bar(
            iron,
            [x + (a * w) / n / 3, y + h - (a ? 0.17 : 0.06), 0],
            [x + ((a + 1) * w) / n / 3, y + h - (a === 2 ? 0.06 : 0.17), 0],
            0.018,
          )
    }
    end()
  }
  railing([-7, -9.6], [25, -9.6])
  railing([25, -9.6], [25, -41.6])
  railing([-7, -41.6], [25, -41.6])
  railing([-7, -9.6], [-7, -41.6])

  // Jai Prakash: two complementary hemispherical marble grids, set in a raised terrace.
  for (const z of bowlZ) {
    const end = startSection(-21, z, 0)
    const r = 2.78
    for (const s of [-1, 1]) {
      box(trim, 5.51 * s, 0.605, 0, 0.27, 0.095, 9)
      for (let j = 0; j < 6; j++) box(ochre, 5.565 * s, 0.27, j * 1.5 - 3.74, 0.036, 0.53, 0.025)
    }
    for (const sign of [-1, 1]) {
      box(cream, sign * 5.48, 0.3, 0, 0.16, 0.6, 9)
      box(cream, 0, 0.3, sign * 4.46, 11, 0.58, 0.08)
      box(paving, sign * 4.28, 0.573, 0, 2.6, 0.08, 9)
    }
    // Inward-facing marble strips over the sunken red sandstone bowl.
    // Rotate the second set half a sector so the gaps complement the first.
    function bowl(key,R,a,span,latitude,extent,steps){
      const g=new T.SphereGeometry(R,steps,extent<.01?2:14,a,span,latitude,extent)
      const ix=g.index.array
      for(let j=0;j<ix.length;j+=3){
        const swap=ix[j]; ix[j]=ix[j+1]; ix[j+1]=swap
      }
      shape(key,g,0,.604,0)
    }
    bowl('774236',r+.13,0,tau,PI/2-.1,PI/2+.1,48)
    for(let j=0;j<12;j++){
      const a=(j+(z>0?.5:0))*PI/6
      bowl(marble,r,a,PI/12,PI/2,1.32,4)
      for(let i=1;i<=8;i++)bowl('b9a895',r-.004,a,PI/12,PI/2+i*.148,.004,3)
    }
    bowl(trim,r,0,tau,PI/2+1.32,PI/2-1.32,24)
    for(const a of [0,PI/2])bar(iron,[-r*cos(a),.636,-r*sin(a)],[r*cos(a),.636,r*sin(a)],.005)
    ring(brass,0,.634,0,.055,.013,.055,12)
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48,
        b = ((i + 1) * tau) / 48
      const point = (t, R) => [R * cos(t), R * sin(t)]
      const edge = (t) => Math.min(2.99 / Math.abs(cos(t)), 4.5 / Math.abs(sin(t)))
      floor(paving, [point(a, 2.98), point(a, edge(a)), point(b, edge(b)), point(b, 2.98)], 0.613)
    }
    annulus(trim, 0, 0.609, 0, r, 3, 0.049)
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16
      ring(iron, 3.72 * cos(a), 0.61, 3.72 * sin(a), 0.027, 0.79, 0.025, 6)
      ring(brass, 3.72 * cos(a), 1.4, 3.72 * sin(a), 0.048, 0.067, 0.037, 6)
      for (let j = 0; j < 3; j++) {
        const link = (l) => [
          3.72 * cos(a) * (1 - l / 3) + (3.72 * cos(a + PI / 8) * l) / 3,
          1.35 - (l % 3 ? 0.17 : 0),
          3.72 * sin(a) * (1 - l / 3) + (3.72 * sin(a + PI / 8) * l) / 3,
        ]
        bar(iron, link(j), link(j + 1), 0.015)
      }
    }
    end()
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 4; i++)
      box(paving, -21, 0.08 * (i + 1), 2.6 + sign * (10.14 - i * 0.31), 5.4, 0.15 * (i + 1), 0.34)

  // Equatorial quadrants and the shadow-casting masonry stair triangles.
  function sundial(x, z, turn, large, slope) {
    const end = startSection(x, z, turn)
    const k = large ? red : cream
    const height = large ? 7.25 : 3.16,
      depth = large ? 1.54 : 0.83
    const l = height / slope,
      peak = -l * 0.4,
      foot = peak + l
    const back = large ? peak - 4.6 : peak
    const openings = large
      ? [
          [-6.5, 3.45],
          [-2.8, 3.05],
          [1.4, 2.1],
        ]
      : [[-l * 0.135, 1.45]]
    const outline = [[back, 0]]
    for (const [u, h] of openings) for (const [a, b] of arch(large ? 1.88 : 1.2, h)) outline.push([u + a, b])
    outline.push([foot, 0], [peak, height])
    solid(k, outline, depth, 0, 0.06, 0, 0, -PI / 2)
    const steps = large ? 40 : 14
    for (let i = 0; i < steps; i++) {
      const y = (height * (i + 1)) / steps
      box(
        i % 3 ? marble : trim,
        0,
        y - 0.06,
        foot - (l * (i + 0.5)) / steps,
        depth - 0.22,
        0.25,
        l / steps + 0.013,
      )
    }
    for (const s of [-1, 1]) {
      bar(large ? trim : k, [s * depth * 0.5, 0.26, foot], [s * depth * 0.5, height + 0.26, peak], 0.17)
      if (large) {
        bar(trim, [s * depth * 0.5, 0.06, back], [s * depth * 0.5, height + 0.06, peak], 0.13)
        for (const [u, h] of openings) {
          const arc = arch(2, h + 0.074)
          for (let i = 0; i < arc.length - 1; i++)
            bar(
              trim,
              [s * depth * 0.5, arc[i][1], u + arc[i][0]],
              [s * depth * 0.5, arc[i + 1][1], u + arc[i + 1][0]],
              0.118,
            )
        }
      }
      const R = large ? 3.62 : 1.59
      const angle = Math.atan(slope)
      const top = height * 0.6 + 0.12
      const arcWall = (r1, r2, k, width) => {
        const p = []
        for (let i = 0; i <= 23; i++)
          p.push([s * R * r1 * sin((i * 1.49) / 23), -R * r1 * cos((i * 1.49) / 23)])
        for (let i = 23; i >= 0; i--)
          p.push([s * R * r2 * sin((i * 1.49) / 23), -R * r2 * cos((i * 1.49) / 23)])
        solid(k, p, width, 0, top, 0, angle)
      }
      arcWall(1, 1.16, k, large ? 1.85 : 0.94)
      arcWall(0.965, 1, marble, large ? 2.03 : 1.02)
      const w = large ? 1.63 : 0.82
      for (let j = 0; j < 2; j++) {
        const x = s * (R * 1.08 + (j ? 0.3 : 0)),
          h = top * (j ? 0.63 : 0.31)
        box(k, x, h / 2, 0, w * (1.42 - j * 0.55), h, w * 1.24)
        box(large ? trim : marble, x, h, 0, w * (1.42 - j * 0.55), 0.082, w * 1.24)
        if (large)
          for (const v of [-1, 1]) box(trim, x + v * w * (0.68 - j * 0.275), h / 2, 0, 0.12, h, w * 1.26)
      }
      if (large)
        for (let j = 0; j < 12; j++) {
          const y = 0.55 + j * 0.49
          const a = back + ((peak - back) * y) / height,
            b = foot - (l * y) / height
          // Stone joints stop against the white arch bands.
          let start = a
          for (const [u, h] of openings) {
            if (y > h + 0.18) continue
            if (u - 1 > start)
              box(shade, s * (depth / 2 + 0.003), y, (start + u - 1) / 2, 0.01, 0.021, u - 1 - start)
            start = u + 1
          }
          if (start < b) box(shade, s * (depth / 2 + 0.003), y, (start + b) / 2, 0.01, 0.021, b - start)
        }
    }
    end()
  }
  sundial(-36.5, -20.4, 0, true, 0.508)
  // Rashi Valaya, one smaller dial per zodiac sign.
  floor(
    'paving',
    [
      [-41.3, 42.9],
      [-40.7, 18.4],
      [-0.3, 17.7],
      [-0.8, 52.3],
    ],
    0.065,
  )
  for (const [x, z, a, s] of [
    [-37, 25, 0.2, 0.73],
    [-29, 23, -0.46, 0.54],
    [-22, 24, 0.76, 0.78],
    [-14, 22, 0.57, 0.88],
    [-29, 31, 0.46, 0.72],
    [-14, 32, -0.3, 0.56],
    [-6, 35, 0.16, 0.82],
    [-38, 36, -0.09, 0.73],
    [-30, 42, 0.54, 0.88],
    [-21, 43, 0.63, 0.68],
    [-13, 41, -0.62, 0.72],
    [-6, 45, 0.31, 0.61],
  ])
    sundial(x, z, a, false, s)

  // Nadivalaya's copper-red faces, stone hour lines and axial pins.
  box(ochre, -21, 1.99, -19, 4.9, 3.98, 3.97)
  box(cream, -21, 3.99, -19, 4.97, 0.075, 4)
  for (const side of [-1, 1]) {
    const end = startSection(-21 + side * 3.13, -18.95, (side * PI) / 2)
    box(ochre, 0, 1.13, 0, 2.89, 2.26, 0.21)
    box(cream, 0, 2.27, 0, 2.98, 0.064, 0.24)
    box(trim, 0, 1.08, 0.117, 1.27, 2.16, 0.092)
    box('235754', 0, 0.99, 0.169, 1.06, 1.98, 0.061)
    box(iron, 0, 0.99, 0.203, 0.038, 1.98, 0.02)
    end()
  }
  for (const s of [-1, 1]) {
    const tilt = s * 0.47
    function dial(g, k) {
      shape(k, g.rotateX(tilt), -21, 2.53, -19 + s * 2.58)
    }
    for (const [r, d, k] of [
      [2.11, 0.72, cream],
      [1.91, 0.74, red],
      [0.54, 0.77, cream],
      [0.038, 2.1, iron],
    ])
      dial(new T.CylinderGeometry(r, r, d, 48).rotateX(PI / 2), k)
    for (let i = 0; i < 120; i++) {
      const t = (i * tau) / 120
      const len = i % 5 ? 0.085 : 1.37
      dial(
        cube
          .clone()
          .scale(0.014, len, 0.015)
          .translate(0, 1.91 - len / 2, s * 0.375)
          .rotateZ(t),
        trim,
      )
    }
    for (let i = 0; i < 10; i++) {
      const x = -21 + s * 2.59,
        z = -16.7 - i * 0.36
      box(ochre, x, 0.2 * (i + 1), z, 1.03, 0.4 * (i + 1), 0.38)
      box(cream, x, 0.4 * (i + 1), z, 1.06, 0.044, 0.4)
    }
    box(ochre, -21 + s * 1.91, 0.45, -15.77, 0.4, 0.9, 1.94)
    box(trim, -21 + s * 1.91, 0.92, -15.77, 0.46, 0.07, 1.99)
  }
  railing([-22.98, -14.74], [-19.02, -14.74])
  // Observer's room with broad chajja over the door.
  box(cream, -11, 1.69, -18.4, 4.55, 3.38, 3.75)
  for (const y of [3.24, 3.47]) box(trim, -11, y, -18.4, 5.5, 0.18, 4.68)
  for (const [x, z, t] of [
    [-11, -16.47, 0],
    [-8.69, -18.4, PI / 2],
  ]) {
    const end = startSection(x, z, t)
    box(peach, 0, 1.27, 0, 1.59, 2.54, 0.15)
    box(dark, 0, 1.21, 0.09, 1.28, 2.42, 0.05)
    for (let i = -4; i <= 4; i++) box(iron, i * 0.13, 1.21, 0.14, 0.035, 2.42, 0.04)
    for (const y of [0.15, 1.12, 2.28]) box(iron, 0, y, 0.15, 1.26, 0.035, 0.04)
    end()
  }

  // Western instruments, including the paired open cylinders of Ram Yantra.
  for (const x of [-61, -85]) {
    const end = startSection(x, 10, 0)
    ring(paving, 0, 0.03, 0, 6.4, 0.08, 6.4, 40)
    for (let i = 0; i < 12; i++) {
      const t = (tau * i) / 12
      box(ochre, 4 * sin(t), 2.62, 4 * cos(t), 1.24, 5.12, 0.51, t)
      box(marble, 4 * sin(t), 0.73, 4 * cos(t), 1.27, 1.4, 0.54, t)
      box(marble, 2 * sin(t), 2.47, 2 * cos(t), 0.73, 0.14, 3.57, t)
    }
    annulus(trim, 0, 5.24, 0, 3.58, 4.44, 0.25)
    ring(ochre, 0, 0.08, 0, 0.28, 5.1, 0.25, 12)
    for (let i = 0; i < 11; i++) box(cream, 0, 0.14 + i * 0.11, 7.2 - i * 0.28, 1.27, 0.22 * (i + 1), 0.3)
    end()
  }
  for (const x of [-45, -53, -71]) {
    ring(ochre, x, 0.07, 1, 2.46, 1.24, 2.46, 32)
    ring(red, x, 1.3, 1, 2.22, 0.026, 2.22, 32)
    annulus(trim, x, 1.32, 1, 2.19, 2.48, 0.08)
  }
  annulus(cream, -71, 2, 1, 4, 4.5, 3.94)
  for (const x of [-48, -70]) {
    const z = x === -48 ? 1 : -16
    box(ochre, x, 1.47, z, 0.43, 2.94, 0.45)
    for (const s of [-1, 1]) {
      const g = new T.TorusGeometry(1.18, 0.051, 5, 34).rotateX(s * 0.63).rotateY(0.87)
      shape(iron, g, x + s * 1.38, 2.62, z)
      bar(iron, [x + s * 0.59, 2.6, z + 0.89], [x + s * 2.17, 2.6, z - 0.89], 0.048)
    }
  }
  // Double wall of the meridian instrument and its inset quadrant.
  for (const s of [-1, 1]) {
    box(ochre, 33 + s * 1.38, 4.98, -44.2, 0.94, 10, 16.85)
    box(cream, 33 + s * 1.38, 10, -44.2, 1.02, 0.2, 17)
    for (let i = 0; i < 23; i++) {
      box(marble, 33 + s * 1.39, 0.22 + i * 0.43, -35.71, i % 2 ? 1.05 : 0.66, 0.428, 0.16)
      box(trim, 33 + s * 1.85, 0.22 + i * 0.43, -35.92, 0.093, 0.427, i % 2 ? 0.63 : 0.36)
    }
    const g = new T.TorusGeometry(8.51, 0.124, 5, 32, PI / 2).rotateZ(-PI / 2).rotateY(-PI / 2)
    shape(trim, g, 33 + s * 1.87, 9.75, -50.3)
    for (let i = 0; i < 34; i++)
      box(cream, 33 + s * 0.82, 0.146 * (i + 1), -36.2 - i * 0.46, 0.69, 0.292 * (i + 1), 0.46)
  }
  box(cream, 33, 4.92, -35.9, 2, 9.84, 0.38)
  for (const y of [0.1, 5.6]) {
    solid(trim, arch(1.85, 2.75), 0.15, 33, y, -35.66)
    box(shade, 33, y + 1.1, -35.55, 1.48, 2.2, 0.15)
    box(red, 33, y + 1.06, -35.47, 1.21, 2.12, 0.04)
    box(dark, 33, y + 1.06, -35.44, 0.04, 2.12, 0.04)
    for (let i = 0; i < 5; i++) box(dark, 33, y + 0.24 + i * 0.44, -35.41, 1.24, 0.064, 0.04)
  }
  // Unnatamsa and the entrance arcade.
  for (const s of [-1, 1]) ring(ochre, -3 + s * 3.55, 0.06, -57, 0.72, 5.8, 0.68, 16)
  box(ochre, -3, 1.06, -57, 7.46, 2.09, 1.2)
  box(cream, -3, 5.46, -57, 7.46, 0.35, 1.22)
  shape(iron, new T.TorusGeometry(3.15, 0.075, 5, 28, PI), -3, 2.1, -57)
  box(iron, -3, 2.12, -57, 6.33, 0.08, 0.08)
  for (let i = 0; i < 6; i++) box(cream, -3, 0.17 * (i + 1), -54.38 - i * 0.34, 2.1, 0.34 * (i + 1), 0.36)

  // Pointed niches along the southern wall. Merlons continue around the garden.
  function wall(p, q, h, arcade = false) {
    const [w, end] = segment(p, q)
    box(arcade ? ochre : cream, 0, h / 2, 0, w, h, 1.03)
    box(cream, 0, h - 0.08, 0, w, 0.22, 1.18)
    box(ochre, 0, 0.19, 0, w, 0.38, 1.26)
    if (!arcade)
      for (let i = 0; i < Math.floor(w / 5); i++) {
        const x = -w * 0.5 + 2.5 + i * 5
        const v = p[1] < -30 && q[1] < -30 && q[0] < p[0] ? -1 : 1
        box(ochre, x, 0.35, v * 0.51, 4.98, 0.47, 0.05)
      }
    const n = Math.ceil(w / 1.16)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5 - n / 2) * w) / n
      solid(
        cream,
        [
          [-0.52, 0],
          [0.52, 0],
          [0.52, 0.51],
          [0, 0.85],
          [-0.52, 0.51],
        ],
        0.72,
        x,
        h,
        0,
      )
      box(shade, x, h + 0.39, 0, 0.117, 0.23, 0.75)
    }
    if (arcade) {
      const bays = Math.round(w / 3.54)
      for (let i = 0; i < bays; i++) {
        const x = ((i + 0.5 - bays / 2) * w) / bays
        const sill = i % 8 < 3 ? 1.78 : 0.13
        solid('ad783f', arch(2.49, h - sill - 1.09), 0.075, x, sill, -0.53)
        solid(
          cream,
          [
            [-w / bays / 2, 0],
            ...arch(2.52, h - sill - 1.04),
            [w / bays / 2, 0],
            [w / bays / 2, h - sill],
            [-w / bays / 2, h - sill],
          ],
          0.95,
          x,
          sill,
          -0.97,
        )
        if (sill > 1) box(cream, x, sill / 2, -0.97, w / bays, sill, 0.95)
        box(ochre, x, h - 0.26, -1.456, w / bays, 0.17, 0.049)
        box('d4ac73', x, 0.17, -1.452, w / bays, 0.34, 0.064)
        const pier = x - w / bays / 2
        box('d4ac73', pier, 0.36, -1.47, 0.92, 0.72, 0.095)
        box(cream, pier, 0.76, -1.47, 0.93, 0.084, 0.117)
      }
    }
    end()
  }
  wall([-106.7, 28], [72.8, 71.7], 7.72, true)
  wall([72.8, 71.7], [98.7, -40.3], 4.76)
  wall([98.7, -40.3], [-11, -67], 4.48)
  wall([-11, -67], [-17.2, -49.8], 4.5)
  wall([-18, -46], [-20.5, -38], 4.5)
  wall([-20.5, -38], [-29.5, -35.4], 4.5)
  wall([-29.5, -35.4], [-89.3, -48.3], 4.5)
  wall([-89.3, -48.3], [-106.7, 28], 6.5)
  const gate = startSection(-17.5, -48.4, -1.34)
  solid(ochre, [[-4, 0], ...arch(4, 4.6), [4, 0], [4, 5.75], [-4, 5.75]], 2.28)
  box(cream, 0, 5.74, 0, 8.46, 0.34, 2.78)
  for (const s of [-1, 1]) ring(cream, s * 3.63, 0, 0, 0.81, 6.21, 0.77, 12)
  for (const s of [-1, 1]) {
    box(iron, s * 2.82, 2.49, 1.21, 0.35, 0.15, 0.41)
    box('lamp', s * 2.82, 2.78, 1.23, 0.24, 0.45, 0.21)
    box(iron, s * 2.82, 3.06, 1.21, 0.35, 0.14, 0.41)
  }
  gate()

  // Walled city and the cream and rose tiers of Chandra Mahal.
  function block(x, z, w, d, h, skin = 'sandWindow', turn = -0.233, palatial = false) {
    const end = startSection(x, z, turn)
    const color = palatial ? cream : [cream, ochre, peach, 'd0b297'][Math.floor(random() * 4)]
    box(color, 0, h / 2, 0, w, h, d)
    box(palatial ? ochre : trim, 0, h + 0.05, 0, w + 0.68, 0.23, d + 0.68)
    box(color, 0, h + 0.43, 0, w, 0.67, d)
    box(trim, 0, h + 0.83, 0, w + 0.28, 0.12, d + 0.28)
    const side = cos(turn) * -z - sin(turn) * x > 0 ? 1 : -1
    const lateral = -x * cos(turn) + z * sin(turn) > 0 ? 1 : -1
    const windows = (length, depth, s, t) => {
      const count = Math.floor(length / (palatial ? 3.17 : 3.7))
      for (let j = 0; j < count; j++) {
        const u = ((j + 0.5 - count / 2) * length) / count
        const a = (width, height, y, m, k, thickness) => {
          const v = s * (depth / 2 + m)
          box(k, t ? v : u, y, t ? u : v, width, height, thickness, t)
        }
        if (!palatial && random() < 0.36) continue
        const y = h - 1.76
        a(1.26, 1.95, y, 0.04, skin, 0.12)
        a(1.59, 0.14, y + 1.07, 0.28, peach, 0.74)
        if (palatial) {
          a(1.4, 0.12, y - 0.98, 0.1, trim, 0.41)
          a(1.26, 1.95, y - 3.46, 0.04, skin, 0.12)
        }
      }
    }
    windows(w, d, side, 0)
    windows(d, w, lateral, PI / 2)
    if (!palatial && random() < 0.66) {
      box(color, -w * 0.21, h + 1.23, 0, w * 0.38, 2.64, d * 0.69)
      box(trim, -w * 0.21, h + 2.61, 0, w * 0.4, 0.17, d * 0.72)
      ring(iron, -w * 0.24, h + 2.67, 0, 0.83, 1.12, 0.78, 10)
    }
    end()
  }
  block(83, -4, 10.8, 12, 4.64, 'sandWindow', -0.23, true)
  block(92, 17, 8, 145, 6.1, 'sandWindow', -0.23, true)
  block(-87, -64, 81, 10, 6.99, 'sandWindow', -0.233, true)
  block(-34, -99, 11, 94, 6.99, 'sandWindow', -0.233, true)
  block(-90, -109, 24, 24, 11.5, 'sandWindow', -0.233, true)
  block(-5, -165, 28, 25, 11)
  block(-68, -190, 29, 27, 11.5)
  function cupola(x, y, z, r) {
    ring(trim, x, y, z, r, 0.16 * r, r, 12)
    for (let i = 0; i < 8; i++)
      box(
        cream,
        x + 0.79 * r * sin((i * PI) / 4),
        y + 0.76 * r,
        z + 0.79 * r * cos((i * PI) / 4),
        0.16 * r,
        1.38 * r,
        0.16 * r,
      )
    ring(red, x, y + 1.39 * r, z, 1.13 * r, 0.13 * r, 1.13 * r, 12)
    shape(trim, new T.SphereGeometry(r, 16, 6, 0, tau, 0, PI / 2), x, y + 1.52 * r, z)
    ring(brass, x, y + 2.46 * r, z, 0.09 * r, 0.68 * r, 0.01, 8)
  }
  const palace = startSection(-103, -243, -0.246)
  for (let i = 0; i < 7; i++) {
    const width = [48, 48, 47, 47, 45, 32, 19][i],
      y = i * 5.05
    box(trim, 0, y + 2.52, 0, width, 5.08, 21)
    box(peach, 0, y + 4.89, 0, width + 1.15, 0.42, 21.88)
    box(cream, 0, y + 5.13, 0, width + 1.46, 0.15, 22)
    if (i === 6)
      for (let j = -2; j <= 2; j++) {
        solid(cream, arch(2.54, 3.16), 0.28, j * 3.36, y + 0.76, 10.55)
        box('glass', j * 3.36, y + 2.12, 10.73, 0.97, 1.62, 0.21)
        box(peach, j * 3.36, y + 3.22, 10.82, 1.67, 0.16, 0.68)
      }
    if (i === 4 || i === 5)
      for (const s of [-1, 1]) {
        box(trim, s * width * 0.436, y + 2.31, 11.24, 5.31, 4.67, 2.28)
        box(peach, s * width * 0.436, y + 4.71, 11.24, 5.75, 0.28, 2.87)
        for (let j = -1; j <= 1; j++) {
          solid(dark, arch(1.23, 2.88), 0.14, s * width * 0.436 + 1.58 * j, y + 0.89, 12.43)
          box('glass', s * width * 0.436 + 1.58 * j, y + 2, 12.53, 0.86, 2, 0.08)
        }
      }
    if (i >= 2 && i <= 5)
      for (let j = -7; j <= 7; j++) {
        const x = (j * width) / 16
        solid(i === 5 ? peach : dark, arch(width / 22, 2.64), 0, x, y + 0.97, 10.55)
        box(cream, x, y + 1.03, 10.64, width / 20, 0.38, 0.52)
      }
  }
  cupola(0, 35.4, 0, 3.66)
  for (const s of [-1, 1]) cupola(s * 3.82, 35.4, 4.7, 2.66)
  for (const s of [-1, 1]) cupola(s * 7.56, 35.4, 7, 1.86)
  palace()
  // Clock tower, over the palace gateway.
  const clock = startSection(-27, -140, -0.23)
  box(cream, 0, 8.2, 0, 8, 16.4, 8)
  for (const y of [10.8, 16.37, 22.8]) {
    box(ochre, 0, y, 0, 9.32, 0.38, 9.32)
    box(peach, 0, y + 0.21, 0, 9.46, 0.12, 9.46)
  }
  box(cream, 0, 19.52, 0, 6.64, 6.45, 6.64)
  const clockFace = (r, k, z) =>
    shape(k, new T.CylinderGeometry(r, r, 0.064, 32).rotateX(PI / 2), 0, 19.96, z)
  solid(trim, arch(3.78, 4.74), 0.18, 0, 16.7, 3.35)
  clockFace(1.39, peach, 3.46)
  clockFace(1.23, trim, 3.51)
  clockFace(1.09, dark, 3.56)
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6
    bar(
      brass,
      [0.77 * sin(a), 19.96 + 0.77 * cos(a), 3.62],
      [0.99 * sin(a), 19.96 + 0.99 * cos(a), 3.62],
      0.076,
    )
  }
  bar(trim, [0, 19.96, 3.67], [0.64, 20.42, 3.67], 0.11)
  bar(trim, [0, 19.96, 3.67], [-0.48, 20.28, 3.67], 0.11)
  box(dark, 0, 17.78, 3.52, 0.68, 1.04, 0.11)
  for (const s of [-1, 1]) {
    box(cream, s * 4, 17, 0, 0.29, 1.15, 8.27)
    box(red, s * 4, 17.61, 0, 0.34, 0.1, 8.32)
    for (let i = -3; i <= 3; i++) {
      box(peach, i * 1.23, 17.09, s * 4, 0.29, 1.12, 0.68)
      box(cream, i * 1.23, 16.04, s * 4, 0.38, 0.62, 0.92)
      box(peach, i * 0.92, 22.37, s * 3.49, 0.22, 0.58, 0.65)
    }
    box(cream, 0, 16.99, s * 4, 8.15, 0.83, 0.23)
    box(peach, 0, 17.46, s * 4, 8.21, 0.12, 0.27)
    box(trim, s * 3.64, 13.46, 4.07, 0.33, 5.51, 0.26)
    box(trim, s * 3.12, 19.63, 3.37, 0.31, 5.93, 0.19)
  }
  box(peach, 0, 23.27, 0, 6.66, 0.73, 6.66)
  ring(red, 0, 23.58, 0, 3.23, 0.42, 2.88, 24)
  shape(cream, new T.SphereGeometry(2.93, 24, 9, 0, tau, 0, PI / 2), 0, 23.96, 0)
  for (let i = 0; i < 3; i++) ring(peach, 0, 24.1 + 0.31 * i, 0, 2.96 - 0.04 * i, 0.13, 2.96 - 0.04 * i, 24)
  ring(brass, 0, 26.84, 0, 0.29, 1.76, 0.03, 12)
  clock()
  // The Iswari Minar, west of Tripolia.
  ring(cream, -370, 0, 34, 4, 39, 2.69, 12)
  for (let y = 10; y <= 40; y += 5) ring(trim, -370, y, 34, 4.1, 0.56, 4.3, 12)
  cupola(-370, 40.5, 34, 3.34)
  for (let i = 0; i < 30; i++) {
    const x = -148 + (i % 15) * 19
    const z = 85 + x * 0.238 + Math.floor(i / 15) * 26
    const h = 6 + random() * 5
    block(x, z, 17, 24, h, i % 3 ? 'clubWindow' : 'sandWindow')
    box(i % 3 ? peach : cream, x + 4, h + 1.83, z, 5, 2.33, 5, -0.23)
  }
  for (let i = 0; i < 14; i++) {
    block(-130, -84 + 12 * i, 24, 11, 6 + random() * 4)
    if (i < 9) block(-9 + i * 16, -108 + i * 2, 14, 14, 5 + random() * 3, 'clubWindow')
  }
  for (const [x, z, h] of [
    [-59, -25, 13],
    [-65, -34, 16],
    [-74, -16, 10],
    [-66, -4, 5],
    [-50, -40, 10],
    [-55, 30, 12],
    [-78, 27, 11],
    [-93, 13, 9],
    [-96, -10, 10],
    [-82, -30, 14],
    [-51, 26, 5],
    [-6, -73, 12],
    [-10, -77, 11],
    [-24, -46, 6],
    [4, -82, 12],
    [54, -25, 10],
    [47, -27, 14],
    [45, -18, 12],
    [72, -24, 13],
    [74, -35, 14],
    [81, -21, 8],
    [66, 14, 9],
    [71, 19, 12],
    [65, 48, 9],
    [69, 54, 11],
    [79, 11, 10],
    [35, 74, 14],
    [31, 74, 16],
    [25, 76, 15],
    [17, 72, 11],
    [-76, 57, 12],
    [-95, 42, 18],
    [60, -62, 15],
    [71, -65, 14],
  ])
    tree(x, z, h, false, false, true)

  // Terrain outside the enclosure. Rows are radial DEM samples in 3 degree steps.
  const terrain = []
  for (let i = 1; i < ranges.length; i++)
    for (let j = 0; j < 120; j++) {
      const point = (row, n) => {
        const r = ranges[row],
          a = (tau * n) / 120
        return [r * sin(a), elevation[row][n % 120], -r * cos(a)]
      }
      const a = point(i - 1, j),
        b = point(i, j),
        c = point(i, j + 1),
        d = point(i - 1, j + 1)
      terrain.push(...a, ...c, ...b, ...a, ...d, ...c)
    }
  const hills = new T.BufferGeometry()
  hills.setAttribute('position', new T.Float32BufferAttribute(terrain, 3))
  shape('hills', hills, 0, 0, 0)
}
const ranges = [142, 200, 300, 440, 660, 930, 1300, 1750, 2300, 2900, 3700, 4600, 5550]
// prettier-ignore
const elevation = [
[-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2],
[0,0,0,0,0,0,0,0,0,-1,-1,-1,-1,0,0,0,1,1,2,2,3,3,4,4,4,4,4,4,4,4,4,5,5,6,6,6,6,6,6,6,6,6,5,5,4,4,4,4,5,5,6,7,8,8,9,10,10,11,12,12,12,12,12,12,12,11,11,11,10,10,9,9,8,8,7,6,6,6,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,4,3,2,2,2,1,1,1,2,2,3,3,2,2,1,0,0,0,0],
[0,0,0,0,1,1,1,1,1,1,1,0,0,-1,-1,-2,-2,-2,-2,-1,0,0,1,1,2,3,4,5,5,6,6,7,8,9,10,10,11,11,11,11,10,9,8,8,7,7,8,9,10,11,12,12,13,13,13,13,14,14,14,14,14,13,13,13,12,12,12,12,12,11,10,9,8,7,6,6,6,6,6,7,8,8,8,8,7,6,6,5,5,5,4,4,4,4,3,3,3,4,4,4,5,6,5,5,4,3,3,2,2,3,3,3,2,2,0,0,-1,-1,-1,-1],
[-5,-6,-6,-6,-6,-5,-4,-4,-5,-5,-6,-6,-6,-5,-5,-4,-4,-3,-3,-3,-2,-1,1,3,4,5,5,5,5,5,5,5,6,7,7,7,7,7,6,8,8,10,11,12,11,11,11,11,10,10,9,9,9,10,11,12,12,12,12,12,12,11,10,9,8,7,7,8,8,8,8,8,8,7,7,6,5,5,5,6,7,8,8,8,8,7,7,7,7,6,5,5,4,5,5,5,5,5,4,3,3,2,1,1,1,0,0,0,-1,-2,-2,-2,-2,-2,-2,-3,-3,-3,-4,-5],
[-7,-8,-8,-8,-8,-8,-9,-10,-10,-9,-7,-5,-6,-6,-5,-4,-4,-3,-1,0,1,1,2,2,1,1,2,3,2,2,2,3,3,4,4,6,8,8,8,8,9,11,12,13,13,12,11,12,14,14,13,13,13,14,15,13,11,11,12,11,11,11,11,9,9,9,9,8,8,8,8,9,8,7,8,8,7,7,7,6,7,8,8,9,9,9,9,9,8,7,7,8,7,6,5,5,4,3,3,3,2,1,0,-1,-1,-1,-2,-4,-5,-5,-6,-6,-7,-6,-6,-6,-8,-9,-9,-8],
[-9,-16,-13,-10,-11,-9,-9,-9,-9,-9,-8,-7,-8,-8,-7,-6,-6,-6,-5,-5,-3,0,1,2,2,3,2,1,1,0,1,4,4,5,5,5,7,7,9,10,10,11,11,10,12,15,15,16,17,16,15,14,14,14,15,13,10,7,6,6,9,11,8,7,7,6,5,5,4,6,7,7,8,8,5,3,4,4,5,6,6,7,8,9,10,9,8,7,9,11,11,9,8,7,7,5,5,6,5,4,1,1,1,2,3,3,4,3,2,0,-1,-2,-5,-7,-7,-7,-6,-6,-8,-6],
[-6,-8,-9,-8,-9,-9,-10,-11,-11,-10,-7,-7,-8,-10,-8,-6,-6,-6,-4,-3,-3,-3,-1,1,-1,1,2,4,4,2,6,5,4,3,5,8,8,11,12,10,12,15,15,15,14,13,14,17,15,12,12,11,14,12,10,9,7,7,10,10,7,7,11,9,7,4,6,5,4,5,4,4,3,4,6,4,4,2,2,4,3,2,2,6,5,1,4,6,4,3,4,5,6,8,10,8,7,9,8,7,6,7,6,3,3,2,-1,0,-2,0,2,4,-3,-7,-7,-7,-6,-8,-10,-9],
[2,0,5,2,-6,-7,-10,-14,-14,-15,-14,-13,-12,-13,-10,-11,-11,-6,-5,-5,-4,-6,-2,0,1,3,2,-2,5,9,9,10,11,12,8,7,12,12,14,18,17,19,18,18,19,18,18,21,18,16,14,16,15,13,10,11,11,9,7,8,7,7,8,6,5,8,4,5,1,2,4,5,5,2,1,-1,-2,-1,-1,0,0,-1,0,1,3,3,5,6,6,5,5,6,6,9,13,12,11,11,12,14,12,13,28,54,84,90,128,148,146,143,149,144,134,139,96,47,47,54,33,10],
[27,53,90,111,65,4,-12,-17,-17,-18,-15,-14,-13,-12,-12,-11,-13,-13,-10,-8,-7,-4,-3,6,11,15,12,12,5,9,6,3,18,19,19,21,20,19,20,22,23,23,26,27,26,27,23,22,19,16,19,16,16,14,14,15,12,10,9,9,6,8,9,6,6,5,1,4,2,2,1,1,-3,2,-5,-2,-4,-2,-5,-4,0,-3,2,0,3,2,-1,2,6,7,8,6,7,9,10,11,14,15,15,14,18,20,24,27,30,37,41,42,41,35,28,59,104,124,147,154,130,81,99,44],
[156,154,152,122,75,19,54,2,-9,-18,-18,-19,-19,-16,-15,-14,-15,-12,-8,0,33,20,24,20,59,69,81,76,82,93,46,25,27,62,65,62,86,51,50,42,36,22,39,35,34,35,33,30,29,25,22,20,22,16,18,18,18,15,14,15,11,14,8,9,8,7,1,3,5,1,-1,-1,-4,-9,-4,-5,-3,-7,-6,-7,-4,-4,-3,-1,6,3,6,4,4,4,7,7,8,10,12,13,16,19,18,18,20,22,25,29,28,31,35,38,47,54,73,155,131,118,113,149,149,147,153,141],
[114,135,140,153,136,55,19,-8,-13,-17,-22,-26,-23,-24,-21,-21,-10,7,16,40,75,130,113,124,131,130,114,131,114,132,118,99,21,39,39,2,108,141,90,84,128,142,121,76,12,16,31,37,37,45,38,34,32,29,28,24,24,22,19,17,18,12,15,17,33,9,7,3,-2,-4,-1,0,-3,-6,-8,-8,-12,-10,-10,-7,-5,-4,-9,-5,-6,-4,-3,-2,2,2,3,6,5,7,8,10,12,16,18,14,20,19,24,25,28,30,33,35,36,39,35,42,40,40,52,49,109,148,125,98],
[148,154,146,167,158,31,20,-5,-9,-16,-27,-24,-27,-28,-13,46,-21,-42,-40,-37,-32,-36,-27,0,-23,-22,-15,-16,-12,-1,15,-18,-3,-24,-6,4,18,3,-4,-34,-20,-16,10,-3,20,42,43,18,63,127,139,106,132,57,40,43,41,34,27,22,16,14,10,8,6,3,2,-4,-4,-5,-9,-9,-1,-14,-17,-17,-16,-14,-14,-13,-15,-10,-14,-10,-10,-12,-10,-12,-6,-7,-7,-4,-2,1,2,-9,1,8,4,10,5,6,17,8,7,14,17,10,15,14,5,10,22,28,31,29,44,69,41,38],
[163,152,106,95,154,154,116,51,54,2,35,11,12,65,-13,-40,-40,1,-32,-50,-44,45,5,-7,59,25,62,41,-32,-30,-38,-49,-50,-37,-39,-38,-40,-43,-46,-44,-48,-49,-47,-43,-46,-45,5,40,67,126,124,76,14,-10,18,44,154,121,21,21,13,9,5,-1,-3,-1,-6,-5,-10,-12,-17,-16,-18,-19,-20,-24,-28,-22,-21,-20,-19,-18,-18,-19,-16,-19,-13,-19,-9,-13,-6,-4,0,-2,2,7,7,7,7,7,9,10,14,16,18,17,22,22,25,27,30,35,29,72,131,101,85,157,165,174],
]
