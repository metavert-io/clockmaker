// grainframe: where each point of an unwrapped part lies in its board's own frame (along the grain, across the face, depth
// below the face), written as three affine functions of the texture coordinates, one set per chart. A page then draws wood
// grain in uv space: along = dot(ga, vec3(uv, 1)), across = dot(gb, ...), depth = dot(gc, ...), so the grain runs wherever
// the unwrap put the chart, turned and scaled as it was packed; a seam between two charts of one board lines up, because
// both map back to the same board. A flat chart is an exact similarity of its face, so its fit is exact; on a curved chart
// (a moulding's profile) the fit is the best affine one, and what the unwrap stretched shows as the fit's residual.
//
// Prim attributes (per face; usually the same over a board): gaxis (f32x3, the grain's direction), gnorm (f32x3, the
// board's face normal), gorigin (f32x3, a point on its face), gseed (f32, the board's own log). Missing ones: the axis is the
// chart's longest extent, the normal its mean normal, the origin its centre, the seed 0.
const V = {
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

/** Least squares t ~ a u + b v + c over the samples; returns [a, b, c] (or [0, 0, mean] if the uvs are degenerate). */
export function fitAffine(U, Vv, T) {
  let suu = 0, suv = 0, svv = 0, su = 0, sv = 0, n = U.length, sut = 0, svt = 0, st = 0;
  for (let i = 0; i < n; i++) { const u = U[i], v = Vv[i], t = T[i]; suu += u * u; suv += u * v; svv += v * v; su += u; sv += v; sut += u * t; svt += v * t; st += t; }
  const M = [[suu, suv, su], [suv, svv, sv], [su, sv, n]], r = [sut, svt, st];
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  if (!(Math.abs(D) > 1e-30)) return [0, 0, n ? st / n : 0];
  const col = k => M.map((row, i) => row.map((x, j) => (j === k ? r[i] : x)));
  return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
}

export default {
  name: 'grainframe', version: 2, category: 'modify',
  summary: "Each point's place in its board's frame (along the grain, across the face, depth below it) as affine functions of uv, one set per chart, for drawing wood grain through the unwrap (daedala/nodes/wood's woodGrain in a page). Reports how far each chart's uv strays from its board (the unwrap's stretch, seen along the grain).",
  inputs: { min: 1, max: 1, doc: "An unwrapped mesh: point uv (uv op, output 'point') and prim chart; prim gaxis, gnorm, gorigin, gseed per board." },
  settings: {
    uv: { type: 'string', default: 'uv', doc: 'The point attribute holding the texture coordinates.' },
    chart: { type: 'string', default: 'chart', doc: 'The prim attribute naming each face\'s chart (the uv op writes chart).' },
    tolerance: { type: 'number', default: 0.0002, min: 0, doc: 'A chart whose one affine fit strays further than this (m) along the grain is fitted face by face of its board instead (its shared points split, keeping their uv).' },
  },
  reads: ['P', 'uv', 'prim chart, gaxis, gnorm, gorigin, gseed'],
  writes: ['point ga, gb, gc (f32x3: along, across, depth = dot(g, [u, v, 1]), metres)', 'point seed (f32)', 'detail.grainframe'],
  example: "g.op('clockwork:grainframe', 'case_grain', unwrapped)",
  pitfalls: ["Points must belong to one chart each: use the uv op's 'point' output (points split along seams).", 'Give every board its own gseed, or neighbouring boards show the same log.'],
  cook(ctx, [src], s) {
    let g = src.clone();
    if (!g.points.has(s.uv)) ctx.fail('missing_attribute', `grainframe needs point attribute '${s.uv}'.`, { hint: "Unwrap first: g.uv(name, part, { output: 'point' })." });
    const pa = n => (g.prims.has(n) ? g.prims.data(n) : null), at = (a, k) => [a[k * 3], a[k * 3 + 1], a[k * 3 + 2]];
    const chartOf = g.prims.has(s.chart) ? g.prims.data(s.chart) : null;
    const gaxis = pa('gaxis'), gnorm = pa('gnorm'), gorigin = pa('gorigin'), gseed = pa('gseed');
    // a polygon's place on its board: which of the board's six face directions it faces most (+-along, +-across, +-normal)
    const P0 = g.P;
    const faceDir = p => {
      const a = g.primStart[p], b = g.primStart[p + 1]; let x = 0, y = 0, z = 0;
      for (let v = a; v < b; v++) { const i = g.vertPoint[v] * 3, j = g.vertPoint[v + 1 < b ? v + 1 : a] * 3; x += (P0[i + 1] - P0[j + 1]) * (P0[i + 2] + P0[j + 2]); y += (P0[i + 2] - P0[j + 2]) * (P0[i] + P0[j]); z += (P0[i] - P0[j]) * (P0[i + 1] + P0[j + 1]); }
      const ax = V.unit(gaxis ? at(gaxis, p) : [1, 0, 0]), nr = V.unit(gnorm ? at(gnorm, p) : [0, 1, 0]), ac = V.unit(V.cross(nr, ax)), n = [x, y, z];
      const d = [V.dot(n, ax), V.dot(n, ac), V.dot(n, nr)], k = [0, 1, 2].reduce((m, i) => (Math.abs(d[i]) > Math.abs(d[m]) ? i : m), 2);
      return k * 2 + (d[k] < 0 ? 1 : 0);
    };
    // fit one set of affine maps uv -> (along, across, depth) over a list of points (each with its first prim, for the frame)
    const fitGroup = (pts, prim0) => {
      const uv = g.points.data(s.uv), P = g.P;
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], cen = [0, 0, 0];
      for (const i of pts) for (let k = 0; k < 3; k++) { const x = P[i * 3 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); cen[k] += x / pts.length; }
      const ext = V.sub(hi, lo), longest = ext[0] >= ext[1] && ext[0] >= ext[2] ? [1, 0, 0] : ext[1] >= ext[2] ? [0, 1, 0] : [0, 0, 1];
      const axis = V.unit(gaxis ? at(gaxis, prim0) : longest);
      let nrm = gnorm ? V.unit(at(gnorm, prim0)) : null;
      if (!nrm) { const ax2 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nrm = V.unit(V.cross(axis, V.cross(ax2, axis))); }
      const across = V.unit(V.cross(nrm, axis)), org = gorigin ? at(gorigin, prim0) : cen;
      const U = [], W = [], A = [], B = [], C = [];
      for (const i of pts) { const d = V.sub([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], org); U.push(uv[i * 2]); W.push(uv[i * 2 + 1]); A.push(V.dot(d, axis)); B.push(V.dot(d, across)); C.push(-V.dot(d, nrm)); }
      const fa = fitAffine(U, W, A), fb = fitAffine(U, W, B), fc = fitAffine(U, W, C);
      let worst = 0, sum = 0;
      for (let k = 0; k < pts.length; k++) { const r = Math.abs(fa[0] * U[k] + fa[1] * W[k] + fa[2] - A[k]); worst = Math.max(worst, r); sum += r; }
      let ul = [Infinity, Infinity], uh = [-Infinity, -Infinity]; for (let k = 0; k < U.length; k++) { ul = [Math.min(ul[0], U[k]), Math.min(ul[1], W[k])]; uh = [Math.max(uh[0], U[k]), Math.max(uh[1], W[k])]; }
      return { fa, fb, fc, worst, sum, n: pts.length, seed: gseed ? gseed[prim0] : 0, info: { points: pts.length, uv: [ul, uh].map(x => x.map(v => +v.toFixed(5))), size: ext.map(v => +v.toFixed(4)), prim0 } };
    };
    // first pass: one fit a chart; charts whose fit strays more than `tolerance` (a band of bevel and wall wrapped round a
    // board's corner: along the grain is not one affine function of its uv) are fitted face direction by face direction,
    // their shared points split (the copies keep the same uv, so no seam shows; each side gets its own exact map)
    const groupOfPrim = new Int32Array(g.primCount);
    const chartPts = new Map(), firstPrim = new Map();
    for (let p = 0; p < g.primCount; p++) { const c = chartOf ? chartOf[p] : 0; if (!firstPrim.has(c)) firstPrim.set(c, p); let L = chartPts.get(c); if (!L) chartPts.set(c, (L = new Set())); for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) L.add(g.vertPoint[v]); }
    const splitCharts = new Set();
    for (const [c, set] of chartPts) { const f = fitGroup([...set], firstPrim.get(c)); if (f.worst > s.tolerance) splitCharts.add(c); }
    for (let p = 0; p < g.primCount; p++) { const c = chartOf ? chartOf[p] : 0; groupOfPrim[p] = splitCharts.has(c) ? c * 8 + faceDir(p) : c * 8 + 7; }
    let splitPoints = 0;
    if (splitCharts.size) {
      const key = new Map(), src2 = [], vp = new Uint32Array(g.vertCount);
      for (let p = 0; p < g.primCount; p++) for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) {
        const i = g.vertPoint[v], k = i * 64 + (groupOfPrim[p] & 7) + 8 * (splitCharts.has(chartOf ? chartOf[p] : 0) ? 1 : 0);
        let id = key.get(k); if (id === undefined) { id = src2.length; key.set(k, id); src2.push(i); }
        vp[v] = id;
      }
      splitPoints = src2.length - g.pointCount;
      const used = new Set(); for (let v = 0; v < g.vertCount; v++) used.add(g.vertPoint[v]);
      for (let i = 0; i < g.pointCount; i++) if (!used.has(i)) src2.push(i);    // (loose points kept)
      const pts = g.points.select(src2), start = g.primStart.slice(), closed = g.primClosed.slice(), prims = g.prims, verts = g.verts, detail = g.detail, fields = g.fields;
      const h = new g.constructor(); h.points = pts; h.setTopology(start, vp, closed); h.prims = prims; h.verts = verts; h.detail = detail; h.fields = fields;
      g = h;
    }
    const np = g.pointCount, ga = new Float32Array(np * 3), gb = new Float32Array(np * 3), gc = new Float32Array(np * 3), seed = new Float32Array(np);
    const groups = new Map(), gfirst = new Map();
    for (let p = 0; p < g.primCount; p++) { const k = groupOfPrim[p]; if (!gfirst.has(k)) gfirst.set(k, p); let L = groups.get(k); if (!L) groups.set(k, (L = new Set())); for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) L.add(g.vertPoint[v]); }
    let worst = 0, sum = 0, count = 0, worstInfo = null;
    for (const [k, set] of groups) {
      const pts = [...set], f = fitGroup(pts, gfirst.get(k));
      if (f.worst > worst) worstInfo = f.info;
      worst = Math.max(worst, f.worst); sum += f.sum; count += f.n;
      for (const i of pts) { ga.set(f.fa, i * 3); gb.set(f.fb, i * 3); gc.set(f.fc, i * 3); seed[i] = f.seed; }
    }
    g.points.set('ga', 'f32', 3, ga); g.points.set('gb', 'f32', 3, gb); g.points.set('gc', 'f32', 3, gc); g.points.set('seed', 'f32', 1, seed);
    g.detail.grainframe = { charts: chartPts.size, splitCharts: splitCharts.size, splitPoints, residual: { max: +worst.toExponential(3), mean: +(count ? sum / count : 0).toExponential(3) }, worst: worstInfo };
    return g;
  },
};
