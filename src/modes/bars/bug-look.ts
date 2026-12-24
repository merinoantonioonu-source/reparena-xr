/**
 * Las abejas de Barras (los bichos que se revientan de un cabezazo; dónde está cada una y qué hace lo decide targets.ts): de cara a ti,
 * amagan y se lanzan con todo el cuerpo, se quejan si aguantan el golpe y, reventadas, salen por los aires dando tumbos y caen. Se hacen
 * una vez (en la cuenta atrás) y se reutilizan: en plena ronda no se crea nada.
 */
import { Group, Vector3, type Object3D } from '@iwsdk/core';
import { Mob } from '../../combat/mob.js';
import type { HeadTarget } from './targets.js';

/** Cuántas a la vez (las que esperan y las que aún caen) y lo que dura la caída (s). */
const HIVE = 5, FALL_T = 1.1;

export interface Bug {
  grp: Group;
  m: Mob;
  t: HeadTarget | null;
  /** Lo último que ha empezado a hacer (para no repetirlo), lo que lleva cayendo (−1: no cae) y su velocidad (m/s). */
  did: string;
  fall: number;
  v: Vector3;
  hp: number;
}

export class BugLook {
  private readonly hive: Bug[] = [];
  constructor(private readonly root: Object3D) {}

  /** Deja hechas las que harán falta. */
  prepare(): void {
    while (this.hive.length < HIVE) {
      const m = Mob.flyer('bee', 'foe-bee', 0.26);
      if (!m) return;
      const grp = new Group();
      grp.rotation.order = 'YXZ'; // (primero se gira hacia ti y luego se inclina: al revés, se ladeaba)
      grp.add(m.model);
      grp.visible = false;
      this.root.add(grp);
      this.hive.push({ grp, m, t: null, did: '', fall: -1, v: new Vector3(), hp: 0 });
    }
  }

  /** Una para este objetivo (o null si su modelo no ha cargado todavía). */
  take(t: HeadTarget): Bug | null {
    this.prepare();
    // (una libre o, si no queda, la que más lleva cayendo)
    let b = this.hive.find((x) => !x.t && x.fall < 0);
    if (!b) for (const x of this.hive) if (!x.t && (!b || x.fall > b.fall)) b = x;
    if (!b) return null;
    b.t = t;
    b.fall = -1;
    b.did = '';
    b.hp = t.hp;
    b.m.reset();
    b.m.flap('bee', 0.95 + Math.random() * 0.15);
    b.grp.visible = true;
    return b;
  }

  /** Se la lleva quien la tenía (sin caer). */
  give(b: Bug): void {
    b.t = null;
    b.fall = -1;
    b.grp.visible = false;
  }

  /** Reventada de un cabezazo: sale despedida hacia arriba, dando tumbos, y cae (al apagar la oleada, `give`). */
  burst(b: Bug): void {
    const t = b.t;
    b.t = null;
    if (!t) return;
    b.fall = 0;
    // (hacia arriba y hacia atrás, de donde miraba)
    b.v.set(-Math.sin(t.rotY) * 1.3 + (Math.random() - 0.5), 2.4, -Math.cos(t.rotY) * 1.3 + (Math.random() - 0.5));
    b.m.hurt(b.v, 4);
    b.m.play('Death', 1.4, true);
    b.m.feel(0, 'dead', 0.9);
  }

  /** Cada fotograma, la de este objetivo: su gesto, según lo que hace. */
  show(b: Bug, dt: number): void {
    const t = b.t;
    if (!t) return;
    const hit = t.hp < b.hp;
    b.hp = t.hp;
    const p = t.feint, back = t.feintOn && p < 0.45, on = t.feintOn && p >= 0.45 && p < 0.75, dive = t.mode === 'attack';
    const did = dive ? (t.t < 0.45 ? 'back!' : 'dive') : back ? 'back' : on ? 'on' : t.mode === 'flee' ? 'flee' : '';
    if (hit) b.m.hurt(b.v.set(0, 1, 0), 2);
    else if (did !== b.did) {
      if (did === 'on' || did === 'dive') b.m.play('Bite_Front', 1.7);
      else if (did === 'back!') b.m.body?.roar(0.5);
    }
    b.did = did;
    b.m.feel(dive || t.feintOn ? 1 : t.mode === 'wait' ? 0.65 : 0.45, did === 'on' || did === 'dive' ? 'strike' : back || did === 'back!' ? 'windup' : '', t.maxHp > 1 ? (1 - t.hp / t.maxHp) * 0.8 : 0);
    b.grp.rotation.set(t.rotX, t.rotY, 0);
    b.grp.scale.setScalar(t.scale * t.fade);
    b.m.update(dt);
  }

  /** Cada fotograma, las que caen. */
  update(dt: number): void {
    for (const b of this.hive) {
      if (b.fall < 0) continue;
      b.fall += dt;
      b.v.y -= 9.8 * dt;
      b.grp.position.addScaledVector(b.v, dt);
      b.grp.rotateX(dt * 9);
      b.grp.rotateZ(dt * 4);
      if (b.fall > FALL_T - 0.25) b.grp.scale.multiplyScalar(Math.max(0, 1 - dt * 9));
      b.m.update(dt);
      if (b.fall >= FALL_T) this.give(b);
    }
  }

  /** Nada a la vista. */
  clear(): void {
    for (const b of this.hive) this.give(b);
  }
}
