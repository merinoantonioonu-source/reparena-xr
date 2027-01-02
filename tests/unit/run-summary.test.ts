// El resumen de la ronda (src/core/run.ts): lo esencial; colgado de la barra, segundos en vez de repeticiones y perfectas.
import { describe, expect, it } from 'vitest';
import type { MarkEnd } from '../../src/core/marks.js';
import { runRecord, summaryOf, type RunStats } from '../../src/core/run.js';

const stats = (o: Partial<RunStats> = {}): RunStats => ({ ex: 'squat', mode: 'combat', reps: 40, perfect: 32, kills: 30, win: true, failWave: null, time: 300, work: 200, score: 5000, bestCombo: 12, kg: 70, ...o });

describe('el resumen de la ronda', () => {
  it('ganada con tres cuartos de perfectas, oro; sin propuesta de rango mientras no toque', () => {
    const S = summaryOf(stats(), false, 5, 5, 'Sentadillas', []);
    expect([S.title, S.got, S.unit, S.pct, S.stars, S.medal]).toEqual(['¡VICTORIA!', 40, 'repeticiones', 80, 3, 'oro']);
    expect(S.fit).toBeNull();
    expect(summaryOf(stats({ reps: 1, perfect: 0, win: false }), true, 1, 5, 'Sentadillas', []).unit).toBe('repetición');
  });

  it('colgado: los segundos, sin porcentaje de perfectas, y la medalla por no soltarse', () => {
    const hang = (o: Partial<RunStats>) => summaryOf(stats({ ex: 'hang', mode: 'bars', reps: 75, perfect: 0, kills: 0, ...o }), false, 3, 3, 'Colgado de la barra', []);
    expect([hang({}).got, hang({}).unit, hang({}).pct]).toEqual([75, 'segundos colgado', null]);
    expect([hang({ falls: 0 }).medal, hang({ falls: 2 }).medal, hang({ falls: 3, win: false }).medal]).toEqual(['oro', 'plata', 'bronce']);
    // (y va al historial: con cero repeticiones no se guardaba ni contaba para nada)
    expect(runRecord(stats({ ex: 'hang', mode: 'bars', reps: 75, perfect: 0 }))?.reps).toBe(75);
  });

  it('el logro: tu marca superada va por delante del récord de siempre; quedarse a las puertas no sale aquí', () => {
    const hist = [{ ex: 'squat', mode: 'combat', reps: 30 }], end = (o: Partial<MarkEnd>): MarkEnd => ({ first: false, beat: false, near: false, got: 5000, old: 4860, secs: false, full: false, ...o });
    const chip = (mark: MarkEnd | null, h = hist) => summaryOf(stats(), false, 5, 5, 'Sentadillas', h, { streakUp: null, notes: null, mark }).chip?.[0] ?? null;
    expect(chip(end({ beat: true }))).toBe('¡Nueva marca! +140 puntos');
    const lv: [string, string][] = [['¡Nivel 2!', '#ffd166']];
    expect(summaryOf(stats(), false, 5, 5, 'Sentadillas', hist, { streakUp: null, notes: lv, mark: end({ beat: true }) }).chip?.[0]).toBe('¡Nueva marca! +140 puntos');
    expect(summaryOf(stats(), false, 5, 5, 'Sentadillas', hist, { streakUp: null, notes: lv, mark: end({}) }).chip?.[0]).toBe('¡Nivel 2!');
    expect(chip(end({ beat: true, got: 75, old: 66, secs: true }))).toBe('¡Nueva marca! +9 s');
    expect(chip(end({ near: true }))).toBe('¡Récord de repeticiones!');
    expect(chip(end({ near: true }), [{ ex: 'squat', mode: 'combat', reps: 90 }])).toBeNull();
    expect(chip(end({ first: true, old: 0 }), [])).toBeNull();
    expect(summaryOf(stats({ score: 33170 }), false, 5, 5, 'Sentadillas', []).tiles[0]).toEqual(['33.170', 'puntos']);
  });
});
