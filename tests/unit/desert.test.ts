// El desierto de la fortaleza (src/env/desert.ts y comic-valley.scene-asset.ts): llano donde se juega, dunas alrededor y nada
// que flote ni que estorbe.
import { describe, expect, it } from 'vitest';
import type { Mesh } from '@iwsdk/core';
import { duneH, DUNE_R, FLAT_R } from '../../src/env/desert.js';
import { createArenaFloor } from '../../src/scene-assets/arena.scene-asset.js';
import { createComicValley } from '../../src/scene-assets/comic-valley.scene-asset.js';

describe('la arena de la fortaleza', () => {
  it('es llana donde se juega y no baja nunca de ahí (lo apoyado se hunde un poco, no flota)', () => {
    let top = 0;
    for (let i = 0; i < 4000; i++) {
      const a = i * 2.399, r = 70 * Math.sqrt(i / 4000), h = duneH(Math.cos(a) * r, Math.sin(a) * r);
      if (r <= FLAT_R) expect(h).toBe(0);
      expect(h).toBeGreaterThanOrEqual(0);
      if (r > DUNE_R) top = Math.max(top, h);
    }
    expect(top).toBeGreaterThan(0.8); // (hay dunas…)
    expect(top).toBeLessThan(1.7); // (…bajas: no tapan el horizonte)
  });
  it('el suelo sigue las dunas, mira hacia arriba y no tiene ningún vértice bajo la cabeza', () => {
    const g = (createArenaFloor().getObjectByName('arena-floor-plane') as Mesh).geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index!;
    for (let i = 0; i < p.count; i++) {
      expect(Math.hypot(p.getX(i), p.getY(i))).toBeGreaterThan(3);
      expect(p.getZ(i)).toBeCloseTo(duneH(p.getX(i), -p.getY(i)), 4);
      expect(n.getZ(i)).toBeGreaterThan(0.7);
    }
    expect(ix.count / 3).toBeLessThan(5000);
  });
});

describe('el valle de alrededor', () => {
  const v = createComicValley(), land = v.getObjectByName('valley-land') as Mesh, p = land.geometry.attributes.position;
  it('no pisa el sitio de juego, ni las compuertas, ni lo que sale por ellas', () => {
    for (let i = 0; i < p.count; i++) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeGreaterThan(11.7);
  });
  it('nada flota: de cada cosa, su pie está en la arena o por debajo', () => {
    // (las piezas, por los triángulos que se tocan: cada una, con algún punto a ras de suelo o apoyada en otra que lo tiene)
    const key = (i: number): string => `${Math.round(p.getX(i) / 2)},${Math.round(p.getZ(i) / 2)}`, low = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const k = key(i), d = p.getY(i) - duneH(p.getX(i), p.getZ(i));
      low.set(k, Math.min(low.get(k) ?? 99, d));
    }
    // cada columna de 2 × 2 m que tenga algo, o llega al suelo o tiene al lado una que llega (las paredes que se estrechan)
    const grounded = new Set([...low].filter(([, d]) => d < 0.35).map(([k]) => k)), todo = [...grounded];
    while (todo.length) {
      const [x, z] = todo.pop()!.split(',').map(Number);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const k = `${x + a},${z + b}`;
          if (low.has(k) && !grounded.has(k)) {
            grounded.add(k);
            todo.push(k);
          }
        }
    }
    expect([...low.keys()].filter((k) => !grounded.has(k))).toEqual([]);
  });
  it('se ve por fuera (ninguna superficie del revés): las caras de las paredes miran hacia fuera', () => {
    // (el volumen con signo de toda la malla, de triángulos: positivo si las caras miran hacia fuera)
    let vol = 0;
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map((j) => [p.getX(j), p.getY(j), p.getZ(j)]);
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    expect(vol).toBeGreaterThan(1000);
  });
  it('cabe en las gafas: una malla de roca, sin pasarse de triángulos', () => {
    expect(p.count / 3).toBeLessThan(21000); // (con su tinta, el doble; el bosque entero pide unos 386 000)
    expect(land.geometry.attributes.aRock.count).toBe(p.count);
  });
});
