// The workshop's room: limewashed walls and ceiling over old pine floorboards and oak beams, painted
// skirting, the window in the back wall (a deep splayed reveal, a stone sill, a box-framed sash window of eight over eight
// crown-glass panes, one with its bullseye) and the dusk outside it (a sky panel the page shades, three layers of rooftops and
// chimneys as silhouettes, a few lit windows). Everything is placed from scenes/layout.ts; the back wall's inner face is
// z = 0, the floor y = 0.
//
// Materials (web/src/mats/room.js): plaster, wood_floor (web/src/mats/wood.js, through grainframe), room_beam (oak,
// through grainframe), room_paint (skirting), room_sash (the window's paint), stone_sill, glass_window, sky, room_roofs,
// room_litwin.
import { graph } from 'daedala';
import * as L from './layout.ts';

// ------------------------------------------------------------------ the shell: walls, ceiling, reveal (plaster)
// The window opening: at the frame it is WINDOW; toward the room the jambs splay out and the head rises (a deep reveal).
export const REVEAL = { splay: 0.075, rise: 0.05, frame: [-0.30, -0.22], sillThick: 0.055, sillNose: 0.035, horns: 0.04 };

const walls = ({ kit, params: p }) => {
  const { R, W, Rv } = p, fbm = kit.noise.fbm, m = kit.mesh(), smooth = kit.smooth;
  const lines = (a, b, step, keep) => { const s = new Set([a, b, ...keep.filter(x => x > a && x < b)]); const n = Math.ceil((b - a) / step); for (let k = 1; k < n; k++) s.add(a + (b - a) * k / n); return [...s].sort((u, v) => u - v); };
  // a wall: rows of points over (s, t) in its plane; holes skipped; points pushed along the normal by a slow unevenness that
  // dies away at the wall's edges (so walls meet), and lime built up in the corners
  const wall = (origin, eu, ev, nrm, su, sv, keepU, keepV, hole, seed) => {
    const us = lines(0, su, 0.11, keepU), vs = lines(0, sv, 0.11, keepV), rows = [];
    for (const v of vs) rows.push(us.map(u => {
      const edge = smooth(Math.min(u, su - u) / 0.25) * smooth(Math.min(v, sv - v) / 0.25);
      const q = [origin[0] + eu[0] * u + ev[0] * v, origin[1] + eu[1] * u + ev[1] * v, origin[2] + eu[2] * u + ev[2] * v];
      const d = (0.006 * fbm(q, 0.9, seed, 3) + 0.0018 * fbm(q, 4.5, seed + 1, 2)) * edge;
      return [q[0] + nrm[0] * d, q[1] + nrm[1] * d, q[2] + nrm[2] * d];
    }));
    const I = rows.map(r => r.map(q => m.vert(q)));
    m.quads(I, 'plaster', { skip: hole ? (i, j) => { const u = (us[j] + us[j + 1]) / 2, v = (vs[i] + vs[i + 1]) / 2; return hole(u, v); } : null });
  };
  const xa0 = W.x0 - Rv.splay, xa1 = W.x1 + Rv.splay, yb0 = W.y0 - Rv.sillThick, yb1 = W.y1 + Rv.rise;
  // back wall (inner face z = 0, facing +z): u along +x, v up; the opening as a hole
  wall([R.x0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], R.x1 - R.x0, R.height, [xa0 - R.x0, xa1 - R.x0], [yb0, yb1],
    (u, v) => u > xa0 - R.x0 && u < xa1 - R.x0 && v > yb0 && v < yb1, 11);
  // left wall (x = x0, facing +x): u along -z... built from the back corner toward the room's front
  wall([R.x0, 0, R.z1], [0, 0, -1], [0, 1, 0], [1, 0, 0], R.z1 - R.z0, R.height, [], [], null, 12);
  wall([R.x1, 0, R.z0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], R.z1 - R.z0, R.height, [], [], null, 13);
  wall([R.x1, 0, R.z1], [-1, 0, 0], [0, 1, 0], [0, 0, -1], R.x1 - R.x0, R.height, [], [], null, 14);
  // ceiling (facing down)
  wall([R.x0, R.height, R.z0], [1, 0, 0], [0, 0, 1], [0, -1, 0], R.x1 - R.x0, R.z1 - R.z0, [], [], null, 15);
  // the reveal: jambs, soffit, the exterior reveal beyond the frame, and the wall's outer face round the window
  const zf0 = Rv.frame[1], zf1 = Rv.frame[0], zo = -R.wall;
  const strip = (a, b, c, d, nu, nv, mat = 'plaster') => {        // a bilinear patch a-b (u) / a-d (v), subdivided
    const rows = [];
    for (let j = 0; j <= nv; j++) { const t = j / nv, row = []; for (let i = 0; i <= nu; i++) { const s = i / nu; const p0 = kit.V.lerp(a, b, s), p1 = kit.V.lerp(d, c, s); row.push(kit.V.lerp(p0, p1, t)); } rows.push(row); }
    m.grid(rows, mat);
  };
  strip([xa0, yb0, 0], [W.x0, yb0, zf0], [W.x0, W.y1, zf0], [xa0, yb1, 0], 3, 12);              // left jamb (faces +x)
  strip([xa1, yb1, 0], [W.x1, W.y1, zf0], [W.x1, yb0, zf0], [xa1, yb0, 0], 3, 12);              // right jamb (faces -x)
  strip([xa0, yb1, 0], [W.x0, W.y1, zf0], [W.x1, W.y1, zf0], [xa1, yb1, 0], 3, 14);             // soffit (faces down)
  strip([W.x0, W.y0, zf1], [W.x0, W.y0, zo], [W.x0, W.y1, zo], [W.x0, W.y1, zf1], 1, 8, 'room_ext');   // outer reveal
  strip([W.x1, W.y1, zf1], [W.x1, W.y1, zo], [W.x1, W.y0, zo], [W.x1, W.y0, zf1], 1, 8, 'room_ext');
  strip([W.x0, W.y1, zf1], [W.x0, W.y1, zo], [W.x1, W.y1, zo], [W.x1, W.y1, zf1], 1, 8, 'room_ext');
  // the outside face round the window (facing -z, seen only at a slant through the glass)
  const ox0 = W.x0 - 1.0, ox1 = W.x1 + 1.0, oy0 = W.y0 - 1.0, oy1 = Math.min(W.y1 + 0.9, p.R.height), ring = [];
  for (const y of [oy0, W.y0, W.y1, oy1]) ring.push([ox1, W.x1, W.x0, ox0].map(x => m.vert([x, y, zo])));
  m.quads(ring, 'room_ext', { skip: (i, j) => i === 1 && j === 1 });
  return m.part('room_walls');
};

// ------------------------------------------------------------------ floorboards: old pine, along z, each its own board
const floor = ({ kit, params: p }) => {
  const { R } = p, rnd = kit.rng(71), m = kit.mesh(), fbm = kit.noise.fbm;
  const boards = [];
  let x = R.x0 - 0.01;
  while (x < R.x1 + 0.01) {
    const w = 0.165 + rnd() * 0.1, x1 = Math.min(x + w, R.x1 + 0.01);
    // most boards run the room's depth in one length; some are joined (a butt joint over a joist)
    const cut = rnd() < 0.45 ? R.z0 + 0.6 + rnd() * (R.z1 - R.z0 - 1.2) : null;
    const spans = cut ? [[R.z0 - 0.01, cut], [cut, R.z1 + 0.01]] : [[R.z0 - 0.01, R.z1 + 0.01]];
    for (const [z0, z1] of spans) boards.push({ x0: x, x1, z0, z1, dy: (rnd() - 0.5) * 0.0012, tilt: (rnd() - 0.5) * 0.004, cup: 0.0004 + rnd() * 0.0008, seed: boards.length * 0.6180339 % 1 });
    x = x1;
  }
  const faceBoard = [];
  boards.forEach((b, k) => {
    const gap = 0.0016 + rnd() * 0.0016, w = b.x1 - b.x0 - gap, len = b.z1 - b.z0 - 0.0012, T = 0.022;
    const g = kit.rbox(w, T, len, { r: 0.0022, seg: [6, 1, Math.max(2, Math.round(len / 0.25))], mat: 'wood_floor' });
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    g.warp(q => {
      const u = q[0] / (w / 2);
      const wave = 0.0007 * fbm([cx + q[0], 0, cz + q[2]], 0.7, k, 2);                 // the board not quite flat along its length
      return [q[0], q[1] - T / 2 + b.dy + b.tilt * q[0] - b.cup * (1 - u * u) * (q[1] > 0 ? 1 : 0) + wave, q[2]];
    });
    g.move(cx, 0, cz);
    const f0 = m.F.length; m.add(g); for (let f = f0; f < m.F.length; f++) faceBoard.push(k);
  });
  m.part('room_floor');
  const out = m.build();
  const n = m.F.length, gaxis = new Float32Array(n * 3), gnorm = new Float32Array(n * 3), gorigin = new Float32Array(n * 3), gseed = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    const b = boards[faceBoard[f]];
    gaxis.set([0, 0, 1], f * 3); gnorm.set([0, 1, 0], f * 3); gorigin.set([(b.x0 + b.x1) / 2 + 0.07, -0.004, b.z0 - 0.3], f * 3); gseed[f] = b.seed;
  }
  out.primAttribs.gaxis = { type: 'f32x3', data: gaxis }; out.primAttribs.gnorm = { type: 'f32x3', data: gnorm };
  out.primAttribs.gorigin = { type: 'f32x3', data: gorigin }; out.primAttribs.gseed = { type: 'f32', data: gseed };
  return out;
};

// ------------------------------------------------------------------ the ceiling's oak beams (adzed, chamfered) and the skirting
const beams = ({ kit, params: p }) => {
  const { R } = p, m = kit.mesh(), fbm = kit.noise.fbm, faceBeam = [], zs = [0.55, 1.4, 2.25, 3.05], info = [];
  zs.forEach((zc, k) => {
    const w = 0.17 + 0.02 * (k % 2), d = 0.2, len = R.x1 - R.x0 + 0.02;
    const g = kit.rbox(len, d, w, { r: 0.012, seg: [Math.round(len / 0.12), 3, 3], mat: 'room_beam' });
    g.warp(q => {
      // hewn: the faces wander, the arrises are uneven, and the beam sags a little in the middle
      const s = (q[0] / len) * 2, sag = 0.008 * (1 - s * s);
      const side = Math.abs(q[2]) > w * 0.4 ? 1 : 0, under = q[1] < -d * 0.4 ? 1 : 0;
      const dz = side * Math.sign(q[2]) * (0.004 * fbm([q[0], q[1], k], 1.6, 20 + k, 3) + 0.0015 * fbm([q[0] * 4, q[1], k], 6, 30 + k, 2));
      const dy = under * (0.004 * fbm([q[0], k, q[2]], 1.4, 40 + k, 3) + 0.0018 * fbm([q[0], k, q[2] * 3], 9, 50 + k, 2));
      return [q[0], q[1] - sag - dy * 1, q[2] + dz];
    });
    g.move((R.x0 + R.x1) / 2, R.height - d / 2 + 0.004, zc);
    const f0 = m.F.length; m.add(g); for (let f = f0; f < m.F.length; f++) faceBeam.push(k);
    info.push({ zc, w });
  });
  m.part('room_beams');
  const out = m.build(), n = m.F.length;
  const gaxis = new Float32Array(n * 3), gnorm = new Float32Array(n * 3), gorigin = new Float32Array(n * 3), gseed = new Float32Array(n);
  for (let f = 0; f < n; f++) { const b = info[faceBeam[f]]; gaxis.set([1, 0, 0], f * 3); gnorm.set([0, -1, 0], f * 3); gorigin.set([R.x0 - 0.4, R.height - 0.3, b.zc + 0.05], f * 3); gseed[f] = 0.13 + faceBeam[f] * 0.271; }
  out.primAttribs.gaxis = { type: 'f32x3', data: gaxis }; out.primAttribs.gnorm = { type: 'f32x3', data: gnorm };
  out.primAttribs.gorigin = { type: 'f32x3', data: gorigin }; out.primAttribs.gseed = { type: 'f32', data: gseed };
  return out;
};

const skirting = ({ kit, params: p }) => {
  const { R } = p, m = kit.mesh();
  // the profile (out from the wall, up): a plain board with a rounded ovolo and a bead on top
  const prof = [[0, 0], [0.02, 0], [0.02, 0.118], [0.0195, 0.124], [0.018, 0.129], [0.015, 0.133], [0.0115, 0.1355], [0.0095, 0.137], [0.0095, 0.141], [0.008, 0.1445], [0.005, 0.146], [0.0015, 0.1465], [0, 0.1465]];
  const run = (a, b, out) => {     // along the wall from a to b (x, z), the room on the side `out` points to
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
    const rows = prof.map(([o, y]) => Array.from({ length: n + 1 }, (_, k) => { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; return [x + out[0] * o, y, z + out[1] * o]; }));
    m.grid(rows, 'room_paint', {});         // faces turn toward the room (along x up the profile)
  };
  run([R.x0, R.z1], [R.x0, R.z0], [1, 0]);
  run([R.x0, R.z0], [R.x1, R.z0], [0, 1]);
  run([R.x1, R.z0], [R.x1, R.z1], [-1, 0]);
  run([R.x1, R.z1], [p.D.x1 + 0.07, R.z1], [0, -1]);           // (the front wall's run stops at the door's architrave)
  run([p.D.x0 - 0.07, R.z1], [R.x0, R.z1], [0, -1]);
  return m.part('room_skirting');
};

// ------------------------------------------------------------------ the door in the front wall (behind the clockmaker)
// A ledged and braced door of five pine boards (V-jointed), its ledges and braces toward the room, long iron strap hinges and a
// thumb latch; a painted architrave round it. Materials: wood_pine (grain frames), iron, room_paint.
export const DOOR = { x0: -1.25, x1: -0.42, h: 1.96 };
const door = ({ kit, params: p }) => {
  const { R, D } = p, m = kit.mesh(), z = R.z1, boardFaces = [], info = [];
  const n = 5, w = (D.x1 - D.x0) / n, T = 0.024, zf = z - 0.012;       // the boards' room face at zf
  const addB = (g, ax, seed) => { const f0 = m.F.length; m.add(g); for (let f = f0; f < m.F.length; f++) { boardFaces.push(f); info.push([ax, seed]); } };
  for (let k = 0; k < n; k++) {
    const g = kit.rbox(w - 0.003, D.h - 0.004, T, { r: 0.0035, seg: [2, 12, 1], mat: 'wood_pine' });
    g.warp(q => [q[0], q[1], q[2] + 0.0008 * Math.sin(q[1] * 3 + k)]);
    addB(g.move(D.x0 + w * (k + 0.5), D.h / 2, zf + T / 2), [0, 1, 0], 0.11 + k * 0.17);
  }
  // ledges (horizontal) and braces (diagonal) on the room side
  const ledge = (y) => kit.rbox(D.x1 - D.x0 - 0.06, 0.13, 0.022, { r: 0.004, mat: 'wood_pine' }).move((D.x0 + D.x1) / 2, y, zf - 0.011);
  for (const [y, sd] of [[0.2, 0.93], [0.98, 0.71], [1.76, 0.57]]) addB(ledge(y), [1, 0, 0], sd);
  for (const [y0, y1, sd] of [[0.27, 0.91, 0.33], [1.05, 1.69, 0.49]]) {
    const dx = D.x1 - D.x0 - 0.2, dy = y1 - y0, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
    const g = kit.rbox(L, 0.11, 0.02, { r: 0.004, mat: 'wood_pine' }).rot('z', -a).move((D.x0 + D.x1) / 2, (y0 + y1) / 2, zf - 0.011);
    addB(g, [Math.cos(-a * Math.PI / 180), Math.sin(-a * Math.PI / 180), 0], sd);
  }
  // strap hinges on the ledges (hinge side at x1), a thumb latch on the other
  for (const y of [0.2, 1.76]) {
    const strap = kit.mesh(), pts = 12, rows = [];
    for (let i = 0; i <= pts; i++) { const t = i / pts, x = D.x1 + 0.03 - t * 0.55, hw = 0.022 - 0.012 * t; rows.push([[x, y - hw, zf - 0.0235], [x, y + hw, zf - 0.0235]]); }
    const I = strap.grid(rows, 'iron'); void I;
    m.add(kit.rbox(0.55, 0.04, 0.003, { r: 0.0012, mat: 'iron' }).move(D.x1 + 0.03 - 0.275, y, zf - 0.0235).part('room_door_iron'));
    for (let k = 0; k < 4; k++) m.add(kit.lathe([[0, 0], [0.006, 0], [0.005, 0.003], [0, 0.004]], 12, { mat: 'iron', axis: 'z' }).rot('y', 180).move(D.x1 - 0.04 - k * 0.12, y, zf - 0.025).part('room_door_iron'));
    m.add(kit.lathe([[0, -0.05], [0.009, -0.05], [0.009, 0.05], [0, 0.05]], 12, { mat: 'iron', axis: 'y' }).move(D.x1 + 0.035, y, zf - 0.012).part('room_door_iron'));
  }
  const lx = D.x0 + 0.09, ly = 1.02;
  m.add(kit.rbox(0.03, 0.2, 0.004, { r: 0.002, mat: 'iron' }).move(lx, ly, zf - 0.002).part('room_door_iron'));
  m.add(kit.tube([[lx, ly + 0.06, zf - 0.004], [lx, ly + 0.07, zf - 0.03], [lx, ly - 0.05, zf - 0.035], [lx, ly - 0.07, zf - 0.004]], 0.004, { sides: 8, mat: 'iron' }).part('room_door_iron'));
  m.add(kit.rbox(0.16, 0.012, 0.006, { r: 0.002, mat: 'iron' }).move(lx + 0.05, ly + 0.12, zf - 0.006).part('room_door_iron'));
  // the architrave: a moulded frame round the opening
  const arch = kit.mesh(), prof = [[0, 0], [0.0, 0.018], [0.01, 0.02], [0.03, 0.02], [0.045, 0.016], [0.06, 0.008], [0.075, 0.0]];
  const runA = (a, b, out) => { const rows = prof.map(([o, d]) => [a, b].map(([x, y]) => [x + out[0] * o, y + out[1] * o, z - d])); arch.grid(rows, 'room_paint'); };
  runA([D.x0 - 0.005, 0], [D.x0 - 0.005, D.h + 0.005], [-1, 0]);
  runA([D.x1 + 0.005, D.h + 0.005], [D.x1 + 0.005, 0], [1, 0]);
  runA([D.x0 - 0.08, D.h + 0.005], [D.x1 + 0.08, D.h + 0.005], [0, 1]);
  m.add(arch.flip().part('room_door_architrave'));          // (the profile runs build inward-facing: turned over)
  m.part = m.part;
  const out = m.build(), nF = m.F.length;
  const gaxis = new Float32Array(nF * 3), gnorm = new Float32Array(nF * 3), gorigin = new Float32Array(nF * 3), gseed = new Float32Array(nF);
  for (let f = 0; f < nF; f++) { gaxis.set([0, 1, 0], f * 3); gnorm.set([0, 0, -1], f * 3); gorigin.set([D.x0, 0, zf], f * 3); gseed[f] = 0.5; }
  boardFaces.forEach((f, k) => { gaxis.set(info[k][0], f * 3); gseed[f] = info[k][1]; });
  out.primAttribs.gaxis = { type: 'f32x3', data: gaxis }; out.primAttribs.gnorm = { type: 'f32x3', data: gnorm };
  out.primAttribs.gorigin = { type: 'f32x3', data: gorigin }; out.primAttribs.gseed = { type: 'f32', data: gseed };
  // parts: the boards, ledges and braces are the door
  const parts = out.primAttribs.part.data;
  for (let f = 0; f < nF; f++) if (!parts[f]) parts[f] = 'room_door';
  return out;
};
export function buildDoor(g: any) {
  return g.once('room_door', () => {
    const raw = g.generate('room_door', { params: { R: L.ROOM, D: DOOR }, code: door });
    const unwrapped = g.uv('room_door_uv', raw, { resolution: 2048, padding: 2, angle: 50 });
    return g.op('clockwork:grainframe', 'room_door_grain', unwrapped);
  });
}

/** The room's shell: walls and ceiling (plaster), floor (pine boards with grain frames), beams (oak, grain frames), skirting. */
export function buildShell(g: any) {
  return g.once('room_shell', () => {
    const params = { R: L.ROOM, W: L.WINDOW, Rv: REVEAL };
    const wallsG = g.generate('room_walls', { params, code: walls, seed: 3 });
    const floorG = g.generate('room_floor', { params: { R: L.ROOM }, code: floor, seed: 5 });
    const beamsG = g.generate('room_beams', { params: { R: L.ROOM }, code: beams, seed: 7 });
    const skirtG = g.generate('room_skirting', { params: { R: L.ROOM, D: DOOR }, code: skirting });
    const floorUv = g.uv('room_floor_uv', floorG, { resolution: 2048, padding: 2, angle: 50 });
    const floorGrain = g.op('clockwork:grainframe', 'room_floor_grain', floorUv);
    const beamsUv = g.uv('room_beams_uv', beamsG, { resolution: 2048, padding: 2, angle: 50 });
    const beamsGrain = g.op('clockwork:grainframe', 'room_beams_grain', beamsUv);
    return { walls: wallsG, floor: floorGrain, beams: beamsGrain, skirting: skirtG };
  });
}

// ------------------------------------------------------------------ the window: stone sill, box frame, two sashes, crown glass
const sill = ({ kit, params: p }) => {
  const { W, Rv } = p, xa0 = W.x0 - Rv.splay - Rv.horns, xa1 = W.x1 + Rv.splay + Rv.horns, T = Rv.sillThick, z0 = Rv.frame[1] - 0.005, z1 = Rv.sillNose;
  const g = kit.rbox(xa1 - xa0, T, z1 - z0, { r: 0.006, seg: [24, 2, 6], mat: 'stone_sill' });
  const fbm = kit.noise.fbm;
  g.warp(q => {
    const top = q[1] > T * 0.3, front = q[2] > (z1 - z0) / 2 - 0.012;
    const wear = top ? -0.0012 * Math.exp(-((q[0] / 0.35) ** 2)) * kit.smooth((q[2] + (z1 - z0) / 2 - 0.05) / 0.15) : 0;
    const chip = front ? 0.0015 * Math.min(0, fbm(q, 22, 3, 2) + 0.2) : 0;
    return [q[0], q[1] + wear + chip * (top ? 1 : 0.5) + 0.0005 * fbm(q, 9, 5, 2), q[2] + chip];
  });
  g.move((xa0 + xa1) / 2, W.y0 - T / 2, (z0 + z1) / 2);
  return g.part('room_sill');
};

const sash = ({ kit, params: p, detail }) => {
  p = { ...p, detail };
  const { W, Rv, S } = p, m = kit.mesh(), zf0 = Rv.frame[1], zf1 = Rv.frame[0];
  const box = (x0, x1, y0, y1, z0, z1, r = 0.003, mat = 'room_sash') => m.add(kit.rbox(x1 - x0, y1 - y0, z1 - z0, { r, mat }).move((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  // the box frame: pulley stiles, head, the oak sill sloping out, staff beads on the room side, parting beads between sashes
  const fw = S.frame, x0 = W.x0, x1 = W.x1, y0 = W.y0, y1 = W.y1;
  box(x0, x0 + fw, y0, y1, zf1, zf0); box(x1 - fw, x1, y0, y1, zf1, zf0); box(x0, x1, y1 - S.head, y1, zf1, zf0);
  const fs = kit.rbox(x1 - x0, 0.045, zf0 - (-p.R.wall) + 0.03, { r: 0.004, seg: [1, 1, 4], mat: 'room_sash' });
  fs.warp(q => [q[0], q[1] + (q[1] > 0 ? -0.022 * Math.max(0, -(q[2]) / 0.14) : 0), q[2]]);      // the weathered slope outside
  m.add(fs.move((x0 + x1) / 2, y0 + 0.0225 - 0.012, (zf0 + 0.02 + -p.R.wall - 0.01) / 2));
  const bead = 0.018;
  box(x0 + fw - 0.002, x0 + fw + bead, y0 + 0.033, y1 - S.head + 0.002, zf0 - 0.001, zf0 + 0.016, 0.006);   // staff beads (room side)
  box(x1 - fw - bead, x1 - fw + 0.002, y0 + 0.033, y1 - S.head + 0.002, zf0 - 0.001, zf0 + 0.016, 0.006);
  box(x0 + fw - 0.002, x1 - fw + 0.002, y1 - S.head - bead, y1 - S.head + 0.002, zf0 - 0.001, zf0 + 0.016, 0.006);
  const zp0 = S.upper[1], zp1 = S.lower[0];                                                             // parting beads between
  box(x0 + fw - 0.002, x0 + fw + 0.012, y0 + 0.033, y1 - S.head + 0.002, zp0, zp1, 0.002);
  box(x1 - fw - 0.012, x1 - fw + 0.002, y0 + 0.033, y1 - S.head + 0.002, zp0, zp1, 0.002);
  // the sashes: stiles, rails, moulded glazing bars; 4 panes across, 2 up in each
  const sx0 = x0 + fw, sx1 = x1 - fw, sy0 = y0 + 0.033, sy1 = y1 - S.head, mid = (sy0 + sy1) / 2;
  const panes = [];
  const bar = (a, b, z0, z1, axis) => {          // an ovolo-moulded glazing bar from a to b (2D in the sash plane), its back at z1
    const w = S.bar, prof = [[-w / 2, z1], [-w / 2, z1 - 0.004], [-w * 0.5, z1 - 0.008], [-w * 0.42, z1 - 0.013], [-w * 0.3, z1 - 0.0165], [-w * 0.18, z1 - 0.0185], [-w * 0.18, z0], [w * 0.18, z0], [w * 0.18, z1 - 0.0185], [w * 0.3, z1 - 0.0165], [w * 0.42, z1 - 0.013], [w * 0.5, z1 - 0.008], [w / 2, z1 - 0.004], [w / 2, z1]];
    const at = (t, o, z) => (axis === 'x' ? [t, a[1] + o, z] : [a[0] + o, t, z]);
    const t0 = axis === 'x' ? a[0] : a[1], t1 = axis === 'x' ? b[0] : b[1];
    const rows = [prof.map(([o, z]) => at(t0, o, z)), prof.map(([o, z]) => at(t1, o, z))];
    const I = m.grid(rows, 'room_sash', { wrap: true, flip: axis === 'y' });
    void I;
  };
  const oneSash = (ya, yb, z0, z1, bottomRail, topRail, which) => {
    const st = S.stile;
    box(sx0, sx0 + st, ya, yb, z0, z1); box(sx1 - st, sx1, ya, yb, z0, z1);
    box(sx0 + st - 0.001, sx1 - st + 0.001, ya, ya + bottomRail, z0, z1); box(sx0 + st - 0.001, sx1 - st + 0.001, yb - topRail, yb, z0, z1);
    const ix0 = sx0 + st, ix1 = sx1 - st, iy0 = ya + bottomRail, iy1 = yb - topRail, cols = 4, rows = 2;
    const pw = (ix1 - ix0 - (cols - 1) * S.bar) / cols, ph = (iy1 - iy0 - (rows - 1) * S.bar) / rows;
    for (let c = 1; c < cols; c++) { const xc = ix0 + c * (pw + S.bar) - S.bar / 2; bar([xc, iy0 - 0.002], [xc, iy1 + 0.002], z0 + 0.002, z1, 'y'); }
    for (let r = 1; r < rows; r++) { const yc = iy0 + r * (ph + S.bar) - S.bar / 2; bar([ix0 - 0.002, yc], [ix1 + 0.002, yc], z0 + 0.002, z1 - 0.0005, 'x'); }
    const zg = z1 - S.glassFromBack;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const px0 = ix0 + c * (pw + S.bar), py0 = iy0 + r * (ph + S.bar);
      panes.push({ x0: px0 - 0.005, x1: px0 + pw + 0.005, y0: py0 - 0.005, y1: py0 + ph + 0.005, z: zg, which, c, r });
    }
  };
  oneSash(mid - 0.012, sy1, S.upper[0], S.upper[1], S.meet, S.top, 'upper');                     // the upper sash, outside
  oneSash(sy0, mid + 0.012, S.lower[0], S.lower[1], S.bottom, S.meet, 'lower');                 // the lower sash, inside
  m.part('room_sash');
  // sash cords (one each side, seen at the stile's edge) and the brass catch on the meeting rails
  m.add(kit.rbox(0.03, 0.012, 0.016, { r: 0.002, mat: 'brass' }).move((sx0 + sx1) / 2, mid + 0.006 + 0.012, (S.lower[0] + S.upper[1]) / 2).part('room_sash_catch'));
  p.detail.panes = panes;
  return m;
};

// the crown-glass panes: one quad grid each (the page draws the waviness, seeds and the bullseye from _pane), placed from the
// sash's pane list
const glass = ({ kit, params: p }) => {
  const m = kit.mesh(), rnd = kit.rng(19), seeds = [], cells = [];
  p.panes.forEach((q, k) => {
    const nu = 4, nv = 3, rows = [];
    for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push([q.x0 + (q.x1 - q.x0) * i / nu, q.y0 + (q.y1 - q.y0) * j / nv, q.z]); rows.push(row); }
    const I = m.grid(rows, 'glass_window');
    const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, bull = k === p.bullseye ? 1 : 0;
    // where the crown's centre was, relative to this pane (the ripples are arcs round it): far off, in any direction
    const a = rnd() * Math.PI * 2, d = bull ? 0 : 0.35 + rnd() * 0.5, seed = rnd();
    for (const row of I) for (const i of row) { const P = m.P[i]; m.tag('pane', [P[0] - cx, P[1] - cy, bull], [i]); m.tag('crown', [Math.cos(a) * d, Math.sin(a) * d, seed], [i]); m.tag('psize', [(q.x1 - q.x0) / 2 - 0.005, (q.y1 - q.y0) / 2 - 0.005], [i]); }
    seeds.push(seed); cells.push(k);
  });
  return m.part('room_glass');
};

/** The window: sill, frame and sashes, glass. */
export const SASH = { frame: 0.05, head: 0.055, stile: 0.042, top: 0.045, bottom: 0.068, meet: 0.03, bar: 0.019, upper: [-0.297, -0.262], lower: [-0.258, -0.223], glassFromBack: 0.006 };
export function buildWindow(g: any) {
  return g.once('room_window', () => {
    const sillG = g.generate('room_sill', { params: { W: L.WINDOW, Rv: REVEAL }, code: sill, seed: 9 });
    const sashG = g.generate('room_sash', { params: { W: L.WINDOW, Rv: REVEAL, S: SASH, R: L.ROOM }, code: sash });
    return { sill: sillG, sash: sashG };
  });
}
/** The glass needs the sash's pane list (detail.panes), so it is built from it in the bake (glassFrom). */
export function buildGlass(g: any, panes: any[]) {
  return g.generate('room_glass', { params: { panes, bullseye: 9 }, code: glass });
}

// ------------------------------------------------------------------ outside: the sky panel, three layers of rooftops, lit windows
const outside = ({ kit, params: p }) => {
  const m = kit.mesh(), rnd = kit.rng(5), { W } = p, cx = (W.x0 + W.x1) / 2, cz = -0.3;
  // the sky: a cylinder 60 m round the window, from below the horizon to high up (the page shades it by direction)
  const Rs = 60, nA = 48, nE = 14, a0 = -1.5, a1 = 1.5, e0 = -0.25, e1 = 1.25, rows = [];
  for (let j = 0; j <= nE; j++) { const e = e0 + (e1 - e0) * j / nE, row = []; for (let i = 0; i <= nA; i++) { const a = a0 + (a1 - a0) * i / nA; row.push([cx + Rs * Math.cos(e) * Math.sin(a), 1.5 + Rs * Math.sin(e), cz - Rs * Math.cos(e) * Math.cos(a)]); } rows.push(row); }
  const SI = m.grid(rows, 'sky', { flip: false });
  m.part('room_sky');
  void SI;
  // rooftops: silhouettes facing the window (+z), each layer a skyline of houses (gables, ridges, parapets) with chimney stacks
  // and pots; layer 0 near (beyond the street), 2 far (the town, a church tower and spire)
  // (the workshop is up under the roof: the town's roofs lie below the window's middle, the far ones and the spire on the skyline)
  const layers = [{ z: -9, base: -12, h: [-3.4, -1.6], wide: [4, 8], x: 26 }, { z: -17, base: -12, h: [-2.6, -0.4], wide: [5, 10], x: 40 }, { z: -38, base: -12, h: [-1.0, 1.6], wide: [6, 14], x: 80 }];
  const sil = m.F.length;
  const lit = [];
  layers.forEach((Ly, li) => {
    let x = -Ly.x;
    const quad = (xa, xb, ya, yb, yc, yd, mat = 'room_roofs') => {      // bottom-left, bottom-right, top-right, top-left
      const I = [m.vert([xa, ya, Ly.z]), m.vert([xb, yb, Ly.z]), m.vert([xb, yc, Ly.z]), m.vert([xa, yd, Ly.z])];
      m.face(I, mat); for (const i of I) m.tag('layer', li, [i]);
      return I;
    };
    while (x < Ly.x) {
      const w = Ly.wide[0] + rnd() * (Ly.wide[1] - Ly.wide[0]), eave = Ly.h[0] + rnd() * (Ly.h[1] - Ly.h[0]), kind = rnd();
      const xa = x, xb = x + w;
      quad(xa, xb, Ly.base, Ly.base, eave, eave);                                             // the house below its eaves
      if (kind < 0.45) {                                                                       // a gable end toward us
        const ridge = eave + w * (0.32 + rnd() * 0.12), mx = (xa + xb) / 2;
        quad(xa, mx, eave, eave, ridge, eave); quad(mx, xb, eave, eave, eave, ridge);
      } else if (kind < 0.85) {                                                                // eaves toward us: the roof's slope up to the ridge
        const ridge = eave + 1.4 + rnd() * 1.6, hip = rnd() < 0.3 ? w * 0.25 : 0;
        quad(xa, xb, eave, eave, ridge, ridge); if (hip) { /* hipped ends read the same at this distance */ }
        // dormers now and then
        if (rnd() < 0.5) { const dx = xa + w * (0.25 + rnd() * 0.5), dw = 1.1; quad(dx, dx + dw, eave + 0.3, eave + 0.3, eave + 1.5, eave + 1.5); quad(dx - 0.15, dx + dw / 2, eave + 1.5, eave + 1.5, eave + 2.0, eave + 1.5); quad(dx + dw / 2, dx + dw + 0.15, eave + 1.5, eave + 1.5, eave + 1.5, eave + 2.0); if (rnd() < 0.6) lit.push([dx + 0.3, dx + 0.8, eave + 0.55, eave + 1.25, Ly.z + 0.05, li]); }
        // chimney stacks on the ridge, with pots
        const stacks = 1 + Math.floor(rnd() * 2.2);
        for (let s = 0; s < stacks; s++) {
          const sx = xa + w * (0.12 + rnd() * 0.76), sw = 0.6 + rnd() * 0.7, sh = 1.0 + rnd() * 1.0;
          quad(sx, sx + sw, ridge - 0.5, ridge - 0.5, ridge + sh, ridge + sh);
          quad(sx - 0.06, sx + sw + 0.06, ridge + sh, ridge + sh, ridge + sh + 0.12, ridge + sh + 0.12);
          const pots = 1 + Math.floor(rnd() * 3.5);
          for (let q = 0; q < pots; q++) { const px = sx + sw * (q + 0.5) / pots - 0.09, ph = 0.35 + rnd() * 0.4; quad(px, px + 0.18, ridge + sh + 0.12, ridge + sh + 0.12, ridge + sh + 0.12 + ph, ridge + sh + 0.12 + ph); }
        }
      } else {                                                                                 // a parapet and a flat roof
        quad(xa, xb, eave, eave, eave + 0.7, eave + 0.7);
      }
      // a lit window or two in the walls
      if (li < 2 && rnd() < 0.5) { const wx = xa + w * (0.2 + rnd() * 0.6), wy = eave - 1.3 - rnd() * 0.8; if (wy > Ly.base + 1) lit.push([wx, wx + 0.6 + rnd() * 0.3, wy, wy + 1.0 + rnd() * 0.4, Ly.z + 0.05, li]); }
      x = xb + (rnd() < 0.2 ? 0.5 + rnd() * 3 : 0);
    }
    if (li === 2) {                                                                            // the church: a tower and its spire, left of the sunset
      const tx = -22, tw = 4.2, th = 5.5;
      quad(tx, tx + tw, Ly.base, Ly.base, th, th);
      quad(tx - 0.3, tx + tw + 0.3, th, th, th + 0.6, th + 0.6);
      const I = [m.vert([tx + 0.4, th + 0.6, Ly.z]), m.vert([tx + tw - 0.4, th + 0.6, Ly.z]), m.vert([tx + tw / 2, th + 0.6 + 11, Ly.z])];
      m.face(I, 'room_roofs'); for (const i of I) m.tag('layer', li, [i]);
      for (const k of [0, 1]) { const px = tx + 0.1 + k * (tw - 0.5); quad(px, px + 0.4, th + 0.6, th + 0.6, th + 1.8, th + 1.8); }
    }
  });
  void sil;
  for (const [xa, xb, ya, yb, z, li] of lit) { const I = [m.vert([xa, ya, z]), m.vert([xb, ya, z]), m.vert([xb, yb, z]), m.vert([xa, yb, z])]; m.face(I, 'room_litwin'); const L = 0.4 + rnd() * 0.6, W = [[0, 0], [1, 0], [1, 1], [0, 1]]; I.forEach((i, k) => { m.tag('layer', li, [i]); m.tag('lit', L, [i]); m.tag('wuv', W[k], [i]); }); }
  return m.part('room_outside');
};

export function buildOutside(g: any) {
  return g.once('room_outside', () => g.generate('room_outside', { params: { W: L.WINDOW }, code: outside }));
}

// ------------------------------------------------------------------ a shelf on the left wall: tins, a bell jar, boxes, books
// A pine board on two wrought-iron brackets; on it japanned tins (painted, their edges worn to the tinplate), a bell jar on a
// turned base (over a spare wheel), two small boxes and two books lying flat. Materials: wood_pine (grain frames), iron (web/src/mats/tools.js),
// room_tin, glass_lamp, brass, room_book.
export const SHELF = { x: -1.7, y: 1.6, z0: 0.55, z1: 1.45, depth: 0.19, thick: 0.024 };
const shelf = ({ kit, params: p }) => {
  const S = p.S, m = kit.mesh(), rnd = kit.rng(13), boardFaces = [];
  const zc = (S.z0 + S.z1) / 2, len = S.z1 - S.z0, x0 = S.x, xc = x0 + S.depth / 2;
  const board = kit.rbox(S.depth, S.thick, len, { r: 0.003, seg: [2, 1, 6], mat: 'wood_pine' }).move(xc, S.y - S.thick / 2, zc);
  let f0 = m.F.length; m.add(board.part('room_shelf')); for (let f = f0; f < m.F.length; f++) boardFaces.push(f);
  // brackets: an L of flat iron bar with a diagonal brace
  for (const z of [S.z0 + 0.12, S.z1 - 0.12]) {
    const bar = (a, b, w = 0.004, t = 0.022) => { const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]), g = kit.rbox(L, w, t, { r: 0.001, mat: 'iron' }); g.rot('z', Math.atan2(d[1], d[0]) * 180 / Math.PI).move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); return g; };
    m.add(bar([x0 + 0.002, S.y - S.thick - 0.002], [x0 + S.depth - 0.02, S.y - S.thick - 0.002]).part('room_shelf_iron'));
    m.add(bar([x0 + 0.002, S.y - S.thick], [x0 + 0.002, S.y - S.thick - 0.16]).part('room_shelf_iron'));
    m.add(bar([x0 + 0.004, S.y - S.thick - 0.14], [x0 + S.depth - 0.05, S.y - S.thick - 0.006], 0.004, 0.016).part('room_shelf_iron'));
  }
  const top = S.y;
  // tins: lathe bodies and lids, each its own colour (tint) and wear
  const tins = [[0.62, 0.045, 0.11, [0.05, 0.045, 0.04]], [0.72, 0.038, 0.085, [0.32, 0.06, 0.04]], [0.8, 0.032, 0.13, [0.08, 0.16, 0.1]]];
  for (const [z, r, h, tint] of tins) {
    const zz = S.z0 + (z - 0.55), x = x0 + S.depth * 0.5 + (rnd() - 0.5) * 0.02;
    const body = kit.lathe([[0, 0], [r - 0.002, 0], [r, 0.002], [r, h - 0.012], [r - 0.0008, h - 0.011], [0, h - 0.011]], 40, { mat: 'room_tin' }).move(x, top, zz);
    const lid = kit.lathe([[0, h - 0.0125], [r + 0.0012, h - 0.0125], [r + 0.0014, h - 0.001], [r + 0.0004, h], [0, h + 0.0004]], 40, { mat: 'room_tin' }).move(x, top, zz);
    const g = kit.mesh().add(body).add(lid);
    for (let i = 0; i < g.P.length; i++) g.tag('tint', tint, [i]);
    m.add(g.part('room_shelf_tins'));
  }
  // the bell jar: a glass dome with a knob, on a turned base, over a spare brass wheel lying on a little stand
  const bz = S.z0 + 0.6, bx = x0 + S.depth * 0.5;
  m.add(kit.lathe([[0, 0], [0.078, 0], [0.08, 0.004], [0.08, 0.012], [0.074, 0.016], [0.07, 0.02], [0, 0.02]], 48, { mat: 'wood_pine' }).move(bx, top, bz).part('room_shelf_jarbase'));
  const dome = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI / 2; dome.push([0.066 * Math.cos(a) * (k < 16 ? 1 : 0), 0.02 + 0.13 + 0.05 * Math.sin(a)]); }
  const domeP = [[0.066, 0.021], [0.066, 0.15], ...dome.slice(1)].map(([r, y]) => [Math.max(0, r), y]);
  const shellOut = domeP, t = 0.002, shellIn = shellOut.map(([r, y]) => [Math.max(0, r - t), y - (y > 0.15 ? t : 0)]).reverse();
  const jar = kit.mesh(), prof = [...shellOut, ...shellIn], I = prof.map(([r, y]) => Array.from({ length: 48 }, (_, j) => jar.vert([bx + r * Math.cos(j / 48 * Math.PI * 2), top + y, bz + r * Math.sin(j / 48 * Math.PI * 2)])));
  jar.quads([...I, I[0]], 'glass_lamp', { wrap: true });
  m.add(jar.outward().part('room_shelf_jar'));
  m.add(kit.lathe([[0, 0.2], [0.008, 0.2], [0.01, 0.206], [0.008, 0.214], [0, 0.216]], 16, { mat: 'glass_lamp' }).move(bx, top, bz).part('room_shelf_jar'));
  m.add(kit.lathe([[0, 0.02], [0.012, 0.02], [0.008, 0.024], [0.006, 0.06], [0.01, 0.064], [0, 0.064]], 16, { mat: 'wood_pine' }).move(bx, top, bz).part('room_shelf_jarbase'));
  const wheel = kit.mesh(), N = 48, rw = 0.04;
  const ring = (r0, r1, y) => { const rows = []; for (const [r, yy] of [[r0, y], [r1, y], [r1, y + 0.002], [r0, y + 0.002]]) rows.push(Array.from({ length: N * 2 }, (_, j) => { const a = j / (N * 2) * Math.PI * 2, rr = r === r1 ? r1 + (j % 2 ? -0.0015 : 0) : r; return [bx + rr * Math.cos(a), top + yy, bz + rr * Math.sin(a)]; })); return rows; };
  const R = ring(0.006, rw, 0.064); const WI = R.map(row => row.map(q => wheel.vert(q))); wheel.quads([...WI, WI[0]], 'brass', { wrap: true });
  m.add(wheel.part('room_shelf_wheel'));
  // two small boxes and two books lying flat
  for (const [dz, w, h, d] of [[0.76, 0.11, 0.05, 0.08], [0.86, 0.075, 0.035, 0.07]]) {
    const g = kit.rbox(d, h, w, { r: 0.002, mat: 'wood_pine' }).move(x0 + S.depth * 0.48, top + h / 2, S.z0 + dz);
    f0 = m.F.length; m.add(g.part('room_shelf_boxes')); for (let f = f0; f < m.F.length; f++) boardFaces.push(f);
  }
  let y = top;
  for (const [h, tint, yaw] of [[0.032, [0.22, 0.07, 0.05], 4], [0.026, [0.06, 0.12, 0.09], -7]]) {
    const b = kit.rbox(0.15, h, 0.21, { r: 0.002, seg: [2, 2, 2], mat: 'room_book' });
    for (let i = 0; i < b.P.length; i++) b.tag('tint', tint, [i]);
    m.add(b.rot('y', yaw).move(x0 + S.depth * 0.52, y + h / 2, S.z0 + 0.375).part('room_shelf_books'));
    y += h;
  }
  m.part = m.part;
  const out = m.build({ defaults: { tint: [0, 0, 0] } }), n = m.F.length;
  const gaxis = new Float32Array(n * 3), gnorm = new Float32Array(n * 3), gorigin = new Float32Array(n * 3), gseed = new Float32Array(n);
  for (let f = 0; f < n; f++) { gaxis.set([0, 0, 1], f * 3); gnorm.set([0, 1, 0], f * 3); gorigin.set([xc, S.y, S.z0], f * 3); gseed[f] = 0.77; }
  for (const f of boardFaces) gseed[f] = 0.41 + (f % 3) * 0.13;
  out.primAttribs.gaxis = { type: 'f32x3', data: gaxis }; out.primAttribs.gnorm = { type: 'f32x3', data: gnorm };
  out.primAttribs.gorigin = { type: 'f32x3', data: gorigin }; out.primAttribs.gseed = { type: 'f32', data: gseed };
  return out;
};
export function buildShelf(g: any) {
  return g.once('room_shelf', () => {
    const raw = g.generate('room_shelf', { params: { S: SHELF }, code: shelf, seed: 17 });
    const unwrapped = g.uv('room_shelf_uv', raw, { resolution: 2048, padding: 2, angle: 50 });
    const grain = g.op('clockwork:grainframe', 'room_shelf_grain', unwrapped);
    // (a mesh may bind at most 8 vertex buffers in WebGPU: the tinted tins and books drop the grain frames, so every part
    // carries 8 attributes or fewer; export leaves out an attribute that is zero over a whole part)
    return g.wrangle('room_shelf_attrs', grain, { reads: ['tint'], writes: { ga: 'f32x3', gb: 'f32x3', gc: 'f32x3', seed: 'f32' }, code: ({ n, tint, ga, gb, gc, seed }) => {
      for (let i = 0; i < n; i++) if (tint[i * 3] + tint[i * 3 + 1] + tint[i * 3 + 2] > 0) { for (let c = 0; c < 3; c++) { ga[i * 3 + c] = 0; gb[i * 3 + c] = 0; gc[i * 3 + c] = 0; } seed[i] = 0; }
    } });
  });
}

// ------------------------------------------------------------------ checks
export default graph('room', g => {
  const sh = buildShell(g), win = buildWindow(g), out = buildOutside(g);
  const R = L.ROOM, W = L.WINDOW;
  g.assert('walls_span_room', sh.walls, { expect: [`abs(bbox.min.x - ${R.x0}) < 0.02`, `abs(bbox.max.x - ${R.x1}) < 0.02`, `abs(bbox.max.y - ${R.height}) < 0.02`, `abs(bbox.max.z - ${R.z1}) < 0.02`, `bbox.min.z > ${-R.wall - 0.01}`] });
  g.assert('floor_top_at_zero', sh.floor, { expect: ['bbox.max.y < 0.0025', 'bbox.max.y > -0.0025', 'bbox.min.y > -0.03', 'detail.grainframe.residual.max < 1e-3', 'detail.uv.pack.overlapTexels == 0'], values: ['detail.grainframe.charts', 'detail.grainframe.residual.max', 'detail.uv.pack.efficiency'] });
  g.assert('beams_under_ceiling', sh.beams, { expect: [`bbox.max.y < ${R.height + 0.01}`, `bbox.min.y > ${R.height - 0.26}`, 'detail.grainframe.residual.max < 5e-3', 'detail.uv.pack.overlapTexels == 0'], values: ['detail.grainframe.residual.max'] });
  g.assert('sill_at_window', win.sill, { expect: [`abs(bbox.max.y - ${W.y0}) < 0.002`, 'bbox.max.z > 0.02', 'bbox.max.z < 0.05'] });
  g.assert('sash_in_opening', win.sash, { expect: [`bbox.min.x > ${W.x0 - 0.001}`, `bbox.max.x < ${W.x1 + 0.001}`, `bbox.max.y < ${W.y1 + 0.001}`, 'bbox.max.z < 0'] });
  g.assert('outside_beyond_wall', out, { expect: [`bbox.max.z < ${-R.wall}`] });
  const dr = buildDoor(g);
  g.assert('door_in_front_wall', dr, { expect: [`bbox.max.z < ${R.z1 + 0.02}`, `bbox.min.z > ${R.z1 - 0.08}`, `bbox.min.y > -0.001`, `bbox.max.y < ${DOOR.h + 0.1}`] });
  const sf = buildShelf(g);
  g.assert('shelf_on_left_wall', sf, { expect: [`bbox.min.x > ${R.x0 - 0.001}`, `bbox.max.x < ${R.x0 + 0.2}`, `bbox.max.y < ${R.height - 0.3}`] });
  g.assert('shelf_uv_no_overlap', sf, { expect: ['detail.uv.pack.overlapTexels == 0'], values: ['detail.uv.pack.overlapTexels', 'detail.uv.charts'] });
});
