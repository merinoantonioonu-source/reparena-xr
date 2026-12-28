/**
 * Los pies que pisan (pedido del usuario: «aún más realismo en los movimientos de los enemigos»): encima de la animación de andar, cada
 * pie que toca el suelo se queda clavado donde pisó hasta que la animación lo levanta. Antes, al arrancar, al frenar, al girar o al
 * echarse encima de ti, los pies resbalaban como sobre hielo. Si el cuerpo se va demasiado lejos (gira parado, lo empujan), da un paso
 * para recolocarse: un pie y luego el otro. La pierna se dobla sola para llegar (cadera, rodilla y tobillo).
 *
 * Vale para cualquier esqueleto con piernas (`legsOf`) y para cualquier modo: solo clava un pie que en el mundo está casi quieto, así que
 * si a alguien lo lleva un suelo que se mueve y no se dice (`ground`), se queda con su animación de siempre. Solo Three (tests/unit/feet.test.ts).
 */
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';

export interface LegBones {
  /** El muslo, la pantorrilla (los monstruitos no tienen) y el pie. */
  up: Object3D;
  low: Object3D | null;
  foot: Object3D;
}

const LEGS: readonly (readonly [string, string, string])[] = [
  ['UpperLeg#', 'LowerLeg#', 'Foot#'], // (los zombis y los piratas)
  ['upperleg#', 'lowerleg#', 'foot#'], // (los esqueletos)
  ['thigh_#', 'calf_#', 'foot_#'], // (el diablillo y el puglin)
  ['th#', 'kn#', 'an#'], // (los robots)
  ['BackUpLeg#', 'BackLowLeg#', 'BackFoot#'], // (el velociraptor)
  ['Leg#', '', 'Foot#'], // (los monstruitos)
];
/** Las dos piernas de un esqueleto (por sus nombres), o null si no tiene (los que vuelan, el cangrejo). */
export function legsOf(bones: readonly Object3D[]): LegBones[] | null {
  const find = (n: string): Object3D | undefined => bones.find((b) => b.name === n);
  const z = ['Left', 'Right'].map((s) => ({ up: find(s + 'UpLeg'), low: find(s + 'Leg'), foot: find(s + 'Foot') })); // (el primer zombi)
  if (z.every((l) => l.up && l.low && l.foot)) return z as LegBones[];
  for (const [u, l, f] of LEGS) for (const sides of [['L', 'R'], ['l', 'r']]) {
    const out = sides.map((s) => ({ up: find(u.replace('#', s)), low: l ? find(l.replace('#', s)) : null, foot: find(f.replace('#', s)) }));
    if (out.every((q) => q.up && q.low !== undefined && q.foot)) return out as LegBones[];
  }
  return null;
}

/** Lo que da de sí (respecto a lo que mide la pierna): lo alto que puede ir un pie para darlo por apoyado y para darlo por levantado, y lo
 * que se deja atrás (y girar, rad) antes de dar un paso; lo que tarda ese paso (s) y lo que levanta el pie; y lo deprisa que se funde con la animación (1/s). */
export const FEET = { down: 0.07, up: 0.13, far: 0.34, turn: 0.75, stepT: 0.24, stepH: 0.14, blend: 13 };

const A = new Vector3(), B = new Vector3(), C = new Vector3(), T = new Vector3(), ab = new Vector3(), cb = new Vector3(), ac = new Vector3(), at = new Vector3(), ax = new Vector3();
const UP = new Vector3(0, 1, 0), wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const q = new Quaternion(), p = new Quaternion(), qf = new Quaternion(), m = new Matrix4();
const at3 = (o: Object3D, out: Vector3): Vector3 => out.setFromMatrixPosition(o.matrixWorld);

/** Gira un hueso `ang` alrededor de un eje del mundo y pone al día sus cuentas. */
function twist(b: Object3D, axis: Vector3, ang: number): void {
  if (Math.abs(ang) < 1e-5) return;
  q.setFromAxisAngle(axis, ang);
  b.parent!.getWorldQuaternion(p);
  b.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
  b.updateWorldMatrix(false, true);
}
const angle = (a: Vector3, b: Vector3): number => Math.acos(MathUtils.clamp(a.dot(b) / (a.length() * b.length() || 1), -1, 1));

/** Lleva el pie de una pierna a `to` (en el mundo) doblando la rodilla lo justo; el pie sigue mirando a donde miraba. `side`, hacia dónde
 * está su costado; `yaw`, lo que se gira el pie sobre el suelo (rad) (por si la pierna va tiesa y no se sabe hacia dónde dobla). Con sus matrices al día. */
export function reach(leg: LegBones, to: Vector3, side: Vector3, yaw = 0): void {
  const { up, low, foot } = leg;
  at3(up, A);
  at3(foot, C);
  T.copy(to);
  foot.getWorldQuaternion(qf);
  if (yaw) qf.premultiply(q.setFromAxisAngle(UP, yaw));
  if (low) {
    at3(low, B);
    ab.subVectors(B, A);
    cb.subVectors(C, B);
    const l1 = ab.length(), l2 = cb.length(), d = MathUtils.clamp(at.subVectors(T, A).length(), Math.abs(l1 - l2) * 1.02 + 1e-4, (l1 + l2) * 0.999);
    ac.subVectors(C, A);
    ax.crossVectors(ac, ab);
    if (ax.lengthSq() < 1e-8 * l1 * l1) ax.copy(side);
    ax.normalize();
    const hip0 = angle(ac, ab), knee0 = angle(ab.negate(), cb), hip1 = Math.acos(MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), knee1 = Math.acos(MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    // (abre o cierra la rodilla: el muslo, por su ángulo en la cadera; la pantorrilla, por el suyo, sin contar lo que ya la lleva el muslo)
    twist(up, ax, hip1 - hip0);
    twist(low, ax, knee1 - knee0);
    // (dónde queda el final de la pierna: el pie, si cuelga de ella; si no, el que tendría)
    if (foot.parent === low) at3(foot, C);
    else C.copy(at3(low, B)).add(cb.applyAxisAngle(ax, hip1 - hip0 + knee1 - knee0));
  }
  ac.subVectors(C, A);
  at.subVectors(T, A);
  ax.crossVectors(ac, at);
  if (ax.lengthSq() > 1e-12) twist(up, ax.normalize(), angle(ac, at));
  // el pie: en su sitio (los que no cuelgan de la pierna, y los de una sola pieza, que dan un poco de sí) y mirando igual
  const hang = foot.parent === low;
  if (!hang) {
    foot.parent!.updateWorldMatrix(false, false);
    foot.position.copy(T).applyMatrix4(m.copy(foot.parent!.matrixWorld).invert());
  }
  foot.parent!.getWorldQuaternion(p);
  foot.quaternion.copy(p.invert()).multiply(qf);
  foot.updateWorldMatrix(false, true);
}

/** Un pie: dónde pisó y lo que le falta para volver a su animación. */
class Foot {
  on = false;
  readonly lock = new Vector3();
  readonly off = new Vector3();
  readonly now = new Vector3();
  readonly was = new Vector3(NaN, 0, 0);
  /** Hacia dónde miraba el cuerpo al pisar, y lo que le falta al pie por girar (rad). */
  yaw = 0;
  turn = 0;
  /** Lo más bajo que ha llegado (sobre los pies del modelo): apoyado. */
  floor = Infinity;
  /** Dando un paso para recolocarse (s que le quedan). */
  stepT = 0;
}

export class Feet {
  readonly feet = [new Foot(), new Foot()];
  private len = 0;
  private readonly side = new Vector3();
  constructor(readonly root: Object3D, readonly legs: LegBones[]) {}

  /** ¿Está clavado? (0, el izquierdo; 1, el derecho) */
  planted(i: number): boolean {
    return this.feet[i].on;
  }

  /** Un fotograma, ya con la animación puesta: `ground`, la velocidad del suelo que pisa; `speed`, lo deprisa que va (m/s); `ok`, si puede
   * clavar los pies (no, en una voltereta o por los aires). */
  step(dt: number, ground: Vector3, speed: number, ok: boolean): void {
    const e = this.root.matrixWorld.elements, y0 = e[13], face = Math.atan2(e[8], e[10]);
    for (const l of this.legs) l.foot.updateWorldMatrix(true, false);
    if (!this.len) {
      for (const l of this.legs) l.up.updateWorldMatrix(true, false);
      const [l] = this.legs, u = at3(l.up, A), f = at3(l.foot, C);
      this.len = l.low ? (l.low.updateWorldMatrix(true, false), at3(l.low, B), B.distanceTo(u) + B.distanceTo(f)) : u.distanceTo(f) * 1.6;
    }
    const L = this.len, far = FEET.far * L;
    for (let i = 0; i < 2; i++) {
      const F = this.feet[i], O = this.feet[1 - i], N = at3(this.legs[i].foot, F.now), h = N.y - y0;
      // (lo deprisa que lo mueve la animación en el mundo, sin lo que se mueve su suelo)
      const v = Number.isNaN(F.was.x) ? 9 : Math.hypot((N.x - F.was.x) / dt - ground.x, (N.z - F.was.z) / dt - ground.z);
      F.was.copy(N);
      if (ok) F.floor = Math.min(F.floor, h);
      const down = ok && h < F.floor + (F.on ? FEET.up : FEET.down) * L;
      F.stepT = Math.max(0, F.stepT - dt);
      if (F.on) {
        F.lock.x += ground.x * dt;
        F.lock.z += ground.z * dt;
        F.turn = wrap(F.yaw - face);
        const gap = Math.hypot(N.x - F.lock.x, N.z - F.lock.z), spun = Math.abs(F.turn);
        if (!down || ((gap > far || spun > FEET.turn) && !(O.stepT > 0)) || gap > far * 1.7 || spun > FEET.turn * 1.8) {
          F.on = false;
          F.off.set(F.lock.x - N.x, 0, F.lock.z - N.z);
          if (gap > far * 1.7) F.off.multiplyScalar((far * 1.7) / gap);
          if (down) F.stepT = FEET.stepT; // (seguía en el suelo: levanta el pie y lo lleva a su sitio)
        }
      } else {
        F.off.multiplyScalar(Math.exp(-FEET.blend * dt));
        F.turn *= Math.exp(-FEET.blend * dt);
        if (down && !(F.stepT > 0) && v < 0.5 * speed + 0.7 * L && Math.hypot(F.off.x, F.off.z) < 0.1 * L) {
          F.on = true;
          F.lock.set(N.x + F.off.x, 0, N.z + F.off.z);
          F.yaw = face + F.turn;
        }
      }
      if (F.on) A.set(F.lock.x, N.y, F.lock.z);
      else A.copy(N).add(F.off);
      if (F.stepT > 0) A.y += FEET.stepH * L * Math.sin((Math.PI * F.stepT) / FEET.stepT);
      F.now.copy(A);
    }
    // (con los dos pies ya decididos, las piernas)
    const s = this.side.set(e[0], e[1], e[2]).normalize();
    for (let i = 0; i < 2; i++) {
      const F = this.feet[i];
      if (F.now.distanceToSquared(F.was) > 1e-6 || Math.abs(F.turn) > 0.01) reach(this.legs[i], F.now, s, F.turn);
    }
  }

  /** Como nuevo (ha cambiado de sitio de golpe). */
  reset(): void {
    for (const F of this.feet) {
      F.on = false;
      F.off.set(0, 0, 0);
      F.turn = 0;
      F.was.x = NaN;
      F.stepT = 0;
      F.floor = Infinity;
    }
    this.len = 0;
  }
}
