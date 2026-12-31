// Wolfe Plaza. Coordinates below are metres east and south of 51.478°N, 0°.
// The park axis runs towards Queen's House, oblique to the meridian.
export default function park(api) {
  const { T, shape, box, ring, dome, tree, beacon, startSection } = api
  const { sin, cos, PI, atan2, hypot, abs, min, max } = Math
  const axis = 0.492,
    c = cos(axis),
    s = sin(axis)
  const iron = '242c2d',
    ashlar = 'd7c5aa',
    white = 'eae7db',
    lead = '506273',
    wood = '996039'
  let seed = 1975
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const project = (u, v) => [-56.1 + c * u + s * v, 19.8 - s * u + c * v]
  function at(x, z, a, draw) {
    const end = startSection(x + 51, z - 4, a)
    draw()
    end()
  }
  const along = (u, v, draw) => at(...project(u, v), axis, draw)
  const clamp = (t) => max(0, min(1, t))
  // Mapzen 1 arcsecond ridge, parterre and river levels, relative to the
  // approx. 46 m terrace. Retain the level apron and restored grass steps.
  function height(x, z) {
    const u = (x + 56.1) * c - (z - 19.8) * s
    const v = (x + 56.1) * s + (z - 19.8) * c
    const d = max(0, -v - 20)
    const fall = clamp(d / 105) * 22 + clamp((d - 105) / 236) * 13 + clamp((d - 341) / 210) * 6
    const steps = clamp((54 - abs(u)) / 22) * clamp((101 - d) / 22) * clamp(d / 12)
    const ridge = clamp((u + 60) / 38)
    const north = clamp((-z - 14) / 95) * 21 + clamp((-z - 109) / 212) * 13 + clamp((-z - 321) / 260) * 7
    const meadow = clamp((x + 41 - z * 0.51) / 71)
    return (
      -0.11 -
      (1 - ridge) * north -
      ridge * (fall + steps * 1.22 * sin(d * 0.435)) * (1 - 0.8 * meadow) -
      meadow * (clamp((-z + 22) / 105) * 9 + clamp((-z - 80) / 260) * 21) -
      clamp((-x - 156) / 63) * clamp((z + 106) / 155) * 8 +
      clamp((z - 104) / 216) * 3
    )
  }
  const xs = [-1900, -950, -650, -520, -420, -330, -260, -220, -184, -160],
    zs = [-1700, -1000, -740, -570, -450, -375, -335, -308, -275, -245, -215, -191, -165, -150]
  for (let i = -144; i <= 96; i += 3) {
    xs.push(i)
    zs.push(i)
  }
  xs.push(129, 175, 221, 310, 540, 820, 1700)
  zs.push(119, 148, 180, 230, 350, 580, 960)
  const land = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1)
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < xs.length; i++)
      land.attributes.position.setXYZ(j * xs.length + i, xs[i] + 51, height(xs[i], zs[j]), zs[j] - 4)
  shape('grass', land, 0, 0, 0)
  function line(k, x, z, X, Z, w, y, h) {
    box(k, (x + X) / 2 + 51, y, (z + Z) / 2 - 4, w, h, hypot(x - X, z - Z), atan2(X - x, Z - z))
  }
  function fence(x, z, X, Z, h, spacing = 0.145) {
    const len = hypot(X - x, Z - z)
    at((x + X) / 2, (z + Z) / 2, atan2(z - Z, X - x), () => {
      for (const y of [0.17, h - 0.21]) box(iron, 0, y, 0, len, 0.057, 0.06)
      const n = Math.round(len / spacing)
      for (let i = 0; i <= n; i++) {
        const w = i % 12 ? 0.029 : 0.082
        box(iron, len * (i / n - 0.5), h / 2, 0, w, h, w)
      }
    })
  }
  // Cream flags, smaller setts along the margins, and dark drainage courses.
  along(0, 0, () => {
    box('paving', 0, -0.11, 11.94, 34.5, 0.22, 62.55)
    box('paving', 0, -0.137, -19.77, 28.3, 0.266, 1.47)
    box('b8a690', 0, -0.25, 139, 24, 0.44, 197)
    for (const sign of [-1, 1]) {
      box('a69179', sign * 10.1, 0.006, 12, 0.2, 0.012, 62)
      box('9e8b76', sign * 14.6, 0.006, 12, 0.35, 0.012, 62)
      for (let i = 0; i < 16; i++) box(ashlar, sign * 16.8, 0.18, 8.2 + 1.25 * i, 0.67, 0.46, 1.237)
      if (sign === 1) for (const v of [-5.3, 5.3]) box('a69179', 0, 0.006, v, 20, 0.014, 0.14)
    }
    for (let j = 0; j < 6; j++) {
      const x = (j % 2 ? -1 : 1) * (4.9 + Math.floor(j / 2) * 1.4)
      box(ashlar, x, 0.193, -13.15, 1.386, 0.43, 0.74)
      box(white, x, 0.438, -13.15, 1.394, 0.061, 0.77)
    }
    for (let i = 0; i < 3; i++) box(ashlar, 0, 0.077 + i * 0.15, 0, 8.54 - i * 0.93, 0.15, 8.54 - i * 0.93)
    for (const [y, w, h] of [
      [0.54, 4.4, 0.18],
      [0.88, 2.96, 0.54],
      [1.27, 2.77, 0.24],
      [1.5, 2.07, 0.22],
      [4.83, 1.86, 0.24],
      [5.09, 1.68, 0.29],
    ])
      box(ashlar, 0, y, 0, w, h, w)
    shape(ashlar, new T.CylinderGeometry(1.18, 1.41, 3.18, 4).rotateY(PI / 4), 0, 3.16, 0)
    box(iron, 0, 5.28, 0, 1.41, 0.18, 1.41)
    // The general faces the river in a long cloak and tricorne.
    const bronze = '28403e'
    for (const a of [-1, 1]) {
      box(bronze, a * 0.214, 5.48, -0.13, 0.233, 0.211, 0.59)
      ring(bronze, a * 0.214, 5.5, 0, 0.123, 1.1, 0.2, 9)
    }
    shape(bronze, new T.SphereGeometry(1, 18, 10), 0, 7.02, 0, 0.546, 0.83, 0.36)
    const cape = new T.CylinderGeometry(0.398, 0.88, 2.17, 24, 1, true, -2.14, 4.28)
    shape(bronze, cape, 0, 6.61, 0.101, 1, 1, 0.71)
    for (let j = -5; j <= 5; j++) {
      const t = j * 0.35
      shape(
        bronze,
        new T.CylinderGeometry(0.061, 0.089, 2.24, 6).rotateX(-0.16 * cos(t)).rotateZ(0.218 * sin(t)),
        0.63 * sin(t),
        6.61,
        0.11 + 0.454 * cos(t),
      )
    }
    for (const a of [-1, 1])
      shape(
        bronze,
        new T.SphereGeometry(1, 10, 8).rotateX(0.34 * a),
        0.456 * a,
        7.14,
        -0.19,
        0.19,
        0.51,
        0.23,
      )
    shape(bronze, new T.SphereGeometry(1, 16, 10), 0, 7.96, -0.06, 0.273, 0.394, 0.286)
    box(bronze, 0, 7.96, -0.324, 0.09, 0.135, 0.12)
    ring(bronze, 0, 8.15, -0.04, 0.56, 0.143, 0.415, 3)
    dome(bronze, 0, 8.28, -0.04, 0.288, 0.197)
    box(bronze, 0.43, 6.38, -0.36, 0.046, 1.74, 0.046)
  })
  function bench(u, v, a) {
    at(...project(u, v), axis + a, () => {
      for (const sign of [-1, 1]) {
        box(iron, sign * 0.95, 0.24, 0.01, 0.066, 0.49, 0.49)
        box(iron, sign * 0.95, 0.659, -0.242, 0.07, 0.68, 0.072)
        api.arc(iron, sign * 0.95, 0.526, 0, 0.26, 0.03, 0, PI, PI / 2)
      }
      for (let j = 0; j < 5; j++) {
        box(wood, 0, 0.471, j * 0.107 - 0.2, 2.24, 0.05, 0.093)
        box(wood, 0, 0.561 + j * 0.097, -0.231 - j * 0.016, 2.24, 0.078, 0.052)
      }
    })
  }
  for (const sign of [-1, 1])
    for (const v of [4, 8, 12, 16, 20, 24, 28, 32]) bench(sign * 8.7, v, sign < 0 ? PI / 2 : -PI / 2)
  // Clear lookout screens are represented by their dark caps and glass edges.
  const parapet = [
    [-76.4, 9.1],
    [-53.3, -3],
    [-48.6, -2.9],
    [-45.9, 2.1],
    [-36, 21],
  ]
  for (let i = 1; i < parapet.length; i++) {
    const [x, z] = parapet[i - 1],
      [X, Z] = parapet[i]
    line(ashlar, x, z, X, Z, 0.33, -0.54, 1.22)
    line('paving', x, z, X, Z, 1.32, -0.221, 0.413)
    line(iron, x, z, X, Z, 0.057, 1.032, 0.056)
    line('7d8985', x, z, X, Z, 0.036, 0.11, 0.116)
    const n = Math.round(hypot(x - X, z - Z) / 1.65)
    for (let j = 0; j <= n; j++) {
      const px = x + ((X - x) * j) / n + 51,
        pz = z + ((Z - z) * j) / n - 4
      box('8fa49a', px, 0.545, pz, 0.018, 0.955, 0.018)
      for (const y of [0.18, 0.9]) box('728181', px, y, pz, 0.047, 0.052, 0.065)
    }
  }
  // OSM footpaths 8879404, 968859069 and 1583923433. Match the slope
  // across each verge instead of suspending a flat strip over the hillside.
  function walk(points,width,key) {
    const spine=[]
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[X,Z]=points[i]
      const n=Math.ceil(hypot(X-x,Z-z)/1.5)
      for(let j=0;j<n;j++) spine.push([x+(X-x)*j/n,z+(Z-z)*j/n])
    }
    spine.push(points.at(-1))
    const mesh=new T.PlaneGeometry(1,1,2,spine.length-1)
    for(let i=0;i<spine.length;i++){
      const [x,z]=spine[i],[u,v]=spine[max(0,i-1)],[U,V]=spine[min(i+1,spine.length-1)]
      const a=atan2(U-u,V-v)
      for(let j=-1;j<=1;j++){
        const X=x+j*width*.5*cos(a), Z=z-j*width*.5*sin(a)
        mesh.attributes.position.setXYZ(i*3+j+1,X+51,height(X,Z)+.064,Z-4)
      }
    }
    shape(key,mesh,0,0,0)
  }
  walk([[-20.2,-79.5],[-2.8,-55.8],[3.1,-46.8],[9,-34.6],[12.7,-24],[15.1,-12.6],[15.2,-8],[14.2,.6],[6.4,26.1],[4.8,34.3],[2.7,45.9],[1.3,55.2],[-2,87.6]],3.2,'938677')
  walk([[-35.2,29],[-29.9,26.9],[-26.9,26.9],[-19.3,29.7],[-8.8,32.3],[4.8,34.3],[17.1,33.6],[38.1,30.2],[62.5,24],[87.4,16]],2.65,'9e8b76')
  walk([[-46.9,-7.5],[-39.5,-5.5],[-30,.3],[-21.5,6.8],[-15.5,11.6],[-11.7,16.9],[-9.7,21.8],[-8.8,27.4],[-8.8,32.3]],1.7,'b8a690')
  // Approach to Shepherd Gate, clock and meridian line.
  at(-86.3, 11.45, 0, () => {
    box('b4aa98', 0, -0.492, 0, 19.7, 0.94, 15.1)
    box('c4b8a0', -23, -0.112, -3.14, 29, 0.181, 12.24)
    box('c5994a', -15.98, 0.005, -2, 0.083, 0.019, 12)
  })
  line('b4aa98', -92, 7, -71.5, 20, 12, -0.165, 0.265)
  line('b4aa98', -78, 17, -64, 46, 10, -0.154, 0.26)
  for (const pair of [
    [-95.9, 4.4, -95.9, 13.1],
    [-95.9, 13.1, -93.8, 14.4],
    [-93.8, 14.4, -93.8, 18.4],
    [-96, 3.2, -115, -11.5],
    [-81.9, 20.5, -77.9, 20.4],
    [-77.9, 20.4, -59.5, 54],
    [-59.5, 54, -57, 62],
    [-56, 62, -37.4, 95.2],
  ])
    fence(...pair, 2.58)
  at(-95.9, 3.8, PI / 2, () => {
    box('66543e', 0, 1.71, 0, 2.07, 3.48, 1.14)
    for (const side of [-1, 1]) box(iron, 0.92 * side, 1.85, 0, 0.13, 3.82, 1.26)
    box(ashlar, 0, 0.24, 0, 2.16, 0.26, 1.29)
    box(lead, 0, 3.48, 0, 2.28, 0.19, 1.33)
    box(iron, 0, 2.82, 0.58, 1.52, 0.39, 0.071)
    for (const [z, r, key] of [
      [0.605, 0.56, iron],
      [0.664, 0.492, white],
    ])
      shape(key, new T.CylinderGeometry(r, r, 0.073, 36).rotateX(PI / 2), 0, 1.83, z)
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12
      shape(
        iron,
        new T.BoxGeometry(0.027, 0.076, 0.024).rotateZ(-a),
        0.44 * sin(a),
        1.83 + 0.44 * cos(a),
        0.71,
      )
    }
    for (const a of [-0.87, 1.41])
      shape(
        iron,
        new T.BoxGeometry(0.034, 0.48, 0.026).rotateZ(-a),
        0.17 * sin(a),
        1.83 + 0.17 * cos(a),
        0.73,
      )
  })
  // Angled panorama table beside the overlook, with a miniature landscape outline.
  at(...project(1.9, -12.5), axis, () => {
    for (const x of [-0.69, 0.69]) box(iron, x, 0.411, 0, 0.071, 0.82, 0.088)
    const slope = -1
    function panel(k, x, y, w, h, d) {
      shape(
        k,
        new T.BoxGeometry(w, h, 0.019).rotateX(slope),
        x,
        0.897 + y * cos(slope) - d * sin(slope),
        y * sin(slope) + d * cos(slope),
      )
    }
    panel(iron, 0, 0, 2, 0.77, 0)
    panel('85abbf', 0, 0.027, 1.95, 0.63, 0.017)
    // The photograph resolves the panorama but not its text. Show the
    // actual composition of the landscape outline without imitation lettering.
    panel('728181', 0, -.054, 1.94, .109, .035)
    for(const [x,h,w] of [[-.78,.17,.027],[-.54,.136,.078],[-.475,.183,.05],[-.418,.129,.033],
      [.062,.183,.056],[.149,.147,.031],[.182,.17,.028],[.243,.191,.043],[.299,.213,.058],
      [.368,.175,.041],[.405,.111,.022],[.558,.12,.036],[.61,.139,.05]]) {
      panel(lead,x,h/2-.046,w,h,.049)
    }
    panel('5d7331', 0, -.129, 1.94, .117, .053)
    panel(white,0,-.103,.24,.063,.066)
    panel(white,0,-.114,.61,.016,.067)
    panel(white,0,-.23,1.94,.092,.056)
  })
  // Blackheath Avenue kiosks, Altazimuth Pavilion and South Building.
  for (const [x, z] of [
    [-26.9, 31.4],
    [-52.7, 45.2],
  ])
    at(x, z, axis, () => {
      box('39463e', 0, 1.34, 0, 3.59, 2.72, 6.78)
      box(iron, 0, 2.78, 0, 3.94, 0.22, 7.13)
      for (const sign of [-1, 1]) {
        box('glass', sign * 1.802, 1.61, 0, 0.13, 1.41, 5.5)
        for (let j = -10; j <= 10; j++) box(wood, sign * 1.811, 0.477, j * 0.306, 0.13, 0.94, 0.237)
      }
    })
  at(-60.5, 73.9, 0, () => {
    ring('brick', 0, 0, 0, 3.88, 7.6)
    for (const y of [1.2, 4.4, 7.59]) ring(ashlar, 0, y, 0, 4, 0.22)
    dome(lead, 0, 7.8, 0, 3.53, 3.52)
    ring(iron, 0, 11.3, 0, 0.074, 1.74)
  })
  at(-36.8, 128.7, 0, () => {
    for (const a of [0, PI / 2]) {
      box('clubWindow', 0, 5.78, 0, 28.3, 11.6, 7, a)
      box(lead, 0, 12, 0, 28.9, 1.22, 7.5, a)
      for (const sign of [-1, 1]) box('brick', sign * 12 * cos(a), 7, sign * 12 * sin(a), 4, 14, 7.5, a)
    }
    ring('brick', 0, 12, 0, 6.7, 4)
    dome(iron, 0, 16, 0, 6.8, 6.72)
    ring(iron, 0, 22.72, 0, 0.109, 1.6)
  })
  // Retain a clear avenue to Queen's House, framed by the paired oaks.
  function plant(x, z, h, close = false, oak = false) {
    const d = hypot(x + 51, z - 4)
    const east = x > -29 && d < 260
    const habit = Math.abs(Math.sin(x * 67.3 + z * 37.5))
    const mature = oak || (east && habit < 0.73)
    tree(
      x + 51,
      z - 4,
      h * (east ? 0.86 + 0.27 * habit : 1),
      close || (east && d < 145),
      false,
      mature,
      height(x, z) - 0.16,
    )
    // Layer lower, off-axis branches on the older spreading crowns.
    if (east && d < 110 && mature) {
      const root = height(x, z)
      const t = x * 0.73 + z
      tree(
        x + 51 + 0.36 * cos(t),
        z - 4 + 0.36 * sin(t),
        h * (0.61 + habit * 0.19),
        true,
        false,
        false,
        root - 0.14,
      )
      if (habit > 0.87)
        tree(x + 51 - 0.28 * cos(t), z - 4 - 0.28 * sin(t), h * 0.74, true, false, true, root - 0.17)
    }
    if (east && d > 63 && habit > 0.55) {
      const X = x + 6 * sin(x),
        Z = z + 7 * cos(z)
      tree(X + 51, Z - 4, h * (0.32 + 0.24 * habit), false, false, true, height(X, Z) - 0.18)
    }
  }
  for (const [x, z, h, oak] of [
    [-88.8, -6.8, 15.3, true],
    [-98, 3, 5],
    [-67.3, 36.9, 4.4],
    [-64, 44.5, 18, true],
    [-69, 49, 14],
    [-51, 66, 16, true],
    [-48, 71, 13],
    [-39, 88, 15],
    [-38, -13, 11.4, true],
    [-28, -15, 13],
    [-14.8, 3, 17, true],
    [-8, 13, 14],
    [-15, 26, 19, true],
    [-119, -31, 10],
    [-154, 19, 19],
    [-124, 46, 20],
  ])
    plant(x, z, h, !!oak, !!oak)
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 18; j++) {
      const v = -132 - 13 * j
      plant(...project(sign * (j < 2 ? 39 : 84), v), j < 2 ? 22 : 15 + rand() * 7, j === 0, j === 0)
      if (j > 2 && j % 2) plant(...project(sign * (98 + rand() * 38), v), 16 + rand() * 7)
    }
    for (let j = 0; j < 16; j++) plant(...project(sign * (17 + rand() * 4), 47 + j * 9 + 1.5*sin(7.8*j+sign)), 14 + rand() * 8)
  }
  for (let j = 0; j < 45; j++) {
    const a = 0.22 + j * 0.107,
      r = 122 + rand() * 65
    plant(-51 + sin(a) * r, 4 - cos(a) * r, 16 + rand() * 9)
  }
  for (let j = 0; j < 22; j++) plant(34 + rand() * 160, -146 + rand() * 302, 13 + rand() * 11)
  for (let j = 0; j < 10; j++) plant(-125 + rand() * 44, 49 + rand() * 59, 11 + rand() * 9)
  // Dense belts close off the eastern and southern park, with breaks
  // on the Grand Ascent and towards the masts on Greenwich Peninsula.
  for (let j = 0; j < 60; j++) {
    const a = 0.345 + j * 0.078,
      r = 201 + rand() * 32
    plant(-51 + r * sin(a), 4 - r * cos(a), 21 + rand() * 12)
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const u = sign * (72 + rand() * 31),
        v = -65 - 21 * j
      const [x, z] = project(u, v)
      plant(x, z, x + 51 < 0.17 * (4 - z) && x > -51 ? 10 : 16 + rand() * 6)
    }
    for (let j = 0; j < 5; j++) plant(...project(sign * (31 + rand() * 3), 46 + 9 * j), 9 + rand() * 6)
  }
  for (let j = 0; j < 5; j++) plant(-83 - j * 4, -7 - j * 2.9, 4.8 + rand() * 3)
  for (let j = 0; j < 4; j++) plant(-68 + 2.8 * j, 39 + 4.8 * j, 5 + rand() * 3)
  // Irregular clusters along the avenue, with clear lawn between the groups.
  for (let i = 0; i < 46; i++) {
    const az = 0.38 + i * 0.094
    const r = 252 + 47 * sin(i * 2.76)
    const x = r * sin(az),
      z = -r * cos(az)
    for (let j = 0; j < 5; j++) {
      const u = x + 12 * sin(j * 2.7 + i),
        v = z + 15 * cos(j * 2.4 + i)
      tree(u, v, 9 + 6 * (1 + sin(i * 32 + j * 14)), false, false, j === 0, height(u - 51, v + 4) - 0.42)
    }
  }
  for (let j = 0; j < 19; j++) {
    const x = 72 + 9 * j,
      z = 17 + sin(j * 0.45) * 4
    plant(x, z, 16 + 5 * sin(j * 2.4), false, j % 3 !== 1)
    if (j % 3) plant(x + 7, z + 15, 12 + 6 * cos(j), false, true)
  }
  for (let j = 0; j < 94; j++) {
    const a = 0.75 + j * 0.019,
      d = 265 + 46 * sin(j * 2.34)
    const x = d * sin(a),
      z = -d * cos(a)
    tree(x, z, 6 + 4 * sin(j * 6.7), false, false, j % 3 === 0, height(x - 51, z + 4) - 0.51)
  }
  // Queen's House and the museum colonnades, aligned with the restored vista.
  at(-260.5, -353, axis, () => {
    const base = -35
    box(white, 0, base + 5, 0, 35, 18, 44)
    box(ashlar, 0, base + 6, 0, 35.77, 0.37, 44.74)
    box(white, 0, base + 14, 0, 36, 0.89, 45)
    box(white, 0, base + 14.68, 21, 35.44, 0.46, 1.56)
    box(lead, 0, base + 14.55, 0, 33, 0.63, 41)
    for (const sign of [-1, 1]) {
      box('pearlWindow', sign * 80, base + 3, 0, 19, 19, 49)
      box(white, sign * 80, base + 12, 0, 20, 1.3, 50)
      box(lead, sign * 80, base + 13, 0, 18, 1.7, 48)
      box(white, sign * 44, base + 6.16, 10, 55, 1.25, 5.23)
      box(lead, sign * 44, base + 6.94, 10, 56, 0.4, 5.66)
      for (let n = 0; n < 22; n++) box(white, sign * (18 + n * 2.47), base + 2.4, 12, 0.53, 6.9, 0.54)
      for (const x of [10, 14]) box(white, x * sign, base + 15, 14, 1.45, 4, 1.93)
    }
    for (let n = 0; n < 4; n++) box(white, 0, base + 0.28 * n, 23.7, 14.12, 0.43, 4.84 - 0.67 * n)
    box('364651', 0, base + 9.7, 22.1, 12.48, 6.5, 0.23)
    for (let n = -3; n <= 3; n++) ring(white, n * 2, base + 6.23, 22.55, 0.41, 7, 0.32, 8)
    for (let n = -4; n <= 4; n++)
      for (const y of [3, 9.54])
        if (abs(n) > 1 || y === 3) box('glass', n * 3.66, base + y, 22.16, 1.57, 3.21, 0.32)
  })
  for (const [x, z, sign] of [
    [-403, -556, -1],
    [-353, -583, 1],
  ])
    at(x, z, axis, () => {
      box('pearlWindow', sign * 24, -30, 1, 64, 21.8, 17)
      box(lead, sign * 24, -18.9, 1, 64, 2, 17)
      box('pearlWindow', sign * 46, -32, 31, 18, 19, 65)
      box(lead, sign * 46, -22, 31, 18, 2.3, 65)
      box(ashlar, 0, -20, 0, 14, 7, 14)
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6
        ring(white, sin(a) * 5.97, -17, cos(a) * 5.97, 0.52, 8, 0.44, 6)
      }
      ring(ashlar, 0, -17, 0, 5.61, 8)
      for (let i = 0; i < 14; i++) {
        const a = (i * PI) / 7
        box('glass', sin(a) * 5.57, -13, cos(a) * 5.57, 1.37, 5, 0.44, a)
      }
      ring(white, 0, -9, 0, 6.4, 1.13)
      dome(lead, 0, -8, 0, 6.03, 7.55)
      ring(ashlar, 0, -0.5, 0, 1.7, 3.85)
      dome(lead, 0, 3.35, 0, 1.91, 1.93)
      ring('c5994a', 0, 5.28, 0, 0.21, 2.87)
    })
  for (let i = 0; i < 46; i++) {
    const u = rand() * 530 - 265
    if (abs(u) > 24) plant(...project(u, -460 - rand() * 110), 15 + rand() * 10)
  }
  for (let j = 0; j < 20; j++) {
    const u = j * 12 - 114
    if (abs(u) > 26) plant(...project(u, -452 - rand() * 24), 16 + rand() * 4)
  }
  // Docklands. Heights and centroids of the main Canary Wharf towers from OSM.
  const towers = [
    [-1770, -2749, 240, 33],
    [-1356, -2996, 235, 55],
    [-1200, -2561, 218, 41],
    [-1046, -2700, 205, 43],
    [-1211, -3051, 200, 57],
    [-1249, -2893, 200, 69],
    [-1743, -2918, 186, 31],
    [-1293, -2538, 179, 34],
    [-1541, -2636, 176, 32],
    [-946, -2457, 173, 34],
    [-853, -2666, 170, 47],
    [-744, -2644, 160, 35],
    [-1575, -2608, 160, 32],
    [-997, -3016, 156, 64],
    [-1349, -2730, 153, 52],
    [-1446, -2769, 153, 73],
    [-1171, -2733, 151, 76],
    [-1080, -2191, 150, 32],
    [-828, -2431, 147, 36],
    [-1215, -2432, 147, 35],
    [-670, -3231, 144, 35],
    [-1717, -2667, 140, 30],
    [-971, -2729, 138, 30],
    [-1395, -2360, 131, 29],
    [-1027, -2862, 130, 58],
    [-1621, -2580, 125, 34],
    [-1266, -2457, 122, 30],
    [-927, -2683, 118, 49],
    [-628, -3233, 112, 28],
    [-1324, -2359, 112, 25],
    [-1474, -3240, 111, 53],
    [-796, -2653, 109, 31],
    [-702, -2523, 102, 23],
  ]
  const skins = ['seaWindow', 'silverWindow', 'gridWindow', 'blueWindow', 'bronzeWindow', 'pearlWindow']
  function tower(x, z, h, w, i) {
    const top = h - 41,
      crown = i === 1 ? 29 : 0
    const k = skins[i % skins.length]
    at(x, z, -0.12, () => {
      if (i === 3) {
        ring(k, 0, -43, 0, w / 2, h + 2, w / 2, 28)
        for (let n = 0; n < 28; n++) ring(white, 0, -43 + (n * h) / 28, 0, w * 0.519, 1.32, w * 0.519, 24)
      } else {
        box(k, 0, (top - crown - 55) / 2, 0, w, h + 14 - crown, w * 0.91)
        box(lead, 0, top - crown, 0, w + 0.78, 1.36, w * 0.91 + 0.78)
        if (i === 1) shape(lead, new T.CylinderGeometry(0, w * 0.72, 29, 4).rotateY(PI / 4), 0, top - 14.5, 0)
        if (i !== 1 && h > 105) box('8fa49a', 0, top + 1.54, 0, w * 0.72, 3.44, w * 0.72)
        if (h > 140)
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              box(white, w * a * 0.49, (top - crown - 41) / 2, w * b * 0.454, 1.58, h - crown, 1.58)
      }
    })
    if (h >= 145) beacon(x + 51, top + 4, z - 4, 'low')
  }
  towers.forEach(([x, z, h, w], i) => tower(x, z, h, w, i))
  // Low-rise Greenwich, Isle of Dogs and the more distant City clusters.
  for (let j = 0; j < 337; j++) {
    const a = -1.38 + rand() * 2.27,
      r = 800 + rand() * 3370
    const h = 6 + rand() * (r > 1750 ? 43 : 13)
    tower(-51 + r * sin(a), 4 - r * cos(a), h, 26 + rand() * 48, 10 + j)
  }
  for (const [x, z, w, h] of [
    [-5460, -3990, 1040, 278],
    [76, -3900, 580, 152],
    [1290, -2100, 460, 126],
    [-2740, -2100, 290, 121],
  ]) {
    for (let j = 0; j < 23; j++)
      tower(x + w * (rand() - 0.5), z + rand() * 470, 52 + rand() * (h - 52), 31 + rand() * 26, j + 12)
  }
  at(-6033, -2920, 0, () => {
    shape('seaWindow', new T.CylinderGeometry(2, 52, 310, 5), 0, 113, 0)
    for (const a of [-1, 1])
      shape('silverWindow', new T.BoxGeometry(4, 298, 24).rotateZ(a * 0.126), 19 * a, 115, 0)
  })
  // Millennium Dome and its twelve yellow support masts.
  at(240, -2760, 0, () => {
    dome(white, 0, -39, 0, 182, 51)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      shape(
        'daaf44',
        new T.CylinderGeometry(1.8, 2.8, 102, 7).rotateX(0.22).rotateY(a),
        117 * sin(a),
        10,
        117 * cos(a),
      )
    }
  })
}
