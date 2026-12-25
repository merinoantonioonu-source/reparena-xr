// Las cosas de las cortinillas: las gafas, las pesas, la barra, la silla… Mallas quietas para foto.mjs, hechas con las formas de three.
import { CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, LatheGeometry, Matrix4, OctahedronGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { piece } from './foto.mjs';

const V = (p) => new Vector3(...p);
/** Una forma de three, puesta (posición, giro) y con su pieza. */
export function mesh(g, id, m) {
  const q = g.index ? g : g.toNonIndexed(), pos = Float32Array.from(q.attributes.position.array), nor = Float32Array.from(q.attributes.normal.array), n = pos.length / 3;
  const idx = q.index ? Uint32Array.from(q.index.array) : Uint32Array.from({ length: n }, (_, i) => i), it = { pos, nor, idx, id: piece(id) };
  return m ? move(it, m) : it;
}
/** Mueve una malla con una matriz. */
export function move(it, m) {
  const v = new Vector3(), nm = m.clone().setPosition(0, 0, 0);
  for (let i = 0; i < it.pos.length; i += 3) {
    v.set(it.pos[i], it.pos[i + 1], it.pos[i + 2]).applyMatrix4(m).toArray(it.pos, i);
    v.set(it.nor[i], it.nor[i + 1], it.nor[i + 2]).applyMatrix4(nm).normalize().toArray(it.nor, i);
  }
  return it;
}
export const T = (p, q, s = 1) => new Matrix4().compose(V(p), q ?? new Quaternion(), new Vector3(s, s, s));
/** El giro que pone el eje Y de una forma mirando a `d`. */
export const toward = (d) => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), V(d).normalize());
/** Un palo de `a` a `b`. */
export const rod = (a, b, r, id, seg = 14) => { const A = V(a), B = V(b), d = B.clone().sub(A); return mesh(new CylinderGeometry(r, r, d.length(), seg, 1), id, T(A.add(B).multiplyScalar(0.5).toArray(), toward(d.toArray()))); };
export const ball = (p, r, id, seg = 24) => mesh(new SphereGeometry(r, seg, Math.round(seg * 0.7)), id, T(p));
export const box = (p, s, id, q, r = 0.012) => mesh(new RoundedBoxGeometry(...s, 3, Math.min(r, Math.min(...s) * 0.45)), id, T(p, q));
export const tube = (pts, r, id, closed = false, n = 48) => mesh(new TubeGeometry(new CatmullRomCurve3(pts.map(V), closed, 'centripetal'), n, r, 10, closed), id);
export const cone = (p, d, r, h, id) => mesh(new ConeGeometry(r, h, 20), id, T(p, toward(d)));

/** Una cinta que rodea la cabeza (cx, cy, cz: su centro; rx, rz: sus radios; w: su alto), inclinada `tilt` radianes. */
function band(c, rx, rz, w, tilt, a0, a1, id, th = 0.006) {
  const N = 48, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + ((a1 - a0) * i) / N, x = Math.sin(a), z = Math.cos(a), y = -z * Math.sin(tilt) * rz;
    for (const [k, h] of [[0, -1], [0, 1], [th, 1], [th, -1]]) pos.push(c[0] + x * (rx + k), c[1] + y + (h * w) / 2, c[2] + z * (rz + k) * Math.cos(tilt));
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, b, b + 4, a, b + 4, a + 4); }
  return flat(pos, idx, id);
}
/** Una malla suelta con las normales de sus caras (sin suavizar). */
export function flat(pos, idx, id) {
  const P = new Float32Array(idx.length * 3), N = new Float32Array(idx.length * 3), a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    [a, b, c].forEach((v, k) => v.fromArray(pos, idx[i + k] * 3).toArray(P, (i + k) * 3));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (let k = 0; k < 3; k++) n.toArray(N, (i + k) * 3);
  }
  return { pos: P, nor: N, idx: Uint32Array.from({ length: idx.length }, (_, i) => i), id: piece(id) };
}

/** Las gafas, en el sitio de los ojos (medidas de la cabeza en reposo; quien las usa las mueve con la cabeza). `e` es el ojo izquierdo. */
export function headset(e) {
  const y = e[1] + 0.006, z = e[2], out = [];
  out.push(mesh(new RoundedBoxGeometry(0.158, 0.088, 0.07, 4, 0.03), 'goma', T([0, y, z + 0.004])));
  out.push(mesh(new RoundedBoxGeometry(0.196, 0.106, 0.062, 5, 0.03), 'casco', T([0, y, z + 0.062])));
  for (const x of [-0.056, 0, 0.056]) out.push(mesh(new CapsuleGeometry(x ? 0.0135 : 0.012, x ? 0.036 : 0.03, 6, 16), 'visor', T([x, y, z + 0.086]).multiply(new Matrix4().makeScale(1, 1, 0.75))));
  out.push(mesh(new RoundedBoxGeometry(0.02, 0.006, 0.006, 2, 0.003), 'luz', T([0.028, y - 0.034, z + 0.0925])));
  out.push(band([0, y + 0.002, z - 0.105], 0.0835, 0.112, 0.03, -0.1, 0.72, Math.PI * 2 - 0.72, 'correa'));
  return out;
}

// ---------------------------------------------------------------- los aparatos (los puños: lo que da `grip` de pose.mjs)
const at = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dirOf = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
/** Un disco con el canto biselado (centro, eje, radio, grueso). */
const disc = (p, d, r, w, id, seg = 32) => { const b = Math.min(w * 0.28, r * 0.16); return mesh(new LatheGeometry([[0, -w / 2], [r - b, -w / 2], [r, -w / 2 + b], [r, w / 2 - b], [r - b, w / 2], [0, w / 2]].map((q) => new Vector2(...q)), seg), id, T(p, toward(d))); };
/** Una mancuerna en el puño `g` (el mango va con el pulgar). */
export const dumbbell = (g, r = 0.062) => { const d = g.thumb; return [rod(at(g.p, d, -0.085), at(g.p, d, 0.085), 0.016, 'metal'), ...[-1, 1].flatMap((s) => [disc(at(g.p, d, s * 0.098), d, r, 0.042, 'pesa', 6), disc(at(g.p, d, s * 0.138), d, r * 0.8, 0.036, 'pesa', 6)])]; };
/** La barra con sus discos, entre los dos puños. */
export function barbell(a, b, r = 0.15, half = 0.62) {
  const c = mid(a.p, b.p), d = dirOf(b.p, a.p);
  return [rod(at(c, d, -half - 0.12), at(c, d, half + 0.12), 0.015, 'metal'), ...[-1, 1].flatMap((s) => [disc(at(c, d, s * half), d, r, 0.05, 'pesa'), disc(at(c, d, s * (half + 0.045)), d, r * 0.72, 0.035, 'pesa'), disc(at(c, d, s * (half - 0.035)), d, 0.028, 0.02, 'metal')])];
}
/** La pesa rusa: el asa por `c` a lo largo de `ax`; la bola cuelga hacia `down`. */
export function kettle(c, ax, down, s = 1) {
  const u = V(ax).normalize(), n = V(down).normalize(), P = (x, y) => [c[0] + u.x * x + n.x * y, c[1] + u.y * x + n.y * y, c[2] + u.z * x + n.z * y], k = s;
  const q = toward(n.toArray()), prof = [[0, 0.094], [0.05, 0.092], [0.066, 0.082], [0.094, 0.036], [0.1, 0], [0.093, -0.036], [0.07, -0.072], [0.04, -0.09], [0, -0.095]].map(([x, y]) => new Vector2(x * k, y * k));
  return [mesh(new LatheGeometry(prof.reverse(), 36), 'pesa', T(P(0, 0.158 * k), q)), tube([P(-0.062 * k, 0.112 * k), P(-0.085 * k, 0.06 * k), P(-0.072 * k, 0.012), P(-0.03 * k, -0.002), P(0.03 * k, -0.002), P(0.072 * k, 0.012), P(0.085 * k, 0.06 * k), P(0.062 * k, 0.112 * k)], 0.0165 * k, 'metal')];
}
/** La barra flexible de los antebrazos, retorcida. */
export const flexbar = (a, b) => { const c = mid(a.p, b.p), d = dirOf(b.p, a.p), out = [rod(at(c, d, -0.2), at(c, d, 0.2), 0.024, 'oro', 20)]; for (const s of [-1, 1]) out.push(disc(at(c, d, s * 0.2), d, 0.029, 0.03, 'goma')); return out; };
/** La silla estable: su asiento (borde delantero en z = `z`), el respaldo y las patas. */
export function chair(z = -0.05, y = 0.45) {
  const w = 0.5, d = 0.44, t = 0.045, L = (x, a, b, h) => rod([x, a, b], [x, h, b], 0.017, 'metal');
  return [box([0, y - t / 2, z - d / 2], [w, t, d], 'madera', null, 0.02), ...[-1, 1].flatMap((s) => [L(s * (w / 2 - 0.03), 0, z - 0.04, y - t), L(s * (w / 2 - 0.03), 0, z - d + 0.03, y + 0.5)]), box([0, y + 0.37, z - d + 0.02], [w, 0.22, 0.03], 'madera', null, 0.015), box([0, y + 0.14, z - d + 0.02], [w - 0.06, 0.05, 0.025], 'madera', null, 0.01), rod([-w / 2 + 0.03, 0.16, z - 0.04], [-w / 2 + 0.03, 0.16, z - d + 0.03], 0.011, 'metal'), rod([w / 2 - 0.03, 0.16, z - 0.04], [w / 2 - 0.03, 0.16, z - d + 0.03], 0.011, 'metal')];
}
/** Las paralelas: dos barras a lo largo de z, a `y` de alto. */
export const parallel = (y = 0.95, x = 0.27, z0 = -0.72, z1 = 0.36) => [-1, 1].flatMap((s) => [rod([s * x, y, z0 - 0.02], [s * x, y, z1 + 0.02], 0.021, 'metal'), rod([s * x, y, -0.31], [s * x, y, -0.09], 0.0245, 'goma'), tube([[s * x, y, z0], [s * (x + 0.02), y * 0.5, z0 - 0.01], [s * (x + 0.05), 0.02, z0 - 0.02]], 0.019, 'metal'), tube([[s * x, y, z1], [s * (x + 0.02), y * 0.5, z1 + 0.01], [s * (x + 0.05), 0.02, z1 + 0.02]], 0.019, 'metal'), rod([s * (x + 0.05), 0.02, z0 - 0.09], [s * (x + 0.05), 0.02, z1 + 0.09], 0.021, 'goma')]);
/** La barra de dominadas, con sus postes. */
export const highbar = (y = 2.25, x = 0.62) => [rod([-x, y, 0.03], [x, y, 0.03], 0.017, 'metal'), ...[-1, 1].flatMap((s) => [rod([s * 0.4, y, 0.03], [s * 0.16, y, 0.03], 0.021, 'goma'), rod([s * x, 0, 0.03], [s * x, y + 0.05, 0.03], 0.024, 'metal'), box([s * x, 0.015, 0.03], [0.1, 0.03, 0.62], 'goma', null, 0.012)])];
/** Un bastón de Flow en el puño, con su punta encendida. */
export const bat = (g, id) => [rod(at(g.p, g.thumb, -0.07), at(g.p, g.thumb, 0.13), 0.0155, 'goma'), rod(at(g.p, g.thumb, 0.13), at(g.p, g.thumb, 0.66), 0.0185, id), ball(at(g.p, g.thumb, 0.66), 0.024, id)];
/** La diana de Flow: una bola con su capirote, hacia donde va el golpe. */
export const orb = (p, d, id, r = 0.13) => [ball(p, r, id, 32), cone(at(p, dirOf([0, 0, 0], d), r * 1.45), d, r * 0.62, r * 1.05, id)];
/** Un aro de neón (centro, hacia dónde mira, radio), con sus flechas hacia el hueco. */
export function ring(p, n = [0, 0, 1], r = 0.3, id = 'turquesa', w = 0.021) {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), V(n).normalize()), out = [mesh(new TorusGeometry(r, w, 14, 72), id, T(p, q))];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39, c = new Vector3(Math.cos(a) * (r + 0.075), Math.sin(a) * (r + 0.075), 0).applyQuaternion(q), d = new Vector3(-Math.cos(a), -Math.sin(a), 0).applyQuaternion(q); out.push(cone([p[0] + c.x, p[1] + c.y, p[2] + c.z], d.toArray(), 0.021, 0.045, id)); }
  return out;
}
/** Un diamante. */
export const gem = (p, id, r = 0.085) => { const g = new OctahedronGeometry(r, 0); g.scale(1, 1.35, 1); return mesh(g, id, T(p)); };
/** La valla: dos postes y su barra de rayas. */
export const hurdle = (z = 0, y = 0.34, x = 0.62) => [...[-1, 1].flatMap((s) => [rod([s * x, 0, z], [s * x, y + 0.05, z], 0.026, 'metal'), box([s * x, 0.02, z], [0.08, 0.04, 0.3], 'goma', null, 0.015)]), ...Array.from({ length: 8 }, (_, i) => rod([-x + (i * x) / 4, y, z], [-x + ((i + 1) * x) / 4, y, z], 0.032, i % 2 ? 'casco' : 'rosa'))];
/** El arco de neón por debajo del que se pasa: postes y dintel redondeado, con un velo de energía encima. */
export function arch(z, y, x = 0.72, id = 'rosa', w = 0.03) {
  const pts = [[-x, 0, z], [-x, y * 0.5, z], [-x, y - 0.14, z], [-x + 0.04, y - 0.04, z], [-x + 0.14, y, z], [0, y, z], [x - 0.14, y, z], [x - 0.04, y - 0.04, z], [x, y - 0.14, z], [x, y * 0.5, z], [x, 0, z]];
  return [tube(pts, w, id, false, 96), ...[-1, 1].map((s) => box([s * x, 0.03, z], [0.13, 0.06, 0.13], 'goma', null, 0.02))];
}
/** Una losa o viga inclinada entre dos puntos (ancho `w`, a lo largo de z). */
export const slab = (a, b, h, w, id, r = 0.03) => { const d = dirOf(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), V(d)); return box(mid(a, b), [l, h, w], id, q, r); };
/** La balsa: troncos atados a lo largo de z. */
export function raft(z0 = -0.95, z1 = 0.85, n = 7, r = 0.075) {
  const out = [];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * r * 2.02, j = ((i * 37) % 5) * 0.018; out.push(rod([x, -r, z0 - j], [x, -r, z1 + j], r, 'madera', 18)); }
  for (const z of [z0 + 0.22, z1 - 0.2]) { const w = (n / 2) * r * 2.02; out.push(tube([[-w - 0.01, -r, z], [-w * 0.98, -0.004, z], [-w * 0.5, 0.008, z], [0, 0.009, z], [w * 0.5, 0.008, z], [w * 0.98, -0.004, z], [w + 0.01, -r, z]], 0.013, 'pesa')); }
  return out;
}
/** Una roca con facetas: un poliedro deformado siempre igual (semilla). */
export function rock(p, s, seed = 1, id = 'roca') {
  const g = new OctahedronGeometry(1, 2).toNonIndexed(), a = g.attributes.position, v = new Vector3(), pos = [], idx = [], H = (x, y, z) => { const k = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + seed * 11.1) * 43758.5; return k - Math.floor(k); };
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); const k = 0.78 + 0.34 * H(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50)); pos.push(p[0] + v.x * s[0] * k, p[1] + Math.max(-0.4, v.y) * s[1] * k, p[2] + v.z * s[2] * k); idx.push(i); }
  return flat(pos, idx, id);
}
/** Una cinta ancha que sigue unos puntos (`up`: su normal). */
export function ribbon(pts, w, id, up = [0, 1, 0], n = 90, taper = 0.25) {
  const c = new CatmullRomCurve3(pts.map(V), false, 'centripetal'), U = V(up), pos = [], idx = [], P = new Vector3(), D = new Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = w * Math.min(1, t / taper + 0.12, (1 - t) / (taper * 0.4) + 0.05);
    c.getPoint(t, P); c.getTangent(t, D);
    const s = D.clone().cross(U).normalize().multiplyScalar(k / 2), e = s.clone().cross(D).normalize().multiplyScalar(0.006);
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) pos.push(P.x + s.x * a + e.x * b, P.y + s.y * a + e.y * b, P.z + s.z * a + e.z * b);
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, b, b + 4, a, b + 4, a + 4); }
  return flat(pos, idx, id);
}
/** Una plataforma de la Travesía: la hierba encima y la roca debajo, en pico. */
export function island(c, w, d, h = 0.5, seed = 1) {
  const N = 28, pos = [], idx = [], R = (i, k) => { const a = (i / N) * Math.PI * 2, q = Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), r = Math.pow(q, -0.25) * (0.96 + 0.05 * Math.sin(i * 2.7 + seed * 3 + k)); return [Math.cos(a) * r, Math.sin(a) * r]; };
  const L = [[1, 0], [1.03, -0.04], [0.98, -0.11], [0.8, -0.3], [0.46, -0.72], [0.12, -1]], top = [], side = [];
  L.forEach(([k, y], j) => { for (let i = 0; i < N; i++) { const [x, z] = R(i, j > 2 ? j * 1.3 : 0); pos.push(c[0] + x * k * (w / 2), c[1] + (j < 3 ? y : y * h * (1 + 0.12 * Math.sin(i * 1.9 + j))), c[2] + z * k * (d / 2)); } });
  const o = pos.length / 3; pos.push(c[0], c[1], c[2]);
  for (let i = 0; i < N; i++) top.push(o, (i + 1) % N, i);
  for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + ((i + 1) % N); (j < 2 ? top : side).push(a, b, b + N, a, b + N, a + N); }
  return [flat(pos, top, 'hoja'), flat(pos, side, 'roca')];
}
/** La vela del parapente: un arco de celdas de dos colores, con sus cordinos hasta las manos. */
export function canopy(c, hands, span = 2.5, chord = 0.62) {
  const N = 14, out = [], P = (i, k, up) => { const t = i / N - 0.5, a = t * 1.75; return [c[0] + Math.sin(a) * span * 0.6, c[1] + (Math.cos(a) - 1) * span * 0.52 + up, c[2] + (k - 0.45) * chord * (1 - Math.abs(t) * 0.55)]; };
  for (let i = 0; i < N; i++) {
    const pos = [], idx = [], K = [[0, 0.0], [0.12, 0.085], [0.38, 0.11], [0.72, 0.06], [1, 0]];
    for (const j of [i, i + 0.5, i + 1]) for (const [k, u] of K) pos.push(...P(j, k, u + (j % 1 ? 0.028 : 0)));
    for (const j of [i, i + 1]) for (const [k] of K) pos.push(...P(j, k, -0.012));
    for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) { const a = r * 5 + q; idx.push(a, a + 1, a + 6, a, a + 6, a + 5); }
    for (let q = 0; q < 4; q++) { const a = 15 + q; idx.push(a, a + 6, a + 1, a, a + 5, a + 6); }
    idx.push(0, 5, 15, 5, 20, 15, 5, 10, 20);
    out.push(flat(pos, idx, i % 2 ? 'vela2' : 'vela'));
  }
  for (const s of [0, 1]) for (const i of [0.7, 3, 5.4]) out.push(rod(P(s ? N - i : i, 0.3, 0), hands[s ? 0 : 1], 0.0035, 'vela2', 5));
  return out;
}
/** Un ala de luz desde el hombro `a` hasta la punta `b` (plumas anchas hacia `back`). */
export function wing(a, b, back, w = 0.42) {
  const N = 11, pos = [], idx = [], A = V(a), B = V(b), K = V(back).normalize();
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = A.clone().lerp(B, t), l = w * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12))) * (i % 2 ? 0.86 : 1.06);
    p.y += Math.sin(t * Math.PI) * 0.1;
    const q = p.clone().addScaledVector(K, l).add(new Vector3((B.x - A.x) * 0.1 * t, -0.03, 0));
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
  }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  return flat(pos, idx, 'ala');
}
