# El taller de los sonidos de serie

Aquí están las recetas de los sonidos de `sounds/de-serie/` hechos para RepArena XR: cada función con `@snd('nombre', L=…)` mezcla
grabaciones de licencia libre y síntesis, y lo deja a su volumen. No hace falta para jugar ni para construir la página: solo si se
quiere cambiar o añadir un sonido.

| Archivo | Qué es |
| --- | --- |
| `lib.py` | Las herramientas: cargar, cortar, filtrar, cambiar de tono, sintetizar metales, soplidos, chispas…, dar sala y rematar. |
| `reg.py` | El registro de los sonidos (`@snd`) y el volumen de cada uno (`L`: lo fuerte que se oye, igualado con los MP3 del usuario). |
| `g_*.py` | Las recetas: avisos, golpes, monstruos (voces, pasos y alas), espadas y ambiente. |
| `ajustes.json` | Los retoques finos de cada voz, elegidos con un clasificador de sonidos para que suenen a animal y no a motor. |
| `hacer.py` | Los hace y los guarda en `sounds/de-serie/`. |

## Cómo se hace

```bash
python3 -m venv .venv && .venv/bin/pip install numpy scipy soundfile numba pedalboard "setuptools<81" pyworld
.venv/bin/pip install --no-deps tinysoundfont
.venv/bin/python tools/sonidos/hacer.py espadas            # un grupo
.venv/bin/python tools/sonidos/hacer.py monstruos -n 'voz-*'
```

Hace falta `ffmpeg` y, en `tools/sonidos/fuentes/` (no se sube; o donde diga la variable `SON`), las grabaciones:

- `game-sound-effects/`: el paquete de npm `game-sound-effects` 0.2.5 descomprimido (`package/…`).
- `sfx-brain-kit/`: el paquete de npm `sfx-brain-kit` 1.0.1 descomprimido.
- `apt/x-sonicpi/`: el paquete de Debian/Ubuntu `sonic-pi-samples` extraído (`dpkg -x`).
- `apt/x-msg/`: el paquete `musescore-general-soundfont-small` extraído.
- `apt/dm/`: los efectos del `freedoom2.wad` del paquete `freedoom`, cada uno en su `.wav` con su nombre (`dsmansit.wav`…).

Las licencias, en `sounds/CREDITOS.md`. Una fuente nueva: solo con licencia libre para usar y cambiar (CC0, dominio público, MIT, BSD), y
apuntada allí.

## Para que un sonido encaje

- **Volumen**: con los MP3 del usuario al lado. Avisos cortos, de −13 a −17; golpes y voces, de −10 a −14; clics de menú, −22 o menos.
- **Avisos**: en Re mayor, como el resto; suenan siempre a su tono (`cue` en `src/audio/catalog.ts`).
- **Lo que se repite**, con dos o tres versiones: `nombre`, `nombre-2`, `nombre-3`. El juego las turna.
- **Bucles**: `loop=True` y `looped()`; el final empalma con el principio.
- El golpe, en el primer milisegundo: nada de silencio delante.
