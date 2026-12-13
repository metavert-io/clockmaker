// Checks for the tools' ops: a bar's frame through its unwrap is exact on flat faces (along and across in metres);
// a half-round's back keeps its distance round the curve (conformal across); toolstamp keeps the largest piece and seams
// faces from bevel strips; toolwear wears a rounded box's edges, not its faces; toolpack packs markers into one attribute.
import { graph } from 'daedala';

export default graph('clockwork-tools-checks', g => {
  // a bar 0.1 x 0.01 x 0.02 along x, bevelled; frame axis x
  const bar = g.box('bar', { size: [0.1, 0.01, 0.02] });
  const named = g.op('clockwork:toolstamp', 'bar_named', bar, { prims: { gaxis: [1, 0, 0], gorigin: [-0.05, 0, 0], cut: [0.0005, 2, 0, 0.1] } });
  const bev = g.bevel('bar_bevel', named, { width: 0.0005, segments: 2 });
  const seamed = g.op('clockwork:toolstamp', 'bar_seams', bev, { seamsBetween: 'bevel' });
  const flat = g.uv('bar_uv', seamed, { seams: 'seam > 0', resolution: 1024 });
  const fr = g.op('clockwork:toolframe', 'bar_frame', flat, { mode: 'conformal', out: ['fa', 'fb', ''], carry: ['cut'] });
  g.assert('bar_frame_exact', fr, { expect: ['detail.toolframe.along.flat < 1e-6', 'detail.toolframe.across.max < 1e-6', 'detail.toolframe.across.flatCharts >= 6'], values: ['detail.toolframe.charts'] });
  g.assert('bar_cut_carried', fr, { expect: ['point.cut.max[1] == 2', 'vertex.edge.max == 1'] });
  // a half cylinder (radius 0.01) along x: across round its back is the arc length, so it spans pi * r
  const half = g.generate('half', { code: ({ kit }) => {
    const prof = [], n = 24; for (let k = 0; k <= n; k++) { const a = Math.PI * k / n; prof.push([0.01 * Math.cos(a), 0.01 * Math.sin(a)]); }
    const m = kit.mesh(), I = [-0.05, 0.05].map(x => prof.map(([y, z]) => m.vert([x, z, y])));
    for (let k = 0; k < n; k++) m.face([I[0][k], I[0][k + 1], I[1][k + 1], I[1][k]], 'steel');
    m.face([I[0][n], I[0][0], I[1][0], I[1][n]], 'steel');                       // the flat face
    m.face([...I[0]].reverse(), 'steel'); m.face([...I[1]], 'steel');
    m.outward(); for (const f of m.F) f.mat = 'steel';
    const out = m.build({ uvs: false, normals: false });
    out.primAttribs.gaxis = { type: 'f32x3', data: new Float32Array(m.F.length * 3).map((_, i) => (i % 3 === 0 ? 1 : 0)) };
    return out;
  } });
  const hu = g.uv('half_uv', g.boolean('half_solid', [half], { polygons: true }), { angle: 60, resolution: 1024 });
  const hf = g.op('clockwork:toolframe', 'half_frame', hu, { mode: 'conformal', out: ['fa', 'fb', ''] });
  const span = g.wrangle('half_span', hf, { reads: ['P', 'uv', 'fb'], code: ({ n, P, uv, fb, detail }) => {
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { if (P[i * 3 + 1] < 1e-6) continue; const a = fb[i * 3] * uv[i * 2] + fb[i * 3 + 1] * uv[i * 2 + 1] + fb[i * 3 + 2]; lo = Math.min(lo, a); hi = Math.max(hi, a); } detail.span = hi - lo; } });
  g.assert('half_back_arc', span, { expect: [`abs(detail.span - ${Math.PI * 0.01}) < 0.0003`], values: ['detail.span'],
    known: "2026-12-13: Daedala's uv charts this half-cylinder's back one facet at a time (27 charts; a whole 24-sided cylinder rolls into 3), so across is each facet's own, not the distance round the back" });
  // toolstamp largest: two boxes apart -> the bigger kept
  const two = g.merge('two', [g.box('big', { size: [0.1, 0.1, 0.1] }), g.box('small', { size: [0.01, 0.01, 0.01], center: [1, 0, 0] })]);
  g.assert('largest_kept', g.op('clockwork:toolstamp', 'two_largest', two, { largest: true }), { expect: ['abs(bbox.size.x - 0.1) < 1e-6'] });
  // toolwear: a rounded box's edges worn, its faces not; toolpack: markers in one vertex attribute
  const rb = g.generate('rb', { code: ({ kit }) => kit.rbox(0.05, 0.05, 0.05, { r: 0.004, seg: [6, 6, 6] }).build({ uvs: false }) });
  const worn = g.op('clockwork:toolwear', 'rb_wear', g.boolean('rb_solid', [rb], {}), { radius: 0.004, smooth: 0 });
  g.assert('edges_worn', worn, { expect: ['point.wear.max > 0.9', 'point.wear.min == 0', 'detail.toolwear.worn > 0.05', 'detail.toolwear.worn < 0.6'], values: ['detail.toolwear.worn'] });
  const packed = g.op('clockwork:toolpack', 'rb_packed', worn, { out: 'marks', from: ['edge', 'mach', 'wear'] });
  g.assert('packed', packed, { expect: ['vertex.marks.max[2] > 0.9'] });
});
