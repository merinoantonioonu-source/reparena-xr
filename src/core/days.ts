/**
 * Los días entrenados, como en RepArena (src/00_core.js: dayKey, noonOf, progress, dayStats, runKcal…; src/60_ui.js: mmss):
 * la racha, lo de hoy, tu semana y lo de siempre, a partir del historial (el mismo que RepArena: las dos versiones lo
 * comparten). Los días van por la hora local del navegador, como en RepArena. Sin IWSDK.
 */
import { kcalOf, type RunRecord } from './run.js';

/** Una fila del historial tal como puede venir guardada: las rondas antiguas no tienen todos los campos (kcal, work…), y
 * las de Arcos y Travesía llevan además los metros (dist). */
export type HistRow = Partial<RunRecord> & { ex: string; date: number; dist?: number };

export const DAY_MS = 864e5;
/** El día (local) de un instante: «2026-11-11». */
export const dayKey = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** El mediodía de ese día: así, el cambio de hora no salta días al restar DAY_MS. */
export const noonOf = (ms: number): number => {
  const d = new Date(ms);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};

export const WDAY = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MONTH = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const fmtDur = (s: number): string => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 60)} min`);
export const daysTxt = (n: number): string => `${n} ${n === 1 ? 'día' : 'días'}`;
/** Segundos como «m:ss». */
export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Las calorías de una ronda guardada; las antiguas no las guardaban: se estiman con su tiempo total (3/4 de oleada). */
export const runKcal = (r: HistRow, kg: number): number => (r.kcal != null ? r.kcal : kcalOf(r.ex, (r.time || 0) * 0.75, (r.time || 0) * 0.25, kg));

export interface Sum { time: number; kcal: number; runs: number; days: number }
export interface Progress { streak: number; best: number; /** Los descansos que te quedan esta semana sin perder la racha. */ rests: number; trainedToday: boolean; today: Sum; week: Sum; total: Sum }

/** Los días de cada semana (de lunes a domingo) que puedes descansar sin perder la racha (elegido por el usuario: «una racha»). */
export const REST_DAYS = 2;
/** El lunes de la semana de un instante (su mediodía). */
const mondayOf = (ms: number): number => noonOf(noonOf(ms) - ((new Date(ms).getDay() + 6) % 7) * DAY_MS);

/** La racha: los días entrenados sin descansar más de `REST_DAYS` en la misma semana (los de descanso no suman). Se cuenta hacia
 * delante, como se vive: al tercer descanso se pierde, y la siguiente empieza con sus descansos enteros. Hoy no cuenta como descanso
 * hasta que acaba el día. frozen: los días que salvó un escudo de los de antes (ni suman ni gastan descanso). */
export function streakOf(days: Set<string>, now: number, frozen: Set<string>): { streak: number; best: number; rests: number } {
  const first = [...days].sort()[0], today = dayKey(now);
  let streak = 0, best = 0, used = 0, week = 0;
  if (first) for (let d = noonOf(new Date(first + 'T12:00:00').getTime()); dayKey(d) <= today; d = noonOf(d + DAY_MS)) {
    const k = dayKey(d), w = mondayOf(d);
    if (w !== week) { week = w; used = 0; }
    if (days.has(k)) best = Math.max(best, ++streak);
    else if (k !== today && !frozen.has(k) && streak && ++used > REST_DAYS) streak = used = 0;
  }
  return { streak, best, rests: streak ? REST_DAYS - used : REST_DAYS };
}
/** Los descansos que quedan, en palabras (con racha). */
export const restsTxt = (P: { streak: number; rests: number; trainedToday: boolean }): string =>
  !P.streak ? 'Entrena hoy y empieza otra' : P.rests ? `Te ${P.rests === 1 ? 'queda 1 descanso' : `quedan ${P.rests} descansos`} esta semana` : P.trainedToday ? 'Sin descansos hasta el lunes' : 'Entrena hoy para no perderla';

/** La racha, la mejor racha y lo entrenado hoy, en la semana y siempre. frozen: los días que salvó un escudo de los de antes. */
export function progress(h: HistRow[], now: number, frozen: string[], kg: number): Progress {
  const days = new Set(h.map((r) => dayKey(r.date))), today = dayKey(now), S = streakOf(days, now, new Set(frozen));
  const sum = (list: HistRow[]): Sum => ({ time: list.reduce((a, r) => a + (r.time || 0), 0), kcal: list.reduce((a, r) => a + runKcal(r, kg), 0), runs: list.length, days: new Set(list.map((r) => dayKey(r.date))).size });
  const weekFrom = noonOf(now) - 6.5 * DAY_MS; // los últimos 7 días, hoy incluido
  return { ...S, trainedToday: days.has(today), today: sum(h.filter((r) => dayKey(r.date) === today)), week: sum(h.filter((r) => r.date >= weekFrom)), total: sum(h) };
}

export interface DayVal { time: number; kcal: number; reps: number; perfect: number; ex: Record<string, number> }
export interface DayStats { today: DayVal; yest: DayVal; best: DayVal; week: { k: string; d: Date; v: DayVal }[] }

/** Lo de cada día: hoy, ayer, tu mejor día (sin contar hoy) y los últimos 7 días. */
export function dayStats(h: HistRow[], now: number, kg: number): DayStats {
  const by = new Map<string, DayVal>();
  for (const r of h) {
    const k = dayKey(r.date);
    const d = by.get(k) || { time: 0, kcal: 0, reps: 0, perfect: 0, ex: {} };
    d.time += r.time || 0;
    d.kcal += runKcal(r, kg);
    d.reps += r.reps || 0;
    d.perfect += r.perfect || 0;
    d.ex[r.ex] = (d.ex[r.ex] || 0) + (r.reps || 0);
    by.set(k, d);
  }
  const zero: DayVal = { time: 0, kcal: 0, reps: 0, perfect: 0, ex: {} }, at = (k: string) => by.get(k) || zero;
  const week: DayStats['week'] = [];
  for (let i = 6; i >= 0; i--) {
    const t = noonOf(now) - i * DAY_MS;
    week.push({ k: dayKey(t), d: new Date(t), v: at(dayKey(t)) });
  }
  let best = zero;
  for (const [k, v] of by) if (k !== dayKey(now) && v.time > best.time) best = v;
  return { today: at(dayKey(now)), yest: at(dayKey(noonOf(now) - DAY_MS)), best, week };
}
