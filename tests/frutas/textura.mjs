// La textura de detalle de las frutas (public/models/tex/fruta.webp), que se repite sin costura: en rojo, los hoyuelos de la piel de los
// cítricos (alto y bajo); en verde, puntos sueltos de varios tamaños (las lenticelas de la manzana y la pera, las pecas del plátano); en
// azul, nubes (la pruina de la uva, las manchas).
import { rng } from '../enemigos/malla.mjs';

export function texture(N = 512) {
  const out = Buffer.alloc(N * N * 3), R = rng(41);
  const spots = (n, jit) => Array.from({ length: n * n }, (_, k) => ({ x: ((k % n) + 0.5 + jit * (R() - 0.5)) / n, y: (Math.floor(k / n) + 0.5 + jit * (R() - 0.5)) / n, r: R(), k: R() }));
  /** Suma en cada punto lo de los puntos cercanos (dando la vuelta por los bordes). */
  const near = (L, n, f) => {
    const v = new Float32Array(N * N), W = Math.ceil((1.6 * N) / n);
    for (const s of L) {
      const cx = Math.round(s.x * N), cy = Math.round(s.y * N);
      for (let j = -W; j <= W; j++) for (let i = -W; i <= W; i++) {
        const x = (cx + i + N) % N, y = (cy + j + N) % N, d = Math.hypot((cx + i) / N - s.x, (cy + j) / N - s.y) * n;
        v[y * N + x] = f(v[y * N + x], d, s);
      }
    }
    return v;
  };
  const pits = near(spots(30, 0.95), 30, (v, d, s) => Math.max(v, (0.55 + 0.45 * s.k) * Math.exp(-((d / (0.26 + 0.12 * s.r)) ** 2))));
  const dots = near(spots(13, 0.9), 13, (v, d, s) => Math.max(v, s.k > 0.3 ? (0.35 + 0.65 * s.k) * Math.min(1, Math.max(0, (0.045 + 0.13 * s.r * s.r - d) / 0.035)) : 0));
  // (las nubes: ruido de valores que se repite)
  const lat = (n, seed) => {
    const Q = rng(seed), g = Array.from({ length: n * n }, () => Q()), f = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y), a = f(X - i), b = f(Y - j), q = (p, r) => g[((r + n) % n) * n + ((p + n) % n)];
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    };
  };
  const oct = [4, 8, 16, 32, 64].map((n, k) => [lat(n, 7 + k * 13), 0.5 ** k]), sum = oct.reduce((a, o) => a + o[1], 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, c = oct.reduce((a, [f, w]) => a + w * f(x / N, y / N), 0) / sum;
    out[3 * i] = Math.round(255 * (1 - 0.92 * pits[i]));
    out[3 * i + 1] = Math.round(255 * dots[i]);
    out[3 * i + 2] = Math.round(255 * Math.max(0, Math.min(1, (c - 0.5) * 2.1 + 0.5)));
  }
  return out;
}
