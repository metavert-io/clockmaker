// The dial: a break-arch brass dial plate (its centre matted), drilled for the hands and the winding squares (boolean); an
// enamel chapter ring, seconds ring and name boss, their numerals, tracks and the maker's name painted through their uv
// (clockwork:paint: the artwork laid out flat on the dial and drawn into the unwrap, so it reads only if the unwrap is
// exact); four cast spandrels in the corners (overlapping primitives through a voxel remesh, an isotropic remesh and a
// chased surface); the hands, blued steel, pierced (boolean). In the movement's frame (z: the dial plate's front at 0.0375).
import { graph } from 'daedala';
import { DIAL } from './layout.ts';
import * as D from './movement-design.ts';
import { layout, roman } from '../plugins/clockwork/lib/font.js';

const { G, SG, E } = D as any;
export const DZ = DIAL.z - D.IN_CLOCK[2];                  // the dial plate's front face (0.0375)
const W = DIAL.width / 2, SQ = [DIAL.square[0] - DIAL.centre[1], DIAL.square[1] - DIAL.centre[1]], ARCH = { cy: DIAL.arch.cy - DIAL.centre[1], r: DIAL.arch.r };
export const SEC = [0, DIAL.seconds.cy - DIAL.centre[1]], BOSS = { c: [0, DIAL.name.cy - DIAL.centre[1]], r: 0.046 };
export const RING = { r0: DIAL.chapter.r0, r1: DIAL.chapter.r1, z: [DZ, DZ + 0.0013] };
export const HANDS = { hour: [DZ + 0.0026, DZ + 0.0032], minute: [DZ + 0.0044, DZ + 0.005], seconds: [DZ + 0.0016, DZ + 0.0021] };
export const MAKER = { name: 'Elias Wrenhaven', place: 'Larkspire' };
const sh = (g: any, name: string, shapes: any[]) => g.op('clockwork:shapes', name, [], { shapes });

/** The break-arch outline: the square part and the half circle of the arch above it. */
function dialOutline() {
  const out: number[][] = [[-W, SQ[0]], [W, SQ[0]], [W, SQ[1]]];
  // across the top of the square to the arch's foot, round the arch, back to the other foot
  out.push([ARCH.r, SQ[1]]);
  for (let i = 1; i < 48; i++) { const a = Math.PI * i / 48; out.push([ARCH.r * Math.cos(a), ARCH.cy + ARCH.r * Math.sin(a)]); }
  out.push([-ARCH.r, SQ[1]], [-W, SQ[1]]);
  return out;
}

// ---------------------------------------------------------------- the artwork painted on the enamel (metres, the dial's plane)
const rotP = ([x, y]: number[], a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const ringStroke = (r: number, w: number, c = [0, 0], n = 360) => ({ p: Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.sin(2 * Math.PI * i / n), c[1] + r * Math.cos(2 * Math.PI * i / n)]), w });
/** place strokes made upright at the origin at angle a (clockwise from twelve) at radius r about c, bases toward c */
const place = (strokes: any[], a: number, r: number, c = [0, 0], layer = 0) => strokes.map(s => ({ ...s, layer, p: s.p.map((p: number[]) => { const q = rotP(p, -a); return [c[0] + q[0] + r * Math.sin(a), c[1] + q[1] + r * Math.cos(a)]; }) }));
const centred = (strokes: any) => { const w = strokes.width ?? 0, h = strokes.height ?? 0; return strokes.map((s: any) => ({ ...s, p: s.p.map(([x, y]: number[]) => [x - w / 2, y - h * 0.5]) })); };
export function dialArt() {
  const strokes: any[] = [], fills: any[] = [];
  // the chapter ring: borders, the quarter-hour divisions inside, the minute track, the hours in Roman, the minutes in Arabic
  strokes.push(ringStroke(0.0952, 0.00042), ringStroke(0.0987, 0.0003), ringStroke(0.1182, 0.0003), ringStroke(0.1245, 0.0003), ringStroke(0.1362, 0.00048));
  for (let q = 0; q < 48; q++) { const a = 2 * Math.PI * q / 48; strokes.push({ p: [[0.0952 * Math.sin(a), 0.0952 * Math.cos(a)], [0.0987 * Math.sin(a), 0.0987 * Math.cos(a)]], w: 0.00026 }); }
  for (let m = 0; m < 60; m++) { const a = 2 * Math.PI * m / 60, w = m % 5 ? 0.00026 : 0.00055; strokes.push({ p: [[0.1182 * Math.sin(a), 0.1182 * Math.cos(a)], [0.1245 * Math.sin(a), 0.1245 * Math.cos(a)]], w }); }
  for (let h = 1; h <= 12; h++) strokes.push(...place(roman(h, { size: 0.0158, weight: 1.15, radius: 0.1083 }), 2 * Math.PI * h / 12, 0.1083));
  for (let m = 5; m <= 60; m += 5) strokes.push(...place(centred(layout(String(m), { size: 0.0052, style: 'roman', weight: 1.05 })), 2 * Math.PI * m / 60, 0.1303));
  // half-hour marks between the numerals: small lozenges
  for (let h = 0; h < 12; h++) { const a = 2 * Math.PI * (h + 0.5) / 12, c = [0.1083 * Math.sin(a), 0.1083 * Math.cos(a)], u = [Math.sin(a), Math.cos(a)], v = [Math.cos(a), -Math.sin(a)];
    fills.push({ poly: [[c[0] + u[0] * 0.0042, c[1] + u[1] * 0.0042], [c[0] + v[0] * 0.0013, c[1] + v[1] * 0.0013], [c[0] - u[0] * 0.0042, c[1] - u[1] * 0.0042], [c[0] - v[0] * 0.0013, c[1] - v[1] * 0.0013]], layer: 0 }); }
  // the seconds ring: borders, ticks, tens
  strokes.push(ringStroke(0.0195, 0.0003, SEC, 180), ringStroke(0.0248, 0.00026, SEC, 180), ringStroke(0.0302, 0.00038, SEC, 180));
  for (let s = 0; s < 60; s++) { const a = 2 * Math.PI * s / 60, r1 = s % 5 ? 0.0222 : 0.0207; strokes.push({ p: [[SEC[0] + r1 * Math.sin(a), SEC[1] + r1 * Math.cos(a)], [SEC[0] + 0.0248 * Math.sin(a), SEC[1] + 0.0248 * Math.cos(a)]], w: s % 5 ? 0.0002 : 0.00034 }); }
  for (let s = 10; s <= 60; s += 10) strokes.push(...place(centred(layout(String(s), { size: 0.0033, style: 'roman', weight: 1.0 })), 2 * Math.PI * s / 60, 0.0275, SEC));
  // the name boss: the maker in a copperplate hand, the town in Roman capitals, a fine border
  const name = centred(layout(MAKER.name, { size: 0.0072, style: 'copperplate', weight: 1.1 }));
  const town = centred(layout(MAKER.place, { size: 0.0052, style: 'roman', weight: 1.05, tracking: 0.12 }));
  for (const s of name) strokes.push({ ...s, p: s.p.map(([x, y]: number[]) => [BOSS.c[0] + x, BOSS.c[1] + 0.0055 + y]) });
  for (const s of town) strokes.push({ ...s, layer: 1, p: s.p.map(([x, y]: number[]) => [BOSS.c[0] + x, BOSS.c[1] - 0.011 + y]) });
  strokes.push(ringStroke(BOSS.r - 0.0024, 0.0003, BOSS.c, 240), ringStroke(BOSS.r - 0.0035, 0.00018, BOSS.c, 240));
  return { strokes: strokes.map(s => ({ layer: 0, ...s })), fills };
}

// ---------------------------------------------------------------- a cast spandrel: a winged cherub's head among scrolls and leaves
// Built in the corner's frame (the corner at the origin, the casting reaching along +x and +y, its diagonal the axis of
// symmetry), every piece overlapping the next, so the voxel remesh fuses them into one casting (at most 32 pieces).
function spandrelCode({ kit, params }: any) {
  const m = kit.mesh(), { ellipsoid, tube } = kit, P = params, S = Math.SQRT1_2;
  const diag = (t: number) => [t * S, t * S];
  // an ellipsoid turned in the dial's plane by `deg` (its long axis along x before turning), at (x, y, z)
  const ell = (c: number[], r: number[], deg: number, seg = 18, rings = 9) => { const e = ellipsoid([0, 0, 0], r, { seg, rings }); e.rot('z', deg); e.move(c[0], c[1], c[2]); m.add(e); };
  const H = diag(P.head);
  // the head: face, nose, two cheeks; three curls of hair toward the corner
  ell([H[0], H[1], 0.0016], [0.0102, 0.0112, 0.0044], 45, 26, 13);
  ell([H[0] + 0.0036, H[1] + 0.0036, 0.0049], [0.0019, 0.0016, 0.0013], 45, 12, 8);
  for (const s of [1, -1]) ell([H[0] + 0.0046 + s * 0.0035, H[1] + 0.0046 - s * 0.0035, 0.0038], [0.0026, 0.0024, 0.0017], 45, 12, 8);
  for (const k of [-1, 0, 1]) {
    const c = [H[0] - 0.0085 * S + k * 0.0055 * S, H[1] - 0.0085 * S - k * 0.0055 * S], pts: number[][] = [], rad: number[] = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, a = Math.PI * 1.7 * t + k, r = 0.0034 * (1 - t * 0.7); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0.0028 + 0.0008 * Math.sin(Math.PI * t)]); rad.push(0.0012 * (1 - t * 0.5)); }
    m.add(tube(pts, rad, { sides: 10 }));
  }
  for (const s of [1, -1]) {
    // a wing: four feathers fanning from behind the head toward the edge on its side
    for (let f = 0; f < 4; f++) {
      const ang = 45 + s * (34 + f * 13), len = 0.034 - f * 0.004, rad = ang * Math.PI / 180;
      ell([H[0] + Math.cos(rad) * len * 0.5, H[1] + Math.sin(rad) * len * 0.5, 0.0019 - f * 0.0002], [len * 0.55, 0.0047 - f * 0.0005, 0.0021], ang, 22, 10);
    }
    // a C-scroll from the wing's tip along the edge, curling into a volute; an S-scroll beyond it
    const along = s > 0 ? [1, 0] : [0, 1], perp = s > 0 ? [0, 1] : [1, 0];
    const scroll = (o: number[], len: number, turns: number, r0: number, thick: number, z0: number) => {
      const pts: number[][] = [], rad: number[] = [];
      for (let i = 0; i <= 30; i++) { const t = i / 30, a = Math.PI * 2 * turns * t, r = r0 * (1 - t * 0.8), base = len * t;
        pts.push([o[0] + along[0] * base + (along[0] * Math.cos(a) + perp[0] * Math.sin(a)) * r * t, o[1] + along[1] * base + (along[1] * Math.cos(a) + perp[1] * Math.sin(a)) * r * t, z0 + 0.0012 * Math.sin(Math.PI * t)]); rad.push(thick * (1 - t * 0.55)); }
      m.add(tube(pts, rad, { sides: 12 }));
    };
    const tip = [H[0] + along[0] * 0.022 + perp[0] * 0.004, H[1] + along[1] * 0.022 + perp[1] * 0.004];
    scroll(tip, 0.026, 1.15, 0.0105, 0.0021, 0.0016);
    scroll([tip[0] + along[0] * 0.03 - perp[0] * 0.006, tip[1] + along[1] * 0.03 - perp[1] * 0.006], 0.018, 0.9, 0.0075, 0.0016, 0.0013);
    // acanthus leaves over the scrolls' roots and along the edge
    ell([tip[0] + along[0] * 0.006, tip[1] + along[1] * 0.006, 0.0024], [0.0105, 0.0038, 0.0019], s > 0 ? 8 : 82);
    ell([tip[0] + along[0] * 0.033 - perp[0] * 0.003, tip[1] + along[1] * 0.033 - perp[1] * 0.003, 0.0019], [0.0085, 0.0031, 0.0016], s > 0 ? -12 : 102);
  }
  // a fan of ridges between the head and the corner (a shell), and a bud below the chin toward the ring
  for (let k = -2; k <= 2; k++) { const ang = 225 + k * 17, rad = ang * Math.PI / 180, c = [H[0] + Math.cos(rad) * 0.012, H[1] + Math.sin(rad) * 0.012]; ell([c[0], c[1], 0.0013], [0.0095, 0.0021, 0.0016], ang, 16, 8); }
  const B = diag(P.head + 0.017); ell([B[0], B[1], 0.0015], [0.0046, 0.0038, 0.0022], 45, 16, 9);
  return m;
}

export function buildDial(g: any) {
  return g.once('dial', () => {
    const parts: Record<string, any> = {};
    // ------------------------------------------------------------ the plate
    {
      const blank = sh(g, 'dial_plate_blank', [{ kind: 'prism', outline: dialOutline(), z: [DZ - 0.0016, DZ], part: 'dial_plate', mat: 'dial_brass' }]);
      const holes = sh(g, 'dial_plate_holes', [
        { kind: 'disc', r: 0.0046, n: 48, z: [DZ - 0.003, DZ + 0.001], part: 'dial_plate', mat: 'dial_brass' },
        { kind: 'disc', r: 0.0017, n: 32, c: SEC, z: [DZ - 0.003, DZ + 0.001], part: 'dial_plate', mat: 'dial_brass' },
        ...[G, SG].map((c: number[]) => ({ kind: 'disc', r: 0.0049, n: 48, c, z: [DZ - 0.003, DZ + 0.001], part: 'dial_plate', mat: 'dial_brass' })),
      ]);
      const cut = g.boolean('dial_plate_cut', [blank, holes], { operation: 'difference', polygons: true });
      const even = g.op('clockwork:case_name', 'dial_plate_named', g.remesh('dial_plate_even', cut, { edgeLength: 0.006, featureAngle: 40, iterations: 3, measure: false }), { set: { part: 'dial_plate', mat: 'dial_brass' } });
      const bev = g.bevel('dial_plate_bevel', even, { width: 0.0003, segments: 3, edges: 'angle > 60 && convex > 0', smoothAngle: 35 });
      parts.plate = g.uv('dial_plate_uv', bev, { resolution: 2048, padding: 4 });
    }
    // ------------------------------------------------------------ the enamel: chapter ring, seconds ring, name boss (one part, one atlas)
    {
      const E = (k: string, outer: any, inner: any) => g.boolean(`dial_enamel_${k}`, [sh(g, `dial_enamel_${k}_blank`, [{ ...outer, part: 'dial_enamel', mat: 'enamel' }]), sh(g, `dial_enamel_${k}_hole`, [{ ...inner, part: 'dial_enamel', mat: 'enamel' }])], { operation: 'difference', polygons: true });
      const chapter = E('chapter', { kind: 'disc', r: RING.r1, n: 360, z: RING.z }, { kind: 'disc', r: RING.r0, n: 360, z: [DZ - 0.001, DZ + 0.003] });
      const seconds = E('seconds', { kind: 'disc', r: 0.0305, n: 180, c: SEC, z: [DZ, DZ + 0.001] }, { kind: 'disc', r: 0.019, n: 120, c: SEC, z: [DZ - 0.001, DZ + 0.003] });
      const boss = sh(g, 'dial_enamel_boss', [{ kind: 'disc', r: BOSS.r, n: 240, c: BOSS.c, z: [DZ, DZ + 0.0012], part: 'dial_enamel', mat: 'enamel' }]);
      const cut = g.merge('dial_enamel_cut', [chapter, seconds, boss]);
      const even = g.op('clockwork:case_name', 'dial_enamel_named', g.remesh('dial_enamel_even', cut, { edgeLength: 0.003, featureAngle: 40, iterations: 3, measure: false }), { set: { part: 'dial_enamel', mat: 'enamel' } });
      const bev = g.bevel('dial_enamel_bevel', even, { width: 0.00035, segments: 4, edges: 'angle > 60 && convex > 0', smoothAngle: 35, profile: 0.5 });
      const uv = g.uv('dial_enamel_uv', bev, { resolution: 4096, padding: 6 });
      parts.enamel = uv;
      parts.paint = g.op('clockwork:paint', 'dial_paint', uv, { art: dialArt(), frame: { origin: [0, 0, 0], ex: [1, 0, 0], ey: [0, 1, 0] }, resolution: 4096, spread: 0.0006, facing: 0.999 });
      g.assert('dial_unwrap_clean', uv, { expect: ['detail.uv.pack.overlapTexels == 0'], values: ['detail.uv.charts', 'detail.uv.pack.efficiency', 'detail.uv.pack.overlap'] });
      // the numerals and the name read cleanly only if each enamel piece's face is one chart (no seam through the paint) laid
      // exactly: an affine map of the dial's plane to within a hundredth of a texel
      g.assert('dial_paint_through_exact_charts', parts.paint, { expect: ['detail.paint.mainCharts == 3', 'detail.paint.strayTexels < 0.01'], values: ['detail.paint.mainCharts', 'detail.paint.charts', 'detail.paint.chartAreas', 'detail.paint.strayTexels'] });
      g.assert('dial_paint_covers_the_front', parts.paint, { expect: ['detail.paint.coverage > 0.15', 'detail.paint.layers == 2'], values: ['detail.paint.coverage', 'detail.paint.segments', 'detail.paint.triangles'] });
    }
    // ------------------------------------------------------------ the spandrels: one cast, then a copy in each corner
    {
      const prims = g.generate('dial_spandrel_parts', { params: { head: 0.036 }, code: spandrelCode });
      const vox = g.remesh('dial_spandrel_voxel', prims, { mode: 'voxel', voxel: 0.00032, smooth: 4, iterations: 2 });
      const even = g.remesh('dial_spandrel_even', vox, { edgeLength: 0.00045, featureAngle: 70, iterations: 4 });
      const n0 = g.normal('dial_spandrel_n0', even, {});
      // the chaser's work: a matted ground of punch marks in the hollows, the relief's tops left smoother; sharpened rims
      const chased = g.wrangle('dial_spandrel_chased', n0, { reads: ['P', 'N'], writes: { P: 'f32x3' }, code: ({ n, P, N, noise }: any) => {
        for (let i = 0; i < n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], low = Math.max(0, 1 - z / 0.0026);
          const punch = (noise(x * 5200, y * 5200, z * 5200) - 0.5) * 0.000045 * low, swell = (noise(x * 700 + 3, y * 700, z * 700) - 0.5) * 0.00012;
          const d = punch + swell; P[i * 3] += N[i * 3] * d; P[i * 3 + 1] += N[i * 3 + 1] * d; P[i * 3 + 2] += N[i * 3 + 2] * d;
        }
      } });
      // flat at the back where it sits on the plate (a boolean with a slab), in the corner's frame (the corner at the origin)
      const slab = sh(g, 'dial_spandrel_slab', [{ kind: 'prism', outline: [[-0.01, -0.01], [0.13, -0.01], [0.13, 0.13], [-0.01, 0.13]], z: [0.00005, 0.02] }]);
      const flat = g.boolean('dial_spandrel_flat', [g.normal('dial_spandrel_n1', chased, {}), slab], { operation: 'intersection' });
      g.assert('spandrel_closed_casting', flat, { expect: ['mesh.openEdges == 0'], values: ['detail.boolean.volume', 'prims'] });
      const copies = [[-W, SQ[0], 0], [W, SQ[0], 90], [W, SQ[1], 180], [-W, SQ[1], 270]].map(([x, y, r], i) => g.transform(`dial_spandrel_${i}`, flat, { rotate: [0, 0, r], translate: [x, y, DZ - 0.00005] }));
      const all = g.op('clockwork:case_name', 'dial_spandrels_named', g.merge('dial_spandrels_all', copies), { set: { part: 'dial_spandrels', mat: 'gilt' } });
      const vn = g.bevel('dial_spandrels_vn', all, { edges: 'angle > 179', width: 0.0001, smoothAngle: 55 });
      parts.spandrels = g.uv('dial_spandrels_uv', vn, { resolution: 2048, padding: 2, curvature: 1.2 });
    }
    // ------------------------------------------------------------ the hands (blued steel, pierced)
    {
      const ring = (c: number[], r: number, n = 40) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * i / n), c[1] + r * Math.sin(2 * Math.PI * i / n)]);
      const taper = (y0: number, y1: number, w0: number, w1: number) => [[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]];
      const lozenge = (cy: number, h: number, w: number) => [[0, cy - h], [w, cy], [0, cy + h], [-w, cy]];
      const hand = (name: string, z: number[], pieces: number[][][], holes: number[][][], c = [0, 0]) => {
        const ins = pieces.map((o, i) => sh(g, `${name}_p${i}`, [{ kind: 'prism', outline: o.map(([x, y]) => [c[0] + x, c[1] + y]), z, part: name, mat: 'steel_blued' }]));
        let x = g.boolean(`${name}_union`, ins, { operation: 'union', polygons: true });
        if (holes.length) x = g.boolean(`${name}_pierced`, [x, sh(g, `${name}_holes`, holes.map(o => ({ kind: 'prism', outline: o.map(([x, y]) => [c[0] + x, c[1] + y]), z: [z[0] - 0.001, z[1] + 0.001], part: name, mat: 'steel_blued' })))], { operation: 'difference', polygons: true });
        const bev = g.bevel(`${name}_bevel`, x, { width: 0.00009, segments: 2, edges: 'angle > 60 && convex > 0', smoothAngle: 35 });
        return g.uv(`${name}_uv`, bev, { resolution: 1024, padding: 2 });
      };
      // the hour hand: a boss, a tapering stem, a pierced heart of scrolls (an open lozenge with two side eyes), a spade tip
      parts.hour = hand('dial_hand_hour', HANDS.hour,
        [ring([0, 0], 0.0058), taper(-0.014, 0.05, 0.0018, 0.0012), lozenge(0.058, 0.014, 0.0085), ring([-0.0048, 0.058], 0.0042), ring([0.0048, 0.058], 0.0042), lozenge(0.08, 0.0085, 0.0034), ring([0, -0.017], 0.0042)],
        [lozenge(0.058, 0.0098, 0.0049), ring([-0.0058, 0.058], 0.002, 24), ring([0.0058, 0.058], 0.002, 24), ring([0, 0.0805], 0.0012, 20), ring([0, -0.017], 0.0023, 28), ring([0, 0], 0.0032, 32)]);
      // the minute hand: long and slender, a small pierced loop a quarter way out, a fine point; a domed collet over its boss
      parts.minute = hand('dial_hand_minute', HANDS.minute,
        [ring([0, 0], 0.005), taper(-0.02, 0.034, 0.0013, 0.0009), ring([0, 0.036], 0.0036), taper(0.036, 0.1235, 0.0008, 0.00012), ring([0, -0.022], 0.0034)],
        [ring([0, 0.036], 0.0021, 28), ring([0, -0.022], 0.0019, 24), ring([0, 0], 0.0018, 24)]);
      parts.seconds = hand('dial_hand_seconds', HANDS.seconds,
        [ring([0, 0], 0.0022), taper(-0.009, 0.0262, 0.0005, 0.00012), ring([0, -0.0095], 0.0023)], [ring([0, -0.0095], 0.0011, 20)], SEC);
      // collets: the domed nut on the minute hand, the seconds hand's collet
      parts.collets = g.uv('dial_collets_uv', g.bevel('dial_collets_bevel', sh(g, 'dial_collets', [
        { kind: 'lathe', n: 40, part: 'dial_hand_minute', mat: 'brass', profile: [[0.0012, HANDS.minute[1]], [0.0031, HANDS.minute[1]], [0.0031, HANDS.minute[1] + 0.0006], [0.0024, HANDS.minute[1] + 0.0013], [0.0012, HANDS.minute[1] + 0.0017]] },
        { kind: 'lathe', n: 28, part: 'dial_hand_seconds', mat: 'brass', c: SEC, profile: [[0.0006, HANDS.seconds[1]], [0.0014, HANDS.seconds[1]], [0.0014, HANDS.seconds[1] + 0.0008], [0.0008, HANDS.seconds[1] + 0.0011]] },
      ]), { width: 0.00008, segments: 2, edges: 'angle > 60 && convex > 0' }), { resolution: 512, padding: 2 });
    }
    return parts;
  });
}

export default graph('dial', g => {
  const p = buildDial(g);
  g.output(...Object.values(p));
});
