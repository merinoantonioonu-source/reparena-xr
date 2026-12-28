/**
 * Un enemigo del catálogo fuera de las compuertas (la cuerda, el parapente, la Travesía volando, el río): su modelo a su tamaño, sus
 * animaciones por su nombre y su cuerpo vivo (src/style/flesh.ts: te mira, respira, ruge, se encoge). Dónde está y qué hace en cada
 * momento es cosa de quien lo saca; aquí, cómo se mueve: un gesto de fondo que se repite (`go`) y, encima, los de una vez (`play`: el
 * zarpazo, encajar, caer), que al acabar vuelven solos al de fondo. Antes cada sitio lo hacía a su manera y, tras cada gesto, se quedaban
 * clavados en su última postura, como un muñeco.
 */
import { AnimationMixer, AssetManager, LoopOnce, LoopRepeat, type AnimationAction, type AnimationClip, type Mesh, type Object3D, type Vector3 } from '@iwsdk/core';
import { comicScan } from '../style/comic.js';
import { fleshOf, type Act, type Flesh } from '../style/flesh.js';
import { FLAP_HZ } from './flight.js';

/** Los gestos que no todos tienen: los suyos más parecidos (los piratas llaman a los suyos de otra forma: el tajo, `Sword`; amenazar con el
 * brazo en alto, `Wave`). */
const ALT: Record<string, string[]> = {
  Smash: ['Bite_Front', 'Sword'],
  Attack: ['Bite_Front', 'Sword'],
  Attack2: ['Bite_Front', 'Punch'],
  Bite_Front: ['Attack', 'Sword'],
  Roar: ['Jump', 'Wave'],
  Jump: ['Wave'],
  Run: ['Walk'],
  HitRecieve: ['HitReact'],
};
/** Cuándo llega cada golpe (parte de su gesto): el resto, recogerse. */
const HIT: Record<string, number> = { Attack: 0.53, Attack2: 0.53, Smash: 0.55, Bite_Front: 0.53, Sword: 0.42, Punch: 0.4 };

export class Mob {
  readonly mixer: AnimationMixer;
  readonly body: Flesh | null;
  private readonly acts = new Map<string, AnimationAction>();
  private loop: AnimationAction | null = null;
  private once: AnimationAction | null = null;
  private hold = false;

  private constructor(readonly model: Object3D, clips: AnimationClip[], scale: number) {
    model.scale.setScalar(scale);
    model.traverse((o) => {
      if ((o as Mesh).isMesh) o.frustumCulled = false; // (animado, se sale de su caja de reposo)
    });
    this.mixer = new AnimationMixer(model);
    for (const c of clips) this.acts.set(c.name, this.mixer.clipAction(c));
    this.body = fleshOf(model);
    comicScan(model, () => false); // (su piel y su contorno, ya: si no, el que sale recién hecho se veía un instante apagado y sin tinta)
  }

  /** ¿Está ya cargado su modelo? (sin copiarlo) */
  static ready(asset: string): boolean {
    return !!AssetManager.getGLTF(asset, { shared: true });
  }
  /** Uno nuevo, a esa escala (o null si su modelo aún no ha cargado). */
  static make(asset: string, scale: number): Mob | null {
    const g = AssetManager.getGLTF(asset);
    return g ? new Mob(g.scene, g.animations, scale) : null;
  }
  /** Uno de los que vuelan: con el centro del cuerpo (no los pies) donde se le ponga, ya aleteando a su ritmo. */
  static flyer(kind: string, asset: string, scale: number): Mob | null {
    const m = Mob.make(asset, scale);
    if (m) {
      m.model.position.y = -0.8 * scale;
      m.flap(kind);
    }
    return m;
  }

  private find(name: string): AnimationAction | null {
    const a = this.acts.get(name);
    if (a) return a;
    for (const n of ALT[name] ?? []) {
      const b = this.acts.get(n);
      if (b) return b;
    }
    return null;
  }
  /** Lo que dura un gesto suyo (s). */
  length(name: string): number {
    return this.find(name)?.getClip().duration ?? 1;
  }

  /** Su gesto de fondo (volar, andar, esperar), a `speed` veces su paso. */
  go(name: string, speed = 1, fade = 0.2): void {
    const a = this.find(name);
    if (!a) return;
    a.timeScale = speed;
    const from = this.loop;
    if (a === from) return;
    this.loop = a;
    if (this.once) return; // (en pleno gesto: entra al acabarlo)
    a.reset().setLoop(LoopRepeat, Infinity).play();
    // (cada uno, a su paso: si no, los que salen juntos iban como soldados; de andar a correr, sin cambiar de pie)
    const n = a.getClip(), f = from?.getClip(), legs = /Walk|Run|Jog/;
    a.time = from && f && legs.test(n.name) && legs.test(f.name) ? ((((from.time / f.duration) % 1) + 1) % 1) * n.duration : Math.random() * n.duration;
    if (from) a.crossFadeFrom(from, fade, false);
  }
  /** El gesto de fondo de los que vuelan: aletear, siempre a su ritmo. */
  flap(kind: string, k = 1): void {
    this.go('Flying', (FLAP_HZ[kind] ?? 3) * this.length('Flying') * k);
  }

  /** Un gesto de una vez, encima del de fondo; `hold`, se queda en su última postura (caer). */
  play(name: string, speed = 1, hold = false, fade = 0.12): void {
    const a = this.find(name);
    if (!a) return;
    const from = this.once ?? this.loop;
    a.clampWhenFinished = true;
    a.timeScale = speed;
    a.reset().setLoop(LoopOnce, 1).play();
    if (from && from !== a) a.crossFadeFrom(from, fade, false);
    this.once = a;
    this.hold = hold;
    this.warp = null;
  }

  /** Un golpe con su amago, que llega justo dentro de `wait` segundos: echa el brazo atrás, aguanta ahí en tensión y lo suelta de golpe
   * (a paso igual, un aviso largo parecía a cámara lenta). */
  strike(name: string, wait: number): void {
    const a = this.find(name);
    if (!a) return;
    const c = a.getClip(), hit = c.duration * (HIT[c.name] ?? 0.5);
    if (wait <= hit * 0.8) {
      // (sin tiempo para el amago: de una vez, a tiempo)
      this.play(name, hit / Math.max(0.08, wait));
      return;
    }
    this.play(name, 0);
    this.warp = { a, hit, wait, t: 0 };
  }
  private warp: { a: AnimationAction; hit: number; wait: number; t: number } | null = null;

  /** ¿En pleno gesto de los de una vez? */
  get busy(): boolean {
    return !!this.once;
  }

  /** Le dan (hacia dónde iba, con qué fuerza y dónde): se encoge. */
  hurt(dir: Vector3, power = 1, at: Vector3 | null = null): void {
    this.body?.hit(dir, power, at);
    this.play('HitRecieve', 1.3);
  }
  /** Ruge, con todo el cuerpo si sabe (`Roar`). */
  roar(dur = 0.9, whole = false): void {
    this.body?.roar(dur);
    if (whole) this.play('Roar', this.length('Roar') / dur);
  }

  /** Lo que siente y lo que hace (para su cara, su resuello y sus ojos). */
  feel(rage: number, act: Act = '', wounds = -1): void {
    const B = this.body;
    if (!B) return;
    B.rage = rage;
    B.act = act;
    if (wounds >= 0) B.wounds = wounds;
  }

  update(dt: number): void {
    const W = this.warp;
    if (W) {
      // el amago: enseguida arriba y ahí, casi quieto, hasta que lo suelta en un instante
      W.t += dt;
      const snap = Math.min(0.2, W.wait * 0.3), top = W.hit * 0.62, k = W.t / (W.wait - snap);
      if (W.t >= W.wait) {
        W.a.time = W.hit;
        W.a.timeScale = 1;
        this.warp = null;
      } else W.a.time = k < 1 ? top * (1 - (1 - k) ** 2.5) : top + (W.hit - top) * ((W.t - W.wait + snap) / snap) ** 1.6;
    }
    const a = this.once;
    if (a && !this.hold && !this.warp && a.time >= a.getClip().duration - 0.14 * Math.abs(a.timeScale)) {
      // (acabando el gesto, se funde con el de fondo)
      this.once = null;
      this.loop?.reset().setLoop(LoopRepeat, Infinity).play().crossFadeFrom(a, 0.14, false);
    }
    this.mixer.update(dt);
  }

  /** Como nuevo: sale otra vez. */
  reset(): void {
    this.mixer.stopAllAction();
    this.loop = this.once = null;
    this.hold = false;
    this.warp = null;
    this.body?.reset();
  }
}
