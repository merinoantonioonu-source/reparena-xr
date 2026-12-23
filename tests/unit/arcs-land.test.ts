// Arcos por el paisaje de la foto (src/modes/arcs/land.ts): nada en el camino, todo apoyado, siempre igual y sin pasarse de peso
import { describe, expect, it } from 'vitest';
import { hillAt, LAND, LAND_LOOKS, LAND_MODELS, LAND_X, landAt, landFog, landLook, landPuts, RISE, riseK, riseTilt } from '../../src/modes/arcs/land';
import { lampAt, ROAD, TRACK, trackSize } from '../../src/modes/arcs/track-look';
import { BOARD_CLEAR_U } from '../../src/modes/trek/board-spot';

const HALF = trackSize(11, 200, true).half, EDGE = HALF + TRACK.kerbW;
const all = (k: string, seed = 5, from = 0, n = 12) => Array.from({ length: n }, (_, c) => landPuts(from + c, LAND_LOOKS[k], HALF, -1, seed)).flat();
const isTree = (n: string): boolean => /Tree|Pine/.test(n), isTuft = (n: string): boolean => /^(Grass|Clover|Flower|Plant)/.test(n);
/** Lo que pesa cada modelo (triángulos), contado en su archivo. */
const TRIS: Record<string, number> = { DeadTree_1: 6169, CommonTree_4: 4066, Pine_2: 3648, CommonTree_3: 3453, Pine_4: 3370, CommonTree_5: 3182, Pine_5: 1646, Bush_Common_Flowers: 1368, Bush_Common: 900, Flower_3_Group: 755, Grass_Wispy_Tall: 622, Rock_Medium_3: 522, Grass_Wispy_Short: 494, Clover_1: 379, Rock_Medium_1: 342, Grass_Common_Tall: 326, Fern_1: 288, Rock_Medium_2: 244, Grass_Common_Short: 155, Plant_7_Big: 112 };

describe('Arcos por el paisaje de la foto', () => {
  it('cada foto tiene su paisaje; sin foto (o con otra), no hay', () => {
    expect(Object.keys(LAND_LOOKS).sort()).toEqual(['aldea', 'atardecer', 'bosque', 'cumbre', 'lago', 'montana', 'ocaso']);
    expect(landLook('off')).toBeNull();
    expect(landFog('lago')).toBeGreaterThan(0);
    for (const n of LAND_MODELS) expect(TRIS[n], n).toBeGreaterThan(0);
  });

  it('nada en el camino ni, más alto que la hierba, por donde corren los robots', () => {
    for (const k of Object.keys(LAND_LOOKS)) for (const seed of [0, 7, 4321]) for (const u of all(k, seed)) {
      expect(Math.abs(u.x), `${k}: ${u.n}`).toBeGreaterThan(EDGE + 0.2);
      if (!isTuft(u.n)) expect(Math.abs(u.x), `${k}: ${u.n}`).toBeGreaterThanOrEqual(LAND.verge);
      // (los árboles, con su copa fuera del camino; del lado del marcador, por detrás de él)
      if (isTree(u.n)) expect(Math.abs(u.x) - 3.2 * u.k).toBeGreaterThan(EDGE);
      if (isTree(u.n) && u.x < 0) expect(-u.x).toBeGreaterThan(BOARD_CLEAR_U);
    }
  });

  it('todo apoyado en el suelo que se pinta: el pie, a ras o algo hundido', () => {
    for (const [k, L] of Object.entries(LAND_LOOKS)) for (const u of all(k)) {
      const y = LAND.y + landAt(u.x, u.s, 5, L.relief);
      expect(u.y, `${k}: ${u.n}`).toBeLessThan(y + 1e-6);
      expect(u.y, `${k}: ${u.n}`).toBeGreaterThan(y - 1.7);
    }
  });

  it('el mismo trozo, siempre igual; con otra semilla, otro', () => {
    expect(landPuts(3, LAND_LOOKS.lago, HALF, -1, 9)).toEqual(landPuts(3, LAND_LOOKS.lago, HALF, -1, 9));
    expect(landPuts(3, LAND_LOOKS.lago, HALF, -1, 9)).not.toEqual(landPuts(3, LAND_LOOKS.lago, HALF, -1, 10));
  });

  it('no pide más a la gráfica que el bosque de Combate', () => {
    // (lo que se ve a la vez: de `back` a `ahead`, y un trozo más)
    const n = Math.ceil((LAND.back + LAND.ahead) / LAND.ch) + 2;
    for (const k of Object.keys(LAND_LOOKS)) for (const from of [0, 40, 80]) {
      const t = all(k, 5, from, n).reduce((a, u) => a + TRIS[u.n], 0);
      expect(t, k).toBeLessThan(330_000);
      expect(all(k, 5, from, n).length, k).toBeGreaterThan(90);
    }
  });

  it('el terreno: llano junto al camino, lomas a los lados, sin escalones entre los puntos que se pintan', () => {
    for (let s = -40; s < 200; s += 7) for (const x of [-LAND.flat, -3, 0, 4, LAND.flat]) expect(hillAt(x, s, 5)).toBe(0);
    let hi = 0;
    for (let s = 0; s < 300; s += 5) for (const x of [-40, 40]) hi = Math.max(hi, hillAt(x, s, 5));
    expect(hi).toBeGreaterThan(1.5);
    // (en los puntos, la altura de verdad)
    for (const x of LAND_X) for (const j of [0, 3, 8]) expect(landAt(x, j * LAND.row, 5)).toBeCloseTo(hillAt(x, j * LAND.row, 5), 9);
    for (let s = 0; s < 60; s += 0.5) expect(Math.abs(landAt(20, s + 0.5, 5) - landAt(20, s, 5))).toBeLessThan(0.45);
  });

  it('los arcos salen tumbados, se levantan delante de ti y se quedan de pie', () => {
    // (salen a 0,75 m por detrás de donde estaría la compuerta)
    expect(riseK(-0.75)).toBe(0);
    expect(riseTilt(-0.75)).toBeCloseTo(-Math.PI / 2, 6);
    let was = -1;
    for (let d = RISE.from; d <= RISE.to; d += 0.02) {
      const k = riseK(d);
      expect(k).toBeGreaterThanOrEqual(was);
      was = k;
    }
    expect(riseK(RISE.to)).toBe(1);
    for (let d = RISE.to; d < 12; d += 0.05) expect(Math.abs(riseTilt(d))).toBeLessThan(0.04);
    expect(riseTilt(4)).toBe(0);
  });

  it('el camino viene de la neblina y sigue detrás de ti, con sus farolas', () => {
    const S = trackSize(11, 200, true);
    expect([S.z0, S.z1]).toEqual([ROAD.z0, ROAD.z1]);
    expect(S.lamps).toBeLessThanOrEqual(30);
    expect(S.half).toBe(trackSize(11, 200).half);
    const z = Array.from({ length: S.lamps }, (_, i) => lampAt(i, 12.3, S)).sort((a, b) => a.z - b.z);
    for (let i = 1; i < z.length; i++) expect(z[i].z - z[i - 1].z).toBeCloseTo(S.gap, 6);
    // (junto a ti, enteras)
    for (const l of z) if (Math.abs(l.z) < 12) expect(l.up).toBe(1);
  });
});
