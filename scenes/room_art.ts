// The clockmaker's papers: what is drawn and written on each sheet, as clockwork:paint art in the sheet's own metres (origin at
// its bottom-left corner, x along its width, y up its height). Layers: 0 black ink, 1 red ink (centre and dimension lines),
// 2 pencil, 3 a brass-yellow wash (watercolour on the drawn wheels). Text in the workshop's own stroke font.
//
//   train   the going train in plan (great wheel 96 / centre pinion 8, centre wheel 60 / third pinion 8, third wheel 56 /
//           escape pinion 7, escape wheel 30), full size, with crossings, arbors and centre distances; the train between its
//           plates in elevation; a title block
//   calc    the train worked out in the clockmaker's hand: 96 / 8 = 12, 60 x 56 / (8 x 7) = 60, beats, the seconds pendulum,
//           the motion work
//   escape  the anchor escapement: the escape wheel's 30 teeth, the anchor and its pallets, the pallet circle, the angles
//   dial    a 12 inch dial set out: the chapter ring's circles, some numerals inked and the rest in pencil, the minute ring
import { layout, roman } from '../plugins/clockwork/lib/font.js';

type Pt = [number, number];
export type Art = { strokes: any[], fills: any[] };

export const SHEETS = {
  train: { w: 0.32, h: 0.225 },
  calc: { w: 0.17, h: 0.22 },
  escape: { w: 0.25, h: 0.19 },
  dial: { w: 0.22, h: 0.22 },
};

// ------------------------------------------------------------------ drawing helpers
const INK = 0, RED = 1, PENCIL = 2, WASH = 3;
const W_INK = 0.00022, W_FINE = 0.00014, W_RED = 0.00016, W_PEN = 0.0002;
function art(): Art { return { strokes: [], fills: [] }; }
const rot = ([x, y]: Pt, a: number): Pt => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
function line(A: Art, p: Pt[], w = W_INK, layer = INK, closed = false) { A.strokes.push({ p, w, layer, closed }); }
function circlePts(c: Pt, r: number, n = 0, a0 = 0, a1 = Math.PI * 2): Pt[] {
  const k = n || Math.max(24, Math.ceil(Math.abs(a1 - a0) * r / 0.0006));
  return Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Pt; });
}
function circle(A: Art, c: Pt, r: number, w = W_INK, layer = INK) { line(A, circlePts(c, r), w, layer); }
/** A polyline drawn as dashes: pattern [dash, gap, dash, gap...] in metres (a centre line: long, gap, dot, gap). */
function dashed(A: Art, p: Pt[], pattern: number[], w = W_RED, layer = RED) {
  let k = 0, left = pattern[0], on = true, cur: Pt[] = [p[0]];
  for (let i = 0; i + 1 < p.length; i++) {
    let a = p[i]; const b = p[i + 1]; let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (seg > 1e-9) {
      const t = Math.min(left, seg), f = t / seg, q: Pt = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      if (on) cur.push(q);
      seg -= t; left -= t; a = q;
      if (left <= 1e-9) {
        if (on && cur.length > 1) line(A, cur, w, layer);
        on = !on; k = (k + 1) % pattern.length; left = pattern[k]; cur = [q];
      }
    }
  }
  if (on && cur.length > 1) line(A, cur, w, layer);
}
const CENTRE = [0.006, 0.0012, 0.0007, 0.0012];
function text(A: Art, s: string, at: Pt, o: any = {}, layer = INK, angle = 0) {
  const t = layout(s, o);
  for (const st of t) A.strokes.push({ p: st.p.map((q: Pt) => add(rot(q, angle), at)), w: st.w, layer });
  return t;
}
function arrowHead(A: Art, tip: Pt, dir: Pt, len = 0.0018, half = 0.0004, layer = RED) {
  const l = Math.hypot(dir[0], dir[1]), d: Pt = [dir[0] / l, dir[1] / l], n: Pt = [-d[1], d[0]];
  A.fills.push({ poly: [tip, [tip[0] - d[0] * len + n[0] * half, tip[1] - d[1] * len + n[1] * half], [tip[0] - d[0] * len - n[0] * half, tip[1] - d[1] * len - n[1] * half]], layer });
}
/** A dimension between a and b: the line with arrows, offset by `off` (perpendicular), with its figure. */
function dimension(A: Art, a: Pt, b: Pt, off: number, label: string, size = 0.0026) {
  const d: Pt = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]), n: Pt = [-d[1] / l, d[0] / l];
  const a2: Pt = [a[0] + n[0] * off, a[1] + n[1] * off], b2: Pt = [b[0] + n[0] * off, b[1] + n[1] * off];
  line(A, [[a[0] + n[0] * off * 0.15, a[1] + n[1] * off * 0.15], [a[0] + n[0] * (off + Math.sign(off) * 0.0015), a[1] + n[1] * (off + Math.sign(off) * 0.0015)]], W_FINE * 0.8, RED);
  line(A, [[b[0] + n[0] * off * 0.15, b[1] + n[1] * off * 0.15], [b[0] + n[0] * (off + Math.sign(off) * 0.0015), b[1] + n[1] * (off + Math.sign(off) * 0.0015)]], W_FINE * 0.8, RED);
  line(A, [a2, b2], W_FINE, RED);
  arrowHead(A, a2, [-d[0], -d[1]]); arrowHead(A, b2, d);
  let ang = Math.atan2(d[1], d[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  const t = layout(label, { size, style: 'hand', seed: label.length * 7 + 3, align: 'center' });
  const mid: Pt = [(a2[0] + b2[0]) / 2 + n[0] * 0.0012 * Math.sign(off), (a2[1] + b2[1]) / 2 + n[1] * 0.0012 * Math.sign(off)];
  for (const st of t) A.strokes.push({ p: st.p.map((q: Pt) => add(rot(q, ang), mid)), w: st.w, layer: INK });
}

/** A cycloidal clock wheel's (or pinion's) outline: radial flanks below the pitch circle, ogival addenda, root arcs. */
export function toothOutline(N: number, m: number, { add: ha = 1.38, ded = 1.6, thick = 0.46, round = 0.8, phase = 0 } = {}): Pt[] {
  const R = m * N / 2, ra = R + ha * m, rf = R - ded * m, a = thick * Math.PI / N, pts: Pt[] = [], pitch = 2 * Math.PI / N;
  const P = (r: number, t: number): Pt => [r * Math.cos(t), r * Math.sin(t)];
  for (let k = 0; k < N; k++) {
    const c = phase + k * pitch;
    // root arc from the last tooth to this one, then up the flank, over the tip, down the other flank
    const r0 = c - pitch + a, r1 = c - a;
    const nr = Math.max(2, Math.ceil((r1 - r0) * rf / 0.0003));
    for (let i = 0; i <= nr; i++) { const t = r0 + (r1 - r0) * i / nr; pts.push(P(rf, t)); }
    pts.push(P(R, c - a));
    const ns = 10;
    for (let i = 1; i <= ns; i++) {
      const t = i / ns, u = 1 - t;          // quadratic Bezier from the flank's top to the tip, its control on the flank's line
      const p0 = P(R, c - a), p1 = P(R + ha * m * round, c - a * 0.92), p2 = P(ra, c);
      pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
    for (let i = ns - 1; i >= 0; i--) {
      const t = i / ns, u = 1 - t;
      const p0 = P(R, c + a), p1 = P(R + ha * m * round, c + a * 0.92), p2 = P(ra, c);
      pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    }
  }
  pts.push(pts[0]);
  return pts;
}
/** A recoil escape wheel's teeth: sharp tips leaning forward, curved backs. */
export function escapeOutline(N: number, ra: number, depth: number, phase = 0): Pt[] {
  const pts: Pt[] = [], pitch = 2 * Math.PI / N, rf = ra - depth;
  for (let k = 0; k < N; k++) {
    const c = phase + k * pitch;
    pts.push([ra * Math.cos(c), ra * Math.sin(c)]);                                      // the tip
    const rootA = c + pitch * 0.08;                                                       // the front face drops to the root
    pts.push([rf * Math.cos(rootA), rf * Math.sin(rootA)]);
    for (let i = 1; i < 8; i++) {                                                          // the back rises, a little convex, to the next tip
      const t = i / 8, ang = rootA + (pitch * 0.9 - pitch * 0.08) * t, r = rf + depth * (1 - (1 - t) ** 1.5);
      pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
    }
  }
  pts.push(pts[0]);
  return pts;
}
const at = (pts: Pt[], c: Pt, s = 1): Pt[] => pts.map(([x, y]) => [c[0] + x * s, c[1] + y * s]);

/** A wheel drawn: teeth (ink), pitch circle (red centre line), crossings (ink outlines), arbor hole, wash over the brass. */
function wheel(A: Art, c: Pt, N: number, m: number, { spokes = 4, hub = 0.0045, rim = 0.0028, phase = 0.1, arbor = 0.0011, wash = true } = {}) {
  const outline = at(toothOutline(N, m, { phase }), c), R = m * N / 2, rf = R - 1.6 * m, ri = rf - rim;
  line(A, outline, W_INK, INK);
  dashed(A, circlePts(c, R), CENTRE, W_RED * 0.8);
  const holes: Pt[][] = [];
  if (spokes > 0) {
    const sw = Math.max(0.0012, R * 0.075);
    for (let s = 0; s < spokes; s++) {
      const a0 = phase + 0.4 + s * 2 * Math.PI / spokes, a1 = a0 + 2 * Math.PI / spokes;
      const da = sw / 2 / ri, dh = sw / 2 / hub;
      const win: Pt[] = [...circlePts(c, ri, 0, a0 + da, a1 - da), ...circlePts(c, hub, 0, a1 - dh, a0 + dh)];
      line(A, win, W_FINE * 1.2, INK, true);
      holes.push(win);
    }
  }
  circle(A, c, arbor, W_FINE, INK);
  holes.push(circlePts(c, arbor, 24));
  if (wash) A.fills.push({ poly: outline.slice(0, -1), holes, layer: WASH });
  // the centre: crossed red lines
  dashed(A, [[c[0] - R - 0.003, c[1]], [c[0] + R + 0.003, c[1]]], CENTRE, W_RED * 0.7);
  dashed(A, [[c[0], c[1] - R - 0.003], [c[0], c[1] + R + 0.003]], CENTRE, W_RED * 0.7);
}
function pinion(A: Art, c: Pt, N: number, m: number, phase = 0) {
  const o = at(toothOutline(N, m, { add: 0.95, ded: 1.7, thick: 0.38, round: 1.0, phase }), c);
  line(A, o, W_INK * 0.9, INK);
  A.fills.push({ poly: o.slice(0, -1), holes: [circlePts(c, 0.0011, 20)], layer: WASH });
}

// ------------------------------------------------------------------ the going train
export const TRAIN = [
  { name: 'great wheel', N: 96, m: 0.00068, pinion: null },
  { name: 'centre wheel', N: 60, m: 0.00084, pinion: { N: 8, m: 0.00068 } },
  { name: 'third wheel', N: 56, m: 0.00078, pinion: { N: 8, m: 0.00084 } },
  { name: 'escape wheel', N: 30, m: 0.0013, pinion: { N: 7, m: 0.00078 } },
];
export function trainArt(): Art {
  const A = art(), S = SHEETS.train;
  // border lines and title block
  line(A, [[0.008, 0.008], [S.w - 0.008, 0.008], [S.w - 0.008, S.h - 0.008], [0.008, S.h - 0.008]], W_INK * 1.6, INK, true);
  line(A, [[0.0095, 0.0095], [S.w - 0.0095, 0.0095], [S.w - 0.0095, S.h - 0.0095], [0.0095, S.h - 0.0095]], W_FINE, INK, true);
  const tb = [S.w - 0.098, 0.0095, S.w - 0.0095, 0.046];
  line(A, [[tb[0], tb[1]], [tb[0], tb[3]], [tb[2], tb[3]]], W_INK, INK);
  line(A, [[tb[0], 0.031], [tb[2], 0.031]], W_FINE, INK);
  text(A, 'GOING TRAIN', [(tb[0] + tb[2]) / 2, 0.0355], { size: 0.0048, align: 'center', weight: 1.05 });
  text(A, 'eight day longcase', [(tb[0] + tb[2]) / 2, 0.0225], { size: 0.0042, style: 'copperplate', align: 'center' });
  text(A, 'FULL SIZE', [tb[0] + 0.004, 0.0135], { size: 0.0024 });
  text(A, 'Larkspire, 1784', [tb[2] - 0.004, 0.0135], { size: 0.0032, style: 'hand', seed: 21, align: 'right' });
  // the train in plan: arbors along a gentle zigzag, each centre distance the pitch radii of wheel and pinion
  const centres: Pt[] = [[0.058, 0.118]], dirs = [0.42, -0.62, 0.95];
  for (let i = 1; i < TRAIN.length; i++) {
    const w = TRAIN[i - 1], p = TRAIN[i].pinion!, cd = w.m * w.N / 2 + p.m * p.N / 2;
    const prev = centres[i - 1]; centres.push([prev[0] + cd * Math.cos(dirs[i - 1]), prev[1] + cd * Math.sin(dirs[i - 1])]);
  }
  TRAIN.forEach((t, i) => {
    const c = centres[i];
    if (t.name === 'escape wheel') {
      const o = at(escapeOutline(30, 0.021, 0.0042, 0.2), c);
      line(A, o, W_INK, INK);
      const holes: Pt[][] = [];
      for (let s = 0; s < 4; s++) { const a0 = 0.5 + s * Math.PI / 2, a1 = a0 + Math.PI / 2, ri = 0.0145, hub = 0.0036, da = 0.0011 / ri, dh = 0.0011 / hub; const win: Pt[] = [...circlePts(c, ri, 0, a0 + da, a1 - da), ...circlePts(c, hub, 0, a1 - dh, a0 + dh)]; line(A, win, W_FINE * 1.2, INK, true); holes.push(win); }
      A.fills.push({ poly: o.slice(0, -1), holes: [...holes, circlePts(c, 0.0011, 20)], layer: WASH });
      circle(A, c, 0.0011, W_FINE, INK);
      dashed(A, circlePts(c, 0.0195), CENTRE, W_RED * 0.8);
      dashed(A, [[c[0] - 0.025, c[1]], [c[0] + 0.025, c[1]]], CENTRE, W_RED * 0.7);
      dashed(A, [[c[0], c[1] - 0.025], [c[0], c[1] + 0.025]], CENTRE, W_RED * 0.7);
    } else wheel(A, c, t.N, t.m, { spokes: 4, phase: 0.13 * i, hub: t.N > 70 ? 0.0065 : 0.005 });
    if (t.pinion) pinion(A, c, t.pinion.N, t.pinion.m, 0.2 * i);
    // labels
    const lab = `${t.name[0].toUpperCase()}${t.name.slice(1)}  ${t.N}`;
    const off: Pt = i === 0 ? [-0.01, -0.043] : i === 1 ? [0.0, 0.034] : i === 2 ? [0.004, -0.031] : [-0.004, 0.028];
    text(A, lab, add(c, off), { size: 0.0034, style: 'hand', seed: 30 + i, align: 'center' });
    if (t.pinion) text(A, `pinion ${t.pinion.N}`, add(c, [off[0], off[1] - Math.sign(off[1]) * 0.0048]), { size: 0.0028, style: 'hand', seed: 40 + i, align: 'center' });
  });
  // centre distances
  for (let i = 1; i < centres.length; i++) {
    const a = centres[i - 1], b = centres[i], cd = Math.hypot(b[0] - a[0], b[1] - a[1]);
    dashed(A, [a, b], CENTRE, W_RED * 0.6);
    dimension(A, a, b, i % 2 ? 0.0075 : -0.0075, `${(cd * 1000).toFixed(1)}`, 0.0026);
  }
  // the elevation: the plates, the arbors between them, the wheels and pinions edge on
  const ex = 0.2, ey0 = 0.065, plateGap = 0.057, py: Pt = [ey0, ey0 + plateGap], arb = [0.2, 0.226, 0.25, 0.272];
  for (const y of [py[0] - 0.0016, py[1]]) line(A, [[0.168, y], [0.30, y], [0.30, y + 0.0032], [0.168, y + 0.0032]], W_INK, INK, true);
  A.fills.push({ poly: [[0.168, py[0] - 0.0016], [0.30, py[0] - 0.0016], [0.30, py[0] + 0.0016], [0.168, py[0] + 0.0016]], layer: WASH });
  A.fills.push({ poly: [[0.168, py[1]], [0.30, py[1]], [0.30, py[1] + 0.0032], [0.168, py[1] + 0.0032]], layer: WASH });
  const wheelAt = [0.012, 0.03, 0.022, 0.04], radii = [0.0326, 0.0252, 0.0218, 0.021];
  arb.forEach((x, i) => {
    const X = ex + (x - 0.2) * 1.0 + (i === 0 ? -0.018 : 0) + 0.0;
    line(A, [[X, py[0] - 0.0016], [X, py[1] + 0.0032 + 0.003]], W_INK * 1.1, INK);
    dashed(A, [[X, py[0] - 0.006], [X, py[1] + 0.012]], CENTRE, W_RED * 0.6);
    const y = py[0] + wheelAt[i], r = Math.min(radii[i], 0.03) * 0.42;
    line(A, [[X - r, y], [X + r, y], [X + r, y + 0.0012], [X - r, y + 0.0012]], W_INK, INK, true);
    A.fills.push({ poly: [[X - r, y], [X + r, y], [X + r, y + 0.0012], [X - r, y + 0.0012]], layer: WASH });
    if (i > 0) line(A, [[X - 0.0016, y - 0.007], [X + 0.0016, y - 0.007], [X + 0.0016, y - 0.0005], [X - 0.0016, y - 0.0005]], W_FINE, INK, true);
  });
  text(A, 'Elevation, between the plates', [0.234, 0.052], { size: 0.0028, style: 'hand', seed: 50, align: 'center' });
  text(A, 'Plan', [0.03, 0.205], { size: 0.0036, style: 'copperplate' });
  // pencil: construction lines and a note in the margin
  line(A, [[0.02, 0.125], [0.31, 0.125]], W_PEN * 0.7, PENCIL);
  line(A, [[0.06, 0.02], [0.06, 0.215]], W_PEN * 0.7, PENCIL);
  text(A, 'check depth of escape', [0.2, 0.19], { size: 0.0028, style: 'hand', seed: 61 }, PENCIL, 0.03);
  text(A, 'pinions of 8 cut from steel rod', [0.2, 0.183], { size: 0.0026, style: 'hand', seed: 62 }, PENCIL, 0.02);
  return A;
}

// ------------------------------------------------------------------ the calculations, in the clockmaker's hand
export function calcArt(): Art {
  const A = art(), S = SHEETS.calc, x0 = 0.013, sz = 0.0047;
  let y = S.h - 0.022, seed = 100;
  const row = (s: string, dx = 0, size = sz, layer = INK, lead = 1) => { const t = text(A, s, [x0 + dx, y], { size, style: 'hand', seed: seed++ }, layer, -0.004 + 0.006 * Math.sin(seed)); y -= size * 2.05 * lead; return t; };
  const head = row('Going train', 0.012, 0.0056);
  line(A, [[x0 + 0.011, y + 0.0098], [x0 + 0.011 + head.width + 0.002, y + 0.0101]], W_INK * 1.2, INK);
  row('Great wheel 96 to centre pinion 8');
  row('96 / 8 = 12   (12 hours a turn)', 0.01);
  y -= 0.002;
  row('Centre wheel 60 to third pinion 8,');
  row('third wheel 56 to escape pinion 7:');
  const wrong = row('60 x 56 / (8 x 7) = 3360 / 56', 0.01);
  row('= 60 escape turns an hour', 0.03);
  void wrong;
  y -= 0.002;
  row('Escape wheel 30 teeth, 2 beats a tooth');
  row('30 x 2 = 60 beats a minute', 0.01);
  // a slip, struck through and put right
  const slip = row('1 beat = 0.5 s', 0.01);
  line(A, [[x0 + 0.009, y + sz * 2.05 + 0.0017], [x0 + 0.011 + slip.width, y + sz * 2.05 + 0.0021]], W_INK, INK);
  text(A, '1 s', [x0 + 0.016 + slip.width, y + sz * 2.05], { size: sz, style: 'hand', seed: 300 });
  y -= 0.002;
  row('Seconds pendulum   L = g / π²');
  row('= 9.81 / 9.87 = 0.994 m  (39.14 in)', 0.01);
  y -= 0.002;
  row('Motion work 30 : 30 and 6 : 72');
  row('(30 / 30) x (72 / 6) = 12 : 1', 0.01);
  // pencil: the pendulum sketched in the margin, its length marked
  const px = S.w - 0.022, top = 0.072, bob = 0.028;
  line(A, [[px - 0.006, top + 0.002], [px + 0.006, top + 0.002]], W_PEN, PENCIL);
  line(A, [[px, top], [px, bob + 0.004]], W_PEN, PENCIL);
  line(A, circlePts([px, bob], 0.004), W_PEN, PENCIL);
  line(A, [[px + 0.0085, top], [px + 0.0085, bob]], W_PEN * 0.7, PENCIL);
  text(A, 'L', [px + 0.011, (top + bob) / 2], { size: 0.0036, style: 'hand', seed: 400 }, PENCIL);
  // pencil arithmetic in the corner: 39.14 x 25.4
  text(A, '39.14', [0.016, 0.034], { size: 0.0036, style: 'hand', seed: 410 }, PENCIL);
  text(A, 'x 25.4', [0.013, 0.027], { size: 0.0036, style: 'hand', seed: 411 }, PENCIL);
  line(A, [[0.012, 0.0245], [0.034, 0.0245]], W_PEN * 0.8, PENCIL);
  text(A, '994.2', [0.016, 0.018], { size: 0.0036, style: 'hand', seed: 412 }, PENCIL);
  // a ring left by the oil can's foot (the wash layer: a faint stain)
  const ring = circlePts([0.112, 0.036], 0.017, 90), inner = circlePts([0.112, 0.036], 0.0158, 90);
  A.fills.push({ poly: ring.slice(0, -1), holes: [inner.slice(0, -1)], layer: WASH });
  return A;
}

// ------------------------------------------------------------------ the anchor escapement
export function escapeArt(): Art {
  const A = art(), S = SHEETS.escape, c: Pt = [0.105, 0.072], ra = 0.042;
  const o = at(escapeOutline(30, ra, 0.0062, -0.05), c);
  line(A, o, W_INK, INK);
  const holes: Pt[][] = [];
  for (let s = 0; s < 4; s++) { const a0 = 0.3 + s * Math.PI / 2, a1 = a0 + Math.PI / 2, ri = 0.029, hub = 0.0065, da = 0.0019 / ri, dh = 0.0019 / hub; const win: Pt[] = [...circlePts(c, ri, 0, a0 + da, a1 - da), ...circlePts(c, hub, 0, a1 - dh, a0 + dh)]; line(A, win, W_FINE * 1.3, INK, true); holes.push(win); }
  A.fills.push({ poly: o.slice(0, -1), holes, layer: WASH });
  circle(A, c, 0.0016, W_FINE, INK);
  // the anchor: its arbor above the wheel at the distance that spans 7 1/2 teeth, the pallets on the wheel's circle
  const span = 7.5 * 2 * Math.PI / 30, half = span / 2, d = ra / Math.cos(half), ac: Pt = [c[0], c[1] + d];
  dashed(A, [c, ac], CENTRE, W_RED);
  for (const s of [-1, 1]) { const t: Pt = [c[0] + ra * Math.sin(s * half), c[1] + ra * Math.cos(s * half)]; dashed(A, [ac, t], CENTRE, W_RED * 0.8); }
  dashed(A, circlePts(ac, ra * Math.tan(half), 0, -Math.PI / 2 - half * 1.25, -Math.PI / 2 + half * 1.25), CENTRE, W_RED * 0.8);
  const arm = (s: number): Pt[] => {
    const a = -Math.PI / 2 + s * half, r0 = ra * Math.tan(half);
    const tip: Pt = [ac[0] + (r0 + 0.004) * Math.cos(a), ac[1] + (r0 + 0.004) * Math.sin(a)], root: Pt = [ac[0] + 0.007 * Math.cos(a + s * 0.5), ac[1] + 0.007 * Math.sin(a + s * 0.5)];
    return [root, [ac[0] + (r0 * 0.6) * Math.cos(a + s * 0.12), ac[1] + (r0 * 0.6) * Math.sin(a + s * 0.12)], tip];
  };
  const L = arm(-1), R = arm(1);
  const anchor: Pt[] = [L[0], L[1], L[2], [L[2][0] + 0.003, L[2][1] - 0.001], [L[1][0] + 0.0035, L[1][1] - 0.002], [ac[0], ac[1] - 0.0045], [R[1][0] - 0.0035, R[1][1] - 0.002], [R[2][0] - 0.003, R[2][1] - 0.001], R[2], R[1], R[0], [ac[0], ac[1] + 0.0065]];
  line(A, anchor, W_INK, INK, true);
  A.fills.push({ poly: anchor, holes: [circlePts(ac, 0.0012, 20)], layer: WASH });
  circle(A, ac, 0.0012, W_FINE, INK);
  text(A, 'Anchor escapement', [0.175, 0.165], { size: 0.0052, style: 'copperplate', align: 'center' });
  text(A, 'pallets span 7 1/2 teeth', [0.175, 0.15], { size: 0.0032, style: 'hand', seed: 501, align: 'center' });
  text(A, 'escape wheel 30', [0.105, 0.016], { size: 0.0034, style: 'hand', seed: 502, align: 'center' });
  text(A, 'recoil', [0.2, 0.06], { size: 0.0034, style: 'hand', seed: 503 }, PENCIL);
  text(A, '2 degrees each side', [0.19, 0.052], { size: 0.003, style: 'hand', seed: 504 }, PENCIL);
  line(A, [[0.008, 0.008], [S.w - 0.008, 0.008], [S.w - 0.008, S.h - 0.008], [0.008, S.h - 0.008]], W_INK * 1.4, INK, true);
  return A;
}

// ------------------------------------------------------------------ the dial set out
export function dialArt(): Art {
  const A = art(), S = SHEETS.dial, c: Pt = [S.w / 2, S.h / 2 - 0.004], r0 = 0.072, r1 = 0.098, rm = 0.104;
  for (const r of [r0, r1, rm, 0.108]) line(A, circlePts(c, r), r === r1 || r === rm ? W_INK * 0.9 : W_PEN * 0.8, r === r1 || r === rm ? INK : PENCIL);
  for (let k = 0; k < 60; k++) { const a = Math.PI / 2 - k * Math.PI / 30, big = k % 5 === 0; line(A, [[c[0] + rm * Math.cos(a), c[1] + rm * Math.sin(a)], [c[0] + (big ? 0.108 : 0.1065) * Math.cos(a), c[1] + (big ? 0.108 : 0.1065) * Math.sin(a)]], big ? W_INK : W_FINE, INK); }
  for (let n = 1; n <= 12; n++) {
    const a = n / 12 * Math.PI * 2, rr = (r0 + r1) / 2, inked = n >= 10 || n <= 2;
    const R = roman(n, { size: (r1 - r0) * 0.72, radius: rr, weight: 1.1 });
    const cs = Math.cos(a), sn = Math.sin(a);
    for (const st of R) A.strokes.push({ p: st.p.map(([px, py]: Pt) => { const qy = py + rr; return [c[0] + px * cs + qy * sn, c[1] - px * sn + qy * cs]; }), w: inked ? st.w : st.w.map((w: number) => w * 0.85), layer: inked ? INK : PENCIL });
    dashed(A, [c, [c[0] + 0.07 * sn, c[1] + 0.07 * cs]], [0.004, 0.002], W_PEN * 0.6, PENCIL);
  }
  circle(A, c, 0.0018, W_FINE, INK);
  text(A, 'Dial, 12 in.', [0.012, 0.012], { size: 0.0044, style: 'copperplate' });
  text(A, 'chapters 1 in. wide', [0.13, 0.012], { size: 0.003, style: 'hand', seed: 601 }, PENCIL);
  return A;
}

export const ART = { train: trainArt, calc: calcArt, escape: escapeArt, dial: dialArt };
