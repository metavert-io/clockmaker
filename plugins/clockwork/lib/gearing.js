// Clock gearing: the outlines a wheel-cutting engine leaves, in plain JavaScript (browser-safe, no dependencies).
//
// Clock wheels are cycloidal, not involute (British Standard 978 part 2 and the clockmakers' practice it records): a wheel
// tooth's face above the pitch circle is an epicycloid, the curve traced by a point on a circle rolling round the outside of
// the pitch circle; its flank below is radial. A pinion's leaves have radial flanks and rounded tips. A radial flank is the
// hypocycloid of a circle half the size of its own pitch circle, so if the wheel's faces are rolled by a circle of half the
// PINION's pitch radius, the wheel's face and the pinion's flank are conjugate: the pair turns at a constant ratio while
// they touch (the law of gearing), which is what lets a train of high ratios run on light leaves.
//
// Everything here is 2D: points [x, y] about the wheel's axis, tooth (or space) k centred at angle 2 pi k / N + phase.
// Units are those of the module (m: pitch diameter / teeth).

const TAU = Math.PI * 2;
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const ang = ([x, y]) => Math.atan2(y, x);
const rad = ([x, y]) => Math.hypot(x, y);

/** The proportions used (in modules): wheel tooth thickness at the pitch circle, addendum limit, dedendum; pinion leaf
 *  thickness by leaf count, its rounded addendum, its dedendum. After BS 978-2 (and Rawlings, The Science of Clocks). */
export function proportions(kind, teeth, mate) {
  if (kind === 'pinion') {
    const s = teeth <= 7 ? 1.25 : teeth <= 9 ? 1.18 : 1.05;          // leaf thickness (m)
    return { s, addendum: s / 2 * 1.05, dedendum: 1.42 + 0.45, root: 0.5 };
  }
  return { s: 1.41, addendum: 1.42, dedendum: 1.57 + 0.12, root: 0.5, mate };
}

/** The epicycloid of a circle of radius rho rolling outside a circle of radius R, from the point at angle beta, for roll t. */
export function epicycloid(R, rho, beta, t) {
  const k = (R + rho) / rho;
  return [(R + rho) * Math.cos(beta + t) - rho * Math.cos(beta + k * t), (R + rho) * Math.sin(beta + t) - rho * Math.sin(beta + k * t)];
}

/** One wheel tooth's outline (from the root on its right, up the right flank and face, over the tip, down the left), tooth
 *  centred on angle 0. Returns { pts, tipR, rootR, R, pitch, faceEnd } (faceEnd: the angle where each face meets the tip). */
export function wheelTooth({ teeth: N, module: m, mate = 8, steps = 8, land = 0.36 }) {
  const R = m * N / 2, P = proportions('wheel', N, mate), rho = m * mate / 4, half = P.s * m / 2 / R;
  // the face: the epicycloid from the pitch point at -half, rising toward the tooth's middle; stopped at the addendum
  // limit, or a little short of meeting its mirror (an ogival point with a small round)
  const face = [];
  const tMax = Math.PI;                                       // far more roll than any tooth needs
  let tEnd = 0;
  for (let i = 1; i <= 4000; i++) {
    const t = tMax * i / 4000, p = epicycloid(R, rho, -half, t), a = ang(p);
    if (rad(p) > R + P.addendum * m || a > -half * land) break;   // (a rounded tip about a third of the tooth wide, as cut)
    tEnd = t;
  }
  // sampled finely by roll, then evenly by length (the curve leaves its cusp at the pitch circle very slowly: even roll
  // steps would crowd points there, a few microns apart, which no bevel can work round)
  const fine = []; for (let i = 0; i <= 400; i++) fine.push(epicycloid(R, rho, -half, tEnd * i / 400));
  face.push(...resample(fine, steps));
  const tipR = rad(face[face.length - 1]), tipA = ang(face[face.length - 1]);
  // the flank: radial, from the root circle to the pitch circle
  const rootR = R - P.dedendum * m;
  const right = [polar(rootR, -half), ...face];
  // the tip: a round over the top between the two faces' ends
  const tip = []; for (let i = 1; i < 4; i++) tip.push(polar(tipR + m * 0.12 * Math.sin(Math.PI * i / 4), tipA + (-2 * tipA) * i / 4));
  const left = right.slice().reverse().map(([x, y]) => [x, -y]);
  return { pts: [...right, ...tip, ...left], tipR, rootR, R, pitch: TAU / N, faceEnd: tipA, half };
}

/** A polyline resampled to `n` segments of equal length (its ends kept). */
export function resample(pts, n) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = [pts[0]]; let j = 1;
  for (let k = 1; k < n; k++) { const s = L[L.length - 1] * k / n; while (j < L.length - 1 && L[j] < s) j++; const u = (s - L[j - 1]) / ((L[j] - L[j - 1]) || 1); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u]); }
  out.push(pts[pts.length - 1]);
  return out;
}

/** One pinion leaf (radial flanks, a semicircular tip of the leaf's thickness), centred on angle 0. */
export function pinionLeaf({ teeth: n, module: m, steps = 10 }) {
  const r = m * n / 2, P = proportions('pinion', n), w = P.s * m / 2, rootR = r - P.dedendum * m;
  const half = Math.asin(w / r);
  const right = [], left = [];
  // flank: the leaf's side is a line parallel to its centre line, w from it (a radial flank of the leaf's thickness)
  for (const rr of [rootR, (rootR + r) / 2, r]) right.push([Math.sqrt(Math.max(rr * rr - w * w, 0)), -w]);
  // tip: a half circle of radius w about the pitch point on the centre line, slightly drawn out
  const cx = right[right.length - 1][0];
  const tip = []; for (let i = 1; i < steps; i++) { const a = -Math.PI / 2 + Math.PI * i / steps; tip.push([cx + Math.cos(a) * w * P.addendum * 2 / P.s, Math.sin(a) * w]); }
  for (const p of right.slice().reverse()) left.push([p[0], -p[1]]);
  return { pts: [...right, ...tip, ...left], tipR: cx + w * P.addendum * 2 / P.s, rootR, R: r, pitch: TAU / n, half };
}

/** The space between two neighbouring teeth (k and k+1 of `tooth`), as a closed polygon that also reaches out past the
 *  tips to `outer`, between the two teeth's tip ends: what a fly cutter takes out of the blank in one pass of the engine.
 *  The bottom is rounded (a half circle between the two flanks). Counter-clockwise. */
export function toothSpace(tooth, outer, k = 0, phase = 0) {
  const a0 = phase + tooth.pitch * k, a1 = a0 + tooth.pitch;
  // tooth k's left side and tooth k+1's right side, each stopping one step short of its tip's crown, so neighbouring
  // cutters never touch (the crown between them is left to the blank's edge: blankRadius)
  const n = tooth.pts.length, mid = Math.floor(n / 2);
  const leftOfK = tooth.pts.slice(mid + 1).map(p => rot(p, a0));               // from beside the crown down to the root
  const rightOfNext = tooth.pts.slice(0, mid).map(p => rot(p, a1));             // from the root up to beside the crown
  // the round bottom: a half circle across the gap between the two flank feet, tangent to both (the cutter's round nose)
  const fa = leftOfK[leftOfK.length - 1], fb = rightOfNext[0], bottom = [];
  const cm = [(fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2], rho = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]) / 2;
  const v0 = [(fa[0] - cm[0]) / rho, (fa[1] - cm[1]) / rho], cl = Math.hypot(cm[0], cm[1]), inw = [-cm[0] / cl, -cm[1] / cl];
  for (let i = 1; i < 8; i++) { const u = Math.PI * i / 8; bottom.push([cm[0] + rho * (v0[0] * Math.cos(u) + inw[0] * Math.sin(u)), cm[1] + rho * (v0[1] * Math.cos(u) + inw[1] * Math.sin(u))]); }
  // out past the tips, radially from those two points
  const endK = leftOfK[0], endN = rightOfNext[rightOfNext.length - 1];
  let aK = ang(endK), aN = ang(endN); while (aN < aK) aN += TAU;
  const out = [polar(outer, aN), polar(outer, (aK + aN) / 2), polar(outer, aK)];
  return [...leftOfK, ...bottom, ...rightOfNext, ...out];
}

/** The blank a wheel or pinion is cut from: a polygon through every tooth's crown (so the cut leaves no slivers where the
 *  blank's edge would meet the cutters), and a point out over each space (cut away). */
export function blankOutline(tooth, phase = 0) {
  const n = tooth.pts.length, mid = Math.floor(n / 2), N = Math.round(TAU / tooth.pitch), out = [];
  const crown = [tooth.pts[mid - 1], tooth.pts[mid], tooth.pts[mid + 1]], over = Math.max(...crown.map(rad)) * 1.0005;
  for (let k = 0; k < N; k++) { const a = phase + tooth.pitch * k; for (const p of crown) out.push(rot(p, a)); out.push(polar(over, a + tooth.pitch / 2)); }
  return out;
}

/** The radius to make a blank so the teeth keep their rounded crowns (the cutters stop one step either side of each). */
export function blankRadius(tooth) {
  const n = tooth.pts.length, mid = Math.floor(n / 2);
  return Math.min(rad(tooth.pts[mid - 1]), rad(tooth.pts[mid + 1])) + (rad(tooth.pts[mid]) - Math.min(rad(tooth.pts[mid - 1]), rad(tooth.pts[mid + 1]))) * 0.6;
}

/** Crossings: the windows between the spokes of a wheel (`spokes` of them), from the rim's inside (rimR) to the hub (hubR),
 *  spokes `width` wide at the rim and `hubWidth` at the hub, corners rounded by `round`. Counter-clockwise polygons. */
export function crossings({ spokes = 4, rimR, hubR, width, hubWidth = width * 1.3, round = width * 0.35, phase = 0, steps = 28 }) {
  const out = [];
  for (let j = 0; j < spokes; j++) {
    const a0 = phase + TAU * j / spokes, a1 = phase + TAU * (j + 1) / spokes;
    const ro0 = a0 + Math.asin(width / 2 / rimR), ro1 = a1 - Math.asin(width / 2 / rimR);
    const ri0 = a0 + Math.asin(hubWidth / 2 / hubR), ri1 = a1 - Math.asin(hubWidth / 2 / hubR);
    const sharp = [];
    for (let i = 0; i <= steps; i++) sharp.push(polar(rimR, ro0 + (ro1 - ro0) * i / steps));
    for (let i = 0; i <= 6; i++) sharp.push(polar(hubR, ri1 + (ri0 - ri1) * i / 6));
    out.push(roundCorners(sharp, [0, steps, steps + 1, sharp.length - 1], round));
  }
  return out;
}

/** Round the given corners of a polygon by quadratic fillets of up to `r` (limited to 45 % of each side). */
export function roundCorners(poly, corners, r, steps = 5) {
  const set = new Set(corners), out = [];
  poly.forEach((p, i) => {
    if (!set.has(i)) { out.push(p); return; }
    const a = poly[(i - 1 + poly.length) % poly.length], b = poly[(i + 1) % poly.length];
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const d = Math.min(r, lu * 0.45, lv * 0.45), A = [p[0] + u[0] / lu * d, p[1] + u[1] / lu * d], B = [p[0] + v[0] / lv * d, p[1] + v[1] / lv * d];
    for (let k = 0; k <= steps; k++) { const s = k / steps; out.push([(1 - s) ** 2 * A[0] + 2 * s * (1 - s) * p[0] + s * s * B[0], (1 - s) ** 2 * A[1] + 2 * s * (1 - s) * p[1] + s * s * B[1]]); }
  });
  return out;
}

/** A circle as a polygon (counter-clockwise). */
export const circle = (r, n = 48, c = [0, 0], a0 = 0) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(a0 + TAU * i / n), c[1] + r * Math.sin(a0 + TAU * i / n)]);

/** The escape wheel of a recoil (anchor) escapement: `teeth` teeth, tips on radius R, each tooth's front face raked
 *  forward by `rake` (radians) from radial, its back a curve down to the root at `depth` of R. The wheel turns
 *  counter-clockwise (the faces lead). Returns the spaces as polygons (reaching out to `outer`). */
export function escapeSpaces({ teeth = 30, R, depth = 0.17, rake = 0.18, outer, phase = 0, tipLand = 0.006 }) {
  const p = TAU / teeth, rr = R * (1 - depth);
  // one space, between the tooth whose tip is at angle 0 and the next at p (all angles inside [0, p]: no wrap), then turned
  // round into each place
  const face = [];                                             // the next tooth's face: from its tip in toward the root
  for (let i = 0; i <= 6; i++) { const u = i / 6, r = R - (R - rr) * u; face.push(polar(r, p - rake * u * (R - rr) / R * 2.2)); }
  const footA = ang(face[face.length - 1]), b0 = tipLand * 2, back = [];   // this tooth's back: from its tip down to the root
  for (let i = 0; i <= 10; i++) { const u = i / 10, r = R - (R - rr) * (u ** 0.65), aa = b0 + (footA - b0 - 0.012) * u; back.push(polar(r, aa)); }
  const one = [polar(outer, tipLand), ...back, polar(rr * 0.995, footA - 0.006), ...face.slice().reverse(), polar(outer, p), polar(outer, (tipLand + p) / 2)];
  const base = area(one) < 0 ? one.slice().reverse() : one;
  return Array.from({ length: teeth }, (_, k) => base.map(q => rot(q, phase + p * k)));
}

export function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; s += x1 * y2 - x2 * y1; } return s / 2; }

/** Centre distance of a mesh: (N1 + N2) m / 2. */
export const centreDistance = (m, a, b) => (m * (a + b)) / 2;

/** Ear clipping of a simple polygon (any winding) into triangles of indices. */
export function earClip(poly) {
  const n = poly.length, idx = [...Array(n).keys()], out = [];
  const ccw = area(poly) > 0;
  const cr = (a, b, c) => { const v = (poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[b][1] - poly[a][1]) * (poly[c][0] - poly[a][0]); return ccw ? v : -v; };
  const inside = (a, b, c, p) => cr(a, b, p) >= -1e-18 && cr(b, c, p) >= -1e-18 && cr(c, a, p) >= -1e-18;
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
      if (cr(a, b, c) <= 1e-20) continue;
      let ok = true;
      for (const q of idx) { if (q === a || q === b || q === c) continue; if (inside(a, b, c, q)) { ok = false; break; } }
      if (!ok) continue;
      out.push(ccw ? [a, b, c] : [a, c, b]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) { for (let k = 1; k + 1 < idx.length; k++) out.push(ccw ? [idx[0], idx[k], idx[k + 1]] : [idx[0], idx[k + 1], idx[k]]); return out; }
  }
  if (idx.length === 3) out.push(ccw ? [idx[0], idx[1], idx[2]] : [idx[0], idx[2], idx[1]]);
  return out;
}

/** A closed prism along z from z0 to z1 over a simple outline ([x, y] pairs): side quads and ear-clipped caps, facing out.
 *  Appends to { P: [], polys: [] } and returns it. */
export function prism(outline, z0, z1, mesh = { P: [], polys: [] }) {
  if (z0 > z1) [z0, z1] = [z1, z0];
  const poly = area(outline) < 0 ? outline.slice().reverse() : outline, n = poly.length, o = mesh.P.length / 3;
  for (const [x, y] of poly) mesh.P.push(x, y, z0);
  for (const [x, y] of poly) mesh.P.push(x, y, z1);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; mesh.polys.push([o + i, o + j, o + n + j, o + n + i]); }
  for (const [a, b, c] of earClip(poly)) { mesh.polys.push([o + n + a, o + n + b, o + n + c]); mesh.polys.push([o + c, o + b, o + a]); }
  return mesh;
}

/** A closed solid of revolution about z: profile [[r, z], ...] from the axis (r = 0 at both ends, or not: open ends are
 *  capped), `n` sides, centred at (cx, cy). */
export function lathe(profile, n = 48, c = [0, 0], mesh = { P: [], polys: [] }, closed = false) {
  const o = mesh.P.length / 3, m = profile.length;
  for (let i = 0; i < n; i++) { const a = TAU * i / n, ca = Math.cos(a), sa = Math.sin(a); for (const [r, z] of profile) mesh.P.push(c[0] + r * ca, c[1] + r * sa, z); }
  for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; for (let k = 0; k + 1 < m; k++) { const a = o + i * m + k, b = o + i2 * m + k; mesh.polys.push([a, b, b + 1, a + 1]); } }
  if (closed) { for (let i = 0; i < n; i++) { const i2 = (i + 1) % n, a = o + i * m + m - 1, b = o + i2 * m + m - 1; mesh.polys.push([a, b, o + i2 * m, o + i * m]); } return mesh; }
  // caps (the profile's first and last points, if off the axis)
  const capAt = (k, flip) => { const ring = []; for (let i = 0; i < n; i++) ring.push(o + i * m + k); mesh.polys.push(flip ? ring.reverse() : ring); };
  capAt(0, true); capAt(m - 1, false);
  return mesh;
}
