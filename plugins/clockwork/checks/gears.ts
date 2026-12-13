// Checks for the wheel-cutting: a great wheel of 96 teeth (module 0.76 mm, cut for an 8-leaf pinion), crossed out with four
// spokes and bored, is one closed solid with five holes through it (four crossings and the bore); bevelled on every edge
// it stays closed with nothing narrowed to a notch.
import { graph } from 'daedala';

const m = 0.00076, N = 96, t = 0.0021;
export default graph('clockwork-gear-checks', g => {
  const R = m * N / 2;
  const blank = g.op('clockwork:shapes', 'great_blank', [], { shapes: [{ kind: 'wheelblank', teeth: N, module: m, mate: 8, z: [-t / 2, t / 2], part: 'great', mat: 'brass' }] });
  const cut = g.op('clockwork:shapes', 'great_cutters', [], { shapes: [
    { kind: 'wheel', teeth: N, module: m, mate: 8, z: [-t, t], part: 'great', mat: 'brass' },
    { kind: 'crossing', spokes: 4, rimR: R - 1.7 * m - 0.0032, hubR: 0.0068, width: 0.0028, hubWidth: 0.0036, z: [-t, t], part: 'great', mat: 'brass' },
    { kind: 'disc', r: 0.0022, n: 48, z: [-t, t], part: 'great', mat: 'brass' },
  ] });
  const wheel = g.boolean('great_cut', [blank, cut], { operation: 'difference' });
  g.assert('wheel_closed', wheel, { expect: ['mesh.openEdges == 0', 'detail.boolean.genus == 5'], values: ['detail.boolean.genus', 'detail.boolean.volume', 'prims'] });
  const bev = g.bevel('great_bevel', wheel, { width: 0.0001, segments: 2, angle: 30 });
  g.assert('bevel_clean', bev, { expect: ['mesh.openEdges == 0', 'detail.bevel.turned == 0'], values: ['detail.bevel.narrowed', 'detail.bevel.narrowest', 'detail.bevel.ms', 'prims'] });
});
