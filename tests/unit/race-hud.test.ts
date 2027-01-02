// La carrera contra tu marca en la partida (src/combat/race-hud.ts): lo que dice y cuándo. Lo que la partida celebra o pide en ese
// momento va antes; superar la marca se dice al instante.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/audio/sound.js', () => ({ SND: { lead: () => said.push('♪ delante'), nearMark: () => said.push('♪ cerca') } }));
vi.mock('../../src/input/hand-system.js', () => ({ haptic: () => undefined }));
const said: string[] = [];

import { RaceHud } from '../../src/combat/race-hud.js';
import { RACE } from '../../src/core/mark-now.js';
import { MARK_KEY, STEPS } from '../../src/core/marks.js';
import { initSettings, setSetting, store } from '../../src/core/settings.js';
import { GAME } from '../../src/core/state.js';
import { Mem } from './mem.js';

const WAVES = 2, N = 20; // (dos oleadas de 20 repeticiones)
let busy = false;
const hud = new RaceHud({ left: () => -1, free: () => false, time: () => 0, busy: () => busy, message: (t) => said.push(t), trophy: (t, s) => said.push(`${t} ${s}`), sparks: () => undefined });
/** Hace una repetición (la `n`.ª de la ronda) que deja los puntos en `pts`, y la partida mira unas cuantas veces. */
function rep(n: number, pts: number, looks = 4): void {
  GAME.wave = Math.ceil(n / N);
  GAME.score = pts;
  for (let i = 0; i < looks; i++) hud.step(n - (GAME.wave - 1) * N, N);
}
beforeEach(() => {
  (globalThis as unknown as { localStorage: Mem }).localStorage = new Mem();
  initSettings();
  setSetting('exercise', 'pushup');
  setSetting('waves', WAVES);
  busy = false;
  said.length = 0;
  // tu marca: 100 puntos por repetición
  hud.begin();
  store(MARK_KEY, { [RACE.id]: { s: 100 * N * WAVES, d: 1, t: Array.from({ length: WAVES * STEPS }, (_, i) => ((i + 1) * 100 * N) / STEPS), n: 1, up: 0, h: [4000], ld: 1 } });
  hud.begin();
});

describe('lo que dice la carrera', () => {
  it('adelantar a tu mejor ronda, tenerla a tiro y superarla, cada cosa una vez', () => {
    for (let n = 1; n <= 6; n++) rep(n, n * 90);
    expect(said).toEqual([]);
    for (let n = 7; n <= 2 * N; n++) rep(n, 540 + (n - 6) * 106); // (desde aquí, mejor)
    expect(said).toEqual(['♪ delante', '¡Vas por delante!', '♪ cerca', '¡Tu marca, a tiro!', '¡NUEVA MARCA! 4.038 puntos · antes, 4.000', '¡NUEVA MARCA!']);
  });
  it('si el marcador está diciendo otra cosa, espera; y si al callar ya no es verdad, no lo dice', () => {
    for (let n = 1; n <= 6; n++) rep(n, n * 90);
    busy = true;
    rep(8, 900);
    expect(said).toEqual([]);
    busy = false;
    rep(8, 900, 1);
    expect(said).toEqual(['♪ delante', '¡Vas por delante!']);
    // (al empezar otra ronda, lo que estuviera por decir se olvida)
    said.length = 0;
    hud.begin();
    for (let n = 1; n <= 6; n++) rep(n, n * 90);
    busy = true;
    rep(8, 900);
    hud.begin();
    busy = false;
    rep(2, 200);
    expect(said).toEqual([]);
  });
  it('tres segundos sin que calle, y lo dice igual', () => {
    for (let n = 1; n <= 6; n++) rep(n, n * 90);
    busy = true;
    rep(8, 900, 12);
    expect(said).toEqual([]);
    rep(8, 900, 2);
    expect(said).toContain('¡Vas por delante!');
  });
  it('superarla no espera a nadie', () => {
    busy = true;
    rep(3, 9000, 1);
    expect(said).toEqual(['¡NUEVA MARCA! 9.000 puntos · antes, 4.000', '¡NUEVA MARCA!']);
  });
  it('con la carrera apagada no dice ni enseña nada, pero la marca se guarda', () => {
    setSetting('ghost', 0);
    for (let n = 1; n <= 2 * N; n++) rep(n, n * 110);
    expect(said).toEqual([]);
    expect(hud.line()).toBeNull();
    expect(hud.notch(0.5)).toBe(-1);
    expect(hud.ahead()).toBe(false);
    expect(hud.end(false)).toMatchObject({ beat: true, got: 4400, old: 4000 });
  });
});
