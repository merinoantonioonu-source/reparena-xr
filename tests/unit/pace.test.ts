// El ritmo al que salen los enemigos: se mide el de quien juega (de una oleada a otra) y salen en tandas que, de media, dan el tiempo que
// cuesta derribarlos.
import { describe, expect, it } from 'vitest';
import { SHIELD_HITS } from '../../src/combat/elite.js';
import { costOf, eliteShots, fits, PACE, PaceMeter, paceRow, shotsFor, spawnPlan, type PaceRow, type PlanEnv } from '../../src/combat/pace.js';

const ROW: PaceRow = { k: 1, d: 1, s: 1, n: 0 };
/** Una oleada de n repeticiones, cada g(i) segundos, con alguien siempre delante (o no: wait). */
const wave = (n: number, g: (i: number) => number, o: { wait?: (i: number) => number; dmg?: (i: number) => number; shots?: number } = {}): PaceMeter => {
  const m = new PaceMeter();
  m.start();
  for (let i = 0; i < n; i++) {
    m.step(g(i) - (o.wait?.(i) ?? 0), true);
    m.step(o.wait?.(i) ?? 0, false);
    m.rep(2.3);
    for (let j = 0; j < (o.shots ?? 1); j++) m.shot(o.dmg?.(i) ?? 1);
  }
  return m;
};

describe('el ritmo de quien juega', () => {
  it('mide lo que tarda cada repetición, sin que lo cambien un descanso ni una espera sin nadie delante', () => {
    expect(wave(12, () => 3.45).learn(ROW, 2.3, 1).k).toBeCloseTo(1.5);
    expect(wave(12, (i) => (i === 5 ? 9 : 3.45)).learn(ROW, 2.3, 1).k).toBeCloseTo(1.5); // (un descanso)
    expect(wave(12, (i) => (i % 2 ? 7 : 3.45), { wait: (i) => (i % 2 ? 3 : 0) }).learn(ROW, 2.3, 1).k).toBeCloseTo(1.5); // (esperando a que salgan)
    expect(wave(12, () => 20).learn(ROW, 2.3, 1)).toBe(ROW); // (eso no es un ritmo)
  });
  it('con pocas repeticiones no aprende; con las que hacen falta, sí, y luego poco a poco', () => {
    expect(wave(4, () => 4.6).learn(ROW, 2.3, 1)).toBe(ROW);
    const a = wave(12, () => 4.6).learn(ROW, 2.3, 1);
    expect(a.k).toBeCloseTo(2);
    expect(a.n).toBe(1);
    expect(wave(12, () => 2.3).learn(a, 2.3, 1).k).toBeCloseTo(2 + (1 - 2) * PACE.learn);
  });
  it('nunca se va de lo que se cree posible', () => {
    expect(wave(12, () => 9).learn(ROW, 2.3, 1).k).toBe(PACE.hi);
    expect(wave(12, () => 0.4).learn(ROW, 2.3, 1).k).toBe(PACE.lo);
  });
  it('aprende lo que quitan tus disparos (perfectas, con carga) y cuántos das por repetición, sin pasar de los que da', () => {
    const r = wave(12, () => 2.3, { dmg: (i) => (i % 2 ? 2 : 1), shots: 2 }).learn({ ...ROW, s: 2 }, 2.3, 2);
    expect(r.d).toBeCloseTo(1.5);
    expect(r.s).toBeCloseTo(2);
    expect(wave(12, () => 2.3, { shots: 2 }).learn(ROW, 2.3, 1).s).toBe(1);
  });
  it('lo guardado, solo si vale', () => {
    expect(paceRow(null, 'squat', 2)).toEqual({ k: 1, d: 1, s: 2, n: 0 });
    expect(paceRow({ squat: { k: 'x', d: 1, s: 1, n: 3 } }, 'squat', 2)).toEqual({ k: 1, d: 1, s: 2, n: 0 });
    expect(paceRow({ squat: { k: 40, d: 1.4, s: 2, n: 3 } }, 'squat', 1)).toEqual({ k: PACE.hi, d: 1.4, s: 1, n: 3 });
  });
});

const E: PlanEnv = { rep: 2.4, shots: 1, dmg: 1, max: 5, walk: 14, gap: 0, ramp: 0, group: 3 };
const list = (n: number, hp = 1): { hp: number; wait?: number }[] => Array.from({ length: n }, () => ({ hp }));
/** Un azar que se repite igual. */
const dice = (s: number) => (): number => ((s = (s * 16807) % 2147483647) % 100000) / 100000;
/** Las tandas de un plan: cuántos salen casi juntos cada vez. */
const groups = (l: { wait?: number }[]): number[] => {
  const g = [1];
  for (const s of l.slice(0, -1)) if (s.wait! <= PACE.near[1]) g[g.length - 1]++;
  else g.push(1);
  return g;
};

describe('cómo salen', () => {
  it('de media, el tiempo que cuesta derribarlos (algo menos), salgan de uno en uno o en tandas', () => {
    for (const group of [1, 3]) for (const seed of [3, 11, 77]) {
      const l = list(60);
      spawnPlan(l, { ...E, group, rnd: dice(seed) });
      const mean = l.reduce((a, s) => a + s.wait!, 0) / l.length;
      expect(mean / 2.4).toBeGreaterThan(PACE.press * 0.94);
      expect(mean / 2.4).toBeLessThan(PACE.press * 1.06);
    }
  });
  it('en tandas de uno a tres, y la primera de la oleada, de uno', () => {
    const l = list(60);
    spawnPlan(l, { ...E, rnd: dice(5) });
    const g = groups(l);
    expect(Math.max(...g)).toBe(3);
    expect(new Set(g).size).toBe(3);
    expect(g[0]).toBe(1);
  });
  it('una tanda no pasa de lo que da tiempo a derribar antes de que llegue el primero, ni de los que caben a la vez', () => {
    const slow = list(40);
    spawnPlan(slow, { ...E, rep: 4, walk: 5, rnd: dice(5) });
    expect(Math.max(...groups(slow))).toBe(1);
    const two = list(40);
    spawnPlan(two, { ...E, max: 3, rnd: dice(5) });
    expect(Math.max(...groups(two))).toBe(2);
  });
  it('los de piernas (dos disparos por repetición) salen al doble; el duro da más tiempo; el jefe, solo', () => {
    expect(costOf({ hp: 1 }, { rep: 2.4, shots: 2, dmg: 1 })).toBeCloseTo(1.2);
    expect(costOf({ hp: 3 }, { rep: 2.4, shots: 1, dmg: 1.5 })).toBeCloseTo(4.8);
    expect(costOf({ hp: 1, elite: 'shield' }, { rep: 2.4, shots: 1, dmg: 1 })).toBeCloseTo(2.4 * (1 + SHIELD_HITS));
    expect([eliteShots('split'), eliteShots('blink'), eliteShots(undefined)]).toEqual([2, 0, 0]);
    const l = [...list(9), { hp: 6 }] as { hp: number; wait?: number }[];
    for (let s = 1; s < 30; s++) {
      spawnPlan(l, { ...E, rnd: dice(s) }, (i) => i === 9);
      expect(l[8].wait!).toBeGreaterThan(PACE.near[1]);
    }
  });
  it('quien no pierde el ritmo derriba a cada uno antes de que llegue, en cualquier rango y ejercicio', () => {
    // (una oleada simulada: se dispara siempre al que salió antes, cada `per` segundos)
    const WALK = [22, 17, 14, 11, 9, 7, 5], ELITE = ['', '', '', 'shield', 'split', ''];
    for (let rank = 0; rank <= 6; rank++) for (const rep of [1.2, 2.4, 4]) for (const shots of [1, 2]) for (let seed = 1; seed < 6; seed++) {
      const rnd = dice(seed * 31 + rank), walk = WALK[rank], per = rep / shots;
      const l = Array.from({ length: 24 }, (_, i) => ({ hp: 1 + (i % 3 === 2 ? 1 : 0), elite: i > 4 ? ELITE[Math.floor(rnd() * 6)] : '', wait: 0 }));
      spawnPlan(l, { rep, shots, dmg: 1, max: 5, walk, gap: 0, ramp: 0, group: 3, rnd });
      const out: { need: number; at: number }[] = [];
      let t = 0, next = 0, spawn = 0, shot = per, most = 0;
      for (; next < l.length || out.length; t += 0.02) {
        const s = l[next], need = s ? shotsFor(s.hp, 1, s.elite) : 0, load = out.reduce((a, x) => a + x.need, 0);
        if (s && t >= spawn && out.length < 5 && (!out.length || fits(load + need, per, walk, rank))) {
          out.push({ need, at: t });
          spawn = t + s.wait!;
          next++;
        }
        most = Math.max(most, out.length);
        if (t >= shot) {
          shot += per;
          if (out[0] && --out[0].need < 0.5) out.shift();
        }
        // (el que cuesta más de lo que tarda en llegar puede alcanzarte, por eso sale solo; los demás, nunca)
        for (const x of out) if (x.need * per < walk * 0.5 && out.indexOf(x) > 0) expect(t - x.at, `${rank} ${rep} ${shots}`).toBeLessThan(walk);
      }
      if (rank < 3 && per < 2.5) expect(most, `${rank} ${rep} ${shots}`).toBeGreaterThan(1); // (y casi siempre hay varios a la vista)
    }
  });
  it('en los rangos altos queda menos margen', () => {
    expect(fits(5, 2.2, 14, 0)).toBe(false);
    expect(fits(5, 2.2, 14, 2)).toBe(true);
  });
  it('mide el ritmo de la oleada en marcha, para no apretar más a quien va despacio', () => {
    const m = new PaceMeter();
    m.start();
    for (let i = 0; i < 3; i++) {
      m.step(4, true);
      m.rep(2.3);
    }
    expect(m.now).toBe(0);
    m.step(4, true);
    m.rep(2.3);
    expect(m.now).toBeCloseTo(4);
    m.start();
    expect(m.now).toBe(0);
  });
  it('con la dificultad creciente, algo más seguidos; con «Segundos entre apariciones», lo que has puesto', () => {
    const a = list(60), b = list(60), c = list(60);
    spawnPlan(a, { ...E, rnd: dice(5) });
    spawnPlan(b, { ...E, ramp: 0.6, rnd: dice(5) });
    spawnPlan(c, { ...E, gap: 4, rnd: dice(5) });
    const sum = (l: { wait?: number }[]): number => l.reduce((x, s) => x + s.wait!, 0);
    expect(sum(b)).toBeLessThan(sum(a) * 0.87);
    for (const s of c) expect(Math.abs(s.wait! - 4)).toBeLessThanOrEqual(0.8);
  });
});
