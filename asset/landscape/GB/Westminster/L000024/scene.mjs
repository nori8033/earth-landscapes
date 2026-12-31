// Bridge pavement is the local zero. The mid-tide surface, quays and
// approaches are independent of the digital terrain model's river bed.
export default function westminster({ T, box, shape, ring, tree, startSection, beacon }) {
  const pi = Math.PI,
    tau = 2 * pi,
    water = -8.8
  const ash = 'c9bca5',
    pale = 'e2d7c3',
    white = 'e5e3dc',
    slate = '444454',
    iron = '46525a',
    brick = '93443d',
    copper = '629486',
    road = '505357',
    plain = 'ac9887'
  let seed = 50759
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function bar(k, x, y, z, X, Y, Z, w, d = w) {
    const dir = new T.Vector3(X - x, Y - y, Z - z)
    const g = new T.BoxGeometry(w, d, dir.length()).applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir.normalize()),
    )
    shape(k, g, (x + X) / 2, (y + Y) / 2, (z + Z) / 2)
  }
  function land(k, pts, y) {
    const contour = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)))
    shape(
      k,
      new T.ExtrudeGeometry(contour, { depth: 12 + y, bevelEnabled: false }).rotateX(-pi / 2),
      0,
      -12,
      0,
    )
  }
  function grove(x, z, X, Z, n, lo, hi, y = -5) {
    for (let i = 0; i < n; i++) {
      const u = (i + random()) / n
      tree(
        x + (X - x) * u + 4 * random() - 2,
        z + (Z - z) * u + 5 * random() - 2,
        lo + (hi - lo) * random(),
        true,
        false,
        true,
        y,
      )
    }
  }
  box('thames', 0, water - 0.5, 0, 11000, 1, 11000)
  const west = [
    [-956, 2500],
    [-740, 1800],
    [-447, 1380],
    [-326, 1000],
    [-266, 690],
    [-224, 560],
    [-206, 340],
    [-170, 4],
    [-166, -32],
    [-151, -222],
    [-99, -541],
    [-52, -687],
    [324, -1100],
    [1200, -1300],
  ]
  const east = [
    [-725, 2500],
    [-451, 1820],
    [-201, 1450],
    [-77, 1020],
    [4, 719],
    [37, 507],
    [68, 176],
    [86, 2],
    [91, -26],
    [126, -256],
    [157, -434],
    [206, -541],
    [307, -700],
    [1210, -1000],
  ]
  for (const [pts, s] of [
    [west, -1],
    [east, 1],
  ]) {
    land(plain, [...pts, [3000 * s, -3500], [3000 * s, 3000]], -5.61)
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [X, Z] = pts[i]
      bar('rampart', x, -7.4, z, X, -7.4, Z, 2.5, 5.02)
      bar(ash, x, -4.83, z, X, -4.83, Z, 2.57, 0.38)
      const n = Math.round(Math.hypot(x - X, z - Z) / 29)
      if (Math.abs(Z) < 710)
        for (let j = 0; j < n; j++) {
          const u = x + ((X - x) * j) / n,
            v = z + ((Z - z) * j) / n
          if (v > -33 && v < 5) continue
          box(iron, u, -3.32, v, 0.13, 3.1, 0.13)
          box('lamp', u, -1.63, v, 0.44, 0.48, 0.44)
        }
    }
  }
  // Continue both approaches behind the adjacent buildings. Road gradients
  // change at the landings while the pedestrian paths stay above the asphalt.
  const stop = startSection(-39.7, -10.7, (-2.57 * pi) / 180)
  for (const s of [-1, 1]) {
    const end = s < 0 ? 320 : 350
    const grade = (s < 0 ? -3.15 : -2.97) + 1.074
    const roadbed = (k, mid, d, h, t) => {
      const g = new T.BoxGeometry(end - 126, h, d).applyMatrix4(
        new T.Matrix4().makeShear((s * grade) / (end - 126), 0, 0, 0, 0, 0),
      )
      shape(k, g, (s * (end + 126)) / 2, -1.074 + grade / 2 + t - h / 2, mid)
    }
    roadbed(plain, 0, 25.24, 5, -0.2)
    roadbed(road, 0, 15.58, 0.15, -0.13)
    for (const side of [-1, 1]) {
      roadbed('777979', side * 10.19, 4.84, 0.29, 0)
      roadbed(ash, side * 7.81, 0.28, 0.29, 0)
      roadbed(brick, side * 6.9, 0.12, 0.013, -0.119)
      roadbed(white, side * 2.9, 0.092, 0.013, -0.119)
      for (let j = 0; j < 7; j++) {
        const x = 135 + j * 23,
          y = -1.074 + (grade * (x - 126)) / (end - 126)
        box(iron, s * x, y + 3.69, side * 9, 0.17, 7.48, 0.17)
        box('lamp', s * x, y + 7.41, side * 8.83, 0.64, 0.23, 0.87)
      }
    }
  }
  stop()
  function block(x, z, w, d, h, skin, cap = ash, y = -5.62, a = 0) {
    const end = startSection(x, z, a)
    box(skin, 0, y + h / 2, 0, w, h, d)
    box(cap, 0, y + h, 0, w + 0.48, 0.72, d + 0.48)
    box(iron, 0, y + h + 1.12, 0, w * 0.63, 1.62, d * 0.68)
    end()
  }
  // Westminster landing, Speaker's Green and Victoria Tower Gardens.
  land(
    'grass',
    [
      [-328, -9],
      [-173, -4],
      [-210, 292],
      [-225, 545],
      [-270, 672],
      [-325, 448],
    ],
    -5.47,
  )
  land(
    ash,
    [
      [-322, -67],
      [-174, -42],
      [-166, -28],
      [-171, 6],
      [-323, -7],
    ],
    -3.65,
  )
  land(
    ash,
    [
      [-303, -114],
      [-195, -101],
      [-203, -31],
      [-308, -32],
    ],
    -3.32,
  )
  box(ash, -235, -4, 6, 25, 2, 17, -0.11)
  for (let i = 0; i < 12; i++) box(ash, -174, -5.39 + i * 0.24, -61 + i * 2.5, 8, 2.8, 2.54, -0.08)
  for (let i = 0; i < 13; i++) box(ash, 94, -5.46 + i * 0.235, -53 + i * 2.1, 5, 2.8, 2.3, -0.16)
  grove(-223, 300, -239, 563, 31, 14, 24)
  grove(-242, 310, -272, 571, 23, 16, 25)
  grove(-311, 20, -325, 254, 19, 10, 18)
  grove(-361, -4, -483, -7, 13, 14, 22)
  grove(-357, -36, -473, -45, 14, 15, 22)
  block(-482, -28, 55, 39, 23, 'clubWindow', ash)
  box(slate, -481, 19, -25, 38, 4, 29)
  grove(-317, -42, -339, -190, 12, 9, 19)
  grove(-193, -39, -172, -237, 16, 9, 16)
  grove(-165, -237, -98, -659, 36, 15, 24)
  grove(-193, -284, -123, -535, 25, 17, 24)
  // Victoria Embankment and Westminster Pier.
  block(-148, -145, 12, 172, 1.44, iron, iron, water - 0.36, -0.056)
  box('atriumWindow', -145, -5.73, -155, 8, 2.6, 75, -0.056)
  box(white, -145, -4.24, -155, 10, 0.58, 77, -0.056)
  for (let i = 0; i < 10; i++) ring(iron, -147 + i * 0.91, water - 0.8, -65 - 17.6 * i, 0.49, 5, 0.48, 6)
  for (const z of [-95, -111]) bar(iron, -164, -4.86, z, -148, -7.02, z - 9, 3, 0.51)
  for (const [x, z, w, d, h, skin] of [
    [-221, -158, 43, 70, 28, 'clubWindow'],
    [-269, -151, 47, 72, 30, 'hotelWindow'],
    [-225, -225, 32, 52, 30, 'postWindow'],
    [-272, -231, 53, 38, 28, 'clubWindow'],
    [-308, -63, 26, 62, 27, 'hotelWindow'],
    [-397, -100, 110, 88, 31, 'postWindow'],
    [-369, -207, 128, 104, 29, 'clubWindow'],
  ]) {
    block(x, z, w, d, h, skin, pale, -5.6, -0.067)
    box('374053', x, h - 3, z, w * 0.91, 5, d * 0.88, -0.067)
    for (const s of [-1, 1]) {
      const X = x + w * 0.433,
        Z = z + s * d * 0.406
      box('postWindow', X, h * 0.5 - 3, Z, 6, h + 5, 6)
      ring(slate, X, h - 0.5, Z, 4.68, 6, 0.22, 4)
      ring(iron, X, h + 4, Z, 0.17, 4, 0.11, 5)
    }
    for (let j = 1; j <= 5; j++) box(pale, x, -5 + (j * h) / 5, z, w + 0.83, 0.55, d + 0.73, -0.067)
    for (let i = 0; i < 4; i++) box(ash, x + (i - 1.5) * w * 0.22, h - 1, z + d * 0.36, 1.7, 7, 2.5)
  }
  block(-246, -362, 73, 173, 35, 'postWindow')
  for (let j = 0; j < 4; j++) box(copper, -246, 32, -288 - 47 * j, 75, 5.5, 14)
  for (let i = 0; i < 27; i++) box(pale, -208.78, 12, -281 - i * 6.21, 1.41, 35, 0.85)
  for (let j = 0; j < 4; j++) box(ash, -246, 2 + j * 9, -362, 75, 0.75, 175)
  grove(-196, -52, -186, -156, 9, 15, 21)
  // Somerset House and the riverside hotels beyond the Embankment.
  for (let i = 0; i < 5; i++) {
    const x = -146 + i * 46,
      z = -719 - i * 31
    const h = [34, 31, 27, 22, 27][i]
    block(x, z, 46, 47, h, i === 3 ? 'clubWindow' : 'postWindow', ash)
    box(slate, x, h - 3, z, 45, 5, 46)
    if (i < 3)
      for (const s of [-1, 1]) {
        box('clubWindow', x + s * 19, h - 3, z + 18, 8, 12, 8)
        ring(slate, x + s * 19, h + 3, z + 18, 6.2, i === 0 ? 12 : 7, 0.23, 4)
      }
  }
  // Parliament Square, the Abbey and Whitehall.
  block(-449, 129, 123, 41, 34, 'sandWindow')
  for (const x of [-495, -482]) {
    box(ash, x, 29, 127, 11, 69, 11)
    ring(slate, x, 63, 127, 5, 7, 0, 4)
  }
  for (const x of [-514, -557, -604])
    for (const z of [-94, -1, 100, 191]) block(x, z, 37, 69, 23 + random() * 13, 'clubWindow')
  // Principal hospital buildings and the surviving Nightingale wards.
  land(
    'grass',
    [
      [85, 10],
      [184, 16],
      [168, 90],
      [77, 85],
    ],
    -4.89,
  )
  grove(90, 32, 81, 128, 9, 8, 14)
  grove(80, 134, 49, 452, 25, 6, 13)
  grove(172, 80, 159, 206, 12, 9, 17)
  grove(59, 454, 28, 665, 20, 13, 24)
  block(214, 59, 79, 62, 27, 'wardWindow', pale, -5.5, -0.066)
  for (let i = 0; i < 6; i++) box(pale, 214, -0.48 + 4.16 * i, 59, 81, 0.92, 64, -0.066)
  grove(113, 22, 168, 29, 5, 8, 11)
  ring(ash, 119, -4.87, 43, 11.5, 0.78, 11.5, 26)
  ring('afb7bc', 119, -4.09, 43, 10.8, 0.08, 10.8, 26)
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9
    ring('303337', 119 + Math.sin(a) * 2, -4.02, 43 + Math.cos(a) * 2, 0.74, 2.21, 0.32, 6)
  }
  block(208, 144, 79, 71, 44, 'wardWindow', iron, -5.5, -0.105)
  const hospital = startSection(122, 128, -0.105)
  box('postWindow', 0, 2, 0, 62, 15, 65)
  box('silverWindow', 0, 27, 0, 65, 36, 67)
  for (let i = 0; i <= 9; i++) box(white, 0, 9 + 4 * i, 0, 66, 1.15, 68)
  for (const s of [-1, 1])
    for (let j = -5; j <= 5; j++) {
      box(white, s * 32.68, 27, j * 6, 0.54, 36, 0.41)
      box(white, j * 6, 27, s * 33.64, 0.44, 36, 0.55)
    }
  for (let j = -4; j <= 4; j++) box(pale, -31.34, 1.7, j * 6.92, 1.12, 15.4, 1.13)
  box(white, 0, 46.45, 0, 42, 3, 40)
  hospital()
  for (let j = 0; j < 4; j++) {
    const x = 87 - 6 * j,
      z = 206 + 52 * j
    const end = startSection(x, z, -0.111)
    box('clubWindow', 0, 7, 0, 53, 25, 20)
    for (const h of [-1, 4, 9, 14, 19]) box(pale, 0, h, 0, 54, 0.46, 21)
    box(slate, 0, 21, 0, 53, 3, 19)
    for (let i = -2; i <= 2; i++) box(ash, -26.53, 8, i * 3, 0.41, 25, 0.37)
    for (const s of [-1, 1]) {
      box('hotelWindow', -25, 8, s * 9, 5, 27, 5)
      ring(slate, -25, 21.5, s * 9, 3.77, 6, 0, 4)
      ring(ash, -25, 27, s * 9, 0.33, 2, 0.18, 6)
    }
    end()
  }
  block(136, 305, 25, 214, 26, 'clubWindow')
  block(179, 264, 64, 43, 35, 'blueWindow')
  // The triangular island has three rounded corners. The full-height atrium
  // faces the bridge between two limestone fins.
  const perimeter = new T.CatmullRomCurve3(
    [[285,-34],[289,-56],[304,-61],[332,-51],[353,-36],[351,-24],
     [332,-6],[307,5],[295,2],[288,-13]].map(([x,z]) => new T.Vector3(x,0,z)), true,
  ).getSpacedPoints(120)
  const outline = perimeter.slice(0,-1).map(p => [p.x,p.z])
  land(plain, outline, -2.1)
  for (let i=0;i<120;i++) {
    const a=perimeter[i], b=perimeter[i+1]
    const x=(a.x+b.x)/2, z=(a.z+b.z)/2
    const t=Math.atan2(a.z-b.z,b.x-a.x), w=a.distanceTo(b)+.045
    const atrium=x<291 && z>-23 && z<-7
    const pane=(key,y,h,d,offset=0) =>
      box(key,x+offset*Math.sin(t),y,z+offset*Math.cos(t),w,h,d,t)
    pane('atriumWindow',.38,5.22,1.4)
    pane('27282a',2.92,.5,2.55)
    box('37383a',a.x,0,a.z,.34,6.3,1.63,t)
    pane(atrium?'325664':'294152',21.17,36.5,.68)
    for (let j=0;j<11;j++) {
      const y=3+j*3.3
      pane(atrium?'416974':(i+j)%5===0?'698295':'475f70',y+1.27,2.5,.86)
      if (!atrium) {
        if ((3*i+j)%7<2) pane('suiteWindow',y+1.27,2.4,.88)
        box((i+j)%4===0?'b5bcc3':'838e9c',x,y+1.25,z,.105,2.5,1.26,t)
        pane('78868d',y+2.75,.08,1.42)
      }
      pane(atrium?'293f45':'212d36',y+2.56,atrium?.09:.26,1.02)
    }
    pane('b7b8b2',39.45,.46,1.19)
    pane('hotelWindow',40.71,2.1,.82)
    pane(white,41.98,.46,1.18)
    box(iron,a.x,21,a.z,.15,42,1.05,t)
    if (!atrium && i%3===0) box(i%2?'959b9b':'857971',a.x,21,a.z,.28,36,1.55,t)
    if (x<292 && Math.min(Math.abs(z+23),Math.abs(z+7))<.89) pane(white,21,37,1.9)
    if (atrium) pane(iron,3.2,.36,6)
  }
  const roof = new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
  shape(iron,new T.ShapeGeometry(roof).rotateX(-pi/2),0,42,0)
  block(449,10,82,49,36,'clubWindow',pale,-5.65,.28)
  block(520,33,86,54,42,'blueWindow',iron)
  for (let i=0;i<7;i++) tree(372+12*i,10,9+i%3,true,false,true,-5)
  // South of the junction the curved corner continues down to street level.
  block(335,43,38,45,62,'squareWindow',iron,-5.7,-.22)
  ring('344048',317,-5.7,32,21,67,21,64)
  for(let i=0;i<19;i++) {
    ring('63757e',317,-5.7+i*3.52,32,21.1,2.42,21.1,64)
    ring('d4d2cb',317,-3.28+i*3.52,32,21.23,.54,21.23,64)
  }
  for(let i=0;i<84;i++) {
    const t=tau*i/84
    box(iron,317+21.1*Math.cos(t),27.8,32+21.1*Math.sin(t),.18,67,.16)
  }
  block(221,-51,58,58,29,'clubWindow',pale,-5.65,-.19)
  // Continuous masonry below the river terraces, down past low water.
  const terrace=startSection(-248.6,143.5,-6.75*pi/180)
  box('rampart',42,-7.54,0,19,6.46,272)
  box(ash,42,-4.2,0,19.6,.38,272)
  for(let i=-16;i<=16;i++) box(plain,51.55,-6.8,8*i,.73,5.2,1.06)
  terrace()
  for (let i = 0; i < 3; i++) {
    block(232 + 10 * i, -152 - 51 * i, 34, 45, 33, 'clubWindow', ash, -5, -0.25)
    block(297 + 16 * i, -171 - 54 * i, 43, 53, 30, 'postWindow')
  }
  for (const [x, z, w, d, h] of [
    [232, -309, 46, 47, 75],
    [228, -364, 62, 51, 89],
    [276, -371, 37, 52, 62],
    [254, -432, 43, 54, 69],
  ]) {
    block(x, z, w, d, h, 'pearlWindow', white, -5, -0.21)
    box('clubWindow', x, h - 1, z, w * 0.83, 7, d * 0.81, -0.21)
  }
  grove(151, -265, 177, -442, 18, 9, 17)
  grove(179, -294, 196, -442, 14, 12, 20)
  // London Eye pontoon, gangways and mooring dolphins.
  bar(iron, 50, -7.74, -207, 66, -7.74, -348, 9, 1.5)
  for (const [x, z] of [
    [52, -222],
    [55, -260],
    [64, -330],
  ]) {
    bar(white, x, -6.98, z, 115, -5.66, z + 13, 4, 0.88)
    ring(iron, x, water - 0.5, z, 0.85, 7, 0.85, 8)
  }
  for (const z of [-204, -312]) bar(white, 110, -5.66, z - 9, 54, -7.18, z - 27, 2, 0.6)

  // The arches and brick approach piers of Lambeth Bridge frame the
  // upstream view. Vauxhall's tower group rises beyond the bend.
  const endLambeth = startSection(-125, 691, -0.156)
  box(brick, 0, 0.72, 0, 295, 1.37, 17)
  for (const s of [-1, 1]) {
    box(ash, 0, 1.7, 8.42 * s, 295, 0.75, 0.5)
    for (let i = -3; i <= 3; i++) {
      const x = 46 * i
      ring('rampart', x, water - 1, 7 * s, 3.8, 8.6, 3.25, 8)
      box(plain, x, -4.7, 0, 5.4, 9.44, 16)
      if (i === 3) continue
      for (let j = 0; j < 12; j++) {
        const p = (j * pi) / 12,
          q = ((j + 1) * pi) / 12
        bar(
          brick,
          x + 23 - 21 * Math.cos(p),
          -5 + 5 * Math.sin(p),
          8 * s,
          x + 23 - 21 * Math.cos(q),
          -5 + 5 * Math.sin(q),
          8 * s,
          1.14,
          0.94,
        )
      }
    }
    for (const x of [-140, 140]) ring(ash, x, 1, 8 * s, 1.3, 13, 0.52, 4)
  }
  endLambeth()
  for (const [x, z, h] of [
    [-287, 1700, 182],
    [-168, 1840, 144],
    [-108, 1780, 170],
    [-327, 1920, 201],
    [-392, 2020, 164],
    [-61, 1900, 134],
    [-464, 1900, 132],
  ]) {
    const shade = x < -300 ? 'silverWindow' : 'blueWindow'
    block(x, z, 44, 39, h, shade, iron)
    for (let j = 0; j < 16; j++) box(iron, x, (h * (j + 1)) / 17 - 5, z, 45, 0.86, 41)
    for (const s of [-1, 1]) box(white, x + 20 * s, h / 2 - 5, z - 20, 2.6, h, 2)
    box('silverWindow', x + 4, h - 4, z, 32, 15, 24)
    beacon(x, h + 4, z, 'low')
  }
  // Continuous mid-rise landscape outline behind Lambeth Bridge.
  for (let i = 0; i < 22; i++) {
    const x = 20 - 22 * i,
      z = 1560 + random() * 100,
      h = 22 + random() * 29
    block(x, z, 30, 41, h, ['clubWindow', 'pearlWindow', 'blueWindow'][i % 3])
  }
  for (let i = 0; i < 11; i++) {
    block(58 - i * 16, 743 + 64 * i, 69, 48, 25 + random() * 25, 'pearlWindow')
    block(-344 - i * 12, 766 + i * 55, 57, 55, 19 + random() * 24, 'postWindow')
  }
  grove(34, 566, -12, 803, 17, 13, 24)
  grove(-277, 715, -312, 966, 20, 12, 21)
  // The railway runs continuously into Charing Cross and the viaduct
  // behind Royal Festival Hall. Short stair runs meet each river walk.
  const viaduct = startSection(62, -605, (-24.4 * pi) / 180)
  for (const s of [-1, 1]) {
    box(iron, 251 * s, 1.19, 0, 142, 1.33, 27)
    box('rampart', 243 * s, -2.4, 0, 125, 6, 25)
    for (let j = -3; j <= 3; j++)
      for (const sign of [-1, 1]) box('afb7bc', 248 * s, 2.14, j * 3.62 + sign * 0.72, 136, 0.24, 0.14)
    for (const side of [-1, 1]) {
      bar(ash, 159 * s, 1.23, side * 19.35, 180 * s, -5.49, side * 19.35, 5, 1.1)
      box('rampart', 184 * s, -2.1, side * 19.35, 8, 6.7, 5)
    }
  }
  box('atriumWindow', -262, 14, 0, 105, 27, 77)
  for (let j = -3; j <= 3; j++) box(white, -208, 14, j * 5, 0.98, 24, 0.64)
  for (let j = 0; j < 4; j++) box(white, -208, 5 + j * 4, 0, 0.98, 0.5, 47)
  for (const s of [-1, 1]) box('postWindow', -246, 14, s * 33, 103, 34, 17)
  for (let i = 0; i < 12; i++) {
    const a = (pi * i) / 12,
      b = (pi * (i + 1)) / 12
    const d = (a + b) / 2
    shape(
      iron,
      new T.BoxGeometry(108, 1.2, 5.9).rotateX(-d - pi / 2),
      -260,
      19 + 19 * Math.sin(d),
      22 * Math.cos(d),
    )
    bar(
      pale,
      -206,
      19 + 19 * Math.sin(a),
      22 * Math.cos(a),
      -206,
      19 + 19 * Math.sin(b),
      22 * Math.cos(b),
      1.45,
    )
  }
  viaduct()
  block(320, -602, 85, 59, 36, 'postWindow')
  block(369, -551, 74, 45, 54, 'pearlWindow')
  // Low roofscape beyond Whitehall, Waterloo and the South Bank.
  for (let i = 0; i < 92; i++) {
    const a = (tau * i) / 92,
      r = 840 + 430 * random()
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    if ((z > 430 && x > -355 && x < 30) || (z < -570 && x > 30 && z < -760 && z > -1240)) continue
    const h = 21 + random() * 36
    block(x, z, 31 + random() * 48, 42, h, ['postWindow', 'hotelWindow', 'clubWindow', 'pearlWindow'][i % 4])
  }
  for (let i = 0; i < 14; i++) {
    block(-331 - random() * 77, 342 + i * 47, 65, 41, 23 + random() * 24, 'clubWindow')
    block(331 + random() * 100, 182 + i * 47, 52, 43, 20 + random() * 28, 'hotelWindow')
  }
  for (let j = 0; j < 17; j++) {
    const h = 21 + random() * 18,
      x = -179 + 46 * j,
      z = -839 - j * 33
    block(x, z, 46, 43, h, ['postWindow', 'pearlWindow', 'clubWindow'][j % 3])
    box(j % 3 === 0 ? slate : ash, x, h - 3, z, 38, 6, 31)
  }
  grove(-46, -685, 187, -983, 29, 13, 21)
  // Keep the urban silhouette continuous beyond the sharp bend at Vauxhall.
  for (let i = 0; i < 9; i++) block(-505 - 37 * i, 1620 + 55 * i, 48, 48, 25 + random() * 47, 'pearlWindow')
  // Set out the hospital forecourt behind the riverside retaining wall.
  for (let i = 0; i < 12; i++) {
    const x = 90 + i * 6
    box(iron, x, -4, 18, 0.12, 2.14, 0.12)
  }
  for (const y of [-3.07, -3.82]) box(iron, 123, y, 18, 66, 0.12, 0.14)
  box(ash, 126, -4.87, 23, 77, 0.13, 4)
  box(ash, 148, -4.87, 45, 4, 0.15, 45)
  for (const s of [-1, 1]) {
    const end = startSection(280, -876, (-62 * pi) / 180)
    box(road, 218 * s, 2.66, 0, 66, 0.48, 24.4)
    box(plain, 217 * s, -1.64, 0, 68, 8.15, 24.4)
    for (const edge of [-1, 1]) box(ash, 218 * s, 2.92, edge * 10, 66, 0.24, 4.35)
    end()
  }
}
