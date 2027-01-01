import { palette } from './surface-palette.mjs'
import { fieldstoneHash, fieldstoneColour } from './fieldstone.mjs'

// Keep the packed colours in authored (display) space.
// params.x selects a branch shared by all batches of that material.
export function solidParameters(mesh, landmarkPaint) {
  const [category, key, home, part] = mesh.material.userData.recipe
  const data = (kind, base = [0, 0, 0], y = 0, z = 0, w = 0) => ({ base, params: [kind, y, z, w] })
  if (category === 'landmark') {
    const paint = mesh.userData.ink || landmarkPaint[mesh.name]
    if (key === 1 || key === 2) {
      const strength = { black: 0.07, slate: 0.16, steel: 0.36, glass: 0.26, warm: 1 }[mesh.name] ?? 0.89
      return data(9, paint, key, home[1], strength)
    }
    return data(part === 'pane' ? 10 : 13, paint)
  }
  if (category === 'budokan') {
    if (key === 'gleam') return data(6, [0.93, 0.693, 0.269])
    if (key === 'verdigris') return data(5, [0.455, 0.62, 0.55])
    return data(11, mesh.userData.ink)
  }
  if (category === 'roof') {
    if (key === 'towers') return data(4, [0.37, 0.43, 0.48])
    return data(13, key === 'steel' ? [0.19, 0.23, 0.27] : [0.61, 0.62, 0.63])
  }
  if (category === 'ground') {
    if (key === 'water') return data(8, [0.4, 0.62, 0.8])
    if (key === 'turf') return data(7, [0.16, 0.255, 0.105])
    return data(12, [0.67, 0.64, 0.55])
  }
  if (key === 'plain') return data(1)
  if (key === 'lamp') return data(2, [1, 1, 233 / 255])
  if (key === 'glass') return data(3, [53 / 255, 68 / 255, 90 / 255])
  if (category === 'garden') return key === 'path' ? data(12, [0.775,0.715,0.64]) : data(18, [0.36,0.45,0.16])
  if (key.startsWith('traffic')) return data(13, [0.055,0.075,0.08])
  if (key === 'cloudGate') return data(14)
  if (key === 'water' || key === 'thames') return data(15, undefined, Number(key === 'thames'))
  if (key === 'flag') return data(16)
  if (key === 'hills') return data(17)
  if (key === 'rampart') return data(20, [0.41,0.42,0.37],0.62,1.18,-0.135)
  if (key === 'fieldstone') return data(25)
  const rgb = parseInt(palette[key] ?? key, 16)
  const color = [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255]
  if (key === 'grass') return data(18, color)
  if (key === 'paving') return data(19, color, 0.95, 0.64)
  if (['c69f87','caa48c','c6a189','c39c84'].includes(key)) return data(19, color, 0.67, 0.67)
  if (['brick','914f43','buff'].includes(key)) return data(20,color,4.4,12.5,0.14)
  if (key === '374053') return data(20,color,3.8,8.4,-0.065)
  if (key === 'limestone') return data(20,color,2.2,4.4,-0.14)
  if (key === 'shingle') return data(21,color)
  if (['clay','dryGrass'].includes(key)) return data(22,color)
  if (['sarsen','bluestone','patina'].includes(key)) return data(23,color)
  if (['silver','brushedAluminium','pearl'].includes(key)) return data(24,color)
  return data(0, color)
}

export const solids = /* wgsl */ `${fieldstoneHash}${fieldstoneColour}fn solidColor(v: Vertex, shade: f32) -> vec3f {
  let kind = m.params.x;
  let day = g.sun.w;
  let night = 1.0 - day;
  let n = v.normal;
  let p = v.world;
  let base = m.base.xyz;
  let light = winAmbient(n);
  if (kind == 13.0) { return base * light; }
  if (kind == 4.0) { return (base + sin(p.y * 14.0) * 0.045) * light; }
  if (kind == 7.0) {
    let grass = skyFbm(p.xz * 0.18) + skyNoise(p.xz * 2.0) * 0.21;
    return mix(base, vec3f(0.39, 0.46, 0.24), grass) * light * (0.52 + 0.48 * shade);
  }
  if (kind == 8.0) { return base * skyAir(length(normalize(p) - g.sun.xyz)); }
  if (kind == 12.0) { return base * light * (0.52 + 0.48 * shade); }

  // Tokyo Tower and Skytree. Heights in the light gradients are relative
  // to the tower's own base, not the observer's eye.
  if (kind == 9.0) {
    let y = p.y - m.params.z;
    var lamp = mix(vec3f(1.0, 0.23, 0.04), vec3f(1.0, 0.68, 0.21), smoothstep(145.0, 330.0, y));
    if (m.params.y == 2.0) {
      lamp = mix(vec3f(0.015, 0.43, 1.0), vec3f(0.72, 0.94, 1.0), smoothstep(377.0, 603.0, y));
    }
    if (m.params.w == 1.0) { lamp = vec3f(1.0, 0.91, 0.64); }
    return base * light + lamp * g.civic.w * g.extra.y * night * (sin(y * 0.108) * 0.19 + 0.87) * m.params.w;
  }
  if (kind == 10.0) {
    let uv = vec2f(dot(p.xz, vec2f(0.84, 0.49)) / 3.2, (p.y + 38.0) / 4.35);
    let seed = fract(sin(dot(floor(uv), vec2f(63.72, 11.87))) * 4318.827);
    let level = mix(0.6, g.usage.x, g.lamps.z) * g.lamps.y * 1.38;
    let on = smoothstep(0.94, 1.0, seed + level) * g.lamps.x * (1.0 - day * 0.94);
    let air = skyAir(length(normalize(p) - g.sun.xyz));
    let glow = mix(vec3f(1.0, 0.64, 0.24), vec3f(0.96, 0.97, 1.0), seed);
    return mix(base * light + (air * 0.19 + seed * 0.08) * day, glow * g.civic.w, on);
  }

  // The Budokan roof's panel seams follow the axis of each of its eight faces.
  let dapple = 0.64 + shade * 0.36;
  if (kind == 11.0) { return base * light * dapple; }
  if (kind == 5.0) {
    let loc = p.xz + vec2f(290.4, 200.2);
    let u = dot(loc, vec2f(v.info.y, -v.info.x));
    let seam = abs(fract(u * 1.42) - 0.5);
    let w = clamp(fwidth(u) * 0.8, 0.002, 0.42);
    let lines = (1.0 - smoothstep(0.028 - w, 0.028 + w, seam)) * (1.0 - smoothstep(0.15, 0.4, w));
    let patina = skyNoise(loc * 0.43) * 0.047 + skyNoise(loc * 3.3) * 0.032;
    let runoff = (skyNoise(vec2f(u * 4.0, length(loc) * 0.18)) - 0.5) * 0.074;
    let roofLight = (day * 0.79 + 0.18) * clamp(dot(n, g.sun.xyz) * 0.32 + 0.78, 0.5, 1.15);
    return (base + patina + runoff - lines * 0.12) * roofLight * dapple;
  }
  let ray = reflect(normalize(p), n);
  if (kind == 6.0) {
    let shine = pow(max(dot(ray, g.sun.xyz), 0.0), 32.0);
    let gold = base * (abs(n.y) * 0.55 + 0.41) + vec3f(1.0, 0.98, 0.74) * shine;
    return gold * (day * 0.79 + 0.33);
  }

  let paint = select(base, v.info.xyz, kind == 1.0);
  let grain = skyNoise((p.xz + p.y) * 13.0) - 0.5;
  var rgb = light * (paint + grain * 0.035);
  let sky = mix(g.horizon.xyz, g.zenith.xyz, saturate(ray.y));
  if (kind == 1.0 && v.info.w > 0.0) {
    let sheen = pow(max(dot(ray, g.sun.xyz), 0.0), 18.0) * day;
    rgb = mix(rgb, rgb * 0.83 + sky * 0.18 + sheen * 0.26, v.info.w);
  }
  if (kind == 3.0) {
    let crest = skyFbm(ray.xz * 41.0) * 0.28;
    let weather = skyFbm(v.local.xz * 2.7 + v.local.y * 0.21);
    rgb = mix(vec3f(0.08, 0.119, 0.113) * day, sky * 0.59, smoothstep(crest - 0.025, crest, ray.y)) + weather * 0.049;
  }
  let occlusion = smoothstep(0.05, 1.7, v.local.y) * 0.29 + 0.71;
  let loss = (1.0 - shade) * (smoothstep(0.0, 0.38, dot(n, g.sun.xyz)) * 0.35 + 0.12);
  rgb = rgb * occlusion * (1.0 - loss) + paint * vec3f(0.05, 0.05, 0.062) * night;
  if (kind == 2.0) { rgb += vec3f(1.0, 0.85, 0.58) * night * 0.92 * g.civic.w; }
  if (kind == 3.0) {
    if (m.suite.x > 0.0) {
      rgb += suiteLight(v);
    } else if (m.wall.w > 0.0) {
      let pane = v.info.x;
      let room = mix(vec3f(1,0.615,0.29),vec3f(0.86,0.888,0.93),pane);
      let strength = (pane*0.55+0.26)*(smoothstep(0.04,0.27,pane)*0.87+0.13);
      rgb += room*strength*g.lamps.x*g.lamps.y*(1.0-day*g.lamps.z)*g.civic.w;
    } else {
      rgb += vec3f(1.0, 0.73, 0.39) * g.lamps.x * g.lamps.y * (1.0 - day * g.lamps.z) * g.civic.w;
    }
  }
  return rgb;
}
// The two halves of a reflection map use the same UVs at night and by day.
fn mirrorColor(v: Vertex, ray: vec3f) -> vec3f {
  let h = 0.5*clamp(0.83333-asin(clamp(ray.y,-1.0,1.0))*0.63662,0.001,0.999);
  let st = vec2f(fract(0.5+atan2(ray.z,ray.x)*0.159155),h);
  let city = mix(textureSampleLevel(leavesMap,linearSampler,st+vec2f(0,0.5),0),
                 textureSampleLevel(leavesMap,linearSampler,st,0),g.sun.w);
  let p = v.local;
  let ground = p.xz + ray.xz*p.y/max(0.013,-ray.y);
  let tile = ground*vec2f(0.95,0.64);
  let joint = abs(fract(tile)-0.5);
  let blur = clamp(fwidth(tile),vec2f(0.008),vec2f(0.48));
  let groove = smoothstep(vec2f(0.485)-blur,vec2f(0.485)+blur,joint)*min(vec2f(1),0.069/blur);
  let local = ground-g.sun.xz*(4.0/max(0.4,g.sun.y));
  let shadow = smoothstep(0.57,0.9,length(local/vec2f(6,9)));
  let stone = mix(vec3f(0.235,0.163,0.135),vec3f(0.83,0.755,0.66),g.sun.w)
    *(shadow*0.51+0.49)-max(groove.x,groove.y)*0.16;
  let sky = skyColor(ray)+1.6*pow(saturate(dot(ray,g.sun.xyz)),1300.0)*g.sun.w;
  let power = mix(1.0,max(g.lamps.x,g.sun.w),smoothstep(0.19,0.26,ray.y));
  let env = mix(mix(stone,sky,smoothstep(-0.01,0.01,ray.y)),city.rgb*(0.24+0.76*power),city.a);
  let radius = length(ground/vec2f(7.2,9.7));
  let interior = max((1.0-smoothstep(0.95,1.05,radius))*(1.0-smoothstep(-0.12,0.0,ray.y)),
    (1.0-smoothstep(4.1,4.94,abs(p.x)))*(1.0-smoothstep(3.5,4.5,p.y))*0.87);
  let under = vec3f(0.072,0.067,0.087)+env*(smoothstep(-0.7,-0.12,ray.x)*0.19+0.021)
    +vec3f(0.87,0.8,0.69)*exp(-21.0*abs(ray.x+0.51))*0.33;
  return mix(env,under,interior)*(0.13+0.87*smoothstep(0.01,0.86,p.y));
}

fn finishColor(v: Vertex, shade: f32) -> vec3f {
  let kind = m.params.x;
  let p = v.local;
  let day = g.sun.w;
  let dir = normalize(v.world);
  let ray = reflect(dir,v.normal);
  if (kind == 14.0) { return mirrorColor(v,ray); }
  if (kind == 15.0) {
    let river = m.params.y > 0.0;
    let deep = select(vec3f(0.035,0.18,0.245),vec3f(0.25,0.214,0.159),river);
    let shallow = select(vec3f(0.32,0.54,0.64),vec3f(0.43,0.48,0.50),river);
    let q = v.world.xz*vec2f(0.48,2.8);
    let ripple = (skyFbm(q)-0.48)*0.21+smoothstep(0.68,0.94,skyNoise(q*0.6))*day*0.21;
    let glint = pow(saturate(dot(reflect(dir,vec3f(0,1,0)),g.sun.xyz)),70.0)*day;
    return (mix(deep,shallow,pow(saturate(dir.y+1.0),6.0))+ripple*(1.0-smoothstep(1.0,10.0,fwidth(q.y))))*(day*0.91+0.09)+glint*0.46;
  }
  var base = m.base.xyz;
  let q = p.xz+p.y;
  let grain = skyNoise(q*13.0)-0.5;
  if (kind == 16.0) {
    base = mix(vec3f(0.77,0.033,0.156),vec3f(0.98,0.976,0.954),smoothstep(0.29,0.31,length((v.uv-0.5)*vec2f(1.5,1))));
  } else if (kind == 17.0) {
    base = mix(vec3f(0.075,0.165,0.13),vec3f(0.39,0.5,0.3),skyFbm(q*0.04)*0.68+skyNoise(q)*0.31);
  } else if (kind == 18.0) {
    base = base*(0.57+skyFbm(q*0.29)*0.55+skyFbm(q*9.0)*0.26)+0.026*sin(p.x+0.39*p.z)+grain*0.18;
  } else if (kind == 19.0) {
    let tile = p.xz*m.params.yz;
    let aa = max(fwidth(tile),vec2f(0.001));
    let mortar = smoothstep(vec2f(0.494)-aa,vec2f(0.494)+aa,abs(fract(tile)-0.5))*saturate(0.012/aa);
    base += (skyFbm(q*6.0)-0.5)*0.11+(skyNoise(floor(tile))-0.5)*0.072-max(mortar.x,mortar.y)*0.24;
  } else if (kind == 20.0) {
    let row = p.y*m.params.z;
    let tile = vec2f((p.x+p.z)*m.params.y+0.5*floor(row),row);
    let aa = clamp(fwidth(tile),vec2f(0.001),vec2f(1));
    let edge = smoothstep(vec2f(0.46,0.44)-aa,vec2f(0.46,0.44)+aa,abs(fract(tile)-0.5));
    base += ((skyNoise(floor(tile))-0.5)*0.122+max(edge.x,edge.y)*m.params.w)
      *(1.0-smoothstep(0.22,0.82,max(aa.x,aa.y)))+g.lamps.w*0.24;
  } else if (kind == 25.0) {
    base = fieldstoneColour(p, length(fwidth(p)));
  } else if (kind == 21.0) {
    let scale = length(fwidth(p.xz));
    let drift = skyNoise(q*0.54)-0.5;
    let gravel = (skyNoise(q*vec2f(16,23))-0.5)*0.68*(1.0-smoothstep(0.06,0.38,scale));
    base = (base+drift*0.072+(skyNoise(q*3.1)-0.5)*0.145+gravel+grain*0.16)*(0.566-smoothstep(6.45,7.78,-p.y+drift*0.35)*0.205);
  } else if (kind == 22.0) {
    base = mix(base,vec3f(0.45,0.47,0.26),smoothstep(0.66,0.96,skyFbm(q*0.095)+skyFbm(q*1.6)*0.31)*0.63)+grain*0.2;
  } else if (kind == 23.0) {
    base += (skyFbm(q*1.2)-0.5)*0.26+grain*0.19;
    base = mix(base,vec3f(0.28,0.32,0.165),smoothstep(0.68,0.9,skyFbm(q*2.1))*0.52);
  } else if (kind == 24.0) {
    let sky = mix(g.horizon.xyz,g.zenith.xyz,saturate(ray.y));
    base = base*0.68+sky*0.32+pow(saturate(dot(ray,g.sun.xyz)),48.0)*0.58;
  }
  return (base+grain*0.04)*winAmbient(v.normal)*(0.48+0.52*shade);
}
`
