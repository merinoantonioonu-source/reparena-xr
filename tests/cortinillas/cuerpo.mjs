// La figura de las cortinillas (tests/cortinillas/atleta.bin): un cuerpo de MakeHuman (CC0) con camiseta, pantalón corto, calcetines,
// zapatillas y pelo corto, listo para ponerlo en cualquier postura (pose.mjs). Solo hace falta para rehacer la figura; los dibujos se
// hacen con el archivo ya guardado (tests/cortinillas-xr.mjs).
// Uso: node tests/cortinillas/cuerpo.mjs <carpeta assets de ara3d-data>   (npm pack ara3d-data: los datos de MakeHuman, CC0)
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import path from 'node:path';
import { hairLine } from './atleta.mjs';

const A = process.argv[2], OUT = path.join(import.meta.dirname, 'atleta.bin');
const T = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array, Float32Array, Uint32Array, Uint16Array, Uint8Array };

function pack(file) {
  const b = gunzipSync(readFileSync(path.join(A, file))), n = b.readUInt32LE(4), h = JSON.parse(b.subarray(8, 8 + n).toString()), o = {};
  for (const a of h.arrays) {
    const K = T[a.type], at = 8 + n + a.offset;
    o[a.name] = new K(new Uint8Array(b.subarray(at, at + a.length * K.BYTES_PER_ELEMENT)).buffer);
  }
  return { meta: h.meta, a: o };
}
/** Suma una de sus formas al cuerpo (los índices y los desplazamientos van en diferencias). */
function morph(P, tg, name, w) {
  const [s, c, k] = tg.meta.targets[name], d = [0, 0, 0];
  let v = 0;
  for (let i = s; i < s + c; i++) {
    v += tg.a.idx[i];
    ['x', 'y', 'z'].forEach((q, j) => {
      const e = tg.a[q + 'lo'][i] | (tg.a[q + 'hi'][i] << 8);
      d[j] += e > 32767 ? e - 65536 : e;
      P[v * 3 + j] += d[j] * k * w;
    });
  }
}
const quads = (a) => Array.from({ length: a.faceVerts.length / 4 }, (_, f) => [...a.faceVerts.subarray(f * 4, f * 4 + (a.faceSizes ? a.faceSizes[f] : 4))]);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- el cuerpo: joven, en forma, ni flaco ni culturista
const base = pack('base.pack'), tg = pack('targets.pack'), P = Float32Array.from(base.a.positions);
morph(P, tg, 'macrodetails/caucasian-male-young', 1);
morph(P, tg, 'macrodetails/universal-male-young-averagemuscle-averageweight', 0.45);
morph(P, tg, 'macrodetails/universal-male-young-maxmuscle-averageweight', 0.55);
morph(P, tg, 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions', 0.5);
const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
const J = (n) => { const l = base.meta.joints[n], o = [0, 0, 0]; for (const v of l) at(v).forEach((x, j) => (o[j] += x / l.length)); return o; };

// ---------------------------------------------------------------- los huesos: los que se mueven (la cara, los pechos y el metacarpo van con su padre)
const all = new Map(base.meta.bones.map((b) => [b.name, b]));
const fing = [1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((k) => `finger${f}-${k}`));
const side = ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', ...fing, 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toes'];
const NAMES = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head', ...['.L', '.R'].flatMap((s) => side.map((n) => n + s))];
const idx = new Map(NAMES.map((n, i) => [n, i]));
/** A qué hueso de los nuestros va un hueso de MakeHuman. */
const home = (n) => {
  if (/^toe\d/.test(n)) return idx.get('toes' + n.slice(-2));
  for (let q = n; q; q = all.get(q).parent) if (idx.has(q)) return idx.get(q);
  throw new Error(n);
};
const boneOf = base.meta.bones.map((b) => home(b.name));
const mean = (l) => l.reduce((o, p) => o.map((x, j) => x + p[j] / l.length), [0, 0, 0]);
const bones = NAMES.map((n) => {
  const s = n.slice(-2), k = n.slice(0, -2);
  if (k === 'toes') return { n, up: idx.get('foot' + s), h: mean([1, 2, 3, 4, 5].map((t) => J(`toe${t}-1${s}____head`))), t: mean([2, 3].map((t) => J(`toe${t}-3${s}____tail`))) };
  let up = all.get(n).parent;
  while (up && !idx.has(up)) up = all.get(up).parent;
  return { n, up: up ? idx.get(up) : -1, h: J(n + '____head'), t: J(n + '____tail') };
});
// el centro de la cadera, entre las dos articulaciones (el «root» de MakeHuman está en el coxis)
bones[0].h = mean([J('upperleg01.L____head'), J('upperleg01.R____head')]);

/** Los pesos de un vértice del cuerpo, por hueso nuestro. */
const skinOf = (v) => {
  const m = new Map();
  for (let i = base.a.wOff[v]; i < base.a.wOff[v + 1]; i++) m.set(boneOf[base.a.wBone[i]], (m.get(boneOf[base.a.wBone[i]]) ?? 0) + base.a.wVal[i]);
  return m;
};

// ---------------------------------------------------------------- las piezas
const GROUPS = ['piel', 'camiseta', 'pantalon', 'calcetin', 'zapatilla'];
const V = [], Q = []; // (cada vértice: posición, pesos y pieza; cada cara, sus vértices)
const put = (p, w, g) => V.push({ p, w, g }) - 1;
/** Mete unas caras con sus vértices (`get` da la posición y los pesos de cada uno). */
const add = (fs, g, get) => { const m = new Map(), id = (v) => { if (!m.has(v)) m.set(v, put(...get(v), g)); return m.get(v); }; for (const q of fs) Q.push({ q: q.map(id), g }); return m; };
/** Una prenda puesta sobre el cuerpo, separada en trozos (del más grande al más pequeño). */
function wear(file) {
  const px = pack(file), { refs, weights, offsets } = px.a, n = refs.length / 3, sc = px.meta.scale.map(([a, b, l], j) => Math.abs(P[a * 3 + j] - P[b * 3 + j]) / l);
  const p = Array.from({ length: n }, (_, i) => [0, 1, 2].map((j) => offsets[i * 3 + j] * sc[j] + [0, 1, 2].reduce((s, k) => s + P[refs[i * 3 + k] * 3 + j] * weights[i * 3 + k], 0)));
  const w = Array.from({ length: n }, (_, i) => { const m = new Map(); for (let k = 0; k < 3; k++) for (const [b, x] of skinOf(refs[i * 3 + k])) m.set(b, (m.get(b) ?? 0) + x * weights[i * 3 + k]); return m; });
  const fs = quads(px.a), par = p.map((_, i) => i), top = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (const q of fs) for (const v of q) par[top(v)] = top(q[0]);
  const by = new Map();
  for (const q of fs) by.set(top(q[0]), [...(by.get(top(q[0])) ?? []), q]);
  return { p, w, del: new Set(px.a.deleteVerts), parts: [...by.values()].sort((a, b) => b.length - a.length) };
}
const normals = (fs, p) => { // (la normal de cada vértice, para inflar)
  const N = new Map();
  for (const q of fs) {
    const [a, b, c, d = q[0]] = q, u = [0, 1, 2].map((j) => p(c)[j] - p(a)[j]), v = [0, 1, 2].map((j) => p(d)[j] - p(b)[j]);
    const n = q.length > 3 ? [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] : [0, 0, 0];
    for (const w of q) { const o = N.get(w) ?? [0, 0, 0]; N.set(w, o.map((x, j) => x + n[j])); }
  }
  for (const [k, n] of N) { const l = Math.hypot(...n) || 1; N.set(k, n.map((x) => x / l)); }
  return N;
};

const suit = wear('proxies/outfit_male_casualsuit06.pack'), shoe = wear('proxies/shoes_shoes02.pack');
const knee = bones[idx.get('lowerleg01.L')].h[1], hipY = bones[0].h[1], HEM = knee + (hipY - knee) * 0.36;

// el pantalón, corto: hasta el bajo, algo más suelto cuanto más abajo, y con su dobladillo hacia dentro
{
  const leg = suit.parts[1], keep = leg.filter((q) => q.reduce((s, v) => s + suit.p[v][1] / q.length, 0) > HEM), cnt = new Map();
  for (const q of keep) q.forEach((v, i) => { const e = [v, q[(i + 1) % q.length]].sort((a, b) => a - b).join(); cnt.set(e, (cnt.get(e) ?? 0) + 1); });
  const rim = new Set([...cnt].filter(([, n]) => n === 1).flatMap(([e]) => e.split(',').map(Number)).filter((v) => suit.p[v][1] < hipY - 1));
  const axis = (y, x) => { const s = x > 0 ? '.L' : '.R', a = bones[idx.get('upperleg01' + s)].h, b = bones[idx.get('lowerleg01' + s)].h, k = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]; };
  const loose = (p, more = 0) => { const k = smooth(hipY - 0.2, HEM, p[1]), [ax, az] = axis(p[1], p[0]), f = 1 + 0.13 * k + more; return [ax + (p[0] - ax) * f, p[1], az + (p[2] - az) * f]; };
  const m = add(keep, 2, (v) => [loose(rim.has(v) ? [suit.p[v][0], HEM, suit.p[v][2]] : suit.p[v]), suit.w[v]]);
  const lip = new Map([...rim].map((v) => { const p = [suit.p[v][0], HEM, suit.p[v][2]], [ax, az] = axis(HEM, p[0]), q = loose(p); return [v, put([ax + (q[0] - ax) * 0.86, HEM + 0.25, az + (q[2] - az) * 0.86], suit.w[v], 2)]; }));
  for (const q of keep) q.forEach((v, i) => { const w = q[(i + 1) % q.length]; if (rim.has(v) && rim.has(w) && cnt.get([v, w].sort((a, b) => a - b).join()) === 1) Q.push({ q: [m.get(w), m.get(v), lip.get(v), lip.get(w)], g: 2 }); });
}
// la camiseta, tal cual
add(suit.parts[0], 1, (v) => [suit.p[v], suit.w[v]]);
// las zapatillas, algo más gordas, y los calcetines
{
  const p = (v) => shoe.p[v], N = normals([...shoe.parts[0], ...shoe.parts[1]], p), low = Math.min(...shoe.p.map((q) => q[1]));
  const fat = (v) => { const n = N.get(v), y = p(v)[1] - low, s = y < 0.32 ? 0.13 : 0.06; return [p(v)[0] + n[0] * s, Math.max(low, p(v)[1] + n[1] * (y < 0.2 ? 0 : 0.05)), p(v)[2] + n[2] * s]; };
  for (const part of [shoe.parts[0], shoe.parts[1]]) add(part, 4, (v) => [fat(v), shoe.w[v]]);
  for (const part of [shoe.parts[2], shoe.parts[3]]) add(part, 3, (v) => [p(v), shoe.w[v]]);
}
// el cuerpo: lo que no tapa la ropa (los muslos, hasta algo por dentro del pantalón), con el pelo inflado sobre el cuero cabelludo
// (dónde acaba el pelo lo dice hairLine, en atleta.mjs: aquí solo el bulto)
{
  const legs = (v) => { let s = 0; for (const [b, w] of skinOf(v)) if (/^(upper|lower)leg|^foot|^toes/.test(NAMES[b])) s += w; return s > 0.5; };
  const hide = (v) => shoe.del.has(v) || (suit.del.has(v) && !(legs(v) && P[v * 3 + 1] < HEM + 0.7));
  const skin = quads(base.a).filter((q) => q.every((v) => v < 13380) && !q.some(hide)), N = normals(skin, at), eye = J('eye.L____head');
  const hair = (v) => { let h = 0; for (const [b, w] of skinOf(v)) if (NAMES[b] === 'head') h += w; const p = at(v); return h > 0.5 ? (p[1] - eye[1]) * 0.1 - hairLine((p[2] - eye[2]) * 0.1) : -1; };
  // lo que queda dentro de la manga, algo más delgado: que no asome por la tela
  const arms = ['.L', '.R'].map((s) => { const a = bones[idx.get('upperarm01' + s)].h, b = bones[idx.get('lowerarm01' + s)].h, d = b.map((x, j) => x - a[j]), l = Math.hypot(...d), u = d.map((x) => x / l), k = (p) => u.reduce((t, x, j) => t + x * (p[j] - a[j]), 0); let end = 0; for (const v of new Set(suit.parts[0].flat())) if (suit.p[v][0] * (s === '.L' ? 1 : -1) > 1.6) end = Math.max(end, k(suit.p[v])); return { a, u, k, end, s: s === '.L' ? 1 : -1 }; });
  const thin = (p) => { const A = arms[p[0] > 0 ? 0 : 1], k = A.k(p); if (Math.abs(p[0]) < 1.5 || k > A.end) return p; const c = A.a.map((x, j) => x + A.u[j] * k), f = 1 - 0.16 * smooth(A.end, A.end - 0.25, k); return p.map((x, j) => c[j] + (x - c[j]) * f); };
  add(skin, 0, (v) => { const h = hair(v), k = h > 0 ? 0.2 * smooth(0, 0.042, h) : 0; return [k ? at(v).map((x, j) => x + N.get(v)[j] * k) : thin(at(v)), skinOf(v)]; });
}

// ---------------------------------------------------------------- a metros, con el suelo en 0, y al archivo
const floor = Math.min(...V.map((v) => v.p[1])), M = (p) => [p[0] * 0.1, (p[1] - floor) * 0.1, p[2] * 0.1];
const n = V.length, pos = new Float32Array(n * 3), jo = new Uint8Array(n * 4), we = new Uint8Array(n * 4), gr = new Uint8Array(n);
V.forEach((v, i) => {
  M(v.p).forEach((x, j) => (pos[i * 3 + j] = x));
  gr[i] = v.g;
  const top = [...v.w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((x, [, w]) => x + w, 0);
  let left = 255;
  top.forEach(([b, w], k) => { const q = k === top.length - 1 ? left : Math.min(left, Math.round((w / s) * 255)); jo[i * 4 + k] = b; we[i * 4 + k] = q; left -= q; });
});
const fv = new Uint16Array(Q.length * 4).fill(65535);
Q.forEach(({ q }, i) => q.forEach((v, k) => (fv[i * 4 + k] = v)));
const lo = [0, 1, 2].map((j) => { let m = 1e9; for (let i = j; i < pos.length; i += 3) m = Math.min(m, pos[i]); return m; }), hi = [0, 1, 2].map((j) => { let m = -1e9; for (let i = j; i < pos.length; i += 3) m = Math.max(m, pos[i]); return m; });
const qp = Uint16Array.from(pos, (x, i) => Math.round(((x - lo[i % 3]) / (hi[i % 3] - lo[i % 3])) * 65535));
const parts = [['pos', qp], ['joint', jo], ['weight', we], ['group', gr], ['face', fv]], head = { groups: GROUPS, lo, hi, eye: M(J('eye.L____head')), bones: bones.map((b) => ({ n: b.n, up: b.up, h: M(b.h).map((x) => +x.toFixed(5)), t: M(b.t).map((x) => +x.toFixed(5)) })), arrays: [] };
let off = 0;
const bufs = parts.map(([name, a]) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((4 - (b.length % 4)) % 4); head.arrays.push({ name, type: a.constructor.name, off, n: a.length }); off += b.length + pad.length; return Buffer.concat([b, pad]); });
const js = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4), pad = Buffer.alloc((4 - (js.length % 4)) % 4, 32);
len.writeUInt32LE(js.length + pad.length);
const gz = gzipSync(Buffer.concat([len, js, pad, ...bufs]), { level: 9 });
writeFileSync(OUT, gz);
console.log(`${n} vértices, ${Q.length} caras, ${bones.length} huesos, ${(gz.length / 1024).toFixed(0)} KB; alto ${(hi[1] - lo[1]).toFixed(3)} m`, GROUPS.map((g, i) => `${g} ${Q.filter((q) => q.g === i).length}`).join(', '));
