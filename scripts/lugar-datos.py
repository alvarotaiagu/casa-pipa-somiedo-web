# «De Pola a Corés» · datos del 3D de Pipa Somiedo (agente Lugar). Sale del de camin-de-muniellos-web (mismo utillaje).
# Antes: python -I -X utf8 scripts/lugar-casas.py (hace data/lugar-casas.json y baja el MDT).
# Salida: img/lugar/ (alturas en PNG, ortofotos en WebP, el plano del plan B) y data/lugar-escena.json (la escena).
#
# Coordenadas locales en metros desde el centro de Casa Pipa (data/lugar-casas.json): x al este, z al sur, y = altura
# del MDT sobre el nivel del mar, A ESCALA REAL (sin exagerar).
# Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [carpeta-de-comprobación]
import io, json, math, runpy, sys, time, pathlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
LC = json.loads((DATA / 'lugar-casas.json').read_text(encoding='utf-8'))
PIPA, ABL, EC = LC['casas']['pipa'], LC['casas']['ablugo'], LC['entreCasas']
ORIG = (PIPA['lat'], PIPA['lon'])
KX = 111320 * math.cos(math.radians(ORIG[0])); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon) - ORIG[1]) * KX, (ORIG[0] - np.asarray(lat)) * KZ)
def geo(x, z): return (ORIG[0] - np.asarray(z) / KZ, ORIG[1] + np.asarray(x) / KX)

X0, X1, Z0, Z1 = -9500.0, 2500.0, -12000.0, 3000.0       # la caja de la escena: 12 × 15 km
LEJOS = (-33500.0, 26500.0, -36000.0, 27000.0)          # el anillo lejano (MDT25 a 400 m)
CERCA = 400.0                                           # cajas de detalle (las dos casas): ±400 m
ORTO_CERCA = 300.0                                      # su ortofoto: ±300 m
NBX, NBZ = 4, 5                                         # bloques de ortofoto: 3 × 3 km


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return altura_geo(la, lo).reshape(x.shape)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def png_alturas(h, nombre, paso=0.5):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)


def rejilla(x0, x1, z0, z1, paso):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    return np.meshgrid(xs, zs)


# ------------------------------------------------------------------ la carretera en metros locales
RUTA = np.array(EC['ruta'])                                    # lon, lat, cota, km
rx, rz = loc(RUTA[:, 1], RUTA[:, 0]); rkm = RUTA[:, 3]
S_TOT = float(rkm[-1])
AB = tuple(float(v) for v in loc(ABL['lat'], ABL['lon']))
print('Al Ablugo en la escena:', [round(v) for v in AB], '· carretera', S_TOT, 'km')
assert X0 < min(rx.min(), AB[0]) - 1500 and X1 > rx.max() + 1500 and Z0 < rz.min() - 1500 and Z1 > rz.max() + 1500, 'la carretera se sale de la caja'

# ------------------------------------------------------------------ las casas: su marco (de la planta del Catastro)
# x local a lo largo del lado largo (rect.ang, medido de +x a +z de la escena); z local, el lado corto.
# Casa Pipa: el lado largo va casi norte-sur; el hastial de la escalera mira al norte (a su plazoleta).
# Al Ablugo: el lado largo va casi este-oeste; la fachada de la galería mira al norte (al camino), el monte detrás.
def marco_casa(c, cx, cz):
    r = c['rect']; ang = r['ang']; ca, sa = math.cos(ang), math.sin(ang)
    # el centro del rectángulo orientado, en la escena (la planta va en metros desde el centroide)
    pts = np.array(c['planta']); u = pts[:, 0] * ca + pts[:, 1] * sa; v = -pts[:, 0] * sa + pts[:, 1] * ca
    uc, vc = (u.max() + u.min()) / 2, (v.max() + v.min()) / 2
    ox, oz = cx + uc * ca - vc * sa, cz + uc * sa + vc * ca
    return dict(x=round(ox, 2), z=round(oz, 2), ang=round(ang, 4), largo=round(r['largo'], 2), ancho=round(r['ancho'], 2),
                ejeX=[round(ca, 4), round(sa, 4)], ejeZ=[round(-sa, 4), round(ca, 4)])


cp = marco_casa(PIPA, 0.0, 0.0)
cpx, cpz = loc(PIPA['lat'], PIPA['lon'])
ca_ = marco_casa(ABL, float(AB[0]), float(AB[1]))
# ¿qué punta del lado largo de Casa Pipa mira al norte (−z)? → «frente» = signo de x local del hastial de la escalera
cp['frente'] = -1 if cp['ejeX'][1] > 0 else 1
# ¿qué lado de Al Ablugo mira al norte? → signo de z local de la fachada de la galería
ca_['frente'] = 1 if ca_['ejeZ'][1] < 0 else -1
# el este de Al Ablugo (donde está el hórreo, a ojo de su foto): signo de x local hacia +x de la escena
ca_['este'] = 1 if ca_['ejeX'][0] > 0 else -1
for nombre, m_ in (('Casa Pipa', cp), ('Al Ablugo', ca_)):
    print(nombre, m_)


def suelo_casa(m_, fondo=0.0):
    """Cota del suelo junto a la fachada principal (el lado por el que se entra) y la más alta bajo la planta."""
    ca, sa = m_['ejeX']; za, zb = m_['ejeZ']
    pts = []
    for a in np.linspace(-m_['largo'] / 2, m_['largo'] / 2, 7):
        for b in np.linspace(-m_['ancho'] / 2, m_['ancho'] / 2, 5):
            pts.append((m_['x'] + a * ca + b * za, m_['z'] + a * sa + b * zb))
    hs = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    return float(np.median(hs)), float(hs.min()), float(hs.max())


for m_ in (cp, ca_):
    med, mn, mx = suelo_casa(m_)
    m_['suelo'] = round(med, 2); m_['sueloMin'] = round(mn, 2); m_['sueloMax'] = round(mx, 2)
print('suelos: Pipa', cp['suelo'], cp['sueloMin'], cp['sueloMax'], '· Al Ablugo', ca_['suelo'], ca_['sueloMin'], ca_['sueloMax'])


# El MDT05 (5 m) no ve las plataformas de las casas (la plazoleta de Casa Pipa, el camino de Al Ablugo): en su caja de
# detalle se aplana a la cota del suelo un rectángulo alrededor de cada casa (con 5 m de transición), para que el zócalo
# no quede enterrado ni la escalera en el aire. Es el único retoque del relieve (LUGAR.md).
def aplana(m_, u0, u1, v0, v1):
    ca, sa = m_['ejeX']
    def f(Xg, Zg, h):
        u = (Xg - m_['x']) * ca + (Zg - m_['z']) * sa; v = -(Xg - m_['x']) * sa + (Zg - m_['z']) * ca
        du = np.maximum(np.maximum(u0 - u, u - u1), 0); dv = np.maximum(np.maximum(v0 - v, v - v1), 0)
        w = np.clip(1 - np.hypot(du, dv) / 5.0, 0, 1); w = w * w * (3 - 2 * w)
        print('  plataforma aplanada: el relieve cambia como mucho', round(float(np.abs((m_['suelo'] - h) * w).max()), 1), 'm en', int((w > 0.02).sum()), 'celdas de 4 m')
        return h * (1 - w) + m_['suelo'] * w
    return f


rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec, archivo=None, suav=0, retoque=None):
    Xg, Zg = rejilla(x0, x1, z0, z1, paso)
    h = alt_xz(Xg, Zg)
    if retoque: h = retoque(Xg, Zg, h)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    archivo = archivo or f'alturas-{nombre}.png'
    png_alturas(h, archivo, prec)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m')
    return h


raster('valle', X0, X1, Z0, Z1, 25.0, 0.5)
raster('valle50', X0, X1, Z0, Z1, 50.0, 0.5, suav=0.5)
lpx = cp['largo'] / 2; lpz = cp['ancho'] / 2
# Casa Pipa: la casa y la plazoleta de delante del hastial (unos 14 m hacia el norte)
fp = cp['frente']
u0p, u1p = (-lpx - 15, lpx + 1.5) if fp < 0 else (-lpx - 1.5, lpx + 15)
raster('pipa', cp['x'] - CERCA, cp['x'] + CERCA, cp['z'] - CERCA, cp['z'] + CERCA, 4.0, 0.1, retoque=aplana(cp, u0p, u1p, -lpz - 2.5, lpz + 2.5))
la_, lz_ = ca_['largo'] / 2, ca_['ancho'] / 2
v0a, v1a = (-lz_ - 2, lz_ + 6) if ca_['frente'] > 0 else (-lz_ - 6, lz_ + 2)
u0a, u1a = (-la_ - 2, la_ + 9) if ca_['este'] < 0 else (-la_ - 9, la_ + 2)
u0a, u1a = (-la_ - 9.5, la_ + 2) if ca_['este'] < 0 else (-la_ - 2, la_ + 9.5)
raster('ablugo', ca_['x'] - CERCA, ca_['x'] + CERCA, ca_['z'] - CERCA, ca_['z'] + CERCA, 4.0, 0.1, retoque=aplana(ca_, u0a, u1a, v0a, v1a))
raster('lejos', LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 400.0, 0.5, suav=0.6)
a = int(math.floor((X0 - LEJOS[0]) / 400)) + 1; b = int(math.ceil((X1 - LEJOS[0]) / 400)) - 1
c = int(math.floor((Z0 - LEJOS[2]) / 400)) + 1; d = int(math.ceil((Z1 - LEJOS[2]) / 400)) - 1
rasters['lejos']['hueco'] = [a, c, b, d]


# ------------------------------------------------------------------ ortofotos (WMTS del PNOA, teselas en caché)
def tesela(zoom, cc, rr):
    f = CACHE / f'wmts{zoom}' / f'{cc}-{rr}.jpg'
    if f.exists() and f.stat().st_size > 300:
        return f
    f.parent.mkdir(exist_ok=True)
    url = ('https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible'
           f'&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={zoom}&TileCol={cc}&TileRow={rr}')
    bajar(url, f, minimo=300, espera=1)
    return f


def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    n = 2 ** zoom
    tx = lambda lon: (np.asarray(lon, np.float64) + 180) / 360 * n
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(np.asarray(lat, np.float64)))) / np.pi) / 2 * n
    tx0, tx1, ty0, ty1 = float(tx(O)), float(tx(E)), float(ty(N)), float(ty(S))
    cols = range(int(tx0), int(tx1) + 1); filas = range(int(ty0), int(ty1) + 1)
    pares = [(cc, rr) for cc in cols for rr in filas]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda p: tesela(zoom, *p), pares))
    lienzo = Image.new('RGB', (len(cols) * 256, len(filas) * 256))
    for i, cc in enumerate(cols):
        for j, rr in enumerate(filas):
            lienzo.paste(Image.open(tesela(zoom, cc, rr)).convert('RGB'), (i * 256, j * 256))
    A = np.asarray(lienzo, np.float32)
    W2, H2 = W * 2, Hh * 2
    lat = float(N) - (np.arange(H2) + 0.5) / H2 * (float(N) - float(S)); lon = float(O) + (np.arange(W2) + 0.5) / W2 * (float(E) - float(O))
    py = (ty(lat) - int(ty0)) * 256 - 0.5; px = (tx(lon) - int(tx0)) * 256 - 0.5
    PY, PX = np.meshgrid(py, px, indexing='ij')
    out = np.stack([ndimage.map_coordinates(A[..., k], [PY, PX], order=1, mode='nearest') for k in range(3)], -1)
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)
    im.save(f); print('ortofoto', nombre, im.size, len(pares), 'teselas z' + str(zoom)); return im


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto = {}
base = wmts_caja(X0, X1, Z0, Z1, 13, 1024, 1280, 'pnoa-base')
webp(base, 'orto-base.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivo': 'orto-base.webp'}
bw, bh = (X1 - X0) / NBX, (Z1 - Z0) / NBZ
dens = np.arange(0, S_TOT, 0.02); dx_ = np.interp(dens, rkm, rx); dz_ = np.interp(dens, rkm, rz)
bloques = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * bw, Z0 + j * bh
        dd = np.hypot(np.clip(dx_, bx0, bx0 + bw) - dx_, np.clip(dz_, bz0, bz0 + bh) - dz_)
        k = int(dd.argmin())
        b = {'i': i, 'j': j, 'x0': round(bx0, 1), 'z0': round(bz0, 1), 'x1': round(bx0 + bw, 1), 'z1': round(bz0 + bh, 1), 'dist': round(float(dd[k])), 'km': round(float(dens[k]), 2)}
        if dd[k] < 1300:
            im = wmts_caja(bx0, bx0 + bw, bz0, bz0 + bh, 16, 1024, 1024, f'pnoa-b{i}{j}')
            webp(im, f'orto-b{i}{j}-1024.webp', 68); webp(im.resize((512, 512), Image.LANCZOS), f'orto-b{i}{j}-512.webp', 70)
            b['archivos'] = {'alta': f'orto-b{i}{j}-1024.webp', 'baja': f'orto-b{i}{j}-512.webp'}
        bloques.append(b)
print('bloques con ortofoto propia:', sum(1 for b in bloques if 'archivos' in b), 'de', len(bloques))
orto['bloques'] = bloques
lej = wmts_caja(LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 10, 640, 672, 'pnoa-lejos')
la__ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la__ = (la__ - la__.reshape(-1, 3).mean(0)) / (la__.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la__.mean(-1, keepdims=True); la__ = g_ + (la__ - g_) * 0.8
webp(Image.fromarray(np.clip(la__, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 66)
orto['lejos'] = {'x0': LEJOS[0], 'z0': LEJOS[2], 'x1': LEJOS[1], 'z1': LEJOS[3], 'archivo': 'orto-lejos.webp'}


# ------------------------------------------------------------------ Catastro: las casas y sus vecinos (±300 m)
def vecinos(m_, rc, nombre, orto_c):
    (S_, O_), (N_, E_) = geo(m_['x'] - 330, m_['z'] + 330), geo(m_['x'] + 330, m_['z'] - 330)
    bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', float(S_), float(O_), float(N_), float(E_), f'bp-{nombre}-300.xml'))
    oc = np.asarray(orto_c, np.float32); CW = orto_c.width
    a_px = lambda x, z: ((np.asarray(x) - m_['x'] + ORTO_CERCA) / (2 * ORTO_CERCA) * CW, (np.asarray(z) - m_['z'] + ORTO_CERCA) / (2 * ORTO_CERCA) * CW)
    mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
    out = []
    for b in bp:
        if not b['anillos']: continue
        pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in b['anillos'][0]]
        if pts[0] == pts[-1]: pts = pts[:-1]
        es = b['id'].startswith(rc)
        if C['area'](pts) < 6 and not es: continue
        cx, cz = np.mean(pts, 0)
        if abs(cx - m_['x']) > 300 or abs(cz - m_['z']) > 300: continue
        for dz in (0.0, -0.8, -1.6):
            dm.polygon([tuple(map(float, a_px(x, z + dz))) for x, z in pts], fill=255)
        if es: continue
        mk = Image.new('L', (CW, CW), 0)
        ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x, z - 0.8))) for x, z in pts], fill=255)
        mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=4)
        col = np.median(oc[mkA], 0) if mkA.sum() > 30 else np.array([150, 96, 80], np.float32)
        suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
        out.append({'id': b['id'], 'pisos': b['pisos'] or 1, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts], 'rect': {k: float(v) for k, v in C['rect_orientado'](pts).items()},
                    'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2),
                    'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(C['area'](pts), 1)})
    return out, mascara


def sin_tejados(orto_c, mascara, extra, nombre):
    """La ortofoto de detalle con los tejados (y el hórreo) borrados: los edificios van en 3D."""
    oc = np.asarray(orto_c, np.float32)
    dm = ImageDraw.Draw(mascara)
    for poly in extra: dm.polygon(poly, fill=255)
    msk = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=4)
    a_ = oc.copy(); peso = (~msk).astype(np.float32)
    for sigma in (4, 8, 16, 32):
        num = np.stack([ndimage.gaussian_filter(a_[..., k] * peso, sigma) for k in range(3)], -1)
        den = ndimage.gaussian_filter(peso, sigma)[..., None]
        hueco = msk & (den[..., 0] > 0.15)
        a_[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); msk = msk & ~hueco
    im = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4))
    webp(im, f'orto-{nombre}-2048.webp', 72); webp(im.resize((1024, 1024), Image.LANCZOS), f'orto-{nombre}-1024.webp', 74)


edificios = {}
for clave, m_, rc in (('pipa', cp, PIPA['catastro']), ('ablugo', ca_, ABL['catastro'])):
    oc_ = wmts_caja(m_['x'] - ORTO_CERCA, m_['x'] + ORTO_CERCA, m_['z'] - ORTO_CERCA, m_['z'] + ORTO_CERCA, 19, 2048, 2048, f'pnoa-{clave}-z19')
    ed, mascara = vecinos(m_, rc, clave, oc_)
    extra = []
    if clave == 'ablugo':     # el hórreo (a ojo de su foto): al este de la casa, delante, 5 m de lado con su alero
        ca, sa = m_['ejeX']; za, zb = m_['ejeZ']
        hu, hv = m_['este'] * (m_['largo'] / 2 + 4.6), m_['frente'] * 1.2
        m_['horreo'] = {'u': round(hu, 2), 'v': round(hv, 2)}
        hx, hz = m_['x'] + hu * ca + hv * za, m_['z'] + hu * sa + hv * zb
        m_['horreo']['suelo'] = round(H(hx, hz), 2)
        CW = oc_.width; a_px = lambda x, z: ((x - m_['x'] + ORTO_CERCA) / (2 * ORTO_CERCA) * CW, (z - m_['z'] + ORTO_CERCA) / (2 * ORTO_CERCA) * CW)
        extra.append([a_px(hx + dx * ca + dz * za, hz + dx * sa + dz * zb) for dx, dz in ((-3, -3), (3, -3), (3, 3), (-3, 3))])
    sin_tejados(oc_, mascara, extra, clave)
    orto[clave] = {'x0': m_['x'] - ORTO_CERCA, 'z0': m_['z'] - ORTO_CERCA, 'x1': m_['x'] + ORTO_CERCA, 'z1': m_['z'] + ORTO_CERCA,
                   'archivos': {'alta': f'orto-{clave}-2048.webp', 'baja': f'orto-{clave}-1024.webp'}}
    edificios[clave] = ed
    print('vecinos de', clave, len(ed))


# ------------------------------------------------------------------ la carretera y los hitos en la escena
PASO = 12.0
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
cx_ = np.interp(sk, rkm, rx); cz_ = np.interp(sk, rkm, rz)
cinta = [[round(float(x), 1), round(float(z), 1), round(float(k), 3)] for x, z, k in zip(cx_, cz_, sk)]
hitos = []
for h in EC['hitos']:
    x, z = loc(h['lat'], h['lon'])
    hitos.append({'nombre': h['nombre'], 'km': h['km'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(float(x), 1), 'z': round(float(z), 1),
                  'y': round(H(float(x), float(z)), 1), 'detalle': h.get('detalle', '')})


# ------------------------------------------------------------------ el vuelo de la cámara
# p 0 → P_SALE: Casa Pipa de cerca.  P_SALE → P_LLEGA: sigue la carretera (km 0 → final).
# P_LLEGA → P_CASA2: baja a Al Ablugo y la mira de cerca.  P_CASA2 → 1: sube y se abre hasta ver las dos casas.
P_SALE, P_LLEGA, P_CASA2 = 0.10, 0.80, 0.90
ds = 10.0
s = np.arange(-3000, S_TOT * 1000 + 3000 + ds, ds)
sx = np.interp(s, rkm * 1000, rx); sz = np.interp(s, rkm * 1000, rz)
def rumbo_medio(a_, b_): v = np.array([np.interp(b_, rkm * 1000, rx) - np.interp(a_, rkm * 1000, rx), np.interp(b_, rkm * 1000, rz) - np.interp(a_, rkm * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 1500); d_fin = rumbo_medio(S_TOT * 1000 - 900, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 400), gs(sz, 400)
i_de = lambda m: np.clip(((m - s[0]) / ds).astype(int), 0, len(s) - 1)
ii = np.arange(len(s))
dxv = ax_[np.clip(ii + 90, 0, len(s) - 1)] - ax_[np.clip(ii - 30, 0, len(s) - 1)]; dzv = az_[np.clip(ii + 90, 0, len(s) - 1)] - az_[np.clip(ii - 30, 0, len(s) - 1)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO = 480.0, 260.0
camx = gs(ax_ - ATRAS * dxv, 300); camz = gs(az_ - ATRAS * dzv, 300)
mirx = ax_[np.clip(ii + 45, 0, len(s) - 1)]; mirz = az_[np.clip(ii + 45, 0, len(s) - 1)]
miry = alt_xz(mirx, mirz)
suelo_ruta = alt_xz(sx, sz)
tope = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(250 * math.cos(t), 250 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)] + [(120 * math.cos(t), 120 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]:
    tope = np.maximum(tope, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_ruta, 300) + ALTO, tope + 110)
for vuelta in range(16):
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.08, 0.95, 24):
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_ruta + 4 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 6
    if not malo.any(): break
    camy = camy + 25 * ndimage.maximum_filter1d(malo.astype(float), 41)
print('  vuelo: puntos con la carretera tapada tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 41), 300)


def mundo(m_, u, v):
    ca, sa = m_['ejeX']; za, zb = m_['ejeZ']
    return (m_['x'] + u * ca + v * za, m_['z'] + u * sa + v * zb)


def P(m_, u, v, alto):
    x, z = mundo(m_, u, v); return [round(x, 1), round(m_['suelo'] + alto, 1), round(z, 1)]


# Casa Pipa: de frente al hastial de la escalera (desde su plazoleta, al norte), un poco al este, como su foto
fu = cp['frente'] * (lpx)                                     # la punta del hastial, en x local
claves = [
    (0.000, P(cp, fu + cp['frente'] * 15.5, -6.5, 3.6), P(cp, fu, 0.6, 3.6), 0.0),
    (0.035, P(cp, fu + cp['frente'] * 26, -14, 10), P(cp, 0, 0, 3.2), 0.0),
    (0.065, P(cp, fu + cp['frente'] * 60, -40, 42), P(cp, 0, 0, 2.0), 0.0),
    (0.090, P(cp, fu + cp['frente'] * 150, -60, 140), P(cp, cp['frente'] * 220, 0, 0), 0.0),
]
k0 = int(i_de(np.array([0.0]))[0]); k1 = int(i_de(np.array([S_TOT * 1000]))[0])
ks = list(range(k0, k1, 25)) + [k1]
for k in ks:
    f = (s[k] / 1000) / S_TOT
    if f > 0.985: continue
    claves.append((round(P_SALE + (P_LLEGA - P_SALE) * f, 5), [round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)],
                   [round(float(mirx[k]), 1), round(float(miry[k]) + 20, 1), round(float(mirz[k]), 1)], round(float(s[k] / 1000), 3)))
# Al Ablugo: baja delante de la fachada de la galería (desde el camino, al norte), con el hórreo a la izquierda, como su foto
fa = ca_['frente']; ea = ca_['este']


def dentro_pol(x, z, an):
    c_ = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c_ = not c_
    return c_


def libre(m_, u, v, holg=1.2):
    """¿Está libre ese punto (marco de la casa) de edificios vecinos, con holgura? (no mira la propia casa)."""
    x, z = mundo(m_, u, v)
    eds = edificios['ablugo'] if m_ is ca_ else edificios['pipa']
    for dx, dz in ((0, 0), (holg, 0), (-holg, 0), (0, holg), (0, -holg)):
        if any(dentro_pol(x + dx, z + dz, e['anillo']) for e in eds): return False
    return True


# el plano de cerca de Al Ablugo: desde el camino de delante de la galería (al norte), lo más lejos que deje el pueblo,
# algo al oeste (el hórreo queda a la izquierda, como en su foto). Se busca el primer sitio libre de edificios.
cerca_ab = None
for d_ in (13.0, 12.0, 11.0, 10.0, 9.0, 8.0, 7.0, 6.0):
    for du in (-2.5, -4.0, -1.0, -5.5, 0.5, -7.0):
        if libre(ca_, -ea * -du if False else ea * du, fa * d_):
            cerca_ab = (ea * du, fa * d_); break
    if cerca_ab: break
assert cerca_ab, 'no hay sitio libre delante de Al Ablugo'
print('  plano de cerca de Al Ablugo: a', abs(cerca_ab[1]), 'm de la fachada,', cerca_ab[0], 'm a lo largo (este = +', ea, ')')
cu_, cv_ = cerca_ab
claves += [
    (P_LLEGA + 0.015, P(ca_, -ea * 60, fa * 160, 120), P(ca_, 0, 0, 4), S_TOT),
    (P_LLEGA + 0.045, P(ca_, cu_ * 3, fa * 45, 26), P(ca_, ea * 2, 0, 3.5), S_TOT),
    (P_CASA2 - 0.02, P(ca_, cu_, cv_, 3.3), P(ca_, ea * 1.6, 0, 3.4), S_TOT),
    (P_CASA2 + 0.01, P(ca_, cu_ * 1.15, cv_ + fa * 0.6, 4.4), P(ca_, ea * 1.2, 0, 3.8), S_TOT),
]
# el final: sube y se abre hasta ver las dos casas. La cámara se pone por detrás de Corés (al oeste-noroeste), alta,
# mirando al punto medio entre las dos casas: Pola al fondo, la carretera entera en oro, el «vuelo de pájaro» en línea
mx_, mz_ = ca_['x'] + 0.42 * (cp['x'] - ca_['x']), ca_['z'] + 0.42 * (cp['z'] - ca_['z'])     # algo más cerca de Corés: cabe también en vertical en el móvil
dxp, dzp = cp['x'] - ca_['x'], cp['z'] - ca_['z']; Lp = math.hypot(dxp, dzp); ux_, uz_ = dxp / Lp, dzp / Lp
# perpendicular hacia el norte (para ver el valle por donde va la carretera)
nx_, nz_ = -uz_, ux_
if nz_ > 0: nx_, nz_ = -nx_, -nz_
fin_cam = [ca_['x'] - ux_ * 3600 + nx_ * 2600, 0.0, ca_['z'] - uz_ * 3600 + nz_ * 2600]
fin_cam[1] = max(H(fin_cam[0], fin_cam[2]), H(mx_, mz_)) + 3300
fin_mira = [mx_ + nx_ * 700, H(mx_, mz_) - 150, mz_ + nz_ * 700]
claves.append((0.955, [round(ca_['x'] - ux_ * 900 + nx_ * 700, 1), round(ca_['suelo'] + 750, 1), round(ca_['z'] - uz_ * 900 + nz_ * 700, 1)], P(ca_, 0, 0, 0), S_TOT))
claves.append((1.0, [round(v, 1) for v in fin_cam], [round(v, 1) for v in fin_mira], S_TOT))
claves.sort(key=lambda c: c[0])
vuelo = [{'p': c_[0], 'pos': c_[1], 'mira': c_[2], 'km': c_[3]} for c_ in claves]


def monotona(ps, vs):
    k = len(ps); dd = [(vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]) for i in range(k - 1)]; mm = [0.0] * k
    for i in range(1, k - 1):
        if dd[i - 1] * dd[i] <= 0: continue
        h0, h1 = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        mm[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / dd[i - 1] + (h1 + 2 * h0) / dd[i])
    ps = np.array(ps); vs = np.array(vs); mm = np.array(mm)
    def f(p):
        j = np.clip(np.searchsorted(ps, p, side='right') - 1, 0, k - 2)
        h = ps[j + 1] - ps[j]; t = np.clip((p - ps[j]) / h, 0, 1)
        return (2 * t**3 - 3 * t**2 + 1) * vs[j] + (t**3 - 2 * t**2 + t) * h * mm[j] + (-2 * t**3 + 3 * t**2) * vs[j + 1] + (t**3 - t**2) * h * mm[j + 1]
    return f


def holgura(vu, n=8000):
    ps = [v['p'] for v in vu]
    fx_, fy_, fz_ = (monotona(ps, [v['pos'][i] for v in vu]) for i in range(3))
    Pp = np.linspace(0, 1, n)
    return fy_(Pp) - alt_xz(fx_(Pp), fz_(Pp)), Pp


def minimo(Pp):
    return np.where(Pp < 0.04, 2.5, np.where(Pp < P_SALE, 10.0, np.where(Pp < P_LLEGA, 70.0, np.where(Pp < P_LLEGA + 0.03, 40.0, np.where(Pp < 0.95, 2.5, 60.0)))))


for vuelta in range(60):
    hol, Pp = holgura(vuelo)
    falta = hol - minimo(Pp)
    if falta.min() >= 0: break
    k = int(falta.argmin()); j = min(range(len(vuelo)), key=lambda i: abs(vuelo[i]['p'] - Pp[k]))
    vuelo[j]['pos'][1] = round(vuelo[j]['pos'][1] + max(8.0, -float(falta[k]) + 4), 1)
hol, Pp = holgura(vuelo)
print(f'vuelo: {len(vuelo)} claves · holgura mínima sobre el relieve: {hol[Pp < 0.04].min():.1f} m (Pipa) · {hol[(Pp >= P_SALE) & (Pp <= P_LLEGA)].min():.0f} m (carretera) · '
      f'{hol[(Pp > P_LLEGA + 0.05) & (Pp < 0.93)].min():.1f} m (Al Ablugo) · {hol[Pp > 0.96].min():.0f} m (final)')


def dentro_pol(x, z, an):
    c_ = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c_ = not c_
    return c_


for v in vuelo[:3] + [v for v in vuelo if P_LLEGA + 0.04 < v['p'] < 0.93]:
    eds = edificios['pipa'] if v['p'] < 0.5 else edificios['ablugo']
    # dentro de la planta de un edificio solo vale si va por encima de su tejado (con 3 m de holgura)
    assert not any(dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) and v['pos'][1] < e['sueloMax'] + max(1, e['pisos']) * 2.9 + 4.5 for e in eds), 'la cámara cae dentro de un edificio (p=%s)' % v['p']
    print('  clave p =', v['p'], '· cámara a', round(v['pos'][1] - H(v['pos'][0], v['pos'][2]), 1), 'm del suelo ·',
          round(min(math.hypot(v['pos'][0] - x, v['pos'][2] - z) for e in eds for x, z in e['anillo']), 1), 'm del edificio vecino más cercano')


# en el último plano, las dos casas tienen que caer dentro del encuadre
def ang_h(v): return math.degrees(math.atan2(v[0], -v[2]))
def ang_v(v): return math.degrees(math.atan2(v[1], math.hypot(v[0], v[2])))
c_ = np.array(vuelo[-1]['pos']); t_ = np.array(vuelo[-1]['mira'])
for nombre, m_ in (('Casa Pipa', cp), ('Al Ablugo', ca_)):
    q_ = np.array([m_['x'], m_['suelo'] + 4, m_['z']])
    dh_, dv_ = ang_h(q_ - c_) - ang_h(t_ - c_), ang_v(q_ - c_) - ang_v(t_ - c_)
    dh_ = (dh_ + 180) % 360 - 180
    print(f'  plano final: {nombre} a {np.linalg.norm(q_ - c_) / 1000:.1f} km, {dh_:+.1f}° en horizontal y {dv_:+.1f}° en vertical respecto al centro')
    assert abs(dh_) < 19 and abs(dv_) < 13, nombre + ' se sale del último plano'

# el «vuelo de pájaro»: un arco entre las dos casas (la distancia en línea recta, que es lo que no se puede andar)
arco = []
for t in np.linspace(0, 1, 61):
    x = cp['x'] + (ca_['x'] - cp['x']) * t; z = cp['z'] + (ca_['z'] - cp['z']) * t
    y = cp['suelo'] + (ca_['suelo'] - cp['suelo']) * t + 6 + math.sin(math.pi * t) * 900
    arco.append([round(x, 1), round(max(y, H(x, z) + 60 if 0.04 < t < 0.96 else y), 1), round(z, 1)])


# ------------------------------------------------------------------ plan B: el plano del recorrido (ortofoto a 7 m/px)
px0, px1 = min(rx.min(), AB[0]) - 900, max(rx.max(), 0) + 900
pz0, pz1 = rz.min() - 700, max(rz.max(), 0) + 700
anch = int(round((px1 - px0) / 7.5)); alt_ = int(round((pz1 - pz0) / 7.5))
pl = wmts_caja(px0, px1, pz0, pz1, 14, anch, alt_, 'pnoa-plano')
# relieve sombreado del MDT (luz del noroeste) fundido con la ortofoto: se lee el valle aunque la foto sea plana
Xg, Zg = rejilla(px0, px1, pz0, pz1, 7.5)
hh = alt_xz(Xg, Zg); hh = ndimage.zoom(hh, (alt_ / hh.shape[0], anch / hh.shape[1]), order=1)
gy, gx = np.gradient(hh, 7.5)
nrm = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
lx_, lz_, ly_ = -0.55, -0.55, 0.63                       # del noroeste (z al sur: −z es norte)
som = np.clip((-gx * lx_ - gy * lz_ + ly_) * nrm, 0, 1)
pa = np.asarray(pl, np.float32) / 255
g2 = pa.mean(-1, keepdims=True); pa = g2 + (pa - g2) * 0.55   # algo desaturada: manda el oro de la carretera
mix = np.clip(pa * (0.45 + 0.85 * som[..., None]) * 0.92, 0, 1)
plano = Image.fromarray((mix * 255).astype(np.uint8))
webp(plano, 'plano.webp', 70)
webp(plano.resize((anch // 2, alt_ // 2), Image.LANCZOS), 'plano-960.webp', 72)
plano_meta = {'x0': round(px0, 1), 'x1': round(px1, 1), 'z0': round(pz0, 1), 'z1': round(pz1, 1), 'w': anch, 'h': alt_,
              'archivos': {'alta': 'plano.webp', 'baja': 'plano-960.webp'}}
print('plano del plan B', anch, 'x', alt_, 'px')


def limpia(m_):
    return {k: v for k, v in m_.items()}


escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1}, 'kx': round(KX, 2), 'kz': KZ, 'lat': ORIG[0], 'lon': ORIG[1],
    'pipa': limpia(cp), 'ablugo': limpia(ca_),
    'kmTotal': EC['km'], 'kmFinal': S_TOT, 'minutos': EC['minutos'], 'lineaRecta': EC['lineaRecta'],
    'rasters': rasters, 'orto': orto, 'edificios': edificios['pipa'] + edificios['ablugo'],
    'cinta': cinta, 'hitos': hitos, 'vuelo': vuelo, 'tramos': {'sale': P_SALE, 'llega': P_LLEGA, 'casa2': P_CASA2}, 'arco': arco,
    'plano': plano_meta,
    'fuente': 'scripts/lugar-datos.py (agente Lugar)', 'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = 0
for f in sorted(OUT.iterdir()):
    tot += f.stat().st_size
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

# imágenes de comprobación (no van a la web): la ortofoto de cada casa con su marco, la escalera/galería y la cámara
if len(sys.argv) > 1:
    dst = pathlib.Path(sys.argv[1]); dst.mkdir(parents=True, exist_ok=True)
    for clave, m_ in (('pipa', cp), ('ablugo', ca_)):
        oc_ = Image.open(CACHE / f'pnoa-{clave}-z19.png').convert('RGB'); CW = oc_.width; L = 40.0
        k0_ = int((ORTO_CERCA - L) / (2 * ORTO_CERCA) * CW); k1_ = CW - k0_
        im = oc_.crop((k0_, k0_, k1_, k1_)).resize((1000, 1000), Image.LANCZOS); dr = ImageDraw.Draw(im)
        px = lambda x, z: ((x - m_['x'] + L) / (2 * L) * 1000, (z - m_['z'] + L) / (2 * L) * 1000)
        lg, an = m_['largo'] / 2, m_['ancho'] / 2
        dr.line([px(*mundo(m_, u, v)) for u, v in ((-lg, -an), (lg, -an), (lg, an), (-lg, an), (-lg, -an))], fill=(255, 60, 60), width=3)
        if clave == 'pipa':
            dr.line([px(*mundo(m_, fu, -2)), px(*mundo(m_, fu + m_['frente'] * 5, -2))], fill=(255, 220, 0), width=5)
        else:
            dr.line([px(*mundo(m_, -lg, fa * an)), px(*mundo(m_, lg, fa * an))], fill=(255, 220, 0), width=5)
            hq = m_['horreo']; dr.polygon([px(*mundo(m_, hq['u'] + a, hq['v'] + b)) for a, b in ((-2, -2), (2, -2), (2, 2), (-2, 2))], outline=(0, 255, 0), width=3)
        for v in vuelo:
            if (clave == 'pipa' and v['p'] < 0.05) or (clave == 'ablugo' and P_LLEGA + 0.04 < v['p'] < 0.93):
                x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 255), width=3)
        dr.text((10, 10), 'N arriba', fill=(255, 255, 255))
        im.save(dst / f'comprueba-{clave}.jpg', quality=88)
    print('comprobación en', dst)
