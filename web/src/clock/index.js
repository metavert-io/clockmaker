// The clock, live: the movement (one copy in the case, one half-assembled on the bench), its pendulum and anchor escapement
// run by the clockwork plugin's solver (the same code the bake's checks run), the train turning at its tooth ratios from the
// escape wheel's angle, the hands showing the real time and keeping it, the strike on the hour (pin wheel, hammer, fly,
// bell), the tick, tock and strike as sound from Daedala's sound module, the weight falling as it runs, winding, a
// time-lapse, and the exploded view (the hood slides off, then every part moves out along its arbor).
import * as THREE from 'three/webgpu';
import { createEscapement, rate as rateClock, DEG } from 'daedala:clockwork/solvers/escapement';
import * as D from '../../../scenes/movement-design.ts';
import { makeClockSound } from './sound.js';

const TAU = Math.PI * 2;
const { TEETH, PENDULUM } = D;

export async function setupClock(ctx) {
  const { scene, objects, manifest, L, U } = ctx;
  const mvRoot = scene.getObjectByName('movement.glb');
  if (!mvRoot) return null;
  const info = manifest.info ?? {}, mvInfo = manifest.movement ?? {};
  // ---------------------------------------------------------------- the two movements
  const inClock = mvRoot;                                                // the one the bake loaded: put it in the case
  inClock.position.set(...(mvInfo.inClock ?? D.IN_CLOCK));
  const onBench = mvRoot.clone(true);                                    // geometry and materials shared
  onBench.name = 'movement-bench';
  const bc = L.BENCH_MOVEMENT;
  onBench.position.set(bc.c[0], L.BENCH.top + 0.004 + 0.034 - D.PLATE.y[0], bc.c[1] - 0.012);
  onBench.rotation.y = 0.38;
  scene.add(onBench);
  const dialRoot = scene.getObjectByName('dial.glb');                     // the dial and hands hang on the clock's movement
  if (dialRoot) inClock.add(dialRoot);
  const parts = (root) => { const m = {}; root.traverse(o => { if (o.name?.startsWith('mv_') || o.name?.startsWith('bm_')) m[o.name] = o; }); return m; };
  const C1 = parts(inClock), C2 = parts(onBench);
  for (const [k, o] of Object.entries(C2)) { o.userData.instance = 'bench'; o.userData.part = k; }
  for (const [k, o] of Object.entries(C1)) { o.userData.instance = 'clock'; o.userData.part = k; }
  // the bench movement half-assembled: the front plate off and lying on the mat, the motion work and the escapement out,
  // no pendulum or bell; the third wheel, escape wheel and anchor lie loose on the mat
  if (C1.bm_cradle) C1.bm_cradle.visible = false;
  for (const k of ['mv_weight_going', 'mv_weight_strike', 'mv_line_going', 'mv_line_strike', 'mv_pendulum', 'mv_bob', 'mv_rating_nut', 'mv_bell', 'mv_bell_stand', 'mv_hammer', 'mv_cannon', 'mv_minute_wheel', 'mv_hour_wheel', 'mv_backcock', 'mv_screws']) if (C2[k]) C2[k].visible = false;
  const loose = [];
  const lay = (k, x, z, yaw, flip = false) => {
    const o = C2[k]; if (!o) return;
    const holder = new THREE.Group(); holder.name = `bm_loose_${k}`; scene.add(holder);
    holder.position.set(x, L.BENCH.top + 0.004, z); holder.rotation.set((flip ? Math.PI / 2 : -Math.PI / 2) + (flip ? 0 : 0.5), yaw, 0.3);
    // the part's own pivot sits at its arbor; lying flat, its middle plane a little above the mat
    o.removeFromParent(); holder.add(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o); holder.position.y += (L.BENCH.top + 0.004) - box.min.y + (flip ? 0.001 : 0.012); holder.updateMatrixWorld(true);
    o.userData.loose = true; loose.push(holder);
  };
  const lc = L.ON_BENCH.loose.c;
  lay('mv_third', lc[0] - 0.02, lc[1] - 0.1, 0.4);
  lay('mv_escape', lc[0] + 0.035, lc[1] - 0.04, 1.2);
  lay('mv_anchor', lc[0] - 0.03, lc[1] + 0.02, 2.1);
  lay('mv_front_plate', lc[0] + 0.01, lc[1] + 0.1, 0.15, true);
  // ---------------------------------------------------------------- the solver
  const pend = { rod: PENDULUM.rod, bob: PENDULUM.bob };
  const rated = mvInfo.rated?.D ? mvInfo.rated : rateClock(pend);
  const esc = createEscapement({ ...pend, D: rated.D, theta0: (rated.amplitude ?? 3.6 * DEG) });
  // the time shown: beats since twelve o'clock (one a second); the solver's own beats added to beats0
  // ?at=HH:MM[:SS] sets the clock that far from the real time (and it keeps running from there)
  const atQ = new URLSearchParams(location.search).get('at');
  let offsetMs = 0;
  if (atQ) { const [h, m, x = 0] = atQ.split(':').map(Number), d = new Date(); const want = new Date(d); want.setHours(h, m, x, 0); offsetMs = want - d; }
  const now = () => new Date(Date.now() + offsetMs);
  const secondsOfDay = d => ((d.getHours() % 12) * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000);
  let beats0 = Math.floor(secondsOfDay(now()));
  const fracStart = secondsOfDay(now()) - beats0;
  esc.step(Math.min(0.999, fracStart));                                 // (the pendulum's phase within this second)
  let lapse = 1, lapseShow = 0, realT = 0, simT = 0, timeShown = beats0;
  // ---------------------------------------------------------------- sound
  const sound = makeClockSound({ position: () => new THREE.Vector3().setFromMatrixPosition(C1.mv_escape.matrixWorld), camera: ctx.camera });
  // ---------------------------------------------------------------- strike: on the hour, N blows; the pin wheel advances
  // an eighth of a turn a blow (its pins lift the hammer), the fly spins, the great wheel creeps
  let strike = null, lastHour = Math.floor(beats0 / 3600);
  function startStrike(n) { strike = { n, done: 0, t: 0, interval: 2.2, lift: 0 }; }
  // ---------------------------------------------------------------- explode
  let explodeV = 0, hoodV = 0, hoodWanted = false;
  const base = new Map();
  for (const o of [...Object.values(C1), ...Object.values(C2)]) base.set(o, o.position.clone());
  const hood = objects.case_hood, hoodBase = hood?.position.clone();
  const dialParts = Object.values(objects).filter(o => o.name?.startsWith('dial_'));
  for (const o of dialParts) base.set(o, o.position.clone());
  function applyExplode() {
    // the hood slides off first (the case's own spring), then every part moves out along its arbor
    ctx.caseParts?.slideHood?.(hoodWanted || explodeV > 0.02);
    const e = Math.max(0, (explodeV - 0.3) / 0.7);
    const ease = e * e * (3 - 2 * e);
    for (const [name, o] of [...Object.entries(C1), ...Object.entries(C2).filter(([, o]) => !o.userData.loose)]) {
      const v = info[name]?.explode; if (!v || o.userData.lifted) continue;
      const b = base.get(o); o.position.set(b.x + v[0] * ease * 1.6, b.y + v[1] * ease * 1.6, b.z + v[2] * ease * 1.6);
    }
    for (const o of dialParts) { const b = base.get(o), v = info[o.name]?.explode ?? [0, 0, 0.12]; o.position.set(b.x + v[0] * ease * 1.6, b.y + v[1] * ease * 1.6, b.z + v[2] * ease * 1.6); }
    ctx.shadowsChanged?.();
  }
  // ---------------------------------------------------------------- the frame
  const half = Math.PI / TEETH.escape;
  const escPhase = 0.0;
  function pose(root, P, phi, theta, strikeP) {
    const turns = phi / TAU;                              // escape wheel turns (once a minute)
    const rot = (k, a) => { if (P[k] && !P[k].userData.lifted) P[k].rotation.z = a; };
    // the going train: escape clockwise, the third against it, the centre clockwise (the hands), the great wheel against
    rot('mv_escape', -phi + escPhase);
    rot('mv_third', +phi * TEETH.escapePinion / TEETH.third);
    const centre = -phi * TEETH.escapePinion / TEETH.third * TEETH.thirdPinion / TEETH.centre;
    rot('mv_centre', centre); rot('mv_cannon', centre);
    rot('mv_great', -centre * TEETH.centrePinion / TEETH.great);
    rot('mv_minute_wheel', -centre * TEETH.cannon / TEETH.minute);
    rot('mv_hour_wheel', centre * TEETH.cannon / TEETH.minute * TEETH.minutePinion / TEETH.hour);
    rot('mv_anchor', theta); rot('mv_pendulum', theta); rot('mv_bob', theta); rot('mv_rating_nut', theta);
    if (strikeP) { rot('mv_pin_wheel', strikeP.pin); rot('mv_fly', strikeP.fly); rot('mv_strike_great', strikeP.great); rot('mv_hammer', strikeP.hammer); }
    return { turns, centre };
  }
  let pinA = 0, flyA = 0, greatS = 0, hammerA = 0;
  const handObjs = { hour: objects.dial_hand_hour, minute: objects.dial_hand_minute, seconds: objects.dial_hand_seconds };
  function update(dt) {
    realT += dt;
    // how far the clock runs this frame: real time, or faster in the time-lapse
    const want = dt * lapse;
    if (lapse <= 30) { esc.step(want, 0.0005); }
    else {                                                     // far faster than the solver can follow: the pendulum swings
      esc.step(dt * 4, 0.0005);                                // visibly fast, the hands are moved on by whole beats
      const extra = Math.floor(want - dt * 4); if (extra > 0) beats0 += extra;
    }
    // keep real time: after a stall (a hidden tab) catch the beats up; in real time, never drift more than a second
    if (lapse === 1) {
      const target = secondsOfDay(now()), shown = (beats0 + esc.beats) % 43200;
      let lag = target - shown; if (lag > 21600) lag -= 43200; if (lag < -21600) lag += 43200;
      if (Math.abs(lag) > 1.5) beats0 += Math.round(lag);
    }
    // events: tick, tock (sound), the hour
    for (const ev of esc.takeEvents()) if (ev.type === 'tick' || ev.type === 'tock') sound.beat(ev, lapse);
    timeShown = (beats0 + esc.beats) % 43200;
    const hourNow = Math.floor((beats0 + esc.beats) / 3600);
    if (hourNow !== lastHour) { lastHour = hourNow; const h = ((hourNow % 12) + 12) % 12 || 12; startStrike(h); }
    if (strike) {
      strike.t += dt * Math.min(lapse, 4);
      const blowT = strike.t - 0.6, k = Math.floor(blowT / strike.interval), u = blowT / strike.interval - k;
      if (blowT > 0 && k < strike.n) {
        // the pin lifts the tail (the hammer swings back), drops it, the hammer falls on the bell
        hammerA = u < 0.6 ? -0.22 * Math.sin(Math.PI / 2 * u / 0.6) : -0.22 * Math.max(0, 1 - (u - 0.6) / 0.06);
        pinA = -(k + Math.min(1, u / 0.6)) * TAU / TEETH.pins; flyA -= dt * 28; greatS = pinA * TEETH.pinWheelPinion / TEETH.strikeGreat;
        if (k + 1 > strike.done && u > 0.66) { strike.done = k + 1; sound.blow(strike.done, strike.n); }
      } else if (k >= strike.n) { strike = null; hammerA = 0; }
    }
    const phiT = beats0 * half + esc.phi;
    pose(inClock, C1, phiT, esc.theta, { pin: pinA, fly: flyA, great: greatS, hammer: hammerA });
    pose(onBench, C2, 0, 0, null);
    // the hands: seconds on the escape arbor, minutes on the cannon, hours on the hour wheel (clockwise from twelve)
    for (const [k, f] of [['seconds', 1], ['minute', 1 / 60], ['hour', 1 / 720]]) if (handObjs[k] && !handObjs[k].userData.lifted) handObjs[k].rotation.z = -phiT * f;
    // the going weight falls 0.83 m over the eight days it runs; its line's two strands stretch down to it
    const fall = (1 - esc.wound / (8 * 86400)) * 0.83;
    for (const [w, l, f] of [[C1.mv_weight_going, C1.mv_line_going, fall], [C1.mv_weight_strike, C1.mv_line_strike, fall * 0.92]]) {
      if (w && !w.userData.lifted) w.position.y = (base.get(w)?.y ?? 0) - f;
      if (l) { const len = 0.15 - 0.02 + f; l.scale.y = len; l.position.y = (base.get(l)?.y ?? 0); }
    }
    // in the exploded view the hood, slid forward off the movement, is lifted clear above it (after the case's own spring)
    if (hood && explodeV > 0.3) { const e = Math.min(1, (explodeV - 0.3) / 0.4); hood.position.y = hoodBase.y + 0.62 * e * e * (3 - 2 * e); }
    else if (hood && hood.position.y !== hoodBase.y && explodeV <= 0.3) hood.position.y = hoodBase.y;
    sound.update(dt);

  }
  const fmt = s => { const h = Math.floor(s / 3600) || 12, m = Math.floor(s / 60) % 60, x = Math.floor(s % 60); return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
  return {
    update,
    explode(v) { explodeV = v; applyExplode(); },
    timelapse(v) { const was = lapse; lapse = v <= 0.001 ? 1 : Math.round(Math.pow(3600, v)); if (lapse === 1 && was !== 1) beats0 = Math.floor(secondsOfDay(now())) - esc.beats; },
    wind() { esc.wind(8 * 86400); sound.wind(); return true; },
    toggleHood(on) { hoodWanted = on ?? !hoodWanted; ctx.caseParts?.slideHood?.(hoodWanted || explodeV > 0.02); ctx.shadowsChanged?.(); return hoodWanted; },
    toggleSound() { return sound.toggle(); },
    strikeNow(n) { startStrike(n); },
    readout() {
      const s = esc.state, P = esc.period(10);
      return `${fmt(timeShown)} &nbsp; ${lapse > 1 ? `×${lapse}` : 'real time'}<br>swing ±${(s.amplitude / DEG).toFixed(2)}° &nbsp; period ${P ? P.mean.toFixed(4) : '…'} s<br>wound ${(s.wound / 86400).toFixed(1)} days`;
    },
    state() { const s = esc.state, P = esc.period(10); return { clockTime: fmt(timeShown), amplitudeDeg: +(s.amplitude / DEG).toFixed(3), period: P ? +P.mean.toFixed(5) : null, beats: esc.beats, lapse, wound: s.wound, striking: !!strike }; },
    esc, instances: { clock: C1, bench: C2 }, loose,
  };
}
