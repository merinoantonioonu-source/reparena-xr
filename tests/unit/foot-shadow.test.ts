// Las sombras de contacto (src/style/foot-shadow.ts): cada enemigo, la suya, más tenue y más ancha cuanto más alto vuela, y el ajuste
// «Sombras» las quita.
import { beforeEach, describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from '@iwsdk/core';
import { airShade, bodyShadow, FOOT_MAX, FootShadows, foeShadow, footShadow, liftShade, SHADE, shadeCount } from '../../src/style/foot-shadow.js';

// (`blobTexture` dibuja en un lienzo: en las pruebas no hay)
const g2d = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : k === 'createImageData' || k === 'getImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)) }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => g2d }) };

const S = new FootShadows();
/** Pinta las pedidas y devuelve cada una: dónde, medio ancho, medio largo y cuánto se nota. */
function flush(paused = false): { x: number; y: number; z: number; w: number; l: number; k: number }[] {
  S.flush(paused);
  const m = new Matrix4(), a = S.mesh.geometry.attributes.aK, X = new Vector3(), Z = new Vector3(), Y = new Vector3();
  return Array.from({ length: S.mesh.count }, (_, i) => {
    S.mesh.getMatrixAt(i, m);
    m.extractBasis(X, Y, Z);
    return { x: m.elements[12], y: m.elements[13], z: m.elements[14], w: X.length(), l: Z.length(), k: a.getX(i) };
  });
}

beforeEach(() => {
  flush();
  Object.assign(SHADE, { on: true, edge: Infinity, yaw: 0, len: 1 });
});

describe('las sombras de los enemigos', () => {
  it('en el suelo, justo bajo sus pies; volando, más tenue y más ancha, pero nunca desaparece', () => {
    foeShadow(1, -4, 0.4, 0);
    foeShadow(1, -4, 0.4, 1.5);
    foeShadow(1, -4, 0.4, 4);
    foeShadow(1, -4, 0.4, 40);
    const [a, b, c, d] = flush();
    expect(a.x).toBeCloseTo(1);
    expect(a.z).toBeCloseTo(-4);
    expect(a.y).toBeGreaterThan(0); // (un pelo por encima del suelo: no parpadea)
    expect(a.y).toBeLessThan(0.03);
    expect(a.k).toBeGreaterThan(0.85);
    expect(b.k).toBeLessThan(a.k);
    expect(c.k).toBeLessThan(b.k);
    expect(d.k).toBeCloseTo(0.18, 2);
    expect(b.w).toBeGreaterThan(a.w);
    expect(c.w).toBeGreaterThan(b.w);
    expect(airShade(0)).toBeLessThanOrEqual(1);
  });

  it('con el sol bajo se alargan hacia el otro lado, desde los pies; el que vuela, redonda y debajo', () => {
    SHADE.len = 2.3;
    SHADE.yaw = Math.PI / 2; // (hacia +x)
    foeShadow(0, -3, 0.4, 0);
    foeShadow(0, -3, 0.4, 2);
    const [low, high] = flush();
    expect(low.l / low.w).toBeCloseTo(2.3, 2);
    expect(low.x).toBeGreaterThan(0.2);
    expect(low.x - low.l).toBeLessThan(-0.2); // (sin separarse de los pies)
    expect(low.z).toBeCloseTo(-3, 5);
    expect(high.l / high.w).toBeCloseTo(1, 5);
    expect(high.x).toBeCloseTo(0, 5);
  });

  it('más allá del borde del risco o de la isla no hay suelo: sin sombra', () => {
    SHADE.edge = 10;
    foeShadow(0, -9, 0.4, 0);
    foeShadow(0, -11, 0.4, 0);
    expect(shadeCount()).toBe(1);
  });

  it('el caído, un óvalo a lo largo de su cuerpo, caiga hacia donde caiga', () => {
    for (const a of [0, 0.7, 1.6, 2.9]) {
      const bones = Array.from({ length: 9 }, (_, i) => ({ matrixWorld: new Matrix4().setPosition(2 + Math.sin(a) * (i - 4) * 0.2, 0.1, -3 + Math.cos(a) * (i - 4) * 0.2) }));
      bodyShadow(bones, 0.2, 0);
      const [o] = flush();
      expect(o.x).toBeCloseTo(2, 5);
      expect(o.z).toBeCloseTo(-3, 5);
      expect(o.l).toBeGreaterThan(3 * o.w);
    }
  });

  it('al saltar, la de los obstáculos se aclara hasta perderse', () => {
    expect(liftShade(0)).toBe(1);
    expect(liftShade(0.5)).toBeLessThan(0.7);
    expect(liftShade(2)).toBe(0);
  });
});

describe('cuándo se pintan', () => {
  it('el ajuste «Sombras» las quita', () => {
    SHADE.on = false;
    foeShadow(0, -4, 0.4, 0);
    expect(shadeCount()).toBe(0);
    expect(flush()).toHaveLength(0);
    expect(S.mesh.visible).toBe(false);
  });
  it('se piden en cada fotograma: si nadie la pide, se va; en pausa, se quedan las que había', () => {
    foeShadow(0, -4, 0.4, 0);
    expect(flush()).toHaveLength(1);
    expect(flush(true)).toHaveLength(1);
    expect(flush()).toHaveLength(0);
  });
  it('nunca más de las que caben', () => {
    for (let i = 0; i < FOOT_MAX + 20; i++) footShadow(i, 0, 0, 0.3);
    expect(flush()).toHaveLength(FOOT_MAX);
  });
});
