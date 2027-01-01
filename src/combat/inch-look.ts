/**
 * Lo que se ve del inchworm en el suelo. El carril: una regla de luz desde donde empiezas hasta la línea adonde llega tu cabeza en la
 * plancha (con un aro que marca dónde), que se llena de flechas según avanzas; a la vuelta, doradas y hacia ti. Y la onda expansiva al
 * ponerte de pie: dos frentes de colores que corren por el suelo con su muro de luz y levantan polvo a su paso. Antes, el carril eran
 * bloques de un color liso y la onda, sobre la arena clara, una mancha blanca. Todo con uniformes: nada se crea en plena ronda.
 */
import { Color, CustomBlending, CylinderGeometry, DoubleSide, FrontSide, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RingGeometry, ShaderMaterial, Vector3, type Side } from '@iwsdk/core';
import { HOOKS } from '../core/state.js';
import { NOISE_GLSL } from '../scene-assets/lib/noise.js';
import { PAL, vfx } from '../style/vfx.js';
import { warmKeep } from '../style/warm.js';

/** Luz que cubre un poco y suma otro poco (sobre la arena, solo sumando, todo acababa blanco): `c`, su color; `a`, cuánta; `k`, cuánto tapa. */
export const lightMat = (uniforms: ShaderMaterial['uniforms'], vertexShader: string, body: string, side: Side): ShaderMaterial =>
  new ShaderMaterial({
    uniforms, side, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader,
    fragmentShader: `${body}
      if (a < 0.004) discard;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * k);
    }`,
  });

const LINE_W = 0.45, PAD = 0.4;

/** El carril y la línea. */
export class InchLane {
  readonly mesh: Mesh;
  private readonly U = { uT: { value: 0 }, uLen: { value: 1 }, uG: { value: 0 }, uBack: { value: 0 }, uFlash: { value: 0 } };

  constructor() {
    const mat = lightMat(this.U, /* glsl */ `
      uniform float uLen;
      varying vec2 vP;
      void main() {
        // (en metros: x, de lado; y, lo que falta para la línea)
        vP = vec2(position.x * ${(LINE_W * 2 + PAD).toFixed(2)}, mix(-${PAD.toFixed(2)}, uLen + 0.1, position.y + 0.5));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
      }`, /* glsl */ `
      uniform float uT, uLen, uG, uBack, uFlash;
      varying vec2 vP;
      float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
      float ink(float d) { float e = fwidth(d) * 0.75 + 1e-5; return 1.0 - smoothstep(-e, e, d); }
      void main() {
        vec3 col = mix(vec3(0.045, 0.87, 0.565), vec3(1.0, 0.638, 0.133), uBack);
        float x = abs(vP.x), y = vP.y, k = 0.72;
        float inside = step(0.0, y) * step(y, uLen);
        // el carril: su fondo oscuro, los dos bordes y una regla (una raya cada 10 cm)
        float bed = ink(x - 0.055) * inside;
        float edge = ink(abs(x - 0.062) - 0.0035) * inside;
        float tick = ink(abs(mod(y + 0.05, 0.1) - 0.05) - 0.0022) * step(0.062, x) * step(x, 0.082) * inside;
        // lo que llevas: lleno de flechas que van hacia la línea (a la vuelta, hacia ti)
        float done = ink(uLen * (1.0 - uG) - y) * bed, way = mix(1.0, -1.0, uBack);
        float f = fract((y - x * 1.3 * way) * 9.0 + uT * 1.7 * way), arrow = smoothstep(0.0, 0.14, f) * smoothstep(0.62, 0.46, f);
        float tip = exp(-abs(y - uLen * (1.0 - uG)) * 26.0) * bed * step(0.004, uG) * (1.0 - uBack);
        // la línea, con sus topes y el aro de la cabeza; al llegar, destella
        float w = ${LINE_W} * (1.0 + 0.12 * uFlash), dl = box(vec2(x, y), vec2(w, 0.013 + 0.022 * uFlash));
        float line = ink(dl), stop_ = ink(box(vec2(x - w, y), vec2(0.008, 0.055)));
        float r = length(vP), head = ink(abs(r - 0.115) - 0.005) * step(0.03, abs(y)) + ink(abs(r - 0.115) - 0.011) * (1.0 - step(0.012, abs(x)));
        float beat = 0.72 + 0.28 * sin(uT * 7.0) * (1.0 - uBack);
        float halo = exp(-max(dl, 0.0) * 13.0) * (0.3 + 0.55 * uFlash) + exp(-abs(r - 0.115) * 30.0) * 0.18;
        float lit = max(line, max(stop_, head)) * beat;
        // la salida
        float start = ink(box(vec2(x, y - uLen), vec2(0.25, 0.006)));
        vec3 c = col;
        c = mix(c, vec3(1.0), clamp(done * arrow * 0.35 + line * (0.25 + 0.6 * uFlash) + tip * 0.6, 0.0, 1.0));
        float a = max(max(lit, halo), max((edge * 0.75 + tick * 0.6), done * (0.5 + 0.5 * arrow)));
        a = max(a, tip * 0.9);
        if (start > a) { c = vec3(0.82, 0.8, 1.0); a = start * 0.7; }
        // (el fondo del carril tapa sin dar luz)
        float dark = bed * (1.0 - clamp(a, 0.0, 1.0));
        c = mix(c, vec3(0.02, 0.015, 0.045), dark);
        k = mix(k, 1.0, dark);
        a = max(a, bed * 0.62);`, FrontSide);
    // (en el suelo: el sombreador la tumba; visto desde arriba, los vértices van al revés)
    const g = new PlaneGeometry(1, 1), ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) {
      const b = ix.getX(i + 1);
      ix.setX(i + 1, ix.getX(i + 2));
      ix.setX(i + 2, b);
    }
    this.mesh = new Mesh(g, mat);
    this.mesh.name = 'inchworm-carril';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = -2;
    this.mesh.position.y = 0.007;
    this.mesh.visible = false;
    warmKeep(this.mesh.clone());
  }

  /** Lo largo del carril (m). */
  set len(m: number) {
    this.U.uLen.value = m;
    this.U.uG.value = this.U.uFlash.value = 0;
  }

  /** Cada fotograma: por dónde vas (`g`, de 0 a 1), si ya vuelves y el destello de haber llegado. */
  step(g: number, back: boolean, flash: number, t: number): void {
    const U = this.U;
    U.uT.value = t % 100;
    U.uG.value = back ? 1 : g;
    U.uBack.value = back ? 1 : 0;
    U.uFlash.value = flash;
  }
}

const CYAN = 0x18e0ff, PINK = 0xff2fb4;

/** La onda expansiva. */
export class InchWave {
  readonly grp = new Group();
  private readonly rings: Mesh[] = [];
  private readonly walls: Mesh[] = [];
  private readonly flash: Mesh;
  private readonly p = new Vector3();
  private t = -1;
  private pow = 1;
  private m = 1;
  private dust = 0;

  constructor() {
    const ground = (col: number, inner: number): Mesh => {
      const m = new Mesh(new RingGeometry(Math.max(0.001, inner), 1, 96, 1), lightMat({ uCol: { value: new Color(col) }, uA: { value: 0 }, uIn: { value: inner }, uT: { value: 0 } }, /* glsl */ `
        varying vec2 vL;
        void main() { vL = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, /* glsl */ `
        uniform vec3 uCol; uniform float uA, uIn, uT;
        varying vec2 vL;
        ${NOISE_GLSL}
        void main() {
          float r = length(vL), s = (r - uIn) / (1.0 - uIn), k = 0.8;
          // (el frente, vivo y nítido; detrás, una estela deshilachada)
          float fray = nz(vL * 13.0) * 0.6 + nz(vL * 31.0) * 0.4;
          float front = smoothstep(1.0, 0.95, s) * smoothstep(0.72, 0.95, s), tail = pow(clamp(s, 0.0, 1.0), 2.4) * smoothstep(1.0, 0.9, s) * smoothstep(0.2, 0.75, fray);
          float a = (front + tail * 0.6) * uA;
          vec3 c = mix(uCol, vec3(1.0), front * front * 0.45);`, DoubleSide));
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    const wall = (col: number): Mesh =>
      new Mesh(new CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0), lightMat({ uCol: { value: new Color(col) }, uA: { value: 0 }, uT: { value: 0 } }, /* glsl */ `
        varying vec2 vU; varying float vD;
        void main() {
          vU = uv;
          vec4 v = modelViewMatrix * vec4(position, 1.0);
          vD = length(v.xyz);
          gl_Position = projectionMatrix * v;
        }`, /* glsl */ `
        uniform vec3 uCol; uniform float uA, uT;
        varying vec2 vU; varying float vD;
        ${NOISE_GLSL}
        void main() {
          // lenguas de luz que suben y se deshacen (y nada pegado a los ojos)
          float k = 0.55, h = vU.y, n = nz(vec2(vU.x * 74.0, h * 2.2 - uT * 5.0)) * 0.65 + nz(vec2(vU.x * 190.0, h * 5.0 - uT * 8.0)) * 0.35;
          float tongue = smoothstep(h * 1.05 - 0.12, h * 1.05 + 0.2, n);
          float a = (tongue * (1.0 - h) * 0.75 + smoothstep(0.1, 0.0, h) * 0.6) * uA * smoothstep(0.25, 0.7, vD);
          vec3 c = mix(uCol, vec3(1.0), smoothstep(0.2, 0.0, h) * 0.3);`, DoubleSide));
    this.flash = ground(0x8ffcff, 0);
    this.rings.push(ground(CYAN, 0.62), ground(PINK, 0.74));
    this.walls.push(wall(CYAN), wall(PINK));
    this.grp.name = 'inchworm-onda';
    for (const o of [this.flash, ...this.rings, ...this.walls]) {
      o.renderOrder = 20;
      o.userData.noInk = true;
      o.frustumCulled = false;
      this.grp.add(o);
    }
    this.grp.visible = false;
    warmKeep(this.grp.clone());
  }

  /** Sale de `at` (el suelo bajo tu cabeza) con su fuerza (×1 a ×4): más lejos cuanto más fuerte. Devuelve hasta dónde llega (m). */
  start(at: Vector3, pow: number): number {
    this.pow = pow;
    this.m = 0.85 + 0.2 * (pow - 1);
    this.t = 0;
    this.dust = 0;
    this.grp.position.set(at.x, 0.02, at.z);
    this.grp.visible = true;
    this.step(0);
    return 3.2 * this.m + 0.3;
  }

  step(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    const { t, m, pow } = this, T = 1.1 + 0.15 * (pow - 1), k = t / T, e1 = 1 - Math.pow(1 - Math.min(1, k), 3), k2 = Math.max(0, Math.min(1, (t - 0.12) / T)), e2 = 1 - Math.pow(1 - k2, 2);
    const R1 = 0.15 + e1 * 3.2 * m, R2 = 0.1 + e2 * 2.4 * m, high = (0.32 + 0.08 * pow) * (1 - k * 0.7);
    this.put(this.rings[0], R1, 1, 1 - k);
    this.put(this.rings[1], R2, 1, k2 > 0 ? 1 - k2 : 0);
    this.put(this.walls[0], R1 * 0.985, high, Math.pow(1 - Math.min(1, k), 1.3));
    this.put(this.walls[1], R2 * 0.985, high * 0.7, k2 > 0 ? 0.85 * Math.pow(1 - k2, 1.3) : 0);
    const f = Math.min(1, t / 0.3);
    this.put(this.flash, 0.3 + f * 1.4 * m, 1, (1 - f) * 0.7);
    // el polvo y las chispas de colores que levanta el frente a su paso
    if (k < 0.8 && t >= this.dust * 0.07) {
      const n = 10 + 3 * pow, off = Math.random(), c = this.grp.position;
      for (let i = 0; i < n; i++) {
        const a = ((i + off) / n) * Math.PI * 2;
        this.p.set(c.x + Math.sin(a) * R1, 0.04, c.z + Math.cos(a) * R1);
        HOOKS.sparks(this.p, 1, i % 3 ? 0x1affee : 0xff40d9);
        if (i % 2 === this.dust % 2) vfx().puffs(this.p.setY(0.06), 1, 0.1, 0.7, PAL.dust, 0.25, 0.3, 3.2, 0.4);
      }
      this.dust++;
    }
    if (k < 1) return;
    this.t = -1;
    this.grp.visible = false;
  }

  private put(o: Mesh, r: number, y: number, a: number): void {
    const U = (o.material as ShaderMaterial).uniforms;
    // (los del suelo van tumbados: su grosor es la z)
    if (o.rotation.x) o.scale.set(r, r, 1);
    else o.scale.set(r, y, r);
    U.uA.value = a;
    U.uT.value = this.t;
    o.visible = a > 0.004;
  }
}
