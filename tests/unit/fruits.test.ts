// Las frutas de todo el juego (public/models/frutas.glb, las esculpe tests/frutas-glb.mjs; pedido del usuario: «las frutas en todo el juego,
// que son horrorosas y poligonales»): cada una, de una sola pieza —un dibujo— con su versión de lejos colgando, con lo que lee su piel
// en cada vértice, redonda de verdad (sin caras a la vista) y sin pasarse de triángulos.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KIT_MODELS } from '../../src/modes/trek/plat/pieces.js';
import { FRUIT_NET, FRUIT_TYPE } from '../../src/style/fruit-skin.js';
// @ts-expect-error (herramienta del taller, sin tipos)
import { acc, readGlb } from '../enemigos/glb.mjs';
// @ts-expect-error (herramienta del taller, sin tipos)
import { DE, RED } from '../frutas/forma.mjs';

const G = readGlb(fs.readFileSync('public/models/frutas.glb'));
interface Mesh {
  n: number;
  tris: number;
  P: Float64Array;
  N: Float64Array;
  I: Float64Array;
  kind: Set<number>;
  ink: { min: number; max: number };
  has: string[];
}
const read = (m: number): Mesh => {
  const prims = G.j.meshes[m].primitives, A = prims[0].attributes, at = (k: string): Float64Array => acc(G, A[k]), P = at('POSITION'), H = at('_HIDE'), O = at('_OUTN'), I = acc(G, prims[0].indices) as Float64Array, kind = new Set<number>(), ink = { min: 9, max: 0 };
  expect(prims.length).toBe(1);
  for (let i = 0; i < P.length / 3; i++) {
    kind.add(Math.round(H[4 * i + 3] * 15.9375));
    const l = Math.hypot(O[3 * i], O[3 * i + 1], O[3 * i + 2]);
    ink.min = Math.min(ink.min, l), (ink.max = Math.max(ink.max, l));
  }
  return { n: P.length / 3, tris: I.length / 3, P, N: at('NORMAL'), I, kind, ink, has: Object.keys(A).sort() };
};
const top = new Map<string, { near: Mesh; far: Mesh }>(
  G.j.scenes[0].nodes.map((i: number) => {
    const q = G.j.nodes[i], kids = (q.children ?? []).map((c: number) => G.j.nodes[c]);
    expect(kids.map((c: { name: string }) => c.name), q.name).toEqual(['lejos']);
    // (sin mover ni girar: las dos versiones, una encima de la otra)
    for (const n of [q, ...kids]) expect(n.translation ?? n.rotation ?? n.scale ?? n.matrix, n.name).toBeUndefined();
    return [q.name, { near: read(q.mesh), far: read(kids[0].mesh) }];
  }),
);
const box = (P: Float64Array): number[] => [0, 1, 2, 0, 1, 2].map((c, k) => { let v = k < 3 ? 9 : -9; for (let i = c; i < P.length; i += 3) v = k < 3 ? Math.min(v, P[i]) : Math.max(v, P[i]); return v; });

describe('las frutas', () => {
  it('están las diez de siempre, con todo lo que lee su piel y sin texturas propias', () => {
    expect([...top.keys()].sort()).toEqual([...KIT_MODELS.food].sort());
    for (const [name, f] of top) for (const m of [f.near, f.far]) expect(m.has, name).toEqual(['COLOR_0', 'NORMAL', 'POSITION', '_BODY', '_HIDE', '_OUTN']);
    expect(G.j.images ?? []).toEqual([]);
    expect(G.j.materials.length).toBe(1);
  });

  it('de cerca, con triángulos de sobra para que no se le vean las caras; de lejos, con muchos menos; nunca más de la cuenta', () => {
    for (const [name, { near, far }] of top) {
      const [most, few] = name === 'Grapes' ? [8300, 1400] : name === 'Pineapple' ? [4600, 1250] : [2700, 480];
      expect(near.tris, name).toBeGreaterThan(1700);
      expect(near.tris, name).toBeLessThan(most);
      expect(far.tris, `${name}, de lejos`).toBeLessThan(few);
      expect(far.tris, `${name}, de lejos`).toBeLessThan(near.tris / 3.5);
    }
  });

  it('lisas: entre los tres vértices de una cara, la luz apenas cambia (nada de facetas), y todas miran hacia fuera', () => {
    for (const [name, { near: m }] of top) {
      let out = 0, sharp = 0;
      for (let t = 0; t < m.I.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => 3 * m.I[t + k]), v = (i: number, j: number): number[] => [0, 1, 2].map((k) => m.P[j + k] - m.P[i + k]), u = v(a, b), w = v(a, c), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const dot = (i: number, q: ArrayLike<number>, j = 0): number => m.N[i] * q[j] + m.N[i + 1] * q[j + 1] + m.N[i + 2] * q[j + 2];
        if (dot(a, n) + dot(b, n) + dot(c, n) > 0) out++;
        if (Math.min(dot(a, m.N, b), dot(b, m.N, c), dot(a, m.N, c)) < 0.35) sharp++;
      }
      expect(out / m.tris, `${name}: caras del derecho`).toBeGreaterThan(0.985);
      expect(sharp / m.tris, `${name}: aristas`).toBeLessThan(0.2);
    }
  });

  it('la de lejos ocupa lo mismo que la de cerca (no salta al cambiar una por otra) y las dos se apoyan en su base', () => {
    for (const [name, { near, far }] of top) {
      const a = box(near.P), b = box(far.P);
      for (let k = 0; k < 6; k++) expect(Math.abs(a[k] - b[k]), `${name}, lado ${k}`).toBeLessThan(0.02);
      expect(Math.abs(a[1]), name).toBeLessThan(0.001);
    }
  });

  it('su tinta, más fina que la de lo demás (con la de serie, el rabillo, las hojas y las uvas se volvían un borrón negro)', () => {
    for (const [name, { near, far }] of top) for (const m of [near, far]) {
      expect(m.ink.min, name).toBeGreaterThan(0.2);
      expect(m.ink.max, name).toBeLessThan(0.65);
    }
  });

  it('el taller y la piel dicen lo mismo: de qué es cada cosa y dónde van las pepitas de la fresa y los ojos de la piña', () => {
    expect(Object.values(DE).sort()).toEqual(Object.values(FRUIT_TYPE).sort());
    for (const [a, b] of [[RED.fresa, FRUIT_NET.berry], [RED.pina, FRUIT_NET.pine]] as const) expect([a.n, a.r, a.s]).toEqual([...b]);
    const T = FRUIT_TYPE, want: Record<string, number[]> = { Apple: [T.apple, T.leaf, T.stem], Orange: [T.citrus], Lemon: [T.citrus], Pear: [T.pear, T.stem], Cherries: [T.cherry, T.stem], Strawberry: [T.berry, T.leaf], Pineapple: [T.pine, T.spike], Watermelon: [T.melon], Banana: [T.banana], Grapes: [T.grape, T.stem] };
    for (const [name, l] of Object.entries(want)) for (const k of l) for (const m of [top.get(name)!.near, top.get(name)!.far]) expect(m.kind.has(k), `${name}: ${k}`).toBe(true);
  });
});
