/**
 * El vuelo sobre el mapa de pie (pedido del usuario: «el movimiento del cuerpo en sentadilla —normal y a los lados— y también
 * zancada como mandos en el vuelo»; elegida la propuesta «las piernas son el motor», con un cambio del usuario: «la zancada
 * lateral es lo que permite virar de forma natural a un lado y a otro»). Lee la cabeza (las gafas no ven las piernas) y
 * decide lo que hace el vuelo:
 *
 * - **Las posturas, bien marcadas** (pedido del usuario: «la calibración inicial, de pie… cuando se agacha, cuando salta y
 *   cuándo está más o menos a un 70 % de su altura (el esquiador). El cambio de una postura a otra tiene que ser bien
 *   marcado»): de pie (cerca de tu altura), subes; de esquiador (hacia el 70 % de tu altura), recto; agachado, bajas; y
 *   agachado un rato, el picado. Un cambio vale aguantándolo un momento (`hold`), con márgenes entre posturas: moverte un poco
 *   o un instante no cambia nada. Sustituye a «cada sentadilla, un aletazo».
 * - **La zancada lateral vira** hacia ese lado: tanto como te apartas (la cabeza), tanto viras; aguantándola sigues virando
 *   y, al volver al centro, te enderezas. En zancada (una pierna delante), inclinar el tronco a un lado (se aparta menos).
 *   La bajada de una zancada lateral no es un aletazo (es el viraje).
 * - **Salto: subida brusca.**
 * - **Agachado un rato** (`diveAfter`): **picado**, cada vez más deprisa mientras aguantas.
 * - **Zancada hacia delante** (la cabeza adelante y algo abajo; en zancada, el tronco adelante): **una marcha más** (se van
 *   perdiendo despacio hasta la primera). **Zancada hacia atrás**: **frenas hasta pararte** (con otra adelante, arrancas).
 *   Lo que la zancada (de lado, adelante o atrás) baja la cabeza no cuenta como bajar (`lungeDrop`).
 * - **Burpee** (la cabeza al suelo y otra vez de pie en pocos segundos): **el cohete**: una subida enorme y la marcha
 *   máxima. Echado, ni viras ni aleteas.
 *
 * Lógica pura (sin IWSDK): la cabeza, en la sala, y el centro y el frente de cuando calibraste (`FlyBody`).
 */

/** Los números del vuelo de pie (m, s y fracciones del mando, de −1 a 1). */
export const STAND = {
  /** El viraje: lo que no cuenta (m), lo que te apartas para virar del todo (m) y, en zancada, los suyos (inclinar el tronco). */
  sideDead: 0.13, sideFull: 0.45, lungeDead: 0.06, lungeFull: 0.24,
  /** Lo deprisa que cambia el viraje y la subida (1/s: sin latigazos por un movimiento suelto). */
  steerRate: 2.5, climbRate: 2.5,
  /** Apartado más que esto, no hay picado (es un viraje) (× el viraje entero). */
  sideNoFlap: 0.35,
  /** La altura, por posturas bien marcadas (pedido del usuario: «el cambio de una postura a otra tiene que ser bien marcado,
   * no hipersensible»), como fracción de tu altura de pie (la de los ojos al calibrar, de pie): **de pie** (más de `upIn`; se
   * sale bajando de `upOut`) subes; **de esquiador** (hacia el 70 %) recto; **agachado** (menos de `downIn`; se sale subiendo de
   * `downOut`) bajas. Un cambio vale cuando se aguanta `hold` s. Lo que baja la cabeza por cada metro que te apartas en una
   * zancada no cuenta como bajar (`lungeDrop`). */
  upIn: 0.88, upOut: 0.84, downIn: 0.6, downOut: 0.64, hold: 0.25, lungeDrop: 0.6, ski: 0.7, down: 0.7,
  /** El picado: agachado más de `diveAfter` s, cada vez más deprisa (en `diveRamp` s llega al todo). */
  diveAfter: 1.2, diveRamp: 1,
  /** La zancada atrás: lo que va la cabeza atrás (m) y lo deprisa que frena (marchas/s, hasta pararte). */
  backNeed: 0.25, brake: 3,
  /** El salto: lo que sube la cabeza sobre tu altura de pie (m), lo deprisa (m/s) y la espera hasta otro (s). */
  jumpH: 0.06, jumpV: 0.6, jumpCool: 1.2,
  /** La zancada adelante: lo que va la cabeza adelante (m; en zancada, el tronco) y lo que tiene que bajar (m); se rearma al
   * volver a menos de `fwdBack` × eso. */
  fwdNeed: 0.3, fwdLunge: 0.16, fwdDown: 0.06, fwdBack: 0.4,
  /** La marcha: la de crucero, la máxima y lo que tarda en perderse una (s). */
  gear0: 1, gearMax: 8, gearLoss: 12,
  /** El burpee: por debajo de esto, echado (m sobre el suelo); de pie otra vez (a menos de `upTol` m de tu altura de pie) en
   * menos de `burpeeT` s; el cohete: lo que sube (× la subida brusca). */
  lowY: 0.55, upTol: 0.15, burpeeT: 8, rocket: 3.3,
  /** El centro y el frente te siguen (pedido del usuario: «es probable que el usuario gire levemente durante el juego… cuando
   * se ha desplazado ya no controla el vuelo, porque es incapaz de llevar su cuerpo al punto de partida exacto»): en tu sitio
   * (sin zancada: dentro de la zona muerta de lado y a menos de la mitad de la zancada adelante o atrás) y quieto, el centro te
   * sigue en `centerTau` s y el frente, hacia donde miras, en `yawTau` s (si no miras a más de `yawMax` rad de él); y quieto fuera
   * de tu sitio más de `driftAfter` s (desplazado sin darte cuenta), el centro te sigue más despacio (`driftTau` s). */
  centerTau: 2.5, yawTau: 4, yawMax: 1, driftAfter: 8, driftTau: 6, fwdTau: 6,
} as const;

/** Los números del vuelo de pie de cada jugador (de serie, `STAND`; los mide el asistente de calibración, stand-cal.ts). */
export type StandTune = { -readonly [K in keyof typeof STAND]: number };

/** Lo que pide el vuelo en este fotograma (lo lee `MapFlight` como `MapIn.ctl`, `steer` y `jolt`). */
export interface StandOut {
  /** Viraje (de −1 a 1, + a la derecha), subida (de −1 a 1), picado (de 0 a 1) y marcha (0, parado). */
  steer: number;
  climb: number;
  dive: number;
  gear: number;
  /** Este fotograma: una subida brusca (1), el cohete (`STAND.rocket`) o nada (0); y lo que ha pasado, para avisos (`flap`
   * lo pone `rep` y lo borra quien lo avisa). */
  jolt: number;
  flap: boolean;
  kick: boolean;
  rocket: boolean;
  diving: boolean;
  /** Frenando con la zancada atrás. */
  braking: boolean;
}

export class StandPilot {
  /** Sus números (de serie, `STAND`; con el asistente, los tuyos: `tune`). */
  readonly k: StandTune = { ...STAND };
  readonly out: StandOut = { steer: 0, climb: 0, dive: 0, gear: STAND.gear0, jolt: 0, flap: false, kick: false, rocket: false, diving: false, braking: false };
  /** El centro (m, en la sala) y el frente (unitario) de cuando calibraste; y tu altura de pie (m). */
  private x0 = 0;
  private z0 = 0;
  private fx = 0;
  private fz = -1;
  private ref = 1.6;
  /** El adelante de referencia (m: en zancada, sigue despacio al tronco). */
  private fwd0 = 0;
  private deepT = 0;
  /** La postura que manda (de pie, de esquiador o agachado), la que pide ser la nueva y lo que lleva pidiéndolo (s). */
  pose: 'up' | 'ski' | 'down' = 'ski';
  private want: 'up' | 'ski' | 'down' = 'ski';
  private wantT = 0;
  private climbK = 0;
  private steerK = 0;
  private diveK = 0;
  private lastY = NaN;
  private vy = 0;
  /** La cabeza en horizontal el fotograma anterior, lo deprisa que va (m/s) y lo que lleva quieta fuera de tu sitio (s). */
  private lastX = NaN;
  private lastZ = NaN;
  private vh = 0;
  private stillT = 0;
  /** ¿En tu sitio (sin zancada) este fotograma? */
  home = true;
  private jumpCd = 0;
  private fwdArmed = true;
  private lowT = -1;
  private gear: number = STAND.gear0;
  /** Lo que se sube (las paradas en azoteas: sin combustible, la mitad). */
  power = 1;
  /** Lo que te apartas a un lado (m, + derecha), adelante (m) y bajas (m) en este fotograma. */
  dx = 0;
  dz = 0;
  down = 0;

  /** Al calibrar: dónde estás, hacia dónde miras y tu altura de pie. */
  reset(x0: number, z0: number, fx: number, fz: number, ref: number): void {
    const L = Math.hypot(fx, fz) || 1;
    this.x0 = x0;
    this.z0 = z0;
    this.fx = fx / L;
    this.fz = fz / L;
    this.ref = ref;
    this.fwd0 = 0;
    this.diveK = this.deepT = this.vy = this.jumpCd = 0;
    this.pose = this.want = 'ski';
    this.wantT = this.climbK = this.steerK = 0;
    this.lastY = this.lastX = this.lastZ = NaN;
    this.vh = this.stillT = 0;
    this.home = true;
    this.fwdArmed = true;
    this.lowT = -1;
    this.gear = STAND.gear0;
    this.dx = this.dz = this.down = 0;
    Object.assign(this.out, { steer: 0, climb: 0, dive: 0, gear: this.gear, jolt: 0, flap: false, kick: false, rocket: false, diving: false, braking: false });
  }

  /** Lo que se lee de la cabeza sin volar (para el asistente de calibración): a un lado (`dx`), adelante (`dz`), lo que baja
   * (`down`) y la fracción de tu altura de pie (`r`). */
  r = 1;
  sense(hx: number, hy: number, hz: number): void {
    const rx = -this.fz, rz = this.fx, px = hx - this.x0, pz = hz - this.z0;
    this.dx = px * rx + pz * rz;
    this.dz = px * this.fx + pz * this.fz;
    this.down = Math.max(0, this.ref - hy);
    this.r = hy / Math.max(0.5, this.ref);
  }
  get standY(): number {
    return this.ref;
  }
  /** El centro (m, en la sala) y el frente (unitario): para la brújula del suelo. */
  get cx(): number {
    return this.x0;
  }
  get cz(): number {
    return this.z0;
  }
  get dirX(): number {
    return this.fx;
  }
  get dirZ(): number {
    return this.fz;
  }

  /** Posado (en una azotea): sin picado guardado para cuando despegues. */
  quiet(): void {
    this.diveK = this.deepT = 0;
    this.lowT = -1;
    this.out.flap = false;
  }

  /** Una repetición (la sentadilla o la zancada): ya no es un aletazo (la altura es la postura); se queda para quien la cuente. */
  rep(_perfect: boolean, _lunge: boolean): boolean {
    return false;
  }

  /** Un fotograma: la cabeza (m, en la sala), si mandas (jugando) y si es la zancada (una pierna delante); `deep`, lo que baja
   * la sentadilla honda (m). */
  step(dt: number, hx: number, hy: number, hz: number, live: boolean, lunge: boolean, _deep: number, yaw = NaN): StandOut {
    const O = this.out, K = this.k;
    O.jolt = 0;
    O.kick = O.rocket = false;
    if (!live) {
      O.steer = O.climb = O.dive = 0;
      O.diving = false;
      O.gear = this.gear;
      this.lastY = NaN;
      return O;
    }
    // dónde está la cabeza: a un lado, adelante y abajo, respecto a cuando calibraste
    const rx = -this.fz, rz = this.fx, px = hx - this.x0, pz = hz - this.z0;
    this.dx = px * rx + pz * rz;
    const ahead = px * this.fx + pz * this.fz;
    this.down = Math.max(0, this.ref - hy);
    // el centro y el frente te siguen: en tu sitio, enseguida (recolocarte o girarte un poco se olvida solo); quieto fuera de
    // él un rato, despacio (te has desplazado sin darte cuenta); una zancada no se olvida mientras la haces
    if (!Number.isNaN(this.lastX) && dt > 0) this.vh += (Math.hypot(hx - this.lastX, hz - this.lastZ) / dt - this.vh) * Math.min(1, dt / 0.15);
    this.lastX = hx;
    this.lastZ = hz;
    const az = ahead - (lunge ? this.fwd0 : 0), fwdN = lunge ? K.fwdLunge : K.fwdNeed;
    this.home = this.lowT < 0 && Math.abs(this.dx) < (lunge ? K.lungeDead : K.sideDead) && az < fwdN * 0.5 && az > -K.backNeed * 0.5;
    this.stillT = !this.home && this.lowT < 0 && this.vh < 0.06 ? this.stillT + dt : 0;
    const follow = this.home && this.vh < 0.08 ? K.centerTau : this.stillT > K.driftAfter ? K.driftTau : 0;
    if (follow > 0) {
      const k = Math.min(1, dt / follow);
      this.x0 += px * k;
      this.z0 += pz * k;
    }
    if (this.home && Number.isFinite(yaw)) {
      // (el frente, hacia donde miras: girarte poco a poco no tuerce las zancadas)
      const tx = Math.sin(yaw), tz = -Math.cos(yaw), d = Math.atan2(this.fx * tz - this.fz * tx, this.fx * tx + this.fz * tz);
      if (Math.abs(d) < K.yawMax) {
        const a = d * Math.min(1, dt / K.yawTau), c = Math.cos(a), sn = Math.sin(a), nx = this.fx * c - this.fz * sn, nz = this.fx * sn + this.fz * c;
        this.fx = nx;
        this.fz = nz;
      }
    }
    if (lunge) this.fwd0 += (ahead - this.fwd0) * Math.min(1, dt / K.fwdTau);
    this.dz = ahead - (lunge ? this.fwd0 : 0);
    // la velocidad de la cabeza hacia arriba (suavizada)
    if (!Number.isNaN(this.lastY) && dt > 0) this.vy += ((hy - this.lastY) / dt - this.vy) * Math.min(1, dt / 0.05);
    this.lastY = hy;
    this.jumpCd = Math.max(0, this.jumpCd - dt);
    // el burpee: echado y, en pocos segundos, otra vez de pie: el cohete
    if (hy < K.lowY) this.lowT = Math.max(0, this.lowT) + dt;
    else if (this.lowT >= 0) {
      this.lowT += dt;
      if (hy > this.ref - K.upTol) {
        if (this.lowT < K.burpeeT) {
          O.rocket = true;
          O.jolt = K.rocket;
          this.gear = K.gearMax;
          this.jumpCd = K.jumpCool;
        }
        this.lowT = -1;
      } else if (this.lowT > K.burpeeT * 1.5) this.lowT = -1;
    }
    const low = this.lowT >= 0;
    // el viraje: tanto como te apartas (la zancada lateral; en zancada, el tronco); echado, nada
    const dead = lunge ? K.lungeDead : K.sideDead, full = lunge ? K.lungeFull : K.sideFull;
    const s = low ? 0 : Math.min(1, Math.max(0, (Math.abs(this.dx) - dead) / (full - dead)));
    this.steerK += Math.max(-K.steerRate * dt, Math.min(K.steerRate * dt, Math.sign(this.dx) * s - this.steerK));
    O.steer = this.steerK;
    // el salto: subida brusca
    if (!low && !O.rocket && this.jumpCd <= 0 && hy - this.ref > K.jumpH && this.vy > K.jumpV) {
      O.jolt = 1;
      this.jumpCd = K.jumpCool;
    }
    // la postura: de pie, de esquiador o agachado, por lo alta que va la cabeza (lo que la zancada baja no cuenta); un cambio,
    // solo aguantándolo un momento (un movimiento suelto no cambia nada)
    const lungeDown = K.lungeDrop * (Math.max(0, Math.abs(this.dx) - dead) + Math.max(0, Math.abs(this.dz) - 0.05));
    const r = (hy + lungeDown) / Math.max(0.5, this.ref), P0 = this.pose;
    const now = P0 === 'up' ? (r < K.upOut ? (r < K.downIn ? 'down' : 'ski') : 'up') : P0 === 'down' ? (r > K.downOut ? (r > K.upIn ? 'up' : 'ski') : 'down') : r > K.upIn ? 'up' : r < K.downIn ? 'down' : 'ski';
    if (now !== this.want) {
      this.want = now;
      this.wantT = 0;
    } else this.wantT += dt;
    if (this.want !== P0 && this.wantT >= K.hold) {
      this.pose = this.want;
      this.deepT = 0;
    }
    // agachado un rato: el picado (apartado a un lado, no: eso es virar)
    const sideways = Math.abs(this.dx) > full * K.sideNoFlap;
    if (this.pose === 'down' && !low && !sideways) this.deepT += dt;
    else this.deepT = 0;
    const diving = this.deepT > K.diveAfter;
    this.diveK = diving ? Math.min(1, this.diveK + dt / K.diveRamp) : 0;
    O.diving = diving;
    // la zancada adelante: una marcha más (se rearma al volver)
    const need = lunge ? K.fwdLunge : K.fwdNeed;
    if (this.fwdArmed && !low && this.dz > need && (lunge || this.down > K.fwdDown)) {
      this.fwdArmed = false;
      if (this.gear < K.gearMax) {
        this.gear = Math.min(K.gearMax, Math.ceil(this.gear - 1e-6) + 1); // (la que llevabas, aunque se haya ido gastando, más una)
        O.kick = true;
      }
    } else if (!this.fwdArmed && this.dz < need * K.fwdBack) this.fwdArmed = true;
    // la zancada atrás: frenas hasta pararte (con una adelante, arrancas)
    O.braking = !low && this.dz < -K.backNeed;
    if (O.braking) this.gear = Math.max(0, this.gear - K.brake * dt);
    // la marcha se va perdiendo despacio hasta la de crucero (parado, sigues parado)
    else if (this.gear > K.gear0) this.gear = Math.max(K.gear0, this.gear - dt / K.gearLoss);
    O.gear = this.gear;
    // la altura, con la postura (el picado manda), sin saltos; echado, ni subes ni bajas por la postura
    const tgt = low ? 0 : this.pose === 'up' ? this.power : this.pose === 'down' ? -K.down : 0;
    this.climbK += Math.max(-K.climbRate * dt, Math.min(K.climbRate * dt, tgt - this.climbK));
    O.climb = diving ? -Math.max(K.down, this.diveK) : this.climbK;
    O.dive = this.diveK;
    return O;
  }
}
