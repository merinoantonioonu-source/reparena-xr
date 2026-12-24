/**
 * El grano de la roca: las peñas de los kits tienen un solo gris y, de cerca (el sendero del risco, las islas), parecían masa lisa.
 * Encima de su color, sin texturas: manchas grandes, estratos en las caras de pie, musgo y tierra en lo llano y, de cerca, grano y
 * grietas finas. El dibujo va pegado a cada roca; en la Travesía, donde el mundo corre hacia ti y las losas se repiten, al suelo
 * (`ROCK_AT`, lo pone TrekSystem: así no patina ni se repite de losa en losa).
 */
import { Vector4 } from 'three';
import type { MeshStandardMaterial } from 'three';

/** Dónde está el mundo de la Travesía (x, z y giro del sendero) y si va (w = 1); si no, el dibujo va con cada roca. */
export const ROCK_AT = { value: new Vector4(0, 0, 0, 0) };

/** El ruido de las manchas (0 a 1), suave. */
export const NOISE_GLSL = /* glsl */ `
float gHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// (el mismo, repetido cada per a lo largo de y)
float gLoop(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mod(i.y, per), b = mod(i.y + 1.0, per);
  return mix(mix(gHash(vec2(i.x, a)), gHash(vec2(i.x + 1.0, a)), f.x), mix(gHash(vec2(i.x, b)), gHash(vec2(i.x + 1.0, b)), f.x), f.y);
}
`;

/** El vértice: el sitio en metros de la roca (su tamaño puesto, sea cual sea su escala), hacia dónde mira y a cuánto está. */
const VERT_HEAD = /* glsl */ `
uniform vec4 uRockAt;
varying vec3 vRk;
varying vec3 vRn;
varying float vRd;
`;
const VERT = /* glsl */ `
  {
    mat4 rm = modelMatrix;
    #ifdef USE_INSTANCING
      rm = rm * instanceMatrix;
    #endif
    vRk = position * vec3(length(rm[0].xyz), length(rm[1].xyz), length(rm[2].xyz));
    #ifdef USE_INSTANCING
      vec3 rw = (instanceMatrix * vec4(position, 1.0)).xyz;
    #else
      vec3 rw = (modelMatrix * vec4(position, 1.0)).xyz;
    #endif
    float rc = cos(uRockAt.z), rs = sin(uRockAt.z);
    if (uRockAt.w > 0.5) vRk.xz = vec2(rc * rw.x - rs * rw.z, rs * rw.x + rc * rw.z) + uRockAt.xy;
    vRn = mat3(rm) * (normal / vec3(dot(rm[0].xyz, rm[0].xyz), dot(rm[1].xyz, rm[1].xyz), dot(rm[2].xyz, rm[2].xyz)));
    vRd = -mvPosition.z;
  }
`;
const FRAG = /* glsl */ `
  {
    vec3 rn = abs(normalize(vRn));
    bool flat_ = rn.y > 0.6;
    vec2 rp = flat_ ? vRk.xz : rn.x > rn.z ? vRk.zy : vRk.xy;
    float big = gNoise(rp * 0.62), mid = gNoise(rp * vec2(2.1, 2.7) + 7.3), near = 1.0 - smoothstep(9.0, 34.0, vRd);
    diffuseColor.rgb *= 0.8 + 0.4 * (big * 0.6 + mid * 0.4);
    if (flat_) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 1.04, 0.7), 0.85 * smoothstep(0.52, 0.74, big * 0.55 + mid * 0.45));
    else diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.55, 0.95, abs(fract(rp.y * 0.9 + big * 0.8) * 2.0 - 1.0));
    if (near > 0.01) {
      // (las grietas: finas y a trozos, donde el ruido cruza la mitad)
      float crack = abs(gNoise(rp * vec2(1.7, 2.3) + 3.7) - 0.5);
      diffuseColor.rgb *= (1.0 + near * 0.36 * (gNoise(rp * vec2(12.0, 14.0)) - 0.5)) * (1.0 - near * 0.36 * smoothstep(0.42, 0.62, mid) * (1.0 - smoothstep(0.003, 0.014, crack)));
    }
  }
`;

/** Pone el grano de la roca a un material de los kits (con instancias o sin ellas). */
export function stony<T extends MeshStandardMaterial>(mat: T): T {
  mat.userData.stony = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRockAt = ROCK_AT;
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    sh.fragmentShader = 'varying vec3 vRk;\nvarying vec3 vRn;\nvarying float vRd;\n' + NOISE_GLSL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + FRAG);
  };
  mat.customProgramCacheKey = () => 'piedra';
  return mat;
}
