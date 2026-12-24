// Las imágenes de los modelos (src/style/tex-upload.ts): sin darles la vuelta y con su color de verdad, aunque ya se hubieran subido
// (las hojas y la hierba salían del revés y amarillentas según lo que tardasen en cargar).
import { describe, expect, it } from 'vitest';
import { NearestFilter, SRGBColorSpace, Texture } from 'three';
import { modelTexture } from '../../src/style/tex-upload.js';

describe('las imágenes de los modelos', () => {
  it('se ponen al derecho y con su color, y se vuelven a subir', () => {
    const t = new Texture(), v = t.version;
    expect(modelTexture(t)).toBe(t);
    expect(t.flipY).toBe(false);
    expect(t.colorSpace).toBe(SRGBColorSpace);
    expect(t.version).toBeGreaterThan(v);
  });
  it('la que ya está bien no se vuelve a subir', () => {
    const t = modelTexture(new Texture()), v = t.version;
    modelTexture(t);
    expect(t.version).toBe(v);
  });
  it('una paleta pequeña, sin suavizar', () => {
    const t = modelTexture(new Texture(), true);
    expect(t.magFilter).toBe(NearestFilter);
    expect(t.generateMipmaps).toBe(false);
  });
});
