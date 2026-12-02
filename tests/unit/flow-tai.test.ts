// Flow taichí (src/modes/flow/tai.ts): las cintas de cada mano, suaves, al compás; ir encima cuenta; los pasos bajos piden
// bajar con las piernas.
import { describe, expect, it } from 'vitest';
import { breathOf, fitFrom, SPAN, SpanCal, TAI, TAI_MOVES, taiAt, taiChart, TaiRun, taiStep } from '../../src/modes/flow/tai';

const DT = 1 / 72, REF = 1.6, DEPTH = 0.26;
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };

describe('Flow taichí', () => {
  it('la coreografía: figuras enteras, tranquila (un paso de unos 2,6 s, siempre en un pulso)', () => {
    expect(taiStep(60 / 100)).toBeCloseTo(0.6 * 4, 6);
    expect(taiStep(60 / 70)).toBeCloseTo((60 / 70) * 4, 6);
    expect(taiStep(60 / 160)).toBeCloseTo((60 / 160) * 8, 6);
    for (const bpm of [60, 80, 100, 128, 150, 180]) expect(Math.abs(taiStep(60 / bpm) - TAI.stepS)).toBeLessThan(1.2);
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
        for (const e of R.update(t, DT, { ok: true, u: at.lu, y: at.ly }, { ok: true, u: at.ru, y: at.ry }, hy(at.low), REF, DEPTH)) if (e.k !== 'breath') evs.push({ k: e.k, legs: e.legs });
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

describe('el taichí a tu medida y para relajarse', () => {
  const hands = (lu: number, ly: number, ru: number, ry: number) => [{ ok: true, u: lu, y: ly }, { ok: true, u: ru, y: ry }] as const;
  it('la medida: brazos en cruz (la envergadura) y luego arriba (hasta dónde llegas), quietos un momento', () => {
    const C = new SpanCal(), [L, R] = hands(-0.82, REF - 0.2, 0.82, REF - 0.2);
    // (en cruz, quietos)
    let changed = false;
    for (let t = 0; t < SPAN.still + 0.3 && !changed; t += DT) changed = C.update(DT, L, R, REF);
    expect(changed).toBe(true);
    expect(C.step).toBe('up');
    expect(C.span).toBeCloseTo(1.64 + 2 * SPAN.hand, 2);
    // (moviéndose, no cuenta; arriba y quietos, sí)
    const [Lu, Ru] = hands(-0.15, REF + 0.42, 0.15, REF + 0.42);
    changed = false;
    for (let t = 0; t < SPAN.still + 0.3 && !changed; t += DT) changed = C.update(DT, Lu, Ru, REF);
    expect(C.step).toBe('done');
    expect(C.measured).toBe(true);
    expect(C.top).toBeCloseTo(REF + 0.42, 3);
    // a tu medida: los brazos más largos, las cintas más abiertas
    const f = C.fit(REF);
    expect(f.arm).toBeCloseTo(((1.64 + 2 * SPAN.hand) / 2) * TAI.armOfSpan, 3);
  });
  it('sin manos a la vista, no se queda esperando: sigue con tu altura', () => {
    const C = new SpanCal(), off = { ok: false, u: 0, y: 0 };
    let t = 0;
    while (C.step !== 'done' && t < SPAN.wait + 1) {
      C.update(DT, off, off, REF);
      t += DT;
    }
    expect(C.step).toBe('done');
    expect(C.measured).toBe(false);
    expect(C.fit(REF).arm).toBeCloseTo(TAI.arm * REF, 6);
  });
  it('las cintas, a tu medida: con más envergadura se abren más; arriba, hasta donde llegas', () => {
    const chest = TAI_MOVES.findIndex((m) => m.name === 'Abrir el pecho');
    const K = [{ t: 0, p: TAI_MOVES[chest].steps[0], move: chest }, ...TAI_MOVES[chest].steps.map((p, i) => ({ t: 1 + i, p, move: chest }))];
    const big = taiAt(K, 2, REF, { ...at }, fitFrom(2, REF + 0.5)), small = taiAt(K, 2, REF, { ...at }, fitFrom(1.5, REF + 0.5));
    expect(Math.abs(big.ru)).toBeGreaterThan(Math.abs(small.ru));
    // (arriba del todo, a 6 cm de lo que llegan tus manos)
    const sky = TAI_MOVES.findIndex((m) => m.name === 'Estirar hacia el cielo');
    const S = [{ t: 0, p: TAI_MOVES[sky].steps[0], move: sky }, ...TAI_MOVES[sky].steps.map((p, i) => ({ t: 1 + i, p, move: sky }))];
    expect(taiAt(S, 2, REF, { ...at }, fitFrom(1.7, REF + 0.4)).ly).toBeCloseTo(REF + 0.4 - TAI.topGap, 3);
  });
  it('la respiración: al abrir y subir, se toma el aire; al cerrar y bajar, se suelta; quieto, se aguanta estirando', () => {
    const P = TAI_MOVES.find((m) => m.name === 'Abrir el pecho')!.steps;
    expect(breathOf(P[0], P[1])).toBe('in');
    expect(breathOf(P[1], P[2])).toBe('hold');
    expect(breathOf(P[2], P[3])).toBe('out');
    // (cada paso lo dice al empezar)
    const K = taiChart(5, 0.8, 8, false, rng(4)), R = new TaiRun();
    R.load(K);
    let breaths = 0;
    for (let t = K[0].t; t < K[K.length - 1].t + 0.1; t += DT) {
      taiAt(K, t, REF, at);
      for (const e of R.update(t, DT, { ok: true, u: at.lu, y: at.ly }, { ok: true, u: at.ru, y: at.ry }, REF, REF, DEPTH)) if (e.k === 'breath') breaths++;
    }
    expect(breaths).toBe(K.length - 1);
  });
  it('hay estiramientos que se aguantan (la postura se queda quieta un paso)', () => {
    const held = TAI_MOVES.filter((m) => m.steps.some((p, i) => i > 0 && JSON.stringify(p) === JSON.stringify(m.steps[i - 1])));
    expect(held.map((m) => m.name)).toEqual(expect.arrayContaining(['Estirar hacia el cielo', 'Estiramiento lateral', 'Abrir el pecho']));
  });
});

describe('la medida al empezar cada ronda del Flow: solo los brazos en cruz', () => {
  it('en cruz y quietos un segundo, ya está (sin el paso de los brazos arriba)', () => {
    const C = new SpanCal(), L = { ok: true, u: -0.8, y: REF - 0.2 }, R = { ok: true, u: 0.8, y: REF - 0.2 };
    C.reset(true);
    let changed = false;
    for (let t = 0; t < SPAN.still + 0.2 && !changed; t += DT) changed = C.update(DT, L, R, REF);
    expect(changed).toBe(true);
    expect(C.step).toBe('done');
    expect(C.measured).toBe(true);
    expect(C.span).toBeCloseTo(1.6 + 2 * SPAN.hand, 2);
  });
});

import { taiBuzz } from '../../src/modes/flow/tai';
describe('la vibración del taichí', () => {
  it('dentro del margen, seguida y fuerte; en los 5 cm de fuera, latidos cada vez más espaciados y flojos; más lejos, nada', () => {
    const tol = 0.26, on = taiBuzz(0.02, tol)!, edge = taiBuzz(tol, tol)!, out1 = taiBuzz(tol + 0.01, tol)!, out4 = taiBuzz(tol + 0.04, tol)!;
    expect(on.k).toBeGreaterThan(0.8);
    expect(on.dur).toBeGreaterThan(on.every); // (seguida: cada toque dura más que lo que tarda el siguiente)
    expect(edge).toEqual(on); // (en el borde del margen todavía seguida: la mano aún cuenta como encima)
    expect(out1.dur).toBeLessThan(out1.every); // (fuera: latidos)
    expect(out4.every).toBeGreaterThan(out1.every);
    expect(out4.k).toBeLessThan(out1.k);
    expect(taiBuzz(tol + 0.051, tol)).toBeNull();
    expect(taiBuzz(NaN, tol)).toBeNull(); // (sin ver la mano, nada)
  });
});

describe('taichí sin fin', () => {
  it('la coreografía se alarga sola (sin oleadas) y olvida lo ya pasado: nunca se acaba', () => {
    const R = new TaiRun(), beat = 0.6;
    R.load(taiChart(0, beat, 12, true, Math.random));
    const off = { ok: false, u: 0, y: 0 };
    let maxKeys = 0;
    for (let t = 0; t < 600; t += 1 / 30) {
      R.more(beat, true, Math.random);
      R.update(t, 1 / 30, off, off, 1.6, 1.6, 0.3);
      maxKeys = Math.max(maxKeys, R.keys.length);
      expect(R.done).toBe(false);
    }
    expect(R.good).toBeGreaterThan(150);
    expect(maxKeys).toBeLessThan(80);
  });
});
