/** El ruido de los suelos y las rocas dibujados en el sombreador (sin seno: en las Quest, sin(números grandes) pierde precisión
 * y el ruido salía en bloques rectos): `nzHash`, un azar por casilla; `nz`, manchas suaves; `nz1`, lo mismo en una sola línea. */
export const NOISE_GLSL = /* glsl */ `
float nzHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float nz(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(nzHash(i), nzHash(i + vec2(1.0, 0.0)), f.x), mix(nzHash(i + vec2(0.0, 1.0)), nzHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float nz1(float x) { float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(nzHash(vec2(i, 17.0)), nzHash(vec2(i + 1.0, 17.0)), f); }
`;
