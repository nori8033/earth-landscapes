// See treeMaterials, surface and ground recipes in main.js.
export const trees = /* wgsl */ `
fn treeLight(n: vec3f) -> vec3f {
  let day = g.sun.w;
  let direct = day * max(dot(normalize(n), g.sun.xyz), 0.0);
  return (0.2 + 0.72 * day) * sqrt(vec3f(0.462, 0.548, 0.722) + direct * vec3f(0.98, 0.83, 0.62));
}

fn foliageColor(v: Vertex, shade: f32) -> vec3f {
  let kind = m.params.x;
  let day = g.sun.w;
  let light = 0.41 + 0.59 * shade;
  if (kind == 6.0) {
    let sprig = textureSampleLevel(leavesMap, linearSampler, vec2f(v.uv.x, 1.0-v.uv.y), 0.0);
    if (sprig.a <= 0.35) { discard; }
    return sprig.rgb * (day * 0.88 + 0.105) * light * (0.67 + 0.33*smoothstep(0.0,0.56,v.local.y));
  }
  if (kind == 1.0) {
    // woodland.mjs stores local light penetration in the red channel. Only
    // this canvas atlas is bottom-up in the model's UV convention.
    let leaf = textureSampleLevel(leavesMap, linearSampler, vec2f(v.uv.x, 1.0 - v.uv.y), 0.0);
    if (leaf.a <= 0.39) { discard; }
    let d = max(dot(normalize(v.world), g.sun.xyz), 0.0);
    let rim = d * d * d * d * d;
    let green = mix(vec3f(0.135, 0.245, 0.093), vec3f(0.365, 0.438, 0.123), v.info.y);
    let trans = vec3f(0.35, 0.36, 0.075) * rim * leaf.r;
    let skyLight = (0.93 * v.info.x + 0.15) * (1.3 * leaf.r + 0.15);
    let night = green * vec3f(0.075, 0.07, 0.09) * (1.0 - day);
    return skyLight * ((green + trans) * light * (0.98 * day + 0.105) + night);
  }
  if (kind == 2.0) {
    let bark = skyFbm(v.world.xz * 13.0 + vec2f(v.world.y * 1.7));
    return vec3f(0.27, 0.213, 0.16) * (bark + 0.46) * treeLight(v.normal) * light;
  }
  if (kind == 3.0) {
    // Species-specific sprays already contain their leaf colour.
    let leaf = textureSampleLevel(leavesMap, linearSampler, v.uv, 0.0);
    if (leaf.a <= 0.41) { discard; }
    return leaf.rgb * treeLight(v.normal) * (0.52 + 0.48 * shade);
  }
  if (kind == 4.0) {
    let canopy = skyFbm((v.world.xz + vec2f(v.world.y)) * 2.4);
    return v.info.xyz * treeLight(v.normal) * (1.6 * canopy + 0.18);
  }
  // Break up the edges of the far crowns in their own local coordinates.
  let p = v.info.xy + vec2f(7.0 * v.info.z);
  let rough = skyFbm(p * 4.5) * 0.48 + skyFbm(p * 38.0) * 0.26;
  let amount = rough - length(v.info.xy) + 0.47;
  if (smoothstep(0.001, 0.05, amount) <= 0.45) { discard; }
  let tint = mix(vec3f(0.1, 0.26, 0.18), vec3f(0.39, 0.46, 0.15), v.info.z);
  return tint * (rough * 2.7 + v.info.y * 0.28) * (day * 0.91 + 0.14);
}
`
