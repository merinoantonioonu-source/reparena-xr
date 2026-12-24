import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MeshStandardMaterial } from '@iwsdk/core';
import { asWindow, LAMP, lampFor, lampLight, lampMesh, LAMPS, lampSpots } from '../../src/env/lamps.js';

/** Los nombres de las piezas de un modelo (la raíz de su escena). */
function names(file: string): string[] {
  const b = readFileSync(new URL(`../../public/models/${file}`, import.meta.url)), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { scenes: { nodes: number[] }[]; nodes: { name: string }[] };
  return J.scenes[0].nodes.map((i) => J.nodes[i].name);
}

describe('las luces de los sitios cuando oscurece', () => {
  it('cada pieza con luz existe en el kit del cementerio', () => {
    const have = new Set(names('kaykit/cementerio.glb'));
    for (const n of Object.keys(LAMPS)) expect(have.has(n), n).toBe(true);
  });

  it('la luz va con su pieza: su sitio, su giro y su tamaño', () => {
    // (la farola cuelga 1 m por delante de su poste)
    const at = (ry: number, s: number) => lampSpots([{ n: 'post_lantern', x: 3, y: 0, z: -4, s, ry }]).find((o) => o.kind === 0)!;
    const a = at(0, 1);
    expect([a.x, a.y, a.z]).toEqual([3, 1.97, -3]);
    const b = at(Math.PI / 2, 0.5);
    expect(b.x).toBeCloseTo(3.5, 5);
    expect(b.y).toBeCloseTo(0.985, 5);
    expect(b.z).toBeCloseTo(-4, 5);
    expect(b.s).toBeCloseTo(a.s / 2, 5);
  });

  it('las velas llevan una llama en cada mecha, y lo que no da luz, nada', () => {
    const v = lampSpots([{ n: 'candle_triple', x: 0, y: 0, z: 0, s: 1, ry: 0 }, { n: 'gravestone', x: 2, y: 0, z: 0, s: 1, ry: 0 }]);
    expect(v.filter((o) => o.kind === 2)).toHaveLength(3);
    expect(v.filter((o) => o.kind === 0)).toHaveLength(1);
    expect(v.every((o) => Math.abs(o.x) < 1)).toBe(true);
  });

  it('el charco de luz, solo en el suelo: el de unas velas sobre un bloque quedaría en el aire', () => {
    const p = (y: number) => lampSpots([{ n: 'candle_triple', x: 0, y, z: 0, s: 0.68, ry: 0 }]).filter((o) => o.kind === 1);
    expect(p(0)).toHaveLength(1);
    expect(p(0)[0].y).toBe(0);
    expect(p(1.2)).toHaveLength(0);
  });

  it('de día, apagadas; al ocaso se encienden y de noche lucen del todo (y con tormenta, también)', () => {
    expect(lampFor('dia', 'claro')).toBe(0);
    expect(lampFor('tarde', 'niebla')).toBe(0);
    expect(lampFor('ocaso', 'claro')).toBeGreaterThan(0.5);
    expect(lampFor('noche', 'claro')).toBe(1);
    expect(lampFor('dia', 'tormenta')).toBeGreaterThan(0.5);
    expect(lampFor('noche', 'lluvia')).toBe(1);
  });

  it('las ventanas se encienden con ellas, sin cambiar de material', () => {
    const m = asWindow(new MeshStandardMaterial()), v = m.version;
    lampLight(1, 0.01);
    expect(m.emissive.r).toBeGreaterThan(m.emissive.b);
    expect(m.emissive.r).toBeCloseTo(1, 5);
    lampLight(0, 0.01);
    expect(m.emissive.getHex()).toBe(0);
    expect(LAMP.uK.value).toBe(0);
    expect(m.version).toBe(v);
  });

  it('todas las de un sitio, en un solo dibujo', () => {
    expect(lampMesh([])).toBeNull();
    const s = lampSpots([{ n: 'candle_triple', x: 0, y: 0, z: 0, s: 1, ry: 0 }, { n: 'lantern_standing', x: 2, y: 0, z: 0, s: 1, ry: 0 }]), im = lampMesh(s)!;
    expect(im.count).toBe(s.length);
    expect(im.geometry.getAttribute('aLamp').count).toBe(s.length);
    expect(im.userData.noInk).toBe(true);
  });
});
