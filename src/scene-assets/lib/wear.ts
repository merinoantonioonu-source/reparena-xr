/**
 * El material de lo construido en cada sitio (las compuertas, y la pasarela, los arcos y las farolas de los Arcos), con su
 * desgaste: tablas con su veta y sus juntas, vigas, sillares de piedra, hierro, barrotes o franjas de peligro, dibujado en el
 * sombreador sobre un `MeshStandardMaterial` (el cómic le pone encima su luz, su sombra y su tinta). Solo uniformes: cambiar de
 * sitio (también al cruzar un portal) no recompila nada.
 *  - `wearParts`: lo quieto (las compuertas y las trampillas, lib/site.ts): el dibujo, en el marco de la pieza; las manchas y el
 *    barro, en el mundo; y todas las partes en una sola malla.
 *  - `wearOwn`: lo que se mueve (los arcos y las farolas, hechos con `Pieces`): todo en su propio marco (no se desliza por
 *    encima al avanzar), con la veta a lo largo de cada pieza (sus `uv`) y hasta cuatro materiales por malla (`aPart`).
 */
import { Color, Vector4 } from '@iwsdk/core';
import type { MeshStandardMaterial } from '@iwsdk/core';

/** El barro del sitio (color lineal) y lo gastado que está todo: los pone `setGateLook` (y valen para todo lo construido). */
export const WEAR = { dirt: { value: new Color(0x8a6a48) }, wear: { value: 0.8 } };

// el desgaste (pedido del usuario: más realismo; antes, todas limpias y de un solo color): manchas grandes que rompen los
// planos lisos, churretes de óxido y suciedad que bajan desde arriba y, desde el suelo, el barro del sitio salpicado e
// irregular; en el mundo (cada compuerta, distinta). `k`: lo que se nota en este material (en la franja de peligro, menos)
export const WEAR_GLSL = /* glsl */ `
uniform vec3 uGateDirt;
uniform float uGateWear, uGateK;
varying vec3 vGw, vGl, vGn;
float gwHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gwNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gwHash(i), gwHash(i + vec2(1.0, 0.0)), f.x), mix(gwHash(i + vec2(0.0, 1.0)), gwHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// el material del sitio, dibujado sobre la pieza (en su marco: las tablas se van con la hoja al abrirse), en el plano de la
// cara que se mira: tablas de pie o tumbadas, con su veta y sus juntas; sillares de piedra; hierro; hierro con barrotes; y
// franjas de peligro en diagonal
vec3 gateSkin(vec4 S, vec3 p, vec3 n) {
  vec3 a = abs(n);
  vec2 uv = a.z >= a.x && a.z >= a.y ? p.xy : a.x >= a.y ? p.zy : p.xz;
  float pat = S.a, k = 1.0;
  if (pat < 2.5) {
    vec2 q = pat < 1.5 ? uv : uv.yx;
    float i = floor(q.x / 0.22), e = fract(q.x / 0.22);
    float seam = smoothstep(0.0, 0.07, e) * smoothstep(1.0, 0.93, e);
    float grain = 0.93 + 0.07 * sin(q.y * 9.0 + sin(q.y * 1.3 + i * 4.0) * 3.0 + i * 11.0) + 0.12 * (gwNoise(vec2(i * 3.1, q.y * 2.0)) - 0.5);
    k = (0.8 + 0.32 * gwHash(vec2(i, 7.0))) * grain * mix(0.42, 1.0, seam);
  } else if (pat < 3.5) {
    float row = floor(uv.y / 0.36), off = mod(row, 2.0) * 0.3, col = floor((uv.x + off) / 0.6);
    vec2 f = vec2(fract((uv.x + off) / 0.6), fract(uv.y / 0.36));
    float joint = smoothstep(0.0, 0.05, f.x) * smoothstep(1.0, 0.95, f.x) * smoothstep(0.0, 0.09, f.y) * smoothstep(1.0, 0.91, f.y);
    k = (0.78 + 0.34 * gwHash(vec2(col, row))) * (0.9 + 0.18 * gwNoise(uv * 6.0)) * mix(0.5, 1.0, joint);
  } else if (pat < 4.5) {
    k = 0.86 + 0.24 * gwNoise(uv * 3.0);
  } else if (pat < 5.5) {
    float bar = 1.0 - smoothstep(0.2, 0.3, abs(fract(uv.x / 0.17) - 0.5)), cross = 1.0 - smoothstep(0.04, 0.07, abs(fract(uv.y / 1.1 + 0.5) - 0.5));
    k = (0.85 + 0.2 * gwNoise(uv * 3.0)) * mix(0.3, 1.25, max(bar, cross));
  } else {
    float d = fract((uv.x + uv.y) / 0.16);
    return mix(vec3(0.024, 0.018, 0.022), S.rgb, smoothstep(0.42, 0.48, d) * smoothstep(1.0, 0.94, d) * (0.9 + 0.15 * gwNoise(uv * 7.0)));
  }
  return S.rgb * k;
}
`;

// las manchas, los churretes y el barro: encima del color (o del dibujo) del material
const WEAR_BODY = /* glsl */ `
  {
    float gk = uGateWear * uGateK, h = vGw.x * 0.83 + vGw.z * 0.57, y = vGw.y;
    // (manchas grandes: el color, nunca del todo liso)
    diffuseColor.rgb *= 1.0 + gk * (0.2 * gwNoise(vec2(h, y) * 1.4) - 0.1);
    // (churretes: finos de lado y largos hacia abajo, desde lo alto; más oscuros y algo rojizos, como el óxido)
    float st = smoothstep(0.58, 0.95, gwNoise(vec2(h * 9.0, y * 0.55 + 3.0))) * smoothstep(0.5, 2.6, y);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.7, 0.62), st * gk);
    // (el barro del sitio, salpicado desde el suelo: sube irregular hasta media pierna)
    float top = 0.25 + 0.55 * gwNoise(vec2(h * 2.6, 7.0)) + 0.12 * gwNoise(vec2(h * 11.0, y * 6.0));
    float dirt = 1.0 - smoothstep(top * 0.45, top, y);
    diffuseColor.rgb = mix(diffuseColor.rgb, uGateDirt * (0.85 + 0.3 * gwNoise(vec2(h * 6.0, y * 6.0))), dirt * 0.8 * gk);
  }`;

/** Lo quieto: cada punto lleva de qué parte es (`aPart`: la viste `skins`, el color lineal y `GATE_PAT` de cada una) y su color de serie
 * con lo que se le nota el desgaste (`aBase`; en negativo, con franjas de peligro), que es lo que se ve si el sitio no la viste (0). */
export function wearParts(m: MeshStandardMaterial, skins: Vector4[]): MeshStandardMaterial {
  const U = { uGateDirt: WEAR.dirt, uGateWear: WEAR.wear, uGateK: { value: 1 }, uGateSkin: { value: skins } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute float aPart;\nattribute vec4 aBase;\nuniform vec4 uGateSkin[${skins.length}];\nvarying vec3 vGw, vGl, vGn;\nvarying vec4 vGs;\nvarying float vGk;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vGw = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vGl = position;
  vGn = objectNormal;
  vGk = abs(aBase.a);
  vGs = uGateSkin[int(aPart + 0.5)];
  if (vGs.a < 0.5) vGs = vec4(aBase.rgb, aBase.a < 0.0 ? 6.0 : 0.0);`);
    sh.fragmentShader = 'varying vec4 vGs;\nvarying float vGk;\n' + WEAR_GLSL + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = vGs.a > 0.5 ? gateSkin(vGs, vGl, vGn) : vGs.rgb;${WEAR_BODY.replace('uGateK', 'vGk')}`);
  };
  m.customProgramCacheKey = () => 'site-wear';
  return m;
}

/** Cuántos materiales caben en una malla de `wearOwn` (`aPart`, de 0 a 3). */
export const OWN_PARTS = 4;
/** Lo que se mueve (mallas de `Pieces`: con `aPart` y sus `uv` en metros, a lo ancho y a lo largo de cada pieza): cada parte,
 * con su color y su dibujo (`skins`, compartidos por todo lo del mismo sitio). */
export function wearOwn(m: MeshStandardMaterial, k: number, skins: Vector4[]): MeshStandardMaterial {
  const U = { uGateDirt: WEAR.dirt, uGateWear: WEAR.wear, uGateK: { value: k }, uOwnSkin: { value: skins } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute float aPart;\nuniform vec4 uOwnSkin[${OWN_PARTS}];\nvarying vec3 vGw, vGl, vGn;\nvarying vec4 vGs;\n` + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGw = position;\n  vGl = vec3(uv, 0.0);\n  vGn = vec3(0.0, 0.0, 1.0);\n  vGs = uOwnSkin[int(aPart + 0.5)];');
    sh.fragmentShader = 'varying vec4 vGs;\n' + WEAR_GLSL + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = vGs.a > 0.5 ? gateSkin(vGs, vGl, vGn) : vGs.rgb * (0.94 + 0.12 * gwNoise(vGl.xy * 3.0));${WEAR_BODY}`);
  };
  m.customProgramCacheKey = () => 'own-wear';
  return m;
}
