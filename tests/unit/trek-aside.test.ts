// El cíclope y el demonio de la Travesía esperan a un lado de la pasarela: apoyados en algo (nada flota, regla del usuario). Sobre la
// hierba, que queda más de un metro por debajo, en un apartadero de tablas; en el risco, en la losa del camino, que llega hasta ahí.
import { describe, expect, it } from 'vitest';
import { asidePuts, cliffFloorPuts, DOCK_W, GROUND_Y, putTop, setScape, type Put } from '../../src/modes/trek/plat/pieces';
import { ASIDE_U } from '../../src/modes/trek/plat/types';

describe('los enemigos de un lado, con el suelo bajo los pies', () => {
  it('en el bosque: el apartadero, a ras de las tablas, pegado a la pasarela sin meterse en ella y con sus postes en la hierba', () => {
    for (const side of [-1, 1] as const) {
      const [P] = asidePuts({ side }, []);
      // (las tablas del `Dock`: de −0,984 a 1 de ancho, de −1,026 a 1,055 de largo, con la cara de arriba a 0,488 y los postes hasta −2)
      // (y sus postes, solo en −0,98 de ancho: a la derecha va del revés, para que queden por fuera)
      const back = Math.cos(P.ry) < 0, u0 = P.u - (back ? 1 : 0.98448) * P.sx, u1 = P.u + (back ? 0.98448 : 1) * P.sx;
      const posts = P.u + (back ? 0.98 : -0.98) * P.sx;
      expect(Math.abs(posts)).toBeGreaterThan(DOCK_W / 2 + 0.8);
      expect(Math.min(Math.abs(u0), Math.abs(u1))).toBeGreaterThan(DOCK_W / 2);
      expect(Math.min(Math.abs(u0), Math.abs(u1))).toBeLessThan(DOCK_W / 2 + 0.1);
      expect(side * ASIDE_U).toBeGreaterThan(Math.min(u0, u1) + 0.5);
      expect(side * ASIDE_U).toBeLessThan(Math.max(u0, u1) - 0.5);
      expect(P.y + 0.488067 * P.sy).toBeCloseTo(-0.02, 3);
      expect(P.y - 1.999561 * P.sy).toBeCloseTo(GROUND_Y, 2);
    }
  });
  it('en el risco: la losa del camino llega hasta ellos, a unos centímetros', () => {
    for (const seed of [0, 7, 99]) {
      setScape(seed);
      const L: Put[] = [];
      cliffFloorPuts(0, 60, [], [], L);
      for (const side of [-1, 1])
        for (let s = 5; s < 55; s += 0.5) {
          let t = -9;
          for (const P of L) t = Math.max(t, putTop(P, s, side * ASIDE_U) ?? -9);
          expect(t).toBeGreaterThan(-0.25);
          expect(t).toBeLessThan(0.05);
        }
    }
    setScape(0);
  });
});
