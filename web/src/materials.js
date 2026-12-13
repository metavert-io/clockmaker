// The material registry: every material name a model uses, made once in one of web/src/mats/*.js. A name nobody registered gets a plain grey stand-in (and is listed in
// window.__demo.missingMaterials).
import metal from './mats/metal.js';
import wood from './mats/wood.js';
import tools from './mats/tools.js';
import room from './mats/room.js';
import metalSrc from './mats/metal.js?raw';
import woodSrc from './mats/wood.js?raw';
import toolsSrc from './mats/tools.js?raw';
import roomSrc from './mats/room.js?raw';

export function createMaterials(ctx) {
  const factories = new Map(), made = new Map(), missing = new Set();
  const M = { add(name, fn) { factories.set(name, fn); }, has: name => factories.has(name) };
  // each file's materials, and every custom attribute that file reads (helpers included), for the loader to fill in
  const SIZE = { float: 1, vec2: 2, vec3: 3, vec4: 4 }, fileOf = new Map(), fileReads = [];
  [[metal, metalSrc], [wood, woodSrc], [tools, toolsSrc], [room, roomSrc]].forEach(([reg, src], i) => {
    const before = new Set(factories.keys()); reg(M);
    for (const k of factories.keys()) if (!before.has(k)) fileOf.set(k, i);
    const out = []; for (const m of String(src).matchAll(/attribute\(\s*'(_[a-z0-9]+)'\s*,\s*'(float|vec2|vec3|vec4)'\s*\)/g)) if (!out.some(o => o[0] === m[1])) out.push([m[1], SIZE[m[2]]]);
    fileReads[i] = out;
  });
  function get(name) {
    if (made.has(name)) return made.get(name);
    let m;
    if (factories.has(name)) m = factories.get(name)(ctx);
    else { missing.add(name); m = new ctx.THREE.MeshStandardNodeMaterial({ color: 0x777777, roughness: 0.7 }); }
    m.name = name; made.set(name, m);
    return m;
  }
  const reads = name => (fileOf.has(name) ? fileReads[fileOf.get(name)] : null);
  return { get, missing, reads, names: () => [...factories.keys()] };
}
