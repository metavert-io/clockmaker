// The case's bake step: every part of the longcase clock's case unwrapped with its boards' grain frames, the trunk door's and
// the base panel's inlay painted through their own unwraps, occlusion against the whole case and the room's floor and back
// wall, moved to CLOCK.x and written to web/public/data/case.glb (parts with pivots: the hood slides forward, the doors swing
// on their left edges), the inlay atlases to tex/case/, and the step's part of the manifest.
//
//   node bake.mjs case
import { join } from 'node:path';
import { mkdirSync, statSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { writeImage } from 'daedala';
import { cooked, writePart, DATA, TEX } from './lib/bake.ts';
import { buildCase, unwrap, placements as placementsOf, PANEL, TDOOR, HDOOR } from './case.ts';
import * as L from './case-lib.ts';
import { CLOCK } from './layout.ts';

const X = CLOCK.x;
export const ATTRS = ['ao', 'ga', 'gb', 'gc', 'seed'];                    // with P, N and uv: eight vertex buffers, WebGPU's most
const PAINT_RES = 4096, SPREAD = 0.005;
// the inlaid faces: where their artwork lies (the face's centre, x across, y up) and its size
export const INLAY = {
  door: { origin: [0, TDOOR.yc, TDOOR.z1], hw: TDOOR.w - TDOOR.thumb, hh: (TDOOR.y1 - TDOOR.y0) / 2 - TDOOR.thumb },
  panel: { origin: [0, (PANEL.y0 + PANEL.y1) / 2, PANEL.z[1]], hw: PANEL.hw - PANEL.edge, hh: (PANEL.y1 - PANEL.y0) / 2 - PANEL.edge },
};

/** Grain frames for a carving (one block of wood each): prim gaxis, gnorm, gorigin, gseed, board. */
const grainCode = ({ n, gaxis, gnorm, gorigin, gseed, board, params: p }: any) => { for (let i = 0; i < n; i++) { gaxis.set(p.axis, i * 3); gnorm.set(p.norm, i * 3); gorigin.set(p.origin, i * 3); gseed[i] = p.seed; board[i] = p.board; } };
const seedCode = ({ n, seed, params: p }: any) => { for (let i = 0; i < n; i++) seed[i] = p.seed; };

export function buildBake(g: any) {
  const c = buildCase(g);
  const name = (n: string, node: any, set: any, extra: any = {}) => g.op('clockwork:case_name', n, node, { set, ...extra });
  // a board whose show face carries inlay: that face unwrapped alone (it fills its atlas), painted, the rest as usual
  const painted = (n: string, node: any, mat: string, where: any, art: any, origin: number[]) => {
    const m = name(`${n}_mark`, node, { mat }, { where, facing: [0, 0, 1], mark: 'paint' });
    const face = g.blast(`${n}_face`, m, { select: 'paint > 0', class: 'prim', keep: true });
    const rest = g.blast(`${n}_rest`, m, { select: 'paint > 0', class: 'prim' });
    const fu = g.uv(`${n}_face_uv`, face, { resolution: PAINT_RES, padding: 2 });
    const fg = g.op('clockwork:grainframe', `${n}_face_grain`, fu);
    const paint = g.op('clockwork:paint', `${n}_paint`, fu, { art, frame: { origin, ex: [1, 0, 0], ey: [0, 1, 0] }, resolution: PAINT_RES, spread: SPREAD });
    return { geo: g.merge(`${n}_u`, [fg, unwrap(g, `${n}_rest`, rest)]), paint, face: fg, faceUv: fu };
  };
  const door = painted('case_tdoor', c.td.door, 'wood_veneer_door', { face: 3 }, L.doorArt(INLAY.door.hw, INLAY.door.hh, [0, L.LENTICLE.y - TDOOR.yc, L.LENTICLE.r + 0.0175]), INLAY.door.origin);
  const panel = painted('case_panel', c.bs.panel, 'wood_veneer_base', { face: 3 }, L.panelArt(INLAY.panel.hw, INLAY.panel.hh), INLAY.panel.origin);
  // carvings: each unwrapped once at its own origin with its block's grain, then placed (each copy its own seed)
  const carved = (n: string, node: any, mat: string, axis: number[], board: number) => {
    const gr = g.wrangle(`${n}_gframe`, name(`${n}_named`, node, { mat, part: 'case_hood' }), { over: 'prim', writes: { gaxis: 'f32x3', gnorm: 'f32x3', gorigin: 'f32x3', gseed: 'f32', board: 'i32' }, params: { axis, norm: [0, 0, 1], origin: [0, 0, 0.03], seed: 0.5, board }, code: grainCode });
    return g.op('clockwork:grainframe', `${n}_grain`, g.uv(`${n}_uv`, gr, { resolution: 2048, padding: 2 }));
  };
  const ros = carved('case_ros', c.rosette, 'wood_carved', [1, 0, 0], 90), fin = carved('case_fin', c.finial, 'wood_gilt', [0, 1, 0], 91);
  // (normals as per-corner N after placing, as every other piece carries them: transform turns point N but not vertex N)
  const placed = (n: string, node: any, ts: any[], base: number) => ts.map((t, k) => g.op('clockwork:case_vn', `${n}_${k}_vn`, g.wrangle(`${n}_${k}_seed`, g.transform(`${n}_${k}_at`, node, t), { writes: { seed: 'f32' }, params: { seed: +((base + k * 0.137) % 1).toFixed(4) }, code: seedCode })));
  const flat = (n: string, node: any) => g.op('clockwork:case_vn', `${n}_vn`, node, { mode: 'flat' });
  const where = placementsOf();
  const rosettes = placed('case_ros', ros, where.rosettes, 0.61), finials = placed('case_fin', fin, where.finials, 0.23);

  // the parts, unwrapped and graded
  const parts: Record<string, any> = {
    case_plinth: unwrap(g, 'case_plinth', c.pl),
    case_base: g.merge('case_base_u', [unwrap(g, 'case_base_b', c.bs.boards), panel.geo]),
    case_trunk: unwrap(g, 'case_trunk', c.tr),
    case_backboard: unwrap(g, 'case_backboard', c.bb),
    case_seatboard: unwrap(g, 'case_seatboard', c.sb),
    case_trunk_door: g.merge('case_trunk_door_u', [door.geo, unwrap(g, 'case_tdoor_fit', c.td.fittings), unwrap(g, 'case_tdoor_glass', flat('case_tdoor_glass', c.td.glass))]),
    case_hood: g.merge('case_hood_u', [unwrap(g, 'case_hood_w', c.hd.wood, 4096), unwrap(g, 'case_hood_silk', flat('case_hood_silk', c.hd.silk)), unwrap(g, 'case_hood_glass', flat('case_hood_glass', c.hd.glass)), unwrap(g, 'case_cols', c.col), ...rosettes, ...finials]),
    case_hood_door: g.merge('case_hood_door_u', [unwrap(g, 'case_hdoor', c.hdr.door), unwrap(g, 'case_hdoor_glass', flat('case_hdoor_glass', c.hdr.glass))]),
  };
  // occluders: the whole case (glass lets the light through), the floor and the back wall
  const solid = g.merge('case_occluders', [c.pl, c.bs.boards, c.bs.panel, c.tr, c.bb, c.sb, c.td.door, c.td.fittings, c.hd.wood, c.col, c.hdr.door, ...c.ros, ...c.fin]);
  const room = g.generate('case_room_planes', { code: () => ({ P: [-1, 0, -0.5, 1, 0, -0.5, 1, 0, 1.5, -1, 0, 1.5, -1, 0, 0, 1, 0, 0, 1, 3, 0, -1, 3, 0], polys: [[0, 3, 2, 1], [4, 5, 6, 7]] }) });
  const glass = g.merge('case_occluders_glass', [c.td.glass, c.hd.glass, c.hdr.glass, c.hd.silk]);
  const out: any[] = [];
  for (const [k, geo] of Object.entries(parts)) {
    const ao = g.occlusion(`${k}_ao`, [geo, solid, room, glass], { rays: 48, distance: 0.35, self: false, bias: 0.0004, opacity: [1, 1, 0.2] });
    out.push(g.transform(`${k}_at`, ao, { translate: [X, 0, 0] }));
  }
  const nodes = {
    case_hood: { translation: [X, L.HOOD.y0, 0], extras: { slide: [0, 0, L.HOOD.slide] } },
    case_hood_door: { parent: 'case_hood', translation: [HDOOR.hinge[0], 0, HDOOR.hinge[1]], extras: { hinge: [0, 1, 0], open: -1.75 } },
    case_trunk_door: { translation: [X - TDOOR.w, TDOOR.y0, L.TRUNK.d], extras: { hinge: [0, 1, 0], open: -1.9 } },
  };
  const exp = g.export('case_glb', out, { file: join(DATA, 'case.glb'), parts: 'part', material: 'mat', attributes: ATTRS, nodes, materials: MATERIALS });
  return { exp, door: door.paint, panel: panel.paint };
}
// placeholder looks for other viewers (the page makes its own materials by name)
export const MATERIALS = {
  wood_case: { color: [0.20, 0.07, 0.035], roughness: 0.35 }, wood_veneer: { color: [0.26, 0.09, 0.04], roughness: 0.3 }, wood_veneer_door: { color: [0.26, 0.09, 0.04], roughness: 0.3 },
  wood_veneer_base: { color: [0.26, 0.09, 0.04], roughness: 0.3 }, wood_carved: { color: [0.18, 0.06, 0.03], roughness: 0.45 }, wood_gilt: { color: [0.85, 0.62, 0.3], roughness: 0.3, metalness: 1 },
  wood_pine: { color: [0.55, 0.38, 0.22], roughness: 0.8 }, case_silk: { color: [0.35, 0.04, 0.04], roughness: 0.7 },
  brass: { color: [0.9, 0.7, 0.35], roughness: 0.25, metalness: 1 }, glass: { color: [0.9, 0.95, 0.95], roughness: 0.05, opacity: 0.15 },
};

export const INFO = {
  case_plinth: { label: 'Plinth', kind: 'case', text: 'The plinth the clock stands on: mitred mahogany boards and an ovolo-and-cove moulding stepping in to the base.' },
  case_base: { label: 'Base', kind: 'case', text: 'The base: a raised panel of flame-figured mahogany, crossbanded and strung with boxwood, a sand-shaded shell patera in an oval of stringing; above it the waist moulding (a lip, a bead and a deep cove).' },
  case_trunk: { label: 'Trunk', kind: 'case', text: 'The trunk: its sides run on up as cheeks to carry the seatboard; the neck moulding at its top is what the hood slides on.' },
  case_trunk_door: { label: 'Trunk door', kind: 'door', text: 'A lipped door with a thumbnail edge, crossbanded with boxwood stringing; the lenticle (a glass in a turned brass bezel) shows the pendulum\'s bob swing by. Click to open.' },
  case_backboard: { label: 'Backboard', kind: 'case', text: 'Two pine planks, wider at the top behind the hood.' },
  case_seatboard: { label: 'Seatboard', kind: 'case', text: 'The board the movement stands on, across the trunk\'s cheeks, slotted for the pendulum and the weight lines.' },
  case_hood: { label: 'Hood', kind: 'case', explode: [0, 0, L.HOOD.slide], text: 'The hood slides forward off the movement: turned columns with brass capitals and bases, glazed side windows, the cornice and a swan-neck pediment with a pierced fret, carved rosettes and three gilded flambeau finials.' },
  case_hood_door: { label: 'Hood door', kind: 'door', text: 'The glazed break-arch door in front of the dial: two stiles, a rail and an arched top, its sight moulded. Click to open.' },
};

export async function bake() {
  const dir = join(TEX, 'case');
  mkdirSync(dir, { recursive: true });
  const r: any = await cooked('case', g => { const b = buildBake(g); return [b.exp, b.door, b.panel]; });
  const v = r.values, textures: Record<string, any> = {};
  for (const [k, node] of [['door', 'case_tdoor_paint'], ['panel', 'case_panel_paint']]) {
    const png = join(dir, `${k}_inlay.png`), webp = join(dir, `${k}_inlay.webp`);
    // (a layer with no ink: 0, far outside. Alpha holds the fourth as 0.5 + d3 / 2: an image decoder premultiplies alpha, so
    // colour under alpha 0 would be lost, and under alpha 0.5 loses at most a bit)
    const f = v.get(node).fields.get('paint'), ch = (l: string) => (f.layers.has(l) ? l : 0);
    writeImage(v.get(node), { r: ch('d0'), g: ch('d1'), b: ch('d2'), a: f.layers.has('d3') ? { layer: 'd3', lo: -1, hi: 1 } : 0.5 }, png);
    execFileSync('cwebp', ['-quiet', '-lossless', '-exact', png, '-o', webp]);
    unlinkSync(png);
    textures[`case_${k}_inlay`] = { file: `tex/case/${k}_inlay.webp`, srgb: false, flipY: true, spread: SPREAD, alpha: '0.5 + d3 / 2' };
    console.log(`  tex/case/${k}_inlay.webp ${(statSync(webp).size / 1024).toFixed(0)} KB (${JSON.stringify(v.get(node).detail.paint)})`);
  }
  const e = v.get('case_glb').detail.export;
  console.log(`  case.glb ${(statSync(join(DATA, 'case.glb')).size / 1048576).toFixed(1)} MB, ${JSON.stringify(e).slice(0, 300)}`);
  writePart('case', {
    models: [{ file: 'case.glb' }], info: INFO, textures,
    case: { x: X, hood: { node: 'case_hood', slide: L.HOOD.slide }, doors: { case_trunk_door: { open: -1.9 }, case_hood_door: { open: -1.75 } }, inlay: { case_trunk_door: 'case_door_inlay', case_hood_door: null, case_base: 'case_panel_inlay' } },
  }, r.graph);
}
