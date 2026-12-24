/**
 * El mar de la costa pirata (las reglas del usuario: el agua, realista, no una mancha azul): olas que corren, ondas finas que
 * el viento eriza a rachas, reflejo del cielo (más en lo lejano y rasante), el azul verdoso de lo hondo y destellos del sol.
 *
 * Un plano grande bajo el muelle, quieto bajo tus pies como el césped del bosque: lo que se mueve es su dibujo, que corre y
 * gira con el mundo (`uOff` y el giro del plano: los del sendero), para que no patine bajo lo apoyado. A lo lejos, la niebla del tramo.
 * Sin contorno de tinta. Todo hecho al empezar: cada fotograma solo cambian sus uniformes. Con la luz del paisaje (`COMIC.land`: al
 * atardecer, más cálida) y, como el río de los abdominales, con sus colores pasados a los de la pantalla (sin eso salía casi negro).
 */
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { SEA_Y } from './plat/pieces.js';
import { COMIC } from '../../style/comic.js';
import { sharedWaterTexture, WATER_GLSL } from '../arcs/river-water.js';

/** Lo grande que es (m); a qué altura queda bajo las tablas, `SEA_Y` (pieces.ts: lo usan también el muelle y los islotes). */
export const SEA_SIZE = 420;

const VERT = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
uniform vec2 uOff;
void main() {
  // (el dibujo, en el sitio del sendero: como el del césped, corrido con el mundo; el giro lo lleva el plano)
  vP = vec2(position.x, -position.z) + uOff;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uT;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uDeep;
uniform vec3 uFog;
uniform float uDens;
uniform vec3 uSun;
uniform vec3 uLit;
varying vec2 vP;
varying vec3 vW;
${WATER_GLSL}
void main() {
  // (el dibujo se repite cada 96 m: los tamaños de las capas caben justos)
  vec2 p = mod(vP, 96.0);
  float d = length(cameraPosition - vW);
  vec2 s = wslopes(p, d, 1.0);
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uHorizon, uSky, smoothstep(0.02, 0.55, R.y));
  // lo hondo, azul verdoso, más claro donde la ola se levanta
  vec3 body = uDeep * (0.85 + 2.5 * clamp(dot(s, vec2(0.3, 0.6)), -0.1, 0.25)) * uLit;
  vec3 col = mix(body, sky, fres);
  // el sol: el destello fino y uno ancho y suave
  vec3 H = normalize(uSun + V);
  float nh = max(dot(n, H), 0.0);
  col += vec3(1.0, 0.94, 0.82) * (pow(nh, 700.0) * 3.5 + pow(nh, 70.0) * 0.12);
  // la espuma: hebras en las crestas que se deshacen
  float fl = texture2D(uN, p / 5.0 + vec2(0.2, 0.1) * uT / 5.0).b, ff = texture2D(uN, p / 1.5 - vec2(0.05, 0.12) * uT).b;
  float crest = smoothstep(0.1, 0.22, dot(s, vec2(0.3, 0.6)));
  col = mix(col, vec3(0.9, 0.94, 0.95) * mix(vec3(1.0), uLit, 0.85), clamp(crest * smoothstep(0.5, 0.9, fl) * 0.7 + smoothstep(0.62, 0.9, fl * 0.62 + ff * 0.38) * 0.16 * (1.0 - smoothstep(25.0, 70.0, d)), 0.0, 0.8));
  // la niebla del tramo
  float f = 1.0 - exp(-pow(d * uDens, 2.0));
  gl_FragColor = vec4(mix(col, uFog, f), 1.0);
  #include <colorspace_fragment>
}`;

export class Sea {
  readonly mesh: Mesh;
  private readonly mat: ShaderMaterial;

  constructor(w = SEA_SIZE, d = SEA_SIZE) {
    this.mat = new ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uN: { value: sharedWaterTexture() },
        uOff: { value: [0, 0] },
        uSky: { value: new Color(0x7fb2e0) },
        uHorizon: { value: new Color(0xd8e8f0) },
        uDeep: { value: new Color(0x0d4a5a) },
        uFog: { value: new Color(0xcfe4ee) },
        uDens: { value: 0.008 },
        uSun: { value: new Vector3(0.3, 0.45, -0.84).normalize() },
        uLit: COMIC.land.sun,
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      toneMapped: false,
    });
    const g = new PlaneGeometry(w, d, 1, 1);
    g.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(g, this.mat);
    this.mesh.position.y = SEA_Y;
    this.mesh.name = 'travesia-mar';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noInk = true;
  }

  /**
   * Cada fotograma: si se ve (en la costa), el reloj, dónde está el sendero (x, z y giro del mundo, como el césped; `du`, lo
   * que se desplaza en una bifurcación) y el color de la niebla y su densidad. En el atardecer (`dusk`), el cielo reflejado es
   * naranja.
   */
  update(on: boolean, t: number, x: number, z: number, th: number, du: number, fog: number, dens: number, dusk: number): void {
    this.mesh.visible = on;
    if (!on) return;
    const U = this.mat.uniforms;
    U.uT.value = t;
    (U.uOff.value as number[])[0] = x;
    (U.uOff.value as number[])[1] = -z;
    this.mesh.rotation.y = th;
    this.mesh.position.x = du;
    (U.uFog.value as Color).setHex(fog);
    U.uDens.value = dens;
    (U.uHorizon.value as Color).setHex(fog);
    (U.uSky.value as Color).setHex(dusk ? 0xc98a7a : 0x7fb2e0);
  }
}
