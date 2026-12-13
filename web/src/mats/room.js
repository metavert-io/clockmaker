// The room's materials: the limewashed plaster, the oak beams, the
// painted skirting and sash, the stone sill, crown glass, the dusk sky and the town's rooftops outside, the leather mat, the
// papers (ink, red ink, pencil and wash drawn crisp from their paint atlases), the lamp's glass, its oil, wick and flame.
// Every part's occlusion (_ao) multiplies its indirect light. Live values the lamp's flicker drives are in `flame` below
// (web/src/parts/room.js updates them).

/** Shared with web/src/parts/room.js: the flame's uniforms (made on first use). */
export const flame = { flick: null, sway: null, ready: false };

// constants that must match the bake (scenes/room.bake.ts, scenes/room_tex.ts)
const PAPER_SPREAD = 0.00045, MAT_SPREAD = 0.0009, MAT_W = 0.62, GRAIN_TILE = 0.05;
const SHEETS = { train: [0.32, 0.225], calc: [0.17, 0.22], escape: [0.25, 0.19], dial: [0.22, 0.22] };
const lin = h => [1, 3, 5].map(k => { const c = parseInt(h.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

export default function (M) {
  const setup = (ctx) => {
    const { TSL } = ctx;
    if (!flame.ready) { flame.flick = TSL.uniform(1); flame.sway = TSL.uniform(new ctx.THREE.Vector2(0, 0)); flame.ready = true; }
  };
  const ao = ({ TSL }) => TSL.attribute('_ao', 'float');
  // my images follow Daedala's writeImage (top row = the last field row): they read right only with flipY on, whatever the
  // page's loader defaults to
  // (an update is asked for only when the image is already there: flagging one before it arrives breaks the frame)
  const tex = (ctx, path, opts) => { const t = ctx.tex(path, opts); if (t && t.flipY !== true) { t.flipY = true; if (t.image) t.needsUpdate = true; } return t; };
  // bump from any height (m, a TSL node of the surface: procedural or sampled), on top of a view-space normal (default the
  // surface's own): the surface gradient from screen-space derivatives (Mikkelsen), so procedural relief works (three's
  // bumpMap() re-samples a texture node at shifted uvs and gives nothing for a procedural height)
  const bump = ({ TSL }, h, N = null) => {
    const { dFdx, dFdy, positionView, normalView, cross, dot, normalize, abs, sign } = TSL;
    const n = N ?? normalView, dpx = dFdx(positionView), dpy = dFdy(positionView), dhx = dFdx(h), dhy = dFdy(h);
    const r1 = cross(dpy, n), r2 = cross(n, dpx), det = dot(dpx, r1);
    return normalize(abs(det).mul(n).sub(sign(det).mul(dhx.mul(r1).add(dhy.mul(r2)))));
  };
  // dust where it settles: on what faces up, thicker in corners (low occlusion), patchy; returns 0..1
  const dust = ({ TSL }, occ, amount = 1) => {
    const { normalWorld, smoothstep, mx_noise_float, positionWorld: wp } = TSL;
    return smoothstep(0.55, 0.9, normalWorld.y).mul(smoothstep(0.35, 0.75, mx_noise_float(wp.mul(35)).mul(0.5).add(0.5)).mul(0.6).add(0.4)).mul(TSL.float(1.2).sub(occ.mul(0.6))).mul(amount).clamp(0, 1);
  };
  // a tangent-space normal (x, y unpacked) packed as a normal map's texel (what normalMap() decodes)
  const packN = ({ TSL }, x, y) => TSL.vec3(x, y, TSL.float(1).sub(x.mul(x)).sub(y.mul(y)).max(0).sqrt()).mul(0.5).add(0.5);
  const C = ({ TSL }, h) => TSL.vec3(...lin(h));

  // ------------------------------------------------------------------ plaster: limewash over lime plaster
  M.add('plaster', ctx => {
    const { THREE, TSL } = ctx, { texture, uv, vec3, float, mix, smoothstep, positionWorld: wp, normalWorld, mx_noise_float, mx_fractal_noise_float, normalMap, exp, length, vec2, clamp } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const tc = tex(ctx, 'tex/room/plaster_c.webp', { srgb: true, repeat: true, anisotropy: 8 }), tn = tex(ctx, 'tex/room/plaster_n.webp', { srgb: false, repeat: true, anisotropy: 8 });
    const t = uv(), base = texture(tc, t).rgb, nn = texture(tn, t);
    // grime: scuffed and grey near the floor, a darker band where the bench meets the wall, a stain below the sill, soot over the lamp
    const n1 = mx_fractal_noise_float(wp.mul(1.7), 3, 2.0, 0.5), n2 = mx_noise_float(wp.mul(7.0));
    const low = smoothstep(0.35, 0.0, wp.y).mul(n1.mul(0.4).add(0.6));
    const bench = smoothstep(0.25, 0.0, wp.y.sub(0.95).abs()).mul(smoothstep(0.15, 0.0, wp.z)).mul(smoothstep(1.2, 0.9, wp.x.abs())).mul(0.35);
    const under = smoothstep(0.7, 0.62, wp.x.abs()).mul(smoothstep(1.05, 0.55, wp.y)).mul(smoothstep(0.3, 0.9, wp.y)).mul(smoothstep(0.05, 0.0, wp.z.abs())).mul(n1.mul(0.5).add(0.5)).mul(0.5);
    const lampXZ = vec2(-0.42, 0.29), soot = exp(length(vec2(wp.x, wp.z).sub(lampXZ)).div(0.45).pow(2).negate()).mul(smoothstep(1.9, 2.7, wp.y)).mul(0.5);
    const sootWall = exp(wp.x.add(0.42).div(0.3).pow(2).negate()).mul(smoothstep(1.4, 2.6, wp.y)).mul(smoothstep(0.08, 0.0, wp.z.abs())).mul(0.18);
    // limewash at room scale: coats of different ages, some creamier, some greyer, a little blue in the fresh ones
    const patch = mx_fractal_noise_float(wp.mul(0.9), 3, 2.0, 0.55).mul(0.5).add(0.5), patch2 = mx_noise_float(wp.mul(2.7)).mul(0.5).add(0.5);
    let col = base.mul(n2.mul(0.04).add(0.98));
    col = mix(col, col.mul(vec3(1.0, 0.97, 0.9)), smoothstep(0.45, 0.75, patch).mul(0.8));
    col = mix(col, col.mul(vec3(0.93, 0.95, 0.98)), smoothstep(0.55, 0.85, patch2).mul(0.6));
    col = mix(col, col.mul(vec3(0.62, 0.6, 0.56)), clamp(low.mul(0.55).add(bench), 0, 1));
    col = mix(col, col.mul(vec3(0.7, 0.74, 0.66)), under);
    col = mix(col, col.mul(vec3(0.42, 0.38, 0.34)), clamp(soot.add(sootWall), 0, 0.85));
    m.colorNode = col;
    m.roughnessNode = nn.b;
    // up close: sand grains and the limewash brush's ridges (mm scale, procedural: the tile is 1 mm a texel)
    const sand = mx_noise_float(wp.mul(2400)).mul(0.000025).add(mx_noise_float(wp.mul(700)).mul(0.00003));
    const brushMk = mx_noise_float(TSL.vec3(wp.x.mul(90).add(wp.y.mul(30)), wp.y.mul(500), wp.z.mul(500))).mul(0.00004);
    m.normalNode = bump(ctx, sand.add(brushMk), normalMap(packN(ctx, nn.r.mul(2).sub(1), nn.g.mul(2).sub(1)), vec2(1.0)));
    col = col.mul(mx_noise_float(wp.mul(1800)).mul(0.035).add(1));
    m.colorNode = col;
    m.aoNode = ao(ctx);
    return m;
  });
  M.add('room_ext', ctx => {
    const { THREE, TSL } = ctx, { positionWorld: wp, mx_fractal_noise_float, vec3, mix } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const n = mx_fractal_noise_float(wp.mul(6), 3, 2, 0.5).mul(0.5).add(0.5);
    m.colorNode = mix(C(ctx, '#3d3934'), C(ctx, '#6b645a'), n).mul(ao(ctx).mul(0.6).add(0.4));
    return m;
  });

  // ------------------------------------------------------------------ the oak beams (smoked, hewn): their own grain frames
  M.add('room_beam', ctx => {
    const { THREE, TSL } = ctx, { attribute, uv, vec3, dot, mix, smoothstep, positionWorld: wp, mx_noise_float, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
    const q = vec3(uv(), 1), along = dot(attribute('_ga', 'vec3'), q), across = dot(attribute('_gb', 'vec3'), q), depth = dot(attribute('_gc', 'vec3'), q);
    // smoked old oak: close tones, coarse straight grain (the woodGrain's arches kept faint), darker toward the ceiling
    const w = ctx.woodGrain({ along, across, depth, seed: attribute('_seed', 'float'), ring: 0.0025, light: C(ctx, '#4e3a28'), dark: C(ctx, '#33241a'), knots: 0.3, fibre: 1.0, quarter: 0.6, aa: true });
    const soot = smoothstep(2.4, 2.7, wp.y).mul(0.35).add(mx_noise_float(wp.mul(3)).mul(0.1));
    m.colorNode = mix(w.color, w.color.mul(vec3(0.45, 0.42, 0.4)), soot.clamp(0, 0.8));
    m.roughnessNode = w.rough ?? float(0.8);
    m.normalNode = bump(ctx, w.bump.add(mx_noise_float(vec3(along.mul(2), across.mul(160), depth.mul(40))).mul(0.00025)));
    m.aoNode = ao(ctx);
    return m;
  });

  // ------------------------------------------------------------------ paint: the skirting (dark, scuffed) and the sash (old cream)
  M.add('room_paint', ctx => {
    const { THREE, TSL } = ctx, { positionWorld: wp, mx_noise_float, mx_fractal_noise_float, smoothstep, mix, vec3 } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0 });
    const scuff = smoothstep(0.62, 0.8, mx_fractal_noise_float(wp.mul(vec3(4, 18, 4)), 3, 2, 0.5).mul(0.5).add(0.5)).mul(smoothstep(0.06, 0.0, wp.y.sub(0.14).abs()).add(smoothstep(0.03, 0.0, wp.y)));
    m.colorNode = mix(mix(C(ctx, '#2c3029'), C(ctx, '#6a5a44'), scuff.clamp(0, 1)).mul(mx_noise_float(wp.mul(40)).mul(0.06).add(0.97)), C(ctx, '#77706a'), dust(ctx, ao(ctx), 0.7));
    m.roughnessNode = mix(0.5, 0.75, scuff.clamp(0, 1));
    m.normalNode = bump(ctx, mx_noise_float(wp.mul(vec3(30, 300, 30))).mul(0.00008).add(mx_noise_float(wp.mul(1500)).mul(0.00001)));
    m.aoNode = ao(ctx);
    return m;
  });
  M.add('room_sash', ctx => {
    const { THREE, TSL } = ctx, { positionWorld: wp, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_float, smoothstep, mix, vec3, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
    // many coats of lead paint: yellowed cream, brush marks along the members, chips to an older grey-green and to the wood,
    // grime in the corners (its occlusion)
    const occ = ao(ctx), wor = mx_worley_noise_float(wp.mul(140)), big = mx_fractal_noise_float(wp.mul(26), 4, 2.2, 0.55).mul(0.5).add(0.5);
    const chip = smoothstep(0.83, 0.855, big).mul(smoothstep(0.35, 0.2, wor).oneMinus().mul(0.4).add(0.6));
    const deep = smoothstep(0.87, 0.89, big);
    let col = mix(C(ctx, '#d9d0b8'), C(ctx, '#c9bd9c'), mx_noise_float(wp.mul(vec3(6, 40, 6))).mul(0.5).add(0.5));
    col = mix(col, C(ctx, '#8d927e'), chip); col = mix(col, C(ctx, '#5a4632'), deep);
    col = mix(col.mul(vec3(0.55, 0.5, 0.42)), col, occ.mul(0.7).add(0.3));
    const dd = dust(ctx, occ, 0.55);
    col = mix(col, C(ctx, '#9a9286'), dd);
    m.colorNode = col;
    m.roughnessNode = mix(float(0.42), float(0.7), chip.add(deep).add(dd).clamp(0, 1));
    m.normalNode = bump(ctx, mx_noise_float(wp.mul(vec3(80, 400, 80))).mul(0.00004).sub(chip.mul(0.00012)).sub(deep.mul(0.00008)));
    m.aoNode = occ;
    return m;
  });

  // ------------------------------------------------------------------ the stone sill: a pale limestone, worn smooth on top
  M.add('stone_sill', ctx => {
    const { THREE, TSL } = ctx, { positionWorld: wp, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_float, smoothstep, mix, vec3, normalWorld, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
    const n = mx_fractal_noise_float(wp.mul(5), 4, 2, 0.5).mul(0.5).add(0.5), shell = smoothstep(0.05, 0.02, mx_worley_noise_float(wp.mul(90))).mul(smoothstep(0.5, 0.7, mx_noise_float(wp.mul(12))));
    const top = smoothstep(0.7, 0.95, normalWorld.y);
    let col = mix(C(ctx, '#a39b8c'), C(ctx, '#c4bcac'), n);
    col = mix(col, C(ctx, '#e0d8c6'), shell.mul(0.7));
    col = mix(col, col.mul(0.8), smoothstep(0.85, 0.2, ao(ctx)));
    const ds = dust(ctx, ao(ctx), 0.45).mul(smoothstep(0.1, 0.45, TSL.abs(wp.x)).mul(0.6).add(0.4));
    col = mix(col, C(ctx, '#b8b0a2'), ds);
    m.colorNode = col;
    m.roughnessNode = mix(float(0.82), float(0.48), top).add(ds.mul(0.3)).clamp(0, 1);
    m.normalNode = bump(ctx, mx_noise_float(wp.mul(160)).mul(0.00008).add(shell.mul(0.0001)).add(mx_noise_float(wp.mul(1600)).mul(0.000012)));
    m.aoNode = ao(ctx);
    return m;
  });

  // ------------------------------------------------------------------ crown glass: the dusk behind it, bent by its waves
  M.add('glass_window', ctx => {
    const { THREE, TSL } = ctx, { attribute, vec2, vec3, float, sin, length, normalize, mix, smoothstep, screenUV, viewportSharedTexture, mx_noise_float, mx_worley_noise_float, exp, abs, clamp, positionWorld: wp } = TSL;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.04, metalness: 0, transparent: true, side: THREE.DoubleSide });
    m.depthWrite = false;
    const pane = attribute('_pane', 'vec3'), crown = attribute('_crown', 'vec3');
    const p = pane.xy, bull = pane.z, seed = crown.z;
    // the crown's waves: arcs round where the disc's centre was, uneven in spacing; slope (dimensionless) across the pane
    const d = p.sub(crown.xy), r = length(d), dir = d.div(r.max(1e-4));
    const wob = mx_noise_float(vec3(p.mul(9), seed.mul(13)));
    const phase = r.mul(240).add(wob.mul(2.5)).add(seed.mul(40));
    const slopeArc = dir.mul(sin(phase).mul(0.009).add(sin(phase.mul(2.3).add(1.7)).mul(0.004)));
    const slopeLow = vec2(mx_noise_float(vec3(p.mul(14), seed)), mx_noise_float(vec3(p.mul(14).add(7.1), seed))).mul(0.006);
    // the bullseye: rings tight round a thick knob (the pontil's mark)
    const rb = length(p), bdir = p.div(rb.max(1e-4)), ring = sin(rb.mul(700).sub(mx_noise_float(vec3(p.mul(30), 3)).mul(2))).mul(exp(rb.div(0.035).negate())).mul(0.022);
    const knob = bdir.mul(smoothstep(0.012, 0.0, rb).mul(rb.div(0.012)).mul(0.1));
    const slope = slopeArc.add(slopeLow).add(bdir.mul(ring).add(knob).mul(bull));
    // seeds: small bubbles drawn out along the arcs
    const tang = vec2(dir.y.negate(), dir.x), sp = vec2(p.dot(tang).mul(0.35), p.dot(dir)).mul(110).add(seed.mul(50));
    const seedD = mx_worley_noise_float(vec3(sp, seed.mul(9))), bubble = smoothstep(0.05, 0.02, seedD).mul(smoothstep(0.72, 0.82, mx_noise_float(vec3(p.mul(18), seed.mul(5)))));
    // near the bars the view behind would be the bar itself: the bend fades out over the last 12 mm of the pane
    const ps = attribute('_psize', 'vec2'), edgeD = TSL.min(ps.x.sub(abs(p.x)), ps.y.sub(abs(p.y)));
    const offset = slope.mul(0.22).add(vec2(bubble.mul(0.0006))).mul(smoothstep(0.0, 0.012, edgeD));
    // only bend toward what lies beyond the glass: where the shifted sample is nearer than the pane (a glazing bar, the
    // sash), keep the straight view
    // (the shift is in the screen's units: scaled by how near the pane is, so it is the same angle from anywhere)
    const ruv = screenUV.add(offset.mul(vec2(-1, 1)).mul(TSL.positionView.z.negate().max(0.3).reciprocal().mul(0.6)));
    // (level 0: the shifted uv's derivatives would otherwise pick a coarse mip and the view behind would go blocky)
    const vst = viewportSharedTexture(ruv).level(0);
    // (three's framebuffer copy is nearest-filtered: a smooth sub-pixel bend would show as stair-steps; filter it)
    if (vst.value) { vst.value.minFilter = THREE.LinearFilter; vst.value.magFilter = THREE.LinearFilter; }
    const behind = vst.rgb;
    // a faint green tint, grime toward the bottom corners of each pane and the sash's lower edge
    const grime = smoothstep(0.06, 0.0, p.y.add(0.09)).mul(0.25).add(smoothstep(0.08, 0.13, abs(p.x)).mul(smoothstep(-0.02, -0.09, p.y)).mul(0.2)).mul(mx_noise_float(wp.mul(60)).mul(0.5).add(0.6));
    const tint = vec3(0.92, 0.965, 0.935);
    m.colorNode = vec3(0.02, 0.022, 0.02);
    m.backdropNode = mix(behind.mul(tint), behind.mul(tint).mul(0.6).add(vec3(0.012, 0.011, 0.009)), clamp(grime, 0, 0.6)).mul(bubble.mul(0.4).oneMinus());
    m.backdropAlphaNode = float(1);
    m.roughnessNode = float(0.03).add(clamp(grime, 0, 1).mul(0.3));
    m.specularIntensityNode = float(1);
    m.ior = 1.52;
    m.normalNode = TSL.transformNormalToView(normalize(vec3(slope.x.mul(-1), slope.y.mul(-1), 1)));
    return m;
  });

  // ------------------------------------------------------------------ the dusk: a sky after sunset, the town as silhouettes
  const skyColor = (ctx, dir) => {
    const { TSL } = ctx, { vec3, float, normalize, smoothstep, mix, exp, max, dot, mx_fractal_noise_float, mx_noise_float, pow, clamp, abs, vec2 } = TSL;
    const e = dir.y;
    const sun = normalize(vec3(-0.3, 0.05, -1));
    const az = dot(normalize(vec3(dir.x, 0, dir.z)), normalize(vec3(sun.x, 0, sun.z)));        // 1 toward the set sun
    // the gradient: a warm band at the horizon under a deep blue, the band brightest toward where the sun went down
    const zen = C(ctx, '#08112c'), upper = C(ctx, '#16295a'), mid = C(ctx, '#46527a'), band = C(ctx, '#a8694a'), low = C(ctx, '#e08a50');
    let col = mix(upper, zen, smoothstep(0.12, 0.75, e));
    col = mix(mid, col, smoothstep(0.02, 0.2, e));
    const glowAmt = pow(max(az, 0), 3).mul(0.85).add(0.15);
    col = mix(col, mix(band, low, glowAmt), smoothstep(0.16, 0.0, e).mul(glowAmt.mul(0.8).add(0.2)));
    col = col.add(C(ctx, '#ff8a3c').mul(exp(dot(dir, sun).oneMinus().mul(-40)).mul(0.9)).mul(smoothstep(0.25, 0.0, e)));
    // a few clouds: soft patches on a layer above the town (domain-warped), lit from below warm toward the set sun (gold at
    // their edges), dark violet-grey away from it; thinning out high up
    const pl = vec2(dir.x, dir.z).div(max(e, 0.012).add(0.035)).mul(0.32);
    const wp2 = vec2(mx_fractal_noise_float(vec3(pl.mul(0.55), 1.1), 3, 2.0, 0.5), mx_fractal_noise_float(vec3(pl.mul(0.55), 4.7), 3, 2.0, 0.5)).mul(0.9);
    const c1 = mx_fractal_noise_float(vec3(pl.add(wp2).mul(vec2(0.75, 1.7)), 2.3), 5, 2.05, 0.5).mul(0.5).add(0.5);
    const cloud = smoothstep(0.57, 0.7, c1).mul(smoothstep(0.0, 0.035, e)).mul(smoothstep(0.42, 0.1, e));
    const core = smoothstep(0.64, 0.86, c1);
    const toSun = pow(max(az, 0), 2).mul(smoothstep(0.32, 0.02, e));
    const lit = mix(C(ctx, '#272336'), mix(C(ctx, '#b8706a'), C(ctx, '#f0a868'), toSun), toSun.mul(0.85).add(0.06));
    const cloudCol = mix(lit.mul(1.35), lit.mul(0.5), core);
    col = mix(col, cloudCol, cloud.mul(0.9));
    // the first star (or the evening planet): high on the right, a point
    const star = normalize(vec3(0.11, 0.2, -1)), sa = TSL.length(TSL.cross(dir, star));
    const s = smoothstep(0.0011, 0.0002, sa).mul(60).add(smoothstep(0.004, 0.0, sa).mul(0.25));
    col = col.add(vec3(s.mul(0.9), s.mul(0.95), s));
    // faint grain so the gradient does not band
    col = col.mul(mx_noise_float(dir.mul(900)).mul(0.012).add(1));
    // below the horizon (hidden by the town, but never a seam): the haze
    col = mix(col, C(ctx, '#2a2632'), smoothstep(0.0, -0.06, e));
    return col.mul(0.55);
  };
  M.add('sky', ctx => {
    const { THREE, TSL } = ctx, { normalize, positionWorld, cameraPosition } = TSL;
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
    m.colorNode = skyColor(ctx, normalize(positionWorld.sub(cameraPosition)));
    m.depthWrite = true;
    return m;
  });
  M.add('room_roofs', ctx => {
    const { THREE, TSL } = ctx, { attribute, mix, normalize, positionWorld, cameraPosition, vec3, smoothstep } = TSL;
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
    const layer = attribute('_layer', 'float');
    // nearly black slate; the far layers greyed into the evening haze
    m.colorNode = mix(C(ctx, '#040508'), C(ctx, '#3a3446'), layer.mul(0.22));
    return m;
  });
  M.add('room_litwin', ctx => {
    const { THREE, TSL } = ctx, { attribute, vec3 } = TSL;
    const m = new THREE.MeshBasicNodeMaterial({ fog: false });
    // a window across the street, lamplit inside: its glazing bars dark against it, a curtain half drawn, brighter low down
    const w = attribute('_wuv', 'vec2'), bars = TSL.max(TSL.smoothstep(0.05, 0.02, TSL.abs(w.x.sub(0.5))), TSL.smoothstep(0.04, 0.015, TSL.abs(w.y.sub(0.55))));
    const frame = TSL.max(TSL.smoothstep(0.07, 0.03, TSL.min(w.x, w.x.oneMinus())), TSL.smoothstep(0.06, 0.025, TSL.min(w.y, w.y.oneMinus())));
    const curtain = TSL.smoothstep(0.25, 0.18, w.x).mul(0.7);
    const glow = attribute('_lit', 'float').mul(1.0).add(0.35).mul(TSL.mix(1.15, 0.8, w.y));
    m.colorNode = vec3(1.0, 0.36, 0.06).mul(glow).mul(TSL.float(1).sub(TSL.max(bars, frame).mul(0.92))).mul(TSL.float(1).sub(curtain));
    return m;
  });

  // ------------------------------------------------------------------ the leather mat
  M.add('leather', ctx => {
    const { THREE, TSL } = ctx, { texture, uv, vec2, vec3, float, mix, smoothstep, fwidth, normalMap, clamp, max, mx_noise_float, dFdx, dFdy, normalize, length } = TSL;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.55, metalness: 0 });
    const tc = tex(ctx, 'tex/room/patina_c.webp', { srgb: true, anisotropy: 8 }), tn = tex(ctx, 'tex/room/patina_n.webp', { srgb: false, anisotropy: 8 });
    const tg = tex(ctx, 'tex/room/grain_n.webp', { srgb: false, repeat: true, anisotropy: 16 }), tp = tex(ctx, 'tex/room/mat_paint.webp', { srgb: false, anisotropy: 8 });
    const t = uv(), base = texture(tc, t).rgb, macro = texture(tn, t);
    const g = texture(tg, t.mul(MAT_W / GRAIN_TILE)), cav = g.b;
    const pt = texture(tp, t);
    const ink = (d) => { const dist = float(0.5).sub(d).mul(MAT_SPREAD), aa = max(fwidth(dist), 0.00002); return smoothstep(aa, aa.negate(), dist); };
    const scratch = ink(pt.r), crease = ink(pt.g), oil = ink(pt.b);              // fresh drops of clock oil (the old soaked-in stains are in the patina)
    let col = base.mul(cav.mul(-0.28).add(1));
    col = mix(col, col.mul(vec3(0.5, 0.42, 0.35)), oil.mul(0.75));
    col = mix(col, mix(col.mul(1.45).add(vec3(0.03, 0.02, 0.01)), C(ctx, '#c79a6a'), 0.35), scratch.mul(0.8));
    col = mix(col, col.mul(0.6), crease.mul(0.85));
    m.colorNode = col;
    m.roughnessNode = clamp(macro.b.mul(0.85).add(cav.mul(0.25)).sub(oil.mul(0.35)).add(scratch.mul(0.25)).sub(crease.mul(0.1)), 0.18, 0.95);
    // the grain and the dents; the scratches and the crease pressed in (their distance field's slope gives the groove)
    // (the patina's broad relief is left out of the normal: its 8-bit slopes band in a highlight)
    const gn = vec3(g.r, g.g, 1).mul(2).sub(1);
    const groove = scratch.mul(0.6).add(crease.mul(0.9));
    const dd = vec2(dFdx(pt.r.add(pt.g)), dFdy(pt.r.add(pt.g)));
    const nsum = normalize(vec3(gn.x.mul(0.8).add(dd.x.mul(groove).mul(-6)), gn.y.mul(0.8).add(dd.y.mul(groove).mul(-6)), 1));
    m.normalNode = normalMap(nsum.mul(0.5).add(0.5), vec2(1));
    m.sheenNode = vec3(0.12, 0.08, 0.05);
    m.sheenRoughnessNode = float(0.6);
    m.aoNode = ao(ctx).mul(cav.mul(-0.3).add(1));
    return m;
  });

  // ------------------------------------------------------------------ paper: fibres, edges yellowed, ink crisp at any zoom
  for (const [name, [W, H]] of Object.entries(SHEETS)) {
    M.add(`paper_${name}`, ctx => {
      const { THREE, TSL } = ctx, { texture, uv, vec2, vec3, float, mix, smoothstep, fwidth, max, min, clamp, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_float, sin, abs, attribute } = TSL;
      const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
      const ti = tex(ctx, `tex/room/paper_${name}.webp`, { srgb: false, anisotropy: 16 }), tw = tex(ctx, 'tex/room/paper_wash.webp', { srgb: false, anisotropy: 8 });
      const t = uv(), P = t.mul(vec2(W, H)), seed = attribute('_sheet', 'vec3').z;     // metres across the sheet
      const ip = texture(ti, t).bias(-1), washD = name === 'dial' ? float(0) : texture(tw, t)[{ train: 'r', escape: 'g', calc: 'b' }[name]];
      // the sheet: laid paper's chain lines (25 mm) and laid lines (1 mm), its cloudy formation, fibres, foxing, the edges
      const fib = mx_noise_float(vec3(P.x.mul(1400), P.y.mul(500), seed)), fib2 = mx_noise_float(vec3(P.x.mul(300), P.y.mul(900), seed.add(3)));
      const cloud = mx_fractal_noise_float(vec3(P.mul(45), seed), 4, 2, 0.5).mul(0.5).add(0.5);
      const chain = smoothstep(0.0012, 0.0, abs(P.x.div(0.025).fract().sub(0.5)).mul(0.025)).mul(0.04);
      const laid = sin(P.y.mul(6283)).mul(0.5).add(0.5).mul(0.025).mul(smoothstep(0.0004, 0.00015, fwidth(P.y)));
      const edge = min(min(P.x, P.y), min(float(W).sub(P.x), float(H).sub(P.y)));
      const yel = smoothstep(0.014, 0.0, edge.add(mx_noise_float(vec3(P.mul(80), seed)).mul(0.004)));
      const fox = smoothstep(0.1, 0.04, mx_worley_noise_float(vec3(P.mul(70), seed.mul(3)))).mul(smoothstep(0.62, 0.78, mx_noise_float(vec3(P.mul(9), seed.add(9)))));
      let col = mix(C(ctx, '#dcd2b8'), C(ctx, '#cfc09d'), cloud.mul(0.6).add(yel.mul(0.6)).clamp(0, 1));
      col = col.mul(fib.mul(0.035).add(fib2.mul(0.02)).add(1).sub(chain).sub(laid));
      col = mix(col, C(ctx, '#b58b52'), yel.mul(0.35));
      col = mix(col, C(ctx, '#9a6a3c'), fox.mul(0.45));
      // inks from the atlas: distance (m, negative inside) -> coverage over a pixel; iron-gall ink feathers into the fibres
      // (seen from afar a line thinner than a pixel would vanish in the field's mipmaps: strokes thicken by part of a pixel's
      // footprint as it grows, so a drawing still reads across the room; up close nothing changes)
      const px = fwidth(P.x).add(fwidth(P.y)).mul(0.5);
      const cover = (d, feather) => { const dist = float(0.5).sub(d).mul(PAPER_SPREAD).sub(fib.mul(feather)).sub(px.mul(0.45).sub(0.00004).clamp(0, PAPER_SPREAD * 0.28)), aa = max(fwidth(dist), 0.000006); return smoothstep(aa, aa.negate(), dist); };
      const blk = cover(ip.r, 0.00002), red = cover(ip.g, 0.000015);
      const pen = cover(ip.b, 0.0).mul(fib.mul(0.5).add(fib2.mul(0.3)).add(0.45).clamp(0, 1));
      const wd = washD, wash = smoothstep(0.42, 0.58, wd), washEdge = smoothstep(0.42, 0.5, wd).mul(smoothstep(0.62, 0.5, wd));
      const isCalc = name === 'calc';
      const washCol = isCalc ? C(ctx, '#c9a77a') : C(ctx, '#e0b74a');
      col = mix(col, col.mul(washCol).mul(1.25), wash.mul(isCalc ? 0.35 : 0.5).mul(cloud.mul(0.4).add(0.8)).clamp(0, 1));
      col = mix(col, col.mul(washCol).mul(0.9), washEdge.mul(isCalc ? 0.4 : 0.35));
      col = mix(col, C(ctx, '#5b5d63'), pen.mul(0.8));
      col = mix(col, C(ctx, '#a3271a'), red.mul(0.9));
      const inkCol = mix(C(ctx, '#1b1512'), C(ctx, '#2a1d14'), mx_noise_float(vec3(P.mul(300), seed)).mul(0.5).add(0.5));
      col = mix(col, inkCol, blk.mul(0.96));
      m.colorNode = col;
      m.roughnessNode = float(0.9).sub(pen.mul(0.35)).sub(blk.mul(0.25)).sub(red.mul(0.15));
      m.metalnessNode = pen.mul(0.15);
      m.normalNode = bump(ctx, fib.mul(0.000006).add(fib2.mul(0.000004)).add(cloud.mul(0.00002)).sub(pen.mul(0.000002)).sub(blk.mul(0.000003)));
      m.aoNode = ao(ctx);
      return m;
    });
  }

  // ------------------------------------------------------------------ the shelf's tins (japanned, worn to the tinplate) and books
  M.add('room_tin', ctx => {
    const { THREE, TSL } = ctx, { attribute, positionWorld: wp, mx_noise_float, mx_fractal_noise_float, smoothstep, mix, vec3, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0 });
    const tint = attribute('_tint', 'vec3'), occ = ao(ctx);
    const wear = smoothstep(0.62, 0.7, mx_fractal_noise_float(wp.mul(60), 3, 2, 0.5).mul(0.5).add(0.5)).mul(smoothstep(0.6, 0.95, occ));
    m.colorNode = mix(tint.mul(mx_noise_float(wp.mul(200)).mul(0.08).add(1)), vec3(0.55, 0.55, 0.52), wear);
    m.metalnessNode = wear;
    m.roughnessNode = mix(float(0.35), float(0.3), wear);
    m.aoNode = occ;
    return m;
  });
  M.add('room_book', ctx => {
    const { THREE, TSL } = ctx, { attribute, positionWorld: wp, mx_noise_float, normalWorld, smoothstep, mix, vec3, abs, sin, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
    // leather covers (their tint), the page block's edges cream with fine leaves where the face looks along z or x
    const edge = smoothstep(0.8, 0.95, abs(normalWorld.z)).max(smoothstep(0.8, 0.95, abs(normalWorld.x)).mul(0));
    const leaves = sin(wp.y.mul(9000)).mul(0.5).add(0.5).mul(0.15);
    m.colorNode = mix(attribute('_tint', 'vec3').mul(mx_noise_float(wp.mul(300)).mul(0.15).add(0.95)), vec3(0.62, 0.55, 0.42).sub(leaves), edge);
    m.roughnessNode = float(0.7);
    m.aoNode = ao(ctx);
    return m;
  });

  // ------------------------------------------------------------------ the pencil: plain cedar, knife facets, graphite point
  M.add('room_pencil', ctx => {
    const { THREE, TSL } = ctx, { attribute, positionWorld: wp, mx_noise_float, smoothstep, mix, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0 });
    const h = attribute('_h', 'float'), cut = smoothstep(0.835, 0.85, h), lead = smoothstep(0.955, 0.965, h);
    const grain = mx_noise_float(wp.mul(TSL.vec3(2500, 2500, 2500))).mul(0.5).add(0.5);
    const cedar = mix(C(ctx, '#8a4f2c'), C(ctx, '#a0613a'), grain), shaved = mix(C(ctx, '#c98e5e'), C(ctx, '#d9a271'), grain);
    m.colorNode = mix(mix(cedar, shaved, cut), C(ctx, '#2b2b2e'), lead);
    m.roughnessNode = mix(mix(float(0.55), float(0.8), cut), float(0.35), lead);
    m.metalnessNode = lead.mul(0.4);
    m.aoNode = ao(ctx);
    return m;
  });

  // ------------------------------------------------------------------ the lamp: glass, oil, wick, flame
  M.add('glass_lamp', ctx => {
    const { THREE, TSL } = ctx, { float, vec3, mix, smoothstep, positionWorld: wp, normalView, positionViewDirection, dot, abs, pow, mx_noise_float } = TSL;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.03, metalness: 0, transparent: true, side: THREE.DoubleSide });
    m.depthWrite = false;
    const fres = pow(float(1).sub(abs(dot(normalView, positionViewDirection.negate()))).clamp(0, 1), 3);
    // soot inside the chimney's neck, above the flame
    const soot = smoothstep(1.3, 1.36, wp.y).mul(smoothstep(1.39, 1.33, wp.y)).mul(mx_noise_float(wp.mul(400)).mul(0.3).add(0.7)).mul(0.5);
    // clear glass: almost no diffuse (the flame inside must not light it milky), reflections strengthening at a slant
    m.colorNode = mix(vec3(0.012, 0.013, 0.013), vec3(0.03, 0.025, 0.02), soot);
    m.opacityNode = mix(float(0.05), float(0.4), fres).add(soot.mul(0.5)).clamp(0, 0.9);
    m.roughnessNode = float(0.02).add(soot.mul(0.5));
    m.specularIntensityNode = float(1);
    m.ior = 1.5;
    return m;
  });
  M.add('oil', ctx => {
    setup(ctx);
    const { THREE, TSL } = ctx, { float, vec3, pow, abs, dot, normalView, positionViewDirection, mix } = TSL;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.05, metalness: 0, transparent: true });
    m.depthWrite = false;
    const fres = pow(float(1).sub(abs(dot(normalView, positionViewDirection.negate()))).clamp(0, 1), 2);
    m.colorNode = vec3(0.42, 0.19, 0.025);
    m.opacityNode = mix(float(0.62), float(0.85), fres);
    m.emissiveNode = vec3(0.09, 0.04, 0.005).mul(flame.flick);
    return m;
  });
  M.add('wick', ctx => {
    setup(ctx);
    const { THREE, TSL } = ctx, { attribute, vec3, mix, smoothstep, positionWorld: wp, mx_noise_float, float } = TSL;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const h = attribute('_h', 'float'), weave = mx_noise_float(wp.mul(vec3(3000, 800, 3000))).mul(0.5).add(0.5);
    const char = smoothstep(0.006, 0.0105, h), ember = smoothstep(0.0115, 0.0124, h).mul(weave.mul(0.6).add(0.4));
    m.colorNode = mix(C(ctx, '#d8cdb5').mul(weave.mul(0.2).add(0.85)), vec3(0.025, 0.02, 0.018), char);
    m.emissiveNode = vec3(1.0, 0.35, 0.06).mul(ember.mul(2.5).mul(flame.flick));
    m.aoNode = ao(ctx);
    return m;
  });
  M.add('flame', ctx => {
    setup(ctx);
    const { THREE, TSL } = ctx, { attribute, vec3, float, mix, smoothstep, positionLocal, positionViewDirection, normalView, dot, abs, pow, mx_noise_float, time, sin } = TSL;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const fl = attribute('_fl', 'float');
    // the flame lives: it leans with the draught (sway, from parts/room.js), licks at the tip, breathes with the flicker
    const tt = time.mul(1.0), lick = mx_noise_float(vec3(fl.mul(3).sub(tt.mul(6)), tt.mul(1.3), 0)).mul(0.0014).mul(fl.mul(fl));
    const sw = flame.sway;
    m.positionNode = positionLocal.add(vec3(sw.x.mul(fl.mul(fl)).add(lick), fl.mul(0.006).mul(flame.flick.sub(1)), sw.y.mul(fl.mul(fl)).add(lick.mul(0.5))));
    // a flat-wick flame: a dim blue root on the wick, a yellow-white body brightest low down, orange and thinning toward the
    // tip, its edges soft (the silhouette, seen edge-on, fades out); flicker scales it all
    const facing = abs(dot(normalView, positionViewDirection.negate())).clamp(0, 1);
    const core = smoothstep(0.1, 0.32, fl).mul(smoothstep(0.75, 0.3, fl)).mul(pow(facing, 2.0));
    const blue = smoothstep(0.2, 0.02, fl).mul(smoothstep(0.0, 0.04, fl));
    const body = smoothstep(0.05, 0.28, fl).mul(smoothstep(1.0, 0.6, fl));
    const tip = smoothstep(0.55, 0.95, fl);
    const hue = mix(mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.72, 0.32), core), vec3(0.9, 0.32, 0.06), tip);
    const col = hue.mul(body.mul(1.6).add(core.mul(3.2)));
    const edge = pow(facing, 1.3).mul(0.85).add(0.15);
    m.colorNode = col.mul(edge).add(vec3(0.06, 0.14, 0.9).mul(blue.mul(0.55))).mul(flame.flick);
    m.opacityNode = float(1);
    return m;
  });
}
