// Pools of light under the street lamps, splatted once into a ground map.
// Any number of lamps then costs a single texture lookup.
import * as T from 'three/webgpu'
import { float, positionWorld, smoothstep, texture, uniform } from 'three/tsl'

// Fixtures are batched boxes with the finish "lamp". Recover their centres.
export function lampCentres(scene, extent, ground = -1.7) {
  const lamps = [],
    p = new T.Vector3(),
    size = new T.Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse((mesh) => {
    if (!mesh.isMesh || mesh.name !== 'lamp') return
    const a = mesh.geometry.attributes.position
    for (let i = 0; i + 36 <= a.count; i += 36) {
      const box = new T.Box3()
      for (let j = i; j < i + 36; j++) box.expandByPoint(p.fromBufferAttribute(a, j).applyMatrix4(mesh.matrixWorld))
      box.getSize(size)
      // Long strips outline a roof or a ceiling. They do not light the street.
      if (Math.max(size.x, size.y, size.z) > 6) continue
      const c = box.getCenter(new T.Vector3())
      // Signs and floodlights high on a wall do not light the pavement either.
      if (c.y > ground + 9) continue
      if (Math.max(Math.abs(c.x), Math.abs(c.z)) < extent * 0.95) lamps.push(c)
    }
  })
  return lamps
}

export function lamplight({ extent, size = 512, reach = 11 }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')
  context.fillStyle = '#000'
  context.fillRect(0, 0, size, size)
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  const top = uniform(-1000),
    active = uniform(1)
  function collect(scene) {
    draw(lampCentres(scene, extent))
  }
  function draw(lamps) {
    if (!lamps.length) return
    const heights = lamps.map((c) => c.y).sort((a, b) => a - b)
    top.value = heights[Math.floor(heights.length * 0.75)]
    const scale = size / (2 * extent)
    context.globalCompositeOperation = 'lighten'
    for (const c of lamps) {
      const x = (c.x + extent) * scale,
        y = (c.z + extent) * scale,
        r = reach * scale
      const g = context.createRadialGradient(x, y, 0, x, y, r)
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          v = Math.round(255 * ((1 - t * t) / (1 + 7 * t * t)))
        g.addColorStop(t, `rgb(${v},${v},${v})`)
      }
      context.fillStyle = g
      context.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    map.needsUpdate = true
  }
  const strength = texture(map, positionWorld.xz.div(2 * extent).add(0.5)).r.mul(
    float(1).sub(smoothstep(top, top.add(7), positionWorld.y)),
  ).mul(active)
  return { collect, draw, strength, active }
}
