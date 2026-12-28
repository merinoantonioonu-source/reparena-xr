/**
 * La lejanía de los entornos de día, pintada (la forma, `far-land.ts`): una sola malla con todas las capas, en el infinito
 * (sigue a la cabeza, como el cielo) y detrás de todo lo demás. El relieve —barrancos, laderas al sol y a la sombra, nieve en lo
 * alto, manchas de bosque y de prado— lo pinta la tarjeta gráfica, con la luz de la hora (`COMIC.land`) y la neblina del cielo.
 */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector4, type IUniform } from '@iwsdk/core';
import { COMIC } from '../style/comic.js';
import { NOISE_GLSL } from '../style/rock-grain.js';
import { crest, RIDGE_N, RIDGES } from './far-land.js';
import type { SceneKind } from './scenery.js';

const VERT = /* glsl */ `
attribute vec4 aA; // (lo alta que es la capa aquí, de qué es, lo que se come la neblina y su número)
attribute vec3 aSun, aShade;
varying vec3 vD, vS, vH;
varying vec4 vA;
void main() {
  vD = position; vA = aA; vS = aSun; vH = aShade;
  vec4 c = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = c.xyww;
}`;

const FRAG = /* glsl */ `
uniform vec3 uHor, uSun, uLit, uDark;
uniform vec4 uHaze, uStorm;
uniform float uDim, uFlash, uThick, uDay;
varying vec3 vD, vS, vH;
varying vec4 vA;
${NOISE_GLSL}
float relief(vec2 p) { return 0.6 * gNoise(p) + 0.27 * gNoise(p * 2.3 + 7.1) + 0.13 * gNoise(p * 5.1 + 3.7); }
void main() {
  vec3 d = vD / length(vD.xz);
  float e = d.y, top = vA.x, k = vA.y, up = clamp(e / max(top, 0.01), 0.0, 1.0);
  // (los barrancos bajan de la cresta: el dibujo, más estirado hacia abajo cuanto más roca)
  vec2 q = vec2(atan(d.x, d.z) * (k < 0.5 ? 30.0 : k < 1.5 ? 15.0 : 40.0) + vA.w * 9.0, e * (k < 0.5 ? 24.0 : k < 1.5 ? 55.0 : 90.0));
  q.x += (gNoise(q * 0.6 + 11.0) - 0.5) * 1.6;
  float side = sign(uSun.x * d.z - uSun.z * d.x), n = relief(q), m = relief(q + vec2(0.32 * side, 0.3));
  float lit = smoothstep(-0.07, 0.09, n - m + 0.02 * (up - 0.5));
  vec3 sun = vS, dark = vH;
  if (k < 0.5) {
    // (la nieve, en lo alto y más abajo en las umbrías; al pie, verde)
    float snow = smoothstep(0.0, 0.03, e - 0.095 - 0.07 * (n - 0.5) - 0.02 * lit);
    sun = mix(sun, vec3(0.97, 0.98, 1.0), snow);
    dark = mix(dark, vec3(0.6, 0.7, 0.88), snow);
    float low = 1.0 - smoothstep(0.03, 0.075, e + 0.03 * (n - 0.5));
    sun = mix(sun, vec3(0.5, 0.61, 0.42), low * 0.8 * uDay);
    dark = mix(dark, vec3(0.28, 0.4, 0.38), low * 0.8 * uDay);
  } else if (k < 1.5) {
    // (manchas de bosque sobre los prados)
    float wood = smoothstep(0.48, 0.56, relief(q * vec2(0.55, 0.8) + 21.0));
    sun *= mix(vec3(1.0), vec3(0.66, 0.8, 0.62), wood);
    dark *= mix(vec3(1.0), vec3(0.7, 0.8, 0.78), wood);
  }
  vec3 c = mix(dark * pow(uDark / vec3(0.6, 0.56, 0.86), vec3(0.7)), sun * pow(uLit, vec3(0.7)), lit) * (uDim / 1.08);
  // la neblina: más en las capas de atrás, al pie de cada una y con el tiempo cerrado
  vec3 hz = mix(pow(uHor, vec3(0.62)), uHaze.rgb, uHaze.a);
  float a = 1.0 - (1.0 - vA.z) * (1.0 - (0.15 + vA.z) * exp(-max(e, 0.0) * 32.0));
  a = 1.0 - pow(1.0 - a, uThick);
  c = mix(c, hz, clamp(a, 0.0, 1.0));
  c += vec3(0.75, 0.8, 1.0) * uFlash * 0.4;
  c = mix(c, uStorm.rgb, uStorm.a * 0.92);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Hasta dónde baja cada capa (tangente): por debajo la tapa el suelo; en el mar de nubes, las nubes. */
const FOOT: Partial<Record<SceneKind, number>> = { cliff: -0.3, sky: -0.3, island: -0.006 };

function build(kind: SceneKind, seed: number): BufferGeometry {
  const L = RIDGES[kind], n = RIDGE_N + 1, pos = new Float32Array(L.length * n * 6), a = new Float32Array(L.length * n * 8), s = new Float32Array(L.length * n * 6), h = new Float32Array(L.length * n * 6), idx: number[] = [];
  const foot = FOOT[kind] ?? -0.05, rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; // (tal cual: se pinta sin pasar por el lineal)
  L.forEach((R, l) => {
    const cs = rgb(R.sun), ch = rgb(R.shade);
    for (let i = 0; i < n; i++) {
      const t = ((i % RIDGE_N) / RIDGE_N) * Math.PI * 2, top = Math.max(foot, crest(R, i % RIDGE_N, seed));
      for (let j = 0; j < 2; j++) {
        const v = (l * n + i) * 2 + j;
        pos.set([Math.sin(t), j ? top : foot, -Math.cos(t)], v * 3);
        a.set([top, R.k, R.air, l], v * 4);
        s.set(cs, v * 3);
        h.set(ch, v * 3);
      }
      const v = (l * n + i) * 2;
      if (i < RIDGE_N) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aA', new BufferAttribute(a, 4));
  g.setAttribute('aSun', new BufferAttribute(s, 3));
  g.setAttribute('aShade', new BufferAttribute(h, 3));
  g.setIndex(idx); // (de atrás adelante: cada capa tapa a la anterior)
  return g;
}

export class FarLand {
  readonly mesh: Mesh;
  /** La niebla de la tormenta roja y cuánta hay; lo cerrado del tiempo (1, despejado) y si es de día (0 a 1). */
  readonly storm = new Vector4(0, 0, 0, 0);
  readonly thick = { value: 1 };
  readonly day = { value: 1 };
  private key = '';

  /** `sky`: los uniformes del cielo de día, que comparte (el horizonte, el sol, la neblina y el relámpago). */
  constructor(sky: Record<string, IUniform>) {
    const mat = new ShaderMaterial({ uniforms: { uHor: sky.uHor, uSun: sky.uSun, uHaze: sky.uHaze, uFlash: sky.uFlash, uLit: COMIC.land.sun, uDark: COMIC.land.shadow, uDim: COMIC.uK, uStorm: { value: this.storm }, uThick: this.thick, uDay: this.day }, vertexShader: VERT, fragmentShader: FRAG, side: 2, depthWrite: false, depthTest: true, fog: false, toneMapped: false });
    this.mesh = new Mesh(new BufferGeometry(), mat);
    this.mesh.name = 'lejania';
    this.mesh.renderOrder = -9; // (justo delante del cielo de día y detrás de todo lo demás)
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noInk = true;
  }

  /** La lejanía de `kind` con la semilla `seed` (se rehace solo si cambia). */
  set(kind: SceneKind, seed: number): void {
    const key = `${kind}:${seed}`;
    if (key === this.key) return;
    this.key = key;
    this.mesh.geometry.dispose();
    this.mesh.geometry = build(kind, seed);
  }
}
