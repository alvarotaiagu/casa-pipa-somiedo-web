/* Genera las páginas a partir de sus fuentes *.src.html (molde: ../camin-de-muniellos-web/construir.mjs):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/pipa.json (de ref/DATOS-PIPA.md).
   3. Las dos casas y la carretera entre ellas: data/lugar-casas.json (agente Lugar); mientras no exista,
      data/casas-provisional.json (mismo esquema). De ahí salen los km y minutos de la portada, de «Dos casas», del
      respaldo de #lugar y de #alrededor: no puede haber dos cifras.
   4. Las fachadas dibujadas: partes/fachada-*.svg y data/fachadas.json (scripts/fachadas.py).
   5. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json (nunca se amplía:
      style="--max:<ancho real>px").
   6. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar (css/lugar.css,
      css/alrededor.css, js/lugar.js, js/alrededor.js): se dejan siempre, para que en cuanto existan se carguen.
   7. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/pipa.json');
const FX = leerJson('data/fachadas.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const COMMONS = leerJson('scripts/commons.json');
const LUGAR = leerSi('data/lugar-casas.json');
const ALR = leerSi('data/alrededor.json');               // «A cuánto queda» (Lugar): las mismas cifras en «Somiedo, lo práctico»
const CASAS = LUGAR || leerJson('data/casas-provisional.json');
if (!LUGAR) console.warn('  (aún no está data/lugar-casas.json, de Lugar: se usa data/casas-provisional.json)');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true" focusable="false"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const kmTxt = (v) => num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '');
const E = CASAS.entreCasas;
const KM = kmTxt(E.km), MIN = String(Math.round(E.minutos));
const C = D.contacto;
const TEL1 = `<a class="cifra" href="tel:${C.fijo.tel}">${C.fijo.texto}</a>`;
const TEL2 = `<a class="cifra" href="tel:${C.movil.tel}">${C.movil.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const APTO = Object.fromEntries(D.apartamentos.map((a) => [a.id, a]));
const CASA = D.casas;
const PLANTA = { alta: 'Arriba', baja: 'Abajo' };
const PLANTA_L = { alta: 'planta alta', baja: 'planta baja' };

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const hasta = +((/\bdata-hasta="(\d+)"/.exec(atrs) || [, 0])[1]) || Infinity;
  const anchos = f.anchos.filter((w) => w <= hasta);
  const set = (ext) => anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, '100vw'])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '').replace(/\s*data-hasta="\d+"/, '');
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  return `<picture data-foto="${nombre}" style="--max:${f.ancho}px"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}

/* ---------- rótulos (en trazados) ---------- */
function rotulo(casa, decorativo) {
  let s = leer(`partes/rotulo-${casa}.svg`).trim();
  if (decorativo) s = s.replace(/ role="img" aria-labelledby="[^"]+"/, ' aria-hidden="true"').replace(/<title[^>]*>.*?<\/title>\s*/, '');
  return s;
}

/* ---------- 1. portada: la ficha y el escenario de las dos casas ---------- */
const cifrasApto = (a, cls) => `<dl class="${cls}">
              <div><dt>Plazas</dt><dd class="cifra">${a.plazas}</dd></div>
              <div><dt>${a.dormitorios === 1 ? 'Dormitorio' : 'Dormitorios'}</dt><dd class="cifra">${a.dormitorios}</dd></div>
              <div><dt>Desde</dt><dd><span class="cifra">${a.precio}</span> €<small> la noche</small></dd></div>
            </dl>`;
function ficha() {
  const una = (a) => `          <div class="ficha__apto" data-apto="${a.id}" hidden>
            <p class="ficha__donde"><span class="ficha__casa ficha__casa--${a.casa}">${esc(CASA[a.casa].nombre)}</span> · ${PLANTA[a.planta]}, ${PLANTA_L[a.planta]}</p>
            <p class="ficha__nombre">${esc(a.nombre)}</p>
            ${cifrasApto(a, 'ficha__cifras')}
            <p class="ficha__acc"><a class="btn ${a.casa === 'ablugo' ? 'btn--acento' : 'btn--marca'}" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> de ${esc(a.nombreLargo)}</span></a><a class="enlace" href="#apto-${a.id}">Cómo es<span class="vh"> ${esc(a.nombreLargo)}</span> ${ico('flecha', 18)}</a></p>
          </div>`;
  return `        <div class="ficha" id="ficha" aria-live="polite">
          <div class="ficha__guia" data-apto="">
            <p class="ficha__pista">Pasa por una planta o tócala: se enciende su apartamento.</p>
            <ul class="ficha__lista">
${D.apartamentos.map((a) => `              <li><a href="#apto-${a.id}"><b>${esc(a.nombreLargo)}</b> ${PLANTA[a.planta].toLowerCase()}, <span class="cifra">${a.plazas}</span> plazas</a></li>`).join('\n')}
            </ul>
            <p class="ficha__acc"><a class="btn btn--marca" href="#reservar">Ver fechas</a></p>
          </div>
${D.apartamentos.map(una).join('\n')}
        </div>`;
}
const centroide = (pol) => { const xs = pol.map((p) => p[0]), ys = pol.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
function lienzo(casa) {
  const fx = FX[casa], vb = fx.viewBox;
  const svg = leer(`partes/fachada-${casa}.svg`).trim();
  const botones = fx.plantas.map((p) => {
    const a = APTO[p.apto];
    const clip = 'polygon(' + p.poligono.map(([x, y]) => `${x}% ${y}%`).join(', ') + ')';
    const [cx, cy] = p.marca || centroide(p.poligono);
    return `            <button class="planta-btn" type="button" data-apto="${a.id}" style="clip-path:${clip}" aria-describedby="ficha" aria-label="${esc(`${a.nombreLargo}: ${PLANTA_L[a.planta]} de ${CASA[a.casa].nombre}, ${a.plazas} plazas, desde ${a.precio} € la noche`)}"><span class="planta-btn__n cifra" style="left:${cx}%;top:${cy}%" aria-hidden="true">${a.plazas}</span></button>`;
  }).join('\n');
  return `          <div class="lienzo lienzo--${casa}" style="--vb-w:${vb[2]};--vb-h:${vb[3]};--max:${fx.fotoAncho}px" data-casa="${casa}">
            ${svg}
${botones}
          </div>`;
}
function escenario() {
  const casaEsc = (casa, i) => `        <div class="casa-esc casa-esc--${casa}" data-casa="${casa}" id="esc-${casa}" role="group" aria-label="${esc(CASA[casa].nombre)}, en ${esc(CASA[casa].pueblo)}">
          <div class="casa-esc__rotulo" aria-hidden="true">${rotulo(casa, true)}</div>
${lienzo(casa)}
          <p class="casa-esc__pie"><b>${esc(CASA[casa].nombre)}</b> <span>${esc(CASA[casa].pueblo)}${casa === 'ablugo' ? `, a <span class="cifra">${KM} km</span>` : ''}</span><span class="casa-esc__fase"><span class="casa-esc__fase-dibujo">Dibujo sobre su foto</span><span class="casa-esc__fase-foto">La foto</span></span></p>
        </div>`;
  return `        <div class="portada__casas" id="casas-esc">
          <div class="cambio" role="group" aria-label="Elige casa">
            <button type="button" data-ir="pipa" aria-pressed="true"><b>Casa Pipa</b><span>Pola</span></button>
            <button type="button" data-ir="ablugo" aria-pressed="false"><b>Al Ablugo</b><span>Corés</span></button>
          </div>
          <div class="portada__pista" id="pista">
${['pipa', 'ablugo'].map(casaEsc).join('\n')}
          </div>
          <p class="portada__vista"><button type="button" class="vista-btn" id="vista-btn" aria-pressed="false" hidden>${ico('vista', 18)}<span>Ver las fotos</span></button></p>
        </div>`;
}

/* ---------- 2. dos casas, dos Somiedos ---------- */
function casas() {
  const una = (k, foto, alt, pie) => {
    const c = CASA[k];
    const aptos = D.apartamentos.filter((a) => a.casa === k);
    return `        <article class="dos__casa dos__casa--${k}" id="casa-${k}" aria-labelledby="t-casa-${k}">
          <figure class="dos__foto"><img data-foto="${foto}" alt="${esc(alt)}" sizes="(max-width: 899px) 92vw, 44vw"><figcaption>${esc(pie)}</figcaption></figure>
          <div class="dos__texto">
            <div class="dos__rotulo">${rotulo(k, true)}</div>
            <h3 class="dos__tit" id="t-casa-${k}">${esc(c.nombre)}<span>, en ${esc(c.pueblo)}</span></h3>
            <p class="dos__lema">${esc(c.texto)}</p>
            <ul class="dos__rasgos">
${c.rasgos.map((r) => `              <li>${ico(r.icono, 26)}<span><b>${esc(r.nombre)}</b><small>${esc(r.detalle)}</small></span></li>`).join('\n')}
            </ul>
            <p class="dos__aptos">${aptos.map((a) => `<a href="#apto-${a.id}"><span>${PLANTA[a.planta]}</span> ${esc(a.nombre)}<small class="cifra">${a.plazas} plazas</small></a>`).join('')}</p>
            <p class="dos__dir">${esc(c.calle)}, <span class="cifra">${c.cp}</span> ${esc(c.pueblo)}</p>
          </div>
        </article>`;
  };
  return `      <div class="dos">
${una('pipa', 'pipa-pueblo', 'Casa Pipa desde el camino: dos plantas de piedra, la escalera exterior con barandilla de hierro y, detrás, los tejados de Pola y la peña', 'Casa Pipa, en lo alto de Pola, con los tejados del pueblo debajo.')}
        <p class="dos__entre"><span class="dos__entre-km"><span class="cifra">${KM}</span> km</span><span class="dos__entre-min">unos <span class="cifra">${MIN}</span> min en coche</span><span class="dos__entre-txt">de una casa a la otra</span></p>
${una('ablugo', 'fachada-ablugo', 'Al Ablugo: planta baja de piedra y planta alta pintada de granate, con la galería acristalada; a la izquierda, el hórreo de madera', 'Al Ablugo, en Corés, con el hórreo al lado.')}
      </div>`;
}

/* ---------- 3. los cuatro apartamentos ---------- */
function apartamentos() {
  const fx = (casa) => FX[casa].viewBox.join(' ');
  const uno = (a) => `          <article class="apto apto--${a.planta}" id="apto-${a.id}" aria-labelledby="t-apto-${a.id}">
            <div class="apto__plano" aria-hidden="true"><svg viewBox="${fx(a.casa)}" focusable="false"><use href="#dib-${a.casa}" style="--l-${a.id}:1;--trazos:.55"/></svg></div>
            <div class="apto__cuerpo">
              <p class="apto__planta">${ico(a.planta === 'alta' ? 'arriba' : 'abajo', 18)}${PLANTA[a.planta]}, ${PLANTA_L[a.planta]}</p>
              <h4 class="apto__nombre" id="t-apto-${a.id}">${esc(a.nombre)}${a.casa === 'ablugo' ? '<span class="vh"> de Al Ablugo</span>' : ''}</h4>
              <dl class="apto__cifras">
                <div>${ico('personas', 22)}<dt>Plazas</dt><dd class="cifra">${a.plazas}</dd></div>
                <div>${ico('puerta', 22)}<dt>${a.dormitorios === 1 ? 'Dormitorio' : 'Dormitorios'}</dt><dd class="cifra">${a.dormitorios}</dd></div>
                <div>${ico('cama', 22)}<dt>Camas</dt><dd class="cifra">${a.camasN ?? '¿?'}</dd></div>
                <div>${ico('euro', 22)}<dt>Desde</dt><dd><span class="cifra">${a.precio}</span><small> € la noche</small></dd></div>
              </dl>
              <p class="apto__texto">${esc(a.texto)}</p>
              <p class="apto__camas"><b>Camas:</b> ${a.camasN == null ? `<span class="por-confirmar">${esc(a.camas)}</span>` : esc(a.camas)}.</p>
              <p class="apto__acc"><a class="btn ${a.casa === 'ablugo' ? 'btn--acento' : 'btn--marca'}" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> de ${esc(a.nombreLargo)}</span></a><a class="enlace" href="#e-${a.id}-0">Por dentro<span class="vh">: ${esc(a.nombreLargo)}</span> ${ico('flecha', 18)}</a></p>
            </div>
          </article>`;
  const casa = (k) => `        <div class="aptos__casa aptos__casa--${k}">
          <h3 class="aptos__casa-tit">${esc(CASA[k].nombre)}<small>${esc(CASA[k].pueblo)}</small></h3>
${D.apartamentos.filter((a) => a.casa === k).sort((x, y) => (x.planta === 'alta' ? -1 : 1)).map(uno).join('\n')}
        </div>`;
  return `      <div class="aptos__casas">
${casa('pipa')}
${casa('ablugo')}
      </div>
      <p class="fino">Precios de su web, con IVA, <span class="por-confirmar">por confirmar</span> para cada fecha. Mínimo ${D.condiciones.minimo} noches. Las condiciones, en <a href="#condiciones">Ver fechas</a>.</p>`;
}
function vistazo() {
  const A = D.apartamentos;
  const filas = [
    ['Casa', (a) => CASA[a.casa].nombre], ['Planta', (a) => PLANTA_L[a.planta]], ['Plazas', (a) => a.plazas],
    ['Dormitorios', (a) => a.dormitorios], ['Camas', (a) => (a.camasN == null ? 'por confirmar' : a.camas)], ['Desde', (a) => `${a.precio} € la noche`],
    ['Mascotas', (a) => (CASA[a.casa].mascotasSi ? 'Sí' : 'por confirmar')],
  ];
  return `      <div class="vistazo" id="vistazo">
        <h3 class="sub-tit">Los cuatro, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los cuatro apartamentos">
          <table class="tabla">
            <caption class="vh">Los cuatro apartamentos comparados</caption>
            <thead><tr><th scope="col"><span class="vh">Dato</span></th>${A.map((a) => `<th scope="col">${esc(a.nombreLargo)}</th>`).join('')}</tr></thead>
            <tbody>
${filas.map(([h, f]) => `              <tr><th scope="row">${h}</th>${A.map((a) => `<td>${esc(f(a))}</td>`).join('')}</tr>`).join('\n')}
            </tbody>
          </table>
        </div>
      </div>`;
}
const servicios = () => `      <div class="servicios">
        <h3 class="sub-tit">En los apartamentos</h3>
        <ul>
${D.servicios.map((s) => `          <li>${ico(s.icono, 28)}<span><b>${esc(s.nombre)}</b><small>${esc(s.detalle)}</small></span></li>`).join('\n')}
        </ul>
        <p class="fino">Servicios de la ficha oficial de Casa Pipa en Turismo Asturias; los de Al Ablugo, <span class="por-confirmar">por confirmar</span>. Sábanas y toallas: <span class="por-confirmar">por confirmar</span>.</p>
      </div>`;

/* ---------- galería por estancias ---------- */
function galeria() {
  const indice = D.apartamentos.map((a) => `          <div class="dentro__grupo">
            <p class="dentro__apto"><span>${esc(CASA[a.casa].nombre)}</span> ${esc(a.nombre)}</p>
            <ul>${a.galeria.map((g, i) => `<li><a href="#e-${a.id}-${i}">${esc(g.estancia)}</a></li>`).join('')}</ul>
          </div>`).join('\n');
  const estancias = D.apartamentos.map((a) => a.galeria.map((g, i) => `          <section class="estancia" id="e-${a.id}-${i}" aria-labelledby="t-e-${a.id}-${i}">
            <h4 class="estancia__tit" id="t-e-${a.id}-${i}"><span>${esc(a.nombreLargo)}</span>${esc(g.estancia)}</h4>
            <div class="fila">
${g.fotos.map(([n, alt]) => { const f = FOTOS.get(n); return `              <figure style="--ar:${(f.ancho / f.alto).toFixed(4)}"><img data-foto="${n}" alt="${esc(alt)}" sizes="(max-width: 899px) 92vw, 46vw"></figure>`; }).join('\n')}
            </div>
          </section>`).join('\n')).join('\n');
  return `    <div class="dentro env" id="por-dentro">
      <h3 class="sec-tit dentro__tit">Por dentro</h3>
      <div class="dentro__in">
        <nav class="dentro__indice" aria-label="Estancias de los cuatro apartamentos">
${indice}
        </nav>
        <div class="dentro__fotos">
${estancias}
        </div>
      </div>
      <p class="fino">Fotos de su web (hacia 2009), a su tamaño: no se amplían. <span class="por-confirmar">Pedir a Pilar los originales y fotos nuevas.</span></p>
    </div>`;
}

/* ---------- 4 y 5. huecos de Lugar: respaldos ---------- */
function lugarRespaldo() {
  const h = (E.hitos || []).map((x) => `            <li><span class="cifra">km ${kmTxt(x.km)}</span><b>${esc(x.nombre)}</b>${x.cota != null ? `<small class="cifra">${Math.round(x.cota).toLocaleString('es-ES')} m</small>` : ''}</li>`).join('\n');
  const cota = (c) => (c != null ? ` · <span class="cifra">${Math.round(c).toLocaleString('es-ES')} m</span>` : '');
  return `      <div class="lugar__respaldo env">
        <div class="tramo">
          <p class="tramo__casa"><b>Casa Pipa</b><span>Pola de Somiedo${cota(CASAS.casas.pipa.cota)}</span></p>
          <p class="tramo__linea"><span class="cifra">${KM} km</span><span>unos <span class="cifra">${MIN}</span> min</span></p>
          <p class="tramo__casa"><b>Al Ablugo</b><span>Corés${cota(CASAS.casas.ablugo.cota)}</span></p>
        </div>
${h ? `        <ol class="tramo__hitos">\n${h}\n        </ol>` : ''}
        <p class="fino">${CASAS.provisional ? 'Primera medida por carretera (OSRM sobre OpenStreetMap), a falta del recorrido completo.' : 'Carretera real de OpenStreetMap (OSRM) y alturas del MDT del IGN.'}</p>
      </div>`;
}
function alrededorRespaldo() {
  if (existe('scripts/alrededor-respaldo.html')) return `        <div class="tabla-caja" role="group" aria-label="Tabla: a cuánto queda cada sitio desde cada casa">
${leer('scripts/alrededor-respaldo.html').trim().replace('<table class="alr-tabla">', '<table class="tabla alr-tabla">')}
        </div>`;
  return `        <div class="tabla-caja" role="group" aria-label="Tabla: de una casa a la otra">
          <table class="tabla">
            <caption class="vh">Distancia por carretera entre las dos casas</caption>
            <thead><tr><th scope="col">Desde</th><th scope="col">Hasta</th><th scope="col">Distancia</th><th scope="col">En coche</th></tr></thead>
            <tbody>
              <tr><th scope="row">Casa Pipa (Pola de Somiedo)</th><td>Al Ablugo (Corés)</td><td class="cifra">${KM} km</td><td class="cifra">${MIN} min</td></tr>
            </tbody>
          </table>
        </div>
        <p class="fino">Las distancias a lagos, brañas y pueblos se calculan por la carretera real desde cada casa.</p>`;
}

/* ---------- 6. Somiedo, lo práctico ---------- */
function somiedo() {
  const cm = Object.fromEntries(COMMONS.map((c) => [c.nombre, c]));
  const coche = (id, que) => {
    const s = ALR && ALR.sitios.find((x) => x.id === id);
    if (!s) return '';
    const d = s.desde;
    return `<p class="som__coche">${ico('coche', 20)}<span>${esc(que)} en coche: desde Casa Pipa, <span class="cifra">${kmTxt(d.pipa.km)} km</span> (unos <span class="cifra">${d.pipa.minutos}</span> min); desde Al Ablugo, <span class="cifra">${kmTxt(d.ablugo.km)} km</span> (<span class="cifra">${d.ablugo.minutos}</span> min).</span></p>`;
  };
  const fuente = (txt, url) => `<p class="som__fuente">Fuente: <a href="${url}" target="_blank" rel="noopener">${txt}<span class="vh"> (se abre en otra pestaña)</span></a></p>`;
  return `      <div class="som">
        <article class="som__bloque som__bloque--saliencia" aria-labelledby="t-sal">
          <figure class="som__foto"><img data-foto="lago-de-la-cueva" alt="${esc(cm['lago-de-la-cueva'].alt)}" sizes="(max-width: 899px) 92vw, 40vw"><figcaption>${esc(cm['lago-de-la-cueva'].pie)}. Foto: ${esc(cm['lago-de-la-cueva'].autor)}, <a href="${cm['lago-de-la-cueva'].licenciaUrl}">${cm['lago-de-la-cueva'].licencia}</a>.</figcaption></figure>
          <div class="som__texto">
            <h3 class="sub-tit" id="t-sal">Los lagos de Saliencia</h3>
            <dl class="som__cifras">
              <div><dt>Vuelta</dt><dd><span class="cifra">7,6</span> km</dd></div>
              <div><dt>Subida</dt><dd><span class="cifra">318</span> m</dd></div>
              <div><dt>Tiempo</dt><dd><span class="cifra">3 a 5</span> h</dd></div>
            </dl>
            <p>Circular, de dificultad media, desde el aparcamiento del alto de La Farrapona (<span class="cifra">1.708</span> m). Pasa por los lagos de la Cueva, Almagrera, Cerveriz y Calabazosa (o lago Negro), el mayor y más hondo. De primavera a otoño; antes de salir, mira cómo está la ruta y el tiempo.</p>
            ${coche('saliencia', 'Hasta el aparcamiento de La Farrapona')}
            ${fuente('Turismo Asturias, ruta Lagos de Saliencia', 'https://www.turismoasturias.es/es/senderismo/rutas/senderistas/lagos-de-saliencia')}
          </div>
        </article>
        <article class="som__bloque som__bloque--valle" aria-labelledby="t-valle">
          <figure class="som__foto"><img data-foto="lago-del-valle" alt="${esc(cm['lago-del-valle'].alt)}" sizes="(max-width: 899px) 92vw, 40vw"><figcaption>${esc(cm['lago-del-valle'].pie)}. Foto: ${esc(cm['lago-del-valle'].autor)}, <a href="${cm['lago-del-valle'].licenciaUrl}">${cm['lago-del-valle'].licencia}</a>.</figcaption></figure>
          <div class="som__texto">
            <h3 class="sub-tit" id="t-valle">El lago del Valle</h3>
            <dl class="som__cifras">
              <div><dt>Ida</dt><dd><span class="cifra">6</span> km</dd></div>
              <div><dt>Tiempo</dt><dd><span class="cifra">2 h 30</span> min</dd></div>
              <div><dt>Lago</dt><dd><span class="cifra">24</span> ha</dd></div>
            </dl>
            <p>Desde el pueblo de Valle de Lago, a ocho kilómetros de Pola por una carretera empinada. Se sube a pie por la pista del río (cerrada a los coches salvo ganaderos y Parque) hasta el lago más grande de Asturias, al pie de un circo glaciar. Es fácil ver rebecos por el camino.</p>
            ${coche('valle', 'Hasta Valle de Lago')}
            ${fuente('folleto del Parque Natural, ruta PR-AS 15.1', 'https://parquenaturalsomiedo.com/rutas-pdf/AS15_1.pdf')}
          </div>
        </article>
        <article class="som__bloque som__bloque--teitos" aria-labelledby="t-teitos">
          <figure class="som__foto"><img data-foto="somiedo-teitos" alt="Una braña de cabanas de piedra con cubierta de escoba en una ladera verde de Somiedo" sizes="(max-width: 899px) 92vw, 32vw"><figcaption>Cabanas de teito. Foto de la casa.</figcaption></figure>
          <div class="som__texto">
            <h3 class="sub-tit" id="t-teitos">Brañas de teito y Veigas</h3>
            <p>Las cabanas de piedra con tejado de escoba de los vaqueiros salpican todo el concejo. En Veigas, tres cabanas de teito enseñan cómo era la vivienda tradicional somedana; en Perlunes, Gua, Urria y el propio Corés hay hórreos, otcheras y molinos.</p>
            ${coche('veigas', 'Hasta Veigas')}
            <p class="som__fuente">Fuente: texto de actividades de su web.</p>
          </div>
        </article>
        <article class="som__bloque som__bloque--oso" aria-labelledby="t-oso">
          <div class="som__texto">
            <h3 class="sub-tit" id="t-oso">Ver el oso, con respeto</h3>
            <ul class="som__lista">
              <li>${ico('vista', 24)}<span><b>Desde los miradores</b>, de lejos: el de Gúa, el del Príncipe en La Peral y el de La Pola.</span></li>
              <li>${ico('reloj', 24)}<span><b>Al amanecer y al atardecer.</b> La mejor época es la primavera (abril y mayo); en invierno, casi imposible.</span></li>
              <li>${ico('senda', 24)}<span><b>Mejor con guía:</b> las empresas de observación de fauna de la zona. Lleva buenos prismáticos y ropa de abrigo.</span></li>
            </ul>
            ${fuente('Turismo Asturias, dónde ver osos en Asturias', 'https://www.turismoasturias.es/es/-/blogs/los-mejores-lugares-para-ver-osos-en-asturias')}
          </div>
        </article>
        <article class="som__bloque som__bloque--normas" aria-labelledby="t-normas">
          <div class="som__texto">
            <h3 class="sub-tit" id="t-normas">Las normas del Parque</h3>
            <ul class="som__lista">
              <li>${ico('aviso', 24)}<span>El acceso a las zonas de protección especial está restringido.</span></li>
              <li>${ico('coche', 24)}<span>Las pistas ganaderas son de uso ganadero: no se puede pasar con el coche.</span></li>
              <li>${ico('perro', 24)}<span>El perro, siempre atado. Si te encuentras mastines cuidando ganado, no te acerques ni les des de comer, y no te acerques al ganado.</span></li>
            </ul>
            <p class="som__fuente">Fuente: su web («Respete las normas de protección del Parque Natural») y las fichas de rutas de Turismo Asturias.</p>
          </div>
        </article>
      </div>`;
}

/* ---------- 7. libro de visitas ---------- */
const libro = () => `      <p class="sec-sub">Las firmas que hay en el libro de visitas de su web, con su nombre y su fecha. Corregidas solo las erratas.</p>
      <ol class="firmas">
${D.libro.map((r) => `        <li class="firma${r.texto ? '' : ' firma--corta'}"><p class="firma__tit">«${esc(r.titulo)}»</p>${r.texto ? `<blockquote><p>${esc(r.texto)}</p></blockquote>` : ''}<p class="firma__pie"><b>${esc(r.firma)}</b>${r.contexto ? `<span>${esc(r.contexto)}</span>` : ''}<span class="cifra">${esc(r.fecha)}</span></p></li>`).join('\n')}
      </ol>`;

/* ---------- 8. reservar ---------- */
function reserva() {
  const K = D.condiciones;
  const asunto = encodeURIComponent('Consulta de fechas');
  return `      <div class="reservar__in">
        <div class="sim" data-modulo="reserva">
          <div class="sim__respaldo">
            <p>Escribe o llama a Pilar con las fechas, el apartamento y cuántos sois: ella confirma si está libre.</p>
            <p class="sim__respaldo-acc"><a class="btn btn--marca" href="mailto:${C.correo}?subject=${asunto}">${ico('correo', 20)}Escribir a Pilar</a><a class="btn btn--linea" href="tel:${C.fijo.tel}">${ico('tel', 20)}<span class="cifra">${C.fijo.texto}</span></a><a class="btn btn--linea" href="tel:${C.movil.tel}">${ico('movil', 20)}<span class="cifra">${C.movil.texto}</span></a></p>
          </div>
        </div>
        <aside class="condiciones" id="condiciones" aria-labelledby="t-cond">
          <h3 class="sub-tit" id="t-cond">Condiciones</h3>
          <dl class="condiciones__lista">
            <div><dt>Estancia</dt><dd>Mínimo <b class="cifra">${K.minimo}</b> noches</dd></div>
            <div><dt>Precio</dt><dd><b class="cifra">90</b> € (2 plazas) y <b class="cifra">130</b> € (4 plazas) la noche, IVA incluido. <span class="por-confirmar">Por confirmar</span></dd></div>
            <div><dt>Cuna</dt><dd>Gratis</dd></div>
            <div><dt>Cama supletoria</dt><dd><b class="cifra">${K.supletoria}</b> € <span class="por-confirmar">(¿por noche?, por confirmar)</span></dd></div>
            <div><dt>Lavandería</dt><dd>Gratis en estancias de más de <b class="cifra">5</b> noches</dd></div>
            <div><dt>Mascotas</dt><dd>Casa Pipa, sí. Al Ablugo, <span class="por-confirmar">por confirmar</span></dd></div>
            <div><dt>Entrada y salida</dt><dd><span class="por-confirmar">Horas por confirmar</span></dd></div>
            <div><dt>Si cancelas</dt><dd><span class="por-confirmar">Por confirmar</span></dd></div>
          </dl>
          <p class="condiciones__otra">¿Prefieres hablarlo? ${TEL1} · ${TEL2}<br>${CORREO}</p>
        </aside>
      </div>`;
}

/* ---------- 9. contacto ---------- */
function contacto() {
  const una = (k) => {
    const c = CASA[k];
    // con el punto de Lugar (Catastro), el mapa va a la casa; si no, a la dirección
    const L = LUGAR && LUGAR.casas[k];
    const q = L ? `${L.lat},${L.lon}` : `${c.nombre}, ${c.calle}, ${c.cp} ${c.pueblo}, Somiedo, Asturias`;
    return `        <article class="llegar__casa llegar__casa--${k}" aria-labelledby="t-llegar-${k}">
          <h3 class="sub-tit" id="t-llegar-${k}">${esc(c.nombre)}</h3>
          <p class="llegar__dir">${esc(c.calle)}<br><span class="cifra">${c.cp}</span> ${esc(c.pueblo)} (Somiedo), Asturias</p>
          <div class="mapa" data-q="${esc(q)}" data-titulo="${esc('Mapa con ' + c.nombre + ' en ' + c.pueblo)}">
            <button class="mapa__btn" type="button">${ico('mapa', 32)}<b>Ver el mapa de ${esc(c.pueblo)}</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
          </div>
          <p class="fino">${L ? `El punto del mapa es la parcela de la casa en el Catastro (${esc(L.catastro)}).` : (k === 'ablugo' ? 'El punto exacto de Al Ablugo en el mapa está <span class="por-confirmar">por confirmar</span>: el de su web cae en Pola.' : '')}</p>
        </article>`;
  };
  return `      <div class="llegar">
${una('pipa')}
${una('ablugo')}
      </div>
      <ul class="medios">
        <li>${ico('tel', 26)}${TEL1}<small>Teléfono fijo</small></li>
        <li>${ico('movil', 26)}${TEL2}<small>Móvil</small></li>
        <li>${ico('correo', 26)}${CORREO}<small>Correo de Pilar</small></li>
      </ul>`;
}

/* ---------- pie ---------- */
const pieCasas = () => ['pipa', 'ablugo'].map((k) => `      <svg class="pie__casa pie__casa--${k}" viewBox="${FX[k].viewBox.join(' ')}" focusable="false"><use href="#dib-${k}" style="--l-pajar:1;--l-corte:1;--l-ablugo-arriba:1;--l-ablugo-abajo:1;--trazos:.8"/></svg>`).join('\n');
function creditos() {
  const fotos = COMMONS.map((c) => `<a href="${esc(c.pagina)}">${esc(c.pie)}</a>, de ${esc(c.autor)} (<a href="${esc(c.licenciaUrl)}">${esc(c.licencia)}</a>)`).join('; ');
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos de las casas, de los apartamentos y de Somiedo: las de su propia web. Paisaje de Wikimedia Commons: ${fotos}. Relieve, alturas y foto aérea: © Instituto Geográfico Nacional (CC BY 4.0). Carreteras y sitios: © colaboradores de OpenStreetMap (ODbL), rutas con OSRM. Rutas y consejos de Somiedo: Turismo Asturias y el folleto del Parque. Letras Cinzel, Hanken Grotesk y Archivo Narrow (SIL OFL). Iconos: Phosphor (MIT). Las fachadas están dibujadas sobre sus fotos y los dos rótulos, redibujados a partir de los de su web.</p>
    </div>`;
}

/* ---------- datos para los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const fotoFx = (k) => { const f = FOTOS.get(FX[k].foto); return { anchos: f.anchos, ancho: f.ancho, alto: f.alto, nombre: f.nombre }; };
  const o = {
    apartamentos: D.apartamentos.map((a) => ({ id: a.id, casa: a.casa, planta: a.planta, nombre: a.nombre, nombreLargo: a.nombreLargo, plazas: a.plazas, dormitorios: a.dormitorios, precio: a.precio })),
    casas: Object.fromEntries(Object.entries(CASA).map(([k, c]) => [k, { nombre: c.nombre, pueblo: c.pueblo, mascotasSi: c.mascotasSi }])),
    condiciones: D.condiciones, contacto: { correo: C.correo, fijo: C.fijo, movil: C.movil },
    entreCasas: { km: E.km, minutos: E.minutos, provisional: !!CASAS.provisional },
    fachadas: { pipa: { ...FX.pipa, foto: fotoFx('pipa') }, ablugo: { ...FX.ablugo, foto: fotoFx('ablugo') } },
  };
  return json('datos-pipa', o);
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'css/alrededor.css', 'js/lugar.js', 'js/alrededor.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar: la etiqueta se queda y la página usa el respaldo)`);

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  html = html.replace(/\{\{KM\}\}/g, KM).replace(/\{\{MIN\}\}/g, MIN);
  rep('<!--ficha-->', ficha);
  rep('<!--escenario-->', escenario);
  rep('<!--casas-->', casas);
  rep('<!--apartamentos-->', apartamentos);
  rep('<!--vistazo-->', vistazo);
  rep('<!--servicios-->', servicios);
  rep('<!--galeria-->', galeria);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--alrededor-respaldo-->', alrededorRespaldo);
  rep('<!--somiedo-->', somiedo);
  rep('<!--libro-->', libro);
  rep('<!--reserva-->', reserva);
  rep('<!--contacto-->', contacto);
  rep('<!--pie-casas-->', pieCasas);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL1}${TEL2}${CORREO}`);
  rep('<!--pie-pipa-->', () => `${esc(CASA.pipa.calle)}<br><span class="cifra">${CASA.pipa.cp}</span> Pola de Somiedo<br>Registro de turismo <span class="cifra">${CASA.pipa.registro}</span>`);
  rep('<!--pie-ablugo-->', () => `${esc(CASA.ablugo.calle)}<br><span class="cifra">${CASA.ablugo.cp}</span> Corés (Somiedo)<br>Registro de turismo: <span class="por-confirmar">por confirmar</span>`);
  rep('<!--pie-contacto-->', () => `${TEL1}<br>${TEL2}<br>${CORREO}`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.nombre)} · Apartamentos rurales en el Parque Natural de Somiedo · ${esc(D.abierto.replace(/ \(.*\)/, ''))}`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
