// The workshop's stroke font: every character in every style sets to finite strokes paint can draw; sizes scale; the hands
// behave as they should (roman serifs and contrast, copperplate's thick downstrokes and hairline upstrokes, the hand's seeded
// irregularity, joined script), and the clock numerals are the dial's (IIII), centred, and bend onto a ring.
// Run: node --test plugins/clockwork/test/font.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, roman, romanNumeral, charset, measure, STYLES } from '../lib/font.js';
import { inkField } from '../ops/paint.js';

const REQUIRED = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz&.,:;/=+-×()'";
const finite = s => s.every(st => st.p.length >= 1 && st.p.length === st.w.length && st.p.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)) && st.w.every(w => Number.isFinite(w) && w > 0));

test('every required character exists in every style', () => {
  for (const style of Object.keys(STYLES)) {
    const set = charset(style);
    for (const ch of REQUIRED) assert.ok(set.includes(ch), `${style} lacks ${ch}`);
  }
});

test('every character sets to finite strokes with a width per point', () => {
  for (const style of Object.keys(STYLES)) {
    for (const ch of charset(style)) {
      if (ch === ' ') continue;
      const s = layout(ch, { size: 0.01, style });
      assert.ok(s.length > 0, `${style} '${ch}' drew nothing`);
      assert.ok(finite(s), `${style} '${ch}' has a bad point or width`);
      assert.ok(s.width > 0.0003 && s.width < 0.03, `${style} '${ch}' width ${s.width}`);
    }
  }
});

test('size is the capital height: H spans size (roman), and scales linearly', () => {
  const a = layout('H', { size: 0.01 }), b = layout('H', { size: 0.02 });
  assert.ok(Math.abs(a.bbox[3] - 0.01) < 0.0004, `top ${a.bbox[3]}`);
  assert.ok(Math.abs(a.bbox[1]) < 0.0004, `bottom ${a.bbox[1]}`);
  assert.ok(Math.abs(b.width / a.width - 2) < 1e-9);
});

test('roman: stems thick, horizontals hairline, serifs on the guide lines, nothing below the baseline', () => {
  const s = layout('H', { size: 0.01 });
  const stem = s.find(st => Math.abs(st.p[0][0] - st.p[st.p.length - 1][0]) < 1e-6 && st.p.length > 10);
  const bar = s.find(st => Math.abs(st.p[0][1] - 0.0052) < 1e-5);
  assert.ok(stem && bar);
  const ws = Math.max(...stem.w), wb = Math.max(...bar.w);
  assert.ok(ws > 3 * wb, `stem ${ws} vs bar ${wb}`);
  assert.ok(s.length >= 3 + 4 * 10, 'serifs (stacked fine bars) at the four stem ends');
  for (const st of s) for (let k = 0; k < st.p.length; k++) assert.ok(st.p[k][1] - st.w[k] / 2 > -2e-5, 'ink below the baseline');
});

test('copperplate: downstrokes swell, upstrokes stay hairline', () => {
  const s = layout('i', { size: 0.01, style: 'copperplate' });
  const st = s[0];                 // the lead-in (up), the stem (down), the exit (up)
  let down = 0, up = Infinity;
  for (let k = 1; k + 1 < st.p.length; k++) {
    const dy = st.p[k + 1][1] - st.p[k - 1][1];
    if (dy < -1e-5) down = Math.max(down, st.w[k]);
    if (dy > 1e-5) up = Math.min(up, st.w[k]);
  }
  assert.ok(down > 4 * up, `down ${down} up ${up}`);
});

test('script letters join into one stroke; a space breaks the join', () => {
  const one = layout('minimum', { size: 0.01, style: 'copperplate' });
  const dots = one.filter(st => st.p.length === 1).length;
  assert.equal(one.length - dots, 1, 'one pen stroke for the word (dots apart)');
  assert.equal(dots, 2, 'two i dots');
  const two = layout('mu mu', { size: 0.01, style: 'copperplate' });
  assert.equal(two.length, 2);
});

test('hand: seeded, repeatable, different for another seed', () => {
  const a = layout('great wheel 96', { size: 0.004, style: 'hand', seed: 4 });
  const b = layout('great wheel 96', { size: 0.004, style: 'hand', seed: 4 });
  const c = layout('great wheel 96', { size: 0.004, style: 'hand', seed: 5 });
  assert.deepEqual(a.map(s => s.p), b.map(s => s.p));
  const d = Math.max(...a.flatMap((s, i) => s.p.map((p, k) => Math.hypot(p[0] - (c[i]?.p[k]?.[0] ?? p[0]), p[1] - (c[i]?.p[k]?.[1] ?? p[1])))));
  assert.ok(d > 1e-5 && d < 0.002, `seeds differ by ${d}`);
});

test('lines go down by leading; align centre and right', () => {
  const s = layout('AB\nCD', { size: 0.01, leading: 2 });
  assert.equal(s.lines.length, 2);
  assert.ok(Math.abs(s.lines[1].y + 0.02) < 1e-12);
  const c = layout('LARKSPIRE', { size: 0.01, align: 'center' });
  assert.ok(Math.abs(c.bbox[0] + c.bbox[2]) < 1e-9);
  const r = layout('LARKSPIRE', { size: 0.01, align: 'right' });
  assert.ok(Math.abs(r.bbox[2]) < 1e-9);
  assert.ok(measure('LARKSPIRE', { size: 0.01 }) > 0.05);
});

test('clock numerals: IIII for four, centred, serifs of neighbours meeting, bent onto a ring', () => {
  assert.equal(romanNumeral(4), 'IIII');
  assert.equal(romanNumeral(9), 'IX');
  assert.equal(romanNumeral(12), 'XII');
  assert.throws(() => romanNumeral(13));
  for (let n = 1; n <= 12; n++) {
    const s = roman(n, { size: 0.02 });
    assert.ok(finite(s));
    assert.ok(Math.abs(s.bbox[0] + s.bbox[2]) < 1e-9, `${n} not centred in x`);
    assert.ok(Math.abs(s.bbox[1] + 0.01) < 0.0006 && Math.abs(s.bbox[3] - 0.01) < 0.0006, `${n} not centred in y: ${s.bbox}`);
  }
  // IIII: four stems; the serifs between them touch (no gap along the baseline from the first to the last stem)
  const four = roman(4, { size: 0.02 });
  const stems = four.filter(st => st.p.length > 20 && Math.abs(st.p[0][0] - st.p[st.p.length - 1][0]) < 1e-6);
  assert.equal(stems.length, 4);
  const f = inkField({ strokes: four }, 0.0005);
  const xs = stems.map(st => st.p[0][0]).sort((a, b) => a - b);
  for (let x = xs[0]; x <= xs[3]; x += 0.00005) assert.ok(f.at(x, -0.01 + 0.00005)[0] < 0, `gap in the foot at x = ${x}`);
  // on a ring: the stems point at the centre below
  const R = 0.11, bent = roman(3, { size: 0.02, radius: R });
  for (const st of bent.filter(st => st.p.length > 20)) {
    const a = st.p[0], b = st.p[st.p.length - 1];
    if (Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[0]) < 1e-4) continue;
    const ta = Math.atan2(a[0], a[1] + R), tb = Math.atan2(b[0], b[1] + R);
    if (Math.abs(a[1] - b[1]) > 0.015) assert.ok(Math.abs(ta - tb) < 0.004, 'a stem off the radial');
  }
});

test('paint draws it: the field is inside the ink on a stem and outside between letters', () => {
  const s = layout('II', { size: 0.01 });
  const f = inkField({ strokes: s }, 0.0004);
  const stem = s.find(st => st.p.length > 20);
  assert.ok(f.at(stem.p[10][0], stem.p[10][1])[0] < 0);
  assert.ok(f.at(stem.p[10][0] + 0.0015, 0.005)[0] > 0);
});
