// El suelo de cerca de la batalla diminuta (src/combat/tiny-puts.ts): nada en las trampillas, en el marcador, bajo las manos ni encima de la
// bola; lo que levanta más de un dedo, fuera de donde corren los bichos; y siempre igual con la misma semilla.
import { describe, expect, it } from 'vitest';
import { FLOORB, HATCH_POS, HATCH_SIDE, RIM } from '../../src/combat/hatch.js';
import { PEBBLES, TINY_LOOK, tinyPuts } from '../../src/combat/tiny-puts.js';
import type { GatePlace } from '../../src/env/gate-look.js';

describe('el suelo de cerca de la batalla diminuta', () => {
  for (const [place, L] of Object.entries(TINY_LOOK)) for (const [name, H] of [['flexiones', HATCH_POS], ['un brazo', HATCH_SIDE]] as const)
    it(`${place} (${name}): cada cosa en su sitio`, () => {
      for (let seed = 1; seed < 30; seed++) {
        const P = tinyPuts(L, H, seed);
        expect(P.filter((o) => !o.kind).length).toBeGreaterThan(PEBBLES * 0.9);
        for (const o of P) {
          const r = o.size / 2, h = o.kind ? L.grows[o.kind - 1].h : o.size * 0.6;
          for (const [x, z] of H) expect(Math.hypot(o.x - x, o.z - z), 'en una trampilla').toBeGreaterThan(RIM + r);
          expect(Math.abs(o.x) < FLOORB.hw + r && o.z > FLOORB.z0 - r && o.z < FLOORB.z1 + r, 'bajo el marcador').toBe(false);
          expect(Math.abs(o.x) < 0.45 && o.z > -0.3, 'bajo tus manos').toBe(false);
          expect(h, 'más alto que un palmo').toBeLessThan(0.1);
          if (h > 0.02) expect(Math.hypot(o.x, o.z), 'donde corren').toBeGreaterThan(1);
        }
        expect(tinyPuts(L, H, seed)).toEqual(P);
      }
    });
  it('lo que crece, de un kit que lo tiene', () => {
    for (const L of Object.values(TINY_LOOK) as (typeof TINY_LOOK)[GatePlace][]) expect(!!L.kit || !L.grows.length).toBe(true);
  });
});
