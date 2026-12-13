// The workshop's plan: where everything stands, in metres, y up. Every scene and the page read their places from here, so the
// parts made by different steps meet: the case round the movement, the papers beside the mat, the lamp clear of the tools.
// Plain values only (the page imports this file too).
//
// The room: the back wall (with the window) is the plane z = 0, the room runs toward +z; the floor is y = 0. The viewer
// stands in front of the bench (z about 1.2 to 1.8) looking at the window, with the clock standing to the right.

export const ROOM = { x0: -1.7, x1: 2.45, z0: 0, z1: 3.4, height: 2.72, wall: 0.34 };   // wall: the back wall's thickness (the window's reveal)

// The window in the back wall, above the bench: a sash of small panes; dusk outside.
export const WINDOW = { x0: -0.62, x1: 0.62, y0: 1.1, y1: 2.16, sill: 1.1 };

// The bench: its top's upper surface at y = top; front edge at zFront (the side the clockmaker sits), back at zBack.
export const BENCH = { x0: -1.08, x1: 1.08, zBack: 0.04, zFront: 0.78, top: 0.92, thick: 0.055 };

// Things on the bench (footprints, so nothing overlaps): centres [x, z] and sizes [w (x), d (z)] in metres, on top of the bench
export const ON_BENCH = {
  mat: { c: [0.09, 0.47], size: [0.62, 0.46], thick: 0.004 },          // the leather mat; its top at BENCH.top + thick
  cradle: { c: [0.04, 0.43], size: [0.24, 0.17] },                      // the movement stand with the half-built movement (on the mat)
  loose: { c: [0.29, 0.5], size: [0.17, 0.36] },                        // loose wheels, pinions, screws, the front plate lying flat (on the mat)
  loupe: { c: [0.3, 0.7], r: 0.028 },                                   // the eyeglass, lying on the mat's front right corner
  tweezers: { c: [-0.08, 0.68], yaw: 0.35, length: 0.12 },              // on the mat, in front of the movement
  lamp: { c: [-0.42, 0.29], r: 0.085, height: 0.47 },                  // the oil lamp: its flame about 0.33 above the bench
  papers: { c: [-0.74, 0.5], size: [0.5, 0.42] },                       // drawings and plans, overlapping, at the left
  rack: { c: [0.42, 0.11], size: [0.5, 0.1] },                          // files and screwdrivers in a rack along the back
  vice: { c: [0.8, 0.74], jawTop: 0.1 },                               // the bench vice at the front edge, right; its jaws' top 0.1 above the bench
  lathe: { c: [0.8, 0.74], length: 0.24 },                              // the turns, held in the vice, along x
  screwdrivers: { c: [0.56, 0.62], size: [0.2, 0.12] },                 // a couple laid on the bench beside the mat
  files: { c: [0.62, 0.38], size: [0.18, 0.2] },                        // a couple of files laid on the bench
};
export const LAMP_FLAME = [ON_BENCH.lamp.c[0], BENCH.top + 0.335, ON_BENCH.lamp.c[1]];

// The longcase clock: stands on the floor to the right of the bench, its back board against the wall. Its sections bottom to
// top (y ranges); widths along x (centred on CLOCK.x), depths along z from the wall.
export const CLOCK = {
  x: 1.66,
  plinth: { y: [0, 0.09], width: 0.54, depth: 0.29 },
  base: { y: [0.09, 0.58], width: 0.5, depth: 0.27 },
  waist: { y: [0.58, 0.66] },                                           // the moulding between base and trunk
  trunk: { y: [0.66, 1.5], width: 0.37, depth: 0.215, door: { y: [0.72, 1.42], width: 0.27 }, lenticle: { y: 0.835, r: 0.052 } },
  neck: { y: [1.5, 1.56] },                                             // the moulding under the hood
  hood: { y: [1.56, 2.2], width: 0.5, depth: 0.29, slide: 0.3 },        // the hood slides forward (+z) off the movement
  crest: { y: [2.2, 2.36] },                                            // swan-neck pediment with the pierced fret
  finials: { top: 2.47 },
  seatboard: { y: 1.596, thick: 0.022 },                                // the board the movement stands on (resting on the trunk's cheeks)
};

// The dial (break-arch, 12 inch): its plate in the plane z = DIAL.z (its front face), centred on CLOCK.x.
export const DIAL = {
  z: 0.236, width: 0.305, square: [1.585, 1.89],                        // the square part's y range
  arch: { cy: 1.89, r: 0.118 },                                         // the arch: a half circle on top of the square part
  centre: [1.66, 1.7375],                                               // the hands' arbor (x, y)
  chapter: { r0: 0.094, r1: 0.137 },                                    // the chapter ring
  seconds: { cy: 1.79, r: 0.03 },                                       // the seconds dial, above the centre
  winding: [[-0.052, -0.035], [0.052, -0.035]],                         // winding holes relative to the centre (going right, strike left)
  name: { cy: 1.945 },                                                  // the maker's name boss in the arch
};

// The movement behind the dial (eight-day, anchor escapement, seconds pendulum): plates of brass, their faces at z values below.
export const MOVEMENT = {
  plates: { width: 0.13, height: 0.17, thick: 0.0032, back: 0.141, front: 0.1985 },   // back plate's back face z, front plate's front face z
  bottom: 1.618,                                                         // the plates' bottom edge (on the seatboard)
  pendulum: { suspension: [1.66, 1.81, 0.128], L: 0.99396, bob: { r: 0.057, thick: 0.032 } },
};

// The movement on the bench: the same design, on its stand, facing the clockmaker (+z), centred at ON_BENCH.cradle.
export const BENCH_MOVEMENT = { c: [0.04, 0.43], plateBottom: BENCH.top + 0.004 + 0.07 };

// Light
export const DUSK = { sun: [-0.3, 0.05, -1], sky: 'dusk' };             // the sun just set behind the window (toward -z)
