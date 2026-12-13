// toolpack: several float attributes packed into one vertex attribute (per corner), the sources removed. A WebGPU render
// pipeline takes at most 8 vertex buffers (position, normal and uv among them), and glTF gives each custom attribute its
// own: a material reading the tools' frames, ao and its markers (edge, machined, wear) needs them packed.
export default {
  name: 'toolpack', version: 2, category: 'modify',
  summary: 'Pack up to four float attributes (vertex or point, size 1) into one vertex attribute (f32xN, per corner) and remove them: fewer vertex buffers for a page.',
  inputs: { min: 1, max: 1, doc: 'A polygon mesh.' },
  settings: {
    out: { type: 'string', default: 'marks', doc: 'The vertex attribute written.' },
    fixNormals: { type: 'bool', default: true, doc: "Corner normals (vertex N) shorter than 0.5 (a sliver's, or a corner a merge filled with zeros) replaced by the point's area-weighted normal." },
    from: { type: 'strings', default: ['edge', 'mach', 'wear'], doc: 'The attributes packed, in order (a vertex attribute wins over a point attribute; missing ones are 0).' },
  },
  reads: ['the attributes in from'],
  writes: ['vertex <out>'],
  example: "g.op('clockwork:toolpack', 'vice_packed', part, { out: 'marks', from: ['edge', 'mach', 'wear'] })",
  pitfalls: ['At most four attributes, each of size 1.'],
  cook(ctx, [src], s) {
    if (s.from.length < 1 || s.from.length > 4) ctx.fail('bad_setting', 'from names one to four attributes.');
    const g = src.clone(), nv = g.vertCount, k = s.from.length, d = new Float32Array(nv * k);
    s.from.forEach((name, c) => {
      const va = g.verts.has(name) ? g.verts.get(name) : null, pa = g.points.has(name) ? g.points.get(name) : null;
      if ((va && va.size !== 1) || (!va && pa && pa.size !== 1)) ctx.fail('bad_setting', `'${name}' must have one component.`);
      for (let v = 0; v < nv; v++) d[v * k + c] = va ? va.data[v] : pa ? pa.data[g.vertPoint[v]] : 0;
      g.verts.delete(name); g.points.delete(name);
    });
    g.verts.set(s.out, 'f32', k, d);
    if (s.fixNormals && g.verts.has('N')) {
      const N = g.verts.data('N'), P = g.P, pn = new Float64Array(g.pointCount * 3);
      for (let p = 0; p < g.primCount; p++) {
        const a = g.primStart[p], b = g.primStart[p + 1]; let x = 0, y = 0, z = 0;
        for (let v = a; v < b; v++) { const i = g.vertPoint[v], j = g.vertPoint[v + 1 < b ? v + 1 : a]; x += (P[i * 3 + 1] - P[j * 3 + 1]) * (P[i * 3 + 2] + P[j * 3 + 2]); y += (P[i * 3 + 2] - P[j * 3 + 2]) * (P[i * 3] + P[j * 3]); z += (P[i * 3] - P[j * 3]) * (P[i * 3 + 1] + P[j * 3 + 1]); }
        for (let v = a; v < b; v++) { const i = g.vertPoint[v]; pn[i * 3] += x; pn[i * 3 + 1] += y; pn[i * 3 + 2] += z; }
      }
      let fixed = 0;
      for (let v = 0; v < g.vertCount; v++) {
        if (Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) >= 0.5) continue;
        const i = g.vertPoint[v], l = Math.hypot(pn[i * 3], pn[i * 3 + 1], pn[i * 3 + 2]) || 1;
        N[v * 3] = pn[i * 3] / l; N[v * 3 + 1] = pn[i * 3 + 1] / l; N[v * 3 + 2] = pn[i * 3 + 2] / l; fixed++;
      }
      g.detail.toolpack = { normalsFixed: fixed };
    }
    return g;
  },
};
