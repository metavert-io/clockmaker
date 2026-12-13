// Dust in the air: a few thousand motes drifting on slow eddies round the bench, lit where the lamp's light and the window's
// fall on them (brighter close to the flame, as 1/r^2, and in a soft shaft from the window), small enough to show only as
// sparkles. Their drift is computed in the shader from each mote's own seed and the time, so the buffers never change.
import * as THREE from 'three/webgpu';
import { attribute, uniform, vec3, float, sin, cos, fract, length, smoothstep, clamp, mix, max, positionLocal } from 'three/tsl';

export function makeDust({ scene, U, count = 3500, box = [[-1.0, 0.95, 0.0], [1.4, 2.1, 1.3]], window: W }) {
  const seed = new Float32Array(count * 4), pos = new Float32Array(count * 3);
  let s = 1234567; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) pos[i * 3 + c] = box[0][c] + (box[1][c] - box[0][c]) * r();
    seed[i * 4] = r(); seed[i * 4 + 1] = r(); seed[i * 4 + 2] = r(); seed[i * 4 + 3] = 0.25 + 0.75 * r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const sd = attribute('seed', 'vec4'), t = U.time;
  // slow eddies: each mote wanders round its place, a few centimetres, sinking and rising
  const k = sd.x.mul(6.283);
  const drift = vec3(sin(t.mul(0.11).add(k)).mul(0.035).add(sin(t.mul(0.037).add(k.mul(2.1))).mul(0.06)),
    cos(t.mul(0.07).add(k.mul(1.7))).mul(0.025).add(fract(t.mul(0.004).mul(sd.y.add(0.3)).add(sd.z)).sub(0.5).mul(-0.12)),
    cos(t.mul(0.09).add(k.mul(0.6))).mul(0.035));
  const p = positionLocal.add(drift);
  m.positionNode = p;
  // lit by the lamp (falling off with the square of the distance) and by a soft shaft through the window
  const toLamp = length(p.sub(U.lampPos)), lamp = U.lampPower.mul(0.012).div(toLamp.mul(toLamp).add(0.01));
  const inWin = smoothstep(W.x0 - 0.1, W.x0 + 0.15, p.x).mul(smoothstep(W.x1 + 0.1, W.x1 - 0.15, p.x)).mul(smoothstep(0.9, 1.2, p.y)).mul(smoothstep(1.4, 0.2, p.z));
  const light = vec3(1.0, 0.62, 0.32).mul(lamp).add(vec3(0.35, 0.45, 0.7).mul(inWin.mul(0.05)));
  const twinkle = sin(t.mul(sd.w.mul(3.0)).add(k.mul(5.0))).mul(0.35).add(0.65);
  m.colorNode = light.mul(twinkle).mul(sd.w);
  m.opacityNode = clamp(max(lamp.mul(0.6), inWin.mul(0.3)), 0, 1).mul(0.9);
  m.sizeNode = float(0.0011).mul(sd.w.add(0.3));
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'dust';
  scene.add(pts);
  return pts;
}
