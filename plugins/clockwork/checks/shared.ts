// Checks for the shared ops: a flat plate unwrapped is painted exactly where the artwork says (a dot at its middle, a stroke
// across), and a board's grain frame maps uv back onto the board (the fit's residual ~0 on flat charts).
import { graph } from 'daedala';

export default graph('clockwork-shared-checks', g => {
  const plate = g.box('plate', { size: [0.2, 0.01, 0.1] });
  const flat = g.uv('plate_uv', plate, { resolution: 512 });
  const art = { dots: [{ c: [0, 0], r: 0.01, layer: 0 }], strokes: [{ p: [[-0.08, 0.03], [0.08, 0.03]], w: 0.004, layer: 1 }] };
  const painted = g.op('clockwork:paint', 'plate_paint', flat, { art, frame: { origin: [0, 0.005, 0], ex: [1, 0, 0], ey: [0, 0, -1] }, resolution: 512, spread: 0.002 });
  g.assert('painted_top_only', painted, { expect: ['detail.paint.layers == 2', 'detail.paint.triangles == 2', 'detail.paint.texels > 1000'], values: ['detail.paint.texels', 'detail.paint.coverage'] });
  const boards = g.wrangle('board_frame', flat, { over: 'prim', writes: { gaxis: 'f32x3', gnorm: 'f32x3', gorigin: 'f32x3', gseed: 'f32' }, code: ({ n, gaxis, gnorm, gorigin, gseed }) => { for (let i = 0; i < n; i++) { gaxis.set([1, 0, 0], i * 3); gnorm.set([0, 1, 0], i * 3); gorigin.set([0, 0.005, 0], i * 3); gseed[i] = 0.37; } } });
  const grain = g.op('clockwork:grainframe', 'plate_grain', boards);
  g.assert('grain_fits', grain, { expect: ['detail.grainframe.charts >= 6', 'detail.grainframe.residual.max < 1e-5'], values: ['detail.grainframe.residual.max', 'detail.grainframe.charts'] });
});
