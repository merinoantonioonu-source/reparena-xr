/**
 * El asistente de calibración de los mandos del vuelo (propuesto por el usuario: «un asistente que te pida hacer todos los
 * movimientos y que el usuario, al hacer cada movimiento, diga si está bien o no… tras hacer todos los movimientos, hará un
 * vuelo de prueba para ver si está todo bien calibrado»; en el parapente, en el vuelo en plancha y en el de pie). Elegido
 * por el usuario: **se contesta soltando una mano y pulsando** y sale **la primera vez y cuando quieras** (desde la pausa).
 *
 * Paso a paso: dice el movimiento, lo haces (las veces que pida, contadas), el juego te dice lo que ha medido y cómo lo ha
 * entendido, y preguntas **Bien** (al siguiente) o **Repetir** (otra vez, y se mide de nuevo); si no lo ha notado, **Repetir**
 * o **Saltar** (se queda como estaba). Al final, **el vuelo de prueba**: vuelas con todo lo medido hasta pulsar «Ya está» (o
 * pasado un rato), y **¿Todo bien?**: «Todo bien» lo guarda; «Calibrar otra vez», desde el principio.
 *
 * Cada movimiento (`CalMove`) lo pone su vuelo (plank-cal.ts, stand-cal.ts, para-cal.ts): qué lee, cuándo cuenta, y qué
 * cambia de los números del vuelo (en un borrador: solo se guarda con «Todo bien»). Lógica pura, sin IWSDK (se prueba en
 * tests/unit/move-cal.test.ts).
 */
import { store } from './settings.js';

/** Un movimiento que medir. `S`: lo que lee su vuelo en cada fotograma. */
export interface CalMove<S> {
  /** Lo que hay que hacer (el aviso, mientras lo haces). */
  text: string;
  /** Otra vez de cero (al empezar el paso y al repetirlo). */
  begin(): void;
  /** Un fotograma: devuelve un texto si ha contado algo nuevo («2 de 3»), o null. */
  feed(dt: number, s: S): string | null;
  /** ¿Ya está hecho lo que se pedía? */
  ready(): boolean;
  /** Lo medido, puesto en el borrador: lo que dice (lo que ha medido y cómo lo ha entendido) y si vale (false: no lo ha notado
   * bien, hay que repetir o saltarlo). */
  fit(): { text: string; ok: boolean };
}

/** Las teclas: bien, repetir, saltar, ya está (el vuelo de prueba), todo bien y otra vez desde el principio. */
export type CalKey = 'ok' | 'again' | 'skip' | 'done' | 'save' | 'restart';
export const CAL_LABEL: Record<CalKey, string> = { ok: 'Bien', again: 'Repetir', skip: 'Saltar', done: 'Ya está', save: 'Todo bien', restart: 'Calibrar otra vez' };

/** Lo que pasa en un fotograma: decir el paso, contar, preguntar (con sus teclas), cerrar la pregunta, el vuelo de prueba o
 * se acabó (guardado o no). */
export type CalEv =
  | { t: 'say'; text: string; n: number; of: number }
  | { t: 'count'; text: string }
  | { t: 'ask'; title: string; text: string; keys: CalKey[] }
  | { t: 'close' }
  | { t: 'test'; text: string }
  | { t: 'end'; saved: boolean }
  | null;

/** Lo máximo que se espera a que hagas un movimiento (s: luego se pregunta con lo que haya), la pausa entre pasos (s) y lo
 * que dura como mucho el vuelo de prueba (s). */
export const CAL_DO_MAX = 40, CAL_GAP = 1, CAL_TEST_MAX = 90;

export class MoveCal<S> {
  moves: CalMove<S>[] = [];
  /** El paso (−1: sin empezar) y su fase: hacerlo, preguntando, la pausa, el vuelo de prueba y la pregunta final. */
  i = -1;
  phase: 'do' | 'ask' | 'gap' | 'test' | 'final' = 'do';
  t = 0;
  private said = false;
  private key: CalKey | null = null;
  private keys: CalKey[] = [];

  get active(): boolean {
    return this.i >= 0;
  }
  /** Midiendo (no en el vuelo de prueba ni en su pregunta): el vuelo se queda quieto donde haga falta. */
  get measuring(): boolean {
    return this.active && this.phase !== 'test' && this.phase !== 'final';
  }
  get testing(): boolean {
    return this.active && this.phase === 'test';
  }

  begin(moves: CalMove<S>[]): void {
    this.moves = moves;
    this.i = 0;
    this.toStep();
  }

  stop(): void {
    this.i = -1;
  }

  /** La tecla pulsada (solo cuenta si es de las que se enseñan). */
  press(k: CalKey): void {
    if (this.active && this.keys.includes(k)) this.key = k;
  }

  private toStep(): void {
    this.phase = 'do';
    this.t = 0;
    this.said = false;
    this.key = null;
    this.keys = [];
    this.moves[this.i]?.begin();
  }

  private ask(title: string, text: string, keys: CalKey[]): CalEv {
    this.key = null;
    this.keys = keys;
    return { t: 'ask', title, text, keys };
  }

  /** Un fotograma con lo que lee el vuelo. */
  update(dt: number, s: S): CalEv {
    if (!this.active) return null;
    this.t += dt;
    if (this.phase === 'test') {
      if (!this.said) {
        this.said = true;
        this.keys = ['done'];
        return { t: 'test', text: 'Vuelo de prueba: prueba todos los movimientos' };
      }
      if (this.key === 'done' || this.t >= CAL_TEST_MAX) {
        this.phase = 'final';
        this.t = 0;
        return this.ask('¿Todo responde bien?', 'Todo bien: se guarda · Calibrar otra vez: desde el principio', ['save', 'restart']);
      }
      return null;
    }
    if (this.phase === 'final') {
      if (!this.key) return null;
      const k = this.key;
      this.key = null;
      if (k === 'save') {
        this.i = -1;
        return { t: 'end', saved: true };
      }
      this.i = 0;
      this.toStep();
      return { t: 'close' };
    }
    if (this.phase === 'gap') {
      if (this.t < CAL_GAP) return null;
      this.i++;
      if (this.i >= this.moves.length) {
        this.phase = 'test';
        this.t = 0;
        this.said = false;
        return null;
      }
      this.toStep();
      return null;
    }
    const M = this.moves[this.i];
    if (this.phase === 'do') {
      if (!this.said) {
        this.said = true;
        return { t: 'say', text: M.text, n: this.i + 1, of: this.moves.length };
      }
      const c = M.feed(dt, s);
      if (M.ready() || this.t >= CAL_DO_MAX) {
        this.phase = 'ask';
        this.t = 0;
        const r = M.fit();
        return this.ask(r.ok ? '¿Está bien?' : 'No lo he notado bien', r.text, r.ok ? ['ok', 'again'] : ['again', 'skip']);
      }
      return c ? { t: 'count', text: c } : null;
    }
    // preguntando: espera la tecla
    if (!this.key) return null;
    const k = this.key;
    this.key = null;
    if (k === 'again') {
      this.toStep();
      return { t: 'close' };
    }
    this.phase = 'gap';
    this.t = 0;
    return { t: 'close' };
  }
}

/** Lo que se guarda (`reparenaxr-movecal`): lo medido de cada vuelo y si ya se ha visto el asistente. Cada número, el que
 * sustituye a uno de serie (si falta, el de serie). */
export interface PlankCal {
  /** Lo que sube la cabeza (m/s) en tus flexiones normales y la que ya es de golpe (la explosiva). */
  upTyp?: number;
  popNeed?: number;
  /** El impulso adelante (la marcha): lo deprisa (m/s) y lo lejos (m) que hay que echar la cabeza. */
  kickV?: number;
  kickD?: number;
  /** El freno: lo que va la cabeza atrás (m) y lo que hay que aguantarlo (s). */
  brakeOn?: number;
  brakeHold?: number;
}
export interface StandCal {
  /** Las posturas (fracción de tu altura de pie): de esquiador y agachado. */
  ski?: number;
  low?: number;
  /** La zancada lateral (m: del todo; en zancada, el tronco a un lado: `lean`), adelante (m; en zancada, el tronco: `fwdL`) y
   * atrás (m), y el salto (m sobre tu altura). */
  side?: number;
  lean?: number;
  fwd?: number;
  fwdL?: number;
  back?: number;
  jump?: number;
}
export interface ParaCal {
  /** El remo: lo que tardas en uno normal (s) y por debajo de cuánto es explosivo (s). */
  rowTyp?: number;
  fastNeed?: number;
  /** El viraje del todo (m) y aguantar arriba (de 0 a 1: lo arriba que llegas). */
  sideFull?: number;
  brakeUp?: number;
  /** El picado del combate: en cuánto bajas de golpe (s). */
  dropT?: number;
}
export interface MoveCalData {
  plank?: PlankCal;
  stand?: StandCal;
  para?: ParaCal;
  /** Los vuelos en que ya ha salido (la primera vez sale solo). */
  seen?: { plank?: boolean; stand?: boolean; para?: boolean };
}
export const MOVE_CAL = 'reparenaxr-movecal';

/** Lo guardado (un objeto nuevo cada vez: se puede tocar como borrador). */
export function loadCal(): MoveCalData {
  const d = store<MoveCalData>(MOVE_CAL);
  return d && typeof d === 'object' ? JSON.parse(JSON.stringify(d)) : {};
}
/** Guarda lo de un vuelo (y lo marca como visto). */
export function saveCal<K extends 'plank' | 'stand' | 'para'>(k: K, v: MoveCalData[K]): void {
  const d = loadCal();
  d[k] = v;
  d.seen = { ...d.seen, [k]: true };
  store(MOVE_CAL, d);
}
/** ¿Ya se hizo entero el asistente de este vuelo (acabado y guardado)? Hasta entonces sale solo, cada partida (el usuario: «para
 * saber si el movimiento se detecta bien debería salir al menos una vez»; antes contaba como visto en cuanto empezaba, y si se
 * cortaba —te soltabas, acababa la ronda— no volvía a salir). Desde la pausa sale siempre que se pida. */
export const calDone = (d: MoveCalData, k: 'plank' | 'stand' | 'para'): boolean => !!d.seen?.[k] && !!d[k];

/** La media (0 sin nada) y lo de en medio entre dos, para los ajustes: `f` de a a b. */
export const mean = (v: number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
export const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** Un número con coma (para lo que se dice). */
export const fmt = (v: number, d = 2): string => v.toFixed(d).replace('.', ',');

/** Las filas de la pregunta (para `HOOKS.openScreen`): el título, lo medido y sus teclas (Bien, la principal). */
export function calRows(title: string, text: string, keys: CalKey[], press: (k: CalKey) => void): unknown[] {
  const main: CalKey[] = ['ok', 'done', 'save'];
  return [
    { t: 'title', text: title, color: '#3cf0c6' },
    { t: 'text', text, color: '#e8e4ff' },
    { t: 'btns', items: keys.map((k) => ({ label: CAL_LABEL[k], ...(main.includes(k) ? { style: 'primary' } : { accent: k === 'skip' ? '#a49fc8' : '#ff8a3d' }), onPress: () => press(k) })), h: 0.1 },
  ];
}
