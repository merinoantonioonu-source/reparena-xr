/** Los avisos de la vista en cada postura (docs/ERGONOMIA.md): se leen enteros (dentro de lo que se ve con las gafas), derechos para
 * tus ojos, sin meterse en el suelo y sin tapar el marcador ni pisarse entre ellos. */
import { describe, expect, it } from 'vitest';
import { Euler, Object3D, Quaternion, Vector3 } from 'three';
import { hudSlot, hudSpot, lazyAt, mkLazy, mkThreat, panelHides, rectOf, ViewFrame, type HeadPose, type Threat } from '../../src/ui/view.js';
import { BIG_Z, bigSpot, centerSlots, NOTE_Z, pairOf, TOAST_Z, toastSlots, TROPHY, WAVE, type ViewPose } from '../../src/ui/view-slots.js';
import { BOARD_AR, BOARD_W, floorBoard, type FloorBoard, type FloorScene } from '../../src/ui/board-spot.js';

const DEG = 180 / Math.PI, TOAST = { w: 0.8, h: 0.16 };
const pose = (y: number, pitch: number, yaw = 0, roll = 0, x = 0, z = 0): HeadPose => ({ p: new Vector3(x, y, z), q: new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ')) });

interface Case {
  name: string;
  pose: ViewPose;
  board: FloorScene | 'left';
  heads: HeadPose[];
  lying: boolean;
}
// (la cabeza de cada postura: la de partida y las de mirar algo más arriba o más abajo)
const CASES: Case[] = [
  { name: 'de pie', pose: 'up', board: 'left', heads: [pose(1.62, -0.12), pose(1.62, 0), pose(1.62, -0.35)], lying: false },
  { name: 'sentado', pose: 'up', board: 'left', heads: [pose(1.12, -0.12), pose(1.12, 0.05)], lying: false },
  { name: 'en plancha', pose: 'prone', board: 'tiny', heads: [pose(0.62, -1.2), pose(0.62, -1.0), pose(0.55, -1.45), pose(0.7, -1.3), pose(0.62, -1.2, 0, 0.3)], lying: true },
  { name: 'en plancha, en Toques', pose: 'prone', board: 'touch', heads: [pose(0.62, -1.2), pose(0.5, -1.0)], lying: true },
  { name: 'superman, el tronco arriba', pose: 'prone', board: 'superman', heads: [pose(0.36, -0.7), pose(0.32, -0.75)], lying: true },
  { name: 'boca arriba', pose: 'supine', board: 'supine', heads: [pose(0.13, 1.45), pose(0.16, 1.3), pose(0.13, 1.5)], lying: true },
  { name: 'press de pecho', pose: 'sky', board: 'sky', heads: [pose(0.13, 1.45), pose(0.16, 1.35)], lying: true },
  { name: 'de lado, sobre un costado', pose: 'side', board: 'splank', heads: [pose(0.5, -0.05, 0, 1.25), pose(0.45, 0, 0, 1.5)], lying: true },
  { name: 'de lado, sobre el otro', pose: 'side', board: 'splank', heads: [pose(0.5, -0.05, 0, -1.25), pose(0.45, 0, 0, -1.5)], lying: true },
];

/** El marcador, como algo que no se tapa. */
function board(c: Case): { o: Object3D; w: number; h: number; t: Threat } {
  const o = new Object3D(), t = mkThreat();
  let w = 3.2;
  if (c.board === 'left') {
    // (de pie, a un lado: placeBoard, src/combat/game.ts)
    const R = 5, a = Math.min(1.2, Math.max(0.75, Math.atan((4.62 + 1.3) / 11) + Math.atan(w / 2 / R) + 0.03));
    o.position.set(-R * Math.sin(a), 2.15, -R * Math.cos(a));
    o.rotation.set(Math.atan((2.15 - 1.6) / R) * 0.8, Math.atan2(R * Math.sin(a), R * Math.cos(a)), 0, 'YXZ');
  } else {
    const b = floorBoard(c.board, {} as FloorBoard);
    w = b.w;
    o.position.set(b.x, b.y, b.z);
    o.rotation.x = b.rx;
  }
  const s = { x: 0, y: 0, z: 0, u: t.u, v: t.v };
  rectOf(o, w, w * BOARD_AR, s);
  t.p.set(s.x, s.y, s.z);
  t.rect = true;
  expect(w / BOARD_W).toBeGreaterThan(1);
  return { o, w, h: w * BOARD_AR, t };
}
const corners = (o: Object3D, w: number, h: number): Vector3[] => {
  o.updateMatrixWorld(true);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => o.localToWorld(new Vector3((x * w) / 2, (y * h) / 2, 0)));
};
/** Lo que se aparta de la mirada (grados, a los lados y arriba), visto por los ojos. */
function seen(h: HeadPose, p: Vector3): { x: number; y: number; ok: boolean } {
  const v = p.clone().sub(h.p).applyQuaternion(h.q.clone().invert());
  return { x: Math.atan2(v.x, -v.z) * DEG, y: Math.atan2(v.y, -v.z) * DEG, ok: v.z < 0 };
}
/** Lo ladeado que se ve el texto (grados). */
const tilt = (h: HeadPose, o: Object3D): number => {
  const u = new Vector3(1, 0, 0).applyQuaternion(o.quaternion).applyQuaternion(h.q.clone().invert());
  return Math.abs(Math.atan2(u.y, u.x) * DEG);
};
const settle = (V: ViewFrame, c: Case, h: HeadPose): void => {
  V.roll = c.pose === 'side';
  for (let i = 0; i < 120; i++) V.step(h, c.lying, false, 1 / 60);
};
const upSide = (h: HeadPose): number => Math.sign(new Vector3(1, 0, 0).applyQuaternion(h.q).y) || 1;

describe('los avisos en cada postura', () => {
  for (const c of CASES) {
    it(`${c.name}: el del centro con la caricatura y el breve, enteros a la vista, derechos y sin tapar el marcador`, () => {
      for (const h of c.heads) {
        const V = new ViewFrame(), B = board(c);
        settle(V, c, h);
        for (const [slots, w, H, z, max] of [
          [centerSlots(c.pose, upSide(h)), pairOf(c.pose, true).w, pairOf(c.pose, true).h, NOTE_Z, 1],
          [toastSlots(c.pose, upSide(h)), TOAST.w, TOAST.h, TOAST_Z, 1],
        ] as const) {
          const P = hudSpot(slots, z, w, H), o = new Object3D();
          for (let i = 0; i < 90; i++) hudSlot(V, P, slots, h, c.lying, [B.t], 1, 1 / 60, o.position);
          o.scale.setScalar(V.near);
          o.quaternion.copy(V.hudQAt(h, c.lying, o.position, V.near));
          const at = `${c.name} ${h.p.y} ${new Euler().setFromQuaternion(h.q, 'YXZ').x.toFixed(2)} hueco ${P.slot}`;
          expect(P.fade, at).toBeGreaterThan(0.95); // (hay un hueco libre: no se aclara)
          expect(panelHides(o, w, H, true, h.p, [B.t], 1), at).toBe(false);
          expect(V.near).toBeLessThanOrEqual(max + 1e-6);
          for (const p of corners(o, w, H)) {
            const s = seen(h, p);
            expect(p.y, at).toBeGreaterThan(-0.005);
            expect(s.ok, at).toBe(true);
            expect(Math.abs(s.x), at + ' a los lados').toBeLessThan(52);
            expect(Math.abs(s.y), at + ' arriba o abajo').toBeLessThan(48);
          }
          expect(tilt(h, o), at).toBeLessThan(c.pose === 'side' ? 1 : 19);
          expect(o.position.distanceTo(h.p), at).toBeGreaterThan(0.45);
        }
      }
    });
    it(`${c.name}: el logro y el panel entre oleadas, sin pisarse ni tapar el marcador`, () => {
      for (const h of c.heads) big(c, h);
    });
  }
  function big(c: Case, h: HeadPose): void {
      const V = new ViewFrame(), B = board(c);
      settle(V, c, h);
      V.step(h, c.lying, true, 1 / 60); // (en partida: ahí salen)
      const put = (what: 'trophy' | 'wave', w: number, H: number): Object3D => {
        const o = new Object3D(), [x, y] = bigSpot(c.pose, what);
        V.hudLocal(new Vector3(x * (c.pose === 'side' ? upSide(h) : 1), y, BIG_Z), o.position, h, c.lying, w / 2);
        o.scale.setScalar(V.near);
        o.quaternion.copy(V.hudQAt(h, c.lying, o.position, V.near));
        for (const p of corners(o, w, H)) expect(p.y).toBeGreaterThan(-0.005);
        return o;
      };
      const T = put('trophy', TROPHY.w, TROPHY.h), W = put('wave', WAVE.w, WAVE.h), t = mkThreat(), s = { x: 0, y: 0, z: 0, u: t.u, v: t.v };
      rectOf(T, TROPHY.w, TROPHY.h, s);
      t.p.set(s.x, s.y, s.z);
      t.rect = true;
      expect(panelHides(W, WAVE.w, WAVE.h, true, h.p, [t], 1)).toBe(false);
      for (const [o, w, H] of [[T, TROPHY.w, TROPHY.h], [W, WAVE.w, WAVE.h]] as const) expect(panelHides(o, w * 0.94, H * 0.94, true, h.p, [B.t], 1), `${c.name} ${w}`).toBe(false);
  }
});

describe('hacia dónde va el texto, echado', () => {
  it('boca abajo, también en los huecos de los lados: las líneas, a lo ancho del cuerpo (el del superman salía torcido)', () => {
    for (const yaw of [0, 0.7]) for (const h of [pose(0.2, -1.05, yaw), pose(0.34, -0.75, yaw), pose(0.62, -1.2, yaw)]) {
      const V = new ViewFrame(), right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      for (let i = 0; i < 120; i++) V.step(h, true, false, 1 / 60);
      for (const [slots, z] of [[centerSlots('prone'), NOTE_Z], [toastSlots('prone'), TOAST_Z]] as const) for (const [x, y] of slots) {
        const at = V.hudLocal(new Vector3(x, y, z), new Vector3(), h, true), q = V.hudQAt(h, true, at, V.near);
        expect(new Vector3(1, 0, 0).applyQuaternion(q).dot(right)).toBeGreaterThan(0.999);
        // (y de cara a ti: su frente mira hacia tus ojos)
        expect(new Vector3(0, 0, 1).applyQuaternion(q).dot(h.p.clone().sub(at).normalize())).toBeGreaterThan(0.75);
      }
    }
  });
  it('de una postura a otra (de boca abajo a boca arriba) o girándote en el suelo, vuelve a quedar derecho', () => {
    const V = new ViewFrame(), down = pose(0.62, -1.3), up = pose(0.13, 1.45), turned = pose(0.13, 1.45, 1.4);
    for (let i = 0; i < 120; i++) V.step(down, true, false, 1 / 60);
    for (const h of [up, turned]) {
      for (let i = 0; i < 180; i++) V.step(h, true, false, 1 / 60);
      const o = new Object3D();
      o.quaternion.copy(V.viewQ(h, true));
      expect(tilt(h, o)).toBeLessThan(3);
    }
  });
  it('echándote con la cabeza girada, el aviso que ya está a la vista acaba derecho (salía «doblado» al calibrar los abdominales)', () => {
    for (const side of [-1, 1]) {
      const V = new ViewFrame(), L = mkLazy(), at = new Vector3(), dt = 1 / 60;
      let h = pose(1.1, 0);
      // de sentado a tumbado en 1,2 s, apoyándote en un codo (la cabeza girada y ladeada a mitad de camino); luego, quieto 1,5 s
      for (let t = 0; t < 2.7; t += dt) {
        const k = Math.min(1, t / 1.2), mid = Math.sin(k * Math.PI);
        h = pose(1.1 - 0.97 * k, 1.45 * k, side * 0.5 * mid, side * 0.45 * mid);
        V.step(h, true, false, dt);
        V.hudLocal(new Vector3(0, 0, -1.1), at, h, true);
        if (t > 0.6) lazyAt(V, L, at, V.hudQAt(h, true, at, V.near), h, dt);
      }
      const o = new Object3D();
      o.position.copy(L.at);
      o.quaternion.copy(L.q);
      expect(tilt(h, o), `hacia ${side < 0 ? 'la derecha' : 'la izquierda'}`).toBeLessThan(2);
    }
  });

  it('ladear la cabeza no lo gira', () => {
    const V = new ViewFrame(), h = pose(0.13, 1.45);
    for (let i = 0; i < 120; i++) V.step(h, true, false, 1 / 60);
    const a = V.viewQ(h, true).clone(), t = { p: h.p, q: h.q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.6)) };
    for (let i = 0; i < 180; i++) V.step(t, true, false, 1 / 60);
    expect(V.viewQ(t, true).angleTo(a) * DEG).toBeLessThan(2);
  });
  it('medio incorporado (los abdominales), en paralelo con el suelo aunque mires a un lado', () => {
    for (const yaw of [0, 0.5, -0.9]) {
      const V = new ViewFrame(), lie = pose(0.13, 1.45), h = pose(0.5, 0.7, yaw);
      for (let i = 0; i < 120; i++) V.step(lie, true, false, 1 / 60);
      for (let i = 0; i < 30; i++) V.step(h, true, false, 1 / 60);
      expect(new Vector3(1, 0, 0).applyQuaternion(V.viewQ(h, true)).y).toBeCloseTo(0, 6);
    }
  });
});

describe('lo que tapa un aviso', () => {
  it('el marcador, por su silueta (no por un círculo): lo que queda por debajo no lo tapa', () => {
    const t = mkThreat(), b = new Object3D(), o = new Object3D(), eye = new Vector3(0, 1.6, 0);
    b.position.set(0, 1.6, -3);
    const s = { x: 0, y: 0, z: 0, u: t.u, v: t.v };
    rectOf(b, 3, 0.6, s);
    t.p.set(s.x, s.y, s.z);
    t.rect = true;
    t.r = 1.5;
    o.position.set(0, 1.3, -1.1);
    expect(panelHides(o, 0.75, 0.3, true, eye, [t], 1)).toBe(false);
    t.rect = false;
    expect(panelHides(o, 0.75, 0.3, true, eye, [t], 1)).toBe(true);
    t.rect = true;
    o.position.y = 1.55;
    expect(panelHides(o, 0.75, 0.3, true, eye, [t], 1)).toBe(true);
  });
  it('un panel que pasa por detrás de los ojos (el atril, mirando al suelo) no da falsos avisos', () => {
    const t = mkThreat(), b = new Object3D(), o = new Object3D(), h = pose(0.6, -1.5);
    b.position.set(0, 0.6, 1.5);
    const s = { x: 0, y: 0, z: 0, u: t.u, v: t.v };
    rectOf(b, 1, 0.4, s);
    t.p.set(s.x, s.y, s.z);
    t.rect = true;
    o.position.set(0, 0.1, -0.3);
    o.lookAt(h.p);
    expect(panelHides(o, 0.5, 0.2, true, h.p, [t], 1)).toBe(false);
  });
});
