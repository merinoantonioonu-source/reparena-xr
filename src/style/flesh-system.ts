/**
 * Hace vivir a los enemigos esculpidos (src/style/flesh.ts), después de que cada modo haya movido sus animaciones: su mirada, su peso, su
 * respiración, y cuál de sus dos versiones se ve. En pausa, quietos. También pone las texturas de detalle —la de la piel y la de las
 * frutas— cuando el catálogo las carga, y deja lista la piel de las frutas, que es la misma en todos los modos.
 */
import { AssetManager, createSystem, Mesh, NoColorSpace, RepeatWrapping } from '@iwsdk/core';
import type { IUniform, Texture } from '@iwsdk/core';
import { GAME } from '../core/state.js';
import { kitParts } from '../env/scenery.js';
import { FRUIT_TEX } from './fruit-skin.js';
import { HIDE_TEX } from './hide.js';
import { stepFlesh } from './flesh.js';
import { warmKeep } from './warm.js';

const DETAIL: ReadonlyArray<readonly [string, IUniform<Texture | null>]> = [['foe-hide', HIDE_TEX], ['fruit-detail', FRUIT_TEX]];

export class FleshSystem extends createSystem({}, {}) {
  private fruits = false;

  update(delta: number): void {
    for (const [k, u] of DETAIL) {
      if (u.value) continue;
      const t = AssetManager.getTexture(k);
      if (!t) continue;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 4;
      t.colorSpace = NoColorSpace; // (son alturas, no colores)
      t.needsUpdate = true;
      u.value = t;
    }
    if (!this.fruits) {
      // (una fruta suelta, compilada en el menú: la primera que salía colgado de la cuerda o volando sobre el mapa daba un tirón)
      const P = kitParts('food')?.Apple[0];
      if (P) warmKeep(new Mesh(P.geo, P.mat));
      this.fruits = !!P;
    }
    stepFlesh(GAME.paused ? 0 : Math.min(delta, 0.05), GAME.head);
  }
}
