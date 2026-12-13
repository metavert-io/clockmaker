// The room's textures, made by Daedala fieldwrangles over unit-square height fields (cell (x, z) = (u, v)):
//   plaster  a 1 m tile of limewash over lime plaster: brushed coats, patches where the wash has flaked to the older coat or
//            the grey plaster, sand, trowel undulation, hairlines (colour sRGB; normal xy, roughness, relief)
//   grain    a 5 cm tile of vegetable-tanned leather's grain: a pebbled skin of small cells, creases between, pores
//            (normal xy, a cavity value, roughness offset)
//   patina   the mat's own top (u across its width, v along its depth at the same scale, the rest of the square unused): the
//            tan darkened where hands and tools have worked, oil soaked in, burnished, a few broad dents (colour; roughness,
//            darkening, relief)
const hex = (h: string) => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);
const toLin = (c: number[]) => c.map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));

const plasterTile = ({ n, x, z, cr, cg, cb, relief, rough, tnoise, tfbm, tcellular, smooth, params: p }) => {
  const sm = (t, a, b) => (a < b ? smooth(a, b, t) : 1 - smooth(b, a, t));
  const mix = (k, a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const C = p.col;
  for (let i = 0; i < n; i++) {
    const u = x[i], v = z[i];
    // the coats: limewash brushed on in strokes (streaks at a slant), over an older yellowed coat, over grey plaster
    const brush = tnoise(u * 1 + v * 0.35, v * 1, 34, 9, 1.2) * 0.6 + tnoise(u, v, 90, 25, 1.4) * 0.4;
    const tone = 0.5 + 0.5 * tfbm(u, v, 4, 4, 4, 0.55, 2.0);
    let col = mix(sm(tone, 0.25, 0.8), C.wash0, C.wash1);
    col = mix((brush - 0.5) * 0.5 + 0.08, col, C.wash2);
    // flakes: where the wash has come away, the older coat; at their hearts the plaster itself
    const fl = 0.5 + 0.5 * tfbm(u + 0.03 * tnoise(u, v, 40, 40, 3.1), v, 7, 7, 4, 0.6, 3.0);
    const flake = sm(fl, 0.76, 0.8), deep = sm(fl, 0.86, 0.9);
    col = mix(flake, col, C.old); col = mix(deep, col, C.plaster);
    // sand and grit
    const sand = tnoise(u, v, 520, 520, 4.4), grit = tnoise(u, v, 170, 170, 4.6);
    col = col.map(c => c * (0.94 + sand * 0.07 + grit * 0.05));
    // hairline cracks along the edges of big cells, where a slow noise lets them
    const [h1, h2] = tcellular(u + 0.03 * tfbm(u, v, 9, 9, 2, 0.5, 5.1), v + 0.03 * tfbm(u, v, 9, 9, 2, 0.5, 5.2), 5, 5, 1.0);
    const hair = sm(h2 - h1, 0.008, 0.002) * sm(tnoise(u, v, 3, 3, 5.5), 0.62, 0.7);
    col = mix(hair * 0.22, col, C.crack);
    cr[i] = col[0]; cg[i] = col[1]; cb[i] = col[2];
    // relief (mm): the trowel's slow undulation, the brush's ridges, the flake's step, grit, cracks
    relief[i] = tfbm(u, v, 3, 3, 3, 0.5, 6.0) * 1.6 + (brush - 0.5) * 0.18 - flake * 0.12 - deep * 0.1 + (grit - 0.5) * 0.08 - hair * 0.1;
    rough[i] = 0.93 - flake * 0.04 + (sand - 0.5) * 0.04;
  }
};

const grainTile = ({ n, x, z, relief, cav, rough, tnoise, tcellular, smooth, params: p }) => {
  const sm = (t, a, b) => (a < b ? smooth(a, b, t) : 1 - smooth(b, a, t));
  for (let i = 0; i < n; i++) {
    const u = x[i], v = z[i];
    // the pebbles: cells about half a millimetre across (100 to the 5 cm tile), a little stretched along the hide's backbone
    const wu = u + 0.004 * tnoise(u, v, 30, 30, 1.1), wv = v + 0.004 * tnoise(u, v, 30, 30, 1.2);
    const [d1, d2] = tcellular(wu, wv, p.cells, Math.round(p.cells * 0.8), 0.9);
    const edge = d2 - d1, crease = sm(edge, 0.09, 0.015);
    const dome = Math.min(1, edge * 4) ** 0.5;
    // the bigger creases of the hide (folds of the skin), across the pebbles
    const [e1, e2] = tcellular(u, v, 9, 7, 1.0), fold = sm(e2 - e1, 0.05, 0.008) * sm(tnoise(u, v, 4, 4, 2.2), 0.45, 0.6);
    const pore = sm(tnoise(u, v, 260, 260, 3.3), 0.73, 0.8);
    relief[i] = dome * 0.035 - crease * 0.03 - fold * 0.012 - pore * 0.02;     // mm
    cav[i] = Math.min(1, crease * 0.8 + fold * 0.25 + pore * 0.6);
    rough[i] = 0.5 + crease * 0.3 + pore * 0.2 - dome * 0.15;
  }
};

const patina = ({ n, x, z, cr, cg, cb, rough, dark, relief, tnoise, tfbm, smooth, params: p }) => {
  const sm = (t, a, b) => (a < b ? smooth(a, b, t) : 1 - smooth(b, a, t));
  const mix = (k, a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const C = p.col, W = p.w, D = p.d, vmax = D / W;
  for (let i = 0; i < n; i++) {
    const u = x[i], v = z[i];
    if (v > vmax + 0.005) { cr[i] = C.base[0]; cg[i] = C.base[1]; cb[i] = C.base[2]; rough[i] = 0.6; dark[i] = 0; relief[i] = 0; continue; }
    const X = u * W, Z = v * W;                           // metres across the mat; Z from its back edge
    // where the work is: the middle front, under the movement and the hands (worn darker and burnished)
    const wx = (X - W * 0.47) / (W * 0.3), wz = (Z - D * 0.62) / (D * 0.33), work = Math.exp(-(wx * wx + wz * wz));
    const wrist = Math.exp(-(((X - W * 0.47) / (W * 0.42)) ** 2 + ((Z - D * 0.95) / (D * 0.12)) ** 2));
    const mottle = 0.5 + 0.5 * tfbm(u, v, 6, 6, 5, 0.55, 1.0), fine = tnoise(u, v, 60, 60, 1.6);
    const edge = Math.min(X, W - X, Z, D - Z), rim = sm(edge, 0.0, 0.03);   // the edges: lighter, drier, less handled
    let col = mix(sm(mottle, 0.2, 0.85), C.tan0, C.tan1);
    col = mix(Math.min(1, work * 0.75 + wrist * 0.55) * (0.75 + 0.25 * mottle), col, C.worked);
    // oil soaked in: soft dark blots, a few of them big
    let oil = 0;
    for (const [ox, oz, orad, amt] of p.oil) {
      const wx = X + orad * 0.9 * (tnoise(u, v, 18, 18, ox * 9) - 0.5), wz = Z + orad * 0.9 * (tnoise(u, v, 18, 18, oz * 7 + 3) - 0.5);
      const d = Math.hypot(wx - ox * W, (wz - oz * D) * 1.3) / orad;
      oil = Math.max(oil, amt * sm(d + 0.35 * (tnoise(u, v, 40, 40, ox * 5) - 0.5), 1.05, 0.35));
    }
    col = mix(oil, col, C.oil);
    col = mix((1 - rim) * 0.35, col, C.dry);
    col = col.map(c => c * (0.96 + fine * 0.06));
    cr[i] = col[0]; cg[i] = col[1]; cb[i] = col[2];
    dark[i] = Math.min(1, work * 0.6 + oil);
    rough[i] = 0.62 - work * 0.2 - wrist * 0.12 - oil * 0.18 + (1 - rim) * 0.1;
    // broad dents: a tool's weight, the ring of a dropped wheel, the edge compressed by the bench's front
    let dent = 0;
    for (const [dx, dz, dr] of p.dents) { const d = Math.hypot(X - dx * W, Z - dz * D); dent += 0.08 * Math.exp(-(((d - dr) / 0.0015) ** 2)); }
    relief[i] = -dent - work * 0.02 + (mottle - 0.5) * 0.02;     // mm
  }
};

export const TILES = {
  plaster: { res: 1024, metres: 1.0, code: plasterTile, writes: ['cr', 'cg', 'cb', 'relief', 'rough'], seed: 31, params: { col: {
    wash0: toLin(hex('#ece8df')), wash1: toLin(hex('#f4f1ea')), wash2: toLin(hex('#dfdbd2')), old: toLin(hex('#d8c9a6')), plaster: toLin(hex('#a9a296')), crack: toLin(hex('#8a8476')) } } },
  grain: { res: 1024, metres: 0.05, code: grainTile, writes: ['relief', 'cav', 'rough'], seed: 37, params: { cells: 96 } },
  patina: { res: 2048, metres: 0.62, code: patina, writes: ['cr', 'cg', 'cb', 'rough', 'dark', 'relief'], seed: 41, params: {
    w: 0.62, d: 0.46,
    oil: [[0.62, 0.45, 0.035, 0.55], [0.3, 0.7, 0.018, 0.45], [0.8, 0.2, 0.05, 0.3], [0.15, 0.3, 0.012, 0.6], [0.52, 0.55, 0.022, 0.35]],
    dents: [[0.72, 0.68, 0.012], [0.25, 0.4, 0.006], [0.55, 0.3, 0.02]],
    col: { base: toLin(hex('#8a5a32')), tan0: toLin(hex('#9b6a3e')), tan1: toLin(hex('#b07c4a')), worked: toLin(hex('#5e3a1e')), oil: toLin(hex('#3f2814')), dry: toLin(hex('#c08e5c')) } } },
};

/** The tiles as cooked height fields: { name: node }. */
export function buildTiles(g: any) {
  const out: Record<string, any> = {};
  for (const [name, t] of Object.entries(TILES) as any) {
    const f = g.heightfield(`room_tile_${name}`, { size: [1, 1], dx: 1 / t.res, center: [0.5, 0.5], name: 'tile', layers: { height: 0 } });
    const filled = g.fieldwrangle(`room_tile_${name}_fill`, f, { writes: t.writes, params: t.params, seed: t.seed, code: t.code });
    out[name] = g.fieldwrangle(`room_tile_${name}_normals`, filled, { reads: ['relief'], writes: ['nrx', 'nry'], params: { metres: t.metres, wrap: name !== 'patina' }, code: tileNormals });
  }
  return out;
}
// normals from the relief (mm) over the tile's real size (wrapping round its edges for repeating tiles); +y up the image
const tileNormals = ({ nx, nz, relief, nrx, nry, params: p }) => {
  const k = 0.001 * nx / p.metres / 2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const h = (a, b) => { if (!p.wrap) { a = Math.max(0, Math.min(nx - 1, a)); b = Math.max(0, Math.min(nz - 1, b)); } return relief[((b + nz) % nz) * nx + ((a + nx) % nx)]; };
    const gx = (h(i + 1, j) - h(i - 1, j)) * k, gy = (h(i, j + 1) - h(i, j - 1)) * k, l = Math.hypot(gx, gy, 1);
    nrx[j * nx + i] = -gx / l; nry[j * nx + i] = -gy / l;
  }
};

/** Write the cooked tiles as WebP: colour (sRGB, lossy) and data (lossless) images. Returns the manifest's texture entries. */
export async function writeTiles(values: Map<string, any>, dir: string, prefix: string) {
  const { writeImage } = await import('daedala'), { execFileSync } = await import('node:child_process'), { join } = await import('node:path'), { unlinkSync, mkdirSync } = await import('node:fs');
  mkdirSync(dir, { recursive: true });
  const tex: Record<string, any> = {};
  const webp = (png: string, lossless: boolean) => { const out = png.replace(/\.png$/, '.webp'); execFileSync('cwebp', lossless ? ['-quiet', '-lossless', '-exact', png, '-o', out] : ['-quiet', '-q', '92', png, '-o', out]); unlinkSync(png); return out; };
  const toSrgb = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
  for (const name of Object.keys(TILES)) {
    const geo = values.get(`room_tile_${name}_normals`), f = geo.fields.get('tile');
    if (f.layers.has('cr')) {
      writeImage(f, { r: { layer: 'cr', srgb: true }, g: { layer: 'cg', srgb: true }, b: { layer: 'cb', srgb: true } }, join(dir, `${name}_c.png`));
      webp(join(dir, `${name}_c.png`), false);
      tex[`room_${name}_c`] = { file: `${prefix}/${name}_c.webp`, srgb: true };
    }
    // normal x, y and a third value (the grain's cavity, else roughness); opaque: browsers premultiply a decoded image's
    // colour by its alpha, so no data goes in alpha
    writeImage(f, { r: (at: any) => at('nrx') * 0.5 + 0.5, g: (at: any) => at('nry') * 0.5 + 0.5, b: f.layers.has('cav') ? 'cav' : 'rough' }, join(dir, `${name}_n.png`));
    webp(join(dir, `${name}_n.png`), true);
    tex[`room_${name}_n`] = { file: `${prefix}/${name}_n.webp`, srgb: false };
    void toSrgb;
  }
  return tex;
}
