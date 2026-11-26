/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de Muniellos y Alba).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: el de ref/DATOS-PIPA.md (data/pipa.json); lo que falta, «por confirmar». Solo castellano; noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/pipa.json'), 'utf8'));
const T = D.titular, C = D.contacto, CA = D.casas;
const TEL = `<a href="tel:${C.fijo.tel}">${C.fijo.texto}</a> o <a href="tel:${C.movil.tel}">${C.movil.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const PC = '<span class="por-confirmar">por confirmar</span>';

const TITULAR = `<dl>
  <dt>Titular</dt><dd>Pilar, apellidos ${PC}</dd>
  <dt>NIF</dt><dd>${PC}</dd>
  <dt>Domicilio</dt><dd>${PC}</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre} (Casa Pipa y Al Ablugo)</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>Casa Pipa: ${CA.pipa.registro} (Apartamento Rural, Registro de Actividades Turísticas del Principado de Asturias). Al Ablugo: ${PC}</dd>
</dl>
<p class="aviso">PENDIENTE: completar el titular (nombre, NIF y domicilio) y revisar estos textos con Pilar antes de publicar. Esta web es una propuesta que nadie ha encargado todavía.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}: Casa Pipa (${CA.pipa.calle}, ${CA.pipa.cp} Pola de Somiedo) y Al Ablugo (${CA.ablugo.calle}, ${CA.ablugo.cp} Corés), dos casas con dos apartamentos rurales cada una en el Parque Natural de Somiedo (Asturias). Los precios son los que publica la casa, con IVA, y se confirman en cada reserva.</p>
<p>El calendario de «Ver fechas» es una <b>simulación</b>: los días ocupados que enseña son de ejemplo, porque la casa no tiene motor de reservas. No reserva nada ni envía datos: prepara un correo o una llamada con las fechas elegidas. La reserva existe cuando la casa la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web y de la casa. Los rótulos de Casa Pipa y de Al Ablugo están redibujados a partir de los de su web y son de sus titulares. Las fotos de las casas, de los apartamentos y de Somiedo son las que la casa publica en su web; los dibujos de las fachadas están hechos sobre ellas.</p>
<p class="aviso">PENDIENTE: confirmar con la casa el uso de sus fotos y de los rótulos redibujados, y pedirle las fotos originales.</p>
<p>Las fotos de los lagos son de Wikimedia Commons, cada una con su autor y su licencia libre (Creative Commons), citados en el pie de la página principal.</p>
<p>El relieve, las alturas y la foto aérea salen del Instituto Geográfico Nacional: «© Instituto Geográfico Nacional», CC BY 4.0. Las carreteras, los sitios y las rutas son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. Las rutas y consejos de Somiedo citan su fuente (Turismo Asturias y el folleto del Parque Natural).</p>
<p>Las letras Cinzel, Hanken Grotesk y Archivo Narrow se usan con su licencia libre (SIL Open Font License) y van alojadas en esta misma web. Los iconos son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otras webs (los mapas de Google, Turismo Asturias, Wikimedia Commons) llevan a servicios de terceros con sus propias condiciones. Las rutas de montaña y los tiempos por carretera son orientativos: comprueba el estado de la ruta y el tiempo antes de salir.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos o al llamarnos: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El simulador de la web</h2>
<p>El calendario de «Ver fechas» no guarda ni envía nada y no pide datos personales: funciona en tu navegador. El botón «Preparar la solicitud por correo» abre tu programa de correo con las fechas ya escritas; lo envías tú, si quieres.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>pipa-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>pipa-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: los dos mapas de «Cómo llegar» solo se cargan si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies.</li>
  <li><b>Correo y teléfono</b>: los botones abren tu programa de correo o la llamada; no se carga nada de fuera.</li>
</ul>
<h2>Las letras, los dibujos y el 3D</h2>
<p>Las letras, las fachadas dibujadas, el calendario y los mapas propios se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>
<p class="aviso">PENDIENTE: si la escena en 3D de «De Pola a Corés» o «A cuánto queda» piden datos a otro servicio, añadirlo aquí. Ver LUGAR.md.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">PENDIENTE: completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos, cada planta de la portada es un botón con su nombre, el calendario se recorre con las flechas y las animaciones se quitan si tu sistema pide reducir el movimiento. Las fachadas dibujadas y el 3D son un apoyo: la información está también en el texto y en tablas.</p>
<h2>Contenido de terceros</h2>
<p>Los mapas de Google no dependen de esta web: su accesibilidad es la de su servicio.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · Pipa Somiedo</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="Pipa Somiedo, a la portada"><!--parte:partes/marca.svg--><span>Pipa Somiedo</span></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la web</a>
  </div>
</header>
<main class="legal" id="contenido">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo.trim()}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a><a href="privacidad.html">Privacidad</a><a href="cookies.html">Cookies</a><a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(nombre + '.src.html');
}

// 404: las dos casas a oscuras (sin luz en ninguna planta)
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada').replace('<title>Página no encontrada · Pipa Somiedo</title>', '<title>Página no encontrada · Pipa Somiedo</title>')}
<body class="no-hay">
  <main class="no">
    <div class="no__casas" aria-hidden="true">
<!--parte:partes/fachada-pipa.svg-->
    </div>
    <h1>Aquí no hay ninguna planta encendida</h1>
    <p>La página que buscas no existe o ha cambiado de sitio. Las dos casas siguen en Somiedo: Casa Pipa en Pola y Al Ablugo en Corés.</p>
    <p class="no__acc"><a class="btn btn--marca" href="./#reservar">Ver fechas</a><a class="btn btn--linea" href="./">Volver a la portada</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
