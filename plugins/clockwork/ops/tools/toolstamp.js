// toolstamp: give every face of a part the same prim attributes: names (str: mat, part) and numbers (a frame's axis and
// origin, a seed, a file's cut). For parts whose faces lost theirs (a voxel remesh drops prim attributes) or never had any.
export default {
  name: 'toolstamp', version: 4, category: 'modify',
  summary: 'Set prim attributes on every face: str names (mat, part) and numbers or vectors (gaxis, gorigin, gseed, cut), e.g. after a voxel remesh, which drops them.',
  inputs: { min: 1, max: 1, doc: 'A polygon mesh.' },
  settings: {
    prims: { type: 'object', default: {}, doc: "{ name: value }: a string (str attribute), a number (f32) or an array of numbers (f32xN), the same on every face." },
    drop: { type: 'strings', default: [], doc: 'Attributes removed (point, vertex or prim): what a part need not carry into the file.' },
    largest: { type: 'bool', default: false, doc: 'Keep only the connected piece with the most points (a remesh can leave a detached sliver).' },
    seamsBetween: { type: 'string', default: '', doc: "A prim attribute: polygon sides whose neighbour has another value of it get vertex attribute seam = 1 (for uv's seams: 'seam > 0'), e.g. 'bevel': every face and bevel strip charted on its own." },
    mark: { type: 'object', default: {}, doc: "{ pointAttribute: 'primAttribute' }: a point attribute (f32) 1 where any face using the point has that prim attribute > 0 (e.g. { machpt: 'operand' }: the points of a casting's machined faces), for choosing edges to bevel." },
  },
  reads: ['polygons'],
  writes: ['prim attributes named in prims'],
  example: "g.op('clockwork:toolstamp', 'body_named', remeshed, { prims: { mat: 'iron', part: 'tool_vice', gaxis: [0, 0, 1] } })",
  pitfalls: ['An existing attribute of another type or size is an error: delete it first or use another name.'],
  cook(ctx, [src], s) {
    let g = src.clone();
    for (const name of s.drop) { g.points.delete(name); g.verts.delete(name); g.prims.delete(name); }
    if (s.largest) g = keepLargest(g);
    const n = g.primCount;
    for (const [name, v] of Object.entries(s.prims)) {
      if (typeof v === 'string') { g.prims.delete(name); g.prims.set(name, 'str', 1, new Array(n).fill(v)); continue; }
      const arr = Array.isArray(v) ? v : [v];
      if (!arr.every(Number.isFinite)) ctx.fail('bad_setting', `prims.${name} must be a string, a number or an array of numbers.`);
      const d = new Float32Array(n * arr.length); for (let i = 0; i < n; i++) d.set(arr, i * arr.length);
      g.prims.delete(name); g.prims.set(name, 'f32', arr.length, d);
    }
    for (const [name, from] of Object.entries(s.mark)) {
      if (!g.prims.has(from)) ctx.fail('missing_attribute', `mark.${name}: there is no prim attribute '${from}'.`);
      const src = g.prims.data(from), d = new Float32Array(g.pointCount);
      for (let p = 0; p < n; p++) if (src[p] > 0) for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) d[g.vertPoint[v]] = 1;
      g.points.delete(name); g.points.set(name, 'f32', 1, d);
    }
    if (s.seamsBetween) {
      if (!g.prims.has(s.seamsBetween)) ctx.fail('missing_attribute', `seamsBetween: there is no prim attribute '${s.seamsBetween}'.`);
      const a = g.prims.get(s.seamsBetween), val = p => a.data.slice(p * a.size, (p + 1) * a.size).join(','), sides = new Map(), seam = new Float32Array(g.vertCount);
      for (let p = 0; p < n; p++) { const b0 = g.primStart[p], b1 = g.primStart[p + 1]; for (let v = b0; v < b1; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b1 ? v + 1 : b0], k = i < j ? `${i},${j}` : `${j},${i}`; let l = sides.get(k); if (!l) sides.set(k, (l = [])); l.push([p, v]); } }
      for (const l of sides.values()) if (l.length === 2 && val(l[0][0]) !== val(l[1][0])) { seam[l[0][1]] = 1; seam[l[1][1]] = 1; }
      g.verts.delete('seam'); g.verts.set('seam', 'f32', 1, seam);
    }
    return g;
  },
};
// the connected piece (by shared points) with the most points; the others' polygons and points dropped
function keepLargest(g) {
  const n = g.pointCount, par = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let p = 0; p < g.primCount; p++) { const r = find(g.vertPoint[g.primStart[p]]); for (let v = g.primStart[p] + 1; v < g.primStart[p + 1]; v++) { const q = find(g.vertPoint[v]); if (q !== r) par[q] = r; } }
  const size = new Map(); for (let i = 0; i < n; i++) { const r = find(i); size.set(r, (size.get(r) ?? 0) + 1); }
  if (size.size < 2) return g;
  const best = [...size.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const keep = []; for (let p = 0; p < g.primCount; p++) if (find(g.vertPoint[g.primStart[p]]) === best) keep.push(p);
  // rebuild: kept prims, their points renumbered
  const map = new Int32Array(n).fill(-1), pts = [];
  for (const p of keep) for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) { const i = g.vertPoint[v]; if (map[i] < 0) { map[i] = pts.length; pts.push(i); } }
  const start = new Uint32Array(keep.length + 1), vp = [], vsel = [];
  keep.forEach((p, k) => { for (let v = g.primStart[p]; v < g.primStart[p + 1]; v++) { vp.push(map[g.vertPoint[v]]); vsel.push(v); } start[k + 1] = vp.length; });
  const out = g.clone();
  out.points = g.points.select(pts);
  out.setTopology(start, Uint32Array.from(vp), Uint8Array.from(keep.map(p => g.primClosed[p])));
  for (const a of g.prims.map.values()) out.prims.set(a.name, a.type, a.size, selectRows(a, keep));
  for (const a of g.verts.map.values()) out.verts.set(a.name, a.type, a.size, selectRows(a, vsel));
  return out;
}
const selectRows = (a, rows) => { if (a.type === 'str') return rows.map(r => a.data[r]); const d = new a.data.constructor(rows.length * a.size); rows.forEach((r, k) => { for (let c = 0; c < a.size; c++) d[k * a.size + c] = a.data[r * a.size + c]; }); return d; };
