/**
 * El borde de la vista cuando algo te da o se te escapa: una luz que entra por los bordes y deja libre lo que miras (antes, un velo rojo
 * liso que lo tapaba todo, igual para el golpe de un enemigo que para un aro fallado). Sigue a la cabeza; `flash`, de qué color, con qué
 * fuerza, cuánto dura y hasta dónde entra (0, hasta el centro; 1, solo el filo).
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from '@iwsdk/core';
import type { Quaternion, Vector3 } from '@iwsdk/core';

export class HitEdge {
  readonly mesh: Mesh;
  private readonly U = { uCol: { value: new Color(0xff1030) }, uK: { value: 0 }, uIn: { value: 0.4 } };
  private t = 0;
  private T = 1;
  private k = 0;

  constructor() {
    const mat = new ShaderMaterial({
      uniforms: this.U, transparent: true, side: BackSide, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uK, uIn; varying vec3 vD;
        void main() {
          // (lo que se aparta de la mirada: 1, en el borde de lo que se ve en las gafas)
          vec3 d = normalize(vD);
          float r = d.z > -0.05 ? 3.0 : length(vec2(d.x / 1.2, d.y)) / -d.z;
          float a = smoothstep(uIn, uIn * 0.7 + 0.75, r);
          gl_FragColor = vec4(uCol, uK * a * (0.6 + 0.4 * a));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(new SphereGeometry(0.3, 32, 24), mat);
    this.mesh.name = 'hit-edge';
    this.mesh.renderOrder = 20;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noInk = true;
  }

  flash(color: number, k: number, secs: number, inner: number): void {
    // (uno flojo no borra uno fuerte que aún se ve)
    if (this.t > 0 && this.k * (this.t / this.T) > k) return;
    this.U.uCol.value.set(color);
    this.U.uIn.value = inner;
    this.k = k;
    this.t = this.T = secs;
  }

  step(dt: number, at: Vector3, q: Quaternion): void {
    if (this.t <= 0) return;
    this.t -= dt;
    const M = this.mesh;
    M.visible = this.t > 0;
    M.position.copy(at);
    M.quaternion.copy(q);
    this.U.uK.value = this.k * Math.max(0, this.t / this.T);
  }
}
