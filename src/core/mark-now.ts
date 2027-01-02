/**
 * Tu marca, con lo que tienes puesto (la lógica, pura, en `marks.ts`): qué ronda vas a jugar, cuál es tu marca en ella y la carrera de
 * la ronda en marcha (`RACE`), que enseñan el marcador, el descanso y el final. La leen también el menú, la cortinilla y la página. Sin
 * IWSDK: con pruebas en tests/unit/mark-now.test.ts.
 */
import { CAMP } from './campaign.js';
import { EX_NAMES, MODE_NAMES, RANKS } from './catalog.js';
import { DAY_ONLY, markEnd, markFull, markId, markOf, MarkRace, markSeed, MARK_KEY, type Mark, type MarkEnd, type RoundSpec, type SeedRow } from './marks.js';
import { HIST_KEY } from './run.js';
import { hangSecs, nLives, nWaves, rankIdx, store, waveReps } from './settings.js';
import { num, on, settings, str } from './values.js';
import { mapWanted, paraSky, paraWanted } from '../modes/trek/map/map-key.js';

/** La carrera de la ronda en marcha. */
export const RACE = new MarkRace();

/** ¿Tiene marca lo que vas a jugar? El taichí, no (se juega para relajarse, sin nada que ganar), ni los niveles de la campaña. */
export const markable = (): boolean => !CAMP.run && !(settings.mode === 'flow' && settings.exercise === 'flowtai');

/** ¿Sobre el mapa, a tu aire? (sin oleadas: la ronda se acaba cuando quieres) */
const freeFlight = (): boolean => settings.mode === 'trek' && mapWanted();

// la forma de jugarlo, cuando hace de la ronda otra distinta
function how(): string {
  const { mode, exercise: ex } = settings;
  if (mode === 'touch') return ex === 'combo' ? str('comboBase') : '';
  if (mode === 'bars') return ex !== 'row' ? '' : paraWanted() ? (paraSky() ? 'cielo' : 'parapente') : num('barRope') > 0 ? 'cuerda' : '';
  if (mode !== 'trek') return '';
  if (freeFlight()) return 'mapa';
  return [on('trekDaily') ? DAY_ONLY : '', ex === 'pushup' && num('trekFly') > 0 ? 'vuelo' : '', ex !== 'squat' && num('trekAuto') > 0 ? 'solo' : ''].filter(Boolean).join('+');
}

/** La ronda que tienes puesta. */
export function roundSpec(): RoundSpec {
  const hang = settings.mode === 'bars' && settings.exercise === 'hang', free = freeFlight();
  return { mode: settings.mode, ex: settings.exercise, how: how(), rank: rankIdx(), waves: free ? 0 : nWaves(), need: hang ? hangSecs : waveReps, fail: !free && num('toFail') > 0, lives: nLives(), secs: hang };
}

/** Tu marca en esa ronda: la guardada o, si en ese ejercicio aún no hay ninguna (lo que jugaste antes de que hubiera marcas), la que
 * salga del historial. (El historial no dice el rango: con una marca ya puesta, otro rango se estrena.) */
export function markFor(r: RoundSpec, now = Date.now()): Mark | null {
  const book = store<object>(MARK_KEY), m = markOf(book, markId(r), now);
  return m ?? (Object.keys(book ?? {}).some((id) => id.startsWith(`${r.mode}|${r.ex}|`)) ? null : markSeed(r, store<SeedRow[]>(HIST_KEY) ?? []));
}
export interface MarkNow {
  /** Qué ronda es. */
  id: string;
  /** Tu marca en la ronda que tienes puesta (null: la estrenas), si se cuenta en segundos y si ya no se puede mejorar. */
  mark: Mark | null;
  secs: boolean;
  full: boolean;
}
/** Para el menú, la cortinilla y la página (null: en esto no hay marca). */
export function markNow(): MarkNow | null {
  if (!markable()) return null;
  const r = roundSpec(), mark = markFor(r);
  return { id: markId(r), mark, secs: r.secs, full: markFull(r, mark) };
}

/** Lo que dice de la ronda su forma de jugarla (la tercera parte de `markId`). */
const HOW: Record<string, string> = { stand: 'de pie', floor: 'en plancha', abs: 'boca arriba', cielo: 'combate en el cielo', parapente: 'parapente', cuerda: 'por la cuerda', mapa: 'vuelo libre', dia: 'ruta del día', vuelo: 'volando', solo: 'avance solo' };
/** Una marca, con palabras: «Flexiones en Combate · Cabo · 5 oleadas» (`short`, sin el ejercicio ni el modo: «Cabo · 5 oleadas»). */
export function markName(id: string, short = false): string {
  const [mode, ex, how, rank, len = ''] = id.split('|'), fail = /^fallo(\d+)$/.exec(len), trek = mode === 'trek', n = parseInt(len, 10);
  const long = fail ? `al fallo${Number(fail[1]) ? ` con ${fail[1]} ${fail[1] === '1' ? 'vida' : 'vidas'}` : ''}` : n ? `${n} ${trek ? (n === 1 ? 'tramo' : 'tramos') : n === 1 ? 'oleada' : 'oleadas'}` : how.includes('mapa') ? '' : 'sin fin';
  const parts = [RANKS[Number(rank)]?.[1] ?? '', long, ...how.split('+').map((k) => HOW[k] ?? '')].filter(Boolean);
  return [...(short ? [] : [`${EX_NAMES[ex] ?? ex} en ${MODE_NAMES[mode] ?? mode}`]), ...parts].join(' · ');
}

/** Empieza la ronda: contra tu marca. */
export function raceBegin(): void {
  if (!markable()) {
    RACE.stop();
    return;
  }
  const r = roundSpec(), m = markFor(r);
  RACE.begin(markId(r), m, r.waves, r.secs, markFull(r, m), r.need);
}
/** Acaba la ronda con `got`; `quit`, la has terminado tú. Guarda lo que toque y dice cómo ha quedado (null: no cuenta). */
export function raceEnd(got: number, quit: boolean, now = Date.now()): MarkEnd | null {
  // (a tu aire o sin fin, terminarla tú es como se acaba)
  const { book, end } = markEnd(store(MARK_KEY), RACE, Math.round(got), !quit || RACE.open, now);
  RACE.stop();
  if (end) store(MARK_KEY, book);
  return end;
}
