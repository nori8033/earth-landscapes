import { treeAtlas, generator } from './foliage-atlas.mjs'
export { generator }
// Fixed-seed deciduous crowns. All branches are tapered 3D segments.
// Each terminal spray is a textured plane following a branch, with real gaps.
import * as T from 'three/webgpu'
const V = (...args) => new T.Vector3(...args)
const tau = 2 * Math.PI
export function sprays(leafScale = 1) {
  const map = new T.CanvasTexture(treeAtlas(leafScale))
  map.anisotropy = 4
  return map
}

export function forest(trees, level, { horizon = true, street = false } = {}) {
  const wood = [],
    leaves = [],
    tex = [],
    tints = [],
    normals = [],
    indices = []
  const rand = generator(47952),
    irregular = generator(1936)
  function limb(p, q, r, r2, sides) {
    const axis = q.clone().sub(p).normalize()
    const u = axis
        .clone()
        .cross(V(0, 0, 1))
        .normalize(),
      v = axis.clone().cross(u)
    const ring = []
    for (let j = 0; j <= sides; j++) {
      const a = (j * tau) / sides
      const offset = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      ring.push(p.clone().addScaledVector(offset, r), q.clone().addScaledVector(offset, r2))
      if (j) for (const k of [-2, -1, 0, 0, -1, 1]) wood.push(...ring[j * 2 + k].toArray())
    }
  }
  function spray(p, a, size, shade, hue, lean) {
    const tile = Math.floor(rand() * 4),
      start = leaves.length / 3
    const u = V(Math.cos(a), 0, -Math.sin(a)),
      v = V(Math.sin(a) * lean, 1, Math.cos(a) * lean).normalize()
    const n = u.clone().cross(v)
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const point = p
        .clone()
        .addScaledVector(u, (x - 0.5) * size)
        .addScaledVector(v, (y - 0.13) * size * 0.87)
      leaves.push(...point.toArray())
      tex.push(((tile % 2) + x) * 0.5, (Math.floor(tile / 2) + y) * 0.5)
      tints.push(shade * (0.54 + 0.57 * y), hue, rand())
      normals.push(n.x, n.y, n.z)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  for (const [x, z, h, close, conifer, oak, elevation = 0, ginkgo = false] of trees) {
    const base = V(x, level(x, z) + elevation - 0.12, z),
      hue = rand()
    const shrub = !street && h < 11,
      reach = street ? 0.21 + rand() * 0.08 : conifer ? 0.19 : (shrub ? 0.41 : 0.26) + rand() * 0.17
    const lift = ginkgo ? 0.28 : street ? 0.36 + rand() * 0.08 : conifer ? 0.08 : shrub ? 0.08 : 0.21 + rand() * 0.19
    const count = conifer ? 19 : close ? 12 : 6
    const trunk = h * (oak ? 0.024 + rand() * 0.011 : 0.016 + rand() * 0.008)
    const bend = V(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.11 * h)
    let fork = base.clone()
    if (close)
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4
        limb(
          base.clone().addScaledVector(V(0, 1, 0), trunk * 1.58),
          base.clone().addScaledVector(V(Math.cos(a), 0, Math.sin(a)), trunk * 2.23),
          trunk * 0.62,
          trunk * 0.23,
          5,
        )
      }
    // Open-grown oaks fork low. Long scaffold limbs turn upward at their tips.
    if (oak) {
      const spread = h * (0.41 + rand() * 0.18)
      const axis = rand() * tau
      const crotch = base.clone().addScaledVector(bend, 0.6)
      crotch.y += h * (0.13 + rand() * 0.12)
      const waist = base.clone().lerp(crotch, 0.32)
      limb(base, waist, trunk * 1.34, trunk, 10)
      limb(waist, crotch, trunk, trunk * 0.91, 10)
      for (let i = 0; i < 10; i++) {
        const a = axis + i * 2.4 + rand() * 0.47
        const t = (i + rand()) / 10
        const r = spread * (0.82 + rand() * 0.24) * Math.sqrt(1 - t * t)
        const dir = V(Math.cos(a), 0, Math.sin(a))
        const side = V(-dir.z, 0, dir.x)
        const end = crotch.clone().addScaledVector(dir, r)
        end.y = base.y + h * (0.3 + 0.56 * t + rand() * 0.08)
        const joint = crotch
          .clone()
          .lerp(end, 0.42)
          .addScaledVector(side, (rand() - 0.5) * h * 0.17)
        joint.y += h * (0.03 + rand() * 0.08)
        limb(crotch, joint, trunk * (0.37 + t * 0.24), trunk * 0.32, 7)
        for (let j = 0; j < 4; j++) {
          const fork = joint
            .clone()
            .lerp(end, 0.54 + rand() * 0.35)
            .addScaledVector(side, (j - 1.5) * h * 0.078)
          fork.y += h * (rand() - 0.44) * 0.16
          limb(joint, fork, trunk * 0.23, trunk * 0.095, 5)
          for (let k = 0; k < 4; k++) {
            const angle = a + k * 2.4 + rand()
            const twig = fork
              .clone()
              .addScaledVector(
                V(Math.cos(angle), rand() * 1.6 - 0.32, Math.sin(angle)),
                h * (0.051 + rand() * 0.068),
              )
            limb(fork, twig, trunk * 0.092, 0.012, 3)
            for (let n = 0; n < 3; n++)
              spray(
                twig,
                angle + n * 2.1,
                h * (0.115 + rand() * 0.102),
                0.7 + t * 0.4 + rand() * 0.27,
                hue * 0.78,
                (rand() - 0.5) * 3.8,
              )
          }
        }
      }
      continue
    }
    if (conifer) {
      const top = base.clone()
      top.y += h
      limb(base, top, trunk, 0.015, 7)
      for (let i = 0; i < count; i++) {
        const t = i / count
        const stem = base.clone()
        stem.y += (0.12 + t * 0.88) * h
        for (let j = 0; j < 5; j++) {
          const a = (j / 5 + i * 0.37) * tau + irregular() * 0.45
          const b = h * reach * (1 - t) * (0.7 + rand() * 0.6)
          const tip = stem.clone().addScaledVector(V(Math.sin(a), -0.41 + irregular() * 0.56, Math.cos(a)), b)
          tip.y += (irregular() - 0.5) * h * 0.069
          limb(stem, tip, 0.05, 0.014, 3)
          for (let k = 0; k < 3; k++) {
            const size = h * (0.19 - 0.13 * t)
            spray(
              stem.clone().lerp(tip, k * 0.48),
              a + 0.28 * rand(),
              size * (0.86 + 0.4 * irregular()),
              0.79 + t * 0.24,
              -0.04,
              0.62 + irregular() * 2,
            )
          }
        }
      }
      continue
    }
    for (let i = 0; i < count; i++) {
      const t = i / count,
        a = i * 2.4 + rand() * 0.5
      const point = base.clone().addScaledVector(bend, t + 0.25)
      if (close) point.x += Math.sin(t * 5 + x) * h * 0.018
      point.y += h * (lift + (0.8 - lift) * t)
      limb(fork, point, trunk * (1 - 0.83 * t), trunk * (1 - 0.83 * (t + 1 / count)), close ? 9 : 5)
      fork = point
      const out = V(Math.sin(a), 0, Math.cos(a))
      const length = h * reach * (ginkgo ? 1.14 - 0.95 * t : Math.sqrt(1 - t * t)) * (0.65 + 0.35 * rand())
      const elbow = point.clone().addScaledVector(out, length * 0.51)
      elbow.y += h * (0.06 + 0.11 * rand())
      limb(point, elbow, trunk * (0.55 - t * 0.31), trunk * 0.19, close ? 6 : 4)
      const tips = close ? 6 : 2
      for (let j = 0; j < tips; j++) {
        const direction = a + (j / tips - 0.5) * 2.4
        const tip = elbow
          .clone()
          .addScaledVector(V(Math.sin(direction), 0, Math.cos(direction)), length * (0.22 + rand() * 0.58))
        tip.y += h * (0.02 + 0.14 * rand())
        limb(elbow, tip, trunk * 0.204, trunk * 0.044, 4)
        for (let k = 0; k < (close ? 4 : 3); k++) {
          const b = direction + 2.4 * k
          const p = tip.clone().lerp(elbow, k === 0 ? 0.8 : rand() * 0.49)
          const scale = ginkgo ? (close ? 0.26 : 0.38) * (1 - 0.56 * t) : close ? 0.211 : 0.43
          const shade = 0.58 + 0.49 * t + rand() * 0.28
          spray(p, b, h * scale * (0.77 + 0.53 * rand()), shade, hue, (rand() - 0.5) * 2.8)
        }
      }
    }
  }
  // Low distant woodland closes the horizon below the tall crowns.
  if (horizon)
    for (let i = 0; i < 230; i++) {
      const a = (i * tau) / 230,
        radius = 168 + rand() * 22
      const x = Math.sin(a) * radius,
        z = Math.cos(a) * radius
      spray(V(x, level(x, z) - 1.45, z), a, 9 + rand() * 11, 0.53 + rand() * 0.32, rand(), 0.18)
    }
  const bark = new T.BufferGeometry(),
    canopy = new T.BufferGeometry()
  bark.setAttribute('position', new T.Float32BufferAttribute(wood, 3))
  bark.computeVertexNormals()
  canopy.setAttribute('position', new T.Float32BufferAttribute(leaves, 3))
  canopy.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  canopy.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  canopy.setAttribute('spray', new T.Float32BufferAttribute(tints, 3))
  canopy.setIndex(indices)
  return { bark, canopy }
}
