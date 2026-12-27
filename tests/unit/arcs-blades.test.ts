// Las armas que lanzan los robots de Arcos (src/modes/arcs/blades.ts): salen de su mano, giran con el filo por delante y llegan de punta, a
// la hora de siempre; cada una se esquiva con su gesto (la hélice, agachándose; la rueda, apartando el tronco; la rasante, saltando) y
// quedarse quieto no vale; van como va algo lanzado, en una sola curva y sin quiebros, y se leen a tiempo; si te dan, rebotan: nunca te
// atraviesan; pasan entre las farolas; y se mezclan en la cola de la oleada sin tocar lo demás.
import { describe, expect, it } from 'vitest';
import { BLADE_KINDS, BLADE_SIZE, BladeCore, bladeMix, bladePlan, type BladeKind, type BladePlan, type BladePost } from '../../src/modes/arcs/blades.js';
import { HEAD_TOP, type ArcsEnv } from '../../src/modes/arcs/env.js';
import type { ArcSpec } from '../../src/modes/arcs/patterns.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const DT = 1 / 72;
const mkEnv = (over: Record<string, number> = {}, seed = 3): ArcsEnv => {
  const set: Record<string, number> = { arcJumpH: 6, arcBlades: 30, ...over };
  return { s: (k) => set[k] ?? 0, dv: (k) => set[k] ?? 0, rnd: rng(seed), head: { x: 0, y: 1.6, z: 0 }, calibRef: 1.6, arenaDepth: 12.65, jumpFastT: 9, beatP: 0, time: 0 };
};
/** Dónde queda el arma al soltarla (como la de verdad: el robot, a un lado del fondo). */
const HAND: Record<BladeKind, [number, number, number]> = { spin: [3.6, 1.45, -8.4], wheel: [3.4, 2.35, -8.5], sweep: [3.6, 0.4, -8.4] };
const planOf = (kind: BladeKind, pace: number, hard: number, gap = Infinity): BladePlan => bladePlan({ fly: 0, hold: 0, gap: 0, pace: 0 }, kind, 8.4, pace, 11.75 / pace, hard, gap);
/** Una, ya en el aire. */
function thrown(kind: BladeKind, env: ArcsEnv, { pace = 2, hard = 0.5, from = 1 as 1 | -1, posts = [] as BladePost[], floor = 0 } = {}): BladeCore {
  const b = new BladeCore(kind, env, hard, from), [x, y, z] = HAND[kind];
  b.time(planOf(kind, pace, hard));
  b.launch(from * x, y, z, floor, posts);
  return b;
}

/** Hace pasar una con la cabeza movida por `pose` hasta que se juzga; devuelve si te dio. */
function run(kind: BladeKind, pose: (b: BladeCore, env: ArcsEnv) => void, seed = 3, hard = 0.5, pace = 2): { hit: boolean; b: BladeCore; env: ArcsEnv } {
  const env = mkEnv({}, seed), b = thrown(kind, env, { hard, pace });
  for (let i = 0; i < 72 * 20 && !b.judged; i++) {
    pose(b, env);
    const f = b.update(DT, env, true);
    if (f.outcome) return { hit: f.outcome.kind === 'hit', b, env };
  }
  throw new Error('no llegó');
}
const duck = (b: BladeCore, env: ArcsEnv): void => {
  if (b.tau < 0.6) env.head.y = b.yf - HEAD_TOP - 0.1;
};
const aside = (b: BladeCore, env: ArcsEnv): void => {
  if (b.tau < 0.6) env.head.x = b.xf > 0 ? -0.24 : 0.24;
};
const jump = (b: BladeCore, env: ArcsEnv): void => {
  env.head.y = b.tau < 0.2 ? 1.72 : b.tau < 0.45 ? 1.52 : 1.6; // (se agacha un poco para coger impulso y salta)
};
const DODGE: Record<BladeKind, typeof duck> = { spin: duck, wheel: aside, sweep: jump };

describe('las armas de los robots', () => {
  it('quieto y de pie, cualquiera te da', () => {
    for (const k of BLADE_KINDS) for (let s = 1; s < 9; s++) for (const pace of [1.1, 2, 4]) expect(run(k, () => {}, s, 0.5, pace).hit, `${k} ${s} ${pace}`).toBe(true);
  });
  it('la hélice se esquiva agachándose; la rueda, apartando el tronco (aunque cruce); la rasante, saltando', () => {
    for (const k of BLADE_KINDS) for (let s = 1; s < 25; s++) for (const pace of [1.1, 2, 4]) expect(run(k, DODGE[k], s, s % 2, pace).hit, `${k}, semilla ${s}, a ${pace} m/s`).toBe(false);
  });
  it('con otro gesto, no: agacharse no salva de la rueda ni de la rasante, ni saltar de la hélice', () => {
    for (let s = 1; s < 6; s++) {
      expect(run('wheel', duck, s).hit).toBe(true);
      expect(run('sweep', (b, env) => void (env.head.y = b.tau < 0.6 ? 1.2 : 1.6), s).hit).toBe(true);
      expect(run('spin', jump, s).hit).toBe(true);
    }
  });
  it('llega a la hora de lo que sale por la compuerta, a su velocidad (ni flotando ni como un tiro)', () => {
    for (const k of BLADE_KINDS) for (const kmh of [4, 5.5, 7, 10, 14, 21]) {
      const pace = kmh / 3.6, P = planOf(k, pace, Math.min(1, (kmh - 4) / 10));
      expect(P.hold + P.fly, `${k} a ${kmh}`).toBeCloseTo(11.75 / pace, 6);
      expect(P.hold).toBeGreaterThan(0.09);
      const v = 8.4 / P.fly;
      expect(v, `${k} a ${kmh}`).toBeGreaterThan(3.2);
      expect(v, `${k} a ${kmh}`).toBeLessThan(Math.max(6.6, pace * 1.3));
      // (y de verdad: el centro, a su distancia de la cara, a esa hora)
      const env = mkEnv(), b = thrown(k, env, { pace });
      while (b.tau > DT / 2) b.update(DT, env, false);
      expect(Math.abs(b.z - (k === 'sweep' ? 0 : -(BLADE_SIZE[k].tip + 0.1)))).toBeLessThan(0.12);
    }
  });
  it('no alcanza a lo que sale detrás: vuela algo más o lo siguiente espera un poco', () => {
    for (const k of BLADE_KINDS) for (const pace of [1.1, 1.5, 2, 3, 4]) for (const gap of [0.4, 0.8, 1.2, 2, 4]) {
      const P = planOf(k, pace, 0.3, gap);
      expect(P.gap).toBeGreaterThanOrEqual(gap);
      // (cuando la sueltan, lo de detrás va como mucho 2,2 m por delante de la mano)
      expect(8.4 - (P.fly + P.gap) * pace, `${k} ${pace} ${gap}`).toBeLessThanOrEqual(2.2 + 1e-6);
      expect(P.fly).toBeLessThanOrEqual(2.7 + 1e-6);
      if (pace >= 1.9 && gap >= 1) expect(P.gap - gap, `${k} ${pace} ${gap}`).toBeLessThan(0.45);
    }
  });
  it('sale de la mano: de donde la suelta, disparada y sin saltos; y por el lado de su robot', () => {
    for (const k of BLADE_KINDS) for (const from of [-1, 1] as const) for (let s = 1; s < 8; s++) {
      const env = mkEnv({}, s), b = thrown(k, env, { from }), [x, y, z] = HAND[k];
      expect([b.x, b.y, b.z].map((v) => +v.toFixed(3))).toEqual([from * x, y, z]);
      let px = b.x, py = b.y, pz = b.z, first = 0, last = 0;
      while (b.tau > 0) {
        b.update(DT, env, false);
        const v = Math.hypot(b.x - px, b.y - py, b.z - pz) / DT;
        first ||= v;
        last = v;
        expect(v, `${k} ${s}`).toBeLessThan(12);
        expect(b.z).toBeGreaterThan(pz);
        px = b.x, py = b.y, pz = b.z;
      }
      expect(first, `${k} ${s}`).toBeGreaterThan(last * 1.2);
      expect(b.from).toBe(from);
    }
    expect(new Set(Array.from({ length: 12 }, (_, s) => new BladeCore('spin', mkEnv({}, s * 97 + 1), 0.5).from)).size).toBe(2); // (sin robot, por cualquiera)
  });
  it('gira siempre hacia su filo, a unas dos vueltas por segundo, y te llega de punta', () => {
    for (const k of BLADE_KINDS) for (const ang of [0.65, 0.2, -2.4, 3]) for (const pace of [1.1, 2, 4]) {
      const env = mkEnv(), b = thrown(k, env, { pace });
      b.turn(ang);
      let last = b.ang;
      expect(last).toBeCloseTo(ang);
      while (b.tau > 0) {
        b.update(DT, env, false);
        expect(b.ang).toBeLessThan(last);
        last = b.ang;
      }
      expect(b.w / (2 * Math.PI)).toBeGreaterThan(1.5);
      expect(b.w / (2 * Math.PI)).toBeLessThan(2.7);
      expect(Math.cos(b.ang + Math.PI / 2), `${k} ${ang}`).toBeGreaterThan(0.95); // (−π/2: hacia ti)
    }
  });
  it('va como algo lanzado: una sola curva, siempre hacia el mismo lado y sin tirones, y un solo arco (el ancla, dos: bota)', () => {
    for (const k of BLADE_KINDS) for (const hard of [0, 1]) for (const from of [-1, 1] as const) for (let s = 1; s < 40; s++) {
      const env = mkEnv({}, s * 7919 + 3), b = thrown(k, env, { hard, from }), P = [[b.x, b.y, b.z]], id = `${k} ${s} ${hard}`;
      while (b.tau > 0.12) {
        b.update(DT, env, false);
        P.push([b.x, b.y, b.z]);
      }
      const n = 4, rumbo = (i: number): number => Math.atan2(P[i + n][0] - P[i][0], P[i + n][2] - P[i][2]);
      let way = 0, hops = 0, up = P[1][1] > P[0][1];
      for (let i = 0; i + 2 * n < P.length; i++) {
        const d = rumbo(i + n) - rumbo(i);
        expect(Math.abs(d) / (n * DT), id).toBeLessThan(1); // (nunca más de unos 57° por segundo: antes, más de 300)
        if (Math.abs(d) > 0.002) {
          if (way) expect(Math.sign(d), id).toBe(way);
          way = Math.sign(d);
        }
      }
      for (let i = 1; i < P.length; i++) {
        const u = P[i][1] > P[i - 1][1] + 1e-9;
        if (u && !up) hops++; // (deja de bajar y sube)
        up = u;
      }
      expect(hops, id).toBe(k === 'sweep' ? 1 : 0);
    }
  });
  it('se lee a tiempo: medio segundo antes ya va por su sitio, y nunca parece que vaya a ir por el otro lado', () => {
    for (const k of BLADE_KINDS) for (let s = 1; s < 40; s++) {
      const env = mkEnv({}, s * 31), b = thrown(k, env, { hard: 1 });
      for (;;) {
        b.update(DT, env, false);
        if (b.judged) break;
        const id = `${k} ${s} a ${b.tau.toFixed(2)} s`;
        if (b.tau < 0.55) {
          if (k !== 'wheel') expect(Math.abs(b.y - b.yf), id).toBeLessThan(0.065);
          // (la rueda: en su línea o, si llega por el lado de su robot, por fuera de ella; nunca del lado al que te apartas)
          else expect(Math.sign(b.xf) * (b.x - b.xf), id).toBeGreaterThan(-0.1);
        }
        if (b.tau < 0.1) expect(Math.abs(b.x - b.xf), `${k} ${s}`).toBeLessThan(0.3);
        // (inclinada en la curva, pero no del revés)
        expect(Math.abs(b.bank)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.pitch)).toBeLessThan(0.4);
      }
      expect(Math.abs(b.bank)).toBeLessThan(0.16);
    }
  });
  it('el último segundo viene de frente, a la vista del que mira hacia las compuertas; y al pasar sigue de largo, sin volver', () => {
    for (const k of BLADE_KINDS) for (const hard of [0, 1]) for (let s = 1; s < 40; s++) {
      const env = mkEnv({}, s * 31), b = thrown(k, env, { hard, from: s % 2 ? 1 : -1 }), H = env.head;
      let side = 0, after = 0, x0 = 0;
      while (b.alive) {
        b.update(DT, env, false);
        if (!b.judged && b.tau < 0.9 && b.z < H.z - 0.5) side = Math.max(side, Math.atan2(Math.abs(b.x - H.x), H.z - b.z));
        if (b.judged && !x0) x0 = b.x;
        else if (b.judged) after = Math.max(after, Math.abs(b.x - x0));
      }
      expect(side, `${k} ${s}`).toBeLessThan(0.62); // (unos 35°, y casi siempre mucho menos)
      expect(after, `${k} ${s}`).toBeLessThan(1.4);
    }
  });
  it('la rueda llega por el lado de su robot o, más a menudo cuanto más difícil, cruza al otro (de una curva, no de un quiebro)', () => {
    const crosses = (hard: number): number => {
      let n = 0;
      for (let s = 1; s < 60; s++) {
        const from = s % 2 ? 1 : -1, b = thrown('wheel', mkEnv({}, s * 7919 + 3), { hard, from });
        expect(Math.sign(b.xf) === from).toBe(!b.cross);
        if (b.cross) n++;
      }
      return n;
    };
    const easy = crosses(0), tough = crosses(1);
    expect(easy).toBeGreaterThan(2);
    expect(tough).toBeGreaterThan(easy + 5);
    expect(tough).toBeLessThan(45);
  });
  it('el ancla pesa: bota una vez en el suelo, suena, y nunca se mete en él', () => {
    for (let s = 1; s < 12; s++) for (const floor of [0, -0.5]) {
      const env = mkEnv({}, s), b = new BladeCore('sweep', env, 1, 1);
      b.time(planOf('sweep', 2, 1));
      b.launch(3.4, 0.4 + floor, -8.4, floor);
      let n = 0;
      while (b.tau > 0) {
        if (b.update(DT, env, false).clank) {
          n++;
          expect(b.y).toBeLessThan(0.2);
          expect(b.tau).toBeGreaterThan(0.5);
        }
        // (lo más bajo que llega, inclinada: sobre la pista o, por el paisaje, sobre la hierba de la que viene)
        const under = Math.abs(b.x) > 1.9 ? floor : 0;
        expect(b.y - BLADE_SIZE.sweep.r * Math.sin(Math.abs(b.bank)), `semilla ${s}, a ${b.x.toFixed(2)}`).toBeGreaterThan(under + 0.01);
      }
      expect(n).toBe(1);
    }
  });
  it('si te da, rebota delante de tu cara y cae al suelo: nunca te atraviesa', () => {
    for (const k of BLADE_KINDS) for (let s = 1; s < 10; s++) for (const pace of [1.1, 2, 4]) {
      const { b, env } = run(k, () => {}, s, 0.5, pace), H = env.head, at = b.z;
      expect(b.hit).toBe(true);
      if (k !== 'sweep') expect(H.z - (b.z + BLADE_SIZE[k].tip)).toBeGreaterThan(0.09);
      let clanks = 0, t = 0;
      while (b.alive && t < 3) {
        if (b.update(DT, env, true).clank) clanks++;
        t += DT;
        expect(b.z, `${k} ${s}`).toBeLessThan(at + 1e-6); // (se aleja de ti)
        expect(b.y).toBeGreaterThan(0.05);
      }
      expect(clanks).toBeGreaterThan(0);
      expect(t).toBeLessThan(1.3);
      expect(b.size).toBeLessThan(0.05);
    }
  });
  it('esquivada, pasa rozándote y se pierde detrás: nunca a través de la cabeza', () => {
    for (const k of BLADE_KINDS) for (let s = 1; s < 20; s++) {
      const { b, env, hit } = run(k, DODGE[k], s), H = env.head;
      expect(hit).toBe(false);
      let t = 0;
      while (b.alive && t < 4) {
        // (y se levanta enseguida, con ella aún encima)
        if (k === 'spin') H.y = Math.min(1.6, H.y + 1.2 * DT);
        b.update(DT, env, true);
        t += DT;
        const near = Math.abs(b.z - H.z) < 0.3;
        if (near && k === 'spin') expect(b.y - H.y, `${k} ${s}`).toBeGreaterThan(0.1);
        if (near && k === 'wheel') expect(Math.abs(b.x - H.x), `${k} ${s}`).toBeGreaterThan(0.14);
      }
      expect(b.alive).toBe(false);
    }
  });
  it('pasa entre las farolas de su lado', () => {
    let bad = 0, n = 0;
    for (const k of BLADE_KINDS) for (let s = 0; s < 60; s++) {
      const env = mkEnv({}, s * 7919 + 3), from = s % 2 ? 1 : -1, off = env.rnd() * 2.4, posts: BladePost[] = Array.from({ length: 5 }, (_, i) => ({ x: from * 1.6, z: -10 + off + i * 2.4, v: 2, top: 2.7 })), b = new BladeCore(k, env, 0.4, from), [x, y, z] = HAND[k];
      b.time(planOf(k, 2, 0.4));
      // (el robot cae donde le venga bien: algo más acá o más allá)
      let best = -9, bz = 0;
      for (const d of [0, 0.5, -0.45, 1, 1.5]) {
        const c = b.fit(from * x, y, z + d, 0, posts, 8);
        if (c > best) best = c, bz = z + d;
        if (c > 0.04) break;
      }
      b.launch(from * x, y, bz, 0, posts);
      let clear = 9;
      while (b.tau > 0) {
        b.update(DT, env, false);
        const al = Math.max(0, BLADE_SIZE[k].r);
        for (const P of posts) {
          const dx = P.x - b.x, dz = P.z + P.v * b.t - b.z, hx = Math.sin(b.yaw), hz = Math.cos(b.yaw), along = Math.max(0, Math.abs(dx * hx + dz * hz) - al), off2 = Math.abs(dx * hz - dz * hx);
          clear = Math.min(clear, k === 'wheel' ? Math.hypot(along, off2) - 0.05 : Math.hypot(dx, dz) - al);
        }
      }
      n++;
      if (clear < 0) bad++;
    }
    expect(bad / n).toBeLessThan(0.04);
  });
  it('se mezclan en la cola: sin el ajuste, la misma cola; con él, cuchillas entre lo de siempre, que sigue en su orden', () => {
    const q: ArcSpec[] = Array.from({ length: 30 }, (_, i) => ({ kind: 'single', drop: i, tilt: 0, hp: 1 }));
    expect(bladeMix(q, mkEnv({ arcBlades: 0 }), 0.5)).toBe(q);
    const m = bladeMix(q, mkEnv({ arcBlades: 40 }), 0.5), blades = m.filter((x) => x.kind === 'blade');
    expect(blades.length).toBeGreaterThan(5);
    expect(m.filter((x) => x.kind === 'single').map((x) => x.drop)).toEqual(q.map((x) => x.drop));
    for (const b of blades) expect(['spin', 'wheel', 'sweep']).toContain(b.blade);
  });

  it('nunca parten lo que va seguido: el burpee (la plancha y su valla), la ráfaga de vallas ni el zigzag', () => {
    const q: ArcSpec[] = [];
    for (let i = 0; i < 40; i++) q.push(
      { kind: 'plank', drop: 0, tilt: 0, hp: 1, gap: 0.1, burpee: true }, { kind: 'jump', drop: 0, tilt: 0, hp: 1, gap: 1.6 },
      { kind: 'jump', drop: 0, tilt: 0, hp: 1, gap: 0.4, burst: true }, { kind: 'jump', drop: 0, tilt: 0, hp: 1, gap: 0.4 }, { kind: 'jump', drop: 0, tilt: 0, hp: 1, gap: 1.4 },
    );
    const m = bladeMix(q, mkEnv({ arcBlades: 80 }), 1);
    expect(m.filter((x) => x.kind === 'blade').length).toBeGreaterThan(20);
    m.forEach((x, i) => {
      if (x.burpee) expect(m[i + 1].kind).toBe('jump');
      if (x.gap === 0.4) expect(m[i + 1].kind).toBe('jump');
    });
  });
});
