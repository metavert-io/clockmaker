// Click a part to lift it out and look at it: it rises to a place in front of you and turns slowly, and a card says what it
// is (its teeth, pinion, module, how fast it turns). Parts of the running clock lift out and go back when you close the card;
// loose things (tools, the wheels lying on the mat) can also be dropped (Rapier) wherever they are, or knocked with
// Shift-click. No browser dialogs: the card is part of the page.
import * as THREE from 'three/webgpu';
import { makePhysics } from './physics.js';

export function makeInspect(ctx) {
  const { manifest, camera, scene, objects, controls, clock, shadowsChanged } = ctx;
  const info = manifest.info ?? {};
  const physics = makePhysics({ objects, scene, shadowsChanged });
  let held = null;           // { obj, from: { parent, position, quaternion }, t, back, speed }
  const tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), camQ = new THREE.Quaternion(), spin = new THREE.Quaternion();
  /** the object and its info for a hit: the nearest ancestor with info (a movement part uses its own name) */
  function target(o) {
    for (let x = o; x; x = x.parent) {
      const name = x.userData.part ?? x.name;
      if (info[name]) return { obj: x.userData.loose && x.parent?.name?.startsWith('bm_loose') ? x.parent : x, name, inf: info[name] };
      if (x.name?.startsWith('bm_loose_')) return { obj: x, name: x.name.slice(9), inf: info[x.name.slice(9)] ?? { label: x.name } };
    }
    return null;
  }
  const looseObj = obj => !!(info[obj.name]?.loose || obj.name?.startsWith('bm_loose_'));
  // what may be lifted out: the movements' and the dial's parts, loose tools and parts; anything else just gets its card
  const liftable = (obj, name) => looseObj(obj) || /^(mv_|bm_|dial_)/.test(name) || /^(mv_|bm_|dial_)/.test(obj.name ?? '');
  function rowsFor(name, inf) {
    const rows = (inf.rows ?? []).slice();
    if (inf.turnsPerHour) { const t = inf.turnsPerHour; rows.push(['Turns an hour', t >= 1 ? +t.toFixed(3) : `1/${Math.round(1 / t)}`]); }
    if (inf.mass) rows.push(['Mass', `${(inf.mass * 1000).toFixed(0)} g`]);
    return rows;
  }
  function size(obj) { const b = new THREE.Box3().setFromObject(obj); return b.getSize(new THREE.Vector3()).length() || 0.05; }
  function lift(obj, name, inf) {
    putBack(true);
    physics.forget(obj);
    obj.updateMatrixWorld(true);
    const from = { parent: obj.parent, matrix: obj.matrix.clone(), position: obj.position.clone(), quaternion: obj.quaternion.clone(), scale: obj.scale.clone() };
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3(); obj.matrixWorld.decompose(wp, wq, ws);
    scene.attach(obj);                                                  // keeps its place in the world while it moves
    const d = Math.max(0.12, size(obj) * 1.5);
    held = { obj, name, from, t: 0, start: { p: wp, q: wq }, dist: d, angle: 0, back: false, centre: new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()).sub(wp) };
    obj.userData.lifted = true;
    const actions = [['Put back', () => putBack()]];
    if (looseObj(obj)) actions.push(['Drop it', () => drop()]);
    ctx.ui()?.showCard({ label: inf.label ?? name, kind: inf.kind, rows: rowsFor(name, inf), text: inf.text }, actions);
    shadowsChanged?.();
  }
  function putBack(instant = false) {
    if (!held) return;
    if (instant) { finishBack(); return; }
    held.back = true; held.t = 0; ctx.ui()?.hideCard();
  }
  function finishBack() {
    const h = held; if (!h) return; held = null;
    h.from.parent.attach(h.obj);
    h.obj.position.copy(h.from.position); h.obj.quaternion.copy(h.from.quaternion); h.obj.scale.copy(h.from.scale);
    h.obj.userData.lifted = false; ctx.ui()?.hideCard(); shadowsChanged?.();
  }
  async function drop() {
    if (!held) return;
    const h = held; held = null; ctx.ui()?.hideCard();
    // let go a little above the mat in front of you, where it was when you looked at it
    const p = h.obj.position, b = manifest.room ? 0.92 : 0.92;
    p.y = Math.max(p.y, b + 0.12);
    h.obj.updateMatrixWorld(true);
    await physics.release(h.obj, { angular: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5] });
  }
  return {
    wants(o) { return !!target(o); },
    pick(o, hit, e) {
      const t = target(o); if (!t) return;
      if (e.shiftKey && looseObj(t.obj)) {                               // knock it: a flick away from you
        const d = new THREE.Vector3().subVectors(hit.point, camera.position).setY(0).normalize().multiplyScalar(0.9);
        if (held?.obj === t.obj) putBack(true);
        physics.release(t.obj, { velocity: [d.x, 0.6, d.z], angular: [Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4] });
        return;
      }
      if (held?.obj === t.obj) { putBack(); return; }
      if (!liftable(t.obj, t.name)) { putBack(true); ctx.ui()?.showCard({ label: t.inf.label ?? t.name, kind: t.inf.kind, rows: rowsFor(t.name, t.inf), text: t.inf.text }); return; }
      lift(t.obj, t.name, t.inf);
    },
    miss() { if (held && !held.back) putBack(); else ctx.ui()?.hideCard(); },
    /** let loose things settle where they lie (at load: wheels and plates fall a little way onto the mat) */
    settle(list) { for (const o of list) physics.release(o, { angular: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5] }); },
    close() { putBack(); },
    update(dt) {
      physics.update(dt);
      if (!held) return;
      const h = held; h.t = Math.min(1, h.t + dt / 0.55); h.angle += dt * 0.5;
      const e = h.t * h.t * (3 - 2 * h.t);
      // in front of the camera, a little low and to the right of the middle, turning slowly about the view's up
      camera.getWorldQuaternion(camQ);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camQ), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camQ), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ);
      const target = camera.position.clone().addScaledVector(fwd, h.dist).addScaledVector(right, h.dist * 0.18).addScaledVector(up, -h.dist * 0.05).sub(h.centre.clone());
      spin.setFromAxisAngle(up, h.angle);
      const faceQ = camQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0))).premultiply(spin);
      if (!h.back) {
        h.obj.position.lerpVectors(h.start.p, target, e);
        h.obj.quaternion.slerpQuaternions(h.start.q, faceQ, e);
      } else {
        // back to where it came from
        const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
        new THREE.Matrix4().multiplyMatrices(h.from.parent.matrixWorld, new THREE.Matrix4().compose(h.from.position, h.from.quaternion, h.from.scale)).decompose(wp, wq, ws);
        if (!h.backFrom) h.backFrom = { p: h.obj.position.clone(), q: h.obj.quaternion.clone() };
        h.obj.position.lerpVectors(h.backFrom.p, wp, e); h.obj.quaternion.slerpQuaternions(h.backFrom.q, wq, e);
        if (h.t >= 1) finishBack();
      }
    },
    /** lift a part by name (for scripted shots): the bench's copy of a movement part if there is one */
    liftName(name, instance = 'bench') {
      let o = null; scene.traverse(x => { if (!o && (x.userData.part === name || x.name === name) && (!x.userData.instance || x.userData.instance === instance)) o = x; });
      if (!o) return false; const t = target(o); if (!t) return false; lift(t.obj, t.name, t.inf); return true;
    },
    get holding() { return held?.name ?? null; },
    physics,
  };
}
