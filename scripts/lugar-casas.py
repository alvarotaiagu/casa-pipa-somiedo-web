# Las dos casas y la carretera entre ellas → data/lugar-casas.json (contrato del ENCARGO; lo usan la portada, «Dos casas»,
# el 3D y «A cuánto queda»).
#
#   casas.pipa    Casa Pipa: parcela 3249502QH2734N del Catastro (ver LUGAR.md, «Dónde están las casas»)
#   casas.ablugo  Al Ablugo: parcela G00108800QH17F del Catastro (LG CORES 88(A); su foto de fachada es la de su web)
#   entreCasas    carretera de OSRM (perfil de coche, datos de OSM) de la puerta de una a la de la otra, adelgazada a
#                 400-800 puntos, con la cota del MDT05 del IGN y el km medido sobre la geometría COMPLETA de OSRM;
#                 hitos: pueblos (nodos place de OSM a menos de 150 m de la carretera), cruces (cambios de carretera con
#                 referencia AS-…) y ríos con nombre que la carretera cruza (vías waterway de OSM)
#
# Uso: python -I -X utf8 scripts/lugar-casas.py
import json, math, runpy, time, pathlib, xml.etree.ElementTree as ET
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']

CASAS = {
    'pipa': dict(nombre='Casa Pipa', rc='3249502QH2734N', caja=(43.0915, -6.2600, 43.0945, -6.2560), fichero='bp-pipa.xml',
                 lugar='Pola de Somiedo', direccion='Camino El Gacho s/n, 33840 Pola de Somiedo',
                 catastroDireccion='CL PUERTO,DEL 2 (Pola de Somiedo)', seguridad='media-alta',
                 como=('Dos puntos de portales (Booking vía Ostrovok 43,093048 −6,257830 y Only-apartments 43,092836 −6,257847) caen '
                       'a 20 m de esta parcela; es la única casa de piedra de dos plantas con dos viviendas a su lado, con una plazoleta '
                       'amplia al norte (su «plazoleta privada con aparcamiento») y una pieza pequeña de una planta (la escalera). La foto '
                       'de fachada del Catastro enseña piedra rosada, dinteles de madera oscura y balconcillo de hierro, como sus fotos. '
                       'El punto de Turismo Asturias (43,0943172 −6,258363) cae 160 m al norte, sobre la AS-227, sin casa debajo.')),
    'ablugo': dict(nombre='Al Ablugo', rc='G00108800QH17F', caja=(43.1075, -6.3215, 43.1095, -6.3185), fichero='bp-ablugo.xml',
                   lugar='Corés', direccion='Camino de la Prida s/n, 33842 Corés (Somiedo)',
                   catastroDireccion='LG CORES 88(A)', seguridad='alta',
                   como=('La foto de fachada del Catastro de esta parcela es la misma casa que la de su web: planta alta granate, '
                         'galería de madera en la esquina, zócalo de piedra, farol y bajante en el mismo sitio. Dos viviendas de 53 m² '
                         '(una por planta), 2 plantas. Está en el borde sur de Corés, contra el monte.')),
}


def casa(clave):
    c = CASAS[clave]
    S, O, N, E = c['caja']
    xml = C['wfs_bu']('BU:BuildingPart', S, O, N, E, c['fichero'])
    partes = [p for p in C['poligonos'](xml) if p['id'].startswith(c['rc'])]
    assert partes, 'no está la parcela ' + c['rc']
    cuerpo = max(partes, key=lambda p: C['centro_geo'](p['anillos'][0])[2])
    la, lo, a = C['centro_geo'](cuerpo['anillos'][0])
    k = 111320 * math.cos(math.radians(la))
    pts = [((q[1] - lo) * k, (la - q[0]) * 110950) for q in cuerpo['anillos'][0][:-1]]
    r = C['rect_orientado'](pts)
    cota = float(altura_geo([la], [lo])[0])
    otras = []
    for p in partes:
        if p is cuerpo: continue
        pla, plo, pa = C['centro_geo'](p['anillos'][0])
        otras.append(dict(pisos=p['pisos'], area=round(pa, 1), planta=[[round((q[1] - lo) * k, 2), round((la - q[0]) * 110950, 2)] for q in p['anillos'][0][:-1]]))
    print(f"{c['nombre']}: {la:.6f}, {lo:.6f} · cota MDT05 {cota:.1f} m · {a:.0f} m² · {cuerpo['pisos']} plantas · rect {r['lu']}×{r['lv']} m")
    return dict(nombre=c['nombre'], lat=round(la, 6), lon=round(lo, 6), cota=round(cota), catastro=c['rc'],
                lugar=c['lugar'], direccion=c['direccion'], catastroDireccion=c['catastroDireccion'], seguridad=c['seguridad'], como=c['como'],
                plantas=cuerpo['pisos'], area=round(a, 1),
                # planta en metros desde su centro: x al este, z al sur (lo usa el 3D)
                planta=[[round(x, 2), round(z, 2)] for x, z in pts], rect=dict(largo=r['lu'], ancho=r['lv'], ang=r['ang']),
                anejos=otras)


PIPA, ABLUGO = casa('pipa'), casa('ablugo')

# ------------------------------------------------------------------ OSRM (de puerta a puerta)
osrm = C['osrm'](PIPA['lon'], PIPA['lat'], ABLUGO['lon'], ABLUGO['lat'], 'pipa-ablugo.json')
ruta = osrm['routes'][0]
G = np.array(ruta['geometry']['coordinates'])                 # lon, lat
tramo = haversine(G[:-1, 1], G[:-1, 0], G[1:, 1], G[1:, 0])
KM = np.concatenate([[0], np.cumsum(tramo)]) / 1000
print(f"OSRM: {ruta['distance'] / 1000:.3f} km · {ruta['duration'] / 60:.1f} min · {len(G)} puntos · suma de la geometría {KM[-1]:.3f} km "
      f"({(KM[-1] * 1000 - ruta['distance']):+.0f} m) · enganche: Pipa a {osrm['waypoints'][0]['distance']:.0f} m de la vía, Al Ablugo a {osrm['waypoints'][1]['distance']:.0f} m")
# a la vuelta (las calles de un sentido de Pola pueden cambiar la cifra)
vuelta = C['osrm'](ABLUGO['lon'], ABLUGO['lat'], PIPA['lon'], PIPA['lat'], 'ablugo-pipa.json')['routes'][0]
print(f"vuelta: {vuelta['distance'] / 1000:.3f} km · {vuelta['duration'] / 60:.1f} min")

# cota del MDT05 en cada punto (suelo desnudo: en los puentes da el fondo del río; se suaviza ±25 m)
dens_km = np.arange(0, KM[-1], 0.005)
dlat = np.interp(dens_km, KM, G[:, 1]); dlon = np.interp(dens_km, KM, G[:, 0])
dh = altura_geo(dlat, dlon)
kk = np.ones(11) / 11
dhs = np.convolve(np.pad(dh, 5, mode='edge'), kk, mode='valid')
cota_en = lambda km: np.interp(km, dens_km, dhs)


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


LA0, LO0 = PIPA['lat'], PIPA['lon']
kx = 111320 * math.cos(math.radians(LA0))
XY = np.stack([(G[:, 0] - LO0) * kx, (LA0 - G[:, 1]) * 110950], 1)
eps = 1.0
while True:
    keep = dp(XY, eps)
    if keep.sum() <= 700: break
    eps += 0.25
kms = [float(KM[i]) for i in np.flatnonzero(keep)]
todos = [kms[0]]
for k0, k1 in zip(kms[:-1], kms[1:]):
    n = int(math.ceil((k1 - k0) / 0.1))
    todos += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
lon_en = lambda km: float(np.interp(km, KM, G[:, 0])); lat_en = lambda km: float(np.interp(km, KM, G[:, 1]))
# el tiempo de OSRM a lo largo de la carretera (segundos de cada tramo de su geometría): minutos en cada km
dur = np.array(ruta['legs'][0]['annotation']['duration'], float)
assert len(dur) == len(G) - 1, 'la anotación de OSRM no casa con la geometría'
TSEG = np.concatenate([[0], np.cumsum(dur)]) * ruta['duration'] / max(dur.sum(), 1e-6)
TIEMPO = [[round(float(k), 2), round(float(np.interp(k, KM, TSEG)) / 60, 2)] for k in np.append(np.arange(0, KM[-1], 0.25), KM[-1])]
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(float(cota_en(k)), 1), round(k, 3)] for k in todos]
print(f'ruta adelgazada: {len(RUTA)} puntos (Douglas-Peucker {eps} m: {int(keep.sum())}; el resto, intermedios en rectas)')
assert 400 <= len(RUTA) <= 800, len(RUTA)

# ------------------------------------------------------------------ OSM del corredor (API principal, en dos trozos)
lo_min, lo_max = float(G[:, 0].min()) - 0.006, float(G[:, 0].max()) + 0.006
la_min, la_max = float(G[:, 1].min()) - 0.005, float(G[:, 1].max()) + 0.005
NOD, WAYS, RELS = {}, {}, []
la_mid = (la_min + la_max) / 2
for i, (s, n) in enumerate([(la_min, la_mid), (la_mid, la_max)]):
    root = ET.fromstring(C['osm_map'](round(lo_min, 4), round(s, 4), round(lo_max, 4), round(n, 4), f'osm-corredor-{i}.osm'))
    for nd in root.iter('node'):
        NOD[nd.get('id')] = (float(nd.get('lat')), float(nd.get('lon')), {t.get('k'): t.get('v') for t in nd.findall('tag')})
    for w in root.iter('way'):
        WAYS[w.get('id')] = ([x.get('ref') for x in w.findall('nd')], {t.get('k'): t.get('v') for t in w.findall('tag')})
    RELS += list(root.iter('relation'))


def proyecta(lat, lon):
    x, z = (lon - LO0) * kx, (LA0 - lat) * 110950
    a, b = XY[:-1], XY[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z); i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def punto(km):
    return float(np.interp(km, KM, G[:, 1])), float(np.interp(km, KM, G[:, 0]))


def hito(nombre, km, tipo, **mas):
    la, lo = punto(km)
    return dict(nombre=nombre, km=round(km, 2), lat=round(la, 6), lon=round(lo, 6), cota=round(float(cota_en(km))), tipo=tipo, **mas)


hitos = []
for nid, (la, lo, t) in NOD.items():
    if t.get('place') not in ('hamlet', 'village', 'town', 'isolated_dwelling') or 'name' not in t: continue
    d, km = proyecta(la, lo)
    if d <= 150 and 0.4 < km < KM[-1] - 0.4:
        # la web es solo en castellano: name:es si OSM lo tiene (Castro, Aguasmestas, Santullano); si no, el nombre oficial
        mas = dict(osm='node/' + nid, nombreOsm=t['name'], aMetros=round(d))
        hitos.append(hito(t.get('name:es') or t['name'], km, 'pueblo', **mas))
# dos pueblos a menos de 250 m de carretera: se queda el que está más cerca de ella (San Pedru, a 148 m, junto a Los Llanos)
pu = sorted([h for h in hitos if h['tipo'] == 'pueblo'], key=lambda h: h['km'])
for a_, b_ in zip(pu[:-1], pu[1:]):
    if b_['km'] - a_['km'] < 0.25:
        hitos.remove(b_ if b_['aMetros'] > a_['aMetros'] else a_)
acc = 0.0; ref_ant = None
for s in ruta['legs'][0]['steps']:
    ref = s.get('ref')
    if ref != ref_ant and acc > 50 and s['maneuver']['type'] not in ('depart', 'arrive'):
        if ref:
            hitos.append(hito('Cruce: se toma la ' + ref.split(';')[0], acc / 1000, 'cruce', ref=ref, via=s.get('name') or ''))
        elif ref_ant:
            hitos.append(hito('Cruce: se deja la ' + ref_ant.split(';')[0], acc / 1000, 'cruce', ref='', via=s.get('name') or '', deja=ref_ant))
    ref_ant = ref
    acc += s['distance']


def corta(p, p2, q, q2):
    r = p2 - p; s = q2 - q; den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12: return None
    t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den; u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


nombre_rel = {}
for rl in RELS:
    t = {x.get('k'): x.get('v') for x in rl.findall('tag')}
    if t.get('type') == 'waterway' and 'name' in t:
        for mb in rl.findall('member'):
            if mb.get('type') == 'way': nombre_rel[mb.get('ref')] = t['name']
cruces_rio = {}
for wid, (refs, t) in WAYS.items():
    t = dict(t)
    if 'name' not in t and wid in nombre_rel: t['name'] = nombre_rel[wid]
    if t.get('waterway') not in ('river', 'stream') or 'name' not in t: continue
    pts = [NOD[r][:2] for r in refs if r in NOD]
    if len(pts) < 2: continue
    W = np.array([((lo - LO0) * kx, (LA0 - la) * 110950) for la, lo in pts])
    cerca = np.flatnonzero((XY[:, 0] > W[:, 0].min() - 50) & (XY[:, 0] < W[:, 0].max() + 50) & (XY[:, 1] > W[:, 1].min() - 50) & (XY[:, 1] < W[:, 1].max() + 50))
    for i in cerca:
        if i >= len(XY) - 1: continue
        for j in range(len(W) - 1):
            tt = corta(XY[i], XY[i + 1], W[j], W[j + 1])
            if tt is not None:
                cruces_rio.setdefault(t['name'], []).append((float(KM[i] + (KM[i + 1] - KM[i]) * tt), 'way/' + wid))
for nombre, lista in cruces_rio.items():
    lista.sort(); ultimo = -9
    for km, wid in lista:
        if km - ultimo > 0.6:
            hitos.append(hito(nombre, km, 'rio', osm=wid, nombreOsm=nombre))
        ultimo = km
hitos.sort(key=lambda h: h['km'])
# un cruce o un río a menos de 300 m de un pueblo va en el «detalle» del pueblo
pueblos = [h for h in hitos if h['tipo'] == 'pueblo']
fuera = []
for h in hitos:
    if h['tipo'] == 'pueblo' or not pueblos: continue
    p = min(pueblos, key=lambda q: abs(q['km'] - h['km']))
    if abs(p['km'] - h['km']) < 0.3:
        txt = ('La carretera cruza aquí el ' + h['nombre'][0].lower() + h['nombre'][1:]) if h['tipo'] == 'rio' else h['nombre']
        p['detalle'] = (p.get('detalle', '') + ' · ' if p.get('detalle') else '') + txt
        if h['tipo'] == 'rio': p['rio'] = h['nombre']; p['rioOsm'] = h['osm']
        if h['tipo'] == 'cruce' and h.get('ref'): p['ref'] = h['ref']
        fuera.append(h)
hitos = [h for h in hitos if h not in fuera]
hitos.insert(0, dict(nombre='Casa Pipa', km=0, lat=PIPA['lat'], lon=PIPA['lon'], cota=PIPA['cota'], tipo='casa', lugar='Pola de Somiedo'))
hitos.append(dict(nombre='Al Ablugo', km=round(float(KM[-1]), 2), lat=ABLUGO['lat'], lon=ABLUGO['lon'], cota=ABLUGO['cota'], tipo='casa', lugar='Corés'))

datos = {
    'casas': {'pipa': PIPA, 'ablugo': ABLUGO},
    'entreCasas': {
        'km': round(ruta['distance'] / 1000, 1), 'minutos': int(round(ruta['duration'] / 60)),
        'kmVuelta': round(vuelta['distance'] / 1000, 1), 'minutosVuelta': int(round(vuelta['duration'] / 60)),
        'lineaRecta': round(float(haversine(PIPA['lat'], PIPA['lon'], ABLUGO['lat'], ABLUGO['lon'])) / 1000, 2),
        'ruta': RUTA, 'hitos': hitos, 'tiempo': TIEMPO,
        'cotaMin': round(float(dhs.min())), 'cotaMax': round(float(dhs.max())),
        'subida': round(float(np.clip(np.diff(dhs[::10]), 0, None).sum())), 'bajada': round(float(-np.clip(np.diff(dhs[::10]), None, 0).sum())),
    },
    'fuente': {
        'ruta': 'OSRM (router.project-osrm.org, perfil de coche) sobre OpenStreetMap', 'metrosOsrm': round(ruta['distance'], 1), 'segundosOsrm': round(ruta['duration'], 1),
        'cotas': 'MDT05 del IGN (CC BY 4.0), suavizado ±25 m a lo largo de la carretera',
        'nombres': '© colaboradores de OpenStreetMap (ODbL)', 'casas': 'Dirección General del Catastro (INSPIRE BU, Consulta_DNPRC, fotos de fachada)',
        'script': 'scripts/lugar-casas.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-casas.json').write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
e = datos['entreCasas']
print('escrito data/lugar-casas.json', (DATA / 'lugar-casas.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
print(f"{e['km']} km · {e['minutos']} min · línea recta {e['lineaRecta']} km · cotas {e['cotaMin']}–{e['cotaMax']} · subida {e['subida']} · bajada {e['bajada']}")
for h in hitos:
    print(f"  km {h['km']:5.2f} · {h['cota']:4d} m · {h['tipo']:7s} · {h['nombre']}" + (f"  (a {h['aMetros']} m)" if 'aMetros' in h else '') + (f"  [{h['detalle']}]" if h.get('detalle') else ''))
