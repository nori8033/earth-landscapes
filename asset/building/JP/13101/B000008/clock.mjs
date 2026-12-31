// Moves the clock hands of model.glb (materials postalHour, postalMinute).
// The entrance faces local -X. Its dial's three o'clock points towards +Z.
export function bindClock(group) {
  // The standalone viewer shares the mesh buffers with the scene, but clones its transforms.
  const hands = ['postalHour', 'postalMinute'].map((name) => {
    const geometry = group.getObjectByName(name).geometry
    const { position, normal } = geometry.attributes
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius += 3
    return [[position, position.array.slice(), 18.65, -5], [normal, normal.array.slice(), 0, 0]]
  })
  return minutes => {
    hands.forEach((attributes, i) => {
      const angle = 2 * Math.PI * minutes / (i ? 60 : 720)
      const c = Math.cos(angle), s = Math.sin(angle)
      for (const [attribute, source, cy, cz] of attributes) {
        for (let j = 0; j < attribute.count; j++) {
          const y = source[3 * j + 1] - cy, z = source[3 * j + 2] - cz
          attribute.setXYZ(j, source[3 * j], cy + c * y - s * z, cz + s * y + c * z)
        }
        attribute.needsUpdate = true
      }
    })
  }
}
