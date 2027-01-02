// Tu progreso (src/core/career.ts): la curva de niveles, los títulos, la meta del día con su cofre, los colores, lo guardado
// por versiones viejas y que lo ganado sin enseñar no se guarde.
import { describe, expect, it } from 'vitest';
import { CAREER_KEY, CHEST_XP, Career, lvlNeed, titleOf, type CareerEnv, type LiveStats, type RunInfo } from '../../src/core/career.js';
import { DAY_MS, noonOf, type HistRow } from '../../src/core/days.js';
import { HIST_KEY } from '../../src/core/run.js';

function world(saved: Record<string, unknown> = {}, opts: Partial<CareerEnv> = {}) {
  const m: Record<string, string> = {};
  for (const k in saved) m[k] = JSON.stringify(saved[k]);
  const clock = { t: noonOf(new Date(2026, 10, 11).getTime()) };
  const trophies: string[] = [];
  const env: CareerEnv = {
    store: <T>(k: string, v?: T): T | null => {
      if (v === undefined) return k in m ? (JSON.parse(m[k]) as T) : null;
      m[k] = JSON.stringify(v);
      return null;
    },
    now: () => clock.t,
    goalMin: () => 10,
    kg: () => 70,
    trophy: (t) => trophies.push(t),
    cheer: () => {},
    ...opts,
  };
  return { m, clock, trophies, env, saved: () => JSON.parse(m[CAREER_KEY]) };
}
const round = (o: Partial<RunInfo> = {}): RunInfo => ({ reps: 0, perfect: 0, win: false, taken: 1, falls: 0, hang: false, ...o });
const row = (date: number, o: Partial<HistRow> = {}): HistRow => ({ ex: 'squat', mode: 'combat', reps: 10, perfect: 5, time: 300, date, ...o });

describe('la carrera', () => {
  it('los niveles piden cada vez un poco más y los títulos cambian a su nivel', () => {
    const { env } = world();
    const c = new Career(env);
    expect(lvlNeed(1)).toBe(100);
    expect(lvlNeed(2)).toBe(120);
    expect(c.lvlOf(0)).toEqual({ n: 1, into: 0, need: 100 });
    expect(c.lvlOf(99)).toEqual({ n: 1, into: 99, need: 100 });
    expect(c.lvlOf(100)).toEqual({ n: 2, into: 0, need: 120 });
    expect(c.lvlOf(230)).toEqual({ n: 3, into: 10, need: 140 });
    expect(c.lvlOf(1e9).n).toBe(99);
    expect([1, 2, 3, 5, 6, 10, 20, 49, 50, 99].map(titleOf)).toEqual(['Novato', 'Novato', 'Aprendiz', 'Aprendiz', 'Luchador', 'Guerrero', 'Campeón', 'Titán', 'Leyenda', 'Leyenda']);
  });

  it('los récords que caen a la vez, en un solo cartel; y nada de «3 repeticiones · antes, 2»', () => {
    const said: string[] = [];
    const { env, clock } = world({}, { trophy: (t, sub) => said.push(`${t} ${sub}`) });
    env.store(HIST_KEY, [row(clock.t - 864e5, { reps: 2, perfect: 1, score: 200, combo: 2, time: 20 })]);
    const c = new Career(env), live = (reps: number): LiveStats => ({ run: 1, playing: true, session: false, exercise: 'squat', mode: 'combat', toFail: false, reps, hold: 0, time: reps * 3, score: reps * 110, bestCombo: reps, perfect: reps, dist: 0 });
    for (let n = 1; n < 10; n++) c.recLive(live(n));
    expect(said).toEqual([]);
    c.recLive(live(10));
    expect(said).toEqual(['¡4 RÉCORDS A LA VEZ! 10 repeticiones, 1.100 puntos, combo ×10 y 10 perfectas']);
    for (let n = 11; n < 40; n++) c.recLive(live(n));
    expect(said).toHaveLength(1); // (una vez por ronda)
    // con una marca de verdad, en cuanto se bate cada una
    said.length = 0;
    env.store(HIST_KEY, [row(clock.t - 864e5, { reps: 50, perfect: 30, score: 9e9, combo: 99, time: 200 })]);
    for (let n = 1; n < 60; n++) c.recLive({ ...live(n), run: 2 });
    expect(said).toEqual(['¡RÉCORD DE PERFECTAS! 31 perfectas · antes, 30 perfectas', '¡RÉCORD DE REPETICIONES! 51 repeticiones · antes, 50 repeticiones']);
  });

  it('si tu récord de puntos es tu marca en esta misma ronda, lo celebra su carrera: no sale dos veces', () => {
    const said: string[] = [];
    const { env, clock } = world({}, { trophy: (t, sub) => said.push(`${t} ${sub}`) });
    env.store(HIST_KEY, [row(clock.t - 864e5, { reps: 500, perfect: 300, score: 5000, combo: 99, time: 200 })]);
    const c = new Career(env), live = (run: number, score: number, mark: number): LiveStats => ({ run, playing: true, session: false, exercise: 'squat', mode: 'combat', toFail: false, reps: 1, hold: 0, time: 3, score, bestCombo: 1, perfect: 1, dist: 0, mark });
    c.recLive(live(1, 100, 5000));
    c.recLive(live(1, 6000, 5000));
    expect(said).toEqual([]);
    // (con otra marca, más baja —otro rango u otras oleadas—, el récord de siempre sigue siendo otra cosa)
    c.recLive(live(2, 100, 3000));
    c.recLive(live(2, 6000, 3000));
    expect(said).toEqual(['¡RÉCORD DE PUNTOS! 6.000 puntos · antes, 5.000 puntos']);
  });

  it('la primera vez cuenta todo tu historial', () => {
    const { env, saved } = world({ [HIST_KEY]: [row(1, { reps: 30, perfect: 10, win: true }), row(2, { ex: 'hang', reps: 41 })] });
    new Career(env);
    expect(saved()).toMatchObject({ xp: 30 + 10 + 20 + 21, seeded: true });
  });

  it('la meta del día da un cofre, uno al día, y dentro un color nuevo ya puesto', () => {
    const { env, clock, saved } = world({ [CAREER_KEY]: { seeded: true, cols: true } }); // (la meta, 10 min)
    const c = new Career(env), play = (time: number) => { env.store(HIST_KEY, [...(env.store<HistRow[]>(HIST_KEY) ?? []), row(clock.t, { time })]); c.run(round({ reps: 5 }), null); };
    expect(c.chest()).toMatchObject({ state: 'wait', left: 10, mins: 0, goal: 10 });
    expect(c.chestOpen()).toBeNull();
    play(299);
    expect(c.chest()).toMatchObject({ state: 'wait', left: 6, mins: 4 });
    expect(c.take()!.notes).toEqual([]);
    play(301);
    expect(c.chest()).toMatchObject({ state: 'ready', left: 0, mins: 10, k: 1 });
    expect(c.take()!.notes[0][0]).toBe('¡Meta del día! Tu cofre te espera');
    expect(c.chestOpen()).toMatchObject({ look: 'hands', label: 'Manos: Rosa', hex: 0xff4fa3 });
    expect(c.lookHex('hands')).toBe(0xff4fa3);
    expect(c.chest().state).toBe('open');
    expect(c.chestOpen()).toBeNull();
    play(900); // (más minutos el mismo día: ya no hay otro)
    expect(c.chest().state).toBe('open');
    // al día siguiente, otra vez
    clock.t += DAY_MS;
    expect(c.chest()).toMatchObject({ state: 'wait', left: 10 });
    play(600);
    clock.t += DAY_MS; // (sin abrirlo: no se pierde)
    expect(c.chest().state).toBe('ready');
    expect(c.chestOpen()).toMatchObject({ look: 'bolt', label: 'Rayo: Plasma' });
    expect(c.chest().state).toBe('wait');
    expect(saved().own).toEqual(['hands:pink', 'bolt:white']);
  });

  it('hay ocho colores; con todos, el cofre da experiencia', () => {
    const { env, clock, trophies } = world({ [CAREER_KEY]: { seeded: true, cols: true } });
    const c = new Career(env), got: string[] = [];
    for (let i = 0; i < 10; i++) {
      env.store(HIST_KEY, [row(clock.t, { time: 600 })]);
      const xp = c.cr.xp, P = c.chestOpen()!;
      got.push(P.label);
      expect(c.cr.xp - xp).toBe(i < 8 ? 0 : CHEST_XP);
      clock.t += DAY_MS;
    }
    expect(new Set(got.slice(0, 8)).size).toBe(8);
    expect(c.lockedLooks()).toEqual([]);
    expect(got[9]).toBe('+100 de experiencia');
    expect(trophies).toEqual(['¡NIVEL 2!']);
  });

  it('al bajar la meta, el cofre ya está; al subirla después de abrirlo, no vuelve a pedirse', () => {
    let goal = 30;
    const { env, clock } = world({ [CAREER_KEY]: { seeded: true, cols: true } }, { goalMin: () => goal });
    env.store(HIST_KEY, [row(clock.t, { time: 900 })]);
    const c = new Career(env);
    expect(c.chest()).toMatchObject({ state: 'wait', left: 15 });
    goal = 15;
    expect(c.chest().state).toBe('ready');
    expect(c.chestOpen()).not.toBeNull();
    goal = 60;
    expect(c.chest().state).toBe('open');
  });

  it('los colores que ya tenías por tu nivel siguen siendo tuyos', () => {
    const { env, saved } = world({ [CAREER_KEY]: { seeded: true, xp: 1000, own: ['bolt:violet'], equip: { hands: 'pink' }, shield: 2, mis: { day: 'x', list: [] }, camp: { 'combat:squat': { at: 4, stars: { 1: 3 } } } } }); // nivel 7
    const c = new Career(env);
    expect(c.lvlOf().n).toBe(7);
    expect(saved().own.sort()).toEqual(['bolt:violet', 'bolt:white', 'hands:pink']);
    expect(c.lookHex('hands')).toBe(0xff4fa3);
    expect(saved().camp['combat:squat'].at).toBe(4); // (lo de la campaña, guardado, y lo que ya no se usa también)
    expect(saved().mis).toEqual({ day: 'x', list: [] });
    expect(c.lookOwn('hands', 'gold')).toBe(false);
  });

  it('lo guardado por una versión vieja (sin campos nuevos o roto) se carga bien', () => {
    for (const old of [{ xp: 250 }, { xp: '12', shield: 9, own: 'x', equip: [1], camp: null, mis: { day: 'x' }, box: { n: 'x', day: 3 } }, 'roto', null]) {
      const { env } = world({ [CAREER_KEY]: old });
      const c = new Career(env);
      expect(c.chest().state).toBe('wait');
      expect(Array.isArray(c.cr.own) && Array.isArray(c.cr.frozen)).toBe(true);
      expect(c.cr.camp).toEqual({});
      expect(c.lookHex('hands')).toBe(0x3cf0c6);
    }
  });

  it('al guardar no va lo ganado sin enseñar', () => {
    const { env, saved } = world({ [CAREER_KEY]: { seeded: true } });
    const c = new Career(env);
    c.run(round({ reps: 50, perfect: 10, win: true }), null);
    expect(c.cr.gain?.xp).toBeGreaterThanOrEqual(80);
    expect('gain' in saved()).toBe(false);
    expect(c.take()).not.toBeNull();
    expect(c.take()).toBeNull();
  });

  it('la campaña: estrellas y el nivel siguiente', () => {
    const { env } = world({ [CAREER_KEY]: { seeded: true } });
    const c = new Career(env);
    const id = c.campId('combat', 'squat');
    expect(c.campResult({ id, lv: 1 }, round({ reps: 20, perfect: 16, win: true, taken: 0 }))).toEqual({ lv: 1, stars: 3, prev: 0, newStars: 3, next: 2 });
    expect(c.campOf(id)).toEqual({ at: 2, stars: { 1: 3 } });
    expect(c.campResult({ id, lv: 1 }, round({ reps: 20, perfect: 1, win: true }))).toMatchObject({ stars: 1, prev: 3, newStars: 0 });
    expect(c.campStars(id)).toBe(3);
    expect(c.campLv(10)).toEqual({ r: 1, k: 4, rank: 'soldado', name: 'Bosque del eco', env: 'nature', waves: 5, boss: true });
  });
});
