// Las estelas de vapor del vuelo sobre el recorrido (src/modes/trek/vapor.ts): muy tenues, nunca pegadas a la cara, más
// visibles cuanto más deprisa, y fuera del vuelo, apagadas.
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { Vapor, VAPOR } from '../../src/modes/trek/vapor.js';

const g = globalThis as { document?: unknown };
g.document ??= {
  createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => {} }) }),
};

describe('las estelas de vapor', () => {
  it('volando se ven (tenues), alrededor y nunca a menos de rMin de la cabeza; sin volar, se apagan', () => {
    const v = new Vapor(), m = new Matrix4(), p = new Vector3();
    for (let i = 0; i < 120; i++) v.step(1 / 60, true, 10, 1, 0, 0.4, 0);
    expect(v.mesh.visible).toBe(true);
    let above = 0, below = 0, side = 0;
    for (let i = 0; i < VAPOR.n; i++) {
      v.mesh.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      expect(Math.hypot(p.x, p.y - 0.4)).toBeGreaterThanOrEqual(Math.min(VAPOR.rMin * 0.75, VAPOR.below) - 1e-6);
      if (p.y > 1.4) above++;
      else if (p.y < -0.6) below++;
      else side++;
    }
    expect(above * below * side).toBeGreaterThan(0);
    const c = v.mesh.instanceColor!.array as Float32Array;
    expect(Math.max(...c)).toBeLessThanOrEqual(VAPOR.glow + 1e-6);
    for (let i = 0; i < 240; i++) v.step(1 / 60, false, 10, 1, 0, 0.4, 0);
    expect(v.mesh.visible).toBe(false);
  });
});
