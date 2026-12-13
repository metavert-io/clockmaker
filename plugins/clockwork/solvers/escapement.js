// A longcase clock's pendulum and anchor (recoil) escapement, in plain JavaScript (browser-safe; the same code runs in the
// clockwork:escapement op's checks and live in the page).
//
// The pendulum is a physical pendulum (a steel rod and a lenticular bob hung from a suspension spring), on the full
// nonlinear equation  I theta'' = -m g d sin(theta) - b theta' + tau_e,  integrated by fourth-order Runge-Kutta in small
// steps. Its equivalent simple length is L = I / (m d); for small swings its period is 2 pi sqrt(L / g), and for a swing of
// amplitude A the series 2 pi sqrt(L / g) (1 + A^2 / 16 + 11 A^4 / 3072 + ...) holds (to 1e-5 at 30 degrees).
//
// The escapement: the anchor rocks with the pendulum (the crutch ties them), and a pallet holds a tooth of the escape wheel.
// While pallet e (+1 or -1) holds a tooth, the wheel's angle is tied to the anchor's by the pallet's face: phi = Phi_k -
// kappa (e theta - a). As the pendulum swings out toward side e the face pushes the wheel back (the recoil: the seconds hand
// kicks back); as it swings in, the wheel pushes the pallet (the impulse). The torque the wheel gives the pendulum is
// therefore constant while a pallet holds (-kappa e tau_w, from the weight through the train), the recoil and the impulse
// over the same arc cancel, and what is left is the impulse over the arc from where the tooth landed to the release, past
// the middle by a: about 2 kappa tau_w a a beat. At e theta = -a the tooth slips off the pallet's end: the wheel is free and
// falls forward under the weight's torque (its inertia J) until a tooth meets the other pallet's face: the drop, a degree or
// so, and the tick (or the tock) is that landing. The wheel moves half a tooth a beat: 30 teeth, a turn a minute.
//
// createEscapement(o) -> { step(dt), state, events (since last read), period(), setTorque, wind(seconds), ... }
// o: { g, rod: { r, density }, bob: { r, thick, mass }, spring, D (bob's centre below the pivot), teeth (30), a (release past
//      the middle, rad), drop (nominal, rad), tauW (N m at the escape arbor), J (kg m^2), b (damping, N m s), theta0,
//      escapement: true (false: a free pendulum) }

export const DEG = Math.PI / 180;

/** The pendulum's mass properties: rod from the pivot to the bob's centre (and on to its rating nut), bob a lens. */
export function pendulumProps({ g = 9.80665, rod = { r: 0.0016, density: 7850 }, bob = { r: 0.057, thick: 0.032, mass: 1.05 }, D = 0.99, nut = 0.05 } = {}) {
  const lr = D + nut, mr = rod.density * Math.PI * rod.r * rod.r * lr;
  const md = bob.mass * D + mr * lr / 2;
  const I = bob.mass * (D * D + 0.4 * bob.r * bob.r) + mr * lr * lr / 3;
  const m = bob.mass + mr;
  return { m, md, I, L: I / md, d: md / m, g, rodMass: mr };
}

/** The period of a free pendulum of equivalent length L at amplitude A, by the series (and exactly, by the AGM). */
export function periodSeries(L, g, A) { return 2 * Math.PI * Math.sqrt(L / g) * (1 + A * A / 16 + 11 * A ** 4 / 3072 + 173 * A ** 6 / 737280); }
export function periodExact(L, g, A) {
  let a = 1, b = Math.cos(A / 2);
  for (let i = 0; i < 30; i++) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; }
  return 2 * Math.PI * Math.sqrt(L / g) / a;
}
/** The bob's distance D that makes the small-swing equivalent length L (bisection). */
export function bobDistanceFor(L, base = {}) {
  let lo = 0.5, hi = 1.5;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (pendulumProps({ ...base, D: mid }).L < L) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

export function createEscapement(o = {}) {
  const g = o.g ?? 9.80665, teeth = o.teeth ?? 30, half = Math.PI / teeth;          // half a tooth a beat
  const a = o.a ?? 1.6 * DEG, dropN = o.drop ?? 1.0 * DEG, kappa = (half - dropN) / (2 * a);
  let P = pendulumProps({ g, rod: o.rod, bob: o.bob, D: o.D ?? 0.99 });
  let tauW = o.tauW ?? 3.8e-4, b = o.b ?? 1.6e-3;
  const J = o.J ?? 2.6e-6, esc = o.escapement !== false;
  // state
  let theta = o.theta0 ?? 3.5 * DEG, omega = 0, time = 0;
  let e = theta > 0 ? 1 : -1;                    // the pallet holding a tooth (on the side the pendulum is out to)
  let k = 0;                                     // beats so far (teeth advanced, by halves)
  let held = true, phi = 0, phiDot = 0;          // the escape wheel's angle and speed (rad)
  let Phi = 0;                                   // the wheel's place for the pallet now holding (at e theta = a)
  let wound = o.wound ?? 8 * 86400;              // seconds the weight has left to fall
  let events = [], beats = 0, lastUp = null, periods = [], amp = Math.abs(theta), ampNow = 0, maxDrop = 0, minDrop = Infinity, lastDrop = 0, recoilMax = 0;
  const heldPhi = th => Phi - kappa * (e * th - a);
  if (esc) phi = heldPhi(theta);
  const torque = th => (esc && held ? -kappa * e * tauW * (wound > 0 ? 1 : 0) : 0);
  const acc = (th, w, tq) => (-P.md * g * Math.sin(th) - b * w + tq) / P.I;
  function rk4(dt) {
    const tq = torque(theta);
    const k1t = omega, k1w = acc(theta, omega, tq);
    const k2t = omega + 0.5 * dt * k1w, k2w = acc(theta + 0.5 * dt * k1t, omega + 0.5 * dt * k1w, tq);
    const k3t = omega + 0.5 * dt * k2w, k3w = acc(theta + 0.5 * dt * k2t, omega + 0.5 * dt * k2w, tq);
    const k4t = omega + dt * k3w, k4w = acc(theta + dt * k3t, omega + dt * k3w, tq);
    theta += dt / 6 * (k1t + 2 * k2t + 2 * k3t + k4t); omega += dt / 6 * (k1w + 2 * k2w + 2 * k3w + k4w);
  }
  /** Advance by dt seconds in substeps of at most h (0.5 ms). */
  function step(dt, h = 0.0005) {
    let left = dt;
    while (left > 1e-12) {
      const s = Math.min(h, left), th0 = theta;
      rk4(s); time += s; left -= s;
      if (esc && wound > 0) wound = Math.max(0, wound - s);
      ampNow = Math.max(ampNow, Math.abs(theta));
      // zero crossings going up: the period, and the amplitude of the swing before
      if (th0 < 0 && theta >= 0) {
        const tc = time - s * theta / (theta - th0);
        if (lastUp !== null) periods.push(tc - lastUp);
        if (periods.length > 400) periods.shift();
        lastUp = tc; amp = ampNow; ampNow = 0;
      }
      if (!esc) continue;
      if (held) {
        const was = phi; phi = heldPhi(theta);
        recoilMax = Math.max(recoilMax, Phi - Math.min(phi, Phi));
        // the tooth slips off the pallet's end past the middle
        if (e * theta < -a) {
          held = false; phiDot = (phi - was) / s; events.push({ type: 'release', t: time, pallet: e });
        }
      } else {
        // free: the wheel falls forward under the weight's torque until it meets the other pallet's face
        phiDot += (wound > 0 ? tauW : 0) / J * s; phi += phiDot * s;
        const next = -e, PhiNext = Phi + half, face = PhiNext - kappa * (next * theta - a);
        if (phi >= face) {
          const speed = phiDot - (-kappa * next * omega);              // how fast the tooth meets the face (rad/s)
          const drop = face - (Phi + 2 * kappa * a);                    // from where it left the last pallet (released at e theta = -a)
          lastDrop = drop; maxDrop = Math.max(maxDrop, drop); minDrop = Math.min(minDrop, drop);
          e = next; Phi = PhiNext; k++; beats++; held = true; phi = face; phiDot = 0;
          events.push({ type: e > 0 ? 'tick' : 'tock', t: time, pallet: e, speed, drop, theta });
        }
      }
    }
  }
  return {
    step,
    get state() { return { time, theta, omega, phi, held, pallet: e, beats, wound, amplitude: amp, tauW }; },
    get theta() { return theta; }, get phi() { return phi; }, get time() { return time; }, get beats() { return beats; },
    /** events since the last call (release, tick, tock) */
    takeEvents() { const out = events; events = []; return out; },
    /** the mean period over the last n swings, and their spread */
    period(n = 20) { const p = periods.slice(-n); if (!p.length) return null; const m = p.reduce((x, y) => x + y, 0) / p.length; return { mean: m, spread: Math.max(...p) - Math.min(...p), n: p.length }; },
    get amplitude() { return amp; },
    drops: () => ({ last: lastDrop, min: minDrop, max: maxDrop }),
    get recoil() { return recoilMax; },
    props: () => ({ ...P }), constants: { kappa, a, drop: dropN, half, teeth },
    setTorque(t) { tauW = t; }, setDamping(x) { b = x; },
    wind(seconds = 8 * 86400) { wound = seconds; },
    get wound() { return wound; },
    /** move the bob (the rating nut): D in metres from the pivot */
    setD(D) { P = pendulumProps({ g, rod: o.rod, bob: o.bob, D }); },
    /** set the phase: put the wheel and pendulum where they would be after `beats` beats (keeps the escapement consistent) */
    jump(beatsTo) { const dk = beatsTo - k; k += dk; Phi += dk * half; beats += dk; if (held) phi = heldPhi(theta); else phi += dk * half; },
  };
}

/** Tune the bob's distance so the clock (with its escapement, at its running amplitude) beats seconds: a few short runs,
 *  each correcting D by the measured period (dL / L = 2 dT / T). Returns { D, period, amplitude, rate (s/day) }. */
export function rate(o = {}, { runs = 3, settle = 90, measure = 40 } = {}) {
  let D = o.D ?? bobDistanceFor(o.g ? o.g / Math.PI ** 2 : 9.80665 / Math.PI ** 2, o);
  let res = null;
  for (let i = 0; i < runs; i++) {
    const c = createEscapement({ ...o, D });
    c.step(settle, 0.001);
    const p0 = c.period(measure); c.step(measure, 0.001); const p = c.period(measure);
    res = { D, period: p.mean, amplitude: c.amplitude, rate: (2 - p.mean) / 2 * 86400, p0 };
    const L = c.props().L, Lnew = L * (2 / p.mean) ** 2;
    D = bobDistanceFor(Lnew, o);
  }
  return res;
}
