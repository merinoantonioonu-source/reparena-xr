// El taller de chapa de los robots: cajas con los cantos matados, chapas recortadas, tubos, cables y cilindros hidráulicos, pegados cada
// uno a su hueso. En reposo ningún hueso está girado: el sitio de una pieza es el de su hueso más lo que se diga.
//
// Lo que el sombreador (src/style/hide.ts, «la chapa») necesita para gastarla va en la malla: de qué está hecha (`K`, en el tercer número
// de `_HIDE`) y, en las coordenadas de textura, dónde cae cada punto dentro de su chapa: la parte entera es lo que mide la chapa (cm) y la
// decimal, a cuánto está de su borde (m). Así los desconchones salen de los cantos y los remaches van en fila junto a ellos.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { limb } from './miembros.mjs';
import { Mesh, mix, TYPE } from './malla.mjs';

/** De qué está hecha una pieza de metal (en cuartos, que es como viaja). */
export const K = { steel: 0, iron: 0.25, chrome: 0.5, hazard: 0.75, paint: 1 };
/** Sin bordes (tubos, bolas, púas): lejos de todo canto. */
const FAR = 99.5, code = (len) => Math.min(98, Math.max(2, Math.round(len * 100))), E0 = 0.004;

/** Una chapa pequeña se dibuja como si midiera el doble: si no, el canto gastado se la comería entera. */
const grow = (len) => Math.max(1, Math.min(2.4, 0.12 / len));
/** Un punto a `x` m del borde de una chapa de `len` m (redondeada a centímetros: la medida, a su escala). */
const inside = (len, x) => {
  const c = code(len * grow(len));
  return c + E0 + (Math.max(0, Math.min(len, x)) * c * 0.01) / len;
};
const rotM = (r) => new Matrix4().makeRotationFromEuler(new Euler(r[0] ?? 0, r[1] ?? 0, r[2] ?? 0));

export class Shop {
  /** bones: [nombre, padre, x, y, z] (desde su padre). far: la versión de lejos (sin cantos ni lo que mida menos de cuatro dedos). */
  constructor(bones, far = false) {
    this.far = far;
    this.m = new Mesh();
    this.bones = [];
    this.at = {};
    this.n = 0;
    this.kindOf = new Map(); // (de cada pieza: 'limb', lo que se mueve; 'body', el tronco; 'lamp', una luz, que se queda redonda)
    this.lit = []; // (los halos: [hueso, x, y, z, tamaño, color])
    this.links = []; // (los cilindros hidráulicos: src/… los hace `link`, los orienta el gesto)
    this.torso = new Set(['hips', 'spine', 'chest']);
    for (const b of bones) this.bone(...b);
  }
  bone(name, parent, x, y, z) {
    const up = parent ? this.at[parent] : [0, 0, 0];
    this.at[name] = [up[0] + x, up[1] + y, up[2] + z];
    this.bones.push({ name, parent, off: [x, y, z], at: this.at[name] });
  }
  // una pieza nueva: sus puntos (en lo suyo), sus caras con su dibujo y dónde va
  put(bone, M, pts, faces, { at = [0, 0, 0], rot = [0, 0, 0], warp = null, fix = true } = {}) {
    const R = rotM(rot), o = this.at[bone], id = this.n++, base = this.m.P.length, v = new Vector3(), w = new Map([[bone, 1]]);
    const L = pts.map((p) => (warp ? warp([...p]) : p));
    for (const p of L) {
      v.set(...p).applyMatrix4(R);
      this.m.P.push([v.x + at[0] + o[0], v.y + at[1] + o[1], v.z + at[2] + o[2]]);
      this.m.B.push(w);
      this.m.C.push([...M.c]);
    }
    // (convexas: cada cara, mirando hacia fuera)
    const c = L.reduce((a, p) => [a[0] + p[0] / L.length, a[1] + p[1] / L.length, a[2] + p[2] / L.length], [0, 0, 0]);
    for (const [s, uv] of faces) {
      const [a, b, d] = s.map((i) => L[i]), n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      if (Math.hypot(...n) < 1e-10) continue;
      const out = !fix || n[0] * (a[0] + b[0] + d[0] - 3 * c[0]) + n[1] * (a[1] + b[1] + d[1] - 3 * c[1]) + n[2] * (a[2] + b[2] + d[2] - 3 * c[2]) >= 0;
      this.m.F.push({ s: (out ? s : [s[0], s[2], s[1]]).map((i) => i + base), uv: out ? uv : [uv[0], uv[2], uv[1]], piece: id, type: M.t, k: M.k });
    }
    this.kindOf.set(id, M.t === TYPE.glow ? 'lamp' : this.torso.has(bone) ? 'body' : 'limb');
    return this;
  }
  /** Una caja con los cantos matados (b, m): `top`, lo que mide arriba respecto a abajo; `lean`, lo que se corre arriba; `warp`, una deformación. */
  box(bone, M, [w, h, d], { at, rot, b = 0.009, top = [1, 1], lean = [0, 0], cell = 0.13, warp = null } = {}) {
    if (this.far && Math.max(w, h, d) < 0.07) return this;
    b = this.far || Math.max(w, h, d) < 0.1 ? 0 : Math.min(b, w * 0.3, h * 0.3, d * 0.3);
    const L = [w, h, d], S = L.map((l) => {
      const e = l / 2 - b, n = Math.max(1, Math.round((2 * e) / (this.far ? cell * 2 : cell)));
      return Array.from({ length: n + 1 }, (_, i) => -e + (2 * e * i) / n);
    });
    const pts = [], faces = [], key = new Map(), site = (ax, sg, iu, iv) => {
      const k = `${ax},${sg},${iu},${iv}`;
      if (key.has(k)) return key.get(k);
      const u = (ax + 1) % 3, v = (ax + 2) % 3, p = [0, 0, 0];
      p[ax] = (sg * L[ax]) / 2;
      p[u] = S[u][iu];
      p[v] = S[v][iv];
      key.set(k, pts.length);
      pts.push(p);
      return pts.length - 1;
    }, uv = (ax, iu, iv) => {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      return [inside(L[u], S[u][iu] + L[u] / 2), inside(L[v], S[v][iv] + L[v] / 2)];
    }, quad = (a, b2, c, e, ua, ub, uc, ue) => faces.push([[a, b2, c], [ua, ub, uc]], [[a, c, e], [ua, uc, ue]]);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (let i = 0; i < S[u].length - 1; i++) for (let j = 0; j < S[v].length - 1; j++) quad(site(ax, sg, i, j), site(ax, sg, i + 1, j), site(ax, sg, i + 1, j + 1), site(ax, sg, i, j + 1), uv(ax, i, j), uv(ax, i + 1, j), uv(ax, i + 1, j + 1), uv(ax, i, j + 1));
    }
    // (los cantos y las esquinas: su dibujo, 0, que es «canto»)
    const z = [E0, E0];
    if (b) for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3; // (el canto va a lo largo de `a`, entre la cara de u y la de v)
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const eu = su < 0 ? 0 : S[u].length - 1, ev = sv < 0 ? 0 : S[v].length - 1;
        const A = (i) => site(u, su, ev, i), B = (i) => site(v, sv, i, eu); // (cara de u: sus ejes son v y a; cara de v: a y u)
        for (let i = 0; i < S[a].length - 1; i++) quad(A(i), A(i + 1), B(i + 1), B(i), z, z, z, z);
      }
    }
    if (b) for (const sx of [0, 1]) for (const sy of [0, 1]) for (const sz of [0, 1]) {
      const i = [sx ? S[0].length - 1 : 0, sy ? S[1].length - 1 : 0, sz ? S[2].length - 1 : 0], g = [sx ? 1 : -1, sy ? 1 : -1, sz ? 1 : -1];
      faces.push([[site(0, g[0], i[1], i[2]), site(1, g[1], i[2], i[0]), site(2, g[2], i[0], i[1])], [z, z, z]]);
    }
    return this.put(bone, M, pts, faces, { at, rot, warp: (p) => {
      const t = p[1] / h + 0.5;
      p[0] = p[0] * mix(1, top[0], t) + lean[0] * t;
      p[2] = p[2] * mix(1, top[1], t) + lean[1] * t;
      return warp ? warp(p) : p;
    } });
  }
  /** Una chapa recortada: el contorno (convexo, en el plano de frente, contra las agujas), el grueso, el canto. (Por detrás, lisa: da al
   * cuerpo.) */
  plate(bone, M, poly, t, { at, rot, b = 0.006, warp = null, dome = 0 } = {}) {
    if (this.far) b = 0;
    const n = poly.length, c = [0, 1].map((q) => poly.reduce((a, p) => a + p[q], 0) / n), pts = [], faces = [];
    // (hacia dentro, cada lado paralelo a sí mismo)
    const inset = (e) => poly.map((p, i) => {
      const a = poly[(i + n - 1) % n], q = poly[(i + 1) % n], d0 = [p[0] - a[0], p[1] - a[1]], d1 = [q[0] - p[0], q[1] - p[1]], l0 = Math.hypot(...d0), l1 = Math.hypot(...d1);
      const n0 = [-d0[1] / l0, d0[0] / l0], n1 = [-d1[1] / l1, d1[0] / l1], s = [n0[0] + n1[0], n0[1] + n1[1]], k = e / Math.max(0.25, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
      return [p[0] + s[0] * k, p[1] + s[1] * k];
    });
    const r = Math.min(...poly.map((p, i) => {
      const q = poly[(i + 1) % n], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d);
      return Math.abs((c[0] - p[0]) * d[1] - (c[1] - p[1]) * d[0]) / l;
    })), s = Math.min(0.016, r * 0.35), bv = Math.min(b, r * 0.3, t * 0.35), W = (d) => [FAR, 98 + E0 + (this.far ? 0.04 : Math.min(0.48, d * grow(2 * r)))];
    const ring = (o, z, up = 0) => {
      const i0 = pts.length;
      for (const p of o) pts.push([p[0], p[1], z + up]);
      return i0;
    }, band = (a, b2, ua, ub) => {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        faces.push([[a + i, a + j, b2 + j], [ua, ua, ub]], [[a + i, b2 + j, b2 + i], [ua, ub, ub]]);
      }
    };
    const edge = [E0, E0], z = t / 2, k = ring(poly, -z), m0 = pts.length;
    pts.push([c[0], c[1], -z]);
    for (let i = 0; i < n; i++) faces.push([[k + i, k + ((i + 1) % n), m0], [W(0), W(0), W(Math.min(0.45, r))]]);
    const o = ring(poly, z - bv), f = bv ? ring(inset(bv), z) : o;
    band(k, o, W(0), W(0.002));
    if (bv) band(o, f, edge, edge);
    const q = dome && !this.far ? ring(inset(bv + s), z, dome * 0.3) : f, m1 = pts.length;
    pts.push([c[0], c[1], z + dome]);
    if (q !== f) band(f, q, W(0), W(s));
    for (let i = 0; i < n; i++) faces.push([[q + i, q + ((i + 1) % n), m1], [W(q !== f ? s : 0), W(q !== f ? s : 0), W(Math.min(0.45, r))]]);
    return this.put(bone, M, pts, faces, { at, rot, warp });
  }
  /** Un tubo o un disco (de pie, a lo largo de y): los radios de arriba y de abajo y el largo. `prof`: [[y de 0 a 1, radio]…], un torneado.
   * `ends`: qué tapas lleva (1, la de abajo; 2, la de arriba; 3, las dos; 0, ninguna). */
  cyl(bone, M, rt, rb, h, { at, rot, seg = 10, b = 0, prof = null, warp = null, ends = 3 } = {}) {
    if (this.far) {
      if (Math.max(rt * 2, h) < 0.07) return this;
      seg = Math.min(6, seg);
      b = 0;
      if (prof && prof.length > 4) prof = [prof[0], ...prof.slice(1, -1).filter((_, i) => i % 3 === 1), prof[prof.length - 1]];
    }
    const bv = Math.min(b, h * 0.3, rt * 0.4 || 1, rb * 0.4 || 1), R = [];
    if (prof) for (const [y, r] of prof) R.push([y * h - h / 2, r]);
    else if (bv) R.push([-h / 2, rb - bv], [-h / 2 + bv, rb], [h / 2 - bv, rt], [h / 2, rt - bv]);
    else R.push([-h / 2, rb], [h / 2, rt]);
    const pts = [], faces = [], ring = R.map(([y, r]) => {
      const i0 = pts.length;
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 2 * Math.PI;
        pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      return i0;
    }), W = (y) => [FAR, inside(h, y + h / 2)], edge = [E0, E0];
    R.forEach(([y], q) => {
      if (!q) return;
      const e = !prof && bv && (q === 1 || q === R.length - 1), u0 = e ? edge : W(R[q - 1][0]), u1 = e ? edge : W(y);
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg;
        faces.push([[ring[q - 1] + i, ring[q] + j, ring[q - 1] + j], [u0, u1, u0]], [[ring[q - 1] + i, ring[q] + i, ring[q] + j], [u0, u1, u1]]);
      }
    });
    for (const q of [0, R.length - 1]) {
      if (!(ends & (q ? 2 : 1))) continue;
      const m = pts.length, [y, r] = R[q], u0 = [FAR, 98 + E0], u1 = [FAR, 98 + E0 + r];
      pts.push([0, y, 0]);
      for (let i = 0; i < seg; i++) faces.push(q ? [[ring[q] + i, m, ring[q] + ((i + 1) % seg)], [u0, u1, u0]] : [[ring[q] + i, ring[q] + ((i + 1) % seg), m], [u0, u0, u1]]);
    }
    return this.put(bone, M, pts, faces, { at, rot, warp, fix: false });
  }
  /** Una bola (o un huevo), con su escultura: `warp` recibe cada punto ya a su tamaño. */
  orb(bone, M, [rx, ry, rz], { at, rot, seg = 9, rings = 6, warp = null } = {}) {
    if (this.far) {
      if (rx < 0.03) return this;
      seg = Math.max(6, Math.round(seg * 0.5));
      rings = Math.max(4, Math.round(rings * 0.5));
    }
    const pts = [[0, ry, 0]], faces = [], u = [FAR, FAR];
    for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = (i / rings) * Math.PI, g = (j / seg) * 2 * Math.PI;
      pts.push([rx * Math.sin(a) * Math.sin(g), ry * Math.cos(a), rz * Math.sin(a) * Math.cos(g)]);
    }
    pts.push([0, -ry, 0]);
    const V = (i, j) => (i === 0 ? 0 : i === rings ? pts.length - 1 : 1 + (i - 1) * seg + (j % seg));
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) faces.push([[V(i, j), V(i + 1, j), V(i + 1, j + 1)], [u, u, u]], [[V(i, j), V(i + 1, j + 1), V(i, j + 1)], [u, u, u]]);
    return this.put(bone, M, pts, faces, { at, rot, warp, fix: false });
  }
  // (lo que sale de un tubo por unos puntos: cables, costillas, púas; sus sitios, con su color y su material)
  tube(M, make, kind = 'limb') {
    const id = this.n++, p0 = this.m.P.length, f0 = this.m.F.length;
    make(id);
    for (let i = p0; i < this.m.P.length; i++) this.m.C[i] = [...M.c];
    for (let i = f0; i < this.m.F.length; i++) this.m.F[i].k = M.k;
    this.kindOf.set(id, kind);
    return this;
  }
  /** Un cable o un tubo curvo: los puntos, en lo de su hueso ([hueso, x, y, z, radio]) o a caballo entre dos ([{a: 0.5, b: 0.5}, …]: entonces,
   * en lo del primero). */
  pipe(M, path, { seg = 5, sub = 2, f = 1, up = [0, 0, 1], cap = 0.5 } = {}) {
    if (this.far) {
      if (path[0][4] < 0.012) return this;
      seg = 4;
      sub = 1;
    }
    return this.tube(M, (piece) => limb(this.m, { path: path.map(([b, x, y, z, r]) => {
      const w = typeof b === 'string' ? { [b]: 1 } : b, o = this.at[Object.keys(w)[0]];
      return { p: [o[0] + x, o[1] + y, o[2] + z], r, f, b: new Map(Object.entries(w)) };
    }), seg, sub, piece, type: M.t, uv: [FAR, FAR], up, cap }), path.every((q) => this.torso.has(q[0])) ? 'body' : 'limb');
  }
  /** Una púa, un cuerno, un diente o una garra: de `at` hacia `dir`, curvada hacia `bend`. n: en cuántos tramos (1, un pincho recto). */
  spike(bone, M, at, dir, len, r, { bend = [0, -1, 0], curl = 0, flat = 1, seg = 5, n = curl ? 2 : 1 } = {}) {
    if (this.far) {
      if (len < 0.07) return this;
      seg = Math.min(4, seg);
      n = Math.min(2, n);
    }
    const o = this.at[bone], l = Math.hypot(...dir), d = dir.map((x) => x / l), P = (t) => [0, 1, 2].map((q) => o[q] + at[q] + d[q] * len * t + bend[q] * curl * len * t * t), b = new Map([[bone, 1]]);
    const path = [[-0.16, 1], ...Array.from({ length: n }, (_, i) => [(i + 1) / (n + 0.35), (1 - ((i + 1) / (n + 0.35)) ** 1.35) * 0.98])].map(([t, k]) => ({ p: P(t), r: r * k, f: flat, b }));
    const tip = P(1), e = path[path.length - 1], cap = Math.hypot(...tip.map((x, q) => x - e.p[q])) / Math.max(1e-4, e.r);
    return this.tube(M, (piece) => limb(this.m, { path, seg, sub: 1, piece, type: M.t, uv: [FAR, FAR], up: Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], cap }), this.torso.has(bone) ? 'body' : 'limb');
  }
  /** Un cilindro hidráulico de un hueso a otro (dónde se engancha en cada uno): la camisa cuelga de `a` y el vástago, de `b`; siempre se
   * miran (los gira cada gesto: `Body.pistons`). */
  link(name, a, pa, b, pb, r, tubeM, rodM) {
    const A = this.at[a].map((x, q) => x + pa[q]), B = this.at[b].map((x, q) => x + pb[q]), d = A.map((x, q) => B[q] - x), L = Math.hypot(...d), n1 = name + 'a', n2 = name + 'b';
    this.bone(n1, a, ...pa);
    this.bone(n2, b, ...pb);
    this.links.push({ a: n1, b: n2, dir: d.map((x) => x / L) });
    const u = d.map((x) => x / L), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...u)), e = new Euler().setFromQuaternion(q), rot = [e.x, e.y, e.z];
    if (this.far) return this.cyl(n1, tubeM, r, r, L * 0.95, { at: u.map((x) => x * L * 0.5), rot, seg: 5, ends: 0 });
    this.orb(n1, tubeM, [r * 1.35, r * 1.35, r * 1.35], { seg: 6, rings: 4 }).cyl(n1, tubeM, r, r, L * 0.56, { at: u.map((x) => x * L * 0.3), rot, seg: 7, ends: 2 });
    this.cyl(n2, rodM, r * 0.55, r * 0.55, L * 0.72, { at: u.map((x) => -x * L * 0.36), rot, seg: 6, ends: 0 });
    return this;
  }
  /** Una luz con su halo (el halo, en su propio hueso: crece y se apaga con su ánimo, src/style/flesh.ts). */
  lamp(bone, x, y, z, size, color) {
    const n = 'Luz' + (this.lit.length + 1);
    this.bone(n, bone, x, y, z);
    this.lit.push({ bone: n, size, color });
    return this;
  }
}
export const metal = (k, c) => ({ t: TYPE.metal, k, c });
export const glow = (c) => ({ t: TYPE.glow, k: 0, c });
