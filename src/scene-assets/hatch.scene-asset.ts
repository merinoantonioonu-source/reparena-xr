/**
 * La trampilla del suelo, de la que salen los bichos de la batalla diminuta (flexiones, plancha con un brazo, inchworm). En plancha
 * la tienes a un palmo de la cara: un brocal de piedras apoyado en el suelo con su sombra, un cerco de hierro, la reja (su grupo
 * «hatch-lid», que el juego levanta al abrirse) y, por dentro, un pozo que se ve hondo, con la luz del sitio al fondo («hatch-hole»:
 * `uOpen`, lo abierta que está). Va vestida como las compuertas del sitio (lib/site.ts). Unos 46 cm. Determinista (sin azar ni reloj).
 */
import { BoxGeometry, CustomBlending, CylinderGeometry, Group, LatheGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, TorusGeometry, Vector2, type BufferGeometry, type Color } from '@iwsdk/core';
import { GATE_LIGHT } from './gate.scene-asset.js';
import { bevelBox } from './lib/hardsurface.js';
import { NOISE_GLSL } from './lib/noise.js';
import { fuse, siteMaterial, sitePaint, type SiteSkin } from './lib/site.js';

const STONE: SiteSkin = { part: 2, color: 0xb9b2a4, k: 0.55 }, IRON: SiteSkin = { part: 3, color: 0x4a556b, k: 0.4 }, BAR: SiteSkin = { part: 4, color: 0x8d9bb5, k: 0.35 };
/** El hueco (m de radio) y lo hondo que se ve el pozo. */
const R = 0.152, DEEP = 0.42;
/** Dónde está la bisagra de la reja (z) y su altura. */
const HINGE = -0.158, TOP = 0.038;

const piece = (g: BufferGeometry, s: SiteSkin, x: number, y: number, z: number, ry = 0): Mesh => {
  const m = new Mesh(sitePaint(g, s), siteMaterial());
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
};
/** Un aro de sección rectangular (con las aristas vivas), de `r0` a `r1` m y de `y0` a `y1`. */
const hoop = (r0: number, r1: number, y0: number, y1: number): BufferGeometry => {
  const p = (r: number, y: number): Vector2 => new Vector2(r, y), e = 0.0008;
  return new LatheGeometry([p(r1, y0), p(r1, y1 - e), p(r1 - e, y1), p(r0 + e, y1), p(r0, y1 - e), p(r0, y0)], 28);
};

function hole(): Mesh {
  const mat = new ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uT: { value: 0 }, uGlow: { value: GATE_LIGHT as Color } },
    transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      varying vec2 vP; varying vec3 vE;
      void main() {
        vP = position.xz;
        // (de tus ojos al punto, en el marco de la trampilla: va derecha y sin escalar)
        vE = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpen, uT; uniform vec3 uGlow;
      varying vec2 vP; varying vec3 vE;
      ${NOISE_GLSL}
      const float R = ${R.toFixed(3)}, DEEP = ${DEEP.toFixed(3)};
      void main() {
        float r = length(vP), beat = 0.86 + 0.14 * sin(uT * 3.1) * sin(uT * 7.3 + 1.0);
        float lit = (0.3 + 1.1 * uOpen) * beat, e = fwidth(r) * 0.8 + 1e-5, in_ = 1.0 - smoothstep(R - e, R + e, r);
        // fuera: la sombra del brocal en el suelo y, abierta, la luz que se escapa
        float shade = smoothstep(0.36, 0.215, r) * 0.55, spill = pow(smoothstep(0.45, 0.17, r), 2.6) * uOpen * 0.42 * beat;
        vec3 out_ = uGlow * spill;
        // dentro: el pozo, siguiendo la mirada hasta su pared o su fondo (así se ve hondo de verdad)
        vec3 d = normalize(vE);
        float A = dot(d.xz, d.xz), B = dot(vP, d.xz), C = min(0.0, r * r - R * R);
        float tw = (-B + sqrt(max(B * B - A * C, 0.0))) / max(A, 1e-5), tb = DEEP / max(-d.y, 1e-3), t = min(tw, tb);
        float h = clamp(t * -d.y / DEEP, 0.0, 1.0), wall = step(tw, tb);
        vec2 q = vP + d.xz * t;
        float ang = atan(q.y, q.x) * 1.9099, row = h * 6.0, id = floor(row);
        vec2 b = vec2(fract(ang + 0.5 * mod(id, 2.0)), fract(row));
        float joint = smoothstep(0.0, 0.09, b.x) * smoothstep(1.0, 0.91, b.x) * smoothstep(0.0, 0.14, b.y) * smoothstep(1.0, 0.86, b.y);
        float grain = 0.75 + 0.5 * nz(vec2(ang * 7.0 + id * 3.0, h * 30.0));
        vec3 stone = vec3(0.075, 0.066, 0.06) * grain * mix(0.35, 1.0, joint) * mix(1.0, 0.12, smoothstep(0.0, 0.75, h));
        // (la luz sube del fondo: las piedras de abajo, encendidas)
        vec3 in3 = stone + uGlow * lit * (wall > 0.5 ? pow(h, 2.2) * 0.5 * mix(0.45, 1.0, joint) * grain : 0.55 + 0.45 * nz(q * 24.0 + uT * 0.6));
        gl_FragColor = vec4(mix(out_, in3, in_), 1.0);
        #include <colorspace_fragment>
        float a = mix(shade, 1.0, in_);
        gl_FragColor.a = a;
        // (la luz que se escapa solo suma)
        if (in_ < 0.999) gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.7, gl_FragColor.rgb, in_);
      }`,
  });
  const g = new PlaneGeometry(0.9, 0.9);
  g.rotateX(-Math.PI / 2);
  const m = new Mesh(g, mat);
  m.name = 'hatch-hole';
  m.position.y = 0.004;
  m.renderOrder = -2;
  m.userData.noInk = true;
  m.userData.iwsdkPreviewBounds = 'exclude';
  return m;
}

export function createHatch(): Group {
  const root = new Group();
  root.name = 'hatch';
  // el brocal: once piedras, cada una algo distinta (alto y giro), y el cerco de hierro con la bisagra
  const base = new Group(), N = 11;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, u = Math.sin(i * 12.9898) * 0.5 + 0.5, v = Math.sin(i * 78.233) * 0.5 + 0.5;
    base.add(piece(bevelBox(0.108 + 0.006 * u, 0.05, 0.058 + 0.007 * v, 0.008), STONE, Math.sin(a) * 0.2, 0.006 + 0.007 * v, Math.cos(a) * 0.2, a + (u - 0.5) * 0.12));
  }
  base.add(piece(hoop(R, 0.17, -0.005, TOP), IRON, 0, 0, 0));
  for (const s of [-1, 1]) base.add(piece(new BoxGeometry(0.022, 0.02, 0.05), IRON, s * 0.062, TOP + 0.002, HINGE - 0.016));
  const pin = new CylinderGeometry(0.007, 0.007, 0.17, 8);
  pin.rotateZ(Math.PI / 2);
  base.add(piece(pin, IRON, 0, TOP + 0.008, HINGE));
  // la reja: un cerco, siete barrotes, dos travesaños y la argolla
  const lid = new Group(), bars = new Group(), mid = -HINGE;
  lid.name = 'hatch-lid';
  lid.position.set(0, TOP + 0.006, HINGE);
  bars.add(piece(hoop(0.13, 0.15, -0.006, 0.007), BAR, 0, 0, mid));
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.036;
    bars.add(piece(bevelBox(0.014, 0.011, 2 * Math.sqrt(0.134 * 0.134 - x * x), 0.003), BAR, x, 0.001, mid));
  }
  for (const z of [-0.062, 0.062]) bars.add(piece(new BoxGeometry(2 * Math.sqrt(0.134 * 0.134 - z * z), 0.006, 0.02), BAR, 0, 0.008, mid + z));
  const ring = new TorusGeometry(0.02, 0.0042, 6, 14);
  ring.rotateX(Math.PI / 2);
  bars.add(piece(ring, IRON, 0, 0.015, mid + 0.098));
  root.add(hole(), ...fuse(base, 'hatch'));
  lid.add(...fuse(bars, 'lid'));
  root.add(lid);
  return root;
}
