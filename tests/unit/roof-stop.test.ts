// Las paradas en azoteas del vuelo de pie (src/modes/trek/map/roof-stop.ts): el combustible se gasta, sale un helipuerto, te
// posas, haces la tanda (flexiones, burpees o sentadillas con salto), se llena el depósito y despegas con un salto.
import { describe, expect, it } from 'vitest';
import { ROOF, RoofStop, type RoofEv } from '../../src/modes/trek/map/roof-stop';

const DT = 1 / 72, REF = 1.6, DEEP = 0.21;
const fl = () => ({ x: 0, z: 0, alt: 300, heading: 0, speed: 40 });
type Fl = ReturnType<typeof fl>;
const run = (S: RoofStop, f: Fl, secs: number, hy = REF, seen: (keyof RoofEv)[] = []): (keyof RoofEv)[] => {
  for (let t = 0; t < secs; t += DT) {
    const E = S.step(DT, true, f, hy, REF, DEEP);
    for (const k of Object.keys(E) as (keyof RoofEv)[]) if (E[k]) seen.push(k);
  }
  return seen;
};
/** La cabeza: de `a` a `b` en `secs` (y, si `hold`, se queda). */
const head = (S: RoofStop, f: Fl, a: number, b: number, secs: number, seen: (keyof RoofEv)[] = []): (keyof RoofEv)[] => {
  const n = Math.max(1, Math.round(secs / DT));
  for (let i = 1; i <= n; i++) {
    const E = S.step(DT, true, f, a + ((b - a) * i) / n, REF, DEEP);
    for (const k of Object.keys(E) as (keyof RoofEv)[]) if (E[k]) seen.push(k);
  }
  return seen;
};
// hasta posarte en el helipuerto (bajo y encima)
const land = (S: RoofStop, f: Fl): void => {
  S.fuel = ROOF.padAt - 0.01;
  run(S, f, DT * 2);
  S.pad.y = 100;
  f.x = S.pad.x;
  f.z = S.pad.z;
  f.alt = 140;
  run(S, f, ROOF.landT + 0.1);
};

describe('las paradas en azoteas', () => {
  it('el combustible se gasta volando y, con poco, sale un helipuerto por delante', () => {
    const S = new RoofStop(() => 0.5), f = fl();
    run(S, f, 10);
    expect(S.fuel).toBeCloseTo(1 - 10 * ROOF.drain, 3);
    expect(S.pad.on).toBe(false);
    S.fuel = ROOF.padAt + 0.001;
    const seen = run(S, f, 2);
    expect(seen).toContain('pad');
    expect(S.pad.on).toBe(true);
    // (por delante: el rumbo 0 va hacia −z)
    expect(S.pad.z).toBeLessThan(-ROOF.padAhead[0] + 1);
    expect(Math.abs(S.pad.x)).toBeLessThan(1);
    expect(Number.isNaN(S.pad.y)).toBe(true);
    // vacío, los aletazos suben la mitad
    S.fuel = 0;
    expect(S.power).toBe(0.5);
  });
  it('pasando por encima, alto, no te posas; cerca y bajo, sí (suave, hasta su centro)', () => {
    const S = new RoofStop(() => 0.5), f = fl();
    S.fuel = ROOF.padAt - 0.01;
    run(S, f, DT * 2);
    S.pad.y = 100;
    f.x = S.pad.x + 10;
    f.z = S.pad.z;
    f.alt = 100 + ROOF.padH + 20;
    run(S, f, 0.5);
    expect(S.grounded).toBe(false);
    f.alt = 140;
    const seen = run(S, f, ROOF.landT + 0.1);
    expect(seen).toContain('landed');
    expect(S.phase).toBe('set');
    expect(f.x).toBeCloseTo(S.pad.x, 3);
    expect(f.alt).toBeCloseTo(100 + ROOF.eye, 3);
    expect(f.speed).toBe(0);
  });
  it('la primera tanda, flexiones: al suelo, cada bajada y subida cuenta; hecha, depósito lleno', () => {
    const S = new RoofStop(() => 0.5), f = fl();
    land(S, f);
    expect(S.kind).toBe('push');
    const fuel0 = S.fuel;
    head(S, f, REF, 0.45, 1.5);
    // (de pie, nada; en el suelo, las flexiones)
    let done = false;
    for (let i = 0; i < ROOF.sets.push; i++) {
      head(S, f, 0.45, 0.3, 0.5);
      const seen = head(S, f, 0.3, 0.45, 0.5);
      expect(seen).toContain('count');
      done ||= seen.includes('done');
    }
    expect(done).toBe(true);
    expect(S.fuel).toBe(1);
    expect(fuel0).toBeLessThan(1);
    expect(S.phase).toBe('go');
    expect(S.pad.on).toBe(false);
    // despegas con un salto
    head(S, f, 0.45, REF, 1);
    expect(head(S, f, REF, REF + 0.12, 0.12)).toContain('takeoff');
    expect(S.phase).toBe('fly');
  });
  it('la segunda, burpees; la tercera, sentadillas con salto', () => {
    const S = new RoofStop(() => 0.5), f = fl();
    S.stops = 1;
    land(S, f);
    expect(S.kind).toBe('burpee');
    let n = 0;
    for (let i = 0; i < ROOF.sets.burpee; i++) {
      head(S, f, REF, 0.45, 0.8);
      n += head(S, f, 0.45, REF, 0.8).filter((k) => k === 'count').length;
    }
    expect(n).toBe(ROOF.sets.burpee);
    expect(S.phase).toBe('go');
    const Q = new RoofStop(() => 0.5), g = fl();
    Q.stops = 2;
    land(Q, g);
    expect(Q.kind).toBe('jsquat');
    // (una sentadilla sin salto no cuenta)
    head(Q, g, REF, REF - 0.3, 0.6);
    expect(head(Q, g, REF - 0.3, REF, 0.8)).not.toContain('count');
    head(Q, g, REF, REF - 0.3, 0.6);
    expect(head(Q, g, REF - 0.3, REF + 0.1, 0.4)).toContain('count');
  });
  it('un helipuerto que se queda muy atrás sale otra vez por delante; al volver a anclar el mapa, se recoloca', () => {
    const S = new RoofStop(() => 0.5), f = fl();
    S.fuel = ROOF.padAt - 0.01;
    run(S, f, DT * 2);
    const z0 = S.pad.z;
    f.z = z0 + ROOF.padLost + 500;
    expect(run(S, f, DT * 2)).toContain('pad');
    expect(S.pad.z).toBeLessThan(f.z);
    const x = S.pad.x;
    S.pad.y = 50;
    S.shift(100, 0);
    expect(S.pad.x).toBe(x - 100);
    expect(Number.isNaN(S.pad.y)).toBe(true);
  });
  it('sin jugar (antes de empezar, en el descanso), nada se gasta', () => {
    const S = new RoofStop(), f = fl();
    for (let t = 0; t < 30; t += DT) S.step(DT, false, f, REF, REF, DEEP);
    expect(S.fuel).toBe(1);
  });
});
