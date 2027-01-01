// The demo viewer's air, added over a finished picture: extinction and the
// light scattered in by distance, a softening of far detail, and the sun's glow
// in the sky. An embedded picture (?embed) never has it. Shared by the packed
// renderer (gpu-atmosphere.mjs) and the other views (viewer.mjs). Distances are
// in metres from the eye.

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

// A display colour of the air as the picture holds it, in linear light: after
// the tone curve of the packed renderer, or before it with an exposure of zero.
export const AIR_TONE = /* wgsl */ `fn airTone(air: vec3f, exposure: f32) -> vec3f {
  let light = pow(max(air, vec3f(0.0)), vec3f(2.2));
  if (exposure == 0.0) { return light; }
  let c = light * exposure;
  let peak = max(c.r, max(c.g, c.b));
  let rolled = 1.0 - 0.1156 / (max(peak, 0.66) - 0.32);
  let k = select(1.0, rolled / max(peak, 0.0001), peak > 0.66);
  let white = 1.0 - 1.0 / (1.0 + max(peak - rolled, 0.0) * 0.05);
  return mix(c * k, vec3f(1.0), white);
}`

// The colour and reversed depth of one picture, with `share` of the air. The
// rays are forward + x*right + y*up; planes is (near, far); sun carries daylight
// and horizon twilight in w. Far detail softens from 400 m to 6 km: nearer
// things never spread over farther ones, thin lines and points of light stay,
// and magnification restores the detail.
export const airPicture = (depthType) => /* wgsl */ `fn airPicture(picture: texture_2d<f32>, depth: ${depthType},
    p: vec2i, size: vec2i, right: vec3f, up: vec3f, forward: vec3f, planes: vec2f,
    sun: vec4f, solar: vec3f, horizon: vec4f, exposure: f32, share: f32) -> vec4f {
  let src = textureLoad(picture, p, 0);
  if (share <= 0.0) { return src; }
  let depths = ${
    depthType.includes('multisampled')
      ? `vec4f(textureLoad(depth, p, 0), textureLoad(depth, p, 1),
    textureLoad(depth, p, 2), textureLoad(depth, p, 3))`
      : 'vec4f(textureLoad(depth, p, 0))'
  };
  // The nearest surface in the pixel, and zero where it is all sky.
  let z = max(max(depths.x, depths.y), max(depths.z, depths.w));
  let near = planes.x;
  let far = planes.y;
  // Nearby ground and walls are left as they are, without further work.
  let most = vec4f(near * far) / (vec4f(near) + depths * (far - near));
  if (z > 0.0 && max(max(most.x * step(1.0e-9, depths.x), most.y * step(1.0e-9, depths.y)),
      max(most.z * step(1.0e-9, depths.z), most.w * step(1.0e-9, depths.w))) < 40.0) { return src; }
  let ndc = (vec2f(p) + 0.5) / vec2f(size) * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0);
  let ray = forward + ndc.x * right + ndc.y * up;
  let stretch = length(ray);
  let dir = ray / stretch;
  let day = sun.w;
  let light = airLight(dir, sun.xyz, solar, horizon.rgb, horizon.w);

  if (z <= 0.0) {
    var color = src.rgb;
    // Rayleigh scattering leaves the blue deepest a quarter turn from the sun.
    let height = pow(clamp(dir.y * 2.6, 0.0, 1.0), 0.68);
    let mu = dot(dir, sun.xyz);
    color *= 1.0 - 0.18 * day * (1.0 - mu * mu) * height;
    // Near the horizon the sky is the air into which the land fades.
    let halo = exp(-5.0 * length(dir - sun.xyz)) * (0.13 + 0.58 * horizon.w);
    let clear = horizon.rgb + solar * halo;
    // The two differ little, so the tone curve is near enough to linear here.
    color += (light - clear) * ((0.55 + 0.45 * max(exposure, 1.0)) * (1.0 - height));
    // Aerosols glow about the sun.
    let spread = max(1.5776 - 1.52 * mu, 0.05);
    color += solar * (0.002 / (spread * sqrt(spread)));
    return vec4f(mix(src.rgb, color, share), src.a);
  }

  let axial = near * far / (near + z * (far - near));
  let distance = stretch * axial;
  var color = src.rgb;
  // Each sample's way through the air; those on the sky are left out.
  let land = step(vec4f(1.0e-9), depths);
  let spans = land * (stretch * near * far) / (vec4f(near) + depths * (far - near));
  // The viewer uses 42 degrees / vertical FOV. Fade out between 2x and 10x.
  let amount = smoothstep(0.03667, 0.18534, length(up)) * (0.5 + 0.5 * day);
  let reach = max(1, (size.y + 400) / 800);
  var offsets = array<vec2i, 12>(
    vec2i(-1, 0), vec2i(1, 0), vec2i(0, -1), vec2i(0, 1),
    vec2i(-2, 0), vec2i(2, 0), vec2i(0, -2), vec2i(0, 2),
    vec2i(-1, -1), vec2i(1, 1), vec2i(-1, 1), vec2i(1, -1));
  let soft = clamp(log(distance / 400.0) / 2.7, 0.0, 1.0) * amount;
  if (soft > 0.0) {
    let inner = min(1.0, soft * 2.0);
    let outer = max(0.0, soft * 2.0 - 1.0) * 0.75;
    var sum = src.rgb * 3.0;
    var weight = 3.0;
    var beside = array<vec3f, 4>(src.rgb, src.rgb, src.rgb, src.rgb);
    let count = select(12, 4, outer <= 0.0);
    for (var i = 0; i < count; i++) {
      let q = clamp(p + offsets[i] * reach, vec2i(0), size - 1);
      let zq = textureLoad(depth, q, 0);
      if (near * far / (near + zq * (far - near)) < axial * 0.8) { continue; }
      let c = textureLoad(picture, q, 0).rgb;
      let taken = select(outer, inner, i < 4);
      sum += c * taken;
      weight += taken;
      if (i < 4) { beside[i] = c; }
    }
    // A line or a point differs from both of its sides; an edge from only one.
    let across = abs(src.rgb - 0.5 * (beside[0] + beside[1])) - 0.5 * abs(beside[0] - beside[1]);
    let along = abs(src.rgb - 0.5 * (beside[2] + beside[3])) - 0.5 * abs(beside[2] - beside[3]);
    let ridge = max(across, along);
    let line = smoothstep(0.07, 0.18, max(ridge.r, max(ridge.g, ridge.b)));
    color = mix(sum / weight, src.rgb, 0.85 * line);
  }
  // Extinction is nearly grey for aerosols and mostly blue for molecules, so
  // distant shadows turn blue before they fade into the horizon. The air thins
  // upwards with a scale height of 1 km. Averaging the samples keeps the edges
  // between near and far smooth; on an outline against the sky, which is this
  // same air at the horizon, the surface's samples speak for the whole pixel.
  let path = spans / (vec4f(1.0) + 0.45 * clamp(dir.y * spans / 1000.0, vec4f(-1.0), vec4f(8.0)));
  let part = land / dot(land, vec4f(1.0));
  let red = 0.000102 * path;
  let green = 0.000128 * path;
  let blue = 0.000188 * path;
  var through = vec3f(0.05) + 0.95 * vec3f(
    dot(part, 1.0 / (1.0 + red * (1.0 + 0.5 * red))),
    dot(part, 1.0 / (1.0 + green * (1.0 + 0.5 * green))),
    dot(part, 1.0 / (1.0 + blue * (1.0 + 0.5 * blue))));
  // Lit windows and lamps carry further than the surfaces around them.
  let lamp = (1.0 - smoothstep(0.0, 0.2, day)) * smoothstep(0.45, 0.85, max(color.r, max(color.g, color.b)));
  through = mix(through, vec3f(1.0), 0.8 * lamp);
  let seen = mix(airTone(light, exposure), pow(max(color, vec3f(0.0)), vec3f(2.2)), through);
  return vec4f(mix(src.rgb, pow(seen, vec3f(1.0 / 2.2)), share), src.a);
}`
