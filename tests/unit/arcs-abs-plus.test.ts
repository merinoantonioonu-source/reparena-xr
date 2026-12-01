// Más vida para los abdominales (src/modes/arcs/abs-plus.ts): el ritmo con la racha, el jefe, los bichos, la serpiente, los
// meteoritos, el escudo y el remo, cada uno con la cabeza (y las manos) donde hay que llevarlas y donde no.
import { describe, expect, it } from 'vitest';
import { AbsBody, buildAbsWave, type AbsHands, type AbsOutcome } from '../../src/modes/arcs/abs';
import { ABOSS, ABSX, AbsBoss, AbsBugs, AbsMeteor, AbsRow, AbsShield, AbsSnake, absTempo, absTier, SitUps, type AbsChallenge } from '../../src/modes/arcs/abs-plus';
import type { ArcsEnv } from '../../src/modes/arcs/env';

const DT = 1 / 72;
const env = (): ArcsEnv => ({ s: () => 0, dv: () => 0, rnd: Math.random, head: { x: 0, y: 0.15, z: 0 }, calibRef: 0.15, arenaDepth: 11, jumpFastT: 9, beatP: 0, time: 0 });
const noHands = (): AbsHands => ({ l: { ok: false, x: 0, y: 0, z: 0 }, r: { ok: false, x: 0, y: 0, z: 0 } });
const body = (): AbsBody => {
  const B = new AbsBody();
  B.reset(0.15, 0.6); // (tumbado, los ojos a 15 cm; sentado, a 75)
  return B;
};
let seed = 11;
const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Lleva un reto hasta que se juzga, con lo que diga `at` en cada momento. */
function run(c: AbsChallenge, E: ArcsEnv, at: (t: number, E: ArcsEnv, H: AbsHands, c: AbsChallenge) => void, B = body(), Hn = noHands()): AbsOutcome | null {
  for (let t = 0; t < 40; t += DT) {
    at(t, E, Hn, c);
    const o = c.update(DT, E, B, Hn, true);
    if (o) return o;
  }
  return null;
}

describe('abdominales: contados', () => {
  it('de tumbado a sentado, uno; rápido si tarda menos de 0,8 s; quedarse arriba no cuenta otro', () => {
    const S = new SitUps();
    let n = 0, fast = 0;
    const go = (secs: number, f0: number, f1: number): void => {
      for (let t = 0; t < secs; t += DT) {
        S.step(DT, f0 + (f1 - f0) * Math.min(1, t / secs));
        if (S.up) n++;
        if (S.fast) fast++;
      }
    };
    go(0.5, 0, 1); // (rápido)
    go(1, 1, 1);
    go(0.6, 1, 0);
    go(2, 0, 1); // (lento)
    expect(n).toBe(2);
    expect(fast).toBe(1);
  });
});

describe('abdominales: el ritmo con la racha', () => {
  it('cada cinco seguidos, un tramo más (hasta cuatro): menos hueco y algo más deprisa', () => {
    expect(absTier(0)).toBe(0);
    expect(absTier(9)).toBe(1);
    expect(absTier(80)).toBe(ABSX.tiers);
    expect(absTempo(4).gap).toBeLessThan(absTempo(0).gap);
    expect(absTempo(4).speed).toBeGreaterThan(1);
  });
});

describe('abdominales: la serpiente de orbes', () => {
  it('siguiéndola con la cabeza, entera (perfecta); quieto tumbado, se rompe la racha sin quitar vida', () => {
    const B = body(), E = env(), S = new AbsSnake(1, B, E, 3, rnd);
    const follow = run(S, E, (_t, E2, _H, c) => {
      const s = c as AbsSnake, i = s.done.findIndex((d) => !d);
      if (i >= 0) {
        E2.head.x = s.px[i];
        E2.head.y = s.py[i];
      }
    }, B);
    expect(follow).toMatchObject({ kind: 'pass', perfect: true, rep: true });
    const E3 = env(), S2 = new AbsSnake(1, B, E3, 3, rnd);
    S2.py.fill(B.y(0.6)); // (toda a media altura: tumbado no se coge ninguna)
    expect(run(S2, E3, () => {})).toMatchObject({ kind: 'lane', miss: true, hurt: false });
  });
});

describe('abdominales: los meteoritos', () => {
  it('cae donde tenías la cara: rodando la cabeza al otro lado, esquivado; quieto, te da', () => {
    const E = env(), M = new AbsMeteor(1, E);
    expect(run(M, E, () => {})).toMatchObject({ kind: 'hurt', hurt: true, say: ['¡Rueda la cabeza a la izquierda!', '#ff3b5c', 1.3, true] });
    const E2 = env(), M2 = new AbsMeteor(1, E2);
    expect(run(M2, E2, (t, E3) => {
      if (t > 1.2) E3.head.x = -0.2;
    })).toMatchObject({ kind: 'pass', rep: true });
  });
});

describe('abdominales: el escudo', () => {
  it('medio tumbado y con los brazos delante de la cara, las tres paradas; tumbado o con los brazos abajo, te da', () => {
    const B = body(), E = env();
    const mid = B.y(0.5);
    const up = (_t: number, E2: ArcsEnv, H: AbsHands): void => {
      E2.head.y = mid;
      Object.assign(H.l, { ok: true, x: -0.1, y: mid + 0.1, z: -0.4 });
      Object.assign(H.r, { ok: true, x: 0.1, y: mid + 0.1, z: -0.4 });
    };
    expect(run(new AbsShield(E), E, up, B)).toMatchObject({ kind: 'pass', perfect: true, rep: true });
    const E2 = env();
    expect(run(new AbsShield(E2), E2, () => {}, B)?.say?.[0]).toBe('¡Incorpórate a media altura!');
    const E3 = env();
    expect(run(new AbsShield(E3), E3, (_t, E4, H) => {
      E4.head.y = mid;
      Object.assign(H.r, { ok: true, x: 0.3, y: 0.1, z: 0 }); // (la mano, en el suelo)
    }, B)?.say?.[0]).toBe('¡Brazos arriba, delante de la cara!');
  });
});

describe('abdominales: los bichos', () => {
  it('derribados todos a tiempo, una repetición; si no, el primero que muerde quita una vida', () => {
    const B = body(), E = env(), G = new AbsBugs(2, B, E, rnd);
    expect(run(G, E, (t, _E, _H, c) => {
      if (t > 3) for (let i = 0; i < 2; i++) (c as AbsBugs).shoot(i, 1);
    }, B)).toMatchObject({ kind: 'pass', rep: true });
    const E2 = env(), G2 = new AbsBugs(3, B, E2, rnd);
    let bites = 0;
    const o = run(G2, E2, (_t, _E, _H, c) => {
      bites += (c as AbsBugs).ev.filter((e) => e.t === 'bite').length;
    }, B);
    expect(o).toMatchObject({ kind: 'hurt', hurt: true });
    expect(bites).toBeGreaterThan(0);
  });
});

describe('abdominales: el remo', () => {
  it('cada palada empuja (la rápida, más); sin remar, vuelve despacio a la corriente', () => {
    const R = new AbsRow();
    expect(R.v).toBe(ABSX.rowMin);
    R.step(DT, true, false);
    const a = R.v;
    R.step(DT, true, true);
    expect(R.v - a).toBeGreaterThan(a - ABSX.rowMin);
    for (let i = 0; i < 30; i++) R.step(DT, true, true);
    expect(R.v).toBeLessThanOrEqual(ABSX.rowMax);
    for (let t = 0; t < 20; t += DT) R.step(DT, false, false);
    expect(R.v).toBeCloseTo(ABSX.rowMin, 2);
  });
});

describe('abdominales: el jefe del final de la oleada', () => {
  it('alta, baja y a un lado; esquivadas bien, se marea; un abdominal explosivo le da; a los golpes que aguanta, derrotado', () => {
    const B = body(), J = new AbsBoss(rnd), evs: string[] = [];
    J.start(2);
    const E = { x: 0, y: B.lie, strike: false, rep: false, playing: true };
    for (let t = 0; t < 80 && J.on; t += DT) {
      // (esquiva lo que venga: tumbado a la alta, sentado a la baja, al otro lado a la de un lado)
      if (J.st === 'wind' || J.st === 'fly') {
        E.y = J.shot === 'low' ? B.sit : B.lie;
        E.x = J.shot === 'side' ? -J.side * 0.25 : 0;
      }
      E.strike = J.st === 'dizzy' && J.t > 0.5;
      J.step(DT, E, B);
      for (const e of J.ev.splice(0)) evs.push(e.t);
    }
    expect(J.st).toBe('down');
    expect(evs.filter((e) => e === 'burn')).toHaveLength(0);
    expect(evs.filter((e) => e === 'dodge')).toHaveLength(ABOSS.throws * 2);
    expect(evs).toContain('dizzy');
    expect(evs.filter((e) => e === 'hit')).toHaveLength(1);
  });
  it('si no te apartas, te da (y dice cómo); si no le das mareado, se recupera y, tras dos, vale cualquier abdominal', () => {
    const B = body(), J = new AbsBoss(rnd), says: string[] = [];
    J.start(1);
    const E = { x: 0, y: B.y(0.5), strike: false, rep: false, playing: true };
    let recov = 0;
    for (let t = 0; t < 120 && J.on; t += DT) {
      E.rep = recov >= 2 && J.st === 'dizzy';
      J.step(DT, E, B);
      for (const e of J.ev.splice(0)) {
        if (e.t === 'burn') says.push(e.say);
        if (e.t === 'recover') recov++;
      }
    }
    expect(says).toContain('¡Túmbate!');
    expect(says).toContain('¡Incorpórate!');
    expect(recov).toBe(2);
    expect(J.st).toBe('down');
  });
});

describe('abdominales: la oleada con los retos nuevos', () => {
  it('salen los cuatro (y sin ellos, la cola de siempre: la misma con la misma semilla)', () => {
    let s = 5;
    const r1 = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    const q = buildAbsWave(300, 0.5, r1, { snake: 0.1, meteor: 0.1, shield: 0.1, bugs: 0.1 });
    for (const k of ['snake', 'meteor', 'shield', 'bugs']) expect(q.some((x) => x.kind === k)).toBe(true);
    expect(q[0].kind).toBe('wave');
    s = 5;
    const a = buildAbsWave(50, 0.5, r1);
    s = 5;
    const b = buildAbsWave(50, 0.5, r1, {});
    expect(a).toEqual(b);
  });
});
