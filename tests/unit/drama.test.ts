// El genio de los de tierra (src/combat/drama.ts): se enfurecen deprisa y se les pasa despacio (menos cuanto más heridos), el amago no
// los adelanta ni los retrasa, el golpe se echa atrás antes de lanzarse y nunca se mete en tu cara, y dos pisadas por vuelta.
import { describe, expect, it } from 'vitest';
import { FEINT, Feint, Footfall, limpAt, lungeAt, pickBlow, Prowl, PROWL, Temper } from '../../src/combat/drama.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const calm = { life: 1, charging: false, blow: false, last: false };
const run = (t: Temper, s: number, m = calm): number => {
  for (let i = 0; i < s * 72; i++) t.step(1 / 72, m);
  return t.rage;
};

describe('la furia', () => {
  it('sube deprisa al cargar y se pasa despacio', () => {
    const t = new Temper();
    expect(run(t, 2)).toBe(0);
    expect(run(t, 0.5, { ...calm, charging: true })).toBeGreaterThan(0.7);
    expect(run(t, 0.3)).toBeGreaterThan(0.3);
    expect(run(t, 6)).toBeLessThan(0.02);
  });
  it('herido, o si es el último en pie, ya no se le pasa', () => {
    expect(run(new Temper(), 5, { ...calm, life: 0.25 })).toBeCloseTo(0.375, 2);
    expect(run(new Temper(), 5, { ...calm, last: true })).toBeCloseTo(0.5, 2);
    expect(run(new Temper(), 5, { ...calm, life: 0.1, last: true })).toBeGreaterThan(0.9);
  });
  it('cuando le dan o cae uno a su lado, se enciende un rato (y nunca pasa de 1)', () => {
    const t = new Temper();
    t.provoke(0.6);
    expect(run(t, 0.4)).toBeGreaterThan(0.35);
    for (let i = 0; i < 9; i++) t.provoke(0.6);
    expect(run(t, 0.5)).toBeLessThanOrEqual(1);
    expect(run(t, 8)).toBeLessThan(0.02);
  });
});

describe('el amago', () => {
  it('arranca, se clava enseñando los dientes una vez y, en total, recorre lo que habría andado', () => {
    const f = new Feint(3, 9, () => 0.3);
    expect(f.at).toBeGreaterThan(3.6);
    let d = 7, go = 0, t = 0, barks = 0;
    const dt = 1 / 72, v = 0.7;
    while (d > 3) {
      const k = f.step(dt, d, true);
      if (f.phase) {
        go += k * v * dt;
        t += dt;
      }
      if (f.bark) barks++;
      d -= k * v * dt || 0;
      if (t > 5) break;
    }
    expect(barks).toBe(1);
    expect(t).toBeCloseTo(FEINT.dash + FEINT.hold, 1);
    expect(go).toBeCloseTo(v * t, 1);
    expect(f.step(dt, 3.2, true)).toBe(1); // (una sola vez)
  });
  it('unos amagan y otros no; el que sale demasiado cerca, nunca', () => {
    expect(new Feint(3, 9, () => 0.9).at).toBeNaN();
    expect(new Feint(3, 9, () => 0.9).step(1 / 72, 1, true)).toBe(1);
    expect(new Feint(3, 4, () => 0.1).at).toBeNaN();
    expect(new Feint(3, 9, () => 0.3).step(1 / 72, 3.7, false)).toBe(1); // (en una esquiva o cargando, no)
  });
});

describe('el golpe', () => {
  it('se echa atrás, se lanza y vuelve a su sitio', () => {
    const at = (t: number): number => lungeAt(t, 0.75, 0.18, 0.5, 0.2);
    expect(at(0)).toBeCloseTo(0);
    expect(at(0.7)).toBeCloseTo(-0.09, 2);
    expect(at(0.93)).toBeCloseTo(0.2, 2);
    expect(at(1.43)).toBeCloseTo(0, 5);
    for (let t = 0; t < 2; t += 0.01) {
      expect(at(t)).toBeLessThanOrEqual(0.2);
      expect(Math.abs(at(t + 0.01) - at(t))).toBeLessThan(0.03); // (sin saltos)
    }
  });
  it('los pesados, sobre todo el mazazo; quien solo tiene un golpe, ese', () => {
    let n = 0;
    for (let i = 0; i < 400; i++) if (pickBlow(true, true, true) === 'smash') n++;
    expect(n).toBeGreaterThan(200);
    for (let i = 0; i < 50; i++) expect(pickBlow(true, false, false)).toBe('attack');
  });
});

describe('las pisadas', () => {
  it('dos por vuelta, y ninguna al empezar', () => {
    const f = new Footfall();
    let n = 0;
    for (let i = 0; i < 300; i++) if (f.step((i / 100) % 1)) n++;
    expect(n).toBe(5);
    f.stop();
    expect(f.step(0.9)).toBe(false);
  });
});

describe('acechar y cojear', () => {
  it('el que espera va y viene a los lados de su puesto, y se para a mirarte', () => {
    const P = new Prowl(rng(4));
    let still = 0, n = 0, left = false, right = false;
    let x = 0;
    for (let t = 0; t < 40; t += 0.02) {
      x += Math.max(-0.01, Math.min(0.01, P.at - x));
      P.step(0.02, Math.abs(P.at - x) < 0.05);
      expect(Math.abs(P.at)).toBeLessThanOrEqual(PROWL.reach);
      if (P.still) still++;
      n++;
      left ||= x < -0.4;
      right ||= x > 0.4;
    }
    expect(left && right).toBe(true);
    expect(still / n).toBeGreaterThan(0.2);
    expect(still / n).toBeLessThan(0.8);
  });
  it('entero, no cojea; malherido, se vence siempre a la misma pierna y de media va a su paso', () => {
    const o = { k: 1, lean: 0 };
    limpAt(1, 0.25, 1, o);
    expect(o).toEqual({ k: 1, lean: 0 });
    for (const side of [1, -1]) {
      let k = 0;
      for (let i = 0; i < 100; i++) {
        limpAt(0.15, i / 100, side, o);
        k += o.k / 100;
        expect(o.lean * side).toBeGreaterThanOrEqual(0);
        expect(o.k).toBeGreaterThan(0.5);
      }
      expect(k).toBeCloseTo(1, 5);
    }
  });
});
