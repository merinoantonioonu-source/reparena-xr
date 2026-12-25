/**
 * Las compuertas de la arena (RepArena, src/30_env.js: updateGates y gateSolids). Cada una, un objeto de escena «gate»
 * (src/scene-assets/gate.scene-asset.ts) con el componente Gate, colocado en la escena.
 *  - Se abre cuando sale un zombi (las puertas se deslizan 1,25 m a los lados) y, cuando ya no la usa nadie, se cierra.
 *  - Abierta, la baliza gira y echa sus haces rojos; cerrada, se apaga.
 *  - Es sólida con la física de IWSDK: los pilares, los bloques de los lados y el túnel, cuerpos fijos; las puertas,
 *    cuerpos que se mueven con ellas. Y los zombis la rodean (Obstacle), como la bola de energía.
 *  - Al abrirse, suena y echa lo del sitio: el vapor de sus cilindros en la fortaleza y, en los demás, el polvo del umbral.
 */
import { Color, createSystem, Entity, Group, Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, PhysicsBody, PhysicsShape, PhysicsShapeType, PhysicsState, PhysicsSystem, Quaternion, Vector3 } from '@iwsdk/core';
import { Flyer, Foe, FoeState, Gate, Obstacle } from './components.js';
import { SND } from '../audio/sound.js';
import { vfx } from '../style/vfx.js';
import { GATE_LIGHT, gateGlow } from '../scene-assets/gate.scene-asset.js';
import { BEAT } from '../core/beat-hub.js';
import { GAME } from '../core/state.js';
import { on as setOn, settings } from '../core/values.js';
import { gateLook, type GatePlace, gateSpot, PLACE } from '../env/gate-look.js';

/** De qué son las compuertas de cada sitio (gate-look.ts): así suenan al abrirse. */
const DOOR_OF: Record<GatePlace, 'acero' | 'madera' | 'hierro'> = { arena: 'acero', nature: 'madera', village: 'madera', sky: 'madera', island: 'madera', cliff: 'hierro', cemetery: 'hierro' };

const WHITE = new Color(0xffffff);
/** Lo que echa una compuerta al abrirse, de joven a vieja: vapor o el polvo de su sitio (`DUST` toma el color del barro de su base). */
const STEAM = [new Color(0xe6edf3), new Color(0xa9b5c1)] as const, DUST = [new Color(), new Color()] as const;

/** Lo que se lleva de cada compuerta: sus piezas que se mueven y sus cuerpos de física. */
interface GateRt {
  root: Object3D;
  doorL: Object3D | null;
  doorR: Object3D | null;
  spin: Object3D | null;
  /** Los haces (con su material propio); apagados, no se pintan. */
  beams: Mesh[];
  /** Las manchas de luz del suelo (una por haz) y lo que gira con ellas. */
  spots: Mesh[];
  /** Los velos de oscuridad del túnel: solo hacen falta con las puertas abiertas. */
  veil: Object3D | null;
  floor: Object3D | null;
  body: MeshBasicMaterial | null;
  doors: Entity[];
  /** Sus cuerpos quietos (los de `SOLIDS`, en su orden): al cambiar la distancia de las compuertas, van con ella. */
  solids: Entity[];
  lastOpen: number;
  /** ¿Se le pidió abrirse el fotograma anterior? (al pedírselo, suena y echa vapor o polvo) */
  was: boolean;
  /** Lo que lleva esperando, abierta, a que salga el que tiene dentro (s). */
  wait: number;
}

// las partes sólidas, en el marco de la compuerta: [x, y, z, ancho, alto, hondo, giro y, radio para rodearla (0: no)]
const SOLIDS: [number, number, number, number, number, number, number, number][] = [
  [-1.5, 1.85, 0, 0.55, 3.7, 0.9, 0, 0.5], // pilares
  [1.5, 1.85, 0, 0.55, 3.7, 0.9, 0, 0.5],
  [-2.2, 0.6, -0.3, 1.2, 1.2, 2.2, -0.15, 1.05], // bloques de los lados
  [2.2, 0.6, -0.3, 1.2, 1.2, 2.2, 0.15, 1.05],
  [-1.25, 1.55, -0.75, 0.12, 3.1, 1.5, 0, 0], // el túnel: paredes y fondo
  [1.25, 1.55, -0.75, 0.12, 3.1, 1.5, 0, 0],
  [0, 1.55, -1.5, 2.5, 3.1, 0.12, 0, 0],
];
/** Lo deprisa que gira la baliza (rad/s: unas 0,7 vueltas por segundo; antes, casi una, y el barrido no se leía). */
const SPIN = 4.4;
const DOOR = { w: 1.23, h: 3.0, d: 0.16, x: 0.62, y: 1.5, z: 0.06, slide: 1.25 };

export class GateSystem extends createSystem({ gates: { required: [Gate] }, foes: { required: [Foe] }, flyers: { required: [Flyer] } }, {}) {
  private physics!: PhysicsSystem;
  private rt = new Map<Entity, GateRt>();
  private v = new Vector3();
  private q = new Quaternion();
  private q2 = new Quaternion();
  private up = new Vector3(0, 1, 0);
  private pose = { position: new Vector3(), quaternion: new Quaternion() };
  private blown = 0;
  private sp = new Vector3();
  private sv = new Vector3();
  private gq = new Quaternion();

  /** Para las pruebas: las bocanadas (de vapor o de polvo) que han echado las compuertas y las partículas que se ven ahora. */
  steam(): { added: number; seen: number } {
    return { added: this.blown, seen: vfx().matter.count() };
  }

  init(): void {
    this.physics = this.world.getSystem(PhysicsSystem)!;
    this.cleanupFuncs.push(this.queries.gates.subscribe('qualify', (e) => this.setup(e)));
    for (const e of this.queries.gates.entities) this.setup(e);
  }

  // sus piezas, sus materiales propios (los haces y la baliza se encienden en cada una por su cuenta) y sus cuerpos
  private setup(e: Entity): void {
    const root = e.object3D;
    if (!root || this.rt.has(e)) return;
    root.updateMatrixWorld(true);
    const beams: Mesh[] = [], spots: Mesh[] = [];
    let body: MeshBasicMaterial | null = null;
    root.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      if (o.name === 'beacon-beam') {
        m.material = (m.material as ShaderMaterial).clone();
        beams.push(m);
      } else if (o.name === 'beacon-spot') {
        m.material = (m.material as MeshBasicMaterial).clone();
        spots.push(m);
      } else if (o.name === 'beacon-body') {
        body = (m.material as MeshBasicMaterial).clone();
        m.material = body;
      }
    });
    const doors: Entity[] = [], solids: Entity[] = [];
    for (const [x, y, z, w, h, d, ry, r] of SOLIDS) {
      const s = this.collider(root, x, y, z, ry, [w, h, d], PhysicsState.Static);
      if (r > 0) s.addComponent(Obstacle, { radius: r });
      solids.push(s);
    }
    for (const sx of [-1, 1]) doors.push(this.collider(root, sx * DOOR.x, DOOR.y, DOOR.z, 0, [DOOR.w, DOOR.h, DOOR.d], PhysicsState.Kinematic));
    this.rt.set(e, { root, doorL: root.getObjectByName('door-left') ?? null, doorR: root.getObjectByName('door-right') ?? null, spin: root.getObjectByName('beacon-spin') ?? null, beams, spots, floor: root.getObjectByName('beacon-floor') ?? null, veil: root.getObjectByName('frame-tunnel-veil') ?? null, body, doors, solids, lastOpen: -1, was: false, wait: 0 });
  }

  // un cuerpo de física (una caja) en (x, y, z) del marco de la compuerta
  private collider(root: Object3D, x: number, y: number, z: number, ry: number, dims: [number, number, number], state: (typeof PhysicsState)[keyof typeof PhysicsState]): Entity {
    const g = new Group();
    g.name = 'gate-solid';
    root.localToWorld(g.position.set(x, y, z));
    root.getWorldQuaternion(this.q);
    g.quaternion.copy(this.q).multiply(this.q2.setFromAxisAngle(this.up, ry));
    const s = this.world.createTransformEntity(g);
    s.addComponent(PhysicsShape, { shape: PhysicsShapeType.Box, dimensions: dims, friction: 0.5, restitution: 0.05 });
    s.addComponent(PhysicsBody, { state });
    return s;
  }

  /** Una compuerta libre (que no esté sacando a nadie), al azar; null si están todas ocupadas. */
  freeGate(): Entity | null {
    let pick: Entity | null = null, n = 0;
    for (const e of this.queries.gates.entities) {
      if ((e.getValue(Gate, 'busy') ?? 0) > 0) continue;
      n++;
      if (Math.random() * n < 1) pick = e; // (al azar entre las libres, sin crear listas)
    }
    return pick;
  }

  // la del centro (la de x más pequeña)
  private center(): Entity | null {
    let best: Entity | null = null, bx = Infinity;
    for (const e of this.queries.gates.entities) {
      const x = Math.abs(e.object3D?.position.x ?? 99);
      if (x < bx) {
        bx = x;
        best = e;
      }
    }
    return best;
  }
  /** La compuerta del centro, si está libre (por ella sale el jefe, como en RepArena). */
  centerGate(): Entity | null {
    const best = this.center();
    return best && (best.getValue(Gate, 'busy') ?? 0) <= 0 ? best : null;
  }
  /** Cuánto alumbran las balizas (0 a 1). En Arcos, flojas: sus manchas de luz roja barrían la pasarela, por donde llega lo que
   * hay que esquivar; en la fiebre, a tope. */
  siren = 1;
  /** ¿Está abierta (o abriéndose) la del centro? */
  get centerOpen(): boolean {
    return (this.center()?.getValue(Gate, 'want') ?? 0) > 0;
  }
  /** Arcos: la del centro, abierta al menos `secs` segundos más (aunque ya lo esté): por ella salen los obstáculos. */
  openCenter(secs: number): void {
    const e = this.center();
    if (e) this.openGate(e, Math.max(secs, e.getValue(Gate, 'busy') ?? 0));
  }

  /** Las compuertas, a `D` m de ti (el ajuste «Distancia de las compuertas»; en RepArena, layoutArena): cada una, a su sitio y
   * de cara a ti, y sus cuerpos de física con ella. No hace nada si ya están ahí. */
  private laidD = 11;
  layout(D: number): void {
    if (Math.abs(D - this.laidD) < 1e-3 || this.rt.size < 3) return;
    this.laidD = D;
    const list = [...this.queries.gates.entities].filter((e) => this.rt.has(e)).sort((a, b) => (a.object3D?.position.x ?? 0) - (b.object3D?.position.x ?? 0));
    list.forEach((e, i) => {
      const r = this.rt.get(e)!, P = gateSpot(i, D);
      r.root.position.set(P.x, r.root.position.y, P.z);
      r.root.quaternion.setFromAxisAngle(this.up, P.ry);
      r.root.updateMatrixWorld(true);
      SOLIDS.forEach(([x, y, z, , , , ry], k) => {
        r.root.localToWorld(this.pose.position.set(x, y, z));
        r.root.getWorldQuaternion(this.pose.quaternion).multiply(this.q2.setFromAxisAngle(this.up, ry));
        this.moveBody(r.solids[k]);
      });
      r.lastOpen = -1; // (y las puertas, en el siguiente fotograma)
    });
  }

  // a su sitio (`pose`): el cuerpo y, por si la física aún no lo ha hecho, su grupo (de donde lo saca al hacerlo)
  private moveBody(e: Entity): void {
    e.object3D?.position.copy(this.pose.position);
    e.object3D?.quaternion.copy(this.pose.quaternion);
    this.physics.setBodyTransform(e, this.pose);
  }

  /** Ábrela para sacar a uno (se queda abierta secs segundos y luego se cierra sola). */
  openGate(e: Entity, secs: number): void {
    e.setValue(Gate, 'busy', secs);
    e.setValue(Gate, 'want', 1);
  }

  /** Dónde sale el zombi: dentro del túnel, en el centro (out, en el mundo). */
  spawnPoint(e: Entity, out: Vector3): Vector3 {
    const r = this.rt.get(e);
    if (!r) return out.set(0, 0, -11);
    return r.root.localToWorld(out.set(0, 0, -0.75));
  }

  /** Dónde está y hacia dónde mira (para los voladores, que salen por su hueco). */
  frame(e: Entity, out: { x: number; z: number; ry: number; scale: number }): { x: number; z: number; ry: number; scale: number } {
    const r = this.rt.get(e);
    if (!r) return Object.assign(out, { x: 0, z: -11, ry: 0, scale: 1 });
    r.root.getWorldPosition(this.v);
    r.root.getWorldDirection(this.sv); // (su +Z, hacia fuera del túnel)
    return Object.assign(out, { x: this.v.x, z: this.v.z, ry: Math.atan2(this.sv.x, this.sv.z), scale: 1 });
  }

  /** ¿Cuánto está abierta? (0 cerrada, 1 abierta) */
  openness(e: Entity): number {
    return e.getValue(Gate, 'open') ?? 0;
  }

  /** Al acabar la ronda: todas cerradas. */
  closeAll(): void {
    for (const e of this.queries.gates.entities) {
      e.setValue(Gate, 'busy', 0);
      e.setValue(Gate, 'want', 0);
    }
  }

  update(delta: number, time: number): void {
    const dt = Math.min(delta, 0.05);
    this.pulse();
    for (const e of this.queries.gates.entities) {
      const r = this.rt.get(e);
      if (!r) continue;
      let busy = e.getValue(Gate, 'busy') ?? 0;
      if (busy > 0) {
        busy = Math.max(0, busy - dt);
        // no se cierra con uno dentro: espera a que salga del túnel (como mucho 10 s más, por si uno se queda atascado)
        if (busy === 0 && r.wait < 10 && this.occupied(r)) {
          busy = 0.25;
          r.wait += 0.25;
        }
        e.setValue(Gate, 'busy', busy);
        if (busy === 0) {
          e.setValue(Gate, 'want', 0);
          r.wait = 0;
        }
      }
      const want = e.getValue(Gate, 'want') ?? 0;
      if (want > 0 && !r.was) this.opened(r);
      r.was = want > 0;
      let open = e.getValue(Gate, 'open') ?? 0;
      open += (want - open) * Math.min(1, dt * 3.2);
      if (Math.abs(want - open) < 1e-3) open = want;
      e.setValue(Gate, 'open', open);
      // las puertas se deslizan a los lados, y sus cuerpos con ellas
      if (Math.abs(open - r.lastOpen) > 1e-4) {
        r.lastOpen = open;
        const off = DOOR.x + open * DOOR.slide;
        r.doorL?.position.set(-off, DOOR.y, DOOR.z);
        r.doorR?.position.set(off, DOOR.y, DOOR.z);
        r.root.getWorldQuaternion(this.pose.quaternion);
        for (let i = 0; i < 2; i++) {
          r.root.localToWorld(this.pose.position.set(i ? off : -off, DOOR.y, DOOR.z));
          this.moveBody(r.doors[i]);
        }
      }
      // la baliza: abierta, gira y echa sus haces
      // (más despacio que antes, para que el barrido se lea; sus manchas de luz barren el suelo de delante de la compuerta y,
      // cuando un haz te apunta, la lámpara deslumbra un instante: lo que hace reconocible una sirena; pedido del usuario)
      const on = want > 0 || open > 0.05;
      if (r.spin && on) r.spin.rotation.y += dt * SPIN;
      const th = r.spin?.rotation.y ?? 0;
      if (r.floor) r.floor.rotation.y = th;
      if (r.veil) r.veil.visible = open > 0.002;
      for (const b of r.beams) {
        const U = (b.material as ShaderMaterial).uniforms;
        b.visible = on && this.siren > 0.01;
        U.uA.value = on ? 0.7 * this.siren : 0;
        U.uT.value = time;
        (U.uColor.value as Color).copy(GATE_LIGHT);
      }
      // (cada haz, hacia delante —hacia ti— cuanto más mira a +z de la compuerta: su mancha, encendida en proporción)
      let glare = 0;
      for (let i = 0; i < r.spots.length; i++) {
        const a = th + i * Math.PI, fwd = Math.max(0, -Math.sin(a));
        const s = r.spots[i], m = s.material as MeshBasicMaterial;
        m.opacity = on ? fwd * this.siren : 0;
        m.color.copy(GATE_LIGHT);
        s.visible = m.opacity > 0.004;
        glare = Math.max(glare, Math.pow(fwd, 24));
      }
      // (la lámpara, del color de la luz del sitio —roja en la fortaleza, de farol en la madera, verdosa en el cementerio—:
      // deslumbra casi blanca, parpadea encendida y, apagada, queda oscura)
      if (r.body) {
        if (!on) r.body.color.copy(GATE_LIGHT).multiplyScalar(0.12);
        else if (glare > 0.4) r.body.color.copy(GATE_LIGHT).lerp(WHITE, 0.75);
        else r.body.color.copy(GATE_LIGHT).multiplyScalar(Math.sin(time * 12) > 0 ? 1 : 0.75);
      }
    }
  }

  // con ritmo («La música manda»), las tiras de luz de los pilares dan un golpe de luz en cada pulso y se apagan un poco hasta el siguiente
  private lit = false;
  private pulse(): void {
    const beat = settings.mode === 'combat' && GAME.phase === 'playing' && setOn('musicLead') && BEAT.period() > 0;
    if (beat) {
      const b = BEAT.now();
      gateGlow(0.45 + 0.95 * Math.exp(-4 * (b - Math.floor(b))));
    } else if (this.lit) gateGlow(1);
    this.lit = beat;
  }

  /** ¿Hay algún enemigo vivo en su túnel o entre las puertas? (antes se cerraba a los 3,2 s y alguno se quedaba dentro) */
  private occupied(r: GateRt): boolean {
    for (const q of [this.queries.foes.entities, this.queries.flyers.entities]) {
      for (const f of q) {
        const o = f.object3D;
        if (!o || (f.hasComponent(Foe) && f.getValue(Foe, 'state') === FoeState.Dead)) continue;
        r.root.worldToLocal(o.getWorldPosition(this.sp));
        if (Math.abs(this.sp.x) < 1.35 && this.sp.z > -1.7 && this.sp.z < 0.7) return true;
      }
    }
    return false;
  }

  // al abrirse: el ruido de la compuerta y seis bocanadas a cada lado: en la fortaleza, el vapor de sus cilindros, que sale hacia fuera;
  // en los demás sitios, el polvo que levantan las hojas al arrastrar por el umbral
  private opened(r: GateRt): void {
    SND.door(r.root.localToWorld(this.sp.set(0, 0.3, 0.5)), DOOR_OF[PLACE.now]);
    r.root.getWorldQuaternion(this.gq);
    const steam = PLACE.now === 'arena', M = vfx().matter, R = Math.random, [a, b] = steam ? STEAM : DUST;
    if (!steam) DUST[1].copy(DUST[0].setHex(gateLook(PLACE.now).dirt).lerp(WHITE, 0.1)).lerp(WHITE, 0.25);
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 6; i++) {
        if (steam) this.sp.set(side * 1.3, 0.3 + i * 0.25, 0.4);
        else this.sp.set(side * (0.1 + 0.22 * i), 0.1, 0.4);
        r.root.localToWorld(this.sp);
        if (steam) this.sv.set(side * (0.9 + R()), 0.25 + R() * 0.6, 0.1 + R() * 0.5);
        else this.sv.set(side * (0.2 + 0.5 * R()), 0.15 + 0.3 * R(), 0.2 + 0.5 * R());
        this.sv.applyQuaternion(this.gq);
        M.emit(this.sp.x, this.sp.y, this.sp.z, this.sv.x, this.sv.y, this.sv.z, 0.17 + 0.09 * R(), 3.4, 1 + 0.7 * R(), a, b, steam ? 0.55 : 0.5, 1.5, steam ? -0.1 : 0);
      }
    }
    this.blown += 12;
  }
}
