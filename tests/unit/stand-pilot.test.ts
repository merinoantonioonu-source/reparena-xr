// El vuelo de pie sobre el mapa (src/modes/trek/map/stand-pilot.ts): la postura de esquiador vuela recto, levantarte sube y bajar baja, la zancada lateral vira,
// el salto es una subida brusca, la sentadilla honda aguantada un picado, la zancada adelante una marcha y el burpee, el cohete.
import { describe, expect, it } from 'vitest';
import { MAP, MapFlight, cityOf } from '../../src/modes/trek/map/map-route';
import { STAND, StandPilot, type StandOut } from '../../src/modes/trek/map/stand-pilot';

const DT = 1 / 72, REF = 1.6, DEEP = 0.21;
// (de pie en el origen, mirando hacia −z: la derecha es +x y adelante, −z)
const mk = (): StandPilot => {
  const P = new StandPilot();
  P.reset(0, 0, 0, -1, REF);
  return P;
};
/** La cabeza va de donde esté a (x, y, z) en `secs` y se queda; devuelve lo que pasó cada fotograma. */
const move = (P: StandPilot, from: [number, number, number], to: [number, number, number], secs: number, hold = 0, lunge = false): StandOut[] => {
  const out: StandOut[] = [];
  const n = Math.max(1, Math.round(secs / DT)), m = Math.round(hold / DT);
  for (let i = 1; i <= n + m; i++) {
    const k = Math.min(1, i / n);
    out.push({ ...P.step(DT, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k, true, lunge, DEEP) });
  }
  return out;
};
const stand = (P: StandPilot, secs: number): StandOut[] => move(P, [0, REF, 0], [0, REF, 0], secs);

describe('el vuelo de pie sobre el mapa', () => {
  it('las posturas, bien marcadas: de pie, subes; de esquiador (el 70 % de tu altura), recto; agachado, bajas', () => {
    const P = mk(), SKI = REF * STAND.ski;
    expect(move(P, [0, REF, 0], [0, SKI, 0], 0.4, 1).pop()!.climb).toBeCloseTo(0, 3);
    expect(P.pose).toBe('ski');
    expect(move(P, [0, SKI, 0], [0, REF, 0], 0.4, 1).pop()!.climb).toBeCloseTo(1, 3);
    expect(move(P, [0, REF, 0], [0, SKI, 0], 0.4, 1).pop()!.climb).toBeCloseTo(0, 3);
    expect(move(P, [0, SKI, 0], [0, REF * 0.5, 0], 0.4, 0.8).pop()!.climb).toBeCloseTo(-STAND.down, 3);
    // (una repetición ya no es un aletazo)
    expect(P.rep(true, false)).toBe(false);
  });
  it('no es hipersensible: moverse un poco dentro de una postura, o un momento fuera de ella, no cambia nada', () => {
    const P = mk(), SKI = REF * STAND.ski;
    move(P, [0, REF, 0], [0, SKI, 0], 0.4, 1);
    // (10 cm arriba y abajo de la postura de esquiador: sigues recto)
    const wob = [...move(P, [0, SKI, 0], [0, SKI + 0.1, 0], 0.3, 0.3), ...move(P, [0, SKI + 0.1, 0], [0, SKI - 0.1, 0], 0.4, 0.3)];
    expect(wob.every((o) => Math.abs(o.climb) < 1e-6)).toBe(true);
    // (un instante de pie y vuelta: no sube)
    const blip = [...move(P, [0, SKI, 0], [0, REF, 0], 0.08), ...move(P, [0, REF, 0], [0, SKI, 0], 0.08, 0.5)];
    expect(blip.every((o) => Math.abs(o.climb) < 1e-6)).toBe(true);
    // (una zancada lateral pequeña, de 10 cm: no vira)
    expect(Math.abs(move(P, [0, SKI, 0], [0.1, SKI, 0], 0.3, 0.5).pop()!.steer)).toBeLessThan(1e-6);
  });
  it('sin combustible, se sube la mitad', () => {
    const P = mk();
    P.power = 0.5;
    expect(move(P, [0, REF, 0], [0, REF, 0], 0.2, 0.3).pop()!.climb).toBeCloseTo(0.5, 3);
  });
  it('la zancada atrás: frenas hasta pararte; otra adelante, arrancas', () => {
    const P = mk(), SKI = REF * STAND.ski;
    const back = move(P, [0, SKI, 0], [0, SKI - 0.15, 0.34], 0.4, 1.2);
    expect(back[back.length - 1].braking).toBe(true);
    expect(back[back.length - 1].gear).toBe(0);
    const still = move(P, [0, SKI - 0.15, 0.34], [0, SKI, 0], 0.4, 3).pop()!;
    expect(still.gear).toBe(0); // (parado, sigues parado)
    const go = move(P, [0, SKI, 0], [0, SKI - 0.15, -0.36], 0.5, 0.3);
    expect(go.some((o) => o.kick)).toBe(true);
    expect(go[go.length - 1].gear).toBeGreaterThan(0.9);
  });
  it('lo que bajas al dar la zancada (de lado o adelante) no cuenta como bajar', () => {
    const P = mk(), SKI = REF * STAND.ski;
    move(P, [0, REF, 0], [0, SKI, 0], 0.4, 1);
    const side = move(P, [0, SKI, 0], [0.4, SKI - 0.15, 0], 0.5, 1).pop()!;
    expect(side.steer).toBeGreaterThan(0.75);
    expect(side.climb).toBeCloseTo(0, 3);
  });
  it('la zancada lateral vira a ese lado, tanto como te apartas (sin latigazos)', () => {
    const P = mk();
    const r = move(P, [0, REF, 0], [0.42, REF - 0.2, 0], 0.6, 1);
    expect(r[r.length - 1].steer).toBeGreaterThan(0.85);
    expect(r[5].steer).toBeLessThan(0.2); // (empieza a virar poco a poco)
    const l = move(P, [0.42, REF - 0.2, 0], [-0.22, REF - 0.1, 0], 0.6, 1);
    const s = l[l.length - 1].steer;
    expect(s).toBeLessThan(-0.15);
    expect(s).toBeGreaterThan(-0.45);
    // de vuelta al centro, recto
    expect(move(P, [-0.2, REF, 0], [0, REF, 0], 0.4, 1).pop()!.steer).toBeCloseTo(0, 3);
    // en zancada, inclinar el tronco (se aparta menos) ya vira del todo
    const Z = mk();
    expect(move(Z, [0, REF, 0], [-0.24, REF, 0], 0.5, 1, true).pop()!.steer).toBeLessThan(-0.95);
  });
  it('el salto: una subida brusca (una por salto); ponerse de puntillas despacio, no', () => {
    const P = mk();
    stand(P, 0.3);
    const up = move(P, [0, REF, 0], [0, REF + 0.12, 0], 0.12);
    expect(up.filter((o) => o.jolt === 1).length).toBe(1);
    move(P, [0, REF + 0.12, 0], [0, REF, 0], 0.2, 1.5);
    const slow = move(P, [0, REF, 0], [0, REF + 0.08, 0], 1.5);
    expect(slow.some((o) => o.jolt)).toBe(false);
  });
  it('agachado un rato: el picado, cada vez más deprisa; una sentadilla de paso, no', () => {
    const P = mk(), LOW = REF * 0.5;
    const quick = [...move(P, [0, REF, 0], [0, LOW, 0], 0.3), ...move(P, [0, LOW, 0], [0, REF, 0], 0.3)];
    expect(quick.some((o) => o.diving)).toBe(false);
    const hold = move(P, [0, REF, 0], [0, LOW, 0], 0.3, STAND.diveAfter + 1.5);
    const last = hold[hold.length - 1];
    expect(last.diving).toBe(true);
    expect(last.climb).toBeLessThan(-0.9);
    expect(last.dive).toBeGreaterThan(0.9);
    // al levantarte, se acaba
    expect(move(P, [0, LOW, 0], [0, REF, 0], 0.4, 0.5).pop()!.diving).toBe(false);
  });
  it('la sentadilla al máximo (la cabeza muy abajo, algo adelante) también es el picado: no se confunde con el burpee', () => {
    const P = mk();
    stand(P, 0.3);
    const deep = move(P, [0, REF, 0], [0.05, 0.68, -0.18], 0.6, STAND.diveAfter + 1);
    expect(deep[deep.length - 1].diving).toBe(true);
    expect(deep.some((o) => o.rocket)).toBe(false);
  });
  it('la zancada adelante: una marcha más (y se rearma al volver); la marcha se pierde despacio', () => {
    const P = mk();
    const g0 = stand(P, 0.2).pop()!.gear;
    const f = move(P, [0, REF, 0], [0, REF - 0.15, -0.32], 0.5, 0.3);
    expect(f.filter((o) => o.kick).length).toBe(1);
    move(P, [0, REF - 0.15, -0.32], [0, REF, 0], 0.5);
    const f2 = move(P, [0, REF, 0], [0, REF - 0.15, -0.32], 0.5, 0.3);
    expect(f2.filter((o) => o.kick).length).toBe(1);
    expect(f2[f2.length - 1].gear).toBeGreaterThan(g0 + 1.8);
    const later = move(P, [0, REF - 0.15, -0.32], [0, REF, 0], 0.5, STAND.gearLoss * 3);
    expect(later[later.length - 1].gear).toBeCloseTo(STAND.gear0, 3);
  });
  it('el burpee: al suelo y de pie otra vez en pocos segundos, el cohete (la marcha máxima)', () => {
    const P = mk();
    stand(P, 0.3);
    const down = move(P, [0, REF, 0], [0, 0.45, -0.4], 1, 1);
    expect(down.some((o) => o.rocket)).toBe(false);
    // (echado, ni viras ni aleteas)
    expect(P.rep(false, false)).toBe(false);
    const up = move(P, [0, 0.45, -0.4], [0, REF, 0], 1);
    expect(up.filter((o) => o.rocket).length).toBe(1);
    const R = up.find((o) => o.rocket)!;
    expect(R.jolt).toBe(STAND.rocket);
    expect(R.gear).toBeCloseTo(STAND.gearMax, 2);
  });
  it('recolocarte un poco en la habitación se olvida solo; una zancada aguantada, no (hasta unos segundos)', () => {
    const P = mk();
    const o = move(P, [0, REF, 0], [0.08, REF, 0], 0.3, 15);
    expect(Math.abs(P.dx)).toBeLessThan(0.02);
    expect(o[o.length - 1].steer).toBe(0);
    const Q = mk();
    const z = move(Q, [0, REF, 0], [0.38, REF - 0.2, 0], 0.5, 6);
    expect(z[z.length - 1].steer).toBeGreaterThan(0.7);
  });
  it('desplazado sin darte cuenta y quieto un rato, el centro te sigue: vuelves a mandar (pedido del usuario)', () => {
    const P = mk();
    const z = move(P, [0, REF * 0.72, 0], [0.3, REF * 0.72, 0.2], 0.6, 30);
    expect(Math.abs(z[z.length - 1].steer)).toBeLessThan(0.05);
    expect(z[z.length - 1].braking).toBe(false);
    // (y desde ahí, la zancada lateral vira de nuevo)
    const t = move(P, [0.3, REF * 0.72, 0.2], [0.3 + 0.4, REF * 0.6, 0.2], 0.5, 1);
    expect(t[t.length - 1].steer).toBeGreaterThan(0.6);
  });
  it('girado poco a poco, el frente te sigue: la zancada lateral es a tu lado, no al de cuando empezaste', () => {
    const P = mk(), yaw = 0.6; // (unos 35°: mirando hacia −z girado a la derecha)
    for (let t = 0; t < 20; t += DT) P.step(DT, 0, REF * 0.72, 0, true, false, DEEP, yaw);
    expect(Math.atan2(P.dirX, -P.dirZ)).toBeCloseTo(yaw, 1);
    // (a tu derecha de ahora: (cos 0,6, sin 0,6))
    let o!: StandOut;
    for (let t = 0; t < 1; t += DT) o = P.step(DT, 0.4 * Math.cos(yaw), REF * 0.62, 0.4 * Math.sin(yaw), true, false, DEEP, yaw);
    expect(o.steer).toBeGreaterThan(0.6);
  });
  it('sin mandar (antes de empezar o en el descanso), nada', () => {
    const P = mk();
    P.rep(false, false);
    const o = P.step(DT, 0.4, REF + 0.2, 0, false, false, DEEP);
    expect(o.steer).toBe(0);
    expect(o.climb).toBe(0);
    expect(o.jolt).toBe(0);
  });
});

describe('el vuelo del mapa con el mando de pie', () => {
  const ctl = { climb: 0, gear: 1, dive: 0, raw: true };
  const fly = (F: MapFlight, P: StandPilot, secs: number, head: [number, number, number] = [0, REF, 0]): void => {
    for (let t = 0; t < secs; t += DT) {
      const o = P.step(DT, head[0], head[1], head[2], true, false, DEEP);
      ctl.climb = o.climb;
      ctl.gear = o.gear;
      ctl.dive = o.dive;
      F.step(DT, { live: true, steer: o.steer, head: head[1], ref: REF, lean: 0, kick: false, ctl, jolt: o.jolt });
    }
  };
  it('en la postura de esquiador, a la misma altura; de pie, subes; agachado, bajas', () => {
    const alt = (y: number): number => {
      const F = new MapFlight(cityOf('madrid')!), P = mk();
      F.setGround(F.city.h);
      const a0 = F.alt;
      fly(F, P, 3, [0, y, 0]);
      return F.alt - a0;
    };
    expect(Math.abs(alt(REF * STAND.ski))).toBeLessThan(2);
    expect(alt(REF)).toBeGreaterThan(15);
    expect(alt(REF * 0.5)).toBeLessThan(-5);
  });
  it('la zancada lateral a la derecha vira a la derecha (el rumbo baja)', () => {
    const F = new MapFlight(cityOf('madrid')!), P = mk(), h0 = F.heading;
    fly(F, P, 3, [0.4, REF - 0.2, 0]);
    expect(F.heading).toBeLessThan(h0 - 0.5);
  });
  it('el salto y el cohete: subidas bruscas (el cohete, mucho más)', () => {
    ctl.climb = 0;
    const F = new MapFlight(cityOf('madrid')!);
    F.setGround(F.city.h);
    const a0 = F.alt;
    F.step(DT, { live: true, steer: 0, head: REF, ref: REF, lean: 0, kick: false, ctl, jolt: 1 });
    for (let t = 0; t < 1.5; t += DT) F.step(DT, { live: true, steer: 0, head: REF, ref: REF, lean: 0, kick: false, ctl });
    const jump = F.alt - a0;
    expect(jump).toBeGreaterThan(MAP.jolt * 0.8);
    const G = new MapFlight(cityOf('madrid')!);
    G.setGround(G.city.h);
    G.step(DT, { live: true, steer: 0, head: REF, ref: REF, lean: 0, kick: false, ctl, jolt: STAND.rocket });
    for (let t = 0; t < 1.5; t += DT) G.step(DT, { live: true, steer: 0, head: REF, ref: REF, lean: 0, kick: false, ctl });
    expect(G.alt - G.city.h - MAP.alt0).toBeGreaterThan(jump * 2.5);
  });
});
