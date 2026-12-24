/**
 * Lo construido en cada sitio (las compuertas y las trampillas), junto: cada pieza lleva en sus puntos de qué parte es (`aPart`: la viste
 * lo del sitio, src/env/gate-look.ts) y su color de serie con lo que se le nota el desgaste (`aBase`), así que una compuerta entera se
 * pinta de una vez con un solo material (y su tinta, de otra), en vez de pieza a pieza. Cambiar de sitio solo cambia `GATE_SKIN`.
 * Determinista (sin azar ni reloj): el editor y el juego lo evalúan por separado.
 */
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, Vector4 } from '@iwsdk/core';
import type { Material, Object3D } from '@iwsdk/core';
import { GATE_PARTS } from '../../env/gate-look.js';
import { asLand } from '../../style/daylight.js';
import { wearParts } from './wear.js';

/** El material de cada parte (`GATE_PARTS`) en el sitio de ahora: color lineal y cómo se dibuja (0: tal cual, con su color de serie). */
export const GATE_SKIN = GATE_PARTS.map(() => new Vector4(1, 1, 1, 0));

/** Una pieza: su parte (`GATE_PARTS`: 0 pilar, 1 hoja, 2 bloque, 3 herraje, 4 tubo, 5 dintel), su color de serie (sRGB), lo que se le
 * nota el desgaste y, si las lleva de serie, las franjas de peligro. */
export interface SiteSkin {
  part: number;
  color: number;
  k?: number;
  hazard?: boolean;
}

let mat: MeshStandardMaterial | null = null;
/** El material de todo ello: uno (de paisaje: con la luz de la hora). */
export function siteMaterial(): MeshStandardMaterial {
  return (mat ??= asLand(wearParts(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.1 }), GATE_SKIN)));
}

const c = new Color();
/** Le pone a la geometría su parte y su color de serie. */
export function sitePaint<G extends BufferGeometry>(g: G, s: SiteSkin): G {
  const n = g.attributes.position.count, part = new Float32Array(n).fill(s.part), base = new Float32Array(n * 4), k = (s.k ?? 1) * (s.hazard ? -1 : 1);
  c.setHex(s.color);
  for (let i = 0; i < n; i++) base.set([c.r, c.g, c.b, k], i * 4);
  g.setAttribute('aPart', new BufferAttribute(part, 1));
  g.setAttribute('aBase', new BufferAttribute(base, 4));
  return g;
}

/** Las mallas de `from`, juntas en una por material (en su marco). */
export function fuse(from: Object3D, name: string): Mesh[] {
  from.updateMatrixWorld(true);
  const by = new Map<Material, { mesh: Mesh; geos: BufferGeometry[] }>();
  from.traverse((o: Object3D) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const mt = m.material as Material, g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    const e = by.get(mt) ?? { mesh: m, geos: [] };
    e.geos.push(g);
    by.set(mt, e);
  });
  const out: Mesh[] = [];
  for (const [mt, { mesh, geos }] of by) {
    const merged = new Mesh(concat(geos), mt);
    merged.name = `${name}-${mesh.name}`;
    merged.castShadow = merged.receiveShadow = mesh.castShadow;
    merged.renderOrder = mesh.renderOrder;
    merged.userData = { ...mesh.userData };
    out.push(merged);
  }
  return out;
}

const SIZE = { position: 3, normal: 3, uv: 2, aPart: 1, aBase: 4 } as const;
// une geometrías sin índice (lo que alguna no lleve, a cero; lo que no lleve ninguna, no se pone)
function concat(geos: BufferGeometry[]): BufferGeometry {
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), out = new BufferGeometry();
  for (const key of Object.keys(SIZE) as (keyof typeof SIZE)[]) {
    if (!geos.some((g) => g.attributes[key])) continue;
    const w = SIZE[key], a = new Float32Array(n * w);
    let o = 0;
    for (const g of geos) {
      if (g.attributes[key]) a.set(g.attributes[key].array as Float32Array, o * w);
      o += g.attributes.position.count;
    }
    out.setAttribute(key, new BufferAttribute(a, w));
  }
  out.computeBoundingSphere();
  return out;
}
