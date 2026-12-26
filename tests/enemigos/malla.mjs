// La malla que se esculpe: sitios (posiciones únicas, con sus huesos) y triángulos (con su dibujo en cada esquina, la pieza a la que
// pertenecen y de qué son). Subdividir la alisa (Loop); luego cada escultura mueve los sitios.
import { BufferAttribute, BufferGeometry, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

/** De qué es cada cosa (lo lee el sombreador: src/style/hide.ts). */
export const TYPE = { skin: 0, hard: 1, wet: 2, cloth: 3, metal: 4, eye: 5, hair: 6, glow: 7 };

export class Mesh {
  constructor() {
    this.P = []; // sitios: [x, y, z]
    this.B = []; // sus huesos: Map(nº de hueso → peso)
    this.C = []; // su tinte [r, g, b] (1 = como la textura)
    this.F = []; // triángulos: { s: [a, b, c], uv: [[u, v] × 3], piece, type } (y `k`, qué parte es, en los que se visten: vestir.mjs)
  }
  /** Añade una malla del GLB (soldando los vértices que están en el mismo sitio). */
  static from(P, UV, J, W, I, weld = 2e3) {
    const m = new Mesh(), at = new Map(), site = [];
    for (let i = 0; i < P.length / 3; i++) {
      const k = `${Math.round(P[3 * i] * weld)},${Math.round(P[3 * i + 1] * weld)},${Math.round(P[3 * i + 2] * weld)}`;
      let s = at.get(k);
      if (s === undefined) {
        at.set(k, (s = m.P.length));
        m.P.push([P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
        const b = new Map();
        if (J) for (let c = 0; c < 4; c++) if (W[4 * i + c] > 0.004) b.set(J[4 * i + c], (b.get(J[4 * i + c]) || 0) + W[4 * i + c]);
        m.B.push(b);
        m.C.push([1, 1, 1]);
      }
      site.push(s);
    }
    for (let t = 0; t < I.length; t += 3) {
      const s = [site[I[t]], site[I[t + 1]], site[I[t + 2]]];
      if (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]) continue;
      m.F.push({ s, uv: [0, 1, 2].map((q) => (UV ? [UV[2 * I[t + q]], UV[2 * I[t + q] + 1]] : [0, 0])), piece: 0, type: 0 });
    }
    return m;
  }
  /** Las piezas sueltas (lo que está unido): pone el número de cada una y devuelve su ficha. */
  pieces() {
    const up = this.P.map((_, i) => i), root = (a) => {
      while (up[a] !== a) a = up[a] = up[up[a]];
      return a;
    };
    for (const f of this.F) {
      up[root(f.s[1])] = root(f.s[0]);
      up[root(f.s[2])] = root(f.s[0]);
    }
    const by = new Map();
    for (const f of this.F) {
      const r = root(f.s[0]);
      let p = by.get(r);
      if (!p) by.set(r, (p = { id: by.size, n: 0, sites: new Set(), lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }));
      f.piece = p.id;
      p.n++;
      for (const s of f.s) p.sites.add(s);
    }
    const out = [...by.values()];
    for (const p of out) {
      for (const s of p.sites) for (let c = 0; c < 3; c++) {
        p.lo[c] = Math.min(p.lo[c], this.P[s][c]);
        p.hi[c] = Math.max(p.hi[c], this.P[s][c]);
      }
      p.c = [0, 1, 2].map((c) => (p.lo[c] + p.hi[c]) / 2);
      p.sites = [...p.sites];
    }
    return out;
  }
  /** Copia una pieza, con sus sitios movidos por fn. */
  clone(id, fn, { flip = false, piece, type } = {}) {
    const at = new Map(), add = [];
    for (const f of this.F) if (f.piece === id) {
      const s = f.s.map((q) => {
        if (!at.has(q)) {
          at.set(q, this.P.length);
          this.P.push(fn([...this.P[q]]));
          this.B.push(new Map(this.B[q]));
          this.C.push([...this.C[q]]);
        }
        return at.get(q);
      });
      add.push({ s: flip ? [s[0], s[2], s[1]] : s, uv: flip ? [f.uv[0], f.uv[2], f.uv[1]].map((u) => [...u]) : f.uv.map((u) => [...u]), piece: piece ?? f.piece, type: type ?? f.type, k: f.k });
    }
    this.F.push(...add);
    return [...at.values()];
  }
  /** Los sitios de una pieza (ahora). */
  sitesOf(ids) {
    const want = new Set([ids].flat()), o = new Set();
    for (const f of this.F) if (want.has(f.piece)) for (const s of f.s) o.add(s);
    return [...o];
  }
  /** Hacia dónde mira cada sitio (la media de sus caras, por su área). */
  normals(only) {
    const N = this.P.map(() => [0, 0, 0]);
    for (const f of this.F) {
      if (only && !only(f)) continue;
      const n = faceN(this.P, f.s);
      for (const s of f.s) for (let c = 0; c < 3; c++) N[s][c] += n[c];
    }
    for (const n of N) {
      const l = Math.hypot(...n) || 1;
      n[0] /= l, n[1] /= l, n[2] /= l;
    }
    return N;
  }
  /** Una vuelta de subdivisión de Loop en las piezas que diga pick(f) (las demás, igual). crease: aristas que no se redondean. */
  loop(pick, crease = () => false) {
    const E = new Map(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), sel = this.F.filter(pick), rest = this.F.filter((f) => !pick(f));
    for (const f of sel) for (let q = 0; q < 3; q++) {
      const a = f.s[q], b = f.s[(q + 1) % 3], o = f.s[(q + 2) % 3], k = key(a, b);
      let e = E.get(k);
      if (!e) E.set(k, (e = { a: Math.min(a, b), b: Math.max(a, b), o: [], sharp: false, s: -1 }));
      e.o.push(o);
    }
    for (const e of E.values()) e.sharp = e.o.length !== 2 || crease(e.a, e.b);
    const nb = new Map(), P0 = this.P.map((p) => [...p]);
    for (const e of E.values()) for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) {
      let l = nb.get(x);
      if (!l) nb.set(x, (l = { all: [], sharp: [] }));
      l.all.push(y);
      if (e.sharp) l.sharp.push(y);
    }
    for (const e of E.values()) {
      e.s = this.P.length;
      const A = P0[e.a], B = P0[e.b];
      this.P.push(e.sharp ? [0, 1, 2].map((c) => (A[c] + B[c]) / 2) : [0, 1, 2].map((c) => (3 * (A[c] + B[c]) + P0[e.o[0]][c] + P0[e.o[1]][c]) / 8));
      this.B.push(mixB(this.B[e.a], this.B[e.b]));
      this.C.push([0, 1, 2].map((c) => (this.C[e.a][c] + this.C[e.b][c]) / 2));
    }
    for (const [v, l] of nb) {
      const p = P0[v], n = l.all.length;
      if (l.sharp.length > 2 || l.sharp.length === 1) continue;
      if (l.sharp.length === 2) for (let c = 0; c < 3; c++) this.P[v][c] = 0.75 * p[c] + 0.125 * (P0[l.sharp[0]][c] + P0[l.sharp[1]][c]);
      else {
        const b = (5 / 8 - (3 / 8 + Math.cos((2 * Math.PI) / n) / 4) ** 2) / n;
        for (let c = 0; c < 3; c++) this.P[v][c] = (1 - n * b) * p[c] + b * l.all.reduce((t, q) => t + P0[q][c], 0);
      }
    }
    const mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], F = [];
    for (const f of sel) {
      const m = [0, 1, 2].map((q) => E.get(key(f.s[q], f.s[(q + 1) % 3])).s), u = [0, 1, 2].map((q) => mid(f.uv[q], f.uv[(q + 1) % 3])), k = { piece: f.piece, type: f.type, k: f.k };
      F.push({ s: [f.s[0], m[0], m[2]], uv: [f.uv[0], u[0], u[2]], ...k }, { s: [m[0], f.s[1], m[1]], uv: [u[0], f.uv[1], u[1]], ...k }, { s: [m[2], m[1], f.s[2]], uv: [u[2], u[1], f.uv[2]], ...k }, { s: [m[0], m[1], m[2]], uv: [u[0], u[1], u[2]], ...k });
    }
    this.F = [...rest, ...F];
  }
  /** La malla como geometría de Three (para lanzarle rayos). */
  bvh(only = null) {
    const g = new BufferGeometry(), p = new Float32Array(this.P.length * 3);
    this.P.forEach((q, i) => p.set(q, 3 * i));
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setIndex((only ? this.F.filter(only) : this.F).flatMap((f) => f.s));
    return new MeshBVH(g, { indirect: true });
  }
}
function mixB(a, b) {
  const o = new Map();
  for (const [k, w] of a) o.set(k, w / 2);
  for (const [k, w] of b) o.set(k, (o.get(k) || 0) + w / 2);
  return o;
}
export function faceN(P, s) {
  const [a, b, c] = s.map((i) => P[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}

// ---------------------------------------------------------------- lo que se hornea
/** Rayos repartidos por la media esfera (espiral de Fibonacci), más hacia el frente. */
const RAYS = Array.from({ length: 96 }, (_, i) => {
  const u = (i + 0.5) / 96, a = i * 2.399963, r = Math.sqrt(u), z = Math.sqrt(1 - u);
  return [r * Math.cos(a), r * Math.sin(a), z];
});
/** Lo que ve cada sitio: cuánto cielo (0 en un hueco, 1 a la vista), cuánto grosor hay detrás (0 fino, 1 macizo) y si no se le ve nunca. */
export function bake(m, N, size, floor = null, moves = null) {
  // (`moves`: las caras de lo que se mueve —brazos, patas, rabo—: lo que tapan ahora se verá al levantarlas, así que ni se quita ni queda
  // tan oscuro)
  const mob = new Set(moves ? m.F.filter(moves).flatMap((f) => f.s) : []), T = m.bvh(), T0 = mob.size ? m.bvh((f) => !moves(f)) : T, ray = new Ray(), o = new Vector3(), d = new Vector3(), far = 0.55 * size, out = [];
  for (let i = 0; i < m.P.length; i++) {
    const n = N[i], p = m.P[i], up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const tx = norm(cross(up, n)), ty = cross(n, tx);
    o.set(p[0] + n[0] * 0.006 * size, p[1] + n[1] * 0.006 * size, p[2] + n[2] * 0.006 * size);
    let sky = 0, sky0 = 0, esc = 0;
    const own = mob.has(i);
    for (const r of RAYS) {
      d.set(tx[0] * r[0] + ty[0] * r[1] + n[0] * r[2], tx[1] * r[0] + ty[1] * r[1] + n[1] * r[2], tx[2] * r[0] + ty[2] * r[1] + n[2] * r[2]);
      ray.origin.copy(o);
      ray.direction.copy(d);
      const h = T.raycastFirst(ray, 2);
      let t = h ? h.distance : Infinity;
      if (floor !== null && d.y < -1e-3) t = Math.min(t, Math.max(0, (floor - o.y) / d.y) * 1.6);
      const open = t >= far ? 1 : (t / far) ** 0.7;
      sky += open;
      if (T0 === T || own) {
        if (!h || own) esc++;
        sky0 += open;
      } else {
        const h0 = h && T0.raycastFirst(ray, 2);
        let t0 = h0 ? h0.distance : Infinity;
        if (floor !== null && d.y < -1e-3) t0 = Math.min(t0, Math.max(0, (floor - o.y) / d.y) * 1.6);
        if (!h0) esc++;
        sky0 += t0 >= far ? 1 : (t0 / far) ** 0.7;
      }
    }
    // el grosor: cuánto se tarda en salir por el otro lado
    ray.origin.set(p[0] - n[0] * 0.004 * size, p[1] - n[1] * 0.004 * size, p[2] - n[2] * 0.004 * size);
    ray.direction.set(-n[0], -n[1], -n[2]);
    const b = T.raycastFirst(ray, 2);
    out.push({ ao: (0.35 * sky + 0.65 * sky0) / RAYS.length, hid: esc === 0, esc: esc / RAYS.length, thick: b ? Math.min(1, b.distance / (0.25 * size)) : 1 });
  }
  return out;
}
/** Lo hundido o saliente de cada sitio respecto a sus vecinos (−1 hueco, 0 llano, 1 arista). */
export function curve(m, N) {
  const S = m.P.map(() => [0, 0]);
  for (const f of m.F) for (let q = 0; q < 3; q++) {
    const a = f.s[q], b = f.s[(q + 1) % 3], A = m.P[a], B = m.P[b], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...e) || 1;
    for (const [x, sg] of [[a, 1], [b, -1]]) {
      S[x][0] -= (sg * (e[0] * N[x][0] + e[1] * N[x][1] + e[2] * N[x][2])) / l;
      S[x][1]++;
    }
  }
  return S.map(([v, n]) => (n ? v / n : 0));
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Las caras de cada sitio partidas donde hay arista viva: las esquinas de cada vértice que se pinta (posición, dibujo y normal). */
export function corners(m, { crease = 62, smoothType = null, split = false } = {}) {
  const cs = Math.cos((crease * Math.PI) / 180), at = m.P.map(() => []);
  const fn = m.F.map((f) => faceN(m.P, f.s)), un = fn.map(norm);
  m.F.forEach((f, i) => f.s.forEach((s) => at[s].push(i)));
  const V = [], I = [], keyOf = new Map();
  m.F.forEach((f, i) => f.s.forEach((s, q) => {
    const n = [0, 0, 0], soft = smoothType?.(f);
    for (const k of at[s]) if (m.F[k].type === f.type || soft) if (soft || un[k][0] * un[i][0] + un[k][1] * un[i][1] + un[k][2] * un[i][2] > cs) for (let c = 0; c < 3; c++) n[c] += fn[k][c];
    const u = norm(n), id = `${s}|${f.type}|${Math.round(f.uv[q][0] * 4096)},${Math.round(f.uv[q][1] * 4096)}|${u.map((x) => Math.round(x * 40)).join()}|${f.col ? f.col[q].map((x) => Math.round(x * 90)).join() : ''}${split ? '|' + f.k : ''}`;
    let v = keyOf.get(id);
    if (v === undefined) {
      keyOf.set(id, (v = V.length));
      V.push({ s, uv: f.uv[q], n: u, type: f.type, col: f.col?.[q], k: f.k });
    }
    I.push(v);
  }));
  return { V, I };
}

// ---------------------------------------------------------------- ruido (siempre el mismo)
const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruido suave de −1 a 1. */
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), a = f(x - X), b = f(y - Y), c = f(z - Z), l = (p, q, t) => p + (q - p) * t;
  const e = (i, j, k) => hash(X + i, Y + j, Z + k);
  return 2 * l(l(l(e(0, 0, 0), e(1, 0, 0), a), l(e(0, 1, 0), e(1, 1, 0), a), b), l(l(e(0, 0, 1), e(1, 0, 1), a), l(e(0, 1, 1), e(1, 1, 1), a), b), c) - 1;
}
export const fbm = (p, k = 1, oct = 3, seed = 0) => {
  let v = 0, a = 0.5, f = k;
  for (let i = 0; i < oct; i++, a *= 0.5, f *= 2.03) v += a * noise(p[0] * f + seed * 7.3 + i * 11.7, p[1] * f - seed * 3.1, p[2] * f + seed * 5.9);
  return v;
};
/** Pliegues: crestas finas donde el ruido cruza el cero (0 a 1). */
export const ridge = (p, k = 1, oct = 2, seed = 0) => {
  let v = 0, a = 0.6, f = k;
  for (let i = 0; i < oct; i++, a *= 0.45, f *= 2.1) v += a * (1 - Math.abs(noise(p[0] * f + seed * 5.1, p[1] * f + seed * 2.7 + i * 9.1, p[2] * f - seed * 4.3))) ** 3;
  return v;
};
/** Celdas (escamas, placas, verrugas): la distancia a la más cercana, lo que falta para la segunda y el azar de la celda. */
export function cells(p, k = 1, seed = 0) {
  const q = [p[0] * k + seed * 3.7, p[1] * k + seed * 1.9, p[2] * k - seed * 2.3], X = q.map(Math.floor);
  let d1 = 9, d2 = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) {
    const a = X[0] + i, b = X[1] + j, c = X[2] + l, d = Math.hypot(a + hash(a, b, c) - q[0], b + hash(a + 31, b, c) - q[1], c + hash(a, b + 17, c) - q[2]);
    if (d < d1) {
      d2 = d1;
      d1 = d;
      id = hash(a, b, c + 53);
    } else if (d < d2) d2 = d;
  }
  return { d: d1, edge: d2 - d1, id };
}
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;
/** Azar fijo: el mismo para la misma semilla. */
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
