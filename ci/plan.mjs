// Fallback weights (seconds) from the 32-site benchmark, in ID order.
// A new site receives the approximate mean until its first successful bake.
const baseline = [112, 180, 81, 175, 93, 219, 186, 80, 177, 60, 91, 258, 104, 255, 56, 100, 110, 169, 91, 72, 58, 51, 100, 219, 60, 196, 143, 90, 114, 111, 221, 149]

export function partition(missing, limit = 8) {
  const groups = Array.from({ length: Math.min(missing.length, limit) }, () => ({ seconds: 0, ids: [] }))
  const weight = ({ id, seconds }) => seconds || baseline[Number(id.slice(1)) - 1] || 130
  for (const site of [...missing].sort((a, b) => weight(b) - weight(a))) {
    const group = groups.reduce((a, b) => a.seconds <= b.seconds ? a : b)
    group.ids.push(site.id)
    group.seconds += weight(site)
  }
  return groups.map(({ ids }) => ids.join(','))
}
