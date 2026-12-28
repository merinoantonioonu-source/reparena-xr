import { describe, expect, it } from 'vitest';
import { carpetError, carpetRadius, LOAD, parseJobs, Sketch, Visit, WarmWish } from '../../src/modes/trek/map/map-load';

describe('el mapa, antes a la vista', () => {
  it('el boceto dura hasta que no espera nada y ya se ve algo; luego, la nitidez de siempre', () => {
    const S = new Sketch();
    expect(S.k).toBe(LOAD.sketch);
    for (let i = 0; i < 60; i++) expect(S.step(0.1, false, 0, 0)).toBe(false); // (sin índice, no corre)
    for (let i = 0; i < 10; i++) expect(S.step(0.1, true, 0, 0)).toBe(false); // (entre índices no hay nada pendiente: no vale)
    for (let i = 0; i < 10; i++) expect(S.step(0.1, true, 5, 12)).toBe(false);
    expect(S.step(0.1, true, 20, 0)).toBe(false);
    expect(S.step(0.1, true, 20, 0)).toBe(true);
    expect(S.k).toBe(1);
    expect(S.step(0.1, true, 20, 0)).toBe(false); // (una vez)
  });
  it('con la red lenta, el boceto no espera para siempre', () => {
    const S = new Sketch();
    let t = 0;
    while (!S.step(0.1, true, 3, 40) && t < 60) t += 0.1;
    expect(t).toBeLessThan(LOAD.sketchMax + 0.2);
  });
  it('la alfombra: el mismo detalle que el boceto a la misma distancia, y más lejos cuanto más alto', () => {
    const k = 1300, near = 20, ge = 60, d = 400;
    expect(carpetError(ge, d, k) > near).toBe((ge * k) / d > near * LOAD.sketch);
    expect(carpetError(ge, 0, k)).toBeLessThan(Infinity);
    expect(carpetRadius(100)).toBe(LOAD.carpetR);
    expect(carpetRadius(3000)).toBe(3000 * LOAD.carpetAlt);
  });
  it('los trozos a la vez: muchos esperando a volar; volando, según las imágenes por segundo', () => {
    expect(parseJobs(false, 20)).toBe(LOAD.jobsWait);
    expect(parseJobs(true, 0)).toBe(LOAD.jobsLow);
    expect(parseJobs(true, 20)).toBe(LOAD.jobsLow);
    expect(parseJobs(true, 72)).toBe(LOAD.jobsHigh);
  });
});

describe('el mapa, en el menú', () => {
  const run = (W: WarmWish, s: number, want: string, have: string, other = false): string => {
    let r = 'none';
    for (let t = 0; t < s && (r === 'none' || r === 'keep'); t += 0.1) r = W.step(0.1, want, have, other);
    return r;
  };
  it('se abre al dejar un sitio elegido, no al pasar por él', () => {
    const W = new WarmWish();
    expect(run(W, 0.8, 'madrid', '')).toBe('none');
    expect(run(W, 0.8, 'paris', '')).toBe('none');
    expect(run(W, 3, 'paris', '')).toBe('open');
  });
  it('se queda mientras siga elegido; al irte a otra cosa se suelta al rato, y al empezarla, ya', () => {
    const W = new WarmWish();
    expect(run(W, 600, 'paris', 'paris')).toBe('keep');
    expect(run(W, LOAD.menuKeep - 1, '', 'paris')).toBe('none');
    expect(run(W, 3, '', 'paris')).toBe('drop');
    expect(run(new WarmWish(), 0.05, '', 'paris', true)).toBe('drop');
  });
  it('otra ciudad: suelta la que hay y abre la nueva', () => {
    const W = new WarmWish();
    expect(run(W, 3, 'roma', 'paris')).toBe('drop');
    expect(run(W, 3, 'roma', '')).toBe('open');
  });
});

describe('la visita a los mapas', () => {
  it('vale para la misma clave y su rato; con otra o pasada, se entra de nuevo', () => {
    const V = new Visit();
    expect(V.fresh('a', 0)).toBe(false);
    V.root = 'x';
    expect(V.fresh('a', 100)).toBe(true);
    expect(V.root).toBe('x');
    expect(V.fresh('b', 100)).toBe(false);
    expect(V.root).toBe('');
    expect(V.fresh('b', 100 + LOAD.visit + 1)).toBe(false);
    V.clear();
    expect(V.fresh('b', 100)).toBe(false);
  });
});
