/**
 * Las cintas del Flow taichí (pedido del usuario: «dos estelas, una para cada mano, van llegando hacia el usuario» y hay que
 * acompañarlas con las manos). Elegido por el usuario entre los modelos, **el tubo de energía**: un tubo de luz del color de
 * su mano, translúcido, con el borde encendido y el centro casi blanco, por el que **corren pulsos de luz hacia ti** a la
 * velocidad de la cinta (antes, la seda tenía tramos oscuros quietos y no se notaba el flujo), y con vetas de energía que se
 * arremolinan. Por delante, lo que viene (se desvanece a lo lejos); un poco de lo pasado, detrás de la mano. Donde tiene que
 * estar la mano ahora, **una perla de luz**: más viva y con su aro encendido mientras la llevas encima y, entonces, **con
 * chispas y filamentos eléctricos** que saltan de ella (pedido del usuario: «filamentos o chispas cuando la mano toca
 * correctamente el raíl»).
 *
 * Una malla por cinta, hecha al empezar; en cada fotograma solo se mueven sus vértices (y las chispas y los filamentos, de
 * montones fijos).
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Points, PointsMaterial, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, type Quaternion } from '@iwsdk/core';
import { FLOW_COL, glowTexture, orbMat } from './flow-look.js';
import { TAI, taiAt, type TaiFit, type TaiKey } from './tai.js';

/** Cuántos tramos tiene cada cinta y cuántos lados el tubo, su radio (m) y lo que se ve detrás de la mano (m). */
const SEG = 90, SIDES = 10, RAD = 0.032, BACK = 0.7;
/** Las chispas y los filamentos de cada perla: cuántas, cuántos y de cuántos trozos. */
const SPARKS = 48, FILS = 5, FIL_SEG = 5;

interface Strip {
  mesh: Mesh;
  pos: Float32Array;
  nor: Float32Array;
  mat: ShaderMaterial;
  pearl: Mesh;
  pearlMat: ShaderMaterial;
  ring: Mesh;
  glow: number;
  // las chispas: dónde, hacia dónde y lo que les queda
  sp: Points;
  spPos: Float32Array;
  spCol: Float32Array;
  spVel: Float32Array;
  spLife: Float32Array;
  spNext: number;
  spAcc: number;
  // los filamentos eléctricos
  fil: LineSegments;
  filPos: Float32Array;
  filT: number;
  col: Color;
}

export class RibbonLook {
  readonly root = new Group();
  private readonly strips: Strip[] = [];
  private readonly at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };
  private readonly pts: Vector3[] = [];
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly t = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  private time = 0;

  constructor() {
    for (let i = 0; i <= SEG; i++) this.pts.push(new Vector3());
    for (let h = 0; h < 2; h++) {
      const n = (SEG + 1) * (SIDES + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = [];
      for (let i = 0; i <= SEG; i++)
        for (let j = 0; j <= SIDES; j++) {
          const k = i * (SIDES + 1) + j;
          uv[k * 2] = j / SIDES;
          uv[k * 2 + 1] = i / SEG;
          if (i < SEG && j < SIDES) {
            const c = k + SIDES + 1;
            idx.push(k, c, k + 1, k + 1, c, c + 1);
          }
        }
      const G = new BufferGeometry();
      G.setAttribute('position', new BufferAttribute(pos, 3));
      G.setAttribute('normal', new BufferAttribute(nor, 3));
      G.setAttribute('uv', new BufferAttribute(uv, 2));
      G.setIndex(idx);
      const mat = tubeMat(FLOW_COL[h]);
      const mesh = new Mesh(G, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.userData.noInk = true;
      const pearlMat = orbMat(FLOW_COL[h], false);
      const pearl = new Mesh(new SphereGeometry(0.045, 28, 18), pearlMat);
      pearl.userData.noInk = true;
      const ring = new Mesh(new TorusGeometry(0.085, 0.006, 8, 40), new MeshBasicMaterial({ color: FLOW_COL[h], transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      ring.userData.noInk = true;
      ring.renderOrder = 5;
      // las chispas
      const spPos = new Float32Array(SPARKS * 3), spCol = new Float32Array(SPARKS * 3), SG = new BufferGeometry();
      SG.setAttribute('position', new BufferAttribute(spPos, 3));
      SG.setAttribute('color', new BufferAttribute(spCol, 3));
      const sp = new Points(SG, new PointsMaterial({ size: 0.022, map: glowTexture(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      sp.frustumCulled = false;
      sp.renderOrder = 6;
      sp.userData.noInk = true;
      // los filamentos
      const filPos = new Float32Array(FILS * FIL_SEG * 2 * 3), FG = new BufferGeometry();
      FG.setAttribute('position', new BufferAttribute(filPos, 3));
      const fil = new LineSegments(FG, new LineBasicMaterial({ color: new Color(FLOW_COL[h]).lerp(new Color(0xffffff), 0.55), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      fil.frustumCulled = false;
      fil.renderOrder = 6;
      fil.userData.noInk = true;
      this.root.add(mesh, pearl, ring, sp, fil);
      this.strips.push({ mesh, pos, nor, mat, pearl, pearlMat, ring, glow: 0, sp, spPos, spCol, spVel: new Float32Array(SPARKS * 3), spLife: new Float32Array(SPARKS), spNext: 0, spAcc: 0, fil, filPos, filT: 0, col: new Color(FLOW_COL[h]).lerp(new Color(0xffffff), 0.35) });
    }
    this.root.visible = false;
  }

  hide(): void {
    this.root.visible = false;
  }

  /**
   * Un fotograma: las cintas de la coreografía `keys` en el instante `t` (s), con tu altura `ref`; `toRoom` lleva del marco
   * del Flow a la sala; `on`, si cada mano va encima; `eye`, el giro de la cabeza (el aro de la perla, de cara a ti).
   */
  draw(keys: TaiKey[], t: number, ref: number, toRoom: (u: number, y: number, z: number, out: Vector3) => Vector3, on: boolean[], _eyeP: Vector3, eye: Quaternion, dt: number, fit?: TaiFit, swell = 1): void {
    this.root.visible = keys.length > 1;
    if (!this.root.visible) return;
    this.time += dt;
    const far = TAI.handZ + TAI.speed * TAI.ahead, A = this.at, len = far + BACK;
    for (let h = 0; h < 2; h++) {
      const S = this.strips[h];
      for (let i = 0; i <= SEG; i++) {
        const z = -BACK + (len * i) / SEG;
        taiAt(keys, t + (z - TAI.handZ) / TAI.speed, ref, A, fit);
        toRoom(h ? A.ru : A.lu, h ? A.ry : A.ly, z, this.pts[i]);
      }
      // el tubo: un aro de vértices alrededor de cada punto, de cara a su camino
      for (let i = 0; i <= SEG; i++) {
        const p = this.pts[i], q = this.pts[Math.min(SEG, i + 1)], r = this.pts[Math.max(0, i - 1)];
        this.t.subVectors(q, r).normalize();
        this.a.crossVectors(this.t, this.up);
        if (this.a.lengthSq() < 1e-6) this.a.set(1, 0, 0);
        this.a.normalize();
        this.b.crossVectors(this.a, this.t).normalize();
        // (más fino en la punta de atrás y a lo lejos)
        const rad = RAD * (0.55 + 0.45 * Math.min(1, i / 10)) * (1 - 0.35 * Math.max(0, (i / SEG - 0.6) / 0.4));
        for (let j = 0; j <= SIDES; j++) {
          const ang = (j / SIDES) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
          const nx = this.a.x * c + this.b.x * s, ny = this.a.y * c + this.b.y * s, nz = this.a.z * c + this.b.z * s;
          const o = (i * (SIDES + 1) + j) * 3;
          S.nor[o] = nx;
          S.nor[o + 1] = ny;
          S.nor[o + 2] = nz;
          S.pos[o] = p.x + nx * rad;
          S.pos[o + 1] = p.y + ny * rad;
          S.pos[o + 2] = p.z + nz * rad;
        }
      }
      const G = S.mesh.geometry;
      (G.getAttribute('position') as BufferAttribute).needsUpdate = true;
      (G.getAttribute('normal') as BufferAttribute).needsUpdate = true;
      // la perla: donde tiene que ir la mano ahora; viva y con su aro encendido si la llevas encima
      S.glow += ((on[h] ? 1 : 0) - S.glow) * Math.min(1, dt * 6);
      taiAt(keys, t, ref, A, fit);
      toRoom(h ? A.ru : A.lu, h ? A.ry : A.ly, TAI.handZ, S.pearl.position);
      S.ring.position.copy(S.pearl.position);
      S.ring.quaternion.copy(eye);
      // (la perla respira contigo: crece al tomar el aire y mengua al soltarlo)
      S.pearl.scale.setScalar(0.8 + 0.6 * swell);
      S.ring.scale.setScalar((1 + 0.25 * S.glow) * (0.85 + 0.45 * swell));
      (S.ring.material as MeshBasicMaterial).opacity = 0.25 + 0.6 * S.glow;
      S.pearlMat.uniforms.uT.value = this.time;
      S.pearlMat.uniforms.uFlash.value = 0.35 * S.glow;
      const U = S.mat.uniforms;
      U.uT.value = this.time;
      U.uOn.value = S.glow;
      U.uFar.value = (TAI.handZ + BACK) / len;
      U.uLen.value = len;
      // (los pulsos corren con la cinta: lo que ha avanzado hacia ti)
      U.uScroll.value = (U.uScroll.value + dt * TAI.speed) % 1000;
      this.stepSparks(S, dt, on[h]);
    }
  }

  // las chispas y los filamentos de la perla, mientras la mano va encima
  private stepSparks(S: Strip, dt: number, on: boolean): void {
    const P = S.pearl.position, R = 0.05 * S.pearl.scale.x;
    // chispas: nacen en la perla y salen despedidas, frenando y apagándose
    if (on) {
      S.spAcc += dt * 70;
      while (S.spAcc >= 1) {
        S.spAcc -= 1;
        const k = S.spNext++ % SPARKS, o = k * 3;
        const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1, n = Math.hypot(x, y, z) || 1;
        S.spPos[o] = P.x + (x / n) * R;
        S.spPos[o + 1] = P.y + (y / n) * R;
        S.spPos[o + 2] = P.z + (z / n) * R;
        const v = 0.35 + Math.random() * 0.6;
        S.spVel[o] = (x / n) * v;
        S.spVel[o + 1] = (y / n) * v + 0.15;
        S.spVel[o + 2] = (z / n) * v;
        S.spLife[k] = 0.25 + Math.random() * 0.3;
      }
    }
    for (let k = 0; k < SPARKS; k++) {
      const o = k * 3;
      if (S.spLife[k] <= 0) {
        S.spCol[o] = S.spCol[o + 1] = S.spCol[o + 2] = 0;
        continue;
      }
      S.spLife[k] -= dt;
      const f = Math.max(0, Math.min(1, S.spLife[k] * 3.5)), drag = 1 - dt * 3;
      S.spVel[o] *= drag;
      S.spVel[o + 1] = S.spVel[o + 1] * drag - dt * 0.6;
      S.spVel[o + 2] *= drag;
      S.spPos[o] += S.spVel[o] * dt;
      S.spPos[o + 1] += S.spVel[o + 1] * dt;
      S.spPos[o + 2] += S.spVel[o + 2] * dt;
      S.spCol[o] = S.col.r * f;
      S.spCol[o + 1] = S.col.g * f;
      S.spCol[o + 2] = S.col.b * f;
    }
    const SG = S.sp.geometry;
    (SG.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (SG.getAttribute('color') as BufferAttribute).needsUpdate = true;
    // filamentos: rayitos quebrados que saltan de la perla y cambian de forma muy deprisa (parpadean)
    const FM = S.fil.material as LineBasicMaterial;
    S.filT -= dt;
    if (S.glow < 0.25) {
      FM.opacity = 0;
      return;
    }
    if (S.filT <= 0) {
      S.filT = 0.045 + Math.random() * 0.04;
      for (let f = 0; f < FILS; f++) {
        const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1, n = Math.hypot(x, y, z) || 1;
        const reach = 0.06 + Math.random() * 0.08;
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
    FM.opacity = S.glow * (0.45 + 0.55 * Math.random());
  }
}

/** El tubo de energía: el borde encendido y el centro casi blanco, translúcido; pulsos de luz que corren hacia ti con la cinta
 * (`uScroll`, m) y vetas de energía que se arremolinan; más vivo junto a la mano (`uFar`, de 0 a 1 a lo largo) y desvanecido
 * a lo lejos. */
function tubeMat(col: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(col) }, uT: { value: 0 }, uOn: { value: 0 }, uFar: { value: 0.1 }, uLen: { value: 10 }, uScroll: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main() {
        vUv = uv; vN = normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uT; uniform float uOn; uniform float uFar; uniform float uLen; uniform float uScroll;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float ndv = abs(dot(normalize(vN), V)), rim = pow(1.0 - ndv, 1.6);
        // (lo que lleva la cinta: su sitio a lo largo, que corre hacia ti)
        float c = vUv.y * uLen + uScroll, ang = vUv.x * 6.2832;
        float p = fract(c / 0.85);
        float pulse = smoothstep(0.0, 0.06, p) * (1.0 - smoothstep(0.06, 0.4, p));
        float swirl = 0.5 + 0.5 * sin(c * 9.0 + ang * 2.0 - uT * 4.0) * sin(c * 3.7 - ang + uT * 2.3);
        float core = pow(ndv, 3.0);
        float near = exp(-pow((vUv.y - uFar) * 16.0, 2.0));
        float fade = (1.0 - smoothstep(0.55, 1.0, vUv.y)) * smoothstep(0.0, uFar * 0.9, vUv.y);
        // (el color de su mano, hondo en el cuerpo del tubo; el borde, encendido; el pulso, casi blanco)
        vec3 deep = uCol * (0.35 + 0.35 * swirl);
        vec3 c3 = mix(deep, uCol * 1.6 + vec3(0.25), rim) + vec3(1.0) * core * pulse * 0.7 + uCol * pulse * 0.9 + uCol * near * (0.4 + 1.0 * uOn);
        float a = (0.45 + 0.45 * rim + 0.3 * pulse + 0.1 * swirl) * fade + near * 0.3;
        gl_FragColor = vec4(c3, clamp(a, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}
