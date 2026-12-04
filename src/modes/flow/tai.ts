/**
 * Flow taichí (elegido por el usuario: «otra modalidad taichí», dos cintas, una por mano, que llegan hacia ti al ritmo de la
 * música y que hay que ir acompañando con las manos; con brazos y piernas: las cintas bajan y se abren y piden sentadilla o
 * zancada, lenta y controlada). La lógica, sin IWSDK (se prueba en tests/unit/flow-tai.test.ts):
 *
 * - **Las figuras** (`TAI_MOVES`): las del taichí, adaptadas: las manos como nubes, abrir la crin del caballo (con zancada a un
 *   lado), los círculos grandes, bajar a la sentadilla y subir, empujar, la grulla… Cada una, unos pasos (posturas de las dos
 *   manos) que se encadenan suaves (curvas, sin esquinas), un paso cada 2, 4 u 8 pulsos (unos 2,6 s; si la canción va
 *   deprisa: el taichí es lento).
 * - **Las cintas** pasan por el plano de las manos (`TAI.handZ` por delante de los ojos): cada mano tiene que ir encima de la
 *   suya (a menos de `TAI.tol`); lo que se ve por delante es lo que viene.
 * - **Cada paso** cuenta como una repetición si las dos manos fueron encima la mayor parte (`TAI.need`); en los pasos bajos,
 *   además, bajando de verdad con las piernas (la cabeza).
 *
 * Las posturas, respecto a tu cuerpo: `u` a tu derecha (× tu brazo) e `y` (× tu altura de los ojos), para que valgan a
 * cualquiera; **a tu medida** (pedido del usuario: «una calibración inicial de la envergadura de brazos para saber cuánto
 * tienen que abrirse los raíles»): antes de empezar, los brazos en cruz y luego arriba (`SpanCal`); lo de arriba de la
 * cabeza, hasta donde llegas.
 *
 * **Para relajarse** (pedido del usuario: «la idea en taichí será relajarse, estirar y respirar, soltar músculo»): lento
 * (un paso cada cuatro pulsos), con **estiramientos que se aguantan** (la postura se queda quieta un paso: la cinta va
 * recta) y **la respiración marcada**: al abrir y subir, se toma el aire; al cerrar y bajar, se suelta (`TaiRun.breath`).
 */

/** Los números (m, s, fracciones). */
export const TAI = {
  /** El plano de las manos (m por delante de los ojos), lo cerca de la cinta que hay que llevar la mano (m: «Flow: precisión
   * de las cintas») y lo deprisa que vienen (m/s): se ven `ahead` s antes. */
  handZ: 0.42, tol: 0.14, speed: 3.6, ahead: 4,
  /** Lo que dura un paso (s, más o menos: lo más cerca de esto con 2, 4 u 8 pulsos; pedido del usuario: «extremadamente
   * lentos… ligeramente más rápido»: antes, cuatro pulsos y a medio tiempo, casi 5 s) y lo que hay que ir encima en cada paso
   * (fracción). */
  stepS: 2.6, need: 0.45,
  /** Lo que se perdona además del margen (m; pedido del usuario: «tiene que ser más indulgente… parece que exige una precisión
   * máxima»). */
  slack: 0.12, // (insistido por el usuario: «sigue siendo demasiado exigente… la mano tiene que estar ya casi fuera del flujo»;
  // con la cinta doblándose hacia la mano, se veía dentro y no contaba: ahora cuenta todo lo que se ve encima, desde la palma)
  /** El latido de las estelas con la música: como poco, este tiempo (s; con la canción rápida, cada 2, 4 u 8 pulsos). */
  pulseMin: 1.5,
  /** La ondulación de las cintas entre postura y postura (m; pedido del usuario: «con más ondulaciones»): una ese suave que
   * empieza y acaba quieta en cada postura; en los estiramientos que se aguantan, apenas. */
  wave: 0.07, waveHeld: 0.25,
  /** El brazo sin medir (m, × tu altura de los ojos), lo que es del brazo medido (× media envergadura: lo que se abre sin
   * estirar del todo), lo que tiene que bajar la cabeza en un paso bajo (× la bajada de tu sentadilla) y lo que queda por
   * debajo de tus manos arriba (m). */
  arm: 0.42, armOfSpan: 0.78, lowDown: 0.5, topGap: 0.06,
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
    // estirar hacia el cielo: las manos suben juntas por delante hasta arriba, se aguanta, y bajan abriéndose por los lados
    name: 'Estirar hacia el cielo',
    legs: false,
    steps: [
      { lu: -0.3, ly: 0.75, ru: 0.3, ry: 0.75 },
      { lu: -0.12, ly: 1.2, ru: 0.12, ry: 1.2 },
      { lu: -0.12, ly: 1.2, ru: 0.12, ry: 1.2 },
      { lu: -1, ly: 0.82, ru: 1, ry: 0.82 },
    ],
  },
  {
    // el estiramiento lateral: un brazo por encima de la cabeza hacia el otro lado, se aguanta, y al otro lado
    name: 'Estiramiento lateral',
    legs: false,
    steps: [
      { lu: 0.05, ly: 1.15, ru: 0.6, ry: 0.6 },
      { lu: 0.05, ly: 1.15, ru: 0.6, ry: 0.6 },
      { lu: -0.6, ly: 0.6, ru: -0.05, ry: 1.15 },
      { lu: -0.6, ly: 0.6, ru: -0.05, ry: 1.15 },
    ],
  },
  {
    // abrir el pecho: los brazos abiertos del todo a la altura de los hombros, se aguanta, y se cierran
    name: 'Abrir el pecho',
    legs: false,
    steps: [
      { lu: -0.2, ly: 0.82, ru: 0.2, ry: 0.82 },
      { lu: -1.3, ly: 0.86, ru: 1.3, ry: 0.86 },
      { lu: -1.3, ly: 0.86, ru: 1.3, ry: 0.86 },
      { lu: -0.2, ly: 0.8, ru: 0.2, ry: 0.8 },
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

/** Lo que dura un paso (s): 2, 4 u 8 pulsos, lo más cerca de `TAI.stepS` (siempre en un pulso de la música). */
export const taiStep = (beat: number): number => {
  const b = Math.max(0.2, beat);
  let best = b * 2;
  for (const n of [4, 8]) if (Math.abs(b * n - TAI.stepS) < Math.abs(best - TAI.stepS)) best = b * n;
  return best;
};

// la altura de una postura: hasta los ojos, × tu altura; por encima, hasta donde llegan tus manos (1,2 = arriba del todo)
const yOf = (ly: number, ref: number, fit?: TaiFit): number => {
  if (ly <= 1 || !fit) return ly * ref;
  return ref + Math.min(1, (ly - 1) / 0.2) * Math.max(0.1, fit.top - TAI.topGap - ref);
};

// Catmull-Rom (las curvas pasan por cada postura, sin esquinas)
const cr = (a: number, b: number, c: number, d: number, k: number): number => {
  const k2 = k * k, k3 = k2 * k;
  return 0.5 * (2 * b + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k2 + (-a + 3 * b - 3 * c + d) * k3);
};

/** Tu medida: el brazo (m: lo que vale `u` = 1) y hasta dónde llegan tus manos arriba (m sobre el suelo). Sin medir, de tu
 * altura. */
export interface TaiFit {
  arm: number;
  top: number;
}
export const fitOf = (ref: number): TaiFit => ({ arm: TAI.arm * ref, top: ref + 0.42 });
/** De la envergadura medida (m, de mano a mano en cruz) y de las manos arriba (m), tu medida. */
export const fitFrom = (span: number, top: number): TaiFit => ({ arm: (span / 2) * TAI.armOfSpan, top });

/** Dónde pasa cada cinta en el instante `t` (s): las dos manos en metros (`u` a tu derecha, `y` sobre el suelo), a tu medida
 * (`fit`; sin ella, de tu altura). */
export function taiAt(keys: TaiKey[], t: number, ref: number, out: { lu: number; ly: number; ru: number; ry: number; low: boolean }, fit?: TaiFit): typeof out {
  const n = keys.length;
  if (!n) return out;
  let i = 0;
  while (i < n - 2 && keys[i + 1].t <= t) i++;
  const A = keys[Math.max(0, i - 1)].p, B = keys[i].p, C = keys[Math.min(n - 1, i + 1)].p, D = keys[Math.min(n - 1, i + 2)].p;
  const span = Math.max(1e-3, keys[Math.min(n - 1, i + 1)].t - keys[i].t), k = Math.max(0, Math.min(1, (t - keys[i].t) / span));
  const arm = fit ? fit.arm : TAI.arm * ref;
  out.lu = cr(A.lu, B.lu, C.lu, D.lu, k) * arm;
  out.ru = cr(A.ru, B.ru, C.ru, D.ru, k) * arm;
  out.ly = yOf(cr(A.ly, B.ly, C.ly, D.ly, k), ref, fit);
  out.ry = yOf(cr(A.ry, B.ry, C.ry, D.ry, k), ref, fit);
  // la ondulación: una ese que se abre y se cierra entre las dos posturas (quieta en cada una), en espejo en las dos manos
  const held = B.lu === C.lu && B.ly === C.ly && B.ru === C.ru && B.ry === C.ry;
  const w = TAI.wave * (held ? TAI.waveHeld : 1) * Math.sin(Math.PI * k), s1 = Math.sin(2 * Math.PI * k), c1 = Math.cos(2 * Math.PI * k);
  out.lu -= w * s1;
  out.ru += w * s1;
  out.ly += w * 0.8 * c1 * Math.sin(Math.PI * k);
  out.ry += w * 0.8 * c1 * Math.sin(Math.PI * k);
  // (bajo: entre las dos posturas bajas, o llegando a una)
  out.low = (!!B.low && k < 0.7) || (!!C.low && k > 0.3);
  return out;
}

/** Lo que pasa: un paso bien hecho (o no) y lo que dice. */
export interface TaiEv {
  /** Un paso bien hecho (o no) y, al empezar cada paso, la respiración: tomar el aire, soltarlo o aguantar. */
  k: 'step' | 'miss' | 'breath';
  breath?: Breath;
  /** De qué mano iba mal (0, 1; 2 las dos; -1 ninguna) y si faltó bajar con las piernas. */
  hand: number;
  legs: boolean;
  move: number;
  pts: number;
}

export type Breath = 'in' | 'out' | 'hold';

/** Lo abierta y alta que va una postura (para la respiración: se toma el aire al abrir y subir). */
const openOf = (p: Pose): number => (p.ly + p.ry) / 2 + 0.25 * Math.abs(p.ru - p.lu);
/** La respiración de un paso: de una postura a la siguiente. */
export function breathOf(a: Pose, b: Pose): Breath {
  const d = openOf(b) - openOf(a);
  return d > 0.03 ? 'in' : d < -0.03 ? 'out' : 'hold';
}

/**
 * La vibración de cada mando en el taichí (pedido del usuario: «cuando el usuario tiene la mano bien colocada, el mando debe
 * vibrar de forma persistente y relativamente intensa…»; y luego: «sigo notando que los mandos vibran poco cuando la mano está
 * tocando en su mayor parte el flujo; solo debe hacer movimiento pulsátil cuando ya está prácticamente fuera del flujo, no
 * antes, y parar si la separa a unos 5 cm mínimo»): de lo lejos que va la mano (`d`, m) y del margen (`tol`, m: lo que cuenta
 * como encima), lo fuerte (0-1), lo que dura cada toque (s) y cada cuánto (s); null, nada. Dentro del margen, seguida y
 * fuerte; en los `HAPTIC.fade` m de fuera, latidos cada vez más espaciados y flojos; más lejos, nada.
 */
export const HAPTIC = { strong: 0.9, cont: 0.06, fade: 0.07, pulse: 0.7, weak: 0.3, fast: 0.12, slow: 0.4 };
export function taiBuzz(d: number, tol: number): { k: number; dur: number; every: number } | null {
  if (!Number.isFinite(d)) return null;
  if (d <= tol) return { k: HAPTIC.strong, dur: HAPTIC.cont * 1.4, every: HAPTIC.cont };
  const f = (d - tol) / HAPTIC.fade;
  if (f >= 1) return null;
  // (saliéndose: latidos, de seguidos a espaciados, y cada vez más flojos)
  const every = HAPTIC.fast + (HAPTIC.slow - HAPTIC.fast) * f;
  return { k: HAPTIC.pulse + (HAPTIC.weak - HAPTIC.pulse) * f, dur: 0.05, every };
}

/** La partida de taichí: lo que llevas encima de cada cinta en el paso de ahora, la racha y los puntos. */
export class TaiRun {
  keys: TaiKey[] = [];
  readonly ev: TaiEv[] = [];
  readonly at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };
  /** ¿Cada mano, encima de su cinta, ahora? */
  readonly on = [false, false];
  /** Lo lejos que va cada mano de su estela (m; NaN, sin verla): para la vibración. */
  readonly dist = [NaN, NaN];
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
  /** Tu medida (sin medir, de tu altura). */
  fit: TaiFit | null = null;
  /** La respiración del paso de ahora y lo que lleva de él (de 0 a 1). */
  breath: Breath = 'hold';
  phase = 0;

  load(keys: TaiKey[]): void {
    this.keys = keys;
    this.step = 1;
    this.inT[0] = this.inT[1] = this.allT = 0;
    this.lowOk = this.lowNeed = false;
  }
  get done(): boolean {
    return this.step >= this.keys.length;
  }

  /** El taichí sin fin (pedido del usuario: «no tiene sentido que haya oleadas, porque no hay nada que ganar; debe ser
   * continuo»): si quedan pocos pasos, añade otra tanda tras el último (sin su postura de reposo) y olvida los ya pasados. */
  more(beat: number, legs: boolean, rnd: () => number, min = 8): void {
    if (!this.keys.length || this.keys.length - this.step > min) return;
    const last = this.keys[this.keys.length - 1], add = taiChart(last.t + taiStep(beat), beat, 16, legs, rnd);
    add.shift();
    this.keys.push(...add);
    if (this.step > 24) {
      const cut = this.step - 12;
      this.keys.splice(0, cut);
      this.step -= cut;
    }
  }
  get move(): number {
    return this.keys[Math.min(this.keys.length - 1, this.step)]?.move ?? -1;
  }

  /** Un fotograma: las manos (`L`, `R`: si se ven, a tu derecha y de alto, m) y la cabeza (de alto, m); `ref`, tu altura de
   * pie, y `depth`, la bajada de tu sentadilla. */
  update(t: number, dt: number, L: { ok: boolean; u: number; y: number }, R: { ok: boolean; u: number; y: number }, hy: number, ref: number, depth: number): TaiEv[] {
    this.ev.length = 0;
    if (this.done) return this.ev;
    const A = taiAt(this.keys, t, ref, this.at, this.fit ?? undefined);
    const k0 = this.keys[this.step - 1], k1 = this.keys[this.step];
    this.phase = Math.max(0, Math.min(1, (t - k0.t) / Math.max(1e-3, k1.t - k0.t)));
    if (this.allT === 0 && t >= k0.t) {
      // (al empezar el paso: cómo se respira en él)
      this.breath = breathOf(k0.p, k1.p);
      this.ev.push({ k: 'breath', breath: this.breath, hand: -1, legs: true, move: k1.move, pts: 0 });
    }
    // (una mano que las gafas no ven no se juzga: se da por buena)
    this.dist[0] = L.ok ? Math.hypot(L.u - A.lu, L.y - A.ly) : NaN;
    this.dist[1] = R.ok ? Math.hypot(R.u - A.ru, R.y - A.ry) : NaN;
    this.on[0] = !L.ok || this.dist[0] < this.tol + TAI.slack;
    this.on[1] = !R.ok || this.dist[1] < this.tol + TAI.slack;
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

/**
 * La medida de tus brazos (pedido del usuario: «una calibración inicial de la envergadura»): primero **los brazos en cruz** (las
 * dos manos a la vista, a la altura de los hombros, bien separadas y quietas un momento: de mano a mano, la envergadura) y
 * luego **arriba** (las dos manos por encima de la cabeza, quietas: hasta dónde llegas). Si las gafas no ven las manos en un
 * rato, se sigue con tu altura (nunca se queda esperando).
 */
export const SPAN = {
  /** Lo que tienen que estar de quietas (s, m/s), separadas en cruz (× tu altura de los ojos), a la altura de los hombros (m,
   * por debajo de los ojos, más o menos) y, arriba, por encima de los ojos (m); lo que se espera a las manos (s). */
  still: 1, slow: 0.12, wide: 0.75, shoulder: 0.2, shoulderTol: 0.3, up: 0.12, wait: 9,
  /** Lo que la mano pasa de la muñeca (m, a cada lado). */
  hand: 0.08,
} as const;

export class SpanCal {
  step: 'cross' | 'up' | 'done' = 'cross';
  span = 0;
  top = 0;
  /** Si se midió de verdad (o se siguió con tu altura). */
  measured = false;
  private t = 0;
  private hold = 0;
  private readonly last = [NaN, NaN, NaN, NaN];
  private acc = 0;
  private n = 0;

  /** Solo los brazos en cruz (`crossOnly`: al empezar cada ronda del Flow, pedido del usuario: «vale con brazos en cruz»). */
  private crossOnly = false;

  reset(crossOnly = false): void {
    this.crossOnly = crossOnly;
    this.step = 'cross';
    this.t = this.hold = this.acc = this.n = 0;
    this.span = this.top = 0;
    this.measured = false;
    this.last.fill(NaN);
  }

  /** Un fotograma con las dos manos (si se ven: a tu derecha y de alto, m) y tu altura de pie. Devuelve si acaba de pasar al
   * paso siguiente (para decirlo). */
  update(dt: number, L: { ok: boolean; u: number; y: number }, R: { ok: boolean; u: number; y: number }, ref: number): boolean {
    if (this.step === 'done') return false;
    this.t += dt;
    if (this.t > SPAN.wait) {
      // (sin manos a la vista: con tu altura)
      if (this.step === 'cross') this.span = 0;
      this.step = 'done';
      return true;
    }
    const ok = L.ok && R.ok;
    let v = Infinity;
    if (ok && !Number.isNaN(this.last[0]) && dt > 0) v = Math.max(Math.hypot(L.u - this.last[0], L.y - this.last[1]), Math.hypot(R.u - this.last[2], R.y - this.last[3])) / dt;
    if (ok) {
      this.last[0] = L.u;
      this.last[1] = L.y;
      this.last[2] = R.u;
      this.last[3] = R.y;
    } else this.last.fill(NaN);
    const sh = ref - SPAN.shoulder;
    const good = ok && v < SPAN.slow && (this.step === 'cross'
      ? R.u - L.u > SPAN.wide * ref && Math.abs(L.y - sh) < SPAN.shoulderTol && Math.abs(R.y - sh) < SPAN.shoulderTol
      : L.y > ref + SPAN.up && R.y > ref + SPAN.up);
    if (!good) {
      this.hold = this.acc = this.n = 0;
      return false;
    }
    this.hold += dt;
    this.acc += this.step === 'cross' ? R.u - L.u + 2 * SPAN.hand : (L.y + R.y) / 2;
    this.n++;
    if (this.hold < SPAN.still) return false;
    if (this.step === 'cross') {
      this.span = this.acc / this.n;
      this.step = this.crossOnly ? 'done' : 'up';
      this.measured = this.crossOnly;
      this.t = 0;
    } else {
      this.top = this.acc / this.n;
      this.measured = true;
      this.step = 'done';
    }
    this.hold = this.acc = this.n = 0;
    this.last.fill(NaN);
    return true;
  }

  /** Tu medida: la medida (o lo que se midió) o, sin nada, de tu altura. */
  fit(ref: number): TaiFit {
    const f = fitOf(ref);
    return { arm: this.span > 0 ? (this.span / 2) * TAI.armOfSpan : f.arm, top: this.top > 0 ? this.top : f.top };
  }
}
