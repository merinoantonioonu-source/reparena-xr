// Los gestos de los robots, de máquina y no de persona (hasta ahora llevaban los de la biblioteca de animaciones, hechos para gente, y se
// notaba: un robot dando puñetazos de boxeador). Cada gesto es una función del tiempo que dice dónde van la cadera, el tronco, los pies y
// las manos; de las rodillas, los tobillos de ave, los codos y los cilindros hidráulicos se encargan unas cuentas de geometría. Lo que
// los hace máquinas es cómo llegan: a velocidad de motor, parando en seco y con el retemblor de la chapa (`servo`, `clank`).
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const FPS = 30, V = (a) => new Vector3(...a), sin = Math.sin, cos = Math.cos, exp = Math.exp, TAU = 2 * Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => (Array.isArray(a) ? a.map((x, q) => mix(x, b[q], t)) : mix(a, b, t)), soft = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
const E = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
/** De 0 a 1 a velocidad casi constante, con un arranque y una parada cortos (un motor). */
const ramp = (u, a = 0.18) => {
  u = clamp(u);
  const k = 1 / (2 * a * (1 - a));
  return u < a ? k * u * u : u > 1 - a ? 1 - k * (1 - u) ** 2 : (u - a / 2) / (1 - a);
};
/** Un servo: [momento, valor, momento, valor…]; entre dos momentos con el mismo valor, quieto; al llegar a uno nuevo, se clava y retiembla. */
export const servo = (t, ...k) => {
  let v = k[1];
  for (let i = 2; i < k.length; i += 2) {
    const [t0, a, t1, b] = [k[i - 2], k[i - 1], k[i], k[i + 1]];
    if (t < t0) break;
    v = t < t1 ? lerp(a, b, ramp((t - t0) / (t1 - t0))) : b;
    if (t >= t1) {
      const s = 0.07 * exp(-13 * (t - t1)) * sin(42 * (t - t1));
      v = Array.isArray(b) ? b.map((x, q) => x + s * (x - a[q])) : b + s * (b - a);
    }
  }
  return v;
};
/** El arco de un golpe: de pie (r), al amago (a) y, mientras pega (`hit`), por un camino que pasa por delante (`m`) hasta donde da (b): si
 * no, la mano bajaría primero a su sitio y luego cruzaría. k: −1, el amago; 1, el golpe. */
const arc = (k, hit) => (r, a, b, m) => {
  if (!hit) return k < 0 ? lerp(r, a, -k) : lerp(r, b, k);
  const u = (k + 1) / 2, A = lerp(r, a, 1.05);
  return lerp(lerp(A, m, u), lerp(m, b, u), u);
};
/** El golpe de un peso contra el suelo, y lo que tarda en apagarse (t, lo que hace que ha caído). */
const clank = (t, w = 34, z = 9) => (t < 0 ? 0 : exp(-z * t) * cos(w * t));

/** Un valor (o una lista) que pasa por unas claves [momento, valor, velocidad?] sin tirones: en cada una lleva la velocidad de sus vecinas
 * (`free`, como un camino; si no, sin pasarse nunca de una clave) o la que se le pida. */
const keys = (t, K, free = false) => {
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[K.length - 1][0]) return K[K.length - 1][1];
  let i = 0;
  while (t > K[i + 1][0]) i++;
  const num = (v, q) => (Array.isArray(v) ? v[q] : v), vel = (j, q) => {
    if (K[j][2] !== undefined) return num(K[j][2], q);
    if (j === 0 || j === K.length - 1) return 0;
    const h0 = K[j][0] - K[j - 1][0], h1 = K[j + 1][0] - K[j][0], s0 = (num(K[j][1], q) - num(K[j - 1][1], q)) / h0, s1 = (num(K[j + 1][1], q) - num(K[j][1], q)) / h1;
    return free ? (s0 * h1 + s1 * h0) / (h0 + h1) : s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  };
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u, one = (q) => (2 * u3 - 3 * u2 + 1) * num(a, q) + (u3 - 2 * u2 + u) * h * vel(i, q) + (3 * u2 - 2 * u3) * num(b, q) + (u3 - u2) * h * vel(i + 1, q);
  return Array.isArray(a) ? a.map((_, q) => one(q)) : one(0);
};
/** Cómo va un arma (tests/enemigos/armas.mjs: la hoja en +x, el filo en +z): en un plano que mira al frente (`lay`: 0, de pie, como un
 * hachazo; π/2, tumbado, como un revés), girada en él (`a`: 0, la hoja arriba o afuera; al crecer, va hacia delante con el filo por
 * delante) y sobre su propio eje (`r`). */
const weapon = (a, lay, r = 0) => {
  const e = new Vector3(sin(lay), cos(lay), 0), X = e.clone().multiplyScalar(cos(a)).add(new Vector3(0, 0, sin(a))), Z = e.multiplyScalar(-sin(a)).add(new Vector3(0, 0, cos(a)));
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(X, Z.clone().cross(X), Z)).multiply(E(r));
};
/** Cómo coge la garra un arma: el puño, a lo ancho de los dedos (el eje de sus bisagras), a esta distancia de la muñeca (m). Una espada,
 * con el filo hacia donde apunta la garra; el ancla, con su plano de través (la garra la coge desde arriba). Lo mismo, del revés, en
 * src/modes/arcs/thrower-drop.ts (`HELD`): el juego se la pone en la garra. */
export const PALM = 0.145;
const HOLD = { espada: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V([-1, 0, 0]), V([0, 0, -1]), V([0, -1, 0]))).invert(), ancla: E(0, Math.PI, 0) };

/** El cuerpo: huesos sin girar en reposo; cada gesto los coloca. */
export class Body {
  constructor(S) {
    this.S = S;
    this.b = new Map(S.bones.map((b) => [b.name, { ...b, q: new Quaternion(), t: V(b.off) }]));
    this.bird = this.b.has('toL');
    this.len = Object.fromEntries(['el', 'ha', 'claw', 'gun', 'kn', 'an', 'to'].flatMap((k) => ['L', 'R'].filter((d) => this.b.has(k + d)).map((d) => [k + d, V(this.b.get(k + d).off).length()])));
    this.reset();
  }
  reset() {
    this.low = null;
    for (const b of this.b.values()) b.q.identity(), b.t.set(...b.off);
  }
  world(n) {
    const b = this.b.get(n);
    if (!b.parent) return { p: b.t.clone(), q: b.q.clone() };
    const U = this.world(b.parent);
    return { p: b.t.clone().applyQuaternion(U.q).add(U.p), q: U.q.clone().multiply(b.q) };
  }
  /** Gira un hueso (en lo suyo): cabecea, mira a un lado y se ladea. */
  rot(n, x = 0, y = 0, z = 0) {
    this.b.get(n)?.q.copy(E(x, y, z));
    return this;
  }
  /** La cadera: dónde (m, desde el centro del suelo) y cómo girada. */
  hips(x, y, z, rx = 0, ry = 0, rz = 0) {
    const b = this.b.get('hips');
    b.t.set(x, y, z);
    b.q.copy(E(rx, ry, rz));
    return this;
  }
  // un hueso, con lo suyo (hacia −y) a lo largo de `dir` y su eje de bisagra (x) en `hinge`
  aim(n, dir, hinge) {
    const y = dir.clone().negate().normalize(), x = hinge.clone().addScaledVector(y, -hinge.dot(y)).normalize(), z = x.clone().cross(y), q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    this.set(n, q);
  }
  set(n, q) {
    const b = this.b.get(n);
    b.q.copy(this.world(b.parent).q.invert().multiply(q));
  }
  /** Dos huesos seguidos de `A` a `T`, doblándose hacia `pole`; devuelve la articulación, el final y el eje de la bisagra. */
  two(A, T, l1, l2, pole, sg = 1) {
    const D = T.clone().sub(A), d = clamp(D.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.004), dir = D.normalize(), P = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { J: A.clone().addScaledVector(dir, a).addScaledVector(P, h), T: A.clone().addScaledVector(dir, d), X: dir.clone().negate().cross(P).multiplyScalar(sg).normalize() };
  }
  /** Una pierna: dónde pisa ([x, altura de la planta, z]), lo que levanta el talón (rad) y hacia dónde apunta la punta (rad, hacia fuera). */
  leg(d, [x, y, z], { tip = 0, out = 0.12, knee = 0.12 } = {}) {
    const s = d === 'L' ? 1 : -1, H = this.world('th' + d).p, yaw = s * out, F = new Vector3(sin(s * knee), 0, cos(s * knee)), Q = E(tip, yaw, 0);
    if (this.bird) {
      // (la pata de ave: los dedos en el suelo, el metatarso echado hacia delante y el tobillo por detrás)
      const foot = V([x, y + 0.03, z]), up = V([0, 1, 0]).applyAxisAngle(V([1, 0, 0]), -(this.shank ?? 0.62) - 0.75 * tip).applyAxisAngle(V([0, 1, 0]), yaw);
      const A = foot.clone().addScaledVector(up, this.len['to' + d]), { J, T, X } = this.two(H, A, this.len['kn' + d], this.len['an' + d], F);
      this.aim('th' + d, J.clone().sub(H), X);
      this.aim('kn' + d, T.clone().sub(J), X);
      this.aim('an' + d, foot.clone().sub(A).normalize(), X);
      this.set('to' + d, E(tip * clamp((y - 0.02) / 0.14), yaw, 0)); // (pisando, los dedos planos aunque el talón suba; en el aire, colgando)
      return this;
    }
    // (la bota: el tobillo, 10 cm por encima de la suela; de puntillas, gira sobre la punta)
    const R = V([0, 0.1, -0.2]).applyQuaternion(Q), A = V([x + 0.2 * sin(yaw), y + 0.09 * sin(Math.max(0, tip)), z + 0.2 * cos(yaw)]).add(R), { J, T, X } = this.two(H, A, this.len['kn' + d], this.len['an' + d], F);
    this.aim('th' + d, J.clone().sub(H), X);
    this.aim('kn' + d, T.clone().sub(J), X);
    this.set('an' + d, Q);
    return this;
  }
  /** Un brazo: dónde va la muñeca, hacia dónde saca el codo y, la mano, hacia dónde apunta (y su dorso). En lo del pecho (`own`) o del suelo. */
  arm(d, hand, elbow, point = null, back = null, own = true) {
    const sh = this.world('sh' + d).p, C = this.world('chest'), f = (a) => (own ? V(a).applyQuaternion(C.q) : V(a)), W = own ? f(hand).add(sh) : V(hand), h = this.b.has('ha' + d) ? 'ha' + d : d === 'L' ? 'clawL' : null;
    if (this.low !== null) W.y = Math.max(W.y, this.low); // (caído, la mano se queda encima del suelo)
    const l2 = h ? this.len[h] : 0.62, { J, T, X } = this.two(sh, W, this.len['el' + d], l2, f(elbow), -1);
    this.aim('sh' + d, J.clone().sub(sh), X);
    this.aim('el' + d, T.clone().sub(J), X);
    if (h && point) {
      const p = f(point).normalize(), z = f(back ?? [0, 0, -1]).negate();
      this.aim(h, p, z.clone().cross(p).negate());
    }
    return this;
  }
  /** El brazo izquierdo con un arma: dónde va el puño (G, en el suelo del robot), cómo va el arma (Q) y hacia dónde saca el codo. */
  wield(G, Q, how, elbow) {
    const q = Q.clone().multiply(HOLD[how]), sh = this.world('shL').p, W = G.clone().sub(V([0, -PALM, 0]).applyQuaternion(q)), { J, T, X } = this.two(sh, W, this.len.elL, this.len.clawL, V(elbow), -1);
    this.aim('shL', J.clone().sub(sh), X);
    this.aim('elL', T.clone().sub(J), X);
    this.set('clawL', q);
    return this;
  }
  /** El cañón (o un brazo entero): apunta a una dirección, con el codo a media altura. */
  point(d, dir, bend = 0.35, lift = [0, -1, 0]) {
    const D = V(dir).normalize(), up = V(lift);
    if (this.low !== null) {
      // (el suelo aparta el cañón al caer)
      const y = Math.max(D.y, (this.low - this.world('sh' + d).p.y) / 1.02);
      if (y > D.y) D.multiplyScalar(Math.sqrt((1 - y * y) / Math.max(1e-6, D.x * D.x + D.z * D.z))).setY(y);
    }
    const X = up.clone().cross(D).normalize();
    this.aim('sh' + d, D.clone().applyAxisAngle(X, -bend), X.clone());
    this.aim('el' + d, D, X.clone());
    return this;
  }
  /** La cabeza, clavada en ti haga lo que haga el cuerpo (en el mundo: a los lados, arriba o abajo, ladeada), hasta donde da el cuello. */
  look(yaw = 0, pitch = 0, roll = 0, max = 1.35) {
    const W = E(pitch, yaw, roll), id = new Quaternion(), some = (n, up, k, m) => {
      const r = this.world(up).q.invert().multiply(W);
      if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
      const a = 2 * Math.acos(Math.min(1, r.w)) * k;
      this.b.get(n).q.slerpQuaternions(id, r, a > m ? (k * m) / a : k);
    };
    if (this.b.has('neck')) some('neck', 'chest', 0.5, 0.75);
    some('head', this.b.has('neck') ? 'neck' : 'chest', 1, max);
    return this;
  }
  /** Los dedos: cerrados (1), en reposo (0) o abiertos (−1); uno por uno si se da una lista. */
  grip(d, k) {
    for (let i = 1; i <= 4; i++) {
      const n = 'd' + d + i, a = Array.isArray(k) ? k[i - 1] : k, th = i === 4;
      if (!this.b.has(n)) continue;
      // (la garra del Destructor: tres dedos por delante y uno por detrás, que se cruzan si se cierran más; los del Segador doblan al revés)
      const fan = (2 - i) * 0.2 * clamp(-a, -0.3, 1) * (d === 'L' ? 1 : -1), bend = this.bird ? (a > 0 ? 0.95 * a : 0.55 * a) : a > 0 ? -0.42 * a : -0.85 * a;
      this.rot(n, (th ? 1 : -1) * bend, 0, th ? 0 : fan);
    }
    return this;
  }
  /** Las hombreras del Destructor: cuelgan del pecho y siguen al brazo a medias, como las de una armadura (pegadas al brazo, al levantarlo
   * se daban la vuelta y se veía su revés, una plancha negra bajo la axila). Con el brazo en alto se echan atrás, que por ahí sube. */
  pads() {
    for (const d of ['L', 'R']) {
      const h = this.b.get('ho' + d);
      if (!h) continue;
      const D = new Vector3(0, -1, 0).applyQuaternion(this.b.get('sh' + d).q), a = Math.acos(clamp(-D.y, -1, 1)), r = new Vector3(-D.z, 0, D.x).normalize().multiplyScalar(0.42 * a);
      r.z = clamp(r.z, -0.7, 0.7);
      r.x = clamp(r.x - 1.15 * Math.max(0, D.y), -1.7, 0.7);
      h.q.setFromAxisAngle(r.clone().normalize(), r.length());
    }
  }
  /** Los cilindros hidráulicos: la camisa y el vástago, siempre mirándose. */
  pistons() {
    this.pads();
    for (const { a, b, dir } of this.S.links) {
      const A = this.world(a).p, B = this.world(b).p, r = V(dir);
      for (const [n, D] of [[a, B.clone().sub(A)], [b, B.clone().sub(A)]]) {
        const U = this.world(this.b.get(n).parent).q.invert();
        this.b.get(n).q.setFromUnitVectors(r, D.applyQuaternion(U).normalize());
      }
    }
  }
  snap() {
    const o = {};
    for (const [n, b] of this.b) o[n] = b.q.clone();
    o.hipsP = this.b.get('hips').t.clone();
    return o;
  }
}

/** Dónde está un pie en su vuelta (u, de 0 a 1): `st`, la parte que pisa; `L`, lo que recorre; `up`, lo que lo levanta. */
const step = (u, st, L, up, lift = 0.6) => {
  u -= Math.floor(u);
  if (u < st) return { z: L / 2 - (L * u) / st, y: 0, tip: u > st * 0.72 ? lift * soft((u - st * 0.72) / (st * 0.28)) : 0, down: true };
  const k = (u - st) / (1 - st);
  return { z: mix(-L / 2, L / 2, soft(k * 0.94 + 0.03)), y: up * sin(Math.PI * k) ** 0.8, tip: lift * (1 - soft(k * 1.6)) - 0.28 * soft((k - 0.45) * 2.4) * (1 - soft((k - 0.86) * 7)), down: false };
};

// ---------------------------------------------------------------- el Destructor (y el Coloso)

const BIG = {
  /** De pie: las piernas abiertas y dobladas, el tronco echado adelante, la garra a medio abrir y el cañón mirándote. */
  stand(B, { y = 0.98, lean = 0.12, x = 0, z = 0, turn = 0, tilt = 0, head = [0, 0, 0], jaw = 0.1 } = {}) {
    B.hips(x, y, z, lean, turn, tilt).rot('spine', 0.05, 0, 0).rot('chest', 0.06, 0, 0).rot('head', -lean - 0.1 + head[0], head[1], head[2]).rot('jaw', jaw);
    B.leg('L', [0.24, 0, 0.1]).leg('R', [-0.24, 0, -0.08]);
  },
  aimGun(B, k = 1, shake = 0, side = 0) {
    B.point('R', [0.03 + side + 0.02 * shake, -0.62 + 0.42 * k + 0.03 * shake, 0.8], 0.75);
  },
};
/** A los cuántos segundos de caer sueltan el arma los lanzadores (`DROP.toss`, src/modes/arcs/thrower-drop.ts). */
export const THROW = 0.98;
const big = {
  Idle_Loop: [2.4, (t, B) => {
    // (el motor al ralentí: un temblor corto; de vez en cuando, la garra se abre y se cierra y la cabeza gira a golpes)
    const v = 0.0035 * sin((t / 2.4) * TAU * 26), br = sin((t / 2.4) * TAU);
    BIG.stand(B, { y: 0.975 + 0.008 * br + v * 0.5, tilt: 0.02 * br, head: [0.02 * br, servo(t, 0.25, 0, 0.38, 0.32, 1.05, 0.32, 1.2, -0.3, 1.9, -0.3, 2.04, 0), 0], jaw: 0.1 + servo(t, 1.2, 0, 1.3, 0.22, 1.5, 0.22, 1.58, 0) });
    B.rot('chest', 0.06 + v, 0, v * 2).arm('L', [0.24, -0.5, 0.26 + 0.01 * br], [0.75, -0.1, -0.7], [0.05, -0.85, 0.5], [1, 0.1, -0.2]).grip('L', servo(t, 0.55, -0.2, 0.66, -1, 0.9, -1, 1.0, 0.75, 1.25, 0.75, 1.4, -0.2));
    BIG.aimGun(B, 0.25 + 0.05 * br, v * 30);
    B.rot('gunR', 0, servo(t, 1.5, 0, 1.75, TAU / 6), 0);
  }],
  Walk_Loop: [1.2, (t, B) => big.gait(t / 1.2, B, { L: 0.7, st: 0.62, up: 0.14, y: 0.955, sway: 0.075, drop: 0.045, lean: 0.14 })],
  Jog_Fwd_Loop: [0.76, (t, B) => big.gait(t / 0.76, B, { L: 0.78, st: 0.46, up: 0.24, y: 0.94, sway: 0.05, drop: 0.07, lean: 0.36, run: 1 })],
  gait(u, B, { L, st, up, y, sway, drop, lean, run = 0 }) {
    const l = step(u, st, L, up), r = step(u + 0.5, st, L, up), T = run ? 0.76 : 1.2, f = (u * 2) % 1, hit = clank((f * T) / 2, 38, run ? 11 : 10), w = cos((u - st / 2) * TAU), tw = sin((u - st / 2 + 0.25) * TAU);
    // (cada pisada, el peso entero se clava: la cadera baja de golpe y todo retiembla)
    B.hips(sway * w, y - drop * hit * 0.6 - 0.02 + 0.03 * sin(f * Math.PI), 0, lean + 0.03 * hit, -0.16 * tw, -0.05 * w).rot('spine', 0.05, 0.1 * tw, 0.03 * w).rot('chest', 0.06 + 0.035 * hit, 0.2 * tw, 0.04 * w + 0.02 * hit);
    B.rot('head', -lean - 0.14 - 0.05 * hit, -0.14 * tw, 0.02 * hit).rot('jaw', 0.12 + 0.1 * Math.abs(hit) + 0.15 * run);
    B.leg('L', [0.2, l.y, l.z + 0.02], { tip: l.tip }).leg('R', [-0.2, r.y, r.z + 0.02], { tip: r.tip });
    if (run) B.arm('L', [0.3, -0.36 + 0.05 * tw, 0.34 - 0.16 * tw], [0.8, 0.2, -0.6], [-0.1, -0.35, 0.95], [0.9, 0.5, 0]).grip('L', -0.9);
    else B.arm('L', [0.26, -0.48 + 0.02 * hit, 0.2 - 0.2 * tw], [0.8, -0.1, -0.6], [0, -0.9, 0.45], [1, 0.1, 0]).grip('L', -0.35 + 0.3 * hit);
    BIG.aimGun(B, 0.75 + 0.12 * run, hit * 1.2);
    B.rot('gunR', 0, run ? u * TAU : (u * TAU) / 3, 0);
  },
  /** Un paso de la postura de pie a otra, con el cuerpo entero (para los golpes). */
  blow(t, B, { hip, chest, head, gun, claw, grip, foot = null, jaw = 0.4, spin = 0 }) {
    const [x, y, z, rx, ry, rz] = hip;
    B.hips(x, y, z, rx, ry, rz).rot('spine', 0.05 + chest[0] * 0.4, chest[1] * 0.4, chest[2] * 0.4).rot('chest', 0.06 + chest[0] * 0.6, chest[1] * 0.6, chest[2] * 0.6).rot('jaw', jaw).look(...head);
    B.leg('L', foot?.L ?? [0.24, 0, 0.1], { tip: foot?.tL ?? 0 }).leg('R', foot?.R ?? [-0.24, 0, -0.08], { tip: foot?.tR ?? 0 });
    B.arm('L', claw[0], claw[1], claw[2], claw[3]).grip('L', grip);
    if (gun.length === 2) B.arm('R', gun[0], gun[1]);
    else B.point('R', gun, 0.55);
    B.rot('gunR', 0, spin, 0);
  },
  // el zarpazo: la garra se abre atrás y arriba, se queda un instante y barre de fuera adentro cerrándose
  Golpe: [1.15, (t, B) => {
    const k = servo(t, 0, 0, 0.3, -1, 0.42, -1.06, 0.56, 1, 0.78, 1.05, 1.1, 0), a = clamp(-k), b = clamp(k), sh = 0.02 * sin(t * 90) * a, w = arc(k, t > 0.42 && t < 0.56);
    big.blow(t, B, {
      hip: [0.05 * a - 0.04 * b, 0.975 - 0.05 * a - 0.1 * b, -0.07 * a + 0.12 * b, 0.12 - 0.08 * a + 0.24 * b, 0.3 * a - 0.42 * b, 0.05 * a], chest: [-0.12 * a + 0.2 * b, 0.55 * a - 0.7 * b, 0.12 * a - 0.1 * b], head: [0.12 * a - 0.12 * b, 0.02, 0.1 * a - 0.08 * b],
      claw: [w([0.24, -0.5, 0.26], [0.42, 0.18 + sh, -0.12], [-0.3, -0.2, 0.52], [0.75, 0.15, 0.8]), w([0.85, 0.2, -0.5], [0.85, 0.2, -0.5], [0.85, -0.4, -0.5], [0.9, 0.3, -0.2]), w([0.05, -0.85, 0.5], [0.35, 0.75, 0.6], [-0.75, -0.25, 0.65], [0.6, 0.2, 1.1]), w([1, 0.1, -0.2], [0.8, 0.5, -0.2], [0.6, 0.75, 0.1], [0.9, 0.5, -0.2])],
      grip: mix(-0.2, -1, a) + 1.0 * b, gun: [0.04 - 0.44 * b - 0.02 * a, -0.5 + 0.1 * a - 0.35 * b, 0.8 - 1.08 * b], jaw: 0.12 + 0.35 * a + 0.25 * b, foot: { L: [0.24, 0.0, 0.1 + 0.16 * b], R: [-0.24, 0, -0.08], tR: 0.4 * b },
    });
  }],
  // el culatazo: recoge el cañón, los tubos giran, y embiste con él de frente
  Golpe2: [1.15, (t, B) => {
    const k = servo(t, 0, 0, 0.3, -1, 0.42, -1.05, 0.56, 1, 0.8, 1, 1.1, 0), a = clamp(-k), b = clamp(k);
    big.blow(t, B, {
      hip: [-0.03 * a, 0.975 - 0.07 * a - 0.07 * b, -0.1 * a + 0.16 * b, 0.12 + 0.02 * a + 0.2 * b, -0.42 * a + 0.4 * b, 0], chest: [0.05 * a + 0.1 * b, -0.45 * a + 0.55 * b, 0], head: [-0.1 * a + 0.1 * b, 0.02, -0.1 * a + 0.06 * b],
      claw: [lerp(lerp([0.24, -0.5, 0.26], [0.1, -0.12, 0.42], a), [0.34, -0.36, -0.1], b), [0.9, 0.1, -0.4], [0, -0.3, 0.9], [0.9, 0.4, 0]], grip: -0.2 - 0.6 * a,
      gun: [lerp(lerp([-0.05, -0.36, 0.42], [-0.1, -0.32, -0.02], a), [0.16, -0.05, 0.82], b), [-0.7, 0.1, -0.7]], jaw: 0.12 + 0.3 * a + 0.3 * b, foot: { L: [0.24, 0, 0.1], R: [-0.24, 0.0, -0.08 + 0.26 * b], tL: 0.3 * b }, spin: 9 * soft(t / 0.5) * 0.7,
    });
  }],
  // el mazazo: los dos brazos en alto, de puntillas, y abajo con todo el peso
  Mazazo: [1.3, (t, B) => {
    const k = servo(t, 0, 0, 0.3, -1, 0.44, -1.08, 0.56, 1, 0.85, 1, 1.25, 0), a = clamp(-k), b = clamp(k), q = clank(t - 0.56, 40, 9) * (t > 0.56 ? 1 : 0), w = arc(k, t > 0.44 && t < 0.56);
    big.blow(t, B, {
      hip: [0, 0.975 + 0.05 * a - 0.24 * b - 0.03 * q, -0.08 * a + 0.1 * b, 0.12 - 0.22 * a + 0.42 * b, 0, 0], chest: [-0.4 * a + 0.5 * b + 0.05 * q, 0, 0.03 * q], head: [0, 0.18 * a - 0.12 * b, 0],
      claw: [w([0.24, -0.5, 0.26], [0.12, 0.62, 0.02], [-0.1, -0.1, 0.68], [0.1, 0.7, 0.95]), w([0.9, 0.1, -0.4], [0.9, -0.1, 0.5], [0.9, 0.1, -0.4], [0.9, 0.2, 0]), w([0.05, -0.85, 0.5], [0.05, 0.8, -0.5], [-0.1, -0.85, 0.5], [0, 0.4, 1.2]), w([1, 0.1, -0.2], [0.9, -0.2, -0.5], [0.4, 0.5, 0.8], [0.6, 0.9, 0])], grip: mix(-0.2, 0.7, a) + 0.4 * b,
      gun: [w([-0.05, -0.36, 0.42], [-0.08, 0.6, 0.05], [0.1, -0.16, 0.7], [0, 0.7, 0.95]), w([-0.8, 0, -0.5], [-0.9, -0.1, 0.5], [-0.8, 0, -0.5], [-0.9, 0.2, 0])], jaw: 0.15 + 0.35 * a + 0.2 * b, foot: { L: [0.27, 0, 0.12], R: [-0.27, 0, 0.0], tL: 0.35 * a, tR: 0.35 * a },
    });
  }],
  Hit_Chest: [0.5, (t, B) => {
    const k = exp(-7 * t) * sin(Math.min(1, t * 22) * Math.PI * 0.5), q = clank(t, 52, 9);
    BIG.stand(B, { y: 0.975 - 0.05 * k, lean: 0.12 - 0.34 * k, z: -0.1 * k, turn: 0.3 * k, head: [0.1 * k + 0.1 * q, 0.35 * k, 0.12 * q], jaw: 0.1 + 0.4 * k });
    B.rot('chest', 0.06 - 0.22 * k + 0.05 * q, 0.35 * k, 0.1 * q).arm('L', [0.24 + 0.18 * k, -0.5 + 0.18 * k, 0.26 - 0.2 * k], [0.85, 0, -0.5], [0.3 * k, -0.85, 0.5], [1, 0.1, -0.2]).grip('L', -0.2 - 0.8 * k);
    BIG.aimGun(B, 0.25 - 0.5 * k, 3 * q, -0.4 * k);
  }],
  // la amenaza: planta un pie, saca el pecho, los tubos del cañón a toda velocidad y la garra chasqueando
  Amenaza: [1.7, (t, B) => {
    const k = servo(t, 0, 0, 0.22, 1, 1.35, 1, 1.62, 0), st = servo(t, 0.02, 0, 0.2, 1, 0.32, 0), q = clank(t - 0.32, 36, 8) * (t > 0.32 ? 1 : 0), tr = 0.012 * k * sin(t * 70);
    B.hips(-0.05 * st, 0.975 + 0.03 * k - 0.05 * q, 0, 0.12 - 0.2 * k + 0.02 * q, 0, 0.05 * st).rot('spine', 0.05 - 0.1 * k + tr, 0, 0).rot('chest', 0.06 - 0.24 * k + 0.05 * q + tr, 0, tr * 2).rot('head', -0.2 + 0.34 * k - 0.05 * q, 0.1 * sin(t * 8) * k, tr * 3).rot('jaw', 0.1 + 0.5 * k + 0.06 * sin(t * 40) * k);
    B.leg('L', [0.26, 0.2 * st, 0.12 + 0.06 * st]).leg('R', [-0.24, 0, -0.08]);
    B.arm('L', lerp([0.24, -0.5, 0.26], [0.52, -0.08, 0.22], k), [0.7, -0.6, -0.4], lerp([0.05, -0.85, 0.5], [0.45, 0.85, 0.35], k), [0.7, -0.1, -0.6]).grip('L', k > 0.6 ? -0.2 - 0.8 * Math.sign(sin(t * 21)) * 0.9 : -0.2);
    B.point('R', lerp([0.12, -0.52, 0.8], [-0.62, 0.42, 0.62], k), 0.7).rot('gunR', 0, 26 * Math.max(0, t - 0.15) * soft((t - 0.15) * 3) * (t < 1.35 ? 1 : 1), 0);
  }],
  // la muerte: un latigazo, los brazos caen, las rodillas se doblan y se viene abajo de bruces, con dos rebotes
  Death01: [2.1, (t, B) => {
    const s = clamp(1 - t / 0.35) * sin(t * 80) * 0.06, kn = soft((t - 0.15) / 0.5), fall = clamp((t - 0.55) / 0.5) ** 2.1, q = clank(t - 1.05, 26, 7) * (t > 1.05 ? 1 : 0), dn = clamp((t - 0.2) / 0.4);
    const y = mix(mix(0.975, 0.64, kn), 0.26 + 0.035 * Math.abs(q), fall), a = mix(0.12 + 0.12 * kn, Math.PI / 2 - 0.1, fall) - 0.05 * q;
    B.low = 0.13;
    B.hips(0, y, 0.18 * kn + 0.24 * fall, a, 0.08 * fall, s).rot('spine', 0.1 * kn * (1 - fall), 0, s).rot('chest', 0.12 * kn * (1 - fall) - 0.02, 0.05 * fall, s).rot('head', mix(0.35 * kn, -0.62, fall) + 0.06 * q, 0.35 * fall, 0.1 * fall).rot('jaw', 0.12 + 0.4 * kn * (1 - fall));
    // (de rodillas: las rodillas al suelo, los pies atrás; luego, estirado)
    for (const [d, x] of [['L', 0.24], ['R', -0.24]]) {
      const W = B.world('th' + d).p, foot = [x, mix(0, 0.13, fall), mix(d === 'L' ? 0.1 : -0.08, mix(-0.46, W.z - 0.9, fall), kn)];
      B.leg(d, foot, { tip: mix(0, 1.25, kn) + 0.1 * fall, out: 0.12 + 0.2 * fall });
    }
    B.arm('L', lerp(lerp([0.24, -0.5, 0.26], [0.16, -0.68, 0.05], dn), [0.3, 0.42, 0.2 + 0.02 * q], fall), lerp([0.75, -0.1, -0.7], [1, 0.1, -0.1], fall), lerp([0.05, -0.85, 0.5], [0.2, 0.95, 0.02], fall), [0.1, 0.05, -1]).grip('L', mix(-0.2, 0.35, dn));
    B.point('R', lerp(lerp([0.12, -0.5, 0.8], [-0.06, -1, 0.06], dn), [-0.62, -0.72 + 0.5 * fall, -0.12], fall), mix(0.75, 0.12, dn), [0, 0, 1]).rot('gunR', 0, 6 * (1 - exp(-1.6 * t)), 0);
  }],
  // el baile del robot: a golpes, dos por vuelta, con la garra y el cañón en ángulo recto
  Dance_Loop: [1, (t, B) => {
    const P = (a, b) => servo(t, 0.0, a, 0.11, b, 0.5, b, 0.61, a), x = P(-1, 1), hop = 0.05 * sin(Math.PI * ((t * 2) % 1)) ** 0.7;
    B.hips(0.07 * x, 0.94 + hop * 0.6, 0, 0.06, 0.12 * x, -0.06 * x).rot('spine', 0, 0.1 * x, 0.05 * x).rot('chest', 0.05, 0.16 * x, 0.08 * x).rot('head', -0.05 + 0.12 * (hop * 20 - 0.5) * 0.4, -0.5 * x, 0.1 * x).rot('jaw', 0.1 + hop * 6);
    B.leg('L', [0.27, x < 0 ? 0 : 0, 0.05], { tip: 0.25 * clamp(-x) }).leg('R', [-0.27, 0, 0.0], { tip: 0.25 * clamp(x) });
    B.arm('L', lerp([0.34, -0.3, 0.36], [0.36, 0.02, 0.3], (x + 1) / 2), [0.9, -0.4, -0.3], lerp([0.05, -0.9, 0.35], [0.05, 0.95, 0.2], (x + 1) / 2), [0.8, 0, -0.5]).grip('L', x * 0.8 - 0.2);
    B.point('R', lerp([-0.3, 0.75, 0.45], [-0.2, -0.75, 0.5], (x + 1) / 2), 0.9, [0.5, -1, 0.2]).rot('gunR', 0, (TAU / 6) * (P(0, 1) + (t >= 0.5 ? 0 : 0)), 0);
  }],
  // el quiebro: agachado y de medio lado, dos zancadas a toda prisa con el hombro por delante
  Roll: [0.9, (t, B) => {
    const k = Math.min(soft(t / 0.14), soft((0.9 - t) / 0.2)), u = t / 0.45, l = step(u, 0.4, 0.9, 0.2), r = step(u + 0.5, 0.4, 0.9, 0.2), hit = clank(((u * 2) % 1) * 0.225, 40, 12);
    B.hips(0, mix(0.975, 0.78, k) - 0.03 * hit * k, 0, 0.12 + 0.5 * k, 0.25 * k, 0).rot('spine', 0.05 + 0.1 * k, 0.1 * k, 0).rot('chest', 0.06 + 0.12 * k, 0.2 * k, 0.05 * hit * k).rot('head', -0.2 - 0.55 * k, -0.4 * k, 0).rot('jaw', 0.2);
    B.leg('L', [0.22, l.y * k, mix(0.1, l.z, k)], { tip: l.tip * k }).leg('R', [-0.22, r.y * k, mix(-0.08, r.z, k)], { tip: r.tip * k });
    B.arm('L', lerp([0.24, -0.5, 0.26], [0.1, -0.25, 0.46], k), [0.9, 0.2, -0.3], [-0.3, 0.1, 0.9], [0.9, 0.4, 0]).grip('L', 0.4 * k);
    BIG.aimGun(B, 0.25 - 0.6 * k, hit * k, -0.35 * k);
  }],
  // ---- los lanzadores de Arcos (src/modes/arcs/throwers.ts): caen del cielo con la garra ya en el puño del arma, que llevan a la espalda;
  // se clavan, la desenvainan por encima del hombro, la alzan un momento de plano hacia ti (visto de frente, el robot la tapaba hasta que
  // la soltaba: así se ve cuál es), cogen impulso con todo el cuerpo y la lanzan a los `THROW` s de caer. Cada arma, de una forma: el
  // machete, por encima del hombro, como un hacha; el sable, de revés, a la altura del pecho; el ancla, agachado y a ras de suelo. En los
  // tres el filo va por delante, y el arma sale de la garra girando ya en su plano.
  /** El arma a la espalda (en lo del pecho): el puño asoma por el hombro y la hoja baja en diagonal hacia la otra cadera. */
  stow: { espada: { g: [0.33, 0.66, -0.45], q: weapon(-2.9, 0.24) }, ancla: { g: [0.3, 0.6, -0.4], q: weapon(-3.05, 0.3, -1.5) } },
  carry(B, how, elbow = [0.35, 0.75, 0.6]) {
    const C = B.world('chest'), S = big.stow[how];
    return B.wield(V(S.g).applyQuaternion(C.q).add(C.p), C.q.clone().multiply(S.q), how, elbow).grip('L', 0.45);
  },
  /** Un lanzamiento: el cuerpo por sus claves (`P`) y el arma por las suyas: el puño, desde el hombro (`g`), el giro (`a`), el plano (`lay`). */
  hurl(t, B, how, P) {
    const v = (k, d = 0) => (P[k] ? keys(t, P[k]) : d), q = clank(t, 30, 9), S = big.stow[how], out = t > THROW ? t - THROW : 0, [x, y, z] = keys(t, P.hip), k = clank(out, 40, 12) * (out > 0 ? 1 : 0);
    B.hips(x, y - 0.035 * q, z, v('rx') + 0.03 * q, v('ry'), v('rz')).rot('spine', 0.4 * v('cx'), 0.4 * v('cy'), 0.4 * v('cz')).rot('chest', 0.6 * v('cx') + 0.03 * q + 0.02 * k, 0.6 * v('cy'), 0.6 * v('cz')).rot('jaw', 0.15 + v('jaw')).look(0, v('nod'), v('tip'), 1.5);
    B.leg('L', keys(t, P.L), { tip: v('tL'), out: 0.25, knee: 0.2 }).leg('R', keys(t, P.R), { tip: v('tR') });
    // (el arma, de la espalda —va con el pecho— a su camino, que se cuenta desde el hombro)
    const C = B.world('chest'), sh = B.world('shL').p, G = V(keys(t, P.g, true)).add(sh).max(new Vector3(-9, how === 'ancla' ? 0.3 : 0, -9)), Q = weapon(keys(t, P.a), v('lay'), v('roll')), w = soft((t - 0.04) / 0.16), G0 = V(S.g).applyQuaternion(C.q).add(C.p), Q0 = C.q.clone().multiply(S.q);
    B.wield(G0.lerp(G, w), Q0.slerp(Q, w), how, keys(t, P.elbow)).grip('L', t < THROW - 0.015 ? 0.45 : mix(0.45, -0.9, soft((t - THROW + 0.015) / 0.07)));
    B.point('R', keys(t, P.gun), v('bend', 0.4)).rot('gunR', 0, 14 * soft(t / 0.9), 0);
  },
  // el machete: la alza por encima de la cabeza, la deja caer atrás y la lanza por encima del hombro, como un hacha
  lanzar_rueda: [1.34, (t, B) => big.hurl(t, B, 'espada', {
    hip: [[0, [0, 0.66, -0.02]], [0.08, [0, 0.55, -0.03]], [0.34, [0.02, 0.97, -0.02]], [0.46, [0.03, 0.97, -0.05]], [0.69, [0.05, 0.9, -0.2]], [0.87, [0, 0.9, 0.04]], [THROW, [-0.03, 0.87, 0.16]], [1.14, [-0.05, 0.8, 0.24]], [1.34, [-0.04, 0.78, 0.22]]],
    rx: [[0, 0.36], [0.08, 0.46], [0.34, -0.02], [0.46, -0.05], [0.68, -0.14], [0.84, 0], [THROW, 0.18], [1.14, 0.44], [1.34, 0.42]], ry: [[0, 0], [0.2, 0.02], [0.4, 0.04], [0.68, 0.46], [0.84, 0.2], [THROW, -0.1], [1.16, -0.42], [1.34, -0.4]], rz: [[0, 0], [0.44, 0.03], [0.7, -0.06], [THROW, 0.06], [1.34, 0]],
    cx: [[0, 0.45], [0.08, 0.56], [0.32, -0.12], [0.46, -0.18], [0.67, -0.42], [0.84, -0.22], [THROW, 0.18], [1.14, 0.7], [1.34, 0.62]], cy: [[0, 0], [0.4, 0.04], [0.68, 0.5], [0.84, 0.3], [THROW, -0.15], [1.16, -0.6], [1.34, -0.55]], cz: [[0, 0], [0.42, 0.05], [0.7, -0.12], [THROW, 0.2], [1.34, 0.05]],
    jaw: [[0, 0.3], [0.2, 0.05], [0.4, 0.5], [0.52, 0.45], [0.7, 0.15], [THROW, 0.55], [1.34, 0.25]],
    L: [[0, [0.28, 0, -0.28]], [1.34, [0.28, 0, -0.26]]], tL: [[0, 0.75], [0.08, 0.85], [0.34, 0.2], [0.7, 0], [0.88, 0.35], [THROW, 0.7], [1.34, 0.95]],
    R: [[0, [-0.27, 0, 0.26]], [0.48, [-0.27, 0, 0.26]], [0.66, [-0.22, 0.2, 0.24]], [0.84, [-0.27, 0, 0.56]], [1.34, [-0.27, 0, 0.56]]], tR: [[0.48, 0], [0.62, 0.35], [0.76, -0.3], [0.86, 0]],
    g: [[0.04, [0, 0.34, -0.36]], [0.2, [0.04, 0.72, -0.16]], [0.34, [0.12, 0.74, 0.12]], [0.47, [0.13, 0.76, 0.1]], [0.67, [0.12, 0.44, -0.38]], [0.8, [0.14, 0.62, -0.12]], [0.89, [0.1, 0.76, 0.24]], [THROW, [0.04, 0.64, 0.58], [-0.6, -2, 3.2]], [1.1, [-0.18, 0, 0.72]], [1.34, [-0.42, -0.6, 0.3]]],
    a: [[0.04, -2.9], [0.2, -2.7], [0.34, -0.2], [0.47, -0.05], [0.68, -1.95], [0.82, -1.75, 4], [THROW, -0.65, 12], [1.12, 0.7], [1.34, 1.2]], lay: [[0.04, 0.15], [0.2, 0.25], [0.36, 0.2], [0.48, 0.22], [0.67, 0.5], [0.84, 0.28], [THROW, 0], [1.34, -0.4]], roll: [[0.04, 0], [0.2, 0], [0.36, -1.1], [0.48, -1.1], [0.64, 0], [1.34, 0]],
    elbow: [[0, [0.35, 0.75, 0.6]], [0.34, [0.8, 0.1, 0.3]], [0.48, [0.8, 0.1, 0.3]], [0.67, [0.75, 0.3, 0.45]], [THROW, [0.9, 0.1, -0.2]], [1.34, [0.8, 0.5, 0.2]]],
    gun: [[0, [-0.85, -0.35, -0.3]], [0.08, [-0.8, -0.5, -0.3]], [0.34, [-0.75, -0.4, 0.5]], [0.48, [-0.65, -0.3, 0.7]], [0.7, [-0.15, 0.12, 1]], [0.86, [-0.4, -0.2, 0.9]], [THROW, [-0.65, -0.6, 0.1]], [1.16, [-0.6, -0.5, -0.65]], [1.34, [-0.6, -0.55, -0.6]]],
  })],
  // el sable: en alto y hacia fuera, lo tumba, lo recoge atrás y lo lanza de revés, a la altura del pecho, con todo el tronco
  lanzar_helice: [1.34, (t, B) => big.hurl(t, B, 'espada', {
    hip: [[0, [0, 0.66, -0.02]], [0.08, [0, 0.55, -0.03]], [0.34, [0.02, 0.96, -0.02]], [0.46, [0.03, 0.95, -0.05]], [0.72, [0.09, 0.8, -0.18]], [0.88, [0.02, 0.8, 0.02]], [THROW, [-0.05, 0.8, 0.14]], [1.14, [-0.09, 0.79, 0.2]], [1.34, [-0.08, 0.8, 0.18]]],
    rx: [[0, 0.36], [0.08, 0.46], [0.34, -0.02], [0.46, -0.03], [0.72, 0.06], [THROW, 0.16], [1.34, 0.2]], ry: [[0, 0], [0.2, 0.02], [0.42, 0.05], [0.67, 0.58], [0.84, 0.26], [THROW, -0.12], [1.18, -0.62], [1.34, -0.62]], rz: [[0, 0], [0.44, 0.03], [0.72, -0.1], [THROW, -0.04], [1.34, 0]],
    cx: [[0, 0.45], [0.08, 0.56], [0.32, -0.1], [0.46, -0.14], [0.72, 0.05], [THROW, 0.14], [1.34, 0.24]], cy: [[0, 0], [0.42, 0.06], [0.67, 0.62], [0.84, 0.4], [THROW, -0.14], [1.18, -0.85], [1.34, -0.85]], cz: [[0, 0], [0.42, 0.04], [0.72, -0.16], [THROW, -0.1], [1.34, 0.05]],
    jaw: [[0, 0.3], [0.2, 0.05], [0.4, 0.5], [0.52, 0.45], [0.7, 0.15], [THROW, 0.55], [1.34, 0.25]],
    L: [[0, [0.3, 0, -0.28]], [1.34, [0.3, 0, -0.26]]], tL: [[0, 0.75], [0.08, 0.85], [0.34, 0.2], [0.7, 0], [0.88, 0.3], [THROW, 0.6], [1.34, 0.9]],
    R: [[0, [-0.27, 0, 0.26]], [0.48, [-0.27, 0, 0.26]], [0.66, [-0.24, 0.13, 0.3]], [0.84, [-0.3, 0, 0.54]], [1.34, [-0.3, 0, 0.54]]], tR: [[0.48, 0], [0.62, 0.3], [0.76, -0.25], [0.86, 0]],
    g: [[0.04, [0, 0.34, -0.36]], [0.2, [0.06, 0.72, -0.16]], [0.34, [0.24, 0.68, 0.12]], [0.46, [0.32, 0.62, 0.1]], [0.57, [0.56, 0.34, -0.16]], [0.68, [0.5, 0.08, -0.42]], [0.8, [0.8, 0.02, 0.02]], [0.9, [0.7, 0.01, 0.46]], [THROW, [0.42, 0, 0.75], [-3.8, 0, 2.6]], [1.1, [-0.16, 0, 0.76]], [1.34, [-0.55, 0.02, 0.3]]],
    a: [[0.04, -2.9], [0.13, -2.72], [0.2, -2.25], [0.34, -0.25], [0.46, -0.12], [0.57, -0.75], [0.69, -2], [0.82, -1.8, 4], [THROW, -0.65, 12], [1.12, 0.7], [1.34, 1.3]], lay: [[0.04, 0.15], [0.2, 0.25], [0.36, 0.45], [0.46, 0.6], [0.57, 1.2], [0.68, 1.5], [THROW, 1.5708], [1.34, 1.5]], roll: [[0.04, 0], [0.2, 0], [0.36, -1.1], [0.46, -1.1], [0.6, 0], [1.34, 0]],
    elbow: [[0, [0.35, 0.75, 0.6]], [0.34, [0.8, -0.1, 0.4]], [0.46, [0.7, -0.3, 0.5]], [0.67, [0.45, -0.45, 0.75]], [0.88, [0.4, -0.5, 0.75]], [THROW, [0.3, -0.9, 0.1]], [1.34, [0.5, -0.8, 0.3]]],
    gun: [[0, [-0.85, -0.35, -0.3]], [0.08, [-0.8, -0.5, -0.3]], [0.34, [-0.75, -0.4, 0.5]], [0.48, [-0.55, -0.35, 0.75]], [0.72, [0.12, -0.05, 1]], [0.88, [-0.45, -0.15, 0.85]], [THROW, [-0.95, -0.25, 0.1]], [1.16, [-0.65, -0.3, -0.7]], [1.34, [-0.65, -0.35, -0.65]]],
  })],
  // el ancla: la levanta en vilo, la deja caer a un lado y atrás, agachándose, y la lanza a ras de suelo, como una piedra al agua
  lanzar_rasante: [1.34, (t, B) => big.hurl(t, B, 'ancla', {
    hip: [[0, [0, 0.66, -0.02]], [0.08, [0, 0.55, -0.03]], [0.35, [0.02, 0.93, -0.02]], [0.46, [0.03, 0.9, -0.05]], [0.72, [0.1, 0.62, -0.16]], [0.88, [0.06, 0.56, 0]], [THROW, [0, 0.55, 0.1]], [1.14, [-0.05, 0.56, 0.17]], [1.34, [-0.04, 0.6, 0.16]]],
    rx: [[0, 0.36], [0.08, 0.46], [0.35, 0], [0.46, 0.02], [0.72, 0.36], [THROW, 0.44], [1.34, 0.4]], ry: [[0, 0], [0.2, 0.02], [0.42, 0.05], [0.67, 0.52], [0.84, 0.26], [THROW, -0.08], [1.18, -0.5], [1.34, -0.5]], rz: [[0, 0], [0.44, 0.02], [0.72, -0.22], [THROW, -0.24], [1.34, -0.08]],
    cx: [[0, 0.45], [0.08, 0.56], [0.34, -0.1], [0.46, -0.08], [0.72, 0.3], [THROW, 0.42], [1.34, 0.42]], cy: [[0, 0], [0.42, 0.06], [0.67, 0.52], [0.84, 0.36], [THROW, -0.1], [1.18, -0.65], [1.34, -0.65]], cz: [[0, 0], [0.42, 0.04], [0.72, -0.3], [THROW, -0.34], [1.34, -0.1]],
    jaw: [[0, 0.3], [0.2, 0.05], [0.4, 0.5], [0.52, 0.45], [0.7, 0.15], [THROW, 0.55], [1.34, 0.25]],
    L: [[0, [0.3, 0, -0.28]], [1.34, [0.3, 0, -0.26]]], tL: [[0, 0.75], [0.08, 0.85], [0.35, 0.2], [0.7, 0.1], [0.88, 0.5], [THROW, 0.8], [1.34, 0.95]],
    R: [[0, [-0.27, 0, 0.26]], [0.46, [-0.27, 0, 0.26]], [0.64, [-0.28, 0.1, 0.36]], [0.8, [-0.32, 0, 0.56]], [1.34, [-0.32, 0, 0.56]]], tR: [[0.46, 0], [0.6, 0.3], [0.74, -0.2], [0.82, 0]],
    g: [[0.04, [0, 0.28, -0.36]], [0.2, [0.12, 0.66, -0.14]], [0.35, [0.26, 0.66, 0.12]], [0.45, [0.34, 0.62, 0.08]], [0.56, [0.66, 0.22, -0.14]], [0.68, [0.48, -0.38, -0.44]], [0.8, [0.68, -0.5, -0.02]], [0.9, [0.62, -0.46, 0.4]], [THROW, [0.42, -0.42, 0.66], [-3, 0, 2.6]], [1.1, [-0.12, -0.3, 0.74]], [1.34, [-0.5, -0.1, 0.4]]],
    a: [[0.04, -2.95], [0.2, -2.5], [0.35, -0.3], [0.45, -0.2], [0.56, -0.9], [0.69, -2.1], [0.82, -1.8, 4], [THROW, -0.65, 11], [1.12, 0.6], [1.34, 1.2]], lay: [[0.04, 0.2], [0.2, 0.4], [0.36, 0.5], [0.45, 0.65], [0.56, 1.2], [0.68, 1.5], [0.84, 1.5708], [THROW, 1.5708], [1.34, 1.5]], roll: [[0.04, -1.5], [0.45, -1.5], [0.62, 0], [1.34, 0]],
    elbow: [[0, [0.35, 0.75, 0.6]], [0.35, [0.8, 0, 0.4]], [0.46, [0.8, 0, 0.3]], [0.72, [0.7, 0.4, -0.5]], [THROW, [0.8, 0.5, -0.4]], [1.34, [0.6, 0.6, 0.3]]],
    gun: [[0, [-0.85, -0.35, -0.3]], [0.08, [-0.8, -0.5, -0.3]], [0.35, [-0.75, -0.4, 0.5]], [0.48, [-0.55, -0.3, 0.75]], [0.72, [0.05, 0.0, 1]], [0.88, [-0.5, 0.05, 0.8]], [THROW, [-0.95, 0.25, 0.1]], [1.16, [-0.7, 0.3, -0.6]], [1.34, [-0.7, 0.2, -0.6]]],
  })],
  // cayendo del cielo, agachado para saltar y saltando (posturas quietas: las mezcla src/modes/arcs/throwers.ts)
  caer: [0, (t, B) => big.drop(B, 'espada')],
  caer_ancla: [0, (t, B) => big.drop(B, 'ancla')],
  drop(B, how) {
    B.hips(0, 1.06, 0, 0.12, 0, 0).rot('spine', 0.1).rot('chest', 0.08).rot('head', 0.25).rot('jaw', 0.4).leg('L', [0.24, 0.12, -0.2], { tip: 0.7 }).leg('R', [-0.24, 0.36, 0.26], { tip: 0.5 });
    big.carry(B, how).point('R', [-0.95, 0.2, 0.12], 0.35);
  },
  agacharse: [0, (t, B) => {
    B.hips(0, 0.64, -0.02, 0.45, 0, 0).rot('spine', 0.25).rot('chest', 0.15).rot('head', -0.8).rot('jaw', 0.2).leg('L', [0.23, 0, 0.06]).leg('R', [-0.23, 0, 0.0]);
    B.arm('L', [0.26, -0.3, -0.52], [0.7, 0.5, -0.4], [0.1, -0.5, -0.85], [0.5, 0.8, 0]).grip('L', -0.4).arm('R', [-0.26, -0.3, -0.56], [-0.7, 0.5, -0.4]);
  }],
  saltar: [0, (t, B) => {
    B.hips(0, 1.06, 0, -0.05, 0, 0).rot('spine', -0.08).rot('chest', -0.1).rot('head', -0.45).rot('jaw', 0.45).leg('L', [0.2, 0.34, 0.2], { tip: 0.7 }).leg('R', [-0.2, 0.02, -0.14], { tip: 1 });
    B.arm('L', [0.32, -0.6, -0.22], [0.8, 0, -0.6], [0.2, -0.95, -0.2], [0.9, 0, -0.3]).grip('L', -0.6).point('R', [-0.4, -0.9, -0.3], 0.2, [0, 0, 1]);
  }],
};

// ---------------------------------------------------------------- el Segador

const LOW = 0.86;
const thin = {
  /** Al acecho: agazapado sobre sus patas de ave, el tronco echado adelante, la cabeza en alto y las garras abiertas a los lados. */
  stalk(B, { y = LOW, lean = 0.42, x = 0, z = 0, turn = 0, tilt = 0, head = [0, 0, 0], jaw = 0.12, L = [0.2, 0, 0.16], R = [-0.2, 0, -0.12], tL = 0, tR = 0, up = 0 } = {}) {
    B.hips(x, y, z - 0.06, lean, turn, tilt).rot('spine', 0.14 - up * 0.3).rot('chest', 0.1 - up * 0.3).rot('neck', -0.38 + up * 0.25).rot('head', -lean * 0.62 - 0.02 + head[0], head[1], head[2]).rot('jaw', jaw).leg('L', L, { tip: tL }).leg('R', R, { tip: tR });
  },
  hand(B, d, h, elbow = [0.7, 0.25, -0.65], point = [0.12, -0.55, 0.85], back = [0.65, 0.65, 0], grip = -0.35) {
    const s = d === 'L' ? 1 : -1, f = ([x, y, z]) => [x * s, y, z];
    B.arm(d, f(h), f(elbow), f(point), f(back)).grip(d, grip);
  },
  tail(B, a, b = 0) {
    B.rot('Tail1', 0.35 + a * 0.6, b * 0.5, 0).rot('Tail2', 0.3 + a, b, 0).rot('Tail3', 0.35 + a, b * 1.3, 0);
  },
  Idle_Loop: [2.4, (t, B) => {
    // (la cabeza, a tirones, como un pájaro; las garras tamborilean de una en una)
    const br = sin((t / 2.4) * TAU), hy = servo(t, 0.2, 0, 0.27, 0.42, 0.75, 0.42, 0.81, 0.1, 1.15, 0.1, 1.22, -0.4, 1.8, -0.4, 1.87, 0), hz = servo(t, 0.45, 0, 0.51, 0.38, 0.95, 0.38, 1.0, -0.25, 1.6, -0.25, 1.66, 0);
    thin.stalk(B, { y: LOW + 0.014 * br, tilt: 0.03 * br, x: 0.02 * br, head: [0, hy, hz], jaw: 0.1 + 0.09 * Math.max(0, sin(t * 38)) * (t > 1.25 && t < 1.75 ? 1 : 0) });
    const tap = (o) => [0, 1, 2, 3].map((i) => -0.35 + 0.75 * Math.max(0, sin(clamp((t - o - i * 0.09) / 0.2) * Math.PI)));
    thin.hand(B, 'L', [0.2, -0.34 + 0.015 * br, 0.36], undefined, undefined, undefined, tap(0.5));
    thin.hand(B, 'R', [0.24, -0.4 - 0.015 * br, 0.28], undefined, undefined, undefined, tap(1.7));
    thin.tail(B, 0.08 * br, 0.3 * sin((t / 2.4) * TAU + 1));
  }],
  Walk_Loop: [1.0, (t, B) => {
    // (a pasos de garza: el pie sube alto, se para un instante y se clava; la cabeza no se mueve del sitio)
    const u = t, l = step(u, 0.6, 0.72, 0.2, 0.9), r = step(u + 0.5, 0.6, 0.72, 0.2, 0.9), w = cos((u - 0.3) * TAU), tw = sin((u - 0.05) * TAU), f = (u * 2) % 1, q = clank(f * 0.5, 44, 14);
    thin.stalk(B, { y: LOW + 0.012 - 0.02 * q, x: 0.05 * w, tilt: -0.05 * w, turn: -0.18 * tw, L: [0.13, l.y, l.z + 0.05], R: [-0.13, r.y, r.z + 0.05], tL: l.tip, tR: r.tip, head: [0.02 * q, 0.02 * tw, 0.06 * w] });
    B.rot('spine', 0.14, 0.1 * tw, 0).rot('chest', 0.1, 0.24 * tw, 0.03 * w).rot('neck', -0.38, -0.12 * tw, 0);
    thin.hand(B, 'L', [0.2, -0.36, 0.34 - 0.14 * tw], undefined, undefined, undefined, -0.5 + 0.3 * q);
    thin.hand(B, 'R', [0.2, -0.36, 0.34 + 0.14 * tw], undefined, undefined, undefined, -0.5 - 0.3 * q);
    thin.tail(B, 0.1 * q, -0.4 * tw);
  }],
  Jog_Fwd_Loop: [0.56, (t, B) => {
    // (la carrera: el tronco casi tumbado, zancadas de velocirráptor y los brazos atrás, abiertos, listos para el tajo)
    const u = t / 0.56, l = step(u, 0.36, 0.72, 0.3, 1.1), r = step(u + 0.5, 0.36, 0.72, 0.3, 1.1), tw = sin((u + 0.02) * TAU), f = (u * 2) % 1, hop = sin(Math.PI * f), w = cos((u - 0.18) * TAU);
    thin.stalk(B, { y: LOW - 0.04 + 0.06 * hop, lean: 0.82, x: 0.02 * w, turn: -0.16 * tw, tilt: -0.04 * w, L: [0.11, l.y + 0.0, l.z + 0.12], R: [-0.11, r.y + 0.0, r.z + 0.12], tL: l.tip, tR: r.tip, head: [-0.12, 0, 0.05 * w], jaw: 0.4 });
    B.rot('spine', 0.1, 0.1 * tw, 0).rot('chest', 0.06, 0.2 * tw, 0).rot('neck', -0.42, -0.1 * tw, 0);
    thin.hand(B, 'L', [0.34, -0.2 + 0.05 * tw, -0.38 - 0.12 * tw], [0.8, 0.5, 0.2], [0.35, -0.1, -0.95], [0.6, 0.75, 0], -0.9);
    thin.hand(B, 'R', [0.34, -0.2 - 0.05 * tw, -0.38 + 0.12 * tw], [0.8, 0.5, 0.2], [0.35, -0.1, -0.95], [0.6, 0.75, 0], -0.9);
    thin.tail(B, -0.25 + 0.15 * hop, -0.3 * tw);
  }],
  /** Un tajo con el brazo `d`: de arriba y fuera, cruzando por delante, hasta abajo y dentro. */
  slash(t, B, d) {
    const k = servo(t, 0, 0, 0.28, -1, 0.43, -1.08, 0.55, 1, 0.76, 1.04, 1.06, 0), a = clamp(-k), b = clamp(k), s = d === 'L' ? 1 : -1, o = d === 'L' ? 'R' : 'L', tr = 0.02 * a * sin(t * 95), w = arc(k, t > 0.43 && t < 0.55);
    const feet = d === 'L' ? { L: [0.2, 0, 0.16 + 0.06 * a], R: [-0.2, 0.0, -0.12 + 0.24 * b], tL: 0.4 * b } : { L: [0.2, 0.0, 0.16 + 0.1 * b], R: [-0.2, 0, -0.12], tR: 0.6 * b };
    thin.stalk(B, { y: LOW - 0.06 * a - 0.02 * b, z: -0.1 * a + 0.2 * b, lean: 0.42 - 0.14 * a + 0.24 * b, turn: s * (0.42 * a - 0.5 * b), jaw: 0.12 + 0.35 * a + 0.4 * b, ...feet });
    B.rot('spine', 0.14 - 0.1 * a, s * (0.2 * a - 0.26 * b), 0).rot('chest', 0.1 - 0.16 * a + 0.1 * b, s * (0.42 * a - 0.55 * b), s * 0.12 * a).look(s * (0.12 * a - 0.1 * b), 0.02 - 0.1 * b, s * (0.28 * a - 0.16 * b));
    thin.hand(B, d, w([0.2, -0.34, 0.36], [0.36, 0.44 + tr, -0.1], [-0.32, -0.32, 0.5], [0.75, 0.45, 0.85]), w([0.75, 0.3, -0.5], [0.75, 0.3, -0.5], [0.9, 0.1, 0.1], [0.9, 0.3, -0.2]), w([0.12, -0.55, 0.85], [0.2, 0.8, 0.6], [-0.6, -0.6, 0.55], [0.5, 0.5, 1.2]), w([0.65, 0.65, 0], [0.8, 0.3, -0.5], [0.75, 0.55, 0.3], [0.9, 0.5, -0.2]), mix(-0.35, -1, a) + 0.25 * b);
    thin.hand(B, o, lerp(lerp([0.24, -0.4, 0.28], [0.22, -0.2, 0.44], a), [0.4, -0.16, -0.24], b), [0.75, 0.3, -0.5], lerp([0.12, -0.55, 0.85], [0.4, -0.1, -0.7], b), [0.65, 0.65, 0], -0.6);
    thin.tail(B, -0.3 * a + 0.35 * b, s * (-0.6 * a + 0.7 * b));
  },
  Golpe: [1.1, (t, B) => thin.slash(t, B, 'R')],
  Golpe2: [1.1, (t, B) => thin.slash(t, B, 'L')],
  // el salto con las dos garras: se encoge, salta y las clava juntas de arriba abajo
  Mazazo: [1.2, (t, B) => {
    const k = servo(t, 0, 0, 0.28, -1, 0.42, -1.05, 0.56, 1, 0.8, 1, 1.15, 0), a = clamp(-k), b = clamp(k), air = sin(clamp((t - 0.36) / 0.2) * Math.PI) * 0.3, q = clank(t - 0.56, 42, 11) * (t > 0.56 ? 1 : 0), w = arc(k, t > 0.42 && t < 0.56);
    thin.stalk(B, { y: LOW - 0.16 * a + air - 0.12 * b - 0.03 * q, z: -0.1 * a + 0.18 * b, lean: 0.42 - 0.3 * a + 0.42 * b, head: [0.1 * a - 0.3 * b, 0, 0], jaw: 0.12 + 0.5 * a + 0.35 * b, L: [0.22, air * 0.75, 0.16 + 0.08 * b], R: [-0.22, air * 0.75, -0.12 + 0.24 * b], tL: air * 2.4, tR: air * 2.4, up: a });
    B.look(0, 0.12 * a - 0.18 * b, 0.1 * sin(t * 30) * a);
    for (const d of ['L', 'R']) thin.hand(B, d, w([0.22, -0.36, 0.32], [0.3, 0.56, -0.02], [-0.03, -0.2, 0.54], [0.25, 0.65, 0.95]), w([0.8, 0.2, -0.5], [0.9, 0.1, 0.2], [0.8, 0.2, -0.5], [0.9, 0.2, 0]), w([0.12, -0.55, 0.85], [0.1, 0.85, -0.2], [-0.1, -0.85, 0.55], [0, 0.5, 1.2]), w([0.65, 0.65, 0], [0.35, 0.1, -0.9], [0.3, 0.5, 0.75], [0.3, 1, -0.2]), mix(-0.35, -1, a) + 0.5 * b);
    thin.tail(B, -0.5 * a + 0.5 * b);
  }],
  Hit_Chest: [0.45, (t, B) => {
    const k = exp(-7.5 * t) * sin(Math.min(1, t * 24) * Math.PI * 0.5), q = clank(t, 60, 8);
    thin.stalk(B, { y: LOW + 0.03 * k, z: -0.12 * k, lean: 0.42 - 0.5 * k, turn: 0.34 * k, head: [0.35 * k + 0.08 * q, 0.5 * k, 0.3 * q], jaw: 0.12 + 0.5 * k });
    thin.hand(B, 'L', lerp([0.2, -0.34, 0.36], [0.5, 0.0, 0.1], k), undefined, undefined, undefined, -0.35 - 0.6 * k);
    thin.hand(B, 'R', lerp([0.24, -0.4, 0.28], [0.52, -0.05, -0.05], k), undefined, undefined, undefined, -0.35 - 0.6 * k);
    thin.tail(B, 0.5 * k, 0.4 * q);
  }],
  // la amenaza: se yergue, abre los brazos en cruz, la mandíbula de par en par, y se agacha de golpe hacia ti, chasqueando
  Amenaza: [1.6, (t, B) => {
    const k = servo(t, 0, 0, 0.2, 1, 0.8, 1, 0.95, -0.5, 1.3, -0.5, 1.52, 0), a = clamp(k), b = clamp(-2 * k), tr = 0.018 * sin(t * 78) * a;
    thin.stalk(B, { y: LOW + 0.16 * a - 0.08 * b, lean: 0.42 - 0.34 * a + 0.24 * b, z: 0.08 * b, up: a * 0.8, head: [0.12 * a - 0.12 * b + tr, tr * 2, 0.3 * servo(t, 0.95, 0, 1.0, 1, 1.12, 1, 1.17, -1, 1.35, -1, 1.45, 0)], jaw: 0.12 + 0.55 * a + 0.35 * b + 0.1 * sin(t * 44) * (a + b) });
    for (const [d, x] of [['L', 0], ['R', 0.03]]) thin.hand(B, d, lerp(lerp([0.22, -0.36, 0.32], [0.62, 0.02 + tr + x, 0.12], a), [0.42, -0.3, 0.3], b), lerp([0.8, 0.2, -0.5], [0.3, -0.7, -0.6], a), lerp([0.12, -0.55, 0.85], [0.5, 0.7, 0.55], a), lerp([0.65, 0.65, 0], [0.2, 0.2, -0.9], a), -0.35 - 0.6 * (a + b) + (b > 0.4 ? 0.7 * Math.max(0, sin(t * 30)) : 0));
    thin.tail(B, -0.5 * a, 0.5 * sin(t * 20) * a);
  }],
  // la muerte: un cortocircuito que lo sacude entero, y se desploma como un saco de hierros, de lado
  Death01: [1.9, (t, B) => {
    const z = clamp(1 - t / 0.5), s = z * sin(t * 88), kn = soft((t - 0.25) / 0.35), f = clamp((t - 0.42) / 0.42) ** 2, q = clank(t - 0.84, 30, 8) * (t > 0.84 ? 1 : 0), up = z * soft(t / 0.08);
    B.low = 0.06;
    B.hips(0.02 * s, mix(mix(LOW, 0.55, kn), 0.18 + 0.03 * Math.abs(q), f), mix(-0.06, 0.05, f), mix(0.42 - 0.3 * up, 1.42, f) - 0.04 * q, 0.5 * f, 0.1 * s + 0.25 * f).rot('spine', 0.14 - 0.3 * up, 0.1 * s, 0.1 * s).rot('chest', 0.1 - 0.35 * up + 0.05 * f, 0.15 * s, 0.1 * s).rot('neck', -0.38 + 0.3 * up - 0.1 * f, 0.2 * s + 0.3 * f, 0.2 * f).rot('head', -0.28 + 0.4 * up + 0.12 * f, 0.4 * s + 0.35 * f, 0.4 * s + 0.35 * f).rot('jaw', 0.12 + 0.6 * up + 0.35 * f);
    const H = { L: B.world('thL').p, R: B.world('thR').p };
    B.leg('L', lerp([0.2, 0, 0.16], [H.L.x + 0.3, 0.05, H.L.z - 0.42], Math.max(kn * 0.3, f)), { tip: 1.1 * f }).leg('R', lerp([-0.2, 0, -0.12], [H.R.x - 0.12, 0.04, H.R.z - 0.78], Math.max(kn * 0.5, f)), { tip: 1.3 * f });
    thin.hand(B, 'L', lerp(lerp([0.2, -0.34, 0.36], [0.5, 0.1, 0.1 + 0.05 * s], up), [0.36, 0.34, 0.16], f), lerp([0.7, 0.25, -0.65], [0.7, 0.2, -0.7], f), lerp([0.12, -0.55, 0.85], [0.3, 0.95, 0], f), lerp([0.65, 0.65, 0], [0.1, 0, -1], f), -0.9 * up + 0.35 * f);
    thin.hand(B, 'R', lerp(lerp([0.24, -0.4, 0.28], [0.5, 0.05, 0.05 - 0.05 * s], up), [0.42, -0.34, 0.12], f), lerp([0.7, 0.25, -0.65], [0.7, 0.2, -0.7], f), lerp([0.12, -0.55, 0.85], [0.45, -0.85, 0], f), lerp([0.65, 0.65, 0], [0.1, 0, -1], f), -0.9 * up + 0.45 * f);
    thin.tail(B, mix(0, -0.5, f) + 0.3 * s, 0.3 * f);
  }],
  Dance_Loop: [1, (t, B) => {
    const P = (a, b) => servo(t, 0.0, a, 0.09, b, 0.5, b, 0.59, a), x = P(-1, 1), hop = sin(Math.PI * ((t * 2) % 1)) ** 0.7;
    thin.stalk(B, { y: LOW + 0.05 * hop, lean: 0.3, x: 0.06 * x, turn: 0.12 * x, tilt: -0.07 * x, head: [0.12 - 0.24 * hop, -0.3 * x, 0.35 * x], jaw: 0.1 + 0.25 * hop, L: [0.22, 0, 0.1], R: [-0.22, 0, 0.02], tL: 0.35 * clamp(-x), tR: 0.35 * clamp(x) });
    B.rot('chest', 0.05, 0.2 * x, 0.12 * x);
    thin.hand(B, 'L', lerp([0.36, -0.3, 0.26], [0.36, 0.2, 0.24], (x + 1) / 2), [0.9, -0.3, -0.3], lerp([0.05, -0.95, 0.2], [0.05, 0.95, 0.2], (x + 1) / 2), [0.6, 0, -0.8], 0.4 * x - 0.4);
    thin.hand(B, 'R', lerp([0.36, 0.2, 0.24], [0.36, -0.3, 0.26], (x + 1) / 2), [0.9, -0.3, -0.3], lerp([0.05, 0.95, 0.2], [0.05, -0.95, 0.2], (x + 1) / 2), [0.6, 0, -0.8], -0.4 * x - 0.4);
    thin.tail(B, -0.2 + 0.2 * hop, 0.6 * x);
  }],
  // el quiebro: a cuatro patas, como una araña
  Roll: [0.8, (t, B) => {
    const k = Math.min(soft(t / 0.13), soft((0.8 - t) / 0.18)), u = t / 0.4, l = step(u, 0.4, 0.8, 0.16, 0.8), r = step(u + 0.5, 0.4, 0.8, 0.16, 0.8), hl = step(u + 0.42, 0.4, 0.5, 0.18), hr = step(u + 0.92, 0.4, 0.5, 0.18);
    thin.stalk(B, { y: mix(LOW, 0.6, k), lean: mix(0.42, 1.18, k), head: [-0.35 * k, 0, 0], jaw: 0.4 * k + 0.12, L: [0.24, l.y * k, mix(0.16, l.z, k)], R: [-0.24, r.y * k, mix(-0.12, r.z, k)], tL: l.tip * k, tR: r.tip * k });
    B.rot('spine', mix(0.14, 0.05, k)).rot('chest', mix(0.1, 0.0, k)).rot('neck', mix(-0.38, -0.7, k));
    for (const [d, s, h] of [['L', 1, hl], ['R', -1, hr]]) {
      const own = B.world('sh' + d).p, C = B.world('chest').q.invert(), g = V([s * 0.36, 0.16 + h.y, own.z + 0.12 + h.z]).sub(own).applyQuaternion(C), e = V([s * 0.9, 0.7, 0]).applyQuaternion(C), p = V([s * 0.15, -0.6, 0.75]).applyQuaternion(C), n = V([0, 0.8, 0.6]).applyQuaternion(C), A = lerp([s * 0.2, -0.34, 0.36], g.toArray(), k);
      B.arm(d, A, lerp([s * 0.7, 0.25, -0.65], e.toArray(), k), lerp([s * 0.12, -0.55, 0.85], p.toArray(), k), lerp([s * 0.65, 0.65, 0], n.toArray(), k)).grip(d, -0.5);
    }
    thin.tail(B, -0.4 * k, 0.4 * sin(u * TAU) * k);
  }],
};

// ---------------------------------------------------------------- a sus pistas

/** Todos los gestos de un robot: { nombre: { T, ts, tracks } } (para `store`, biblioteca.mjs). */
export function machines(name, S) {
  const B = new Body(S), node = new Map(S.bones.map((b, i) => [b.name, i + 1])), out = {}, set = name === 'segador' ? thin : big;
  for (const [clip, g] of Object.entries(set)) {
    if (!Array.isArray(g) || (name === 'coloso' && /^(lanzar_|caer|agacharse|saltar)/.test(clip))) continue; // (en Arcos solo lanza el Destructor)
    const [T, f] = g, n = T ? Math.max(2, Math.round(T * FPS) + 1) : 1, ts = [], tr = new Map([...node].map(([k, i]) => [k, { node: i, path: 'rotation', v: [] }])), hp = { node: node.get('hips'), path: 'translation', v: [] };
    for (let i = 0; i < n; i++) {
      const t = T ? (T * i) / (n - 1) : 0;
      ts.push(t);
      B.reset();
      f(t, B);
      B.pistons();
      for (const [k, b] of B.b) {
        const v = tr.get(k).v, q = b.q, s = v.length ? Math.sign(q.x * v[v.length - 4] + q.y * v[v.length - 3] + q.z * v[v.length - 2] + q.w * v[v.length - 1]) || 1 : q.w < 0 ? -1 : 1;
        v.push(q.x * s, q.y * s, q.z * s, q.w * s);
      }
      hp.v.push(...B.b.get('hips').t.toArray());
    }
    out[clip] = { T: T || 0.001, ts, tracks: [...tr.values(), hp] };
  }
  return out;
}
