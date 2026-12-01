// Flow con bastones (src/modes/flow/bat.ts): la coreografía al compás, el golpe con el bastón de cada mano, la diana fuerte
// y el triángulo.
import { describe, expect, it } from 'vitest';
import { BAT, batChart, BatRun, type BatNote, type BatPose } from '../../src/modes/flow/bat';

const DT = 1 / 72, B = { ref: 1.6, depth: 0.26 };
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const off = (): BatPose => ({ ok: false, bx: 0, by: 0, bz: 0, tx: 0, ty: 0, tz: 0 });
const note = (t: number, k: BatNote['k'], hand: 0 | 1, u = 0.4, y = 1.3, dx = 1, dy = 0): BatNote => ({ t, k, hand, u, y, tri: 'squat', dx, dy });
/** El bastón que barre de lado a la altura `y` y a `z` del plano del golpe, pasando por `u0` a `u1` en `secs`. */
const swing = (R: BatRun, hand: 0 | 1, t0: number, u0: number, u1: number, y: number, secs: number, head = { u: 0, y: B.ref }) => {
  const evs: string[] = [];
  const n = Math.max(2, Math.round(secs / DT));
  for (let i = 0; i <= n; i++) {
    // (el bastón, quieto en profundidad donde estará la diana —que pasa por el plano del golpe en t = 3— al cruzar u = 0,4)
    const tc = t0 + (secs * (0.4 - u0)) / (u1 - u0), t = t0 + i * DT, u = u0 + ((u1 - u0) * i) / n, z = BAT.hitZ + (3 - tc) * BAT.speed;
    const p: BatPose = { ok: true, bx: u, by: y - 0.35, bz: z, tx: u, ty: y + 0.3, tz: z };
    const E = R.step(t, DT, hand ? off() : p, hand ? p : off(), head.u, head.y, B);
    for (const e of E) evs.push(e.k);
  }
  return evs;
};

describe('Flow con bastones', () => {
  it('la coreografía: al compás, con las dos manos, alguna fuerte y algún triángulo; más densa con el rango', () => {
    const beat = 0.5, C = batChart(10, beat, 24, 2, B, rng(4));
    expect(C.length).toBeGreaterThan(24 * 1.5);
    // (sin agobiar: en los rangos bajos, como mucho dos golpes por compás y nunca dos de la misma mano a menos de un pulso)
    expect(C.filter((n) => n.k !== 'tri').length).toBeLessThanOrEqual(24 * 2 + 24);
    for (const n of C) if (n.k !== 'tri') expect(Math.hypot(n.dx, n.dy)).toBeCloseTo(1, 6);
    // (cada golpe, en un pulso o en medio)
    for (const n of C) expect(((n.t - 10) / (beat / 2)) % 1).toBeCloseTo(0, 6);
    expect(C.some((n) => n.hand === 0)).toBe(true);
    expect(C.some((n) => n.hand === 1)).toBe(true);
    expect(C.some((n) => n.k === 'power')).toBe(true);
    expect(C.some((n) => n.k === 'tri')).toBe(true);
    // (al alcance: ni pegadas al suelo ni por encima de la cabeza más de 30 cm)
    for (const n of C) {
      expect(n.y).toBeGreaterThan(0.5);
      expect(n.y).toBeLessThan(B.ref + 0.31);
      expect(Math.abs(n.u)).toBeLessThanOrEqual(0.95);
    }
    expect(batChart(10, beat, 24, 6, B, rng(4)).length).toBeGreaterThan(C.length);
  });
  it('salen antes y pasan por el plano del golpe justo en su pulso', () => {
    const R = new BatRun();
    R.load([note(5, 'orb', 1)]);
    R.step(5 - BAT.lead - 0.1, DT, off(), off(), 0, B.ref, B);
    expect(R.live.length).toBe(0);
    R.step(5 - BAT.lead + 0.01, DT, off(), off(), 0, B.ref, B);
    expect(R.live.length).toBe(1);
    R.step(5, DT, off(), off(), 0, B.ref, B);
    expect(R.live[0].z).toBeCloseTo(BAT.hitZ, 6);
  });
  it('un golpe con su bastón la rompe (más deprisa, más puntos); con el otro, no; apoyarlo, tampoco', () => {
    const fast = new BatRun(), slow = new BatRun(), wrong = new BatRun(), rest = new BatRun();
    for (const R of [fast, slow, wrong, rest]) R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(swing(fast, 1, 2.9, 0.1, 0.8, 1.3, 0.15)).toContain('hit');
    expect(swing(slow, 1, 2.75, 0.1, 0.8, 1.3, 0.45)).toContain('hit');
    expect(fast.score).toBeGreaterThan(slow.score);
    expect(swing(wrong, 0, 2.9, 0.1, 0.8, 1.3, 0.15)).not.toContain('hit');
    expect(swing(rest, 1, 2.9, 0.4, 0.42, 1.3, 0.2)).not.toContain('hit');
  });
  it('la diana fuerte: flojo, se agrieta y sigue; fuerte, se rompe', () => {
    const R = new BatRun();
    R.load([note(3, 'power', 1, 0.4, 1.3, -1, 0)]);
    const a = swing(R, 1, 2.8, 0.48, 0.32, 1.3, 0.1);
    expect(a).toContain('crack');
    expect(a).not.toContain('hit');
    const b = swing(R, 1, 2.95, 0.9, 0.1, 1.3, 0.1);
    expect(b).toContain('hit');
  });
  it('la que pasa sin golpear se pierde y rompe la racha', () => {
    const R = new BatRun();
    R.load([note(2, 'orb', 0), note(2.5, 'orb', 1)]);
    const evs: string[] = [];
    for (let t = 0; t < 4; t += DT) for (const e of R.step(t, DT, off(), off(), 0, B.ref, B)) evs.push(e.k);
    expect(evs.filter((k) => k === 'miss').length).toBe(2);
    expect(R.combo).toBe(0);
    expect(R.done).toBe(true);
  });
  it('el triángulo: agachado (o a su lado en el de zancada), pasa; de pie, no', () => {
    const run = (shape: BatNote['tri'], hu: number, hy: number): string[] => {
      const R = new BatRun(), evs: string[] = [];
      R.load([{ t: 2, k: 'tri', hand: 0, u: 0, y: 1.3, tri: shape, dx: 0, dy: 0 }]);
      for (let t = 0; t < 3; t += DT) for (const e of R.step(t, DT, off(), off(), hu, hy, B)) evs.push(e.k);
      return evs;
    };
    expect(run('squat', 0, B.ref - 0.2)).toContain('tri');
    expect(run('squat', 0, B.ref)).toContain('triMiss');
    expect(run('lungeR', 0.3, B.ref - 0.2)).toContain('tri');
    expect(run('lungeR', -0.3, B.ref - 0.2)).toContain('triMiss');
  });
  it('hacia la punta del capirote: hacia otro lado no la rompe (y lo dice una vez)', () => {
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3, -1, 0)]);
    const a = swing(R, 1, 2.9, 0.1, 0.8, 1.3, 0.15);
    expect(a).toContain('wrong');
    expect(a).not.toContain('hit');
    expect(a.filter((k) => k === 'wrong').length).toBe(1);
    const Q = new BatRun();
    Q.load([note(3, 'orb', 1, 0.4, 1.3, -1, 0)]);
    expect(swing(Q, 1, 2.9, 0.8, 0.1, 1.3, 0.15)).toContain('hit');
  });
});
