// Yucatán limestone plain. The clearing is bordered by low seasonal forest.
export default function clearing({ T, shape, tree, box, ring, path, startSection }) {
  let seed = 438
  const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const wood = '604c38',
    stone = 'limestone'
  box('grass', 0, -0.11, 0, 2800, 0.2, 2800)
  path('clay', 0.8, -37, -2, 12, 3, 0.002)
  path('clay', -2, 12, 20, 43, 2.6, 0.003)
  path('clay', 20, 43, 42, 68, 2.8, 0.004)
  path('clay', 0.8, -37, 23, -84, 3, 0.005)
  function rope(x, z, X, Z) {
    const l = Math.hypot(X - x, Z - z)
    const spans = Math.ceil(l / 5)
    const point = t => [x + (X - x) * t / spans, 0.82, z + (Z - z) * t / spans]
    for(let i=0;i<=spans;i++){
      const [px,,pz] = point(i)
      // The shared corner posts are built by the next span.
      if(i<spans || Z===29){
        ring(wood,px,-.025,pz,.045,1.025,.045,9)
        ring('827963',px,.799,pz,.053,.042,.053,8)
      }
      if(i===spans)break
      let last=point(i)
      for(let j=1;j<=5;j++){
        const next=point(i+j/5)
        next[1]-=.097*Math.sin(j*Math.PI/5)
        rod('827963',last,next,.009)
        last=next
      }
    }
  }
  rope(38, -53, 14, -10)
  rope(14, -10, 11, 2)
  rope(11, 2, 10, 29)
  for (const [x, z, w, d, h] of [
    [14, -67, 14, 11, 3],
    [28, 105, 13, 9, 8],
    [-33, -107, 25, 18, 5],
    [45, -245, 34, 33, 10],
    [65, 68, 25, 9, 5],
  ]) {
    for (let i = 0; i < 6; i++) box(stone, x, i * h * 0.09 + 0.25, z, w - i * 0.9, h * 0.097, d - i * 0.61)
    box(stone, x, 0.74 * h, z, w * 0.61, h * 0.52, d * 0.45)
    for (let i = -1; i <= 1; i++) box('473e32', x + i * w * 0.2, h * 0.709, z - d * 0.23, 1.4, h * 0.38, 0.13)
    box('887965', x, h, z, w * 0.66, 0.53, d * 0.51)
  }
  // Artisans' folding tables line the shaded western side of the clearing.
  path('clay', -13.12, -61, -13.02, 31, 6.28, 0.016)
  const cloth = ['953f30', '286c7c', 'ac6736', '374864', '815240', '905652']
  const ivory = 'e3d4b5',
    black = '33302d',
    gold = 'cca14c'
  const ball = new T.SphereGeometry(1, 9, 6)
  function rod(k, a, b, r) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b)
    const g = new T.CylinderGeometry(r, r, u.distanceTo(v), 6)
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().sub(u).normalize()),
    )
    shape(k, g, ...u.lerp(v, 0.5).toArray())
  }
  function shade(k, x, z) {
    ring(wood, x, 0, z, 0.036, 2.86, 0.032, 10)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        b = a + Math.PI / 5
      const point = (t, u) => [
        x + 1.93 * u * Math.sin(t),
        2.86 - 0.31 * u - 0.27 * u * u,
        z + 1.93 * u * Math.cos(t),
      ]
      const g = new T.PlaneGeometry(1, 1, 5, 6),
        p = g.attributes.position
      for (let j = 0; j < p.count; j++) {
        const v = (j % 6) / 5,
          u = Math.floor(j / 6) / 6,
          q = point(a + (b - a) * v, u)
        q[1] -= 0.074 * u * Math.sin(Math.PI * v)
        p.setXYZ(j, ...q)
      }
      shape(k, g, 0, 0, 0)
      rod(wood, [x, 1.98, z], point(a, 0.61), 0.014)
      for (let j = 0; j < 4; j++) rod(ivory, point(a, j / 4), point(a, (j + 1) / 4), 0.012)
      const q = point(a, 1),
        r = point(b, 1),
        m = point((a + b) * 0.5, 1)
      m[1] -= 0.074
      rod(ivory, q, m, 0.025)
      rod(ivory, m, r, 0.025)
    }
    ring(gold, x, 2.86, z, 0.077, 0.09, 0.036, 9)
  }
  for (let j = 0; j < 18; j++) {
    const x = -15.4 - 0.8 * Math.cos(j),
      z = -54 + 4.65 * j
    const done = startSection(x, z, (rnd() - 0.5) * 0.19)
    const color = cloth[j % 6]
    if (j % 3 !== 1) shade([ivory, '436584', '817760', 'b35b3f'][j % 4], -0.86, 0.13)
    for (const side of [-1, 1]) {
      const v = 1.23 * side
      for (const t of [-1, 1]) rod(wood, [0.52 * t, 0, v], [-0.43 * t, 0.8, v], 0.037)
      ring(black, 0, 0.386, v, 0.06, 0.075, 0.061, 8)
      rod(wood, [-0.69, 0, v], [-0.69, 2.05, v], 0.026)
    }
    rod(wood, [-0.69, 2.05, -1.38], [-0.69, 2.05, 1.38], 0.029)
    box(wood, 0, 0.787, 0, 1.02, 0.088, 3.03)
    box(color, 0, 0.84, 0, 1.07, 0.032, 3.08)
    const drape = new T.PlaneGeometry(1, 1, 72, 5),
      p = drape.attributes.position
    for (let k = 0; k < p.count; k++) {
      const t = (k % 73) / 72,
        v = Math.floor(k / 73) / 5
      p.setXYZ(
        k,
        0.528 + v * (0.028 * Math.sin(t * 67) + 0.018 * Math.cos(t * 103)),
        0.856 - v * (0.58 + 0.038 * Math.sin(t * 26)),
        3.08 * (t - 0.5),
      )
    }
    shape(color, drape, 0, 0, 0)
    for (let t = -6; t <= 6; t++) {
      const v = t * 0.223
      box(cloth[(t + j + 6) % 6], 0.589, 0.56, v, 0.016, 0.47, 0.21)
      for (let i = 0; i < 3; i++) box([gold, ivory, black][i], 0.601, 0.39 + i * 0.06, v, 0.014, 0.033, 0.207)
    }
    for (let t = -2; t <= 2; t++) {
      if (j % 4 === 2 || rnd() < 0.23) continue
      const v = t * 0.48
      box(cloth[(j + t + 5) % 6], -0.683, 1.565, v, 0.026, 0.96, 0.453)
      for (let l = 0; l < 7; l++) {
        const y = 1.21 + l * 0.115
        box([ivory, black, gold][l % 3], -0.66, y, v, 0.021, l % 3 === 0 ? 0.049 : 0.018, 0.451)
      }
      shape(gold, new T.BoxGeometry(0.022, 0.18, 0.18).rotateX(0.785), -0.64, 1.6, v)
      shape(black, new T.BoxGeometry(0.022, 0.094, 0.094).rotateX(0.785), -0.622, 1.6, v)
    }
    for (let i = 0; i < 10; i++) {
      const v = -1.32 + i * 0.292,
        k = [wood, black, ivory, '9e5135'][i % 4]
      if ((j % 4 === 1 && i % 3 === 0) || j % 4 === 2) {
        for (let n = 0; n < 5; n++)
          box(n % 2 ? wood : k, 0.235, 0.882 + n * 0.049, v, 0.25 - 0.04 * n, 0.05, 0.237 - 0.036 * n)
        box(wood, 0.235, 1.146, v, 0.083, 0.093, 0.072)
      } else if ((j + i) % 3) {
        ring(wood, 0.27, 0.855, v, 0.112, 0.048, 0.112, 8)
        shape(k, ball, 0.27, 1.031, v, 0.093, 0.14, 0.114)
        for (const side of [-1, 1])
          shape(k === black ? gold : black, ball, 0.358, 1.06, v + side * 0.043, 0.013, 0.016, 0.029)
        box(gold, 0.373, 1.018, v, 0.042, 0.062, 0.026)
        box(black, 0.357, 0.977, v, 0.024, 0.016, 0.067)
      } else {
        for (let m = 0; m < 3; m++) ring(ivory, 0.24, 0.858 + m * 0.026, v, 0.141, 0.026, 0.139, 12)
        ring(gold, 0.24, 0.927, v, 0.085, 0.115, 0.063, 12)
        ring(wood, 0.24, 0.948, v, 0.085, 0.025, 0.082, 12)
      }
      const u = -0.15
      for (let m = 0; m < 4; m++) box(cloth[(j + i + m) % 6], u, 0.882 + m * 0.053, v, 0.32, 0.052, 0.263)
    }
    done()
  }
  // Irregular low forest behind the crafts market. Break the silhouettes
  // with lower branches instead of a clipped hedge behind each table.
  const bush = new T.IcosahedronGeometry(1, 1)
  const branches=bush.attributes.position
  for(let i=0;i<branches.count;i++){
    const x=branches.getX(i),y=branches.getY(i),z=branches.getZ(i)
    const f=1+.16*Math.sin(16*x+9*y-13*z)
    branches.setXYZ(i,x*f,y*f,z*f)
  }
  for (let j = 0; j < 275; j++) {
    const x = -31 - rnd() * 13,
      z = rnd() * 112 - 63,
      h = 1 + rnd() * 3.7
    if(j%6===0)tree(x+5,z,h+2,false,false,false,-.18)
    shape(j % 2 ? '38542c' : '527036', bush, x, h * 0.48, z, 1.8 + rnd(), h, 2.46, j)
  }
  for (let i = 0; i < 510; i++) {
    const a = rnd() * Math.PI * 2,
      w = rnd() * 39
    const x = 34 + Math.sin(a) * (59 + w),
      z = -12 + Math.cos(a) * (73 + w)
    if (Math.abs(x + 15) < 4 || (x>13&&x<30&&z<-42&&z>-78)) continue
    tree(x, z, 6 + rnd() * 13, Math.hypot(x, z) < 35, false, rnd() < 0.45)
    if (i % 3 === 0 && Math.abs(x + 15) > 9) shape('527036', bush, x, 0.65, z, 1.6, 1.15, 1.9)
  }
  for (let i = 0; i < 14; i++) tree(-20 - rnd() * 5, rnd() * 91 - 44, 9 + rnd() * 7, true, false, true)
  // Windrows of pale limestone grit and worn turf in the apron.
  const flecks=[[],[],[]]
  for(let i=0;i<86;i++){
    const x=1+rnd()*12,z=rnd()*46-37
    if(Math.abs(x+.057*z+1.3)<1.61)continue
    const r=.25+rnd()*1.44
    for(let j=0;j<46;j++){
      const a=rnd()*Math.PI*2,d=r*rnd(),px=x+d*Math.cos(a),pz=z+d*Math.sin(a)*.76
      const l=.009+rnd()**2*.096,w=l*(.3+.47*rnd())
      const h=-.007+.005*rnd()
      flecks[j%3].push(px-l,h,pz-w,px,h+.004,pz+w,px+l,h,pz)
    }
  }
  for(const [i,vertices] of flecks.entries()){
    const patch=new T.BufferGeometry()
    patch.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    shape(['9f9650','aa975a','838243'][i],patch,0,0,0)
  }
}
