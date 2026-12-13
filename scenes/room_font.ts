// The workshop's stroke font (plugins/clockwork/lib/font.js) laid on a sheet through clockwork:paint: a specimen of the three
// hands and the dial's numerals. The sheet is one quad whose uv is its own plane (u along x, v along y), so the atlas is the
// sheet. `node scenes/room_font.ts <out.png>` writes the specimen as ink on paper.
import { graph } from 'daedala';
import { layout, roman } from '../plugins/clockwork/lib/font.js';

export const SHEET = { w: 0.3, h: 0.2 };

/** The specimen's art in the sheet's metres (origin bottom-left). */
export function specimenArt() {
  const strokes: any[] = [];
  const put = (s: any[], dx: number, dy: number, layer = 0) => { for (const st of s) strokes.push({ p: st.p.map(([x, y]: number[]) => [x + dx, y + dy]), w: st.w, layer }); };
  let y = SHEET.h - 0.018;
  put(layout('ABCDEFGHIJKLMNOPQRSTUVWXYZ', { size: 0.0085 }), 0.012, y); y -= 0.0145;
  put(layout('abcdefghijklmnopqrstuvwxyz 0123456789', { size: 0.0085 }), 0.012, y); y -= 0.0145;
  put(layout("& . , : ; / = + - × ( ) ' ! ? π ² ° % # * [ ] ½", { size: 0.0085 }), 0.012, y); y -= 0.017;
  put(layout('abcdefghijklmnopqrstuvwxyz', { size: 0.009, style: 'copperplate' }), 0.014, y); y -= 0.017;
  put(layout('The Clockmaker of Larkspire, 1784', { size: 0.009, style: 'copperplate' }), 0.014, y); y -= 0.016;
  put(layout('great wheel 96 to centre pinion 8: 96 / 8 = 12 (12 hours a turn)\n60 x 56 / (8 x 7) = 60 escape turns an hour; L = g / π² = 0.994 m (39.14 in)',
    { size: 0.0042, style: 'hand', seed: 11 }), 0.012, y, 1); y -= 0.024;
  let x = 0.016;
  for (let n = 1; n <= 12; n++) { const r = roman(n, { size: 0.0105 }); put(r, x + r.width / 2, y - 0.009); x += r.width + 0.004; }
  y -= 0.03;
  // the same numerals round a ring, as a chapter ring would carry them (bottoms to the centre)
  const cx = SHEET.w - 0.045, cy = 0.04, R = 0.026;
  for (let n = 1; n <= 12; n++) {
    const a = n / 12 * Math.PI * 2, r = roman(n, { size: 0.0075, radius: R, weight: 1.15 });
    const c = Math.cos(a), s = Math.sin(a);
    // turn so that up points away from the centre: the numeral's local (x, y + R) rotated by -a about the centre
    for (const st of r) strokes.push({ p: st.p.map(([px, py]: number[]) => { const qy = py + R; return [cx + px * c + qy * s, cy - px * s + qy * c]; }), w: st.w, layer: 0 });
  }
  for (const rr of [R - 0.0047, R + 0.0047]) { const p: number[][] = []; for (let k = 0; k <= 240; k++) { const a = k / 240 * Math.PI * 2; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } strokes.push({ p, w: 0.00018, layer: 0 }); }
  put(layout('roman, copperplate and hand: one stroke font, drawn for the workshop', { size: 0.0042, style: 'roman' }), 0.012, 0.012);
  return { strokes };
}

export function buildSheet(g: any, resolution = 4096) {
  return g.once('font_sheet', () => {
    const sheet = g.generate('font_sheet', { params: { w: SHEET.w, h: SHEET.h }, code: ({ params: p }) => ({
      P: [0, 0, 0, p.w, 0, 0, p.w, p.h, 0, 0, p.h, 0], polys: [[0, 1, 2, 3]],
      attribs: { uv: { type: 'f32x2', data: [0, 0, 1, 0, 1, 1, 0, 1] } },
    }) });
    const art = specimenArt();
    return g.op('clockwork:paint', 'font_specimen', sheet, { art, frame: { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0] }, resolution, spread: 0.0003 });
  });
}

export default graph('room-font', g => {
  const painted = buildSheet(g, 2048);
  g.assert('specimen_painted', painted, { expect: ['detail.paint.layers == 2', 'detail.paint.triangles == 2', 'detail.paint.coverage > 0.99', 'detail.paint.segments > 20000'], values: ['detail.paint.segments', 'detail.paint.coverage'] });
});

// node scenes/room_font.ts <out.png>: the specimen as ink (black, layer 0; iron-gall brown, layer 1) on paper
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()!)) {
  const { cooked } = await import('./lib/bake.ts');
  const { writeImage } = await import('daedala');
  const res = 4096, out = process.argv[2] ?? 'out/font_specimen.png';
  const { values } = await cooked('room-font-specimen', g => [buildSheet(g, res)]);
  const geo = values.get('font_specimen'), f = geo.fields.get('paint');
  const texel = SHEET.w / res, k = 0.0003 / texel;          // distance units per texel: crisp antialiased edges
  const cov = (d: number) => Math.min(1, Math.max(0, 0.5 + (d - 0.5) * k));
  const paper = [0.93, 0.89, 0.8], ink0 = [0.05, 0.045, 0.04], ink1 = [0.3, 0.17, 0.08];
  const ch = (c: number) => (at: any) => { const a = cov(at('d0')), b = cov(at('d1')); return paper[c] * (1 - a) * (1 - b) + ink0[c] * a + ink1[c] * b * (1 - a); };
  writeImage(f, { r: ch(0), g: ch(1), b: ch(2) }, out);
  console.log('wrote', out, geo.detail.paint);
  process.exit(0);
}
