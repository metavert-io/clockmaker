import { Geometry } from 'daedala';

// train: a clock's gear train from its teeth, as numbers to check: each arbor's turns an hour (driven from the centre
// arbor's one turn), the escape wheel's beats an hour, the motion work's ratio, how long the weight runs.
export function trainTurns(t) {
  const third = t.centre / t.thirdPinion, escape = third * t.third / t.escapePinion, great = t.centrePinion / t.great;
  const minute = t.cannon / t.minute, hour = minute * t.minutePinion / t.hour;
  return { centre: 1, third, escape, great, minute, hour, beatsPerHour: escape * t.escape * 2 };
}
export default {
  name: 'train', version: 1, category: 'fields',
  summary: "A clock's going train and motion work from their teeth: every arbor's turns an hour, the beats an hour, the hour hand's ratio to the minute hand's, and how long a fall of the weight lasts.",
  inputs: { min: 0, max: 0, doc: 'None.' },
  settings: {
    teeth: { type: 'object', default: {}, doc: '{ great, centrePinion, centre, thirdPinion, third, escapePinion, escape, cannon, minute, minutePinion, hour }' },
    barrel: { type: 'object', default: { r: 0.0165, turns: 16, pulley: 2 }, doc: 'The barrel: radius (m), turns of line, the pulley (2: the weight hangs on a pulley).' },
  },
  reads: [], writes: ['detail.train'],
  example: "g.op('clockwork:train', 'train', [], { teeth: TEETH })",
  cook(ctx, _i, s) {
    const t = s.teeth; for (const k of ['great', 'centrePinion', 'centre', 'thirdPinion', 'third', 'escapePinion', 'escape', 'cannon', 'minute', 'minutePinion', 'hour']) if (!(t[k] > 0)) ctx.fail('missing_teeth', `train needs teeth.${k}.`);
    const turns = trainTurns(t), hoursPerTurn = 1 / turns.great, days = s.barrel.turns * hoursPerTurn / 24;
    const g = new Geometry();
    return Object.assign(g, { detail: { ...g.detail, train: { turnsPerHour: turns, beatsPerHour: turns.beatsPerHour, secondsPerEscapeTurn: 3600 / turns.escape, hourToMinute: turns.hour / turns.minute, greatHoursPerTurn: hoursPerTurn, runningDays: days, weightDrop: s.barrel.turns * 2 * Math.PI * s.barrel.r / s.barrel.pulley } } });
  },
};
