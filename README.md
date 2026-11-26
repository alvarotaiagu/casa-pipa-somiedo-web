# Pipa Somiedo · «Arriba cuatro, abajo dos»

Propuesta de web para **Pipa Somiedo**: dos casas de piedra rehabilitadas en el Parque Natural de Somiedo, **Casa Pipa**
(Camino El Gacho s/n, Pola de Somiedo; registro AR0267) y **Al Ablugo** (Camino de la Prida s/n, Corés). En cada una, un
apartamento de cuatro plazas arriba y uno de dos abajo. No la han encargado. Una sola página (`index.html`) más legales
y 404. **En local, sin publicar y sin commits.** `noindex, nofollow` en todas las páginas. Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-PIPA.md` → `data/pipa.json` (lo que no está ahí, «por confirmar» y en
`PENDIENTES.md`). El 3D («De Pola a Corés», `#lugar`) y «A cuánto queda» (`#alrededor`) son del agente Lugar: sus notas,
en [`LUGAR.md`](LUGAR.md).

## El concepto

**«Arriba cuatro, abajo dos»: el negocio entero cabe en dos fachadas.** Las dos casas reales, dibujadas a línea **piedra a
piedra** en el oro de su rótulo sobre su negro. Cada planta es un apartamento: se elige casa y apartamento desde el primer
segundo, tocando la planta.

- **Portada** (`js/portada.js`, `Pipa.portada`): las dos fachadas (`partes/fachada-*.svg`) se **construyen al entrar** (de
  abajo arriba: suelo, piedra de la planta baja, sus huecos, piedra de la alta, sus huecos, tejado, escalera, farol,
  hórreo). Cada planta es un `<button>` con la forma de la planta (`clip-path`); al pasar, enfocar o tocar, **se enciende
  ese apartamento** (luz cálida en sus ventanas y, en Casa Pipa, el farol de la puerta de El Pajar), se dibuja el
  contorno de la planta y sale su **ficha corta** (nombre, plazas, dormitorios, precio, «Ver fechas»). Con el scroll, el
  dibujo **acaba en la foto real**, que entra debajo de los trazos en el mismo sistema de coordenadas. Profundidad: el
  rótulo de cada casa va detrás (las letras de «CASA PIPA», los dos picos de Al Ablugo) y la silueta opaca de la casa lo
  tapa; Casa Pipa delante, Al Ablugo detrás y arriba; con el ratón, rótulo y casa se separan unos píxeles.
- **El pie lo cierra**: las mismas dos fachadas (`<use>` del dibujo de la portada) de noche, con **las cuatro plantas
  encendidas**, y otra vez «Arriba, cuatro. Abajo, dos.».
- Las fichas de «Los cuatro apartamentos» llevan su casa en pequeño con **su planta encendida** (el mismo dibujo).

Lectura de diseño (`design-taste-frontend`): *web de alojamiento premium para quien elige casa y reserva, con el lenguaje
de su rótulo (negro, oro, romanas de inscripción) y el granate de Al Ablugo como acento de esa casa; CSS y JS propios, sin
librerías*. Diales 7 / 6 / 3. **Un solo tema, oscuro**: es el negro de su rótulo (la skill pide claro y oscuro; aquí la
marca manda un solo modo). Formas rectas, radio de 2 px en todo. Sin rayas (— –) en el texto (lo comprueba
`verificar.mjs`).

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Cinzel**: titulares. Son romanas de inscripción, las más parecidas a las «CASA PIPA» tipo Trajan de su rótulo (por
  eso hay serif: sale de su marca; `repeticion.mjs` la cuenta como «serif editorial», que no domina).
- **Hanken Grotesk**: texto.
- **Archivo Narrow**: cifras y rótulos pequeños; es la condensada de «POLA DE SOMIEDO» y de «Al Ablugo».

Las tres tienen €, ñ, tildes, ¡ ¿ y « » (lo comprueba `scripts/fuentes.py`).

### Los rótulos, redibujados en vector (`scripts/rotulos.py`)

Solo existían a ~100 px dentro de `img__cabecera.jpg`. Ahora: `marca/casa-pipa.svg` (la casita del rótulo en oro, dos
filetes, «Casa / Pipa» en Cinzel con mayúscula grande y versalitas, como el original, y «POLA DE SOMIEDO» espaciado) y
`marca/al-ablugo.svg` (panel granate, los dos picos en cuña y «Al / Ablugo» en Archivo Narrow negrita amarilla). Las
letras van en **trazados**. Favicon, icono, `apple-touch-icon` y `img/og.jpg` salen del mismo script.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan, WCAG 2 y APCA)

Medidos en `img__cabecera.jpg` con PIL: negro `#100C0F`, oro `#C7BA95`, granate `#8A4145`, amarillo `#EDEA8A`.

| Uso | Color |
|---|---|
| Fondo / alterno / cajas | `#0F0D0F` · `#141214` · `#1B181A` |
| Texto / secundario / notas | `#F2EEE6` · `#BDB6AA` (9,6:1) · `#A8A196` (7,6:1) |
| Marca (oro del rótulo): trazos, botón principal, foco | `#C7BA95`; como texto `#D6CAA5` (11,9:1) |
| Texto sobre el botón de oro | `#141012` (9,8:1; APCA Lc 66 frente a 41 del blanco) |
| Acento de Al Ablugo (granate): botón, relleno de su planta alta | `#8A4145`; texto blanco encima (7,2:1, Lc 89) |
| Granate como texto | `#EAAFB1` (10,4:1, Lc 67) |
| Luz de las ventanas | `#F6B85A` (degradado `#FFE2A6 → #C9792A`) |
| `#lugar` (oscura) | redefine `--texto`, `--texto-suave`, `--texto-tenue` y `--fondo` (`#08080A`) |

Ningún texto se apaga con opacidad: se apaga con color.

## Las secciones (en el orden del encargo)

1. **Portada** «Arriba cuatro, abajo dos». En el móvil, una casa cada vez: el mando «Casa Pipa · Pola / Al Ablugo · Corés»
   o **arrastrar con el dedo** (`touch-action: pan-y`: el scroll vertical sigue siendo de la página). La casa que no se
   ve es `inert`. Sin movimiento (o en la versión sobria), un botón «Ver las fotos / Ver el dibujo».
2. **Pola o Corés**: las dos casas con su foto de fachada a su tamaño, su rótulo, sus cuatro rasgos con icono y, entre
   ellas, los **22,4 km y 29 min** de `data/lugar-casas.json` (Lugar). Casa Pipa: `Exterior(2)` (con los tejados de Pola
   debajo: «un poco elevada sobre el resto de las casas»). Al Ablugo: su única foto de fachada.
3. **Los cuatro apartamentos**: dos columnas, una por casa, y en cada una «Arriba» encima de «Abajo», como en el edificio.
   Ficha con cifras grandes (plazas, dormitorios, camas, desde), planta y su casa en pequeño con la planta encendida,
   «Ver fechas» (lleva al simulador con ese apartamento) y «Por dentro». Servicios con icono propio y detalle. Debajo,
   **«Por dentro»: galería por estancias** con índice fijo que marca la que se ve (en el móvil, una barra de pestañas
   fija), fotos sin marco y alturas igualadas por fila, a su tamaño como mucho.
4. **De Pola a Corés** (`#lugar`): módulo de Lugar. Respaldo de la Web: las dos casas, los km y minutos y los hitos de la
   carretera de `data/lugar-casas.json`.
5. **A cuánto queda** (`#alrededor`): módulo de Lugar. Respaldo: su tabla (`scripts/alrededor-respaldo.html`, de Lugar);
   si no estuviera, una tabla de la Web con la distancia entre las dos casas.
6. **Somiedo, lo práctico**: lagos de Saliencia (7,6 km circular, +318 m, 3 a 5 h, desde La Farrapona; Turismo
   Asturias), lago del Valle (6 km y 2 h 30 min desde Valle de Lago, pista cerrada a coches; folleto del Parque PR-AS
   15.1), brañas de teito y Veigas (su texto), ver el oso con respeto (miradores de Gúa, del Príncipe en La Peral y de La
   Pola; amanecer y atardecer; primavera; con guía; Turismo Asturias) y las normas del Parque (su texto y las fichas de
   Turismo Asturias). Los km en coche desde cada casa son los de `data/alrededor.json` (Lugar). Cada bloque cita su
   fuente. Naturalimits **no** se cita: es un guía de montaña del País Vasco, no un servicio de Somiedo (ver PENDIENTES).
7. **Del libro de visitas**: las cinco firmas de su web con nombre y fecha, rotuladas como su libro de visitas. Sin nota
   ni recuento.
8. **Ver fechas** (`js/reserva.js`, `Pipa.reserva`): **simulador marcado** («Simulación… días ocupados de ejemplo… no se
   envía ni se guarda nada»). Los cuatro apartamentos, personas, supletoria y cuna, mínimo 2 noches, total con sus
   precios (90 / 130 €, «por confirmar»), lavandería gratis si son más de 5 noches. Al final, **«Preparar la solicitud por
   correo»** (`mailto:pilar@pipasomiedo.es` con apartamento, fechas, noches, personas y precio ya escritos) o llamar al
   fijo o al móvil. Sin campos de datos personales. Condiciones aparte, con lo que falta «por confirmar».
9. **Cómo llegar**: las dos direcciones, dos mapas de Google **solo al pulsar** (sin clave; apuntan a la parcela del
   Catastro que encontró Lugar), teléfonos y correo. Pie con el registro AR0267 (el de Al Ablugo, por confirmar),
   créditos (fotos suyas, Wikimedia Commons con autor y licencia, IGN CC BY 4.0, OSM ODbL) y legales.

Legales (`scripts/legales.mjs`): aviso legal, privacidad, cookies y accesibilidad, con el titular «por confirmar». 404
«Aquí no hay ninguna planta encendida» (Casa Pipa dibujada, a oscuras).

## Las fachadas dibujadas (`scripts/fachadas.py`)

- Coordenadas de la **foto** de cada casa (Casa Pipa 1024×768, recorte `0 92 1024 648`; Al Ablugo 800×600, recorte
  `0 44 800 532`): al final la foto se pone debajo en el mismo sistema y cada piedra cae sobre la suya.
- **Mampostería segmentada de la foto**: piedra = más oscura o más saturada que la junta de alrededor; distancia +
  watershed; Douglas-Peucker + Chaikin. 463 piedras en Casa Pipa y 165 en el zócalo de Al Ablugo, cada una en su sitio.
  Los sillares de la esquina de Casa Pipa, redibujados a soga y tizón.
- **Medido a mano** sobre la foto ampliada con rejilla: ventanas (con parteluces), puertas, dinteles de madera, recercados
  de piedra, alero con su festón de tejas, cumbrera, rellano y escalera de piedra con sus barandillas, farol, bajantes,
  la galería acristalada y el hórreo de Al Ablugo; la planta alta de Al Ablugo, rellena de su granate.
- Cada trazo es un `<path pathLength="1">` con `--d` (cuándo empieza) y `--t` (cuánto tarda); la CSS lo dibuja. Un path
  con muchas piedras se dibuja en orden, así que la planta crece **piedra a piedra** dentro de cada hilada.
- `python -I -X utf8 scripts/fachadas.py --vista <carpeta>` deja una imagen de control (foto | dibujo) hecha con OpenCV,
  sin navegador.

## Datos (cómo se rehace)

```
python -I -X utf8 scripts/fuentes.py    # fuentes/ + css/fuentes.css (Google Fonts, una vez)
node scripts/iconos.mjs                 # Phosphor «light» (MIT) → partes/iconos.html
python -I -X utf8 scripts/fotos.py      # img/fotos/ (WebP y JPG, nunca amplía) + nitidez medida en fotos.json
python -I -X utf8 scripts/rotulos.py    # los dos rótulos en vector, favicons, img/og.jpg
python -I -X utf8 scripts/fachadas.py   # partes/fachada-*.svg + data/fachadas.json
node scripts/legales.mjs                # *.src.html de las legales y el 404
node scripts/paleta.mjs                 # contraste (sale con 1 si algo no llega)
node construir.mjs                      # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                      # Playwright, puerto 8993 (o PUERTO=…), sin capturas, sin pintar WebGL
```

- **Las dos casas y la carretera**: `data/lugar-casas.json` (Lugar; casas situadas sobre el Catastro). Mientras no
  existía, `data/casas-provisional.json` (mismo esquema, 22,1 km de la primera medida). De ahí salen **todos** los km y
  minutos entre las casas: portada, «Pola o Corés», respaldo de `#lugar` y tabla de `#alrededor` (lo comprueba
  `verificar.mjs`: no puede haber dos cifras).
- **Somiedo**: Turismo Asturias (rutas Lagos de Saliencia y Lago del Valle; blog «los mejores lugares para ver osos»),
  folleto del Parque (PR-AS 15.1, `parquenaturalsomiedo.com/rutas-pdf/AS15_1.pdf`) y su propia web. Leídos el 2026-11-26.
- **Fotos**: las suyas de `ref/origen/web/` (de su web) y dos de Wikimedia Commons con licencia comprobada en la API de
  Commons (`scripts/commons.json`): el lago de la Cueva (Saliencia2013, CC BY-SA 3.0) y el lago del Valle (Tanja
  Freibott, CC BY-SA 4.0). **Nitidez medida** (detalle a escala completa frente a la mitad): todas ≥ 0,54; ninguna está
  ampliada. **Ninguna a pantalla completa**: cada `<picture>` lleva `--max:` su ancho real y el dibujo de la portada,
  donde acaba la foto, tampoco pasa del ancho de su foto. No se usan las miniaturas con marco, el escudo, sus mapas ni
  el logo de Naturalimits.

## Módulos y contrato con Lugar

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `#portada[data-modulo="portada"]` (respaldo: el dibujo entero y la lista de apartamentos) | `js/portada.js`, `partes/fachada-*.svg` |
| `lugar` | Lugar | `#lugar [data-modulo="lugar"]` (respaldo: las dos casas, km y hitos) | `js/lugar*.js`, `css/lugar.css`, `img/lugar/` |
| `alrededor` | Lugar | `#alrededor [data-modulo="alrededor"]` (respaldo: su tabla) | `js/alrededor*.js`, `css/alrededor.css` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: escribir o llamar a Pilar) | `js/reserva.js` |

`Pipa.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta la portada al cargar y el
resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero: `Pipa.ahora()` con
`?fecha=` y `?hora=`. Eventos: `pipa:resize` (resizes de verdad, no la barra del móvil) y `pipa:densidad`. La Web no
carga Three.js; `construir.mjs` deja siempre las etiquetas de `css/lugar.css`, `css/alrededor.css`, `js/lugar.js` y
`js/alrededor.js`, aunque aún no existan.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Plantas** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso de
cookies). Sin `?revision` no existe.

- **Plantas** (cargada): la obra al entrar, el paso a la foto con el scroll, las casas en pequeño en cada ficha y las dos
  casas encendidas en el pie.
- **Sobria**: el dibujo solo en la portada (quieto y entero, con «Ver las fotos»), las fichas sin dibujo y el pie sin
  casas; **añade** la tabla «Los cuatro, de un vistazo» (casa, planta, plazas, dormitorios, camas, precio, mascotas).

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 12. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba que las cuatro marcas existen).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos y sin GSAP ni Lenis. **Pieza propia**: las cuatro plantas que se encienden en las fachadas reales.
- **Gesto táctil del hero**: arrastrar con el dedo de una casa a la otra y tocar una planta para encenderla (probado con
  toques reales por CDP, bloque 3).
- **El objeto se completa en el pie**: las dos casas de noche con las cuatro plantas encendidas (medido en píxeles de luz,
  bloque 5).
- **Foco con forma propia**: un **hueco de la fachada** (marco fino con su dintel encima, que sobresale); en las plantas
  de la portada, el foco **dibuja el contorno de la planta**. Contraste del marco 10:1.
- **Menú §5 bis**: rótulos propios redibujados y servidos como trazados SVG.
- **Control de paleta**: no lleva (la paleta es la de sus dos rótulos); a PENDIENTES por si Álvaro lo quiere.

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../casa-pipa-somiedo-web` (2026-11-26): en las últimas diez
webs no domina ninguna pieza. «casa-pipa-somiedo-web usa: serif editorial (Cinzel)» → **Repite 0 de las dominantes (tope
2)**. La serif sale de su rótulo.

## Rendimiento

Medido el 2026-11-26 en `verificar.mjs` (bloque 11: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, 3D vacío):
**LCP 1,40 s** (el titular de la portada) y **dos tareas largas al cargar, de 72 y 77 ms** (montar los dos dibujos, unas
630 piedras, con la CPU estrangulada; en una pasada anterior salieron cuatro, de 71 a 215 ms); 476 KB transferidos. **INP sin medir.** Sin canvas ni WebGL en la
parte de la Web, así que no hay tope de DPR ni bajada de calidad que hacer: la obra es una transición CSS de
`stroke-dashoffset` (unos 3,5 s y se acaba), el paso a la foto es un cálculo por fotograma de scroll (dos variables CSS) y
nada se mueve si no se toca. La foto de la portada se pide a los 2,6 s de cargar, en el ancho justo para la pantalla.
`index.html` pesa 240 KB (las dos fachadas van en línea: 115 KB). El 3D tiene su presupuesto en `LUGAR.md`.

## Verificación

`node verificar.mjs` (2026-11-26, con `js/lugar.js` ya escrito por Lugar pero servido vacío): **178 bien, 0 mal** (salida
en `ref/verificar.log`). Las pasadas anteriores, mientras se escribía, cazaron un fallo de la web (en el escritorio, el pie
de Al Ablugo caía sobre la escalera de Casa Pipa: ahora va encima de su dibujo; y en 360×640 «Ver fechas» quedaba 16 px
por debajo de la pantalla) y varios de la propia prueba (esperas de un fotograma, un toque durante la inercia de un
arrastre). Doce bloques: archivos, textos, fotos y contrato; la portada con ratón y teclado (las cuatro plantas); la portada
a 360×640, 375×667, 390×844, 768×1024 y 1280×800 (solapes, «Ver fechas» a la vista, una casa cada vez en el móvil, mando,
dedo y toques); fotos a su tamaño (1920 y 390); dos casas, apartamentos, galería por estancias y el pie encendido; los
huecos de Lugar; el simulador; cookies, mapas, menú móvil y mando; sin JS, legales y 404; foco, contraste, barra del
móvil y recarga; LCP; y, con movimiento, la obra al entrar y el paso a la foto con la rueda.

Lista de comprobación (`feedback_checklist_web_desde_cero`) que aplica y su prueba: 3 menú móvil (100dvh, con la cabecera
fija), 4 cookies con `:not([hidden])`, 6 hero en las cuatro medidas sin solapes, 7 `con-movimiento` solo sin movimiento
reducido, 8 trazos que se dibujan (muestreados a mitad), 10 la barra del móvil no rehace nada, 12 recargar a media página
entra arriba, 14a el dibujo no pasa de su caja. No aplican: cursor propio, pila sticky, cortina, visor de fotos,
titulares con `clip-path`.

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC). Lo
único que se ha mirado son imágenes de control de los dos dibujos y los dos rótulos, hechas con Python, sin navegador.

1. **La portada en grande (1280 o más)**: que la obra se lea como las casas reales y que la piedra no parezca ruido; que
   Al Ablugo detrás y arriba no estorbe a Casa Pipa; que las letras de «CASA PIPA» y los picos de Al Ablugo detrás den
   profundidad sin ensuciar.
2. **Pasar el ratón por las cuatro plantas**: la luz cálida en las ventanas (¿demasiado amarilla?), el contorno que se
   dibuja y la ficha. Los números de plazas en sus círculos: que no tapen ventanas.
3. **Bajar despacio**: el paso del dibujo a la foto; que la foto encaje con el dibujo (sobre todo Al Ablugo, que es una
   foto de 800 px y oscura).
4. **El móvil**: el mando Pola/Corés, arrastrar con el dedo, tocar plantas; que en 360×640 quepa todo.
5. **Los cuatro apartamentos y «Por dentro»**: las casas pequeñas con su planta encendida; el índice que marca.
6. **El simulador**: elegir fechas, supletoria y cuna, y «Preparar la solicitud por correo».
7. **El pie**: las dos casas de noche encendidas.
8. `?revision` → **Sobria**. Y el **foco** con Tab (el hueco con su dintel; en las plantas, el contorno).

## Decisiones tomadas (y por qué)

- **Las cifras entre casas son las de Lugar (22,4 km, 29 min)**, no las 22,1 / 28 de la primera medida de DATOS.
- **Mapas a la parcela del Catastro** (Lugar): el punto de Turismo Asturias cae 160 m al norte y el de su web para Al
  Ablugo cae en Pola. Las direcciones escritas son las de su web.
- **Al Ablugo arriba = «Apartamento 2», abajo = «Apartamento 1»**, como en su web.
- **Camas de Al Ablugo arriba**: su web dice «dos habitaciones dobles»; en las fotos hay una de matrimonio y dos
  individuales, pero no se da por hecho: «por confirmar».
- **Servicios**: los de la ficha de Casa Pipa en Turismo Asturias; para Al Ablugo, «por confirmar».
- **Supletoria, 15 € por noche**: su web dice «Cama supletoria 15 €» sin más; el simulador la cuenta por noche y lo marca.
- **Libro de visitas**: cinco firmas, la de «usuario00165» sin texto (solo su título); la de Miguel, recortada con […].
- **Naturalimits no se cita**: es un guía de montaña del País Vasco, no un servicio de observación de osos de Somiedo.
- **Sin control de paleta** (la paleta es la de sus rótulos) y **un solo tema oscuro** (el de su marca).
