import { AIR_LIGHT, AIR_TONE, airPicture } from './atmosphere.mjs'

// The demo viewer's pass over the sharp picture (atmosphere.mjs). The usage
// map is data, and is shown without air.
export function atmospherePipeline(device, format, samples) {
  const depth = samples === 1 ? 'texture_depth_2d' : 'texture_depth_multisampled_2d'
  const module = device.createShaderModule({
    label: 'landscape atmosphere',
    code: /* wgsl */ `
@group(0) @binding(0) var<uniform> frame: array<vec4f,25>;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var depth: ${depth};
${AIR_LIGHT}
${AIR_TONE}
${airPicture(depth)}

@vertex fn screen(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u),f32(i & 2u))*2.0-1.0,0,1);
}

@fragment fn air(@builtin(position) pos:vec4f) -> @location(0) vec4f {
  let share = select(frame[16].w, 0.0, frame[23].z > 0.0);
  return airPicture(picture, depth, vec2i(pos.xy), vec2i(textureDimensions(picture)),
    frame[12].xyz, frame[13].xyz, frame[14].xyz, vec2f(frame[17].w, frame[18].w),
    frame[15], frame[16].xyz, vec4f(frame[17].xyz, frame[19].y), 1.5-0.5*frame[15].w, share);
}`,
  })
  return device.createRenderPipelineAsync({
    label: 'landscape atmosphere',
    layout: 'auto',
    vertex: { module, entryPoint: 'screen' },
    fragment: { module, entryPoint: 'air', targets: [{ format }] },
  })
}
