// The clock's sound, made by Daedala's sound module from what makes it: the tick and the tock (clockTick: the escape
// wheel's tooth locking on each pallet, ringing the anchor, the wheel, the plates and the case), each played at the moment
// the solver's tooth lands; the hour on the bell (bellStrike: a hemispherical shell's partials), a blow as the hammer falls;
// the ratchet's clicks when winding. Heard from where the camera is (louder and duller by distance, panned by side).
import { clockTick, bellStrike, createSoundscape, hear, noise } from 'daedala/sound';
import { CLOCK, MOVEMENT } from '../../../scenes/layout.ts';
import { WEIGHTS } from '../../../scenes/movement-design.ts';

export function makeClockSound({ position, camera }) {
  let ctx = null, sc = null, on = false, ticks = null, bell = null, ratchet = null;
  const trunk = [CLOCK.trunk.width - 0.03, CLOCK.trunk.y[1] - CLOCK.trunk.y[0], CLOCK.trunk.depth - 0.02];
  function make() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); sc = createSoundscape(ctx);
    const sr = ctx.sampleRate, caseOf = { size: trunk, wood: 'mahogany', thickness: 0.013, opening: 0.02 };
    // a few of each, seeded differently, so no two beats are the same
    ticks = { tick: [1, 2, 3].map(seed => sc.buffer(clockTick({ sampleRate: sr, kind: 'tick', strength: 0.9, case: caseOf, seed }).samples)),
      tock: [4, 5, 6].map(seed => sc.buffer(clockTick({ sampleRate: sr, kind: 'tock', strength: 0.9, case: caseOf, seed }).samples)) };
    bell = [7, 8].map(seed => sc.buffer(bellStrike({ sampleRate: sr, diameter: 0.113, thickness: 0.0026, material: 'bell-metal', hammer: { contact: 0.00035, strength: 0.9 }, seconds: 6, seed }).samples));
    const r = noise(sr, 0.03, 'white', 9); for (let i = 0; i < r.length; i++) r[i] *= Math.exp(-i / (sr * 0.004)) * 0.6;
    ratchet = sc.buffer(r);
  }
  const where = () => { const p = position(), c = camera.position, right = [camera.matrixWorld.elements[0], camera.matrixWorld.elements[1], camera.matrixWorld.elements[2]]; return hear({ at: [p.x, p.y, p.z], size: 0.25, level: 1 }, { position: [c.x, c.y, c.z], right }, { alpha: 0.01 }); };
  let n = 0;
  return {
    toggle() { if (!ctx) make(); on = !on; sc.setOn(on, 0.6); return on; },
    get on() { return on; },
    /** a tooth landed: event from the solver (type tick | tock, speed) */
    beat(ev, lapse = 1) {
      if (!on || lapse > 8) return;
      const h = where(), list = ticks[ev.type], g = Math.min(1.2, 0.55 + ev.speed * 0.12);
      sc.play(list[n++ % list.length], { gain: h.gain * g * 0.8, pan: h.pan, cutoff: h.cutoff });
    },
    blow(k) { if (!on) return; const h = where(); sc.play(bell[k % 2], { gain: h.gain * 0.9, pan: h.pan, cutoff: h.cutoff }); },
    wind() { if (!on) return; for (let i = 0; i < 24; i++) sc.play(ratchet, { gain: 0.35, when: i * 0.09 + Math.random() * 0.01, rate: 0.9 + Math.random() * 0.2 }); },
    update() {},
  };
}
