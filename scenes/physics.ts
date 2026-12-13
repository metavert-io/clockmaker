// The clock's physics, checked against what is known beforehand:
//   - the pendulum, swinging free from 20 and 45 degrees on the full nonlinear equation: its period within 0.5 % of
//     2 pi sqrt(L/g) with the large-amplitude series (and, at 45 degrees, well off the small-angle formula: the correction
//     matters); L is the physical pendulum's equivalent length I / (m d);
//   - the clock running (the anchor escapement giving its impulse and drop, the train's torque from the weight): the
//     period within 0.5 % of the formula at the amplitude it settles to, beating seconds once the bob is rated, a tick and a
//     tock in turn, the wheel moving half a tooth a beat (60 beats a minute for 30 teeth), a drop of about a degree and a
//     recoil the seconds hand shows;
//   - the train: the centre arbor once an hour, the escape arbor once a minute, the great wheel once in twelve hours, the
//     hour hand a twelfth of the minute hand, eight days on sixteen turns of the barrel.
import { graph } from 'daedala';
import { TEETH, PENDULUM, WEIGHTS } from './movement-design.ts';

const pendulum = { rod: PENDULUM.rod, bob: PENDULUM.bob };
export default graph('clock-physics', g => {
  for (const deg of [20, 45]) {
    const free = g.op('clockwork:escapement', `free_${deg}`, [], { escapement: false, theta0: deg, seconds: 40, measure: 10, pendulum });
    g.assert(`free_${deg}_period`, free, { expect: ['abs(detail.escapement.errorSeries) < 0.005'], values: ['detail.escapement.period', 'detail.escapement.series', 'detail.escapement.smallAngle', 'detail.escapement.errorSeries', 'detail.escapement.amplitudeDeg', 'detail.escapement.L'] });
  }
  const big = g.op('clockwork:escapement', 'free_45_again', [], { escapement: false, theta0: 45, seconds: 20, measure: 6, pendulum });
  g.assert('large_amplitude_correction_matters', big, { expect: ['abs(detail.escapement.errorSmallAngle) > 0.03'], values: ['detail.escapement.errorSmallAngle'] });
  const run = g.op('clockwork:escapement', 'running', [], { escapement: true, theta0: 3.55, seconds: 240, measure: 40, pendulum });
  g.assert('running_period_formula', run, { expect: ['abs(detail.escapement.errorSeries) < 0.005'], values: ['detail.escapement.period', 'detail.escapement.series', 'detail.escapement.errorSeries', 'detail.escapement.amplitudeDeg'] });
  g.assert('beats_seconds', run, { expect: ['abs(detail.escapement.period - 2) < 0.0005', 'abs(detail.escapement.beatInterval - 1) < 0.0005', 'abs(detail.escapement.rateSecondsPerDay) < 2'], values: ['detail.escapement.beatInterval', 'detail.escapement.rateSecondsPerDay', 'detail.escapement.D'] });
  g.assert('tick_tock_drop_recoil', run, { expect: ['abs(detail.escapement.ticks - detail.escapement.tocks) <= 1', 'detail.escapement.dropDeg.min > 0.3', 'detail.escapement.dropDeg.max < 2', 'detail.escapement.recoilDeg > 0.5', 'detail.escapement.amplitudeDeg > 2.5', 'detail.escapement.amplitudeDeg < 5'], values: ['detail.escapement.dropDeg', 'detail.escapement.recoilDeg', 'detail.escapement.amplitudeDeg'] });
  const train = g.op('clockwork:train', 'train', [], { teeth: TEETH, barrel: { r: WEIGHTS.barrelR, turns: 16, pulley: 2 } });
  g.assert('train_ratios', train, { expect: ['detail.train.turnsPerHour.centre == 1', 'abs(detail.train.turnsPerHour.escape - 60) < 1e-9', 'abs(detail.train.greatHoursPerTurn - 12) < 1e-9', 'abs(detail.train.hourToMinute - 1 / 12) < 1e-12', 'abs(detail.train.beatsPerHour - 3600) < 1e-9', 'detail.train.runningDays >= 8'], values: ['detail.train.turnsPerHour', 'detail.train.runningDays', 'detail.train.weightDrop'] });
});
