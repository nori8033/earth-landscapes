// Ambient openness from one top-down height map, rendered once per site.
// Mip levels act as average neighbourhood heights at growing distances, so
// kerbs, eaves, tree crowns and street canyons all darken without extra passes.
import * as T from 'three/webgpu'
import { float, max, mix, normalWorld, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { CASTERS } from './shadows.mjs'

export function skyCover({ extent, size = 1024 }) {
  const map = new T.RenderTarget(size, size, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapNearestFilter,
    magFilter: T.LinearFilter,
  })
  // Mip levels are chosen when a material is built, after any baked map.
  let texel = (2 * extent) / size
  // Off for the standalone models, which do not stand on the site.
  const active = uniform(0)
  // Every sample reads through this node, so a baked map can replace the target.
  const sampler = texture(map.texture)
  function capture(renderer, scene) {
    const camera = new T.OrthographicCamera(-extent, extent, extent, -extent, 0, 700)
    camera.position.set(0, 420, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    // Trimmed meshes keep their full geometry on the caster layers.
    for (const layer of [CASTERS.both, CASTERS.near]) camera.layers.enable(layer)
    const material = new T.MeshBasicNodeMaterial({ side: T.DoubleSide })
    material.fragmentNode = vec4(vec3(positionWorld.y), 1)
    const clear = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha()
    const override = scene.overrideMaterial
    scene.overrideMaterial = material
    renderer.setClearColor(new T.Color(-60, -60, -60), 1)
    renderer.setRenderTarget(map)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.setClearColor(clear, alpha)
    scene.overrideMaterial = override
    active.value = 1
  }
  function openness({ range, foliage = false, strength = 0.45 }) {
    let shade = float(0)
    for (const [radius, weight] of [
      [1.6, 0.3],
      [5, 0.36],
      [15, 0.34],
    ]) {
      const p = foliage ? positionWorld : positionWorld.add(normalWorld.mul(radius * 0.8))
      const height = sampler.sample(vec2(p.x, p.z).div(2 * extent).add(0.5)).level(
        Math.max(0, Math.round(Math.log2(radius / texel)) + 1),
      ).r
      const rise = height.sub(positionWorld.y).div(radius)
      // Upward faces only see what stands above them. Walls also meet the ground.
      const start = foliage ? float(0.1) : mix(-0.5, 0.08, max(normalWorld.y, 0))
      shade = shade.add(smoothstep(start, 1.25, rise).mul(weight))
    }
    const fade = float(1).sub(smoothstep(extent * 0.8, extent, range))
    // Light bounced off the ground reaches faces which look down.
    const bounce = foliage ? float(1) : float(1).sub(max(normalWorld.y.negate(), 0).mul(0.45))
    return float(1).sub(shade.mul(strength).mul(bounce).mul(fade).mul(active))
  }
  // The same map from the view pack: half floats of the top surface.
  function load(data, width) {
    const baked = new T.DataTexture(data, width, width, T.RedFormat, T.HalfFloatType)
    Object.assign(baked, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapNearestFilter,
      magFilter: T.LinearFilter,
      needsUpdate: true,
    })
    sampler.value = baked
    texel = (2 * extent) / width
    active.value = 1
  }
  return { capture, load, openness, active }
}
