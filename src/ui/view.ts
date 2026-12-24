/**
 * Dónde salen los avisos de la vista (los del centro, los breves, la caricatura y la carátula). Regla del usuario: siguen
 * adónde miras al girar o al subir y bajar la vista, pero **nunca se ladean con la cabeza** (el texto, siempre derecho).
 * Echado, según la postura, para que se lean enteros:
 *  - boca abajo (en plancha, el superman): en el suelo por delante de la cara, hacia donde apunta tu cuerpo, de cara a tus ojos;
 *  - boca arriba: en lo alto, de cara a tus ojos, con lo de arriba del texto hacia tu cabeza (que ya no cambia aunque la ladees);
 *  - medio incorporado, otra vez derechos con el horizonte (antes, al mirar a un lado, salían «doblados»: lo vio el usuario).
 * Una vez empezada la partida, además, fijos: delante de donde mirabas al empezar. Sin IWSDK: se prueba en
 * tests/unit/view-floor.test.ts y tests/unit/view-pose.test.ts.
 */
import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { bodyDir } from '../input/body-dir.js';
import type { Slots } from './view-slots.js';

/** La cabeza, tal como la dan las gafas (posición y giro). */
export interface HeadPose {
  p: Vector3;
  q: Quaternion;
}

/** Lo que los avisos no tapan: un círculo (un enemigo, la bola: su centro y su radio, en el mundo) o, con `rect`, un panel (el
 * marcador, un logro, el menú): del centro hacia su derecha y hacia arriba, medio ancho y medio alto. */
export interface Threat {
  p: Vector3;
  r: number;
  rect?: boolean;
  u?: Vector3;
  v?: Vector3;
}
export const mkThreat = (): Required<Threat> => ({ p: new Vector3(), r: 0, rect: false, u: new Vector3(), v: new Vector3() });
/** El sitio de un panel de `w` × `h` (en su plano), con su giro y su escala: para que los demás avisos se aparten de él. */
export function rectOf(o: Object3D, w: number, h: number, out: { x: number; y: number; z: number; u: Vector3; v: Vector3 }): void {
  o.updateMatrix();
  const e = o.matrix.elements;
  out.x = e[12];
  out.y = e[13];
  out.z = e[14];
  out.u.set(e[0], e[1], e[2]).multiplyScalar(w / 2);
  out.v.set(e[4], e[5], e[6]).multiplyScalar(h / 2);
}

/** Echado (los ejercicios de suelo): lo que se levanta del suelo lo alto de tu cabeza (el seno) para que el texto vaya con tu
 * cuerpo (hasta `body`, tumbado del todo) o derecho con el horizonte (desde `level`, medio incorporado). El usuario veía los
 * avisos «doblados en lugar de en paralelo respecto al suelo»: medio incorporado, al mirar a un lado, se inclinaban. Y lo que
 * hay que estar echado para que cuente (`on`) y para que deje de contar (`off`). */
const LIE = { body: 0.4, level: 0.7, on: 0.6, off: 0.85 };
/** Recién echado, el texto sigue a tu cabeza (1/s) hasta que se queda quieta (s, y el coseno de lo que se admite moverla); luego
 * no gira aunque la ladees, salvo que se quede girada más de lo que da un cuello (50°, coseno) un rato (s): te has dado la vuelta. */
const LIE_LOCK = { k: 5, still: 0.7, cos: 0.985, turn: 0.64, turnT: 0.8 };
/** Boca abajo (en plancha, el superman): los avisos, en el suelo por delante de tu cabeza, hacia donde apunta tu cuerpo. Lo alto
 * que quedan (m), lo cerca que pueden quedar de los ojos y de debajo de ellos (m), la altura de ojos desde la que se leen (m: con
 * la cara a un palmo del suelo, los del superman se leen al subir el tronco) y entre qué ángulos bajo el horizonte (rad). */
export const PRONE = { y: 0.09, min: 0.6, near: 0.36, eye: 0.34, lo: 0.14, hi: 1.4 };
const smooth01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class ViewFrame {
  /** Echado: lo alto de tu cabeza, en horizontal (hacia dónde apunta tu cuerpo); `lock`, ya tomado. */
  readonly lie = { on: false, up: new Vector3(), lock: false, still: 0, off: 0 };
  /** En partida: dónde estabas y adónde mirabas al empezar; boca abajo, además, hacia dónde apuntaba tu cuerpo. */
  readonly fix = { on: false, p: new Vector3(), q: new Quaternion(), prone: false, supine: false, up: new Vector3() };
  /** Los avisos se ladean con la cabeza (la plancha lateral, con la cabeza tumbada de lado y la vista al frente; derechos en el
   * mundo se leían girados 60-90°. Decidido por el usuario, docs/ERGONOMIA.md). */
  roll = false;
  /** El mundo se está recolocando a tu alrededor: los avisos van contigo, sin deslizarse (ver `moved`). */
  jump = false;
  private down = false;
  private uy = 1; // (lo que se levanta lo alto de la cabeza: el seno; de pie, 1)
  private readonly vq = new Quaternion();
  private readonly ve = new Euler(0, 0, 0, 'YXZ');
  private readonly f = new Vector3();
  private readonly c = new Vector3();
  private readonly x = new Vector3();
  private readonly y = new Vector3();
  private readonly z = new Vector3();
  private readonly m = new Matrix4();

  // hacia dónde va lo de arriba del texto, echado, en horizontal: boca abajo, hacia donde apunta tu cuerpo; boca arriba, hacia lo
  // alto de tu cabeza (girar el cuello para mirar a un lado no lo cambia)
  private crown(head: HeadPose): Vector3 {
    if (this.f.set(0, 0, -1).applyQuaternion(head.q).y < 0) return bodyDir(head.q, this.c);
    const c = this.c.set(0, 1, 0).applyQuaternion(head.q);
    c.y = 0;
    return c.lengthSq() < 1e-4 ? c.set(0, 0, -1) : c.normalize();
  }

  // ¿echado?, ¿boca abajo? (con holgura: levantar un poco la cabeza no lo cambia)
  private track(head: HeadPose, lying: boolean): void {
    const L = this.lie, fy = this.f.set(0, 0, -1).applyQuaternion(head.q).y;
    this.uy = this.c.set(0, 1, 0).applyQuaternion(head.q).y;
    if (this.roll) {
      // (de lado, los avisos van con la cabeza: lo alto de ella no dice hacia dónde apunta el cuerpo)
      this.down = L.on = false;
      return;
    }
    if (!lying || fy > -0.35 || head.p.y > 1.15) this.down = false;
    else if (fy < -0.6 && head.p.y < 1) this.down = true;
    if (!this.down && this.uy > LIE.off) L.on = false; // (de pie o sentado otra vez: la próxima vez se vuelve a tomar)
    else if (lying && !L.on && (this.down || this.uy < LIE.on)) {
      L.on = true;
      L.up.copy(this.crown(head));
      L.lock = false;
      L.still = L.off = 0;
    }
  }

  /** ¿Los avisos van ahora en el suelo por delante de la cabeza (boca abajo)? */
  prone(head: HeadPose, lying: boolean): boolean {
    if (this.fix.on) return this.fix.prone;
    this.track(head, lying);
    return this.down && this.lie.on;
  }

  private supine(lying: boolean): boolean {
    return lying && this.lie.on && !this.down && this.f.y > 0 && this.uy < LIE.level;
  }

  /** La postura, para saber dónde va cada aviso (src/ui/view-slots.ts): de pie, sentado o medio incorporado; boca abajo; boca
   * arriba; o de lado. */
  kind(head: HeadPose, lying: boolean): 'up' | 'prone' | 'supine' | 'side' {
    if (this.roll) return 'side';
    if (this.prone(head, lying)) return 'prone';
    return (this.fix.on ? this.fix.supine : this.supine(lying)) ? 'supine' : 'up';
  }

  /** De lado: hacia dónde queda lo alto del mundo en los avisos (1, a su derecha; −1, a su izquierda). */
  upSide(head: HeadPose): number {
    return this.x.set(1, 0, 0).applyQuaternion(this.fix.on ? this.fix.q : head.q).y < 0 ? -1 : 1;
  }

  /** El giro de los avisos que siguen a la vista: la cabeza sin ladear; echado (lying: un ejercicio de suelo) y mirando arriba o
   * abajo, de cara a los ojos con lo de arriba hacia la cabeza. */
  viewQ(head: HeadPose, lying: boolean): Quaternion {
    this.track(head, lying);
    if (this.roll) return this.vq.copy(head.q);
    this.ve.setFromQuaternion(head.q, 'YXZ');
    this.ve.z = 0;
    this.vq.setFromEuler(this.ve);
    const k = lying && this.lie.on ? 1 - smooth01((this.uy - LIE.body) / (LIE.level - LIE.body)) : 0;
    if (k <= 0) return this.vq;
    const q = this.face(this.z.set(0, 0, 1).applyQuaternion(head.q), this.lie.up);
    return k >= 1 ? this.vq.copy(q) : this.vq.slerp(q, k);
  }

  // de cara a `z` (unitario) con lo de arriba hacia `up`
  private face(z: Vector3, up: Vector3): Quaternion {
    this.y.copy(up).addScaledVector(z, -up.dot(z)).normalize();
    this.x.crossVectors(this.y, z);
    return this.lq.setFromRotationMatrix(this.m.makeBasis(this.x, this.y, z));
  }

  /** Cada fotograma: hacia dónde apunta el cuerpo echado y, en partida (fixed), dónde se quedan los avisos. */
  step(head: HeadPose, lying: boolean, fixed: boolean, dt = 0): void {
    this.track(head, lying);
    const L = this.lie;
    if (L.on && lying) {
      const c = this.crown(head), cos = c.dot(L.up);
      if (!L.lock) {
        if (cos < -0.5) L.up.copy(c);
        else L.up.lerp(c, 1 - Math.exp(-dt * LIE_LOCK.k)).normalize();
        L.still = cos > LIE_LOCK.cos ? L.still + dt : 0;
        if (L.still > LIE_LOCK.still) L.lock = true;
      } else {
        L.off = cos < LIE_LOCK.turn ? L.off + dt : 0;
        if (L.off > LIE_LOCK.turnT) {
          L.lock = false;
          L.still = L.off = 0;
        }
      }
    }
    const F = this.fix;
    if (fixed && !F.on) {
      F.prone = this.prone(head, lying);
      F.supine = this.supine(lying);
      F.p.copy(head.p);
      F.q.copy(this.viewQ(head, lying));
      F.up.copy(L.up);
      // (boca arriba del todo, desde la vertical y no desde donde mirabas: el marcador también va así)
      if (!this.roll && !F.prone && L.on && lying && this.f.y > 0 && this.uy < LIE.body) F.q.copy(this.face(this.z.set(0, -1, 0), L.up));
      F.on = true;
    } else if (!fixed) F.on = false;
  }

  /** El mundo se recoloca (al calibrar, delante de ti): los avisos vuelven a tomar dónde estás y hacia dónde apunta tu cuerpo. Sin
   * esto, tumbado hacia otro lado de la habitación, se quedaban girados lo que había girado el mundo. */
  moved(head: HeadPose): void {
    this.fix.on = false;
    this.jump = true;
    const L = this.lie;
    if (!L.on) return;
    L.up.copy(this.crown(head));
    L.lock = false;
    L.still = L.off = 0;
  }

  /** El giro de los avisos (fijo en partida). */
  hudQ(head: HeadPose, lying: boolean): Quaternion {
    return this.fix.on ? this.fix.q : this.viewQ(head, lying);
  }

  /** Un punto delante de la vista (off, en el espacio de los avisos: x a la derecha, y arriba, z hacia atrás). Boca abajo, en el
   * suelo por delante de la cabeza (`floorRow`); si no, nunca bajo el suelo (`floorLift`; de lado, con la cabeza tumbada, el
   * panel va de pie: `half`, su medio ancho, para que tampoco se hunda). */
  hudLocal(off: Vector3, out: Vector3, head: HeadPose, lying: boolean, half = 0): Vector3 {
    const F = this.fix;
    if (this.prone(head, lying)) return this.floorRow(F.on ? F.p : head.p, F.on ? F.up : this.lie.up, off, out);
    const q = F.on ? F.q : this.viewQ(head, lying), p = F.on ? F.p : head.p;
    out.copy(off).applyQuaternion(q).add(p);
    if (this.roll && half) {
      this.near = 1;
      out.y = Math.max(out.y, half * Math.abs(this.x.set(1, 0, 0).applyQuaternion(q).y) + 0.06);
      return out;
    }
    return this.floorLift(p, out, head);
  }

  /** Lo que se ha acercado el último aviso para no meterse en el suelo (× su distancia de siempre; 1, nada): se encoge en
   * esa proporción y se ve igual de grande. */
  near = 1;
  private readonly lb = new Vector3();
  private readonly lq = new Quaternion();

  // Boca abajo: en el suelo, por delante de la cabeza y hacia donde apunta el cuerpo, a la distancia a la que se lee; lo que iba
  // más arriba en la vista, más adelante (y al lado, al lado), y encogido para verse igual de grande
  private floorRow(base: Vector3, up: Vector3, off: Vector3, out: Vector3): Vector3 {
    const e = Math.max(base.y, PRONE.eye), drop = e - PRONE.y, D = Math.max(0.01, -off.z);
    const h0 = Math.max(PRONE.near, Math.sqrt(Math.max(0, PRONE.min * PRONE.min - drop * drop)));
    const a = Math.min(PRONE.hi, Math.max(PRONE.lo, Math.atan2(drop, h0) - Math.atan2(off.y, D))), h = drop / Math.tan(a), side = (off.x / D) * Math.hypot(h, drop);
    this.near = Math.hypot(h, drop, side) / off.length();
    // (a tu derecha: lo alto de la cabeza, girado un cuarto de vuelta)
    return out.set(base.x + up.x * h - up.z * side, PRONE.y, base.z + up.z * h + up.x * side);
  }

  // (pedido del usuario: preparándose en plancha o tumbado, la caricatura y el aviso «se entierran en el suelo y
  // desaparecen»: mirando al suelo con la cabeza a medio metro, a 1,1 m por la mirada quedaban bajo él) — se acerca hasta
  // el suelo por la mirada; si así quedaría demasiado cerca de los ojos, se adelanta por el suelo, hacia lo alto de tu cabeza
  private floorLift(base: Vector3, out: Vector3, head: HeadPose): Vector3 {
    this.near = 1;
    if (out.y >= VIEW_FLOOR.y) return out;
    const dx = out.x - base.x, dy = out.y - base.y, dz = out.z - base.z, d = Math.hypot(dx, dy, dz), drop = base.y - VIEW_FLOOR.y;
    if (d < 1e-3 || dy >= 0) return out;
    if (drop < 0.05) {
      out.y = VIEW_FLOOR.y;
      return out;
    }
    const s = (d * drop) / -dy;
    if (s >= VIEW_FLOOR.min) {
      this.near = s / d;
      return out.set(base.x + dx * this.near, base.y + dy * this.near, base.z + dz * this.near);
    }
    // (adelante: lo que se aparta en horizontal la mirada o, mirando derecho abajo, hacia lo alto de tu cabeza)
    const v = -drop / VIEW_FLOOR.min, hm = Math.sqrt(Math.max(0, 1 - v * v));
    let hx = dx, hz = dz, hl = Math.hypot(hx, hz);
    if (hl < 0.05 * d) {
      const u = this.lie.on ? this.lie.up : this.lb.set(0, 1, 0).applyQuaternion(head.q);
      hx = u.x;
      hz = u.z;
      hl = Math.hypot(hx, hz) || 1;
    }
    this.near = VIEW_FLOOR.min / d;
    return out.set(base.x + (hx / hl) * hm * VIEW_FLOOR.min, base.y + v * VIEW_FLOOR.min, base.z + (hz / hl) * hm * VIEW_FLOOR.min);
  }

  /** El giro del aviso que está en `at`: el de siempre o, si se ha acercado al suelo, de cara a tus ojos. */
  hudQAt(head: HeadPose, lying: boolean, at: Vector3, near: number): Quaternion {
    const F = this.fix, b = F.on ? F.p : head.p;
    if (this.prone(head, lying)) {
      // (inclinado hacia tus ojos, pero con las líneas a lo ancho del cuerpo: girado del todo hacia ellos, uno a un lado se leía torcido)
      const u = F.on ? F.up : this.lie.up, x = this.x.set(-u.z, 0, u.x), z = this.z.copy(b).setY(Math.max(b.y, PRONE.eye)).sub(at);
      z.addScaledVector(x, -z.dot(x)).normalize();
      return this.lq.setFromRotationMatrix(this.m.makeBasis(x, this.y.crossVectors(z, x), z));
    }
    const q = this.hudQ(head, lying);
    if (near >= 0.999) return q;
    // (con lo de arriba como iba: sin ladearlo)
    this.lb.set(0, 1, 0).applyQuaternion(q);
    return this.face(this.z.copy(b).sub(at).normalize(), this.lb);
  }
}

/** Lo más bajo que salen los avisos de la vista (m sobre el suelo) y lo más cerca de los ojos al acercarse a él (m). */
export const VIEW_FLOOR = { y: 0.16, min: 0.6 };

// ¿Tapa este panel (w × h en su plano) alguno de los n que no se tapan? Uno sin prueba de profundidad (los avisos de la vista) se
// dibuja encima de todo lo que cae dentro de su silueta, visto desde tus ojos
const ocH = new Vector3(), ocT = new Vector3();
const QX = [0, 0, 0, 0, 0, 0], QY = [0, 0, 0, 0, 0, 0], CX = [0, 0, 0, 0], CY = [0, 0, 0, 0], CZ = [0, 0, 0, 0];
export function panelHides(obj: Object3D, w: number, h: number, always: boolean, head: Vector3, threats: Threat[], n: number): boolean {
  obj.updateMatrixWorld();
  const e = obj.matrixWorld.elements, sc = Math.hypot(e[0], e[1], e[2]) || 1;
  obj.worldToLocal(ocH.copy(head));
  if (ocH.z <= 0.01) return false; // (por detrás no se ve)
  for (let i = 0; i < n; i++) {
    const T = threats[i];
    if (T.rect && T.u && T.v) {
      if (rectHides(obj, w, h, T)) return true;
      continue;
    }
    obj.worldToLocal(ocT.copy(T.p));
    if (ocT.z >= ocH.z) continue;
    const s = ocH.z / (ocH.z - ocT.z);
    if (!always && s > 1) continue;
    const m = (T.r / sc) * s, px = ocH.x + (ocT.x - ocH.x) * s, py = ocH.y + (ocT.y - ocH.y) * s;
    if (Math.abs(px) < w / 2 + m && Math.abs(py) < h / 2 + m) return true;
  }
  return false;
}
// (contra otro panel: su silueta, vista desde los ojos, sobre el plano de este; con un círculo que lo rodeara, el marcador —ancho y
// bajo— «tapaba» medio suelo y los avisos se apartaban sin motivo o se quedaban casi transparentes)
function rectHides(obj: Object3D, w: number, h: number, T: Threat): boolean {
  const near = ocH.z * 0.98;
  for (let k = 0; k < 4; k++) {
    const su = k === 0 || k === 3 ? -1 : 1, sv = k < 2 ? -1 : 1;
    obj.worldToLocal(ocT.copy(T.p).addScaledVector(T.u!, su).addScaledVector(T.v!, sv));
    CX[k] = ocT.x;
    CY[k] = ocT.y;
    CZ[k] = ocT.z;
  }
  // lo que queda por delante de los ojos, recortado y proyectado
  let n = 0;
  const put = (x: number, y: number, z: number): void => {
    const s = ocH.z / (ocH.z - z);
    QX[n] = ocH.x + (x - ocH.x) * s;
    QY[n++] = ocH.y + (y - ocH.y) * s;
  };
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4, a = CZ[k] < near, b = CZ[j] < near;
    if (a) put(CX[k], CY[k], CZ[k]);
    if (a !== b) {
      const t = (near - CZ[k]) / (CZ[j] - CZ[k]);
      put(CX[k] + (CX[j] - CX[k]) * t, CY[k] + (CY[j] - CY[k]) * t, near);
    }
  }
  if (n < 3) return false;
  // ejes que los separan: los del panel y los de cada lado del otro
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < n; k++) {
    x0 = Math.min(x0, QX[k]);
    x1 = Math.max(x1, QX[k]);
    y0 = Math.min(y0, QY[k]);
    y1 = Math.max(y1, QY[k]);
  }
  if (x0 > w / 2 || x1 < -w / 2 || y0 > h / 2 || y1 < -h / 2) return false;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, nx = QY[j] - QY[k], ny = QX[k] - QX[j], r = (Math.abs(nx) * w + Math.abs(ny) * h) / 2;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const p = QX[i] * nx + QY[i] * ny;
      lo = Math.min(lo, p);
      hi = Math.max(hi, p);
    }
    if (lo > r || hi < -r) return false;
  }
  return true;
}

/** Un aviso con sus huecos: si en el suyo tapa algo, se va a otro; si no hay ninguno
 * libre, se aclara (fade). */
export interface HudSpot {
  z: number;
  w: number;
  h: number;
  slot: number;
  off: Vector3;
  fade: number;
}
export const hudSpot = (slots: Slots, z: number, w: number, h: number): HudSpot => ({ z, w, h, slot: 0, off: new Vector3(slots[0][0], slots[0][1], z), fade: 1 });

const hl = new Vector3(), dummy = new Object3D();
/** Dónde va el aviso: el hueco libre, deslizándose hacia él. */
export function hudSlot(V: ViewFrame, P: HudSpot, slots: Slots, head: HeadPose, lying: boolean, threats: Threat[], n: number, dt: number, out: Vector3, snap = false): Vector3 {
  const free = (i: number): boolean => {
    if (!n) return true;
    V.hudLocal(hl.set(slots[i][0], slots[i][1], P.z), dummy.position, head, lying, P.w / 2);
    // (tan pequeño y tan de cara como se verá ahí)
    dummy.scale.setScalar(V.near);
    dummy.quaternion.copy(V.hudQAt(head, lying, dummy.position, V.near));
    return !panelHides(dummy, P.w, P.h, true, head.p, threats, n);
  };
  let pick = slots[P.slot] && free(P.slot) ? P.slot : -1;
  for (let i = 0; pick < 0 && i < slots.length; i++) if (free(i)) pick = i;
  if (pick >= 0) P.slot = pick;
  else P.slot = Math.min(P.slot, slots.length - 1);
  // (recién salido, `snap`: en su hueco desde el principio)
  P.off.lerp(hl.set(slots[P.slot][0], slots[P.slot][1], P.z), snap ? 1 : 1 - Math.exp(-dt * 10));
  P.fade += ((pick >= 0 ? 1 : 0.15) - P.fade) * (snap ? 1 : Math.min(1, dt * 8));
  return V.hudLocal(P.off, out, head, lying, P.w / 2);
}

// Los avisos no siguen la mirada (así no hay quien los lea): salen delante y se quedan quietos en el mundo; solo se recolocan,
// deslizándose, si dejan de verse un rato (miras más de 50° a otro lado o te mueves 60 cm)
export const LAZY = { ang: (50 * Math.PI) / 180, t: 0.8, move: 0.6, more: (10 * Math.PI) / 180 };
export interface Lazy {
  init: boolean;
  at: Vector3;
  q: Quaternion;
  home: Vector3;
  away: number;
  go: boolean;
  vis: number;
}
export const mkLazy = (): Lazy => ({ init: false, at: new Vector3(), q: new Quaternion(), home: new Vector3(), away: 0, go: false, vis: 1 });
const lz = new Vector3(), lf = new Vector3();
export function lazyAt(V: ViewFrame, L: Lazy, want: Vector3, wantQ: Quaternion, head: HeadPose, dt: number, ang = LAZY.ang): Lazy {
  if (!L.init) {
    L.init = true;
    L.away = 0;
    L.go = false;
    L.vis = 1;
    L.at.copy(want);
    L.q.copy(wantQ);
    L.home.copy(head.p);
    return L;
  }
  if (V.fix.on) {
    const k = 1 - Math.exp(-dt * 7);
    L.at.lerp(want, k);
    L.q.slerp(wantQ, k);
    L.go = false;
    return L;
  }
  // (lo lejos de la mirada que está, contra lo que se admite o lo que le toca en su sitio: el que va a un lado, a un lado)
  lf.set(0, 0, -1).applyQuaternion(head.q);
  const far = Math.max(ang, lz.subVectors(want, head.p).angleTo(lf) + LAZY.more);
  const off = head.p.distanceTo(L.home) > LAZY.move || lz.subVectors(L.at, head.p).angleTo(lf) > far;
  L.away = off ? L.away + dt : 0;
  if (L.away > LAZY.t) L.go = true;
  // (mientras te echas o te das la vuelta, lo de arriba del texto aún gira con tu cabeza: el aviso va con él. Se quedaba como lo
  // cogiera al salir y, al calibrar tumbado, se veía «doblado»: lo vio el usuario en los abdominales)
  if (V.lie.on && !V.lie.lock) L.go = true;
  if (L.go) {
    const k = 1 - Math.exp(-dt * 7);
    L.at.lerp(want, k);
    L.q.slerp(wantQ, k);
    if (L.at.distanceTo(want) < 0.03) {
      L.go = false;
      L.away = 0;
      L.home.copy(head.p);
    }
  }
  return L;
}

/** Si el aviso tapa algo que viene, se recoloca y, mientras, se aclara. Devuelve su opacidad. */
export function lazyClear(L: Lazy, obj: Object3D, w: number, h: number, head: Vector3, threats: Threat[], n: number, dt: number): number {
  const hides = n > 0 && panelHides(obj, w, h, true, head, threats, n);
  if (hides) L.go = true;
  L.vis += ((hides ? 0.15 : 1) - L.vis) * Math.min(1, dt * 12);
  return L.vis;
}
