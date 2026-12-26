/**
 * Cómo se ven las armas que lanzan los robots de Arcos (src/modes/arcs/blades.ts), elegidas por el usuario (no hay hachas): el sable del
 * Capitán (la hélice), la espada del tiburón (la rueda) y el ancla de la isla pirata (la rasante), forjadas de nuevo con su mismo
 * contorno, de verdad: la hoja con su bisel, su filo y su vaceo, la guarda, el puño encordado… (tests/enemigos/armas.mjs), de unos
 * 85 cm (con 1,4 m se veían descomunales). Su malla y su material, compartidos: nada se crea en plena ronda.
 *
 * Cada una viene ya colocada: su centro de masas en el origen (alrededor de él gira), la hoja hacia +X, el filo hacia +Z y lo plano, en Y,
 * que es el eje de giro: así corta con el filo y no pega con lo plano (era lo que veía el usuario). Y, girando, **la estela de su
 * barrido**: detrás de cada parte del arma, un abanico de luz que se desvanece, más vivo hacia fuera (la punta corre más) y con rayitas de
 * velocidad; sale de su propia silueta.
 */
import { AssetManager, BufferAttribute, DoubleSide, Group, Mesh, MeshBasicMaterial, type BufferGeometry, type Object3D, Quaternion, RingGeometry, Vector3 } from '@iwsdk/core';
import { comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { type BladeKind } from './blades.js';

/** Cuál es cada una en su modelo (`piratas/armas.glb`). */
const NODE: Record<BladeKind, string> = { spin: 'Sable', wheel: 'Espada', sweep: 'Ancla' };
/** Lo que se alarga la estela detrás de cada parte (rad) y de dónde empieza (m del centro). */
const TRAIL = 1.35, HUB = 0.12;
// (blanca y algo azulada, con su transparencia en cada vértice: sumando luz, sobre la arena clara apenas se veía)
const trailMat = new MeshBasicMaterial({ color: 0xeaf6ff, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false });
/** El plano de giro de cada una: tumbado, o de canto (la rueda). */
const FLAT = new Quaternion(), EDGE = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
export const bladePlane = (kind: BladeKind): Quaternion => (kind === 'wheel' ? EDGE : FLAT);

interface Proto {
  body: Object3D;
  trail: BufferGeometry;
  grip: Vector3;
}
const protos = new Map<BladeKind, Proto>();

// la estela de un arma: un anillo entero con su transparencia en cada vértice (lo transparente no se ve). El arma gira hacia los
// ángulos que bajan (`BladeCore.ang`), así que por donde ya ha pasado es hacia los que suben: en cada punto, lo que hace que pasó por
// él la parte del arma que está a esa distancia del centro
function trailGeometry(body: BufferGeometry): BufferGeometry {
  const P = body.getAttribute('position'), I = body.index!, A = 180, R = 26, a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3();
  let max = 0;
  for (let i = 0; i < P.count; i++) max = Math.max(max, Math.hypot(P.getX(i), P.getZ(i)));
  const full = new Uint8Array(A * R);
  for (let t = 0; t < I.count; t += 3) {
    a.fromBufferAttribute(P, I.getX(t)), b.fromBufferAttribute(P, I.getX(t + 1)), c.fromBufferAttribute(P, I.getX(t + 2));
    for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) {
      p.set(0, 0, 0).addScaledVector(a, u / 6).addScaledVector(b, v / 6).addScaledVector(c, 1 - (u + v) / 6);
      const r = Math.min(R - 1, Math.floor((Math.hypot(p.x, p.z) / max) * R)), k = Math.floor(((Math.atan2(-p.z, p.x) / (2 * Math.PI) + 1) % 1) * A) % A;
      full[r * A + k] = 1;
    }
  }
  const G = new RingGeometry(HUB, max * 1.01, 84, 9), Q = G.getAttribute('position'), col = new Float32Array(Q.count * 4);
  for (let i = 0; i < Q.count; i++) {
    const x = Q.getX(i), y = Q.getY(i), r = Math.hypot(x, y), k = Math.floor(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * A) % A, row = Math.min(R - 1, Math.floor((r / max) * R - 0.01));
    let d = 0;
    while (d < A && !full[row * A + ((k - d + A) % A)]) d++;
    const behind = (d / A) * 2 * Math.PI / TRAIL, along = behind < 1 ? Math.pow(1 - behind, 1.35) : 0, out = Math.pow(Math.max(0, (r - HUB) / (max - HUB)), 0.95);
    col.set([0.82 + 0.18 * along, 0.91 + 0.09 * along, 1, along * out * (0.62 + 0.38 * Math.cos(r * 74))], i * 4);
  }
  G.setAttribute('color', new BufferAttribute(col, 4));
  G.rotateX(-Math.PI / 2); // (al plano de giro del arma)
  return G;
}

/** El arma de esa clase, con su estela (null si su modelo aún no ha cargado). */
function proto(kind: BladeKind): Proto | null {
  const have = protos.get(kind);
  if (have) return have;
  const src = AssetManager.getGLTF('pirate-arms')?.scene?.getObjectByName(NODE[kind]) as Mesh | undefined;
  if (!src?.isMesh) return null;
  const body = src.clone(true);
  body.traverse((o) => {
    o.castShadow = false;
  });
  const P: Proto = { body, trail: trailGeometry(src.geometry), grip: new Vector3().fromArray((src.userData.grip as number[] | undefined) ?? [-0.2, 0, 0]) };
  protos.set(kind, P);
  // (compiladas en el menú)
  warmKeep(body.clone(true));
  if (protos.size === 1) warmKeep(new Mesh(P.trail, trailMat));
  return P;
}

/** ¿Han cargado ya las tres? (mientras no, en su lugar sale la maza) */
export function bladesReady(): boolean {
  return proto('spin') !== null && proto('wheel') !== null && proto('sweep') !== null;
}

export interface BladeLook {
  kind: BladeKind;
  /** Va donde va el arma y se orienta con ella; `plane`, el plano en el que gira; `spin` gira en él (alrededor de Y) y `disc` es la estela
   * de su barrido. En la garra del robot, `plane` y `spin` están quietos: manda `grp`. */
  grp: Group;
  plane: Group;
  spin: Group;
  disc: Mesh;
  /** Por dónde se agarra (m, desde su centro). */
  grip: Vector3;
}

/** Un arma para la escena (su malla y su material, compartidos), ya en su plano de giro. */
export function createBladeLook(kind: BladeKind): BladeLook | null {
  const P = proto(kind);
  if (!P) return null;
  const grp = new Group(), plane = new Group(), spin = new Group(), disc = new Mesh(P.trail, trailMat);
  grp.name = 'blade';
  grp.rotation.order = 'YXZ'; // (el rumbo, lo que cabecea y lo que se inclina en la curva)
  disc.userData.noInk = true;
  spin.add(P.body.clone(true), disc);
  plane.quaternion.copy(bladePlane(kind));
  plane.add(spin);
  grp.add(plane);
  return { kind, grp, plane, spin, disc, grip: P.grip };
}

/** Las que no se usan (las que ya han pasado vuelven aquí: en la ronda se reutilizan). */
const free: Record<BladeKind, BladeLook[]> = { spin: [], wheel: [], sweep: [] };
/** Un arma del montón, quieta y derecha (como se pone en la garra; null si sus modelos aún no han cargado). */
export function takeBladeLook(kind: BladeKind): BladeLook | null {
  const L = free[kind].pop() ?? createBladeLook(kind);
  if (!L) return null;
  L.grp.visible = true;
  L.grp.scale.setScalar(1);
  L.grp.rotation.set(0, 0, 0);
  L.plane.quaternion.identity();
  L.spin.rotation.y = 0;
  L.disc.visible = false;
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
