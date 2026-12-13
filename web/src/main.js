// The Clockmaker's Workshop: the page. Loads what the bake made (web/public/data: models from Daedala's export, the paint
// atlases), gives every mesh its material by name, lights the bench with the oil lamp and the dusk through the window, and
// runs the clock: the pendulum and escapement (the clockwork plugin's solver), the train, the hands at the real time, the
// tick, tock and strike (Daedala's sound module). Orbit or walk; click a part to lift it out; the exploded view; a tour.
//   ?cam=x,y,z,tx,ty,tz   a view        ?shot   no UI        ?tour=1   start the tour        ?exp=1.0  exposure
//   ?explode=0..1          ?hood=1       ?lapse=0..1         ?off=post,ao,shadows,bloom     ?at=HH:MM  the clock's time
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { pass, mrt, output, normalView, velocity, vec4, vec2, float, uniform, uv, smoothstep, length, mix } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao as gtao } from 'three/addons/tsl/display/GTAONode.js';
import { woodGrain } from 'daedala/nodes/wood';
import * as L from '../../scenes/layout.ts';
import { createMaterials } from './materials.js';
import { loadModels } from './core/loader.js';
import { makeEnvironment } from './core/env.js';
import { makeControls } from './core/controls.js';
import { makeUI } from './ui.js';
import partsCase from './parts/case.js';
import partsTools from './parts/tools.js';
import partsRoom from './parts/room.js';

const q = new URLSearchParams(location.search);
const off = new Set((q.get('off') ?? '').split(',').filter(Boolean));
const shot = q.has('shot');
if (shot) document.body.classList.add('shot');
const fail = msg => { const e = document.getElementById('err'); e.style.display = 'flex'; e.textContent = msg; };
const say = msg => { const e = document.getElementById('loadmsg'); if (e) e.textContent = msg; };
addEventListener('error', e => console.error(e.message));

const renderer = new THREE.WebGPURenderer({ antialias: false });
renderer.shadowMap.enabled = !off.has('shadows');
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
await renderer.init();
if (!renderer.backend.isWebGPUBackend) fail('This page needs WebGPU (Chrome, Edge or Safari 26+).');
renderer.setPixelRatio(+(q.get('pr') ?? Math.min(devicePixelRatio, 1.5)));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = q.get('tm') === 'neutral' ? THREE.NeutralToneMapping : q.get('tm') === 'aces' ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
renderer.toneMappingExposure = +(q.get('exp') ?? 1.0);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020202);
const camera = new THREE.PerspectiveCamera(+(q.get('fov') ?? 42), innerWidth / innerHeight, 0.004, 40);
window.__scene = scene;

say('reading the manifest…');
const manifest = await fetch('data/manifest.json').then(r => r.json()).catch(() => null);
if (!manifest) { fail('No baked data: run npm run bake first.'); throw new Error('no manifest'); }
const flame = manifest.room?.flame ?? L.LAMP_FLAME, dusk = manifest.room?.dusk ?? null;

// shared uniforms every material may read
const U = {
  time: uniform(0), lampPos: uniform(new THREE.Vector3(...flame)), lampColor: uniform(new THREE.Color(1.0, 0.62, 0.3)), lampPower: uniform(1), dusk: uniform(1),
};
const texLoader = new THREE.TextureLoader();
const tex = (path, { srgb = false, repeat = false, anisotropy = 8 } = {}) => {
  const t = texLoader.load('data/' + path);
  t.flipY = true; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anisotropy;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const ctx = { THREE, TSL, U, tex, woodGrain, manifest, renderer };
// the dial's paint atlas (made by the dial step), for the enamel
if (manifest.textures?.dial_paint) { ctx.paint = tex(manifest.textures.dial_paint.file); ctx.paintSpread = manifest.textures.dial_paint.spread; }
const materials = createMaterials(ctx);

say('loading the models…');
const { root, objects, meshes } = await loadModels(manifest, materials, { onProgress: (f, file) => say(`loading the models… ${file} (${Math.round(f * 100)}%)`) });
scene.add(root);
const NO_SHADOW = new Set(['sky', 'room_roofs', 'room_litwin', 'flame', 'glass', 'glass_window', 'glass_lamp', 'oil']);
for (const m of meshes) {
  m.castShadow = !NO_SHADOW.has(m.userData.mat);
  m.receiveShadow = !['sky', 'room_roofs', 'room_litwin', 'flame'].includes(m.userData.mat);
  if (m.userData.mat === 'flame') m.renderOrder = 3;
  if (m.userData.mat === 'oil') m.renderOrder = 1;
  if (m.userData.mat?.startsWith('glass')) m.renderOrder = 2;
}

// ---------------------------------------------------------------- light
scene.environment = makeEnvironment(renderer, { flame, window: L.WINDOW, room: L.ROOM, dusk });
scene.environmentIntensity = +(q.get('env') ?? 0.55);
// then the room as it really is: one capture of the lit scene from over the bench (the lamp-lit plaster, the window, the
// flame) as the reflections' environment, so polished brass and steel show what is round them
async function captureEnvironment() {
  if (q.get('envmode') === 'box') return;
  const pm = new THREE.PMREMGenerator(renderer), was = scene.environment;
  const hide = []; scene.traverse(o => { if (o.name === 'dust') { hide.push(o); o.visible = false; } });
  const rt = pm.fromScene(scene, 0.0, 0.02, 12, { size: 256, position: new THREE.Vector3(0.1, 1.12, 0.62) });
  hide.forEach(o => { o.visible = true; });
  scene.environment = rt.texture; scene.environmentIntensity = +(q.get('env') ?? 1.0);
}
const lamp = new THREE.PointLight(0xffa25a, 1, 0, 2);
lamp.position.set(...flame);
lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.003; lamp.shadow.radius = 3;
lamp.shadow.camera.near = 0.03; lamp.shadow.camera.far = 6;
lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = true;
scene.add(lamp);
// the light the bench and walls throw back (no shadow): what keeps the shade under the lamp's gallery from going black
const bounce = new THREE.PointLight(0xff9a50, 1, 0, 2); bounce.position.set(flame[0], flame[1] - 0.12, flame[2] + 0.12); scene.add(bounce);
const LAMP_CD = +(q.get('lamp') ?? 0.9);
// the dusk through the window: a soft cool light from outside, and the sky's fill
const win = new THREE.SpotLight(0x7f9ad8, +(q.get('win') ?? 2.2), 0, 0.75, 1.0, 1.6);
win.position.set(-0.1, 1.95, -1.4); win.target.position.set(0.2, 0.85, 1.3);
win.castShadow = true; win.shadow.mapSize.set(1024, 1024); win.shadow.radius = 6; win.shadow.bias = -0.0005; win.shadow.normalBias = 0.004;
win.shadow.autoUpdate = false; win.shadow.needsUpdate = true;
scene.add(win, win.target);
scene.add(new THREE.HemisphereLight(0x3a4866, 0x1c140c, 0.22));
// a fire's glow from behind you, low and warm, on the clock and the bench's right end (the lamp meets the clock's face at a
// grazing angle, so without it the dial and the case read only by the dusk)
const hearth = new THREE.SpotLight(0xff8a4a, +(q.get('fill') ?? 2.4), 0, 0.55, 0.9, 1.4);
hearth.position.set(0.15, 1.25, 2.9); hearth.target.position.set(1.62, 1.45, 0.15);
hearth.castShadow = true; hearth.shadow.mapSize.set(1024, 1024); hearth.shadow.radius = 8; hearth.shadow.bias = -0.0005; hearth.shadow.normalBias = 0.004;
hearth.shadow.autoUpdate = false; hearth.shadow.needsUpdate = true;
scene.add(hearth, hearth.target);
let shadowUpdates = 0;
const shadowsChanged = () => { lamp.shadow.needsUpdate = true; win.shadow.needsUpdate = true; hearth.shadow.needsUpdate = true; shadowUpdates++; };

// dust in the air, lit by the lamp and the window
if (!off.has('dust')) { const { makeDust } = await import('./dust.js'); makeDust({ scene, U, window: L.WINDOW }); }

// ---------------------------------------------------------------- the picture: TRAA, ambient occlusion in screen space, bloom
let post = null;
if (!off.has('post')) {
  post = new THREE.RenderPipeline(renderer);
  const sp = pass(scene, camera);
  sp.setMRT(mrt({ output, normal: normalView, velocity }));
  const colorT = sp.getTextureNode('output'), depthT = sp.getTextureNode('depth'), normalT = sp.getTextureNode('normal'), velT = sp.getTextureNode('velocity');
  let lit = colorT;
  if (!off.has('ao')) {
    // (normals rebuilt from depth: the dust's points write nothing to depth, but would add into a normal target)
    const a = gtao(depthT, null, camera); a.resolutionScale = 0.5; a.radius.value = 0.12; a.distanceExponent.value = 1.5; a.thickness.value = 0.6;
    lit = vec4(colorT.rgb.mul(mix(float(1), a.getTextureNode().r, 0.75)), 1);
  }
  const smooth = traa(lit, depthT, velT, camera);
  const glow = off.has('bloom') ? smooth : smooth.add(bloom(smooth, 0.22, 0.4, 1.1));
  const vignette = smoothstep(1.2, 0.35, length(uv().sub(0.5).mul(vec2(1.2, 1.0))));
  post.outputNode = vec4(glow.rgb.mul(vignette.mul(0.35).add(0.65)), 1);
}

// ---------------------------------------------------------------- moving about
const controls = makeControls(camera, renderer.domElement, {
  room: L.ROOM, onInput: () => tour?.stop?.(),
  blockers: [{ x: L.CLOCK.x, z: 0.2, r: 0.45 }],
});
const startCam = (q.get('cam') ?? '0.15,1.42,1.62,0.12,0.98,0.42').split(',').map(Number);
controls.look(startCam.slice(0, 3), startCam.slice(3, 6));

// ---------------------------------------------------------------- the parts' live behaviour, and clicks
const pickHandlers = new Map();
const partCtx = { ...ctx, scene, camera, objects, meshes, pick(name, fn) { pickHandlers.set(name, fn); }, shadowsChanged };
const parts = [partsCase, partsTools, partsRoom].map(f => { try { return f(partCtx) ?? {}; } catch (e) { console.error('parts setup failed', e); return {}; } });

let clock = null, tour = null, inspect = null;
try { const mod = await import('./clock/index.js'); clock = await mod.setupClock({ ...partCtx, L, controls, materials, lamp, caseParts: parts[0] }); } catch (e) { console.error('clock setup failed', e); }
try { const mod = await import('./tour.js'); tour = mod.makeTour({ camera, controls, onChange: on => ui?.setTour(on) }); } catch (e) { console.error('tour setup failed', e); }
try { const mod = await import('./inspect.js'); inspect = mod.makeInspect({ ...partCtx, controls, clock, shadowsChanged, ui: () => ui }); if (clock?.loose?.length) inspect.settle(clock.loose); } catch (e) { console.error('inspect setup failed', e); }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || performance.now() - down[2] > 600) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(meshes.filter(m => m.visible && !NO_SHADOW.has(m.userData.mat) && !['plaster', 'sky'].includes(m.userData.mat)), false);
  for (const h of hits) {
    for (let o = h.object; o; o = o.parent) {
      if (pickHandlers.has(o.name)) { pickHandlers.get(o.name)(h, e); return; }
      if (inspect?.wants(o, e)) { inspect.pick(o, h, e); return; }
    }
    break;
  }
  inspect?.miss();
});

// ---------------------------------------------------------------- the panel
const ui = shot ? null : makeUI({
  explode: v => clock?.explode(v),
  timelapse: v => clock?.timelapse(v),
  wind: () => clock?.wind(),
  hood: () => clock?.toggleHood() ?? false,
  mode: () => { controls.setMode(controls.mode === 'walk' ? 'orbit' : 'walk'); return controls.mode; },
  tour: () => { if (!tour) return false; if (tour.playing) { tour.stop(); return false; } return tour.play(); },
  sound: () => clock?.toggleSound() ?? false,
  closeCard: () => inspect?.close(),
});
if (q.has('explode')) clock?.explode(+q.get('explode'));
if (q.has('hood')) clock?.toggleHood(true);
if (q.has('lapse')) clock?.timelapse(+q.get('lapse'));
if (q.get('tour')) setTimeout(() => tour?.play(), 300);

// ---------------------------------------------------------------- the frame
await captureEnvironment();
const loading = document.getElementById('loading');
const t0 = performance.now();
let last = performance.now(), frames = 0, fps = 0, fpsT = performance.now(), cpu = 0;
window.__demo = { ready: false, camera, controls, scene, renderer, objects, clock, tour, inspect, U, missingMaterials: [...materials.missing] };
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000;
  U.time.value = t;
  for (const p of parts) p.update?.(dt, t);
  clock?.update(dt, t);
  inspect?.update(dt, t);
  if (tour?.playing) tour.update(dt); else controls.update(dt);
  lamp.intensity = LAMP_CD * U.lampPower.value; bounce.intensity = LAMP_CD * 0.16 * U.lampPower.value;
  const c0 = performance.now();
  if (post) post.render(); else renderer.render(scene, camera);
  cpu = cpu * 0.95 + (performance.now() - c0) * 0.05;
  frames++;
  if (now - fpsT > 1000) { fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; ui?.hud(`${fps.toFixed(0)} fps`); }
  if (!window.__demo.ready && t > 0.5) { window.__demo.ready = true; loading.style.opacity = '0'; setTimeout(() => loading.remove(), 900); }
  Object.assign(window.__demo, { fps, cpuMs: +cpu.toFixed(2), shadowUpdates, t, missingMaterials: [...materials.missing], ...(clock?.state?.() ?? {}) });
  if (clock && ui) ui.readout(clock.readout());
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
