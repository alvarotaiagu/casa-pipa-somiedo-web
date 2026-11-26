# «A cuánto queda» · datos de la pieza de distancias de Pipa Somiedo (agente Lugar).
# Antes: python -I -X utf8 scripts/lugar-casas.py (las dos casas).
# Salida: data/alrededor.json (sitios, rutas de OSRM desde las dos casas con su perfil de altura) y
#         img/lugar/alrededor-lejos.webp, img/lugar/alrededor-cerca.webp (relieve sombreado del MDT25 / MDT05 del IGN),
#         scripts/alrededor-respaldo.html (la tabla legible sin JS para el div de Web).
#
# Distancias y tiempos SOLO de OSRM (router.project-osrm.org, perfil coche; a pie, routing.openstreetmap.de foot), sobre
# OpenStreetMap. Cada sitio va con su elemento de OSM comprobado a mano (tipo y etiquetas: ver LUGAR.md).
# Uso: python -I -X utf8 scripts/alrededor-datos.py
import json, math, runpy, time, pathlib, html
import numpy as np
from PIL import Image
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, haversine = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['haversine']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
LC = json.loads((DATA / 'lugar-casas.json').read_text(encoding='utf-8'))
CASAS = {k: LC['casas'][k] for k in ('pipa', 'ablugo')}
O0 = (CASAS['pipa']['lat'], CASAS['pipa']['lon'])
KX = 111320 * math.cos(math.radians(O0[0])); KZ = 110950
loc = lambda lat, lon: ((np.asarray(lon) - O0[1]) * KX, (O0[0] - np.asarray(lat)) * KZ)

# ---------------------------------------------------------------- los sitios (elementos de OSM comprobados)
# tipo: pueblo, naturaleza (ruta o paisaje), servicio, ciudad, viaje. pie: también andando desde Casa Pipa.
SITIOS = [
    dict(id='recepcion', nombre='Centro de Recepción del Parque', sub='Pola de Somiedo: información del Parque Natural', tipo='servicio', osm='way/431476435', osmNombre='Centro de Interpretación Parque Natural de Somiedo', pie=True),
    dict(id='salud', nombre='Centro de salud de Somiedo', sub='Pola de Somiedo: el más cercano', tipo='servicio', osm='way/587379191', osmNombre='Centro de Salud', pie=True),
    dict(id='veigas', nombre='Veigas', sub='aldea de cabanas de teito', tipo='pueblo', osm='node/1019327872', osmNombre='Veigas'),
    dict(id='gua', nombre='Gúa', sub='aldea junto a la carretera del Puerto', tipo='pueblo', osm='node/1018719463', osmNombre='Gúa'),
    dict(id='valle', nombre='Valle de Lago', sub='la aldea de la ruta al lago del Valle', tipo='naturaleza', osm='node/1019268840', osmNombre='El Vaḷḷe (name:es Valle de Lago)'),
    dict(id='saliencia', nombre='Lagos de Saliencia', sub='la ruta sale del Alto de la Farrapona (aparcamiento)', tipo='naturaleza', osm='way/360922081', osmNombre='Alto de La Farrapona (amenity=parking)'),
    dict(id='perlunes', nombre='Perlunes', sub='aldea alta, de hórreos', tipo='pueblo', osm='node/1018883483', osmNombre='Perḷḷunes (name:es Perlunes)'),
    dict(id='urria', nombre='Urria', sub='aldea de Somiedo', tipo='pueblo', osm='node/1019071622', osmNombre='Urría'),
    dict(id='laperal', nombre='La Peral', sub='aldea camino del Puerto', tipo='pueblo', osm='node/1018490447', osmNombre='La Peral'),
    dict(id='puerto', nombre='Puerto de Somiedo', sub='el pueblo del puerto, arriba del todo', tipo='pueblo', osm='node/1017024611', osmNombre='El Puertu (name:es El Puerto)'),
    dict(id='teverga', nombre='Teverga', sub='San Martín, la capital del concejo vecino', tipo='pueblo', osm='node/957049661', osmNombre='Samartín (name:es San Martín de Teverga)'),
    dict(id='belmonte', nombre='Belmonte de Miranda', sub='la capital de Miranda, valle abajo', tipo='pueblo', osm='node/2377539449', osmNombre='Belmonte / Balmonte'),
    dict(id='cangas', nombre='Cangas del Narcea', sub='la villa grande del suroccidente', tipo='ciudad', osm='node/1996612913', osmNombre='Cangas del Narcea'),
    dict(id='hospital', nombre='Hospital Carmen y Severo Ochoa', sub='hospital comarcal, en Cangas del Narcea', tipo='servicio', osm='way/217491126', osmNombre='Hospital Carmen y Severo Ochoa'),
    dict(id='oviedo', nombre='Oviedo', sub='la capital de Asturias', tipo='ciudad', osm='node/493395619', osmNombre='Oviedo / Uviéu'),
    dict(id='aeropuerto', nombre='Aeropuerto de Asturias', sub='la terminal', tipo='viaje', osm='way/321569262', osmNombre='Aeropuerto de Asturias (aeroway=terminal)'),
]


def elemento(osm):
    tipo, num = osm.split('/')
    url = f'https://api.openstreetmap.org/api/0.6/{tipo}/{num}' + ('/full' if tipo == 'way' else '')
    xml = bajar(url, CACHE / 'osm-sitios' / f'{tipo}-{num}.xml' if (CACHE / 'osm-sitios').mkdir(exist_ok=True) is None else None, minimo=200).decode('utf-8')
    import xml.etree.ElementTree as ET
    root = ET.fromstring(xml)
    nodos = [(float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')]
    el = root.find(tipo)
    tags = {t.get('k'): t.get('v') for t in el.findall('tag')}
    if tipo == 'node':
        return nodos[0], tags
    return (sum(p[0] for p in nodos) / len(nodos), sum(p[1] for p in nodos) / len(nodos)), tags


def dp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(d.argmax())
        if d[i] > eps:
            keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return keep


# alturas: MDT05 en la caja de Somiedo y MDT25 de una caja grande (hasta el aeropuerto) para lo de fuera
GRANDE = dict(S=42.95, N=43.62, O=-6.70, E=-5.76)
m25g = C['teselas']('Elevacion4258_25', GRANDE['S'], GRANDE['N'], GRANDE['O'], GRANDE['E'], 2, 2, 'mdt25g')


def cota(lat, lon):
    lat = np.asarray(lat, np.float64).ravel(); lon = np.asarray(lon, np.float64).ravel()
    h = C['altura_geo'](lat, lon)
    for r in m25g:
        m = np.isnan(h) & r.dentro(lat, lon)
        if m.any(): h[m] = r.muestrea(lat[m], lon[m])
    return h


def ruta(origen, d, perfil='coche'):
    o = CASAS[origen]
    if perfil == 'coche':
        url = (f'https://router.project-osrm.org/route/v1/driving/{o["lon"]:.6f},{o["lat"]:.6f};{d["lon"]:.6f},{d["lat"]:.6f}'
               '?overview=full&geometries=geojson&steps=true')
    else:
        url = (f'https://routing.openstreetmap.de/routed-foot/route/v1/driving/{o["lon"]:.6f},{o["lat"]:.6f};{d["lon"]:.6f},{d["lat"]:.6f}'
               '?overview=full&geometries=geojson')
    f = CACHE / 'osrm' / f'{perfil}-{origen}-{d["id"]}.json'
    nuevo = not f.exists()
    j = json.loads(bajar(url, f, minimo=300))
    if nuevo: time.sleep(1.1)
    assert j.get('code') == 'Ok', j
    r = j['routes'][0]
    G = np.array(r['geometry']['coordinates'])
    carreteras = []
    for leg in r['legs']:
        for s_ in leg.get('steps', []):
            ref = (s_.get('ref') or '').split(';')[0].strip()
            if ref and s_['distance'] > 400 and ref not in carreteras: carreteras.append(ref)
    # perfil de altura: cada ~ (km/120), mínimo 50 m
    tr = haversine(G[:-1, 1], G[:-1, 0], G[1:, 1], G[1:, 0]); KM = np.concatenate([[0], np.cumsum(tr)]) / 1000
    paso = max(0.05, KM[-1] / 140)
    kk = np.append(np.arange(0, KM[-1], paso), KM[-1])
    la_ = np.interp(kk, KM, G[:, 1]); lo_ = np.interp(kk, KM, G[:, 0]); hh = cota(la_, lo_)
    hh = np.convolve(np.pad(hh, 2, mode='edge'), np.ones(5) / 5, mode='valid')
    # el trazado en metros locales, adelgazado
    x, z = loc(G[:, 1], G[:, 0]); XY = np.stack([x, z], 1)
    eps = 6.0 if KM[-1] < 12 else 14.0 if KM[-1] < 40 else 30.0
    keep = dp(XY, eps)
    traza = [[round(float(a), 1), round(float(b), 1)] for a, b in XY[keep]]
    sube = float(np.clip(np.diff(hh), 0, None).sum()); baja = float(-np.clip(np.diff(hh), None, 0).sum())
    return dict(km=round(r['distance'] / 1000, 1), minutos=max(1, int(round(r['duration'] / 60))), metros=round(r['distance'], 1), segundos=round(r['duration'], 1),
                carreteras=carreteras, enganche=round(j['waypoints'][1]['distance']), traza=traza,
                perfil=[[round(float(a), 2), round(float(b))] for a, b in zip(kk, hh)], sube=round(sube), baja=round(baja),
                cotaMin=round(float(hh.min())), cotaMax=round(float(hh.max())), kmGeometria=round(float(KM[-1]), 3))


salida = {
    'fuente': 'OSRM (router.project-osrm.org, perfil de coche) y routing.openstreetmap.de (a pie), sobre © colaboradores de OpenStreetMap (ODbL). Cotas: MDT05 y MDT25 del IGN (CC BY 4.0).',
    'nota': 'Tiempos de OSRM con velocidades teóricas, sin tráfico ni paradas: orientativos (en las carreteras de montaña se tarda algo más).',
    'fecha': time.strftime('%Y-%m-%d'),
    'origen': {'lat': O0[0], 'lon': O0[1], 'kx': round(KX, 2), 'kz': KZ},
    'casas': {k: {'nombre': c['nombre'], 'lugar': c['lugar'], 'lat': c['lat'], 'lon': c['lon'], 'cota': c['cota'],
                  'x': round(float(loc(c['lat'], c['lon'])[0]), 1), 'z': round(float(loc(c['lat'], c['lon'])[1]), 1)} for k, c in CASAS.items()},
    'entreCasas': {'km': LC['entreCasas']['km'], 'minutos': LC['entreCasas']['minutos']},
    'sitios': [],
}
for s_ in SITIOS:
    (la, lo), tags = elemento(s_['osm'])
    d = dict(s_); d['lat'] = round(la, 6); d['lon'] = round(lo, 6)
    d['tagsOsm'] = {k: v for k, v in tags.items() if k in ('name', 'name:es', 'place', 'amenity', 'tourism', 'aeroway', 'healthcare', 'ele')}
    x, z = loc(la, lo); d['x'] = round(float(x), 1); d['z'] = round(float(z), 1)
    d['cota'] = int(round(float(cota([la], [lo])[0])))
    d['desde'] = {}
    for origen in ('pipa', 'ablugo'):
        r = ruta(origen, d)
        r['recta'] = round(float(haversine(CASAS[origen]['lat'], CASAS[origen]['lon'], la, lo)) / 1000, 2)
        if s_.get('pie') and origen == 'pipa':
            p_ = ruta(origen, d, 'pie')
            r['pie'] = {'km': p_['km'], 'minutos': p_['minutos'], 'traza': p_['traza']}
        d['desde'][origen] = r
    d.pop('pie', None)
    salida['sitios'].append(d)
    a, b = d['desde']['pipa'], d['desde']['ablugo']
    print(f"{d['id']:11s} {d['osm']:16s} {d['cota']:5d} m | Pipa {a['km']:6.1f} km {a['minutos']:4d} min (enganche {a['enganche']} m)"
          + (f" a pie {a['pie']['km']} km {a['pie']['minutos']} min" if 'pie' in a else '') + f" | Al Ablugo {b['km']:6.1f} km {b['minutos']:4d} min | {', '.join(a['carreteras'])}")

# ---------------------------------------------------------------- relieve sombreado (dos escalas)
def sombreado(h, paso):
    gy, gx = np.gradient(h, paso)
    n = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    s = (-gx * -0.6 - gy * -0.55 + 0.58) * n            # luz del noroeste (filas hacia el sur)
    return np.clip(s, 0, 1)


def relieve(nombre, x0, x1, z0, z1, paso, ancho):
    xs = np.arange(x0, x1 + 1e-6, paso); zs = np.arange(z0, z1 + 1e-6, paso)
    X, Z = np.meshgrid(xs, zs)
    la = O0[0] - Z / KZ; lo = O0[1] + X / KX
    h = cota(la.ravel(), lo.ravel()).reshape(X.shape)
    h = np.where(np.isnan(h), 0, h)
    s = sombreado(ndimage.gaussian_filter(h, 0.7), paso)
    # tinte hipsométrico muy sobrio: valles cálidos, cumbres frías (sobre el fondo oscuro de la sección lo pone el CSS)
    t = np.clip((h - 150) / 1900, 0, 1)
    base = np.stack([0.82 - 0.20 * t, 0.78 - 0.14 * t, 0.70 - 0.04 * t], -1)
    rgb = base * (0.30 + 0.85 * s[..., None])
    mar = h <= 0.5
    rgb[mar] = [0.62, 0.70, 0.78]
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    if im.width > ancho: im = im.resize((ancho, int(round(im.height * ancho / im.width))), Image.LANCZOS)
    im.save(OUT / f'alrededor-{nombre}.webp', quality=74, method=6)
    print('relieve', nombre, im.size, f'{h.min():.0f}-{h.max():.0f} m')
    return {'x0': float(x0), 'x1': float(xs[-1]), 'z0': float(z0), 'z1': float(zs[-1]), 'archivo': f'alrededor-{nombre}.webp', 'w': im.width, 'h': im.height}


todos = np.array([[s_['x'], s_['z']] for s_ in salida['sitios']] + [[c['x'], c['z']] for c in salida['casas'].values()])
gx0, gz0 = todos.min(0) - 6000; gx1, gz1 = todos.max(0) + 6000
salida['relieve'] = {
    'lejos': relieve('lejos', round(gx0, -2), round(gx1, -2), round(gz0, -2), round(gz1, -2), 100.0, 1400),
    'cerca': relieve('cerca', -26000.0, 14000.0, -20000.0, 14000.0, 25.0, 1600),
}
(DATA / 'alrededor.json').write_text(json.dumps(salida, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/alrededor.json', (DATA / 'alrededor.json').stat().st_size // 1024, 'KB')

# ---------------------------------------------------------------- la tabla legible sin JS (respaldo del div de Web)
coma = lambda v: f'{v:.1f}'.replace('.', ',')
fil = []
for d in salida['sitios']:
    a, b = d['desde']['pipa'], d['desde']['ablugo']
    pie = f"<br><small>a pie: {coma(a['pie']['km'])} km · {a['pie']['minutos']} min</small>" if 'pie' in a else ''
    fil.append(f'      <tr><th scope="row">{html.escape(d["nombre"])}<small>{html.escape(d["sub"])}</small></th>'
               f'<td>{coma(a["km"])} km · {a["minutos"]} min{pie}</td><td>{coma(b["km"])} km · {b["minutos"]} min</td></tr>')
tabla = ('<table class="alr-tabla">\n  <caption>A cuánto queda cada sitio en coche, desde cada casa (OSRM sobre OpenStreetMap; tiempos orientativos, sin tráfico)</caption>\n'
         '  <thead><tr><th scope="col">Sitio</th><th scope="col">Desde Casa Pipa (Pola)</th><th scope="col">Desde Al Ablugo (Corés)</th></tr></thead>\n  <tbody>\n'
         + '\n'.join(fil) + '\n  </tbody>\n</table>\n')
(R / 'scripts' / 'alrededor-respaldo.html').write_text(tabla, encoding='utf-8')
print('escrito scripts/alrededor-respaldo.html')
