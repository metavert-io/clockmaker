// The room's bake step: the room (shell, window, outside), the leather mat, the papers and the oil lamp, cooked by
// Daedala, occlusion baked into each part (ao), written to web/public/data/room.glb with its textures in
// web/public/data/tex/room/ and its part of the manifest. `node bake.mjs room`.
import { join } from 'node:path';
import { mkdirSync, statSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { writeImage, Field } from 'daedala';
import { cooked, writePart, DATA, TEX } from './lib/bake.ts';
import * as L from './layout.ts';
import { buildShell, buildWindow, buildGlass, buildOutside, buildShelf, buildDoor } from './room.ts';
import { buildMat, buildPapers, buildLamp, buildDividers, buildPencil, matArt, MAT, PAPERS, LAMP } from './room_bench.ts';
import { buildTiles, writeTiles } from './room_tex.ts';

// stand-ins for what others make (the bench, the clock, the movement on its stand, the tool rack), so the room's occlusion
// sees them; not exported
const proxies = ({ kit, params: p }) => {
  const m = kit.mesh(), B = p.B, box = (x0, x1, y0, y1, z0, z1) => m.add(kit.rbox(x1 - x0, y1 - y0, z1 - z0, { r: 0.002, mat: 'proxy' }).move((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  box(B.x0, B.x1, B.top - B.thick, B.top, B.zBack, B.zFront);                                     // the bench top
  for (const [x, z] of [[B.x0 + 0.06, B.zBack + 0.06], [B.x1 - 0.06, B.zBack + 0.06], [B.x0 + 0.06, B.zFront - 0.06], [B.x1 - 0.06, B.zFront - 0.06]]) box(x - 0.035, x + 0.035, 0, B.top - B.thick, z - 0.035, z + 0.035);
  box(B.x0 + 0.03, B.x1 - 0.03, 0.12, 0.2, B.zBack + 0.02, B.zBack + 0.05);                         // a stretcher
  const C = p.C;
  box(C.x - C.plinth.width / 2, C.x + C.plinth.width / 2, 0, C.hood.y[1], 0, C.plinth.depth);       // the clock, as a block
  const [cx, cz] = p.cradle.c, [cw, cd] = p.cradle.size;
  box(cx - cw / 2, cx + cw / 2, B.top + 0.004, B.top + 0.25, cz - cd / 2, cz + cd / 2);            // the movement on its stand
  const [rx, rz] = p.rack.c, [rw, rd] = p.rack.size;
  box(rx - rw / 2, rx + rw / 2, B.top, B.top + 0.16, rz - rd / 2, rz + rd / 2);                    // the tool rack
  return m.part('proxy');
};

const ATTRS = ['ao', 'ga', 'gb', 'gc', 'seed', 'tint', 'pane', 'crown', 'psize', 'wuv', 'layer', 'lit', 'sheet', 'fl', 'h'];

export async function bake() {
  const dir = join(TEX, 'room');
  mkdirSync(dir, { recursive: true });
  // the sash first: the glass is made from its pane list
  const { values: v1 } = await cooked('room-sash', g => [buildWindow(g).sash], { quiet: true });
  const panes = v1.get('room_sash').detail.panes;
  const res = await cooked('room', g => {
    const sh = buildShell(g), win = buildWindow(g), glass = buildGlass(g, panes), outside = buildOutside(g), shelf = buildShelf(g), door = buildDoor(g);
    const mat = buildMat(g), papers = buildPapers(g), lamp = buildLamp(g), tiles = buildTiles(g), dividers = buildDividers(g), pencilG = buildPencil(g);
    const prox = g.generate('room_proxies', { params: { B: L.BENCH, C: L.CLOCK, cradle: L.ON_BENCH.cradle, rack: L.ON_BENCH.rack }, code: proxies });
    const occ = (name: string, target: any, others: any[], distance: number, rays = 48) => g.occlusion(`${name}_ao`, [target, ...others], { rays, distance, bias: 0.0008 });
    // the room: each part shaded by the rest within a hand's span to a metre
    const shell = [sh.walls, sh.floor, sh.beams, sh.skirting, win.sill, win.sash];
    const room = {
      walls: occ('room_walls', sh.walls, [sh.floor, sh.beams, sh.skirting, win.sill, win.sash, prox, shelf], 0.9),
      floor: occ('room_floor', sh.floor, [sh.walls, sh.skirting, prox], 0.9),
      beams: occ('room_beams', sh.beams, [sh.walls], 0.6),
      skirting: occ('room_skirting', sh.skirting, [sh.walls, sh.floor, prox], 0.4),
      sill: occ('room_sill', win.sill, [sh.walls, win.sash], 0.3),
      sash: occ('room_sash', win.sash, [sh.walls, win.sill], 0.25),
      glass: occ('room_glass', glass, [win.sash, sh.walls], 0.15, 16),
      shelf: occ('room_shelf', shelf, [sh.walls], 0.3, 32),
      door: occ('room_door', door, [sh.walls, sh.floor], 0.3, 32),
    };
    void shell;
    // the bench: the mat and papers under the lamp and the movement, the lamp on the bench
    const sheets = PAPERS.map(s => papers[s.name].placed);
    const lampAll = [lamp.brass, lamp.gallery, lamp.winder];
    const bench = {
      mat: occ('room_mat', mat, [prox, ...lampAll], 0.12, 64),
      papers: PAPERS.map((s, k) => occ(`room_paper_${s.name}`, papers[s.name].placed, [prox, sh.walls, dividers, pencilG, ...lampAll, ...sheets.filter((_, j) => j !== k)], 0.12, 48)),
      dividers: occ('room_dividers', dividers, [prox, ...sheets], 0.05, 32),
      pencil: occ('room_pencil', pencilG, [prox, ...sheets], 0.03, 24),
      brass: occ('room_lamp_brass', lamp.brass, [prox, lamp.gallery, lamp.winder, ...sheets], 0.12, 48),
      gallery: occ('room_lamp_gallery', lamp.gallery, [lamp.brass], 0.05, 32),
      winder: occ('room_lamp_winder', lamp.winder, [lamp.brass], 0.05, 32),
      glass: occ('room_lamp_glass', lamp.glass, [prox, lamp.brass], 0.08, 24),
      soft: occ('room_lamp_soft', lamp.soft, [lamp.brass], 0.04, 16),
    };
    // (the bevelled gallery carries per-corner normals (vertex N); exported with the rest, every other part's normals came out
    // zero, so it goes in a file of its own)
    const parts = [...Object.values(room), outside, bench.mat, ...bench.papers, bench.brass, bench.winder, bench.glass, bench.soft, bench.dividers, bench.pencil];
    const glbGallery = g.export('room_gallery_glb', [bench.gallery], { file: '../web/public/data/room_gallery.glb', parts: 'part', material: 'mat', attributes: ['ao'] });
    const glb = g.export('room_glb', parts, {
      file: '../web/public/data/room.glb', parts: 'part', material: 'mat', attributes: ATTRS,
      nodes: { room_lamp_flame: { translation: [LAMP.c[0], L.BENCH.top + 0.3115, LAMP.c[1]] } },
      materials: {
        plaster: { color: [0.82, 0.8, 0.75], roughness: 0.95 }, wood_floor: { color: [0.45, 0.3, 0.18], roughness: 0.7 }, room_beam: { color: [0.2, 0.13, 0.08], roughness: 0.8 },
        room_paint: { color: [0.16, 0.17, 0.15], roughness: 0.6 }, room_sash: { color: [0.78, 0.75, 0.66], roughness: 0.5 }, stone_sill: { color: [0.5, 0.48, 0.44], roughness: 0.7 },
        glass_window: { color: [0.9, 0.95, 0.92], roughness: 0.05, opacity: 0.15 }, sky: { color: [0.2, 0.3, 0.5], emissive: [0.2, 0.3, 0.5] }, room_roofs: { color: [0.03, 0.035, 0.05], roughness: 1 },
        room_litwin: { color: [1, 0.7, 0.35], emissive: [1, 0.6, 0.25] }, room_ext: { color: [0.25, 0.24, 0.22], roughness: 0.9 }, leather: { color: [0.35, 0.2, 0.1], roughness: 0.6 },
        paper_train: { color: [0.85, 0.8, 0.68], roughness: 0.9 }, paper_calc: { color: [0.85, 0.8, 0.68], roughness: 0.9 }, paper_escape: { color: [0.85, 0.8, 0.68], roughness: 0.9 }, paper_dial: { color: [0.85, 0.8, 0.68], roughness: 0.9 },
        glass_lamp: { color: [0.95, 0.97, 0.96], roughness: 0.03, opacity: 0.12 }, oil: { color: [0.6, 0.35, 0.08], roughness: 0.1, opacity: 0.6 }, wick: { color: [0.75, 0.7, 0.62], roughness: 0.95 },
        flame: { color: [1, 0.7, 0.3], emissive: [1, 0.6, 0.2] },
      },
    });
    const matPaint = g.op('clockwork:paint', 'room_mat_paint', mat, { art: matArt(), frame: { origin: [MAT.c[0] - MAT.size[0] / 2, L.BENCH.top, MAT.c[1] + MAT.size[1] / 2], ex: [1, 0, 0], ey: [0, 0, -1] }, resolution: 2048, spread: 0.0009 });
    return [glb, glbGallery, ...Object.values(tiles), ...PAPERS.map(s => papers[s.name].paint), matPaint];
  });
  const { values, graph } = res;
  const textures: Record<string, any> = await writeTiles(values, dir, 'tex/room');
  // paint atlases: the papers' four inks (ink, red, pencil in r g b; the wash in a, kept above 0.5 so no texel is clear)
  const webp = (png: string) => { const out = png.replace(/\.png$/, '.webp'); execFileSync('cwebp', ['-quiet', '-lossless', '-exact', png, '-o', out]); unlinkSync(png); return out; };
  // (no data in alpha: browsers premultiply decoded colour by it) ink, red ink, pencil in r g b; the washes of the train,
  // escape and calc sheets in one shared texture, a channel each (every sheet's top fills the uv square)
  for (const s of PAPERS) {
    const f = values.get(`room_paper_${s.name}_ink`).fields.get('paint'), file = join(dir, `paper_${s.name}.png`);
    const has = (l: string) => f.layers.has(l);
    writeImage(f, { r: has('d0') ? 'd0' : 0, g: has('d1') ? 'd1' : 0, b: has('d2') ? 'd2' : 0 }, file);
    webp(file);
    textures[`room_paper_${s.name}`] = { file: `tex/room/paper_${s.name}.webp`, srgb: false, spread: 0.00045, resolution: s.res };
  }
  {
    const W = 2048, wash = new Field({ kind: 'atlas', dims: [W, W], dx: 1 / W });
    ['train', 'escape', 'calc'].forEach((name, c) => {
      const f = values.get(`room_paper_${name}_ink`).fields.get('paint'), R = f.dims[0], src = f.layers.has('d3') ? f.layer('d3') : null, dst = wash.addLayer('w' + c);
      if (src) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const si = Math.min(R - 1, Math.floor((i + 0.5) * R / W)), sj = Math.min(R - 1, Math.floor((j + 0.5) * R / W)); dst[j * W + i] = src[sj * R + si]; }
    });
    const file = join(dir, 'paper_wash.png');
    writeImage(wash, { r: 'w0', g: 'w1', b: 'w2' }, file); webp(file);
    textures.room_paper_wash = { file: 'tex/room/paper_wash.webp', srgb: false, channels: { train: 'r', escape: 'g', calc: 'b' } };
  }
  {
    const f = values.get('room_mat_paint').fields.get('paint'), file = join(dir, 'mat_paint.png');
    writeImage(f, { r: 'd0', g: f.layers.has('d1') ? 'd1' : 0, b: f.layers.has('d2') ? 'd2' : 0 }, file);
    webp(file);
    textures.room_mat_paint = { file: 'tex/room/mat_paint.webp', srgb: false, spread: 0.0009, resolution: 2048 };
  }
  const glbFile = join(DATA, 'room.glb'), mb = statSync(glbFile).size / 1e6;
  const info = {
    room_mat: { label: 'Bench mat', text: 'Vegetable-tanned leather, 4 mm, its edge skived thin: darkened and burnished where the work is done, oil soaked in, scratched by tools.', kind: 'leather' },
    room_paper_train: { label: 'The going train, drawn full size', text: 'Great wheel 96 to centre pinion 8, centre wheel 60 to third pinion 8, third wheel 56 to escape pinion 7, escape wheel 30: in plan with the centre distances, and between the plates in elevation.', kind: 'paper', loose: true },
    room_paper_calc: { label: 'The train worked out', text: '96 / 8 = 12: the centre arbor turns once an hour. 60 x 56 / (8 x 7) = 60 escape turns an hour; 30 teeth, 2 beats a tooth: 60 beats a minute. Seconds pendulum L = g / pi^2 = 0.994 m. Motion work 30 : 30 and 6 : 72, 12 : 1.', kind: 'paper', loose: true },
    room_paper_escape: { label: 'The anchor escapement', text: 'The escape wheel of 30 recoil teeth and the anchor whose pallets span 7 1/2 teeth.', kind: 'paper', loose: true },
    room_paper_dial: { label: 'The dial set out', text: 'A 12 inch dial: the chapter ring an inch wide, the numerals set out in pencil and inked from X round to II.', kind: 'paper', loose: true },
    room_lamp_foot: { label: 'Oil lamp', text: 'A brass lamp with a glass font: a flat wick, a knurled winder, a pierced gallery holding the chimney.', kind: 'lamp', group: 'room_lamp' },
    room_lamp_flame: { label: 'Flame', text: 'A flat-wick flame, about 15 mm wide: blue at its root, yellow above.', kind: 'flame' },
    room_lamp_winder: { label: 'Wick winder', text: 'A knurled thumbwheel on a spindle: it raises and lowers the wick.', kind: 'lamp', group: 'room_lamp' },
    room_shelf_jar: { label: 'Bell jar', text: 'A glass bell jar on a turned stand, keeping the dust off a spare wheel.', kind: 'glass' },
    room_shelf_tins: { label: 'Tins', text: 'Japanned tins: oil, pegwood, screws.', kind: 'tins' },
    room_pencil: { label: 'Pencil', text: 'A plain cedar pencil, whittled to a point with a knife.', kind: 'tool', loose: true, mass: 0.005 },
    room_dividers: { label: 'Dividers', text: 'Brass dividers with steel points, for stepping off the teeth and taking centre distances from the drawing.', kind: 'tool', loose: true, mass: 0.04 },
    room_sash: { label: 'The window', text: 'A box sash window, eight panes over eight, of crown glass: waves, seeds and, in one pane, the bullseye from the crown\'s centre.', kind: 'window' },
  };
  writePart('room', {
    models: [{ file: 'room.glb' }, { file: 'room_gallery.glb' }], info, textures,
    room: {
      // what the page may want: the flame's place (and its flicker in web/src/parts/room.js), the dusk's colours (linear)
      flame: L.LAMP_FLAME, window: L.WINDOW, sheets: Object.fromEntries(PAPERS.map(s => [s.name, { c: s.c, rot: s.rot }])),
      dusk: { zenith: [0.012, 0.025, 0.07], upper: [0.04, 0.075, 0.17], horizon: [0.42, 0.24, 0.12], glow: [0.95, 0.42, 0.14], sunDir: L.DUSK.sun },
    },
  }, { graph, nodes: ['room_glb', 'room_gallery_glb'] });
  console.log(`  room.glb ${mb.toFixed(1)} MB; textures: ${Object.keys(textures).length}`);
}

if (process.argv[1]?.endsWith('room.bake.ts')) { await bake(); process.exit(0); }
