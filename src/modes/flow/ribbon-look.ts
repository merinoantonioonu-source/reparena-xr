/**
 * Las cintas del Flow taichí (pedido del usuario: «dos estelas, una para cada mano, van llegando hacia el usuario» y hay que
 * acompañarlas con las manos; realistas): una tira de seda por mano, del color de su mano, translúcida, con el brillo de la
 * seda que la recorre y que se ve de cara desde tus ojos (gira sobre sí misma como una cinta de verdad). Por delante, lo que
 * viene (se desvanece a lo lejos); un poco de lo pasado, detrás de la mano. Donde tiene que estar la mano ahora, **una perla
 * de luz**: más viva y con su aro encendido mientras la llevas encima.
 *
 * Una malla por cinta, hecha al empezar; en cada fotograma solo se mueven sus vértices.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, type Quaternion } from '@iwsdk/core';
import { FLOW_COL, orbMat } from './flow-look.js';
import { TAI, taiAt, type TaiFit, type TaiKey } from './tai.js';

/** Cuántos tramos tiene cada cinta, su ancho (m) y lo que se ve detrás de la mano (m). */
const SEG = 90, WIDTH = 0.085, BACK = 0.7;

interface Strip {
  mesh: Mesh;
  pos: Float32Array;
  mat: ShaderMaterial;
  pearl: Mesh;
  pearlMat: ShaderMaterial;
  ring: Mesh;
  glow: number;
}

export class RibbonLook {
  readonly root = new Group();
  private readonly strips: Strip[] = [];
  private readonly at = { lu: 0, ly: 0, ru: 0, ry: 0, low: false };
  private readonly pts: Vector3[] = [];
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly t = new Vector3();
  private time = 0;

  constructor() {
    for (let i = 0; i <= SEG; i++) this.pts.push(new Vector3());
    for (let h = 0; h < 2; h++) {
      const pos = new Float32Array((SEG + 1) * 2 * 3), uv = new Float32Array((SEG + 1) * 2 * 2), idx: number[] = [];
      for (let i = 0; i <= SEG; i++) {
        uv.set([0, i / SEG, 1, i / SEG], i * 4);
        if (i < SEG) {
          const k = i * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
      const G = new BufferGeometry();
      G.setAttribute('position', new BufferAttribute(pos, 3));
      G.setAttribute('uv', new BufferAttribute(uv, 2));
      G.setIndex(idx);
      const mat = silkMat(FLOW_COL[h]);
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
      this.root.add(mesh, pearl, ring);
      this.strips.push({ mesh, pos, mat, pearl, pearlMat, ring, glow: 0 });
    }
    this.root.visible = false;
  }

  hide(): void {
    this.root.visible = false;
  }

  /**
   * Un fotograma: las cintas de la coreografía `keys` en el instante `t` (s), con tu altura `ref`; `toRoom` lleva del marco
   * del Flow a la sala; `on`, si cada mano va encima; `eye`, el giro de la cabeza (para que la cinta se vea de cara).
   */
  draw(keys: TaiKey[], t: number, ref: number, toRoom: (u: number, y: number, z: number, out: Vector3) => Vector3, on: boolean[], eyeP: Vector3, eye: Quaternion, dt: number, fit?: TaiFit, swell = 1): void {
    this.root.visible = keys.length > 1;
    if (!this.root.visible) return;
    this.time += dt;
    const far = TAI.handZ + TAI.speed * TAI.ahead, A = this.at;
    for (let h = 0; h < 2; h++) {
      const S = this.strips[h];
      for (let i = 0; i <= SEG; i++) {
        const z = -BACK + ((far + BACK) * i) / SEG;
        taiAt(keys, t + (z - TAI.handZ) / TAI.speed, ref, A, fit);
        toRoom(h ? A.ru : A.lu, h ? A.ry : A.ly, z, this.pts[i]);
      }
      // la cara de la cinta: de lado respecto a su camino y a tu mirada
      for (let i = 0; i <= SEG; i++) {
        const p = this.pts[i], q = this.pts[Math.min(SEG, i + 1)], r = this.pts[Math.max(0, i - 1)];
        this.t.subVectors(q, r).normalize();
        this.a.subVectors(p, eyeP).normalize(); // (de tus ojos a la cinta: se gira hacia ti)
        this.b.crossVectors(this.t, this.a);
        if (this.b.lengthSq() < 1e-6) this.b.set(1, 0, 0);
        this.b.normalize().multiplyScalar(WIDTH * 0.5 * (0.6 + 0.4 * Math.min(1, i / 12)));
        const o = i * 6, P = S.pos;
        P[o] = p.x - this.b.x;
        P[o + 1] = p.y - this.b.y;
        P[o + 2] = p.z - this.b.z;
        P[o + 3] = p.x + this.b.x;
        P[o + 4] = p.y + this.b.y;
        P[o + 5] = p.z + this.b.z;
      }
      (S.mesh.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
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
      S.mat.uniforms.uT.value = this.time;
      S.mat.uniforms.uOn.value = S.glow;
      S.mat.uniforms.uFar.value = (TAI.handZ + BACK) / (far + BACK);
    }
  }
}

/** La seda: translúcida, del color de su mano, con el brillo que la recorre, los bordes suaves, más viva junto a la mano y
 * desvanecida a lo lejos. `uFar`, dónde (de 0 a 1 a lo largo) está la mano. */
function silkMat(col: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(col) }, uT: { value: 0 }, uOn: { value: 0 }, uFar: { value: 0.1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uT; uniform float uOn; uniform float uFar;
      varying vec2 vUv;
      void main() {
        float across = abs(vUv.x - 0.5) * 2.0;
        float edge = 1.0 - smoothstep(0.55, 1.0, across);
        // (el brillo de la seda: franjas que corren hacia ti, más fino en el centro)
        float sheen = 0.5 + 0.5 * sin(vUv.y * 140.0 + uT * 5.0 + across * 3.0);
        float hilite = pow(1.0 - across, 3.0) * 0.6;
        float near = exp(-pow((vUv.y - uFar) * 14.0, 2.0));
        float fade = (1.0 - smoothstep(0.55, 1.0, vUv.y)) * smoothstep(0.0, uFar * 0.9, vUv.y);
        vec3 c = uCol * (0.55 + 0.35 * sheen) + vec3(1.0) * hilite * (0.4 + 0.3 * sheen) + uCol * near * (0.6 + 1.2 * uOn);
        float a = edge * (0.55 + 0.25 * sheen) * fade + near * 0.3;
        gl_FragColor = vec4(c, clamp(a, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}
