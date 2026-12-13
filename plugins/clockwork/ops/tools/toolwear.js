// toolwear: where a part is worn by handling, from its shape: convex places (rounded edges and corners, the tops of
// lumps) wear bright first, flat faces and hollows keep their finish. Per point, the mean curvature from the neighbours
// (positive where convex), turned into wear = smoothstep(from, to, curvature * radius) where `radius` is the edge rounding
// that counts as fully worn. Run it on a closed, welded mesh (before uv splits the points).
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export default {
  name: 'toolwear', version: 1, category: 'modify',
  summary: 'Wear from shape: each point\'s mean curvature (convex positive) from its neighbours, as a 0..1 point attribute: rounded edges and corners worn bright, flat faces and hollows not.',
  inputs: { min: 1, max: 1, doc: 'A polygon mesh, welded (before uv).' },
  settings: {
    radius: { type: 'number', default: 0.003, doc: 'An edge rounded to this radius (m) counts as fully worn (curvature 1 / radius).' },
    from: { type: 'number', default: 0.15, doc: 'Wear starts at this share of full curvature.' },
    to: { type: 'number', default: 0.8, doc: 'Wear is full at this share.' },
    smooth: { type: 'int', default: 2, doc: 'Passes averaging the wear with the neighbours (softer bands).' },
    name: { type: 'string', default: 'wear', doc: 'The point attribute written (f32).' },
  },
  reads: ['P', 'polygons'],
  writes: ['point <name>', 'detail.toolwear'],
  example: "g.op('clockwork:toolwear', 'vice_wear', casting, { radius: 0.003 })",
  pitfalls: ['Points split along seams (after uv) see only one side: run it before uv.'],
  cook(ctx, [src], s) {
    const g = src.clone(), n = g.pointCount, P = g.P, nb = Array.from({ length: n }, () => new Set()), N = new Float64Array(n * 3);
    for (let p = 0; p < g.primCount; p++) {
      const a = g.primStart[p], b = g.primStart[p + 1];
      let x = 0, y = 0, z = 0;
      for (let v = a; v < b; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a]; nb[i].add(j); nb[j].add(i); x += (P[i * 3 + 1] - P[j * 3 + 1]) * (P[i * 3 + 2] + P[j * 3 + 2]); y += (P[i * 3 + 2] - P[j * 3 + 2]) * (P[i * 3] + P[j * 3]); z += (P[i * 3] - P[j * 3]) * (P[i * 3 + 1] + P[j * 3 + 1]); }
      for (let v = a; v < b; v++) { const i = g.vertPoint[v]; N[i * 3] += x; N[i * 3 + 1] += y; N[i * 3 + 2] += z; }
    }
    const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    let w = new Float32Array(n), hi = 0;
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, nn = [N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l], pi = at(i);
      // mean curvature ~ the mean over neighbours of 2 (p - q).n / |p - q|^2 (a sphere of radius R gives 1 / R)
      let k = 0, c = 0;
      for (const j of nb[i]) { const d = sub(pi, at(j)), d2 = dot(d, d); if (d2 > 0) { k += 2 * dot(d, nn) / d2; c++; } }
      const curv = c ? k / c : 0, t = (curv * s.radius - s.from) / (s.to - s.from);
      w[i] = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); hi = Math.max(hi, curv);
    }
    for (let pass = 0; pass < s.smooth; pass++) {
      const o = new Float32Array(n);
      for (let i = 0; i < n; i++) { let sum = w[i], c = 1; for (const j of nb[i]) { sum += w[j]; c++; } o[i] = sum / c; }
      w = o;
    }
    let worn = 0; for (let i = 0; i < n; i++) if (w[i] > 0.5) worn++;
    g.points.delete(s.name); g.points.set(s.name, 'f32', 1, w);
    g.detail.toolwear = { worn: +(worn / Math.max(1, n)).toFixed(3), maxCurvature: +hi.toFixed(1) };
    return g;
  },
};
