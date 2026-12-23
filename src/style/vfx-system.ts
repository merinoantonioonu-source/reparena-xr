/**
 * Pone en la escena las partículas de todo el juego (`vfx()`, src/style/vfx.ts) y las mueve en cada fotograma; en pausa,
 * quietas. Y las sombras de contacto que se han pedido en el fotograma (src/style/foot-shadow.ts).
 */
import { createSystem } from '@iwsdk/core';
import { GAME } from '../core/state.js';
import { FootShadows } from './foot-shadow.js';
import { vfx } from './vfx.js';

export class VfxSystem extends createSystem({}) {
  private readonly shadows = new FootShadows();

  init(): void {
    this.world.createTransformEntity(vfx().group);
    this.world.createTransformEntity(this.shadows.mesh);
    this.shadows.warm();
  }

  update(dt: number): void {
    if (!GAME.paused) vfx().update(Math.min(dt, 0.1));
    this.shadows.flush(GAME.paused);
  }
}
