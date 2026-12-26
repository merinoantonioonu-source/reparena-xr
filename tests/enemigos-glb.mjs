// Esculpe a los enemigos (pedido del usuario: «dieras más realismo a los enemigos, tanto en aspecto como en movimiento. Ahora parecen
// todos muñecos articulados muy simples»). No crea ninguno: parte de los modelos originales (los que llevaba el juego hasta el commit
// BASE, de Quaternius y KayKit), los alisa, los esculpe (tests/enemigos/), les hornea lo que el sombreador necesita (src/style/hide.ts:
// los huecos, lo saliente, lo fino y de qué es cada cosa), les añade huesos para lo que no se movía y les hace una versión de lejos.
// Uso, desde la raíz:   node tests/enemigos-glb.mjs [nombre…]      (sin nombres, todos; tarda un par de minutos)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { acc, image, mul, original, Out, readGlb, tr, trs } from './enemigos/glb.mjs';
import { Matrix4 } from 'three';
import { armory } from './enemigos/armas.mjs';
import { apart, bundle, simplify, tints, write } from './enemigos/fardo.mjs';
import { KIND, sculpt } from './enemigos/monstruitos.mjs';
import { oriental, paintOriental, TINTS } from './enemigos/oriental.mjs';
import { dye, paint, PAINT } from './enemigos/pinta.mjs';
import { skinTexture } from './enemigos/piel.mjs';
import { flatten } from './enemigos/plano.mjs';
import { fit, MOVES, store } from './enemigos/biblioteca.mjs';
import { gestures } from './enemigos/gestos.mjs';
import { Model } from './enemigos/roce.mjs';
import { machines } from './enemigos/robots-gestos.mjs';
import { destroyer, ripper, soil } from './enemigos/robots.mjs';
import { bakeColor, dress, DRESS, gather, paintDress, resize } from './enemigos/vestir.mjs';

const require = createRequire(import.meta.url), sharp = require('sharp');
const BASE = '3d3f471', DIR = process.env.OUT ?? 'public/models/', want = process.argv.slice(2);
const wanted = (n) => !want.length || want.includes(n);

/** Los huesos nuevos: cada uno, en su sitio (en reposo, con los ejes del modelo) y colgando del suyo. Devuelve el nombre → número. */
function addBones(O, skin, list, ibm) {
  const j = O.j, sk = j.skins[skin], num = {};
  sk.joints.forEach((q, i) => (num[j.nodes[q].name] = i));
  for (const b of list) {
    const p = num[b.parent], P = ibm.slice(16 * p, 16 * p + 16), L = mul(P, tr(...b.at));
    j.nodes.push({ name: b.name, ...trs(L) });
    const id = j.nodes.length - 1, up = j.nodes[sk.joints[p]];
    (up.children ??= []).push(id);
    sk.joints.push(id);
    num[b.name] = sk.joints.length - 1;
    ibm.push(...tr(-b.at[0], -b.at[1], -b.at[2]));
  }
  return num;
}

/** La textura, para mirar de qué color es cada punto (y dónde hay un color parecido a otro, lejos de los bordes de su mancha). */
function sampler(img) {
  const px = (x, y) => (Math.min(img.h - 1, Math.max(0, y)) * img.w + Math.min(img.w - 1, Math.max(0, x))) * 3, at = (i) => [img.d[i], img.d[i + 1], img.d[i + 2]], tex = ([u, v]) => at(px(Math.floor(u * img.w), Math.floor(v * img.h)));
  tex.near = (c) => {
    let best = Infinity, uv = [0.5, 0.5];
    for (let y = 8; y < img.h - 8; y += 4) for (let x = 8; x < img.w - 8; x += 4) {
      let d = 0;
      for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) {
        const t = at(px(x + a, y + b));
        d += (t[0] - c[0]) ** 2 + (t[1] - c[1]) ** 2 + (t[2] - c[2]) ** 2;
      }
      if (d < best) best = d, uv = [(x + 0.5) / img.w, (y + 0.5) / img.h];
    }
    return uv;
  };
  return tex;
}

const sizes = [];
for (const name of Object.keys(KIND)) if (wanted(name)) {
  const path = `public/models/monstruitos/${name}.glb`, G = readGlb(original(BASE, path)), O = new Out(G), j = G.j;
  const mi = j.nodes.findIndex((n) => n.mesh !== undefined && n.skin !== undefined), nd = j.nodes[mi], pr = j.meshes[nd.mesh].primitives[0], a = pr.attributes, img = await flatten(sharp, await image(G, sharp));
  const tex = sampler(img);
  const raw = { P: acc(G, a.POSITION), UV: acc(G, a.TEXCOORD_0), J: acc(G, a.JOINTS_0), W: acc(G, a.WEIGHTS_0), I: acc(G, pr.indices) }, joints = j.skins[nd.skin].joints.map((q) => j.nodes[q].name), ibm = [...acc(G, j.skins[nd.skin].inverseBindMatrices)];
  const S = sculpt(name, raw, tex, joints);
  const horny = new Set(S.m.F.filter((f) => (S.K.rings && S.kindOf.get(f.piece) === 'misc' && f.type === 1) || S.kindOf.get(f.piece) === 'spine').flatMap((f) => f.s));
  S.ringed = (s) => horny.has(s);
  const num = addBones(O, nd.skin, S.bones, ibm), full = bundle(S, num, { size: 1.5 * S.H, paint: (q, N) => paint(name, q, N) }), A = await simplify(full, 6200, 0.012), Z = await simplify(full, 1700, 0.06, false);
  const wings = new Set(Object.keys(num).filter((n) => /^Wing/.test(n)).map((n) => num[n]));
  if (wings.size) apart(Z, wings); // (la de cerca, con sus 6000 triángulos, no se cruza)
  // lo demás, como estaba: huesos, animaciones y la textura (más ligera)
  O.j.skins[nd.skin].inverseBindMatrices = O.put(ibm, 'MAT4', 5126, false, 0);
  for (const an of O.j.animations) for (const s of an.samplers) s.input = O.take(s.input), s.output = O.take(s.output);
  gestures(name, O, G, O.j.skins[nd.skin].joints, S);
  O.j.images = [{ name: j.images[0].name, mimeType: 'image/webp', bufferView: O.view(await sharp(dye(img, PAINT[name].dye).d, { raw: { width: img.w, height: img.h, channels: 3 } }).resize(256).webp({ quality: 90 }).toBuffer()) }];
  O.j.textures = [{ sampler: j.textures[0].sampler, extensions: { EXT_texture_webp: { source: 0 } } }];
  O.j.meshes = [{ name, primitives: [write(O, A, pr.material)] }, { name: `${name}-lejos`, primitives: [write(O, Z, pr.material)] }];
  O.j.materials[pr.material] = { name: 'piel:' + name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }; // (el sombreador sabe de quién es por su nombre)
  O.j.nodes[mi].mesh = 0;
  O.j.nodes[mi].name = 'cerca';
  O.j.nodes.push({ name: 'lejos', mesh: 1, skin: nd.skin });
  const up = O.j.nodes.find((n) => n.children?.includes(mi));
  if (up) up.children.push(O.j.nodes.length - 1);
  else O.j.scenes[0].nodes.push(O.j.nodes.length - 1);
  O.j.extensionsUsed = [...new Set([...(j.extensionsUsed ?? []), 'EXT_texture_webp', 'KHR_mesh_quantization'])];
  O.j.extensionsRequired = ['EXT_texture_webp', 'KHR_mesh_quantization'];
  const out = O.bytes();
  mkdirSync(DIR + 'monstruitos', { recursive: true });
  writeFileSync(DIR + `monstruitos/${name}.glb`, out);
  sizes.push([name, `${raw.I.length / 3} tri → escultura ${full.I.length / 3}, cerca ${A.I.length / 3} (${A.n} v, ±${(A.err * 100).toFixed(1)}), lejos ${Z.I.length / 3} (${Z.n} v, ±${(Z.err * 100).toFixed(1)})`, Math.round(out.length / 1024) + ' KB', S.bones.map((b) => b.name).join(' ')].join('\t'));
}
// Los demás: ya eran personajes enteros; se funden en una malla y se visten (tests/enemigos/vestir.mjs), con sus mismas animaciones.
for (const name of Object.keys(DRESS)) if (wanted(name)) {
  const D = DRESS[name], G = readGlb(original(BASE, 'public/models/' + D.file)), O = new Out(G), j = G.j, img = D.palette ? await D.palette(sharp, (f) => original(BASE, f)) : await image(G, sharp), tex = sampler(img);
  tex.flat = D.flat ?? (() => [0.5, 0.5]);
  const S = gather(G, { k: D.k, tex, parts: D.parts, skip: D.skip, turn: D.turn, weld: D.weld });
  if (D.head) resize(S, G, ...D.head);
  const Q = dress(name, S, tex), up = new Matrix4().makeScale(D.k, D.k, D.k), ibm = S.ibm.flatMap((m) => m.clone().multiply(up).toArray());
  if (!D.tex) Q.base = bakeColor(Q.m, sampler(D.dye ? dye(img, D.dye) : img));
  const before = Q.m.F.length, num = addBones(O, S.skin, Q.bones.map((b) => ({ ...b, at: b.at.map((x) => x / D.k) })), ibm), full = bundle(Q, num, { size: 1.1, paint: (q, N) => paintDress(name, q, N), crease: 58 });
  const A = await simplify(full, D.tris[0], 0.008), Z = await simplify(full, D.tris[1], 0.05, false);
  for (const o of [A, Z]) for (let i = 0; i < o.P.length; i++) o.P[i] /= D.k;
  O.j.skins = [{ ...O.j.skins[S.skin], inverseBindMatrices: O.put(ibm, 'MAT4', 5126, false, 0) }];
  const small = new Map(S.moved ?? []);
  for (const [n, k] of small) if (O.j.nodes[n].translation) O.j.nodes[n].translation = O.j.nodes[n].translation.map((x) => x * k);
  for (const an of O.j.animations ?? []) an.samplers.forEach((s, i) => {
    const ch = an.channels.find((c) => c.sampler === i), k = ch && ch.target.path === 'translation' ? small.get(ch.target.node) : 0;
    s.input = O.take(s.input);
    s.output = k ? O.put(acc(G, s.output).map((x) => x * k), 'VEC3', 5126, false, 0) : O.take(s.output);
  });
  // (con el color en cada punto, su textura es un cuadro blanco; los que cambian de colores en el juego —D.tex—, la suya)
  const px = D.tex ? sharp(dye(img, D.dye).d, { raw: { width: img.w, height: img.h, channels: 3 } }).resize(256) : sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } });
  O.j.images = [{ name, mimeType: 'image/webp', bufferView: O.view(await px.webp({ quality: 92, lossless: !D.tex }).toBuffer()) }];
  O.j.samplers = [{ magFilter: 9729, minFilter: 9987 }];
  O.j.textures = [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }];
  O.j.materials = [{ name: 'piel:' + name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }];
  // (fuera las mallas de antes: cuelgan las dos nuevas, de cerca y de lejos)
  const gone = new Set(O.j.nodes.map((n, i) => (n.mesh !== undefined ? i : -1)).filter((i) => i >= 0));
  for (const i of gone) delete O.j.nodes[i].mesh, delete O.j.nodes[i].skin;
  for (const n of O.j.nodes) if (n.children) {
    n.children = n.children.filter((c) => !gone.has(c) || O.j.nodes[c].children?.length);
    if (!n.children.length) delete n.children;
  }
  O.j.meshes = [{ name, primitives: [write(O, A, 0, !D.tex)] }, { name: `${name}-lejos`, primitives: [write(O, Z, 0, !D.tex)] }];
  O.j.nodes.push({ name: 'cerca', mesh: 0, skin: 0 }, { name: 'lejos', mesh: 1, skin: 0 });
  O.j.scenes[0].nodes = [...O.j.scenes[0].nodes.filter((c) => !gone.has(c)), O.j.nodes.length - 2, O.j.nodes.length - 1];
  O.j.extensionsUsed = [...new Set([...(j.extensionsUsed ?? []), 'EXT_texture_webp', 'KHR_mesh_quantization'])];
  O.j.extensionsRequired = ['EXT_texture_webp', 'KHR_mesh_quantization'];
  // (y sus otros colores, con el mismo tinte y a la mitad de tamaño)
  if (D.tex) for (let i = 1; i <= 3; i++) {
    const f = `tex/${D.art}_color${i}.jpg`, r = await sharp(original(BASE, 'public/models/' + f)).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width, height } = r.info;
    mkdirSync(DIR + 'tex', { recursive: true });
    writeFileSync(DIR + f, await sharp(dye({ d: r.data, w: width, h: height }, D.dye).d, { raw: { width, height, channels: 3 } }).resize(512).jpeg({ quality: 88 }).toBuffer());
  }
  if (MOVES[name]) store(O, fit(new Model(O.bytes()), readGlb(original(BASE, 'public/models/anims.glb')), MOVES[name])); // (los de la biblioteca, a su medida)
  const out = O.bytes(), to = DIR + D.file;
  mkdirSync(to.slice(0, to.lastIndexOf('/')), { recursive: true });
  writeFileSync(to, out);
  sizes.push([name, `${before} tri → cerca ${A.I.length / 3} (${A.n} v, ±${(A.err * 1000).toFixed(1)} mm), lejos ${Z.I.length / 3} (${Z.n} v, ±${(Z.err * 1000).toFixed(1)} mm)`, Math.round(out.length / 1024) + ' KB', Q.bones.map((b) => b.name).join(' ')].join('\t'));
}
// Las armas que lanzan los robots de Arcos (tests/enemigos/armas.mjs; las usa src/modes/arcs/blade-look.ts): el sable del Capitán, la espada
// del tiburón y el ancla de la isla, forjadas con su mismo contorno. En cada nodo, dónde se agarran (`grip`)
if (wanted('armas')) {
  const O = new Out({ j: { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{ name: 'piel:arma', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }] }, bin: Buffer.alloc(0) }), said = [];
  for (const { name, S, grip } of armory()) {
    const full = bundle(S, { arma: 0 }, { size: 0.42, floor: null, crease: 38, keep: [], paint: () => {} }), A = await simplify(full, 1500, 0.0009, false);
    O.j.nodes.push({ name, mesh: O.j.meshes.length, extras: { grip: grip.map((x) => Math.round(x * 1e4) / 1e4) } });
    O.j.scenes[0].nodes.push(O.j.nodes.length - 1);
    O.j.meshes.push({ name, primitives: [write(O, A, 0, true, false)] });
    said.push(`${name} ${full.I.length / 3} tri → ${A.I.length / 3} (${A.n} v, ±${(A.err * 1000).toFixed(1)} mm)`);
  }
  O.j.images = [{ name: 'blanco', mimeType: 'image/webp', bufferView: O.view(await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).webp({ lossless: true }).toBuffer()) }];
  O.j.samplers = [{ magFilter: 9729, minFilter: 9987 }];
  O.j.textures = [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }];
  O.j.extensionsUsed = O.j.extensionsRequired = ['EXT_texture_webp', 'KHR_mesh_quantization'];
  const out = O.bytes();
  mkdirSync(DIR + 'piratas', { recursive: true });
  writeFileSync(DIR + 'piratas/armas.glb', out);
  sizes.push(['armas', said.join(', '), Math.round(out.length / 1024) + ' KB'].join('\t'));
}
// El dragón oriental: no parte de ningún modelo (tests/enemigos/oriental.mjs). Dos juegos de colores en la misma malla: verde jade y, para
// el jefe, rojo y oro (`_ROJO`)
if (wanted('oriental')) {
  const S = oriental(), F = oriental(true), num = {}, ibm = [], nodes = [{ name: 'oriental', children: [] }];
  S.bones.forEach((b, i) => {
    const up = b.parent ? S.bones[num[b.parent]].at : [0, 0, 0];
    num[b.name] = i;
    nodes.push({ name: b.name, translation: b.at.map((x, c) => x - up[c]) });
    (nodes[b.parent ? num[b.parent] + 1 : 0].children ??= []).push(i + 1);
    ibm.push(...tr(-b.at[0], -b.at[1], -b.at[2]));
  });
  nodes[0].children.push(nodes.length, nodes.length + 1);
  nodes.push({ name: 'cerca', mesh: 0, skin: 0 }, { name: 'lejos', mesh: 1, skin: 0 });
  const O = new Out({ j: { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes: [], materials: [{ name: 'piel:oriental', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } }] }, bin: Buffer.alloc(0) });
  const make = (Q, keep) => {
    const o = bundle(Q, num, { size: 1.1, floor: null, paint: (q, N) => paintOriental(q, N, TINTS.jade), ...(keep ? { keep } : {}) });
    paintOriental(Q, Q.m.normals(), TINTS.rojo);
    o.X = tints(Q.m, o);
    return o;
  }, full = make(S), A = await simplify(full, 10000, 0.03), Z = await simplify(make(F, ['eye', 'lid', 'lidtop', 'whisk', 'horn', 'tooth', 'claw']), 4800, 0.1);
  O.j.skins = [{ joints: S.bones.map((_, i) => i + 1), inverseBindMatrices: O.put(ibm, 'MAT4', 5126, false, 0) }];
  O.j.images = [{ name: 'blanco', mimeType: 'image/webp', bufferView: O.view(await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).webp({ lossless: true }).toBuffer()) }];
  O.j.samplers = [{ magFilter: 9729, minFilter: 9987 }];
  O.j.textures = [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }];
  O.j.meshes = [{ name: 'oriental', primitives: [write(O, A, 0, true)] }, { name: 'oriental-lejos', primitives: [write(O, Z, 0, true)] }];
  O.j.extensionsUsed = O.j.extensionsRequired = ['EXT_texture_webp', 'KHR_mesh_quantization'];
  const out = O.bytes();
  mkdirSync(DIR + 'monstruitos', { recursive: true });
  writeFileSync(DIR + 'monstruitos/oriental.glb', out);
  sizes.push(['oriental', `escultura ${full.I.length / 3}, cerca ${A.I.length / 3} (${A.n} v, ±${(A.err * 100).toFixed(1)}), lejos ${Z.I.length / 3} (${Z.n} v, ±${(Z.err * 100).toFixed(1)})`, Math.round(out.length / 1024) + ' KB', S.bones.length + ' huesos'].join('\t'));
}
// Los robots (tests/enemigos/robots.mjs): como el dragón oriental, sin modelo de partida; en el archivo, además, sus luces (`halo`) y sus gestos
for (const [name, make] of [['segador', ripper], ['destructor', (far) => destroyer(false, far)], ['coloso', (far) => destroyer(true, far)]]) if (wanted(name)) {
  const S = make(), F = make(true), num = {}, ibm = [], nodes = [{ name, children: [] }];
  for (const q of [S, F]) q.sheet = true, soil(q, name);
  S.bones.forEach((b, i) => {
    num[b.name] = i;
    nodes.push({ name: b.name, translation: b.off });
    (nodes[b.parent ? num[b.parent] + 1 : 0].children ??= []).push(i + 1);
    ibm.push(...tr(-b.at[0], -b.at[1], -b.at[2]));
  });
  nodes[0].children.push(nodes.length, nodes.length + 1, nodes.length + 2);
  nodes.push({ name: 'cerca', mesh: 0, skin: 0 }, { name: 'lejos', mesh: 1, skin: 0 }, { name: 'halo', mesh: 2, skin: 0 });
  const O = new Out({ j: { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes: [] }, bin: Buffer.alloc(0) });
  const [full, low] = [S, F].map((q) => bundle(q, num, { size: 1.1, floor: null, crease: 50, keep: ['lamp'], paint: () => {} })), A = await simplify(full, 7000, 0.006), Z = await simplify(low, 1700, 0.03, false);
  O.j.skins = [{ joints: S.bones.map((_, i) => i + 1), inverseBindMatrices: O.put(ibm, 'MAT4', 5126, false, 0) }];
  // las luces: tres planos cruzados en cada una, con un resplandor redondo
  const H = { P: [], U: [], C: [], J: [], W: [], I: [] };
  for (const { bone, size, color } of S.lit) for (const [u, v] of [[[1, 0, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1]]]) {
    const n = H.P.length / 3, at = S.at[bone];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) H.P.push(...at.map((c, q) => c + (size / 2) * (u[q] * x + v[q] * y))), H.U.push((x + 1) / 2, (1 - y) / 2), H.C.push(...color, 1), H.J.push(num[bone], 0, 0, 0), H.W.push(1, 0, 0, 0);
    H.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const N = 64, px = Buffer.alloc(N * N * 4, 255);
  for (let i = 0; i < N * N; i++) {
    const r = Math.hypot(((i % N) + 0.5) / N - 0.5, (Math.floor(i / N) + 0.5) / N - 0.5) * 2, k = Math.max(0, 1 - r);
    px[4 * i + 3] = 255 * Math.min(1, 0.16 * k + 0.5 * k ** 3 + 0.5 * k ** 9);
  }
  O.j.images = [
    { name: 'blanco', mimeType: 'image/webp', bufferView: O.view(await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).webp({ lossless: true }).toBuffer()) },
    { name: 'halo', mimeType: 'image/webp', bufferView: O.view(await sharp(px, { raw: { width: N, height: N, channels: 4 } }).webp({ lossless: true }).toBuffer()) },
  ];
  O.j.samplers = [{ magFilter: 9729, minFilter: 9987 }];
  O.j.textures = [0, 1].map((source) => ({ sampler: 0, extensions: { EXT_texture_webp: { source } } }));
  O.j.materials = [
    { name: 'piel:' + name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } },
    { name: 'halo', pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0, roughnessFactor: 1 }, alphaMode: 'BLEND', doubleSided: true, extensions: { KHR_materials_unlit: {} } },
  ];
  O.j.meshes = [{ name, primitives: [write(O, A, 0, true)] }, { name: `${name}-lejos`, primitives: [write(O, Z, 0, true)] }, { name: 'halo', primitives: [{ attributes: { POSITION: O.put(H.P, 'VEC3', 5126), TEXCOORD_0: O.put(H.U, 'VEC2', 5126), COLOR_0: O.put(H.C, 'VEC4', 5123, true), JOINTS_0: O.put(H.J, 'VEC4', 5121), WEIGHTS_0: O.put(H.W, 'VEC4', 5121, true) }, indices: O.index(H.I, H.P.length / 3), material: 1 }] }];
  O.j.extensionsRequired = ['EXT_texture_webp', 'KHR_mesh_quantization'];
  O.j.extensionsUsed = [...O.j.extensionsRequired, 'KHR_materials_unlit'];
  store(O, machines(name, S));
  const out = O.bytes();
  mkdirSync(DIR + 'robots', { recursive: true });
  writeFileSync(DIR + `robots/${name}.glb`, out);
  sizes.push([name, `cerca ${full.I.length / 3} tri → ${A.I.length / 3} (${A.n} v, ±${(A.err * 1000).toFixed(1)} mm), lejos ${low.I.length / 3} → ${Z.I.length / 3} (${Z.n} v, ±${(Z.err * 1000).toFixed(1)} mm)`, Math.round(out.length / 1024) + ' KB', S.bones.length + ' huesos'].join('\t'));
}
if (wanted('piel')) {
  mkdirSync(DIR + 'tex', { recursive: true });
  writeFileSync(DIR + 'tex/piel.webp', await sharp(skinTexture(512), { raw: { width: 512, height: 512, channels: 3 } }).webp({ quality: 88 }).toBuffer());
}
console.log(sizes.join('\n'));
