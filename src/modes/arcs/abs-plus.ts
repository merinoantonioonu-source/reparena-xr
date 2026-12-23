/**
 * Más vida para los Arcos con abdominales (RepArena XR; el usuario: «los abdominales son algo aburridos… sugiéreme cosas», y
 * de las siete propuestas, «haz todas»). Lógica pura, sin IWSDK (se prueba en tests/unit/arcs-abs-plus.test.ts); lo que se ve,
 * src/modes/arcs/abs-plus-look.ts, y quien lo junta todo, ArcsSystem.
 *
 * 1. **Al ritmo y con la racha** (`absTier`): con la racha, el tempo sube (salen más seguidos y algo más deprisa) y la pista
 *    cambia de color, tramo a tramo; con música, todo sale a compás (como los arcos).
 * 2. **El jefe al final de cada oleada** (`AbsBoss`): lanza por turnos una piedra alta (túmbate), una baja que rueda (incorpórate)
 *    y una a un lado de la cara (apártate al otro: un oblicuo); tras tres, se marea y **un abdominal explosivo** le da.
 * 3. **Los bichos** (`AbsBugs`): se plantan sobre tus piernas; **cada abdominal explosivo lanza solo un rayo desde cada
 *    mano** (ArcsSystem). Si no los derribas a tiempo, muerden.
 * 4. **La serpiente de orbes** (`AbsSnake`): una fila de perlas que sube, baja y va de lado a lado; se sigue con la cabeza.
 * 5. **Los meteoritos** (`AbsMeteor`): caen hacia tu cara, con su sombra donde van a dar; se esquivan rodando la cabeza a un lado.
 * 6. **El escudo** (`AbsShield`): tres bolas de plasma seguidas hacia la cara; se paran medio tumbado y con los brazos arriba.
 * 7. **El remo** (`AbsRow`): cada abdominal es una palada que te lleva río abajo (más deprisa, llega todo antes); sin remar, la
 *    corriente te lleva despacio.
 *
 * Los abdominales los cuenta `SitUps` (de tumbado a sentado; rápido, el tramo del medio en menos de 0,6 s). Lo que subes al incorporarte lo
 * mide antes de empezar `SitCal` (el asistente: «incorpórate del todo y aguanta», dos veces).
 */
import { ABS, type AbsBody, type AbsHands, type AbsOutcome } from './abs.js';
import type { ArcsEnv } from './env.js';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Los números. */
export const ABSX = {
  /** Un abdominal: de menos de `downF` (tumbado) a más de `upF` (incorporado; fracción de lo que subes, la medida por
   * `SitCal`: el usuario, «el explosivo nunca hace que salgan rayos»; con lo que subes supuesto, quien sube menos no llegaba
   * nunca arriba); rápido (el explosivo), si de una a otra tarda menos de `fastT` s (subir entero en menos de 1,7 s, más o
   * menos). */
  upF: 0.65,
  downF: 0.3,
  fastT: 0.6,
  /** La racha: cada `tierReps` seguidos, un tramo más (hasta `tiers`); cada tramo, `tierGap` menos de hueco y `tierSpeed` más
   * de velocidad. */
  tierReps: 5,
  tiers: 4,
  tierGap: 0.07,
  tierSpeed: 0.04,
  /** La serpiente: perlas, lo que las separa (m), lo que se perdona alrededor de cada una (m), lo que va de lado (m) y las que
   * hay que coger para que valga. */
  snakeN: 8,
  snakeGap: 0.6,
  snakeR: 0.2,
  snakeX: 0.2,
  snakeOk: 6,
  /** El meteorito: lo que tarda en caer (s), lo que hay que apartarse de donde da (m) y de dónde viene (m por delante y arriba). */
  meteorT: 2.4,
  meteorR: 0.17,
  meteorZ: 4.5,
  meteorY: 5.5,
  /** El escudo: las bolas, cada cuánto llegan (s), lo que tardan en llegar (s) y la franja de media altura (fracción). */
  shieldN: 3,
  shieldEvery: 0.9,
  shieldFly: 1.8,
  shieldLo: 0.22,
  shieldHi: 0.85,
  /** Los bichos: lo que tardan en plantarse (s), lo que esperan luego antes de morder el primero (s) y el resto, cada cuánto (s). */
  bugsIn: 2.2,
  bugsBite: 7,
  bugsEvery: 2.5,
  /** El remo: la velocidad sin remar y la máxima (× la de siempre), lo que suma cada palada (rápida, ×1,4) y lo que tarda en
   * volver a la corriente (s). */
  rowMin: 0.85,
  rowMax: 1.25,
  rowPush: 0.12,
  rowTau: 4,
} as const;

// ---------------------------------------------------------------------------------------------- los abdominales, contados

/** Cuenta los abdominales: `up`, el fotograma en que llegas arriba; `fast`, si fue rápido; `rise`, lo que tardaste (s). */
export class SitUps {
  up = false;
  fast = false;
  rise = 9;
  n = 0;
  private low = true;
  private lowT = 0;
  private clock = 0;

  /** Un fotograma con lo incorporado que vas (0, tumbado; 1, sentado). */
  step(dt: number, f: number): void {
    this.clock += dt;
    this.up = this.fast = false;
    if (f < ABSX.downF) {
      this.low = true;
      this.lowT = this.clock;
    } else if (this.low && f > ABSX.upF) {
      this.low = false;
      this.up = true;
      this.n++;
      this.rise = this.clock - this.lowT;
      this.fast = this.rise < ABSX.fastT;
    }
  }

  reset(): void {
    this.up = this.fast = false;
    this.low = true;
    this.n = 0;
    this.lowT = this.clock;
  }
}

// ---------------------------------------------------------------------------------------------- lo que subes, medido

/** Los números del asistente: lo que hay que subir como poco para que cuente (m), lo quieto que hay que estar arriba (m/s) y
 * cuánto (s), las veces, y lo que espera como mucho (s; luego, con lo que tenga o lo de la última vez). */
export const SITCAL = { min: 0.15, still: 0.12, hold: 0.45, reps: 2, max: 40 } as const;

/**
 * El asistente de los abdominales (pedido del usuario: «el tronco que me obliga a incorporarme está demasiado alto… la app
 * tendría que calibrar mi altura antes de empezar para saber la altura máxima que puedo alcanzar en el abdominal y dónde está
 * mi cabeza al tumbarme»): tumbado ya está medido (la calibración de la partida); pide incorporarte del todo y aguantar, dos
 * veces, y se queda con lo más alto de cada vez (la media). `st`: 'up' (incorpórate), 'down' (túmbate), 'done'.
 */
export class SitCal {
  st: 'up' | 'down' | 'done' = 'up';
  /** Las veces medidas y lo que subes (m; NaN si no se ha medido nada). */
  n = 0;
  rise = NaN;
  /** El fotograma en que cambia de paso (para avisar). */
  changed = true;
  private lie = 0.15;
  private top = -Infinity;
  private sum = 0;
  private t = 0;
  private stillT = 0;
  private lastY = NaN;

  begin(lie: number): void {
    this.lie = lie;
    this.st = 'up';
    this.n = 0;
    this.rise = NaN;
    this.sum = this.t = this.stillT = 0;
    this.top = -Infinity;
    this.lastY = NaN;
    this.changed = true;
  }

  /** Un fotograma con la altura de la cabeza (m). */
  step(dt: number, y: number): void {
    this.changed = false;
    if (this.st === 'done') return;
    this.t += dt;
    const v = Number.isNaN(this.lastY) || dt <= 0 ? 0 : Math.abs(y - this.lastY) / dt;
    this.lastY = y;
    this.stillT = v < SITCAL.still ? this.stillT + dt : 0;
    if (this.st === 'up') {
      if (y > this.top) this.top = y;
      // (arriba y quieto un momento: esa es lo más alto que llegas)
      if (y - this.lie > SITCAL.min && this.stillT > SITCAL.hold && y > this.top - 0.04) {
        this.n++;
        this.sum += this.top - this.lie;
        this.rise = this.sum / this.n;
        this.go(this.n >= SITCAL.reps ? 'done' : 'down');
      }
    } else if (y - this.lie < Math.max(0.06, this.rise * 0.25)) {
      // (tumbado otra vez: la siguiente)
      this.top = -Infinity;
      this.go('up');
    }
    if (this.t > SITCAL.max && !this.over) this.go('done');
  }

  /** ¿Ya ha acabado? */
  get over(): boolean {
    return this.st === 'done';
  }

  private go(st: 'up' | 'down' | 'done'): void {
    this.st = st;
    this.stillT = 0;
    this.changed = true;
  }
}

// ---------------------------------------------------------------------------------------------- 1. el ritmo y la racha

/** El tramo de la racha (0 a `tiers`). */
export const absTier = (streak: number): number => Math.min(ABSX.tiers, Math.floor(streak / ABSX.tierReps));
/** Con ese tramo: el hueco entre retos (× el de siempre) y su velocidad (×). */
export const absTempo = (tier: number): { gap: number; speed: number } => ({ gap: 1 - ABSX.tierGap * tier, speed: 1 + ABSX.tierSpeed * tier });
/** El color de la pista en cada tramo (turquesa, azul, lima, oro, rosa). */
export const ABS_TINT = [0x3cf0c6, 0x7fd4ff, 0xc8ff3a, 0xffd166, 0xff7fd8] as const;

// ---------------------------------------------------------------------------------------------- lo común de los retos nuevos

/** Los retos nuevos. */
export type AbsXKind = 'snake' | 'meteor' | 'shield' | 'bugs';
export const ABSX_KINDS: AbsXKind[] = ['snake', 'meteor', 'shield', 'bugs'];

/** Lo que tienen todos (lo que mira ArcsSystem). */
export interface AbsChallenge {
  readonly kind: AbsXKind;
  t: number;
  judged: boolean;
  alive: boolean;
  danger: boolean;
  beep: number;
  update(dt: number, env: ArcsEnv, body: AbsBody, hands: AbsHands, playing: boolean): AbsOutcome | null;
}

/** Un resultado vacío (como el de los arcos). */
function outcome(x: number, y: number, z: number): AbsOutcome {
  return { kind: 'pass', perfect: false, say: null, cheer: null, hurt: false, rep: false, scoreBase: 0, sound: null, perfectSound: false, hitPoint: { x, y, z }, miss: false };
}
const pass = (o: AbsOutcome, perfect: boolean, text: string): AbsOutcome =>
  Object.assign(o, { kind: 'pass', perfect, rep: true, sound: 'whoosh', perfectSound: perfect, say: [perfect ? '¡PERFECTA!' : text, perfect ? '#3cf0c6' : '#ffffff', 0.9, false] });
const hurt = (o: AbsOutcome, text: string): AbsOutcome => Object.assign(o, { kind: 'hurt', hurt: true, sound: 'zap', say: [text, '#ff3b5c', 1.3, true] });
const miss = (o: AbsOutcome, text: string): AbsOutcome => Object.assign(o, { kind: 'lane', miss: true, say: [text, '#ff8a3d', 1.3, true] });

// ---------------------------------------------------------------------------------------------- 4. la serpiente de orbes

/** Una fila de perlas que llega hacia tu cara subiendo, bajando y de lado a lado: se cogen con la cabeza al pasar cada una por
 * ti. Todas, perfecta; casi todas (`snakeOk`), vale; si no, se rompe la racha (sin quitar vida). */
export class AbsSnake implements AbsChallenge {
  readonly kind = 'snake' as const;
  t = 0;
  judged = false;
  alive = true;
  danger = false;
  beep = 0;
  /** La primera perla (las demás, detrás, cada `snakeGap`). */
  z: number;
  readonly speed: number;
  readonly n = ABSX.snakeN;
  readonly px: number[] = [];
  readonly py: number[] = [];
  readonly got: boolean[] = [];
  readonly done: boolean[] = [];
  gotN = 0;
  /** La perla cogida en este fotograma (−1: ninguna). */
  picked = -1;

  constructor(side: 1 | -1, body: AbsBody, env: ArcsEnv, speed: number, rnd: () => number) {
    this.z = -env.arenaDepth + 0.9;
    this.speed = speed * ABS.speedK;
    const ph = rnd() * Math.PI * 2, ps = rnd() * Math.PI * 2, ax = ABSX.snakeX * (0.7 + 0.3 * rnd());
    for (let i = 0; i < this.n; i++) {
      this.px.push(side * ax * Math.sin(ph + i * 0.5));
      this.py.push(body.y(clamp(0.5 + 0.34 * Math.sin(ps + i * 0.42), 0.12, 0.92)));
      this.got.push(false);
      this.done.push(false);
    }
  }

  /** Dónde va la perla i (z). */
  pz(i: number): number {
    return this.z - i * ABSX.snakeGap;
  }

  update(dt: number, env: ArcsEnv, _body: AbsBody, _hands: AbsHands, playing: boolean): AbsOutcome | null {
    this.t += dt;
    this.z += this.speed * dt;
    this.beep = 0;
    this.picked = -1;
    const H = env.head, R = ABSX.snakeR;
    let next = -1;
    for (let i = 0; i < this.n; i++) {
      if (this.done[i]) continue;
      if (this.pz(i) >= H.z) {
        this.done[i] = true;
        if (Math.hypot(H.x - this.px[i], H.y - this.py[i]) < R) {
          this.got[i] = true;
          this.gotN++;
          this.picked = i;
        }
      } else if (next < 0) next = i;
    }
    // (el pitido: la que viene está cerca y no vas a por ella)
    this.danger = next >= 0 && H.z - this.pz(next) < 1.2 && Math.hypot(H.x - this.px[next], H.y - this.py[next]) > R;
    if (this.pz(this.n - 1) > H.z + 2.5) this.alive = false;
    if (this.judged || next >= 0) return null;
    this.judged = true;
    if (!playing) return null;
    const o = outcome(H.x, H.y, H.z - 0.1);
    if (this.gotN >= this.n) return pass(o, true, '¡Serpiente entera!');
    if (this.gotN >= ABSX.snakeOk) return pass(o, false, '¡Serpiente!');
    return miss(o, '¡Sigue la serpiente con la cabeza!');
  }
}

// ---------------------------------------------------------------------------------------------- 5. los meteoritos

/** Un meteorito que cae desde delante y arriba hacia donde tenías la cara (algo a un lado), con su sombra donde va a dar: se
 * esquiva rodando la cabeza al otro lado (o incorporándote: lo que cuenta es apartarse). */
export class AbsMeteor implements AbsChallenge {
  readonly kind = 'meteor' as const;
  t = 0;
  judged = false;
  alive = true;
  danger = false;
  beep = 0;
  readonly T = ABSX.meteorT;
  /** Dónde da y de dónde sale (en la arena) y dónde va ahora. */
  readonly aim = { x: 0, y: 0, z: 0 };
  readonly from = { x: 0, y: 0, z: 0 };
  readonly pos = { x: 0, y: 0, z: 0 };
  private warnT = 0;
  /** Lo que espera antes de caer (s: para llegarte cuando llegaría lo que sale con él). */
  private wait: number;

  constructor(readonly side: 1 | -1, env: ArcsEnv, wait = 0) {
    this.wait = wait;
    this.aimAt(env);
  }

  /** ¿Ya cae? (antes, ni se ve ni su sombra) */
  get falling(): boolean {
    return this.wait <= 0;
  }

  /** Apunta a donde tienes ahora la cara (algo a un lado). */
  private aimAt(env: ArcsEnv): void {
    const side = this.side, H = env.head;
    this.aim.x = clamp(H.x + side * 0.05, -0.35, 0.35);
    this.aim.y = H.y;
    this.aim.z = H.z;
    this.from.x = this.aim.x + side * 1.2;
    this.from.y = this.aim.y + ABSX.meteorY;
    this.from.z = this.aim.z - ABSX.meteorZ;
    Object.assign(this.pos, this.from);
  }

  /** Lo que se ha acercado (0 a 1). */
  get k(): number {
    return Math.min(1, this.t / this.T);
  }

  /** Lo lejos que te queda la cabeza de donde da (m; lo de altura cuenta algo menos). */
  private away(H: { x: number; y: number; z: number }): number {
    return Math.hypot(H.x - this.aim.x, H.z - this.aim.z, (H.y - this.aim.y) * 0.6);
  }

  update(dt: number, env: ArcsEnv, _body: AbsBody, _hands: AbsHands, playing: boolean): AbsOutcome | null {
    this.beep = 0;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.aimAt(env);
      return null;
    }
    this.t += dt;
    const k = this.k, F = this.from, A = this.aim, H = env.head;
    // (cae cada vez más deprisa, en curva)
    this.pos.x = F.x + (A.x - F.x) * k;
    this.pos.z = F.z + (A.z - F.z) * k;
    this.pos.y = F.y + (A.y - F.y) * k * k;
    const bad = this.away(H) < ABSX.meteorR;
    this.danger = !this.judged && k > 0.5 && bad;
    if (this.danger) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        this.warnT = 0.16;
        this.beep = 1 + k * 0.5;
      }
    }
    if (this.t > this.T + 1) this.alive = false;
    if (this.judged || k < 1) return null;
    this.judged = true;
    if (!playing) return null;
    const o = outcome(A.x, A.y, A.z);
    return bad ? hurt(o, `¡Rueda la cabeza a la ${this.side > 0 ? 'izquierda' : 'derecha'}!`) : pass(o, this.away(H) > ABSX.meteorR + 0.08, '¡Esquivado!');
  }
}

// ---------------------------------------------------------------------------------------------- 6. el escudo

/** Tres bolas de plasma seguidas hacia tu cara: se paran aguantando medio tumbado y con los brazos arriba, delante de la cara
 * (las manos que se ven; sin ninguna, solo cuenta la altura). Todas paradas, una repetición; si pasa una, te da. */
export class AbsShield implements AbsChallenge {
  readonly kind = 'shield' as const;
  t = 0;
  judged = false;
  alive = true;
  danger = false;
  beep = 0;
  readonly n = ABSX.shieldN;
  /** Cuándo llega cada bola (s) y si ya llegó. */
  readonly at: number[] = [];
  readonly done: boolean[] = [];
  /** De dónde sale cada una (en la arena). */
  readonly from: { x: number; y: number; z: number }[] = [];
  /** Lo de este fotograma: si el escudo está puesto (medio tumbado y los brazos arriba) y la bola parada o que te da (−1). */
  up = false;
  blockI = -1;
  hitI = -1;
  private bad = '';
  private warnT = 0;

  /** `wait`: lo que espera antes de lanzar la primera (s: para llegarte cuando llegaría lo que sale con ellas). */
  constructor(env: ArcsEnv, wait = 0) {
    for (let i = 0; i < this.n; i++) {
      this.at.push(wait + ABSX.shieldFly + i * ABSX.shieldEvery);
      this.done.push(false);
      this.from.push({ x: (i - 1) * 0.55, y: 1.3 + 0.25 * (i % 2), z: -env.arenaDepth + 1.5 });
    }
  }

  /** Lo que lleva volando la bola i (0, al salir; 1, al llegar; <0, aún no ha salido). */
  k(i: number): number {
    return (this.t - (this.at[i] - ABSX.shieldFly)) / ABSX.shieldFly;
  }

  /** ¿Escudo puesto? Y si no, qué falta. */
  private guard(H: { x: number; y: number; z: number }, body: AbsBody, hands: AbsHands): string {
    const f = body.f(H.y);
    if (f < ABSX.shieldLo) return '¡Incorpórate a media altura!';
    if (f > ABSX.shieldHi) return '¡No te sientes: a media altura!';
    for (const h of [hands.l, hands.r]) if (h.ok && !(h.y > H.y - 0.15 && h.z < H.z - 0.1)) return '¡Brazos arriba, delante de la cara!';
    return '';
  }

  update(dt: number, env: ArcsEnv, body: AbsBody, hands: AbsHands, playing: boolean): AbsOutcome | null {
    this.t += dt;
    this.beep = 0;
    this.blockI = this.hitI = -1;
    const H = env.head, why = this.guard(H, body, hands);
    this.up = !why;
    let left = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.done[i]) continue;
      if (this.t >= this.at[i]) {
        this.done[i] = true;
        if (why) {
          if (!this.bad) this.bad = why;
          this.hitI = i;
        } else this.blockI = i;
      } else left++;
    }
    const soon = this.at.some((a, i) => !this.done[i] && a - this.t < 0.9);
    this.danger = !this.judged && soon && !!why;
    if (this.danger) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        this.warnT = 0.2;
        this.beep = 1.2;
      }
    }
    if (this.t > this.at[this.n - 1] + 0.8) this.alive = false;
    if (this.judged || left) return null;
    this.judged = true;
    if (!playing) return null;
    const o = outcome(H.x, H.y, H.z - 0.35);
    return this.bad ? hurt(o, this.bad) : pass(o, true, '¡Bloqueado!');
  }
}

// ---------------------------------------------------------------------------------------------- 3. los bichos

export type BugState = 'in' | 'wait' | 'wind' | 'bite' | 'down' | 'gone';
export interface Bug {
  /** Dónde se planta (en la arena), su estado y desde cuándo, su vida y cuándo muerde (s del reto). */
  x: number;
  y: number;
  z: number;
  st: BugState;
  st0: number;
  hp: number;
  biteAt: number;
}

/** Dos o tres bichos que se plantan sobre tus piernas (uno a cada lado y, si son tres, en el centro): cada abdominal rápido
 * lanza un rayo desde cada mano. Si no los derribas, muerden uno tras otro (el primero quita una vida y
 * la racha; los demás, solo se van). Todos derribados, una repetición. */
export class AbsBugs implements AbsChallenge {
  readonly kind = 'bugs' as const;
  t = 0;
  judged = false;
  alive = true;
  danger = false;
  beep = 0;
  readonly bugs: Bug[] = [];
  /** Lo que ha pasado en este fotograma (para lo que se ve y se oye). */
  readonly ev: { t: 'wind' | 'bite' | 'down'; i: number }[] = [];
  private bitten = false;

  constructor(n: number, body: AbsBody, env: ArcsEnv, rnd: () => number) {
    // (de frente y a tu derecha: a la izquierda está el panel de indicaciones, que tapaba al de ese lado)
    const H = env.head, X = n === 3 ? [0.14, 1, 0.55] : [0.16, 0.95];
    for (let i = 0; i < n; i++)
      this.bugs.push({ x: X[i], y: body.sit + 0.2 + 0.2 * rnd() + (i === 2 ? 0.35 : 0), z: H.z - 1.5 - 0.35 * (i % 2) - (i === 2 ? 0.9 : 0), st: 'in', st0: 0, hp: 1, biteAt: ABSX.bugsIn + ABSX.bugsBite + i * ABSX.bugsEvery });
  }

  /** ¿Se le puede disparar? (ya plantado o llegando, y vivo) */
  live(i: number): boolean {
    const s = this.bugs[i].st;
    return s === 'in' || s === 'wait' || s === 'wind';
  }

  /** Le da tu rayo (`dmg`): ¿derribado? */
  shoot(i: number, dmg: number): boolean {
    const B = this.bugs[i];
    if (!B || !this.live(i)) return false;
    B.hp -= dmg;
    if (B.hp > 0) return false;
    this.go(i, 'down');
    this.ev.push({ t: 'down', i });
    return true;
  }

  private go(i: number, st: BugState): void {
    this.bugs[i].st = st;
    this.bugs[i].st0 = this.t;
  }

  update(dt: number, env: ArcsEnv, _body: AbsBody, _hands: AbsHands, playing: boolean): AbsOutcome | null {
    this.t += dt;
    this.beep = 0;
    this.ev.length = 0;
    this.danger = false;
    const H = env.head;
    this.bugs.forEach((B, i) => {
      if (B.st === 'in' && this.t >= ABSX.bugsIn) this.go(i, 'wait');
      else if (B.st === 'wait' && this.t >= B.biteAt - 0.8) {
        this.go(i, 'wind');
        this.ev.push({ t: 'wind', i });
      } else if (B.st === 'wind' && this.t >= B.biteAt) {
        this.go(i, 'bite');
        this.ev.push({ t: 'bite', i });
        if (!this.bitten && playing) this.bitten = true;
      } else if (B.st === 'bite' && this.t - B.st0 > 0.9) this.go(i, 'gone');
      if (B.st === 'wind') this.danger = true;
    });
    if (this.bugs.every((B) => (B.st === 'down' && this.t - B.st0 > 1.2) || B.st === 'gone')) this.alive = false;
    if (this.judged || this.bugs.some((_, i) => this.live(i))) return null;
    this.judged = true;
    if (!playing) return null;
    const o = outcome(H.x, H.y, H.z - 0.3);
    return this.bitten ? hurt(o, '¡Abdominal explosivo: la onda los revienta!') : pass(o, true, '¡Bichos fuera!');
  }
}

// ---------------------------------------------------------------------------------------------- 7. el remo

/** El remo: cada abdominal (rápido, más) empuja la barca; sin remar, vuelve despacio a la corriente. `v`, lo deprisa que va
 * todo (× la de siempre). */
export class AbsRow {
  v: number = ABSX.rowMin;
  step(dt: number, up: boolean, fast: boolean): void {
    if (up) this.v = Math.min(ABSX.rowMax, this.v + ABSX.rowPush * (fast ? 1.4 : 1));
    this.v += (ABSX.rowMin - this.v) * Math.min(1, dt / ABSX.rowTau);
  }
  reset(): void {
    this.v = ABSX.rowMin;
  }
}

// ---------------------------------------------------------------------------------------------- 2. el jefe

export const ABOSS = {
  /** Lo que tarda en llegar (s), en echarse atrás (s), lo que vuela lo que lanza (s), el respiro entre lanzamientos (s) y lo que
   * dura mareado (s). */
  intro: 2.2,
  wind: 0.8,
  fly: 1.5,
  rest: 0.8,
  dizzy: 5,
  /** Lanzamientos por ronda de ataque, golpes para derrotarlo (en la última oleada, uno más) y lo que hay que apartarse de la
   * piedra de un lado (m). */
  throws: 3,
  hits: 2,
  sideR: 0.16,
  /** Dónde está: lo que se aleja por delante de ti (m). */
  dist: 7,
};
export type AbossShot = 'high' | 'low' | 'side';
export type AbossState = 'off' | 'intro' | 'wind' | 'fly' | 'rest' | 'dizzy' | 'down';
export type AbossEv = { t: 'appear' } | { t: 'wind'; shot: AbossShot } | { t: 'throw'; shot: AbossShot } | { t: 'dodge'; shot: AbossShot } | { t: 'burn'; shot: AbossShot; say: string } | { t: 'dizzy' } | { t: 'recover' } | { t: 'hit'; left: number } | { t: 'down' };

/** Lo que mira de ti: tu cabeza (en la arena), si acabas de hacer un abdominal explosivo (rápido) o uno cualquiera, y si se juega. */
export interface AbossEnv {
  x: number;
  y: number;
  strike: boolean;
  rep: boolean;
  playing: boolean;
}

/** El jefe del final de cada oleada: se planta al fondo de la pista y lanza, por turnos, **alta** (pasa a la altura de la cara
 * de medio tumbado: túmbate), **baja** (rueda por el suelo: incorpórate) y **a un lado** (a tu cara, algo a un lado: aparta la
 * cabeza al otro, un oblicuo). Tras tres, se marea: **un abdominal explosivo** le da. Si no, se recupera; tras dos veces, vale
 * cualquier abdominal (la pelea siempre se acaba). A los golpes que aguanta (`nHits`), derrotado. Si te da, una vida y la racha. */
export class AbsBoss {
  st: AbossState = 'off';
  t = 0;
  shot: AbossShot = 'high';
  /** El lado de la piedra de un lado (+1, a tu derecha) y dónde da (x). */
  side: 1 | -1 = 1;
  aimX = 0;
  thrown = 0;
  hits = 0;
  nHits: number = ABOSS.hits;
  private missed = 0;
  private turn = 0;
  readonly ev: AbossEv[] = [];

  constructor(private readonly rnd: () => number = Math.random) {}

  /** ¿Pelea? (mientras, la oleada no acaba) */
  get on(): boolean {
    return this.st !== 'off' && this.st !== 'down';
  }

  /** Sale (con los golpes que aguanta). */
  start(nHits: number): void {
    Object.assign(this, { thrown: 0, hits: 0, missed: 0, turn: 0, nHits });
    this.go('intro');
    this.ev.push({ t: 'appear' });
  }

  stop(): void {
    this.st = 'off';
    this.t = 0;
  }

  /** La altura de lo que lanza (en la arena): la alta, a media altura; la baja, rodando; la de un lado, a tu cara. */
  shotY(body: AbsBody): number {
    return this.shot === 'high' ? body.y(ABS.beamF) + 0.08 : this.shot === 'low' ? Math.max(0.12, body.y(ABS.waveF) - 0.12) : body.y(0.45);
  }

  /** ¿Lo esquivas con la cabeza donde está? Y si no, qué hay que hacer. */
  private wrong(E: AbossEnv, body: AbsBody): string {
    const F = ABS.face;
    if (this.shot === 'high') return E.y + F > body.y(ABS.beamF) ? '¡Túmbate!' : '';
    if (this.shot === 'low') return E.y - F < body.y(ABS.waveF) ? '¡Incorpórate!' : '';
    return Math.abs(E.x - this.aimX) < ABOSS.sideR ? `¡Aparta la cabeza a la ${this.side > 0 ? 'izquierda' : 'derecha'}!` : '';
  }

  step(dt: number, E: AbossEnv, body: AbsBody): void {
    if (this.st === 'down') this.t += dt; // (derrotado: el reloj sigue, que el jefe se vaya y la cascada se aleje)
    if (this.st === 'off' || this.st === 'down' || !E.playing) return;
    this.t += dt;
    switch (this.st) {
      case 'intro':
        if (this.t >= ABOSS.intro) this.windUp(E);
        break;
      case 'wind':
        if (this.t >= ABOSS.wind) {
          this.go('fly');
          this.ev.push({ t: 'throw', shot: this.shot });
        }
        break;
      case 'fly':
        if (this.t >= ABOSS.fly) {
          const w = this.wrong(E, body);
          this.thrown++;
          this.ev.push(w ? { t: 'burn', shot: this.shot, say: w } : { t: 'dodge', shot: this.shot });
          this.go('rest');
        }
        break;
      case 'rest':
        if (this.t >= ABOSS.rest) {
          if (this.thrown >= ABOSS.throws) {
            this.go('dizzy');
            this.ev.push({ t: 'dizzy' });
          } else this.windUp(E);
        }
        break;
      case 'dizzy':
        if (E.strike || (this.missed >= 2 && E.rep)) {
          this.hits++;
          if (this.hits >= this.nHits) {
            this.go('down');
            this.ev.push({ t: 'down' });
          } else {
            this.ev.push({ t: 'hit', left: this.nHits - this.hits });
            this.thrown = 0;
            this.go('rest');
          }
        } else if (this.t >= ABOSS.dizzy) {
          this.missed++;
          this.thrown = 0;
          this.ev.push({ t: 'recover' });
          this.go('rest');
        }
        break;
    }
  }

  private go(st: AbossState): void {
    this.st = st;
    this.t = 0;
  }

  private windUp(E: AbossEnv): void {
    const order: AbossShot[] = ['high', 'low', 'side'];
    this.shot = order[this.turn++ % 3];
    if (this.shot === 'side') {
      this.side = this.rnd() < 0.5 ? -1 : 1;
      this.aimX = clamp(E.x + this.side * 0.05, -0.35, 0.35);
    }
    this.go('wind');
    this.ev.push({ t: 'wind', shot: this.shot });
  }
}

/** Lo que se dice en la pelea (las órdenes del jefe sí se dicen: regla del usuario). */
export const ABOSS_SAY = {
  appear: '¡EL JEFE! Esquiva lo que lanza',
  dizzy: '¡Mareado! Abdominal explosivo',
  recover: 'Se ha recuperado…',
  down: '¡JEFE DERROTADO!',
};
