// De la malla esculpida a lo que va en el archivo: lo que hornea la escultura en cada vértice, menos triángulos donde no se notan (el
// simplificador de meshoptimizer: se queda con vértices de los que hay, así que huesos, tintes y huecos siguen valiendo) y las dos
// versiones, la de cerca y la de lejos.
import { MeshoptSimplifier } from 'meshoptimizer';
import { bake, corners, curve, TYPE } from './malla.mjs';

/** Los vértices de la escultura, con todo lo suyo en listas. num: nombre de hueso → número. */
export function bundle(S, num, { size = 1.5, floor = 0, paint, crease = 64 }) {
  const { m } = S, N = m.normals(), B = bake(m, N, size, floor, S.kindOf ? (f) => ['limb', 'wing', 'web', 'claw', 'ear', 'brow', 'lidtop'].includes(S.kindOf.get(f.piece)) : null), K = curve(m, N);
  paint(S, N);
  m.F = m.F.filter((f) => f.type === TYPE.eye || !f.s.every((s) => B[s].hid)); // (lo que no se ve nunca, fuera)
  const { V, I } = corners(m, { crease, smoothType: (f) => f.type !== TYPE.metal && f.type !== TYPE.cloth }), n = V.length;
  const o = { n, P: new Float32Array(3 * n), N: new Float32Array(3 * n), U: new Float32Array(2 * n), C: new Float32Array(4 * n), H: new Float32Array(4 * n), J: new Uint8Array(4 * n), W: new Float32Array(4 * n), I: new Uint32Array(I), T: new Uint8Array(n), L: new Uint8Array(n) }, fine = new Set(m.F.filter((f) => f.type === TYPE.eye || ['lid', 'lidtop'].includes(f.k) || ['lid', 'lidtop'].includes(S.kindOf?.get(f.piece))).flatMap((f) => f.s)); // (los ojos y los párpados, tal cual: al simplificar se comían)
  V.forEach((v, i) => {
    const s = v.s, b = B[s];
    o.P.set(m.P[s], 3 * i);
    o.N.set(v.n, 3 * i);
    o.U.set(v.uv, 2 * i);
    o.C.set([...m.C[s].map((x, c) => Math.max(0, Math.min(1, x * 0.4 * (v.col ? v.col[c] : 1)))), 1], 4 * i); // (los tintes, hasta 2,5: el sombreador los devuelve a su sitio)
    // (en lo duro, en vez del grosor: por dónde va de la raíz a la punta, para los anillos de los cuernos; 0, sin anillos)
    const z = v.type === TYPE.hard ? (S.ringed?.(s) ? 0.08 + 0.92 * (S.along.get(s) ?? 0) : 0) : b.thick;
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
  return { n: list.length, P: pick(o.P, 3), N: pick(o.N, 3), U: pick(o.U, 2), C: pick(o.C, 4), H: pick(o.H, 4), J: pick(o.J, 4), W: pick(o.W, 4), I: J, err };
}

/** La escribe en el GLB y devuelve su malla. */
export const write = (O, o, material, fine = false) => ({ attributes: { POSITION: O.put(o.P, 'VEC3', 5126), NORMAL: O.put(o.N, 'VEC3', 5120, true), TEXCOORD_0: O.put(o.U, 'VEC2', 5126), COLOR_0: O.put(o.C, 'VEC4', fine ? 5123 : 5121, true), _HIDE: O.put(o.H, 'VEC4', 5121, true), JOINTS_0: O.put(o.J, 'VEC4', 5121), WEIGHTS_0: O.put(o.W, 'VEC4', 5121, true) }, indices: O.index(o.I, o.n), material });
