// El resumen de la ronda (src/core/run.ts): lo esencial; colgado de la barra, segundos en vez de repeticiones y perfectas.
import { describe, expect, it } from 'vitest';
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
});
