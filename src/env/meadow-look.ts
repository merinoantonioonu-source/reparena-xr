/**
 * La hierba de alrededor, dibujada (dónde va cada mata, `meadow.ts`): una malla de instancias mecida por el viento. La de los
 * entornos de Combate, quieta en su sitio; la de la Travesía, que corre y gira con el césped del sendero.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from '@iwsdk/core';
import { asLand, matte } from '../style/daylight.js';
import { sway } from '../style/wind.js';
import { tuft } from './meadow.js';

const UP = new Vector3(0, 1, 0);

/** Las matas `P` (x, suelo, z, tamaño y giro de cada una), de `h` m, del color del suelo al pie y de `tip` en la punta. */
export function meadowMesh(P: Float32Array, h: number, foot: number, tip: number, mat: MeshStandardMaterial): InstancedMesh {
  const T = tuft(), g = new BufferGeometry(), a = new Color(foot), b = new Color(tip), c = new Color(), col: number[] = [], up: number[] = [], n = P.length / 5;
  for (const k of T.k) {
    c.copy(a).lerp(b, k * k);
    col.push(c.r, c.g, c.b);
    up.push(0, 1, 0); // (la luz, la del suelo: sin briznas negras)
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(T.pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(T.idx);
  const im = new InstancedMesh(g, mat, n), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
  for (let i = 0; i < n; i++) {
    const k = P[i * 5 + 3] * h, dry = (i * 0.618) % 1;
    im.setMatrixAt(i, m.compose(p.set(P[i * 5], P[i * 5 + 1], P[i * 5 + 2]), q.setFromAxisAngle(UP, P[i * 5 + 4]), s.set(k * 1.15, k, k * 1.15)));
    im.setColorAt(i, c.setRGB(0.88 + 0.3 * dry, 0.94 + 0.1 * dry, 0.92 - 0.2 * dry)); // (unas más verdes y otras más secas)
  }
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  im.receiveShadow = true;
  im.userData.noInk = true;
  im.userData.own = true;
  return im;
}

export const grassMaterial = (): MeshStandardMaterial => sway(matte(asLand(new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: DoubleSide }))), 'low');

/** La de la Travesía: un dibujo que se repite cada `TILE` m; la malla solo se mueve dentro de una baldosa, así que la hierba corre sin
 * fin y sin rehacer nada. A lo lejos se encoge hasta desaparecer (nunca aparece de golpe). */
export const TILE = 8, REACH = 2;
/** Las alturas del césped (las cuestas), cada 4 m a lo largo del sendero desde z = −22 m: las de su rejilla. */
export const HILL_Z0 = -22, HILL_STEP = 4, HILL_N = 12;

export class TrekMeadow {
  readonly mesh: InstancedMesh;
  readonly hills = { value: new Float32Array(HILL_N) };

  constructor(P: Float32Array) {
    const mat = grassMaterial(), blow = mat.onBeforeCompile, hills = this.hills;
    mat.onBeforeCompile = (sh, r) => {
      blow.call(mat, sh, r);
      sh.uniforms.uHill = hills;
      const at = 'mvPosition = modelViewMatrix * mvPosition;';
      sh.vertexShader = `uniform float uHill[${HILL_N}];\n` + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed *= 1.0 - smoothstep(10.5, 15.5, length((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz));')
        .replace(at, `float hz = clamp((mvPosition.z + modelMatrixZ() - (${HILL_Z0.toFixed(1)})) / ${HILL_STEP.toFixed(1)}, 0.0, ${(HILL_N - 1.001).toFixed(3)});\n  mvPosition.y += mix(uHill[int(hz)], uHill[int(hz) + 1], fract(hz));\n  ${at}`)
        .replace('void main() {', 'uniform float uSlide;\nfloat modelMatrixZ() { return uSlide; }\nvoid main() {');
      sh.uniforms.uSlide = this.slide;
    };
    mat.customProgramCacheKey = () => 'viento-travesia';
    this.mesh = meadowMesh(P, 0.27, 0x52802f, 0x9cba4e, mat);
    this.mesh.name = 'hierba-de-la-travesia';
  }
  private readonly slide = { value: 0 };

  /** El césped va por (x, z) del sendero: la malla, a su sitio dentro de la baldosa. */
  move(x: number, z: number): void {
    const m = (v: number): number => -(((v % TILE) + TILE) % TILE);
    this.mesh.position.set(m(x) + TILE / 2, 0, m(z) + TILE / 2);
    this.slide.value = this.mesh.position.z;
  }
}
