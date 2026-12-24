// La textura de la piel (512 × 512, se repite sin costuras), con tres dibujos en sus tres colores, que el sombreador lee como altura:
//   rojo, poros y arrugas finas; verde, placas (escamas, cuero, y las grietas entre ellas); azul, fibras (pelo, veta del hueso, rayones)
import { clamp, smooth } from './malla.mjs';

const mod = (a, n) => ((a % n) + n) % n;
const h2 = (x, y, s) => {
  let h = Math.imul(x + 11, 374761393) + Math.imul(y + 7, 668265263) + Math.imul(s + 3, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruido que se repite cada (px, py) celdas. */
function pn(u, v, px, py, s) {
  const x = u * px, y = v * py, X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), a = f(x - X), b = f(y - Y), e = (i, j) => h2(mod(X + i, px), mod(Y + j, py), s);
  const p = e(0, 0) + (e(1, 0) - e(0, 0)) * a, q = e(0, 1) + (e(1, 1) - e(0, 1)) * a;
  return p + (q - p) * b;
}
/** Celdas que se repiten: la distancia a la más cercana, al borde y el azar de cada una. */
function pc(u, v, n, s, jit = 0.9) {
  const x = u * n, y = v * n, X = Math.floor(x), Y = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const a = mod(X + i, n), b = mod(Y + j, n), d = Math.hypot(X + i + 0.5 + jit * (h2(a, b, s) - 0.5) - x, Y + j + 0.5 + jit * (h2(a, b, s + 1) - 0.5) - y);
    if (d < d1) d2 = d1, d1 = d, id = h2(a, b, s + 2);
    else if (d < d2) d2 = d;
  }
  return { d: d1, e: d2 - d1, id };
}
export function skinTexture(n = 512) {
  const out = Buffer.alloc(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n, wx = 0.035 * (pn(u, v, 6, 6, 1) - 0.5), wy = 0.035 * (pn(u, v, 6, 6, 2) - 0.5), U = u + wx, V = v + wy;
    // poros y arrugas: una red fina de surcos de dos tamaños, con hoyitos
    const a = pc(U, V, 11, 5, 1), b = pc(U + wy, V - wx, 25, 9, 1), c = pc(u, v, 46, 13, 0.9);
    const skin = 0.3 * smooth(0, 0.3, a.e) + 0.34 * smooth(0, 0.34, b.e) + 0.2 * smooth(0.08, 0.42, c.d) + 0.16 * pn(u, v, 34, 34, 21);
    // placas: abombadas, cada una a su altura, con el surco hondo entre ellas y rayitas de crecimiento
    const g = pc(U, V, 9, 31, 0.82), k = smooth(0.02, 0.24, g.e);
    const plate = k * (0.52 + 0.2 * (1 - smooth(0.05, 0.62, g.d)) + 0.16 * g.id + 0.07 * Math.sin(g.d * 34) * smooth(0.1, 0.4, g.d)) + 0.05 * pn(u, v, 40, 40, 23);
    // fibras: a lo largo de v, que se cruzan un poco
    const f = u + 0.016 * Math.sin(2 * Math.PI * (v * 2 + pn(u, v, 5, 5, 41))) + 0.012 * (pn(u, v, 9, 4, 44) - 0.5);
    const fib = 0.42 * pn(f, v, 46, 5, 51) + 0.33 * pn(f, v, 92, 9, 52) + 0.25 * pn(f, v, 23, 3, 53);
    out[(j * n + i) * 3] = 255 * clamp(skin);
    out[(j * n + i) * 3 + 1] = 255 * clamp(plate);
    out[(j * n + i) * 3 + 2] = 255 * clamp((fib - 0.2) * 1.6);
  }
  return out;
}
