// Los demás enemigos (zombis, velociraptor, piratas, esqueletos, diablillo y puglin): ya eran personajes enteros, pero de color liso y a
// piezas sueltas (hasta diez dibujos cada uno). Aquí se funden en una malla con su mismo esqueleto y sus mismas animaciones, y se visten:
// de qué es cada parte (carne, hueso, tela, metal, pelo, dientes), su relieve (costillas, arrugas, pliegues, escamas), ojos de verdad con
// párpados donde llevaban dos bolas negras, uñas, mugre y sangre seca. Se trabaja en metros, de pie y con los ejes del modelo.
import { Matrix4, Vector3 } from 'three';
import { acc } from './glb.mjs';
import { cells, clamp, cross, fbm, Mesh, mix, noise, norm, ridge, rng, smooth, TYPE } from './malla.mjs';
import { ball, claw, limb } from './miembros.mjs';

const { skin, hard, wet, cloth, metal, eye, hair, glow } = TYPE;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len = (a) => Math.hypot(...a);
const mul = (a, b, k = 1) => a.map((x, i) => x * mix(1, b[i], k));

/** Todas las mallas de un modelo en una, en metros y de pie. `tex(uv, material)` da su color; `parts` dice de qué es cada cara. */
export function gather(G, { k, tex, parts, skip = [], turn = 0, weld = null }) {
  const j = G.j, up = new Map(), local = j.nodes.map((n) => (n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(new Vector3(...(n.translation ?? [0, 0, 0])), quat(n.rotation), new Vector3(...(n.scale ?? [1, 1, 1])))));
  j.nodes.forEach((n, i) => n.children?.forEach((c) => up.set(c, i)));
  const world = (i) => (up.has(i) ? world(up.get(i)).multiply(local[i]) : local[i].clone());
  const main = j.nodes.findIndex((n) => n.skin !== undefined && n.mesh !== undefined), si = j.nodes[main].skin, sk = j.skins[si], names = sk.joints.map((q) => j.nodes[q].name), bindOf = (q) => {
    const raw = acc(G, j.skins[q].inverseBindMatrices);
    return sk.joints.map((n) => new Matrix4().fromArray(raw, 16 * j.skins[q].joints.indexOf(n)));
  }, IB = bindOf(si);
  // (de la malla al modelo de pie: lo que dice su nodo, que es como la hicieron; y los huesos, a esa misma postura)
  // (`turn`: los que en reposo no miran a +z, girados: así todos se visten igual)
  const K = new Matrix4().makeRotationY(turn).scale(new Vector3(k, k, k)).multiply(world(main)), Ki = K.clone().invert(), M = new Mesh(), v = new Vector3(), ibm = IB.map((m) => m.clone().multiply(Ki));
  let base = 0;
  j.nodes.forEach((nd, ni) => {
    if (nd.mesh === undefined || skip.includes(nd.name)) return;
    // (lo que va colgado de un hueso —el arma, el casco—: en su sitio y solo de ese hueso)
    let at = nd.skin === undefined || nd.skin === si ? K : ibm[0].clone().invert().multiply(bindOf(nd.skin)[0]), own = null;
    if (nd.skin === undefined) {
      let q = ni, chain = new Matrix4();
      while (up.has(q) && !sk.joints.includes(q)) chain = local[q].clone().multiply(chain), q = up.get(q);
      const b = sk.joints.indexOf(q);
      if (b < 0) throw new Error('sin hueso: ' + nd.name);
      at = ibm[b].clone().invert().multiply(chain);
      own = b;
    }
    for (const pr of j.meshes[nd.mesh].primitives) {
      const a = pr.attributes, P = acc(G, a.POSITION), UV = a.TEXCOORD_0 !== undefined ? acc(G, a.TEXCOORD_0) : null, skd = own === null, x = Mesh.from(P, UV, skd ? acc(G, a.JOINTS_0) : null, skd ? acc(G, a.WEIGHTS_0) : null, acc(G, pr.indices), 2e3 / (len([0, 1, 2].map((c) => K.elements[c])) > 5 ? 0.02 : 1)), off = M.P.length, mt = j.materials[pr.material];
      const ps = x.pieces();
      x.P.forEach((p, i) => {
        v.set(...p).applyMatrix4(at);
        M.P.push([v.x, v.y, v.z]);
        M.B.push(own === null ? x.B[i] : new Map([[own, 1]]));
        M.C.push([1, 1, 1]);
      });
      const flip = at.determinant() < 0;
      for (const f of x.F) {
        const uv = UV ? f.uv : f.uv.map(() => tex.flat(mt.name)), s = f.s.map((q) => q + off);
        M.F.push({ s: flip ? [s[0], s[2], s[1]] : s, uv: flip ? [uv[0], uv[2], uv[1]] : uv, piece: f.piece + base, type: skin, from: nd.name, mat: mt.name });
      }
      base += ps.length;
    }
  });
  // de qué es cada cara: por su color, su malla y dónde está
  for (const f of M.F) {
    const u = [0, 1].map((c) => (f.uv[0][c] + f.uv[1][c] + f.uv[2][c]) / 3), rgb = tex(u), p = [0, 1, 2].map((c) => (M.P[f.s[0]][c] + M.P[f.s[1]][c] + M.P[f.s[2]][c]) / 3);
    const r = parts({ key: rgb.map((x) => (x >> 4).toString(16)).join(''), rgb, p, from: f.from, mat: f.mat, bone: names[[...M.B[f.s[0]]].sort((a, z) => z[1] - a[1])[0][0]] });
    if (!r) f.type = -1;
    else [f.type, f.k] = r;
  }
  M.F = M.F.filter((f) => f.type >= 0);
  // (los que traían cada color en una malla aparte: cosidos donde se tocan, para que al afinarlos no se abran)
  if (weld) {
    const at = new Map(), to = M.P.map((p, i) => {
      const id = weld(p) ? p.map((x) => Math.round(x * 2000)).join() : '#' + i;
      if (!at.has(id)) at.set(id, i);
      return at.get(id);
    });
    for (const f of M.F) f.s = f.s.map((q) => to[q]);
    M.F = M.F.filter((f) => f.s[0] !== f.s[1] && f.s[1] !== f.s[2] && f.s[0] !== f.s[2]);
  }
  return { m: M, joints: names, ibm, skin: si, k };
}
import { Quaternion } from 'three';
function quat(r) {
  return r ? new Quaternion(...r) : new Quaternion();
}

/** Encoge (o agranda) lo que cuelga de un hueso —la cabeza— sin tocar sus animaciones: sus vértices, los huesos hijos y sus pistas. */
export function resize(S, G, name, s) {
  const { m, joints, ibm } = S, j = G.j, sk = j.skins[S.skin], id = new Map(sk.joints.map((q, i) => [q, i])), root = joints.indexOf(name), sub = new Set();
  const go = (q, top) => {
    if (id.has(q)) sub.add(id.get(q));
    for (const c of j.nodes[q].children ?? []) go(c, false);
  };
  go(sk.joints[root], true);
  const c = new Vector3().setFromMatrixPosition(ibm[root].clone().invert());
  m.P.forEach((p, i) => {
    let w = 0;
    for (const [b, x] of m.B[i]) if (sub.has(b)) w += x;
    const t = mix(1, s, w);
    p[0] = c.x + (p[0] - c.x) * t, p[1] = c.y + (p[1] - c.y) * t, p[2] = c.z + (p[2] - c.z) * t;
  });
  S.moved = [];
  for (const b of sub) if (b !== root) {
    const B = ibm[b].clone().invert(), q = new Vector3().setFromMatrixPosition(B).sub(c).multiplyScalar(s).add(c);
    B.setPosition(q);
    ibm[b].copy(B).invert();
    S.moved.push([sk.joints[b], s]);
  }
}

/** Un párpado: un casquete algo mayor que el ojo, del que se ve la parte de arriba (o la de abajo); su hueso lo cierra. */
function lid(m, { at, r, dir, edge, back = 2.2, tilt = 0, low = false, bone, piece, uv, seg = 10, rows = 6 }) {
  const f = norm(dir), rt = norm(cross([0, 1, 0], f)), upv = cross(f, rt), sg = low ? -1 : 1, G = [], b = bone instanceof Map ? bone : new Map([[bone, 1]]);
  for (let i = 0; i <= rows; i++) for (let q = 0; q <= seg; q++) {
    const a = ((q / seg) * 2 - 1) * 1.45, e = i === 0 ? edge : mix(edge, back, (i - 1) / (rows - 1)), R = r * (i === 0 ? 0.97 : 1), ca = Math.cos(a), x = Math.sin(a), y = ca * Math.sin(e) * sg, z = ca * Math.cos(e), ct = Math.cos(tilt), st = Math.sin(tilt);
    const d = [x * ct - y * st, x * st + y * ct, z];
    G.push(m.P.length);
    m.P.push(add(add(add(at, rt, d[0] * R), upv, d[1] * R), f, d[2] * R));
    m.B.push(new Map(b));
    m.C.push([1, 1, 1]);
  }
  const n = seg + 1;
  for (let i = 0; i < rows; i++) for (let q = 0; q < seg; q++) {
    const A = G[i * n + q], B = G[i * n + q + 1], C = G[(i + 1) * n + q + 1], D = G[(i + 1) * n + q];
    for (const s of [[A, B, C], [A, C, D]]) m.F.push({ s: low ? [s[0], s[2], s[1]] : s, uv: [[...uv], [...uv], [...uv]], piece, type: skin, k: 'lid' });
  }
}

/**
 * Lo de cada uno. `head`, lo que se encoge la cabeza (eran cabezones); `parts`, de qué es cada cara; `eyes`, sus ojos (qué piezas los
 * llevaban, lo grandes que son, lo abiertos y lo fruncidos); `relief`, el bulto de su piel (m); `loop`, cuántas veces se alisa y afina;
 * `nails`, las uñas; `tris`, los triángulos de cerca y de lejos. Los tintes, en `T` (los de pinta.mjs, en metros).
 */
export const DRESS = {};
const near = (c, q) => len(add(c, q, -1));

/** La forma: devuelve lo que necesita el resto (la malla, sus piezas, los ojos, los huesos nuevos). */
export function dress(name, S, tex) {
  const D = DRESS[name], { m, joints } = S, kindOf = new Map(), along = new Map(), bones = [], R = rng(name.length * 991 + name.charCodeAt(1)), jn = (n) => joints.indexOf(n), headJ = Math.max(jn('Head'), jn('head')), one = (n) => new Map([[jn(n) >= 0 ? jn(n) : n, 1]]);
  let nid = 90000;
  const next = () => nid++, siteOf = (test) => {
    const o = new Set();
    for (const f of m.F) if (test(f)) for (const s of f.s) o.add(s);
    return [...o];
  };
  const C = { m, D, S, R, kindOf, along, bones, one, next, siteOf, tex, jn, at: (n) => new Vector3().setFromMatrixPosition(S.ibm[jn(n)].clone().invert()).toArray() };
  D.before?.(C);
  // ---------------------------------------------------------------- los ojos
  const eyes = [];
  C.eyes = eyes;
  const E = D.eyes;
  if (E) {
    const old = E.at ? E.at.map((c) => ({ c, r: E.size })) : (() => {
      // (las piezas que hacían de ojos: su centro y su radio)
      const by = new Map();
      for (const f of m.F) if (f.k === 'eye') {
        const id = f.piece + (m.P[f.s[0]][0] > 0 ? 0.5 : 0); // (en alguno, los dos ojos son de la misma pieza que la cara)
        let q = by.get(id);
        if (!q) by.set(id, (q = new Set()));
        for (const s of f.s) q.add(s);
      }
      return [...by.values()].map((q) => {
        const lo = [9, 9, 9], hi = [-9, -9, -9];
        for (const s of q) for (let c = 0; c < 3; c++) lo[c] = Math.min(lo[c], m.P[s][c]), hi[c] = Math.max(hi[c], m.P[s][c]);
        return { c: [0, 1, 2].map((c) => (lo[c] + hi[c]) / 2), r: Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 };
      });
    })();
    m.F = m.F.filter((f) => f.k !== 'eye');
    for (const o of old) {
      const sd = Math.abs(o.c[0]) < 0.01 ? 0 : Math.sign(o.c[0]), r = o.r * (E.k ?? 1), dir = norm([sd * (E.out ?? 0.2), E.up ?? -0.03, 1]), c = add(o.c, [sd * (E.dx ?? 0), E.dy ?? 0, E.dz ?? 0]), id = next();
      ball(m, { at: c, r, dir, bone: one(joints[headJ]), piece: id, type: eye, seg: 12, rings: 5 });
      kindOf.set(id, 'eye');
      eyes.push({ c, r, sd, dir });
      if (E.open !== undefined) {
        const bn = 'Lid' + (sd > 0 ? 'L' : sd < 0 ? 'R' : ''), a = next(), b = next();
        lid(m, { at: c, r: r * 1.09, dir, edge: mix(0.1, 1.05, E.open), tilt: (E.tilt ?? 0.35) * sd, bone: one(bn), piece: a, uv: C.uvSkin ?? tex.near(E.skin) });
        lid(m, { at: c, r: r * 1.07, dir, edge: E.low ?? 0.62, back: 1.9, tilt: (E.tilt ?? 0.35) * sd * 0.4, low: true, bone: one(joints[headJ]), piece: b, uv: C.uvSkin ?? tex.near(E.skin), rows: 4 });
        kindOf.set(a, 'lidtop');
        kindOf.set(b, 'lid');
        bones.push({ name: bn, parent: joints[headJ], at: c });
      }
    }
  }
  D.shape?.(C);
  for (let i = 0; i < (D.loop ?? 0); i++) m.loop((f) => D.loopOf?.(f, i, C) ?? (f.type !== eye && f.k !== 'lid'), D.crease ? D.crease(m) : undefined);
  // ---------------------------------------------------------------- las uñas: en la punta de cada dedo, con su hueso
  for (const [b, q] of D.nails ?? []) {
    const bi = jn(b);
    if (bi < 0) continue;
    const B = S.ibm[bi].clone().invert(), o = new Vector3().setFromMatrixPosition(B).toArray(), y = new Vector3(0, 1, 0).transformDirection(B).toArray();
    let tip = null, far = -9;
    m.P.forEach((p, i) => {
      if ((m.B[i].get(bi) ?? 0) < 0.5) return;
      const d = add(p, o, -1), t = d[0] * y[0] + d[1] * y[1] + d[2] * y[2];
      if (t > far) far = t, tip = p;
    });
    if (!tip) continue;
    const id = next(), at = add(o, y, far - q.r * 0.6), z = add(at, [0, 1, 0], q.lift ?? 0.002);
    claw(m, { at: z, dir: add(y, [0, q.dy ?? 0, 0]), len: q.len, r: q.r, flat: q.flat ?? 0.6, bend: q.bend ?? [0, -1, 0], curl: q.curl ?? 0.35, bone: one(b), piece: id, type: hard, uv: tex.near([170, 150, 120]), along, seg: 5 });
    kindOf.set(id, 'claw');
  }
  // ---------------------------------------------------------------- el relieve
  const N = m.normals(), T = new Map(), kd = new Map();
  for (const f of m.F) for (const s of f.s) {
    if (!T.has(s) || f.type === skin) T.set(s, f.type), kd.set(s, f.k ?? kindOf.get(f.piece));
  }
  const edgeOf = new Set(); // (los sitios donde se juntan dos cosas: se mueven menos, que no se abran)
  const first = new Map();
  for (const f of m.F) for (const s of f.s) {
    if (first.has(s) && first.get(s) !== f.type) edgeOf.add(s);
    first.set(s, f.type);
  }
  m.P.forEach((p, s) => {
    const t = T.get(s), k = kd.get(s);
    if (t === undefined || t === eye || k === 'lid' || k === 'lidtop' || k === 'claw') return;
    const n = N[s], q = [...p];
    let d = 0;
    if (t === skin) d = D.relief?.(p, n, k, C) ?? 0;
    else if (t === cloth) d = (D.folds ?? 1) * (0.012 * ridge([p[0], p[1] * 0.32, p[2]], 7, 2, 4) - 0.004 + 0.008 * fbm(p, 5, 2, 7));
    else if (t === hair) d = 0.014 * ridge([p[0], p[1] * 0.3, p[2]], 13, 2, 2) - 0.004;
    else if (t === metal) d = 0.003 * Math.min(0, noise(p[0] * 22, p[1] * 22, p[2] * 22)); // (abollado)
    else if (t === hard && k !== 'tooth') d = 0.004 * fbm(p, 12, 2, 5);
    if (edgeOf.has(s)) d *= 0.35;
    m.P[s] = add(q, n, d);
  });
  for (const f of m.F) if (f.k && !kindOf.has(f.piece)) kindOf.set(f.piece, f.k);
  D.after?.(C);
  return { m, kindOf, eyes, bones, along, k: S.k, H: 1, kd: T, M: C.M };
}

/** El color de cada esquina, sacado de su textura (en estos modelos, un muestrario de colores lisos): los que se parecen en un mismo sitio,
 * uno solo; los que no (la costura del pantalón con la piel), cada uno el suyo. La textura deja de hacer falta. */
export function bakeColor(m, tex) {
  const lin = (x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4), at = m.P.map(() => []);
  m.F.forEach((f) => {
    f.col = f.uv.map((u) => (f.type === eye ? [1, 1, 1] : tex(u)));
    if (f.type !== eye) f.s.forEach((s, q) => at[s].push([f, q]));
  });
  const base = m.P.map(() => [0.2, 0.2, 0.2]);
  at.forEach((l, s) => {
    const G = [];
    for (const [f, q] of l) {
      const c = f.col[q];
      let g = G.find((x) => x.type === f.type && Math.hypot(...x.c.map((v, i) => v / x.n - c[i])) < 46);
      if (!g) G.push((g = { type: f.type, c: [0, 0, 0], n: 0, l: [] }));
      g.n++, g.l.push([f, q]);
      for (let i = 0; i < 3; i++) g.c[i] += c[i];
    }
    for (const g of G) for (const [f, q] of g.l) f.col[q] = g.c.map((v) => lin(v / g.n));
    if (G[0]) base[s] = G.reduce((a, g) => (g.n > a.n ? g : a)).c.map((v, i) => lin(v / G.reduce((a, g) => (g.n > a.n ? g : a)).n));
  });
  for (const f of m.F) if (f.type !== eye) f.uv = f.uv.map(() => [0.5, 0.5]);
  return base;
}

/** El color grueso: lo de arriba oscuro y lo de abajo claro, los bajos con tierra, el cerco de los ojos, mugre en lo hondo y sangre seca. */
export function paintDress(name, Q, N) {
  const { m, eyes, kindOf, along } = Q, D = DRESS[name], T = D.T, type = new Map(), part = new Map();
  for (const f of m.F) for (const s of f.s) type.set(s, f.type), part.set(s, f.k ?? kindOf.get(f.piece));
  const M = Q.M, DIRT = [0.45, 0.36, 0.29], GORE = [0.105, 0.006, 0.006], base = Q.base;
  m.P.forEach((p, s) => {
    const t = type.get(s), k = part.get(s), n = N[s], u = along.get(s) ?? 0.5, y = p[1];
    if (t === undefined) return;
    const b = fbm(p, 3.1, 3, 11), b2 = fbm(p, 8, 2, 33), g = (c, v = T.blot ?? 0.3) => c.map((x, i) => x * (1 + v * (b * 1.2 + b2 * 0.7) * [1, 0.94, 0.86][i]));
    const over = D.paint?.(p, n, t, k, { b, b2, u, s, m });
    let c = [1, 1, 1];
    if (t === eye) return void (m.C[s] = c);
    if (t === glow) c = T.lamp ?? [2, 2, 2];
    else if (t === hard) {
      if (k === 'tooth') c = mul([1.3, 1.18, 0.95], [0.42, 0.28, 0.2], smooth(0.1, 0.75, 0.5 + 0.9 * b2));
      else if (k === 'claw') c = mul([0.6, 0.5, 0.4], [0.35, 0.25, 0.2], smooth(0.7, 0.1, u));
      else c = g(T.hard ?? [1, 1, 1], 0.4);
    } else if (t === wet) c = k === 'tongue' ? g([1.25, 0.75, 0.75], 0.2) : k === 'gore' ? g([0.9, 0.35, 0.35]) : [0.35, 0.16, 0.18];
    else if (t === metal) c = mul(g(T.metal ?? [0.85, 0.86, 0.9], 0.25), [0.62, 0.36, 0.2], 0.75 * smooth(0.12, 0.45, b + 0.35 * b2)); // (con su óxido)
    else if (t === cloth) c = mul(g(T.cloth ?? [0.8, 0.78, 0.76], 0.34), DIRT, 0.8 * smooth(0.42, 0.05, y + 0.1 * b));
    else if (t === hair) c = g(T.hair ?? [0.8, 0.75, 0.7], 0.45);
    else {
      c = T.gain ?? [1.1, 1.1, 1.1];
      c = mul(c, T.back ?? [0.6, 0.58, 0.55], 0.8 * smooth(0.1, -0.7, n[2]) * 0.6 + 0.4 * smooth(0.3, 0.95, n[1]));
      c = mul(c, T.belly ?? [1.2, 1.12, 1], 0.6 * smooth(0.2, 0.9, n[2]) * smooth(0.6, -0.3, n[1]));
      if (T.spots) c = mul(c, T.spots[0], smooth(T.spots[2] + 0.1, T.spots[2] - 0.05, cells(p, T.spots[1], 12).d) * (cells(p, T.spots[1], 12).id > 0.45 ? 0.85 : 0));
      c = g(c, T.blot ?? 0.45);
      let sore = 0;
      for (const e of eyes) sore = Math.max(sore, smooth(2.1, 1.05, near(e.c, p) / e.r));
      if (k === 'lid' || k === 'lidtop') sore = Math.max(sore, 0.75);
      c = mul(c, T.sore ?? [0.5, 0.3, 0.32], 0.85 * sore);
      c = mul(c, DIRT, 0.7 * smooth(0.3, 0.02, y + 0.12 * b));
    }
    // la sangre seca: a la boca y a las manos, a salpicones
    if (T.blood && t !== metal && t !== glow) {
      let h = M ? smooth(M.r * 2.2, M.r * 0.6, near(M.c, p) + 0.06 * b2 + (p[1] > M.c[1] + M.h ? 0.05 : 0)) : 0;
      h = Math.max(h, 0.9 * smooth(0.25, 0.8, D.hand?.(p) ?? 0) * smooth(-0.45, 0.25, b2 + b));
      h = Math.max(h, 0.9 * smooth(0.3, 0.44, fbm(p, 4.3, 3, 71)));
      h = Math.min(1, h * T.blood * 1.25) * (0.75 + 0.25 * smooth(-0.2, 0.3, b2));
      const w = [0, 1, 2].map((i) => Math.min(2.5, (GORE[i] * (1 + 1.1 * Math.max(0, b))) / Math.max(0.012, base[s][i])));
      c = c.map((x, i) => mix(x, w[i], h));
    }
    m.C[s] = over ? over(c) : c;
  });
}

// ================================================================ piezas que se repiten
const NAIL = (bones, len, r, more = {}) => bones.map((b) => [b, { len, r, ...more }]);
const LR = (names) => ['L', 'R'].flatMap((s) => names.map((n) => `${n}.${s}`));
const band = (y, a, b, e = 0.05) => smooth(a - e, a + e, y) * smooth(b + e, b - e, y);

/** Costillas: hundidas entre una y otra, a los lados y por delante, cayendo hacia fuera. */
const ribs = (p, { y0, y1, x, n, k }) => band(p[1], y0, y1, 0.03) * smooth(x, x * 0.8, Math.abs(p[0])) * k * Math.min(1, Math.abs(p[0]) / (x * 0.3)) * Math.sin(((p[1] - y0 + Math.abs(p[0]) * 0.4) / (y1 - y0)) * n * 2 * Math.PI);
/** Las cuencas: el arco de la ceja por encima, la ojera por debajo y el hueco alrededor del ojo. */
const sockets = (p, C, k = 1) => {
  let d = 0;
  for (const e of C.eyes) {
    const v = add(p, e.c, -1), r = Math.hypot(v[0], v[1], v[2] * 0.55) / e.r;
    if (r > 2.8 || v[2] < -2 * e.r) continue;
    const hi = v[1] / e.r, inn = e.sd ? -(v[0] * e.sd) / e.r : 0;
    d += k * e.r * (0.45 * Math.exp(-(((r - 1.6) / 0.34) ** 2)) * (0.25 + 0.95 * smooth(-0.1, 1, hi) + 0.45 * smooth(0.2, 1.2, inn) * smooth(0, 0.8, hi)) - 0.4 * Math.exp(-(((r - 1.05) / 0.32) ** 2)) - 0.12 * Math.exp(-(((r - 1.85) / 0.2) ** 2)) * smooth(0.2, -0.8, hi));
  }
  return d;
};
/** Las arrugas que rodean la boca. */
const mouthFolds = (p, M, k = 0.012) => {
  const a = p[0] / M.w, b = (p[1] - M.c[1]) / M.h, r = Math.hypot(a, b);
  return p[2] < M.c[2] - M.w * 1.2 || r > 3 ? 0 : k * (1.1 * Math.exp(-(((r - 1.2) / 0.2) ** 2)) - 0.9 * Math.exp(-(((r - 1.6) / 0.16) ** 2)) + 0.5 * Math.exp(-(((r - 2) / 0.22) ** 2)));
};
/** Carne podrida: bultos, pliegues finos y boquetes. */
const rot = (p, k = 1) => {
  const c = cells(p, 5.2, 3);
  return k * (0.011 * fbm(p, 3, 3, 21) + 0.007 * ridge(p, 8.5, 2, 6) - 0.003 - (c.id > 0.62 ? 0.014 * smooth(0.36, 0.16, c.d) : 0));
};
/** Hueso viejo: astillado, con grietas y picado. */
const oldBone = (p, k = 1) => k * (0.005 * fbm(p, 6, 3, 9) - 0.007 * smooth(0.9, 0.99, ridge(p, 4.2, 1, 4)) - 0.004 * smooth(0.3, 0.12, cells(p, 13, 5).d) * (cells(p, 13, 5).id > 0.7 ? 1 : 0));
/** El contorno de la boca (donde la carne se junta con lo de dentro): su centro, su ancho y su alto. */
function mouthOf(C, part = 'mouth') {
  const a = new Set(), b = new Set();
  for (const f of C.m.F) for (const s of f.s) (f.k === part ? a : f.type === skin ? b : new Set()).add(s);
  const rim = [...a].filter((s) => b.has(s)), P = rim.map((s) => C.m.P[s]), lo = [0, 1, 2].map((c) => Math.min(...P.map((q) => q[c]))), hi = [0, 1, 2].map((c) => Math.max(...P.map((q) => q[c])));
  return { rim, c: [0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], w: (hi[0] - lo[0]) / 2, h: (hi[1] - lo[1]) / 2, r: Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 };
}
/** Dos filas de dientes desiguales por dentro de los labios (cada uno, con los huesos del labio que tiene al lado). */
function fangs(C, M, { up, down, h, r, inn = 0.012, sharp = 1 }) {
  const { m, R } = C;
  for (const [n, sg] of [[up, -1], [down, 1]]) for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1, x = u * M.w * 0.82 + (R() - 0.5) * 0.12 * (M.w / n);
    let y = 0, z = 0, w = 0, best = -1, bd = 9;
    for (const s of M.rim) {
      const p = m.P[s];
      if (sg < 0 ? p[1] < M.c[1] + M.h * 0.1 : p[1] > M.c[1] - M.h * 0.1) continue;
      const d = Math.abs(p[0] - x), k = Math.exp(-((d / (M.w * 0.25)) ** 2)) + 1e-9;
      y += p[1] * k, z += p[2] * k, w += k;
      if (d < bd) bd = d, best = s;
    }
    if (best < 0) continue;
    const fang = Math.abs(Math.abs(u) - 0.55) < 0.9 / n, id = C.next(), L = h * (fang ? 1.25 : 0.72) * (0.75 + 0.5 * R());
    claw(m, { at: [x, y / w - sg * 0.012, z / w - inn], dir: [(R() - 0.5) * 0.35, sg, 0.12], len: L + 0.012, r: r * (fang ? 1.15 : 0.95) * (0.85 + 0.3 * R()), bend: [0, 0, -1], curl: 0.15 * sharp, bone: new Map(m.B[best]), piece: id, type: hard, uv: C.tex.near([196, 184, 150]), along: C.along, seg: 5, up: [0, 0, 1] });
    C.kindOf.set(id, 'tooth');
  }
}
/** Una mandíbula: lo de debajo de la boca, por delante de la bisagra, pasa a un hueso nuevo que abre y cierra (src/style/flesh.ts). */
function jaw(C, { y, z, soft = 0.03, of = () => true, head = C.jn('Head') >= 0 ? 'Head' : 'head' }) {
  const { m } = C, h = C.jn(head);
  m.P.forEach((p, s) => {
    const w = m.B[s].get(h) ?? 0;
    if (w < 0.02 || !of(s)) return;
    const k = w * smooth(y + soft, y - soft, p[1]) * smooth(z, z + 2.5 * soft, p[2]);
    if (k > 0.01) m.B[s].set(h, w - k), m.B[s].set('Jaw', (m.B[s].get('Jaw') ?? 0) + k);
  });
  C.bones.push({ name: 'Jaw', parent: head, at: [0, y, z] });
}
/** Lo que hay delante de la cara en (x, y): hasta dónde llega la piel. */
function front(C, x, y) {
  let z = -9;
  for (const f of C.m.F) {
    const [a, b, c] = f.s.map((s) => C.m.P[s]), d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]));
  }
  return z;
}
/** Las cejas de dibujo animado (dos tiras negras), del color de la piel y convertidas en el arco de hueso del ojo. */
const browBone = (C, uv, k = [1.1, 1.3, 1.2]) => {
  const by = new Map();
  for (const f of C.m.F) if (f.k === 'brow') {
    f.uv = f.uv.map(() => [...uv]);
    let q = by.get(f.piece);
    if (!q) by.set(f.piece, (q = new Set()));
    for (const s of f.s) q.add(s);
  }
  for (const q of by.values()) {
    const c = [0, 0, 0];
    for (const s of q) for (let i = 0; i < 3; i++) c[i] += C.m.P[s][i] / q.size;
    for (const s of q) C.m.P[s] = C.m.P[s].map((x, i) => c[i] + (x - c[i]) * k[i] + (i === 1 ? 0.004 * noise(x * 60, c[0] * 9, 2) : 0));
  }
};
const uvOf = (C, test) => {
  const f = C.m.F.find(test);
  return [0, 1].map((c) => (f.uv[0][c] + f.uv[1][c] + f.uv[2][c]) / 3);
};

// ================================================================ cada uno
DRESS.zgreen = {
  file: 'zombie_basic.glb', k: 1.2, head: ['Head', 0.86], loop: 1, tris: [6600, 1800], skip: ['Eyelid'], dye: [0.42, 0.98, 1, 0.86], loopOf: (f) => f.type === skin && f.k !== 'lid',
  parts: ({ key, p }) => ({
    795: [skin, 'skin'], 673: [skin, 'skin'], 222: [skin, 'brow'], 456: [cloth, 'shorts'], 643: [cloth, 'belt'], 833: [wet, 'tongue'], 947: p[1] > 1.2 ? [wet, 'gore'] : [wet, 'mouth'], 997: p[1] > 0.84 ? null : [metal, 'buckle'], 111: p[1] > 1.1 ? [eye, 'eye'] : [cloth, 'shoe'],
  })[key] ?? (key === '997' ? null : [cloth, 'shoe']),
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'skin');
    browBone(C, C.uvSkin, [1.08, 1.5, 1.5]);
    C.M = mouthOf(C);
    fangs(C, C.M, { up: 6, down: 6, h: 0.046, r: 0.0165 });
    jaw(C, { y: C.M.c[1], z: C.M.c[2] - 0.22, soft: 0.035, of: () => true });
  },
  eyes: { k: 0.86, out: 0.22, dz: -0.006, dy: -0.004, open: 0.62, low: 0.42, tilt: 0.3 },
  nails: NAIL(LR(['Index3', 'Middle3', 'Pinky3', 'Thumb2']), 0.055, 0.016),
  relief: (p, n, k, C) => (k === 'brow' ? 0.004 * fbm(p, 14, 2, 3) : sockets(p, C, 1) + rot(p) + mouthFolds(p, C.M) + ribs(p, { y0: 0.66, y1: 0.98, x: 0.2, n: 4, k: 0.009 }) * smooth(-0.2, 0.3, Math.abs(n[2]))),
  hand: (p) => smooth(0.62, 0.85, Math.abs(p[0])),
  T: { gain: [1.0, 0.98, 0.9], back: [0.55, 0.56, 0.48], belly: [1.25, 1.14, 0.98], blot: 0.6, sore: [0.62, 0.3, 0.34], spots: [[0.62, 0.42, 0.36], 4.2, 0.36], blood: 0.75, cloth: [0.6, 0.6, 0.58] },
};
DRESS.zchubby = {
  file: 'zombie_chubby.glb', k: 1.1, loop: 1, tris: [6600, 1800], dye: [0.5, 1.05, 0.98, 0.92], loopOf: (f) => f.type === skin && f.k !== 'lid',
  parts: ({ key, from, p }) => ({ 569: [skin, 'skin'], 653: [cloth, 'shorts'], 997: null, 111: [eye, 'eye'], 947: [wet, 'mouth'], 972: [wet, 'tongue'] })[key] ?? (key === '997' ? null : [skin, 'skin']),
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'skin');
    for (const f of C.m.F) if (f.k === 'tongue') f.uv = f.uv.map(() => C.tex.near([150, 70, 110]));
    C.M = mouthOf(C);
    fangs(C, C.M, { up: 9, down: 8, h: 0.085, r: 0.019 });
  },
  eyes: { k: 0.8, out: 0.5, dy: -0.004, dz: 0.012, open: 0.5, low: 0.36, tilt: 0.34 },
  nails: NAIL(LR(['Index3', 'Middle3', 'Pinky3', 'Thumb2']), 0.06, 0.02),
  relief(p, n, k, C) {
    // (hinchado: pústulas y pliegues de grasa en la barriga)
    const c = cells(p, 6.5, 8), belly = band(p[1], 0.8, 1.3, 0.1) * smooth(-0.1, 0.4, n[2]);
    return sockets(p, C, 0.8) + rot(p, 1.1) + mouthFolds(p, C.M, 0.02) + (c.id > 0.55 ? 0.016 * smooth(0.4, 0.12, c.d) : 0) - 0.014 * belly * smooth(0.82, 1, Math.abs(Math.sin((p[1] - 0.12 * Math.cos(p[0] * 5)) * 17)));
  },
  hand: (p) => smooth(0.8, 1.05, Math.abs(p[0])),
  T: { gain: [1.15, 1.06, 0.98], back: [0.5, 0.5, 0.56], belly: [1.4, 1.2, 1.05], blot: 0.6, sore: [0.72, 0.32, 0.4], spots: [[0.95, 0.5, 0.5], 6.5, 0.24], blood: 0.8, cloth: [0.62, 0.58, 0.55] },
};
DRESS.zombie = {
  file: 'zombie.glb', k: 0.27, turn: -Math.PI / 2, loop: 3, tris: [6600, 1800], px: 128, dye: [0.5, 0.78, 0.8, 0.74],
  palette: async (sharp, base) => {
    // (sus colores venían aparte, en una imagen de 32 px sin suavizar)
    const r = await sharp(base('public/models/tex/zombie.png')).removeAlpha().resize(128, 128, { kernel: 'nearest' }).raw().toBuffer({ resolveWithObject: true });
    return { d: r.data, w: 128, h: 128 };
  },
  loopOf: (f, i, C) => f.type !== hard && f.type !== eye && f.k !== 'lid' && f.k !== 'finger' && (i < 2 || f.s.every((s) => (C.m.B[s].get(C.jn('Head')) ?? 0) + (C.m.B[s].get('Jaw') ?? 0) > 0.55)), // (la cara, más fina que lo demás)
  parts: ({ key }) => ({ eeb: [skin, 'skin'], eec: [hard, 'tooth'], d13: [wet, 'mouth'], 222: [cloth, 'belt'], db7: [hard, 'bone'], cba: [cloth, 'shirt'], '57a': [cloth, 'jeans'], a00: [wet, 'gore'] })[key] ?? [skin, 'skin'],
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'skin');
    const t = C.siteOf((f) => f.k === 'tooth').map((s) => C.m.P[s]), y = t.reduce((a, p) => a + p[1], 0) / t.length, w = Math.max(...t.map((p) => Math.abs(p[0])));
    C.M = C.D.M = { c: [0, y, Math.max(...t.map((p) => p[2]))], w, h: w * 0.4, r: w };
    C.D.eyes = { size: 0.0185, at: [1, -1].map((sd) => [sd * 0.036, y + 0.088, front(C, sd * 0.036, y + 0.088) - 0.011]), k: 1.1, out: 0.1, open: 0.42, low: 0.36, tilt: 0.34 };
    jaw(C, { y: y - 0.002, z: C.M.c[2] - 0.09, soft: 0.014 });
    // (sus manos eran manoplas: fuera lo de los dedos, que era un solo bloque, y cuatro dedos huesudos con su uña)
    for (const sd of ['Left', 'Right']) {
      const { m } = C, b = (i) => `${sd}HandIndex${i}`, A = C.at(b(1)), E = C.at(b(2)), sx = Math.sign(A[0]), out = [...m.B.keys()].filter((s) => [1, 2, 3].some((i) => (m.B[s].get(C.jn(b(i))) ?? 0) > 0.05) && sx * m.P[s][0] > sx * A[0]), wide = out.map((s) => m.P[s][2]), z0 = Math.min(...wide) + 0.018, z1 = Math.max(...wide) - 0.02;
      for (const s of out) {
        const p = m.P[s], over = sx * p[0] - (sx * A[0] + 0.052);
        if (over > 0) m.P[s] = [sx * (sx * A[0] + 0.052 + 0.1 * over), mix(p[1], A[1] - 0.012, 0.55), mix(p[2], (z0 + z1) / 2, 0.06)], m.B[s] = new Map([[C.jn(`${sd}Hand`), 0.5], [C.jn(b(1)), 0.5]]);
      }
      for (let i = 0; i < 4; i++) {
        const t = i / 3, id = C.next(), z = mix(z0, z1, t), l = [0.15, 0.178, 0.17, 0.13][i], fan = (t - 0.5) * 0.09, P = (u, dy) => [sx * (sx * A[0] + 0.015 + l * u), A[1] - 0.012 + dy, z + fan * u], w = (a, k, c) => new Map([[C.jn(b(a)), k], [C.jn(b(c)), 1 - k]].filter((q) => q[1] > 0));
        limb(m, { path: [[0, 0.002, 0.019, w(1, 1, 2)], [0.34, 0.006, 0.0165, w(1, 0.5, 2)], [0.42, 0.004, 0.0178, w(1, 0.3, 2)], [0.7, -0.012, 0.0135, w(2, 0.5, 3)], [0.76, -0.017, 0.0148, w(2, 0.3, 3)], [1.02, -0.04, 0.0105, w(3, 1, 2)]].map(([u, dy, r, q]) => ({ p: P(u, dy), r, b: q })), seg: 6, sub: 1, piece: id, type: skin, uv: C.uvSkin, cap: 0.6, along: C.along });
        for (const f of m.F) if (f.piece === id) f.k = 'finger';
        const nl = C.next(), tip = P(1.0, -0.033);
        claw(m, { at: tip, dir: [sx, -0.55, fan], len: 0.045, r: 0.0105, flat: 0.6, bend: [0, -1, 0], curl: 0.5, bone: C.one(b(3)), piece: nl, type: hard, uv: C.tex.near([190, 160, 100]), along: C.along, seg: 5 });
        C.kindOf.set(nl, 'claw');
      }
    }
  },
  nails: [['LeftHandThumb3', { len: 0.04, r: 0.011 }], ['RightHandThumb3', { len: 0.04, r: 0.011 }]],
  relief(p, n, k, C) {
    // (una calavera con la piel pegada: pómulos, mejillas y sienes hundidas, y la nariz comida)
    const M = C.M, x = Math.abs(p[0]), y = p[1] - M.c[1], g = (a, b, r, f = 1) => Math.exp(-(((x - a) ** 2 + ((y - b) * f) ** 2) / (r * r))), face = smooth(-0.05, 0.03, p[2] - M.c[2] + 0.09);
    return sockets(p, C, 1.5) + rot(p, 0.4) + mouthFolds(p, M, 0.007) + (y > -0.09 ? face * (0.013 * g(0.054, 0.052, 0.018, 1.5) - 0.017 * g(0.058, 0.012, 0.026) - 0.012 * g(0.068, 0.122, 0.028) - 0.02 * g(0, 0.046, 0.0105, 0.7) + 0.005 * Math.sin(y * 260 + 26 * x) * smooth(0.125, 0.15, y) * smooth(0.06, 0.02, x)) : 0);
  },
  paint(p, n, t, k, { b2, s, m }) {
    if (t !== skin || k === 'lid' || k === 'lidtop') return null;
    const M = DRESS.zombie.M, x = Math.abs(p[0]), y = p[1] - M.c[1], nose = p[2] > M.c[2] - 0.06 ? Math.exp(-((x ** 2 + ((y - 0.046) * 0.7) ** 2) / 0.0001)) : 0, vein = smooth(0.86, 0.97, ridge(p, 6.5, 1, 31));
    return (c) => mul(mul(c, [0.12, 0.05, 0.05], 0.95 * smooth(0.3, 0.8, nose)), [0.62, 0.5, 0.62], 0.7 * vein);
  },
  hand: (p) => smooth(0.55, 0.85, Math.abs(p[0])),
  T: { gain: [0.43, 0.42, 0.37], back: [0.6, 0.62, 0.55], belly: [1.2, 1.12, 0.98], blot: 0.8, sore: [0.4, 0.22, 0.24], spots: [[0.6, 0.42, 0.36], 5, 0.36], blood: 0.95, cloth: [0.62, 0.6, 0.56], hard: [0.95, 0.85, 0.7] },
};
DRESS.captain = {
  file: 'piratas/capitan.glb', k: 1, head: ['Head', 0.8], loop: 1, tris: [7600, 2100], dye: [0.72, 1, 1, 1], loopOf: (f) => f.k === 'skin' || f.k === 'beard',
  parts: ({ key, from, p }) => (from === 'Ernest' ? (key === 'b63' ? [hard, 'beak'] : [hair, 'feather']) : ({ c97: [skin, 'skin'], a42: p[1] > 1.2 ? [hair, 'brows'] : [hair, 'beard'], 812: [cloth, 'red'], 432: [cloth, 'coat'], 222: [cloth, 'hat'], 878: [metal, 'steel'], a9a: [metal, 'steel'], ea4: [metal, 'gold'], 445: [metal, 'cup'], 853: [cloth, 'leather'], 542: [cloth, 'leather'], 642: [cloth, 'boot'], 875: [cloth, 'shirt'], 111: [eye, 'eye'] })[key] ?? [cloth, 'coat']),
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'skin' && C.m.P[f.s[0]][1] > 1.1);
    jaw(C, { y: 1.02, z: 0.04, soft: 0.04, of: () => true });
  },
  eyes: { k: 1.02, out: 0.14, dz: -0.002, dy: -0.002, open: 0.64, low: 0.52, tilt: 0.46 },
  shape(C) {
    const { m, R } = C, by = new Map();
    // el ceño: las cejas, en V, más gruesas y echadas sobre los ojos
    for (const f of m.F) if (f.k === 'brows') for (const s of f.s) (by.get(f.piece) ?? by.set(f.piece, new Set()).get(f.piece)).add(s);
    for (const q of by.values()) {
      const c = [0, 0, 0];
      for (const s of q) for (let i = 0; i < 3; i++) c[i] += m.P[s][i] / q.size;
      const a = 0.3 * Math.sign(c[0]), co = Math.cos(a), si = Math.sin(a);
      for (const s of q) {
        const x = m.P[s][0] - c[0], y = (m.P[s][1] - c[1]) * 1.2;
        m.P[s] = [c[0] + x * co - y * si, c[1] - 0.004 + x * si + y * co, m.P[s][2] + 0.006];
      }
    }
    // la dentadura, bajo el bigote y sobre la barba: a la vista, apretada; dos de oro y un hueco (la de abajo va con la mandíbula)
    const ivory = C.tex.near([232, 214, 178]), gold = C.tex.near([236, 180, 48]);
    for (const up of [true, false]) for (let i = -4; i <= 4; i++) {
      if (up ? i === 3 : i === -2 || Math.abs(i) === 4) continue;
      const x = i * 0.0172 + (R() - 0.5) * 0.003, z = 0.137 - 3.2 * x * x, l = 0.034 * (0.86 + 0.24 * R()) * (up ? 1 : 0.82), id = C.next(), y0 = up ? 1.094 - 1.6 * x * x * 4 : 1.022, sg = up ? -1 : 1, b = C.one(up ? 'Head' : 'Jaw'), r = up && Math.abs(i) < 2 ? 0.0088 : 0.0076;
      limb(m, { path: [{ p: [x, y0, z - 0.004], r: r * 0.9, f: 0.7, b }, { p: [x + (R() - 0.5) * 0.003, y0 + sg * l * 0.6, z], r: r * 1.08, f: 0.62, b }, { p: [x + (R() - 0.5) * 0.004, y0 + sg * l, z + 0.001], r: r * 0.86, f: 0.5, b }], seg: 6, sub: 1, piece: id, type: (up && (i === -2 || i === 1)) ? metal : hard, uv: (up && (i === -2 || i === 1)) ? gold : ivory, cap: 0.35, along: C.along });
      C.kindOf.set(id, up && (i === -2 || i === 1) ? 'gold' : 'tooth');
    }
  },
  relief: (p, n, k, C) => sockets(p, C, 0.8) + 0.004 * ridge([p[0], p[1] * 2.2, p[2]], 11, 2, 5) + 0.005 * fbm(p, 6, 2, 8),
  T: { gain: [0.95, 0.86, 0.8], back: [0.62, 0.55, 0.5], belly: [1.12, 1.02, 0.95], blot: 0.4, sore: [0.72, 0.42, 0.4], blood: 0.25, cloth: [0.62, 0.6, 0.6], hair: [0.72, 0.62, 0.55], metal: [0.95, 0.95, 1] },
  paint(p, n, t, k) {
    if (k === 'gold') return (c) => mul(c, [1.25, 1.15, 0.85]);
    if (k !== 'skin' || p[1] < 1) return null;
    // (por dentro de la boca, oscuro; las arrugas del entrecejo; y un tajo viejo que le cruza un ojo)
    const x = Math.abs(p[0]), maw = smooth(0.142, 0.13, p[2]) * smooth(0.128, 0.1, x) * smooth(1.108, 1.092, p[1]) * smooth(1.0, 1.02, p[1]), frown = smooth(0.035, 0.015, Math.abs(x - 0.03)) * smooth(1.2, 1.215, p[1]) * smooth(1.27, 1.24, p[1]);
    const d = Math.abs((p[0] - 0.118) * 0.93 + (p[1] - 1.175) * -0.36), scar = smooth(0.011, 0.004, d) * smooth(1.05, 1.08, p[1]) * smooth(1.29, 1.26, p[1]);
    return (c) => mul(mul(mul(c, [0.13, 0.05, 0.05], maw), [0.62, 0.46, 0.44], 0.7 * frown), [1.05, 0.5, 0.48], 0.75 * scar);
  },
};
DRESS.skeleton = {
  file: 'piratas/esqueleto.glb', k: 1, head: ['Head', 0.8], loop: 0, tris: [7400, 2000], dye: [0.6, 1.02, 1.04, 1.08],
  parts: ({ key, from, p }) => (from === 'Weapon_Dagger' ? (key === '542' ? [cloth, 'leather'] : key === '997' ? [metal, 'gold'] : [metal, 'steel']) : ({ c97: [skin, 'bone'], 853: [cloth, 'leather'], 543: p[1] > 1.1 ? [skin, 'brow'] : [cloth, 'leather'], eee: [eye, 'eye'], 878: [metal, 'steel'], 556: [metal, 'steel'], 222: [skin, 'socket'] })[key] ?? [skin, 'bone']),
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'bone');
    browBone(C, C.uvSkin, [1.02, 1.05, 1.1]);
    jaw(C, { y: 1.02, z: -0.02, soft: 0.02 });
  },
  eyes: { k: 0.8, out: 0.1, dz: -0.006 },
  relief: (p, n, k) => (k === 'socket' ? 0 : oldBone(p, 1.1)),
  T: { gain: [0.98, 0.94, 0.86], back: [0.6, 0.55, 0.48], belly: [1.1, 1.06, 1], blot: 0.42, sore: [0.12, 0.08, 0.07], cloth: [0.6, 0.55, 0.5], metal: [0.9, 0.9, 0.95] },
  paint: (p, n, t, k) => (k === 'socket' ? () => [0.06, 0.045, 0.04] : k === 'brow' ? () => [0.85, 0.8, 0.7] : null),
};
const shark = (o) => ({
  k: 1, loop: 0, tris: [7400, 2000], dye: [0.62, 0.94, 0.98, 1], ...o,
  parts: ({ key, from }) => (/^Weapon/.test(from) ? (key === '542' ? [cloth, 'leather'] : key === 'ea4' ? [metal, 'gold'] : [metal, 'steel']) : ({ '68a': [skin, 'back'], 678: [skin, 'back'], '9bd': [skin, 'belly'], a9a: [skin, 'belly'], 222: [eye, 'eye'], cba: [hard, 'tooth'], 732: [wet, 'mouth'], 875: [cloth, 'shorts'], 542: [cloth, 'belt'], da4: [metal, 'gold'] })[key] ?? [skin, 'back']),
  before(C) {
    C.uvSkin = uvOf(C, (f) => f.k === 'back');
    const t = C.siteOf((f) => f.k === 'mouth' && C.m.P[f.s[0]][1] > 1.1).map((s) => C.m.P[s]), y = t.reduce((a, p) => a + p[1], 0) / t.length;
    C.M = { c: [0, y, Math.max(...t.map((p) => p[2]))], w: 0.15, h: 0.06, r: 0.13 };
    jaw(C, { y: y - 0.01, z: C.M.c[2] - 0.24, soft: 0.02 });
  },
  relief(p, n, k, C) {
    // (las branquias: cinco tajos a cada lado del cuello; el lomo, con cicatrices)
    const g = band(p[1], C.G[0], C.G[1], 0.02) * smooth(0.35, 0.8, Math.abs(n[0])) * smooth(-0.2, -0.05, p[2] - 0.05) ;
    return sockets(p, C, 0.7) - 0.012 * g * smooth(0.55, 0.95, Math.sin(p[2] * 150)) + 0.006 * fbm(p, 4, 3, 5) - 0.008 * smooth(0.93, 0.995, ridge([p[0] * 0.5, p[1], p[2]], 2.6, 1, 13));
  },
  T: { gain: [0.95, 0.95, 0.96], back: [0.5, 0.52, 0.56], belly: [1.1, 1.06, 1.04], blot: 0.36, sore: [0.42, 0.36, 0.42], blood: 0.5, cloth: [0.6, 0.58, 0.55], spots: [[0.66, 0.7, 0.74], 5.2, 0.26], metal: [0.9, 0.9, 0.95] },
  paint: (p, n, t, k) => (k === 'gold' ? (c) => mul(c, [1.25, 1.12, 0.8]) : null),
});
DRESS.sharky = shark({ file: 'piratas/sharky.glb', eyes: { k: 0.74, out: 1.1, open: 0.6, low: 0.5, tilt: 0.35 }, nails: NAIL(LR(['Index3', 'Middle3', 'Pinky3', 'Thumb2']), 0.05, 0.015) });
DRESS.mako = shark({ file: 'piratas/mako.glb', eyes: { k: 0.8, out: 0.95, open: 0.6, low: 0.5, tilt: 0.35 }, nails: NAIL(LR(['Index3', 'Middle3', 'Pinky3', 'Thumb2']), 0.05, 0.015) });
DRESS.sharky.shape = DRESS.mako.shape = (C) => (C.G = [C.M.c[1] - 0.17, C.M.c[1] - 0.03]);
const kay = (o) => ({
  head: ['head', 0.76], loop: 1, tris: [7600, 2100], dye: [0.72, 1, 1, 1.03], loopOf: (f) => f.k === 'bone' || f.k === 'jaw' || f.k === 'cloak', ...o,
  parts({ rgb: [r, g, b], from }) {
    if (/Eyes$/.test(from)) return [eye, 'eye'];
    const bone = r > 0x9a && r - b > 0x24 && g > 0x70 && r - g < 0x46;
    if (/Jaw$/.test(from)) return [skin, 'jaw'];
    if (/(Helmet|Hat|Axe|Blade|Shield|Staff)/.test(from)) return bone ? [hard, 'horn'] : Math.max(r, g, b) - Math.min(r, g, b) < 0x22 ? [metal, 'steel'] : [cloth, 'leather'];
    if (/Cloak$/.test(from)) return [cloth, 'cloak'];
    return bone ? [skin, 'bone'] : /(Warrior)/.test(from) && Math.max(r, g, b) - Math.min(r, g, b) < 0x20 ? [metal, 'steel'] : [cloth, 'cloth'];
  },
  before(C) {
    // (la quijada, que ya venía suelta: con su hueso)
    const h = C.jn('head'), k = C.siteOf((f) => f.k === 'jaw'), P = k.map((s) => C.m.P[s]), y = Math.max(...P.map((p) => p[1])), z = Math.min(...P.map((p) => p[2]));
    for (const s of k) C.m.B[s] = new Map([['Jaw', 1]]);
    C.bones.push({ name: 'Jaw', parent: 'head', at: [0, y - 0.02, z + 0.03] });
  },
  eyes: { k: 0.95, out: 0.06, dz: -0.03 },
  relief: (p, n, k) => oldBone(p, 1.2),
  T: { gain: [0.9, 0.86, 0.78], back: [0.6, 0.55, 0.48], belly: [1.08, 1.04, 0.98], blot: 0.42, sore: [0.16, 0.11, 0.1], cloth: [0.56, 0.52, 0.5], metal: [0.6, 0.6, 0.64], hard: [0.6, 0.54, 0.46] },
});
DRESS.skelminion = kay({ file: 'kaykit/esqueleto_minion.glb', k: 1.7 / 2.4 });
DRESS.skelwarrior = kay({ file: 'kaykit/esqueleto_warrior.glb', k: 1.85 / 2.4 });
DRESS.skelmage = kay({ file: 'kaykit/esqueleto_mage.glb', k: 1.8 / 2.4 });

/** Una boca de verdad donde había una raya: los labios de abajo pasan a la mandíbula, se abren un poco y por dentro van el paladar, la lengua
 * y los dientes. `up` y `low`, los sitios de cada labio, de una comisura a la otra. */
function maw(C, { up, low, y, z, open, teeth }) {
  const { m, R } = C, wetUv = C.tex.near([140, 50, 56]), id = C.next(), put = (p, b) => (m.P.push(p), m.B.push(new Map(b)), m.C.push([1, 1, 1]), m.P.length - 1), n = up.length;
  const c = Math.cos(open), s = Math.sin(open);
  m.P.forEach((p, i) => {
    const w = m.B[i].get('Jaw') ?? 0;
    if (!w) return;
    const dy = p[1] - y, dz = p[2] - z;
    m.P[i] = [p[0], mix(p[1], y + dy * c - dz * s, w), mix(p[2], z + dy * s + dz * c, w)];
  });
  for (const [L, sg, b] of [[up, 1, C.one('Head')], [low, -1, C.one('Jaw')]]) {
    const V = L.map((q) => put([m.P[q][0] * 0.66, m.P[q][1] + sg * 0.036, m.P[q][2] - 0.03], b)), F = [];
    for (let i = 0; i < n - 1; i++) F.push([L[i], L[i + 1], V[i + 1]], [L[i], V[i + 1], V[i]]);
    for (let i = 0; i < (n - 1) / 2; i++) {
      const a = V[i], e = V[i + 1], f = V[n - 2 - i], g = V[n - 1 - i];
      if (e === f) F.push([a, e, g]);
      else F.push([a, e, f], [a, f, g]);
    }
    for (const t of F) {
      const [p, q, r] = t.map((x) => m.P[x]), ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
      m.F.push({ s: ny * sg > 0 ? [t[0], t[2], t[1]] : t, uv: t.map(() => [...wetUv]), piece: id, type: wet, k: 'mouth' });
    }
    // los dientes: a lo largo del labio, más largos hacia delante, curvados hacia dentro
    const at = [0];
    for (let i = 1; i < n; i++) at.push(at[i - 1] + len(add(m.P[L[i]], m.P[L[i - 1]], -1)));
    const T = at[n - 1], N = teeth[sg > 0 ? 0 : 1];
    for (let i = 0; i < N; i++) {
      const u = ((i + 0.5 + 0.3 * (R() - 0.5)) / N) * T;
      let q = 0;
      while (q < n - 2 && at[q + 1] < u) q++;
      const t = (u - at[q]) / (at[q + 1] - at[q]), A = m.P[L[q]], B = m.P[L[q + 1]], p = A.map((x, i) => mix(x, B[i], t)), fw = Math.min(1, 2 * Math.min(u, T - u) / T), pc = C.next(), l = teeth[2] * (0.6 + 0.6 * fw) * (0.7 + 0.6 * R());
      claw(m, { at: [p[0] * 0.92, p[1] + sg * 0.008, p[2] - 0.008], dir: [p[0] * 0.8, -sg, 0.15], len: l + 0.01, r: l * 0.2, bend: [0, 0, -1], curl: 0.3, bone: b, piece: pc, type: hard, uv: C.tex.near([224, 208, 172]), along: C.along, seg: 5, up: [0, 0, 1] });
      C.kindOf.set(pc, 'tooth');
    }
  }
  const tg = C.next(), f = m.P[low[0]], g = m.P[low[(n - 1) / 2]], P = (t, h) => [0, mix(f[1], g[1], t) + h, mix(f[2], g[2], t)];
  limb(m, { path: [[0.05, -0.012, 0.03], [0.35, 0.004, 0.036], [0.62, 0.012, 0.031], [0.82, 0.026, 0.018]].map(([t, h, r]) => ({ p: P(t, h), r, f: 0.36, b: C.one('Jaw') })), seg: 6, sub: 2, piece: tg, type: wet, uv: wetUv, cap: 0.6, along: C.along });
  C.kindOf.set(tg, 'tongue');
}

DRESS.raptor = {
  file: 'raptor.glb', k: 0.3, loop: 2, tris: [7000, 1900],
  weld: (p) => !(p[2] > 1.25 && p[1] > 1.4 && p[1] < 1.462),
  // (venía sin dibujo, con tres colores lisos: un muestrario con los suyos y los de la boca, los dientes y la cresta)
  palette: async () => {
    const c = [[112, 84, 46], [188, 158, 110], [34, 28, 26], [140, 50, 56], [224, 208, 172], [46, 34, 30]], w = c.length * 32, d = new Uint8Array(w * 32 * 3);
    for (let y = 0; y < 32; y++) for (let x = 0; x < w; x++) d.set(c[x >> 5], (y * w + x) * 3);
    return { d, w, h: 32 };
  },
  flat: (n) => [({ Brown: 0, LightBrown: 1, Black: 2 }[n] + 0.5) / 6, 0.5],
  parts: ({ mat }) => (mat === 'Black' ? [hard, 'claw'] : [skin, mat === 'Brown' ? 'back' : 'belly']),
  loopOf: (f) => (f.type === skin && f.k !== 'lid') || f.k === 'mouth',
  crease(m) {
    const a = new Set(), b = new Set();
    for (const f of m.F) if (f.type === wet || f.type === skin) for (const s of f.s) (f.type === wet ? a : b).add(s);
    const lip = new Set([...a].filter((s) => b.has(s)));
    return (x, y) => lip.has(x) && lip.has(y);
  },
  before(C) {
    const { m } = C, h = C.jn('Head'), of = (k) => new Set(m.F.filter((f) => f.k === k).flatMap((f) => f.s)), A = of('back'), B = of('belly');
    C.uvSkin = uvOf(C, (f) => f.k === 'back');
    const lipOf = (S) => [[-0.149, 1.442, 1.213], [-0.14, 1.449, 1.298], [-0.121, 1.419, 1.411], [-0.124, 1.419, 1.484], [0, 1.426, 1.549], [0.124, 1.419, 1.484], [0.121, 1.419, 1.411], [0.14, 1.449, 1.298], [0.149, 1.442, 1.213]].map((p) => [...S].reduce((a, s) => (near(m.P[s], p) < near(m.P[a], p) ? s : a)));
    const up = lipOf(A), low = lipOf(B), y = 1.452, z = 1.17;
    for (const s of B) {
      const w = m.B[s].get(h) ?? 0, p = m.P[s], k = w * (A.has(s) ? 0.35 : 1) * smooth(z - 0.02, z + 0.09, p[2]);
      if (k > 0.01 && p[1] < 1.47) m.B[s].set(h, w - k), m.B[s].set('Jaw', k);
    }
    C.bones.push({ name: 'Jaw', parent: 'Head', at: [0, y, z] });
    maw(C, { up, low, y, z, open: 0.3, teeth: [22, 19, 0.034] });
    C.M = { c: [0, 1.41, 1.47], w: 0.12, h: 0.06, r: 0.11 };
  },
  after(C) {
    const { m } = C;
    // la cresta: púas de la nuca a media espalda, tumbadas hacia atrás
    const S = C.siteOf((f) => f.k === 'back').filter((s) => Math.abs(m.P[s][0]) < 0.012), top = (z) => S.reduce((a, s) => (m.P[s][1] - 1.6 * Math.abs(m.P[s][2] - z) > m.P[a][1] - 1.6 * Math.abs(m.P[a][2] - z) ? s : a));
    for (let i = 0; i < 17; i++) {
      const z = mix(1.1, -0.55, i / 16), s = top(z), p = m.P[s], id = C.next(), l = (0.085 + 0.1 * Math.sin(Math.PI * Math.min(1, 0.25 + i / 17))) * (0.85 + 0.3 * C.R());
      claw(m, { at: [0.014 * (i % 2 ? 1 : -1), p[1] - 0.006, p[2]], dir: [0.3 * (i % 2 ? 1 : -1), 1, -1.05], len: l, r: 0.017, flat: 0.5, bend: [0, -0.4, -1], curl: 0.35, bone: new Map(m.B[s]), piece: id, type: hair, uv: C.tex.near([46, 34, 30]), along: C.along, seg: 4 });
      C.kindOf.set(id, 'quill');
    }
    // la garra de cazar, la que levanta en cada pata
    for (const sd of [1, -1]) {
      const id = C.next(), b = 'BackFoot.' + (sd > 0 ? 'L' : 'R'), o = C.at(b);
      claw(m, { at: [o[0] - sd * 0.075, 0.075, o[2] + 0.12], dir: [-0.12 * sd, 0.55, 1], len: 0.13, r: 0.024, flat: 0.7, bend: [0, -1, 0.1], curl: 0.75, bone: C.one(b), piece: id, type: hard, uv: C.tex.near([34, 28, 26]), along: C.along, seg: 6 });
      C.kindOf.set(id, 'claw');
    }
  },
  eyes: { size: 0.034, at: [1, -1].map((sd) => [sd * 0.103, 1.556, 1.288]), k: 1, out: 1.7, up: 0.05, open: 0.5, low: 0.4, tilt: 0.45 },
  relief(p, n, k, C) {
    // (escamas: placas grandes en el lomo y la cara, menudas en la panza; el músculo de las costillas y los pliegues del cuello)
    const b = k === 'back', c = cells(p, b ? 9 : 14, 6), body = smooth(-0.35, -0.1, p[2]) * smooth(0.85, 0.6, p[2]), neck = smooth(0.75, 0.9, p[2]) * smooth(1.2, 1.08, p[2]);
    return sockets(p, C, 1.1) + (b ? 0.009 : 0.004) * (smooth(0, 0.3, c.edge) - 0.7) + 0.009 * body * smooth(0.35, 0.8, Math.abs(n[0])) * Math.sin(p[2] * 46 + p[1] * 9) + 0.006 * neck * Math.sin((p[2] + 0.6 * p[1]) * 74) + 0.006 * fbm(p, 3, 2, 4);
  },
  paint(p, n, t, k, { b, b2 }) {
    if (t !== skin || k === 'lid' || k === 'lidtop') return null;
    // las rayas de tigre: del lomo hacia abajo, torcidas, más juntas en la cola
    const w = p[2] * (p[2] < -0.3 ? 17 : 13) + 2.6 * b + 1.2 * Math.abs(p[0]) * 9, st = smooth(0.1, 0.62, Math.sin(w) + 0.45 * b2) * smooth(-0.55, 0.25, n[1] + 0.5 * b) * (k === 'belly' ? 0.35 : 1), red = smooth(1.2, 1.5, p[2]) * smooth(0.25, 0.7, n[1] + 0.3 * b);
    return (c) => mul(mul(c, [0.24, 0.19, 0.2], 0.92 * st), [1.5, 0.5, 0.36], 0.55 * red);
  },
  T: { gain: [1.02, 0.96, 0.86], back: [0.55, 0.5, 0.46], belly: [1.12, 1.06, 0.98], blot: 0.5, sore: [1.2, 0.36, 0.24], blood: 0.62, hair: [1, 0.95, 0.9], hard: [1, 1, 1] },
};
/** El punto del modelo que se pinta con ese trozo de su textura. */
const atUv = (C, u, v, test = () => true) => {
  for (const f of C.m.F) if (test(f)) {
    const [a, b, c] = f.uv, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(d) < 1e-12) continue;
    const s = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / d, t = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / d;
    if (s >= 0 && t >= 0 && s + t <= 1) return [0, 1, 2].map((i) => C.m.P[f.s[0]][i] + s * (C.m.P[f.s[1]][i] - C.m.P[f.s[0]][i]) + t * (C.m.P[f.s[2]][i] - C.m.P[f.s[0]][i]));
  }
  return null;
};
// Los dos de Quaternius con textura pintada (de tres colores, que cambia el juego): se quedan con ella; solo se funden y se visten.
const painted = (o) => ({
  tex: true, turn: Math.PI, loop: 0, dye: [0.68, 0.88, 0.86, 0.84], ...o,
  before(C) {
    // (el párpado, del color de la piel de alrededor del ojo)
    const e = C.siteOf((f) => f.k === 'eye').map((s) => C.m.P[s]), y = Math.max(...e.map((p) => p[1])), z = Math.max(...e.map((p) => p[2]));
    const f = C.m.F.filter((f) => f.k === 'skin').reduce((a, f) => (near(C.m.P[f.s[0]], [0, y + 0.05, z]) < near(C.m.P[a.s[0]], [0, y + 0.05, z]) ? f : a));
    C.uvSkin = [0, 1].map((c) => (f.uv[0][c] + f.uv[1][c] + f.uv[2][c]) / 3);
  },
  palette: async (sharp, base) => {
    const r = await sharp(base(`public/models/tex/${o.art}_color1.jpg`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { d: r.data, w: r.info.width, h: r.info.height };
  },
});
DRESS.imp = painted({
  file: 'imp.glb', art: 'imp', k: 1, tris: [7600, 2100],
  eyes: { k: 1.02, out: 0.35, dz: -0.008, open: 0.6, low: 0.42, tilt: 0.42 },
  parts: ({ rgb: [r, g, b], from, p }) => (/Chains/.test(from) ? [metal, 'chain'] : /Mace/.test(from) ? [metal, 'mace'] : /Collar/.test(from) ? [metal, 'collar'] : /Shorts/.test(from) ? [cloth, 'shorts'] : r > 205 && b > 205 ? [eye, 'eye'] : g - b > 24 && r > 105 && r - g < 30 ? [hard, p[1] > 1.3 ? 'tooth' : 'claw'] : Math.max(r, g, b) - Math.min(r, g, b) < 30 && r > 118 ? [hard, 'horn'] : [skin, 'skin']),
  relief: (p) => 0.004 * ridge(p, 9, 2, 6) + 0.004 * fbm(p, 5, 2, 3),
  T: { gain: [1.05, 1, 1], back: [0.72, 0.7, 0.7], belly: [1.12, 1.08, 1], blot: 0.35, sore: [0.4, 0.3, 0.3], cloth: [1, 0.95, 0.9], metal: [0.9, 0.9, 0.95], hard: [0.9, 0.85, 0.78] },
});
DRESS.puglin = painted({
  file: 'puglin.glb', art: 'puglin', k: 1.15, tris: [6600, 1800],
  eyes: { k: 0.74, out: 0.7, dx: 0.014, dz: 0.03, dy: 0.004, open: 0.72, low: 0.5, tilt: 0.42 },
  parts: ({ rgb, from }) => (/Stick/.test(from) ? [cloth, 'stick'] : /Tusks/.test(from) ? [hard, 'tusk'] : rgb[2] > 240 ? [eye, 'eye'] : [skin, 'skin']),
  folds: 0,
  relief: (p) => 0.005 * ridge(p, 8, 2, 6) + 0.005 * fbm(p, 4, 2, 3),
  T: { gain: [1.05, 1, 0.98], back: [0.7, 0.7, 0.7], belly: [1.15, 1.1, 1], blot: 0.4, sore: [0.4, 0.3, 0.3], hard: [0.95, 0.88, 0.75] },
});
