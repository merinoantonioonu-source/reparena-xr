// Más vida para los abdominales (src/modes/arcs/abs-plus.ts): el ritmo con la racha, el jefe, los bichos, la serpiente, los
// meteoritos, el escudo y el remo, cada uno con la cabeza (y las manos) donde hay que llevarlas y donde no.
import { describe, expect, it } from 'vitest';
import { AbsBody, buildAbsWave, type AbsHands, type AbsOutcome } from '../../src/modes/arcs/abs';
import { ABOSS, ABSX, AbsBoss, AbsBugs, AbsMeteor, AbsRow, AbsShield, AbsSnake, absTempo, absTier, SITCAL, SitCal, SitUps, type AbsChallenge } from '../../src/modes/arcs/abs-plus';
import { BANK_MAX, BANK_MIN, bankX, RIVER } from '../../src/modes/arcs/river-bank';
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
  it('de tumbado a sentado, uno; rápido si sube entero en menos de 1,7 s; quedarse arriba no cuenta otro', () => {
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

describe('abdominales: el asistente de lo que subes', () => {
  /** Sube de tumbado (0,15) a `top` en 0,8 s, aguanta `hold` s y vuelve a tumbarse. */
  const situp = (C: SitCal, top: number, hold: number): void => {
    for (let t = 0; t < 0.8; t += DT) C.step(DT, 0.15 + (top - 0.15) * (t / 0.8));
    for (let t = 0; t < hold; t += DT) C.step(DT, top);
    for (let t = 0; t < 0.8; t += DT) C.step(DT, top - (top - 0.15) * (t / 0.8));
    for (let t = 0; t < 0.5; t += DT) C.step(DT, 0.15);
  };
  it('incorporarse del todo y aguantar, dos veces: lo que subes es la media de lo más alto', () => {
    const C = new SitCal();
    C.begin(0.15);
    situp(C, 0.5, 1);
    expect(C.n).toBe(1);
    expect(C.st).toBe('up');
    situp(C, 0.56, 1);
    expect(C.st).toBe('done');
    expect(C.rise).toBeCloseTo(0.38, 2);
  });
  it('un amago (subir poco o sin aguantar) no cuenta; si no se hace, acaba solo sin medida', () => {
    const C = new SitCal();
    C.begin(0.15);
    situp(C, 0.25, 1); // (10 cm: un amago)
    situp(C, 0.6, 0.2); // (sin aguantar arriba)
    expect(C.n).toBe(0);
    for (let t = 0; t < SITCAL.max + 1; t += DT) C.step(DT, 0.15);
    expect(C.st).toBe('done');
    expect(Number.isNaN(C.rise)).toBe(true);
  });
  it('con lo medido, el tronco de la ola queda a tu alcance (subiendo poco, 25 cm)', () => {
    const B = new AbsBody();
    B.reset(0.15, 0.25);
    expect(B.sit).toBeCloseTo(0.4, 5);
  });
});

describe('abdominales: el río y sus orillas', () => {
  it('las orillas, irregulares, cada lado la suya y sin costuras al repetirse el trozo', () => {
    let lo = 9, hi = 0, diff = 0;
    for (let z = 0; z < RIVER.tile; z += 0.5) {
      for (const sd of [-1, 1]) {
        const x = bankX(z, sd);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
        expect(bankX(z + RIVER.tile, sd)).toBeCloseTo(x, 6);
        expect(bankX(z - 2 * RIVER.tile, sd)).toBeCloseTo(x, 6);
      }
      diff = Math.max(diff, Math.abs(bankX(z, 1) - bankX(z, -1)));
    }
    expect(hi - lo).toBeGreaterThan(1.5); // (nada de líneas rectas)
    expect(diff).toBeGreaterThan(0.5); // (no son un espejo)
    expect(lo).toBeGreaterThanOrEqual(BANK_MIN - 1e-9);
    expect(hi).toBeLessThanOrEqual(BANK_MAX + 1e-9);
    expect(BANK_MIN).toBeGreaterThan(2.5); // (siempre cabe la balsa con agua a los lados)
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
  it('de frente y a tu derecha, separados: el panel de indicaciones, a la izquierda, no tapa a ninguno', () => {
    for (const n of [2, 3]) {
      const G = new AbsBugs(n, body(), env(), rnd), P = G.bugs;
      for (const b of P) expect(b.x).toBeGreaterThan(0.1);
      for (const a of P) for (const b of P) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `${n}`).toBeGreaterThan(0.6);
      // (ni tan a un lado que haya que girar la cabeza)
      for (const b of P) expect(Math.atan2(b.x, -b.z)).toBeLessThan(0.5);
    }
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
    const E = { x: 0, y: B.y(0.4), strike: false, rep: false, playing: true }; // (a media altura: ni por debajo de la alta ni por encima de la baja)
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
