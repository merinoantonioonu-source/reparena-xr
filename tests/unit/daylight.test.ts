// La luz de cada hora y de cada tiempo en lo dibujado (src/style/daylight.ts): el paisaje cambia del todo; los enemigos, los obstáculos
// y los avisos se leen tan bien como de día.
import { describe, expect, it } from 'vitest';
import { asLand, finalLight, GROVE_DIR, GROVE_LIGHT, landDir, lerpLight, lightFor, matte, newLight, NOON, photoLen, photoLight, setLight, shadeLen, SHOT_FLASH, shotFade, shotFlash, type Daylight, type RGB } from '../../src/style/daylight.js';
import type { Phase, Weather } from '../../src/env/sky-plan.js';

const PHASES: Phase[] = ['dia', 'tarde', 'ocaso', 'noche', 'alba'], SKIES: Weather[] = ['claro', 'niebla', 'lluvia', 'nieve', 'tormenta'];
const lum = (c: RGB): number => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const copy = (a: Daylight): Daylight => setLight(newLight(), a);

describe('la luz de cada hora', () => {
  it('a mediodía y despejado, todo se ve como siempre', () => {
    expect(lightFor('dia', 'claro')).toEqual(copy(NOON));
    expect(newLight()).toEqual(copy(NOON));
    expect(photoLight('una-foto-que-no-existe', 'claro')).toEqual(copy(NOON));
  });

  it('el paisaje se nota: dorado al ocaso y azul de luna, mucho más oscuro, de noche', () => {
    const dusk = lightFor('ocaso', 'claro').land, night = lightFor('noche', 'claro').land;
    expect(dusk[0] / dusk[2]).toBeGreaterThan(1.6);
    expect(night[2]).toBeGreaterThan(night[0] * 2);
    expect(lum(night)).toBeLessThan(0.4 * lum(NOON.land));
  });

  it('las figuras se leen igual de bien a cualquier hora y con cualquier tiempo', () => {
    for (const p of PHASES)
      for (const w of SKIES) {
        const L = lightFor(p, w);
        expect(lum(L.fig), `${p} con ${w}`).toBeGreaterThan(0.7 * lum(NOON.fig));
        expect(lum(L.figDark), `${p} con ${w}, a la sombra`).toBeGreaterThan(0.65 * lum(NOON.figDark));
        // (y siempre al menos tan claras como el suelo que pisan: destacan)
        expect(lum(L.fig), `${p} con ${w}, sobre el suelo`).toBeGreaterThanOrEqual(lum(L.land) - 0.02);
      }
  });

  it('de noche llevan un filo de luna; de día, ninguno', () => {
    expect(lum(lightFor('noche', 'claro').rim)).toBeGreaterThan(0.05);
    expect(lum(lightFor('dia', 'claro').rim)).toBe(0);
  });

  it('el bosque de noche de Barras y del taichí: el paisaje, a la luz de la luna; lo demás se lee como de día', () => {
    expect(GROVE_LIGHT.night).toBe(1);
    expect(lum(GROVE_LIGHT.land)).toBeLessThan(0.5 * lum(NOON.land));
    expect(lum(GROVE_LIGHT.landDark)).toBeLessThan(0.35 * lum(GROVE_LIGHT.land));
    expect(lum(GROVE_LIGHT.fig)).toBeGreaterThan(0.7 * lum(NOON.fig));
    expect(lum(GROVE_LIGHT.figDark)).toBeGreaterThan(0.65 * lum(NOON.figDark));
    expect(GROVE_DIR[1]).toBeGreaterThan(0.5); // (de arriba)
    expect(GROVE_DIR[2]).toBeLessThan(0); // (y de delante, donde está la luna)
  });
  it('nublado, menos luz y sombras más blandas; con tormenta, más oscuro que con lluvia', () => {
    const clear = lightFor('dia', 'claro'), rain = lightFor('dia', 'lluvia'), storm = lightFor('dia', 'tormenta');
    expect(lum(rain.land)).toBeLessThan(lum(clear.land));
    expect(lum(storm.land)).toBeLessThan(lum(rain.land));
    expect(lum(rain.landDark) / lum(rain.land)).toBeGreaterThan(lum(clear.landDark) / lum(clear.land));
  });

  it('con una foto de fondo, lo dibujado va con ella: las del sol bajo, doradas', () => {
    const f = photoLight('ocaso', 'claro').land;
    expect(f[0] / f[2]).toBeGreaterThan(1.6);
    expect(photoLen('ocaso')).toBeGreaterThan(photoLen('lago'));
  });
});

describe('de una hora a otra', () => {
  it('cambia poco a poco y llega del todo (deja de cambiar)', () => {
    const cur = newLight(), to = lightFor('noche', 'claro');
    lerpLight(cur, to, 0.1);
    expect(cur.land[0]).toBeGreaterThan(to.land[0]);
    expect(cur.land[0]).toBeLessThan(1);
    for (let i = 0; i < 400; i++) lerpLight(cur, to, 0.05);
    expect(cur).toEqual(to);
  });

  it('la tormenta roja de Arcos y el eclipse mandan: la hora casi se olvida, para no oscurecer dos veces', () => {
    const night = lightFor('noche', 'claro'), out = newLight();
    finalLight(night, 0, 0, 0, out);
    expect(out).toEqual(night);
    expect(lum(finalLight(night, 1, 0, 0, out).land)).toBeGreaterThan(2 * lum(night.land));
    expect(lum(finalLight(night, 0, 1, 0, out).land)).toBeGreaterThan(0.85);
    // (y la luz de partida no se toca)
    expect(night).toEqual(lightFor('noche', 'claro'));
  });

  it('el relámpago lo aclara todo un instante, y de día no se nota', () => {
    const night = lightFor('noche', 'tormenta'), out = newLight();
    expect(lum(finalLight(night, 0, 0, 1, out).land)).toBeGreaterThan(0.95);
    expect(lum(finalLight(copy(NOON), 0, 0, 1, out).land)).toBeCloseTo(1.02, 1);
  });

  it('cada disparo aclara lo de alrededor, bastante menos que un relámpago, y se apaga en dos décimas', () => {
    const night = lightFor('noche', 'claro'), out = newLight(), at = (L: number): number => {
      SHOT_FLASH.k = 0;
      shotFlash(L);
      return lum(finalLight(night, 0, 0, SHOT_FLASH.k, out).land);
    };
    expect(at(0)).toBeGreaterThan(1.6 * lum(night.land));
    expect(at(4)).toBeGreaterThan(at(0)); // (con carga, más)
    expect(at(4)).toBeLessThan(0.75);
    shotFlash(0); // (uno flojo encima de uno fuerte no lo apaga)
    expect(SHOT_FLASH.k).toBeCloseTo(0.54, 5);
    for (let i = 0; i < 0.2 * 72; i++) shotFade(1 / 72);
    expect(SHOT_FLASH.k).toBeLessThan(0.1);
    for (let i = 0; i < 72; i++) shotFade(1 / 72);
    expect(SHOT_FLASH.k).toBe(0);
  });
});

describe('el sol', () => {
  it('las sombras se alargan con el sol bajo y casi nada si está nublado', () => {
    expect(shadeLen('ocaso', 'claro')).toBeGreaterThan(shadeLen('dia', 'claro'));
    expect(shadeLen('ocaso', 'lluvia')).toBeLessThan(shadeLen('dia', 'claro') + 0.1);
  });

  it('la luz del paisaje sigue al sol pero nunca te deja las compuertas a contraluz', () => {
    const o = { x: 0, y: 0, z: 0 };
    landDir(0, o);
    expect(o.x).toBeLessThan(0);
    for (let a = -7; a < 7; a += 0.1) {
      landDir(a, o);
      expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(1, 6);
      // (a no más de 72° de tu espalda, +z)
      expect(Math.abs(Math.atan2(o.x, o.z))).toBeLessThanOrEqual((72 * Math.PI) / 180 + 1e-6);
    }
  });
});

describe('los materiales', () => {
  it('`matte` les quita el brillo duro (o les deja un poco) sin tocar lo demás', () => {
    const m: { defines?: Record<string, unknown> } = { defines: { STANDARD: '' } };
    expect(matte(m)).toBe(m);
    expect(m.defines).toEqual({ STANDARD: '', COMIC_MATE: '' });
    expect(matte({} as { defines?: Record<string, unknown> }, 0.1).defines).toEqual({ COMIC_SHINE: '0.10' });
  });
  it('`asLand` marca el paisaje', () => {
    expect(asLand({ userData: {} as Record<string, unknown> }).userData.comicLand).toBe(true);
  });
});
