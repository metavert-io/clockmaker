// Bake step `tools`: the bench, the rack, the vice holding the turns, and the hand tools into web/public/data/tools.glb, one
// node per part (tool_*), materials by name, and the attributes the page's materials read (ao, the tools' frames through uv,
// the files' cut, the wood's grain frame and seed, edge wear and machined faces). Things that can be picked up get a pivot
// at their middle and info { loose: true, mass } for the page's physics; the drawer slides out; the arbor spins.
//
//   node bake.mjs tools
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { cooked, writePart, DATA } from './lib/bake.ts';
import { buildBench } from './bench.ts';
import { buildHand, buildVice, buildTurns, handTools } from './tools.ts';
import { VICE, TURNS } from './tools_vice.ts';

// ao on its own (the wood materials read it); edge, machined and wear packed into one corner attribute, marks (a WebGPU
// pipeline takes 8 vertex buffers: position, normal, uv, two frames, the cut, ao and marks is a file's eight)
const ATTRS = ['ao', 'fa', 'fb', 'cut', 'ga', 'gb', 'gc', 'seed', 'marks'];
// fallback looks for other viewers (the page makes its own materials by name)
const MATERIALS = {
  steel_tool: { color: [0.58, 0.585, 0.59], metalness: 1, roughness: 0.2 }, file_steel: { color: [0.34, 0.345, 0.35], metalness: 1, roughness: 0.5 },
  iron: { color: [0.09, 0.09, 0.085], metalness: 0.5, roughness: 0.7 }, horn: { color: [0.06, 0.035, 0.02], roughness: 0.3 }, gut: { color: [0.55, 0.38, 0.17], roughness: 0.35 },
  brass_worn: { color: [0.75, 0.55, 0.26], metalness: 1, roughness: 0.3 }, steel: { color: [0.6, 0.6, 0.61], metalness: 1, roughness: 0.15 }, steel_blued: { color: [0.05, 0.08, 0.2], metalness: 1, roughness: 0.25 },
  glass: { color: [0.9, 0.92, 0.9], roughness: 0.02, opacity: 0.25 }, wood_bench: { color: [0.32, 0.2, 0.11], roughness: 0.6 }, wood_handle: { color: [0.62, 0.45, 0.25], roughness: 0.5 },
};

function parts(g: any) {
  const b = buildBench(g), hand = buildHand(g), vice = buildVice(g), turns = buildTurns(g);
  const statics = { tool_bench_top: b.top, tool_bench_frame: b.frame, tool_bench_drawer: b.drawer, tool_bench_rack: b.rack, ...vice, ...turns };
  return { statics, hand };
}
/** each part with its sky visibility: static parts against everything static, loose tools against themselves, the top and the rack */
function withAo(g: any) {
  const { statics, hand } = parts(g);
  const all = g.merge('static_occluders', Object.values(statics));
  const out: Record<string, any> = {};
  const pack = (name, n) => g.op('clockwork:toolpack', `${name}_packed`, n, { out: 'marks', from: ['edge', 'mach', 'wear'] });
  for (const [name, n] of Object.entries(statics)) out[name] = pack(name, g.occlusion(`${name}_ao`, [n, all], { rays: 64, distance: name === 'tool_bench_top' || name === 'tool_bench_frame' ? 0.3 : 0.08, bias: 0.0002, self: false }));
  const near = g.merge('loose_occluders', [statics.tool_bench_top, statics.tool_bench_rack]);
  for (const [name, n] of Object.entries(hand)) out[name] = pack(name, g.occlusion(`${name}_ao`, [n, n, near], { rays: 48, distance: 0.03, bias: 0.00005, self: false }));
  return out;
}

export async function bake() {
  // 1. the parts with their occlusion (and where each one's middle is, for its pivot)
  const first = await cooked('tools-parts', g => Object.values(withAo(g)));
  const names = handTools().map(t => t.part);
  const centre = (geo: any) => { const P = geo.P, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); } return lo.map((v, k) => +((v + hi[k]) / 2).toFixed(5)); };
  const nodes: Record<string, any> = {};
  for (const n of names) nodes[n] = { translation: centre(first.values.get(`${n}_ao`)) };
  nodes.tool_bench_drawer = { translation: [0.05, 0.82, 0.71], extras: { slide: [0, 0, 1], travel: 0.26 } };
  nodes.tool_turns_arbor = { translation: [VICE.o[0], VICE.o[1] + TURNS.cy, VICE.o[2]], extras: { spin: [1, 0, 0] } };
  // 2. the same graph (from the cache) and the export
  const file = join(DATA, 'tools.glb');
  const res = await cooked('tools', g => { const ao = withAo(g); return [g.export('tools_glb', Object.values(ao), { file, parts: 'part', material: 'mat', attributes: ATTRS, nodes, materials: MATERIALS })]; });
  const ex = res.values.get('tools_glb')?.detail?.export ?? {};
  // 3. what the page needs to know about each part
  const info: Record<string, any> = {};
  for (const t of handTools()) info[t.part] = { label: t.label, text: t.text, kind: 'tool', loose: true, mass: +t.mass.toFixed(4), group: 'tools' };
  const fixed = {
    tool_bench_top: ['Bench top', 'Four boards of old oak, a hand and a half thick, worn round along the front where forearms have rested for decades.'],
    tool_bench_frame: ['Bench', 'The bench: legs, aprons, stretchers and the raised back rail that keeps small parts from rolling off the back.'],
    tool_bench_rack: ['Tool rack', 'A shelf drilled for screwdrivers (they hang by their ferrules) and a block slotted for files.'],
    tool_bench_drawer: ['Drawer', 'A shallow drawer for screws, pins and spare wheels; it slides out on its runners.'],
    tool_vice_body: ['Bench vice', 'A small cast-iron bench vice, clamped to the front of the bench; its jaws faced with hardened steel plates cut with cross teeth to grip.'],
    tool_vice_jaw: ['Moving jaw', 'The vice\'s moving jaw, drawn in and out by the square-threaded screw.'],
    tool_vice_plates: ['Jaw plates', 'Hardened steel plates on the vice\'s jaws, cut with cross teeth (rows of little pyramids) to grip, each held by two countersunk screws.'],
    tool_vice_screw: ['Vice screw', 'A square-threaded screw: square threads carry a heavy push without the side thrust of a V thread. The tommy bar slides through the cross-hole in its end.'],
    tool_vice_clamp: ['Clamp screw', 'The screw under the bench top that clamps the vice to the bench.'],
    tool_turns_bar: ['Turns', "The clockmaker's turns: a small lathe held in the vice by its tang. The work runs between two centres and is spun by the bow."],
    tool_turns_poppet_l: ['Poppet with centre', 'A poppet (head) of the turns, clamped to the bar by its side screw; it carries a hardened steel centre, held by the screw on top.'],
    tool_turns_poppet_r: ['Poppet with runner', 'The other poppet, carrying a brass runner with a coned hole in its end: the arbor\'s pivot runs in it.'],
    tool_turns_rest: ['T-rest', 'The rest on which the graver lies while the work turns.'],
    tool_turns_arbor: ['Arbor', 'An arbor between the centres, with the brass ferrule round which the bow\'s string is wrapped.'],
  };
  for (const [k, [label, text]] of Object.entries(fixed)) info[k] = { label, text, kind: 'tool', group: k.startsWith('tool_bench') ? 'bench' : 'tools' };
  info.tool_bench_drawer.moves = { kind: 'slide', axis: [0, 0, 1], travel: 0.26 };
  info.tool_turns_arbor.moves = { kind: 'spin', axis: [1, 0, 0] };
  const mb = statSync(file).size / 1e6;
  writePart('tools', { models: [{ file: 'tools.glb' }], info, textures: {}, tools: { materials: Object.keys(MATERIALS), loose: names } }, { graph: res.graph });
  console.log(`  tools.glb ${mb.toFixed(1)} MB, ${Object.keys(info).length} parts${ex.corners ? `, corners ${ex.corners}` : ''}`);
  if (mb > 30) throw new Error(`tools.glb is ${mb.toFixed(1)} MB (over 30)`);
}
