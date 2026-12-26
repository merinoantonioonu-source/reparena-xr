// Los robots que lanzan las armas de Arcos (src/modes/arcs/thrower-drop.ts): caen del cielo justo antes de lanzar, desenvainan, sueltan el
// arma exactamente cuando toca (también al compás de la música) y se van de un salto hasta perderse en el cielo.
import { describe, expect, it } from 'vitest';
import type { ArcsEnv } from '../../src/modes/arcs/env.js';
import { ArxState, arxBeatEta, arxBeatTick } from '../../src/modes/arcs/state.js';
import { DROP, DROP_LEAD, dropSide, ThrowerDrop, type DropPose } from '../../src/modes/arcs/thrower-drop.js';

const DT = 1 / 72;
interface Shot {
  t: number;
  st: string;
  y: number;
  rel: number;
  toss: number;
  ev: string;
  pose: DropPose;
}
/** El robot entero, llamado con `rel` s de tiempo (`late`: el arma se retrasa esos segundos cuando ya estaba a punto). */
function run(rel: number, late = 0): Shot[] {
  const D = new ThrowerDrop(), out: Shot[] = [];
  expect(D.call(rel)).toBe(true);
  let left = rel, added = false;
  for (let i = 1; i < 72 * 8 && D.busy; i++) {
    left -= DT;
    if (late && !added && left < 0.3) {
      left += late;
      added = true;
    }
    const ev = D.step(DT, left > -DT ? left : undefined);
    out.push({ t: i * DT, st: D.st, y: D.y, rel: D.rel, toss: D.toss, ev, pose: { ...D.pose({ fall: 0, toss: 0, crouch: 0, leap: 0 }) } });
  }
  return out;
}
const when = (S: Shot[], ev: string): number => S.find((s) => s.ev === ev)?.t ?? NaN;

describe('el robot que lanza el arma', () => {
  it('cae del cielo, desenvaina, lanza y se va de un salto, por ese orden y una sola vez', () => {
    const S = run(DROP_LEAD);
    expect(S.filter((s) => s.ev).map((s) => s.ev)).toEqual(['land', 'draw', 'throw', 'leap', 'gone']);
    expect(S[0].y).toBeGreaterThan(DROP.high - 1);
    // (llega al suelo justo antes de lanzar: ni un segundo esperando)
    expect(when(S, 'throw') - when(S, 'land')).toBeLessThan(1);
    expect(when(S, 'gone') - when(S, 'throw')).toBeLessThan(1.6);
  });
  it('la suelta cuando toca, justo en ese momento de su gesto', () => {
    for (const rel of [DROP_LEAD, 1.5, 1.25, DROP.fallMin + DROP.quick]) {
      const S = run(rel), i = S.findIndex((s) => s.ev === 'throw'), land = S.findIndex((s) => s.ev === 'land');
      expect(Math.abs(S[i].t - rel), `con ${rel} s`).toBeLessThan(DT * 1.5);
      expect(S[i].toss).toBeCloseTo(DROP.toss, 9);
      expect(S[i - 1].toss).toBeGreaterThan(DROP.toss * 0.94);
      expect(S[i].st).toBe('ground'); // (con prisa, cae más deprisa: pero cae)
      expect(S[i].y).toBe(0);
      // (el gesto, a su paso; con prisa, más deprisa, pero parejo: sin tirones)
      const step = S.slice(land + 1, i).map((s, k, L) => (k ? s.toss - L[k - 1].toss : 0)).slice(1), want = DROP.toss / (S[i].t - S[land].t);
      expect(want).toBeLessThan(1.7);
      for (const d of step) expect(Math.abs(d / DT - want)).toBeLessThan(0.08);
    }
  });
  it('dice lo que necesita como poco para soltarla: el arma no se la quita de las manos antes', () => {
    const D = new ThrowerDrop();
    expect(D.least).toBe(0);
    D.call(DROP_LEAD);
    expect(D.least).toBeCloseTo(DROP.fall + DROP.quick);
    let left = DROP_LEAD as number, last = D.least;
    while (D.rel > 0) {
      D.step(DT, (left -= DT));
      expect(D.least).toBeLessThanOrEqual(last + 1e-9);
      expect(D.least).toBeLessThanOrEqual(Math.max(0, D.rel) + 1e-6);
      last = D.least;
    }
    expect(D.least).toBe(0);
  });
  it('siempre baja al caer, no se hunde nunca y salta hasta perderse', () => {
    const S = run(DROP_LEAD);
    let last = DROP.high;
    for (const s of S.filter((x) => x.st === 'fall')) {
      expect(s.y).toBeLessThan(last);
      last = s.y;
    }
    for (const s of S) expect(s.y).toBeGreaterThanOrEqual(0);
    const up = S.filter((x) => x.st === 'leap');
    expect(up[up.length - 1].y).toBeGreaterThan(DROP.top * 0.95);
    for (let i = 1; i < up.length; i++) expect(up[i].y).toBeGreaterThan(up[i - 1].y);
  });
  it('si el arma se retrasa (el pulso siguiente), aguanta el gesto: el brazo no vuelve atrás', () => {
    const S = run(DROP_LEAD, 0.5);
    for (let i = 1; i < S.length; i++) expect(S[i].toss + 1e-9).toBeGreaterThanOrEqual(S[i].st === 'away' ? 0 : S[i - 1].toss);
    expect(when(S, 'throw')).toBeCloseTo(DROP_LEAD + 0.5, 1);
  });
  it('las posturas se reparten: nunca falta ni sobra', () => {
    for (const s of run(DROP_LEAD)) {
      const P = s.pose, sum = P.fall + P.toss + P.crouch + P.leap;
      for (const k in P) expect(P[k as keyof DropPose]).toBeGreaterThanOrEqual(0);
      expect(sum).toBeCloseTo(1);
      if (s.st === 'fall') expect(P.fall).toBe(1);
    }
  });
  it('su sombra crece según cae y se va con él', () => {
    const D = new ThrowerDrop();
    expect(D.shade).toBe(0);
    D.call(DROP_LEAD);
    expect(D.shade).toBeLessThan(0.05);
    let left = DROP_LEAD as number, last = 0;
    while (D.st === 'fall') {
      D.step(DT, (left -= DT));
      expect(D.shade).toBeGreaterThanOrEqual(last);
      last = D.shade;
    }
    expect(last).toBe(1);
  });
  it('ocupado, o sin tiempo ni con prisa, no se le llama', () => {
    const D = new ThrowerDrop();
    expect(D.call(0.7)).toBe(false);
    expect(D.call(1.2)).toBe(true);
    expect(D.call(1.2)).toBe(false);
    D.reset();
    expect(D.busy).toBe(false);
    expect(D.step(DT)).toBe('');
  });
  it('dos seguidos, uno a cada lado; sueltos, al azar', () => {
    expect(dropSide(1, 1, () => 0.9)).toBe(-1);
    expect(dropSide(-1, 1, () => 0.1)).toBe(1);
    expect([dropSide(1, 9, () => 0.1), dropSide(1, 9, () => 0.9), dropSide(0, 0, () => 0.9)]).toEqual([-1, 1, 1]);
  });
});

describe('a qué hora sale la siguiente', () => {
  const env = (beatP: number): ArcsEnv => ({ s: () => 0, dv: () => 0, rnd: () => 0.5, head: { x: 0, y: 1.6, z: 0.1 }, calibRef: 1.6, arenaDepth: 12.65, jumpFastT: 9, beatP, time: 0 });
  it('sin música, cuando se acaba la espera', () => {
    expect(arxBeatEta(1.3, env(0), 2, 0)).toBe(1.3);
    expect(arxBeatEta(-0.2, env(0), 2, 0)).toBe(0);
  });
  it('con música, justo cuando la partida la deja salir (en el pulso que toca)', () => {
    for (const bpm of [90, 128, 174]) for (const wait of [0.2, 1.1, 2.37]) {
      const P = 60 / bpm, E = env(P), st = new ArxState(), v = 2.3, start = 7.31;
      const said = arxBeatEta(wait, E, v, start);
      let t = 0;
      arxBeatTick(st, E, v, start);
      for (;;) {
        t += DT;
        if (arxBeatTick(st, E, v, start + t / P) && wait - t <= 0) break;
        // (y se sigue acertando según se acerca)
        expect(Math.abs(arxBeatEta(wait - t, E, v, start + t / P) + t - said), `${bpm} ${wait} ${t}`).toBeLessThan(1e-6);
      }
      expect(Math.abs(t - said), `${bpm} ${wait}`).toBeLessThan(DT * 1.01);
    }
  });
});
