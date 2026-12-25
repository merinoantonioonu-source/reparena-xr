"""Golpes, choques, saltos y aire: lo que suena desde un sitio."""
from reg import *


def scatter(names, seed, count, t0, t1, rate=(0.85, 1.25), g=(-14, -4), dens=1.6):
    """Trozos que caen: golpecitos sueltos, cada vez más espaciados y flojos."""
    r = rng(('trozos', seed))
    L = []
    for i in range(count):
        u = r.random() ** dens
        x = lead(src(names[int(r.integers(0, len(names)))]))[: n(0.4)]
        L.append((lv(speed(x, float(r.uniform(*rate)))), t0 + (t1 - t0) * u, float(r.uniform(*g)) - 9 * u))
    return mix(*L)


# ---------------------------------------------------------------- metal, piedra, madera, carne
for _i in range(3):
    @snd('impacto-metal' + S(_i), L=-13)
    def _(i=_i):
        # un golpe a la chapa de un robot: el chasquido, la plancha que vibra y el bulto que hay detrás
        a = hit(src(f'imp:impactMetal_light_00{i}'))
        c = hit(src(('oga:clang-1', 'oga:clang-3', 'oga:clang-2')[i]))[: n(0.5)] * decay(0.5, 0.11, 0.001)
        e = hit(src(('oga:hammer-5', 'oga:hammer-4', 'oga:hammer-3')[i]))
        f = (300, 352, 262)[i]
        p = plate(f, 30, 0.7, 0.13, ('chapa', i), tilt=0.1, damp=0.25, hard=2) + 0.5 * plate(f * 1.93, 18, 0.7, 0.1, ('chapa2', i), tilt=0.1, damp=0.2, hard=2)
        b = hit(src(f'imp:impactPunch_heavy_00{i}'))
        k = lead(src('rpg:metalLatch'))
        y = mix((lv(speed(a, 0.62)), 0, -2), (lv(hp(c, 200)), 0, -5), (lv(speed(e, 0.6)), 0, -5), (lv(drive(norm(p) * .7, 1.8)), 0, -2), (lv(b), 0, -5), (lv(speed(k, 0.8 + 0.1 * i)), 0.05 + 0.02 * i, -15))
        return room(eq(y, (3000, -3, 0.9)), 0.4, -17, seed='nave')

for _i in range(3):
    @snd('golpe-piedra' + S(_i), L=-12)
    def _(i=_i):
        # roca contra roca: el crujido seco, el bulto y la gravilla que salta
        a = hit(src(('oga:ground_slam-3', 'oga:ice-4', 'oga:ground_slam-1')[i]))[: n(0.4)]
        m = hit(src(f'imp:impactMining_00{(1, 2, 3)[i]}'))[: n(0.35)]
        p = hit(src(f'imp:impactPlate_heavy_00{i}'))
        g = grains(lead(src('oga:ice-2')), 0.7, 0.05, 45, ('grava', i), 3) * decay(0.7, 0.12, 0.03)
        a = lp(speed(a, 0.6), 5200)
        y = mix((lv(a * decay(len(a) / SR, 0.12)[: len(a)]), 0, 0), (lv(speed(m, 0.8)), 0, -4), (lv(speed(p, 0.7)), 0, -3), (lv(thump(62, 0.35, 0.075)), 0, -6), (lv(lp(speed(g, 0.8), 6000)), 0.03, -11))
        return room(y, 0.45, -18, seed='aire libre', bright=0.7)

for _i in range(2):
    @snd('barril' + S(_i), L=-11)
    def _(i=_i):
        # el barril que revienta: el crujido de las duelas, el bombo hueco y las tablas que caen
        a = lead(src(('oga:ground_slam-5', 'oga:ground_slam-2')[i]))
        w = lead(src(f'imp:impactPlank_medium_00{i}'))[: n(0.4)]
        h = lead(src(f'imp:impactWood_heavy_00{i}'))
        t = lead(src(f'oga:twig_snap-{i + 1}'))
        m = modal([148, 231, 312, 455, 640, 880], [0.09, 0.07, 0.06, 0.05, 0.04, 0.03], [1, .8, .8, .6, .5, .4], 0.4, ('barril', i))
        d = scatter([f'imp:impactWood_light_00{k}' for k in range(3)] + ['imp:impactPlank_medium_002', 'oga:wood_chop-2', 'oga:wood_chop-5'], ('barril', i), 9, 0.08, 0.75, (0.8, 1.5))
        y = mix((lv(lp(speed(a, 0.8), 7000)), 0, -1), (lv(w), 0, -2), (lv(h), 0, -4), (lv(speed(t, 0.6)), 0.01, -9), (lv(m), 0, -4), (lv(d), 0, -4))
        return room(y, 0.4, -17, seed='aire libre')

for _i in range(3):
    @snd('tablas' + S(_i), L=-20)
    def _(i=_i):
        # una tabla que se levanta: cruje y golpea
        k = fade(lead(src(('rpg:doorOpen_1', 'oga:sawing-1', 'rpg:doorOpen_2')[i]))[: n(0.13)], 0.02, 0.05)
        w = hit(src(('oga:wood_chop-3', 'oga:wood_chop-5', 'oga:wood_chop-4')[i]))
        p = hit(src(f'imp:impactPlank_medium_00{i}'))[: n(0.3)]
        y = mix((lv(lp(speed(k, 0.8), 3000)), 0, -9), (lv(lp(speed(w, 1.05), 5000)), 0.1, 0), (lv(speed(p, 1.25)), 0.1, -2))
        return room(y, 0.35, -18, seed='aire libre')

for _i in range(3):
    @snd('punetazo' + S(_i), L=-9.5)
    def _(i=_i):
        # el puñetazo que entra: el restallido, la carne y el peso
        a = hit(src(f'imp:impactPunch_heavy_00{i}'))
        b = hit(src(f'imp:impactPunch_medium_00{(2, 0, 1)[i]}'))
        s = hit(src('oga:slap-1'))[: n(0.09)]
        d = hit(src('dm:dspunch'))
        c = hit(src('oga:clap-3'))
        y = mix((lv(a), 0, 0), (lv(speed(b, 1.1)), 0, -3), (lv(lp(speed(s, 0.72 + 0.08 * i), 4200)), 0, -5), (lv(speed(d, 1 + 0.1 * i)), 0, -6), (lv(speed(c, 0.9)), 0.002, -6), (lv(thump(66 + 5 * i, 0.3, 0.07)), 0, -5))
        y = drive(norm(y) * .9, 1.7)
        return room(y * curve([(0, 1), (0.16, 1), (0.42, 0)], len(y) / SR), 0.25, -20, seed='aire libre')

for _i in range(3):
    @snd('cuerpo-cae' + S(_i), L=-14)
    def _(i=_i):
        # un cuerpo que cae al suelo: el bulto, el rebote de un brazo y la ropa
        a = hit(src(f'imp:impactPunch_medium_00{i}'))
        b = hit(src(f'imp:impactSoft_heavy_00{i}'))
        c = lead(src(('rpg:cloth2', 'rpg:cloth3', 'rpg:dropLeather')[i]))
        d = lead(src(('rpg:dropLeather', 'rpg:cloth1', 'rpg:cloth2')[i]))
        w = swish(0.35, [(0, 900), (1, 300)], q=0.6, peak=0.12, seed=('polvo', i))
        y = mix((lv(speed(a, 0.8)), 0, 0), (lv(b), 0, -5), (lv(speed(c, 0.8)), 0.0, -4), (lv(speed(d, 0.9)), 0.13 + 0.03 * i, -7), (lv(speed(a, 1.15)), 0.13 + 0.03 * i, -8), (lv(w), 0.01, -12))
        return room(y, 0.3, -18, seed='aire libre')

for _i in range(2):
    @snd('chatarra' + S(_i), L=-13)
    def _(i=_i):
        # un robot que se desploma: el estruendo y las piezas que rebotan
        a = lead(src(('oga:car_crash-1', 'oga:car_crash-2')[i]))[: n(1.1)]
        c = lead(src(('oga:clang-2', 'oga:clang-1')[i]))[: n(0.8)]
        p = plate((118, 134)[i], 34, 1.0, 0.32, ('chatarra', i), tilt=0.4, damp=0.8)
        d = scatter(['imp:impactTin_medium_000', 'imp:impactTin_medium_001', 'imp:impactMetal_medium_000', 'imp:impactMetal_light_002', 'imp:impactMetal_heavy_001', 'oga:hammer-5', 'rpg:metalPot2'], ('chatarra', i), 11, 0.1, 1.05, (0.6, 1.1))
        y = mix((lv(a), 0, -2), (lv(hp(c, 120)), 0, -4), (lv(drive(norm(p) * .6, 1.5)), 0, -4), (lv(thump(58, 0.4, 0.1)), 0, -5), (lv(d), 0, -4))
        return room(eq(y, (3200, -2.5, 0.8)), 0.6, -16, seed='nave')

for _i in range(2):
    @snd('tierra' + S(_i), L=-14)
    def _(i=_i):
        # la tierra que se abre: el terrón que revienta y los cascotes que caen
        d = lead(src('oga:dig-1'))
        m = lead(src(f'imp:impactMining_00{i + 1}'))[: n(0.4)]
        g = lead(src(f'imp:footstep_grass_00{i + 1}'))
        r = grains(lead(src('oga:ice-1')), 1.0, 0.06, 34, ('tierra', i), 4) * curve([(0, 0.2), (0.12, 1), (0.4, 0.5), (1.0, 0)], 1.0)
        w = brown(0.7, ('tierra', i)) * curve([(0, 0), (0.05, 1), (0.7, 0)], 0.7) ** 1.5
        y = mix((lv(lp(speed(d, 0.62 + 0.06 * i), 4500)), 0.02, -1), (lv(speed(m, 0.75)), 0, -4), (lv(speed(g, 0.8)), 0.03, -5), (lv(lp(speed(r, 0.7), 3800)), 0.03, -5), (lv(lp(w, 260)), 0, -7))
        return room(y, 0.35, -18, seed='aire libre', bright=0.6)

for _i in range(2):
    @snd('reja' + S(_i), L=-15)
    def _(i=_i):
        # la reja de una trampilla, de un golpe: hierro pequeño y seco, y la bisagra
        a = lead(src(('oga:lever-1', 'oga:lever-2')[i]))
        h = lead(src(('oga:hammer-4', 'oga:hammer-3')[i]))
        p = plate((410, 372)[i], 20, 0.5, 0.12, ('reja', i), tilt=0.5, damp=0.7)
        k = lead(src('rpg:metalLatch'))
        m = lead(src(f'imp:impactMetal_medium_00{i}'))
        y = mix((lv(speed(m, 0.8)), 0, 0), (lv(norm(p)), 0, -3), (lv(a), 0.03, -6), (lv(speed(h, 0.8)), 0, -5), (lv(speed(k, 0.75)), 0.09, -9), (lv(thump(110, 0.2, 0.04)), 0, -7))
        return room(eq(y, (3500, -2, 0.8)), 0.35, -17, seed='nave')


# ---------------------------------------------------------------- cristal (Flow, cristales y escudos)
def ping(m, seed, d=0.9):
    f = 440 * 2 ** ((m - 69) / 12)
    return modal([f, f * 2.76, f * 5.4, f * 1.003, f * 8.2], [0.24, 0.13, 0.07, 0.22, 0.04], [1, .55, .35, .6, .2], d, seed)

for _i in range(3):
    @snd('cristal-roto' + S(_i), L=-10.5)
    def _(i=_i):
        # la gema que estalla: el golpe, el cristal que se hace añicos y su nota
        a = lead(src(('oga:dishes-4', 'oga:ground_slam-2', 'oga:dishes-2')[i]))
        b = lead(src(f'imp:impactGlass_medium_00{i}'))
        p = lead(src(f'imp:impactPunch_medium_00{i}'))
        m = (86, 81, 90)[i]
        t = grains(hp(lead(src('oga:dishes-4')), 1500), 0.55, 0.045, 40, ('añicos', i), 4) * decay(0.55, 0.14, 0.01)
        y = mix((lv(a), 0, 0), (lv(b), 0, -5), (lv(p), 0, -4), (lv(ping(m, i)), 0.004, -5), (lv(ping(m + 7, i + 5)), 0.02, -10), (lv(speed(t, 1.3)), 0.06, -9), (lv(thump(82, 0.25, 0.06)), 0, -7))
        return room(y, 0.5, -17, seed='avisos')

for _i in range(3):
    @snd('cristal-golpe' + S(_i), L=-14)
    def _(i=_i):
        # la gema que aguanta: tintinea y se resquebraja
        b = lead(src(f'imp:impactGlass_heavy_00{i}'))
        c = lead(src(('oga:ice-4', 'oga:twig_snap-1', 'oga:ice-2')[i]))[: n(0.12)]
        y = mix((lv(b), 0, 0), (lv(ping((78, 81, 83)[i], i + 9, 0.6)), 0, -3), (lv(fade(speed(c, 1.5), 0, .03)), 0.004, -8), (lv(thump(120, 0.18, 0.04)), 0, -6))
        return room(y, 0.35, -18, seed='avisos')


# ---------------------------------------------------------------- aire
for _i in range(3):
    @snd('golpe-aire' + S(_i), L=-17)
    def _(i=_i):
        # un brazo (o un arma) que corta el aire hacia ti
        d = (0.3, 0.34, 0.27)[i]
        a = swish(d, [(0, 260), (0.5, (1250, 1000, 1500)[i]), (1, 300)], q=0.9, peak=0.5, a=2.4, b=2.2, seed=('brazo', i))
        c = lead(src(f'rpg:cloth{(1, 4, 3)[i]}'))[: n(0.25)]
        y = mix((lv(a), 0, 0), (lv(lp(speed(c, 0.9), 3000)), d * 0.35, -9), (lv(lp(brown(d, i) * swell(d, 0.5, 2, 2), 300)), 0, -11))
        return room(y, 0.25, -22, seed='aire libre')

for _i in range(3):
    @snd('zumba' + S(_i), L=-13.5)
    def _(i=_i):
        # algo grande que te pasa rozando (una cuchilla, una maza, una roca): llega, ruge al lado y se va más grave
        d = (0.62, 0.7, 0.55)[i]
        k = (1.0, 0.82, 1.2)[i]
        a = swish(d, [(0, 420 * k), (0.42, 1700 * k), (0.55, 900 * k), (1, 260 * k)], q=0.8, peak=0.45, a=3.2, b=2.6, seed=('zumba', i))
        f = curve([(0, 128 * k), (0.4 * d, 122 * k), (0.56 * d, 84 * k), (d, 78 * k)], d, 'exp')
        h = lp(saw(f, None, 12) + 0.6 * saw(f * 1.5, None, 8), 900) * swell(d, 0.47, 4, 3)
        fl = 1 + 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR / 4)
        y = mix((lv(a * fl), 0, 0), (lv(h), 0, -8), (lv(lp(brown(d, ('z', i)) * swell(d, 0.47, 3, 3), 240)), 0, -8))
        return room(y, 0.35, -19, seed='aire libre')

for _i in range(2):
    @snd('arco-pasa' + S(_i), L=-14.5)
    def _(i=_i):
        # el arco de energía te pasa por encima: el zumbido que baja de tono al cruzarte y su chisporroteo
        d = (0.8, 0.9)[i]
        k = (1.0, 0.89)[i]
        f = curve([(0, 172 * k), (0.4 * d, 164 * k), (0.56 * d, 118 * k), (d, 110 * k)], d, 'exp')
        h = saw(f, None, 26) + 0.7 * saw(f * 1.007, None, 26) + 0.5 * saw(f * 2.01, None, 12)
        h = sweep(h, curve([(0, 500), (0.45 * d, 3600), (d, 380)], d, 'exp'), 1.4, 'lp') * swell(d, 0.45, 2.6, 2.4)
        a = swish(d, [(0, 700), (0.45, 3400), (1, 500)], q=0.7, peak=0.45, a=3, b=2.6, seed=('arco', i))
        c = arcs(d, ('arco', i), 60, 0.8) * swell(d, 0.47, 3, 3)
        y = mix((lv(h), 0, 0), (lv(a), 0, -2), (lv(c), 0, -10))
        return room(y, 0.4, -18, seed='aire libre')

def viento(d, seed, base=420, hollow=5.0):
    """Viento: el soplo grave y los huecos que silban, cada uno a su aire (se mueven despacio y nunca igual)."""
    r = rng(('viento', seed))
    slow = lambda f, k: k * lp(r.standard_normal(n(d) + n(2)), f)[n(2):] / (np.sqrt(f / (SR / 2)) * 0.9)
    x = pink(d, ('v', seed))
    y = 1.0 * sweep(x, base * 2 ** np.clip(slow(0.5, .45), -1, 1), 0.9, 'lp')
    for k, q, g in ((1.0, hollow, 1.2), (1.9, hollow * 1.6, .7), (3.3, hollow * 1.2, .35)):
        y += g * sweep(pink(d, ('v', seed, k)), base * k * 2 ** np.clip(slow(0.7, .4), -1, 1), q) * np.clip(1 + slow(0.8, .8), 0.15, 2.4)
    return y * np.clip(1 + slow(1.1, .35), 0.35, 1.9)

for _i in range(2):
    @snd('rafaga' + S(_i), L=-14)
    def _(i=_i):
        # una ráfaga: el viento que se levanta, silba y se va
        d = (1.9, 2.1)[i]
        return room(viento(d, ('rafaga', i), (520, 440)[i], 6) * swell(d, 0.38, 1.5, 1.7), 0.4, -22, seed='aire libre')

@snd('impulso', L=-12)
def _():
    # el empujón hacia delante: el aire que se rompe y te lleva
    d = 0.95
    a = swish(d, [(0, 350), (0.14, 3200), (0.4, 1500), (1, 420)], q=0.75, peak=0.15, a=1.3, b=2.0, seed='impulso')
    j = lp(brown(d, 'imp'), 420) * swell(d, 0.12, 1, 2.2)
    t = lead(src('imp:impactSoft_heavy_000'))
    f = curve([(0, 90), (0.16, 230), (d, 160)], d, 'exp')
    h = sweep(saw(f, None, 20), curve([(0, 300), (0.16, 2400), (d, 260)], d, 'exp'), 1.1, 'lp') * swell(d, 0.16, 1.2, 2.6)
    return room(mix((lv(a), 0, 0), (lv(j), 0, -5), (lv(t), 0.02, -5), (lv(h), 0, -7)), 0.4, -19, seed='aire libre')

@snd('despega', L=-9.5)
def _():
    # el cohete que se enciende y te sube
    d = 2.3
    x = brown(d, 'cohete') + 0.5 * pink(d, 'cohete2')
    r = src('sci:thrusterFire_000')[: n(d)]
    e = curve([(0, 0), (0.05, 1), (0.3, 0.85), (1.2, 0.55), (d, 0)], d) ** 1.2
    a = sweep(x, curve([(0, 300), (0.12, 2600), (0.9, 1500), (d, 300)], d, 'exp'), 0.7, 'lp') * e
    c = crackle(d, np.array([90, 60, 20, 3]), 'cohete', 300, 4500, 0.004) * e
    w = swish(1.5, [(0, 300), (0.6, 3800), (1, 1800)], q=0.8, peak=0.35, seed='sube')
    return room(mix((lv(drive(norm(a), 2)), 0, 0), (lv(r * e), 0, -4), (lv(c), 0, -11), (lv(w), 0.05, -7), (lv(thump(52, 0.6, 0.16, 2.6)), 0, -4)), 0.7, -18, seed='aire libre')

for _i in range(3):
    @snd('aleteo' + S(_i), L=-15.5)
    def _(i=_i):
        # un ala grande que bate: el cuero que restalla y el aire que empuja
        w = lead(src('oga:wing_flap-2'))
        c = lead(src(('rpg:cloth4', 'rpg:cloth2', 'rpg:cloth3')[i]))[: n(0.3)]
        d = 0.42
        a = swish(d, [(0, 240), (0.35, (900, 760, 1050)[i]), (1, 220)], q=0.7, peak=0.32, a=1.6, b=2, seed=('ala', i))
        y = mix((lv(speed(w, (0.62, 0.55, 0.7)[i])), 0, -1), (lv(lp(speed(c, 0.7), 2600)), 0.02, -5), (lv(a), 0, -2), (lv(thump(64, 0.25, 0.06, 1.5, 0.02)), 0.02, -8))
        return room(y, 0.25, -21, seed='aire libre')


# ---------------------------------------------------------------- saltos y caídas
for _i in range(2):
    @snd('salto' + S(_i), L=-18)
    def _(i=_i):
        c = lead(src(f'rpg:cloth{(1, 3)[i]}'))[: n(0.3)]
        a = swish(0.32, [(0, 420), (0.55, 1900), (1, 1100)], q=0.8, peak=0.35, a=1.5, b=2, seed=('salto', i))
        f = lead(src(f'imp:footstep_grass_00{i}'))[: n(0.25)]
        return room(mix((lv(a), 0.02, 0), (lv(speed(c, 1.1)), 0, -6), (lv(f), 0, -6)), 0.25, -21, seed='aire libre')

@snd('supersalto', L=-13)
def _():
    d = 0.9
    a = swish(d, [(0, 300), (0.4, 3000), (1, 900)], q=0.8, peak=0.22, a=1.3, b=2, seed='super')
    f = curve([(0, 196), (0.3, 587), (d, 587)], d, 'exp')
    t = tone(f, None, ((1, 1), (2, .5), (3, .25), (4, .12))) * curve([(0, 0), (0.03, .8), (0.3, 1), (0.5, .35), (d, 0)], d) ** 1.4
    k = lead(src('imp:impactSoft_heavy_001'))
    return room(mix((lv(a), 0, 0), (lv(t), 0, -4), (lv(k), 0, -3), (lv(thump(70, .3, .07)), 0, -6)), 0.5, -16, seed='avisos')

for _i in range(2):
    @snd('trampolin' + S(_i), L=-12.5)
    def _(i=_i):
        # la seta que te lanza: la membrana tensa que cede y dispara hacia arriba
        d = 0.6
        k = (1, 1.12)[i]
        f = curve([(0, 118 * k), (0.05, 92 * k), (0.2, 262 * k), (0.34, 330 * k), (d, 345 * k)], d, 'exp')
        v = 1 + 0.045 * np.sin(2 * np.pi * 17 * np.arange(n(d)) / SR) * decay(d, 0.2, 0.05)
        t = tone(f * v, None, ((1, 1), (2, .45), (3, .22), (5, .06))) * curve([(0, 0), (0.01, 1), (0.12, .8), (0.3, .5), (d, 0)], d) ** 1.3
        m = lead(src(('pi:drum_tom_lo_hard', 'pi:drum_tom_mid_hard')[i]))[: n(0.3)]
        a = swish(0.5, [(0, 400), (0.6, 2600), (1, 1200)], q=0.8, peak=0.4, seed=('tramp', i))
        return room(mix((lv(t), 0, 0), (lv(m), 0, -3), (lv(a), 0.06, -5)), 0.35, -18, seed='avisos')

for _i in range(3):
    @snd('aterriza' + S(_i), L=-17)
    def _(i=_i):
        # caes de pie: las suelas, el peso y la hierba
        g = hit(src(f'imp:footstep_grass_00{i}'))[: n(0.4)]
        s = hit(src(f'imp:footstep_snow_00{i}'))
        b = hit(src(f'imp:impactSoft_medium_00{i}'))
        r = hit(src(f'rpg:footstep0{(3, 8, 6)[i]}'))
        return room(mix((lv(speed(g, .9)), 0, -2), (lv(s), 0, -4), (lv(b), 0, -2), (lv(r), 0.012, -6), (lv(speed(r, 1.12)), 0.045, -9)), 0.2, -22, seed='aire libre')

for _i in range(2):
    @snd('tropiezo' + S(_i), L=-12)
    def _(i=_i):
        # chocas: el golpe sordo, la tierra que salta y el paso perdido
        a = hit(src(f'imp:impactPunch_medium_00{(1, 2)[i]}'))
        w = hit(src(f'imp:impactWood_medium_00{i}'))
        d = lead(src('oga:dig-1'))[: n(0.4)]
        s = hit(src(f'rpg:footstep0{(1, 4)[i]}'))
        return room(mix((lv(a), 0, 0), (lv(w), 0, -4), (lv(lp(speed(d, .8), 4000)), 0.03, -9), (lv(s), 0.17, -9), (lv(speed(s, 1.1)), 0.3, -13), (lv(thump(74, .3, .07)), 0, -5)), 0.25, -20, seed='aire libre')


# ---------------------------------------------------------------- fuego y electricidad
for _i in range(2):
    @snd('fuego' + S(_i), L=-11.5)
    def _(i=_i):
        # la llamarada: el fogonazo que se hincha, ruge y chisporrotea
        d = (1.25, 1.05)[i]
        x = brown(d, ('fuego', i)) + 0.6 * pink(d, ('fuego2', i))
        e = curve([(0, 0), (0.2, 1), (0.45, .8), (0.8, .4), (d, 0)], d) ** 1.4
        fl = 1 + 0.18 * np.clip(lp(rng(('llama', i)).standard_normal(n(d)), 16) * 26, -1, 1)
        a = hp(sweep(x, curve([(0, 300), (0.22, 3400), (0.5, 1500), (d, 420)], d, 'exp'), 0.7, 'lp'), 190) * e * fl
        c = crackle(d, np.array([260, 170, 90, 20]), ('fuego', i), 900, 8000, 0.0016) * e
        w = swish(0.9, [(0, 260), (0.35, 1500), (1, 380)], q=0.6, peak=0.35, seed=('fogonazo', i))
        k = lead(src(('oga:campfire-2', 'oga:campfire-3')[i]))[: n(d)]
        return room(mix((lv(drive(norm(a), 1.6)), 0, 0), (lv(c), 0.03, -15), (lv(hp(k, 300) * curve([(0, .6), (0.3, 1), (d, .2)], d)[: len(k)]), 0, -15), (lv(w), 0.03, 2)), 0.4, -20, seed='aire libre')

for _i in range(3):
    @snd('chispazo' + S(_i), L=-12.5)
    def _(i=_i):
        # la descarga: el latigazo y el arco que sisea a cincuenta ciclos, se deshilacha y se corta
        d = (0.46, 0.4, 0.55)[i]
        r = rng(('zap', i))
        t = np.arange(n(d)) / SR
        w = r.standard_normal(n(d))
        # (el arco salta dos veces por ciclo de la corriente: un zumbido áspero y fijo, no un petardeo)
        buzz = np.abs(np.sin(2 * np.pi * (100, 120, 110)[i] * t)) ** 6 * 0.8 + 0.2
        fl = np.clip(1 + 14 * lp(r.standard_normal(n(d)), 34), 0.12, 1.8)
        z = bp(w * buzz * fl, 2600, 10500, 2) + 0.5 * sweep(w * buzz * fl, curve([(0, 5200), (d, 1700)], d, 'exp'), 2.2)
        z *= curve([(0, 1), (0.05, .7), (0.7 * d, .4), (d, 0)], d) ** 1.1
        s = hit(src(('oga:turret-2', 'pi:perc_snap2', 'oga:whip-1')[i]))[: n(0.05)]
        c = crackle(d, np.array([700, 300, 120, 30]), ('zap', i), 2500, 12000, 0.0007) * decay(d, .2)
        g = fm(curve([(0, 2400), (0.05, 700), (d, 420)], d, 'exp'), 1.37, 2.5) * decay(d, 0.045)
        y = mix((lv(z), 0, 0), (lv(hp(s, 900)), 0, -3), (lv(c), 0, -7), (lv(g), 0, -10), (lv(thump(95, .14, .03)), 0, -10))
        return room(eq(y, (6000, -3, .8)), 0.35, -18, seed='nave')


# ---------------------------------------------------------------- compuertas
def _tope(at, L, seed):
    return [(x, at, g) for x, g in L]

def rueda(x, d, size=0.09, rate=26, seed=0, f=1500):
    """Algo pesado que corre por su carril: trocitos de un golpe, uno tras otro, y el traqueteo."""
    return lp(grains(x, d, size, rate, seed, 2), f) * curve([(0, 0), (0.1, 1), (0.85 * d, .8), (d, 0)], d)

@snd('compuerta', L=-12)
def _():
    # la compuerta de acero: el cerrojo que salta, el vapor, las hojas que ruedan y el tope
    D = 0.95
    hy = lp(hp(lead(src('oga:whoosh-1'))[: n(0.8)], 500), 6500) * decay(0.8, 0.22, 0.015)
    mo = lead(src('pi:mehackit_robot3'))[: n(1.0)]
    mo = lp(speed(mo, 0.62), 2600)[: n(D)] * curve([(0, 0), (0.08, 1), (0.8, .9), (D, 0)], D)
    lo = lp(brown(D, 'carril') * (1 + 0.5 * np.sin(2 * np.pi * 23 * np.arange(n(D)) / SR)), 320) * curve([(0, 0), (0.1, 1), (0.85, .9), (D, 0)], D)
    ro = rueda(hit(src('oga:clang-2')), D, 0.06, 34, 'rueda', 1900)
    a, b, k = hit(src('imp:impactMetal_heavy_001')), hit(src('imp:impactPlate_heavy_002')), hit(src('oga:hammer-4'))
    tp = mix((lv(plate(210, 28, 0.8, .15, 'tope', tilt=.2, damp=.3)), 0, -4), (lv(speed(b, .7)), 0, -1), (lv(speed(hit(src('imp:impactMetal_light_001')), .5)), 0, -5), (lv(thump(58, .35, .08)), 0, -4))
    y = mix((lv(speed(a, .7)), 0, -4), (lv(speed(k, .6)), 0, -6), (lv(thump(74, .2, .05)), 0, -9), (lv(hy), 0.03, -7), (lv(mo), 0.06, -5), (lv(lo), 0.06, -4), (lv(ro), 0.08, -9), (lv(tp), 0.06 + D, 0))
    return room(y, 0.8, -16, seed='nave')

@snd('compuerta-madera', L=-13)
def _():
    # el portón de madera: la tranca, las tablas que crujen al correr y el golpe contra el marco
    D = 0.85
    s = lead(src('oga:sawing-1'))[: n(0.9)]
    r = rueda(s, D, 0.1, 22, 'porton', 1500)
    c = lead(src('dm:dssgtsit'))[: n(0.8)]
    w, p, w2 = hit(src('imp:impactWood_heavy_000')), hit(src('imp:impactPlank_medium_000'))[: n(.45)], hit(src('oga:wood_chop-3'))
    d = lead(src('rpg:doorOpen_2'))[: n(.5)]
    m = modal([118, 171, 243, 330, 452, 610], [.07, .06, .05, .045, .035, .03], [.8, 1, .8, .7, .5, .4], .4, 'porton')
    y = mix((lv(d), 0, -3), (lv(w2), 0.0, -4), (lv(lp(hp(c, 160), 2600) * curve([(0, 0), (.1, 1), (.6, .8), (.8, 0)], .8)[: len(c)]), 0.08, -9), (lv(r), 0.08, -4), (lv(m), 0.1 + D, -3), (lv(speed(p, .85)), 0.1 + D, -1), (lv(w), 0.1 + D, -4), (lv(speed(w2, .8)), 0.1 + D, -4), (lv(thump(66, .3, .07)), 0.1 + D, -7))
    return room(y, 0.45, -18, seed='aire libre')

@snd('compuerta-hierro', L=-13)
def _():
    # la verja de hierro sobre piedra: la cadena, la losa que arrastra y el golpe
    D = 0.95
    h = lead(src('oga:chain-3'))
    ch = lp(np.tile(h, 3)[: n(D)], 4200) * curve([(0, .3), (0.15, 1), (0.8, .8), (D, 0)], D)
    r = rueda(lead(src('oga:ice-1')), D, 0.1, 26, 'losa', 1300)
    a = hit(src('imp:impactMetal_heavy_001'))
    # (el chirrido: el hierro seco, un roce que patina, no una flauta)
    q = sweep(white(D, 'roce') * (0.4 + 0.6 * (np.sin(2 * np.pi * np.cumsum(curve([(0, 31), (D, 52)], D)) / SR) > 0)), curve([(0, 1250), (0.5, 1650), (D, 1400)], D, 'exp'), 14) * curve([(0, 0), (.12, 1), (.7, .6), (D, 0)], D)
    tp = mix((lv(plate(236, 26, 0.9, .2, 'verja', tilt=.2, damp=.3)), 0, -3), (lv(speed(a, .6)), 0, -2), (lv(speed(hit(src('oga:hammer-5')), .5)), 0, -6), (lv(thump(62, .35, .08)), 0, -5), (lv(speed(hit(src('imp:impactMining_001'))[: n(.4)], .8)), 0, -4))
    y = mix((lv(speed(a, .8)), 0, -5), (lv(speed(ch, .8)), 0.03, -9), (lv(q), 0.06, -9), (lv(r), 0.05, -4), (lv(tp), 0.08 + D, 0))
    return room(y, 0.8, -16, seed='nave')
