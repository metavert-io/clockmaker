// Bake helpers shared by every step (scenes/<step>.bake.ts): cook a graph with the project's cache, write a step's part of the
// manifest, record what each file was made from. The page reads web/public/data/manifest.json, merged from the parts.
//
// A step's part (web/public/data/parts/<step>.json): { models: [{ file: '<step>.glb' }], info: { <node name>: { label, text,
// kind, teeth, ratio, explode: [dx, dy, dz], loose, mass, group } }, textures: { <name>: { file, srgb, ... } }, ...any }.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { graph, cook, recordOutput } from 'daedala';

export const ROOT = new URL('../../', import.meta.url).pathname;
export const DATA = join(ROOT, 'web/public/data');
export const TEX = join(DATA, 'tex');
const CACHE = join(ROOT, '.daedala/cache');
const SCENE = join(ROOT, 'scenes/bake.ts');            // one scene file for the cache's sake (graphs made in bake steps)

/** Cook a graph built by `build(g)` (which returns the nodes to keep, an array or object); returns { values, nodes, graph }. */
export async function cooked(name: string, build: (g: any) => any, { quiet = false } = {}) {
  const outs: any[] = [];
  const G = graph(name, g => { const r = build(g); for (const n of (Array.isArray(r) ? r : Object.values(r ?? {}))) if (n) outs.push(n); g.output(...outs); });
  (G as any).file = SCENE;
  const t0 = performance.now();
  const res: any = await cook(G, { cacheDir: CACHE, log: (m: any) => process.env.VERBOSE && console.log(m) });
  if (!quiet) {
    for (const n of res.nodes ?? []) if (!n.cached && n.ms > 1500) console.log(`    ${n.name} ${(n.ms / 1000).toFixed(1)} s`);
    console.log(`  cooked ${name} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  }
  return { ...res, graph: G };
}

/** Write a step's part of the manifest, and record it (and the files it lists) as made from the graph. */
export function writePart(step: string, part: Record<string, any>, from: any = []) {
  mkdirSync(join(DATA, 'parts'), { recursive: true });
  const file = join(DATA, 'parts', step + '.json');
  writeFileSync(file, JSON.stringify(part, null, 1));
  recordOutput(file, from);
  return file;
}

/** Join every step's part into manifest.json: models and textures listed together, info merged by name (later steps win). */
export function mergeManifest() {
  const dir = join(DATA, 'parts'), out: Record<string, any> = { models: [], info: {}, textures: {}, steps: {} };
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const step = f.replace(/\.json$/, ''), p = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    out.steps[step] = { made: new Date().toISOString() };
    for (const [k, v] of Object.entries(p)) {
      if (k === 'models') out.models.push(...(v as any[]).map(m => ({ step, ...m })));
      else if (k === 'info' || k === 'textures') Object.assign(out[k], v);
      else out[k] = out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) ? { ...out[k], ...(v as any) } : v;
    }
  }
  mkdirSync(DATA, { recursive: true });
  writeFileSync(join(DATA, 'manifest.json'), JSON.stringify(out, null, 1));
  return out;
}

export const isMain = (url: string) => !!process.argv[1] && new URL(url).pathname === join(process.cwd(), process.argv[1]).replace(/\/\.\//g, '/') || (!!process.argv[1] && new URL(url).pathname === process.argv[1]);
