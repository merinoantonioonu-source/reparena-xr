/**
 * El charco de los tentáculos, lo que se ve: agua negra y quieta de ciénaga en una orilla irregular de barro mojado, que se tiende sobre
 * lo que haya debajo (la hojarasca, la hierba, la arena o las tablas) y lo oscurece. Refleja la bruma y la luna, se riza alrededor de
 * cada tentáculo, suelta alguna burbuja y conserva su línea verde, la señal de peligro, que late y se aviva cuando te agarran. Antes
 * era un círculo negro con un borde verde pegado encima.
 * Es una sola pieza; qué hacen los tentáculos y cuándo, en src/modes/bars/hang-scene.ts.
 */
import { CircleGeometry, Color, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from '@iwsdk/core';
import { COMIC } from '../../style/comic.js';
import { sharedWaterTexture, WATER_GLSL } from '../arcs/river-water.js';

/** El radio del charco (m), dónde nace cada tentáculo (de ese radio), cuántos hay y lo que tienen bajo el agua (de su tamaño). */
export const PIT = { r: 0.8, base: 0.92, n: 5, sunk: 0.9 } as const;
/** El rumbo de cada tentáculo (rad). */
export const tentAt = (i: number): number => ((i + 0.3) / PIT.n) * Math.PI * 2;

const VERT = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  vP = position.xy * vec2(1.0, -1.0);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
uniform float uT;
uniform float uRim;
uniform vec3 uSun;
uniform vec3 uShade;
uniform vec3 uDir;
uniform vec3 uSky;
varying vec2 vP;
varying vec3 vW;
#include <fog_pars_fragment>
${WATER_GLSL}
void main() {
  float a = atan(vP.y, vP.x), r = length(vP), foam = texture2D(uN, vP / 0.62).b, fine = texture2D(uN, vP / 0.21 + 0.3).b;
  // lo que falta para la orilla (m): dentro, agua; fuera, barro
  float e = ${PIT.r.toFixed(2)} * (1.0 + 0.03 * sin(3.0 * a + 0.7) + 0.022 * sin(5.0 * a + 2.1) + 0.014 * sin(11.0 * a)) + 0.03 * (foam - 0.5) - r, foot = 0.0, lap = 0.0;
  // el rizado: el del aire, apenas, y los anillos de cada tentáculo y de cada burbuja
  vec2 s = wslope(vP, 0.9, vec2(0.02, 0.013), 0.0035) + wslope(vP.yx, 0.34, vec2(-0.02, 0.016), 0.0011).yx;
  for (int i = 0; i < ${PIT.n}; i++) {
    float k = (float(i) + 0.3) / ${PIT.n.toFixed(1)} * 6.2831853;
    vec2 q = vP - vec2(cos(k), sin(k)) * ${(PIT.r * PIT.base).toFixed(4)};
    float l = length(q) + 1e-3;
    s += q / l * cos(l * 62.0 - uT * (4.0 + 0.5 * float(i)) + float(i) * 2.1) * 0.2 * exp(-l * 6.5);
    // (cada uno sale del agua, en su propia calita: su sombra y el agua que lame su piel)
    e = max(e, 0.17 + 0.035 * (foam - 0.5) - l);
    foot = max(foot, smoothstep(0.17, 0.07, l));
    lap = max(lap, smoothstep(0.018, 0.0, abs(l - 0.096 - 0.006 * sin(uT * 2.0 + float(i) * 1.7) - 0.02 * (fine - 0.5))));
  }
  float pop = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i), T = 2.6 + 0.9 * f, n = floor(uT / T + f * 0.37), g = fract(uT / T + f * 0.37), h = fract(sin(n * 12.98 + f * 78.2) * 43758.5), o = fract(h * 57.3);
    vec2 q = vP - vec2(cos(h * 6.283), sin(h * 6.283)) * 0.55 * sqrt(o);
    float l = length(q) + 1e-3, age = g * T;
    // (asoma, crece y revienta; luego, su anillo)
    pop += smoothstep(0.004, 0.0, abs(l - 0.008 - 0.014 * min(age, 0.9))) * step(age, 0.9);
    s += q / l * cos(l * 110.0 - age * 13.0) * 0.32 * smoothstep(0.9, 1.0, age) * exp(-max(age - 0.9, 0.0) * 2.4) * smoothstep(0.02, 0.0, abs(l - (age - 0.9) * 0.14) - 0.03);
  }
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  // lo hondo, negro; hacia la orilla, verdoso; con sus verdines flotando
  vec3 deep = mix(vec3(0.0012, 0.0045, 0.0038), vec3(0.012, 0.05, 0.032), smoothstep(0.34, 0.0, e));
  float weed = smoothstep(0.56, 0.7, foam + 0.3 * smoothstep(0.24, 0.02, e) - 0.25 * smoothstep(0.1, 0.35, e)) * smoothstep(0.3, 0.6, fine + 0.15);
  vec3 light = mix(uShade, uSun, 0.75);
  vec3 col = mix(deep * (0.5 + 0.9 * light), uSky * 1.15, fres * (1.0 - 0.8 * weed));
  col = mix(col, vec3(0.045, 0.1, 0.022) * (0.55 + 0.9 * fine) * light, weed * 0.85);
  // la luz de la luna (o del sol) en el agua
  float nh = max(dot(n, normalize(uDir + V)), 0.0);
  col += uSun * (pow(nh, 420.0) * 1.6 + pow(nh, 36.0) * 0.05) * (1.0 - weed);
  col = col * (1.0 - 0.6 * foot) + (uSun * 0.25 + 0.02) * (pop + 0.7 * lap);
  // el barro mojado de la orilla: oscuro, con su brillo, y se deshace hacia fuera
  float out1 = max(-e, 0.0), wet = smoothstep(0.31, 0.03, out1 + 0.2 * (foam - 0.5));
  vec3 mud = vec3(0.03, 0.022, 0.014) * (0.6 + 0.8 * fine) * light + uSun * 0.05 * smoothstep(0.6, 0.8, fine) * smoothstep(0.14, 0.0, out1);
  float water = smoothstep(-0.006, 0.006, e);
  col = mix(mud, col, water);
  // su línea verde, que late, y algo de su luz en el agua y en el barro
  col += vec3(0.09, 1.0, 0.36) * uRim * (0.9 * exp(-abs(e - 0.012) * 95.0) + 0.1 * exp(-abs(e) * 11.0));
  gl_FragColor = vec4(col, mix(wet * 0.86, 1.0, water));
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class PitLook {
  readonly mesh: Mesh;
  private readonly U: { uT: { value: number }; uRim: { value: number }; uSky: { value: Color } };

  constructor() {
    this.U = { uT: { value: 0 }, uRim: { value: 0.4 }, uSky: { value: new Color(0x0a1411) } };
    const L = COMIC.land, uniforms = Object.assign(UniformsUtils.clone(UniformsLib.fog), this.U, { uN: { value: sharedWaterTexture() }, uSun: L.sun, uShade: L.shadow, uDir: L.dir as { value: Vector3 } });
    const m = (this.mesh = new Mesh(new CircleGeometry(1.2, 56), new ShaderMaterial({ fog: true, transparent: true, depthWrite: false, toneMapped: false, uniforms, vertexShader: VERT, fragmentShader: FRAG })));
    m.name = 'charco';
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    m.renderOrder = 1;
    m.userData.noInk = true;
  }

  /** Cada fotograma: el reloj (s), lo viva que está su línea y el cielo que refleja (el color de la bruma). */
  step(t: number, rim: number, fog: Color | null): void {
    this.U.uT.value = t % 3600;
    this.U.uRim.value = rim;
    if (fog) this.U.uSky.value.copy(fog);
  }
}
