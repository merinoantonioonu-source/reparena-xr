// El paisaje distinto en cada partida y la ruta del día de la Travesía (src/modes/trek/plat/daily.ts): la semilla del día es
// la misma todo el día y otra al día siguiente; con otra semilla, otro paisaje (y con la misma, el mismo); con 0, el de
// siempre; y el fantasma de la ruta del día solo vale ese día.
import { afterEach, describe, expect, it } from 'vitest';
import { daySeed, dayGhost, scapeFor, tramoSeed } from '../../src/modes/trek/plat/daily.js';
import { coastDecoPuts, decoPuts, setScape, skyDecoPuts } from '../../src/modes/trek/plat/pieces.js';
import { Runner } from '../../src/modes/trek/plat/runner.js';
import { mkEnv, rng } from './plat-sim.js';

const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).getTime();
const sig = (L: { n: string; ds: number; u: number }[]) => L.map((p) => `${p.n}:${p.ds.toFixed(2)}:${p.u.toFixed(2)}`).join('|');

afterEach(() => setScape(0));

describe('la ruta del día', () => {
  it('la misma semilla todo el día; otra al día siguiente; nunca 0', () => {
    expect(daySeed(at(2026, 12, 17, 7))).toBe(daySeed(at(2026, 12, 17, 23)));
    expect(daySeed(at(2026, 12, 17, 12))).not.toBe(daySeed(at(2026, 12, 18, 12)));
    const seen = new Set<number>();
    for (let d = 1; d <= 60; d++) {
      const s = daySeed(at(2027, 1, d, 12));
      expect(s).toBeGreaterThan(0);
      seen.add(s);
    }
    expect(seen.size).toBe(60);
  });
  it('cada tramo, su azar', () => {
    expect(tramoSeed(5, 0)).not.toBe(tramoSeed(5, 1));
    expect(tramoSeed(5, 2)).toBe(tramoSeed(5, 2));
  });
  it('la semilla del paisaje: la del día; si no, al azar con «Entorno distinto»; si no, la de siempre', () => {
    expect(scapeFor(77, false, () => 0.5)).toBe(77);
    expect(scapeFor(0, true, () => 0.5)).toBeGreaterThan(0);
    expect(scapeFor(0, false, () => 0.5)).toBe(0);
  });
  it('su fantasma solo vale ese día', () => {
    expect(dayGhost({ day: 9, dist: 100, tl: [] }, 9)).toEqual({ day: 9, dist: 100, tl: [] });
    expect(dayGhost({ day: 8, dist: 100, tl: [] }, 9)).toBeNull();
    expect(dayGhost(null, 9)).toBeNull();
  });
});

describe('el paisaje distinto en cada partida', () => {
  for (const [name, fn] of [
    ['el bosque y la aldea', (c: number) => decoPuts(c, [], 1)],
    ['la costa', (c: number) => coastDecoPuts(c, [])],
    ['las islas', (c: number) => skyDecoPuts(c, [])],
  ] as const)
    it(`${name}: con otra semilla, otro; con la misma, el mismo; con 0, el de siempre`, () => {
      const base = [3, 4, 5].map((c) => sig(fn(c)));
      setScape(1234);
      const a = [3, 4, 5].map((c) => sig(fn(c)));
      expect(a).not.toEqual(base);
      expect([3, 4, 5].map((c) => sig(fn(c)))).toEqual(a);
      setScape(98765);
      expect([3, 4, 5].map((c) => sig(fn(c)))).not.toEqual(a);
      setScape(0);
      expect([3, 4, 5].map((c) => sig(fn(c)))).toEqual(base);
    });
});

describe('el recorrido de la ruta del día', () => {
  // (como lo hace la Travesía: antes de montar cada tramo, su azar empieza en su semilla; entre medias, el azar de la partida
  // se gasta de cualquier manera)
  const route = (day: number, noise: number) => {
    const env = mkEnv({}, noise);
    let r = rng(noise);
    env.rnd = () => r();
    env.reseed = (i) => {
      if (day) r = rng(tramoSeed(day, i));
    };
    const R = new Runner(env);
    R.reset();
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < noise * 3; k++) env.rnd(); // (lo que se gasta jugando)
      R.addTramo(i, 60);
    }
    return R.pieces.map((p) => `${p.k}@${p.at.toFixed(2)}`).join(' ');
  };
  it('el mismo día, el mismo recorrido, juegues como juegues; otro día, otro', () => {
    const d1 = daySeed(at(2026, 12, 17, 9)), d2 = daySeed(at(2026, 12, 18, 9));
    expect(route(d1, 1)).toBe(route(d1, 7));
    expect(route(d1, 1)).not.toBe(route(d2, 1));
    // (sin ruta del día, cada partida el suyo)
    expect(route(0, 1)).not.toBe(route(0, 7));
  });
});
