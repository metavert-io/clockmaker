// case_lathe: turned work (a column, a capital, a bezel, an urn): a section [r, a] (r from the axis, a along it) turned round
// an axis into a closed solid. A section that reaches the axis (r = 0 at both ends) gives a solid of revolution; one that
// does not (a ring's section, closed on itself) gives a ring. Grain along the axis (turned from a billet), the show face
// toward `face`.
import { V, Builder, dedupe, area2 } from './mesh.js';

export default {
  name: 'case_lathe', version: 1, category: 'source',
  summary: 'Turned work: a closed section [[r, a], ...] turned round an axis into a closed solid (points on the axis shared), with grain along the axis (prim gaxis, gnorm, gorigin, gseed, board), mat and part.',
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    section: { type: 'array', default: [], doc: '[[r, a], ...] a closed polygon in the half plane r >= 0 (points with r = 0 lie on the axis).' },
    centre: { type: 'array', default: [0, 0, 0], doc: 'Where a = 0 lies on the axis.' },
    axis: { type: 'array', default: [0, 1, 0], doc: 'The axis (the grain).' },
    face: { type: 'array', default: [0, 0, 1], doc: 'Toward the show side: gnorm, and where angle 0 starts.' },
    segments: { type: 'int', default: 48, min: 3 },
    seed: { type: 'number', default: 0.5 }, board: { type: 'int', default: 0 },
    mat: { type: 'string', default: 'wood_case' }, part: { type: 'string', default: '' },
  },
  reads: [], writes: ['P', 'polygons', 'prim gaxis, gnorm, gorigin, gseed, board, face (6), mat, part', 'detail.lathe'],
  example: "g.op('clockwork:case_lathe', 'column', [], { section: [[0, 0], [0.015, 0], [0.013, 0.5], [0, 0.5]], centre: [0.2, 1.6, 0.27] })",
  cook(ctx, _inputs, s) {
    let sec = dedupe(s.section.map(p => [Math.max(0, +p[0]), +p[1]]));
    if (sec.length < 3) ctx.fail('bad_setting', 'section needs at least three points.');
    if (area2(sec) < 0) sec = sec.slice().reverse();
    const ax = V.unit(s.axis), f0 = V.unit(V.sub(s.face, V.mul(ax, V.dot(s.face, ax)))), f1 = V.cross(ax, f0), n = s.segments, c = s.centre;
    const B = new Builder(), rmax = Math.max(...sec.map(p => p[0]));
    const ids = sec.map(([r, a]) => {
      const base = V.add(c, V.mul(ax, a));
      if (r < 1e-9) { const k = B.vert(base); return new Array(n).fill(k); }
      return Array.from({ length: n }, (_, j) => { const t = 2 * Math.PI * j / n; return B.vert(V.add(base, V.add(V.mul(f0, r * Math.cos(t)), V.mul(f1, r * Math.sin(t))))); });
    });
    const attr = { gaxis: ax, gnorm: f0, gorigin: V.add(c, V.mul(f0, rmax)), gseed: s.seed, board: s.board, face: 6, mat: s.mat, part: s.part };
    const m = sec.length;
    for (let i = 0; i < m; i++) {
      const A = ids[i], C = ids[(i + 1) % m];
      for (let j = 0; j < n; j++) {
        const j1 = (j + 1) % n, q = [A[j], A[j1], C[j1], C[j]].filter((v, k, arr) => v !== arr[(k + 3) % 4]);
        if (q.length >= 3) B.face(q, attr);
      }
    }
    if (B.volume(0) < 0) B.flipFrom(0);
    const g = B.build();
    g.detail.lathe = { section: m, segments: n, faces: B.F.length, volume: +B.volume(0).toExponential(4) };
    return g;
  },
};
