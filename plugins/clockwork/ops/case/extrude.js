// case_extrude: flat outlines extruded into closed prisms: the case's boards (a rectangle, a break-arch door, a shaped
// tympanum) with their grain frames, and the cutters booleans pierce them with (the lenticle, keyholes, the fret's voids).
//
// Each shape: { poly: [[x, y], ...] (a simple polygon, either way round), z: [z0, z1] (along the frame's normal), frame?:
// { origin, ex, ey } (else the op's), grain: [x, y, z] (world), face: [x, y, z] (the board's show face's normal; default the
// frame's normal), origin: [x, y, z] (a point on that face; default the poly's first point on the z1 side), seed, board, mat,
// part }. The prisms' sides are quads, their ends ear-clipped triangles; faces of the z1 end carry prim face 3, z0 end 4,
// sides 5 (so a scene can pick the show face out after bevel and boolean).
import { V, Builder, earclip, dedupe, area2 } from './mesh.js';

export default {
  name: 'case_extrude', version: 1, category: 'source',
  summary: 'Flat outlines extruded into closed prisms (boards and cutters), each with its own grain frame (prim gaxis, gnorm, gorigin, gseed, board), mat and part names, and prim face (3 front end, 4 back end, 5 sides).',
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    shapes: { type: 'array', default: [], doc: '[{ poly, z: [z0, z1], frame?, grain, face?, origin?, seed, board, mat, part }]' },
    frame: { type: 'object', default: { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0] }, doc: 'Where outlines lie: P = origin + x ex + y ey + z (ex x ey).' },
    cell: { type: 'number', default: 0, doc: 'Split the faces into cells about this size (m), so values kept per point (occlusion) have points to land on: the sides as grids, rectangular ends as grids, other ends with their edges split. 0: plain prisms.' },
  },
  reads: [], writes: ['P', 'polygons', 'prim gaxis, gnorm, gorigin, gseed, board, face, mat, part', 'detail.extrude'],
  example: "g.op('clockwork:case_extrude', 'door', [], { shapes: [{ poly: [[0, 0], [0.27, 0], [0.27, 0.7], [0, 0.7]], z: [0, 0.02], grain: [0, 1, 0], seed: 0.3 }] })",
  cook(ctx, _inputs, s) {
    const B = new Builder();
    let k = 0;
    for (const sh of s.shapes) {
      const fr = sh.frame ?? s.frame, o = fr.origin ?? [0, 0, 0], ex = V.unit(fr.ex ?? [1, 0, 0]), ey = V.unit(fr.ey ?? [0, 1, 0]), ez = V.unit(V.cross(ex, ey));
      let poly = dedupe(sh.poly.map(p => [+p[0], +p[1]]));
      if (poly.length < 3) ctx.fail('bad_setting', `shape ${k}: its outline has fewer than three distinct points.`);
      if (area2(poly) < 0) poly = poly.slice().reverse();                   // counter-clockwise in (ex, ey): the z1 end faces +ez
      const [z0, z1] = sh.z ?? [0, 0.02], at = (p, z) => V.add(V.add(V.add(o, V.mul(ex, p[0])), V.mul(ey, p[1])), V.mul(ez, z));
      const face = sh.face ? V.unit(sh.face) : ez, f0 = B.F.length;
      const a = { gaxis: sh.grain ? V.unit(sh.grain) : ex, gnorm: face, gorigin: sh.origin ?? at(poly[0], z1), gseed: sh.seed ?? 0, board: sh.board ?? 0, mat: sh.mat ?? 'wood_case', part: sh.part ?? '' };
      // the outline with its edges split (cells), the corners' places in it, the levels along the extrusion
      // (edges are split only where the ends can take the extra points cleanly: a rectangle (a grid) or a convex outline (a fan
      // from its middle); a concave outline keeps its own points, or ear clipping would make slivers of the split edges)
      const cx2 = (o2, a2, b2) => (a2[0] - o2[0]) * (b2[1] - o2[1]) - (a2[1] - o2[1]) * (b2[0] - o2[0]);
      const convex = poly.every((p, i) => cx2(p, poly[(i + 1) % poly.length], poly[(i + 2) % poly.length]) >= -1e-12);
      const cell = s.cell > 0 && convex ? s.cell : Infinity, n0 = poly.length, Bd = [], cornerAt = [], counts = [];
      for (let i = 0; i < n0; i++) {
        const p = poly[i], q = poly[(i + 1) % n0], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / cell));
        cornerAt.push(Bd.length); counts.push(m);
        for (let k = 0; k < m; k++) Bd.push([p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m]);
      }
      const nz = Math.max(1, Math.ceil(Math.abs(z1 - z0) / (s.cell > 0 ? s.cell : Infinity))), nb = Bd.length;
      const rings = Array.from({ length: nz + 1 }, (_, k) => Bd.map(p => B.vert(at(p, z0 + (z1 - z0) * k / nz))));
      for (let k = 0; k < nz; k++) for (let i = 0; i < nb; i++) { const j = (i + 1) % nb; B.face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], { ...a, face: 5 }); }
      const rect = n0 === 4 && [0, 1, 2, 3].every(i => { const p = poly[i], q = poly[(i + 1) % 4]; return Math.abs(p[0] - q[0]) < 1e-9 || Math.abs(p[1] - q[1]) < 1e-9; });
      if (rect && nb > 4) {
        // a grid over the rectangle, its edge points the rings' own
        const m0 = counts[0], m1 = counts[1], len = nb, c0 = poly[0], c1 = poly[1], c3 = poly[3];
        for (const [ring, top] of [[rings[nz], true], [rings[0], false]]) {
          const z = top ? z1 : z0, id = [];
          for (let b = 0; b <= m1; b++) for (let aa = 0; aa <= m0; aa++) {
            let k = -1;
            if (b === 0) k = aa; else if (aa === m0) k = m0 + b; else if (b === m1) k = m0 + m1 + (m0 - aa); else if (aa === 0) k = (2 * m0 + m1 + (m1 - b)) % len;
            id.push(k >= 0 ? ring[k] : B.vert(at([c0[0] + (c1[0] - c0[0]) * aa / m0 + (c3[0] - c0[0]) * b / m1, c0[1] + (c1[1] - c0[1]) * aa / m0 + (c3[1] - c0[1]) * b / m1], z)));
          }
          for (let b = 0; b < m1; b++) for (let aa = 0; aa < m0; aa++) {
            const q = [id[b * (m0 + 1) + aa], id[b * (m0 + 1) + aa + 1], id[(b + 1) * (m0 + 1) + aa + 1], id[(b + 1) * (m0 + 1) + aa]];
            B.face(top ? q : q.slice().reverse(), { ...a, face: top ? 3 : 4 });
          }
        }
      } else if (nb > n0) {
        // convex with split edges: a fan from the middle
        const m = [Bd.reduce((a2, p) => a2 + p[0], 0) / nb, Bd.reduce((a2, p) => a2 + p[1], 0) / nb], ct = B.vert(at(m, z1)), cb = B.vert(at(m, z0));
        for (let i = 0; i < nb; i++) { const j = (i + 1) % nb; B.face([ct, rings[nz][i], rings[nz][j]], { ...a, face: 3 }); B.face([cb, rings[0][j], rings[0][i]], { ...a, face: 4 }); }
      } else {
        const tri = earclip(Bd);
        for (const t of tri) { B.face([rings[nz][t[0]], rings[nz][t[1]], rings[nz][t[2]]], { ...a, face: 3 }); B.face([rings[0][t[2]], rings[0][t[1]], rings[0][t[0]]], { ...a, face: 4 }); }
      }
      void cornerAt;
      if (z1 < z0) B.flipFrom(f0);
      k++;
    }
    const g = B.build();
    g.detail.extrude = { shapes: k, faces: B.F.length, volume: +B.volume(0).toExponential(4) };
    return g;
  },
};
