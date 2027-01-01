// A site's baked landscape outline as a picture: the landscape before its meshes arrive.
import { spanAt, distanceOf, UNIT } from './landscape-outline.mjs'

const RAD = Math.PI / 180
const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// view: { az, el, fov } in degrees. sun: [east, north, up]. Without `sky` it is
// left transparent, for a host which draws its own.
export function paintOutline(context, landscapeOutline, view, [east, north, up], sky = true) {
  const { width, height } = context.canvas
  const image = context.createImageData(width, height)
  const az = view.az * RAD,
    el = view.el * RAD,
    t = Math.tan((view.fov * RAD) / 2),
    aspect = width / height
  const f = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)],
    r = [Math.cos(az), 0, Math.sin(az)],
    u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const sun = [east, up, -north]
  const altitude = Math.asin(up) / RAD
  const day = smooth(-5, 12, altitude),
    dusk = smooth(-9, 0, altitude) * (1 - smooth(0, 13, altitude))
  const horizon = mix(mix([0.08, 0.125, 0.24], [0.83, 0.917, 0.99], day), [1, 0.64, 0.41], dusk * 0.8)
  const zenith = mix(mix([0.012, 0.021, 0.07], [0.12, 0.44, 0.8], day), [0.27, 0.28, 0.53], dusk * 0.65)
  // At night a city glows faintly from its own windows and streets.
  const solid = mix([0.2, 0.17, 0.15], [0.3, 0.33, 0.39], day),
    front = mix([0.24, 0.19, 0.15], [0.27, 0.23, 0.21], day),
    leaves = mix([0.05, 0.07, 0.07], [0.13, 0.22, 0.16], day),
    ground = mix([0.13, 0.11, 0.09], [0.36, 0.35, 0.33], day)
  const { lows, highs, nearLow, nearHigh } = landscapeOutline
  for (let y = 0, o = 0; y < height; y++) {
    const ny = (1 - ((y + 0.5) / height) * 2) * t
    for (let x = 0; x < width; x++, o += 4) {
      const nx = (((x + 0.5) / width) * 2 - 1) * t * aspect
      const dx = f[0] + r[0] * nx + u[0] * ny,
        dy = f[1] + r[1] * nx + u[1] * ny,
        dz = f[2] + r[2] * nx + u[2] * ny
      const length = Math.hypot(dx, dy, dz)
      const elevation = Math.asin(dy / length) / RAD,
        azimuth = Math.atan2(dx, -dz) / RAD
      // The foreground first, so that its shape shows against the towers behind.
      let span = landscapeOutline.layers > 2 ? spanAt(landscapeOutline, azimuth, elevation, 2) : -1,
        base = front
      if (span < 0) {
        span = spanAt(landscapeOutline, azimuth, elevation)
        base = solid
      }
      if (span < 0 && landscapeOutline.layers > 1) {
        span = spanAt(landscapeOutline, azimuth, elevation, 1)
        base = leaves
      }
      // At twilight the warm light stays on the sun's side, as in atmosphere.mjs.
      const toward = 0.5 + (0.5 * (dx * sun[0] + dz * sun[2])) / (Math.hypot(dx, dz) * Math.hypot(sun[0], sun[2]) || 1)
      const air = mix(horizon, [horizon[0] * 0.66, horizon[1] * 0.72, horizon[2] * 1.06], dusk * (1 - toward * toward))
      let colour
      if (span >= 0) {
        // Aerial perspective, from the distance at this height in the span.
        const s = (elevation / UNIT - lows[span]) / Math.max(1, highs[span] - lows[span])
        const distance = distanceOf(nearLow[span] + (nearHigh[span] - nearLow[span]) * s)
        // Stronger than the real haze, so that near landmarks stand out.
        const near = mix(base, ground, smooth(0.5, 3, -elevation))
        colour = mix(near, air, smooth(Math.log(60), Math.log(6000), Math.log(distance)) * 0.75)
      } else if (elevation < 0) colour = mix(air, ground, smooth(0, 3, -elevation))
      else if (!sky) continue
      else {
        colour = mix(air, zenith, Math.pow(Math.min(1, (dy / length) * 2.6), 0.68))
        const separation = Math.hypot(dx / length - sun[0], dy / length - sun[1], dz / length - sun[2])
        if (up > -0.01 && separation < 0.0047) colour = [1, 0.96, 0.86]
      }
      image.data[o] = colour[0] * 255
      image.data[o + 1] = colour[1] * 255
      image.data[o + 2] = colour[2] * 255
      image.data[o + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
}
