/**
 * La cortinilla de lo que tienes puesto: junta los ajustes (la puntería, las armas, la cuerda, el vuelo, los movimientos de Toques…) y los
 * números de la ronda (oleadas o tramos, lo que pide cada uno y las vidas) para `cortOf` y `cortDraw`. Sin IWSDK: con pruebas en
 * tests/unit/cortinilla.test.ts.
 */
import { EX_NAMES, MODE_COL, MODE_NAMES } from '../core/catalog.js';
import { autoAim, fistsOn, pistolOn, swordSet } from '../core/rules.js';
import { markNow } from '../core/mark-now.js';
import { markNum } from '../core/marks.js';
import { hangSecs, nLives, nWaves, rankName, waveReps } from '../core/settings.js';
import { num, on, settings, str } from '../core/values.js';
import { ROPE } from '../modes/bars/rope.js';
import { mapWanted, paraWanted } from '../modes/trek/map/map-key.js';
import { tramoLen } from '../modes/trek/plat/runner.js';
import { cortFacts, type CortRound, type CortText } from './cortinilla.js';
import { SWORD_HANDS } from '../combat/sword-logic.js';
import { cortOf, type CortIn, type Fire } from './cortinilla-textos.js';

const list = (key: string): string[] => str(key).split(',').filter(Boolean);
/** Cómo sale el rayo con lo que llevas (RepArena: swordSet, pistolOn, fistsOn, autoAim y la puntería). */
const fireNow = (): Fire => (swordSet() && (settings.mode !== 'combat' || SWORD_HANDS.sides(str('sword'), str('swordHand')).length) ? 'sword' : pistolOn() ? 'pistol' : fistsOn() ? 'fists' : autoAim() ? 'auto' : settings.aim === 'hands' ? 'hands' : 'gaze');

/** Los ajustes que cambian cómo se hace el ejercicio. */
export function cortIn(): CortIn {
  const base = str('comboBase');
  return {
    mode: settings.mode,
    exercise: settings.exercise,
    fire: fireNow(),
    splHold: num('splHold'),
    supHold: num('supHold'),
    hangPit: str('hangPit'),
    barRope: num('barRope') > 0,
    barPara: paraWanted() ? str('barPara') : '', // (sin mapa ni clave, el remo de siempre)
    trekAuto: num('trekAuto') > 0,
    trekFly: num('trekFly') > 0,
    flap: num('flyWing') === 0 || (num('flyWing') === 2 && !mapWanted()),
    standFly: num('standFly') > 0 && mapWanted(), // (de pie solo se vuela sobre el mapa)
    comboBase: base,
    comboMoves: list(base === 'floor' ? 'comboFloor' : base === 'abs' ? 'comboAbs' : 'comboStand'),
    comboSeq: str('comboOrder') !== 'random',
    absMoves: list('absMoves'),
    flowLegs: num('flowLegs') > 0,
    perfRing: num('perfRing') > 0,
  };
}

/** Los números de la ronda: cada cosa como la cuenta el marcador (los tramos de la Travesía y la cuerda, en metros; el parapente, en remos). */
export function cortRound(): CortRound {
  const { mode, exercise: ex } = settings, trek = mode === 'trek', row = mode === 'bars' && ex === 'row', para = row && paraWanted(), rope = row && !para && num('barRope') > 0;
  const o: CortRound = { parts: trek ? 'Tramos' : 'Oleadas', waves: nWaves(), toFail: num('toFail') > 0, unit: 'Repeticiones', need: waveReps, lives: nLives() };
  if (mode === 'flow') Object.assign(o, { unit: '', lives: null, free: ex === 'flowtai' ? 'Sin oleadas' : undefined });
  else if (trek) Object.assign(o, { unit: 'Metros', need: (i: number) => tramoLen(waveReps(i)), lives: null, free: mapWanted() ? 'Vuelo libre' : undefined });
  else if (mode === 'bars' && ex === 'hang') Object.assign(o, { unit: 'Segundos', need: hangSecs });
  else if (rope) Object.assign(o, { unit: 'Metros', need: (i: number) => Math.round(waveReps(i) * ROPE.perRep) });
  else if (para) Object.assign(o, { unit: 'Remos', lives: str('barPara') === 'sky' ? o.lives : null }); // (sobre el mapa no te ataca nadie)
  return o;
}

/** El dibujo que toca (null, si el ejercicio no está en ese modo). */
export const cortArt = (): string | null => cortOf(cortIn())?.art ?? null;

/** Todo lo que se escribe en la cortinilla de ahora. */
export function cortNow(): CortText | null {
  const cort = cortOf(cortIn()), { mode, exercise } = settings, K = on('ghost') ? markNow() : null;
  return cort && { cort, name: EX_NAMES[exercise] ?? exercise, mode: MODE_NAMES[mode] ?? mode, col: MODE_COL[mode] ?? '#8c86b4', rank: rankName(), facts: cortFacts(cortRound()), mark: K?.mark && !K.full ? markNum(K.mark.s, K.secs) : '' };
}
