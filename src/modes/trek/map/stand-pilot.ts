/**
 * El vuelo sobre el mapa de pie (pedido del usuario: «el movimiento del cuerpo en sentadilla —normal y a los lados— y también
 * zancada como mandos en el vuelo»; elegida la propuesta «las piernas son el motor», con un cambio del usuario: «la zancada
 * lateral es lo que permite virar de forma natural a un lado y a otro»). Lee la cabeza (las gafas no ven las piernas) y
 * decide lo que hace el vuelo:
 *
 * - **Cada sentadilla (o bajada de la zancada) es un aletazo: subes.** La perfecta, algo más. Sin aletazos, al rato planeas
 *   bajando despacio: para mantener la altura basta una cada pocos segundos; para subir, más seguidas.
 * - **La zancada lateral vira** hacia ese lado: tanto como te apartas (la cabeza), tanto viras; aguantándola sigues virando
 *   y, al volver al centro, te enderezas. En zancada (una pierna delante), inclinar el tronco a un lado (se aparta menos).
 *   La bajada de una zancada lateral no es un aletazo (es el viraje).
 * - **Salto: subida brusca.**
 * - **Sentadilla honda aguantada** (medio segundo abajo, `diveHold`; pedido del usuario: «aunque baje el cuerpo al máximo, el
 *   vuelo no hace un picado»): **picado**, cada vez más deprisa mientras aguantas.
 * - **Zancada hacia delante** (la cabeza adelante y algo abajo; en zancada, el tronco adelante): **una marcha más** (se van
 *   perdiendo despacio hasta la primera).
 * - **Burpee** (la cabeza al suelo y otra vez de pie en pocos segundos): **el cohete**: una subida enorme y la marcha
 *   máxima. Echado, ni viras ni aleteas.
 *
 * Lógica pura (sin IWSDK): la cabeza, en la sala, y el centro y el frente de cuando calibraste (`FlyBody`).
 */

/** Los números del vuelo de pie (m, s y fracciones del mando, de −1 a 1). */
export const STAND = {
  /** El viraje: lo que no cuenta (m), lo que te apartas para virar del todo (m) y, en zancada, los suyos (inclinar el tronco). */
  sideDead: 0.06, sideFull: 0.4, lungeDead: 0.04, lungeFull: 0.22,
  /** Apartado más que esto, la bajada es un viraje y no un aletazo (× el viraje entero). */
  sideNoFlap: 0.35,
  /** El aletazo: lo que sube el mando (la perfecta, más), lo que dura (s) y su tope; tras `glideAfter` s sin aletazos
   * empiezas a bajar, hasta `sink` en `glideIn` s. */
  flap: 1, flapPerfect: 1.35, liftTau: 0.5, liftMax: 2, glideAfter: 1.5, glideIn: 3, sink: 0.035,
  /** El picado: lo que hay que bajar (× la sentadilla honda), cuánto aguantar (s) y en cuánto llega al todo (s). */
  diveNeed: 0.85, diveHold: 0.5, diveRamp: 1,
  /** El salto: lo que sube la cabeza sobre tu altura de pie (m), lo deprisa (m/s) y la espera hasta otro (s). */
  jumpH: 0.06, jumpV: 0.6, jumpCool: 1.2,
  /** La zancada adelante: lo que va la cabeza adelante (m; en zancada, el tronco) y lo que tiene que bajar (m); se rearma al
   * volver a menos de `fwdBack` × eso. */
  fwdNeed: 0.25, fwdLunge: 0.14, fwdDown: 0.06, fwdBack: 0.4,
  /** La marcha: la de crucero, la máxima y lo que tarda en perderse una (s). */
  gear0: 1, gearMax: 8, gearLoss: 12,
  /** El burpee: por debajo de esto, echado (m sobre el suelo); de pie otra vez (a menos de `upTol` m de tu altura de pie) en
   * menos de `burpeeT` s; el cohete: lo que sube (× la subida brusca). */
  lowY: 0.55, upTol: 0.15, burpeeT: 8, rocket: 3.3,
  /** El centro sigue despacio a la cabeza cuando estás cerca de él (s: recolocarte en la habitación se olvida solo; una
   * zancada aguantada, no) y cuánto es «cerca» (m). */
  centerTau: 8, centerNear: 0.1, fwdTau: 6,
} as const;

/** Lo que pide el vuelo en este fotograma (lo lee `MapFlight` como `MapIn.ctl`, `steer` y `jolt`). */
export interface StandOut {
  /** Viraje (de −1 a 1, + a la derecha), subida (de −1 a 1), picado (de 0 a 1) y marcha. */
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
}

export class StandPilot {
  readonly out: StandOut = { steer: 0, climb: 0, dive: 0, gear: STAND.gear0, jolt: 0, flap: false, kick: false, rocket: false, diving: false };
  /** El centro (m, en la sala) y el frente (unitario) de cuando calibraste; y tu altura de pie (m). */
  private x0 = 0;
  private z0 = 0;
  private fx = 0;
  private fz = -1;
  private ref = 1.6;
  /** El adelante de referencia (m: en zancada, sigue despacio al tronco). */
  private fwd0 = 0;
  private lift = 0;
  private sinceFlap = 0;
  private deepT = 0;
  private diveK = 0;
  private lastY = NaN;
  private vy = 0;
  private jumpCd = 0;
  private fwdArmed = true;
  private lowT = -1;
  private gear: number = STAND.gear0;
  /** Lo que suben los aletazos (las paradas en azoteas: sin combustible, la mitad). */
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
    this.lift = this.diveK = this.deepT = this.vy = this.jumpCd = 0;
    this.sinceFlap = 0;
    this.lastY = NaN;
    this.fwdArmed = true;
    this.lowT = -1;
    this.gear = STAND.gear0;
    this.dx = this.dz = this.down = 0;
    Object.assign(this.out, { steer: 0, climb: 0, dive: 0, gear: this.gear, jolt: 0, flap: false, kick: false, rocket: false, diving: false });
  }

  /** Posado (en una azotea): sin aletazos ni picado guardados para cuando despegues. */
  quiet(): void {
    this.lift = this.diveK = this.deepT = this.sinceFlap = 0;
    this.lowT = -1;
    this.out.flap = false;
  }

  /** Un aletazo: la repetición de la sentadilla o de la zancada (la perfecta, más). Apartado a un lado, es el viraje: no. */
  rep(perfect: boolean, lunge: boolean): boolean {
    const full = lunge ? STAND.lungeFull : STAND.sideFull;
    if (Math.abs(this.dx) > full * STAND.sideNoFlap || this.lowT >= 0) return false;
    this.lift = Math.min(STAND.liftMax, this.lift + (perfect ? STAND.flapPerfect : STAND.flap) * this.power);
    this.sinceFlap = 0;
    this.out.flap = true;
    return true;
  }

  /** Un fotograma: la cabeza (m, en la sala), si mandas (jugando) y si es la zancada (una pierna delante); `deep`, lo que baja
   * la sentadilla honda (m). */
  step(dt: number, hx: number, hy: number, hz: number, live: boolean, lunge: boolean, deep: number): StandOut {
    const O = this.out, K = STAND;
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
    // (recolocarte en la habitación se olvida solo: cerca del centro, el centro te sigue despacio)
    if (Math.abs(this.dx) < K.centerNear && this.lowT < 0) {
      const k = Math.min(1, dt / K.centerTau);
      this.x0 += px * k;
      this.z0 += pz * k;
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
    O.steer = Math.sign(this.dx) * s;
    // el salto: subida brusca
    if (!low && !O.rocket && this.jumpCd <= 0 && hy - this.ref > K.jumpH && this.vy > K.jumpV) {
      O.jolt = 1;
      this.jumpCd = K.jumpCool;
    }
    // el picado: abajo, honda y aguantando (no apartado a un lado: eso es virar)
    const sideways = Math.abs(this.dx) > full * K.sideNoFlap;
    if (!low && !sideways && this.down > deep * K.diveNeed) this.deepT += dt;
    else this.deepT = 0;
    const diving = this.deepT > K.diveHold;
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
    // la marcha se va perdiendo despacio hasta la de crucero
    if (this.gear > K.gear0) this.gear = Math.max(K.gear0, this.gear - dt / K.gearLoss);
    O.gear = this.gear;
    // la altura: el aletazo sube y se apaga; sin aletazos, al rato, planeas bajando; el picado manda
    this.lift *= Math.exp(-dt / K.liftTau);
    this.sinceFlap += dt;
    const sink = K.sink * Math.min(1, Math.max(0, (this.sinceFlap - K.glideAfter) / K.glideIn));
    O.climb = diving ? -this.diveK : Math.max(-1, Math.min(1, this.lift) - sink);
    O.dive = this.diveK;
    return O;
  }
}
