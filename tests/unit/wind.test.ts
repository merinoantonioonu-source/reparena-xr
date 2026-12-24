// El viento (src/style/wind.ts): más con lluvia y tormenta, parado en pausa, y sin que nada se separe del suelo ni de su tronco.
import { describe, expect, it } from 'vitest';
import { MeshStandardMaterial } from 'three';
import { GUST, GUST_LOOP, stepGust, sway, SWAYS, swayVertex, windFor } from '../../src/style/wind.js';

describe('la fuerza del viento', () => {
  it('con lluvia sopla más que despejado, y con tormenta, más todavía; con niebla, casi nada', () => {
    expect(windFor('niebla')).toBeLessThan(windFor('claro'));
    expect(windFor('claro')).toBeLessThan(windFor('lluvia'));
    expect(windFor('lluvia')).toBeLessThan(windFor('tormenta'));
  });
  it('en lo alto (el risco, las islas) sopla más; con la tormenta roja, como en un temporal', () => {
    expect(windFor('claro', 'cliff')).toBeGreaterThan(windFor('claro'));
    expect(windFor('claro', '', 1)).toBeCloseTo(windFor('tormenta'), 6);
    expect(windFor('tormenta', '', 1)).toBeCloseTo(windFor('tormenta'), 6);
  });
});

describe('el reloj del viento', () => {
  it('en pausa (sin paso de tiempo) no se mueve; luego sigue donde estaba', () => {
    stepGust(0.1, 0.6);
    const t = GUST.uT.value, k = GUST.uK.value;
    stepGust(0, 0.6);
    expect(GUST.uT.value).toBe(t);
    expect(GUST.uK.value).toBe(k);
    stepGust(0.1, 0.6);
    expect(GUST.uT.value).toBeGreaterThan(t);
  });
  it('cambia de fuerza poco a poco, y la racha de un reto se nota enseguida y se va', () => {
    GUST.uK.value = 0.6;
    stepGust(0.1, 2.7);
    expect(GUST.uK.value).toBeLessThan(0.9);
    for (let i = 0; i < 100; i++) stepGust(0.1, 0.6);
    expect(GUST.uK.value).toBeCloseTo(0.6, 2);
    for (let i = 0; i < 6; i++) {
      GUST.push = 1;
      stepGust(0.1, 0.6);
    }
    expect(GUST.uK.value).toBeGreaterThan(2);
    expect(GUST.push).toBe(0); // (se pide en cada fotograma)
    for (let i = 0; i < 100; i++) stepGust(0.1, 0.6);
    expect(GUST.uK.value).toBeCloseTo(0.6, 2);
  });
  it('da la vuelta sin salto: todas las frecuencias caben enteras en ella', () => {
    const src = swayVertex('void main() {\n#include <project_vertex>\n}')!, all = [...src.matchAll(/uWindT \* ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(all.length).toBeGreaterThan(4);
    for (const w of all) expect((w * GUST_LOOP) / (2 * Math.PI)).toBeCloseTo(Math.round((w * GUST_LOOP) / (2 * Math.PI)), 6);
    GUST.uT.value = GUST_LOOP - 0.01;
    stepGust(0.1, 0.6);
    expect(GUST.uT.value).toBeLessThan(1);
  });
});

describe('lo que se mece', () => {
  it('el tronco y su copa se doblan igual: no se separan', () => {
    expect(SWAYS.leaf.slice(0, 2)).toEqual(SWAYS.bark.slice(0, 2));
    expect(SWAYS.bark[2]).toBe(0); // (y al tronco no le tiembla nada)
  });
  it('se mete en el sombreador antes de proyectar; si no encuentra dónde, lo deja quieto', () => {
    expect(swayVertex('void main() {}')).toBeNull();
    const v = swayVertex('void main() {\n#include <project_vertex>\n}')!;
    expect(v).not.toContain('#include <project_vertex>');
    expect(v.indexOf('windSway( mvPosition.xyz')).toBeLessThan(v.indexOf('modelViewMatrix * mvPosition'));
  });
  it('todos comparten el programa: solo cambia cuánto', () => {
    const a = sway(new MeshStandardMaterial(), 'low'), b = sway(new MeshStandardMaterial(), 'palm');
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.userData.sway).toBe('low');
    const sh = { vertexShader: '#include <project_vertex>', fragmentShader: '', uniforms: {} as Record<string, { value: { x: number } }> };
    b.onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.uSway.value.x).toBe(SWAYS.palm[0]);
    expect(sh.uniforms.uWindT).toBe(GUST.uT);
  });
});
