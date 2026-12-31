// The site's landscape outline as seen from the fixed eye: for every azimuth column, the
// elevation spans which hide the sky. Shared by the bake and the viewer.

export const COLUMNS = 43200 // 0.5 arc minutes each
export const UNIT = 1 / 240 // degrees per stored step (0.25 arc minutes)
export const NEAR = 400 // metres: the reach of the foreground layer

// Distances are kept on a logarithmic byte scale from 1 m to 60 km.
export const distanceByte = (metres) => Math.max(0, Math.min(255, Math.round((Math.log(metres) / Math.log(60000)) * 255)))
export const distanceOf = (byte) => Math.exp((byte / 255) * Math.log(60000))

// Layout: magic, columns, span count per column (u8), then columns of low and
// high elevations (i16 deltas) and of their distances (u8). Solid spans come
// first, then the spans of foliage, which only dim what is behind them, then the
// solid spans of the foreground (within NEAR metres), only for the outline: it
// shows their shape against what stands higher behind.
export function writeLandscapeOutline(layers) {
  const counts = [],
    lows = [],
    highs = [],
    nearLow = [],
    nearHigh = []
  for (const columns of layers) {
    let last = 0
    for (const spans of columns) {
      const n = Math.min(255, spans.length / 4)
      counts.push(n)
      // Keep the upper spans if a column is ever that busy.
      for (let i = spans.length / 4 - n; i < spans.length / 4; i++) {
        const lo = Math.round(spans[i * 4] / UNIT),
          hi = Math.round(spans[i * 4 + 1] / UNIT)
        lows.push(((lo - last) << 16) >> 16)
        highs.push(((hi - lo) << 16) >> 16)
        last = lo
        nearLow.push(distanceByte(spans[i * 4 + 2]))
        nearHigh.push(distanceByte(spans[i * 4 + 3]))
      }
    }
  }
  const n = lows.length
  const out = new Uint8Array(16 + counts.length + n * 6)
  new Uint32Array(out.buffer, 0, 4).set([0x31594b53, COLUMNS, layers.length, n])
  out.set(counts, 16)
  let offset = 16 + counts.length
  for (const values of [lows, highs]) {
    for (let i = 0; i < n; i++) {
      out[offset + i] = values[i] & 255
      out[offset + n + i] = (values[i] >> 8) & 255
    }
    offset += 2 * n
  }
  out.set(nearLow, offset)
  out.set(nearHigh, offset + n)
  return out
}

export function readLandscapeOutline(buffer) {
  const [magic, columns, layerCount, n] = new Uint32Array(buffer, 0, 4)
  if (magic !== 0x31594b53) throw Error('景観の輪郭データの版が一致しません')
  const bytes = new Uint8Array(buffer)
  const counts = bytes.subarray(16, 16 + columns * layerCount)
  let offset = 16 + counts.length
  const words = () => {
    const out = new Int16Array(n)
    for (let i = 0; i < n; i++) out[i] = bytes[offset + i] | (bytes[offset + n + i] << 8)
    offset += 2 * n
    return out
  }
  const lows = words(),
    highs = words()
  const nearLow = bytes.slice(offset, offset + n),
    nearHigh = bytes.slice(offset + n, offset + 2 * n)
  const starts = new Uint32Array(columns * layerCount + 1)
  for (let i = 0, at = 0, layer = 0; layer < layerCount; layer++) {
    let last = 0
    for (let c = 0; c < columns; c++, i++) {
      starts[i] = at
      for (let k = 0; k < counts[i]; k++, at++) {
        lows[at] += last
        last = lows[at]
        highs[at] += last
      }
      starts[i + 1] = at
    }
  }
  return { columns, layers: layerCount, starts, lows, highs, nearLow, nearHigh }
}

// The span holding a direction, or -1. `layer` 0 is solid, 1 is foliage.
export function spanAt(landscapeOutline, azimuth, elevation, layer = 0) {
  const { columns, starts, lows, highs } = landscapeOutline
  const c = Math.floor((((azimuth % 360) + 360) % 360) * (columns / 360)) % columns
  const e = elevation / UNIT
  const i = layer * columns + c
  for (let s = starts[i]; s < starts[i + 1]; s++) if (e >= lows[s] && e <= highs[s]) return s
  return -1
}

const RAD = Math.PI / 180

// Fraction of a disc (the sun) which the landscape outline leaves open. `bias` raises the
// landscape outline, for its uncertainty. Foliage passes about a third of the light, and
// only counts where nothing solid stands.
export function visibleFraction(landscapeOutline, azimuth, altitude, radius, bias = 0) {
  const { columns, starts, lows, highs, layers } = landscapeOutline
  const cosine = Math.max(0.05, Math.cos(altitude * RAD))
  // How much of [from, to] one span covers. The spans of a layer do not overlap.
  const covered = (s, from, to) =>
    Math.max(0, Math.min(to, highs[s] * UNIT + bias) - Math.max(from, lows[s] * UNIT + bias))
  let open = 0,
    total = 0
  const slices = 24
  for (let k = 0; k < slices; k++) {
    const x = (((k + 0.5) / slices) * 2 - 1) * radius
    const half = Math.sqrt(radius * radius - x * x)
    const az = (((azimuth + x / cosine) % 360) + 360) % 360
    const c = Math.floor(az * (columns / 360)) % columns
    // The flat sea horizon closes whatever no model does.
    const bottom = Math.max(altitude - half, -0.02),
      top = altitude + half
    total += 2 * half
    if (top <= bottom) continue
    // What of [from, to] the solid spans leave.
    const clear = (from, to) => {
      let length = to - from
      for (let s = starts[c]; s < starts[c + 1]; s++) length -= covered(s, from, to)
      return Math.max(0, length)
    }
    let light = clear(bottom, top)
    if (layers > 1)
      for (let s = starts[columns + c]; s < starts[columns + c + 1]; s++) {
        const from = Math.max(bottom, lows[s] * UNIT + bias),
          to = Math.min(top, highs[s] * UNIT + bias)
        if (to > from) light -= 0.67 * clear(from, to)
      }
    open += Math.max(0, light)
  }
  return total ? open / total : 0
}

// Distance of the highest solid surface which overlaps the disc, or null.
export function occluderDistance(landscapeOutline, azimuth, altitude, radius) {
  const { columns, starts, lows, highs, nearHigh } = landscapeOutline
  const c = Math.floor((((azimuth % 360) + 360) % 360) * (columns / 360)) % columns
  let found = null
  for (let s = starts[c]; s < starts[c + 1]; s++)
    if (highs[s] * UNIT >= altitude - radius && lows[s] * UNIT <= altitude + radius) found = distanceOf(nearHigh[s])
  return found
}
