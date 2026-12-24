/**
 * El espinazo del dragón oriental (lógica pura): por dónde va su cuerpo en cada fotograma. La cabeza va delante y el cuerpo la sigue por
 * el camino que ha hecho (respecto a ti, que vuelas con ella); el viento de tu vuelo lo estira hacia atrás, lejos de ti, como una cometa,
 * y encima una onda corre de la cabeza a la cola: serpentea aunque la cabeza esté quieta. Al encabritarse, el cuello se recoge en ese;
 * lanzado, el cuerpo se tensa; y un golpe le baja por el cuerpo como un latigazo.
 *
 * Ni se estira ni se parte: de un hueso al siguiente hay siempre lo mismo (`LINK` cabezas) y nunca dobla más de `TURN`. Cada hueso, con su
 * frente hacia la cabeza y el lomo arriba, que se vence hacia dentro en las curvas. Sin crear nada en cada fotograma.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

/** Los huesos de su espinazo, lo que hay de uno a otro y de la cabeza a la nuca (× lo que mide la cabeza): los del modelo
 * (tests/enemigos/oriental.mjs). */
export const VERTS = 30, LINK = 10.6 / (VERTS - 1), NAPE = 0.42;
/** Lo que dobla, como mucho, de un hueso al siguiente (rad). */
export const TURN = 0.42;
/** Lo que se guarda del camino de la cabeza (cada `EACH` s), en cuántos puntos se dibuja la curva, lo que el cuerpo se aleja con el viento
 * (m/s) y la onda (veces a lo largo, rad/s y lo ancha, × el largo). */
const HIST = 460, EACH = 0.018, CURVE = 64, DRIFT = 7, WAVES = 1.8, WAVE_W = 3.4, WAVE_A = 0.085, TAU = Math.PI * 2;
/** El latigazo de un golpe: lo deprisa que baja por el cuerpo (cuerpos por segundo). */
const WHIP = 1.5;

export interface SpineIn {
  /** La cabeza (donde está y hacia dónde mira), la nuca de verdad (echada atrás al encabritarse) y tú, en el mismo sitio. */
  head: Vector3;
  face: Quaternion;
  nape: Vector3;
  you: Vector3;
  /** Hacia dónde vuelas (el viento viene de ahí). */
  fx: number;
  fz: number;
  /** Lo recogido que está el cuello (0 a 1), lo tenso que va el cuerpo (0 a 1) y lo flojo (0 a 1: derribado). */
  coil: number;
  taut: number;
  limp: number;
}

export class Spine {
  /** Cada hueso: dónde está y cómo está girado (+z hacia la cabeza, +y el lomo). */
  readonly at = Array.from({ length: VERTS }, () => new Vector3());
  readonly turn = Array.from({ length: VERTS }, () => new Quaternion());
  /** Lo que mide de la nuca a la punta (m). */
  readonly len: number;
  private readonly link: number;
  private readonly hx = new Float32Array(HIST);
  private readonly hy = new Float32Array(HIST);
  private readonly hz = new Float32Array(HIST);
  private readonly ht = new Float64Array(HIST);
  private hn = 0;
  private hi = 0;
  private clock = 0;
  private whip = 9;
  private whipK = 0;
  private readonly cx = new Float32Array(CURVE);
  private readonly cy = new Float32Array(CURVE);
  private readonly cz = new Float32Array(CURVE);
  private readonly ca = new Float32Array(CURVE);
  private readonly f = new Vector3();
  private readonly u = new Vector3();
  private readonly s = new Vector3();
  private readonly d = new Vector3();
  private readonly w = new Vector3();
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();

  /** hs: lo que mide su cabeza (m). */
  constructor(readonly hs: number) {
    this.link = LINK * hs;
    this.len = this.link * (VERTS - 1);
  }

  /** Sale (o vuelve a salir): el camino empieza aquí. */
  reset(head: Vector3, you: Vector3): void {
    this.hn = this.hi = this.clock = 0;
    this.whip = 9;
    this.push(head.x - you.x, head.y - you.y, head.z - you.z);
  }
  /** Le dan: un latigazo que le baja por el cuerpo (`k`, lo fuerte). */
  crack(k: number): void {
    this.whip = 0;
    this.whipK = k;
  }

  private push(x: number, y: number, z: number): void {
    // (el último punto es siempre el de ahora; se queda fijo uno cada `EACH` s: lo mismo a 72 que a 120 fotogramas)
    const prev = (this.hi - 1 + HIST) % HIST;
    if (this.hn < 2 || this.clock - this.ht[prev] >= EACH) {
      this.hi = this.hn ? (this.hi + 1) % HIST : 0;
      this.hn = Math.min(HIST, this.hn + 1);
    }
    this.hx[this.hi] = x;
    this.hy[this.hi] = y;
    this.hz[this.hi] = z;
    this.ht[this.hi] = this.clock;
  }

  step(dt: number, I: SpineIn): void {
    this.clock += dt;
    this.whip += dt * WHIP;
    const hs = this.hs, L = this.len, T = L / DRIFT, w = this.clock, { you } = I;
    this.push(I.head.x - you.x, I.head.y - you.y, I.head.z - you.z);
    // la curva: el camino de la cabeza, estirado por el viento, y la onda
    const amp = WAVE_A * L * (1 - 0.7 * I.taut) * (1 - 0.45 * I.limp), wav = WAVE_W * (1 - 0.6 * I.limp);
    let k = this.hi, left = this.hn - 1;
    for (let i = 0; i < CURVE; i++) {
      const s = (i / (CURVE - 1)) * 1.3, tau = s * T, at = w - tau;
      while (left > 0 && this.ht[k] > at) {
        k = (k - 1 + HIST) % HIST;
        left--;
      }
      const k2 = (k + 1) % HIST, t0 = this.ht[k], t1 = this.ht[k2], u = left < this.hn - 1 && t1 > t0 ? Math.min(1, Math.max(0, (at - t0) / (t1 - t0))) : 0;
      const rx = this.hx[k] + (this.hx[k2] - this.hx[k]) * u, ry = this.hy[k] + (this.hy[k2] - this.hy[k]) * u, rz = this.hz[k] + (this.hz[k2] - this.hz[k]) * u;
      // (lejos de ti: hacia donde está respecto a ti, algo hacia delante y un poco arriba)
      let dx = rx + I.fx * 4, dz = rz + I.fz * 4;
      const dm = Math.hypot(dx, dz) || 1, drift = DRIFT * tau, on = Math.min(1, s * 3);
      dx /= dm;
      dz /= dm;
      let side = Math.sin(WAVES * TAU * s - wav * w) * amp * on, up = Math.sin(WAVES * 4.1 * s - wav * 0.7 * w + 1) * 0.45 * amp * on + drift * (0.12 + 0.2 * I.limp);
      // el cuello, recogido en ese
      if (s < 0.34) {
        const c = I.coil * hs * Math.sin((s / 0.34) * Math.PI);
        side += 0.95 * c * Math.sin((s / 0.34) * TAU);
        up += 0.75 * c;
      }
      // (el latigazo del golpe)
      const g = (s - this.whip) / 0.09;
      if (g * g < 9) up += this.whipK * hs * 0.5 * Math.exp(-g * g) * Math.min(1, s * 8);
      this.cx[i] = you.x + rx + dx * drift - dz * side;
      this.cy[i] = you.y + ry + up;
      this.cz[i] = you.z + rz + dz * drift + dx * side;
      this.ca[i] = i ? this.ca[i - 1] + Math.hypot(this.cx[i] - this.cx[i - 1], this.cy[i] - this.cy[i - 1], this.cz[i] - this.cz[i - 1]) : 0;
    }
    // los huesos, uno detrás de otro: hacia su punto de la curva, sin pasarse de doblar
    const f = this.f.set(0, 0, -1).applyQuaternion(I.face), P = this.at, end = this.ca[CURVE - 1];
    P[0].copy(I.nape);
    const a0 = NAPE * hs + I.nape.distanceTo(this.w.copy(I.head).addScaledVector(f, NAPE * hs));
    let j = 0;
    for (let i = 1; i < VERTS; i++) {
      const a = Math.min(end - 1e-3, a0 + i * this.link);
      while (j < CURVE - 2 && this.ca[j + 1] < a) j++;
      const v = Math.min(1, Math.max(0, (a - this.ca[j]) / Math.max(1e-5, this.ca[j + 1] - this.ca[j])));
      this.d.set(this.cx[j] + (this.cx[j + 1] - this.cx[j]) * v, this.cy[j] + (this.cy[j + 1] - this.cy[j]) * v, this.cz[j] + (this.cz[j + 1] - this.cz[j]) * v).sub(P[i - 1]);
      // (si el punto le ha quedado encima, sigue recto)
      if (this.d.lengthSq() > (this.link * 0.2) ** 2) {
        this.d.normalize();
        const c = Math.min(1, Math.max(-1, f.dot(this.d))), an = Math.acos(c);
        if (an <= TURN) f.copy(this.d);
        else {
          this.w.crossVectors(f, this.d);
          if (this.w.lengthSq() < 1e-8) this.w.set(0, 1, 0);
          f.applyQuaternion(this.q.setFromAxisAngle(this.w.normalize(), TURN)).normalize();
        }
      }
      P[i].copy(P[i - 1]).addScaledVector(f, this.link);
    }
    // cómo está girado cada uno: el lomo sigue al del anterior, tira hacia arriba y se vence hacia dentro de la curva
    const U = this.u.set(0, 1, 0).applyQuaternion(I.face);
    for (let i = 0; i < VERTS; i++) {
      const A = P[Math.max(0, i - 1)], B = P[Math.min(VERTS - 1, i + 1)];
      this.d.copy(A).sub(B).normalize();
      if (i === 0) this.d.add(this.w.set(0, 0, 1).applyQuaternion(I.face)).normalize();
      this.w.copy(A).add(B).addScaledVector(P[i], -2).divideScalar(this.link);
      if (i === 0 || i === VERTS - 1) this.w.set(0, 0, 0);
      U.addScaledVector(this.w, 0.55);
      U.y += 0.14 * (1 - I.limp);
      U.addScaledVector(this.d, -U.dot(this.d));
      if (U.lengthSq() < 1e-6) U.set(0, 0, 1).addScaledVector(this.d, -this.d.z);
      U.normalize();
      this.s.crossVectors(U, this.d);
      this.turn[i].setFromRotationMatrix(this.m.makeBasis(this.s, U, this.d));
    }
  }
}
