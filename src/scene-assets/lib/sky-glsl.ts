/**
 * El cielo de noche, el mismo dibujo para todos (el de día de los entornos, src/env/scenery.ts; el de la fortaleza,
 * comic-sky.scene-asset.ts): estrellas redondas y una luna con sus manchas y su halo. Antes las estrellas eran cuadros de una
 * rejilla que hacia el horizonte se estiraban en rayitas blancas, y la luna, un punto deslumbrante.
 */

/**
 * `skStars(d, t)`: las estrellas en la dirección `d` (la rejilla, en proyección estereográfica: no se estira en ningún sitio),
 * cada una con su brillo, su color y su titileo, y más en una franja (la Vía Láctea, con su resplandor).
 * `skMoon(d, m)`: la luna hacia `m` (rgb: su cara; a: su halo).
 */
export const SKY_NIGHT_GLSL = /* glsl */ `
float skHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float skNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(skHash(i), skHash(i + vec2(1.0, 0.0)), f.x), mix(skHash(i + vec2(0.0, 1.0)), skHash(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 skStars(vec3 d, float t){
  vec2 p = d.xz / (1.0 + max(d.y, 0.0)) * 60.0, id = floor(p);
  float px = length(fwidth(p)) * 0.6 + 1e-4, up = smoothstep(0.03, 0.25, d.y);
  float across = dot(d, vec3(0.56, 0.36, -0.746)) * 3.4, band = exp(-across * across);
  vec3 c = vec3(0.1, 0.12, 0.2) * band * skNoise(p * 0.16 + 3.0) * 0.8;
  float h = skHash(id);
  if (h > 0.93 - 0.08 * band) {
    float m = skHash(id + 7.0), r = max(0.03 + 0.07 * m * m * m * m, px);
    vec2 q = fract(p) - 0.5 - (vec2(skHash(id + 17.0), skHash(id + 31.0)) - 0.5) * 0.6;
    float s = (1.0 - smoothstep(r - px * 0.6, r + px * 0.6, length(q))) * (0.3 + 0.7 * m * m);
    c += mix(vec3(1.0, 0.84, 0.68), vec3(0.76, 0.87, 1.0), skHash(id + 3.0)) * s * (0.8 + 0.2 * sin(t * (1.6 + 2.6 * m) + h * 400.0));
  }
  return c * up;
}
vec4 skMoon(vec3 d, vec3 m){
  float c = dot(d, m);
  if (c < 0.8) return vec4(0.0);
  vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), m)), v = cross(m, u);
  vec2 q = vec2(dot(d, u), dot(d, v)) / 0.034;
  float r = length(q), aa = max(fwidth(r), 1e-3), far = 1.0 - c;
  float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r), seas = smoothstep(0.42, 0.66, skNoise(q * 1.5 + 5.3) * 0.7 + skNoise(q * 3.4 + 1.7) * 0.3);
  return vec4(vec3(0.93, 0.95, 1.0) * (1.0 - 0.24 * seas) * (1.0 - 0.22 * r * r) * disc, exp(-far * 900.0) * 0.34 + exp(-far * 70.0) * 0.16);
}
`;
