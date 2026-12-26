// Ningún enemigo se atraviesa a sí mismo (pedido del usuario: «en una captura veo que el brazo sale de la boca, como si atravesara su
// cuerpo, lo cual es antinatural»): en cada gesto que usa el juego, qué parte de un brazo, una pata, el rabo, un tentáculo o el arma
// queda encerrada en el propio cuerpo (en la carne o en el hueco de la boca). Lo mide tests/enemigos/roce.mjs, que también se puede
// lanzar a mano para ver el detalle; si esto falla, el gesto se corrige donde se hornea (tests/enemigos/gestos.mjs, biblioteca.mjs y
// robots-gestos.mjs).
import fs from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BladeKind } from '../../src/modes/arcs/blades.js';
import { CLIPS, DROP, HELD, PALM } from '../../src/modes/arcs/thrower-drop.js';
// @ts-expect-error (herramienta del taller, sin tipos)
import { acc, readGlb } from '../enemigos/glb.mjs';
// @ts-expect-error (herramienta del taller, sin tipos)
import { limbOf, Model, rub, rubHeld } from '../enemigos/roce.mjs';

interface Hit {
  clip: string;
  limb: string;
  k: number;
  t: number;
}
const load = (f: string): InstanceType<typeof Model> => new Model(fs.readFileSync('public/models/' + f + '.glb'));
const worst = (f: string, skip = /^$/, per = 30): Hit[] => {
  const M = load(f), clips = [...(M.clips as Map<string, unknown>).keys()].filter((c) => !skip.test(c));
  return (rub(M, clips, { n: 9, per }) as Hit[]).filter((h) => !/^(garra|antena|patita|oreja)/.test(h.limb)); // (lo que ya nace pegado a la boca)
};
const say = (h: Hit[]): string[] => h.map((x) => `${x.clip}: ${x.limb}, ${Math.round(100 * x.k)} % dentro a los ${x.t.toFixed(2)} s`);

describe('ningún miembro atraviesa el propio cuerpo', () => {
  it.each(['alien', 'alien_tall', 'cyclops', 'demon', 'greendemon', 'yeti', 'mushroom', 'crab', 'skull', 'bat', 'bee', 'cthulhu', 'yellowdragon'])('el monstruito %s', (n) => {
    expect(say(worst('monstruitos/' + n).filter((h) => h.k > 0.15))).toEqual([]);
  }, 30000);
  it.each(['piratas/capitan', 'piratas/esqueleto', 'piratas/mako', 'piratas/sharky', 'raptor', 'zombie', 'zombie_basic', 'zombie_chubby', 'imp', 'puglin', 'robots/segador', 'robots/destructor', 'robots/coloso'])('%s', (n) => {
    expect(say(worst(n).filter((h) => h.k > 0.2))).toEqual([]);
  }, 30000);
  it('y el medidor sí lo ve cuando pasa: con el brazo doblado hacia dentro, el cíclope da la alarma', () => {
    const M = load('monstruitos/cyclops'), i = M.nodes.findIndex((q: { n: string }) => q.n === 'ArmR');
    expect(limbOf('ArmR')).toEqual(['brazoR', false]);
    expect(limbOf('Head2')).toBeNull();
    const hits = rub(M, ['Idle'], { n: 2, per: 30, touch: (m: typeof M) => m.nodes[i].q.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 1.4).premultiply(m.nodes[i].q0) }) as Hit[];
    expect(Math.max(...hits.filter((h) => h.limb === 'brazoR').map((h) => h.k), 0)).toBeGreaterThan(0.3);
  }, 30000);
});

// Las armas que lanzan los robots de Arcos: el robot las lleva a la espalda, las desenvaina y las lanza (src/modes/arcs/throwers.ts)
describe('el arma en la garra del Destructor', () => {
  const M = load('robots/destructor'), A = readGlb(fs.readFileSync('public/models/piratas/armas.glb')), hand = M.nodes.findIndex((q: { n: string }) => q.n === 'clawL');
  const NODE: Record<BladeKind, string> = { spin: 'Sable', wheel: 'Espada', sweep: 'Ancla' }, KINDS: BladeKind[] = ['spin', 'wheel', 'sweep'];
  const arm = (k: BladeKind): { pts: number[][]; grip: Vector3; tip: Vector3 } => {
    const nd = A.j.nodes.find((q: { name: string }) => q.name === NODE[k]), P = acc(A, A.j.meshes[nd.mesh].primitives[0].attributes.POSITION) as Float32Array, grip = new Vector3().fromArray(nd.extras.grip), pts: number[][] = [], tip = new Vector3();
    for (let i = 0; i < P.length; i += 3) {
      const q = new Vector3().fromArray(P, i);
      if (q.x > tip.x) tip.copy(q);
      if (i % 21 === 0 && q.distanceTo(grip) > 0.13) pts.push(q.toArray());
    }
    return { pts, grip, tip };
  };
  /** Dónde va el arma (como `Throwers.hold`). */
  const held = (k: BladeKind, grip: Vector3): Matrix4 => {
    const p = new Vector3(), q = new Quaternion(), s = new Vector3();
    M.nodes[hand].w.decompose(p, q, s);
    p.add(new Vector3(0, -PALM, 0).applyQuaternion(q));
    q.multiply(HELD[k]);
    return new Matrix4().compose(p.sub(grip.clone().applyQuaternion(q)), q, new Vector3(1, 1, 1));
  };
  it.each(KINDS)('no le atraviesa el cuerpo ni se mete en el suelo, de la espalda a que la suelta (%s)', (k) => {
    const W = arm(k), at = (): Matrix4 => held(k, W.grip);
    for (const [clip, to] of [[CLIPS[k], DROP.toss], [k === 'sweep' ? CLIPS.fallSweep : CLIPS.fall, 0]] as const) {
      const R = rubHeld(M, clip, W.pts, at, { from: 0, to, n: to ? 31 : 0 }) as { t: number; k: number; low: number; who: string }[];
      expect(R.filter((x) => x.k > 0.1).map((x) => `${clip} a ${x.t.toFixed(2)} s: ${Math.round(100 * x.k)} % (${x.who})`)).toEqual([]);
      expect(Math.min(...R.map((x) => x.low))).toBeGreaterThan(0);
    }
  }, 30000);
  it.each(KINDS)('la suelta hacia ti, con el filo por delante y en el plano en que va a girar (%s)', (k) => {
    const W = arm(k), at = (t: number): Matrix4 => {
      M.pose(CLIPS[k], t);
      return held(k, W.grip);
    }, h = 0.02, a = at(DROP.toss - h), b = at(DROP.toss + h), m = at(DROP.toss), v = (p: Vector3): Vector3 => p.clone().applyMatrix4(b).sub(p.clone().applyMatrix4(a)).divideScalar(2 * h), dir = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).transformDirection(m);
    // (el robot mira hacia +z: ahí estás tú)
    const vc = v(new Vector3()), vt = v(W.tip), edge = dir(0, 0, 1), flat = dir(0, 1, 0);
    expect(vc.z).toBeGreaterThan(5);
    expect(vc.z / vc.length()).toBeGreaterThan(0.75);
    // (la punta corre más que el puño y va hacia donde corta: nunca de plano; el ancla, que no tiene filo, con una uña por delante)
    expect(vt.length()).toBeGreaterThan(8);
    expect(edge.dot(vt.clone().normalize())).toBeGreaterThan(k === 'sweep' ? 0.6 : 0.8);
    expect(Math.abs(flat.dot(vt.clone().normalize()))).toBeLessThan(0.35);
    // (la rueda, de canto: su plano, de pie; las otras dos, tumbado)
    if (k === 'wheel') expect(Math.abs(flat.y)).toBeLessThan(0.45);
    else expect(Math.abs(flat.y)).toBeGreaterThan(0.8);
  });
});
