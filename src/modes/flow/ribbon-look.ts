/**
 * Las cintas del Flow taichí (pedido del usuario: «dos estelas, una para cada mano, van llegando hacia el usuario» y hay que
 * acompañarlas con las manos). Elegida por el usuario entre los modelos, **la estela de hebras** (la B, «como la del vídeo»):
 * cada cinta son muchas hebras de luz finas y sueltas que se trenzan y ondulan mientras corren hacia ti (el trenzado viaja con
 * la cinta: nada se queda quieto), abiertas a lo lejos y juntas en la mano. **Los colores, para relajarse** (pedido del
 * usuario): **amarillo** la izquierda y **malva suave** la derecha. **Se estira hacia tu mano**: cerca, la estela se dobla un
 * poco hacia donde la llevas (como algo elástico), sin que lo que viene por delante deje de marcar el camino; con la mano muy
 * lejos, no la sigue. **Sin bolas** (pedido del usuario: «el punto de contacto será la mano virtual, sin bolas de ningún
 * tipo»): la estela acaba en tu mano y, mientras la llevas encima, **echa chispas y filamentos** desde ella. **Como un chorro de
 * agua contra la mano** (pedido del usuario: «el choque del rayo con la mano podría ser más luminoso»): un resplandor que late
 * en la mano y gotas de luz que salen despedidas en corona, de lado a la estela, y caen.
 *
 * Unas mallas hechas al empezar (una tira por hebra, de cara a tus ojos); en cada fotograma solo se mueven sus vértices.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh, Points, ShaderMaterial, Sprite, SpriteMaterial, Vector3 } from '@iwsdk/core';
import { TAI, taiAt, type TaiFit, type TaiKey } from './tai.js';

/** Los colores del taichí: amarillo (izquierda) y malva suave (derecha). */
export const TAI_COL = [0xffd35c, 0xc8a2e8] as const;
/** Cuántos tramos tiene cada estela, cuántas hebras y su ancho (m); lo que se ve por detrás de la mano (m). */
const SEG = 72, STRANDS = 9, WIDTH = 0.024, BACK = 0.04;
/** Lo que se estira hacia la mano: hasta dónde llega el estirón (m a lo largo, campana) y lo lejos que puede estar la mano
 * para que la siga (m; más lejos, la sigue menos). */
const PULL = { len: 1.3, max: 0.22 };
/** Las chispas y los filamentos de la mano: cuántas, cuántos y de cuántos trozos. */
const SPARKS = 150, FILS = 4, FIL_SEG = 5;

interface Strip {
  /** Cada hebra: su malla, sus vértices, su fase, sus vueltas por metro y lo que se abre. */
  meshes: Mesh[];
  pos: Float32Array[];
  ph: number[];
  turns: number[];
  open: number[];
  mat: ShaderMaterial;
  glow: number;
  sp: Points;
  spPos: Float32Array;
  spCol: Float32Array;
  /** El tamaño de cada chispa (m) y el que tenía al nacer. */
  spSize: Float32Array;
  spSize0: Float32Array;
  spVel: Float32Array;
  spLife: Float32Array;
  spNext: number;
  spAcc: number;
  fil: LineSegments;
  filPos: Float32Array;
  filT: number;
  col: Color;
  /** El resplandor de la mano (donde choca el chorro). */
  glowSp: Sprite;
}

/** Un resplandor redondo y blando (blanco en el centro), para la mano. */
function glowTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export class RibbonLook {
  readonly root = new Group();
  private readonly strips: Strip[] = [];
  private readonly at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };
  private readonly pts: Vector3[] = [];
  private readonly p0 = new Vector3();
  private readonly pull = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly t = new Vector3();
  private readonly n = new Vector3();
  private readonly e = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  private time = 0;
  private glowTex: CanvasTexture | null = null;
  /** Lo que ha corrido la estela hacia ti (m): el trenzado viaja con ella. */
  private scroll = 0;

  constructor() {
    for (let i = 0; i <= SEG; i++) this.pts.push(new Vector3());
    for (let h = 0; h < 2; h++) {
      const mat = strandMat(TAI_COL[h]);
      const S: Strip = { meshes: [], pos: [], ph: [], turns: [], open: [], mat, glow: 0, sp: null!, spPos: new Float32Array(SPARKS * 3), spCol: new Float32Array(SPARKS * 3), spSize: new Float32Array(SPARKS), spSize0: new Float32Array(SPARKS), spVel: new Float32Array(SPARKS * 3), spLife: new Float32Array(SPARKS), spNext: 0, spAcc: 0, fil: null!, filPos: new Float32Array(FILS * FIL_SEG * 6), filT: 0, col: new Color(TAI_COL[h]).lerp(new Color(0xffffff), 0.5), glowSp: null! };
      for (let k = 0; k < STRANDS; k++) {
        const pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), idx: number[] = [];
        for (let i = 0; i <= SEG; i++) {
          uv.set([0, i / SEG, 1, i / SEG], i * 4);
          if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const G = new BufferGeometry();
        G.setAttribute('position', new BufferAttribute(pos, 3));
        G.setAttribute('uv', new BufferAttribute(uv, 2));
        G.setIndex(idx);
        const m = new Mesh(G, mat);
        m.frustumCulled = false;
        m.renderOrder = 4;
        m.userData.noInk = true;
        this.root.add(m);
        S.meshes.push(m);
        S.pos.push(pos);
        // (cada hebra, a su aire: su fase, lo que se enrosca y lo que se abre a lo lejos)
        S.ph.push(k * 0.7 + h * 0.4);
        S.turns.push(0.25 + 0.08 * (k % 3));
        S.open.push(0.5 + 0.5 * Math.sin(k * 1.9 + 0.3));
      }
      const SG = new BufferGeometry();
      SG.setAttribute('position', new BufferAttribute(S.spPos, 3));
      SG.setAttribute('color', new BufferAttribute(S.spCol, 3));
      SG.setAttribute('size', new BufferAttribute(S.spSize, 1));
      S.sp = new Points(SG, sparkMat());
      const FG = new BufferGeometry();
      FG.setAttribute('position', new BufferAttribute(S.filPos, 3));
      S.fil = new LineSegments(FG, new LineBasicMaterial({ color: S.col, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      for (const o of [S.sp, S.fil]) {
        o.frustumCulled = false;
        o.renderOrder = 6;
        o.userData.noInk = true;
      }
      this.root.add(S.sp, S.fil);
      this.glowTex ??= glowTexture();
      S.glowSp = new Sprite(new SpriteMaterial({ map: this.glowTex, color: new Color(TAI_COL[h]).lerp(new Color(0xffffff), 0.4), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      S.glowSp.userData.noInk = true;
      S.glowSp.renderOrder = 7;
      this.root.add(S.glowSp);
      this.strips.push(S);
    }
    this.root.visible = false;
  }

  hide(): void {
    this.root.visible = false;
  }

  /**
   * Un fotograma: las estelas de la coreografía `keys` en el instante `t` (s), con tu altura `ref`; `toRoom` lleva del marco
   * del Flow a la sala; `on`, si cada mano va encima; `eyeP`, tus ojos (las hebras se ven de cara); `hand`, dónde está cada
   * mano en la sala (o null si no se ve); `swell`, la respiración (las hebras se abren al tomar el aire).
   */
  draw(keys: TaiKey[], t: number, ref: number, toRoom: (u: number, y: number, z: number, out: Vector3) => Vector3, on: boolean[], eyeP: Vector3, hand: (Vector3 | null)[], dt: number, fit?: TaiFit, swell = 1, pulse = 0): void {
    this.root.visible = keys.length > 1;
    if (!this.root.visible) return;
    this.time += dt;
    this.scroll = (this.scroll + dt * TAI.speed) % 1000;
    const far = TAI.handZ + TAI.speed * TAI.ahead, A = this.at, len = far - TAI.handZ + BACK;
    for (let h = 0; h < 2; h++) {
      const S = this.strips[h];
      // el camino (el de la coreografía) y, cerca, el estirón hacia tu mano
      taiAt(keys, t, ref, A, fit);
      toRoom(h ? A.ru : A.lu, h ? A.ry : A.ly, TAI.handZ, this.p0);
      const H = hand[h];
      this.pull.set(0, 0, 0);
      if (H) {
        this.pull.subVectors(H, this.p0);
        const d = this.pull.length();
        if (d > 1e-4) this.pull.multiplyScalar(Math.min(1, PULL.max / d) * Math.max(0, 1 - Math.max(0, d - PULL.max) / PULL.max));
      }
      for (let i = 0; i <= SEG; i++) {
        const z = TAI.handZ - BACK + (len * i) / SEG;
        taiAt(keys, t + (z - TAI.handZ) / TAI.speed, ref, A, fit);
        toRoom(h ? A.ru : A.lu, h ? A.ry : A.ly, z, this.pts[i]);
        const k = Math.exp(-Math.pow((z - TAI.handZ) / PULL.len, 2));
        this.pts[i].addScaledVector(this.pull, k);
      }
      // cada hebra: alrededor del camino, enroscándose con lo que corre la estela (viaja hacia ti), abierta a lo lejos
      for (let s = 0; s < STRANDS; s++) {
        const P = S.pos[s], ph = S.ph[s], tw = S.turns[s] * Math.PI * 2, op = S.open[s];
        for (let i = 0; i <= SEG; i++) {
          const p = this.pts[i], q = this.pts[Math.min(SEG, i + 1)], r = this.pts[Math.max(0, i - 1)];
          this.t.subVectors(q, r).normalize();
          this.n.crossVectors(this.t, this.up);
          if (this.n.lengthSq() < 1e-6) this.n.set(1, 0, 0);
          this.n.normalize();
          this.b.crossVectors(this.n, this.t).normalize();
          const z = (len * i) / SEG, c = z + this.scroll;
          const ang = ph + c * tw + 0.6 * Math.sin(c * 3.1 + ph * 2);
          const rad = (0.014 + 0.05 * Math.min(1, z / 4) * op + 0.012 * Math.sin(c * 2 + s)) * (0.8 + 0.35 * swell) * (0.85 + 0.35 * pulse);
          const cx = p.x + (this.n.x * Math.cos(ang) + this.b.x * Math.sin(ang)) * rad;
          const cy = p.y + (this.n.y * Math.cos(ang) + this.b.y * Math.sin(ang)) * rad;
          const cz = p.z + (this.n.z * Math.cos(ang) + this.b.z * Math.sin(ang)) * rad;
          // (la tira, de cara a tus ojos)
          this.e.set(cx - eyeP.x, cy - eyeP.y, cz - eyeP.z);
          this.a.crossVectors(this.t, this.e);
          if (this.a.lengthSq() < 1e-8) this.a.set(1, 0, 0);
          // (el grosor cambia: cada hebra se hincha y adelgaza con lo que corre, y respira despacio)
          // (y laten con la música, a un pulso lento: se hinchan y se deshinchan todas a la vez)
          const thick = (0.55 + 0.75 * (0.5 + 0.5 * Math.sin(c * 1.7 + s * 1.3 - this.time * 1.4)) + 0.2 * Math.sin(this.time * 0.9 + s)) * (0.7 + 0.6 * pulse);
          this.a.normalize().multiplyScalar(WIDTH * 0.5 * thick * (0.5 + 0.5 * Math.min(1, z / 0.3)));
          const o = i * 6;
          P[o] = cx - this.a.x;
          P[o + 1] = cy - this.a.y;
          P[o + 2] = cz - this.a.z;
          P[o + 3] = cx + this.a.x;
          P[o + 4] = cy + this.a.y;
          P[o + 5] = cz + this.a.z;
        }
        (S.meshes[s].geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
      }
      S.glow += ((on[h] ? 1 : 0) - S.glow) * Math.min(1, dt * 6);
      const U = S.mat.uniforms;
      U.uT.value = this.time;
      U.uOn.value = S.glow;
      U.uScroll.value = this.scroll;
      U.uPulse.value = pulse;
      U.uLen.value = len;
      this.stepSparks(S, dt, on[h] && !!H, H ?? this.p0);
    }
  }

  // las chispas y los filamentos, desde tu mano, mientras va encima de su estela
  private stepSparks(S: Strip, dt: number, on: boolean, P: Vector3): void {
    const R = 0.03;
    // el resplandor: late en la mano mientras va encima
    const G = S.glowSp, GM = G.material as SpriteMaterial;
    GM.opacity = on ? S.glow * (0.75 + 0.25 * Math.sin(this.time * 9)) : Math.max(0, GM.opacity - dt * 4);
    G.visible = GM.opacity > 0.01;
    if (G.visible) {
      G.position.copy(P);
      G.scale.setScalar(0.12 + 0.05 * S.glow + 0.015 * Math.sin(this.time * 13));
    }
    if (on) {
      S.spAcc += dt * 170;
      while (S.spAcc >= 1) {
        S.spAcc -= 1;
        const k = S.spNext++ % SPARKS, o = k * 3;
        const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1, n = Math.hypot(x, y, z) || 1;
        S.spPos[o] = P.x + (x / n) * R;
        S.spPos[o + 1] = P.y + (y / n) * R;
        S.spPos[o + 2] = P.z + (z / n) * R;
        // (como el agua de un chorro contra la palma: gotas que salen en corona, de lado al chorro —que llega desde delante, a lo
        // largo de −Z—, algo hacia atrás, y caen; de tamaños distintos: muchas pequeñas y vivas, alguna gorda y lenta)
        const big = Math.random() < 0.12, v = big ? 0.25 + Math.random() * 0.35 : 0.6 + Math.random() * 1.1, a = Math.random() * Math.PI * 2;
        S.spVel[o] = Math.cos(a) * v;
        S.spVel[o + 1] = Math.sin(a) * v * 0.8 + 0.35;
        S.spVel[o + 2] = -(0.15 + Math.random() * 0.35) * v;
        S.spLife[k] = big ? 0.45 + Math.random() * 0.35 : 0.2 + Math.random() * 0.35;
        S.spSize0[k] = big ? 0.02 + Math.random() * 0.015 : 0.004 + Math.pow(Math.random(), 2) * 0.014;
      }
    }
    for (let k = 0; k < SPARKS; k++) {
      const o = k * 3;
      if (S.spLife[k] <= 0) {
        S.spCol[o] = S.spCol[o + 1] = S.spCol[o + 2] = 0;
        S.spSize[k] = 0;
        continue;
      }
      S.spLife[k] -= dt;
      const f = Math.max(0, Math.min(1, S.spLife[k] * 3.5)), drag = 1 - dt * 3;
      S.spVel[o] *= drag;
      S.spVel[o + 1] = S.spVel[o + 1] * drag - dt * 2.2; // (gotas: caen)
      S.spVel[o + 2] *= drag;
      S.spPos[o] += S.spVel[o] * dt;
      S.spPos[o + 1] += S.spVel[o + 1] * dt;
      S.spPos[o + 2] += S.spVel[o + 2] * dt;
      // (titilan y se apagan encogiéndose)
      const tw = 0.75 + 0.25 * Math.sin(this.time * 40 + k * 2.3);
      S.spSize[k] = S.spSize0[k] * (0.4 + 0.6 * f) * tw;
      S.spCol[o] = S.col.r * f;
      S.spCol[o + 1] = S.col.g * f;
      S.spCol[o + 2] = S.col.b * f;
    }
    const SG = S.sp.geometry;
    (SG.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (SG.getAttribute('color') as BufferAttribute).needsUpdate = true;
    (SG.getAttribute('size') as BufferAttribute).needsUpdate = true;
    const FM = S.fil.material as LineBasicMaterial;
    S.filT -= dt;
    if (S.glow < 0.25 || !on) {
      FM.opacity = 0;
      return;
    }
    if (S.filT <= 0) {
      S.filT = 0.05 + Math.random() * 0.04;
      for (let f = 0; f < FILS; f++) {
        const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1, n = Math.hypot(x, y, z) || 1;
        const reach = 0.05 + Math.random() * 0.07;
        let px = P.x + (x / n) * R, py = P.y + (y / n) * R, pz = P.z + (z / n) * R;
        for (let s = 0; s < FIL_SEG; s++) {
          const o = (f * FIL_SEG + s) * 6, st = reach / FIL_SEG, j = st * 0.9;
          S.filPos[o] = px;
          S.filPos[o + 1] = py;
          S.filPos[o + 2] = pz;
          px += (x / n) * st + (Math.random() - 0.5) * j;
          py += (y / n) * st + (Math.random() - 0.5) * j;
          pz += (z / n) * st + (Math.random() - 0.5) * j;
          S.filPos[o + 3] = px;
          S.filPos[o + 4] = py;
          S.filPos[o + 5] = pz;
        }
      }
      (S.fil.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    }
    FM.opacity = S.glow * (0.4 + 0.5 * Math.random());
  }
}

/** Una hebra: de su color, con el centro más claro y los bordes suaves; pulsos de luz que corren con la estela (`uScroll`, m);
 * más viva con la mano encima; se desvanece a lo lejos y, al llegar a la mano, se funde. */
function strandMat(col: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(col) }, uT: { value: 0 }, uOn: { value: 0 }, uLen: { value: 6 }, uScroll: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uT; uniform float uOn; uniform float uLen; uniform float uScroll; uniform float uPulse;
      varying vec2 vUv;
      void main() {
        float across = abs(vUv.x - 0.5) * 2.0, core = 1.0 - smoothstep(0.0, 1.0, across);
        float c = vUv.y * uLen + uScroll;
        float pulse = 0.5 + 0.5 * sin(c * 6.0 - uT * 1.5);
        float far = 1.0 - smoothstep(0.45, 1.0, vUv.y), near = smoothstep(0.0, 0.03, vUv.y);
        vec3 col = mix(uCol, vec3(1.0), 0.25 * core + 0.2 * pulse * core + 0.15 * uPulse * core) * (0.85 + 0.3 * uOn + 0.25 * uPulse);
        float a = core * (0.5 + 0.35 * pulse + 0.2 * uOn + 0.2 * uPulse) * far * near;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

/** Las chispas de la mano: cada una de su tamaño (m, en el mundo), con el centro blanco y un halo de su color. Lejos de los
 * ojos se ven a su tamaño; a menos de 12 cm, nada (como todas las chispas). */
function sparkMat(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float size; attribute vec3 color;
      varying vec3 vC;
      void main() {
        vC = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = -mv.z;
        gl_PointSize = d > 0.12 ? min(80.0, size * projectionMatrix[1][1] * 900.0 / d) : 0.0;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        // (su color en el halo y blanco en el centro; con su color también sobre un cielo claro)
        float core = smoothstep(0.5, 0.0, d), halo = pow(1.0 - d, 1.2), f = max(vC.r, max(vC.g, vC.b));
        vec3 c = f > 0.0 ? mix(vC / f, vec3(1.0), core) : vec3(0.0);
        gl_FragColor = vec4(c, clamp(halo * f * 1.9, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}
