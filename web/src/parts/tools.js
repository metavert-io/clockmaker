// The tools' live parts: the bench drawer slides out (and back) when clicked; the arbor in the turns spins back and
// forth for a few seconds when clicked, as it does under the bow (a turn of the string round its ferrule: the bow drawn one
// way spins it forward, the other way back). The rest of the tools are loose things the page lifts and drops (info.loose).
// Pivots and travel come from the export's nodes and the step's info (manifest.info[name].moves).
export default function setup(ctx) {
  const o = ctx.objects ?? {}, info = ctx.manifest?.info ?? {};
  const drawer = o.tool_bench_drawer, arbor = o.tool_turns_arbor;
  const travel = info.tool_bench_drawer?.moves?.travel ?? 0.26;
  const z0 = drawer ? drawer.position.z : 0;
  let open = 0, target = 0, bowing = 0, phase = 0;
  if (drawer) ctx.pick?.('tool_bench_drawer', () => { target = target ? 0 : 0.85; });
  if (arbor) ctx.pick?.('tool_turns_arbor', () => { bowing = 3.0; });
  return {
    update(dt) {
      if (drawer) {
        // eased, a little faster opening than closing; never past its travel
        const k = 1 - Math.exp(-dt * (target > open ? 5 : 3.5));
        open += (target - open) * k;
        drawer.position.z = z0 + open * travel;
      }
      if (arbor && bowing > 0) {
        // the bow's strokes: about 1.5 a second, the arbor turning ~9 turns a stroke each way, easing out at the end
        bowing = Math.max(0, bowing - dt); phase += dt * 1.5 * Math.PI * 2;
        const fade = Math.min(1, bowing / 0.6), w = Math.sin(phase) * 2 * Math.PI * 14 * fade;   // rad/s
        arbor.rotation.x += w * dt;
      }
    },
  };
}
