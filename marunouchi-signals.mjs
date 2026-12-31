// Half-second ticks, independent of the solar clock. Opposite approaches
// share a phase. Two seconds of all-red separate the two through movements.
export function trafficPhase(tick) {
  const active = tick % 120 < 60 ? 'along' : 'across'
  const t = tick % 60
  const lit = []
  for (const axis of ['along', 'across']) {
    const go = axis === active
    lit.push(axis + (!go || t >= 56 ? 'Red' : t >= 50 ? 'Amber' : 'Green'))
    if (!go || t >= 46) lit.push(axis + 'Stop')
    else if (t < 36 || t % 2) lit.push(axis + 'Walk')
  }
  return lit.join(' ')
}

// Local X runs along the station. The carriageway between the forecourt
// and Gyoko-dori spans Z = 35..53. Signal heads look along local +Z.
export function crossings({ box, ring, part, startSection }) {
  const pole = '444947', trim = '777e7c', paint = 'e1e0da'
  const halfTurn = Math.PI / 2
  function mast(x, z, vehicleHead = true) {
    ring(pole, x, 0, z, 0.135, vehicleHead ? 5.96 : 3.35, 0.094, 10)
    ring(trim, x, 0, z, 0.18, 0.25, 0.18, 10)
    box(pole, x, 1.17, z, 0.34, 0.6, 0.35)
    for (const y of vehicleHead ? [2.54, 3.08, 4.96, 5.46] : [2.54, 3.08]) ring(trim, x, y, z, 0.14, 0.08, 0.14, 10)
  }
  // The GLB lenses have backs and sides. Exclude the entire light channel
  // when the observer at the origin sees the back of the housing. Each arm
  // extends along local X and has no effect on this local +Z test.
  function lamp(x, z, angle, axis) {
    const front = x * Math.sin(angle) + z * Math.cos(angle) < 0
    return color => front ? 'traffic' + axis + color : '171d21'
  }
  function vehicle(x, z, angle, reach, axis) {
    const end = startSection(x, z, angle)
    for (const y of [5, 5.5]) box(pole, reach / 2, y, 0, Math.abs(reach), 0.086, 0.09)
    const lens = lamp(x, z, angle, axis)
    part('signal', reach, 5.25, 0.1, {
      red: lens('Red'), amber: lens('Amber'), green: lens('Green'),
    })
    end()
  }
  function pedestrian(x, z, angle, side, axis) {
    const end = startSection(x, z, angle)
    const u = 0.39 * side
    box(pole, u / 2, 2.82, 0, 0.4, 0.1, 0.1)
    const lens = lamp(x, z, angle, axis)
    part('pedHead', u, 2.82, 0, { stop: lens('Stop'), walk: lens('Walk') })
    end()
  }
  for (const s of [-1, 1]) {
    // Crossing at the ends of the divided approach from the palace.
    const inner = s * 12.4, outer = s * 24.5
    mast(inner, 54)
    mast(outer, 54, false)
    pedestrian(inner, 54, s * halfTurn, -s, 'along')
    pedestrian(outer, 54, -s * halfTurn, s, 'along')
    vehicle(inner, 54, 0, s * 5.8, 'across')
    box(paint, 18.4 * s, 0.1, 61, 10.5, 0.018, 0.45)
    // Cross the main road at both edges of the promenade and at the
    // north and south junctions. Leave the pedestrian axis clear.
    for (const u of [31, 135, 163]) {
      const x = s * u
      for (let i = 0; i < 19; i++) box(paint, x, 0.053, 35.9 + 0.9 * i, 6, 0.018, 0.45)
      // Tactile paving at lowered curbs (OSM nodes 3494551745 and
      // 3677310847). Align the estimated warning/guide strips to this crossing.
      if (u === 31) {
        box('d6a331', x, 0.013, 34.2, 3, 0.026, 0.6)
        box('dfac38', x, 0.013, 32.7, 0.3, 0.026, 2.4)
      }
      const px = x + 3.85 * s
      for (const side of [-1, 1]) {
        const z = 44 + 10 * side
        mast(px, z, u !== 135)
        pedestrian(px, z, side < 0 ? 0 : Math.PI, s * side, 'across')
        if (u !== 135) vehicle(px, z, side * halfTurn, 5.4, 'along')
      }
    }
    // North and south side streets meet the plaza on the station side.
    for (const z of [12, 30]) {
      for (let i = 0; i < 16; i++) box(paint, s * (142.25 + i * 0.9), 0.06, z, 0.45, 0.018, 5)
      for (const side of [-1, 1]) {
        const x = s * 149 + side * 8.5
        mast(x, z + 3.4, z === 30)
        pedestrian(x, z + 3.4, -side * halfTurn, -side, 'along')
        if (z === 30) vehicle(x, z + 3.4, Math.PI, side * 4.7, 'across')
      }
    }
    for (const x of [37, 169]) box(paint, x * s, 0.052, 44 + s * 4.5, 0.46, 0.018, 8.8)
    box(paint, s * 129, 0.052, 44 - s * 4.5, 0.46, 0.018, 8.8)
    box(paint, s * 149 + 3.75, 0.061, 26, 7.25, 0.018, 0.46)
    for (let i = 0; i < 14; i++)
      for (const z of [39.5, 48.5]) box(paint, s * (43 + 6 * i), 0.049, z, 3, 0.015, 0.14)
    box(paint, 83 * s, 0.052, 44, 92, 0.018, 0.16)
  }
}
