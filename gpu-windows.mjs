// Window coordinates are attached to the mesh, not the screen.
// Keep hashes constant within a room so moving the eye cannot change its lights.
export const windows = /* wgsl */ `
fn winLine(d: f32, radius: f32, aa: f32) -> f32 {
  return 1.0 - smoothstep(radius - aa, radius + aa, d);
}

fn winAmbient(n: vec3f) -> vec3f {
  let day = g.sun.w;
  let direct = day * max(dot(n, g.sun.xyz), 0.0);
  return (0.2 + 0.72 * day) * sqrt(vec3f(0.462, 0.548, 0.722) + direct * vec3f(0.98, 0.83, 0.62));
}

fn winHash(cell: vec2f) -> f32 {
  return fract(sin(dot(cell, vec2f(12.9898, 78.233))) * 4375.52);
}

// Office suites, pairs of residential bays and individual hotel windows have
// different occupancy curves. The seed and use code arrive flat per triangle.
fn cityColor(v: Vertex, shade: f32) -> vec3f {
  let grid = v.uv;
  let uv = fract(grid);
  let cell = abs(uv - 0.5);
  let width = fwidth(grid) * 0.52;
  let footprint = max(width.x, width.y);
  let aa = clamp(width, vec2f(0.0004), vec2f(0.32));
  let plane = dot(v.world.xz, vec2f(v.normal.z, -v.normal.x));
  let seamAA = clamp(fwidth(plane)*0.28, 0.001, 0.5);
  let storeyAA = fwidth(v.world.y);
  let id = floor(grid);
  let rel = v.world.y - v.building.x;
  let seed = v.building.z;
  let code = i32(v.building.w + 0.5);
  let day = g.sun.w;
  let office = f32(code == 1);
  let hotel = f32(code == 3);
  let civic = f32(code == 5);
  let hospital = f32(code == 6);
  let industrial = f32(code == 8);
  let shop = f32(code == 4);
  let commercial = f32(code == 7) * (1.0 - smoothstep(3.8, 4.1, rel));
  let store = shop + commercial;
  let home = f32(code == 2 || code == 7) - commercial;
  let work = office + civic + hospital;
  let displayBay = store * (1.0 - smoothstep(5.0, 8.0, rel));
  let glazed = office * (0.55 + 0.45 * fract(seed * 7.23)) + 0.24 * shop;
  let ribbon = 0.86 * (civic + hospital) + industrial * 0.5;

  let surface = saturate(seed * 0.93 + g.lamps.w);
  let wall = mix(mix(vec3f(0.29, 0.32, 0.375), vec3f(0.94, 0.9, 0.82), surface),
                 mix(vec3f(0.22, 0.29, 0.36), vec3f(0.52, 0.62, 0.71), surface), glazed);
  let cladding = mix(wall, vec3f(0.8, 0.745, 0.665) * (seed*0.43 + 0.57), home + hotel*0.68);
  let joints = winLine(abs(uv.y - 0.04), 0.014, aa.y) * 0.23
             + winLine(abs(uv.x - 0.02), 0.013, aa.x) * 0.14
             + winLine(abs(uv.y - 0.93), 0.049, aa.y) * 0.28 * ribbon;
  let shadow = (1.0 - shade) * (0.09 + smoothstep(0.035, 0.45, dot(v.normal, g.sun.xyz)) * 0.37);
  let sunlit = winAmbient(v.normal) * (1.0 - shadow);
  let tile = sunlit * cladding * (1.0 - joints);
  let vertical = 1.0 - smoothstep(0.08, 0.25, abs(v.normal.y));
  let lower = 0.65 + 0.35 * smoothstep(-18.0, 55.0, v.world.y);
  if (vertical == 0.0) { return tile * lower; }
  // info.y carries facade.z, the last complete storey before the parapet.
  if (grid.y <= 0.0 || grid.y >= v.building.y) {
    let seams = winLine(abs(fract(plane*0.54) - 0.5), 0.018, seamAA);
    let slat = sin(rel*12.0)*0.033*(1.0 - smoothstep(0.06, 0.25, storeyAA));
    return sunlit * (cladding*(0.79 - seams*0.18) + slat) * lower;
  }

  let w = 0.31 + 0.162*glazed + 0.14*ribbon - 0.048*hotel - 0.12*store + 0.29*displayBay + 0.061*home;
  let h = 0.35 + 0.083*glazed - 0.095*ribbon - 0.107*industrial - 0.15*store + 0.245*displayBay;
  let pane = winLine(cell.x, w - 0.017, aa.x) * winLine(cell.y, h - 0.017, aa.y);
  let frame = winLine(cell.x, w + 0.017, aa.x) * winLine(cell.y, h + 0.017, aa.y) - pane;
  let casing = tile * (1.0 - 0.66 * frame);
  let bar = max(winLine(cell.x, 0.012, aa.x) * smoothstep(0.44, 0.46, seed),
                winLine(abs(uv.y - 0.72), 0.013, aa.y));

  let rnd = winHash(id + seed);
  let byFloor = winHash(vec2f(id.y, seed * 9.0));
  let room = winHash(vec2f(floor(id.x * 0.25), id.y) + seed);
  let pair = winHash(vec2f(floor(id.x * 0.5), id.y) + seed);
  let occupancy = dot(g.usage, vec4f(office, home, hotel, store))
                + dot(g.civic.xyz, vec3f(civic, hospital, industrial));
  let level = mix(g.lamps.y, saturate(occupancy * (g.lamps.y / 0.66)), g.lamps.z);
  let key = mix(mix(mix(room*0.53 + byFloor*0.41 + rnd*0.06, pair, home), rnd, hotel),
                byFloor*0.32 + room*0.68, store);
  let service = smoothstep(0.82, 0.93, winHash(vec2f(floor(id.x/3.0), seed))) * work * 0.39;
  let afterHours = (service + work*0.055 + hospital*0.11 + displayBay*0.08)
                 * g.lamps.z * (1.0-day) * saturate(g.lamps.y/0.66);
  let light = max(smoothstep(0.98, 1.02, key + level*0.97), afterHours) * g.lamps.x;
  let bulb = mix(vec3f(1.0, 0.62, 0.32), vec3f(0.82, 0.93, 1.0),
                 saturate(work*0.65 + rnd*0.32 + store*0.3 + hospital*0.11));
  let power = light * (1.0 - day * 0.92) * (rnd * 0.35 + 0.65);

  // There is no need to evaluate reflected clouds at night.
  var glass = vec3f(0.014, 0.03, 0.068);
  if (day > 0.0 || g.sun.y > -0.1565) {
    let ray = reflect(normalize(v.world), v.normal);
    let reflected = winNoise(ray.xz*12.0 + ray.y*37.0);
    let scatter = saturate(reflected*0.65 + rnd*0.16 + ray.y*1.9 + seed*0.22);
    let roofLine = winNoise(vec2f((ray.x + ray.z*0.81)*85.0, seed*8.0))*0.19 - 0.143;
    let sky = smoothstep(roofLine - 0.003, roofLine + 0.002, ray.y);
    let mirror = mix(vec3f(0.055,0.132,0.206), vec3f(0.57,0.77,0.93), scatter) * 0.65 + g.horizon.xyz * 0.22;
    let twilight = smoothstep(-0.1565, 0.0, g.sun.y) * (1.0 - smoothstep(0.0, 0.225, g.sun.y));
    let spec = pow(saturate(dot(ray, g.sun.xyz)), 250.0) * day * shade * (glazed*0.42 + 0.22);
    glass = mix(glass, mirror * (sky*0.45 + 0.55) * mix(0.53, 1.18, glazed), day)
          + vec3f(0.67,0.36,0.14) * twilight * scatter + g.solar.xyz * spec;
  }
  glass *= 1.0 - shadow * 0.58;
  let detail = 1.0 - smoothstep(0.04, 0.17, footprint);
  let strip = winLine(abs(uv.y - 0.7), 0.018, aa.y) * winLine(cell.x, 0.205, aa.x);
  let desk = winLine(abs(uv.y - 0.25), 0.06, aa.y) * winLine(abs(uv.x - rnd), 0.21, aa.x);
  let interior = bulb * (uv.y*0.44 + 0.63 + detail*(strip*0.57 - desk*0.47));
  let inside = mix(glass, interior * g.civic.w, power);
  let blind = smoothstep(0.54, 0.6, room) * smoothstep(0.36, 0.4, uv.y + rnd*0.43 - 0.36);
  let slats = sin(uv.y*115.0) * 0.055 * (1.0 - smoothstep(0.014, 0.04, aa.y));
  let windows = mix(inside, inside*0.57 + day*0.24 + slats, blind) * (1.0 - bar*0.62);
  let curtain = hotel * smoothstep(0.13, 0.23, cell.x) * detail * 0.6;
  let roomGlass = mix(windows, sunlit * vec3f(0.75, 0.689, 0.6) + bulb * power * 0.35, curtain);
  // The AA width used to size a frame is bounded, but averaging light over
  // multiple bays needs the actual pixel footprint, even at wide angles.
  let litFraction = saturate((level-0.16)*1.38 + afterHours + (byFloor-0.5)*0.27);
  let averaged = mix(light, litFraction*g.lamps.x, smoothstep(0.34, 1.15, footprint));
  let coarse = mix(casing, mix(glass, bulb * g.civic.w, averaged*0.85), w*h*3.24);
  let front = mix(mix(casing, roomGlass, pane), coarse, smoothstep(0.17, 0.72, footprint) * (1.0 - day));
  let rail = home * detail * max(winLine(abs(uv.y - 0.12), 0.042, aa.y), winLine(abs(uv.y - 0.37), 0.018, aa.y));
  return mix(tile, mix(front, casing*0.88, rail), vertical) * lower;
}

fn winScheduled(room: vec2f) -> f32 {
  let threshold = fract(sin(dot(room + 0.5, vec2f(66.37, 31.72))) * 12871.233);
  let occupancy = select(select(g.civic.x, g.civic.y, m.base.w == 2.0), g.usage.x, m.base.w == 3.0);
  return mix(1.0, smoothstep(threshold - 0.025, threshold + 0.025, occupancy), g.lamps.z);
}

fn suiteLight(v: Vertex) -> vec3f {
  let room = floor(vec2f((v.local.x + m.suite.x*0.5)*(m.suite.y/m.suite.x), (v.local.y - m.suite.z)/m.suite.w));
  let tint = mix(vec3f(0.68,0.8,1.0), vec3f(1.0,0.76,0.49), winNoise(room + 17.5));
  let glow = g.lamps.x * g.lamps.y * (1.0 - g.sun.w * g.lamps.z) * g.civic.w;
  return tint * glow * winScheduled(room) * 0.82;
}

fn winNoise(p: vec2f) -> f32 {
  return textureSampleLevel(noiseTileTex, noiseTileSampler, p / 256.0, 0.0).r;
}

// Per-parcel pattern for packed sites with room IDs, stable at any zoom.
fn parcelLight(v: Vertex, cell: vec2f, seed: f32) -> f32 {
  let room = vec2f(floor(cell.x*0.5),cell.y);
  let r = fract(sin(dot(room,vec2f(66.37,31.72))+v.info.x*253.0)*12871.233);
  let occupancy = mix(1.0,g.usage[u32(m.wall.w)-1u],g.lamps.z);
  return smoothstep(r-0.065,r+0.065,occupancy)*(seed*0.41+0.59);
}

// Named facades retain their own bay dimensions, trim, glass and wall colours.
fn glassColor(v: Vertex, shade: f32) -> vec3f {
  let grid = v.uv;
  let uv = fract(grid);
  let p = abs(uv - 0.5);
  let aa = clamp(fwidth(grid), vec2f(0.003), vec2f(0.12));
  let radius = m.params.xy * 0.5;
  let pane = winLine(p.x, radius.x, aa.x) * winLine(p.y, radius.y, aa.y) * (1.0 - abs(v.normal.y));
  let cell = floor(grid);
  let day = g.sun.w;
  let attenuation = 0.61 + 0.39 * shade;
  let tile = m.wall.xyz + (winNoise(cell) - 0.5) * 0.046 + g.lamps.w*0.28;
  let wall = tile * winAmbient(v.normal) * attenuation;
  if (pane <= 0.0) { return wall; }

  let curtain = m.params.z;
  let shop = m.params.w;
  let bar = winLine(p.x, mix(0.014, 0.006, curtain), aa.x) + winLine(p.y, 0.009, aa.y);
  let trim = saturate(bar) * (1.0 - smoothstep(0.038, 0.12, max(aa.x, aa.y)));
  let seed = winNoise((cell + 0.5) + floor(v.local.y*0.2)*0.17);
  let byFloor = winNoise(vec2f(cell.y, floor(cell.x/5.0)));
  let eye = normalize(v.world);
  let ray = reflect(eye, v.normal);
  let y = ray.y + (seed - 0.5)*0.025 + sin(grid.x*6.28)*0.004;
  let building = floor(ray.xz * 11.0);
  let roof = winNoise(building)*0.49 + 0.058;
  let sky = smoothstep(roof - 0.06, roof + 0.045, y);
  let reflected = mix(g.horizon.xyz, g.zenith.xyz, saturate(y * 1.12));
  let floors = smoothstep(0.76, 0.93, fract(y*67.0))*0.062;
  let cityTone = vec3f(0.14, 0.185, 0.22) + winNoise(building + 4.0)*0.19 - floors;
  let mirror = mix(cityTone, reflected, sky);
  let glint = pow(saturate(dot(ray, g.sun.xyz)), 170.0) * 0.61;
  let edge = saturate(1.0 - abs(dot(eye, v.normal)));
  let glass = mix(m.base.xyz, mirror, edge*edge*edge*0.27 + mix(0.35, 0.55, curtain));
  let blindHeight = smoothstep(0.58, 0.84, seed) * (byFloor*0.55 + 0.38);
  let slats = sin(grid.y*131.0)*0.039*(1.0 - smoothstep(0.01, 0.06, aa.y));
  let blinds = smoothstep(1.0 - blindHeight, 1.025 - blindHeight, uv.y);
  let cloth = vec3f(0.72,0.695,0.64) + slats;
  let daylight = mix(glass + glint + (seed-0.5)*0.106, cloth,
                     blinds * mix(mix(0.39,0.18,curtain),0.16,shop)) * (day * 0.93 + 0.109) * attenuation;

  var occupancy = smoothstep(0.37 - shop*0.25, 0.48 - shop*0.25, seed*0.54 + byFloor*0.46);
  if (m.base.w > 0.0) {
    occupancy = winScheduled(vec2f(floor(cell.x*0.5), cell.y)) * (seed*0.35 + 0.65);
  } else if (m.wall.w > 0.0) {
    occupancy = parcelLight(v,cell,seed);
  }
  let glow = g.lamps.x * g.lamps.y * (1.0 - day * g.lamps.z) * g.civic.w * occupancy;
  let strip = winLine(abs(uv.y - 0.73), 0.026, aa.y);
  let bulbs = mix(vec3f(0.68,0.82,1.0), vec3f(1.0,0.748,0.456), mix(byFloor, 0.88, shop));
  let inside = bulbs * glow * (uv.y*0.4 + 0.63 + strip*0.48);
  let glassPane = mix(daylight + inside, m.wall.xyz * (day*0.63 + 0.09), trim);
  let bevel = smoothstep(radius.y - 0.055, radius.y, p.y)*0.22 + smoothstep(radius.x - 0.045, radius.x, p.x)*0.2;
  return mix(wall, glassPane * (1.0 - bevel), pane);
}
`
