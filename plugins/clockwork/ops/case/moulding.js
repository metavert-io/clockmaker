// case_moulding: a moulding's profile swept along a path, mitred where the path turns, closed at its ends: one closed solid
// per path, its runs (lengths between corners) each a board of their own for the wood grain (gaxis along the run, gnorm
// its face, gorigin its start, gseed its own), as the case's other boards.
//
// The profile is a closed polygon in the moulding's own section: o outward from the path (into the room), h up from it.
// 'level' mouldings (a cornice, a base moulding) keep h along `up` (default +y) and turn o round the path; 'plane'
// mouldings (a swan neck in the hood's front) keep o along `normal` and turn h round the path in that plane. At a corner
// the section lies in the plane halving it, stretched by 1/cos of half the turn, so two runs meet in a true mitre.
import { V, Builder, earclip, dedupe, area2 } from './mesh.js';

export default {
  name: 'case_moulding', version: 1, category: 'source',
  summary: "A moulding: a closed profile swept along a path with mitred corners and closed ends; each run between corners is its own board for the wood grain (prim gaxis, gnorm, gorigin, gseed, board), with mat and part names.",
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    profile: { type: 'array', default: [], doc: 'The section: [[o, h], ...] a closed polygon (o outward from the path, h up from it), metres.' },
    path: { type: 'array', default: [], doc: 'Points [[x, y, z], ...] the section follows (its o = 0, h = 0 line).' },
    closed: { type: 'bool', default: false, doc: 'The path is a loop (no ends).' },
    mode: { type: 'string', default: 'level', doc: "'level': h along up, o turns round the path; 'plane': o along normal, h turns in that plane." },
    up: { type: 'array', default: [0, 1, 0], doc: "'level': the up direction." },
    normal: { type: 'array', default: [0, 0, 1], doc: "'plane': the outward direction." },
    side: { type: 'number', default: 1, doc: '+1 or -1: which side of the path the section stands (o for level, h for plane).' },
    grain: { type: 'array', default: [], doc: 'A fixed grain direction for every run (a curved moulding cut from a straight board); empty: along each run.' },
    corner: { type: 'number', default: 25, doc: 'A turn of more than this many degrees starts a new run (board).' },
    seed: { type: 'number', default: 0.5, doc: "The first run's gseed; later runs get their own from it." },
    board: { type: 'int', default: 1, doc: "The first run's board number (prim board); later runs count up." },
    cell: { type: 'number', default: 0, doc: 'Put a ring of the section at least every this many metres along the path (points for per-point values such as occlusion); 0: only at the path\'s points.' },
    split: { type: 'bool', default: true, doc: 'Each run its own closed solid, its ends cut on the mitres (as a joiner makes it); false: one solid round the corners.' },
    mat: { type: 'string', default: 'wood_case' },
    part: { type: 'string', default: '' },
  },
  reads: [], writes: ['P', 'polygons', 'prim gaxis, gnorm, gorigin (f32x3), gseed (f32), board (i32), face (i32: 1 the section faces along, 2 end caps)', 'prim mat, part (str)', 'detail.moulding'],
  example: "g.op('clockwork:case_moulding', 'cornice', [], { profile: [[0, 0], [0.02, 0], [0.025, 0.05], [0, 0.05]], path: [[-0.2, 2, 0], [-0.2, 2, 0.3], [0.2, 2, 0.3], [0.2, 2, 0]] })",
  pitfalls: ['The section must not reach further inward than the path turns tightly (a curve of smaller radius than the profile folds through itself).', 'Give the profile counter-clockwise or not: the solid is turned to face outward either way.'],
  cook(ctx, _inputs, s) {
    const prof = dedupe(s.profile), m = prof.length, raw = s.path.map(p => [+p[0], +p[1], +p[2]]), path = [];
    for (let i = 0; i < raw.length; i++) {
      path.push(raw[i]);
      const q = raw[i + 1] ?? (s.closed ? raw[0] : null); if (!q || !(s.cell > 0)) continue;
      const k = Math.ceil(V.len(V.sub(q, raw[i])) / s.cell);
      for (let j = 1; j < k; j++) path.push(V.add(raw[i], V.mul(V.sub(q, raw[i]), j / k)));
    }
    const n = path.length;
    if (m < 3) ctx.fail('bad_setting', 'profile needs at least three points.');
    if (n < 2) ctx.fail('bad_setting', 'path needs at least two points.');
    const loop = !!s.closed, side = s.side < 0 ? -1 : 1, up = V.unit(s.up), nrm = V.unit(s.normal), level = s.mode !== 'plane';
    const T = []; for (let i = 0; i + 1 < n; i++) T.push(V.unit(V.sub(path[i + 1], path[i])));
    if (loop) T.push(V.unit(V.sub(path[0], path[n - 1])));
    const segs = T.length, tin = i => (loop ? T[(i - 1 + segs) % segs] : T[Math.max(0, i - 1)]), tout = i => (loop ? T[i % segs] : T[Math.min(segs - 1, i)]);
    // the section's turning direction for a tangent (o for level, h for plane)
    const turnDir = t => (level ? V.unit(V.mul(V.cross(t, up), side)) : V.unit(V.mul(V.cross(nrm, t), side)));
    const B = new Builder(), rings = [];
    for (let i = 0; i < n; i++) {
      const a = turnDir(tin(i)), b = turnDir(tout(i)), bis = V.unit(V.add(a, b)), k = 1 / Math.max(0.2, V.dot(bis, a));
      const fixed = level ? up : nrm, ring = [];
      for (const [o, h] of prof) {
        const p = level ? V.add(V.add(path[i], V.mul(bis, o * k)), V.mul(up, h)) : V.add(V.add(path[i], V.mul(nrm, o)), V.mul(bis, h * k));
        ring.push(B.vert(p));
      }
      rings.push({ ring, od: level ? bis : nrm, hd: level ? up : bis });
    }
    for (const r of rings) r.twin = r.ring;
    // runs: a new board where the path turns more than `corner`
    const cosC = Math.cos(s.corner * Math.PI / 180), runOf = new Int32Array(segs);
    let run = 0; for (let i = 0; i < segs; i++) { if (i > 0 && V.dot(T[i - 1], T[i]) < cosC) run++; runOf[i] = run; }
    if (loop && run > 0 && V.dot(T[segs - 1], T[0]) >= cosC) for (let i = segs - 1; i >= 0 && runOf[i] === run; i--) runOf[i] = 0;   // the loop's last run joins its first
    const runs = new Map();
    for (let i = 0; i < segs; i++) { const r = runOf[i]; if (!runs.has(r)) runs.set(r, { first: i, last: i, len: 0 }); const R = runs.get(r); R.last = i; R.len += V.len(V.sub(path[(i + 1) % n], path[i])); }
    const fix = s.grain?.length === 3 ? V.unit(s.grain) : null, hash = x => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const frame = new Map();
    for (const [r, R] of runs) {
      const ax = fix ?? V.unit(V.sub(path[(R.last + 1) % n], path[R.first]));
      const face = level ? turnDir(T[R.first]) : nrm;
      frame.set(r, { gaxis: ax, gnorm: face, gorigin: path[R.first], gseed: r === 0 ? s.seed : hash(s.seed * 17.3 + r * 3.7), board: s.board + r });
    }
    if (s.split) for (let i = 0; i < n; i++) {
      if (!loop && (i === 0 || i === n - 1)) continue;
      if (runOf[(i - 1 + segs) % segs] !== runOf[i % segs]) rings[i].twin = rings[i].ring.map(k => B.vert(B.P[k].slice()));
    }
    const f0 = B.F.length, ccw = area2(prof) > 0;
    const newell = f => { let x = 0, y = 0, z = 0; for (let k = 0; k < f.length; k++) { const p = B.P[f[k]], q = B.P[f[(k + 1) % f.length]]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); } return [x, y, z]; };
    for (let i = 0; i < segs; i++) {
      const A = rings[i].twin, C = rings[(i + 1) % n].ring, fr = frame.get(runOf[i]), { od, hd } = rings[i];
      for (let j = 0; j < m; j++) {
        const j1 = (j + 1) % m, d = [prof[j1][0] - prof[j][0], prof[j1][1] - prof[j][1]], w = ccw ? [d[1], -d[0]] : [-d[1], d[0]];
        const want = V.add(V.mul(od, w[0]), V.mul(hd, w[1])), f = [A[j], A[j1], C[j1], C[j]];
        if (V.dot(newell(f), want) < 0) f.reverse();
        B.face(f, { ...fr, face: 1, mat: s.mat, part: s.part });
      }
    }
    // ends: the path's two ends, and with split every mitre between runs (each run then closed on its own, its points its own)
    const tri = earclip(prof), ends = [];
    if (!loop) ends.push([0, runOf[0], V.mul(T[0], -1)], [n - 1, runOf[segs - 1], T[segs - 1]]);
    if (s.split && runs.size > 1) for (let i = 0; i < n; i++) {
      if (!loop && (i === 0 || i === n - 1)) continue;
      const ri = runOf[(i - 1 + segs) % segs], ro = runOf[i % segs];
      if (ri === ro) continue;
      ends.push([i, ri, V.unit(V.add(tin(i), tout(i)))], [i, ro, V.mul(V.unit(V.add(tin(i), tout(i))), -1), true]);
    }
    for (const [ri, run_, dir, own] of ends) {
      const R = own ? rings[ri].twin : rings[ri].ring, fr = frame.get(run_);
      for (const t of tri) { const f = [R[t[0]], R[t[1]], R[t[2]]]; if (V.dot(newell(f), dir) < 0) f.reverse(); B.face(f, { ...fr, face: 2, mat: s.mat, part: s.part }); }
    }
    if (B.volume(f0) < 0) B.flipFrom(f0);
    const g = B.build();
    g.detail.moulding = { runs: runs.size, rings: n, section: m, faces: B.F.length, volume: +B.volume(f0).toExponential(4), profileArea: +Math.abs(area2(prof)).toExponential(4), length: +[...runs.values()].reduce((a, R) => a + R.len, 0).toFixed(4) };
    return g;
  },
};
