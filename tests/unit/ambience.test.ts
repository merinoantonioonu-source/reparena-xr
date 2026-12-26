// Lo que se oye de fondo en cada sitio (src/audio/ambience.ts; pedido del usuario: «cada sitio suena a lo que es»).
import { describe, expect, it } from 'vitest';
import { BED_LEVEL, BEDS, bedMix, callOf, CALLS, levelGain, type Around, type Where } from '../../src/audio/ambience.js';
import { DEFAULT, SOUNDS } from '../../src/audio/catalog.js';

const at = (w: Where, a: Partial<Around> = {}): Around => ({ at: w, night: 0, rain: 0, wind: 0.6, ...a });
const mix = (a: Around, song = false): Record<(typeof BEDS)[number], number> => Object.fromEntries(bedMix(a, [], song).map((v, i) => [BEDS[i], v])) as never;
const PLACES: Where[] = ['arena', 'nature', 'village', 'island', 'cliff', 'sky', 'cemetery', 'night', 'river', 'open', 'map'];

describe('el fondo de cada sitio', () => {
  it('cada fondo es un sonido del catálogo, con su archivo, en bucle y con el volumen del ambiente', () => {
    for (const b of BEDS) {
      expect(SOUNDS[b]?.loop && SOUNDS[b]?.amb, b).toBe(true);
      expect(DEFAULT[b], b).toBeTruthy();
    }
    for (const c of Object.values(CALLS)) expect(DEFAULT[c.file], c.file).toBeTruthy();
  });

  it('la fortaleza suena a la fortaleza, y solo ella', () => {
    expect(mix(at('arena'))).toEqual({ 'ambiente-arena': 1, 'ambiente-bosque': 0, 'ambiente-naturaleza': 0, 'ambiente-isla': 0, rio: 0, lluvia: 0 });
    for (const p of PLACES) if (p !== 'arena') expect(mix(at(p, { night: 1 }))['ambiente-arena'], p).toBe(0);
  });

  it('la isla, a olas, de día y de noche, sin grillos ni brisa de bosque', () => {
    for (const night of [0, 1]) {
      const m = mix(at('island', { night }));
      expect(m['ambiente-isla']).toBeGreaterThan(0.8);
      expect(m['ambiente-bosque']).toBe(0);
      expect(m['ambiente-naturaleza']).toBe(0);
    }
  });

  it('al aire libre, brisa; cuando anochece, grillos; el cementerio y el bosque de noche, siempre grillos', () => {
    const day = mix(at('nature')), night = mix(at('nature', { night: 1 }));
    expect(day['ambiente-naturaleza']).toBeGreaterThan(0.8);
    expect(day['ambiente-bosque']).toBe(0);
    expect(night['ambiente-bosque']).toBe(1);
    expect(night['ambiente-naturaleza']).toBeLessThan(day['ambiente-naturaleza']);
    expect(mix(at('cemetery'))['ambiente-bosque']).toBe(1);
    expect(mix(at('night'))['ambiente-bosque']).toBe(1);
    // (a media luz, a medias: un sonido se funde con el otro)
    expect(mix(at('village', { night: 0.5 }))['ambiente-bosque']).toBeCloseTo(0.5, 5);
  });

  it('la lluvia se oye en todas partes, y los grillos callan', () => {
    for (const p of PLACES) expect(mix(at(p, { rain: 1 })).lluvia, p).toBe(1);
    expect(mix(at('nature', { night: 1, rain: 1 }))['ambiente-bosque']).toBeLessThan(0.3);
  });

  it('con una canción de Spotify calla todo menos la lluvia, que se queda bajita', () => {
    for (const p of PLACES) {
      expect(bedMix(at(p, { night: 1 }), [], true), p).toEqual(BEDS.map(() => 0));
      const storm = mix(at(p, { night: 1, rain: 1 }), true), rain = mix(at(p, { rain: 0.6 }), true);
      for (const [n, v] of Object.entries(storm)) if (n !== 'lluvia') expect(v, `${p}: ${n}`).toBe(0);
      expect(storm.lluvia, p).toBeGreaterThan(rain.lluvia);
      expect(storm.lluvia, p).toBeLessThan(0.65);
      expect(rain.lluvia, p).toBeGreaterThan(0.35);
      expect(rain.lluvia, p).toBeLessThan(mix(at(p, { rain: 0.6 })).lluvia);
    }
    // (y al dejar de llover, se apaga del todo; al parar la canción, vuelve lo de siempre en la misma lista)
    const out = bedMix(at('nature', { rain: 1 }), [], true);
    expect(bedMix(at('nature'), out, true)[5]).toBe(0);
    expect(bedMix(at('nature'), out)).toEqual(bedMix(at('nature'), []));
  });

  it('cuanto más sopla, más brisa; el río, a agua que corre', () => {
    expect(mix(at('cliff', { wind: 2.7 }))['ambiente-naturaleza']).toBeGreaterThan(mix(at('cliff'))['ambiente-naturaleza']);
    expect(mix(at('river')).rio).toBeGreaterThan(0.5);
    for (const p of PLACES) if (p !== 'river') expect(mix(at(p)).rio, p).toBe(0);
  });
});

describe('quién se oye de vez en cuando', () => {
  it('de día, pájaros donde hay árboles y gaviotas en el mar; de noche, búhos en vez de pájaros', () => {
    expect(callOf(at('nature'))).toBe('bird');
    expect(callOf(at('nature', { night: 1 }))).toBe('owl');
    expect(callOf(at('cemetery'))).toBe('owl');
    expect(callOf(at('night'))).toBe('owl');
    expect(callOf(at('island'))).toBe('gull');
    expect(callOf(at('island', { night: 1 }))).toBe('');
  });
  it('en la fortaleza, volando por lo alto del mapa y lloviendo, nadie', () => {
    expect(callOf(at('arena', { night: 1 }))).toBe('');
    expect(callOf(at('map'))).toBe('');
    expect(callOf(at('nature', { rain: 1 }))).toBe('');
  });
});

describe('que todos se oigan parecido', () => {
  const tone = (amp: number, n = 96000): Float32Array => Float32Array.from({ length: n }, (_, i) => amp * Math.sin(i * 0.31));
  it('el flojo se sube y el fuerte se baja hasta el mismo volumen', () => {
    for (const amp of [0.02, 0.2, 0.5]) {
      const g = levelGain([tone(amp)]);
      expect((g * amp) / Math.SQRT2, `a ${amp}`).toBeCloseTo(BED_LEVEL, 2);
    }
  });
  it('nunca se sube tanto que sature ni se inventa ruido de un archivo vacío', () => {
    // (un fondo casi callado con un golpe fuerte)
    const c = tone(0.004);
    c[5000] = 0.9;
    expect(levelGain([c]) * 0.9).toBeLessThanOrEqual(0.951);
    expect(levelGain([new Float32Array(9600)])).toBe(1);
    expect(levelGain([])).toBe(1);
  });
  it('un sonido suelto, hasta el pico que se le pide', () => {
    expect(levelGain([tone(0.1)], 0.4)).toBeCloseTo(4, 1);
  });
});
