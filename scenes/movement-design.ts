// The movement's design: an eight-day longcase movement with an anchor (recoil) escapement and a seconds pendulum, striking
// the hours on a bell. Every arbor's place follows from its wheels: a wheel of N teeth and a pinion of n leaves at module m
// mesh at a centre distance m (N + n) / 2, so the arbors are placed by solving those distances. Plain values (the page
// imports this file too).
//
// The movement's own frame: origin on the centre arbor's axis in the plane of the front plate's front face; x to the right
// (seen from the dial), y up, z toward the dial. The plates are parallel to xy.
import { CLOCK, DIAL, MOVEMENT } from './layout.ts';

export const T = 0.0032;                       // plate thickness
export const GAP = 0.0511;                     // between the plates (the pillars' length)
export const FRONT = [-T, 0];                  // the front plate's z range
export const BACK = [-(2 * T + GAP), -(T + GAP)];
export const INNER = [BACK[1], FRONT[0]];      // the space between the plates
export const PLATE = { x: [-0.072, 0.072], y: [-0.1195, 0.1055] };
/** where the movement's frame sits in the clock (world), and on the bench (its stand) */
export const IN_CLOCK = [CLOCK.x, DIAL.centre[1], MOVEMENT.plates.front];

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** the point at distance ra from a and rb from b, on the side `side` (+1 left of a->b, -1 right) */
function twoCircles(a: number[], ra: number, b: number[], rb: number, side: number) {
  const d = dist(a, b), x = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - x * x));
  const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
  return [a[0] + ux * x - uy * h * side, a[1] + uy * x + ux * h * side];
}

// ---------------------------------------------------------------- the going train
export const TEETH = {
  great: 96, centrePinion: 8, centre: 60, thirdPinion: 8, third: 56, escapePinion: 7, escape: 30,
  cannon: 30, minute: 30, minutePinion: 6, hour: 72,
  strikeGreat: 78, pinWheelPinion: 8, pinWheel: 56, pins: 8, flyPinion: 7,
};
export const C = [0, 0];                                              // the centre arbor (minute hand)
export const E = [0, DIAL.seconds.cy - DIAL.centre[1]];               // the escape arbor (seconds hand): 52.5 mm above
export const G = [0.030, -0.026];                                     // the going barrel (its winding square at the right winding hole)
export const MOD = {
  great: dist(C, G) / ((TEETH.great + TEETH.centrePinion) / 2),
  centre: 0.0009,
  third: 0.0008,
  motion: 0.0006,
};
export const TH = twoCircles(C, MOD.centre * (TEETH.centre + TEETH.thirdPinion) / 2, E, MOD.third * (TEETH.third + TEETH.escapePinion) / 2, 1);   // the third arbor (left of centre)
export const ESCAPE_R = 0.0225;                                       // the escape wheel's tips
export const A = [0, E[1] + ESCAPE_R / Math.cos(Math.PI / 4)];        // the pallet arbor: the anchor spans 7.5 teeth (45 deg either side)
// motion work: cannon (on the centre arbor) 30 -> minute wheel 30 (1 : 1), its pinion 6 -> hour wheel 72 (12 : 1), both
// meshes at the same centre distance (the hour wheel rides on the cannon's pipe, round the centre arbor)
const MW_D = MOD.motion * (TEETH.cannon + TEETH.minute) / 2;
export const MW = [-MW_D * Math.SQRT1_2, -MW_D * Math.SQRT1_2];
MOD.hour = MW_D / ((TEETH.hour + TEETH.minutePinion) / 2);
// the strike train (left): its barrel at the left winding hole, the pin wheel lifting the hammer 8 times a turn, the fly
export const SG = [-0.030, -0.026];
export const PW = [-0.040, 0.004];
MOD.strike = dist(SG, PW) / ((TEETH.strikeGreat + TEETH.pinWheelPinion) / 2);
export const FLY = [-0.051, 0.0165];
MOD.fly = dist(PW, FLY) / ((TEETH.pinWheel + TEETH.flyPinion) / 2);
export const HAMMER = [-0.030, 0.045];                                // the hammer's arbor
export const PILLARS = [[-0.063, -0.108], [0.063, -0.108], [-0.063, 0.093], [0.063, 0.093]];

// depths of the wheels between the plates (z of the wheel's middle plane, in the movement's frame; the front plate's
// inner face is at -T)
const d = (mm: number) => -T - mm / 1000;
export const DEPTH = {
  great: d(5.5), barrel: [d(9), d(31)], centre: d(39), third: d(13), escape: d(46), anchor: d(46),
  strikeGreat: d(8.5), strikeBarrel: [d(11.5), d(31)], pinWheel: d(18), fly: d(43), hammerTail: d(26),
};
export const THICK = { great: 0.0021, centre: 0.0016, third: 0.0014, escape: 0.0012, motion: 0.0013, strikeGreat: 0.002, pinWheel: 0.0015, hour: 0.0013 };
// motion work in front of the front plate (z > 0): the cannon and minute wheels, then the minute pinion and the hour wheel
export const MOTION_Z = { cannon: 0.004, minute: 0.004, minutePinion: 0.0105, hour: 0.0105 };

// ---------------------------------------------------------------- ratios (turns per hour), checked by scenes/movement.ts
export const TURNS_PER_HOUR = {
  centre: 1,
  third: TEETH.centre / TEETH.thirdPinion,                                       // 7.5
  escape: (TEETH.centre / TEETH.thirdPinion) * (TEETH.third / TEETH.escapePinion), // 60: once a minute
  great: TEETH.centrePinion / TEETH.great,                                       // 1/12: once in twelve hours
  minute: TEETH.cannon / TEETH.minute,                                           // 1
  hour: (TEETH.cannon / TEETH.minute) * (TEETH.minutePinion / TEETH.hour),       // 1/12
};

// ---------------------------------------------------------------- the pendulum (a seconds pendulum: two seconds a swing there and back)
export const PENDULUM = {
  suspension: [0, A[1] + 0.0125, BACK[0] - 0.013],      // in the movement's frame: above the pallet arbor, behind the back plate
  spring: 0.045,                                          // the suspension spring's free length
  rod: { r: 0.0016, density: 7850 },                     // steel
  bob: { r: MOVEMENT.pendulum.bob.r, thick: MOVEMENT.pendulum.bob.thick, mass: 1.05 },
  amplitude: 0.064,                                       // about 3.7 degrees, as a longcase runs
};
export const WEIGHTS = { x: 0.065, z: 0.174, r: 0.029, h: 0.21, mass: 5.5, barrelR: 0.0165 };
