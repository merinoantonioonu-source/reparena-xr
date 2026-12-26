// La cabeza fantasma de los abdominales (public/models/cabeza.glb, la hace tests/cabeza-glb.mjs; pedido del usuario: «el dibujo es muy poco
// realista y tosco»): que sea del tamaño de una persona, con el origen entre los ojos (ahí van los tuyos), con lo que lee su sombreador
// y con pocos triángulos; y que parpadee como una persona.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ghostPulse } from '../../src/modes/arcs/ghost-pulse.js';
// @ts-expect-error (herramienta del taller, sin tipos)
import { acc, readGlb } from '../enemigos/glb.mjs';

const G = readGlb(fs.readFileSync('public/models/cabeza.glb'));
const node = (n: string): { mesh: number; extras?: Record<string, number> } => G.j.nodes.find((q: { name: string }) => q.name === n);
const get = (n: string, a: string): Float64Array => acc(G, G.j.meshes[node(n).mesh].primitives[0].attributes[a]);
const tris = (n: string): number => G.j.accessors[G.j.meshes[node(n).mesh].primitives[0].indices].count / 3;

describe('la cabeza', () => {
  it('trae la de cerca y la de lejos, con lo que lee el sombreador, y no pesa', () => {
    for (const n of ['cabeza', 'lejos']) expect(Object.keys(G.j.meshes[node(n).mesh].primitives[0].attributes).sort(), n).toEqual(['NORMAL', 'POSITION', '_FLOW', '_LID', '_MARK']);
    expect(tris('cabeza')).toBeLessThan(8000);
    expect(tris('lejos')).toBeLessThan(2000);
    expect(G.j.images ?? []).toEqual([]);
  });

  it('del tamaño de una persona, derecha y mirando a +z, con el origen entre los ojos', () => {
    for (const n of ['cabeza', 'lejos']) {
      const P = get(n, 'POSITION'), K = get(n, '_MARK'), B = [9, 9, 9, -9, -9, -9], eyes: number[][] = [];
      for (let i = 0; i < P.length / 3; i++) {
        const p = [P[3 * i], P[3 * i + 1], P[3 * i + 2]], solid = K[4 * i + 3] > 0.97; // (la cabeza; el cuello se esfuma)
        if (solid) p.forEach((v, c) => ((B[c] = Math.min(B[c], v)), (B[c + 3] = Math.max(B[c + 3], v))));
        if (K[4 * i + 1] > 0.9) eyes.push(p);
      }
      expect(B[3] - B[0], `${n}: ancho (de oreja a oreja)`).toBeGreaterThan(0.15);
      expect(B[3] - B[0], `${n}: ancho`).toBeLessThan(0.21);
      expect(B[4], `${n}: de los ojos a la coronilla`).toBeGreaterThan(0.09);
      expect(B[4], `${n}: de los ojos a la coronilla`).toBeLessThan(0.15);
      expect(B[5], `${n}: la nariz, por delante`).toBeGreaterThan(0.02);
      expect(B[2], `${n}: la nuca, por detrás`).toBeLessThan(-0.12);
      // los ojos, uno a cada lado, a la altura del origen y separados como los de una persona
      const [l, r] = [-1, 1].map((s) => eyes.filter((p) => p[0] * s > 0)).map((q) => [0, 1, 2].map((c) => q.reduce((t, p) => t + p[c] / q.length, 0)));
      expect(r[0] - l[0], `${n}: entre los ojos`).toBeGreaterThan(0.052);
      expect(r[0] - l[0], `${n}: entre los ojos`).toBeLessThan(0.068);
      for (const e of [l, r]) for (const c of [1, 2]) expect(Math.abs(e[c]), n).toBeLessThan(0.016);
    }
  });

  it('el párpado baja de verdad: lo que cierra cubre el ojo entero, y solo se mueve lo de alrededor de los ojos', () => {
    const P = get('cabeza', 'POSITION'), L = get('cabeza', '_LID'), lid = node('cabeza').extras!.lid, r = node('cabeza').extras!.r;
    let down = 0, away = 0;
    for (let i = 0; i < P.length / 3; i++) {
      down = Math.max(down, -L[3 * i + 1] * lid);
      const l = Math.hypot(L[3 * i], L[3 * i + 1], L[3 * i + 2]) * lid;
      if (Math.hypot(Math.abs(P[3 * i]) - node('cabeza').extras!.eye, P[3 * i + 1]) > 0.036) away = Math.max(away, l);
    }
    expect(down).toBeGreaterThan(0.45 * r); // (el de arriba baja más de medio ojo; el resto lo sube el de abajo)
    expect(away).toBeLessThan(0.0015);
  });
});

describe('su pulso', () => {
  it('parpadea como una persona: de 15 a 30 veces por minuto, cierra del todo, nunca a compás y nunca con los ojos cerrados', () => {
    const at: number[] = [];
    let shut = 0, was = 0, longest = 0, from = 0;
    for (let t = 0; t < 600; t += 1 / 72) {
      const { lid, glow } = ghostPulse(t);
      expect(lid).toBeGreaterThanOrEqual(0);
      expect(lid).toBeLessThanOrEqual(1);
      expect(glow).toBeGreaterThan(0.85);
      expect(glow).toBeLessThanOrEqual(1.0001);
      if (lid > 0.5 && was <= 0.5) at.push(t), (from = t);
      if (lid > 0.5) longest = Math.max(longest, t - from), (shut += 1 / 72);
      was = lid;
    }
    expect(at.length / 10).toBeGreaterThan(15);
    expect(at.length / 10).toBeLessThan(30);
    expect(longest).toBeLessThan(0.25);
    expect(shut / 600).toBeLessThan(0.06);
    const gaps = at.slice(1).map((t, i) => t - at[i]), long = gaps.filter((g) => g > 1);
    expect(Math.max(...gaps)).toBeLessThan(6);
    expect(Math.max(...long) - Math.min(...long)).toBeGreaterThan(1.5); // (nunca a compás)
  });

  it('el temblor es un instante: una franja estrecha que se corre un centímetro y vuelve', () => {
    let on = 0;
    for (let t = 0; t < 600; t += 1 / 72) {
      const { dx, w, y } = ghostPulse(t);
      if (dx) on++;
      expect(Math.abs(dx)).toBeLessThan(0.012);
      expect(w).toBeGreaterThan(0.019);
      expect(w).toBeLessThan(0.041);
      expect(y).toBeGreaterThan(-0.15);
      expect(y).toBeLessThan(0.13);
    }
    expect(on / (600 * 72)).toBeGreaterThan(0.01);
    expect(on / (600 * 72)).toBeLessThan(0.12);
  });
});
