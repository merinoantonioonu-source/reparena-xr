/**
 * El bosque de noche de Barras (colgado) y del taichí (src/modes/bars/grove.ts): nada flota, nada alto te estorba ni tapa el marcador,
 * con la misma semilla sale el mismo bosque, y la boca del remolino encaja en el suelo sin que asome el embudo.
 */
import { describe, expect, it } from 'vitest';
import { CROWNS, FUNNEL, funnelY, GROVE, groveGround, groveH, groveLayout, GroveMap, groveMap, inLane, LIP_GAP, LIP_GLSL, lipR, MOON, RINGS, SPOKES } from '../../src/modes/bars/grove';

const SEEDS = [0, 1, 7, 123, 4096, 777777];
/** Lo alto que es cada mata a escala 1 (m). */
const TALL: Record<string, number> = { Fern_1: 2.4, Plant_1_Big: 3.7, Clover_1: 1.1, Mushroom_Common: 0.45, Bush_Common: 2, Rock_Medium_1: 2, Rock_Medium_2: 2, Rock_Medium_3: 2, Grass_Wispy_Short: 1, Grass_Common_Short: 1, Grass_Common_Tall: 1.8 };

describe('el reparto del bosque', () => {
  it('con la misma semilla, el mismo; con otra, otro', () => {
    for (const s of SEEDS) expect(groveLayout(s)).toEqual(groveLayout(s));
    expect(groveLayout(1).near).not.toEqual(groveLayout(2).near);
  });
  it('nada flota: todo se apoya en el suelo o un poco hundido', () => {
    for (const s of SEEDS) {
      const L = groveLayout(s);
      for (const p of [...L.near, ...L.far, ...L.low]) {
        const h = groveH(p.x, p.z, s);
        expect(p.y).toBeLessThanOrEqual(h + 1e-9);
        expect(p.y).toBeGreaterThan(h - 0.2);
      }
      // (en cuesta, el pie de los troncos y de las rocas también queda enterrado por abajo)
      for (const p of [...L.near, ...L.far]) for (let a = 0; a < 6; a++) expect(groveH(p.x + Math.cos(a) * 0.35 * p.s, p.z + Math.sin(a) * 0.35 * p.s, s)).toBeGreaterThan(p.y - 0.06);
    }
  });
  it('los árboles, lejos de ti, separados y fuera de la abertura de delante', () => {
    for (const s of SEEDS)
      for (const wide of [false, true]) {
        const L = groveLayout(s, wide), T = [...L.near, ...L.far];
        expect(L.near.length).toBeGreaterThan(24);
        expect(L.far.length).toBeGreaterThan(30);
        T.forEach((t, i) => {
          const r = Math.hypot(t.x, t.z), behind = t.z > 0 && Math.abs(t.x) < t.z * 1.1;
          expect(r).toBeGreaterThan(behind ? GROVE.back : GROVE.trees);
          expect(r).toBeLessThan(GROVE.edge);
          expect(inLane(t.x, t.z)).toBe(false);
          expect(CROWNS[t.n]).toBeTruthy();
          for (const o of T.slice(0, i)) expect(Math.hypot(o.x - t.x, o.z - t.z)).toBeGreaterThan(2.6);
          if (wide && t.z < 0 && t.z > -14) expect(Math.abs(t.x)).toBeGreaterThanOrEqual(9.5); // (con el marcador grande, delante)
        });
      }
  });
  it('ninguna rama baja a la vista: las copas de alrededor empiezan por encima de tu cabeza', () => {
    // (los pinos, que tienen la copa hasta casi el suelo, solo en las filas de detrás)
    for (const s of SEEDS) for (const t of groveLayout(s).near) if (t.n.startsWith('Pine')) expect(Math.hypot(t.x, t.z)).toBeGreaterThan(13);
  });
  it('cerca de ti, solo lo bajo: nada tapa el marcador (a 5 m, desde 1,44 m de alto) ni pisa el charco', () => {
    for (const s of SEEDS)
      for (const p of groveLayout(s).low) {
        const r = Math.hypot(p.x, p.z);
        expect(TALL[p.n], p.n).toBeTruthy();
        expect(r).toBeGreaterThan(GROVE.low - 1e-9);
        if (r < 5.3) expect(TALL[p.n] * p.s).toBeLessThan(1.44);
        if (r < 3.3) expect(TALL[p.n] * p.s).toBeLessThan(0.65);
      }
  });
  it('los rayos de luna, delante y a los lados; la bruma, a ras de suelo; las setas, al pie de los árboles', () => {
    for (const s of SEEDS) {
      const L = groveLayout(s);
      expect(L.shafts.length).toBe(5);
      for (const r of L.shafts) expect(r.z).toBeLessThan(-1);
      for (const w of L.wisps) expect(w.y - groveH(w.x, w.z, s)).toBeLessThan(w.h / 2);
      for (const g of L.glows) expect(Math.min(...L.near.map((t) => Math.hypot(t.x - g.x, t.z - g.z)))).toBeLessThan(1.8);
    }
  });
  it('la luna, en la abertura y no detrás de un tronco', () => {
    expect(Math.hypot(MOON.x, MOON.y, MOON.z)).toBeCloseTo(1, 3);
    for (const d of [3, 8, 15, 22]) expect(inLane((MOON.x / -MOON.z) * d, -d)).toBe(true);
  });
});

describe('el suelo', () => {
  it('llano donde estás y sin escalones', () => {
    for (const s of SEEDS) {
      for (let a = 0; a < 12; a++) for (const r of [0, 1, 3, GROVE.flat]) expect(groveH(Math.cos(a) * r, Math.sin(a) * r, s)).toBeCloseTo(0, 9);
      for (let x = -30; x < 30; x += 1.7) for (let z = -30; z < 30; z += 1.7) expect(Math.abs(groveH(x + 0.2, z, s) - groveH(x, z, s))).toBeLessThan(0.12);
    }
  });
  it('la malla: dos corros de la boca y el resto, a su altura; todos los triángulos, hacia arriba', () => {
    const G = groveGround(7), nr = RINGS.length, row = SPOKES + 1;
    expect(G.pos.length).toBe(3 * nr * row);
    expect(Math.max(...G.idx)).toBe(nr * row - 1);
    expect([...G.rim.slice(0, row)].every((v) => v === 1)).toBe(true);
    expect([...G.rim.slice(row, 2 * row)].every((v) => v === 0.5)).toBe(true);
    expect([...G.rim.slice(2 * row)].every((v) => v === 0)).toBe(true);
    const at = (k: number): [number, number, number] => [G.pos[3 * k], G.pos[3 * k + 1], G.pos[3 * k + 2]];
    for (let k = 2 * row; k < nr * row; k++) {
      const [x, y, z] = at(k);
      expect(y).toBeCloseTo(groveH(x, z, 7), 5);
    }
    for (let t = 0; t < G.idx.length; t += 3) {
      const I = [G.idx[t], G.idx[t + 1], G.idx[t + 2]];
      if (I.some((k) => k < 2 * row)) continue; // (los de la boca los coloca el sombreador)
      const [a, b, c] = I.map(at), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      expect(up).toBeGreaterThan(0);
    }
  });
  it('el mapa: claro donde estás y en la abertura, oscuro al pie de los troncos, con musgo, y la luz de las setas en su sitio', () => {
    for (const s of [0, 7]) {
      const L = groveLayout(s), n = GROVE.map, M = groveMap(L, s), at = (x: number, z: number, c: number): number => M[4 * (Math.floor((z / GROVE.span + 0.5) * n) * n + Math.floor((x / GROVE.span + 0.5) * n)) + c];
      let here = 0, there = 0, k = 0;
      for (let a = 0; a < 40; a++) {
        const r = 0.5 + (a % 8) * 0.35;
        here += at(Math.cos(a) * r, Math.sin(a) * r, 0);
        there += at(Math.cos(a) * 16, Math.sin(a) * 16, 0);
        k++;
      }
      expect(here / k).toBeGreaterThan(120);
      expect(there / k).toBeLessThan(110);
      for (const t of L.near) {
        expect(at(t.x, t.z, 1)).toBeLessThan(110);
        expect(at(t.x, t.z, 2)).toBeGreaterThan(150);
      }
      for (const g of L.glows) expect(at(g.x, g.z, 3)).toBeGreaterThan(200);
      for (let a = 0; a < 12; a++) expect(at(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 1)).toBeGreaterThan(200); // (a tus pies, sin manchas)
    }
  });
  it('hecho a trozos sale igual que de una vez', () => {
    const L = groveLayout(3), M = new GroveMap(L, 3, 48);
    let n = 1;
    while (!M.step(7)) n++;
    expect(n).toBeGreaterThan(8);
    expect(M.out).toEqual(groveMap(L, 3, 48));
  });
});

describe('la boca del remolino', () => {
  const TAU = Math.PI * 2;
  it('el borde comido nunca pasa del canto del embudo', () => {
    for (let a = 0; a < TAU; a += 0.01) {
      expect(lipR(a)).toBeLessThan(0.995);
      expect(lipR(a)).toBeGreaterThan(0.75);
    }
  });
  it('el suelo del borde queda siempre por encima del embudo (si no, asomaba un aro negro)', () => {
    for (const R of [0.05, 0.3, 0.7, FUNNEL.r0])
      for (let a = 0; a < TAU; a += TAU / SPOKES) {
        const q = lipR(a), y0 = R * funnelY(q) + LIP_GAP, y1 = LIP_GAP;
        for (let k = 0; k <= 1; k += 0.1) expect(y0 + (y1 - y0) * k).toBeGreaterThan(R * funnelY(q + (1 - q) * k) + 0.001);
      }
  });
  it('el embudo baja siempre hacia dentro, hasta su fondo', () => {
    expect(funnelY(1)).toBeCloseTo(0, 9);
    expect(funnelY(FUNNEL.rmin)).toBeCloseTo(-FUNNEL.d * (0.65 + 0.35 * (1 - FUNNEL.rmin)), 6);
    for (let r = 0.1; r < 1; r += 0.05) expect(funnelY(r)).toBeLessThan(funnelY(r + 0.05));
  });
  it('el sombreador del suelo hace las mismas cuentas', () => {
    const js = LIP_GLSL.replace(/float (\w+)\(float (\w+)\) \{/g, 'function $1($2) {').replace(/\bsin\(/g, 'Math.sin(').replace(/\bmax\(/g, 'Math.max(');
    const F = new Function(`${js}; return { lipR, funnelY };`)() as { lipR(a: number): number; funnelY(r: number): number };
    for (let a = 0; a < TAU; a += 0.37) expect(F.lipR(a)).toBeCloseTo(lipR(a), 6);
    for (let r = 0.02; r <= 1; r += 0.07) expect(F.funnelY(r)).toBeCloseTo(funnelY(r), 3);
  });
});
