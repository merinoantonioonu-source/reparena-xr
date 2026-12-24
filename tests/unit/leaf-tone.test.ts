// El tono de las hojas (src/style/leaf-tone.ts): la copa, más oscura por dentro y por debajo que por fuera y arriba.
import { describe, expect, it } from 'vitest';
import { MeshStandardMaterial } from 'three';
import { LEAF, leafOf, leafTone } from '../../src/style/leaf-tone.js';
import { sway } from '../../src/style/wind.js';
import { mulberry } from '../../src/scene-assets/arena.scene-asset.js';

/** Una copa: muchas hojas sueltas (triángulos) repartidas en una bola de 2 m de radio, a 6 m de alto. */
function crown(n = 900): { pos: number[]; r: number[]; y: number[] } {
  const R = mulberry(5), pos: number[] = [], r: number[] = [], y: number[] = [];
  while (pos.length < 9 * n) {
    const x = 4 * R() - 2, h = 4 * R() - 2, z = 4 * R() - 2, d = Math.hypot(x, h, z);
    if (d > 2) continue;
    pos.push(x, 6 + h, z, x + 0.05, 6 + h, z, x, 6 + h + 0.05, z);
    for (let k = 0; k < 3; k++) r.push(d), y.push(h);
  }
  return { pos, r, y };
}
const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / a.length;

describe('lo despejado que está cada hoja', () => {
  const C = crown(), L = leafOf(C.pos), open = (f: (i: number) => boolean): number => mean(C.r.map((_, i) => i).filter(f).map((i) => L[4 * i]));
  it('metida en la copa, a la sombra; en el borde de arriba, a la luz', () => {
    expect(open((i) => C.r[i] < 0.7)).toBeLessThan(110);
    expect(open((i) => C.r[i] > 1.8 && C.y[i] > 1.2)).toBeGreaterThan(200);
  });
  it('por debajo, más oscura que por arriba', () => {
    expect(open((i) => C.r[i] > 1.7 && C.y[i] < -1.2)).toBeLessThan(open((i) => C.r[i] > 1.7 && C.y[i] > 1.2) - 60);
  });
  it('la altura va del pie (0) a la punta (255), y el cuarto dato es siempre 0', () => {
    const h = C.r.map((_, i) => L[4 * i + 2]);
    expect(Math.min(...h)).toBe(0);
    expect(Math.max(...h)).toBe(255);
    for (let i = 3; i < L.length; i += 4) expect(L[i]).toBe(0);
  });
  it('cada ramita, su número: el mismo en todos sus vértices', () => {
    for (let t = 0; t < 30; t++) expect([L[12 * t + 5], L[12 * t + 9]]).toEqual([L[12 * t + 1], L[12 * t + 1]]);
    expect(new Set(Array.from({ length: 30 }, (_, t) => L[12 * t + 1])).size).toBeGreaterThan(20);
  });
  it('una malla vacía no rompe nada', () => {
    expect(leafOf([])).toHaveLength(0);
  });
});

describe('el material', () => {
  it('se pone encima del viento sin quitarlo, y todos comparten el programa', () => {
    const a = leafTone(sway(new MeshStandardMaterial(), 'leaf'), 'crown'), b = leafTone(sway(new MeshStandardMaterial(), 'low'), 'low');
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.customProgramCacheKey()).not.toBe(sway(new MeshStandardMaterial(), 'leaf').customProgramCacheKey());
    const sh = { vertexShader: '#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <color_fragment>', uniforms: {} as Record<string, { value: { x: number; y: number; z: number; w: number } }> };
    b.onBeforeCompile(sh as never, null as never);
    expect(sh.vertexShader).toContain('windSway');
    expect(sh.vertexShader).toContain('vLeaf');
    const u = sh.uniforms.uLeaf.value;
    expect([u.x, u.y, u.z, u.w]).toEqual([...LEAF.low]);
  });
});
