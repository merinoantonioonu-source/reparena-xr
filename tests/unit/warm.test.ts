/** Lo que se prepara en el menú (src/style/warm.ts): lo que se pide antes de que la partida lo enganche no se pierde, y se hace de uno en
 * uno; y ese grupo escondido no cuesta nada en cada fotograma. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene } from 'three';
import type { WebGLRenderer } from 'three';
import { skipUI } from '../../src/style/comic.js';

type Warm = typeof import('../../src/style/warm.js');
let W: Warm;
const pieza = (n: string): Mesh => Object.assign(new Mesh(new BoxGeometry(), new MeshBasicMaterial()), { name: n });
/** Un pintor de mentira: apunta lo que se le pide compilar. */
function pintor() {
  const hechos: string[] = [], r = { compile: (o: { name: string; type: string }) => hechos.push(o.name || o.type), initTexture: () => {} } as unknown as WebGLRenderer, escena = new Scene(), cam = new PerspectiveCamera();
  return { r, escena, hechos, fotograma: () => escena.onBeforeRender(r, escena, cam, null as never, null as never, null as never) };
}
beforeEach(async () => {
  vi.resetModules(); // (el módulo guarda su estado: cada prueba, el suyo)
  W = await import('../../src/style/warm.js');
});

describe('lo que se prepara en el menú', () => {
  it('lo que piden los modos al arrancar, antes que la partida, no se pierde', () => {
    const p = pintor();
    W.warmKeep(pieza('primer arco')); // (los modos arrancan antes que la partida, que es quien lo engancha)
    W.warmKeep(pieza('primer biombo'));
    W.warmHook(p.r as never, p.escena as never);
    W.warmKeep(pieza('un enemigo'));
    const g = p.escena.getObjectByName('precompilar') as Group;
    expect(g.children.map((o) => o.name)).toEqual(['primer arco', 'primer biombo', 'un enemigo']);
    expect(g.visible).toBe(false);
    // uno por fotograma, en orden
    p.fotograma();
    expect(p.hechos).toEqual(['primer arco']);
    expect(W.warmBusy()).toBe(true);
    p.fotograma();
    p.fotograma();
    p.fotograma();
    expect(p.hechos).toEqual(['primer arco', 'primer biombo', 'un enemigo']);
    expect(W.warmBusy()).toBe(false);
  });

  it('al empezar la ronda, lo que falte, de una vez y tras los fotogramas pedidos', () => {
    const p = pintor();
    W.warmHook(p.r as never, p.escena as never);
    for (let i = 0; i < 5; i++) W.warmKeep(pieza('p' + i));
    W.warmSoon(2);
    p.fotograma();
    p.fotograma();
    expect(p.hechos).not.toContain('Scene');
    p.fotograma();
    expect(p.hechos.at(-1)).toBe('Scene');
    expect(W.warmBusy()).toBe(false); // (ya va todo con la escena)
  });

  it('las copias guardadas no se recolocan ni las repasa el cómic: no se pintan nunca', () => {
    const p = pintor(), a = pieza('a');
    W.warmHook(p.r as never, p.escena as never);
    W.warmKeep(a);
    const veces = vi.spyOn(a, 'updateMatrixWorld');
    p.escena.updateMatrixWorld();
    p.escena.updateMatrixWorld(true);
    expect(veces).not.toHaveBeenCalled();
    expect(skipUI(p.escena.getObjectByName('precompilar') as never)).toBe(true);
  });

  it('lo recién hecho para la ronda se compila ya con el cómic puesto', () => {
    const p = pintor(), mat = new MeshStandardMaterial(), nuevo = new Mesh(new BoxGeometry(), mat);
    W.warmHook(p.r as never, p.escena as never);
    p.escena.add(nuevo); // (nadie lo ha preparado todavía)
    let listo = false;
    p.r.compile = (() => (listo = Object.hasOwn(mat, 'onBeforeCompile'))) as never; // (el cómic se engancha ahí)
    W.warmSoon(0);
    p.fotograma();
    expect(listo).toBe(true);
  });
});
