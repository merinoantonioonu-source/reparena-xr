// Los voladores de Combate no se meten detrás del marcador grande de un lado (pedido del usuario: se perdían de vista tras
// el de la izquierda; a la derecha, igual): visto desde tus ojos, nunca quedan tapados por él.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Flight, type FlyEnv, type FlyGate } from '../../src/combat/flight';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const GATES: FlyGate[] = [{ x: 0, z: -11, ry: 0, scale: 1 }, { x: -4.62, z: -11, ry: 0.4, scale: 1 }, { x: 4.62, z: -11, ry: -0.4, scale: 1 }];
const DT = 1 / 72;

/** Lo que pasa tapado (s) en 60 s de vuelo con el marcador a un lado (el de serie: a 5 m y unos 48° del frente). */
function hidden(side: number, seed: number, withBoard: boolean): number {
  const a = 0.83, B = { x: side * 5 * Math.sin(a), y: 2.15, z: -5 * Math.cos(a), r: 1.6 };
  const head = new Vector3(0, 1.6, 0), env: FlyEnv = { head, play: false, active: true, beat: true, low: 0, sup: null, board: withBoard ? B : null };
  const f = new Flight(['bee', 'bat', 'cthulhu'][seed % 3], GATES[seed % 3], 3.5, 160, 99, rng(seed), false, false);
  const db = Math.hypot(B.x, B.z), ab = Math.atan2(B.x, -B.z), hw = Math.atan(B.r / db);
  let t0 = 0;
  for (let t = 0; t < 60; t += DT) {
    f.step(DT, env);
    if (t < 6) continue;
    const fx = f.pos.x - head.x, fz = f.pos.z - head.z, df = Math.hypot(fx, fz);
    if (df < db) continue;
    const dA = Math.abs(Math.atan2(fx, -fz) - ab), cy = head.y + (B.y - head.y) * (df / db), hh = B.r * 0.445 * (df / db);
    if (dA < hw && Math.abs(f.pos.y - cy) < hh) t0 += DT;
  }
  return t0;
}

describe('los voladores y el marcador de un lado', () => {
  it('nunca vuelan tapados por el marcador, a la izquierda ni a la derecha', () => {
    for (const side of [-1, 1]) for (let s = 1; s <= 12; s++) expect(hidden(side, s, true)).toBe(0); ;
  });
  it('(sin la regla, sí se metían detrás: la prueba mide algo)', () => {
    let t = 0;
    for (const side of [-1, 1]) for (let s = 1; s <= 12; s++) t += hidden(side, s, false);
    expect(t).toBeGreaterThan(0);
  });
});
