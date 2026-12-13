// The case's materials: every wood_* in the workshop, and the silk behind the hood's fret.
//
// All wood reads its board's grain frame through the part's uv (clockwork:grainframe wrote point _ga, _gb, _gc, _seed):
// along = dot(ga, (u, v, 1)), across = dot(gb, ...), depth = dot(gc, ...), metres in the board's own frame, so the grain runs
// along every board, mitres turn it, end grain shows its rings, and every board is its own log (daedala/nodes/wood's
// woodGrain). _ao is the sky the point sees (indirect light, grime in hollows). (P, N, uv and these five are eight vertex
// buffers, WebGPU's most: no room for more attributes on wood.)
//
// Inlaid faces (the trunk door's front, the base panel) also read a distance atlas painted through their own unwrap
// (clockwork:paint; r g b a = the distance to: boxwood stringing and the shell, crossbanding whose grain runs across the face,
// crossbanding with the face's grain, and in alpha 0.5 + half the dark lines'; 0.5 at the edge, spread `SPREAD` metres from 0
// to 1): crisp at any distance.
const SPREAD = 0.005;

export default function (M) {
  M.add('wood_case', ctx => mahogany(ctx, { figure: 'ribbon' }));
  M.add('wood_veneer', ctx => mahogany(ctx, { figure: 'flame' }));
  M.add('wood_veneer_door', ctx => mahogany(ctx, { figure: 'flame', inlay: 'tex/case/door_inlay.webp' }));
  M.add('wood_veneer_base', ctx => mahogany(ctx, { figure: 'flame', inlay: 'tex/case/panel_inlay.webp' }));
  M.add('wood_carved', ctx => mahogany(ctx, { figure: 'plain', carved: true }));
  M.add('wood_raw', ctx => mahogany(ctx, { figure: 'ribbon', raw: true }));
  M.add('wood_inlay', ctx => plainWood(ctx, WOODS.boxwood));
  M.add('wood_handle', ctx => plainWood(ctx, WOODS.handle));
  M.add('wood_pine', ctx => plainWood(ctx, WOODS.pine));
  M.add('wood_floor', ctx => plainWood(ctx, WOODS.floor));
  M.add('wood_bench', ctx => bench(ctx));
  M.add('wood_gilt', ctx => gilt(ctx));
  M.add('case_silk', ctx => silk(ctx));
}

// ------------------------------------------------------------------ shared pieces
/** The board frame from the grain attributes: { along, across, depth, seed }. */
function frame(T) {
  const uvw = T.vec3(T.uv(), 1);
  return { along: T.dot(T.attribute('_ga', 'vec3'), uvw), across: T.dot(T.attribute('_gb', 'vec3'), uvw), depth: T.dot(T.attribute('_gc', 'vec3'), uvw), seed: T.attribute('_seed', 'float') };
}
const ao = T => T.attribute('_ao', 'float');
/** How sharply the surface bends here (radians a metre), from screen derivatives: bevels and beads ~1000, flat 0. */
const curvature = T => T.length(T.fwidth(T.normalWorld)).div(T.max(T.length(T.fwidth(T.positionWorld)), 1e-7));
/** The viewer's direction in the surface, and the grain's direction in the world: the surface gradient of `along` from its
 *  screen derivatives (along is linear over each triangle, so this is exact and steady). */
function grainWorld(T, along) {
  const N = T.normalWorld, dpx = T.dFdx(T.positionWorld), dpy = T.dFdy(T.positionWorld), dax = T.dFdx(along), day = T.dFdy(along);
  const r1 = T.cross(dpy, N), r2 = T.cross(N, dpx), det = T.dot(dpx, r1);
  const g = T.normalize(r1.mul(dax).add(r2.mul(day)).div(T.select(T.abs(det).lessThan(1e-14), T.float(1e-14), det)).add(T.vec3(1e-9, 0, 0)));
  const V = T.normalize(T.cameraPosition.sub(T.positionWorld));
  const Vs = T.normalize(V.sub(N.mul(T.dot(V, N))).add(T.vec3(1e-5)));
  return { g, V, Vs, N };
}
/** Pores: short dark flecks along the grain (vessels cut open, filled with dark filler under the polish), scattered: each
 *  cell of the grain holds at most one, at its own place across, of its own length and width; faded where finer than a pixel. */
function pores(T, along, across, seed, { len = 0.0034, gap = 0.0006, share = 0.3, width = 0.13 } = {}) {
  const row = T.floor(across.div(gap)), shift = T.hash(row.mul(3.17).add(seed.mul(57.3))).mul(len);       // rows of cells, each slid along
  const p = T.vec2(along.add(shift).div(len), across.div(gap)), cell = T.floor(p), f = T.fract(p);
  const h = T.hash(cell.x.mul(17.13).add(cell.y.mul(71.7)).add(seed.mul(931.3)));
  const h2 = T.hash(cell.x.mul(5.37).add(cell.y.mul(29.1)).add(seed.mul(113.1))), h3 = T.hash(cell.x.mul(41.9).add(cell.y.mul(7.3)).add(seed.mul(3.7)));
  const cy = h3.mul(0.5).add(0.25), w = h2.mul(0.6).add(0.5).mul(width);
  const s0 = h2.mul(0.5), s1 = s0.add(h.mul(0.4).add(0.12));
  const dash = T.smoothstep(w, w.mul(0.35), T.abs(f.y.sub(cy))).mul(T.smoothstep(s0, s0.add(0.05), f.x)).mul(T.smoothstep(s1, s1.sub(0.05), f.x));
  const on = T.step(T.float(1 - share), h);
  const fade = T.float(1).sub(T.smoothstep(0.35, 1.2, T.fwidth(p.y)));
  return dash.mul(on).mul(fade);
}
/** Coverage (0..1) of an ink from a distance atlas value (0.5 at the edge), antialiased by its own screen derivative. */
function ink(T, v) {
  const d = T.float(0.5).sub(v).mul(SPREAD);                                   // metres outside the ink (negative inside)
  return T.clamp(T.float(0.5).sub(d.div(T.max(T.fwidth(d), 1e-7))), 0, 1);
}
const mixc = (T, a, b, t) => T.mix(a, b, t);

// ------------------------------------------------------------------ figured mahogany, French-polished
const MAHOGANY = { light: [0.205, 0.090, 0.048], dark: [0.150, 0.060, 0.031], ring: 0.0075 };     // aged Cuban mahogany: diffuse-porous, its rings faint
/** One board's figured mahogany: { color, rough, shimmer } for a grain frame (along, across, depth, seed). */
function mahoganyColor(T, wg, { along, across, depth, seed }, figure, gw) {
  const grain = wg({ along, across, depth, seed, ring: MAHOGANY.ring, light: MAHOGANY.light, dark: MAHOGANY.dark, knots: 0, fibre: 0.35, quarter: 0.3, runout: 0.012, aa: true });
  let color = grain.color;
  const sh = T.hash(seed.mul(71.3).add(2.1));
  let shimmer = T.float(0);
  if (figure === 'ribbon' || figure === 'plain') {
    // interlocked grain: stripes along the board whose fibres lean one way, then the other; they swap light for dark as the
    // eye moves along the grain
    const k = figure === 'plain' ? 0.35 : 1;
    const s = T.sin(across.mul(Math.PI * 2 / 0.024).add(T.mx_fractal_noise_float(T.vec3(along.mul(1.6), across.mul(26), seed.mul(17)), 3, 2, 0.5).mul(2.6)));
    const ribbon = T.smoothstep(-0.7, 0.7, s).mul(2).sub(1).mul(T.mix(0.2, 0.9, sh)).mul(k);
    shimmer = ribbon.mul(T.clamp(T.dot(gw.Vs, gw.g).mul(2.0), -1, 1)).mul(0.6);
    color = color.mul(T.float(1).add(ribbon.mul(0.025)));
  } else if (figure === 'flame') {
    // crotch (flame) figure, book-matched about the face's middle: plumes rising from a dark spine and flaring outward
    // crotch (flame) figure, book-matched about the face's middle: soft plumes rising from the crotch and flaring outward,
    // uneven in width and angle, combed with fine feathering; the light in them moves as the eye does (shimmer)
    const ax = T.abs(across), w1 = T.mx_fractal_noise_float(T.vec3(along.mul(5), ax.mul(9), seed.mul(9)), 4, 2, 0.5);
    const w2 = T.mx_fractal_noise_float(T.vec3(along.mul(16).add(w1), ax.mul(30), seed.mul(5)), 3, 2, 0.5);
    const rise = T.pow(ax.div(0.022).add(0.05), 0.7).mul(T.float(0.9).add(w1.mul(0.35)));
    const plume = along.div(0.045).sub(rise).add(w1.mul(0.8)).add(w2.mul(0.18));
    const band = T.sin(plume.mul(Math.PI * 2)), b01 = T.smoothstep(-1, 1, band);
    const feather = T.mx_noise_float(T.vec3(along.mul(40), ax.mul(300).sub(along.mul(90)), seed.mul(3))).mul(0.5).add(0.5);
    const spine = T.float(1).sub(T.smoothstep(0.004, 0.035, ax)).mul(0.12);
    color = color.mul(T.mix(0.93, 1.06, b01)).mul(T.mix(0.96, 1.03, feather)).mul(T.float(1).sub(spine));
    shimmer = band.mul(0.55).add(w2.mul(0.3)).mul(T.clamp(T.dot(gw.Vs, gw.g).mul(1.8), -1, 1));
  }
  const p = pores(T, along, across, seed);
  color = T.mix(color, T.vec3(0.04, 0.015, 0.009), p.mul(0.42));
  return { color, rough: grain.rough, shimmer, latewood: grain.latewood };
}
function mahogany(ctx, o) {
  const { THREE, TSL: T, woodGrain } = ctx;
  const m = new THREE.MeshPhysicalNodeMaterial();
  const fr = frame(T), gw = grainWorld(T, fr.along), occ = ao(T);
  let { color, shimmer } = mahoganyColor(T, woodGrain, fr, o.figure, gw);
  let stringing = T.float(0), dark = T.float(0);
  if (o.inlay) {
    // crossbanding, stringing and the shell, from the face's distance atlas
    const tex = ctx.tex(o.inlay, { srgb: false, anisotropy: 8 });
    if (tex && 'flipY' in tex) tex.flipY = true;                               // (writeImage puts v = 1 on the top row; the glb's uv is Daedala's, v up)
    const s = T.texture(tex, T.uv());
    const d3v = s.a.mul(2).sub(1), c0 = ink(T, s.r), c1 = ink(T, s.g), c2 = ink(T, s.b), c3 = ink(T, d3v);      // (alpha holds 0.5 + d3 / 2)
    // the side bands: veneer laid across (its grain the face's across), in pieces 45 mm long; the top and bottom bands: the
    // face's own grain, pieces along them; a hairline at each joint
    const piece = 0.045;
    const k1 = T.floor(fr.along.div(piece)), k2 = T.floor(fr.across.div(piece));
    const sd1 = T.fract(fr.seed.mul(13.7).add(k1.mul(0.618))), sd2 = T.fract(fr.seed.mul(7.3).add(k2.mul(0.382)).add(0.5));
    const b1 = mahoganyColor(T, woodGrain, { along: fr.across, across: fr.along.sub(k1.add(0.5).mul(piece)), depth: fr.depth, seed: sd1 }, 'ribbon', { ...gw, g: T.normalize(T.cross(gw.N, gw.g)) });
    const b2 = mahoganyColor(T, woodGrain, { along: fr.along, across: fr.across.sub(k2.add(0.5).mul(piece)), depth: fr.depth, seed: sd2 }, 'ribbon', gw);
    const joint = (x) => { const d = T.abs(T.fract(x.div(piece)).sub(0.5)).mul(piece); return T.smoothstep(0.00045, 0.00006, T.float(piece / 2).sub(d)); };
    const j1 = joint(fr.along).mul(c1), j2 = joint(fr.across).mul(c2);
    const tone = T.vec3(1.06, 1.0, 0.94);                                        // the banding a shade warmer, from another log
    color = mixc(T, color, b1.color.mul(tone), c1); color = mixc(T, color, b2.color.mul(tone), c2);
    shimmer = T.mix(shimmer, b1.shimmer, c1); shimmer = T.mix(shimmer, b2.shimmer, c2);
    color = color.mul(T.float(1).sub(j1.add(j2).mul(0.45)));
    // boxwood stringing and the shell (pale, fine-grained), scorched beside the dark lines as if shaded in hot sand
    const fine = T.mx_noise_float(T.vec3(fr.along.mul(900), fr.across.mul(900), fr.seed.mul(5))).mul(0.06).add(1);
    const box = T.vec3(0.60, 0.44, 0.215).mul(fine);
    const d3 = T.float(0.5).sub(d3v).mul(SPREAD), scorch = T.float(1).sub(T.smoothstep(0.0, 0.0024, d3)).mul(c0);
    const boxScorched = T.mix(box, T.vec3(0.20, 0.085, 0.03), T.pow(scorch, 1.4).mul(0.9));
    color = mixc(T, color, boxScorched, c0);
    color = mixc(T, color, T.vec3(0.035, 0.022, 0.016), c3);
    stringing = c0; dark = c3;
  }
  // the finish: French polish (a deep, hard gloss), worn through on the edges and arrises, a little dust on the tops, grime
  // in the hollows of the mouldings
  const k = curvature(T), wear = T.smoothstep(260, 1100, k).mul(T.mx_noise_float(T.positionWorld.mul(180)).mul(0.5).add(0.6)).clamp(0, 1);
  const dust = T.smoothstep(0.55, 0.95, gw.N.y).mul(T.mx_fractal_noise_float(T.positionWorld.mul(60), 3, 2, 0.5).mul(0.5).add(0.5)).mul(o.raw ? 0.3 : 0.16);
  const grime = T.float(1).sub(T.smoothstep(0.15, 0.85, occ));
  color = color.mul(T.float(1).add(shimmer.mul(o.figure === 'flame' ? 0.2 : 0.16)));
  color = T.mix(color, color.mul(T.vec3(1.45, 1.38, 1.3)), wear.mul(0.55));                 // the polish and patina rubbed off
  color = color.mul(T.float(1).sub(grime.mul(o.carved ? 0.55 : 0.35)));
  color = T.mix(color, T.vec3(0.32, 0.29, 0.25), dust);
  m.colorNode = color;
  m.roughnessNode = T.float(o.raw ? 0.78 : o.carved ? 0.62 : 0.5).add(grime.mul(0.15)).add(stringing.mul(-0.05));
  m.metalnessNode = T.float(0);
  if (!o.raw) {
    const haze = T.mx_fractal_noise_float(T.positionWorld.mul(35), 3, 2, 0.5).mul(0.03);
    m.clearcoatNode = T.float(o.carved ? 0.22 : 1).sub(wear.mul(0.6)).sub(dust.mul(2.5)).sub(grime.mul(0.3)).clamp(0, 1);
    m.clearcoatRoughnessNode = T.float(o.carved ? 0.35 : 0.07).add(haze).add(wear.mul(0.25)).add(dust.mul(1.5)).clamp(0.03, 1);
  }
  m.aoNode = occ;
  void dark;
  return m;
}

// ------------------------------------------------------------------ plain woods: boxwood, tool handles, pine, floorboards
const WOODS = {
  boxwood: { ring: 0.0016, light: [0.62, 0.45, 0.22], dark: [0.52, 0.35, 0.15], knots: 0, fibre: 0.3, rough: 0.42, coat: 0.5, coatRough: 0.18, pores: false },
  // boxwood and beech handles, polished by hands, darker where they are held
  handle: { ring: 0.0018, light: [0.58, 0.40, 0.19], dark: [0.44, 0.28, 0.12], knots: 0, fibre: 0.4, rough: 0.38, coat: 0.35, coatRough: 0.25, pores: false, handled: true },
  // old pine: the backboard, seatboard and insides; oxidised orange-brown, raised grain, pit-saw marks across the back
  pine: { ring: 0.0042, light: [0.50, 0.32, 0.15], dark: [0.33, 0.18, 0.075], knots: 0.9, fibre: 0.5, rough: 0.82, coat: 0, coatRough: 0.5, pores: false, saw: true, bump: 1 },
  // floorboards: old pine, waxed, worn and dirty in the grain
  floor: { ring: 0.0048, light: [0.40, 0.25, 0.12], dark: [0.22, 0.12, 0.05], knots: 0.9, fibre: 0.6, rough: 0.68, coat: 0.25, coatRough: 0.4, pores: false, dirt: true, bump: 1.5 },
};
function plainWood(ctx, w) {
  const { THREE, TSL: T, woodGrain } = ctx;
  const m = new THREE.MeshPhysicalNodeMaterial();
  const { along, across, depth, seed } = frame(T), occ = ao(T);
  const g = woodGrain({ along, across, depth, seed, ring: w.ring, light: w.light, dark: w.dark, knots: w.knots, fibre: w.fibre, aa: true });
  let color = g.color, rough = T.float(w.rough).add(g.rough.sub(0.72).mul(0.5));
  if (w.saw) {
    // pit-saw kerfs: shallow lines across the board at a slight slant, every 8-14 mm, coming and going
    const s = T.sin(along.add(across.mul(0.18)).mul(Math.PI * 2 / 0.011).add(T.mx_noise_float(T.vec3(along.mul(9), across.mul(3), seed)).mul(2)));
    color = color.mul(T.float(1).sub(T.smoothstep(0.75, 1, s).mul(0.12)));
  }
  if (w.dirt) {
    // dirt in the earlywood (worn lower), lighter where feet pass, dark between boards' grime
    color = color.mul(T.mix(0.72, 1.06, g.latewood));
    color = T.mix(color, T.vec3(0.08, 0.06, 0.045), T.smoothstep(0.4, 0.8, T.mx_fractal_noise_float(T.vec3(along.mul(3), across.mul(8), seed.mul(4)), 3, 2, 0.5).mul(0.5).add(0.5)).mul(0.35));
  }
  if (w.handled) color = color.mul(T.mix(0.7, 1, T.smoothstep(0.2, 0.7, T.mx_noise_float(T.vec3(along.mul(30), across.mul(30), seed.mul(3))).mul(0.5).add(0.5))));
  const grime = T.float(1).sub(T.smoothstep(0.15, 0.85, occ));
  color = color.mul(T.float(1).sub(grime.mul(0.4)));
  m.colorNode = color;
  m.roughnessNode = rough.add(grime.mul(0.1)).clamp(0.2, 1);
  m.metalnessNode = T.float(0);
  if (w.coat > 0) { m.clearcoatNode = T.float(w.coat); m.clearcoatRoughnessNode = T.float(w.coatRough); }
  if (w.bump) m.normalNode = T.bumpMap(g.bump, w.bump);                       // (heights in metres: slopes of the raised grain)
  m.aoNode = occ;
  return m;
}

// ------------------------------------------------------------------ the bench top: old oak, scarred, oiled
function bench(ctx) {
  const { THREE, TSL: T, woodGrain } = ctx;
  const m = new THREE.MeshPhysicalNodeMaterial();
  const { along, across, depth, seed } = frame(T), occ = ao(T);
  const g = woodGrain({ along, across, depth, seed, ring: 0.0032, light: [0.40, 0.27, 0.14], dark: [0.22, 0.13, 0.06], knots: 0.4, fibre: 0.8, quarter: 0.35, aa: true });
  let color = g.color;
  // oak's rays: pale flecks along the grain on the quartered boards
  const rp = T.vec2(along.div(0.006), across.div(0.0011)), rc = T.floor(rp), rf = T.fract(rp), rh = T.hash(rc.x.mul(3.1).add(rc.y.mul(17.7)).add(seed.mul(57)));
  const ray = T.smoothstep(0.42, 0.2, T.length(rf.sub(0.5).mul(T.vec2(1, 3.2)))).mul(T.step(0.7, rh)).mul(T.float(1).sub(T.smoothstep(0.4, 1.2, T.fwidth(rp.y))));
  color = T.mix(color, color.mul(1.35), ray.mul(0.6));
  const p = pores(T, along, across, seed, { len: 0.0035, gap: 0.0005, share: 0.45, width: 0.2 });
  color = T.mix(color, T.vec3(0.06, 0.035, 0.018), p.mul(0.5));
  // scars: knife and graver cuts (thin dark lines at any angle, a few per cell), dents, oil and ink stains
  const cs = 0.035, cp = T.vec2(along.div(cs), across.div(cs)), cc = T.floor(cp), cf = T.fract(cp);
  let cut = T.float(0);
  for (let k = 0; k < 2; k++) {
    const h1 = T.hash(cc.x.mul(12.9 + k).add(cc.y.mul(78.2)).add(seed.mul(37.0 + k))), h2 = T.hash(cc.x.mul(39.3).add(cc.y.mul(11.1 + k)).add(seed.mul(5.0))), h3 = T.hash(cc.x.mul(7.7).add(cc.y.mul(3.3)).add(k * 1.7));
    const a = h1.mul(Math.PI), dir = T.vec2(T.cos(a), T.sin(a)), c = T.vec2(h2, h3), q = cf.sub(c), along2 = T.dot(q, dir), off = T.abs(T.dot(q, T.vec2(dir.y.negate(), dir.x)));
    const len = h3.mul(0.3).add(0.08), w = T.float(0.0007 / cs), depth = h1.mul(0.6).add(0.4);
    cut = T.max(cut, T.smoothstep(w, w.mul(0.2), off).mul(T.smoothstep(len, len.mul(0.7), T.abs(along2))).mul(T.step(0.72, h2)).mul(depth));
  }
  const stain = T.smoothstep(0.55, 0.85, T.mx_fractal_noise_float(T.vec3(along.mul(4), across.mul(4), seed.mul(9)), 4, 2, 0.5).mul(0.5).add(0.5));
  const dent = T.smoothstep(0.82, 0.9, T.mx_worley_noise_float(T.vec3(along.mul(140), across.mul(140), seed)).oneMinus());
  color = color.mul(T.float(1).sub(cut.mul(0.32))).mul(T.float(1).sub(stain.mul(0.35))).mul(T.float(1).sub(dent.mul(0.2)));
  const grime = T.float(1).sub(T.smoothstep(0.15, 0.85, occ));
  color = color.mul(T.float(1).sub(grime.mul(0.35)));
  m.colorNode = color;
  m.roughnessNode = T.float(0.62).sub(stain.mul(0.25)).add(cut.mul(0.2)).add(g.rough.sub(0.72).mul(0.4)).clamp(0.25, 1);
  m.metalnessNode = T.float(0);
  m.clearcoatNode = T.float(0.18).add(stain.mul(0.3)); m.clearcoatRoughnessNode = T.float(0.45);
  m.normalNode = T.bumpMap(g.bump.mul(1.5).sub(cut.mul(0.00025)).sub(dent.mul(0.00015)), 1);
  m.aoNode = occ;
  return m;
}

// ------------------------------------------------------------------ gilding: gold leaf over red bole on gesso, burnished on
// the high places, rubbed through to the bole on the edges, dirty in the hollows
function gilt(ctx) {
  const { THREE, TSL: T } = ctx;
  const m = new THREE.MeshPhysicalNodeMaterial();
  const occ = ao(T), k = curvature(T), P = T.positionWorld;
  const leaf = T.mx_worley_noise_float(P.mul(900)), seam = T.smoothstep(0.05, 0.0, T.abs(leaf.sub(0.5))).mul(0.15);    // the leaf's overlaps
  const rub = T.smoothstep(400, 1500, k).mul(T.smoothstep(0.55, 0.75, T.mx_fractal_noise_float(P.mul(220), 3, 2, 0.5).mul(0.5).add(0.5))).mul(T.smoothstep(0.5, 0.9, occ));
  const grime = T.float(1).sub(T.smoothstep(0.2, 0.9, occ));
  const gold = T.vec3(1.0, 0.71, 0.33).mul(T.float(0.9).sub(seam)).mul(T.mx_noise_float(P.mul(300)).mul(0.08).add(1));
  const bole = T.vec3(0.32, 0.075, 0.035);
  m.colorNode = T.mix(gold.mul(T.float(1).sub(grime.mul(0.55))), bole, rub);
  m.metalnessNode = T.float(1).sub(rub);
  m.roughnessNode = T.mix(T.float(0.2), T.float(0.42), grime).add(rub.mul(0.35)).add(T.mx_noise_float(P.mul(150)).mul(0.06));
  m.aoNode = occ;
  return m;
}

// ------------------------------------------------------------------ silk behind the fret: a red, a little faded, with a sheen
function silk(ctx) {
  const { THREE, TSL: T } = ctx;
  const m = new THREE.MeshPhysicalNodeMaterial();
  const P = T.positionWorld, fade = T.mx_fractal_noise_float(P.mul(25), 3, 2, 0.5).mul(0.12);
  const weave = T.sin(P.x.mul(Math.PI * 2 / 0.0004)).mul(T.sin(P.y.mul(Math.PI * 2 / 0.0004))).mul(T.float(1).sub(T.smoothstep(0.3, 1, T.fwidth(P.x).div(0.0004)))).mul(0.06);
  m.colorNode = T.vec3(0.30, 0.03, 0.035).mul(T.float(1).add(fade).add(weave));
  m.roughnessNode = T.float(0.62);
  m.sheen = 1; m.sheenColorNode = T.vec3(0.85, 0.35, 0.33); m.sheenRoughnessNode = T.float(0.35);
  m.aoNode = ao(T);
  return m;
}
