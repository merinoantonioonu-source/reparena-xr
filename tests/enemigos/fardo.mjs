// De la malla esculpida a lo que va en el archivo: lo que hornea la escultura en cada vértice, menos triángulos donde no se notan (el
// simplificador de meshoptimizer: se queda con vértices de los que hay, así que huesos, tintes y huecos siguen valiendo) y las dos
// versiones, la de cerca y la de lejos.
import { MeshoptSimplifier } from 'meshoptimizer';
import { bake, corners, curve, TYPE } from './malla.mjs';

/** Los vértices de la escultura, con todo lo suyo en listas. num: nombre de hueso → número. */
export function bundle(S, num, { size = 1.5, floor = 0, paint, crease = 64, keep = ['eye', 'lid', 'lidtop', 'nose'] }) {
  const { m } = S, N = m.normals(), B = bake(m, N, size, floor, S.kindOf ? (f) => ['limb', 'wing', 'web', 'claw', 'ear', 'brow', 'lidtop'].includes(S.kindOf.get(f.piece)) : null), K = curve(m, N);
  paint(S, N);
  m.F = m.F.filter((f) => f.type === TYPE.eye || !f.s.every((s) => B[s].hid)); // (lo que no se ve nunca, fuera)
  const { V, I } = corners(m, { crease, split: !!S.sheet, smoothType: (f) => f.type !== TYPE.metal && f.type !== TYPE.cloth }), n = V.length;
  const o = { n, P: new Float32Array(3 * n), N: new Float32Array(3 * n), U: new Float32Array(2 * n), C: new Float32Array(4 * n), H: new Float32Array(4 * n), J: new Uint8Array(4 * n), W: new Float32Array(4 * n), I: new Uint32Array(I), T: new Uint8Array(n), L: new Uint8Array(n), at: Uint32Array.from(V, (v) => v.s) }, fine = new Set(m.F.filter((f) => (f.type === TYPE.eye && keep.includes('eye')) || keep.includes(f.k) || keep.includes(S.kindOf?.get(f.piece))).flatMap((f) => f.s)); // (los ojos y los párpados, tal cual: al simplificar se comían)
  V.forEach((v, i) => {
    const s = v.s, b = B[s];
    o.P.set(m.P[s], 3 * i);
    o.N.set(v.n, 3 * i);
    o.U.set(v.uv, 2 * i);
    o.C.set([...m.C[s].map((x, c) => Math.max(0, Math.min(1, x * 0.4 * (v.col ? v.col[c] : 1)))), 1], 4 * i); // (los tintes, hasta 2,5: el sombreador los devuelve a su sitio)
    // (en lo duro, en vez del grosor: por dónde va de la raíz a la punta, para los anillos de los cuernos; 0, sin anillos. Y en la chapa de los
    // robots —`sheet`—, de qué metal es: chapa.mjs)
    const z = v.type === TYPE.hard ? (S.ringed?.(s) ? 0.08 + 0.92 * (S.along.get(s) ?? 0) : 0) : S.sheet && v.type === TYPE.metal ? v.k : b.thick;
    o.H.set([b.ao, Math.max(0, Math.min(1, 0.5 + 0.9 * K[s])), z, (v.type * 32) / 255], 4 * i);
    o.T[i] = v.type;
    o.L[i] = fine.has(s) ? 1 : 0;
    const w = [...m.B[s]].map(([k, x]) => [typeof k === 'string' ? num[k] : k, x]).filter((q) => q[1] > 0.004).sort((a, z) => z[1] - a[1]).slice(0, 4), t = w.reduce((a, z) => a + z[1], 0) || 1, q8 = [0, 1, 2, 3].map((q) => Math.round(((w[q]?.[1] ?? 0) / t) * 255));
    q8[0] += 255 - q8[0] - q8[1] - q8[2] - q8[3]; // (los pesos, en 255: que sumen justo)
    for (let q = 0; q < 4; q++) o.J[4 * i + q] = w[q]?.[0] ?? 0, o.W[4 * i + q] = q8[q] / 255;
  });
  return o;
}

/** La misma malla con `tris` triángulos o menos (si se puede sin pasarse de `error`, en unidades del modelo). */
export async function simplify(o, tris, error, keepEyes = true) {
  await MeshoptSimplifier.ready;
  const A = new Float32Array(o.n * 9), lock = new Uint8Array(o.n);
  for (let i = 0; i < o.n; i++) {
    A.set([o.N[3 * i], o.N[3 * i + 1], o.N[3 * i + 2], o.C[4 * i], o.C[4 * i + 1], o.C[4 * i + 2], o.H[4 * i], o.U[2 * i], o.U[2 * i + 1]], 9 * i);
    lock[i] = keepEyes && o.L[i] ? 1 : 0;
  }
  const [I, err] = MeshoptSimplifier.simplifyWithAttributes(o.I, o.P, 3, A, 9, [0.35, 0.35, 0.35, 0.5, 0.5, 0.5, 0.35, 0.6, 0.6], lock, Math.min(Math.floor(tris) * 3, o.I.length), error, ['ErrorAbsolute']);
  // (solo los vértices que se usan)
  const at = new Int32Array(o.n).fill(-1), list = [], J = new Uint32Array(I.length);
  I.forEach((v, k) => {
    if (at[v] < 0) at[v] = list.length, list.push(v);
    J[k] = at[v];
  });
  const pick = (a, c) => {
    const r = new a.constructor(list.length * c);
    list.forEach((v, k) => r.set(a.subarray(v * c, v * c + c), k * c));
    return r;
  };
  return { n: list.length, P: pick(o.P, 3), N: pick(o.N, 3), U: pick(o.U, 2), C: pick(o.C, 4), H: pick(o.H, 4), J: pick(o.J, 4), W: pick(o.W, 4), ...(o.X ? { X: pick(o.X, 4) } : {}), I: J, err };
}

/** Las alas de la versión de lejos: con tan pocos triángulos, las dos caras de la membrana se cruzaban y por la de delante asomaba, en negro,
 * la tinta de la de detrás. Donde quedan a menos de `T` una de otra, se separan (en el borde, donde se juntan, se quedan como están).
 * Las garras (lo duro) no se tocan. wing: los números de los huesos de las alas. */
export function apart(o, wing, T = 0.04) {
  const own = new Uint8Array(o.n), at = new Int32Array(o.n), by = new Map(), P = o.P;
  for (let i = 0; i < o.n; i++) {
    let w = 0;
    for (let q = 0; q < 4; q++) if (wing.has(o.J[4 * i + q])) w += o.W[4 * i + q];
    own[i] = w > 0.5 && Math.round((o.H[4 * i + 3] * 255) / 32) !== TYPE.hard ? 1 : 0;
    // (los que comparten sitio —la costura, el borde entre las dos caras— se mueven juntos)
    const k = `${P[3 * i].toFixed(5)},${P[3 * i + 1].toFixed(5)},${P[3 * i + 2].toFixed(5)}`;
    if (!by.has(k)) by.set(k, by.size);
    at[i] = by.get(k);
  }
  const F = [];
  for (let t = 0; t < o.I.length; t += 3) if (own[o.I[t]] && own[o.I[t + 1]] && own[o.I[t + 2]]) F.push([o.I[t], o.I[t + 1], o.I[t + 2]]);
  const SPOTS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]];
  const v = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let bad = 0;
  for (let it = 0; it < 12; it++) {
    const G = F.map((f) => {
      const [a, b, c] = f.map(v), n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n) || 1;
      return { f, a, e1: sub(b, a), e2: sub(c, a), b, c, n: n.map((x) => x / l), m: [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3), r: Math.max(Math.hypot(...sub(a, b)), Math.hypot(...sub(b, c)), Math.hypot(...sub(a, c))) };
    });
    const mv = new Float64Array(3 * by.size), nw = new Float64Array(by.size);
    bad = 0;
    for (const A of G) for (const S of SPOTS) {
      const p = [0, 1, 2].map((k) => S[0] * A.a[k] + S[1] * A.b[k] + S[2] * A.c[k]);
      let d = Infinity;
      for (const B of G) {
        if (dot(A.n, B.n) > -0.3 || Math.hypot(...sub(p, B.m)) > B.r + 0.15) continue;
        // (dónde corta el otro lado la recta que sale de aquí hacia dentro: a cuánto queda; en negativo, se han cruzado)
        const h = cross(A.n, B.e2), det = dot(B.e1, h);
        if (Math.abs(det) < 1e-9) continue;
        const s = sub(p, B.a), u = dot(s, h) / det;
        if (u < -1e-4 || u > 1.0001) continue;
        const q = cross(s, B.e1), w = dot(A.n, q) / det;
        if (w < -1e-4 || u + w > 1.0001) continue;
        const t = -dot(B.e2, q) / det;
        if (Math.abs(t) < 0.15 && Math.abs(t) < Math.abs(d)) d = t;
      }
      if (d > T * 0.9) continue;
      if (d < 0) bad++;
      const k = (T - d) / 2;
      A.f.forEach((i, j) => {
        if (S[j] <= 0) return;
        const g = at[i];
        for (let c = 0; c < 3; c++) mv[3 * g + c] += S[j] * k * A.n[c];
        nw[g] += S[j];
      });
    }
    for (let i = 0; i < o.n; i++) if (own[i] && nw[at[i]] > 0) for (let c = 0; c < 3; c++) P[3 * i + c] += (0.8 * mv[3 * at[i] + c]) / nw[at[i]];
  }
  return bad;
}

/** El tinte que tiene ahora la escultura, en cada vértice de `o` (para llevar otro juego de colores: `X`). */
export function tints(m, o) {
  const X = new Float32Array(4 * o.n);
  for (let i = 0; i < o.n; i++) X.set([...m.C[o.at[i]].map((x) => Math.max(0, Math.min(1, x * 0.4))), 1], 4 * i);
  return X;
}

/** La escribe en el GLB y devuelve su malla (con sus otros colores, si los tiene, en `_ROJO`). */
export const write = (O, o, material, fine = false, bones = true) => ({ attributes: { ...(o.X ? { _ROJO: O.put(o.X, 'VEC4', 5123, true) } : {}), POSITION: O.put(o.P, 'VEC3', 5126), NORMAL: O.put(o.N, 'VEC3', 5120, true), TEXCOORD_0: O.put(o.U, 'VEC2', 5126), COLOR_0: O.put(o.C, 'VEC4', fine ? 5123 : 5121, true), _HIDE: O.put(o.H, 'VEC4', 5121, true), ...(bones ? { JOINTS_0: O.put(o.J, 'VEC4', 5121), WEIGHTS_0: O.put(o.W, 'VEC4', 5121, true) } : {}) }, indices: O.index(o.I, o.n), material });
