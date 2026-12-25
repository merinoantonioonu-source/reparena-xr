# Cortinillas

La pantalla grande de antes de cada ronda, una por modo y ejercicio (`<modo>-<ejercicio>.webp`, los de `MODE_EX` en
`src/core/catalog.ts`), con el estilo que eligió el usuario («Modelo 2», el holograma), y otra más por cada forma de jugar que
cambia lo que se hace: `bars-row-cuerda`, `bars-row-parapente`, `bars-hang-remolino`, `trek-pushup-vuelo`, `trek-pie-vuelo` y
`touch-combo-suelo`.

**Los dibujos no llevan ni una letra**: el nombre, los pasos, cómo se carga más, el aparato y los números de la ronda los escribe
el juego encima, siempre con lo que tienes puesto (qué dice cada una, `src/ui/cortinilla-textos.ts`; cómo se pinta,
`src/ui/cortinilla.ts`; de dónde sale lo de ahora, `src/ui/cortinilla-ahora.ts`). Así nunca dicen algo que hoy no es verdad.
Las tres de Toques en las que se eligen los movimientos (`touch-combo`, `touch-combo-suelo` y `touch-abs`) son más altas:
debajo del fondo llevan una viñeta por movimiento, y el juego enseña solo las elegidas.

`fichas/` son las del menú grande (`src/ui/ra/ex-cards.ts`): los dos momentos del ejercicio, sin fondo ni enemigos.

## Cómo se hacen

No se retocan a mano: se pintan con la misma figura, los mismos aparatos y los enemigos del juego.

```bash
node tests/cortinillas-xr.mjs                          # todas (unos 3 minutos)
node tests/cortinillas-xr.mjs combat-squat arcs-abs    # solo esas (y sus fichas)
VISTA=/tmp/vista/ node tests/cortinillas-xr.mjs combat-squat   # no toca esta carpeta: deja ahí cómo se ven con sus textos
```

Avisa (con `!`) si una mano o un pie no llega a su sitio y si algún texto baja de 30 px (en las gafas ya no se lee bien).

Un ejercicio nuevo: sus posturas en `tests/cortinillas/posturas.mjs`, su lámina en `tests/cortinillas/laminas.mjs` y su texto en
`src/ui/cortinilla-textos.ts`. Que no falte ninguna lo comprueba `tests/unit/cortinilla.test.ts`.

## Licencias

- La figura (`tests/cortinillas/atleta.bin`) sale del cuerpo base de [MakeHuman](http://www.makehumancommunity.org) (Data
  Collection AB, Joel Palmius y Jonas Hauquier), **CC0 1.0** (dominio público), tomado del paquete de npm `ara3d-data` 1.4.0. La
  ropa, el pelo, los músculos marcados y las posturas están hechos aquí (`tests/cortinillas/cuerpo.mjs`, `atleta.mjs`, `pose.mjs`).
- Los enemigos, los modelos del juego: sus licencias, en `public/models/LEEME.md`.
- Los fondos y los aparatos, hechos en este proyecto.
