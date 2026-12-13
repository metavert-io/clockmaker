// The case's live parts: the trunk door and the hood door swing open on their left-hand hinges when clicked (and
// shut again), and the hood slides forward off the movement when it is clicked. The glb's nodes carry the pivots (each door's
// node sits on its hinge line, the hood door's is a child of the hood's), so a turn about the node's own y opens a door.
// The motion is a critically damped spring toward the target, so a click mid-swing turns the door back smoothly.
//
// setup(ctx) -> { update(dt), open(name, bool), slideHood(bool), state() }: the tour can drive them too.
export default function setup(ctx) {
  const spec = ctx.manifest?.case ?? {};
  const doorSpec = spec.doors ?? { case_trunk_door: { open: -1.9 }, case_hood_door: { open: -1.75 } };
  const springs = [];
  const spring = (o, apply, { stiffness = 14 } = {}) => {
    const s = { o, apply, x: 0, v: 0, target: 0, k: stiffness };
    springs.push(s);
    return s;
  };
  let lastDoorClick = -1, now = 0;
  const doors = {};
  for (const [name, d] of Object.entries(doorSpec)) {
    const o = ctx.objects?.[name];
    if (!o) continue;
    const base = o.quaternion.clone(), q = base.clone(), axis = o.up.clone().set(0, 1, 0);
    const s = spring(o, x => { q.setFromAxisAngle(axis, x); o.quaternion.copy(base).multiply(q); }, { stiffness: 12 });
    s.open = d.open;
    doors[name] = s;
    ctx.pick?.(name, () => { lastDoorClick = now; s.target = s.target ? 0 : s.open; });
  }
  // the hood: a click on it (not on its door) slides it forward its full travel, or back
  const hood = ctx.objects?.[spec.hood?.node ?? 'case_hood'];
  let hoodSpring = null;
  if (hood) {
    const p0 = hood.position.clone(), travel = spec.hood?.slide ?? 0.3;
    hoodSpring = spring(hood, x => { hood.position.set(p0.x, p0.y, p0.z + x * travel); }, { stiffness: 9 });
    ctx.pick?.(spec.hood?.node ?? 'case_hood', () => { if (now - lastDoorClick < 0.05) return; hoodSpring.target = hoodSpring.target ? 0 : 1; });
  }
  return {
    update(dt) {
      now += dt;
      const h = Math.min(dt, 1 / 30);
      for (const s of springs) {
        if (Math.abs(s.target - s.x) < 1e-4 && Math.abs(s.v) < 1e-4) { if (s.x !== s.target) { s.x = s.target; s.apply(s.x); } continue; }
        // critically damped: x'' = k (target - x) - 2 sqrt(k) x'
        const a = s.k * (s.target - s.x) - 2 * Math.sqrt(s.k) * s.v;
        s.v += a * h; s.x += s.v * h;
        s.apply(s.x);
      }
    },
    open(name, on = true) { const s = doors[name]; if (s) s.target = on ? s.open : 0; },
    slideHood(on = true) { if (hoodSpring) hoodSpring.target = on ? 1 : 0; },
    state() { return { doors: Object.fromEntries(Object.entries(doors).map(([k, s]) => [k, +s.x.toFixed(3)])), hood: hoodSpring ? +hoodSpring.x.toFixed(3) : null }; },
  };
}
