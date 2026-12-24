/**
 * Las sombras de contacto de lo que anda: una mancha suave en el suelo bajo cada uno. Con el estilo Cómic no hay sombras de
 * verdad y, sin ellas, los robots y los enemigos parecían flotar unos centímetros por encima del suelo.
 *
 * Quien quiera una la pide en cada fotograma (`footShadow`: dónde está el suelo bajo él, su radio y cuánto se nota; un enemigo, con
 * `foeShadow`, que la aclara y la ensancha con la altura); todas se pintan juntas, de una vez (`FootShadows`, que mueve VfxSystem al
 * final del fotograma). Nada se crea en plena ronda. El ajuste «Sombras» las quita (`SHADE.on`).
 */
import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '@iwsdk/core';
import { blobTexture } from '../modes/trek/ground-look.js';
import { warmKeep } from './warm.js';

/** Las que caben (las de más, no se pintan). */
export const FOOT_MAX = 48;
// (de cada una: dónde, medio ancho, medio largo, hacia dónde va el largo y cuánto se nota)
const W = 7, list = new Float32Array(FOOT_MAX * W);
let n = 0;
/** `on`, el ajuste «Sombras» (lo pone VfxSystem); `edge`, hasta dónde hay suelo (m desde el centro: el borde del risco y el de la isla
 * del cielo, que pone `Scenery`; más allá, el vacío: sin sombra); `yaw` y `len`, hacia dónde y cuánto se alargan (las pone EnvSystem
 * con el sol de cada hora: al ocaso, largas; nublado, sin alargarse). */
export const SHADE = { on: true, edge: Infinity, yaw: 0, len: 1.3 };
/** Las pedidas en este fotograma (para las pruebas). */
export const shadeCount = (): number => n;

function put(x: number, y: number, z: number, rx: number, rz: number, yaw: number, k: number): void {
  if (!SHADE.on || n >= FOOT_MAX || rx <= 0 || k <= 0.01) return;
  const o = n++ * W;
  list[o] = x;
  list[o + 1] = y;
  list[o + 2] = z;
  list[o + 3] = rx;
  list[o + 4] = rz;
  list[o + 5] = yaw;
  list[o + 6] = Math.min(1, k);
}
/** Una sombra de `r` m de radio en el suelo, en (x, y, z), para este fotograma. `k`: lo que se nota (0 a 1); `l`, lo que se alarga con
 * el sol desde los pies (1, de pie en el suelo; 0, redonda). */
export function footShadow(x: number, y: number, z: number, r: number, k = 1, l = 1): void {
  const L = 1 + (SHADE.len - 1) * l, d = 0.75 * r * (L - 1);
  put(x + Math.sin(SHADE.yaw) * d, y, z + Math.cos(SHADE.yaw) * d, r, r * L, SHADE.yaw, k);
}
/** Lo que sube algo del suelo le aclara la sombra: a `h` m de alto, lo que queda de ella (0 a 1). */
export const liftShade = (h: number): number => Math.max(0, 1 - Math.max(0, h) / 1.6) ** 1.5;
/** La de un enemigo a `h` m del suelo: más tenue cuanto más alto (nunca del todo: dice dónde está). */
export const airShade = (h: number): number => Math.max(0.18, 0.92 / (1 + 0.42 * Math.max(0, h)));
const past = (x: number, z: number): boolean => x * x + z * z > SHADE.edge * SHADE.edge;
/** La sombra de un enemigo: de pie en el suelo (`h` = 0) o a `h` m de él, y entonces más tenue, más ancha y más blanda. `y`, el suelo. */
export function foeShadow(x: number, z: number, r: number, h: number, k = 1, y = 0): void {
  // (en el aire, redonda y justo debajo: así dice dónde está)
  if (!past(x, z)) footShadow(x, y, z, r * (1 + 0.16 * Math.min(6, Math.max(0, h))), k * airShade(h), Math.max(0, 1 - Math.max(0, h) * 2));
}
/** La de un caído: un óvalo bajo su cuerpo, por donde quedan sus huesos (`bones`; caiga hacia donde caiga). `pad`, lo grueso del
 * cuerpo (m); `h`, lo que le falta para tocar el suelo. */
export function bodyShadow(bones: readonly { matrixWorld: { elements: ArrayLike<number> } }[], pad: number, h: number, k = 1): void {
  const m = bones.length;
  if (!m) return;
  let x = 0, z = 0, xx = 0, zz = 0, xz = 0;
  for (const b of bones) {
    const e = b.matrixWorld.elements;
    x += e[12];
    z += e[14];
  }
  x /= m;
  z /= m;
  for (const b of bones) {
    const e = b.matrixWorld.elements, dx = e[12] - x, dz = e[14] - z;
    xx += dx * dx;
    zz += dz * dz;
    xz += dx * dz;
  }
  if (past(x, z)) return;
  // (los ejes del óvalo: por dónde se reparte más el cuerpo)
  const s = (xx + zz) / m / 2, d = Math.hypot((xx - zz) / 2, xz) / m;
  put(x, 0, z, 1.45 * Math.sqrt(Math.max(0, s - d)) + pad * 0.7, 1.45 * Math.sqrt(s + d) + pad * 0.7, 0.5 * Math.atan2(2 * xz, zz - xx), k * airShade(h));
}

export class FootShadows {
  readonly mesh: InstancedMesh;
  private readonly k = new InstancedBufferAttribute(new Float32Array(FOOT_MAX), 1);
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor() {
    const g = new PlaneGeometry(2, 2);
    g.rotateX(-Math.PI / 2);
    g.setAttribute('aK', this.k);
    const mat = new MeshBasicMaterial({ color: 0x07060b, map: blobTexture(), transparent: true, opacity: 0.74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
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
    if (!SHADE.on) n = 0;
    if (paused && !n) return;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    for (let i = 0; i < n; i++) {
      const o = i * W;
      this.q.setFromAxisAngle(this.up, list[o + 5]);
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(list[o], list[o + 1] + 0.012, list[o + 2]), this.q, this.s.set(list[o + 3], 1, list[o + 4])));
      this.k.setX(i, list[o + 6]);
    }
    n = 0;
    if (!this.mesh.visible) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.k.needsUpdate = true;
  }
}
