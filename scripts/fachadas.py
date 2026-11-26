# -*- coding: utf-8 -*-
"""
Pipa Somiedo · «Arriba cuatro, abajo dos» · las dos fachadas reales dibujadas a línea, piedra a piedra.
  python -I -X utf8 scripts/fachadas.py [--vista carpeta]

Salidas: partes/fachada-pipa.svg, partes/fachada-ablugo.svg (inline en la portada) y data/fachadas.json (viewBox,
polígonos de cada planta para los botones, nombre de cada apartamento).

Cómo está hecho (receta de biblioteca-movimiento/referencias/fachada-que-se-construye, rehecha para estas casas):
  * Todo va en coordenadas de la FOTO de cada casa (Casa Pipa 1024×768; Al Ablugo 800×600). Así, al final, la foto se
    pone debajo en el mismo sistema y cada piedra cae sobre la suya.
  * La mampostería se SEGMENTA de la foto: piedra = más oscura o más saturada que la junta de su alrededor; distancia +
    watershed para separar las que se tocan; cada piedra se simplifica (Douglas-Peucker + Chaikin). Su forma y su sitio
    son los de la foto; no se inventa ninguna.
  * Ventanas, puertas, dinteles de madera, alero, tejas, escalera, barandillas, farol, bajante y hórreo: geometría
    MEDIDA A MANO sobre la foto ampliada con rejilla (ref: scratchpad, ver README).
  * Cada trazo es un <path pathLength="1"> con --d (cuándo empieza, en s) y --t (cuánto tarda): la CSS lo dibuja de
    abajo arriba al entrar (piedra a piedra dentro de cada hilada, porque un path con muchas piedras se dibuja en orden).
  * Las ventanas de cada planta tienen su «luz» (vidrio relleno con un degradado cálido) en <g class="luz" data-apto>,
    que la portada enciende al pasar, tocar o enfocar esa planta.
"""
import os, sys, json, math
import numpy as np
import cv2

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
WEB = os.path.join(RAIZ, 'ref', 'origen', 'web')
VISTA = sys.argv[sys.argv.index('--vista') + 1] if '--vista' in sys.argv else None


# ------------------------------------------------------------------ utilidades
def chaikin(pts, it=1):
    p = [np.array(x, float) for x in pts]
    for _ in range(it):
        q = []
        n = len(p)
        for i in range(n):
            a, b = p[i], p[(i + 1) % n]
            q.append(a * .75 + b * .25); q.append(a * .25 + b * .75)
        p = q
    return [tuple(x) for x in p]


def f1(v):
    s = ('%.1f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def d_poli(pts, cerrar=True):
    return 'M' + 'L'.join(f1(x) + ' ' + f1(y) for x, y in pts) + ('Z' if cerrar else '')


def d_linea(*pts):
    return d_poli(pts, False)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def caja(x0, y0, x1, y1):
    return d_poli(rect(x0, y0, x1, y1))


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def festón(a, b, paso=13, alto=4.5):
    """Borde de tejas (teja árabe vista de canto): una media onda cada 'paso' a lo largo de a→b, hacia abajo."""
    L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(2, round(L / paso))
    ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    nx, ny = -uy, ux
    if ny < 0: nx, ny = -nx, -ny               # la normal, hacia abajo
    s = 'M%s %s' % (f1(a[0]), f1(a[1]))
    for i in range(n):
        p0 = lerp(a, b, i / n); p1 = lerp(a, b, (i + 1) / n); m = lerp(p0, p1, .5)
        s += 'Q%s %s %s %s' % (f1(m[0] + nx * alto * 2), f1(m[1] + ny * alto * 2), f1(p1[0]), f1(p1[1]))
    return s


def tejas_hiladas(a, b, c, d, n=4):
    """Hiladas de teja entre el borde a→b y la línea c→d (paralelas)."""
    out = ''
    for k in range(1, n):
        t = k / n
        out += d_linea(lerp(a, c, t), lerp(b, d, t))
    return out


# ------------------------------------------------------------------ piedras
def piedras(foto, region, huecos, sig=8, k=1.5, d0=1.5, minarea=16, maxarea=2600, invertir=False):
    IM = cv2.imread(foto); H, W = IM.shape[:2]
    LAB = cv2.cvtColor(IM, cv2.COLOR_BGR2LAB).astype(np.float32); L = LAB[:, :, 0]
    S = cv2.cvtColor(IM, cv2.COLOR_BGR2HSV)[:, :, 1].astype(np.float32)
    Ls = cv2.GaussianBlur(L, (0, 0), 0.8); loc = cv2.GaussianBlur(Ls, (0, 0), sig)
    Ss = cv2.GaussianBlur(S, (0, 0), 0.8); sloc = cv2.GaussianBlur(Ss, (0, 0), sig)
    score = ((Ls - loc) if invertir else (loc - Ls)) + 0.6 * (Ss - sloc)
    st = (score > k).astype(np.uint8)
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(region, np.int32)], 255)
    for h in huecos: cv2.fillPoly(m, [np.array(h, np.int32)], 0)
    st[m == 0] = 0
    st = cv2.morphologyEx(st, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    dist = cv2.distanceTransform(st, cv2.DIST_L2, 5)
    nm, mk = cv2.connectedComponents((dist > d0).astype(np.uint8)); mk = mk.astype(np.int32)
    mk[(st > 0) & (dist <= d0)] = 0
    mk[st == 0] = nm + 1
    g = cv2.cvtColor(np.clip(255 - dist * 30, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    cv2.watershed(g, mk)
    res = []
    for i in range(1, nm):
        r = ((mk == i) & (st > 0)).astype(np.uint8)
        a = int(r.sum())
        if a < minarea or a > maxarea: continue
        cs, _ = cv2.findContours(r, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea)
        (cx, cy), (w, h), _ = cv2.minAreaRect(c)
        if min(w, h) < 2.2 or max(w, h) / max(1, min(w, h)) > 5.5: continue
        ap = cv2.approxPolyDP(c, 1.05, True).reshape(-1, 2).astype(float)
        if len(ap) < 3: continue
        pts = chaikin([tuple(p) for p in ap], 1)
        # medio píxel más grande: la erosión se comió la junta y la junta la pone el trazo
        pts = [(x + (0.5 if x > cx else -0.5), y + (0.5 if y > cy else -0.5)) for x, y in pts]
        res.append({'pts': pts, 'cx': cx, 'cy': cy})
    return res


def hiladas(lista, n, y0, y1, desde, hasta, clase, extra=''):
    """Reparte las piedras en n hiladas por altura (de abajo arriba) y devuelve trazos con su retardo."""
    out = []
    for k in range(n):
        ya = y1 - (y1 - y0) * (k + 1) / n; yb = y1 - (y1 - y0) * k / n
        sel = [p for p in lista if ya <= p['cy'] < yb or (k == n - 1 and p['cy'] < ya) or (k == 0 and p['cy'] >= yb)]
        sel.sort(key=lambda p: p['cx'])
        if not sel: continue
        d = ''.join(d_poli(p['pts']) for p in sel)
        t0 = desde + (hasta - desde) * k / n
        out.append(trazo(d, t0, (hasta - desde) / n * 1.9, clase + extra))
    return out


def trazo(d, t0, dur, clase):
    return '<path class="t %s" pathLength="1" style="--d:%.2fs;--t:%.2fs" d="%s"/>' % (clase, t0, dur, d)


def vidrio(pts):
    return d_poli(pts)


# ------------------------------------------------------------------ CASA PIPA (foto 1024×768)
def casa_pipa():
    foto = os.path.join(WEB, 'fotos_pagina_web__fotos_pagina_web__Aptos._Casa_Pipa_Pola__Exterior(1).jpg')
    VB = [0, 92, 1024, 648]
    # huecos (no hay piedra): ventanas con su recercado, puerta, farol, bajante, barandilla…
    H_LF = [rect(16, 298, 80, 468), rect(146, 296, 208, 436), rect(262, 262, 380, 436), rect(174, 434, 200, 468),
            rect(96, 470, 158, 596), rect(46, 494, 70, 538), rect(200, 488, 282, 700), rect(286, 474, 372, 634),
            rect(424, 160, 446, 730), rect(0, 260, 22, 640)]
    H_G = [rect(440, 150, 500, 262), rect(572, 228, 632, 340), rect(658, 262, 720, 450), rect(652, 356, 800, 460),
           rect(540, 484, 614, 632), rect(424, 160, 446, 730)]
    LF = [(20, 276), (448, 200), (448, 722), (205, 690), (20, 622)]
    GA = [(452, 142), (672, 110), (793, 292), (793, 446), (652, 448), (652, 640), (448, 722)]
    P = piedras(foto, LF, H_LF, k=1.1) + piedras(foto, GA, H_G, k=1.1)
    # fuera las piedras segmentadas que caen en la columna de los sillares de esquina (se redibujan aparte)
    P = [p for p in P if not (414 <= p['cx'] <= 490 and p['cy'] > 210)]
    bajas = [p for p in P if p['cy'] >= 468]
    altas = [p for p in P if p['cy'] < 468]

    T = []   # trazos del dibujo, en orden de obra
    # 0) suelo y arranque de muros
    T.append(trazo(d_linea((0, 620), (205, 690), (448, 724), (652, 642), (800, 590), (1024, 596)), 0.0, .55, 't--suelo'))
    T.append(trazo(d_linea((20, 622), (20, 276)) + d_linea((448, 722), (448, 142)) + d_linea((652, 640), (652, 448)), .1, .5, 't--arista'))
    # 1) planta baja: piedra de abajo arriba
    T += hiladas(bajas, 5, 468, 725, .25, 1.05, 't--piedra')
    # 2) planta baja: huecos (dinteles de madera, puerta, ventanas)
    baja = ''
    baja += caja(100, 474, 155, 490) + caja(112, 490, 148, 588) + d_linea((130, 490), (130, 588)) + d_linea((112, 539), (148, 539)) + d_linea((106, 590), (154, 594))
    baja += caja(52, 500, 65, 532)
    baja += d_poli([(204, 492), (280, 494), (280, 690), (204, 688)]) + caja(228, 500, 258, 682) + d_linea((243, 500), (243, 682))
    baja += caja(290, 480, 368, 500) + caja(308, 502, 360, 618) + d_linea((334, 502), (334, 618)) + d_linea((308, 540), (360, 540)) + d_linea((308, 578), (360, 578)) + d_linea((300, 620), (366, 630))
    baja += caja(545, 488, 610, 507) + caja(552, 510, 590, 618) + d_linea((571, 510), (571, 618)) + d_linea((552, 546), (590, 546)) + d_linea((552, 582), (590, 582))
    T.append(trazo(baja, 1.0, .75, 't--hueco'))
    # 3) planta alta: piedra
    T += hiladas(altas, 6, 105, 468, 1.15, 1.95, 't--piedra')
    # 4) planta alta: huecos
    alta = ''
    alta += d_poli([(18, 300), (78, 298), (78, 464), (18, 466)]) + caja(30, 320, 60, 456)
    alta += ''.join(d_linea((x, 372), (x, 455)) for x in (34, 41, 48, 55)) + d_linea((30, 372), (60, 372)) + d_linea((32, 380), (58, 380))
    alta += d_poli([(148, 298), (206, 296), (206, 432), (148, 434)]) + caja(155, 310, 190, 428) + d_linea((172, 310), (172, 428))
    alta += ''.join(d_linea((x, 368), (x, 426)) for x in (159, 166, 179, 186)) + d_linea((155, 368), (190, 368))
    alta += d_poli([(264, 266), (378, 260), (378, 434), (264, 436)]) + caja(272, 280, 372, 428)
    alta += d_linea((305, 280), (305, 428)) + d_linea((345, 280), (345, 428)) + d_linea((272, 325), (372, 325)) + d_linea((272, 362), (372, 362)) + d_linea((272, 400), (372, 400))
    alta += d_poli([(576, 236), (628, 246), (628, 266), (576, 256)]) + caja(582, 264, 610, 335) + d_linea((596, 264), (596, 335))
    alta += d_poli([(662, 268), (715, 276), (715, 296), (662, 290)]) + caja(667, 296, 700, 445) + d_linea((683, 296), (683, 445)) + caja(673, 312, 694, 360)
    T.append(trazo(alta, 1.9, .75, 't--hueco'))
    # sillares de esquina: hiladas de unos 34 px, a soga y a tizón (largo en una cara, corto en la otra)
    esq_b, esq_a = '', ''
    import random
    r = random.Random(267)
    y = 722
    k = 0
    while y > 214:
        h = r.randint(30, 42) if y > 470 else r.randint(26, 36)
        largo = k % 2 == 0
        izq = 448 - (r.randint(26, 34) if largo else r.randint(8, 13)); der = 448 + (r.randint(9, 14) if largo else r.randint(30, 40))
        pz = d_poli([(izq, y - 1 + (448 - izq) * .17), (448, y - 1), (der, y - 1 - (der - 448) * .14), (der, y - h - (der - 448) * .14), (448, y - h), (izq, y - h + (448 - izq) * .17)])
        if y > 470: esq_b += pz
        else: esq_a += pz
        y -= h + 2; k += 1
    T.insert(3, trazo(esq_b, .3, .7, 't--sillar'))
    T.append(trazo(esq_a, 1.2, .8, 't--sillar'))
    # 5) tejado: alero con su festón de tejas, verdugadas y cumbrera
    tej = festón((0, 246), (432, 128)) + d_linea((0, 262), (410, 152)) + d_linea((0, 276), (448, 200))
    tej += tejas_hiladas((0, 246), (432, 128), (0, 232), (440, 117), 3)
    tej += d_linea((432, 128), (672, 104)) + festón((672, 104), (797, 290), 12, 4) + d_linea((668, 120), (788, 300)) + d_linea((440, 117), (668, 97), (802, 288))
    T.append(trazo(tej, 2.45, .7, 't--tejado'))
    # 6) detalles: bajante, farol, rellano con barandilla, escalera de piedra y su barandilla, puerta de abajo, muro
    det = d_linea((410, 156), (428, 198), (430, 722)) + d_linea((418, 154), (437, 198), (439, 722))
    det += d_poli([(652, 446), (797, 446), (797, 456), (652, 456)])
    det += d_linea((655, 362), (792, 358)) + d_linea((655, 440), (792, 440)) + ''.join(d_linea((x, 362), (x, 440)) for x in range(660, 792, 9))
    det += d_poli([(652, 456), (797, 456), (797, 470), (980, 592), (940, 594), (797, 500), (652, 632)]) + caja(672, 462, 727, 630) + d_linea((699, 462), (699, 630))
    for i in range(8):
        x0, y0 = 800 + i * 25, 452 + i * 20
        det += d_linea((x0, y0), (x0 + 25, y0), (x0 + 25, y0 + 20))
    det += d_linea((800, 318), (1024, 458)) + d_linea((800, 356), (1024, 496)) + ''.join(d_linea((x, 318 + (x - 800) * .625), (x, 356 + (x - 800) * .625 + 80)) for x in (810, 860, 910, 960, 1010))
    det += d_poli([(702, 522), (777, 522), (777, 626), (702, 626)]) + d_linea((702, 552), (777, 552)) + d_linea((702, 588), (777, 588)) + d_linea((740, 522), (740, 552)) + d_linea((725, 552), (725, 588)) + d_linea((755, 588), (755, 626))
    T.append(trazo(det, 2.7, .8, 't--detalle'))
    farol = d_poli([(446, 174), (470, 158), (496, 174)]) + d_poli([(450, 175), (492, 175), (486, 212), (456, 212)]) + d_poli([(458, 214), (484, 214), (478, 228), (464, 228)]) + d_linea((471, 228), (471, 252)) + caja(465, 236, 477, 258)
    farol += d_poli([(180, 440), (195, 440), (193, 456), (182, 456)]) + d_linea((187, 436), (187, 440))
    T.append(trazo(farol, 2.95, .5, 't--farol'))

    # luces: vidrios de cada planta (el farol va con El Pajar: alumbra su puerta)
    luz_pajar = [rect(31, 321, 59, 455), rect(156, 311, 189, 427), rect(273, 281, 371, 399), rect(583, 265, 609, 334), rect(674, 313, 693, 359),
                 [(450, 175), (492, 175), (486, 212), (456, 212)]]
    luz_corte = [rect(113, 491, 147, 587), rect(53, 501, 64, 531), rect(309, 503, 359, 617), rect(553, 511, 589, 617), [(180, 440), (195, 440), (193, 456), (182, 456)]]
    plantas = {
        'pajar': [(14, 272), (432, 127), (672, 103), (797, 289), (797, 452), (448, 470), (14, 466)],
        'corte': [(14, 466), (448, 470), (652, 462), (652, 642), (448, 724), (205, 692), (14, 624)],
    }
    silueta = [(0, 244), (432, 126), (672, 102), (800, 290), (800, 456), (980, 592), (652, 640), (448, 724), (205, 692), (0, 622)]
    # dónde va el número de plazas de cada planta: en un trozo de muro sin huecos (medido sobre la foto)
    marcas = {'pajar': (538, 322), 'corte': (497, 572)}
    return dict(id='pipa', foto='fachada-pipa', marcas=marcas, fw=1024, fh=768, vb=VB, trazos=T, luces={'pajar': luz_pajar, 'corte': luz_corte},
                plantas=plantas, silueta=silueta, n_piedras=len(P), orden=['pajar', 'corte'])


# ------------------------------------------------------------------ AL ABLUGO (foto 800×600)
def al_ablugo():
    foto = os.path.join(WEB, 'upload__exterior_[800x600].jpg')
    VB = [0, 44, 800, 532]
    FF = [(410, 358), (766, 358), (768, 512), (410, 548)]
    LZ = [(218, 368), (397, 358), (397, 546), (218, 444)]
    H_F = [rect(452, 390, 524, 492), rect(565, 392, 618, 535), rect(680, 372, 726, 458), rect(645, 388, 672, 424)]
    H_L = [rect(282, 362, 338, 450)]
    P = piedras(foto, FF, H_F, sig=7, k=1.0, minarea=12) + piedras(foto, LZ, H_L, sig=7, k=1.0, minarea=12)
    T = []
    T.append(trazo(d_linea((0, 502), (130, 500), (215, 446), (405, 552), (770, 514), (800, 512)), 0.0, .55, 't--suelo'))
    T.append(trazo(d_linea((215, 446), (215, 224)) + d_linea((403, 552), (403, 108)) + d_linea((766, 514), (766, 216)) + d_linea((372, 356), (372, 118)), .1, .5, 't--arista'))
    # 1) zócalo de piedra
    T += hiladas(P, 5, 352, 552, .25, 1.05, 't--piedra')
    baja = d_linea((215, 366), (403, 356), (766, 356))
    baja += caja(455, 393, 520, 488) + caja(467, 402, 510, 475) + d_linea((488, 402), (488, 475)) + d_linea((467, 430), (510, 430)) + d_linea((452, 480), (524, 486))
    baja += caja(568, 394, 615, 532) + caja(577, 400, 605, 528) + d_linea((591, 400), (591, 528))
    baja += caja(684, 374, 722, 455) + caja(690, 380, 718, 450) + d_linea((704, 380), (704, 450))
    baja += caja(285, 365, 335, 376) + caja(295, 376, 328, 442) + d_linea((311, 376), (311, 442))
    T.append(trazo(baja, 1.0, .7, 't--hueco'))
    # 2) planta alta pintada de granate (relleno aparte) y sus huecos
    alta = caja(405, 160, 552, 322) + caja(410, 165, 548, 318) + ''.join(d_linea((x, 165), (x, 318)) for x in (440, 470, 500, 522))
    alta += d_linea((410, 250), (548, 250)) + d_linea((410, 278), (548, 278)) + ''.join(d_linea((x, 278), (x, 312)) for x in (444, 479, 514)) + d_linea((402, 320), (556, 324))
    alta += d_poli([(322, 178), (374, 176), (374, 318), (322, 320)]) + d_linea((340, 178), (340, 318)) + d_linea((356, 177), (356, 318)) + d_linea((324, 250), (372, 249))
    alta += caja(222, 240, 260, 345) + d_linea((241, 240), (241, 345))
    alta += caja(685, 225, 718, 338) + d_linea((701, 225), (701, 338)) + d_linea((682, 340), (722, 340))
    T.append(trazo(alta, 1.35, .8, 't--hueco'))
    # 3) tejado a cuatro aguas: festones, verdugadas, aleros
    tej = festón((370, 72), (188, 216), 12, 4) + festón((370, 72), (768, 198), 13, 4)
    tej += d_linea((378, 96), (200, 224)) + d_linea((396, 100), (764, 216)) + d_linea((403, 110), (215, 226)) + d_linea((403, 110), (766, 218))
    tej += d_poli([(358, 62), (382, 62), (388, 78), (354, 78)])
    T.append(trazo(tej, 2.1, .7, 't--tejado'))
    # 4) el hórreo de al lado y el bajante
    hor = festón((0, 190), (186, 194), 11, 3.5) + d_linea((0, 160), (170, 168), (186, 194)) + tejas_hiladas((0, 160), (170, 168), (0, 190), (186, 194), 3)
    hor += d_poli([(0, 194), (125, 194), (125, 305), (0, 305)]) + d_poli([(125, 194), (165, 202), (165, 300), (125, 305)])
    hor += ''.join(d_linea((x, 196), (x, 304)) for x in range(10, 125, 11)) + d_linea((0, 230), (170, 238))
    hor += d_poli([(0, 305), (145, 309), (145, 324), (0, 322)])
    hor += 'M94 332a26 6 0 1 0 52 0a26 6 0 1 0 -52 0Z' + d_poli([(108, 338), (130, 338), (126, 470), (102, 470)]) + d_poli([(0, 470), (132, 470), (132, 500), (0, 500)])
    hor += d_linea((403, 118), (403, 552)) + d_linea((409, 118), (409, 552))
    T.append(trazo(hor, 2.4, .85, 't--detalle'))
    T.append(trazo(d_poli([(652, 396), (666, 396), (664, 416), (654, 416)]) + d_linea((659, 390), (659, 396)), 2.8, .4, 't--farol'))
    luz_arriba = [rect(411, 166, 547, 249), rect(411, 251, 547, 277), rect(325, 181, 371, 317), rect(223, 241, 259, 344), rect(686, 226, 717, 337)]
    luz_abajo = [rect(468, 403, 509, 474), rect(691, 381, 717, 449), rect(296, 377, 327, 441), rect(578, 401, 604, 470), [(652, 396), (666, 396), (664, 416), (654, 416)]]
    granate = [d_poli([(215, 226), (403, 110), (403, 356), (215, 366)]), d_poli([(403, 110), (766, 218), (766, 356), (403, 356)])]
    plantas = {
        'ablugo-arriba': [(188, 214), (370, 70), (768, 198), (768, 356), (403, 356), (215, 366)],
        'ablugo-abajo': [(215, 366), (403, 356), (768, 356), (770, 514), (405, 552), (215, 446)],
    }
    silueta = [(0, 158), (172, 166), (188, 214), (370, 70), (768, 198), (770, 514), (405, 552), (215, 446), (132, 500), (0, 500)]
    huecos_granate = [rect(405, 160, 552, 322), rect(322, 176, 374, 320), rect(222, 240, 260, 345), rect(685, 225, 718, 338)]
    marcas = {'ablugo-arriba': (617, 272), 'ablugo-abajo': (364, 426)}
    return dict(id='ablugo', foto='fachada-ablugo', marcas=marcas, fw=800, fh=600, vb=VB, trazos=T, luces={'ablugo-arriba': luz_arriba, 'ablugo-abajo': luz_abajo},
                plantas=plantas, silueta=silueta, granate=granate, huecos_granate=huecos_granate, n_piedras=len(P), orden=['ablugo-arriba', 'ablugo-abajo'])


NOMBRES = {'pajar': 'El Pajar', 'corte': 'La Corte', 'ablugo-arriba': 'Apartamento 2', 'ablugo-abajo': 'Apartamento 1'}


def svg(c):
    vb = c['vb']; i = c['id']
    s = ['<svg class="fachada fachada--%s" viewBox="%s" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" data-casa="%s">' % (i, ' '.join(map(str, vb)), i)]
    s.append('<defs><radialGradient id="luz-%s" cx="50%%" cy="60%%" r="75%%"><stop offset="0" stop-color="#FFE2A6"/><stop offset=".55" stop-color="#F6B85A"/><stop offset="1" stop-color="#C9792A"/></radialGradient>'
             '<filter id="halo-%s" x="-60%%" y="-60%%" width="220%%" height="220%%"><feGaussianBlur stdDeviation="9"/></filter></defs>' % (i, i))
    # todo el dibujo en un grupo con id: el pie lo repite con <use> (las luces se encienden con variables CSS)
    s.append('<g class="fx-dib" id="dib-%s">' % i)
    # silueta opaca (tapa el rótulo que va detrás: profundidad)
    s.append('<path class="fx-silueta" d="%s"/>' % d_poli(c['silueta']))
    if c.get('granate'):
        hue = ''.join(d_poli(h) for h in c['huecos_granate'])
        s.append('<path class="fx-granate" fill-rule="evenodd" d="%s%s"/>' % (''.join(c['granate']), hue))
    # la foto real (la pone portada.js en su sitio, en el mismo sistema de coordenadas): hueco
    s.append('<g class="fx-foto" data-foto="%s" data-ancho="%d" data-alto="%d"></g>' % (c['foto'], c['fw'], c['fh']))
    for apto, vids in c['luces'].items():
        d = ''.join(d_poli(v) for v in vids)
        s.append('<g class="luz" data-apto="%s"><path class="luz__halo" filter="url(#halo-%s)" d="%s"/><path class="luz__vidrio" fill="url(#luz-%s)" d="%s"/></g>' % (apto, i, d, i, d))
    s.append('<g class="fx-trazos">' + ''.join(c['trazos']) + '</g>')
    s.append('</g>')
    for apto, pol in c['plantas'].items():
        s.append('<path class="planta-borde" data-apto="%s" pathLength="1" d="%s"/>' % (apto, d_poli(pol)))
    s.append('</svg>')
    return '\n'.join(s)


def vista(c, carpeta):
    """Imagen de control (Python, sin navegador): la foto a la izquierda y el dibujo en oro sobre negro a la derecha."""
    import re
    W, Hh = c['fw'], c['fh']
    out = np.full((Hh, W, 3), (15, 12, 16), np.uint8)
    for d in re.findall(r' d="([^"]+)"', ''.join(c['trazos'])):
        for sub in re.split(r'(?=M)', d):
            nums = [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', sub)]
            if sub.startswith('M') and 'Q' not in sub and 'a' not in sub and len(nums) >= 4:
                pts = np.array(list(zip(nums[0::2], nums[1::2])), np.int32)
                cv2.polylines(out, [pts], sub.strip().endswith('Z'), (149, 186, 199), 1, cv2.LINE_AA)
    foto = cv2.imread(os.path.join(WEB, 'fotos_pagina_web__fotos_pagina_web__Aptos._Casa_Pipa_Pola__Exterior(1).jpg' if c['id'] == 'pipa' else 'upload__exterior_[800x600].jpg'))
    cv2.imwrite(os.path.join(carpeta, 'vista-%s.png' % c['id']), np.hstack([foto, out]))


datos = {}
for c in (casa_pipa(), al_ablugo()):
    with open(os.path.join(RAIZ, 'partes', 'fachada-%s.svg' % c['id']), 'w', encoding='utf-8') as f:
        f.write(svg(c))
    vb = c['vb']
    datos[c['id']] = {
        'viewBox': vb, 'foto': c['foto'], 'fotoAncho': c['fw'], 'fotoAlto': c['fh'],
        'plantas': [{'apto': a, 'nombre': NOMBRES[a], 'poligono': [[round((x - vb[0]) / vb[2] * 100, 2), round((y - vb[1]) / vb[3] * 100, 2)] for x, y in c['plantas'][a]],
                     'marca': [round((c['marcas'][a][0] - vb[0]) / vb[2] * 100, 2), round((c['marcas'][a][1] - vb[1]) / vb[3] * 100, 2)]} for a in c['orden']],
        'piedras': c['n_piedras'],
    }
    print(c['id'], 'piedras', c['n_piedras'], 'trazos', len(c['trazos']), 'KB', round(len(svg(c)) / 1024))
    if VISTA:
        vista(c, VISTA)
with open(os.path.join(RAIZ, 'data', 'fachadas.json'), 'w', encoding='utf-8') as f:
    json.dump(datos, f, ensure_ascii=False, indent=1)
print('→ partes/fachada-pipa.svg, partes/fachada-ablugo.svg, data/fachadas.json')
