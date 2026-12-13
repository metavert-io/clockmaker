// case_vn: normals as per-corner (vertex) N, as bevel writes them, so pieces merged into one part all carry the same kind:
// from the point N where there is one (a remeshed carving: smooth), else each polygon's own (flat: glass, silk). The point
// N is removed (a merge would fill it with zeros on the pieces that lack it, and zero normals break occlusion and shading).
export default {
  name: 'case_vn', version: 1, category: 'modify',
  summary: 'Vertex N from point N (smooth) or from each polygon (flat); point N removed.',
  inputs: { min: 1, max: 1, doc: 'A polygon mesh.' },
  settings: { mode: { type: 'string', default: 'auto', doc: "'point', 'flat' or 'auto' (point N if there is one)." } },
  reads: ['P', 'polygons', 'point N?'], writes: ['vertex N'],
  cook(ctx, [src], s) {
    const g = src.clone(), P = g.P, vn = new Float32Array(g.vertCount * 3);
    const usePoint = s.mode === 'point' || (s.mode === 'auto' && g.points.has('N'));
    const PN = usePoint && g.points.has('N') ? g.points.data('N') : null;
    for (let p = 0; p < g.primCount; p++) {
      const a = g.primStart[p], b = g.primStart[p + 1];
      let x = 0, y = 0, z = 0;
      for (let v = a; v < b; v++) { const i = g.vertPoint[v] * 3, j = g.vertPoint[v + 1 < b ? v + 1 : a] * 3; x += (P[i + 1] - P[j + 1]) * (P[i + 2] + P[j + 2]); y += (P[i + 2] - P[j + 2]) * (P[i] + P[j]); z += (P[i] - P[j]) * (P[i + 1] + P[j + 1]); }
      const l = Math.hypot(x, y, z) || 1;
      for (let v = a; v < b; v++) {
        const i = g.vertPoint[v] * 3;
        let nx = x / l, ny = y / l, nz = z / l;
        if (PN) { const m = Math.hypot(PN[i], PN[i + 1], PN[i + 2]); if (m > 1e-6) { nx = PN[i] / m; ny = PN[i + 1] / m; nz = PN[i + 2] / m; } }
        vn[v * 3] = nx; vn[v * 3 + 1] = ny; vn[v * 3 + 2] = nz;
      }
    }
    if (g.points.has('N')) g.points.delete('N');
    if (g.verts.has('N')) g.verts.delete('N');
    g.verts.set('N', 'f32', 3, vn);
    return g;
  },
};
