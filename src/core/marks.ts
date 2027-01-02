/**
 * Tu marca (pedido del usuario: «que el usuario quiera volver una y otra vez para superarse a sí mismo», en toda la app): lo más que
 * has hecho en una ronda **igual** que la de ahora —el mismo modo, ejercicio, forma de jugarlo, rango y largo—, y la carrera contra
 * ella. Una sola cosa en todos los modos: los puntos que lleva arriba el marcador (colgado de la barra, los segundos). Con las mismas
 * repeticiones, más puntos es hacerlas mejor: más perfectas y sin romper la racha.
 *
 *  - `markId`: qué rondas son la misma.
 *  - `MarkRace`: en la partida, cómo vas en cada punto de control (10 por oleada) frente a lo que llevabas en ese mismo punto en tu
 *    mejor ronda. Se compara por lo hecho, no por el reloj: bajar despacio y bien no es ir perdiendo. (Colgado, lo hecho ya es el
 *    tiempo: no hay delante ni detrás, solo lo que falta para tu marca.)
 *  - `markEnd`: al acabar, lo que se guarda y cómo ha quedado.
 *  - `markSeed`: la primera vez, tu marca sale del historial, si hay una ronda parecida.
 *
 * Se guarda en `reparenaxr-marks` (viaja con la sincronización: al juntar dos aparatos, gana la mejor). Lógica pura, sin IWSDK (con
 * pruebas en tests/unit/marks.test.ts).
 */
import { dayKey } from './days.js';

export const MARK_KEY = 'reparenaxr-marks';
/** Los puntos de control de cada oleada. */
export const STEPS = 10;
/** Las últimas rondas que se recuerdan (para ver cómo mejoras) y las marcas que se guardan como mucho. */
const LAST = 12, KEEP = 90;
/** Los puntos de control que se guardan como mucho (60 oleadas al fallo: de ahí en adelante, se compara con el total). */
const LINE = 600;
/** «Cerca»: haber llegado al menos a esta parte de tu marca. */
export const NEAR = 0.85;
/** Las marcas que solo valen el día en que se hacen (la ruta del día de la Travesía). */
export const DAY_ONLY = 'dia';

/** Tu marca en un tipo de ronda. */
export interface Mark {
  /** Lo conseguido (puntos; colgado, segundos) y cuándo (ms). */
  s: number;
  d: number;
  /** Lo que llevabas en cada punto de control (acumulado); vacío si salió del historial. */
  t: number[];
  /** Las rondas jugadas y las veces que te has superado. */
  n: number;
  up: number;
  /** Las últimas rondas, de más antigua a más nueva, y cuándo fue la última. */
  h: number[];
  ld: number;
}
export type MarkBook = Record<string, Mark>;

/** La ronda que se va a jugar: lo que la hace comparable con otra. */
export interface RoundSpec {
  mode: string;
  ex: string;
  /** La forma de jugarlo, si cambia la ronda (volando, la cuerda, la postura del combinado…); si no, vacío. */
  how: string;
  rank: number;
  /** Las oleadas (0: sin fin), lo que pide cada una, y si es al fallo (con cuántas vidas). */
  waves: number;
  need: (i: number) => number;
  fail: boolean;
  lives: number;
  /** Se cuenta en segundos (colgado), no en puntos. */
  secs: boolean;
}

/** Lo que pide la ronda entera (0: sin fin). */
export function askOf(r: RoundSpec): number {
  let n = 0;
  for (let i = 0; i < r.waves && !r.fail; i++) n += r.need(i);
  return Math.round(n);
}
/** Qué rondas son la misma. */
export function markId(r: RoundSpec): string {
  const len = r.fail ? `fallo${r.lives}` : r.waves ? `${r.waves}x${askOf(r)}` : 'sinfin';
  return [r.mode, r.ex, r.how, r.rank, len].join('|');
}
/** ¿Ya no se puede mejorar? (colgado, aguantar todo lo que pide la ronda: más no hay; otra cosa es subir de rango o ir al fallo) */
export const markFull = (r: RoundSpec, m: Mark | null): boolean => !!m && r.secs && r.waves > 0 && !r.fail && m.s >= askOf(r);
/** ¿Solo vale hoy? (`id`, el de la ronda) */
const dayOnly = (id: string): boolean => id.split('|')[2]?.startsWith(DAY_ONLY) ?? false;

const okNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** La marca guardada, si está bien escrita (y, si solo vale el día en que se hizo, si es de hoy); si no, null. */
export function markOf(book: unknown, id: string, now = 0): Mark | null {
  const m = book && typeof book === 'object' ? (book as Record<string, Partial<Mark> | undefined>)[id] : null;
  if (!m || typeof m !== 'object' || !okNum(m.s) || m.s <= 0) return null;
  if (now && dayOnly(id) && dayKey(m.d ?? 0) !== dayKey(now)) return null;
  const nums = (a: unknown): number[] => (Array.isArray(a) ? a.filter(okNum) : []);
  return { s: m.s, d: okNum(m.d) ? m.d : 0, t: nums(m.t), n: okNum(m.n) ? m.n : 1, up: okNum(m.up) ? m.up : 0, h: nums(m.h), ld: okNum(m.ld) ? m.ld : 0 };
}

/** Una fila del historial, lo que aquí se mira. */
export interface SeedRow {
  ex?: string;
  mode?: string;
  reps?: number;
  score?: number;
  win?: boolean;
  fail?: number;
  date?: number;
}
/** Tu marca sacada del historial: la mejor de las rondas parecidas (las mismas repeticiones, más o menos, y ganadas; al fallo, las de
 * al fallo). El historial no dice el rango ni si volabas: con otra forma de jugar, se empieza de cero. */
export function markSeed(r: RoundSpec, hist: readonly SeedRow[]): Mark | null {
  if (r.how) return null;
  const ask = askOf(r), val = (x: SeedRow): number => Math.round((r.secs ? x.reps : x.score) || 0);
  const rows = hist.filter((x) => x.ex === r.ex && x.mode === r.mode && val(x) > 0 && (r.fail ? !!x.fail : !x.fail && !!x.win && ask > 0 && Math.abs((x.reps || 0) / ask - 1) <= 0.25));
  if (!rows.length) return null;
  const best = rows.reduce((a, x) => (val(x) > val(a) ? x : a)), last = rows[rows.length - 1];
  return { s: val(best), d: best.date ?? 0, t: [], n: rows.length, up: 0, h: rows.slice(-LAST).map(val), ld: last.date ?? 0 };
}

/** Lo que pasa en la carrera: te has puesto por delante, la tienes a tiro o la has superado. */
export type MarkEv = '' | 'lead' | 'near' | 'beat';

/** La carrera contra tu marca, mientras juegas. */
export class MarkRace {
  on = false;
  id = '';
  mark: Mark | null = null;
  secs = false;
  /** Lo que llevas en cada punto de control. */
  readonly t: number[] = [];
  /** Lo que llevas de más (o de menos) que en tu mejor ronda, en el último punto de control; null, aún no se sabe. */
  gap: number | null = null;
  /** Lo que llevaba tu mejor ronda en ese punto (−1: no se sabe). */
  ghost = -1;
  /** Ya la has superado. */
  beaten = false;
  /** Ya no se puede mejorar (colgado, aguantada entera): no hay carrera que enseñar. */
  full = false;
  private waves = 0;
  private need: ((i: number) => number) | null = null;
  private side = 0;
  private told = false;
  private ledWave = 0;

  /** ¿Sin un final puesto? (sin fin, al fallo o a tu aire) */
  get open(): boolean {
    return this.waves === 0;
  }

  /** Empieza la ronda. `mark`: tu marca en este tipo de ronda (null: la estrenas); `waves`, las oleadas (0: sin fin); `need`, lo que
   * pide cada una (colgado: para poner la raya del aro donde cae tu marca). */
  begin(id: string, mark: Mark | null, waves: number, secs = false, full = false, need: ((i: number) => number) | null = null): void {
    this.on = true;
    this.id = id;
    this.mark = mark;
    this.secs = secs;
    this.full = full;
    this.waves = waves;
    this.need = need;
    this.t.length = 0;
    this.gap = null;
    this.ghost = -1;
    this.beaten = this.told = false;
    this.side = this.ledWave = 0;
  }
  stop(): void {
    this.on = false;
  }

  /** Cada fotograma de una oleada (desde 1): `k`, la parte hecha (0 a 1), y `got`, lo que llevas. */
  step(wave: number, k: number, got: number): MarkEv {
    if (!this.on || wave < 1) return '';
    const j = Math.max(0, Math.min(STEPS - 1, Math.floor(k * STEPS + 1e-6))); // (el último, al acabar la oleada)
    return this.at((wave - 1) * STEPS + j, got);
  }
  /** La oleada, superada: su último punto de control. */
  waveEnd(wave: number, got: number): MarkEv {
    return this.on && wave >= 1 ? this.at(wave * STEPS, got) : '';
  }

  private at(n: number, got: number): MarkEv {
    const M = this.mark, fresh = n > this.t.length;
    while (this.t.length < n) this.t.push(got);
    if (!M || this.full) return '';
    if (!this.beaten && got > M.s) {
      this.beaten = true;
      this.side = 1;
      this.gap = got - M.s;
      this.ghost = M.s;
      return 'beat';
    }
    if (this.beaten) {
      this.gap = got - M.s;
      return '';
    }
    if (this.secs || !fresh || !M.t.length) return !this.told && this.close(n, got) ? this.tell() : '';
    // (más allá de donde llegaste aquella vez, lo que queda hasta tu marca)
    this.ghost = n <= M.t.length ? M.t[n - 1] : M.s;
    this.gap = got - this.ghost;
    const room = Math.max(40, this.ghost * 0.01), wave = Math.ceil(n / STEPS);
    if (!this.told && this.close(n, got)) return this.tell();
    if (this.gap > room && this.side <= 0) {
      const back = this.side < 0;
      this.side = 1;
      if (back && this.ledWave !== wave) {
        this.ledWave = wave;
        return 'lead';
      }
    } else if (this.gap < -room) this.side = -1;
    return '';
  }
  private tell(): MarkEv {
    this.told = true;
    return 'near';
  }
  // ¿la tienes a tiro? Ya avanzada la última oleada, si lo que falta se hace en lo que queda (poco más de lo que hizo tu mejor ronda en
  // ese trozo); sin fin, al llegar al 90 %; colgado, a unos segundos
  private close(n: number, got: number): boolean {
    const M = this.mark!, left = M.s - got;
    if (this.secs) return left <= Math.min(15, Math.max(5, M.s * 0.12));
    if (!this.waves) return got >= 0.9 * M.s;
    const last = (this.waves - 1) * STEPS;
    if (n < last + STEPS * 0.6 || n >= last + STEPS) return false;
    const rest = M.t.length >= n ? M.s - M.t[n - 1] : (M.s / this.waves) * (1 - (n - last) / STEPS) * 1.5;
    return left <= rest * 1.15;
  }

  /** Por dónde va la raya de tu mejor ronda en el aro de la oleada (0 a 1; −1, no se sabe): delante de ti si te saca puntos, detrás si
   * se los sacas tú; cuánto, en partes de lo que dio esa oleada entera. `k`, por dónde vas tú. Colgado, donde cae tu marca. */
  notch(wave: number, k: number): number {
    const M = this.mark;
    if (!M || this.full || this.beaten) return -1;
    if (this.secs) {
      let s = M.s;
      for (let i = 0; i < wave - 1 && this.need; i++) s -= this.need(i);
      const x = this.need ? s / Math.max(1, this.need(wave - 1)) : -1;
      return x > 0 && x < 1 ? x : -1;
    }
    if (this.gap === null || !M.t.length) return -1;
    const a = wave > 1 ? M.t[(wave - 1) * STEPS - 1] : 0, b = M.t[wave * STEPS - 1] ?? M.s, all = Math.max(1, (b ?? 0) - (a ?? 0));
    return Math.max(0.01, Math.min(0.995, k - this.gap / all));
  }
}

/** Cómo ha quedado la ronda frente a tu marca. */
export interface MarkEnd {
  /** La primera de este tipo; la has superado; te has quedado cerca. */
  first: boolean;
  beat: boolean;
  near: boolean;
  /** Lo que has hecho y la marca que tenías (0, ninguna). */
  got: number;
  old: number;
  secs: boolean;
  full: boolean;
}

/** Acaba la ronda: el cuaderno con lo nuevo y cómo ha quedado. `whole`: la has jugado entera (si la terminas tú a medias, solo cuenta
 * si te has superado). */
export function markEnd(book: unknown, race: MarkRace, got: number, whole: boolean, now: number): { book: MarkBook; end: MarkEnd | null } {
  const B: MarkBook = book && typeof book === 'object' && !Array.isArray(book) ? { ...(book as MarkBook) } : {};
  const M = race.mark, old = M?.s ?? 0, beat = !!M && got > old;
  if (!race.on || !(got > 0) || (!whole && !beat)) return { book: B, end: null };
  const t = race.t.slice(0, LINE), h = [...(M?.h ?? []), got].slice(-LAST), n = (M?.n ?? 0) + 1;
  B[race.id] = !M || beat ? { s: got, d: now, t, n, up: (M?.up ?? 0) + (beat ? 1 : 0), h, ld: now } : { ...M, t: M.t.length || got < old ? M.t : t, n, h, ld: now };
  const ids = Object.keys(B);
  if (ids.length > KEEP) for (const id of ids.sort((a, b) => (B[a].ld || 0) - (B[b].ld || 0)).slice(0, ids.length - KEEP)) delete B[id];
  return { book: B, end: { first: !M, beat, near: !!M && !beat && got >= NEAR * old, got, old, secs: race.secs, full: race.full } };
}

/** Juntar las marcas de dos aparatos: de cada una, la mejor; y las últimas rondas, las del que jugó después. */
export function marksMerge(a: unknown, b: unknown): MarkBook {
  const out: MarkBook = {}, ids = new Set([...Object.keys((a as MarkBook) ?? {}), ...Object.keys((b as MarkBook) ?? {})]);
  for (const id of ids) {
    const x = markOf(a, id), y = markOf(b, id);
    if (!x || !y) {
      const one = x ?? y;
      if (one) out[id] = one;
      continue;
    }
    const late = y.ld > x.ld ? y : x, top = dayOnly(id) && dayKey(x.d) !== dayKey(y.d) ? (y.d > x.d ? y : x) : y.s > x.s ? y : x; // (la ruta del día: la de hoy)
    out[id] = { ...top, n: Math.max(x.n, y.n), up: Math.max(x.up, y.up), h: late.h, ld: late.ld };
  }
  return out;
}

/** Lo que dicen todas tus marcas juntas (para la página). */
export interface MarksSum {
  /** Las veces que te has superado, en total, y los ejercicios en los que lo has hecho hoy. */
  up: number;
  today: string[];
  /** La última ronda con marca que jugaste: el ejercicio y su marca (null: ninguna). */
  ex: string;
  last: Mark | null;
  secs: boolean;
}
export function marksSum(book: unknown, now: number): MarksSum {
  const S: MarksSum = { up: 0, today: [], ex: '', last: null, secs: false };
  for (const id of Object.keys(book && typeof book === 'object' ? book : {})) {
    const m = markOf(book, id), [mode, ex = ''] = id.split('|');
    if (!m) continue;
    S.up += m.up;
    if (m.up && dayKey(m.d) === dayKey(now) && !S.today.includes(ex)) S.today.push(ex);
    if (m.ld > (S.last?.ld ?? 0) && !(dayOnly(id) && dayKey(m.d) !== dayKey(now))) Object.assign(S, { ex, last: m, secs: mode === 'bars' && ex === 'hang' });
  }
  return S;
}

// ---------------------------------------------------------------- en palabras

/** Un número con sus miles: «33.170». */
export const thou = (n: number): string => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Una marca: «33.170» (colgado, «75 s»). */
export const markNum = (n: number, secs: boolean): string => thou(n) + (secs ? ' s' : '');
/** Una cantidad, con su nombre: «140 puntos», «1 punto», «9 segundos». */
export const markAmount = (n: number, secs: boolean): string => `${thou(n)} ${secs ? (Math.round(n) === 1 ? 'segundo' : 'segundos') : Math.round(n) === 1 ? 'punto' : 'puntos'}`;
/** Cómo vas: «180 por delante de tu marca», «120 por detrás de tu marca»; aún sin saberlo, tu marca; '' si la estrenas. */
export function raceTxt(R: MarkRace): string {
  if (!R.on || !R.mark || R.full) return '';
  if (R.gap === null) return `Tu marca: ${markNum(R.mark.s, R.secs)}`;
  return R.beaten ? `¡Marca superada! +${markNum(R.gap, R.secs)}` : `${side(R.gap)} de tu marca`;
}
/** Lo mismo, en corto, para ponerlo detrás de otra cosa: «180 por delante». */
export function raceShort(R: MarkRace): string {
  if (!R.on || !R.mark || R.full) return '';
  if (R.gap === null) return `marca ${markNum(R.mark.s, R.secs)}`;
  return R.beaten ? `¡marca! +${markNum(R.gap, R.secs)}` : side(R.gap);
}
const side = (g: number): string => (Math.round(g) === 0 ? 'A la par' : `${thou(g)} por ${g > 0 ? 'delante' : 'detrás'}`);
/** Cómo ha acabado, en una frase ('' si no hay nada que decir: lejos de tu marca no se dice). */
export function endTxt(E: MarkEnd | null): string {
  if (!E || E.full) return '';
  if (E.first) return `Tu primera marca: ${markAmount(E.got, E.secs)}`;
  if (E.beat) return `¡Nueva marca! ${markAmount(E.got - E.old, E.secs)} más`;
  return E.got === E.old ? '¡Igualas tu marca!' : E.near ? `A ${markAmount(E.old - E.got, E.secs)} de tu marca` : '';
}
/** Tu marca en el menú, antes de jugar: cuál es y, si la última vez te quedaste cerca, cuánto te faltó. */
export function menuTxt(M: Mark | null, secs: boolean, full = false): string {
  if (!M) return 'Aún sin marca: estrénala';
  const l = M.h[M.h.length - 1] ?? 0, left = M.s - l;
  if (full) return `Tu marca: ${markNum(M.s, secs)}, entera. Prueba «Al fallo»`;
  return left > 0 && l >= NEAR * M.s ? `Tu marca: ${markNum(M.s, secs)} · te faltaron ${markNum(left, secs)}` : `Tu marca: ${markAmount(M.s, secs)}`;
}
/** Cómo fue la última ronda frente a tu marca (en Progreso). */
export function lastTxt(M: Mark, secs: boolean): string {
  const l = M.h[M.h.length - 1];
  if (l === undefined) return '';
  if (l >= M.s) return M.n <= 1 ? 'Tu primera marca: a por ella' : M.d === M.ld ? 'La última vez te superaste' : 'La última vez la igualaste';
  return l >= NEAR * M.s ? `La última vez te quedaste a ${markNum(M.s - l, secs)}` : `La última vez, ${markNum(l, secs)}`;
}
