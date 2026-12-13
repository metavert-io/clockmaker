// The case's ops (see index.js): mouldings swept along paths with mitred corners, flat outlines extruded into boards
// and cutters, turned work, board seams for the unwrap, and naming a selection's material or part.
import moulding from './case/moulding.js';
import extrude from './case/extrude.js';
import lathe from './case/lathe.js';
import seams from './case/seams.js';
import name from './case/setmat.js';
import vn from './case/vnormal.js';
import inherit from './case/inherit.js';
export default [moulding, extrude, lathe, seams, name, vn, inherit];
