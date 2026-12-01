// Lo que entiende el mando, dicho en el suelo (src/core/ctrl-echo.ts): solo los cambios, con margen para no ir y venir.
import { describe, expect, it } from 'vitest';
import { ECHO, echo, EchoTrack } from '../../src/core/ctrl-echo';

describe('lo que entiende el mando', () => {
  it('dice cada cosa una vez (cada una, con su número para repintar)', () => {
    const n = ECHO.n;
    echo('Acelerón · marcha 2', '#c8ff3a');
    expect(ECHO).toMatchObject({ text: 'Acelerón · marcha 2', col: '#c8ff3a', n: n + 1 });
  });
  it('un mando con estados: solo los cambios, y con margen (un vaivén cerca del borde no lo repite)', () => {
    const T = new EchoTrack(), said: (string | null)[] = [];
    for (const v of [0, 0.6, 0.45, 0.55, 0.6, 0.1, -0.7, -0.6, 0]) said.push(T.step(v, 0.5, 0.25, 'derecha', 'izquierda', 'recto'));
    expect(said.filter(Boolean)).toEqual(['derecha', 'recto', 'izquierda', 'recto']);
  });
});
