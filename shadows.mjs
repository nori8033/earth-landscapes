// Two sun shadow maps: fine detail around the visitor, bulk masses farther out.
import * as T from 'three/webgpu'
import { matchDepth } from './viewer.mjs'
import { Fn, add, cos, length, mix, positionWorld, sin, smoothstep, shadow, texture, uniform, vec2 } from 'three/tsl'

// Caster layers besides 0, which is also visible to the landscape camera.
export const CASTERS = { both: 1, near: 2, far: 3 }

export function sunShadows(renderer, { extent, near, range }) {
  renderer.shadowMap.enabled = true
  // A few hardware-filtered taps on a ring. It turns with every accumulated
  // frame, so a resting picture integrates 48 to 64 taps for the price of 3 or 4.
  const turn = uniform(0)
  const filter = (count) => Fn(({ depthTexture, shadowCoord, shadow: { mapSize } }) => {
    depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter
    const tap = (x, y) =>
      texture(depthTexture, shadowCoord.xy.add(vec2(x, y).mul(1.35 / mapSize.x))).compare(shadowCoord.z)
    return add(
      ...Array.from({ length: count }, (_, i) => {
        const a = turn.add((i * 2 * Math.PI) / count)
        return tap(cos(a), sin(a))
      }),
    ).div(count)
  })
  const depth = extent * 5
  // Half width of a map's square, and what its bias and normal offset follow.
  function cover(s, size) {
    const texel = (size * 2) / 2048
    Object.assign(s.camera, { left: -size, right: size, bottom: -size, top: size })
    s.camera.updateProjectionMatrix()
    s.bias = -(texel + 0.05) / depth
    s.normalBias = Math.max(size < near ? 0.025 : 0.09, texel * 0.6)
  }
  function cascade(size, layer) {
    const light = new T.DirectionalLight(),
      s = light.shadow
    s.mapSize.set(2048, 2048)
    Object.assign(s.camera, { near: 0.5, far: depth })
    cover(s, size)
    for (const l of [0, CASTERS.both, layer]) s.camera.layers.enable(l)
    s.autoUpdate = false
    s.filterNode = filter(layer === CASTERS.near ? 4 : near ? 3 : 4)
    return light
  }
  const wide = cascade(extent, CASTERS.far),
    close = near && near < extent ? cascade(near, CASTERS.near) : null
  const lights = close ? [wide, close] : [wide]
  let visibility = mix(shadow(wide).r, 1, smoothstep(extent * 0.84, extent, range))
  // The fine map lies around the eye, or over what a magnified view rests on.
  const middle = uniform(new T.Vector2()),
    reach = uniform(near || 1)
  if (close)
    visibility = mix(
      shadow(close).r,
      visibility,
      smoothstep(reach.mul(0.84), reach, length(positionWorld.xz.sub(middle))),
    )
  let next = 0,
    focused = null,
    last
  function place(light) {
    const target = light === close && focused ? focused : last.target
    light.target.position.copy(target)
    light.position.copy(target).addScaledVector(last.sun, extent * 2.5)
    light.updateMatrixWorld()
    light.target.updateMatrixWorld()
    matchDepth(renderer, light.shadow.camera)
    light.shadow.needsUpdate = true
  }
  return {
    visibility,
    turn,
    cameras: lights.map((l) => l.shadow.camera),
    // While the clock runs, one map at a time spreads the cost over the frames.
    aim(target, sun, all = true) {
      last = { target: target.clone(), sun: sun.clone() }
      for (const light of all ? lights : [lights[next++ % lights.length]]) place(light)
    },
    // Fits the fine map to a sphere { centre, radius }, or returns it to the
    // eye. True when a new shadow map is needed.
    focus(spot) {
      if (!close) return false
      const size = spot ? Math.min(near, Math.max(12, spot.radius)) : near
      const unchanged = spot
        ? focused && focused.distanceTo(spot.centre) < size * 0.1 && Math.abs(reach.value - size) < size * 0.1
        : !focused
      if (unchanged) return false
      focused = spot ? spot.centre.clone() : null
      middle.value.set(focused?.x ?? 0, focused?.z ?? 0)
      reach.value = size
      cover(close.shadow, size)
      // Away from the eye the masses of the wide map are needed here too.
      if (spot) close.shadow.camera.layers.enable(CASTERS.far)
      else close.shadow.camera.layers.disable(CASTERS.far)
      if (last) place(close)
      return true
    },
  }
}
