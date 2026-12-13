// Loading the bake: manifest.json, then every model it lists (glTF from Daedala's export), each mesh given its material by
// name from the registry. Custom vertex attributes (_ao, _ga, _gb, _gc, _seed, ...) are packed into one interleaved buffer
// per geometry, so no mesh needs more than four vertex buffers (WebGPU allows eight a pipeline, and three binds every
// attribute in every pass, the shadow pass too: a wood part's eight separate buffers plus an instance buffer would not fit).
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function interleaveCustom(geo) {
  const names = Object.keys(geo.attributes).filter(k => k.startsWith('_') || k === 'color');
  if (names.length < 2) return 0;
  const n = geo.attributes.position.count, sizes = names.map(k => geo.attributes[k].itemSize), stride = sizes.reduce((a, b) => a + b, 0);
  const data = new Float32Array(n * stride);
  let off = 0;
  names.forEach((k, j) => {
    const a = geo.attributes[k], s = sizes[j];
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) data[i * stride + off + c] = a.getComponent(i, c);
    off += s;
  });
  const ib = new THREE.InterleavedBuffer(data, stride);
  off = 0;
  names.forEach((k, j) => { geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, sizes[j], off)); off += sizes[j]; });
  return names.length;
}

// a material may read attributes a part was not given (a bracket in the tools' iron without the tools' frame): give the
// geometry those attributes at neutral values (ao 1, the rest 0) rather than leave the material reading nothing
const NEUTRAL = { _ao: 1 };
export function fillMissing(geo, reads) {
  if (!reads) return 0;
  const n = geo.attributes.position.count; let k = 0;
  for (const [name, size] of reads) {
    if (geo.attributes[name]) continue;
    geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size).fill(NEUTRAL[name] ?? 0), size)); k++;
  }
  return k;
}

export async function loadModels(manifest, materials, { base = 'data/', onProgress = () => {} } = {}) {
  const loader = new GLTFLoader(), root = new THREE.Group(), objects = {}, meshes = [];
  root.name = 'workshop';
  let done = 0;
  const files = manifest.models ?? [];
  const results = await Promise.all(files.map(m => loader.loadAsync(base + m.file).then(g => { onProgress(++done / files.length, m.file); return [m, g]; })));
  for (const [m, gltf] of results) {
    const scene = gltf.scene; scene.name = m.file;
    scene.traverse(o => {
      if (o.name && !objects[o.name]) objects[o.name] = o;
      if (!o.isMesh) return;
      const name = o.material?.name || 'default';
      o.userData.mat = name;
      o.material = materials.get(name);
      fillMissing(o.geometry, materials.reads?.(name));
      o.geometry.userData.packed = interleaveCustom(o.geometry);
      meshes.push(o);
    });
    root.add(scene);
  }
  return { root, objects, meshes };
}
