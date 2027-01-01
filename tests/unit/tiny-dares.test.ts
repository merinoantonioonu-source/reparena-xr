// Los retos de las flexiones (src/combat/tiny-dares.ts): cada uno tiene que poder superarse con su forma de hacer la flexión, llegar a la
// vista y a tiempo, y no cambiar las repeticiones que pide la oleada.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Bomb, BOMB, BOSS_SHARE, bossWave, bucketWave, Cubs, CUBS, darePlan, DARES_OF, Surge, SURGE, type Dare } from '../../src/combat/tiny-dares.js';
import { FLOORB, HATCH_POS, HATCH_SIDE, TINY } from '../../src/combat/hatch.js';
import type { WaveSpec } from '../../src/combat/waves.js';

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const DT = 1 / 72, HL = new Vector3(0.03, 0.6, 0.02);

describe('los cubos de la oleada', () => {
  const wave = (n: number): WaveSpec[] => Array.from({ length: n }, (_, j) => ({ kind: j % 3 === 2 ? 'bee' : 'hcrab', hp: 1 }));
  const ground = (k: string): boolean => k === 'hcrab';
  it('ninguno en la primera; luego uno o dos, separados, solo a los del suelo y nunca al primero', () => {
    for (let s = 1; s < 60; s++) for (const rank of [0, 2, 5]) for (const i of [0, 1, 2, 4]) {
      const L = wave(12), n = bucketWave(L, { i, rank, ground, rnd: rng(s * 97 + i) }), on = L.flatMap((w, j) => (w.elite ? [j] : []));
      expect(on.length).toBe(n);
      expect(n).toBeLessThanOrEqual(3);
      if (!i && rank < 4) expect(n).toBe(0);
      if (i) expect(n).toBeGreaterThanOrEqual(1);
      for (const j of on) {
        expect(j).toBeGreaterThan(0);
        expect(L[j].kind).toBe('hcrab');
        expect(on.includes(j + 1)).toBe(false);
      }
      expect(L.reduce((a, w) => a + w.hp, 0)).toBe(12); // (la oleada pide lo mismo)
    }
  });
});

describe('la oleada del jefe', () => {
  it('se lleva casi la mitad, para que dé tiempo a verle las mañas, y la oleada pide las mismas repeticiones', () => {
    for (const n of [6, 10, 18, 30, 60]) {
      const b = Math.max(4, Math.round(n * 0.3)), L: WaveSpec[] = [...Array.from({ length: n - b }, () => ({ kind: 'hcrab', hp: 1 })), { kind: 'hcrabboss', hp: b }];
      bossWave(L);
      expect(L.reduce((a, w) => a + w.hp, 0)).toBe(n);
      const boss = L.at(-1)!;
      expect(boss.kind).toBe('hcrabboss');
      expect(boss.hp).toBeGreaterThanOrEqual(b);
      if (n >= 10) expect(boss.hp).toBeGreaterThanOrEqual(Math.min(BOSS_SHARE.max, Math.round(n * BOSS_SHARE.k)));
      expect(L.length).toBeGreaterThanOrEqual(3);
    }
    bossWave([]); // (sin nadie, nada)
  });
});

describe('cuándo sale cada reto', () => {
  it('uno en la primera oleada, dos o tres después, repartidos y sin repetir el último', () => {
    let last: Dare | '' = '';
    const seen = new Set<Dare>();
    for (let s = 1; s < 80; s++) for (const i of [0, 1, 2, 3, 5]) for (const ex of ['pushup', 'plank1']) {
      const P = darePlan({ i, rank: 2, bossWave: false, ex, last, rnd: rng(s * 131 + i) });
      expect(P.length).toBe(i < 1 ? 1 : i < 3 ? 2 : 3);
      expect(P[0].kind).not.toBe(last);
      P.forEach((d, k) => {
        expect(d.at).toBeGreaterThan(0.1);
        expect(d.at).toBeLessThan(0.85);
        expect(DARES_OF[ex]).toContain(d.kind);
        if (k) {
          expect(d.at - P[k - 1].at).toBeGreaterThan(0.12);
          expect(d.kind).not.toBe(P[k - 1].kind);
        }
        seen.add(d.kind);
      });
      last = ex === 'pushup' ? P.at(-1)!.kind : '';
    }
    expect(seen.size).toBe(3);
    expect(darePlan({ i: 2, rank: 2, bossWave: true, ex: 'pushup', last: '', rnd: rng(3) }).length).toBe(1);
    expect(darePlan({ i: 2, rank: 2, bossWave: false, ex: 'inchworm', last: '', rnd: rng(3) })).toEqual([]);
  });
});

describe('la bomba', () => {
  const from = (h: readonly [number, number]): Vector3 => new Vector3(h[0], 0.08, h[1]);
  it('llega a tus manos y te deja tiempo de sobra para una flexión; si la haces, vuelve; si no, revienta ahí', () => {
    for (const P of [HATCH_POS, HATCH_SIDE]) for (const h of P) for (const hard of [0, 0.5, 1]) {
      const b = new Bomb();
      b.start(from(h), HL, Math.sign(h[0]), hard);
      let t = 0, first = -1, lo = 9;
      const near = (): number => Math.hypot(b.pos.x - HL.x, b.pos.z - (HL.z - 0.06));
      for (; b.on && t < 8; t += DT) {
        b.step(DT);
        lo = Math.min(lo, b.pos.y);
        if (first < 0 && b.state === 'roll' && near() < TINY.reach * 0.85) first = t;
      }
      expect(b.evBoom).toBe('you');
      expect(lo).toBeGreaterThan(BOMB.r - 1e-6);
      expect(t - first, `${h} ${hard}`).toBeGreaterThan(2.1); // (una repetición entera, tranquila)
      expect(Math.hypot(b.pos.x - HL.x, b.pos.z - HL.z)).toBeGreaterThan(0.36); // (nunca bajo la cara)

      const c = new Bomb();
      c.start(from(h), HL, Math.sign(h[0]), hard);
      for (let u = 0; u < 1.6; u += DT) c.step(DT);
      expect(c.tremor(HL.x, HL.z - 0.06, 0.2, { x: 0.4, z: -1.5 })).toBe(false);
      expect(c.tremor(HL.x, HL.z - 0.06, TINY.reach * 0.85, { x: 0.4, z: -1.5 })).toBe(true);
      let boom = '';
      for (let u = 0; u < 2 && c.on; u += DT) {
        c.step(DT);
        boom ||= c.evBoom;
      }
      expect(boom).toBe('back');
      expect(Math.hypot(c.pos.x - 0.4, c.pos.z + 1.5)).toBeLessThan(0.02);
    }
  });
});

describe('el corro de setitas', () => {
  const env = { HL, board: true, play: true };
  const arrive = (h: readonly [number, number], hard = 0.35): { c: Cubs; t: number } => {
    const c = new Cubs();
    c.start(h[0], h[1], hard);
    let t = 0;
    for (; t < 12 && c.under < CUBS.n; t += DT) {
      c.step(DT, env);
      for (const q of c.list) if (q.on) expect(Math.abs(q.pos.x) < FLOORB.hw - 0.02 && q.pos.z > FLOORB.z0 + 0.02 && q.pos.z < FLOORB.z1 - 0.02, 'cruza el marcador').toBe(false);
    }
    return { c, t };
  };
  it('salen en fila, rodean el marcador y se te meten debajo en pocos segundos', () => {
    for (const h of HATCH_POS) {
      const { c, t } = arrive(h);
      expect(c.under, `${h}`).toBe(CUBS.n);
      expect(t).toBeGreaterThan(2);
      expect(t, `${h}`).toBeLessThan(6.5);
      for (const q of c.list) {
        expect(Math.hypot(q.pos.x - HL.x, q.pos.z - HL.z)).toBeLessThan(0.42);
        expect(q.pos.z).toBeLessThan(HL.z - 0.12); // (a la vista, no bajo la barriga)
      }
    }
  });
  it('bajando hondo, chafadas todas, una detrás de otra', () => {
    const { c } = arrive(HATCH_POS[0]), pops: number[] = [];
    expect(c.squash()).toBe(CUBS.n);
    for (let t = 0; t < 3 && c.on; t += DT) {
      c.step(DT, env);
      if (c.evPop >= 0) pops.push(c.evPop);
      for (const q of c.list) if (q.on && q.flat > 0.2) expect(q.k).toBeLessThan(-0.75);
    }
    expect(pops).toEqual([0, 1, 2, 3, 4]);
    expect(c.on).toBe(false);
  });
  it('sin chafarlas, aguantan un buen rato, te muerden una vez y se vuelven a su trampilla', () => {
    for (const hard of [0, 1]) {
      const { c } = arrive(HATCH_POS[3], hard);
      let bites = 0, at = 0, t = 0;
      for (; t < 30 && c.on; t += DT) {
        c.step(DT, env);
        if (c.evBite) {
          bites++;
          at = t;
        }
      }
      expect(bites).toBe(1);
      expect(at).toBeGreaterThan(CUBS.stay[1] - 0.1);
      expect(t - at, 'se van').toBeLessThan(6);
      expect(c.squash()).toBe(0);
    }
  });
});

describe('la onda del pisotón', () => {
  it('tarda lo bastante en llegar como para subir, y pasa una sola vez', () => {
    const s = new Surge();
    s.start(0.2, -0.75);
    let t = 0, n = 0, at = 0;
    for (; t < 4 && s.on; t += DT) {
      s.step(DT, HL);
      if (s.evReach) {
        n++;
        at = t;
      }
    }
    expect(n).toBe(1);
    expect(at).toBeGreaterThan(0.5);
    expect(at).toBeLessThan(1);
    expect(s.r).toBeGreaterThan(SURGE.reach);
  });
});
