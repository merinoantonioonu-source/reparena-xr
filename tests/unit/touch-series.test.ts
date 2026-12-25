// Las series de Toques (src/modes/touch/series.ts): la oleada trae los mismos objetivos y dura lo mismo, pero en frases (péndulos,
// escaleras, a dos manos…) con su remate dorado; y cada una se puede hacer.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { mkHand } from '../../src/input/hand-model.js';
import type { TouchEnv } from '../../src/modes/touch/env.js';
import { touchSeries } from '../../src/modes/touch/series.js';
import { HAND_MOVES, mkTouch, moveSpec, TouchTarget } from '../../src/modes/touch/targets.js';
import { buildTouchWave, TCH_FLOOR_GAP, TCH_UP_GAP, tchGapFor, type TouchSpec } from '../../src/modes/touch/wave.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const BASE: Record<string, number | string> = { exercise: 'slam', comboBase: 'stand', tchRing: 15, squatDepth: 26, lungeDepth: 28, pushDepth: 13, jumpHeight: 10, slamDeep: 12, tchHands: 30, tchWindow: 1.2, tchArrive: 3, tchGap: 2.4, abMin: 25, abMax: 55, abTwist: 25, plankHold: 5, absMoves: 'crunch,knee,twist', sword: 'off', bpm: 0 };
function env(over: Record<string, number | string> = {}, seed = 1): TouchEnv {
  const S = { ...BASE, ...over };
  return { s: (k) => +S[k] || 0, str: (k) => String(S[k] ?? ''), dv: (k) => +S[k] || 0, rnd: rng(seed), now: () => 0, state: 'play', head: new Vector3(0, 1.6, 0), headSpeed: 0, hands: { left: mkHand(), right: mkHand() }, toArena: (v) => v, ar: false, standY: 1.6, swordActive: () => false, swordCut: () => null, waveReps: (i) => 12 + 3 * i };
}
const EX = ['slam', 'jump', 'abs', 'pushup'];
const waves = (ex: string, over: Record<string, number | string> = {}): { e: TouchEnv; q: TouchSpec[] }[] => Array.from({ length: 40 }, (_, k) => {
  const e = env({ exercise: ex, ...over }, k + 1);
  return { e, q: buildTouchWave(mkTouch(e), k % 4) };
});

describe('las series de Toques', () => {
  it('cada oleada trae los suyos, y dura lo mismo que de uno en uno (los que llegan a la vez, algo menos)', () => {
    for (const ex of EX) {
      let secs = 0, plain = 0, pairs = 0;
      waves(ex).forEach(({ e, q }, k) => {
        expect(q, ex).toHaveLength(12 + 3 * (k % 4));
        for (const x of q) {
          secs += tchGapFor(e, { ...x, hold: 0 });
          plain += 2.4;
          if (x.wait === 0) pairs++;
        }
      });
      const mean = (secs + pairs * 0.5 * 2.4) / plain;
      expect(mean, ex).toBeGreaterThan(0.99);
      expect(mean, ex).toBeLessThan(1.06); // (en el suelo, los 2 s como poco alargan algo las series)
    }
  });
  it('no es un metrónomo: hay series seguidas, respiros y objetivos a la vez', () => {
    for (const ex of EX) {
      const gaps = waves(ex).flatMap(({ e, q }) => q.map((x) => tchGapFor(e, { ...x, hold: 0 })));
      expect(Math.max(...gaps), ex).toBeGreaterThan(2.7);
      expect(Math.min(...gaps), ex).toBeLessThan(2.1);
    }
    const slam = waves('slam').flatMap(({ q }) => q);
    expect(slam.some((x) => x.wait === 0)).toBe(true);
  });
  it('a la vez, solo lo que se hace con partes distintas: una mano y la otra, o la cabeza y una mano', () => {
    for (const ex of EX)
      for (const { e, q } of waves(ex))
        q.forEach((x, i) => {
          if (x.wait !== 0) return;
          const y = q[i + 1], a = moveSpec(e, 1.6, x.move, x.side), b = moveSpec(e, 1.6, y.move, y.side);
          expect(a.part === 'head' ? b.part : b.part === 'head' ? 'hand' : a.hand !== b.hand ? 'hand' : 'la misma mano', `${ex}: ${x.move}+${y.move}`).toBe('hand');
        });
  });
  it('en el suelo, nunca menos de 2 s; de pie, ni lo que da tiempo a volver; con música, en pulsos enteros', () => {
    for (const ex of EX)
      for (const { e, q } of waves(ex, { tchGap: 1.5 }))
        for (const x of q) if (x.wait !== 0) expect(tchGapFor(e, x)).toBeGreaterThanOrEqual(ex === 'abs' || ex === 'pushup' ? TCH_FLOOR_GAP : TCH_UP_GAP);
    // (con una separación aún menor, la elegida)
    const e = env({ tchGap: 0.9 });
    expect(tchGapFor(e, { move: 'duck', wait: 0.8 })).toBeCloseTo(0.9);
    const b = env({ bpm: 120 });
    for (const w of [0.8, 0.72, 1, 1.4]) expect((tchGapFor(b, { move: 'duck', wait: w }) / 0.5) % 1).toBeCloseTo(0);
  });
  it('el remate de cada oleada, dorado (con la cabeza); sin aros, sin dorado', () => {
    for (const ex of EX) for (const { q } of waves(ex)) {
      expect(q.filter((x) => x.gold)).toHaveLength(1);
      expect(q[q.length - 1].gold).toBe(true);
    }
    expect(touchSeries('slam', 12, 100, [], rng(3))!.some((x) => x.gold || !HAND_MOVES.includes(x.move))).toBe(false);
    expect(touchSeries('slam', 12, 0, [], rng(3))!.some((x) => HAND_MOVES.includes(x.move))).toBe(false);
    expect(touchSeries('abs', 12, 30, ['side'], rng(3))!.every((x) => x.move === 'side' && !x.gold)).toBe(true);
  });
  it('los diamantes, su parte de cada cien', () => {
    const all = waves('slam', { tchHands: 40 }).flatMap(({ q }) => q), k = all.filter((x) => HAND_MOVES.includes(x.move)).length / all.length;
    expect(k).toBeGreaterThan(0.3);
    expect(k).toBeLessThan(0.5);
  });
  it('la escalera baja (o sube) de uno en uno; el péndulo va de un lado al otro', () => {
    const e = env({ exercise: 'pushup' }), y = (move: string, S: number): number[] => [0, 0.5, 1].map((l) => moveSpec(e, S, move, 1, l).pos.y);
    for (const [move, S, up] of [['duck', 1.6, -1], ['push', 0.55, -1], ['crunch', 0.2, 1]] as const) {
      const [a, b, c] = y(move, S);
      expect((b - a) * up, move).toBeGreaterThan(0.005);
      expect((c - b) * up, move).toBeGreaterThan(0.005);
    }
    for (let k = 0; k < 20; k++) expect(moveSpec(env({ exercise: 'pushup' }, k + 1), 0.55, 'push', -1).pos.x).toBeLessThan(-0.05);
    expect(moveSpec(e, 0.55, 'push', 0, 1).pos.x).toBe(0);
  });
  it('el aguante: hay que quedarse dentro del aro', () => {
    const e = env({ exercise: 'pushup' }), tch = mkTouch(e);
    tch.ref = 0.55;
    const x = new TouchTarget(tch, 'push', 1, 0, { lvl: 1, hold: 2, gold: true });
    expect([x.hold, x.gold]).toEqual([2, true]);
    expect(new TouchTarget(tch, 'push', 1).r * 1.2).toBeCloseTo(x.r);
    expect(new TouchTarget(tch, 'floor', 1, 1, { gold: true }).gold).toBe(false);
  });
  it('el combinado conserva los movimientos y el orden elegidos, y remata en dorado', () => {
    const e = env({ exercise: 'combo', comboStand: 'squat,jump,punch', comboOrder: 'seq' }), q = buildTouchWave(mkTouch(e), 0);
    expect(q.map((x) => x.move)).toEqual(Array.from({ length: 12 }, (_, i) => ['squat', 'jump', 'punch'][i % 3]));
    expect(q[2].wait!).toBeGreaterThan(q[0].wait!);
    expect(q.some((x) => x.gold)).toBe(false); // (acaba en un puñetazo)
    const p = buildTouchWave(mkTouch(env({ exercise: 'combo', comboStand: 'squat,jump', comboOrder: 'seq' })), 0);
    expect(p[11]).toMatchObject({ move: 'jump', gold: true });
  });
});
