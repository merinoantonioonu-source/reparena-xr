import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { skim, standOff } from '../../src/combat/skim.js';

const eye = new Vector3(0, 1.6, 0);

describe('Lo que se lanza a por ti no se te mete en la cara', () => {
  it('el que pasa de largo te roza por encima y vuelve a su línea, sin tirones', () => {
    for (const side of [0, 0.3, -0.7, 1.1]) {
      const v = new Vector3(0.6, -1.2, 12), p = new Vector3(), was = new Vector3();
      // (llega de frente, desde 20 m, y pasa a `side` m de los ojos)
      const at = (t: number): Vector3 => p.copy(eye).addScaledVector(v, t).add(new Vector3(side, 0, 0));
      let near = 1e9, first = true;
      for (let t = -1.6; t <= 1.2; t += 1 / 120) {
        const raw = at(t).clone();
        skim(p, eye, v, 1.4);
        near = Math.min(near, p.distanceTo(eye));
        if (!first) expect(p.distanceTo(was) * 120).toBeLessThan(18); // (no da un salto: su velocidad, la suya y poco más)
        first = false;
        was.copy(p);
        if (t < -0.6 || t > 0.5) expect(p.distanceTo(raw)).toBeLessThan(1e-6);
        expect(p.y).toBeGreaterThanOrEqual(raw.y - 1e-6);
      }
      expect(near).toBeGreaterThan(1.3);
    }
  });
  it('el que ya pasaba lejos sigue su camino', () => {
    const p = new Vector3(2, 1.6, -1);
    expect(skim(p, eye, new Vector3(0, 0, 12), 1.4).toArray()).toEqual([2, 1.6, -1]);
  });
  it('el que llega, muerde y se vuelve se planta delante de los ojos', () => {
    const p = new Vector3();
    let was = 1e9;
    for (let z = 8; z >= 0; z -= 0.05) {
      p.set(0, 1.6, -z);
      standOff(p, eye, 0.9);
      const d = p.distanceTo(eye);
      expect(d).toBeGreaterThanOrEqual(0.9 - 1e-6);
      expect(d).toBeLessThanOrEqual(was + 1e-9);
      expect(p.z).toBeLessThan(0);
      was = d;
    }
    expect(was).toBeCloseTo(0.9, 1);
  });
});
