// Las frutas del juego (public/models/frutas.glb y su textura de detalle, public/models/tex/fruta.webp), esculpidas aquí: las diez de siempre,
// de verdad y sin polígonos (pedido del usuario). Cada una es un nodo con su nombre —de una sola pieza: un dibujo— y, colgando de él,
// `lejos`, la misma con muchos menos triángulos. Sin texturas propias: su color va en los vértices y lo fino lo pinta src/style/fruit-skin.ts.
// Uso: node tests/frutas-glb.mjs [carpeta de salida] [fruta…]   (sin frutas, todas y a public/models)
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { Out } from './enemigos/glb.mjs';
import { Fruta } from './frutas/forma.mjs';
import { FRUTAS } from './frutas/frutas.mjs';
import { texture } from './frutas/textura.mjs';

if (!isMainThread) {
  // (cada fruta, en su hilo: hornear los huecos es lo que tarda; la de lejos se esculpe aparte, con menos en las hojas)
  const one = async (far) => {
    const F = new Fruta(far), k = FRUTAS[workerData.name](F);
    return F.rest().pack(far ? k.far : k.near, far ? 0.03 : (k.err ?? 0.0012), k.w, k.deep);
  }, a = await one(false), b = await one(true);
  parentPort.postMessage({ a, b });
} else {
  const [dir = 'public/models', ...want] = process.argv.slice(2), names = want.length ? want : Object.keys(FRUTAS);
  const got = await Promise.all(names.map((name) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { name } }); w.on('message', (m) => ok({ name, ...m })); w.on('error', no); })));
  const O = new Out({ j: { asset: { version: '2.0', generator: 'reparena-xr tests/frutas-glb.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{ name: 'fruta', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.55 } }] }, bin: Buffer.alloc(0) });
  for (const { name, a, b } of got) {
    const mesh = (q, n) => {
      const attributes = { POSITION: O.put(q.P, 'VEC3', 5126), NORMAL: O.put(q.N, 'VEC3', 5120, true), COLOR_0: O.put(q.C, 'VEC4', 5121, true), _HIDE: O.put(q.H, 'VEC4', 5121, true), _BODY: O.put(q.X, 'VEC4', 5122, true), _OUTN: O.put(q.O, 'VEC3', 5120, true) };
      O.j.meshes.push({ name: n, primitives: [{ attributes, indices: O.index(q.I, q.n), material: 0 }] });
      return O.j.meshes.length - 1;
    };
    const far = O.j.nodes.push({ name: 'lejos', mesh: mesh(b, `${name}-lejos`) }) - 1;
    O.j.scenes[0].nodes.push(O.j.nodes.push({ name, mesh: mesh(a, name), children: [far] }) - 1);
    const box = [0, 1, 2].map((c) => { let lo = 9, hi = -9; for (let i = c; i < a.P.length; i += 3) lo = Math.min(lo, a.P[i]), hi = Math.max(hi, a.P[i]); return [lo, hi]; });
    console.log(`${name}: ${a.I.length / 3} triángulos (cuerpos: de ${a.dense} a ${a.body}, error ${a.err.toFixed(4)}), ${a.n} vértices · lejos ${b.I.length / 3} (${b.err.toFixed(4)}) · caja [${[...box.map((v) => v[0]), ...box.map((v) => v[1])].map((v) => +v.toFixed(4)).join(', ')}]`);
  }
  const bytes = O.bytes();
  writeFileSync(path.join(dir, 'frutas.glb'), bytes);
  const tex = await sharp(texture(512), { raw: { width: 512, height: 512, channels: 3 } }).webp({ quality: 88 }).toBuffer();
  writeFileSync(path.join(dir, 'tex/fruta.webp'), tex);
  console.log(`${path.join(dir, 'frutas.glb')}: ${(bytes.length / 1024).toFixed(0)} KB · fruta.webp: ${(tex.length / 1024).toFixed(0)} KB`);
}
