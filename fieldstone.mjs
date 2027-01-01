// The finish "fieldstone": dry walls of irregular stones, as on Japanese castle
// mounds. Both renderers use this WGSL.

export const fieldstoneHash = /* wgsl */ `
fn fieldstoneHash(cell: vec3f) -> vec3f {
  var v = vec3u(vec3i(cell)) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3f(v >> vec3u(8u)) / 16777216.0;
}
`

// Each stone is the part of a jittered 3D cell which the wall cuts through, so
// the masonry needs no wall coordinates and runs on round corners.
export const fieldstoneColour = /* wgsl */ `
fn fieldstoneColour(p: vec3f, footprint: f32) -> vec3f {
  var q = p * vec3f(1.05, 1.5, 1.05);
  q += 0.22 * sin(q.zxy * vec3f(1.9, 1.3, 1.7));
  let first = floor(q - 0.5);
  var near = 9.0;
  var next = 9.0;
  var stone = vec3f(0.0);
  for (var i = 0; i < 8; i++) {
    let cell = first + vec3f(f32(i & 1), f32((i >> 1) & 1), f32(i >> 2));
    let h = fieldstoneHash(cell);
    let d = distance(q, cell + 0.08 + h * 0.84);
    if (d < near) { next = near; near = d; stone = h.zxy; } else if (d < next) { next = d; }
  }
  var colour = vec3f(0.58, 0.5, 0.36);
  if (stone.x > 0.4) { colour = vec3f(0.52, 0.42, 0.29); }
  if (stone.x > 0.64) { colour = vec3f(0.62, 0.57, 0.46); }
  if (stone.x > 0.86) { colour = vec3f(0.43, 0.41, 0.35); }
  colour *= (0.89 + 0.22 * stone.y) * (1.1 - 0.2 * near);
  let soft = clamp(footprint * 1.6, 0.015, 0.5);
  let joint = 1.0 - smoothstep(0.07 - soft, 0.07 + soft, next - near);
  colour = mix(colour, vec3f(0.23, 0.2, 0.15), joint * (1.0 - smoothstep(0.12, 0.5, footprint)));
  // From far off the stones merge into their common tone.
  return mix(colour, vec3f(0.5, 0.43, 0.31), smoothstep(0.35, 1.1, footprint));
}
`
