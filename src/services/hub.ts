/**
 * Los servicios del juego, uno de cada (la página y el juego los comparten): pasar datos por código y la sincronización
 * (src/services/xfer.ts), con el navegador de verdad (`fetch`, `crypto`, el guardado, el reloj). La música, el tempo y el
 * pulso se suman aquí cuando llegan. Se crean la primera vez que se piden, para no gastar nada si no se usan.
 */
import { BEAT, bpmExact } from '../core/beat-hub.js';
import { MARK_KEY } from '../core/marks.js';
import { setStoreHook, setSetting, store } from '../core/settings.js';
import { HOOKS } from '../core/state.js';
import { num } from '../core/values.js';
import { PICK_KEY } from '../audio/picks.js';
import { setMusicPlaying } from '../audio/sound.js';
import { Bpm, browserJsonp } from './bpm.js';
import { Spotify, type SpotifyEnv, type SpState } from './spotify.js';
import { exSongs } from '../core/dev.js';
import { makeBrowserPulseEnv, Pulse } from './pulse.js';
import { SYNC_DB, Sync, Xfer, XFER_KEYS, type XferEnv } from './xfer.js';
import { CESIUM_KEY, MAP_PLACE_KEY } from '../modes/trek/map/map-key.js';
import { XR_COMBO_KEY, XR_STORE_KEY } from '../core/settings.js';

/** Lo que se pasa y se sincroniza: lo de RepArena (las mismas claves) y lo de RepArena XR que tiene que llegar a los otros
 * aparatos: sus ajustes propios (el vuelo, la ciudad del mapa…) y la clave de Cesium ion (pedido del usuario: la pegó en el
 * móvil y no llegaba a las gafas). Todo va cifrado con tu código. */
const SYNC_KEYS: readonly string[] = [...XFER_KEYS, XR_STORE_KEY, XR_COMBO_KEY, CESIUM_KEY, MAP_PLACE_KEY, PICK_KEY, MARK_KEY];

const xferEnv = (): XferEnv => ({
  keys: SYNC_KEYS,
  fetch: (url, init) => fetch(url, init as RequestInit) as unknown as ReturnType<XferEnv['fetch']>,
  store: (k, v) => store(k, v),
  local: globalThis.localStorage,
  crypto: globalThis.crypto,
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  reload: () => location.reload(),
  inXR: () => !!(globalThis as { __xrOn?: boolean }).__xrOn,
  userAgent: () => (/Quest|OculusBrowser/i.test(navigator.userAgent) ? 'las gafas' : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'el móvil' : 'el ordenador'),
});

let X: Xfer | null = null, S: Sync | null = null;

/** Pasar datos por código (8 cifras). */
export function xfer(): Xfer {
  return (X ??= new Xfer(xferEnv()));
}
/** La sincronización con un código fijo (16 cifras). Al crearla, engancha el guardado: cada cambio apunta su hora. */
export function sync(): Sync {
  if (!S) {
    S = new Sync(xferEnv(), xfer());
    setStoreHook((k, old) => S?.touch(k, old));
    S.armReady(); // (lo guardado al arrancar no cuenta como cambio tuyo)
  }
  return S;
}

// ---------------------------------------------------------------- la música (Spotify) y su compás

/** Un aviso de la página («Conectado…»): lo pone la página al arrancar, y las gafas no lo necesitan. */
export const SPOTIFY_UI = { status: (_text: string, _bad?: boolean): void => {}, changed: (): void => {} };

let SPO: Spotify | null = null, BP: Bpm | null = null;

const spotifyEnv = (): SpotifyEnv => ({
  fetch: (url, init) => fetch(url, init as RequestInit) as unknown as ReturnType<SpotifyEnv['fetch']>,
  store: (k, v) => store(k, v),
  location: globalThis.location,
  assign: (url) => location.assign(url),
  replaceUrl: (url) => history.replaceState(null, '', url),
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  random: Math.random,
  crypto: globalThis.crypto as unknown as SpotifyEnv['crypto'],
  // el script del reproductor de Spotify (Web Playback SDK): sale en la página y suena en las gafas
  loadScript: (url, ready) =>
    new Promise<void>((ok, bad) => {
      (globalThis as { onSpotifyWebPlaybackSDKReady?: () => void }).onSpotifyWebPlaybackSDKReady = () => ready((globalThis as unknown as { Spotify: Parameters<typeof ready>[0] }).Spotify);
      const sc = document.createElement('script');
      sc.src = url;
      sc.async = true;
      sc.onload = () => ok();
      sc.onerror = () => bad(new Error('no se pudo cargar el reproductor'));
      document.head.appendChild(sc);
    }),
  status: (t, bad) => SPOTIFY_UI.status(t, bad),
  onChange: () => {
    SPOTIFY_UI.changed();
    HOOKS.spChanged();
  },
  onRefresh: () => {
    // (cambia la canción: su compás; la misma: que el pulso siga con ella)
    bpm().follow();
    void bpm().autoTempo();
  },
  onMusic: (on) => setMusicPlaying(on), // (mientras suena Spotify, el ambiente se calla, menos la lluvia)
  menuOpen: () => HOOKS.screenOn(),
});

/** La música (Spotify): la conexión, las listas, el reproductor y los mandos. */
export function spotify(): Spotify {
  return (SPO ??= new Spotify(spotifyEnv()));
}

/** El compás de lo que suena (Deezer, ReccoBeats…) y el tempo de cada canción; engancha el pulso del juego. */
export function bpm(): Bpm {
  if (!BP) {
    const sp = spotify();
    BP = new Bpm({
      cfg: () => sp.cfg as never,
      save: () => sp.save(),
      api: (method, path) => sp.api(method, path),
      jsonp: (url, ms) => browserJsonp(url, ms),
      fetch: (url, init) => fetch(url, init as RequestInit) as never,
      now: () => Date.now(),
      perfNow: () => performance.now() / 1000,
      track: () => ((sp.st as SpState | null)?.item as never) ?? null,
      progressMs: () => Number((sp.st as { progress_ms?: number } | null)?.progress_ms) || 0,
      bpm: () => num('bpm'),
      setSetting: (k, v) => setSetting(k, v),
      beat0: (t) => BEAT.sync(t),
      exact: bpmExact,
      songStart: () => {
        const st = sp.st as { progress_ms?: number; is_playing?: boolean } | null;
        return st?.is_playing && sp.stAt ? performance.now() / 1000 - (Date.now() - sp.stAt) / 1000 - (Number(st.progress_ms) || 0) / 1000 : null;
      },
      shift: (d) => {
        BEAT.beat0 += d;
      },
      say: (t) => HOOKS.say(t, '#3cf0c6', 2, false),
      changed: () => HOOKS.spChanged(),
      found: () => HOOKS.spChanged(),
    });
  }
  return BP;
}

// ---------------------------------------------------------------- el pulso y la música de cada ejercicio

/** Lo que enseña la página del pulso (#hrStatus, #btnHrOff, #hrNow): lo pone la página al arrancar. */
export const PULSE_UI = { status: (_t: string, _bad: boolean, _canOff: boolean): void => {}, bpm: (_b: number, _col: string): void => {} };
let PU: Pulse | null = null;

/** El pulsómetro (banda o reloj por Bluetooth) y el pulso que pasa el móvil a las gafas. */
export function pulse(): Pulse {
  return (PU ??= new Pulse(
    makeBrowserPulseEnv({
      syncDb: SYNC_DB,
      store: (k, v) => store(k, v) as never,
      inXR: () => !!(globalThis as { __xrOn?: boolean }).__xrOn,
      hrMax: () => num('hrMax') || 190,
      onStatus: (t, bad, canOff) => PULSE_UI.status(t, bad, canOff),
      onBpm: (b, c) => PULSE_UI.bpm(b, c),
      onChange: () => {},
    }),
  ));
}

/** Al empezar una ronda: las canciones de este ejercicio (si las hay), al azar (RepArena: exSongsStart). */
export function exSongsStart(exercise: string): boolean {
  const l = exSongs(exercise), sp = spotify();
  if (!l.length || !sp.connected()) return false;
  const last = (sp as unknown as { exSongs?: string }).exSongs;
  if (sp.want === 'block' && last === exercise && sp.playing()) return true; // (ya suenan las de este ejercicio)
  const sh = l.slice();
  for (let k = sh.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [sh[k], sh[j]] = [sh[j], sh[k]];
  }
  (sp as unknown as { exSongs?: string }).exSongs = exercise;
  return sp.blockMusic({ music: sh });
}
