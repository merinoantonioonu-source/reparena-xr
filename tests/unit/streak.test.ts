// La racha (src/core/days.ts): los días entrenados, con dos descansos por semana (de lunes a domingo) sin perderla.
import { describe, expect, it } from 'vitest';
import { DAY_MS, dayKey, noonOf, restsTxt, streakOf } from '../../src/core/days.js';

const mon = noonOf(new Date(2026, 10, 9).getTime()); // lunes 9 de noviembre de 2026
// «X» entrena, «.» descansa, desde el lunes; el último es hoy
const S = (plan: string, frozen: number[] = []) => {
  const p = plan.replace(/ /g, ''), at = (i: number) => dayKey(noonOf(mon + i * DAY_MS));
  return streakOf(new Set([...p].flatMap((c, i) => (c === 'X' ? [at(i)] : []))), noonOf(mon + (p.length - 1) * DAY_MS), new Set(frozen.map(at)));
};

describe('la racha con dos descansos por semana', () => {
  it('sin entrenar nunca, nada', () => {
    expect(S('...')).toEqual({ streak: 0, best: 0, rests: 2 });
  });
  it('los descansos no suman, pero no la cortan; hoy no gasta descanso hasta que acaba', () => {
    expect(S('X')).toEqual({ streak: 1, best: 1, rests: 2 });
    expect(S('XX.')).toEqual({ streak: 2, best: 2, rests: 2 });
    expect(S('XX.X')).toEqual({ streak: 3, best: 3, rests: 1 });
    expect(S('XX.X..')).toEqual({ streak: 3, best: 3, rests: 0 });
  });
  it('el tercero de la misma semana la corta, y la nueva empieza con los suyos', () => {
    expect(S('XX...X')).toEqual({ streak: 1, best: 2, rests: 2 }); // (tres seguidos: mié, jue, vie)
    expect(S('X..X.X.')).toEqual({ streak: 1, best: 2, rests: 2 });
    expect(S('XX....')).toMatchObject({ streak: 0, best: 2 });
  });
  it('cada lunes, dos descansos otra vez', () => {
    expect(S('XXXXX.. X.X.XXX ..X')).toEqual({ streak: 11, best: 11, rests: 0 });
    expect(S('X..')).toMatchObject({ streak: 1, rests: 1 });
    expect(S('XXXXX.. .')).toEqual({ streak: 5, best: 5, rests: 2 });
  });
  it('los días que salvó un escudo de los de antes, gratis', () => {
    expect(S('X...X')).toMatchObject({ streak: 1 });
    expect(S('X...X', [1])).toEqual({ streak: 2, best: 2, rests: 0 });
  });
  it('el cambio de hora no salta días', () => {
    const from = noonOf(new Date(2026, 0, 1).getTime()), days = new Set<string>();
    for (let i = 0; i < 360; i++) days.add(dayKey(noonOf(from + i * DAY_MS)));
    expect(streakOf(days, noonOf(from + 359 * DAY_MS), new Set())).toEqual({ streak: 360, best: 360, rests: 2 });
  });
  it('lo que quedan, en palabras', () => {
    const t = (streak: number, rests: number, trainedToday: boolean) => restsTxt({ streak, rests, trainedToday });
    expect([t(0, 2, false), t(3, 2, true), t(3, 1, false), t(3, 0, true), t(3, 0, false)]).toEqual(['Entrena hoy y empieza otra', 'Te quedan 2 descansos esta semana', 'Te queda 1 descanso esta semana', 'Sin descansos hasta el lunes', 'Entrena hoy para no perderla']);
  });
});
