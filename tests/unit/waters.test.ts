// Las aguas y el mar de nubes: sin tormenta roja, sin nada de rojo (nacían con la tormenta entera puesta: el mar de la isla y las nubes
// del risco se veían rojizos o negros), y las orillas del río, con su terreno.
import { describe, expect, it } from 'vitest';
import type { ShaderMaterial, Vector4 } from '@iwsdk/core';
import { ShoreSea } from '../../src/env/shore-sea.js';
import { CloudSea } from '../../src/modes/trek/cloud-sea.js';
import { RIVER_SKY } from '../../src/modes/arcs/river-water.js';
import { bankY, RIVER } from '../../src/modes/arcs/river-bank.js';

const storm = (m: unknown): number[] => ((m as ShaderMaterial).uniforms.uStorm.value as Vector4).toArray();

describe('sin tormenta roja', () => {
  it('ni el mar de la isla, ni el mar de nubes ni el río llevan rojo', () => {
    expect(storm(new ShoreSea(30).mat)).toEqual([0, 0, 0, 0]);
    expect(storm(new CloudSea().mesh.material)).toEqual([0, 0, 0, 0]);
    expect((RIVER_SKY.uStorm.value as Vector4).toArray()).toEqual([0, 0, 0, 0]);
  });
});

describe('las orillas del río', () => {
  it('suben desde el agua sin escalones, con lomas detrás, y se repiten sin costura', () => {
    for (const sd of [-1, 1]) {
      for (let z = 0; z < RIVER.tile; z += 2.5) {
        expect(bankY(z, sd, 0)).toBe(0);
        let was = 0, top = 0;
        for (let o = 0; o <= 60; o += 0.25) {
          const y = bankY(z, sd, o);
          expect(y).toBeGreaterThanOrEqual(was - 1e-9);
          expect(y - was).toBeLessThan(0.12);
          was = y;
          top = Math.max(top, y);
          expect(bankY(z + RIVER.tile, sd, o)).toBeCloseTo(y, 6);
        }
        expect(top).toBeGreaterThan(3);
        // (junto al agua, casi llano: no tapa lo que llega)
        expect(bankY(z, sd, 6)).toBeLessThan(0.35);
      }
    }
  });
});
