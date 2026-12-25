/**
 * Proponer subir o bajar de rango al acabar la ronda (pedido del usuario). Se cuenta por modo y ejercicio, y con el rango que
 * llevas en él: tres rondas ganadas seguidas con un 70 % de perfectas o más, subir; dos derrotas seguidas, bajar. El rango
 * nunca cambia solo: se ofrece con un botón y, una vez propuesto, la cuenta empieza de cero.
 *
 * No cuentan (ni suman ni rompen la racha): las que terminas tú, las que acaban sin repeticiones, los niveles de la campaña y
 * las rondas que siempre acaban en derrota (al fallo y sin fin).
 *
 * Se guarda en `reparena3-rankfit` (viaja con la sincronización: src/services/xfer.ts), un renglón por modo y ejercicio; lo que
 * haya allí con otra forma se respeta sin tocarlo. Lógica pura, sin IWSDK (con pruebas en tests/unit).
 */

export const FIT_KEY = 'reparena3-rankfit';
/** Lo que hace falta: ganadas seguidas, con qué parte de perfectas, y derrotas seguidas. */
export const FIT = { wins: 3, perfect: 0.7, losses: 2 };

/** Lo que se lleva en un modo y ejercicio: ganadas con soltura y derrotas seguidas, y en qué rango (0 a 6). */
export interface FitRow {
  up: number;
  down: number;
  rank: number;
}
export type FitBook = Record<string, unknown>;

/** La ronda que acaba. */
export interface FitRound {
  /** El modo y el ejercicio (`comboId()`: «combat|squat»). */
  id: string;
  /** El rango con el que se ha jugado (0, recluta… `top`, el último). */
  rank: number;
  top: number;
  win: boolean;
  /** La has terminado tú; es un nivel de la campaña; o no se puede ganar (al fallo, sin fin). */
  manual: boolean;
  campaign: boolean;
  endless: boolean;
  reps: number;
  perfect: number;
}
export type FitAsk = 'up' | 'down' | null;

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
/** El renglón guardado, si es de este rango; si no (o si no hay, o tiene otra forma), a cero. */
export function fitRow(book: FitBook | null | undefined, id: string, rank: number): FitRow {
  const r = book?.[id] as Partial<FitRow> | null | undefined;
  return r && typeof r === 'object' && r.rank === rank ? { up: count(r.up), down: count(r.down), rank } : { up: 0, down: 0, rank };
}

/** ¿Cuenta esta ronda? */
export const fitCounts = (r: FitRound): boolean => !r.manual && !r.campaign && !r.endless && r.reps > 0;

/** Apunta la ronda: el cuaderno nuevo (el mismo, si no cuenta) y qué proponer. Propuesto, la cuenta de ese ejercicio, a cero. */
export function fitAdd(book: FitBook | null | undefined, r: FitRound): { book: FitBook; ask: FitAsk } {
  const old = book && typeof book === 'object' && !Array.isArray(book) ? book : {};
  if (!fitCounts(r)) return { book: old, ask: null };
  const row = fitRow(old, r.id, r.rank);
  if (r.win) {
    row.up = r.perfect / r.reps >= FIT.perfect ? row.up + 1 : 0;
    row.down = 0;
  } else {
    row.down++;
    row.up = 0;
  }
  // (en el último rango no hay a dónde subir, ni en el primero a dónde bajar)
  const ask: FitAsk = row.up >= FIT.wins && r.rank < r.top ? 'up' : row.down >= FIT.losses && r.rank > 0 ? 'down' : null;
  if (ask) row.up = row.down = 0;
  else {
    row.up = Math.min(row.up, FIT.wins);
    row.down = Math.min(row.down, FIT.losses);
  }
  return { book: { ...old, [r.id]: row }, ask };
}
