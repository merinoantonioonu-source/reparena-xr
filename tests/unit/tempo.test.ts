// El aro de la perfecta (src/exercise/tempo.ts): lo que enseña tiene que cumplirse. Si se pone dorado y subes, la repetición es perfecta; y
// si no lo es, el juego dice qué ha faltado.
import { describe, expect, it } from 'vitest';
import { holdK, lackText, PerfectRun, QUAKE_RUN, readTempo, tempo } from '../../src/exercise/tempo.js';
import { powLevel, VertDetector, type VertConfig, type VertEvent } from '../../src/exercise/vertical.js';

const PUSH: VertConfig = { req: 0.13, start: 0.05, back: 0.035, partial: 0.065, perfectDur: 1.2, power: true, powHold: 1.5, powHoldInc: 0.5, deepDrop: 0 };
const DT = 1 / 72, TOP = 0.62;
const ease = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));

/** Una repetición: baja `drop` m en `down` s, aguanta `hold` s y sube en `up` s. Devuelve lo que pasó y si el aro llegó a estar dorado. */
const rep = (drop: number, down: number, hold: number, up: number): { ev: VertEvent[]; ready: boolean; readyAt: number } => {
  const d = new VertDetector(), T = tempo(), ev: VertEvent[] = [];
  d.reset(TOP);
  let ready = false, readyAt = -1;
  for (let t = 0; t < 1 + down + hold + up + 0.6; t += DT) {
    const s = t - 1, y = TOP - drop * (s < down + hold ? ease(s / down) : 1 - ease((s - down - hold) / up));
    d.update(y, t, DT, 0.2, PUSH, ev);
    readTempo(d, PUSH, y, t, T);
    if (T.ready && !ready) readyAt = s;
    ready ||= T.ready;
  }
  return { ev, ready, readyAt };
};
const last = (ev: VertEvent[]): Extract<VertEvent, { type: 'rep' }> => ev.filter((e) => e.type === 'rep').at(-1) as Extract<VertEvent, { type: 'rep' }>;

describe('el aro de la perfecta', () => {
  it('dorado quiere decir perfecta: si se enciende, subiendo sale perfecta, aunque subas con ganas', () => {
    let gold = 0;
    for (const drop of [0.15, 0.161, 0.18, 0.24]) for (const down of [0.5, 0.7, 0.9, 1.2]) for (const hold of [0, 0.2, 0.5]) for (const up of [0.4, 0.55, 0.8, 1.2]) {
      const r = rep(drop, down, hold, up), e = last(r.ev);
      if (!r.ready) continue;
      gold++;
      expect(e.perfect, `${drop} ${down} ${hold} ${up}`).toBe(true);
    }
    expect(gold).toBeGreaterThan(40);
  });

  it('y bajando con control y parando un pelín abajo se enciende antes de subir', () => {
    const r = rep(0.18, 0.95, 0.45, 0.7);
    expect(r.ready).toBe(true);
    expect(r.readyAt).toBeLessThan(1.4);
    expect(last(r.ev).lack).toEqual({ cm: 0, s: 0 });
  });

  it('dice lo que ha faltado: los centímetros o la prisa, una cosa cada vez', () => {
    const short = last(rep(0.142, 0.9, 0.2, 0.8).ev), quick = last(rep(0.2, 0.35, 0, 0.35).ev), both = last(rep(0.136, 0.35, 0, 0.35).ev);
    expect(short.perfect || quick.perfect || both.perfect).toBe(false);
    expect(lackText(short.lack)).toBe('2 cm más y perfecta');
    expect(lackText(quick.lack)).toBe('Un poco más despacio');
    expect(lackText(both.lack)).toBe('');
    expect(lackText({ cm: 0.4, s: 0 })).toBe('1 cm más y perfecta');
    expect(lackText({ cm: 3, s: 0 })).toBe('3 cm más y perfecta');
    expect(lackText({ cm: 0, s: 0 })).toBe('');
    expect(lackText(undefined)).toBe('');
  });

  it('abajo, lo que falta para la carga siguiente casa con la carga de verdad', () => {
    let was = 1;
    for (let h = 0; h < 7.5; h += 0.01) {
      const p = powLevel(h, 1.5, 0.5), k = holdK(h, 1.5, 0.5);
      if (p > was && p < 4) expect(k).toBeLessThan(0.02); // (al subir de nivel, el aro vuelve a empezar)
      if (p === 4) expect(k).toBe(1);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
      was = p;
    }
  });

  it('tres perfectas seguidas arman el terremoto; una floja, antes, las borra; armado, espera a que bajes', () => {
    const R = new PerfectRun();
    expect([R.rep(true), R.rep(true), R.rep(false), R.n]).toEqual([false, false, false, 0]);
    expect(R.fire()).toBe(false);
    for (let i = 1; i < QUAKE_RUN; i++) expect(R.rep(true)).toBe(false);
    expect(R.rep(true)).toBe(true);
    expect(R.rep(false)).toBe(false);
    expect(R.armed).toBe(true);
    expect(R.fire()).toBe(true);
    expect([R.n, R.armed, R.fire()]).toEqual([0, false, false]);
    R.need = 2 * QUAKE_RUN; // (la plancha con un brazo, el doble)
    for (let i = 1; i < 2 * QUAKE_RUN; i++) expect(R.rep(true)).toBe(false);
    expect(R.rep(true)).toBe(true);
  });
});
