// shapes: closed solids for a clockmaker's parts, from a list of specs: outlines extruded (plates, cocks, the anchor, hands),
// turned solids (arbors, pillars, collets, the barrel), and the cutters a wheel-cutting engine and a drill would take out of
// a blank: cycloidal tooth spaces for wheels, leaf spaces for pinions, a recoil escape wheel's spaces, the crossings between
// spokes, round holes. Cutters come out as separate closed shells that never overlap one another, ready for a boolean
// difference against their blank.
//
// shapes: [{ kind, ..., at: [x, y, z] (moved after), part, mat }]
//   prism    { outline: [[x, y]...], z: [z0, z1] }                  an outline extruded along z
//   disc     { r, z, n, c: [x, y] }                                 a round blank or a drilled hole
//   lathe    { profile: [[r, z]...] (z rising), n, c, closed }      turned about the z axis through c (closed: the profile is a loop)
//   (any)    rot: [rx, ry, rz] radians, x then y then z, before at
//   wheelblank, pinionblank { teeth, module, mate, z, c }          the blank a wheel or pinion is cut from (its crowns' radius)
//   wheel    { teeth, module, mate, z, c, phase }                   the tooth spaces of a cycloidal wheel (cutters)
//   pinion   { teeth, module, z, c, phase }                         the leaf spaces of a pinion (cutters)
//   escape   { teeth, R, z, c, phase, depth, rake }                 a recoil escape wheel's spaces (cutters)
//   crossing { spokes, rimR, hubR, width, hubWidth, z, c, phase }   the windows between a wheel's spokes (cutters)
import { Geometry } from 'daedala';
import { wheelTooth, pinionLeaf, toothSpace, blankRadius, blankOutline, crossings, escapeSpaces, circle, prism, lathe } from '../lib/gearing.js';

const tr = (outline, c = [0, 0]) => outline.map(([x, y]) => [x + c[0], y + c[1]]);

/** The specs as { P, polys, part[], mat[] } (polygons tagged), plus counts. */
export function buildShapes(shapes) {
  const mesh = { P: [], polys: [] }, part = [], mat = [], shell = [], info = [];
  let shells = 0;
  for (const s of shapes) {
    const p0 = mesh.polys.length, v0 = mesh.P.length;
    const z = s.z ?? [0, 0.001], c = s.c ?? [0, 0];
    let n = 0;
    const add = outline => { prism(tr(outline, c), z[0], z[1], mesh); n++; };
    switch (s.kind) {
      case 'prism': add(s.outline); break;
      case 'disc': add(circle(s.r, s.n ?? 64, [0, 0], s.a0 ?? 0)); break;
      case 'lathe': lathe(s.profile, s.n ?? 48, c, mesh, !!s.closed); n++; break;
      case 'wheelblank': { const tooth = wheelTooth({ teeth: s.teeth, module: s.module, mate: s.mate ?? 8 }); add(blankOutline(tooth, s.phase ?? 0)); break; }
      case 'pinionblank': { const leaf = pinionLeaf({ teeth: s.teeth, module: s.module }); add(blankOutline(leaf, s.phase ?? 0)); break; }
      case 'wheel': {
        const tooth = wheelTooth({ teeth: s.teeth, module: s.module, mate: s.mate ?? 8, steps: s.steps ?? 14 });
        for (let k = 0; k < s.teeth; k++) add(toothSpace(tooth, tooth.tipR + s.module * 2, k, s.phase ?? 0));
        info.push({ kind: 'wheel', teeth: s.teeth, R: tooth.R, tipR: tooth.tipR, rootR: tooth.rootR });
        break;
      }
      case 'pinion': {
        const leaf = pinionLeaf({ teeth: s.teeth, module: s.module });
        for (let k = 0; k < s.teeth; k++) add(toothSpace(leaf, leaf.tipR + s.module * 1.5, k, s.phase ?? 0));
        info.push({ kind: 'pinion', teeth: s.teeth, R: leaf.R, tipR: leaf.tipR, rootR: leaf.rootR });
        break;
      }
      case 'escape': for (const sp of escapeSpaces({ teeth: s.teeth, R: s.R, depth: s.depth ?? 0.17, rake: s.rake ?? 0.18, outer: s.R * 1.12, phase: s.phase ?? 0 })) add(sp); break;
      case 'crossing': for (const w of crossings({ spokes: s.spokes, rimR: s.rimR, hubR: s.hubR, width: s.width, hubWidth: s.hubWidth, phase: s.phase ?? 0, round: s.round })) add(w); break;
      default: throw new Error(`clockwork:shapes: unknown kind '${s.kind}'`);
    }
    if (s.rot) {   // Euler angles (radians), x then y then z, about the origin (before at)
      const [rx, ry, rz] = s.rot, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      for (let i = v0; i < mesh.P.length; i += 3) {
        let x = mesh.P[i], y = mesh.P[i + 1], z = mesh.P[i + 2];
        [y, z] = [y * cx - z * sx, y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; [x, y] = [x * cz - y * sz, x * sz + y * cz];
        mesh.P[i] = x; mesh.P[i + 1] = y; mesh.P[i + 2] = z;
      }
    }
    if (s.at) for (let i = v0; i < mesh.P.length; i += 3) { mesh.P[i] += s.at[0]; mesh.P[i + 1] += s.at[1]; mesh.P[i + 2] += s.at[2]; }
    for (let i = p0; i < mesh.polys.length; i++) { part.push(s.part ?? ''); mat.push(s.mat ?? ''); shell.push(shells); }
    shells += n;
  }
  return { mesh, part, mat, shell, shells, info };
}

export default {
  name: 'shapes', version: 1, category: 'make',
  summary: "Closed solids for a clockmaker's parts: outlines extruded, turned solids, and the cutters for wheels (cycloidal tooth spaces), pinions (leaf spaces), a recoil escape wheel, crossings and holes, as separate closed shells for a boolean difference.",
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    shapes: { type: 'array', default: [], doc: 'The specs: [{ kind: prism|disc|lathe|wheel|pinion|escape|crossing, ..., at, part, mat }] (see the op file).' },
  },
  reads: [], writes: ['P', 'polygons (closed shells)', 'prim part, mat (str), shell (i32)', 'detail.shapes'],
  example: "g.op('clockwork:shapes', 'great_cut', [], { shapes: [{ kind: 'wheel', teeth: 96, module: 0.00076, mate: 8, z: [-0.002, 0.002] }] })",
  pitfalls: ['Tooth spaces reach a module or two past the tips: give the blank the tip radius.', 'Outlines must be simple (no self-crossing).'],
  cook(ctx, _inputs, s) {
    if (!s.shapes.length) ctx.fail('no_shapes', 'clockwork:shapes needs at least one shape.');
    let built;
    try { built = buildShapes(s.shapes); } catch (e) { ctx.fail('bad_shape', String(e.message)); }
    const { mesh, part, mat, shell, shells, info } = built;
    const g = Geometry.fromPositions(Float32Array.from(mesh.P));
    g.setPolys(mesh.polys);
    g.prims.set('part', 'str', 1, part); g.prims.set('mat', 'str', 1, mat); g.prims.set('shell', 'i32', 1, Int32Array.from(shell));
    g.detail.shapes = { shells, polygons: mesh.polys.length, gears: info };
    return g;
  },
};
