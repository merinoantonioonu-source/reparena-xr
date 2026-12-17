/** El realismo del cielo del parapente: las sombras de las islas en el mar de nubes y los dibujos de las nubes sueltas. */
import { describe, expect, it } from 'vitest';
import { ISLES } from '../../src/modes/bars/sky-fight.js';
import { ISLE_SHADE, isleShades, PUFF_KINDS, puffCode, puffKind, shadeDark } from '../../src/modes/bars/sky-shade.js';

describe('sombras de las islas en el mar de nubes', () => {
  it('caben todas las islas (las cercanas y las grandes de lo lejos)', () => {
    expect(ISLE_SHADE.n).toBeGreaterThanOrEqual(ISLES.n + ISLES.big.n);
  });
  it('cada isla: su sitio (x, −z), su radio y su altura sobre el mar; las que faltan, sin sombra', () => {
    const out = new Float32Array(ISLE_SHADE.n * 4).fill(9);
    const n = isleShades([{ x: 10, y: -20, z: 30, s: 5 }, { x: -4, y: -70, z: -8, s: 2 }], -60, out);
    expect(n).toBe(2);
    expect(Array.from(out.slice(0, 4))).toEqual([10, -30, 5 * ISLE_SHADE.r, 40]);
    // (una por debajo del mar: altura 0, nunca negativa)
    expect(out[7]).toBe(0);
    expect(out.slice(8).every((v) => v === 0)).toBe(true);
  });
  it('más clara cuanto más alta va la isla, y nada desde muy alto', () => {
    expect(shadeDark(0)).toBeCloseTo(ISLE_SHADE.dark);
    expect(shadeDark(10)).toBeGreaterThan(shadeDark(40));
    expect(shadeDark(ISLE_SHADE.fade + 5)).toBe(0);
    // (las islas van entre 8 y 46 m sobre el mar: todas dejan sombra)
    expect(shadeDark(ISLES.top + 60)).toBeGreaterThan(0.1);
  });
});

describe('nubes sueltas', () => {
  it('cada nube, uno de los dibujos, siempre el mismo en el mismo sitio', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const x = i * 37.3 - 700, z = i * -21.9 + 300, a = puffKind(x, z);
      expect(a).toEqual(puffKind(x, z));
      expect(a.kind).toBeGreaterThanOrEqual(0);
      expect(a.kind).toBeLessThan(PUFF_KINDS);
      seen.add(puffCode(x, z));
    }
    // (salen todos los dibujos, al derecho y del revés)
    expect(seen.size).toBe(PUFF_KINDS * 2);
    expect(Math.min(...seen)).toBe(1);
  });
});
