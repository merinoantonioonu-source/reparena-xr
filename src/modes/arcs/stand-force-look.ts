/**
 * Lo que se ve de los retos de fuerza de Arcos de pie (stand-force.ts), con las piezas y el material de los arcos (lo del sitio) y nada
 * que flote:
 *  - **La campana** del muelle: un pórtico por fuera de la pista con una campana de bronce colgada; delante, su carga (×2, ×3, ×4), y
 *    cuanto más cargada, más encendida. Al darle, se balancea y suelta una onda.
 *  - **La prensa**: un armazón con cuatro pistones que baja un techo de luz; ámbar mientras baja, turquesa cuando vas a su ritmo.
 *  - **Las aspas**: un poste con dos brazos que se despliegan: el de arriba, rosa, y el de abajo, amarillo, con el filo de luz.
 * Todo se hace una vez y se reutiliza.
 */
import { AdditiveBlending, BoxGeometry, CanvasTexture, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, SphereGeometry, SRGBColorSpace, Vector2 } from '@iwsdk/core';
import type { BufferGeometry, Object3D } from '@iwsdk/core';
import { floorDecal, ownMaterial } from '../../scene-assets/arc.scene-asset.js';
import type { ShaderMaterial } from '@iwsdk/core';
import { Pieces } from '../../scene-assets/lib/pieces.js';
import { comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { PRESS, VANES, type ForceCore, type ForceKind } from './stand-force.js';

const W = 2.3, TOP = 2.75, TAU = Math.PI * 2;
/** El color de cada carga (×1 a ×4). */
const LV = [0xe8b84a, 0xffd166, 0xff9a3d, 0xff4fa3];

const glow = (hex: number, opacity = 1): MeshBasicMaterial => new MeshBasicMaterial({ color: hex, toneMapped: false, ...(opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {}) });
const noInk = <T extends Object3D>(o: T): T => {
  o.userData.noInk = true;
  return o;
};
function shadow(w: number): Mesh {
  const sh = floorDecal(), u = (sh.material as ShaderMaterial).uniforms;
  u.uW.value = w;
  u.uG.value = 0;
  return sh;
}

/** Los carteles ×2, ×3 y ×4. */
let tags: CanvasTexture[] | null = null;
function tagTex(): CanvasTexture[] {
  return (tags ??= [2, 3, 4].map((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d')!;
    g.font = '900 104px "Bungee","Rubik",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 22;
    g.strokeStyle = '#1b1530';
    g.strokeText(`×${n}`, 80, 84);
    g.fillStyle = '#' + LV[n - 1].toString(16).padStart(6, '0');
    g.fillText(`×${n}`, 80, 84);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }));
}

export interface ForceLook {
  kind: ForceKind;
  grp: Group;
  /** Lo que se mueve: la campana; el techo de la prensa; los dos brazos (y sus bisagras). */
  a: Object3D;
  b?: Object3D;
  tag?: Mesh;
  ring?: Mesh;
  rods?: Mesh;
  plate?: Mesh;
  mats: (MeshBasicMaterial | MeshStandardMaterial)[];
  /** Desde cuándo se balancea la campana (s; −1, quieta) y el nivel que enseña. */
  rung: number;
  lv: number;
}

function bellLook(): ForceLook {
  const grp = new Group(), b = new Pieces();
  for (const s of [-1, 1]) {
    b.box(0.1, TOP - 0.03, 0.1, [s * W / 2, 0.03 + (TOP - 0.03) / 2, 0], { part: 0, bevel: 0.01 });
    b.box(0.2, 0.04, 0.3, [s * W / 2, 0.02, 0], { part: 2, along: 'z' });
    // (las tornapuntas del travesaño)
    b.box(0.06, 0.5, 0.06, [s * (W / 2 - 0.17), TOP - 0.22, 0], { part: 1, rot: [0, 0, s * 0.8] });
  }
  b.box(W + 0.3, 0.12, 0.14, [0, TOP, 0], { part: 1, bevel: 0.014 });
  const frame = new Mesh(b.build(), ownMaterial());
  // la campana, colgada de su yugo (el origen, donde cuelga)
  const bell = new Group(), P: [number, number][] = [[0, 0], [0.05, -0.004], [0.085, -0.03], [0.1, -0.075], [0.106, -0.14], [0.122, -0.2], [0.155, -0.245], [0.176, -0.262], [0.172, -0.276], [0.15, -0.27], [0.118, -0.235], [0.096, -0.18], [0.086, -0.1], [0, -0.06]];
  const bronze = new MeshStandardMaterial({ color: 0xf0b545, roughness: 0.32, metalness: 0.55, emissive: 0x000000, side: DoubleSide });
  const body = new Mesh(new LatheGeometry(P.map(([x, y]) => new Vector2(x, y)), 28), bronze);
  const yoke = new Mesh(new BoxGeometry(0.2, 0.05, 0.05), ownMaterialPlain()), hook = new Mesh(new BoxGeometry(0.03, 1, 0.03), ownMaterialPlain()), clap = new Mesh(new SphereGeometry(0.036, 12, 10), ownMaterialPlain());
  yoke.position.y = 0.02;
  hook.position.y = 0.5;
  hook.name = 'hook';
  clap.position.y = -0.27;
  bell.add(body, yoke, clap);
  const halo = noInk(new Mesh(new RingGeometry(0.2, 0.27, 40), new MeshBasicMaterial({ color: LV[0], transparent: true, opacity: 0.8, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide })));
  const tag = noInk(new Mesh(new PlaneGeometry(0.34, 0.34), new MeshBasicMaterial({ map: tagTex()[0], transparent: true, depthWrite: false, toneMapped: false })));
  tag.renderOrder = 6;
  tag.visible = false;
  grp.add(frame, bell, hook, halo, tag, shadow(W / 2 + 0.1));
  return { kind: 'bell', grp, a: bell, b: hook, ring: halo, tag, mats: [bronze, halo.material as MeshBasicMaterial], rung: -1, lv: 0 };
}

let plain: MeshStandardMaterial | null = null;
const ownMaterialPlain = (): MeshStandardMaterial => (plain ??= new MeshStandardMaterial({ color: 0x4a4458, roughness: 0.5, metalness: 0.4 }));

function pressLook(): ForceLook {
  const grp = new Group(), b = new Pieces(), L = PRESS.len;
  grp.name = 'press';
  for (const z of [0, -L]) {
    for (const s of [-1, 1]) {
      b.box(0.1, TOP - 0.03, 0.1, [s * W / 2, 0.03 + (TOP - 0.03) / 2, z], { part: 0, bevel: 0.01 });
      b.box(0.18, 0.04, 0.24, [s * W / 2, 0.02, z], { part: 2, along: 'z' });
      // (los cilindros de los pistones, colgados del armazón)
      b.cyl(0.07, 0.07, 0.34, [s * (W / 2 - 0.22), TOP - 0.2, z], { part: 2, seg: 12 });
    }
    b.box(W + 0.13, 0.12, 0.14, [0, TOP, z], { part: 1, bevel: 0.012 });
  }
  for (const s of [-1, 1]) b.box(0.08, 0.1, L, [s * W / 2, TOP, -L / 2], { part: 1, along: 'z' });
  const frame = new Mesh(b.build(), ownMaterial());
  // los vástagos (1 m: se estiran hasta el techo)
  const r = new Pieces();
  for (const z of [0, -L]) for (const s of [-1, 1]) r.cyl(0.028, 0.028, 1, [s * (W / 2 - 0.22), 0.5, z], { part: 3, seg: 10 });
  const rods = new Mesh(r.build(), ownMaterialPlain());
  // el techo que baja: su lámina de luz, su cerco y las rayas (lo que se ve sin levantar la cabeza)
  const plate = new Group(), sheetMat = new MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, side: DoubleSide }), barMat = glow(0xffb347);
  const sheet = noInk(new Mesh(new PlaneGeometry(W - 0.1, L), sheetMat));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, 0.03, -L / 2);
  const e = new Pieces();
  for (const z of [0, -L]) e.box(W - 0.06, 0.06, 0.06, [0, 0.03, z]);
  for (const s of [-1, 1]) e.box(0.06, 0.06, L, [s * (W / 2 - 0.06), 0.03, -L / 2]);
  for (let i = 1; i < 4; i++) e.box(W - 0.12, 0.02, 0.03, [0, 0.03, -L * i / 4]);
  const bars = noInk(new Mesh(e.build(), barMat));
  plate.add(sheet, bars);
  grp.add(frame, rods, plate, shadow(W / 2 + 0.05));
  return { kind: 'press', grp, a: plate, rods, plate: sheet, mats: [sheetMat, barMat], rung: -1, lv: 0 };
}

/** Un brazo de las aspas, a lo largo de x desde su bisagra: el tubo, sus abrazaderas, la punta y el filo de luz de delante. */
function armGeo(): [BufferGeometry, BufferGeometry] {
  const b = new Pieces(), e = new Pieces(), R = VANES.r;
  b.box(R - 0.06, 0.07, 0.07, [0.06 + (R - 0.06) / 2, 0, 0], { part: 0, bevel: 0.01 });
  for (const x of [0.16, 0.55, 0.95]) b.box(0.05, 0.095, 0.095, [x, 0, 0], { part: 2, bevel: 0.008 });
  b.box(0.1, 0.11, 0.11, [R - 0.04, 0, 0], { part: 2, bevel: 0.012 });
  // (el filo, por los dos lados —gira hacia uno o hacia el otro— y por debajo)
  for (const s of [-1, 1]) e.box(R - 0.2, 0.035, 0.02, [0.12 + (R - 0.2) / 2, 0, s * 0.043]);
  e.box(R - 0.2, 0.02, 0.035, [0.12 + (R - 0.2) / 2, -0.043, 0]);
  return [b.build(), e.build()];
}

function vanesLook(): ForceLook {
  const grp = new Group(), b = new Pieces();
  grp.name = 'vanes';
  b.cyl(0.055, 0.065, 1.62, [0, 0.83, 0], { part: 0, seg: 14 });
  b.cyl(0.2, 0.24, 0.05, [0, 0.025, 0], { part: 2, seg: 20 });
  b.cyl(0.09, 0.09, 0.05, [0, 1.65, 0], { part: 2, seg: 14 });
  const post = new Mesh(b.build(), ownMaterial()), [ag, eg] = armGeo(), mats: MeshBasicMaterial[] = [], arms: Group[] = [];
  for (const hex of [0xff4f8a, 0xffd23f]) {
    const hub = new Group(), hinge = new Group(), m = glow(hex), h = new Pieces().cyl(0.1, 0.1, 0.13, [0, 0, 0], { part: 1, seg: 16 }).build();
    hinge.name = 'hinge';
    hinge.add(new Mesh(ag, ownMaterial()), noInk(new Mesh(eg, m)));
    hinge.position.x = 0.02;
    hub.add(new Mesh(h, ownMaterial()), hinge);
    mats.push(m);
    arms.push(hub);
  }
  grp.add(post, ...arms, shadow(0.3));
  return { kind: 'vanes', grp, a: arms[0], b: arms[1], mats, rung: -1, lv: 0 };
}

const MAKE: Record<ForceKind, () => ForceLook> = { bell: bellLook, press: pressLook, vanes: vanesLook };
const C = new Color(), C2 = new Color();

/** Los retos de fuerza, de un montón que se reutiliza (hechos y precompilados en el menú). */
export class ForceLooks {
  private readonly pool: Record<ForceKind, ForceLook[]> = { bell: [], press: [], vanes: [] };

  build(): void {
    for (const k of ['bell', 'press', 'vanes'] as ForceKind[]) if (!this.pool[k].length) {
      const p = this.make(k);
      warmKeep(p.grp);
      this.pool[k].push(p);
    }
  }
  private make(k: ForceKind): ForceLook {
    const p = MAKE[k]();
    comicScan(p.grp, () => false);
    return p;
  }
  take(core: ForceCore): ForceLook {
    const p = this.pool[core.kind].pop() ?? this.make(core.kind);
    p.grp.visible = true;
    p.grp.position.set(0, 0, 0);
    p.grp.rotation.set(0, 0, 0);
    p.grp.scale.set(1, 1, 1);
    p.rung = -1;
    p.lv = 0;
    p.a.rotation.set(0, 0, 0);
    if (core.kind === 'bell') {
      // (colgada a su altura: el centro de la campana, donde se le da)
      p.a.position.y = core.y + 0.15;
      p.b!.position.y = (core.y + 0.17 + TOP) / 2;
      p.b!.scale.y = Math.max(0.02, TOP - core.y - 0.17);
      p.ring!.position.set(0, core.y, -0.1);
      p.tag!.position.set(0, core.y - 0.38, 0.1);
      p.tag!.visible = false;
    } else if (core.kind === 'vanes') {
      p.a.position.y = core.y + 0.045;
      p.b!.position.y = core.lowY + 0.045;
    }
    return p;
  }
  give(p: ForceLook): void {
    p.grp.parent?.remove(p.grp);
    this.pool[p.kind].push(p);
  }

  /** Un fotograma (`t`: el reloj de la pista). */
  step(p: ForceLook, c: ForceCore, dt: number, t: number): void {
    if (c.kind === 'bell') this.stepBell(p, c, dt, t);
    else if (c.kind === 'press') {
      // la prensa: el techo a su altura, los vástagos hasta él, y su color
      const y = c.y;
      p.a.position.y = y;
      p.rods!.position.y = y + 0.05;
      p.rods!.scale.y = Math.max(0.02, TOP - 0.3 - y);
      const hot = c.frame.danger, pulse = 0.85 + 0.15 * Math.sin(t * (hot ? 30 : 5));
      C.setHex(hot ? 0xff3b5c : 0xffb347).lerp(C2.setHex(0x3cf0c6), hot ? 0 : c.lit);
      p.mats[1].color.copy(C).multiplyScalar(pulse);
      p.mats[0].color.copy(C);
      p.mats[0].opacity = (0.2 + 0.13 * c.lit) * (c.opened >= 0 ? Math.max(0, 1 - c.opened / PRESS.open) : 1);
    } else {
      // las aspas: el giro (el jugador está en +z del poste), los brazos que se despliegan y el fulgor del que va a pasar
      const a = c.angle(), up = (1 - c.spread) * Math.PI / 2;
      for (let i = 0; i < 2; i++) {
        const arm = i ? p.b! : p.a, th = a + (i === c.low0 ? 0 : Math.PI);
        arm.rotation.y = c.dir * th - Math.PI / 2;
        (arm.children[1] as Object3D).rotation.z = up;
        // (cerca de ti, a tope)
        const near = Math.max(0, Math.cos(th));
        p.mats[i].color.setHex(i ? 0xffd23f : 0xff4f8a).multiplyScalar(0.55 + 0.75 * near * near);
      }
      p.grp.position.y -= 2.9 * c.sunk;
    }
  }

  private stepBell(p: ForceLook, c: ForceCore, dt: number, t: number): void {
    const lv = c.level, bronze = p.mats[0] as MeshStandardMaterial, halo = p.mats[1] as MeshBasicMaterial;
    if (lv !== p.lv) {
      p.lv = lv;
      p.tag!.visible = lv > 1;
      if (lv > 1) (p.tag!.material as MeshBasicMaterial).map = tagTex()[lv - 2];
      bronze.emissive.setHex(LV[lv - 1]).multiplyScalar([0, 0.06, 0.1, 0.14][lv - 1]);
      halo.color.setHex(LV[lv - 1]);
    }
    p.tag!.scale.setScalar(1 + 0.08 * Math.sin(t * 9));
    if (c.rung) {
      // al darle, se balancea y suelta una onda
      p.rung = p.rung < 0 ? 0 : p.rung + dt;
      p.a.rotation.x = -0.9 * Math.exp(-p.rung * 1.6) * Math.sin(p.rung * 9);
      p.ring!.scale.setScalar(1 + p.rung * 5);
      halo.opacity = Math.max(0, 0.9 - p.rung * 1.6);
      p.tag!.visible = false;
    } else {
      p.ring!.scale.setScalar(1 + 0.12 * Math.sin(t * 5) * lv / 2);
      halo.opacity = 0.35 + 0.15 * lv;
      p.a.rotation.x = 0.03 * Math.sin(t * 2.2 % TAU);
    }
  }
}
