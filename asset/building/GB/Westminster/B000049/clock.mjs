// Moves the clock hands of model.glb (materials hourHand, minuteHand).
const dialHeight = 57.65

// Rotate in each dial's own plane from an immutable twelve o'clock reference.
// The standalone view shares these position buffers with the landscape.
export function bindClock(group) {
  const hands = ['minuteHand', 'hourHand'].map((name, i) => {
    const geometry = group.getObjectByName(name).geometry
    const position = geometry.attributes.position
    const rest = position.clone()
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius += 4
    return (time) => {
      const angle = (time * 2 * Math.PI) / (i === 0 ? 60 : 720)
      const c = Math.cos(angle),
        s = Math.sin(angle)
      for (let j = 0; j < rest.count; j++) {
        const x = rest.getX(j),
          y = rest.getY(j) - dialHeight,
          z = rest.getZ(j)
        const rightX = Math.abs(z) > 5 ? Math.sign(z) : 0
        const rightZ = Math.abs(x) > 5 ? -Math.sign(x) : 0
        const u = x * rightX + z * rightZ
        const shift = u * (c - 1) + y * s
        position.setXYZ(j, x + shift * rightX, dialHeight + y * c - u * s, z + shift * rightZ)
      }
      position.needsUpdate = true
    }
  })
  let previous
  return (time) => {
    if (time === previous) return
    previous = time
    for (const hand of hands) hand(time)
  }
}
