# Utillaje común de los scripts lugar-* y alrededor-* de Pipa Somiedo (agente Lugar).
# No se ejecuta solo: lo cargan los demás con runpy. Sale del de camin-de-muniellos-web (mismo autor), con la caja
# de Somiedo y las dos casas.
#
# Fuentes (todas abiertas):
#   - MDT05 y MDT25 del IGN por WCS (servicios.idee.es/wcs-inspire/mdt)                 CC BY 4.0, © IGN
#   - Ortofoto PNOA por WMS (www.ign.es/wms-inspire/pnoa-ma) y WMTS (www.ign.es/wmts/pnoa-ma)   CC BY 4.0, © IGN
#   - Edificios del Catastro INSPIRE (ovc.catastro.meh.es, WFS BU) y Consulta_DNPRC        © Dirección General del Catastro
#   - Carretera, pueblos y ríos de OpenStreetMap (API 0.6 /map); rutas de OSRM            ODbL, © colaboradores de OSM
# Todo lo descargado se guarda en ref/raw/lugar-cache/ (no viaja a la web ni al repo).
import io, json, math, pathlib, re, time, urllib.request
import numpy as np
from scipy import ndimage
import tifffile

R = pathlib.Path(__file__).resolve().parent.parent
CACHE = R / 'ref' / 'raw' / 'lugar-cache'; CACHE.mkdir(parents=True, exist_ok=True)
DATA = R / 'data'; DATA.mkdir(exist_ok=True)
UA = {'User-Agent': 'datos-mapa-script/1.0 (uso puntual)'}       # sin datos personales

# Caja de datos: Pola, el valle del Somiedo y del Pigüeña hasta Aguasmestas y Corés, con margen (≈ 14,6 × 17 km)
CAJA = dict(S=43.058, N=43.212, O=-6.392, E=-6.212)


def bajar(url, destino, intentos=5, minimo=2000, espera=3, datos=None):
    destino = pathlib.Path(destino)
    if destino.exists() and destino.stat().st_size > minimo:
        return destino.read_bytes()
    for k in range(intentos):
        try:
            req = urllib.request.Request(url, headers=UA, data=datos)
            b = urllib.request.urlopen(req, timeout=180).read()
            if len(b) < minimo and b'<' in b[:200] and b'Ok' not in b[:200]:
                raise IOError(b[:160])
            destino.write_bytes(b); print('bajado', destino.name, len(b) // 1024, 'KB'); return b
        except Exception as e:
            print('falla', destino.name, str(e)[:120]); time.sleep(espera + 4 * k)
    raise SystemExit('No se pudo bajar ' + destino.name)


class Raster:
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]
        tp = p.tags['ModelTiepointTag'].value
        self.O, self.N = tp[3], tp[4]; self.sx, self.sy = sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        self.a[self.a < -100] = np.nan
        t.close()

    def dentro(self, lat, lon, margen=2):
        return ((lat > self.S + margen * self.sy) & (lat < self.N - margen * self.sy) &
                (lon > self.O + margen * self.sx) & (lon < self.E - margen * self.sx))

    def muestrea(self, lat, lon, orden=1):
        fil = (self.N - lat) / self.sy - 0.5; col = (lon - self.O) / self.sx - 0.5
        return ndimage.map_coordinates(self.a, [fil, col], order=orden, mode='nearest', prefilter=False)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    bajar(url, CACHE / nombre)
    return Raster(CACHE / nombre)


def teselas(cov, S, N, O, E, nx, ny, base):
    out = []
    for i in range(nx):
        for j in range(ny):
            o, e = O + (E - O) * i / nx, O + (E - O) * (i + 1) / nx
            s, n = S + (N - S) * j / ny, S + (N - S) * (j + 1) / ny
            # solape de 0,004° para que el muestreo bilineal no caiga en el borde
            out.append(wcs(cov, round(s - 0.004, 5), round(n + 0.004, 5), round(o - 0.004, 5), round(e + 0.004, 5), f'{base}-{i}{j}.tif'))
    return out


_CAPAS = None


def capas():
    global _CAPAS
    if _CAPAS is None:
        c = CAJA
        m5 = teselas('Elevacion4258_5', c['S'], c['N'], c['O'], c['E'], 3, 3, 'mdt5')
        m25 = teselas('Elevacion4258_25', c['S'] - 0.30, c['N'] + 0.30, c['O'] - 0.40, c['E'] + 0.40, 2, 2, 'mdt25')
        _CAPAS = [m5, m25]
    return _CAPAS


def altura_geo(lat, lon):
    """Altura (m) del MDT más fino que cubra cada punto (MDT05 y, fuera de su caja, MDT25)."""
    lat = np.asarray(lat, np.float64).ravel(); lon = np.asarray(lon, np.float64).ravel()
    h = np.full(lat.shape, np.nan)
    for capa in capas():
        for r in capa:
            pend = np.isnan(h)
            if not pend.any():
                return h
            m = pend & r.dentro(lat, lon)
            if m.any():
                h[m] = r.muestrea(lat[m], lon[m])
    return h


def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371008.8 * np.arcsin(np.sqrt(a))


# ------------------------------------------------------------------ PNOA
def pnoa_wms(S, O, N, E, ancho, alto, nombre):
    """Ortofoto PNOA (WMS, EPSG:4326, eje lat-lon en 1.3.0) → bytes JPEG."""
    url = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage'
           f'&STYLES=&CRS=EPSG:4326&BBOX={S},{O},{N},{E}&WIDTH={ancho}&HEIGHT={alto}&FORMAT=image/jpeg')
    return bajar(url, CACHE / nombre, minimo=5000)


def wmts_tesela(z, x, y):
    url = (f'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage'
           f'&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}')
    return bajar(url, CACHE / 'wmts' / f'{z}-{x}-{y}.jpg', minimo=800)


def pnoa_mosaico(S, O, N, E, z, nombre_png=None):
    """Mosaico WMTS (Web Mercator) recortado a la caja y remuestreado a lat/lon lineal. Devuelve una imagen PIL."""
    from PIL import Image
    (CACHE / 'wmts').mkdir(exist_ok=True)
    n = 2 ** z
    tx = lambda lon: (lon + 180) / 360 * n
    ty = lambda lat: (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    x0, x1 = int(tx(O)), int(tx(E)); y0, y1 = int(ty(N)), int(ty(S))
    M = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            M.paste(Image.open(io.BytesIO(wmts_tesela(z, x, y))).convert('RGB'), ((x - x0) * 256, (y - y0) * 256))
    # remuestreo a rejilla regular en lat/lon
    anc = int(round((tx(E) - tx(O)) * 256)); alt = int(round((ty(S) - ty(N)) * 256))
    lats = np.linspace(N, S, alt); lons = np.linspace(O, E, anc)
    py = (np.array([ty(l) for l in lats]) - y0) * 256; px = (np.array([tx(l) for l in lons]) - x0) * 256
    A = np.asarray(M)
    out = A[np.clip(py.astype(int), 0, A.shape[0] - 1)][:, np.clip(px.astype(int), 0, A.shape[1] - 1)]
    im = Image.fromarray(out)
    if nombre_png: im.save(CACHE / nombre_png)
    return im


# ------------------------------------------------------------------ Catastro
def wfs_bu(tipo, S, O, N, E, nombre):
    url = (f'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
           f'&typenames={tipo}&srsname=EPSG::4258&bbox={S},{O},{N},{E}')
    return bajar(url, CACHE / nombre, minimo=600).decode('latin-1')


def poligonos(xml):
    """[{id, pisos, bajo, uso, anillos: [[(lat, lon), …]]}] de un GML de edificios del Catastro."""
    out = []
    for m in re.finditer(r'<(?:gml:featureMember|wfs:member|member)>(.*?)</(?:gml:featureMember|wfs:member|member)>', xml, re.S):
        f = m.group(1)
        lid = re.search(r'localId>([^<]+)', f)
        pis = re.search(r'numberOfFloorsAboveGround>(\d+)', f); baj = re.search(r'numberOfFloorsBelowGround>(\d+)', f)
        uso = re.search(r'currentUse>([^<]+)', f)
        anillos = []
        for pl in re.findall(r'<gml:posList[^>]*>([^<]+)</gml:posList>', f):
            v = list(map(float, pl.split()))
            anillos.append([(v[i], v[i + 1]) for i in range(0, len(v), 2)])
        out.append({'id': lid.group(1) if lid else '?', 'pisos': int(pis.group(1)) if pis else None,
                    'bajo': int(baj.group(1)) if baj else 0, 'uso': uso.group(1) if uso else None, 'anillos': anillos})
    return out


def dnprc(rc, nombre):
    """Consulta_DNPRC (datos no protegidos de una parcela): dirección, uso, superficie y año."""
    url = ('https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC'
           f'?Provincia=&Municipio=&RC={rc}')
    return bajar(url, CACHE / nombre, minimo=200).decode('utf-8', 'replace')


def area(pts):
    return 0.5 * abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts))))


def centroide(pts):
    a = cx = cy = 0.0
    for i in range(len(pts)):
        x0, y0 = pts[i - 1]; x1, y1 = pts[i]; c = x0 * y1 - x1 * y0
        a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    return (cx / (3 * a), cy / (3 * a), abs(a) / 2) if abs(a) > 1e-9 else (pts[0][0], pts[0][1], 0.0)


def centro_geo(anillo):
    """Centroide (lat, lon) y área (m²) de un anillo [(lat, lon), …]."""
    la0 = anillo[0][0]; k = math.cos(math.radians(la0))
    pts = [(la * 110950, lo * 111320 * k) for la, lo in anillo[:-1]]
    cy, cx, a = centroide(pts)
    return cy / 110950, cx / (111320 * k), a


def rect_orientado(pts):
    P = np.array(pts); mejor = None
    for g in np.radians(np.arange(0, 180, 0.25)):
        c, s = math.cos(g), math.sin(g)
        u = P[:, 0] * c + P[:, 1] * s; v = -P[:, 0] * s + P[:, 1] * c
        a = (u.max() - u.min()) * (v.max() - v.min())
        if (mejor is None or a < mejor[0] - 1e-6) and (u.max() - u.min()) >= (v.max() - v.min()):
            mejor = (a, g, (u.max() + u.min()) / 2, (v.max() + v.min()) / 2, u.max() - u.min(), v.max() - v.min())
    a, g, uc, vc, lu, lv = mejor
    c, s = math.cos(g), math.sin(g)
    # lu = lado largo (a lo largo de «ang», medido desde +x hacia +z), lv = lado corto
    return {'cx': round(uc * c - vc * s, 2), 'cz': round(uc * s + vc * c, 2), 'lu': round(lu, 2), 'lv': round(lv, 2), 'ang': round(g, 4)}


# ------------------------------------------------------------------ OSM y OSRM
def osm_map(O, S, E, N, nombre):
    """API principal de OSM (/api/0.6/map): todos los nodos y vías del recuadro (≤ 0,25 grados²)."""
    return bajar(f'https://api.openstreetmap.org/api/0.6/map?bbox={O},{S},{E},{N}', CACHE / nombre, minimo=2000)


def osrm(lon0, lat0, lon1, lat1, nombre, perfil='driving'):
    url = (f'https://router.project-osrm.org/route/v1/{perfil}/{lon0:.6f},{lat0:.6f};{lon1:.6f},{lat1:.6f}'
           '?overview=full&geometries=geojson&steps=true&annotations=distance,duration')
    d = json.loads(bajar(url, CACHE / 'osrm' / nombre, minimo=300) if (CACHE / 'osrm').mkdir(exist_ok=True) is None else b'')
    assert d.get('code') == 'Ok', d
    return d
