// case_seams: mark the polygon sides where one board meets another (prim `board` differs across the edge) with a vertex
// attribute, so the uv op cuts its charts there ('seam > 0'): each board's grain frame then covers only that board, and a
// mitre shows the grain turning the corner as a real joint does.
export default {
  name: 'case_seams', version: 1, category: 'modify',
  summary: "Vertex attribute seam = 1 on the polygon sides where the prim attribute (board, and bevel) differs across the edge, for uv's seams: 'seam > 0'.",
  inputs: { min: 1, max: 1, doc: 'A polygon mesh with a prim attribute naming each face\'s board.' },
  settings: {
    by: { type: 'string', default: 'board', doc: 'The prim attribute whose changes are seams.' },
    also: { type: 'string', default: 'bevel', doc: 'A second prim attribute: seams where it changes to or from 2 (bevel: a strip ends where it meets a corner patch, so no strip turns a corner in one chart; strips stay on their faces as flaps); empty for none.' },
    name: { type: 'string', default: 'seam', doc: 'The vertex attribute written.' },
    sector: { type: 'number', default: 30, doc: 'Faces not lying in their board\'s face (walls of holes, reveals, bevel strips, moulded profiles) are seamed where their normal, turning round the board\'s face normal, passes into the next sector of this many degrees, so a strip round an opening or a curved wall is charted in pieces a grain frame can follow; 0: off.' },
  },
  reads: ['polygons', 'prim board'], writes: ['vertex seam (f32)', 'detail.seams'],
  example: "g.uv('uv', g.op('clockwork:case_seams', 'seams', part), { seams: 'seam > 0' })",
  cook(ctx, [src], s) {
    const g = src.clone();
    if (!g.prims.has(s.by)) ctx.fail('missing_attribute', `case_seams needs prim attribute '${s.by}'.`);
    const by = g.prims.data(s.by), also = s.also && g.prims.has(s.also) ? g.prims.data(s.also) : null, seam = new Float32Array(g.vertCount), sides = new Map();
    for (let p = 0; p < g.primCount; p++) {
      if (!g.primClosed[p]) continue;
      const a = g.primStart[p], b = g.primStart[p + 1];
      for (let v = a; v < b; v++) {
        const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a], key = i < j ? i * 4294967296 + j : j * 4294967296 + i;
        let l = sides.get(key); if (!l) sides.set(key, (l = [])); l.push(v, p);
      }
    }
    // sectors: the angle of each face's normal round its board's face normal (gnorm)
    const sector = new Int32Array(g.primCount).fill(-1);
    if (s.sector > 0 && g.prims.has('face') && g.prims.has('gnorm')) {
      const face = g.prims.data('face'), gn = g.prims.data('gnorm'), P = g.P;
      for (let p = 0; p < g.primCount; p++) {
        const a = g.primStart[p], b = g.primStart[p + 1]; let x = 0, y = 0, z = 0;
        for (let v = a; v < b; v++) { const i = g.vertPoint[v] * 3, j = g.vertPoint[v + 1 < b ? v + 1 : a] * 3; x += (P[i + 1] - P[j + 1]) * (P[i + 2] + P[j + 2]); y += (P[i + 2] - P[j + 2]) * (P[i] + P[j]); z += (P[i] - P[j]) * (P[i + 1] + P[j + 1]); }
        const l = Math.hypot(x, y, z) || 1;
        if (Math.abs((x * gn[p * 3] + y * gn[p * 3 + 1] + z * gn[p * 3 + 2]) / l) > 0.97) continue;   // lying in the board's face: no sector
        const n = [gn[p * 3], gn[p * 3 + 1], gn[p * 3 + 2]], ref = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        const u = [n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
        const ang = Math.atan2(x * w[0] + y * w[1] + z * w[2], x * u[0] + y * u[1] + z * u[2]) * 180 / Math.PI + 180;
        sector[p] = Math.floor(ang / s.sector);
      }
    }
    let edges = 0;
    for (const l of sides.values()) {
      let differ = false; for (let k = 2; k < l.length; k += 2) if (by[l[k + 1]] !== by[l[1]] || (also && also[l[k + 1]] !== also[l[1]] && (also[l[k + 1]] === 2 || also[l[1]] === 2)) || sector[l[k + 1]] !== sector[l[1]]) differ = true;
      if (!differ) continue;
      edges++; for (let k = 0; k < l.length; k += 2) seam[l[k]] = 1;
    }
    g.verts.set(s.name, 'f32', 1, seam);
    g.detail.seams = { edges };
    return g;
  },
};
