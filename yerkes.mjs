import * as T from 'three/webgpu'
import { forest, generator } from './woodland.mjs'

const smooth = (t) => {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}
// Local datum at the observer (0,17). A level terrace supports the masonry.
export function level(x, z) {
  const hill = smooth((17 - z) / 42)
  const undulation =
    Math.sin(x * 0.065) * Math.sin(z * 0.04) * 0.86 +
    Math.cos(x * 0.126 + z * 0.089) * 0.32 +
    Math.sin(x * 0.024 + z * 0.055) * 1.5
  const distantRise = smooth((Math.hypot(x, z) - 90) / 86) * (3.8 + Math.sin(x * 0.055) + Math.cos(z * 0.072))
  return distantRise + 1.32 * hill + (1 - hill) * smooth(Math.hypot(x, z - 17) / 45) * undulation
}
export const walks = [
  [
    [15, -31],
    [6, -24],
    [-8, -18],
    [-37, 14],
    [-84, 76],
  ],
  [
    [15, -31],
    [31, -23],
    [41, -14],
    [67, -18],
    [95, -26],
  ],
  [
    [-8, -18],
    [-9, -23],
    [-9, -32],
  ],
]

export function contactMap(trees) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.fillStyle = 'white'
  c.fillRect(0, 0, 1024, 1024)
  c.setTransform(4, 0, 0, 4, 512, 512)
  function shade(x, z, r, opacity) {
    const grad = c.createRadialGradient(x, z, 0, x, z, r)
    grad.addColorStop(0, 'rgba(0,0,0,' + opacity + ')')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = grad
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  for (const [x, z, h] of trees) {
    shade(x, z, h * 0.63, 0.45)
    shade(x, z, h * 0.16, 0.66)
  }
  for (let i = 1; i <= 9; i++) {
    c.fillStyle = 'rgba(0,0,0,.105)'
    c.fillRect(-21 - i * 0.47, -57 - i * 0.47, 61 + i * 0.94, 17 + i * 0.94)
    c.fillRect(37 - i * 0.47, -71 - i * 0.47, 10 + i * 0.94, 44 + i * 0.94)
    for (const [x, z, r] of [
      [-27, -49, 14.3],
      [42, -27, 5.8],
      [42, -71, 5.7],
      [-9, -32, 1.35],
    ]) {
      c.beginPath()
      c.arc(x, z, r + i * 0.39, 0, Math.PI * 2)
      c.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  return map
}

export function gardenMeshes(group, trees, material) {
  const { bark, canopy } = forest(trees, level)
  const [turf, leaves, wood, path, grass] = ['turf', 'leaves', 'wood', 'path', 'grass'].map(material)
  function add(g, m, cast = false) {
    const object = new T.Mesh(g, m)
    object.receiveShadow = true
    object.castShadow = cast
    group.add(object)
  }
  add(bark, wood, true)
  add(canopy, leaves, true)
  const terrain = new T.PlaneGeometry(500, 500, 274, 274).rotateX(-Math.PI / 2)
  const position = terrain.attributes.position
  for (let i = 0; i < position.count; i++) position.setY(i, level(position.getX(i), position.getZ(i)))
  terrain.computeVertexNormals()
  add(terrain, turf)
  const distant = new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2).translate(0, -3, 0)
  add(distant, turf)
  for (const points of walks) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
    const p = [],
      idx = []
    for (let i = 0; i <= 140; i++) {
      const a = curve.getPoint(i / 140),
        d = curve.getTangent(i / 140)
      for (const side of [-1, 1]) {
        const x = a.x + side * d.z,
          z = a.z - side * d.x
        p.push(x, level(x, z) + 0.042, z)
      }
      if (i) for (const j of [-2, 0, -1, -1, 0, 1]) idx.push(i * 2 + j)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    add(g, path)
  }
  // Individual cut grass in the immediate foreground.
  const blades = [],
    random = generator(3984)
  for (let i = 0; i < 56000; i++) {
    const a = random() * 6.283,
      r = 0.12 + random() * 11
    const x = r * Math.sin(a),
      z = 17 + r * Math.cos(a),
      y = level(x, z) - 0.005
    const h = 0.018 + random() * 0.046
    blades.push(x - 0.007, y, z, x + 0.007, y, z, x + 0.03 * random(), y + h, z + 0.015)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  g.computeVertexNormals()
  add(g, grass)
}
