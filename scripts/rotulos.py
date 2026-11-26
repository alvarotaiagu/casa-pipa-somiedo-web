# Los dos rótulos redibujados en vector (solo existen a ~100 px dentro de ref/origen/web/img__cabecera.jpg, ampliada en
# ref/cabecera-x2.png). Las letras se convierten en TRAZADOS (no dependen de que cargue la letra):
#   - «CASA PIPA»: Cinzel (romanas de inscripción tipo Trajan, como las del rótulo; mayúscula grande + versalitas,
#     igual que en el rótulo: C grande y ASA más bajas). Encima, la casa en oro; dos filetes de oro; debajo
#     «POLA DE SOMIEDO» espaciado en Archivo Narrow.
#   - «Al Ablugo»: Archivo Narrow negrita en el amarillo del rótulo, sobre su granate, con los dos picos a línea.
# Colores medidos en img__cabecera.jpg con PIL (ver README): negro #100C0F, oro #C7BA95, granate #8A4145,
# amarillo #EDEA8A.
#   python -I -X utf8 scripts/rotulos.py
# Salidas: partes/rotulo-pipa.svg, partes/rotulo-ablugo.svg, marca/casa-pipa.svg, marca/al-ablugo.svg,
#          marca/favicon.svg, marca/favicon-32.png, marca/apple-touch-icon.png, marca/icono-512.png, img/og.jpg
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
RAW = RAIZ / 'ref/raw/fuentes'
ORO, NEGRO, GRANATE, AMARILLO, BLANCO = '#C7BA95', '#100C0F', '#8A4145', '#EDEA8A', '#F3EFE6'


def fuente(nombre, peso):
    f = TTFont(RAW / nombre)
    if 'fvar' in f:
        f = instancer.instantiateVariableFont(f, {'wght': peso})
    return f


CINZEL = fuente('Cinzel.ttf', 400)
NARROW_R = fuente('ArchivoNarrow.ttf', 500)
NARROW_B = fuente('ArchivoNarrow.ttf', 700)


def texto(f, s, x, y, tam, espacio=0.0):
    """Trazado SVG del texto s con la letra f, línea base en y, tamaño tam (em), espaciado extra en em. → (d, ancho)"""
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm; hmtx = f['hmtx']
    k = tam / upm; pen = SVGPathPen(gs); cx = x
    for ch in s:
        g = cmap.get(ord(ch))
        if g is None:
            continue
        tp = TransformPen(pen, (k, 0, 0, -k, cx, y))
        gs[g].draw(tp)
        cx += hmtx[g][0] * k + espacio * tam
    ancho = cx - x - espacio * tam
    return pen.getCommands(), ancho


def ancho(f, s, tam, espacio=0.0):
    return texto(f, s, 0, 0, tam, espacio)[1]


def redondo(d):
    import re
    return re.sub(r'-?\d+\.\d+', lambda m: ('%.2f' % float(m.group())).rstrip('0').rstrip('.'), d)


# ------------------------------------------------------------------ CASA PIPA (vertical, como el rótulo)
# Caja 300 × 380. La casa del rótulo (la fachada con su escalera) simplificada en oro, sobre el primer filete.
def casita(x, y, s):
    """La casa dibujada del rótulo: bloque de dos plantas con tejado a dos aguas, cuatro huecos oscuros y la escalera
    de piedra bajando a la derecha. (x, y) = esquina inferior izquierda; s = escala (ancho base 100)."""
    P = lambda pts: ' '.join('%s%.2f %.2f' % ('M' if i == 0 else 'L', x + px * s, y - py * s) for i, (px, py) in enumerate(pts)) + 'Z'
    cuerpo = P([(0, 0), (0, 52), (8, 60), (40, 70), (62, 66), (62, 0)])
    hastial = P([(62, 0), (62, 66), (74, 48), (74, 30), (100, 30), (100, 22), (74, 6), (74, 0)])
    huecos = ''.join(P([(a, b), (a, b + h), (a + w, b + h), (a + w, b)]) for a, b, w, h in
                     [(10, 34, 7, 14), (26, 34, 7, 14), (44, 36, 7, 14), (10, 8, 7, 14), (26, 6, 7, 16), (44, 8, 7, 14), (66, 36, 4, 12)])
    return cuerpo + hastial + huecos


def rotulo_pipa():
    W, H = 300, 372
    casa = casita(150, 74, 1.0)
    l1 = 'M18 84H282'
    c1, a1 = texto(CINZEL, 'Casa', 0, 0, 108)
    c2, a2 = texto(CINZEL, 'Pipa', 0, 0, 108)
    d1, _ = texto(CINZEL, 'Casa', (W - a1) / 2, 190, 108)
    d2, _ = texto(CINZEL, 'Pipa', (W - a2) / 2, 292, 108)
    l2 = 'M18 312H282'
    ap = ancho(NARROW_R, 'POLA DE SOMIEDO', 22, 0.28)
    d3, _ = texto(NARROW_R, 'POLA DE SOMIEDO', (W - ap) / 2, 350, 22, 0.28)
    return W, H, casa, l1, d1 + d2, l2, d3


W, H, CASA, L1, LETRAS, L2, POLA = rotulo_pipa()
svg_pipa = f'''<svg class="rotulo rotulo--pipa" viewBox="0 0 {W} {H}" role="img" aria-labelledby="rt-pipa" focusable="false">
  <title id="rt-pipa">Casa Pipa · Pola de Somiedo</title>
  <path class="rotulo__casa" fill="currentColor" fill-rule="evenodd" d="{redondo(CASA)}"/>
  <path class="rotulo__filete" d="{L1}{L2}" stroke="var(--rotulo-oro, {ORO})" stroke-width="2.4" fill="none"/>
  <path class="rotulo__letras" fill="var(--rotulo-letra, {BLANCO})" d="{redondo(LETRAS)}"/>
  <path class="rotulo__pueblo" fill="var(--rotulo-letra, {BLANCO})" d="{redondo(POLA)}"/>
</svg>'''
(RAIZ / 'partes/rotulo-pipa.svg').write_text(svg_pipa, encoding='utf-8')
(RAIZ / 'marca/casa-pipa.svg').write_text(svg_pipa.replace('class="rotulo rotulo--pipa"', f'xmlns="http://www.w3.org/2000/svg" style="color:{ORO};background:{NEGRO}"').replace('var(--rotulo-oro, ' + ORO + ')', ORO).replace('var(--rotulo-letra, ' + BLANCO + ')', BLANCO), encoding='utf-8')


# ------------------------------------------------------------------ AL ABLUGO (panel granate, como el rótulo)
def rotulo_ablugo():
    W, H = 300, 300
    # los dos picos: cuñas a línea negra (dos trazos que se afinan), el de la derecha más alto
    # cuñas que se afinan hacia los extremos (como en el rótulo)
    picos = 'M18 128L58 78L62 81L116 146L112 148L60 89L21 130Z M62 92L112 34L116 37L178 122L174 124L114 46L66 95Z'
    a1 = ancho(NARROW_B, 'Al', 84)
    d1, _ = texto(NARROW_B, 'Al', 236 - a1 / 2, 122, 84)
    a2 = ancho(NARROW_B, 'Ablugo', 84)
    d2, _ = texto(NARROW_B, 'Ablugo', (W - a2) / 2 + 14, 234, 84)
    return W, H, picos, d1 + d2


AW, AH, PICOS, ALETRAS = rotulo_ablugo()
svg_ablugo = f'''<svg class="rotulo rotulo--ablugo" viewBox="0 0 {AW} {AH}" role="img" aria-labelledby="rt-ablugo" focusable="false">
  <title id="rt-ablugo">Al Ablugo · Corés</title>
  <rect class="rotulo__panel" width="{AW}" height="{AH}" fill="var(--rotulo-granate, {GRANATE})"/>
  <path class="rotulo__picos" fill="var(--rotulo-picos, #1A1416)" d="{PICOS}"/>
  <path class="rotulo__letras" fill="var(--rotulo-amarillo, {AMARILLO})" d="{redondo(ALETRAS)}"/>
  <path class="rotulo__filete" d="M0 272H300" stroke="var(--rotulo-blanco, {BLANCO})" stroke-width="5"/>
</svg>'''
(RAIZ / 'partes/rotulo-ablugo.svg').write_text(svg_ablugo, encoding='utf-8')
(RAIZ / 'marca/al-ablugo.svg').write_text(svg_ablugo.replace('class="rotulo rotulo--ablugo"', 'xmlns="http://www.w3.org/2000/svg"').replace(f'var(--rotulo-granate, {GRANATE})', GRANATE).replace('var(--rotulo-picos, #1A1416)', '#1A1416').replace(f'var(--rotulo-amarillo, {AMARILLO})', AMARILLO).replace(f'var(--rotulo-blanco, {BLANCO})', BLANCO), encoding='utf-8')

# marca pequeña para la cabecera: la casita sola (el oro la pinta con currentColor)
(RAIZ / 'partes/marca.svg').write_text(f'<svg class="marca__casa" viewBox="0 0 100 74" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="{redondo(casita(0, 72, 1.0))}"/></svg>', encoding='utf-8')

# favicon: la casita en oro sobre negro
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="{NEGRO}"/><path fill="{ORO}" fill-rule="evenodd" d="{redondo(casita(7, 46, 0.5))}"/><path d="M7 51H57" stroke="{ORO}" stroke-width="2.4"/></svg>'
(RAIZ / 'marca/favicon.svg').write_text(fav, encoding='utf-8')


# PNG del favicon y del icono, dibujados con PIL (mismo polígono)
def icono_png(n, ruta):
    k = 4; im = Image.new('RGB', (n * k, n * k), NEGRO); d = ImageDraw.Draw(im)
    s = n * k / 64.0
    import re
    for sub in casita(7, 46, 0.5).split('Z'):
        pts = [(float(a) * s, float(b) * s) for a, b in re.findall(r'[ML](-?[\d.]+) (-?[\d.]+)', sub)]
        if len(pts) >= 3:
            d.polygon(pts, fill=ORO)
    # los huecos (evenodd): se repintan en negro
    for sub in casita(7, 46, 0.5).split('Z')[2:]:
        pts = [(float(a) * s, float(b) * s) for a, b in re.findall(r'[ML](-?[\d.]+) (-?[\d.]+)', sub)]
        if len(pts) >= 3:
            d.polygon(pts, fill=NEGRO)
    d.line([(7 * s, 51 * s), (57 * s, 51 * s)], fill=ORO, width=max(1, round(2.4 * s)))
    im.resize((n, n), Image.LANCZOS).save(ruta)


icono_png(32, RAIZ / 'marca/favicon-32.png')
icono_png(180, RAIZ / 'marca/apple-touch-icon.png')
icono_png(512, RAIZ / 'marca/icono-512.png')

# og:image 1200×630: negro, el rótulo a la izquierda (letra Cinzel de verdad) y la fachada de Casa Pipa a la derecha,
# a menos de su tamaño (nunca ampliada)
og = Image.new('RGB', (1200, 630), NEGRO)
foto = Image.open(RAIZ / 'ref/origen/web/fotos_pagina_web__fotos_pagina_web__Aptos._Casa_Pipa_Pola__Exterior(1).jpg').convert('RGB')
foto = foto.crop((0, 95, 1024, 740)).resize((round(1024 * 540 / 645), 540), Image.LANCZOS)
og.paste(foto, (1200 - foto.size[0] - 45, 45))
d = ImageDraw.Draw(og)
cin = ImageFont.truetype(str(RAW / 'Cinzel.ttf'), 76)
nar = ImageFont.truetype(str(RAW / 'ArchivoNarrow.ttf'), 26)
d.line([(60, 214), (300, 214)], fill=ORO, width=3)
d.text((60, 230), 'Casa', font=cin, fill=BLANCO)
d.text((60, 320), 'Pipa', font=cin, fill=BLANCO)
d.line([(60, 424), (300, 424)], fill=ORO, width=3)
d.text((60, 440), 'POLA DE SOMIEDO · CORÉS', font=nar, fill=ORO)
d.text((60, 520), 'Dos casas en Somiedo', font=nar, fill=BLANCO)
og.save(RAIZ / 'img/og.jpg', 'JPEG', quality=86, optimize=True)
print('→ partes/rotulo-pipa.svg, partes/rotulo-ablugo.svg, partes/marca.svg, marca/*, img/og.jpg')
