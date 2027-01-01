// El mordisco de los voladores (src/combat/flight.ts): llegan hasta tu cara y cierran las fauces delante, sin meterse nunca dentro de la
// vista (se les veía por dentro).
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Flight, FLYER_KIND, type FlyEnv, type FlyGate } from '../../src/combat/flight';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const GATES: FlyGate[] = [{ x: 0, z: -11, ry: 0, scale: 1 }, { x: -4.62, z: -11, ry: 0.4, scale: 1 }, { x: 4.62, z: -11, ry: -0.4, scale: 1 }];
const DT = 1 / 72;

describe('el mordisco de los voladores', () => {
  it('llega a tu cara y se para delante de los ojos: ni lejos, ni dentro de la vista', () => {
    for (const kind of Object.keys(FLYER_KIND))
      for (let seed = 1; seed <= 6; seed++) {
        const head = new Vector3(0, 1.6, 0), env: FlyEnv = { head, play: true, active: true, low: 0, sup: null };
        const f = new Flight(kind, GATES[seed % 3], 3.5, 100, 99, rng(seed * 7919), false, false);
        const jaws = f.K.scale * f.K.jaws; // (lo que asoma por delante su boca al morder)
        let bites = 0, minD = 9;
        for (let t = 0; t < 60 && bites < 2; t += DT) {
          f.step(DT, env);
          minD = Math.min(minD, f.pos.distanceTo(head));
          if (f.evBite) {
            bites++;
            // (al dar el mordisco, con las fauces —o los tentáculos— a un palmo de la cara)
            expect(f.pos.distanceTo(head) - jaws, `${kind}, semilla ${seed}`).toBeLessThan(0.25);
          }
        }
        expect(bites, `${kind}, semilla ${seed}`).toBeGreaterThan(0);
        expect(minD, `${kind}, semilla ${seed}`).toBeGreaterThan(jaws);
      }
  });

  it('en la batalla diminuta, esperan su turno a la vista y avisan con tiempo', () => {
    for (const kind of ['bee', 'bat']) for (let seed = 1; seed <= 6; seed++) {
      const head = new Vector3(0, 0.6, 0);
      let mine = false;
      const env: FlyEnv = { head, play: true, active: true, low: 0, sup: null, turn: () => mine };
      const f = new Flight(kind, { x: 0.75, z: -1.85, ry: 0, scale: 1 }, 3.5, 60, 99, rng(seed * 104729), false, true);
      let bites = 0, t = 0;
      for (; t < 20; t += DT) {
        f.step(DT, env);
        if (f.evBite) bites++;
      }
      expect(bites, `${kind} ${seed}: sin su turno no muerde`).toBe(0);
      expect(f.pos.distanceTo(head), `${kind} ${seed}: cerca`).toBeLessThan(1);
      expect(f.pos.z, `${kind} ${seed}: por delante`).toBeLessThan(0);
      mine = true;
      let from = -1, bit = -1;
      for (; t < 30 && bit < 0; t += DT) {
        f.step(DT, env);
        if (from < 0 && f.windT > 0) from = t;
        if (f.evBite) bit = t;
      }
      expect(bit, `${kind} ${seed}: con él, sí`).toBeGreaterThan(0);
      expect(bit - from, `${kind} ${seed}: con aviso`).toBeGreaterThan(0.9);
      expect(f.pos.distanceTo(head), `${kind} ${seed}: delante de los ojos`).toBeGreaterThan(0.1);
    }
  });
});
