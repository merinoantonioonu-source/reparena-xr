// Los modelos del juego (enemigos, fruta, árboles…) en holograma: se cargan de public/models, se ponen en un gesto suyo y se congelan
// como una malla quieta. Su color de verdad se pasa a tonos de un solo color (naranja, los enemigos; turquesa, el mundo) por lo claro que es.
import { AnimationMixer, Box3, Color, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { piece } from './foto.mjs';

const gl = new GLTFLoader(), files = new Map(), done = new Map();
const TONO = { foe: ['#3a0803', '#c23a10', '#ffb45a'], foe2: ['#3a0318', '#c81a5a', '#ff9ac4'], mundo: ['#062a3c', '#1f7f94', '#a4f6f0'], hoja: ['#07302c', '#219a74', '#a8ffd0'], fruta: ['#6a1408', '#ff5a3a', '#ffd9a0'] };
const lin = (h) => new Color(h).toArray();
const tone = (T, k) => { const [a, b, c] = T, m = k < 0.5 ? k * 2 : k * 2 - 1, p = k < 0.5 ? a : b, q = k < 0.5 ? b : c; return p.map((v, i) => v + (q[i] - v) * m); };
/** Los colores de una textura (en un lienzo, para leerlos). */
function reader(map) {
  const im = map?.image;
  if (!im) return null;
  const w = Math.min(512, im.width), h = Math.min(512, im.height), c = document.createElement('canvas'), x = ((c.width = w), (c.height = h), c.getContext('2d', { willReadFrequently: true }));
  x.drawImage(im, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, wrap = (v) => v - Math.floor(v);
  return (u, v) => { const i = (Math.min(h - 1, Math.floor(wrap(map.flipY ? 1 - v : v) * h)) * w + Math.min(w - 1, Math.floor(wrap(u) * w))) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; };
}
/**
 * Un modelo quieto: { items, h, w }, con los pies en y = 0, centrado y mirando a +z. `o`: clip, t (el gesto y su segundo), h (lo alto que
 * se quiere, m; o `w`, lo ancho), tono, only (qué nodos: una expresión), turn (grados que hay que girarlo para que mire a +z), eye (expresión de los materiales que brillan).
 */
export async function model(file, o = {}) {
  const key = file + JSON.stringify({ ...o, only: String(o.only), eye: String(o.eye) });
  if (done.has(key)) return done.get(key);
  if (!files.has(file)) files.set(file, gl.loadAsync('/public/models/' + file + '.glb'));
  const g = await files.get(file), m = g.scene, v = new Vector3(), box = new Box3(), T = TONO[o.tono ?? 'foe'].map(lin), parts = [], col = new Color();
  if (o.clip) { const c = g.animations.find((a) => a.name === o.clip); if (!c) throw new Error(file + ' sin ' + o.clip + ': ' + g.animations.map((a) => a.name).join(', ')); const mix = new AnimationMixer(m); mix.clipAction(c).play(); mix.update(o.t ?? 0); m.updateMatrixWorld(true); }
  else m.updateMatrixWorld(true);
  m.traverse((q) => {
    if (!q.isMesh || q.userData.isOutline) return;
    if (o.only) { let hit = false; for (let p = q; p; p = p.parent) if (o.only.test(p.name)) hit = true; if (!hit) return; }
    for (let p = q; p; p = p.parent) if ((o.not ?? /^lejos|^halo$/).test(p.name)) return; // (cada modelo trae su versión de lejos —en las frutas, una por fruta: lejos, lejos_1…— y los enemigos, el halo de los ojos: fuera)
    q.skeleton?.update();
    const P = q.geometry.attributes.position, uv = q.geometry.attributes.uv, C = q.geometry.attributes.color, n = P.count, pos = new Float32Array(n * 3), lum = new Float32Array(n), mats = [].concat(q.material), mat = mats[0], read = reader(mat.map ?? mat.emissiveMap), burn = reader(mat.emissiveMap), hot = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      if (q.isSkinnedMesh) q.applyBoneTransform(i, v);
      v.applyMatrix4(q.matrixWorld).toArray(pos, i * 3);
      box.expandByPoint(v);
      col.copy(mat.color ?? new Color(1, 1, 1));
      if (C) col.multiply(new Color().fromBufferAttribute(C, i));
      let [r, gr, b] = col.clone().convertLinearToSRGB().toArray();
      if (read && uv) { const t = read(uv.getX(i), uv.getY(i)); r *= t[0]; gr *= t[1]; b *= t[2]; }
      lum[i] = 0.3 * r + 0.55 * gr + 0.15 * b;
      if (burn && uv) { const t = burn(uv.getX(i), uv.getY(i)); hot[i] = Math.max(t[0], t[1], t[2]); }
    }
    const idx = q.geometry.index ? Uint32Array.from(q.geometry.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
    parts.push({ pos, lum, hot, idx, eye: (o.eye ?? /eye|ojo|glow|luz|light/i).test(mat.name) });
  });
  if (!parts.length) throw new Error(file + ': nada con ' + o.only + ' (' + m.children.map((c) => c.name).slice(0, 40).join(', ') + ')');
  // el claro y el oscuro, estirados: que se vean sus detalles aunque el modelo sea casi todo de un tono
  const all = parts.flatMap((p) => Array.from(p.lum)).sort((a, b) => a - b), lo = all[Math.floor(all.length * 0.04)], hi = Math.max(lo + 0.12, all[Math.floor(all.length * 0.97)]);
  const S = box.getSize(new Vector3()), k = o.h ? o.h / S.y : o.w ? o.w / Math.max(S.x, S.z) : 1, c = box.getCenter(new Vector3()), a = ((o.turn ?? 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), id = piece(o.tono === undefined || o.tono.startsWith('foe') ? 'enemigo' : 'roca'), eye = piece('ojo');
  const items = parts.map((p) => {
    const n = p.lum.length, pos = new Float32Array(n * 3), glow = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = (p.pos[i * 3] - c.x) * k, y = (p.pos[i * 3 + 1] - box.min.y) * k, z = (p.pos[i * 3 + 2] - c.z) * k;
      pos[i * 3] = x * ca + z * sa; pos[i * 3 + 1] = y; pos[i * 3 + 2] = -x * sa + z * ca;
      const L = Math.min(1, Math.max(0, (p.lum[i] - lo) / (hi - lo)));
      if (p.hot[i] > 0.45) glow.set([1, 0.78, 0.3, 0.95], i * 4); // (los ojos y lo que arde)
      else glow.set([...tone(T, 0.12 + 0.8 * L), p.eye ? 0 : -0.94], i * 4);
    }
    return { pos, idx: p.idx, id: p.eye ? eye : id, glow };
  });
  const out = { items, h: S.y * k, w: S.x * k, d: S.z * k };
  done.set(key, out);
  return out;
}
/** Una copia del modelo, movida con una matriz (para ponerlo varias veces). */
export const place = (M, m, move) => M.items.map((it) => move({ ...it, mesh: undefined, pos: it.pos.slice(), nor: new Float32Array(it.pos.length) }, m)).map((it) => ({ ...it, nor: undefined }));
