/**
 * Qué modos y ejercicios se pueden jugar: lo que ofrecen los menús, la página y las misiones. Los del catálogo (`MODE_EX`) que no
 * están aquí no salen en ningún sitio. Sin IWSDK.
 */
import { MODE_EX } from './catalog.js';

/** Los ejercicios de Combate: de pie, sentado y en el suelo. */
export const COMBAT_PLAY_EX = ['squat', 'lunge', 'jsquat', 'slunge', 'skater', 'curl', 'curl2', 'twist', 'fraise', 'thruster', 'frontsq', 'swing', 'dlrow', 'dips', 'splank', 'superman', 'fpress', 'pushup', 'plank1', 'inchworm'];

/** Los modos que se pueden jugar. */
export const PLAY_MODES: string[] = ['combat', 'arcs', 'touch', 'bars', 'trek', 'flow'];

/** Los ejercicios que se pueden jugar en cada modo (de los de `MODE_EX`). */
export const PLAY_MODE_EX: Record<string, string[]> = {
  combat: COMBAT_PLAY_EX,
  arcs: ['squat', 'abs'], // (con abdominales: tumbado, medio tumbado y sentado; RepArena XR)
  touch: ['slam', 'jump', 'abs', 'pushup', 'combo'], // (abdominales y combinado, encendidos a petición del usuario)
  bars: ['row', 'pullup', 'hang'],
  flow: ['flowbat', 'flowtai'], // (RepArena XR: bastones y taichí, al ritmo de la música)
  trek: ['squat', 'lunge', 'pushup'], // (la Travesía de plataformas: con sentadillas, con zancadas o, en plancha, con flexiones —estas dos, también con el avance solo—)
};

/** ¿Se puede jugar este ejercicio en este modo? */
export const playable = (mode: string, ex: string): boolean => PLAY_MODES.includes(mode) && (PLAY_MODE_EX[mode] ?? MODE_EX[mode] ?? []).includes(ex) && (MODE_EX[mode] ?? []).includes(ex);

/** ¿Se juega este ejercicio en algún modo que ya hay? */
export const playableAnywhere = (ex: string): boolean => PLAY_MODES.some((m) => playable(m, ex));

/** El ejercicio con el que se juega el modo: el elegido si vale; si no, el primero que haya (la sentadilla casi siempre). */
export const playableEx = (mode: string, ex: string): string => (playable(mode, ex) ? ex : (PLAY_MODE_EX[mode] ?? MODE_EX[mode] ?? ['squat'])[0] ?? 'squat');
