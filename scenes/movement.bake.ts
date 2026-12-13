// Bake step "movement": the movement's parts as glTF (web/public/data/movement.glb), in the movement's own frame, each
// rotating part a node whose translation is its arbor (its pivot), and its part of the manifest: what each part is (for the
// inspect card), its teeth and turns an hour, and how far it moves in the exploded view.
import { join } from 'node:path';
import { cooked, writePart, DATA } from './lib/bake.ts';
import { buildMovement, LINES } from './movement.ts';
import * as D from './movement-design.ts';
import { rate } from '../plugins/clockwork/solvers/escapement.js';

const { C, G, TH, E, A, MW, SG, PW, FLY, HAMMER, TEETH, MOD, PENDULUM, IN_CLOCK, TURNS_PER_HOUR } = D as any;
const fmt = (x: number) => (x >= 1 ? x.toFixed(x % 1 ? 2 : 0) : `1/${(1 / x).toFixed(0)}`);

export async function bake() {
  const r = rate({ rod: PENDULUM.rod, bob: PENDULUM.bob });
  (PENDULUM as any).D = r.D;
  const piv = [PENDULUM.suspension[0], PENDULUM.suspension[1] - PENDULUM.spring * 0.35, PENDULUM.suspension[2]];
  const nodes: Record<string, any> = {
    mv_great: { translation: [G[0], G[1], 0] }, mv_centre: { translation: [C[0], C[1], 0] }, mv_third: { translation: [TH[0], TH[1], 0] },
    mv_escape: { translation: [E[0], E[1], 0] }, mv_anchor: { translation: [A[0], A[1], 0] }, mv_cannon: { translation: [C[0], C[1], 0] },
    mv_minute_wheel: { translation: [MW[0], MW[1], 0] }, mv_hour_wheel: { translation: [C[0], C[1], 0] }, mv_strike_great: { translation: [SG[0], SG[1], 0] },
    mv_pin_wheel: { translation: [PW[0], PW[1], 0] }, mv_fly: { translation: [FLY[0], FLY[1], 0] }, mv_hammer: { translation: [HAMMER[0], HAMMER[1], 0] },
    mv_pendulum: { translation: piv }, mv_bob: { translation: piv }, mv_rating_nut: { translation: piv },
  };
  const { values, graph } = await cooked('bake-movement', g => {
    const p = buildMovement(g);
    for (const [k, t] of Object.entries(LINES)) nodes[k] = { translation: t };
    // the bob has smooth corner normals like the rest (a bevel that chooses no edge writes them)
    const bob = g.bevel('mv_bob_vn', p.bob, { edges: 'angle > 179', width: 0.0001, smoothAngle: 60 });
    const all = g.merge('mv_all', [...Object.entries(p).filter(([k]) => k !== 'bob').map(([, v]) => v), bob]);
    const withN = g.normal('mv_all_n', all, {});
    // shaded only by what both copies have (the bench's copy has no backcock, bell or pendulum: their shade would show
    // there as dark smudges on its plates)
    const OUT_ON_BENCH = ['backcock', 'screws', 'bell', 'bellStand', 'suspension', 'nut', 'hammer', 'cannon', 'minute', 'hour', 'cradle', 'weight_going', 'weight_strike', 'line_going', 'line_strike', 'front', 'anchor', 'escape', 'third'];   // (the front plate, anchor, escape and third wheels lie loose on the bench)
    const shared = g.merge('mv_shared', Object.entries(p).filter(([k]) => !OUT_ON_BENCH.includes(k) && k !== 'bob').map(([, v]) => v));
    const ao = g.occlusion('mv_ao', [withN, shared], { rays: 48, distance: 0.035, bias: 0.00008, soft: true, self: false });
    return [g.export('mv_glb', ao, { file: join(DATA, 'movement.glb'), parts: 'part', material: 'mat', attributes: ['ao'], nodes })];
  });
  const exp = [...values.values()].find((v: any) => v.detail?.export)?.detail.export;
  if (exp) console.log(`  movement.glb: ${(exp.bytes / 1e6).toFixed(1)} MB, ${exp.nodes.length} nodes (${exp.nodes.filter((x: any) => x.kind === 'part').map((x: any) => `${x.name} ${x.triangles}`).join(', ')})`);
  const tph = TURNS_PER_HOUR;
  const wheelRows = (teeth: number, module: number, extra: [string, any][] = []) => [['Teeth', teeth], ['Module', `${(module * 1000).toFixed(2)} mm (pitch diameter ${(module * teeth * 1000).toFixed(1)} mm)`], ...extra];
  const info: Record<string, any> = {
    mv_great: { label: 'Great wheel and barrel', kind: 'Going train', rows: wheelRows(TEETH.great, MOD.great, [['Drives', `centre pinion of ${TEETH.centrePinion}: 1 turn in 12 hours`], ['Barrel', '16 turns of gut: eight days']]), text: 'The weight\'s line winds round the barrel; the great wheel turns once in twelve hours and drives the whole going train. The ratchet and click let you wind it back without turning the train.', explode: [0, 0, 0.034], turnsPerHour: tph.great },
    mv_centre: { label: 'Centre wheel and pinion', kind: 'Going train', rows: wheelRows(TEETH.centre, MOD.centre, [['Pinion', `${TEETH.centrePinion} leaves (from the great wheel: ${TEETH.great} / ${TEETH.centrePinion} = 12)`], ['Turns', 'once an hour: the minute hand']]), text: 'Its arbor runs through the front plate and carries the cannon pinion and the minute hand: one turn an hour.', explode: [0, 0, 0.024], turnsPerHour: tph.centre },
    mv_third: { label: 'Third wheel and pinion', kind: 'Going train', rows: wheelRows(TEETH.third, MOD.third, [['Pinion', `${TEETH.thirdPinion} leaves (centre ${TEETH.centre} / ${TEETH.thirdPinion} = 7.5)`], ['Turns', '7.5 an hour']]), text: 'Steps the train up between the centre wheel and the escape wheel.', explode: [0, 0, 0.03], turnsPerHour: tph.third },
    mv_escape: { label: 'Escape wheel', kind: 'Escapement', rows: wheelRows(TEETH.escape, 0, [['Pinion', `${TEETH.escapePinion} leaves (third ${TEETH.third} / ${TEETH.escapePinion} = 8)`], ['Turns', 'once a minute: the seconds hand'], ['Beats', 'two a tooth: 60 a minute']]).filter((r: any) => r[0] !== 'Module'), text: 'Thirty teeth, each locked and released by the anchor\'s pallets: it moves half a tooth a beat, a degree of drop and a small recoil you can see on the seconds hand.', explode: [0, 0, 0.014], turnsPerHour: tph.escape },
    mv_anchor: { label: 'Anchor and crutch', kind: 'Escapement (recoil)', rows: [['Span', '7.5 teeth'], ['Lift', `${(r.amplitude * 180 / Math.PI).toFixed(1)} degree swing`]], text: 'The anchor rocks with the pendulum through the crutch. Each pallet holds a tooth, pushes it back as the pendulum swings out (the recoil), takes the impulse as it swings back, and lets it go past the middle.', explode: [0, 0, -0.018] },
    mv_cannon: { label: 'Cannon pinion', kind: 'Motion work', rows: wheelRows(TEETH.cannon, MOD.motion, [['Turns', 'once an hour (friction-tight on the centre arbor)']]), text: 'Carries the minute hand; slips on its spring so the hands can be set.', explode: [0, 0, 0.07], turnsPerHour: tph.minute },
    mv_minute_wheel: { label: 'Minute wheel', kind: 'Motion work', rows: wheelRows(TEETH.minute, MOD.motion, [['Pinion', `${TEETH.minutePinion} leaves`], ['Ratio', `${TEETH.cannon} : ${TEETH.minute}, then ${TEETH.minutePinion} : ${TEETH.hour}`]]), text: 'Takes the cannon pinion\'s turn and slows it twelve times for the hour wheel.', explode: [0, 0, 0.082], turnsPerHour: tph.minute },
    mv_hour_wheel: { label: 'Hour wheel', kind: 'Motion work', rows: wheelRows(TEETH.hour, MOD.hour, [['Turns', 'once in twelve hours: the hour hand']]), text: `${TEETH.minutePinion} : ${TEETH.hour} = 1 : 12. It rides on the cannon pinion's pipe.`, explode: [0, 0, 0.094], turnsPerHour: tph.hour },
    mv_strike_great: { label: 'Striking great wheel', kind: 'Strike train', rows: wheelRows(TEETH.strikeGreat, MOD.strike, [['Blows a turn', '78 (1 + 2 + ... + 12)']]), text: 'Seventy-eight teeth: one turn for the 78 blows of twelve hours.', explode: [0, 0, 0.034] },
    mv_pin_wheel: { label: 'Pin wheel', kind: 'Strike train', rows: wheelRows(TEETH.pinWheel, MOD.fly, [['Pins', TEETH.pins], ['Pinion', `${TEETH.pinWheelPinion} leaves`]]), text: 'Each pin lifts the hammer\'s tail and lets it fall: one blow.', explode: [0, 0, 0.028] },
    mv_fly: { label: 'Fly', kind: 'Strike train', rows: [['Pinion', `${TEETH.flyPinion} leaves`]], text: 'Its vanes beat the air to set the pace of the strike.', explode: [0, 0, 0.018] },
    mv_hammer: { label: 'Hammer', kind: 'Strike', rows: [], text: 'Lifted by the pin wheel, it falls on the bell: the hour.', explode: [0, 0.01, -0.02] },
    mv_bell: { label: 'Bell', kind: 'Strike', rows: [['Diameter', '113 mm'], ['Metal', 'bell metal']], text: 'A hemispherical bell, its partials those of a thin shell.', explode: [0, 0.06, -0.01] },
    mv_bell_stand: { label: 'Bell stand', kind: 'Strike', rows: [], text: '', explode: [0, 0.06, -0.01] },
    mv_front_plate: { label: 'Front plate', kind: 'Frame', rows: [['Thickness', '3.2 mm'], ['Pillars', 4]], text: 'Drilled for every pivot, with oil sinks round the holes. Held on the pillars by taper pins.', explode: [0, 0, 0.052] },
    mv_back_plate: { label: 'Back plate', kind: 'Frame', rows: [['Thickness', '3.2 mm']], text: 'The pillars are riveted into it; the backcock and bell stand are screwed to it.', explode: [0, 0, -0.006] },
    mv_pillars: { label: 'Pillars', kind: 'Frame', rows: [['Length between plates', '51.1 mm']], text: 'Turned brass, riveted to the back plate, pinned through the front.', explode: [0, 0, 0.02] },
    mv_backcock: { label: 'Backcock', kind: 'Pendulum', rows: [], text: 'Holds the suspension spring the pendulum hangs from.', explode: [0, 0.01, -0.03] },
    mv_screws: { label: 'Screws', kind: 'Blued steel', rows: [], text: 'Slotted cheese-head screws, blued in the fire.', explode: [0, 0, -0.04] },
    mv_pendulum: { label: 'Pendulum rod and suspension', kind: 'Pendulum', rows: [['Equivalent length', `${(r.D).toFixed(4)} m to the bob`], ['Period', `${r.period.toFixed(5)} s`]], text: 'A seconds pendulum: two seconds there and back.', explode: [0, -0.02, -0.03] },
    mv_bob: { label: 'Bob', kind: 'Pendulum (cast brass)', rows: [['Diameter', '114 mm'], ['Mass', '1.05 kg']], text: 'Cast and turned. The rating nut below it moves it up or down to set the clock\'s rate.', explode: [0, -0.02, -0.03] },
    bm_cradle: { label: 'Movement cradle', kind: 'Bench', rows: [], text: 'Holds a movement upright by its plates while it is taken down or put together.', explode: [0, 0, 0] },
    mv_weight_going: { label: 'Going weight', kind: 'Brass-cased lead', rows: [['Mass', '5.5 kg'], ['Fall', '0.83 m in eight days, on a pulley']], text: 'Its pull, halved by the pulley, turns the barrel: about 0.4 N m at the great wheel, 0.4 mN m at the escape wheel after the train\'s 720 : 1.', explode: [0, 0, 0] },
    mv_weight_strike: { label: 'Striking weight', kind: 'Brass-cased lead', rows: [['Mass', '5.5 kg']], text: 'Drives the strike train: it falls only while the clock strikes.', explode: [0, 0, 0] },
    mv_rating_nut: { label: 'Rating nut', kind: 'Pendulum', rows: [], text: 'A turn of the nut raises the bob about half a millimetre: some 20 seconds a day.', explode: [0, -0.02, -0.03] },
  };
  for (const [k, v] of Object.entries(info)) v.group = 'movement';
  writePart('movement', {
    models: [{ file: 'movement.glb', instances: ['clock', 'bench'] }], info,
    movement: { inClock: IN_CLOCK, rated: { D: r.D, period: r.period, amplitude: r.amplitude, rate: r.rate }, pivots: nodes },
  }, graph);
}
