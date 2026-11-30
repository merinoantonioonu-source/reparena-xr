/**
 * La textura de una columna de aire que sube (las térmicas del parapente sobre el mapa y las corrientes del vuelo sobre el
 * recorrido): franjas en diagonal (al moverla, suben en espiral) que se apagan hacia arriba.
 */
import { CanvasTexture, RepeatWrapping } from '@iwsdk/core';

export function thermalTexture(): CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y++) {
    const fade = Math.pow(y / 255, 1.4); // (arriba del lienzo es lo alto de la columna: se desvanece)
    for (let k = 0; k < 4; k++) {
      const x = ((y * 0.5 + k * 32) % 128 + 128) % 128;
      g.fillStyle = `rgba(255,255,255,${(0.75 * fade).toFixed(3)})`;
      g.fillRect(x, y, 9, 1);
    }
    g.fillStyle = `rgba(255,255,255,${(0.12 * fade).toFixed(3)})`;
    g.fillRect(0, y, 128, 1);
  }
  const t = new CanvasTexture(cv);
  t.wrapS = RepeatWrapping;
  return t;
}
