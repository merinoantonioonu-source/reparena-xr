/**
 * Cómo se ven las cuchillas de Arcos (src/modes/arcs/blades.ts): hojas de los kits que ya hay, elegidas por el usuario (no hay
 * hachas): el sable del Capitán (la hélice), la espada del tiburón (la rueda) y el ancla de la isla pirata (la rasante), del
 * Pirate Kit de Quaternius. Se sacan de sus modelos una vez (su malla y su material, compartidos: nada se crea en plena
 * ronda), se centran y se ponen a 85 cm (con 1,4 m se veían descomunales), con la hoja a lo largo de su eje X; y,
 * girando, **la estela de su barrido**: detrás de cada punta, un abanico de luz que se desvanece (más vivo hacia la punta, con
 * rayitas de velocidad), que gira con la hoja. Antes era un disco entero de luz lisa, que el usuario veía como «un círculo
 * blanco sólido» sin sensación de movimiento.
 */
import { AssetManager, Box3, BufferAttribute, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, RingGeometry, Vector3, Vector4 } from '@iwsdk/core';
import { OWN_PARTS, wearOwn } from '../../scene-assets/lib/wear.js';
import { comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { BLADE_R, type BladeKind } from './blades.js';

/** De dónde sale cada hoja: el recurso del catálogo y el nodo de su modelo. */
const SRC: Record<BladeKind, [string, string]> = {
  spin: ['pirate-arms', 'Weapon_Cutlass'],
  wheel: ['pirate-arms', 'Weapon_Sword_2'],
  sweep: ['island-kit', 'Anchor'],
};

const protos = new Map<BladeKind, Object3D>();
let ANCHOR: MeshStandardMaterial | null = null;
let discGeo: RingGeometry | null = null;
// (blanca y algo azulada, con su transparencia en cada vértice: sumando luz, sobre la arena clara apenas se veía)
const discMat = new MeshBasicMaterial({ color: 0xeaf6ff, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false });
/** La estela: lo que se alarga detrás de cada punta (rad) y lo que empieza desde el centro (m). */
const TRAIL = 1.5, HUB = 0.1;

// el barrido: un anillo entero con su transparencia en cada vértice (lo transparente no se ve). La hoja va a lo largo de X y gira
// hacia los ángulos que crecen: detrás de cada punta (en 0 y en π) la luz se apaga hacia atrás; hacia fuera, más viva (la
// punta corre más) y con rayitas de velocidad a lo largo del giro
function trailGeometry(): RingGeometry {
  const G = new RingGeometry(HUB, BLADE_R * 1.04, 96, 6), P = G.getAttribute('position'), c = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), r = Math.hypot(x, y), phi = Math.atan2(y, x);
    const behind = (((-phi % Math.PI) + Math.PI) % Math.PI) / TRAIL, along = behind < 1 ? Math.pow(1 - behind, 2.2) : 0;
    const out = Math.pow(Math.max(0, (r - HUB) / (BLADE_R - HUB)), 1.6), streak = 0.7 + 0.3 * Math.cos(r * 70);
    // (el filo de la punta, algo más blanco; lo de atrás, más azulado)
    c[i * 4] = 0.8 + 0.2 * along;
    c[i * 4 + 1] = 0.9 + 0.1 * along;
    c[i * 4 + 2] = 1;
    c[i * 4 + 3] = along * out * streak;
  }
  G.setAttribute('color', new BufferAttribute(c, 4));
  return G;
}

/** La hoja de su clase, ya centrada, con su eje largo en X y de 2·BLADE_R de largo (null si su modelo aún no ha cargado). */
function proto(kind: BladeKind): Object3D | null {
  const have = protos.get(kind);
  if (have) return have;
  const [asset, node] = SRC[kind], src = AssetManager.getGLTF(asset)?.scene?.getObjectByName(node);
  if (!src) return null;
  const blade = src.clone(true);
  blade.position.set(0, 0, 0);
  blade.rotation.set(0, 0, 0);
  blade.scale.set(1, 1, 1);
  // (el ancla del kit es de un color liso: de hierro viejo, con su óxido y su contorno)
  if (kind === 'sweep') {
    ANCHOR ??= wearOwn(new MeshStandardMaterial({ name: 'ancla', color: 0xffffff, roughness: 0.6, metalness: 0.2, flatShading: true }), 0.28, Array.from({ length: OWN_PARTS }, () => new Vector4(0.13, 0.14, 0.17, 4))); // (con todo el desgaste, a ras de suelo salía entera de barro)
    blade.traverse((o) => {
      if ((o as Mesh).isMesh) (o as Mesh).material = ANCHOR!;
    });
  }
  blade.updateMatrixWorld(true);
  const box = new Box3().setFromObject(blade), size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  // (el eje más largo, a X; luego, centrada y a su tamaño)
  const rot = new Group();
  rot.add(blade);
  if (size.y >= size.x && size.y >= size.z) rot.rotation.z = Math.PI / 2;
  else if (size.z >= size.x && size.z >= size.y) rot.rotation.y = Math.PI / 2;
  blade.position.set(-c.x, -c.y, -c.z);
  // (a lo largo, 2·BLADE_R; a lo ancho y de grueso, algo más: las hojas del kit son finas y de lejos apenas se veían; con
  // ×1,7 y 1,4 m de largo, el usuario las veía descomunales)
  const k = (2 * BLADE_R) / Math.max(1e-3, size.x, size.y, size.z), wrap = new Group();
  rot.scale.setScalar(k);
  wrap.scale.set(1, 1.3, 1.3);
  wrap.add(rot);
  wrap.traverse((o) => {
    o.castShadow = false;
  });
  protos.set(kind, wrap);
  warmKeep(wrap.clone(true));
  if (!discGeo) {
    discGeo = trailGeometry();
    warmKeep(new Mesh(discGeo, discMat)); // (la estela, precompilada en el menú)
  }
  return wrap;
}

/** ¿Han cargado ya las tres hojas? (mientras no, en su lugar sale la maza) */
export function bladesReady(): boolean {
  return proto('spin') !== null && proto('wheel') !== null && proto('sweep') !== null;
}

export interface BladeLook {
  kind: BladeKind;
  /** Va donde va la cuchilla; `spin` gira con su hoja (en su plano de giro) y `disc` es la estela de su barrido (gira con
   * ella; girando al revés, en espejo: `scale.y` = −1). */
  grp: Group;
  spin: Group;
  disc: Mesh;
}

/** Una cuchilla para la escena (la hoja, copia de su modelo: su malla y su material, compartidos). */
export function createBladeLook(kind: BladeKind): BladeLook | null {
  const p = proto(kind);
  if (!p) return null;
  const grp = new Group(), plane = new Group(), spin = new Group();
  grp.name = 'blade';
  spin.add(p.clone(true));
  discGeo ??= trailGeometry();
  const disc = new Mesh(discGeo, discMat);
  disc.userData.noInk = true;
  disc.rotation.x = -Math.PI / 2; // (la estela, en el plano de giro: horizontal; gira con la hoja)
  spin.add(disc);
  plane.add(spin);
  // la rueda gira de canto (su plano, el de la pista: de pie y de frente a ti)
  if (kind === 'wheel') plane.rotation.z = Math.PI / 2;
  grp.add(plane);
  return { kind, grp, spin, disc };
}

/** Las que no se usan (las que ya han pasado vuelven aquí: en la ronda se reutilizan). */
const free: Record<BladeKind, BladeLook[]> = { spin: [], wheel: [], sweep: [] };
/** Una cuchilla del montón, quieta y en su tamaño (null si sus modelos aún no han cargado). */
export function takeBladeLook(kind: BladeKind): BladeLook | null {
  const L = free[kind].pop() ?? createBladeLook(kind);
  if (!L) return null;
  L.grp.visible = true;
  L.grp.scale.setScalar(1);
  L.grp.rotation.set(0, 0, 0);
  L.spin.rotation.y = 0;
  L.disc.visible = false;
  L.disc.scale.y = 1;
  return L;
}
export function giveBladeLook(L: BladeLook): void {
  L.grp.parent?.remove(L.grp);
  free[L.kind].push(L);
}
/** Hace ya unas cuantas de cada clase (en el menú: que no se creen en plena ronda). */
export function stockBladeLooks(n: number): void {
  for (const k in free) while (free[k as BladeKind].length < n) {
    const L = createBladeLook(k as BladeKind);
    if (!L) return;
    comicScan(L.grp, () => false);
    free[k as BladeKind].push(L);
  }
}
