// Drive the page and take shots: node tools/act.mjs <url> '<steps json>'
//   steps: [{ wait: ms }, { click: 'object_name', shift: true }, { eval: 'js' }, { shot: '/path.png' }, { key: 'KeyW', ms: 400 },
//           { cam: [x, y, z, tx, ty, tz] }, { ready: true }]  (click projects the object's bounding-box centre to the screen)
import { chromium } from 'playwright';
const [url, json] = process.argv.slice(2);
const steps = JSON.parse(json);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('console', m => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
p.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await p.goto(url);
for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__demo?.ready === true).catch(() => false)) break; await p.waitForTimeout(500); }
for (const s of steps) {
  if (s.wait) await p.waitForTimeout(s.wait);
  if (s.cam) await p.evaluate(c => window.__demo.controls.look(c.slice(0, 3), c.slice(3, 6)), s.cam);
  if (s.eval) console.log('eval:', String(JSON.stringify(await p.evaluate(s.eval))).slice(0, 600));
  if (s.click) {
    const xy = await p.evaluate(name => {
      const d = window.__demo, o = d.objects[name] ?? d.scene.getObjectByName(name); if (!o) return null;
      const T = o.position.constructor, box = new (window.__THREE_Box3 ?? Object)(); 
      o.updateMatrixWorld(true); const c = new T(); let n = 0; o.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox; const mid = new T().addVectors(bb.min, bb.max).multiplyScalar(0.5).applyMatrix4(m.matrixWorld); c.add(mid); n++; } });
      c.multiplyScalar(1 / Math.max(n, 1)); c.project(d.camera);
      return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight];
    }, s.click);
    if (!xy) { console.log('no object', s.click); continue; }
    if (s.shift) await p.keyboard.down('Shift');
    await p.mouse.click(xy[0], xy[1]);
    if (s.shift) await p.keyboard.up('Shift');
  }
  if (s.key) { await p.keyboard.down(s.key); await p.waitForTimeout(s.ms ?? 300); await p.keyboard.up(s.key); }
  if (s.shot) await p.screenshot({ path: s.shot });
}
await b.close();
