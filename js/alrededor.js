/* ------------------------------------------------------------------
   Pipa Somiedo · alrededor.js · «A cuánto queda» (agente Lugar)
   window.Pipa.alrededor.montar(el, { movimiento, densidad, webgl }) → { listo, destruir(), elegir(id), origen(o), filtro(f), estado() }

   Un mapa propio sobre el relieve real (MDT05/MDT25 del IGN, sombreado) con los
   sitios de alrededor. Se elige desde qué casa se sale (Casa Pipa, en Pola, o Al
   Ablugo, en Corés) y cuánto tiempo hay («20 minutos», «una hora», «medio día»);
   al elegir un sitio, el mapa vuela hasta él, se dibuja la carretera real (OSRM
   sobre OpenStreetMap) y la ficha da km, minutos, carreteras y el perfil de
   altura, que se recorre con el ratón, el dedo o las flechas.
   Ninguna cifra se calcula aquí: todas salen de data/alrededor.json
   (scripts/alrededor-datos.py). No pide nada a terceros: el mapa es propio.
   El HTML que trae `el` es el respaldo (la tabla legible): se repone al destruir.
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var A = (window.Pipa = window.Pipa || {});
  if (A.alrededor && A.alrededor.montar) return;

  var SCRIPT = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (typeof location !== 'undefined' ? new URL('./', location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';
  var DATOS = RAIZ + 'data/alrededor.json' + VER;
  var IMG = RAIZ + 'img/lugar/';
  var NS = 'http://www.w3.org/2000/svg';

  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var miles = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var hm = function (min) { if (min < 60) return min + ' min'; var h = Math.floor(min / 60), m = min % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); };
  var FILTROS = [
    { id: 'veinte', txt: '20 minutos', max: 20 },
    { id: 'hora', txt: 'Una hora', max: 60 },
    { id: 'dia', txt: 'Medio día', max: 1e9 },
  ];
  var TIPOS = { servicio: 'Servicios', pueblo: 'Pueblos', naturaleza: 'Naturaleza', ciudad: 'Villas y ciudad', viaje: 'Viaje' };

  /* lo que se puede probar sin navegador */
  function filtrar(sitios, origen, max) {
    return sitios.filter(function (s) { return s.desde[origen].minutos <= max; })
      .sort(function (a, b) { return a.desde[origen].minutos - b.desde[origen].minutos || a.desde[origen].km - b.desde[origen].km; });
  }
  function caja(puntos, pad) {
    var x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    puntos.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
    var w = Math.max(x1 - x0, 600), h = Math.max(z1 - z0, 600), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    return { cx: cx, cz: cz, w: w * (1 + pad), h: h * (1 + pad) };
  }
  // una vista (centro y ancho) que encaje la caja en un marco de proporción `asp` (ancho/alto)
  function encaja(c, asp) { var w = Math.max(c.w, c.h * asp); return { cx: c.cx, cz: c.cz, w: w }; }
  // vuelo entre dos vistas: el centro se mueve en línea y el ancho sube y baja (se aleja a media travesía si hace falta)
  function vuelo(a, b, t) {
    var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    var d = Math.hypot(b.cx - a.cx, b.cz - a.cz), wMax = Math.max(a.w, b.w, d * 1.1);
    var lw = Math.log(a.w) + (Math.log(b.w) - Math.log(a.w)) * e;
    if (wMax > Math.max(a.w, b.w)) lw += (Math.log(wMax) - Math.log(Math.max(a.w, b.w))) * Math.sin(Math.PI * e);
    return { cx: a.cx + (b.cx - a.cx) * e, cz: a.cz + (b.cz - a.cz) * e, w: Math.exp(lw) };
  }
  function largoTraza(t) { var L = [0]; for (var i = 1; i < t.length; i++) L.push(L[i - 1] + Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1])); return L; }
  function puntoEn(t, L, f) {
    var d = lim(f, 0, 1) * L[L.length - 1], i = 1;
    while (i < L.length - 1 && L[i] < d) i++;
    var a = t[i - 1], b = t[i], s = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
  }
  function cotaEn(perfil, km) {
    if (km <= perfil[0][0]) return perfil[0][1];
    for (var i = 1; i < perfil.length; i++) if (perfil[i][0] >= km) { var a = perfil[i - 1], b = perfil[i]; return a[1] + (b[1] - a[1]) * (km - a[0]) / Math.max(1e-6, b[0] - a[0]); }
    return perfil[perfil.length - 1][1];
  }

  function montar(el, opciones) {
    opciones = opciones || {};
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var respaldo = el.innerHTML;
    var est = { origen: 'pipa', filtro: 'hora', sel: null, km: 0, destruido: false, vista: null, volando: false };
    var escuchas = [], raf = 0, D = null;
    var escucha = function (o, ev, fn, op) { o.addEventListener(ev, fn, op); escuchas.push(function () { o.removeEventListener(ev, fn, op); }); };

    var listo = fetch(DATOS).then(function (r) { if (!r.ok) throw new Error('alrededor.json ' + r.status); return r.json(); }).then(function (d) {
      if (est.destruido) return;
      D = d; construir();
    });
    listo.catch(function (e) { console.warn('Alrededor: sin datos; se queda la tabla', e); });

    var $ = function (k) { return el.querySelector('[data-a="' + k + '"]'); };
    var svg, gRelieve, gRutas, gSitios, gCasas, gMarca, ruta, rutaPie, marcaPunto, mpp = 1;

    function construir() {
      el.classList.add('alr-mod');
      el.innerHTML =
        '<div class="alr">' +
          '<div class="alr__mapa-caja"><div class="alr__mapa" data-a="mapa"></div>' +
            '<p class="alr__escala" data-a="escala" aria-hidden="true"><span data-a="escalaBarra"></span><b data-a="escalaTxt"></b></p></div>' +
          '<div class="alr__mandos">' +
            '<fieldset class="alr__grupo"><legend>Salgo desde</legend><div class="alr__origenes" data-a="origenes">' +
              ['pipa', 'ablugo'].map(function (k) { var c = D.casas[k]; return '<button type="button" class="alr__origen es-' + k + '" data-o="' + k + '" aria-pressed="false"><b>' + esc(c.nombre) + '</b><span>' + esc(c.lugar) + ' · ' + c.cota + ' m</span></button>'; }).join('') +
            '</div></fieldset>' +
            '<fieldset class="alr__grupo"><legend>Tengo</legend><div class="alr__filtros" data-a="filtros">' +
              FILTROS.map(function (f) { return '<button type="button" class="alr__filtro" data-f="' + f.id + '" aria-pressed="false"><b>' + f.txt + '</b><span data-n="' + f.id + '"></span></button>'; }).join('') +
            '</div></fieldset>' +
            '<p class="alr__sr" aria-live="polite" data-a="vivo"></p>' +
            '<ol class="alr__lista" data-a="lista" aria-label="Sitios, del más cercano al más lejano en coche"></ol>' +
            '<div class="alr__ficha" data-a="ficha" hidden></div>' +
          '</div>' +
        '</div>' +
        '<p class="alr__fuente">Distancias y tiempos en coche de OSRM sobre © colaboradores de OpenStreetMap (ODbL), de la puerta de cada casa al sitio; son tiempos teóricos, sin tráfico ni paradas: en las carreteras de montaña se tarda algo más. A pie, routing.openstreetmap.de. Relieve sombreado y cotas: MDT05 y MDT25 del IGN (CC BY 4.0). Casas: Catastro. Fecha de los cálculos: ' + esc(D.fecha) + '.</p>';
      // el mapa
      var cont = $('mapa');
      svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'alr__svg'); svg.setAttribute('role', 'img'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.setAttribute('aria-label', 'Mapa de Somiedo y alrededores sobre el relieve real, con el norte arriba. Se ve la carretera al sitio elegido.');
      cont.appendChild(svg);
      gRelieve = nodo('g', { 'class': 'alr__relieve' }, svg);
      ['lejos', 'cerca'].forEach(function (k) {
        var r = D.relieve[k];
        nodo('image', { href: IMG + r.archivo + VER, x: r.x0, y: r.z0, width: r.x1 - r.x0, height: r.z1 - r.z0, preserveAspectRatio: 'none', 'class': 'alr__img-' + k }, gRelieve);
      });
      gRutas = nodo('g', { 'class': 'alr__rutas' }, svg);
      rutaPie = nodo('path', { 'class': 'alr__ruta-pie', d: '' }, gRutas);
      nodo('path', { 'class': 'alr__ruta-sombra', d: '', 'data-a': 'sombra' }, gRutas);
      ruta = nodo('path', { 'class': 'alr__ruta', d: '', pathLength: 1 }, gRutas);
      gSitios = nodo('g', { 'class': 'alr__sitios' }, svg);
      gCasas = nodo('g', { 'class': 'alr__casas' }, svg);
      gMarca = nodo('g', { 'class': 'alr__marca' }, svg);
      marcaPunto = nodo('circle', { r: 1, cx: 0, cy: 0, 'class': 'alr__punto' }, gMarca); gMarca.style.display = 'none';
      D.sitios.forEach(function (s) {
        var g = nodo('g', { 'class': 'alr__sitio es-' + s.tipo, 'data-id': s.id }, gSitios);
        nodo('circle', { cx: s.x, cy: s.z, r: 1 }, g);
        var t = nodo('text', { x: s.x, y: s.z }, g); t.textContent = s.nombre;
        s._g = g; s._t = t;
      });
      ['pipa', 'ablugo'].forEach(function (k) {
        var c = D.casas[k], g = nodo('g', { 'class': 'alr__casa es-' + k, 'data-k': k }, gCasas);
        nodo('rect', { x: c.x, y: c.z, width: 1, height: 1 }, g);
        var t = nodo('text', { x: c.x, y: c.z }, g); t.textContent = c.nombre;
        D.casas[k]._g = g; D.casas[k]._t = t;
      });
      escucha($('origenes'), 'click', function (e) { var b = e.target.closest('[data-o]'); if (b) ponOrigen(b.dataset.o); });
      escucha($('filtros'), 'click', function (e) { var b = e.target.closest('[data-f]'); if (b) ponFiltro(b.dataset.f); });
      escucha($('lista'), 'click', function (e) { var b = e.target.closest('[data-id]'); if (b) elegir(b.dataset.id, true); });
      escucha(svg, 'click', function (e) { var g = e.target.closest('.alr__sitio'); if (g && !g.classList.contains('es-fuera')) elegir(g.dataset.id, false); });
      var ro = new ResizeObserver(function () { if (est.vista) pinta(est.vista); });
      ro.observe(cont); escuchas.push(function () { ro.disconnect(); });
      ponOrigen('pipa', true); ponFiltro('hora', true);
      elegir('valle', false, true);
    }
    function nodo(tag, at, padre) { var n = document.createElementNS(NS, tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); if (padre) padre.appendChild(n); return n; }

    /* ---------- la vista del mapa ---------- */
    function aspecto() { var r = $('mapa').getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r.width / r.height : 1.2; }
    function pinta(v) {
      est.vista = v;
      var asp = aspecto(), h = v.w / asp;
      svg.setAttribute('viewBox', (v.cx - v.w / 2).toFixed(1) + ' ' + (v.cz - h / 2).toFixed(1) + ' ' + v.w.toFixed(1) + ' ' + h.toFixed(1));
      var px = $('mapa').getBoundingClientRect().width || 600;
      mpp = v.w / px;                                         // metros por píxel de pantalla
      // marcas y letras al mismo tamaño en pantalla, se acerque o se aleje
      D.sitios.forEach(function (s) { s._g.firstChild.setAttribute('r', (s.id === est.sel ? 7 : 4.6) * mpp); s._t.setAttribute('x', s.x + 9 * mpp); s._t.setAttribute('y', s.z + 4.2 * mpp); s._t.style.fontSize = (12.5 * mpp) + 'px'; });
      ['pipa', 'ablugo'].forEach(function (k) { var c = D.casas[k], l = (k === est.origen ? 15 : 11) * mpp; var r = c._g.firstChild; r.setAttribute('x', c.x - l / 2); r.setAttribute('y', c.z - l / 2); r.setAttribute('width', l); r.setAttribute('height', l); c._t.setAttribute('x', c.x + 11 * mpp); c._t.setAttribute('y', c.z - 9 * mpp); c._t.style.fontSize = (13.5 * mpp) + 'px'; });
      marcaPunto.setAttribute('r', 6.5 * mpp);
      ruta.style.strokeWidth = (4.5 * mpp) + 'px'; $('sombra').style.strokeWidth = (9 * mpp) + 'px';
      rutaPie.style.strokeWidth = (2.4 * mpp) + 'px'; rutaPie.style.strokeDasharray = (1.2 * mpp) + ' ' + (6 * mpp);
      rotulos();
      // escala gráfica: un número redondo que ocupe ~90 px
      var obj = 90 * mpp, pasos = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000], m = pasos[0];
      pasos.forEach(function (p) { if (p <= obj) m = p; });
      $('escalaBarra').style.width = (m / mpp).toFixed(0) + 'px'; $('escalaTxt').textContent = m >= 1000 ? (m / 1000) + ' km' : m + ' m';
    }
    // los rótulos de los sitios: solo los que caben sin pisarse (el elegido y las casas, siempre)
    function rotulos() {
      var cajas = [], vb = svg.viewBox.baseVal;
      var dentro = function (x, z) { return x > vb.x && x < vb.x + vb.width && z > vb.y && z < vb.y + vb.height; };
      var poner = function (t, x, z, largo, siempre) {
        var b = { x0: x, x1: x + largo * mpp, z0: z - 14 * mpp, z1: z + 4 * mpp };
        var pisa = cajas.some(function (c) { return b.x0 < c.x1 && b.x1 > c.x0 && b.z0 < c.z1 && b.z1 > c.z0; });
        var ok = siempre || (!pisa && dentro(x, z));
        t.style.display = ok ? '' : 'none'; if (ok) cajas.push(b);
      };
      ['pipa', 'ablugo'].forEach(function (k) { var c = D.casas[k]; poner(c._t, c.x + 11 * mpp, c.z - 9 * mpp, c.nombre.length * 8.2 + 8, true); });
      var lista = D.sitios.slice().sort(function (a, b) { return (b.id === est.sel) - (a.id === est.sel) || a.desde[est.origen].minutos - b.desde[est.origen].minutos; });
      lista.forEach(function (s) { if (s._g.classList.contains('es-fuera') && s.id !== est.sel) { s._t.style.display = 'none'; return; } poner(s._t, s.x + 9 * mpp, s.z + 4 * mpp, s.nombre.length * 7.2 + 6, s.id === est.sel); });
    }
    function irA(v, rapido) {
      cancelAnimationFrame(raf); raf = 0;
      if (reduce || rapido || !est.vista) { est.volando = false; pinta(v); return; }
      var a = est.vista, t0 = performance.now(), dur = lim(700 + Math.log2(Math.max(a.w, v.w) / Math.min(a.w, v.w) + 1) * 220 + Math.hypot(v.cx - a.cx, v.cz - a.cz) / Math.max(a.w, v.w) * 300, 700, 1700);
      est.volando = true;
      var paso = function (t) {
        var f = lim((t - t0) / dur, 0, 1);
        pinta(vuelo(a, v, f));
        if (f < 1 && !est.destruido) raf = requestAnimationFrame(paso); else { raf = 0; est.volando = false; }
      };
      raf = requestAnimationFrame(paso);
    }

    /* ---------- mandos ---------- */
    function ponOrigen(o, inicial) {
      est.origen = o;
      [].forEach.call(el.querySelectorAll('[data-o]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.o === o)); });
      ['pipa', 'ablugo'].forEach(function (k) { D.casas[k]._g.classList.toggle('es-origen', k === o); });
      el.dataset.origen = o;
      lista();
      if (!inicial) {
        var s = sitio(est.sel);
        $('vivo').textContent = 'Desde ' + D.casas[o].nombre + '.' + (s ? ' ' + s.nombre + ': ' + coma(s.desde[o].km) + ' km, ' + hm(s.desde[o].minutos) + '.' : '');
        if (s && !visible(s)) { var f = filtrados()[0]; est.sel = null; if (f) elegir(f.id, false); else ninguno(); } else if (s) elegir(s.id, false, false, true);
      }
    }
    function ponFiltro(f, inicial) {
      est.filtro = f;
      [].forEach.call(el.querySelectorAll('[data-f]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === f)); });
      lista();
      if (!inicial) {
        var fl = filtrados();
        $('vivo').textContent = fl.length + ' sitios a menos de ' + FILTROS.filter(function (x) { return x.id === f; })[0].txt.toLowerCase() + ' en coche desde ' + D.casas[est.origen].nombre + '.';
        if (f === 'dia') $('vivo').textContent = 'Todos los sitios: ' + fl.length + '.';
        var s = sitio(est.sel);
        if (!s || !visible(s)) { if (fl.length) elegir(fl[fl.length - 1].id, false); else ninguno(); }
        else irA(vistaDe(s), false);
      }
    }
    // ningún sitio entra en el filtro: sin ficha ni carretera, y el mapa enseña las dos casas
    function ninguno() {
      est.sel = null; ficha(null); ruta.setAttribute('d', ''); $('sombra').setAttribute('d', ''); rutaPie.setAttribute('d', '');
      D.sitios.forEach(function (x) { x._g.classList.remove('es-elegido'); });
      irA(encaja(caja([[D.casas.pipa.x, D.casas.pipa.z], [D.casas.ablugo.x, D.casas.ablugo.z]], 0.5), aspecto()), false);
    }
    function maxFiltro() { return FILTROS.filter(function (x) { return x.id === est.filtro; })[0].max; }
    function filtrados() { return filtrar(D.sitios, est.origen, maxFiltro()); }
    function visible(s) { return s.desde[est.origen].minutos <= maxFiltro(); }
    function sitio(id) { return D && D.sitios.filter(function (s) { return s.id === id; })[0]; }
    function lista() {
      var fl = filtrados(), maxMin = Math.max.apply(null, fl.map(function (s) { return s.desde[est.origen].minutos; }).concat([20]));
      FILTROS.forEach(function (f) { var n = filtrar(D.sitios, est.origen, f.max).length; el.querySelector('[data-n="' + f.id + '"]').textContent = n + (n === 1 ? ' sitio' : ' sitios'); });
      $('lista').innerHTML = fl.map(function (s) {
        var r = s.desde[est.origen];
        return '<li><button type="button" class="alr__item es-' + s.tipo + '" data-id="' + s.id + '" aria-pressed="' + (s.id === est.sel) + '">' +
          '<span class="alr__item-tit"><b>' + esc(s.nombre) + '</b><small>' + esc(s.sub) + '</small></span>' +
          '<span class="alr__item-cif"><b>' + hm(r.minutos) + '</b><small>' + coma(r.km) + ' km</small></span>' +
          '<span class="alr__barra" aria-hidden="true"><i style="width:' + (r.minutos / maxMin * 100).toFixed(1) + '%"></i></span></button></li>';
      }).join('') || '<li class="alr__vacio">Desde ' + esc(D.casas[est.origen].nombre) + ' no queda ninguno de estos sitios a menos de ' + FILTROS.filter(function (x) { return x.id === est.filtro; })[0].txt.toLowerCase() + ' en coche: ' + esc(D.casas[est.origen].lugar) + ' está arriba, a ' + D.entreCasas.minutos + ' min de Pola. Prueba con «Una hora».</li>';
      D.sitios.forEach(function (s) { s._g.classList.toggle('es-fuera', !visible(s)); });
      if (est.vista) rotulos();
    }
    function vistaDe(s) {
      var r = s.desde[est.origen], o = D.casas[est.origen];
      var pts = r.traza.concat([[o.x, o.z], [s.x, s.z]]);
      return encaja(caja(pts, 0.28), aspecto());
    }

    /* ---------- elegir un sitio: vuelo, carretera y ficha ---------- */
    function elegir(id, desdeLista, inicial, mismo) {
      var s = sitio(id); if (!s) return;
      if (!visible(s)) { ponFiltro('dia', true); lista(); }
      est.sel = id;
      [].forEach.call(el.querySelectorAll('.alr__item'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
      D.sitios.forEach(function (x) { x._g.classList.toggle('es-elegido', x.id === id); });
      var r = s.desde[est.origen];
      var d = r.traza.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(0) + ' ' + p[1].toFixed(0); }).join('');
      ruta.setAttribute('d', d); $('sombra').setAttribute('d', d);
      rutaPie.setAttribute('d', r.pie ? r.pie.traza.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(0) + ' ' + p[1].toFixed(0); }).join('') : '');
      // la carretera se traza (en movimiento reducido sale entera)
      ruta.classList.remove('es-trazada'); ruta.style.transition = 'none'; ruta.style.strokeDashoffset = reduce ? '0' : '1';
      void ruta.getBoundingClientRect();
      ruta.style.transition = ''; requestAnimationFrame(function () { ruta.style.strokeDashoffset = '0'; ruta.classList.add('es-trazada'); });
      ficha(s);
      irA(vistaDe(s), !!inicial);
      if (!inicial && !mismo) $('vivo').textContent = s.nombre + ': ' + coma(r.km) + ' km y ' + hm(r.minutos) + ' en coche desde ' + D.casas[est.origen].nombre + '.';
      if (desdeLista && matchMedia('(max-width: 900px)').matches) { var f = $('ficha'); if (f.getBoundingClientRect().top > innerHeight) f.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
    }
    function ficha(s) {
      var f = $('ficha');
      if (!s) { f.hidden = true; gMarca.style.display = 'none'; return; }
      var o = D.casas[est.origen], r = s.desde[est.origen], otra = est.origen === 'pipa' ? 'ablugo' : 'pipa', r2 = s.desde[otra];
      var maps = 'https://www.google.com/maps/dir/?api=1&origin=' + o.lat + ',' + o.lon + '&destination=' + s.lat + ',' + s.lon + '&travelmode=driving';
      var P = r.perfil, kmF = P[P.length - 1][0], c0 = Math.min.apply(null, P.map(function (p) { return p[1]; })), c1 = Math.max.apply(null, P.map(function (p) { return p[1]; }));
      var W = 600, H = 150, mi = 4, ma = 16, mb = 22, rng = Math.max(c1 - c0, 60);
      var X = function (k) { return mi + (W - 2 * mi) * k / kmF; }, Y = function (c) { return H - mb - (H - ma - mb) * (c - c0) / rng; };
      var lin = P.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('');
      f.hidden = false;
      f.innerHTML =
        '<h3 class="alr__ficha-tit">' + esc(s.nombre) + '<small>' + esc(s.sub) + '</small></h3>' +
        '<p class="alr__ficha-cif"><span><b>' + hm(r.minutos) + '</b><small>en coche</small></span><span><b>' + coma(r.km) + '</b><small>km</small></span>' +
          '<span><b>' + miles(s.cota) + '</b><small>m de altura</small></span><span><b>' + coma(r.recta) + '</b><small>km en línea recta</small></span></p>' +
        '<p class="alr__ficha-txt">Desde ' + esc(o.nombre) + ' (' + esc(o.lugar) + ')' + (r.carreteras.length ? ', por la ' + esc(r.carreteras.join(', la ')) : '') + '. Sube ' + miles(r.sube) + ' m y baja ' + miles(r.baja) + ' m por el camino.' +
          (r.pie ? ' <b class="alr__pie">Andando: ' + coma(r.pie.km) + ' km, unos ' + r.pie.minutos + ' min.</b>' : '') +
          ' Desde ' + esc(D.casas[otra].nombre) + ': ' + coma(r2.km) + ' km, ' + hm(r2.minutos) + '.</p>' +
        '<div class="alr__perfil">' +
          '<div class="alr__perfil-caja" tabindex="0" role="slider" data-a="perfil" aria-label="Perfil de altura de la carretera a ' + esc(s.nombre) + '" aria-valuemin="0" aria-valuemax="' + kmF.toFixed(1) + '" aria-valuenow="0">' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path class="alr__perfil-area" d="' + lin + 'L' + X(kmF) + ' ' + (H - mb) + 'L' + X(0) + ' ' + (H - mb) + 'Z"/><path class="alr__perfil-linea" d="' + lin + '"/>' +
            '<line class="alr__perfil-cur" data-a="pcur" x1="0" x2="0" y1="' + ma + '" y2="' + (H - mb) + '"/></svg>' +
            '<span class="alr__perfil-max">' + miles(c1) + ' m</span><span class="alr__perfil-min">' + miles(c0) + ' m</span>' +
            '<span class="alr__perfil-ini">' + esc(o.lugar) + '</span><span class="alr__perfil-fin">' + esc(s.nombre) + '</span>' +
          '</div>' +
          '<p class="alr__perfil-lee" data-a="plee"></p>' +
        '</div>' +
        '<p class="alr__ficha-pie"><a href="' + maps + '" target="_blank" rel="noopener">Cómo llegar en Google Maps</a><span>Tiempos de OSRM, sin tráfico: orientativos.</span></p>';
      var caja = $('perfil'), cur = $('pcur'), lee = $('plee'), L = largoTraza(r.traza), svgP = caja.querySelector('svg');
      function marca(km) {
        km = lim(km, 0, kmF); est.km = km;
        var c = cotaEn(P, km), p = puntoEn(r.traza, L, km / kmF);
        cur.setAttribute('x1', X(km)); cur.setAttribute('x2', X(km));
        caja.setAttribute('aria-valuenow', km.toFixed(1));
        var t = 'km ' + coma(km) + ' de ' + coma(r.km) + ' · ' + miles(c) + ' m';
        caja.setAttribute('aria-valuetext', t); lee.textContent = t;
        gMarca.style.display = ''; marcaPunto.setAttribute('cx', p[0].toFixed(1)); marcaPunto.setAttribute('cy', p[1].toFixed(1));
      }
      var dePuntero = function (e) { var rr = svgP.getBoundingClientRect(); marca(((e.clientX - rr.left) / rr.width * W - mi) / (W - 2 * mi) * kmF); };
      caja.addEventListener('pointerdown', function (e) { caja.setPointerCapture && caja.setPointerCapture(e.pointerId); dePuntero(e); });
      caja.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) dePuntero(e); });
      caja.addEventListener('keydown', function (e) {
        var paso = e.shiftKey ? 1 : 0.1, k = est.km;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') k += paso; else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') k -= paso;
        else if (e.key === 'PageUp') k += 1; else if (e.key === 'PageDown') k -= 1;
        else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = kmF; else return;
        e.preventDefault(); marca(k);
      });
      marca(0); gMarca.style.display = 'none'; lee.textContent = 'Pasa el ratón o el dedo por el perfil, o usa las flechas.';
    }

    return {
      listo: listo,
      elegir: function (id) { elegir(id, false); },
      origen: function (o) { ponOrigen(o); },
      filtro: function (f) { ponFiltro(f); },
      estado: function () {
        var s = sitio(est.sel);
        return { origen: est.origen, filtro: est.filtro, sel: est.sel, km: est.km, volando: est.volando, vista: est.vista, mpp: mpp,
          lista: D ? filtrados().map(function (x) { return x.id; }) : [], cifras: s ? { km: s.desde[est.origen].km, minutos: s.desde[est.origen].minutos } : null,
          rutaD: ruta ? ruta.getAttribute('d').length : 0 };
      },
      destruir: function () {
        est.destruido = true; cancelAnimationFrame(raf);
        escuchas.forEach(function (f) { f(); });
        el.classList.remove('alr-mod'); delete el.dataset.origen;
        el.innerHTML = respaldo;
      },
    };
  }

  A.alrededor = { montar: montar, filtrar: filtrar, caja: caja, encaja: encaja, vuelo: vuelo, puntoEn: puntoEn, largoTraza: largoTraza, cotaEn: cotaEn, FILTROS: FILTROS, TIPOS: TIPOS };
})();
