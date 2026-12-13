// The longcase clock's case: dimensions, moulding profiles, outlines, the pierced fret and the inlay artwork, as plain numbers
// for the case's graph (scenes/case.ts). Everything here is in the clock's own frame: x' across (0 at CLOCK.x), y up from
// the floor, z out from the wall (0 at the wall). The graph moves the finished case to CLOCK.x at the end.
//
// Construction (a Georgian longcase from a good town shop, about 1775): a plinth, the base with a raised and
// crossbanded panel and a shell patera, the waist moulding, the trunk (front board with a lipped door, the sides running up
// as cheeks into the hood to carry the seatboard, a pine backboard), the neck moulding the hood slides on, and the hood: a
// glazed break-arch door in front of the front board (its sight cut to the dial), turned columns with brass capitals and
// bases, glazed side windows, the cornice, a swan-neck pediment with a pierced fret over the arch, rosettes on the scrolls and
// three finials.
import { CLOCK, DIAL, MOVEMENT } from './layout.ts';

export const X0 = CLOCK.x;
export const TH = 0.016;                                    // a case board's thickness
const r5 = (v: number) => Math.round(v * 1e6) / 1e6;
export const P2 = (pts: number[][]) => pts.map(p => p.map(r5));

/** Points along a circular arc (cx, cy, r) from angle a0 to a1 (radians), n segments, both ends included. */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const D = Math.PI / 180;
/** Join point runs, dropping a point that repeats the last. */
const join = (...runs: number[][][]) => { const out: number[][] = []; for (const r of runs) for (const p of r) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7) out.push(p); } return P2(out); };

// ------------------------------------------------------------------ the sections (y ranges from the layout)
export const PLINTH = { w: CLOCK.plinth.width / 2, d: CLOCK.plinth.depth, y1: 0.065 };          // boards to y1, the top moulding to 0.09
export const BASE = { w: CLOCK.base.width / 2, d: CLOCK.base.depth, y0: CLOCK.base.y[0], y1: CLOCK.base.y[1] };
export const TRUNK = { w: CLOCK.trunk.width / 2, d: CLOCK.trunk.depth, y0: CLOCK.trunk.y[0], y1: CLOCK.trunk.y[1] };
export const DOOR = { w: CLOCK.trunk.door.width / 2, y0: CLOCK.trunk.door.y[0], y1: CLOCK.trunk.door.y[1], lip: 0.007, gap: 0.001, inner: 0.012 };
export const LENTICLE = { y: CLOCK.trunk.lenticle.y, r: CLOCK.trunk.lenticle.r };
export const SEAT = { y0: CLOCK.seatboard.y, y1: CLOCK.seatboard.y + CLOCK.seatboard.thick, z0: 0.014, z1: DIAL.z - 0.008 };
export const BACK = { t: 0.014, top: CLOCK.hood.y[1] - 0.01 };
// the hood: sides' outer faces at +-HOOD.w, the front board (the dial's mask) at z HOOD.f0..f1, the door in front of it
export const HOOD = { y0: CLOCK.hood.y[0], base: CLOCK.hood.y[0] + 0.02, y1: 2.145, top: CLOCK.hood.y[1], w: 0.225, f0: 0.240, f1: 0.256, door: [0.258, 0.276], slide: CLOCK.hood.slide };
export const COLUMN = { x: 0.205, z: 0.268, r: 0.0145, y0: HOOD.base, y1: 2.102 };

// ------------------------------------------------------------------ moulding profiles: [o (out), h (up)], closed
// plinth top: a fillet off the plinth's face, an ovolo, a step and a small cove into the base (projects 0.02)
export const PROF_PLINTH = join([[0, 0], [0.02, 0], [0.02, 0.004]], arc(0.008, 0.004, 0.012, 0, 90 * D, 10), [[0.006, 0.016], [0.006, 0.019]], arc(0.006, 0.025, 0.006, -90 * D, -180 * D, 6), [[0, 0.025]]);
// the waist: a lip and bead standing off the base, then a deep cove up and in to the trunk (projects 0.065, 0.08 high)
export const PROF_WAIST = join([[0, 0], [0.068, 0], [0.068, 0.003]], arc(0.068, 0.0095, 0.0065, -90 * D, 90 * D, 12), [[0.064, 0.016], [0.064, 0.019]], arc(0.064 + 0.0, 0.019 + 0.05, 0.05, -90 * D, -180 * D, 18).map(([o, h]) => [o, h]), [[0.014, 0.073], [0.009, 0.073], [0.009, 0.08], [0, 0.08]]);
// the neck: a small fillet, a cove out under a bead, a plain band the hood stands on (projects 0.035, 0.06 high)
export const PROF_NECK = join([[0, 0], [0.003, 0], [0.003, 0.004]], arc(0.03, 0.004, 0.027, 180 * D, 90 * D, 16), [[0.031, 0.031]], arc(0.031, 0.0355, 0.0045, -90 * D, 90 * D, 10), [[0.035, 0.04], [0.035, 0.06], [0, 0.06]]);
// the hood's base: a fillet, an ovolo, a bead, and a broad top the hood's boards and columns stand on (projects 0.032 from the
// inside of the sides, 0.02 high)
export const PROF_HOOD_BASE = join([[0, 0], [0.032, 0], [0.032, 0.0035]], arc(0.026, 0.0035, 0.006, 0, 90 * D, 8), [[0.025, 0.0095], [0.025, 0.0105]], arc(0.025, 0.0145, 0.004, -90 * D, 90 * D, 10), [[0.024, 0.0185], [0.024, 0.02], [0, 0.02]]);
// the cornice (and the swan necks): from the frieze a fillet, a cove, a bead, a fillet, an ogee (cyma recta) and the top
// fillet; inner face 9 mm behind the path (projects 0.025 from it, 0.055 high)
export const PROF_CORNICE = join([[-0.009, 0], [0.002, 0], [0.002, 0.004]], arc(0.012, 0.004, 0.010, 180 * D, 90 * D, 10), [[0.013, 0.014]], arc(0.013, 0.0175, 0.0035, -90 * D, 90 * D, 8), [[0.012, 0.021], [0.012, 0.024]], arc(0.0185, 0.024, 0.0065, 180 * D, 90 * D, 8), arc(0.0185, 0.037, 0.0065, -90 * D, 0, 8), [[0.025, 0.048], [0.023, 0.048], [0.023, 0.055], [-0.009, 0.055]]);

// ------------------------------------------------------------------ outlines
/** A break-arch outline (counter-clockwise): the square part +-hw from y0 up to yS, then an arch of radius r on (0, cy)
 *  rising from shoulders at yS (shoulders when r < hw). */
export function breakArch(hw: number, y0: number, yS: number, cy: number, r: number, n = 48) {
  const a0 = Math.asin(Math.min(1, (yS - cy) / r)), pts: number[][] = [[-hw, y0], [hw, y0], [hw, yS]];
  if (r < hw) pts.push([r * Math.cos(a0), yS]);
  for (const p of arc(0, cy, r, a0, Math.PI - a0, n)) pts.push(p);
  if (r < hw) pts.push([-hw, yS]);
  return join(pts);
}
export const circle = (cx: number, cy: number, r: number, n = 64) => P2(Array.from({ length: n }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]));
export const rect = (x0: number, y0: number, x1: number, y1: number) => P2([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

// the hood door: its outline (a break arch round the sight) and its glazed sight, a little inside the dial's own outline
const dw = DIAL.width / 2;
export const SIGHT = { hw: dw - 0.005, y0: DIAL.square[0] + 0.009, yS: DIAL.arch.cy, cy: DIAL.arch.cy, r: DIAL.arch.r - 0.005 };
export const HDOOR = { hw: 0.183, y0: HOOD.base + 0.0005, rail: 0.035, gap: 0.0015 };
export const hoodDoorOutline = (grow = 0) => breakArch(HDOOR.hw + grow, HDOOR.y0 - grow, SIGHT.yS + HDOOR.rail + grow, SIGHT.cy, SIGHT.r + HDOOR.rail + grow, 64);
export const sightOutline = (grow = 0) => breakArch(SIGHT.hw + grow, SIGHT.y0 - grow, SIGHT.yS, SIGHT.cy, SIGHT.r + grow, 64);

// ------------------------------------------------------------------ the swan necks: a cubic through the band's lower edge
// (in the hood's front, x' and y), from the cornice's front return at x' = SWAN.x0 up and in to the rosette.
export const SWAN = { x0: 0.1935, y0: HOOD.y1, R1: 0.07, t1: 80, straight: 0.0554, R2: 0.036, t2: 102, band: 0.055, rosette: 0.0305, end: [0.066, 2.2845] };
/** The right swan neck's lower edge ([x', y]) from the cornice's front return to the rosette: a bend up (clockwise, radius
 *  R1, the band on its inside), a straight, a bend over (counter-clockwise, R2) ending a little below level. Points every
 *  `step` metres; the left one is its mirror. */
export function swanCurve(step = 0.003) {
  const pts: number[][] = [[SWAN.x0, SWAN.y0]]; let x = SWAN.x0, y = SWAN.y0, h = Math.PI;
  const run = (len: number, k: number) => { const m = Math.max(2, Math.ceil(len / step)); for (let i = 0; i < m; i++) { const dh = k * len / m; x += Math.cos(h + dh / 2) * len / m; y += Math.sin(h + dh / 2) * len / m; h += dh; pts.push([x, y]); } };
  run(SWAN.R1 * SWAN.t1 * D, -1 / SWAN.R1); run(SWAN.straight, 0); run(SWAN.R2 * SWAN.t2 * D, 1 / SWAN.R2);
  return P2(pts);
}
/** The smallest radius of curvature on the side the band stands (it must exceed the band's height, or the moulding folds). */
export function swanInnerRadius(c = swanCurve(0.001)) {
  let worst = Infinity;
  for (let i = 1; i + 1 < c.length; i++) {
    const [ax, ay] = c[i - 1], [bx, by] = c[i], [cx, cy] = c[i + 1];
    const cr = (bx - ax) * (cy - by) - (by - ay) * (cx - bx), l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by), l3 = Math.hypot(cx - ax, cy - ay);
    const R = (l1 * l2 * l3) / (2 * Math.abs(cr) || 1e-12);
    // going from +x toward -x the band stands to the right of the direction of travel: a clockwise turn (cr < 0) bends toward it
    if (cr < 0) worst = Math.min(worst, R);
  }
  return worst;
}

// ------------------------------------------------------------------ the pierced fret in the tympanum
// A Chippendale lattice: bars on the two diagonals, rings at their crossings, a border bar following the outline; the voids
// (where the wood is cut away) are traced from that pattern's distance field with marching squares and simplified.
export const FRET = { arch: SIGHT.r + HDOOR.rail + 0.016, inset: 0.0075, pitch: 0.034, bar: 0.0044, boss: 0.0068, eye: 0.0024, border: 0.0045, top: 2.284, cell: 0.00025 };
/** The fret's outline: above an arc concentric with the door's, below the swan necks (inset), +-x to where they meet. */
export function fretRegion() {
  const sw = swanCurve(0.001), cy = SIGHT.cy, R = FRET.arch, floor = SIGHT.yS + HDOOR.rail + 0.016;
  // the lower edge of the swan neck's band at x (the right one; mirrored for x < 0)
  const under = (x: number) => { const ax = Math.abs(x); if (ax <= sw[sw.length - 1][0]) return FRET.top; let best = sw[0][1]; for (let i = 1; i < sw.length; i++) { const [x0, y0] = sw[i - 1], [x1, y1] = sw[i]; if ((x0 - ax) * (x1 - ax) <= 0 && x0 !== x1) { best = y0 + (y1 - y0) * (ax - x0) / (x1 - x0); break; } } return best; };
  const above = (x: number) => Math.max(floor, Math.abs(x) < R ? cy + Math.sqrt(R * R - x * x) : cy);
  return { under, above, xmax: HDOOR.hw - 0.008 };
}
/** Signed distance (m) from the fret's wood: positive in the voids (cut away), negative in the wood. Every piece of wood is
 *  joined to the border (bars, bosses), so nothing falls out once it is pierced. */
function fretField(x: number, y: number, reg: ReturnType<typeof fretRegion>) {
  const F = FRET, lo = reg.above(x) + F.inset, hi = Math.min(reg.under(x) - F.inset, F.top);
  const edge = Math.min(y - lo, hi - y, reg.xmax - F.inset - Math.abs(x)) - F.border;      // < 0: the border bar or outside
  // the lattice: bars on the two diagonals (spacing q), a round boss at every crossing with an eye pierced through it
  const q = F.pitch / Math.SQRT2, yc = 2.15, u = (x + (y - yc)) / Math.SQRT2, v = (x - (y - yc)) / Math.SQRT2;
  const ku = Math.round(u / q), kv = Math.round(v / q), du = Math.abs(u - ku * q), dv = Math.abs(v - kv * q);
  const cx = (ku * q + kv * q) / Math.SQRT2, cyy = (ku * q - kv * q) / Math.SQRT2 + yc, rr = Math.hypot(x - cx, y - cyy);
  const d = rr < F.eye ? F.eye - rr : Math.min(Math.min(du, dv) - F.bar / 2, rr - F.boss);
  return Math.min(d, edge);
}
/** The silk behind the fret: the fret's region grown by `grow` (counter-clockwise [x', y]). */
export function silkOutline(grow = 0.006, n = 60) {
  const reg = fretRegion(), xm = reg.xmax - FRET.inset + grow, lo: number[][] = [], hi: number[][] = [];
  for (let i = 0; i <= n; i++) { const x = -xm + 2 * xm * i / n; lo.push([x, reg.above(x) + FRET.inset - grow]); hi.push([x, Math.min(reg.under(x) - FRET.inset, FRET.top) + grow]); }
  return P2([...lo, ...hi.reverse()]);
}
/** The voids as closed polygons [x', y] (counter-clockwise), traced at FRET.cell and simplified to tol. */
export function fretVoids(tol = 0.00012) {
  const reg = fretRegion(), c = FRET.cell, x0 = -reg.xmax, x1 = reg.xmax, y0 = FRET.arch * 0.2 + SIGHT.cy, y1 = FRET.top;
  const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1, f = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * c, y = y0 + j * c;
    f[j * nx + i] = i === 0 || j === 0 || i === nx - 1 || j === ny - 1 ? -1 : fretField(x, y, reg);
  }
  return P2s(marching(f, nx, ny, x0, y0, c).map(l => rdp(l, tol)).filter(l => l.length >= 4 && Math.abs(polyArea(l)) > 3e-6));
}
const P2s = (ls: number[][][]) => ls.map(P2);
export const polyArea = (p: number[][]) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return s / 2; };
/** Marching squares: closed loops where f crosses 0 (f > 0 inside), counter-clockwise around the positive regions. */
function marching(f: Float32Array, nx: number, ny: number, x0: number, y0: number, c: number) {
  const at = (i: number, j: number) => f[j * nx + i];
  // crossing points on cell edges, keyed by edge id; segments from each cell (oriented: positive on the left)
  const ekey = (i: number, j: number, dir: number) => (j * nx + i) * 2 + dir;          // dir 0: edge (i,j)-(i+1,j); 1: (i,j)-(i,j+1)
  const pt = new Map<number, number[]>(), next = new Map<number, number>();
  const cross = (i: number, j: number, dir: number) => {
    const k = ekey(i, j, dir); if (pt.has(k)) return k;
    const a = at(i, j), b = dir === 0 ? at(i + 1, j) : at(i, j + 1), t = a / (a - b);
    pt.set(k, dir === 0 ? [x0 + (i + t) * c, y0 + j * c] : [x0 + i * c, y0 + (j + t) * c]); return k;
  };
  for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const v0 = at(i, j) > 0 ? 1 : 0, v1 = at(i + 1, j) > 0 ? 1 : 0, v2 = at(i + 1, j + 1) > 0 ? 1 : 0, v3 = at(i, j + 1) > 0 ? 1 : 0, code = v0 | v1 << 1 | v2 << 2 | v3 << 3;
    if (code === 0 || code === 15) continue;
    const B = () => cross(i, j, 0), R = () => cross(i + 1, j, 1), T = () => cross(i, j + 1, 0), L = () => cross(i, j, 1);
    const seg = (a: number, b: number) => next.set(a, b);
    // (positive region kept on the left of each segment: loops run counter-clockwise round the voids)
    switch (code) {
      case 1: seg(L(), B()); break; case 2: seg(B(), R()); break; case 3: seg(L(), R()); break; case 4: seg(R(), T()); break;
      case 5: { const m = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4; if (m > 0) { seg(L(), T()); seg(R(), B()); } else { seg(L(), B()); seg(R(), T()); } break; }
      case 6: seg(B(), T()); break; case 7: seg(L(), T()); break; case 8: seg(T(), L()); break; case 9: seg(T(), B()); break;
      case 10: { const m = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4; if (m > 0) { seg(B(), L()); seg(T(), R()); } else { seg(B(), R()); seg(T(), L()); } break; }
      case 11: seg(T(), R()); break; case 12: seg(R(), L()); break; case 13: seg(R(), B()); break; case 14: seg(B(), L()); break;
    }
  }
  const loops: number[][][] = [], seen = new Set<number>();
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    const loop: number[][] = []; let k: number | undefined = s;
    while (k !== undefined && !seen.has(k)) { seen.add(k); loop.push(pt.get(k)!); k = next.get(k); }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}
/** Ramer-Douglas-Peucker on a closed loop. */
function rdp(loop: number[][], tol: number) {
  const n = loop.length; if (n < 8) return loop;
  // split at the two points furthest apart
  let a = 0, b = 0, best = -1; for (let i = 0; i < n; i += Math.max(1, n >> 6)) for (let j = 0; j < n; j++) { const d = Math.hypot(loop[i][0] - loop[j][0], loop[i][1] - loop[j][1]); if (d > best) { best = d; a = i; b = j; } }
  if (a > b) [a, b] = [b, a];
  const run = (pts: number[][]): number[][] => {
    if (pts.length < 3) return pts;
    const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], L = Math.hypot(bx - ax, by - ay) || 1e-12;
    let k = -1, dm = 0; for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L; if (d > dm) { dm = d; k = i; } }
    if (dm <= tol) return [pts[0], pts[pts.length - 1]];
    const l = run(pts.slice(0, k + 1)), r = run(pts.slice(k)); return [...l.slice(0, -1), ...r];
  };
  const first = run(loop.slice(a, b + 1)), second = run([...loop.slice(b), ...loop.slice(0, a + 1)]);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

// ------------------------------------------------------------------ inlay: artwork for clockwork:paint (metres in the face's
// own frame: origin at the face's centre, x across, y up). Layers: 0 boxwood (stringing, the shell), 1 crossbanding whose
// grain runs across the face's own (the side bands of an upright panel), 2 crossbanding with the face's grain (top and
// bottom bands), 3 dark lines (the shell's flutes, scorched beside them by the material).
type Art = { strokes: any[]; fills: any[]; dots: any[] };
/** A rectangle's border band (mitred) as four trapezoids, and the stringing lines either side. */
function bandArt(art: Art, hw: number, hh: number, out: number, inn: number, w: number, lines: number[]) {
  const o = [hw - out, hh - out], i = [hw - inn, hh - inn];
  art.fills.push({ poly: [[-o[0], -o[1]], [-i[0], -i[1]], [-i[0], i[1]], [-o[0], o[1]]], layer: 1 });
  art.fills.push({ poly: [[o[0], -o[1]], [o[0], o[1]], [i[0], i[1]], [i[0], -i[1]]], layer: 1 });
  art.fills.push({ poly: [[-o[0], -o[1]], [o[0], -o[1]], [i[0], -i[1]], [-i[0], -i[1]]], layer: 2 });
  art.fills.push({ poly: [[-o[0], o[1]], [-i[0], i[1]], [i[0], i[1]], [o[0], o[1]]], layer: 2 });
  for (const d of lines) art.strokes.push({ p: [[-hw + d, -hh + d], [hw - d, -hh + d], [hw - d, hh - d], [-hw + d, hh - d]], w, closed: true, layer: 0 });
}
export const STRING = 0.0013;                                // a boxwood line's width
/** The trunk door's front: crossbanding with stringing either side, a ring of stringing round the lenticle. */
export function doorArt(hw: number, hh: number, lent: number[]) {
  const art: Art = { strokes: [], fills: [], dots: [] };
  bandArt(art, hw, hh, 0.0045, 0.029, STRING, [0.0045, 0.029]);
  art.strokes.push({ p: circle(lent[0], lent[1], lent[2], 160), w: STRING, closed: true, layer: 0 });
  return art;
}
/** The base's raised panel: crossbanding and stringing, and in the middle an oval of stringing round a shaded shell: a fan
 *  of flutes from a hinge, scalloped at its rim, with dark lines between the flutes (the material scorches beside them). */
export function panelArt(hw: number, hh: number) {
  const art: Art = { strokes: [], fills: [], dots: [] };
  bandArt(art, hw, hh, 0.004, 0.027, STRING, [0.004, 0.027]);
  const ea = 0.082, eb = 0.064, ell = (a: number, b: number, n = 200) => Array.from({ length: n }, (_, i) => [a * Math.cos(2 * Math.PI * i / n), b * Math.sin(2 * Math.PI * i / n)]);
  art.strokes.push({ p: P2(ell(ea, eb)), w: STRING, closed: true, layer: 0 });
  art.strokes.push({ p: P2(ell(ea - 0.004, eb - 0.004)), w: 0.0008, closed: true, layer: 3 });
  // the shell: a fan from the hinge (0, hy) over angles 12..168 degrees, N flutes, each ending in a round lobe
  const hy = -0.036, R = 0.071, N = 15, a0 = 14 * D, a1 = 166 * D, rim: number[][] = [];
  for (let k = 0; k < N; k++) {
    const t0 = a0 + (a1 - a0) * k / N, t1 = a0 + (a1 - a0) * (k + 1) / N, tm = (t0 + t1) / 2, Rk = R * (0.86 + 0.14 * Math.sin(Math.PI * (k + 0.5) / N));
    // the lobe: a half-ellipse bulging past the flute's ends
    for (let i = 0; i <= 10; i++) { const s = i / 10, a = t0 + (t1 - t0) * s, bulge = Math.sin(Math.PI * s) * 0.075 * Rk; rim.push([Math.cos(a) * (Rk + bulge), hy + Math.sin(a) * (Rk + bulge) * 0.92]); }
    void tm;
  }
  const shell = P2([[0, hy], ...rim.reverse()]);
  art.fills.push({ poly: shell, layer: 0 });
  art.strokes.push({ p: shell, w: 0.0007, closed: true, layer: 3 });
  for (let k = 1; k < N; k++) {
    const t = a1 - (a1 - a0) * k / N, Rk = R * (0.86 + 0.14 * Math.sin(Math.PI * k / N));
    const pts = Array.from({ length: 9 }, (_, i) => { const s = 0.06 + 0.94 * i / 8, bend = 0.035 * Math.sin(Math.PI * s) * Math.cos(t); return [Math.cos(t + bend) * Rk * s, hy + Math.sin(t + bend) * Rk * s * 0.92]; });
    art.strokes.push({ p: P2(pts), w: pts.map((_, i) => 0.00025 + 0.0006 * i / 8), layer: 3 });
  }
  // the hinge: a small half-round ear with three lines
  const ear = P2([...arc(0, hy, 0.013, Math.PI, 2 * Math.PI, 24)].map(([x, y]) => [x, y + 0.0015]));
  art.fills.push({ poly: [...ear, [0.013, hy + 0.0015]], layer: 0 });
  art.strokes.push({ p: ear, w: 0.0006, layer: 3 });
  for (const t of [-0.6, 0, 0.6]) art.strokes.push({ p: P2([[0, hy + 0.001], [Math.sin(t) * 0.011, hy + 0.001 - Math.cos(t) * 0.0105]]), w: 0.0005, layer: 3 });
  return art;
}

// ------------------------------------------------------------------ what goes inside the case (for clearance checks)
export const INSIDE = {
  pendulum: { x: 0, z: MOVEMENT.pendulum.suspension[2], bobY: MOVEMENT.pendulum.suspension[1] - MOVEMENT.pendulum.L, bobR: MOVEMENT.pendulum.bob.r, bobT: MOVEMENT.pendulum.bob.thick },
  weights: { x: 0.065 },
};
