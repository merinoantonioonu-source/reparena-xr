// Los objetos de escena hechos en código: deterministas (el editor y el juego los evalúan por separado) y con las partes
// que mueve el juego; la compuerta, con lo fijo junto en pocas mallas (una por material).
import { describe, expect, it } from 'vitest';
import type { Mesh, Object3D } from '@iwsdk/core';
import { createGate } from '../../src/scene-assets/gate.scene-asset.js';
import { createArc, shapeArc } from '../../src/scene-assets/arc.scene-asset.js';
import { createComicValley } from '../../src/scene-assets/comic-valley.scene-asset.js';

const meshes = (o: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  o.traverse((c) => {
    if ((c as Mesh).isMesh) out.push(c as Mesh);
  });
  return out;
};

describe('la compuerta', () => {
  it('lleva las partes que mueve el juego', () => {
    const g = createGate();
    for (const n of ['door-left', 'door-right', 'beacon-spin', 'beacon-body']) expect(g.getObjectByName(n), n).toBeTruthy();
    let beams = 0, spots = 0;
    g.traverse((o) => {
      if (o.name === 'beacon-beam') beams++;
      if (o.name === 'beacon-spot') spots++;
    });
    expect(beams).toBe(2);
    expect(spots).toBe(2); // (las manchas de luz que los haces barren por el suelo)
  });
  it('lo fijo va junto: pocas mallas que pintar', () => {
    const n = meshes(createGate()).length;
    expect(n).toBeLessThanOrEqual(12); // (lo fijo, 4 —con todas sus partes en un material—; una por puerta; la baliza con sus haces y sus manchas, 5; y la tierra pisada)
  });
  it('es igual cada vez (determinista)', () => {
    const a = meshes(createGate()).map((m) => m.geometry.attributes.position.count);
    const b = meshes(createGate()).map((m) => m.geometry.attributes.position.count);
    expect(a).toEqual(b);
  });
});

describe('el valle de cómic', () => {
  it('sale igual cada vez (el azar de RepArena con su semilla)', () => {
    const p = (o: Object3D) => Array.from((o.getObjectByName('valley-land') as Mesh).geometry.attributes.position.array.slice(0, 30));
    expect(p(createComicValley())).toEqual(p(createComicValley()));
  });
});

describe('los arcos', () => {
  // (la cortina va en metros en su propia malla: de dónde a dónde llega de alto)
  const span = (a: ReturnType<typeof createArc>): [number, number] => {
    const g = a.curtain.geometry;
    g.computeBoundingBox();
    return [a.curtain.position.y + g.boundingBox!.min.y, a.curtain.position.y + g.boundingBox!.max.y];
  };
  it('el arco lleva la barra, la cortina y los rayitos que mueve el juego', () => {
    const a = createArc(1.4, 2.55, 0.2, false, 1.2);
    expect(a.bar.position.y).toBe(1.4);
    expect(a.bar.rotation.z).toBe(0.2);
    expect(a.lines).toHaveLength(2);
    expect(a.ends).toHaveLength(2);
    expect(a.saws).toHaveLength(0);
    // (tapa de la barra —inclinada— para arriba, hasta el dintel)
    const [y0, y1] = span(a);
    expect(y0).toBeGreaterThan(1.4 - 1.2 * Math.tan(0.2) - 0.1);
    expect(y0).toBeLessThan(1.4);
    expect(y1).toBeGreaterThan(2.2);
  });
  it('la valla baja lleva tres sierras y la cortina hasta el suelo', () => {
    const a = createArc(0.14, 2.55, 0, true);
    expect(a.saws).toHaveLength(3);
    const [y0, y1] = span(a);
    expect(y0).toBeLessThan(0.06);
    expect(y1).toBeLessThan(0.2);
  });
  it('se recoloca sin crear nada: el mismo arco sirve para otra altura, otra inclinación y otro ancho', () => {
    const a = createArc(1.4, 2.55, 0.2), geos = meshes(a.grp).map((m) => m.geometry);
    shapeArc(a, 0.9, -0.3, 1.2);
    expect(meshes(a.grp).map((m) => m.geometry)).toEqual(geos); // (la tinta y el sombreado cuelgan de sus mallas)
    expect(a.bar.position.y).toBe(0.9);
    expect(a.bar.rotation.z).toBe(-0.3);
    const b = createArc(0.9, 2.55, -0.3, false, 1.2), P = (m: Mesh): number[] => Array.from(m.geometry.attributes.position.array).map((v) => Math.round(v * 1e3) / 1e3);
    expect(P(a.curtain)).toEqual(P(b.curtain));
  });
  it('es igual cada vez (determinista)', () => {
    const n = (o: Object3D) => meshes(o).map((m) => m.geometry.attributes.position.count);
    expect(n(createArc(1.1, 2.55, 0.3).grp)).toEqual(n(createArc(1.1, 2.55, 0.3).grp));
  });
});
