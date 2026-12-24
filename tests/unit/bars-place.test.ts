// La barra y la paralela se colocan a lo largo de la línea entre tus manos (src/modes/bars/place.ts y
// src/scene-assets/bars.scene-asset.ts). La paralela única se pintaba a lo largo de X y se giraba como si fuera a lo largo
// de Z: quedaba atravesada, perpendicular a tus manos.
import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { createDipBars, createDoorBar } from '../../src/scene-assets/bars.scene-asset.js';

// hacia dónde apunta la barra (su cilindro va a lo largo de su Y), una vez girada como la gira place.ts (barra, atan2(-dz, dx);
// paralela única, atan2(dx, dz)), comparado con la línea entre las manos: 1, a lo largo; 0, atravesada
function along(grp: ReturnType<typeof createDoorBar>['grp'], yaw: number, hands: Vector3): number {
  grp.rotation.y = yaw;
  grp.updateMatrixWorld(true);
  const q = grp.children[0].getWorldQuaternion(new Quaternion());
  return Math.abs(new Vector3(0, 1, 0).applyQuaternion(q).dot(hands.clone().normalize()));
}

describe('colocar los aparatos con las manos', () => {
  for (const [dx, dz] of [[0.8, 0], [0, 0.6], [0.5, 0.5], [-0.3, 0.7]]) {
    const hands = new Vector3(dx, 0, dz);
    it(`la barra va de una mano a la otra (manos ${dx}, ${dz})`, () => {
      expect(along(createDoorBar(0.9, 2.2).grp, Math.atan2(-dz, dx), hands)).toBeCloseTo(1, 5);
    });
    it(`la paralela única, también (manos ${dx}, ${dz})`, () => {
      expect(along(createDipBars(0.58, 0.7, 0.95, true).grp, Math.atan2(dx, dz), hands)).toBeCloseTo(1, 5);
    });
  }
});

// Al colgarte, el aparato va donde están tus manos (src/modes/bars/place.ts: GripFix; pedido del usuario: «que la barra no
// estuviera precolocada… al colgarse de ella… fuera el que determinara dónde va»).
import { GRIP, GripFix, gripOk } from '../../src/modes/bars/place.js';
import type { PlaceEnv } from '../../src/modes/bars/env.js';

describe('colocar el aparato al colgarte', () => {
  const DT = 1 / 72;
  const mk = (hy: number) => {
    const hand = () => ({ ok: true, est: null as null | string, isHand: false, wrist: new Vector3(), J: [] });
    const env = { head: { p: new Vector3(0.1, hy, 2) }, hands: { left: hand(), right: hand() } } as unknown as PlaceEnv;
    return env;
  };
  const run = (env: PlaceEnv, G: GripFix, secs: number, wob = 0): boolean => {
    let done = false;
    for (let t = 0; t < secs && !done; t += DT) {
      const e = env as unknown as { hands: { left: { wrist: Vector3 }; right: { wrist: Vector3 } } };
      e.hands.left.wrist.set(-0.3 + Math.sin(t * 9) * wob, 2.2, 2.05);
      e.hands.right.wrist.set(0.3 + Math.sin(t * 9) * wob, 2.2, 1.95);
      done = G.step(DT, env, 'door');
    }
    return done;
  };
  it('colgado y quieto un segundo, la barra queda entre tus manos', () => {
    const env = mk(1.75), G = new GripFix();
    expect(run(env, G, GRIP.hold * 0.8)).toBe(false);
    expect(run(env, G, 0.4)).toBe(true);
    expect(G.L.x).toBeCloseTo(-0.3, 3);
    expect(G.R.x).toBeCloseTo(0.3, 3);
    expect((G.L.y + G.R.y) / 2).toBeCloseTo(2.2, 3);
  });
  it('moviendo las manos, no; sin verlas un rato, vale el sitio de la última vez', () => {
    const env = mk(1.75), G = new GripFix();
    expect(run(env, G, 3, 0.08)).toBe(false);
    const e = env as unknown as { hands: { left: { ok: boolean }; right: { ok: boolean } } };
    e.hands.left.ok = false;
    for (let t = 0; t < GRIP.wait + 0.2; t += DT) G.step(DT, env, 'door');
    expect(G.stale).toBe(true);
  });
  it('las manos tienen que estar arriba, separadas y a la par', () => {
    expect(gripOk('door', 1.7, new Vector3(-0.3, 2.2, 0), new Vector3(0.3, 2.2, 0))).toBe(true);
    expect(gripOk('door', 1.7, new Vector3(-0.3, 1.5, 0), new Vector3(0.3, 1.5, 0))).toBe(false); // (abajo: no agarras)
    expect(gripOk('door', 1.7, new Vector3(-0.05, 2.2, 0), new Vector3(0.05, 2.2, 0))).toBe(false); // (juntas)
    expect(gripOk('door', 1.7, new Vector3(-0.3, 2.2, 0), new Vector3(0.3, 2.45, 0))).toBe(false); // (a distinta altura)
  });
});

// Hacia dónde queda «delante» en cada aparato (src/modes/bars/equip.ts: frontTurn): el marcador y el bosque de noche van con ello. Antes el
// marcador se ponía respecto a la arena y, según cómo estuviera la barra en la habitación, podía quedar a tu espalda.
import { eqWorld, frontTurn, type EqPose } from '../../src/modes/bars/equip.js';

describe('tu «delante» en el aparato', () => {
  const YAWS = [0, 0.7, -2.1, 3.05];
  const pose = (yaw: number): EqPose => ({ x: 0.4, z: -0.9, yaw }) as EqPose;
  /** El rumbo (−Z girado `yaw`) y su producto con una dirección del aparato (en sus ejes). */
  const facing = (e: EqPose, turn: number, lx: number, lz: number): number => {
    const a = e.yaw + turn, d = eqWorld({ x: 0, z: 0, yaw: e.yaw }, lx, 0, lz, new Vector3());
    return -Math.sin(a) * d.x - Math.cos(a) * d.z;
  };
  for (const yaw of YAWS) {
    const e = pose(yaw), at = (lx: number, lz: number): Vector3 => eqWorld(e, lx, 1.8, lz, new Vector3());
    const dir = (lx: number, lz: number): Vector3 => eqWorld({ x: 0, z: 0, yaw }, lx, 0, lz, new Vector3());
    it(`colgado de la barra, hacia el lado al que miras (barra a ${yaw} rad)`, () => {
      expect(facing(e, frontTurn(e, 'door', false, at(0.1, 0.15), dir(0, -1)), 0, -1)).toBeCloseTo(1, 6);
      expect(facing(e, frontTurn(e, 'door', false, at(0.1, -0.15), dir(0, 1)), 0, 1)).toBeCloseTo(1, 6);
      // (justo debajo de la barra, lo dice la mirada, aunque mires algo de lado)
      expect(facing(e, frontTurn(e, 'door', false, at(0, 0.01), dir(0.7, 0.7)), 0, 1)).toBeCloseTo(1, 6);
      expect(facing(e, frontTurn(e, 'door', false, at(0, 0.01), dir(0.7, -0.7)), 0, -1)).toBeCloseTo(1, 6);
      // (con la cabeza a un lado de la barra, girarla para mirar no lo cambia)
      expect(facing(e, frontTurn(e, 'door', false, at(0, 0.15), dir(0.2, 1)), 0, -1)).toBeCloseTo(1, 6);
    });
    it(`bajo las dos paralelas, hacia los pies (a ${yaw} rad)`, () => {
      expect(facing(e, frontTurn(e, 'dip', false, at(0, 0.3), dir(0.1, 1)), 0, -1)).toBeCloseTo(1, 6);
      expect(facing(e, frontTurn(e, 'dip', false, at(0, -0.3), dir(0.1, -1)), 0, 1)).toBeCloseTo(1, 6);
    });
    it(`bajo una sola, cruzado: también hacia los pies (a ${yaw} rad)`, () => {
      expect(facing(e, frontTurn(e, 'dip', true, at(0.3, 0), dir(1, 0.1)), -1, 0)).toBeCloseTo(1, 6);
      expect(facing(e, frontTurn(e, 'dip', true, at(-0.3, 0), dir(-1, 0.1)), 1, 0)).toBeCloseTo(1, 6);
    });
  }
  it('aún sin colgarte, según quedan las manos: la derecha, a tu derecha', () => {
    // (como lo coloca place.ts: con la barra o con dos paralelas, de mano a mano va su X; con una sola, su Z)
    const L = new Vector3(-0.3, 1, 0), R = new Vector3(0.3, 1, 0), dx = R.x - L.x, dz = R.z - L.z;
    const two = pose(Math.atan2(-dz, dx)), one = pose(Math.atan2(dx, dz));
    for (const [e, cross] of [[two, false], [one, true]] as const) {
      const a = e.yaw + frontTurn(e, 'dip', cross, null, null);
      expect(-Math.sin(a)).toBeCloseTo(0, 6); // (los pies, hacia −Z: con la derecha en +X y boca arriba)
      expect(-Math.cos(a)).toBeCloseTo(-1, 6);
    }
    expect(frontTurn(two, 'door', false, null, null)).toBe(0);
  });
});
