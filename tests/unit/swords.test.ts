/** Las espadas (src/combat/sword-logic.ts; de RepArena, src/76_sword.js): la carga, el tajo, el bloqueo y el cruce de la hoja
 * con el enemigo. */
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import * as SW from '../../src/combat/sword-logic.js';
import { BLADE_R, BladeContact, BLOCK_LATE, blockHolds, cutOf, pickZone, pushAngle, segSeg, SWORD_ARM, SwordCharge, SwordHands } from '../../src/combat/sword-logic.js';

describe('las espadas', () => {
  it('cada repetición carga cada espada, sin acumular; la perfecta quita el doble', () => {
    const one = new SwordCharge(1);
    one.charge(false);
    one.charge(true);
    expect(one.perf).toEqual([true]);
    expect(one.spend()).toBe(2);
    expect(one.spend()).toBe(0);
    const two = new SwordCharge(2);
    for (let i = 0; i < 5; i++) two.charge(false);
    expect(two.perf.length).toBe(2);
  });

  it('sin los mandos no hay espada (la carga se iba a una hoja que no estaba: ni bola ni rayo)', () => {
    const H = new SwordHands();
    expect(H.sides('two', 'right')).toEqual([]); // (nada visto aún)
    H.see('left', true, true);
    H.see('right', true, true);
    expect(H.sides('two', 'right')).toEqual([]);
    H.see('right', true, false);
    expect(H.sides('two', 'right')).toEqual(['right']);
    expect(H.sides('one', 'left')).toEqual([]);
    H.see('left', true, false);
    expect(H.sides('two', 'right')).toEqual(['left', 'right']);
    H.see('left', false, true); // (el mando que deja de verse un momento sigue siendo espada)
    expect(H.sides('two', 'right')).toEqual(['left', 'right']);
    expect(H.sides('off', 'right')).toEqual([]);
  });
  it('solo corta un tajo amplio y rápido con el brazo; sin carga rebota; aturdido, contraataque', () => {
    expect(cutOf(1, 1, 1.6, true, false)).toBe('graze'); // (lento)
    expect(cutOf(3, SWORD_ARM - 0.1, 1.6, true, false)).toBe('graze'); // (solo la muñeca)
    expect(cutOf(3, 1, 1.6, false, false)).toBe('bounce');
    expect(cutOf(3, 1, 1.6, true, false)).toBe('hit');
    expect(cutOf(3, 1, 1.6, false, true)).toBe('counter');
  });

  it('el bloqueo vale con la hoja en la marca justo antes del golpe, no al principio', () => {
    expect(blockHolds(10, 10 - BLOCK_LATE * 0.5)).toBe(true);
    expect(blockHolds(10, 10 - BLOCK_LATE * 2)).toBe(false);
    const z = new Set([0, 0.3, 0.6, 0.99].map(pickZone));
    expect(z).toEqual(new Set(['high', 'mid', 'low']));
  });

  it('la hoja que barre de un fotograma a otro cruza al enemigo (una cápsula de pie)', () => {
    const a = new Vector3(-0.5, 1.2, -1), b = new Vector3(0.5, 1.2, -1), c = new Vector3(0, 0.2, -1), d = new Vector3(0, 1.9, -1);
    expect(segSeg(a, b, c, d)).toBeLessThan(1e-6);
    // (por encima de la cabeza, no)
    expect(segSeg(a.clone().setY(2.5), b.clone().setY(2.5), c, d)).toBeCloseTo(0.6, 6);
  });

  it('las dos hojas son sólidas: al cruzarse, se sabe de qué lado estaba cada una y cuánto apartarlas', () => {
    const C = new BladeContact();
    // la A, vertical delante; la B, cruzada por detrás de ella (a 20 cm), y luego las manos la pasan 5 cm por delante
    const a0 = new Vector3(0, 1, -0.5), a1 = new Vector3(0, 1.8, -0.5);
    const b0 = new Vector3(-0.4, 1.4, -0.3), b1 = new Vector3(0.4, 1.4, -0.3);
    expect(C.step(a0, a1, b0, b1)).toBe(false);
    expect(C.n.z).toBeCloseTo(-1, 6); // (la A, más adelante que la B)
    b0.z = b1.z = -0.55;
    expect(C.step(a0, a1, b0, b1)).toBe(true);
    expect(C.pen).toBeCloseTo(BLADE_R + 0.05, 6);
    // apoyadas sin cruzarse, también se tocan
    b0.z = b1.z = -0.5 + BLADE_R * 0.5;
    expect(C.step(a0, a1, b0, b1)).toBe(true);
    // el giro de cada una, más pequeño cuanto más lejos de la mano
    expect(pushAngle(0.05, 0.6)).toBeLessThan(pushAngle(0.05, 0.3));
    C.release();
    expect(C.step(a0, a1, b0, b1)).toBe(false);
  });
});

describe('el lanzamiento con la espada', () => {
  const eye = new Vector3(0, 1.6, 0);
  const run = (tip0: Vector3, vel: Vector3, secs: number): number => {
    const T = new SW.SwordThrow(), p = tip0.clone(), out = new Vector3();
    let n = 0;
    for (let t = 0; t < 0.5; t += 1 / 72) T.step(1 / 72, p, eye, out); // (quieta)
    for (let t = 0; t < secs; t += 1 / 72) {
      p.addScaledVector(vel, 1 / 72);
      if (T.step(1 / 72, p, eye, out)) n++;
    }
    for (let t = 0; t < 0.3; t += 1 / 72) if (T.step(1 / 72, p, eye, out)) n++;
    return n;
  };
  it('una sacudida de la hoja hacia fuera lanza (también una corta de muñeca); un tajo de lado por delante o lento, no', () => {
    expect(run(new Vector3(0.2, 1.4, -0.6), new Vector3(0, 0.5, -3.5), 0.12)).toBe(1);
    expect(run(new Vector3(0.3, 1.5, -0.7), new Vector3(0.6, 0, -4.5), 0.07)).toBe(1); // (corta, de muñeca: 30 cm)
    expect(run(new Vector3(-0.4, 1.3, -0.8), new Vector3(4, 0, 0), 0.2)).toBe(0);
    expect(run(new Vector3(0.2, 1.4, -0.6), new Vector3(0, 0, -1.2), 0.4)).toBe(0);
    expect(run(new Vector3(0.2, 1.4, -0.6), new Vector3(0, 0, -3.5), 0.03)).toBe(0); // (muy corta)
  });
  it('la diana: el enemigo al que miras, fuera del alcance de la hoja, y no cambia mientras lo sigas mirando', () => {
    const T = (x: number, z: number) => ({ alive: true, radius: 0.4, p: new Vector3(x, 1.2, z), center(o: Vector3) { return o.copy(this.p); } });
    const a = T(-3, -8), b = T(2, -8), c = T(0.2, -1), fwd = new Vector3(-0.3, -0.05, -1).normalize();
    expect(SW.swordAim(eye, fwd, [a, b, c], null)).toBe(a); // (c, demasiado cerca)
    const f2 = new Vector3(0.12, -0.05, -1).normalize();
    expect(SW.swordAim(eye, f2, [a, b, c], a)).toBe(a); // (sigue en a)
    expect(SW.swordAim(eye, new Vector3(0.5, -0.05, -1).normalize(), [a, b, c], a)).toBe(b);
    expect(SW.swordAim(eye, new Vector3(1, 0, 0), [a, b, c], null)).toBeNull();
  });
});
