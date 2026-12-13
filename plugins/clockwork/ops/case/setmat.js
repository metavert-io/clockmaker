// case_name: set str prim attributes (mat, part) on every polygon, or on those whose numeric prim attributes match `where`
// (e.g. { face: 3, bevel: 0 }: a board's show face after bevel).
export default {
  name: 'case_name', version: 1, category: 'modify',
  summary: "Set str prim attributes (mat, part, ...) on all polygons or on those matching numeric prim values (where: { face: 3, bevel: 0 }).",
  inputs: { min: 1, max: 1, doc: 'A polygon mesh.' },
  settings: {
    set: { type: 'object', default: {}, doc: "{ mat: 'wood_veneer', part: 'case_door' }" },
    where: { type: 'object', default: {}, doc: 'Numeric prim attributes that must equal these values (a number, or [lo, hi]).' },
    facing: { type: 'array', default: [], doc: 'Also: only polygons whose normal is within acos(cos) of this direction.' },
    cos: { type: 'number', default: 0.9999 },
    mark: { type: 'string', default: '', doc: 'Also write an i32 prim attribute of this name: 1 on the polygons chosen, 0 elsewhere (for blast).' },
  },
  reads: ['prim attributes named in where'], writes: ['prim str attributes named in set', 'detail.named'],
  example: "g.op('clockwork:case_name', 'veneer', door, { set: { mat: 'wood_veneer' }, where: { face: 3, bevel: 0 } })",
  cook(ctx, [src], s) {
    const g = src.clone(), n = g.primCount, conds = Object.entries(s.where).map(([k, v]) => {
      if (!g.prims.has(k)) ctx.fail('missing_attribute', `case_name: no prim attribute '${k}'.`);
      const d = g.prims.data(k); return Array.isArray(v) ? i => d[i] >= v[0] && d[i] <= v[1] : i => d[i] === v;
    });
    if (s.facing?.length === 3) {
      const f = s.facing, fl = Math.hypot(f[0], f[1], f[2]), P = g.P;
      conds.push(i => {
        let x = 0, y = 0, z = 0; const a = g.primStart[i], b = g.primStart[i + 1];
        for (let v = a; v < b; v++) { const p = g.vertPoint[v] * 3, q = g.vertPoint[v + 1 < b ? v + 1 : a] * 3; x += (P[p + 1] - P[q + 1]) * (P[p + 2] + P[q + 2]); y += (P[p + 2] - P[q + 2]) * (P[p] + P[q]); z += (P[p] - P[q]) * (P[p + 1] + P[q + 1]); }
        const l = Math.hypot(x, y, z); return l > 0 && (x * f[0] + y * f[1] + z * f[2]) / (l * fl) > s.cos;
      });
    }
    let hit = 0; const on = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (conds.every(c => c(i))) { on[i] = 1; hit++; }
    if (s.mark) { g.prims.delete(s.mark); g.prims.set(s.mark, 'i32', 1, Int32Array.from(on)); }
    for (const [name, value] of Object.entries(s.set)) {
      const old = g.prims.has(name) && g.prims.get(name).type === 'str' ? g.prims.data(name) : new Array(n).fill('');
      g.prims.delete(name);
      g.prims.set(name, 'str', 1, Array.from({ length: n }, (_, i) => (on[i] ? String(value) : old[i])));
    }
    g.detail.named = { prims: hit };
    return g;
  },
};
