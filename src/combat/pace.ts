/**
 * El ritmo al que salen los enemigos de Combate, a la medida de quien juega (RepArena XR). Lógica pura, con pruebas en
 * tests/unit/pace.test.ts.
 *
 * Antes salían al de una tabla (`repTimeOf`: lo que se supone que tarda una repetición) y siempre de uno en uno, a intervalos casi
 * iguales. Quien iba más despacio —o con más peso— acababa rodeado por bien que lo hiciera (en los curls la tabla decía 1,3 s; en las
 * grabaciones de las gafas del usuario, unos 2), y en los de piernas, que dan dos disparos por repetición, salían a la mitad de ese
 * ritmo y se pasaba media oleada sin nadie delante. Ahora:
 *  - `PaceMeter` mide en cada oleada lo que tardas de verdad en cada repetición (sin contar lo que esperas sin nadie delante, los
 *    descansos ni las pausas), lo que quita cada disparo tuyo y cuántos das por repetición. Cambia de una oleada a otra, nunca dentro,
 *    y se recuerda por ejercicio para la ronda siguiente (`PACE_KEY`);
 *  - `spawnPlan` reparte la oleada: a cada enemigo, el tiempo que te cuesta derribarlo, y en tandas de uno a tres con su respiro detrás;
 *  - y `fits` no deja salir a nadie más mientras no te dé tiempo a derribar a los que hay y al que saldría antes de que él llegue: quien
 *    no pierde el ritmo no se ve rodeado. El margen que queda, más corto cuanto más alto el rango.
 */
import { SHIELD_HITS } from './elite.js';
import { HELM } from './hatch.js';


/** Lo aprendido de cada ejercicio, en el navegador: { ejercicio: PaceRow }. */
export const PACE_KEY = 'reparenaxr-pace';

export const PACE = {
  /** Lo más deprisa y lo más despacio que se cree, en veces lo de la tabla. */
  lo: 0.6,
  hi: 2.5,
  /** Repeticiones medidas que hacen falta para aprender de una oleada. */
  min: 4,
  /** No cuenta la repetición en la que has estado más de esto sin nadie delante (s), ni la que dura más de tantas veces la de la tabla. */
  idle: 0.6,
  long: 4.5,
  /** Cuánto de lo nuevo entra cada vez (la primera, todo). */
  learn: 0.7,
  /** Salen algo más deprisa de lo que derribas: aprieta sin ahogar. */
  press: 0.88,
  /** Entre dos de la misma tanda (s) y lo que se espera, como mucho, cuando no queda nadie delante. */
  near: [0.45, 0.8] as const,
  empty: 0.6,
  /** Cuántos salen en cada tanda, sacados de esta bolsa sin repetirla hasta vaciarla. */
  bag: [1, 2, 1, 3, 2, 1] as const,
  /** Lo que se puede llenar del tiempo que tarda en llegar el que sale: en Recluta, y lo que sube con cada rango. */
  room: 0.7,
  roomUp: 0.05,
};

export interface PaceRow {
  /** Lo que tardas en cada repetición, en veces lo de la tabla. */
  k: number;
  /** Lo que quita de media cada disparo tuyo (1 el normal, 2 el de una perfecta, más con carga). */
  d: number;
  /** Los disparos que das en cada repetición. */
  s: number;
  /** Oleadas de las que se ha aprendido (0: aún nada, vale la tabla). */
  n: number;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const mid = (l: number[]): number => {
  const s = [...l].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

/** Lo que se sabe de un ejercicio (lo guardado, si vale; si no, lo de la tabla). `shots`, los disparos que da cada repetición (2 en los
 * de piernas): lo aprendido no pasa de ahí. */
export function paceRow(book: unknown, ex: string, shots: number): PaceRow {
  const r = (book as Record<string, Partial<PaceRow>> | null)?.[ex], ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!r || !ok(r.k) || !ok(r.d) || !ok(r.s) || !ok(r.n)) return { k: 1, d: 1, s: shots, n: 0 };
  return { k: clamp(r.k, PACE.lo, PACE.hi), d: clamp(r.d, 1, 8), s: clamp(r.s, 0.5, shots), n: r.n };
}

/** Mide una oleada. */
export class PaceMeter {
  private T: number[] = [];
  /** El reloj de la oleada (no corre en la pausa ni en el descanso) y la repetición anterior. */
  private t = 0;
  private prev = -1;
  private wait = 0;
  private reps = 0;
  private shots = 0;
  private dmg = 0;
  /** Lo que llevas tardando en esta oleada (s por repetición; 0, aún no se sabe). */
  now = 0;

  /** Empieza una oleada. */
  start(): void {
    this.T.length = 0;
    this.prev = -1;
    this.t = this.wait = this.reps = this.shots = this.dmg = this.now = 0;
  }

  /** Cada fotograma de la oleada. busy: hay alguien delante o saliendo. */
  step(dt: number, busy: boolean): void {
    this.t += dt;
    if (!busy) this.wait += dt;
  }

  /** Una repetición; `table`, lo que dice la tabla. */
  rep(table: number): void {
    const g = this.t - this.prev;
    if (this.prev >= 0 && this.wait <= PACE.idle && g > 0.25 && g < table * PACE.long) {
      this.T.push(g);
      if (this.T.length >= PACE.min - 1) this.now = mid(this.T);
    }
    this.prev = this.t;
    this.wait = 0;
    this.reps++;
  }

  /** Un disparo que va hacia alguien, con lo que quita. */
  shot(dmg: number): void {
    this.shots++;
    this.dmg += dmg;
  }

  /** Lo que se sabe del ejercicio tras la oleada (lo mismo, si no ha dado para medir). `most`, los disparos que da cada repetición. */
  learn(was: PaceRow, table: number, most: number): PaceRow {
    if (this.T.length < PACE.min) return was;
    const w = was.n ? PACE.learn : 1, mix = (a: number, b: number): number => a + (b - a) * w;
    return {
      k: clamp(mix(was.k, clamp(mid(this.T) / table, PACE.lo, PACE.hi)), PACE.lo, PACE.hi),
      d: this.shots >= PACE.min ? clamp(mix(was.d, this.dmg / this.shots), 1, 8) : was.d,
      s: this.shots >= PACE.min ? clamp(mix(was.s, this.shots / this.reps), 0.5, most) : was.s,
      n: Math.min(99, was.n + 1),
    };
  }
}

export interface PlanEnv {
  /** Lo que tardas en una repetición (s), los disparos que da y lo que quita cada uno. */
  rep: number;
  shots: number;
  dmg: number;
  /** «Enemigos a la vez como máximo» y lo que tardan en llegar hasta ti (s). */
  max: number;
  walk: number;
  /** «Segundos entre apariciones» (0: Auto) y lo que ha subido la dificultad (0 a 0,6). */
  gap: number;
  ramp: number;
  /** Los que pueden salir juntos (1: siempre de uno en uno). */
  group: number;
  rnd?: () => number;
}

/** Los disparos de más que pide un rasgo de élite: los que para el escudo, los de los dos pequeños del que se divide y, en la batalla
 * diminuta, los que aguanta el casco. */
export const eliteShots = (elite: string | undefined): number => (elite === 'shield' ? SHIELD_HITS : elite === 'split' ? 2 : elite === 'bucket' ? HELM.hits : 0);
/** Los disparos que pide uno, si cada uno quita `dmg`. */
export const shotsFor = (hp: number, dmg: number, elite?: string): number => Math.max(1, hp / dmg) + eliteShots(elite);

/** Lo que cuesta derribar a uno (s): los disparos que pide y lo que tardas en darlos. */
export const costOf = (s: { hp: number; elite?: string }, e: Pick<PlanEnv, 'rep' | 'shots' | 'dmg'>): number => (shotsFor(s.hp, e.dmg, s.elite) * e.rep) / e.shots;

/**
 * ¿Cabe otro? `shots`, los disparos que piden los que ya están y el que saldría; `per`, lo que tardas en cada disparo (s); `walk`, lo
 * que tardará él en llegar (s); `rank`, de 0 a 6.
 */
export const fits = (shots: number, per: number, walk: number, rank: number): boolean => shots * per <= walk * (PACE.room + PACE.roomUp * rank);

/**
 * Lo que se espera tras cada uno de la oleada (`wait`, s): lo que cuesta derribarlo, algo menos (y menos aún con la dificultad creciente).
 * En tandas: los de una salen casi juntos, cada uno por su compuerta, y luego viene el respiro de todos; de media, lo mismo que de uno en uno.
 * Una tanda nunca pasa de lo que da tiempo a derribar antes de que llegue el primero, y los jefes (`solo`) salen solos.
 * Con «Segundos entre apariciones», lo que hayas puesto, de uno en uno.
 */
export function spawnPlan(list: { hp: number; elite?: string; wait?: number }[], e: PlanEnv, solo: (i: number) => boolean = () => false): void {
  const rnd = e.rnd ?? Math.random, fast = 1 / (1 + e.ramp * 0.35), jit = (): number => 0.85 + rnd() * 0.3;
  if (e.gap > 0) {
    for (const s of list) s.wait = e.gap * fast * (0.8 + rnd() * 0.4);
    return;
  }
  const mean = list.reduce((a, s) => a + costOf(s, e), 0) / Math.max(1, list.length);
  const most = clamp(Math.floor((e.walk * 0.6) / Math.max(0.3, mean)), 1, Math.max(1, Math.min(e.group, e.max - 1)));
  let bag: number[] = [];
  for (let i = 0; i < list.length; ) {
    if (!bag.length) {
      bag = [...PACE.bag];
      for (let j = bag.length - 1; j > 0; j--) {
        const k = Math.floor(rnd() * (j + 1));
        [bag[j], bag[k]] = [bag[k], bag[j]];
      }
    }
    // (la primera de la oleada, de uno: abre boca)
    let n = i === 0 ? 1 : Math.min(most, bag.pop()!, list.length - i);
    for (let j = 0; j < n; j++) if (solo(i + j)) n = Math.max(1, j);
    let owed = 0;
    for (let j = 0; j < n; j++) {
      owed += costOf(list[i + j], e) * PACE.press * fast * jit();
      if (j < n - 1) owed -= list[i + j].wait = PACE.near[0] + rnd() * (PACE.near[1] - PACE.near[0]);
    }
    list[i + n - 1].wait = clamp(owed, 0.5, 15);
    i += n;
  }
}
