// The clockmaker's bench, to layout.BENCH: a heavy old hardwood top of four boards (each its own log: grain through uv with
// clockwork:toolframe in chart mode, as grainframe does), the front edge worn round where forearms have rested for decades
// (more in the middle, with dents), the joints between boards shown by small chamfers; four legs, aprons, low stretchers;
// a raised back rail; a shallow drawer in the front apron (its front set in an opening cut by boolean, a brass knob); and
// the tool rack along the back (a shelf drilled for screwdrivers, a block slotted for files: holes and slots by boolean).
// It stands against the back wall (z = 0) under the window. Static parts: tool_bench_top, tool_bench_frame, tool_bench_rack;
// the drawer (tool_bench_drawer) slides out toward +z.
import { graph } from 'daedala';
import { piece as pieceAny, buildFaces, addKeep, PRIM, WOOD_BOARD, L, TOP, LIB_BENCH } from './tools_lib.ts';
import { RACK } from './tools.ts';

const B = L.BENCH;
const piece = (g: any, name: string, p: any) => pieceAny(g, name, { lib: LIB_BENCH, ...p });
// the frame under the top
export const FRAME = {
  under: TOP - B.thick,                                  // the top's underside
  leg: 0.075, legX: B.x1 - 0.07, legZf: 0.715, legZb: 0.07,   // legs: square; outer faces at x = +-legX + leg/2, front faces at legZf, back faces at legZb
  apron: { h: 0.1, t: 0.022 },
  stretcher: { y: 0.11, h: 0.06, t: 0.03 },
  rail: { h: 0.075, t: 0.02, z0: B.zBack },              // the raised back rail standing on the top's back edge
  drawer: { x0: -0.21, x1: 0.31, y0: TOP - B.thick - 0.091, y1: TOP - B.thick - 0.011, gap: 0.0016, depth: 0.42, knob: 0.011 },
};
export const BOARDS = [0.19, 0.178, 0.2, 0.172];         // widths front to back (sum = depth of the top)

// ------------------------------------------------------------------ model code
const boxFaces = (kit, lo, hi, mat) => {
  const m = kit.mesh(), c = [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]].map(p => m.vert(p));
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]].forEach(f => m.face(f.map(k => c[k]), mat));
  return m;
};
/** a board (box) with its grain frame: axis along the grain, normal of its main face, origin on that face, its own seed */
const board = (kit, lo, hi, axis, nrm, seed, mat = 'wood_bench') => {
  const m = boxFaces(kit, lo, hi, mat), o = [(lo[0] + hi[0]) / 2 + nrm[0] * (hi[0] - lo[0]) / 2, (lo[1] + hi[1]) / 2 + nrm[1] * (hi[1] - lo[1]) / 2, (lo[2] + hi[2]) / 2 + nrm[2] * (hi[2] - lo[2]) / 2];
  for (const f of m.F) { f.gaxis = axis; f.gnorm = nrm; f.gorigin = o; f.gseed = seed; }
  return m;
};
const WPRIM = { ...PRIM, gnorm: { size: 3, def: [0, 1, 0] } };

// One board of the top, along x: a section in (y, z) extruded through stations along x. The front board's front edge is
// rounded over a radius that wanders along the bench (worn most where the work is done, a few dents); other edges square
// (the bevel rounds them a little).
export const topBoard = ({ kit, params: p }) => {
  const { z0, z1, y0, y1, front, seed, x0, x1 } = p, m = kit.mesh(), n = 49, rings = [];
  const fbm = kit.noise.fbm;
  for (let k = 0; k < n; k++) {
    const x = x0 + (x1 - x0) * k / (n - 1), sec = [];
    if (front) {
      // wear: deeper in the middle of the bench and under the vice; dents where things were dropped
      const u = (x - x0) / (x1 - x0), wear = 0.0045 + 0.0035 * Math.exp(-(((x - 0.1) / 0.45) ** 2)) + 0.0015 * Math.exp(-(((x - 0.8) / 0.12) ** 2)) + 0.0012 * fbm([x * 3, 0.3, seed], 1, 2, 3);
      const dent = 0.0018 * Math.max(0, fbm([x * 21, 1.7, seed], 1, 5, 2) - 0.35) * 2.5;
      const R = Math.max(0.002, wear), Rb = 0.0025, ny = 6;
      sec.push([y0, z0], [y1, z0]);                                   // back bottom, back top
      for (let j = 0; j <= ny; j++) { const a = (Math.PI / 2) * j / ny; sec.push([y1 - R + R * Math.cos(a) - dent * Math.sin(2 * a), z1 - R + R * Math.sin(a) - dent * Math.sin(2 * a)]); }   // the worn front-top round
      for (let j = 1; j <= 3; j++) { const a = (Math.PI / 2) * j / 3; sec.push([y0 + Rb - Rb * Math.sin(a), z1 - Rb + Rb * Math.cos(a)]); }       // the front-bottom round
      void u;
    } else sec.push([y0, z0], [y1, z0], [y1, z1], [y0, z1]);
    rings.push(sec.map(([y, z]) => m.vert([x, y, z])));
  }
  const ns = rings[0].length;
  for (let k = 0; k + 1 < n; k++) for (let e = 0; e < ns; e++) m.face([rings[k][e], rings[k][(e + 1) % ns], rings[k + 1][(e + 1) % ns], rings[k + 1][e]], 'wood_bench');
  m.face([...rings[0]].reverse(), 'wood_bench'); m.face([...rings[n - 1]], 'wood_bench');
  m.outward();
  for (const f of m.F) { f.gaxis = [1, 0, 0]; f.gnorm = [0, 1, 0]; f.gorigin = [x0, y1, (z0 + z1) / 2]; f.gseed = seed; }
  return buildFaces(m.part('tool_bench_top'), WPRIM);
};

// legs, aprons, stretchers and the back rail: boards that touch (unioned by the pipeline: the joints show as grain changes)
export const benchFrame = ({ kit, params: p }) => {
  const F = p.F, B = p.B, m = kit.mesh(), lg = F.leg, ux = F.legX, under = F.under, ah = F.apron.h, at = F.apron.t;
  let seed = 100;
  const legs = [[-ux, F.legZf], [ux, F.legZf], [-ux, F.legZb + lg], [ux, F.legZb + lg]];
  for (const [x, zf] of legs) addKeep(m, board(kit, [x - lg / 2, 0, zf - lg], [x + lg / 2, under, zf], [0, 1, 0], [0, 0, 1], seed++));
  const ix0 = -ux + lg / 2, ix1 = ux - lg / 2, zb = F.legZb, zf = F.legZf;
  // aprons: the back and the sides; the front is its own piece (the drawer opening)
  addKeep(m, board(kit, [ix0, under - ah, zb + lg / 2 - at / 2], [ix1, under, zb + lg / 2 + at / 2], [1, 0, 0], [0, 0, 1], seed++));
  for (const x of [-ux, ux]) addKeep(m, board(kit, [x - at / 2, under - ah, zb + lg], [x + at / 2, under, zf - lg], [0, 0, 1], [Math.sign(x), 0, 0], seed++));
  // stretchers: the two sides low down, and one along the back
  const sy = F.stretcher.y, sh = F.stretcher.h, st = F.stretcher.t;
  for (const x of [-ux, ux]) addKeep(m, board(kit, [x - st / 2, sy, zb + lg], [x + st / 2, sy + sh, zf - lg], [0, 0, 1], [Math.sign(x), 0, 0], seed++));
  addKeep(m, board(kit, [ix0, sy + 0.01, zb + lg / 2 - st / 2], [ix1, sy + 0.01 + sh, zb + lg / 2 + st / 2], [1, 0, 0], [0, 0, 1], seed++));
  return buildFaces(m.part('tool_bench_frame'), WPRIM);
};
// the front apron with its drawer opening (cut by benchApronCut)
export const benchApron = ({ kit, params: p }) => {
  const F = p.F, ux = F.legX, lg = F.leg, at = F.apron.t;
  const m = board(kit, [-ux + lg / 2, F.under - F.apron.h, F.legZf - at - 0.006], [ux - lg / 2, F.under, F.legZf - 0.006], [1, 0, 0], [0, 0, 1], 120);
  return buildFaces(m.part('tool_bench_frame'), WPRIM);
};
export const benchApronCut = ({ kit, params: p }) => {
  const D = p.F.drawer, g = D.gap, F = p.F;
  return buildFaces(boxFaces(kit, [D.x0 - g, D.y0 - g, F.legZf - 0.05], [D.x1 + g, D.y1 + g, F.legZf + 0.01], 'wood_bench').part('tool_bench_frame'), WPRIM);
};
// the raised back rail: a board on edge along the back of the top, its ends swept down in a curve, its top edge rounded
export const backRail = ({ kit, params: p }) => {
  const R = p.F.rail, B = p.B, m = kit.mesh(), z0 = R.z0, z1 = R.z0 + R.t, y0 = TOP, h = R.h, n = 13, end = 0.09;
  // columns along x from the foot (y0) up to the top line, which sweeps down at each end in a curve to a low foot
  const top = [];
  for (let k = 0; k <= n; k++) { const t = k / n; top.push([B.x0 + end * t, y0 + 0.018 + (h - 0.018) * Math.sin(t * Math.PI / 2) ** 1.4]); }
  for (let k = n; k >= 0; k--) { const t = k / n; top.push([B.x1 - end * t, y0 + 0.018 + (h - 0.018) * Math.sin(t * Math.PI / 2) ** 1.4]); }
  const Fr = top.map(([x, y]) => [m.vert([x, y0, z1]), m.vert([x, y, z1])]), Bk = top.map(([x, y]) => [m.vert([x, y0, z0]), m.vert([x, y, z0])]);
  for (let k = 0; k + 1 < top.length; k++) {
    m.face([Fr[k][0], Fr[k + 1][0], Fr[k + 1][1], Fr[k][1]], 'wood_bench');            // the front face, a strip
    m.face([Bk[k][0], Bk[k][1], Bk[k + 1][1], Bk[k + 1][0]], 'wood_bench');            // the back face
    m.face([Fr[k][1], Fr[k + 1][1], Bk[k + 1][1], Bk[k][1]], 'wood_bench');            // the top edge
    m.face([Fr[k][0], Bk[k][0], Bk[k + 1][0], Fr[k + 1][0]], 'wood_bench');            // the bottom (on the bench top)
  }
  const last = top.length - 1;
  m.face([Fr[0][0], Fr[0][1], Bk[0][1], Bk[0][0]], 'wood_bench');                     // the ends (low feet)
  m.face([Fr[last][0], Bk[last][0], Bk[last][1], Fr[last][1]], 'wood_bench');
  m.outward();
  for (const f of m.F) { f.gaxis = [1, 0, 0]; f.gnorm = [0, 0, 1]; f.gorigin = [0, y0, z1]; f.gseed = 130; }
  return buildFaces(m.part('tool_bench_frame'), WPRIM);
};

// the drawer: its front (flush with the apron, inside the opening), sides, back and bottom behind it; the knob separately
export const drawerBox = ({ kit, params: p }) => {
  const D = p.F.drawer, F = p.F, m = kit.mesh(), zf = F.legZf - 0.006, t = 0.016, st = 0.01;
  addKeep(m, board(kit, [D.x0, D.y0, zf - t], [D.x1, D.y1, zf], [1, 0, 0], [0, 0, 1], 140));                                  // the front
  const zb = zf - D.depth;
  addKeep(m, board(kit, [D.x0 + 0.008, D.y0 + 0.004, zb], [D.x0 + 0.008 + st, D.y1 - 0.006, zf - t - 0.0005], [0, 0, 1], [1, 0, 0], 141));    // sides (set in from the front's ends)
  addKeep(m, board(kit, [D.x1 - 0.008 - st, D.y0 + 0.004, zb], [D.x1 - 0.008, D.y1 - 0.006, zf - t - 0.0005], [0, 0, 1], [-1, 0, 0], 142));
  addKeep(m, board(kit, [D.x0 + 0.008 + st + 0.0005, D.y0 + 0.004, zb], [D.x1 - 0.008 - st - 0.0005, D.y1 - 0.012, zb + st], [1, 0, 0], [0, 0, 1], 143));   // the back
  addKeep(m, board(kit, [D.x0 + 0.008 + st + 0.0005, D.y0 + 0.004, zb + st + 0.0005], [D.x1 - 0.008 - st - 0.0005, D.y0 + 0.0095, zf - t - 0.0005], [1, 0, 0], [0, 1, 0], 144));   // the bottom
  return buildFaces(m.part('tool_bench_drawer'), WPRIM);
};
export const drawerKnob = ({ kit, params: p }) => {
  const D = p.F.drawer, F = p.F, zf = F.legZf - 0.006, r = D.knob, prof = [[0, -0.004], [0.0042, -0.004], [0.0042, 0], [0.0036, 0.002], [0.0036, 0.006], [r * 0.7, 0.0085], [r, 0.012], [r * 0.98, 0.0145], [r * 0.82, 0.017], [r * 0.5, 0.0182], [0, 0.0186]];
  const m = kit.lathe(prof, 32, { mat: 'brass_worn', axis: 'z' }).outward().move((D.x0 + D.x1) / 2, (D.y0 + D.y1) / 2, zf);
  for (const f of m.F) { f.gaxis = [0, 0, 1]; f.gorigin = [(D.x0 + D.x1) / 2, (D.y0 + D.y1) / 2, zf]; f.gseed = 145; }
  return buildFaces(m.part('tool_bench_drawer'), PRIM);
};

// the rack: a shelf on two end posts (drilled for screwdrivers), and a block in front of it (slotted for files)
export const rackShelf = ({ kit, params: p }) => {
  const R = p.R, S = R.shelf, m = kit.mesh(), y0 = S.y - S.thick / 2, y1 = S.y + S.thick / 2;
  addKeep(m, board(kit, [R.x0, y0, S.z0], [R.x1, y1, S.z1], [1, 0, 0], [0, 1, 0], 150));
  return buildFaces(m.part('tool_bench_rack'), WPRIM);
};
export const rackPosts = ({ kit, params: p }) => {
  const R = p.R, S = R.shelf, m = kit.mesh(), y0 = S.y - S.thick / 2 + 0.0004;
  addKeep(m, board(kit, [R.x0, TOP, S.z0], [R.x0 + 0.014, y0, S.z1], [0, 1, 0], [-1, 0, 0], 151));
  addKeep(m, board(kit, [R.x1 - 0.014, TOP, S.z0], [R.x1, y0, S.z1], [0, 1, 0], [1, 0, 0], 152));
  return buildFaces(m.part('tool_bench_rack'), WPRIM);
};
export const rackHoles = ({ kit, params: p }) => {
  const R = p.R, S = R.shelf, m = kit.mesh();
  for (const x of S.holes) m.add(kit.lathe([[0, S.y - 0.02], [S.r, S.y - 0.02], [S.r, S.y + 0.02], [0, S.y + 0.02]], 20, { mat: 'wood_bench', axis: 'y' }).outward().move(x, 0, R.holeZ));
  return buildFaces(m.part('tool_bench_rack'), WPRIM);
};
export const rackBlock = ({ kit, params: p }) => {
  const R = p.R, K = R.block, m = board(kit, [R.x0, TOP, K.z0], [R.x1, TOP + K.h, K.z1], [1, 0, 0], [0, 1, 0], 153);
  return buildFaces(m.part('tool_bench_rack'), WPRIM);
};
export const rackSlots = ({ kit, params: p }) => {
  const R = p.R, K = R.block, m = kit.mesh(), y1 = TOP + K.h + 0.01, y0 = TOP + K.h - K.depth;
  for (const x of K.slots) m.add(boxFaces(kit, [x - K.sx / 2, y0, R.slotZ - K.sz / 2], [x + K.sx / 2, y1, R.slotZ + K.sz / 2], 'wood_bench'));
  return buildFaces(m.part('tool_bench_rack'), WPRIM);
};

// ------------------------------------------------------------------ the pipeline
const WOOD_BEVEL = { width: 0.0012, segments: 2, edges: 'angle > 30 && convex > 0' };
const UV_BIG = { resolution: 2048, padding: 4 };
export function buildBench(g: any) {
  return g.once('bench', () => {
    const P = { F: FRAME, B, R: RACK };
    const x0 = B.x0, x1 = B.x1, y0 = TOP - B.thick, y1 = TOP;
    const boards = [];
    let z1 = B.zFront;
    BOARDS.forEach((w, k) => {
      const z0 = z1 - w, lift = [0, 0.0003, -0.0002, 0.0004][k];
      boards.push(piece(g, `bench_board_${k}`, { code: topBoard, params: { x0, x1, y0, y1: y1 + lift, z0: z0 + 0.0002, z1: z1 - 0.0002, front: k === 0, seed: 7 + k * 13 }, bevel: { ...WOOD_BEVEL, width: 0.0011 }, uv: UV_BIG, frame: WOOD_BOARD, seamBevel: true }));
      z1 = z0;
    });
    const top = g.merge('tool_bench_top', boards);
    const frame = g.merge('tool_bench_frame', [
      piece(g, 'bench_frame', { code: benchFrame, params: P, bevel: { ...WOOD_BEVEL, width: 0.0016 }, uv: UV_BIG, frame: WOOD_BOARD, seamBevel: true }),
      piece(g, 'bench_apron', { code: benchApron, cut: benchApronCut, params: P, bevel: { ...WOOD_BEVEL, width: 0.0014 }, uv: UV_BIG, frame: WOOD_BOARD, seamBevel: true }),
      piece(g, 'bench_rail', { code: backRail, params: P, bevel: { ...WOOD_BEVEL, width: 0.0018, segments: 3 }, uv: UV_BIG, frame: WOOD_BOARD, seamBevel: true }),
    ]);
    const drawer = g.merge('tool_bench_drawer', [
      piece(g, 'bench_drawer', { code: drawerBox, params: P, bevel: { ...WOOD_BEVEL, width: 0.001 }, uv: UV_BIG, frame: WOOD_BOARD, seamBevel: true }),
      piece(g, 'bench_knob', { code: drawerKnob, params: P, bevel: { width: 0.0002, segments: 2, edges: 'angle > 30 && convex > 0' }, frame: { mode: 'conformal', out: ['fa', 'fb', 'fc'], carry: ['cut'] } }),
    ]);
    const rack = g.merge('tool_bench_rack', [
      piece(g, 'rack_shelf', { code: rackShelf, join: rackPosts, cut: rackHoles, params: P, bevel: { ...WOOD_BEVEL, width: 0.0008 }, frame: WOOD_BOARD }),
      piece(g, 'rack_block', { code: rackBlock, cut: rackSlots, params: P, bevel: { ...WOOD_BEVEL, width: 0.0008 }, frame: WOOD_BOARD }),
    ]);
    return { top, frame, drawer, rack };
  });
}

export default graph('bench', g => {
  const b = buildBench(g);
  // sizes against the layout: the top's extent and surface, the frame under it, nothing past the wall or the floor
  g.assert('top_size', b.top, { expect: [`abs(bbox.min.x - ${B.x0}) < 0.001`, `abs(bbox.max.x - ${B.x1}) < 0.001`, `abs(bbox.min.z - ${B.zBack}) < 0.001`, `abs(bbox.max.z - ${B.zFront}) < 0.001`, `abs(bbox.max.y - ${TOP}) < 0.0006`, `abs(bbox.min.y - ${TOP - B.thick}) < 0.0006`] });
  g.assert('frame_under', b.frame, { expect: ['bbox.min.y > -0.0001', `bbox.min.z > ${B.zBack - 0.0001}`, `bbox.max.z < ${B.zFront}`, `bbox.min.x > ${B.x0 - 0.0001}`, `bbox.max.x < ${B.x1 + 0.0001}`] });
  g.assert('rack_footprint', b.rack, { expect: [`bbox.min.x > ${L.ON_BENCH.rack.c[0] - L.ON_BENCH.rack.size[0] / 2}`, `bbox.max.x < ${L.ON_BENCH.rack.c[0] + L.ON_BENCH.rack.size[0] / 2}`, `bbox.min.z > ${L.ON_BENCH.rack.c[1] - L.ON_BENCH.rack.size[1] / 2}`, `bbox.max.z < ${L.ON_BENCH.rack.c[1] + L.ON_BENCH.rack.size[1] / 2}`, `bbox.min.y > ${TOP - 0.0001}`] });
  // closed solids before the unwrap; holes through the shelf (genus), slots in the block; the drawer opening through the apron
  g.assert('shelf_drilled', 'rack_shelf_cut', { expect: ['mesh.openEdges == 0', `detail.boolean.genus == ${RACK.shelf.holes.length}`] });
  g.assert('block_slotted', 'rack_block_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.volume < detail.boolean.inputVolumes[0]'] });
  g.assert('apron_opening', 'bench_apron_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.genus == 1'] });
  // each board's grain through its unwrap: within 0.3 mm (the end bevels folded into the face charts), the worn round of the front edge (a curved chart) within 2 mm
  for (let k = 0; k < 4; k++) g.assert(`board_${k}_grain`, `bench_board_${k}_frame`, { expect: [`detail.grainframe.residual.max < ${k === 0 ? 0.002 : 0.0003}`, 'detail.uv.pack.overlapTexels == 0'], values: ['detail.grainframe.charts', 'detail.grainframe.residual.max', 'detail.bevel.narrowed'] });
  g.assert('frame_grain', 'bench_frame_frame', { expect: ['detail.grainframe.residual.max < 0.001', 'detail.grainframe.residual.mean < 0.0003'], values: ['detail.grainframe.charts'] });
  g.merge('bench_all', [b.top, b.frame, b.drawer, b.rack]);
  return [b.top, b.frame, b.drawer, b.rack];
});
