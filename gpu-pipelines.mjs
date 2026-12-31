// All sites use a small fixed program set. No pack, camera or per-site data is
// needed to compile it. The embedding host can start this on its own device.
import { atmospherePipeline } from './gpu-atmosphere.mjs'
import { sky, noiseTile } from './gpu-sky.mjs'
import { windows } from './gpu-windows.mjs'
import { trees } from './gpu-trees.mjs'
import { treeAtlas } from './foliage-atlas.mjs'
import { botanyAtlas } from './garden.mjs'
import { deck } from './gpu-deck.mjs'
import { solids } from './gpu-solids.mjs'

const source = /* wgsl */ `
struct Globals {
  vp: mat4x4f, wide: mat4x4f, fine: mat4x4f,
  right: vec4f, up: vec4f, forward: vec4f,
  sun: vec4f, solar: vec4f, horizon: vec4f, zenith: vec4f,
  sky: vec4f, lamps: vec4f, usage: vec4f, civic: vec4f, extra: vec4f,
  region: vec4f,
}
struct Material {
  model: mat4x4f, base: vec4f, wall: vec4f, params: vec4f, suite: vec4f,
}
struct Vertex {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f, @location(1) normal: vec3f, @location(2) local: vec3f,
  @location(3) uv: vec2f, @location(4) info: vec4f,
  // Never interpolate the identifier used to seed each building's lights.
  @location(5) @interpolate(flat) building: vec4f,
}
@group(0) @binding(0) var<uniform> g: Globals;
@group(0) @binding(1) var noiseTileTex: texture_2d<f32>;
@group(0) @binding(2) var noiseTileSampler: sampler;
@group(0) @binding(3) var wideMap: texture_depth_2d;
@group(0) @binding(4) var fineMap: texture_depth_2d;
@group(0) @binding(5) var shadowSampler: sampler_comparison;
@group(0) @binding(6) var heights: texture_2d<f32>;
@group(1) @binding(0) var<uniform> m: Material;
@group(1) @binding(1) var leavesMap: texture_2d<f32>;
@group(1) @binding(2) var linearSampler: sampler;
${sky}
${windows}
${trees}
${deck}
${solids}

@vertex fn geometry(@location(0) p: vec3f, @location(1) n: vec3f,
    @location(2) uv: vec2f, @location(3) info: vec4f) -> Vertex {
  let w = m.model * vec4f(p, 1);
  return Vertex(g.vp * w, w.xyz, normalize((m.model * vec4f(n, 0)).xyz), p, uv, info, info);
}

fn shadeAt(v: Vertex) -> f32 {
  if (g.sun.y <= 0.015 || g.extra.x == 0.0) { return 1.0; }
  let dist = length(v.world);
  var light = 1.0;
  if (dist < g.region.z) {
    let q = g.wide * vec4f(v.world + v.normal * 0.26, 1);
    let uv = q.xy * vec2f(0.5,-0.5) + 0.5;
    light = textureSampleCompareLevel(wideMap,shadowSampler,uv,q.z+0.00022);
    light = mix(light,1.0,smoothstep(0.84,1.0,dist/g.region.z));
  }
  if (dist < g.region.w) {
    let q = g.fine * vec4f(v.world + v.normal * 0.09, 1);
    let uv = q.xy * vec2f(0.5,-0.5) + 0.5;
    let close = textureSampleCompareLevel(fineMap,shadowSampler,uv,q.z+0.00008);
    light = mix(close,light,smoothstep(0.84,1.0,dist/g.region.w));
  }
  return mix(1.0,light,smoothstep(0.015,0.12,g.sun.y)*g.extra.x);
}

// The far city casts shadows using the baked height field, independent of zoom.
fn cityShade(v: Vertex) -> f32 {
  if (g.sun.y < 0.025 || g.extra.x == 0.0) { return 1.0; }
  let p = v.world + 5.0*v.normal;
  let steps = array<f32,15>(6,13,22,34,48,66,88,114,146,184,230,288,356,440,540);
  var blocked = 0.0;
  for (var i=0; i<15; i++) {
    let d = steps[i];
    let q = p + g.sun.xyz*d;
    let top = textureSampleLevel(heights, linearSampler,(q.xz+g.region.xy)/8192.0+0.5,0).r*306.0;
    let edge = d*0.042+2.0;
    blocked = max(blocked,smoothstep(-edge,edge,top-54.7-g.forward.w-q.y));
  }
  return 1.0 - blocked*smoothstep(0.025,0.18,g.sun.y)*g.extra.x;
}

fn display(rgb: vec3f) -> vec4f {
  let c = pow(max(rgb,vec3f(0)),vec3f(2.2))*(1.5-0.5*g.sun.w);
  let peak = max(c.r,max(c.g,c.b));
  let rolled = 1.0-0.1156/(max(peak,0.66)-0.32);
  let k = select(1.0,rolled/max(peak,0.0001),peak>0.66);
  let white = 1.0-1.0/(1.0+max(peak-rolled,0.0)*0.05);
  return vec4f(pow(mix(c*k,vec3f(1),white),vec3f(1.0/2.2)),1);
}
fn haze(v: Vertex, rgb: vec3f, density:f32) -> vec4f {
  let air = skyAir(length(normalize(v.world)-g.sun.xyz));
  return display(mix(rgb,air,(1.0-exp(-density*length(v.world)))*0.9));
}
@fragment fn finishFS(v: Vertex) -> @location(0) vec4f {
  return haze(v,finishColor(v,shadeAt(v)),select(0.00022,0.000105,m.params.x==15.0));
}
@fragment fn solidFS(v: Vertex) -> @location(0) vec4f { return haze(v,solidColor(v,shadeAt(v)),select(0.00022,0.000045,m.params.x==9.0)); }
@fragment fn foliageFS(v: Vertex) -> @location(0) vec4f { return haze(v,foliageColor(v,shadeAt(v)),0.00022); }
@fragment fn glassFS(v: Vertex) -> @location(0) vec4f { return haze(v,glassColor(v,shadeAt(v)),0.00022); }
fn usageTint(v: Vertex) -> vec4f {
  let colours = array<vec3f,9>(vec3f(0),vec3f(0.25,0.68,0.99),vec3f(1,0.68,0.28),
    vec3f(0.81,0.52,1),vec3f(1,0.37,0.43),vec3f(0.25,0.83,0.72),vec3f(0.96),
    vec3f(0.8,0.88,0.33),vec3f(0.56,0.62,0.69));
  return vec4f(colours[u32(v.building.w+0.5)]*0.77+0.24*winAmbient(v.normal),1);
}
@fragment fn cityFS(v: Vertex) -> @location(0) vec4f {
  if (g.extra.z>0.0) { return usageTint(v); }
  return haze(v,cityColor(v,cityShade(v)),0.000205);
}
@fragment fn deckFS(v: Vertex) -> @location(0) vec4f { return display(roofDeck(v,shadeAt(v))); }
@fragment fn farFS(v: Vertex) -> @location(0) vec4f { return display(ridgeColor(v)); }

struct SkyVertex { @builtin(position) pos:vec4f, @location(0) dir:vec3f }
@vertex fn skyVS(@builtin(vertex_index) i:u32) -> SkyVertex {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u))*2.0-1.0;
  return SkyVertex(vec4f(p,0,1),g.forward.xyz+g.right.xyz*p.x+g.up.xyz*p.y);
}
@fragment fn skyFS(v:SkyVertex) -> @location(0) vec4f { return display(skyColor(normalize(v.dir))); }
`
const layouts = [
  {
    arrayStride: 48,
    attributes: ['float32x3', 'float32x3', 'float32x2', 'float32x4'].map((format, shaderLocation) => ({
      format,
      shaderLocation,
      offset: [0, 12, 24, 32][shaderLocation],
    })),
  },
]

function uploadAtlas(device, canvas) {
  const { width, height } = canvas
  const texture = device.createTexture({
    size: [width, height], format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height)
  device.queue.writeTexture({ texture }, pixels.data, { bytesPerRow: width * 4 }, [width, height])
  return texture.createView()
}

const cache = new WeakMap()
export function landscapeProgram(device) {
  if (!cache.has(device)) cache.set(device, compile(device))
  return cache.get(device)
}
async function compile(device) {
  const format = navigator.gpu.getPreferredCanvasFormat()
  const module = device.createShaderModule({ code: source, label: 'landscape' })
  const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT
  const uniform = { visibility: both, buffer: {} }
  const texture = { visibility: GPUShaderStage.FRAGMENT, texture: {} }
  const sampler = { visibility: GPUShaderStage.FRAGMENT, sampler: {} }
  const depth = { ...texture, texture: { sampleType: 'depth' } }
  const group = (...items) =>
    device.createBindGroupLayout({ entries: items.map((item, binding) => ({ binding, ...item })) })
  const frame = group(uniform, texture, sampler, depth, depth, { ...sampler, sampler: { type: 'comparison' } }, texture)
  const object = group(uniform, texture, sampler)
  const light = group(uniform)
  const layout = device.createPipelineLayout({ bindGroupLayouts: [frame, object] })
  const depthStencil = { format: 'depth32float', depthCompare: 'greater-equal', depthWriteEnabled: true }
  const programs = {}
  const samples = 4
  const atmosphere = atmospherePipeline(device, format, samples)
  const builds = ['solid', 'finish', 'city', 'glass', 'foliage', 'deck', 'far', 'sky'].map(
    async (name) => {
      const isSky = name === 'sky'
      programs[name] = await device.createRenderPipelineAsync({
        layout,
        label: 'landscape ' + name,
        depthStencil,
        multisample: { count: samples },
        vertex: { module, entryPoint: isSky ? 'skyVS' : 'geometry', buffers: isSky ? [] : layouts },
        fragment: { module, entryPoint: name + 'FS', targets: [{ format }] },
      })
    },
  )
  const shadow = device.createShaderModule({
    code: `
    @group(0) @binding(0) var<uniform> light: mat4x4f;
    @group(1) @binding(0) var<uniform> model: mat4x4f;
    @vertex fn shadowVS(@location(0) p:vec3f) -> @builtin(position) vec4f {
      return light * (model*vec4f(p,1));
    }`,
  })
  builds.push(
    device
      .createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts: [light, object] }),
        depthStencil,
        vertex: { module: shadow, entryPoint: 'shadowVS', buffers: layouts },
      })
      .then((p) => (programs.shadow = p)),
  )
  const noise = device.createTexture({
    format: 'r8unorm',
    size: [256, 256],
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  device.queue.writeTexture({ texture: noise }, noiseTile(), { bytesPerRow: 256 }, [256, 256])
  const filter = { minFilter: 'linear', magFilter: 'linear' }
  const linear = device.createSampler(filter)
  const repeat = device.createSampler({ ...filter, addressModeU: 'repeat', addressModeV: 'repeat' })
  const comparison = device.createSampler({ ...filter, compare: 'greater-equal' })
  // Per device, not per iframe. The desktop host primes both atlases up front.
  let botany
  const atlas = uploadAtlas(device, treeAtlas(0.65))
  await Promise.all([...builds, atmosphere])
  return {
    atmosphere: await atmosphere,
    programs,
    samples,
    format,
    frame,
    object,
    light,
    linear,
    repeat,
    comparison,
    noise: noise.createView(),
    atlas,
    botany: () => (botany ??= uploadAtlas(device, botanyAtlas())),
  }
}

// Lets an embedding host compile before it chooses a viewpoint. No landscape
// is fetched or retained.
const prepared = new WeakMap()
export function prepareLandscape(device) {
  if (!prepared.has(device))
    prepared.set(
      device,
      landscapeProgram(device).then((program) => {
        program.botany()
        return program
      }),
    )
  return prepared.get(device)
}
