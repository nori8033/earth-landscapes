import * as T from 'three/webgpu'
import { abs, dot, float, fract, fwidth, max, min, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import { apothem, bearings, postPitch } from './kitanomaru.mjs'

// Seamless value noise, sampled in world coordinates
function noiseMap() {
  const data = new Uint8Array(256 * 256)
  let v = 98765
  for (let i = 0; i < data.length; i++) {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0
    data[i] = v >>> 24
  }
  const t = new T.DataTexture(data, 256, 256, T.RedFormat)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
const noiseTex = noiseMap(),
  noise = (p) => texture(noiseTex, p.div(256)).r
export { noise }
export const fbm = (p) =>
  noise(p)
    .mul(0.46)
    .add(noise(p.mul(2.13)).mul(0.26))
    .add(noise(p.mul(4.07)).mul(0.16))
    .add(noise(p.mul(8.31)).mul(0.08))
    .add(noise(p.mul(16.1)).mul(0.04))

// Intersect the ray toward the sun with each rail plane. p is on the
// horizontal deck in local east/south metres.
function railShadow(p, sun) {
  let dist = float(apothem),
    shade = float(0)
  for (const a of bearings) {
    const n = vec2(Math.sin(a), Math.cos(a)),
      t = vec2(Math.cos(a), -Math.sin(a))
    const gap = float(apothem - 0.12).sub(dot(p, n))
    dist = min(dist, gap)
    const along = gap.div(max(0.001, dot(n, sun.xz)))
    const height = along.mul(sun.y)
    const proj = dot(p, t).add(along.mul(dot(t, sun.xz)))
    const picket = abs(fract(proj.mul(12 / postPitch).add(0.5)).sub(0.5))
    const post = abs(fract(proj.div(postPitch).add(0.5)).sub(0.5))
    const bars = max(
      float(1).sub(smoothstep(0.035, 0.11, picket)),
      float(1).sub(smoothstep(0.016, 0.03, post)),
    )
    const cap = float(1).sub(smoothstep(0.018, 0.045, abs(height.sub(1.22))))
    const within = float(1).sub(smoothstep(4 * postPitch - 0.06, 4 * postPitch, abs(proj)))
    shade = max(
      shade,
      max(cap, bars)
        .mul(within)
        .mul(float(1).sub(smoothstep(1.25, 1.29, height))),
    )
  }
  return { dist, shade }
}

export function deckLayer(p, sun, top = true) {
  const cuts = abs(fract(p.div(top ? vec2(2.1, 3.6) : vec2(1.08, 7.6))).sub(0.5))
  const line = max(cuts.x, cuts.y)
  const seam = smoothstep(float(0.494).sub(fwidth(line)), float(0.494).add(fwidth(line)), line)
  const grit = fbm(p.mul(0.69))
    .mul(0.11)
    .add(noise(p.mul(47)).mul(0.098))
  const { dist, shade } = top ? railShadow(p, sun) : { dist: float(apothem), shade: float(0) }
  const dirt = float(1)
    .sub(smoothstep(0.13, 1.18, dist))
    .mul(fbm(p.mul(3)))
    .mul(0.18)
  const color = (top ? vec3(0.424, 0.414, 0.391) : vec3(0.272, 0.273, 0.264))
    .add(grit)
    .sub(dirt)
    .sub(seam.mul(0.077))
  return { color, shade }
}
