// Tu marca con lo que tienes puesto (src/core/mark-now.ts): cada forma de jugar, la suya; de dónde sale la primera vez; y la ronda
// entera, de empezar a guardarla.
import { beforeEach, describe, expect, it } from 'vitest';
import { markable, markName, markNow, RACE, raceBegin, raceEnd, roundSpec } from '../../src/core/mark-now.js';
import { markId, MARK_KEY, type MarkBook } from '../../src/core/marks.js';
import { PLAY_MODE_EX, PLAY_MODES } from '../../src/core/playable.js';
import { initSettings, setSetting, store } from '../../src/core/settings.js';
import { CAMP } from '../../src/core/campaign.js';
import { CESIUM_KEY } from '../../src/modes/trek/map/map-key.js';
import { Mem } from './mem.js';

const id = (): string => markId(roundSpec());
/** Lo que cambia el identificador al poner un ajuste (y vuelve a como estaba). */
function differs(k: string, v: string | number, back: string | number): boolean {
  const a = id();
  setSetting(k, v);
  const b = id();
  setSetting(k, back);
  expect(id(), k).toBe(a);
  return a !== b;
}
const row = (o: object) => ({ ex: 'pushup', mode: 'combat', reps: 0, perfect: 0, kills: 0, win: true, time: 60, work: 50, kcal: 5, score: 1, combo: 1, date: Date.now() - 1e6, ...o });

beforeEach(() => {
  (globalThis as unknown as { localStorage: Mem }).localStorage = new Mem();
  initSettings();
  CAMP.run = null;
  RACE.stop();
});

describe('cada ronda, su marca', () => {
  it('en todos los modos y ejercicios que se juegan hay marca, y ninguna se repite; en el taichí no', () => {
    const seen = new Set<string>();
    for (const m of PLAY_MODES) for (const ex of PLAY_MODE_EX[m]) {
      setSetting('mode', m);
      setSetting('exercise', ex);
      expect(markable(), `${m} ${ex}`).toBe(ex !== 'flowtai');
      expect(seen.has(id()), id()).toBe(false);
      seen.add(id());
    }
    setSetting('mode', 'flow');
    setSetting('exercise', 'flowtai');
    expect(markNow()).toBeNull();
    raceBegin();
    expect(RACE.on).toBe(false);
  });
  it('otra forma de jugar, otra marca; lo que no cambia lo que se pide (las vidas, el entorno), la misma', () => {
    setSetting('exercise', 'pushup');
    expect(differs('waves', 2, 5)).toBe(true);
    expect(differs('toFail', 1, 0)).toBe(true);
    expect(differs('lives', 7, 3)).toBe(false);
    expect(differs('scenery', 'nature', 'arena')).toBe(false);
    setSetting('mode', 'touch');
    setSetting('exercise', 'combo');
    expect(differs('comboBase', 'floor', 'stand')).toBe(true);
    setSetting('mode', 'bars');
    setSetting('exercise', 'row');
    expect(differs('barRope', 1, 0)).toBe(true);
    expect(differs('barPara', 'sky', '')).toBe(true);
    expect(differs('barPara', 'madrid', '')).toBe(false); // (sin la clave del mapa se juega el remo de siempre)
    store(CESIUM_KEY, 'x');
    expect(differs('barPara', 'madrid', '')).toBe(true);
    setSetting('mode', 'trek');
    setSetting('exercise', 'pushup');
    for (const [k, v] of [['trekAuto', 1], ['trekFly', 1], ['trekDaily', 1]] as const) expect(differs(k, v, 0), k).toBe(true);
    setSetting('exercise', 'squat');
    expect(differs('trekAuto', 1, 0)).toBe(false); // (con sentadillas no hay avance solo)
  });
  it('sobre el mapa, a tu aire: sin oleadas ni al fallo', () => {
    store(CESIUM_KEY, 'x');
    setSetting('mode', 'trek');
    setSetting('exercise', 'pushup');
    setSetting('trekFly', 1);
    setSetting('flyMap', 'madrid');
    setSetting('toFail', 1);
    expect(roundSpec()).toMatchObject({ how: 'mapa', waves: 0, fail: false });
  });
  it('con palabras: el ejercicio, el modo, el rango, lo larga que es y cómo se juega', () => {
    setSetting('exercise', 'pushup');
    expect(markName(id())).toBe('Flexiones en Combate · Cabo · 5 oleadas');
    expect(markName(id(), true)).toBe('Cabo · 5 oleadas');
    setSetting('waves', 1);
    expect(markName(id(), true)).toBe('Cabo · 1 oleada');
    setSetting('toFail', 1);
    setSetting('lives', 1);
    expect(markName(id(), true)).toBe('Cabo · al fallo con 1 vida');
    setSetting('toFail', 0);
    setSetting('mode', 'trek');
    setSetting('exercise', 'pushup');
    setSetting('waves', 7);
    setSetting('trekFly', 1);
    setSetting('trekAuto', 1);
    setSetting('trekDaily', 1);
    expect(markName(id())).toBe('Flexiones en Travesía · Cabo · 7 tramos · ruta del día · volando · avance solo');
    store(CESIUM_KEY, 'x');
    setSetting('flyMap', 'madrid');
    expect(markName(id())).toBe('Flexiones en Travesía · Cabo · vuelo libre');
    // (ninguna deja algo sin nombre)
    for (const m of PLAY_MODES) for (const ex of PLAY_MODE_EX[m]) {
      setSetting('mode', m);
      setSetting('exercise', ex);
      expect(markName(id())).not.toMatch(/undefined|NaN|\||· ·/);
    }
  });
  it('colgado, en segundos', () => {
    setSetting('mode', 'bars');
    setSetting('exercise', 'hang');
    setSetting('hangTime', 40);
    expect(roundSpec().secs).toBe(true);
    expect(roundSpec().need(0)).toBe(40);
  });
});

describe('una ronda entera', () => {
  const play = (pts: number): void => {
    raceBegin();
    for (let w = 1; w <= 5; w++) for (let i = 0; i < 20; i++) RACE.step(w, i / 20, Math.round((pts * (w - 1 + i / 20)) / 5));
  };
  it('la primera se estrena, la segunda la supera y la tercera se queda a las puertas', () => {
    setSetting('exercise', 'pushup');
    expect(markNow()).toEqual({ id: id(), mark: null, secs: false, full: false });
    play(1000);
    expect(raceEnd(1000, false)).toMatchObject({ first: true });
    expect(markNow()!.mark).toMatchObject({ s: 1000, n: 1 });
    play(1200);
    expect(raceEnd(1200, false)).toMatchObject({ beat: true, old: 1000 });
    play(1190);
    expect(raceEnd(1190, false)).toMatchObject({ near: true, old: 1200 });
    expect(markNow()!.mark).toMatchObject({ s: 1200, h: [1000, 1200, 1190] });
    // (en otro rango, otra marca)
    expect(Object.keys(store<MarkBook>(MARK_KEY)!)).toHaveLength(1);
    setSetting('rank', 'sargento');
    expect(markNow()!.mark).toBeNull();
  });
  it('la que terminas tú no cuenta, salvo al fallo, sin fin o a tu aire, que se acaban así', () => {
    setSetting('exercise', 'pushup');
    play(1000);
    expect(raceEnd(500, true)).toBeNull();
    expect(store(MARK_KEY)).toBeNull();
    setSetting('toFail', 1);
    play(1000);
    expect(raceEnd(500, true)).toMatchObject({ first: true });
  });
  it('la primera vez, de tu historial; y los niveles de la campaña no cuentan', () => {
    setSetting('exercise', 'pushup');
    const r = roundSpec();
    let ask = 0;
    for (let i = 0; i < r.waves; i++) ask += r.need(i);
    store('reparena3-history', [row({ reps: ask, score: 4321 }), row({ reps: 3, score: 99999 })]);
    expect(markNow()!.mark).toMatchObject({ s: 4321, t: [] });
    // (jugada una, en otro rango se empieza de cero: el historial no dice con qué rango fue cada una)
    raceBegin();
    expect(raceEnd(4000, false)).toMatchObject({ first: false, near: true, old: 4321 });
    setSetting('rank', 'sargento');
    expect(markNow()!.mark).toBeNull();
    setSetting('rank', 'cabo');
    expect(markNow()!.mark).toMatchObject({ s: 4321, h: [4321, 4000] });
    CAMP.run = { id: 'x', lv: 1 } as never;
    expect(markNow()).toBeNull();
    raceBegin();
    expect(RACE.on).toBe(false);
    expect(raceEnd(5000, false)).toBeNull();
  });
});
