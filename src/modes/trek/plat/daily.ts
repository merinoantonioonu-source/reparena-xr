/**
 * El paisaje distinto en cada partida y la ruta del día de la Travesía (pedido del usuario: «que ningún escenario sea siempre
 * el mismo»). Lógica pura, sin IWSDK (pruebas en tests/unit/trek-daily.test.ts):
 *  - **El paisaje** (`scapeFor`): con «Entorno distinto en cada partida», otra semilla en cada partida (el bosque, las casas,
 *    las islas, el risco, la costa y las cuestas, repartidos de otra forma); sin él, la de siempre (0).
 *  - **La ruta del día** («Ruta del día»): la semilla sale de la fecha (`daySeed`): todo el día, el mismo paisaje y el mismo
 *    recorrido (cada tramo empieza su azar en `tramoSeed`), para repetirlo y batir tu marca; mañana, otro. Su fantasma va
 *    aparte y solo vale ese día (`dayGhost`).
 */
import { dayKey } from '../../../core/days.js';

/** Dónde se guarda el fantasma de la ruta del día (con su día). */
export const DAY_GHOST = 'reparenaxr-trekday';

/** La semilla de la ruta del día (de la fecha local; nunca 0). */
export function daySeed(ms: number): number {
  const k = dayKey(ms);
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619);
  return (h >>> 0) % 999983 + 1;
}

/** La semilla del azar del tramo i de la ruta del día: el mismo recorrido, lo hagas como lo hagas. */
export const tramoSeed = (day: number, i: number): number => (Math.imul(day, 2654435761) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;

/** La semilla del paisaje: la del día; si no, con «Entorno distinto», una al azar (`rnd`); si no, 0 (el de siempre). */
export function scapeFor(day: number, vary: boolean, rnd: () => number): number {
  if (day) return day;
  return vary ? 1 + Math.floor(rnd() * 999983) : 0;
}

/** El fantasma de la ruta del día guardado: solo si es de ese día. */
export function dayGhost(saved: unknown, day: number): unknown {
  const g = saved as { day?: number } | null;
  return g && typeof g === 'object' && g.day === day ? g : null;
}
