// toolframe: where each point of an unwrapped tool lies along its tool and across its face, in metres, written as affine
// functions of the texture coordinates (as grainframe does for boards), for materials that draw what a tool's maker cut
// into it: a file's teeth, grind marks along a blade, a knurl round a screw head, the grain of a turned handle.
//
// Three ways to make the frame (mode):
//   'conformal' (files, blades): per chart, `along` is fitted to the uv (least squares) and `across` is the same map turned a
//     quarter turn in uv space: on a flat face that is exact, and round a half-round file's back (a developable chart, laid
//     flat by the unwrap) it is the distance round the curve, so teeth cut across the back keep their pitch all the way
//     round (a projection would squeeze them at the sides). The quarter turn's sense is taken from the chart's largest face.
//   'chart' (boards): along, across and depth each fitted to the uv (grainframe's way).
//   'point' (turned things): every point carries its own along, across and depth as the constant term (the uv terms zero),
//     so round a turned handle the frame follows the curve exactly (piecewise linear between points), where one affine map
//     per chart could not.
// The page computes along = dot(a, vec3(uv, 1)), across = dot(b, ...), depth = dot(c, ...).
//
// Prim attributes per face (usually one value over a tool): <axis> (f32x3, the tool's long axis), <normal> (f32x3, the face
// normal the across direction is taken in: missing, each chart's largest face's own), <origin> (f32x3: along = 0 there),
// <seed> (f32). `carry` names prim attributes copied to the points, chart by chart from its largest face (a file's cut).
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Least squares t ~ a u + b v + c; returns [a, b, c] (or [0, 0, mean] when the uvs are degenerate). */
function fitAffine(U, W, T) {
  let suu = 0, suv = 0, svv = 0, su = 0, sv = 0, sut = 0, svt = 0, st = 0; const n = U.length;
  for (let i = 0; i < n; i++) { const u = U[i], v = W[i], t = T[i]; suu += u * u; suv += u * v; svv += v * v; su += u; sv += v; sut += u * t; svt += v * t; st += t; }
  const M = [[suu, suv, su], [suv, svv, sv], [su, sv, n]], r = [sut, svt, st];
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  if (!(Math.abs(D) > 1e-30)) return [0, 0, n ? st / n : 0];
  const col = k => M.map((row, i) => row.map((x, j) => (j === k ? r[i] : x)));
  return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
}

export default {
  name: 'toolframe', version: 2, category: 'modify',
  summary: "Each point's place along a tool and across its face (and depth below it) in metres, as affine functions of uv: per chart conformal (a file's teeth keep their pitch round a curved back), per chart fitted, or per point (turned handles). For materials that draw cut teeth, grind marks or grain through the unwrap.",
  inputs: { min: 1, max: 1, doc: "An unwrapped mesh: point uv (uv op, output 'point'), prim chart; prim <axis> (and optionally <normal>, <origin>, <seed>) per face." },
  settings: {
    mode: { type: 'enum', values: ['conformal', 'chart', 'point'], default: 'conformal', doc: "'conformal': along fitted, across its quarter turn (exact round a developable chart); 'chart': each fitted; 'point': per-point values (round things)." },
    out: { type: 'strings', default: ['fa', 'fb', 'fc'], doc: "Names of the three point attributes written (along, across, depth), f32x3 each; '' for depth leaves it out." },
    seedOut: { type: 'string', default: '', doc: 'Point attribute for the seed (f32); empty: none.' },
    axis: { type: 'string', default: 'gaxis', doc: 'Prim attribute: the long axis.' },
    normal: { type: 'string', default: 'gnorm', doc: "Prim attribute: the face normal across is taken in (missing: the chart's largest face's)." },
    origin: { type: 'string', default: 'gorigin', doc: 'Prim attribute: a point at along = across = depth = 0.' },
    seed: { type: 'string', default: 'gseed', doc: 'Prim attribute: a number per tool or board.' },
    carry: { type: 'strings', default: [], doc: 'Prim attributes copied to points, per chart from its largest face (f32, f32xN).' },
    uv: { type: 'string', default: 'uv', doc: 'The point attribute holding the texture coordinates.' },
    chart: { type: 'string', default: 'chart', doc: "The prim attribute naming each face's chart." },
    machined: { type: 'string', default: '', doc: "A vertex attribute (f32) written 1 on faces a boolean cut (prim operand > 0: a casting's machined faces, a drilled hole's wall), 0 elsewhere. Empty: none." },
    edge: { type: 'string', default: 'edge', doc: "A vertex attribute (f32) written 1 on the corners of bevel strips and corner patches (prim bevel > 0), 0 elsewhere: where edges wear bright. Empty: none." },
  },
  reads: ['P', 'uv', 'prim chart, <axis>, <normal>, <origin>, <seed>, carry'],
  writes: ['point <out> (3 x f32x3)', 'point <seedOut>', 'point <carry>', 'detail.toolframe'],
  example: "g.op('clockwork:toolframe', 'file_frame', unwrapped, { mode: 'conformal', carry: ['cut'] })",
  pitfalls: ["Points must belong to one chart each: unwrap with output 'point'.", "'conformal' assumes the unwrap is a similarity of each chart (flat faces and developable sheets are): detail.toolframe.across.max says how far across strays from the face's own across direction on flat charts."],
  cook(ctx, [src], s) {
    const g = src.clone(), np = g.pointCount, P = g.P;
    if (!g.points.has(s.uv)) ctx.fail('missing_attribute', `toolframe needs point attribute '${s.uv}'.`, { hint: "Unwrap first: g.uv(name, part, { output: 'point' })." });
    if (!g.prims.has(s.axis)) ctx.fail('missing_attribute', `toolframe needs prim attribute '${s.axis}' (the tool's long axis).`);
    if (s.out.length !== 3) ctx.fail('bad_setting', 'out names three attributes (along, across, depth).');
    const uv = g.points.data(s.uv), chartOf = g.prims.has(s.chart) ? g.prims.data(s.chart) : null;
    const pa = n => (n && g.prims.has(n) ? g.prims.get(n) : null);
    const A = pa(s.axis), Nm = pa(s.normal), O = pa(s.origin), S = pa(s.seed);
    const at = (a, k) => [a.data[k * 3], a.data[k * 3 + 1], a.data[k * 3 + 2]];
    // each face's area and normal (Newell)
    const nPrim = g.primCount, area = new Float64Array(nPrim), fN = new Float64Array(nPrim * 3);
    for (let p = 0; p < nPrim; p++) {
      let x = 0, y = 0, z = 0; const a = g.primStart[p], b = g.primStart[p + 1];
      for (let v = a; v < b; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a]; x += (P[i * 3 + 1] - P[j * 3 + 1]) * (P[i * 3 + 2] + P[j * 3 + 2]); y += (P[i * 3 + 2] - P[j * 3 + 2]) * (P[i * 3] + P[j * 3]); z += (P[i * 3] - P[j * 3]) * (P[i * 3 + 1] + P[j * 3 + 1]); }
      const l = Math.hypot(x, y, z); area[p] = l / 2; if (l > 0) { fN[p * 3] = x / l; fN[p * 3 + 1] = y / l; fN[p * 3 + 2] = z / l; }
    }
    // charts: their points and their largest face
    const ptChart = new Int32Array(np).fill(-1), big = new Map();
    for (let p = 0; p < nPrim; p++) {
      const c = chartOf ? chartOf[p] : 0;
      const cur = big.get(c); if (cur === undefined || area[p] > area[cur]) big.set(c, p);
      for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) { const i = g.vertPoint[v]; if (ptChart[i] < 0) ptChart[i] = c; }
    }
    const charts = new Map();
    for (let i = 0; i < np; i++) { if (ptChart[i] < 0) continue; let l = charts.get(ptChart[i]); if (!l) charts.set(ptChart[i], (l = [])); l.push(i); }
    const fa = new Float32Array(np * 3), fb = new Float32Array(np * 3), fc = new Float32Array(np * 3), seed = new Float32Array(np);
    const carried = s.carry.map(name => { const a = g.prims.get(name); return { a, out: new Float32Array(np * a.size) }; });
    let worst = 0, acrossWorst = 0, flatCharts = 0, degenerate = 0, worstCut = 0, worstFlat = 0; const report = [];
    for (const [c, pts] of charts) {
      const p0 = big.get(c), axis = unit(at(A, p0));
      const given = Nm ? at(Nm, p0) : [0, 0, 0];
      let nrm = Math.hypot(...given) > 1e-6 ? unit(given) : [fN[p0 * 3], fN[p0 * 3 + 1], fN[p0 * 3 + 2]];   // (zero: the face's own)
      // the across direction lies in the face: the normal made square to the axis
      nrm = unit(sub(nrm, axis.map(x => x * dot(nrm, axis))));
      const across = unit(cross(nrm, axis)), org = O ? at(O, p0) : [0, 0, 0];
      const U = [], W = [], AL = [], AC = [], DE = [];
      for (const i of pts) { const d = sub([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], org); U.push(uv[i * 2]); W.push(uv[i * 2 + 1]); AL.push(dot(d, axis)); AC.push(dot(d, across)); DE.push(-dot(d, nrm)); }
      let ka, kb, kc;
      if (s.mode === 'point') {
        pts.forEach((i, k) => { fa.set([0, 0, AL[k]], i * 3); fb.set([0, 0, AC[k]], i * 3); fc.set([0, 0, DE[k]], i * 3); });
      } else {
        ka = fitAffine(U, W, AL); kc = fitAffine(U, W, DE);
        const grad = Math.hypot(ka[0], ka[1]);
        if (s.mode === 'conformal' && grad > 1e-9) {
          // across: along's gradient turned a quarter in uv, its sense from the largest face's own edges
          let sgn = 1, best = 0;
          const a0 = g.primStart[p0], b0 = g.primStart[p0 + 1];
          for (let v = a0; v < b0; v++) {
            const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b0 ? v + 1 : a0];
            const d3 = dot(sub([P[j * 3], P[j * 3 + 1], P[j * 3 + 2]], [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), across);
            const d2 = -ka[1] * (uv[j * 2] - uv[i * 2]) + ka[0] * (uv[j * 2 + 1] - uv[i * 2 + 1]);
            if (Math.abs(d3) > best) { best = Math.abs(d3); sgn = d3 * d2 >= 0 ? 1 : -1; }
          }
          const bu = -ka[1] * sgn, bv = ka[0] * sgn;
          let off = 0; pts.forEach((_, k) => { off += AC[k] - (bu * U[k] + bv * W[k]); }); off /= pts.length;
          kb = [bu, bv, off];
          // on a flat chart across must match the projection: how far it strays says how good the unwrap is
          const flat = pts.every((_, k) => Math.abs(DE[k] - DE[0]) < 1e-6);
          if (flat) { flatCharts++; pts.forEach((_, k) => { acrossWorst = Math.max(acrossWorst, Math.abs(kb[0] * U[k] + kb[1] * W[k] + kb[2] - AC[k])); }); }
        } else { kb = fitAffine(U, W, AC); if (grad <= 1e-9) degenerate++; }
        let cw = 0;
        pts.forEach((i, k) => { cw = Math.max(cw, Math.abs(ka[0] * U[k] + ka[1] * W[k] + ka[2] - AL[k])); fa.set(ka, i * 3); fb.set(kb, i * 3); fc.set(kc, i * 3); });
        worst = Math.max(worst, cw);
        // charts that carry something (a file's cut: kind > 0 in its second value) are the ones a material draws on
        const cuts = carried.length && carried[0].a.size > 1 && carried[0].a.data[p0 * carried[0].a.size + 1] > 0;
        if (cuts) worstCut = Math.max(worstCut, cw);
        if (pts.every((_, k) => Math.abs(DE[k] - DE[0]) < 1e-6)) worstFlat = Math.max(worstFlat, cw);
        report.push({ chart: c, max: cw, n: pts.length, cuts });
      }
      const sd = S ? S.data[p0] : 0;
      for (const i of pts) seed[i] = sd;
      for (const { a, out } of carried) for (const i of pts) for (let k = 0; k < a.size; k++) out[i * a.size + k] = a.data[p0 * a.size + k];
    }
    g.points.set(s.out[0], 'f32', 3, fa); g.points.set(s.out[1], 'f32', 3, fb); if (s.out[2]) g.points.set(s.out[2], 'f32', 3, fc);
    if (s.seedOut) g.points.set(s.seedOut, 'f32', 1, seed);
    carried.forEach(({ a, out }, k) => g.points.set(s.carry[k], 'f32', a.size, out));
    if (s.machined && g.prims.has('operand')) {
      const op = g.prims.data('operand'), e = new Float32Array(g.vertCount);
      for (let p = 0; p < nPrim; p++) if (op[p] > 0) for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) e[v] = 1;
      g.verts.set(s.machined, 'f32', 1, e);
    }
    if (s.edge && g.prims.has('bevel')) {
      const bev = g.prims.data('bevel'), e = new Float32Array(g.vertCount);
      for (let p = 0; p < nPrim; p++) if (bev[p] > 0) for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) e[v] = 1;
      g.verts.set(s.edge, 'f32', 1, e);
    }
    report.sort((a, b) => b.max - a.max);
    g.detail.toolframe = { charts: charts.size, mode: s.mode, along: { max: +worst.toExponential(3), flat: +worstFlat.toExponential(3), carried: +worstCut.toExponential(3), worst: report.slice(0, 4).map(r => ({ ...r, max: +r.max.toExponential(2) })) }, across: { max: +acrossWorst.toExponential(3), flatCharts }, degenerate };
    return g;
  },
};
