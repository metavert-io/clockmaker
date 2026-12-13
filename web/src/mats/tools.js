// The tools' materials: steel_tool, file_steel, iron, horn, gut,
// brass_worn. Everything is drawn from the geometry's own attributes (no textures):
//   _fa, _fb (vec3): the tool's frame through uv (clockwork:toolframe): along = dot(_fa, (u, v, 1)) metres along the tool,
//                    (not on the castings: iron places its machining marks in each face's own plane)
//                    across = dot(_fb, ...) metres across the face (round a half-round's back: the distance round it)
//   _cut (vec4): a file face's cut: pitch (m), kind (0 none, 1 single, 2 double), where the teeth start and end (along)
//   _marks (vec4, per corner): x edge (1 on bevel strips: edges that wear bright), y machined (1 on a casting's machined
//                faces), z wear (a casting's rounded edges and corners, clockwork:toolwear, from its curvature)
//   _ao (float): sky visibility (multiplies the indirect light)
//   _ga, _gb, _gc: a turned piece's frame per point (the gut string: along it, and round it)
// Fine detail (file teeth, grind marks, turning lines) bends the normal from an analytic height (metres) through the
// surface's screen derivatives (Mikkelsen's surface gradient, not normalised, so the slopes are true at any distance), and
// fades to its average roughness once it is finer than a pixel.

export default function (M) {
  M.add('steel_tool', ctx => steelTool(ctx));
  M.add('file_steel', ctx => fileSteel(ctx));
  M.add('iron', ctx => iron(ctx));
  M.add('horn', ctx => horn(ctx));
  M.add('gut', ctx => gut(ctx));
  M.add('brass_worn', ctx => brassWorn(ctx));
}

// ------------------------------------------------------------------ shared pieces
function common(T) {
  const uvw = T.vec3(T.uv(), 1);
  const frame = () => ({ along: T.dot(T.attribute('_fa', 'vec3'), uvw), across: T.dot(T.attribute('_fb', 'vec3'), uvw) });
  const ao = () => T.attribute('_ao', 'float');
  const marks = () => T.attribute('_marks', 'vec4');
  /** the view-space normal bent by a height h (m) whose screen derivatives are dhdx, dhdy (metres per pixel) */
  const bend = (dhdx, dhdy) => {
    const p = T.positionView, n = T.normalView, sx = p.dFdx(), sy = p.dFdy();
    const r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1);
    const grad = det.sign().mul(r1.mul(dhdx).add(r2.mul(dhdy)));
    return det.abs().mul(n).sub(grad).normalize();
  };
  /** a sawtooth groove field across lines at angle th (radians, to the tool's axis), pitch P, depth D: { h, ha, hc, fw } in
   *  metres and slopes along / across; the tooth's steep face toward +along (the file's point), k the back's share */
  const saw = (along, across, th, P, D, k, jitter) => {
    const ux = Math.sin(th), uy = -Math.cos(th);
    const s = along.mul(ux).add(across.mul(uy)).add(jitter ?? 0), q = s.div(P), t = q.fract();
    const back = t.lessThan(k);
    const h = T.select(back, t.div(k), T.float(1).sub(t).div(1 - k)).mul(D);
    const dhds = T.select(back, T.float(D).div(T.float(P).mul(k)), T.float(D).div(T.float(P).mul(k - 1)));
    return { h, ha: dhds.mul(ux), hc: dhds.mul(uy), fw: T.fwidth(q) };
  };
  return { uvw, frame, ao, marks, bend, saw };
}
const lampTerms = (T, U) => {
  const lampPos = U?.lampPos ?? T.vec3(-0.42, 1.255, 0.29), lampColor = U?.lampColor ?? T.vec3(1.0, 0.72, 0.42), lampPower = U?.lampPower ?? T.float(1);
  return { lampPos, lampColor, lampPower };
};

// ------------------------------------------------------------------ steel_tool: bright polished tool steel
// Fine grind marks along the blade (scratches slow along it, fast across), a little brighter and smoother on the worn edges,
// and here and there a speck of rust (more where the sky cannot reach: crevices, the undersides).
function steelTool({ THREE, TSL: T }) {
  const C = common(T), { along, across } = C.frame(), ao = C.ao(), edge = C.marks().x;
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.2 });
  const sA = across.mul(2600), sB = across.mul(780);
  const g1 = T.mx_noise_float(T.vec3(along.mul(26), sA, 1.7)), g2 = T.mx_noise_float(T.vec3(along.mul(7), sB, 4.1));
  const aa = T.float(1).sub(T.smoothstep(0.6, 1.6, T.fwidth(sA)));
  const grind = g1.mul(0.55).mul(aa).add(g2.mul(0.45));
  // rust specks: a few cells of a coarse cellular field, thresholded, more in occluded places
  const pl = T.positionLocal.mul(700), cell = T.mx_worley_noise_float(pl), pick = T.mx_noise_float(T.positionLocal.mul(160).add(7.3));
  const rust = T.float(1).sub(T.smoothstep(0.03, 0.08, cell)).mul(T.smoothstep(0.55, 0.7, pick.add(T.float(1).sub(ao).mul(0.35))));
  const steel = T.vec3(0.58, 0.585, 0.59), rustC = T.vec3(0.11, 0.04, 0.015);
  m.colorNode = T.mix(steel.mul(grind.mul(0.05).add(1)), rustC, rust.mul(0.85));
  m.metalnessNode = T.mix(T.float(1), T.float(0.15), rust);
  m.roughnessNode = T.mix(T.float(0.2).add(grind.mul(0.07)).add(T.float(1).sub(aa).mul(0.04)).sub(edge.mul(0.06)), T.float(0.85), rust).clamp(0.05, 1);
  // the scratches as relief: half a micron, along the blade
  const dh = grind.mul(4e-7);
  m.normalNode = C.bend(dh.dFdx().mul(aa), dh.dFdy().mul(aa));
  m.aoNode = ao;
  return m;
}

// ------------------------------------------------------------------ file_steel: the cut teeth
// Double cut on a hand file's faces (the overcut at 45 degrees, the upcut steeper the other way: rows of diamond points),
// single cut on its edge; each tooth a sawtooth with its steep face toward the point, a little irregular (hand-cut), old
// filings caught between them; the teeth stop raggedly short of the heel. Where a tooth is finer than a pixel the face is
// drawn as the teeth's average: greyer, rougher.
function fileSteel({ THREE, TSL: T }) {
  const C = common(T), { along, across } = C.frame(), ao = C.ao(), cut = T.attribute('_cut', 'vec4'), edge = C.marks().x;
  const P = cut.x.max(0.0001), kind = cut.y;
  const jit = T.mx_noise_float(T.vec3(along.mul(300), across.mul(40), 2.2)).mul(P.mul(0.12));
  const over = C.saw(along, across, Math.PI / 4, P, P.mul(0.22), 0.78, jit);
  const up = C.saw(along, across, -1.25, P.mul(0.86), P.mul(0.2), 0.75, jit.mul(0.6));
  const single = C.saw(along, across, 1.15, P, P.mul(0.2), 0.8, jit);
  const dbl = over.h.lessThan(up.h);
  // double cut: the lower of the two (both grooves cut away); single cut: one
  const isD = kind.greaterThan(1.5), isS = kind.greaterThan(0.5).and(kind.lessThan(1.5));
  const h = T.select(isD, T.select(dbl, over.h, up.h), single.h);
  const ha = T.select(isD, T.select(dbl, over.ha, up.ha), single.ha), hc = T.select(isD, T.select(dbl, over.hc, up.hc), single.hc);
  const fw = T.select(isD, over.fw.max(up.fw), single.fw);
  // where the teeth are: on cut faces, from a ragged start to the point
  const start = cut.z.add(T.mx_noise_float(T.vec3(across.mul(900), 1.3, 0.5)).mul(0.0007));
  const on = T.select(isD.or(isS), T.float(1), T.float(0)).mul(T.smoothstep(start, start.add(0.0004), along)).mul(T.float(1).sub(T.smoothstep(cut.w.sub(0.0002), cut.w, along)));
  const aa = T.float(1).sub(T.smoothstep(0.25, 0.7, fw)).mul(on);
  const D = P.mul(0.22), hn = h.div(D).clamp(0, 1);
  // colour: dark hardened steel; crests rubbed bright, valleys holding filings (brass and steel dust)
  const steel = T.vec3(0.34, 0.345, 0.35), crest = T.vec3(0.55, 0.555, 0.56), filings = T.vec3(0.36, 0.3, 0.2);
  const dust = T.smoothstep(0.35, 0.75, T.mx_noise_float(T.vec3(along.mul(140), across.mul(140), 6.1)).add(T.float(1).sub(ao).mul(0.6)));
  const teethC = T.mix(T.mix(steel.mul(0.7), filings, dust.mul(0.55)), crest, hn.pow(2.2));
  const avgC = T.mix(steel.mul(0.85), filings, dust.mul(0.25));
  const plain = T.vec3(0.3, 0.3, 0.31);                              // the tang and shoulder: dark, ground smooth
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.45 });
  m.colorNode = T.mix(plain, T.mix(avgC, teethC, aa), on).mul(T.float(1).add(edge.mul(0.15)));
  m.roughnessNode = T.mix(T.float(0.34).sub(edge.mul(0.06)), T.mix(T.float(0.6), T.mix(T.float(0.62), T.float(0.3), hn), aa), on);
  // the teeth's relief: slopes along and across, through the screen derivatives of along and across
  const dAx = along.dFdx(), dAy = along.dFdy(), dCx = across.dFdx(), dCy = across.dFdy();
  m.normalNode = C.bend(ha.mul(dAx).add(hc.mul(dCx)).mul(aa), ha.mul(dAy).add(hc.mul(dCy)).mul(aa));
  m.aoNode = ao.mul(T.mix(T.float(1), T.mix(T.float(0.75), T.float(1), hn), aa));
  return m;
}

// ------------------------------------------------------------------ iron: old cast iron
// Dull and dark where it was cast (sand-cast grain, old black finish), bright grey where it was machined (fly-cutter arcs),
// worn bright on its edges, a little rust in the crevices.
function iron({ THREE, TSL: T }) {
  // (castings carry no frame: a machined face is a plane square to an axis of the part, so its own two other coordinates
  // place the fly-cutter's arcs)
  const C = common(T), ao = C.ao(), mk = C.marks(), mach = mk.y, nl = T.normalLocal.abs(), p0 = T.positionLocal;
  const along = T.select(nl.x.greaterThan(nl.y.max(nl.z)), p0.z, p0.x), across = T.select(nl.y.greaterThan(nl.x.max(nl.z)), p0.z, p0.y);
  const edge = mk.x.max(mk.z);   // machined edges (bevels) and the cast surface's rounded edges
  const pl = T.positionLocal;
  // sand-cast grain: millimetre pits and lumps (a height in metres: 30 microns)
  const sand = T.mx_noise_float(pl.mul(1100)).mul(0.6).add(T.mx_noise_float(pl.mul(380)).mul(0.4));
  const blot = T.mx_noise_float(pl.mul(60).add(3.1));
  const cast = T.vec3(0.16, 0.152, 0.142).mul(blot.mul(0.25).add(1));
  // machined faces: fly-cutter arcs (circles of a cutter swung a few centimetres off), fine and bright
  const arcs = T.vec2(along.sub(0.03), across.add(0.025)).length().div(0.00022), aaArc = T.float(1).sub(T.smoothstep(0.5, 1.2, T.fwidth(arcs)));
  const ring = arcs.fract().sub(0.5).abs().mul(2).mul(aaArc);
  const machC = T.vec3(0.44, 0.44, 0.43).mul(ring.mul(0.06).add(0.97));
  // wear: edges, broken up so it reads as rubbing, not as a line
  const wearN = T.mx_noise_float(pl.mul(420).add(9.7)).mul(0.5).add(0.5);
  const worn = edge.mul(T.smoothstep(0.25, 0.6, wearN)).clamp(0, 1);
  const rust = T.smoothstep(0.55, 0.8, T.float(1).sub(ao).add(T.mx_noise_float(pl.mul(150).add(1.7)).mul(0.35))).mul(T.float(1).sub(mach)).mul(0.6);
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0.6, roughness: 0.7 });
  const wornC = T.vec3(0.38, 0.375, 0.37);
  m.colorNode = T.mix(T.mix(T.mix(cast, machC, mach), wornC, worn.mul(T.float(1).sub(mach))), T.vec3(0.16, 0.07, 0.03), rust);
  m.metalnessNode = T.mix(T.mix(T.float(0.3), T.float(1), mach.max(worn)), T.float(0.2), rust);
  m.roughnessNode = T.mix(T.mix(T.float(0.72).add(sand.mul(0.08)), T.float(0.3).add(ring.mul(0.05)), mach), T.float(0.38), worn.mul(T.float(1).sub(mach))).add(rust.mul(0.2)).clamp(0.05, 1);
  const hs = sand.mul(3e-5).mul(T.float(1).sub(mach)).mul(T.float(1).sub(worn.mul(0.7)));
  m.normalNode = C.bend(hs.dFdx(), hs.dFdy());
  m.aoNode = ao;
  return m;
}

// ------------------------------------------------------------------ horn: the eyeglass's turned body
// Translucent dark horn: near-black with amber streaks along the grain (the barrel's axis), polished (a clear coat); lamp
// light coming through the thin wall glows amber.
function horn({ THREE, TSL: T, U }) {
  // the barrel's own axis is its local y (it stands on its eye end; its node turns with it when picked up): streaks follow
  // the angle round it, continuous across the unwrap's seams
  const C = common(T), ao = C.ao(), { lampPos, lampColor, lampPower } = lampTerms(T, U), pl = T.positionLocal;
  const along = pl.y, round = T.atan(pl.z, pl.x), ring = T.vec2(T.cos(round), T.sin(round));
  const streak = T.mx_noise_float(T.vec3(ring.mul(9), along.mul(40))).mul(0.6).add(T.mx_noise_float(T.vec3(ring.mul(2.2), along.mul(9).add(5.5))).mul(0.4));
  const amber = T.smoothstep(-0.1, 0.55, streak);
  const dark = T.vec3(0.028, 0.017, 0.01), light = T.vec3(0.3, 0.15, 0.045);
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  m.colorNode = T.mix(dark, light, amber.mul(0.75));
  // light through the wall: from the lamp, on the side facing away from it
  const L = lampPos.sub(T.positionWorld).normalize(), back = T.normalWorld.negate().dot(L).max(0);
  m.emissiveNode = T.vec3(0.9, 0.42, 0.1).mul(lampColor).mul(lampPower).mul(back.pow(1.5)).mul(amber.mul(0.7).add(0.3)).mul(0.05).mul(ao);
  m.aoNode = ao;
  return m;
}

// ------------------------------------------------------------------ gut: the bow's string
// Twisted gut: honey-coloured, a little translucent and glossy, its strands laid in a helix.
function gut({ THREE, TSL: T }) {
  const ao = T.attribute('_ao', 'float'), along = T.attribute('_ga', 'vec3').z, a = T.attribute('_gb', 'vec3').z, b = T.attribute('_gc', 'vec3').z;
  const round = T.atan(b, a).div(Math.PI * 2);
  const lay = along.div(0.0016).add(round.mul(3)).fract(), aa = T.float(1).sub(T.smoothstep(0.3, 0.8, T.fwidth(along.div(0.0016))));
  const strand = T.smoothstep(0.65, 1.0, lay.sub(0.5).abs().mul(2)).mul(aa);
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.25, sheen: 0.3 });
  m.colorNode = T.mix(T.vec3(0.55, 0.38, 0.17), T.vec3(0.3, 0.19, 0.08), strand.mul(0.6));
  m.roughnessNode = T.float(0.33).add(strand.mul(0.2));
  m.aoNode = ao;
  return m;
}

// ------------------------------------------------------------------ brass_worn: old tool brass
// Yellow brass with its turning lines round the axis, tarnished brown-olive in patches and where the sky cannot reach,
// rubbed bright on the edges and the high spots by hands.
function brassWorn({ THREE, TSL: T }) {
  const C = common(T), { along, across } = C.frame(), ao = C.ao(), edge = C.marks().x, pl = T.positionLocal;
  const turn = along.div(0.00005), aa = T.float(1).sub(T.smoothstep(0.4, 1.2, T.fwidth(turn)));
  const lines = T.mx_noise_float(T.vec3(turn.mul(0.08), across.mul(30), 1.1)).mul(aa);
  const patch = T.mx_noise_float(pl.mul(180).add(4.4)).mul(0.6).add(T.mx_noise_float(pl.mul(700)).mul(0.4));
  const tarnish = T.smoothstep(0.05, 0.75, patch.mul(0.7).add(T.float(1).sub(ao).mul(0.9))).mul(T.float(1).sub(edge.mul(0.8)));
  const brass = T.vec3(0.78, 0.57, 0.27), dull = T.vec3(0.34, 0.25, 0.11);
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.3 });
  m.colorNode = T.mix(brass.mul(lines.mul(0.04).add(1)), dull, tarnish.mul(0.55));
  m.roughnessNode = T.float(0.24).add(lines.mul(0.05)).add(tarnish.mul(0.28)).sub(edge.mul(0.06)).clamp(0.05, 1);
  const dh = lines.mul(3e-7);
  m.normalNode = C.bend(dh.dFdx(), dh.dFdy());
  m.aoNode = ao;
  return m;
}
