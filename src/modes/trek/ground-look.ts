/**
 * Lo que hace más real el suelo de la Travesía (pedido del usuario: «mejorar la estética y el realismo de las travesías»):
 *
 * - **El horizonte de cada foto** (`PANO_HAZE`): el color medio de la foto de fondo justo bajo su horizonte (medido en
 *   `public/fondos/*.jpg`). El césped se funde con él a lo lejos (antes acababa en una raya clara contra la foto) y la neblina
 *   del tramo tira hacia él (antes, azul claro: los árboles lejanos se veían blanquecinos contra un bosque oscuro).
 * - **El césped, sin repetirse** (`groundLook`; también la hierba de los entornos de Combate, sin el fundido): encima del dibujo de siempre (que se repite cada 4 m), manchas grandes de
 *   hierba más verde y más seca que corren y giran con el mundo, y lo lejano, más apagado (la perspectiva del aire).
 * - **El suelo de cada foto** (`GroundExtra`: Arcos por el paisaje, src/modes/arcs/land-look.ts): el césped toma el color de la
 *   tierra de la foto (hierba seca, dorada, roca…), las lomas se leen con su luz y su sombra, y junto a la pasarela, su sombra.
 * - **Las sombras de contacto** (`blobTexture`): una sombra suave bajo cada árbol, arbusto y roca del paisaje, que no tienen
 *   sombra propia (las sombras de verdad, para todo el paisaje, pedían demasiado a las gafas).
 */
import { CanvasTexture, SRGBColorSpace, Vector3, Vector4, type MeshStandardMaterial, type Vector2 } from '@iwsdk/core';
import { NOISE_GLSL } from '../../style/rock-grain.js';
import { GRASS_SAT, GROUND_FADE, PANO_HAZE } from './haze.js';

export { blobR, hazeFog } from './haze.js';

const GLSL_NOISE = /* glsl */ `
uniform vec3 uHaze;
uniform float uMacro;
#ifdef GROUND_LAND
uniform vec4 uSoil;
uniform vec4 uSoilTint;
uniform float uLane;
varying vec3 vGn;
float gLush = 0.0;
#endif
varying vec2 vGq;
${NOISE_GLSL}`;

/** Lo del paisaje de Arcos (src/modes/arcs/land-look.ts): el color de la tierra de la foto (sRGB, 0 a 1; `w`, cuánto lo toma) y
 * dónde acaba la pasarela (x, m; 0, sin ella). */
export interface GroundExtra {
  soil: { value: Vector4 };
  lane: { value: number };
  /** El tinte de todo lo dibujado (la tormenta roja: `COMIC.uTint`). */
  tint: { value: Vector4 };
}

/** Lo de los entornos de Combate (src/env/scenery.ts): las sombras de las nubes que corren por el campo (`shade`: por dónde van, x y z,
 * y cuánto oscurecen), la tierra pisada de cada compuerta a donde estás (`trails`, m) y el claro de tierra del medio (`plaza`, m). */
export interface GroundScene {
  shade: { value: Vector3 };
  trails: Vector2[];
  plaza: number;
}
const SCENE_PARS = /* glsl */ `
uniform vec3 uShade;
uniform vec2 uTrail[5];
uniform float uPlaza;
varying vec2 vWq;
`;
const SCENE_MAP = /* glsl */ `
    // (la tierra pisada: el claro del medio y el sendero de cada compuerta, de borde irregular)
    float r0 = length(vWq), td = r0 - uPlaza;
    if (r0 < 24.0) {
      for (int i = 0; i < 5; i++) { vec2 g = uTrail[i]; float l = dot(g, g); vec2 w = vWq - g * clamp(dot(vWq, g) / max(l, 0.01), 0.0, 1.0); td = min(td, l > 0.5 ? length(w) - 0.35 : 99.0); }
      if (td < 1.6) { // (solo ahí: lo demás del campo no lo paga)
      float jag = gNoise(vWq * 1.3) * 0.62 + gNoise(vWq * 4.7) * 0.38, soil = smoothstep(0.55, -0.35, td + (jag - 0.5) * 1.9) * (0.62 + 0.3 * gNoise(vWq * 9.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.158, 0.082) * (0.72 + 0.56 * gNoise(vWq * vec2(17.0, 15.0)) * jag + 0.18 * jag), soil * 0.82);
      }
    }
    // (las sombras de las nubes, que corren con el viento)
    float cs = gNoise((vWq + uShade.xy) * 0.045) * 0.68 + gNoise((vWq + uShade.xy) * 0.13) * 0.32;
    diffuseColor.rgb *= 1.0 - uShade.z * smoothstep(0.5, 0.66, cs) * vec3(1.1, 1.0, 0.75);`;

/**
 * Prepara el material del césped: manchas grandes que corren con su dibujo (las coordenadas de su textura, que ya llevan el
 * desplazamiento del mundo) y, a lo lejos, fundido con el horizonte de la foto (`haze`, en sRGB 0-1: se mezcla ya en el color
 * de pantalla, como la foto). Sin la neblina de la escena (la sustituye esto: si no, acababa en su color). Devuelve el color del
 * horizonte para cambiarlo al cambiar de tramo. `bank`: para una orilla que se repite a lo largo cada tantas celdas del dibujo (el río de
 * los abdominales): las manchas también se repiten —sin costura— y, junto al agua, barro (`aBank` en cada vértice: 0, barro; 1, hierba).
 */
export function groundLook(mat: MeshStandardMaterial, fade = true, extra?: GroundExtra, bank = 0, scene?: GroundScene): Vector3 {
  const haze = new Vector3(0.45, 0.49, 0.25), U = { uHaze: { value: haze }, uMacro: { value: 1 }, ...(extra ? { uSoil: extra.soil, uSoilTint: extra.tint, uLane: extra.lane } : {}), ...(scene ? { uShade: scene.shade, uTrail: { value: scene.trails }, uPlaza: { value: scene.plaza } } : {}) };
  // (sin fundido —la hierba de los entornos de Combate—: lo lejano, con la neblina de la escena, como lo demás)
  if (fade) mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = (extra ? 'varying vec3 vGn;\n' : '') + (bank ? 'attribute float aBank;\nvarying float vBank;\n' : '') + (scene ? 'varying vec2 vWq;\n' : '') + 'varying vec2 vGq;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGq = ' + (extra ? '(modelMatrix * vec4(position, 1.0)).xz; vGn = normal;' : 'position.xz;') + (bank ? '\n  vBank = aBank;' : '') + (scene ? '\n  vWq = (modelMatrix * vec4(position, 1.0)).xz;' : ''));
    sh.fragmentShader = (extra ? '#define GROUND_LAND\n' : '') + (bank ? 'varying float vBank;\n' : '') + GLSL_NOISE + (scene ? SCENE_PARS : '') + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  {
    // (manchas de 20 a 30 m y otras más pequeñas: hierba más verde y fresca, o más seca y dorada)
    ${bank ? `vec2 gp = vMapUv * ${(2 / bank).toFixed(4)};
    float n = gLoop(gp, 2.0) * 0.62 + gLoop(gp * 3.0 + vec2(5.1, 0.0), 6.0) * 0.38;` : 'vec2 gp = vMapUv * 0.15;\n    float n = gNoise(gp) * 0.62 + gNoise(gp * 2.9 + 5.1) * 0.38;'}
    float dry = smoothstep(0.52, 0.86, n) * uMacro, lush = (1.0 - smoothstep(0.12, 0.46, n)) * uMacro;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.16, 1.05, 0.7), dry * 0.75);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.7, 0.84, 0.66), lush * 0.7);
    #ifdef GROUND_LAND
    gLush = lush;
    #endif
    ${scene ? SCENE_MAP : ''}
    ${bank ? `// (el barro de la orilla: de borde irregular, con su grano y más oscuro junto al agua)
    float bk = smoothstep(0.3, 0.7, vBank + 0.7 * (gLoop(vMapUv * 5.0, ${(5 * bank).toFixed(1)}) - 0.5) * step(0.02, vBank) * step(vBank, 0.98));
    vec3 mud = vec3(0.128, 0.076, 0.035) * (0.7 + 0.35 * gLoop(vMapUv * 6.0, ${(6 * bank).toFixed(1)}) + 0.3 * gLoop(vMapUv * 26.0, ${(26 * bank).toFixed(1)})) * (0.62 + 0.38 * smoothstep(0.0, 0.3, vBank));
    diffuseColor.rgb = mix(mud, diffuseColor.rgb, bk);` : ''}
  }
#endif`)
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
  {
    // (el verde, menos chillón y algo más cálido: como la hierba de las fotos de fondo, no un verde puro)
    float gl = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    gl_FragColor.rgb = mix(vec3(gl), gl_FragColor.rgb, ${GRASS_SAT.toFixed(2)}) * vec3(1.06, 1.0, 0.9);
    #ifdef GROUND_LAND
    // (el color de la tierra de la foto, con los claros y oscuros de la hierba; en las manchas frescas, algo más de verde)
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uSoil.rgb * uSoilTint.rgb * clamp(gl / 0.4, 0.45, 1.7), uSoil.a * (1.0 - 0.3 * gLush));
    // (las lomas: la ladera del sol, clara; la otra, en sombra. El cómic, con su corte duro, no las dejaba ver)
    gl_FragColor.rgb *= 1.0 + 1.25 * (dot(normalize(vGn), vec3(-0.6206, 0.6206, 0.4794)) - 0.6206);
    // (bajo el canto de la pasarela, su sombra)
    gl_FragColor.rgb *= 1.0 - 0.5 * exp(-max(0.0, abs(vGq.x) - uLane) * 1.9) * step(0.01, uLane);
    #endif
    // (a lo lejos, más apagado y, al final, del color del horizonte de la foto: sin raya entre el césped y el fondo)
    float gk = ${fade ? '1.0' : '0.0'} * smoothstep(${GROUND_FADE[0].toFixed(1)}, ${GROUND_FADE[1].toFixed(1)}, length(vGq));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, gk * (0.55 + 0.45 * gk));
  }`);
  };
  mat.customProgramCacheKey = () => (fade ? 'trek-ground' : 'scene-grass') + (extra ? '-land' : '') + (scene ? '-sitio' : '') + (bank ? `-orilla${bank}` : '');
  return haze;
}

/**
 * Da grano a un suelo que solo tiene color (la ladera de la cuerda, src/modes/bars/rope-scene.ts: era una manta lisa): manchas de
 * hierba más verde y más seca, y de cerca, el grano de la tierra. El dibujo va pegado a la malla (no patina al moverse con el mundo)
 * y a lo empinado se estira hacia abajo, como los estratos.
 */
export function earthy<T extends MeshStandardMaterial>(mat: T): T {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vGp;\nvarying float vGd;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vGp = position; vGd = -mvPosition.z;');
    sh.fragmentShader = 'varying vec3 vGp;\nvarying float vGd;\n' + NOISE_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 gp = vGp.xz + vGp.y * vec2(0.37, 0.21);
    float n = gNoise(gp * 0.21) * 0.6 + gNoise(gp * 0.63 + 5.1) * 0.4, near = 1.0 - smoothstep(14.0, 46.0, vGd);
    float green = smoothstep(0.02, 0.12, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
    diffuseColor.rgb *= mix(vec3(0.9 + 0.2 * n), mix(vec3(0.72, 0.84, 0.7), vec3(1.2, 1.08, 0.78), smoothstep(0.25, 0.8, n)), green);
    if (near > 0.0) diffuseColor.rgb *= 1.0 + near * (0.34 * (gNoise(gp * vec2(5.3, 4.1)) - 0.5) + 0.26 * (gNoise(gp * vec2(15.0, 11.0)) - 0.5));
  }`);
  };
  mat.customProgramCacheKey = () => 'earthy-ground';
  return mat;
}

/** Pone el horizonte de la foto `pano` en `out` (sRGB 0-1); sin foto conocida, el de `fog`. */
export function hazeRGB(pano: string, fog: number, out: Vector3): Vector3 {
  const h = PANO_HAZE[pano] ?? fog;
  return out.set(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
}

/** La sombra de contacto: un disco oscuro que se difumina hacia el borde (blanco: el color lo pone el material). */
export function blobTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d') as CanvasRenderingContext2D, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
