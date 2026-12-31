import { apothem, bearings, postPitch } from './kitanomaru.mjs'

// L000001. Match deck.mjs in deck-local metres. The five railing
// planes use the same bearings, spacing and inset as the rooftop geometry.
export const deck = /* wgsl */ `
const roofDeckSides = array<vec2f, ${bearings.length}>(
  ${bearings.map((a) => `vec2f(${Math.sin(a)}, ${Math.cos(a)})`).join(',\n  ')}
);
const roofDeckPitch = ${postPitch};

fn roofDeck(v: Vertex, shade: f32) -> vec3f {
  let top = m.params.y == 1.0;
  let p = v.local.xz;
  let cuts = abs(fract(p / select(vec2f(1.08, 7.6), vec2f(2.1, 3.6), top)) - 0.5);
  let line = max(cuts.x, cuts.y);
  let aa = max(fwidth(line), 0.000001);
  let seam = smoothstep(0.494 - aa, 0.494 + aa, line);
  let footprint = length(fwidth(p));
  let grain = 1.0 - smoothstep(0.009, 0.042, footprint);
  let grit = skyFbm(p * 0.69) * 0.11 + mix(0.5, skyNoise(p * 47.0), grain) * 0.098;

  var dirt = 0.0;
  var shadow = 1.0 - shade;
  if (top) {
    var dist = ${apothem};
    for (var i = 0u; i < ${bearings.length}u; i++) {
      let n = roofDeckSides[i];
      let gap = ${apothem - 0.12} - dot(p, n);
      dist = min(dist, gap);
      let toward = dot(n, g.sun.xz);
      if (toward <= 0.0 || g.sun.y <= 0.0 || gap < 0.0) { continue; }
      let along = gap / max(0.001, toward);
      let height = along * g.sun.y;
      if (height > 1.29) { continue; }
      let t = vec2f(n.y, -n.x);
      let proj = dot(p, t) + along * dot(t, g.sun.xz);
      let picket = abs(fract(proj * (12.0 / roofDeckPitch) + 0.5) - 0.5);
      let post = abs(fract(proj / roofDeckPitch + 0.5) - 0.5);
      let bars = 1.0 - min(smoothstep(0.035, 0.11, picket), smoothstep(0.016, 0.03, post));
      let cap = 1.0 - smoothstep(0.018, 0.045, abs(height - 1.22));
      let within = 1.0 - smoothstep(4.0 * roofDeckPitch - 0.06, 4.0 * roofDeckPitch, abs(proj));
      shadow = max(shadow, max(cap, bars) * within * (1.0 - smoothstep(1.25, 1.29, height)));
    }
    if (dist < 1.18) {
      dirt = (1.0 - smoothstep(0.13, 1.18, dist)) * skyFbm(p * 3.0) * 0.18;
    }
  }

  let base = select(vec3f(0.272, 0.273, 0.264), vec3f(0.424, 0.414, 0.391), top)
             + grit - dirt - seam * 0.077;
  // Approximate Tokyo swatches 7/8 with their measured mean albedo and
  // occlusion, adding fine mottling only where pixels resolve the texture.
  let tint = select(vec3f(0.413, 0.428, 0.440), vec3f(0.582, 0.563, 0.525), top);
  let detail = (skyNoise(p * 32.0) - 0.5) * grain * select(0.06, 0.25, top);
  let color = mix(base, tint + detail, 0.39) * select(0.999, 0.996, top);
  let day = g.sun.w;
  let direct = max(dot(normalize(v.normal), g.sun.xyz), 0.0) * day;
  let light = sqrt(vec3f(0.462, 0.548, 0.722) + vec3f(0.98, 0.83, 0.62) * direct);
  return color * (0.2 + 0.72 * day) * light * (1.0 - 0.44 * day * g.extra.x * shadow);
}
`
