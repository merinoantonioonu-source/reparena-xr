/** Las compuertas de cada sitio: su barro, su desgaste y la tierra pisada delante de la boca. */
import { describe, expect, it } from 'vitest';
import { GATE_DECO, GATE_GROUND, GATE_LOOKS, GATE_PARTS, GATE_PAT, gateDecoPuts, gateLook, groundAt, gateSpot } from '../../src/env/gate-look.js';

describe('las compuertas de cada sitio', () => {
  it('cada entorno de Combate tiene las suyas; uno desconocido, las de la fortaleza', () => {
    for (const k of ['arena', 'nature', 'island', 'cliff', 'sky', 'village', 'cemetery']) expect(GATE_LOOKS[k as keyof typeof GATE_LOOKS]).toBeDefined();
    expect(gateLook('nada')).toBe(GATE_LOOKS.arena);
  });
  it('colores y cantidades con sentido', () => {
    for (const L of Object.values(GATE_LOOKS)) {
      for (const c of [L.dirt, L.ground]) expect(c >= 0 && c <= 0xffffff).toBe(true);
      expect(L.groundA).toBeGreaterThan(0);
      expect(L.groundA).toBeLessThanOrEqual(1);
      expect(L.wear).toBeGreaterThan(0);
      expect(L.wear).toBeLessThanOrEqual(1);
    }
    // (la tierra del cementerio, la más oscura; la de la playa, la más clara)
    const lum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
    const all = Object.values(GATE_LOOKS).map((L) => lum(L.ground));
    expect(lum(GATE_LOOKS.cemetery.ground)).toBe(Math.min(...all));
    expect(lum(GATE_LOOKS.island.ground)).toBe(Math.max(...all));
  });
});

describe('la tierra pisada', () => {
  it('oscura pegada a la base y en la boca; se pierde hacia el jugador y a los lados', () => {
    expect(groundAt(0, 0.55)).toBeGreaterThan(0.5);
    expect(groundAt(0, 2)).toBeGreaterThan(0.2);
    expect(groundAt(0, GATE_GROUND.z1 - 0.1)).toBeLessThan(0.05);
    expect(groundAt(GATE_GROUND.x - 0.1, 3)).toBeLessThan(0.05);
    // (más fuerte cerca de la boca que a 4 m)
    let near = 0, far = 0;
    for (let x = -0.8; x <= 0.8; x += 0.1) {
      near += groundAt(x, 1.2);
      far += groundAt(x, 4);
    }
    expect(near).toBeGreaterThan(far);
  });
  it('siempre entre 0 y 1, y la misma cada vez (el editor y el juego la dibujan igual)', () => {
    for (let x = -GATE_GROUND.x; x <= GATE_GROUND.x; x += 0.37)
      for (let z = GATE_GROUND.z0; z <= GATE_GROUND.z1; z += 0.29) {
        const v = groundAt(x, z);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        expect(groundAt(x, z)).toBe(v);
      }
  });
});

describe('cada sitio, sus compuertas', () => {
  it('cada sitio viste todas las partes y tiene su luz; la fortaleza, las industriales de siempre (tal cual)', () => {
    for (const L of Object.values(GATE_LOOKS)) {
      expect(L.skin.length).toBe(GATE_PARTS.length);
      expect(L.light).toBeGreaterThan(0);
    }
    expect(GATE_LOOKS.arena.skin.every(([, p]) => p === GATE_PAT.tal)).toBe(true);
    for (const k of ['nature', 'village', 'sky', 'island', 'cliff', 'cemetery'] as const) expect(GATE_LOOKS[k].skin.every(([, p]) => p !== GATE_PAT.tal)).toBe(true);
    // (de madera en la hierba; de piedra y hierro en el risco; barrotes en el cementerio; la luz del cementerio, verdosa)
    expect(GATE_LOOKS.nature.skin[1][1]).toBe(GATE_PAT.tablas);
    expect(GATE_LOOKS.cliff.skin[0][1]).toBe(GATE_PAT.piedra);
    expect(GATE_LOOKS.cemetery.skin[1][1]).toBe(GATE_PAT.barrotes);
    const g = GATE_LOOKS.cemetery.light;
    expect((g >> 8) & 255).toBeGreaterThan((g >> 16) & 255);
  });
  it('los adornos, junto a los bloques y nunca en la boca ni en el camino de los que salen', () => {
    for (const list of Object.values(GATE_DECO))
      for (const d of list) {
        expect(Math.abs(d.x)).toBeGreaterThanOrEqual(1.8);
        expect(Math.abs(d.x)).toBeLessThanOrEqual(2.8);
        expect(d.z).toBeLessThanOrEqual(1.2);
      }
    expect(GATE_DECO.arena).toEqual([]);
  });
  it('en el mundo: delante de cada compuerta, de cara a ti; sin los modelos que el kit no trae', () => {
    const gates = [{ x: 0, z: -11 }, { x: -6, z: -9 }, { x: 6, z: -9 }];
    const puts = gateDecoPuts('island', gates);
    expect(puts.length).toBe(GATE_DECO.island.length * 3);
    // (la compuerta del centro mira a +z: lo de x < 0 queda a tu izquierda y lo de z > 0, más cerca de ti)
    const p = puts[0], d = GATE_DECO.island[0];
    expect(p.x).toBeCloseTo(d.x);
    expect(p.z).toBeCloseTo(-11 + d.z);
    // (y cada adorno queda a la misma distancia de su compuerta, gire como gire)
    for (let i = 0; i < puts.length; i++) {
      const g = gates[Math.floor(i / GATE_DECO.island.length)], dd = GATE_DECO.island[i % GATE_DECO.island.length];
      expect(Math.hypot(puts[i].x - g.x, puts[i].z - g.z)).toBeCloseTo(Math.hypot(dd.x, dd.z));
    }
    expect(gateDecoPuts('island', gates, (n) => n !== 'Barrel').every((q) => q.n !== 'Barrel')).toBe(true);
    expect(gateDecoPuts('arena', gates)).toEqual([]);
  });
});

describe('dónde va cada compuerta', () => {
  it('la del centro, enfrente; las otras, a los lados y giradas hacia ti, a la distancia pedida', () => {
    for (const D of [5, 8, 11, 16]) {
      const [l, c, r] = [0, 1, 2].map((i) => gateSpot(i, D));
      expect(c.x).toBeCloseTo(0);
      expect(c.z).toBe(-D);
      expect(c.ry).toBeCloseTo(0);
      expect(l.x).toBeCloseTo(-r.x);
      expect(l.ry).toBeCloseTo(-r.ry);
      expect(r.x).toBeGreaterThan(3.5); // (no se pisan: cada una mide unos 3,4 m con sus pilares)
      // (miran a donde estás tú: su frente, +Z girado, apunta al origen)
      expect(Math.atan2(-r.x, D)).toBeCloseTo(r.ry);
    }
  });
  it('a los 11 m de serie, donde estaban', () => {
    expect(gateSpot(2, 11).x).toBeCloseTo(4.62);
  });
});
