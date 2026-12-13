// font: a single-stroke font of the workshop's own (drawn for this demo; not Hershey or any other font), for ink and paint
// laid through uv with clockwork:paint. Every glyph is a few pen strokes on an em grid (capital height 10 units, baseline 0),
// each stroke a smooth curve through its points (centripetal Catmull-Rom) with marked corners. layout() sets text in one of
// three hands and returns strokes in metres for paint's art: { p: [[x, y], ...], w: [full width per point] }.
//
//   'roman'        engraved capitals and lowercase with bracketed serifs: thick stems and diagonals falling to the right,
//                  hairline horizontals and diagonals rising to the right (a broad tool held at an angle), ball terminals and
//                  beaks; for dial numerals and a maker's name.
//   'copperplate'  a pointed-pen script: joined lowercase, downstrokes along the slant swelling thick, upstrokes hairline
//                  (width from the stroke's direction), slanted.
//   'hand'         a clockmaker's working pen: the same joined script, little shading, slightly irregular (seeded): the
//                  baseline drifts, letters vary in size, slant and place, the line wavers and the ink comes and goes.
//
// layout(text, { size, style, slant, tracking, seed, weight, leading, align }) -> strokes (an array; also .width, .height,
// .bbox [x0, y0, x1, y1], .lines). size is the capital height in metres; the first line's baseline is y = 0, x = 0 at its left
// (align 'center' / 'right': x = 0 at its middle / right end); further lines go down by leading x size. slant is a shear (x
// moves by slant x y; 0 upright); tracking adds that fraction of size between letters. roman(n, { size, weight, radius })
// gives the clock numeral for n (1..12, IIII for four) upright and centred on the origin; with radius, its stems lean to a
// centre that far below it, as they do round a chapter ring. Browser-safe: no imports.

// ------------------------------------------------------------------------------------------------- glyphs
// A stroke is a string of points 'x,y' (smooth), with a mark after a point: ! a corner, ^ a corner tapering to a hairline
// (no serif there), ~ no serif at this end, * a ball terminal, | a beak (a vertical serif). A trailing z closes the stroke.
// Each glyph: [advance (units, the ink's width; the style adds its side bearings), ...strokes].
const CAP = 10, XH_ROMAN = 6, XH_SCRIPT = 4;

const CAPS = {
  A: [8, '0,0 4,10^', '4,10^ 8,0', '1.75,3.3! 6.25,3.3!'],
  B: [6.3, '0.6,0 0.6,10', '0.6,10! 3.5,10 5.2,9.3 5.6,7.7 5.0,6.0 3.4,5.25 0.6,5.25!', '3.4,5.25! 5.3,4.6 6.1,2.8 5.6,1.0 3.8,0 0.6,0!'],
  C: [8.2, '7.7,7.4| 6.9,9.25 5.0,10 2.7,9.4 0.95,7.6 0.4,5 0.95,2.4 2.7,0.6 5.0,0 6.9,0.7 7.9,2.4|'],
  D: [8.3, '0.6,0 0.6,10', '0.6,10! 3.4,10 6.2,9.1 7.8,7.1 8.2,5 7.8,2.9 6.2,0.9 3.4,0 0.6,0!'],
  E: [6.2, '0.6,0 0.6,10', '0.6,10! 5.8,10|', '0.6,5.2! 4.5,5.2!', '0.6,0! 6.2,0|'],
  F: [5.9, '0.6,0 0.6,10', '0.6,10! 5.8,10|', '0.6,5.0! 4.5,5.0!'],
  G: [8.6, '7.7,7.4| 6.9,9.25 5.0,10 2.7,9.4 0.95,7.6 0.4,5 0.95,2.4 2.7,0.6 5.0,0 6.8,0.4 7.9,1.3! 7.9,3.95~', '6.3,4.45! 8.9,4.45!'],
  H: [8.2, '0.6,0 0.6,10', '7.6,0 7.6,10', '0.6,5.2! 7.6,5.2!'],
  I: [1.2, '0.6,0 0.6,10'],
  J: [4.4, '3.8,10 3.8,2.4 3.3,0.8 2.1,0 0.9,0.3 0.3,1.3*'],
  K: [7.6, '0.6,0 0.6,10', '6.9,10 0.7,3.5^', '2.9,5.6! 7.6,0'],
  L: [6.2, '0.6,10 0.6,0!', '0.6,0! 6.2,0|'],
  M: [10, 'h 0.6,0 1.0,10^', '1.0,10^ 5.0,0^', '5.0,0^ 9.0,10^', '9.0,10^ 9.4,0'],
  N: [8.2, 'h 0.6,0 0.6,10^', '0.6,10^ 7.6,0^', 'h 7.6,0^ 7.6,10'],
  O: [9, '4.5,10 1.6,8.8 0.4,5 1.6,1.2 4.5,0 7.4,1.2 8.6,5 7.4,8.8 z'],
  P: [6.6, '0.6,0 0.6,10', '0.6,10! 3.6,10 5.6,9.2 6.2,7.4 5.6,5.6 3.6,4.8 0.6,4.8!'],
  Q: [9, '4.5,10 1.6,8.8 0.4,5 1.6,1.2 4.5,0 7.4,1.2 8.6,5 7.4,8.8 z', '4.4,0.2! 6.2,-1.1 8.8,-2.2^'],
  R: [7.2, '0.6,0 0.6,10', '0.6,10! 3.6,10 5.6,9.2 6.2,7.6 5.6,5.8 3.6,5.0 0.6,5.0!', '3.4,5.0! 7.4,0'],
  S: [6.6, '6.0,8.6| 4.8,9.75 3.2,10 1.4,9.4 0.7,7.8 1.4,6.2 3.4,5.2 5.4,4.2 6.2,2.4 5.6,0.8 3.6,0 1.6,0.3 0.4,1.6|'],
  T: [7.6, '3.8,10 3.8,0', '0,10| 7.6,10|'],
  U: [8.2, '0.6,10 0.6,3.4 1.4,1.0 3.6,0~', 'h 3.6,0~ 5.6,0.4 7.2,2.0 7.6,4~', 'h 7.6,0 7.6,10'],
  V: [8, '0,10 4,0^', '4,0^ 8,10'],
  W: [12.2, '0,10 3.05,0^', 'h 3.05,0^ 6.1,10^', '6.1,10^ 9.15,0^', 'h 9.15,0^ 12.2,10'],
  X: [7.6, '0.2,10 7.4,0', '7.2,10 0.4,0'],
  Y: [7.6, '0,10 3.8,5.0^', '7.6,10 3.8,5.0^', '3.8,5.1~ 3.8,0'],
  Z: [7, '0.6,10| 6.6,10!', 't 6.6,10^ 0.4,0^', '0.4,0! 6.8,0|'],
};

const DIGITS = {
  0: [6.4, '3.2,10 1.0,8.6 0.3,5 1.0,1.4 3.2,0 5.4,1.4 6.1,5 5.4,8.6 z'],
  1: [4.6, '1.2,8.2^ 2.8,9.1 3.6,10!', '3.6,10~ 3.6,0'],
  2: [6.4, '0.8,7.6* 1.4,9.3 3.2,10 5.0,9.3 5.6,7.6 5.0,5.6 3.0,3.4 0.4,0! 6.0,0|'],
  3: [6.4, '0.9,8.4* 1.8,9.6 3.3,10 5.0,9.3 5.4,7.8 4.6,6.2 2.6,5.6! 4.7,5.0 5.8,3.4 5.6,1.6 4.2,0.2 2.8,0 1.2,0.5 0.6,1.6*'],
  4: [6.6, '4.6,10^ 0.2,3.0! 6.4,3.0!', '4.6,10~ 4.6,0'],
  5: [6.4, '5.6,10| 1.4,10! 0.9,5.6! 2.4,6.2 3.6,6.4 5.2,5.6 6.0,3.6 5.6,1.4 4.0,0.1 2.6,0 1.2,0.5 0.6,1.6*'],
  6: [6.4, '5.4,9.0* 4.4,9.9 3.4,10 1.6,9.0 0.5,6.6 0.4,3.6 1.0,1.2 2.8,0 4.6,0.4 5.8,2.0 5.9,3.8 5.2,5.4 3.4,6.2 1.8,5.6 0.6,4.0'],
  7: [6.2, '0.4,10| 6.0,10!', 't 6.0,10^ 4.0,6.2 2.9,2.8 2.6,0^'],
  8: [6.4, '3.2,5.4 1.4,6.4 0.9,8.0 1.6,9.5 3.2,10 4.8,9.5 5.4,8.0 4.9,6.6 3.2,5.4 1.2,4.4 0.4,2.6 1.0,0.8 3.2,0 5.4,0.8 6.0,2.6 5.2,4.4 z'],
  9: [6.4, '0.9,1.0* 1.9,0.1 2.9,0 4.7,1.0 5.8,3.4 5.9,6.4 5.3,8.8 3.5,10 1.7,9.6 0.5,8.0 0.4,6.2 1.1,4.6 2.9,3.8 4.5,4.4 5.7,6.0'],
};

const PUNCT = {
  ' ': [2.8],
  '.': [1.2, 'dot 0.6,0.62'],
  ',': [1.3, '0.65,0.62* 0.75,-0.4 0.2,-1.8^'],
  ':': [1.2, 'dot 0.6,0.62', 'dot 0.6,5.2'],
  ';': [1.3, 'dot 0.65,5.2', '0.65,0.62* 0.75,-0.4 0.2,-1.8^'],
  '/': [4.2, '0,-0.8~ 4.2,10.6~'],
  '\\': [4.2, '0,10.6~ 4.2,-0.8~'],
  '=': [5.8, '0.2,3.3! 5.6,3.3!', '0.2,6.1! 5.6,6.1!'],
  '+': [5.8, '2.9,1.9! 2.9,7.5!', '0.2,4.7! 5.6,4.7!'],
  '-': [3.6, '0.2,4.0! 3.4,4.0!'],
  '–': [5.6, '0.2,4.0! 5.4,4.0!'],
  '_': [6, '0,-1.2! 6,-1.2!'],
  '×': [5.0, '0.4,2.6! 4.6,6.8!', '4.6,2.6! 0.4,6.8!'],
  '÷': [5.8, '0.2,4.7! 5.6,4.7!', 'dot 2.9,7.0', 'dot 2.9,2.4'],
  '(': [2.8, '2.6,10.9~ 1.0,8.2 0.4,4.6 1.0,1.0 2.6,-1.7~'],
  ')': [2.8, '0.2,10.9~ 1.8,8.2 2.4,4.6 1.8,1.0 0.2,-1.7~'],
  '[': [2.6, '2.4,10.9! 0.5,10.9! 0.5,-1.7! 2.4,-1.7!'],
  ']': [2.6, '0.2,10.9! 2.1,10.9! 2.1,-1.7! 0.2,-1.7!'],
  "'": [1.2, '0.6,10.2* 0.55,7.6^'],
  '’': [1.3, '0.65,10.0* 0.75,9.0 0.2,7.6^'],
  '"': [2.8, '0.6,10.2* 0.55,7.6^', '2.2,10.2* 2.15,7.6^'],
  '!': [1.2, '0.6,10~ 0.6,3.0^', 'dot 0.6,0.62'],
  '?': [5.2, '0.6,8.2* 1.4,9.6 2.8,10 4.4,9.4 4.8,7.8 4.0,6.4 2.8,5.4 2.6,3.2^', 'dot 2.6,0.62'],
  '&': [8.2, '7.8,0^ 2.4,6.4 1.7,8.0 2.1,9.4 3.2,10 4.4,9.4 4.6,8.0 3.6,6.6 1.4,5.0 0.4,3.0 0.9,1.0 2.6,0 4.4,0.4 6.0,2.0 7.0,4.0! 8.4,4.0'],
  '°': [3.0, '1.5,10 0.6,9.4 0.4,8.4 1.0,7.6 1.5,7.4 2.4,8.0 2.6,9.0 2.2,9.8 z'],
  '%': [7.2, '6.4,10~ 0.8,0~', '1.7,10 0.6,9.0 0.7,7.4 1.7,6.6 2.8,7.4 2.9,9.0 z', '5.5,3.4 4.4,2.6 4.5,0.8 5.5,0 6.6,0.8 6.7,2.6 z'],
  '#': [6.4, '2.2,10! 1.4,0!', '5.0,10! 4.2,0!', '0.4,6.6! 6.2,6.6!', '0.2,3.2! 6.0,3.2!'],
  '*': [5.0, '2.5,10! 2.5,5.6!', '0.4,9.0! 4.6,6.6!', '4.6,9.0! 0.4,6.6!'],
  '<': [5.6, '5.4,8.0! 0.2,4.7! 5.4,1.4!'],
  '>': [5.6, '0.2,8.0! 5.4,4.7! 0.2,1.4!'],
  '~': [5.8, '0.2,4.2 1.5,5.4 2.9,4.8 4.3,4.0 5.6,5.0'],
  '≈': [5.8, '0.2,5.6 1.5,6.8 2.9,6.2 4.3,5.4 5.6,6.4', '0.2,2.8 1.5,4.0 2.9,3.4 4.3,2.6 5.6,3.6'],
  '·': [1.2, 'dot 0.6,4.6'],
  'π': [6.6, '0.2,5.6* 1.0,6.4 2.4,6.5 6.4,6.5!', '2.3,6.5~ 2.1,2.4 1.2,0^', '4.7,6.5~ 4.6,1.2 5.2,0.1 6.1,0.6*'],
  '²': [3.6, '0.4,8.6 0.8,9.65 1.8,10 2.8,9.65 3.1,8.8 2.8,7.9 1.7,6.9 0.3,5.8! 3.3,5.8!'],
  '³': [3.6, '0.5,9.2 1.1,9.85 1.9,10 2.8,9.6 3.0,8.9 2.5,8.2 1.5,7.95! 2.6,7.7 3.2,6.9 2.9,6.1 2.0,5.8 1.1,5.9 0.4,6.4'],
  '½': [8.0, '0.6,8.2^ 1.5,8.8 1.9,9.4!', '1.9,9.4~ 1.9,4.6~', '6.6,10~ 1.4,0~', '4.6,3.0 5.0,4.0 5.9,4.4 6.9,4.0 7.2,3.2 6.8,2.3 5.8,1.4 4.4,0! 7.4,0!'],
};

// Roman lowercase: x-height 6, ascenders 10.5, descenders -3.6.
const LOWER_ROMAN = {
  a: [5.0, '0.9,4.8* 1.8,5.75 3.0,6 4.1,5.4 4.4,4.0 4.4,0.8 4.6,0.1 5.1,0.0^', '4.4,3.7 2.4,3.1 0.8,2.2 0.5,1.0 1.4,0 2.8,0.2 4.4,1.5^'],
  b: [5.3, '0.6,10.5 0.6,0~', '0.6,4.4 1.9,5.75 3.3,6 4.6,4.8 5.0,3 4.6,1.2 3.3,0 1.8,0.1 0.6,1.0^'],
  c: [4.8, '4.5,4.7* 3.6,5.75 2.6,6 1.0,5.2 0.4,3 1.0,0.9 2.6,0 3.8,0.25 4.6,1.1^'],
  d: [5.3, '4.7,10.5 4.7,0', '4.7,4.6^ 3.4,5.75 2.0,6 0.7,4.8 0.3,3 0.8,1.0 2.1,0 3.4,0.2 4.7,1.4^'],
  e: [4.9, '0.5,3.3! 4.6,3.3 4.4,4.9 3.4,5.8 2.4,6 1.0,5.2 0.4,3.1 0.9,1.0 2.4,0 3.6,0.2 4.6,1.0^'],
  f: [3.8, '3.9,9.8* 3.2,10.45 2.2,10.3 1.6,9.2 1.6,0', '0.2,6! 3.4,6!'],
  g: [5.3, '4.7,6 4.7,-1.4 4.2,-3.0 2.8,-3.6 1.3,-3.3 0.6,-2.4*', '4.7,4.6^ 3.4,5.75 2.0,6 0.7,4.9 0.4,3.2 0.9,1.4 2.1,0.6 3.4,0.8 4.7,2.0^'],
  h: [5.2, '0.6,10.5 0.6,0', '0.6,4.4^ 1.8,5.7 3.0,6 4.2,5.4 4.6,4.0 4.6,0'],
  i: [1.6, '0.8,6 0.8,0', 'dot 0.8,8.4'],
  j: [2.2, '1.6,6 1.6,-1.8 1.2,-3.1 0.3,-3.6 -0.5,-3.2*', 'dot 1.6,8.4'],
  k: [5.0, '0.6,10.5 0.6,0', '4.4,6 0.7,2.3^', '2.0,3.4! 4.8,0'],
  l: [1.6, '0.8,10.5 0.8,0'],
  m: [8.2, '0.6,6 0.6,0', '0.6,4.4^ 1.6,5.7 2.6,6 3.6,5.5 4.0,4.2 4.0,0', '4.0,4.4^ 5.0,5.7 6.0,6 7.0,5.5 7.4,4.2 7.4,0'],
  n: [5.2, '0.6,6 0.6,0', '0.6,4.4^ 1.8,5.7 3.0,6 4.2,5.4 4.6,4.0 4.6,0'],
  o: [5.2, '2.6,6 1.0,5.2 0.4,3 1.0,0.8 2.6,0 4.2,0.8 4.8,3 4.2,5.2 z'],
  p: [5.3, '0.6,6 0.6,-3.6', '0.6,4.4^ 1.9,5.75 3.3,6 4.6,4.8 5.0,3 4.6,1.2 3.3,0 1.8,0.1 0.6,1.0^'],
  q: [5.3, '4.7,6 4.7,-3.6', '4.7,4.6^ 3.4,5.75 2.0,6 0.7,4.8 0.3,3 0.8,1.0 2.1,0 3.4,0.2 4.7,1.4^'],
  r: [3.8, '0.6,6 0.6,0', '0.6,4.2^ 1.6,5.6 2.8,6 3.6,5.7*'],
  s: [4.4, '3.9,5.0* 3.1,5.8 2.1,6 1.0,5.5 0.7,4.4 1.4,3.4 2.8,2.9 3.9,2.1 4.0,1.0 3.1,0.1 2.0,0 0.9,0.4 0.4,1.2*'],
  t: [3.6, '1.6,7.8^ 1.6,1.0 2.1,0.15 2.9,0 3.6,0.5^', '0.2,6! 3.3,6!'],
  u: [5.2, '0.6,6 0.6,1.6 1.0,0.5 2.2,0 3.4,0.2 4.6,1.4^', '4.6,6 4.6,0'],
  v: [5.0, '0.1,6 2.5,0^', '2.5,0^ 4.9,6'],
  w: [7.0, '0.1,6 1.85,0^', '1.85,0^ 3.5,6^', '3.5,6^ 5.15,0^', '5.15,0^ 6.9,6'],
  x: [5.0, '0.4,6 4.6,0', '4.4,6 0.6,0'],
  y: [5.0, '0.1,6 2.6,0.3^', '4.9,6 2.2,-2.3 1.5,-3.3 0.7,-3.6 0.1,-3.3*'],
  z: [4.8, '0.5,6| 4.4,6!', 't 4.4,6^ 0.4,0^', '0.4,0! 4.6,0|'],
};

// Script lowercase (copperplate and hand): x-height 4, ascender loops to 10, descender loops to -6. The first stroke is the
// letter's main stroke: the pen comes into its first point (from the last letter's exit, or a lead-in) and leaves at its last
// (the exit, carried on to the next letter). A ! on the first point: the pen arrives going up and turns back there (a cusp).
const LOWER_SCRIPT = {
  a: [4.6, '3.1,3.55! 2.0,4 0.7,3.1 0.35,1.4 1.1,0.1 2.3,0.4 3.3,4.0! 3.25,0.7 3.7,0.05 4.6,1.0'],
  b: [3.8, '0.3,1.6 1.5,6.2 2.0,8.8 1.5,10 0.8,9.2 0.6,6.5 0.6,0.3! 0.9,2.8 2.0,3.95 3.0,3.5 3.0,1.4 2.0,0.05 1.1,0.5 1.9,1.1 3.8,2.4'],
  c: [3.5, '2.3,3.6/ 2.55,4.0 2.35,4.25 1.9,4.05! 1.2,3.8 0.45,2.5 0.5,0.8 1.4,0 2.5,0.2 3.5,1.0'],
  d: [4.6, '3.1,3.55! 2.0,4 0.7,3.1 0.35,1.4 1.1,0.1 2.3,0.4 3.4,4.5 3.6,9.6! 3.25,0.7 3.7,0.05 4.6,1.0'],
  e: [3.6, '0.7,1.5 2.2,2.4 2.6,3.4 1.9,4.0 0.9,3.4 0.45,1.8 0.9,0.4 1.9,0 3.6,1.0'],
  f: [2.8, '0.3,1.6 1.5,6.2 2.0,8.8 1.5,10 0.8,9.2 0.6,6.5 0.6,-5.2 0.3,-6.0 -0.3,-5.2 0.3,-2.4 1.3,-0.3 2.8,1.0'],
  g: [4.6, '3.1,3.55! 2.0,4 0.7,3.1 0.35,1.4 1.1,0.1 2.3,0.4 3.3,4.0! 3.2,-4.6 2.6,-6.0 1.8,-5.6 1.9,-3.4 3.2,-1.2 4.6,1.0'],
  h: [4.4, '0.3,1.6 1.5,6.2 2.0,8.8 1.5,10 0.8,9.2 0.6,6.5 0.6,0! 0.9,2.6 2.0,3.95 2.9,3.6 3.05,2.4 2.95,0.6 3.4,0 4.4,1.0'],
  i: [2.0, '0.7,4.0! 0.6,0.6 1.0,0 2.0,1.0', 'dot 0.9,5.6'],
  j: [2.4, '0.8,4.0! 0.7,-4.6 0.2,-6.0 -0.6,-5.5 -0.2,-3.2 1.0,-1.0 2.4,1.0', 'dot 1.0,5.6'],
  k: [4.3, '0.3,1.6 1.5,6.2 2.0,8.8 1.5,10 0.8,9.2 0.6,6.5 0.6,0! 0.9,2.4 2.1,3.95 2.85,3.4 2.3,2.4 1.1,2.0! 2.2,1.8 2.6,0.5 3.2,0 4.3,1.0'],
  l: [2.2, '0.3,1.6 1.5,6.2 2.0,8.8 1.5,10 0.8,9.2 0.6,6.5 0.6,0.6 1.1,0 2.2,1.0'],
  m: [6.3, '0.6,3.6! 0.9,4.0 0.7,0! 0.9,2.6 1.7,3.95 2.4,3.6 2.55,2.4 2.5,0! 2.7,2.6 3.5,3.95 4.2,3.6 4.4,2.4 4.3,0.6 4.8,0 6.3,1.0'],
  n: [4.5, '0.6,3.6! 0.9,4.0 0.7,0! 0.9,2.6 1.9,3.95 2.7,3.6 2.9,2.4 2.8,0.6 3.3,0 4.5,1.0'],
  o: [3.9, '2.0,4.0> 0.9,3.6 0.3,2.0 0.8,0.3 1.9,0 2.9,0.9 3.1,2.4 2.6,3.8 2.0,4.0 2.3,3.4 3.0,3.55 3.9,3.7'],
  p: [4.6, '0.5,3.4! 0.9,4.2 0.8,-6.0! 0.8,2.4 1.8,3.95 2.8,3.6 3.1,2.0 2.7,0.4 1.7,0 1.0,0.4 2.0,0.9 3.2,0.9 4.6,1.2'],
  q: [4.6, '3.1,3.55! 2.0,4 0.7,3.1 0.35,1.4 1.1,0.1 2.3,0.4 3.3,4.0! 3.2,-6.0! 3.5,-4.4 3.7,-2.4 4.0,-0.6 4.6,1.0'],
  r: [3.6, '0.9,4.6! 1.1,4.1 1.5,4.05 2.0,4.2 2.25,3.8 2.15,0.6 2.55,0 3.6,1.0'],
  s: [3.4, '1.2,4.3! 1.9,3.0 2.25,1.6 1.9,0.4 1.2,0 0.6,0.35 0.9,0.75! 2.0,0.45 3.4,1.0'],
  t: [2.6, '1.4,7.0! 1.2,0.6 1.6,0 2.6,1.0', '0.3,4.0! 2.4,4.0!'],
  u: [4.5, '0.6,4.0! 0.5,0.8 1.0,0 1.9,0.3 2.7,1.6 2.9,4.0! 2.8,0.6 3.3,0 4.5,1.0'],
  v: [3.8, '0.5,3.6! 0.8,4.0 1.0,2.6 1.3,1.0 1.7,0 2.4,0.6 2.9,2.4 2.95,4.0 3.15,3.5 3.8,3.6'],
  w: [5.6, '0.6,4.0! 0.5,0.8 1.0,0 1.8,0.4 2.4,2.0 2.6,4.0! 2.5,0.8 3.0,0 3.8,0.4 4.4,2.0 4.6,4.0 4.8,3.5 5.6,3.6'],
  x: [4.0, '0.4,3.4! 1.0,4.0 1.6,3.5 2.0,1.0 2.6,0 4.0,1.0', '0.6,0.2! 3.0,3.8!'],
  y: [4.5, '0.6,4.0! 0.5,0.8 1.0,0 1.9,0.3 2.7,1.6 2.9,4.0! 2.8,-4.6 2.2,-6.0 1.4,-5.5 1.8,-3.2 3.0,-1.0 4.5,1.0'],
  z: [4.0, '0.6,3.6! 1.4,4.1 2.8,4.0! 0.5,0.1! 1.6,0.45 2.6,0.05 4.0,1.0'],
};

// Script capitals (copperplate and hand): pointed-pen forms, cap height 10, drawn upright (the style slants them): shaded
// stems that sweep into a loop or a ball at their feet, ovals, hairline entries.
const CAPS_SCRIPT = {
  A: [8.0, '0.3,0.7* 1.6,2.8 3.6,6.2 5.4,10! 5.3,5.5 5.5,1.2 6.1,0.1 7.2,0.6 8.0,1.4', '2.2,3.8 3.9,4.5 5.9,4.4 6.8,4.0'],
  B: [8.0, '3.2,8.8* 3.5,9.7 3.4,7.0 3.0,4.0 2.6,1.4 1.8,0.1 0.6,0.3 0.7,1.1 1.8,0.9', '2.4,8.4 3.6,9.7 5.4,10 7.0,9.3 7.2,7.8 6.2,6.2 4.0,5.4! 6.0,5.1 7.4,3.8 7.4,2.0 6.2,0.5 4.4,0 3.0,0.6'],
  C: [7.0, '6.0,8.0* 5.6,9.4 4.4,10 2.6,9.3 1.0,7.0 0.4,4.0 1.0,1.4 2.6,0.1 4.4,0.2 6.0,1.2 6.8,2.2'],
  D: [8.2, '3.6,9.4 3.1,5.2 2.5,1.6 1.5,0.15 0.4,0.6 1.3,1.3 3.4,0.4 5.6,0.2 7.4,1.6 8.0,4.6 7.4,7.8 5.6,9.6 3.6,10 2.0,9.4 1.8,8.4'],
  E: [6.6, '5.6,8.6* 5.0,9.8 3.6,10 2.4,9.2 2.6,7.4 3.8,5.8! 2.0,5.2 0.9,3.6 1.0,1.4 2.4,0.1 4.4,0.2 6.0,1.3 6.6,2.4'],
  F: [7.4, '1.0,8.4 2.4,9.6 4.4,9.4 6.4,9.8 7.6,10.2', '4.7,9.4 4.3,5.0 3.6,1.4 2.6,0.1 1.2,0.3 0.8,1.2*', '2.8,4.6 5.4,5.2'],
  G: [7.6, '6.0,8.2* 5.6,9.5 4.4,10 2.6,9.2 1.0,6.8 0.5,4.0 1.2,1.4 2.8,0.1 4.6,0.4 5.8,2.0 6.2,4.6! 6.0,0.0 5.6,-3.0 4.6,-5.0 3.4,-5.4 2.8,-4.6 3.6,-3.4 6.0,-1.6'],
  H: [8.6, '0.4,8.0* 1.6,9.6 2.6,9.8 2.6,7.0 2.2,3.6 1.6,1.0 0.6,0.2', '7.6,10 7.0,5.6 6.6,2.0 7.0,0.2 8.0,0.8', '0.6,3.2 2.6,4.4 5.0,5.4 7.0,5.4'],
  I: [5.0, '0.6,8.0* 1.8,9.8 3.6,10 4.6,9.4', '3.6,10 3.2,5.0 2.6,1.4 1.6,0.1 0.4,0.6 0.6,1.6*'],
  J: [5.4, '0.6,8.0* 1.8,9.8 3.6,10 4.6,9.4', '3.8,10 3.4,4.0 2.8,-2.0 1.8,-5.0 0.6,-5.2 0.4,-4.0 1.6,-2.2 4.0,0.4 5.2,1.4'],
  K: [8.0, '0.4,8.0* 1.6,9.6 2.8,9.8 2.6,6.0 2.2,2.8 1.6,0.8 0.6,0.2', '7.6,9.6 6.6,9.8 4.6,7.4 2.8,5.2! 4.6,5.0 5.4,3.0 5.8,0.8 6.6,0.0 7.8,0.8'],
  L: [7.6, '4.4,7.8* 5.0,9.4 6.2,10 6.8,9.2 6.0,7.6 4.4,5.0 3.0,2.4 1.8,0.6 0.6,0.2 0.4,1.0 1.4,1.0 3.0,0.2 5.0,0.0 6.6,0.4 7.6,1.4'],
  M: [10.0, '0.4,0.6* 1.4,3.6 2.6,8.0 3.4,10! 3.6,6.0 4.0,2.0 4.6,0.4! 5.8,4.6 7.4,10! 7.6,5.0 7.9,1.2 8.6,0.1 9.6,0.8'],
  N: [8.6, '0.4,0.6* 1.4,3.6 2.6,8.0 3.4,10! 3.8,5.6 4.8,1.6 5.6,0! 6.4,4.6 7.4,9.2 8.4,10.0 9.0,9.4'],
  O: [7.6, '4.4,9.8! 2.4,9.2 0.8,6.8 0.4,3.8 1.2,1.2 3.0,0.0 5.0,0.4 6.6,2.4 7.2,5.4 6.6,8.4 5.0,9.9 3.6,9.6 3.4,8.6 4.6,8.2 6.4,9.2'],
  P: [7.6, '3.4,9.0* 3.6,9.8 3.4,7.0 3.0,4.0 2.6,1.4 1.8,0.1 0.6,0.3 0.7,1.1 1.8,0.9', '2.2,8.0 3.4,9.6 5.2,10 6.8,9.3 7.2,7.6 6.4,5.8 4.4,4.8 3.0,4.9'],
  Q: [8.0, '4.4,9.8! 2.4,9.2 0.8,6.8 0.4,3.8 1.2,1.2 3.0,0.0 5.0,0.4 6.6,2.4 7.2,5.4 6.6,8.4 5.0,9.9 4.4,9.8', '2.2,0.8 3.6,0.0 5.2,-0.6 7.0,-0.4 8.0,0.2'],
  R: [8.0, '3.4,9.0* 3.6,9.8 3.4,7.0 3.0,4.0 2.6,1.4 1.8,0.1 0.6,0.3 0.7,1.1 1.8,0.9', '2.2,8.0 3.4,9.6 5.2,10 6.8,9.3 7.2,7.6 6.4,5.8 4.4,4.8! 5.4,4.2 5.8,2.0 6.4,0.2 7.2,0.0 8.0,0.8'],
  S: [7.0, '0.2,0.6 1.6,2.4 3.6,5.6 5.6,9.4 6.4,10! 4.4,9.6 3.6,8.2 4.6,6.0 5.4,3.6 4.8,1.2 3.0,0.0 1.2,0.4 0.6,1.6*'],
  T: [7.8, '0.6,8.4* 1.8,9.6 3.6,9.6 5.6,9.8 7.6,10.4', '4.8,9.6 4.4,5.0 3.8,1.4 2.8,0.1 1.4,0.3 1.0,1.2*'],
  U: [8.4, '0.4,8.0* 1.4,9.6 2.4,9.8 2.6,8.0 2.0,4.0 2.2,1.0 3.4,0.0 5.0,0.6 6.6,3.2 7.4,10! 7.0,5.0 6.8,1.4 7.4,0.0 8.4,0.8'],
  V: [8.0, '0.4,8.0* 1.4,9.6 2.4,9.8 2.8,8.0 2.8,4.0 3.4,1.0 4.4,0.0! 5.4,2.4 6.6,6.4 7.4,9.6 8.0,10.0'],
  W: [11.0, '0.4,8.0* 1.4,9.6 2.4,9.8 2.8,8.0 2.8,4.0 3.4,1.0 4.4,0.0! 5.6,4.8 6.8,9.6! 7.0,5.0 7.6,1.2 8.4,0.0! 9.4,3.6 10.4,9.6 11.0,10.0'],
  X: [7.8, '0.6,8.2* 1.6,9.6 2.8,9.8 3.8,8.0 4.6,4.0 5.4,1.2 6.6,0.0 7.6,0.8', '7.4,9.8 6.0,8.0 3.6,4.6 1.6,1.6 0.4,0.6'],
  Y: [8.0, '0.4,8.0* 1.4,9.6 2.4,9.8 2.6,8.0 2.0,4.0 2.2,1.0 3.4,0.0 5.0,0.6 6.6,3.2 7.4,10! 6.8,3.0 5.8,-2.4 4.4,-5.0 3.0,-5.4 2.6,-4.4 3.6,-3.0 6.4,-0.6 7.6,0.6'],
  Z: [7.4, '0.8,8.6* 2.0,9.8 3.6,9.6 5.0,9.8 6.6,10.2! 4.4,7.0 2.6,4.6 1.0,2.2 0.6,0.6! 2.4,1.0 4.2,0.4 5.8,0.0 7.4,0.6'],
};

// ------------------------------------------------------------------------------------------------- parsing and sampling
const parsed = new Map();
function parseStroke(s) {
  if (s.startsWith('dot ')) { const [x, y] = s.slice(4).split(',').map(Number); return { dot: [x, y] }; }
  let force = null;
  if (s.startsWith('h ') || s.startsWith('t ')) { force = s[0] === 'h' ? 'hair' : 'thick'; s = s.slice(2); }
  const tok = s.trim().split(/\s+/), closed = tok[tok.length - 1] === 'z';
  if (closed) tok.pop();
  const pts = tok.map(t => { const m = /^(-?[\d.]+),(-?[\d.]+)([!^~*|>/]?)$/.exec(t); if (!m) throw new Error(`font: bad point '${t}' in '${s}'`); return [+m[1], +m[2], m[3]]; });
  return { pts, closed, force };
}
function glyphData(table, ch) {
  const key = table + ch;
  if (!parsed.has(key)) { const g = TABLES[table][ch]; parsed.set(key, g ? { w: g[0], strokes: g.slice(1).map(parseStroke) } : null); }
  return parsed.get(key);
}
const TABLES = { caps: CAPS, scaps: CAPS_SCRIPT, digits: DIGITS, punct: PUNCT, roman: LOWER_ROMAN, script: LOWER_SCRIPT };

// centripetal Catmull-Rom between p1 and p2 (with neighbours p0, p3), sampled at about `step` apart; returns points after p1
function catmull(p0, p1, p2, p3, step, out) {
  const d = (a, b) => Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
  for (let k = 1; k <= n; k++) {
    const t = t1 + (t2 - t1) * k / n, P = [];
    for (let c = 0; c < 2; c++) {
      const a1 = ((t1 - t) * p0[c] + (t - t0) * p1[c]) / (t1 - t0), a2 = ((t2 - t) * p1[c] + (t - t1) * p2[c]) / (t2 - t1), a3 = ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2);
      const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0), b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
      P.push(((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1));
    }
    out.push(P);
  }
}

/** A stroke's control points to a dense polyline: { p: [[x, y]...], br: Set of indices where a corner breaks the tangent
 *  (the point there is doubled: k-1 ends the piece before, k starts the next), marks: [{ i, m }] for ^ ~ * | at points }. */
function sampleStroke(st, step) {
  const pts = st.pts, n = pts.length, out = [], br = new Set(), marks = [];
  const corner = i => !st.closed && (i === 0 || i === n - 1) || pts[i][2] === '!' || pts[i][2] === '^' || pts[i][2] === '>';
  if (n === 1) { out.push([pts[0][0], pts[0][1]]); if (pts[0][2]) marks.push({ i: 0, m: pts[0][2] }); return { p: out, br, marks, closed: false, force: st.force }; }
  // pieces between corners
  const idx = [...Array(n).keys()];
  const smoothClosed = st.closed && !idx.some(i => pts[i][2] === '!' || pts[i][2] === '^');
  const segs = st.closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const i1 = s, i2 = (s + 1) % n;
    const i0 = smoothClosed ? (s - 1 + n) % n : corner(i1) ? -1 : s - 1;
    const i3 = smoothClosed ? (s + 2) % n : corner(i2) ? -1 : s + 2 >= n ? -1 : s + 2;
    const p1 = pts[i1], p2 = pts[i2];
    const p0 = i0 < 0 || i0 >= n ? [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]] : pts[i0];
    const p3 = i3 < 0 || i3 >= n ? [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]] : pts[i3];
    if (s === 0) { out.push([p1[0], p1[1]]); if (p1[2]) marks.push({ i: 0, m: p1[2] }); }
    else if (corner(i1)) { br.add(out.length); out.push([p1[0], p1[1]]); }      // the corner again: the next piece starts here
    catmull(p0, p1, p2, p3, step, out);
    if (p2[2] && !(st.closed && i2 === 0)) marks.push({ i: out.length - 1, m: p2[2] });
  }
  return { p: out, br, marks, closed: st.closed, force: st.force };
}

// ------------------------------------------------------------------------------------------------- randomness (seeded)
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash1(i, s) { let h = Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** smooth 1D value noise in -1..1 */
function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash1(i, s) * (1 - u) + hash1(i + 1, s) * u) * 2 - 1; }

// ------------------------------------------------------------------------------------------------- styles
export const STYLES = {
  roman: { slant: 0, side: 2.6, sideLower: 1.5, sideDigit: 1.6, sidePunct: 1.2, space: 3.6, thick: 1.05, hair: 0.2, axis: 20, power: 2, serif: true, script: false, digitScale: 1, leading: 1.6 },
  copperplate: { slant: 0.62, side: 0.0, space: 2.6, thick: 0.62, hair: 0.085, power: 1.2, serif: false, script: true, digitScale: 0.72, leading: 1.9 },
  hand: { slant: 0.22, side: 0.15, space: 2.7, lift: 'c', thick: 0.38, hair: 0.2, power: 1.0, serif: false, script: true, digitScale: 0.68, leading: 1.9, jitter: 1 },
};

const isScriptLower = ch => ch >= 'a' && ch <= 'z';

/** Which table and character a style draws a character from (or null). */
function pick(style, ch) {
  if (ch >= 'A' && ch <= 'Z') return [style.script ? 'scaps' : 'caps', ch];
  if (ch >= '0' && ch <= '9') return ['digits', ch];
  if (ch >= 'a' && ch <= 'z') return [style.script ? 'script' : 'roman', ch];
  if (PUNCT[ch]) return ['punct', ch];
  return null;
}

// a Hermite curve from a to b with tangents ta, tb (unit), sampled
function hermite(a, ta, b, tb, step) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = L * 1.0, n = Math.max(3, Math.ceil(L / step)), out = [];
  for (let k = 1; k < n; k++) {
    const t = k / n, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    out.push([h00 * a[0] + h10 * m * ta[0] + h01 * b[0] + h11 * m * tb[0], h00 * a[1] + h10 * m * ta[1] + h01 * b[1] + h11 * m * tb[1]]);
  }
  return out;
}
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/**
 * Set text in a style. Returns an array of strokes { p: [[x, y]...], w: [width per point] } in metres (paint's art), with
 * .width (the widest line), .height, .bbox [x0, y0, x1, y1] and .lines ([{ x0, x1, y }]) on the array.
 */
export function layout(text, opts = {}) {
  const style = STYLES[opts.style ?? 'roman'];
  if (!style) throw new Error(`font: unknown style '${opts.style}' (roman, copperplate, hand)`);
  const size = opts.size ?? 0.005, U = size / CAP, slant = opts.slant ?? style.slant, track = (opts.tracking ?? 0) * CAP;
  const weight = opts.weight ?? 1, seed = opts.seed ?? 1, step = opts.step ?? 0.2, leading = (opts.leading ?? style.leading) * CAP;
  const jit = style.jitter ? (opts.jitter ?? 1) * style.jitter : 0, R = rng(seed);
  const strokes = [], lines = [];
  String(text).split('\n').forEach((line, li) => {
    const base = -li * leading, lineStrokes = [];
    let x = 0, prev = null;      // prev: { stroke (the joinable main stroke), exit: [x, y], dir: [dx, dy] } for joining script
    for (const ch of line) {
      if (ch === ' ') { x += style.space + track; prev = null; continue; }
      let pk = pick(style, ch);
      if (!pk) pk = pick(style, '?');
      const gd = glyphData(pk[0], pk[1]);
      const scale = (pk[0] === 'digits' ? style.digitScale : 1) * (1 + jit * (R() - 0.5) * 0.07);
      const dx = jit * (R() - 0.5) * 0.25, dy = jit * (R() - 0.5) * 0.22, rot = jit * (R() - 0.5) * 0.04, sh = jit * (R() - 0.5) * 0.08;
      const isSL = style.script && pk[0] === 'script';
      const side = isSL ? 0 : pk[0] === 'scaps' ? style.sideCaps ?? 1 : pk[0] === 'roman' ? style.sideLower ?? style.side : pk[0] === 'digits' ? style.sideDigit ?? style.side : pk[0] === 'punct' ? style.sidePunct ?? style.side : style.side;
      const ox = x + side / 2 + dx, oy = base + dy + (jit ? 0.35 * noise1(x / 30, seed + 7) : 0);
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const T = ([px, py]) => { const sx = px * scale, sy = py * scale, rx = sx * cr - sy * sr, ry = sx * sr + sy * cr; return [ox + rx + ry * sh, oy + ry]; };
      const local = gd.strokes.map(st => {
        if (st.dot) return { dot: T(st.dot) };
        const s = sampleStroke(st, step);
        return { ...s, p: s.p.map(T), glyph: pk };
      });
      // script joins: the pen comes from the last letter's exit into this one's first point
      if (isSL) {
        const main = local[0], first = main.p[0], second = main.p[Math.min(main.p.length - 1, 3)];
        const m0 = gd.strokes[0].pts[0][2], cusp = m0 === '!' || m0 === '>';
        const into = m0 === '>' ? unit(1, 0.12) : cusp ? unit(0.15, 1) : m0 === '/' ? null : unit(second[0] - first[0], second[1] - first[1]);
        let from, fromDir;
        const lifted = style.lift?.includes(pk[1]);                         // the pen lifts before this letter (its own stroke)
        if (lifted) prev = null;
        if (prev) { from = prev.exit; fromDir = prev.dir; }
        else { from = [first[0] - 0.9 - Math.max(0, first[1] - base) * 0.12, base + Math.min(0.5, Math.max(0, first[1] - base) * 0.15)]; fromDir = unit(1, 0.9); }
        // '/': the pen comes straight at the first point (along the chord), and runs on into the letter
        const conn = from[1] < first[1] - 0.15 || Math.hypot(first[0] - from[0], first[1] - from[1]) > 0.3 ? hermite(from, fromDir, first, into ?? unit(first[0] - from[0], first[1] - from[1]), step) : [];
        if (cusp && conn.length) conn.push([first[0], first[1]]);      // up to the turn, then down from it: the point twice
        if (prev) {
          const k0 = prev.stroke.p.length;
          prev.stroke.p.push(...conn);
          if (cusp) prev.stroke.br.add(prev.stroke.p.length);
          for (const k of main.br) prev.stroke.br.add(k + prev.stroke.p.length);
          for (const mk of main.marks) prev.stroke.marks.push({ i: mk.i + prev.stroke.p.length, m: mk.m });
          prev.stroke.p.push(...main.p);
          local[0] = null;
          void k0;
          main.p = prev.stroke.p;
        } else {
          const lead = !lifted && from[1] < first[1] - 0.15 ? [from, ...conn] : [];
          if (lead.length) {
            const shift = lead.length, br = new Set([...main.br].map(k => k + shift)), marks = main.marks.map(m => ({ i: m.i + shift, m: m.m }));
            if (cusp) br.add(shift);
            main.p = [...lead, ...main.p]; main.br = br; main.marks = marks;
          }
          lineStrokes.push(main); local[0] = null;
        }
        const P = main.p, n = P.length, e = P[n - 1], e0 = P[Math.max(0, n - 3)];
        prev = { stroke: prev ? prev.stroke : main, exit: e, dir: unit(e[0] - e0[0], e[1] - e0[1]) };
      } else prev = null;
      for (const s of local) if (s) lineStrokes.push(s);
      x += gd.w * (pk[0] === 'digits' ? style.digitScale : 1) + side + track;
    }
    // the line, finished: waver (hand), slant, widths
    const finished = [];
    for (const s of lineStrokes) {
      if (s.dot) {
        const [px, py] = s.dot, w = style.serif ? style.thick * weight * 1.18 : style.thick * weight * (style.jitter ? 1.15 : 0.95);
        finished.push({ p: [[px + (py - base) * slant, py]], w: [w] });
        continue;
      }
      finished.push(...finishStroke(s, style, { slant, weight, jit, seed, base }));
    }
    let x0 = Infinity, x1 = -Infinity;
    for (const s of finished) for (let k = 0; k < s.p.length; k++) { x0 = Math.min(x0, s.p[k][0] - s.w[k] / 2); x1 = Math.max(x1, s.p[k][0] + s.w[k] / 2); }
    if (!finished.length) { x0 = 0; x1 = 0; }
    const shift = opts.align === 'center' ? -(x0 + x1) / 2 : opts.align === 'right' ? -x1 : 0;
    for (const s of finished) { s.p = s.p.map(([px, py]) => [(px + shift) * U, py * U]); s.w = s.w.map(w => w * U); strokes.push(s); }
    lines.push({ x0: (x0 + shift) * U, x1: (x1 + shift) * U, y: base * U });
  });
  return decorate(strokes, lines);
}

function decorate(strokes, lines) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (let k = 0; k < s.p.length; k++) { const h = s.w[k] / 2; x0 = Math.min(x0, s.p[k][0] - h); x1 = Math.max(x1, s.p[k][0] + h); y0 = Math.min(y0, s.p[k][1] - h); y1 = Math.max(y1, s.p[k][1] + h); }
  if (!strokes.length) { x0 = y0 = x1 = y1 = 0; }
  Object.defineProperties(strokes, {
    width: { value: x1 - x0 }, height: { value: y1 - y0 }, bbox: { value: [x0, y0, x1, y1] }, lines: { value: lines },
  });
  return strokes;
}

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One sampled stroke (in units, before slant) to finished strokes with widths: the stroke itself, and serifs, balls, beaks. */
function finishStroke(s, style, { slant, weight, jit, seed, base }) {
  let P = s.p.map(p => [p[0], p[1]]);
  const n = P.length;
  // arc length
  const S = new Float64Array(n); for (let k = 1; k < n; k++) S[k] = S[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
  // the hand's waver: a slow wander across and along the line
  if (jit) {
    const sd = Math.floor(seed * 13 + (P[0][0] * 7 | 0));
    P = P.map(([x, y], k) => [x + jit * 0.07 * noise1(S[k] / 2.2, sd), y + jit * 0.07 * noise1(S[k] / 2.2, sd + 1)]);
  }
  // slant
  P = P.map(([x, y]) => [x + (y - base) * slant, y]);
  // tangents (one-sided at corners)
  const tan = P.map((p, k) => {
    const a = s.br.has(k) || k === 0 ? p : P[k - 1], b = s.br.has(k + 1) || k === n - 1 ? p : P[k + 1];
    let t = unit(b[0] - a[0], b[1] - a[1]);
    if (a === b) t = [1, 0];
    return t;
  });
  if (n === 1) tan[0] = [0, 1];
  // widths from the direction
  const W = new Float64Array(n);
  if (style.serif) {
    const a = style.axis * Math.PI / 180, ax = -Math.sin(a), ay = Math.cos(a);
    for (let k = 0; k < n; k++) {
      let f = Math.abs(tan[k][0] * ax + tan[k][1] * ay) ** style.power;
      if (s.force === 'hair') f = Math.min(f, 0.16); else if (s.force === 'thick') f = Math.max(f, 0.88);
      W[k] = (style.hair + (style.thick * weight - style.hair) * f);
    }
  } else {
    const ax = slant, ay = 1, al = Math.hypot(ax, ay);
    for (let k = 0; k < n; k++) {
      const down = Math.max(0, -(tan[k][0] * ax + tan[k][1] * ay) / al), f = down ** style.power;
      W[k] = style.hair + (style.thick * weight - style.hair) * f;
      if (jit) W[k] *= 1 + 0.22 * jit * noise1(S[k] / 6, seed + 3);
    }
    // a pointed pen's shade swells in and out: soften the width's changes along the stroke
    const W2 = Float64Array.from(W);
    for (let k = 0; k < n; k++) { let sum = 0, wt = 0; for (let j = Math.max(0, k - 3); j <= Math.min(n - 1, k + 3); j++) { const q = 1 / (1 + Math.abs(j - k)); sum += W[j] * q; wt += q; } W2[k] = sum / wt; }
    W.set(W2);
  }
  // tapers to a hairline at ^ marks
  // (eased only at the far end, so the stroke's edges run straight into the point)
  const hair = style.hair, tipW = style.serif ? Math.max(hair, 0.3 * style.thick * weight) : hair, tipL = style.serif ? 4.5 : 1.8;
  for (const { i, m } of s.marks) if (m === '^') for (let k = 0; k < n; k++) { const d = Math.abs(S[k] - S[i]); if (d < tipL && W[k] > tipW) { const x = d / tipL; W[k] = tipW + (W[k] - tipW) * (1 - (1 - x) * (1 - x)); } }
  const out = [];
  const extra = [], trims = [];
  if (style.serif) {
    const guides = s.glyph?.[0] === 'roman' ? [0, XH_ROMAN, 10.5, -3.6] : s.glyph?.[0] === 'punct' ? [] : [0, CAP];
    for (const end of [0, n - 1]) {
      if (s.closed || n < 2) break;
      const mk = s.marks.find(m => m.i === end)?.m;
      if (mk) continue;
      const y = P[end][1] - base, g = guides.find(g => Math.abs(g - y) < 0.05);
      if (g === undefined) continue;
      const t = end === 0 ? [-tan[0][0], -tan[0][1]] : tan[n - 1];          // pointing out of the stroke at this end
      if (Math.abs(t[1]) < 0.5) continue;                                      // only stems and diagonals take serifs
      const w = W[end], up = t[1] < 0 ? 1 : -1;                                 // the serif sits above a foot, below a head
      // pull the end back so its round cap stops at the guide: points beyond the new end are dropped
      const back = w / 2 / Math.abs(t[1]), cx = P[end][0], cy = P[end][1], ex = cx - t[0] * back, ey = cy - t[1] * back;
      trims.push({ end, ex, ey, t });
      extra.push(...serif(cx, cy, w, up, style, weight, t));
    }
  }
  // balls and beaks
  for (const { i, m } of s.marks) {
    if (m === '*') {
      if (style.jitter) continue;
      const d = style.serif ? style.thick * weight * 1.12 : style.thick * weight * 0.62;
      const t = i === 0 ? [-tan[0][0], -tan[0][1]] : tan[i];
      extra.push({ p: [[P[i][0] - t[0] * d * 0.12, P[i][1] - t[1] * d * 0.12]], w: [d] });
    } else if (m === '|' && style.serif) {
      const y = P[i][1] - base, onGuide = [0, CAP, XH_ROMAN].some(g => Math.abs(g - y) < 0.05);
      const dir = onGuide ? (y > CAP / 2 || Math.abs(y - XH_ROMAN) < 0.05 ? -1 : 1) : (y > CAP / 2 ? 1 : -1);
      // a wedge: its outer edge vertical through the end, widest at the stroke, to a point L away (stacked fine bars)
      const L = onGuide ? 1.55 : 1.25, x = P[i][0] + (i === 0 ? -1 : 1) * tan[i][0] * W[i] * 0.3, y0 = P[i][1], wd = style.thick * weight * 0.62;
      const inward = (i === 0 ? tan[0][0] > 0 : tan[i][0] < 0) ? 1 : -1;     // the wedge leans back along the arm
      extra.push(...bars(y0, dir, L, 0.055, yy => { const k = 1 - yy / L; return [x + inward * wd * k ** 1.6, x]; }));
    }
  }
  let Pw = P.map((p, k) => [p[0], p[1], W[k]]);
  for (const { end, ex, ey, t } of trims.sort((a, b) => b.end - a.end)) {
    // past the new end along t (pointing out): drop, then end exactly there
    const past = q => (q[0] - ex) * t[0] + (q[1] - ey) * t[1] > -1e-9;
    if (end === 0) { let k = 0; while (k < Pw.length - 2 && past(Pw[k])) k++; Pw = [[ex, ey, Pw[k][2]], ...Pw.slice(k)]; }
    else { let k = Pw.length - 1; while (k > 1 && past(Pw[k])) k--; Pw = [...Pw.slice(0, k + 1), [ex, ey, Pw[k][2]]]; }
  }
  out.push({ p: Pw.map(q => [q[0], q[1]]), w: Pw.map(q => q[2]) });
  out.push(...extra);
  return out;
}

/** A region filled with fine horizontal bars from the guide at y0 going `dir` (+1 up, -1 down) for `height`: span(y) gives
 *  the bar's [x0, x1] at y above the guide. Bars are `dy` apart and a little thicker, so they close into one shape (paint
 *  draws strokes, not areas: this is how a concave fillet is drawn). */
function bars(y0, dir, height, dy, span) {
  const out = [], n = Math.max(1, Math.ceil(height / dy)), d = height / n, w = d * 1.25;
  for (let k = 0; k < n; k++) {
    const yy = (k + 0.5) * d, [a, b] = span(yy), lo = Math.min(a, b), hi = Math.max(a, b), r = Math.min(w / 2, (hi - lo) / 2);
    out.push({ p: [[lo + r, y0 + dir * yy], [hi - r, y0 + dir * yy]], w: [Math.min(w, hi - lo + 1e-6), Math.min(w, hi - lo + 1e-6)] });
  }
  return out;
}

/** A bracketed serif at (cx, cy) on the guide, under (up = 1) or over (up = -1) a stem `w` wide whose direction out of the
 *  stroke is t: a hairline slab on the guide, rising in concave fillets to the stem's sides. */
function serif(cx, cy, w, up, style, weight, t = [0, -up]) {
  const h = style.hair * 1.1, R = 0.6 * weight, ext = 0.95 * weight, ty = Math.abs(t[1]) || 1, half = w / 2 / ty, lean = -t[0] / ty;
  const tipL = 0.4;
  return bars(cy, up, h + R, 0.05, y => {
    const c = cx + lean * y;               // the stem's centreline at this height
    let a;                                 // how far the serif reaches beyond the stem's side
    if (y <= h) { a = ext; const tipY = h * (0.5 + 0.5 * 0); if (y > h * 0.5) a = ext - tipL * ((y - h * 0.5) / (h * 0.5)); void tipY; }
    else a = R - Math.sqrt(Math.max(0, R * R - (h + R - y) * (h + R - y)));
    return [c - half - a, c + half + a];
  });
}

/** The text's width in metres without making its strokes' widths (the advance sum; script joins included). */
export function measure(text, opts = {}) { return layout(text, opts).width; }

// ------------------------------------------------------------------------------------------------- clock numerals
const ROMAN_HOURS = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** The dial's numeral for an hour (1..12): IIII for four, as clock dials have it. */
export function romanNumeral(n, { four = 'IIII' } = {}) {
  if (!(n >= 1 && n <= 12 && Number.isInteger(n))) throw new Error(`font: roman numerals for hours 1..12, got ${n}`);
  return n === 4 ? four : ROMAN_HOURS[n];
}

/**
 * The strokes of the clock numeral for n (1..12), upright, centred on the origin (its middle at x = 0, its cap-height box
 * from -size/2 to size/2), in metres. Engraved roman with serifs that meet between letters, as on a chapter ring. With
 * `radius` (m, from the ring's centre to the numeral's middle), the numeral is bent onto the ring: x runs along the arc,
 * so its stems point at a centre `radius` below the origin (the dial's centre at [0, -radius]).
 */
export function roman(n, { size = 0.02, weight = 1.2, radius = 0, tracking = -0.05, four = 'IIII' } = {}) {
  const s = layout(romanNumeral(n, { four }), { size, style: 'roman', weight, tracking });
  const [x0, , x1] = s.bbox, cx = (x0 + x1) / 2, cy = size / 2;
  // on a ring: the projective map that fixes the numeral's middle line and sends its verticals through the ring's centre
  // (0, -radius), so stems are radial while every straight stroke stays straight: x' = x / (1 - y / R), y' = y / (1 - y / R)
  const k = y => (radius > 0 ? 1 / (1 - y / radius) : 1);
  const map = ([x, y]) => { const X = x - cx, Y = y - cy, f = k(Y); return [X * f, Y * f]; };
  const out = s.map(st => ({ p: st.p.map(map), w: st.w.map((w, j) => w * k(st.p[j][1] - cy)) }));
  return decorate(out, [{ x0: -s.width / 2, x1: s.width / 2, y: -cy }]);
}

/** Every character a style can set (for tests and specimen sheets). */
export function charset(style = 'roman') {
  const st = STYLES[style];
  return [...Object.keys(CAPS), ...Object.keys(DIGITS), ...Object.keys(st.script ? LOWER_SCRIPT : LOWER_ROMAN), ...Object.keys(PUNCT)].join('');
}

export default { layout, measure, roman, romanNumeral, charset, STYLES };
