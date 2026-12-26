// Las herramientas con que se esculpen las frutas (tests/frutas-glb.mjs). Los cuerpos (de revolución, y deformados) se hacen muy finos y luego
// se quedan con los triángulos que hacen falta; los rabillos y las hojas, ya con los suyos. En metros, con +y hacia arriba.
import { Mesh, bake, clamp, cross, curve, mix, norm } from '../enemigos/malla.mjs';
import { less } from '../enemigos/menos.mjs';

const TAU = 2 * Math.PI;
/** De qué es cada cosa (lo lee su piel: src/style/fruit-skin.ts). */
export const DE = { manzana: 0, citrico: 1, pera: 2, platano: 3, fresa: 4, pina: 5, sandia: 6, uva: 7, pulpa: 8, hoja: 9, rabo: 10, cereza: 11, hojapina: 12 };

/** Lo gruesa que va la tinta de cada cosa (1, la de todo lo demás del juego; lo que no esté aquí, 0,6). */
const INK = { [DE.uva]: 0.4, [DE.hoja]: 0.35, [DE.rabo]: 0.35, [DE.hojapina]: 0.3 };

/** Una curva suave que pasa por unos puntos, de 0 a 1 según lo que se recorre. */
export function through(pts, N = 480) {
  const D = pts[0].length, seg = pts.length - 1, at = (i) => pts[clamp(i, 0, seg)], S = [], L = [0];
  const end = (i, j) => at(i).map((x, c) => 2 * x - at(j)[c]);
  for (let k = 0; k <= N; k++) {
    const x = (k / N) * seg, i = Math.min(seg - 1, Math.floor(x)), t = x - i, a = i > 0 ? at(i - 1) : end(0, 1), b = at(i), c = at(i + 1), d = i + 2 <= seg ? at(i + 2) : end(seg, seg - 1);
    S.push(Array.from({ length: D }, (_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    if (k) L.push(L[k - 1] + Math.hypot(...S[k].map((v, q) => v - S[k - 1][q])));
  }
  const T = L[N];
  const f = (t) => {
    const l = clamp(t) * T;
    let a = 0, b = N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (L[m] <= l) a = m;
      else b = m;
    }
    const k = (l - L[a]) / (L[b] - L[a] || 1);
    return S[a].map((v, q) => mix(v, S[b][q], k));
  };
  f.len = T;
  return f;
}

/**
 * Las redes de las pepitas de la fresa y de los ojos de la piña: `n` puntos en espiral, cada uno a un ángulo de oro del anterior —como
 * crecen de verdad— y repartidos por igual en toda la superficie: `r`, el radio del cuerpo; `s`, su superficie (m²). Las mismas que
 * `FRUIT_NET`, en src/style/fruit-skin.ts, que es quien las pinta.
 */
export const RED = { fresa: { n: 205, r: 0.0666, s: 0.0609 }, pina: { n: 116, r: 0.092, s: 0.1545 } };
const PHI = (1 + Math.sqrt(5)) / 2, wrap = (x) => x + 0.5 - Math.floor(x + 0.5) - 0.5;
/** De la red, el punto que cae más cerca de un sitio (`x`, `z`: por dónde cae, partido por el radio; `A`: cuánta superficie deja debajo): a qué distancia queda (alrededor y hacia arriba) y cuánto falta para el borde de su celda. */
export function net({ n, r: R, s: S }, x, z, A) {
  const r = Math.max(1e-4, Math.hypot(x, z) * R), a = Math.atan2(z, x), k = Math.max(2, Math.floor(Math.log((4 * Math.PI ** 2 * Math.sqrt(5) * n * r * r) / S) / Math.log(PHI * PHI))), F = Math.round(PHI ** k / Math.sqrt(5)), G = Math.round(PHI ** (k + 1) / Math.sqrt(5));
  const h = S / (TAU * r), b = [TAU * wrap(F * PHI), F / n], c = [TAU * wrap(G * PHI), G / n], det = b[0] * c[1] - b[1] * c[0], y = A - 0.5 / n, u = Math.floor((a * c[1] - y * c[0]) / det), v = Math.floor((b[0] * y - b[1] * a) / det);
  let best = null, bd = Infinity;
  for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const i = (u + p) * F + (v + q) * G;
    if (i < 0 || i >= n) continue;
    const dx = r * TAU * wrap(a / TAU - i * PHI), dy = (A - (i + 0.5) / n) * h, d = dx * dx + dy * dy;
    if (d < bd) bd = d, best = { i, x: dx, y: dy };
  }
  if (!best) return null;
  let edge = Infinity;
  for (const [p, q] of [[1, 0], [0, 1], [-1, 1], [1, 1]]) {
    const nx = r * (p * b[0] + q * c[0]), ny = h * (p * b[1] + q * c[1]), l = Math.hypot(nx, ny);
    edge = Math.min(edge, l / 2 - Math.abs(best.x * nx + best.y * ny) / l);
  }
  return { ...best, d: Math.sqrt(bd), edge };
}

/** Una fruta: su malla y, en cada sitio, su color (lineal) y cuánto lleva de su dibujo, por dónde cae en su cuerpo y de qué es. `far`: la de lejos, con menos en lo que no se simplifica. */
export class Fruta {
  constructor(far = false) {
    this.far = far;
    this.m = new Mesh();
    this.X = [];
    this.K = [];
    this.A = [];
    this.out = new Map(); // (los bordes de las hojas: hacia dónde se abren, para su normal)
    this.like = new Map(); // (las hojas, tan finas: sus bordes, con los huecos del sitio de al lado)
    this.fix = false;
  }
  site(p, col, x, k) {
    this.m.P.push(p), this.m.B.push(new Map()), this.m.C.push(col.slice(0, 3)), this.A.push(col[3] ?? 1), this.X.push(x), this.K.push(k);
    return this.m.P.length - 1;
  }
  tri(a, b, c) {
    if (a !== b && b !== c && a !== c) this.m.F.push({ s: [a, b, c], uv: [[0, 0], [0, 0], [0, 0]], piece: 0, type: 0, fix: this.fix });
  }
  /** Una rejilla de sitios (filas × columnas), cerrada a lo ancho si `loop`, que mira hacia (filas × columnas) o, con `back`, al revés. */
  grid(rows, cols, at, loop, back = false) {
    const s = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => at(i, j))), P = this.m.P, q = (x, y) => Math.hypot(...P[x].map((v, n) => v - P[y][n])), T = back ? (x, y, z) => this.tri(x, z, y) : (x, y, z) => this.tri(x, y, z);
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j < (loop ? cols : cols - 1); j++) {
      const k = (j + 1) % cols, [a, b, c, d] = [s[i][j], s[i][k], s[i + 1][k], s[i + 1][j]];
      // (por su diagonal corta)
      if (q(a, c) <= q(b, d)) T(a, c, b), T(a, d, c);
      else T(a, d, b), T(b, d, c);
    }
    return s;
  }
  /**
   * Un cuerpo de revolución: `prof`, su perfil de abajo arriba ([radio, alto]); `mold(p, a, t)` lo deforma y `place(p)` lo coloca;
   * `col(p, a, t)`, su color; `skin`, de qué es; `red`, su red (la fresa y la piña: entonces su tercera coordenada dice cuánta superficie
   * deja debajo, no cuánto lleva recorrido); `rnd`, su azar.
   */
  body({ prof, seg = 120, ring = 90, mold = (p) => p, place = (p) => p, col, skin, rnd = 0.5, red = null }) {
    const T = (i) => i / ring, R = Math.max(...Array.from({ length: 101 }, (_, i) => prof(i / 100)[0])), S = [0], from = this.m.P.length;
    for (let i = 1; i <= ring; i++) {
      const [r0, y0] = prof(T(i - 1)), [r1, y1] = prof(T(i));
      S.push(S[i - 1] + Math.PI * (r0 + r1) * Math.hypot(r1 - r0, y1 - y0));
    }
    if (red && (Math.abs(S[ring] / red.s - 1) > 0.01 || Math.abs(R / red.r - 1) > 0.01)) throw new Error(`la red no es de este cuerpo: superficie ${S[ring].toFixed(4)}, radio ${R.toFixed(4)}`);
    const x = (i, a, r) => [(r / R) * Math.cos(a), (r / R) * Math.sin(a), red ? (2 * S[i]) / S[ring] - 1 : T(i), rnd];
    const pole = (i) => {
      const [, y] = prof(T(i)), p = mold([0, y, 0], 0, T(i));
      return this.site(place(p), col(p, 0, T(i)), x(i, 0, 0), skin);
    };
    const lo = pole(0), hi = pole(ring), G = this.grid(ring - 1, seg, (i, j) => {
      const a = (j / seg) * TAU, t = T(i + 1), [r, y] = prof(t), p = mold([r * Math.cos(a), y, r * Math.sin(a)], a, t);
      return this.site(place(p), col(p, a, t), x(i + 1, a, r), skin);
    }, true);
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg;
      this.tri(lo, G[0][j], G[0][k]);
      this.tri(hi, G[ring - 2][k], G[ring - 2][j]);
    }
    return { from, to: this.m.P.length };
  }
  /** Un tubo por `path` (0 a 1), de radio `rad(t, a)`, con las puntas redondeadas (`flat`: cortada en seco la del final). `fine`: como los cuerpos, para simplificarlo luego. */
  tube({ path, rad, seg = 7, ring = 7, col, skin = DE.rabo, rnd = 0.5, up = [0, 0, 1], flat = false, fine = false, far = [4, 3] }) {
    if (!fine && this.far) [seg, ring] = far;
    const old = this.fix;
    this.fix = !fine;
    const at = (t) => {
      const e = 0.004, a = path(clamp(t - e)), b = path(clamp(t + e));
      return norm(b.map((v, c) => v - a[c]));
    }, F = [];
    let U = norm(cross(at(0), up));
    for (let i = 0; i <= ring; i++) {
      // (el marco se arrastra por la curva: sin retorcerse)
      const d = at(i / ring), k = U[0] * d[0] + U[1] * d[1] + U[2] * d[2];
      U = norm(U.map((v, c) => v - d[c] * k));
      F.push({ p: path(i / ring), d, U, V: cross(U, d) });
    }
    const S = (i, a, k, push = 0) => {
      const f = F[i], t = i / ring, r = rad(t, a) * k, q = [0, 1, 2].map((c) => f.p[c] + r * (Math.cos(a) * f.U[c] + Math.sin(a) * f.V[c]) + push * f.d[c]);
      return this.site(q, col(t, a, q), [Math.cos(a), Math.sin(a), t, rnd], skin);
    };
    const r0 = rad(0, 0), r1 = rad(1, 0), mid = Array.from({ length: ring + 1 }, (_, i) => [i, 1, 0]), rows = fine ? [[0, 0.72, -0.5 * r0], ...mid, ...(flat ? [[ring, 0.86, 0.12 * r1], [ring, 0.5, 0.1 * r1]] : [[ring, 0.72, 0.5 * r1]])] : [...mid, ...(flat ? [[ring, 0.82, 0.1 * r1]] : [])];
    const G = this.grid(rows.length, seg, (i, j) => S(rows[i][0], (j / seg) * TAU, rows[i][1], rows[i][2]), true), a = S(0, 0, 0, -0.75 * r0), b = S(ring, 0, 0, flat ? 0.05 * r1 : 0.75 * r1);
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg;
      this.tri(a, G[0][j], G[0][k]);
      this.tri(b, G[rows.length - 1][k], G[rows.length - 1][j]);
    }
    this.fix = old;
  }
  /**
   * Una hoja por su nervio (`path`): `wide(t)`, lo ancha que es a cada lado; `fold`, lo que se pliega por el nervio (rad); `wave(t, s)`,
   * lo que ondula (m); `up`, hacia dónde mira su cara de arriba; `col(t, s, top)`, su color; `nu` × `nv`, sus divisiones (`far`, las de
   * lejos). Son dos caras muy juntas, cerradas por el borde: se ve por los dos lados y lleva su tinta.
   */
  leaf({ path, wide, fold = 0.3, wave = () => 0, up = [0, 1, 0], thick = 0.0014, nu = 11, nv = 6, far = [4, 2], col, skin = DE.hoja, rnd = 0.5 }) {
    if (this.far) [nu, nv] = far;
    const old = this.fix, sv = (j) => { const s = (j / nv) * 2 - 1; return nv > 4 ? Math.sign(s) * Math.abs(s) ** 0.72 : s; }, tu = (i) => (nu > 6 ? i / nu + 0.035 * Math.sin((TAU * i) / nu) * -1 : i / nu);
    this.fix = true;
    const at = (t) => {
      const e = 0.004, a = path(clamp(t - e)), b = path(clamp(t + e));
      return norm(b.map((v, c) => v - a[c]));
    };
    const F = Array.from({ length: nu + 1 }, (_, i) => {
      const t = tu(i), d = at(t), s = norm(cross(up, d));
      return { t, d, p: path(t), s, n: cross(d, s), w: Math.max(1e-4, wide(t)) };
    });
    const S = (i, j, top) => {
      const f = F[i], s = sv(j), rim = j === 0 || j === nv || i === 0 || i === nu, h = f.w * Math.abs(s) * Math.sin(fold) + wave(f.t, s) - 0.04 * f.w * Math.exp(-s * s * 60), e = rim ? 0 : thick * (1 - 0.6 * s * s) * (top ? 1 : -1);
      const k = this.site([0, 1, 2].map((c) => f.p[c] + f.s[c] * f.w * s * Math.cos(fold) + f.n[c] * (h + e)), col(f.t, s, top), [s, 0, f.t, rnd], skin);
      if (rim) this.out.set(k, i === 0 ? f.d.map((v) => -v) : i === nu ? f.d : f.s.map((v) => v * Math.sign(s)));
      return k;
    };
    for (const top of [true, false]) {
      const g = this.grid(nu + 1, nv + 1, (i, j) => S(i, j, top), false, !top);
      g.forEach((r, i) => r.forEach((s, j) => this.like.set(s, g[clamp(i, 1, nu - 1)][clamp(j, 1, nv - 1)])));
    }
    this.fix = old;
  }
  /** Una bola de triángulos iguales (un icosaedro con cada arista partida en `k`); `at(d)`: { p, col, x }, de cada dirección. */
  ball(k, at, skin) {
    const g = (1 + Math.sqrt(5)) / 2, V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]], T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], have = new Map();
    const S = (d) => {
      const n = norm(d), key = n.map((v) => Math.round(v * 1e4)).join();
      if (!have.has(key)) { const { p, col, x } = at(n); have.set(key, this.site(p, col, x, skin)); }
      return have.get(key);
    };
    for (const [a, b, c] of T) {
      const q = (i, j) => S([0, 1, 2].map((n) => V[a][n] * (k - i - j) + V[b][n] * i + V[c][n] * j));
      for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) {
        this.tri(q(i, j), q(i + 1, j), q(i, j + 1));
        if (j < k - i - 1) this.tri(q(i + 1, j), q(i + 1, j + 1), q(i, j + 1));
      }
    }
  }
  /** Mueve los sitios de un tramo hacia fuera (`h(p, n, x)`, en metros). */
  lift({ from, to }, h) {
    const N = this.m.normals();
    for (let i = from; i < to; i++) {
      const k = h(this.m.P[i], N[i], this.X[i]);
      for (let c = 0; c < 3; c++) this.m.P[i][c] += N[i][c] * k;
    }
  }
  /** La apoya: su punto más bajo, en y = 0, y centrada a lo ancho y a lo largo. */
  rest() {
    const P = this.m.P, lo = [0, 1, 2].map((c) => P.reduce((a, p) => Math.min(a, p[c]), Infinity)), hi = [0, 1, 2].map((c) => P.reduce((a, p) => Math.max(a, p[c]), -Infinity));
    for (const p of P) p[0] -= (lo[0] + hi[0]) / 2, p[1] -= lo[1], p[2] -= (lo[2] + hi[2]) / 2;
    this.size = hi.map((v, c) => v - lo[c]);
    return this;
  }
  /** Hornea los huecos, el relieve y el grosor, y la deja en listas: los cuerpos con `tris` triángulos (sin pasarse de `err`), y lo demás tal cual; fuera lo que no se ve nunca (`deep`: ni lo que casi no se ve, por donde solo salen esos rayos de cada cien; lo hondo de entre las uvas). */
  async pack(tris, err, w = 1, deep = 0, relief = 0.9) {
    const { m } = this, N = m.normals(), B = bake(m, N, Math.max(...this.size)), K = curve(m, N);
    for (const [s, q] of this.like) B[s] = { ao: B[q].ao, esc: Math.max(B[s].esc, B[q].esc), thick: 0.05 };
    for (const [s, o] of this.out) N[s] = norm(N[s].map((v, c) => 0.86 * v + 0.5 * o[c]));
    const list = (F) => {
      const used = [...new Set(F.flatMap((f) => f.s))], to = new Map(used.map((s, i) => [s, i])), n = used.length;
      const o = { n, I: Uint32Array.from(F.flatMap((f) => f.s.map((s) => to.get(s)))), P: new Float32Array(3 * n), N: new Float32Array(3 * n), C: new Float32Array(4 * n), H: new Float32Array(4 * n), X: new Float32Array(4 * n) };
      used.forEach((s, i) => {
        o.P.set(m.P[s], 3 * i), o.N.set(N[s], 3 * i), o.X.set(this.X[s], 4 * i);
        o.C.set([...m.C[s].map((v) => Math.sqrt(clamp(v))), clamp(this.A[s])], 4 * i); // (la raíz: en ocho bits, los oscuros no se escalonan)
        o.H.set([B[s].ao, clamp(0.5 + relief * K[s]), B[s].thick, (this.K[s] * 16) / 255], 4 * i);
      });
      return o;
    }, seen = m.F.filter((f) => !f.s.every((s) => B[s].esc <= deep)), a = list(seen.filter((f) => !f.fix)), b = list(seen.filter((f) => f.fix)), dense = a.I.length / 3;
    const c = await less(a, { N: [3, 0.45 * w], C: [4, 0.5 * w], H: [4, [0.4 * w, 0, 0, 4]], X: [4, [0.12 * w, 0.12 * w, 0.2 * w, 0]] }, tris, err), n = c.n + b.n, cat = (k) => { const r = new Float32Array(c[k].length + b[k].length); r.set(c[k]), r.set(b[k], c[k].length); return r; };
    const o = { n, I: Uint32Array.from([...c.I, ...b.I.map((v) => v + c.n)]), P: cat('P'), N: cat('N'), C: cat('C'), H: cat('H'), X: cat('X'), err: c.err, dense, body: c.I.length / 3 };
    // (hacia dónde se empuja su tinta: la media de las normales de los que están en el mismo sitio, como `outN` en src/style/comic.ts; ya
    // hecha, que contarla al cargar son décimas. Lo que mide es el grosor: fina, que a unos metros la corona de la piña era un borrón negro)
    const key = (i) => [0, 1, 2].map((q) => Math.round(o.P[3 * i + q] * 1e4)).join(), sum = new Map();
    o.O = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { const k = key(i), t = sum.get(k) ?? [0, 0, 0]; for (let q = 0; q < 3; q++) t[q] += o.N[3 * i + q]; sum.set(k, t); }
    for (let i = 0; i < n; i++) { const w = INK[Math.round((o.H[4 * i + 3] * 255) / 16)] ?? 0.6; o.O.set(norm(sum.get(key(i))).map((v) => v * w), 3 * i); }
    return o;
  }
}
