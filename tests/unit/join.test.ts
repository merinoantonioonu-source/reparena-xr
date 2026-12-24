import { describe, expect, it } from 'vitest';
import { BoxGeometry, BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { joinPieces } from '../../src/env/join.js';

const at = (x: number, y: number, z: number, ry = 0, s = 1): Matrix4 => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry), new Vector3(s, s, s));

describe('las piezas sueltas de un sitio, en una sola malla', () => {
  it('cada una queda en su sitio, con su giro y su tamaño', () => {
    const box = new BoxGeometry(1, 2, 1), g = joinPieces([{ geo: box, at: at(5, 1, 0) }, { geo: box, at: at(-3, 0, 2, Math.PI / 2, 0.5) }]);
    const n = box.attributes.position.count;
    expect(g.attributes.position.count).toBe(2 * n);
    expect(g.index!.count).toBe(2 * box.index!.count);
    const p = new Vector3(), want = new Vector3();
    for (let i = 0; i < n; i++) {
      want.fromBufferAttribute(box.attributes.position as BufferAttribute, i).applyMatrix4(at(-3, 0, 2, Math.PI / 2, 0.5));
      expect(p.fromBufferAttribute(g.attributes.position as BufferAttribute, n + i).distanceTo(want)).toBeLessThan(1e-5);
    }
  });

  it('las normales giran con la pieza y siguen midiendo 1', () => {
    const box = new BoxGeometry(1, 1, 1), g = joinPieces([{ geo: box, at: at(0, 0, 0, Math.PI / 2, 3) }]), v = new Vector3();
    for (let i = 0; i < box.attributes.normal.count; i++) {
      v.fromBufferAttribute(g.attributes.normal as BufferAttribute, i);
      expect(v.length()).toBeCloseTo(1, 5);
      const w = new Vector3().fromBufferAttribute(box.attributes.normal as BufferAttribute, i).applyAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
      expect(v.distanceTo(w)).toBeLessThan(1e-5);
    }
  });

  it('cada triángulo sigue con sus vértices', () => {
    const a = new BoxGeometry(1, 1, 1), b = new BoxGeometry(2, 1, 1), g = joinPieces([{ geo: a, at: at(0, 0, 0) }, { geo: b, at: at(9, 0, 0) }]);
    const P = g.attributes.position, I = g.index!;
    for (let i = 0; i < I.count; i++) {
      const second = i >= a.index!.count;
      expect(P.getX(I.getX(i)) > 5).toBe(second);
    }
  });

  it('a la que le falta un dato (el color), el neutro: blanco', () => {
    const a = new BoxGeometry(1, 1, 1), b = new BoxGeometry(1, 1, 1);
    b.setAttribute('color', new BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(0.25), 3));
    const g = joinPieces([{ geo: a, at: at(0, 0, 0) }, { geo: b, at: at(0, 0, 0) }]), n = a.attributes.position.count;
    expect(g.attributes.color.getX(0)).toBe(1);
    expect(g.attributes.color.getX(n)).toBe(0.25);
    expect(g.attributes.uv.count).toBe(2 * n);
  });
});
