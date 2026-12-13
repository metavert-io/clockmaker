// Checks for the case's ops: a mitred moulding round three sides is closed and its volume is exact (its section
// times its length, plus what the mitres add on their outer sides), each run its own board; an extruded board with cells is closed and its volume
// exact; a turned cylinder holds pi r^2 h; seams fall where boards meet; a hole's wall takes the board's attributes.
import { graph } from 'daedala';

export default graph('clockwork-case-checks', g => {
  const prof = [[0, 0], [0.02, 0], [0.02, 0.01], [0.01, 0.02], [0, 0.02]];      // area 0.02*0.01 + 0.5*(0.02+0.01)*0.01 = 0.00035
  const m = g.op('clockwork:case_moulding', 'mould', [], { profile: prof, path: [[-0.2, 0, 0], [-0.2, 0, 0.3], [0.2, 0, 0.3], [0.2, 0, 0]], cell: 0.05 });
  // (a run is longer by o on its outer side at each mitre it has, so the volume is A L + Q x (mitred ends) with Q the
  // section's first moment about the path: 0.00035 x 1.0 + 4 x 3.16667e-6)
  g.assert('moulding_closed_mitred', m, { expect: ['mesh.openEdges == 0', 'detail.moulding.runs == 3', 'abs(detail.moulding.volume - (0.00035 + 4 * 3.166667e-6)) < 1e-8'], values: ['detail.moulding'] });
  const b = g.op('clockwork:case_extrude', 'board', [], { shapes: [{ poly: [[0, 0], [0.3, 0], [0.3, 0.5], [0, 0.5]], z: [0, 0.02], grain: [0, 1, 0], seed: 0.3, board: 1 }, { poly: [[0.4, 0], [0.7, 0], [0.6, 0.3], [0.45, 0.3]], z: [0, 0.02], grain: [0, 1, 0], seed: 0.4, board: 2 }], cell: 0.03 });
  g.assert('board_closed_exact', b, { expect: ['mesh.openEdges == 0', 'abs(detail.extrude.volume - (0.3 * 0.5 + 0.5 * (0.3 + 0.15) * 0.3) * 0.02) < 1e-9'], values: ['detail.extrude', 'prims'] });
  const c = g.op('clockwork:case_lathe', 'rod', [], { section: [[0, 0], [0.01, 0], [0.01, 0.1], [0, 0.1]], segments: 256 });
  g.assert('lathe_volume', c, { expect: ['mesh.openEdges == 0', `abs(detail.lathe.volume / ${Math.PI * 0.01 * 0.01 * 0.1} - 1) < 0.001`], values: ['detail.lathe'] });
  const cut = g.op('clockwork:case_extrude', 'hole', [], { shapes: [{ poly: Array.from({ length: 32 }, (_, i) => [0.15 + 0.03 * Math.cos(i * Math.PI / 16), 0.25 + 0.03 * Math.sin(i * Math.PI / 16)]), z: [-0.01, 0.03], mat: 'cut' }] });
  const holed = g.op('clockwork:case_inherit', 'holed', g.boolean('holed_bool', [b, cut], { operation: 'difference' }));
  g.assert('hole_inherits', holed, { expect: ['detail.inherit.faces > 0', 'detail.inherit.orphans == 0', 'mesh.openEdges == 0'], values: ['detail.inherit'] });
  const sm = g.op('clockwork:case_seams', 'seamed', m, { also: '' });
  g.assert('seams_at_mitres', sm, { expect: ['detail.seams.edges > 0'], values: ['detail.seams'] });
});
