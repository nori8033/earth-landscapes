// Use the same dome colours, directional cloud field and solar
// chord distance as main.js. The caller supplies a unit ray before tonemapping.
export const sky = /* wgsl */ `
fn skyAir(chord: f32) -> vec3f {
  let halo = exp(-5.0 * chord) * (0.13 + 0.58 * g.sky.y);
  return g.horizon.xyz + g.solar.xyz * halo;
}

fn skyNoise(p: vec2f) -> f32 {
  return textureSampleLevel(noiseTileTex, noiseTileSampler, p / 256.0, 0.0).r;
}

fn skyFbm(p: vec2f) -> f32 {
  return 0.46 * skyNoise(p) + 0.26 * skyNoise(p * 2.13)
       + 0.16 * skyNoise(p * 4.07) + 0.08 * skyNoise(p * 8.31)
       + 0.04 * skyNoise(p * 16.1);
}

fn skyColor(dir: vec3f) -> vec3f {
  let chord = length(dir - g.sun.xyz);
  let height = pow(clamp(dir.y * 2.6, 0.0, 1.0), 0.68);
  var color = mix(skyAir(chord), g.zenith.xyz, height);

  if (g.sky.x > 0.0 && dir.y > 0.015) {
    let p = dir.xz / (dir.y + 0.094) * vec2f(2.15, 2.6);
    let density = skyFbm(p + 2.3 * skyFbm(p * 0.52));
    let veil = smoothstep(0.395, 0.66, density) * g.sky.x * smoothstep(0.015, 0.14, dir.y);
    let lit = mix(vec3f(0.8, 0.83, 0.89), vec3f(1.0, 0.99, 0.96), skyNoise(p * 1.3));
    let clouds = mix(vec3f(0.065, 0.084, 0.14), lit, g.sun.w) + vec3f(0.57, 0.27, 0.14) * g.sky.y;
    color = mix(color, clouds, veil);
  }

  let disc = 1.0 - smoothstep(0.00445, 0.00485, chord);
  return color + g.solar.xyz * g.sky.z * (disc + 0.65 * exp(-78.0 * chord));
}

fn ridgeColor(v: Vertex) -> vec3f {
  let air = skyAir(length(normalize(v.world) - g.sun.xyz));
  return mix(vec3f(0.04, 0.068, 0.13), air * (0.65 + 0.1 * m.params.x), g.sun.w + 0.12);
}
`

// Match the repeating value-noise tile in deck.mjs. One byte per
// texel, uploaded once per device. Sample with a repeating linear sampler.
export function noiseTile() {
  const pixels = new Uint8Array(256 * 256)
  let state = 98765
  for (let i = 0; i < pixels.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    pixels[i] = state >>> 24
  }
  return pixels
}
