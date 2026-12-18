/** Las compuertas de cada sitio: su barro, su desgaste y la tierra pisada delante de la boca. */
import { describe, expect, it } from 'vitest';
import { GATE_GROUND, GATE_LOOKS, gateLook, groundAt } from '../../src/env/gate-look.js';

describe('las compuertas de cada sitio', () => {
  it('cada entorno de Combate tiene las suyas; uno desconocido, las de la fortaleza', () => {
    for (const k of ['arena', 'nature', 'island', 'cliff', 'sky', 'village', 'cemetery']) expect(GATE_LOOKS[k as keyof typeof GATE_LOOKS]).toBeDefined();
    expect(gateLook('nada')).toBe(GATE_LOOKS.arena);
  });
  it('colores y cantidades con sentido', () => {
    for (const L of Object.values(GATE_LOOKS)) {
      for (const c of [L.dirt, L.ground]) expect(c >= 0 && c <= 0xffffff).toBe(true);
      expect(L.groundA).toBeGreaterThan(0);
      expect(L.groundA).toBeLessThanOrEqual(1);
      expect(L.wear).toBeGreaterThan(0);
      expect(L.wear).toBeLessThanOrEqual(1);
    }
    // (la tierra del cementerio, la más oscura; la de la playa, la más clara)
    const lum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
    const all = Object.values(GATE_LOOKS).map((L) => lum(L.ground));
    expect(lum(GATE_LOOKS.cemetery.ground)).toBe(Math.min(...all));
    expect(lum(GATE_LOOKS.island.ground)).toBe(Math.max(...all));
  });
});

describe('la tierra pisada', () => {
  it('oscura pegada a la base y en la boca; se pierde hacia el jugador y a los lados', () => {
    expect(groundAt(0, 0.55)).toBeGreaterThan(0.5);
    expect(groundAt(0, 2)).toBeGreaterThan(0.2);
    expect(groundAt(0, GATE_GROUND.z1 - 0.1)).toBeLessThan(0.05);
    expect(groundAt(GATE_GROUND.x - 0.1, 3)).toBeLessThan(0.05);
    // (más fuerte cerca de la boca que a 4 m)
    let near = 0, far = 0;
    for (let x = -0.8; x <= 0.8; x += 0.1) {
      near += groundAt(x, 1.2);
      far += groundAt(x, 4);
    }
    expect(near).toBeGreaterThan(far);
  });
  it('siempre entre 0 y 1, y la misma cada vez (el editor y el juego la dibujan igual)', () => {
    for (let x = -GATE_GROUND.x; x <= GATE_GROUND.x; x += 0.37)
      for (let z = GATE_GROUND.z0; z <= GATE_GROUND.z1; z += 0.29) {
        const v = groundAt(x, z);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        expect(groundAt(x, z)).toBe(v);
      }
  });
});
