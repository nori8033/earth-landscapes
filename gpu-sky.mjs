import { AIR_LIGHT, AERIAL } from './atmosphere.mjs'

// Use the same dome colours and directional cloud field as main.js. The caller
// supplies a unit ray before tonemapping.
export const sky = /* wgsl */ `
${AIR_LIGHT}
${AERIAL}
fn skyAir(dir: vec3f) -> vec3f {
  return airLight(dir, g.sun.xyz, g.solar.xyz, g.horizon.xyz, g.sky.y);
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
  let mu = dot(dir, g.sun.xyz);
  let air = skyAir(dir);
  let height = pow(clamp(dir.y * 2.6, 0.0, 1.0), 0.68);
  // Rayleigh scattering leaves the blue deepest a quarter turn from the sun.
  let zenith = g.zenith.xyz * (1.0 - 0.2 * g.sun.w * (1.0 - mu * mu));
  var color = mix(air, zenith, height);

  if (g.sky.x > 0.0 && dir.y > 0.015) {
    let p = dir.xz / (dir.y + 0.094) * vec2f(2.15, 2.6);
    let density = skyFbm(p + 2.3 * skyFbm(p * 0.52));
    let veil = smoothstep(0.395, 0.66, density) * g.sky.x * smoothstep(0.015, 0.14, dir.y);
    let lit = mix(vec3f(0.8, 0.83, 0.89), vec3f(1.0, 0.99, 0.96), skyNoise(p * 1.3));
    // Thin cloud glows around the sun, and sinks into the haze near the horizon.
    let silver = g.solar.xyz * pow(saturate(mu), 8.0) * 0.1;
    let clouds = mix(vec3f(0.065, 0.084, 0.14), lit, g.sun.w)
               + vec3f(0.57, 0.27, 0.14) * g.sky.y * (0.5 + 0.8 * saturate(mu)) + silver;
    color = mix(color, mix(air, clouds, exp(-0.04 / dir.y)), veil);
  }

  let disc = 1.0 - smoothstep(0.00445, 0.00485, chord);
  return color + g.solar.xyz * g.sky.z * (1.6 * disc + 0.5 * exp(-78.0 * chord));
}

// The mountain layers stand at their own distances, so the air separates them.
// In linear light, as aerial() returns it.
fn ridgeColor(v: Vertex) -> vec3f {
  let forest = vec3f(0.07, 0.11, 0.12) * (0.12 + 0.88 * g.sun.w);
  return aerial(forest, v.world, skyAir(normalize(v.world)), 1.0);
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
