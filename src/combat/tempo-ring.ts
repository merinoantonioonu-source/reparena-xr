/**
 * El aro de la perfecta, pintado en el suelo alrededor de la bola (flexiones): dice sin palabras cuánto bajar y cuánto aguantar.
 *  - el aro de fuera **se cierra según bajas** y encaja en el fijo con lo hondo que pide la perfecta;
 *  - el fijo **se va llenando** con el tiempo; con las dos cosas, todo se pone dorado: arriba, que es perfecta;
 *  - si sigues abajo, se llena del color de la carga que viene (×2, ×3, ×4);
 *  - al acabar, si no lo ha sido por poco, **lo que ha faltado se queda en ámbar**: el hueco que no cerraste o el trozo sin llenar;
 *  - y tres marcas, una por cada perfecta seguida: con las tres, el terremoto (todo naranja, latiendo).
 * Qué enseña en cada momento lo dice `tempo.ts` (lógica pura). Un solo dibujo, de tiras finas (en plancha el suelo llena la vista), que
 * mueve el sombreador: nada se crea en plena ronda.
 */
import { BufferAttribute, BufferGeometry, Color, FrontSide, Mesh, Vector3, Vector4 } from '@iwsdk/core';
import type { Lack, Tempo } from '../exercise/tempo.js';
import { warmKeep } from '../style/warm.js';
import { POW_COL } from './fx.js';
import { lightMat } from './inch-look.js';

/** El radio del aro fijo y el del de fuera, arriba del todo (m). */
export const RING = { r: 0.132, out: 0.25 };
const TEAL = 0x2fe0bf, GOLD = 0xffc23a, AMBER = 0xff8a2a;
/** Lo que se queda en ámbar lo que ha faltado (s), y lo que dura el destello de la perfecta. */
const MISS = 1.15, FLASH = 0.55;

export class TempoRing {
  readonly mesh: Mesh;
  private readonly U = {
    uT: { value: 0 },
    /** Lo cerrado que está el de fuera, lo lleno que está el fijo, si ya es dorado y lo que llevas de la carga siguiente. */
    uNow: { value: new Vector4(0, 0, 0, 0) },
    /** Lo que ha faltado: hasta dónde se cerró, hasta dónde se llenó y lo que le queda de verse; y el destello. */
    uWas: { value: new Vector4(1, 1, 0, 0) },
    /** Las perfectas seguidas, si el terremoto está listo y lo visible que es todo. */
    uRun: { value: new Vector3(0, 0, 0) },
    uCol: { value: new Color(TEAL) },
    uNext: { value: new Color(GOLD) },
  };
  private readonly c = new Color();
  private miss = 0;
  private flash = 0;
  private pow = 1;

  constructor() {
    // (cada punta: el ángulo, de qué borde de la tira es y qué tira: 0 el fijo, 1 el de fuera, 2 el destello, 3 las marcas, 4 lo que faltó)
    const d: number[] = [], N = 72;
    for (let b = 0; b < 5; b++) for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, e = ((i + 1) / N) * Math.PI * 2;
      if (b === 3 && (e < 2.2 || a > 4.1)) continue; // (las marcas, solo por tu lado)
      d.push(a, -1, b, e, -1, b, e, 1, b, a, -1, b, e, 1, b, a, 1, b);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(d), 3));
    const R = RING.r.toFixed(4), O = RING.out.toFixed(4);
    this.mesh = new Mesh(g, lightMat(this.U, /* glsl */ `
      uniform vec4 uNow, uWas; uniform vec3 uRun;
      varying vec3 vP;
      void main() {
        float a = position.x, b = position.z, r = ${R}, w = 0.0115;
        if (b > 3.5) { float q = mix(${O}, ${R}, min(uWas.x, 1.0)); r = 0.5 * (q + ${R}); w = 0.5 * max(q - ${R}, 0.0); }
        else if (b > 2.5) { r = ${R} + 0.029; w = 0.0068; }
        else if (b > 1.5) { float k = 1.0 - uWas.w; r = ${R} * (1.0 + 1.1 * k * (2.0 - k)); w = 0.022 * uWas.w; }
        else if (b > 0.5) { r = mix(${O}, ${R}, min(uNow.x, 1.0)); w = mix(0.003, 0.0062, min(uNow.x, 1.0)); }
        r += w * position.y;
        vP = position;
        // (el cero, por delante; de ahí, hacia la derecha)
        gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, 0.0, -cos(a) * r, 1.0);
      }`, /* glsl */ `
      uniform float uT; uniform vec4 uNow, uWas; uniform vec3 uRun, uCol, uNext;
      varying vec3 vP;
      const vec3 GOLD = vec3(1.0, 0.54, 0.045), AMB = vec3(1.0, 0.22, 0.02), DARK = vec3(0.012, 0.01, 0.03);
      void main() {
        float e = abs(vP.y), b = vP.z, u = vP.x / 6.2832, soft = fwidth(vP.y) * 1.2 + 1e-4, a, k = 0.9;
        float beat = 0.5 + 0.5 * sin(uT * 9.0), gold = uNow.z, arm = uRun.y;
        vec3 c;
        if (b < 0.5) {
          // el fijo: su cama oscura y, dentro, lo que se llena
          float in_ = smoothstep(0.78 + soft, 0.78 - soft, e), at = fwidth(u) + 1e-5;
          float full = smoothstep(uNow.y + at, uNow.y - at, u) * step(0.001, uNow.y), next = smoothstep(uNow.w + at, uNow.w - at, u) * step(0.001, uNow.w);
          float tip = exp(-abs(u - uNow.y) * 60.0) * step(0.001, uNow.y) * step(uNow.y, 0.999);
          c = mix(DARK, mix(uCol, GOLD, gold), full * in_);
          c = mix(c, uNext * 1.15, next * in_);
          c = mix(c, AMB, arm * in_ * (0.55 + 0.45 * beat));
          c += vec3(1.0) * in_ * (0.5 * tip + gold * 0.22 * (1.0 - e));
          float late = step(uWas.y, u) * step(0.001, uWas.z) * in_; // (el trozo que faltó)
          c = mix(c, AMB * 1.25, late * uWas.z * (0.65 + 0.35 * beat));
          a = smoothstep(1.0, 1.0 - 2.0 * soft, e) * mix(0.62, 1.0, max(max(full, next), max(arm, late * uWas.z)) * in_);
        } else if (b < 1.5) {
          // el de fuera: de un hilo blanco a encajar encendido
          float lock = smoothstep(0.9, 1.0, uNow.x);
          c = mix(mix(vec3(0.72, 0.86, 1.0), uCol, smoothstep(0.1, 0.9, uNow.x)), mix(vec3(1.0), GOLD, 0.6), max(lock * 0.6, gold));
          c = mix(c, AMB, arm * (1.0 - gold));
          a = smoothstep(1.0, 1.0 - 2.0 * soft, e) * mix(0.34, 1.0, smoothstep(0.02, 0.3, uNow.x));
          k = 0.75;
        } else if (b < 2.5) {
          c = mix(GOLD, vec3(1.0), 0.35 * uWas.w);
          a = (1.0 - e * e) * uWas.w;
          k = 0.35;
        } else if (b < 3.5) {
          // las tres marcas
          float q = (vP.x - 3.1416) / 0.44, i = floor(q + 0.5), f = abs(q - i), in2 = smoothstep(0.36, 0.33, f) * step(abs(i), 1.5), n = 1.0 - i;
          float have = step(n + 0.5, uRun.x);
          c = mix(DARK, mix(GOLD, AMB, arm * beat), have);
          a = in2 * smoothstep(1.0, 1.0 - 2.0 * soft, e) * mix(0.5, 1.0, have);
        } else {
          // el hueco que no se cerró
          c = AMB * 1.2;
          a = uWas.z * (0.55 + 0.45 * beat) * step(uWas.x, 0.995);
          k = 0.6;
        }
        a *= b > 1.5 && b < 2.5 ? 1.0 : uRun.z;`, FrontSide));
    this.mesh.name = 'aro-perfecta';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = -1;
    this.mesh.visible = false;
    warmKeep(this.mesh.clone());
  }

  /** Al empezar (o quitarlo). */
  reset(): void {
    this.miss = this.flash = 0;
    this.U.uRun.value.set(0, 0, 0);
    this.mesh.visible = false;
  }

  /** La repetición ha acabado: perfecta, o lo que le ha faltado (`was`: lo más que se cerró y se llenó). */
  done(perfect: boolean, lack: Lack | undefined, was: { depth: number; time: number }): void {
    if (perfect) {
      this.flash = 1;
      this.miss = 0;
      return;
    }
    if (!lack || (lack.cm <= 0 && lack.s <= 0)) return;
    this.miss = 1;
    this.U.uWas.value.x = lack.cm > 0 ? Math.min(1, was.depth) : 1;
    this.U.uWas.value.y = lack.s > 0 ? Math.min(0.97, was.time) : 1;
  }

  /** Cada fotograma. `on`: se ve (en plena oleada); (x, z): el suelo bajo la bola; `run`, las perfectas seguidas; `armed`, el terremoto. */
  step(dt: number, on: boolean, T: Tempo, x: number, z: number, run: number, armed: boolean): void {
    const U = this.U, run0 = U.uRun.value, now = U.uNow.value, was = U.uWas.value;
    run0.z += ((on ? 1 : 0) - run0.z) * Math.min(1, dt * 7);
    this.flash = Math.max(0, this.flash - dt / FLASH);
    this.miss = Math.max(0, this.miss - dt / MISS);
    this.mesh.visible = run0.z > 0.02 || this.flash > 0;
    if (!this.mesh.visible) return;
    this.mesh.position.set(x, 0.0085, z);
    U.uT.value = (U.uT.value + dt) % 628.3;
    // (abajo no se vuelve a abrir aunque la cabeza tiemble: enseña lo más hondo de esta; subiendo, se abre contigo)
    now.x = T.down && T.ready ? 1 : T.depth;
    now.y = T.down ? T.time : 0;
    now.z += ((T.ready ? 1 : 0) - now.z) * Math.min(1, dt * (T.ready ? 30 : 8));
    now.w = T.down && T.ready ? T.hold : 0;
    if (T.pow !== this.pow) {
      this.pow = T.pow;
      U.uCol.value.copy(this.c.setHex(T.pow > 1 ? POW_COL[T.pow - 1] : TEAL));
    }
    U.uNext.value.setHex(POW_COL[Math.min(3, T.pow)]);
    was.z = Math.min(1, this.miss * 2.2);
    was.w = this.flash;
    run0.x = run;
    run0.y += ((armed ? 1 : 0) - run0.y) * Math.min(1, dt * 8);
  }
}
/** Los colores, para quien los nombre (la página, las cortinillas). */
export const RING_COL = { time: TEAL, ready: GOLD, miss: AMBER };
