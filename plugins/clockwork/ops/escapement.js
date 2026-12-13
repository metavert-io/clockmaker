// escapement: the clock's pendulum and anchor escapement simulated (solvers/escapement.js, the same code the page runs), for
// checks: the period against the formula with the large-amplitude series, the amplitude it settles to, the beats, the drop
// and the recoil. With escapement: false, a free pendulum let go from `theta0`.
import { Geometry } from 'daedala';
import { createEscapement, pendulumProps, periodSeries, periodExact, rate, bobDistanceFor, DEG } from '../solvers/escapement.js';

export default {
  name: 'escapement', version: 1, category: 'simulate',
  summary: 'A physical pendulum on the full nonlinear equation, driven by an anchor (recoil) escapement through its impulse and drop (or swinging free): its period against 2 pi sqrt(L/g) with the large-amplitude series, amplitude, beats, drop and recoil.',
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    seconds: { type: 'number', default: 180, min: 1, doc: 'How long to run (s).' },
    measure: { type: 'int', default: 30, min: 2, doc: 'Swings at the end to measure the period over.' },
    escapement: { type: 'bool', default: true, doc: 'false: a free pendulum (no impulse, no damping unless damping is given).' },
    theta0: { type: 'number', default: 3.5, doc: 'Starting angle (degrees).' },
    damping: { type: 'number', default: -1, doc: 'b (N m s); -1: the clock\'s (1.6e-3 with the escapement, 0 free).' },
    rate: { type: 'bool', default: true, doc: 'Move the bob (the rating nut) so the clock beats seconds first.' },
    D: { type: 'number', default: 0, doc: 'The bob\'s centre below the pivot (m); 0: from rate, or for L = g / pi^2.' },
    pendulum: { type: 'object', default: {}, doc: '{ rod: { r, density }, bob: { r, thick, mass } }' },
    tauW: { type: 'number', default: 3.8e-4, doc: "The weight's torque at the escape arbor (N m)." },
  },
  reads: [], writes: ['detail.escapement'],
  example: "g.op('clockwork:escapement', 'big_swing', [], { escapement: false, theta0: 40, seconds: 60 })",
  cook(ctx, _i, s) {
    const base = { rod: s.pendulum.rod, bob: s.pendulum.bob, tauW: s.tauW };
    let D = s.D, rated = null;
    if (!D) { if (s.escapement && s.rate) { rated = rate(base); D = rated.D; } else D = bobDistanceFor(9.80665 / Math.PI ** 2, base); }
    const b = s.damping >= 0 ? s.damping : s.escapement ? 1.6e-3 : 0;
    const c = createEscapement({ ...base, D, escapement: s.escapement, theta0: s.theta0 * DEG, b });
    const t0 = performance.now();
    c.step(s.seconds, s.escapement ? 0.0005 : 0.0002);
    const P = pendulumProps({ ...base, D }), p = c.period(s.measure), A = c.amplitude, g9 = P.g;
    const small = 2 * Math.PI * Math.sqrt(P.L / g9), series = periodSeries(P.L, g9, A), exact = periodExact(P.L, g9, A);
    const ev = c.takeEvents(), beats = ev.filter(e => e.type === 'tick' || e.type === 'tock');
    const last = beats.slice(-60), gaps = last.slice(1).map((e, i) => e.t - last[i].t), drops = last.map(e => e.drop / DEG);
    const ticks = last.filter(e => e.type === 'tick').length, tocks = last.length - ticks;
    const detail = {
      L: +P.L.toFixed(6), D: +D.toFixed(6), mass: +P.m.toFixed(4), amplitudeDeg: +(A / DEG).toFixed(4),
      period: p ? +p.mean.toFixed(7) : null, periodSpread: p ? +p.spread.toExponential(2) : null,
      smallAngle: +small.toFixed(7), series: +series.toFixed(7), exact: +exact.toFixed(7),
      errorSeries: p ? +((p.mean - series) / series).toExponential(3) : null,
      errorSmallAngle: p ? +((p.mean - small) / small).toExponential(3) : null,
      beats: beats.length, beatInterval: gaps.length ? +(gaps.reduce((x, y) => x + y, 0) / gaps.length).toFixed(6) : null,
      ticks, tocks, dropDeg: drops.length ? { min: +Math.min(...drops).toFixed(4), max: +Math.max(...drops).toFixed(4) } : null,
      recoilDeg: +(c.recoil / DEG).toFixed(3), wheelTeethPerBeat: s.escapement ? 0.5 : 0,
      rateSecondsPerDay: p && s.escapement ? +((2 - p.mean) / 2 * 86400).toFixed(3) : null,
      ms: +(performance.now() - t0).toFixed(1), ...(rated ? { rated: { D: +rated.D.toFixed(6), period: +rated.period.toFixed(8) } } : {}),
    };
    const g = new Geometry(); g.detail.escapement = detail;
    return g;
  },
};
