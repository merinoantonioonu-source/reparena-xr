// La cabeza fantasma de los abdominales (public/models/cabeza.glb; la pinta src/modes/arcs/ghost-head.ts): una persona de verdad. Sale del
// cuerpo de MakeHuman (CC0), la media de hombre y mujer y de sus tres orígenes, con lo que aquí se le esculpe: el pelo corto, a mechones
// que salen de la coronilla, los globos de los ojos y, en cada vértice, lo que lee el sombreador: los huecos, de qué es (piel, pelo u
// ojo), lo oscuro (cejas, pestañas y labios), cuánto se esfuma (el cuello, hacia los hombros), por dónde va cada mechón y cuánto baja el
// párpado al parpadear. El origen, entre los ojos: ahí van los tuyos. Mira hacia +z.
// Uso: node tests/cabeza-glb.mjs <carpeta assets de ara3d-data> [salida]   (npm pack ara3d-data: los datos de MakeHuman, CC0)
import { writeFileSync } from 'node:fs';
import { Out } from './enemigos/glb.mjs';
import { Mesh, bake, clamp, cross, curve, fbm, mix, noise, norm, smooth } from './enemigos/malla.mjs';
import { less } from './enemigos/menos.mjs';
import { human } from './cortinillas/makehuman.mjs';

const [A, OUT = 'public/models/cabeza.glb'] = process.argv.slice(2), MH = human(A);

// ---------------------------------------------------------------- la cara, con los ojos abiertos y cerrados
const shape = (closed) => {
  const P = MH.body();
  for (const e of ['caucasian', 'asian', 'african']) for (const g of ['male', 'female']) MH.morph(P, `macrodetails/${e}-${g}-young`, 1 / 6);
  for (const g of ['male', 'female']) MH.morph(P, `macrodetails/universal-${g}-young-averagemuscle-averageweight`, 0.5);
  // (una sonrisa apenas: mira con calma, no con pena)
  MH.morph(P, 'expression/units/caucasian/mouth-corner-puller', 0.22);
  for (const s of ['left', 'right']) MH.morph(P, `expression/units/caucasian/eyebrows-${s}-up`, 0.12), MH.morph(P, `expression/units/caucasian/eye-${s}-opened-up`, 0.12);
  if (closed) for (const s of ['left', 'right']) for (const e of ['caucasian', 'asian', 'african']) MH.morph(P, `expression/units/${e}/eye-${s}-closure`, 1 / 3);
  return P;
};
const P0 = shape(false), P1 = shape(true), eye = MH.joint('eye.L____head', P0), base = MH.joint('neck01____head', P0);
/** En metros, con el origen entre los ojos. */
const M = (P, v) => [P[v * 3] * 0.1, (P[v * 3 + 1] - eye[1]) * 0.1, (P[v * 3 + 2] - eye[2]) * 0.1];
const EYE = [eye[0] * 0.1, 0, 0], NECK = (base[1] - eye[1]) * 0.1;
/** La altura a lo largo del cuello, que va echado hacia delante: con ella se corta y se esfuma (más abajo por delante que por la nuca). */
const LEAN = 0.34, along = (p) => p[1] + LEAN * (p[2] + 0.05);

// (la cabeza, el cuello y el arranque de los hombros; cada cuadro, en dos triángulos por su diagonal corta)
const at = new Map(), open = new Mesh(), shut = new Mesh();
const id = (v) => {
  if (!at.has(v)) {
    at.set(v, open.P.length);
    for (const [m, P] of [[open, P0], [shut, P1]]) m.P.push(M(P, v)), m.B.push(new Map()), m.C.push([1, 1, 1]);
  }
  return at.get(v);
};
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const q of MH.faces()) {
  const p = q.map((v) => M(P0, v)), y = p.reduce((s, x) => s + x[1] / 4, 0), x = p.reduce((s, w) => s + Math.abs(w[0]) / 4, 0);
  if (y < NECK - 0.115 || x > 0.17) continue;
  const [a, b, c, d] = q.map(id), T = len(p[0], p[2]) < len(p[1], p[3]) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
  for (const m of [open, shut]) for (const s of T) if (new Set(s).size === 3) m.F.push({ s: [...s], uv: [[0, 0], [0, 0], [0, 0]], piece: 0, type: 0 });
}
// (dos vueltas de alisado: el pelo se esculpe fino; luego se queda con los triángulos que hacen falta)
for (let k = 0; k < 2; k++) for (const m of [open, shut]) m.loop(() => true);
const lid = open.P.map((p, i) => shut.P[i].map((x, c) => x - p[c]));

// ---------------------------------------------------------------- el pelo
/** Dónde acaba el pelo (m por encima de los ojos), según lo adelante o atrás que esté: la frente, las sienes, la patilla, por encima de la
 * oreja y la nuca. */
const LINE = [[0.03, 0.079], [-0.012, 0.074], [-0.03, 0.058], [-0.041, 0.03], [-0.048, 0.004], [-0.058, -0.004], [-0.064, 0.012], [-0.09, 0.02], [-0.112, 0.012], [-0.126, -0.03], [-0.15, -0.058], [-0.2, -0.066]];
const line = (z) => {
  if (z >= LINE[0][0]) return LINE[0][1];
  for (let i = 1; i < LINE.length; i++) if (z >= LINE[i][0]) return mix(LINE[i][1], LINE[i - 1][1], smooth(LINE[i][0], LINE[i - 1][0], z));
  return LINE.at(-1)[1];
};
const C = [0, 0.03, -0.085], CROWN = norm([0.14, 0.82, -0.55]), SIDE = norm(cross(CROWN, [0, 0, 1])), FORE = cross(SIDE, CROWN);
/** Por dónde va el mechón: la vuelta alrededor de la coronilla (algo en espiral) y a cuánto de ella. */
const flow = (p) => {
  const d = norm(p.map((x, c) => x - C[c])), k = d[0] * CROWN[0] + d[1] * CROWN[1] + d[2] * CROWN[2], u = d[0] * SIDE[0] + d[1] * SIDE[1] + d[2] * SIDE[2], v = d[0] * FORE[0] + d[1] * FORE[1] + d[2] * FORE[2];
  const far = Math.acos(clamp(k, -1, 1));
  return [Math.atan2(u, v) + 0.5 * far, far];
};
// (la oreja: lo que sobresale de la cabeza a su altura)
const N0 = open.normals(), ear = (p) => p[2] < -0.052 && p[2] > -0.125 && p[1] < 0.014 && Math.abs(p[0]) > 0.07 + 0.1 * Math.max(0, -p[1] - 0.02);
const hair = open.P.map(() => 0), way = open.P.map(() => [0, 0]);
/** Una capa de mechones: `n`, cuántos dan la vuelta; `wob`, lo que se tuercen. Da el azar de cada uno y lo abombado que es ahí. */
const locks = (p, a, n, wob, seed) => {
  const w = (a / (2 * Math.PI)) * n + wob * noise(p[0] * 19 + seed, p[1] * 19, p[2] * 19), k = Math.floor(w), f = w - k, own = Math.abs(Math.sin(((((k % n) + n) % n) + seed) * 91.7) * 43.3) % 1;
  return { own, up: Math.sqrt(clamp(4 * f * (1 - f))) };
};
open.P.forEach((p, i) => {
  const [a, far] = flow(p), big = locks(p, a, 38, 0.7, 1), fine = locks(p, a, 97, 1.1, 5);
  way[i] = [a, far];
  if (ear(p)) return;
  // (las puntas, desiguales: en la frente, más)
  const h = p[1] - line(p[2]) + (0.012 * (big.own - 0.4) + 0.005 * (fine.own - 0.5)) * smooth(-0.05, 0.0, p[2]) + 0.003 * (fine.own - 0.5);
  if (h < -0.003) return;
  const top = smooth(0.045, 0.1, p[1]), edge = smooth(-0.003, mix(0.03, 0.012, top), h), T = mix(0.0055, 0.0165, top) * (1 + 0.28 * (big.own - 0.5) * top) * edge;
  // (cada mechón, abombado, y entre uno y otro, un surco; hacia la coronilla se juntan)
  const k = smooth(0.05, 0.6, far) * edge, deep = mix(0.0008, 0.0034, top) * k, thin = mix(0.0005, 0.0013, top) * k;
  hair[i] = smooth(-0.003, 0.006, h);
  const up = Math.max(0, T - deep * (1 - big.up) - thin * (1 - fine.up));
  for (let c = 0; c < 3; c++) p[c] += N0[i][c] * up;
});

// ---------------------------------------------------------------- los ojos: medio globo cada uno (el dibujo, en el sombreador)
const R = MH.eyeRadius(P0) * 0.1, eyes = open.P.length, seen = [];
for (const s of [1, -1]) {
  const c = [EYE[0] * s, EYE[1], EYE[2]], o = open.P.length, ring = 9, seg = 18;
  open.P.push([c[0], c[1], c[2] + R]), seen.push([0, 0]);
  for (let i = 1; i <= ring; i++) for (let j = 0; j < seg; j++) {
    const t = (i / ring) * 1.35, a = (j / seg) * 2 * Math.PI, u = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a)];
    open.P.push([c[0] + R * u[0], c[1] + R * u[1], c[2] + R * Math.cos(t)]), seen.push([t * Math.cos(a), t * Math.sin(a)]);
  }
  const v = (i, j) => (i ? o + 1 + (i - 1) * seg + (j % seg) : o);
  for (let i = 0; i < ring; i++) for (let j = 0; j < seg; j++) {
    const q = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)];
    if (i) open.F.push({ s: [q[0], q[1], q[2]], uv: [[0, 0], [0, 0], [0, 0]], piece: 1, type: 5 }, { s: [q[0], q[2], q[3]], uv: [[0, 0], [0, 0], [0, 0]], piece: 1, type: 5 });
    else open.F.push({ s: [q[0], q[1], q[2]], uv: [[0, 0], [0, 0], [0, 0]], piece: 1, type: 5 });
  }
}
// ---------------------------------------------------------------- el corte del cuello: tumbada se ve desde abajo, y no puede quedar hueco
const CUT = NECK - 0.004, tapa = open.P.length;
let rim = [];
{
  const hit = [];
  for (const f of open.F) if (!f.type) for (let q = 0; q < 3; q++) {
    const a = open.P[f.s[q]], b = open.P[f.s[(q + 1) % 3]];
    if (along(a) < CUT === along(b) < CUT || Math.abs(a[0]) > 0.09) continue;
    const k = (CUT - along(a)) / (along(b) - along(a));
    hit.push([mix(a[0], b[0], k), mix(a[2], b[2], k)]);
  }
  const zc = (Math.min(...hit.map((h) => h[1])) + Math.max(...hit.map((h) => h[1]))) / 2, seg = 36, ring = 5, rad = Array.from({ length: seg }, (_, j) => {
    const a = (j / seg) * 2 * Math.PI, near = hit.map(([x, z]) => ({ d: Math.abs(Math.atan2(Math.sin(Math.atan2(z - zc, x) - a), Math.cos(Math.atan2(z - zc, x) - a))), r: Math.hypot(x, z - zc) })).sort((p, q) => p.d - q.d).slice(0, 3);
    return near.reduce((s, q) => s + q.r / near.length, 0) * 0.992;
  });
  // (el borde, metido por dentro y un pelo por encima: que no quede rendija)
  const y = (z, k) => CUT + 0.0025 - LEAN * (z + 0.05) - 0.012 * (1 - k * k);
  open.P.push([0, y(zc, 0), zc]);
  for (let i = 1; i <= ring; i++) for (let j = 0; j < seg; j++) {
    const a = (j / seg) * 2 * Math.PI, k = i / ring;
    open.P.push([rad[j] * k * Math.cos(a), y(zc + rad[j] * k * Math.sin(a), k), zc + rad[j] * k * Math.sin(a)]);
  }
  rim = [0, ...Array.from({ length: ring * seg }, (_, i) => (Math.floor(i / seg) + 1) / ring)];
  const v = (i, j) => (i ? tapa + 1 + (i - 1) * seg + (j % seg) : tapa), t = (s) => open.F.push({ s, uv: [[0, 0], [0, 0], [0, 0]], piece: 2, type: 0 });
  for (let i = 0; i < ring; i++) for (let j = 0; j < seg; j++) {
    if (i) t([v(i, j), v(i + 1, j), v(i + 1, j + 1)]), t([v(i, j), v(i + 1, j + 1), v(i, j + 1)]);
    else t([v(0, 0), v(1, j), v(1, j + 1)]);
  }
}
while (open.B.length < open.P.length) open.B.push(new Map()), open.C.push([1, 1, 1]), hair.push(0), way.push(seen[way.length - eyes] ?? [rim[way.length - tapa] ?? 0, 0]), lid.push([0, 0, 0]);

// ---------------------------------------------------------------- lo que se hornea: los huecos, y fuera lo que no se ve nunca (la boca por dentro, las cuencas)
const N = open.normals(), B = bake(open, N, 0.26), K = curve(open, N);
// (lo de dentro de los labios y de los párpados, que apenas asoma, se queda: tres vueltas de vecinos de lo que se ve)
let vis = new Set(B.flatMap((b, i) => (b.hid ? [] : [i])));
for (let k = 0; k < 4; k++) {
  const more = new Set(vis);
  for (const f of open.F) if (f.s.some((s) => vis.has(s))) for (const s of f.s) more.add(s);
  vis = more;
}
open.F = open.F.filter((f) => f.s.some((s) => vis.has(s)));
/** Las cejas: por dónde van (su línea central, de dentro afuera) y lo gruesas que son, que se afinan hacia la sien. */
const BROW = (() => {
  const l = MH.brows(P0).map((p) => [Math.abs(p[0]) * 0.1, (p[1] - eye[1]) * 0.1, (p[2] - eye[2]) * 0.1]).sort((a, b) => a[0] - b[0]), x0 = l[0][0], x1 = l.at(-1)[0], T = 14;
  const row = Array.from({ length: T }, (_, i) => l.filter((p) => Math.abs((p[0] - x0) / (x1 - x0) - i / (T - 1)) < 0.6 / (T - 1))).map((q) => (q.length ? [0, 1, 2].map((c) => q.reduce((s, p) => s + p[c] / q.length, 0)) : null)).filter(Boolean);
  return row.map((p, i) => ({ p, r: mix(0.0034, 0.0014, (i / (row.length - 1)) ** 1.4) * smooth(-1.2, 1.5, i) }));
})();
const browAt = (p) => {
  const q = [Math.abs(p[0]), p[1], p[2]];
  let best = 0;
  for (let i = 0; i + 1 < BROW.length; i++) {
    const a = BROW[i], b = BROW[i + 1], d = b.p.map((x, c) => x - a.p[c]), k = clamp(d.reduce((s, x, c) => s + x * (q[c] - a.p[c]), 0) / d.reduce((s, x) => s + x * x, 1e-12)), r = mix(a.r, b.r, k);
    best = Math.max(best, smooth(1.35 * r, 0.45 * r, Math.hypot((q[0] - a.p[0] - d[0] * k) * 0.9, q[1] - a.p[1] - d[1] * k)));
  }
  return q[2] > -0.05 ? best : 0;
};
const used = [...new Set(open.F.flatMap((f) => f.s))], to = new Map(used.map((s, i) => [s, i])), n = used.length;
const o = { n, P: new Float32Array(3 * n), N: new Float32Array(3 * n), K: new Float32Array(4 * n), W: new Float32Array(2 * n), L: new Float32Array(3 * n), I: Uint32Array.from(open.F.flatMap((f) => f.s.map((s) => to.get(s)))) };
/** Lo más que baja un párpado (m): lo que vale un 1 en el archivo. */
const LID = 0.012;
used.forEach((s, i) => {
  const p = open.P[s], e = s >= eyes && s < tapa, cap = s >= tapa, dk = e ? 0 : browAt(p);
  o.P.set(p, 3 * i), o.N.set(N[s], 3 * i), o.W.set(way[s], 2 * i), o.L.set(lid[s].map((x) => clamp(x / LID, -1, 1)), 3 * i);
  // (el cuello se esfuma hacia abajo y hacia los hombros; la tapa del corte, un 0: solo se enciende vista desde abajo)
  const fade = cap ? 0 : smooth(NECK - 0.063, NECK + 0.02, along(p)) * smooth(0.125, 0.07, Math.abs(p[0]));
  o.K.set([cap ? 1 : clamp(B[s].ao * (1 + 1.1 * clamp(K[s], -0.5, 0.35))), e ? 1 : 0.5 * hair[s], dk, fade], 4 * i);
});

// ---------------------------------------------------------------- con los triángulos que hacen falta (de cerca y de lejos)
const KEEP = { N: [3, 0.5], K: [4, [0.5, 0.8, 0.6, 0.2]], W: [2, 0], L: [3, [0, 0.4, 0.4]] }, near = await less(o, KEEP, 7600, 0.004), far = await less(o, KEEP, 1700, 0.02);

// ---------------------------------------------------------------- al archivo
const O = new Out({ j: { asset: { version: '2.0', generator: 'reparena-xr tests/cabeza-glb.mjs (MakeHuman, CC0)' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [{ name: 'fantasma', pbrMetallicRoughness: { baseColorFactor: [0.6, 0.85, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 } }] }, bin: Buffer.alloc(0) });
for (const [name, q] of [['cabeza', near], ['lejos', far]]) {
  const attributes = { POSITION: O.put(q.P, 'VEC3', 5126), NORMAL: O.put(q.N, 'VEC3', 5120, true), _MARK: O.put(q.K, 'VEC4', 5121, true), _FLOW: O.put(q.W, 'VEC2', 5126), _LID: O.put(q.L, 'VEC3', 5120, true) };
  O.j.meshes.push({ name, primitives: [{ attributes, indices: O.index(q.I, q.n), material: 0 }] });
  O.j.nodes.push({ name, mesh: O.j.meshes.length - 1, ...(name === 'cabeza' ? { extras: { lid: LID, neck: +NECK.toFixed(4), cut: +CUT.toFixed(4), lean: LEAN, eye: +EYE[0].toFixed(4), r: +R.toFixed(4) } } : {}) });
  O.j.scenes[0].nodes.push(O.j.nodes.length - 1);
}
const bytes = O.bytes();
writeFileSync(OUT, bytes);
console.log(`${OUT}: ${(bytes.length / 1024).toFixed(0)} KB · de cerca ${near.I.length / 3} triángulos y ${near.n} vértices (error ${near.err.toFixed(4)}) · de lejos ${far.I.length / 3} y ${far.n} (${far.err.toFixed(4)}) · ojos a ${EYE[0].toFixed(3)}, radio ${R.toFixed(4)}, cuello a ${NECK.toFixed(3)}`);
