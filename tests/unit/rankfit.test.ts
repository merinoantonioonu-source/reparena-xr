// Proponer subir o bajar de rango al acabar la ronda (src/core/rankfit.ts): lo que pidió el usuario, regla a regla.
import { describe, expect, it } from 'vitest';
import { FIT_KEY, fitAdd, type FitAsk, type FitBook, type FitRound } from '../../src/core/rankfit.js';
import { XFER_KEYS } from '../../src/services/xfer.js';

const R = (o: Partial<FitRound> = {}): FitRound => ({ id: 'combat|squat', rank: 2, top: 6, win: true, manual: false, campaign: false, endless: false, reps: 40, perfect: 30, ...o });
const WIN = R(), FLOJA = R({ perfect: 20 }), LOSS = R({ win: false });
/** Juega varias seguidas: lo que se propone tras cada una y el cuaderno al final. */
function play(rounds: FitRound[], book: FitBook | null = null): { asks: FitAsk[]; book: FitBook } {
  let b: FitBook = book ?? {};
  const asks = rounds.map((r) => {
    const o = fitAdd(b, r);
    b = o.book;
    return o.ask;
  });
  return { asks, book: b };
}

describe('proponer subir o bajar de rango', () => {
  it('tres ganadas seguidas con un 70 % de perfectas o más: subir', () => {
    expect(play([WIN, WIN, WIN]).asks).toEqual([null, null, 'up']);
    expect(play([R({ perfect: 28 }), R({ perfect: 28 }), R({ perfect: 28 })]).asks[2]).toBe('up'); // (justo el 70 %)
  });
  it('ganar con menos perfectas, o perder, rompe la racha de subir', () => {
    expect(play([WIN, WIN, FLOJA, WIN, WIN]).asks).toEqual([null, null, null, null, null]);
    expect(play([WIN, WIN, LOSS, WIN, WIN, WIN]).asks).toEqual([null, null, null, null, null, 'up']);
  });
  it('dos derrotas seguidas: bajar; ganar entre medias (aunque sea sin perfectas) la rompe', () => {
    expect(play([LOSS, LOSS]).asks).toEqual([null, 'down']);
    expect(play([LOSS, FLOJA, LOSS]).asks).toEqual([null, null, null]);
  });
  it('una vez propuesto, la cuenta empieza de cero (le hagas caso o no)', () => {
    expect(play([WIN, WIN, WIN, WIN, WIN, WIN]).asks).toEqual([null, null, 'up', null, null, 'up']);
    expect(play([LOSS, LOSS, LOSS, LOSS]).asks).toEqual([null, 'down', null, 'down']);
  });
  it('las que no cuentan ni suman ni rompen la racha: terminadas por ti, sin repeticiones, campaña, al fallo o sin fin', () => {
    for (const no of [R({ manual: true, win: false }), R({ reps: 0, perfect: 0, win: false }), R({ campaign: true }), R({ campaign: true, win: false }), R({ endless: true, win: false })]) {
      expect(play([WIN, no, WIN, no, WIN]).asks).toEqual([null, null, null, null, 'up']);
      expect(play([LOSS, no, no, LOSS]).asks).toEqual([null, null, null, 'down']);
      expect(play([no, no, no, no]).asks).toEqual([null, null, null, null]);
    }
  });
  it('cada modo y ejercicio, lo suyo; y al cambiar de rango a mano, de cero', () => {
    const curl = R({ id: 'combat|curl' });
    expect(play([WIN, curl, WIN, curl, WIN]).asks).toEqual([null, null, null, null, 'up']);
    expect(play([WIN, WIN, R({ rank: 3 }), R({ rank: 3 }), R({ rank: 3 })]).asks).toEqual([null, null, null, null, 'up']);
  });
  it('de general no se sube ni de recluta se baja', () => {
    expect(play([WIN, WIN, WIN, WIN].map((r) => ({ ...r, rank: 6 }))).asks).toEqual([null, null, null, null]);
    expect(play([LOSS, LOSS, LOSS].map((r) => ({ ...r, rank: 0 }))).asks).toEqual([null, null, null]);
  });
  it('lo guardado con otra forma se respeta y no estorba; la clave viaja con la sincronización', () => {
    const old = { 'arcs|squat': [1, 2], x: 7, 'combat|squat': 'algo' };
    const { book, asks } = play([WIN, WIN, WIN], old);
    expect(asks[2]).toBe('up');
    expect(book['arcs|squat']).toEqual([1, 2]);
    expect(book.x).toBe(7);
    expect(play([WIN], null).book['combat|squat']).toEqual({ up: 1, down: 0, rank: 2 });
    expect(XFER_KEYS).toContain(FIT_KEY);
  });
});
