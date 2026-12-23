// Los Arcos, de cada sitio: la pasarela, las farolas y salir por la compuerta (src/modes/arcs/track-look.ts).
import { describe, expect, it } from 'vitest';
import { GATE_LOOKS, GATE_PAT } from '../../src/env/gate-look.js';
import { ARC_PARTS, ARCS_LOOKS, arcsLook, bladeHold, EMERGE, emergeLight, emergeScale, gateClear, lampAt, onTrack, TRACK, TRACK_LOOP, trackSize } from '../../src/modes/arcs/track-look.js';

describe('lo de cada sitio', () => {
  it('todos los sitios con compuerta tienen sus Arcos, con todas sus partes', () => {
    expect(Object.keys(ARCS_LOOKS).sort()).toEqual(Object.keys(GATE_LOOKS).sort());
    for (const L of Object.values(ARCS_LOOKS)) {
      expect(L.skin).toHaveLength(ARC_PARTS.length);
      for (const [, p] of L.skin) expect(Object.values(GATE_PAT)).toContain(p);
      // (el dibujo de la cinta se repite cada 40 m: las láminas caben justas y no salta al dar la vuelta)
      expect(Math.abs(TRACK_LOOP / L.slat - Math.round(TRACK_LOOP / L.slat))).toBeLessThan(1e-9);
    }
    expect(arcsLook('nada')).toBe(ARCS_LOOKS.arena);
  });
});

describe('las medidas de la pasarela', () => {
  it('caben los arcos más anchos y las farolas, y nada se sale de la cinta', () => {
    for (const w of [140, 200, 260, 320]) {
      const S = trackSize(11, w), hw = Math.min(1.6, Math.max(1.1, w / 200));
      expect(S.lampX - 0.1).toBeGreaterThan(1.1 * hw + 0.14); // (la farola, por fuera de los pies del arco)
      expect(S.half).toBeGreaterThan(S.lampX + 0.1);
      expect(TRACK.padW).toBeLessThan(S.half - 0.5); // (se ve correr la cinta a los lados de la plataforma)
      expect(S.gap * S.lamps).toBeCloseTo(S.z1 - S.z0 - 0.3);
    }
  });
  it('empieza pasado el umbral de la compuerta, a la distancia que sea', () => {
    for (const D of [6, 11, 25]) {
      const S = trackSize(D, 200);
      expect(S.z0).toBeCloseTo(-D + 1);
      expect(S.gap).toBeGreaterThan(1.2);
      expect(S.gap).toBeLessThan(3.6);
    }
  });
  it('las farolas corren con la cinta, a distancia fija, y salen y se recogen en sus extremos', () => {
    const S = trackSize(11, 200);
    let up = 0;
    for (let s = 0; s < 30; s += 0.37) {
      const z = Array.from({ length: S.lamps }, (_, i) => lampAt(i, s, S)).sort((a, b) => a.z - b.z);
      for (let i = 1; i < z.length; i++) expect(z[i].z - z[i - 1].z).toBeCloseTo(S.gap);
      expect(z[0].z).toBeGreaterThan(S.z0);
      expect(z[z.length - 1].z).toBeLessThan(S.z1);
      up = Math.max(up, z[0].up);
      // (al lado tuyo, siempre enteras)
      for (const l of z) if (l.z > -5 && l.z < 0.8) expect(l.up).toBe(1);
    }
    expect(lampAt(0, 0, S).up).toBeCloseTo(0);
    expect(lampAt(0, 1, S).z - lampAt(0, 0.4, S).z).toBeCloseTo(0.6);
  });
});

describe('salir por la compuerta', () => {
  it('caben por la boca y se abren del todo poco después', () => {
    for (const half of [1.23, 1.5, 1.9]) {
      expect(emergeScale(-1.5, half) * half).toBeLessThanOrEqual(EMERGE.halfW + 1e-9);
      expect(emergeScale(0.4, half) * half).toBeLessThanOrEqual(EMERGE.halfW + 1e-9);
      expect(emergeScale(1.8, half)).toBe(1);
    }
    expect(emergeScale(-1, 0.8)).toBe(1); // (lo que ya cabe no se estrecha)
    expect(emergeLight(0)).toBe(0);
    expect(emergeLight(1.2)).toBe(1);
  });
  it('la compuerta aguanta abierta hasta que lo que sale la deja libre', () => {
    expect(gateClear(2.5)).toBeGreaterThan(0.75 / 2.5);
    expect(gateClear(2.5, 6)).toBeCloseTo(gateClear(2.5) + 6 / 2.5);
    // (la cuchilla, desde la mano: llega cuando llegaría lo que sale del túnel)
    expect(bladeHold(2.5) + (11 - 0.9) / 2.5).toBeCloseTo((11 + EMERGE.in - 0.9) / 2.5);
  });
  it('ninguna planta en medio de la pasarela', () => {
    const S = trackSize(11, 200);
    expect(onTrack(0, -4, S)).toBe(true);
    expect(onTrack(2.2, -4, S)).toBe(true);
    expect(onTrack(4, -4, S)).toBe(false);
    expect(onTrack(0, 4, S)).toBe(false);
  });
});
