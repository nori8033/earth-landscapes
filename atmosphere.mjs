// The air shared by the packed renderer (gpu-sky.mjs) and the TSL materials of
// main.js. Distances are in metres from the eye.

// The sky at the horizon in a direction, in display space: also what haze
// scatters towards the eye.
export const AIR_LIGHT = /* wgsl */ `fn airLight(dir: vec3f, sun: vec3f, solar: vec3f, horizon: vec3f, dusk: f32) -> vec3f {
  let flat_dir = dir.xz / max(length(dir.xz), 0.0001);
  let flat_sun = sun.xz / max(length(sun.xz), 0.0001);
  let toward = 0.5 + 0.5 * dot(flat_dir, flat_sun);
  // At twilight the warm light stays on the sun's side; opposite is cool.
  let base = horizon * mix(vec3f(1.0), vec3f(0.66, 0.72, 1.06), dusk * (1.0 - toward * toward));
  // Aerosols scatter mostly forward (Henyey-Greenstein, g = 0.76).
  let spread = max(1.5776 - 1.52 * dot(dir, sun), 0.05);
  let phase = 0.0336 / (spread * sqrt(spread));
  return base + solar * phase * (0.055 + 0.24 * dusk);
}`

// A surface seen through the air, mixed and returned in linear light.
// Extinction is nearly grey for aerosols and mostly blue for molecules, so
// distant shadows turn blue before they fade into the horizon. The air thins
// upwards with a scale height of 1 km. A density below 1 lets lamps and water
// carry further. Every pixel runs this, so exp() and the decoding of the air
// colour are the usual short approximations.
export const AERIAL = /* wgsl */ `fn aerial(rgb: vec3f, world: vec3f, air: vec3f, density: f32) -> vec3f {
  let column = 1.0 / (1.0 + 0.45 * clamp(world.y / 1000.0, -1.0, 8.0));
  let depth = vec3f(0.000102, 0.000128, 0.000188) * (density * column * length(world));
  let through = 1.0 / (1.0 + depth * (1.0 + 0.5 * depth));
  let sky = air * air * (0.8 + 0.2 * air);
  return mix(sky, pow(max(rgb, vec3f(0.0)), vec3f(2.2)), 0.05 + 0.95 * through);
}`
