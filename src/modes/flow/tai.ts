/**
 * Flow taichí (elegido por el usuario: «otra modalidad taichí», dos cintas, una por mano, que llegan hacia ti al ritmo de la
 * música y que hay que ir acompañando con las manos; con brazos y piernas: las cintas bajan y se abren y piden sentadilla o
 * zancada, lenta y controlada). La lógica, sin IWSDK (se prueba en tests/unit/flow-tai.test.ts):
 *
 * - **Las figuras** (`TAI_MOVES`): las del taichí, adaptadas: las manos como nubes, abrir la crin del caballo (con zancada a un
 *   lado), los círculos grandes, bajar a la sentadilla y subir, empujar, la grulla… Cada una, unos pasos (posturas de las dos
 *   manos) que se encadenan suaves (curvas, sin esquinas), un paso cada `TAI.beats` pulsos (a medio tiempo si la canción va
 *   deprisa: el taichí es lento).
 * - **Las cintas** pasan por el plano de las manos (`TAI.handZ` por delante de los ojos): cada mano tiene que ir encima de la
 *   suya (a menos de `TAI.tol`); lo que se ve por delante es lo que viene.
 * - **Cada paso** cuenta como una repetición si las dos manos fueron encima la mayor parte (`TAI.need`); en los pasos bajos,
 *   además, bajando de verdad con las piernas (la cabeza).
 *
 * Las posturas, respecto a tu cuerpo: `u` a tu derecha (× tu envergadura de un brazo) e `y` (× tu altura de los ojos), para
 * que valgan a cualquiera.
 */

/** Los números (m, s, fracciones). */
export const TAI = {
  /** El plano de las manos (m por delante de los ojos), lo cerca de la cinta que hay que llevar la mano (m: «Flow: precisión
   * de las cintas») y lo deprisa que vienen (m/s): se ven `ahead` s antes. */
  handZ: 0.42, tol: 0.14, speed: 2.2, ahead: 6,
  /** Pulsos por paso (a medio tiempo pasados `halfAt` pulsos por minuto) y lo que hay que ir encima en cada paso (fracción). */
  beats: 2, halfAt: 96, need: 0.6,
  /** El brazo (m, × tu altura de los ojos) y lo que tiene que bajar la cabeza en un paso bajo (× la bajada de tu sentadilla). */
  arm: 0.42, lowDown: 0.5,
} as const;

/** Una postura de las dos manos (izquierda y derecha: `u` × brazo, `y` × altura de los ojos) y si pide bajar. */
interface Pose {
  lu: number;
  ly: number;
  ru: number;
  ry: number;
  low?: boolean;
}

/** Las figuras: el nombre que se dice y sus posturas. */
export const TAI_MOVES: { name: string; legs: boolean; steps: Pose[] }[] = [
  {
    // las manos como nubes: una arriba delante de la cara y la otra abajo, que se cruzan de lado a lado
    name: 'Manos como nubes',
    legs: false,
    steps: [
      { lu: -0.2, ly: 0.92, ru: 0.6, ry: 0.62 },
      { lu: -0.7, ly: 0.8, ru: 0.1, ry: 0.6 },
      { lu: -0.6, ly: 0.62, ru: 0.2, ry: 0.92 },
      { lu: -0.1, ly: 0.6, ru: 0.7, ry: 0.8 },
    ],
  },
  {
    // los círculos grandes: las dos manos suben por los lados hasta arriba y bajan por delante
    name: 'Círculos grandes',
    legs: false,
    steps: [
      { lu: -0.35, ly: 0.55, ru: 0.35, ry: 0.55 },
      { lu: -1, ly: 0.85, ru: 1, ry: 0.85 },
      { lu: -0.4, ly: 1.18, ru: 0.4, ry: 1.18 },
      { lu: -0.15, ly: 0.8, ru: 0.15, ry: 0.8 },
    ],
  },
  {
    // bajar a la sentadilla con las manos delante y volver a subir abriéndolas
    name: 'Abrazar el árbol',
    legs: true,
    steps: [
      { lu: -0.3, ly: 0.78, ru: 0.3, ry: 0.78 },
      { lu: -0.35, ly: 0.5, ru: 0.35, ry: 0.5, low: true },
      { lu: -0.3, ly: 0.46, ru: 0.3, ry: 0.46, low: true },
      { lu: -0.8, ly: 0.9, ru: 0.8, ry: 0.9 },
    ],
  },
  {
    // abrir la crin del caballo: zancada a la izquierda, la mano izquierda se abre alta y la derecha baja (y al otro lado)
    name: 'Abrir la crin del caballo',
    legs: true,
    steps: [
      { lu: -0.2, ly: 0.7, ru: 0.2, ry: 0.85 },
      { lu: -1.25, ly: 0.72, ru: -0.25, ry: 0.5, low: true },
      { lu: -0.2, ly: 0.85, ru: 0.2, ry: 0.7 },
      { lu: 0.25, ly: 0.5, ru: 1.25, ry: 0.72, low: true },
    ],
  },
  {
    // empujar: las manos al pecho y adelante (aquí, juntas en el centro) y abrir
    name: 'Empujar la montaña',
    legs: false,
    steps: [
      { lu: -0.5, ly: 0.82, ru: 0.5, ry: 0.82 },
      { lu: -0.12, ly: 0.8, ru: 0.12, ry: 0.8 },
      { lu: -0.1, ly: 0.9, ru: 0.1, ry: 0.9 },
      { lu: -0.6, ly: 0.7, ru: 0.6, ry: 0.7 },
    ],
  },
  {
    // la grulla blanca: una mano arriba por encima de la cabeza y la otra abajo junto a la cadera, y cambio
    name: 'La grulla blanca',
    legs: false,
    steps: [
      { lu: -0.3, ly: 1.15, ru: 0.45, ry: 0.55 },
      { lu: -0.2, ly: 0.85, ru: 0.2, ry: 0.85 },
      { lu: -0.45, ly: 0.55, ru: 0.3, ry: 1.15 },
      { lu: -0.2, ly: 0.85, ru: 0.2, ry: 0.85 },
    ],
  },
  {
    // la zancada a un lado con los brazos abiertos (el arquero) y vuelta
    name: 'El arquero',
    legs: true,
    steps: [
      { lu: -0.3, ly: 0.82, ru: 0.3, ry: 0.82 },
      { lu: -1.4, ly: 0.62, ru: -0.4, ry: 0.68, low: true },
      { lu: -0.3, ly: 0.82, ru: 0.3, ry: 0.82 },
      { lu: 0.4, ly: 0.68, ru: 1.4, ry: 0.62, low: true },
    ],
  },
];

/** Un paso de la coreografía: cuándo (s), su postura y la figura. */
export interface TaiKey {
  t: number;
  p: Pose;
  move: number;
}

/** La coreografía de una oleada: `steps` pasos desde `t0` (s) con el pulso `beat` (s); con `legs`, también las figuras de
 * piernas. Cada figura, entera, y las figuras, al azar sin repetir la de antes. */
export function taiChart(t0: number, beat: number, steps: number, legs: boolean, rnd: () => number): TaiKey[] {
  const out: TaiKey[] = [], dt = taiStep(beat);
  const pool = TAI_MOVES.map((_, i) => i).filter((i) => legs || !TAI_MOVES[i].legs);
  let m = -1, i = 0;
  // (una postura de reposo para empezar: las manos delante, a media altura)
  out.push({ t: t0 - dt, p: { lu: -0.3, ly: 0.75, ru: 0.3, ry: 0.75 }, move: -1 });
  while (out.length < steps + 1) {
    let n = pool[Math.floor(rnd() * pool.length) % pool.length];
    if (n === m && pool.length > 1) n = pool[(pool.indexOf(n) + 1) % pool.length];
    m = n;
    for (const p of TAI_MOVES[n].steps) out.push({ t: t0 + i++ * dt, p, move: n });
  }
  return out;
}

/** Lo que dura un paso (s): `TAI.beats` pulsos, al doble si la canción va deprisa. */
export const taiStep = (beat: number): number => {
  const bpm = 60 / Math.max(0.2, beat);
  return beat * TAI.beats * (bpm > TAI.halfAt ? 2 : 1);
};

// Catmull-Rom (las curvas pasan por cada postura, sin esquinas)
const cr = (a: number, b: number, c: number, d: number, k: number): number => {
  const k2 = k * k, k3 = k2 * k;
  return 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k2 + (-a + 3 * b - 3 * c + d) * k3);
};

/** Dónde pasa cada cinta en el instante `t` (s): las dos manos en metros (`u` a tu derecha, `y` sobre el suelo). */
export function taiAt(keys: TaiKey[], t: number, ref: number, out: { lu: number; ly: number; ru: number; ry: number; low: boolean }): typeof out {
  const n = keys.length;
  if (!n) return out;
  let i = 0;
  while (i < n - 2 && keys[i + 1].t <= t) i++;
  const A = keys[Math.max(0, i - 1)].p, B = keys[i].p, C = keys[Math.min(n - 1, i + 1)].p, D = keys[Math.min(n - 1, i + 2)].p;
  const span = Math.max(1e-3, keys[Math.min(n - 1, i + 1)].t - keys[i].t), k = Math.max(0, Math.min(1, (t - keys[i].t) / span));
  const arm = TAI.arm * ref;
  out.lu = cr(A.lu, B.lu, C.lu, D.lu, k) * arm;
  out.ru = cr(A.ru, B.ru, C.ru, D.ru, k) * arm;
  out.ly = cr(A.ly, B.ly, C.ly, D.ly, k) * ref;
  out.ry = cr(A.ry, B.ry, C.ry, D.ry, k) * ref;
  // (bajo: entre las dos posturas bajas, o llegando a una)
  out.low = (!!B.low && k < 0.7) || (!!C.low && k > 0.3);
  return out;
}

/** Lo que pasa: un paso bien hecho (o no) y lo que dice. */
export interface TaiEv {
  k: 'step' | 'miss';
  /** De qué mano iba mal (0, 1; 2 las dos; -1 ninguna) y si faltó bajar con las piernas. */
  hand: number;
  legs: boolean;
  move: number;
  pts: number;
}

/** La partida de taichí: lo que llevas encima de cada cinta en el paso de ahora, la racha y los puntos. */
export class TaiRun {
  keys: TaiKey[] = [];
  readonly ev: TaiEv[] = [];
  readonly at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };
  /** ¿Cada mano, encima de su cinta, ahora? */
  readonly on = [false, false];
  private step = 0;
  private inT = [0, 0];
  private allT = 0;
  private lowOk = false;
  private lowNeed = false;
  combo = 0;
  best = 0;
  good = 0;
  bad = 0;
  score = 0;
  tol: number = TAI.tol;

  load(keys: TaiKey[]): void {
    this.keys = keys;
    this.step = 1;
    this.inT[0] = this.inT[1] = this.allT = 0;
    this.lowOk = this.lowNeed = false;
  }
  get done(): boolean {
    return this.step >= this.keys.length;
  }
  get move(): number {
    return this.keys[Math.min(this.keys.length - 1, this.step)]?.move ?? -1;
  }

  /** Un fotograma: las manos (`L`, `R`: si se ven, a tu derecha y de alto, m) y la cabeza (de alto, m); `ref`, tu altura de
   * pie, y `depth`, la bajada de tu sentadilla. */
  update(t: number, dt: number, L: { ok: boolean; u: number; y: number }, R: { ok: boolean; u: number; y: number }, hy: number, ref: number, depth: number): TaiEv[] {
    this.ev.length = 0;
    if (this.done) return this.ev;
    const A = taiAt(this.keys, t, ref, this.at);
    // (una mano que las gafas no ven no se juzga: se da por buena)
    this.on[0] = !L.ok || Math.hypot(L.u - A.lu, L.y - A.ly) < this.tol;
    this.on[1] = !R.ok || Math.hypot(R.u - A.ru, R.y - A.ry) < this.tol;
    if (t >= this.keys[0].t) {
      this.allT += dt;
      if (this.on[0]) this.inT[0] += dt;
      if (this.on[1]) this.inT[1] += dt;
      if (A.low) {
        this.lowNeed = true;
        if (ref - hy >= depth * TAI.lowDown) this.lowOk = true;
      }
    }
    // el paso acaba al llegar a su postura
    if (t >= this.keys[this.step].t) {
      const T = Math.max(1e-3, this.allT), l = this.inT[0] / T >= TAI.need, r = this.inT[1] / T >= TAI.need;
      const legs = !this.lowNeed || this.lowOk, move = this.keys[this.step].move;
      if (this.allT > 0.2) {
        if (l && r && legs) {
          this.good++;
          this.combo++;
          this.best = Math.max(this.best, this.combo);
          const pts = 40 * Math.min(4, 1 + Math.floor(this.combo / 8));
          this.score += pts;
          this.ev.push({ k: 'step', hand: -1, legs: true, move, pts });
        } else {
          this.bad++;
          this.combo = 0;
          this.ev.push({ k: 'miss', hand: !l && !r ? 2 : !l ? 0 : !r ? 1 : -1, legs, move, pts: 0 });
        }
      }
      this.step++;
      this.inT[0] = this.inT[1] = this.allT = 0;
      this.lowOk = this.lowNeed = false;
    }
    return this.ev;
  }
}
