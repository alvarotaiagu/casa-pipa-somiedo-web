/* ------------------------------------------------------------------
   Pipa Somiedo · portada «Arriba cuatro, abajo dos» (Pipa.portada.montar(el, op) → { destruir() })
   Las dos fachadas reales (partes/fachada-*.svg, dibujadas piedra a piedra sobre sus fotos por scripts/fachadas.py):
   1. Se construyen al entrar: cada trazo (pathLength=1) se dibuja de abajo arriba (CSS: stroke-dashoffset con su --d).
   2. Cada planta es un <button> con la forma de la planta (clip-path). Al pasar, enfocar o tocar una planta se enciende
      su apartamento (luz cálida en sus ventanas), se dibuja su contorno y sale su ficha corta. Tocar fija la elección;
      Escape la quita.
   3. Con el scroll (solo con movimiento), el dibujo acaba en la foto real: la foto entra DEBAJO de los trazos, en el
      mismo sistema de coordenadas, y nunca más grande que su ancho real (el lienzo tiene max-width = ancho de la foto).
      Sin movimiento (o en la versión sobria), un botón «Ver las fotos / Ver el dibujo».
   4. En el móvil, una casa cada vez: el mando Pola/Corés o arrastrar con el dedo (touch-action: pan-y; el scroll
      vertical sigue siendo de la página).
   El HTML de la portada es el respaldo: sin JS se ve el dibujo completo y la lista de los cuatro apartamentos.
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  const P = (window.Pipa = window.Pipa || {});
  const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
  const suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function montar(el, op) {
    const opc = op || {};
    const mov = opc.movimiento !== false;
    const raiz = document.documentElement;
    const D = JSON.parse(document.getElementById('datos-pipa').textContent);
    const $ = (s, c) => (c || el).querySelector(s);
    const $$ = (s, c) => Array.from((c || el).querySelectorAll(s));
    const quitar = [];
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); quitar.push(() => t.removeEventListener(ev, fn, o)); };
    const ficha = $('#ficha');
    const pista = $('#pista');
    const casasEsc = $$('.casa-esc');
    const svgs = Object.fromEntries(casasEsc.map((c) => [c.dataset.casa, $('.fachada', c)]));
    const botones = $$('.planta-btn');
    const aptoDe = Object.fromEntries(D.apartamentos.map((a) => [a.id, a]));
    const movil = matchMedia('(max-width: 899px)');
    let sel = '', pasa = '', foco = '', casaI = 0, foto = 0;

    el.dataset.montado = '';

    /* ---------- grosor de línea según el tamaño (en el móvil el dibujo es pequeño: líneas algo más gruesas) */
    const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => es.forEach((e) => {
      const svg = e.target.querySelector('.fachada');
      const w = e.contentRect.width;
      if (!svg || !w) return;
      const vbw = svg.viewBox.baseVal.width;
      svg.style.setProperty('--k', lim(0.95 * vbw / (1.7 * w), 1, 2.8).toFixed(3));
      if (foto > 0) ponerFotos();
    })) : null;
    if (ro) { $$('.lienzo').forEach((l) => ro.observe(l)); quitar.push(() => ro.disconnect()); }

    /* ---------- 1. se construye al entrar */
    if (mov) {
      el.classList.add('es-construyendo');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('es-construida')));
      const t = setTimeout(() => el.classList.remove('es-construyendo'), 4200);
      quitar.push(() => clearTimeout(t));
    } else {
      el.classList.add('es-construida');
    }

    /* ---------- 2. las plantas */
    function pintar() {
      const ver = pasa || foco || sel;
      Object.entries(svgs).forEach(([casa, svg]) => {
        D.apartamentos.filter((a) => a.casa === casa).forEach((a) => svg.style.setProperty('--l-' + a.id, a.id === ver || a.id === sel ? '1' : '0'));
        const enEsta = aptoDe[ver] && aptoDe[ver].casa === casa ? ver : '';
        if (enEsta) svg.setAttribute('data-borde', enEsta); else svg.removeAttribute('data-borde');
      });
      botones.forEach((b) => {
        b.classList.toggle('es-activa', b.dataset.apto === ver);
        b.setAttribute('aria-pressed', String(b.dataset.apto === sel));
      });
      Array.from(ficha.children).forEach((n) => { n.hidden = (n.dataset.apto || '') !== (ver || ''); });
      el.dataset.encendida = ver || '';
    }
    let arrastrado = false;
    botones.forEach((b) => {
      on(b, 'pointerenter', (e) => { if (e.pointerType === 'mouse') { pasa = b.dataset.apto; pintar(); } });
      on(b, 'pointerleave', (e) => { if (e.pointerType === 'mouse') { pasa = ''; pintar(); } });
      on(b, 'focus', () => { foco = b.dataset.apto; irCasa(aptoDe[foco].casa); pintar(); });
      on(b, 'blur', () => { foco = ''; pintar(); });
      on(b, 'click', (e) => {
        if (arrastrado) { e.preventDefault(); return; }
        sel = b.dataset.apto; pasa = ''; pintar();
      });
    });
    on(document, 'keydown', (e) => { if (e.key === 'Escape' && sel) { sel = ''; pintar(); } });

    /* ---------- 4. móvil: una casa cada vez (mando y arrastre con el dedo) */
    const cambio = $$('.cambio button');
    function irCasa(casa) {
      const i = casa === 'ablugo' ? 1 : 0;
      if (i === casaI) return;
      casaI = i;
      pista.style.setProperty('--i', String(i));
      cambio.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.ir === 'ablugo') === (i === 1))));
      casasEsc.forEach((c, k) => { if (movil.matches) c.toggleAttribute('inert', k !== i); else c.removeAttribute('inert'); });
    }
    cambio.forEach((b) => on(b, 'click', () => irCasa(b.dataset.ir)));
    const alMovil = () => { casasEsc.forEach((c, k) => { if (movil.matches && k !== casaI) c.setAttribute('inert', ''); else c.removeAttribute('inert'); }); };
    alMovil();
    if (movil.addEventListener) { movil.addEventListener('change', alMovil); quitar.push(() => movil.removeEventListener('change', alMovil)); }
    let toque = null;
    on(pista, 'pointerdown', (e) => {
      if (!movil.matches || e.pointerType === 'mouse') return;
      toque = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null };
      arrastrado = false;
    });
    on(pista, 'pointermove', (e) => {
      if (!toque || e.pointerId !== toque.id) return;
      const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
      if (toque.horizontal === null && Math.hypot(dx, dy) > 8) toque.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!toque.horizontal) return;
      arrastrado = true;
      const borde = (casaI === 0 && dx > 0) || (casaI === 1 && dx < 0) ? 0.3 : 1;   // en los extremos, con resistencia
      pista.classList.add('es-arrastre');
      pista.style.setProperty('--arrastre', (dx * borde).toFixed(1) + 'px');
    });
    const soltar = (e) => {
      if (!toque || (e && e.pointerId !== toque.id)) return;
      const dx = e ? e.clientX - toque.x : 0;
      pista.classList.remove('es-arrastre');
      pista.style.setProperty('--arrastre', '0px');
      if (toque.horizontal && Math.abs(dx) > Math.min(70, pista.clientWidth * 0.18)) irCasa(dx < 0 ? 'ablugo' : 'pipa');
      toque = null;
      setTimeout(() => { arrastrado = false; }, 60);
    };
    on(pista, 'pointerup', soltar);
    on(pista, 'pointercancel', soltar);

    /* ---------- 3. del dibujo a la foto */
    function ponerFotos() {
      Object.entries(svgs).forEach(([casa, svg]) => {
        const g = svg.querySelector('.fx-foto');
        const F = D.fachadas[casa].foto;
        const ancho = svg.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1) * (F.ancho / svg.viewBox.baseVal.width);
        const w = F.anchos.find((x) => x >= ancho) || F.ancho;
        const href = `img/fotos/${F.nombre}-${w}.jpg`;
        let im = g.querySelector('image');
        if (!im) {
          im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
          im.setAttribute('x', '0'); im.setAttribute('y', '0');
          im.setAttribute('width', String(F.ancho)); im.setAttribute('height', String(F.alto));
          im.setAttribute('preserveAspectRatio', 'none');
          g.appendChild(im);
        }
        if (im.getAttribute('href') !== href && (!im.dataset.w || +im.dataset.w < w)) { im.setAttribute('href', href); im.dataset.w = String(w); }
      });
    }
    function ponerFoto(v) {
      foto = v;
      if (v > 0) ponerFotos();
      Object.values(svgs).forEach((svg) => { svg.style.setProperty('--foto', v.toFixed(3)); svg.style.setProperty('--trazos', (1 - 0.78 * v).toFixed(3)); });
      el.classList.toggle('es-foto', v > 0.5);
    }
    const vistaBtn = $('#vista-btn');
    const conScroll = mov && opc.densidad !== 'sobria';
    if (conScroll) {
      el.classList.add('es-recorrido');
      let pend = 0;
      const medir = () => {
        pend = 0;
        const r = el.getBoundingClientRect();
        const rec = el.offsetHeight - window.innerHeight;
        const p = rec > 0 ? lim(-r.top / rec, 0, 1) : 0;
        ponerFoto(suave(0.12, 0.78, p));
      };
      on(window, 'scroll', () => { if (!pend) pend = requestAnimationFrame(medir); }, { passive: true });
      medir();
      // la foto se pide pronto, sin estorbar la carga: así al bajar ya está
      const t = setTimeout(ponerFotos, 2600);
      quitar.push(() => clearTimeout(t));
    } else if (vistaBtn) {
      vistaBtn.hidden = false;
      on(vistaBtn, 'click', () => {
        const a = foto < 0.5 ? 1 : 0;
        ponerFoto(a);
        vistaBtn.setAttribute('aria-pressed', String(a === 1));
        vistaBtn.querySelector('span').textContent = a ? 'Ver el dibujo' : 'Ver las fotos';
      });
    }

    /* ---------- profundidad: el rótulo y la casa se separan un poco con el ratón (solo con movimiento) */
    if (mov && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let raf = 0, px = 0, py = 0;
      on(pista, 'pointermove', (e) => {
        const r = pista.getBoundingClientRect();
        px = lim(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); py = lim(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; pista.style.setProperty('--px', px.toFixed(3)); pista.style.setProperty('--py', py.toFixed(3)); });
      });
      on(pista, 'pointerleave', () => { pista.style.setProperty('--px', '0'); pista.style.setProperty('--py', '0'); });
    }

    pintar();
    const api = {
      elegir(apto) { if (aptoDe[apto]) { sel = apto; irCasa(aptoDe[apto].casa); pintar(); } },
      estado: () => ({ sel, pasa, foco, casa: casaI, foto, encendida: el.dataset.encendida }),
      foto: ponerFoto,
      destruir() {
        quitar.forEach((f) => f());
        el.classList.remove('es-construyendo', 'es-construida', 'es-recorrido', 'es-foto');
        delete el.dataset.montado; delete el.dataset.encendida;
        Object.values(svgs).forEach((svg) => { svg.removeAttribute('style'); svg.removeAttribute('data-borde'); const im = svg.querySelector('.fx-foto image'); if (im) im.remove(); });
        botones.forEach((b) => { b.classList.remove('es-activa'); b.removeAttribute('aria-pressed'); });
        Array.from(ficha.children).forEach((n) => { n.hidden = !!n.dataset.apto; });
        casasEsc.forEach((c) => c.removeAttribute('inert'));
        pista.removeAttribute('style');
        if (vistaBtn) vistaBtn.hidden = true;
        P.portada.api = null;
      },
    };
    P.portada.api = api;
    return api;
  }
  P.portada = { montar, api: null };
})();
