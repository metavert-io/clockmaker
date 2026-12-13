// A set of shots: every tour beat, macro close-ups, the exploded view, an inspect card, the strike. Into OUT.
//   node tools/shots.mjs [url] [out dir]
import { chromium } from 'playwright';
const URL = process.argv[2] ?? 'http://127.0.0.1:5173/', OUT = process.argv[3] ?? 'out/shots';
import { mkdirSync } from 'node:fs'; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const open = async (q = '') => {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
  await p.goto(URL + '?shot' + q);
  for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__demo?.ready === true).catch(() => false)) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(3000);
  return p;
};
const look = (p, c) => p.evaluate(c => { const d = window.__demo; d.tour.stop?.(); d.controls.look(c.slice(0, 3), c.slice(3, 6)); }, c);
const shot = async (p, name, wait = 1500) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log(name); };
const only = (process.env.ONLY ?? 'tour,macro,explode,inspect,strike').split(',');
if (only.includes('tour')) {
  const p = await open();
  const keys = await p.evaluate(() => window.__demo.tour.keys.map(k => [k[0], k[3]]));
  for (const [t, name] of keys) { await p.evaluate(t => window.__demo.tour.freeze(t), t); await shot(p, `tour-${String(t).padStart(2, '0')}-${name.replace(/[^a-z]+/gi, '-')}`); }
  await p.close();
}
if (only.includes('macro')) {
  const p = await open();
  const fin = await p.evaluate(() => { const d = window.__demo, T = d.camera.position.constructor; let best = null; d.scene.traverse(o => { if (o.isMesh && o.userData.mat === 'wood_gilt') { o.geometry.computeBoundingBox(); const c = new T().addVectors(o.geometry.boundingBox.min, o.geometry.boundingBox.max).multiplyScalar(0.5).applyMatrix4(o.matrixWorld); best = c; } }); return best && [best.x, best.y, best.z]; });
  for (const [name, c] of [
    ['macro-dial-numerals', [1.683, 1.835, 0.33, 1.66, 1.83, 0.236]],
    ['macro-dial-hands', [1.69, 1.76, 0.32, 1.66, 1.74, 0.236]],
    ['macro-spandrel', [1.565, 1.648, 0.32, 1.545, 1.62, 0.236]],
    ['macro-grain-trunk-door', [1.7, 1.16, 0.33, 1.66, 1.12, 0.215]],
    ['macro-lenticle-bob', [1.66, 0.86, 0.36, 1.66, 0.835, 0.2]],
    ['macro-finial', [1.75, 2.43, 0.42, 1.64, 2.395, 0.2]],
    ['macro-bench-movement', [0.16, 1.11, 0.55, 0.06, 1.07, 0.41]],
  ]) { await look(p, c); await shot(p, name); }
  // a wheel and the anchor lifted out in front of the camera: teeth and bevels under the lamp
  for (const [part, cam] of [['mv_great', [0.05, 1.25, 0.95, -0.1, 1.05, 0.3]], ['mv_escape', [0.05, 1.25, 0.95, -0.1, 1.05, 0.3]], ['mv_front_plate', [0.05, 1.25, 0.95, -0.1, 1.05, 0.3]]]) {
    await look(p, cam); await p.evaluate(n => window.__demo.inspect.liftName(n), part); await shot(p, `macro-lifted-${part}`, 5000);
    await p.evaluate(() => window.__demo.inspect.close()); await p.waitForTimeout(2500);
  }
  await p.close();
}
if (only.includes('explode')) {
  const p = await open();
  await look(p, [1.05, 1.95, 1.15, 1.62, 1.72, 0.3]);
  for (const v of [0, 0.4, 1]) { await p.evaluate(v => window.__demo.clock.explode(v), v); await shot(p, `explode-${v}`, 2500); }
  await look(p, [1.95, 1.8, 0.75, 1.62, 1.74, 0.3]); await shot(p, 'explode-1-side', 1200);
  await p.close();
}
if (only.includes('inspect')) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto(URL); for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__demo?.ready === true).catch(() => false)) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(3000);
  await look(p, [0.25, 1.3, 1.05, 0.05, 1.05, 0.4]);
  await p.evaluate(() => window.__demo.inspect.liftName('mv_third')); await shot(p, 'inspect-card-third-wheel', 5000);
  await p.evaluate(() => window.__demo.inspect.close()); await p.waitForTimeout(800);
  await p.evaluate(() => window.__demo.inspect.liftName('tool_loupe')); await shot(p, 'inspect-card-loupe', 5000);
  await p.close();
}
if (only.includes('strike')) {
  const p = await open('&at=' + (() => { const d = new Date(Date.now() + 3600e3); return `${d.getHours()}:00:00`; })());
  // set the clock 6 s before the hour by running it there: the page's ?at= is to the minute, so strike directly
  await look(p, [1.5, 1.98, 0.62, 1.66, 1.88, 0.15]);
  await p.evaluate(() => { window.__demo.clock.toggleHood(true); window.__demo.clock.strikeNow(3); });
  await shot(p, 'strike-hammer-1', 2900); await shot(p, 'strike-hammer-2', 400);
  console.log('state', JSON.stringify(await p.evaluate(() => ({ striking: window.__demo.striking, time: window.__demo.clockTime }))));
  await p.close();
}
await b.close();
