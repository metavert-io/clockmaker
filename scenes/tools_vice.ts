// The bench vice and the turns it holds. All in the vice's own frame: origin on the bench top at ON_BENCH.vice.c, x along the
// bench, y up, z toward the clockmaker (the bench's front edge is at z = 0.04). The jaws close along z, their faces either
// side of z = 0; their tops at y = jawTop (0.1). The turns' bar runs along x above the jaws, held by its tang in them.
//
// Castings (the body with its fixed jaw, clamp arm and foot; the moving jaw) are rough shapes in iron unioned and filleted by
// voxel remesh (grown, then shrunk: the concave corners fill with fillets), then machined by boolean (the jaw faces, the
// slideway, the top, the bottom that sits on the bench, the tapped holes), and only the machined edges bevelled (the cast
// surface is smooth: edges turning under 40 degrees are left alone). The jaw plates are hardened steel with cross-cut
// teeth (pyramids, as geometry), held by countersunk screws in countersinks cut by boolean.
import { poseMatrix, buildFaces, PRIM, V, TOP, L } from './tools_lib.ts';

export const VICE = {
  o: [L.ON_BENCH.vice.c[0], TOP, L.ON_BENCH.vice.c[1]], jawTop: L.ON_BENCH.vice.jawTop, edge: L.BENCH.zFront - L.ON_BENCH.vice.c[1],
  under: -L.BENCH.thick,
  jaw: { w: 0.035, face: 0.009, plateT: 0.0045, plateY0: 0.078, plateHalf: 0.032, teeth: { cols: 76, rows: 26, depth: 0.0004 }, screwX: 0.02, screwY: 0.089 },
  screw: { y: 0.038, rMaj: 0.006, rMin: 0.0045, pitch: 0.003, z0: 0.02, z1: 0.068, boss: 0.0076, end: 0.08, hole: 0.074, holeR: 0.0026 },
  bar: { r: 0.0024, ball: 0.0038, top: 0.022, bottom: -0.078 },
  clamp: { z: 0.016, r: 0.003, pad: 0.008 },
};
export const TURNS = {
  bar: { x0: -0.12, x1: 0.12, y0: 0.102, s: 0.01 }, tang: { x: 0.016, y0: 0.0815 },
  cy: 0.135,                                                  // the centres' line
  poppet: { xs: [-0.05, 0.05], w: 0.018, d: 0.024, y0: 0.0985, y1: 0.152 },
  centre: { r: 0.0026, x0: -0.08, x1: -0.0285 }, runner: { r: 0.0032, x0: 0.0285, x1: 0.08 },
  rest: { x: 0.012, w: 0.012, z: 0.0085, y0: 0.1006, tTop: 0.1323 },
  arbor: { x0: -0.0283, x1: 0.0283, r: 0.0013, ferrule: { x: -0.009, r: 0.0055, w: 0.0042 } },
};

// ------------------------------------------------------------------ shape helpers (in the vice's frame, before placing)
const box = (kit, lo, hi, mat, r = 0) => {
  if (r > 0) return kit.rbox(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], { r, seg: [1, 1, 1], mat }).move((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
  const m = kit.mesh(), c = [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]].map(p => m.vert(p));
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]].forEach(f => m.face(f.map(k => c[k]), mat));
  return m;
};
/** a cylinder (or a turned profile [[r, h]...]) round an axis 'x' | 'y' | 'z' through c, from h0 to h1 along it */
const cyl = (kit, axis, c, r, h0, h1, mat, n = 32) => {
  const m = kit.lathe([[0, h0], [r, h0], [r, h1], [0, h1]], n, { mat, axis: 'z' }).outward();
  return orient(m, axis, c);
};
const turnedAt = (kit, axis, c, prof, mat, n = 32) => orient(kit.lathe(prof, n, { mat, axis: 'z' }).outward(), axis, c);
// a z-round shape turned so its z goes to the axis (x: z -> x; y: z -> y), then moved so its axis passes through c (the
// coordinate along the axis is left as built)
function orient(m, axis, c) {
  if (axis === 'x') m.xf([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1]);          // (x, y, z) -> (z, y, -x): z goes to +x
  else if (axis === 'y') m.xf([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1]);      // (x, y, z) -> (x, z, -y): z goes to +y
  const off = axis === 'x' ? [0, c[1], c[2]] : axis === 'y' ? [c[0], 0, c[2]] : [c[0], c[1], 0];
  m.outward(); return m.move(off[0], off[1], off[2]);
}
/** a wedge: x0..x1 across, z0..z1 along, from y0 up to a top sloping from yA (at z0) to yB (at z1) */
const wedge = (kit, x0, x1, z0, z1, y0, yA, yB, mat) => {
  const m = kit.mesh(), c = [[x0, y0, z0], [x1, y0, z0], [x1, yA, z0], [x0, yA, z0], [x0, y0, z1], [x1, y0, z1], [x1, yB, z1], [x0, yB, z1]].map(p => m.vert(p));
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]].forEach(f => m.face(f.map(k => c[k]), mat));
  return m.outward();
};
/** place a vice-frame mesh in the world, stamp its frame (axis given in the vice frame) and part, build for the pipeline */
const viceOut = (kit, p, m, axis = [0, 0, 1], extra: any = {}) => {
  const M = kit.M4.translate(p.V.o[0], p.V.o[1], p.V.o[2]);
  const o = kit.M4.apply(M, [0, 0, 0]);
  for (const f of m.F) { f.gaxis = axis; f.gorigin = o; f.gseed = p.seed ?? 0; Object.assign(f, extra); }
  return buildFaces(m.xf(M).part(p.part), PRIM);
};

// ------------------------------------------------------------------ the castings (rough), and how each is machined
export const bodyRough = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, m = kit.mesh(), mat = 'iron', ed = Vc.edge, S = Vc.screw;
  m.add(box(kit, [-0.04, 0, -0.066], [0.04, 0.0135, ed + 0.01], mat, 0.004));                         // the base plate (its front over the bench edge)
  m.add(box(kit, [-J.w, 0.006, -0.042], [J.w, Vc.jawTop + 0.0008, -J.face + 0.0012], mat, 0.003));    // the fixed jaw
  m.add(wedge(kit, -0.0075, 0.0075, -0.0655, -0.04, 0.006, 0.012, Vc.jawTop - 0.016, mat));            // its buttress
  for (const sx of [-1, 1]) m.add(wedge(kit, sx * J.w - 0.0045, sx * J.w + 0.0045, -0.058, -0.041, 0.006, 0.012, Vc.jawTop - 0.03, mat));   // ribs at its ends
  m.add(box(kit, [-0.017, 0.006, ed - 0.0045], [0.017, S.y, ed + 0.01], mat, 0.003));                  // the front lug, carrying the screw
  m.add(cyl(kit, 'z', [0, S.y, 0], 0.0168, ed - 0.0045, ed + 0.01, mat));                               // its boss
  m.add(box(kit, [-0.021, Vc.under - 0.025, ed + 0.002], [0.021, 0.008, ed + 0.017], mat, 0.004));     // the clamp arm, down past the edge
  m.add(box(kit, [-0.021, Vc.under - 0.025, -0.014], [0.021, Vc.under - 0.011, ed + 0.017], mat, 0.004));   // the foot under the top
  m.add(cyl(kit, 'y', [0, 0, Vc.clamp.z], 0.0098, Vc.under - 0.033, Vc.under - 0.009, mat));            // the foot's boss for the clamp screw
  return viceOut(kit, p, m);
};
// Cutters are grouped so no two shells of one group overlap (each group is its own boolean input: shells of one input that
// overlap each other count twice and leave holes as closed voids).
export const bodyMachining = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, mat = 'iron', ed = Vc.edge, S = Vc.screw, G = [kit.mesh(), kit.mesh(), kit.mesh()];
  G[0].add(box(kit, [-0.06, 0.0125, -J.face], [0.06, 0.13, ed - 0.0045 + 0.0012], mat));              // the slideway: jaw face, rails, the lug's inner face
  G[0].add(box(kit, [-0.06, Vc.under - 0.0001, -0.2], [0.06, 0, ed + 0.0005], mat));                  // the bench: the base's bottom and the clamp's inside
  G[1].add(box(kit, [-0.06, Vc.jawTop, -0.08], [0.06, 0.13, -J.face + 0.0001], mat));                 // the jaw's top skimmed flat
  G[2].add(cyl(kit, 'z', [0, S.y, 0], S.rMin + 0.0002, ed - 0.01, ed + 0.03, mat));                   // the screw's tapped hole through the lug
  for (const sx of [-1, 1]) G[2].add(cyl(kit, 'z', [sx * J.screwX, J.screwY, 0], 0.0013, -J.face - 0.011, -J.face + 0.001, mat, 16));   // the jaw plate's tapped holes
  G[2].add(cyl(kit, 'y', [0, 0, Vc.clamp.z], Vc.clamp.r + 0.0001, Vc.under - 0.05, Vc.under - 0.005, mat, 24));   // the clamp screw's tapped hole
  return viceOut(kit, p, G[p.group ?? 0]);
};
export const jawRough = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, m = kit.mesh(), mat = 'iron', S = Vc.screw, ed = Vc.edge;
  m.add(box(kit, [-J.w, 0.0122, J.face - 0.0012], [J.w, Vc.jawTop + 0.0008, 0.031], mat, 0.003));   // the moving jaw
  m.add(cyl(kit, 'z', [0, S.y, 0], 0.0128, 0.02, ed - 0.0058, mat));                                  // the boss round the screw's collar
  m.add(wedge(kit, -0.006, 0.006, 0.029, 0.0335, S.y, Vc.jawTop - 0.006, Vc.jawTop - 0.006, mat));     // a rib up the front of it
  m.add(box(kit, [J.w - 0.0042, 0.0122, 0.024], [J.w, Vc.jawTop - 0.012, 0.0335], mat, 0.002));     // flanges at its ends
  m.add(box(kit, [-J.w, 0.0122, 0.024], [-J.w + 0.0042, Vc.jawTop - 0.012, 0.0335], mat, 0.002));
  return viceOut(kit, p, m);
};
export const jawMachining = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, mat = 'iron', S = Vc.screw, G = [kit.mesh(), kit.mesh(), kit.mesh(), kit.mesh()];
  G[0].add(box(kit, [-0.06, 0, -0.01], [0.06, 0.13, J.face], mat));                                  // the jaw face
  G[1].add(box(kit, [-0.06, -0.01, 0], [0.06, 0.0127, 0.06], mat));                                   // its bottom, sliding on the rails
  G[2].add(box(kit, [-0.06, Vc.jawTop, J.face - 0.0001], [0.06, 0.13, 0.06], mat));                  // the top skimmed flat
  G[3].add(cyl(kit, 'z', [0, S.y, 0], 0.0064, 0.016, 0.05, mat));                                    // the bore for the screw's collar
  for (const sx of [-1, 1]) G[3].add(cyl(kit, 'z', [sx * J.screwX, J.screwY, 0], 0.0013, J.face - 0.001, J.face + 0.011, mat, 16));
  return viceOut(kit, p, G[p.group ?? 0]);
};

// ------------------------------------------------------------------ the jaw plates: hardened steel, cross-cut teeth
// The toothed face is a grid of diagonal pyramids (two triangles a cell, split along the valley); `tooth` = 1 on its points
// keeps the bevel off the teeth. sg: -1 the fixed jaw's plate (teeth facing +z), +1 the moving jaw's (facing -z).
export const jawPlate = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, T = J.teeth, sg = p.sg, m = kit.mesh(), mat = 'steel_tool';
  const x0 = -J.plateHalf, x1 = J.plateHalf, y0 = J.plateY0, y1 = Vc.jawTop, zv = sg * (J.plateT + T.depth), zb = sg * J.face;
  const zAt = (i, j) => ((i + j) % 2 ? sg * J.plateT : zv);    // odd: a tooth's apex (toward the gap), even: the valley
  const G = [];
  for (let i = 0; i <= T.cols; i++) { const row = []; for (let j = 0; j <= T.rows; j++) row.push(m.vert([x0 + (x1 - x0) * i / T.cols, y0 + (y1 - y0) * j / T.rows, zAt(i, j)])); G.push(row); }
  const teeth = new Set(G.flat());
  for (let i = 0; i < T.cols; i++) for (let j = 0; j < T.rows; j++) {
    const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1];
    if ((i + j) % 2 === 0) { m.face([a, b, c], mat); m.face([a, c, d], mat); }   // a and c are valleys: split along them
    else { m.face([a, b, d], mat); m.face([b, c, d], mat); }
  }
  // the sides and the back: round the border (counter-clockwise seen from +z), each border point projected onto the back
  const loop = [];
  for (let i = 0; i <= T.cols; i++) loop.push(G[i][0]);
  for (let j = 1; j <= T.rows; j++) loop.push(G[T.cols][j]);
  for (let i = T.cols - 1; i >= 0; i--) loop.push(G[i][T.rows]);
  for (let j = T.rows - 1; j >= 1; j--) loop.push(G[0][j]);
  const Bk = loop.map(i => m.vert([m.P[i][0], m.P[i][1], zb])), nl = loop.length;
  for (let k = 0; k < nl; k++) { const k1 = (k + 1) % nl; m.face([loop[k1], loop[k], Bk[k], Bk[k1]], mat); }
  m.face([...Bk].reverse(), mat);
  if (sg > 0) m.flip();
  m.outward(); m.tag('tooth', 1, [...teeth]);
  return viceOut(kit, p, m, [1, 0, 0]);
};
export const plateCuts = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, sg = p.sg, m = kit.mesh(), zf = sg * J.plateT, zb = sg * J.face, cs = 0.0031, hr = 0.00165;
  for (const sx of [-1, 1]) {
    // a countersink (90 degrees) from the toothed face, then the clearance hole through
    const prof = [[0, -0.002], [cs + 0.002, -0.002], [cs + 0.002, 0], [cs, 0], [hr, cs - hr], [hr, Math.abs(zb - zf) + 0.002], [0, Math.abs(zb - zf) + 0.002]];
    const c = kit.lathe(prof, 28, { mat: 'steel_tool', axis: 'z' }).outward();
    if (sg < 0) c.scale(1, 1, -1).outward();                    // the fixed plate's depth runs toward -z
    m.add(c.move(sx * J.screwX, J.screwY, zf));
  }
  return viceOut(kit, p, m, [1, 0, 0]);
};
// the plate screws: countersunk heads flush with the teeth's valleys, a slot across each
export const plateScrews = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, sg = p.sg, m = kit.mesh(), cs = 0.0029, hr = 0.0012, zf = sg * (J.plateT + J.teeth.depth * 0.55);
  for (const sx of [-1, 1]) {
    const prof = [[0, 0], [cs, 0], [cs * 0.98, 0.0002], [hr, cs - hr + 0.0002], [hr, 0.011], [hr * 0.7, 0.0113], [0, 0.0113]];
    const c = kit.lathe(prof, 28, { mat: 'steel_tool', axis: 'z' }).outward();
    if (sg < 0) c.scale(1, 1, -1).outward();
    m.add(c.move(sx * J.screwX, J.screwY, zf));
  }
  return viceOut(kit, p, m, [0, 0, 1]);
};
export const plateScrewSlots = ({ kit, params: p }) => {
  const Vc = p.V, J = Vc.jaw, sg = p.sg, m = kit.mesh(), zf = sg * (J.plateT + J.teeth.depth * 0.55), d = 0.0007;
  for (const sx of [-1, 1]) {
    const z0 = Math.min(zf - sg * 0.002, zf + sg * d), z1 = Math.max(zf - sg * 0.002, zf + sg * d);
    m.add(box(kit, [sx * J.screwX - 0.0036, J.screwY - 0.00028, z0], [sx * J.screwX + 0.0036, J.screwY + 0.00028, z1], 'steel_tool').outward());
  }
  return viceOut(kit, p, m, [0, 0, 1]);
};

// ------------------------------------------------------------------ the screw: a square thread, its end boss with the cross-hole
const squareProf = t => { t -= Math.floor(t); const e = 0.05; return t < e ? t / e : t < 0.5 - e ? 1 : t < 0.5 ? (0.5 - t) / e : 0; };
const vProf = t => { t -= Math.floor(t); return t < 0.125 ? 1 : t < 0.5 ? 1 - (t - 0.125) / 0.375 : t < 0.625 ? 0 : (t - 0.625) / 0.375; };
/** a threaded rod round +z from z0 to z1: radius rMin + (rMaj - rMin) * prof(z / pitch - turn), n round, rows per pitch */
function threadRod(kit, z0, z1, rMin, rMaj, pitch, prof, mat, n = 28, perPitch = 20, chamfer = [0, 0]) {
  const m = kit.mesh(), rows = Math.max(2, Math.round((z1 - z0) / (pitch / perPitch))), I = [];
  for (let i = 0; i <= rows; i++) {
    const z = z0 + (z1 - z0) * i / rows, ring = [];
    for (let j = 0; j < n; j++) {
      const a = 2 * Math.PI * j / n; let r = rMin + (rMaj - rMin) * prof(z / pitch - a / (2 * Math.PI));
      if (chamfer[0]) r = Math.min(r, rMin * 0.9 + (z - z0));
      if (chamfer[1]) r = Math.min(r, rMin * 0.9 + (z1 - z));
      ring.push(m.vert([r * Math.cos(a), r * Math.sin(a), z]));
    }
    I.push(ring);
  }
  m.quads(I, mat, { wrap: true });
  const c0 = m.vert([0, 0, z0]), c1 = m.vert([0, 0, z1]);
  m.quads([new Array(n).fill(c0), I[0]], mat, { wrap: true }); m.quads([I[rows], new Array(n).fill(c1)], mat, { wrap: true });
  return m.outward();
}
export const viceScrew = ({ kit, params: p }) => {
  const S = p.V.screw, m = kit.mesh(), mat = 'steel_tool';
  const rod = threadRod(kit, S.z0, S.z1 + 0.0005, S.rMin, S.rMaj, S.pitch, squareProf, mat, 32, 18);
  m.add(rod.move(0, S.y, 0));
  m.tag('thread', 1);
  return viceOut(kit, p, m);
};
export const viceScrewEnd = ({ kit, params: p }) => {
  const S = p.V.screw, mat = 'steel_tool';
  const m = turnedAt(kit, 'z', [0, S.y, 0], [[0, S.z1 - 0.001], [S.rMin + 0.0004, S.z1 - 0.001], [S.boss - 0.0006, S.z1 + 0.0012], [S.boss, S.z1 + 0.002], [S.boss, S.end - 0.0016], [S.boss - 0.0012, S.end - 0.0004], [S.boss - 0.003, S.end], [0, S.end]], mat, 40);
  return viceOut(kit, p, m);
};
export const viceScrewHole = ({ kit, params: p }) => {
  const S = p.V.screw;
  return viceOut(kit, p, cyl(kit, 'y', [0, 0, S.hole], S.holeR, S.y - 0.02, S.y + 0.02, 'steel_tool', 24));
};
export const tommyBar = ({ kit, params: p }) => {
  const S = p.V.screw, T = p.V.bar, prof = [[0, T.bottom - T.ball], [T.ball * 0.6, T.bottom - T.ball * 0.8], [T.ball, T.bottom], [T.ball * 0.7, T.bottom + T.ball * 0.75], [T.r, T.bottom + T.ball * 1.1],
    [T.r, T.top - T.ball * 1.1], [T.ball * 0.7, T.top - T.ball * 0.75], [T.ball, T.top], [T.ball * 0.6, T.top + T.ball * 0.8], [0, T.top + T.ball]].map(([r, h]) => [r, S.y + h - 0.0]);
  return viceOut(kit, p, turnedAt(kit, 'y', [0, 0, S.hole], prof, 'steel_tool', 24), [0, 1, 0]);
};
// the clamp screw under the top: a swivel pad against the underside, the thread through the foot's boss, a small bar below
export const clampScrew = ({ kit, params: p }) => {
  // params.only: 'a' the threaded rod (the model), 'b' the pad on top and the boss below (joined to it)
  const Vc = p.V, C = Vc.clamp, u = Vc.under, m = kit.mesh(), mat = 'steel_tool';
  if (p.only === 'b') {
    m.add(turnedAt(kit, 'y', [0, 0, C.z], [[0, u - 0.0045], [C.pad * 0.8, u - 0.0045], [C.pad, u - 0.0035], [C.pad, u - 0.0008], [C.pad * 0.85, u], [0, u]], mat, 32));
    m.add(turnedAt(kit, 'y', [0, 0, C.z], [[0, u - 0.058], [0.005, u - 0.058], [0.0055, u - 0.0565], [0.0055, u - 0.0475], [C.r, u - 0.045], [0, u - 0.045]], mat, 28));
  } else {
    const rod = threadRod(kit, u - 0.046, u - 0.004, C.r - 0.0006, C.r, 0.001, vProf, mat, 16, 6);   // (under the top: seldom seen)
    m.add(rod.xf(kit.M4.rotate('x', -Math.PI / 2)).move(0, 0, C.z));   // z -> y
  }
  return viceOut(kit, p, m, [0, 1, 0]);
};
export const clampBar = ({ kit, params: p }) => {
  const Vc = p.V, C = Vc.clamp, u = Vc.under, y = u - 0.0525;
  return viceOut(kit, p, turnedAt(kit, 'x', [0, y, C.z], [[0, -0.026], [0.0028, -0.0255], [0.0028, -0.0235], [0.0017, -0.022], [0.0017, 0.022], [0.0028, 0.0235], [0.0028, 0.0255], [0, 0.026]], 'steel_tool', 20), [1, 0, 0]);
};
export const clampBarHole = ({ kit, params: p }) => {
  const Vc = p.V, C = Vc.clamp, u = Vc.under;
  return viceOut(kit, p, cyl(kit, 'x', [0, u - 0.0525, C.z], 0.0018, -0.01, 0.01, 'steel_tool', 16), [1, 0, 0]);
};

// ------------------------------------------------------------------ the turns
export const turnsBar = ({ kit, params: p }) => {
  const T = p.T.bar, s = T.s;
  return viceOut(kit, p, box(kit, [T.x0, T.y0, -s / 2], [T.x1, T.y0 + s, s / 2], 'steel_tool'), [1, 0, 0]);
};
export const turnsTang = ({ kit, params: p }) => {
  const T = p.T, J = p.V.jaw;
  return viceOut(kit, p, box(kit, [-T.tang.x, T.tang.y0, -J.plateT + 0.00002], [T.tang.x, T.bar.y0 + 0.002, J.plateT - 0.00002], 'steel_tool'), [1, 0, 0]);
};
// a poppet: a block wrapping the bar, rising to a round boss carrying the centre (or the runner)
export const poppet = ({ kit, params: p }) => {
  // params.only: 'a' the round head along x (the model), 'b' the block below it and the boss on top (joined to it)
  const T = p.T, P = T.poppet, x = P.xs[p.k], m = kit.mesh(), mat = 'steel_tool', hw = P.w / 2, hd = P.d / 2;
  if (p.only === 'b') {
    m.add(box(kit, [x - hw, P.y0, -hd], [x + hw, T.cy, hd], mat));
    m.add(cyl(kit, 'y', [x, 0, 0], 0.0052, T.cy + hd - 0.004, P.y1 - 0.004, mat, 28));      // the boss for the top set screw
  } else m.add(cyl(kit, 'x', [0, T.cy, 0], hd, x - hw, x + hw, mat, 36));
  return viceOut(kit, p, m, [1, 0, 0]);
};
export const poppetCuts = ({ kit, params: p }) => {
  const T = p.T, P = T.poppet, x = P.xs[p.k], G = [kit.mesh(), kit.mesh(), kit.mesh()], s = T.bar.s / 2 + 0.00012, rr = p.k === 0 ? T.centre.r : T.runner.r;
  G[0].add(box(kit, [x - 0.03, T.bar.y0 - 0.00012, -s], [x + 0.03, T.bar.y0 + T.bar.s + 0.00012, s], 'steel_tool'));   // the square hole for the bar
  G[1].add(cyl(kit, 'x', [0, T.cy, 0], rr + 0.00008, x - 0.03, x + 0.03, 'steel_tool', 28));                           // the bore for the centre
  G[2].add(cyl(kit, 'y', [x, 0, 0], 0.0017, T.cy, P.y1 + 0.01, 'steel_tool', 16));                                     // the top set screw's hole
  G[2].add(cyl(kit, 'z', [x, T.bar.y0 + T.bar.s / 2, 0], 0.0017, 0, P.d, 'steel_tool', 16));                           // the side set screw's hole (to the bar)
  return viceOut(kit, p, G[p.group ?? 0], [1, 0, 0]);
};
// thumb screws: a fluted head on a short neck, the thread into the poppet (axis 'y' on top, 'z' at the side)
export const thumbScrews = ({ kit, params: p }) => {
  const T = p.T, P = T.poppet, m = kit.mesh(), mat = 'steel_tool';
  const head = (axis, c, h0) => {
    const prof = [[0, h0 - 0.006], [0.0017, h0 - 0.006], [0.0017, h0 + 0.0006], [0.0024, h0 + 0.001], [0.0024, h0 + 0.0022], [0.0049, h0 + 0.0024], [0.0052, h0 + 0.003], [0.0052, h0 + 0.0055], [0.0047, h0 + 0.0062], [0, h0 + 0.0063]];
    const t = kit.lathe(prof, 36, { mat, axis: 'z' }).outward();
    t.warp(q => { const r = Math.hypot(q[0], q[1]); if (r < 0.0045 || q[2] < h0 + 0.0026 || q[2] > h0 + 0.006) return q; const a = Math.atan2(q[1], q[0]), k = 1 - 0.09 * Math.max(0, Math.cos(a * 12)) ** 2; return [q[0] * k, q[1] * k, q[2]]; });
    return orient(t, axis, c);
  };
  const x = P.xs[p.k];
  m.add(head('y', [x, 0, 0], P.y1 - 0.0038));
  m.add(head('z', [x, T.bar.y0 + T.bar.s / 2, 0], P.d / 2 - 0.0002));
  return viceOut(kit, p, m, [0, 1, 0]);
};
// the centre (pointed, hardened steel) and the runner (brass, a coned hole for the arbor's pivot)
export const centre = ({ kit, params: p }) => {
  const C = p.T.centre, r = C.r, cone = r / Math.tan(Math.PI / 6);
  const prof = [[0, C.x0 - 0.004], [0.0035, C.x0 - 0.004], [0.004, C.x0 - 0.0032], [0.004, C.x0 + 0.0002], [r, C.x0 + 0.0006], [r, C.x1 - cone], [r * 0.3, C.x1 - cone * 0.3], [0.0001, C.x1], [0, C.x1]];
  return viceOut(kit, p, turnedAt(kit, 'x', [0, p.T.cy, 0], prof, 'steel_tool', 32), [1, 0, 0]);
};
export const runner = ({ kit, params: p }) => {
  const R = p.T.runner, r = R.r;
  const prof = [[0, R.x0], [r - 0.0003, R.x0], [r, R.x0 + 0.0003], [r, R.x1 - 0.0004], [0.0042, R.x1 + 0.0002], [0.0042, R.x1 + 0.0036], [0.0035, R.x1 + 0.0042], [0, R.x1 + 0.0042]];
  return viceOut(kit, p, turnedAt(kit, 'x', [0, p.T.cy, 0], prof, 'brass_worn', 32), [1, 0, 0]);
};
export const runnerHole = ({ kit, params: p }) => {
  const R = p.T.runner;
  return viceOut(kit, p, turnedAt(kit, 'x', [0, p.T.cy, 0], [[0, R.x0 - 0.001], [0.0012, R.x0 - 0.001], [0.0008, R.x0 + 0.0004], [0.0004, R.x0 + 0.0024], [0, R.x0 + 0.0026]], 'brass_worn', 20), [1, 0, 0]);
};
// the T-rest: a base clamped on the bar, a post, the T on which the graver rests
export const tRest = ({ kit, params: p }) => {
  // params.only: 'a' the post (the model), 'b' the base on the bar and the T on top (joined to it)
  const T = p.T, R = T.rest, m = kit.mesh(), mat = 'steel_tool', s = T.bar.s / 2;
  if (p.only === 'b') {
    m.add(box(kit, [R.x - R.w / 2, R.y0, -s - 0.003], [R.x + R.w / 2, T.bar.y0 + T.bar.s + 0.004, s + 0.0068], mat));
    m.add(box(kit, [R.x - 0.019, R.tTop - 0.0034, R.z - 0.0016], [R.x + 0.019, R.tTop, R.z + 0.0016], mat));
  } else m.add(cyl(kit, 'y', [R.x, 0, R.z], 0.0026, T.bar.y0 + T.bar.s + 0.002, R.tTop - 0.0025, mat, 24));
  return viceOut(kit, p, m, [1, 0, 0]);
};
export const tRestCuts = ({ kit, params: p }) => {
  const T = p.T, R = T.rest, G = [kit.mesh(), kit.mesh()], s = T.bar.s / 2 + 0.00012;
  G[0].add(box(kit, [R.x - 0.03, T.bar.y0 - 0.00012, -s], [R.x + 0.03, T.bar.y0 + T.bar.s + 0.00012, s], 'steel_tool'));
  G[1].add(cyl(kit, 'z', [R.x, T.bar.y0 + T.bar.s / 2, 0], 0.0016, -0.02, 0, 'steel_tool', 16));
  return viceOut(kit, p, G[p.group ?? 0], [1, 0, 0]);
};
export const tRestScrew = ({ kit, params: p }) => {
  const T = p.T, R = T.rest, h0 = -(T.bar.s / 2 + 0.003) + 0.0002, prof = [[0, h0 + 0.005], [0.0015, h0 + 0.005], [0.0015, h0], [0.0038, h0 - 0.0002], [0.004, h0 - 0.0008], [0.004, h0 - 0.0035], [0.0036, h0 - 0.0041], [0, h0 - 0.0042]];
  return viceOut(kit, p, turnedAt(kit, 'z', [R.x, T.bar.y0 + T.bar.s / 2, 0], prof, 'steel_tool', 28), [0, 0, 1]);
};
// the arbor: pivots, a body, a shoulder; its brass ferrule (the bow's string goes round it) is a separate piece
export const arbor = ({ kit, params: p }) => {
  const A = p.T.arbor, r = A.r, prof = [[0, A.x0], [0.00045, A.x0 + 0.00008], [0.00045, A.x0 + 0.0022], [r * 0.8, A.x0 + 0.0026], [r, A.x0 + 0.0034], [r, A.ferrule.x - A.ferrule.w / 2 - 0.0015],
    [r * 1.5, A.ferrule.x - A.ferrule.w / 2 - 0.0008], [r * 1.5, A.ferrule.x + A.ferrule.w / 2 + 0.0008], [r, A.ferrule.x + A.ferrule.w / 2 + 0.0016], [r, 0.012], [r * 1.9, 0.0128], [r * 1.9, 0.0148], [r, 0.0156],
    [r, A.x1 - 0.0034], [r * 0.8, A.x1 - 0.0026], [0.00045, A.x1 - 0.0022], [0.00045, A.x1 - 0.00008], [0, A.x1]];
  return viceOut(kit, p, turnedAt(kit, 'x', [0, p.T.cy, 0], prof, 'steel', 28), [1, 0, 0]);
};
export const ferrule = ({ kit, params: p }) => {
  const F = p.T.arbor.ferrule, x0 = F.x - F.w / 2, x1 = F.x + F.w / 2, ri = p.T.arbor.r * 1.5 - 0.00005, g = F.r - 0.0012;
  const prof = [[ri, x0], [F.r - 0.0003, x0], [F.r, x0 + 0.0003], [F.r, x0 + 0.0009], [g, F.x], [F.r, x1 - 0.0009], [F.r, x1 - 0.0003], [F.r - 0.0003, x1], [ri, x1], [ri, x0]];
  return viceOut(kit, p, turnedAt(kit, 'x', [0, p.T.cy, 0], prof, 'brass_worn', 40), [1, 0, 0]);
};
