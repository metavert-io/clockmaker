// The movement's and the dial's materials: the movement's brass and steel, the dial's enamel, glass.
//   brass        turned and lapped brass: polished, a fine grain of lap marks along the uv, a clockmaker's fingerprints
//                here and there (ridges about half a millimetre apart, a film that dulls the polish), patina darkening
//                the recesses (_ao) toward brown, and a little lacquer warmth
//   brass_cast   cast brass (spandrels, the bob): rougher, its relief rubbed bright, its hollows dark
//   gilt         gilding (fire-gilt mounts): warmer, softer than brass
//   steel        polished steel arbors and pinions: bright, a whisper of turning marks
//   steel_blued  hands and screws, blued in the fire: a deep blue film (thin-film iridescence) over polished steel
//   enamel       the chapter ring and name boss: glossy white enamel with fine crazing; its ink from the dial's paint atlas
//   glass        clear glass (the hood door, the lenticle): thin, reflective
//   lacquer_black blackened steel (the crutch's slot, the hands' bosses)
export default function (M) {
  const tslOf = ctx => ctx.TSL;

  // fingerprints: in the part's own space, a few prints a part (cells 3 cm across, one in five holds a print); each a whorl of
  // ridges 0.45 mm apart in an oval about 12 x 16 mm, fading at its edge. Returns 0..1 (ridge film) TSL float.
  function prints(T, p, seed) {
    const { vec3, floor, fract, hash, length, sin, smoothstep, mx_noise_float, float, vec2, dot, abs } = T;
    const cell = 0.03, q = p.div(cell), c = floor(q), f = fract(q);
    const h = hash(dot(c, vec3(17.31, 9.13, 5.71)).add(seed));
    const has = h.lessThan(0.14).select(float(1), float(0));
    const ctr = vec3(hash(h.mul(31.7)), hash(h.mul(47.3)), hash(h.mul(13.9))).mul(0.5).add(0.25);
    const d = f.sub(ctr).mul(cell);
    // an oval in the plane most facing: use the two largest components' distance
    const r = length(d.mul(vec3(1.0, 0.8, 1.0)));
    const warp = mx_noise_float(p.mul(900.0)).mul(0.00012);
    const ridge = sin(r.add(warp).mul(2 * Math.PI / 0.00045)).mul(0.5).add(0.5);
    const edge = smoothstep(0.0075, 0.0035, r);
    return has.mul(edge).mul(ridge.mul(0.7).add(0.3)).mul(abs(mx_noise_float(p.mul(160.0))).mul(0.6).add(0.4));
  }

  M.add('brass', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, uv, vec3, float, mix, mx_noise_float, positionLocal, smoothstep, clamp } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const ao = attribute('_ao', 'float');
    const p = positionLocal;
    // lap marks: fine streaks along u (the unwrap's charts run along the parts' faces)
    const lap = mx_noise_float(vec3(uv().x.mul(9000.0), uv().y.mul(60.0), 1.3)).mul(0.5).add(0.5);
    const fp = prints(T, p, float(0.37));
    const pat = smoothstep(0.75, 0.2, ao).mul(0.55);                     // patina in the recesses
    const blot = mx_noise_float(p.mul(55.0)).mul(0.5).add(0.5);           // tarnish that comes and goes over a part
    const base = vec3(0.80, 0.585, 0.24);
    const tarnish = vec3(0.42, 0.30, 0.14);
    m.colorNode = mix(base, tarnish, clamp(pat.add(blot.mul(0.08)).add(fp.mul(0.06)), 0, 1)).mul(mix(1.0, 0.94, lap));
    m.roughnessNode = clamp(float(0.2).add(lap.mul(0.06)).add(fp.mul(0.1)).add(pat.mul(0.2)).add(blot.mul(0.04)), 0.05, 0.6);
    m.clearcoatNode = float(0.25); m.clearcoatRoughnessNode = float(0.12);   // the old lacquer
    m.aoNode = ao;
    return m;
  });

  // the dial plate: polished brass, its centre matted (a granular finish punched all over) inside the chapter ring
  M.add('dial_brass', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mix, mx_noise_float, positionLocal, smoothstep, length, clamp, mx_worley_noise_float } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const p = positionLocal, r = length(p.xy), ao = attribute('_ao', 'float');
    const matted = smoothstep(0.0935, 0.0925, r);
    const patD = smoothstep(0.7, 0.2, ao).mul(0.3);
    const grain = mx_worley_noise_float(p.mul(9000.0)), fine = mx_noise_float(p.mul(30000.0)).mul(0.5).add(0.5);
    const pat = smoothstep(0.8, 0.3, ao).mul(0.6);
    m.colorNode = mix(vec3(0.80, 0.585, 0.24), vec3(0.45, 0.32, 0.14), patD).mul(mix(1.0, mix(0.82, 1.0, grain), matted));
    m.roughnessNode = clamp(mix(float(0.3).add(fine.mul(0.06)), float(0.48).add(grain.mul(0.18)), matted).add(pat.mul(0.15)), 0.05, 0.8);   // (the plate lightly frosted, the centre matted)
    m.clearcoatNode = float(0.3); m.clearcoatRoughnessNode = float(0.1);
    m.aoNode = ao;
    return m;
  });

  // bell metal (tin bronze, about four parts copper to one of tin): darker and redder than brass, turned bright on its lip
  M.add('bell', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mix, mx_noise_float, positionLocal, smoothstep } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const ao = attribute('_ao', 'float'), n = mx_noise_float(positionLocal.mul(400.0)).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.34, 0.22, 0.13), vec3(0.72, 0.5, 0.3), smoothstep(0.4, 0.95, ao).mul(0.7).add(n.mul(0.2)));
    m.roughnessNode = mix(float(0.42), float(0.22), smoothstep(0.5, 0.95, ao));
    m.aoNode = ao;
    return m;
  });

  // the plates: brass grained in straight lines (a block of stone drawn along it), so they glow under the lamp rather than
  // mirror it; the grain's streaks run along the plate in the part's own x
  M.add('brass_plate', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mix, mx_noise_float, positionLocal, smoothstep, clamp } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const ao = attribute('_ao', 'float'), p = positionLocal;
    const grain = mx_noise_float(vec3(p.x.mul(60.0), p.y.mul(5200.0), p.z.mul(5200.0))).mul(0.5).add(0.5);
    const fp = prints(T, p, float(0.53)), pat = smoothstep(0.75, 0.2, ao).mul(0.5), blot = mx_noise_float(p.mul(40.0)).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.80, 0.585, 0.24), vec3(0.42, 0.30, 0.14), clamp(pat.add(blot.mul(0.08)).add(fp.mul(0.05)), 0, 1)).mul(mix(0.93, 1.03, grain));
    m.roughnessNode = clamp(float(0.3).add(grain.mul(0.1)).add(fp.mul(0.08)).add(pat.mul(0.15)), 0.1, 0.7);
    m.clearcoatNode = float(0.15); m.clearcoatRoughnessNode = float(0.2);
    m.aoNode = ao;
    return m;
  });

  M.add('brass_cast', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mix, mx_noise_float, positionLocal, smoothstep, clamp } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const ao = attribute('_ao', 'float'), p = positionLocal;
    const grain = mx_noise_float(p.mul(2200.0)).mul(0.5).add(0.5);
    const rubbed = smoothstep(0.55, 0.95, ao);                            // the relief's tops rubbed bright, the hollows dark
    m.colorNode = mix(vec3(0.30, 0.20, 0.08), vec3(0.82, 0.60, 0.26), rubbed).mul(mix(0.9, 1.05, grain));
    m.roughnessNode = clamp(mix(float(0.62), float(0.24), rubbed).add(grain.mul(0.08)), 0.1, 0.8);
    m.aoNode = ao;
    return m;
  });

  M.add('gilt', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mix, mx_noise_float, positionLocal, smoothstep } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const ao = attribute('_ao', 'float');
    const n = mx_noise_float(positionLocal.mul(700.0)).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.45, 0.30, 0.10), vec3(0.95, 0.72, 0.33), smoothstep(0.4, 0.95, ao)).mul(mix(0.92, 1.04, n));
    m.roughnessNode = mix(float(0.5), float(0.28), smoothstep(0.5, 0.95, ao));
    m.aoNode = ao;
    return m;
  });

  M.add('steel', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, uv, vec3, float, mx_noise_float, clamp, positionLocal } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    const turn = mx_noise_float(vec3(uv().x.mul(40.0), uv().y.mul(12000.0), 2.1)).mul(0.5).add(0.5);
    const fp = prints(T, positionLocal, float(0.71));
    m.colorNode = vec3(0.62, 0.62, 0.63).mul(float(1).sub(fp.mul(0.08)));
    m.roughnessNode = clamp(float(0.08).add(turn.mul(0.05)).add(fp.mul(0.18)), 0.04, 0.5);
    m.aoNode = attribute('_ao', 'float');
    return m;
  });

  M.add('steel_blued', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, vec3, float, mx_noise_float, positionLocal, mix, clamp } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1 });
    // the oxide film's colour (about 300 nm: royal blue, toward purple where thinner, teal where thicker)
    const t = mx_noise_float(positionLocal.mul(180.0)).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.10, 0.07, 0.30), vec3(0.05, 0.16, 0.42), t);
    m.roughnessNode = clamp(float(0.14).add(t.mul(0.05)), 0.05, 0.4);
    m.iridescenceNode = float(0.6); m.iridescenceIORNode = float(1.9); m.iridescenceThicknessNode = float(320);
    m.aoNode = attribute('_ao', 'float');
    return m;
  });

  M.add('lacquer_black', ctx => {
    const { THREE } = ctx;
    const m = new THREE.MeshPhysicalNodeMaterial({ color: new THREE.Color(0.012, 0.012, 0.014), roughness: 0.35, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    m.aoNode = ctx.TSL.attribute('_ao', 'float');
    return m;
  });

  // enamel: white with a warm tint, a fine net of crazing, and the dial's paint (tex/dial/paint.png: r black numerals and
  // ring lines, g the red minute numbers, from clockwork:paint as signed distances, drawn crisp at any zoom)
  M.add('enamel', ctx => {
    const T = tslOf(ctx), { THREE } = ctx;
    const { attribute, uv, vec3, float, mix, smoothstep, fwidth, texture, positionLocal, max, clamp } = T;
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 });
    const paint = ctx.paint ?? null;
    const p = positionLocal;
    const F = T.mx_worley_noise_vec2(p.mul(240.0)), craze = smoothstep(0.035, 0.0, F.y.sub(F.x)).mul(0.12);   // crazing: fine cracks along the cells' borders
    const base = vec3(0.86, 0.85, 0.80);
    let col = base, rough = float(0.06);
    if (paint) {
      const s = texture(paint, uv());
      const spread = float(ctx.paintSpread ?? 0.0006);
      // ink: d = (0.5 - v) * spread metres; coverage over a pixel's worth of distance
      const ink = (v) => { const d = float(0.5).sub(v).mul(spread), w = max(fwidth(d), 1e-7); return smoothstep(w, w.negate(), d); };
      const black = ink(s.r), red = ink(s.g);
      col = mix(mix(base, vec3(0.012, 0.011, 0.012), black), vec3(0.32, 0.03, 0.02), red);
      rough = mix(rough, float(0.22), max(black, red));
    }
    m.colorNode = col.mul(float(1).sub(craze));
    m.roughnessNode = clamp(rough, 0.02, 0.6);
    m.aoNode = attribute('_ao', 'float');
    return m;
  });

  M.add('glass', ctx => {
    const { THREE } = ctx;
    const m = new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.002, ior: 1.52, transparent: true });
    m.envMapIntensity = 1.0;
    return m;
  });
}
