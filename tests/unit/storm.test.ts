// La tormenta roja de la fiebre de Arcos (src/env/storm.ts): empieza de golpe, los relámpagos caen cada pocos segundos (cada uno con su
// trueno, leve), y al irse todo vuelve a ser como era.
import { describe, expect, it } from 'vitest';
import { Vector4 } from '@iwsdk/core';
import { boltLight, boomDelay, STORM, stormStart, stormStep, stormTint, type Storm } from '../../src/env/storm.js';
import { mulberry } from '../../src/scene-assets/arena.scene-asset.js';

const fresh = (): Storm => ({ ...STORM });

describe('la tormenta de la fiebre', () => {
  it('empieza de golpe: el rojo, ya casi entero, y un relámpago enorme', () => {
    const S = fresh();
    stormStart(S, mulberry(1));
    expect(S.k).toBeGreaterThanOrEqual(0.75);
    stormStep(S, 1 / 72, mulberry(2));
    expect(S.f).toBeGreaterThan(1);
    // (delante, a un lado: nunca justo detrás de lo que llega ni a tu espalda)
    expect(Math.abs(S.az)).toBeGreaterThan(0.25);
    expect(Math.abs(S.az)).toBeLessThan(0.85);
  });
  it('luego cae un relámpago cada 1,6 a 3,4 s, y cada uno trae su trueno: antes cuanto más cerca, y siempre antes del rayo siguiente', () => {
    const S = fresh(), R = mulberry(3);
    stormStart(S, R);
    expect(S.near).toBe(1); // (el primero, encima)
    let t = 0, booms = 0, last = 0;
    const near: number[] = [];
    const gaps: number[] = [];
    for (; t < 60; t += 1 / 72) {
      const was = S.age, boom = stormStep(S, 1 / 72, R);
      if (S.age < was) {
        gaps.push(t - last);
        last = t;
      }
      if (boom >= 0) {
        booms++;
        near.push(S.near);
        expect(boom).toBeCloseTo(boomDelay(S.near), 9);
        expect(boom).toBeLessThan(1.5);
      }
    }
    expect(gaps.length).toBeGreaterThan(17);
    expect(Math.min(...gaps)).toBeGreaterThan(1.5);
    expect(Math.max(...gaps)).toBeLessThan(3.5);
    expect(booms).toBe(gaps.length);
    expect(Math.min(...near)).toBeLessThan(0.3); // (unos lejos y otros cerca: no suenan todos igual)
    expect(Math.max(...near)).toBeGreaterThan(0.7);
    expect(boomDelay(1)).toBeLessThan(0.2);
    expect(boomDelay(0)).toBeGreaterThan(1);
  });
  it('la luz del rayo dura lo mismo vaya a los fotogramas que vaya', () => {
    const sum = (hz: number): number => {
      let s = 0;
      for (let t = 0; t < 1; t += 1 / hz) s += boltLight(t) / hz;
      return s;
    };
    expect(sum(72)).toBeCloseTo(sum(1000), 1);
    expect(boltLight(0)).toBe(1);
    expect(boltLight(0.115)).toBeLessThan(0.15); // (casi a oscuras entre los dos fogonazos)
    expect(boltLight(0.13)).toBeGreaterThan(0.6);
    expect(boltLight(2)).toBe(0);
  });
  it('al acabar la fiebre se va del todo, y el tinte queda en nada', () => {
    const S = fresh(), T = new Vector4();
    stormStart(S, mulberry(4));
    for (let i = 0; i < 72 * 3; i++) stormStep(S, 1 / 72, mulberry(5));
    stormTint(S.k, 0, T);
    expect(T.x).toBeGreaterThan(T.y); // (rojo)
    expect(T.w).toBeGreaterThan(0.5);
    S.want = false;
    for (let i = 0; i < 72 * 12; i++) stormStep(S, 1 / 72, mulberry(6));
    expect(S.k).toBe(0);
    expect(S.f).toBe(0);
    stormTint(S.k, S.f, T);
    expect([T.x, T.y, T.z, T.w]).toEqual([1, 1, 1, 0]);
  });
});
