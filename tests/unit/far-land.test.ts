import { describe, expect, it } from 'vitest';
import { crest, LAND, RIDGE_N, RIDGES } from '../../src/env/far-land.js';
import { MEADOW, meadowPuts, tiledPuts, trailD, tuft } from '../../src/env/meadow.js';
import { FLOCK, flock, mistK } from '../../src/env/low-air.js';
import { natureLayout, villageLayout, type Models } from '../../src/env/placement.js';
import type { SceneKind } from '../../src/env/scenery.js';

const KINDS = Object.keys(RIDGES) as SceneKind[], GATES = [{ x: -4, z: -9 }, { x: 0, z: -10 }, { x: 4, z: -9 }];
const M: Models = { has: () => true, foot: () => 0.5, rad: () => 1.5 };

describe('la lejanía', () => {
  it('cada sitio tiene la suya, de atrás adelante: la de delante, más nítida', () => {
    for (const k of KINDS) {
      expect(RIDGES[k].length, k).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < RIDGES[k].length; i++) expect(RIDGES[k][i].air, k).toBeLessThan(RIDGES[k][i - 1].air);
    }
  });
  it('no pasa de lo que tapa el cielo, da la vuelta sin costura y cambia con la semilla', () => {
    for (const k of KINDS)
      for (const L of RIDGES[k]) {
        const h = Array.from({ length: RIDGE_N }, (_, i) => crest(L, i, 7));
        expect(Math.min(...h), k).toBeGreaterThanOrEqual(L.lo - 1e-6);
        expect(Math.max(...h), k).toBeLessThanOrEqual(L.lo + L.up * 1.3);
        expect(Math.max(...h) - Math.min(...h), k).toBeGreaterThan(L.up * 0.25); // (nunca una raya)
        if (L.k !== LAND.wood) expect(Math.abs(h[0] - h[RIDGE_N - 1]), k).toBeLessThan(L.up * 0.2);
        expect(h.some((v, i) => Math.abs(v - crest(L, i, 8)) > 0.002), k).toBe(true);
      }
  });
});

describe('la hierba de alrededor', () => {
  it('ni a tus pies, ni en las compuertas, ni más allá de su prado; y rala en lo pisado', () => {
    for (const k of Object.keys(MEADOW) as SceneKind[]) {
      const P = meadowPuts(k, GATES, 5), n = P.length / 5;
      expect(n, k).toBeGreaterThan(MEADOW[k]!.n * 0.7);
      let trod = 0;
      for (let i = 0; i < n; i++) {
        const x = P[i * 5], z = P[i * 5 + 2];
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(1.9 - 1e-4);
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(MEADOW[k]!.r + 1e-3);
        for (const g of GATES) expect(Math.hypot(x - g.x, z - g.z)).toBeGreaterThanOrEqual(1.9 - 1e-4);
        if (trailD(x, z, GATES) < 0.5) trod++;
      }
      expect(trod / n, k).toBeLessThan(0.03);
    }
    expect(meadowPuts('island', GATES, 0).length).toBe(0); // (en la arena, ninguna)
  });
  it('la distancia al sendero: cero sobre él y la del pie si te apartas', () => {
    expect(trailD(0, -5, [{ x: 0, z: -10 }])).toBeCloseTo(0);
    expect(trailD(2, -5, [{ x: 0, z: -10 }])).toBeCloseTo(2);
  });
  it('la de la Travesía se repite igual en cada baldosa: corre sin que se note el salto', () => {
    const P = tiledPuts(8, 1, 40), one = P.length / 5 / 9;
    expect(one).toBe(40);
    for (let i = 0; i < one; i++) {
      expect(P[(one + i) * 5 + 2] - P[i * 5 + 2]).toBeCloseTo(8, 4);
      expect(P[(one * 3 + i) * 5] - P[i * 5]).toBeCloseTo(8, 4);
      expect(P[(one + i) * 5 + 3]).toBe(P[i * 5 + 3]);
    }
  });
  it('cada mata pesa poco: 15 triángulos, con el pie bajo tierra', () => {
    const T = tuft();
    expect(T.idx.length / 3).toBe(15);
    expect(Math.max(...T.idx)).toBeLessThan(T.pos.length / 3);
    expect(Math.min(...T.pos.filter((_, i) => i % 3 === 1))).toBeLessThan(0);
  });
});

describe('aves, bruma y bosque de lejos', () => {
  it('las bandadas vuelan lejos, altas y nunca encima de ti', () => {
    for (const k of KINDS) {
      const c = flock(k, 3).getAttribute('aC'), birds = FLOCK[k].n.reduce((a, b) => a + b, 0);
      expect(c.count, k).toBe(birds * 10);
      for (let i = 0; i < c.count; i++) {
        expect(Math.hypot(c.getX(i), c.getZ(i)) - c.getW(i), k).toBeGreaterThan(20);
        expect(Math.hypot(c.getX(i), c.getZ(i)) + c.getW(i) + 6, k).toBeLessThan(85); // (dentro del cielo)
        expect(c.getY(i), k).toBeGreaterThan(10);
      }
    }
  });
  it('bruma: siempre en el cementerio; en el campo, al alba o con niebla, y no de día claro', () => {
    expect(mistK('cemetery', 0, 1)).toBeGreaterThan(0.4);
    expect(mistK('nature', 0, 1)).toBe(0);
    expect(mistK('nature', 1, 1.1)).toBeGreaterThan(0.3);
    expect(mistK('village', 0, 2.2)).toBeGreaterThan(0.2);
    expect(mistK('island', 1, 3)).toBe(0);
  });
  it('el bosque de más allá, siempre lejos (y con el modelo de lejos), dentro del suelo', () => {
    for (const L of [natureLayout(10, false, GATES, M, 4), villageLayout(10, GATES, M, 4)]) {
      const far = L.puts.filter((p) => p.far);
      expect(far.length).toBeGreaterThan(40);
      for (const p of far) {
        expect(Math.hypot(p.x, p.z)).toBeGreaterThan(24);
        expect(Math.hypot(p.x, p.z)).toBeLessThan(69);
      }
    }
    expect(natureLayout(10, true, GATES, M, 4).puts.some((p) => p.far)).toBe(false); // (con foto de fondo, no)
  });
});
