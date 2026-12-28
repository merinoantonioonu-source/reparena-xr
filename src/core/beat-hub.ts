/**
 * El pulso del juego, uno para todos (RepArena: `BEAT`, `beatP`, `arxBeatP`, de src/70_game.js): el reloj de pulsos de
 * `src/core/beat.ts` con el periodo que toca según el modo (Combate: el ritmo marcado; Arcos: solo con «Arcos al compás»; Toques lo
 * lee de `beat0`). Lo mueve la partida cada fotograma y lo leen los modos, las luciérnagas y los enemigos que bailan.
 */
import { arxBeatP, Beat, beatP, MoteBeat } from './beat.js';
import { num, on, settings } from './values.js';

/** El tempo del Flow si no hay ninguno puesto (pulsos por minuto): siempre va al compás. */
export const FLOW_BPM = 100;

/** El ritmo exacto de la canción (123,4 y no 123: redondeado, a los dos minutos el pulso ya iba medio tiempo desfasado). */
let exact = 0;
export const bpmExact = (v: number): void => {
  exact = v;
};
/** El ritmo de ahora (pulsos por minuto): el puesto, con los decimales de la canción si es el suyo. */
export const bpmNow = (): number => {
  const v = num('bpm');
  return v > 0 && Math.round(exact) === v ? exact : v;
};
const bpm = bpmNow;

/** El periodo del pulso de ahora (s): 0 sin ritmo (RepArena: beatAny). */
export const beatAny = (): number => beatP(settings.mode === 'combat', bpm()) || arxBeatP(settings.mode === 'arcs', on('arcBeat'), bpm()) || (settings.mode === 'flow' ? 60 / (bpm() > 30 ? bpm() : FLOW_BPM) : 0);

export const BEAT = new Beat(beatAny, () => performance.now() / 1000);
/** El baile de las luciérnagas. */
export const MOTES = new MoteBeat();
