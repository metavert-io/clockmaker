// The room's live parts: the lamp's flame. A flat-wick flame under a chimney burns steadily but never still: its
// brightness breathes a few per cent (slow drifts and quicker licks, now and then a dip as the draught catches it) and its
// tip leans with the air. Each frame this sets the flame material's uniforms (web/src/mats/room.js: flame.flick, flame.sway)
// and, when the page's ctx has them, U.lampPower (its value at setup times the flicker) and U.lampPos (the flame's place,
// leaning with it), so the lamp's light flickers with the flame. The flame's node (room_lamp_flame) stretches a little too,
// and a soft glow (a sprite, room_lamp_halo) breathes round it.
import { flame } from '../mats/room.js';

// smooth 1D value noise, -1..1
const h = i => { let x = Math.imul(i | 0, 374761393) ^ 0x5bd1e995; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const n1 = (t, s = 0) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (h(i + s * 7919) * (1 - u) + h(i + 1 + s * 7919) * u) * 2 - 1; };

export default function setup(ctx) {
  const U = ctx.U ?? {};
  const basePower = U.lampPower?.value ?? 1;
  const basePos = U.lampPos?.value?.clone ? U.lampPos.value.clone() : null;
  const node = ctx.objects?.room_lamp_flame ?? null, baseScale = node ? node.scale.clone() : null;
  let dip = 0, nextDip = 6 + Math.random() * 10;
  // the glow round the flame (the light scattered in the chimney's glass and the air): a soft camera-facing sprite
  let halo = null;
  if (ctx.THREE && ctx.TSL && ctx.scene && flame.ready) {
    const { THREE, TSL } = ctx, { uv, length, exp, vec3, float } = TSL;
    const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const d = length(uv().sub(0.5)).mul(2);
    mat.colorNode = vec3(1.0, 0.55, 0.2).mul(exp(d.mul(d).mul(-9)).mul(0.5).add(exp(d.mul(-6)).mul(0.12))).mul(flame.flick);
    mat.opacityNode = float(1);
    halo = new THREE.Sprite(mat);
    halo.scale.setScalar(0.13); halo.renderOrder = 5; halo.name = 'room_lamp_halo';
    const p = U.lampPos?.value ?? (node ? node.getWorldPosition(new THREE.Vector3()) : null);
    if (p) { halo.position.copy(p); halo.position.y += 0.012; ctx.scene.add(halo); } else halo = null;
  }
  return {
    update(dt, t) {
      // the draught: now and then a gust that dips the flame and leans it, recovering over a second
      if (t > nextDip) { dip = 0.6 + Math.random() * 0.4; nextDip = t + 7 + Math.random() * 14; }
      dip = Math.max(0, dip - dt * 1.4);
      const breathe = 0.025 * n1(t * 0.7, 1) + 0.015 * n1(t * 2.3, 2) + 0.012 * n1(t * 7.1, 3) + 0.006 * Math.sin(t * 11.3);
      const flick = Math.max(0.6, 1 + breathe - 0.12 * dip * (0.6 + 0.4 * Math.sin(t * 17)));
      const sx = 0.0005 * n1(t * 0.9, 4) + 0.0003 * n1(t * 3.1, 5) + 0.0016 * dip * Math.sin(t * 9);
      const sz = 0.0004 * n1(t * 0.8, 6) + 0.00025 * n1(t * 2.9, 7) + 0.0008 * dip * Math.cos(t * 7);
      if (flame.ready) { flame.flick.value = flick; flame.sway.value.set(sx, sz); }
      if (U.lampPower) U.lampPower.value = basePower * flick;
      if (U.lampPos && basePos) U.lampPos.value.set(basePos.x + sx * 0.5, basePos.y + (flick - 1) * 0.004, basePos.z + sz * 0.5);
      if (node && baseScale) node.scale.set(baseScale.x * (1 - (flick - 1) * 0.3), baseScale.y * (0.97 + 0.05 * flick), baseScale.z);
      if (halo && basePos) halo.position.set(basePos.x + sx * 0.3, basePos.y + 0.012, basePos.z + sz * 0.3);
    },
  };
}
