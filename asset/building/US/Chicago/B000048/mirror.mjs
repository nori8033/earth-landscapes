// The mirror shader of Cloud Gate; its shape is model.glb.
import { CanvasTexture, RepeatWrapping } from 'three/webgpu'
import {
  abs, asin, sin, exp, floor, atan, cameraPosition, clamp, dot, float, fract, fwidth, length, max, mix,
  normalWorld, normalize, positionLocal, positionWorld, pow, reflect, smoothstep, texture, vec2, vec3,
} from 'three/tsl'

const w = 4096, h = 1024
function drawStreetlights(c, night) {
  let seed = 372
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  c.scale(w / 360, h / 90)
  c.translate(180, 75)
  for (const shift of [-360, 0, 360]) {
    c.save()
    c.translate(shift, 0)
    for (const [az, span, alt, tint] of [
      [111, 9, 21, '#b5a698'], [122, 10, 20, '#8b888a'], [131, 12, 15, '#bca692'],
      [143, 13, 28, '#697581'], [153, 11, 22, '#827564'], [161, 6, 31, '#656362'],
      [171, 16, 38, '#b9ac92'], [183, 11, 19, '#55515b'], [188, 8, 27, '#6a757a'],
      [197, 16, 43, '#d5c8b5'], [210, 16, 22, '#655951'], [224, 13, 48, '#687985'],
      [238, 11, 23, '#a5957e'], [248, 14, 38, '#41617b'], [262, 12, 36, '#b3ac9a'],
      [274, 8, 53, '#36506c'], [286, 15, 56, '#b3b4ae'], [304, 10, 31, '#7f99ad'],
      [313, 9, 24, '#777265'], [324, 14, 31, '#627789'], [337, 9, 23, '#939899'],
      [350, 5, 17, '#91979a'], [13, 6, 12, '#888988'], [39, 10, 16, '#787974'],
      [67, 12, 24, '#ae9e88'], [83, 14, 19, '#9f9381'], [97, 10, 34, '#526473'],
    ]) {
      const x = az - span / 2
      c.fillStyle = night ? '#191721' : tint
      c.fillRect(x, -alt, span, alt + 3)
      c.fillRect(x + span * .22, -alt - 1.6, span * .6, 2)
      for (let y = -alt + .7; y < 1; y += .98)
        for (let u = x + .3; u < x + span - .47; u += .71) {
          const light = rand()
          c.fillStyle = night ? light > .77 ? '#ffcd87' : '#1a2131' : light > .8 ? '#798596' : '#2e3844'
          c.fillRect(u, y, .47, .72)
        }
      c.fillStyle = '#0003'
      c.fillRect(x, -alt, span * .28, alt + 3)
    }
    c.restore()
  }
  for (let a = -180; a < 180; a += .12) {
    const edge = Math.abs(a)
    const top = edge < 5 ? 5 : edge < 72 ? 12 : 5
    const y = top * (.8 + .22 * Math.cos(a * .52) + .23 * rand())
    c.fillStyle = night ? '#0c0b11' : rand() < .45 ? '#35402b' : '#262c23'
    c.fillRect(a, -y, .23, y + 4)
    if (night && rand() > .952) {
      c.fillStyle = '#ffbb69'
      c.fillRect(a, -.33, .33, .5)
    }
  }
  // Visible plaza furniture, lamp poles, the paired acorn lanterns, and their halos.
  for (let j = -5; j <= 5; j++) {
    const x = Math.atan2(2.72 * j, 28) * 180 / Math.PI
    c.fillStyle = night ? '#271e16' : '#685b4b'
    c.fillRect(x - 2.5, 2.6, 5, 1.5)
    for(const k of [-1,1]) c.fillRect(x + 1.88*k, 3.4, .43, 1.4)
  }
  for(const x of [13.8,40,53,114,134,216,246,307,320,346.2]){
    c.fillStyle = '#26201a'
    c.save()
    if (x > 180) c.translate(-360,0)
    c.fillRect(x-.16,-10,.32,15)
    c.fillRect(x-.54,2,1.08,3.5)
    for(const k of [-1,0,1]){
      const cx=x+.74*k, y=-10.7-.42*Math.abs(k)
      if(night) {
        const g=c.createRadialGradient(cx,y,.12,cx,y,5.3)
        g.addColorStop(0,'#fff7bb')
        g.addColorStop(.22,'#ff85328e')
        g.addColorStop(1,'#ff720000')
        c.fillStyle=g
        c.fillRect(cx-5.3,y-5.3,10.6,10.6)
      }
      c.fillStyle=night?'#fff5bb':'#b6b3a5'
      c.beginPath()
      c.ellipse(cx,y,.41,.6,0,0,Math.PI*2)
      c.fill()
    }
    c.restore()
  }
}

function streetlights(night) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  drawStreetlights(canvas.getContext('2d'), night)
  const map = new CanvasTexture(canvas)
  map.wrapS = RepeatWrapping
  return map
}

// Paint both halves in place. The CPU reads this atlas once for WebGPU.
export function mirrorImages() {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = 2 * h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.save()
  drawStreetlights(ctx, false)
  ctx.restore()
  ctx.translate(0, h)
  drawStreetlights(ctx, true)
  return canvas
}

export function cloudMirror({ mat, fog, day, sun, skyColor, lamps }) {
  const ray = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld)
  const p = positionLocal
  const u = atan(ray.z, ray.x).div(2 * Math.PI)
  const v = asin(clamp(ray.y, -1, 1)).div(Math.PI / 2).add(1 / 6)
  const uv = vec2(u.add(.5), v)
  const nightLandscape = texture(streetlights(true), uv).bias(-1.4)
  const cityLight = mix(float(1), lamps, smoothstep(.19,.26,ray.y))
  const buildings = mix(nightLandscape,texture(streetlights(false), uv).bias(-1.4), day)
  const highRise = buildings.rgb.mul(mix(.24,1,max(cityLight,day)))
  const reflectedLamp = pow(max(ray.x, 0), 2).mul(exp(abs(ray.y.sub(.13)).mul(-15)))
    .mul(float(1).sub(day))
  const gleam = pow(max(dot(ray, sun), 0), 1300).mul(day)
  const sky = skyColor(ray).add(gleam.mul(1.6))
  // Intersect the reflected ray with the terrace, including the cast shadow of
  // the sculpture itself. Filter the joint width at grazing angles.
  const ground = p.xz.add(ray.xz.mul(p.y.div(max(.013, ray.y.negate()))))
  const tile = ground.mul(vec2(.95,.64))
  const cell = abs(fract(tile).sub(.5))
  const aa = clamp(fwidth(tile), .008, .48)
  const groove = smoothstep(vec2(.485).sub(aa),vec2(.485).add(aa),cell)
    .mul(clamp(vec2(.069).div(aa),0,1))
  const variation = fract(sin(dot(floor(tile),vec2(43.349,36.381))).mul(1564.42)).sub(.5)
  const detail = variation.mul(.061).mul(float(1).sub(smoothstep(.16,.48,aa.x)))
  const local = ground.sub(sun.xz.mul(float(4).div(max(.4,sun.y))))
  const shadow = smoothstep(.57,.9,length(local.div(vec2(6,9))))
  const warm = exp(abs(ground.x.sub(19)).mul(-.16)).mul(.45)
  const stone = mix(vec3(.235,.163,.135).add(vec3(1,.68,.34).mul(warm)), vec3(.83,.755,.66), day)
    .mul(shadow.mul(.51).add(.49)).add(detail).sub(max(groove.x,groove.y).mul(.16))
  const env = mix(mix(stone, sky, smoothstep(-.01, .01, ray.y)), highRise, buildings.a.mul(float(1).sub(smoothstep(.87,.95,abs(ray.y))))).add(vec3(.21,.125,.058).mul(reflectedLamp))
  // Reflected terrace rays pass into shadow beneath the hollow. The central
  // opening admits a thin band of light from the other side of the arch.
  const radius = length(ground.div(vec2(7.2,9.7)))
  const interior = max(float(1).sub(smoothstep(.95,1.05,radius)).mul(float(1).sub(smoothstep(-.12,0,ray.y))),
    float(1).sub(smoothstep(4.1,4.94,abs(p.x))).mul(float(1).sub(smoothstep(3.5,4.5,p.y))).mul(.87))
  const bounce = smoothstep(-.7,-.12,ray.x)
  const rim = exp(abs(ray.x.add(.51)).mul(-21)).mul(.33)
  const under = mix(vec3(.052,.033,.025),vec3(.072,.067,.087),day)
    .add(env.mul(bounce.mul(.19).add(.021)))
    .add(vec3(.87,.8,.69).mul(rim).mul(day.mul(.7).add(.25)))
  const shade = smoothstep(.01, .86, p.y).mul(.87).add(.13)
  return mat(fog(mix(env,under,interior).mul(shade)))
}
