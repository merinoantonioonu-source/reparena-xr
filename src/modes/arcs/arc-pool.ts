/**
 * Los arcos y los obstáculos, de un montón que se reutiliza (pedido del usuario: que nada dé tirones en plena ronda). Antes cada
 * arco creaba y tiraba unas veinte mallas; ahora se hacen unos cuantos en el arranque (ya con el cómic puesto y precompilados) y
 * cada uno que sale es uno de esos con otra forma (`shapeArc`); los que pasan vuelven al montón. Si hacen falta más a la vez,
 * se hacen y se quedan.
 */
import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from '@iwsdk/core';
import type { BufferGeometry, Object3D } from '@iwsdk/core';
import { createLaser, createMace, createOrb, createWalls, shapeMace, type LaserParts, type MaceParts, type OrbParts, type WallsParts } from '../../scene-assets/arc-extras.scene-asset.js';
import { createArc, quadGeo, setQuad, shapeArc, type ArcParts } from '../../scene-assets/arc.scene-asset.js';
import { comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { createBeam, createRoof, roofPosts, shapeRoof, type RoofParts } from './stand-plus-look.js';
import { fieldMaterial, fieldMesh } from './wall-looks.js';

const H = 2.55; // (lo alto de los marcos)

/** Una huella de mano vista desde arriba, dentro de su círculo (RepArena: handPrintTex; la izquierda, en espejo): donde apoyar
 * la mano en el suelo en los semipuentes. */
function handPrint(left: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  const rp = (X: number, Y: number, w: number, h: number, r: number): void => {
    x.moveTo(X + r, Y);
    x.arcTo(X + w, Y, X + w, Y + h, r);
    x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r);
    x.arcTo(X, Y, X + w, Y, r);
    x.closePath();
  };
  // (con su fondo oscuro: sobre la chapa o la madera, la mano sola apenas se leía)
  x.beginPath();
  x.arc(64, 64, 59, 0, Math.PI * 2);
  x.fillStyle = 'rgba(22,14,30,0.62)';
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = '#ffffff';
  x.stroke();
  x.save();
  x.translate(64, 72);
  if (left) x.scale(-1, 1);
  x.fillStyle = '#ffffff';
  // la palma y los dedos
  x.beginPath();
  rp(-20, -6, 40, 38, 13);
  for (const [fx, len] of [[-14.5, 30], [-4.8, 35], [4.8, 33], [14.5, 25]]) rp(fx - 4.3, -6 - len, 8.6, len + 6, 4.3);
  x.fill();
  // el pulgar, hacia dentro
  x.save();
  x.translate(-17, 16);
  x.rotate(-0.95);
  x.beginPath();
  rp(-4.8, -26, 9.6, 28, 4.8);
  x.fill();
  x.restore();
  x.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** La pared de energía del lado bajo de los inclinados (el campo de fuerza, con su canto verde: por ahí no se pasa). */
export interface SideParts {
  mesh: Mesh;
  edge: Mesh;
}

export class ArcPool {
  private readonly arcs: [ArcParts[], ArcParts[]] = [[], []];
  private readonly lasers: LaserParts[] = [];
  private readonly walls: WallsParts[] = [];
  private readonly maces: MaceParts[] = [];
  private readonly roofs: RoofParts[] = [];
  private readonly orbs: OrbParts[] = [];
  private readonly beams: Mesh[] = [];
  private readonly sides: SideParts[] = [];
  private readonly prints: Mesh[] = [];
  private hands: [CanvasTexture, CanvasTexture] | null = null;
  private edgeGeo: BoxGeometry | null = null;
  private printGeo: PlaneGeometry | null = null;
  private readonly edgeMat = new MeshBasicMaterial({ color: 0x3cf0c6, toneMapped: false });

  // (recién hecho: con el cómic ya puesto —si no, tardaba hasta 1,5 s en verse como los demás— y precompilado en el menú)
  private ready<T extends { grp: Object3D }>(p: T): T {
    comicScan(p.grp, () => false);
    warmKeep(p.grp);
    return p;
  }

  /** Los del arranque: los que suele haber a la vez. */
  build(): void {
    for (let i = 0; i < 5; i++) this.arcs[0].push(this.ready(createArc(1.4, H)));
    for (let i = 0; i < 3; i++) this.arcs[1].push(this.ready(createArc(0.14, H, 0, true)));
    this.lasers.push(this.ready(createLaser(H)));
    this.walls.push(this.ready(createWalls(H)));
    this.maces.push(this.ready(createMace(3.4, 2)));
    for (const n of [3, 4, 5, 6]) this.roofs.push(this.ready(createRoof(n)));
    for (let i = 0; i < 3; i++) this.orbs.push(this.ready(createOrb()));
    this.beams.push(createBeam());
    for (let i = 0; i < 2; i++) this.sides.push(this.newSide());
    this.prints.push(this.newPrint());
  }

  takeArc(barY: number, tilt = 0, jump = false, hw = 1, spin = false): ArcParts {
    const p = this.arcs[jump ? 1 : 0].pop() ?? this.fresh(createArc(barY, H, tilt, jump, hw));
    shapeArc(p, barY, tilt, hw, spin);
    this.reset(p.grp);
    // los inclinados, por encima de la barra, también el campo de fuerza (pedido del usuario: arriba parecía hueco)
    if (tilt && !jump && !spin) p.curtain.material = fieldMaterial();
    return p;
  }
  giveArc(p: ArcParts): void {
    p.grp.parent?.remove(p.grp);
    this.arcs[p.jump ? 1 : 0].push(p);
  }
  private reset(g: Object3D): void {
    g.visible = true;
    g.position.set(0, 0, 0);
    g.scale.set(1, 1, 1);
    // (de la última vez, por el paisaje, se levantó del suelo: arcs-system.ts, `rise`)
    g.rotation.set(0, 0, 0);
    g.userData.up = 0;
    const F = g.userData.floor as Mesh | null | undefined;
    if (F) {
      F.rotation.x = 0;
      (F.material as unknown as { uniforms: { uS: { value: number } } }).uniforms.uS.value = 1;
    }
  }
  // (uno más de los que había: solo con el cómic; sus programas ya están)
  private fresh<T extends { grp: Object3D }>(p: T): T {
    comicScan(p.grp, () => false);
    return p;
  }

  takeLaser(): LaserParts {
    const p = this.lasers.pop() ?? this.fresh(createLaser(H));
    this.reset(p.grp);
    return p;
  }
  takeWalls(): WallsParts {
    const p = this.walls.pop() ?? this.fresh(createWalls(H));
    this.reset(p.grp);
    return p;
  }
  takeMace(piv: number, L: number): MaceParts {
    const i = this.maces.findIndex((m) => Math.abs(m.L - L) < 0.005), m = i >= 0 ? this.maces.splice(i, 1)[0] : this.fresh(createMace(piv, L));
    shapeMace(m, piv);
    this.reset(m.grp);
    return m;
  }
  giveObs(o: { laser?: LaserParts; walls?: WallsParts; mace?: MaceParts }): void {
    if (o.laser) this.lasers.push(o.laser);
    if (o.walls) this.walls.push(o.walls);
    if (o.mace) this.maces.push(o.mace);
    for (const p of [o.laser, o.walls, o.mace]) p?.grp.parent?.remove(p.grp);
  }

  /** Un techo de `len` m a `y` de alto. */
  takeRoof(len: number, y: number): RoofParts {
    const n = roofPosts(len), i = this.roofs.findIndex((r) => r.n === n), p = i >= 0 ? this.roofs.splice(i, 1)[0] : this.fresh(createRoof(n));
    shapeRoof(p, len, y);
    this.reset(p.grp);
    return p;
  }
  giveRoof(p: RoofParts): void {
    p.grp.parent?.remove(p.grp);
    this.roofs.push(p);
  }

  /** Un orbe (sus colores los pone quien lo pide). */
  takeOrb(): OrbParts {
    const p = this.orbs.pop() ?? this.fresh(createOrb());
    this.reset(p.grp);
    p.ring2Mat.color.setHex(0x7ff7e0);
    p.halo.scale.setScalar(0.42);
    p.haloMat.opacity = 0.75;
    return p;
  }
  giveOrb(p: OrbParts): void {
    p.grp.parent?.remove(p.grp);
    this.orbs.push(p);
  }
  /** La columna de luz del orbe alto (1 m de alto: se escala). */
  takeBeam(): Mesh {
    return this.beams.pop() ?? createBeam();
  }
  giveBeam(m: Mesh): void {
    m.parent?.remove(m);
    this.beams.push(m);
  }

  private newSide(): SideParts {
    this.edgeGeo ??= new BoxGeometry(0.05, 1, 0.05);
    const mesh = fieldMesh(new Mesh(quadGeo(), fieldMaterial())), edge = new Mesh(this.edgeGeo, this.edgeMat);
    mesh.frustumCulled = false;
    edge.userData.noInk = true;
    return { mesh, edge };
  }
  /** La pared de energía: del suelo a la barra (de `ya` de alto en `xa` a `ye` en `xe`, donde va su canto verde). */
  takeSide(xa: number, ya: number, xe: number, ye: number, edgeH: number): SideParts {
    const s = this.sides.pop() ?? this.newSide();
    setQuad(s.mesh.geometry as BufferGeometry, [xa, ya, xe, ye, xa, 0.03, xe, 0.03]);
    s.mesh.material = fieldMaterial();
    s.edge.position.set(xe, edgeH / 2, 0);
    s.edge.scale.y = edgeH;
    return s;
  }
  giveSide(s: SideParts): void {
    s.mesh.parent?.remove(s.mesh, s.edge);
    this.sides.push(s);
  }

  private newPrint(): Mesh {
    this.printGeo ??= new PlaneGeometry(0.42, 0.42);
    this.hands ??= [handPrint(true), handPrint(false)];
    const m = new Mesh(this.printGeo, new MeshBasicMaterial({ map: this.hands[1], color: 0xffd166, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.userData.noInk = true;
    return m;
  }
  /** La huella de la mano que hay que apoyar (`left`: la izquierda). */
  takePrint(left: boolean): Mesh {
    const m = this.prints.pop() ?? this.newPrint(), mat = m.material as MeshBasicMaterial;
    mat.map = this.hands![left ? 0 : 1];
    mat.opacity = 0;
    m.visible = false;
    return m;
  }
  givePrint(m: Mesh): void {
    m.parent?.remove(m);
    this.prints.push(m);
  }
}
