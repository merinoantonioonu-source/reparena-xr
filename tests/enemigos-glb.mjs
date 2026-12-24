// Esculpe a los enemigos (pedido del usuario: «dieras más realismo a los enemigos, tanto en aspecto como en movimiento. Ahora parecen
// todos muñecos articulados muy simples»). No crea ninguno: parte de los modelos originales (los que llevaba el juego hasta el commit
// BASE, de Quaternius y KayKit), los alisa, los esculpe (tests/enemigos/), les hornea lo que el sombreador necesita (src/style/hide.ts:
// los huecos, lo saliente, lo fino y de qué es cada cosa), les añade huesos para lo que no se movía y les hace una versión de lejos.
// Uso, desde la raíz:   node tests/enemigos-glb.mjs [nombre…]      (sin nombres, todos; tarda un par de minutos)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { acc, image, mul, original, Out, readGlb, tr, trs } from './enemigos/glb.mjs';
import { bundle, simplify, write } from './enemigos/fardo.mjs';
import { KIND, sculpt } from './enemigos/monstruitos.mjs';
import { dye, paint, PAINT } from './enemigos/pinta.mjs';
import { skinTexture } from './enemigos/piel.mjs';
import { flatten } from './enemigos/plano.mjs';
import { gestures } from './enemigos/gestos.mjs';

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
if (wanted('piel')) {
  mkdirSync(DIR + 'tex', { recursive: true });
  writeFileSync(DIR + 'tex/piel.webp', await sharp(skinTexture(512), { raw: { width: 512, height: 512, channels: 3 } }).webp({ quality: 88 }).toBuffer());
}
console.log(sizes.join('\n'));
