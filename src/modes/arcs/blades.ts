/**
 * Las armas que los robots de Arcos te lanzan (RepArena XR, pedido del usuario: «hachas o cuchillas de cierto tamaño que se aproximan
 * describiendo distintos movimientos que obligan a agacharse, retirar el tronco a un lado, saltar…; su vuelo no puede ser ni simple ni
 * totalmente impredecible»). Son las de los kits (el sable del Capitán, la espada del tiburón y el ancla de la isla pirata, elegidas por
 * el usuario: no hay hachas), de unos 85 cm:
 *  - **La hélice** (`spin`, el sable): tumbada, gira a la altura de la cabeza: agacharse.
 *  - **La rueda** (`wheel`, la espada): de canto, como una sierra, cerca del centro: apartar el tronco a un lado.
 *  - **La rasante** (`sweep`, el ancla): gira a ras del suelo: saltarla.
 *
 * Cómo van (pedido del usuario: «desde el momento en que sacan el arma hasta el que va volando y llegando… muy poco realista; hay una
 * espada que viaja sin que su hoja pudiera cortar, como si fuera a golpear con la parte plana»):
 *  - salen **de la mano del robot**, donde la tenga y con el ángulo que lleve (`launch`), disparadas, y el aire las frena un poco;
 *  - giran en el plano de su hoja y **con el filo por delante** (`ang` siempre baja), alrededor de su centro de masas, y llegan **de
 *    punta**: al tocarte, la hoja apunta hacia ti;
 *  - van **como va algo lanzado: una sola curva**, siempre hacia el mismo lado, cada vez menos cerrada, y un solo arco que sube un poco y
 *    cae hacia ti; nunca serpentean, ni cambian de carril, ni dan un quiebro para ponerse en su sitio (corregido por el usuario: «la
 *    trayectoria… es muy poco realista, hace una especie de quiebros que jamás ocurrirían en la realidad»). Lo que cambia de una a otra:
 *    lo cerrada que es la curva, lo que se eleva y, en la rueda, si se queda del lado del robot o cruza al otro. Solo el ancla, que
 *    pesa, cambia de rumbo: al botar, una vez, contra el suelo;
 *  - no atraviesan las farolas ni los arcos que haya por medio: de unos cuantos caminos, el que pasa entre ellos (`fit`);
 *  - si te dan, **rebotan** delante de tu cara y caen (nunca te atraviesan); si no, pasan de largo rozándote.
 * Llegan a la hora de siempre (la de lo que sale por la compuerta en ese momento; con música, al compás): `bladePlan` reparte ese tiempo
 * entre lo que esperan en la mano y lo que vuelan. Lógica pura, sin IWSDK (tests/unit/arcs-blades.test.ts); la mueve y la pinta
 * src/modes/arcs/arcs-system.ts, y los robots, throwers.ts.
 */
import { arcJumpNeed } from './arc.js';
import { HEAD_TOP, type ArcsEnv } from './env.js';
import type { ObsFrame, ObsOutcome } from './obstacles.js';
import type { ArcSpec } from './patterns.js';

export type BladeKind = 'spin' | 'wheel' | 'sweep';
export const BLADE_KINDS: readonly BladeKind[] = ['spin', 'wheel', 'sweep'];
/** Lo que mide cada una desde su centro de masas, alrededor de donde gira (m): hasta la punta que te llega y lo más que barre. */
export const BLADE_SIZE: Record<BladeKind, { tip: number; r: number }> = { spin: { tip: 0.51, r: 0.54 }, wheel: { tip: 0.44, r: 0.47 }, sweep: { tip: 0.34, r: 0.54 } };
/** Lo que coge a los lados, para saber si te da (m), y su giro (rad/s: unas dos vueltas por segundo). */
export const BLADE_R = 0.42, BLADE_SPIN = 13;
/** Con qué ángulo salen de la mano (rad: la punta aún va algo por detrás y sigue adelantando). */
export const BLADE_OUT = 0.65;
/** El vuelo. */
export const FLY = {
  /** La velocidad media, de fácil a difícil (m/s): la rueda, algo menos (hay que ver por dónde viene). Lo que vuelan como poco y, para no
   * alcanzar lo que va delante, como mucho (s). */
  v: [3.9, 4.8], wheel: 0.9, min: 1.3, max: 2.7,
  /** Salen disparadas y el aire las frena: qué parte del camino hacen de más al principio y en cuánto se les pasa (s). */
  dash: 0.1, tau: 0.25,
} as const;
/** La hélice: por debajo de lo alto de la cabeza (m, de menos a más difícil). La rueda: lo que hay que apartar la cabeza de
 * su plano (m). La rasante: su altura (m). */
export const SPIN_DROP: [number, number] = [0.16, 0.3], WHEEL_CLEAR = 0.22, SWEEP_Y = 0.28;
/** Lo que queda entre la punta y tus ojos cuando te llega y a qué altura se queda tirada (m). */
const FACE = 0.1, LIE = 0.07;
/** Lo siguiente que sale puede ir, cuando la sueltan, estos metros por delante de la mano: ahí el arma aún va por fuera de la pista. */
const AHEAD = 2.2;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const lerp = (r: readonly [number, number], k: number): number => r[0] + (r[1] - r[0]) * clamp(k, 0, 1);
/** A qué altura va el centro del ancla al pegar en el suelo (m) y en qué momento de su vuelo pega (0 a 1; la que sale de más abajo que la
 * pasarela, más tarde: tiene que pasar por encima de su borde). */
const LOW = 0.13, SKIP = 0.3, SKIP_DEEP = 0.6;
/** Lo que se eleva el ancla en el bote (m). */
const HOP = 0.12;

/** A qué distancia de tu cabeza queda su centro al llegarte (m): su punta, delante de tu cara; la rasante pasa por debajo de ti. */
const reach = (kind: BladeKind): number => (kind === 'sweep' ? 0 : BLADE_SIZE[kind].tip + FACE);

export interface BladePlan {
  /** Lo que vuela (s), lo que espera en la mano desde que le toca (s), lo que tarda en salir lo siguiente (s) y la velocidad de los arcos (m/s). */
  fly: number;
  hold: number;
  gap: number;
  pace: number;
}
/**
 * El tiempo de un arma que toca ahora (en `o`). `far`: lo que hay de la mano a tu cabeza (m); `pace`: la velocidad de los arcos (m/s);
 * `eta`: lo que tardaría en llegarte lo que sale ahora por la compuerta (s): a esa hora llega; `hard`: lo difícil (0 a 1); `gap`: lo que
 * falta para que salga lo siguiente (s; Infinity si es otra arma, o nada). Vuela a su velocidad, no a la de los arcos (a la de ellos,
 * flotaba); si con eso alcanzara a lo que sale detrás, va algo más despacio y, si no basta, lo siguiente espera un poco.
 */
export function bladePlan(o: BladePlan, kind: BladeKind, far: number, pace: number, eta: number, hard: number, gap = Infinity): BladePlan {
  const v = Math.max(0.3, pace), L = Math.max(1, far - reach(kind)), next = (far - AHEAD) / v, free = Math.max(FLY.min, L / (lerp(FLY.v, hard) * (kind === 'wheel' ? FLY.wheel : 1)));
  o.fly = Math.min(Math.max(free, Math.min(next - gap, FLY.max)), Math.max(0.6, Math.min(eta - 0.1, L / v)));
  o.hold = Math.max(0, eta - o.fly);
  o.gap = Math.max(gap, next - o.fly);
  o.pace = pace;
  return o;
}

/** Algo de pie que no se puede atravesar (una farola, el poste de un arco): dónde está al soltarla (m), lo que corre hacia ti (m/s) y su
 * alto (m). */
export interface BladePost {
  x: number;
  z: number;
  v: number;
  top: number;
}
export interface BladeFrame extends ObsFrame {
  /** Ha rebotado contra el suelo (el ancla en su vuelo, o cualquiera al caer tras darte). */
  clank: boolean;
}
interface P3 {
  x: number;
  y: number;
  z: number;
}
const A: P3 = { x: 0, y: 0, z: 0 }, B: P3 = { x: 0, y: 0, z: 0 }, C: P3 = { x: 0, y: 0, z: 0 };

export class BladeCore {
  alive = true;
  judged = false;
  hit = false;
  /** Lo que falta para que la suelten (s; > 0: en la mano), lo que lleva en el aire (s) y si ya vuela. */
  hold: number;
  t = 0;
  air = false;
  /** Lo que vuela hasta ti (s) y la velocidad de los arcos (m/s): lo que dura el momento de esquivarla es lo de siempre, vuele a lo que vuele. */
  fly = 2;
  pace = 2;
  /** Dónde está su centro de masas, en la arena (m); su giro en el plano de la hoja (rad: 0, hacia la derecha del que la mira llegar —la
   * rueda, hacia arriba—; −π/2, hacia ti); y cómo va su plano: el rumbo, lo que cabecea y lo que se inclina en la curva (rad). */
  x = 0;
  y = 0;
  z = 0;
  ang = 0;
  yaw = 0;
  pitch = 0;
  bank = 0;
  /** Dónde se asienta. */
  xf = 0;
  yf = 0;
  /** De qué lado viene (−1 izquierda, 1 derecha). */
  readonly from: -1 | 1;
  /** Lo que se ve de ella (1; al perderse detrás o al acabar de caer, hasta 0). */
  size = 1;
  /** Lo que gira (rad/s). */
  w = BLADE_SPIN;
  readonly frame: BladeFrame = { danger: false, beep: 0, whoosh: false, outcome: null, clank: false };

  // el camino: de dónde sale, a dónde llega (z), lo que se eleva por el camino, lo cerrada que es su curva y, el ancla, cuándo bota
  private x0 = 0;
  private y0 = 0;
  private z0 = 0;
  private zc = 0;
  private lob = 0;
  private curve = 0;
  private skip: number = SKIP;
  private set = false;
  private a0 = BLADE_OUT;
  private vOut = 1;
  /** La rueda que cruza al otro lado del robot (la que no, se queda del suyo). Y si el ancla ya ha botado. */
  readonly cross: boolean = false;
  private bounced = false;
  // al darte: cómo sale rebotada (m/s, rad/s) y lo que le queda (s)
  private falling = false;
  private bv: P3 = { x: 0, y: 0, z: 0 };
  private wp = 0;
  private wb = 0;
  private left = 0;
  // lo más que subió la cabeza al pasar (la rasante), cómo se mueve, el pitido y lo que se aparta para no atravesarte
  private maxUp = -9;
  private headY = NaN;
  private headV = 0;
  private calm = 0;
  private warnT = 0;
  private off = 0;

  /** `hard`: lo difícil (0 a 1). `from`: el lado del robot que la lanza (sin robot, al azar). */
  constructor(readonly kind: BladeKind, private readonly env: ArcsEnv, readonly hard: number, from?: -1 | 1) {
    const rand = (a: number, b: number): number => a + env.rnd() * (b - a), side = from ?? (env.rnd() < 0.5 ? -1 : 1);
    this.from = side < 0 ? -1 : 1;
    this.hold = 1;
    if (kind === 'spin') {
      const d = SPIN_DROP[0] + (SPIN_DROP[1] - SPIN_DROP[0]) * clamp(hard + rand(-0.2, 0.2), 0, 1);
      this.yf = env.calibRef + HEAD_TOP - d;
      this.xf = rand(-0.15, 0.15);
    } else if (kind === 'wheel') {
      // (llega cerca del centro, algo hacia un lado: hay que llevar la cabeza al otro. Casi siempre, el del robot; a veces, más cuanto más
      // difícil, cruza por delante de ti y llega por el contrario)
      this.cross = env.rnd() < 0.15 + 0.35 * hard;
      this.xf = this.cross ? -side * rand(0.08, 0.16) : side * rand(0.02, 0.14);
      this.yf = env.calibRef - 0.15;
    } else {
      this.xf = rand(-0.12, 0.12);
      this.yf = SWEEP_Y;
    }
  }

  /** Lo que le falta para llegarte (s): aún en la mano, también. */
  get tau(): number {
    return Math.max(0, this.air ? this.fly - this.t : Math.max(0, this.hold) + this.fly);
  }

  /** Cuándo la sueltan y lo que vuela (`bladePlan`). */
  time(plan: BladePlan): void {
    this.pace = plan.pace;
    this.fly = plan.fly;
    this.hold = plan.hold;
  }

  /**
   * Prepara el camino desde (x, y, z), donde la soltará el robot, y dice lo más cerca que pasa de lo que hay de pie (`posts`; m: negativo,
   * lo atraviesa): de unos cuantos al azar, el mejor. `floor`: a qué altura está el suelo del que la lanza (m).
   */
  fit(x: number, y: number, z: number, floor = 0, posts: readonly BladePost[] = [], tries = 14): number {
    const rand = (a: number, b: number): number => a + this.env.rnd() * (b - a), S = BLADE_SIZE[this.kind], F = this.fly;
    this.x0 = x;
    this.y0 = y;
    this.z0 = z;
    this.zc = this.env.head.z - reach(this.kind);
    const L = this.zc - z, k = Math.exp(-F / FLY.tau);
    this.vOut = L * ((1 - FLY.dash) / F + (FLY.dash / FLY.tau) * (k / (1 - k)));
    // (el ancla, casi rasa, y bota enseguida; desde más abajo que la pasarela —la hierba, por el paisaje—, por encima de su borde, y bota en ella)
    const deep = floor < -0.1;
    if (!this.set) this.lob = this.kind === 'wheel' ? rand(0.1, 0.3) : this.kind === 'spin' ? rand(0.02, 0.055) : 0;
    if (this.kind === 'sweep') this.lob = deep ? 0.32 : 0.03;
    this.skip = deep ? SKIP_DEEP : SKIP;
    let best = -Infinity, bc = 0;
    // (la que ya tenía, si sigue valiendo; si no, las de siempre y, si todas rozan algo, más abiertas o más cerradas)
    for (let i = this.set ? -1 : 0; i < tries && best < 0.08; i++) {
      const [lo, hi] = this.kind !== 'wheel' ? (i > 4 ? [0.5, 1.15] : [0.75, 1]) : this.cross ? [2.8, i > 4 ? 3.8 : 3.2] : i > 4 ? [2, 3.6] : [2.1, 2.7];
      if (i >= 0) this.curve = rand(lo, hi);
      const free = posts.length ? this.clear(posts, S.r) : 1;
      if (free > best) best = free, bc = this.curve;
    }
    this.curve = bc;
    this.set = true;
    return best;
  }

  /** La suelta en (x, y, z). Luego, `turn` con el ángulo que lleve. */
  launch(x: number, y: number, z: number, floor = 0, posts: readonly BladePost[] = []): void {
    this.air = true;
    this.hold = 0;
    this.fit(x, y, z, floor, posts);
    this.turn(BLADE_OUT);
    this.place(1);
  }

  /** Sale con la hoja en el ángulo `ang` de su giro (rad): gira justo lo que hace falta para llegarte de punta. */
  turn(ang: number): void {
    const n = Math.max(1, Math.round((BLADE_SPIN * this.fly - ang - Math.PI / 2) / (2 * Math.PI)));
    this.a0 = this.ang = ang;
    this.w = (ang + Math.PI / 2 + 2 * Math.PI * n) / this.fly;
  }

  /** Qué parte del camino lleva a los `t` s de soltarla (1, al llegarte; luego, más): sale disparada y el aire la frena. */
  private gone(t: number): number {
    const F = this.fly;
    return t < F ? ((1 - FLY.dash) * t) / F + (FLY.dash * (1 - Math.exp(-t / FLY.tau))) / (1 - Math.exp(-F / FLY.tau)) : 1 + (this.vOut * (t - F)) / (this.zc - this.z0);
  }
  /** Por dónde va a los `t` s de soltarla (en `o`): una curva y un arco, sin nada encima. El aire la frena a lo largo de ellos: si solo
   * frenara lo que avanza, al salir el rumbo se le iría de lado y volvería. */
  private path(t: number, o: P3): P3 {
    const s = this.gone(Math.max(0, t)), left = Math.max(0, 1 - s), dx = this.x0 - this.xf;
    o.z = this.z0 + (this.zc - this.z0) * s;
    // (de lado, un tirón constante, como el de un disco que gira: el último segundo, ya delante de ti, a la vista; al pasar, sigue recta. La
    // rueda, con un tirón que se le va según se frena: acaba en su línea sin un solo quiebro)
    if (this.kind === 'wheel') o.x = this.xf + dx * Math.pow(left, this.curve);
    else o.x = this.xf + dx * (s < 1 ? (1 - s) * (1 - this.curve * s) : (this.curve - 1) * (s - 1));
    if (this.kind === 'sweep') {
      // (el ancla: cae, pega en el suelo y, del bote, otro arco que baja hacia tus pies)
      const c = this.skip, w = Math.min(1, s / c), up = (s - c) / (1 - c);
      if (s < c) o.y = this.y0 + (LOW - this.y0) * w + 4 * this.lob * w * (1 - w);
      else o.y = LOW + (this.yf - LOW) * Math.min(1, up) + (up < 1 ? 4 * HOP * up * (1 - up) : Math.max(-0.1, ((this.yf - LOW - 4 * HOP) * (up - 1)) * 0.5));
    } else {
      // (sube un poco y cae: el mismo arco sigue al pasar de largo)
      const e = Math.min(s, 1.6);
      o.y = this.y0 + (this.yf - this.y0) * e + 4 * this.lob * e * (1 - e);
    }
    return o;
  }

  /** Dónde está y cómo va puesta: el rumbo, lo que se inclina en la curva y lo que cabecea al subir o bajar. */
  private place(dt: number): void {
    const h = 0.03, t = this.t, a = this.path(Math.max(0, t - h), A), b = this.path(t, B), c = this.path(t + h, C), t0 = Math.min(h, t), vz = Math.max(0.5, (c.z - a.z) / (h + t0));
    const vx = (c.x - a.x) / (h + t0), vy = (c.y - a.y) / (h + t0), ax = t0 > 0.01 ? ((c.x - b.x) / h - (b.x - a.x) / t0) / ((h + t0) / 2) : 0;
    this.x = b.x;
    this.y = b.y;
    this.z = b.z;
    this.ang = this.a0 - this.w * t;
    this.yaw = this.kind === 'wheel' ? clamp(Math.atan2(vx, vz), -0.8, 0.8) : 0;
    const max = this.kind === 'sweep' ? Math.asin(clamp((this.y - 0.06) / BLADE_SIZE.sweep.r, 0, 0.5)) : 0.5;
    this.bank += (clamp(-ax / 22, -max, max) - this.bank) * Math.min(1, dt * 14);
    this.bank = clamp(this.bank, -max, max);
    this.pitch = this.kind === 'wheel' ? 0 : clamp(-Math.atan2(vy, vz) * 0.7, -0.35, 0.35);
  }

  /** Lo más cerca que pasa de lo que hay de pie (m; negativo: lo atraviesa). */
  private clear(posts: readonly BladePost[], r: number): number {
    let min = 9;
    for (let i = 1; i <= 22; i++) {
      const t = (i / 22) * this.fly, p = this.path(t, A), q = this.path(t + 0.03, B), wheel = this.kind === 'wheel', low = p.y - (wheel ? r : 0.35 * r), m = Math.hypot(q.x - p.x, q.z - p.z) || 1, hx = (q.x - p.x) / m, hz = (q.z - p.z) / m;
      for (const P of posts) {
        if (low > P.top) continue;
        const dx = P.x - p.x, dz = P.z + P.v * t - p.z;
        // (la rueda va de canto: solo coge lo que tiene en su línea)
        const al = Math.max(0, Math.abs(dx * hx + dz * hz) - r), of = dx * hz - dz * hx, d = wheel ? Math.sqrt(al * al + of * of) - 0.06 : Math.sqrt(dx * dx + dz * dz) - r;
        min = Math.min(min, d - 0.05);
      }
    }
    return min;
  }

  /** ¿Te da, tal como tienes la cabeza ahora? */
  private bad(env: ArcsEnv): boolean {
    const H = env.head;
    if (this.kind === 'spin') return H.y + HEAD_TOP > this.yf - 0.03 && Math.abs(H.x - this.xf) < BLADE_R + 0.1;
    if (this.kind === 'wheel') return Math.abs(H.x - this.xf) < WHEEL_CLEAR;
    return this.maxUp < arcJumpNeed(env) * 0.9 && Math.abs(H.x - this.xf) < BLADE_R + 0.1;
  }

  /** Un fotograma en el aire. `live`: en partida (fuera, se juzga sin consecuencias). */
  update(dt: number, env: ArcsEnv, live: boolean): BladeFrame {
    const f = this.frame, H = env.head;
    f.beep = 0;
    f.whoosh = f.clank = f.danger = false;
    f.outcome = null;
    if (!this.air) return f;
    this.t += dt;
    if (this.falling) {
      this.fall(dt, f);
      return f;
    }
    this.place(dt);
    if (this.kind === 'sweep' && !this.bounced && this.gone(this.t) > this.skip) this.bounced = f.clank = true;
    if (dt > 0) {
      const v = Number.isNaN(this.headY) ? 0 : (H.y - this.headY) / dt;
      this.headV += (v - this.headV) * 0.4;
      this.headY = H.y;
      this.calm = Math.abs(this.headV) > 0.25 || H.y < env.calibRef - 0.05 ? 0 : this.calm + dt;
    }
    if (this.judged) {
      this.dodge(dt, H);
      // (se pierde detrás de ti)
      this.size = 1 - smooth(clamp((this.z - H.z - 2.4) / 1.1, 0, 1));
      if (this.z > H.z + 3.5) this.alive = false;
      return f;
    }
    const tau = this.fly - this.t, win = clamp(0.15 / this.pace, 0.04, 0.1);
    if (this.kind === 'sweep' && tau < clamp(0.6 / this.pace, 0.15, 0.4)) this.maxUp = Math.max(this.maxUp, H.y - env.calibRef);
    const bad = this.bad(env);
    f.danger = tau > 0 && tau * this.pace < 2.4 && bad;
    if (f.danger && Math.abs(H.x) < 1) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        const d = tau * this.pace;
        this.warnT = clamp(d * 0.18, 0.08, 0.4);
        f.beep = 1 + (2.4 - d) * 0.25;
      }
    }
    // la hélice y la rueda te dan en cuanto te tocan; la rasante, cuando ha pasado por debajo sin que saltes (o ya a tus pies, si llevas un
    // rato sin moverte: ya no te da tiempo)
    const hit = bad && (this.kind === 'sweep' ? tau < -win || (this.calm > 0.25 && tau < (BLADE_SIZE.sweep.tip + 0.12) / this.vOut) : tau < win);
    if (hit) {
      this.judged = true;
      if (live) this.knock(H, tau);
      f.outcome = this.resolve(env, live);
    } else if (tau < -win) {
      this.judged = f.whoosh = true;
      f.outcome = this.resolve(env, live);
    }
    return f;
  }

  // te ha dado: rebota delante de ti y cae (la rasante que ya pasó, hacia atrás)
  private knock(H: P3, tau: number): void {
    const back = this.kind !== 'sweep' || tau > 0, side = Math.sign(this.x - H.x) || this.from, r = this.env.rnd();
    this.hit = this.falling = true;
    this.left = 1.15;
    if (back) this.z = Math.min(this.z, H.z - BLADE_SIZE[this.kind].tip - FACE);
    this.bv.x = side * (1 + 0.8 * r);
    this.bv.y = this.kind === 'sweep' ? 2.4 : 1.9;
    this.bv.z = back ? -(0.7 + 0.28 * this.vOut) : 0.45 * this.vOut;
    this.wp = (back ? -1 : 1) * (5 + 3 * r);
    this.wb = -side * (3 + 3 * r);
    this.w *= 0.6;
  }
  private fall(dt: number, f: BladeFrame): void {
    const v = this.bv;
    v.y -= 9.8 * dt;
    this.x += v.x * dt;
    this.y += v.y * dt;
    this.z += v.z * dt;
    this.ang -= this.w * dt;
    this.pitch += this.wp * dt;
    this.bank += this.wb * dt;
    if (this.y < LIE && v.y < 0) {
      this.y = LIE;
      if (v.y < -1) f.clank = true;
      v.y *= -0.3;
      v.x *= 0.55;
      v.z *= 0.55;
      this.w *= 0.4;
      this.wp *= 0.35;
      this.wb *= 0.35;
    }
    this.left -= dt;
    this.size = smooth(clamp(this.left / 0.22, 0, 1));
    if (this.left <= 0) this.alive = false;
  }

  // esquivada: pasa rozándote, nunca a través (si te levantas o te mueves antes de tiempo, se aparta lo justo)
  private dodge(dt: number, H: P3): void {
    const near = Math.abs(this.z - H.z) < BLADE_SIZE[this.kind].r + 0.15, k = Math.min(1, dt * 16);
    if (this.kind === 'spin') {
      this.off += ((near ? Math.max(0, H.y + HEAD_TOP + 0.1 - this.y) : 0) - this.off) * k;
      this.y += this.off;
    } else if (this.kind === 'wheel') {
      const d = this.x - H.x, s = Math.sign(d) || this.from;
      this.off += ((near ? s * Math.max(0, 0.2 - Math.abs(d)) : 0) - this.off) * k;
      this.x += this.off;
    }
  }

  private resolve(env: ArcsEnv, live: boolean): ObsOutcome {
    const H = env.head, at = { x: H.x, y: H.y - 0.1, z: H.z - 0.6 };
    if (this.hit && live) {
      const say = this.kind === 'spin' ? '¡Agáchate!' : this.kind === 'wheel' ? `¡Aparta el tronco a la ${this.xf > H.x ? 'izquierda' : 'derecha'}!` : '¡Salta!';
      return { kind: 'hit', hurt: true, rep: false, perfect: false, say: [say, '#ff3b5c', 1.3, true], sounds: ['metalHit'], electric: false, at };
    }
    return { kind: 'pass', hurt: false, rep: true, perfect: true, say: ['¡Esquivada!', '#3cf0c6', 0.9, false], sounds: ['whoosh', 'perfect'], electric: false, at };
  }
}

/** Lo que va seguido: con menos hueco que esto (s), nada se mete en medio. */
const TIED = 0.6;
/**
 * Mete las cuchillas en la cola de la oleada (RepArena XR: la cola de RepArena no se toca; se le añaden): por cada hueco,
 * con «Cuchillas» % de probabilidad, una cuchilla al azar entre las tres; con la dificultad, a veces dos o tres seguidas de
 * clases distintas (una ráfaga). Nunca en medio de lo que va seguido (un burpee, una ráfaga de vallas, un túnel, un zigzag…:
 * el hueco corto lo dice), que se quedaba partido: tras la plancha del burpee salía una cuchilla en vez de la valla.
 */
export function bladeMix(queue: ArcSpec[], env: ArcsEnv, hard: number): ArcSpec[] {
  const p = clamp((env.s('arcBlades') || 0) / 100, 0, 0.8);
  if (p <= 0) return queue;
  const out: ArcSpec[] = [];
  for (const q of queue) {
    out.push(q);
    if (q.burpee || (q.gap !== undefined && q.gap < TIED)) continue;
    if (env.rnd() >= p) continue;
    const n = env.rnd() < 0.25 + 0.35 * hard ? 2 + (env.rnd() < hard * 0.5 ? 1 : 0) : 1;
    let last = -1;
    for (let i = 0; i < n; i++) {
      let k = Math.floor(env.rnd() * BLADE_KINDS.length);
      if (k === last) k = (k + 1) % BLADE_KINDS.length;
      last = k;
      out.push({ kind: 'blade', blade: BLADE_KINDS[k], drop: 0, tilt: 0, hp: 1, gap: i < n - 1 ? 0.55 : 1 });
    }
  }
  return out;
}
