// Shared helpers for the case's ops: a polygon triangulator (ear clipping, any orientation, no holes), small vector maths,
// and building a Geometry from faces with the grain-frame prim attributes (gaxis, gnorm, gorigin, gseed) and names.
import { Geometry } from 'daedala';

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  unit: a => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-20 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; },
};

/** Signed area of a 2D polygon (positive: counter-clockwise). */
export const area2 = poly => { let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]); return s / 2; };

/** Points closer than eps to their predecessor dropped (and a closing duplicate). */
export function dedupe(poly, eps = 1e-7) {
  const out = [];
  for (const p of poly) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > eps) out.push(p);
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) out.pop();
  return out;
}

/** Ear clipping of a simple polygon: triangles [i, j, k] (indices into poly), counter-clockwise in the polygon's plane. */
export function earclip(poly) {
  const n = poly.length, ccw = area2(poly) > 0, idx = Array.from({ length: n }, (_, i) => (ccw ? i : n - 1 - i)), tris = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => cross(a, b, p) >= -1e-15 && cross(b, c, p) >= -1e-15 && cross(c, a, p) >= -1e-15;   // on an edge blocks too
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = poly[i0], b = poly[i1], c = poly[i2];
      if (cross(a, b, c) <= 1e-16) continue;                                  // reflex or flat
      let ok = true;
      for (const j of idx) { if (j === i0 || j === i1 || j === i2) continue; if (inside(poly[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      tris.push([i0, i1, i2]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) {                                                                // no clean ear: cut the flattest convex corner anyway (keeps the cap closed)
      let best = 0, bv = Infinity;
      for (let k = 0; k < idx.length; k++) { const a = poly[idx[(k + idx.length - 1) % idx.length]], b = poly[idx[k]], c = poly[idx[(k + 1) % idx.length]]; const v = cross(a, b, c); if (v >= -1e-16 && Math.abs(v) < bv) { bv = Math.abs(v); best = k; } }
      tris.push([idx[(best + idx.length - 1) % idx.length], idx[best], idx[(best + 1) % idx.length]]); idx.splice(best, 1);
    }
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
  // tris are counter-clockwise in the plane (idx was reordered to run counter-clockwise)
  return tris;
}

/** A mesh under construction: points, polygons and per-polygon values; build() gives a Geometry. */
export class Builder {
  constructor() { this.P = []; this.F = []; this.attr = []; }
  vert(p) { this.P.push(p); return this.P.length - 1; }
  face(v, a) { this.F.push(v); this.attr.push(a); }
  /** Signed volume of the faces from index f0 on (positive: they face outward). */
  volume(f0 = 0) {
    let vol = 0;
    for (let k = f0; k < this.F.length; k++) { const f = this.F[k], p0 = this.P[f[0]]; for (let i = 1; i + 1 < f.length; i++) vol += V.dot(p0, V.cross(this.P[f[i]], this.P[f[i + 1]])); }
    return vol / 6;
  }
  flipFrom(f0) { for (let k = f0; k < this.F.length; k++) this.F[k].reverse(); }
  build() {
    const g = Geometry.fromPositions(Float32Array.from(this.P.flat()));
    g.setPolys(this.F.map(f => f.slice()), true);
    const n = this.F.length, A = this.attr;
    const v3 = k => { const d = new Float32Array(n * 3); A.forEach((a, i) => d.set(a[k] ?? [0, 0, 0], i * 3)); return d; };
    g.prims.set('gaxis', 'f32', 3, v3('gaxis')); g.prims.set('gnorm', 'f32', 3, v3('gnorm')); g.prims.set('gorigin', 'f32', 3, v3('gorigin'));
    g.prims.set('gseed', 'f32', 1, Float32Array.from(A.map(a => a.gseed ?? 0)));
    g.prims.set('board', 'i32', 1, Int32Array.from(A.map(a => a.board ?? 0)));
    g.prims.set('face', 'i32', 1, Int32Array.from(A.map(a => a.face ?? 0)));
    g.prims.set('mat', 'str', 1, A.map(a => a.mat ?? 'wood_case'));
    g.prims.set('part', 'str', 1, A.map(a => a.part ?? ''));
    return g;
  }
}
