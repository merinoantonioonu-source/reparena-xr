/**
 * Las piezas sueltas de un sitio, juntas: cada modelo del kit con pocas copias (un ancla, tres barriles, una cripta…) era un dibujo, y
 * otro su contorno de tinta. La isla y el cementerio pedían así más dibujos que el bosque, aunque casi todas sus piezas llevan el mismo
 * material. `joinPieces` las pone en una sola malla, cada una ya en su sitio: se ven igual y se pintan de una vez.
 *
 * Lo que mueve el viento no se junta (necesita saber dónde está el pie de cada mata), ni lo que Arcos quita de la pasarela.
 * Lógica pura: se prueba en tests/unit/join.test.ts.
 */
import { BufferAttribute, BufferGeometry, type Matrix4 } from 'three';

export interface Piece {
  geo: BufferGeometry;
  /** Dónde va (sin deformarla: su tamaño, igual en los tres ejes). */
  at: Matrix4;
}
/** Hasta cuántas copias de un modelo se juntan (con más, sale mejor pintarlas como instancias). */
export const JOIN_MAX = 8;

/** Lo que es una dirección (gira, sin moverse ni crecer) y lo que vale un dato que a una pieza le falta. */
const DIRS = new Set(['normal', 'aOutN']), BLANK: Record<string, number> = { color: 1 };

export function joinPieces(list: readonly Piece[]): BufferGeometry {
  const size = new Map<string, number>();
  let verts = 0, tris = 0;
  for (const { geo } of list) {
    for (const [k, a] of Object.entries(geo.attributes)) size.set(k, a.itemSize);
    verts += geo.attributes.position.count;
    tris += geo.index ? geo.index.count : geo.attributes.position.count;
  }
  const out = new BufferGeometry(), idx = verts > 65535 ? new Uint32Array(tris) : new Uint16Array(tris);
  const data = new Map([...size].map(([k, n]) => [k, new Float32Array(verts * n)]));
  let v0 = 0, i0 = 0;
  for (const { geo, at } of list) {
    const n = geo.attributes.position.count, e = at.elements, s = Math.hypot(e[0], e[1], e[2]) || 1;
    for (const [k, d] of data) {
      const a = geo.attributes[k], w = size.get(k)!;
      if (!a) {
        d.fill(BLANK[k] ?? 0, v0 * w, (v0 + n) * w);
        continue;
      }
      const dir = DIRS.has(k);
      if (!dir && k !== 'position') {
        for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) d[(v0 + i) * w + c] = a.getComponent(i, c);
        continue;
      }
      const q = dir ? 1 / s : 1, m = dir ? 0 : 1;
      for (let i = 0; i < n; i++) {
        const x = a.getX(i) * q, y = a.getY(i) * q, z = a.getZ(i) * q, o = (v0 + i) * 3;
        d[o] = e[0] * x + e[4] * y + e[8] * z + e[12] * m;
        d[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13] * m;
        d[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] * m;
      }
    }
    const ix = geo.index, c = ix ? ix.count : n;
    for (let i = 0; i < c; i++) idx[i0 + i] = v0 + (ix ? ix.getX(i) : i);
    v0 += n;
    i0 += c;
  }
  for (const [k, d] of data) out.setAttribute(k, new BufferAttribute(d, size.get(k)!));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}
