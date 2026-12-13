// case_inherit: after a boolean, the faces it took from the cutters (prim operand > 0: the walls of holes, the cut edges of
// a piece) take the prim attributes of the board they were cut into: spreading across edges from that board's own faces
// (operand 0), so a hole's wall gets the grain frame, material and part of the board round it. They are marked face 7.
export default {
  name: 'case_inherit', version: 1, category: 'modify',
  summary: "Faces a boolean took from its cutters (operand > 0) take the numeric and str prim attributes of the neighbouring faces of the part (operand 0); prim face = 7 on them.",
  inputs: { min: 1, max: 1, doc: 'A boolean result (prim operand).' },
  settings: {},
  reads: ['polygons', 'prim operand'], writes: ['prim attributes on cut faces', 'detail.inherit'],
  cook(ctx, [src]) {
    const g = src.clone(), n = g.primCount;
    if (!g.prims.has('operand')) return g;
    const op = g.prims.data('operand'), from = new Int32Array(n).fill(-1), edges = new Map();
    for (let p = 0; p < n; p++) {
      const a = g.primStart[p], b = g.primStart[p + 1];
      for (let v = a; v < b; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a], key = i < j ? i * 4294967296 + j : j * 4294967296 + i; let l = edges.get(key); if (!l) edges.set(key, (l = [])); l.push(p); }
    }
    const nb = p => { const out = [], a = g.primStart[p], b = g.primStart[p + 1]; for (let v = a; v < b; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a], key = i < j ? i * 4294967296 + j : j * 4294967296 + i; for (const q of edges.get(key)) if (q !== p) out.push(q); } return out; };
    let queue = [];
    for (let p = 0; p < n; p++) if (op[p] === 0) { from[p] = p; queue.push(p); }
    while (queue.length) {
      const next = [];
      for (const p of queue) for (const q of nb(p)) if (from[q] < 0) { from[q] = from[p]; next.push(q); }
      queue = next;
    }
    let moved = 0, orphans = 0;
    for (const a of g.prims.map.values()) {
      if (a.name === 'operand' || a.name === 'face') continue;
      const s = a.size;
      for (let p = 0; p < n; p++) { if (op[p] === 0) continue; const f = from[p]; if (f < 0) continue; for (let c = 0; c < s; c++) a.data[p * s + c] = a.data[f * s + c]; }
    }
    if (g.prims.has('face')) { const fa = g.prims.data('face'); for (let p = 0; p < n; p++) if (op[p] !== 0) fa[p] = 7; }
    for (let p = 0; p < n; p++) if (op[p] !== 0) { if (from[p] >= 0) moved++; else orphans++; }
    g.detail.inherit = { faces: moved, orphans };
    return g;
  },
};
