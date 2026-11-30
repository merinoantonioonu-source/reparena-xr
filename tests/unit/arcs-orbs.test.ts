// Los orbes de Arcos, con sentido (pedido del usuario: salían encima de una reja o de un láser, cuando había que ir agachado,
// y al acabar la ronda, cuando ya no se podían coger): `orbFits` (src/modes/arcs/obstacles.ts).
import { describe, expect, it } from 'vitest';
import { ORB_SAFE, orbFits } from '../../src/modes/arcs/obstacles.js';

describe('dónde y cuándo sale un orbe', () => {
  const at = (t: number, speed = 5) => ({ z: -t * speed, speed }); // (lo que te llega dentro de t s, con la cabeza en 0)
  it('en un hueco de verdad, sí: nada te llega cerca de cuando llega él, y el siguiente arco sale con tiempo', () => {
    expect(orbFits(4, [at(2.5), at(6)], 0, 1.5)).toBe(true);
  });
  it('si le llega a la vez un arco, un láser, una reja o una cuchilla, no', () => {
    expect(orbFits(4, [at(4.3)], 0, 1.5)).toBe(false);
    // (el arco de plancha va más despacio: aunque salió antes, llega casi con él)
    expect(orbFits(4, [at(3.6, 2.5)], 0, 1.5)).toBe(false);
  });
  it('si el siguiente arco sale pegado a él, no; y sin más arcos en la oleada (llegaría acabada), tampoco', () => {
    expect(orbFits(4, [], 0, ORB_SAFE * 0.5)).toBe(false);
    expect(orbFits(4, [], 0, -1)).toBe(false);
  });
  it('lo que ya pasó hace rato no cuenta', () => {
    expect(orbFits(0.5, [at(-2)], 0, 1.5)).toBe(true);
  });
});
