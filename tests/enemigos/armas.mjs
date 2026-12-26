// Las tres armas que lanzan los robots de Arcos (pedido del usuario: «una espada que viaja volando al usuario sin que su hoja pudiera
// cortar, sino que es como si fuera a golpear con la parte plana»). Son las mismas de siempre —el sable del Capitán, la espada del
// tiburón y el ancla de la isla pirata— con su mismo contorno, medido en los modelos originales, pero forjadas: el filo afilado de
// verdad y brillante, el lomo grueso, la acanaladura, la guarda con su vuelta, el puño de cuero y, en el ancla, sus uñas y su herrumbre.
//
// Todas, igual de puestas, que es lo que hace falta para que corten al girar (src/modes/arcs/blade-look.ts): la hoja, a lo largo de +x;
// el filo, hacia +z; el plano de la hoja, el del giro (y es su eje); y el origen, en su centro de masas, que es alrededor de donde da
// vueltas algo lanzado: por eso la punta barre más que el pomo. `grip`: dónde se agarran (m, en x).
import { ShapeUtils, Vector2 } from 'three';
import { K, metal, Shop } from './chapa.mjs';
import { limb } from './miembros.mjs';
import { mix, noise, smooth, TYPE } from './malla.mjs';

const FAR = 99.5, UV = [FAR, FAR], hx = Math.PI / 2, B1 = new Map([['arma', 1]]);
const steel = metal(K.steel, [0.36, 0.37, 0.41]), dark = metal(K.steel, [0.1, 0.105, 0.12]), keen = metal(K.chrome, [0.66, 0.68, 0.74]), brass = metal(K.chrome, [0.6, 0.39, 0.13]), iron = metal(K.steel, [0.17, 0.165, 0.17]), worn = metal(K.steel, [0.42, 0.42, 0.45]);
const leather = { t: TYPE.skin, k: 1, c: [0.15, 0.06, 0.026] }, wood = { t: TYPE.hard, k: 1, c: [0.17, 0.075, 0.035] };

/** Una curva suave que pasa por unos puntos ([x, y…]; los que llevan `true` al final, de esquina): su valor en x. */
function curve(P) {
  const m = P.map((p, i) => {
    if (i === 0 || i === P.length - 1 || p[p.length - 1] === true) return null;
    const a = P[i - 1], b = P[i + 1];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    let i = 0;
    while (i < P.length - 2 && x > P[i + 1][0]) i++;
    const [x0, y0] = P[i], [x1, y1] = P[i + 1], h = x1 - x0, t = Math.max(0, Math.min(1, (x - x0) / h)), s = (y1 - y0) / h, a = (m[i] ?? s) * h, b = (m[i + 1] ?? s) * h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * a + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * b;
  };
}

class Forge extends Shop {
  constructor() {
    super([['arma', null, 0, 0, 0]]);
    this.sheet = true;
  }
  // puntos y caras sueltas (las caras, contra las agujas vistas desde fuera), cada una con su metal
  raw(pts, faces) {
    const id = this.n++, base = this.m.P.length;
    for (const [p, M] of pts) this.m.P.push(p), this.m.B.push(B1), this.m.C.push([...M.c]);
    for (const [s, M] of faces) this.m.F.push({ s: s.map((i) => i + base), uv: [[...UV], [...UV], [...UV]], piece: id, type: M.t, k: M.k });
    this.kindOf.set(id, 'body');
    return this;
  }
  /** Una hoja forjada: en cada corte (x), un perfil de puntos [z, y (medio grueso), metal] del filo al lomo; por el otro lado, igual. El
   * primero (el filo) y, si va en punta, el último son uno solo. */
  blade(xs, section) {
    const pts = [], faces = [], rings = xs.map((x) => {
      const S = section(x), up = [], dn = [];
      S.forEach(([z, y, M], i) => {
        up.push(pts.push([[x, y, z], M]) - 1);
        if (i === 0) dn.push(up[0]);
        else dn.push(pts.push([[x, -y, z], M]) - 1);
      });
      return { up, dn, M: S.map((s) => s[2]) };
    });
    for (let k = 1; k < rings.length; k++) {
      const A = rings[k - 1], B = rings[k], n = A.up.length;
      for (let i = 1; i < n; i++) {
        // (el metal de cada tira, el de su punto de más adentro: el filo, brillante; lo demás, no)
        const M = A.M[i];
        faces.push([[A.up[i - 1], B.up[i - 1], B.up[i]], M], [[A.up[i - 1], B.up[i], A.up[i]], M], [[A.dn[i - 1], B.dn[i], B.dn[i - 1]], M], [[A.dn[i - 1], A.dn[i], B.dn[i]], M]);
      }
      const e = n - 1, M = A.M[e];
      faces.push([[A.up[e], B.up[e], B.dn[e]], M], [[A.up[e], B.dn[e], A.dn[e]], M]);
    }
    for (const [R, d] of [[rings[0], 1], [rings[rings.length - 1], -1]]) for (let i = 1; i < R.up.length; i++) {
      // (las tapas de los extremos)
      const q = [[R.up[i - 1], R.up[i], R.dn[i]], [R.up[i - 1], R.dn[i], R.dn[i - 1]]];
      for (const s of q) if (new Set(s).size === 3) faces.push([d > 0 ? s : [s[0], s[2], s[1]], R.M[i]]);
    }
    return this.raw(pts, faces);
  }
  /** Una hoja recortada: el contorno ([x, z, lo ancho de su bisel, medio grueso en el borde: 0, afilado]…), el medio grueso (una función de x)
   * y sus agujeros ([x, z, radio, hondo: 0, pasante]). Lo afilado, brillante. */
  slab(line, h, M, holes = []) {
    const n = line.length, P = line.map((q) => new Vector2(q[0], q[1])), pts = [], faces = [], turn = ShapeUtils.isClockWise(P);
    if (turn) line = [...line].reverse(), P.reverse();
    const keenAt = (i) => (line[i][3] + line[(i + 1) % n][3] < 0.002 ? keen : M), into = (i, j) => {
      const d = P[j].clone().sub(P[i]).normalize();
      return new Vector2(-d.y, d.x);
    }, Q = P.map((p, i) => {
      const a = into((i + n - 1) % n, i), b = into(i, (i + 1) % n), k = Math.max(0.35, 1 + a.dot(b));
      return p.clone().addScaledVector(a.add(b), line[i][2] / k);
    });
    const ring = (o, y, m) => o.map((p, i) => pts.push([[p.x, y(p, i), p.y], typeof m === 'function' ? m(i) : m]) - 1), sharp = (i) => (line[i][3] < 0.001 ? keen : M);
    let rim = null;
    for (const s of [1, -1]) {
      const T = (a, b, c, m) => faces.push([s > 0 ? [a, c, b] : [a, b, c], m]), E = ring(P, (_, i) => s * Math.max(0.0004, line[i][3]), sharp), O = ring(Q, (p) => s * h(p.x), sharp), F = ring(Q, (p) => s * h(p.x), M);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, m = keenAt(i);
        T(E[i], E[j], O[j], m), T(E[i], O[j], O[i], m);
      }
      // (el canto de alrededor, entre los dos bordes)
      if (rim) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, m = keenAt(i);
        faces.push([[rim[i], rim[j], E[j]], m], [[rim[i], E[j], E[i]], m]);
      }
      rim = E;
      const H = holes.map(([x, z, r, deep]) => {
        const seg = 18, round = (k) => Array.from({ length: seg }, (_, i) => new Vector2(x + k * r * Math.cos((-i / seg) * 2 * Math.PI), z + k * r * Math.sin((-i / seg) * 2 * Math.PI))), c = round(1), c2 = round(1 - 0.006 / r);
        const top = ring(c, (p) => s * h(p.x), M), cut = ring(c2, (p) => s * (h(p.x) - 0.005), keen), end = ring(c2, () => (deep ? s * (h(x) - deep) : 0), dark);
        for (let k = 0; k < seg; k++) {
          const j = (k + 1) % seg;
          T(top[k], cut[j], top[j], keen), T(top[k], cut[k], cut[j], keen), T(cut[k], end[j], cut[j], dark), T(cut[k], end[k], end[j], dark);
        }
        if (deep) for (let k = 1; k < seg - 1; k++) T(end[0], end[k + 1], end[k], dark);
        return { c, top };
      });
      const flat = [...F, ...H.flatMap((o) => o.top)];
      for (const f of ShapeUtils.triangulateShape(Q, H.map((o) => o.c))) T(flat[f[0]], flat[f[1]], flat[f[2]], M);
    }
    return this.raw(pts, faces);
  }
  /** Una barra curva por unos puntos [x, z, radio], aplastada (`f`: lo que crece en y). `loop`: cerrada. */
  bar(M, path, { f = 1, seg = 7, sub = 3, cap = 0.5, y = 0 } = {}) {
    return this.tube(M, (piece) => limb(this.m, { path: path.map(([x, z, r, g]) => ({ p: [x, y, z], r, f: g ?? f, b: B1 })), seg, sub, piece, type: M.t, uv: UV, up: [0, 1, 0], cap }), 'body');
  }
  /** Un torneado a lo largo de x: [x, radio]…; `oval`: lo que se aplasta en y. */
  turn(M, prof, { seg = 12, oval = 1, ends = 3 } = {}) {
    const x0 = prof[0][0], L = prof[prof.length - 1][0] - x0;
    return this.cyl('arma', M, 0, 0, L, { at: [x0 + L / 2, 0, 0], rot: [0, 0, -hx], seg, ends, prof: prof.map(([x, r]) => [(x - x0) / L, r]), warp: oval === 1 ? null : (p) => [p[0] * oval, p[1], p[2]] }); // (en lo suyo, y va a lo largo y x, al grueso)
  }
}

/** El sable del Capitán: curvo, ancho hacia la punta, con el contrafilo recortado y la guarda dorada de una sola vuelta. */
function cutlass() {
  const S = new Forge(), tip = 0.86, notch = 0.624;
  const edge = curve([[0.25, 0.058], [0.281, 0.061], [0.353, 0.062], [0.426, 0.0553], [0.498, 0.041], [0.546, 0.0275], [0.594, 0.0095], [0.624, -0.0035], [0.666, -0.0245], [0.714, -0.0505], [0.763, -0.083], [0.811, -0.125], [0.837, -0.156], [tip, -0.192]]);
  const back = curve([[0.25, -0.05], [0.281, -0.05], [0.353, -0.059], [0.426, -0.075], [0.498, -0.1], [0.546, -0.128], [0.594, -0.165], [notch, -0.193, true], [0.666, -0.176], [0.714, -0.1635], [0.763, -0.164], [0.811, -0.1745], [0.837, -0.184], [tip, -0.1935]]);
  const thick = curve([[0.25, 0.0128], [0.45, 0.0118], [notch, 0.0098], [0.76, 0.0072], [tip, 0.0012]]);
  const xs = [0.25, 0.268, 0.3, 0.34, 0.38, 0.42, 0.46, 0.5, 0.535, 0.565, 0.595, 0.614, 0.624, 0.634, 0.66, 0.69, 0.72, 0.75, 0.78, 0.806, 0.83, 0.848, tip];
  S.blade(xs, (x) => {
    const a = edge(x), b = back(x), w = a - b, h = thick(x), z = (d) => a - Math.min(d, w * 0.999), clip = smooth(notch - 0.004, notch + 0.012, x), bv = Math.min(0.03, w * 0.34), g = 0.0052 * smooth(0.262, 0.3, x) * (1 - smooth(0.53, 0.6, x)), at = (u) => a - w * u;
    // (del filo al lomo: el bisel, la mesa, la acanaladura y el lomo; pasada la muesca, el lomo también corta)
    return [[a, 0, keen], [z(bv), 0.66 * h, keen], [z(bv + 0.002), 0.68 * h, steel], [at(0.52), 0.96 * h, steel], [at(0.6), h, steel], [at(0.66), h - g, steel], [at(0.79), h - g, steel], [at(0.85), h, steel], [b + mix(0.006, Math.min(0.022, w * 0.3), clip), mix(h, 0.72 * h, clip), steel], [b, mix(0.72 * h, 0.0006, clip), clip > 0.5 ? keen : steel]];
  });
  // la guarda: de un solo hierro, desde la vuelta que tapa los dedos hasta el caracol del otro lado
  S.bar(brass, [[0, 0.086, 0.001], [0.004, 0.092, 0.006], [0.03, 0.125, 0.0085], [0.09, 0.156, 0.0095], [0.155, 0.16, 0.01], [0.215, 0.143, 0.0108], [0.252, 0.112, 0.012], [0.262, 0.06, 0.0125], [0.257, 0, 0.013], [0.256, -0.05, 0.0125], [0.272, -0.1, 0.0115], [0.287, -0.142, 0.0105], [0.272, -0.172, 0.0095], [0.238, -0.172, 0.0085], [0.222, -0.146, 0.0075], [0.237, -0.124, 0.0065], [0.253, -0.136, 0.005]], { f: 2.1, seg: 8, sub: 2 });
  S.turn(brass, [[0.236, 0.026], [0.24, 0.034], [0.262, 0.036], [0.27, 0.03], [0.284, 0.022]], { seg: 14, oval: 0.82 });
  // el puño: cuero con sus vueltas de hilo, y el pomo
  const wrap = [[0.03, 0.019]];
  for (let i = 0; i < 10; i++) wrap.push([0.036 + i * 0.02, 0.0205 + 0.003 * Math.sin((i / 9) * Math.PI)], [0.046 + i * 0.02, 0.0245 + 0.003 * Math.sin((i / 9) * Math.PI)]);
  wrap.push([0.238, 0.02]);
  S.turn(leather, wrap, { seg: 12, oval: 0.85 }).turn(brass, [[-0.012, 0.006], [-0.008, 0.018], [0.004, 0.03], [0.018, 0.034], [0.028, 0.028], [0.034, 0.021], [0.04, 0.024]], { seg: 12 });
  S.grip = 0.135;
  return S;
}

/** La espada del tiburón: un machete ancho y recto, oscuro, con su agujero, el gancho del lomo y el filo por un lado y por la punta. */
function cleaver() {
  const S = new Forge(), h = curve([[0.29, 0.0135], [0.6, 0.0125], [0.87, 0.0095]]), bv = 0.036, sp = [0.006, 0.0075];
  // (por el lomo hacia la base, la base, el filo hacia la punta, la punta y su gancho)
  S.slab([
    [0.787, -0.087, ...sp], [0.66, -0.087, ...sp], [0.5, -0.087, ...sp], [0.36, -0.087, ...sp], [0.29, -0.087, ...sp], [0.29, 0.09, ...sp], [0.338, 0.09, ...sp],
    [0.352, 0.106, 0.02, 0], [0.45, 0.109, bv, 0], [0.55, 0.11, bv, 0], [0.66, 0.11, bv, 0], [0.76, 0.109, bv, 0], [0.8, 0.105, bv, 0], [0.83, 0.093, bv, 0], [0.85, 0.072, bv, 0], [0.861, 0.04, bv, 0],
    [0.864, -0.02, bv, 0], [0.864, -0.075, 0.033, 0], [0.864, -0.115, 0.024, 0], [0.8635, -0.163, 0.004, 0.0012], [0.836, -0.138, 0.005, 0.004], [0.81, -0.11, 0.006, 0.006],
  ], h, dark, [[0.47, 0, 0.037, 0], [0.335, -0.052, 0.009, 0.005], [0.335, 0.052, 0.009, 0.005]]);
  // la guarda: dos tacos de acero y la cuña dorada que muerde la hoja por las dos caras
  S.box('arma', worn, [0.026, 0.058, 0.226], { at: [0.273, 0, 0], b: 0.007 }).box('arma', iron, [0.02, 0.072, 0.19], { at: [0.252, 0, 0], b: 0.005 });
  for (const s of [1, -1]) S.plate('arma', brass, [[0, -0.092], [0.034, -0.092], [0.092, 0], [0.034, 0.092], [0, 0.092]], 0.012, { at: [0.284, s * 0.0165, 0], rot: [-s * hx, 0, 0], b: 0.004, dome: 0.003 });
  S.turn(brass, [[0.206, 0.03], [0.212, 0.037], [0.236, 0.037], [0.244, 0.031]], { seg: 14 });
  // el puño: madera oscura, panzuda, con sus aros, y el pomo en punta
  S.turn(wood, [[0.034, 0.024], [0.06, 0.0275], [0.1, 0.0265], [0.14, 0.024], [0.18, 0.0245], [0.208, 0.0275]], { seg: 12 });
  for (const x of [0.056, 0.182]) S.turn(brass, [[x - 0.006, 0.0265], [x - 0.004, 0.0295], [x + 0.004, 0.0295], [x + 0.006, 0.0265]], { seg: 12, ends: 0 });
  S.turn(brass, [[-0.012, 0.0015], [0.004, 0.016], [0.016, 0.026], [0.024, 0.0325], [0.036, 0.0325], [0.042, 0.026]], { seg: 12 });
  S.grip = 0.122;
  return S;
}

/** El ancla: el arganeo, la caña con su cepo, los brazos en media luna y las uñas afiladas. Se agarra por la caña, como un hacha. */
function anchor() {
  const S = new Forge(), ring = Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14) * 2.06 * Math.PI + Math.PI * 0.5;
    return [0.118 + 0.098 * Math.cos(a), 0.098 * Math.sin(a), 0.0195];
  });
  S.bar(iron, ring, { seg: 7, sub: 2 });
  // la caña, a cuatro aguas, y el cepo con sus bolas
  S.box('arma', iron, [0.056, 0.6, 0.056], { at: [0.515, 0, 0], rot: [0, 0, -hx], b: 0.012, top: [1.12, 1.35] });
  S.box('arma', iron, [0.075, 0.062, 0.062], { at: [0.232, 0, 0], b: 0.012 });
  S.cyl('arma', worn, 0.0155, 0.0155, 0.1, { at: [0.222, 0, 0], seg: 8 });
  S.cyl('arma', iron, 0.0175, 0.0175, 0.236, { at: [0.29, 0, 0], rot: [hx, 0, 0], seg: 9, prof: [[0, 0.014], [0.3, 0.019], [0.7, 0.019], [1, 0.014]] }).box('arma', iron, [0.056, 0.07, 0.07], { at: [0.29, 0, 0], b: 0.01 });
  for (const s of [1, -1]) S.orb('arma', iron, [0.026, 0.026, 0.026], { at: [0.29, 0, s * 0.122], seg: 9, rings: 6 });
  // los brazos (gruesos en la cruz) y el pico
  const arm = [[0.47, 0.34, 0.012], [0.56, 0.318, 0.02], [0.655, 0.254, 0.0275], [0.735, 0.155, 0.034], [0.788, 0.06, 0.039]];
  S.bar(iron, [...arm, [0.8, 0, 0.041], ...arm.map(([x, z, r]) => [x, -z, r]).reverse()], { seg: 8, sub: 2, f: 0.92 });
  S.spike('arma', worn, [0.81, 0, 0], [1, 0, 0], 0.075, 0.03, { seg: 6, n: 2 });
  // las uñas: dos hojas afiladas por fuera, hacia el arganeo
  for (const s of [1, -1]) {
    S.slab([[0.376, 0.356, 0.004, 0], [0.45, 0.384, 0.018, 0], [0.52, 0.388, 0.022, 0], [0.585, 0.36, 0.018, 0], [0.6, 0.315, 0.008, 0.004], [0.575, 0.262, 0.007, 0.004], [0.548, 0.246, 0.006, 0.003], [0.5, 0.288, 0.007, 0.003], [0.43, 0.334, 0.006, 0.0015]].map(([x, z, ...r]) => [x, s * z, ...r]), curve([[0.38, 0.003], [0.46, 0.012], [0.6, 0.013]]), iron);
  }
  S.grip = 0.4;
  return S;
}

/** El color de cada punto, por encima del de su metal: manchas, el hierro del ancla con su herrumbre y el cuero más oscuro en los pliegues. */
function tint(S, name) {
  const { m } = S, seen = new Set();
  for (const f of m.F) for (const s of f.s) {
    if (seen.has(s)) continue;
    seen.add(s);
    const p = m.P[s], c = m.C[s], n = 0.5 + 0.5 * noise(p[0] * 21, p[1] * 30 + 3, p[2] * 21), rust = name === 'Ancla' && f.k !== K.chrome ? smooth(0.35, 0.8, 0.5 + 0.5 * noise(p[0] * 9 + 4, p[1] * 14, p[2] * 9)) : 0;
    for (let q = 0; q < 3; q++) c[q] = mix(c[q] * (0.86 + 0.28 * n), [0.3, 0.12, 0.045][q], 0.65 * rust);
  }
}

/** El centro de masas de una malla cerrada (y, en el eje, 0: son simétricas). */
function mass({ P, F }) {
  let v = 0, x = 0, z = 0;
  for (const { s } of F) {
    const [a, b, c] = s.map((i) => P[i]), d = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    v += d, x += (d * (a[0] + b[0] + c[0])) / 4, z += (d * (a[2] + b[2] + c[2])) / 4;
  }
  return { v, x: x / v, z: z / v };
}

/** Las tres, ya con el origen en su centro de masas: su forja, dónde se agarran y lo que alcanzan la punta y el otro extremo (m). */
export function armory() {
  return [['Sable', cutlass], ['Espada', cleaver], ['Ancla', anchor]].map(([name, make]) => {
    const S = make(), c = mass(S.m);
    tint(S, name);
    let lo = 9, hi = -9, r = 0;
    for (const p of S.m.P) {
      p[0] -= c.x, p[2] -= c.z;
      lo = Math.min(lo, p[0]), hi = Math.max(hi, p[0]), r = Math.max(r, Math.hypot(p[0], p[2]));
    }
    return { name, S, grip: [S.grip - c.x, 0, -c.z], mass: c, lo, hi, r };
  });
}
