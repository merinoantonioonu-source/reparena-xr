/**
 * Piezas sueltas (cajas, cilindros…) juntas en una sola malla: la gráfica pinta un arco entero o una farola de una vez, en
 * vez de pieza a pieza. Cada pieza lleva:
 *  - sus `uv` en metros: a lo ancho y a lo largo de la pieza (la veta de la madera va a lo largo; lo más estrecho que una tabla
 *    no lleva juntas) y cada una, desplazada: dos postes no salen con el mismo dibujo;
 *  - `aPart`: de qué material es (lib/wear.ts, `wearOwn`).
 * Determinista (sin azar ni reloj): el editor y el juego evalúan las piezas por separado.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Euler, Matrix4, Quaternion, Vector3 } from '@iwsdk/core';
import { bevelBox } from './hardsurface.js';

type V3 = readonly [number, number, number];
export interface PieceOpts {
  /** De qué material es (0 a 3). */
  part?: number;
  /** El eje de la pieza a lo largo del que va la veta (si no, el más largo). */
  along?: 'x' | 'y' | 'z';
  /** Su giro (rad, en x, y, z) y, después, el que da alrededor del eje vertical. */
  rot?: V3;
  yaw?: number;
  /** El canto matado (m; 0: viva). */
  bevel?: number;
}
const AX = { x: 0, y: 1, z: 2 } as const;
/** El ancho de una tabla en el dibujo del material (lib/wear.ts). */
const PLANK = 0.22;
const UP = new Vector3(0, 1, 0);

export class Pieces {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly part: number[] = [];
  private n = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly qy = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();
  private readonly w = new Vector3();

  /** Los puntos que lleva (para saber cuáles son los de cada pieza). */
  get count(): number {
    return this.part.length;
  }
  /** Una caja de w × h × d centrada en (x, y, z). */
  box(w: number, h: number, d: number, at: V3, o: PieceOpts = {}): this {
    const long = w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z';
    return this.add(o.bevel ? bevelBox(w, h, d, o.bevel, 0, 1) : new BoxGeometry(w, h, d), at, { along: long, ...o });
  }
  /** Un cilindro (o un cono) de pie, centrado en (x, y, z). */
  cyl(top: number, bottom: number, h: number, at: V3, o: PieceOpts & { seg?: number; open?: boolean } = {}): this {
    return this.add(new CylinderGeometry(top, bottom, h, o.seg ?? 10, 1, !!o.open), at, { along: 'y', ...o });
  }
  /** Una forma cualquiera (se queda con una copia de sus puntos; la suelta). */
  add(geo: BufferGeometry, at: V3, o: PieceOpts = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, nn = g.attributes.normal, L = AX[o.along ?? 'y'], R = o.rot ?? [0, 0, 0], k = this.n++;
    this.m.compose(this.v.set(at[0], at[1], at[2]), this.q.setFromEuler(this.e.set(R[0], R[1], R[2])), this.w.set(1, 1, 1));
    if (o.yaw) this.m.compose(this.v, this.q.premultiply(this.qy.setFromAxisAngle(UP, o.yaw)), this.w);
    const c = [0, 0, 0], a = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      c[0] = p.getX(i), c[1] = p.getY(i), c[2] = p.getZ(i);
      a[0] = Math.abs(nn.getX(i)), a[1] = Math.abs(nn.getY(i)), a[2] = Math.abs(nn.getZ(i));
      // (la cara: hacia dónde mira; a lo ancho, el eje que queda; en las testas, los otros dos)
      const N = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2, A = N === L ? (L + 1) % 3 : 3 - N - L, B = N === L ? (L + 2) % 3 : L;
      this.uv.push(c[A] + PLANK * (0.5 + k * 3), c[B] + k * 1.37);
      this.v.set(c[0], c[1], c[2]).applyMatrix4(this.m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.w.set(nn.getX(i), nn.getY(i), nn.getZ(i)).applyQuaternion(this.q);
      this.nor.push(this.w.x, this.w.y, this.w.z);
      this.part.push(o.part ?? 0);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }
  /** Todas, en una geometría (sin índice). */
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aPart', new BufferAttribute(new Float32Array(this.part), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
