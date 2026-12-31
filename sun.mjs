// The sun over a site for any date: Meeus' low precision series (about 0.01°)
// with standard atmospheric refraction. Times are local civil minutes.

const rad = Math.PI / 180
export const RADIUS = 0.2666 // apparent semi-diameter, degrees

// Lift of the apparent altitude above the true one, both in degrees (Saemundsson,
// 10°C and 1010 hPa). Below the horizon it is held at its value there.
export function refraction(altitude) {
  const h = Math.max(-1, altitude)
  return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * rad) / 60
}

// Geocentric direction of the sun at a UTC instant, without refraction.
export function solarPosition(ms, lat, lon) {
  const days = ms / 86400000 - 10957.5 // from J2000
  const T = days / 36525
  const L = 280.46646 + T * (36000.76983 + 0.0003032 * T),
    M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * rad
  const C =
    (1.914602 - T * (0.004817 + 0.000014 * T)) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M)
  const node = (125.04 - 1934.136 * T) * rad
  const longitude = (L + C - 0.00569 - 0.00478 * Math.sin(node)) * rad
  const tilt =
    (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - 0.001813 * T))) / 60) / 60 + 0.00256 * Math.cos(node)) * rad
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude))
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude))
  const sidereal = 280.46061837 + 360.98564736629 * days + T * T * 0.000387933
  const hour = (sidereal + lon) * rad - ascension
  const latitude = lat * rad
  const east = -Math.cos(declination) * Math.sin(hour),
    north =
      Math.cos(latitude) * Math.sin(declination) - Math.sin(latitude) * Math.cos(declination) * Math.cos(hour),
    up = Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hour)
  return { east, north, up, declination: declination / rad }
}

// Azimuth and apparent altitude in degrees.
export function apparent(position) {
  const altitude = Math.asin(Math.max(-1, Math.min(1, position.up))) / rad
  return {
    azimuth: (Math.atan2(position.east, position.north) / rad + 360) % 360,
    altitude: altitude + refraction(altitude),
  }
}

// Offset from UTC in hours of an IANA zone at an instant, summer time included.
const formats = new Map()
export function zoneOffset(timeZone, ms) {
  let format = formats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formats.set(timeZone, format)
  }
  const p = Object.fromEntries(format.formatToParts(ms).map((x) => [x.type, +x.value]))
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((local - Math.floor(ms / 1000) * 1000) / 60000) / 60
}

// One civil day at a site. Without a date it is the solstice of the season.
export function solarDay({
  lat = 35.69156,
  lon = 139.75308,
  offset = 9,
  winter = false,
  date = winter ? '2026-12-21' : '2026-06-21',
  timeZone,
} = {}) {
  const midnight = Date.parse(date + 'T00:00:00Z')
  const hours = timeZone ? zoneOffset(timeZone, midnight + (12 - offset) * 3600000) : offset
  // Summer time may begin or end during the day: its offsets and when (UTC).
  let before = hours,
    after = hours,
    change = Infinity
  if (timeZone) {
    let from = midnight - 14 * 3600000,
      to = midnight + 38 * 3600000
    before = zoneOffset(timeZone, from)
    after = zoneOffset(timeZone, to)
    if (before !== after) {
      while (to - from > 1000) {
        const middle = Math.floor((from + to) / 2000) * 1000
        if (zoneOffset(timeZone, middle) === before) from = middle
        else to = middle
      }
      change = to
    }
  }
  // A civil time which occurs twice is the first of them; one which the clocks
  // skipped runs on from before the change.
  function instant(minute) {
    const local = midnight + minute * 60000
    const early = local - before * 3600000
    if (early < change) return early
    const late = local - after * 3600000
    return late >= change ? late : early
  }
  const position = (minute) => solarPosition(instant(minute), lat, lon)
  // Apparent [east, north, up].
  function direction(minute) {
    const p = position(minute)
    const altitude = Math.asin(p.up) / rad
    const lifted = (altitude + refraction(altitude)) * rad
    const scale = Math.cos(lifted) / (Math.hypot(p.east, p.north) || 1)
    return [p.east * scale, p.north * scale, Math.sin(lifted)]
  }
  // Transit, then the upper limb on a flat sea horizon.
  let noon = 720 - 4 * (lon - 15 * hours)
  for (let i = 0; i < 3; i++) {
    const p = position(noon)
    const sinHour = -p.east / Math.cos(p.declination * rad)
    noon -= Math.asin(Math.max(-1, Math.min(1, sinHour))) / rad / 0.25
  }
  const HORIZON = -0.833
  const crossing = (from, to) => {
    const above = (minute) => Math.asin(position(minute).up) / rad - HORIZON
    if (above(from) > 0 === above(to) > 0) return above(from) > 0 ? from : to
    for (let i = 0; i < 40; i++) {
      const middle = (from + to) / 2
      if (above(middle) > 0 === above(from) > 0) from = middle
      else to = middle
    }
    return (from + to) / 2
  }
  const rise = crossing(noon - 720, noon),
    set = crossing(noon, noon + 720)
  return { direction, instant, position, noon, rise, set, offset: hours, date }
}
