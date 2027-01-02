/**
 * Los menús de RepArena (src/70_game.js: lobbyMenu, optionsMenu, foesRows, armsRows, lobbyExRows, soundRows, sceneRows, settingsRows, pauseMenu, endMenu; src/73_career.js: progRows, goalTiles, goalSide;
 * src/79_perks.js: perkMenu), portados con los datos de RepArena XR (opción B del usuario, PR 31). Cada uno es una lista de
 * filas que pinta openMenu (src/ui/ra/menu-core.ts).
 */
import { AdditiveBlending, Group, Vector3, type Mesh, type MeshBasicMaterial } from '@iwsdk/core';
import { BODY_NOTE, EX_NAMES, EX_SHORT, MODE_COL, MODE_EX, MODE_NAMES, RANKS } from '../../core/catalog.js';
import { FIELD, SCHEMA } from '../../core/schema.js';
import { comboKnown, fieldShown, fieldVisible, menuFull, nLives, nWaves, rankIdx, rankName, setSetting, speedKey, devEye } from '../../core/settings.js';
import { num, on, settings } from '../../core/values.js';
import { markName, markNow } from '../../core/mark-now.js';
import { menuTxt } from '../../core/marks.js';
import { GAME, HOOKS, MAPPILOT } from '../../core/state.js';
import { tiltOfGaze } from '../../modes/bars/para.js';
import { foeList, isCombat } from '../../core/rules.js';
import { devFoe } from '../../combat/foes.js';
import { DEV, devTap } from '../../core/dev.js';
import { CAMP_N, CAMP_REG, CAMPAIGN, campId, LOOKS, PROG_COL, type LookKey } from '../../core/career.js';
import { career, openChest, progressNow, setLook } from '../../combat/career-hub.js';
import type { Summary } from '../../core/run.js';
import { PLAY_MODES, playableEx } from '../../core/playable.js';
import { settingsGroups, groupName, NOT_HERE } from '../fields.js';
import { uiPrefs, uiSave } from '../../page/dom.js';
import { resetGroup } from '../../page/form.js';
import { musicScreen, spWideRows, tempoRows } from '../screens/music-screens.js';
import { syncScreen, xferScreen } from '../screens/xfer-screens.js';
import { chestTxt, drawCampMap, drawChestKey, drawHoy, drawMark, drawWeek, drawXP, HOY_CHEST } from './career-draw.js';
import { drawSummary, SUM_CHIP, SUM_H } from './summary-draw.js';
import { MC, type FoeCard } from './kit.js';
import { ENV, GAP, hideMenu, lowAnchor, menuClose, menuOccluder, MW, openMenu, RO, UI, upTex, type Menu, type Row, type RowItem } from './menu-core.js';
import { fichaImg, fichasLoad, FICHAS, paintFicha } from './ex-cards.js';
import { CARD_H } from './kit.js';
import { Btn, cachedQuad, flatKeys, KEY_H } from './btn.js';
import { SND } from '../../audio/sound.js';
import { daysTxt, restsTxt } from '../../core/days.js';

/** Lo que estos menús necesitan del juego (lo pone el sistema de los menús). */
export const MENU_ENV = {
  /** Salir de las gafas (o, en el ordenador, quitar la prueba). */
  exit: (): void => {},
  /** Entrar en VR (en el ordenador, si el navegador puede). */
  enterVR: null as null | (() => void),
  /** La nitidez en las gafas (propia de RepArena XR): las opciones, la elegida y cómo cambiarla. */
  quality: { labels: [] as string[], cur: 0, set: (_i: number): void => {}, note: '' },
  /** Lo que la pausa cuenta además (las mejoras que llevas y los últimos avisos). */
  pauseInfo: { perks: '', warns: '' },
};

// Los colores de RepArena (SES_COL, DIFF_COL, EX_COL; los de los modos, MODE_COL, en core/catalog.ts)
const SES_COL = '#b9a6ff', DIFF_COL = '#5ab8ff', EX_COL = '#e4e8f2', MODE_BOX = '#8c86b4';
const SES_SOON = 'Las sesiones llegan más adelante';
const exName = (x: string): string => EX_SHORT[x] || EX_NAMES[x] || x;

/** Lo que se recuerda de los menús (RepArena: LOBBY y PROG, en reparena3-ui). */
const LOBBY = { opt: String(uiPrefs().lobbyOpt || 'foes'), foe: '', tab: String(uiPrefs().tab || 'partida'), resetArm: '' };
const PROG = { tab: String(uiPrefs().prog || 'lvl'), lv: 0, reg: -1 };

const say = (t: string, col = '#ffd166', s = 2): void => HOOKS.say(t, col, s, true);

// ---------------------------------------------------------------- el principal

/** El modo y el ejercicio: los que se pueden jugar (si el guardado no vale en este modo, el primero que haya). */
function pickMode(m: string): void {
  if (!PLAY_MODES.includes(m)) {
    say('Aún no está');
    return;
  }
  if (settings.mode !== m) setSetting('mode', m);
  const ex = playableEx(m, settings.exercise);
  if (ex !== settings.exercise) setSetting('exercise', ex);
}

// Los ejercicios del modo, en fichas con su cortinilla (modelo A del usuario: se aciertan bien con el rayo), y lo que le
// toca: la barra o las paralelas en Barras. `cw`: el ancho de la columna donde van (m de la bandeja)
function lobbyExRows(again: () => void, cw = MW): Row[] {
  const list = (MODE_EX[settings.mode] ?? []).slice(), per = Math.min(4, list.length), rows: Row[] = [];
  const fw = (cw - GAP * (per - 1)) / per, fh = Math.max(0.055, fw * 0.72);
  fichasLoad(import.meta.env.BASE_URL);
  for (let i = 0; i < list.length; i += per) {
    const items: RowItem[] = list.slice(i, i + per).map((x) => {
      const img = fichaImg(settings.mode, x), name = exName(x), st = x === settings.exercise ? 'sel' : '';
      return {
        label: name,
        style: st ? 'selected' : 'normal',
        tint: EX_COL,
        psig: `ficha|${settings.mode}|${x}|${img ? 1 : 0}|${st}`,
        paint: (c: CanvasRenderingContext2D, W: number, H: number, tc: string) => paintFicha(c, W, H, tc, name, img, st),
        onPress: () => {
          setSetting('exercise', x); // (y salen sus ajustes, los de la última vez: src/core/settings.ts, comboLoad)
          again();
        },
      };
    });
    while (items.length < per && list.length > per) items.push({ sep: true, blank: true }); // (la última fila, con las fichas del mismo ancho)
    rows.push({ t: 'btns', h: fh, items });
  }
  if (settings.mode === 'bars') {
    const row = settings.exercise === 'row', n = row ? 'las paralelas' : 'la barra';
    rows.push(
      // (se colocan solas al colgarte, cada vez: pedido del usuario; colocarlas a mano queda para quien quiera)
      { t: 'btns', items: [{ label: `Colocar ${n} a mano`, style: 'normal', onPress: () => HOOKS.placeEq() }] },
      { t: 'text', text: `${row ? 'Las paralelas se colocan solas al agarrarte' : 'La barra se coloca sola al colgarte'}: mira tus manos`, color: '#a49fc8' },
    );
  }
  return rows;
}

/** Lo que enseña la columna HOY (si no cambia, su dibujo guardado vale). */
function careerSig(): string {
  const K = career(), P = progressNow();
  return JSON.stringify([K.chest(), P.streak, P.rests, P.trainedToday, K.lvlOf()]);
}

/** Abre el cofre del día: suena, el premio sale de él flotando y un aviso grande dice qué te ha tocado (un color: ya lo llevas).
 * from: la tecla pulsada; again: rehace el menú. Si aún no toca, dice lo que falta. */
function chestPress(from: Mesh, again: () => void): void {
  const B = career().chest();
  if (B.state !== 'ready') {
    say(B.state === 'open' ? 'El cofre de hoy ya está abierto: mañana, otro' : `Entrena ${B.left} min más y se abre`, '#ffd166', 2.5);
    return;
  }
  const at = from.localToWorld(new Vector3(0, 0, 0.04)), P = openChest();
  if (!P) return;
  const hex = '#' + P.hex.toString(16).padStart(6, '0');
  SND.chest(at);
  HOOKS.prize(at, [{ icon: P.look ?? 'perk', text: P.look ? P.label.replace(/^.*: /, '') : `+${P.xp} XP`, color: hex }]);
  HOOKS.trophy('¡COFRE ABIERTO!', P.look ? `${P.label} · ya lo llevas puesto` : P.label, hex);
  again();
}

// La columna «HOY», a la izquierda del menú principal (se va con él): la meta, el cofre —una tecla de verdad, que brilla cuando te
// espera—, la racha y el nivel
const HOY_W = 0.36, HOY_H = 0.52;
function goalSide(m: Menu, again: () => void): void {
  // (un dibujo guardado: si no ha cambiado nada, rehacer el menú no la vuelve a pintar ni a subir)
  const q = cachedQuad('hoy|' + careerSig(), HOY_W, HOY_H, (512 * 1.5) / HOY_W, (c, W, H) => {
    c.scale(1.5, 1.5);
    drawHoy(c, W / 1.5, H / 1.5);
  });
  const x = -MW / 2 - 0.03 - HOY_W / 2, y = m.H / 2 - HOY_H / 2;
  q.position.set(x, y, 0);
  q.renderOrder = RO.menu;
  (m.group as Group).add(q);
  menuOccluder(q, HOY_W, HOY_H);
  const B = career().chest(), ready = B.state === 'ready', w = HOY_W - 0.04, h = HOY_H * HOY_CHEST.h, ky = y + HOY_H * (0.5 - HOY_CHEST.y), [big, small] = chestTxt(B);
  const b = new Btn(`Cofre: ${big} ${small}`, w, h, () => chestPress(b.mesh, again), { fill: '#ffd166', style: ready ? 'selected' : 'normal', psig: `cofre|${B.state}|${B.left}`, paint: (c, W, H, tc) => drawChestKey(c, W, H, tc, B) });
  b.mesh.position.set(x, ky, 0.003);
  b.mesh.renderOrder = RO.widget;
  (m.group as Group).add(b.mesh);
  flatKeys([b], KEY_H / m.group.scale.x);
  m.widgets.push(b);
  if (ready) {
    // el resplandor: late detrás de la tecla (solo cambian su tamaño y su luz: no se repinta nada)
    const glow = cachedQuad('cofre-luz', w + 0.1, h + 0.1, 512, (c, W, H) => {
      c.filter = 'blur(16px)';
      c.fillStyle = '#ffd166';
      c.fillRect(W * 0.13, H * 0.26, W * 0.74, H * 0.48);
    }), mat = glow.material as MeshBasicMaterial;
    mat.blending = AdditiveBlending;
    mat.depthWrite = false;
    mat.alphaTest = 0;
    glow.position.set(x, ky, 0.001);
    glow.renderOrder = RO.menu + 0.6;
    (m.group as Group).add(glow);
    let t = 0;
    m.tick = (dt) => {
      t += dt;
      const k = 0.5 + 0.5 * Math.sin(t * 4);
      mat.opacity = 0.35 + 0.65 * k;
      glow.scale.setScalar(1 + 0.05 * k);
      // (y cada tres segundos, un meneo: algo quiere salir)
      const u = t % 3;
      b.mesh.rotation.z = u < 0.5 ? 0.035 * Math.sin(u * 38) * (1 - u / 0.5) : 0;
    };
  }
  upTex(m.group);
}

// Las pestañas de arriba del menú grande (modelo A del usuario): Jugar (el principal) y las de Opciones, y en las gafas «✕
// Cerrar» (el menú se va y lo trae el botón MENÚ de la muñeca)
function optTabs(): [string, string, string][] {
  return [...(isCombat() ? [['foes', 'Rivales y armas', MC.foes] as [string, string, string]] : armsAny() ? [['foes', 'Armas', MC.arms] as [string, string, string]] : []), ['prog', 'Progreso', PROG_COL], ['sound', 'Sonido', MC.sound], ['scene', 'Entorno', MC.scene], ['set', 'Ajustes', MC.set]];
}
function topTabs(cur: string): Row {
  const items: RowItem[] = [
    { label: 'Jugar', style: cur === 'play' ? 'selected' : 'normal', accent: '#ff8a3d', tint: '#ff8a3d', font: 0.44, onPress: () => cur !== 'play' && ((LOBBY.resetArm = ''), lobbyMenu()) },
    ...optTabs().map(([k, l, c2]) => ({ label: l, style: k === cur ? 'selected' : 'normal', accent: c2, tint: c2, font: 0.44, onPress: () => ((LOBBY.opt = k), uiSave('lobbyOpt', k), (LOBBY.resetArm = ''), optionsMenu()) })),
  ];
  if (ENV.inXR()) items.push({ sep: true, flex: 0.15 }, { label: '✕ Cerrar', style: 'ghost', flex: 0.9, font: 0.42, onPress: menuClose });
  return { t: 'btns', h: 0.055, items };
}

// Cómo será la ronda, en pocas palabras: el rango, las oleadas (o tramos) y las vidas y, debajo, lo que cambia la forma de jugar, si
// algo la cambia (volando, sobre qué mapa, la cuerda…): lo que se juega al pulsar EMPEZAR, como la última vez con este ejercicio
function lastLines(): string[] {
  const trek = settings.mode === 'trek', w = nWaves(), waves = num('toFail') ? 'al fallo' : w ? `${w} ${trek ? 'tramos' : 'oleadas'}` : trek ? 'tramos sin fin' : 'oleadas sin fin';
  const l1 = [rankName(), waves, ...(trek || settings.mode === 'flow' ? [] : [nLives() ? `${nLives()} vidas` : 'vidas sin límite'])].join(' · ');
  const extra: string[] = [];
  const optName = (k: string): string => String((FIELD[k]?.opts ?? []).find((o) => o[0] === settings[k])?.[1] ?? '');
  if (trek && settings.exercise === 'pushup' && num('trekFly')) extra.push(settings.flyMap ? `volando sobre ${optName('flyMap').replace(/ \(.*$/, '')}` : 'volando');
  else if (trek && ['squat', 'lunge'].includes(String(settings.exercise)) && num('standFly') && settings.flyMap) extra.push(`volando de pie sobre ${optName('flyMap').replace(/ \(.*$/, '')}`);
  if (trek && num('trekAuto') && ['pushup', 'lunge'].includes(String(settings.exercise))) extra.push(settings.exercise === 'pushup' ? 'avance solo' : 'zancada estática');
  if (trek && num('trekHills')) extra.push('con cuestas');
  if (settings.mode === 'bars' && settings.exercise === 'row' && settings.barPara) extra.push(settings.barPara === 'sky' ? 'parapente: combate en el cielo' : 'parapente');
  else if (settings.mode === 'bars' && settings.exercise === 'row' && num('barRope') > 0) extra.push('aventura en la cuerda');
  return extra.length ? [l1, extra.join(' · ')] : [l1];
}
// Tu marca en lo que tienes puesto: la que hay que batir ('' con «Carrera contra tu marca» quitada o si en eso no hay marca)
function markLine(): string {
  const K = on('ghost') ? markNow() : null;
  return K ? menuTxt(K.mark, K.secs, K.full) : '';
}

// La columna de la derecha: EMPEZAR (siempre a la vista: elegir un ejercicio y pulsarlo juega con lo de la última vez), cómo
// será la ronda, la dificultad (galones, «Al fallo» y lo que marca el ojo del desarrollador) y salir
function lobbyPlayRows(again: () => void, start: () => void, last: string): Row[] {
  const fail = fieldVisible(FIELD.toFail), mark = markLine(), vr = MENU_ENV.enterVR;
  const rows: Row[] = [
    { t: 'btns', h: 0.12, items: [{ label: last ? 'OTRA RONDA' : 'EMPEZAR', style: 'primary', font: 0.42, onPress: start }] },
    ...lastLines().map((text, i) => ({ t: 'text' as const, text, color: i ? '#a49fc8' : '#eeeaff' })),
    ...(mark ? [{ t: 'text' as const, text: mark, color: '#ffd166' }] : []),
    ...(last ? [{ t: 'text' as const, text: last, color: '#a49fc8' }] : []),
    { t: 'btns', h: 0.05, items: RANKS.map(([v], i) => ({ label: '', badge: i, style: i === rankIdx() ? 'selected' : 'normal', tint: DIFF_COL, onPress: () => (setSetting('rank', v), again()) })) },
    ...(fail ? [{ t: 'btns' as const, h: 0.045, items: [{ label: 'Al fallo (sin fin)', font: 0.42, style: num('toFail') ? 'selected' : 'normal', tint: DIFF_COL, onPress: () => (setSetting('toFail', num('toFail') ? 0 : 1), again()) }] }] : []),
  ];
  const eyeF = menuFull() ? [speedKey() ?? '', settings.mode === 'arcs' ? 'arcMax' : settings.mode === 'bars' && settings.exercise === 'hang' ? 'hangInc' : 'repsWave'] : devEye();
  for (const key of eyeF) if (FIELD[key] && fieldVisible(FIELD[key]) && key !== 'toFail') rows.push({ t: 'field', key, after: FIELD[key].relayout ? again : undefined });
  rows.push({ t: 'btns', h: 0.045, items: [vr ? { label: 'Entrar en VR', style: 'primary', font: 0.42, onPress: vr } : { label: 'Salir del juego', style: 'danger', font: 0.42, onPress: () => MENU_ENV.exit() }] });
  return rows;
}

/** El menú principal (modelo A del usuario: en las gafas, la pantalla grande a distancia): arriba, las pestañas (Jugar y las de
 * Opciones); a la izquierda, el modo y el ejercicio en fichas con su cortinilla; a la derecha, EMPEZAR con
 * lo de la última vez de ese ejercicio y la dificultad; abajo, Spotify. A la izquierda del menú, la columna «HOY». */
export function lobbyMenu(last = ''): void {
  const again = (): void => lobbyMenu(last);
  const bars = settings.mode === 'bars', start = (): void => (bars && !HOOKS.eqPlaced() ? HOOKS.placeEq(`Antes de empezar, coloca ${settings.exercise === 'row' ? 'las paralelas' : 'la barra'}`) : HOOKS.startRound());
  const modes: RowItem[] = [
    ...Object.entries(MODE_NAMES).map(([v, l]) => ({ label: l, style: PLAY_MODES.includes(v) ? (v === settings.mode ? 'selected' : 'normal') : 'ghost', fill: PLAY_MODES.includes(v) ? MODE_COL[v] : undefined, font: 0.44, onPress: () => (pickMode(v), again()) })),
    { label: 'Sesiones', style: 'ghost', font: 0.44, onPress: () => say(SES_SOON) },
  ];
  // (las columnas: 60 % y 40 % del ancho, como en openMenu: lo que queda tras los huecos y su margen)
  const FR = [0.6, 0.4], colW = (MW - 0.044 - GAP * 2) * FR[0] - 0.024;
  const known = comboKnown();
  const rows: Row[] = [
    topTabs('play'),
    {
      t: 'cols',
      fr: FR,
      lw: [0.165, 0.12], // (a la derecha, la etiqueta de los ajustes más corta: si no, no cabía su valor)
      titles: [`Modo y ejercicio · ${MODE_NAMES[settings.mode]}`, known ? 'Como la última vez' : 'Tu ronda'],
      colors: [MODE_COL[settings.mode] || MODE_BOX, DIFF_COL],
      cols: [
        [{ t: 'btns', h: 0.05, items: modes }, ...lobbyExRows(again, colW).filter((r) => r.t !== 'field' || fieldVisible(FIELD[r.key]))],
        lobbyPlayRows(again, start, last),
      ],
    },
    ...spWideRows(), // (Spotify: lo que suena y sus mandos, si está conectado; RepArena: spWideRows)
  ];
  const m = openMenu(rows, { noClose: true }, 'lobby');
  m.rebuild = again;
  goalSide(m, again); // (a la izquierda, la columna «HOY»)
  // (las fichas de este modo, cuando llegan sus imágenes: el menú se rehace una vez)
  FICHAS.onReady = (mode) => {
    if (UI.menu === m && mode === settings.mode) again();
  };
}

// ---------------------------------------------------------------- Opciones

const FOE_PFX: Record<string, string> = { foesGate: 'g:', foesHatch: 'h:', foesFly: 'f:' }, FOE_CARD_COLS = 6;
function foeCardRows(key: string): Row[] {
  const items: FoeCard[] = (FIELD[key].opts ?? []).map(([v, lab]) => {
    const d = devFoe(FOE_PFX[key] + v);
    return { v: String(v), name: String(lab).replace(' (jefe)', ''), pic: String(v), hp: d.hp, str: d.str, boss: v === 'dragon' };
  });
  return [{ t: 'cards', key, cols: FOE_CARD_COLS, items, h: Math.ceil(items.length / FOE_CARD_COLS) * (CARD_H + GAP) - GAP }];
}
const armsAny = (): boolean => SCHEMA.some((f) => f.g === 'armas' && fieldVisible(f));
const armsRows = (again: () => void): Row[] => SCHEMA.filter((f) => f.g === 'armas' && fieldShown(f)).map((f) => ({ t: 'field' as const, key: f.key, after: f.relayout ? again : undefined }));
// Rivales: cada grupo (de las compuertas, de las trampillas, voladores) en su pestaña, con una ficha por enemigo; con
// arms, las armas en otra pestaña
function foesRows(again: () => void, arms = false): Row[] {
  const tabs: [string, string][] = ['foesGate', 'foesHatch', 'foesFly'].filter((k) => FIELD[k] && fieldVisible(FIELD[k])).map((k) => [k, FIELD[k].short || FIELD[k].label]), ar = arms ? armsRows(again) : [];
  if (ar.length) tabs.push(['arms', 'Armas']);
  if (!tabs.some((t) => t[0] === LOBBY.foe)) LOBBY.foe = tabs.length ? tabs[0][0] : '';
  const rows: Row[] = [{ t: 'field', key: 'foeKind', after: again }];
  if (tabs.length > 1) rows.push({ t: 'tabs', items: tabs.map(([k, l]) => ({ label: l, on: k === LOBBY.foe, onPress: () => ((LOBBY.foe = k), again()) })) });
  if (LOBBY.foe === 'arms') rows.push(...ar);
  else if (LOBBY.foe) rows.push(...foeCardRows(LOBBY.foe), { t: 'text', text: 'Escudo: su resistencia (disparos que aguanta) · Rayo: su fuerza (vidas que te quita)', color: '#a49fc8' });
  void foeList;
  return rows;
}

// La parte Progreso: el nivel con tus colores, y tu meta del día con la semana (y la campaña, si no estuviera escondida)
function progRows(again: () => void): Row[] {
  const c = career(), rows: Row[] = [];
  const tabs: [string, string][] = [['lvl', 'Nivel y colores'], ['week', 'Meta, racha y marca'], ...(CAMPAIGN ? [['camp', 'Campaña'] as [string, string]] : [])];
  if (!tabs.some(([k]) => k === PROG.tab)) PROG.tab = 'lvl';
  rows.push({ t: 'tabs', items: tabs.map(([k, l]) => ({ label: l, on: k === PROG.tab, onPress: () => ((PROG.tab = k), uiSave('prog', k), again()) })) });
  if (PROG.tab === 'lvl') {
    const L = c.lvlOf();
    rows.push({ t: 'canvas', h: 0.1, text: `Nivel ${L.n} · ${c.titleOf(L.n)} · ${L.into} / ${L.need} XP`, draw: (cc, x, y, w, h) => drawXP(cc, x, y, w, h) });
    for (const k of Object.keys(LOOKS) as LookKey[]) {
      const O = LOOKS[k].opts, per = Math.ceil(O.length / Math.ceil(O.length / 3)); // (de tres en tres como mucho: si no, no se leen)
      for (let i = 0; i < O.length; i += per)
        rows.push({ t: 'choice', label: i ? '' : LOOKS[k].name, value: c.lookOpt(k)[0], opts: O.slice(i, i + per).map((o) => [o[0], c.lookOwn(k, o[0]) ? o[1] : 'En un cofre', !c.lookOwn(k, o[0])]), onPick: (v) => (setLook(k, String(v)), again()) });
    }
    const left = c.lockedLooks().length;
    rows.push({ t: 'text', text: `Cada repetición da experiencia (las perfectas, el doble). ${left ? 'Los colores salen del cofre del día' : 'Ya tienes todos los colores'}, y solo se ven`, color: '#a49fc8' });
  } else if (PROG.tab === 'camp') {
    const id = campId(settings.mode, settings.exercise), C = c.campOf(id), sel = Math.max(1, Math.min(CAMP_N, PROG.lv || C.at)), reg = PROG.reg >= 0 ? PROG.reg : Math.floor((sel - 1) / 5);
    rows.push({ t: 'canvas', h: 0.2, text: `Campaña de ${EX_NAMES[settings.exercise]} en ${MODE_NAMES[settings.mode]} · ${CAMP_REG[reg][0]}`, draw: (cc, x, y, w, h) => drawCampMap(cc, x, y, w, h, reg, sel) });
    rows.push({
      t: 'btns',
      items: [0, 1, 2, 3, 4].map((i) => {
        const lv = reg * 5 + i + 1, open = lv <= C.at;
        return { label: i === 4 ? `${lv} Jefe` : String(lv), style: !open ? 'ghost' : lv === sel ? 'selected' : 'normal', onPress: () => open && ((PROG.lv = lv), (PROG.reg = reg), again()) };
      }),
    });
    rows.push({
      t: 'btns',
      items: [
        { label: '◀ Región', style: reg > 0 ? 'normal' : 'ghost', onPress: () => reg > 0 && ((PROG.reg = reg - 1), again()) },
        { label: `Jugar nivel ${sel}`, style: 'primary', flex: 2, onPress: () => HOOKS.campPlay(sel) },
        { label: 'Región ▶', style: reg < CAMP_REG.length - 1 ? 'normal' : 'ghost', onPress: () => reg < CAMP_REG.length - 1 && ((PROG.reg = reg + 1), again()) },
      ],
    });
    const L = c.campLv(sel);
    rows.push({ t: 'text', text: `Nivel ${sel}: ${RANKS[L.r][1].toLowerCase()}, ${L.waves} oleadas${L.boss && isCombat() ? ', con jefe' : ''} · ${exName(settings.exercise)} en ${MODE_NAMES[settings.mode]}`, color: '#a49fc8' });
  } else {
    const P = progressNow();
    rows.push({ t: 'field', key: 'goalMin', after: again });
    rows.push({ t: 'canvas', h: 0.17, draw: drawWeek });
    rows.push({ t: 'text', text: P.streak ? `Racha: ${daysTxt(P.streak)} · la mejor, ${daysTxt(P.best)}. ${restsTxt(P)}` : 'Tu racha: los días que entrenas, con dos descansos por semana sin perderla', color: '#ffb36b' });
    // tu marca en la ronda que tienes puesta, y cómo has ido mejorando
    const K = markNow();
    if (K) rows.push({ t: 'canvas', h: 0.15, text: JSON.stringify([K.id, K.mark?.s, K.mark?.up, K.mark?.h]), draw: (cc, x, y, w, h) => drawMark(cc, x, y, w, h, markName(K.id), K.mark, K.secs) });
  }
  void PROG_COL;
  return rows;
}
/** Abre Opciones → Progreso en esa parte . */
export function progressOpen(tab: string): void {
  PROG.tab = tab;
  uiSave('prog', tab);
  if (tab === 'camp') {
    PROG.lv = 0;
    PROG.reg = -1;
  }
  LOBBY.opt = 'prog';
  optionsMenu();
}

// Todo lo que suena: la música (con su pantalla), el ritmo y los volúmenes
function soundRows(again: () => void, back: () => void): Row[] {
  const beat = (FIELD.bpm.modes ?? []).includes(settings.mode); // (también en Arcos: el ritmo ya mandaba allí, pero desde aquí no se podía marcar)
  return [
    { t: 'btns', items: [{ label: 'Música (Spotify) y ritmo  ▸', accent: MC.sound, onPress: () => musicScreen(back) }] },
    ...(beat ? (tempoRows(again) as Row[]) : [{ t: 'text' as const, text: 'El ritmo de la música se nota en Combate, Arcos, Toques y Flow', color: '#a49fc8' }]),
    ...SCHEMA.filter((f) => f.g === 'sonido' && fieldShown(f)).map((f) => ({ t: 'field' as const, key: f.key, after: f.relayout ? again : undefined })),
  ];
}
// Dónde juegas: la nitidez (propia de RepArena XR) y el entorno
function sceneRows(again: () => void): Row[] {
  const Q = MENU_ENV.quality;
  return [
    { t: 'choice', label: 'Nitidez en las gafas', value: Q.cur, opts: Q.labels.map((l, i) => [i, l]), onPick: (v) => (Q.set(Number(v)), again()) },
    ...(Q.note ? [{ t: 'text' as const, text: Q.note, color: '#a49fc8' }] : []),
    ...SCHEMA.filter((f) => f.g === 'entorno' && !NOT_HERE.has(f.key) && fieldShown(f)).map((f) => ({ t: 'field' as const, key: f.key, after: f.relayout ? again : undefined })),
  ];
}
// Ajustes: los grupos en pestañas (de 4 en 4), sus campos, pasar a otro aparato, sincronizar y restablecer
function settingsRows(go: (g: string) => void, back: (() => void) | null): Row[] {
  const groups = settingsGroups();
  if (!groups.includes(LOBBY.tab)) LOBBY.tab = groups[0] ?? 'partida';
  const tab = LOBBY.tab, rows: Row[] = [], per = back ? 8 : 4;
  for (let k = 0; k < groups.length; k += per) rows.push({ t: 'tabs', items: groups.slice(k, k + per).map((g) => ({ label: groupName(g), on: g === tab, onPress: () => go(g) })) });
  if (tab === 'ejercicio') rows.push({ t: 'text', text: BODY_NOTE, color: '#a49fc8' });
  for (const f of SCHEMA) if (f.g === tab && fieldShown(f) && !NOT_HERE.has(f.key)) rows.push({ t: 'field', key: f.key, after: f.relayout ? () => go(tab) : undefined });
  if (DEV.on) {
    const simple = !menuFull();
    rows.push({ t: 'btns', items: [{ label: simple ? 'Ver todos los ajustes (menú completo)' : 'Ver solo lo del jugador', onPress: () => (setSetting('menuLevel', simple ? 'full' : 'simple'), go(tab)) }] });
  }
  rows.push({ t: 'text', text: 'Toca el número para escribirlo · desliza o usa − y +', color: '#a49fc8' });
  if (tab === 'sistema') rows.push({ t: 'btns', items: [{ label: DEV.on ? 'Acerca de RepArena · desarrollador' : 'Acerca de RepArena', style: 'ghost', onPress: () => devTap() && go(tab) }] }); // (cinco toques: modo desarrollador)
  const armed = LOBBY.resetArm === tab, tn = groupName(tab), inGame = GAME.phase === 'playing', rb = (): void => go(tab);
  if (!inGame) rows.push({ t: 'btns', items: [{ label: 'A otro aparato (código)  ▸', accent: MC.prof, onPress: () => xferScreen(rb) }, { label: 'Sincronización  ▸', accent: MC.prof, onPress: () => syncScreen(rb) }] });
  rows.push({
    t: 'btns',
    items: [
      {
        label: armed ? `¿Restablecer ${tn}? Otra vez` : `Restablecer ${tn}`,
        style: armed ? 'danger' : undefined,
        onPress: () => {
          if (armed) {
            LOBBY.resetArm = '';
            resetGroup(tab);
            say(`${tn}: como venía`, '#3cf0c6', 1.6);
          } else LOBBY.resetArm = tab;
          go(tab);
        },
      },
      ...(back ? [{ label: 'Volver', style: 'primary', onPress: () => ((LOBBY.resetArm = ''), back()) }] : []),
    ],
  });
  return rows;
}

/** Opciones: todo lo que no está en el principal, en pestañas con su color; «Volver» deja el principal en el mismo sitio. */
export function optionsMenu(): void {
  const again = (): void => optionsMenu();
  const tabs = optTabs();
  if (!tabs.some((t) => t[0] === LOBBY.opt)) LOBBY.opt = tabs[0][0];
  const o = LOBBY.opt, col = tabs.find((t) => t[0] === o)![2];
  const body = o === 'foes' ? (isCombat() ? foesRows(again, armsAny()) : armsRows(again)) : o === 'prog' ? progRows(again) : o === 'sound' ? soundRows(again, again) : o === 'scene' ? sceneRows(again) : settingsRows((g) => ((LOBBY.tab = g), uiSave('tab', g), again()), null);
  // (las mismas pestañas que el principal: «Jugar» vuelve a él)
  const rows: Row[] = [topTabs(o), ...body.filter((r) => r.t !== 'field' || fieldVisible(FIELD[r.key]))];
  const m = openMenu(rows, { accent: col, noClose: true }, 'options');
  m.rebuild = again;
}

// Submenús de la pausa: sonido, entorno y ajustes; «Volver», a la pausa
function soundMenu(back: () => void): void {
  const again = (): void => soundMenu(back);
  const m = openMenu([{ t: 'title', text: 'SONIDO Y MÚSICA' }, ...soundRows(again, again), { t: 'btns', items: [{ label: 'Volver', onPress: back }] }], { accent: MC.sound }, 'pause');
  m.rebuild = again;
}
function sceneMenu(back: () => void): void {
  const again = (): void => sceneMenu(back);
  const m = openMenu([{ t: 'title', text: 'ENTORNO Y VISTA' }, ...sceneRows(again), { t: 'btns', items: [{ label: 'Volver', onPress: back }] }], { accent: MC.scene }, 'pause');
  m.rebuild = again;
}
function settingsMenu(back: () => void): void {
  const go = (g: string): void => ((LOBBY.tab = g), uiSave('tab', g), settingsMenu(back));
  const m = openMenu([{ t: 'title', text: 'AJUSTES' }, ...settingsRows(go, back)], { accent: MC.set }, 'pause');
  m.rebuild = () => settingsMenu(back);
}

// ---------------------------------------------------------------- la pausa, el resumen y las cartas

const PAUSE = { diag: false, gaze: false };
/** El parapente de Barras: ¿se juega? Y «Ajustar a mi mirada»: pone la inclinación del mapa a los grados a los que mirabas
 * colgado (de 5 en 5); `false`, si aún no se sabe (no te has colgado lo bastante). */
const paraOn = (): boolean => settings.mode === 'bars' && settings.exercise === 'row' && !!settings.barPara && !!FIELD.barParaTilt && fieldVisible(FIELD.barParaTilt);
/** ¿Un vuelo con asistente de calibración? (la Travesía volando en plancha o de pie sobre el mapa, y el parapente) */
const trekFlyOn = (): boolean => settings.mode === 'trek' && settings.exercise === 'pushup' && num('trekFly') > 0;
const standOn = (): boolean => settings.mode === 'trek' && (settings.exercise === 'squat' || settings.exercise === 'lunge') && num('standFly') > 0;
const calOn = (): boolean => trekFlyOn() || standOn() || paraOn();
/** El asistente, otra vez: sobre el recorrido, tras el próximo portal (o ya, antes del primer tramo); sobre el mapa y en el
 * parapente, ya. */
function calAgain(): void {
  if (paraOn()) HOOKS.paraCal();
  else HOOKS.flyCoach();
  HOOKS.toast(trekFlyOn() && !settings.flyMap && GAME.wave > 0 ? 'Calibrar los mandos: tras el próximo portal' : 'Calibrar los mandos', '#3cf0c6', 3);
}
const gazeLabel = (): string => (MAPPILOT.gaze < 0 ? 'Ajustar a mi mirada' : `Ajustar a mi mirada (${tiltOfGaze(MAPPILOT.gaze)}°)`);
function gazeTilt(): boolean {
  if (MAPPILOT.gaze < 0) return false;
  setSetting('barParaTilt', tiltOfGaze(MAPPILOT.gaze));
  return true;
}
const GAZE_WAIT = 'Cuélgate y rema unos segundos mirando como sueles: luego, este botón';
/** La pausa: cómo vas, seguir, las mejoras que llevas, los últimos avisos, los submenús, recolocarte y terminar. */
export function pauseMenu(): void {
  const bars = settings.mode === 'bars', P = MENU_ENV.pauseInfo;
  const m = openMenu(
    [
      { t: 'title', text: 'PAUSA' },
      { t: 'text', text: settings.exercise === 'hang' ? `${GAME.reps} s colgado · ${GAME.score} puntos` : `${GAME.reps} ${GAME.reps === 1 ? 'repetición' : 'repeticiones'} · ${GAME.kills} ${(bars ? 'reventado' : 'enemigo') + (GAME.kills === 1 ? '' : 's')} · ${GAME.score} puntos` },
      { t: 'btns', items: [{ label: 'Continuar', style: 'primary', onPress: () => HOOKS.resume(true) }], h: 0.08 },
      ...(P.perks ? [{ t: 'text' as const, text: P.perks, color: '#ffd166' }] : []),
      ...(P.warns ? [{ t: 'text' as const, text: P.warns, color: '#ff8a3d' }] : []),
      ...(PAUSE.diag ? [{ t: 'text' as const, text: 'Diagnóstico guardado: en la página del juego, «Descargar la caja negra» (o «Copiar el último»)', color: '#3cf0c6' }] : []),
      // («Manos: filtro nuevo», en pruebas: a mano en la pausa para comparar; vale al seguir)
      ...(fieldVisible(FIELD.handsNew) ? [{ t: 'field' as const, key: 'handsNew' }] : []),
      // (el parapente: la inclinación del mapa, que se nota al momento, y ponerla a donde mirabas colgado)
      ...(paraOn() ? [{ t: 'field' as const, key: 'barParaTilt' }, { t: 'btns' as const, items: [{ label: gazeLabel(), accent: '#3cf0c6', onPress: () => ((PAUSE.gaze = !gazeTilt()), pauseMenu()) }] }, ...(PAUSE.gaze ? [{ t: 'text' as const, text: GAZE_WAIT, color: '#ff8a3d' }] : [])] : []),
      // (los vuelos: el asistente de calibración de los mandos; sobre el recorrido, tras el próximo portal o, si aún no ha empezado
      // el primer tramo, ya; sobre el mapa y en el parapente, ya)
      ...(calOn() ? [{ t: 'btns' as const, items: [{ label: 'Calibrar los mandos', accent: '#3cf0c6', onPress: () => (calAgain(), HOOKS.resume()) }] }] : []),
      { t: 'btns', items: [{ label: 'Sonido  ▸', accent: MC.sound, onPress: () => soundMenu(pauseMenu) }, { label: 'Entorno  ▸', accent: MC.scene, onPress: () => sceneMenu(pauseMenu) }, { label: 'Ajustes  ▸', accent: MC.set, onPress: () => settingsMenu(pauseMenu) }] },
      { t: 'btns', items: [{ label: bars ? 'Volver a colgarme' : 'Recalibrar', accent: MC.body, onPress: () => (HOOKS.resume(), HOOKS.recalibrate()) }, { label: 'Guardar diagnóstico', onPress: () => (HOOKS.diagSave('con el botón de la pausa'), (PAUSE.diag = true), pauseMenu()) }] },
      { t: 'btns', items: [{ label: 'Terminar ronda', onPress: () => (HOOKS.resume(), HOOKS.endRound()) }, { label: 'Menú principal', onPress: () => (HOOKS.resume(), HOOKS.toLobby()) }, { label: 'Salir del juego', style: 'danger', onPress: () => (HOOKS.resume(), MENU_ENV.exit()) }] },
    ],
    { border: '#ffd166' },
    'pause',
  );
  m.rebuild = pauseMenu;
  PAUSE.diag = PAUSE.gaze = false; // (los avisos, solo esta vez)
}

// ---------------------------------------------------------------- la tira rápida de la muñeca

/** La tira rápida (modelo 3 del usuario): lo que se cambia sin parar la ronda. Su pestaña y cuándo se tocó por última vez (en
 * plancha se cierra sola si no la tocas). */
export const QUICK = { tab: '', pressT: 0 };
/** Lo de esta partida que se puede cambiar sobre la marcha (según lo que juegas). */
function quickFields(): string[] {
  const trek = settings.mode === 'trek', fly = trek && settings.exercise === 'pushup' && num('trekFly') > 0, stand = trek && ['squat', 'lunge'].includes(String(settings.exercise)) && num('standFly') > 0, map = (fly || stand) && !!settings.flyMap;
  const para = settings.mode === 'bars' && settings.exercise === 'row' && !!settings.barPara;
  const k: string[] = [];
  if (para) k.push('barParaTilt');
  if (map || (para && settings.barPara !== 'sky')) k.push('flyMapSharp', stand ? 'flyStandBank' : 'flyMapBank');
  else if (fly) k.push('flyGauges');
  else if (trek) k.push('trekCurves');
  if (settings.mode === 'combat' || settings.mode === 'touch' || settings.mode === 'arcs') k.push('ambient');
  k.push('handsNew');
  return k.filter((x) => FIELD[x] && fieldVisible(FIELD[x]));
}
/** Abre la tira rápida: de pie, sale de la muñeca; en plancha (`low`), en el suelo delante de las manos. Dos pestañas: la
 * música y esta partida (lo que se puede cambiar ahora), y abajo recolocarte y PAUSA (que abre el menú grande). */
export function quickMenu(low = false): void {
  const again = (): void => quickMenu(low);
  const touch = (f: () => void) => (): void => {
    QUICK.pressT = performance.now() / 1000;
    f();
  };
  const fields = quickFields();
  if (!QUICK.tab) QUICK.tab = fields.length ? 'game' : 'music';
  const tab = QUICK.tab, bars = settings.mode === 'bars';
  const rows: Row[] = [
    { t: 'title', text: tab === 'music' ? 'MÚSICA' : 'ESTA PARTIDA', h: 0.06 },
    { t: 'tabs', items: [
      { label: 'Música', on: tab === 'music', onPress: touch(() => ((QUICK.tab = 'music'), again())) },
      { label: 'Esta partida', on: tab === 'game', onPress: touch(() => ((QUICK.tab = 'game'), again())) },
    ] },
  ];
  if (tab === 'music') {
    const sp = spWideRows();
    if (sp.length) rows.push(...(sp as Row[]));
    else rows.push({ t: 'text', text: 'Spotify sin conectar: en el menú grande, Sonido → Música', color: '#a49fc8' });
    rows.push({ t: 'field', key: 'volume' });
  } else {
    if (!fields.length) rows.push({ t: 'text', text: 'Nada que cambiar en este ejercicio', color: '#a49fc8' });
    for (const k of fields) rows.push({ t: 'field', key: k, after: () => (QUICK.pressT = performance.now() / 1000) });
    if (calOn()) rows.push({ t: 'btns', items: [{ label: 'Calibrar los mandos', accent: '#3cf0c6', onPress: touch(() => (calAgain(), hideMenu())) }] });
    if (paraOn()) rows.push({ t: 'btns', items: [{ label: gazeLabel(), accent: '#3cf0c6', onPress: touch(() => (gazeTilt() ? again() : HOOKS.toast(GAZE_WAIT, '#ff8a3d', 4))) }] });
  }
  rows.push({ t: 'btns', h: 0.065, items: [
    { label: bars ? 'Volver a colgarme' : 'Recalibrar', accent: MC.body, onPress: touch(() => (HOOKS.resume(), HOOKS.recalibrate())) },
    { label: 'PAUSA', style: 'primary', font: 0.5, onPress: touch(() => (hideMenu(), HOOKS.pause())) },
  ] });
  QUICK.pressT = performance.now() / 1000;
  const m = openMenu(rows, { accent: '#3cf0c6', ...(low ? { anchor: lowAnchor(), low: true } : {}) }, 'quick');
  m.rebuild = again;
}

/** El resumen de la ronda (opción A): dónde acabó, el número grande, la medalla y las perfectas, tres casillas y un logro; y
 * «Otra ronda» y «Menú principal» (en la campaña, el nivel siguiente, repetirlo o el mapa). */
export function endMenu(S: Summary): void {
  const col = S.title === 'DERROTA' ? '#ff4a6a' : '#ffd166', F = S.fit;
  // (solo cuando toca, tras varias rondas con soltura o dos derrotas: otro rango para este ejercicio; se pulsa y, si te arrepientes,
  // otra vez)
  const fit = (f: NonNullable<Summary['fit']>): RowItem => ({
    label: f.done ? `Ya en ${rankName(f.to)}` : `${f.up ? 'Subir' : 'Bajar'} a ${rankName(f.to)}`,
    badge: rankIdx(f.to),
    style: f.done ? 'selected' : 'normal',
    fill: f.up ? '#ffd166' : DIFF_COL,
    onPress: () => {
      setSetting('rank', f.done ? f.from : f.to);
      f.done = !f.done;
      endMenu(S);
    },
  });
  const rows: Row[] = [
    { t: 'title', text: S.title, color: col },
    { t: 'canvas', h: SUM_H + (S.chip ? SUM_CHIP : 0), text: `${S.sub} · ${S.where} · ${S.got} ${S.unit}`, draw: (c, x, y, w, h) => drawSummary(S, c, x, y, w, h) },
    ...(S.camp
      ? [
          { t: 'btns' as const, items: [...(S.camp.next ? [{ label: `Nivel ${S.camp.next}`, style: 'primary', onPress: () => HOOKS.campPlay(S.camp!.next!) }] : []), { label: 'Repetir nivel', style: S.camp.next ? 'normal' : 'primary', onPress: () => HOOKS.campPlay(S.camp!.lv) }, { label: 'Mapa', onPress: () => progressOpen('camp') }] },
          { t: 'btns' as const, items: [{ label: 'Menú principal', onPress: () => lobbyMenu() }] },
        ]
      : [
          ...(career().chest().state === 'ready' ? [{ t: 'btns' as const, h: 0.08, items: [{ label: 'Abrir el cofre del día', style: 'selected', fill: '#ffd166', onPress: () => chestPress(chestKey(), () => endMenu(S)) }] }] : []),
          ...(F ? [{ t: 'btns' as const, items: [fit(F)] }] : []),
          { t: 'btns' as const, items: [{ label: 'Otra ronda', style: 'primary', onPress: () => HOOKS.startRound() }, { label: 'Menú principal', onPress: () => lobbyMenu() }] },
        ]),
  ];
  const m = openMenu(rows, { accent: col }, 'summary');
  const chestKey = (): Mesh => m.widgets.find((w) => w.kind === 'btn' && (w as Btn).label.startsWith('Abrir el cofre'))?.mesh ?? (m.widgets[0].mesh);
  m.rebuild = () => endMenu(S);
}

/** Las cartas de mejora (RepArena: perkMenu): la oleada siguiente espera a que elijas. */
export function perkMenu(cards: { name: string; desc: string; col: string }[], pick: (i: number) => void): void {
  const rows: Row[] = [{ t: 'title', text: 'ELIGE UNA MEJORA', color: '#ffd166' }, { t: 'text', text: 'Dura lo que queda de ronda. La oleada siguiente espera a que elijas', color: '#a49fc8' }];
  cards.forEach((k, i) => rows.push({ t: 'btns', items: [{ label: k.name, accent: k.col, onPress: () => pick(i) }], h: 0.075 }, { t: 'text', text: k.desc }));
  const m = openMenu(rows, { accent: '#ffd166' }, 'perks');
  m.perks = true;
  m.rebuild = () => perkMenu(cards, pick);
}
/** Quita las cartas (si son lo que se ve). */
export function perkClose(): void {
  if (UI.menu?.perks) hideMenu();
}
