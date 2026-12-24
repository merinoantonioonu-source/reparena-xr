// La veta de la madera (src/style/wood-grain.ts): a lo largo de cada tabla, y cada tabla con su número.
import { describe, expect, it } from 'vitest';
import { BoxGeometry, MeshStandardMaterial, Vector3 } from 'three';
import { grainOf, woody } from '../../src/style/wood-grain.js';

/** Unas tablas sueltas en la misma malla, como en el kit. */
function planks(list: { size: [number, number, number]; at: [number, number, number]; ry?: number }[]): { pos: number[]; idx: number[]; of: number[] } {
  const pos: number[] = [], idx: number[] = [], of: number[] = [];
  list.forEach((p, k) => {
    const g = new BoxGeometry(...p.size);
    if (p.ry) g.rotateY(p.ry);
    g.translate(...p.at);
    const n0 = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    idx.push(...[...g.index!.array].map((i) => i + n0));
    for (let i = 0; i < g.attributes.position.count; i++) of.push(k);
  });
  return { pos, idx, of };
}

describe('la veta de cada tabla', () => {
  it('va por su lado más largo, también en las que están de pie o cruzadas', () => {
    const P = planks([
      { size: [2, 0.05, 0.3], at: [0, 0, 0] },
      { size: [0.15, 1.8, 0.15], at: [3, 0, 0] },
      { size: [2, 0.05, 0.3], at: [0, 0, 3], ry: 0.6 },
    ]), G = grainOf(P.pos, P.idx), axis = (k: number): Vector3 => {
      const i = P.of.indexOf(k);
      return new Vector3(G[4 * i], G[4 * i + 1], G[4 * i + 2]);
    };
    expect(Math.abs(axis(0).x)).toBeGreaterThan(0.99);
    expect(Math.abs(axis(1).y)).toBeGreaterThan(0.99);
    expect(Math.abs(axis(2).dot(new Vector3(Math.cos(0.6), 0, -Math.sin(0.6))))).toBeGreaterThan(0.99);
  });

  it('una tabla, un solo número (todas sus caras); la de al lado, otro bien distinto', () => {
    const P = planks([0, 1, 2, 3, 4].map((k) => ({ size: [2, 0.05, 0.3], at: [0, 0, k * 0.31] }))), G = grainOf(P.pos, P.idx), num = new Map<number, number>();
    P.of.forEach((k, i) => {
      if (num.has(k)) expect(G[4 * i + 3]).toBe(num.get(k));
      else num.set(k, G[4 * i + 3]);
    });
    const N = [...num.values()];
    expect(new Set(N).size).toBe(5);
    for (let i = 1; i < 5; i++) expect(Math.abs(N[i] - N[i - 1])).toBeGreaterThan(0.2);
  });

  it('vale también sin índice', () => {
    const g = new BoxGeometry(3, 0.1, 0.4).toNonIndexed(), G = grainOf(g.attributes.position.array);
    expect(Math.abs(G[0])).toBeGreaterThan(0.99);
  });

  it('todos los materiales de madera comparten el programa', () => {
    const a = woody(new MeshStandardMaterial()), b = woody(new MeshStandardMaterial());
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    const sh = { vertexShader: '#include <project_vertex>', fragmentShader: '#include <color_fragment>', uniforms: {} };
    a.onBeforeCompile(sh as never, null as never);
    expect(sh.vertexShader).toContain('attribute vec4 aGrain');
    expect(sh.fragmentShader).toContain('gNoise');
  });
});
