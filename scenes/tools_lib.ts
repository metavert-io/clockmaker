// The tools' shared modelling code: the hard-surface pipeline every part goes through (model -> boolean -> bevel ->
// uv -> frame), placing things on the bench, and small shape helpers used by the bench, the vice, the turns and the hand
// tools. The model code runs inside `generate` (it is called directly, so these helpers are in scope); every generate gets
// this folder's tools*/bench* sources' hash in its params, so editing a helper re-cooks what uses it.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as L from './layout.ts';

const HERE = dirname(new URL(import.meta.url).pathname);
/** A hash of the model code a generate calls (this file and the module given), put in its params: editing either re-cooks it. */
export const libHash = (...files: string[]) => createHash('sha1').update(['tools_lib.ts', ...files].map(f => readFileSync(join(HERE, f), 'utf8')).join('\n')).digest('hex').slice(0, 12);
export const LIB = libHash();
export const LIB_HAND = libHash('tools_hand.ts'), LIB_VICE = libHash('tools_vice.ts'), LIB_BENCH = libHash('bench.ts');
void readdirSync;
export { L };

export const TOP = L.BENCH.top;                       // the bench top's surface
export const MAT_TOP = L.BENCH.top + L.ON_BENCH.mat.thick;   // the leather mat's surface

// ------------------------------------------------------------------ vectors and matrices (plain, for model code)
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

/** A pose: where a thing's local origin goes ([x, y, z]), turned by yaw about y (radians, x toward -z), then the
 *  local tilt (about local z, radians: + lifts the +x end), roll (about local x) first. Returns a row-major 4x4 matrix. */
export function poseMatrix(kit, pose) {
  const { M4 } = kit, p = pose.p ?? [0, 0, 0];
  let M = M4.translate(p[0], p[1], p[2]);
  if (pose.yaw) M = M4.mul(M, M4.rotate('y', pose.yaw));
  if (pose.tilt) M = M4.mul(M, M4.rotate('z', pose.tilt));
  if (pose.roll) M = M4.mul(M, M4.rotate('x', pose.roll));
  if (pose.pitch) M = M4.mul(M, M4.rotate('x', pose.pitch));
  return M;
}

/** Build a kit mesh for the pipeline: no uvs (the uv op makes them), no normals (bevel writes corner normals), plus prim
 *  attributes taken from each face's own fields (face.cut, face.gaxis ...) with defaults; faces keep mat and part. */
export function buildFaces(m, prim: Record<string, { size: number, def: number[] }> = {}) {
  const out: any = m.build({ uvs: false, normals: false });
  for (const [name, { size, def }] of Object.entries(prim)) {
    const d = new Float32Array(m.F.length * size);
    m.F.forEach((f, k) => { const v = f[name] ?? def; for (let c = 0; c < size; c++) d[k * size + c] = Array.isArray(v) ? v[c] : v; });
    out.primAttribs[name] = { type: size === 1 ? 'f32' : `f32x${size}`, data: d };
  }
  return out;
}
/** m.add(o) keeping each face's own fields (kit's add copies only mat, part and uv): a board's grain frame and seed. */
export function addKeep(m, o, M = null) {
  const n0 = m.F.length; m.add(o, M);
  for (let k = 0; k < o.F.length; k++) { const src = o.F[k], dst = m.F[n0 + k]; for (const key of Object.keys(src)) if (!(key in dst)) dst[key] = src[key]; }
  return m;
}
/** Set a field on every face of a mesh (from face index `from` on): e.g. stamp(m, 'cut', [pitch, kind, a0, a1]). */
export function stamp(m, name, value, from = 0) { for (let k = from; k < m.F.length; k++) m.F[k][name] = value; return m; }

/** A closed loft of rectangular sections along local +x: stations [{ x, w (half width, z), t (half thickness, y), y? (centre),
 *  z? (centre) }]. Faces carry `side`: 0 top (+y), 1 +z edge, 2 bottom, 3 -z edge, 4 end caps; and `station` (k). */
export function loftRect(kit, stations, mat) {
  const m = kit.mesh(), I = stations.map(s => {
    const yc = s.y ?? 0, zc = s.z ?? 0;
    return [[s.x, yc + s.t, zc - s.w], [s.x, yc + s.t, zc + s.w], [s.x, yc - s.t, zc + s.w], [s.x, yc - s.t, zc - s.w]].map(p => m.vert(p));
  });
  for (let k = 0; k + 1 < I.length; k++) for (let sd = 0; sd < 4; sd++) {
    const a = I[k][sd], b = I[k][(sd + 1) % 4], c = I[k + 1][(sd + 1) % 4], d = I[k + 1][sd];
    m.face([a, d, c, b], mat); const f = m.F[m.F.length - 1]; f.side = sd; f.station = k;
  }
  m.face([...I[0]], mat); m.F[m.F.length - 1].side = 4;
  m.face([...I[I.length - 1]].reverse(), mat); m.F[m.F.length - 1].side = 4;
  return m.outward();
}

/** A closed lathe (profile [[r, h], ...] from one end to the other, r = 0 at an end closes it), round local +x. */
export function turned(kit, profile, n, mat) { return kit.lathe(profile, n, { mat, axis: 'x' }).outward(); }

// ------------------------------------------------------------------ the pipeline for one piece of one part
// A piece is one material's closed shell(s): model (generate) -> boolean (cutters, or alone to weld and clean; polygons) ->
// bevel -> uv -> frame. `frame`: null, or toolframe settings ({ mode, out, seedOut, carry }). Returns the last node.
export type Piece = {
  code: (a: any) => any, params?: any, cut?: (a: any) => any, cutParams?: any, join?: (a: any) => any, lib?: string,
  cutGroups?: number, seamBevel?: boolean, frame?: any,
  bevel?: { width: number, segments?: number, angle?: number, edges?: string, profile?: number } | null,
  uv?: any, frame?: any,
};
export function piece(g: any, name: string, p: Piece) {
  const lib = p.lib ?? LIB, params = { ...(p.params ?? {}), lib };
  let n = g.generate(`${name}_model`, { params, code: p.code });
  if (p.join) n = g.boolean(`${name}_join`, [n, g.generate(`${name}_joined`, { params: { ...params, only: 'b' }, code: p.join })], { operation: 'union', polygons: true });
  if (p.cut) {
    // cutters in groups (each a boolean input of its own: no two shells of one input may overlap)
    const k = p.cutGroups ?? 1, cutters = [];
    for (let i = 0; i < k; i++) cutters.push(g.generate(`${name}_cutter${k > 1 ? i : ''}`, { params: { ...(p.cutParams ?? p.params ?? {}), ...(k > 1 ? { group: i } : {}), lib }, code: p.cut }));
    n = g.boolean(`${name}_cut`, [n, ...cutters], { operation: 'difference', polygons: true });
  }
  else if (!p.join) n = g.boolean(`${name}_solid`, [n], { polygons: true });
  // always through bevel: with no edges chosen it still writes the corner normals (vertex N). A piece without them, merged
  // with pieces that have them, gets zero normals filled in, and renders black.
  n = g.bevel(`${name}_bevel`, n, p.bevel ? { segments: 2, angle: 30, ...p.bevel } : { width: 0.0001, edges: 'angle > 179' });
  // seamBevel: every face and every bevel strip its own chart (a file's toothed faces framed alone, never folded over an edge)
  if (p.seamBevel && p.bevel) n = g.op('clockwork:toolstamp', `${name}_seams`, n, { seamsBetween: 'bevel' });
  n = g.uv(`${name}_uv`, n, { resolution: 1024, padding: 3, ...(p.uv ?? {}), ...(p.seamBevel && p.bevel ? { seams: 'seam > 0' } : {}) });
  // boards: the shared grainframe op (the board's frame per chart, fitted to the uv); everything else: toolframe
  if (p.frame === 'grainframe') n = g.op('clockwork:grainframe', `${name}_frame`, n);
  else if (p.frame) n = g.op('clockwork:toolframe', `${name}_frame`, n, p.frame);
  return n;
}
// frames: steel and brass blades (teeth and grind marks along them), turned wood (grain round the axis)
export const STEEL_FRAME = { mode: 'conformal', out: ['fa', 'fb', ''], carry: ['cut'] };
export const WOOD_TURNED = { mode: 'point', out: ['ga', 'gb', 'gc'], seedOut: 'seed', edge: '' };
export const WOOD_BOARD = 'grainframe';   // boards: clockwork:grainframe (ga, gb, gc, seed through uv)

// prim attributes every tool piece carries (the frame's axis and origin, the file cut, the wood's seed)
export const PRIM = { gaxis: { size: 3, def: [1, 0, 0] }, gnorm: { size: 3, def: [0, 0, 0] }, gorigin: { size: 3, def: [0, 0, 0] }, gseed: { size: 1, def: [0] }, cut: { size: 4, def: [0, 0, 0, 0] } };
/** Stamp the frame (axis, origin in world) and seed on every face of a mesh placed by M (local axis +x). `fixed`: one normal
 *  for the whole piece (square to the axis, as near up as it can be): turned wood's rings and a string's twist go round it. */
export function frameFaces(kit, m, M, seed = 0, axis = [1, 0, 0], fixed = false) {
  const { M4 } = kit, a = V.norm(M4.dir(M, axis)), o = M4.apply(M, [0, 0, 0]);
  const up = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n = fixed ? V.norm(V.sub(up, V.mul(a, V.dot(up, a)))) : [0, 0, 0];
  for (const f of m.F) { f.gaxis = a; f.gorigin = o; f.gseed = seed; f.gnorm = n; }
  return m;
}

// ------------------------------------------------------------------ resting on the bench
/** How a thing modelled along +x lies on a flat surface: `sil` is its side silhouette's lowest points [[x, yLow], ...] in its
 *  own frame, `cx` its centre of mass along x. Returns { tilt (radians about local z), lift (the surface's height below the
 *  local origin after the tilt, positive) }: the lower convex hull's edge under the centre of mass becomes the surface. */
export function rest(sil: number[][], cx: number) {
  const P = [...sil].sort((a, b) => a[0] - b[0]), H: number[][] = [];
  for (const p of P) {   // lower hull (monotone chain)
    while (H.length >= 2) { const [a, b] = [H[H.length - 2], H[H.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) H.pop(); else break; }
    H.push(p);
  }
  let e = 0; while (e + 2 < H.length && H[e + 1][0] < cx) e++;
  const [a, b] = [H[e], H[e + 1] ?? H[e]], tilt = b[0] > a[0] ? -Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
  const c = Math.cos(tilt), s = Math.sin(tilt), y = a[0] * s + a[1] * c;   // a's height after turning by tilt about z
  return { tilt, lift: -y, support: [a, b] };
}
