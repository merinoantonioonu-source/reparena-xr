"""Los avisos: los que suenan «en tu cabeza». Una sola familia, en re mayor / la mayor (la de tus «perfecta» y «combo»)."""
from reg import *


def bell(f, dur=0.9, tau=0.25, idx=1.6, ratio=3.5, bright=1.0):
    """Campanita de cristal (FM)."""
    t = np.arange(n(dur)) / SR
    return np.sin(2 * np.pi * f * t + idx * np.exp(-t / (tau * 0.35)) * bright * np.sin(2 * np.pi * f * ratio * t)) * np.exp(-t / tau) * np.minimum(1, t / 0.0012)


def soft(f, dur=0.6, tau=0.18, att=0.004, h=((1, 1), (2, 0.35), (3, 0.12), (4, 0.05))):
    """Nota redonda."""
    return tone(f, dur, h) * decay(dur, tau, att)


M = lambda m: 440 * 2 ** ((m - 69) / 12)
# (notas: la3 57 · re4 62 · fa#4 66 · la4 69 · si4 71 · re5 74 · mi5 76 · fa#5 78 · la5 81 · re6 86)


@snd('carga', L=-17)
def _():
    # la repetición cuenta: el aire que se recoge, dos notas que suben y el «clac» de quedar cargado
    d = 0.5
    w = swish(0.2, [(0, 350), (1, 3600)], q=1.0, peak=0.85, a=1.6, b=1.2, seed='carga')
    f = curve([(0, M(69)), (0.05, M(69)), (0.12, M(76)), (d, M(76))], d, 'exp')
    t = tone(f, None, ((1, 1), (2, 0.4), (3, 0.18), (4, 0.08))) * curve([(0, 0), (0.02, 0.55), (0.1, 0.75), (0.13, 1), (0.22, 0.45), (d, 0)], d) ** 1.4
    k = src('kit:interface/click-latch-firm') if False else src('ui:switch_002')
    th = tone(curve([(0, 190), (0.05, 95), (0.2, 80)], 0.2, 'exp')) * decay(0.2, 0.05)
    y = mix((rmsn(w, .1), 0, -7), (rmsn(t, .1), 0, 0), (rmsn(k, .1), 0.105, -4), (rmsn(th, .1), 0.105, -1), (rmsn(bell(M(88), 0.4, 0.09), .1), 0.115, -13))
    return room(y, 0.3, -17, seed='avisos')


@snd('carga-nivel', L=-15)
def _():
    # sube la carga: la energía que se enrosca hacia arriba y se clava en la nota
    d = 0.62
    f = curve([(0, M(57)), (0.07, M(62)), (d, M(62))], d, 'exp')
    s = saw(f, None, 30) + 0.7 * saw(f * 1.006, None, 30) + 0.4 * saw(f * 2, None, 14)
    s = sweep(s, curve([(0, 300), (0.12, 5200), (0.3, 2200), (d, 500)], d, 'exp'), 1.6, 'lp') * curve([(0, 0), (0.03, 0.5), (0.17, 1), (0.28, 0.55), (d, 0)], d) ** 1.5
    c = arcs(0.24, 'nivel', 150) * swell(0.24, 0.8, 1.5, 0.8)
    y = mix((rmsn(s, .1), 0, 0), (rmsn(c, .1), 0.0, -3), (rmsn(bell(M(86), 0.6, 0.16, 1.2), .1), 0.165, -4), (rmsn(bell(M(81), 0.6, 0.2, 1.0), .1), 0.165, -6))
    return room(y, 0.4, -16, seed='avisos')


@snd('pitido', L=-17)
def _():
    # la cuenta atrás: una nota corta y clara, de madera por dentro
    m = orch([(0, 81, 0.12, 110)], 12, 0.4)
    y = mix((rmsn(soft(M(81), 0.22, 0.05, 0.002), .1), 0, 0), (rmsn(m, .1), 0, -3), (rmsn(bell(M(93), 0.2, 0.05, 0.8), .1), 0, -14))
    return room(y, 0.25, -20, seed='avisos')


@snd('fallo', L=-22)
def _():
    # el rayo no da a nadie: un golpecito apagado que cae
    d = 0.3
    f = curve([(0, 392), (0.12, 246), (d, 196)], d, 'exp')
    y = mix((rmsn(tone(f, None, ((1, 1), (2, 0.2), (3, 0.08))) * decay(d, 0.075, 0.004), .1), 0, 0), (rmsn(swish(0.22, [(0, 1800), (1, 500)], peak=0.2, seed='fallo'), .1), 0, -10))
    return room(y, 0.25, -20, seed='avisos', bright=0.6)


@snd('clic', L=-22, lo=90)
def _():
    # un botón de verdad: el toque seco y su fondo
    a = fade(hit(src('ui:click_002'))[: n(0.05)], 0, 0.02)
    b = fade(hit(src('kit:mechanical/mechanical-switch-heavy'))[: n(0.06)], 0, 0.02)
    th = tone(curve([(0, 420), (0.03, 210), (0.06, 190)], 0.06, 'exp')) * decay(0.06, 0.014, 0.0008)
    y = mix((norm(a), 0, 0), (norm(b), 0.001, -5), (norm(th), 0, -5), (norm(bell(M(93), 0.12, 0.022, 0.6)), 0, -14))
    return room(y, 0.15, -24, seed='avisos')


@snd('tic', L=-29, lo=120)
def _():
    a = lead(src('ui:tick_001'))
    th = tone(curve([(0, 900), (0.02, 620)], 0.03, 'exp')) * decay(0.03, 0.007, 0.0006)
    return mix((norm(a), 0, 0), (norm(th), 0, -4))


@snd('menu-abre', L=-23)
def _():
    w = swish(0.26, [(0, 500), (1, 2600)], q=0.8, peak=0.5, seed='abre')
    y = mix((rmsn(w, .1), 0, -4), (rmsn(soft(M(74), 0.3, 0.07), .1), 0.03, -3), (rmsn(soft(M(81), 0.4, 0.1), .1), 0.1, 0), (rmsn(bell(M(93), 0.3, 0.08, 0.7), .1), 0.1, -14))
    return room(y, 0.3, -18, seed='avisos')


@snd('menu-cierra', L=-25)
def _():
    w = swish(0.22, [(0, 2400), (1, 450)], q=0.8, peak=0.3, seed='cierra')
    y = mix((rmsn(w, .1), 0, -4), (rmsn(soft(M(81), 0.25, 0.05), .1), 0.0, -3), (rmsn(soft(M(74), 0.35, 0.08), .1), 0.07, 0))
    return room(y, 0.25, -20, seed='avisos')


@snd('logro', L=-11.5)
def _():
    # el aviso dorado: el arpa que sube corriendo y el acorde abierto de metales, con campanas y brillo
    d = 2.4
    g = [62, 66, 69, 74, 78, 81, 86, 90]
    h = orch([(i * 0.032, m, 0.5, 84 + i * 5) for i, m in enumerate(g)], 46, 1.4)
    T = 0.27
    b = orch([(0, 62, 0.75, 104), (0, 69, 0.75, 104), (0, 74, 0.75, 108), (0, 78, 0.75, 104)], 61, d - T)
    s = orch([(0, 62, 1.0, 100), (0, 69, 1.0, 96), (0, 74, 1.0, 96), (0, 78, 1.0, 96), (0, 81, 1.0, 90)], 48, d - T)
    k = orch([(0, 86, 0.5, 112), (0.11, 90, 0.5, 100), (0.22, 93, 0.6, 104), (0.36, 98, 0.8, 92)], 9, d - T)
    t = orch([(0, 38, 0.4, 118), (0, 50, 0.4, 100)], 47, 1.2)
    c = orch([(0, 49, 1.2, 84)], 0, 1.6, bank=128)
    y = mix((rmsn(h, .1), 0, -3), (rmsn(b, .1), T, 0), (rmsn(s, .1), T, -5), (rmsn(k, .1), T, -3), (rmsn(t, .1), T, -3), (rmsn(c, .1), T, -13))
    return room(y, 1.1, -13, seed='orquesta')


@snd('listo', L=-14.5)
def _():
    # medido, listo, en marcha: dos notas redondas que suben
    v = orch([(0, 74, 0.2, 100), (0.13, 81, 0.7, 108)], 11, 1.4)
    c = orch([(0, 86, 0.2, 90), (0.13, 93, 0.6, 96)], 8, 1.2)
    y = mix((rmsn(v, .1), 0, 0), (rmsn(c, .1), 0, -5), (rmsn(soft(M(62), 0.7, 0.2, 0.01), .1), 0.13, -8), (rmsn(swish(0.4, [(0, 900), (1, 5000)], peak=0.4, seed='listo'), .1), 0, -17))
    return room(y, 0.7, -14, seed='avisos')


@snd('cambio', L=-14)
def _():
    # cambia de brazo (o de lado): ida y vuelta
    m = orch([(0, 81, 0.12, 112), (0.12, 74, 0.12, 100), (0.24, 81, 0.3, 116)], 12, 0.9)
    v = orch([(0, 81, 0.1, 96), (0.12, 74, 0.1, 88), (0.24, 81, 0.5, 104)], 11, 1.1)
    a = swish(0.2, [(0, 700), (1, 2600)], peak=0.5, seed='c1')
    b = swish(0.24, [(0, 2600), (1, 700)], peak=0.4, seed='c2')
    y = mix((rmsn(m, .1), 0, 0), (rmsn(v, .1), 0, -3), (rmsn(a, .1), 0, -11), (rmsn(b, .1), 0.15, -11))
    return room(y, 0.5, -16, seed='avisos')


@snd('tope', L=-17)
def _():
    # arriba del todo (curl, elevación): el chasquido y su chispa
    s = lead(src('kit:interface/click-snap-firm'))
    c = crackle(0.13, np.array([900, 300, 30]), 'tope', 2500, 12000) * decay(0.13, 0.05)
    y = mix((norm(s), 0, 0), (norm(c), 0.004, -9), (rmsn(bell(M(88), 0.4, 0.09, 1.4), .1), 0.004, -6), (rmsn(soft(M(76), 0.2, 0.04), .1), 0, -7))
    return room(y, 0.25, -18, seed='avisos')


@snd('aviso', L=-10.5)
def _():
    # ¡ojo!, viene algo gordo: metales, corta y larga, con el timbal
    b = orch([(0, 62, 0.13, 118), (0, 69, 0.13, 112), (0.2, 69, 0.62, 122), (0.2, 74, 0.62, 118), (0.2, 62, 0.62, 112)], 61, 1.5)
    h = orch([(0, 62, 0.13, 120), (0.2, 69, 0.6, 124)], 60, 1.4)
    t = orch([(0, 38, 0.18, 110), (0.2, 45, 0.6, 124), (0.2, 33, 0.6, 118)], 47, 1.4)
    y = mix((rmsn(b, .1), 0, 0), (rmsn(h, .1), 0, -2), (rmsn(t, .1), 0, -2))
    return room(y, 0.9, -14, seed='orquesta')


@snd('jefe', L=-8, lo=45)
def _():
    # sale el jefe: el golpe que retumba, los metales graves que no sueltan y tres pasos de timbal
    d = 3.0
    lo = orch([(0, 38, 1.3, 124), (0, 45, 1.3, 118), (0, 50, 1.3, 118), (0, 51, 1.3, 104)], 57, d)
    tu = orch([(0, 26, 1.3, 124), (0, 38, 1.3, 120)], 58, d)
    hr = orch([(0, 50, 1.3, 122), (0, 57, 1.3, 116), (0, 58, 1.3, 100)], 60, d)
    k = orch([(0, 36, 0.6, 127), (0.0, 43, 0.6, 120), (0.62, 36, 0.4, 108), (0.8, 36, 0.4, 114), (0.98, 36, 0.9, 126)], 116, d)
    tp = orch([(0, 38, 1.0, 124), (0.98, 38, 1.0, 118)], 47, d)
    cy = orch([(0, 57, 1.6, 96)], 0, 2.4, bank=128)
    e = curve([(0, 1), (0.9, .85), (1.3, .7), (2.2, .12), (d, 0)], d)
    y = mix((lv(drive(norm(lo) * .8, 2.2) * e), 0.01, 0), (lv(tu * e), 0.01, -3), (lv(hr * e), 0.01, -3), (lv(k), 0, 0), (lv(tp), 0, -4), (lv(cy), 0, -14), (lv(thump(46, .9, .25, 2)), 0, -6))
    return room(y, 1.5, -14, seed='sala grande', bright=0.7)


@snd('turbo', L=-12)
def _():
    # a tope: el motor que se embala y la quinta que se abre
    d = 1.2
    f = curve([(0, M(38)), (0.28, M(50)), (d, M(50))], d, 'exp')
    s = saw(f, None, 40) + saw(f * 1.5, None, 26) * 0.8 + saw(f * 2.004, None, 20) * 0.6 + saw(f * 0.997, None, 40) * 0.7
    s = sweep(s, curve([(0, 220), (0.28, 6500), (0.6, 2600), (d, 500)], d, 'exp'), 1.2, 'lp') * curve([(0, 0), (0.05, 0.45), (0.28, 1), (0.55, 0.6), (d, 0)], d) ** 1.3
    w = swish(0.7, [(0, 300), (0.45, 4500), (1, 900)], q=0.8, peak=0.42, seed='turbo')
    k = orch([(0, 74, 0.4, 112), (0, 81, 0.4, 112), (0.08, 86, 0.6, 112)], 9, 1.2)
    t = lead(src('imp:impactSoft_heavy_001'))
    y = mix((rmsn(drive(rmsn(s, .2), 1.8), .1), 0, 0), (rmsn(w, .1), 0, -5), (rmsn(k, .1), 0.27, -8), (norm(t) * .4, 0.27, -4))
    return room(y, 0.7, -14, seed='avisos')


@snd('mejora', L=-13.5)
def _():
    # la mejora elegida: sube brillando
    g = [69, 73, 76, 81, 85, 88, 93]
    c = orch([(i * 0.055, m, 0.6, 92 + i * 3) for i, m in enumerate(g)], 8, 1.8)
    h = orch([(i * 0.055, m - 12, 0.6, 88) for i, m in enumerate(g)], 46, 1.8)
    p = orch([(0.05, 57, 0.9, 80), (0.05, 64, 0.9, 80), (0.05, 69, 0.9, 84), (0.05, 73, 0.9, 80)], 49, 1.8)
    sh = crackle(0.9, np.array([10, 160, 60, 10]), 'mejora', 5000, 14000, 0.0025) * swell(0.9, 0.45)
    y = mix((rmsn(c, .1), 0, 0), (rmsn(h, .1), 0, -4), (rmsn(p, .1), 0, -7), (rmsn(sh, .1), 0.1, -18), (rmsn(swish(0.8, [(0, 600), (1, 7000)], peak=0.55, seed='mej'), .1), 0, -14))
    return room(y, 1.1, -12, seed='avisos')


@snd('marca-delante', L=-15)
def _():
    # te pones por delante de tu mejor ronda: el aire del adelantamiento, que pasa, y tres notas que suben (re mayor: llega a casa)
    g = [(0, 74, 0.14, 100), (0.085, 78, 0.14, 106), (0.17, 81, 0.5, 116)]
    v = orch(g, 11, 1.0)
    m = orch([(a, n_, L, v_ + 6) for a, n_, L, v_ in g], 12, 0.8)
    c = orch([(0.17, 93, 0.5, 84)], 8, 1.0)
    w = swish(0.42, [(0, 500), (0.5, 3800), (1, 900)], q=0.9, peak=0.42, a=1.8, b=2.0, seed='delante')
    b = soft(M(62), 0.6, 0.17, 0.008)
    y = mix((rmsn(v, .1), 0.03, 0), (rmsn(m, .1), 0.03, -4), (rmsn(c, .1), 0.03, -9), (rmsn(w, .1), 0, -7), (rmsn(b, .1), 0.2, -7))
    return room(y, 0.6, -15, seed='avisos')


@snd('marca-cerca', L=-14)
def _():
    # la tienes a tiro: dos latidos y un acorde que pide resolverse (la mayor, el que lleva a re: el del logro, si la superas)
    d = 1.15
    lub = lambda: tone(curve([(0, 104), (0.05, 62), (0.22, 52)], 0.22, 'exp'), None, ((1, 1), (2, 0.35), (3, 0.12))) * decay(0.22, 0.06, 0.004)
    s = orch([(0.0, 57, 1.0, 92), (0.0, 64, 1.0, 92), (0.0, 69, 1.0, 96), (0.0, 73, 1.0, 92)], 44, d) * curve([(0, 0.12), (0.34, 0.5), (0.62, 1), (0.8, 0.6), (d, 0)], d)
    v = orch([(0, 69, 0.2, 96), (0.17, 73, 0.2, 102), (0.34, 76, 0.7, 114)], 11, d)
    c = orch([(0.34, 88, 0.6, 90)], 9, d)
    y = mix((rmsn(lub(), .1), 0, 0), (rmsn(lub(), .1), 0.17, -2), (rmsn(s, .1), 0, -5), (rmsn(v, .1), 0, -1), (rmsn(c, .1), 0, -10))
    return room(y, 0.8, -14, seed='avisos')


@snd('vida', L=-13)
def _():
    # una vida más: dos latidos cálidos y la nota que se abre
    d = 1.4
    lub = lambda: tone(curve([(0, 92), (0.06, 58), (0.2, 50)], 0.2, 'exp')) * decay(0.2, 0.055, 0.006)
    v = orch([(0, 69, 0.25, 96), (0.16, 76, 0.9, 104), (0.16, 81, 0.9, 96)], 11, d)
    o = orch([(0.0, 57, 0.8, 90), (0.0, 64, 0.8, 90), (0.0, 69, 0.8, 90)], 52, d)
    y = mix((rmsn(lub(), .1), 0, -1), (rmsn(lub(), .1), 0.16, -3), (rmsn(v, .1), 0, 0), (rmsn(o, .1), 0, -8), (rmsn(bell(M(93), 0.8, 0.2, 0.8), .1), 0.16, -10))
    return room(y, 0.9, -13, seed='avisos')


def _escudo(seed, st=0.0):
    # (el campo de energía: un «bong» de cristal que tiembla, no un tambor)
    d = 0.95
    f0 = M(62) * 2 ** (st / 12)
    t = np.arange(n(d)) / SR
    tr = 1 + 0.25 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / 0.4)
    b = np.sin(2 * np.pi * f0 * t + 3.0 * np.exp(-t / 0.1) * np.sin(2 * np.pi * f0 * 1.41 * t)) * np.exp(-t / 0.2) * tr
    b += 0.6 * np.sin(2 * np.pi * f0 * 2.76 * t + 2.0 * np.exp(-t / 0.07) * np.sin(2 * np.pi * f0 * 3.9 * t)) * np.exp(-t / 0.16)
    b += 0.35 * np.sin(2 * np.pi * f0 * 5.4 * t) * np.exp(-t / 0.09)
    g = hit(src('imp:impactGlass_medium_001'))
    h = hit(src('imp:impactPunch_medium_001'))
    z = sweep(white(d, seed), curve([(0, 5200), (0.25, 2400), (d, 900)], d, 'exp'), 2.0) * decay(d, 0.16, 0.003) * tr
    return mix((lv(b), 0, 0), (lv(g), 0, -5), (lv(h), 0, -5), (lv(z), 0, -8))


@snd('escudo', L=-11)
def _():
    return room(_escudo('escudo'), 0.5, -15, seed='avisos')


@snd('escudo-roto', L=-9.5)
def _():
    # se rompe: el campo que se hunde y los cristales que saltan
    d = 0.8
    e = sweep(white(d, 'campo') + 0.35 * saw(curve([(0, 700), (0.35, 130), (d, 80)], d, 'exp'), None, 14), curve([(0, 5200), (0.35, 700), (d, 200)], d, 'exp'), 1.3) * decay(d, 0.16, 0.002)
    a, b = hit(src('oga:dishes-4')), hit(src('oga:ground_slam-2'))
    t = grains(hp(lead(src('oga:dishes-4')), 1500), 0.9, 0.05, 34, 'esc-roto', 5) * decay(0.9, 0.24, 0.02)
    y = mix((_escudo('escudo-roto', -3), 0, -5), (lv(e), 0, -4), (lv(a), 0, 0), (lv(speed(b, .85)), 0.01, -2), (lv(t), 0.06, -8), (lv(hit(src('imp:impactPunch_heavy_001'))), 0, -6))
    return room(y, 0.7, -15, seed='avisos')


def _coin(seed, at=0.0, f=None):
    """Una moneda: dos parciales altos que baten, con su canto."""
    r = rng(('moneda', seed))
    f = f or r.uniform(2300, 2900)
    d = 0.7
    k = [1, 1.012, 1.52, 2.09, 2.83, 3.71]
    y = modal([f * q for q in k], [0.16, 0.14, 0.1, 0.07, 0.05, 0.03], [1, 0.8, 0.7, 0.6, 0.4, 0.3], d, seed)
    return norm(y)


for _i, _s in enumerate(('', '-2', '-3')):
    @snd('moneda' + _s, L=-15.5, lo=200)
    def _(i=_i):
        c = hit(src(('cas:chip-lay-1', 'cas:chip-lay-2', 'cas:chip-lay-3')[i]))
        h = hit(src(('rpg:handleCoins2', 'cas:chips-collide-2', 'cas:chips-collide-3')[i]))[: n(.2)]
        f = 2350 * 2 ** ((0, 2, 4)[i] / 12)
        y = mix((lv(_coin(i, f=f)), 0, -4), (lv(_coin(i + 9, f=f * 4 / 3)), 0.065, 0), (lv(c), 0, -4), (lv(h), 0.02, -7))
        return room(y, 0.4, -18, seed='avisos')


@snd('monedas', L=-13, lo=180)
def _():
    # la bolsa de oro que se abre: el puñado que cae y las que ruedan
    r = rng('monedas')
    L = [(lv(hit(src('rpg:handleCoins2'))), 0, 0), (lv(hit(src('rpg:handleCoins'))), 0.12, -2), (lv(hit(src('rpg:clothBelt2'))[: n(.3)]), 0, -8)]
    pz = ['cas:chips-collide-1', 'cas:chips-collide-2', 'cas:chips-handle-3', 'cas:chip-lay-1', 'cas:chip-lay-3', 'oga:bell-2', 'oga:clang-4']
    for i in range(12):
        u = (i / 12) ** 1.3
        L.append((lv(speed(hit(src(pz[int(r.integers(0, len(pz)))]))[: n(.25)], float(r.uniform(.9, 1.35)))), 0.04 + 0.75 * u + float(r.uniform(0, .03)), -4 - 9 * u))
    for i in range(3):
        L.append((lv(_coin(('bolsa', i), f=(2350, 3136, 2794)[i])), (0.05, 0.2, 0.42)[i], -7 - 2 * i))
    return room(mix(*L), 0.45, -17, seed='avisos')


@snd('gema', L=-14)
def _():
    # el cristal que tintinea
    y = mix((rmsn(bell(M(90), 1.1, 0.26, 1.8, 2.76), .1), 0, 0), (rmsn(bell(M(97), 1.0, 0.2, 1.2, 2.0), .1), 0.05, -4), (rmsn(bell(M(102), 0.9, 0.16, 1.0, 2.4), .1), 0.1, -8), (norm(lead(src('imp:impactGlass_light_002'))), 0, -12))
    return room(y, 0.9, -12, seed='avisos')


@snd('cofre', L=-12)
def _():
    # el cofre: el cerrojo, la tapa que cruje y la luz que sale
    u = lead(src('oga:unlock-2'))[: n(0.5)]
    k = lead(src('rpg:creak2'))
    t = lead(src('imp:impactWood_heavy_002'))
    g = [74, 78, 81, 86, 90, 93, 98]
    h = orch([(i * 0.05, m, 0.7, 90) for i, m in enumerate(g)], 8, 1.7)
    p = orch([(0, 62, 0.9, 90), (0, 69, 0.9, 90), (0, 74, 0.9, 90), (0, 78, 0.9, 88)], 48, 1.7)
    y = mix((norm(fade(u, 0, .1)), 0, -6), (norm(speed(k, 0.9)[: n(0.7)]), 0.16, -7), (norm(t), 0.48, -4), (rmsn(h, .1), 0.46, -1), (rmsn(p, .1), 0.46, -7), (rmsn(swish(0.9, [(0, 500), (1, 6500)], peak=0.6, seed='cofre'), .1), 0.3, -12))
    return room(y, 1.0, -13, seed='avisos')


for _i, _s in enumerate(('', '-2', '-3')):
    @snd('fruta' + _s, L=-15)
    def _(i=_i):
        # la fruta: el chasquido jugoso del rabillo y una nota de madera (cada una, la suya: la, si, re)
        m = (81, 83, 86)[i]
        k = orch([(0, m, 0.2, 112)], 108, 0.7)
        p = lead(src(('oga:pop-1', 'oga:pop-2', 'oga:pop-4')[i]))
        e = lead(src(('oga:eat-1', 'oga:eat-4', 'oga:eat-5')[i]))[: n(0.14)]
        y = mix((rmsn(k, .1), 0.02, 0), (norm(p), 0, -4), (norm(fade(e, 0, .06)), 0, -10), (rmsn(bell(M(m + 12), 0.4, 0.09, 0.9), .1), 0.02, -9))
        return room(y, 0.35, -17, seed='avisos')


@snd('orbe', L=-13)
def _():
    # el orbe: cuatro campanitas de cristal que suben
    L = [(rmsn(bell(M(m), 0.9, 0.13 + 0.03 * i, 1.5, 3.01), .1), i * 0.045, (-4, -3, -2, 0)[i]) for i, m in enumerate((81, 85, 88, 93))]
    y = mix(*L, (rmsn(swish(0.3, [(0, 1500), (1, 8000)], peak=0.5, seed='orbe'), .1), 0, -13), (rmsn(soft(M(69), 0.4, 0.1, 0.004), .1), 0, -6))
    return room(y, 0.7, -13, seed='avisos')


@snd('campana', L=-12)
def _():
    # la campana del muelle (Arcos): bronce de verdad —la nota de abajo, la suya, la tercera, la quinta y la octava, cada una con su
    # cola— y el golpe de la mano en el primer milisegundo
    f = M(74)
    y = modal([f * r for r in (0.5, 1, 1.003, 1.26, 1.5, 2, 2.006, 2.52, 3.01, 4.12, 5.43, 6.8)], [1.5, 1.1, 1.05, 0.7, 0.55, 0.6, 0.58, 0.32, 0.25, 0.16, 0.1, 0.07],
              [0.55, 0.8, 0.5, 0.5, 0.35, 1.0, 0.6, 0.45, 0.4, 0.3, 0.22, 0.15], 2.6, seed='campana', hard=1.0)
    g = hp(white(0.05, 'campana'), 1800) * decay(0.05, 0.008)
    return room(mix((rmsn(y, .1), 0, 0), (rmsn(g, .1), 0, -9), (rmsn(thump(150, 0.15, 0.03), .1), 0, -8)), 1.0, -15, seed='avisos')


@snd('aro', L=-13)
def _():
    # pasas por el aro: el aire que te abraza y el acorde que se queda detrás
    w = swish(0.75, [(0, 500), (0.35, 3200), (1, 700)], q=0.8, peak=0.32, a=1.6, b=1.8, seed='aro')
    c = orch([(0.1, 74, 0.8, 104), (0.13, 78, 0.8, 100), (0.16, 81, 0.8, 104), (0.2, 86, 0.8, 104)], 8, 1.6)
    g = orch([(0.1, 86, 0.8, 92), (0.18, 93, 0.8, 92)], 9, 1.6)
    y = mix((rmsn(w, .1), 0, -1), (rmsn(c, .1), 0, 0), (rmsn(g, .1), 0, -7))
    return room(y, 0.8, -13, seed='avisos')


@snd('percu-bombo', L=-15)
def _():
    # el Flow sin música: un bombo redondo y cálido, de los de clase (sin chasquido que canse)
    k = thump(52, 0.42, 0.11, 2.6)
    b = lp(white(0.03, 'bombo'), 2600) * decay(0.03, 0.005)
    y = mix((rmsn(k, .1), 0, 0), (rmsn(b, .02), 0, -20))
    return room(y, 0.25, -24, seed='avisos', bright=0.5)


@snd('percu-caja', L=-19)
def _():
    # y su palmada: madera y aire, corta
    c = bp(white(0.16, 'caja'), 900, 5200) * decay(0.16, 0.035)
    w = tone(curve([(0, 230), (0.03, 185), (0.14, 178)], 0.14, 'exp')) * decay(0.14, 0.035)
    y = mix((rmsn(c, .06), 0, 0), (rmsn(w, .06), 0, -4))
    return room(y, 0.3, -18, seed='avisos', bright=0.8)
