// Flow taichí (src/modes/flow/tai.ts): las cintas de cada mano, suaves, al compás; ir encima cuenta; los pasos bajos piden
// bajar con las piernas.
import { describe, expect, it } from 'vitest';
import { TAI, TAI_MOVES, taiAt, taiChart, TaiRun, taiStep } from '../../src/modes/flow/tai';

const DT = 1 / 72, REF = 1.6, DEPTH = 0.26;
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };

describe('Flow taichí', () => {
  it('la coreografía: figuras enteras, un paso cada dos pulsos (a medio tiempo si la canción va deprisa)', () => {
    expect(taiStep(60 / 70)).toBeCloseTo((60 / 70) * TAI.beats, 6);
    expect(taiStep(60 / 120)).toBeCloseTo(0.5 * TAI.beats * 2, 6);
    const K = taiChart(5, 0.8, 16, true, rng(3));
    expect(K.length).toBeGreaterThanOrEqual(17);
    for (let i = 2; i < K.length; i++) expect(K[i].t - K[i - 1].t).toBeCloseTo(taiStep(0.8), 6);
    // solo brazos: ninguna figura de piernas
    const A = taiChart(5, 0.8, 40, false, rng(3));
    for (const k of A) if (k.move >= 0) expect(TAI_MOVES[k.move].legs).toBe(false);
    expect(taiChart(5, 0.8, 60, true, rng(9)).some((k) => k.move >= 0 && TAI_MOVES[k.move].legs)).toBe(true);
  });
  it('las cintas pasan por cada postura y van suaves entre ellas (sin saltos)', () => {
    const K = taiChart(5, 0.8, 16, true, rng(3));
    taiAt(K, K[3].t, REF, at);
    expect(at.lu).toBeCloseTo(K[3].p.lu * TAI.arm * REF, 6);
    expect(at.ry).toBeCloseTo(K[3].p.ry * REF, 6);
    let px = NaN, py = NaN, maxJump = 0;
    for (let t = K[0].t; t < K[K.length - 1].t; t += DT) {
      taiAt(K, t, REF, at);
      if (!Number.isNaN(px)) maxJump = Math.max(maxJump, Math.hypot(at.lu - px, at.ly - py));
      px = at.lu;
      py = at.ly;
    }
    expect(maxJump).toBeLessThan(0.05); // (en un fotograma: suave)
  });
  it('con las manos encima de sus cintas, cada paso cuenta; con una fuera, no', () => {
    const K = taiChart(5, 0.8, 8, false, rng(5));
    const follow = (miss: number) => {
      const R = new TaiRun(), evs: string[] = [];
      R.load(K);
      for (let t = K[0].t; t < K[K.length - 1].t + 0.1; t += DT) {
        taiAt(K, t, REF, at);
        const L = { ok: true, u: at.lu + (miss === 0 ? 0.4 : 0.03), y: at.ly };
        const Rh = { ok: true, u: at.ru - 0.02, y: at.ry + (miss === 1 ? 0.4 : 0.02) };
        for (const e of R.update(t, DT, L, Rh, REF, REF, DEPTH)) evs.push(e.k);
      }
      return { evs, R };
    };
    const a = follow(-1);
    expect(a.evs.filter((k) => k === 'step').length).toBe(K.length - 1);
    expect(a.R.done).toBe(true);
    expect(a.R.score).toBeGreaterThan(0);
    const b = follow(0);
    expect(b.evs.filter((k) => k === 'step').length).toBe(0);
    expect(follow(1).R.combo).toBe(0);
  });
  it('en los pasos bajos, además, hay que bajar con las piernas (la cabeza)', () => {
    const K = taiChart(5, 0.8, 4, true, () => 0.3).slice(0, 1);
    // (la figura de abrazar el árbol: dos pasos bajos)
    const hug = TAI_MOVES.findIndex((m) => m.name === 'Abrazar el árbol');
    K.push(...TAI_MOVES[hug].steps.map((p, i) => ({ t: 5 + i * taiStep(0.8), p, move: hug })));
    const play = (hy: (low: boolean) => number) => {
      const R = new TaiRun(), evs: { k: string; legs: boolean }[] = [];
      R.load(K);
      for (let t = K[0].t; t < K[K.length - 1].t + 0.1; t += DT) {
        taiAt(K, t, REF, at);
        for (const e of R.update(t, DT, { ok: true, u: at.lu, y: at.ly }, { ok: true, u: at.ru, y: at.ry }, hy(at.low), REF, DEPTH)) evs.push({ k: e.k, legs: e.legs });
      }
      return evs;
    };
    const bent = play(() => REF); // (de pie todo el rato, doblando la cintura)
    expect(bent.some((e) => e.k === 'miss' && !e.legs)).toBe(true);
    const squat = play((low) => (low ? REF - DEPTH * 0.7 : REF));
    expect(squat.every((e) => e.k === 'step')).toBe(true);
  });
  it('una mano que las gafas no ven se da por buena', () => {
    const K = taiChart(5, 0.8, 4, false, rng(2)), R = new TaiRun();
    R.load(K);
    let steps = 0;
    for (let t = K[0].t; t < K[K.length - 1].t + 0.1; t += DT) {
      taiAt(K, t, REF, at);
      for (const e of R.update(t, DT, { ok: false, u: 0, y: 0 }, { ok: true, u: at.ru, y: at.ry }, REF, REF, DEPTH)) if (e.k === 'step') steps++;
    }
    expect(steps).toBe(K.length - 1);
  });
});
