/**
 * La cabeza fantasma de los abdominales (pedido del usuario: «en lugar de un recuadro verde para que meta la cabeza por ahí,
 * lo ideal sería que hubiera como una cabeza de ser humano fantasmal que parpadeara ligeramente»): una cabeza humana de luz
 * translúcida, puesta donde tiene que pasar tu cabeza en cada reto y con la postura que pide (tumbada, medio tumbada,
 * sentada o ladeada hacia el hueco). Brilla en su silueta, unas líneas finas la recorren hacia abajo y parpadea suave, con
 * algún temblor de vez en cuando, como un holograma. De cerca de los ojos se desvanece (no llena la vista).
 *
 * Hecha aquí (no hay cabezas en los kits): una esfera esculpida (el cráneo, la cara plana, la mandíbula, la nariz, las
 * cuencas, las orejas), con los ojos y la boca oscuros, y un cuello. Te mira (la cara hacia ti, como un reflejo). Una sola geometría y un solo material para todas (sin crear nada en la partida).
 */
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, FrontSide, Group, Mesh, ShaderMaterial, SphereGeometry } from '@iwsdk/core';

/** Las medidas de la cabeza (m): media anchura, media altura y media profundidad. */
const HEAD = { rx: 0.075, ry: 0.108, rz: 0.098 } as const;

const g2 = (a: number, b: number, s: number): number => Math.exp(-(a * a + b * b) / s);

/** El cráneo y la cara: una esfera deformada (arriba, +y; la cara, hacia +z: te mira), con `aMark` en los ojos y la boca. */
function headGeo(): BufferGeometry {
  const g = new SphereGeometry(1, 44, 32), pos = g.getAttribute('position'), mark = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const front = z < 0 ? -z : 0;
    // la mandíbula, más estrecha abajo; la nuca, más corta abajo
    if (y < 0) {
      x *= 1 - 0.32 * Math.min(1, -y) * (0.6 + 0.4 * front);
      if (z > 0) z *= 1 - 0.38 * -y;
    }
    // la cara, más plana; la barbilla, algo adelantada
    if (z < 0) z *= 0.86 + 0.06 * Math.max(0, -y - 0.6);
    // la nariz (un bulto delante, a media cara), las cuencas de los ojos y el arco de las cejas
    z -= 0.32 * front * g2(x / 0.5, (y + 0.14) / 1.3, 0.026);
    z += 0.12 * front * (g2(Math.abs(x) - 0.35, y - 0.11, 0.022));
    z -= 0.05 * front * g2((Math.abs(x) - 0.33) / 1.6, y - 0.28, 0.01);
    // (los ojos y la boca, oscuros: así se lee como una cara)
    mark[i] = Math.min(1, front * (1.6 * g2(Math.abs(x) - 0.34, (y - 0.1) * 1.4, 0.022) + 1.1 * g2(x / 2.4, (y + 0.48) / 0.5, 0.012)));
    // las orejas, a los lados
    x += Math.sign(x) * 0.07 * g2((y + 0.02) / 1.2, (z - 0.05) * 1.3, 0.02) * Math.abs(x) * Math.abs(x);
    pos.setXYZ(i, x * HEAD.rx, y * HEAD.ry, z * HEAD.rz);
  }
  g.setAttribute('aMark', new Float32BufferAttribute(mark, 1));
  g.computeVertexNormals();
  g.rotateY(Math.PI); // (la cara, hacia ti: así se ve que es una cabeza)
  return g;
}

/** El cuello (sin marcas). */
function neckGeo(): BufferGeometry {
  const g = new CylinderGeometry(0.045, 0.052, 0.1, 18, 1, true);
  g.setAttribute('aMark', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  return g;
}

/** El material: brillo en la silueta, líneas que bajan y parpadeo (todo con `uT`, el reloj), y se apaga cerca de los ojos. */
function ghostMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: `attribute float aMark; varying vec3 vN; varying vec3 vV; varying float vY; varying float vD; varying float vM;
      void main(){ vM = aMark; vec4 w = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        vY = w.y; vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY; varying float vD; varying float vM;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float rim = pow(1.0 - abs(dot(vN, vV)), 2.0);
        float scan = 0.82 + 0.18 * sin(vY * 140.0 + uT * 7.0);
        float blink = 0.78 + 0.22 * sin(uT * 4.2);
        float jit = h(floor(uT * 13.0)) > 0.9 ? 0.5 : 1.0;
        float near = smoothstep(0.22, 0.55, vD);
        float a = clamp((0.22 + 0.85 * rim + 0.65 * vM) * scan * blink * jit, 0.0, 0.95) * near;
        vec3 col = mix(vec3(0.25, 0.7, 1.0), vec3(0.88, 0.98, 1.0), rim);
        gl_FragColor = vec4(mix(col, vec3(0.02, 0.06, 0.14), vM), a);
      }`,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    toneMapped: false,
    fog: false,
  });
}

/** Lo común a todas las cabezas (una vez). */
export class GhostKit {
  readonly head = headGeo();
  readonly neck = neckGeo();
  readonly mat = ghostMaterial();

  /** Una cabeza nueva (para el grupo de cada reto; se reutilizan). */
  make(): GhostHead {
    return new GhostHead(this);
  }

  /** El reloj del parpadeo. */
  tick(t: number): void {
    this.mat.uniforms.uT.value = t;
  }
}

export class GhostHead {
  readonly g = new Group();

  constructor(K: GhostKit) {
    const h = new Mesh(K.head, K.mat), n = new Mesh(K.neck, K.mat);
    n.position.set(0, -HEAD.ry - 0.01, -0.025);
    for (const m of [h, n]) {
      m.userData.noInk = true;
      m.renderOrder = 6;
      this.g.add(m);
    }
    this.g.userData.noInk = true;
  }

  /**
   * Dónde va (en el grupo del reto) y su postura: `up` de 0 (tumbada: la cara al cielo, la barbilla hacia ti) a 1 (sentada:
   * derecha, mirándote); `lean`, lo que se ladea a un lado (rad; positivo, hacia +x).
   */
  place(x: number, y: number, z: number, up: number, lean: number): void {
    this.g.position.set(x, y, z);
    this.g.rotation.set(-(Math.PI / 2) * (1 - Math.max(0, Math.min(1, up))), 0, -lean, 'ZXY');
  }
}
