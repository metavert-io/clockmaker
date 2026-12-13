// The clockmaker's tools on the bench: files and screwdrivers (laid on the bench and standing in the rack), the eyeglass and
// tweezers on the mat, loose blued screws by the vice, the bow, and (tools_vice.ts) the vice holding the turns. Every piece
// is modelled in its own frame, placed by a pose resting on the bench (tools_lib.ts: rest), and goes through the
// hard-surface pipeline: boolean (slots, ground flats), bevel (steel and brass 0.1-0.3 mm, wood 0.5-0.8 mm), uv, then a
// frame through the uv for the materials (file teeth and grind marks along the blade; grain round a turned handle).
//
// Each tool is one part (a glTF node, its pivot at its middle) so the page can lift it and drop it; `TOOLS` lists them with
// their info for the page. Asserts: sizes against the layout, everything on the bench top inside its footprint, closed
// solids before the unwrap, uv without overlaps, teeth frames that follow the faces.
import { graph } from 'daedala';
import { piece as pieceAny, rest, L, TOP, MAT_TOP, STEEL_FRAME, WOOD_TURNED, LIB_HAND, LIB_VICE } from './tools_lib.ts';
import * as H from './tools_hand.ts';
import * as W from './tools_vice.ts';

const B = L.BENCH, OB = L.ON_BENCH;
export const LOUPE = [OB.loupe.c[0], OB.mat.c[1] + OB.mat.size[1] / 2 - 0.024];   // on the mat, not on its edge (see handTools)
export const STEEL = { width: 0.00015, segments: 2, edges: 'angle > 30 && convex > 0' };
export const BRASS = { width: 0.00015, segments: 2, edges: 'angle > 30 && convex > 0' };
export const WOOD_SMALL = { width: 0.0006, segments: 2, edges: 'angle > 30 && convex > 0' };
const UV_STEEL = { angle: 40 };
// hand tools' model code is in tools_hand.ts, the vice's and the turns' in tools_vice.ts: each hashed on its own
const piece = (g: any, name: string, p: any) => pieceAny(g, name, { lib: name.startsWith('vice') || name.startsWith('turns') ? LIB_VICE : LIB_HAND, ...p });

// ------------------------------------------------------------------ specs
export const FILES = {
  hand: { kind: 'hand', L: 0.1, hw: 0.00625, ht: 0.0016, tipW: 1, tipT: 0.7, taperFrom: 0.55, tangL: 0.03, tangW: 0.0046, cutD: 0.00055, cutS: 0.0005, teeth0: 0.006 },
  half: { kind: 'half', L: 0.1, hw: 0.0062, ht: 0.0034, tipW: 0.42, tipT: 0.45, taperFrom: 0.35, tangL: 0.03, tangW: 0.0044, cutD: 0.0005, cutS: 0.0005, teeth0: 0.006 },
  needle3: { kind: 'three', L: 0.07, hw: 0.0019, ht: 0.0019, tipW: 0.3, tipT: 0.3, taperFrom: 0.3, tangL: 0.022, tangW: 0.0026, cutD: 0.0003, cutS: 0.0003, teeth0: 0.004 },
  needleR: { kind: 'round', L: 0.07, hw: 0.0015, ht: 0.0015, tipW: 0.35, tipT: 0.35, taperFrom: 0.25, tangL: 0.022, tangW: 0.0026, cutD: 0.0003, cutS: 0.00032, teeth0: 0.004 },
  needleF: { kind: 'flat', L: 0.07, hw: 0.0026, ht: 0.0009, tipW: 0.6, tipT: 0.7, taperFrom: 0.4, tangL: 0.022, tangW: 0.0026, cutD: 0.0003, cutS: 0.0003, teeth0: 0.004 },
};
export const HANDLES = {
  file: { L: 0.078, rMax: 0.0092, rSeat: 0.0061, rFerrule: 0.0068, rCollar: 0.0071, rEnd: 0.0062, fL: 0.008, at: 0.55, gap: 0.0008 },
  needle: { L: 0.062, rMax: 0.0062, rSeat: 0.0039, rFerrule: 0.0045, rCollar: 0.0047, rEnd: 0.0042, fL: 0.006, at: 0.6, gap: 0.0006 },
  sdBig: { L: 0.085, rMax: 0.0098, rSeat: 0.0052, rFerrule: 0.0059, rCollar: 0.0063, rEnd: 0.0071, fL: 0.0095, at: 0.62, gap: 0.0008, flutes: [8, 0.07] },
  sdMid: { L: 0.072, rMax: 0.0081, rSeat: 0.0042, rFerrule: 0.0049, rCollar: 0.0053, rEnd: 0.0068, fL: 0.008, at: 0.66, gap: 0.0007, swivel: { r: 0.0058, t: 0.0058, mat: 'brass_worn' }, flat: true },
  sdSmall: { L: 0.064, rMax: 0.0068, rSeat: 0.0035, rFerrule: 0.0041, rCollar: 0.0044, rEnd: 0.005, fL: 0.007, at: 0.6, gap: 0.0006, flutes: [6, 0.06] },
};
export const BLADES = {
  big: { r: 0.0021, L: 0.062, tang: 0.035, grindL: 0.008, tipT: 0.0003, mat: 'steel_tool' },
  mid: { r: 0.0016, L: 0.055, tang: 0.03, grindL: 0.0065, tipT: 0.00022, mat: 'steel_blued' },
  small: { r: 0.0011, L: 0.048, tang: 0.025, grindL: 0.005, tipT: 0.00016, mat: 'steel_blued' },
  tiny: { r: 0.0008, L: 0.042, tang: 0.022, grindL: 0.004, tipT: 0.00012, mat: 'steel_tool' },
};

// ------------------------------------------------------------------ the rack (bench.ts builds it; tools stand in it)
// A shelf with holes for screwdrivers (their ferrules rest on it, blades hanging below) and a low block with slots for files.
export const RACK = {
  x0: OB.rack.c[0] - OB.rack.size[0] / 2 + 0.005, x1: OB.rack.c[0] + OB.rack.size[0] / 2 - 0.005,
  shelf: { z0: 0.064, z1: 0.104, y: TOP + 0.064, thick: 0.012, holes: [0.215, 0.275, 0.335, 0.395, 0.455, 0.515, 0.575, 0.635], r: 0.0028 },
  block: { z0: 0.108, z1: 0.152, h: 0.03, slots: [0.225, 0.29, 0.355, 0.42, 0.485, 0.55, 0.615], sx: 0.0125, sz: 0.0042, depth: 0.022 },
  slotZ: 0.13, holeZ: 0.084,
};

// ------------------------------------------------------------------ poses
// Side silhouettes (lowest points along the tool's x) and centres of mass, for rest(): steel 7.8, wood 0.7, brass 8.5 g/cm3.
const handleSil = (h, n = 12) => { const prof = H.handleProfile(h); return prof.map(([r, x]) => [x, -Math.max(r, x > -h.gap - h.fL - 0.0005 ? h.rFerrule : 0)]); };
const fileSil = f => { const out = []; for (let k = 0; k <= 10; k++) { const x = f.L * (0.05 + 0.95 * k / 10), u = x / f.L, t = u < f.taperFrom ? 1 : 1 - (1 - f.tipT) * ((u - f.taperFrom) / (1 - f.taperFrom)); out.push([x, -(f.kind === 'half' ? f.ht / 2 : f.ht) * t]); } return out; };
/** A pose for a tool along +x lying at a world centre [x, z] (of its length), turned by yaw, resting on the surface y. */
function lying(sil: number[][], cx: number, c: number[], yaw: number, y = TOP) {
  const { tilt, lift } = rest(sil, cx), xs = sil.map(s => s[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const k = Math.cos(tilt), d = [Math.cos(yaw) * mid * k, 0, -Math.sin(yaw) * mid * k];
  return { p: [c[0] - d[0], y + lift, c[1] - d[2]], yaw, tilt };
}
/** A pose for a tool standing blade down (its +x pointing down), its origin at [x, y, z]; lean (radians) toward -z. */
const standing = (x: number, y: number, z: number, lean = 0, spin = 0) => ({ p: [x, y, z], yaw: Math.PI / 2 + spin, tilt: -Math.PI / 2 + lean });

const fileMass = (f, h) => { const steel = f.kind === 'round' ? Math.PI * f.ht ** 2 * f.L * 0.7 : f.kind === 'three' ? 1.3 * f.hw * f.hw * f.L * 0.6 : 4 * f.hw * f.ht * f.L * (f.kind === 'half' ? 0.45 : 0.85); const wood = Math.PI * (h.rMax * 0.85) ** 2 * h.L; return { kg: steel * 7800 + wood * 700 + 0.012 * h.rFerrule * 0.0008 * 8500, cx: (steel * 7800 * f.L * 0.45 - wood * 700 * h.L * 0.5) / (steel * 7800 + wood * 700) }; };
const sdMass = (b, h) => { const steel = Math.PI * b.r ** 2 * (b.L + b.tang), wood = Math.PI * (h.rMax * 0.85) ** 2 * h.L; return { kg: steel * 7800 + wood * 700 + (h.swivel ? 0.0005 * 0.0004 * 8500 : 0), cx: (steel * 7800 * b.L * 0.4 - wood * 700 * h.L * 0.55) / (steel * 7800 + wood * 700) }; };

// Every hand tool: { part, kind: 'file' | 'sd' | ..., spec, handle, pose, label, text, mass }
export function handTools() {
  const T: any[] = [];
  const file = (part, f, h, at, label, text, seed) => { const m = fileMass(f, h); T.push({ part, kind: 'file', f, h, pose: at.p ? at : lying([...fileSil(f), ...handleSil(h)], m.cx, at.c, at.yaw), label, text, mass: m.kg, seed }); };
  const sd = (part, b, h, at, label, text, seed) => { const m = sdMass(b, h); const sil = [[b.L, -b.r * 0.4], [b.L - b.grindL, -b.r], [0, -b.r * 1.5], ...handleSil(h)]; if (h.swivel) sil.push([-h.gap - h.L - h.swivel.t * 0.6, -h.swivel.r]); T.push({ part, kind: 'sd', b, h, pose: at.p ? at : lying(sil, m.cx, at.c, at.yaw), label, text, mass: m.kg, seed }); };
  // on the bench, in the files' place: the hand file and the half-round, handles toward the clockmaker's right hand
  file('tool_file_hand', FILES.hand, HANDLES.file, { c: [0.615, 0.405], yaw: 2.36 }, 'Hand file', "A four-inch hand file: parallel in width, thinner toward the point, double cut on its faces, single cut on one edge and a safe edge (no teeth) on the other, for filing into a corner without cutting the side.", 11);
  file('tool_file_half', FILES.half, HANDLES.file, { c: [0.635, 0.335], yaw: 2.6 }, 'Half-round file', 'A four-inch half-round file, double cut on its flat and round faces, tapering to a point: for the curves inside crossings and the roots of wheel teeth.', 12);
  // on the bench, in the screwdrivers' place
  sd('tool_sd_big', BLADES.big, HANDLES.sdBig, { c: [0.555, 0.6], yaw: 0.12 }, 'Screwdriver', 'A clockmaker\'s screwdriver with a fluted boxwood handle and a brass ferrule; its tip ground flat to fit the slot of a plate screw.', 21);
  sd('tool_sd_mid', BLADES.mid, HANDLES.sdMid, { c: [0.565, 0.652], yaw: Math.PI - 0.06 }, 'Screwdriver with a swivel top', 'A finer screwdriver with a blued blade and a swivel top: one finger rests on the top while the others turn the handle. The ground tip is bright where the blue was ground away.', 22);
  // standing in the rack: three screwdrivers in the shelf's holes (ferrules on the shelf), needle files in the block's slots
  const R = RACK, shelfTop = R.shelf.y + R.shelf.thick / 2;
  sd('tool_sd_rack_1', BLADES.small, HANDLES.sdSmall, standing(R.shelf.holes[1], shelfTop - HANDLES.sdSmall.gap, R.holeZ, 0.02, 0.4), 'Small screwdriver', 'A small screwdriver for pivot and dial-foot screws, its blade blued.', 23);
  sd('tool_sd_rack_2', BLADES.tiny, HANDLES.sdSmall, standing(R.shelf.holes[2], shelfTop - HANDLES.sdSmall.gap, R.holeZ, -0.015, 1.3), 'Fine screwdriver', 'The finest screwdriver, for the screws of the motion work and the hands.', 24);
  sd('tool_sd_rack_3', BLADES.mid, HANDLES.sdBig, standing(R.shelf.holes[4], shelfTop - HANDLES.sdBig.gap, R.holeZ, 0.01, 2.2), 'Screwdriver', 'A screwdriver for the case and seatboard screws.', 25);
  const blockTop = TOP + R.block.h, slotBottom = blockTop - R.block.depth;
  file('tool_file_needle_3', FILES.needle3, HANDLES.needle, standing(R.block.slots[1], slotBottom + FILES.needle3.L, R.slotZ, 0, 0), 'Three-square needle file', 'A needle file of triangular section, double cut on its three faces: for cleaning out the corners of crossings and squares.', 31);
  file('tool_file_needle_r', FILES.needleR, HANDLES.needle, standing(R.block.slots[2], slotBottom + FILES.needleR.L, R.slotZ, 0, 0.3), 'Round needle file', 'A round (rat-tail) needle file, cut in a spiral round its length: for opening holes and filing the inside of curves.', 32);
  file('tool_file_needle_f', FILES.needleF, HANDLES.needle, standing(R.block.slots[4], slotBottom + FILES.needleF.L, R.slotZ, 0, 0), 'Flat needle file', 'A flat needle file, double cut on both faces and single cut on its edges.', 33);
  // on the mat: the eyeglass standing on its eye end, the tweezers lying on one blade
  // (the layout's loupe centre is on the mat's front edge, z = 0.70: half of it would hang off; moved 24 mm back, still in its
  // circle, and seated on the mat as the room bakes it: its leather's grain stands 0.6 mm proud there)
  T.push({ part: 'tool_loupe', kind: 'loupe', pose: { p: [LOUPE[0], MAT_TOP + 0.0006, LOUPE[1]], tilt: Math.PI / 2 }, label: 'Eyeglass', text: "The clockmaker's eyeglass: a single lens of about three times in a turned horn barrel, held in the eye socket by the brow and cheek while both hands work.", mass: 0.012, seed: 41 });
  const tw = H.tweezerSpec, ty = MAT_TOP + tw.t + tw.gap / 2 + 0.00002, tyaw = OB.tweezers.yaw, tc = OB.tweezers.c;
  T.push({ part: 'tool_tweezers', kind: 'tweezers', T: tw, pose: { p: [tc[0] - Math.cos(tyaw) * tw.L / 2, ty, tc[1] + Math.sin(tyaw) * tw.L / 2], yaw: tyaw }, label: 'Tweezers', text: 'Steel tweezers: two sprung blades joined at the end, their tips ground fine enough to pick up a pivot or a hairspring stud.', mass: 0.009, seed: 42 });
  // loose blued screws by the vice: cheese heads with their slots, lying on their sides (head and thread tip on the bench)
  const S = H.screwSpec, sv = (S.R ** 2 * S.h * 3.14 * -0.0009 + S.r ** 2 * S.L * 3.14 * S.L / 2) / (S.R ** 2 * S.h * 3.14 + S.r ** 2 * S.L * 3.14);
  const screwSil = [[-S.h - S.dome * 0.4, -S.R * 0.92], [-S.h * 0.6, -S.R], [0, -S.R], [S.L * 0.3, -S.r], [S.L * 0.93, -S.r], [S.L, -S.r * 0.62]];
  [[0.693, 0.705, 0.9, 0.0], [0.709, 0.688, 2.6, 1.1], [0.684, 0.728, -0.5, 2.3], [0.716, 0.722, 1.9, 0.6]].forEach(([x, z, yaw, roll], k) => {
    const pz = lying(screwSil, sv, [x, z], yaw);
    T.push({ part: `tool_screw_${k + 1}`, kind: 'screw', S, pose: { ...pz, roll }, label: 'Blued screw', text: 'A plate screw with a cheese head, its slot cut across the head and its thread rolled; blued by heating it in brass filings until it turned the colour of a cornflower.', mass: 0.0004, seed: 50 + k });
  });
  // the bow, beside the vice: a cane stick bent by its gut string, the handle toward the front
  const BW = H.bowSpec, bowSil = [[-0.008, -0.0042], [0, -0.0062], [BW.handle * 0.4, -0.0066], [BW.handle, -0.0046], [BW.handle + 0.01, -BW.r0 * 0.95], [BW.L * 0.5, -(BW.r0 + BW.r1) / 2], [BW.L, -BW.r1]];
  T.push({ part: 'tool_bow', kind: 'bow', B: BW, pose: lying(bowSil, 0.07, [0.9, 0.55], 0.32), label: 'Bow', text: "The turns' bow: a cane stick with a gut string. A turn of the string round the ferrule on the work, and the bow drawn back and forth, spins the work between the centres, first one way and then the other.", mass: 0.03, seed: 60 });
  return T;
}

/** The pieces of one hand tool through the pipeline; returns the nodes (one per material). */
export function buildHandTool(g: any, t: any) {
  const base = { pose: t.pose, part: t.part, seed: t.seed };
  if (t.kind === 'file') return [
    piece(g, `${t.part}_blade`, { code: H.fileBlade, params: { ...base, f: t.f }, bevel: STEEL, uv: UV_STEEL, seamBevel: true, frame: STEEL_FRAME }),
    piece(g, `${t.part}_handle`, { code: H.fileHandle, params: { ...base, h: t.h }, bevel: WOOD_SMALL, frame: WOOD_TURNED }),
    piece(g, `${t.part}_ferrule`, { code: H.fileFerrule, params: { ...base, h: t.h }, bevel: BRASS, frame: STEEL_FRAME }),
  ];
  if (t.kind === 'sd') return [
    piece(g, `${t.part}_blade`, { code: H.sdBlade, params: { ...base, s: t.b }, cut: H.sdGrind, bevel: STEEL, uv: UV_STEEL, frame: STEEL_FRAME }),
    piece(g, `${t.part}_handle`, { code: H.fileHandle, params: { ...base, h: t.h }, bevel: WOOD_SMALL, frame: WOOD_TURNED }),
    piece(g, `${t.part}_ferrule`, { code: H.fileFerrule, params: { ...base, h: t.h }, bevel: BRASS, frame: STEEL_FRAME }),
    ...(t.h.swivel ? [piece(g, `${t.part}_swivel`, { code: H.sdSwivel, params: { ...base, h: t.h }, bevel: BRASS, frame: STEEL_FRAME })] : []),
  ];
  if (t.kind === 'loupe') return [
    piece(g, `${t.part}_body`, { code: H.loupeBody, params: base, bevel: { width: 0.0002, segments: 2, edges: 'angle > 30 && convex > 0' }, frame: STEEL_FRAME }),
    piece(g, `${t.part}_lens`, { code: H.loupeLens, params: base, bevel: { width: 0.0001, segments: 2, edges: 'angle > 30 && convex > 0' } }),
  ];
  if (t.kind === 'tweezers') return [piece(g, `${t.part}_steel`, { code: H.tweezerBack, join: H.tweezerBlades, cut: H.tweezerGrip, params: { ...base, T: t.T }, bevel: { width: 0.0001, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME })];
  if (t.kind === 'screw') return [piece(g, `${t.part}_steel`, { code: H.screwHead, join: H.screwShank, cut: H.screwSlot, params: { ...base, S: t.S }, bevel: { width: 0.00007, segments: 2, edges: 'angle > 30 && convex > 0 && thread < 0.5' }, uv: UV_STEEL, frame: STEEL_FRAME })];
  if (t.kind === 'bow') return [
    piece(g, `${t.part}_stick`, { code: H.bowStick, params: { ...base, B: t.B }, bevel: WOOD_SMALL, frame: WOOD_TURNED }),
    piece(g, `${t.part}_handle`, { code: H.bowHandle, params: { ...base, B: t.B }, bevel: WOOD_SMALL, frame: WOOD_TURNED }),
    piece(g, `${t.part}_string`, { code: H.bowString, params: { ...base, B: t.B }, bevel: null, frame: { mode: 'point', out: ['ga', 'gb', 'gc'] } }),
  ];
  throw new Error(t.kind);
}

export function buildHand(g: any) {
  return g.once('hand_tools', () => {
    const out: Record<string, any> = {};
    for (const t of handTools()) out[t.part] = g.merge(t.part, buildHandTool(g, t));
    return out;
  });
}

// ------------------------------------------------------------------ the vice and the turns
// A casting: rough shapes -> voxel remesh grown then shrunk by `close` (one surface; concave corners filled with fillets of
// about that radius) -> named -> machined (boolean) -> only the machined edges bevelled -> uv -> frame.
export const CAST = { voxel: 0.0008, close: 0.0022, edge: 0.0014 };
function cast(g: any, name: string, code: any, cut: any, params: any, groups: number) {
  let n = g.generate(`${name}_rough`, { params: { ...params, lib: LIB_VICE }, code });
  n = g.remesh(`${name}_grown`, n, { mode: 'voxel', voxel: CAST.voxel, offset: CAST.close, smooth: 2, iterations: 0, measure: false });
  n = g.remesh(`${name}_cast`, n, { mode: 'voxel', voxel: CAST.voxel, offset: -CAST.close, smooth: 4, iterations: 3, edgeLength: CAST.edge, measure: false });
  // largest: the remesh can leave a detached sliver (and a three-edge hole beside it): keep the casting itself
  n = g.op('clockwork:toolstamp', `${name}_named`, n, { largest: true, prims: { mat: 'iron', part: params.part, gaxis: [0, 0, 1], gorigin: W.VICE.o, gseed: params.seed ?? 0, cut: [0, 0, 0, 0] } });
  const tools = Array.from({ length: groups }, (_, i) => g.generate(`${name}_tools${i}`, { params: { ...params, group: i, lib: LIB_VICE }, code: cut }));
  n = g.boolean(`${name}_machined`, [n, ...tools], { operation: 'difference', polygons: true });
  // only the machined edges are bevelled: edges whose points both lie on a machined face (the cast surface's facets are not)
  n = g.op('clockwork:toolstamp', `${name}_marked`, n, { mark: { machpt: 'operand' } });
  n = g.bevel(`${name}_bevel`, n, { width: 0.0003, segments: 2, edges: 'angle > 50 && convex > 0 && machpt > 0.99', smoothAngle: 40 });
  n = g.op('clockwork:toolwear', `${name}_wear`, n, { radius: 0.0035, from: 0.2, to: 0.9, smooth: 6 });
  n = g.uv(`${name}_uv`, n, { angle: 50, resolution: 2048, padding: 3 });
  n = g.op('clockwork:toolframe', `${name}_frame`, n, { ...STEEL_FRAME, machined: 'mach' });
  // the iron material draws its machining marks from each face's own plane: the frame need not go into the file
  return g.op('clockwork:toolstamp', `${name}_lean`, n, { drop: ['fa', 'fb'] });
}
const STEEL_V = { width: 0.0002, segments: 2, edges: 'angle > 30 && convex > 0' };
export function buildVice(g: any) {
  return g.once('vice', () => {
    const P = { V: W.VICE, T: W.TURNS };
    const body = cast(g, 'vice_body', W.bodyRough, W.bodyMachining, { ...P, part: 'tool_vice_body', seed: 70 }, 3);
    const jaw = cast(g, 'vice_jaw', W.jawRough, W.jawMachining, { ...P, part: 'tool_vice_jaw', seed: 71 }, 4);
    const plates = [-1, 1].flatMap(sg => [
      piece(g, `vice_plate_${sg < 0 ? 'f' : 'm'}`, { code: W.jawPlate, cut: W.plateCuts, params: { ...P, sg, part: sg < 0 ? 'tool_vice_body' : 'tool_vice_jaw', seed: 72 }, bevel: { width: 0.0002, segments: 2, edges: 'angle > 30 && convex > 0 && tooth < 0.5' }, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, `vice_platescrews_${sg < 0 ? 'f' : 'm'}`, { code: W.plateScrews, cut: W.plateScrewSlots, params: { ...P, sg, part: sg < 0 ? 'tool_vice_body' : 'tool_vice_jaw', seed: 73 }, bevel: { width: 0.0001, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
    ]);
    const screw = [
      piece(g, 'vice_screw', { code: W.viceScrew, params: { ...P, part: 'tool_vice_screw', seed: 74 }, bevel: null, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, 'vice_screw_end', { code: W.viceScrewEnd, cut: W.viceScrewHole, params: { ...P, part: 'tool_vice_screw', seed: 74 }, bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, 'vice_tommy', { code: W.tommyBar, params: { ...P, part: 'tool_vice_screw', seed: 75 }, bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME }),
    ];
    const clamp = [
      piece(g, 'vice_clamp_screw', { code: W.clampScrew, join: W.clampScrew, cut: W.clampBarHole, params: { ...P, part: 'tool_vice_clamp', seed: 76 }, bevel: { ...STEEL_V, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, 'vice_clamp_bar', { code: W.clampBar, params: { ...P, part: 'tool_vice_clamp', seed: 77 }, bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME }),
    ];
    // the plates (steel, with their frames for the grind marks) a part of their own: the castings carry no frames
    const platesPart = plates.map((n, k) => g.op('clockwork:toolstamp', `vice_plates_named_${k}`, n, { prims: { part: 'tool_vice_plates' } }));
    return {
      tool_vice_body: g.merge('tool_vice_body', [body]),
      tool_vice_jaw: g.merge('tool_vice_jaw', [jaw]),
      tool_vice_plates: g.merge('tool_vice_plates', platesPart),
      tool_vice_screw: g.merge('tool_vice_screw', screw),
      tool_vice_clamp: g.merge('tool_vice_clamp', clamp),
    };
  });
}
export function buildTurns(g: any) {
  return g.once('turns', () => {
    const P = { V: W.VICE, T: W.TURNS }, S = (part, seed) => ({ ...P, part, seed });
    const bar = piece(g, 'turns_bar', { code: W.turnsBar, join: W.turnsTang, params: S('tool_turns_bar', 80), bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME });
    const poppets = [0, 1].map(k => g.merge(`tool_turns_poppet_${k ? 'r' : 'l'}`, [
      piece(g, `turns_poppet_${k}`, { code: W.poppet, join: W.poppet, cut: W.poppetCuts, cutGroups: 3, params: { ...S(`tool_turns_poppet_${k ? 'r' : 'l'}`, 81 + k), k }, bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, `turns_thumbs_${k}`, { code: W.thumbScrews, params: { ...S(`tool_turns_poppet_${k ? 'r' : 'l'}`, 83 + k), k }, bevel: { width: 0.00012, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
      k === 0 ? piece(g, 'turns_centre', { code: W.centre, params: S('tool_turns_poppet_l', 85), bevel: { width: 0.00012, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME })
        : piece(g, 'turns_runner', { code: W.runner, cut: W.runnerHole, params: S('tool_turns_poppet_r', 86), bevel: { width: 0.00015, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
    ]));
    const rest = g.merge('tool_turns_rest', [
      piece(g, 'turns_rest', { code: W.tRest, join: W.tRest, cut: W.tRestCuts, cutGroups: 2, params: S('tool_turns_rest', 87), bevel: STEEL_V, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, 'turns_rest_screw', { code: W.tRestScrew, params: S('tool_turns_rest', 88), bevel: { width: 0.00012, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
    ]);
    const arbor = g.merge('tool_turns_arbor', [
      piece(g, 'turns_arbor', { code: W.arbor, params: S('tool_turns_arbor', 89), bevel: { width: 0.0001, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
      piece(g, 'turns_ferrule', { code: W.ferrule, params: S('tool_turns_arbor', 90), bevel: { width: 0.00012, segments: 2, edges: 'angle > 30 && convex > 0' }, uv: UV_STEEL, frame: STEEL_FRAME }),
    ]);
    return { tool_turns_bar: g.merge('tool_turns_bar', [bar]), tool_turns_poppet_l: poppets[0], tool_turns_poppet_r: poppets[1], tool_turns_rest: rest, tool_turns_arbor: arbor };
  });
}

export default graph('tools', g => {
  const hand = buildHand(g);
  // every hand tool on the bench top and inside its footprint; those lying down touch their surface (the bench or the mat:
  // within 0.3 mm, resting on the lower hull of their silhouette), those in the rack stand in it
  const onMat = new Map([['tool_loupe', MAT_TOP + 0.0006], ['tool_tweezers', MAT_TOP]]);
  for (const t of handTools()) {
    const n = hand[t.part], surface = onMat.get(t.part) ?? TOP, inRack = t.part.includes('rack') || t.part.includes('needle');
    g.assert(`${t.part}_on_bench`, n, { expect: [`bbox.min.y > ${TOP - 0.0005}`, `bbox.min.x > ${B.x0}`, `bbox.max.x < ${B.x1}`, `bbox.min.z > ${B.zBack}`, `bbox.max.z < ${B.zFront}`, ...(inRack ? [] : [`abs(bbox.min.y - ${surface}) < 0.0003`])] });
  }
  // the footprints the layout gives: files, screwdrivers, the eyeglass, the tweezers' length
  const inBox = (n, c, size, slack = 0.012) => [`bbox.center.x > ${c[0] - size[0] / 2 - slack}`, `bbox.center.x < ${c[0] + size[0] / 2 + slack}`, `bbox.center.z > ${c[1] - size[1] / 2 - slack}`, `bbox.center.z < ${c[1] + size[1] / 2 + slack}`];
  for (const k of ['tool_file_hand', 'tool_file_half']) g.assert(`${k}_footprint`, hand[k], { expect: inBox(hand[k], OB.files.c, OB.files.size) });
  for (const k of ['tool_sd_big', 'tool_sd_mid']) g.assert(`${k}_footprint`, hand[k], { expect: inBox(hand[k], OB.screwdrivers.c, OB.screwdrivers.size) });
  const matZ1 = OB.mat.c[1] + OB.mat.size[1] / 2, matX1 = OB.mat.c[0] + OB.mat.size[0] / 2;
  g.assert('loupe_footprint', hand.tool_loupe, { expect: [`bbox.size.x < ${2 * OB.loupe.r}`, `abs(bbox.center.x - ${OB.loupe.c[0]}) < 0.001`, `abs(bbox.center.z - ${OB.loupe.c[1]}) < ${OB.loupe.r}`, `bbox.max.z < ${matZ1}`, `bbox.max.x < ${matX1}`] });
  g.assert('tweezers_length', hand.tool_tweezers, { expect: [`abs(bbox.center.x - ${OB.tweezers.c[0]}) < 0.004`, `abs(bbox.center.z - ${OB.tweezers.c[1]}) < 0.004`, `bbox.size.x > ${OB.tweezers.length * 0.85}`] });
  g.merge('hand_all', Object.values(hand));
  for (const t of handTools()) if (t.kind === 'file') g.assert(`${t.part}_teeth_frame`, `${t.part}_blade_frame`, { expect: ['detail.toolframe.along.carried < 0.0002', 'detail.toolframe.across.max < 0.00001', 'detail.uv.pack.overlapTexels == 0'], values: ['detail.toolframe.charts', 'detail.toolframe.along.carried'] });
  g.assert('screw_slot_cut', 'tool_screw_1_steel_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.volume < detail.boolean.inputVolumes[0]'] });
  g.assert('tweezer_grip', 'tool_tweezers_steel_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1', 'detail.boolean.volume < detail.boolean.inputVolumes[0]'] });
  g.assert('sd_tip_ground', 'tool_sd_big_blade_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.volume < detail.boolean.inputVolumes[0]'] });
  const vice = buildVice(g), turns = buildTurns(g);
  const V = W.VICE, T = W.TURNS, vc = L.ON_BENCH.vice.c;
  // the jaws' top where the layout puts it; the turns along x, centred on the vice, as long as the layout says
  g.assert('vice_jaw_top', vice.tool_vice_body, { expect: [`abs(bbox.max.y - ${TOP + L.ON_BENCH.vice.jawTop}) < 0.0005`, `abs(bbox.center.x - ${vc[0]}) < 0.002`] });
  g.assert('turns_place', turns.tool_turns_bar, { expect: [`abs(bbox.size.x - ${L.ON_BENCH.lathe.length}) < 0.001`, `abs(bbox.center.x - ${L.ON_BENCH.lathe.c[0]}) < 0.001`, `abs(bbox.center.z - ${L.ON_BENCH.lathe.c[1]}) < 0.001`, `bbox.min.y > ${TOP + V.jawTop - 0.02}`] });
  // castings closed after machining (tapped holes through); the clamp holds the top without entering it
  g.assert('body_machined', 'vice_body_machined', { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1', 'detail.boolean.genus == 2'] });
  g.assert('jaw_machined', 'vice_jaw_machined', { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1'] });
  for (const k of [0, 1]) g.assert(`poppet_${k}_bored`, `turns_poppet_${k}_cut`, { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1', 'detail.boolean.genus == 4'] });
  g.assert('jaw_teeth', 'vice_plate_f_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.genus == 2'] });
  g.assert('screw_cross_hole', 'vice_screw_end_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.genus == 1'] });
  g.assert('rest_one_piece', 'turns_rest_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1', 'detail.boolean.genus == 2'] });   // the bar's hole, and the screw hole into it
  g.assert('clamp_one_piece', 'vice_clamp_screw_cut', { expect: ['mesh.openEdges == 0', 'detail.boolean.components == 1', 'detail.boolean.genus == 1'] });
  const slab = g.merge('vice_and_turns', [...Object.values(vice), ...Object.values(turns)]);
  const intrude = g.wrangle('vice_in_top', slab, { reads: ['P'], params: { x0: B.x0, x1: B.x1, z1: B.zFront - 0.0002, y0: TOP - B.thick + 0.0002, y1: TOP - 0.0002 }, code: ({ n, P, params: q, detail }) => { let k = 0; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x > q.x0 && x < q.x1 && z < q.z1 && y > q.y0 && y < q.y1) k++; } detail.intrude = k; } });
  g.assert('vice_clear_of_top', intrude, { expect: ['detail.intrude == 0'] });
  void vc; void T;
  g.merge('vice_all', [...Object.values(vice), ...Object.values(turns)]);
  return [...Object.values(hand), ...Object.values(vice), ...Object.values(turns)];
});
