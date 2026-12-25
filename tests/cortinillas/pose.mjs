// El cuerpo de las cortinillas (atleta.bin) puesto en una postura: se dice dónde van la cadera, los pies, las manos y hacia dónde se mira,
// y aquí se buscan las rodillas, los codos, los hombros y los dedos (cinemática inversa), y se dobla la malla. Sin three: solo cuentas.
// En metros; el suelo es y = 0, la figura mira a +z y su izquierda es +x.

// ---------------------------------------------------------------- vectores y giros (cuaterniones [x, y, z, w])
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => mul(a, 1 / (len(a) || 1)), mix = (a, b, k) => add(mul(a, 1 - k), b, k), dist = (a, b) => len(sub(a, b));
/** La parte de `a` perpendicular a `n`, de largo 1. */
export const perp = (a, n) => unit(sub(a, mul(n, dot(a, n))));
const RAD = Math.PI / 180, ID = [0, 0, 0, 1];
export const qaxis = (ax, deg) => { const s = Math.sin((deg * RAD) / 2), u = unit(ax); return [u[0] * s, u[1] * s, u[2] * s, Math.cos((deg * RAD) / 2)]; };
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const rot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, t, q[3]), cross(q, t)); };
export const slerp = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); const t = Math.acos(d); if (t < 1e-5) return a; const x = Math.sin((1 - k) * t) / Math.sin(t), y = (s * Math.sin(k * t)) / Math.sin(t); return a.map((v, i) => v * x + b[i] * y); };
/** El giro que lleva la base (a, b) a la base (c, d): `a` va a `c` exacta, y `b`, a lo más parecido a `d`. */
export function qbase(a, b, c, d) {
  const F = (x, y) => { const u = unit(x), v = perp(y, u); return [u, v, cross(u, v)]; }, p = F(a, b), q = F(c, d), m = [0, 1, 2].map((r) => [0, 1, 2].map((k) => q[0][r] * p[0][k] + q[1][r] * p[1][k] + q[2][r] * p[2][k]));
  const t = m[0][0] + m[1][1] + m[2][2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; return [s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s]; }
  if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; return [(m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s]; }
  const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
  return [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4, (m[1][0] - m[0][1]) / s];
}
/** Parte un giro en balanceo y torsión alrededor de `ax`: q = balanceo · torsión. */
const twistOf = (q, ax) => { const d = q[0] * ax[0] + q[1] * ax[1] + q[2] * ax[2], n = Math.hypot(d, q[3]) || 1; return [(ax[0] * d) / n, (ax[1] * d) / n, (ax[2] * d) / n, q[3] / n]; };

// ---------------------------------------------------------------- la figura
/** Lee atleta.bin ya descomprimido (ArrayBuffer). */
export function readBody(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), T = { Uint8Array, Uint16Array }, a = {};
  for (const q of head.arrays) a[q.name] = new T[q.type](buf.slice(4 + n + q.off, 4 + n + q.off + q.n * T[q.type].BYTES_PER_ELEMENT));
  const pos = Float32Array.from(a.pos, (x, i) => head.lo[i % 3] + (x / 65535) * (head.hi[i % 3] - head.lo[i % 3]));
  const B = head.bones, ix = Object.fromEntries(B.map((b, i) => [b.n, i])), H = (k) => B[ix[k]].h, side = {};
  for (const s of ['L', 'R']) {
    const S = `.${s}`, w = H('wrist' + S), i = H('finger2-1' + S), p = H('finger5-1' + S), dir = unit(sub(H('finger3-1' + S), w));
    const palm = perp(s === 'L' ? cross(sub(p, w), sub(i, w)) : cross(sub(i, w), sub(p, w)), dir), an = H('foot' + S), to = H('toes' + S);
    side[s] = { dir, palm, ball: [to[0], 0, to[2]], yaw: Math.atan2(to[0] - an[0], to[2] - an[2]) / RAD, up: dist(H('upperarm01' + S), H('lowerarm01' + S)), low: dist(H('lowerarm01' + S), w), thigh: dist(H('upperleg01' + S), H('lowerleg01' + S)), shin: dist(H('lowerleg01' + S), an) };
  }
  return { ...a, pos, bones: B, ix, H, side, groups: head.groups, eye: head.eye, n: pos.length / 3 };
}

/** Dedos: cuánto se dobla cada falange (de la base a la punta) y el pulgar. */
const HANDS = {
  open: { f: [4, 8, 6], th: [0, 0, 0], fan: 1 }, relax: { f: [22, 28, 16], th: [8, 10, 10], fan: 0.5 }, flat: { f: [-14, 2, 0], th: [-6, 0, 0], fan: 1.4 },
  fist: { f: [72, 96, 58], th: [30, 38, 44], fan: 0 }, grip: { f: [58, 78, 46], th: [26, 30, 34], fan: 0 }, thick: { f: [40, 58, 36], th: [20, 20, 20], fan: 0.2 }, hook: { f: [38, 84, 50], th: [16, 18, 20], fan: 0 }, reach: { f: [0, 6, 4], th: [-4, 0, 0], fan: 1 },
};

/**
 * Pone la figura en una postura. `p`:
 *   hip [x, y, z] (centro de la cadera), pel [inclinación adelante, giro, ladeo] en grados,
 *   spine [flexión, giro, ladeo] de la cintura al cuello, look (hacia dónde mira, vector) o neck [flexión, giro, ladeo],
 *   L / R: { foot: [x, y, z] (la bola del pie, en el suelo), yaw (punta), heel (talón levantado, grados), knee: hacia dónde apunta la rodilla }
 *        o { ankle: [x, y, z], toe: hacia dónde apunta la punta, sole: hacia dónde mira la suela };
 *        { hand: [x, y, z] (la muñeca), grip: [x, y, z] (el centro del puño) o arm: [x, y, z] (el puño, medido desde el hombro; con chest, en
 *          los ejes del pecho), thumb y palm (hacia dónde miran) o dir y palm, elbow (hacia dónde apunta el codo), fist: forma de la mano }
 */
export function pose(M, p) {
  const { bones: B, ix, H, side } = M, n = B.length, G = Array(n).fill(ID), X = B.map((b) => b.h), warn = [];
  const go = (b, q) => { const i = ix[b], u = B[i].up; G[i] = q; if (u >= 0) X[i] = add(X[u], rot(G[u], sub(B[i].h, B[u].h))); return i; };
  const eul = ([f = 0, t = 0, s = 0]) => qmul(qmul(qaxis([0, 1, 0], t), qaxis([1, 0, 0], f)), qaxis([0, 0, 1], s));
  // la cadera y la espalda
  G[ix.root] = p.pelQ ?? eul(p.pel ?? []);
  X[ix.root] = p.hip;
  const S = [0, 1, 2].map((i) => p.spine?.[i] ?? 0), kf = p.spineK ?? [0.14, 0.24, 0.24, 0.2, 0.18], kt = [0.06, 0.12, 0.2, 0.3, 0.32];
  ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((b, i) => go(b, qmul(G[B[ix[b]].up], eul([S[0] * kf[i], S[1] * kt[i], S[2] * kf[i]]))));
  const chest = G[ix.spine01], neck = p.look ? qmul(qinv(chest), qbase([0, 0, 1], [0, 1, 0], p.look, p.headUp ?? rot(chest, [0, 1, 0]))) : eul(p.neck ?? []);
  ['neck01', 'neck02', 'neck03', 'head'].forEach((b, i) => go(b, qmul(chest, slerp(ID, neck, [0.25, 0.5, 0.75, 1][i]))));

  for (const s of ['L', 'R']) {
    const Z = `.${s}`, sg = s === 'L' ? 1 : -1, q = p[s] ?? {}, K = side[s];
    // ------------------------------------------------ el brazo
    const chestR = G[ix.spine01], hand = {};
    // la mano: su giro (hacia dónde van los dedos y la palma) y, si agarra algo, la muñeca a partir del centro del puño
    let dir = q.dir, palm = q.palm;
    if (q.thumb) dir = s === 'L' ? cross(unit(q.thumb), perp(palm, unit(q.thumb))) : cross(perp(palm, unit(q.thumb)), unit(q.thumb));
    const GR = q.gripAt ?? [0.088, 0.034], S0 = add(X[ix.spine01], rot(chestR, sub(H('upperarm01' + Z), B[ix.spine01].h)));
    // (`arm`: el puño, o la muñeca si no se dice el giro, medido desde el hombro: en los ejes del mundo, o en los del pecho con `chest`)
    const from = q.arm && add(S0, q.chest ? rot(chestR, q.arm) : q.arm);
    if (q.chest && dir) { dir = rot(chestR, dir); palm = rot(chestR, palm); }
    let W = q.hand ?? (from && !dir ? from : null);
    const grip = q.grip ?? (dir ? from : null);
    if (grip) { const d = unit(dir), pn = perp(palm, d); W = add(add(grip, d, -GR[0]), pn, -GR[1]); }
    hand.q = dir ? qbase(K.dir, K.palm, dir, palm) : null;
    if (!W) W = add(S0, rot(chestR, [sg * 0.12, -0.5, 0.06])); // (sin decir nada: colgando)
    // el hombro acompaña: sube con el brazo alto y se adelanta al alcanzar algo
    const want = rot(qinv(chestR), sub(W, S0)), far = Math.min(1, len(want) / (K.up + K.low)), wd = unit(want), el = Math.asin(Math.max(-1, Math.min(1, wd[1]))) / RAD;
    const up = q.shrug ?? 34 * smooth(-10, 95, el) * far, fw = q.reach ?? (wd[2] > 0 ? 20 : 14) * wd[2] * Math.cos(el * RAD) * far;
    const cl = qmul(chestR, qmul(qaxis([0, 0, 1], sg * up * 0.75), qaxis([0, 1, 0], -sg * fw)));
    go('clavicle' + Z, cl);
    go('shoulder01' + Z, qmul(cl, qaxis([0, 0, 1], sg * up * 0.35)));
    const SH = add(X[ix['shoulder01' + Z]], rot(G[ix['shoulder01' + Z]], sub(H('upperarm01' + Z), H('shoulder01' + Z))));
    const E0 = H('lowerarm01' + Z), a0 = H('upperarm01' + Z), w0 = H('wrist' + Z), u0 = unit(sub(E0, a0)), l0 = unit(sub(w0, E0)), n0 = unit(cross(u0, l0));
    const pole = q.elbow ?? rot(chestR, [sg * 0.35, -0.5, -0.8]), A = bend(SH, W, K.up, K.low, pole, `mano ${s}`, warn);
    limb('upperarm01' + Z, 'upperarm02' + Z, 'lowerarm01' + Z, 'lowerarm02' + Z, A, u0, l0, n0, n0, hand.q, 0.35);
    const hq = hand.q ?? qmul(G[ix['lowerarm02' + Z]], q.wrist ? eul(q.wrist) : ID);
    go('wrist' + Z, hq);
    // los dedos
    const F = typeof q.fist === 'object' ? q.fist : HANDS[q.fist ?? 'relax'];
    for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) {
      const b = `finger${f}-${k}${Z}`, i = ix[b], d = unit(sub(B[i].t, B[i].h));
      let r;
      if (f === 1) { // el pulgar: cruza por delante de la palma y se dobla sobre los dedos
        const ax1 = unit(cross(d, K.palm)), across = unit(cross(K.palm, K.dir)), ax2 = unit(cross(d, add(K.dir, mul(across, -sg * -0.15))));
        r = k === 1 ? qmul(qaxis(ax1, F.th[0] * 1.1), qaxis(ax2, F.th[0] * 0.5)) : qaxis(unit(cross(d, add(K.palm, add(K.dir, mul(across, sg * (s === 'L' ? -1 : 1) * 0.6), 0.5)))), F.th[k - 1]);
      } else {
        const a = F.f[k - 1] * (F.each ? F.each[f - 2] : 1);
        r = qaxis(cross(d, K.palm), a);
        if (k === 1 && F.fan !== 1) { const mid = unit(sub(H('finger3-1' + Z), w0)), off = Math.asin(dot(cross(mid, d), K.palm)) / RAD; r = qmul(r, qaxis(K.palm, off * (F.fan - 1) * 0.8)); }
      }
      go(b, qmul(G[B[i].up], r));
    }
    // ------------------------------------------------ la pierna
    const foot0 = K.yaw, ank0 = H('foot' + Z), RP = G[ix.root], hipJ = add(X[ix.root], rot(RP, sub(H('upperleg01' + Z), B[ix.root].h)));
    let AN, FQ, TQ;
    if (q.ankle) {
      const f0 = [Math.sin(foot0 * RAD), 0, Math.cos(foot0 * RAD)];
      AN = q.ankle;
      FQ = q.toe ? qbase(f0, [0, -1, 0], q.toe, q.sole ?? [0, -1, 0]) : null;
      TQ = FQ && q.toes ? qmul(FQ, qaxis([1, 0, 0], -q.toes)) : FQ;
    } else {
      const f = q.foot ?? [K.ball[0], 0, K.ball[2]], yaw = qaxis([0, 1, 0], (q.yaw ?? sg * 8) - foot0), lat = rot(yaw, [Math.cos(foot0 * RAD), 0, -Math.sin(foot0 * RAD)]);
      const roll = q.roll ? qmul(qaxis(rot(yaw, [Math.sin(foot0 * RAD), 0, Math.cos(foot0 * RAD)]), q.roll), yaw) : yaw;
      FQ = qmul(qaxis(lat, q.heel ?? 0), roll);
      // (con el talón levantado, los dedos siguen en el suelo; con la punta levantada, el pie gira sobre el talón)
      TQ = (q.heel ?? 0) > 0 ? roll : FQ;
      // (el talón se levanta girando sobre la base de los dedos; la punta, sobre el talón)
      const to = H('toes' + Z), piv = (q.heel ?? 0) > 0 ? to : [ank0[0] - Math.sin(foot0 * RAD) * 0.05, 0, ank0[2] - Math.cos(foot0 * RAD) * 0.05];
      const base = add(f, rot(roll, sub(piv, K.ball)));
      AN = add(base, rot(FQ, sub(ank0, piv)));
    }
    const kn0 = H('lowerleg01' + Z), h0 = H('upperleg01' + Z), hx = [Math.cos(foot0 * RAD), 0, -Math.sin(foot0 * RAD)], U0 = unit(sub(kn0, h0)), L0 = unit(sub(ank0, kn0));
    const toe = FQ ? rot(FQ, [Math.sin(foot0 * RAD), 0, Math.cos(foot0 * RAD)]) : rot(RP, [0, 0, 1]);
    const kp = q.knee ?? add(mul(toe, 0.8), rot(RP, [sg * 0.12, 0, 0.35])), C = bend(hipJ, AN, K.thigh, K.shin, kp, `pie ${s}`, warn);
    limb('upperleg01' + Z, 'upperleg02' + Z, 'lowerleg01' + Z, 'lowerleg02' + Z, C, U0, L0, perp(hx, U0), perp(hx, L0), FQ, 0.45);
    go('foot' + Z, FQ ?? G[ix['lowerleg02' + Z]]);
    go('toes' + Z, TQ ?? G[ix['foot' + Z]]);
  }
  /** Lo que queda en el hueco de una mano (para poner una pesa): el centro del puño, hacia dónde va el pulgar, los dedos y la palma. */
  const grip = (s, at = [0.088, 0.034]) => { const i = ix[`wrist.${s}`], d = rot(G[i], side[s].dir), pn = rot(G[i], side[s].palm); return { p: add(add(X[i], d, at[0]), pn, at[1]), dir: d, palm: pn, thumb: s === 'L' ? cross(pn, d) : cross(d, pn) }; };
  return { G, X, warn, grip };

  /** Los dos huesos de un miembro a partir de sus puntos (hombro, codo y muñeca, o cadera, rodilla y tobillo). La torsión se reparte. */
  function limb(b1, b2, b3, b4, C, u0, l0, nu, nl, end, k1) {
    const gu = qbase(u0, nu, sub(C.E, C.S), C.n), gl = qbase(l0, nl, sub(C.W, C.E), C.n), par = G[B[ix[b1]].up], rel = qmul(qinv(par), gu), tw = twistOf(rel, u0), sw = qmul(rel, qinv(tw));
    const half = qmul(par, qmul(sw, slerp(ID, tw, k1)));
    go(b1, half);
    X[ix[b1]] = C.S;
    go(b2, gu);
    X[ix[b2]] = add(C.S, rot(gu, sub(H(b2), H(b1))));
    let t = ID;
    if (end) t = twistOf(qmul(qinv(gl), end), l0);
    go(b3, qmul(gl, slerp(ID, t, 0.25)));
    X[ix[b3]] = C.E;
    go(b4, qmul(gl, slerp(ID, t, 0.7)));
    X[ix[b4]] = add(C.E, rot(gl, sub(H(b4), H(b3))));
  }
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Dónde queda el codo (o la rodilla) entre dos puntos, hacia donde diga `pole`. */
function bend(S, W, a, b, pole, name, warn) {
  let d = dist(S, W);
  const dir = unit(sub(W, S)), max = (a + b) * 0.9985;
  if (d > max) { if (d - max > 0.012) warn.push(`${name}: no llega por ${((d - max) * 100).toFixed(1)} cm`); d = max; }
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), p = perp(pole, dir), E = add(add(S, dir, x), p, h);
  return { S, E, W: add(S, dir, d), n: unit(cross(p, dir)) };
}

/** La malla doblada (posiciones nuevas) con los huesos de `R` (de pose()). Mezcla de giros con cuaterniones duales: sin estrangular
 * los codos ni las muñecas. */
export function skin(M, R) {
  const { pos, joint, weight, bones: B, n } = M, out = new Float32Array(n * 3);
  const D = B.map((b, i) => { const q = R.G[i], t = sub(R.X[i], rot(q, b.h)); return [q, [0.5 * (t[0] * q[3] + t[1] * q[2] - t[2] * q[1]), 0.5 * (t[1] * q[3] + t[2] * q[0] - t[0] * q[2]), 0.5 * (t[2] * q[3] + t[0] * q[1] - t[1] * q[0]), -0.5 * (t[0] * q[0] + t[1] * q[1] + t[2] * q[2])]]; });
  for (let i = 0; i < n; i++) {
    let a0 = 0, a1 = 0, a2 = 0, a3 = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, ref = null;
    for (let k = 0; k < 4; k++) {
      let w = weight[i * 4 + k] / 255;
      if (!w) continue;
      const [q, d] = D[joint[i * 4 + k]];
      ref ??= q;
      if (q[0] * ref[0] + q[1] * ref[1] + q[2] * ref[2] + q[3] * ref[3] < 0) w = -w;
      a0 += q[0] * w; a1 += q[1] * w; a2 += q[2] * w; a3 += q[3] * w; b0 += d[0] * w; b1 += d[1] * w; b2 += d[2] * w; b3 += d[3] * w;
    }
    const l = 1 / Math.hypot(a0, a1, a2, a3), q = [a0 * l, a1 * l, a2 * l, a3 * l];
    b0 *= l; b1 *= l; b2 *= l; b3 *= l;
    const t = [2 * (-b3 * q[0] + b0 * q[3] - b1 * q[2] + b2 * q[1]), 2 * (-b3 * q[1] + b0 * q[2] + b1 * q[3] - b2 * q[0]), 2 * (-b3 * q[2] - b0 * q[1] + b1 * q[0] + b2 * q[3])];
    const v = add(rot(q, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), t);
    out[i * 3] = v[0]; out[i * 3 + 1] = v[1]; out[i * 3 + 2] = v[2];
  }
  return out;
}

/** Dónde cae el peso (el centro de masas), con el reparto del cuerpo humano por segmentos: para que ninguna postura se caiga. */
export function balance(M, R) {
  const { ix } = M, X = (b) => R.X[ix[b]], mid = (a, b, k) => mix(X(a), X(b), k), S = [[0.497, mix(X('root'), X('neck01'), 0.5)], [0.081, X('head')]];
  for (const s of ['.L', '.R']) S.push([0.028, mid('upperarm01' + s, 'lowerarm01' + s, 0.44)], [0.022, mid('lowerarm01' + s, 'wrist' + s, 0.6)], [0.1, mid('upperleg01' + s, 'lowerleg01' + s, 0.43)], [0.0465, mid('lowerleg01' + s, 'foot' + s, 0.43)], [0.0145, mid('foot' + s, 'toes' + s, 0.5)]);
  const m = S.reduce((a, [w]) => a + w, 0);
  return S.reduce((a, [w, p]) => add(a, p, w / m), [0, 0, 0]);
}
