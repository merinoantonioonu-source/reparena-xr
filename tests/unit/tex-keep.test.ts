/** La reserva de dibujos de los menús: lo que se guarda, lo que se tira y que, llena, sigue sirviendo (antes se quedaba helada). */
import { describe, expect, it } from 'vitest';
import { TexKeep, type Kept } from '../../src/ui/ra/tex-keep.js';

interface Dib extends Kept {
  sig: string;
}
/** Una reserva de `max` píxeles con lo que ha pintado y lo que ha soltado. */
function reserva(max = 1000) {
  const tirados: string[] = [], keep = new TexKeep<Dib>(max, (e) => tirados.push(e.sig));
  let ahora = 0, pintados = 0;
  return {
    keep,
    tirados,
    /** Como hace un menú: el guardado o, si no está, uno recién pintado. */
    usa(sig: string, px = 100): Dib {
      ahora++;
      const e = keep.take(sig, ahora);
      if (e) return e;
      pintados++;
      return keep.add(sig, { sig, px, refs: 0, t: 0 }, ahora);
    },
    suelta: (e: Dib) => keep.free(e, ++ahora),
    pintados: () => pintados,
  };
}

describe('la reserva de dibujos de los menús', () => {
  it('rehacer un menú igual no pinta nada', () => {
    const r = reserva(), a = [r.usa('título'), r.usa('jugar')];
    a.forEach(r.suelta);
    r.usa('título');
    r.usa('jugar');
    expect(r.pintados()).toBe(2);
  });

  it('con la reserva llena, lo recién pintado se guarda y se va lo más viejo', () => {
    const r = reserva();
    for (let i = 0; i < 10; i++) r.suelta(r.usa(`viejo-${i}`)); // (llena justo: 1000 píxeles sueltos)
    const a = r.usa('nuevo'), b = r.usa('otro');
    r.suelta(a);
    r.suelta(b);
    // el siguiente que se pinta hace sitio: se van los dos más viejos, no los nuevos
    r.usa('más');
    expect(r.tirados).toEqual(['viejo-0', 'viejo-1']);
    const antes = r.pintados();
    r.usa('nuevo');
    r.usa('otro');
    expect(r.pintados()).toBe(antes);
  });

  it('partida tras partida no crece: todo lo que no está guardado se ha soltado', () => {
    const r = reserva();
    // cada ronda, un resumen distinto (cuatro dibujos) y el menú de siempre (cinco)
    for (let ronda = 0; ronda < 50; ronda++) {
      const res = [0, 1, 2, 3].map((k) => r.usa(`resumen-${ronda}-${k}`));
      res.forEach(r.suelta);
      const menu = [0, 1, 2, 3, 4].map((k) => r.usa(`menú-${k}`));
      menu.forEach(r.suelta);
    }
    expect(r.keep.size + r.tirados.length).toBe(r.pintados()); // (ninguno perdido por el camino)
    expect(r.keep.loose).toBeLessThanOrEqual(1000 + 400);
    expect(r.pintados()).toBe(5 + 50 * 4); // (el menú, una sola vez)
  });

  it('lo que lleva puesto un menú no se tira, aunque no quepa', () => {
    const r = reserva(300), puestos = [1, 2, 3, 4, 5, 6].map((k) => r.usa(`tecla-${k}`));
    expect(r.tirados).toEqual([]);
    puestos.slice(0, 5).forEach(r.suelta);
    r.usa('una más');
    expect(r.tirados).toEqual(['tecla-1', 'tecla-2']);
    expect(puestos[5].refs).toBe(1);
  });

  it('el mismo dibujo en dos teclas se cuenta dos veces: soltar una no lo da por libre', () => {
    const r = reserva(100), a = r.usa('volver'), b = r.usa('volver');
    expect(a).toBe(b);
    r.suelta(a);
    r.suelta(r.usa('x'));
    r.usa('y');
    r.usa('z');
    expect(r.tirados).not.toContain('volver');
    r.suelta(b);
    r.suelta(b); // (soltarlo de más no lo deja en negativo)
    expect(b.refs).toBe(0);
  });
});
