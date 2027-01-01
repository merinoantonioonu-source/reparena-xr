/**
 * La piel de los enemigos (pedido del usuario: «dieras más realismo a los enemigos… ahora parecen todos muñecos articulados muy
 * simples»). Los modelos esculpidos (tests/enemigos-glb.mjs) traen en cada vértice lo que hace falta para que parezcan carne y no
 * plástico —`_hide`: cuánto se hunde (la sombra de los huecos), si sobresale, si es fino y de qué es (piel, cuerno, boca, tela, metal,
 * ojo…)— y aquí se dibuja: el relieve de los poros, las escamas o el pelo (una sola textura para todos, pegada al cuerpo en su postura de
 * reposo: no se estira ni patina al moverse), el brillo húmedo, la luz del cielo por arriba y del suelo por abajo, la sangre que se
 * transparenta en las orejas y los ojos, con su iris y su pupila, que miran hacia donde se les diga y arden cuando se enfurecen.
 *
 * Se pone sola: el material de un modelo esculpido se llama `piel:<especie>` y el cómic (src/style/comic.ts), al prepararlo, llama a
 * `hideInto`. Todos comparten el mismo programa y cada especie, un material: lo que cambia de un enemigo a otro y de un momento a otro
 * (furia, heridas, mirada, la última quemadura) lo lee de un hueso de más de su esqueleto, que escribe src/style/flesh.ts: así no hay
 * que copiar materiales al sacar a cada uno.
 */
import { Vector4 } from 'three';
import type { IUniform, Material, MeshStandardMaterial, Texture } from 'three';

/** De qué es cada cosa (el mismo reparto que tests/enemigos/malla.mjs). */
export const HIDE_TYPE = { skin: 0, hard: 1, wet: 2, cloth: 3, metal: 4, eye: 5, hair: 6, glow: 7 } as const;

export interface HideLook {
  /** Cuánto de cada dibujo lleva su piel (poros, placas, fibras) y lo hondo que es (m). */
  mix: [number, number, number, number];
  /** Repeticiones por metro, brillo (0 mate, 1 mojado), lo cerrado del brillo y lo que se transparenta. */
  feel: [number, number, number, number];
  /** Metros por unidad del modelo (su tamaño en el juego). */
  k: number;
  /** El color de lo que se transparenta (la sangre). */
  blood: [number, number, number];
  /** El iris y su pupila (0 redonda, 1 de reptil, 2 tumbada, de cabra) y el blanco del ojo. */
  iris: [number, number, number, number];
  white: [number, number, number];
  /** Su modelo mira hacia −z (los que usan las animaciones de la biblioteca): su mirada y su peso, al revés (src/style/flesh.ts). */
  back?: boolean;
  /** Escamas en filas que se tapan como tejas, dibujadas por sus coordenadas de textura (el dragón oriental): el color de su filo y cuánto. */
  carp?: [number, number, number, number];
  /** Es una máquina: su metal es chapa pintada (lo gastada que está, de 0 a 1), no respira ni parpadea y mira a golpes de motor. */
  machine?: number;
}
const RED: HideLook['blood'] = [0.9, 0.16, 0.08], GREEN: HideLook['blood'] = [0.45, 0.62, 0.1], VIOLET: HideLook['blood'] = [0.75, 0.12, 0.6];
const L = (mix: HideLook['mix'], feel: HideLook['feel'], k: number, blood: HideLook['blood'], iris: HideLook['iris'], white: HideLook['white'] = [0.62, 0.5, 0.3]): HideLook => ({ mix, feel, k, blood, iris, white });
/** La piel de cada especie. */
export const HIDES: Record<string, HideLook> = {
  demon: L([0.55, 0.45, 0, 0.0028], [3.4, 0.5, 34, 0.7], 0.71, RED, [1.0, 0.42, 0.02, 1], [0.5, 0.2, 0.06]),
  greendemon: L([0.7, 0.3, 0, 0.0026], [3.2, 0.6, 34, 0.6], 0.71, GREEN, [1.0, 0.78, 0.05, 1], [0.55, 0.5, 0.2]),
  cyclops: L([0.62, 0.38, 0, 0.003], [2.7, 0.3, 20, 0.5], 0.75, RED, [0.85, 0.6, 0.12, 0], [0.75, 0.62, 0.5]),
  yeti: L([0.6, 0.4, 0, 0.003], [3, 0.4, 30, 0.4], 0.78, RED, [0.5, 0.9, 1.0, 0], [0.4, 0.5, 0.6]),
  skull: L([0.8, 0.12, 0.08, 0.0022], [2.2, 0.22, 26, 0.12], 0.65, RED, [1.0, 0.36, 0.05, 3], [0.03, 0.004, 0.002]),
  alien: L([0.75, 0.25, 0, 0.0016], [3.6, 1, 70, 0.9], 0.58, VIOLET, [0.4, 1.0, 0.35, 1], [0.05, 0.12, 0.06]),
  alien_tall: L([0.8, 0.2, 0, 0.0016], [3.4, 1, 80, 0.9], 0.64, VIOLET, [1.0, 0.25, 0.7, 1], [0.1, 0.03, 0.12]),
  bat: L([0.85, 0.15, 0, 0.002], [5, 0.35, 34, 1.3], 0.26, RED, [1.0, 0.25, 0.05, 0], [0.3, 0.05, 0.03]),
  bee: L([0.5, 0.5, 0, 0.0016], [5, 0.7, 60, 1.2], 0.26, GREEN, [0.9, 0.3, 0.05, 0], [0.1, 0.03, 0.02]),
  crab: L([0.2, 0.8, 0, 0.003], [3.2, 0.75, 46, 0.2], 0.3, GREEN, [1.0, 0.7, 0.05, 2], [0.45, 0.3, 0.1]),
  cthulhu: L([0.75, 0.25, 0, 0.0018], [3.6, 1.1, 80, 0.9], 0.4, GREEN, [1.0, 0.62, 0.0, 2], [0.4, 0.42, 0.15]),
  mushroom: L([0.55, 0.05, 0.4, 0.0026], [3, 0.35, 22, 0.8], 0.3, GREEN, [0.9, 0.85, 0.2, 0], [0.4, 0.35, 0.2]),
  yellowdragon: L([0.15, 0.85, 0, 0.0032], [2.6, 0.62, 40, 0.5], 0.4, RED, [1.0, 0.5, 0.0, 1], [0.5, 0.3, 0.08]),
  // los que ya eran personajes enteros, vestidos (tests/enemigos/vestir.mjs)
  zgreen: L([0.8, 0.12, 0.08, 0.0018], [5.2, 0.55, 30, 0.8], 1.2, GREEN, [0.95, 0.75, 0.2, 0], [0.62, 0.55, 0.3]),
  zchubby: L([0.8, 0.12, 0.08, 0.002], [4.6, 0.6, 34, 0.7], 1.1, VIOLET, [1.0, 0.4, 0.08, 0], [0.62, 0.42, 0.36]),
  zombie: L([0.85, 0.08, 0.07, 0.0012], [7.5, 0.34, 28, 0.6], 0.27, GREEN, [0.75, 0.85, 0.8, 0], [0.6, 0.6, 0.45]),
  raptor: L([0.12, 0.88, 0, 0.0034], [3.4, 0.5, 36, 0.35], 0.3, RED, [1.0, 0.62, 0.04, 1], [0.4, 0.22, 0.05]),
  captain: L([0.9, 0.05, 0.05, 0.0008], [9, 0.3, 26, 0.8], 1, RED, [0.35, 0.75, 0.9, 0], [0.7, 0.62, 0.55]),
  skeleton: L([0.8, 0.1, 0.1, 0.0014], [5, 0.2, 26, 0.12], 1, RED, [0.2, 0.9, 1.0, 3], [0.004, 0.02, 0.03]),
  sharky: L([0.7, 0.3, 0, 0.001], [6, 1.1, 60, 0.4], 1, RED, [0.95, 0.75, 0.1, 1], [0.05, 0.05, 0.05]),
  mako: L([0.7, 0.3, 0, 0.001], [6, 1.1, 60, 0.4], 1, RED, [0.95, 0.55, 0.1, 1], [0.05, 0.05, 0.05]),
  skelminion: L([0.8, 0.1, 0.1, 0.0014], [4.6, 0.2, 26, 0.12], 0.708, RED, [0.35, 0.75, 1.0, 3], [0.004, 0.01, 0.03]),
  skelwarrior: L([0.8, 0.1, 0.1, 0.0014], [4.6, 0.2, 26, 0.12], 0.77, RED, [1.0, 0.3, 0.1, 3], [0.03, 0.004, 0.002]),
  skelmage: L([0.8, 0.1, 0.1, 0.0014], [4.6, 0.2, 26, 0.12], 0.75, RED, [0.7, 0.35, 1.0, 3], [0.02, 0.004, 0.03]),
  // el dragón oriental (tests/enemigos/oriental.mjs): verde jade y, el jefe, rojo y oro
  oriental: { ...L([0.5, 0.35, 0.15, 0.022], [1.6, 0.6, 24, 0.35], 1.6, RED, [1.0, 0.72, 0.05, 1], [0.5, 0.2, 0.05]), carp: [0.7, 0.85, 0.22, 1] },
  orientalrojo: { ...L([0.5, 0.35, 0.15, 0.04], [0.9, 0.6, 24, 0.35], 3, RED, [1.0, 0.85, 0.12, 1], [0.5, 0.2, 0.05]), carp: [1.5, 0.8, 0.16, 1] },
  imp: { ...L([0.7, 0.3, 0, 0.001], [7, 0.5, 34, 0.7], 1, RED, [1.0, 0.7, 0.1, 1], [0.4, 0.2, 0.05]), back: true },
  puglin: { ...L([0.75, 0.25, 0, 0.0014], [6, 0.45, 30, 0.7], 1.15, RED, [1.0, 0.45, 0.05, 0], [0.4, 0.2, 0.1]), back: true },
  // los robots (tests/enemigos/robots.mjs): chapa pintada, con lo gastada que está
  segador: { ...L([1, 0, 0, 0.001], [3.1, 0.5, 40, 0], 1, RED, [1, 0.2, 0.05, 3]), machine: 0.72 },
  destructor: { ...L([1, 0, 0, 0.001], [2.7, 0.5, 40, 0], 1, RED, [1, 0.2, 0.05, 3]), machine: 0.62 },
  coloso: { ...L([1, 0, 0, 0.001], [2.5, 0.5, 40, 0], 1, RED, [1, 0.2, 0.05, 3]), machine: 0.55 },
  // las armas que lanzan en Arcos (tests/enemigos/armas.mjs): acero, latón y hierro viejo; el puño, de cuero
  arma: { ...L([0.45, 0.3, 0.25, 0.0016], [5.5, 0.3, 26, 0], 1, RED, [1, 0.2, 0.05, 3]), machine: 0.34 },
};

/** La textura de la piel (la pone src/style/flesh-system.ts cuando el catálogo la ha cargado). */
export const HIDE_TEX: IUniform<Texture | null> = { value: null };

// (el estado, en las cuatro columnas del hueso `estado`: el ánimo —furia, heridas, quemándose, muerto—, la mirada —x, y, lo que brillan los
// ojos y su número— y la última quemadura —dónde, en el cuerpo en reposo—)
const VERT_HEAD = /* glsl */ `
attribute vec4 _hide;
uniform float uHideS;
uniform int uHideN;
varying vec4 vHd;
varying vec3 vHp;
varying vec3 vHn;
flat varying vec4 vMood;
flat varying vec4 vLook;
flat varying vec4 vScar;
`;
const VERT = /* glsl */ `
  vHd = _hide;
  vHp = position * uHideS;
  vHn = normal;
  vMood = vec4(0.0);
  vLook = vec4(0.0, 0.0, 0.35, 0.5);
  vScar = vec4(0.0);
  #ifdef USE_SKINNING
  if (uHideN > 0) {
    int hS = textureSize(boneTexture, 0).x, hB = uHideN * 4;
    vMood = texelFetch(boneTexture, ivec2(hB % hS, hB / hS), 0);
    vLook = texelFetch(boneTexture, ivec2((hB + 1) % hS, (hB + 1) / hS), 0);
    vScar = texelFetch(boneTexture, ivec2((hB + 2) % hS, (hB + 2) / hS), 0);
    vScar.xyz *= uHideS;
  }
  #endif
`;
const FRAG_HEAD = /* glsl */ `
uniform sampler2D uHideT;
uniform float uHideS;
uniform vec4 uHideA;
uniform vec4 uHideB;
uniform vec3 uHideC;
uniform vec4 uHideI;
uniform vec3 uHideW;
uniform vec4 uHideE;
varying vec4 vHd;
varying vec3 vHp;
varying vec3 vHn;
flat varying vec4 vMood;
flat varying vec4 vLook;
flat varying vec4 vScar;
`;
// (tras el color de la textura y el tinte: el dibujo de la piel —su altura, hH—, lo que brilla y, si es un ojo, el ojo)
const FRAG_COLOR = /* glsl */ `
  int hT = int(vHd.w * 7.97 + 0.5);
  float hH = 0.5, hAmp = 0.0, hGloss = 0.0, hPow = 24.0, hSss = 0.0, hMet = 0.0;
  vec3 hGlow = vec3(0.0);
  vec2 hQ = vMapUv * vec2(64.0, 256.0), hQw = fwidth(hQ);
  {
    vec3 hW = vHn * vHn;
    hW *= hW;
    hW /= hW.x + hW.y + hW.z + 1e-5;
    vec3 hU = vHp * uHideB.x;
    vec3 h3 = texture2D(uHideT, hU.zy).rgb * hW.x + texture2D(uHideT, hU.xz + 0.37).rgb * hW.y + texture2D(uHideT, hU.xy + 0.71).rgb * hW.z;
    float hBig = texture2D(uHideT, hU.xy * 0.21 + hU.zz * 0.13 + vLook.w).r;
    diffuseColor.rgb *= 2.5 * (0.93 + 0.14 * vec3(fract(vLook.w * 7.1), fract(vLook.w * 13.7), fract(vLook.w * 23.3)));
    if (hT == 5) {
      // el ojo: el blanco con sus venas, el iris con sus fibras y la pupila, que se cierra al enfurecerse
      vec2 e = (vMapUv - 0.5) * 3.2, g = e - vLook.xy;
      float r = length(g), a = atan(g.y, g.x) * 0.95493, fib = texture2D(uHideT, vec2(a, r * 0.55)).b, vein = texture2D(uHideT, e * 0.5 + 0.3).r;
      vec2 q = uHideI.w > 1.5 ? g.yx : g;
      float pr = uHideI.w > 0.5 ? length(vec2(q.x * mix(2.9, 5.2, vMood.x), q.y * 0.82)) : r * mix(1.0, 1.5, vMood.x);
      float ir = smoothstep(0.56, 0.5, r), pu = uHideI.w > 2.5 ? 0.0 : smoothstep(0.34, 0.27, pr); // (3: sin pupila, un ascua)
      vec3 white = uHideW * (0.5 + 0.7 * smoothstep(0.05, 0.5, vein)) * mix(1.1, 0.4, smoothstep(0.45, 1.1, length(e)));
      vec3 iris = uHideI.rgb * (0.35 + 1.15 * fib) * mix(1.35, 0.3, smoothstep(0.22, 0.54, r));
      diffuseColor.rgb = mix(mix(white, iris, ir), vec3(0.004), pu);
      hGlow = uHideI.rgb * uHideI.rgb * (ir * (1.0 - pu) * (0.2 + 1.1 * fib * fib) * smoothstep(0.62, 0.2, r) * (vLook.z + 1.5 * vMood.x) + 0.12 * vMood.x * (1.0 - pu));
      hGloss = 1.6;
      hPow = 240.0;
    } else {
      if (hT == 0) {
        hH = dot(h3, uHideA.rgb);
        hAmp = uHideA.a;
        hGloss = uHideB.y * (0.35 + 1.3 * hBig * hBig) * smoothstep(0.3, 0.95, hH);
        hPow = uHideB.z;
        hSss = uHideB.w;
        if (uHideE.a > 0.0) {
          // (escamas en filas, como tejas: cada una tapa el arranque de las de detrás; en la barriga, placas de lado a lado)
          // (lo que no lleva escamas —el morro, los párpados, los dedos— tiene ahí un solo punto)
          float hFar = uHideE.a * smoothstep(0.8, 0.3, max(hQw.x, hQw.y)) * step(1e-5, hQw.x + hQw.y), hS, hR = 0.0, hDk = 1.0, hRow = floor(hQ.y) - 1.0, hCol = 0.0;
          if (vMapUv.x > 0.45) {
            float f = fract(hQ.y);
            hRow += 1.0;
            hS = 0.2 + 0.7 * smoothstep(0.0, 0.85, f);
            hDk = smoothstep(-0.05, 0.22, f) * mix(1.0, 0.72, smoothstep(0.9, 1.0, f));
          } else {
            float y = (hQ.y - hRow) / 1.9, cx = hQ.x + 0.5 * mod(hRow, 2.0), dx = fract(cx) - 0.5, e = length(vec2(dx * 2.0, (y - 0.35) / 0.65));
            if (e > 1.0) {
              hDk = smoothstep(0.95, 1.35, e);
              hRow += 1.0;
              y = (hQ.y - hRow) / 1.9;
              cx = hQ.x + 0.5 * mod(hRow, 2.0);
              dx = fract(cx) - 0.5;
              e = length(vec2(dx * 2.0, max(0.0, y - 0.35) / 0.65));
            }
            hCol = floor(cx);
            hS = (0.22 + 0.62 * y + 0.16 * exp(-64.0 * dx * dx)) * smoothstep(1.02, 0.88, e);
            hR = smoothstep(0.6, 0.86, e) * smoothstep(0.3, 0.5, y);
          }
          float hOne = fract(sin(dot(vec2(hCol, hRow), vec2(12.99, 78.23))) * 4375.85);
          hH = mix(hH, 0.92 * hS + 0.08 * h3.r, hFar);
          hAmp *= mix(0.16, 1.0, hFar);
          diffuseColor.rgb *= mix(0.92, (0.35 + 0.65 * hDk) * (0.82 + 0.36 * hOne), hFar);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHideE.rgb * (0.18 + 1.1 * dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), mix(0.14, 0.62 * hR, hFar));
        }
      } else if (hT == 1) {
        // (los cuernos: sus anillos de crecer, más juntos hacia la punta)
        float ring = vHd.z > 0.06 ? 0.5 + 0.5 * sin((vHd.z * 0.55 + vHd.z * vHd.z * 0.45) * 46.0 + 2.4 * hBig) : 0.5;
        hH = 0.4 * h3.b + 0.25 * h3.r + 0.35 * ring;
        diffuseColor.rgb *= 0.62 + 0.76 * ring * step(0.06, vHd.z) + 0.38 * step(vHd.z, 0.06);
        hAmp = vHd.z > 0.06 ? 0.0045 : 0.0012;
        hGloss = 0.55;
        hPow = 52.0;
        hSss = 0.12;
      } else if (hT == 2) {
        hH = 0.8 * h3.r + 0.2 * h3.g;
        hAmp = 0.002;
        hGloss = 1.35 * smoothstep(0.01, 0.12, max(diffuseColor.r, diffuseColor.b)) * vHd.x; // (la garganta no brilla)
        hPow = 90.0;
        hSss = 0.6;
      } else if (hT == 3) {
        vec3 c = sin(vHp * 520.0);
        hH = 0.35 * h3.r + 0.4 * h3.b + 0.25 * (0.5 + 0.5 * mix(c.x * c.y, c.z * c.y, step(hW.z, hW.x)));
        hAmp = 0.0022;
        hGloss = 0.04;
      } else if (hT == 4 && uHideE.a < 0.0) {
        // la chapa de los robots (de qué metal es, en vHd.z: 0 acero, 1 hierro, 2 cromo, 3 aviso, 4 pintura; y a cuánto está del canto
        // de su chapa, en las coordenadas de textura: tests/enemigos/chapa.mjs)
        int hK = int(vHd.z * 4.0 + 0.5);
        vec2 hP = fract(vMapUv) - 0.004, hZ = floor(vMapUv) * 0.01, hEd = min(hP, hZ - hP);
        float hD = max(0.0, min(hZ.x > 0.985 ? 1.0 : hEd.x, hZ.y > 0.985 ? 1.0 : hEd.y)), hWear = -uHideE.a + 0.5 * vMood.y;
        float hDrip = texture2D(uHideT, vec2((hU.x + hU.z) * 0.8, hU.y * 0.13) + 0.27).b;
        // (dos juegos de rayones cruzados: manchas y arañazos, sin el dibujo de escamas de la piel)
        float hN1 = texture2D(uHideT, (hU.xy + hU.zz) * 0.83 + 0.11).b, hN2 = texture2D(uHideT, (hU.yz - hU.xx) * 1.37 + 0.43).b, hN = 0.5 * (hN1 + hN2), hFn = 0.5 * (h3.b + texture2D(uHideT, (hU.zx + hU.yy) * 3.1).b);
        vec3 hSteel = vec3(0.4, 0.41, 0.44) * (0.55 + 0.6 * h3.b), hRust = mix(vec3(0.1, 0.027, 0.008), vec3(0.3, 0.095, 0.022), hFn * hN1 * 1.6);
        float hGr = smoothstep(0.7, 0.22, vHd.x), hRv = 0.0, hRo = 0.0;
        if (hZ.x > 0.125 && hZ.x < 0.985 && hZ.y > 0.125 && hZ.y < 0.97 && hK != 2) {
          // (los remaches, en fila a dos dedos del canto)
          vec2 hS = hZ - 0.036, hC = max(floor(hS / 0.062), 1.0), hG = hS / hC, hQ1 = clamp(floor((hP - 0.018) / hG + 0.5), vec2(0.0), hC) * hG + 0.018, hQ2 = mix(vec2(0.018), hZ - 0.018, step(hZ * 0.5, hP));
          float r = min(length(vec2(hP.x - hQ1.x, hP.y - hQ2.y)), length(vec2(hP.x - hQ2.x, hP.y - hQ1.y)));
          hRv = smoothstep(0.0075, 0.0025, r);
          hRo = smoothstep(0.0125, 0.0075, r) * smoothstep(0.005, 0.0075, r);
        }
        hAmp = 0.0016;
        if (hK >= 3) {
          vec3 paint = diffuseColor.rgb;
          if (hK == 3) paint = mix(paint, vec3(0.012), smoothstep(-0.12, 0.12, sin((vHp.x + vHp.y + vHp.z) * 78.0)));
          // (por dónde ha saltado: los cantos, los remaches y manchas sueltas; alrededor, el óxido que se la come)
          float e = exp(-hD * 105.0) * (0.45 + 0.9 * hBig) + 0.45 * hRv, s = 0.6 * e + 0.62 * hN + 0.3 * hFn + 0.3 * hBig + 0.6 * (hWear - 0.6) - 0.42;
          float bare = smoothstep(0.46, 0.52, s), rim = smoothstep(0.36, 0.46, s) * (1.0 - bare), run = smoothstep(0.55, 0.85, hDrip) * smoothstep(0.3, 0.75, hBig) * (0.35 + 0.65 * hGr);
          paint *= (0.74 + 0.3 * h3.r + 0.14 * hN1) * mix(0.72, 1.06, smoothstep(0.1, 0.8, hBig));
          paint = mix(paint, hRust, clamp(0.85 * rim + 0.6 * run, 0.0, 1.0));
          diffuseColor.rgb = mix(paint, mix(hSteel, hRust, smoothstep(0.55, 0.25, hN2) * 0.8), bare);
          hH = 0.92 - 0.5 * bare - 0.12 * rim;
          hGloss = mix(0.55 - 0.35 * run, 0.7, bare);
          hPow = mix(56.0, 36.0, bare);
          hMet = mix(0.1, 0.42, bare) * (1.0 - 0.7 * run);
        } else if (hK == 1) {
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.6 * h3.r), hSteel * 0.7, 0.75 * exp(-hD * 160.0) * smoothstep(0.3, 0.6, hN2));
          diffuseColor.rgb = mix(diffuseColor.rgb, hRust * 0.55, smoothstep(0.5, 0.85, hDrip * 0.6 + hBig * 0.5) * 0.6);
          hH = 0.6 + 0.35 * h3.r;
          hGloss = 0.42;
          hPow = 18.0;
          hMet = 0.16;
        } else {
          float ru = hK == 2 ? 0.0 : smoothstep(0.6, 0.84, 0.42 * hBig + 0.5 * hN + 0.22 * hFn + 0.3 * hGr + 0.35 * (hWear - 0.6));
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.62 + 0.62 * h3.b) + 0.1 * exp(-hD * 140.0), hRust, 0.8 * ru);
          hH = 0.95 - 0.3 * smoothstep(0.62, 0.85, h3.b) - 0.25 * ru * h3.r;
          hGloss = hK == 2 ? 1.7 : 1.0 - 0.8 * ru;
          hPow = hK == 2 ? 150.0 : 40.0;
          hMet = (hK == 2 ? 0.92 : 0.6) * (1.0 - 0.85 * ru);
        }
        // (la grasa y el polvo, en los huecos y alrededor de cada remache)
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.014, 0.011), clamp(0.72 * hGr * (0.5 + 0.7 * hBig) + 0.55 * hRo, 0.0, 0.85));
        hH += 0.35 * hRv - 0.12 * hRo;
        hMet *= 1.0 - 0.75 * hGr;
      } else if (hT == 4) {
        hH = 1.0 - 0.7 * smoothstep(0.62, 0.8, h3.b) - 0.3 * smoothstep(0.35, 0.1, h3.r) * hBig;
        hAmp = 0.0006;
        hGloss = 1.1;
        hPow = 44.0;
      } else if (hT == 6) {
        hH = h3.b;
        hAmp = 0.005;
        hGloss = 0.14 * smoothstep(0.35, 0.9, hH);
        hPow = 18.0;
      } else {
        hGlow = diffuseColor.rgb * (vMood.w > 0.5 ? 0.012 : 0.6 + 0.6 * vLook.z + 0.5 * vMood.x); // (muerto, se apaga)
        diffuseColor.rgb = vec3(0.01);
      }
      diffuseColor.rgb *= mix(1.0, 0.5 + 0.86 * hH, hT == 1 || hT == 4 ? 0.6 : 0.9) * (0.86 + 0.28 * hBig);
      // herida: la carne quemada por los rayos, negra y agrietada, con las grietas al rojo recién hechas
      // (y el último, un boquete de verdad donde dio: carbón en el centro y el borde levantado, en brasas hasta que se enfría)
      float hNo = texture2D(uHideT, hU.yx * 0.33 + 0.19).g, hurt = smoothstep(0.0, 0.16, vMood.y * 0.92 - hNo * 0.55 - 0.3 * (1.0 - vHd.y) + 0.02);
      float sR = 0.075 + 0.075 * uHideS, sD = distance(vHp, vScar.xyz) / sR + (hNo - 0.45) * 0.7, pit = vScar.w * smoothstep(1.05, 0.7, sD);
      hurt = max(hurt, pit);
      hH = mix(hH, 0.1 + 0.8 * h3.g, pit);
      hAmp = mix(hAmp, 0.006, pit);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.2, 0.15, 0.14), hurt * 0.85);
      hGlow += vec3(1.0, 0.24, 0.03) * vMood.z * (hT == 1 ? 0.25 : 1.0) * (smoothstep(0.3, 0.05, h3.g) * (0.05 + 0.8 * hurt) + 1.5 * vScar.w * smoothstep(1.2, 0.95, sD) * smoothstep(0.6, 0.92, sD));
      hGloss *= 1.0 - 0.6 * hurt;
    }
    #ifndef OPAQUE
      // (muerto, no se vuelve transparente: se deshace en pavesas, con el borde al rojo)
      float hE = diffuseColor.a * 1.12 - (0.62 * hBig + 0.38 * h3.g);
      if (hE < 0.0) discard;
      hGlow += vec3(1.0, 0.36, 0.06) * smoothstep(0.1, 0.0, hE) * smoothstep(0.99, 0.9, diffuseColor.a) * 1.6;
      diffuseColor.a = 1.0;
    #endif
  }
`;
// (tras la normal: el relieve, con la inclinación de esa altura en la pantalla)
const FRAG_BUMP = /* glsl */ `
  #ifdef HIDE_K
    hAmp *= HIDE_K; // (una copia más pequeña que su modelo: el relieve encoge con ella, o brilla como si tuviera arenilla)
    hGloss *= 0.6;
  #endif
  if (hT != 5) {
    vec3 hX = dFdx(-vViewPosition), hY = dFdy(-vViewPosition), r1 = cross(hY, normal), r2 = cross(normal, hX);
    float hD = dot(hX, r1);
    vec2 hG = clamp(vec2(dFdx(hH), dFdy(hH)) * hAmp, -0.01, 0.01);
    normal = normalize(abs(hD) * normal - sign(hD) * (hG.x * r1 + hG.y * r2) + 1e-9);
  }
  if (hT == 7) hGlow = hGlow * (0.5 + 0.6 * hH) + length(hGlow) * vec3(0.2, 0.13, 0.06) * pow(clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 6.0); // (una luz: el corazón, casi blanco)
  totalEmissiveRadiance += hGlow;
`;
/** La luz de una piel (la parte de `COMIC_LIGHT` de los modelos esculpidos): el sol con el corte blando del cómic, y la sombra, con el
 * cielo por arriba, el suelo por abajo y los huecos de verdad oscuros. */
export const HIDE_LIGHT = /* glsl */ `
	vec3 hV = normalize( vViewPosition ), hUp = viewMatrix[ 1 ].xyz;
	float hAo = vHd.x, hNv = clamp( dot( normal, hV ), 0.0, 1.0 ), hSky = 0.5 + 0.5 * dot( normal, hUp ), hSun = smoothstep( 0.12, 0.62, hAo );
	cLit = smoothstep( -0.2, 0.4, cD ) * mix( 0.3, 1.0, hSun );
	vec3 hAmb = uComicShadow * mix( vec3( 0.9, 0.74, 0.62 ), vec3( 0.98, 1.02, 1.08 ), hSky ) * mix( 0.3, 1.04, hAo );
	cCol = cBase * mix( hAmb, uComicSun, cLit ) * mix( 0.66, 1.06, smoothstep( 0.3, 0.56, vHd.y ) );
	cCol += cBase * uHideC * uComicSun * hSss * hSun * ( 0.55 * smoothstep( -0.5, 0.0, cD ) * smoothstep( 0.55, 0.0, cD ) + ( hT == 1 ? 0.0 : 1.5 ) * ( 1.0 - vHd.z ) * ( 1.0 - vHd.z ) * clamp( 0.25 - cD, 0.0, 1.0 ) );
	vec3 hHv = normalize( cL + hV );
	float hSp = pow( clamp( dot( normal, hHv ), 0.0, 1.0 ), hPow ) * ( 0.2 + 0.8 * cLit ) * hSun, hFr = pow( 1.0 - hNv, 4.0 ) * ( 0.35 + 0.65 * hSky ) * hAo;
	vec3 hTone = hT == 4 ? cBase * 1.7 + 0.15 : vec3( 1.0 );
	cCol += hGloss * ( uComicSun * hTone * hSp * 0.8 + ( uComicShadow * 0.3 + uComicSun * 0.16 ) * hTone * hFr );
	if ( hMet > 0.0 ) {
		// (el metal es lo que refleja: el cielo claro por arriba, la raya del horizonte y el suelo oscuro)
		float hRy = dot( reflect( - hV, normal ), hUp );
		vec3 hEnv = mix( uComicShadow * vec3( 0.34, 0.27, 0.21 ), mix( uComicSun * vec3( 1.12, 1.06, 0.98 ), uComicShadow * vec3( 0.8, 0.92, 1.08 ), smoothstep( 0.05, 0.75, hRy ) ), smoothstep( -0.14, 0.05, hRy ) );
		cCol = mix( cCol, ( cBase * 1.75 + 0.03 ) * hEnv * mix( 0.45, 1.0, hAo ), hMet ) + hMet * uComicSun * ( cBase + 0.2 ) * hSp * hGloss * 0.6;
	}
	if ( hT == 5 ) cCol += vec3( 0.75 ) * smoothstep( 0.985, 0.996, dot( reflect( - hV, normal ), normalize( vec3( -0.32, 0.52, 0.8 ) ) ) );
`;

/** Los uniformes de cada especie (los comparten sus copias: el que se desvanece y los que siguen en pie). */
const OWN = new Map<string, Record<string, IUniform>>();
function ownOf(kind: string): Record<string, IUniform> | null {
  const K = HIDES[kind];
  if (!K) return null;
  let o = OWN.get(kind);
  if (!o) OWN.set(kind, (o = { uHideT: HIDE_TEX, uHideS: { value: K.k }, uHideN: { value: 0 }, uHideA: { value: new Vector4(...K.mix) }, uHideB: { value: new Vector4(...K.feel) }, uHideC: { value: K.blood }, uHideI: { value: new Vector4(...K.iris) }, uHideE: { value: new Vector4(...(K.carp ?? [0, 0, 0, K.machine ? -K.machine : 0])) }, uHideW: { value: K.white } }));
  return o;
}
export const isHide = (m: Material): boolean => m.name.startsWith('piel:');
/** Le pone a un material la piel de su especie (antes de que el cómic lo envuelva); a una copia, también. */
export function hideInto(m: MeshStandardMaterial): void {
  if (m.userData.hide) return;
  const own = ownOf(m.name.slice(5));
  if (!own) return;
  m.userData.hide = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    sh.fragmentShader = '#define COMIC_HIDE\n' + FRAG_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_BUMP);
  };
  m.customProgramCacheKey = () => 'piel';
}
/** En qué hueso va su estado (src/style/flesh.ts: el último de su esqueleto). */
export function hideBones(m: Material, n: number): void {
  const own = ownOf(m.name.slice(5));
  if (own) own.uHideN.value = n;
}
