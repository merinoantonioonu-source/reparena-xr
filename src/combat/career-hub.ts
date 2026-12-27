/**
 * Tu progreso (la meta del día y su cofre, la racha, el nivel y los colores), uno solo para todo el juego: la lógica es src/core/career.ts
 * (con su guardado en `reparena3-career`); aquí se le pone lo que es del juego: dónde se guarda, el día, tu meta y tu peso y los
 * avisos grandes (trofeos). Se crea la primera vez que se
 * pide, ya con los ajustes cargados.
 */
import { Career, type ChestPrize, type LookKey } from '../core/career.js';
import { progress, type Progress, type HistRow } from '../core/days.js';
import { HIST_KEY } from '../core/run.js';
import { store } from '../core/settings.js';
import { HOOKS } from '../core/state.js';
import { num } from '../core/values.js';
import { LOOK } from './fx.js';

let C: Career | null = null;

export function career(): Career {
  if (!C) {
    C = new Career({
      store,
      now: () => Date.now(),
      goalMin: () => num('goalMin'),
      kg: () => num('weight') || 70,
      trophy: (t, s, c) => HOOKS.trophy(t, s, c),
      cheer: (t, c, s) => HOOKS.say(t, c, s, false),
    });
    LOOK.bolt = C.lookHex('bolt');
    LOOK.hands = C.lookHex('hands');
  }
  return C;
}

/** El historial de rondas guardado. */
export const history = (): HistRow[] => store<HistRow[]>(HIST_KEY) ?? [];

/** Tu racha, tu semana y lo de hoy (RepArena: progress), con sus descansos. */
export const progressNow = (h: HistRow[] = history()): Progress => progress(h, Date.now(), career().cr.frozen, num('weight') || 70);

/** Abre el cofre del día, si te espera: el color nuevo queda puesto (se ve ya en las manos o en el rayo). */
export function openChest(): ChestPrize | null {
  const c = career(), P = c.chestOpen();
  LOOK.bolt = c.lookHex('bolt');
  LOOK.hands = c.lookHex('hands');
  return P;
}

/** Cambia el color que llevas puesto (manos o rayo) si ya lo tienes, y lo aplica al rayo. */
export function setLook(k: LookKey, v: string): void {
  const c = career();
  c.lookSet(k, v);
  LOOK.bolt = c.lookHex('bolt');
  LOOK.hands = c.lookHex('hands');
}
