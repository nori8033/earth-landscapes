// One pass over the last sharp picture. Ignore the sky (reversed depth 0)
// and never spread it, a foreground edge or a bright lamp into another layer.
export function atmospherePipeline(device, format, samples) {
  const module = device.createShaderModule({
    label: 'landscape atmosphere',
    code: /* wgsl */ `
@group(0) @binding(0) var<uniform> frame: array<vec4f,25>;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var depth: ${samples === 1 ? 'texture_depth_2d' : 'texture_depth_multisampled_2d'};

@vertex fn screen(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u),f32(i & 2u))*2.0-1.0,0,1);
}

@fragment fn air(@builtin(position) pos:vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy);
  let src = textureLoad(picture,p,0);
  let z = textureLoad(depth,p,0);
  if (z <= 0.0 || src.a < 1.0) { return src; }
  let near = frame[17].w;
  let far = frame[18].w;
  let size = textureDimensions(picture);
  let ndc = pos.xy / vec2f(size) * vec2f(2,-2) + vec2f(-1,1);
  let ray = frame[14].xyz + ndc.x*frame[12].xyz + ndc.y*frame[13].xyz;
  let distance = length(ray)*near*far/(near + z*(far-near));
  if (distance <= 150.0) { return src; }

  let sun = frame[15];
  let strength = frame[16].w;
  let level = (distance-150.0)/(distance+1650.0);
  let forward = saturate(dot(normalize(ray),sun.xyz));
  let phase = pow(forward,12.0);
  let mist = strength * level * sun.w * (0.12 + 0.23*phase);
  let light = mix(frame[17].xyz,frame[16].xyz,0.18*phase);
  // The viewer uses 42 degrees / vertical FOV. Fade out the 1-pixel
  // cross between 2x and 10x, preserving distant mullions at full zoom.
  let blend = smoothstep(0.03667,0.18534,length(frame[13].xyz));
  if (blend < 0.0001) { return vec4f(mix(src.rgb,light,mist),src.a); }
  let offset = array<vec2i,4>(vec2i(-1,0),vec2i(1,0),vec2i(0,1),vec2i(0,-1));
  var delta = vec3f(0);
  for (var i=0; i<4; i++) {
    let q = clamp(p+offset[i],vec2i(0),vec2i(size)-1);
    let d = textureLoad(depth,q,0);
    let c = textureLoad(picture,q,0);
    if (abs(d-z) < z*0.25 && c.a == 1.0) { delta += c.rgb-src.rgb; }
  }
  let soft = src.rgb + delta * (0.105*blend*strength*smoothstep(0.0,0.62,level));
  return vec4f(mix(soft,light,mist),src.a);
}`,
  })
  return device.createRenderPipelineAsync({
    label: 'landscape atmosphere',
    layout: 'auto',
    vertex: { module, entryPoint: 'screen' },
    fragment: { module, entryPoint: 'air', targets: [{ format }] },
  })
}
