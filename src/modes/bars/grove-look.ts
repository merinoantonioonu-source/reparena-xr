/**
 * El bosque de noche de Barras (colgado) y del taichí de Flow, lo que se ve (dónde va cada cosa, src/modes/bars/grove.ts): los árboles y
 * las plantas del kit de naturaleza a la luz de la luna, un suelo de hojarasca y musgo con sus claros de luna, bruma baja entre los
 * troncos, algún rayo de luna entre las copas, setas que lucen tenues y hojas que caen despacio. Pedido del usuario para el taichí:
 * «algo nemoroso que incite a la relajación». Antes eran más de 500 cilindros y bolas sueltos sobre un suelo de un solo color.
 *
 * - **Se pinta junto**: cada modelo, una pieza con todas sus copias (los de lejos, con su versión ligera); el suelo, una malla que no se
 *   rehace: el hueco del remolino lo abre su sombreador (`uHole`).
 * - **Se hace en el menú, a trozos** (`prepare`: un paso por fotograma) y se compila allí (`warmKeep`); el de la ronda siguiente se guarda
 *   escondido y se cambia al empezarla (`take`), con la carátula en negro.
 * - **La luz** es la de `COMIC.land` (la pone EnvSystem con `GROVE_LIGHT`, src/style/daylight.ts): la misma para el suelo y los árboles.
 */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  PlaneGeometry, Quaternion, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, SRGBColorSpace, UniformsLib, UniformsUtils, UnsignedByteType, Vector3,
} from '@iwsdk/core';
import type { Material, MeshStandardMaterial, Texture } from '@iwsdk/core';
import { kitParts, type Part } from '../../env/scenery.js';
import { JOIN_MAX, joinPieces, type Piece } from '../../env/join.js';
import { rng, type Put } from '../../env/placement.js';
import { SKY_NIGHT_GLSL } from '../../scene-assets/lib/sky-glsl.js';
import { COMIC, comicScan, outN } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { GROVE, groveGround, groveLayout, GroveMap, LIP_GAP, LIP_GLSL, MOON, type GroveLayout } from './grove.js';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0);

/** La bruma de cada sitio (el color, como sale en la pantalla, y lo espesa que es): en el taichí se ve más hondo. */
export const GROVE_FOG = { calm: { c: 0x1d3038, d: 0.043 }, hang: { c: 0x1a2c33, d: 0.05 } } as const;

const noInk = <T extends Mesh>(o: T, order = 0): T => {
  o.userData.noInk = true;
  o.frustumCulled = false;
  o.renderOrder = order;
  return o;
};

// ---------------------------------------------------------------- los dibujos

/** El suelo del bosque, de cerca: tierra negra con ramitas y hojas caídas unas sobre otras, cada una con su nervio, su lado de luz y su
 * sombra. Se repite cada 2,8 m. Se pinta a trozos (`part` de `parts`): entera, tardaba. */
const LITTER = 2.8;
class Litter {
  readonly tex: CanvasTexture;
  private readonly x: CanvasRenderingContext2D;
  private readonly R = rng(53);
  private done = 0;
  constructor() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    this.x = c.getContext('2d') as CanvasRenderingContext2D;
    this.tex = new CanvasTexture(c);
    this.tex.wrapS = this.tex.wrapT = RepeatWrapping;
    this.tex.minFilter = LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    this.tex.colorSpace = SRGBColorSpace;
  }
  /** Un trozo más. Devuelve si ya está entera. */
  step(parts = 6): boolean {
    if (this.done >= parts) return true;
    const x = this.x, R = this.R, n = 1024;
    // (lo que cae en un borde, también en el de enfrente: así no se ve la costura)
    const tile = (X: number, Y: number, r: number, fn: () => void): void => {
      for (const dx of X < r ? [0, n] : X > n - r ? [0, -n] : [0]) for (const dy of Y < r ? [0, n] : Y > n - r ? [0, -n] : [0]) {
        x.save();
        x.translate(X + dx, Y + dy);
        fn();
        x.restore();
      }
    };
    if (!this.done) {
      x.fillStyle = '#2c241b';
      x.fillRect(0, 0, n, n);
      for (let i = 0; i < 150; i++) {
        const r = 26 + R() * 90, k = R();
        tile(R() * n, R() * n, r, () => {
          const g = x.createRadialGradient(0, 0, 0, 0, 0, r), c = k < 0.5 ? '18,14,10' : k < 0.8 ? '74,60,42' : '58,66,38';
          g.addColorStop(0, `rgba(${c},0.42)`);
          g.addColorStop(1, `rgba(${c},0)`);
          x.fillStyle = g;
          x.fillRect(-r, -r, 2 * r, 2 * r);
        });
      }
    }
    // las hojas, de las de debajo (oscuras) a las de encima (claras)
    const many = 1500, from = Math.floor((many * this.done) / parts), to = Math.floor((many * (this.done + 1)) / parts);
    const tones = [[92, 66, 38], [112, 84, 46], [76, 60, 40], [104, 92, 50], [84, 90, 48], [122, 74, 40], [70, 74, 44]];
    for (let i = from; i < to; i++) {
      const k = i / many, l = 11 + R() * 13, w = l * (0.34 + R() * 0.16), a = R() * TAU, t = tones[Math.floor(R() * tones.length)], b = (0.42 + 0.62 * k) * (0.85 + 0.3 * R()), bend = (R() - 0.5) * 0.5;
      const rgb = (m: number): string => `rgb(${t.map((v) => Math.min(255, Math.round(v * b * m))).join(',')})`;
      tile(R() * n, R() * n, l + 8, () => {
        const blade = (dx: number, dy: number, half: number): void => {
          x.beginPath();
          x.moveTo(-l + dx, dy);
          x.quadraticCurveTo(dx, -w * 1.5 + dy, l + dx, bend * w + dy);
          if (half) x.quadraticCurveTo(dx, bend * w * 0.5 + dy, -l + dx, dy);
          else x.quadraticCurveTo(dx, w * 1.5 + dy, -l + dx, dy);
          x.fill();
        };
        // (su sombra, siempre hacia el mismo lado)
        x.save();
        x.rotate(-a);
        x.translate(2.4, 3.4);
        x.rotate(a);
        x.rotate(a);
        x.fillStyle = `rgba(8,6,4,${0.3 + 0.35 * k})`;
        blade(0, 0, 0);
        x.restore();
        x.rotate(a);
        x.fillStyle = rgb(0.8);
        blade(0, 0, 0);
        x.fillStyle = rgb(1.16);
        blade(0, 0, 1);
        x.strokeStyle = rgb(0.55);
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(-l * 1.2, 0);
        x.quadraticCurveTo(0, bend * w * 0.5, l * 0.92, bend * w);
        x.stroke();
      });
      // (y alguna ramita)
      if (i % 19 === 0) {
        const L = 26 + R() * 46, A = R() * TAU, c = R();
        tile(R() * n, R() * n, L, () => {
          x.rotate(A);
          x.lineCap = 'round';
          for (const [o, s, g] of [[2.6, 'rgba(8,6,4,0.5)', 4], [0, '#3a2c20', 4], [-1, '#6b5640', 1.6]] as const) {
            x.strokeStyle = s;
            x.lineWidth = g;
            x.beginPath();
            x.moveTo(-L * 0.5, o);
            x.quadraticCurveTo(0, o + (c - 0.5) * 16, L * 0.5, o);
            x.stroke();
          }
        });
      }
    }
    if (++this.done < parts) return false;
    this.tex.needsUpdate = true;
    return true;
  }
}

/** Un ruido suave que se repite (bruma, nubes): 128 × 128, en gris. */
function mistTexture(): DataTexture {
  const n = 128, h = new Float32Array(n * n), R = rng(71), d = new Uint8Array(4 * n * n);
  for (const [P, k] of [[4, 0.5], [8, 0.28], [16, 0.14], [32, 0.08]] as const) {
    const g = Array.from({ length: P * P }, () => R());
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i / n) * P, y = (j / n) * P, a = Math.floor(x), b = Math.floor(y), u = (x - a) ** 2 * (3 - 2 * (x - a)), v = (y - b) ** 2 * (3 - 2 * (y - b));
      const at = (p: number, q: number): number => g[(q % P) * P + (p % P)];
      h[j * n + i] += k * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v);
    }
  }
  for (let i = 0; i < n * n; i++) d.fill(Math.round(255 * Math.min(1, Math.max(0, (h[i] - 0.5) * 1.9 + 0.5))), 4 * i, 4 * i + 4);
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- los sombreadores

/** El cielo: la bruma a ras del horizonte con dos filas de árboles perdidos en ella, la luna con su halo entre nubes finas y estrellas.
 * (Se pinta tal cual sale en la pantalla, como los demás cielos.) */
const SKY_FRAG = /* glsl */ `
uniform float uT;
uniform vec3 uFogC;
uniform vec3 uMoon;
uniform sampler2D uMist;
varying vec3 vP;
${SKY_NIGHT_GLSL}
// la fila de árboles a lo lejos: lo alto que llega en cada rumbo (de 0 a 1), con sus puntas
float crest(float a, float n, float o) {
  float x = a * n, best = 0.0;
  for (int i = 0; i < 2; i++) {
    float c = floor(x) , f = x - c, id = mod(c, n) + o, H = 0.45 + 0.55 * skHash(vec2(id, o + 1.7));
    float w = 1.0 - abs(f - 0.5) * (1.7 + 0.9 * skHash(vec2(id, o + 9.1)));
    best = max(best, H * w * (0.93 + 0.07 * sin(f * 40.0)));
    x += 0.5;
    o += 31.0;
  }
  return best;
}
void main() {
  vec3 d = normalize(vP);
  float h = d.y, md = max(dot(d, uMoon), 0.0);
  vec3 c = mix(uFogC, vec3(0.03, 0.066, 0.112), smoothstep(0.02, 0.62, h));
  c += vec3(0.2, 0.29, 0.33) * pow(md, 7.0) * 0.5;
  vec2 uv = d.xz / (max(h, 0.0) + 0.3);
  float cl = smoothstep(0.42, 0.8, texture2D(uMist, uv * 0.16 + vec2(uT * 0.0011, 0.0)).r * 0.62 + texture2D(uMist, uv * 0.43 - vec2(uT * 0.0007, 0.13)).r * 0.38) * smoothstep(0.04, 0.3, h);
  c += skStars(d, uT) * (1.0 - cl);
  c = mix(c, vec3(0.085, 0.13, 0.165) + vec3(0.34, 0.42, 0.46) * pow(md, 12.0), cl * 0.6);
  vec4 m = skMoon(d, uMoon);
  c = c * (1.0 - clamp(m.b * 1.3, 0.0, 1.0)) + m.rgb * 0.96 * (1.0 - 0.4 * cl) + vec3(0.46, 0.58, 0.66) * m.a * (0.8 + 0.7 * cl) * (1.0 - 0.8 * clamp(m.b * 1.3, 0.0, 1.0));
  // los árboles del fondo, dos filas: la de detrás, casi bruma
  float a = atan(d.x, -d.z) / 6.2831853 + 0.5;
  float up = asin(clamp(h, -1.0, 1.0));
  c = mix(c, mix(uFogC, vec3(0.03, 0.05, 0.062), 0.18), 1.0 - smoothstep(-0.006, 0.006, up - 0.36 * crest(a, 46.0, 3.0)));
  c = mix(c, mix(uFogC, vec3(0.024, 0.042, 0.052), 0.38), 1.0 - smoothstep(-0.004, 0.004, up - 0.25 * crest(a, 34.0, 11.0)));
  // (y la bruma, que se los traga por el pie)
  c = mix(uFogC, c, smoothstep(-0.02, 0.2, up + 0.05 * texture2D(uMist, vec2(a * 6.0 + uT * 0.002, 0.3)).r));
  gl_FragColor = vec4(c, 1.0);
}`;

const GROUND_VERT = /* glsl */ `
#define LIP_GAP ${LIP_GAP.toFixed(4)}
attribute float aRim;
uniform vec3 uHole;
varying vec2 vL;
varying vec3 vN;
varying float vD;
#include <fog_pars_vertex>
${LIP_GLSL}
void main() {
  vec3 p = position;
  // los dos primeros corros son la boca del remolino (cerrada, un punto en el centro): su borde comido y el canto del embudo
  if (aRim > 0.25) {
    float R = max(uHole.z, 0.0), q = aRim > 0.75 ? lipR(atan(position.z, position.x)) : 1.0;
    p = vec3(uHole.x + position.x * R * q, R * funnelY(q) + LIP_GAP * step(0.02, R), uHole.y + position.z * R * q);
  }
  vL = p.xz;
  vN = normal;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vD = length(mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GROUND_FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform sampler2D uMap;
uniform sampler2D uMist;
uniform float uT;
uniform vec3 uHole;
uniform vec3 uSun;
uniform vec3 uShade;
uniform vec3 uGlow;
varying vec2 vL;
varying vec3 vN;
varying float vD;
#include <fog_pars_fragment>
${LIP_GLSL}
void main() {
  // el mapa: en rojo, la luna; en verde, la sombra de lo que se apoya; en azul, el musgo, y en alfa, la luz de las setas
  float far = smoothstep(19.0, 23.0, max(abs(vL.x), abs(vL.y)));
  vec4 M = mix(texture2D(uMap, vL / ${GROVE.span.toFixed(1)} + 0.5), vec4(0.35, 1.0, 0.45, 0.0), far);
  // la hojarasca, a dos tamaños que se turnan (no se ve que se repite)
  float turn = smoothstep(0.35, 0.65, texture2D(uMist, vL / 9.0).r);
  vec3 leaf = mix(texture2D(uTex, vL / ${LITTER.toFixed(2)}).rgb, texture2D(uTex, vL.yx / ${(LITTER * 1.31).toFixed(3)} + 0.37).rgb, turn);
  float lum = dot(leaf, vec3(0.3, 0.6, 0.1));
  // el musgo crece entre las hojas: más donde el mapa dice, y siempre antes en lo hondo
  vec3 tuft = texture2D(uTex, vL / 0.83 + 0.21).rgb;
  float fine = dot(tuft, vec3(0.3, 0.6, 0.1)), moss = smoothstep(0.3, 0.72, M.b + 4.5 * (0.06 - lum) * smoothstep(0.02, 0.3, M.b));
  vec3 c = mix(leaf * 1.35, mix(vec3(0.05, 0.085, 0.03), vec3(0.085, 0.13, 0.035), turn) * (0.35 + 8.0 * fine), moss);
  // cerca de la boca del remolino, tierra mojada y pelada, y su resplandor, con los hilos que arrastra y que giran hacia él
  vec3 pull = vec3(0.0);
  vec2 q = vL - uHole.xy;
  float rr = length(q), open = smoothstep(0.03, 0.2, uHole.z) * step(rr, uHole.z + 1.6);
  if (open > 0.0) {
    float a = atan(q.y, q.x), d = rr - uHole.z * lipR(a), rag = texture2D(uMist, vL / 0.9).r - 0.5;
    float sp = texture2D(uMist, vec2(a / 6.2831853 * 3.0 + uT * 0.24 + 0.55 * log(max(rr, 0.05)), rr * 0.9 + uT * 0.5)).r;
    c = mix(c, vec3(0.036, 0.026, 0.018) * (0.45 + 6.0 * fine), open * smoothstep(0.42, 0.1, d + 0.34 * rag));
    pull = open * vec3(0.42, 0.06, 0.23) * exp(-max(d, 0.0) * 3.2) * (0.05 + 0.62 * smoothstep(0.5, 0.92, sp) + 0.5 * exp(-max(d, 0.0) * 22.0)) * (0.85 + 0.15 * sin(uT * 3.1));
  }
  // la luz: la de la luna donde llega; lo demás, a la sombra azulada del bosque
  float sun = M.r * clamp(0.35 + 0.65 * vN.y, 0.0, 1.0);
  vec3 lit = c * mix(uShade * 1.2, uSun * 1.75, sun) * mix(0.22, 1.0, M.g);
  // (el brillo de lo mojado, apenas)
  lit += uSun * 0.05 * sun * smoothstep(0.1, 0.3, lum) * smoothstep(9.0, 2.0, vD);
  lit += uGlow * M.a * (0.018 + 0.5 * c) + pull;
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
  // la bruma baja, a jirones, tendida sobre el suelo
  float low = smoothstep(4.0, 15.0, vD) * (0.12 + 0.5 * texture2D(uMist, vL / 13.0 + vec2(uT * 0.006, uT * 0.004)).r);
  #ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.35, low);
  #endif
  #include <fog_fragment>
}`;

/** Lo que mira siempre a tus ojos sin tumbarse (la bruma) o del todo (el resplandor de las setas): `aP`, dónde; `aS`, ancho, alto y paso. */
const CARD_VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aS;
uniform float uT;
varying vec2 vU;
varying float vPh;
varying float vK;
#include <fog_pars_vertex>
void main() {
  vec3 at = (modelMatrix * vec4(aP, 1.0)).xyz, to = cameraPosition - at;
  vec3 side = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0));
  #ifdef CARD_ROUND
    vec3 up = normalize(cross(normalize(to), side));
  #else
    vec3 up = vec3(0.0, 1.0, 0.0);
    at += vec3(sin(uT * 0.05 + aS.z * 40.0), 0.0, cos(uT * 0.043 + aS.z * 23.0)) * 0.7;
  #endif
  vec3 w = at + side * position.x * aS.x + up * position.y * aS.y;
  vU = position.xy + 0.5;
  vPh = aS.z;
  vK = length(to);
  vec4 mvPosition = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const MIST_FRAG = /* glsl */ `
uniform sampler2D uMist;
uniform float uT;
varying vec2 vU;
varying float vPh;
varying float vK;
#include <fog_pars_fragment>
void main() {
  // un jirón: deshecho por los bordes, nada a ras de suelo ni arriba, y que corre muy despacio por dentro
  float n = texture2D(uMist, vec2(vU.x * 0.7 + vPh * 7.0 + uT * 0.006, vU.y * 0.34 + vPh * 3.0)).r * 0.65 + texture2D(uMist, vec2(vU.x * 1.7 - uT * 0.009, vU.y * 0.8 + vPh * 11.0)).r * 0.35;
  float e = smoothstep(0.0, 0.3, vU.x) * smoothstep(1.0, 0.7, vU.x) * smoothstep(0.12, 0.42, vU.y) * smoothstep(1.0, 0.5, vU.y);
  float a = e * smoothstep(0.25, 0.8, n) * 0.5 * smoothstep(3.0, 7.0, vK) * smoothstep(34.0, 18.0, vK);
  #ifdef USE_FOG
    gl_FragColor = vec4(fogColor * 1.55 + 0.012, a);
  #else
    gl_FragColor = vec4(0.2, 0.3, 0.34, a);
  #endif
}`;
const GLOW_FRAG = /* glsl */ `
uniform float uT;
varying vec2 vU;
varying float vPh;
varying float vK;
void main() {
  float r = length(vU - 0.5) * 2.0, k = pow(max(0.0, 1.0 - r), 2.4) * (0.75 + 0.25 * sin(uT * 0.8 + vPh * 40.0));
  gl_FragColor = vec4(vec3(0.1, 0.5, 0.42) * k * 0.55 * exp(-vK * 0.05), 1.0);
}`;

/** Los rayos de luna: cintas a lo largo de su luz que miran a tus ojos (`aB`: dónde tocan el suelo, y con lo que miden y su paso). */
const SHAFT_VERT = /* glsl */ `
attribute vec4 aB;
uniform vec3 uMoon;
varying vec2 vU;
varying float vPh;
varying float vK;
void main() {
  vec3 ax = normalize(mat3(modelMatrix) * uMoon), base = (modelMatrix * vec4(aB.x, 0.0, aB.y, 1.0)).xyz;
  float v = position.y + 0.5;
  vec3 at = base + ax * (v * 13.0 - 0.4), to = cameraPosition - at, side = normalize(cross(ax, to));
  vec3 w = at + side * position.x * aB.z * (1.5 + 0.7 * v);
  vU = vec2(position.x + 0.5, v);
  vPh = aB.w;
  vK = length(cross(ax, cameraPosition - base)); // (lo lejos que queda de tus ojos: dentro de uno, no se pinta)
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const SHAFT_FRAG = /* glsl */ `
uniform sampler2D uMist;
uniform float uT;
varying vec2 vU;
varying float vPh;
varying float vK;
void main() {
  float e = smoothstep(0.0, 0.42, vU.x) * smoothstep(1.0, 0.58, vU.x), n = texture2D(uMist, vec2(vU.x * 0.9 + vPh * 5.0 + uT * 0.004, vU.y * 0.5 - uT * 0.006)).r;
  float k = e * smoothstep(0.0, 0.1, vU.y) * smoothstep(1.0, 0.35, vU.y) * (0.45 + 0.9 * n) * (0.8 + 0.2 * sin(uT * 0.23 + vPh * 30.0));
  gl_FragColor = vec4(vec3(0.42, 0.62, 0.7) * k * 0.2 * smoothstep(0.8, 2.4, vK), 1.0);
}`;

/** Las hojas que caen: cada una baja columpiándose y girando, se posa un momento y vuelve a empezar arriba (`aB`: dónde, su paso y su tono). */
const FALL_VERT = /* glsl */ `
attribute vec4 aB;
uniform float uT;
varying vec2 vU;
varying float vTone;
varying float vLit;
#include <fog_pars_vertex>
void main() {
  float T = 15.0 + 7.0 * aB.w, f = fract(uT / T + aB.z), fall = min(f / 0.86, 1.0), t = uT + aB.z * 60.0;
  float y = 7.5 * (1.0 - fall) + 0.02, air = smoothstep(0.0, 0.25, y);
  vec3 c = vec3(aB.x + sin(t * 0.9) * 0.45 * air + 0.5 * sin(t * 0.31), y + 0.1 * sin(t * 1.8) * air, aB.y + cos(t * 0.75) * 0.4 * air);
  // (en el aire da vueltas; posada, tumbada)
  float a = t * 1.3 * air + aB.w * 6.0, b = (0.9 * sin(t * 1.8) + 0.5) * air;
  vec3 u = vec3(cos(a), 0.0, sin(a)), v = vec3(-sin(a) * cos(b), sin(b), cos(a) * cos(b));
  float s = 0.075 * smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f);
  vec3 p = c + (u * position.x * 1.5 + v * position.y) * s;
  vU = position.xy + 0.5;
  vTone = aB.w;
  vLit = 0.55 + 0.45 * abs(normalize(cross(u, v)).y);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FALL_FRAG = /* glsl */ `
uniform vec3 uSun;
varying vec2 vU;
varying float vTone;
varying float vLit;
#include <fog_pars_fragment>
void main() {
  float half1 = 0.5 * sin(vU.x * 3.14159) * (1.0 - 0.25 * vU.x), y = abs(vU.y - 0.5);
  if (y > half1) discard;
  vec3 c = mix(vec3(0.2, 0.13, 0.05), vec3(0.15, 0.16, 0.06), vTone) * (0.75 + 0.35 * step(0.5, vU.y));
  gl_FragColor = vec4(c * uSun * 1.5 * vLit * smoothstep(0.0, 0.06, y + 0.03), 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ---------------------------------------------------------------- el bosque

/** Un bosque ya hecho: lo que cambia de una semilla a otra. */
interface Built {
  key: string;
  grp: Group;
  plants: Group;
  map: DataTexture;
  own: (BufferGeometry | InstancedMesh)[];
}

export class Grove {
  readonly root = new Group();
  private readonly mist = mistTexture();
  private litter: Litter | null = null;
  private readonly uT = { value: 0 };
  private readonly uHole = { value: new Vector3(0, 0, 0) };
  private readonly uMoon = { value: new Vector3(MOON.x, MOON.y, MOON.z) };
  private readonly fogC = { value: new Color() };
  private mats: { sky: ShaderMaterial; ground: ShaderMaterial; mist: ShaderMaterial; glow: ShaderMaterial; shaft: ShaderMaterial; fall: ShaderMaterial; caps: Material | null } | null = null;
  private cur: Built | null = null;
  private next: Built | null = null;
  private job: { key: string; seed: number; step: number; L: GroveLayout | null; map: GroveMap | null; b: Built | null } | null = null;
  private warmed = false;
  private liteOn = false;

  constructor() {
    this.root.name = 'bosque-de-noche';
    this.root.visible = false;
  }

  // ---------------------------------------------------------------- hacerlo

  private readonly keyOf = (seed: number, wide: boolean): string => `${seed}:${wide ? 'w' : ''}`;

  /** En el menú, un paso por fotograma: el bosque de la semilla `seed` (`wide`, con el marcador en «Compuertas»). Devuelve si ya está. */
  prepare(seed: number, wide: boolean): boolean {
    const key = this.keyOf(seed, wide);
    if (this.cur?.key === key || this.next?.key === key) return true;
    if (this.job?.key !== key) this.job = { key, seed, step: 0, L: null, map: null, b: null };
    const J = this.job!, P = kitParts('nature');
    if (!P) return false; // (aún cargando sus modelos)
    if (!(this.litter ??= new Litter()).step()) return false;
    this.mats ??= this.makeMats();
    const L = (J.L ??= groveLayout(seed, wide)), b = (J.b ??= { key, grp: new Group(), plants: new Group(), map: null as unknown as DataTexture, own: [] });
    if (!(J.map ??= new GroveMap(L, seed)).step()) return false;
    switch (J.step++) {
      case 0:
        this.addGround(b, seed, J.map.out);
        return false;
      case 1:
        this.addPuts(b, P, L.near, 'near');
        return false;
      case 2:
        this.addPuts(b, P, L.far, 'far');
        return false;
      case 3:
        this.addPuts(b, P, L.low, 'low');
        return false;
      default:
        this.addAir(b, L, seed);
    }
    if (this.next) this.drop(this.next);
    this.next = b;
    this.job = null;
    b.grp.add(b.plants);
    b.grp.visible = false;
    this.root.add(b.grp);
    if (!this.warmed) this.warm(b);
    if (!this.cur) this.take();
    return true;
  }
  /** El que se ve pasa a ser el último hecho (al empezar la ronda, con todo en negro). */
  take(): void {
    if (!this.next) return;
    if (this.cur) this.drop(this.cur);
    this.cur = this.next;
    this.next = null;
    this.cur.grp.visible = true;
    this.cur.plants.visible = !this.liteOn;
    this.mats!.ground.uniforms.uMap.value = this.cur.map;
  }
  /** Lo que haga falta, de una vez (si no dio tiempo en el menú). Devuelve si se puede ver. */
  ensure(seed: number, wide: boolean): boolean {
    if (this.cur) return true;
    for (let i = 0; i < 60 && !this.cur; i++) if (!this.prepare(seed, wide) && !kitParts('nature')) return false;
    return !!this.cur;
  }
  get ready(): boolean {
    return !!this.cur;
  }

  private drop(b: Built): void {
    this.root.remove(b.grp);
    for (const o of b.own) o.dispose();
    b.map.dispose();
  }

  private makeMats(): NonNullable<Grove['mats']> {
    const T = { uT: this.uT, uMist: { value: this.mist } }, L = COMIC.land;
    const fog = (u: Record<string, { value: unknown }>): Record<string, { value: unknown }> => Object.assign(UniformsUtils.clone(UniformsLib.fog), u);
    const add = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false } as const;
    return {
      sky: new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...T, uFogC: this.fogC, uMoon: this.uMoon }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY_FRAG }),
      ground: new ShaderMaterial({ fog: true, toneMapped: false, uniforms: fog({ ...T, uTex: { value: this.litter!.tex }, uMap: { value: null }, uHole: this.uHole, uSun: L.sun, uShade: L.shadow, uGlow: { value: new Color(0.1, 0.62, 0.5) } }), vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG }),
      mist: new ShaderMaterial({ fog: true, toneMapped: false, transparent: true, depthWrite: false, uniforms: fog(T), vertexShader: CARD_VERT, fragmentShader: MIST_FRAG }),
      glow: new ShaderMaterial({ ...add, defines: { CARD_ROUND: '' }, uniforms: { ...T }, vertexShader: CARD_VERT, fragmentShader: GLOW_FRAG }),
      shaft: new ShaderMaterial({ ...add, side: DoubleSide, uniforms: { ...T, uMoon: this.uMoon }, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG }),
      fall: new ShaderMaterial({ fog: true, toneMapped: false, side: DoubleSide, uniforms: fog({ ...T, uSun: L.sun }), vertexShader: FALL_VERT, fragmentShader: FALL_FRAG }),
      caps: null,
    };
  }

  private addGround(b: Built, seed: number, data: Uint8Array): void {
    const G = groveGround(seed), geo = new BufferGeometry(), t = new DataTexture(data, GROVE.map, GROVE.map, RGBAFormat, UnsignedByteType);
    geo.setAttribute('position', new BufferAttribute(G.pos, 3));
    geo.setAttribute('normal', new BufferAttribute(G.nor, 3));
    geo.setAttribute('aRim', new BufferAttribute(G.rim, 1));
    geo.setIndex(new BufferAttribute(G.idx, 1));
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    b.map = t;
    b.own.push(geo);
    const m = noInk(new Mesh(geo, this.mats!.ground));
    m.name = 'suelo-del-bosque';
    b.grp.add(m);
  }

  /** Los modelos del kit: cada pieza, con todas sus copias de una vez; las de pocas copias que no mece el viento, juntas. */
  private addPuts(b: Built, P: Record<string, Part[]>, puts: readonly Put[], how: 'near' | 'far' | 'low'): void {
    const by = new Map<string, Matrix4[]>(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), loose = new Map<Material, Piece[]>();
    for (const u of puts) {
      const m = new Matrix4().compose(p.set(u.x, u.y, u.z), q.setFromAxisAngle(UP, u.ry), s.setScalar(u.s)), l = by.get(u.n);
      if (l) l.push(m);
      else by.set(u.n, [m]);
    }
    const ink = how !== 'far';
    for (const [n, list] of by)
      for (const part of P[n] ?? []) {
        const geo = how === 'far' ? (part.far ?? part.geo) : part.geo, mat = n.startsWith('Mushroom') ? this.capMat(part.mat) : part.mat;
        if (how === 'low' && list.length <= JOIN_MAX && !mat.userData.sway) {
          if (!outN(geo)) continue;
          const L = loose.get(mat) ?? [];
          for (const at of list) L.push({ geo, at });
          loose.set(mat, L);
          continue;
        }
        const im = new InstancedMesh(geo, mat, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.userData.noInk = !ink;
        b.plants.add(im);
        b.own.push(im);
      }
    for (const [mat, L] of loose) {
      const geo = joinPieces(L), o = new Mesh(geo, mat);
      o.frustumCulled = false;
      b.plants.add(o);
      b.own.push(geo);
    }
    comicScan(b.plants, () => false);
  }
  /** Las setas: su material, con una luz tenue por dentro. */
  private capMat(src: Material): Material {
    const M = this.mats!;
    if (M.caps) return M.caps;
    const m = src.clone() as MeshStandardMaterial;
    m.defines = src.defines ? { ...src.defines } : undefined; // (Three no los copia)
    m.emissive = new Color(0x1f8f7c);
    m.emissiveMap = m.map as Texture;
    m.emissiveIntensity = 0.55;
    return (M.caps = m);
  }

  /** La bruma, los rayos de luna, el resplandor de las setas, las hojas que caen y el cielo. */
  private addAir(b: Built, L: GroveLayout, seed: number): void {
    const M = this.mats!, R = rng(911 + seed), quad = new PlaneGeometry(1, 1);
    const many = (n: number, attrs: Record<string, [number, Float32Array]>, mat: Material, order: number): void => {
      const g = new InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      for (const [k, [w, d]] of Object.entries(attrs)) g.setAttribute(k, new InstancedBufferAttribute(d, w));
      g.instanceCount = n;
      const m = noInk(new Mesh(g, mat), order);
      b.plants.add(m);
      b.own.push(g);
    };
    const v = <T>(l: readonly T[], f: (o: T) => number[]): Float32Array => new Float32Array(l.flatMap(f));
    many(L.shafts.length, { aB: [4, v(L.shafts, (s) => [s.x, s.z, s.w, s.ph])] }, M.shaft, 3);
    // (los jirones, del más lejano al más cercano: se pintan uno sobre otro)
    const W = [...L.wisps].sort((p, q) => Math.hypot(q.x, q.z) - Math.hypot(p.x, p.z));
    many(W.length, { aP: [3, v(W, (w) => [w.x, w.y, w.z])], aS: [3, v(W, (w) => [w.w, w.h, w.ph])] }, M.mist, 2);
    many(L.glows.length, { aP: [3, v(L.glows, (g) => [g.x, g.y, g.z])], aS: [3, v(L.glows, (g) => [1.3 * g.s, 1.3 * g.s, R()])] }, M.glow, 3);
    const N = 26, fall = new Float32Array(4 * N);
    for (let i = 0; i < N; i++) {
      const a = R() * TAU, r = 1.3 + 4 * Math.sqrt(R());
      fall.set([Math.sin(a) * r, -Math.cos(a) * r, (i + R()) / N, R()], 4 * i);
    }
    many(N, { aB: [4, fall] }, M.fall, 0);
    const geo = new SphereGeometry(85, 32, 20), sky = noInk(new Mesh(geo, M.sky), -10);
    b.grp.add(sky);
    b.own.push(geo);
  }

  /** Lo suyo, compilado en el menú de uno en uno: con el taichí el bosque se ve ya allí y, colgado, aparece en plena ronda. */
  private warm(b: Built): void {
    this.warmed = true;
    const seen = new Set<Material>();
    b.grp.traverse((o) => {
      const m = o as Mesh, mat = m.material as Material | undefined;
      if (!mat || seen.has(mat) || m.userData.isOutline) return;
      seen.add(mat);
      const im = m as InstancedMesh, c = im.isInstancedMesh ? new InstancedMesh(m.geometry, mat, 1) : new Mesh(m.geometry, mat);
      c.userData.noInk = true;
      warmKeep(c);
    });
  }

  // ---------------------------------------------------------------- cada fotograma

  /** Dónde está el claro (m) y hacia dónde mira (rad). */
  place(x: number, z: number, yaw: number): void {
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
  }
  /** El reloj (s que pasan: 0, en pausa), la bruma de ahora (la de la escena) y la boca del remolino (en la sala, m; `R` 0, cerrada). */
  step(dt: number, fog: Color | null, x = 0, z = 0, R = 0): void {
    this.uT.value = (this.uT.value + dt) % 3600;
    if (fog) fog.getRGB(this.fogC.value, SRGBColorSpace);
    const c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y), dx = x - this.root.position.x, dz = z - this.root.position.z;
    if (R > 0) this.uHole.value.set(dx * c - dz * s, dx * s + dz * c, R);
    else this.uHole.value.z = 0;
  }
  /** Con un menú abierto en las gafas: solo el suelo y el cielo. */
  lite(on: boolean): void {
    if (on === this.liteOn) return;
    this.liteOn = on;
    if (this.cur) this.cur.plants.visible = !on;
  }
}
