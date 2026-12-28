// Los pies que pisan (src/style/feet.ts): el que toca el suelo no resbala aunque la animación y el cuerpo no casen, da un paso si el cuerpo
// se va, no se clava si a su dueño lo lleva un suelo que se mueve sin decirlo, y la pierna llega sin estirarse.
import { describe, expect, it } from 'vitest';
import { Bone, Group, Quaternion, Vector3 } from 'three';
import { Feet, legsOf, reach } from '../../src/style/feet.js';

const DT = 1 / 72;
/** Un muñeco: dos piernas de 40 + 40 cm (el pie, colgando de la pantorrilla o suelto, como en los zombis). */
function doll(loose = false) {
  const root = new Group(), hips = new Bone(), bones: Bone[] = [];
  hips.position.y = 0.82;
  root.add(hips);
  for (const [s, x] of [['L', 0.12], ['R', -0.12]] as const) {
    const up = new Bone(), low = new Bone(), foot = new Bone();
    up.name = 'UpperLeg' + s;
    low.name = 'LowerLeg' + s;
    foot.name = 'Foot' + s;
    up.position.x = x;
    low.position.y = -0.4;
    hips.add(up);
    up.add(low);
    if (loose) {
      foot.position.set(x, 0.05, 0);
      root.add(foot);
    } else {
      foot.position.y = -0.37;
      low.add(foot);
    }
    bones.push(up, low, foot);
  }
  root.updateMatrixWorld(true);
  const legs = legsOf(bones)!;
  /** Pone la pose de andar: cada pie, medio ciclo apoyado (yendo hacia atrás `step` m) y medio por el aire. */
  const walk = (ph: number, step: number): void => {
    for (let i = 0; i < 2; i++) {
      const k = (((ph + i * 0.5) % 1) + 1) % 1, on = k < 0.5, u = on ? k * 2 : (k - 0.5) * 2;
      const z = on ? step * (0.5 - u) : step * (u - 0.5), y = 0.05 + (on ? 0 : 0.14 * Math.sin(Math.PI * u));
      for (const b of [legs[i].up, legs[i].low!, legs[i].foot]) b.quaternion.identity();
      root.updateMatrixWorld(true);
      reach(legs[i], new Vector3(i ? -0.12 : 0.12, y, z).applyMatrix4(root.matrixWorld), new Vector3(1, 0, 0));
    }
  };
  return { root, legs, walk, feet: new Feet(root, legs) };
}
const foot = (d: ReturnType<typeof doll>, i: number): Vector3 => {
  d.root.updateMatrixWorld(true);
  return new Vector3().setFromMatrixPosition(d.legs[i].foot.matrixWorld);
};
const ZERO = new Vector3();

/** Lo que resbala un pie apoyado (m por segundo), con y sin clavarlo; el cuerpo va a `v` y la animación, como si fuera a `clip`. */
function slide(loose: boolean, v: number, clip: number, on: boolean): number {
  const d = doll(loose), step = 0.5, was = [new Vector3(NaN), new Vector3(NaN)], low = [false, false];
  let out = 0, n = 0;
  for (let t = 0; t < 5; t += DT) {
    d.root.position.z = v * t;
    d.walk((clip * t) / (2 * step), step);
    if (on) d.feet.step(DT, ZERO, v, true);
    for (let i = 0; i < 2; i++) {
      const p = foot(d, i), down = p.y < 0.055;
      if (t > 1 && down && low[i]) (out += Math.hypot(p.x - was[i].x, p.z - was[i].z)), n++;
      was[i].copy(p);
      low[i] = down;
    }
  }
  return out / (n * DT);
}

describe('los pies que pisan', () => {
  it('encuentra las piernas de cada familia de esqueletos; los que no tienen, nada', () => {
    const B = (l: string[]) => l.map((n) => Object.assign(new Bone(), { name: n }));
    expect(legsOf(B(['thL', 'knL', 'anL', 'thR', 'knR', 'anR']))?.length).toBe(2);
    expect(legsOf(B(['thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r']))?.length).toBe(2);
    expect(legsOf(B(['LegL', 'FootL', 'LegR', 'FootR']))?.[0].low).toBeNull();
    expect(legsOf(B(['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']))?.length).toBe(2);
    expect(legsOf(B(['Body', 'Head']))).toBeNull();
  });
  it('la pierna llega a donde se le pide, sin estirarse, y el pie mira igual', () => {
    for (const loose of [false, true]) {
      const d = doll(loose), q0 = d.legs[0].foot.getWorldQuaternion(new Quaternion()), to = new Vector3(0.2, 0.12, 0.25);
      reach(d.legs[0], to, new Vector3(1, 0, 0));
      expect(foot(d, 0).distanceTo(to), String(loose)).toBeLessThan(0.02);
      expect(Math.abs(d.legs[0].foot.getWorldQuaternion(new Quaternion()).dot(q0))).toBeGreaterThan(0.9999);
      const a = new Vector3().setFromMatrixPosition(d.legs[0].up.matrixWorld), b = new Vector3().setFromMatrixPosition(d.legs[0].low!.matrixWorld);
      expect(a.distanceTo(b)).toBeCloseTo(0.4, 5);
    }
  });
  it('apoyado, no resbala, aunque el cuerpo vaya más despacio o más deprisa que la animación', () => {
    for (const loose of [false, true]) for (const [v, clip] of [[1, 0.75], [0.7, 1], [2.4, 2]]) {
      const before = slide(loose, v, clip, false), now = slide(loose, v, clip, true);
      expect(before).toBeGreaterThan(0.2);
      expect(now, `${v} con ${clip}`).toBeLessThan(before * 0.12);
    }
  });
  it('al girar parado no pivota: se queda y luego da un paso, un pie y después el otro', () => {
    const d = doll();
    let both = 0, steps = 0, on = [false, false];
    for (let t = 0; t < 3; t += DT) {
      d.root.rotation.y = Math.min(2.4, t);
      for (let i = 0; i < 2; i++) for (const b of [d.legs[i].up, d.legs[i].low!, d.legs[i].foot]) b.quaternion.identity();
      d.root.updateMatrixWorld(true);
      d.feet.step(DT, ZERO, 0, true);
      const p = [d.feet.planted(0), d.feet.planted(1)];
      if (t > 0.1 && !p[0] && !p[1]) both++;
      for (let i = 0; i < 2; i++) if (on[i] && !p[i]) steps++;
      on = p;
    }
    expect(steps).toBeGreaterThan(1);
    expect(both).toBeLessThan(4); // (nunca los dos por el aire)
  });
  it('si lo lleva un suelo que se mueve y no se dice, sigue con su animación; si se dice, pisa ese suelo', () => {
    const d = doll();
    let on = 0;
    const g = new Vector3(0, 0, -1);
    // (anda sin avanzar: el suelo viene hacia él)
    for (let t = 0; t < 2; t += DT) {
      d.walk(t, 0.5);
      d.feet.step(DT, ZERO, 0, true);
      if (t > 0.3 && (d.feet.planted(0) || d.feet.planted(1))) on++;
    }
    expect(on).toBe(0);
    d.feet.reset();
    for (let t = 0; t < 2; t += DT) {
      d.walk(t, 0.5);
      d.feet.step(DT, g, 1, true);
      if (t > 0.5 && (d.feet.planted(0) || d.feet.planted(1))) on++;
    }
    expect(on).toBeGreaterThan(60);
  });
  it('en una voltereta no se clava', () => {
    const d = doll();
    for (let t = 0; t < 0.5; t += DT) d.feet.step(DT, ZERO, 0, false);
    expect(d.feet.planted(0) || d.feet.planted(1)).toBe(false);
  });
});
