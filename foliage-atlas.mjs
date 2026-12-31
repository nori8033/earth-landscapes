const tau = 2 * Math.PI
export function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function treeAtlas(leafScale = 1) {
  // Preserve coverage when using finer leaves on large canopy planes.
  const leafCount = Math.round(48 / (leafScale * leafScale))
  const random = generator(5751)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  for (let tile = 0; tile < 4; tile++) {
    ctx.save()
    ctx.translate((tile % 2) * 512, Math.floor(tile / 2) * 512)
    ctx.beginPath()
    ctx.rect(3, 3, 506, 506)
    ctx.clip()
    // A cluster of overlapping twigs. Brightness encodes local light penetration.
    for (let twig = 0; twig < 30; twig++) {
      const angle = twig * 2.4,
        spread = 165 * Math.sqrt(random())
      const x = 255 + Math.cos(angle) * spread,
        y = 235 + Math.sin(angle) * spread
      ctx.strokeStyle = '#494949'
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.moveTo(256, 473)
      ctx.quadraticCurveTo(250 + (x - 250) * 0.85, 370, x, y)
      ctx.stroke()
      for (let leaf = 0; leaf < leafCount; leaf++) {
        const a = random() * tau,
          d = Math.sqrt(random()) * 80
        const shade = Math.floor(64 + twig * 2.8 + random() * 85 + (230 - y) * 0.11)
        ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')'
        ctx.beginPath()
        const r = (5 + random() * 8) * leafScale
        ctx.ellipse(
          x + d * Math.cos(a),
          y + d * Math.sin(a) * 0.78,
          r,
          r * (0.34 + random() * 0.3),
          a + random() * 2,
          0,
          tau,
        )
        ctx.fill()
      }
    }
    ctx.restore()
  }
  return canvas
}
