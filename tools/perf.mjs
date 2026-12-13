// Frame cost: the page with the frame cap off (1600 x 900, pixel ratio 1), at the tour's beats, each the mean of the fastest
// 95 % of frames over SECS seconds, the best of TURNS turns (other work on the GPU only ever adds), with the
// draw calls and triangles three.js submitted for the frame.   node tools/perf.mjs [url]   SECS=3 TURNS=2
import { chromium } from 'playwright';
const URL = process.argv[2] ?? 'http://127.0.0.1:4173/', SECS = +(process.env.SECS ?? 3), TURNS = +(process.env.TURNS ?? 2);
const BEATS = (process.env.BEATS ?? '0,13,19,31,50,67,73,82,87').split(',').map(Number);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const best = {};
for (let turn = 0; turn < TURNS; turn++) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto(URL + (URL.includes('?') ? '&' : '?') + 'shot&pr=1');
  for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__demo?.ready === true).catch(() => false)) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(4000);
  for (const T of BEATS) {
    await p.evaluate(t => window.__demo.tour.freeze(t), T); await p.waitForTimeout(1200);
    const r = await p.evaluate(secs => new Promise(res => { const t = []; let last = performance.now(); const end = last + secs * 1000;
      const f = () => { const now = performance.now(); t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const k = t.slice(0, Math.floor(t.length * 0.95)); const info = window.__demo.renderer.info.render; res({ ms: k.reduce((a, x) => a + x, 0) / k.length, calls: info.calls, triangles: info.triangles, cpu: window.__demo.cpuMs }); } };
      requestAnimationFrame(f); }), SECS);
    if (!best[T] || r.ms < best[T].ms) best[T] = r;
  }
  await p.close();
}
const names = await (async () => { const p = await b.newPage(); await p.goto(URL + '?shot'); for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__demo?.ready === true).catch(() => false)) break; await p.waitForTimeout(500); } return p.evaluate(() => window.__demo.tour.keys.map(k => [k[0], k[3]])); })();
const label = Object.fromEntries(names);
for (const T of BEATS) { const r = best[T]; console.log(`${String(T).padStart(3)} s ${String(label[T] ?? '').padEnd(28)} ${r.ms.toFixed(2)} ms (${(1000 / r.ms).toFixed(0)} fps)  ${r.calls} draws  ${(r.triangles / 1e6).toFixed(2)} M triangles  cpu ${r.cpu} ms`); }
console.log(JSON.stringify(best));
await b.close();
