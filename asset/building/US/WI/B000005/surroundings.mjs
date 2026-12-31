// The grounds around Yerkes Observatory; the building is model.glb.
export function surroundings({ box, ring, dome, tree, shape, T, random }) {
  // Auxiliary white dome with equatorial seam and shutter.
  ring('dddcd8', -9, 1.32, -32, 1.35, 1.7)
  ring('999fa0', -9, 2.95, -32, 1.41, 0.13)
  dome('eeeef0', -9, 3.08, -32, 1.38, 1.38)
  for (const dx of [-0.22, 0.22])
    shape('c4c7cc', new T.TorusGeometry(1.39, 0.035, 5, 28, Math.PI).rotateY(Math.PI / 2), -9 + dx, 3.08, -32)
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    box('c4c7cc', -9 + 1.35 * Math.sin(a), 2.16, -32 + 1.35 * Math.cos(a), 0.042, 1.59, 0.055, a)
    shape('c4c7cc', new T.TorusGeometry(1.39, 0.016, 3, 16, Math.PI / 2).rotateY(a), -9, 3.08, -32)
  }
  ring('747981', -9, 1.32, -32, 1.46, 0.14, 1.46, 32)
  box('c4c7cc', -9, 2.11, -30.69, 0.86, 1.41, 0.18)
  box('dddcd8', -9, 2.11, -30.55, 0.72, 1.28, 0.095)
  box('555962', -8.8, 2.13, -30.46, 0.15, 0.05, 0.05)
  // Woodland edges broken by the west meadow and paths to the south.
  for (let i = 0; i < 155; i++) {
    const a = i * 2.4
    const r = 104 + random() * 60 + 32 * Math.cos(3 * a) - 16 * Math.sin(7 * a)
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    if (z < -25 && Math.abs(x) < 56) continue
    tree(x, z, 10 + random() * 14)
    tree(x + 7, z - 6, 4 + random() * 7)
  }
  for (const [x, z, h] of [
    [-62, -39, 18],
    [-53, -26, 15],
    [-74, -27, 22],
    [63, -22, 17],
    [68, -35, 21],
    [77, -28, 18],
    [-41, 27, 18],
    [-37, 35, 17],
    [45, 27, 20],
    [52, 25, 16],
    [-42, 39, 14],
    [11, 52, 20],
    [73, -45, 24],
    [-55, -79, 23],
    [-12, 71, 24],
    [0, -36, 8.8],
    [3, -36, 9.6],
    [5, -36, 7.5],
  ])
    tree(x, z, h, true, false, h >= 14)
  // A loose evergreen group on the far side of the meadow.
  for (const [x, z, h] of [
    [-25, 72, 18],
    [-20, 76, 22],
    [-14, 72, 13],
    [35, 60, 16],
    [39, 66, 14],
    [-61, -47, 19],
  ])
    tree(x, z, h, true, true)
  for (let i = 0; i < 48; i++) {
    const angle = i * 2.4,
      r = 112 + random() * 38
    const x = r * Math.sin(angle),
      z = r * Math.cos(angle)
    for (let j = 0; j < 4; j++) tree(x + random() * 16, z + random() * 13, 3.8 + random() * 5.6)
  }
  for (const [x, z, h] of [
    [-23, 27, 16],
    [27, 23, 19],
    [-48, 42, 8],
    [53, 35, 10],
    [-55, 35, 6],
    [42, 29, 6],
    [15, 68, 8],
  ])
    tree(x, z, h, true, false, h >= 14)
  for (let i = 0; i < 21; i++) tree(56 + random() * 18, random() * 28 - 36, 3 + random() * 6)
}
