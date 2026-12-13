// Things you drop or knock fall and settle on the bench with Rapier, through Daedala's rigid world (daedala/solvers/rigid:
// each piece the convex hull of its points; the bench top, the mat, the cradle and the vice as static triangle meshes).
// Loaded the first time something is dropped. Each body's pose drives its object: world = T(t) R(q) T(-c) M0.
import * as THREE from 'three/webgpu';
import { createRigidWorld } from 'daedala/solvers/rigid';

export function makePhysics({ objects, scene, shadowsChanged }) {
  let world = null, R = null, ready = null;
  const bodies = [];   // { k, obj, c, M0, sleepFor }
  const STATIC = ['tool_bench_top', 'tool_bench_rack', 'tool_vice_body', 'tool_vice_jaw', 'tool_vice_plates', 'room_mat', 'room_paper_dial', 'room_paper_escape', 'room_paper_train', 'room_paper_calc', 'bm_cradle', 'room_lamp_foot'];
  const worldTris = (root, limit = 40000) => {
    const V = [], I = [];
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const g = o.geometry, pos = g.attributes.position, idx = g.index, base = V.length / 3, v = new THREE.Vector3();
      const step = Math.max(1, Math.ceil((idx ? idx.count / 3 : pos.count / 3) / limit));
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); V.push(v.x, v.y, v.z); }
      const n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3 * step) I.push(base + (idx ? idx.getX(t) : t), base + (idx ? idx.getX(t + 1) : t + 1), base + (idx ? idx.getX(t + 2) : t + 2));
    });
    return { V: new Float32Array(V), I: new Uint32Array(I) };
  };
  async function init() {
    if (ready) return ready;
    ready = (async () => {
      const mod = await import('@dimforge/rapier3d-simd-compat'); R = mod.default ?? mod; await R.init();
      world = createRigidWorld(R, { gravity: 9.81, size: 0.03, dt: 1 / 240, friction: 0.55, restitution: 0.15, linearDamping: 0.05, angularDamping: 0.2 });
      for (const name of STATIC) { const o = objects[name] ?? scene.getObjectByName(name); if (!o) continue; const { V, I } = worldTris(o); if (I.length) world.addStatic(V, I); }
    })();
    return ready;
  }
  /** points of an object (world), thinned to at most `max`, and its centre */
  function hull(obj, max = 220) {
    const pts = [], v = new THREE.Vector3(); obj.updateMatrixWorld(true);
    obj.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); } });
    const n = pts.length / 3, step = Math.max(1, Math.floor(n / max)), c = [0, 0, 0], out = [];
    const box = new THREE.Box3().setFromObject(obj), mid = box.getCenter(new THREE.Vector3());
    c[0] = mid.x; c[1] = mid.y; c[2] = mid.z;
    // the extreme points first (so the hull is right), then a thinned sample
    for (let i = 0; i < n; i += step) out.push(pts[i * 3] - c[0], pts[i * 3 + 1] - c[1], pts[i * 3 + 2] - c[2]);
    return { local: new Float32Array(out), c };
  }
  const mat = new THREE.Matrix4(), mt = new THREE.Matrix4(), mr = new THREE.Matrix4(), mc = new THREE.Matrix4(), qq = new THREE.Quaternion(), inv = new THREE.Matrix4();
  return {
    /** let an object fall from where it is now (optionally with a push, m/s, and a spin, rad/s) */
    async release(obj, { velocity = null, angular = null, density = 7800 } = {}) {
      await init();
      const old = bodies.findIndex(b => b.obj === obj); if (old >= 0) bodies.splice(old, 1);
      obj.updateMatrixWorld(true);
      const { local, c } = hull(obj);
      const [k] = world.addPieces([{ local, c, density }], { velocity, angular });
      bodies.push({ k, obj, c, M0: obj.matrixWorld.clone(), still: 0 });
      obj.matrixAutoUpdate = false;
    },
    has(obj) { return bodies.some(b => b.obj === obj); },
    forget(obj) { const i = bodies.findIndex(b => b.obj === obj); if (i >= 0) { bodies.splice(i, 1); obj.matrixAutoUpdate = true; } },
    update(dt) {
      if (!world || !bodies.length) return;
      const n = Math.min(8, Math.max(1, Math.round(dt * 240)));
      for (let i = 0; i < n; i++) world.step();
      let moving = false;
      for (const b of bodies) {
        const { t, q } = world.transform(b.k);
        qq.set(q.x, q.y, q.z, q.w);
        mt.makeTranslation(t.x, t.y, t.z); mr.makeRotationFromQuaternion(qq); mc.makeTranslation(-b.c[0], -b.c[1], -b.c[2]);
        mat.copy(mt).multiply(mr).multiply(mc).multiply(b.M0);
        inv.copy(b.obj.parent.matrixWorld).invert(); b.obj.matrix.copy(inv.multiply(mat)); b.obj.matrixWorldNeedsUpdate = true;
        const v = world.velocity(b.k); if (Math.hypot(v.x, v.y, v.z) > 0.002) moving = true;
      }
      if (moving) shadowsChanged?.();
    },
    get count() { return bodies.length; },
  };
}
