// The clockwork plugin: the clockmaker's workshop's own ops (demo-only), loaded with the project's scenes from plugins/.
// Its ops are listed by part: ops/core.js (shared: grain frames and painting
// through uv; the gear cutters, the train and the escapement), ops/case.js, ops/tools.js, ops/room.js.
import { definePlugin } from 'daedala';
import core from './ops/core.js';
import caseOps from './ops/case.js';
import toolOps from './ops/tools.js';
import roomOps from './ops/room.js';

export default definePlugin({
  name: 'clockwork',
  version: '0.1.0',
  description: "The clockmaker's workshop: cycloidal wheel cutters, the going train and anchor escapement, wood grain frames and painting through uv",
  requires: { daedala: '>=0.1.0-0' },
  ops: [...core, ...caseOps, ...toolOps, ...roomOps],
  solvers: { escapement: './solvers/escapement.js' },
  checks: ['./checks'],
});
