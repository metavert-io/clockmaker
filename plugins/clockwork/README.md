# clockwork

The Clockmaker's Workshop's own [Daedala](https://github.com/metavert-io/daedala) plugin. It lives in the project's
`plugins/` folder, so Daedala loads it with the project's scenes, under the project's trust (`daedala project trust`).

## Ops

Shared (`ops/core.js`):

- `clockwork:shapes`: closed solids for a clock's parts from a list of specs: outlines extruded (plates, cocks, the
  anchor, hands), turned solids (arbors, pillars, the barrel), and the cutters a wheel-cutting engine would take out of a
  blank (cycloidal tooth spaces, pinion leaves, the crossings between spokes), ready for a `boolean`.
- `clockwork:train`: a gear train from its tooth counts, as numbers to check: each arbor's turns an hour, the escape
  wheel's beats an hour, the motion work's ratio, how long the weight runs.
- `clockwork:escapement`: the pendulum and recoil anchor escapement simulated with `solvers/escapement.js`, for the
  scenes' checks (period, amplitude, beat, drop and recoil).
- `clockwork:grainframe`: where each point of an unwrapped part lies in its board's own frame (along the grain, across
  the face, depth), for the page's wood grain.
- `clockwork:paint`: flat artwork (pen and brush strokes, filled shapes, dots) drawn onto a part through its texture
  coordinates as signed distances: the dial's numerals and name, the inlay, the drawings.

The case (`ops/case.js`):

- `clockwork:case_extrude`: flat outlines extruded into boards and cutters, each with its own grain frame.
- `clockwork:case_moulding`: a moulding's profile swept along a path, mitred where it turns.
- `clockwork:case_lathe`: turned work (columns, capitals, finials) from a section.
- `clockwork:case_seams`: marks where one board meets another, for the unwrap.
- `clockwork:case_inherit`: after a boolean, the cut faces take the attributes of the board they were cut into.
- `clockwork:case_name`: names the material and part of a selection of faces.
- `clockwork:case_vn`: per-corner normals, so merged pieces all carry the same kind.

The tools (`ops/tools.js`):

- `clockwork:toolframe`: where each point of an unwrapped tool lies along the tool and across its face, in metres.
- `clockwork:toolstamp`: the same names and frame on every face of a part (after a voxel remesh, which drops them).
- `clockwork:toolwear`: wear from shape: rounded edges and corners rubbed bright by handling.
- `clockwork:toolpack`: up to four float attributes packed into one vertex attribute, to save vertex buffers.

## Solver and library

- `solvers/escapement.js`: the pendulum on the full nonlinear equation, driven by the recoil anchor. Browser-safe: the
  page imports it as `daedala:clockwork/solvers/escapement` (through `daedala/vite`), and the checks run the same code.
- `lib/font.js`: the workshop's stroke font (roman, copperplate and a hand), used by `clockwork:paint`.
- `lib/gearing.js`: tooth forms and gearing numbers.

## Check it

From the project's root:

```sh
npm run daedala -- plugin test clockwork                  # the asserts in checks/
node --test plugins/clockwork/test/font.test.js           # the font's unit test
npm run daedala -- describe clockwork:escapement          # an op as agents see it
```
