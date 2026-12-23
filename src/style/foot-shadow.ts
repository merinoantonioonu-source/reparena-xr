/**
 * Las sombras de contacto de lo que anda: una mancha suave en el suelo bajo cada uno. Con el estilo Cómic no hay sombras de
 * verdad y, sin ellas, los robots y los enemigos parecían flotar unos centímetros por encima del suelo.
 *
 * Quien quiera una la pide en cada fotograma (`footShadow`: dónde está el suelo bajo él, su radio y cuánto se nota); todas se
 * pintan juntas, de una vez (`FootShadows`, que mueve VfxSystem al final del fotograma). Nada se crea en plena ronda.
 */
import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '@iwsdk/core';
import { blobTexture } from '../modes/trek/ground-look.js';
import { warmKeep } from './warm.js';

/** Las que caben (las de más, no se pintan). */
export const FOOT_MAX = 48;
const list = new Float32Array(FOOT_MAX * 5);
let n = 0;

/** Una sombra de `r` m de radio en el suelo, en (x, y, z), para este fotograma. `k`: lo que se nota (0 a 1). */
export function footShadow(x: number, y: number, z: number, r: number, k = 1): void {
  if (n >= FOOT_MAX || r <= 0 || k <= 0.01) return;
  list.set([x, y, z, r, Math.min(1, k)], n++ * 5);
}
/** Lo que sube algo del suelo le aclara la sombra: a `h` m de alto, lo que queda de ella (0 a 1). */
export const liftShade = (h: number): number => Math.max(0, 1 - Math.max(0, h) / 1.6) ** 1.5;

export class FootShadows {
  readonly mesh: InstancedMesh;
  private readonly k = new InstancedBufferAttribute(new Float32Array(FOOT_MAX), 1);
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();

  constructor() {
    const g = new PlaneGeometry(2, 2);
    g.rotateX(-Math.PI / 2);
    g.setAttribute('aK', this.k);
    const mat = new MeshBasicMaterial({ color: 0x07060b, map: blobTexture(), transparent: true, opacity: 0.66, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aK;\nvarying float vK;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vK = aK;');
      sh.fragmentShader = 'varying float vK;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= vK;');
    };
    mat.customProgramCacheKey = () => 'foot-shadow';
    this.mesh = new InstancedMesh(g, mat, FOOT_MAX);
    this.mesh.name = 'sombras-de-contacto';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.userData.noInk = true;
  }

  /** Se compila en el menú: sin tirón al salir la primera. */
  warm(): void {
    const im = new InstancedMesh(this.mesh.geometry, this.mesh.material, 1);
    im.userData.noInk = true;
    warmKeep(im);
  }

  /** Coloca las pedidas en este fotograma (y las olvida: el siguiente empieza de cero). En pausa, si nadie pide ninguna, se
   * quedan las que había: todo está quieto. */
  flush(paused = false): void {
    if (paused && !n) return;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    for (let i = 0; i < n; i++) {
      const o = i * 5;
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(list[o], list[o + 1] + 0.012, list[o + 2]), this.q, this.s.set(list[o + 3], 1, list[o + 3])));
      this.k.setX(i, list[o + 4]);
    }
    n = 0;
    if (!this.mesh.visible) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.k.needsUpdate = true;
  }
}
