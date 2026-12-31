import { nursery } from '../../../../../garden.mjs'
// Dimensions in metres, in the block grid measured from GSI orthophotography.
// The main road diverges a further 3 degrees from the development's axis.
export default function ropponmatsu({ box, shape, T, ring, tree, startSection }) {
  const axis = (26 * Math.PI) / 180,
    c = Math.cos(axis),
    s = Math.sin(axis)
  const ink = '30363b',
    iron = '55595a',
    white = 'e7e1d8',
    blue = '325083',
    aqua = '167459',
    red = '983637',
    cream = 'd7c8b1',
    coal = '202733',
    gold = 'd5a431',
    grey = 'a49e98',
    stone = 'c3bbb2'
  const pos = (x, z) => [c * x + s * z, c * z - s * x]
  const plant = (x, z, h, y = 0.12, close = true) => tree(...pos(x, z), h, close, false, false, y)
  const local = (x = 0, z = 0, a = 0) => startSection(...pos(x, z), axis + a)
  const groundPlane = new T.PlaneGeometry().rotateX(-Math.PI / 2)
  const line = (k, x, z, w, d, y) => shape(k, groundPlane, x, y, z, w, 1, d)
  function slab(k, x, z, w, d, h, b = 0) {
    box(k, x, b + h / 2, z, w, h, d)
  }
  let seed = 40133
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const spray = nursery(T, shape, rand)
  function underplant(x, z, w, d, base, h) {
    slab('514433', x, z, w, d, 0.04, base - 0.04)
    for (let i = 0; i < w * d * 9; i++) {
      const u = x + (rand() - 0.5) * (w - 0.22),
        v = z + (rand() - 0.5) * (d - 0.2)
      spray(
        i % 6 === 0 ? 7 : i % 3 ? 0 : 1,
        u,
        base - 0.01,
        v,
        0.53 + rand() * 0.31,
        h * (0.69 + rand() * 0.39),
      )
    }
  }
  // DEM5A at the corner is 2.72 m. At the museum it is 2.87 m.
  // Grade rises to 3.2 by the courts and to 3.4 towards the river.
  let end = local()
  slab('505357', 0, 0, 1500, 1500, 0.65, -0.79)
  slab('paving', -108, -86, 228, 159, 0.5, -0.49)
  slab('paving', 107, -86, 180, 150, 0.5, -0.49)
  slab('paving', -104, 92, 220, 121, 0.55, -0.43)
  slab('paving', 125, 92, 212, 121, 0.55, -0.43)
  slab('paving', 15, 211, 400, 100, 0.85, -0.38)
  slab('sarsen', -191, 60, 86, 55, 0.82, -0.38)
  slab('paving', -86, -125, 360, 54, 0.4, -0.46)
  end()
  end = local(0, 0, 0.054)
  for (const [x, width, sign] of [
    [-98, 208, -1],
    [121, 208, 1],
  ]) {
    const limit = sign < 0 ? 2.1 : 0
    slab('paving', x, -4.1 - limit / 2, width, 19.1 - limit, 0.464, -0.47)
    if (limit) {
      slab('paving', x - limit / 2, 4.4, width - limit, 2.1, 0.464, -0.47)
      ring('silver', 3.9, -0.16, 3.35, 2.13, 0.171, 2.13, 40)
      ring('paving', 3.9, -0.147, 3.35, 1.94, 0.16, 1.94, 40)
      for (let j = 0; j < 14; j++)
        for (let i = 0; i < 3; i++)
          ring('efc154', 5.64 + i * 0.089, 0.025, 0.97 + j * 0.197, 0.028, 0.015, 0.028, 6)
      line(gold, 5.73, 2.255, 0.286, 2.79, 0.025)
    }

    slab('silver', x - limit / 2, 5.49, width - limit, 0.19, 0.2, -0.19)
    slab('paving', x - 1.5, 37, width - 3, 24, 0.492, -0.38)
    slab('silver', x - 1.5, 25, width - 3, 0.19, 0.35, -0.22)
    line(gold, x, 2.92, width, 0.32, 0.017)
    line(gold, x - 1.5, 27.3, width - 3, 0.34, 0.144)
    for (const k of [-1, 1]) {
      const half = sign === 1 ? 26 : -5,
        len = 264
      const mid = half + (sign * len) / 2
      line('884847', mid, 15.2 + k * 7.76, len, 1.19, -0.129)
      line('3a6480', mid, 15.2 + k * 1.4, len, 0.84, -0.129)
      line(white, mid, 15.2 + k * 0.14, len, 0.13, -0.12)
      line(stone, mid, 15.2 + k * 9.28, len, 0.135, -0.121)
      for (let i = 0; i < 35; i++) {
        const u = half + sign * (i * 7.5 + 2.45)
        for (const d of [3.2, 6.33]) line(white, u, 15.2 + k * d, 3.4, 0.15, -0.118)
        if (i % 2 === 0)
          for (const j of [-1, 1])
            box('3a6480', u, -0.122, 15.2 + k * 8.86 + j * 0.215, 1.05, 0.031, 0.22, k * j * 0.49)
      }
    }
  }
  for (const x of [-1.5, 22]) {
    for (let i = 0; i < 19; i++) line(white, x, 6.2 + i, 5.7, 0.48, -0.111)
    line(gold, x, 4.16, 0.4, 2.6, 0.021)
    line(gold, x, 26.2, 0.4, 2.6, 0.149)
    line(gold, x, 5.11, 3.3, 0.42, 0.023)
    line(gold, x, 25.5, 3.3, 0.42, 0.151)
    line(white, x < 0 ? -6 : 26.5, x < 0 ? 10.38 : 20.12, 0.5, 9, -0.109)
  }
  for (let i = 0; i < 11; i++) line(white, 6.46 + i, 2.82, 0.49, 4.2, -0.108)
  for (let i = 0; i < 11; i++) line(white, 5.46 + i, 27.74, 0.49, 4.4, -0.108)
  // Inset iron covers and storm drains are set just below the crossing paint.
  const cover = new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2)
  for (const [x, z] of [
    [8.6, 5.47],
    [11.9, 17.72],
    [-4.9, 8.95],
    [18.29, 20.76],
    [38, 12.1],
    [-24, 19.4],
  ]) {
    for (const [r, y, k] of [
      [0.418, -0.137, iron],
      [0.373, -0.134, coal],
      [0.337, -0.131, iron],
      [0.304, -0.128, ink],
    ]) {
      shape(k, cover, x, y, z, r, 1, r)
    }
    for (let i = -5; i <= 5; i++) {
      const half = Math.sqrt(0.084 - i * i * 0.0025)
      line(iron, x + i * 0.05, z, 0.018, 2 * half, -0.124)
    }
    for (const sign of [-1, 1]) line(coal, x, z + sign * 0.235, 0.09, 0.035, -0.119)
  }
  // Slab joints and pale gutters on both sides of Route 202.
  for (const [start, finish, z] of [
    [-152, 3.9, 5.52],
    [17, 182, 5.52],
    [-157, 4.5, 24.94],
    [17, 183, 24.94],
  ]) {
    const dir = z > 10 ? -1 : 1
    const mid = (start + finish) / 2
    line('787c7e', mid, z + dir * 0.12, finish - start, 0.22, -0.132)
    const step = (finish - start) / Math.ceil((finish - start) / 1.12)
    for (let j = 0; j * step < finish - start; j++) {
      const x = start + step * j
      line(iron, x, z + dir * 0.13, 0.014, 0.208, -0.127)
      if (Math.abs(x) < 44) line(grey, x, z - dir * 0.03, 0.014, 0.158, z < 10 ? 0.012 : 0.132)
    }
  }
  // Interlocking bands of grey and rose aggregate pavers in the new plaza.
  for (let i = -15; i < 1; i++)
    for (let j = 0; j < 8; j++) {
      const x = i * 2.7 + 1.03,
        z = 36 + j * 2.7
      if ((x < -12 && z > 43) || (x > -9 && z > 46)) continue
      line('968c85', x, z, 2.686, 2.686, 0.128)
      line('b7aaa2', x, z, 2.447, 2.447, 0.132)
      for (let k = -2; k <= 2; k++)
        for (let l = -2; l <= 2; l++) {
          line(
            Math.abs(k) + Math.abs(l) < 2 ? 'ac9085' : (k * l * i) % 4 ? stone : 'b7aaa2',
            x + 0.48 * k,
            z + 0.48 * l,
            0.469,
            0.469,
            0.135,
          )
        }
    }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 17; i++) {
      const x = -15 - i * 1.82,
        z = -2.27 + j * 1.81
      line('968c85', x, z, 1.8, 1.79, 0.011)
      line((i + j) % 3 ? 'b7aaa2' : stone, x, z, 1.67, 1.67, 0.013)
      line('ac9085', x, z, 0.51, 0.51, 0.014)
    }
  // Longitudinal drainage and direction arrows before the stop lines.
  for (const sign of [-1, 1]) {
    const x = sign > 0 ? 33 : -13
    for (let j = 0; j < 3; j++) {
      const z = 15.25 + sign * (1.51 + j * 3.26)
      line(white, x, z, 3.21, 0.157, -0.107)
      for (const side of [-1, 1])
        shape(
          white,
          groundPlane,
          x - sign * 1.21,
          -0.105,
          z + side * 0.193,
          1,
          1,
          0.144,
          side * sign * -0.439,
        )
    }
  }
  // Tactile guidance and large aggregate pavers at the waiting area.
  for (let i = -24; i <= 10; i++)
    for (let j = -9; j < 10; j++) {
      if (i >= 7 && j >= 6 && Math.hypot(i * 0.56 - 3.63, j * 0.56 - 3.08) > 2.08) continue
      const color = [stone, grey, 'b7aaa2', stone, stone, 'b7aaa2'][
        (171 + i * i + 3 * j * j + i * 7 + j * 11) % 6
      ]
      line(color, i * 0.56, j * 0.56, 0.547, 0.547, 0.007)
    }
  // Short blue guidance arrows and dashed lines carry through the junction.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const u = 2.94 + i * 4.89
      for (const sign of [-1, 1])
        box('3a6480', u, -0.117, 15.25 + side * 8.17 + sign * 0.217, 1.02, 0.033, 0.31, side * sign * 0.49)
      line(white, u, 15.25 + side * 3.14, 1.74, 0.132, -0.107)
    }
  }
  for (let j = 0; j < 5; j++) line('efc154', -4.5, 2.79 + j * 0.065, 20, 0.025, 0.021)
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 3; j++) ring('efc154', -3 + i * 0.26, 0.021, 4.98 + j * 0.13, 0.041, 0.012, 0.038, 7)
  for (const [start, finish, z] of [
    [-112, -5, 5.25],
    [25, 133, 5.3],
    [-80, -6, 25.22],
    [26, 81, 25.25],
  ]) {
    const y = z < 10 ? 0 : 0.12
    const bays = Math.ceil((finish - start) / 2.65)
    for (let i = 0; i <= bays; i++) {
      const x = start + ((finish - start) * i) / bays
      slab(ink, x, z, 0.08, 0.09, 0.91, y)
      slab(iron, x, z, 0.12, 0.12, 0.16, y)
    }
    for (const h of [0.25, 0.54, 0.79]) box(ink, (start + finish) / 2, y + h, z, finish - start, 0.046, 0.063)
  }
  end()
  end = local()
  for (const x of [5.75, 16.32]) {
    line(white, x, 92, 0.13, 124, -0.111)
    slab(stone, x + (x < 10 ? -0.3 : 0.3), 92, 0.19, 124, 0.3, -0.17)
    for (let i = 0; i < 24; i++) {
      const z = 33 + i * 5
      line(white, 11, z, 0.115, 2, -0.11)
      if (i < 13 && x < 10) line(white, 11, -4 - i * 5, 0.13, 2, -0.12)
    }
  }
  for (const x of [19.4, 3, -7]) {
    for (let i = 0; i < 10; i++) {
      const z = 46 + i * 10 + (x < 0 ? 2 : 0)
      slab(stone, x, z, 2.1, 6, 0.24, 0.11)
      underplant(x, z, 1.93, 5.84, 0.35, 0.58)
      plant(x, z, 6.1 + ((i * 3) % 4), 0.41, i < 6)
    }
  }
  for (let i = 0; i < 8; i++) {
    plant(-26 - 9 * i, 34, 7.7 + i * 0.4, 0.14, i < 4)
    plant(74 + 8 * i, 23, 6.4 + (i % 3), 0.14, false)
    for (let j = 0; j < 3; j++) plant(36 + i * 3.5 + j * 1.07, 39.4, 1.61 + (i % 3) * 0.34, 36.99, false)
    plant(65 + i * 1.28, 34.5, 4.8 + (i % 2), 21.13, false)
  }
  // Flush sidewalks meet the kerbs and continue to the next junction.
  slab('paving', 17.8, 91, 2.39, 122, 0.34, -0.22)
  slab('paving', 17.68, -45, 1.38, 80, 0.32, -0.34)
  slab('paving', 5, -70, 2, 17, 0.33, -0.32)
  for (const x of [6.14, 16.81]) {
    line(white, x, -36.9, 0.108, 72, -0.118)
    slab(stone, x + (x < 10 ? -0.165 : 0.165), -37, 0.18, 71, 0.18, -0.15)
  }
  for (let i = 0; i < 11; i++) line(white, 6.42 + i, -74.1, 0.48, 3.11, -0.111)
  for (let i = 0; i < 11; i++) line(white, 6.29 + i, 149.2, 0.48, 3.67, -0.111)
  line(white, 8.51, -2.85, 4.7, 0.41, -0.117)
  line(white, 13.72, 31.83, 4.72, 0.41, -0.117)
  // South court complex. Tall narrow fins remain visible at the end of the avenue.
  slab('blueWindow', 20, 191, 106, 36, 52, 0.44)
  for (let i = 0; i <= 72; i++) slab(white, -33 + (i * 106) / 72, 172.68, 0.19, 0.81, 52, 0.44)
  for (let i = 0; i < 13; i++) slab(iron, 20, 172.66, 106, 0.7, 0.54, 0.44 + i * 4.32)
  slab(iron, 20, 191, 107, 37, 1, 52)
  slab('silverWindow', 61, 138, 65, 56, 29, 0.26)
  for (let i = 0; i <= 7; i++) slab(white, 61, 138, 65.9, 56.9, 0.46, 0.26 + i * 4.12)
  for (let i = 0; i <= 11; i++) slab(white, 28.28, 110 + i * 5, 0.87, 0.38, 29, 0.26)
  end()
  // Landscaped traffic island, pedestrian bollards and court entrance.
  ring(stone, 11, -0.14, 158.82, 6.35, 0.42, 6.35, 36)
  ring('527036', 11, 0.28, 158.82, 5.72, 0.66, 5.47, 36)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const x = 11 + Math.sin(a) * 4.59,
      z = 158.82 + Math.cos(a) * 4.59
    ring('38542c', x, 0.72, z, 1.59, 1.16, 1.27, 9)
    if (i % 2 === 0) plant(x, z, 5.58 + 0.71 * i, 0.82, false)
  }
  plant(11, 158, 10.8, 0.85, false)
  slab(iron, 10, 170, 26, 6.51, 0.37, 5.39)
  slab('atriumWindow', 10, 172, 22, 4, 4.69, 0.72)
  for (let i = -3; i <= 3; i++) slab(white, 10 + i * 4, 167, 0.48, 0.61, 5.03, 0.46)
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 5; i++) ring(ink, 11 + dir * 6, 0.13, -1 + 32 + i * 2, 0.083, 0.96, 0.082, 7)
  }
  // MJR. Brick end panels flank stepped stacks of white projecting balconies.
  function apartment(x, z, a, len, depth, n) {
    const stop = local(x, z, a)
    slab('squareWindow', 0, 0, len, depth, 43.7)
    slab('8d5146', 0, 0, len - 1, depth - 0.4, 44)
    slab('8d5146', 0, 0, len + 0.12, depth - 4, 43.3)
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const y = 0.4 + i * 3.14
        slab(white, 0, 0, len + 0.48, depth + 0.53, 0.23, y)
        slab(white, 0, dir * (depth / 2 + 0.87), len, 1.75, 0.29, y)
        if (i === 0) continue
        slab('acbabc', 0, dir * (depth / 2 + 1.67), len, 0.13, 0.94, y + 0.22)
        slab(white, 0, dir * (depth / 2 + 1.69), len, 0.19, 0.085, y + 1.17)
        for (let j = 0; j <= n * 2; j++)
          slab(white, len * (j / (n * 2) - 0.5), dir * (depth / 2 + 1.73), 0.068, 0.074, 1, y + 0.2)
      }
      for (let j = 0; j <= n; j++)
        slab(
          j % 3 ? white : '8d5146',
          len * (j / n - 0.5),
          dir * (depth / 2 + 0.66),
          j % 3 ? 0.28 : 1.12,
          2.48,
          44,
        )
      for (let j = -1; j < 2; j++) slab(white, dir * (len / 2 + 0.14), j * 4.3, 0.21, 0.21, 44)
    }
    slab(white, 0, 0, len + 0.43, depth + 0.6, 0.6, 44)
    slab(cream, 0, 0, len * 0.34, depth * 0.73, 2.6, 44)
    stop()
  }
  apartment(-22, 79, Math.PI / 2, 68, 16, 11)
  apartment(-79, 79, Math.PI / 2, 68, 16, 10)
  apartment(-50.5, 123, 0, 73, 16, 12)
  apartment(-18, 47, 0, 11, 16, 2)
  // Shop signs and wayfinding. Rows are monochrome, rasterized Noto Sans CJK.
  const letters = {
    u: [0, 0, 0, 0, 0, 14560, 14560, 14560, 14560, 14560, 14560, 14560, 15584, 16320, 15232, 0, 0, 0],
    t: [0, 0, 384, 384, 384, 4064, 4064, 384, 384, 384, 384, 384, 896, 3968, 3840, 0, 0, 0],
    m: [0, 0, 0, 0, 0, 29132, 65532, 59324, 50972, 49948, 49948, 49948, 49948, 49948, 49948, 0, 0, 0],
    p: [0, 0, 0, 0, 0, 3680, 8160, 14816, 14560, 12512, 12512, 14560, 14560, 8160, 3808, 224, 224, 224],
    R: [0, 0, 2016, 8160, 7264, 14432, 14432, 7264, 8160, 4064, 3680, 3168, 7264, 6240, 14432, 0, 0, 0],
    六: [
      0, 768, 768, 768, 768, 131070, 131070, 0, 0, 6240, 14448, 12336, 24632, 24600, 49164, 114702, 98310, 0,
    ],
    本: [
      0, 768, 768, 768, 768, 131070, 1920, 1984, 4032, 7008, 13104, 29496, 58140, 122862, 66306, 768, 768,
      768,
    ],
    松: [
      0, 25624, 26136, 17944, 50712, 50046, 99096, 98712, 72120, 2172, 3164, 27742, 25626, 50715, 34328,
      130968, 262040, 65552,
    ],
    駅: [
      0, 64764, 130814, 99894, 100094, 100094, 99894, 100094, 130614, 13878, 9982, 26240, 26358, 26366, 49850,
      50059, 99296, 65888,
    ],
    前: [
      0, 12336, 12336, 14432, 131070, 0, 49404, 51708, 51596, 51708, 51708, 51596, 51708, 51708, 49548, 49548,
      61932, 28900,
    ],
    地: [
      0, 6168, 6424, 6552, 121112, 129406, 113982, 106392, 104920, 104920, 104728, 121208, 55612, 71950,
      196866, 98560, 130816, 0,
    ],
    下: [0, 0, 131070, 131070, 768, 768, 768, 3840, 7936, 29440, 58112, 768, 768, 768, 768, 768, 768, 256],
    鉄: [
      0, 4664, 5752, 4812, 131014, 130943, 4604, 4496, 6398, 131070, 14352, 14550, 14420, 27772, 26320, 50174,
      98718, 65664,
    ],
    ア: [0, 0, 0, 131068, 131068, 49152, 25344, 13056, 6912, 2816, 768, 384, 384, 192, 224, 112, 48, 0],
    パ: [
      0, 49152, 122880, 204800, 126048, 55392, 6240, 12384, 12336, 12336, 24624, 24600, 57368, 49164, 49164,
      49158, 0, 0,
    ],
    マ: [0, 0, 0, 0, 131068, 49156, 57344, 24576, 12288, 6192, 3296, 1984, 896, 1792, 3584, 7168, 2048, 0],
    ン: [0, 0, 0, 24, 56, 224, 33216, 98432, 49152, 24576, 28672, 14336, 3584, 1920, 1008, 120, 8, 0],
    シ: [0, 0, 32, 224, 448, 384, 4, 32796, 49272, 24608, 28672, 14336, 3584, 1920, 992, 248, 24, 0],
    ョ: [0, 0, 0, 0, 0, 0, 16368, 16368, 12288, 12288, 16368, 16368, 12288, 12288, 12288, 16368, 16368, 0],
    ッ: [0, 0, 0, 0, 0, 0, 16768, 25368, 25360, 25392, 12336, 12288, 6144, 3072, 1536, 896, 448, 64],
    プ: [
      0, 114688, 212992, 221184, 131068, 24576, 24576, 24576, 12288, 12288, 6144, 7168, 3584, 1792, 960, 496,
      96, 0,
    ],
    M: [
      0, 0, 0, 28728, 28728, 30840, 30840, 26712, 27864, 27864, 25752, 26520, 26520, 25368, 25368, 24600, 0,
      0,
    ],
    c: [0, 0, 0, 0, 0, 0, 3840, 8064, 192, 224, 96, 96, 96, 192, 6592, 8064, 0, 0],
    D: [0, 0, 0, 4080, 7792, 6192, 12336, 12336, 12336, 12336, 12336, 12336, 14384, 6192, 4080, 2032, 0, 0],
    o: [0, 0, 0, 0, 0, 0, 1920, 4064, 6240, 6256, 12336, 12336, 14384, 6240, 7392, 4032, 0, 0],
    n: [0, 0, 0, 0, 0, 0, 3936, 8160, 6368, 6240, 6240, 6240, 6240, 6240, 6240, 6240, 0, 0],
    a: [0, 0, 0, 0, 0, 0, 1920, 4064, 6144, 6144, 8064, 6592, 6240, 6240, 7776, 8128, 0, 0],
    l: [0, 0, 768, 768, 768, 768, 768, 768, 768, 768, 768, 768, 768, 768, 768, 1792, 0, 0],
    d: [0, 0, 6144, 6144, 6144, 6144, 8064, 8160, 6240, 6256, 6192, 6192, 6192, 6240, 7392, 8128, 0, 0],
    '’': [0, 0, 768, 1792, 1536, 512, 768, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    s: [0, 0, 0, 0, 0, 0, 3968, 4032, 192, 192, 960, 3840, 7168, 6144, 3296, 4032, 0, 0],
  }
  const plane = new T.PlaneGeometry()
  function print(text, color, x, y, z, size, spacing = 1) {
    Array.from(text).forEach((ch, l) => {
      letters[ch].forEach((row, j) => {
        for (let i = 0; i < 18; i++) {
          if ((row >> i) & 1) {
            const start = i
            while (i < 17 && (row >> (i + 1)) & 1) i++
            const u = (l - (text.length - 1) * 0.5) * spacing + (start + i - 17) / 38
            shape(
              color,
              plane,
              x + u * size,
              y + (size * (8.5 - j)) / 19,
              z,
              ((i - start + 1) * size) / 19,
              (1.018 * size) / 19,
              1,
            )
          }
        }
      })
    })
  }
  // Metro entrances have a gently undulating stainless roof and green door frames.
  function subway(x, z, w, d, dir) {
    const stop = local(x, z, dir)
    const base = dir === 0 ? 0 : 0.12
    slab(stone, 0, 0, w, d, 0.68, base)
    const h = (u) => 4.65 + 0.64 * Math.sin(u * 0.38 + 0.5)
    const n = Math.round(w / 1.24),
      step = w / n
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * step - w / 2,
        y = h(u) + base
      slab('bronzeWindow', u, 0, step + 0.005, d, y - base - 0.68, base + 0.68)
      for (const k of [-1, 1]) {
        slab(iron, u, k * d * 0.505, step, 0.114, 0.111, base + 0.71)
        slab(iron, u, k * d * 0.505, step, 0.114, 0.081, base + 3.36)
        slab(iron, u, k * d * 0.505, step, 0.114, 0.117, y - 0.139)
      }
      shape(
        'silver',
        new T.BoxGeometry(step + 0.04, 0.155, d + 0.33).rotateZ(Math.atan(0.243 * Math.cos(u * 0.38 + 0.5))),
        u,
        y,
        0,
      )
      for (const k of [-1, 1]) slab(iron, u - step / 2, (k * d) / 2, 0.084, 0.17, y - base, base)
    }
    for (const dir of [-1, 1]) {
      for (let j = 0; j <= 3; j++)
        slab(
          iron,
          dir * (w / 2 + 0.05),
          d * (j / 3 - 0.5),
          0.097,
          0.109,
          h(dir * (w / 2 - step / 2)) - 0.05,
          base,
        )
    }
    for (const k of [-1, 1]) slab(aqua, k * 1.7, d / 2 + 0.19, 0.18, 0.38, 3.14, base)
    slab(aqua, 0, d / 2 + 0.19, 3.57, 0.38, 0.26, base + 3.12)
    slab(ink, 0, d / 2 + 0.12, 3.21, 0.17, 3.11, base)
    for (const k of [-1, 1]) slab('glass', 0.805 * k, d / 2 + 0.23, 1.55, 0.05, 2.52, base + 0.03)
    slab('lamp', 0, d / 2 + 0.24, 3.19, 0.055, 0.34, base + 2.69)
    print('六本松駅', ink, 0, base + 2.862, d / 2 + 0.283, 0.282)
    for (const side of [-1, 1]) {
      slab('silver', side * 1.58, d / 2 + 0.234, 0.046, 0.109, 2.65, base)
      slab('silver', side * 0.09, d / 2 + 0.256, 0.043, 0.111, 0.66, base + 0.84)
      slab(white, side * 0.8, d / 2 + 0.266, 1.54, 0.04, 0.047, base + 1.22)
    }
    slab(blue, 2.24, d / 2 + 0.3, 0.76, 0.43, 1.26, base + 3.31)
    slab('lamp', 2.24, d / 2 + 0.53, 0.74, 0.05, 0.39, base + 4.15)
    print('地下鉄', white, 2.24, base + 3.81, d / 2 + 0.548, 0.222)
    stop()
  }
  subway(-9, 31, 22, 4.2, Math.PI)
  subway(28, -5.4, 17.4, 4.6, 0)
  subway(48.5, 27.7, 14.7, 3.69, Math.PI)
  end = local()
  // Waist-high protective posts.
  for (let i = 0; i < 7; i++) {
    ring(ink, 25 + i * 1.64, 0.12, 30.31, 0.074, 0.818, 0.074, 7)
    ring('silver', 25 + i * 1.64, 0.84, 30.31, 0.079, 0.052, 0.079, 7)
  }
  // Shops around the northwestern crossing.
  function shop(x, z, w, d, h, color, awning, floors, skin = 'shopWindow') {
    slab(color, x, z, w, d, h)
    slab(white, x, z, w + 0.24, d + 0.23, 0.2, h)
    const edge = z + d / 2
    slab(skin, x, edge, w - 0.56, 0.17, 2.84, 0.18)
    for (let k = 0; k <= floors; k++) {
      const y = 3.52 + ((h - 3.52) * k) / floors
      slab(stone, x, edge, w, 0.36, 0.13, y)
      if (k < floors) slab('bronzeWindow', x, edge, w * 0.81, 0.14, ((h - 3.52) / floors) * 0.57, y + 0.68)
    }
    slab(awning, x, edge + 0.43, w + 0.13, 1.13, 0.52, 2.82)
    slab('lamp', x, edge + 0.87, w * 0.75, 0.12, 0.056, 2.755)
    // Stainless rails, panel reveals and paired door handles.
    const bays = Math.round(w / 1.43)
    for (let i = 0; i <= bays; i++) {
      const u = x + w * 0.907 * (i / bays - 0.5)
      slab(iron, u, edge + 0.14, 0.055, 0.11, 2.74, 0.09)
      if (i > 0 && i < bays) slab(stone, u, edge + 0.099, 0.055, 0.094, h - 3.41, 3.4)
    }
    for (const y of [0.19, 1.06, 2.2, 2.69]) slab(iron, x, edge + 0.142, w - 0.4, 0.077, 0.052, y)
    for (const side of [-1, 1]) {
      slab('silver', x + side * 0.117, edge + 0.226, 0.037, 0.084, 0.58, 0.816)
      slab(ink, x + side * 0.9, edge + 0.142, 0.072, 0.114, 2.71)
      slab(ink, x + side * w * 0.44, edge + 0.12, 0.103, 0.147, h - 0.3, 0.24)
      for (let j = 1; j < h; j += 2.15) slab(grey, x + side * w * 0.44, edge + 0.12, 0.157, 0.186, 0.057, j)
    }
    slab(iron, x, edge + 0.489, w + 0.16, 1.061, 0.04, 3.34)
    slab(stone, x, edge + 0.92, w + 0.124, 0.164, 0.067, 2.787)

    for (const k of [-1, 1]) slab(iron, x + k * w * 0.445, edge + 0.07, 0.13, 0.22, 2.93)
    slab(grey, x, z, w * 0.35, d * 0.42, 1.01, h)
  }
  // Two-sided shop at the corner, including the chamfered red awning,
  // display cases and taped clerestory panes visible from the crossing.
  const pink = 'b74759'
  slab('e2dacc', 1.4, -9.4, 5.84, 10, 6.43)
  slab(cream, 1.4, -9.4, 5.96, 10.1, 0.13, 6.41)
  for (let i = 0; i <= 9; i++) {
    slab(stone, 4.328, -4.41 - i * 1.09, 0.025, 0.023, 3.4, 3)
    slab(stone, -1.48 + i * 0.64, -4.391, 0.019, 0.022, 3.4, 3)
  }
  slab('shopWindow', 1.22, -4.38, 4.99, 0.09, 2.53)
  slab('shopWindow', 4.34, -6.16, 0.09, 2.52, 2.51)
  for (let j = 0; j <= 5; j++) slab('80685d', -1.22 + j * 0.988, -4.3, 0.083, 0.15, 2.49)
  for (const j of [-1, 1]) {
    slab(cream, 4.37, -6.12 + j * 1.27, 0.27, 0.35, 2.56)
    slab(cream, 1.27 + j * 2.73, -4.4, 0.46, 0.21, 2.54)
  }
  for (let j = 0; j < 3; j++) {
    const x = -0.17 + j * 1.4
    slab('80685d', x, -4.1, 1.37, 0.46, 0.68)
    slab('b7c3c5', x, -4.14, 1.37, 0.36, 0.49, 0.68)
    for (let row = 0; row < 2; row++) {
      slab(white, x, -4.08, 1.38, 0.32, 0.03, 0.83 + row * 0.23)
      for (let k = 0; k < 6; k++)
        slab(
          [cream, 'a7685a', white, gold][(j + k + row) % 4],
          x - 0.53 + k * 0.21,
          -3.953,
          0.174,
          0.16,
          0.1,
          0.86 + row * 0.23,
        )
    }
    slab('lamp', x, -4.05, 1.36, 0.18, 0.024, 1.16)
    // Aluminium channel and upright glass joints at the display counter.
    for (const sign of [-1, 1]) {
      slab('silver', x + sign * 0.67, -3.87, 0.032, 0.043, 0.53, 0.68)
      slab('silver', x + sign * 0.67, -4.08, 0.03, 0.46, 0.037, 1.2)
    }
    slab('silver', x, -3.87, 1.38, 0.044, 0.04, 1.2)
    slab('silver', x, -3.87, 1.38, 0.044, 0.04, 0.68)
  }
  slab('80685d', 4.77, -6.35, 0.68, 0.78, 0.74)
  slab(red, 4.68, -6.63, 0.54, 0.66, 0.53, 0.74)
  slab('lamp', 4.67, -6.2, 0.22, 1.94, 0.037, 2.39)
  slab('lamp', 1.21, -3.93, 4.65, 0.2, 0.042, 2.39)
  slab(iron, 4.39, -11.34, 0.18, 3.53, 2.82)
  for (let j = 0; j < 26; j++) slab(grey, 4.49, -11.34, 0.096, 3.32, 0.088, 0.105 * j)
  for (let j = 0; j < 2; j++) {
    slab(white, 4.59, -10.32 - j * 1.35, 0.54, 1.25, 0.92, 3.05)
    shape(
      iron,
      new T.CylinderGeometry(0.36, 0.36, 0.066, 16).rotateZ(Math.PI / 2),
      4.89,
      3.49,
      -10.32 - j * 1.35,
    )
    for (let i = -3; i <= 3; i++) box(stone, 4.94, 3.49 + i * 0.081, -10.32 - j * 1.35, 0.04, 0.026, 0.73)
  }
  for (let k = 0; k < 4; k++) {
    const z = -5.93 - k * 2.27
    slab('glass', 4.36, z, 0.12, 2.16, 1.05, 4.41)
    for (const sign of [-1, 1]) {
      slab('silver', 4.47, z + sign * 1.07, 0.088, 0.076, 1.09, 4.38)
      slab('silver', 4.47, z, 0.088, 2.12, 0.062, 4.915 + sign * 0.52)
      for (const a of [-1, 1])
        shape(cream, new T.BoxGeometry(0.04, 0.067, 1.38).rotateX(0.76 * a), 4.446, 4.93, z + sign * 0.515)
    }
  }
  slab('glass', 2.91, -4.34, 2.21, 0.14, 1.08, 4.41)
  for (const sign of [-1, 1]) {
    slab('silver', 2.91 + sign * 1.09, -4.25, 0.08, 0.063, 1.14, 4.37)
    slab('silver', 2.91, -4.25, 2.21, 0.066, 0.069, 4.91 + sign * 0.54)
    for (const a of [-1, 1])
      shape(cream, new T.BoxGeometry(1.43, 0.067, 0.036).rotateZ(0.76 * a), 2.91 + sign * 0.55, 4.95, -4.226)
  }
  slab(pink, 1.42, -3.37, 5.8, 0.12, 0.33, 2.39)
  slab(pink, 5.38, -5.96, 0.12, 3.09, 0.33, 2.39)
  shape('cd6977', new T.BoxGeometry(5.84, 0.07, 1.38).rotateX(0.68), 1.4, 3.13, -3.86)
  shape('cd6977', new T.BoxGeometry(1.38, 0.07, 3.14).rotateZ(-0.68), 4.89, 3.13, -5.95)
  box(pink, 4.84, 2.555, -3.89, 1.49, 0.33, 0.124, Math.PI / 4)
  const bevel = new T.BufferGeometry()
  bevel.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        4.32, 3.56, -4.41, 4.32, 2.68, -3.32, 5.42, 2.68, -4.41, 4.32, 3.56, -4.41, 5.42, 2.68, -4.41, 4.32,
        2.68, -3.32,
      ],
      3,
    ),
  )
  shape('cd6977', bevel, 0, 0, 0)
  end()
  // すしハウス / 唐いも館
  const house = [
    [
      0, 0, 3072, 3072, 262140, 262140, 3072, 3840, 4032, 3264, 6208, 7360, 8128, 3968, 3072, 1536, 960, 448,
      0,
    ],
    [0, 0, 112, 112, 48, 48, 48, 48, 48, 48, 48, 48, 48, 98352, 114736, 57440, 32736, 8128, 0],
    [
      0, 0, 0, 0, 6336, 14528, 12480, 12384, 24672, 24672, 49200, 49200, 49208, 98328, 98332, 229388, 65540,
      0, 0,
    ],
    [
      0, 512, 768, 768, 1792, 131068, 114716, 49164, 49164, 49164, 57356, 24576, 28672, 14336, 7168, 3840,
      1984, 128, 0,
    ],
    [
      0, 0, 0, 32752, 32760, 28672, 12288, 12288, 6144, 7168, 3584, 7936, 15232, 29120, 57568, 114808, 98332,
      0, 0,
    ],
  ]
  const potatoes = [
    [
      0, 1536, 1536, 262140, 3084, 65516, 131052, 101388, 262140, 101388, 35852, 131052, 12, 131052, 131044,
      98406, 131046, 131042, 32866,
    ],
    [0, 0, 0, 8, 24588, 24588, 49164, 49164, 49164, 98316, 98312, 98328, 197144, 197400, 824, 496, 480, 0, 0],
    [
      0, 0, 128, 192, 192, 4092, 4080, 192, 192, 24772, 53244, 51184, 98368, 98400, 114784, 49344, 32704,
      16256, 0,
    ],
    [
      0, 12336, 12408, 262092, 197564, 131894, 130814, 109772, 99580, 109820, 130244, 1276, 130060, 261228,
      197836, 197884, 261630, 261510, 66560,
    ],
  ]
  function lettering(text, x, z, a, y, pitch) {
    const stop = local(x, z, a)
    text.forEach((rows, l) =>
      rows.forEach((bits, j) => {
        for (let i = 0; i < 19; i++)
          if ((bits >> i) & 1) {
            const start = i
            while (i < 18 && (bits >> (i + 1)) & 1) i++
            box(
              white,
              (l - (text.length - 1) / 2 + ((start + i) / 2 - 9) / 20) * pitch,
              y + ((9 - j) * pitch) / 20,
              0.013,
              (pitch * (i - start + 1)) / 20,
              pitch * 0.052,
              0.016,
            )
          }
      }),
    )
    stop()
  }
  lettering(house, 1.67, -3.3, 0, 2.56, 0.249)
  lettering(house, 5.445, -5.93, Math.PI / 2, 2.56, 0.235)
  lettering(potatoes, 4.889, -3.841, Math.PI / 4, 2.56, 0.26)
  end = local()
  // The tactile path turns into the narrower shopping street.
  line(gold, 5.23, -29, 0.28, 63, 0.019)
  for (let i = 0; i < 3; i++) line('efc154', 5.14 + i * 0.096, -4.8, 0.032, 14, 0.023)
  for (let j = 0; j < 4; j++) {
    slab(ink, 5.65, -8.1 - j * 2.56, 0.102, 0.102, 0.87)
    slab(gold, 5.65, -8.1 - j * 2.56, 0.11, 0.11, 0.083, 0.69)
  }

  shop(-4, -11.3, 4.95, 13.8, 9.62, ink, ink, 2)
  shop(-12.3, -12.1, 11.58, 15.57, 14.56, white, ink, 3)
  shop(-25, -12, 13.6, 14.59, 11.25, cream, '80685d', 2)
  for (const y of [4.22, 7.74]) {
    slab(blue, -12.3, -4, 9.24, 0.37, 1.17, y)
  }
  for (const sign of [-1, 1])
    shape(
      gold,
      new T.TorusGeometry(0.235, 0.064, 6, 14, Math.PI),
      -16.8 + sign * 0.227,
      3.11,
      -3.18,
      1,
      1.49,
      1,
    )
  // Street name plaque and enamel signs visible from the near pavement.
  slab(ink, -18.26, -3.97, 0.14, 0.78, 2.44, 4.54)
  slab(blue, -18.04, -3.76, 0.35, 0.83, 2.14, 4.65)
  for (let j = 0; j < 6; j++) slab(white, -18.04, -3.332, 0.18, 0.028, 0.013, 4.92 + j * 0.24)
  for (const y of [4.22, 7.74]) {
    for (const side of [-1, 1]) slab('silver', -12.3, -3.79, 9.3, 0.089, 0.044, y + 0.585 + side * 0.58)
    for (const side of [-1, 1]) slab('silver', -12.3 + side * 4.625, -3.79, 0.058, 0.09, 1.232, y + 0.001)
    print('アパマンショップ', white, -12.3, y + 0.578, -3.75, 0.619)
    for (let j = 0; j < 4; j++)
      for (const sign of [-1, 1])
        slab(white, -12.3 + sign * 3.58, -3.754, 1.24 - j * 0.116, 0.039, 0.036, y + 0.78 - j * 0.126)
  }
  print('McDonald’s', white, -12.2, 3.076, -3.258, 0.54, 0.699)
  for (let i = 0; i < 5; i++) {
    const u = -10.2 - i * 1.06
    slab(ink, u, -4.22, 0.056, 0.18, 2.87)
    slab('silver', u, -4.09, 0.041, 0.027, 0.16, 1.28)
  }
  // Red fabric seams, projecting hem, refrigeration grille and rain pipe.
  for (let j = 0; j <= 6; j++)
    shape('b24a5d', new T.BoxGeometry(0.022, 0.036, 1.38).rotateX(0.68), -1.458 + 0.96 * j, 3.166, -3.84)
  for (let j = 0; j <= 3; j++)
    shape('b24a5d', new T.BoxGeometry(1.38, 0.036, 0.021).rotateZ(-0.68), 4.91, 3.16, -4.445 - j * 1.01)
  slab('983637', 1.42, -3.364, 5.8, 0.136, 0.037, 2.379)
  slab('983637', 5.389, -5.96, 0.137, 3.09, 0.037, 2.379)
  for (let j = 0; j < 6; j++) slab(iron, 4.41, -8.32, 0.08, 1.02, 0.059, 1.94 + j * 0.083)
  ring(stone, 4.455, 0, -9.056, 0.076, 6.38, 0.076, 9)
  for (const y of [0.47, 2.75, 4.93]) slab(iron, 4.415, -9.056, 0.231, 0.189, 0.044, y)
  for (let j = 0; j < 9; j++) {
    const x = -1.1 + j * 0.563
    slab(cream, x, -4.286, 0.015, 0.042, 1.08, 3.52)
    slab(cream, x, -4.286, 0.015, 0.042, 0.67, 5.67)
  }
  shop(1.4, -17.7, 6, 6.4, 12.42, cream, blue, 3)
  for (const dir of [-1, 1])
    shape('57413b', new T.BoxGeometry(4.46, 0.18, 6.82).rotateZ(dir * 0.72), 1.4 - dir * 1.63, 13.76, -17.7)
  for (let j = 0; j < 8; j++) {
    const z = -24 - j * 6.04
    slab(j % 2 ? '8d5146' : cream, 1, z, 7.2, 5.99, 6 + 3 * (j % 3))
    slab('shopWindow', 4.64, z, 0.19, 5.5, 5.45)
    slab([ink, blue, aqua, red][j % 4], 4.96, z, 1, 5.87, 0.56, 2.86)
  }
  for (let j = 0; j < 3; j++) {
    slab('bronzeWindow', 4.39, -17.7, 0.23, 4.39, 1.48, 3.97 + j * 2.94)
    slab(blue, 4.79, -17.7, 0.94, 4.51, 0.17, 5.42 + j * 2.94)
  }

  // Continuous mix of narrow frontages and apartment towers on Route 202.
  const skins = ['squareWindow', 'sandWindow', 'pearlWindow', 'bronzeWindow', 'gridWindow']
  function tower(x, z, w, d, h, id) {
    const key = skins[id % 5],
      color = [white, cream, grey, stone, '8d5146'][id % 5]
    slab(key, x, z, w, d, h)
    slab(color, x, z, w + 0.36, d + 0.47, 0.43, h)
    slab(white, x, z, w * 0.36, d * 0.47, 2.23, h + 0.26)
    if (Math.hypot(x, z) > 180) return
    if (x > 10 && z < -8 && z > -105 && x < 36) {
      for (let j = 0; j < 5; j++) {
        slab('bronzeWindow', x - w / 2 - 0.03, z + (j - 2) * 2.28, 0.19, 1.25, h - 4.7, 3.35)
        slab(white, x - w / 2 - 0.19, z + (j - 2) * 2.28 - 0.83, 0.21, 0.22, h - 0.3, 0.32)
      }
      if (z > -35) {
        slab(blue, x - w / 2 - 0.29, z + d / 2 + 0.21, 0.61, 1.09, 4.49, 3.54)
        for (const dir of [-1, 1])
          slab('silver', x - w / 2 - 0.602, z + d / 2 + 0.21 + dir * 0.509, 0.082, 0.054, 4.4, 3.61)
        for (let j = 0; j < 5; j++) {
          slab(white, x - w / 2 - 0.61, z + d / 2 + 0.21, 0.047, 0.51, 0.045, 4.23 + j * 0.68)
          slab('silver', x - w / 2 - 0.61, z + d / 2 + 0.16, 0.047, 0.41, 0.057, 4.39 + j * 0.68)
        }
      }
    }
    for (let k = 3.54; k < h; k += 3.27) {
      slab(color, x, z, w + 0.58, d + 1.49, 0.28, k)
      slab(iron, x, z + d / 2 + 0.61, w, 0.09, 0.58, k + 0.23)
    }
    for (const dir of [-1, 1]) slab(color, x + dir * (w * 0.5 - 0.64), z, 1.31, d + 1.62, h)
    slab('atriumWindow', x, z, w + 0.19, d + 0.13, 3.41)
    slab([ink, aqua, blue, red, white][id % 5], x, z + d / 2 + 0.42, w, 1.04, 0.49, 2.9)
  }
  tower(-46, -15, 21, 17, 35, 0)
  tower(-69, -17, 17, 19, 31, 2)
  tower(-88, -17, 19, 16, 15, 4)
  tower(-114, -17, 23, 14, 41, 0)
  tower(46, -15, 18, 13, 19, 3)
  tower(26, -20, 13, 17, 26, 1)
  for (let i = 0; i < 15; i++) {
    const x = 62 + i * 15
    tower(x, -15 - x * 0.052, 14, 12, [12, 9, 22, 33, 19, 12, 17, 38][i % 8], i)
    if (i > 4) tower(x, 37 - x * 0.05, 13, 16, [24, 14, 38, 11, 32][i % 5], i + 3)
    if (i > 4) tower(-x, 46 + x * 0.054, 14, 17, [14, 32, 15, 29, 36][i % 5], i + 2)
    if (i > 4) tower(-x, -16 + x * 0.053, 13, 15, [17, 24, 9, 35, 25][i % 5], i + 1)
  }
  for (let j = 0; j < 7; j++) {
    for (let i = -10; i < 11; i++) {
      const x = i * 23 + 6,
        z = -48 - j * 24
      if ((i === 0 && j < 3) || (i === -1 && j === 0)) continue
      tower(x, z, 14 + Math.abs(i % 7), 16, 7 + Math.abs((i * 73 + j * 31) % 28), j + Math.abs(i))
    }
  }
  for (let i = -9; i <= 9; i++) {
    for (const dir of [-1, 1])
      tower(dir * (304 + 11 * Math.abs(i % 3)), i * 19, 22, 18, 11 + Math.abs((11 * i) % 29), Math.abs(i))
    tower(i * 25, 256, 24, 19, 15 + Math.abs((i * 35) % 23), Math.abs(i))
  }
  end()
  // Opposite corner. Narrow shop entrances and residential slabs on the side street.
  function frontage(x, z, len, bays, color) {
    slab('shopWindow', x, z, 0.21, len, 3.19, 0.06)
    slab(color, x - 0.23, z, 0.54, len, 0.46, 2.78)
    slab('lamp', x - 0.28, z, 0.18, len - 0.32, 0.042, 2.738)
    slab(stone, x - 0.11, z, 0.21, len, 0.17)
    for (let j = 0; j <= bays; j++) {
      const u = z + len * (j / bays - 0.5)
      slab(iron, x - 0.156, u, 0.135, 0.069, 2.78)
      if (j === bays) continue
      const mid = u + len / (2 * bays)
      if (j % 3 === 1) {
        slab(white, x - 0.178, mid, 0.086, 0.74, 0.91, 0.72)
        slab(color, x - 0.235, mid, 0.038, 0.61, 0.45, 1.09)
        for (let k = 0; k < 3; k++)
          slab(iron, x - 0.235, mid, 0.039, 0.5 - 0.047 * k, 0.025, 0.827 + k * 0.067)
      }
    }
    for (const y of [1.92, 2.24]) slab(iron, x - 0.132, z, 0.105, len, 0.044, y)
  }
  frontage(18.99, -19.53, 14.24, 11, aqua)
  frontage(19.22, -32.93, 11.73, 8, blue)
  frontage(18.7, -49, 14.32, 9, red)
  slab('squareWindow', 24, -33, 9.64, 11.46, 7.41)
  slab(cream, 24, -33, 10.44, 11.88, 0.39, 7.38)
  for (let i = 0; i < 7; i++) {
    const z = -15 - i * 2.17
    slab(stone, 19.22, z, 0.64, 0.113, 2.69, 3.54)
    slab(iron, 18.75, z, 0.14, 0.112, 1.11, 3.47)
  }
  slab(iron, 18.72, -21.52, 0.081, 13.22, 0.084, 4.55)
  slab(cream, 19.32, -21.52, 1.39, 13.35, 0.13, 3.42)
  slab(cream, 19.32, -21.52, 1.39, 13.35, 0.13, 6.22)
  // Rear parcel edges remain behind the staggered street frontages on zoom.
  tower(17, -134, 16, 17, 18, 1)
  tower(13, -219, 49, 26, 30, 2)
  for (let i = -6; i < 7; i++) tower(34 * i, -237, 37, 21, 16 + Math.abs((i * 19) % 27), Math.abs(i))
  // Return facades close the sight lines at the bends beyond the crossings.
  end = local(0, 0, 0.054)
  for (const side of [-1, 1]) {
    slab('paving', side * 254, -6, 114, 21, 0.29, -0.29)
    slab('paving', side * 254, 35, 114, 18, 0.41, -0.29)
    for (let j = 0; j < 5; j++) {
      const x = side * (304 + j * 14),
        z = j * 16 - 18
      slab(skins[j], x, z, 21, 19, 19 + ((j * 13) % 25))
    }
    for (let j = 0; j < 3; j++) tower(side * (289 + j * 10), j * 18 - 11, 16, 16, 9 + j * 3, j + 2)
  }
  end()
  function signal(x, z, a, reach) {
    const stop = local(x, z, a)
    ring(ink, 0, 0, 0, 0.136, 6.23, 0.097, 12)
    ring(iron, 0, 0, 0, 0.17, 1.21, 0.159, 10)
    box(ink, reach * 0.5, 5.36, 0, Math.abs(reach) + 0.16, 0.13, 0.13)
    box(ink, reach, 5.37, 0, 1.36, 0.49, 0.27)
    for (const dir of [-1, 0, 1]) {
      shape(
        dir === 1 ? 'f6482e' : coal,
        new T.CylinderGeometry(0.157, 0.157, 0.083, 16).rotateX(Math.PI / 2),
        reach + dir * 0.412,
        5.37,
        0.155,
      )
      box(ink, reach + dir * 0.412, 5.573, 0.241, 0.34, 0.052, 0.31)
    }
    box(ink, 0, 3.14, 0.21, 0.49, 0.9, 0.31)
    box(iron, 0, 3.14, 0.051, 0.43, 0.81, 0.044)
    for (const y of [2.84, 3.46]) {
      ring(iron, 0, y, 0, 0.151, 0.067, 0.151, 12)
      for (const side of [-1, 1]) {
        box(ink, side * 0.188, y, 0.013, 0.066, 0.117, 0.085)
        box('silver', side * 0.188, y, -0.034, 0.031, 0.047, 0.015)
      }
    }
    for (let j = 0; j < 6; j++) box(coal, 0, 2.993 + j * 0.044, 0.023, 0.284, 0.024, 0.021)
    ring(iron, 0, 0.02, 0, 0.203, 0.136, 0.202, 14)
    ring(ink, 0, 1.22, 0, 0.175, 0.096, 0.175, 14)
    box(iron, 0, 1.62, -0.146, 0.134, 0.273, 0.073)
    box(white, 0, 1.62, -0.186, 0.109, 0.235, 0.021)
    for (let j = 0; j < 4; j++) box(ink, 0, 1.68 - 0.037 * j, -0.198, 0.077, 0.012, 0.007)
    box(iron, reach, 5.36, -0.158, 1.21, 0.398, 0.091)
    for (let k = 0; k < 6; k++) box(ink, reach, 5.22 + 0.055 * k, -0.216, 0.878, 0.029, 0.045)
    for (const side of [-1, 1]) box(ink, reach + side * 0.51, 5.37, -0.209, 0.072, 0.449, 0.061)

    for (const j of [-1, 1]) box(j === 1 ? 'f6482e' : aqua, 0, 3.14 + j * 0.21, 0.38, 0.138, 0.24, 0.04)
    if (Math.abs(reach) > 3.4) {
      box(white, reach * 0.54, 5.38, 0.14, 1.63, 0.52, 0.1)
      print('六本松駅前', blue, reach * 0.54, 5.395, 0.211, 0.283)
    }
    stop()
  }
  signal(19, 24.67, Math.PI, 4.45)
  signal(4.29, 26.31, Math.PI, -2.68)
  signal(3.03, 4.69, -Math.PI / 2, -2.43)
  signal(17.76, 3.3, 0, -3.6)
  end = local()
  for (let i = 0; i < 8; i++) {
    const x = 37 * i - 119
    for (const z of [4 - x * 0.054, 26 - x * 0.054]) {
      ring(iron, x, 0, z, 0.107, 8.28, 0.064, 9)
      box(ink, x, 8.26, z + (z < 12 ? 0.42 : -0.42), 0.29, 0.16, 1.11)
      box('lamp', x, 8.159, z + (z < 12 ? 0.44 : -0.44), 0.24, 0.055, 0.89)
    }
  }
  // Spans are single continuous meshes, pinned to the same coordinates as
  // the porcelain insulators. Each end of the run feeds a pole-mounted box.
  function cable(a, b, sag, radius = 0.026) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b)
    const control = A.clone().lerp(B, 0.5)
    control.y -= 2 * sag
    const curve = new T.QuadraticBezierCurve3(A, control, B)
    shape(coal, new T.TubeGeometry(curve, 12, radius, 5, false), 0, 0, 0)
  }
  const poleX = 17.64
  const spans = [-3, -22, -41, -60, -79]
  const lines = [
    [8.2, -0.82, 0.53],
    [8.2, 0.85, 0.72],
    [10.2, -0.9, 0.61],
    [10.2, 0.95, 0.49],
    [11.91, -0.96, 0.49],
    [11.91, 0, 0.56],
    [11.91, 0.94, 0.54],
  ]
  spans.forEach((z, i) => {
    ring(grey, poleX, -0.14, z, 0.187, 12.79, 0.14, 10)
    for (const y of [8.2, 10.2, 11.91]) {
      box(iron, poleX, y, z, 2.4, 0.107, 0.12)
      box(ink, poleX, y, z, 0.41, 0.245, 0.4)
    }
    const terminal = i === 0 || i === spans.length - 1
    const socket = poleX + 0.35
    if (terminal) {
      slab(iron, socket, z, 0.62, 0.74, 1.08, 6.53)
      slab(ink, socket, z, 0.72, 0.83, 0.1, 7.57)
      slab(iron, poleX + 0.187, z, 0.093, 0.12, 6.6)
      for (let j = 0; j < 5; j++) slab(ink, socket, z + 0.378, 0.45, 0.045, 0.047, 6.73 + j * 0.11)
    }
    for (const [y, offset, sag] of lines) {
      const x = poleX + offset
      const pin = [x, y + 0.23, z]
      ring(white, x, y + 0.02, z, 0.06, 0.24, 0.059, 7)
      for (const rise of [0.09, 0.155, 0.23])
        ring(rise > 0.2 ? ink : stone, x, y + rise, z, 0.101, 0.04, 0.098, 7)
      if (i > 0) cable([x, pin[1], spans[i - 1]], pin, sag)
      if (terminal) cable(pin, [socket + offset * 0.19, 7.59, z + (y - 10) * 0.11], 0.13, 0.022)
    }
    for (let j = 0; j < 7; j++) ring(iron, poleX, 1.1 + j * 0.79, z, 0.204, 0.071, 0.204, 9)
  })
  // Low-voltage service drop across the shopping street into the meter bank.
  slab(iron, 4.42, -16.32, 0.27, 0.44, 0.75, 7.31)
  slab(iron, 4.49, -16.57, 0.09, 0.09, 7.64)
  for (const s of [-1, 1])
    cable([poleX - 0.82, 8.43, -22], [4.5, 7.86, -16.32 + s * 0.13], 0.58 + s * 0.063, 0.024)
  end()
  // Backlit bus-stop display and planting along the two approaches.
  for (const [x, z] of [
    [-42, 1.66],
    [72, -0.4],
    [-61, 31.95],
  ]) {
    const stop = local(x, z, 0.054)
    for (const x of [-5, 0, 5]) slab(ink, x, 0, 0.14, 0.16, 3.1)
    slab(ink, 0, 0, 11.1, 2.27, 0.21, 3.1)
    slab('lamp', 0, 0, 10.88, 2.12, 0.033, 3.08)
    slab(white, 0, 0, 4.71, 1.17, 0.77, 3.3)
    print('六本松', ink, -0.64, 3.872, 0.603, 0.36)
    print('Ropponmatsu', ink, 0.62, 3.872, 0.603, 0.202, 0.69)
    slab(blue, 0, 0, 4.74, 1.23, 0.31, 3.33)
    slab(ink, 4.97, 0, 0.19, 1.93, 2.59)
    for (const side of [-1, 1]) {
      const u = 4.97 + side * 0.116
      slab('3f6277', u, 0, 0.056, 1.68, 2.28, 0.21)
      for (const t of [-1, 1]) {
        slab(ink, u + side * 0.032, t * 0.84, 0.05, 0.07, 2.29, 0.205)
        slab(ink, u + side * 0.032, 0, 0.05, 1.71, 0.071, 1.34 + t * 1.13)
      }
    }

    for (const leg of [-1.86, -0.75, 0.75, 1.86]) slab(ink, leg, 0.22, 0.084, 0.38, 0.47)
    for (let j = 0; j < 5; j++) slab(iron, 0, 0.011 + 0.109 * j, 4.42, 0.092, 0.094, 0.47)
    stop()
  }
  // Planter surrounds and drain grates on the near curb.
  end = local(0, 0, 0.054)
  for (const x of [-21, -8, 22, 34, 48]) {
    slab(ink, x, 5.78, 1.19, 0.33, 0.05, -0.174)
    for (let j = 0; j < 17; j++) slab(iron, x - 0.56 + j * 0.07, 5.78, 0.026, 0.32, 0.024, -0.122)
  }
  for (let i = 0; i < 9; i++) {
    for (const x of [-24 - i * 13, 41 + i * 12]) {
      slab(grey, x, 1.04, 1.94, 1.51, 0.16)
      underplant(x, 1.04, 1.76, 1.32, 0.16, 0.34)
    }
  }
  end()
  for (let i = 0; i < 9; i++) {
    plant(-24 - i * 13, 2.33 + i * 0.7, 6 + (i % 4), 0, false)
    plant(41 + i * 12, -1.18 - i * 0.66, 5.4 + (i % 4), 0, false)
  }
}
