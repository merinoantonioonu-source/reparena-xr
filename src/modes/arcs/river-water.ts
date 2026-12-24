/**
 * El agua del río de los abdominales y sus cascadas (pedido del usuario: «las ondulaciones del agua y los efectos deben ser
 * mucho más realistas; ahora mismo es tremendamente pixelado y la ondulación es muy artificial»). Antes era el mar de la costa
 * en una franja: sus rizos salían de un ruido por cuadros que, a un palmo de los ojos (tumbado, el agua queda justo debajo),
 * se veía a cuadros, y sus olas eran senos largos que subían y bajaban a la vez.
 *
 * Ahora, como se hace el agua en los juegos:
 * - **un mapa de relieve** (ruido de Perlin que se repite sin costuras, hecho una vez) con sus versiones pequeñas para lo
 *   lejano (la tarjeta gráfica lo suaviza con la distancia: nada de cuadros ni de parpadeos);
 * - **tres capas que corren con la corriente**, estiradas a lo largo del río (las ondas de un río van con el agua), cada una a
 *   su paso y algo de lado, que se cruzan y nunca se repiten igual;
 * - **el reflejo**: del cielo y, rasante, de los árboles de las orillas (oscuro y verde), más cuanto más de lado se mira
 *   (Fresnel); el **brillo del sol**, fino y uno ancho y suave; **lo hondo**, verde oscuro, y **la orilla**, más clara y
 *   terrosa (poco fondo), con **espuma** donde el agua lame la orilla y alrededor de la balsa (más al remar) y **hebras de
 *   espuma** que bajan con la corriente.
 *
 * Las cascadas, igual: el mismo ruido, estirado hacia abajo y en dos capas que caen a distinto paso, con los bordes deshechos
 * y la espuma al pie. Sin contorno de tinta. Cada fotograma solo cambian sus uniformes (sin crear nada).
 *
 * Con la hora y el tiempo de la oleada: refleja su cielo (`RIVER_SKY`, que pone EnvSystem) y lo ilumina su luz (`COMIC.land`).
 */
import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RGBAFormat, RepeatWrapping, ShaderMaterial, UnsignedByteType, Vector3, Vector4 } from '@iwsdk/core';
import { COMIC } from '../../style/comic.js';
import { BANK, RIVER } from './river-bank.js';

/** El cielo que refleja el río y su bruma (los de siempre, al mediodía; con cada hora, los pone EnvSystem), el brillo del sol o de la
 * luna y la tormenta roja de la fiebre (su niebla y cuánta hay). */
export const RIVER_DAY = { uSky: 0x6f9cc8, uHorizon: 0xb4c8cc, uFog: 0xcfe4ee } as const;
export const RIVER_SKY = {
  uSky: { value: new Color(RIVER_DAY.uSky) },
  uHorizon: { value: new Color(RIVER_DAY.uHorizon) },
  uFog: { value: new Color(RIVER_DAY.uFog) },
  uGlint: { value: new Vector3(1, 0.94, 0.82) },
  uStorm: { value: new Vector4(0, 0, 0, 0) },
};

const N = 256;
/** Lo que se exagera la pendiente al guardarla en el mapa (para no perder detalle en 8 bits). */
export const SLOPE_K = 30;

/** Ruido de Perlin que se repite cada `P` celdas (con su gradiente en cada esquina, de una semilla). */
function perlinTile(P: number, seed: number): (x: number, y: number) => number {
  const g = new Float32Array(P * P * 2);
  let s = seed;
  for (let i = 0; i < P * P; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const a = (s / 4294967296) * Math.PI * 2;
    g[i * 2] = Math.cos(a);
    g[i * 2 + 1] = Math.sin(a);
  }
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (ix: number, iy: number, dx: number, dy: number): number => {
    const k = (((iy % P) + P) % P) * P + (((ix % P) + P) % P);
    return g[k * 2] * dx + g[k * 2 + 1] * dy;
  };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fade(fx), v = fade(fy);
    const a = dot(ix, iy, fx, fy), b = dot(ix + 1, iy, fx - 1, fy), c = dot(ix, iy + 1, fx, fy - 1), d = dot(ix + 1, iy + 1, fx - 1, fy - 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** Un ruido de varias octavas que se repite en el cuadro (0..1 en x e y). */
function fbm(octaves: number[], seed: number): (x: number, y: number) => number {
  const L = octaves.map((P, i) => [perlinTile(P, seed + i * 977), P, 1 / (1 << i)] as const);
  return (x, y) => {
    let h = 0;
    for (const [f, P, a] of L) h += f(x * P, y * P) * a;
    return h;
  };
}

/**
 * El mapa del agua (hecho una vez): en rojo y verde, la pendiente del relieve (de lado y a lo largo); en azul, otro ruido
 * para la espuma. Se repite sin costuras y con sus versiones pequeñas (lo lejano, suavizado).
 */
export function waterTexture(): DataTexture {
  const H = new Float32Array(N * N), height = fbm([4, 8, 16, 32], 3), foam = fbm([6, 12, 24], 101);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = height(i / N, j / N);
  const d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const at = (a: number, b: number): number => H[((b + N) % N) * N + ((a + N) % N)];
      // (la pendiente por unidad del mapa, comprimida a 0..255)
      const sx = ((at(i + 1, j) - at(i - 1, j)) * 0.5 * N) / SLOPE_K, sy = ((at(i, j + 1) - at(i, j - 1)) * 0.5 * N) / SLOPE_K;
      const f = 0.5 + 0.9 * foam(i / N, j / N);
      const k = (j * N + i) * 4;
      d[k] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 0.5 * sx)));
      d[k + 1] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 0.5 * sy)));
      d[k + 2] = Math.round(255 * Math.min(1, Math.max(0, f)));
      d[k + 3] = 255;
    }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

let shared: DataTexture | null = null;
/** El mismo mapa del agua para todas las aguas de la app (el mar, el lago y el río de la cuerda…): se hace una sola vez. */
export function sharedWaterTexture(): DataTexture {
  return (shared ??= waterTexture());
}

/** El trozo de sombreador que comparten las demás aguas (el del río de los abdominales, sin su cauce ni su balsa): la
 * pendiente de una capa del mapa del agua y el rizado de tres capas. `uN`, el mapa; `uT`, el reloj. */
export const WATER_GLSL = /* glsl */ `
uniform sampler2D uN;
vec2 wslope(vec2 p, float sc, vec2 dir, float amp) {
  vec2 t = texture2D(uN, p / sc + dir * uT / sc).rg * 2.0 - 1.0;
  return t * ${SLOPE_K.toFixed(1)} * amp / sc;
}
// tres capas que se cruzan (la larga, la media y los rizos), más lisas a lo lejos
vec2 wslopes(vec2 p, float d, float k) {
  vec2 s = wslope(p, 8.0 * k, vec2(0.45, 0.2), 0.16 * k) + wslope(p, 3.2 * k, vec2(-0.3, 0.55), 0.05 * k) + wslope(p.yx, 1.2 * k, vec2(0.6, -0.35), 0.012 * k).yx;
  return s * mix(1.0, 0.45, smoothstep(8.0, 60.0, d));
}`;

const BANK_GLSL = /* glsl */ `
float bankX(float z, float sd) {
  float a = 6.2831853 * z / ${RIVER.tile.toFixed(1)};
  vec3 P = sd > 0.0 ? vec3(${BANK.ph[0].map((x) => x.toFixed(2)).join(', ')}) : vec3(${BANK.ph[1].map((x) => x.toFixed(2)).join(', ')});
  return ${(RIVER.w / 2).toFixed(2)} + ${BANK.amp[0].toFixed(2)} * sin(${BANK.k[0].toFixed(1)} * a + P.x) + ${BANK.amp[1].toFixed(2)} * sin(${BANK.k[1].toFixed(1)} * a + P.y) + ${BANK.amp[2].toFixed(2)} * sin(${BANK.k[2].toFixed(1)} * a + P.z);
}`;

const VERT = /* glsl */ `
varying vec3 vW;
varying vec2 vR;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vR = vec2(position.x, position.z) + vec2(0.0, modelMatrix[3].z);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uN;
uniform vec2 uO1;
uniform vec2 uO2;
uniform vec2 uO3;
uniform float uScroll;
uniform float uSurge;
uniform vec4 uRaft;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uTrees;
uniform vec3 uFog;
uniform float uDens;
uniform vec3 uSun;
uniform vec3 uGlint;
uniform vec3 uLit;
uniform vec4 uStorm;
varying vec3 vW;
varying vec2 vR;
${BANK_GLSL}
// la pendiente de una capa: el mapa en (x/sx, z/sz), con la altura de sus ondas (m)
vec2 slope(vec2 p, vec2 sc, vec2 off, float amp) {
  vec2 t = texture2D(uN, p / sc + off).rg * 2.0 - 1.0;
  return t * ${SLOPE_K.toFixed(1)} * amp / sc;
}
void main() {
  vec2 p = vR;
  float d = length(cameraPosition - vW);
  // tres capas estiradas a lo largo del río (las ondas van con el agua): la larga, la media y los rizos que cruzan
  vec2 s = slope(p, vec2(3.2, 7.5), uO1, 0.05) + slope(p, vec2(1.15, 2.6), uO2, 0.016) + slope(p.yx, vec2(0.75, 0.42), uO3, 0.0045).yx;
  s *= mix(1.0, 0.45, smoothstep(8.0, 60.0, d));
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  // el reflejo: el cielo y, rasante, los árboles de la orilla (más mirando de lado)
  vec3 sky = mix(uHorizon, uSky, smoothstep(0.02, 0.55, R.y));
  float trees = smoothstep(0.42, 0.05, R.y) * (0.6 + 0.4 * smoothstep(0.1, 0.7, abs(R.x)));
  vec3 refl = mix(sky, uTrees * uLit, trees * 0.9);
  // lo hondo y la orilla (poco fondo): lo que falta para la orilla de este lado
  float e = bankX(p.y - uScroll, sign(p.x + 1e-4)) - abs(p.x);
  vec3 body = mix(uDeep, uShallow, smoothstep(1.8, 0.0, e));
  body *= (0.85 + 2.5 * clamp(dot(s, vec2(0.3, 0.6)), -0.1, 0.25)) * uLit;
  vec3 col = mix(body, refl, fres);
  // el sol: el destello fino y uno ancho y suave
  vec3 H = normalize(uSun + V);
  float nh = max(dot(n, H), 0.0);
  col += uGlint * (pow(nh, 700.0) * 3.5 + pow(nh, 70.0) * 0.12);
  // la espuma: donde lame la orilla, alrededor de la balsa (más al remar) y en hebras que bajan con la corriente
  float fn = texture2D(uN, p / vec2(0.9, 1.7) + uO2).b, fl = texture2D(uN, p / vec2(1.4, 11.0) + uO1).b;
  float edge = smoothstep(0.55, 0.0, e) * smoothstep(0.3, 0.75, fn + 0.25);
  vec2 q = abs(p - uRaft.xy) - uRaft.zw;
  float rd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float raft = smoothstep(0.22 + 0.3 * uSurge, 0.0, rd) * smoothstep(0.0, 0.04, rd) * smoothstep(0.45, 0.8, fn + 0.25 * uSurge);
  float streak = smoothstep(0.78, 0.92, fl) * 0.22 * (1.0 - smoothstep(25.0, 70.0, d));
  col = mix(col, vec3(0.9, 0.94, 0.95) * mix(vec3(1.0), uLit, 0.85), clamp(edge + raft * 0.8 + streak, 0.0, 0.92));
  // la niebla
  float f = 1.0 - exp(-pow(d * uDens, 2.0));
  col = mix(col, uFog, f);
  // (en la tormenta roja, el agua la refleja: oscura, con brasas en lo claro y, a lo lejos, su niebla)
  col = mix(col, mix(vec3(0.03, 0.002, 0.002) + vec3(0.5, 0.05, 0.03) * dot(col, vec3(0.3, 0.5, 0.2)), uStorm.rgb, smoothstep(20.0, 70.0, d)), uStorm.a);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** Las capas: lo que corre cada una respecto a la corriente (×) y de lado (m/s), en el orden de `uO1`, `uO2` y `uO3`. */
const LAYERS: ReadonlyArray<{ sc: readonly [number, number]; flow: number; side: number }> = [
  { sc: [3.2, 7.5], flow: 1, side: 0.04 },
  { sc: [1.15, 2.6], flow: 1.15, side: -0.07 },
  // (la de los rizos va cruzada: su «x» es lo largo del río)
  { sc: [0.75, 0.42], flow: 0.85, side: 0.12 },
];

export class RiverWater {
  readonly mesh: Mesh;
  private readonly mat: ShaderMaterial;
  /** Lo que ha corrido cada capa (para su desplazamiento, sin perder precisión). */
  private readonly run = [0, 0, 0];
  private readonly drift = [0, 0, 0];

  /** De `w` × `d` m, con su centro a `zc` (m) y a la altura del agua; `tex`, el mapa del agua (compartido con las cascadas). */
  constructor(w: number, d: number, zc: number, tex: DataTexture) {
    this.mat = new ShaderMaterial({
      uniforms: {
        uN: { value: tex },
        uO1: { value: [0, 0] },
        uO2: { value: [0, 0] },
        uO3: { value: [0, 0] },
        uScroll: { value: 0 },
        uSurge: { value: 0 },
        uRaft: { value: [0, -0.85, 0.85, 1.6] },
        uDeep: { value: new Color(0x0f3a34) },
        uShallow: { value: new Color(0x4d5a3a) },
        ...RIVER_SKY,
        uLit: COMIC.land.sun,
        uTrees: { value: new Color(0x23402a) },
        uDens: { value: 0.008 },
        uSun: { value: new Vector3(0.3, 0.55, -0.78).normalize() },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      toneMapped: false,
    });
    const g = new PlaneGeometry(w, d, 1, 1);
    g.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(g, this.mat);
    this.mesh.position.set(0, RIVER.water, zc);
    this.mesh.name = 'rio-agua';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
  }

  private readonly base = new Color(0x0f3a34);
  private readonly tmpC = new Color();

  /**
   * Cada fotograma: lo que corre el agua (m/s), el reloj, lo que han corrido las orillas (m, para dónde está cada una), el
   * empujón de la palada (0 a 1), la balsa (centro en x y z, y su medio ancho y medio largo, m) y el color del tramo de la
   * racha (tiñe lo hondo).
   */
  update(v: number, dt: number, scroll: number, surge: number, tint: number): void {
    const U = this.mat.uniforms;
    for (let i = 0; i < 3; i++) {
      const L = LAYERS[i];
      this.run[i] += v * L.flow * dt;
      this.drift[i] += L.side * dt;
      const o = U[`uO${i + 1}`].value as number[];
      // (la de los rizos va cruzada: su eje del mapa x es lo largo del río)
      if (i === 2) {
        o[0] = -((this.run[i] / L.sc[0]) % 1);
        o[1] = -((this.drift[i] / L.sc[1]) % 1);
      } else {
        o[0] = -((this.drift[i] / L.sc[0]) % 1);
        o[1] = -((this.run[i] / L.sc[1]) % 1);
      }
    }
    U.uScroll.value = scroll;
    U.uSurge.value = surge;
    (U.uDeep.value as Color).copy(this.base).lerp(this.tmpC.setHex(tint), 0.15);
  }

  /** Dónde está la balsa (centro, medio ancho y medio largo, m). */
  raft(x: number, z: number, hw: number, hl: number): void {
    const r = this.mat.uniforms.uRaft.value as number[];
    r[0] = x;
    r[1] = z;
    r[2] = hw;
    r[3] = hl;
  }
}

const FALL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec2 vL;
void main() {
  vUv = uv;
  vL = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FALL_FRAG = /* glsl */ `
uniform sampler2D uN;
uniform float uT;
uniform vec3 uLit;
uniform vec2 uK;
varying vec2 vUv;
varying vec2 vL;
void main() {
  // dos capas que caen a distinto paso, estiradas hacia abajo (las hebras de agua; uK, lo gordas y largas que son)
  vec2 q = vL / uK;
  float a = texture2D(uN, vec2(q.x / 0.7, q.y / 3.2 + uT * 0.55)).b;
  float b = texture2D(uN, vec2(q.x / 0.28 + 0.37, q.y / 1.3 + uT * 1.25)).b;
  float streak = smoothstep(0.42, 0.85, a * 0.6 + b * 0.55);
  // los bordes, deshechos; abajo, la espuma que salta
  float ed = smoothstep(0.0, 0.14 + 0.08 * b, vUv.x) * smoothstep(1.0, 0.86 - 0.08 * a, vUv.x);
  float foot = smoothstep(0.22, 0.0, vUv.y) * (0.6 + 0.4 * b);
  vec3 col = mix(vec3(0.55, 0.72, 0.78), vec3(0.97, 0.99, 1.0), clamp(streak + foot, 0.0, 1.0)) * mix(vec3(1.0), uLit, 0.8); // (con la luz de la hora)
  float alpha = (0.42 + 0.48 * streak + 0.4 * foot) * ed * smoothstep(1.0, 0.95, vUv.y);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  #include <colorspace_fragment>
}`;

/** El material de las cascadas (uno, compartido: lo que corre es su reloj, `uT`). `kx`, `ky`: las hebras, más gordas y más largas (las
 * cascadas altas, que se ven de lejos). */
export function fallMaterial(tex: DataTexture, kx = 1, ky = 1): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uN: { value: tex }, uT: { value: 0 }, uLit: COMIC.land.sun, uK: { value: [kx, ky] } },
    vertexShader: FALL_VERT,
    fragmentShader: FALL_FRAG,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
}
