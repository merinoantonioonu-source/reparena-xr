// El cielo de la fortaleza a cada hora (src/env/arena-sky.ts): de día, el de siempre; de noche, con luna y estrellas; nublado, gris.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARENA_DAY, arenaSky, lerpArena, newArenaSky } from '../../src/env/arena-sky.js';
import type { Phase } from '../../src/env/sky-plan.js';

const lum = (c: readonly number[]): number => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const PHASES: Phase[] = ['dia', 'tarde', 'ocaso', 'noche', 'alba'];

describe('el cielo de la fortaleza', () => {
  it('a mediodía y despejado, el que está puesto en la escena', () => {
    expect(arenaSky('dia', 'claro')).toEqual(ARENA_DAY);
    const scene = JSON.parse(readFileSync('public/scenes/main.iwsdk.scene.json', 'utf8')) as { components: Record<string, { sky: number[]; equator: number[]; ground: number[]; elevationDeg: number }> };
    const g = scene.components['com.iwsdk.components.DomeGradient'];
    expect(g.sky.slice(0, 3)).toEqual(ARENA_DAY.sky);
    expect(g.equator.slice(0, 3)).toEqual(ARENA_DAY.eq);
    expect(g.ground.slice(0, 3)).toEqual(ARENA_DAY.gr);
    expect(g.elevationDeg).toBe(ARENA_DAY.el);
  });

  it('de noche, oscuro, con la luna y las estrellas; de día, ninguna', () => {
    const n = arenaSky('noche', 'claro');
    expect(lum(n.sky)).toBeLessThan(0.1);
    expect(n.moon).toBeGreaterThan(0.5);
    expect(n.stars).toBeGreaterThan(0.5);
    expect(arenaSky('dia', 'claro').stars).toBe(0);
    expect(arenaSky('dia', 'claro').moon).toBe(0);
  });

  it('nublado, sin sol ni estrellas y con las nubes cubriéndolo todo; la tormenta, lo más oscuro', () => {
    for (const p of PHASES) {
      const r = arenaSky(p, 'lluvia'), t = arenaSky(p, 'tormenta');
      expect(r.cover).toBe(1);
      expect(r.stars).toBe(0);
      expect(r.sunK).toBe(0);
      expect(t.fogK).toBeGreaterThan(1);
      if (p !== 'noche') expect(lum(t.eq), p).toBeLessThan(lum(r.eq));
    }
  });

  it('en el eclipse, a oscuras y con estrellas aunque sea mediodía; con la niebla cerrada, la neblina, espesa', () => {
    const e = arenaSky('dia', 'claro', 'eclipse');
    expect(lum(e.sky)).toBeLessThan(0.05);
    expect(e.stars).toBe(1);
    expect(arenaSky('dia', 'claro', 'fog').fogK).toBeGreaterThan(4);
  });

  it('pasa de uno a otro poco a poco y llega del todo; el de partida no se estropea', () => {
    const cur = newArenaSky(), to = arenaSky('noche', 'claro');
    lerpArena(cur, ARENA_DAY as never, 1);
    lerpArena(cur, to, 0.1);
    expect(cur.sky[2]).toBeLessThan(1);
    expect(cur.sky[2]).toBeGreaterThan(to.sky[2]);
    for (let i = 0; i < 400; i++) lerpArena(cur, to, 0.06);
    expect(cur).toEqual(to);
    expect(arenaSky('dia', 'claro')).toEqual(ARENA_DAY);
  });
});
