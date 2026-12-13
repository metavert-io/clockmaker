// How you move: orbit (drag to turn round what you look at, scroll to come closer, right-drag to pan; W A S D move you and
// what you look at together, Q and E down and up, Shift faster) or walk (Daedala's walker: stand in the workshop and look
// round; W A S D walk, Q and E sidestep, drag to look). A tour takes the camera and gives it back where it stopped.
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWalker } from 'daedala/walk';

export function makeControls(camera, dom, { room, blockers = [], onInput = () => {} }) {
  const orbit = new OrbitControls(camera, dom);
  orbit.enableDamping = true; orbit.dampingFactor = 0.08; orbit.minDistance = 0.04; orbit.maxDistance = 6; orbit.zoomSpeed = 0.8;
  orbit.addEventListener('start', onInput);
  const keys = new Set();
  const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  addEventListener('keydown', e => { if (typing(e)) return; keys.add(e.code); if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) onInput(); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const inside = (x, z) => x > room.x0 + 0.25 && x < room.x1 - 0.25 && z > 0.85 && z < room.z1 - 0.25 && !blockers.some(b => Math.hypot(x - b.x, z - b.z) < b.r);
  const walker = createWalker(camera, dom, { floorAt: () => 0, canStand: inside, eye: 1.58, speed: 1.0, run: 2.0, blockers, keys: null, onInput });
  let mode = 'orbit', held = false;
  walker.release?.();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), mv = new THREE.Vector3();
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    if (m === 'walk') {
      orbit.enabled = false;
      const p = camera.position.clone(); p.x = Math.min(room.x1 - 0.3, Math.max(room.x0 + 0.3, p.x)); p.z = Math.max(0.9, p.z); p.y = 1.58;
      const look = orbit.target.clone(); walker.set(p, look);
    } else {
      orbit.enabled = true;
      const d = new THREE.Vector3(); camera.getWorldDirection(d); orbit.target.copy(camera.position).addScaledVector(d, 0.8);
    }
  }
  function update(dt) {
    if (held) return;
    if (mode === 'walk') {
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const s = (keys.has('KeyD') || keys.has('KeyE') ? 1 : 0) - (keys.has('KeyA') || keys.has('KeyQ') ? 1 : 0);
      const t = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
      walker.drive({ forward: f, side: s, turn: t, run: keys.has('ShiftLeft') || keys.has('ShiftRight') });
      walker.update(dt);
      return;
    }
    // orbit: keys move the eye and its target together, at a pace that suits how close you are
    const dist = camera.position.distanceTo(orbit.target), pace = Math.max(0.12, Math.min(1.6, dist * 0.9)) * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3 : 1);
    camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize(); right.crossVectors(fwd, up);
    mv.set(0, 0, 0);
    if (keys.has('KeyW')) mv.add(fwd); if (keys.has('KeyS')) mv.sub(fwd); if (keys.has('KeyD')) mv.add(right); if (keys.has('KeyA')) mv.sub(right);
    if (keys.has('KeyE')) mv.y += 1; if (keys.has('KeyQ')) mv.y -= 1;
    if (mv.lengthSq()) { mv.normalize().multiplyScalar(pace * dt); camera.position.add(mv); orbit.target.add(mv); }
    orbit.update();
  }
  return {
    orbit, walker, update, setMode, get mode() { return mode; },
    hold(on) { held = on; orbit.enabled = !on && mode === 'orbit'; },
    look(eye, target) { camera.position.set(...eye); orbit.target.set(...target); camera.lookAt(orbit.target); orbit.update(); },
  };
}
