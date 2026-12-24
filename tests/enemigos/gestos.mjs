// Los gestos de los monstruitos: sus animaciones de antes solo daban saltitos y abrían la boca. Aquí se hacen de nuevo para el cuerpo que
// tienen ahora —pies que pisan donde toca y no patinan, brazos que se balancean, galope apoyando los puños, zarpazos, el rugido, el
// tambaleo y la caída— y se hornean en el modelo, así que las aprovecha todo el juego. Cada gesto es una función del tiempo que dice
// dónde van el cuerpo, los pies y las manos; de los codos y las piernas se encargan dos cuentas de geometría.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const V = (a) => new Vector3(...a), Q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
/** Una curva por sus puntos (momento, valor, momento, valor…), suave entre uno y otro; los valores pueden ser listas. */
const curve = (t, ...k) => {
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (t <= k[i]) {
    const u = ease((t - k[i - 2]) / (k[i] - k[i - 2])), a = k[i - 1], b = k[i + 1];
    return Array.isArray(a) ? a.map((x, q) => mix(x, b[q], u)) : mix(a, b, u);
  }
  return k[k.length - 1];
};
const mirror = ([x, y, z]) => [-x, y, z];

/** Un esqueleto en reposo y la postura que se le va dando. */
class Pose {
  constructor(nodes, joints) {
    this.B = new Map();
    const parent = new Map();
    for (const i of joints) for (const c of nodes[i].children ?? []) parent.set(c, i);
    for (const i of joints) {
      const n = nodes[i], t = V(n.translation ?? [0, 0, 0]), q = new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), s = V(n.scale ?? [1, 1, 1]);
      this.B.set(n.name, { i, up: parent.has(i) ? nodes[parent.get(i)].name : null, t0: t, q0: q, s0: s, t: t.clone(), q: q.clone(), s: s.clone(), used: false });
    }
    this.cloud = new Map();
    this.floored = false;
    this.lie = 0;
  }
  /** Los puntos de la malla que lleva cada hueso (los del que más manda en cada uno), para saber qué toca el suelo. */
  flesh(P, B, F, nameOf) {
    const inv = new Map([...this.B.keys()].map((n) => [n, this.world(n).invert()])), used = new Set(F.flatMap((f) => f.s));
    for (const s of used) {
      let n = null, w = 0;
      for (const [k, x] of B[s]) if (x > w) w = x, n = nameOf(k);
      if (!this.cloud.has(n)) this.cloud.set(n, []);
      this.cloud.get(n).push(V(P[s]).applyMatrix4(inv.get(n)));
    }
  }
  /** Lo más bajo de unos huesos, tal como están ahora. */
  low(names) {
    let y = Infinity;
    for (const n of names) {
      const c = this.cloud.get(n);
      if (!c) continue;
      const e = this.world(n).elements;
      for (const p of c) y = Math.min(y, e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]);
    }
    return y;
  }
  /** El cuerpo, sin hundirse en el suelo (y, tumbado —`lie`, 0 a 1—, apoyado en él del todo). */
  floor() {
    if (this.floored) return;
    this.floored = true;
    const y = this.low(['Body', 'Head', 'Head2', 'Head3', 'Mouth']);
    if (y === Infinity) return;
    const d = y < 0 ? -y : -y * this.lie;
    for (const n of ['Body', 'Head']) this.B.get(n).t.y += d;
  }
  has(n) {
    return this.B.has(n);
  }
  reset() {
    for (const b of this.B.values()) b.t.copy(b.t0), b.q.copy(b.q0), b.s.copy(b.s0);
    this.floored = false;
    this.lie = 0;
  }
  /** La matriz de un hueso, en el espacio del modelo. */
  world(n) {
    const b = this.B.get(n), m = new Matrix4().compose(b.t, b.q, b.s);
    return b.up ? m.premultiply(this.world(b.up)) : m;
  }
  turn(n, x, y = 0, z = 0) {
    const b = this.B.get(n);
    if (!b) return;
    b.used = true;
    b.q.multiply(Q(x, y, z));
  }
  move(n, x, y, z) {
    const b = this.B.get(n);
    if (!b) return;
    b.used = true;
    b.t.add(V([x, y, z]));
  }
  /** El cuerpo entero (Body y Head, que cuelgan los dos de la raíz): se mueve, gira sobre el punto (0, py, 0) y se aplasta o se estira. */
  whole({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, py = 0.35, k = 0 }) {
    const S = new Vector3(1 - k * 0.5, 1 + k, 1 - k * 0.5), q = Q(rx, ry, rz), W = new Matrix4().compose(V([x, py + y, z]), q, S).multiply(new Matrix4().makeTranslation(0, -py, 0));
    for (const n of ['Body', 'Head']) {
      const b = this.B.get(n);
      b.used = true;
      new Matrix4().multiplyMatrices(W, new Matrix4().compose(b.t, b.q, b.s)).decompose(b.t, b.q, b.s);
    }
  }
  /** La parte de arriba del cuerpo (como si tuviera cintura y cuello), repartido en sus tres huesos. */
  bend(rx, ry = 0, rz = 0) {
    this.turn('Head', rx * 0.45, ry * 0.45, rz * 0.45);
    this.turn('Head2', rx * 0.35, ry * 0.35, rz * 0.35);
    this.turn('Head3', rx * 0.2, ry * 0.2, rz * 0.2);
  }
  /** La boca: 0, como en reposo; 1, de par en par. */
  jaw(k) {
    this.move('Mouth', 0, -0.13 * k, -0.02 * k);
    this.turn('Mouth', 0.28 * k);
    this.move('Head', 0, 0.09 * k, -0.02 * k);
    this.turn('Head', -0.16 * k);
  }
  chain(base, n, f) {
    this.floor();
    for (let i = 1; i <= n; i++) this.turn(base + i, ...f(i - 1));
    // (un rabo no atraviesa el suelo: se dobla hacia donde quede por encima)
    if (base !== 'Tail' || !this.cloud.size) return;
    const all = [1, 2, 3].map((i) => 'Tail' + i);
    for (let k = 0; k < 24; k++) {
      const y = this.low(all);
      if (y > -0.015) break;
      let best = null;
      for (const b of all) for (const d of [-0.12, 0.12]) {
        const q = this.B.get(b).q, was = q.clone();
        q.multiply(Q(d, 0, 0));
        const z = this.low(all);
        if (z > (best ? best.z : y)) best = { b, z, q: q.clone() };
        q.copy(was);
      }
      if (!best) break;
      this.B.get(best.b).q.copy(best.q);
    }
  }
  /** Un pie en un sitio del suelo (el tobillo, en el espacio del modelo), con la punta más o menos levantada. */
  foot(sd, at, pitch = 0, yaw = 0, again = 2) {
    this.floor();
    const leg = this.B.get('Leg' + sd), ft = this.B.get('Foot' + sd);
    if (!leg) return;
    const up = this.world('Body'), inv = up.clone().invert(), F = V(at).applyMatrix4(inv), d = F.clone().sub(leg.t0), q = new Quaternion().setFromUnitVectors(ft.t0.clone().normalize(), d.clone().normalize());
    leg.used = ft.used = true;
    leg.q.copy(q);
    leg.t.copy(F).sub(ft.t0.clone().applyQuaternion(q)); // (la cadera va dentro del cuerpo: que el pie esté justo donde toca)
    const wq = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(this.world('Leg' + sd)));
    ft.q.copy(wq.invert().multiply(Q(pitch, yaw, 0)));
    // (las uñas o el talón no atraviesan el suelo: el tobillo sube lo que haga falta)
    const y = this.low(['Foot' + sd]);
    if (again && y < -0.002) this.foot(sd, [at[0], at[1] - y, at[2]], pitch, yaw, again - 1);
  }
  /** Una mano en un sitio: el hombro y el codo se doblan solos (el codo, hacia `pole`). `h`, la muñeca (respecto al antebrazo). */
  hand(sd, at, h = [0, 0, 0], pole = [sd.startsWith('L') ? 0.8 : -0.8, 0.15, -0.75], arm = '', again = 2) {
    this.floor();
    const A = this.B.get('Arm' + arm + sd), E = this.B.get('Fore' + arm + sd), H = this.B.get('Hand' + arm + sd);
    if (!A) return;
    const up = this.world('Head'), S = A.t0.clone().applyMatrix4(up), T = V(at), a = E.t0.length(), f = H.t0.length(), d = T.clone().sub(S);
    let D = d.length();
    d.divideScalar(D || 1);
    D = clamp(D, Math.abs(a - f) * 1.05, (a + f) * 0.995);
    const ca = clamp((a * a + D * D - f * f) / (2 * a * D), -1, 1), n = V(pole);
    n.addScaledVector(d, -n.dot(d)).normalize();
    const el = S.clone().addScaledVector(d, a * ca).addScaledVector(n, a * Math.sqrt(1 - ca * ca)), hd = S.clone().addScaledVector(d, D);
    const basis = (u, v) => {
      const x = u.clone().normalize(), y = new Vector3().crossVectors(u, v).normalize();
      return new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y));
    };
    const rot = (m1, m0) => new Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose())), u0 = E.t0, v0 = H.t0, u = el.clone().sub(S), v = hd.clone().sub(el);
    const RU = rot(basis(u, v), basis(u0, v0)), b0 = new Vector3().crossVectors(u0, v0).normalize(), b1 = new Vector3().crossVectors(u, v).normalize(), bv = (w, b) => new Matrix4().makeBasis(w.clone().normalize(), b, new Vector3().crossVectors(w.clone().normalize(), b)), RF = rot(bv(v, b1), bv(v0, b0));
    const hq = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(up));
    A.used = E.used = H.used = true;
    A.q.copy(hq.invert().multiply(RU));
    E.q.copy(RU.clone().invert().multiply(RF));
    H.q.copy(Q(...h));
    const y = this.low(['Hand' + arm + sd]);
    if (again && y < -0.002) this.hand(sd, [at[0], at[1] - y, at[2]], h, pole, arm, again - 1);
  }
  /** Dónde está la mano en reposo (en el modelo). */
  rest(n) {
    const p = new Vector3();
    for (let b = this.B.get(n), k = b; k; k = k.up ? this.B.get(k.up) : null) p.add(k.t0);
    return p.toArray();
  }
}

/** Cómo es cada uno: lo que pesa (0 a 1), lo que tarda en dar dos pasos andando y corriendo, y lo que se balancea. */
const STYLE = {
  demon: { w: 0.35, walk: 0.92, run: 0.56, roll: 0.08 }, greendemon: { w: 0.5, walk: 1.0, run: 0.6, roll: 0.09 }, cyclops: { w: 1, walk: 1.18, run: 0.7, roll: 0.13 }, yeti: { w: 0.9, walk: 1.12, run: 0.66, roll: 0.12 },
  alien: { w: 0.1, walk: 0.8, run: 0.5, roll: 0.06 }, alien_tall: { w: 0.25, walk: 1.0, run: 0.58, roll: 0.07 }, mushroom: { w: 0.3, walk: 0.7, run: 0.46, roll: 0.15 }, crab: { w: 0.2, walk: 0.6, run: 0.4, roll: 0.04 }, skull: { w: 0.1, walk: 1.4, run: 0.8, roll: 0.05 },
};
/** A qué velocidad van andando y corriendo (unidades del modelo por segundo; en src/combat/foes.ts, por su tamaño, los m/s). */
export const PACE = { walk: 1.1, run: 3.4 };

/** El pie de un paso: apoyado va hacia atrás con el suelo; en el aire, vuelve adelante. p: en qué punto del paso va (0 a 1). */
function step(p, V, T, duty, x, lift, z0 = 0, y0 = 0.1) {
  p -= Math.floor(p);
  const S = V * T * duty;
  if (p < duty) {
    const u = p / duty;
    return { at: [x, y0 + 0.05 * Math.max(0, u - 0.82) * 5.5, z0 + S * (0.5 - u)], pitch: curve(u, 0, -0.32, 0.12, 0, 0.75, 0, 1, 0.6) };
  }
  const u = (p - duty) / (1 - duty);
  return { at: [x, y0 + 0.05 * (1 - u) + lift * sin(Math.PI * Math.min(1, u * 1.08)) ** 0.9, z0 + S * (-0.5 + ease(u))], pitch: curve(u, 0, 0.6, 0.35, 0.35, 0.8, -0.35, 1, -0.32) };
}

/** Los gestos de los que tienen patas (y brazos, si los tienen). */
function walkers(P, G) {
  const F = P.has('LegL') ? P.rest('FootL') : null, arms = P.has('ArmL') ? ['', ...(P.has('Arm2L') ? ['2'] : [])] : [], R = arms.map((a) => P.rest(`Hand${a}L`)), w = G.w, big = (sd, v) => (sd === 'L' ? v : mirror(v));
  const tail = (t, k, sp, lift = 0) => P.chain('Tail', 3, (i) => [lift * (i ? 0.6 : 1) + 0.06 * sin(t * sp * 2 - i), k * (0.7 + 0.35 * i) * sin(t * sp - i * 0.9), 0]);
  const feet = (sp = 0, z = 0) => ['L', 'R'].forEach((sd, i) => F && P.foot(sd, big(sd, [F[0] * (1 + sp), F[1], F[2] + (i ? -z : z)]), 0, sd === 'L' ? sp * 0.8 : -sp * 0.8));
  // las manos: `f(sd, base, arm)` dice dónde
  const hands = (f) => arms.forEach((a, k) => ['L', 'R'].forEach((sd) => {
    const r = f(sd, R[k], k);
    P.hand(sd, big(sd, r.at), sd === 'L' ? r.h ?? [0, 0, 0] : [(r.h ?? [0])[0], -(r.h ?? [0, 0])[1], -(r.h ?? [0, 0, 0])[2]], big(sd, r.pole ?? [0.8, 0.15, -0.75]), a);
  }));
  const C = {};

  C.Idle = [3.2, 10, (t) => {
    const b = sin((t / 1.6) * TAU), s = sin((t / 3.2) * TAU), c = cos((t / 3.2) * TAU);
    P.whole({ x: 0.025 * s, y: 0.006 * b, rx: 0.05, rz: -0.02 * s, k: 0.016 * b });
    P.bend(0.03 * b + 0.04, 0.09 * sin((t / 3.2) * TAU + 1), 0.03 * c);
    P.jaw(0.1 + 0.09 * b);
    feet();
    hands((sd, r, k) => ({ at: [r[0] + 0.012 * b, r[1] + 0.025 * b + 0.02 * (sd === 'L' ? s : -s), r[2] + 0.03 * c * (sd === 'L' ? 1 : -1) + 0.02 * k], h: [0.12 * sin((t / 1.6) * TAU + (sd === 'L' ? 0 : 2)), 0, 0] }));
    tail(t, 0.3, TAU / 1.6);
  }];

  const T = G.walk;
  C.Walk = [T, 24, (t) => {
    const p = t / T, a = p * TAU, L = step(p, PACE.walk, T, 0.6, F[0], 0.17 + 0.05 * w), Rr = step(p + 0.5, PACE.walk, T, 0.6, -F[0], 0.17 + 0.05 * w);
    // (al plantar un pie, el peso cae sobre él: baja, se ladea hacia ese lado y se aplasta un poco)
    const hit = (Math.max(0, cos(a - 0.9)) ** 3 + Math.max(0, cos(a - 0.9 + Math.PI)) ** 3), lean = sin(a + 0.35);
    P.whole({ x: 0.06 * lean * (0.5 + w), y: 0.035 - 0.07 * hit * (0.6 + 0.5 * w), rx: 0.1 + 0.03 * hit, ry: -0.13 * cos(a + 0.3), rz: -G.roll * lean, k: -0.05 * hit * (0.5 + w) });
    P.bend(0.05 + 0.05 * hit, 0.18 * cos(a + 0.3), 0.6 * G.roll * lean);
    P.jaw(0.12 + 0.1 * hit);
    P.foot('L', L.at, L.pitch);
    P.foot('R', Rr.at, Rr.pitch);
    hands((sd, r, k) => {
      const s = (sd === 'L' ? -1 : 1) * cos(a - 0.25) * (k ? 0.6 : 1), up = Math.max(0, s);
      return { at: [r[0] - 0.08 * up, r[1] + 0.13 * up + 0.04 * Math.max(0, -s), r[2] + 0.3 * s], h: [-0.35 * s, 0, 0] };
    });
    tail(t, 0.36, TAU / T);
  }];

  // corriendo: los de brazos, a galope apoyando los puños; los demás, a zancadas
  const Tr = G.run, V2 = PACE.run;
  C.Run = [Tr, 30, (t) => {
    const p = t / Tr, a = p * TAU;
    if (!arms.length) {
      const L = step(p, V2, Tr, 0.34, F[0], 0.26), Rr = step(p + 0.5, V2, Tr, 0.34, -F[0], 0.26);
      P.whole({ y: 0.05 + 0.06 * Math.abs(sin(a)), rx: 0.3, ry: -0.2 * cos(a), rz: -G.roll * sin(a + 0.3), k: 0.05 * cos(2 * a) });
      P.bend(-0.12, 0.2 * cos(a), G.roll * sin(a + 0.3));
      P.jaw(0.5 + 0.2 * sin(2 * a));
      P.foot('L', L.at, L.pitch);
      P.foot('R', Rr.at, Rr.pitch);
      return tail(t, 0.4, TAU / Tr);
    }
    const D = 0.36, fly = Math.max(0, sin(a - 2.5)), dive = sin(a + 0.9);
    P.whole({ y: 0.04 + 0.2 * fly - 0.05 * Math.max(0, sin(a - 0.2)), z: 0.05 * cos(a), rx: 0.2 + 0.24 * dive, rz: 0.03 * sin(a), k: 0.07 * sin(a - 2.4) });
    P.bend(-0.16 - 0.2 * dive, 0.05 * sin(a), 0);
    P.jaw(0.62 + 0.25 * sin(a - 1));
    ['L', 'R'].forEach((sd, i) => {
      const q = step(p - 0.5 + (i ? 0.05 : 0), V2, Tr, D, (i ? -1 : 1) * F[0] * 1.12, 0.24, 0.12);
      P.foot(sd, q.at, q.pitch);
    });
    hands((sd, r, k) => {
      const q = step(p + (sd === 'L' ? 0.02 : -0.05) + 0.06 * k, V2, Tr, D, r[0] * 0.86, 0.42, 0.52, 0.2 + 0.12 * k), g = q.at[1] - 0.2 - 0.12 * k;
      return { at: q.at, h: [0.9 - 2.2 * g, 0, 0], pole: [0.75, 0.55, -0.5] };
    });
    tail(t, 0.12, TAU / Tr, -0.25 + 0.2 * sin(a));
  }];

  // el zarpazo de la derecha: se echa atrás con el brazo en alto (0 a 0,42), te salta encima con la garra por delante (a 0,56) y cae con
  // todo su peso. La cara, siempre hacia la tuya (con la cabeza gacha solo se le veía la coronilla)
  const slash = (t) => {
    const back = curve(t, 0, 0, 0.34, 1, 0.42, 1, 0.55, 0, 0.95, 0), hit = curve(t, 0.42, 0, 0.55, 1, 0.68, 0.92, 0.95, 0);
    const leap = curve(t, 0.4, 0, 0.5, 1, 0.63, 0) * (1 - 0.6 * w), land = curve(t, 0.58, 0, 0.67, 1, 0.88, 0);
    P.whole({ y: -0.05 * back + 0.34 * leap - 0.1 * land, z: -0.12 * back + 0.27 * hit, rx: -0.2 * back - 0.06 * hit + 0.1 * land, ry: -0.42 * back + 0.42 * hit, rz: 0.06 * back - 0.1 * hit, k: -0.04 * back + 0.09 * leap - 0.08 * land });
    P.bend(-0.18 * back - 0.2 * hit, -0.2 * back + 0.1 * hit, 0);
    P.jaw(curve(t, 0, 0.15, 0.36, 1, 0.5, 1.05, 0.58, -0.25, 0.8, 0.1, 0.95, 0.12));
    if (F) {
      P.foot('L', [F[0] * 1.05, F[1] + 0.12 * curve(t, 0.36, 0, 0.45, 1, 0.54, 0) + 0.3 * leap, F[2] + curve(t, 0, 0, 0.36, 0.02, 0.53, 0.32, 0.72, 0.3, 0.95, 0)], 0);
      P.foot('R', [-F[0] * 1.1, F[1] + 0.24 * leap, F[2] - 0.12 * Math.max(back, hit)], 0.35 * hit + 0.4 * leap, -0.25 * back);
    }
    hands((sd, r, k) => {
      if (sd === 'R') {
        const at = curve(t, 0, r, 0.34, [0.86 - 0.12 * k, 1.5 - 0.35 * k, -0.3], 0.42, [0.8 - 0.1 * k, 1.56 - 0.35 * k, -0.34], 0.49, [0.7, 1.5 - 0.2 * k, 0.72], 0.56, [-0.1, 0.74, 1.02], 0.68, [-0.42, 0.44, 0.62], 0.95, r);
        return { at, h: curve(t, 0, [0, 0, 0], 0.34, [-0.8, 0, 0.2], 0.42, [-0.95, 0, 0.2], 0.55, [0.75, 0, 0], 0.7, [0.5, 0, 0], 0.95, [0, 0, 0]), pole: [0.85, 0.3, -0.5] };
      }
      return { at: curve(t, 0, r, 0.36, [r[0] * 0.8, r[1] + 0.45, r[2] + 0.34], 0.56, [r[0] * 1.1, r[1] + 0.3, r[2] - 0.35], 0.95, r), h: curve(t, 0, [0, 0, 0], 0.36, [-0.6, 0, 0], 0.95, [0, 0, 0]) };
    });
    tail(t, 0.5 * (back + hit) + 0.1, 9, -0.15 * back);
  };
  C.Attack = [0.95, 28, slash];
  C.Attack2 = [0.95, 28, slash, true]; // (el mismo, con la izquierda)

  // el mazazo: los dos brazos por encima de la cabeza y abajo, con todo el cuerpo
  C.Smash = [1.05, 26, (t) => {
    const up = curve(t, 0, 0, 0.38, 1, 0.44, 1, 0.56, 0, 1.05, 0), dn = curve(t, 0.44, 0, 0.56, 1, 0.74, 0.95, 1.05, 0);
    P.whole({ y: 0.14 * up - 0.12 * dn, z: -0.1 * up + 0.26 * dn, rx: -0.34 * up + 0.26 * dn, k: 0.1 * up - 0.1 * dn });
    P.bend(-0.26 * up - 0.46 * dn); // (descarga con el cuerpo, pero sin quitarte los ojos de encima)
    P.jaw(curve(t, 0, 0.15, 0.38, 1.1, 0.54, 1.1, 0.64, 0.3, 1.05, 0.12));
    if (F) ['L', 'R'].forEach((sd) => P.foot(sd, big(sd, [F[0] * 1.12, F[1] + 0.05 * up, F[2] + 0.1 * dn]), 0.4 * up, sd === 'L' ? 0.2 : -0.2));
    // (los puños caen a los dos lados de la boca y dan en el suelo: por el centro, se los metía en ella)
    hands((sd, r, k) => ({ at: curve(t, 0, r, 0.38, [0.5 + 0.1 * k, 1.78 - 0.4 * k, -0.12], 0.44, [0.46 + 0.1 * k, 1.8 - 0.4 * k, -0.18], 0.5, [r[0] * 1.02, 1.3 - 0.3 * k, 0.78], 0.56, [r[0] * 0.98, 0.17 + 0.1 * k, 0.66], 0.76, [r[0] * 0.98, 0.17 + 0.1 * k, 0.64], 1.05, r), h: curve(t, 0, [0, 0, 0], 0.38, [-0.9, 0, 0], 0.5, [-0.3, 0, 0], 0.56, [0.9, 0, 0], 0.76, [0.8, 0, 0], 1.05, [0, 0, 0]), pole: [0.9, 0.35, -0.35] }));
    tail(t, 0.15, 9, -0.4 * up + 0.2 * dn);
  }];

  // el rugido: se planta, coge aire y lo suelta con todo el cuerpo, los brazos abiertos y las garras fuera
  C.Roar = [1.5, 24, (t) => {
    const inn = curve(t, 0, 0, 0.32, 1, 0.42, 0.8, 0.52, 0, 1.5, 0), out = curve(t, 0.36, 0, 0.54, 1, 1.12, 0.94, 1.5, 0), sh = out * sin(t * 62) * 0.02;
    P.whole({ y: 0.06 * inn - 0.05 * out, z: -0.1 * inn + 0.12 * out, rx: -0.24 * inn + 0.24 * out + sh, rz: sh * 0.8, k: 0.08 * inn - 0.05 * out });
    P.bend(-0.3 * inn - 0.1 * out, 0.12 * out * sin(t * 13) + sh, sh);
    P.jaw(0.12 + 0.2 * inn + 1.15 * out + 0.06 * out * sin(t * 47));
    feet(0.22 * Math.max(inn, out), 0.05 * out);
    hands((sd, r, k) => ({ at: curve(t, 0, r, 0.32, [r[0] * 0.72, r[1] + 0.3, r[2] - 0.05], 0.54, [1.12 - 0.08 * k, 1.02 - 0.3 * k + sh, 0.34], 1.12, [1.1 - 0.08 * k, 0.98 - 0.3 * k + sh, 0.36], 1.5, r), h: curve(t, 0, [0, 0, 0], 0.32, [0.5, 0, 0], 0.54, [-0.55, 0, 0.35], 1.12, [-0.5, 0, 0.35], 1.5, [0, 0, 0]), pole: [0.85, -0.45, -0.4] }));
    tail(t, 0.35 * out + 0.1, 12, -0.3 * out);
  }];

  // el golpe que encaja: la cabeza atrás, los brazos despedidos, un pie que busca apoyo
  C.HitRecieve = [0.55, 24, (t) => {
    const k = curve(t, 0, 0, 0.09, 1, 0.2, 0.8, 0.55, 0), b = curve(t, 0, 0, 0.16, 1, 0.34, 0.5, 0.55, 0);
    P.whole({ y: -0.04 * b, z: -0.16 * b, rx: -0.3 * k, ry: 0.22 * k, rz: 0.1 * k, k: -0.05 * k });
    P.bend(-0.4 * k + 0.16 * curve(t, 0.2, 0, 0.36, 1, 0.55, 0), 0.18 * k, 0.12 * k);
    P.jaw(0.12 + 0.85 * k);
    if (F) {
      P.foot('L', [F[0], F[1], F[2]], 0);
      P.foot('R', [-F[0] * 1.1, F[1] + 0.12 * curve(t, 0.02, 0, 0.1, 1, 0.2, 0), F[2] - 0.26 * b], 0.2 * b);
    }
    hands((sd, r) => ({ at: curve(t, 0, r, 0.12, [1.18, r[1] + 0.52, r[2] + 0.12], 0.26, [1.05, r[1] + 0.3, r[2] - 0.02], 0.55, r), h: [-0.6 * k, 0, 0.3 * k] }));
    tail(t, 0.4 * k, 14, -0.35 * k);
  }];

  // muerto: las piernas ceden, se tambalea y se desploma de espaldas; rebota y se queda, con los brazos abiertos y las patas al aire
  C.Death = [1.25, 24, (t) => {
    const buckle = curve(t, 0, 0, 0.2, 1, 0.34, 0.6, 0.5, 0), f = curve(t, 0.14, 0, 0.62, 1), over = curve(t, 0.6, 0, 0.7, 1, 0.84, 0), th = -1.5 * f + 0.1 * over, lie = 0.6 * f;
    P.whole({ y: -0.1 * buckle + lie * (0.6 + 0.4 * f) + 0.07 * over, z: -0.12 * buckle - 0.36 * f, rx: th, rz: 0.14 * sin(f * 3.1), ry: 0.12 * f, py: 0.35, k: -0.07 * buckle - 0.05 * over });
    P.lie = curve(t, 0.56, 0, 0.66, 1, 0.76, 0.75, 0.86, 1);
    P.bend(-0.35 * curve(t, 0, 0, 0.12, 1, 0.4, 0.3, 0.66, 0.2, 0.74, -0.35, 1, -0.1), 0.3 * f, 0.1 * f);
    P.jaw(curve(t, 0, 0.12, 0.1, 1, 0.5, 0.8, 0.9, 0.45));
    if (F) ['L', 'R'].forEach((sd, i) => {
      // (cayendo, las patas se van detrás; luego, dobladas al aire, se vencen a los lados)
      const o = curve(t, 0.4, 0, 0.66, 1, 0.9, 0.55, 1.25, 0.42), g = [(i ? -1 : 1) * F[0] * (1 + 0.45 * f), mix(F[1], 0.62 + 0.5 * o, f), mix(F[2], 0.24 + 0.2 * o + i * 0.06, f)];
      P.foot(sd, g, -1.3 * f + 0.4 * o, (i ? -1 : 1) * 0.35 * f);
    });
    hands((sd, r, k) => ({ at: curve(t, 0, r, 0.14, [1.1, r[1] + 0.5, r[2] + 0.1], 0.46, [1.15, 1.2 - 0.2 * k, 0.1], 0.66, [1.3, 0.2, -0.75 + 0.3 * k], 0.74, [1.28, 0.32, -0.72 + 0.3 * k], 0.9, [1.3, 0.12, -0.74 + 0.3 * k]), h: curve(t, 0, [0, 0, 0], 0.5, [-0.5, 0, 0], 1, [-0.35, 0, 0.3]), pole: [0.7, 0.6, 0] }));
    P.chain('Tail', 3, (i) => [(i ? 0.12 : -1.3) * f + 0.2 * (1 - f) * sin(t * 12 - i), 0.35 * (1 - f) * sin(t * 12 - i) + 0.25 * f, 0]); // (el rabo, recogido entre las patas: no se clava en el suelo)
  }];

  // esperando su turno, a compás: una danza de guerra, un pisotón en cada pulso (dos pulsos por vuelta) y los puños abajo
  C.Jump = [1.0, 20, (t) => {
    const a = t * TAU, L = Math.max(0, sin(a)) ** 0.8, Rr = Math.max(0, -sin(a)) ** 0.8, hit = Math.max(0, cos(2 * a - 0.35)) ** 4;
    P.whole({ x: -0.07 * sin(a), y: 0.05 * Math.abs(sin(a)) - 0.08 * hit, rx: 0.1 + 0.08 * hit, rz: 0.1 * sin(a), k: -0.07 * hit + 0.03 });
    P.bend(0.14 * hit - 0.1, 0.12 * sin(a), -0.05 * sin(a));
    P.jaw(0.2 + 0.7 * (1 - hit) * Math.abs(sin(a)));
    if (F) {
      P.foot('L', [F[0] * 1.15, F[1] + 0.24 * L, F[2] + 0.05 * L], 0.3 * L, 0.2);
      P.foot('R', [-F[0] * 1.15, F[1] + 0.24 * Rr, F[2] + 0.05 * Rr], 0.3 * Rr, -0.2);
    }
    hands((sd, r, k) => {
      const u = sd === 'L' ? Rr : L;
      return { at: [mix(r[0] * 1.05, 0.95, u), mix(r[1], 1.05 - 0.3 * k, u) - 0.04 * hit, mix(r[2] + 0.06, 0.42, u)], h: [0.35 - 0.9 * u, 0, 0], pole: [0.9, -0.2, -0.45] };
    });
    tail(t, 0.4, TAU);
  }];
  return C;
}

/** La calavera: flota a dos palmos del suelo con las vértebras colgando, castañetea y embiste a bocados. */
function skulls(P, G) {
  const tail = (t, sp, k, d = 0.5) => P.chain('Tail', 3, (i) => [-d * (i ? 0.45 : 1) + 0.1 * sin(t * sp * 2 - i), k * sin(t * sp - i * 0.9), 0]), C = {};
  // (la mandíbula gira por donde encaja en el cráneo, bajo las sienes, no por el mentón)
  const jaw = (k) => {
    const m = P.B.get('Mouth'), h = new Vector3(0, 0.46, 0.08), a = 0.6 * k, d = m.t0.clone().sub(h), r = d.clone().applyQuaternion(Q(a));
    P.move('Mouth', 0, r.y - d.y, r.z - d.z);
    P.turn('Mouth', a);
  };
  const hover = (t, T, o) => {
    const a = (t / T) * TAU;
    P.whole({ x: 0.05 * sin(a), y: 0.3 + 0.05 * sin(2 * a), rx: o.rx + 0.05 * sin(2 * a + 1), ry: 0.09 * sin(a + 0.7), rz: 0.08 * sin(a + 0.4), py: 0.7 });
    jaw(o.jaw + 0.16 * Math.max(0, sin(t * o.chat)));
    tail(t, TAU / T, 0.35, o.d);
  };
  C.Idle = [2.8, 12, (t) => hover(t, 2.8, { rx: 0.02, jaw: 0.1, chat: (TAU * 6) / 2.8, d: 0.35 })];
  C.Walk = [G.walk, 24, (t) => hover(t, G.walk, { rx: 0.16, jaw: 0.14, chat: (TAU * 5) / G.walk, d: 0.35 })];
  C.Run = [G.run, 30, (t) => hover(t, G.run, { rx: 0.34, jaw: 0.75, chat: (TAU * 4) / G.run, d: 0.1 })];
  const bite = (t) => {
    const back = curve(t, 0, 0, 0.36, 1, 0.42, 1, 0.55, 0, 0.95, 0), hit = curve(t, 0.42, 0, 0.55, 1, 0.68, 0.8, 0.95, 0);
    P.whole({ y: 0.3 - 0.06 * back + 0.42 * hit, z: -0.3 * back + 0.44 * hit, rx: -0.42 * back - 0.3 * hit, rz: 0.12 * back - 0.16 * hit, py: 0.7 }); // (te sube a la cara a dentelladas)
    jaw(curve(t, 0, 0.1, 0.36, 1.25, 0.52, 1.35, 0.57, -0.05, 0.64, 0.35, 0.7, 0, 0.95, 0.1));
    tail(t, 14, 0.3, 0.6 * back - 0.5 * hit + 0.4);
  };
  C.Attack = [0.95, 28, bite];
  C.Attack2 = [0.95, 28, bite, true];
  C.Smash = [1.05, 26, bite];
  C.Roar = [1.5, 24, (t) => {
    const inn = curve(t, 0, 0, 0.32, 1, 0.5, 0), out = curve(t, 0.36, 0, 0.54, 1, 1.12, 0.94, 1.5, 0), sh = out * sin(t * 62) * 0.03;
    P.whole({ y: 0.3 + 0.12 * inn + 0.08 * out, z: -0.1 * inn + 0.16 * out, rx: -0.4 * inn + 0.12 * out + sh, ry: sh + 0.12 * out * sin(t * 12), rz: sh, py: 0.7 });
    jaw(0.1 + 1.35 * out + 0.12 * out * sin(t * 47));
    tail(t, 16, 0.2, 0.7);
  }];
  C.HitRecieve = [0.55, 24, (t) => {
    const k = curve(t, 0, 0, 0.09, 1, 0.2, 0.7, 0.55, 0);
    P.whole({ y: 0.3 - 0.06 * k, z: -0.22 * k, rx: -0.6 * k, ry: 0.5 * k, rz: 0.24 * k, py: 0.7 });
    jaw(0.1 + 1.1 * k);
    tail(t, 18, 0.5 * k, 0.75 - k);
  }];
  // (cae rodando, como un cráneo que se queda sin quien lo sostenga)
  C.Death = [1.25, 24, (t) => {
    const f = curve(t, 0.1, 0, 0.42, 1), b = curve(t, 0.42, 0, 0.54, 1, 0.68, 0) * 0.16 + curve(t, 0.7, 0, 0.78, 1, 0.88, 0) * 0.05, r = curve(t, 0, 0, 0.5, 0.7, 1.05, 1);
    P.whole({ y: 0.3 * (1 - f) - 0.06 * f + b, x: 0.22 * r, z: -0.25 * r, rx: -0.5 * r, rz: -1.25 * r, py: 0.7 });
    jaw(curve(t, 0, 0.1, 0.1, 1.2, 0.44, 0.9, 0.5, 0.1, 0.62, 0.7, 0.8, 0.45));
    tail(t, 10, 0.4 * (1 - f), 0.6 * (1 - f) + 0.1);
  }];
  // (la danza, y en la Travesía el bote con el que llega por la pasarela)
  C.Jump = [1.0, 20, (t) => {
    const a = t * TAU, h = Math.abs(sin(a)), hit = Math.max(0, cos(2 * a)) ** 5;
    P.whole({ x: 0.06 * sin(a), y: 0.42 * h - 0.02 - 0.05 * hit, rx: 0.12 - 0.24 * h, rz: 0.12 * sin(a), k: -0.05 * hit, py: 0.5 });
    jaw(0.12 + 0.85 * h);
    tail(t, TAU, 0.3, 0.2 + 0.4 * h);
  }];
  return C;
}

/** El cangrejo: seis patas que corretean, las pinzas en alto. */
function crabs(P, G) {
  const legs = ['PawL1', 'PawL2', 'PawL3', 'PawR1', 'PawR2', 'PawR3'].filter((n) => P.has(n)), C = {};
  const scuttle = (a, k) => legs.forEach((n, i) => {
    const L = n[3] === 'L', s = sin(a + i * Math.PI + (L ? 0 : 1.2)), up = Math.max(0, cos(a + i * Math.PI + (L ? 0 : 1.2)));
    P.turn(n, 0, (L ? 1 : -1) * 0.42 * k * s, (L ? 1 : -1) * 0.5 * k * up);
  });
  const pinch = (l, r) => {
    P.turn('PinchL', -0.5 * l, 0, 0.35 * l);
    P.turn('PinchR', -0.5 * r, 0, -0.35 * r);
  };
  C.Idle = [2.4, 12, (t) => {
    const a = (t / 2.4) * TAU, b = sin(2 * a);
    P.whole({ y: 0.01 * b, rx: -0.03, rz: 0.03 * sin(a), k: 0.015 * b });
    P.jaw(0.12 + 0.12 * Math.max(0, sin(4 * a)));
    scuttle(a, 0.12);
    pinch(0.35 + 0.3 * sin(a), 0.35 - 0.3 * sin(a));
  }];
  const go = (T, k) => (t) => {
    const a = (t / T) * TAU;
    P.whole({ y: 0.03 * Math.abs(sin(2 * a)) * k, rx: 0.06 * k, ry: 0.06 * sin(a), rz: 0.05 * k * sin(a) });
    P.jaw(0.2 * k + 0.12 * sin(2 * a));
    scuttle(2 * a, k);
    pinch(0.6 + 0.3 * sin(a), 0.6 - 0.3 * sin(a));
  };
  C.Walk = [G.walk, 26, go(G.walk, 1)];
  C.Run = [G.run, 28, go(G.run, 1.35)];
  const snap = (t) => {
    const back = curve(t, 0, 0, 0.36, 1, 0.42, 1, 0.55, 0, 0.95, 0), hit = curve(t, 0.42, 0, 0.55, 1, 0.68, 0.85, 0.95, 0);
    const leap = curve(t, 0.4, 0, 0.51, 1, 0.66, 0);
    P.whole({ y: -0.03 * back + 0.42 * leap, z: -0.16 * back + 0.34 * hit, rx: -0.34 * back - 0.2 * hit, k: -0.04 * back + 0.06 * leap });
    P.jaw(curve(t, 0, 0.12, 0.36, 0.95, 0.52, 1, 0.58, -0.2, 0.95, 0.12));
    scuttle(t * 30, 0.4 * hit);
    P.turn('PinchL', -1.0 * back + 0.5 * hit, -0.7 * hit, 0.6 * back);
    P.turn('PinchR', -1.0 * back + 0.5 * hit, 0.7 * hit, -0.6 * back);
  };
  C.Attack = [0.95, 28, snap];
  C.Attack2 = [0.95, 28, snap, true];
  C.Smash = [1.05, 26, snap];
  C.Roar = [1.5, 24, (t) => {
    const out = curve(t, 0, 0, 0.4, 1, 1.12, 0.94, 1.5, 0), sh = out * sin(t * 50) * 0.02;
    P.whole({ y: 0.1 * out, rx: -0.36 * out + sh, rz: sh });
    P.jaw(0.12 + 0.9 * out);
    scuttle(t * 9, 0.3 * out);
    pinch(1.7 * out + 0.5 * sin(t * 16) * out, 1.7 * out - 0.5 * sin(t * 16) * out);
  }];
  C.HitRecieve = [0.5, 24, (t) => {
    const k = curve(t, 0, 0, 0.09, 1, 0.2, 0.7, 0.5, 0);
    P.whole({ z: -0.14 * k, rx: -0.4 * k, ry: 0.2 * k, k: -0.05 * k });
    P.jaw(0.12 + 0.8 * k);
    scuttle(t * 40, 0.6 * k);
    pinch(1.4 * k, 1.4 * k);
  }];
  C.Death = [1.0, 24, (t) => {
    const f = curve(t, 0.04, 0, 0.42, 1), b = curve(t, 0.42, 0, 0.52, 1, 0.64, 0) * 0.1, w = sin(t * 38) * (1 - curve(t, 0.4, 0, 0.95, 1));
    P.whole({ y: 1.25 * f + 0.35 * sin(Math.PI * f) + b, rx: -Math.PI * 0.96 * f, z: -0.1 * f, rz: 0.1 * f, py: 0.0 });
    P.jaw(0.5 * f);
    legs.forEach((n, i) => P.turn(n, 0, 0, (n[3] === 'L' ? 1 : -1) * (0.9 * f + 0.2 * w * (i % 2 ? 1 : -1))));
    pinch(1.2 * f + 0.3 * w, 1.2 * f - 0.3 * w);
  }];
  C.Jump = [1.0, 20, (t) => {
    const a = t * TAU, hit = Math.max(0, cos(2 * a - 0.35)) ** 4;
    P.whole({ x: 0.07 * sin(a), y: 0.05 * Math.abs(sin(a)) - 0.03 * hit, rz: -0.1 * sin(a), k: -0.05 * hit });
    P.jaw(0.15 + 0.5 * Math.abs(sin(a)));
    scuttle(2 * a, 0.5);
    pinch(0.8 + 0.8 * sin(a), 0.8 - 0.8 * sin(a));
  }];
  return C;
}

/** Los que vuelan: lo de las alas, el cuerpo y la boca es lo que ya traían; se añade lo que ahora cuelga (garras, rabo, tentáculos, patas). */
function flyers(P) {
  const hang = (a, k, fwd) => {
    for (const sd of ['L', 'R']) P.turn('Talon' + sd, -fwd + 0.28 * k * sin(a + (sd === 'L' ? 0 : 0.5)), 0, 0);
    for (const n of ['PawL1', 'PawL2', 'PawL3', 'PawR1', 'PawR2', 'PawR3']) P.turn(n, 0.25 - 1.0 * fwd + 0.12 * k * sin(a + n.charCodeAt(4)), 0, (n[3] === 'L' ? -1 : 1) * (0.25 - 0.3 * fwd));
    P.chain('Tail', 3, (i) => [0.25 * k * sin(a - 1 - i * 0.8) + 0.4 * fwd, 0.12 * sin(a / 2 - i), 0]);
    for (const sd of ['L', 'R']) P.chain('Ant' + sd, 2, (i) => [0.16 * k * sin(a - 0.6 - i), 0, 0]);
    for (let j = 1; j <= 10; j++) P.chain(`Ten${j}_`, 3, (i) => [-0.7 * fwd * (i ? 0.5 : 1) + (0.1 + 0.1 * i) * sin(a - i * 0.9 + j * 1.7), 0, (0.06 + 0.05 * i) * sin(a - i + j * 2.6)]);
  };
  return {
    Flying: (t, T) => hang((t / T) * TAU, 1, 0),
    Bite_Front: (t, T) => hang((t / T) * TAU, 0.6, 1.1 * Math.max(0, sin(Math.PI * clamp(t / T)))),
    HitRecieve: (t, T) => hang((t / T) * TAU * 2, 1.6, -0.5 * sin(Math.PI * clamp(t / T))),
    Death: (t, T) => hang((t / T) * TAU, 1.4 * (1 - t / T), 0.5 * (t / T)),
  };
}

/** Escribe los gestos en el archivo nuevo (los que cambian, en lugar de los de antes; en los voladores, junto a los que ya traía). */
export function gestures(name, O, G0, joints, S) {
  const P = new Pose(O.j.nodes, joints), G = STYLE[name], names = joints.map((i) => O.j.nodes[i].name);
  P.flesh(S.m.P, S.m.B, S.m.F, (k) => (typeof k === 'string' ? k : names[k]));
  let loose = null;
  const flat = (list) => Float32Array.from(list.flat());
  const channels = (dur, fps, f, flip) => {
    const n = Math.max(2, Math.round(dur * fps)), ts = [], tr = new Map(), seen = new Set();
    for (const b of P.B.values()) b.used = false;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * dur;
      P.reset();
      f(t, dur);
      if (loose) {
        // (el cangrejo y la calavera, que no plantan pies ni manos: todo él, por encima del suelo; muerto, apoyado)
        const y = P.low(P.B.keys()), d = y < 0 ? -y : f === loose ? -y * curve(t, dur * 0.36, 0, dur * 0.44, 1) : 0;
        for (const n of ['Body', 'Head']) P.B.get(n).t.y += d;
      }
      ts.push(t);
      for (const [nm, b] of P.B) {
        if (!b.used && !seen.has(nm)) continue;
        seen.add(nm);
        if (!tr.has(nm)) tr.set(nm, { q: [], t: [], s: [] });
        const r = tr.get(nm);
        r.q[i] = b.q.toArray(), r.t[i] = b.t.toArray(), r.s[i] = b.s.toArray();
      }
    }
    if (flip) {
      // (el mismo gesto visto en un espejo: la izquierda por la derecha)
      const sw = (nm) => nm.replace(/([LR])(\d*)$/, (_, s, d) => (s === 'L' ? 'R' : 'L') + d).replace(/\.([LR])$/, (_, s) => (s === 'L' ? '.R' : '.L')), out = new Map();
      for (const [nm, r] of tr) {
        const to = P.B.has(sw(nm)) && /[LR]\d*$/.test(nm) ? sw(nm) : nm;
        out.set(to, { q: r.q.map(([x, y, z, w]) => [x, -y, -z, w]), t: r.t.map(([x, y, z]) => [-x, y, z]), s: r.s });
      }
      tr.clear();
      for (const [k, v] of out) tr.set(k, v);
    }
    return { ts, tr };
  };
  const put = (clip, { ts, tr }, keep) => {
    let an = O.j.animations.find((a) => a.name === clip);
    if (!an) O.j.animations.push((an = { name: clip, channels: [], samplers: [] }));
    if (!keep) an.channels = [], an.samplers = [];
    const input = O.put(Float32Array.from(ts), 'SCALAR', 5126, false, 0);
    O.j.accessors[input].min = [0], (O.j.accessors[input].max = [ts[ts.length - 1]]);
    let one;
    const same = (l) => l.every((v) => v.every((x, i) => Math.abs(x - l[0][i]) < 1e-5));
    for (const [nm, r] of tr) {
      const node = P.B.get(nm).i, b = P.B.get(nm);
      // (los giros, sin saltos de signo entre un fotograma y el siguiente)
      for (let i = 1; i < r.q.length; i++) if (r.q[i].reduce((a, x, k) => a + x * r.q[i - 1][k], 0) < 0) r.q[i] = r.q[i].map((x) => -x);
      for (const [path, l, rest, type] of [['rotation', r.q, b.q0.toArray(), 'VEC4'], ['translation', r.t, b.t0.toArray(), 'VEC3'], ['scale', r.s, b.s0.toArray(), 'VEC3']]) {
        // (lo que no se mueve, sin pista —o, si está quieto en otro sitio que en reposo, con un solo punto—)
        const still = same(l);
        if (still && l[0].every((x, i) => Math.abs(x - rest[i]) < 1e-4)) continue;
        const d = still ? [l[0]] : l, output = path === 'rotation' ? O.put(flat(d), type, 5122, true, 0) : O.put(flat(d), type, 5126, false, 0);
        an.samplers.push({ input: still ? (one ??= O.put(new Float32Array(1), 'SCALAR', 5126, false, 0)) : input, output, interpolation: 'LINEAR' });
        an.channels.push({ sampler: an.samplers.length - 1, target: { node, path } });
      }
    }
  };
  const fly = O.j.animations.some((a) => a.name === 'Flying');
  if (fly) {
    const F = flyers(P);
    for (const an of G0.j.animations) if (F[an.name]) {
      const T = Math.max(...an.samplers.map((s) => G0.j.accessors[s.input].max?.[0] ?? 0));
      put(an.name, channels(T, 24, F[an.name]), true);
    }
    return;
  }
  const C = name === 'skull' ? skulls(P, G) : name === 'crab' ? crabs(P, G) : walkers(P, G);
  if (name === 'skull' || name === 'crab') loose = C.Death[2];
  for (const [clip, [dur, fps, f, flip]] of Object.entries(C)) put(clip, channels(dur, fps, f, flip));
  // (el mordisco corto que usan los demás modos, a su medida: medio segundo)
  put('Bite_Front', channels(0.5, 30, (t) => C.Attack[2](curve(t, 0, 0.12, 0.16, 0.42, 0.26, 0.56, 0.5, 0.95))));
  O.j.animations = O.j.animations.filter((a) => a.channels.length);
}
