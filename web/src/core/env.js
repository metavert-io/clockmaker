// The room's light as an environment for reflections: a dim, warm room box with the window (the dusk: deep blue above, a
// warm band low down) where it is, and the lamp's flame as a small bright ball. Polished brass and steel show these: the
// window's cool square and the flame's warm point, which is what makes metal read as metal in a dim room.
import * as THREE from 'three/webgpu';

export function makeEnvironment(renderer, { flame, window: W, room, dusk, centre = [0.1, 1.15, 0.5] }) {
  const env = new THREE.Scene();
  const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.BackSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(room.x1 - room.x0, room.height, room.z1 - room.z0), basic([0.05, 0.035, 0.024]));
  box.position.set((room.x0 + room.x1) / 2, room.height / 2, (room.z0 + room.z1) / 2); env.add(box);
  // the floor darker, the bench's top warm under the lamp
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(room.x1 - room.x0, room.z1 - room.z0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.014, 0.01) }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((room.x0 + room.x1) / 2, 0.002, (room.z0 + room.z1) / 2); env.add(floor);
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.75), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.085, 0.04) }));
  bench.rotation.x = -Math.PI / 2; bench.position.set(0, 0.921, 0.41); env.add(bench);
  // the window: a gradient of the dusk
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d');
  const toS = v => Math.round(255 * Math.min(1, Math.pow(Math.max(0, v), 1 / 2.2)));
  const z = dusk?.zenith ?? [0.012, 0.025, 0.07], u = dusk?.upper ?? [0.04, 0.075, 0.17], h = dusk?.horizon ?? [0.42, 0.24, 0.12];
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, `rgb(${z.map(toS)})`); grad.addColorStop(0.55, `rgb(${u.map(toS)})`); grad.addColorStop(1, `rgb(${h.map(toS)})`);
  g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(2.2, 2.2, 2.2) }));
  win.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, 0.01); env.add(win);
  // the flame (its chimney's glow round it)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 7, 2.6) }));
  ball.position.set(...flame); env.add(ball);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 0.42), transparent: true, opacity: 0.5 }));
  glow.position.set(...flame); env.add(glow);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.0, 0.02, 30, { position: new THREE.Vector3(...centre) });
  return rt.texture;
}
