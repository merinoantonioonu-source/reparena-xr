// Los retos de fuerza de Arcos de pie (src/modes/arcs/stand-force.ts): el muelle carga más cuanto más hondo y más rato se aguanta y su
// campana, si se escapa, no hace daño; la prensa premia bajar a su ritmo y subir de golpe, y solo hiere si se la para; las aspas
// alternan arriba y abajo, a compás con música, y con un golpe se acaban. Lo que viene detrás espera a que terminen.
import { describe, expect, it } from 'vitest';
import { HEAD_TOP, type ArcsEnv } from '../../src/modes/arcs/env.js';
import type { ArcSpec } from '../../src/modes/arcs/patterns.js';
import { BELL, ForceCore, PRESS, VANES, vaneStep, type ForceKind } from '../../src/modes/arcs/stand-force.js';
import { standMix, type StandOutcome } from '../../src/modes/arcs/stand-plus.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const DT = 1 / 72;
const mkEnv = (over: Record<string, number> = {}, seed = 3): ArcsEnv => {
  const set: Record<string, number> = { arcMin: 20, arcMax: 45, arcTiltMax: 25, arcJumpH: 6, ...over };
  return { s: (k) => set[k] ?? 0, dv: (k) => set[k] ?? 0, rnd: rng(seed), head: { x: 0, y: 1.6, z: 0 }, calibRef: 1.6, arenaDepth: 10, jumpFastT: 9, beatP: 0, time: 0 };
};
interface Run {
  out: StandOutcome[];
  t: number;
  levels: number[];
  passes: number[];
}
/** Pasa un reto entero con la postura que diga `pose` en cada fotograma. */
function run(c: ForceCore, env: ArcsEnv, pose: (c: ForceCore, env: ArcsEnv, t: number) => void, hands: Parameters<ForceCore['update']>[3] = {}, beat?: () => number): Run {
  const r: Run = { out: [], t: 0, levels: [], passes: [] };
  for (let i = 0; i < 72 * 60 && c.alive; i++) {
    r.t += DT;
    pose(c, env, r.t);
    const f = c.update(DT, env, true, hands, beat ? r.t / env.beatP : 0);
    if (f.level) r.levels.push(f.level);
    if (f.swish) r.passes.push(r.t);
    if (f.outcome) r.out.push({ ...f.outcome });
  }
  return r;
}
const mk = (k: ForceKind, env: ArcsEnv, hard = 0.4, drop = 0.35): ForceCore => new ForceCore(k, env, 2, hard, { drop });

describe('el muelle', () => {
  const squat = (from: number, dip: number) => (c: ForceCore, env: ArcsEnv): void => {
    const eta = (env.head.z - c.z - c.lead) / c.speed;
    env.head.y = eta < from && eta > -0.1 ? 1.6 - dip : 1.6;
  };
  it('cuanto más rato abajo, más carga: ×2, ×3 y ×4', () => {
    const at = (from: number): number => {
      const env = mkEnv(), c = mk('bell', env);
      run(c, env, squat(from, 0.35));
      return c.level;
    };
    expect(at(0.3)).toBe(1);
    expect(at(1)).toBe(2);
    expect(at(1.8)).toBe(3);
    expect(at(2.8)).toBe(4);
  });
  it('y más hondo, antes; agacharse apenas no carga', () => {
    const env = mkEnv(), c = mk('bell', env);
    run(c, env, squat(1.8, 0.55));
    expect(c.level).toBe(4);
    const e2 = mkEnv(), c2 = mk('bell', e2);
    run(c2, e2, squat(3, 0.06));
    expect(c2.level).toBe(1);
  });
  it('la campana se golpea con la mano arriba: más puntos con más carga, una sola vez', () => {
    const env = mkEnv(), c = mk('bell', env), hand = { x: 0, y: 0, z: 0 };
    const r = run(c, env, (c, env) => {
      squat(2.8, 0.35)(c, env);
      hand.y = Math.abs(c.z) < 0.3 ? c.y - 0.15 : 1.2;
    }, { right: hand });
    expect(r.levels).toEqual([2, 3, 4]);
    expect(r.out).toHaveLength(1);
    expect(r.out[0].pts).toBe(4 * BELL.pts);
    expect(c.rung).toBe(true);
  });
  it('si se escapa, ni vida ni racha', () => {
    const env = mkEnv(), r = run(mk('bell', env), env, () => {});
    expect(r.out).toHaveLength(1);
    expect(r.out[0].hurt).toBe(false);
    expect(r.out[0].kind).toBe('lane');
  });
  it('deja tiempo para ponerse de pie y saltar, también en la fiebre', () => {
    const env = mkEnv();
    for (const v of [1.2, 2, 4]) {
      const c = new ForceCore('bell', env, v, 0.5);
      expect(c.lead / v).toBeGreaterThanOrEqual(BELL.gap - 1e-9);
      expect(c.y).toBeGreaterThan(1.6 + 0.5);
    }
  });
});

describe('la prensa', () => {
  const follow = (gap: number, burst = true) => (c: ForceCore, env: ArcsEnv): void => {
    const up = c.opened >= 0;
    env.head.y = c.phase !== 'with' ? 1.6 : up ? (burst ? Math.min(1.6, env.head.y + 1.2 * DT) : env.head.y) : Math.min(1.6, c.y - HEAD_TOP - gap);
  };
  it('baja despacio, unos tres segundos, hasta una sentadilla de verdad', () => {
    const c = mk('press', mkEnv(), 0);
    expect(c.down).toBeCloseTo(PRESS.down[0]);
    expect(1.6 + HEAD_TOP - c.y1).toBeGreaterThanOrEqual(0.28);
  });
  it('a su ritmo y subiendo de golpe, perfecta', () => {
    const env = mkEnv(), r = run(mk('press', env), env, follow(0.06));
    expect(r.out).toHaveLength(1);
    expect(r.out[0].say[0]).toContain('PERFECTA');
    expect(r.out[0].pts).toBe(PRESS.pts + PRESS.plus);
  });
  it('a su ritmo sin subir deprisa, menos puntos', () => {
    const env = mkEnv(), r = run(mk('press', env), env, follow(0.06, false));
    expect(r.out[0].pts).toBe(PRESS.pts);
  });
  it('tirarse abajo de golpe vale, pero sin premio y diciendo cómo', () => {
    const env = mkEnv(), r = run(mk('press', env), env, (c, env) => {
      env.head.y = c.phase === 'with' && c.opened < 0 ? 1 : 1.6;
    });
    expect(r.out[0].kind).toBe('pass');
    expect(r.out[0].pts).toBe(0);
    expect(r.out[0].say[0]).toContain('más despacio');
  });
  it('pararla con la cabeza, un golpe, y se abre', () => {
    const env = mkEnv(), c = mk('press', env), r = run(c, env, () => {});
    expect(r.out).toHaveLength(1);
    expect(r.out[0].kind).toBe('hit');
    expect(c.alive).toBe(false);
  });
});

describe('las aspas', () => {
  const dodge = (c: ForceCore, env: ArcsEnv): void => {
    const k = Math.round((c.tw - c.first) / c.step), d = c.tw - c.first - k * c.step, on = c.phase === 'with' && k >= 0 && k < c.n && Math.abs(d) < 0.32;
    env.head.y = !on ? 1.6 : c.isLow(k) ? 1.6 + 0.16 * (1 - (d / 0.32) ** 2) : c.y - HEAD_TOP - 0.08;
    env.jumpFastT = on && c.isLow(k) ? 0.1 : 9;
  };
  it('de cuatro a seis pasadas, agachada y saltada alternas, y cada una cuenta', () => {
    for (let s = 1; s < 9; s++) {
      const env = mkEnv({}, s), c = mk('vanes', env, s / 8), n = c.n, r = run(c, env, dodge);
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(6);
      expect(r.out).toHaveLength(n);
      expect(r.out.every((o) => o.kind === 'pass')).toBe(true);
      const w = r.out.map((o) => o.say[0]);
      for (let i = 1; i < n; i++) expect(w[i]).not.toBe(w[i - 1]);
    }
  });
  it('cada brazo pasa justo por ti a su hora', () => {
    const env = mkEnv(), c = mk('vanes', env);
    c.phase = 'with';
    for (let k = 0; k < c.n; k++) {
      c.tw = c.first + k * c.step;
      const a = c.angle() + (k % 2 ? Math.PI : 0);
      expect(Math.cos(a)).toBeCloseTo(1);
    }
    // (antes de empezar y al acabar, de lado: ninguno sobre ti)
    c.tw = 0;
    expect(Math.abs(Math.cos(c.angle()))).toBeLessThan(0.01);
    c.tw = c.first + c.n * c.step;
    expect(Math.abs(Math.cos(c.angle()))).toBeLessThan(0.01);
  });
  it('el giro no da saltos', () => {
    const env = mkEnv(), c = mk('vanes', env);
    let last = c.angle(), v = 0;
    c.phase = 'with';
    for (c.tw = 0; c.tw < c.first + c.n * c.step - 0.01; c.tw += DT) {
      const a = c.angle();
      expect(a - last).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.abs((a - last) / DT - v)).toBeLessThan(0.6);
      v = (a - last) / DT;
      last = a;
    }
  });
  it('un golpe y se acaba (no seis)', () => {
    const env = mkEnv(), r = run(mk('vanes', env), env, () => {});
    expect(r.out.filter((o) => o.hurt)).toHaveLength(1);
    expect(r.out[r.out.length - 1].hurt).toBe(true);
  });
  it('estirarse no es saltar', () => {
    const env = mkEnv(), c = mk('vanes', env), r = run(c, env, (c, env) => {
      dodge(c, env);
      env.jumpFastT = 9;
    });
    expect(r.out[r.out.length - 1].say[0]).toContain('no te estires');
  });
  it('con música, cada pasada cae en un pulso', () => {
    for (const bpm of [84, 100, 120, 128, 150, 174]) {
      const P = 60 / bpm, env = mkEnv();
      env.beatP = P;
      const c = mk('vanes', env), hits: number[] = [];
      let t = 0;
      for (let i = 0; i < 72 * 40 && c.alive; i++) {
        t += DT;
        dodge(c, env);
        c.update(DT, env, true, {}, t / P);
        if (c.phase === 'with' && !hits.length) for (let k = 0; k < c.n; k++) hits.push(t - c.tw + c.first + k * c.step);
      }
      expect(c.step).toBeGreaterThanOrEqual(VANES.least);
      for (const h of hits) expect(Math.abs(h / P - Math.round(h / P)) * P).toBeLessThan(2 * DT);
    }
  });
  it('dos saltos seguidos, al menos a 1,1 s', () => {
    for (const bpm of [0, 90, 120, 128, 180]) expect(2 * vaneStep(VANES.step[1], bpm ? 60 / bpm : 0)).toBeGreaterThan(1.1);
  });
});

describe('en la cola', () => {
  it('lo de detrás no llega hasta que acaban', () => {
    for (const k of ['press', 'vanes'] as const) for (let s = 1; s < 7; s++) {
      const env = mkEnv({}, s), c = mk(k, env, s / 6), arrive = (10 - 0.9) / 2;
      let t = 0;
      while (!c.judged && t < 60) t += DT, c.update(DT, env, false);
      expect(c.wait + arrive).toBeGreaterThan(t + 0.3);
    }
  });
  it('sustituyen a los arcos sueltos y rectos, sin tocar lo demás', () => {
    const q: ArcSpec[] = Array.from({ length: 60 }, (_, i) => ({ kind: i % 5 ? 'single' : 'jump', drop: 0.3, tilt: 0, hp: 1, gap: 1 }));
    const out = standMix(q.map((o) => ({ ...o })), mkEnv(), 0.5, { roof: 0, leap: 0, screens: 0, slide: 0, slalom: 0, spring: 0.2, press: 0.2, vanes: 0.2 });
    expect(out).toHaveLength(q.length);
    expect(out.filter((o) => o.kind === 'jump')).toHaveLength(12);
    for (const k of ['spring', 'press', 'vanes']) expect(out.some((o) => o.kind === k)).toBe(true);
  });
});
