// Menos triángulos donde no se notan (meshoptimizer), para lo que se esculpe sin esqueleto: la cabeza fantasma y las frutas. Se queda con
// vértices de los que hay, así que lo que lleva cada uno —color, huecos, de qué es…— sigue valiendo.
import { MeshoptSimplifier } from 'meshoptimizer';

/**
 * `o`: { n, I, P, …listas }, con `P` la posición; `keep`: { lista: [cuántos números por vértice, cuánto pesa cada uno al decidir qué
 * se quita] }. Hasta `tris` triángulos sin pasarse de `err` (en unidades del modelo).
 */
export async function less(o, keep, tris, err) {
  await MeshoptSimplifier.ready;
  const use = Object.entries(keep).flatMap(([k, [c, w]]) => Array.from({ length: c }, (_, j) => ({ k, c, j, w: Array.isArray(w) ? w[j] : w }))).filter((q) => q.w > 0), A = new Float32Array(o.n * use.length);
  for (let i = 0; i < o.n; i++) use.forEach((q, j) => (A[i * use.length + j] = o[q.k][i * q.c + q.j]));
  const [I, e] = MeshoptSimplifier.simplifyWithAttributes(o.I, o.P, 3, A, use.length, use.map((q) => q.w), null, Math.min(Math.floor(tris) * 3, o.I.length), err, ['ErrorAbsolute']);
  // (solo los vértices que se usan)
  const at = new Int32Array(o.n).fill(-1), l = [], J = Uint32Array.from(I, (v) => (at[v] < 0 ? ((at[v] = l.length), l.push(v), at[v]) : at[v])), out = { n: l.length, I: J, err: e };
  for (const [k, c] of [['P', 3], ...Object.entries(keep).map(([k, [c]]) => [k, c])]) {
    const r = (out[k] = new Float32Array(l.length * c));
    l.forEach((v, i) => r.set(o[k].subarray(v * c, v * c + c), i * c));
  }
  return out;
}
