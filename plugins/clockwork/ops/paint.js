// paint: flat artwork (strokes of a pen or brush, filled shapes, dots) drawn onto a part through its texture coordinates.
// The artwork is laid out in a plane of the part's own (the frame: origin and two axes, in metres); every texel of the
// atlas finds the triangle that covers it in uv space, the point of the part there, and that point's place in the artwork,
// and stores the signed distance to the nearest ink (negative inside), up to the spread either side. A page turns that into
// crisp paint at any magnification (coverage = smoothstep over fwidth of the distance): numerals on a dial seen from ten
// centimetres, ink on paper. So the artwork lines up only if the unwrap is right: a stretched or seamed chart shows as
// stretched or broken paint.
//
// art: { strokes: [{ p: [[x, y], ...], w: width or [per point], layer, closed }], fills: [{ poly: [[x, y], ...], holes:
// [[...]], layer }], dots: [{ c: [x, y], r, layer }] } in the frame's metres. Layers 0..3 are separate inks (black paint, red,
// gilt...): field layers d0..d3, 0.5 at the ink's edge, 1 at spread/2 inside, 0 at spread/2 outside.
import { Field, Geometry } from 'daedala';

const segDist = (px, py, ax, ay, bx, by) => {
  const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
  let t = l2 > 0 ? ((px - ax) * ex + (py - ay) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - ax - ex * t, dy = py - ay - ey * t;
  return [Math.sqrt(dx * dx + dy * dy), t];
};
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

/** The artwork's ink as a distance function: build once, ask (x, y, layer) -> signed distance (m, negative inside), capped at reach. */
export function inkField(art, reach) {
  const segs = [];     // [ax, ay, bx, by, wa, wb, layer, kind 0 stroke | 1 fill edge]
  for (const s of art.strokes ?? []) {
    const n = s.p.length, w = k => (Array.isArray(s.w) ? s.w[k] : s.w ?? 0.0005);
    if (n === 1) segs.push([s.p[0][0], s.p[0][1], s.p[0][0], s.p[0][1], w(0), w(0), s.layer ?? 0, 0]);
    for (let k = 0; k + 1 < n; k++) segs.push([s.p[k][0], s.p[k][1], s.p[k + 1][0], s.p[k + 1][1], w(k), w(k + 1), s.layer ?? 0, 0]);
    if (s.closed && n > 2) segs.push([s.p[n - 1][0], s.p[n - 1][1], s.p[0][0], s.p[0][1], w(n - 1), w(0), s.layer ?? 0, 0]);
  }
  for (const d of art.dots ?? []) segs.push([d.c[0], d.c[1], d.c[0], d.c[1], d.r * 2, d.r * 2, d.layer ?? 0, 0]);
  const fills = (art.fills ?? []).map(f => {
    const rings = [f.poly, ...(f.holes ?? [])];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of f.poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const id = segs.length;
    for (const r of rings) for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; segs.push([a[0], a[1], b[0], b[1], 0, 0, f.layer ?? 0, 1]); }
    return { rings, box: [x0, y0, x1, y1], layer: f.layer ?? 0, id };
  });
  // a grid of cells `reach` wide holding the segments that come within reach of them
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of segs) { const h = Math.max(s[4], s[5]) / 2 + reach; x0 = Math.min(x0, s[0] - h, s[2] - h); y0 = Math.min(y0, s[1] - h, s[3] - h); x1 = Math.max(x1, s[0] + h, s[2] + h); y1 = Math.max(y1, s[1] + h, s[3] + h); }
  const cell = Math.max(reach, Math.sqrt(((x1 - x0) * (y1 - y0)) / 4e6) || reach), nx = Math.max(1, Math.ceil((x1 - x0) / cell)), ny = Math.max(1, Math.ceil((y1 - y0) / cell));
  const grid = new Map();
  segs.forEach((s, i) => {
    const h = Math.max(s[4], s[5]) / 2 + reach;
    const i0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - h - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(s[0], s[2]) + h - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - h - y0) / cell)), j1 = Math.min(ny - 1, Math.floor((Math.max(s[1], s[3]) + h - y0) / cell));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const key = j * nx + k; let l = grid.get(key); if (!l) grid.set(key, (l = [])); l.push(i); }
  });
  const layers = Math.max(1, ...segs.map(s => s[6] + 1));
  const out = new Float64Array(layers);
  /** distances (m) to each layer's ink at (x, y), capped to [-reach, reach]; returns a shared array */
  function at(x, y) {
    out.fill(reach);
    const ci = Math.floor((x - x0) / cell), cj = Math.floor((y - y0) / cell);
    const list = ci >= 0 && cj >= 0 && ci < nx && cj < ny ? grid.get(cj * nx + ci) : null;
    if (list) for (const i of list) {
      const s = segs[i], [d, t] = segDist(x, y, s[0], s[1], s[2], s[3]), e = d - (s[4] + (s[5] - s[4]) * t) / 2;
      if (e < out[s[6]]) out[s[6]] = e;
    }
    // inside a fill: its edges' distance turned negative
    for (const f of fills) {
      if (x < f.box[0] || y < f.box[1] || x > f.box[2] || y > f.box[3]) continue;
      let inside = inPoly(x, y, f.rings[0]); for (let r = 1; r < f.rings.length && inside; r++) if (inPoly(x, y, f.rings[r])) inside = false;
      if (!inside) continue;
      let d = reach; for (let r = 0, i = f.id; r < f.rings.length; r++) for (let k = 0; k < f.rings[r].length; k++, i++) { const s = segs[i]; d = Math.min(d, segDist(x, y, s[0], s[1], s[2], s[3])[0]); }
      out[f.layer] = Math.min(out[f.layer], -d);
    }
    for (let l = 0; l < layers; l++) out[l] = Math.max(-reach, Math.min(reach, out[l]));
    return out;
  }
  return { at, layers, segments: segs.length, fills: fills.length };
}

export default {
  name: 'paint', version: 2, category: 'fields',
  summary: "Flat artwork (strokes, fills, dots in a plane of the part's own) drawn onto the part through its uv: an atlas of the signed distance to each ink, for paint that stays crisp at any magnification in a page. Lines up only where the unwrap is right.",
  inputs: { min: 1, max: 1, doc: 'A mesh with point (or vertex) uv.' },
  settings: {
    art: { type: 'object', default: {}, doc: '{ strokes: [{ p: [[x, y]...], w, layer, closed }], fills: [{ poly, holes, layer }], dots: [{ c, r, layer }] } in the frame\'s metres.' },
    frame: { type: 'object', default: { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0] }, doc: 'Where the artwork lies: x = dot(P - origin, ex), y = dot(P - origin, ey).' },
    resolution: { type: 'int', default: 2048, min: 16, max: 8192, doc: 'Texels a side of the atlas (the uv unit square).' },
    spread: { type: 'number', default: 0.0006, min: 1e-6, doc: 'The distance range stored (m), spread/2 either side of the ink\'s edge: a few texels\' worth.' },
    facing: { type: 'number', default: 0.3, doc: "Only faces turned toward the frame's normal (ex x ey) by more than this cosine take paint (-2: all)." },
    uv: { type: 'string', default: 'uv', doc: 'The uv attribute.' },
    name: { type: 'string', default: 'paint', doc: 'The field written.' },
  },
  reads: ['P', 'uv', 'polygons'], writes: ['atlas field (layers d0.., mask)', 'detail.paint'],
  example: "g.op('clockwork:paint', 'dial_art', dialUv, { art, frame: { origin: [x, y, z], ex: [1, 0, 0], ey: [0, 1, 0] }, resolution: 4096 })",
  pitfalls: ['The field is in uv space: load the image with the uv the part was exported with.', 'A spread under two texels aliases; over twenty wastes precision.'],
  cook(ctx, [src], s) {
    const R = s.resolution, reach = s.spread / 2, P = src.P;
    const fromVert = src.verts.has(s.uv), uvA = fromVert ? src.verts.data(s.uv) : src.points.has(s.uv) ? src.points.data(s.uv) : null;
    if (!uvA) ctx.fail('missing_attribute', `paint needs a uv attribute '${s.uv}'.`, { hint: 'Unwrap the part first (uv op).' });
    const o = s.frame.origin ?? [0, 0, 0], ex = s.frame.ex ?? [1, 0, 0], ey = s.frame.ey ?? [0, 1, 0];
    const fn = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]], fl = Math.hypot(...fn) || 1;
    const ink = inkField(s.art, reach), L = ink.layers;
    const field = new Field({ kind: 'atlas', dims: [R, R], origin: [0, 0, 0], dx: 1 / R });
    const D = []; for (let l = 0; l < L; l++) D.push(field.addLayer('d' + l));
    const mask = field.addLayer('mask'), best = new Float32Array(R * R).fill(Infinity);
    let painted = 0, tris = 0;
    const vuv = (v, k) => uvA[(fromVert ? v : src.vertPoint[v]) * 2 + k];
    for (let p = 0; p < src.primCount; p++) {
      if (!src.primClosed[p]) continue;
      const a = src.primStart[p], b = src.primStart[p + 1];
      for (let v = a + 1; v + 1 < b; v++) {
        const V3 = [a, v, v + 1], Q = V3.map(x => src.vertPoint[x] * 3);
        const e1 = [P[Q[1]] - P[Q[0]], P[Q[1] + 1] - P[Q[0] + 1], P[Q[1] + 2] - P[Q[0] + 2]], e2 = [P[Q[2]] - P[Q[0]], P[Q[2] + 1] - P[Q[0] + 1], P[Q[2] + 2] - P[Q[0] + 2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n);
        if (!(nl > 0) || (n[0] * fn[0] + n[1] * fn[1] + n[2] * fn[2]) / (nl * fl) < s.facing) continue;
        tris++;
        const U = V3.map(x => vuv(x, 0) * R), W = V3.map(x => vuv(x, 1) * R);
        const area = (U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0]);
        if (!(Math.abs(area) > 1e-12)) continue;
        // texels within 1.5 of the triangle (so mipmaps and filtering see paint, not the gap): barycentric, extrapolated a little
        const pad = 1.5, i0 = Math.max(0, Math.floor(Math.min(...U) - pad)), i1 = Math.min(R - 1, Math.ceil(Math.max(...U) + pad)), j0 = Math.max(0, Math.floor(Math.min(...W) - pad)), j1 = Math.min(R - 1, Math.ceil(Math.max(...W) + pad));
        const el = [Math.hypot(U[2] - U[1], W[2] - W[1]), Math.hypot(U[0] - U[2], W[0] - W[2]), Math.hypot(U[1] - U[0], W[1] - W[0])];
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = i + 0.5, y = j + 0.5;
          const l0 = ((U[1] - x) * (W[2] - y) - (U[2] - x) * (W[1] - y)) / area, l1 = ((U[2] - x) * (W[0] - y) - (U[0] - x) * (W[2] - y)) / area, l2 = 1 - l0 - l1;
          // how far outside (texels): the most negative barycentric times its height
          const out = Math.max(0, -l0 * Math.abs(area) / el[0], -l1 * Math.abs(area) / el[1], -l2 * Math.abs(area) / el[2]);
          const k = j * R + i;
          if (out > pad || out >= best[k]) continue;
          best[k] = out;
          const px = P[Q[0]] * l0 + P[Q[1]] * l1 + P[Q[2]] * l2 - o[0], py = P[Q[0] + 1] * l0 + P[Q[1] + 1] * l1 + P[Q[2] + 1] * l2 - o[1], pz = P[Q[0] + 2] * l0 + P[Q[1] + 2] * l1 + P[Q[2] + 2] * l2 - o[2];
          const d = ink.at(px * ex[0] + py * ex[1] + pz * ex[2], px * ey[0] + py * ey[1] + pz * ey[2]);
          for (let l = 0; l < L; l++) D[l][k] = Math.min(1, Math.max(0, 0.5 - d[l] / s.spread));
          if (!(mask[k] > 0)) painted++;
          mask[k] = out === 0 ? 1 : 0.5;
        }
      }
    }
    // how exactly the unwrap lays the artwork's plane: per chart the painted faces lie in, the best affine map from the
    // plane to uv, and the farthest any painted corner strays from it (texels). An exact (similarity) chart gives ~0; a
    // seam through the painted faces shows as more charts than pieces.
    const chartOf = src.prims.has('chart') ? src.prims.data('chart') : null, byChart = new Map();
    for (let p = 0; p < src.primCount; p++) {
      if (!src.primClosed[p]) continue;
      const a = src.primStart[p], b = src.primStart[p + 1], Q = [a, a + 1, a + 2].map(x => src.vertPoint[x] * 3);
      const e1 = [P[Q[1]] - P[Q[0]], P[Q[1] + 1] - P[Q[0] + 1], P[Q[1] + 2] - P[Q[0] + 2]], e2 = [P[Q[2]] - P[Q[0]], P[Q[2] + 1] - P[Q[0] + 1], P[Q[2] + 2] - P[Q[0] + 2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n);
      if (!(nl > 0) || (n[0] * fn[0] + n[1] * fn[1] + n[2] * fn[2]) / (nl * fl) < s.facing) continue;
      const c = chartOf ? chartOf[p] : 0; let L = byChart.get(c); if (!L) byChart.set(c, (L = [])); L.area = (L.area ?? 0) + nl / 2;
      for (let v = a; v < b; v++) { const i = src.vertPoint[v] * 3, px = P[i] - o[0], py = P[i + 1] - o[1], pz = P[i + 2] - o[2]; L.push([px * ex[0] + py * ex[1] + pz * ex[2], px * ey[0] + py * ey[1] + pz * ey[2], vuv(v, 0), vuv(v, 1)]); }
    }
    let worst = 0;
    const solve3 = (rows, k) => {   // least squares t ~ a x + b y + c
      let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, n = rows.length, sxt = 0, syt = 0, st = 0;
      for (const r of rows) { const [x, y] = r, t = r[k]; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; sxt += x * t; syt += y * t; st += t; }
      const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]], R = [sxt, syt, st];
      const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const D = det(M); if (!(Math.abs(D) > 1e-40)) return [0, 0, 0];
      return [0, 1, 2].map(j => det(M.map((row, i) => row.map((x, q) => (q === j ? R[i] : x)))) / D);
    };
    for (const L of byChart.values()) {
      if (L.length < 3) continue;
      const fu = solve3(L, 2), fv = solve3(L, 3);
      for (const [x, y, u, v] of L) worst = Math.max(worst, Math.hypot(fu[0] * x + fu[1] * y + fu[2] - u, fv[0] * x + fv[1] * y + fv[2] - v) * R);
    }
    const g = new Geometry();
    g.fields.set(s.name, field);
    g.detail.paint = { resolution: R, layers: L, triangles: tris, texels: painted, coverage: +(painted / (R * R)).toFixed(4), segments: ink.segments, fills: ink.fills, spread: s.spread, charts: byChart.size, mainCharts: (() => { const A = [...byChart.values()].map(L => L.area), T = A.reduce((a, b) => a + b, 0); return A.filter(a => a > 0.01 * T).length; })(), strayTexels: +worst.toExponential(3), chartAreas: [...byChart.values()].map(L => L.area).sort((a, b) => b - a).slice(0, 8).map(a => +(a * 1e6).toFixed(3)) };
    return g;
  },
};
