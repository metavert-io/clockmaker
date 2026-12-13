// Bake step "dial": the dial, its enamel and spandrels, and the hands as glTF (web/public/data/dial.glb, in the movement's
// frame: the page hangs it on the clock's movement), and the enamel's paint atlas (tex/dial/paint.png: r the black ink, g
// the red, as signed distances; no data in alpha).
import { join } from 'node:path';
import { writeImage } from 'daedala';
import { cooked, writePart, DATA, TEX } from './lib/bake.ts';
import { buildDial, SEC, MAKER } from './dial.ts';

export async function bake() {
  const nodes = { dial_hand_hour: { translation: [0, 0, 0] }, dial_hand_minute: { translation: [0, 0, 0] }, dial_hand_seconds: { translation: [SEC[0], SEC[1], 0] } };
  const { values, graph } = await cooked('bake-dial', g => {
    const p = buildDial(g);
    const all = g.merge('dial_all', [p.plate, p.enamel, p.spandrels, p.hour, p.minute, p.seconds, p.collets]);
    const ao = g.occlusion('dial_ao', [g.normal('dial_all_n', all, {})], { rays: 48, distance: 0.02, bias: 0.00005 });
    return [g.export('dial_glb', ao, { file: join(DATA, 'dial.glb'), parts: 'part', material: 'mat', attributes: ['ao'], nodes }), p.paint];
  });
  const paint = [...values.values()].find((v: any) => v.detail?.paint);
  const file = join(TEX, 'dial', 'paint.png');
  const r = writeImage(paint, { r: 'd0', g: 'd1', b: 'mask', a: 1 }, file);
  console.log(`  dial paint: ${r.width} x ${r.height}, ${(r.bytes / 1e6).toFixed(1)} MB; coverage ${paint.detail.paint.coverage}`);
  const exp = [...values.values()].find((v: any) => v.detail?.export)?.detail.export;
  if (exp) console.log(`  dial.glb: ${(exp.bytes / 1e6).toFixed(1)} MB (${exp.nodes.filter((x: any) => x.kind === 'part').map((x: any) => `${x.name} ${x.triangles}`).join(', ')})`);
  writePart('dial', {
    models: [{ file: 'dial.glb', parent: 'movement' }],
    textures: { dial_paint: { file: 'tex/dial/paint.png', srgb: false, spread: 0.0006 } },
    info: {
      dial_plate: { label: 'Dial', kind: 'Brass, break-arch, 12 inch', rows: [['Maker', `${MAKER.name}, ${MAKER.place}`]], text: 'The centre matted, drilled for the hands and the two winding squares (going on the right, striking on the left).', explode: [0, 0, 0.11] },
      dial_enamel: { label: 'Chapter ring, seconds ring and name boss', kind: 'Enamel', rows: [['Numerals', 'Roman hours (IIII for four), Arabic minutes']], text: 'Painted through the enamel\'s unwrap: the numerals line up only if the uv is exact.', explode: [0, 0, 0.118] },
      dial_spandrels: { label: 'Spandrels', kind: 'Cast and chased brass, gilt', rows: [], text: 'Winged heads among scrolls and leaves: cast from overlapping shapes through a voxel remesh, evened, then chased.', explode: [0, 0, 0.126] },
      dial_hand_hour: { label: 'Hour hand', kind: 'Blued steel, pierced', rows: [['Turns', 'once in twelve hours']], text: 'Rides on the hour wheel\'s pipe.', explode: [0, 0, 0.15] },
      dial_hand_minute: { label: 'Minute hand', kind: 'Blued steel', rows: [['Turns', 'once an hour']], text: 'On the cannon pinion\'s square, held by its collet.', explode: [0, 0, 0.165] },
      dial_hand_seconds: { label: 'Seconds hand', kind: 'Blued steel', rows: [['Turns', 'once a minute']], text: 'On the escape wheel\'s arbor: it shows the recoil at every beat.', explode: [0, 0, 0.14] },
    },
  }, graph);
}
