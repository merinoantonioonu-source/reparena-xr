// Retos que se adaptan a ti (src/core/adapt.ts y, en la Travesía, `trekFavor` y `favor` en src/modes/trek/plat/course.ts):
// se pide lo que llevas rato sin hacer (de lado, hondo, saltar), lo más atrasado primero y nunca seguido; el ritmo cambia
// poco de una oleada a otra según los golpes y el pulso; y el tramo de la Travesía trae de más los retos de eso, sin romper
// ninguna regla del recorrido (y sin favoritos, el mismo recorrido de siempre con la misma semilla).
import { describe, expect, it } from 'vitest';
import { ADAPT, MoveLog, paceK } from '../../src/core/adapt.js';
import { buildCourse, courseRules, FAVOR_OF, trekFavor } from '../../src/modes/trek/plat/course.js';
import type { CourseEnv, PlatTune } from '../../src/modes/trek/plat/types.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

/** Avanza el registro `s` segundos a 10 fotogramas por segundo con la cabeza en (x, y) y 1,6 m de altura de pie. */
const run = (L: MoveLog, t0: number, s: number, x: number, y: number): number => {
  let t = t0;
  for (let i = 0; i < s * 10; i++) L.update((t += 0.1), x, y, 1.6);
  return t;
};

describe('lo que llevas rato sin hacer', () => {
  it('nada al empezar; de lado, pasados sus 12 s quieto', () => {
    const L = new MoveLog();
    L.reset(0, 0);
    expect(L.need()).toBeNull();
    let t = run(L, 0, ADAPT.sideT - 1, 0, 1.6);
    expect(L.need()).toBeNull();
    t = run(L, t, 1.5, 0, 1.6);
    expect(L.need()).toBe('side');
  });
  it('lo que haces no se pide: apartarse, bajar hondo y saltar lo apuntan', () => {
    const L = new MoveLog();
    L.reset(0, 0);
    let t = 0;
    for (let k = 0; k < 6; k++) {
      t = run(L, t, 5, (k % 2) * 0.5, 1.2); // (de lado y abajo, cada 5 s)
      t = run(L, t, 0.3, (k % 2) * 0.5, 1.7); // (y un salto)
    }
    expect(L.need()).toBeNull();
  });
  it('lo más atrasado, primero; y lo que no vale, no', () => {
    const L = new MoveLog();
    L.reset(0, 0);
    let t = 0;
    for (let k = 0; k < 6; k++) t = run(L, t, 5, (k % 2) * 0.5, 1.6); // (de lado sí; ni hondo ni saltos)
    expect(L.need()).toBe('deep'); // (30 s: dos veces su umbral; saltar, 1,2)
    expect(L.need((k) => k !== 'deep')).toBe('jump');
  });
  it('tras pedir algo, un rato sin pedir nada; si no lo haces, vuelve antes', () => {
    const L = new MoveLog();
    L.reset(0, 0);
    let t = run(L, 0, 13, 0, 1.2); // (abajo todo el rato: hondo no; y nunca de lado)
    expect(L.need()).toBe('side');
    L.served('side');
    expect(L.need()).toBeNull();
    t = run(L, t, ADAPT.cool - 0.5, 0, 1.2);
    expect(L.need()).toBeNull();
    t = run(L, t, 1, 0, 1.2);
    expect(L.need()).toBe('side');
    // (si te apartas, se acabó)
    L.served('side');
    t = run(L, t, ADAPT.cool + 1, 0.6, 1.2);
    expect(L.need((k) => k === 'side')).toBeNull();
  });
  it('needs: todo lo que toca, de lo más atrasado a lo menos', () => {
    const L = new MoveLog();
    L.reset(0, 0);
    run(L, 0, 40, 0, 1.6);
    expect(L.needs()).toEqual(['side', 'deep', 'jump']);
    expect(L.needs((k) => k !== 'side')).toEqual(['deep', 'jump']);
  });
});

describe('el ritmo de la oleada siguiente', () => {
  it('con muchos golpes o el pulso alto, más despacio; sobrado, más deprisa; nunca más de un 10 %', () => {
    expect(paceK(1, { n: 10, hits: 4, hr: 0, hrMax: 190 })).toBeCloseTo(1.05);
    expect(paceK(1, { n: 10, hits: 0, hr: 180, hrMax: 190 })).toBeCloseTo(1.05);
    expect(paceK(1, { n: 10, hits: 0, hr: 0, hrMax: 190 })).toBeCloseTo(0.97);
    expect(paceK(1, { n: 10, hits: 0, hr: 160, hrMax: 190 })).toBeCloseTo(1); // (85 %: ni una cosa ni otra)
    let k = 1;
    for (let i = 0; i < 20; i++) k = paceK(k, { n: 10, hits: 8, hr: 0, hrMax: 190 });
    expect(k).toBe(ADAPT.kMax);
    for (let i = 0; i < 20; i++) k = paceK(k, { n: 10, hits: 0, hr: 0, hrMax: 190 });
    expect(k).toBe(ADAPT.kMin);
  });
  it('a medias, vuelve poco a poco a 1; con menos de tres retos, se queda', () => {
    expect(paceK(1.1, { n: 10, hits: 2, hr: 0, hrMax: 190 })).toBeCloseTo(1.08);
    expect(paceK(0.99, { n: 10, hits: 2, hr: 0, hrMax: 190 })).toBeCloseTo(1);
    expect(paceK(1.07, { n: 2, hits: 2, hr: 0, hrMax: 190 })).toBe(1.07);
  });
});

describe('la Travesía: el tramo siguiente trae de más lo que llevas sin hacer', () => {
  const T0: PlatTune = { space: 1, gap: 0.8, duck: 0.22, high: 0.8, tunnel: 3, foeV: 0.9, flyGap: 1 };
  const env = (seed: number, len: number, favor?: CourseEnv['favor']): CourseEnv => ({ vmax: 2.4, len, rnd: rng(seed), tune: T0, favor });
  it('los favoritos, por grupos y barajados', () => {
    const f = trekFavor(['jump', 'side'], rng(3));
    expect(f.slice(0, FAVOR_OF.jump.length).sort()).toEqual(FAVOR_OF.jump.slice().sort());
    expect(f.slice(FAVOR_OF.jump.length).sort()).toEqual(FAVOR_OF.side.slice().sort());
    expect(trekFavor([], rng(3))).toEqual([]);
  });
  it('sin favoritos, el mismo recorrido de siempre', () => {
    for (let n = 0; n < 50; n++) {
      const a = buildCourse(env(n, 160), 2, 2, 0, 0).pieces.map((p) => `${p.k}:${p.at.toFixed(2)}`);
      const b = buildCourse(env(n, 160, []), 2, 2, 0, 0).pieces.map((p) => `${p.k}:${p.at.toFixed(2)}`);
      expect(b).toEqual(a);
    }
  });
  it('con favoritos, más retos de eso y el recorrido sigue cumpliendo todas sus reglas', () => {
    let fav = 0, base = 0;
    const jump = new Set<string>(FAVOR_OF.jump);
    for (let n = 0; n < 300; n++) {
      const tramo = 1 + (n % 4), f = trekFavor(['jump'], rng(n + 11));
      const c = buildCourse(env(n, 220, f), tramo, 2, 0, 0);
      expect(courseRules(c.pieces, 2.4, T0), `#${n} tramo ${tramo}`).toEqual([]);
      fav += c.pieces.filter((p) => jump.has(p.k)).length;
      base += buildCourse(env(n, 220), tramo, 2, 0, 0).pieces.filter((p) => jump.has(p.k)).length;
    }
    expect(fav).toBeGreaterThan(base * 1.15);
  });
});
