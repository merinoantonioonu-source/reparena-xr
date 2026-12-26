// ¿Se mete un brazo, una pata, un ala o un arma dentro del propio cuerpo? (pedido del usuario: «en una captura veo que el brazo sale de
// la boca, como si atravesara su cuerpo, lo cual es antinatural»). Recorre los gestos de un modelo, coloca su malla fotograma a
// fotograma y mira cuántos puntos de cada miembro quedan encerrados en el cuerpo: dentro de la carne o en el hueco de la boca.
// Uso, desde la raíz:   node tests/enemigos/roce.mjs [modelo.glb…]     (sin nombres, todos; lo que diga 0 está limpio)
import { readFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { acc, readGlb } from './glb.mjs';

/** De qué miembro es un hueso: su nombre y si es de la punta (lo de la raíz va dentro del cuerpo por fuerza). null: del cuerpo. */
const LIMBS = [
  [/^(?:Arm|Fore|Hand)(2?)([LR])$/, (m, n) => ['brazo' + m[1] + m[2], !n.startsWith('Arm')]],
  [/^(?:Leg|Foot)([LR])$/, (m, n) => ['pata' + m[1], n.startsWith('Foot')]],
  [/^Wing(\d)\.?([LR])$/, (m) => ['ala' + m[2], m[1] >= 2]],
  [/^Tail(\d)$/, (m) => ['rabo', m[1] >= 2]],
  [/^Ten(\d+)_(\d)$/, (m) => ['tentáculo' + m[1], m[2] >= 2]],
  [/^Paw([LR]\d)$/, (m) => ['patita' + m[1], true]],
  [/^Pinch([LR])$/, (m) => ['pinza' + m[1], true]],
  [/^(Ear|Ant|Talon)([LR])\d?$/, (m) => [{ Ear: 'oreja', Ant: 'antena', Talon: 'garra' }[m[1]] + m[2], true]],
  [/^(Shoulder|UpperArm|LowerArm|Pinky\d|Middle\d|Index\d|Thumb\d)\.?([LR])$/, (m) => ['brazo' + m[2], !/^(Sh|Up)/.test(m[1])]],
  [/^(UpperLeg|LowerLeg|Foot|PoleTarget)\.?([LR])$/, (m) => ['pata' + m[2], !/^Up/.test(m[1])]],
  [/^(upperarm|lowerarm|wrist|hand|handslot)\.?([lr])$/, (m) => ['brazo' + m[2].toUpperCase(), !/^up/.test(m[1])]],
  [/^(upperleg|lowerleg|foot|toes)\.?([lr])$/, (m) => ['pata' + m[2].toUpperCase(), !/^up/.test(m[1])]],
  [/^(clavicle|upperarm|lowerarm|hand|index|middle|ring|thumb)[_a-z\d]*_([lr])$/, (m) => ['brazo' + m[2].toUpperCase(), !/^(cl|up)/.test(m[1])]],
  [/^(thigh|calf|foot|ball)_([lr])$/, (m) => ['pata' + m[2].toUpperCase(), !/^th/.test(m[1])]],
  [/^(Left|Right)(Shoulder|Arm|ForeArm|Hand\w*)$/, (m) => ['brazo' + m[1][0], !/^(Sh|Arm)/.test(m[2])]],
  [/^(Left|Right)(UpLeg|Leg|Foot|Toe\w*)$/, (m) => ['pata' + m[1][0], !/^Up/.test(m[2])]],
  [/^(sh|ho|el|ha|claw|gun)([LR])$/, (m) => ['brazo' + m[2], m[1] !== 'sh' && m[1] !== 'ho']], // (los robots; `ho`, las hombreras)
  [/^d([LR])\d$/, (m) => ['brazo' + m[1], true]],
  [/^(th|kn|an|to)([LR])$/, (m) => ['pata' + m[2], m[1] !== 'th']],
  [/^bic([LR]?)[ab]$/, (m) => ['brazo' + (m[1] || 'L'), false]],
  [/^(?:fem|tib|rod)([LR])[ab]$/, (m) => ['pata' + m[1], false]],
  [/^Front(Leg|UpLeg|LowLeg|Foot)\.?([LR])$/, (m) => ['brazo' + m[2], /^(Low|Foot)/.test(m[1])]],
  [/^Back(Leg|UpLeg|LowLeg|Foot)\.?([LR])$/, (m) => ['pata' + m[2], /^(Low|Foot)/.test(m[1])]],
];
export function limbOf(name) {
  for (const [re, f] of LIMBS) {
    const m = re.exec(name);
    if (m) return f(m, name);
  }
  return null;
}

/** Un modelo con su esqueleto, para ponerlo en cualquier postura. */
export class Model {
  constructor(buf, mesh = 0) {
    const G = readGlb(buf), j = G.j;
    this.G = G;
    this.j = j;
    this.nodes = j.nodes.map((n) => {
      const o = { n: n.name, up: -1, t0: new Vector3(...(n.translation ?? [0, 0, 0])), q0: new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), s0: new Vector3(...(n.scale ?? [1, 1, 1])), t: new Vector3(), q: new Quaternion(), s: new Vector3(), w: new Matrix4() };
      if (n.matrix) new Matrix4().fromArray(n.matrix).decompose(o.t0, o.q0, o.s0);
      return o;
    });
    j.nodes.forEach((n, i) => n.children?.forEach((c) => (this.nodes[c].up = i)));
    this.order = [];
    const seen = new Set(), go = (i) => {
      if (seen.has(i)) return;
      if (this.nodes[i].up >= 0) go(this.nodes[i].up);
      seen.add(i);
      this.order.push(i);
    };
    this.nodes.forEach((_, i) => go(i));
    const nd = j.nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined)[mesh], p = j.meshes[nd.mesh].primitives[0], sk = j.skins[nd.skin];
    this.P = acc(G, p.attributes.POSITION);
    this.J = acc(G, p.attributes.JOINTS_0);
    this.W = acc(G, p.attributes.WEIGHTS_0);
    this.I = acc(G, p.indices);
    this.n = this.P.length / 3;
    this.joints = sk.joints;
    this.inv = sk.joints.map((_, i) => new Matrix4().fromArray(acc(G, sk.inverseBindMatrices), 16 * i));
    this.names = sk.joints.map((i) => this.nodes[i].n);
    this.out = new Float32Array(3 * this.n);
    this.clips = new Map((j.animations ?? []).map((a) => {
      const ch = a.channels.map((c) => {
        const s = a.samplers[c.sampler], ts = acc(G, s.input), v = acc(G, s.output), k = c.target.path === 'rotation' ? 4 : 3, cub = s.interpolation === 'CUBICSPLINE';
        return { node: c.target.node, path: c.target.path, ts, v, k, cub, step: s.interpolation === 'STEP' };
      });
      return [a.name, { ch, T: Math.max(...ch.map((c) => c.ts[c.ts.length - 1])) }];
    }));
    this.pose(null, 0);
  }
  reset() {
    for (const n of this.nodes) n.t.copy(n.t0), n.q.copy(n.q0), n.s.copy(n.s0);
  }
  /** La postura de un gesto en un momento (sin gesto, en reposo). `touch`: lo que se le retoca encima, antes de colocar la malla. */
  pose(clip, t, touch) {
    this.reset();
    const C = clip && this.clips.get(clip), a = new Quaternion(), b = new Quaternion();
    if (C) for (const c of C.ch) {
      const o = this.nodes[c.node], n = c.ts.length;
      let i = 0;
      while (i < n - 2 && t > c.ts[i + 1]) i++;
      const u = n > 1 ? Math.max(0, Math.min(1, (t - c.ts[i]) / (c.ts[i + 1] - c.ts[i] || 1))) : 0, at = (e) => (c.cub ? (3 * e + 1) * c.k : e * c.k), e1 = Math.min(n - 1, i + 1);
      if (c.k === 4) {
        a.fromArray(c.v, at(i));
        b.fromArray(c.v, at(e1));
        o.q.copy(a.normalize()).slerp(b.normalize(), c.step ? 0 : u);
      } else (c.path === 'translation' ? o.t : o.s).fromArray(c.v, at(i)).lerp(new Vector3().fromArray(c.v, at(e1)), c.step ? 0 : u);
    }
    touch?.(this);
    this.settle();
  }
  settle() {
    this.place();
    this.dress();
  }
  /** Dónde queda cada hueso (en el modelo). */
  place() {
    const m = new Matrix4();
    for (const i of this.order) {
      const o = this.nodes[i];
      m.compose(o.t, o.q, o.s);
      if (o.up >= 0) o.w.multiplyMatrices(this.nodes[o.up].w, m);
      else o.w.copy(m);
    }
  }
  /** La malla, colocada con sus huesos. */
  dress() {
    const M = this.joints.map((q, i) => new Matrix4().multiplyMatrices(this.nodes[q].w, this.inv[i]).elements), { P, J, W, out } = this;
    for (let v = 0; v < this.n; v++) {
      const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2];
      let X = 0, Y = 0, Z = 0;
      for (let c = 0; c < 4; c++) {
        const w = W[4 * v + c];
        if (!w) continue;
        const e = M[J[4 * v + c]];
        X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
        Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]);
        Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
      }
      out[3 * v] = X;
      out[3 * v + 1] = Y;
      out[3 * v + 2] = Z;
    }
  }
}

const DIRS = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (Math.abs(x) + Math.abs(y) + Math.abs(z) !== 2 && (x || y || z)) DIRS.push(new Vector3(x + 0.013, y + 0.027, z - 0.019).normalize());

/** Los puntos de cada miembro y el cuerpo con el que se comparan. vs: qué cuenta como cuerpo (de serie, lo que no es ningún miembro). */
export class Rub {
  constructor(M, per = 70, vs = (limb) => !limb) {
    this.M = M;
    const top = new Int16Array(M.n), L = M.names.map(limbOf);
    for (let v = 0; v < M.n; v++) {
      let b = 0, w = -1;
      for (let c = 0; c < 4; c++) if (M.W[4 * v + c] > w) w = M.W[4 * v + c], b = M.J[4 * v + c];
      top[v] = b;
    }
    this.limbs = new Map();
    for (let v = 0; v < M.n; v++) {
      const l = L[top[v]];
      if (!l || !l[1]) continue;
      if (!this.limbs.has(l[0])) this.limbs.set(l[0], []);
      this.limbs.get(l[0]).push(v);
    }
    // (los puntos de cada uno, repartidos: cada vez, el que más lejos queda de los que ya hay)
    for (const [k, all] of this.limbs) {
      const got = [all[0]], d = new Float64Array(all.length).fill(Infinity), D = (a, b) => (M.P[3 * a] - M.P[3 * b]) ** 2 + (M.P[3 * a + 1] - M.P[3 * b + 1]) ** 2 + (M.P[3 * a + 2] - M.P[3 * b + 2]) ** 2;
      while (got.length < Math.min(per, all.length)) {
        let best = 0;
        for (let i = 0; i < all.length; i++) {
          d[i] = Math.min(d[i], D(all[i], got[got.length - 1]));
          if (d[i] > d[best]) best = i;
        }
        if (d[best] <= 0) break;
        got.push(all[best]);
      }
      this.limbs.set(k, got);
    }
    const body = [];
    for (let t = 0; t < M.I.length; t += 3) if ([0, 1, 2].every((c) => vs(L[top[M.I[t + c]]]?.[0]))) body.push(M.I[t], M.I[t + 1], M.I[t + 2]);
    this.geo = new BufferGeometry();
    this.geo.setAttribute('position', new BufferAttribute(M.out, 3));
    this.geo.setIndex(body);
    M.pose(null, 0);
    this.tree = new MeshBVH(this.geo, { indirect: true });
    let lo = Infinity, hi = -Infinity;
    for (let v = 0; v < M.n; v++) lo = Math.min(lo, M.out[3 * v + 1]), hi = Math.max(hi, M.out[3 * v + 1]);
    this.size = hi - lo;
  }
  /** En la postura de ahora: de cada miembro, qué parte (0 a 1) va dentro del cuerpo y lo más hondo que llega (en tamaños del modelo). */
  look() {
    this.tree.refit();
    const o = new Map(), ray = new Ray(), near = {};
    for (const [k, list] of this.limbs) {
      let inn = 0, deep = 0, mouth = 0;
      for (const v of list) {
        ray.origin.fromArray(this.M.out, 3 * v);
        let hit = 0, back = 0;
        for (const d of DIRS) {
          ray.direction.copy(d);
          const h = this.tree.raycastFirst(ray, DoubleSide);
          if (!h) continue;
          hit++;
          if (h.face.normal.dot(d) > 0) back++;
        }
        const solid = hit === DIRS.length && back > DIRS.length / 2;
        if (!solid && hit < 11) continue;
        inn++;
        if (!solid) mouth++;
        else deep = Math.max(deep, this.tree.closestPointToPoint(ray.origin, near).distance / this.size);
      }
      o.set(k, { k: inn / list.length, mouth: mouth / list.length, deep });
    }
    return o;
  }
}

/** Lo peor de cada gesto y miembro (descontando lo que ya va dentro en reposo). */
export function rub(M, clips = [...M.clips.keys()], { n = 16, touch, per, vs, only } = {}) {
  const R = new Rub(M, per, vs), out = [];
  if (only) for (const k of [...R.limbs.keys()]) if (!only.includes(k)) R.limbs.delete(k);
  const rest = R.look();
  for (const c of clips) {
    const T = M.clips.get(c).T, worst = new Map();
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * T;
      M.pose(c, t, touch);
      for (const [k, r] of R.look()) {
        const z = rest.get(k), e = Math.max(0, r.k - z.k), w = worst.get(k);
        if (e > (w?.k ?? 0)) worst.set(k, { k: e, mouth: r.mouth, deep: r.deep, t });
      }
    }
    for (const [k, w] of worst) out.push({ clip: c, limb: k, ...w });
  }
  return out;
}

/** Un arma en la mano (los lanzadores de Arcos): qué parte de ella (`pts`, puntos en lo suyo) queda dentro del cuerpo en cada momento de un
 * gesto. `at(M)`: dónde va (Matrix4, en el modelo); `not`: los huesos que la agarran, que no cuentan. */
export function rubHeld(M, clip, pts, at, { from = 0, to = 1, n = 16, not = /^(clawL|dL\d)$/ } = {}) {
  const top = (v) => {
    let b = 0, w = -1;
    for (let c = 0; c < 4; c++) if (M.W[4 * v + c] > w) w = M.W[4 * v + c], b = M.J[4 * v + c];
    return M.names[b];
  }, skip = Array.from({ length: M.n }, (_, v) => not.test(top(v))), body = [], geo = new BufferGeometry(), out = [], ray = new Ray(), p = new Vector3();
  for (let t = 0; t < M.I.length; t += 3) if (![0, 1, 2].some((c) => skip[M.I[t + c]])) body.push(M.I[t], M.I[t + 1], M.I[t + 2]);
  geo.setAttribute('position', new BufferAttribute(M.out, 3));
  geo.setIndex(body);
  M.pose(null, 0);
  const tree = new MeshBVH(geo, { indirect: true });
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n;
    M.pose(clip, t);
    tree.refit();
    const m = at(M);
    let inn = 0, low = Infinity, who = null;
    for (const q of pts) {
      ray.origin.copy(p.fromArray(q).applyMatrix4(m));
      low = Math.min(low, p.y);
      let hit = 0, back = 0, f = null;
      for (const d of DIRS) {
        ray.direction.copy(d);
        const h = tree.raycastFirst(ray, DoubleSide);
        if (!h) continue;
        hit++;
        f = h.face;
        if (h.face.normal.dot(d) > 0) back++;
      }
      if (hit === DIRS.length && back > DIRS.length / 2) inn++, who = top(f.a);
    }
    out.push({ t, k: inn / pts.length, low, who });
  }
  return out;
}

if (process.argv[1]?.endsWith('enemigos/roce.mjs')) {
  const D = 'public/models/', list = process.argv.slice(2);
  const all = list.length ? list : ['alien', 'alien_tall', 'bat', 'bee', 'crab', 'cthulhu', 'cyclops', 'demon', 'greendemon', 'mushroom', 'skull', 'yellowdragon', 'yeti'].map((n) => `${D}monstruitos/${n}.glb`).concat(['capitan', 'esqueleto', 'mako', 'sharky'].map((n) => `${D}piratas/${n}.glb`), ['mage', 'minion', 'warrior'].map((n) => `${D}kaykit/esqueleto_${n}.glb`), ['raptor', 'zombie', 'zombie_basic', 'zombie_chubby'].map((n) => `${D}${n}.glb`));
  for (const f of all) {
    const M = new Model(readFileSync(f)), r = rub(M).filter((x) => x.k > 0.02).sort((a, b) => b.k - a.k);
    console.log(`== ${f.split('/').pop()} ${r.length ? '' : '· limpio'}`);
    for (const x of r) console.log(`   ${x.clip.replace(/^.*\|/, '').padEnd(24)} ${x.limb.padEnd(12)} ${(100 * x.k).toFixed(0).padStart(3)} % dentro · ${(100 * x.deep).toFixed(1)} % de hondo${x.mouth > 0.02 ? ` · en la boca ${(100 * x.mouth).toFixed(0)} %` : ''} · a ${x.t.toFixed(2)} s`);
  }
}
