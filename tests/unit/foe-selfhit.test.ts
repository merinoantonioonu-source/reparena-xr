// Ningún enemigo se atraviesa a sí mismo (pedido del usuario: «en una captura veo que el brazo sale de la boca, como si atravesara su
// cuerpo, lo cual es antinatural»): en cada gesto que usa el juego, qué parte de un brazo, una pata, el rabo, un tentáculo o el arma
// queda encerrada en el propio cuerpo (en la carne o en el hueco de la boca). Lo mide tests/enemigos/roce.mjs, que también se puede
// lanzar a mano para ver el detalle; si esto falla, el gesto se corrige donde se hornea (tests/enemigos/gestos.mjs, biblioteca.mjs y
// robots-gestos.mjs).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error (herramienta del taller, sin tipos)
import { limbOf, Model, rub } from '../enemigos/roce.mjs';

interface Hit {
  clip: string;
  limb: string;
  k: number;
  t: number;
}
const load = (f: string): InstanceType<typeof Model> => new Model(fs.readFileSync('public/models/' + f + '.glb'));
const worst = (f: string, skip = /^$/, per = 30): Hit[] => {
  const M = load(f), clips = [...(M.clips as Map<string, unknown>).keys()].filter((c) => !skip.test(c));
  return (rub(M, clips, { n: 9, per }) as Hit[]).filter((h) => !/^(garra|antena|patita|oreja)/.test(h.limb)); // (lo que ya nace pegado a la boca)
};
const say = (h: Hit[]): string[] => h.map((x) => `${x.clip}: ${x.limb}, ${Math.round(100 * x.k)} % dentro a los ${x.t.toFixed(2)} s`);

describe('ningún miembro atraviesa el propio cuerpo', () => {
  it.each(['alien', 'alien_tall', 'cyclops', 'demon', 'greendemon', 'yeti', 'mushroom', 'crab', 'skull', 'bat', 'bee', 'cthulhu', 'yellowdragon'])('el monstruito %s', (n) => {
    expect(say(worst('monstruitos/' + n).filter((h) => h.k > 0.15))).toEqual([]);
  }, 30000);
  it.each(['piratas/capitan', 'piratas/esqueleto', 'piratas/mako', 'piratas/sharky', 'raptor', 'zombie', 'zombie_basic', 'zombie_chubby', 'imp', 'puglin', 'robots/segador', 'robots/destructor', 'robots/coloso'])('%s', (n) => {
    expect(say(worst(n).filter((h) => h.k > 0.2))).toEqual([]);
  }, 30000);
  it('y el medidor sí lo ve cuando pasa: con el brazo doblado hacia dentro, el cíclope da la alarma', () => {
    const M = load('monstruitos/cyclops'), i = M.nodes.findIndex((q: { n: string }) => q.n === 'ArmR');
    expect(limbOf('ArmR')).toEqual(['brazoR', false]);
    expect(limbOf('Head2')).toBeNull();
    const hits = rub(M, ['Idle'], { n: 2, per: 30, touch: (m: typeof M) => m.nodes[i].q.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 1.4).premultiply(m.nodes[i].q0) }) as Hit[];
    expect(Math.max(...hits.filter((h) => h.limb === 'brazoR').map((h) => h.k), 0)).toBeGreaterThan(0.3);
  }, 30000);
});
