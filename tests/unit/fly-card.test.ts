/** La chuleta del vuelo (src/ui/fly-card.ts): sale volando en la Travesía y en el parapente, con lo de cada forma. */
import { describe, expect, it } from 'vitest';
import { flyCardOf, type FlyCardIn } from '../../src/ui/fly-card.js';

const base: FlyCardIn = { mode: 'trek', exercise: 'pushup', trekFly: true, flyMap: '', flyAlt: 0, trekAuto: false, barPara: '' };

describe('la chuleta del vuelo', () => {
  it('solo volando: la Travesía en plancha volando y el parapente', () => {
    expect(flyCardOf({ ...base, trekFly: false })).toBeNull();
    expect(flyCardOf({ ...base, mode: 'combat' })).toBeNull();
    expect(flyCardOf({ ...base, mode: 'bars', exercise: 'row' })).toBeNull();
  });

  it('de pie sobre el mapa: las piernas son el motor (sin mapa, la Travesía de siempre: sin chuleta)', () => {
    expect(flyCardOf({ ...base, exercise: 'squat', trekFly: false })).toBeNull();
    const S = flyCardOf({ ...base, exercise: 'squat', trekFly: false, flyMap: 'map' })!;
    expect(S.title).toBe('VOLAR DE PIE');
    expect(JSON.stringify(S.rows)).toContain('Zancada a un lado');
    expect(JSON.stringify(S.rows)).toContain('Burpee');
    expect(JSON.stringify(flyCardOf({ ...base, exercise: 'lunge', trekFly: false, flyMap: 'map' }))).toContain('Tronco a un lado');
    expect(S.rows.length).toBeLessThanOrEqual(7);
  });

  it('cada forma, sus gestos', () => {
    const t = (I: Partial<FlyCardIn>): string => JSON.stringify(flyCardOf({ ...base, ...I }));
    expect(t({})).toContain('un aletazo: subes');
    expect(t({ flyAlt: 3 })).toContain('a media, recto');
    expect(t({ flyAlt: 3, flyMap: 'map' })).toContain('a media, recto');
    expect(t({ flyMap: 'map' })).toContain('planeas');
    expect(t({})).toContain('Levanta un brazo');
    expect(t({ flyAlt: 2 })).toContain('aletazo');
    expect(t({ flyMap: 'map' })).toContain('subida brusca');
    expect(t({ mode: 'bars', exercise: 'row', barPara: 'madrid' })).toContain('acelerón');
    expect(t({ mode: 'bars', exercise: 'row', barPara: 'sky' })).toContain('corazón');
    for (const I of [{}, { flyMap: 'map' }, { mode: 'bars', exercise: 'row', barPara: 'sky' }]) expect(flyCardOf({ ...base, ...I })!.rows.length).toBeLessThanOrEqual(7);
  });
});
