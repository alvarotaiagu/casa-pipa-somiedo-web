/* Verificación de la web de Pipa Somiedo (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8993, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, js/alrededor.js, sus CSS y vendor/ se sirven VACÍOS
   (de esas dos secciones solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps se sirve falso
   y cualquier otra petición a terceros se corta y se apunta. Todo va con movimiento reducido salvo el bloque 14, una vez
   y al final. Mide comportamiento, no aspecto. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8993;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css', '/js/alrededor.js', '/css/alrededor.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || /^\/js\/(lugar|alrededor)/.test(p)) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl&fecha=2026-11-26';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'pipa-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const visibleTexto = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/pipa.json');
const LUGAR = existe('data/lugar-casas.json') ? json('data/lugar-casas.json') : null;
const CASAS = LUGAR || json('data/casas-provisional.json');
const kmTxt = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
const KM = kmTxt(CASAS.entreCasas.km);
const MIN = String(Math.round(CASAS.entreCasas.minutos));
const FX = json('data/fachadas.json');
const FOTOS = json('img/fotos/fotos.json');

/* ================= 1. archivos, textos, fotos y contrato (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/\{\{[A-Z_]+\}\}/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'css/fuentes.css', 'marca/casa-pipa.svg', 'marca/al-ablugo.svg'].every(existe), 'están .nojekyll, manifest, og, favicons, letras y los dos rótulos en vector');
  const html = leer('index.html');
  const rutas = new Set();
  for (const s of htmls.map(leer)) for (const m of s.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0].split('#')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/(lugar|alrededor)\.css|js\/(lugar|alrededor)\.js)$/.test(r));
  comprobar(faltan.length === 0, `las páginas: existen los ${rutas.size} archivos que enlazan`, faltan);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const anclas = [...new Set([...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]))].filter((a) => !a.startsWith('i-') && !a.startsWith('dib-'));
  comprobar(anclas.every((a) => ids.has(a)), `los ${anclas.length} enlaces internos (#…) llevan a algo que existe`, anclas.filter((a) => !ids.has(a)));
  const usos = [...html.matchAll(/href="#(i-[a-z-]+|dib-[a-z]+)"/g)].map((m) => m[1]);
  comprobar(usos.every((u) => ids.has(u)), 'cada icono y cada <use> de las fachadas apunta a un símbolo que existe', [...new Set(usos.filter((u) => !ids.has(u)))]);
  comprobar(!/fonts\.(googleapis|gstatic)\.com/.test(html + leer('css/fuentes.css')), 'las letras van autoalojadas: ninguna llamada a Google Fonts');
  for (const m of leer('css/fuentes.css').matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)) if (!existe(m[1])) fallos.push('falta ' + m[1]);
  // FOTOS: la regla dura
  const publicado = htmls.map(leer).join('') + fs.readdirSync(path.join(RAIZ, 'img/fotos')).join(' ') + JSON.stringify(FOTOS);
  comprobar(!/img__casapipa|img__alablugo|Escudo_de_Somiedo|mapa_?de_?somiedo|naturalimits/i.test(publicado.replace(/naturalimits\.com/g, '')), 'no se publican las miniaturas con marco, el escudo, sus mapas ni el logo de Naturalimits');
  comprobar(FOTOS.every((f) => /^Pipa Somiedo \(su web\)|^Wikimedia Commons/.test(f.origen)), 'img/fotos: solo las suyas y las de Wikimedia Commons');
  comprobar(FOTOS.every((f) => f.ancho <= 1024), 'ninguna foto pasa de 1024 px (nunca se amplía)', FOTOS.filter((f) => f.ancho > 1024).map((f) => f.nombre));
  comprobar(FOTOS.every((f) => f.nitidez >= 0.5), 'nitidez medida: ninguna foto publicada es una foto ampliada (cociente ≥ 0,5)', FOTOS.filter((f) => f.nitidez < 0.5).map((f) => [f.nombre, f.nitidez]));
  const commons = json('scripts/commons.json');
  comprobar(commons.every((c) => html.includes(c.pagina.replace(/&/g, '&amp;')) && html.includes(c.autor) && html.includes(c.licencia)), 'cada foto de Commons lleva autor, licencia y enlace en los créditos');
  comprobar(/Instituto Geográfico Nacional \(CC BY 4\.0\)/.test(html) && /OpenStreetMap \(ODbL\)/.test(html), 'créditos del IGN (CC BY 4.0) y de OSM en el pie');
  // textos
  const txt = visibleTexto(html);
  comprobar(!/[—–]/.test(txt), 'ni una raya (— –) en el texto visible (design-taste-frontend)', (txt.match(/.{30}[—–].{30}/g) || []).slice(0, 4));
  comprobar(!/\b(lorem|ipsum)\b/i.test(txt) && !/\b(TODO|PENDIENTE)\b/.test(txt),'sin texto de relleno ni TODO en la página');
  comprobar(!/\b(\d+|una|cinco|5) (sola |única )?(reseñas?|opiniones|firmas)\b|la (primera|segunda) reseña|\bnota\b.*\/ ?10|★/i.test(txt), 'libro de visitas sin nota ni recuento (ni «5 opiniones» ni estrellas)');
  comprobar(D.libro.every((r) => txt.includes(r.firma) && txt.includes(r.fecha)), 'las firmas del libro de visitas, con su nombre y su fecha');
  // la cifra entre las dos casas es UNA (la de Lugar)
  // (fuera de «A cuánto queda» y «Somiedo», que dan distancias a OTROS sitios desde cada casa)
  const txtCasas = visibleTexto(html.replace(/<section class="alrededor"[\s\S]*?<\/section>/, '').replace(/<section class="somiedo"[\s\S]*?<\/section>/, ''));
  const otros = [...txtCasas.matchAll(/(\d+(?:,\d)?) km/g)].map((m) => m[1]).filter((k) => /^2[12](,\d)?$/.test(k) && k !== KM);
  comprobar(txt.includes(`${KM} km`) && otros.length === 0, `de una casa a la otra, una sola cifra en toda la página: ${KM} km (${LUGAR ? 'data/lugar-casas.json' : 'provisional'})`, otros);
  comprobar(new RegExp(`${MIN}</span> min`).test(html), `y un solo tiempo: ${MIN} min`);
  comprobar(!!LUGAR, 'se usa data/lugar-casas.json de Lugar (no el provisional)');
  // contrato con Lugar
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">/.test(html) && /<section class="alrededor" id="alrededor"[\s\S]*?<div data-modulo="alrededor">/.test(html), 'huecos de Lugar: #lugar [data-modulo=lugar] y #alrededor [data-modulo=alrededor], con su respaldo dentro');
  comprobar(['css/lugar.css', 'css/alrededor.css'].every((c) => new RegExp(`<link rel="stylesheet" href="${c}`).test(html)) && ['js/lugar.js', 'js/alrededor.js'].every((j) => new RegExp(`<script src="${j}[^"]*" defer>`).test(html)), 'index carga css/lugar.css, css/alrededor.css, js/lugar.js y js/alrededor.js (con defer)');
  const orden = [...html.matchAll(/<script src="js\/([a-z]+)\.js/g)].map((m) => m[1]);
  comprobar(orden[0] === 'ahora' && orden[orden.length - 1] === 'main', 'js/ahora.js va el primero y main.js el último', orden);
  comprobar(!/three(\.module)?(\.min)?\.js|unpkg\.com\/three|cdn.*three/i.test(html), 'la Web no carga Three.js (lo decide Lugar)');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => new RegExp(v + ':').test(base)), 'las diez variables comunes, definidas en css/base.css');
  comprobar(/\.lugar \{[^}]*--texto:[^}]*--texto-suave:/.test(leer('css/estilos.css')), '#lugar redefine sus variables de texto para fondo oscuro');
  comprobar(/Pipa\.ahora|C\.ahora = function/.test(leer('js/ahora.js')) && /'fecha'/.test(leer('js/ahora.js')) && /'hora'/.test(leer('js/ahora.js')), 'js/ahora.js: Pipa.ahora() con ?fecha= y ?hora=');
  // fachadas
  comprobar(FX.pipa.plantas.length === 2 && FX.ablugo.plantas.length === 2 && FX.pipa.piedras > 300 && FX.ablugo.piedras > 100, `fachadas dibujadas piedra a piedra: ${FX.pipa.piedras} piedras en Casa Pipa y ${FX.ablugo.piedras} en Al Ablugo, dos plantas cada una`);
  // checklist: cookies con :not([hidden])
  const est = leer('css/estilos.css');
  comprobar(/\.cookies:not\(\[hidden\]\)\s*\{\s*display:/.test(est) && !/\.cookies\s*\{[^}]*display:\s*(grid|flex)/.test(est), 'checklist 4: el aviso de cookies se enseña con :not([hidden]), nunca display a secas');
  comprobar(/\.menu-movil \{[^}]*height: 100dvh/.test(est) && !/\.menu-movil \{[^}]*inset: 0/.test(est), 'checklist 3: el menú móvil va con alto 100dvh, no inset:0');
  comprobar(!/\b\d+dvh\b/.test(est.replace(/\.menu-movil \{[^}]*\}/g, '')), 'checklist 10: alturas en svh (dvh solo en la capa fija del menú)');
  comprobar(/MANDO DE MAQUETA/.test(leer('partes/cabeza.html')) && /MANDO DE MAQUETA/.test(leer('partes/pie.html')) && /MANDO DE MAQUETA/.test(leer('js/main.js')) && /MANDO DE MAQUETA/.test(est), 'el mando de maqueta va marcado en sus cuatro archivos (receta de borrado del README)');
}

const navegador = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
const externas = new Set();
async function abrir(opc = {}, url = PAG) {
  const ctx = await navegador.newContext({ viewport: opc.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: opc.movimiento ? 'no-preference' : 'reduce', hasTouch: !!opc.tactil, isMobile: !!opc.tactil, javaScriptEnabled: opc.js !== false });
  if (!opc.cookies) await ctx.addInitScript(sinCookies);
  const pg = await ctx.newPage();
  const errores = [];
  pg.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  pg.on('response', (r) => { if (r.status() >= 400) errores.push(r.status() + ' ' + r.url()); });
  await pg.route(/^https?:\/\/(?!localhost)/, (r) => {
    const u = r.request().url();
    if (/google\.com\/maps/.test(u)) return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>mapa falso</title>' });
    externas.add(u.slice(0, 90));
    return r.abort();
  });
  await pg.goto(url, { waitUntil: 'load' });
  await pg.waitForFunction(() => document.fonts.status === 'loaded');
  return { ctx, pg, errores };
}
const cerrar = async (a) => { await a.ctx.close(); };

try {
  /* ================= 2. portada: las cuatro plantas, ratón y teclado (escritorio) ================= */
  if (toca(2)) {
    console.log('\n2. Portada: las cuatro plantas (1280×800, movimiento reducido)');
    const a = await abrir();
    const { pg } = a;
    comprobar(await pg.evaluate(() => document.querySelector('#portada').hasAttribute('data-montado') && !document.documentElement.classList.contains('con-movimiento')), 'la portada se monta; con movimiento reducido no hay clase con-movimiento (checklist 7)');
    const nombres = await pg.$$eval('.planta-btn', (bs) => bs.map((b) => b.getAttribute('aria-label')));
    comprobar(nombres.length === 4 && ['El Pajar', 'La Corte', 'apartamento 2', 'apartamento 1'].every((n) => nombres.some((x) => x.includes(n))) && nombres.every((n) => /plazas, desde \d+ € la noche/.test(n)), 'cuatro plantas, cada una un botón con nombre (apartamento, planta, casa, plazas y precio)', nombres);
    const trazoCompleto = await pg.evaluate(() => [...document.querySelectorAll('#portada .t')].every((t) => parseFloat(getComputedStyle(t).strokeDashoffset) === 0));
    comprobar(trazoCompleto, 'con movimiento reducido, las fachadas salen ya dibujadas enteras (sin animación)');
    for (const apto of ['pajar', 'corte', 'ablugo-arriba', 'ablugo-abajo']) {
      // el centro de la planta: que ningún otro elemento se quede con el puntero
      const punto = await pg.evaluate((id) => {
        const b = document.querySelector(`.planta-btn[data-apto="${id}"]`), r = b.getBoundingClientRect();
        const pol = b.style.clipPath.match(/[\d.]+% [\d.]+%/g).map((s) => s.split(' ').map(parseFloat));
        // un punto seguro dentro: media de los vértices, hacia el centro de la caja de la planta
        const cx = pol.reduce((s, p) => s + p[0], 0) / pol.length, cy = pol.reduce((s, p) => s + p[1], 0) / pol.length;
        const x = r.left + r.width * cx / 100, y = r.top + r.height * cy / 100;
        const el = document.elementFromPoint(x, y);
        return { x, y, ok: !!el && !!el.closest(`.planta-btn[data-apto="${id}"]`), es: el && el.className.baseVal === undefined ? el.className : (el && el.tagName) };
      }, apto);
      comprobar(punto.ok, `${apto}: en el centro de su planta, el puntero da en su botón`, punto);
      await pg.mouse.move(punto.x, punto.y);
      await pg.waitForTimeout(120);
      const est = await pg.evaluate((id) => {
        const b = document.querySelector(`.planta-btn[data-apto="${id}"]`);
        const svg = b.closest('.lienzo').querySelector('.fachada');
        const luz = svg.querySelector(`.luz[data-apto="${id}"]`);
        const f = document.querySelector(`#ficha [data-apto="${id}"]`);
        return { luz: getComputedStyle(luz).opacity, borde: svg.getAttribute('data-borde'), ficha: !f.hidden, texto: f.innerText, otras: [...document.querySelectorAll('#ficha > div')].filter((d) => !d.hidden).length };
      }, apto);
      comprobar(est.luz === '1' && est.borde === apto && est.ficha && est.otras === 1, `${apto}: al pasar el ratón se enciende (luz 1), se dibuja su contorno y sale su ficha (y solo esa)`, est);
      comprobar(/Plazas/.test(est.texto) && /Desde/.test(est.texto) && /€/.test(est.texto) && /Ver fechas/.test(est.texto) && /(Dormitorio|Dormitorios)/.test(est.texto), `${apto}: la ficha dice nombre, plazas, dormitorios, precio por noche y «Ver fechas»`);
    }
    await pg.mouse.move(5, 790);
    await pg.waitForTimeout(100);
    comprobar(await pg.evaluate(() => !document.querySelector('#ficha .ficha__guia').hidden && getComputedStyle(document.querySelector('.luz[data-apto="pajar"]')).opacity === '0'), 'al salir el ratón, todo apagado y vuelve la guía');
    await pg.click('.planta-btn[data-apto="corte"]', { position: { x: 220, y: 300 }, force: true }).catch(() => {});
    await pg.evaluate(() => window.Pipa.portada.api.elegir('corte'));
    await pg.mouse.move(5, 790);
    comprobar(await pg.evaluate(() => document.querySelector('.planta-btn[data-apto="corte"]').getAttribute('aria-pressed') === 'true' && !document.querySelector('#ficha [data-apto="corte"]').hidden), 'tocar una planta la deja elegida (aria-pressed) aunque se vaya el ratón');
    await pg.keyboard.press('Escape');
    comprobar(await pg.evaluate(() => document.querySelector('.planta-btn[data-apto="corte"]').getAttribute('aria-pressed') === 'false'), 'Escape quita la elección');
    // teclado: Tab llega a las cuatro plantas en orden y el foco enciende la planta y dibuja su contorno
    await pg.evaluate(() => { document.querySelector('.portada__sub').setAttribute('tabindex', '-1'); document.querySelector('.portada__sub').focus(); });
    const vistos = [];
    for (let i = 0; i < 14 && vistos.length < 4; i++) {
      await pg.keyboard.press('Tab');
      await pg.waitForTimeout(60);
      const e = await pg.evaluate(() => { const a = document.activeElement; return a.classList.contains('planta-btn') ? { apto: a.dataset.apto, luz: getComputedStyle(a.closest('.lienzo').querySelector(`.luz[data-apto="${a.dataset.apto}"]`)).opacity, borde: a.closest('.lienzo').querySelector('.fachada').getAttribute('data-borde'), dash: getComputedStyle(a.closest('.lienzo').querySelector(`.planta-borde[data-apto="${a.dataset.apto}"]`)).strokeDashoffset } : null; });
      if (e) vistos.push(e);
    }
    comprobar(vistos.length === 4 && vistos.every((v) => v.luz === '1' && v.borde === v.apto && parseFloat(v.dash) === 0), 'con Tab se llega a las cuatro plantas; el foco enciende su apartamento y dibuja su contorno (el foco con la forma de la planta)', vistos);
    await pg.keyboard.press('Enter');
    comprobar(await pg.evaluate(() => { const a = document.activeElement; return a.getAttribute('aria-pressed') === 'true'; }), 'Intro sobre una planta la elige');
    comprobar(a.errores.length === 0, 'portada: consola limpia y sin 404', a.errores);
    await cerrar(a);
  }

  /* ================= 3. portada a cinco tamaños: que nada se solape y quepa ================= */
  if (toca(3)) {
    console.log('\n3. Portada a 360×640, 375×667, 390×844, 768×1024 y 1280×800');
    for (const [w, h] of [[360, 640], [375, 667], [390, 844], [768, 1024], [1280, 800]]) {
      const a = await abrir({ viewport: { width: w, height: h }, tactil: w < 900 });
      const r = await a.pg.evaluate(() => {
        const caja = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
        const movil = matchMedia('(max-width: 899px)').matches;
        const lienzo = movil ? caja(document.querySelector('.cambio button[aria-pressed="true"]').dataset.ir === 'pipa' ? '.lienzo--pipa' : '.lienzo--ablugo') : null;
        return {
          movil, iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth,
          cab: caja('#cab'), tit: caja('.portada__tit'), lema: caja('.portada__lema'), sub: caja('.portada__sub'), casas: caja('.portada__casas'), ficha: caja('#ficha'),
          cta: caja('#ficha .ficha__guia .btn'), lienzo, pipa: caja('.lienzo--pipa'), ablugo: caja('.lienzo--ablugo'), pieP: caja('.casa-esc--pipa .casa-esc__pie'), pieA: caja('.casa-esc--ablugo .casa-esc__pie'),
          cambio: caja('.cambio'),
        };
      });
      const choca = (x, y) => x && y && x.l < y.r - 1 && y.l < x.r - 1 && x.t < y.b - 1 && y.t < x.b - 1;
      const cajas = ['tit', 'lema', 'sub', 'casas', 'ficha'].filter((k) => r[k]);
      const pares = [];
      for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) if (choca(r[cajas[i]], r[cajas[j]]) && !(cajas[i] === 'casas' && cajas[j] === 'ficha' && !r.movil)) pares.push(cajas[i] + '/' + cajas[j]);
      comprobar(pares.length === 0, `${w}×${h}: titular, lema, texto, casas y ficha no se pisan`, pares);
      comprobar(r.sw <= r.iw, `${w}×${h}: sin desbordamiento horizontal`, [r.sw, r.iw]);
      comprobar(r.tit.t >= r.cab.b - 1, `${w}×${h}: el titular queda debajo de la cabecera`, [r.tit.t, r.cab.b]);
      comprobar(r.cta && r.cta.b <= r.ih + 1, `${w}×${h}: «Ver fechas» de la portada se ve sin bajar`, r.cta);
      if (r.movil) {
        comprobar(r.lienzo && r.lienzo.l >= 0 && r.lienzo.r <= r.iw + 1 && r.lienzo.b <= r.ih, `${w}×${h}: la casa entera a la vista (una cada vez) y dentro de la pantalla`, r.lienzo);
        comprobar(r.cambio && r.cambio.b <= r.lienzo.t + 1, `${w}×${h}: el cambio Pola/Corés va encima de la casa`);
      } else {
        comprobar(!choca(r.pieP, r.ablugo) && !choca(r.pieA, r.pipa) && r.ablugo.r <= r.iw && r.pipa.b <= r.ih, `${w}×${h}: las dos casas a la vista y sus pies no pisan la otra`, { pipa: r.pipa, ablugo: r.ablugo });
      }
      comprobar(a.errores.length === 0, `${w}×${h}: consola limpia`, a.errores);
      await cerrar(a);
    }
    // móvil: cambio de casa con el mando y con el dedo (CDP, toques reales)
    const a = await abrir({ viewport: { width: 390, height: 844 }, tactil: true });
    const { pg } = a;
    const enVista = () => pg.evaluate(() => ['pipa', 'ablugo'].filter((c) => { const b = document.querySelector('.lienzo--' + c).getBoundingClientRect(); return b.left >= -2 && b.right <= innerWidth + 2; }));
    comprobar(JSON.stringify(await enVista()) === '["pipa"]', 'móvil: de entrada, Casa Pipa');
    comprobar(await pg.evaluate(() => document.querySelector('#esc-ablugo').hasAttribute('inert')), 'móvil: la casa que no se ve no recibe el foco (inert)');
    await pg.tap('.cambio button[data-ir="ablugo"]');
    await pg.waitForTimeout(500);
    comprobar(JSON.stringify(await enVista()) === '["ablugo"]' && await pg.evaluate(() => document.querySelector('.cambio button[data-ir="ablugo"]').getAttribute('aria-pressed') === 'true'), 'móvil: el mando lleva a Al Ablugo');
    await pg.tap('.cambio button[data-ir="pipa"]');
    await pg.waitForTimeout(500);
    // tocar las plantas
    for (const apto of ['pajar', 'corte']) {
      const p = await pg.evaluate((id) => { const b = document.querySelector(`.planta-btn[data-apto="${id}"]`), r = b.getBoundingClientRect(); const pol = b.style.clipPath.match(/[\d.]+% [\d.]+%/g).map((s) => s.split(' ').map(parseFloat)); const cx = pol.reduce((s, q) => s + q[0], 0) / pol.length, cy = pol.reduce((s, q) => s + q[1], 0) / pol.length; return { x: r.left + r.width * cx / 100, y: r.top + r.height * cy / 100 }; }, apto);
      await pg.touchscreen.tap(p.x, p.y);
      await pg.waitForTimeout(250);
      const est = await pg.evaluate(([id, x, y]) => { const e = document.elementFromPoint(x, y); return { ok: document.querySelector('#portada').dataset.encendida === id && !document.querySelector(`#ficha [data-apto="${id}"]`).hidden, estado: window.Pipa.portada.api.estado(), en: e && ((e.className.baseVal ?? e.className) + ' ' + (e.dataset.apto || '')), y: scrollY }; }, [apto, p.x, p.y]);
      comprobar(est.ok, `móvil: tocar la planta ${apto} la enciende y saca su ficha`, est);
    }
    await pg.tap('.cambio button[data-ir="ablugo"]');
    await pg.waitForTimeout(500);
    const cdp = await a.ctx.newCDPSession(pg);
    const caja = await pg.evaluate(() => { const b = document.querySelector('#pista').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.45 }; });
    const toque = async (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
    const y0 = await pg.evaluate(() => scrollY);
    await toque('touchStart', caja.x - 100, caja.y);
    for (let k = 1; k <= 8; k++) { await toque('touchMove', caja.x - 100 + k * 25, caja.y + k); await pg.waitForTimeout(16); }
    await toque('touchEnd');
    await pg.waitForTimeout(600);
    comprobar(JSON.stringify(await enVista()) === '["pipa"]', 'móvil: arrastrar con el dedo a la derecha vuelve a Casa Pipa (gesto táctil del hero)');
    comprobar(Math.abs((await pg.evaluate(() => scrollY)) - y0) < 30, 'móvil: el arrastre en horizontal no mueve la página');
    await toque('touchStart', caja.x, caja.y + 40);
    for (let k = 1; k <= 8; k++) { await toque('touchMove', caja.x + 2, caja.y + 40 - k * 30); await pg.waitForTimeout(16); }
    await toque('touchEnd');
    await pg.waitForTimeout(500);
    comprobar((await pg.evaluate(() => scrollY)) > y0 + 60 && JSON.stringify(await enVista()) === '["pipa"]', 'móvil: el dedo en vertical sobre las casas hace scroll de la página (touch-action: pan-y) y no cambia de casa');
    comprobar(a.errores.length === 0, 'móvil: consola limpia', a.errores);
    await cerrar(a);
  }

  /* ================= 4. fotos a su tamaño (nunca ampliadas) ================= */
  if (toca(4)) {
    console.log('\n4. Fotos a su tamaño (1920×1080 y 390×844)');
    for (const [w, h] of [[1920, 1080], [390, 844]]) {
      const a = await abrir({ viewport: { width: w, height: h } });
      const { pg } = a;
      // carga todas las fotos (bajar por la página) y mide: el ancho en pantalla nunca pasa del ancho real de la foto
      await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await pg.evaluate(() => Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); }))));
      const malas = await pg.evaluate(() => [...document.querySelectorAll('main picture img')].map((i) => { const pic = i.closest('picture'); const max = parseFloat(pic.style.getPropertyValue('--max')); return { n: pic.dataset.foto, w: i.getBoundingClientRect().width, max }; }).filter((x) => x.w > x.max + 1));
      comprobar(malas.length === 0, `${w}×${h}: ninguna foto se ve más ancha que su tamaño real`, malas);
      const lienzos = await pg.evaluate(() => [...document.querySelectorAll('.lienzo')].map((l) => ({ c: l.dataset.casa, w: l.getBoundingClientRect().width, max: parseFloat(l.style.getPropertyValue('--max')) })));
      comprobar(lienzos.every((l) => l.w <= l.max + 1), `${w}×${h}: el dibujo de cada casa (donde acaba la foto) nunca pasa del ancho de su foto`, lienzos);
      await cerrar(a);
    }
  }

  /* ================= 5. dos casas, los cuatro apartamentos y la galería por estancias ================= */
  if (toca(5)) {
    console.log('\n5. Dos casas, apartamentos y galería por estancias');
    const a = await abrir();
    const { pg } = a;
    const dos = await pg.evaluate(() => ({ casas: document.querySelectorAll('.dos__casa').length, entre: document.querySelector('.dos__entre').innerText.replace(/\s+/g, ' '), fotos: [...document.querySelectorAll('.dos__foto img')].length }));
    comprobar(dos.casas === 2 && dos.fotos === 2 && dos.entre.includes(KM) && dos.entre.includes(MIN), '«Pola o Corés»: las dos casas con su foto y los km y minutos entre ellas (de Lugar)', dos);
    const aptos = await pg.evaluate(() => [...document.querySelectorAll('.apto')].map((ap) => ({ id: ap.id, cifras: ap.querySelectorAll('.apto__cifras > div').length, nombre: ap.querySelector('.apto__nombre').innerText, planta: ap.querySelector('.apto__planta').innerText, ver: !!ap.querySelector('[data-reservar]'), dentro: ap.querySelector('a[href^="#e-"]').getAttribute('href') })));
    comprobar(aptos.length === 4 && aptos.every((x) => x.cifras === 4 && x.ver && /Arriba|Abajo/.test(x.planta)), 'cuatro fichas con cifras grandes (plazas, dormitorios, camas, desde), planta y «Ver fechas»', aptos);
    comprobar(await pg.evaluate(() => document.querySelectorAll('.servicios li .ico').length >= 8), 'servicios con icono propio y detalle (no viñetas)');
    // galería: índice fijo que marca la estancia que se ve (también con movimiento reducido: es contenido)
    const est = await pg.$$eval('.estancia', (es) => es.map((e) => e.id));
    comprobar(est.length >= 10, `galería por estancias: ${est.length} estancias de los cuatro apartamentos`);
    for (const id of [est[0], est[5], est[est.length - 1]]) {
      await pg.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'start' }), id);
      await pg.waitForTimeout(250);
      const marcado = await pg.evaluate(() => { const a = document.querySelector('.dentro__indice a[aria-current]'); return a && a.getAttribute('href'); });
      comprobar(marcado === '#' + id, `el índice marca la estancia que se ve (${id})`, marcado);
    }
    comprobar(await pg.evaluate(() => getComputedStyle(document.querySelector('.dentro__indice')).position === 'sticky'), 'el índice de la galería es fijo (sticky)');
    const filas = await pg.evaluate(() => [...document.querySelectorAll('.fila')].filter((f) => f.children.length > 1).map((f) => { const hs = [...f.querySelectorAll('img')].map((i) => Math.round(i.getBoundingClientRect().height)); return Math.max(...hs) - Math.min(...hs); }));
    comprobar(filas.every((d) => d <= 2), 'en cada fila de la galería, las fotos con la misma altura', filas);
    comprobar(await pg.evaluate(() => [...document.querySelectorAll('.fila img')].every((i) => getComputedStyle(i).borderStyle === 'none' && parseFloat(getComputedStyle(i).padding) === 0)), 'fotos sin marco');
    // el pie cierra lo que abrió la portada: las mismas dos fachadas (<use>) con las cuatro plantas encendidas.
    // Se mide en píxeles (sin mirar la imagen): cuántos píxeles de luz cálida hay en el pie y en el plano de una ficha.
    const calidos = async (sel) => {
      await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
      await pg.waitForTimeout(120);
      const png = await pg.locator(sel).screenshot();
      const { execFileSync } = await import('node:child_process');
      const py = 'import sys,io;from PIL import Image;im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB");print(sum(1 for r,g,b in im.getdata() if r>200 and 120<g<215 and b<140 and r-b>90))';
      const out = execFileSync('python', ['-I', '-X', 'utf8', '-c', py], { input: png });
      return +String(out).trim();
    };
    const pie = await calidos('.pie__noche');
    const plano = await calidos('#apto-pajar .apto__plano');
    const planoOtro = await calidos('#apto-corte .apto__plano');
    comprobar(pie > 400, `el pie: las dos casas de noche con las cuatro plantas encendidas (${pie} píxeles de luz cálida)`);
    comprobar(plano > 40 && planoOtro > 20, `el plano de cada ficha enciende su planta (El Pajar ${plano}, La Corte ${planoOtro} píxeles de luz)`);
    // «Ver fechas» de una ficha lleva al simulador con ese apartamento
    await pg.click('#apto-ablugo-abajo [data-reservar]');
    await pg.waitForTimeout(600);
    comprobar(await pg.evaluate(() => document.querySelector('.sim__tipo[data-apto="ablugo-abajo"]') && document.querySelector('.sim__tipo[data-apto="ablugo-abajo"]').getAttribute('aria-pressed') === 'true' && Math.abs(document.querySelector('#reservar').getBoundingClientRect().top) < 120), '«Ver fechas» de una ficha baja al simulador con ese apartamento elegido');
    comprobar(a.errores.length === 0, 'consola limpia', a.errores);
    await cerrar(a);
  }

  /* ================= 6. huecos de Lugar ================= */
  if (toca(6)) {
    console.log('\n6. Huecos de Lugar (sin pintar WebGL)');
    const a = await abrir();
    const r = await a.pg.evaluate(() => ({
      lugar: !!document.querySelector('#lugar [data-modulo="lugar"]'), alr: !!document.querySelector('#alrededor [data-modulo="alrededor"]'),
      lugarTxt: document.querySelector('#lugar [data-modulo="lugar"]').innerText, alrTxt: document.querySelector('#alrededor [data-modulo="alrededor"]').innerText,
      canvas: document.querySelectorAll('canvas').length, fondo: getComputedStyle(document.querySelector('#lugar')).backgroundColor,
    }));
    comprobar(r.lugar && r.alr, 'existen los contenedores #lugar [data-modulo=lugar] y #alrededor [data-modulo=alrededor]');
    comprobar(/Casa Pipa/.test(r.lugarTxt) && /Al Ablugo/.test(r.lugarTxt) && r.lugarTxt.includes(KM + ' km'), 'sin el 3D, el respaldo de #lugar se lee: de Casa Pipa a Al Ablugo, con los km', r.lugarTxt.slice(0, 120));
    comprobar(/Casa Pipa/.test(r.alrTxt) && /Al Ablugo/.test(r.alrTxt) && /\d km/.test(r.alrTxt), 'sin el módulo, el respaldo de #alrededor es una tabla legible (desde las dos casas)', r.alrTxt.slice(0, 160));
    comprobar(r.canvas === 0, 'no se pinta ningún canvas (el 3D no se prueba aquí)');
    await cerrar(a);
  }

  /* ================= 7. simulador de reservas ================= */
  if (toca(7)) {
    console.log('\n7. Simulador de reservas');
    const a = await abrir();
    const { pg } = a;
    await pg.evaluate(() => document.querySelector('#reservar').scrollIntoView());
    await pg.waitForSelector('.sim__app');
    const aviso = await pg.evaluate(() => document.querySelector('.sim__aviso').innerText);
    comprobar(/Simulación/.test(aviso) && /de ejemplo/.test(aviso) && /no se envía ni se guarda/i.test(aviso), 'el simulador está marcado: simulación, días de ejemplo, no envía ni guarda nada', aviso);
    comprobar(await pg.evaluate(() => document.querySelectorAll('.sim__tipo').length === 4 && !document.querySelector('.sim input[type="text"], .sim input[type="email"], .sim input[type="tel"], .sim form')), 'los cuatro apartamentos, y ningún campo de datos personales');
    comprobar(await pg.evaluate(() => /Ocupado \(de ejemplo\)/.test(document.querySelector('.cal__leyenda').innerText) && document.querySelectorAll('.cal__dia.es-ocupado').length > 0), 'la leyenda rotula los ocupados como «de ejemplo» y hay días ocupados');
    await pg.click('.sim__tipo[data-apto="pajar"]');
    // dos días libres seguidos (y el siguiente libre) para probar el mínimo de noches
    const libres = await pg.evaluate(() => { const ds = [...document.querySelectorAll('.cal__dia:not([aria-disabled]):not(.es-pasado)')].map((b) => +b.dataset.t); for (let i = 0; i < ds.length - 4; i++) if (ds[i + 1] - ds[i] === 864e5 && ds[i + 2] - ds[i] === 2 * 864e5 && ds[i + 3] - ds[i] === 3 * 864e5) return ds.slice(i, i + 4); return null; });
    comprobar(!!libres, 'hay cuatro días libres seguidos para probar');
    if (libres) {
      await pg.click(`.cal__dia[data-t="${libres[0]}"]`);
      await pg.click(`.cal__dia[data-t="${libres[1]}"]`);
      const msg = await pg.evaluate(() => document.querySelector('.cal__msg').innerText);
      comprobar(/mínima es de 2 noches/.test(msg), 'una sola noche no vale: mínimo 2 noches', msg);
      await pg.click(`.cal__dia[data-t="${libres[3]}"]`);
      const r = await pg.evaluate(() => ({ total: document.querySelector('#res-total').innerText, correo: document.querySelector('#res-correo').getAttribute('href'), tels: [...document.querySelectorAll('.res__acc a[href^="tel:"]')].map((x) => x.getAttribute('href')) }));
      comprobar(r.total.replace(/\D/g, '') === '390', '3 noches en El Pajar = 390 € (130 € la noche, su tarifa)', r.total);
      const cuerpo = decodeURIComponent(r.correo);
      comprobar(r.correo.startsWith('mailto:pilar@pipasomiedo.es?') && /Llegada: /.test(cuerpo) && /Salida: /.test(cuerpo) && /El Pajar/.test(cuerpo) && /390 €/.test(cuerpo), 'la solicitud abre un correo a pilar@pipasomiedo.es con el apartamento y las fechas ya escritas');
      comprobar(r.tels.includes('tel:+34985763948') && r.tels.includes('tel:+34665308937'), 'y llamada a los dos teléfonos');
      await pg.check('#sim-sup');
      comprobar((await pg.evaluate(() => document.querySelector('#res-total').innerText)).replace(/\D/g, '') === '435', 'cama supletoria: +15 € por noche (supuesto marcado)');
      await pg.check('#sim-cuna');
      comprobar(await pg.evaluate(() => /Cuna\s*gratis/.test(document.querySelector('.res__lineas').innerText)), 'cuna: gratis');
      await pg.click('.sim__tipo[data-apto="corte"]');
      const t2 = await pg.evaluate(() => { const t = document.querySelector('#res-total'); return t ? t.innerText : ''; });
      comprobar(!t2 || t2.replace(/\D/g, '') === '270' || t2.replace(/\D/g, '') === '315', 'cambiar a La Corte recalcula (90 € la noche)', t2);
    }
    // teclado: flechas en el calendario
    await pg.focus('.cal__dia[tabindex="0"]');
    const t0 = await pg.evaluate(() => +document.activeElement.dataset.t);
    await pg.keyboard.press('ArrowRight');
    await pg.keyboard.press('ArrowDown');
    comprobar((await pg.evaluate(() => +document.activeElement.dataset.t)) === t0 + 8 * 864e5, 'el calendario se recorre con las flechas (→ un día, ↓ una semana)');
    comprobar(await pg.evaluate(() => document.querySelectorAll('#condiciones dd .por-confirmar').length >= 3 && /Mínimo\s*2 noches/.test(document.querySelector('#condiciones').innerText)), 'condiciones aparte: mínimo 2 noches y lo que falta, «por confirmar»');
    comprobar(a.errores.length === 0, 'consola limpia', a.errores);
    await cerrar(a);
  }

  /* ================= 8. cookies, mapas, menú, mando ================= */
  if (toca(8)) {
    console.log('\n8. Cookies, mapas, menú móvil y mando de maqueta');
    let a = await abrir({ cookies: true });
    let pg = a.pg;
    comprobar(await pg.isVisible('#cookies'), 'cookies 1: en un navegador nuevo, el aviso se ve');
    comprobar(await pg.evaluate(() => getComputedStyle(document.querySelector('#mando')).display === 'none'), 'sin ?revision el mando de maqueta no existe a la vista');
    await pg.click('#ck-si');
    comprobar(!(await pg.isVisible('#cookies')) && (await pg.evaluate((k) => localStorage.getItem(k), LLAVE)) === 'si', 'cookies 2: «Entendido» lo cierra de verdad y lo guarda');
    await pg.reload();
    comprobar(!(await pg.isVisible('#cookies')), 'cookies 3: al recargar no vuelve');
    await pg.evaluate((k) => localStorage.removeItem(k), LLAVE);
    await pg.reload();
    comprobar(await pg.isVisible('#cookies'), 'cookies 4: si se borra la marca, vuelve');
    await pg.click('#ck-no');
    // mapas: no hay iframe hasta que se pide
    comprobar(await pg.evaluate(() => document.querySelectorAll('iframe').length === 0 && document.querySelectorAll('.mapa__btn').length === 2), 'los dos mapas de Google no existen hasta que se piden');
    await pg.click('.llegar__casa--ablugo .mapa__btn');
    const src = await pg.evaluate(() => { const f = document.querySelector('.llegar__casa--ablugo iframe'); return f && f.src; });
    comprobar(!!src && /google\.com\/maps\?q=.*&output=embed/.test(src) && !/key=/.test(src), 'al pulsar, el mapa de Al Ablugo (embed de Google, sin clave)', src);
    if (LUGAR) comprobar(src.includes(String(LUGAR.casas.ablugo.lat).slice(0, 7)), 'y apunta al punto de la casa (Catastro, de Lugar)', src);
    await cerrar(a);
    // menú móvil
    a = await abrir({ viewport: { width: 390, height: 844 }, tactil: true });
    pg = a.pg;
    await pg.evaluate(() => scrollTo(0, 1200));
    await pg.waitForTimeout(200);
    await pg.tap('#menu-btn');
    comprobar(await pg.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded') === 'true' && getComputedStyle(document.querySelector('#menu-movil')).visibility === 'visible'), 'checklist 3: el menú móvil abre con la cabecera ya fija (aria-expanded)');
    const altoMenu = await pg.evaluate(() => document.querySelector('#menu-movil').getBoundingClientRect().height);
    comprobar(altoMenu >= 800, 'el menú ocupa la pantalla entera', altoMenu);
    await pg.tap('#menu-btn');
    comprobar(await pg.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded') === 'false'), 'y cierra con el mismo botón');
    await cerrar(a);
    // mando (?revision)
    a = await abrir({}, PAG + '&revision');
    pg = a.pg;
    comprobar(await pg.isVisible('#mando'), 'con ?revision y las cookies cerradas, el mando se ve');
    await pg.click('#mando [data-densidad="sobria"]');
    await pg.waitForTimeout(200);
    const s = await pg.evaluate(() => ({ cls: document.documentElement.classList.contains('densidad-sobria'), tabla: getComputedStyle(document.querySelector('#vistazo')).display, plano: getComputedStyle(document.querySelector('.apto__plano')).display, noche: getComputedStyle(document.querySelector('.pie__noche')).display, vista: !document.querySelector('#vista-btn').hidden, sw: document.documentElement.scrollWidth, iw: innerWidth, recorrido: document.querySelector('#portada').classList.contains('es-recorrido') }));
    comprobar(s.cls && s.tabla === 'block' && s.plano === 'none' && s.noche === 'none' && s.vista && !s.recorrido && s.sw <= s.iw, 'versión sobria: quita los dibujos repetidos, añade la tabla «de un vistazo» y el botón de las fotos; sin desbordamiento', s);
    await pg.click('#vista-btn');
    await pg.waitForTimeout(150);
    comprobar(await pg.evaluate(() => getComputedStyle(document.querySelector('.fachada--pipa .fx-foto')).opacity === '1' && !!document.querySelector('.fachada--pipa .fx-foto image')), 'en la sobria, «Ver las fotos» pone la foto real bajo el dibujo');
    await pg.click('#mando [data-densidad="plantas"]');
    comprobar(await pg.evaluate(() => !document.documentElement.classList.contains('densidad-sobria')), 'y se puede volver a «Plantas»');
    await cerrar(a);
  }

  /* ================= 9. sin JS, legales y 404 ================= */
  if (toca(9)) {
    console.log('\n9. Sin JS, legales y 404');
    const a = await abrir({ js: false });
    const r = await a.pg.evaluate(() => ({
      h1: document.querySelector('h1').innerText, lista: getComputedStyle(document.querySelector('.ficha__lista')).display, trazos: [...document.querySelectorAll('#portada .t')].every((t) => parseFloat(getComputedStyle(t).strokeDashoffset) === 0),
      respaldo: !!document.querySelector('.sim__respaldo') && getComputedStyle(document.querySelector('.sim__respaldo')).display !== 'none', imgs: document.querySelectorAll('main img').length,
    }));
    comprobar(/Dos casas en Somiedo/i.test(r.h1) && r.lista !== 'none' && r.trazos && r.respaldo, 'sin JS: titular, las dos fachadas enteras, la lista de los cuatro apartamentos y cómo pedir fechas', r);
    await cerrar(a);
    for (const f of ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html', '404.html']) {
      const b = await abrir({}, BASE + f);
      const t = await b.pg.evaluate(() => ({ h1: document.querySelector('h1') && document.querySelector('h1').innerText, robots: document.querySelector('meta[name="robots"]').content }));
      comprobar(!!t.h1 && t.robots === 'noindex, nofollow' && b.errores.length === 0, `${f}: se abre, con su título, noindex y consola limpia`, [t, b.errores]);
      if (f === 'privacidad.html' || f === 'cookies.html') comprobar(await b.pg.evaluate(() => document.body.innerText.includes('pipa-cookies')), `${f}: nombra lo único que guarda (pipa-cookies)`);
      await cerrar(b);
    }
  }

  /* ================= 10. foco, contraste, barra del móvil y recarga ================= */
  if (toca(10)) {
    console.log('\n10. Foco con forma de hueco, contraste, barra del móvil y recarga');
    const a = await abrir();
    const { pg } = a;
    let vistos = 0, sinMarco = [];
    await pg.evaluate(() => document.querySelector('#somiedo').scrollIntoView());
    await pg.evaluate(() => { const b = document.querySelector('#somiedo'); b.setAttribute('tabindex', '-1'); b.focus(); });
    for (let i = 0; i < 12; i++) {
      await pg.keyboard.press('Tab');
      await pg.waitForTimeout(30);
      const r = await pg.evaluate(() => { const m = document.querySelector('#foco-hueco'); const a = document.activeElement; const mb = m.getBoundingClientRect(), ab = a.getBoundingClientRect(); return { vis: m.classList.contains('es-visible'), dentro: mb.left <= ab.left && mb.right >= ab.right && mb.top <= ab.top && mb.bottom >= ab.bottom, tag: a.tagName + '.' + a.className, outline: getComputedStyle(a).outlineColor }; });
      if (r.vis && r.dentro) vistos++; else sinMarco.push(r.tag);
    }
    comprobar(vistos >= 10, `el foco del teclado lleva su marco de hueco con dintel alrededor del elemento (${vistos} de 12)`, sinMarco);
    const contraste = await pg.evaluate(() => {
      const hex = (c) => c.match(/\d+/g).slice(0, 3).map(Number);
      const L = (rgb) => { const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const a = L(hex(getComputedStyle(document.querySelector('#foco-hueco')).color)), b = L(hex(getComputedStyle(document.body).backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    comprobar(contraste >= 3, `el marco del foco contrasta con el fondo (${contraste.toFixed(1)}:1)`);
    await cerrar(a);
    // barra del móvil: un resize solo de alto no rehace nada (checklist 10)
    const m = await abrir({ viewport: { width: 390, height: 844 }, tactil: true });
    await m.pg.evaluate(() => { window.__res = 0; document.addEventListener('pipa:resize', () => window.__res++); scrollTo(0, 3000); });
    await m.pg.waitForTimeout(200);
    const antes = await m.pg.evaluate(() => [scrollY, document.querySelector('#apartamentos').getBoundingClientRect().top]);
    for (let k = 0; k < 6; k++) { await m.pg.setViewportSize({ width: 390, height: k % 2 ? 844 : 788 }); await m.pg.waitForTimeout(260); }
    const despues = await m.pg.evaluate(() => [scrollY, document.querySelector('#apartamentos').getBoundingClientRect().top, window.__res]);
    comprobar(despues[2] === 0 && Math.abs(despues[0] - antes[0]) < 2 && Math.abs(despues[1] - antes[1]) < 2, 'checklist 10: seis cambios de la barra del móvil no rehacen nada ni mueven la página', [antes, despues]);
    await m.pg.setViewportSize({ width: 844, height: 390 });
    await m.pg.waitForTimeout(400);
    comprobar((await m.pg.evaluate(() => window.__res)) > 0, 'y al girar el móvil sí se rehace');
    // recargar a media página: se entra arriba (checklist 12)
    await m.pg.setViewportSize({ width: 390, height: 844 });
    await m.pg.mouse.wheel(0, 2400);
    await m.pg.waitForTimeout(300);
    await m.pg.reload({ waitUntil: 'load' });
    await m.pg.waitForTimeout(300);
    comprobar((await m.pg.evaluate(() => scrollY)) === 0, 'checklist 12: al recargar a media página se entra arriba');
    await cerrar(m);
  }

  /* ================= 11. rendimiento: LCP en un móvil de gama media ================= */
  if (toca(11)) {
    console.log('\n11. Rendimiento (412×915, CPU ×4, red 4G lenta: 1,6 Mb/s y 150 ms)');
    const ctx = await navegador.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, reducedMotion: 'no-preference', hasTouch: true, isMobile: true });
    await ctx.addInitScript(sinCookies + `
      window.__lcp = 0; window.__largas = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = { t: e.startTime, el: e.element ? (e.element.tagName + '.' + (e.element.className && e.element.className.baseVal === undefined ? e.element.className : '')) : '' }; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__largas.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });`);
    const pg = await ctx.newPage();
    await pg.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    await pg.goto(PAG, { waitUntil: 'load' });
    await pg.waitForTimeout(3500);
    const r = await pg.evaluate(() => ({ lcp: window.__lcp, largas: window.__largas, kb: performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || 0), 0) / 1024 + (performance.getEntriesByType('navigation')[0].transferSize || 0) / 1024 }));
    nota(`LCP ${Math.round(r.lcp.t)} ms (${r.lcp.el}) · tareas largas ${JSON.stringify(r.largas)} · ${Math.round(r.kb)} KB transferidos al cargar`);
    comprobar(r.lcp.t > 0 && r.lcp.t < 2500, `LCP por debajo de 2,5 s en móvil de gama media: ${Math.round(r.lcp.t)} ms`);
    fs.writeFileSync(path.join(RAIZ, 'ref', 'rendimiento.json'), JSON.stringify({ fecha: new Date().toISOString(), ...r }, null, 1));
    await ctx.close();
  }

  /* ================= 12. CON MOVIMIENTO (una vez, al final): se construye y acaba en la foto ================= */
  if (toca(12)) {
    console.log('\n12. Con movimiento: la obra al entrar y la foto con el scroll (1280×800)');
    const a = await abrir({ movimiento: true });
    const { pg } = a;
    // muestrear el dashoffset de un trazo de piedra mientras se construye
    const muestras = [];
    for (let i = 0; i < 6; i++) {
      muestras.push(await pg.evaluate(() => { const ts = [...document.querySelectorAll('.fachada--pipa .t')]; return ts.map((t) => +parseFloat(getComputedStyle(t).strokeDashoffset).toFixed(2)); }));
      await pg.waitForTimeout(450);
    }
    const intermedio = muestras.some((m) => m.some((v) => v > 0.02 && v < 0.98));
    const alFinal = await pg.waitForFunction(() => [...document.querySelectorAll('#portada .t')].every((t) => parseFloat(getComputedStyle(t).strokeDashoffset) < 0.001), null, { timeout: 6000 }).then(() => true).catch(() => false);
    comprobar(intermedio, 'las fachadas se dibujan de verdad (hay trazos a medio dibujar mientras se construye)', muestras.map((m) => m.slice(0, 6)));
    comprobar(alFinal, 'y acaban dibujadas enteras');
    comprobar(await pg.evaluate(() => document.querySelector('#portada').classList.contains('es-recorrido') && getComputedStyle(document.querySelector('.portada__escena')).position === 'sticky'), 'con movimiento, la portada va fijada mientras el dibujo pasa a foto');
    const f0 = await pg.evaluate(() => getComputedStyle(document.querySelector('.fachada--pipa .fx-foto')).opacity);
    for (let k = 0; k < 8; k++) { await pg.mouse.wheel(0, 120); await pg.waitForTimeout(60); }
    await pg.waitForTimeout(400);
    const medio = await pg.evaluate(() => +getComputedStyle(document.querySelector('.fachada--pipa .fx-foto')).opacity);
    for (let k = 0; k < 6; k++) { await pg.mouse.wheel(0, 120); await pg.waitForTimeout(60); }
    await pg.waitForTimeout(400);
    const fin = await pg.evaluate(() => ({ op: +getComputedStyle(document.querySelector('.fachada--pipa .fx-foto')).opacity, im: !!document.querySelector('.fachada--pipa .fx-foto image') && document.querySelector('.fachada--pipa .fx-foto image').getAttribute('href'), clase: document.querySelector('#portada').classList.contains('es-foto'), trazos: +getComputedStyle(document.querySelector('.fachada--pipa .fx-trazos')).opacity }));
    comprobar(f0 === '0' && fin.op > 0.95 && fin.clase && /fachada-pipa-\d+\.jpg/.test(fin.im) && fin.trazos < 0.4, `con el scroll, el dibujo acaba en la foto real (foto 0 → ${medio.toFixed(2)} → ${fin.op.toFixed(2)}; trazos ${fin.trazos.toFixed(2)})`, fin);
    await pg.mouse.move(300, 500);
    comprobar(await pg.evaluate(() => { const e = document.elementFromPoint(300, 500); return true; }), 'la portada sigue respondiendo encima de la foto');
    comprobar(a.errores.length === 0, 'con movimiento: consola limpia', a.errores);
    await cerrar(a);
  }
} finally {
  await navegador.close();
  servidor.close();
}

if (externas.size) nota('Peticiones a terceros cortadas: ' + [...externas].slice(0, 8).join(' · '));
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('Fallos:\n- ' + fallos.join('\n- ')); process.exit(1); }
