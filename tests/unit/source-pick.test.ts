import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kindOf, PICK, SidePick, type Kind, type Spot } from '../../src/input/source-pick.js';
import { pickSources } from '../../src/input/sources.js';

// La mano o el mando de cada lado, lo diga el navegador como lo diga (pedido del usuario: «al entrar en Flow y coger los mandos, la app
// ha dejado de detectar que los he cogido»).

const pad4 = (n = 8, axes = 4): { buttons: { pressed: boolean; touched: boolean; value: number }[]; axes: number[] } => ({ buttons: Array.from({ length: n }, () => ({ pressed: false, touched: false, value: 0 })), axes: Array(axes).fill(0) as number[] });
const HAND = ['oculus-hand', 'generic-hand', 'generic-hand-select', 'generic-trigger'], TOUCH = ['meta-quest-touch-plus', 'oculus-touch-v3', 'oculus-touch', 'generic-trigger-squeeze-thumbstick'];

describe('qué es cada fuente', () => {
  it('una mano es una mano, con botones o sin ellos', () => {
    expect(kindOf({ handedness: 'left', profiles: HAND, hand: {} })).toBe('hand');
    expect(kindOf({ handedness: 'left', profiles: HAND, hand: {}, gamepad: pad4(10, 0) })).toBe('hand');
    expect(kindOf({ handedness: 'left', profiles: [], hand: {} })).toBe('hand');
  });
  it('un mando es un mando, también si trae los dedos', () => {
    expect(kindOf({ handedness: 'left', profiles: TOUCH, gamepad: pad4() })).toBe('pad');
    expect(kindOf({ handedness: 'left', profiles: TOUCH, hand: {}, gamepad: pad4() })).toBe('pad');
    // (uno nuevo, con un nombre que no se conoce)
    expect(kindOf({ handedness: 'left', profiles: ['meta-quest-otro'], hand: {}, gamepad: pad4() })).toBe('pad');
  });
});

/** Una partida con la mano y el mando a la vez, a 72 imágenes por segundo: `hand` y `pad`, dónde están a los t s (null: no se ven). */
function play(secs: number, hand: (t: number) => [number, number, number] | null, pad: (t: number) => [number, number, number] | null, o: { used?: (t: number) => boolean; says?: Kind | null; pick?: SidePick; t0?: number } = {}): { pick: SidePick; last: Kind | null; when: number; all: Set<Kind | null> } {
  const pick = o.pick ?? new SidePick(), dt = 1 / 72, all = new Set<Kind | null>();
  const spot = (p: [number, number, number] | null): Spot => (p ? { seen: true, x: p[0], y: p[1], z: p[2] } : { seen: false, x: 0, y: 0, z: 0 });
  let last: Kind | null = null, when = -1;
  for (let t = 0; t < secs; t += dt) {
    const k = pick.step(dt, spot(hand(t)), spot(pad(t)), o.used?.(t) ?? false, o.says === undefined ? 'hand' : o.says);
    if (k !== last) when = t;
    last = k;
    all.add(k);
  }
  return { pick, last, when, all };
}
const noise = (t: number, a = 0.001): number => a * Math.sin(t * 57) + a * 0.7 * Math.sin(t * 131);

describe('la mano y el mando a la vez', () => {
  it('el mando en la mesa no cuenta, por mucho que se mueva la mano', () => {
    const r = play(20, (t) => [0.3 * Math.sin(t * 3), 1.2 + 0.4 * Math.sin(t * 2), -0.3], (t) => [0.6 + noise(t), 0.75 + noise(t + 2), -0.4]);
    expect([...r.all]).toEqual(['hand']);
  });
  it('ni cuando la mano se pierde y el seguimiento del mando da un salto', () => {
    const r = play(20, (t) => (t % 4 < 2 ? [0.2, 0.9, 0] : null), (t) => [0.6 + (t > 7 ? 0.2 : 0) + (t > 9 ? -0.4 : 0) + noise(t), 0.75, -0.4]);
    expect([...r.all]).toEqual(['hand']);
  });
  it('al cogerlo, el mando: en menos de medio segundo', () => {
    // la mano va a por él (0,6 s) y se lo lleva
    const at = (t: number): [number, number, number] => [0.5, 0.8 + 0.4 * Math.min(1, Math.max(0, t - 1) / 0.6), -0.4];
    const r = play(3, (t) => (t < 1 ? [0.5 - 0.4 * (1 - t), 0.85, -0.3] : [at(t)[0], at(t)[1] + 0.03, at(t)[2] + 0.09]), at);
    expect(r.last).toBe('pad');
    expect(r.when).toBeGreaterThan(1);
    expect(r.when).toBeLessThan(1.5);
  });
  it('también si las gafas pierden la mano que lo lleva, o si no la llegan a ver', () => {
    const r = play(3, () => null, (t) => [0.3, 0.9 + 0.3 * Math.sin(Math.max(0, t - 1) * 3), -0.3 + noise(t)]);
    expect(r.last).toBe('pad');
    expect(r.when).toBeLessThan(1.5);
  });
  it('en la mano y quieto, sigue siendo el mando', () => {
    const a = play(2, (t) => [0.3, 1 + 0.2 * Math.sin(t * 4), -0.2], (t) => [0.3, 0.97 + 0.2 * Math.sin(t * 4), -0.29]);
    expect(a.last).toBe('pad');
    const b = play(30, (t) => [0.3 + noise(t), 1, -0.2], (t) => [0.3 + noise(t), 0.97, -0.29], { pick: a.pick });
    expect([...b.all]).toEqual(['pad']);
    // (y perdiéndolo un momento las cámaras, con el golpe detrás de la cabeza)
    const c = play(6, (t) => [0.3 + noise(t), 1, -0.2], (t) => (t % 2 < 1 ? null : [0.3, 0.97, -0.29]), { pick: a.pick });
    expect([...c.all]).toEqual(['pad']);
  });
  it('al dejarlo en la mesa y apartar la mano, la mano', () => {
    const a = play(2, (t) => [0.3, 1 + 0.2 * Math.sin(t * 4), -0.2], (t) => [0.3, 0.97 + 0.2 * Math.sin(t * 4), -0.29]);
    const b = play(4, (t) => [0.3 - 0.5 * Math.min(1, t), 1, -0.2], () => [0.3, 0.8, -0.3], { pick: a.pick });
    expect(b.last).toBe('hand');
    expect(b.when).toBeLessThan(1 + PICK.drop + 0.2);
  });
  it('tocar un botón con el mando en la mano, al momento', () => {
    const r = play(1.5, (t) => [0.3, 1, -0.2 + noise(t)], (t) => [0.3, 0.97 + (t > 1 ? 0.012 : 0), -0.29], { used: (t) => t > 1.02 });
    expect(r.last).toBe('pad');
    expect(r.when).toBeLessThan(1.1);
  });
  it('sin mano en la lista y el mando aparte: el de la mesa no cuenta; el que llevas, sí, y al dejarlo quieto se acaba', () => {
    const pick = new SidePick(), none: Spot = { seen: true, x: 0, y: 0, z: 0 }, dt = 1 / 72;
    const go = (secs: number, y: (t: number) => number): Set<Kind | null> => {
      const all = new Set<Kind | null>();
      for (let t = 0; t < secs; t += dt) all.add(pick.step(dt, null, { ...none, y: y(t) }, false, null));
      return all;
    };
    expect([...go(10, (t) => 0.75 + noise(t))]).toEqual([null]);
    go(1, (t) => 0.75 + 0.4 * t);
    expect(pick.kind).toBe('pad');
    // (en la mano, aunque la tengas casi quieta: el pulso la mueve un par de centímetros)
    expect([...go(20, (t) => 1.15 + 0.012 * Math.sin(t * 1.7))]).toEqual(['pad']);
    go(PICK.still + 4, (t) => 0.75 + noise(t));
    expect(pick.kind).toBeNull();
  });
  it('si el navegador dice que manda el mando, el mando; y si solo hay de uno, ese', () => {
    expect(play(1, () => [0, 1, 0], () => [1, 0.7, 0], { says: 'pad' }).last).toBe('pad');
    const p = new SidePick(), a: Spot = { seen: true, x: 0, y: 1, z: 0 };
    expect(p.step(0.01, a, null, false, 'hand')).toBe('hand');
    expect(p.step(0.01, null, a, false, 'pad')).toBe('pad');
    expect(p.step(0.01, null, null, false, null)).toBeNull();
  });
});

describe('enchufado a la entrada de IWSDK', () => {
  type Src = { handedness: string; profiles: string[]; hand: Map<string, string> | null; gamepad: ReturnType<typeof pad4> | null; gripSpace: string; targetRaySpace: string };
  const where = new Map<string, [number, number, number]>();
  let now = 0, got: { inputSources: Src[]; trackedSources: Src[] } = { inputSources: [], trackedSources: [] };
  const hand = (s: string): Src => ({ handedness: s, profiles: HAND, hand: new Map([['wrist', s + 'w'], ['middle-finger-tip', s + 't']]), gamepad: null, gripSpace: s + 'g', targetRaySpace: s + 'r' });
  const touch = (s: string, fingers = false): Src => ({ handedness: s, profiles: TOUCH, hand: fingers ? new Map([['wrist', s + 'w']]) : null, gamepad: pad4(), gripSpace: s + 'pg', targetRaySpace: s + 'pr' });
  const xr = (): { updateActiveInputSources: (s: unknown) => void } => ({
    updateActiveInputSources(v: unknown) {
      const l = v as typeof got;
      got = { inputSources: [...l.inputSources], trackedSources: [...l.trackedSources] };
    },
  });
  beforeEach(() => {
    now = 5000;
    where.clear();
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  const at = (sp: unknown, out: Spot): boolean => {
    const p = where.get(sp as string);
    if (!p) return false;
    [out.x, out.y, out.z] = p;
    return true;
  };
  /** Un rato con esas listas; la mano y el mando de cada lado, juntos y moviéndose (`held`) o el mando quieto lejos. */
  const run = (m: ReturnType<typeof xr>, s: { inputSources: Src[]; trackedSources?: Src[] }, held: boolean, secs = 1.5): void => {
    for (let t = 0; t < secs; t += 1 / 72) {
      now += 1000 / 72;
      for (const [i, d] of [[-1, 'left'], [1, 'right']] as const) {
        const y = 1.1 + 0.3 * Math.sin(now / 200);
        where.set(d + 'w', [i * 0.25, y, -0.3]);
        where.set(d + 't', [i * 0.25, y, -0.48]);
        where.set(d + 'pg', held ? [i * 0.25, y - 0.02, -0.38] : [i * 0.9, 0.7, -0.2]);
      }
      m.updateActiveInputSources(s);
    }
  };
  const what = (): string => got.inputSources.map((x) => `${x.handedness[0]}:${x.hand ? 'mano' : 'mando'}`).join(' ');

  it('los mandos en la lista de lo que no manda (trackedSources): los ve al cogerlos', () => {
    const m = xr(), L = hand('left'), R = hand('right'), l = touch('left'), r = touch('right');
    pickSources(m, at as never);
    run(m, { inputSources: [L, R], trackedSources: [L, R, l, r] }, false);
    expect(what()).toBe('l:mano r:mano');
    run(m, { inputSources: [L, R], trackedSources: [L, R, l, r] }, true);
    expect(what()).toBe('l:mando r:mando');
    expect(got.inputSources).toEqual([l, r]);
    expect(got.trackedSources).toEqual([L, R]);
    run(m, { inputSources: [L, R], trackedSources: [L, R, l, r] }, false);
    expect(what()).toBe('l:mano r:mano');
  });
  it('los dos en inputSources, con la mano al final', () => {
    const m = xr(), all = [touch('left'), touch('right'), hand('left'), hand('right')];
    pickSources(m, at as never);
    run(m, { inputSources: all }, true);
    expect(what()).toBe('l:mando r:mando');
  });
  it('un mando con los dedos dentro es un mando (y siempre el mismo objeto: si no, IWSDK lo vuelve a conectar en cada fotograma)', () => {
    const m = xr(), l = touch('left', true), r = touch('right', true);
    pickSources(m, at as never);
    run(m, { inputSources: [l, r] }, true, 0.1);
    expect(what()).toBe('l:mando r:mando');
    const a = got.inputSources[0];
    expect(a.gripSpace).toBe('leftpg');
    expect(a.gamepad).toBe(l.gamepad);
    run(m, { inputSources: [l, r] }, true, 0.1);
    expect(got.inputSources[0]).toBe(a);
  });
  it('una mano y un mando, cada uno el suyo', () => {
    const m = xr();
    pickSources(m, at as never);
    run(m, { inputSources: [hand('left'), touch('right')], trackedSources: [] }, true, 0.2);
    expect(what()).toBe('l:mano r:mando');
  });
  it('perder una mano desnuda un momento no la cambia por el mando de la mesa', () => {
    const m = xr(), L = hand('left'), R = hand('right'), l = touch('left'), r = touch('right');
    pickSources(m, at as never);
    run(m, { inputSources: [L, R], trackedSources: [l, r] }, false);
    run(m, { inputSources: [R], trackedSources: [l, r] }, false);
    expect(what()).toBe('r:mano');
    expect(got.trackedSources).toEqual([r]);
    // (y si lo que pasa es que lo has cogido, el mando)
    run(m, { inputSources: [R], trackedSources: [l, r] }, true, 0.8);
    expect(what()).toBe('l:mando r:mando');
  });
  it('lo de siempre: el navegador quita las manos y pone los mandos', () => {
    const m = xr();
    pickSources(m, at as never);
    run(m, { inputSources: [hand('left'), hand('right')] }, true, 0.2);
    expect(what()).toBe('l:mano r:mano');
    run(m, { inputSources: [touch('left'), touch('right')], trackedSources: [hand('left'), hand('right')] }, true, 0.05);
    expect(what()).toBe('l:mando r:mando');
  });
});
