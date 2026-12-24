// Miembros (brazos, patas, colas, dedos, garras, púas y dientes): un tubo suave que pasa por unos puntos, con su grosor en cada uno.
import { cross, mix, norm } from './malla.mjs';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Una curva suave por los puntos (Catmull-Rom). */
const spline = (P, i, t) => {
  const p = (k) => P[Math.max(0, Math.min(P.length - 1, k))], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
};
const mixMap = (a, b, t) => {
  const o = new Map();
  for (const [k, w] of a) o.set(k, w * (1 - t));
  for (const [k, w] of b) o.set(k, (o.get(k) || 0) + w * t);
  return o;
};

/**
 * path: [{ p: [x, y, z], r: grosor, f: cuánto se aplasta (1 redondo), b: Map(hueso → peso) }…]. up: hacia dónde mira su lomo.
 * Devuelve sus sitios, con lo que llevan recorrido (0 la raíz, 1 la punta) en `along`.
 */
export function limb(m, { path, seg = 8, sub = 2, piece, type, uv, up = [0, 1, 0], cap = 0.6, along, bulge }) {
  const pts = path.map((q) => q.p), rings = [], n = path.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) rings.push([i, k / sub]);
  rings.push([n - 2, 1]);
  const C = rings.map(([i, t]) => spline(pts, i, t)), all = [], idx = [];
  let N = null;
  rings.forEach(([i, t], k) => {
    const T = norm(add(C[Math.min(k + 1, C.length - 1)], C[Math.max(k - 1, 0)], -1)), ref = N ?? up;
    N = norm(add(ref, T, -dot(ref, T)));
    const B = cross(T, N), a = path[i], b = path[i + 1], u = (i + t) / (n - 1), r = mix(a.r, b.r, t), f = mix(a.f ?? 1, b.f ?? 1, t), w = mixMap(a.b, b.b, t), ring = [];
    for (let v = 0; v < seg; v++) {
      const g = (v / seg) * 2 * Math.PI, c = Math.cos(g), s = Math.sin(g), e = r * (bulge ? bulge(u, g) : 1);
      ring.push(m.P.length);
      m.P.push(add(add(C[k], N, c * e * f), B, s * e));
      m.B.push(new Map(w));
      m.C.push([1, 1, 1]);
      along?.set(ring[v], u);
    }
    idx.push(ring);
    all.push(...ring);
    if (k) for (let v = 0; v < seg; v++) {
      const p = idx[k - 1], q = ring, z = (v + 1) % seg;
      for (const s of [[p[v], p[z], q[z]], [p[v], q[z], q[v]]]) m.F.push({ s, uv: [[...uv], [...uv], [...uv]], piece, type });
    }
  });
  // la punta
  const last = idx[idx.length - 1], T = norm(add(C[C.length - 1], C[C.length - 2], -1)), e = path[n - 1], tip = m.P.length;
  m.P.push(add(C[C.length - 1], T, e.r * cap));
  m.B.push(new Map(e.b));
  m.C.push([1, 1, 1]);
  along?.set(tip, 1);
  all.push(tip);
  for (let v = 0; v < seg; v++) m.F.push({ s: [last[v], last[(v + 1) % seg], tip], uv: [[...uv], [...uv], [...uv]], piece, type });
  return all;
}

/** Una garra, un colmillo o una púa: de `at` hacia `dir`, curvada hacia `bend`. */
export function claw(m, { at, dir, len, r, bend = [0, -1, 0], curl = 0.3, flat = 1, bone, piece, type, uv, along, seg = 5, sub = 1, up }) {
  const d = norm(dir), P = (t) => add(add(at, d, len * t), bend, curl * len * t * t), b = bone instanceof Map ? bone : new Map([[bone, 1]]);
  return limb(m, { path: [[-0.18, 0.95], [0.12, 1], [0.5, 0.66], [0.82, 0.3], [1, 0.05]].map(([t, k]) => ({ p: P(t), r: r * k, f: flat, b })), seg, sub, piece, type, uv, up: up ?? (Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]), cap: 1, along });
}

/** Medio globo de ojo (lo de atrás no se ve), con su dibujo: el ángulo desde donde mira (src/style/hide.ts). */
export function ball(m, { at, r, dir = [0, 0, 1], bone, piece, type, seg = 14, rings = 7 }) {
  const f = norm(dir), rt = norm(cross([0, 1, 0], f)), up = cross(f, rt), b = bone instanceof Map ? bone : new Map([[bone, 1]]), idx = [], uvs = new Map(), put = (a, g) => {
    const x = Math.sin(a) * Math.cos(g), y = Math.sin(a) * Math.sin(g), z = Math.cos(a), s = m.P.length, k = (0.5 * Math.min(1.6, a / (Math.PI / 2))) / 1.6;
    m.P.push(add(add(add(at, rt, x * r), up, y * r), f, z * r));
    m.B.push(new Map(b));
    m.C.push([1, 1, 1]);
    uvs.set(s, [0.5 + k * Math.cos(g), 0.5 + k * Math.sin(g)]);
    return s;
  }, tri = (s) => m.F.push({ s, uv: s.map((q) => [...uvs.get(q)]), piece, type });
  const top = put(0, 0);
  for (let i = 1; i <= rings; i++) idx.push(Array.from({ length: seg }, (_, j) => put((i / rings) * 1.75, (j / seg) * 2 * Math.PI)));
  for (let j = 0; j < seg; j++) {
    const z = (j + 1) % seg;
    tri([top, idx[0][j], idx[0][z]]);
    for (let i = 1; i < rings; i++) tri([idx[i - 1][j], idx[i][j], idx[i][z]]), tri([idx[i - 1][j], idx[i][z], idx[i - 1][z]]);
  }
}

/**
 * Un ala de murciélago: el brazo, cuatro dedos que salen de la muñeca y la membrana tensa entre ellos, con el borde comido y algún
 * desgarrón. `bones(x)` dice de qué huesos es cada punto por lo lejos que está del cuerpo.
 */
export function batWing(m, { sd, k = 1, bones, uv, uvArm, nid, kindOf, along, skin, hard, uvBone, rnd }) {
  const Z = -0.06, q = (x, y, z = 0) => [sd * (0.5 + (x - 0.5) * k), 0.8 + (y - 0.8) * k, Z + z], S = q(0.5, 0.82), E = q(0.92, 1.2, -0.05), W = q(1.3, 1.42, 0.02);
  const tips = [q(2.12, 1.5, -0.1), q(2.02, 0.92, -0.14), q(1.58, 0.52, -0.12), q(1.1, 0.42, -0.08), q(0.62, 0.42, 0)], roots = [W, W, W, E, S];
  const mid = (a, b, t) => a.map((x, c) => mix(x, b[c], t)), at = (p) => bones(Math.abs(p[0]));
  const arm = nid();
  limb(m, { seg: 6, sub: 2, piece: arm, type: skin, uv: uvArm, along, up: [0, 0, 1], cap: 0.4, path: [[q(0.4, 0.78), 0.085], [S, 0.075], [mid(S, E, 0.5), 0.062], [E, 0.052], [mid(E, W, 0.5), 0.046], [W, 0.05]].map(([p, r]) => ({ p, r: r * k, b: at(p) })) });
  kindOf.set(arm, 'wing');
  const th = nid();
  claw(m, { at: W, dir: [0.25 * sd, 1, 0.35], len: 0.17 * k, r: 0.035 * k, bend: [sd * 0.6, 0, 1], curl: 0.5, bone: at(W), piece: th, type: hard, uv: uvBone, along });
  kindOf.set(th, 'claw');
  // los dedos, algo arqueados
  const bow = (i, t) => add(mid(roots[i], tips[i], t), [0, 0, 1], 0.07 * k * Math.sin(Math.PI * t));
  for (let i = 0; i < 4; i++) {
    const id = nid();
    limb(m, { seg: 4, sub: 1, piece: id, type: skin, uv: uvArm, along, up: [0, 0, 1], cap: 1, path: [0, 0.3, 0.65, 1].map((t) => ({ p: bow(i, t), r: k * mix(0.032, 0.008, t), b: at(bow(i, t)) })) });
    kindOf.set(id, 'wing');
  }
  // la membrana: por dentro de cada dos dedos, combada y con el borde en curva; dos caras muy juntas
  const id = nid(), nu = 5, nv = 4;
  for (let i = 0; i < 4; i++) for (const face of [1, -1]) {
    const G = [];
    for (let u = 0; u <= nu; u++) for (let v = 0; v <= nv; v++) {
      const t = u / nu, w = v / nv, edge = 1 - 0.2 * Math.sin(Math.PI * w) * (0.8 + 0.5 * rnd(i * 7 + v)), a = bow(i, t * edge), b = bow(i + 1, t * edge), p = mid(a, b, w);
      p[2] += -0.11 * k * Math.sin(Math.PI * w) * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)) + face * 0.004;
      G.push(m.P.length);
      along?.set(m.P.length, 0.3 + 0.7 * t);
      m.P.push(p);
      m.B.push(at(p));
      m.C.push([1, 1, 1]);
    }
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) {
      const a = G[u * (nv + 1) + v], b = G[u * (nv + 1) + v + 1], c = G[(u + 1) * (nv + 1) + v + 1], d = G[(u + 1) * (nv + 1) + v];
      for (const s of [[a, b, c], [a, c, d]]) m.F.push({ s: face * sd < 0 ? [s[0], s[2], s[1]] : s, uv: [[...uv], [...uv], [...uv]], piece: id, type: skin });
    }
  }
  kindOf.set(id, 'web');
}

/** Un ala de insecto: una hoja fina, con sus nervios (los dibuja el tinte). */
export function flyWing(m, { root, tip, wide, up = [0, 0, 1], bones, uv, id, along, type }) {
  const T = add(tip, root, -1), L = Math.hypot(...T), d = norm(T), side = norm(cross(up, d)), n = norm(cross(d, side)), nu = 9, nv = 4;
  for (const face of [1, -1]) {
    const G = [];
    for (let u = 0; u <= nu; u++) for (let v = 0; v <= nv; v++) {
      const t = u / nu, w = (v / nv) * 2 - 1, h = wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1) ** 1.35) ** 0.75, p = add(add(add(root, d, L * t), side, w * h - 0.3 * h), n, face * 0.004 + 0.05 * Math.sin(Math.PI * t) - 0.03 * w * w);
      G.push(m.P.length);
      along?.set(m.P.length, t);
      m.P.push(p);
      m.B.push(bones(Math.abs(p[0])));
      const rib = Math.max(0, 1 - Math.abs(((v / nv) * 2) % 1) * 3) * 0.5;
      m.C.push([1 - rib, 1 - rib, 1 - rib]);
    }
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) {
      const a = G[u * (nv + 1) + v], b = G[u * (nv + 1) + v + 1], c = G[(u + 1) * (nv + 1) + v + 1], e = G[(u + 1) * (nv + 1) + v];
      for (const s of [[a, b, c], [a, c, e]]) m.F.push({ s: face > 0 ? [s[0], s[2], s[1]] : s, uv: [[...uv], [...uv], [...uv]], piece: id, type });
    }
  }
}
