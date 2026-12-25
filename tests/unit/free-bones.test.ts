/** Al quitar un enemigo, la tabla de sus huesos se suelta (antes se quedaba una en la tarjeta gráfica por cada enemigo que salía). */
import { describe, expect, it } from 'vitest';
import { Bone, BoxGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh } from 'three';
import { freeBones } from '../../src/style/flesh.js';

describe('freeBones', () => {
  it('suelta la tabla de huesos del cuerpo, también la de lo que comparte esqueleto, y nada más', () => {
    const g = new BoxGeometry(), mat = new MeshBasicMaterial(), sk = new Skeleton([new Bone(), new Bone()]), body = new Group(), cerca = new SkinnedMesh(g, mat), lejos = new SkinnedMesh(g, mat);
    cerca.bind(sk);
    lejos.bind(sk); // (la versión de lejos va con el mismo esqueleto)
    body.add(cerca, lejos);
    sk.computeBoneTexture();
    const otro = new Skeleton([new Bone()]);
    otro.computeBoneTexture();
    let sueltas = 0, demas = 0;
    sk.boneTexture!.addEventListener('dispose', () => sueltas++);
    g.addEventListener('dispose', () => demas++);
    mat.addEventListener('dispose', () => demas++);
    freeBones(body);
    expect(sueltas).toBe(1);
    expect(sk.boneTexture).toBeNull();
    // la malla y la piel son de todos los de su especie; y el esqueleto de otro, suyo
    expect(demas).toBe(0);
    expect(otro.boneTexture).not.toBeNull();
    freeBones(body); // (quitarlo dos veces no hace nada)
    expect(sueltas).toBe(1);
  });
});
