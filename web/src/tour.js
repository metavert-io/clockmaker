// The tour: about ninety seconds round the workshop on Daedala's camera path (daedala/solvers/path: a centripetal
// Catmull-Rom through the keyed eye points, timed by arc length with a monotone cubic so the pace is even and slows into
// holds, its gaze on a critically damped spring). Brisk, with close passes: the half-built movement's teeth and bevels,
// the loose escape wheel, the drawings, the tools, the lenticle and the bob, the dial's numerals and hands, a spandrel, the
// crest and a finial. Any touch hands the camera back. window.__demo.tour.at(T) poses the camera at time T (for shots).
import { makePath, playPath, motion } from 'daedala/solvers/path';

// [time (s), eye, look-at, name]
export const KEYS = [
  [0, [0.75, 1.62, 2.55], [0.55, 1.1, 0.3], 'the workshop at dusk'],
  [7, [0.2, 1.36, 1.45], [0.05, 1.0, 0.42], 'the bench'],
  [13, [0.24, 1.2, 0.72], [0.04, 1.08, 0.44], 'the movement in its cradle'],
  [19, [0.11, 1.105, 0.56], [0.045, 1.085, 0.45], 'teeth and bevels'],
  [25, [0.36, 1.03, 0.72], [0.3, 0.935, 0.5], 'the loose escape wheel'],
  [31, [-0.52, 1.13, 0.82], [-0.73, 0.93, 0.52], 'the drawings'],
  [37, [-0.66, 1.01, 0.66], [-0.73, 0.925, 0.53], 'the calculations'],
  [43, [-0.3, 1.16, 0.62], [-0.42, 1.2, 0.29], 'the lamp'],
  [50, [0.66, 1.1, 1.0], [0.66, 0.94, 0.55], 'files and screwdrivers'],
  [55, [0.9, 1.04, 0.98], [0.8, 1.0, 0.75], 'the vice and the turns'],
  [62, [1.42, 0.95, 1.05], [1.66, 0.84, 0.2], 'the trunk'],
  [67, [1.62, 0.86, 0.5], [1.66, 0.835, 0.2], 'the lenticle and the bob'],
  [73, [1.6, 1.76, 0.72], [1.66, 1.76, 0.23], 'the dial'],
  [78, [1.645, 1.82, 0.4], [1.66, 1.79, 0.24], 'numerals and hands'],
  [82, [1.575, 1.655, 0.34], [1.545, 1.62, 0.236], 'a spandrel'],
  [87, [1.5, 2.26, 0.9], [1.66, 2.33, 0.2], 'the crest and finials'],
  [94, [0.45, 1.62, 2.55], [0.85, 1.25, 0.3], 'the workshop'],
];

export function makeTour({ camera, controls, onChange = () => {} }) {
  const keyed = KEYS.map(([t, e, l]) => [t, e, l]);
  const made = makePath({ keys: keyed, spacing: 0.08, iterations: 120, passes: 30, hz: 30, gaze: 3.2 });
  const play = playPath(made);
  let playing = false, clock = 0, frozen = false;
  const pose = T => { const r = play(Math.max(0, Math.min(made.end, T))); camera.position.set(...r.eye); camera.lookAt(...r.look); return r; };
  return {
    get playing() { return playing; },
    get end() { return made.end; },
    keys: KEYS, report: made.report,
    play() { clock = 0; playing = true; frozen = false; controls.hold(true); onChange(true); return true; },
    /** hold the camera at time T (for shots) */
    freeze(T) { clock = T; playing = true; frozen = true; controls.hold(true); pose(T); },
    stop() { if (!playing) return; playing = false; const r = play(Math.min(clock, made.end)); controls.hold(false); controls.look(r.eye, r.look); onChange(false); },
    update(dt) { if (!playing) return; if (!frozen) clock += dt; pose(clock); if (!frozen && clock >= made.end) this.stop(); },
    get time() { return clock; },
    at(T) { return pose(T); },
    motion: () => motion(play, made.end),
  };
}
