# Fotos publicables → img/fotos/<nombre>-<ancho>.{webp,jpg} + img/fotos/fotos.json. NUNCA se amplía.
#   python -I -X utf8 scripts/fotos.py
# Regla dura del encargo: solo las suyas (ref/origen/web/, de su propia web; 1024 px como mucho, hacia 2009) y paisaje
# de Wikimedia Commons con licencia comprobada (scripts/commons.json). NO se usan: img__casapipa.jpg e img__alablugo.jpg
# (miniaturas con marco), el escudo, sus mapas ni el logo de Naturalimits.
# Mide la NITIDEZ de cada una (detalle fino a escala completa frente a la mitad; ≲ 0,5 = foto ampliada) y la deja en
# fotos.json: la web nunca la enseña más grande que su ancho real.
import json, shutil, cv2, numpy as np
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'img/fotos'; SAL.mkdir(parents=True, exist_ok=True)
WEB = RAIZ / 'ref/origen/web'
CACHE = RAIZ / 'ref/raw/commons-cache'
PROHIBIDAS = {'img__casapipa.jpg', 'img__alablugo.jpg', 'upload__Escudo_de_Somiedo.gif', 'upload__mapa_somiedo.jpg', 'upload__mapadesomiedo.png'}

SUYAS = {
    # fachadas
    'fachada-pipa': 'fotos_pagina_web__fotos_pagina_web__Aptos._Casa_Pipa_Pola__Exterior(1).jpg',
    'fachada-ablugo': 'upload__exterior_[800x600].jpg',
    'pipa-pueblo': 'upload__Exterior(2).jpg',
    'pipa-plazoleta': 'upload__Exterior(3).jpg',
    'pipa-jardin': 'upload__pipasomiedo1.png',
    # El Pajar
    'pajar-salon': 'upload__Apto._El_Pajar(1).jpg', 'pajar-cocina': 'upload__Apto._El_Pajar(2).jpg',
    'pajar-dormitorio': 'upload__Apto._El_Pajar(3).jpg', 'pajar-dos-camas': 'upload__El_Pajar_4.jpg',
    # La Corte
    'corte-cocina': 'upload__Apto._La_Corte(1).jpg', 'corte-salon': 'upload__Apto._La_Corte(2).jpg',
    'corte-dormitorio': 'upload__Apto._La_Corte(3).jpg', 'corte-dormitorio-2': 'upload__Apto._La_Corte(4).jpg',
    # Al Ablugo, apartamento 1 (abajo)
    'ablugo1-salon': 'upload__P1020594(1)_[1024x768].JPG', 'ablugo1-cocina': 'upload__P1020599(2)_[1024x768].JPG',
    'ablugo1-dormitorio': 'upload__P1020603(3)_[1024x768].JPG',
    # Al Ablugo, apartamento 2 (arriba)
    'ablugo2-salon': 'upload__P1020618(4)_[1024x768].JPG', 'ablugo2-cocina': 'upload__P1020630(5)_[1024x768].JPG',
    'ablugo2-dormitorio': 'upload__P1020638(6)_[1024x768].JPG', 'ablugo2-dos-camas': 'upload__P1020655(7)_[1024x768].JPG',
    'ablugo2-galeria': 'upload__P1020661(8)_[1024x768].JPG', 'ablugo2-vistas': 'upload__P1020663(9)_[1024x768].JPG',
    # Somiedo (de su sección «Entorno», tomadas por ellos)
    'somiedo-cascada': 'upload__Cores_Invierno_2009_014.jpg',
    'somiedo-teitos': 'upload__Cores_Invierno_2009_015.jpg',
    'somiedo-valle-niebla': 'upload__Cores_Invierno_2009_046.jpg',
    'cores-nieve': 'upload__Cores_Invierno_2009_0702.jpg', 'cores-nieve-valle': 'upload__Cores_Invierno_2009_081.jpg',
    'somiedo-verano': 'upload__P1000595.JPG',
}
ANCHOS = [480, 800, 1024]
COMMONS = json.loads((RAIZ / 'scripts/commons.json').read_text(encoding='utf-8'))
lista = []


def nitidez(im):
    g = cv2.cvtColor(np.array(im.convert('RGB')), cv2.COLOR_RGB2GRAY).astype(np.float32)
    lap = lambda a: float(np.mean(np.abs(cv2.Laplacian(a, cv2.CV_32F, ksize=1))))
    mitad = cv2.resize(g, (g.shape[1] // 2, g.shape[0] // 2), interpolation=cv2.INTER_AREA)
    return round(lap(g) / max(1e-6, lap(mitad)), 3)


def guardar(nombre, im, anchos, origen, fuente):
    im = im.convert('RGB'); w0, h0 = im.size; hechos = []
    for w in sorted(set(min(a, w0) for a in anchos)):
        r = im if w == w0 else im.resize((w, round(h0 * w / w0)), Image.LANCZOS)
        r.save(SAL / f'{nombre}-{w}.webp', 'WEBP', quality=82, method=6)
        r.save(SAL / f'{nombre}-{w}.jpg', 'JPEG', quality=84, optimize=True, progressive=True)
        hechos.append(w)
    n = nitidez(im)
    lista.append({'nombre': nombre, 'ancho': max(hechos), 'alto': round(h0 * max(hechos) / w0), 'anchos': hechos, 'nitidez': n, 'origen': origen, 'fuente': fuente})
    print(nombre.ljust(22), max(hechos), 'x', round(h0 * max(hechos) / w0), hechos, 'nitidez', n, '(¿ampliada?)' if n < 0.5 else '')


for nombre, f in SUYAS.items():
    assert f not in PROHIBIDAS, f
    im = Image.open(WEB / f)
    if im.mode in ('RGBA', 'P', 'LA'):
        rgba = im.convert('RGBA'); fondo = Image.new('RGB', im.size, (255, 255, 255)); fondo.paste(rgba, mask=rgba.split()[3]); im = fondo
    guardar(nombre, im, ANCHOS, 'Pipa Somiedo (su web)', f)
for c in COMMONS:
    guardar(c['nombre'], Image.open(CACHE / (c['nombre'] + '.jpg')), [480, 800, 1024], 'Wikimedia Commons', c['pagina'])
(SAL / 'fotos.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')
vivos = {f'{d["nombre"]}-{w}.{e}' for d in lista for w in d['anchos'] for e in ('webp', 'jpg')} | {'fotos.json'}
for p in SAL.iterdir():
    if p.name not in vivos:
        p.unlink(); print('  fuera', p.name)
print('→ img/fotos/fotos.json')
