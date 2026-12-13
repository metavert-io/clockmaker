// Bake the clockmaker's workshop for the page: every step's scenes/<step>.bake.ts cooks its graphs with Daedala and writes
// glTF models, textures and its part of the manifest into web/public/data/; then manifest.json is merged from the parts.
//
//   node bake.mjs                    every step, then the manifest
//   node bake.mjs movement dial      only those steps (the manifest is merged again from every step's part)
//
// Steps: movement (both movements, pendulum, motion work, hands), dial, case, tools, room (see daedala.json).
import { existsSync } from 'node:fs';
import { mergeManifest } from './scenes/lib/bake.ts';

const ALL = ['movement', 'dial', 'case', 'tools', 'room'];
const want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const t0 = performance.now();
for (const step of want) {
  const file = new URL(`./scenes/${step}.bake.ts`, import.meta.url).pathname;
  if (!existsSync(file)) { console.log(`(no step ${step} yet)`); continue; }
  console.log(`step ${step}`);
  const mod = await import(file);
  await mod.bake();
}
const m = mergeManifest();
console.log(`manifest: ${m.models.length} models, ${Object.keys(m.info).length} parts with info, ${Object.keys(m.textures).length} textures (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(0);
