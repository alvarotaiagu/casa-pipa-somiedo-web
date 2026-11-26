/* Comprobación de «A cuánto queda» (js/alrededor.js, agente Lugar). No hay WebGL: el mapa es SVG.
   1. Node: funciones puras (filtro por tiempo, vuelo del mapa, punto sobre la traza) y los datos de data/alrededor.json
      contra las respuestas de OSRM guardadas (ref/raw/lugar-cache/osrm/), la tabla de respaldo y los elementos de OSM.
   2. Navegador (un solo Chromium, 1280×800 y 390×844, escala 1, movimiento reducido): monta, origen Casa Pipa / Al
      Ablugo, filtro «20 minutos / Una hora / Medio día», los 16 sitios uno a uno (ficha = OSRM, carretera trazada,
      destino dentro del encuadre), el perfil con ratón, dedo y teclado, sin scroll horizontal, destruir(); con
      movimiento, el vuelo del mapa; sin JS, la tabla legible.
   Uso: node scripts/alrededor-prueba.mjs [--sin-navegador]   (puerto 8994; mira antes que no haya otra prueba) */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = +(process.env.PUERTO || 8994);
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');
const hm = (min) => (min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : ''));

console.log('1. funciones y datos');
const ctx = { URL, URLSearchParams, Math, console, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(lee('js/alrededor.js'), ctx);
const AL = ctx.Pipa.alrededor;
const D = JSON.parse(lee('data/alrededor.json')), LC = JSON.parse(lee('data/lugar-casas.json'));
ok(typeof AL.montar === 'function' && AL.FILTROS.map((f) => f.max).join() === '20,60,1000000000', 'Pipa.alrededor expone montar() y los tres filtros: 20 min, una hora, medio día');
const v0 = { cx: 0, cz: 0, w: 1000 }, v1 = { cx: 30000, cz: -40000, w: 8000 };
const a0 = AL.vuelo(v0, v1, 0), a1 = AL.vuelo(v0, v1, 1), am = AL.vuelo(v0, v1, 0.5);
ok(Math.abs(a0.w - 1000) < 1e-6 && Math.abs(a1.w - 8000) < 1e-6 && Math.abs(a1.cx - 30000) < 1e-6 && am.w > 8000, `el vuelo del mapa empieza y acaba en su sitio y se aleja a media travesía (ancho ${Math.round(am.w)} m)`);
const tz = [[0, 0], [100, 0], [100, 100]], Lz = AL.largoTraza(tz);
ok(Lz[2] === 200 && AL.puntoEn(tz, Lz, 0.75).join() === '100,50', 'un punto a una fracción de la traza');
ok(AL.cotaEn([[0, 100], [1, 200]], 0.5) === 150, 'la cota a un km del perfil');
const S = D.sitios;
ok(S.length === 16 && new Set(S.map((s) => s.id)).size === 16 && S.every((s) => /^(node|way)\/\d+$/.test(s.osm) && s.nombre && s.sub && Number.isFinite(s.lat) && Number.isFinite(s.cota)), `${S.length} sitios, cada uno con su elemento de OpenStreetMap: ` + S.map((s) => s.nombre).join(', '));
// cada cifra es la de la respuesta de OSRM guardada
let iguales = 0, mal = [];
for (const s of S) for (const o of ['pipa', 'ablugo']) {
  const f = path.join(RAIZ, 'ref/raw/lugar-cache/osrm', `coche-${o}-${s.id}.json`);
  if (!fs.existsSync(f)) { mal.push('sin ' + path.basename(f)); continue; }
  const r = JSON.parse(fs.readFileSync(f, 'utf8')).routes[0], d = s.desde[o];
  if (d.km === Math.round(r.distance / 100) / 10 && d.minutos === Math.max(1, Math.round(r.duration / 60))) iguales++; else mal.push(`${s.id}/${o}`);
}
ok(iguales === 32 && !mal.length, `las ${iguales} cifras (16 sitios × 2 casas) son las de OSRM, sin tocar` + (mal.length ? ' · MAL: ' + mal.join(', ') : ''));
ok(S.every((s) => ['pipa', 'ablugo'].every((o) => { const d = s.desde[o]; return d.traza.length >= 2 && d.perfil.length >= 5 && d.perfil.every((p, i) => !i || p[0] > d.perfil[i - 1][0]) && Math.abs(d.perfil[d.perfil.length - 1][0] - d.kmGeometria) < 0.01 && d.enganche < 60; })),
  'cada ruta trae su trazado, su perfil de altura (km crecientes hasta el final) y engancha con la carretera a menos de 60 m');
const cas = D.casas;
ok(cas.pipa.lat === LC.casas.pipa.lat && cas.ablugo.lon === LC.casas.ablugo.lon && D.entreCasas.km === LC.entreCasas.km && D.entreCasas.minutos === LC.entreCasas.minutos, 'los orígenes son las casas de data/lugar-casas.json, y las cifras entre ellas, las mismas (22,4 km, 29 min)');
const vg = S.find((s) => s.id === 'valle');
ok(vg.desde.pipa.km === 8.2 && vg.desde.ablugo.km === 30.4, `cambiar de casa cambia las cifras: Valle de Lago, ${coma(vg.desde.pipa.km)} km desde Casa Pipa y ${coma(vg.desde.ablugo.km)} km desde Al Ablugo`);
ok(S.filter((s) => s.desde.pipa.pie).map((s) => s.id).join() === 'recepcion,salud', 'a pie (desde Casa Pipa): el Centro de Recepción y el centro de salud');
const n20p = AL.filtrar(S, 'pipa', 20).length, n60p = AL.filtrar(S, 'pipa', 60).length, n20a = AL.filtrar(S, 'ablugo', 20).length, n60a = AL.filtrar(S, 'ablugo', 60).length;
ok(n20p > n20a && n60p >= n60a && AL.filtrar(S, 'pipa', 1e9).length === 16, `por tiempo: desde Casa Pipa ${n20p} sitios a menos de 20 min y ${n60p} a menos de una hora; desde Al Ablugo, ${n20a} y ${n60a}`);
const tabla = lee('scripts/alrededor-respaldo.html');
ok(S.every((s) => tabla.includes(s.nombre) && tabla.includes(coma(s.desde.pipa.km) + ' km · ' + s.desde.pipa.minutos + ' min') && tabla.includes(coma(s.desde.ablugo.km) + ' km · ' + s.desde.ablugo.minutos + ' min')), 'la tabla de respaldo (sin JS) lleva las mismas cifras');
const dimWebp = (f) => fs.statSync(path.join(RAIZ, 'img/lugar', f)).size;
ok(Object.values(D.relieve).every((r) => fs.existsSync(path.join(RAIZ, 'img/lugar', r.archivo))) && fs.statSync(path.join(RAIZ, 'data/alrededor.json')).size < 220000,
  `pesos: alrededor.json ${(fs.statSync(path.join(RAIZ, 'data/alrededor.json')).size / 1024).toFixed(0)} KB, relieve ${(dimWebp(D.relieve.lejos.archivo) / 1024).toFixed(0)} + ${(dimWebp(D.relieve.cerca.archivo) / 1024).toFixed(0)} KB`);
if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal (sin navegador)`); process.exit(fallos ? 1 : 0); }

console.log('2. en el navegador');
if (process.platform === 'win32' && !process.argv.includes('--aunque-haya-otra')) {
  const t = execSync('tasklist /FI "IMAGENAME eq chrome-headless-shell.exe" /NH', { encoding: 'utf8' });
  if (/chrome-headless-shell/i.test(t)) { console.log('  Hay otra prueba de Playwright en marcha. Espera a que acabe.'); process.exit(2); }
}
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), f = path.join(RAIZ, decodeURIComponent(u.pathname));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  if (f.endsWith('lugar-prueba.html')) { res.writeHead(200, { 'content-type': TIPOS['.html'] }); res.end(fs.readFileSync(f, 'utf8').replace('<!--RESPALDO--><p class="respaldo">Respaldo de Web: la tabla.</p>', tabla)); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((z) => srv.listen(PUERTO, z));
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html?solo-alrededor`;
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
try {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    console.log(`   ${w}×${h}`);
    const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: w < 500 });
    const page = await c.newPage(); const err = [];
    page.on('pageerror', (e) => err.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); }); page.on('requestfailed', (q) => err.push('falla ' + q.url()));
    let fuera = []; page.on('request', (q) => { if (!q.url().startsWith(`http://localhost:${PUERTO}/`)) fuera.push(q.url()); });
    await page.goto(URLP);
    await page.waitForFunction(() => window.__alr && document.querySelectorAll('.alr__item').length > 3);
    await page.locator('#alrededor').scrollIntoViewIfNeeded();
    const e0 = await page.evaluate(() => ({ est: window.__alr.estado(), items: [...document.querySelectorAll('.alr__item')].map((b) => b.dataset.id), orig: [...document.querySelectorAll('[data-o]')].map((b) => b.getAttribute('aria-pressed')),
      fil: [...document.querySelectorAll('[data-f]')].map((b) => b.textContent), ficha: document.querySelector('[data-a="ficha"]').textContent, ancho: document.documentElement.scrollWidth, vw: innerWidth,
      imgs: [...document.querySelectorAll('.alr__relieve image')].map((i) => i.getBBox().width > 0), mapa: document.querySelector('.alr__mapa').getBoundingClientRect().height }));
    const lista0 = AL.filtrar(S, 'pipa', 60).map((s) => s.id);
    ok(e0.est.origen === 'pipa' && e0.est.filtro === 'hora' && e0.orig.join() === 'true,false' && e0.items.join() === lista0.join(), `al montar: desde Casa Pipa, «Una hora»: ${e0.items.length} sitios del más cercano al más lejano`);
    ok(e0.est.sel === 'valle' && /Valle de Lago/.test(e0.ficha) && e0.ficha.includes(coma(vg.desde.pipa.km)) && e0.ficha.includes(hm(vg.desde.pipa.minutos)), `elegido de entrada: Valle de Lago, ${coma(vg.desde.pipa.km)} km y ${hm(vg.desde.pipa.minutos)}`);
    ok(e0.fil.join(' | ').includes(n20p + ' sitios') && e0.fil.join(' | ').includes('16 sitios') && e0.imgs.every(Boolean) && e0.mapa > 200, `los filtros dicen cuántos sitios entran (${e0.fil.join(' | ')}); el relieve del IGN está cargado`);
    ok(e0.ancho <= e0.vw, `sin scroll horizontal (${e0.ancho} ≤ ${e0.vw})`);
    // los 16 sitios, uno a uno, desde las dos casas
    let buenos = 0; const malos = [];
    for (const o of ['pipa', 'ablugo']) {
      await page.evaluate((o) => { document.querySelector('[data-o="' + o + '"]').click(); document.querySelector('[data-f="dia"]').click(); }, o);
      for (const s of S) {
        const r = await page.evaluate((id) => {
          document.querySelector('.alr__item[data-id="' + id + '"]').click();
          const e = window.__alr.estado(), vb = document.querySelector('.alr__svg').viewBox.baseVal, f = document.querySelector('[data-a="ficha"]');
          const g = document.querySelector('.alr__sitio[data-id="' + id + '"] circle'), x = +g.getAttribute('cx'), z = +g.getAttribute('cy');
          return { e, dentro: x > vb.x && x < vb.x + vb.width && z > vb.y && z < vb.y + vb.height, ficha: f.textContent, pulsado: document.querySelector('.alr__item[data-id="' + id + '"]').getAttribute('aria-pressed'), ruta: document.querySelector('.alr__ruta').getTotalLength(), dash: getComputedStyle(document.querySelector('.alr__ruta')).strokeDashoffset };
        }, s.id);
        const d = s.desde[o];
        const bueno = r.e.sel === s.id && r.e.cifras.km === d.km && r.e.cifras.minutos === d.minutos && r.ficha.includes(coma(d.km)) && r.ficha.includes(hm(d.minutos)) && r.dentro && r.pulsado === 'true' && r.ruta > 50 && parseFloat(r.dash) === 0;
        if (bueno) buenos++; else malos.push(`${o}/${s.id} ${JSON.stringify({ c: r.e.cifras, dentro: r.dentro, ruta: r.ruta, dash: r.dash })}`);
      }
    }
    ok(buenos === 32, `los 16 sitios desde las dos casas: ficha con los km y minutos de OSRM, carretera trazada entera (movimiento reducido), destino dentro del mapa (${buenos}/32)` + (malos.length ? ' · MAL: ' + malos.slice(0, 3).join(' | ') : ''));
    // cambiar de casa con un sitio elegido cambia cifras y ruta
    const cmb = await page.evaluate(() => {
      document.querySelector('.alr__item[data-id="valle"]').click(); document.querySelector('[data-o="pipa"]').click();
      const a = { e: window.__alr.estado(), d: document.querySelector('.alr__ruta').getAttribute('d') };
      document.querySelector('[data-o="ablugo"]').click();
      const b = { e: window.__alr.estado(), d: document.querySelector('.alr__ruta').getAttribute('d'), orig: document.querySelector('[data-a="mapa"]').closest('.alr-mod').dataset.origen, vivo: document.querySelector('[data-a="vivo"]').textContent };
      return { a, b };
    });
    ok(cmb.a.e.cifras.km === vg.desde.pipa.km && cmb.b.e.cifras.km === vg.desde.ablugo.km && cmb.a.d !== cmb.b.d && cmb.b.orig === 'ablugo' && /Desde Al Ablugo/.test(cmb.b.vivo), `cambiar el origen con Valle de Lago elegido: ${coma(cmb.a.e.cifras.km)} → ${coma(cmb.b.e.cifras.km)} km, otra carretera dibujada; se anuncia: «${cmb.b.vivo}»`);
    // el filtro por tiempo
    const fl = await page.evaluate(() => {
      document.querySelector('[data-o="pipa"]').click(); document.querySelector('[data-f="veinte"]').click();
      const a = [...document.querySelectorAll('.alr__item')].map((b) => b.dataset.id), fueraMapa = document.querySelectorAll('.alr__sitio.es-fuera').length, e = window.__alr.estado();
      document.querySelector('[data-f="dia"]').click(); const b = document.querySelectorAll('.alr__item').length;
      return { a, fueraMapa, sel: e.sel, b };
    });
    ok(fl.a.join() === AL.filtrar(S, 'pipa', 20).map((s) => s.id).join() && fl.fueraMapa === 16 - fl.a.length && fl.a.includes(fl.sel) && fl.b === 16, `«20 minutos» desde Casa Pipa: ${fl.a.length} sitios (${fl.a.join(', ')}); los demás se apagan en el mapa y el elegido pasa a uno que entra (${fl.sel})`);
    const vac = await page.evaluate(() => {
      document.querySelector('[data-o="ablugo"]').click(); document.querySelector('[data-f="veinte"]').click();
      const r = { vacio: (document.querySelector('.alr__vacio') || {}).textContent || '', items: document.querySelectorAll('.alr__item').length, ficha: document.querySelector('[data-a="ficha"]').hidden, ruta: document.querySelector('.alr__ruta').getAttribute('d'), sel: window.__alr.estado().sel };
      document.querySelector('[data-o="pipa"]').click(); document.querySelector('[data-f="dia"]').click();
      return r;
    });
    ok(n20a > 0 || (vac.items === 0 && /Corés está arriba, a 29 min de Pola/.test(vac.vacio) && vac.ficha && vac.ruta === '' && vac.sel === null), `desde Al Ablugo no hay nada a menos de 20 min: lo dice («${vac.vacio.slice(0, 80)}…»), sin ficha ni carretera`);
    // el perfil: teclado, ratón o dedo
    const pr = await page.evaluate(() => {
      document.querySelector('.alr__item[data-id="saliencia"]').click();
      const p = document.querySelector('[data-a="perfil"]'); p.focus();
      const k = (key, sh) => p.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: !!sh, bubbles: true }));
      k('ArrowRight'); k('ArrowRight'); const a = +p.getAttribute('aria-valuenow'); k('ArrowRight', true); const b = +p.getAttribute('aria-valuenow'); k('End'); const c = +p.getAttribute('aria-valuenow');
      const t = p.getAttribute('aria-valuetext'), pt = document.querySelector('.alr__punto'), vb = document.querySelector('.alr__svg').viewBox.baseVal, x = +pt.getAttribute('cx'), z = +pt.getAttribute('cy');
      const r = p.querySelector('svg').getBoundingClientRect();
      p.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width / 2, clientY: r.top + 20, bubbles: true, pointerId: 1 }));
      const d = +p.getAttribute('aria-valuenow');
      return { foco: document.activeElement === p, rol: p.getAttribute('role'), a, b, c, max: +p.getAttribute('aria-valuemax'), t, visible: getComputedStyle(pt.parentNode).display !== 'none', dentro: x > vb.x && x < vb.x + vb.width && z > vb.y && z < vb.y + vb.height, d, lee: document.querySelector('[data-a="plee"]').textContent };
    });
    const sal = S.find((s) => s.id === 'saliencia').desde.pipa;
    ok(pr.foco && pr.rol === 'slider' && Math.abs(pr.a - 0.2) < 1e-6 && Math.abs(pr.b - 1.2) < 1e-6 && Math.abs(pr.c - pr.max) < 1e-6 && /^km [\d,]+ de [\d,]+ · [\d.]+ m$/.test(pr.t) && pr.visible && pr.dentro && Math.abs(pr.d - pr.max / 2) < pr.max * 0.04,
      `perfil de la subida a la Farrapona (sube ${sal.sube} m, de ${sal.cotaMin} a ${sal.cotaMax} m): flechas de 100 m, Mayús 1 km, Fin; con el dedo a la mitad; el punto se marca en el mapa · «${pr.lee}»`);
    // teclado en los mandos: son botones de verdad (Enter)
    const kb = await page.evaluate(() => { const b = document.querySelector('.alr__item[data-id="veigas"]'); b.focus(); return document.activeElement === b && b.tagName === 'BUTTON' && document.querySelector('[data-o="ablugo"]').tagName === 'BUTTON'; });
    await page.keyboard.press('Enter');
    const kb2 = await page.evaluate(() => window.__alr.estado().sel);
    ok(kb && kb2 === 'veigas', 'con el teclado: los sitios, las casas y los filtros son botones (Enter elige Veigas)');
    const fin = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, vw: innerWidth }));
    ok(fin.ancho <= fin.vw && fuera.length === 0, `sin scroll horizontal y sin pedir nada fuera de la web (${fuera.length} peticiones a terceros)`);
    if (w === 1280) {
      const des = await page.evaluate(() => { window.__alr.destruir(); const el = document.querySelector('[data-modulo="alrededor"]'); return { tabla: !!el.querySelector('table.alr-tabla'), clase: el.classList.contains('alr-mod') }; });
      ok(des.tabla && !des.clase, 'destruir() repone la tabla de respaldo');
    }
    ok(err.length === 0, 'sin errores en consola' + (err.length ? ': ' + err.join(' | ') : ''));
    await c.close();
  }
  // con movimiento: el mapa vuela y la carretera se traza
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    const page = await c.newPage();
    await page.goto(URLP); await page.waitForFunction(() => window.__alr && document.querySelectorAll('.alr__item').length > 3);
    await page.locator('#alrededor').scrollIntoViewIfNeeded();
    const v = await page.evaluate(async () => {
      document.querySelector('[data-f="dia"]').click(); await new Promise((z) => setTimeout(z, 1900));
      const w0 = window.__alr.estado().vista.w;
      document.querySelector('.alr__item[data-id="aeropuerto"]').click();
      await new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(z)));
      const vuela = window.__alr.estado().volando, dash = parseFloat(getComputedStyle(document.querySelector('.alr__ruta')).strokeDashoffset);
      await new Promise((z) => setTimeout(z, 2200));
      return { vuela, dash, quieto: !window.__alr.estado().volando, w0, w1: window.__alr.estado().vista.w, dashFin: parseFloat(getComputedStyle(document.querySelector('.alr__ruta')).strokeDashoffset) };
    });
    ok(v.vuela && v.dash > 0.3 && v.quieto && v.w1 > v.w0 * 3 && v.dashFin < 0.01, `con movimiento: el mapa vuela del Pigüeña al aeropuerto (de ${Math.round(v.w0 / 1000)} a ${Math.round(v.w1 / 1000)} km de ancho) y la carretera se va trazando (${v.dash.toFixed(2)} → ${v.dashFin.toFixed(2)})`);
    await c.close();
  }
  // sin JS: la tabla legible
  {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, javaScriptEnabled: false });
    const page = await c.newPage(); await page.goto(URLP);
    const t = await page.evaluate(() => { const tb = document.querySelector('[data-modulo="alrededor"] table'); return tb ? { filas: tb.querySelectorAll('tbody tr').length, texto: tb.textContent, ancho: document.documentElement.scrollWidth } : null; });
    ok(t && t.filas === 16 && t.texto.includes('Valle de Lago') && t.texto.includes(coma(vg.desde.pipa.km) + ' km') && t.ancho <= 390, 'sin JS se lee la tabla: 16 sitios con las cifras desde las dos casas, sin scroll horizontal a 390 px');
    await c.close();
  }
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
