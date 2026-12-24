/**
 * El mar de la isla pirata (Entorno → «Isla pirata», en Combate, Toques, Arcos…): la misma agua que el río de los abdominales y la
 * costa de la Travesía (pedido del usuario: «aplica el diseño del agua de abdominales a todas las aguas de la app»), alrededor de la
 * playa. Antes eran senos cruzados que brillaban a cuadros. Lo suyo:
 *  - **la orilla**: el agua sube y baja por la arena, con su espuma, y las olas llegan rompiendo en crestas blancas que corren
 *    hacia ti; donde hace pie se ve la arena del fondo y, un poco más allá, el turquesa;
 *  - **lo hondo**, azul verdoso, con el cielo reflejado (el de verdad: lo de arriba y el horizonte de la hora) y el brillo del sol
 *    —naranja al ocaso— o de la luna;
 *  - **la hora y el tiempo**: su luz (`COMIC.land`), su niebla y, en la fiebre de Arcos, la tormenta roja.
 * Un anillo a ras de la arena; cada fotograma solo cambian sus uniformes. Los colores, los de la pantalla (como los del cielo).
 */
import { Color, Mesh, RingGeometry, ShaderMaterial, Vector3, Vector4 } from '@iwsdk/core';
import { sharedWaterTexture, WATER_GLSL } from '../modes/arcs/river-water.js';
import { COMIC } from '../style/comic.js';
import type { SkyLook } from './sky-plan.js';

const VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uT, uShore, uDens, uDim;
uniform vec3 uTop, uHor, uFog, uSun, uGlint, uLit;
uniform vec4 uStorm; // (la niebla de la tormenta roja y cuánta hay)
varying vec3 vW;
${WATER_GLSL}
void main() {
  vec2 p = vW.xz;
  float r = length(p), out_ = r - uShore, d = length(cameraPosition - vW);
  float nz = texture2D(uN, p / 9.0).b, nf = texture2D(uN, p / 2.1 + vec2(0.021, -0.034) * uT).b;
  // el borde del agua: sube y baja por la arena, cada trozo a su aire
  float edge = 0.5 * sin(uT * 0.6 + nz * 7.0) + 1.1 * (nz - 0.5);
  float e = out_ - edge;
  if (e < -0.05) discard;
  // (las olas, más chicas donde hace pie)
  vec2 s = wslopes(p, d * 0.5, 1.0) * mix(0.3, 1.0, smoothstep(0.0, 9.0, out_));
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 V = normalize(cameraPosition - vW);
  // (a ras de agua, un mar rizado refleja menos que un espejo: sin eso, desde la arena solo se veía cielo)
  float fres = (0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0)) * mix(0.35, 0.75, smoothstep(2.0, 40.0, out_));
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uHor, uTop, smoothstep(0.02, 0.55, R.y));
  // de la arena mojada al turquesa y a lo hondo
  vec3 lit = pow(uLit, vec3(0.4545)) * (uDim / 1.08);
  vec3 body = mix(vec3(0.2, 0.74, 0.73), vec3(0.03, 0.25, 0.42), smoothstep(1.0, 24.0, out_ + 5.0 * (nz - 0.5)));
  body = mix(vec3(0.66, 0.68, 0.5), body, smoothstep(0.0, 1.7, e));
  body *= (0.86 + 2.2 * clamp(dot(s, vec2(0.3, 0.6)), -0.1, 0.2)) * lit;
  vec3 c = mix(body, sky, fres);
  // el sol o la luna: el destello fino y uno ancho y suave
  float nh = max(dot(n, normalize(uSun + V)), 0.0);
  c += uGlint * (pow(nh, 420.0) * 2.4 + pow(nh, 50.0) * 0.14);
  // la espuma: la que lame la arena, las olas que llegan rompiendo y, mar adentro, alguna cresta
  float lip = smoothstep(0.75, 0.05, e) * smoothstep(0.3, 0.62, nf + 0.22);
  float w = fract(out_ / 7.0 + uT * 0.1 + (nz - 0.5) * 0.9);
  float br = smoothstep(0.78, 0.96, w) * smoothstep(1.0, 0.975, w) * smoothstep(13.0, 2.5, out_) * smoothstep(0.2, 1.4, e) * smoothstep(0.36, 0.66, nf + 0.16);
  float fl = texture2D(uN, p / 5.0 + vec2(0.04, 0.02) * uT).b, cr = smoothstep(0.1, 0.22, dot(s, vec2(0.3, 0.6))) * smoothstep(0.5, 0.9, fl) * 0.5 * smoothstep(6.0, 20.0, out_);
  c = mix(c, vec3(0.94, 0.97, 0.96) * mix(vec3(1.0), lit, 0.85), clamp(lip * 0.9 + br * 0.8 + cr, 0.0, 0.92));
  // a lo lejos, la neblina de la hora: el mar se funde con el cielo
  float f = max(1.0 - exp(-pow(d * uDens, 2.0)), smoothstep(70.0, 138.0, r));
  c = mix(c, uFog, f);
  // (en la tormenta roja, el agua la refleja)
  c = mix(c, mix(vec3(0.2, 0.03, 0.03) + vec3(0.62, 0.16, 0.12) * pow(dot(c, vec3(0.3, 0.5, 0.2)), 2.0), uStorm.rgb, smoothstep(25.0, 75.0, r)), uStorm.a);
  gl_FragColor = vec4(c, smoothstep(-0.05, 0.12, e));
}`;

export class ShoreSea {
  readonly mat: ShaderMaterial;

  /** `shore`, a cuántos metros del centro empieza el agua. */
  constructor(private readonly shore: number) {
    this.mat = new ShaderMaterial({
      uniforms: {
        uT: { value: 0 }, uN: { value: sharedWaterTexture() }, uShore: { value: shore }, uDens: { value: 0.009 }, uDim: COMIC.uK, uLit: COMIC.land.sun,
        uTop: { value: new Color(0x5294e0) }, uHor: { value: new Color(0xc7e0ee) }, uFog: { value: new Vector3(0.77, 0.86, 0.92) },
        uSun: { value: new Vector3(-0.5, 0.62, 0.6).normalize() }, uGlint: { value: new Vector3(1, 0.94, 0.82) }, uStorm: { value: new Vector4(0, 0, 0, 0) },
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, fog: false, toneMapped: false,
    });
  }

  /** Un mar para un entorno (todos, con el mismo material). */
  mesh(): Mesh {
    const g = new RingGeometry(this.shore - 1.6, 140, 96, 2);
    g.rotateX(-Math.PI / 2);
    const m = new Mesh(g, this.mat);
    m.position.y = 0.01;
    m.renderOrder = -2; // (transparente en su borde: antes que las sombras de contacto y las partículas)
    m.userData.noInk = true;
    return m;
  }

  /** La hora y el tiempo: el cielo que refleja (los mismos colores con que se pinta), la neblina y el brillo del sol o la luna. */
  look(L: SkyLook, sun: Vector3, dens: number): void {
    const U = this.mat.uniforms, veil = 1 - 0.95 * Math.max(0, Math.min(1, (L.cloud - 0.55) / 0.35)), k = veil * (1 - 0.45 * Math.min(1, L.stars));
    (U.uTop.value as Color).setHex(L.top);
    (U.uHor.value as Color).setHex(L.hor);
    (U.uFog.value as Vector3).set(((L.fog >> 16) & 255) / 255, ((L.fog >> 8) & 255) / 255, (L.fog & 255) / 255);
    (U.uGlint.value as Vector3).set((k * ((L.sun >> 16) & 255)) / 255, (k * ((L.sun >> 8) & 255)) / 255, (k * (L.sun & 255)) / 255);
    (U.uSun.value as Vector3).copy(sun);
    U.uDens.value = dens;
  }
}
