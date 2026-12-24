/**
 * Lo que se ve de los indicadores de los abdominales (los textos, abs-hints.ts): un cartel breve a tu izquierda, entre lo que
 * ves tumbado (mirando arriba) y sentado (mirando al frente), con los retos que llegan (como mucho dos): su punto de color, su
 * nombre y lo que hay que hacer. Y la letra de la mano junto a cada fruta de un lado (I o D). Lienzos que solo se repintan
 * si cambia lo que dicen; hechos una vez.
 */
import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from '@iwsdk/core';
import { makeCanvasPanel, type CanvasPanel } from '../../ui/canvas-panel.js';
import { FB, FD, fitFont, mkCanvas, rr } from '../../ui/canvas-kit.js';
import { absHintText, type HintKey } from './abs-hints.js';

/** Dónde va el cartel (en la arena: tú, tumbado, con la cabeza en 0 y los pies hacia −z) y hacia dónde mira. */
/** (más adelante, hacia las compuertas, y a la izquierda; derecho, sin cabecear ni ladearse, solo girado hacia ti) */
const AT = new Vector3(-0.5, 0.85, -1.25), LOOK = new Vector3(0, 0.85, 0.2);
const W = 0.78, H = 0.39;

export class AbsHintsLook {
  readonly root = new Group();
  private P: CanvasPanel | null = null;
  private readonly sig: [HintKey | null, number, HintKey | null, number] = [null, 0, null, 0];
  private fade = 0;
  private readonly tags = new Map<string, SpriteMaterial>();

  constructor() {
    this.root.name = 'abdominales-indicadores';
  }

  /** La letra de una mano (I o D), en su color (la izquierda, azul; la derecha, naranja). Compartida. */
  tag(letter: 'I' | 'D'): Sprite {
    let m = this.tags.get(letter);
    if (!m) {
      const c = mkCanvas(128), x = c.getContext('2d')!, col = letter === 'I' ? '#3d9bff' : '#ff8a3d';
      x.fillStyle = 'rgba(10,14,24,0.78)';
      x.beginPath();
      x.arc(64, 64, 58, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 9;
      x.strokeStyle = col;
      x.stroke();
      x.fillStyle = col;
      x.font = `92px ${FD}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(letter, 64, 70);
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      m = new SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false });
      this.tags.set(letter, m);
    }
    const s = new Sprite(m);
    s.scale.setScalar(0.13);
    s.renderOrder = 8;
    return s;
  }

  /** Prepara las letras (en el menú, no en plena ronda). */
  warm(): void {
    this.tag('I');
    this.tag('D');
    this.panel();
  }

  private panel(): CanvasPanel {
    if (!this.P) {
      this.P = makeCanvasPanel(W, H, 640);
      this.P.mesh.position.copy(AT);
      this.P.mesh.rotation.set(0, Math.atan2(LOOK.x - AT.x, LOOK.z - AT.z), 0); // (solo gira sobre el eje vertical: nunca doblado)
      this.P.mesh.renderOrder = 7;
      this.root.add(this.P.mesh);
    }
    return this.P;
  }

  /** Lo quita (al acabar la ronda, sin esperar a que se apague). */
  off(): void {
    this.root.visible = false;
    this.fade = 0;
  }

  /** Cada fotograma: lo que llega (como mucho dos: el reto y su lado), o nada. Se repinta solo si cambia. */
  update(on: boolean, dt: number, k1: HintKey | null, s1: number, k2: HintKey | null, s2: number): void {
    this.root.visible = on;
    if (!on) return;
    const P = this.panel();
    this.fade = Math.max(0, Math.min(1, this.fade + (k1 ? dt * 4 : -dt * 1.5)));
    P.mat.opacity = this.fade;
    P.mesh.visible = this.fade > 0.01;
    // (sin nada, se queda lo último mientras se apaga; si no cambia, no se repinta)
    const G = this.sig;
    if (!k1 || (G[0] === k1 && G[1] === s1 && G[2] === k2 && (!k2 || G[3] === s2))) return;
    G[0] = k1;
    G[1] = s1;
    G[2] = k2;
    G[3] = s2;
    this.draw(P, k1, s1, k2, s2);
  }

  private draw(P: CanvasPanel, k1: HintKey | null, s1: number, k2: HintKey | null, s2: number): void {
    const c = P.ctx, Wp = P.W, Hp = P.H;
    c.clearRect(0, 0, Wp, Hp);
    c.fillStyle = 'rgba(8,12,22,0.72)';
    rr(c, 4, 4, Wp - 8, Hp - 8, 26);
    c.fill();
    const rows: [HintKey, number][] = [];
    if (k1) rows.push([k1, s1]);
    if (k2) rows.push([k2, s2]);
    const rh = (Hp - 24) / Math.max(1, rows.length);
    rows.forEach(([k, sd], i) => {
      const T = absHintText(k, sd), y = 12 + rh * i, big = i === 0;
      c.globalAlpha = big ? 1 : 0.62;
      c.fillStyle = T.col;
      c.beginPath();
      c.arc(40, y + rh * 0.32, big ? 15 : 11, 0, Math.PI * 2);
      c.fill();
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffffff';
      fitFont(c, T.t.toUpperCase(), Wp - 90, big ? 40 : 30, '%px ' + FD);
      c.fillText(T.t.toUpperCase(), 70, y + rh * 0.32);
      c.fillStyle = T.col;
      fitFont(c, T.how, Wp - 90, big ? 36 : 28, '600 %px ' + FB);
      c.fillText(T.how, 70, y + rh * 0.72);
    });
    c.globalAlpha = 1;
    P.tex.needsUpdate = true;
  }
}
