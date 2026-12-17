/**
 * La Travesía, más real (ground-look.ts lo pinta): el color del horizonte de cada foto de fondo, la neblina que tira hacia él,
 * cuánto se funde el césped a lo lejos y lo ancho de las sombras de contacto. Sin IWSDK: se prueba con Vitest.
 */
/** El color del horizonte de cada foto de fondo (sRGB, medido en la franja justo bajo el horizonte). */
export const PANO_HAZE: Record<string, number> = {
  bosque: 0x737d3f,
  aldea: 0x7b7b56,
  lago: 0x6b7179,
  atardecer: 0x7a6a58,
  cumbre: 0xadb4b1,
  montana: 0xa6abba,
  ocaso: 0x8b7b76,
};

/** La neblina del tramo: entre la suya de siempre y el horizonte de su foto (`k`: cuánto del horizonte). */
export function hazeFog(pano: string, fog: number, k = 0.7): number {
  const h = PANO_HAZE[pano];
  if (h === undefined) return fog;
  let out = 0;
  for (const sh of [16, 8, 0]) out |= Math.round(((fog >> sh) & 255) * (1 - k) + ((h >> sh) & 255) * k) << sh;
  return out >>> 0;
}

/** Lo que conserva el césped de su color (el resto, gris): menos, más apagado. */
export const GRASS_SAT = 0.62;

/** Donde el césped empieza a fundirse con el horizonte y donde ya es solo horizonte (m desde ti). */
export const GROUND_FADE: [number, number] = [28, 118];

/** Lo ancho de la sombra de contacto de cada modelo del paisaje (radio en m a escala 1; 0, sin sombra). */
export function blobR(n: string): number {
  if (/^(CommonTree|Pine|BirchTree|Willow|TwistedTree)/.test(n)) return 2.1;
  if (n.startsWith('DeadTree')) return 1.4;
  if (n.startsWith('Bush')) return 1.0;
  if (n.startsWith('Rock_Medium')) return 1.0;
  if (n.startsWith('Rock')) return 1.2;
  return 0;
}
