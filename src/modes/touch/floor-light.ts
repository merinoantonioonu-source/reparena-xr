/**
 * La luz que cada objetivo de Toques deja en el suelo (dice dónde está y lo apoya en el sitio: antes, un aro suelto en el aire): un
 * charco de su color debajo —más grande y más tenue cuanto más alto— y, en plancha, que se mira al suelo, un carril de flechas que
 * corre por delante de él hacia donde va a llegar. Todas, un solo dibujo: `begin`, uno por uno `pool` y `lane`, y `end`.
 */
import { Color, CustomBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from '@iwsdk/core';

const MAX = 20;
const UP = new Vector3(0, 1, 0);

export class FloorLight {
  readonly mesh: InstancedMesh;
  private readonly U = { uT: { value: 0 } };
  private readonly col: InstancedBufferAttribute;
  private readonly kind: InstancedBufferAttribute;
  private n = 0;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private readonly c = new Color();

  constructor() {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.col = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.kind = new InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    g.setAttribute('aCol', this.col);
    g.setAttribute('aKind', this.kind);
    const mat = new ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      // (cubre un poco y suma otro poco: sobre la arena clara, solo sumando, no se veía de día)
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 aCol; attribute vec2 aKind;
        varying vec2 vU; varying vec4 vC; varying vec2 vK;
        void main() {
          vU = uv; vC = aCol; vK = aKind;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT;
        varying vec2 vU; varying vec4 vC; varying vec2 vK;
        void main() {
          vec2 q = vU * 2.0 - 1.0;
          float a, w = 0.0;
          if (vK.x < 0.5) {
            float r = length(q);
            a = exp(-r * r * 3.2) * smoothstep(1.0, 0.6, r);
          } else {
            // el carril: dos bordes finos y flechas que corren hacia ti (v = 0, junto a ti; 1, bajo el aro)
            float x = abs(q.x), y = vU.y * vK.y, f = fract(y * 5.5 + x * 0.55 + uT * 2.6);
            float arrow = smoothstep(0.0, 0.12, f) * smoothstep(0.42, 0.3, f) * smoothstep(0.86, 0.7, x);
            float edge = smoothstep(0.1, 0.02, abs(x - 0.9));
            float ends = smoothstep(0.0, 0.22, vU.y) * smoothstep(1.0, 0.8, vU.y);
            a = (arrow * 0.85 + edge * 0.55 + 0.14 * step(x, 0.9)) * ends;
            w = arrow * 0.35;
          }
          a *= vC.a;
          gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), w), 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.72);
        }`,
    });
    this.mesh = new InstancedMesh(g, mat, MAX);
    this.mesh.name = 'touch-floor-light';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = -2; // (antes que lo demás que se transparenta: el aro va por encima de su luz)
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  begin(dt: number): void {
    this.n = 0;
    this.U.uT.value = (this.U.uT.value + dt) % 100;
  }

  private put(kind: number, len: number, color: number | Color, k: number): void {
    const i = this.n++;
    this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.c.set(color);
    this.col.setXYZW(i, this.c.r, this.c.g, this.c.b, k);
    this.kind.setXY(i, kind, len);
  }

  /** El charco de luz bajo un objetivo que está en `at`, con `k` de fuerza (0-1). */
  pool(at: Vector3, color: number | Color, k: number): void {
    if (this.n >= MAX || k < 0.01) return;
    const h = Math.max(0, at.y), d = 0.7 + 0.8 * h;
    this.p.set(at.x, 0.012, at.z);
    this.q.identity();
    this.s.set(d, 1, d);
    this.put(0, 1, color, (k * 0.95) / (1 + 1.1 * h * h));
  }

  /** El carril desde donde va (`at`) hacia donde llega (`to`), con `w` de ancho y como mucho `max` m. */
  lane(at: Vector3, to: Vector3, w: number, max: number, color: number | Color, k: number): void {
    if (this.n >= MAX || k < 0.01) return;
    const dx = to.x - at.x, dz = to.z - at.z, d = Math.hypot(dx, dz), L = Math.min(max, d);
    if (L < 0.12) return;
    this.p.set(at.x + (dx / d) * L * 0.5, 0.014, at.z + (dz / d) * L * 0.5);
    this.q.setFromAxisAngle(UP, Math.atan2(dx, dz));
    this.s.set(w, 1, L);
    this.put(1, L, color, k);
  }

  end(): void {
    const M = this.mesh;
    M.count = this.n;
    M.visible = this.n > 0;
    if (!this.n) return;
    M.instanceMatrix.needsUpdate = this.col.needsUpdate = this.kind.needsUpdate = true;
  }
}
