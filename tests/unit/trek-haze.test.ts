// La Travesía, más real (src/modes/trek/haze.ts y las texturas de las hojas): cada foto de fondo tiene el color de su
// horizonte (el césped se funde con él y la neblina tira hacia él); la neblina queda entre la de siempre y ese color; los
// árboles, arbustos y rocas tienen su sombra de contacto (las flores y la hierba, no); y en las texturas de hojas y flores,
// los huecos transparentes ya no son blancos (al reducirse con la distancia, las copas se veían blanquecinas).
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { blobR, hazeFog, PANO_HAZE } from '../../src/modes/trek/haze.js';
import { WORLDS } from '../../src/modes/trek/plat/worlds.js';

describe('el horizonte de cada foto', () => {
  it('todas las fotos de la Travesía tienen el suyo', () => {
    for (const W of WORLDS) for (const B of W.biomes) expect(PANO_HAZE[B.pano], `${W.key}: ${B.pano}`).toBeDefined();
  });
  it('la neblina, entre la de siempre y el horizonte de la foto', () => {
    expect(hazeFog('bosque', 0xc4dcea, 0)).toBe(0xc4dcea);
    expect(hazeFog('bosque', 0xc4dcea, 1)).toBe(PANO_HAZE.bosque);
    expect(hazeFog('desconocida', 0x123456)).toBe(0x123456);
    const m = hazeFog('bosque', 0xc4dcea);
    for (const sh of [16, 8, 0]) {
      const c = (m >> sh) & 255, a = (0xc4dcea >> sh) & 255, b = (PANO_HAZE.bosque >> sh) & 255;
      expect(c).toBeGreaterThanOrEqual(Math.min(a, b));
      expect(c).toBeLessThanOrEqual(Math.max(a, b));
    }
  });
});

describe('las sombras de contacto', () => {
  it('bajo árboles, arbustos y rocas (más anchas bajo los árboles); bajo las flores y la hierba, no', () => {
    expect(blobR('CommonTree_4')).toBeGreaterThan(blobR('Bush_Common'));
    expect(blobR('Pine_2')).toBeGreaterThan(0);
    expect(blobR('DeadTree_1')).toBeGreaterThan(0);
    expect(blobR('Rock_Medium_2')).toBeGreaterThan(0);
    expect(blobR('Flower_3_Group')).toBe(0);
    expect(blobR('Grass_Common_Tall')).toBe(0);
  });
});

describe('las texturas de hojas y flores', () => {
  for (const f of ['leaves', 'leaves_tree', 'leaves_pine', 'leaves_bush', 'flowers'])
    it(`${f}: los huecos transparentes, del color de la hoja (no blancos)`, async () => {
      const { data } = await sharp(`public/models/tex/nature/${f}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let n = 0, white = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] >= 128) continue;
        n++;
        if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) white++;
      }
      expect(n).toBeGreaterThan(0);
      expect(white / n).toBeLessThan(0.01);
    });
});
