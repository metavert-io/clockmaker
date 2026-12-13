// The clockmaker's hand tools: files (a hand file, a half-round, needle files), screwdrivers, the eyeglass, tweezers, loose
// blued screws and the bow. Each is modelled in its own frame (its long axis along +x, the origin where the blade meets the
// handle) and placed by a pose; each piece (steel blade, wooden handle, brass ferrule) goes through the hard-surface pipeline
// on its own (tools_lib.ts: piece), because each material wants its own bevel.
import { poseMatrix, buildFaces, frameFaces, stamp, turned, V, PRIM } from './tools_lib.ts';

// ------------------------------------------------------------------ files
// Sections of a file's blade, by kind: a closed polygon in (y, z) (y up from the face, z across) with a cut per edge:
// [pitch (m), kind (0 none, 1 single cut, 2 double cut)]. hw: half width, ht: half thickness (the round back's height for
// a half-round, the radius for a round file).
export function fileSection(kind: string, hw: number, ht: number, cutD: number[], cutS: number[]) {
  const none = [0, 0];
  if (kind === 'hand') return { pts: [[ht, -hw], [ht, hw], [-ht, hw], [-ht, -hw]], cuts: [cutD, cutS, cutD, none] };   // top, +z edge (single cut), bottom, safe edge
  if (kind === 'flat') return { pts: [[ht, -hw], [ht, hw], [-ht, hw], [-ht, -hw]], cuts: [cutD, cutS, cutD, cutS] };
  if (kind === 'half') {
    // flat face down (y = -ht/2... the section's flat at y = -h/2), the round back an arc of a circle through the edges
    const h = ht, R = (hw * hw + h * h) / (2 * h), a0 = Math.asin(hw / R), n = 12, pts = [], cuts = [];
    for (let k = 0; k <= n; k++) { const a = -a0 + (2 * a0 * k) / n; pts.push([-h / 2 + R * Math.cos(a) - (R - h), R * Math.sin(a)]); }
    for (let k = 0; k < n; k++) cuts.push(cutD);
    cuts.push(cutD);                                   // the flat face (from the last arc point back to the first)
    return { pts: pts.reverse(), cuts };
  }
  if (kind === 'three') {
    const r = hw / Math.cos(Math.PI / 6), pts = [0, 1, 2].map(k => { const a = (k * 2 * Math.PI) / 3; return [r * Math.cos(a) - r / 4, r * Math.sin(a)]; });   // an apex up, the base face down
    return { pts, cuts: [cutD, cutD, cutD] };
  }
  if (kind === 'round') {
    const n = 16, pts = [], cuts = [];
    for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; pts.push([ht * Math.cos(a), ht * Math.sin(a)]); cuts.push(cutS); }
    return { pts, cuts };
  }
  throw new Error(`file kind ${kind}?`);
}

/** A closed loft of sections along +x: stations [{ x, s: { pts: [[y, z], ...], cuts } }] (all with the same number of
 *  points, counter-clockwise seen from +x). Faces get `cutk` = the section edge's cut ([pitch, kind]). */
export function loftSections(kit, stations, mat) {
  const m = kit.mesh(), I = stations.map(st => st.s.pts.map(([y, z]) => m.vert([st.x, y, z]))), n = I[0].length;
  for (let k = 0; k + 1 < I.length; k++) for (let e = 0; e < n; e++) {
    const a = I[k][e], b = I[k][(e + 1) % n], c = I[k + 1][(e + 1) % n], d = I[k + 1][e];
    m.face([a, b, c, d], mat); m.F[m.F.length - 1].cutk = stations[k + 1].s.cuts[e] ?? [0, 0];
  }
  m.face([...I[0]].reverse(), mat); m.face([...I[I.length - 1]], mat);
  return m.outward();
}

// The steel of a file: tang, shoulder and blade. Spec (params.f): kind, L (blade length from the shoulder), hw (half width),
// ht (half thickness; a half-round's whole thickness; a round file's radius), tipW, tipT (fractions at the tip), taperFrom
// (fraction of L where the taper starts), tangL, tangW, cutD, cutS (pitch m), teeth0 (where the teeth start, m from the
// shoulder). Every station has the blade's own section kind (scaled), so the loft never twists.
export const fileBlade = ({ kit, params: p }) => {
  const f = p.f, { curve } = kit, n = 22, st = [];
  const cutD = [f.cutD, 2], cutS = [f.cutS, 1], sec = (x, hw, ht) => fileSection(f.kind, hw, ht, x > f.teeth0 ? cutD : [0, 0], x > f.teeth0 ? cutS : [0, 0]);
  // tang (tapered), then a concave shoulder up to the blade's full section
  const tw = f.tangW / 2, tt = Math.min(f.ht, tw * (f.kind === 'round' || f.kind === 'three' ? 1 : 0.62));
  const xs = [-f.tangL, -f.tangL * 0.6, -0.003, -0.0015, -0.0006, 0.0003, 0.0013, 0.0026];
  const wk = [0.42, 0.75, 1.0, 1.12, 1.45, 2.0, 2.5, 2.7], tk = [0.55, 0.8, 1.0, 1.04, 1.12, 1.22, 1.3, 1.3];
  for (let k = 0; k < xs.length; k++) st.push({ x: xs[k], s: sec(xs[k], Math.min(f.hw, tw * wk[k]), Math.min(f.ht, tt * tk[k])) });
  // the blade: full section, then the taper toward the point (width and thickness), the tip squared off
  const wAt = curve([0, f.taperFrom, 1], [1, 1, f.tipW]), tAt = curve([0, f.taperFrom, 1], [1, 1, f.tipT]);
  for (let k = 0; k <= n; k++) {
    const u = 0.004 / f.L + (1 - 0.004 / f.L) * (k / n), x = u * f.L;
    st.push({ x, s: sec(x, f.hw * wAt(u), f.ht * tAt(u)) });
  }
  const m = loftSections(kit, st, 'file_steel');
  for (const fc of m.F) fc.cut = fc.cutk && fc.cutk[1] ? [fc.cutk[0], fc.cutk[1], f.teeth0, f.L] : [0, 0, 0, 0];
  const M = poseMatrix(kit, p.pose);
  frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};

// A turned wooden handle round -x from just behind the shoulder: params.h: { L, rMax, rSeat (under the ferrule), fL (ferrule
// length), rEnd, at (where it is widest, fraction), gap }, flutes (count, depth) optional.
export const handleProfile = h => {
  const pts = [], x0 = -h.gap, x1 = x0 - h.fL;
  pts.push([0, x0], [h.rSeat, x0], [h.rSeat, x1 - 0.0004]);
  const N = 18;
  for (let k = 0; k <= N; k++) {
    const t = k / N, x = x1 - 0.0004 - t * (h.L - h.fL - 0.0004);
    // from just over the ferrule, swelling to rMax at `at`, then closing round to the end
    const swell = t < h.at ? h.rCollar + (h.rMax - h.rCollar) * Math.sin((t / h.at) * Math.PI / 2) ** 1.4 : h.rMax - (h.rMax - h.rEnd) * ((t - h.at) / (1 - h.at)) ** 1.8;
    pts.push([swell, x]);
  }
  const xe = x0 - h.L, re = h.rEnd;
  if (h.flat) { pts.push([0, xe]); return pts; }   // a flat end (a swivel top sits on it)
  for (let k = 1; k <= 5; k++) { const a = (k / 6) * Math.PI / 2; pts.push([re * Math.cos(a), xe - re * 0.55 * Math.sin(a)]); }
  pts.push([0, xe - re * 0.55]);
  return pts;
};
export const fileHandle = ({ kit, params: p }) => {
  const h = p.h, m = turned(kit, handleProfile(h), 28, 'wood_handle');
  if (h.flutes) {   // shallow flutes along the grip (between the collar and the end)
    const x0 = -h.gap - h.fL - 0.004, x1 = -h.gap - h.L + h.rEnd;
    m.warp(q => { const r = Math.hypot(q[1], q[2]); if (r < 1e-6 || q[0] > x0 || q[0] < x1) return q; const a = Math.atan2(q[2], q[1]), w = Math.sin(Math.PI * (q[0] - x0) / (x1 - x0)), k = 1 - h.flutes[1] * w * Math.max(0, Math.cos(a * h.flutes[0])) ** 2; return [q[0], q[1] * k, q[2] * k]; });
  }
  const M = poseMatrix(kit, p.pose);
  frameFaces(kit, m, M, p.seed ?? 0, [1, 0, 0], true);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};
export const fileFerrule = ({ kit, params: p }) => {
  const h = p.h, x0 = -h.gap + 0.0001, x1 = x0 - h.fL - 0.0001, ri = h.rSeat - 0.00005, ro = h.rFerrule;
  const m = turned(kit, [[ri, x0], [ro, x0], [ro, x1], [ri, x1], [ri, x0]], 32, 'brass_worn');
  const M = poseMatrix(kit, p.pose);
  frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};

// ------------------------------------------------------------------ screwdrivers
// A round blade (params.s: r, L exposed, tang into the handle, grindL, tipT half thickness at the tip, mat) whose tip is
// ground flat by two slabs (the cutter: its faces become the ground flats, bright steel even on a blued blade); a collar
// where it enters the ferrule.
export const sdBlade = ({ kit, params: p }) => {
  const s = p.s, r = s.r, m = turned(kit, [[0, -s.tang], [r * 0.9, -s.tang], [r, -s.tang + 0.0008], [r, -0.0015], [r * 1.45, -0.0012], [r * 1.5, -0.0004], [r * 1.35, 0.0006], [r, 0.0016], [r, s.L], [0, s.L]], 20, s.mat);
  const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};
export const sdGrind = ({ kit, params: p }) => {
  const s = p.s, r = s.r, m = kit.mesh(), a = Math.atan((r - s.tipT) / s.grindL);
  for (const sg of [1, -1]) {
    // a slab whose lower face is the plane y = sg * (tipT + (L - x) tan a), reaching well past the rod
    const x0 = s.L - s.grindL * 1.6, x1 = s.L + 0.002, y = x => sg * (s.tipT + (s.L - x) * Math.tan(a)), h = sg * 0.004, w = r * 2.5;
    const c = [[x0, y(x0), -w], [x1, y(x1), -w], [x1, y(x1), w], [x0, y(x0), w], [x0, y(x0) + h, -w], [x1, y(x1) + h, -w], [x1, y(x1) + h, w], [x0, y(x0) + h, w]];
    const b = kit.mesh(), I = c.map(q => b.vert(q));
    [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(f => b.face(f.map(k => I[k]), 'steel_tool'));
    m.add(b.outward());
  }
  const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};
// the swivel top: a short neck and a domed cap turned on the handle's flat end (it spins under the fingertip)
export const sdSwivel = ({ kit, params: p }) => {
  const h = p.h, x0 = -h.gap - h.L, R = h.swivel.r, T = h.swivel.t;
  const m = turned(kit, [[0, x0 + 0.0002], [R * 0.55, x0 + 0.0002], [R * 0.55, x0 - 0.0007], [R, x0 - 0.0009], [R, x0 - T * 0.55], [R * 0.93, x0 - T * 0.78], [R * 0.7, x0 - T * 0.94], [R * 0.35, x0 - T], [0, x0 - T]], 28, h.swivel.mat);
  const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};

// ------------------------------------------------------------------ the eyeglass (loupe): a turned horn barrel and its lens
// Modelled round +x from the eye end (x = 0) to the lens end (x = 0.026); stood on the eye end by its pose.
const MM = 0.001;
export const loupeBody = ({ kit, params: p }) => {
  const prof = [[17.8, 0], [18.9, 0.3], [19.5, 1.2], [19.4, 2.4], [18.7, 3.2], [18.3, 4.5], [15.2, 22.0], [15.45, 23.2], [15.15, 25.2], [14.3, 26.0],
    [11.6, 26.0], [11.6, 25.5], [12.75, 25.5], [12.75, 23.15], [11.9, 23.15], [11.9, 22.6], [13.6, 21.0], [16.6, 4.0], [17.0, 0], [17.8, 0]].map(([r, x]) => [r * MM, x * MM]);
  const m = turned(kit, prof, 48, 'horn');
  const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};
export const loupeLens = ({ kit, params: p }) => {
  const re = 12.6, prof = [];
  const cap = (x0, sag, up) => { const R = (re * re + sag * sag) / (2 * sag); return r => x0 + (up ? 1 : -1) * (sag - (R - Math.sqrt(R * R - r * r))); };
  const top = cap(25.3, 0.8, true), bot = cap(23.3, 0.8, false), n = 8;
  for (let k = 0; k <= n; k++) { const r = re * k / n; prof.push([r, bot(r)]); }
  for (let k = n; k >= 0; k--) { const r = re * k / n; prof.push([r, top(r)]); }
  const m = turned(kit, prof.map(([r, x]) => [r * MM, x * MM]), 48, 'glass');
  const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0);
  return buildFaces(m.xf(M).part(p.part), PRIM);
};

// ------------------------------------------------------------------ tweezers: two sprung blades joined at the back
// Along +x from the joined end (x = 0) to the tips (x = L); blades apart in y (gap), flat faces up and down.
export const tweezerSpec = { L: 0.12, t: 0.0009, tipT: 0.0005, gap: 0.0062, tipGap: 0.0042, join: 0.013 };
const twHalfW = (x, L) => { const u = x / L; return u < 0.035 ? 0.0028 + (0.0033 - 0.0028) * Math.sin((u / 0.035) * Math.PI / 2) : u < 0.62 ? 0.0033 - 0.0004 * (u - 0.035) / 0.585 : 0.0029 - 0.0024 * ((u - 0.62) / 0.38) ** 1.35; };
export function tweezerGap(x, T = tweezerSpec) { const u = (x - T.join) / 0.03, k = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); return k * (T.gap + (T.tipGap - T.gap) * Math.max(0, (x - 0.07) / (T.L - 0.07)) ** 1.5); }
// the joined back (both blades' thickness, rounded in plan at the end), and the two blades (joined to it by the pipeline's union)
export const tweezerBack = ({ kit, params: p }) => {
  const T = p.T;
  return place(kit, p, loftRectLocal(kit, [0, 0.0006, 0.0015, 0.003, 0.006, 0.01, T.join + 0.004].map(x => ({ x, w: x === 0 ? 0.0018 : twHalfW(x, T.L), t: T.t, y: 0 })), 'steel_tool'));
};
export const tweezerBlades = ({ kit, params: p }) => {
  const T = p.T, m = kit.mesh(), xs = [];
  for (let k = 0; k <= 40; k++) xs.push(T.L * (k / 40) ** 0.9);
  for (const sg of [1, -1]) {
    const st = xs.filter(x => x >= T.join - 0.001).map(x => { const tt = T.t + (T.tipT - T.t) * Math.max(0, (x - 0.08) / (T.L - 0.08)); return { x, w: Math.max(0.00022, twHalfW(x, T.L)), t: tt / 2, y: sg * (T.t / 2 + tweezerGap(x, T) / 2) }; });
    m.add(loftRectLocal(kit, st, 'steel_tool'));
  }
  return place(kit, p, m);
};
function loftRectLocal(kit, stations, mat) {
  const m = kit.mesh(), I = stations.map(s => [[s.x, s.y + s.t, -s.w], [s.x, s.y + s.t, s.w], [s.x, s.y - s.t, s.w], [s.x, s.y - s.t, -s.w]].map(q => m.vert(q)));
  for (let k = 0; k + 1 < I.length; k++) for (let sd = 0; sd < 4; sd++) m.face([I[k][sd], I[k + 1][sd], I[k + 1][(sd + 1) % 4], I[k][(sd + 1) % 4]], mat);
  m.face([...I[0]], mat); m.face([...I[I.length - 1]].reverse(), mat);
  return m.outward();
}
function place(kit, p, m, fixed = false) { const M = poseMatrix(kit, p.pose); frameFaces(kit, m, M, p.seed ?? 0, [1, 0, 0], fixed); return buildFaces(m.xf(M).part(p.part), PRIM); }

// ------------------------------------------------------------------ clock screws: cheese head, slot (boolean), rolled thread
// Along +x: the head from x = -h to 0 (its domed top toward -x), the shank from 0 to L with a 60-degree thread.
export const screwSpec = { R: 0.0023, h: 0.0017, dome: 0.00035, r: 0.00098, pitch: 0.4 * MM, depth: 0.00024, L: 0.0068, slotW: 0.00058, slotD: 0.0008 };
export const screwHead = ({ kit, params: p }) => {
  const S = p.S, R = S.R, h = S.h, prof = [[0, 0.0004], [R * 0.5, 0.0004], [R * 0.5, 0], [R, 0], [R, -h + S.dome * 0.6]];
  for (let k = 1; k <= 6; k++) { const a = k / 6; prof.push([R * (1 - 0.18 * a * a), -h + S.dome * 0.6 - S.dome * Math.sin(a * Math.PI / 2) * 1.0]); }
  prof.push([0, -h - S.dome * 0.45]);
  return place(kit, p, turned(kit, prof, 36, 'steel_blued'));
};
export const screwShank = ({ kit, params: p }) => {
  const S = p.S, n = 18, m = kit.mesh(), x0 = -0.0003, rows = Math.round((S.L - x0) / (S.pitch / 8));
  const core = S.r - S.depth;
  const prof = f => { const t = f - Math.floor(f); return t < 0.125 ? 1 : t < 0.5 ? 1 - (t - 0.125) / 0.375 : t < 0.625 ? 0 : (t - 0.625) / 0.375; };   // crest flat, flank, root flat, flank
  const I = [];
  for (let i = 0; i <= rows; i++) {
    const x = x0 + (S.L - x0) * i / rows, ring = [];
    for (let j = 0; j < n; j++) {
      const a = 2 * Math.PI * j / n, f = x / S.pitch - a / (2 * Math.PI);
      let r = core + S.depth * prof(f);
      r = Math.min(r, core * 0.62 + (S.L - x) * 1.0 + 0.00002);   // the end chamfered at 45 degrees
      ring.push(m.vert([x, r * Math.cos(a), r * Math.sin(a)]));
    }
    I.push(ring);
  }
  m.quads(I, 'steel_blued', { wrap: true });
  const c0 = m.vert([x0, 0, 0]), c1 = m.vert([S.L, 0, 0]);
  m.quads([new Array(n).fill(c0), I[0]], 'steel_blued', { wrap: true }); m.quads([I[rows], new Array(n).fill(c1)], 'steel_blued', { wrap: true });
  m.outward(); m.tag('thread', 1);
  return place(kit, p, m);
};
export const screwSlot = ({ kit, params: p }) => {
  const S = p.S, b = kit.mesh(), x0 = -S.h - S.dome - 0.001, x1 = -S.h - S.dome + S.slotD, w = S.slotW / 2, L = S.R * 1.4;
  const c = [[x0, -L, -w], [x1, -L, -w], [x1, L, -w], [x0, L, -w], [x0, -L, w], [x1, -L, w], [x1, L, w], [x0, L, w]], I = c.map(q => b.vert(q));
  [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]].forEach(f => b.face(f.map(k => I[k]), 'steel_blued'));
  return place(kit, p, b.outward());
};

// ------------------------------------------------------------------ the bow: a cane stick bent by its gut string, a handle
// Along +x from the handle end (x = 0) to the tip (x = L); the stick bows toward -z (sagitta), the string runs straight.
export const bowSpec = { L: 0.3, sag: 0.024, r0: 0.0032, r1: 0.0019, string: 0.00042, handle: 0.075 };
const bowAt = (B, u) => [B.L * u, 0, -B.sag * 4 * u * (1 - u)];
export const bowStick = ({ kit, params: p }) => {
  const B = p.B, path = [], rad = [];
  for (let k = 0; k <= 30; k++) { const u = k / 30; path.push(bowAt(B, u)); rad.push((B.r0 + (B.r1 - B.r0) * u) * (u > 0.985 ? 0.8 : 1)); }
  return place(kit, p, kit.tube(path, rad, { sides: 14, mat: 'wood_handle' }), true);
};
export const bowHandle = ({ kit, params: p }) => {
  const B = p.B, hl = B.handle, prof = [[0, -0.008], [0.0042, -0.0078], [0.0056, -0.006], [0.0062, 0.0], [0.0066, hl * 0.4], [0.0058, hl * 0.85], [0.0046, hl], [0.0038, hl + 0.0015], [0, hl + 0.0015]];
  const m = turned(kit, prof, 24, 'wood_handle');
  // the handle follows the stick's bend a little: turn it to the stick's direction at its end
  return place(kit, p, m.rot('y', Math.atan2(B.sag * 4, B.L) * 180 / Math.PI * 0.5), true);
};
export const bowString = ({ kit, params: p }) => {
  // straight between the stick's ends (its ends buried in the stick, as if through holes)
  const B = p.B, a = bowAt(B, 0.035), b = bowAt(B, 0.975), path = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; path.push([a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t]); }
  return place(kit, p, kit.tube(path, B.string, { sides: 8, mat: 'gut' }), true);
};

// the tweezers' grip: shallow V grooves across the outside of each blade where the fingers hold it (cut by boolean)
export const tweezerGrip = ({ kit, params: p }) => {
  const T = p.T, m = kit.mesh(), d = 0.00016, w = 0.00042, x0 = 0.034, x1 = 0.064, pitch = 0.0013;
  for (const sg of [1, -1]) for (let x = x0; x <= x1 + 1e-9; x += pitch) {
    const yc = sg * (T.t / 2 + tweezerGap(x, T) / 2 + T.t / 2), apex = yc - sg * d, out = yc + sg * 0.001, z = 0.006;
    // a prism along z: its V apex inside the blade's outer face, its back well outside
    const tri = [[x, apex], [x + w, out], [x - w, out]], I = [];
    for (const zz of [-z, z]) I.push(tri.map(([a, b]) => m.vert([a, b, zz])));
    m.face([I[0][0], I[0][1], I[0][2]], 'steel_tool'); m.face([I[1][2], I[1][1], I[1][0]], 'steel_tool');
    for (let k = 0; k < 3; k++) m.face([I[0][k], I[1][k], I[1][(k + 1) % 3], I[0][(k + 1) % 3]], 'steel_tool');
  }
  // each prism closed on its own: turn the whole set to face outward shell by shell
  const shells = [], per = 5; for (let s = 0; s < m.F.length / per; s++) shells.push(s);
  const out = kit.mesh();
  for (const s of shells) { const one = kit.mesh(); const F = m.F.slice(s * per, s * per + per); const map = new Map(); for (const f of F) one.face(f.v.map(i => { if (!map.has(i)) map.set(i, one.vert(m.P[i])); return map.get(i); }), f.mat); out.add(one.outward()); }
  return place(kit, p, out);
};
