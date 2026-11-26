/* ------------------------------------------------------------------
   Pipa Somiedo · simulador de reservas (Pipa.reserva.montar(el, op) → { destruir() }; Pipa.reserva.apto(id))
   Referencias: Casa de Agosto y ../apartamentos-alba-somiedo-web/js/reserva.js.
   - Los PRECIOS son los de su web (90 y 130 € la noche, IVA incluido), marcados «por confirmar». Mínimo 2 noches,
     cuna gratis, supletoria 15 € (por noche: supuesto marcado), lavandería gratis en más de 5 noches.
   - La DISPONIBILIDAD ES SIMULADA y lo dice a la vista: no tienen motor. Ocupación inventada con semilla fija (no cambia
     al recargar), más probable en verano, Navidades y fines de semana.
   - No guarda ni envía nada, ni pide datos personales: al final prepara un correo a pilar@pipasomiedo.es con las
     fechas ya escritas (lo envía quien reserva, desde su correo) o la llamada.
   - Calendario accesible: una sola parada de tabulación por mes y flechas (±1 día, ±7 días).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  const P = (window.Pipa = window.Pipa || {});
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const DIA = 86400000;
  const f = (y, m, d) => Date.UTC(y, m, d, 12);
  const partes = (t) => { const x = new Date(t); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), sem: x.getUTCDay() }; };
  const clave = (t) => { const p = partes(t); return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };
  const largo = (t) => { const p = partes(t); return `${DIAS[p.sem]} ${p.d} de ${MESES[p.m]}`; };
  const corto = (t) => { const p = partes(t); return `${p.d} de ${MESES[p.m]}`; };
  const ico = (n, t = 20) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true" focusable="false"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
  const euros = (n) => `${n.toLocaleString('es-ES')} €`;

  // ocupación SIMULADA (semilla fija por apartamento)
  function ocupacion(semilla, desde, dias) {
    let x = semilla;
    const rnd = () => { x = (x * 48271) % 2147483647; return x / 2147483647; };
    const oc = new Set();
    for (let i = 0; i < dias; i++) {
      const t = desde + i * DIA, p = partes(t);
      if (oc.has(clave(t))) continue;
      const alta = p.m === 6 || p.m === 7 || (p.m === 11 && p.d >= 22) || (p.m === 0 && p.d <= 6);
      const prob = alta ? 0.33 : (p.sem === 5 || p.sem === 6) ? 0.2 : 0.06;
      if (rnd() < prob) { const n = 2 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) oc.add(clave(t + k * DIA)); i += n; }
    }
    return oc;
  }

  function montar(el) {
    const D = JSON.parse(document.getElementById('datos-pipa').textContent);
    const K = D.condiciones, C = D.contacto;
    const hoyM = P.madrid ? P.madrid(P.ahora()) : null;
    const hoy = hoyM ? f(hoyM.anio, hoyM.mes - 1, hoyM.dia) : (() => { const n = new Date(); return f(n.getFullYear(), n.getMonth(), n.getDate()); })();
    const ultimo = hoy + 400 * DIA;
    const OCU = {};
    D.apartamentos.forEach((a, i) => { OCU[a.id] = ocupacion(7919 * (i + 3) + 104729, hoy, 400); });
    const st = { apto: P.reservaPendiente || D.apartamentos[0].id, personas: 2, supletoria: 0, cuna: false, llegada: null, salida: null, mes: f(partes(hoy).y, partes(hoy).m, 1), foco: hoy };
    delete P.reservaPendiente;
    const A = () => D.apartamentos.find((a) => a.id === st.apto) || D.apartamentos[0];

    const respaldo = Array.from(el.children);
    respaldo.forEach((n) => { n.hidden = true; });
    const app = document.createElement('div');
    app.className = 'sim__app';
    app.innerHTML = `
      <p class="sim__aviso" role="note">${ico('info', 22)}<span><b>Simulación.</b> Los días ocupados son de ejemplo: no tienen motor de reservas. Los precios son los de su web, por confirmar. Al final se prepara la solicitud y Pilar confirma. No se envía ni se guarda nada.</span></p>
      <div class="sim__in">
        <div class="sim__izq">
          <div class="sim__elige" role="group" aria-label="Apartamento">
            ${D.apartamentos.map((a) => `<button type="button" class="sim__tipo" data-apto="${a.id}" data-casa="${a.casa}" aria-pressed="false"><b>${a.nombreLargo}</b><span>${a.planta === 'alta' ? 'Arriba' : 'Abajo'} · <span class="cifra">${a.plazas}</span> plazas · <span class="cifra">${a.precio}</span> € la noche</span></button>`).join('')}
          </div>
          <div class="sim__extras">
            <span class="sim__extra"><span id="sim-pers-l">Personas</span><span class="paso" role="group" aria-labelledby="sim-pers-l"><button type="button" data-p="-1" aria-label="Una persona menos">${ico('menos', 18)}</button><output class="cifra" id="sim-pers" aria-live="polite"></output><button type="button" data-p="1" aria-label="Una persona más">${ico('mas', 18)}</button></span></span>
            <label class="sim__check"><input type="checkbox" id="sim-sup"> Cama supletoria (<span class="cifra">${K.supletoria}</span> €)</label>
            <label class="sim__check"><input type="checkbox" id="sim-cuna"> Cuna (gratis)</label>
          </div>
          <div class="cal">
            <div class="cal__cab"><button type="button" data-mes="-1" aria-label="Meses anteriores">${ico('ant', 20)}</button><span class="cal__ayuda" id="cal-ayuda" aria-live="polite">Elige el día de llegada</span><button type="button" data-mes="1" aria-label="Meses siguientes">${ico('sig', 20)}</button></div>
            <div class="cal__meses"></div>
            <ul class="cal__leyenda"><li><i class="l-libre"></i>Libre</li><li><i class="l-ocupado"></i>Ocupado (de ejemplo)</li><li><i class="l-elegido"></i>Tus fechas</li></ul>
            <p class="cal__msg" aria-live="polite"></p>
          </div>
        </div>
        <aside class="res" aria-labelledby="res-t" aria-live="polite"></aside>
      </div>`;
    el.appendChild(app);
    const $ = (s) => app.querySelector(s);
    const meses = $('.cal__meses'), msg = $('.cal__msg'), res = $('.res'), ayuda = $('#cal-ayuda');
    const ocupado = (t) => OCU[st.apto].has(clave(t));
    const libreTramo = (a, b) => { for (let t = a; t < b; t += DIA) if (ocupado(t)) return false; return true; };

    function pintarTipos() {
      app.querySelectorAll('.sim__tipo').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.apto === st.apto)));
      const a = A(), max = a.plazas + (st.supletoria ? 1 : 0);
      st.personas = Math.min(max, Math.max(1, st.personas));
      $('#sim-pers').textContent = st.personas;
      app.querySelector('[data-p="-1"]').disabled = st.personas <= 1;
      app.querySelector('[data-p="1"]').disabled = st.personas >= max;
      $('#sim-sup').checked = !!st.supletoria;
      $('#sim-cuna').checked = st.cuna;
    }
    function mesHtml(m0) {
      const p = partes(m0), dias = new Date(Date.UTC(p.y, p.m + 1, 0)).getUTCDate();
      const hueco = (p.sem + 6) % 7;
      let s = `<div class="cal__mes"><h4 id="mes-${p.y}-${p.m}">${MESES[p.m]} ${p.y}</h4><div class="cal__rejilla" role="group" aria-labelledby="mes-${p.y}-${p.m}">`;
      s += SEM.map((x) => `<span class="cal__sem" aria-hidden="true">${x}</span>`).join('');
      for (let i = 0; i < hueco; i++) s += '<span aria-hidden="true"></span>';
      for (let d = 1; d <= dias; d++) {
        const t = f(p.y, p.m, d);
        const pasado = t < hoy || t > ultimo, oc = !pasado && ocupado(t);
        const enTramo = st.llegada && st.salida && t > st.llegada && t < st.salida;
        const puedeSalida = st.llegada && !st.salida && t > st.llegada && libreTramo(st.llegada, t);
        const deshab = pasado || (oc && !puedeSalida);
        const cls = ['cal__dia', pasado ? 'es-pasado' : '', oc ? 'es-ocupado' : '', t === hoy ? 'es-hoy' : '', t === st.llegada ? 'es-llegada' : '', t === st.salida ? 'es-salida' : '', enTramo ? 'es-tramo' : ''].filter(Boolean).join(' ');
        const estado = pasado ? 'no disponible' : oc ? (puedeSalida ? 'ocupado esa noche, se puede salir ese día' : 'ocupado (de ejemplo)') : 'libre';
        const lbl = `${largo(t)}: ${estado}${t === st.llegada ? ', tu llegada' : ''}${t === st.salida ? ', tu salida' : ''}`;
        s += `<button type="button" class="${cls}" data-t="${t}" tabindex="${t === st.foco ? 0 : -1}" aria-label="${lbl}"${deshab ? ' aria-disabled="true"' : ''}${t === st.llegada || t === st.salida ? ' aria-pressed="true"' : ''}>${d}</button>`;
      }
      return s + '</div></div>';
    }
    function pintarCal(enfocar) {
      const p = partes(st.mes);
      const m2 = f(p.m === 11 ? p.y + 1 : p.y, (p.m + 1) % 12, 1);
      meses.innerHTML = mesHtml(st.mes) + mesHtml(m2);
      app.querySelector('[data-mes="-1"]').disabled = st.mes <= f(partes(hoy).y, partes(hoy).m, 1);
      app.querySelector('[data-mes="1"]').disabled = st.mes >= f(partes(ultimo).y, partes(ultimo).m, 1);
      if (!meses.querySelector('[tabindex="0"]')) { const b = meses.querySelector('.cal__dia:not([aria-disabled])') || meses.querySelector('.cal__dia'); if (b) { b.tabIndex = 0; st.foco = +b.dataset.t; } }
      ayuda.textContent = !st.llegada ? 'Elige el día de llegada' : !st.salida ? 'Ahora, el día de salida' : 'Fechas elegidas';
      if (enfocar) { const b = meses.querySelector('[tabindex="0"]'); if (b) b.focus(); }
    }
    function pintarResumen() {
      const a = A(), casa = D.casas[a.casa];
      if (!st.llegada || !st.salida) {
        res.innerHTML = `<h3 id="res-t">Tu estancia</h3><p class="res__vacio">Elige llegada y salida: aquí salen las noches y el precio. Mínimo <span class="cifra">${K.minimo}</span> noches.</p>
          <p class="res__nota">${a.nombreLargo}: <span class="cifra">${a.precio}</span> € la noche, IVA incluido (su web; por confirmar).</p>`;
        return;
      }
      const noches = Math.round((st.salida - st.llegada) / DIA);
      const base = noches * a.precio, sup = st.supletoria ? noches * K.supletoria : 0, total = base + sup;
      const lineas = [`<li><span><span class="cifra">${noches}</span> noches × <span class="cifra">${a.precio}</span> €</span><span class="cifra">${euros(base)}</span></li>`];
      if (sup) lineas.push(`<li><span>Cama supletoria, <span class="cifra">${noches}</span> × <span class="cifra">${K.supletoria}</span> €*</span><span class="cifra">${euros(sup)}</span></li>`);
      if (st.cuna) lineas.push('<li><span>Cuna</span><span>gratis</span></li>');
      if (noches > 5) lineas.push('<li><span>Lavandería</span><span>gratis (más de 5 noches)</span></li>');
      const L = st.llegada, S = st.salida;
      const asunto = `Solicitud de reserva: ${a.nombreLargo}, del ${corto(L)} al ${corto(S)}`;
      const cuerpo = [
        'Hola, Pilar:', '',
        `Querría reservar ${a.nombreLargo} (${casa.nombre}, ${casa.pueblo}).`,
        `Llegada: ${largo(L)} de ${partes(L).y}`,
        `Salida: ${largo(S)} de ${partes(S).y}`,
        `Noches: ${noches}`,
        `Personas: ${st.personas}${st.supletoria ? ' (con cama supletoria)' : ''}${st.cuna ? '. Con cuna' : ''}`,
        `Precio según la tarifa de su web: ${total} €.`,
        '', '¿Está libre? ¿Cómo se confirma la reserva?', '',
        '(Fechas consultadas en el simulador de la web: los días ocupados que enseña son de ejemplo.)',
      ].join('\n');
      const mailto = `mailto:${C.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
      res.innerHTML = `<h3 id="res-t">Tu estancia</h3>
        <dl class="res__fechas"><div><dt>Llegada</dt><dd>${largo(L)}</dd></div><div><dt>Salida</dt><dd>${largo(S)}</dd></div></dl>
        <ul class="res__lineas">${lineas.join('')}</ul>
        <p class="res__total"><span><span class="cifra">${noches}</span> noches · <span class="cifra">${st.personas}</span> ${st.personas === 1 ? 'persona' : 'personas'}</span><b class="cifra" id="res-total">${euros(total)}</b></p>
        <p class="res__nota">Precios de su web, IVA incluido, por confirmar.${sup ? ' *Supletoria por noche: por confirmar.' : ''} ${casa.mascotasSi ? 'En Casa Pipa se admiten animales de compañía.' : 'Mascotas en Al Ablugo: por confirmar.'}</p>
        <div class="res__acc">
          <a class="btn btn--marca" id="res-correo" href="${mailto}">${ico('correo')}Preparar la solicitud por correo</a>
          <a class="btn btn--linea" href="tel:${C.fijo.tel}">${ico('tel')}Llamar al <span class="cifra">${C.fijo.texto}</span></a>
          <a class="btn btn--linea" href="tel:${C.movil.tel}">${ico('movil')}Móvil: <span class="cifra">${C.movil.texto}</span></a>
        </div>
        <p class="res__pie">El correo se abre en tu programa de correo, con las fechas ya escritas: esta web no envía ni guarda nada.</p>`;
    }
    function pintar(enfocar) { pintarTipos(); pintarCal(enfocar); pintarResumen(); }

    function elegirDia(t) {
      msg.textContent = '';
      if (t < hoy || t > ultimo) return;
      if (!st.llegada || st.salida || t <= st.llegada) {
        if (ocupado(t)) { msg.textContent = `El ${corto(t)} está ocupado (de ejemplo): elige otro día de llegada.`; return; }
        st.llegada = t; st.salida = null;
      } else {
        if (!libreTramo(st.llegada, t)) { msg.textContent = 'Hay noches ocupadas (de ejemplo) en medio: elige una salida antes o cambia la llegada.'; return; }
        if ((t - st.llegada) / DIA < K.minimo) { msg.textContent = `La estancia mínima es de ${K.minimo} noches: elige una salida a partir del ${corto(st.llegada + K.minimo * DIA)}.`; return; }
        st.salida = t;
      }
      st.foco = t;
      pintar(true);
    }
    const alClic = (e) => {
      const b = e.target.closest('button');
      if (!b || !app.contains(b)) return;
      if (b.dataset.apto) {
        st.apto = b.dataset.apto;
        if (st.llegada && st.salida && !libreTramo(st.llegada, st.salida)) { st.salida = null; msg.textContent = 'En ese apartamento esas noches están ocupadas (de ejemplo): vuelve a elegir la salida.'; }
        if (st.llegada && ocupado(st.llegada)) { st.llegada = st.salida = null; }
        pintar(); return;
      }
      if (b.dataset.p) { st.personas += +b.dataset.p; pintar(); return; }
      if (b.dataset.mes) { const p = partes(st.mes), n = p.m + (+b.dataset.mes); st.mes = f(p.y + Math.floor(n / 12), (n + 12) % 12, 1); pintarCal(); return; }
      if (b.dataset.t) { if (b.getAttribute('aria-disabled') === 'true') { msg.textContent = +b.dataset.t < hoy ? 'Ese día ya ha pasado.' : `El ${corto(+b.dataset.t)} está ocupado (de ejemplo).`; return; } elegirDia(+b.dataset.t); }
    };
    const alCambio = (e) => {
      if (e.target.id === 'sim-sup') { st.supletoria = e.target.checked ? 1 : 0; pintar(); }
      if (e.target.id === 'sim-cuna') { st.cuna = e.target.checked; pintar(); }
    };
    const alTecla = (e) => {
      const b = e.target.closest('.cal__dia');
      if (!b) return;
      const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      const t = Math.min(ultimo, Math.max(hoy, +b.dataset.t + paso * DIA));
      st.foco = t;
      const p = partes(t), pm = partes(st.mes);
      const idx = (p.y - pm.y) * 12 + (p.m - pm.m);
      const dos = meses.children[1] && getComputedStyle(meses.children[1]).display !== 'none';
      if (idx < 0 || idx > (dos ? 1 : 0)) st.mes = f(p.y, p.m - (dos && idx > 1 ? 1 : 0), 1);
      pintarCal(true);
    };
    app.addEventListener('click', alClic);
    app.addEventListener('change', alCambio);
    app.addEventListener('keydown', alTecla);
    pintar();
    el.setAttribute('data-montado', '');
    P.reserva.apto = (id) => { if (D.apartamentos.some((a) => a.id === id)) { st.apto = id; if (st.llegada && ocupado(st.llegada)) st.llegada = st.salida = null; if (st.llegada && st.salida && !libreTramo(st.llegada, st.salida)) st.salida = null; pintar(); } };
    return {
      estado: () => ({ ...st, ocupados: OCU[st.apto].size }),
      elegir: elegirDia,
      destruir() {
        app.removeEventListener('click', alClic); app.removeEventListener('change', alCambio); app.removeEventListener('keydown', alTecla);
        app.remove(); respaldo.forEach((n) => { n.hidden = false; });
        el.removeAttribute('data-montado');
        P.reserva.apto = (id) => { P.reservaPendiente = id; };
      },
    };
  }
  P.reserva = { montar, apto: (id) => { P.reservaPendiente = id; } };
})();
