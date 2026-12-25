"""El taller de sonido: cargar grabaciones, moldearlas, sintetizar y dejarlas listas para el juego (mono, 48 kHz)."""
import os, sys, types, functools, subprocess, zlib
import numpy as np
from scipy import signal
import pedalboard as pb
from numba import njit

SR = 48000
BASE = os.environ.get('SON', os.path.dirname(os.path.abspath(__file__)) + '/')  # (donde está fuentes/: LEEME.md)
G = BASE + 'fuentes/game-sound-effects/package/public/sounds/'
K = BASE + 'fuentes/sfx-brain-kit/package/audio/'
P = BASE + 'fuentes/apt/x-sonicpi/usr/share/sonic-pi/samples/'
D = BASE + 'fuentes/apt/dm/'
SF = BASE + 'fuentes/apt/x-msg/usr/share/sounds/sf3/MuseScore_General_Lite.sf3'
PAR = dict(rasp=1.0, sub=1.0, sat=1.0, air=0.0, st=0.0)  # (los ajustes finos de cada voz: ajustes.json)
USED = set()  # las grabaciones que se usan (para los créditos)
# (los nombres cortos: kenney y opengameart van en el mismo paquete)
DIRS = {'imp': G + 'impact-sounds/', 'sci': G + 'sci-fi-sounds/', 'rpg': G + 'rpg-audio/', 'ui': G + 'interface-sounds/', 'ua': G + 'ui-audio/', 'cas': G + 'casino-audio/', 'jin': G + 'music-jingles/', 'fs': G + 'freesound/', 'oga': G + 'opengameart/', 'kit': K, 'pi': P, 'dm': D}


def n(t):
    return int(round(t * SR))


@functools.lru_cache(maxsize=400)
def _src(name):
    d, f = name.split(':')
    for e in ('.mp3', '.wav', '.flac', '.ogg'):
        q = DIRS[d] + f + e
        if os.path.exists(q):
            p = subprocess.run(['ffmpeg', '-v', 'error', '-i', q, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True)
            x = np.frombuffer(p.stdout, np.float32).astype(np.float64)
            x = x - x.mean()
            return x / (np.max(np.abs(x)) + 1e-12)
    raise FileNotFoundError(name)


def src(name, a=0.0, b=None):
    """Una grabación ('imp:impactMetal_heavy_000'), a pico 1; de a a b segundos."""
    USED.add(name)
    x = _src(name)
    return x[n(a): (n(b) if b is not None else None)].copy()


def rng(seed):
    """Un azar fijo por nombre: el mismo sonido cada vez que se hace."""
    return np.random.default_rng(zlib.crc32(str(seed).encode()))


# ---------------------------------------------------------------- envolventes, mezcla
def db(v):
    return 10 ** (v / 20)


def curve(pts, dur, kind='lin'):
    """Una curva por puntos [(t, v)…] a lo largo de dur segundos; kind 'exp', en proporción (frecuencias)."""
    t = np.arange(n(dur)) / SR
    X, Y = zip(*pts)
    if kind == 'exp':
        return np.exp(np.interp(t, X, np.log(np.maximum(1e-6, Y))))
    return np.interp(t, X, Y)


def decay(dur, tau, att=0.001):
    """Golpe: sube en att y cae con constante tau."""
    t = np.arange(n(dur)) / SR
    return np.minimum(1, t / max(att, 1e-5)) * np.exp(-np.maximum(0, t - att) / tau)


def swell(dur, peak=0.4, a=2.0, b=2.0):
    """Campana: crece hasta peak (fracción) y se va; a y b, lo picudas que son la subida y la bajada."""
    u = np.linspace(0, 1, n(dur), endpoint=False)
    return np.where(u < peak, (u / peak) ** a, ((1 - u) / (1 - peak)) ** b)


def fade(x, i=0.002, o=0.01):
    x = x.copy()
    a, b = min(len(x), n(i)), min(len(x), n(o))
    if a > 1:
        x[:a] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    if b > 1:
        x[-b:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(b) / b)
    return x


def mix(*layers, dur=None):
    """Capas [(sonido, cuándo (s), volumen (dB))…] sumadas."""
    L = max(n(at) + len(x) for x, at, _ in layers) if dur is None else n(dur)
    y = np.zeros(L)
    for x, at, g in layers:
        i = max(0, n(at))
        x = x[: max(0, L - i)]
        y[i: i + len(x)] += fade(x, 0, min(0.012, 0.25 * len(x) / SR)) * db(g)  # (ninguna capa acaba de golpe: dejaba un chasquido)
    return y


def lv(x, L=-14.0):
    """Una capa, a un volumen que se oye igual sea lo que sea (loud): así las mezclas se piensan en lo que oye el oído."""
    return x * db(L - loud(x))


def has(name):
    d, f = name.split(':')
    return any(os.path.exists(DIRS[d] + f + e) for e in ('.mp3', '.wav', '.flac', '.ogg'))


def norm(x, pk=1.0):
    return x * (pk / (np.max(np.abs(x)) + 1e-12))


def rmsn(x, v=0.1):
    """A un volumen (rms de lo que suena), no a un pico."""
    a = np.abs(x) > 0.02 * np.max(np.abs(x))
    return x * (v / (np.sqrt(np.mean(x[a] ** 2)) + 1e-12))


def cut(x, dur, o=0.03):
    """Los primeros dur segundos, con su salida suave."""
    return fade(x[: n(dur)], 0, o)


def lead(x, th=0.02):
    """Sin el silencio de delante."""
    i = np.argmax(np.abs(x) > th * np.max(np.abs(x)))
    return x[max(0, i - n(0.001)):]


def hit(x, th=0.3, pre=0.004):
    """Desde justo antes del golpe (las grabaciones traen un poco de aire delante, y las capas no caían juntas)."""
    a = np.abs(x)
    i = int(np.argmax(a > th * a.max()))
    return fade(x[max(0, i - n(pre)):], min(pre, i / SR) if i else 0, 0)


# ---------------------------------------------------------------- filtros
def _sos(x, sos):
    return signal.sosfilt(sos, x)


def hp(x, f, o=2):
    return _sos(x, signal.butter(o, f, 'highpass', fs=SR, output='sos'))


def lp(x, f, o=2):
    return _sos(x, signal.butter(o, min(f, SR * 0.49), 'lowpass', fs=SR, output='sos'))


def bp(x, a, b, o=2):
    return _sos(x, signal.butter(o, [a, min(b, SR * 0.49)], 'bandpass', fs=SR, output='sos'))


def eq(x, *bands):
    """Ecualizador: (frecuencia, dB, Q) campanas; ('lo'|'hi', frecuencia, dB) estantes."""
    for b in bands:
        if b[0] in ('lo', 'hi'):
            f = pb.LowShelfFilter(b[1], b[2]) if b[0] == 'lo' else pb.HighShelfFilter(b[1], b[2])
        else:
            f = pb.PeakFilter(b[0], b[1], b[2])
        x = f(x.astype(np.float32), SR).astype(np.float64)
    return x


@njit(cache=True)
def _svf(x, f, q, mode, sr):
    # filtro de estado variable (TPT): la frecuencia puede moverse muestra a muestra sin chasquidos
    y = np.empty_like(x)
    s1 = 0.0
    s2 = 0.0
    for i in range(len(x)):
        g = np.tan(np.pi * min(f[i], sr * 0.45) / sr)
        k = 1.0 / q[i]
        a1 = 1.0 / (1.0 + g * (g + k))
        v1 = a1 * (s1 + g * (x[i] - s2))
        v2 = s2 + g * v1
        s1 = 2 * v1 - s1
        s2 = 2 * v2 - s2
        if mode == 0:
            y[i] = v2
        elif mode == 1:
            y[i] = v1 * k
        else:
            y[i] = x[i] - k * v1 - v2
    return y


def sweep(x, f, q=1.0, mode='bp'):
    """Un filtro cuya frecuencia sigue a f (curva o número)."""
    f = np.broadcast_to(np.asarray(f, float), x.shape).copy() if np.ndim(f) == 0 or len(f) != len(x) else np.asarray(f, float)
    q = np.broadcast_to(np.asarray(q, float), x.shape).copy()
    return _svf(x, f, q, {'lp': 0, 'bp': 1, 'hp': 2}[mode], float(SR))


# ---------------------------------------------------------------- tono, tiempo y color
def speed(x, r):
    """Más deprisa y más agudo (r > 1) o más despacio y más grave, como una cinta."""
    if abs(r - 1) < 1e-4:
        return x.copy()
    y = pb.time_stretch  # noqa (solo para que se vea que hay otra)
    m = int(len(x) / r)
    b = lp(x, SR * 0.46 / r, 6) if r > 1.02 else x
    pos = np.arange(m) * r
    i = np.floor(pos).astype(int)
    fr = pos - i
    pd = np.pad(b, (2, 4))
    p0, p1, p2, p3 = pd[i + 1], pd[i + 2], pd[i + 3], pd[i + 4]  # (Hermite de 4 puntos)
    c1 = 0.5 * (p2 - p0)
    c2 = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3
    c3 = 0.5 * (p3 - p0) + 1.5 * (p1 - p2)
    return ((c3 * fr + c2) * fr + c1) * fr + p1


def warp(x, r):
    """Como speed, con la velocidad cambiando a lo largo del sonido (curva r sobre la entrada, 0 a 1)."""
    u = np.linspace(0, 1, len(x))
    rate = np.interp(u, np.linspace(0, 1, len(r)), r)
    tout = np.concatenate([[0], np.cumsum(1 / rate)])[:-1]
    m = int(tout[-1])
    return np.interp(np.interp(np.arange(m), tout, np.arange(len(x))), np.arange(len(x)), x)


def pitch(x, st, k=1.0, formant=False):
    """Cambia el tono (semitonos) y la duración (k > 1, más largo) por separado."""
    y = pb.time_stretch(x.astype(np.float32), SR, stretch_factor=1 / k, pitch_shift_in_semitones=st, high_quality=True, preserve_formants=formant)
    return np.asarray(y, np.float64).reshape(-1)


def drive(x, amt=2.0, bias=0.0):
    """Saturación suave (a 4 veces la frecuencia, para que no ensucie los agudos)."""
    y = signal.resample_poly(x, 4, 1)
    y = np.tanh(amt * y + bias) - np.tanh(bias)
    y = signal.resample_poly(y, 1, 4)[: len(x)]
    return y / np.tanh(amt)


def ring(x, f, m=1.0):
    """Modulación en anillo (voces de máquina o de otro mundo)."""
    t = np.arange(len(x)) / SR
    ph = 2 * np.pi * (np.cumsum(np.broadcast_to(f, x.shape)) / SR if np.ndim(f) else f * t)
    return x * ((1 - m) + m * np.sin(ph))


def chorus(x, rate=0.8, depth=0.25, mixk=0.5, fb=0.0):
    return pb.Chorus(rate_hz=rate, depth=depth, centre_delay_ms=8, feedback=fb, mix=mixk)(x.astype(np.float32), SR).astype(np.float64)


def phaser(x, rate=0.5, depth=0.6, fc=900, fb=0.3, mixk=0.5):
    return pb.Phaser(rate_hz=rate, depth=depth, centre_frequency_hz=fc, feedback=fb, mix=mixk)(x.astype(np.float32), SR).astype(np.float64)


def comp(x, th=-18, ratio=3, att=3, rel=80):
    return pb.Compressor(threshold_db=th, ratio=ratio, attack_ms=att, release_ms=rel)(x.astype(np.float32), SR).astype(np.float64)


@functools.lru_cache(maxsize=32)
def _ir(rt, bright, seed, pre):
    r = rng(('sala', seed))
    L = n(rt * 1.3)
    t = np.arange(L) / SR
    w = r.standard_normal(L)
    # la cola: cada banda se apaga a su ritmo (los agudos, antes)
    y = np.zeros(L)
    for a, b, k in [(120, 400, 1.05), (400, 1200, 1.0), (1200, 3500, 0.75), (3500, 9000, 0.45 * bright)]:
        y += bp(w, a, b, 2) * np.exp(-6.9 * t / (rt * k)) * (1.0 if a < 3000 else 0.5 * bright)
    y *= np.minimum(1, t / 0.012)
    # las primeras reflexiones: unas pocas, sueltas
    e = np.zeros(L)
    for _ in range(9):
        d = r.uniform(0.006, 0.055)
        e[n(d)] += r.choice([-1, 1]) * np.exp(-d / 0.03)
    y = y / np.sqrt((y ** 2).sum()) + 0.55 * lp(e, 6000) / np.sqrt((e ** 2).sum())
    return np.concatenate([np.zeros(n(pre)), y / np.sqrt((y ** 2).sum())])


def room(x, rt=0.5, wet=-14, bright=1.0, seed=1, pre=0.004, tail=True):
    """Una sala (o el aire libre, con rt corto) alrededor del sonido; wet, su volumen (dB)."""
    w = signal.fftconvolve(x, _ir(rt, bright, seed, pre))
    if not tail:
        w = w[: len(x)]
    y = np.zeros(len(w))
    y[: len(x)] = x
    return y + w * db(wet)


# ---------------------------------------------------------------- fabricar
def white(dur, seed=0):
    return rng(('blanco', seed)).standard_normal(n(dur)) * 0.3


def pink(dur, seed=0):
    m = n(dur)
    X = np.fft.rfft(rng(('rosa', seed)).standard_normal(m))
    f = np.fft.rfftfreq(m, 1 / SR)
    X /= np.sqrt(np.maximum(f, 20))
    y = np.fft.irfft(X, m)
    return y / (y.std() * 3.5)


def brown(dur, seed=0):
    m = n(dur)
    X = np.fft.rfft(rng(('marrón', seed)).standard_normal(m))
    f = np.fft.rfftfreq(m, 1 / SR)
    X /= np.maximum(f, 25)
    y = np.fft.irfft(X, m)
    return y / (y.std() * 3.5)


def tone(f, dur=None, harm=((1, 1),), ph=0.0):
    """Un tono cuya frecuencia es f (número o curva), con sus armónicos (cuál, cuánto)."""
    if np.ndim(f) == 0:
        f = np.full(n(dur), float(f))
    p = 2 * np.pi * np.cumsum(f) / SR + ph
    y = np.zeros(len(f))
    for h, a in harm:
        y += a * np.sin(h * p) * (f * h < SR * 0.45)
    return y


def saw(f, dur=None, N=24, tilt=1.0):
    """Diente de sierra sin aristas (hasta N armónicos)."""
    if np.ndim(f) == 0:
        f = np.full(n(dur), float(f))
    p = 2 * np.pi * np.cumsum(f) / SR
    y = np.zeros(len(f))
    for h in range(1, N + 1):
        y += np.sin(h * p) / h ** tilt * np.clip((SR * 0.42 - f * h) / 2000, 0, 1)
    return y * 0.6


def fm(f, ratio, index, dur=None):
    """Síntesis FM: campanas, cristales, energía."""
    if np.ndim(f) == 0:
        f = np.full(n(dur), float(f))
    p = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(p + index * np.sin(ratio * p))


def modal(freqs, taus, amps, dur, seed=0, hard=1.0):
    """Un cuerpo que vibra (metal, madera, cristal): cada modo, su frecuencia, lo que dura y su fuerza; hard, lo duro del golpe."""
    r = rng(('modos', seed))
    t = np.arange(n(dur)) / SR
    y = np.zeros(len(t))
    for f, tau, a in zip(freqs, taus, amps):
        if f < SR * 0.45:
            y += a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t + r.uniform(0, 2 * np.pi)) * (1 - np.exp(-t * 9000 * hard))
    return y


def plate(f0, count, dur, tau, seed=0, spread=0.02, tilt=0.6, damp=0.7, hard=1.0):
    """Una placa de metal: muchos modos inarmónicos desde f0; los agudos se apagan antes."""
    r = rng(('placa', seed))
    # (los modos de una placa rectangular: m²·a + n²·b)
    a = r.uniform(0.75, 1.3)
    L = sorted((m * m * a + k * k) / (a + 1) for m in range(1, 9) for k in range(1, 9))[:count]
    f = np.array(L) * f0 * (1 + r.normal(0, spread, count))
    return modal(f, tau * (f0 / f) ** damp, r.uniform(0.4, 1, count) * (f0 / f) ** tilt, dur, seed, hard)


def crackle(dur, rate, seed=0, lo=1200, hi=9000, sharp=0.0012):
    """Chisporroteo: chispazos sueltos (rate por segundo; número o curva), cada uno con su fuerza."""
    r = rng(('chispas', seed))
    m = n(dur)
    p = np.broadcast_to(rate, (m,)) / SR if np.ndim(rate) == 0 else np.interp(np.arange(m), np.linspace(0, m, len(rate)), rate) / SR
    hit = r.random(m) < p
    y = np.zeros(m)
    y[hit] = r.choice([-1, 1], hit.sum()) * r.pareto(2.2, hit.sum()).clip(0, 6)
    k = np.exp(-np.arange(n(sharp * 6)) / (sharp * SR)) * r.standard_normal(n(sharp * 6))
    return bp(signal.fftconvolve(y, k)[:m], lo, hi, 2)


def arcs(dur, seed=0, f=110, jitter=0.6, bright=1.0):
    """Un arco eléctrico: ruido cortado a golpes irregulares alrededor de f por segundo, como un cable pelado."""
    r = rng(('arco', seed))
    m = n(dur)
    t, g = 0.0, np.zeros(m)
    while t < dur:
        T = 1 / (f * np.exp(r.normal(0, jitter)))
        a = r.pareto(1.6) if r.random() < 0.85 else 0
        i = n(t)
        L = min(m - i, n(min(T, 0.006)))
        if L > 0:
            g[i: i + L] += min(a, 4) * np.exp(-np.arange(L) / (0.0011 * SR))
        t += T
    w = r.standard_normal(m)
    y = bp(w * g, 700, 11000 * bright, 2) + 0.35 * bp(w * g, 180, 900, 2)
    return y / (np.max(np.abs(y)) + 1e-9)


def swish(dur, f, q=1.2, peak=0.45, a=2.2, b=2.6, seed=0, col='pink'):
    """Aire que pasa: ruido por un filtro que se mueve (f: curva [(fracción, Hz)…]) y que crece y se va."""
    x = (pink if col == 'pink' else white)(dur, seed)
    F = curve([(u * dur, h) for u, h in f], dur, 'exp')
    y = sweep(x, F, q, 'bp') + 0.35 * sweep(x, F * 1.9, q * 0.8, 'bp')
    return y * swell(dur, peak, a, b)


def grains(x, dur, size=0.12, rate=18, seed=0, st=0.0, pos=None, jit=0.5):
    """Una textura hecha de trocitos de una grabación."""
    r = rng(('granos', seed))
    y = np.zeros(n(dur) + n(size * 3))
    t = 0.0
    while t < dur:
        s = size * r.uniform(0.6, 1.5)
        L = n(s)
        i = int(r.uniform(0, max(1, len(x) - L * 2))) if pos is None else int(np.clip(pos(t / dur) * len(x) + r.normal(0, 0.02) * len(x), 0, max(0, len(x) - L * 2)))
        g = x[i: i + L * 2]
        g = speed(g, 2 ** (r.normal(0, st) / 12)) if st else g
        g = g[:L]
        w = np.hanning(len(g))
        j = n(t)
        y[j: j + len(g)] += g * w * r.uniform(0.5, 1)
        t += r.exponential(1 / rate) if r.random() < jit else 1 / rate
    return y[: n(dur)]


def thump(f=70, dur=0.35, tau=0.08, drop=2.2, att=0.002):
    """El peso de un golpe: un tono grave que cae."""
    return tone(curve([(0, f * drop), (0.035, f * 1.15), (dur, f * 0.85)], dur, 'exp')) * decay(dur, tau, att)


def S(i):
    """El nombre de cada versión: nombre, nombre-2, nombre-3…"""
    return '' if i == 0 else f'-{i + 1}'


# ---------------------------------------------------------------- gargantas
def env(x, ms=12):
    """La envolvente: cuánto suena en cada momento."""
    k = n(ms / 1000)
    return np.sqrt(np.maximum(0, signal.fftconvolve(x ** 2, np.hanning(k * 2) / np.hanning(k * 2).sum(), 'same')))


def air(x, f0=2500, f1=9000, seed=0, ms=10, rough=0.0):
    """El aire de una garganta: ruido que sigue a la voz (les pone el brillo que las grabaciones viejas no tienen)."""
    w = bp(rng(('aire', seed)).standard_normal(len(x)), f0, f1, 2)
    e = env(x, ms)
    if rough:
        e = e * (1 + rough * np.sin(2 * np.pi * 38 * np.arange(len(x)) / SR + 3 * lp(rng(('r', seed)).standard_normal(len(x)), 12) * 20))
    return w * e


def rasp(x, f=32, depth=0.5, seed=0, jit=0.25):
    """El gruñido: la voz se corta a golpes irregulares, como unas cuerdas flojas."""
    r = rng(('rasp', seed))
    depth = min(1, depth * PAR['rasp'])
    j = lp(r.standard_normal(len(x) + n(1)), 9)[n(1):]
    j = j / (np.std(j) + 1e-9)
    ph = 2 * np.pi * np.cumsum(f * 2 ** (jit * j)) / SR
    g = (0.5 + 0.5 * np.sin(ph)) ** 1.5
    return x * (1 - depth + depth * 1.6 * g)


def fit(x, d):
    """La misma voz, a otra duración (sin cambiar el tono)."""
    return pitch(x, 0, d * SR / len(x))[: n(d)]


def sub(x, r=0.5):
    """La octava de abajo, de la misma duración: pecho grande."""
    y = speed(x, r)
    return pitch(y, 0, r)[: len(x)] * (1 if PAR['sub'] else 1e-4)


# ---------------------------------------------------------------- la orquesta (MuseScore_General, MIT)
_sy = None


def orch(notes, prog, dur, bank=0, vel=100, stereo=False, tail=1.0):
    """Toca notas [(cuándo, nota MIDI, cuánto dura, fuerza)…] con un instrumento."""
    global _sy
    if _sy is None:
        sys.modules.setdefault('pyaudio', types.ModuleType('pyaudio'))
        import tinysoundfont
        _sy = tinysoundfont.Synth(samplerate=SR, gain=-6)
        _sy._id = _sy.sfload(SF)
    s = _sy
    s.sounds_off_all() if hasattr(s, 'sounds_off_all') else None
    s.program_select(0, s._id, bank, prog)
    ev = []
    for q in notes:
        at, m, L = q[:3]
        v = q[3] if len(q) > 3 else vel
        ev += [(at, 1, m, v), (at + L, 0, m, 0)]
    ev.sort(key=lambda e: (e[0], e[1]))
    out, t = [], 0.0
    for at, on, m, v in ev:
        if at > t:
            out.append(np.frombuffer(s.generate(n(at) - n(t)), np.float32).reshape(-1, 2).copy())
            t = at
        s.noteon(0, m, v) if on else s.noteoff(0, m)
    out.append(np.frombuffer(s.generate(n(dur + tail) - n(t)), np.float32).reshape(-1, 2).copy())
    s.notes_off_all() if hasattr(s, 'notes_off_all') else None
    np.frombuffer(s.generate(n(2.0)), np.float32)  # (que se apague lo que quede)
    x = np.concatenate(out).astype(np.float64)
    y = x.mean(1)[: n(dur)]
    return norm(fade(y, 0, min(0.05, dur * 0.2)))


# ---------------------------------------------------------------- medir y rematar
def kw(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x))


def loud(x, win=0.12):
    """Lo fuerte que se oye (dB, con la curva del oído): lo más fuerte en 0,12 s, lo que tarda el oído en juzgarlo."""
    y = kw(np.concatenate([x, np.zeros(n(win))])) ** 2
    m = n(win)
    c = np.concatenate([[0], np.cumsum(y)])
    i = np.arange(0, len(y) - m + 1, max(1, m // 12))
    return -0.691 + 10 * np.log10(np.max(c[i + m] - c[i]) / m + 1e-12)


@njit(cache=True)
def _limit(x, th, rel, la):
    # limitador con adelanto: baja justo antes del pico, sin aplastarlo
    m = len(x)
    g = np.ones(m)
    for i in range(m):
        a = abs(x[i])
        if a > th:
            r = th / a
            for j in range(max(0, i - la), i + 1):
                k = 1 - (1 - r) * (j - (i - la) + 1) / (la + 1)
                if k < g[j]:
                    g[j] = k
    s = 1.0
    out = np.empty(m)
    for i in range(m):
        s = g[i] if g[i] < s else s + (g[i] - s) * rel
        out[i] = x[i] * s
    return out


def master(x, L, lo=70, pk=0.84, out=0.04, keep=None, air=0.0, inn=0.0015):
    """El remate: sin graves que las gafas no dan, a su volumen (L, loud), sin pasar del pico y sin chasquidos al empezar ni al acabar."""
    x = x - x.mean()
    if lo:
        x = hp(x, lo, 2)
    if air:
        x = eq(x, ('hi', 7000, air))
    x = lead(x, 0.006)
    # (la cola, hasta que ya no se oye: 55 dB por debajo de lo más fuerte)
    if keep is None:
        e = np.sqrt(signal.fftconvolve(x ** 2, np.ones(n(0.02)) / n(0.02), 'same').clip(0))
        i = np.where(e > e.max() * db(-52))[0]
        x = x[: min(len(x), i[-1] + n(0.03))]
    else:
        x = x[: n(keep)]
    for _ in range(3):
        x = x * db(L - loud(x))
        if np.max(np.abs(x)) > pk:
            x = _limit(x, pk, 1 / (0.05 * SR), n(0.0015))
    return fade(x, inn, out)


def looped(x, xf=1.0):
    """Un bucle sin corte: el final se funde con el principio (a igual energía)."""
    m = n(xf)
    a, b = x[:m], x[-m:]
    u = np.linspace(0, np.pi / 2, m, endpoint=False)
    y = x[:-m].copy()
    y[:m] = a * np.sin(u) + b * np.cos(u)
    return y


def save(path, x, q=4.5):
    """A ogg (Vorbis), mono."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', str(q), '-ar', str(SR), '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', path], input=x.astype(np.float32).tobytes(), capture_output=True)
    if p.returncode:
        raise RuntimeError(p.stderr.decode()[:300])
