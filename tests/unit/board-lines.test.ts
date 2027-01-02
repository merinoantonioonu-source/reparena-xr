// Las líneas del marcador (src/ui/board-draw.ts): con un mensaje de dos renglones, las de debajo no lo pisan ni se salen por abajo.
import { describe, expect, it } from 'vitest';
import { halves, linesTop } from '../../src/ui/board-draw.js';

describe('las líneas bajo el mensaje del marcador', () => {
  it('con el mensaje en dos renglones empiezan más abajo cuantas menos haya, y la última queda siempre encima del rango', () => {
    for (let n = 1; n <= 3; n++) {
      const y0 = linesTop(n, true, true), last = y0 + (n - 1) * 46;
      expect(last).toBe(354); // (el rango, a 404: con su letra de 50)
      expect(y0).toBeGreaterThan(250);
    }
  });
  it('sin mensaje suben a su sitio; con uno corto, justo debajo', () => {
    expect(linesTop(2, false, false)).toBeLessThan(linesTop(2, true, false));
  });
});

describe('una frase larga del marcador, en dos líneas', () => {
  it('por el « · » del medio, que entonces sobra, o por el espacio más al medio; el «%», siempre con su número', () => {
    expect(halves('OLEADA 2 · +4 % DIFICULTAD')).toEqual(['OLEADA 2', '+4 % DIFICULTAD']);
    expect(halves('¡Oleada superada! Suéltate y descansa')).toEqual(['¡Oleada superada!', 'Suéltate y descansa']);
    expect(halves('¡A 9 segundos de tu marca!')).toEqual(['¡A 9 segundos', 'de tu marca!']);
    expect(halves('subes un 12 %')).toEqual(['subes', 'un 12 %']);
    expect(halves('¡PERFECTA!')).toEqual(['¡PERFECTA!', '']);
  });
});
