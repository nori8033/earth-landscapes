// When the sun is in sight over the baked landscape outline, with how far the model's
// errors could move those times.
import { apparent, RADIUS } from './sun.mjs'
import { occluderDistance, visibleFraction } from './landscape-outline.mjs'

// Height accuracy of the city models (PLATEAU LOD1) and of horizontal terrain.
const HEIGHT_SIGMA = 1.75
const REFRACTION_SIGMA = 0.03 // degrees, near the horizon on an ordinary day

const DEG = 180 / Math.PI

// First minute in (from, to] at which `seen` changes, to about a second.
function change(seen, from, to) {
  const start = seen(from)
  for (let i = 0; i < 24 && to - from > 1 / 120; i++) {
    const middle = (from + to) / 2
    if (seen(middle) === start) from = middle
    else to = middle
  }
  return (from + to) / 2
}

// Intervals of the day with any part of the disc in sight, as minutes:
// [{ rise, set, riseError, setError }]. `day` is a solarDay().
export function sunlight(landscapeOutline, day, step = 1) {
  const at = (minute) => apparent(day.position(minute))
  const seen =
    (bias = 0) =>
    (minute) => {
      const { azimuth, altitude } = at(minute)
      if (altitude < -1.5 || altitude > 89) return altitude > 0
      return visibleFraction(landscapeOutline, azimuth, altitude, RADIUS, bias) > 0.002
    }
  const exact = seen()
  // The error of a transition: move the landscape outline by its uncertainty and look for
  // the same change nearby.
  function error(minute, rising) {
    const { azimuth, altitude } = at(minute + (rising ? 0.1 : -0.1))
    const distance = occluderDistance(landscapeOutline, azimuth, altitude, RADIUS)
    const sigma = Math.hypot(distance ? Math.atan(HEIGHT_SIGMA / distance) * DEG : 0, altitude < 5 ? REFRACTION_SIGMA : 0.003)
    let worst = 0
    for (const bias of [sigma, -sigma]) {
      const moved = seen(bias)
      let found = null
      for (let k = 0; k <= 120 && found === null; k++)
        for (const sign of [1, -1]) {
          const a = minute + sign * k * 0.5
          if (moved(a) === rising && moved(a - 0.5) !== rising) {
            found = change(moved, a - 0.5, a)
            break
          }
        }
      worst = Math.max(worst, found === null ? 60 : Math.abs(found - minute))
    }
    return worst
  }
  const out = []
  let last = exact(0),
    current = last ? { rise: 0, riseError: 0 } : null
  for (let minute = step; minute <= 1440; minute += step) {
    const now = exact(minute)
    if (now === last) continue
    const when = change(exact, minute - step, minute)
    if (now) current = { rise: when, riseError: error(when, true) }
    else {
      out.push({ ...current, set: when, setError: error(when, false) })
      current = null
    }
    last = now
  }
  if (current) out.push({ ...current, set: 1440, setError: 0 })
  return out
}
