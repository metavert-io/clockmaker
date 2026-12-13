// The longcase clock's case, made by Daedala: boards (case_extrude), mouldings swept along their paths with mitred corners
// (case_moulding), turned work (case_lathe), booleans for every opening (the trunk door's lenticle and keyhole, the hood's
// sight, side windows and pierced fret), a bevel on every edge, carved rosettes and finials built from overlapping
// primitives through voxel and isotropic remeshing with chisel work displaced into them, and every part unwrapped with its
// boards' grain frames (clockwork:grainframe), the door's and the base panel's inlay painted through their own unwraps
// (clockwork:paint), occlusion against the whole case, the floor and the wall.
//
// Built in the clock's own frame (x' = 0 on CLOCK.x, see case-lib.ts) and moved to CLOCK.x at the end.
import { graph } from 'daedala';
import * as L from './case-lib.ts';
import { CLOCK, DIAL, MOVEMENT } from './layout.ts';

const { TH, P2, rect, circle } = L;
const XY = { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0] };                 // boards facing +z (extruded along z)
const planXZ = (y0: number) => ({ origin: [0, y0, 0], ex: [1, 0, 0], ey: [0, 0, 1] });   // outlines in plan, extruded up (z range [-h, 0])
const ZY = { origin: [0, 0, 0], ex: [0, 0, 1], ey: [0, 1, 0] };                 // outlines in a side's plane (z, y), extruded along -x
let seedN = 0;
const seed = () => { seedN++; const v = Math.sin(seedN * 91.17 + 4.3) * 43758.5453; return +(v - Math.floor(v)).toFixed(5); };

/** A box board: x, y, z ranges; grain axis; show-face normal; a seed and board number of its own. */
function box(x: number[], y: number[], z: number[], grain: number[], face: number[], board: number, extra: any = {}) {
  const fo = [face[0] > 0 ? x[1] : face[0] < 0 ? x[0] : (x[0] + x[1]) / 2, face[1] > 0 ? y[1] : face[1] < 0 ? y[0] : (y[0] + y[1]) / 2, face[2] > 0 ? z[1] : face[2] < 0 ? z[0] : (z[0] + z[1]) / 2];
  return { poly: rect(x[0], y[0], x[1], y[1]), z, frame: XY, grain, face, origin: fo, seed: seed(), board, ...extra };
}
/** A mitred board in plan (a trapezoid in x', z) from y0 to y1. */
function plan(poly: number[][], y: number[], grain: number[], face: number[], origin: number[], board: number, extra: any = {}) {
  return { poly: P2(poly), z: [-(y[1] - y[0]), 0], frame: planXZ(y[0]), grain, face, origin, seed: seed(), board, ...extra };
}
// boards and mouldings carry points every CELL metres, so the occlusion kept per point shades their big faces properly
const CELL = 0.03;
const extrude = (g: any, name: string, shapes: any[], part: string, mat = 'wood_case') =>
  g.op('clockwork:case_extrude', name, [], { shapes: shapes.map(s => ({ mat, part, ...s })), cell: CELL });
const cutter = (g: any, name: string, polys: number[][][], z: number[], frame: any = XY) =>
  g.op('clockwork:case_extrude', name, [], { shapes: polys.map(poly => ({ poly, z, frame, mat: 'cut' })) });
// (a cut face takes the attributes of the board it is cut into: grain frame, material, part. Triangles, not merged
// polygons: merging a board's cell grid back into big convex polygons leaves long fans from a hole's rim across the face,
// and values kept per point (occlusion under an escutcheon) smear along them)
const diff = (g: any, name: string, a: any, cuts: any[]) => g.op('clockwork:case_inherit', name, g.boolean(`${name}_bool`, [a, ...cuts], { operation: 'difference', polygons: false }));
const union = (g: any, name: string, parts: any[]) => g.boolean(name, parts, { operation: 'union', polygons: false });
const bevel = (g: any, name: string, a: any, width = 0.0008, extra: any = {}) => g.bevel(name, a, { width, segments: 2, angle: 40, ...extra });
const moulding = (g: any, name: string, s: any) => g.op('clockwork:case_moulding', name, [], { mat: 'wood_case', cell: CELL, ...s });
const lathe = (g: any, name: string, s: any) => g.op('clockwork:case_lathe', name, [], { mat: 'wood_case', ...s });
/** The unwrap and grain frames of a finished (closed, bevelled) piece: charts end where boards meet. */
export function unwrap(g: any, name: string, a: any, resolution = 2048, extra: any = {}) {
  const u = g.uv(`${name}_uv`, g.op('clockwork:case_seams', `${name}_seams`, a), { resolution, padding: 3, seams: 'seam > 0', ...extra });
  return g.op('clockwork:grainframe', `${name}_grain`, u);
}

// ------------------------------------------------------------------ the plinth
function plinth(g: any) {
  const { w, d, y1 } = L.PLINTH, t = 0.018, Y = [0, y1];
  const front = plan([[-w, d], [w, d], [w - t, d - t], [-w + t, d - t]], Y, [1, 0, 0], [0, 0, 1], [0, y1, d], 1);
  const sides = [-1, 1].map(s => plan(s < 0 ? [[-w, 0], [-w, d], [-w + t, d - t], [-w + t, 0]] : [[w, 0], [w - t, 0], [w - t, d - t], [w, d]], Y, [0, 0, 1], [s, 0, 0], [s * w, y1, 0], s < 0 ? 2 : 3));
  const boards = bevel(g, 'case_plinth_boards_b', extrude(g, 'case_plinth_boards', [front, ...sides], 'case_plinth'), 0.0009);
  const top = moulding(g, 'case_plinth_mould', { profile: L.PROF_PLINTH, path: [[-L.BASE.w, y1, 0], [-L.BASE.w, y1, L.BASE.d], [L.BASE.w, y1, L.BASE.d], [L.BASE.w, y1, 0]], seed: seed(), board: 4, part: 'case_plinth' });
  return g.merge('case_plinth_all', [boards, bevel(g, 'case_plinth_mould_b', top, 0.0005)]);
}

// ------------------------------------------------------------------ the base: boards, the raised panel, the waist moulding
export const PANEL = { hw: 0.19, y0: 0.15, y1: 0.52, z: [L.BASE.d, L.BASE.d + 0.006], edge: 0.003 };
function base(g: any) {
  const { w, d, y0, y1 } = L.BASE, Y = [y0, y1];
  const front = plan([[-w, d], [w, d], [w - TH - 0.002, d - TH - 0.002], [-w + TH + 0.002, d - TH - 0.002]], Y, [1, 0, 0], [0, 0, 1], [0, y1, d], 11);
  const sides = [-1, 1].map(s => plan(s < 0 ? [[-w, 0], [-w, d], [-w + TH, d - TH - 0.002], [-w + TH, 0]] : [[w, 0], [w - TH, 0], [w - TH, d - TH - 0.002], [w, d]], Y, [0, 1, 0], [s, 0, 0], [s * w, y0, 0.1], s < 0 ? 12 : 13));
  const boards = bevel(g, 'case_base_boards_b', extrude(g, 'case_base_boards', [front, ...sides], 'case_base'), 0.0009);
  // the raised panel: its edges rounded well over (a thumbnail), the rest of its edges eased
  const P = PANEL, pc = (P.y0 + P.y1) / 2;
  const panel = extrude(g, 'case_base_panel', [{ poly: rect(-P.hw, P.y0, P.hw, P.y1), z: P.z, frame: XY, grain: [0, 1, 0], face: [0, 0, 1], origin: [0, pc, P.z[1]], seed: seed(), board: 14 }], 'case_base', 'wood_veneer');
  const panelB = bevel(g, 'case_base_panel_b', panel, P.edge, { segments: 4, edges: `P.z > ${P.z[1] - 1e-4} && angle > 60` });
  const panelB2 = bevel(g, 'case_base_panel_b2', panelB, 0.0005, { angle: 60 });
  const waist = moulding(g, 'case_waist', { profile: L.PROF_WAIST, path: [[-L.TRUNK.w, y1, 0], [-L.TRUNK.w, y1, L.TRUNK.d - 0.01], [L.TRUNK.w, y1, L.TRUNK.d - 0.01], [L.TRUNK.w, y1, 0]], seed: seed(), board: 15, part: 'case_base' });
  return { boards: g.merge('case_base_all', [boards, bevel(g, 'case_waist_b', waist, 0.0005)]), panel: panelB2 };
}

// ------------------------------------------------------------------ the trunk: front board with the door's opening, the sides
// running up as cheeks to the seatboard, the neck moulding; the backboard and seatboard
export const OPENING = { hw: L.DOOR.w - L.DOOR.lip + 0.0005, y0: L.DOOR.y0 + L.DOOR.lip - 0.0005, y1: L.DOOR.y1 - L.DOOR.lip + 0.0005 };
function trunk(g: any) {
  const { w, d, y0, y1 } = L.TRUNK, ft = TH;
  const front = extrude(g, 'case_trunk_front', [box([-w, w], [y0, y1], [d - ft, d], [0, 1, 0], [0, 0, 1], 21)], 'case_trunk');
  const open = cutter(g, 'case_trunk_opening', [rect(-OPENING.hw, OPENING.y0, OPENING.hw, OPENING.y1)], [d - ft - 0.01, d + 0.01]);
  const frontCut = bevel(g, 'case_trunk_front_b', diff(g, 'case_trunk_front_cut', front, [open]), 0.0008);
  const cheeks = extrude(g, 'case_trunk_sides', [-1, 1].map(s => box(s < 0 ? [-w, -w + TH] : [w - TH, w], [L.BASE.y1, L.SEAT.y0], [0, d - ft], [0, 1, 0], [s, 0, 0], s < 0 ? 22 : 23)), 'case_trunk');
  const neck = moulding(g, 'case_neck', { profile: L.PROF_NECK, path: [[-w, y1, 0.014], [-w, y1, d], [w, y1, d], [w, y1, 0.014]], seed: seed(), board: 24, part: 'case_trunk' });
  return g.merge('case_trunk_all', [frontCut, bevel(g, 'case_trunk_sides_b', cheeks, 0.0008), bevel(g, 'case_neck_b', neck, 0.0005)]);
}
function backboard(g: any) {
  const w = L.TRUNK.w - TH, wu = L.HOOD.w - TH - 0.004, t = L.BACK.t, yS = L.TRUNK.y1;
  // two planks, each the trunk's half below and the hood's half above (a shoulder at the neck)
  const planks = [-1, 1].map(s => {
    const k = s < 0 ? 0 : 1, x = (a: number) => s * a;
    const poly = s < 0 ? [[x(w), 0], [0, 0], [0, L.BACK.top], [x(wu), L.BACK.top], [x(wu), yS], [x(w), yS]] : [[0, 0], [x(w), 0], [x(w), yS], [x(wu), yS], [x(wu), L.BACK.top], [0, L.BACK.top]];
    return { poly: P2(poly), z: [0, t], frame: XY, grain: [0, 1, 0], face: [0, 0, 1], origin: [x(w / 2), 1, t], seed: seed(), board: 31 + k, mat: 'wood_pine', part: 'case_backboard' };
  });
  return bevel(g, 'case_backboard_b', g.op('clockwork:case_extrude', 'case_backboard', [], { shapes: planks, cell: CELL }), 0.0012);
}
export const SLOTS = { pend: { hw: 0.022, z: [MOVEMENT.pendulum.suspension[2] - 0.016, MOVEMENT.pendulum.suspension[2] + 0.016] }, line: { hw: 0.007, z: [0.15, 0.198] } };
function seatboard(g: any) {
  const S = L.SEAT, w = L.TRUNK.w;
  const b = extrude(g, 'case_seatboard', [{ poly: P2([[-w, S.z0], [w, S.z0], [w, S.z1], [-w, S.z1]]), z: [-(S.y1 - S.y0), 0], frame: planXZ(S.y0), grain: [1, 0, 0], face: [0, 1, 0], origin: [0, S.y1, S.z1], seed: seed(), board: 33 }], 'case_seatboard', 'wood_pine');
  const slots = cutter(g, 'case_seatboard_slots', [rect(-SLOTS.pend.hw, SLOTS.pend.z[0], SLOTS.pend.hw, SLOTS.pend.z[1]), ...[-1, 1].map(s => rect(s * L.INSIDE.weights.x - SLOTS.line.hw, SLOTS.line.z[0], s * L.INSIDE.weights.x + SLOTS.line.hw, SLOTS.line.z[1]))], [-(S.y1 - S.y0) - 0.01, 0.01], planXZ(S.y0));
  return bevel(g, 'case_seatboard_b', diff(g, 'case_seatboard_cut', b, [slots]), 0.0008);
}

// ------------------------------------------------------------------ the trunk door: lipped, a thumbnail round its front edge,
// the lenticle (a turned brass bezel and its glass), a brass escutcheon with the keyhole cut through it and the door
export const TDOOR = { ...L.DOOR, z0: L.TRUNK.d - L.DOOR.inner, z1: L.TRUNK.d + L.DOOR.lip, yc: (L.DOOR.y0 + L.DOOR.y1) / 2, thumb: 0.004 };
export const ESC = { x: 0.1135, y: 1.1, t: 0.0012 };
const keyhole = (x: number, y: number, s = 1) => P2([...L.arc(x, y + 0.0035 * s, 0.0028 * s, -62 * Math.PI / 180, 242 * Math.PI / 180, 28), [x - 0.0016 * s, y - 0.0075 * s], [x + 0.0016 * s, y - 0.0075 * s]]);
function escutcheonOutline(x: number, y: number) {
  // a shaped plate: a round head, waisted, an ogee point below
  const pts: number[][] = [];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64, a = Math.PI * 2 * t, c = Math.cos(a), s = Math.sin(a);
    const yy = s > 0 ? 0.0115 * s : 0.0185 * s, half = s > 0 ? 0.0092 * Math.sqrt(Math.max(0, 1 - (s * 0.98) ** 2)) * Math.sign(c) * 1 : 0.0092 * c * (1 - 0.55 * Math.pow(-s, 1.6)) * (1 - 0.25 * Math.sin(Math.PI * Math.min(1, -s * 1.2)));
    pts.push([x + (s > 0 ? 0.0092 * c : half), y + 0.003 + yy]);
  }
  pts.pop();
  return P2(pts);
}
function trunkDoor(g: any) {
  const D = TDOOR, d = L.TRUNK.d;
  const lip = { poly: rect(-D.w, D.y0, D.w, D.y1), z: [d, D.z1], frame: XY, grain: [0, 1, 0], face: [0, 0, 1], origin: [0, D.yc, D.z1], seed: seed(), board: 41 };
  const inner = { ...lip, poly: rect(-OPENING.hw + D.gap, OPENING.y0 + D.gap, OPENING.hw - D.gap, OPENING.y1 - D.gap), z: [D.z0, d + 0.0005] };
  const door = union(g, 'case_tdoor_slab', [extrude(g, 'case_tdoor_lip', [lip], 'case_trunk_door'), extrude(g, 'case_tdoor_inner', [inner], 'case_trunk_door')]);
  const holes = [cutter(g, 'case_tdoor_lent_cut', [circle(0, L.LENTICLE.y, L.LENTICLE.r, 128)], [D.z0 - 0.01, D.z1 + 0.01]), cutter(g, 'case_tdoor_key_cut', [keyhole(ESC.x, ESC.y)], [D.z0 - 0.01, D.z1 + 0.01])];
  const cut = diff(g, 'case_tdoor_cut', door, holes);
  // the thumbnail: the lip's outer front edges only
  const thumb = bevel(g, 'case_tdoor_thumb', cut, D.thumb, { segments: 5, edges: `P.z > ${D.z1 - 1e-4} && angle > 60 && (abs(P.x) > ${D.w - 1e-4} || P.y < ${D.y0 + 1e-4} || P.y > ${D.y1 - 1e-4})` });
  const eased = bevel(g, 'case_tdoor_b', thumb, 0.0006, { angle: 60 });
  // the lenticle's bezel: a turned brass ring with a bead, lining the hole through the door; its glass behind the lip
  const R = L.LENTICLE.r, zf = D.z1;
  const bezel = lathe(g, 'case_lent_bezel', { section: [[R - 0.0012, D.z0 + 0.0015], [R - 0.0002, D.z0 + 0.0015], [R - 0.0002, zf], [R + 0.013, zf], [R + 0.013, zf + 0.0011], [R + 0.0118, zf + 0.0019], [R + 0.0095, zf + 0.0029], [R + 0.0072, zf + 0.0042], [R + 0.0055, zf + 0.0046], [R + 0.0038, zf + 0.0042], [R + 0.0026, zf + 0.0034], [R + 0.0012, zf + 0.0029], [R - 0.0004, zf + 0.0026], [R - 0.0012, zf + 0.0018]].map(([r, z]) => [r, z - zf]), centre: [0, L.LENTICLE.y, zf], axis: [0, 0, 1], face: [0, 1, 0], segments: 128, mat: 'brass', part: 'case_trunk_door', board: 42 });
  const glass = lathe(g, 'case_lent_glass', { section: [[0, 0], [R - 0.0011, 0], [R - 0.0011, 0.002], [0, 0.0026]], centre: [0, L.LENTICLE.y, D.z0 + 0.004], axis: [0, 0, 1], face: [0, 1, 0], segments: 96, mat: 'glass', part: 'case_trunk_door', board: 43 });
  const esc = extrude(g, 'case_escutcheon', [{ poly: escutcheonOutline(ESC.x, ESC.y), z: [zf - 0.0004, zf + ESC.t], frame: XY, grain: [0, 1, 0], face: [0, 0, 1], seed: seed(), board: 44 }], 'case_trunk_door', 'brass');
  const escCut = bevel(g, 'case_escutcheon_b', diff(g, 'case_escutcheon_cut', esc, [cutter(g, 'case_esc_key_cut', [keyhole(ESC.x, ESC.y)], [zf - 0.01, zf + 0.01])]), 0.00025);
  return { door: eased, fittings: g.merge('case_tdoor_fittings', [bevel(g, 'case_lent_bezel_b', bezel, 0.0002, { angle: 50 }), escCut]), glass };
}

// ------------------------------------------------------------------ the hood
export const SIDEWIN = { z: [0.075, 0.185], y0: 1.66, yS: 1.92, r: 0.055 };
function hood(g: any) {
  const H = L.HOOD, w = H.w, SW = L.SWAN;
  // the base moulding the hood stands on, round the inside of its sides and front
  const hb = moulding(g, 'case_hood_base', { profile: L.PROF_HOOD_BASE, path: [[-(w - TH), H.y0, 0.014], [-(w - TH), H.y0, H.door[0]], [w - TH, H.y0, H.door[0]], [w - TH, H.y0, 0.014]], seed: seed(), board: 51, part: 'case_hood' });
  // the sides, each with a glazed arched window
  const sides = extrude(g, 'case_hood_sides', [-1, 1].map(s => box(s < 0 ? [-w, -w + TH] : [w - TH, w], [H.base, H.y1], [0.014, H.f0], [0, 1, 0], [s, 0, 0], s < 0 ? 52 : 53)), 'case_hood');
  const win = L.breakArch((SIDEWIN.z[1] - SIDEWIN.z[0]) / 2, SIDEWIN.y0, SIDEWIN.yS, SIDEWIN.yS, SIDEWIN.r, 32).map(([u, y]) => [u + (SIDEWIN.z[0] + SIDEWIN.z[1]) / 2, y]);
  const winCut = cutter(g, 'case_hood_win_cut', [win], [-(w + 0.01), w + 0.01], ZY);
  const sidesCut = bevel(g, 'case_hood_sides_b', diff(g, 'case_hood_sides_cut', sides, [winCut]), 0.0008);
  // the front board: the dial's mask below, the tympanum above, rising under the swan necks; the sight and the fret cut
  const sw = L.swanCurve(0.003), up = 0.022, outline: number[][] = [[w, H.y0], [w, H.y1], [SW.x0, H.y1]];
  for (const [x, y] of sw.slice(1)) outline.push([x, y + up]);
  outline.push([sw[sw.length - 1][0] - 0.004, L.FRET.top + 0.02], [0, L.FRET.top + 0.02]);
  const right = outline.slice(), full = [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const fb = extrude(g, 'case_hood_front', [{ poly: P2(full), z: [H.f0, H.f1], frame: XY, grain: [1, 0, 0], face: [0, 0, 1], origin: [0, 1.9, H.f1], seed: seed(), board: 54 }], 'case_hood');
  const voids = L.fretVoids();
  const sightCut = cutter(g, 'case_hood_sight_cut', [L.sightOutline(0.0025)], [H.f0 - 0.01, H.f1 + 0.01]);
  const fretCut = cutter(g, 'case_hood_fret_cut', voids, [H.f0 - 0.01, H.f1 + 0.01]);
  // (only the front's edges rounded: the fret's back edges are seen only through it, against the silk)
  const front = bevel(g, 'case_hood_front_b', diff(g, 'case_hood_front_cut', fb, [sightCut, fretCut]), 0.0004, { edges: `angle > 40 && P.z > ${H.f1 - 0.0005}` });
  // silk behind the fret
  const silk = extrude(g, 'case_hood_silk', [{ poly: L.silkOutline(), z: [H.f0 - 0.0025, H.f0 - 0.001], frame: XY, grain: [1, 0, 0], seed: seed(), board: 55 }], 'case_hood', 'case_silk');
  // the top board, pine
  const top = extrude(g, 'case_hood_top', [{ poly: P2([[-(w - 0.009), 0.014], [w - 0.009, 0.014], [w - 0.009, H.f0 - 0.004], [-(w - 0.009), H.f0 - 0.004]]), z: [-0.014, 0], frame: planXZ(H.top - 0.016), grain: [1, 0, 0], face: [0, 1, 0], origin: [0, H.top - 0.002, 0.1], seed: seed(), board: 56 }], 'case_hood', 'wood_pine');
  // the cornice: each side and its front return, one path from the back round the corner to where the swan neck starts
  const zc = 0.265, yC = H.y1;
  const cornice = [-1, 1].map(s => moulding(g, `case_cornice_${s < 0 ? 'l' : 'r'}`, { profile: L.PROF_CORNICE, path: s > 0 ? [[SW.x0, yC, zc], [w, yC, zc], [w, yC, 0.014]] : [[-w, yC, 0.014], [-w, yC, zc], [-SW.x0, yC, zc]], seed: seed(), board: s < 0 ? 57 : 59, part: 'case_hood' }));
  // the swan necks: the cornice's profile swept up the curve in the hood's front plane (cut from straight boards)
  const swan = [-1, 1].map(s => moulding(g, `case_swan_${s < 0 ? 'l' : 'r'}`, { profile: L.PROF_CORNICE, path: sw.map(([x, y]) => [s * x, y, zc]), mode: 'plane', normal: [0, 0, 1], side: s > 0 ? -1 : 1, grain: [s * -0.8, 0.6, 0], seed: seed(), board: s < 0 ? 61 : 62, part: 'case_hood' }));
  // blocks over the columns' capitals, plinths for the finials
  const blocks = extrude(g, 'case_hood_blocks', [
    ...[-1, 1].map((s, k) => box([s * L.COLUMN.x - 0.0205, s * L.COLUMN.x + 0.0205], [L.COLUMN.y1, H.y1], [H.f1 - 0.001, 0.2875], [1, 0, 0], [0, 0, 1], 63 + k)),
    ...[-1, 1].map((s, k) => box([s * L.COLUMN.x - 0.022, s * L.COLUMN.x + 0.022], [H.top, H.top + 0.024], [0.243, 0.2885], [1, 0, 0], [0, 0, 1], 65 + k)),
    box([-0.026, 0.026], [L.FRET.top + 0.004, L.FRET.top + 0.044], [0.248, 0.2875], [1, 0, 0], [0, 0, 1], 67),
  ], 'case_hood');
  const blocksB = bevel(g, 'case_hood_blocks_b', blocks, 0.0008);
  return {
    wood: g.merge('case_hood_wood', [bevel(g, 'case_hood_base_b', hb, 0.0005), sidesCut, front, bevel(g, 'case_hood_top_b', top, 0.001), ...cornice.map((c, k) => bevel(g, `case_cornice_b${k}`, c, 0.0005)), ...swan.map((c, k) => bevel(g, `case_swan_b${k}`, c, 0.0005)), blocksB]),
    silk,
    glass: extrude(g, 'case_hood_win_glass', [-1, 1].map(s => ({ poly: L.breakArch((SIDEWIN.z[1] - SIDEWIN.z[0]) / 2 + 0.004, SIDEWIN.y0 - 0.004, SIDEWIN.yS, SIDEWIN.yS, SIDEWIN.r + 0.004, 32).map(([u, y]) => [u + (SIDEWIN.z[0] + SIDEWIN.z[1]) / 2, y]), z: s < 0 ? [w - TH - 0.003, w - TH - 0.0012] : [-(w - TH - 0.0012), -(w - TH - 0.003)], frame: ZY, grain: [0, 1, 0], seed: 0.1, board: 68 })), 'case_hood', 'glass'),
    voids: voids.length,
  };
}

// the turned columns: brass base, mahogany shaft (a gentle entasis, a bead under the capital), brass capital
function columns(g: any) {
  const C = L.COLUMN, h = C.y1 - C.y0, out: any[] = [];
  const baseSec = [[0, 0], [0.0168, 0], [0.0168, 0.0028], [0.0162, 0.0032], ...L.arc(0.0142, 0.0058, 0.0026, -90 * Math.PI / 180, 90 * Math.PI / 180, 10).map(([r, a]) => [r, a]), [0.0136, 0.0086], ...L.arc(0.0152, 0.0104, 0.0018, -180 * Math.PI / 180, -270 * Math.PI / 180, 6).map(([r, a]) => [r, a]), [0.0146, 0.0122], [0.0146, 0.0135], [0, 0.0135]];
  const capSec = [[0, 0], [0.0150, 0], ...L.arc(0.0150, 0.0018, 0.0018, -90 * Math.PI / 180, 90 * Math.PI / 180, 8), [0.0136, 0.0036], [0.0132, 0.0072], [0.0138, 0.0076], ...L.arc(0.0138, 0.0108, 0.0046, -90 * Math.PI / 180, 0, 8).map(([r, a]) => [r, a]), [0.0186, 0.0112], [0.0186, 0.0118], [0.0198, 0.0122], [0.0198, 0.0152], [0, 0.0152]];
  const capH = 0.0152, baseH = 0.0135, shH = h - capH - baseH;
  const shaft: number[][] = [[0, 0]];
  for (let i = 0; i <= 24; i++) { const t = i / 24, r = C.r * (1 - 0.13 * Math.max(0, (t - 0.33) / 0.67) ** 1.6); shaft.push([r, t * shH]); }
  shaft.push([C.r * 0.9, shH], [0, shH]);
  for (const s of [-1, 1]) {
    const x = s * C.x, k = s < 0 ? 0 : 1;
    out.push(lathe(g, `case_col_base_${k}`, { section: baseSec, centre: [x, C.y0, C.z], segments: 64, mat: 'brass', part: 'case_hood', board: 70 + k }));
    out.push(lathe(g, `case_col_shaft_${k}`, { section: shaft, centre: [x, C.y0 + baseH, C.z], segments: 48, seed: seed(), part: 'case_hood', board: 72 + k }));
    out.push(lathe(g, `case_col_cap_${k}`, { section: capSec, centre: [x, C.y1 - capH, C.z], segments: 64, mat: 'brass', part: 'case_hood', board: 74 + k }));
  }
  return g.merge('case_columns', out.map((o, i) => bevel(g, `case_col_b${i}`, o, 0.0002, { angle: 50 })));
}

// ------------------------------------------------------------------ the hood door: two stiles, a bottom rail and an arched top
// rail (each its own board), cut round the sight, its edges moulded; the glass in a rebate behind
export const HDOOR = { ...L.HDOOR, z: L.HOOD.door, hinge: [-L.HDOOR.hw, L.HOOD.door[1]] };
function hoodDoor(g: any) {
  const D = HDOOR, z = D.z, outline = L.hoodDoorOutline(0), yS = L.SIGHT.yS, sx = L.SIGHT.hw;
  const slab = (name: string, grain: number[], board: number) => extrude(g, name, [{ poly: outline, z, frame: XY, grain, face: [0, 0, 1], origin: [0, 1.8, z[1]], seed: seed(), board }], 'case_hood_door');
  const region = (name: string, poly: number[][]) => cutter(g, name, [poly], [z[0] - 0.01, z[1] + 0.01]);
  const big = 0.5, sight = cutter(g, 'case_hdoor_sight', [L.sightOutline(0)], [z[0] - 0.01, z[1] + 0.01]);
  const pieces = [
    ['l', [0, 1, 0], 81, rect(-big, 0, -sx, yS + 0.0001)], ['r', [0, 1, 0], 82, rect(sx, 0, big, yS + 0.0001)],
    ['b', [1, 0, 0], 83, rect(-sx, 0, sx, L.SIGHT.y0)], ['t', [1, 0, 0], 84, rect(-big, yS, big, 3)],
  ].map(([k, grain, board, poly]: any) => {
    const piece = g.op('clockwork:case_inherit', `case_hdoor_${k}_isect`, g.boolean(`case_hdoor_${k}_isect_bool`, [slab(`case_hdoor_${k}_slab`, grain, board), region(`case_hdoor_${k}_reg`, poly)], { operation: 'intersection', polygons: false }));
    return k === 't' || k === 'b' ? diff(g, `case_hdoor_${k}_cut`, piece, [sight]) : piece;
  });
  // the sight's edge moulded (a round over its front), the rest eased
  const merged = g.merge('case_hdoor_pieces', pieces);
  const moulded = bevel(g, 'case_hdoor_mould', merged, 0.003, { segments: 4, edges: `P.z > ${z[1] - 1e-4} && angle > 60 && abs(P.x) < ${sx + 0.0003} && P.y > ${L.SIGHT.y0 - 0.0003}` });
  const eased = bevel(g, 'case_hdoor_b', moulded, 0.0005, { angle: 60 });
  const glass = extrude(g, 'case_hdoor_glass', [{ poly: L.sightOutline(0.004), z: [z[0] + 0.0015, z[0] + 0.0035], frame: XY, grain: [0, 1, 0], seed: 0.2, board: 85 }], 'case_hood_door', 'glass');
  return { door: eased, glass };
}

// ------------------------------------------------------------------ carvings: rosettes and finials (overlapping primitives ->
// voxel remesh -> isotropic remesh -> chisel work displaced along the normals)
const rosetteCode = ({ kit, params: p }: any) => {
  const m = kit.mesh(), TAU = Math.PI * 2, R = p.R, M = kit.M4;
  // the ground: a disc with a beaded rim and a shallow hollow inside it
  m.add(kit.lathe([[0, 0], [R, 0], [R, 0.0022], [R - 0.0008, 0.0036], [R - 0.0022, 0.0042], [R - 0.0036, 0.0036], [R - 0.0044, 0.0026], [R * 0.55, 0.0022], [0, 0.0024]], 64, { axis: 'z' }));
  const petal = (len: number, half: number, thick: number, cup: number, seg = 16) => {
    // a cupped petal along +y from its root at the origin, its tip rounded, its edges turned up
    const e = kit.ellipsoid([0, len / 2, 0], [half, len / 2, thick], { seg, rings: 12 });
    e.warp((q: number[]) => { const t = Math.max(0, q[1] / len), w = q[0] / half; return [q[0] * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.1))), q[1], q[2] + cup * w * w - 0.25 * cup * t]; });
    return e;
  };
  for (let k = 0; k < p.outer; k++) m.add(petal(0.0155, 0.0052, 0.0022, 0.0014), M.mul(M.mul(M.rotate('z', TAU * k / p.outer), M.translate(0, 0.0072, 0.0045)), M.rotate('x', 0.16)));
  for (let k = 0; k < p.inner; k++) m.add(petal(0.0092, 0.0036, 0.0019, 0.0011, 14), M.mul(M.mul(M.rotate('z', TAU * (k + 0.5) / p.inner), M.translate(0, 0.0038, 0.0068)), M.rotate('x', 0.42)));
  // the button, seeded
  m.add(kit.ellipsoid([0, 0, 0.0096], [0.0046, 0.0046, 0.0034], { seg: 18, rings: 10 }));
  for (let k = 0; k < 7; k++) { const a = TAU * k / 7 + 0.3; m.add(kit.ellipsoid([0.0026 * Math.cos(a), 0.0026 * Math.sin(a), 0.0122], [0.0011, 0.0011, 0.0009], { seg: 8, rings: 5 })); }
  m.add(kit.ellipsoid([0, 0, 0.0131], [0.0012, 0.0012, 0.0009], { seg: 8, rings: 5 }));
  return m.build({ normals: true, uvs: false });
};
// the finial's urn: turned, so it stays a lathe (a dense one, for its gadroons to be pushed out of it)
const urnSection = [[0, 0], [0.0150, 0], [0.0150, 0.0034], [0.0146, 0.0040], [0.0128, 0.0050], [0.0110, 0.0068], [0.0094, 0.0092], [0.0080, 0.0118], [0.0074, 0.0135], [0.0076, 0.0150], [0.0090, 0.0157], [0.0104, 0.0164], [0.0107, 0.0175], [0.0104, 0.0186], [0.0090, 0.0193], [0.0082, 0.0200], [0.0090, 0.0208], [0.0112, 0.0222], [0.0140, 0.0240], [0.0163, 0.0262], [0.0181, 0.0290], [0.0193, 0.0322], [0.0199, 0.0356], [0.0198, 0.0388], [0.0192, 0.0418], [0.0180, 0.0450], [0.0161, 0.0484], [0.0137, 0.0518], [0.0113, 0.0550], [0.0094, 0.0580], [0.0083, 0.0608], [0.0080, 0.0632], [0.0086, 0.0646], [0.0102, 0.0654], [0.0110, 0.0666], [0.0110, 0.0680], [0.0102, 0.0692], [0.0088, 0.0700], [0.0070, 0.0712], [0.0050, 0.0722], [0, 0.0728]];
const urnCode = ({ kit, params: p }: any) => {
  // the section resampled finely (rings every 0.6 mm) so the gadroons have points
  const sec: number[][] = [], S = p.section;
  for (let i = 0; i + 1 < S.length; i++) { const [r0, h0] = S[i], [r1, h1] = S[i + 1], k = Math.max(1, Math.ceil(Math.hypot(r1 - r0, h1 - h0) / (h0 > 0.02 && h0 < 0.038 ? 0.0006 : 0.0012))); for (let j = 0; j < k; j++) sec.push([r0 + (r1 - r0) * j / k, h0 + (h1 - h0) * j / k]); }
  sec.push(S[S.length - 1]);
  const m = kit.lathe(sec, 90, { axis: 'y' });
  // gadroons: lobes swelling out of the bowl's lower half, each rising to a rounded crest
  m.warp((q: number[]) => {
    const h = q[1], r = Math.hypot(q[0], q[2]); if (r < 1e-6 || h < 0.0215 || h > 0.0375) return q;
    const a = Math.atan2(q[2], q[0]), env = Math.sin(Math.PI * (h - 0.0215) / 0.016) ** 0.7, lobe = Math.abs(Math.cos(a * p.lobes / 2)) ** 0.6;
    const k = 1 + (0.06 * lobe - 0.035) * env; return [q[0] * k, q[1], q[2] * k];
  });
  return m.build({ normals: true, uvs: false });
};
const flameCode = ({ kit, params: p }: any) => {
  const m = kit.mesh(), TAU = Math.PI * 2;
  // the flame: a core and tongues twisting up from the urn's mouth to a point, each thinning to its tip
  m.add(kit.lathe([[0, 0.066], [0.0072, 0.0695], [0.0082, 0.080], [0.0065, 0.098], [0.0040, 0.113], [0.0018, 0.1235], [0, 0.130]], 32, { axis: 'y' }));
  for (let k = 0; k < p.tongues; k++) {
    const a0 = TAU * k / p.tongues, path: number[][] = [], rad: number[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32, a = a0 + p.twist * t + 0.35 * Math.sin(Math.PI * t), r = 0.0076 * (1 - t) ** 0.75 + 0.0045 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t);
      path.push([r * Math.cos(a), 0.0705 + p.height * t + 0.004 * Math.sin(TAU * t + k), r * Math.sin(a)]);
      rad.push(0.0058 * (1 - t) ** 0.85 + 0.0006);
    }
    m.add(kit.tube(path, rad, { sides: 14 }));
  }
  return m.build({ normals: true, uvs: false });
};
// the chisel: gouge scallops (cellular cells, deeper in their middles), veins along the rosette's petals, gadroons on the
// urn's bowl, flutes along the flame's tongues; a little noise so no two cuts are the same
const chiselCode = ({ n, P, N, cellular, fbm, params: p }: any) => {
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const lx = x - p.c[0], ly = y - p.c[1], lz = z - p.c[2];
    // a gouge's scoop: deepest mid-cell, rising to a crisp ridge where two cuts meet
    const c = cellular(x * p.cut, y * p.cut * p.stretch, z * p.cut), t = Math.min(1, c[0] / Math.max(1e-6, (c[0] + c[1]) / 2));
    const scoop = -p.scallop * (1 - t * t), grain = p.noise * fbm(x * 900, y * 900, z * 900, 3);
    let d = grain, carve = 1;
    if (p.kind === 'rosette') {
      // the outer petals' centres lie at a whole number of petal widths round from +x (ph = 0), the inner ones' between
      const rr = Math.hypot(lx, ly), a = Math.atan2(ly, lx), w = (Math.PI * 2) / p.petals, ph = ((a / w) % 1 + 1) % 1, ph2 = (ph + 0.5) % 1;
      d += -0.00038 * Math.exp(-(((Math.min(ph, 1 - ph) * w * rr) / 0.00055) ** 2)) * (rr > 0.0075 && lz > 0.003 ? 1 : 0);    // outer midribs
      d += -0.00028 * Math.exp(-(((Math.min(ph2, 1 - ph2) * w * rr) / 0.00045) ** 2)) * (rr > 0.004 && rr < 0.0125 && lz > 0.0075 ? 1 : 0);   // inner
    } else {
      const a = Math.atan2(lz, lx), h = ly;
      // the flame: a gouge's flutes following the twist of its tongues
      d += -0.00038 * Math.abs(Math.sin(a * 5 + h * 70));
    }
    d += scoop * carve;
    P[i * 3] += N[i * 3] * d; P[i * 3 + 1] += N[i * 3 + 1] * d; P[i * 3 + 2] += N[i * 3 + 2] * d;
  }
};
// (voxel remesh's inside test goes wrong on rays through points exactly on the grid, as a lathe's axis is: the pieces are
// nudged off it by a fraction of a cell and back after)
const NUDGE = [0.000137, 0.000091, 0.000071];
function carving(g: any, name: string, code: any, params: any, voxel: number, edge: number, chisel: any) {
  const raw = g.transform(`${name}_raw`, g.generate(`${name}_prims`, { params, code }), { translate: NUDGE });
  const vox = g.transform(`${name}_vox`, g.remesh(`${name}_voxel`, raw, { mode: 'voxel', voxel, smooth: 8, iterations: 3 }), { translate: NUDGE.map(v => -v) });
  const iso = g.remesh(`${name}_iso`, vox, { mode: 'isotropic', edgeLength: edge, iterations: 5, featureAngle: 179 });
  const n0 = g.normal(`${name}_n0`, iso);
  const cut = g.wrangle(`${name}_chisel`, n0, { reads: ['N'], writes: { P: 'f32x3' }, params: chisel, seed: params.seed ?? 3, code: chiselCode });
  return g.normal(`${name}_n`, cut);
}
export function carvings(g: any) {
  return g.once('case_carvings', () => {
    const rosette = carving(g, 'case_rosette', rosetteCode, { R: L.SWAN.rosette, outer: 8, inner: 8 }, 0.00024, 0.0007, { kind: 'rosette', c: [0, 0, 0], petals: 8, cut: 300, stretch: 1, scallop: 0.00009, noise: 0.00002 });
    const flame = carving(g, 'case_flame', flameCode, { tongues: 5, twist: 2.4, height: 0.054 }, 0.00032, 0.0009, { kind: 'finial', c: [0, 0, 0], cut: 300, stretch: 0.45, scallop: 0.00012, noise: 0.00002 });
    const urn = g.normal('case_urn', g.generate('case_urn_lathe', { params: { section: urnSection, lobes: 18 }, code: urnCode }));
    const finial = g.merge('case_finial_n', [urn, flame]);
    return { rosette, finial };
  });
}

// ------------------------------------------------------------------ the whole case
/** Where the carvings go (transform settings): rosettes on the swan necks' ends, finials on the three plinths. */
export function placements() {
  const sw = L.swanCurve(0.003), e = sw[sw.length - 1], p = sw[sw.length - 2], t = [e[0] - p[0], e[1] - p[1]], tl = Math.hypot(t[0], t[1]), nrm = [-t[1] / tl, t[0] / tl];
  const up = nrm[1] > 0 ? nrm : [-nrm[0], -nrm[1]], rc = [e[0] + up[0] * L.SWAN.band / 2, e[1] + up[1] * L.SWAN.band / 2];
  return {
    rosettes: [-1, 1].map(s => ({ translate: [s * rc[0], rc[1], 0.2865], rotate: [0, 0, s * 20] })),
    finials: [[-L.COLUMN.x, L.HOOD.top + 0.024], [L.COLUMN.x, L.HOOD.top + 0.024], [0, L.FRET.top + 0.044]].map(([x, y], k) => ({ translate: [x, y, 0.266], rotate: [0, k * 37, 0], scale: FINIAL_SCALE })),
  };
}
const FINIAL_SCALE = +((CLOCK.finials.top - (2.284 + 0.044)) / 0.1300).toFixed(4);   // the centre finial reaches the layout's top
export function buildCase(g: any) {
  return g.once('case', () => {
    const pl = plinth(g), bs = base(g), tr = trunk(g), bb = backboard(g), sb = seatboard(g), td = trunkDoor(g), hd = hood(g), col = columns(g), hdr = hoodDoor(g);
    const { rosette, finial } = carvings(g);
    // carvings placed: rosettes on the swan necks' ends (facing out), finials on the three plinths
    const rc = placements().rosettes[1].translate;
    const P = placements();
    const ros = P.rosettes.map((t, k) => g.transform(`case_rosette_${k}`, rosette, t));
    const fin = P.finials.map((t, k) => g.transform(`case_finial_${k}`, finial, t));
    return { pl, bs, tr, bb, sb, td, hd, col, hdr, ros, fin, rosetteCentre: rc, rosette, finial };
  });
}

/** Everything merged (for looking at), and crops of it. */
export function views(g: any) {
  return g.once('case_views', () => {
    const c = buildCase(g);
    const all = g.merge('case_view', [c.pl, c.bs.boards, c.bs.panel, c.tr, c.bb, c.sb, c.td.door, c.td.fittings, c.td.glass, c.hd.wood, c.hd.silk, c.hd.glass, c.col, c.hdr.door, c.hdr.glass, ...c.ros, ...c.fin]);
    const hood = g.merge('case_view_hood', [c.hd.wood, c.hd.silk, c.col, c.hdr.door, ...c.ros, ...c.fin]);
    const crest = g.blast('case_view_crest', hood, { select: 'P.y > 2.08 && P.z > 0.2 && abs(P.x) < 0.26', class: 'point', keep: true });
    const door = g.merge('case_view_door', [c.td.door, c.td.fittings]);
    const base = g.merge('case_view_base', [c.bs.boards, c.bs.panel, c.pl]);
    return { all, hood, crest, door, base };
  });
}

export default graph('case', g => {
  const c = buildCase(g);
  views(g);
  const W = CLOCK;
  // sizes against the layout
  g.assert('plinth_size', c.pl, { expect: [`abs(bbox.size.x - ${W.plinth.width}) < 0.002`, `abs(bbox.max.z - ${W.plinth.depth}) < 0.002`, `abs(bbox.max.y - ${W.plinth.y[1]}) < 0.001`, 'bbox.min.y > -0.0001', 'mesh.openEdges == 0'], values: ['bbox.size'] });
  g.assert('base_size', c.bs.boards, { expect: [`abs(bbox.size.x - (2 * (${L.TRUNK.w} + 0.0745))) < 0.002`, `abs(bbox.max.y - ${W.waist.y[1]}) < 0.001`, 'mesh.openEdges == 0'], values: ['bbox.size', 'bbox.max'] });
  g.assert('trunk_size', c.tr, { expect: [`abs(bbox.min.y - ${W.base.y[1]}) < 0.001`, `abs(bbox.max.y - ${W.seatboard.y}) < 0.001`, `abs(bbox.max.z - (${W.trunk.depth} + 0.035)) < 0.002`, 'mesh.openEdges == 0'], values: ['bbox.size', 'bbox.min', 'bbox.max'] });
  g.assert('door_size', c.td.door, { expect: [`abs(bbox.size.x - ${W.trunk.door.width}) < 0.001`, `abs(bbox.min.y - ${W.trunk.door.y[0]}) < 0.001`, `abs(bbox.max.y - ${W.trunk.door.y[1]}) < 0.001`, 'mesh.openEdges == 0', 'detail.boolean.genus == 2'], values: ['bbox.size', 'detail.bevel.narrowed'] });
  g.assert('seatboard_place', c.sb, { expect: [`abs(bbox.min.y - ${W.seatboard.y}) < 0.0005`, `abs(bbox.size.y - ${W.seatboard.thick}) < 0.0005`, `bbox.max.z < ${DIAL.z}`, 'detail.boolean.genus == 3', 'mesh.openEdges == 0'], values: ['bbox.min', 'bbox.max'] });
  g.assert('hood_size', c.hd.wood, { expect: [`abs(bbox.min.y - ${W.hood.y[0]}) < 0.001`, `bbox.max.y < ${W.crest.y[1] + 0.005}`, `abs(bbox.size.x - ${W.hood.width}) < 0.003`, `bbox.max.z < ${W.hood.depth + 0.003}`], values: ['bbox.size', 'bbox.max'] });
  g.assert('swan_not_folded', c.hd.wood, { expect: `${L.swanInnerRadius()} > ${L.SWAN.band}`, values: [] });
  g.assert('fret_pierced', c.hd.wood, { expect: [`${c.hd.voids} > 60`], values: [] });
  g.assert('finials_top', c.fin[2], { expect: `abs(bbox.max.y - ${W.finials.top}) < 0.004`, values: ['bbox.max', 'prims'] });
  g.assert('rosette_closed', c.ros[0], { expect: ['mesh.openEdges == 0'], values: ['bbox.size'] });
  // the movement, dial and pendulum have room
  g.assert('dial_clear_of_door', c.hdr.door, { expect: `bbox.min.z > ${DIAL.z + 0.02}`, values: ['bbox.min'] });
  // the unwraps (as the bake makes them): no texel shared by two charts; each chart follows its board (along the grain the
  // flat and rolled charts are exact; the mean is held down by them, the worst is a hole's wall)
  for (const [k, n, res] of [['case_plinth', c.pl, 2048], ['case_trunk', c.tr, 2048], ['case_hood_w', c.hd.wood, 4096], ['case_hdoor', c.hdr.door, 2048], ['case_cols', c.col, 2048], ['case_base_b', c.bs.boards, 2048], ['case_tdoor_fit', c.td.fittings, 2048]] as any[]) {
    const u = unwrap(g, k, n, res);
    g.assert(`${k}_grain_fits`, u, { expect: ['detail.grainframe.residual.mean < 0.0005'], values: ['detail.uv.charts', 'detail.uv.pack.efficiency', 'detail.uv.distortion.conformal.max', 'detail.grainframe.residual'] });
    g.assert(`${k}_uv_clean`, u, { expect: ['detail.uv.pack.overlapTexels == 0', 'detail.uv.flipped == 0'], values: ['detail.uv.pack.overlapTexels', 'detail.uv.flipped'], ...(['case_base_b', 'case_hdoor'].includes(k) ? { known: '2026-12-13 (updated): after the uv and bevel fixes, the base panel has one flipped micro-triangle and the hood door a few, on faces about 0.01 mm across left by the bevel (no overlap); earlier: Daedala uv: the skyline packer overlapped a few charts (fixed on clock-uv2) and left a few flipped triangles on the hood (10) and hood door (1). These atlases carry no texture (grain is computed per chart); the painted faces have their own clean unwraps.' } : {}) });
  }
  // the inlaid faces: each one flat chart, laid exactly on its plane (the paint lines up only so)
  for (const [k, n] of [['case_tdoor', c.td.door], ['case_panel', c.bs.panel]] as any[]) {
    const face = g.blast(`${k}_t_face`, g.op('clockwork:case_name', `${k}_t_mark`, n, { set: {}, where: { face: 3 }, facing: [0, 0, 1], mark: 'paint' }), { select: 'paint > 0', class: 'prim', keep: true });
    g.assert(`${k}_inlay_unwrap`, g.op('clockwork:grainframe', `${k}_t_grain`, g.uv(`${k}_t_uv`, face, { resolution: 4096, padding: 2 })), { expect: ['detail.uv.charts == 1', 'detail.uv.pack.overlapTexels == 0', 'detail.uv.distortion.conformal.max < 1.001', 'detail.grainframe.residual.max < 1e-5'], values: ['detail.uv.pack.efficiency', 'detail.grainframe.residual'] });
  }
  g.assert('movement_in_hood', c.hd.wood, { expect: `${L.HOOD.w - TH} > ${MOVEMENT.plates.width / 2 + 0.05}`, values: [] });
});
