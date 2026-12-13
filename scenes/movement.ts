// The movement: an eight-day longcase movement, every part made the way a clockmaker's would be, in Daedala's ops.
//   - Plates: brass, drilled for every pivot and pillar (boolean), oil sinks countersunk round the pivot holes on the outside.
//   - Wheels: blanks cut by the cycloidal cutters of the clockwork plugin (boolean), crossed out to four or six spokes.
//   - Arbors: each a union (boolean) of its turned steel arbor, its pinion's blank (then cut into leaves) and its wheel.
//   - Every convex edge bevelled (0.1 to 0.25 mm), so the lamplight runs along them; then unwrapped (uv) for the metals'
//     lap marks and turning marks; then sky visibility (occlusion) for the patina in the recesses.
//   - The bob: cast brass, from a turned lens, its rim bead and the boss for the rod, overlapping, through a voxel remesh
//     (one closed casting), an isotropic remesh, and a displacement for the casting's grain.
// In the movement's own frame (scenes/movement-design.ts): the page places one copy in the clock and one on the bench.
import { graph } from 'daedala';
import * as D from './movement-design.ts';
import { CLOCK } from './layout.ts';
const CLOCK_SEAT = CLOCK.seatboard.y;

const { T, BACK, FRONT, INNER, PLATE, C, G, TH, E, A, MW, SG, PW, FLY, HAMMER, PILLARS, DEPTH, THICK, MOD, TEETH, MOTION_Z, ESCAPE_R, PENDULUM } = D as any;
const BRASS = 'brass', STEEL = 'steel';
const sh = (g: any, name: string, shapes: any[]) => g.op('clockwork:shapes', name, [], { shapes });
const z2 = (zc: number, t: number) => [zc - t / 2, zc + t / 2];

/** turned arbor along z at c: pivots r0 at both ends into the plates, body r between them, extra tail(s) */
function arborProfile(r: number, rp: number, zBack: number, zFront: number, { shoulders = [] as [number, number][] } = {}) {
  // from the back pivot's end to the front pivot's end, shoulders [z, r] in between (sorted by z)
  const pts: [number, number][] = [[rp, zBack], [rp, BACK[1] - 0.0004], [r * 0.85, BACK[1] - 0.0002], [r, BACK[1] + 0.0003]];
  for (const s of shoulders) pts.push(s);
  pts.push([r, FRONT[0] - 0.0003], [r * 0.85, FRONT[0] + 0.0002], [rp, FRONT[0] + 0.0004], [rp, zFront]);
  return pts.sort((a, b) => a[1] - b[1]);
}

/** The bevelled nodes by name, before uv (for looking at the unwrap). */
export const BEVELLED: Record<string, any> = {};
/** parts whose bevel still folds faces on flat regions (see the uv asserts) */
const FOLDED: string[] = [];
/** where the weights' lines hang from (the seatboard), by weight: the page stretches them down to the pulleys */
export const LINES: Record<string, number[]> = {};

/** One rotating assembly: blanks unioned, then cut, bevelled, unwrapped. add: groups of shapes, each its own union input. */
function assembly(g: any, name: string, add: any[][], cut: any[] = [], { bevel = 0.0001, segments = 2, even = 0, mat = BRASS } = {}) {
  const ins = add.map((s, i) => sh(g, `${name}_a${i}`, s.map(x => ({ part: name, ...x }))));
  let x = ins.length > 1 ? g.boolean(`${name}_union`, ins, { operation: 'union', polygons: true }) : ins[0];
  if (cut.length) x = g.boolean(`${name}_cut`, [x, sh(g, `${name}_cutters`, cut.map(c => ({ part: name, ...c })))], { operation: 'difference', polygons: true });
  // flat parts: even triangles first (a plate's faces would otherwise be a few long triangles, and the sky visibility measured
  // at their corners would smear across them); the remesh keeps every edge sharper than 40 degrees exactly
  if (even) x = g.op('clockwork:case_name', `${name}_named`, g.remesh(`${name}_even`, x, { edgeLength: even, featureAngle: 40, iterations: 4, measure: false }), { set: { part: name, mat } });
  x = g.bevel(`${name}_bevel`, x, { width: bevel, segments, edges: 'angle > 60 && convex > 0', smoothAngle: 35 });
  BEVELLED[name] = x;
  return g.uv(`${name}_uv`, x, { resolution: 2048, padding: 2 });
}

/** A wheel's blank and cutters at centre c and depth z (its middle plane): teeth, crossings, an arbor hole */
function wheel(teeth: number, module: number, mate: number, z: number, thick: number, { spokes = 4, hub = 0.005, mat = BRASS, phase = 0 } = {}) {
  const R = module * teeth / 2, root = R - 1.69 * module, rim = Math.max(0.0022, root * 0.1);
  const blank = { kind: 'wheelblank', teeth, module, mate, z: z2(z, thick), mat, phase };
  const cut: any[] = [{ kind: 'wheel', teeth, module, mate, z: z2(z, thick * 2), mat, phase }];
  if (spokes) cut.push({ kind: 'crossing', spokes, rimR: root - rim, hubR: hub, width: Math.max(0.0018, R * 0.075), hubWidth: Math.max(0.0024, R * 0.1), round: 0.0008, z: z2(z, thick * 2), mat, phase: phase + Math.PI / spokes / 2 });
  return { blank, cut, R };
}
const pinion = (leaves: number, module: number, z0: number, z1: number) => ({
  blank: { kind: 'pinionblank', teeth: leaves, module, z: [z0, z1], mat: STEEL },
  cut: { kind: 'pinion', teeth: leaves, module, z: [z0 - 0.0002, z1 + 0.0002], mat: STEEL },
});
const at = (s: any, c: number[]) => ({ ...s, c });
const collet = (r: number, zc: number, len: number, c: number[]) => ({ kind: 'lathe', c, mat: BRASS, n: 40, profile: [[r * 0.82, zc - len / 2], [r, zc - len * 0.3], [r, zc + len * 0.3], [r * 0.82, zc + len / 2]] });

export function buildMovement(g: any) {
  return g.once('movement', () => {
    const parts: Record<string, any> = {};
    // ------------------------------------------------------------ the going train
    {   // great wheel, barrel, ratchet and winding arbor (at G)
      const w = wheel(TEETH.great, MOD.great, TEETH.centrePinion, DEPTH.great, THICK.great, { spokes: 6, hub: 0.0075 });
      const grooves: [number, number][] = [];
      const [b0, b1] = [DEPTH.barrel[1], DEPTH.barrel[0]];
      grooves.push([0.0186, b0], [0.0186, b0 + 0.0011], [0.0165, b0 + 0.0014]);
      for (let i = 0; i < 16; i++) { const z = b0 + 0.0018 + (b1 - b0 - 0.0036) * (i + 0.5) / 16; grooves.push([0.0161, z - 0.0005], [0.0167, z], [0.0161, z + 0.0005]); }
      grooves.push([0.0165, b1 - 0.0014], [0.0186, b1 - 0.0011], [0.0186, b1]);
      parts.great = assembly(g, 'mv_great', [
        [at({ kind: 'lathe', n: 40, mat: STEEL, profile: arborProfile(0.0019, 0.0011, BACK[0] - 0.0012, 0.006) }, G)],
        [at(w.blank, G)],
        [at({ kind: 'lathe', n: 96, mat: BRASS, profile: grooves }, G)],
        [at({ kind: 'disc', r: 0.0125, n: 72, z: [DEPTH.barrel[0] + 0.0004, DEPTH.great - THICK.great / 2], mat: STEEL }, G)],
        [{ kind: 'prism', outline: [[-0.0019, -0.0019], [0.0019, -0.0019], [0.0019, 0.0019], [-0.0019, 0.0019]], z: [0.004, 0.0362], c: G, mat: STEEL }],
      ], [at(w.cut[0], G), at(w.cut[1], G), at({ kind: 'escape', teeth: 24, R: 0.0125, depth: 0.12, rake: 0.0, z: [DEPTH.barrel[0] + 0.0002, DEPTH.great - THICK.great / 2 - 0.0001], mat: STEEL }, G)]);
    }
    {   // centre: wheel (60) near the back, pinion (8) in the great wheel's plane, the arbor on through the front plate for the cannon
      const w = wheel(TEETH.centre, MOD.centre, TEETH.thirdPinion, DEPTH.centre, THICK.centre, { spokes: 4, hub: 0.0048 });
      const p = pinion(TEETH.centrePinion, MOD.great, DEPTH.great - THICK.great / 2 - 0.0012, DEPTH.great + THICK.great / 2 + 0.0012);
      parts.centre = assembly(g, 'mv_centre', [
        [at({ kind: 'lathe', n: 36, mat: STEEL, profile: arborProfile(0.0015, 0.0008, BACK[0] - 0.0012, 0.0439) }, C)],
        [at(p.blank, C)], [at(w.blank, C)], [collet(0.0042, DEPTH.centre - THICK.centre / 2 - 0.0012, 0.0024, C)],
      ], [at(p.cut, C), at(w.cut[0], C), at(w.cut[1], C)]);
    }
    {   // third: wheel (56) near the front, pinion (8) in the centre wheel's plane
      const w = wheel(TEETH.third, MOD.third, TEETH.escapePinion, DEPTH.third, THICK.third, { spokes: 4, hub: 0.0042 });
      const p = pinion(TEETH.thirdPinion, MOD.centre, DEPTH.centre - THICK.centre / 2 - 0.0013, DEPTH.centre + THICK.centre / 2 + 0.0013);
      parts.third = assembly(g, 'mv_third', [
        [at({ kind: 'lathe', n: 32, mat: STEEL, profile: arborProfile(0.0013, 0.0007, BACK[0] - 0.0012, FRONT[1] + 0.0012) }, TH)],
        [at(p.blank, TH)], [at(w.blank, TH)], [collet(0.0036, DEPTH.third + THICK.third / 2 + 0.0011, 0.002, TH)],
      ], [at(p.cut, TH), at(w.cut[0], TH), at(w.cut[1], TH)]);
    }
    {   // escape: the recoil escape wheel (30) near the back plate, pinion (7) in the third wheel's plane; the arbor on to the seconds hand
      const p = pinion(TEETH.escapePinion, MOD.third, DEPTH.third - THICK.third / 2 - 0.0012, DEPTH.third + THICK.third / 2 + 0.0012);
      const zc = DEPTH.escape, t = THICK.escape;
      parts.escape = assembly(g, 'mv_escape', [
        [at({ kind: 'lathe', n: 32, mat: STEEL, profile: arborProfile(0.0011, 0.0006, BACK[0] - 0.0012, 0.0402) }, E)],
        [at(p.blank, E)], [at({ kind: 'disc', r: ESCAPE_R, n: 240, z: z2(zc, t), mat: BRASS }, E)], [collet(0.0032, zc + t / 2 + 0.001, 0.0018, E)],
      ], [at(p.cut, E), at({ kind: 'escape', teeth: TEETH.escape, R: ESCAPE_R, depth: 0.16, rake: 0.2, z: z2(zc, t * 2), mat: BRASS }, E),
        at({ kind: 'crossing', spokes: 4, rimR: ESCAPE_R * 0.8 - 0.0018, hubR: 0.0036, width: 0.0016, hubWidth: 0.0022, round: 0.0006, z: z2(zc, t * 2), mat: BRASS }, E)], { bevel: 0.00008 });
    }
    {   // the anchor: a band over the escape wheel spanning seven and a half teeth, its pallets reaching down to the teeth, a
        // web to the hub on the pallet arbor; the arbor on through the back plate to the crutch, which hangs to the pendulum
      const zc = DEPTH.anchor, t = 0.0028, rIn = ESCAPE_R + 0.0012, rOut = ESCAPE_R + 0.0048, span = 52 * Math.PI / 180, band: number[][] = [];
      for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 - span + 2 * span * i / 24; band.push([E[0] + rOut * Math.cos(a), E[1] + rOut * Math.sin(a)]); }
      for (let i = 24; i >= 0; i--) { const a = Math.PI / 2 - span + 2 * span * i / 24; band.push([E[0] + rIn * Math.cos(a), E[1] + rIn * Math.sin(a)]); }
      const pallet = (side: number) => {   // a nib at 45 degrees, its face leaning for the recoil
        const a = Math.PI / 2 - side * Math.PI / 4, ux = Math.cos(a), uy = Math.sin(a), vx = -uy * side, vy = ux * side;
        const r0 = ESCAPE_R - 0.0028, r1 = ESCAPE_R + 0.0016, w0 = 0.0011, w1 = 0.0019;
        return [[E[0] + ux * r0 - vx * w0, E[1] + uy * r0 - vy * w0], [E[0] + ux * r0 + vx * w0 * 0.4, E[1] + uy * r0 + vy * w0 * 0.4], [E[0] + ux * r1 + vx * w1, E[1] + uy * r1 + vy * w1], [E[0] + ux * r1 - vx * w1, E[1] + uy * r1 - vy * w1]];
      };
      const web = [[A[0] - 0.0016, A[1]], [A[0] + 0.0016, A[1]], [A[0] + 0.0019, E[1] + rOut - 0.0005], [A[0] - 0.0019, E[1] + rOut - 0.0005]];
      const crZ = PENDULUM.suspension[2] + 0.0028;                                   // the crutch, just in front of the pendulum's plane
      const crutch = [[A[0] - 0.0011, A[1] + 0.0015], [A[0] + 0.0011, A[1] + 0.0015], [A[0] + 0.0009, -0.098], [A[0] - 0.0009, -0.098]];
      const fork = [[-0.0045, -0.097], [0.0045, -0.097], [0.0045, -0.112], [0.0024, -0.112], [0.0024, -0.1], [-0.0024, -0.1], [-0.0024, -0.112], [-0.0045, -0.112]];
      parts.anchor = assembly(g, 'mv_anchor', [
        [at({ kind: 'lathe', n: 32, mat: STEEL, profile: [[0.0006, FRONT[0] + 0.0004], [0.0006, FRONT[0] - 0.0004], [0.0012, FRONT[0] - 0.0006], [0.0012, crZ - 0.0012], [0.0024, crZ - 0.0011], [0.0024, crZ + 0.0004]].sort((p: any, q: any) => p[1] - q[1]) as any }, A)],
        [{ kind: 'prism', outline: band, z: z2(zc, t), mat: STEEL }], [{ kind: 'prism', outline: pallet(1), z: z2(zc, t), mat: STEEL }], [{ kind: 'prism', outline: pallet(-1), z: z2(zc, t), mat: STEEL }],
        [{ kind: 'prism', outline: web, z: z2(zc, t), mat: STEEL }], [at({ kind: 'disc', r: 0.0042, n: 40, z: z2(zc, t + 0.0008), mat: STEEL }, A)],
        [{ kind: 'prism', outline: crutch, z: z2(crZ - 0.0004, 0.0016), mat: STEEL }], [{ kind: 'prism', outline: fork, z: [PENDULUM.suspension[2] - 0.0035, crZ + 0.0004], mat: STEEL }],
      ], [], { bevel: 0.00012 });
    }
    // ------------------------------------------------------------ motion work (in front of the front plate)
    {
      const w = wheel(TEETH.cannon, MOD.motion, TEETH.minute, MOTION_Z.cannon, THICK.motion, { spokes: 0 });
      parts.cannon = assembly(g, 'mv_cannon', [[at(w.blank, C)], [at({ kind: 'lathe', n: 40, mat: BRASS, profile: [[0.0026, 0.0012], [0.0026, 0.002], [0.0021, 0.0026], [0.0021, 0.0424], [0.0017, 0.0429]] }, C)]], [at(w.cut[0], C), at({ kind: 'disc', r: 0.00152, n: 32, z: [0, 0.04], mat: BRASS }, C)]);
      const m = wheel(TEETH.minute, MOD.motion, TEETH.cannon, MOTION_Z.minute, THICK.motion, { spokes: 4, hub: 0.0026 });
      const p = pinion(TEETH.minutePinion, MOD.hour, MOTION_Z.minutePinion - 0.002, MOTION_Z.minutePinion + 0.0022);
      parts.minute = assembly(g, 'mv_minute_wheel', [[at({ kind: 'lathe', n: 28, mat: STEEL, profile: [[0.0011, 0.0002], [0.0011, 0.0135], [0.0008, 0.014]] }, MW)], [at(m.blank, MW)], [at(p.blank, MW)]], [at(m.cut[0], MW), at(m.cut[1], MW), at(p.cut, MW)]);
      const h = wheel(TEETH.hour, MOD.hour, TEETH.minutePinion, MOTION_Z.hour, THICK.hour, { spokes: 4, hub: 0.0048 });
      parts.hour = assembly(g, 'mv_hour_wheel', [[at(h.blank, C)], [at({ kind: 'lathe', n: 48, mat: BRASS, profile: [[0.0036, MOTION_Z.hour - 0.0011], [0.0036, MOTION_Z.hour + 0.002], [0.0031, MOTION_Z.hour + 0.003], [0.0031, 0.0408], [0.0028, 0.0412]] }, C)]], [at(h.cut[0], C), at(h.cut[1], C), at({ kind: 'disc', r: 0.0022, n: 40, z: [0, 0.04], mat: BRASS }, C)]);
    }
    // ------------------------------------------------------------ the strike train (left): great wheel and barrel, pin wheel, fly, hammer, bell
    {
      const w = wheel(TEETH.strikeGreat, MOD.strike, TEETH.pinWheelPinion, DEPTH.strikeGreat, THICK.strikeGreat, { spokes: 6, hub: 0.0072 });
      const grooves: [number, number][] = [];
      const [b0, b1] = [DEPTH.strikeBarrel[1], DEPTH.strikeBarrel[0]];
      grooves.push([0.0186, b0], [0.0186, b0 + 0.0011], [0.0165, b0 + 0.0014]);
      for (let i = 0; i < 14; i++) { const z = b0 + 0.0018 + (b1 - b0 - 0.0036) * (i + 0.5) / 14; grooves.push([0.0161, z - 0.0005], [0.0167, z], [0.0161, z + 0.0005]); }
      grooves.push([0.0165, b1 - 0.0014], [0.0186, b1 - 0.0011], [0.0186, b1]);
      parts.strikeGreat = assembly(g, 'mv_strike_great', [
        [at({ kind: 'lathe', n: 40, mat: STEEL, profile: arborProfile(0.0019, 0.0011, BACK[0] - 0.0012, 0.006) }, SG)], [at(w.blank, SG)],
        [at({ kind: 'lathe', n: 96, mat: BRASS, profile: grooves }, SG)],
        [{ kind: 'prism', outline: [[-0.0019, -0.0019], [0.0019, -0.0019], [0.0019, 0.0019], [-0.0019, 0.0019]], z: [0.004, 0.0362], c: SG, mat: STEEL }],
      ], [at(w.cut[0], SG), at(w.cut[1], SG)]);
      const pw = wheel(TEETH.pinWheel, MOD.fly, TEETH.flyPinion, DEPTH.pinWheel, THICK.pinWheel, { spokes: 4, hub: 0.0042 });
      const pp = pinion(TEETH.pinWheelPinion, MOD.strike, DEPTH.strikeGreat - THICK.strikeGreat / 2 - 0.0012, DEPTH.strikeGreat + THICK.strikeGreat / 2 + 0.0012);
      const pins = Array.from({ length: TEETH.pins }, (_, i) => { const a = 2 * Math.PI * i / TEETH.pins; return [{ kind: 'lathe', n: 16, mat: STEEL, c: [PW[0] + 0.0148 * Math.cos(a), PW[1] + 0.0148 * Math.sin(a)], profile: [[0.0007, DEPTH.pinWheel - 0.0005], [0.0007, DEPTH.pinWheel + 0.0062], [0.0005, DEPTH.pinWheel + 0.0066]] }]; });
      parts.pinWheel = assembly(g, 'mv_pin_wheel', [[at({ kind: 'lathe', n: 32, mat: STEEL, profile: arborProfile(0.0013, 0.0007, BACK[0] - 0.0012, FRONT[1] + 0.0012) }, PW)], [at(pp.blank, PW)], [at(pw.blank, PW)], ...pins], [at(pp.cut, PW), at(pw.cut[0], PW), at(pw.cut[1], PW)]);
      const fp = pinion(TEETH.flyPinion, MOD.fly, DEPTH.pinWheel - THICK.pinWheel / 2 - 0.001, DEPTH.pinWheel + THICK.pinWheel / 2 + 0.001);
      const vane = (s: number) => ({ kind: 'prism', mat: BRASS, outline: [[FLY[0] + s * 0.0012, FLY[1] - 0.0002], [FLY[0] + s * 0.0135, FLY[1] - 0.0002], [FLY[0] + s * 0.0135, FLY[1] + 0.0004], [FLY[0] + s * 0.0012, FLY[1] + 0.0004]], z: [DEPTH.fly - 0.0045, DEPTH.fly + 0.0045] });
      parts.fly = assembly(g, 'mv_fly', [[at({ kind: 'lathe', n: 24, mat: STEEL, profile: arborProfile(0.0008, 0.0005, BACK[0] - 0.0012, FRONT[1] + 0.0012) }, FLY)], [at(fp.blank, FLY)], [vane(1)], [vane(-1)], [at({ kind: 'disc', r: 0.0024, n: 28, z: z2(DEPTH.fly, 0.0094), mat: BRASS }, FLY)]], [at(fp.cut, FLY)]);
      // the hammer: its arbor, a tail the pins lift, a stem up past the plates to a head at the bell's rim
      const hz = DEPTH.pinWheel + 0.0035, tail = [[HAMMER[0] - 0.0012, HAMMER[1]], [HAMMER[0] + 0.0012, HAMMER[1]], [PW[0] + 0.0118, PW[1] + 0.0145], [PW[0] + 0.0098, PW[1] + 0.0157]];
      const stemZ = BACK[0] - 0.006, stem = [[HAMMER[0] - 0.0011, HAMMER[1]], [HAMMER[0] + 0.0011, HAMMER[1]], [-0.0484, 0.1205], [-0.0506, 0.1205]];
      parts.hammer = assembly(g, 'mv_hammer', [
        [at({ kind: 'lathe', n: 24, mat: STEEL, profile: [[0.0006, FRONT[0] + 0.0004], [0.0006, FRONT[0] - 0.0004], [0.001, FRONT[0] - 0.0006], [0.001, stemZ - 0.0012], [0.0006, stemZ - 0.0016]].sort((p: any, q: any) => p[1] - q[1]) as any }, HAMMER)],
        [{ kind: 'prism', outline: tail, z: z2(hz, 0.0016), mat: STEEL }], [{ kind: 'prism', outline: stem, z: z2(stemZ, 0.0018), mat: STEEL }],
        [{ kind: 'lathe', n: 28, mat: STEEL, c: [-0.0495, 0.1245], profile: [[0.0032, stemZ - 0.0034], [0.0034, stemZ - 0.003], [0.0034, stemZ + 0.003], [0.0032, stemZ + 0.0034]] }],
      ], [], { bevel: 0.0001 });
    }
    // ------------------------------------------------------------ plates, pillars, cocks
    {
      const holes = (z: number[], extra: any[] = []) => [
        ...[[G, 0.0012], [SG, 0.0012], [C, 0.00085], [TH, 0.00075], [E, 0.00065], [A, 0.00065], [PW, 0.00075], [FLY, 0.00055], [HAMMER, 0.00065]].map(([c, r]: any) => ({ kind: 'disc', r: r + 0.00005, n: 28, c, z: [z[0] - 0.001, z[1] + 0.001], mat: BRASS })),
        ...PILLARS.map((c: number[]) => ({ kind: 'disc', r: 0.0021, n: 28, c, z: [z[0] - 0.001, z[1] + 0.001], mat: BRASS })), ...extra,
      ];
      // oil sinks: a shallow cup round each pivot hole on the plate's outer face
      const sinks = (face: number, dir: number) => [[C, 0.0024], [TH, 0.0021], [E, 0.0019], [A, 0.0019], [PW, 0.0021], [FLY, 0.0017], [HAMMER, 0.0019]].map(([c, r]: any) => ({ kind: 'lathe', n: 32, c, mat: BRASS, profile: dir > 0 ? [[0.0004, face - 0.0006], [r, face], [r * 1.05, face + 0.002]] : [[r * 1.05, face - 0.002], [r, face], [0.0004, face + 0.0006]] }));
      const rect = [[PLATE.x[0], PLATE.y[0]], [PLATE.x[1], PLATE.y[0]], [PLATE.x[1], PLATE.y[1]], [PLATE.x[0], PLATE.y[1]]];
      parts.front = assembly(g, 'mv_front_plate', [[{ kind: 'prism', outline: rect, z: FRONT, mat: 'brass_plate' }]], [
        ...holes(FRONT, [{ kind: 'disc', r: 0.0026, n: 36, c: G, z: [FRONT[0] - 0.001, 0.001], mat: BRASS }, { kind: 'disc', r: 0.0026, n: 36, c: SG, z: [FRONT[0] - 0.001, 0.001], mat: BRASS }, { kind: 'disc', r: 0.0016, n: 32, c: C, z: [FRONT[0] - 0.001, 0.001], mat: BRASS }, { kind: 'disc', r: 0.0012, n: 28, c: MW, z: [FRONT[0] + 0.0012, 0.001], mat: BRASS }]),
        ...sinks(FRONT[1], 1),
      ], { bevel: 0.00025, segments: 3, even: 0.0025, mat: 'brass_plate' });
      parts.back = assembly(g, 'mv_back_plate', [[{ kind: 'prism', outline: rect, z: BACK, mat: 'brass_plate' }]], [...holes(BACK), ...sinks(BACK[0], -1)], { bevel: 0.00025, segments: 3, even: 0.0025, mat: 'brass_plate' });
      // pillars: turned brass, a ring and a fillet at each end and a swelling in the middle, riveted through the back plate,
      // their front tenons through the front plate and pinned
      const pp: [number, number][] = [[0.0019, BACK[0] - 0.0006], [0.0023, BACK[0] - 0.0003], [0.0019, BACK[1] - 0.0001], [0.0052, BACK[1]], [0.0052, BACK[1] + 0.0016], [0.0043, BACK[1] + 0.0028], [0.0046, BACK[1] + 0.0044], [0.0043, BACK[1] + 0.006],
        [0.0048, -0.03], [0.0057, -0.0285], [0.0057, -0.0265], [0.0048, -0.025], [0.0043, FRONT[0] - 0.006], [0.0046, FRONT[0] - 0.0044], [0.0043, FRONT[0] - 0.0028], [0.0052, FRONT[0] - 0.0016], [0.0052, FRONT[0]], [0.0019, FRONT[0] + 0.0001], [0.0019, 0.0042], [0.0014, 0.0046]];
      parts.pillars = assembly(g, 'mv_pillars', PILLARS.map((c: number[]) => [{ kind: 'lathe', n: 48, c, mat: BRASS, profile: pp }]), PILLARS.map((c: number[]) => ({ kind: 'prism', mat: BRASS, outline: [[c[0] - 0.003, c[1] - 0.00045], [c[0] + 0.003, c[1] - 0.00045], [c[0] + 0.003, c[1] + 0.00045], [c[0] - 0.003, c[1] + 0.00045]], z: [0.0019, 0.0031] })), { bevel: 0.00012 });
      // the backcock: a brass bracket screwed to the back plate, holding the suspension; two blued screws with slots
      const bz = [BACK[0] - 0.0185, BACK[0]], cock = [[-0.0085, A[1] - 0.006], [0.0085, A[1] - 0.006], [0.0085, A[1] + 0.017], [-0.0085, A[1] + 0.017]];
      const lug = [[-0.007, A[1] + 0.006], [0.007, A[1] + 0.006], [0.006, A[1] + 0.017], [-0.006, A[1] + 0.017]];
      parts.backcock = assembly(g, 'mv_backcock', [[{ kind: 'prism', outline: cock, z: [BACK[0] - 0.0035, BACK[0]], mat: BRASS }], [{ kind: 'prism', outline: lug, z: [bz[0], BACK[0] - 0.003], mat: BRASS }]],
        [{ kind: 'prism', mat: BRASS, outline: [[-0.0009, A[1] + 0.0095], [0.0009, A[1] + 0.0095], [0.0009, A[1] + 0.02], [-0.0009, A[1] + 0.02]], z: [bz[0] - 0.001, BACK[0] - 0.006] }, ...[-0.0055, 0.0055].map(x => ({ kind: 'disc', r: 0.0011, n: 24, c: [x, A[1] - 0.002], z: [BACK[0] - 0.005, BACK[0] + 0.001], mat: BRASS }))], { bevel: 0.0002, even: 0.0018 });
      parts.screws = assembly(g, 'mv_screws', [-0.0055, 0.0055].map(x => [{ kind: 'lathe', n: 36, mat: 'steel_blued', c: [x, A[1] - 0.002], profile: [[0.0009, BACK[0] + 0.0004], [0.0009, BACK[0] - 0.0035], [0.0021, BACK[0] - 0.0035], [0.0021, BACK[0] - 0.0047], [0.0018, BACK[0] - 0.0053]].sort((p: any, q: any) => p[1] - q[1]) as any }]),
        [-0.0055, 0.0055].map(x => ({ kind: 'prism', mat: 'steel_blued', outline: [[x - 0.003, A[1] - 0.002 - 0.00028], [x + 0.003, A[1] - 0.002 - 0.00028], [x + 0.003, A[1] - 0.002 + 0.00028], [x - 0.003, A[1] - 0.002 + 0.00028]], z: [BACK[0] - 0.007, BACK[0] - 0.0046] })), { bevel: 0.00006 });
    }
    // ------------------------------------------------------------ the cradle the bench's movement stands in (hidden in the clock):
    // a japanned iron base and two uprights clamping the plates' edges, thumbscrews through them
    {
      const y0 = PLATE.y[0] - 0.034, y1 = PLATE.y[0] - 0.022, zc = (BACK[0] + FRONT[1]) / 2;
      const up = (sx: number) => [[sx * 0.0735, y1 - 0.001], [sx * 0.0875, y1 - 0.001], [sx * 0.0875, -0.035], [sx * 0.0735, -0.035]];
      parts.cradle = assembly(g, 'bm_cradle', [
        [{ kind: 'prism', outline: [[-0.098, y0], [0.098, y0], [0.098, y1], [-0.098, y1]], z: [zc - 0.055, zc + 0.055], mat: 'lacquer_black' }],
        [{ kind: 'prism', outline: up(1), z: [zc - 0.04, zc + 0.04], mat: 'lacquer_black' }], [{ kind: 'prism', outline: up(-1), z: [zc - 0.04, zc + 0.04], mat: 'lacquer_black' }],
        [{ kind: 'prism', outline: [[-0.072, y1 - 0.001], [0.072, y1 - 0.001], [0.072, PLATE.y[0]], [-0.072, PLATE.y[0]]], z: [BACK[0] - 0.004, FRONT[1] + 0.004], mat: 'lacquer_black' }],
        ...[1, -1].map(sx => [{ kind: 'lathe', n: 32, mat: BRASS, rot: [0, sx * Math.PI / 2, 0], at: [sx * 0.0875, -0.05, zc], profile: [[0.0016, -0.002], [0.0016, 0.012], [0.0055, 0.012], [0.0055, 0.019], [0.0045, 0.02]] }]),
      ], [{ kind: 'prism', mat: 'lacquer_black', outline: [[-0.05, y0 - 0.001], [0.05, y0 - 0.001], [0.05, y0 + 0.006], [-0.05, y0 + 0.006]], z: [zc - 0.06, zc + 0.06] }], { bevel: 0.0006, segments: 2, even: 0.004, mat: 'lacquer_black' });
    }
    // ------------------------------------------------------------ the bell on its stand, over the movement
    {
      const by = 0.122, BELL_Z = -0.029, prof: [number, number][] = [[0.0566, 0], [0.0572, 0.0016], [0.0548, 0.0042], [0.052, 0.012], [0.0455, 0.027], [0.0345, 0.039], [0.019, 0.0455], [0.006, 0.0472], [0.006, 0.052], [0.0042, 0.0545]];
      const inner: [number, number][] = [[0.0042, 0.0545], [0.0036, 0.05], [0.0036, 0.0448], [0.0165, 0.0428], [0.031, 0.0362], [0.042, 0.0248], [0.0482, 0.0105], [0.0512, 0.0036], [0.0536, 0]];
      // a lathe about y: the shapes op turns about z, so the bell is made lying (z up its axis) and stood up in the export
      parts.bell = assembly(g, 'mv_bell', [[{ kind: 'lathe', n: 96, mat: 'bell', closed: true, profile: [...prof, ...inner.slice(1)] as any, rot: [-Math.PI / 2, 0, 0], at: [0, by, BELL_Z] }]], [], { bevel: 0.00015 });
      const stand = [[-0.0035, PLATE.y[1] - 0.006], [0.0035, PLATE.y[1] - 0.006], [0.0028, by + 0.058], [-0.0028, by + 0.058]];
      parts.bellStand = assembly(g, 'mv_bell_stand', [[{ kind: 'prism', outline: stand, z: [BACK[0] - 0.004, BACK[0]], mat: 'steel' }], [{ kind: 'prism', outline: [[-0.0035, by + 0.052], [0.0035, by + 0.052], [0.0035, by + 0.0585], [-0.0035, by + 0.0585]], z: [BACK[0] - 0.004, -0.028], mat: 'steel' }]], [], { bevel: 0.0002 });
    }
    // ------------------------------------------------------------ the pendulum: suspension, rod, cast bob, rating nut
    {
      const [sx, sy, sz] = PENDULUM.suspension, D = (PENDULUM as any).D ?? 1.0026, piv = sy - PENDULUM.spring * 0.35, bobY = piv - D;
      // suspension spring and its blocks, the rod (steel) from the lower block to the nut, all in the plane z = sz
      const spring = [[sx - 0.0021, sy - PENDULUM.spring], [sx + 0.0021, sy - PENDULUM.spring], [sx + 0.0021, sy], [sx - 0.0021, sy]];
      const rodTop = sy - PENDULUM.spring - 0.008;
      parts.suspension = assembly(g, 'mv_pendulum', [
        [{ kind: 'prism', outline: spring, z: z2(sz, 0.0003), mat: STEEL }],
        [{ kind: 'prism', outline: [[sx - 0.004, sy - 0.0015], [sx + 0.004, sy - 0.0015], [sx + 0.004, sy + 0.004], [sx - 0.004, sy + 0.004]], z: z2(sz, 0.003), mat: BRASS }],
        [{ kind: 'prism', outline: [[sx - 0.0035, rodTop], [sx + 0.0035, rodTop], [sx + 0.0035, sy - PENDULUM.spring + 0.002], [sx - 0.0035, sy - PENDULUM.spring + 0.002]], z: z2(sz, 0.0032), mat: BRASS }],
        [{ kind: 'prism', outline: [[sx - PENDULUM.rod.r, bobY - 0.055], [sx + PENDULUM.rod.r, bobY - 0.055], [sx + PENDULUM.rod.r, rodTop + 0.002], [sx - PENDULUM.rod.r, rodTop + 0.002]], z: z2(sz, PENDULUM.rod.r * 2), mat: STEEL }],
      ], [], { bevel: 0.0001 });
      // the bob: a cast lens with a beaded rim and a boss where the rod passes, merged by a voxel remesh, evened, grained
      const R = PENDULUM.bob.r, h = PENDULUM.bob.thick / 2, lens: [number, number][] = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16, r = R * Math.sin(Math.PI / 2 * u) ; lens.push([Math.max(r, 0.0005), -h * Math.cos(Math.PI / 2 * u)]); }
      const lensProfile = [...lens, ...lens.slice(0, -1).reverse().map(([r, z]) => [r, -z] as [number, number])];
      const bead: [number, number][] = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12; bead.push([R - 0.0012 + 0.0024 * Math.cos(a), 0.0024 * Math.sin(a)]); }
      const bobParts = g.op('clockwork:shapes', 'mv_bob_parts', [], { shapes: [
        { kind: 'lathe', n: 96, mat: 'brass_cast', part: 'mv_bob', profile: lensProfile },
        { kind: 'lathe', n: 96, mat: 'brass_cast', part: 'mv_bob', profile: bead },
        { kind: 'prism', mat: 'brass_cast', part: 'mv_bob', outline: [[-0.004, -R * 0.15], [0.004, -R * 0.15], [0.004, R * 1.04], [-0.004, R * 1.04]], z: [-h * 0.55, h * 0.55] },
      ].map(s => ({ ...s, at: [sx, bobY, sz] })) });
      const vox = g.remesh('mv_bob_voxel', bobParts, { mode: 'voxel', voxel: 0.0006, smooth: 4, iterations: 2 });
      const even = g.remesh('mv_bob_even', vox, { edgeLength: 0.0011, featureAngle: 60, iterations: 4 });
      const evenN = g.normal('mv_bob_n0', even, {});
      const grain = g.wrangle('mv_bob_grain', evenN, { reads: ['P', 'N'], writes: { P: 'f32x3' }, params: { c: [sx, bobY, sz] }, code: ({ n, P, N, noise, params }: any) => {
        // the casting's skin: a fine grain and a few shallow pits, and the turned faces' rings (lathe marks) on the lens
        for (let i = 0; i < n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], r = Math.hypot(x - params.c[0], y - params.c[1]);
          const fine = (noise(x * 4200, y * 4200, z * 4200) - 0.5) * 0.000035, pit = Math.min(0, noise(x * 900 + 7, y * 900, z * 900) - 0.7) * 0.00012;
          const rings = Math.sin(r * 2 * Math.PI / 0.00035) * 0.0000045;
          const d = fine + pit + rings;
          P[i * 3] += N[i * 3] * d; P[i * 3 + 1] += N[i * 3 + 1] * d; P[i * 3 + 2] += N[i * 3 + 2] * d;
        }
      } });
      const bobN = g.op('clockwork:case_name', 'mv_bob_named', g.normal('mv_bob_normals', grain, {}), { set: { part: 'mv_bob', mat: 'brass_cast' } });
      parts.bob = g.uv('mv_bob_uv', bobN, { resolution: 2048, padding: 2, curvature: 1.5 });
      g.assert('bob_one_closed_casting', vox, { expect: ['mesh.openEdges == 0'], values: ['detail.remesh', 'points'] });
      // the rating nut under the bob: knurled
      const nutProfile: [number, number][] = [[0.0011, -0.0045], [0.0042, -0.0042], [0.0045, -0.0035], [0.0045, 0.0035], [0.0042, 0.0042], [0.0011, 0.0045]];
      const NUT = [sx, bobY - R - 0.0065, sz], up = { rot: [-Math.PI / 2, 0, 0], at: NUT };
      parts.nut = assembly(g, 'mv_rating_nut', [[{ kind: 'lathe', n: 64, mat: BRASS, profile: nutProfile, ...up }]], Array.from({ length: 24 }, (_, i) => { const a = 2 * Math.PI * i / 24; return { kind: 'prism', mat: BRASS, outline: [[0.0042 * Math.cos(a) - 0.00025 * Math.sin(a), 0.0042 * Math.sin(a) + 0.00025 * Math.cos(a)], [0.0052 * Math.cos(a) - 0.00025 * Math.sin(a), 0.0052 * Math.sin(a) + 0.00025 * Math.cos(a)], [0.0052 * Math.cos(a) + 0.00025 * Math.sin(a), 0.0052 * Math.sin(a) - 0.00025 * Math.cos(a)], [0.0042 * Math.cos(a) + 0.00025 * Math.sin(a), 0.0042 * Math.sin(a) - 0.00025 * Math.cos(a)]], z: [-0.0034, 0.0034], ...up }; }).concat([{ kind: 'disc', r: 0.00165, n: 24, z: [-0.006, 0.006], mat: BRASS, ...up }] as any), { bevel: 0.00008 });
    }
    // ------------------------------------------------------------ the weights: brass-cased, each on a pulley in a stirrup, the line
    // doubled up to the seatboard (hidden on the bench). At full wind the case's top hangs 0.15 m under the seatboard.
    {
      const W = (D as any).WEIGHTS, zc = W.z - D.IN_CLOCK[2], top = (CLOCK_SEAT - D.IN_CLOCK[1]) - 0.15;
      for (const [k, sx] of [['going', 1], ['strike', -1]] as [string, number][]) {
        LINES[`mv_line_${k}`] = [sx * W.x, top + 0.15, zc];
        const cx = sx * W.x, wt: [number, number][] = [[0.004, -W.h - 0.006], [W.r * 0.75, -W.h - 0.004], [W.r, -W.h + 0.004], [W.r, -0.006], [W.r * 0.8, -0.001], [0.006, 0.0005], [0.0035, 0.016]];
        const pul: [number, number][] = [[0.019, -0.003], [0.019, 0.003], [0.015, 0.0008], [0.015, -0.0008]];
        parts[`weight_${k}`] = assembly(g, `mv_weight_${k}`, [
          [{ kind: 'lathe', n: 64, mat: BRASS, profile: wt, rot: [-Math.PI / 2, 0, 0], at: [cx, top - 0.06, zc] }],
          [{ kind: 'lathe', n: 48, mat: BRASS, profile: [[0.019, -0.0028], [0.019, 0.0028], [0.0155, 0.0009], [0.0155, -0.0009]] as any, closed: true, rot: [0, Math.PI / 2, 0], at: [cx, top - 0.02, zc] }],
          [{ kind: 'prism', mat: STEEL, outline: [[cx - 0.0225, top - 0.045], [cx + 0.0225, top - 0.045], [cx + 0.0225, top - 0.02], [cx + 0.021, top - 0.02], [cx + 0.021, top - 0.043], [cx - 0.021, top - 0.043], [cx - 0.021, top - 0.02], [cx - 0.0225, top - 0.02]], z: [zc - 0.002, zc + 0.002] }],
        ], [], { bevel: 0.0003 });
        // the line: two strands from the pulley's sides up to the seatboard (the page stretches them as the weight falls)
        parts[`line_${k}`] = assembly(g, `mv_line_${k}`, [-1, 1].map(s2 => [{ kind: 'lathe', n: 10, mat: 'gut', profile: [[0.0007, 0], [0.0007, 1]] as any, rot: [Math.PI / 2, 0, 0], at: [cx + s2 * 0.0185, top + 0.15, zc] }]), [], { bevel: 0.00005 });
      }
    }
    // ------------------------------------------------------------ checks on the parts
    for (const [k, node] of Object.entries(parts)) if (!['bob'].includes(k)) g.assert(`${k}_uv_clean`, node, { expect: ['detail.uv.pack.overlapTexels == 0'], values: ['detail.uv.charts', 'detail.uv.pack.efficiency', 'detail.uv.pack.overlap'], ...(FOLDED.includes(k) ? { known: '2026-12-13: the bevel folds a few faces over each other on flat regions (overlap within one chart; being fixed on clock-bevel3); the metals read uv only for fine lap and turning marks' } : {}) });
    return parts;
  });
}

export default graph('movement', g => {
  const p = buildMovement(g);
  g.output(...Object.values(p));
});
