/**
 * Las series de Toques (RepArena XR): antes, un objetivo al azar cada «Separación», siempre al mismo paso: un metrónomo. Ahora vienen
 * en frases que piden un movimiento con principio y fin, y un respiro detrás:
 *  - **péndulo**: a un lado, al otro y al primero;
 *  - **escalera**: tres seguidos, cada uno más exigente (más abajo en la sentadilla y la flexión, más arriba en el abdominal);
 *  - **resorte**: abajo del todo y, de ahí, un salto;
 *  - **a dos manos**: los dos pulsadores del suelo (o las dos rodillas) a la vez; con el salto detrás, un burpee sin plancha;
 *  - **mate**: el aro del salto y, a la vez, un diamante en alto: se salta con el brazo arriba;
 *  - **bicicleta** y **tambor**: una mano y la otra, varias veces;
 *  - **aguante**: en la flexión y el abdominal, el aro que se queda dos segundos;
 *  - y el **remate**: el último de cada oleada, dorado, que vale el triple.
 * De media, la misma separación: lo que se aprieta dentro de una serie se descansa después (en el suelo, nunca menos de `TCH_FLOOR_GAP`).
 * El combinado conserva los movimientos y el orden elegidos: solo cambia su paso y su remate.
 * Lógica pura, sin IWSDK (con pruebas en tests/unit/touch-series.test.ts).
 */
import type { TouchSpec } from './wave.js';

/** Uno de una serie: su lado se dice respecto al de la serie (1, el mismo; −1, el contrario). */
type Step = Omit<TouchSpec, 'hp'>;
type Fig = (s: number) => Step[];

/** Lo que se aprietan los de una serie (veces la separación) y lo que se aguanta en el aro del aguante (s). */
const QUICK = 0.8, FAST = 0.72, HOLD = 2;

/** El último de la serie devuelve lo que se ha apretado en ella, para que la oleada dure lo mismo. */
function phrase(l: Step[]): Step[] {
  let owed = 0;
  for (let i = 0; i < l.length - 1; i++) {
    const w = l[i].wait ?? QUICK;
    l[i].wait = w;
    owed += 1 - w;
  }
  const last = l[l.length - 1];
  // (los que llegan a la vez que otro son un solo movimiento: no hace falta descansar por los dos)
  last.wait = (last.wait ?? 1) + owed - 0.5 * l.filter((x) => x.wait === 0).length;
  return l;
}

const both = (move: string, s: number): Step[] => [{ move, side: s, wait: 0 }, { move, side: -s }];
const ladder = (move: string, side?: number): Step[] => [0, 0.5, 1].map((lvl) => ({ move, lvl, ...(side ? { side } : {}) }));
const swing = (move: string, s: number, n: number, wait = QUICK): Step[] => Array.from({ length: n }, (_, i) => ({ move, side: i % 2 ? -s : s, wait: i < n - 1 ? wait : 1 }));

/** Las series de cada ejercicio, con su peso: las de la cabeza, las de las manos y las que usan las dos cosas (`mix`). */
export const SERIES: Record<string, { head: [Fig, number][]; hand: [Fig, number][]; mix?: [Fig, number][]; end: Fig }> = {
  slam: {
    head: [
      [(s) => [{ move: 'duck', side: s }], 2], [(s) => [{ move: 'lside', side: s }], 1], [(s) => [{ move: 'lfwd', side: s }], 2], [() => [{ move: 'jump' }], 1],
      [(s) => swing('lside', s, 3), 3], [(s) => ladder('duck', s), 2], [(s) => [{ move: 'duck', side: s, lvl: 1, wait: FAST }, { move: 'jump' }], 3],
    ],
    hand: [[(s) => [{ move: 'floor', side: s }], 2], [(s) => [{ move: 'low', side: s, wait: QUICK }, { move: 'reach', side: s }], 2], [(s) => swing('floor', s, 3, FAST), 2], [(s) => both('floor', s), 2]],
    mix: [[(s) => [...both('floor', s), { move: 'jump' }].map((x, i) => (i === 1 ? { ...x, wait: QUICK } : x)), 1]],
    end: (s) => [{ move: 'duck', side: s, lvl: 1, wait: FAST }, { move: 'jump', gold: true }],
  },
  jump: {
    head: [[() => [{ move: 'jump' }], 3], [() => [{ move: 'jump', wait: FAST }, { move: 'jump', wait: FAST }, { move: 'jump' }], 2], [() => [{ move: 'jump', wait: FAST }, { move: 'jump' }], 2]],
    hand: [[(s) => [{ move: 'reach', side: s }], 2], [(s) => swing('reach', s, 2), 2]],
    mix: [[(s) => [{ move: 'jump', wait: 0 }, { move: 'reach', side: s }], 2]],
    end: () => [{ move: 'jump', wait: FAST }, { move: 'jump', wait: FAST }, { move: 'jump', gold: true }],
  },
  pushup: {
    head: [[() => [{ move: 'push' }], 3], [(s) => swing('push', s, 3), 3], [() => ladder('push'), 2], [() => [{ move: 'push', lvl: 0.8, hold: HOLD }], 2]],
    hand: [],
    end: () => [{ move: 'push', lvl: 1, hold: HOLD, gold: true }],
  },
};
/** En los abdominales mandan los movimientos elegidos («Movimientos»). */
const ABS: Record<string, [Fig, number][]> = {
  crunch: [[() => [{ move: 'crunch' }], 3], [() => ladder('crunch'), 3], [() => [{ move: 'crunch', lvl: 0.5, hold: HOLD }], 2]],
  knee: [[(s) => [{ move: 'knee', side: s }], 2], [(s) => both('knee', s), 2]],
  side: [[(s) => [{ move: 'side', side: s }], 1], [(s) => swing('side', s, 3), 2]],
  twist: [[(s) => [{ move: 'twist', side: s }], 1], [(s) => swing('twist', s, 4), 3]],
};

const choose = <T>(l: [T, number][], rnd: () => number): T => {
  let r = rnd() * l.reduce((a, x) => a + x[1], 0);
  for (const [f, w] of l) if ((r -= w) <= 0) return f;
  return l[0][0];
};

/**
 * Las series de una oleada de `n` objetivos. hands: cuántos, de cada cien, se tocan con la mano («Diamantes para las manos»); abs: los
 * movimientos elegidos en los abdominales. null: este ejercicio no tiene series.
 */
export function touchSeries(ex: string, n: number, hands: number, abs: string[], rnd: () => number): TouchSpec[] | null {
  const S = SERIES[ex] ?? (ex === 'abs' ? { head: abs.includes('crunch') ? ABS.crunch : [], hand: ['knee', 'side', 'twist'].filter((m) => abs.includes(m)).flatMap((m) => ABS[m]), end: () => [{ move: 'crunch', lvl: 1, hold: HOLD, gold: true }] } : null);
  if (!S) return null;
  const head = S.head.length ? S.head : S.hand, hand = S.hand.length ? S.hand : S.head;
  if (!head.length) return null;
  const list: TouchSpec[] = [], put = (l: Step[]): void => {
    for (const x of phrase(l)) list.push({ hp: 1, ...x });
  };
  // (el remate, si la cabeza juega: el dorado es un aro)
  const end = S.head.length && (hands < 100 || !S.hand.length) ? S.end(rnd() < 0.5 ? -1 : 1) : [], body = Math.max(0, n - end.length);
  let side = rnd() < 0.5 ? -1 : 1, touched = 0, prev: Fig | null = null;
  while (list.length < body) {
    // (los de mano, repartidos: tocan cuando van por debajo de su parte)
    const byHand = hands >= 100 || (hands > 0 && touched < ((list.length + 1 + rnd()) * hands) / 100);
    const pool = byHand && S.hand.length ? (S.mix && hands < 100 ? [...hand, ...S.mix] : hand) : head;
    let f = choose(pool, rnd);
    if (f === prev) f = choose(pool, rnd);
    prev = f;
    side = -side;
    let l = f(side);
    // (si no cabe entera, uno suelto)
    if (l.length > body - list.length) l = l.slice(0, body - list.length).map((x) => ({ ...x, wait: x.wait === 0 ? 0 : undefined }));
    if (l[l.length - 1].wait === 0) l[l.length - 1].wait = undefined;
    touched += l.filter((x) => HANDS.includes(x.move)).length;
    put(l);
  }
  if (end.length) put(end.slice(-Math.min(n, end.length)));
  return list;
}
const HANDS = ['reach', 'knee', 'side', 'twist', 'low', 'floor'];

/** El combinado: los movimientos elegidos, en su orden, con un respiro al acabar cada vuelta, y el último, dorado si es de la cabeza. */
export function comboRhythm(list: TouchSpec[], round: number, isHead: (move: string) => boolean): TouchSpec[] {
  if (round > 1 && round <= 5)
    for (let i = 0; i < list.length; i += round) {
      const l = list.slice(i, i + round);
      phrase(l);
    }
  const last = list[list.length - 1];
  if (last && isHead(last.move) && last.move !== 'plank') last.gold = true;
  return list;
}
