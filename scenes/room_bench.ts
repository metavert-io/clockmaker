// The things on the bench: the leather mat, the papers (drawn on through clockwork:paint before they are curled
// and creased), the oil lamp (brass foot, glass font with its oil, burner with a pierced gallery and a knurled wick winder, the
// wick, the glass chimney, the flame) and a pair of brass dividers lying on the drawings.
//
// Materials: leather (the mat, with its paint atlas of scratches and the creased line), paper_train / paper_calc /
// paper_escape / paper_dial (paper, each reading its sheet's ink atlas), brass (web/src/mats/metal.js), glass_lamp, oil, wick,
// flame, steel (the dividers' points).
import { graph } from 'daedala';
import * as L from './layout.ts';
import { ART, SHEETS } from './room_art.ts';

const TOP = L.BENCH.top;
// what lies loose on the bench (papers, pencil) is set this much above its nominal top: the bench's boards stand up to 0.3 mm
// proud of it here and there, and a sheet 0.1 mm thick would show the wood through it
export const LIE = 0.0006;

// ------------------------------------------------------------------ the leather mat
// A slab of thick vegetable-tanned leather on a grid (fine at its skived edge), its corners rounded, its edge skived thin,
// two corners curling up a little. uv: the top is the mat's own plane (u across x, v across z, one scale), the rest in a
// strip below it, so the textures and the paint atlas are the top at an exact scale.
export const MAT = { ...L.ON_BENCH.mat, corner: 0.018, skive: 0.007, edgeThick: 0.0022, curl: [0.006, 0.0015, 0.0042, 0.001] };
const mat = ({ kit, params: p }) => {
  const m = kit.mesh(), [cx, cz] = p.c, [W, D] = p.size, T = p.thick, top = p.top, r = p.corner, fbm = kit.noise.fbm;
  // grid lines across: dense near the edge (the skive), even inside
  const lines = (L) => { const e = [0, 0.0008, 0.002, 0.0035, 0.0052, 0.007, 0.0095]; const out = [...e]; const n = Math.ceil((L - 2 * 0.0095) / 0.0075); for (let k = 1; k < n; k++) out.push(0.0095 + (L - 0.019) * k / n); for (const x of e.slice().reverse()) out.push(L - x); return out; };
  const xs = lines(W), zs = lines(D);
  // a point of the plan: the rectangle's corners rounded (the corner squares mapped onto quarter discs)
  const plan = (x, z) => {
    let px = x - W / 2, pz = z - D / 2;
    const ex = Math.abs(px) - (W / 2 - r), ez = Math.abs(pz) - (D / 2 - r);
    if (ex > 0 && ez > 0) { const a = ex / r, b = ez / r; const u = a * Math.sqrt(1 - b * b / 2), v = b * Math.sqrt(1 - a * a / 2); px = Math.sign(px) * (W / 2 - r + u * r); pz = Math.sign(pz) * (D / 2 - r + v * r); }
    return [px, pz];
  };
  const edgeDist = (x, z) => Math.min(x, W - x, z, D - z);
  // thickness across the skive: full inside, falling in a curve to the thin edge
  const thick = (d) => { const t = Math.min(1, d / p.skive); return p.edgeThick + (T - p.edgeThick) * Math.sin(t * Math.PI / 2); };
  // the curl: corners lift (each its own), the middle settled flat; slow unevenness
  const corners = [[0, 0], [W, 0], [W, D], [0, D]];
  const lift = (x, z) => {
    let y = 0;
    corners.forEach(([qx, qz], k) => { const d = Math.hypot(x - qx, z - qz), f = Math.max(0, 1 - d / 0.11); y += p.curl[k] * f * f * (3 - 2 * f); });
    return y + 0.0003 * fbm([x, 0, z], 6, 3, 2) * Math.min(1, edgeDist(x, z) / 0.02);
  };
  const P = (x, z, up) => { const [px, pz] = plan(x, z), l = lift(x, z); return [cx + px, top + l + (up ? thick(edgeDist(x, z)) : 0), cz + pz]; };
  const uvTop = (x, z) => [x / W, z / W];                      // one scale: the top fills u 0..1, v 0..D/W
  const vMax = D / W;
  const T0 = xs.map(() => []), B0 = xs.map(() => []);
  const top_ = zs.map(z => xs.map(x => m.vert(P(x, z, true))));
  const bot_ = zs.map(z => xs.map(x => m.vert(P(x, z, false))));
  void T0; void B0;
  const uvT = zs.map(z => xs.map(x => uvTop(x, z)));
  // top (facing up: rows along +z, columns along +x gives a downward normal, so flip)
  m.quads(top_, 'leather', { uv: uvT, flip: true });
  // bottom: its uv squeezed into the strip below the top's (it is never seen)
  const uvB = zs.map(z => xs.map(x => [0.01 + 0.98 * x / W, vMax + 0.02 + 0.05 * z / D]));
  m.quads(bot_, 'leather', { uv: uvB });
  // the edge: round the outline, top ring to bottom ring
  const ring = [];
  for (let i = 0; i < xs.length; i++) ring.push([0, i]);
  for (let j = 1; j < zs.length; j++) ring.push([j, xs.length - 1]);
  for (let i = xs.length - 2; i >= 0; i--) ring.push([zs.length - 1, i]);
  for (let j = zs.length - 2; j >= 1; j--) ring.push([j, 0]);
  const n = ring.length;
  let s = 0; const us = [0];
  for (let k = 1; k <= n; k++) { const a = m.P[top_[ring[k - 1][0]][ring[k - 1][1]]], b = m.P[top_[ring[k % n][0]][ring[k % n][1]]]; s += Math.hypot(b[0] - a[0], b[2] - a[2]); us.push(s); }
  for (let k = 0; k < n; k++) {
    const [ja, ia] = ring[k], [jb, ib] = ring[(k + 1) % n];
    const u0 = 0.01 + 0.98 * us[k] / s, u1 = 0.01 + 0.98 * us[k + 1] / s, v0 = vMax + 0.09, v1 = vMax + 0.1;
    m.face([top_[ja][ia], top_[jb][ib], bot_[jb][ib], bot_[ja][ia]], 'leather', [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
  }
  return m.outward().part('room_mat');
};
export function buildMat(g: any) {
  return g.once('room_mat', () => g.generate('room_mat', { params: { ...MAT, top: TOP }, code: mat, seed: 4 }));
}

/** The mat's paint: scratches and scuffs (layer 0), the creased line pressed round the edge (1), the clockmaker's oil and
 *  the wear of his wrists (2: soft blotches, as broad strokes). In the mat's plane: x along +x from its left edge, y along
 *  +z from its back edge (the frame's ex = +x, ey = +z: the normal ex x ey points down, so facing is -2: paint all). */
export function matArt(seed = 7) {
  let a = seed * 9301 + 49297;
  const R = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  const [W, D] = MAT.size, strokes: any[] = [];
  // scratches: short slightly curved strokes, mostly from tools dragged toward the clockmaker (along z), some at random
  for (let k = 0; k < 150; k++) {
    const cx = 0.03 + R() * (W - 0.06), cz = 0.03 + R() * (D - 0.06), len = 0.004 + R() ** 2 * 0.05;
    const ang = R() < 0.6 ? Math.PI / 2 + (R() - 0.5) * 0.7 : R() * Math.PI, bend = (R() - 0.5) * 0.4, w = 0.00018 + R() ** 3 * 0.0007;
    const p: number[][] = [], wd: number[] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8 - 0.5, q = ang + bend * t; p.push([cx + Math.cos(q) * len * t, cz + Math.sin(q) * len * t]); wd.push(w * Math.sin((i / 8) * Math.PI) ** 0.6 + 0.00004); }
    strokes.push({ p, w: wd, layer: 0 });
  }
  // the creased line, 5.5 mm in from the edge, round the corners
  const inset = 0.0055, r = MAT.corner - inset, pts: number[][] = [];
  const arc = (cx: number, cz: number, a0: number) => { for (let i = 0; i <= 10; i++) { const t = a0 + (Math.PI / 2) * i / 10; pts.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); } };
  const c0 = MAT.corner;
  arc(W - c0, D - c0, 0); arc(c0, D - c0, Math.PI / 2); arc(c0, c0, Math.PI); arc(W - c0, c0, Math.PI * 1.5);
  strokes.push({ p: pts.map(([x, z]) => [x, D - z]), w: 0.0005, layer: 1, closed: true });
  // saddle stitches in dark waxed thread, 3 mm in from the edge: short slanted dashes, 4 mm apart
  {
    const si = 0.003, r2 = MAT.corner - si, path: number[][] = [];
    const arc2 = (cx: number, cz: number, a0: number) => { for (let i = 0; i <= 16; i++) { const t = a0 + (Math.PI / 2) * i / 16; path.push([cx + r2 * Math.cos(t), cz + r2 * Math.sin(t)]); } };
    arc2(W - c0, D - c0, 0); arc2(c0, D - c0, Math.PI / 2); arc2(c0, c0, Math.PI); arc2(W - c0, c0, Math.PI * 1.5);
    path.push(path[0]);
    let acc = 0; const pitch = 0.004, len = 0.0027;
    for (let k = 0; k + 1 < path.length; k++) {
      const [ax, az] = path[k], [bx, bz] = path[k + 1], L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
      for (let d = (pitch - acc % pitch) % pitch; d < L; d += pitch) {
        const cx = ax + tx * d, cz = az + tz * d, sl = 0.35, ux = tx * Math.cos(sl) - tz * Math.sin(sl), uz = tx * Math.sin(sl) + tz * Math.cos(sl);
        strokes.push({ p: [[cx - ux * len / 2, D - (cz - uz * len / 2)], [cx + ux * len / 2, D - (cz + uz * len / 2)]], w: [0.0007, 0.0006], layer: 1 });
      }
      acc += L;
    }
  }
  // oil and wear: soft broad strokes (the page takes them as a blurred stain)
  // a few drops of clock oil, small and fresh (the old soaked-in stains are in the patina)
  for (let k = 0; k < 6; k++) { const cx = 0.12 + R() * (W - 0.24), cz = 0.08 + R() * (D - 0.16), rr = 0.0012 + R() * 0.0025; strokes.push({ p: [[cx, cz], [cx + rr * 0.6, cz + rr * 0.3]], w: rr * 2, layer: 2 }); }
  return { strokes: strokes.map(s => s.layer === 1 ? s : { ...s, p: s.p.map(([x, z]: number[]) => [x, D - z]) }) };
}

// ------------------------------------------------------------------ the papers
// Each sheet: a thin closed slab on a grid in its own frame, flat (top at y = 0, x 0..w, z -h..0, so the art's (x, y) is
// (x, -z)), painted there; then placed on the bench in order (lowest first), each lying on the bench and on the sheets
// under it (draped over their edges), curled, creased and cockled by its own settings.
export const PAPERS = [
  { name: 'dial', c: [-0.825, 0.435], rot: 18, crease: null, curl: [[0, 0, 0.003], [1, 1, 0.002]], edgeRoll: 0, seed: 4, res: 2048 },
  { name: 'escape', c: [-0.84, 0.585], rot: -14, crease: null, curl: [[0, 1, 0.004], [1, 1, 0.003]], edgeRoll: 0, seed: 3, res: 2048 },
  { name: 'train', c: [-0.725, 0.52], rot: -6, crease: null, curl: [[0, 0, 0.007], [1, 0, 0.0025]], edgeRoll: 0, seed: 1, res: 4096 },
  { name: 'calc', c: [-0.6, 0.535], rot: 9, crease: 0.5, curl: [[1, 0, 0.005]], edgeRoll: 0, seed: 2, res: 3072 },
];
export const PAPER_T = 0.00012;
const sheetFlat = ({ kit, params: p }) => {
  const m = kit.mesh(), { w, h, step } = p, nu = Math.max(2, Math.round(w / step)), nv = Math.max(2, Math.round(h / step));
  const xs = Array.from({ length: nu + 1 }, (_, i) => w * i / nu), ys = Array.from({ length: nv + 1 }, (_, j) => h * j / nv);
  // top: rows up the sheet (art y = -z), columns along x; uv = (x / w, y / h)
  const top = ys.map(y => xs.map(x => m.vert([x, 0, -y]))), uvT = ys.map(y => xs.map(x => [x / w, y / h]));
  m.quads(top, p.mat, { uv: uvT });
  const bot = ys.map(y => xs.map(x => m.vert([x, -p.t, -y])));
  m.quads(bot, p.mat, { uv: uvT, flip: true });
  // edges
  const ring = [];
  for (let i = 0; i < nu; i++) ring.push([0, i]); for (let j = 0; j < nv; j++) ring.push([j, nu]); for (let i = nu; i > 0; i--) ring.push([nv, i]); for (let j = nv; j > 0; j--) ring.push([j, 0]);
  const T2 = ring.map(([j, i]) => m.vert(m.P[top[j][i]])), B2 = ring.map(([j, i]) => m.vert(m.P[bot[j][i]]));
  for (let k = 0; k < ring.length; k++) { const k1 = (k + 1) % ring.length, [ja, ia] = ring[k], [jb, ib] = ring[k1]; m.face([T2[k], B2[k], B2[k1], T2[k1]], p.mat, [uvT[ja][ia], uvT[ja][ia], uvT[jb][ib], uvT[jb][ib]]); }
  const out = m.part(p.part);
  for (let i = 0; i < m.P.length; i++) m.tag('sheet', [w, h, p.seed], [i]);
  return out;
};
// place and shape a sheet: params.sheets is the stack up to and including this one (its index params.k)
const placeSheet = ({ n, P, sheet, params: p }) => {
  const S = p.sheets, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // the sheet's plane: x to the right, y away from the clockmaker (-z), turned by rot about y
  const loc = (s, X, Z) => { const a = s.rot * Math.PI / 180, dx = X - s.c[0], dz = Z - s.c[1], u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a); return [u + s.w / 2, -v + s.h / 2]; };
  const wld = (s, x, y) => { const a = s.rot * Math.PI / 180, u = x - s.w / 2, v = -(y - s.h / 2); return [s.c[0] + u * Math.cos(a) - v * Math.sin(a), s.c[1] + u * Math.sin(a) + v * Math.cos(a)]; };
  // its own shape over its plane (x along w, y along h: y = 0 its back edge... the art's y runs toward the bench's back)
  const own = (s, x, y) => {
    let d = 0;
    for (const [cu, cv, amt] of s.curl) { const dd = Math.hypot(x - cu * s.w, y - cv * s.h), f = Math.max(0, 1 - dd / 0.07); d += amt * f * f; }
    if (s.edgeRoll) { const t = Math.max(0, (y - (s.h - 0.035)) / 0.035); d += s.edgeRoll * t * t; }
    if (s.crease != null) { const xc = s.crease * s.w, f = 1 - Math.abs(x - xc) / (s.w / 2); d += 0.0024 * Math.max(0, f) ** 1.6; }
    d += 0.00035 * (Math.sin(x * 61 + s.seed) * Math.sin(y * 47 + s.seed * 2) + 0.5 * Math.sin(x * 23 - y * 31 + s.seed));
    return Math.max(0, d);
  };
  // the height under (X, Z) from the sheets below sheet k (each lying on what is under it), eased over their edges
  const under = (k, X, Z) => {
    let best = 0;
    for (let j = 0; j < k; j++) {
      const s = S[j], [x, y] = loc(s, X, Z), inside = Math.min(x, s.w - x, y, s.h - y);
      if (inside < -0.012) continue;
      const top = under(j, X, Z) + own(s, Math.max(0, Math.min(s.w, x)), Math.max(0, Math.min(s.h, y))) + p.t;
      best = Math.max(best, top * smooth((inside + 0.012) / 0.012));
    }
    return best;
  };
  const s = S[p.k];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], yA = -P[i * 3 + 2], yo = P[i * 3 + 1];          // flat: (x, yo, -yA)
    const [X, Z] = wld(s, x, yA);
    const h = p.top + under(p.k, X, Z) + own(s, x, yA) + p.t + yo + 0.00002;
    P[i * 3] = X; P[i * 3 + 1] = h; P[i * 3 + 2] = Z;
  }
  void sheet;
};
/** Every sheet: { flat (for paint), placed (the mesh), paint (its atlas), art }. */
export function buildPapers(g: any) {
  return g.once('room_papers', () => {
    const out: Record<string, any> = {};
    const stack = PAPERS.map(s => ({ ...s, w: SHEETS[s.name].w, h: SHEETS[s.name].h }));
    stack.forEach((s, k) => {
      const flat = g.generate(`room_paper_${s.name}_flat`, { params: { w: s.w, h: s.h, step: s.name === 'calc' ? 0.003 : 0.004, t: PAPER_T, mat: `paper_${s.name}`, part: `room_paper_${s.name}`, seed: s.seed }, code: sheetFlat });
      const art = ART[s.name]();
      const paint = g.op('clockwork:paint', `room_paper_${s.name}_ink`, flat, { art, frame: { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 0, -1] }, resolution: s.res, spread: 0.00045 });
      const moved = g.wrangle(`room_paper_${s.name}_placed`, flat, { reads: ['P', 'sheet'], writes: { P: 'f32x3' }, params: { sheets: stack.slice(0, k + 1).map(q => ({ c: q.c, rot: q.rot, w: q.w, h: q.h, crease: q.crease, curl: q.curl, edgeRoll: q.edgeRoll, seed: q.seed })), k, top: TOP + LIE, t: PAPER_T }, code: placeSheet });
      const placed = g.normal(`room_paper_${s.name}`, moved, {});
      out[s.name] = { flat, placed, paint, art };
    });
    return out;
  });
}

// ------------------------------------------------------------------ the oil lamp
// font: 'glass' (the oil seen inside; the default) or 'brass' (a turned brass font, the oil hidden)
export const LAMP = { c: L.ON_BENCH.lamp.c, flameY: L.LAMP_FLAME[1] - TOP, font: 'glass' };
const lampBrass = ({ kit, params: p }) => {
  const m = kit.mesh(), [cx, cz] = p.c, y0 = p.top;
  // the foot: a stepped, domed base and a short stem with a collar the glass font sits in
  const foot = [[0, 0], [0.0615, 0], [0.063, 0.0015], [0.063, 0.0055], [0.0615, 0.0072], [0.058, 0.0085], [0.056, 0.0105], [0.052, 0.0135], [0.046, 0.0185], [0.04, 0.025],
    [0.035, 0.032], [0.027, 0.039], [0.0225, 0.045], [0.021, 0.051], [0.0215, 0.057], [0.0245, 0.0605], [0.0245, 0.063], [0.0215, 0.0655], [0.022, 0.068], [0.03, 0.0695], [0.0315, 0.0715], [0.0315, 0.0745], [0, 0.0745]];
  m.add(kit.lathe(foot, 72, { mat: 'brass' }).move(cx, y0, cz).part('room_lamp_foot'));
  // the burner: the threaded collar on the font's neck (ribbed), the body, the gallery's seat, the flame plate's dome
  const collar = []; for (let k = 0; k <= 24; k++) { const t = k / 24; collar.push([0.0325 + 0.0008 * Math.cos(t * Math.PI * 12), 0.189 + 0.016 * t]); }
  // (above the gallery's floor: a short neck, then the flame spreader: a cone rising to a small dome round the wick's slot)
  const burner = [[0, 0.187], [0.031, 0.187], ...collar, [0.0315, 0.2065], [0.024, 0.209], [0.0225, 0.212], [0.0225, 0.228], [0.026, 0.2295], [0.0285, 0.232], [0.0285, 0.2345], [0.022, 0.2365],
    [0.0185, 0.25], [0.0182, 0.268], [0.0192, 0.2705], [0.0178, 0.275], [0.0145, 0.29], [0.0115, 0.3], [0.0085, 0.306], [0.0055, 0.3088], [0, 0.3095]];
  m.add(kit.lathe(burner, 72, { mat: 'brass' }).move(cx, y0, cz).part('room_lamp_burner'));
  return m;
};
// the gallery: a thin brass band round the burner that holds the chimney, pierced with a row of round holes (a boolean)
const galleryBand = ({ kit, params: p }) => {
  const [cx, cz] = p.c, y0 = p.top, prof = [[0.0405, 0.232], [0.0418, 0.232], [0.0418, 0.257], [0.0432, 0.2605], [0.0432, 0.2625], [0.0418, 0.2625], [0.0405, 0.259], [0.0405, 0.232]];
  // a closed ring profile turned round y: the lathe of a closed outline (ends joined) is a closed tube
  const m = kit.mesh(), n = 96, I = prof.slice(0, -1).map(([r, y]) => Array.from({ length: n }, (_, j) => m.vert([cx + r * Math.cos(2 * Math.PI * j / n), y0 + y, cz + r * Math.sin(2 * Math.PI * j / n)])));
  m.quads([...I, I[0]], 'brass', { wrap: true });
  // the floor of the gallery: a flat ring from the burner out to the band
  return m.outward().part('room_lamp_gallery');
};
const galleryHoles = ({ kit, params: p }) => {
  const [cx, cz] = p.c, y0 = p.top, m = kit.mesh(), N = 20;
  for (let k = 0; k < N; k++) {
    const a = (k + 0.5) * 2 * Math.PI / N;
    const h = kit.lathe([[0, -0.006], [0.0022, -0.006], [0.0022, 0.006], [0, 0.006]], 16, { mat: 'brass', axis: 'x' });
    h.rot('y', -a * 180 / Math.PI).move(cx + 0.041 * Math.cos(a), y0 + 0.2445, cz + 0.041 * Math.sin(a));
    m.add(h);
  }
  return m.part('room_lamp_gallery');            // (the holes' walls come from these: the same part)
};
// the knurled wick winder: a spindle out of the burner toward the clockmaker (+z) and its thumbwheel, straight-knurled
const winder = ({ kit, params: p }) => {
  const [cx, cz] = p.c, y0 = p.top, m = kit.mesh(), yw = 0.2195;
  m.add(kit.lathe([[0, 0.018], [0.0016, 0.018], [0.0016, 0.05], [0, 0.05]], 16, { mat: 'brass', axis: 'z' }).move(cx, y0 + yw, cz));
  // the wheel: rings of points round z, the radius ridged 36 times
  const n = 144, rw = 0.0098, th = 0.0048, z0 = 0.05, prof = [[0, z0], [rw - 0.0012, z0], [rw - 0.0003, z0 + 0.0004], [rw, z0 + 0.0009], [rw, z0 + th - 0.0009], [rw - 0.0003, z0 + th - 0.0004], [rw - 0.0012, z0 + th], [0, z0 + th]];
  const I = prof.map(([r, z]) => {
    if (r === 0) { const i = m.vert([cx, y0 + yw, cz + z]); return new Array(n).fill(i); }
    return Array.from({ length: n }, (_, j) => { const a = 2 * Math.PI * j / n, k = (r >= rw - 0.0004 ? 1 : 0) * 0.00045 * (j % 4 < 2 ? 1 : 0); const rr = r - k; return m.vert([cx + rr * Math.cos(a), y0 + yw + rr * Math.sin(a), cz + z]); });
  });
  m.quads(I, 'brass', { wrap: true });
  return m.outward().part('room_lamp_winder');
};
// glass: the font (a closed shell 2.5 mm thick, as a lathe of its outline outside and in) and the chimney (1.5 mm)
const shell = (kit, outer, t, n, mat) => {
  // outer profile bottom to top (r, y); the inner one offset inward by t along the profile's normal, back down
  const inner = outer.map(([r, y], k) => { const a = outer[Math.max(0, k - 1)], b = outer[Math.min(outer.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [Math.max(0.0005, r - (dy / l) * t), y + (dx / l) * t]; });
  const prof = [...outer, ...inner.reverse()];
  const m = kit.mesh(), I = prof.map(([r, y]) => Array.from({ length: n }, (_, j) => m.vert([r * Math.cos(2 * Math.PI * j / n), y, r * Math.sin(2 * Math.PI * j / n)])));
  m.quads([...I, I[0]], mat, { wrap: true });
  return m.outward();
};
const lampGlass = ({ kit, params: p }) => {
  const [cx, cz] = p.c, y0 = p.top, m = kit.mesh();
  const font = [[0.0005, 0.0745], [0.022, 0.0745], [0.04, 0.079], [0.057, 0.09], [0.0685, 0.105], [0.0735, 0.122], [0.0725, 0.14], [0.066, 0.158], [0.055, 0.172], [0.042, 0.181], [0.0335, 0.186], [0.0295, 0.19], [0.0295, 0.198]];
  // the font is closed at the bottom: a disc under it, and its shell's inside open at the neck (the burner screws in there)
  const f = shell(kit, font, 0.0024, 72, p.font === 'brass' ? 'brass' : 'glass_lamp');
  m.add(f.move(cx, y0, cz).part('room_lamp_font'));
  // the chimney: straight at the foot (in the gallery), a bulb round the flame, a long neck
  const ch = [[0.0385, 0.2385], [0.0385, 0.262], [0.0398, 0.27], [0.0438, 0.288], [0.0462, 0.31], [0.0458, 0.333], [0.0425, 0.352], [0.035, 0.367], [0.0268, 0.378], [0.023, 0.387], [0.0222, 0.4], [0.0222, 0.468], [0.0228, 0.4695]];
  m.add(shell(kit, ch, 0.0015, 72, 'glass_lamp').move(cx, y0, cz).part('room_lamp_chimney'));
  return m;
};
// the oil in the font (up to its level), the wick (a flat cotton strip, its top charred), the flame (a flat teardrop)
const lampSoft = ({ kit, params: p }) => {
  const [cx, cz] = p.c, y0 = p.top, m = kit.mesh(), lev = p.oil;
  const font = [[0, 0.0772], [0.022, 0.0772], [0.0395, 0.0815], [0.0555, 0.0925], [0.0662, 0.1065], [0.0708, 0.122], [0.0702, 0.14], [0.0698, lev]];
  m.add(kit.lathe([...font, [0, lev]], 72, { mat: 'oil' }).move(cx, y0, cz).part('room_lamp_oil'));
  // the wick: 14 mm wide, 1.6 mm thick, from inside the tube up through the flame plate's slot
  const wk = kit.rbox(0.0135, 0.016, 0.0016, { r: 0.0006, seg: [6, 6, 1], mat: 'wick' });
  wk.warp(q => [q[0], q[1] + (q[1] > 0.004 ? -0.0012 * (2 * q[0] / 0.0135) ** 2 : 0), q[2]]);
  m.add(wk.move(cx, y0 + 0.3125 - 0.008, cz).part('room_lamp_wick'));
  for (let i = 0; i < m.P.length; i++) m.tag('h', (m.P[i][1] - y0 - 0.3), [i]);
  // the flame: a flat teardrop over the wick, wide along x, thin along z; _fl = height up the flame (0 at the wick)
  const fl = kit.mesh(), n = 32, rows = 18, H = 0.052, base = 0.3115;
  const I = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows, w = 0.0078 * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - 0.15 * t), d = w * 0.42;
    I.push(Array.from({ length: n }, (_, j) => { const a = 2 * Math.PI * j / n; return fl.vert([cx + w * Math.cos(a), y0 + base + H * t, cz + d * Math.sin(a)]); }));
  }
  fl.quads(I, 'flame', { wrap: true, flip: true });
  for (let i = 0; i < fl.P.length; i++) fl.tag('fl', (fl.P[i][1] - y0 - base) / H, [i]);
  m.add(fl.part('room_lamp_flame'));
  return m.build({ defaults: { fl: 0, h: 0 } });
};
export function buildLamp(g: any) {
  return g.once('room_lamp', () => {
    const params = { c: LAMP.c, top: TOP };
    const brass = g.generate('room_lamp_brass', { params, code: lampBrass });
    const band = g.generate('room_lamp_gallery_band', { params, code: galleryBand });
    const holes = g.generate('room_lamp_gallery_holes', { params, code: galleryHoles });
    const pierced = g.boolean('room_lamp_gallery', [band, holes], { operation: 'difference', polygons: true });
    const galleryB = g.bevel('room_lamp_gallery_bevel', pierced, { width: 0.00018, segments: 2, angle: 40 });
    const wind = g.generate('room_lamp_winder', { params, code: winder });
    const glass = g.generate('room_lamp_glass', { params: { ...params, font: LAMP.font }, code: lampGlass });
    const soft = g.generate('room_lamp_soft', { params: { ...params, oil: 0.142 }, code: lampSoft });
    return { brass, gallery: galleryB, winder: wind, glass, soft };
  });
}

// ------------------------------------------------------------------ a pair of brass dividers lying on the going train's drawing
// Two tapered brass legs, a little open, round a jointed head with a turned handle; hardened steel points. Built lying on
// their side in their own frame (legs along +x from the joint, flat in xz), then turned and set down on the drawing.
export const DIVIDERS = { c: [-0.83, 0.585], yaw: -14, open: 9, length: 0.115 };
const dividerParts = ({ kit, params: p }) => {
  const m = kit.mesh(), L = p.length, half = p.open * Math.PI / 360, T = 0.0042, sm = kit.smooth;
  const leg = (sgn, part) => {
    // cross-sections along the leg: wide and thick at the joint, tapering to the point's socket; a flat face each side
    const rings = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14, x = 0.006 + (L - 0.016) * t, w = 0.0072 - 0.0042 * t, th = (T - 0.0012 * t) * (sgn > 0 ? 1 : 1);
      const c = Math.cos(sgn * half), s = Math.sin(sgn * half);
      const ring = [[-w / 2, -th / 2], [w / 2, -th / 2], [w / 2, th / 2], [-w / 2, th / 2]].map(([a, b]) => [x * c - a * s, b + (sgn > 0 ? th * 0.0 : 0), x * s + a * c]);
      rings.push(ring);
    }
    const g = kit.loft(rings, { mat: 'brass', caps: [true, true] });
    return g.outward().part(part);
  };
  m.add(leg(1, 'room_dividers'));
  m.add(leg(-1, 'room_dividers'));
  // the joint: two discs (one each leg) and the head's handle, turned
  m.add(kit.lathe([[0, -0.0024], [0.0078, -0.0024], [0.0085, -0.0016], [0.0085, 0.0016], [0.0078, 0.0024], [0, 0.0024]], 40, { mat: 'brass', axis: 'y' }).part('room_dividers'));
  m.add(kit.lathe([[0, 0], [0.0035, 0], [0.0038, 0.004], [0.003, 0.009], [0.0034, 0.014], [0.0042, 0.018], [0.0035, 0.022], [0, 0.0225]], 24, { mat: 'brass', axis: 'x' }).move(-0.0225, 0, 0).part('room_dividers'));
  // the steel points, from each leg's end
  for (const sgn of [1, -1]) {
    const c = Math.cos(sgn * half), s = Math.sin(sgn * half), pt = kit.lathe([[0, 0], [0.0016, 0], [0.0014, 0.006], [0.0009, 0.011], [0, 0.0135]], 16, { mat: 'steel', axis: 'x' });
    pt.move(L - 0.0105, 0, 0).xf(kit.M4.rotate('y', -sgn * half));
    m.add(pt.part('room_dividers_points'));
  }
  void sm; void c0;
  return m;
};
const c0 = 0;
const placeDividers = ({ n, P, params: p }) => {
  // lying on its side: the frame's y (the legs' thickness) up; turned by yaw; set on the paper (its lowest point on it)
  const a = p.yaw * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  let ymin = Infinity; for (let i = 0; i < n; i++) ymin = Math.min(ymin, P[i * 3 + 1]);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1] - ymin, z = P[i * 3 + 2];
    // the joint is thicker than the legs' tips: the whole lies tilted a little, head up, along its length
    // (so the legs lean down until the points touch: 0.8 mm lower at the points than at the joint)
    const tilt = 0.0008 * Math.max(0, Math.min(1, x / p.length));
    P[i * 3] = p.c[0] + x * ca - z * sa; P[i * 3 + 2] = p.c[1] + x * sa + z * ca; P[i * 3 + 1] = p.top + y - tilt + 0.0008 + p.paper;
  }
};
export function buildDividers(g: any) {
  return g.once('room_dividers', () => {
    const raw = g.generate('room_dividers_raw', { params: DIVIDERS, code: dividerParts });
    const placed = g.wrangle('room_dividers_placed', raw, { reads: ['P'], writes: { P: 'f32x3' }, params: { ...DIVIDERS, top: TOP + LIE, paper: 0.0012 }, code: placeDividers });
    return g.normal('room_dividers', placed, {});
  });
}

// ------------------------------------------------------------------ a cedar pencil lying on the going train's drawing
// Hexagonal, of plain cedar, whittled to a point by a knife (facets on the cone), the graphite showing; lying on a flat of its
// hexagon. _h along it: 0 at the butt, 1 at the graphite's tip (the material colours wood and graphite by it).
export const PENCIL = { c: [-0.68, 0.672], yaw: 8, length: 0.142, r: 0.0036 };
const pencil = ({ kit, params: p }) => {
  const m = kit.mesh(), L = p.length, r = p.r, cone = 0.022, n = 6;
  // rings along x: the hexagon (a flat down), then the whittled cone (facets that wander), the graphite point
  const rings = [], hs = [];
  const hex = (x, rr, wob = 0) => Array.from({ length: n * 4 }, (_, j) => { const a = j / (n * 4) * Math.PI * 2 + Math.PI / 6; const k = Math.floor(j / 4), f = (j % 4) / 4, a0 = k * Math.PI / 3, a1 = a0 + Math.PI / 3; const px = Math.cos(a0) * (1 - f) + Math.cos(a1) * f, py = Math.sin(a0) * (1 - f) + Math.sin(a1) * f; void a; return [x, py * rr * (1 + wob * Math.sin(j * 1.7)), px * rr * (1 + wob * Math.cos(j * 2.3))]; });
  for (const x of [0, 0.001, L - cone]) { rings.push(hex(x, x === 0 ? r * 0.93 : r)); hs.push(x / L); }
  for (let i = 1; i <= 8; i++) { const t = i / 8, x = L - cone + cone * t, rr = r * (1 - t) ** 1.1 + 0.00025; rings.push(hex(x, rr, 0.06 * (1 - t))); hs.push(x / L); }
  const g = kit.loft(rings, { mat: 'room_pencil', caps: [true, true] });
  g.outward();
  for (let i = 0; i < g.P.length; i++) g.tag('h', Math.min(1, Math.max(0, g.P[i][0] / L)), [i]);
  // lying on a flat (the hexagon's flats face y): turned, set down
  const a = p.yaw * Math.PI / 180;
  g.warp(q => [p.c[0] + q[0] * Math.cos(a) - q[2] * Math.sin(a) - L / 2 * Math.cos(a), p.top + r * Math.cos(Math.PI / 6) + q[1], p.c[1] + q[0] * Math.sin(a) + q[2] * Math.cos(a) - L / 2 * Math.sin(a)]);
  m.add(g.part('room_pencil'));
  return m.build({ defaults: { h: 0 } });
};
export function buildPencil(g: any) {
  return g.once('room_pencil', () => g.generate('room_pencil', { params: { ...PENCIL, top: TOP + LIE }, code: pencil }));
}

// ------------------------------------------------------------------ checks
export default graph('room-bench', g => {
  const matG = buildMat(g), papers = buildPapers(g), lamp = buildLamp(g);
  const [mx, mz] = MAT.c, [mw, md] = MAT.size;
  g.assert('mat_on_bench', matG, { expect: [`abs(bbox.min.y - ${TOP}) < 0.0003`, `bbox.max.y < ${TOP + MAT.thick + 0.0075}`, `abs(bbox.size.x - ${mw}) < 0.001`, `abs(bbox.size.z - ${md}) < 0.001`, `abs(bbox.center.x - ${mx}) < 0.001`, `abs(bbox.center.z - ${mz}) < 0.001`] });
  const pc = L.ON_BENCH.papers;
  for (const s of PAPERS) {
    const p = papers[s.name];
    g.assert(`paper_${s.name}_on_bench`, p.placed, { expect: [`bbox.min.y > ${TOP - 0.0001}`, `bbox.max.y < ${TOP + 0.03}`, `bbox.min.x > ${pc.c[0] - pc.size[0] / 2 - 0.002}`, `bbox.max.x < ${pc.c[0] + pc.size[0] / 2 + 0.002}`, `bbox.min.z > ${pc.c[1] - pc.size[1] / 2 - 0.002}`, `bbox.max.z < ${pc.c[1] + pc.size[1] / 2 + 0.002}`] });
    g.assert(`paper_${s.name}_inked`, p.paint, { expect: ['detail.paint.coverage > 0.9', 'detail.paint.layers >= 3'], values: ['detail.paint.coverage', 'detail.paint.segments'] });
  }
  g.assert('lamp_gallery_pierced', lamp.gallery, { expect: ['mesh.openEdges == 0', 'detail.boolean.genus >= 20'], values: ['detail.boolean.genus', 'detail.bevel.narrowed'] });
  g.assert('lamp_height', lamp.glass, { expect: [`abs(bbox.max.y - ${TOP + L.ON_BENCH.lamp.height}) < 0.002`] });
  g.assert('lamp_flame_at_layout', lamp.soft, { expect: [`bbox.max.y < ${L.LAMP_FLAME[1] + 0.04}`] });
  const pen = buildPencil(g);
  g.assert('pencil_on_papers', pen, { expect: [`bbox.min.y > ${TOP}`, `bbox.min.y < ${TOP + 0.002}`, `bbox.min.x > ${pc.c[0] - pc.size[0] / 2}`, `bbox.max.x < ${pc.c[0] + pc.size[0] / 2}`] });
  const div = buildDividers(g);
  g.assert('dividers_on_papers', div, { expect: [`bbox.min.y > ${TOP}`, `bbox.min.y < ${TOP + 0.006}`, `bbox.size.x < 0.15`, `bbox.min.x > ${pc.c[0] - pc.size[0] / 2}`, `bbox.max.x < ${pc.c[0] + pc.size[0] / 2}`] });
});
