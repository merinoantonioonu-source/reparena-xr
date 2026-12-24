// El dragón oriental (el del combate en el cielo del parapente y el jefe del vuelo de la Travesía). No hay un modelo libre: se hizo por
// piezas (excepción decidida por el usuario) y aquí se modela entero, con la misma piel que los demás enemigos: un cuerpo largo de
// anillos con sus escamas en filas, que se tapan como tejas, y sus placas en la barriga; el cráneo, la mandíbula, los colmillos, los
// cuernos de ciervo, los bigotes, la melena y la cresta de llamas, y cuatro patas con garras. Un solo cuerpo con esqueleto: el espinazo
// (Sp0…Sp29) lo mueve en el juego src/modes/bars/serpent-look.ts.
//
// Medidas: su cabeza es la unidad; mira a +z y el cuerpo va recto hacia −z. La boca, modelada abierta (`GAPE`), para que se horneen bien
// sus sombras: en el juego se cierra girando el hueso `Jaw`.
import { clamp, fbm, Mesh, mix, noise, norm, ridge, rng, smooth, TYPE } from './malla.mjs';
import { ball, claw, limb } from './miembros.mjs';

const { skin, hard, wet, eye, hair } = TYPE, TAU = Math.PI * 2;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Lo que mide el cuerpo de la nuca a la cola, cuántos huesos tiene el espinazo y dónde empieza (z). */
export const LONG = 10.6, SPINE = 30, NAPE = -0.42;
/** Lo abierta que está la boca en el modelo (rad). */
export const GAPE = 0.42;
const STEP = LONG / (SPINE - 1);

/** El grosor del cuerpo a lo largo (s: 0 la nuca, 1 la punta de la cola): cuello fino, pecho y caderas, y una cola que se afila. */
export const girth = (s) => 0.3 * (0.74 + 0.26 * smooth(0, 0.2, s)) * (s < 0.5 ? 1 : 1 - 0.93 * ((s - 0.5) / 0.5) ** 1.25) + 0.045 * Math.exp(-(((s - 0.165) / 0.035) ** 2)) + 0.045 * Math.exp(-(((s - 0.5) / 0.04) ** 2));
/** Los huesos del espinazo de un punto a esa z. */
const spineAt = (z) => {
  const q = clamp((NAPE - z) / STEP, 0, SPINE - 1), k = Math.min(SPINE - 2, Math.floor(q)), f = smooth(0, 1, q - k), o = new Map();
  if (f < 0.999) o.set('Sp' + k, 1 - f);
  if (f > 0.001) o.set('Sp' + (k + 1), f);
  return o;
};
/** Un valor entre nudos [z, valor], suave. */
const knots = (K) => (z) => {
  if (z <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (z <= K[i][0]) return mix(K[i - 1][1], K[i][1], smooth(K[i - 1][0], K[i][0], z));
  return K[K.length - 1][1];
};

// el dibujo de las escamas va en las coordenadas de textura (src/style/hide.ts): columnas/64 y filas/256; las placas de la barriga, a
// partir de 0,5
const CU = 1 / 64, CV = 1 / 256, BELLY = 0.5;

/** Anillos de `seg` + 1 esquinas (la última, el mismo sitio que la primera): at(i, j) → sitio, uv(i, j), kind(i, j) → { piece, type }. */
function loft(m, { n, seg, at, bone, uv, kind, cap }) {
  const id = [];
  for (let i = 0; i <= n; i++) {
    const r = [];
    for (let j = 0; j < seg; j++) {
      r.push(m.P.length);
      m.P.push(at(i, j));
      m.B.push(new Map(bone(i, j)));
      m.C.push([1, 1, 1]);
    }
    id.push(r);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
    const z = (j + 1) % seg, a = id[i][j], b = id[i][z], c = id[i + 1][j], d = id[i + 1][z], k = kind(i, j), U = (x, y) => uv(x, y, j);
    m.F.push({ s: [a, c, b], uv: [U(i, j), U(i + 1, j), U(i, j + 1)], ...k }, { s: [b, c, d], uv: [U(i, j + 1), U(i + 1, j), U(i + 1, j + 1)], ...k });
  }
  for (const [i, sg] of cap ?? []) {
    const c = m.P.length, r = id[i], p = r.map((s) => m.P[s]).reduce((t, q) => add(t, q, 1 / seg), [0, 0, 0]);
    m.P.push(p);
    m.B.push(new Map(bone(i, 0)));
    m.C.push([1, 1, 1]);
    for (let j = 0; j < seg; j++) {
      const a = r[j], b = r[(j + 1) % seg], k = kind(Math.min(i, n - 1), j), u = uv(i, j, j);
      m.F.push({ s: sg > 0 ? [a, b, c] : [b, a, c], uv: [u, u, u], ...k });
    }
  }
  return id;
}

/** far: la de lejos, con lo fino (bigotes, cuernos, colmillos) hecho ya con pocas caras: al simplificarlo quedaba en una hoja sin grosor y
 * por delante asomaba, en negro, su tinta. Los huesos, los mismos. */
export function oriental(far = false) {
  const m = new Mesh(), kindOf = new Map(), along = new Map(), bones = [], rings = new Set(), R = rng(77), O = [0.5 * CU, 0.5 * CV];
  let nid = 0;
  const part = (k) => {
    kindOf.set(nid, k);
    return nid++;
  }, one = (b) => new Map([[b, 1]]), bone = (name, parent, at) => bones.push({ name, parent, at });
  for (let k = 0; k < SPINE; k++) bone('Sp' + k, '', [0, 0, NAPE - k * STEP]);
  bone('Head', '', [0, 0, -0.4]);
  const HINGE = [0, -0.12, -0.02], ca = Math.cos(GAPE), sa = Math.sin(GAPE);
  bone('Jaw', 'Head', HINGE);
  // (de la mandíbula cerrada a como se modela, abierta)
  const open = (p) => {
    const y = p[1] - HINGE[1], z = p[2] - HINGE[2];
    return [p[0], HINGE[1] + y * ca - z * sa, HINGE[2] + y * sa + z * ca];
  };

  // ---------------------------------------------------------------- el cuerpo
  {
    // (los ángulos: la barriga, 8 partes entre −138° y −42°; el resto, 18)
    const A = [], nB = 8, nF = 18, rad = Math.PI / 180;
    for (let j = 0; j < nB; j++) A.push((-138 + (96 * j) / nB) * rad);
    for (let j = 0; j <= nF; j++) A.push((-42 + (264 * j) / nF) * rad);
    const seg = nB + nF, n = 200, z0 = -0.26, z1 = NAPE - LONG - 0.02, zi = (i) => mix(z0, z1, i / n), si = (i) => clamp((NAPE - zi(i)) / LONG), row = [0];
    for (let i = 1; i <= n; i++) row.push(row[i - 1] + (zi(i - 1) - zi(i)) / (0.27 * Math.max(0.09, girth(si(i)))));
    const back = part('body'), belly = part('belly');
    loft(m, {
      n, seg, cap: [[n, -1]],
      at: (i, j) => {
        const g = A[j], s = si(i), r = girth(s), c = Math.cos(g), q = Math.sin(g), up = Math.exp(-(((g - Math.PI / 2) / 0.24) ** 2)), low = smooth(-0.62, -0.75, q);
        // (las placas de la barriga, a escalones; el lomo, con su filo; los músculos, a tramos)
        const f = (row[i] * 0.27) / 0.55, step = low * 0.045 * r * ((f % 1) - 0.4), k = r * (1 + 0.14 * up + 0.05 * Math.sin(s * 95) * smooth(0.4, 0, Math.abs(q)) + 0.04 * fbm([c * 2, q * 2, s * 34], 1, 2, 5)) + step;
        return [c * k * 0.94, q * k * (q < 0 ? 0.86 : 1.04), zi(i)];
      },
      bone: (i) => spineAt(zi(i)),
      uv: (i, j, j0) => (j0 < nB ? [BELLY + (0.25 * j) / nB, ((row[i] * 0.27) / 0.55) * CV] : [(((A[Math.min(j, A.length - 1)] - A[nB]) / (264 * rad)) * 14 + 1) * CU, row[i] * CV]),
      kind: (i, j) => ({ piece: j < nB ? belly : back, type: skin }),
    });
  }

  // ---------------------------------------------------------------- la cabeza: el cráneo y el hocico
  const W = knots([[-0.54, 0.2], [-0.38, 0.265], [-0.16, 0.335], [0.05, 0.345], [0.2, 0.31], [0.34, 0.245], [0.5, 0.2], [0.7, 0.178], [0.86, 0.198], [0.97, 0.19], [1.03, 0.155], [1.07, 0.095], [1.09, 0.02]]);
  const T = knots([[-0.54, 0.18], [-0.38, 0.25], [-0.16, 0.3], [0.05, 0.3], [0.2, 0.26], [0.34, 0.185], [0.5, 0.13], [0.7, 0.11], [0.86, 0.145], [0.95, 0.165], [1.02, 0.135], [1.065, 0.08], [1.09, 0.012]]);
  const D = knots([[-0.54, 0.19], [-0.38, 0.215], [-0.16, 0.2], [0.05, 0.16], [0.2, 0.12], [0.34, 0.1], [0.5, 0.095], [0.7, 0.1], [0.86, 0.115], [0.97, 0.105], [1.05, 0.075], [1.09, 0.02]]);
  const EYE = [0.215, 0.135, 0.2], RE = 0.1, eyes = [1, -1].map((sd) => ({ sd, c: [EYE[0] * sd, EYE[1], EYE[2]], r: RE }));
  const lipY = (z) => -D(z) * 0.86, nostril = (p) => Math.hypot((Math.abs(p[0]) - 0.098) * 0.9, p[1] - 0.082, (p[2] - 1.0) * 0.8);
  {
    const head = part('head'), nose = part('nose'), roof = part('mouth'), seg = 44, n = 76, zi = (i) => mix(-0.54, 1.09, 1 - (1 - i / n) ** 1.45), g = (j) => (j / seg) * TAU, inn = (i, j) => {
      // (el paladar: por dentro de los labios, de la garganta a la punta)
      const a = ((g(j) + Math.PI) % TAU) - Math.PI, z = zi(i);
      return z > -0.02 && z < 0.98 && a < 0 && Math.abs(Math.cos(a)) < 0.74;
    };
    const base = m.P.length;
    loft(m, {
      n, seg, cap: [[0, 1], [n, -1]],
      at: (i, j) => {
        const z = zi(i), a = g(j), c = Math.cos(a), s = Math.sin(a), up = s >= 0;
        let x = W(z) * Math.sign(c) * Math.abs(c) ** 0.86, y = up ? T(z) * s ** 0.92 : -D(z) * Math.abs(s) ** 0.52;
        // (el paladar, hundido)
        if (!up && z > -0.02 && z < 1) y += 0.06 * smooth(0.76, 0.5, Math.abs(c)) * smooth(-0.02, 0.1, z) * smooth(1, 0.9, z);
        return [x, y, z];
      },
      bone: () => one('Head'),
      uv: (i, j) => [(1 + (j / seg) * 26) * CU, (20 - zi(i) * 13) * CV],
      kind: (i, j) => (inn(i, j) || inn(i + 1, j + 1) ? { piece: roof, type: wet } : { piece: zi(i + 0.5) > 0.9 && g(j) < Math.PI ? nose : head, type: skin }),
    });
    // (el loft va de atrás adelante: del revés)
    for (const f of m.F) if (f.piece === head || f.piece === roof || f.piece === nose) f.s = [f.s[0], f.s[2], f.s[1]], f.uv = f.piece === nose || f.s.some((q) => q === base + (n + 1) * seg + 1) ? [O, O, O].map((q) => [...q]) : [f.uv[0], f.uv[2], f.uv[1]];
    // ---- la escultura: cuencas, ceño, nariz, labios, arrugas del hocico y mejillas
    const N = m.normals((f) => f.piece === head || f.piece === roof || f.piece === nose), P0 = m.P.map((p) => p);
    for (let s = base; s < m.P.length; s++) {
      const p = P0[s], n1 = N[s], ax = Math.abs(p[0]), sd = Math.sign(p[0]) || 1;
      let d = 0.012 * fbm(p, 4, 2, 3);
      const e = eyes[sd > 0 ? 0 : 1], v = add(p, e.c, -1), r = Math.hypot(v[0], v[1], v[2] * 0.72) / RE, inner = 1 - clamp((ax - 0.1) / 0.24);
      d -= 0.05 * Math.exp(-(((r - 0.9) / 0.35) ** 2));
      // (el ceño, en V: más bajo y más salido por dentro)
      const by = 0.235 - 0.1 * inner, bz = 0.2 + 0.12 * inner;
      d += 0.055 * Math.exp(-(((p[1] - by) / 0.045) ** 2) - ((p[2] - bz) / 0.12) ** 2) * smooth(0.03, 0.1, ax) * smooth(0.38, 0.28, ax);
      // (la ojera y el pómulo)
      d += 0.035 * Math.exp(-(((p[1] - 0.0) / 0.05) ** 2) - ((p[2] - 0.18) / 0.14) ** 2) * smooth(0.12, 0.22, ax);
      d += 0.05 * Math.exp(-(((p[1] + 0.03) / 0.09) ** 2) - ((p[2] + 0.12) / 0.12) ** 2) * smooth(0.18, 0.3, ax);
      // (la nariz: dos aletas abiertas con su agujero, y el morro partido en medio)
      const nr = nostril(p);
      d += 0.055 * Math.exp(-(((nr - 0.078) / 0.034) ** 2)) * smooth(0.82, 0.92, p[2]) - 0.085 * Math.exp(-((nr / 0.045) ** 2));
      d -= 0.022 * Math.exp(-((ax / 0.018) ** 2)) * smooth(0.9, 1.0, p[2]);
      // (las arrugas de gruñir, en V a lo ancho del hocico)
      d += 0.02 * (Math.max(0, Math.sin((p[2] + ax * 0.9) * 46)) ** 0.7 - 0.3) * smooth(0.36, 0.44, p[2]) * smooth(0.9, 0.8, p[2]) * smooth(-0.02, 0.05, p[1]);
      // (el labio, con su reborde levantado sobre los colmillos)
      const lip = p[1] - lipY(p[2]);
      if (p[2] > 0.02) d += (0.026 + 0.014 * Math.sin(p[2] * 21 + 1)) * Math.exp(-(((lip - 0.02) / 0.028) ** 2)) * smooth(1.06, 0.98, p[2]);
      m.P[s] = add(p, n1, d);
    }
  }
  // la mandíbula
  let JB;
  {
    JB = knots([[-0.12, 0.255], [0.05, 0.27], [0.25, 0.24], [0.5, 0.2], [0.7, 0.185], [0.84, 0.2], [0.93, 0.175], [0.985, 0.135]]);
    const JW = knots([[-0.12, 0.225], [0.05, 0.25], [0.25, 0.205], [0.5, 0.163], [0.7, 0.15], [0.84, 0.158], [0.93, 0.12], [0.985, 0.04]]);
    const jaw = part('jaw'), bed = part('mouth'), seg = 32, n = 44, zi = (i) => mix(-0.12, 0.985, i / n), g = (j) => (j / seg) * TAU, y0 = -0.125, base = m.P.length, inn = (i, j) => Math.sin(g(j)) > 0.2 && zi(i) > -0.04 && zi(i) < 0.93;
    loft(m, {
      n, seg, cap: [[0, 1], [n, -1]],
      at: (i, j) => {
        const z = zi(i), a = g(j), c = Math.cos(a), s = Math.sin(a), h = JB(z) + y0;
        let y = y0 + (s >= 0 ? 0.022 * s ** 0.5 : -h * Math.abs(s) ** 0.75);
        if (s > 0) y -= 0.05 * smooth(0.8, 0.45, Math.abs(c)) * smooth(0.95, 0.85, z);
        return [JW(z) * Math.sign(c) * Math.abs(c) ** 0.8, y, z];
      },
      bone: () => one('Jaw'),
      uv: (i, j, j0) => (Math.sin(g(j0 + 0.5)) < -0.6 ? [BELLY + 0.25 * (j / seg), (30 - zi(i) * 11) * CV] : [(1 + (j / seg) * 22) * CU, (20 - zi(i) * 13) * CV]),
      kind: (i, j) => (inn(i, j) && inn(i + 1, j + 1) ? { piece: bed, type: wet } : { piece: jaw, type: skin }),
    });
    for (const f of m.F) if (f.piece === jaw || f.piece === bed) f.s = [f.s[0], f.s[2], f.s[1]], f.uv = [f.uv[0], f.uv[2], f.uv[1]];
    const N = m.normals((f) => f.piece === jaw || f.piece === bed);
    for (let s = base; s < m.P.length; s++) {
      const p = m.P[s], ax = Math.abs(p[0]);
      let d = 0.01 * fbm(p, 5, 2, 9) + 0.022 * Math.exp(-(((p[1] - y0 - 0.005) / 0.022) ** 2)) * smooth(0.1, 0.16, ax + 0.1 * smooth(0.8, 0.95, p[2]));
      d += 0.02 * Math.exp(-((ax / 0.05) ** 2) - ((p[2] - 0.86) / 0.08) ** 2) * smooth(-0.2, -0.26, p[1]);
      m.P[s] = open(add(p, N[s], d));
    }
    // ---- los colmillos de abajo
    const low = part('tooth');
    for (const sd of [1, -1]) for (const [z, h, r] of [[0.905, 0.07, 0.02], [0.8, 0.21, 0.036], [0.68, 0.085, 0.022], [0.59, 0.075, 0.02], [0.5, 0.085, 0.022], [0.4, 0.07, 0.02], [0.3, 0.06, 0.018]]) {
      const x = JW(z) * (z > 0.88 ? 0.55 : 0.84) * sd, k = 0.85 + 0.3 * R(), a = open([x, y0 - 0.015, z]), b = open([x + sd * 0.05 * (h > 0.15 ? 1 : 0.3), y0 + 1, z + 0.12]);
      if (far && h < 0.08) continue;
      claw(m, { at: a, dir: add(b, a, -1), len: h * k + 0.02, r, bend: open([0, 0, -1]).map((q, c) => q - open([0, 0, 0])[c]), curl: h > 0.15 ? 0.34 : 0.16, bone: 'Jaw', piece: low, type: hard, uv: O, along, seg: far ? 4 : 6, sub: h > 0.15 && !far ? 2 : 1 });
    }
    // ---- la lengua, que se arquea y asoma
    const tg = part('tongue');
    limb(m, { piece: tg, type: wet, uv: O, along, seg: 10, sub: 3, cap: 0.8, up: [0, 1, 0], path: [[0.02, -0.15, 0.1], [0.28, -0.135, 0.105], [0.52, -0.09, 0.1], [0.72, -0.07, 0.085], [0.88, -0.1, 0.055], [0.99, -0.06, 0.02]].map(([z, y, r]) => ({ p: open([0.015 * Math.sin(z * 7), y, z]), r, f: 0.34, b: one('Jaw') })) });
  }
  // ---- los de arriba: dos colmillos largos y los demás, a los lados
  {
    const up = part('tooth');
    for (const sd of [1, -1]) for (const [z, h, r] of [[1.0, 0.06, 0.02], [0.9, 0.27, 0.042], [0.76, 0.08, 0.023], [0.67, 0.1, 0.024], [0.57, 0.08, 0.022], [0.46, 0.17, 0.032], [0.36, 0.08, 0.022], [0.27, 0.07, 0.02], [0.18, 0.055, 0.018]]) {
      const x = W(z) * (z > 0.95 ? 0.42 : 0.83) * sd, big = h > 0.15, k = 0.85 + 0.3 * R();
      if (far && h < 0.08) continue;
      claw(m, { at: [x, lipY(z) + 0.03, z], dir: [sd * (big ? 0.16 : 0.05), -1, 0.14], len: h * k + 0.03, r, bend: [0, 0, -1], curl: big ? 0.38 : 0.16, bone: 'Head', piece: up, type: hard, uv: O, along, seg: far ? 4 : 6, sub: big && !far ? 2 : 1 });
    }
  }

  // ---------------------------------------------------------------- los ojos, rasgados bajo el ceño, y sus párpados
  for (const { sd, c, r } of eyes) {
    const f = norm([0.66 * sd, 0.02, 0.75]), id = part('eye'), rt0 = norm([f[2], 0, -f[0]]), up0 = [f[1] * rt0[2] - f[2] * rt0[1], f[2] * rt0[0] - f[0] * rt0[2], f[0] * rt0[1] - f[1] * rt0[0]];
    ball(m, { at: c, r, dir: f, bone: 'Head', piece: id, type: eye, seg: far ? 10 : 16, rings: far ? 4 : 7 });
    // (el eje del párpado, inclinado: más bajo por dentro)
    const tl = -0.42 * sd, rt = rt0.map((x, i) => x * Math.cos(tl) + up0[i] * Math.sin(tl) * -1), up = up0.map((x, i) => x * Math.cos(tl) + rt0[i] * Math.sin(tl)), upY = up[1] > 0 ? 1 : -1;
    const L = 'Lid' + (sd > 0 ? 'L' : 'R');
    bone(L, 'Head', c);
    for (const [kind, b0, b1, bn] of [['lidtop', 0.42, 2.5, L], ['lid', -0.4, -2.4, 'Head']]) {
      const pc = part(kind), nu = far ? 7 : 12, nv = far ? 3 : 6, G = [];
      for (let u = 0; u <= nu; u++) for (let v = 0; v <= nv; v++) {
        const a = (u / nu) * Math.PI, b = mix(b0, b1, v / nv), q = r * (1.09 + 0.07 * Math.exp(-((v / 1.1) ** 2))), t = (i) => rt[i] * Math.cos(a) + Math.sin(a) * (up[i] * upY * Math.sin(b) + f[i] * Math.cos(b));
        G.push(m.P.length);
        m.P.push([0, 1, 2].map((i) => c[i] + q * t(i)));
        m.B.push(one(bn));
        m.C.push([1, 1, 1]);
      }
      for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) {
        const a = G[u * (nv + 1) + v], b = G[u * (nv + 1) + v + 1], d = G[(u + 1) * (nv + 1) + v + 1], e = G[(u + 1) * (nv + 1) + v];
        for (const s of [[a, b, d], [a, d, e]]) {
          // (que miren hacia fuera)
          const [A, B, C] = s.map((q) => m.P[q]), n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])], o = add(A, c, -1), out = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > 0;
          m.F.push({ s: out ? s : [s[0], s[2], s[1]], uv: [[...O], [...O], [...O]], piece: pc, type: skin });
        }
      }
    }
  }

  /** Escamas en un tubo de `limb` (las patas, el ceño): `cols` a lo ancho y `k` filas en cada anillo. */
  const scaled = (piece, base, seg, rows, cols, k) => {
    for (const f of m.F) if (f.piece === piece) {
      const q = f.s.map((s) => s - base), v = q.map((s) => Math.min(Math.floor(s / seg), rows)), u = q.map((s) => (s >= seg * (rows + 1) ? 0 : s % seg)), hi = Math.max(...u);
      f.uv = q.map((_, i) => [(1 + ((hi === seg - 1 && u[i] === 0 ? seg : u[i]) / seg) * cols) * CU, (2 + v[i] * k) * CV]);
    }
  };
  // ---- el ceño: un caballón de escamas en V, que baja hacia la nariz y le echa sombra al ojo
  for (const sd of [1, -1]) {
    const id = part('brow'), base = m.P.length, path = [[0.07, 0.125, 0.45, 0.024], [0.13, 0.172, 0.4, 0.043], [0.21, 0.222, 0.325, 0.054], [0.3, 0.278, 0.205, 0.05], [0.365, 0.335, 0.05, 0.036], [0.41, 0.41, -0.1, 0.01]];
    limb(m, { piece: id, type: skin, uv: O, along, seg: 9, sub: 3, up: [0, 1, 0], cap: 0.8, path: path.map(([x, y, z, r]) => ({ p: [x * sd, y, z], r, f: 0.86, b: one('Head') })) });
    scaled(id, base, 9, (path.length - 1) * 3, 6, 0.8);
  }

  // ---------------------------------------------------------------- mechones de llama (melena, cresta, cejas, perilla, codos y cola)
  /** De `at` hacia `dir`, `len` de largo, que se riza: el tercio de en medio, el más ancho; afilado al final. */
  const lock = (piece, { at, dir, len, r, up = [0, 1, 0], wave = 0.18, lift = [0, 1, 0], flat = 0.36, b, seg = 6, sub = 2 }) => {
    if (far) (sub = 1), (seg = Math.min(seg, 5));
    const d = norm(dir), ph = R() * 6;
    limb(m, { piece, type: hair, uv: O, along, seg, sub, up, cap: 1.5, path: [[0, 0.62], [0.2, 0.95], [0.45, 1], [0.7, 0.66], [0.9, 0.26], [1, 0.05]].map(([t, k]) => ({ p: add(add(at, d, len * t), lift, len * wave * Math.sin(t * 3.6 + ph * 0.06) * t), r: r * k, f: flat, b: b(t) })) });
  };
  // la cresta: de la nuca a la cola, grande y pequeña por turnos
  {
    const crest = part('crest');
    let s = 0.012, i = 0;
    while (s < 0.965) {
      const r = girth(s), z = NAPE - s * LONG, h = (i % 2 ? 0.72 : 1) * (0.17 + 0.85 * r) * mix(1.12, 1, smooth(0, 0.08, s)), w = h * 0.36;
      lock(crest, { at: [0, r * 1.02, z + 0.02], dir: [0, 0.86, -0.72], len: h * 1.5, r: w, up: [1, 0, 0], flat: 0.17, wave: -0.32, lift: [0, 0, -1], b: () => spineAt(z - 0.02), sub: 1 });
      s += (h * 0.62) / LONG;
      i++;
    }
  }
  // la cola: un penacho de llamas en abanico
  {
    const tail = part('tail'), z = NAPE - LONG;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.3, c = Math.cos(a), q = Math.sin(a), big = k % 3 === 0 ? 1.25 : 0.85;
      lock(tail, { at: [c * 0.03, q * 0.03, z + 0.12], dir: [c * 0.42, q * 0.5, -1], len: big * (0.8 + 0.3 * R()), r: 0.1, up: [c, q, 0], flat: 0.32, wave: 0.2, lift: [c, q, 0], b: () => one('Sp' + (SPINE - 1)) });
    }
  }
  // la melena: ocho mechones con su hueso (dos cada uno), de varias llamas, en dos filas
  for (let k = 0; k < 8; k++) {
    const a = mix(-0.62, Math.PI + 0.62, k / 7), c = Math.cos(a), q = Math.sin(a), z = -0.3 - 0.05 * Math.sin(a), root = [c * 0.3, q * 0.25, z], dir = norm([c * 0.75, q * 0.62 + 0.1, -1]), len = 0.72 + 0.2 * (k % 2), n1 = `Ten${k + 1}_1`, n2 = `Ten${k + 1}_2`, pc = part('mane');
    bone(n1, 'Head', root);
    bone(n2, n1, add(root, dir, len * 0.45));
    const b = (t) => (t < 0.35 ? one(n1) : new Map([[n1, 1 - smooth(0.35, 0.7, t)], [n2, smooth(0.35, 0.7, t) + 1e-3]]));
    for (let i = 0; i < 4; i++) {
      const j = (i - 1.5) * 0.19, ca2 = Math.cos(a + j), sa2 = Math.sin(a + j), row = i % 2;
      lock(pc, { at: [ca2 * (0.25 - 0.03 * row), sa2 * (0.22 - 0.02 * row), z - 0.12 * row + 0.05], dir: [ca2 * (0.95 - 0.35 * row), sa2 * (0.85 - 0.3 * row) + 0.08, -0.9], len: len * (row ? 1.15 : 0.78) * (0.9 + 0.25 * R()), r: 0.085 + 0.02 * R(), up: [ca2, sa2, 0], lift: [ca2, sa2, 0], wave: 0.24, b });
    }
  }
  // las cejas de fuego y la gorguera de las mejillas
  const brow = part('mane');
  for (const sd of [1, -1]) {
    for (let i = 0; i < 3; i++) lock(brow, { at: [sd * (0.2 + 0.055 * i), 0.235 + 0.02 * i, 0.2 - 0.06 * i], dir: [sd * (0.55 + 0.25 * i), 0.85 - 0.18 * i, -0.75], len: 0.3 - 0.03 * i, r: 0.045, up: [0, 0, 1], lift: [0, 0, -1], wave: 0.2, b: () => one('Head'), seg: 5 });
    for (let i = 0; i < 4; i++) lock(brow, { at: [sd * 0.27, -0.13 + 0.075 * i, -0.02 - 0.035 * i], dir: [sd * 0.95, -0.45 + 0.28 * i, -0.85], len: 0.46 - 0.05 * Math.abs(i - 1), r: 0.055, up: [0, 1, 0], lift: [0, 1, 0], wave: 0.16, b: () => one('Head'), seg: 5 });
  }
  // la perilla
  const beard = part('beard');
  for (let i = 0; i < (far ? 4 : 6); i++) {
    const x = (i % 2 ? 1 : -1) * (0.02 + 0.035 * Math.floor(i / 2)), z = 0.84 - 0.13 * Math.floor(i / 2);
    lock(beard, { at: open([x, 0.045 - JB(z), z]), dir: open([x * 2.2, -1, -0.62 + z * 0.3]).map((q, c) => q - open([0, 0, 0])[c]), len: 0.34 - 0.05 * Math.floor(i / 2) + 0.08 * R(), r: 0.045, up: [1, 0, 0], lift: [0, 0, 1], wave: 0.2, b: () => one('Jaw'), seg: 5 });
  }
  // la fila de púas del hocico, hasta la frente
  const bridge = part('spike');
  for (let i = 0; i < 6; i++) {
    const z = 0.8 - i * 0.12;
    claw(m, { at: [0, T(z) - 0.02, z], dir: [0, 0.8, -0.6], len: 0.1 + 0.022 * i, r: 0.028 + 0.004 * i, bend: [0, 0, -1], curl: 0.35, flat: 0.6, bone: 'Head', piece: bridge, type: hard, uv: O, along, up: [1, 0, 0] });
  }

  // ---------------------------------------------------------------- los cuernos de ciervo, las orejas y los bigotes
  for (const sd of [1, -1]) {
    const horn = part('horn'), H = (q) => [q[0] * sd, q[1], q[2]], path = [[0.15, 0.2, -0.14, 0.066], [0.2, 0.38, -0.3, 0.06], [0.26, 0.52, -0.58, 0.05], [0.3, 0.7, -0.86, 0.041], [0.3, 0.94, -1.06, 0.03], [0.38, 1.18, -1.16, 0.017], [0.46, 1.34, -1.16, 0.005]];
    const put = (p, sub = 3) => limb(m, { piece: horn, type: hard, uv: O, along, seg: far ? 5 : 9, sub: far ? 1 : sub, up: [sd, 0, 0], cap: 1, path: p.map(([x, y, z, r]) => ({ p: H([x, y, z]), r, b: one('Head') })) });
    for (const s of [...put(path), ...put([[0.25, 0.5, -0.52, 0.036], [0.36, 0.64, -0.58, 0.032], [0.45, 0.84, -0.56, 0.022], [0.47, 1.0, -0.5, 0.005]]), ...put([[0.3, 0.72, -0.88, 0.03], [0.22, 0.86, -1.02, 0.024], [0.13, 0.94, -1.2, 0.013], [0.1, 0.98, -1.3, 0.004]], 2)]) rings.add(s);
    // (la oreja: una hoja afilada, hundida por delante)
    const ear = part('ear'), E = 'Ear' + (sd > 0 ? 'L' : 'R'), ro = H([0.29, 0.13, -0.2]);
    bone(E, 'Head', ro);
    limb(m, { piece: ear, type: skin, uv: O, along, seg: 8, sub: 2, up: [0, 0.4, 0.9], cap: 0.6, path: [[0, 0.05], [0.16, 0.085], [0.32, 0.075], [0.46, 0.04], [0.56, 0.006]].map(([t, r]) => ({ p: add(ro, norm([sd * 0.92, 0.34, -0.5]), t), r, f: 0.34, b: one(E) })) });
    // (el bigote: largo, del lado del morro hacia fuera y atrás; cinco huesos)
    const wh = part('whisk'), Q = [[0.165, 0.0, 0.92], [0.36, 0.09, 1.02], [0.66, 0.13, 0.86], [0.94, 0.03, 0.46], [1.12, -0.14, -0.04], [1.24, -0.2, -0.62], [1.42, -0.08, -1.16]].map(H), nm = (i) => `Big${sd > 0 ? 'L' : 'R'}${i}`;
    for (let i = 1; i <= 5; i++) bone(nm(i), i > 1 ? nm(i - 1) : 'Head', Q[i - 1]);
    limb(m, { piece: wh, type: hard, uv: O, along, seg: far ? 4 : 6, sub: far ? 2 : 4, cap: 1, path: Q.map((p, i) => ({ p, r: [0.026, 0.022, 0.0185, 0.0155, 0.012, 0.008, 0.002][i], b: i === 0 ? one(nm(1)) : new Map([[nm(Math.min(5, i)), 0.5], [nm(Math.min(5, i + 1)), 0.5001]]) })) });
  }

  // ---------------------------------------------------------------- las patas: muslo, pierna y mano con cuatro garras
  for (const [L, s0, ahead] of [['A', 0.165, 1], ['B', 0.5, -1]]) for (const sd of [1, -1]) {
    const z0 = NAPE - s0 * LONG, r0 = girth(s0), nm = (i) => `Leg${L}${sd > 0 ? 'L' : 'R'}${i}`, H = (x, y, z) => [x * sd, y, z0 + z], sp = 'Sp' + Math.round((NAPE - z0) / STEP);
    const J = ahead > 0 ? [H(0.2, -0.1, 0), H(0.56, -0.34, -0.2), H(0.66, -0.5, 0.26), H(0.7, -0.62, 0.42)] : [H(0.2, -0.1, 0), H(0.54, -0.32, 0.26), H(0.6, -0.62, -0.16), H(0.64, -0.8, 0.04)];
    bone(nm(1), sp, J[0]);
    bone(nm(2), nm(1), J[1]);
    bone(nm(3), nm(2), J[2]);
    const leg = part('limb'), mid = (a, b, t) => a.map((x, c) => mix(x, b[c], t)), base = m.P.length, two = (a, b, k) => new Map([[a, 1 - k], [b, k]]);
    const path = [[J[0], r0 * 0.55, one(sp)], [mid(J[0], J[1], 0.4), r0 * 0.56, two(sp, nm(1), 0.85)], [mid(J[0], J[1], 0.8), r0 * 0.36, one(nm(1))], [J[1], r0 * 0.31, two(nm(1), nm(2), 0.5)], [mid(J[1], J[2], 0.3), r0 * 0.33, one(nm(2))], [mid(J[1], J[2], 0.7), r0 * 0.24, one(nm(2))], [J[2], r0 * 0.2, two(nm(2), nm(3), 0.5)], [J[3], r0 * 0.27, one(nm(3))]];
    const seg = 10, sub = 2;
    limb(m, { piece: leg, type: skin, uv: O, along, seg, sub, up: [0, 1, 0], cap: 0.4, path: path.map(([p, r, b]) => ({ p, r, b })) });
    scaled(leg, base, seg, (path.length - 1) * sub, 10, 1.5); // (sus escamas, más pequeñas hacia la mano)
    // (los dedos y sus garras; el pulgar, hacia atrás)
    const fw = norm(add(J[3], J[2], -1)), out = [sd, 0, 0], toe = part('toe'), nail = part('claw');
    for (const [ax, fz, len] of [[-0.55, 1, 0.9], [0, 1.1, 1], [0.55, 1, 0.9], [-0.9, -0.55, 0.75]]) {
      const d = norm([ax * sd * 0.9, -0.25, fz]), a = add(add(J[3], out, ax * 0.05), fw, 0.02), k = 0.17 * len, e = add(a, add(d, [0, 0.12, 0]), k), g = add(e, add(d, [0, -0.5, 0]), k * 0.55);
      limb(m, { piece: toe, type: skin, uv: O, along, seg: 6, sub: 2, cap: 0.6, path: [[a, 0.05], [mix3(a, e, 0.5), 0.042], [e, 0.044], [g, 0.032]].map(([p, r]) => ({ p, r, b: one(nm(3)) })) });
      claw(m, { at: add(g, d, -0.01), dir: add(d, [0, -0.3, 0]), len: 0.2 * len, r: 0.033, bend: [0, -1, 0], curl: 0.55, bone: nm(3), piece: nail, type: hard, uv: O, along, seg: far ? 4 : 6, sub: far ? 1 : 2 });
    }
    // (las llamas del codo)
    const tuft = part('mane');
    for (let i = 0; i < 4; i++) lock(tuft, { at: add(J[1], [sd * 0.03, 0.03 - 0.03 * i, 0], 1), dir: [sd * (0.55 - 0.2 * i), 0.5 - 0.3 * i, ahead > 0 ? -1 : -0.9], len: 0.42 - 0.05 * i, r: 0.055, up: [0, 1, 0], lift: [0, 1, 0], wave: 0.22, b: () => one(nm(1)), seg: 5 });
  }

  const S = { m, kindOf, along, bones, ringed: (s) => rings.has(s), H: 1, eyes };
  return S;
}
const mix3 = (a, b, t) => a.map((x, c) => mix(x, b[c], t));

/** Sus colores (en luz lineal): el lomo, el costado y lo de abajo; la barriga; las llamas, de la raíz a la punta; los cuernos; el cerco de
 * los ojos y los labios. */
export const TINTS = {
  jade: { back: [0.008, 0.075, 0.06], side: [0.03, 0.36, 0.2], low: [0.16, 0.6, 0.2], belly: [1.0, 0.64, 0.2], fire: [[0.34, 0.035, 0.008], [1.15, 0.26, 0.02], [1.9, 1.0, 0.2]], horn: [1.0, 0.8, 0.5], sore: [0.01, 0.05, 0.05] },
  rojo: { back: [0.11, 0.004, 0.008], side: [0.68, 0.02, 0.014], low: [1.0, 0.09, 0.025], belly: [1.25, 0.74, 0.19], fire: [[0.36, 0.05, 0.004], [1.25, 0.42, 0.03], [2.1, 1.35, 0.34]], horn: [1.1, 0.95, 0.68], sore: [0.07, 0.003, 0.008] },
};
const mul = (a, b, k = 1) => a.map((x, i) => x * mix(1, b[i], k)), lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));

export function paintOriental(S, N, K) {
  const { m, kindOf, along, eyes } = S, type = new Map(), pc = new Map();
  for (const f of m.F) for (const s of f.s) {
    if (!pc.has(s) || kindOf.get(f.piece) !== 'mouth') type.set(s, f.type), pc.set(s, kindOf.get(f.piece));
  }
  m.P.forEach((p, s) => {
    const t = type.get(s), k = pc.get(s), u = along.get(s) ?? 0.5, n = N[s], b = fbm(p, 1.7, 3, 11), b2 = fbm(p, 5, 2, 33);
    if (t === eye) return void (m.C[s] = [1, 1, 1]);
    if (t === hair) {
      // (las llamas: brasa oscura en la raíz, naranja en medio y oro en la punta)
      const c = u < 0.5 ? lerp(K.fire[0], K.fire[1], smooth(0.02, 0.5, u)) : lerp(K.fire[1], K.fire[2], smooth(0.5, 0.98, u));
      return void (m.C[s] = c.map((x) => x * (1 + 0.35 * b2)));
    }
    if (t === hard) {
      if (k === 'tooth') return void (m.C[s] = mul([1.5, 1.36, 1.05], [0.42, 0.26, 0.16], smooth(0.5, 0.05, u)));
      if (k === 'claw') return void (m.C[s] = lerp(K.horn, [0.05, 0.035, 0.035], smooth(0.15, 0.85, u)));
      if (k === 'whisk') return void (m.C[s] = lerp(K.belly, K.fire[2], smooth(0.2, 1, u)));
      return void (m.C[s] = mul(mul(K.horn, [0.34, 0.24, 0.16], smooth(0.4, 0, u)), [0.32, 0.2, 0.16], smooth(0.72, 1, u)));
    }
    if (t === wet) {
      const deep = smooth(0.62, 0.02, p[2]);
      return void (m.C[s] = k === 'tongue' ? lerp([0.95, 0.12, 0.14], [0.12, 0.006, 0.014], smooth(0.5, 0.05, p[2])) : lerp([0.62, 0.05, 0.07], [0.016, 0.0012, 0.003], deep));
    }
    if (k === 'belly') return void (m.C[s] = K.belly.map((x, i) => x * (1 + 0.28 * b) * mix(1, [0.72, 0.5, 0.42][i], smooth(0.45, 0.85, Math.abs(n[0])))));
    // la piel: el lomo, oscuro; el costado, vivo; hacia la barriga, más claro
    const up = k === 'head' || k === 'jaw' ? smooth(-0.1, 0.95, n[1]) * 0.7 : k === 'limb' ? 0.35 * smooth(-0.3, 0.8, n[1]) : smooth(0.1, 0.95, n[1]);
    let c = lerp(K.side, K.back, clamp(up + 0.4 * b));
    c = lerp(c, K.low, 0.75 * smooth(0.05, -0.75, n[1]));
    if (k === 'jaw') c = lerp(c, K.belly, 0.85 * smooth(-0.25, -0.75, n[1]));
    if (k === 'limb') c = lerp(c, K.back, 0.75 * smooth(0.55, 1, u));
    if (k === 'ear') c = lerp(c, K.fire[1], 0.55 * smooth(0.3, 0.9, u));
    if (k === 'brow') c = lerp(c, K.back, 0.35);
    if (k === 'head' || k === 'nose' || k === 'lidtop' || k === 'lid') {
      let sore = k === 'head' || k === 'nose' ? 0 : 0.75;
      for (const e of eyes) sore = Math.max(sore, smooth(1.9, 1.05, Math.hypot(...add(p, e.c, -1)) / e.r));
      c = lerp(c, K.sore, 0.85 * sore);
      // (el hocico y la nariz, tostados; el filo del labio, oscuro)
      c = lerp(c, K.sore, 0.62 * smooth(0.86, 1.0, p[2]) * smooth(-0.04, 0.04, p[1]));
      if (k === 'nose') c = lerp(c, [0.012, 0.002, 0.002], smooth(0.056, 0.03, Math.hypot((Math.abs(p[0]) - 0.098) * 0.9, p[1] - 0.082, (p[2] - 1.0) * 0.8) + 0.018));
      if (p[2] > 0) c = lerp(c, K.sore, 0.7 * smooth(0.045, 0.0, Math.abs(p[1] + 0.085)));
    }
    m.C[s] = c.map((x) => Math.max(0, x * (1 + 0.3 * b2 + 0.22 * noise(p[0] * 3, p[1] * 3, p[2] * 3 + 40))) * (1 - 0.25 * smooth(0.75, 0.95, ridge(p, 3, 1, 8))));
  });
}
