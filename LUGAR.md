# Lugar · «De Pola a Corés» (3D) y «A cuánto queda» (mapa)

Módulos del agente Lugar (2026-11-26). Ficheros: `js/lugar.js`, `css/lugar.css`, `js/alrededor.js`, `css/alrededor.css`,
`data/lugar-casas.json`, `data/lugar-escena.json`, `data/alrededor.json`, `img/lugar/`, `vendor/three-0.160.0.module.min.js`,
`scripts/lugar-*`, `scripts/alrededor-*` y `ref/raw/lugar-cache/` (caché de descargas, ~250 MB; `ref/` no va al repo).

**El 3D no lo ha visto nadie pintado.** No se prueba con Playwright (reglas del PC): lo tiene que mirar Álvaro en su
Chrome (ver «Qué mirar»). Lo comprobado, en «Pruebas».

## Dónde están las casas

| | Casa Pipa (Pola de Somiedo) | Al Ablugo (Corés) |
|---|---|---|
| Catastro | **3249502QH2734N** («CL PUERTO, DEL 2»: 2 plantas, dos viviendas de 111 m², 1970) | **G00108800QH17F** («LG CORES 88(A)»: 2 plantas, dos viviendas de 53 m², 1910) |
| Centro | 43,092872, −6,257904 | 43,108494, −6,320070 |
| Cota (MDT05) | **717 m** | **861 m** |
| Planta | 13,4 × 9,4 m, lado largo casi norte-sur | 8,7 × 6,9 m, lado largo casi este-oeste |
| Seguridad | **media-alta** | **alta** |

- **Al Ablugo, segura**: la foto de fachada del Catastro de esa parcela es *la misma casa* que la de su web (planta alta
  granate, galería de madera en la esquina, zócalo de piedra, farol, bajante): `ref/raw/lugar-cache/fachadas/G00108800QH17F.jpg`.
  Está en el borde sur de Corés, contra el monte. Su «Camino de la Prida» no existe en el callejero del Catastro (es
  diseminado: «LG CORES 88(A)»). El punto de su web (43,0915 −6,25255) era el centro de un mapa genérico: no vale.
- **Casa Pipa, media-alta (por confirmar con Pilar)**: el GPS de Turismo Asturias (43,0943172 −6,258363) cae **160 m al
  norte, sobre la AS-227**, sin casa debajo (al lado de la parcela rústica «Pajar tras de casa»). Dos pines de portales
  sacados de Booking (Ostrovok 43,093048 −6,257830; Only-apartments 43,092836 −6,257847) caen a 20 m de 3249502, que es
  la única casa de piedra de dos plantas con **dos viviendas** de ese rincón, con una **plazoleta amplia al norte** (su
  «plazoleta privada con aparcamiento»), en lo alto del pueblo; la foto de fachada del Catastro (`fachadas/3249502QH2734N.jpg`)
  enseña piedra rosada, dinteles de madera oscura y balconcillo de hierro, como sus fotos. Se miraron las fotos de fachada
  de ~200 parcelas de Pola: ninguna otra encaja. **El Catastro la llama «Calle del Puerto 2», no «Camino El Gacho»**.
- Las dos cotas salen del MDT05 del IGN en el centro de la planta (la plataforma de cada casa se aplana en el 3D: ver
  «Retoques del relieve»).

## Entre las dos casas (`data/lugar-casas.json`)

Contrato del ENCARGO (`casas.{pipa, ablugo}.{nombre, lat, lon, cota, catastro}`, `entreCasas.{km, minutos, ruta, hitos}`)
más campos de sobra: en cada casa `lugar`, `direccion`, `catastroDireccion`, `seguridad`, `como`, `planta`, `rect`; en
`entreCasas` `kmVuelta`, `minutosVuelta`, `lineaRecta`, `tiempo` (minutos de OSRM a lo largo del camino), `cotaMin`,
`cotaMax`, `subida`, `bajada`; y `fuente`.

- **22,4 km y 29 min** (OSRM, perfil de coche, de puerta a puerta: 22.378 m, 28,9 min; la vuelta, 22,4 km y 29 min). La
  primera medida, desde el nodo del aldea, daba 22,1 km y 28 min: **las cifras buenas son 22,4 y 29**.
- **5,34 km en línea recta** (el «vuelo de pájaro» del 3D y del plano).
- El camino es una V: de Pola (717 m) baja el valle del Somiedo hasta **Aguasmestas (404 m, km 12,9)**, donde se deja la
  AS-227, y sube por el Pigüeña a Corés (861 m). Subida 575 m, bajada 431 m.
- `ruta`: 654 puntos `[lon, lat, cota, km]` (geometría de OSRM de 1.189 puntos, Douglas-Peucker a 1,5 m y puntos
  intermedios para que ningún tramo pase de 100 m); suma 22,350 km frente a 22,378 de OSRM (−0,13 %). Cotas del MDT05
  suavizadas ±25 m.
- `hitos` (12): Casa Pipa 0 · se toma la AS-227 0,28 · **Castro** 5,2 · Río Somiedo 6,5 y 7,3 (lo cruza dos veces) ·
  **La Riera** 8,0 · **Los Llanos** 8,5 · **Aguasmestas** 12,9 · **Santullano** 14,7 · Río de la Peña Alba 16,0 ·
  **Pigüeña** 18,8 · Al Ablugo 22,4. Pueblos: nodos `place` de OSM a menos de 150 m de la carretera, con su `name:es` si
  lo hay (OSM los tiene en asturiano: Castru, Auguasmestas, Santuchanu); cada uno lleva `osm` y `nombreOsm`. San Pedru
  (a 148 m, junto a Los Llanos) se quita por repetido.

## «De Pola a Corés» (3D, `#lugar`)

Un vuelo que avanza con el scroll (escenario `position: sticky` en una pista de 720 vh; 600 en el móvil; sin GSAP ni
secuestro del scroll; «Saltar el vuelo» es lo primero que encuentra el teclado).

| Scroll | Qué se ve |
|---|---|
| 0 – 10 % | **Casa Pipa** desde su plazoleta, delante del hastial de la escalera (a 4 m del suelo); se retira y sube sobre Pola |
| 10 – 80 % | **Sigue la carretera real** del km 0 al 22,4: valle abajo hasta Aguasmestas y arriba por el Pigüeña (cámara 300–475 m sobre el suelo, 480 m por detrás, sin que el monte tape el punto actual) |
| 80 – 90 % | Baja a **Al Ablugo**: plano de cerca desde el camino de delante de la galería (13 m, el primer sitio libre de edificios que encuentra el script), con el hórreo |
| 90 – 100 % | **Las dos casas**: sube por detrás de Corés hasta ~3 km de altura y se abre; las dos casas en el encuadre, la carretera entera en oro y **el vuelo de pájaro** (arco de puntos de oro) con su rótulo «5,3 km a vuelo de pájaro» |

- **La cuenta**: km y **minutos reales de OSRM** a la vez (no proporcionales: salen de la duración de cada tramo), el hito
  y su cota, «Siguiente: …, a 1,5 km». En las casas: «arriba, El Pajar (4); abajo, La Corte (2)» / «arriba, Apto. 2 (4);
  abajo, Apto. 1 (2)». Al final: «22,4 km por carretera, 29 min · 5,3 km a vuelo de pájaro». La **tira** de abajo es el
  perfil en V en pequeño, con los hitos como botones que llevan a su km.
- **Relieve** a escala real: MDT05 remuestreado a 25 m en una caja de 12 × 15 km (50 m en el móvil), a 4 m alrededor de
  cada casa, y MDT25 a 400 m en un anillo de 60 × 63 km. Teselas de 500 m más finas junto a la carretera; dos parches a
  2,5 m (las casas). ~410.000 triángulos en escritorio, ~175.000 en el móvil, ~90 llamadas.
- **Ortofoto PNOA**: base de la caja (z13), 17 bloques de 3 × 3 km a lo largo de la carretera (z16, 1024 px; 512 en el
  móvil) que se piden según se acerca la cámara, y z19 alrededor de cada casa con los tejados borrados (van en 3D).
- **Casa Pipa** sobre su planta del Catastro: toda de piedra rosada y morada, tejado de teja a dos aguas con alero
  revocado, esquinal de sillería; en el hastial del norte la **escalera exterior** (descansillo ante la puerta de arriba y
  13 peldaños revocados en crema con huella de barro que bajan pegados al muro hacia el oeste y pasan la esquina, como en
  sus fotos), barandilla de hierro, la puertilla bajo el descansillo y macetas; en la fachada del este, los dos
  balconcillos de hierro, la ventana ancha de madera y **el farol** en la esquina.
- **Al Ablugo**: zócalo de piedra gris y ocre hasta la planta alta, **planta alta granate** (el `--acento` de Web,
  aclarado para que se vea a la luz), tejado de teja **a cuatro aguas** con alero ancho y cabios a la vista, **la galería**
  (ventanal de madera con cuarterones), la terraza metida con barandilla en la punta del este, puerta, ventanas, farol y
  bajante; **el hórreo** al este (pegollos con muelas, caja de tablas, corredor, teja a cuatro aguas).
- **Alturas, huecos, colores, la escalera y la posición del hórreo, a ojo de sus fotos**; de la planta del Catastro salen
  el largo, el ancho y la orientación. La fachada principal de cada casa (el hastial de la escalera, la galería) se ha
  deducido de la ortofoto (plazoleta al norte en Pola, camino al norte en Corés) y de sus fotos.
- 438 **vecinos** del Catastro (muros claros, tejado a dos aguas con el color de su tejado en la ortofoto).
- **El sol de ahora** (`Pipa.ahora()`, con `?fecha=` y `?hora=`): fórmulas de la NOAA (las de Muniellos, validadas
  contra JPL Horizons), cielo y luz por la altura del sol, luna con su fase, estrellas, **sombra del relieve** calculada en
  el navegador (rejilla de 240 × 300; se rehace por tandas de 9 ms solo cuando cambia el sol) y mapa de sombras normal
  alrededor de la casa que se ve (se pasa de Pola a Corés a mitad de vuelo). **De noche se encienden las ventanas** de
  las dos casas (21 huecos y los faroles; halo dibujado, sin bloom).

### Plan B (en el mismo hueco)

**El plano real del recorrido**: la ortofoto PNOA fundida con el relieve sombreado del MDT05 (`img/lugar/plano.webp`,
1105 × 1403 px a 7,5 m/px; 553 px en el móvil), con la carretera en oro encima (lo andado se rellena), las dos casas, los
pueblos, el vuelo de pájaro en línea de puntos, el norte y una escala de 2 km. Al lado: cuatro cifras (22,4 km · 29 min ·
5,3 km a vuelo de pájaro · 401 m lo más bajo, Aguasmestas), **el perfil en V** con los mojones, la **regla «Recorre la
carretera»** (km, cota, minutos y dónde se está; mueve el cursor del perfil y el del plano) y la lista de hitos (botones).

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 por GPU | el 3D desde el principio; mientras carga, el perfil en V en el mismo hueco |
| Móvil (≤ 820 px o puntero grueso), ahorro de datos, **`?ligera`**, **equipo flojo** (≤ 4 núcleos o ≤ 4 GB) o **WebGL por software** (SwiftShader, llvmpipe) | plan B + botón **«Ver el vuelo en 3D»** (Three.js y las imágenes del 3D no se piden hasta pulsar) |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| Navegador automatizado (Playwright) | plan B siempre; `?lugar=3d` lo fuerza (solo pruebas; no con WebGL de verdad) |
| En 3D | «Saltar el vuelo» y «Ver el plano» |
| Si falla la carga o se pierde el contexto | vuelve solo al plan B |

`estado().motivoPlano` dice por qué arrancó en plano.

## «A cuánto queda» (`#alrededor`)

Un mapa propio en SVG sobre el **relieve sombreado real** (a 100 m para toda la comarca hasta el aeropuerto y
a 25 m para Somiedo; MDT05 en el valle y MDT25 fuera de él; `img/lugar/alrededor-lejos.webp` y `alrededor-cerca.webp`), sin teselas de nadie ni peticiones a
terceros. Mandos:

- **Salgo desde**: Casa Pipa (Pola) / Al Ablugo (Corés). Cambian las cifras, la lista y la carretera dibujada (en oro desde
  Pipa, en rosa granate desde Al Ablugo).
- **Tengo**: «20 minutos» / «Una hora» / «Medio día», cada uno con cuántos sitios entran desde esa casa. Los que no
  entran se apagan en el mapa. Desde Al Ablugo no hay ninguno a menos de 20 min y lo dice.
- **La lista**, del más cercano al más lejano, con minutos, km y una barra de tiempo. Al elegir uno, el mapa **vuela**
  hasta él (se aleja a media travesía si hace falta), la **carretera real se traza** y sale la **ficha**: minutos, km,
  altura del sitio, km en línea recta, carreteras, lo que sube y baja, la cifra desde la otra casa, «Andando» (Centro
  de Recepción y centro de salud, desde Pipa), el enlace «Cómo llegar en Google Maps» y el **perfil de altura**, que se
  recorre con el ratón, el dedo (arrastrando) o las flechas (100 m; Mayús 1 km; Inicio/Fin) y marca el punto en el mapa
  (`role="slider"` con `aria-valuetext`).
- Movimiento reducido: sin vuelo; la carretera sale entera. En el móvil el mapa queda fijo arriba (40 % de la pantalla).
- **Sin JS**: la tabla legible (`scripts/alrededor-respaldo.html`, que `construir.mjs` de Web ya mete en el hueco).

Sitios y cifras (OSRM, 2026-11-26; tiempos teóricos, sin tráfico):

| Sitio | OSM | Desde Casa Pipa | Desde Al Ablugo |
|---|---|---|---|
| Centro de Recepción del Parque (Pola) | way/431476435 «Centro de Interpretación Parque Natural de Somiedo» | 0,4 km · 1 min (a pie 0,3 km · 4 min) | 22,5 km · 29 min |
| Centro de salud de Somiedo (Pola) | way/587379191 | 0,3 km · 1 min (a pie 0,3 km · 3 min) | 22,5 km · 29 min |
| Gúa | node/1018719463 | 3,3 km · 4 min | 23,9 km · 31 min |
| Urria | node/1019071622 «Urría» (la de Somiedo; la Urria de Teverga es otra) | 4,5 km · 7 min | 26,7 km · 36 min |
| Veigas | node/1019327872 | 6,9 km · 10 min | 23,2 km · 31 min |
| Valle de Lago | node/1019268840 «El Vaḷḷe» (`name:es` Valle de Lago) | 8,2 km · 13 min | 30,4 km · 41 min |
| La Peral | node/1018490447 | 11,2 km · 14 min | 31,8 km · 41 min |
| Perlunes | node/1018883483 «Perḷḷunes» | 6,0 km · 18 min | 27,8 km · 46 min |
| Puerto de Somiedo (el pueblo) | node/1017024611 «El Puertu» | 13,7 km · 18 min | 34,3 km · 44 min |
| Belmonte de Miranda | node/2377539449 | 28,7 km · 32 min | 25,3 km · 32 min |
| Teverga (San Martín) | node/957049661 «Samartín» | 29,3 km · 33 min | 35,3 km · 44 min |
| Lagos de Saliencia (salida: aparcamiento del Alto de la Farrapona) | way/360922081 | 21,7 km · 35 min | 38,0 km · 56 min |
| Aeropuerto de Asturias (terminal) | way/321569262 | 71,3 km · 75 min | 67,9 km · 75 min |
| Oviedo | node/493395619 | 77,4 km · 76 min | 73,9 km · 76 min |
| Hospital Carmen y Severo Ochoa (Cangas del Narcea) | way/217491126 | 80,4 km · 92 min | 86,0 km · 95 min |
| Cangas del Narcea | node/1996612913 | 87,9 km · 93 min | 84,4 km · 93 min |

- **Quitado o cambiado**: el **Ecomuseo** no está en OpenStreetMap (su texto lo pone en Pola; el Ecomuseo de Somiedo suele
  citarse en Veigas): no se ha puesto como sitio propio; la ficha de Veigas solo dice «aldea de cabanas de teito» (su
  texto). El hospital no se rotula como «el más cercano»: por tiempo, Oviedo (HUCA) podría quedar a menos; el centro de
  salud de Pola sí es lo más cercano. **OSRM manda al hospital de Cangas por León** (puertos de Somiedo y Leitariegos:
  LE-495, LE-491, CL-626…), 80 km; a Cangas villa, por la AS-15 (88 km): en invierno los puertos pueden cerrarse.
- Nombres: el castellano (`name:es` de OSM) cuando lo hay; la web es solo en castellano.

## Para Web

1. **Cargar**: `css/lugar.css` y `css/alrededor.css` en el `<head>`; `js/lugar.js` y `js/alrededor.js` con `defer`,
   después de `js/ahora.js` (ya está). **Three.js no lo cargas tú**: `lugar.js` lo pide con `import()` a
   `vendor/three-0.160.0.module.min.js` (copia propia de Three.js r160, MIT, 655 KB) solo cuando hace falta.
2. **Montar**: `Pipa.lugar.montar(el, op)` → `{ destruir(), estado(), ver3d(), verPlano(), irA(km) }`;
   `Pipa.alrededor.montar(el, op)` → `{ listo, destruir(), elegir(id), origen('pipa'|'ablugo'), filtro('veinte'|'hora'|'dia'), estado() }`.
   `irA(km)` lleva el vuelo (o la regla del plano) a ese km: sirve si quieres enlazar desde «Dos casas».
3. **Clases raíz**: `.lugar-mod` (prefijo `lugar__`) y `.alr-mod` (prefijo `alr__`). No chocan con tus `.lugar`,
   `.lugar__cab`, `.lugar__respaldo` ni `.tramo…`. `.alr-tabla` la estilamos los dos (la tuya manda en la página; la mía
   es de respaldo con tus variables).
4. **A sangre**: el div de `#lugar` ocupa todo el ancho (ya está fuera de `.env`); el plan B y las fuentes se alinean
   solos con `max-width: var(--ancho)` y `padding-inline: var(--gutter)`. El de `#alrededor` va dentro de tu `.env`: bien.
5. **Sticky**: el escenario del 3D se pega bajo `var(--cabecera)`. Ningún antepasado de `[data-modulo="lugar"]` puede
   llevar `overflow` (salvo el `overflow-x: clip` de `html` y `body`) ni `transform`/`filter`. El plano del plan B y el mapa
   de «A cuánto queda» también son sticky.
6. **Variables que leen** (solo las leen): `--fondo`, `--superficie`, `--superficie-2`, `--texto`, `--texto-suave`,
   `--marca`, `--marca-texto`, `--sobre-marca`, `--acento`, `--acento-texto`, `--linea`, `--letra-titular`,
   `--letra-texto`, `--letra-cifras`, `--cabecera`, `--gutter`, `--ancho`, `--radio`. `--lugar-trazo` (opcional) cambia
   solo el color de la carretera. Dentro del escenario del 3D el texto va claro sobre velos propios.
7. **Cifras**: 22,4 km y 29 min salen de `data/lugar-casas.json` (tu `construir.mjs` ya lo lee); ya puedes quitar
   `data/casas-provisional.json`. Si en algún texto pones «unos 28 minutos» o «22 km», que sea 29 y 22,4.
8. **Datos que te sirven y no he comprobado del todo**: el registro de Al Ablugo sería **AR-0840-AS** (casasrurales.net,
   visto en un buscador; por confirmar). La dirección del Catastro de Casa Pipa es «Calle del Puerto 2».
9. **Privacidad**: ningún módulo pide nada fuera de la web (el enlace a Google Maps solo se abre si se pulsa). Créditos a
   la vista en el pie de cada módulo: IGN (CC BY 4.0), OpenStreetMap (ODbL), OSRM, Catastro. Conviene repetirlos en el
   aviso legal.
10. **Caché**: los `fetch` de los dos módulos llevan la misma `?v=` que `versionar.mjs` ponga a su `<script>`.
11. **Peso**: nada entra en el LCP. Plan B del 3D: 381 KB (271 en el móvil). 3D escritorio: 5,4 MB a lo largo de todo el
    vuelo (~1,9 MB antes de enseñarse, más el bloque de ortofoto de Pola); 3D móvil al pulsar: 2,4 MB. «A cuánto queda»: 155 KB de datos + 257 KB de relieve.
    `lugar.js` 107 KB y `alrededor.js` 26 KB sin minificar.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-casas.py      # Catastro, OSRM, OSM y MDT → data/lugar-casas.json
python -I -X utf8 scripts/lugar-datos.py      # alturas, ortofotos, vecinos, vuelo, plano del plan B → img/lugar/, data/lugar-escena.json
                                              #   (con una carpeta de argumento, deja ahí dos imágenes de comprobación de las casas)
python -I -X utf8 scripts/alrededor-datos.py  # sitios (OSM), OSRM desde las dos casas, perfiles, relieve → data/alrededor.json,
                                              #   img/lugar/alrededor-*.webp, scripts/alrededor-respaldo.html
node scripts/lugar-prueba.mjs                 # pruebas del 3D (sin pintar WebGL); --sin-navegador: solo Node
node scripts/alrededor-prueba.mjs             # pruebas de «A cuánto queda»; --sin-navegador: solo Node
```

`scripts/lugar-comun.py` es el utillaje (sale del de Muniellos). User-Agent genérico `datos-mapa-script/1.0 (uso
puntual)`, sin datos personales. Todo lo descargado queda en `ref/raw/lugar-cache/` (respuestas de OSRM en `osrm/`,
fichas del Catastro en `dnprc/`, fotos de fachada en `fachadas/`); si está, no se vuelve a pedir: para rehacer una cifra
hay que borrar su fichero. Coordenadas locales en metros desde el centro de Casa Pipa: x al este, z al sur, y = cota.
Alturas en PNG RGB: `(R·256 + G) / 10 − 100` m.

| Fuente | Servicio | Licencia | Uso |
|---|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | CC BY 4.0 | cotas, relieve, perfiles, plano |
| PNOA IGN | WMTS `www.ign.es/wmts/pnoa-ma` | CC BY 4.0 | suelo del 3D, plano del plan B |
| Catastro | INSPIRE `wfsBU`, `Consulta_RCCOOR_Distancia`, `Consulta_DNPRC`, fotos de fachada | © DG del Catastro | situar las casas, sus plantas y los vecinos |
| OpenStreetMap | API 0.6 (`map`, elementos sueltos) y Overpass (búsqueda de sitios) | ODbL | pueblos, ríos, sitios |
| OSRM / routing.openstreetmap.de | `router.project-osrm.org` (coche), `routed-foot` (a pie) | datos ODbL | km, minutos y trazados |

### Retoques del relieve

El MDT05 no ve las plataformas de las casas: en la caja de detalle de cada una se aplana un rectángulo a la cota del
suelo de la casa (Casa Pipa: la casa y 15 m de plazoleta al norte, cambia como mucho 2,8 m en 58 celdas de 4 m; Al
Ablugo: la casa, el camino y el hórreo, 3,3 m en 42 celdas), con 5 m de transición. Es el único retoque.

## Trampas

- **El punto de Turismo Asturias de Casa Pipa no es la casa** (cae en la carretera, 160 m al norte). Y el de su web para
  Al Ablugo es el centro de un mapa viejo de Google (con «hnear» en Gijón).
- **Las fotos de fachada del Catastro** (`OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral=…`) son lo que
  resolvió las dos casas; algunas vienen vacías o truncadas (Pillow con `LOAD_TRUNCATED_IMAGES`).
- **OSM tiene los nombres en asturiano** (Castru, Auguasmestas, Santuchanu, El Vaḷḷe, Perḷḷunes): usar `name:es`.
  Hay dos Urria (la de Teverga, node/695155449, y la de Somiedo, «Urría», node/1019071622) y muchos «Veigas»
  (`place=locality`): se ha elegido el `place=hamlet` de Somiedo.
- **OSRM a veces va por León** (hospital de Cangas por los puertos). Es su cálculo; los puertos pueden cerrarse.
- En «A cuánto queda» la carretera se dibuja con `pathLength="1"` y `stroke-dasharray`: por eso su grosor va en metros
  (lo recalcula el JS en cada vista) y **no** con `vector-effect: non-scaling-stroke`, que rompe el trazo animado.
- El hastial de la escalera de Casa Pipa y la galería de Al Ablugo se colocan con `frente`/`este` en
  `data/lugar-escena.json` (calculados en `lugar-datos.py` desde la orientación de la planta). Si la casa sale al revés,
  se corrige ahí (ver «Qué mirar»).

## Pruebas (última pasada, 2026-11-26)

- `node scripts/lugar-prueba.mjs`: **92 bien, 0 mal**. Node: sol en Pola (solsticios a mediodía 70,35° y 23,51°),
  frases del cielo, interpolación, hitos, tramos, minutos de OSRM a lo largo del camino, sombra del relieve con un muro;
  datos: contrato de `lugar-casas.json`, los dos números del Catastro, km crecientes, suma contra OSRM (−0,13 %), hitos con
  su fuente, cotas, vuelo, `img/lugar` sin ficheros de más, pesos. Navegador **sin WebGL** (1280×800 y 390×844): plan B
  con el plano, el perfil en V, las cifras, la regla (km 13 «en Aguasmestas»; km 17 «pasado Río de la Peña Alba, a 1,8 km
  de Pigüeña»), la lista, el cielo de `?fecha&hora`, créditos, sin scroll horizontal, `destruir()`, y las cotas de las dos
  casas leídas de los PNG que usa el 3D. Escena con Three.js real y un **renderizador falso que no pinta**: monta sin
  NaN (~409.000 triángulos, 91 llamadas; 163 piezas en Casa Pipa, 137 en Al Ablugo, 21 ventanas que se encienden, 438
  vecinos), Casa Pipa en el encuadre al empezar, km/minutos/hito/rótulos en seis puntos del camino, Al Ablugo de cerca
  en el encuadre, al final las dos casas en el encuadre con el vuelo de pájaro, la luz (21-jun mediodía 100 % al sol;
  21-dic 16:40, 28 %; de noche la luna y las ventanas encendidas), «Saltar el vuelo» con teclado, fuera de pantalla no
  pinta, «Ver el plano» (foco en el botón del 3D), `destruir()`, `?ligera` (plano sin pedir nada del 3D) y el móvil (plan
  B con botón; al pulsar, relieve a 50 m y ortofotos pequeñas). Three.js real contra **un contexto WebGL de pega**: 13
  programas, 24 shaders, sin avisos; el texto final de los shaders queda en `ref/raw/lugar-cache/shaders/`.
- `node scripts/alrededor-prueba.mjs`: **40 bien, 0 mal**. Las 32 cifras = las respuestas de OSRM guardadas; perfiles;
  tabla de respaldo = JSON; en el navegador a 1280×800 y 390×844 los 16 sitios desde las dos casas (ficha, carretera
  trazada, destino en el encuadre, `aria-pressed`), cambiar de casa, los filtros (y el aviso de «ninguno»), el perfil con
  teclado y dedo y su punto en el mapa, Enter en la lista, sin peticiones a terceros, sin scroll horizontal, `destruir()`;
  con movimiento, el vuelo del mapa y el trazo; sin JS, la tabla.

**No comprobado**: nada se ha pintado con WebGL. Los shaders están revisados como texto pero **no compilados**; ni las
casas vistas, ni las sombras, ni los colores, ni los fps. El mapa de «A cuánto queda» tampoco lo ha visto nadie (solo
las pruebas), ni ninguno de los dos módulos dentro de la página de Web.

## Rendimiento

Sin `transmission`, sin `RectAreaLight`, sin bloom (halos dibujados), colores en sRGB (`'#hex'`), sin `ShaderMaterial`
propio (solo unas líneas en el Lambert de Three.js para la sombra del relieve y la ortofoto de detalle), DPR ≤ 1,5 (1,25
en el móvil) con bajada automática (DPR 1; luego sin sombras y DPR 0,8 si los fotogramas pasan de 30 ms), mapa de
sombras solo junto a la casa que se ve y recalculado solo cuando cambia el sol, se pinta solo cuando algo cambia y nada
fuera de pantalla. Con WebGL por software (SwiftShader) o un equipo de ≤ 4 núcleos/≤ 4 GB arranca en el plano.

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8994`) y abrir **`http://localhost:8994/scripts/lugar-prueba.html?fps`**
(los dos módulos sueltos) o la página de Web.

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`: fps, calidad, DPR, triángulos, bloques y el sol.
2. **Casa Pipa** (primer 10 % del scroll): el hastial con la escalera exterior de frente, la plazoleta delante, piedra
   rosada, teja. Si la escalera sale en el lado equivocado o flotando, decirlo con una captura (está puesta a ojo).
3. **El vuelo**: que siga la carretera sin marear ni meterse en el monte; la cinta en oro, apoyada; los rótulos en su sitio.
4. **Al Ablugo** (80–90 %): la planta alta granate, la galería mirando a la cámara, el hórreo a la izquierda o detrás.
5. **El final**: las dos casas y el arco de puntos de oro «5,3 km a vuelo de pájaro»; en vertical (móvil) puede que
   Al Ablugo quede al borde.
6. **La luz**: `?fecha=2026-12-21&hora=16:40` (valle en sombra), `?hora=13:00`, `?hora=22:30` (ventanas encendidas).
7. **Móvil real**: el plano, el botón «Ver el vuelo en 3D», que el scroll no se trabe; y «A cuánto queda» con el dedo.
8. **`?ligera`**: arranca en el plano con el botón.

## Pendiente

- Que Álvaro vea los dos módulos pintados (nadie los ha visto).
- **Confirmar con Pilar que Casa Pipa es la de la Calle del Puerto 2** (catastro 3249502QH2734N) y por qué lado sube la
  escalera; y el registro de Al Ablugo (¿AR-0840-AS?).
- La posición del hórreo de Al Ablugo y todos los huecos de las dos casas van a ojo.
- El Ecomuseo: si se quiere como sitio, hace falta saber dónde está (no está en OSM).
