/**
 * Hace vivir a los enemigos esculpidos (src/style/flesh.ts), después de que cada modo haya movido sus animaciones: su mirada, su peso, su
 * respiración, y cuál de sus dos versiones se ve. En pausa, quietos. También pone la textura de la piel cuando el catálogo la carga.
 */
import { AssetManager, createSystem, NoColorSpace, RepeatWrapping } from '@iwsdk/core';
import { GAME } from '../core/state.js';
import { HIDE_TEX } from './hide.js';
import { stepFlesh } from './flesh.js';

export class FleshSystem extends createSystem({}, {}) {
  update(delta: number): void {
    if (!HIDE_TEX.value) {
      const t = AssetManager.getTexture('foe-hide');
      if (t) {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.anisotropy = 4;
        t.colorSpace = NoColorSpace; // (son alturas, no colores)
        t.needsUpdate = true;
        HIDE_TEX.value = t;
      }
    }
    stepFlesh(GAME.paused ? 0 : Math.min(delta, 0.05), GAME.head);
  }
}
