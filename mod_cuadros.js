/* AMI SALUD 360 Nube · PANTALLA POR CUADROS PARA EL PERSONAL (v73 · 14 dic 2026)
   Todo el personal (todos los cargos menos gerencia) entra sin menú lateral: una pantalla grande con su saludo,
   sus cifras del día y un cuadro por cada cosa que puede hacer. Toca un cuadro y se abre ahí mismo;
   «⬅ Mis cuadros» la devuelve. Gerencia sigue igual y tiene «👁 Ver como…» para revisar la pantalla de cada persona.
   Usa de index.html: sb, YO, $, esc, pesos, toast, hoyISO, irA, puedeVer, PERMISOS, TITULOS. */
(function () {
  const C = { vista: null, cache: {} };
  const ger = () => !!(YO && (YO.rol === 'GERENCIA' || C.vista)); /* en «Ver como» sigue siendo gerencia */
  const enCuadros = () => document.body.classList.contains('modo-cuadros');
  const primerNombre = n => String(n || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());

  const CSS_LUDICO = '#t-cuadros{position:relative;margin:-8px -8px 0;padding:8px 8px 24px;border-radius:26px;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\'%3E%3Cg fill=\'%230f6f5c\' fill-opacity=\'.06\'%3E%3Cpath d=\'M18 10h6v8h8v6h-8v8h-6v-8h-8v-6h8z\'/%3E%3Cpath d=\'M84 70c-4-6-14-3-12 5 1 4 6 8 12 12 6-4 11-8 12-12 2-8-8-11-12-5z\'/%3E%3Ccircle cx=\'95\' cy=\'22\' r=\'5\'/%3E%3Ccircle cx=\'30\' cy=\'92\' r=\'3\'/%3E%3C/g%3E%3C/svg%3E"),radial-gradient(circle at 10% 0%,#e0f7ef 0,transparent 45%),radial-gradient(circle at 95% 30%,#fff1e0 0,transparent 40%),linear-gradient(180deg,#f6fbf9,#eef6fb)}.cz-hero{position:relative;overflow:hidden;background:linear-gradient(120deg,#0b4f43 0%,#0f6f5c 40%,#13a37f 75%,#38c9a0 100%)}.cz-hero::before{content:\'\';position:absolute;width:260px;height:260px;border-radius:50%;background:#ffffff14;right:-60px;top:-110px}.cz-hero::after{content:\'🩺\';position:absolute;right:150px;bottom:-26px;font-size:110px;opacity:.16;transform:rotate(-14deg);pointer-events:none}.cz-hero h2,.cz-hero p,.cz-hero .cz-av,.cz-hero .cz-salir{position:relative;z-index:1}.cz-tit{display:inline-flex;align-items:center;gap:8px;background:#fff;border-radius:30px;padding:6px 16px;box-shadow:0 4px 14px #0f6f5c14}.cz-k{border:0;border-radius:22px;overflow:hidden;box-shadow:0 6px 18px #0f6f5c14;isolation:isolate}.cz-k::after{content:attr(data-ico);position:absolute;right:-8px;bottom:-14px;font-size:74px;opacity:.13;transform:rotate(-12deg);z-index:-1;pointer-events:none}.cz-k::before{content:\'\';position:absolute;width:120px;height:120px;border-radius:50%;right:-40px;top:-50px;background:#ffffff66;z-index:-1}.cz-k i{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#fff;box-shadow:0 4px 10px #0001;font-size:24px}.cz-k.p1{background:linear-gradient(135deg,#d9f7ec,#b8ecd9)}.cz-k.p2{background:linear-gradient(135deg,#fff0db,#ffd9a8)}.cz-k.p3{background:linear-gradient(135deg,#e1efff,#bcd9fb)}.cz-k.p4{background:linear-gradient(135deg,#f0e6ff,#d8c6fb)}.cz-k.p5{background:linear-gradient(135deg,#ffe3ea,#ffc2d1)}.cz-k.p6{background:linear-gradient(135deg,#e6f9fb,#bdeff4)}.cz-k span{color:#24443c}.cz-k small{color:#3f5f57}.cz-m{overflow:hidden;isolation:isolate}.cz-m::before{content:\'\';position:absolute;width:150px;height:150px;border-radius:50%;background:#ffffff1f;right:-50px;top:-60px;z-index:-1}.cz-m::after{content:attr(data-ico);position:absolute;right:-6px;bottom:-18px;font-size:86px;opacity:.18;transform:rotate(-12deg);z-index:-1;pointer-events:none}.cz-m .ic{width:54px;height:54px;border-radius:16px;background:#ffffff2e;display:grid;place-items:center;backdrop-filter:blur(2px)}.cz-m.v{background:linear-gradient(135deg,#0f6f5c,#1fbf8f)}.cz-m.n{background:linear-gradient(135deg,#e0620c,#ffad4a)}.cz-m.a{background:linear-gradient(135deg,#1c5d93,#4fa8e8)}.cz-m.m{background:linear-gradient(135deg,#6a3fb0,#b07ae8)}';

  /* Catálogo de cuadros: [código, ícono, nombre, para qué, color] */
  const MODS = [
    ['registrar', '＋', 'Registrar paciente', 'Recibir y registrar la atención', 'v'],
    ['citas', '🗓️', 'Agenda de citas', 'Agendar, mover y confirmar citas', 'v'],
    ['agenda', '📅', 'Citas de hoy', 'Lista del día y lista de espera', 'v'],
    ['pacientes', '🧑‍⚕️', 'Pacientes', 'Buscar paciente e historial', 'v'],
    ['sala', '📢', 'Sala de espera', 'Llamar pacientes a consultorio', 'v'],
    ['dia', '☷', 'Atenciones de hoy', 'Todo lo registrado hoy', 'v'],
    ['especialistas', '👩‍⚕️', 'Especialistas', 'Fechas y horarios de especialistas', 'v'],
    ['procs', '🧴', 'Procedimientos propios', 'Procedimientos que no están en Manager', 'v'],
    ['labdia', '🔬', 'Comandas del laboratorio', 'Tubos, remisiones y firmas', 'a'],
    ['tubos', '🧪', 'Inventario de tubos', 'Entradas, conteos y lo que se gasta', 'a'],
    ['lab', '⚗', 'Laboratorio (resultados y entregas)', 'Entregas, avisos y resultados', 'a'],
    ['ttp', '♙', 'Usuarios TTP', 'Consultar tarjetas y registrar pagos', 'n'],
    ['pagosl', '💳', 'Pagos TTP en línea', 'Pagos que llegan por Mercado Pago', 'n'],
    ['afiliaciones', '📝', 'Afiliaciones TTP', 'Solicitudes de afiliación en línea', 'n'],
    ['seguimiento', '⭐', 'Seguimiento', 'Encuestas y llamadas a pacientes', 'n'],
    ['farmacia', '💊', 'Farmacia', 'Inventario, vencimientos y alertas', 'a'],
    ['ambiente', '🌡', 'Temperatura y humedad', 'Registro de la mañana y de la tarde', 'a'],
    ['tatama', '🏭', 'Tatamá', 'Depósito, alertas y vigilancia', 'a'],
    ['caja', '▣', 'Caja', 'Gastos, entradas y base del día', 'n'],
    ['cierre', '✔', 'Cierre del día', 'Cuadre de la caja', 'n'],
    ['liquida', '🧾', 'Mi liquidación', 'Lo que facturé, transferencias y lo que entrego', 'n'],
    ['informes', '📈', 'Informes', 'Cifras por fecha', 'n'],
    ['whatsapp', '💬', 'WhatsApp automático', 'Lo que la línea 311 envía sola', 'n'],
    ['scal', '✨', 'Sistema de calidad', 'Cuadritos por estándar, reportes y evidencias', 'm'],
    ['sgsst', '🦺', 'SG-SST AMI SALUD', 'Seguridad y salud en el trabajo de la IPS', 'm'],
    ['oblig', '📋', 'Obligatorios de la IPS', 'Reportes, comités, residuos, contratos y guías', 'm'],
    ['calidad', '🏅', 'Calidad', 'Eventos, PQRS e indicadores', 'm'],
    ['tcal', '📊', 'Tablero de calidad', 'Cómo vamos en calidad', 'm'],
    ['cumple', '⚖️', 'Cumplimiento normativo', 'Reportes y obligaciones', 'm'],
    ['mensajes', '💬', 'Mensajes', 'Hablar con las compañeras y gerencia', 'm'],
    ['tareas', '✅', 'Mis tareas', 'Lo que gerencia me asignó', 'm'],
    ['missol', '📨', 'Mis solicitudes', 'Vacaciones, permisos e inquietudes', 'm'],
    ['mi', '🏠', 'Mi espacio', 'Comunicados, cursos, nómina y asistencia', 'm'],
    ['seguridad', '🔐', 'Mi clave y seguridad', 'Verificación en dos pasos', 'm']
  ];
  const BADGES = { citas: 'agBadge', mensajes: 'msgBadge', tareas: 'tarBadge', pagosl: 'plBadge', afiliaciones: 'afBadge', procs: 'prBadge', calidad: 'calBadge' };

  function estilos() {
    if (document.getElementById('czCss')) return;
    const s = document.createElement('style'); s.id = 'czCss';
    s.textContent =
      'body.modo-cuadros .side{display:none!important}body.modo-cuadros #bMenu{display:none!important}body.modo-cuadros .contenido{width:100%;max-width:none}' +
      '#bCuadros{display:none;border:0;border-radius:12px;background:var(--v);color:#fff;font-weight:800;font-size:15px;padding:9px 16px;cursor:pointer;box-shadow:0 4px 12px #0f6f5c40;white-space:nowrap}' +
      'body.modo-cuadros.fuera-cuadros #bCuadros{display:inline-flex;align-items:center;gap:6px}' +
      '#bVerComo{border:1px solid var(--b);border-radius:12px;background:#fff;color:var(--v);font-weight:700;padding:7px 12px;cursor:pointer;margin-left:auto;white-space:nowrap}body.modo-cuadros #bVerComo{display:none}' +
      '.cz-hero{background:linear-gradient(135deg,#0b4f43,#0f6f5c 55%,#13a37f);color:#fff;border-radius:22px;padding:22px 24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;box-shadow:0 10px 28px #0f6f5c33;margin-bottom:16px}' +
      '.cz-hero h2{margin:0;font-size:28px}.cz-hero p{margin:4px 0 0;opacity:.92}.cz-av{width:76px;height:76px;border-radius:22px;border:3px solid #ffffff88;cursor:pointer;background:#fff;color:var(--v);display:grid;place-items:center;font-size:28px;font-weight:900;flex:0 0 76px;overflow:hidden}.cz-av img{width:100%;height:100%;object-fit:cover}' +
      '.cz-salir{margin-left:auto;border:1px solid #ffffff80;background:#ffffff1f;color:#fff;border-radius:12px;padding:8px 14px;font-weight:700;cursor:pointer}' +
      '.cz-tit{margin:18px 4px 10px;color:var(--v);font-size:17px}' +
      '.cz-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}' +
      '.cz-k{background:#fff;border:1px solid var(--b);border-radius:18px;padding:16px;cursor:pointer;transition:transform .15s,box-shadow .15s;position:relative}' +
      '.cz-k:hover{transform:translateY(-3px);box-shadow:0 10px 24px #0f6f5c22}.cz-k i{font-style:normal;font-size:24px}.cz-k span{display:block;font-size:12.5px;font-weight:800;letter-spacing:.4px;color:var(--g);text-transform:uppercase;margin-top:6px}' +
      '.cz-k b{display:block;font-size:26px;margin-top:4px;color:var(--t)}.cz-k small{display:block;color:var(--g);font-size:12px;margin-top:2px}.cz-k.verde b{color:#0f6f5c}.cz-k.naranja b{color:#c46200}.cz-k.rojo b{color:#c0392b}' +
      '.cz-mods{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:14px}' +
      '.cz-m{border:0;text-align:left;border-radius:20px;padding:20px 18px;min-height:132px;cursor:pointer;color:#fff;position:relative;display:flex;flex-direction:column;gap:6px;box-shadow:0 8px 20px #0002;transition:transform .15s,box-shadow .15s;font:inherit}' +
      '.cz-m:hover{transform:translateY(-4px);box-shadow:0 14px 30px #0003}.cz-m .ic{font-size:34px;line-height:1}.cz-m b{font-size:17px}.cz-m small{opacity:.9;font-size:13px;line-height:1.3}' +
      '.cz-m.v{background:linear-gradient(135deg,#0f6f5c,#13a37f)}.cz-m.n{background:linear-gradient(135deg,#d0650f,#f09a3e)}.cz-m.a{background:linear-gradient(135deg,#1f5f8b,#3d8fc4)}.cz-m.m{background:linear-gradient(135deg,#5b4a8b,#8a6fc4)}' +
      '.cz-m .bd{position:absolute;top:12px;right:12px;background:#fff;color:#c0392b;border-radius:20px;padding:2px 9px;font-weight:900;font-size:13px}' +
      '.cz-banner{position:sticky;top:0;z-index:50;background:#e67e22;color:#fff;font-weight:800;text-align:center;padding:7px 10px;display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap}.cz-banner button{border:0;border-radius:10px;background:#fff;color:#b35c00;font-weight:800;padding:4px 12px;cursor:pointer}' +
      '@media(max-width:640px){.cz-hero h2{font-size:22px}.cz-mods{grid-template-columns:repeat(2,1fr);gap:10px}.cz-m{min-height:118px;padding:14px}.cz-m b{font-size:15px}.cz-m small{display:none}.cz-kpis{grid-template-columns:repeat(2,1fr)}.cz-k b{font-size:21px}}';
    s.textContent += CSS_LUDICO;
    document.head.appendChild(s);
  }

  /* Botones de la barra de arriba: «⬅ Mis cuadros» (personal) y «👁 Ver como…» (gerencia) */
  function barra() {
    const h = document.querySelector('.contenido header'); if (!h || $('bCuadros')) return;
    const b = document.createElement('button'); b.id = 'bCuadros'; b.textContent = '⬅ Mis cuadros'; b.onclick = () => irA('cuadros');
    h.insertBefore(b, h.firstChild.nextSibling);
    if (ger() && !C.vista) { const v = document.createElement('button'); v.id = 'bVerComo'; v.textContent = '👁 Ver como…'; v.onclick = elegirVista; h.appendChild(v); }
  }
  window.cuadrosAlIr = function (t) { estilos(); barra(); document.body.classList.toggle('fuera-cuadros', t !== 'cuadros'); if (t === 'registrar') setTimeout(misAtenciones, 50); };
  /* v92: en «Registrar paciente», la lista de lo que esta persona registró hoy */
  async function misAtenciones() {
    const sec = $('t-registrar'); if (!sec) return;
    let box = $('czMisAt'); if (!box) { box = document.createElement('div'); box.id = 'czMisAt'; box.className = 'card'; sec.appendChild(box); }
    const quien = C.vista ? C.vista.nombre : YO.nombre, hoy = hoyISO();
    box.innerHTML = '<h3 style="margin:0;color:var(--v)">📋 Atenciones que registré hoy</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    const { data, error } = await sb.from('atenciones').select('*').eq('fecha', hoy).eq('registrado_por', quien).order('id', { ascending: false });
    if (error) { box.innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc(error.message) + '</div>'; return; }
    const L = (data || []).filter(a => a.estado !== 'ANULADA'), an = (data || []).length - L.length;
    const tot = L.reduce((a, x) => a + (Number(x.valor) || 0), 0), hora = a => { const t = a.creado || a.created_at || a.registrado_en; return t ? new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : ''; };
    const por = {}; L.forEach(a => por[a.seccion || 'OTRO'] = (por[a.seccion || 'OTRO'] || 0) + 1);
    box.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><h3 style="margin:0;color:var(--v)">📋 Atenciones que registré hoy</h3><p class="muted" style="margin:4px 0 0">' + esc(quien) + ' · ' + L.length + (L.length === 1 ? ' atención' : ' atenciones') + ' · ' + pesos(tot) + (an ? ' · ' + an + ' anulada' + (an === 1 ? '' : 's') : '') + '</p></div><div style="display:flex;gap:6px;flex-wrap:wrap">' + Object.keys(por).map(k => '<span style="background:#e6f4ef;color:#0f6f5c;border-radius:20px;padding:3px 10px;font-weight:700;font-size:12.5px">' + esc(k.charAt(0) + k.slice(1).toLowerCase().replace(/_/g, ' ')) + ': ' + por[k] + '</span>').join('') + '<button class="btn sec peq" id="czMisAtR">↻ Actualizar</button></div></div>' +
      (L.length ? '<div style="overflow:auto;margin-top:10px"><table><tr><th>#</th><th>Hora</th><th>Paciente</th><th>Sección</th><th>Servicios</th><th>Tipo</th><th>Pago</th><th class="der">Valor</th></tr>' +
        L.map((a, i) => '<tr><td>' + (L.length - i) + '</td><td style="white-space:nowrap">' + esc(hora(a)) + '</td><td><b>' + esc(a.paciente || '') + '</b><br><span class="muted" style="font-size:12px">C.C. ' + esc(a.documento || '') + '</span></td><td>' + esc(String(a.seccion || '').replace(/_/g, ' ')) + '</td><td style="font-size:12.5px">' + esc((a.servicios || []).join(', ') || '—') + '</td><td>' + esc(a.tipo_usuario || '') + (a.ttp_pendiente ? ' <span style="color:#c46200;font-weight:700">⚠ TTP por verificar</span>' : '') + '</td><td>' + esc(a.forma_pago || '') + '</td><td class="der">' + pesos(a.valor || 0) + '</td></tr>').join('') +
        '<tr><th colspan="7" class="der">Total</th><th class="der">' + pesos(tot) + '</th></tr></table></div>' : '<p class="muted" style="margin:10px 0 0">Todavía no ha registrado atenciones hoy.</p>');
    $('czMisAtR').onclick = misAtenciones;
  }
  { const cd = window.cargarDia; if (typeof cd === 'function') window.cargarDia = function () { const r = cd.apply(this, arguments); if ($('t-registrar') && !$('t-registrar').classList.contains('oculto')) setTimeout(misAtenciones, 600); return r; }; }

  const nombreVista = () => C.vista ? C.vista.nombre : (YO && YO.nombre);
  /* Bacterióloga: personal del laboratorio que procesa resultados y no maneja tubos ni inventario (lista en meta «lab_bacteriologas») */
  async function cargarBact() { if (C.bact) return C.bact; const { data } = await sb.from('meta').select('valor').eq('clave', 'lab_bacteriologas').maybeSingle().then(r => r, () => ({})); C.bact = new Set(((data && data.valor && data.valor.ids) || []).map(Number)); return C.bact; }
  const esBact = () => !!C.bact && C.bact.has(Number(C.vista ? C.vista.id : YO && YO.id));

  /* v126: la liquidación del día se pide una sola vez (la comparten varios cuadros) y los cuadros cargan a la vez, no en fila */
  const LQD = {};
  const liqDia = f => { const c = LQD[f]; if (c && Date.now() - c.t < 10000) return c.p; const p = sb.rpc('liq_dia', { p_fecha: f, p_recalcular: false }).then(r => r, () => ({})); LQD[f] = { t: Date.now(), p }; return p; };
  /* v265 · repinta las cifras de inicio sin salir; si va sola, no toca nada cuando no hay cambios ni cuando alguien está escribiendo */
  window.czKpisYa = async function (sola) { const k = $('czKpis'); if (!k) return; const ocupado = () => k.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || [...k.querySelectorAll('input[type=date]')].some(x => x.value !== x.defaultValue); if (sola && ocupado()) return;
    const tok = C.tok, h = await kpis(); if (tok !== C.tok || !$('czKpis') || (sola && (h === C.kH || ocupado()))) return; C.kH = h; $('czKpis').innerHTML = h; enlazar($('czKpis')); if (window.tarCuadro) window.tarCuadro(); if (window.sumPorCobrarN) window.sumPorCobrarN(); };
  async function kpis() {
    if (String((C.vista ? C.vista.rol : YO && YO.rol) || '') === 'SERVICIOS GENERALES' && window.aseoKpis) return window.aseoKpis();
    const hoy = hoyISO(), ini = hoy + 'T05:00:00Z', out = [];
    if (/^(MEDICO|ESPECIALISTA)$/.test(String((C.vista ? C.vista.rol : YO && YO.rol) || '')) && window.hcMiDia) {
      const html = await window.hcMiDia().catch(e => '<div class="aviso">No se pudo cargar: ' + esc(e.message) + '</div>'); return html;
    }
    /* v292 · CALIDAD (Erika): su tablero del día es solo de calidad; nada de caja, facturas, laboratorio ni sala */
    if (String((C.vista ? C.vista.rol : YO && YO.rol) || '') === 'CALIDAD' && window.scResumen) {
      if (typeof window.scInicio === 'function') return ''; /* v306 · Calidad sencilla: los mosaicos de abajo quedan ocultos (no se borraron); el inicio muestra solo las 2 listas de mod_scal */
      try {
        const R = await window.scResumen(), col = p => p == null ? 'p6' : p >= 85 ? 'p1' : p >= 60 ? 'p4' : 'p5', fr = n => String(n || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/');
        const t = (ico, tit, v, sub, c, key, red) => out.push('<div class="cz-k ' + c + '" data-ico="' + ico + '" data-sck="' + esc(key) + '" tabindex="0" role="button" style="cursor:pointer' + (red ? ';outline:3px solid #d64545' : '') + '"><i>' + ico + '</i><span>' + esc(tit) + '</span><b>' + esc(v) + '</b><small>' + esc(sub) + '</small></div>');
        t('🏅', 'Puntaje de calidad', R.G.total + ' / 100', 'Habilitación ' + (R.G.hab == null ? '—' : R.G.hab + ' %') + (R.cfg.habilita_vence ? ' · renovar antes del ' + fr(R.cfg.habilita_vence) + '/' + String(R.cfg.habilita_vence).slice(0, 4) : ''), col(R.G.total), '');
        R.T.filter(x => x.k === 'srv').forEach(x => t(x.ico, x.n, x.v, x.sub, col(x.p), x.k, x.p != null && x.p < 60)); /* v302 · se recupera el cuadro ① que Edwin quiere ver de primero */
        if (R.V) t('🧾', 'Visita de habilitación', R.V.g == null ? '—' : R.V.g + ' %', (R.V.pend != null ? R.V.pend + ' pendientes · servicios, papeles, 7 estándares, plan de mejora, PAMEC, comités e indicadores' : R.V.C.map(c => c.n + ' ' + (c.p == null ? '—' : c.p + '%')).join(' · ')), col(R.V.g), 'visita', R.V.g != null && R.V.g < 60); /* v301 · los 5 cuadros de la visita · v304: abre la lista desplegable de 7 renglones */
        t('⚡', 'Llenar rápido', R.pend + ' por resolver', 'Un punto a la vez, con foto y responsable', 'p2', 'rapido');
        t('📌', 'Vence en los próximos 7 días', R.W.length ? R.W.length + ' pendiente' + (R.W.length === 1 ? '' : 's') : 'Nada', R.W.length ? fr(R.W[0].f) + ' · ' + R.W[0].t : 'Semana tranquila', R.W.length ? 'p5' : 'p1', R.W.length ? R.W[0].k : 'plan', R.W.length > 0);
        t('🎯', 'Misión de la semana', R.M.length + ' tarea' + (R.M.length === 1 ? '' : 's'), R.M.length ? R.M[0].t : '¡Al día!', R.M.length ? 'p4' : 'p1', R.M.length ? R.M[0].k : '');
        t('🗓️', 'Plan del año', 'Mes a mes', 'Reportes, comités y rutina del mes', 'p3', 'plan');
        R.T.filter(x => x.k !== 'srv').forEach(x => t(x.ico, x.n, x.v, x.sub, col(x.p), x.k, x.p != null && x.p < 60));
      } catch (e) { out.push('<div class="aviso nar">No se pudo cargar el tablero de calidad: ' + esc(e.message || e) + '</div>'); }
      setTimeout(() => document.querySelectorAll('[data-sck]').forEach(el => { const f = () => window.scAbrir(el.dataset.sck); el.onclick = f; el.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); f(); } }; }), 300);
      return out.join('');
    }
    const D = YO.rol === 'LABORATORIO' ? {} : { cj: misCajas(1), lb: labsDe(hoy), cs: consultasDe(hoy), md: medsDe(hoy), ma: misAtHoy(), g: gastosDe(hoy), rc: window.resConteo ? window.resConteo() : null,
      lf: puedeVer('lab') ? sb.from('lab_flujo').select('documento,muestra_en,procesado_en').eq('fecha', hoy).not('enviado_en', 'is', null).then(r => r, () => ({})) : null };
    Object.values(D).forEach(p => p && p.catch && p.catch(() => {}));
    const q = [];
    q.push(puedeVer('liquida') ? liqDia(hoy) : Promise.resolve({}));
    q.push(puedeVer('agenda') || puedeVer('citas') ? sb.from('citas').select('codigo', { count: 'exact', head: true }).eq('fecha', hoy).not('estado', 'in', '("CANCELADA","REASIGNADA")') : Promise.resolve({}));
    q.push(puedeVer('agenda') || puedeVer('citas') ? sb.from('citas').select('codigo', { count: 'exact', head: true }).eq('estado', 'PENDIENTE') : Promise.resolve({}));
    q.push(puedeVer('dia') ? sb.from('atenciones').select('id', { count: 'exact', head: true }).eq('fecha', hoy).neq('estado', 'ANULADA') : Promise.resolve({}));
    q.push(puedeVer('lab') ? sb.from('lab_examenes').select('id', { count: 'exact', head: true }).eq('resultado', 'EN PROCESO') : Promise.resolve({}));
    q.push(puedeVer('ttp') ? sb.from('ttp').select('documento', { count: 'exact', head: true }).eq('beneficiario', false).ilike('estado', 'activos').gt('meses_mora', 0) : Promise.resolve({}));
    q.push(puedeVer('ttp') ? sb.from('ttp_pagos').select('valor,registrado_por,anulado,medio,efectivo,transferencia').gte('fecha', ini) : Promise.resolve({}));
    const [liq, cit, sol, ate, lab, mora, pag] = await Promise.all(q.map(p => Promise.resolve(p).catch(() => ({}))));
    /* Mi fila de la liquidación de hoy (cada quien ve solo la suya; en «Ver como» se busca por nombre) */
    let fila = null;
    if (liq && liq.data && (liq.data.filas || []).length) {
      const fs = liq.data.filas, pn = primerNombre(nombreVista()).toUpperCase();
      fila = C.vista || ger() ? fs.find(f => String(f.nombre || '').toUpperCase().indexOf(pn) >= 0) : fs.find(f => f.cajero !== 'GENERAL') || fs[0];
    }
    const r = fila && fila.resumen;
    const misPag = (pag && pag.data || []).filter(p => !p.anulado && primerNombre(p.registrado_por).toUpperCase() === primerNombre(nombreVista()).toUpperCase());
    let pi = 1;
    const k = (ico, t, v, sub, c, ir, extra) => out.push('<div class="cz-k p' + (((pi++) % 6) + 1) + ' ' + (c || '') + '" data-ico="' + ico + '" data-czir="' + ir + '"' + (extra ? ' data-czhoy="1"' : '') + '><i>' + ico + '</i><span>' + t + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>');
    const soloLab = YO.rol === 'LABORATORIO';
    if (soloLab) await cargarBact();
    if (soloLab && esBact()) {
      const R = await labResumen(), hoy = hoyISO(), P1 = R.filter(x => x.ownP.length), P2 = R.filter(x => x.remP.length), P4 = R.filter(x => x.esp.length), P3 = R.filter(x => x.fecha === hoy && x.ok), pl = (n, t) => n + ' ' + t + (n === 1 ? '' : 's'), noms = L => [...new Set(L.map(x => String(x.paciente || '').split(/\s+/).slice(0, 2).join(' ')))].slice(0, 4).map(esc).join(' · ') + (L.length > 4 ? '…' : '');
      const dia = L => (L.find(x => x.fecha === hoy) || L[0] || { fecha: hoy }).fecha;
      out.push('<div class="cz-k ' + (P1.length ? 'p2' : 'p1') + '" data-ico="⏳" data-czlabr="por" data-f="' + dia(P1) + '"><i>⏳</i><span>Pendientes por procesar aquí</span><b>' + (P1.length ? pl(P1.length, 'paciente') : 'Todo al día ✅') + '</b><small>' + (P1.length ? pl(P1.reduce((a, x) => a + x.ownP.length, 0), 'examen').replace('examens', 'exámenes') + ' · ' + P1.slice(0, 5).map(x => '<b>' + esc(String(x.paciente || '').split(/\s+/).slice(0, 2).join(' ')) + '</b>: ' + x.ownP.slice(0, 3).map(z => /\b(vih|hiv)\b/i.test(z.examen) ? '🔐 reservado, se firma aparte' : esc(String(z.examen).split(/[\[(,]/)[0].trim().toLowerCase().split(/\s+/).slice(0, 3).join(' '))).join(', ') + (x.ownP.length > 3 ? ' y ' + (x.ownP.length - 3) + ' más' : '')).join(' · ') + (P1.length > 5 ? '…' : '') : 'No falta ningún examen propio') + '</small></div>');
      if (P4.length) out.push('<div class="cz-k p4" data-ico="🧴" data-czlabr="esp" data-f="' + dia(P4) + '"><i>🧴</i><span>Esperan la muestra del paciente</span><b>' + pl(P4.length, 'paciente') + '</b><small>' + noms(P4) + ' · no ha traído la muestra</small></div>');
      out.push('<div class="cz-k p1" data-ico="✅" data-czlabr="ok" data-f="' + hoy + '"><i>✅</i><span>Procesados hoy</span><b>' + pl(P3.length, 'paciente') + '</b><small>' + (pl(P3.reduce((a, x) => a + x.own.length, 0), 'examen').replace('examens', 'exámenes')) + ' ya publicados</small></div>');
      out.push('<div class="cz-k p5" data-ico="📦" data-czlabr="rem" data-f="' + dia(P2) + '"><i>📦</i><span>Pendientes por descargar de Silvio Alfonso</span><b>' + pl(P2.length, 'paciente') + '</b><small>' + (P2.length ? pl(P2.reduce((a, x) => a + x.remP.length, 0), 'examen').replace('examens', 'exámenes') + ' · ' + noms(P2) : 'Nada pendiente por descargar') + '</small></div>');
      if (window.estKpi) { const eh = await window.estKpi().catch(() => ''); if (eh) out.push(eh); } /* v287 · estética: pacientes facturados por atender */
    }
    if (soloLab) {
      const lq = await sb.from('lab_flujo').select('documento,muestra_en,procesado_en').eq('fecha', hoyISO()).not('enviado_en', 'is', null).then(r => r, () => ({})); const LQ = lq && lq.data || [];
      if (!esBact()) out.push('<div class="cz-k p3" data-ico="🔬" data-czlabd="1"><i>🔬</i><span>Comandas del laboratorio</span><b>' + LQ.length + ' paciente' + (LQ.length === 1 ? '' : 's') + '</b><small>' + LQ.filter(x => !x.muestra_en).length + ' por firmar la muestra · ' + LQ.filter(x => !x.procesado_en).length + ' sin procesar</small></div>');
      /* Exámenes a procesar: solo los de comandas enviadas desde el día 0 (14 dic 2026) que aún no están procesados */
      const pf = await sb.from('lab_flujo').select('fecha,documento').gte('fecha', '2026-12-14').not('enviado_en', 'is', null).is('procesado_en', null).then(r => r, () => ({})); const PF = pf && pf.data || [];
      let nEx = 0; if (PF.length) { const ex = await sb.from('lab_examenes').select('fecha,documento,remision').gte('fecha', '2026-12-14').in('documento', [...new Set(PF.map(x => x.documento))]).neq('resultado', 'ANULADO').then(r => r, () => ({})); const K = new Set(PF.map(x => x.fecha + '|' + x.documento)); nEx = (ex && ex.data || []).filter(x => !x.remision && K.has(x.fecha + '|' + x.documento)).length; }
      const inv = esBact() ? null : await tubosStock().catch(() => null);
      if (inv) { const bajos = TUBOS.filter(t => inv.stock[t[0]] < TUBO_MIN);
        out.push('<div class="cz-k ' + (bajos.length ? 'p5' : 'p4') + '" data-ico="🧪" data-cztub="1"><i>🧪</i><span>Inventario de tubos</span><b>' + TUBOS.reduce((a, t) => a + Math.max(0, inv.stock[t[0]]), 0) + '</b><small>' + TUBOS.map(t => t[0].charAt(0) + t[0].slice(1).toLowerCase() + ' ' + inv.stock[t[0]]).join(' · ') + (bajos.length ? ' · <b style="color:#c0392b">⚠ pedir ' + bajos.map(t => t[0].toLowerCase()).join(', ') + '</b>' : '') + '</small></div>'); }
      if (!esBact() && window.tlEstadoHoy) { try { const e = await window.tlEstadoHoy(); const st = t => e[t.toLowerCase()] ? (e[t.toLowerCase()].fuera ? '⚠' : '✓') : '✗';
        const falta = e.habil && (!e.am || (e.llevaPM && !e.pm && new Date(Date.now() - 5 * 3600e3).getUTCHours() >= 12));
        out.push('<div class="cz-k ' + (falta ? 'p5' : 'p1') + '" data-ico="🌡" data-cztemp="1"><i>🌡</i><span>Temperatura y humedad</span><b>' + (!e.habil ? 'Hoy no aplica' : 'Mañana ' + st('AM') + (e.llevaPM ? ' · Tarde ' + st('PM') : '')) + '</b><small>' + (falta ? '<b style="color:#c0392b">Falta registrar</b> · formato FO-LAB-06' : 'Formato FO-LAB-06 del mes') + '</small></div>'); } catch (x) {} }
      if (!esBact()) out.push('<div class="cz-k p2" data-ico="⚗" data-czlabr="1"><i>⚗</i><span>Exámenes a procesar</span><b>' + nEx + '</b><small>' + PF.length + ' paciente' + (PF.length === 1 ? '' : 's') + ' con comanda sin procesar</small></div>');
      if (window.resConsulta) out.push('<div class="cz-k p6" data-ico="🖨️" data-czres="1"><i>🖨️</i><span>Entregar resultados al paciente</span><b>' + (await window.resConteo().catch(() => 'Buscar')) + '</b><small>Buscar por cédula e imprimir al que viene a reclamar</small></div>');
      return out.join('');
    }
    /* v121: «Tareas de hoy» de primero: citas que llegaron por la página o la asistente y hay que llamar y dirigir al servicio */
    if (puedeVer('agenda') || puedeVer('citas')) {
      const man = window.PROX ? window.PROX.habil(new Date(Date.now() - 5 * 3600e3 + 86400e3).toISOString().slice(0, 10)) : new Date(Date.now() - 5 * 3600e3 + 86400e3).toISOString().slice(0, 10); /* v187: el sábado muestra las del lunes */
      const [pg, cm] = await Promise.all([sb.from('citas').select('especialidad').or(window.AG_PEND_OR || 'estado.eq.PENDIENTE,and(estado.eq."FECHA PENDIENTE",or(gestion.is.null,gestion.neq."ASIGNADA SIN FECHA"))').limit(500) /* v321 · las asignadas sin fecha ya están gestionadas */.then(r => r, () => ({})),
        sb.from('citas').select('codigo', { count: 'exact', head: true }).eq('fecha', man).eq('estado', 'AGENDADA').is('confirmada_en', null).is('recordada_en', null).then(r => r, () => ({}))]);
      const P = (pg && pg.data) || [], porEsp = {}; P.forEach(c => porEsp[c.especialidad || 'Sin servicio'] = (porEsp[c.especialidad || 'Sin servicio'] || 0) + 1);
      const nc = (cm && cm.count) || 0, tot = P.length; /* v207: solo lo que falta gestionar; la llamada de confirmación va en su propio cuadro */
      out.push('<div class="cz-k ' + (tot ? 'p5' : 'p1') + '" data-ico="📋" data-cztareas="pend" style="' + (tot ? 'outline:3px solid #e0620c;' : '') + '"><i>📋</i><span>Citas por gestionar</span><b>' + (tot ? tot + ' por hacer' : '¡Al día! ✅') + '</b><small>' +
        (P.length ? '📞 ' + P.length + ' cita(s) web por gestionar: ' + esc(Object.keys(porEsp).slice(0, 3).map(k => k + ' ' + porEsp[k]).join(', ')) + (Object.keys(porEsp).length > 3 ? '…' : '') : 'Sin citas web por gestionar') + '</small></div>');
      if (nc) out.push('<div class="cz-k p4" data-ico="🔔" data-cztareas="' + man + '"><i>🔔</i><span>Recordarles la cita del ' + man.split('-').reverse().slice(0, 2).join('/') + '</span><b>' + nc + ' ya agendado' + (nc === 1 ? '' : 's') + '</b><small>Toque para ver la lista y llamarlos<br><button type="button" class="btn sec peq" data-czavis="' + man + '" style="margin-top:6px">✅ Ya les avisamos a todos</button></small></div>');
    }
    if (window.encTile && puedeVer('seguimiento') && !(window.farmPersona && window.farmPersona())) out.push(await window.encTile().catch(() => ''));
    if (window.cotRapida && typeof YO !== 'undefined' && YO && ['GERENCIA', 'ATENCION', 'RECEPCION', 'ADMINISTRATIVO', 'ADMINISTRATIVO_TTP'].includes(YO.rol)) out.push('<div class="cz-k p2" data-ico="💲" data-czcot="1" style="cursor:pointer"><i>💲</i><span>Cotización rápida</span><b>Cotizar</b><small>Precios impresos, sin facturar</small></div>');
    if (window.mostradorVista && window.mostradorPuede() && !(window.farmPersona && window.farmPersona())) out.push('<div class="cz-k p1" data-ico="🛒" data-czmos="1" style="cursor:pointer"><i>🛒</i><span>Venta de mostrador</span><b>Vender</b><small>Medicamentos, sin pedir datos</small></div>');
    /* v189: Julieth y Adriana también facturan las fórmulas; en farmacia ya sale arriba */
    if (window.envFormulas && window.envRecibe && window.envRecibe() && !(window.farmPersona && window.farmPersona())) { const n = await window.envFormulas().then(L => L.length, () => null); out.push('<div class="cz-k ' + (n ? 'p5' : 'p2') + '" data-ico="💊" data-czform="1" style="cursor:pointer"><i>💊</i><span>Fórmulas del médico</span><b>' + (n == null ? 'Entrar' : n ? n + ' por facturar' : 'Al día ✅') + '</b><small>Las que mandó hoy, con la factura lista</small></div>'); }
    const cj = await D.cj;
    out.push('<div class="cz-k p1 verde" data-ico="🗃️" data-czcaja="1"><i>🗃️</i><span>Caja del día</span><b>' + (cj.hoy ? pesos(cj.hoy.valor) : 'Sin registrar') + '</b><small>' + (cj.hoy ? 'Base con que inicié hoy' : 'Toque para registrar su caja de hoy') + '</small></div>');
    const lb = await D.lb, lbVal = lb.error ? 0 : lb.pacientes.reduce((a, p) => a + p.examenes.reduce((b, x) => b + (Number(x.valor) || 0), 0), 0);
    out.push('<div class="cz-k p6" data-ico="🧪" data-czlab="1"><i>🧪</i><span>Laboratorios que facturé</span><b>' + (lb.error ? '—' : lb.pacientes.length + ' · ' + pesos(lbVal)) + '</b><small>' + (lb.error ? 'Toque para ver' : lb.n + (lb.n === 1 ? ' examen' : ' exámenes') + ' de ' + lb.pacientes.length + ' paciente' + (lb.pacientes.length === 1 ? '' : 's') + (lb.porEnviar ? ' · <b style="color:#c46200">' + lb.porEnviar + ' por enviar al laboratorio</b>' : '')) + '</small></div>');
    const cs = await D.cs;
    out.push('<div class="cz-k p5" data-ico="🩺" data-czcons="1"><i>🩺</i><span>Consultas que facturé</span><b>' + cs.total + ' · ' + pesos(cs.valor) + '</b><small>' + (cs.porTipo.MG + cs.porTipo.CMG) + ' médicas · ' + (cs.porTipo.PS + cs.porTipo.TP) + ' de psicología · ' + cs.porTipo.LE + ' lectura' + (cs.porTipo.LE === 1 ? '' : 's') + '</small></div>');
    const md = await D.md;
    out.push('<div class="cz-k p2" data-ico="💊" data-czmed="1"><i>💊</i><span>Medicamentos que facturé</span><b>' + md.lista.length + ' · ' + pesos(md.valor) + '</b><small>' + ['PARTICULAR', 'TTP', 'CONVENIO'].map(t => md.lista.filter(x => x.tipo === t).length + ' ' + (t === 'PARTICULAR' ? 'particular' : t === 'TTP' ? 'TTP' : 'convenio')).join(' · ') + '</small></div>');
    const MA = await D.ma, esp = MA.filter(a => ESPS.some(e => e[0] === a.seccion)), espVal = esp.reduce((x, a) => x + (Number(a.valor) || 0), 0);
    out.push('<div class="cz-k p3" data-ico="👩‍⚕️" data-czesp="1"><i>👩‍⚕️</i><span>Especialistas que facturé</span><b>' + esp.length + ' · ' + pesos(espVal) + '</b><small>' + (esp.length ? [...new Set(esp.map(a => (ESPS.find(e => e[0] === a.seccion) || [, a.seccion])[1]))].join(', ') : 'Toque para agendar o atender') + '</small></div>');
    [['PROCEDIMIENTOS', 'p4', 'Procedimientos que facturé'], ['ESTETICA', 'p1', 'Procedimientos cosméticos que facturé']].forEach(z => { const L = MA.filter(a => a.seccion === z[0]), E = SECX.find(e => e[0] === z[0]);
      out.push('<div class="cz-k ' + z[1] + '" data-ico="' + E[2] + '" data-czsec="' + z[0] + '"><i>' + E[2] + '</i><span>' + z[2] + '</span><b>' + L.length + ' · ' + pesos(L.reduce((x, a) => x + (Number(a.valor) || 0), 0)) + '</b><small>Toque para registrar' + (z[0] === 'ESTETICA' ? ' o crear un procedimiento' : '') + '</small>' + (z[0] === 'PROCEDIMIENTOS' ? '<small id="czPorCob" style="font-weight:800;color:#a3261c"></small>' : '') + '</div>'); });
    const G = await D.g, gVal = G.reduce((x, g) => x + (Number(g.valor) || 0), 0);
    out.push('<div class="cz-k p2" data-ico="🧾" data-czgas="1"><i>🧾</i><span>Gastos</span><b>' + G.length + ' · ' + pesos(gVal) + '</b><small>' + (G.length ? esc(G.slice(0, 2).map(g => g.descripcion).join(', ')) + (G.length > 2 ? '…' : '') : 'Toque para registrar un gasto') + '</small></div>');
    if (puedeVer('lab')) { const lq = await D.lf; const LQ = lq && lq.data || [];
      out.push('<div class="cz-k p3" data-ico="🔬" data-czlabd="1"><i>🔬</i><span>Laboratorio del día</span><b>' + LQ.length + ' paciente' + (LQ.length === 1 ? '' : 's') + '</b><small>' + LQ.filter(x => !x.muestra_en).length + ' sin muestra · ' + LQ.filter(x => !x.procesado_en).length + ' sin procesar</small></div>'); }
    /* Dinero del día: lo registrado en la app (consultas, laboratorios, especialistas) + pagos TTP, menos los gastos */
    const efApp = MA.reduce((x, a) => x + (Number(a.efectivo) || 0), 0), trApp = MA.reduce((x, a) => x + (Number(a.transferencia) || 0), 0);
    const ttpEf = misPag.reduce((x, p) => x + (p.efectivo != null && (p.efectivo || p.transferencia) ? Number(p.efectivo) || 0 : (/TRANSF|NEQUI|DAVIP|BANCO|MERCADO|PSE|EN_LINEA/i.test(p.medio || '') ? 0 : Number(p.valor) || 0)), 0) /* v278: el pago MIXTO separa efectivo y transferencia */, ttpTr = misPag.reduce((x, p) => x + (Number(p.valor) || 0), 0) - ttpEf;
    const cjB = cj.hoy, base = cjB ? Number(cjB.valor) || 0 : 0;
    const AB = await sb.rpc('abonos_dia', { p_fecha: hoy, p_por: C.vista ? C.vista.nombre : null }).then(x => x.data || {}, () => ({})), abEf = Number(AB.ef) || 0, abTr = Number(AB.tr) || 0; /* v234 · pagos de créditos recibidos hoy */
    const ef = efApp + ttpEf + abEf, tr = trApp + ttpTr + abTr, debe = base + ef - gVal;
    k('💵', 'Mi efectivo de hoy' + (gVal ? ' (menos gastos)' : ''), pesos(ef - gVal), 'App ' + pesos(efApp) + ' + TTP ' + pesos(ttpEf) + (abEf ? ' + créditos ' + pesos(abEf) : '') + (gVal ? ' − gastos ' + pesos(gVal) : '') + (r ? ' · Liquidación: ' + pesos(r.efectivo_entregar || 0) : ''), 'verde', 'liquida', 1); /* v28dic: los gastos del día se descuentan del efectivo (pedido de Adriana) */
    k('🏦', 'Mis transferencias de hoy', pesos(tr), 'App ' + pesos(trApp) + ' + TTP ' + pesos(ttpTr) + (abTr ? ' + créditos ' + pesos(abTr) : '') + (r ? ' · Manager: ' + pesos(r.transferencias || 0) : ''), 'verde', 'liquida', 1);
    if (puedeVer('ttp')) k('💳', window.farmSinTtp && window.farmSinTtp() ? 'Registrar pago TTP' : 'Pagos TTP que recibí hoy', misPag.length, pesos(misPag.reduce((s, p) => s + (Number(p.valor) || 0), 0)), misPag.length ? 'verde' : '', window.farmSinTtp && window.farmSinTtp() ? 'ttppago' : 'ttp');
    out.push('<div class="cz-k" data-ico="💰" data-czir="liquida" data-czhoy="1" style="background:linear-gradient(135deg,#0f6f5c,#1fbf8f);color:#fff;grid-column:span 2"><i>💰</i><span style="color:#e6fff6">Dinero que debo tener</span><b style="color:#fff;font-size:34px">' + pesos(debe) + '</b><small style="color:#e6fff6">Caja ' + pesos(base) + ' + efectivo ' + pesos(ef) + ' − gastos ' + pesos(gVal) + ' · transferencias aparte: ' + pesos(tr) + '</small></div>');
    if (r) k('🧾', 'Mis facturas en Manager', r.facturas_fve || 0, pesos(r.total_fve || 0) + ' facturado', '', 'liquida', 1);
    if (puedeVer('agenda') || puedeVer('citas')) {
      k('📨', 'Pacientes por gestionar', sol && sol.count || 0, 'Dirigirlos a médico, laboratorio, especialista o psicología', sol && sol.count ? 'naranja' : '', 'agupend');
      if (window.resConsulta) out.push('<div class="cz-k p6" data-ico="📄" data-czres="1"><i>📄</i><span>Resultados laboratorio</span><b>' + (await D.rc) + '</b><small>Buscar por cédula e imprimir al paciente</small></div>');
    }
    if (puedeVer('lab')) k('⚗', 'Exámenes en proceso', lab && lab.count || 0, '', lab && lab.count ? 'naranja' : '', 'lab');
    const rolV = String((C.vista ? C.vista.rol : YO && YO.rol) || '');
    if (window.gtPuede && window.gtPuede()) out.push(window.gtCuadros(mora && mora.count || 0));
    return out.join('');
  }

  function mods() {
    const rolHC = String((C.vista ? C.vista.rol : YO && YO.rol) || '');
    const doc = /^(MEDICO|ESPECIALISTA)$/.test(rolHC), DOC_MODS = ['mensajes', 'mi', 'seguridad'];
    return (/^(MEDICO|ESPECIALISTA)$/.test(rolHC) ? '<button class="cz-m v" data-ico="🩺" data-czhc="1"><span class="ic">🩺</span><b>Mi agenda e historias</b><small>Otros días, buscar un paciente o ver historias</small></button>' + '<button class="cz-m a" data-ico="✍️" data-czfirma="1"><span class="ic">✍️</span><b>Mi firma</b><small>La que sale en historias, fórmulas y órdenes</small></button>' : '') + (window.hcModulo && /^(MEDICO|ESPECIALISTA|GERENCIA)$/.test(rolHC) ? '<button class="cz-m v" data-ico="📚" data-czhm="1"><span class="ic">📚</span><b>Historias clínicas</b><small>Archivo, formatos por especialidad y control RIPS</small></button>' : '') + (!doc && (puedeVer('citas') || puedeVer('agenda')) ? '<button class="cz-m v" data-ico="🗓️" data-czagu="1"><span class="ic">🗓️</span><b>Agenda y atención</b><small>Agendar, confirmar, atender y cobrar · todos los servicios</small></button>' : '') +
      (window.espFechas && !doc && (puedeVer('citas') || puedeVer('agenda')) ? '<button class="cz-m a" data-ico="📅" data-czfes="1"><span class="ic">📅</span><b>Fechas especialistas</b><small>Qué día viene cada uno y quién está sin fecha</small></button>' : '') +
      (window.scVisitaBoton && /^(GERENCIA|CALIDAD)$/.test(rolHC) ? window.scVisitaBoton() : '') + (window.sumPuede && window.sumPuede() ? window.sumBoton() : '') + (window.gtBoton && rolHC === 'GERENCIA' ? window.gtBoton() : '') +
      (window.envVista && /^(GERENCIA|ATENCION|RECEPCION|ADMINISTRATIVO|ADMINISTRATIVO_TTP)$/.test(rolHC) ? '<button class="cz-m a" data-ico="🖨️" data-czenv="1"><span class="bd" id="czEnvN"' + (window.envFalta ? '' : ' style="display:none"') + '>' + (window.envFalta || '') + '</span><span class="ic">🖨️</span><b>Papeles para imprimir</b><small>Historias, órdenes e incapacidades que mandó el médico hoy</small></button>' : '') +
      (window.protBoton ? window.protBoton() : '') + (window.estBoton ? window.estBoton() : '') + (window.lboBoton ? window.lboBoton() : '') + (window.citBoton ? window.citBoton() : '') + (window.entBoton ? window.entBoton() : '') + (window.sstBoton ? window.sstBoton() : '') + (window.aseoBoton ? window.aseoBoton() : '') + (window.eqBoton ? window.eqBoton(rolHC) : '') /* v307 · equipos biomédicos */ + (window.lpBoton ? window.lpBoton(rolHC) : '') /* v329 · pedidos e inventario del laboratorio */ + (window.progBotones ? window.progBotones(rolHC) : '') +
      (window.prepVista && !doc ? '<button class="cz-m v" data-ico="🧪" data-czprep="1"><span class="ic">🧪</span><b>Preparaciones de laboratorio</b><small>Cómo debe venir el paciente para cada examen</small></button>' : '') +
      (window.facVista && /^(GERENCIA|ATENCION|RECEPCION|ADMINISTRATIVO|ADMINISTRATIVO_TTP)$/.test(rolHC) ? '<button class="cz-m v" data-ico="🧾" data-czfac="1"><span class="ic">🧾</span><b>Facturas</b><small>Las de hoy, reimprimir y número de Manager</small></button>' : '') + MODS.filter(m => !(rolHC === 'ADMINISTRATIVO_TTP' && /^(afiliaciones|procs|farmacia|ambiente|liquida|caja)$/.test(m[0]))).filter(m => !(window.farmPersona && window.farmPersona() && /^(farmacia|ambiente)$/.test(m[0])) && !(window.farmSinTtp && window.farmSinTtp() && /^(ttp|pagosl|afiliaciones)$/.test(m[0]))).filter(m => m[0] !== 'registrar' && !(['citas', 'agenda', 'especialistas'].includes(m[0]) && (puedeVer('citas') || puedeVer('agenda')))).filter(m => !doc || DOC_MODS.includes(m[0])).filter(m => !(m[0] === 'afiliaciones' && !/GERENCIA|TTP/i.test(String((C.vista ? C.vista.rol : YO.rol) || '')))).filter(m => !(YO.rol === 'LABORATORIO' && m[0] === 'procs') && !(esBact() && (m[0] === 'tubos' || m[0] === 'ambiente'))).filter(m => (m[0] === 'labdia' || m[0] === 'tubos') ? puedeVer('lab') : puedeVer(m[0])).map(m => {
      const be = BADGES[m[0]] && $(BADGES[m[0]]), n = be && !be.classList.contains('oculto') ? be.textContent.trim() : '';
      return '<button class="cz-m ' + m[4] + '" data-ico="' + m[1] + '" data-czir="' + m[0] + '">' + (n && n !== '0' ? '<span class="bd">' + esc(n) + '</span>' : '') + '<span class="ic">' + m[1] + '</span><b>' + esc(m[2]) + '</b><small>' + esc(m[3]) + '</small></button>';
    }).join('');
  }

  async function pintar() {
    const sec = $('t-cuadros'); if (!sec) return;
    if (YO.rol === 'LABORATORIO') await cargarBact(); if (window.sumListo) await window.sumListo();
    const h = new Date(Date.now() - 5 * 3600e3).getUTCHours(), nom = primerNombre(nombreVista());
    const rol = C.vista ? C.vista.rol : YO.rol, calSimple = String(rol) === 'CALIDAD' && typeof window.scInicio === 'function'; /* v306 */
    sec.innerHTML = '<div class="cz-hero"><div class="cz-av" id="czAv" title="Mis datos y mi foto">' + esc(nom.charAt(0) || '·') + '</div><div><h2>' + (h < 12 ? 'Buenos días' : h < 18 ? 'Buenas tardes' : 'Buenas noches') + ', ' + (/^(MEDICO|ESPECIALISTA)$/.test(String(rol)) ? 'Doctor ' : '') + esc(nom) + '</h2>' +
      '<p>' + esc(new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + ' · <span id="czCargo">' + esc(String(rol).replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase())) + '</span></p></div>' +
      '<button class="cz-salir" id="czSalir">' + (C.vista ? '✖ Salir de la vista' : 'Salir') + '</button></div>' +
      '<div id="fpTop"></div>' + (calSimple
        ? '<div id="scIni"></div><div class="cz-kpis" id="czKpis" style="display:none"></div><details class="cz-otras" style="margin-top:14px"><summary style="cursor:pointer;font-weight:700;color:#0f6f5c;font-size:15px;padding:8px 4px">🧭 Otras pantallas</summary><div class="cz-mods" style="margin-top:8px">' + mods() + '</div></details>' /* v306 · Calidad sencilla */
        : '<h3 class="cz-tit">' + (/^(MEDICO|ESPECIALISTA)$/.test(String(rol)) ? '👨‍⚕️ Tus pacientes' : '📌 Mi día') + '</h3><div class="cz-kpis" id="czKpis"><div class="cz-k"><span>Cargando…</span></div></div>' +
      '<h3 class="cz-tit">🧭 ¿Qué voy a hacer?</h3><div class="cz-mods">' + mods() + '</div>');
    $('czSalir').onclick = async () => { if (C.vista) return location.reload(); await sb.auth.signOut({ scope: 'local' }); location.reload(); };
    enlazar(sec); foto(); if (window.farmTop) window.farmTop($('fpTop')); if (calSimple) window.scInicio($('scIni'));
    const tok = C.tok = (C.tok || 0) + 1;
    try { const h = await kpis(); if (tok !== C.tok || !$('czKpis')) return; $('czKpis').innerHTML = h; enlazar($('czKpis')); if (window.tarCuadro) window.tarCuadro(); if (window.sumPorCobrarN) window.sumPorCobrarN(); } catch (e) { $('czKpis').innerHTML = '<div class="aviso">No se pudieron cargar las cifras del día.</div>'; }
  }
  /* La foto de la ficha (si ya se registró) reemplaza la inicial */
  async function foto() {
    const av = $('czAv'); if (!av) return;
    let f = null;
    try {
      if (C.vista) { if (!C.fotos) { const r = await sb.rpc('ger_perfiles'); C.fotos = {}; C.cargos = {}; (r.data || []).forEach(x => { C.fotos[String(x.nombre || '').toUpperCase()] = x.foto; C.cargos[String(x.nombre || '').toUpperCase()] = x.cargo; }); } f = C.fotos[String(C.vista.nombre || '').toUpperCase()]; const cg = C.cargos && C.cargos[String(C.vista.nombre || '').toUpperCase()]; if (cg && $('czCargo')) $('czCargo').textContent = cg; }
      else { if (C.miFoto === undefined) { const r = await sb.rpc('mi_perfil'); C.miFoto = r.data && r.data.foto || null; C.miCargo = r.data && r.data.cargo || null; } f = C.miFoto; if (C.miCargo && $('czCargo')) $('czCargo').textContent = C.miCargo; }
    } catch (e) {}
    if (f && $('czAv')) $('czAv').innerHTML = '<img alt="" src="' + String(f).replace(/"/g, '&quot;') + '">';
    if (!C.vista) av.onclick = () => irA('mi');
  }
  function enlazar(el) {
    el.querySelectorAll('[data-czcaja]').forEach(b => b.onclick = () => cajaDia());
    el.querySelectorAll('[data-czfes]').forEach(b => b.onclick = () => window.espFechas());
    el.querySelectorAll('[data-czhm]').forEach(b => b.onclick = () => window.hcModulo());
    el.querySelectorAll('[data-czfirma]').forEach(b => b.onclick = () => window.firmaVentana(C.vista ? C.vista.id : YO.id, nombreVista()));
    el.querySelectorAll('[data-czprot]').forEach(b => b.onclick = () => window.protVista()); el.querySelectorAll('[data-czsst]').forEach(b => b.onclick = () => window.sstVista()); el.querySelectorAll('[data-czase]').forEach(b => b.onclick = () => window.aseoVista());
    el.querySelectorAll('[data-czprep]').forEach(b => b.onclick = () => window.prepVista());
    el.querySelectorAll('[data-czfac]').forEach(b => b.onclick = () => window.facVista());
    el.querySelectorAll('[data-czvisita]').forEach(b => b.onclick = () => window.scVisita && window.scVisita()); /* v301 */
    el.querySelectorAll('[data-czsum]').forEach(b => { b.onclick = () => window.sumVista(); window.sumContar().then(n => { const x = b.querySelector('.bd'); if (x) { x.textContent = n || ''; x.style.display = n ? '' : 'none'; } }); });
    el.querySelectorAll('[data-czenv]').forEach(b => { b.onclick = () => window.envVista(); window.envContar().then(n => { const x = b.querySelector('.bd'); if (x) { x.textContent = n || ''; x.style.display = n ? '' : 'none'; } }); });
    el.querySelectorAll('[data-czenc]').forEach(b => b.onclick = () => window.encVista());
    el.querySelectorAll('[data-czres]').forEach(b => b.onclick = () => window.resConsulta());
    el.querySelectorAll('[data-czlab]').forEach(b => b.onclick = () => labsVista(hoyISO()));
    el.querySelectorAll('[data-cztub], [data-czir="tubos"]').forEach(b => b.onclick = () => tubosVista());
    el.querySelectorAll('[data-czlabr]').forEach(b => b.onclick = () => b.dataset.czlabr === 'rem' ? labRem() : labDia(b.dataset.f || hoyISO(), 'resultados', /^(por|ok|rem|esp)$/.test(b.dataset.czlabr) ? b.dataset.czlabr : 'todos'));
    el.querySelectorAll('[data-czcons]').forEach(b => b.onclick = () => consVista(hoyISO(), null));
    el.querySelectorAll('[data-czavis]').forEach(b => b.onclick = async ev => { ev.stopPropagation(); if (!confirm('¿Ya les avisaron a todos los pacientes de ese día?\n\nEl cuadro se quita y queda registrado que usted lo marcó. Las citas siguen igual en la agenda.')) return; b.disabled = true; const { data, error } = await sb.from('citas').update({ recordada_en: new Date().toISOString(), recordada_por: YO.nombre }).eq('fecha', b.dataset.czavis).eq('estado', 'AGENDADA').is('confirmada_en', null).is('recordada_en', null).select('codigo'); if (error || !(data || []).length) { b.disabled = false; return toast('No se guardó' + (error ? ': ' + error.message : '. Actualice la página.'), 6000); } toast('✅ ' + data.length + ' pacientes avisados'); b.closest('.cz-k').remove(); });
    el.querySelectorAll('[data-cztareas]').forEach(b => b.onclick = () => b.dataset.cztareas === 'pend' ? window.agUVista && window.agUVista('pend') : window.agUFecha && window.agUFecha(b.dataset.cztareas));
    el.querySelectorAll('[data-czmed]').forEach(b => b.onclick = () => medVista(hoyISO()));
    el.querySelectorAll('[data-czesp]').forEach(b => b.onclick = () => espVista());
    el.querySelectorAll('[data-czagu]').forEach(b => b.onclick = () => window.agUVista && window.agUVista());
    el.querySelectorAll('[data-czhc]').forEach(b => b.onclick = () => window.hcVista ? window.hcVista() : toast('Actualice la página (F5).'));
    el.querySelectorAll('[data-czsec]').forEach(b => b.onclick = () => secVista(b.dataset.czsec));
    el.querySelectorAll('[data-czgas]').forEach(b => b.onclick = () => gastosVista());
    el.querySelectorAll('[data-czir="labdia"]').forEach(b => { if (esBact()) { b.setAttribute('data-czlabr', '1'); b.querySelector('b').textContent = 'Resultados del laboratorio'; b.querySelector('small').textContent = 'Cargar PDF y pendientes'; } else b.setAttribute('data-czlabd', '1'); });
    el.querySelectorAll('[data-czlabr]').forEach(b => b.onclick = () => b.dataset.czlabr === 'rem' ? labRem() : labDia(b.dataset.f || hoyISO(), 'resultados', /^(por|ok|rem|esp)$/.test(b.dataset.czlabr) ? b.dataset.czlabr : 'todos'));
    el.querySelectorAll('[data-czlabd]').forEach(b => b.onclick = () => labDia(hoyISO(), 'muestras'));
    if (YO.rol === 'LABORATORIO' && window.tlVista) el.querySelectorAll('[data-czir="ambiente"], [data-cztemp]').forEach(b => { b.removeAttribute('data-czir'); b.onclick = () => window.tlVista(); });
    el.querySelectorAll('[data-czir="agu"], [data-czir="agupend"]').forEach(b => { const p = b.dataset.czir === 'agupend'; b.removeAttribute('data-czir'); b.onclick = () => window.agUVista && window.agUVista(p ? 'pend' : null); });
    el.querySelectorAll('[data-czir]:not([data-czir="labdia"]):not([data-czir="tubos"])').forEach(b => b.onclick = () => { if (b.dataset.czhoy) window.LIQ_FECHA_IR = hoyISO(); irA(b.dataset.czir); });
  }
  /* ===== CAJA DEL DÍA (v75): cada persona registra a mano la base con que inicia; gerencia ve la de todas.
     Se guarda en la tabla «caja» como tipo BASE (la misma que lee la liquidación). Hoy 14 dic 2026 es el día 0. ===== */
  async function misCajas(dias) {
    const nom = nombreVista(), desde = new Date(Date.now() - 5 * 3600e3 - (dias || 1) * 864e5).toISOString().slice(0, 10);
    let q = sb.from('caja').select('id,fecha,valor,registrado_por,descripcion').eq('tipo', 'BASE').gte('fecha', desde).order('fecha', { ascending: false });
    if (C.vista || !ger()) q = q.eq('registrado_por', nom);
    const { data } = await q.then(r => r, () => ({}));
    const L = data || [], hoy = hoyISO();
    return { lista: L, hoy: (C.vista || !ger()) ? L.find(x => x.fecha === hoy) : (L.filter(x => x.fecha === hoy).length ? { valor: L.filter(x => x.fecha === hoy).reduce((t, x) => t + (Number(x.valor) || 0), 0) } : null) };
  }
  /* ===== LABORATORIOS QUE FACTURÉ (v78): agrupados por paciente, cada paciente con todos sus exámenes ===== */
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  const esMio = (cajero, nombre) => { const c = norm(cajero), n = norm(nombre), p1 = norm(String(nombre || '').split(/\s+/)[0]); return !!c && (c === n || (p1.length >= 3 && c.indexOf(p1) >= 0)); };
  async function labsDe(fecha) {
    const [{ data, error }, at] = await Promise.all([
      sb.from('lab_examenes').select('id,fecha,documento,paciente,examen,resultado,factura,cajero,valor,valor_hoja,origen,remision,atencion_id,manager_ref,tubo,utilizo_tubo,laboratorio_ext').eq('fecha', fecha).neq('resultado', 'ANULADO').order('id').then(r => r, e => ({ error: e })),
      sb.from('atenciones').select('id,registrado_por,tipo_usuario,forma_pago,items').eq('fecha', fecha).eq('seccion', 'LABORATORIO').neq('estado', 'ANULADA').then(r => r, () => ({}))]);
    const fl = await sb.from('lab_flujo').select('*').eq('fecha', fecha).then(r => r, () => ({})); const FL = {}; (fl && fl.data || []).forEach(x => FL[x.documento] = x);
    if (error) return { error, pacientes: [], n: 0 };
    const AT = {}; (at && at.data || []).forEach(a => AT[a.id] = a); const fp = await sb.from('fac_prueba').select('nro,atenciones').eq('fecha', fecha).eq('estado', 'EMITIDA').then(r => r, () => ({})), FP = {}; (fp && fp.data || []).forEach(f => (f.atenciones || []).forEach(i => FP[i] = f.nro));
    (data || []).forEach(x => { const a = AT[x.atencion_id]; if (a) { if (!x.factura && FP[x.atencion_id]) x.factura = FP[x.atencion_id]; x.registro = a.registrado_por; if (!x.valor) { const it = (a.items || []).find(i => String(i.nombre || '').toUpperCase() === String(x.examen || '').toUpperCase()); if (it) x.valor = it.precio; } } });
    const todos = ger() && !C.vista, L = (data || []).filter(x => todos || esMio(x.cajero, nombreVista()) || (x.registro && esMio(x.registro, nombreVista())));
    const P = {}; L.forEach(x => { const k = x.documento || x.paciente; (P[k] = P[k] || { documento: x.documento, paciente: x.paciente, cajero: x.cajero || x.registro, facturas: {}, examenes: [] }).examenes.push(x); if (x.factura) P[k].facturas[x.factura] = 1; });
    Object.values(P).forEach(p => p.flujo = FL[p.documento] || null);
    return { pacientes: Object.values(P), n: L.length, porEnviar: Object.values(P).filter(p => !(p.flujo && p.flujo.enviado_en)).length };
  }
  async function labsVista(fecha) {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const fTxt = new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mover = n => { const d = new Date(fecha + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🧪</div><div><h2>Laboratorios que facturé</h2><p>' + esc(fTxt) + '</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="czLAnt">◀ Día anterior</button><input type="date" id="czLF" value="' + fecha + '" max="' + hoyISO() + '" style="max-width:180px"><button class="btn sec peq" id="czLSig"' + (fecha >= hoyISO() ? ' disabled' : '') + '>Día siguiente ▶</button>' + (fecha === hoyISO() ? '<button class="btn" id="czLAdd" style="margin-left:auto">＋ Agregar laboratorios</button>' : '') + '</div><div id="czLDev"></div><div id="czLForm"></div><div id="czLCot"></div><div id="czLab"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    $('czLAnt').onclick = () => labsVista(mover(-1)); $('czLSig').onclick = () => labsVista(mover(1)); $('czLF').onchange = e => e.target.value && labsVista(e.target.value);
    if (window.locDevueltas) window.locDevueltas($('czLDev'), () => labsVista(fecha)); /* v305 · devueltas por laboratorio */
    if ($('czLAdd')) $('czLAdd').onclick = () => labForm(fecha); if (window.cotCuadro && fecha === hoyISO()) window.cotCuadro($('czLCot'), () => labsVista(fecha));
    const tok = C.tok = (C.tok || 0) + 1;
    const r = await labsDe(fecha), box = $('czLab'), todos = ger() && !C.vista;
    if (tok !== C.tok || !box) return;
    if (r.error) { box.innerHTML = '<div class="aviso mal">No se pudieron leer los laboratorios: ' + esc(r.error.message || '') + '</div>'; return; }
    if (!r.pacientes.length) { box.innerHTML = '<div class="card"><p class="muted" style="margin:0">No hay laboratorios facturados' + (todos ? '' : ' por usted') + ' este día.</p></div>'; return; }
    const tot = r.pacientes.reduce((t, p) => t + p.examenes.reduce((a, x) => a + (Number(x.valor || x.valor_hoja) || 0), 0), 0);
    setTimeout(() => enlazarFlujo(box, r, fecha, () => labsVista(fecha)), 0);
    const est = (x, p) => { const f = p.flujo || {}, e = f.procesado_en && !/LISTO|ENTREG/i.test(x.resultado || '') ? ((f.pendientes || '').indexOf(x.examen) >= 0 ? 'EN PROCESO' : 'LISTO') : String(x.resultado || 'PENDIENTE').toUpperCase(); const c = /LISTO|ENTREG/.test(e) ? '#0f6f5c' : /PROCESO/.test(e) ? '#c46200' : '#5b6b67'; return '<span style="font-size:11.5px;font-weight:800;color:' + c + ';background:' + c + '14;border-radius:8px;padding:2px 8px;white-space:nowrap">' + esc(e) + '</span>'; };
    box.innerHTML = '<div class="cz-kpis" style="margin-bottom:12px"><div class="cz-k p6" data-ico="🧑"><i>🧑</i><span>Pacientes</span><b>' + r.pacientes.length + '</b></div><div class="cz-k p3" data-ico="🧪"><i>🧪</i><span>Exámenes</span><b>' + r.n + '</b></div><div class="cz-k p1" data-ico="💵"><i>💵</i><span>Valor</span><b>' + pesos(tot) + '</b></div></div>' +
      r.pacientes.map((p, i) => '<div class="card" style="border-left:6px solid #3d8fc4;padding:14px 16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:16.5px">' + (i + 1) + '. ' + esc(p.paciente || '') + '</b><br><span class="muted">C.C. ' + esc(p.documento || '—') + ' · ' + esc(Object.keys(p.facturas).join(', ') || 'sin factura') + (todos ? ' · facturó ' + esc(p.cajero || '—') : '') + '</span></div><span style="background:#1c5d93;color:#fff;border-radius:20px;padding:4px 12px;font-weight:800">' + p.examenes.length + (p.examenes.length === 1 ? ' examen' : ' exámenes') + '</span>' + flujoBotones(p, i) + (window.resBoton ? window.resBoton(p.documento, p.paciente) : '') + '</div>' + flujoLinea(p) +
        '<table style="margin-top:8px"><tr><th>Examen</th><th>Estado</th><th class="der">Valor</th></tr>' + p.examenes.map(x => '<tr><td>' + esc(x.examen || '') + (x.remision ? ' <span class="muted" style="font-size:12px">· remitido</span>' : '') + (x.manager_ref ? '' : ' <span style="font-size:11px;font-weight:800;color:#8a4b00;background:#fff1dc;border-radius:8px;padding:1px 7px;white-space:nowrap">📝 Falta en Manager</span>') + '</td><td>' + est(x, p) + '</td><td class="der">' + pesos(Number(x.valor || x.valor_hoja) || 0) + '</td></tr>').join('') + '</table></div>').join('');
  }

  /* ===== CONSULTAS QUE FACTURÉ (v82): solo las 4 de todos los días ===== */
  const TIPOS_CONS = [
    ['MG', '🩺', 'Consulta médica general', 'p1', /^8902(01|02)/, /CONSULTA.*(PRIMERA VEZ)?.*MEDICINA GENERAL/],
    ['CMG', '🔁', 'Control medicina general', 'p3', /^8903(01|02)/, /CONTROL.*MEDICINA GENERAL|MEDICINA GENERAL.*CONTROL/],
    ['PS', '🧠', 'Consulta psicológica', 'p4', /^89020?8|^8903(08)/, /CONSULTA.*PSICOLOG/],
    ['TP', '💬', 'Terapia por psicología', 'p5', /^9431|^9441/, /PSICOTERAPIA|TERAPIA.*PSICOLOG|PSICOLOG.*TERAPIA/],
    ['LE', '📄', 'Lectura de exámenes', 'p6', /^(?!)/, /LECTURA.*(EXAMEN|RESULTAD)/]];
  const tipoCons = (desc, cod) => { const d = norm(desc).replace(/([A-Z])/g, '$1'), D = String(desc || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), c = String(cod || '');
    if (TIPOS_CONS[4][5].test(D)) return 'LE';
    if (TIPOS_CONS[3][5].test(D) || TIPOS_CONS[3][4].test(c)) return 'TP';
    if (TIPOS_CONS[1][5].test(D) || TIPOS_CONS[1][4].test(c)) return 'CMG';
    if (TIPOS_CONS[2][5].test(D) || (/PSICOLOG/.test(D) && /CONSULTA/.test(D))) return 'PS';
    if (TIPOS_CONS[0][5].test(D) || TIPOS_CONS[0][4].test(c)) return 'MG';
    return null; };
  async function consultasDe(fecha) {
    const out = { lista: [], porTipo: { MG: 0, CMG: 0, PS: 0, TP: 0, LE: 0 }, total: 0, valor: 0, sinTipo: [] };
    const todos = ger() && !C.vista, nom = nombreVista();
    const [liq, at] = await Promise.all([liqDia(fecha),
      sb.from('atenciones').select('id,paciente,documento,registrado_por,tipo_usuario,forma_pago,items,servicios,creado,nota').eq('fecha', fecha).eq('seccion', 'CONSULTA').neq('estado', 'ANULADA').then(r => r, () => ({}))]);
    const filas = (liq && liq.data && liq.data.filas || []).filter(f => todos || (C.vista ? esMio(f.nombre, nom) : f.cajero !== 'GENERAL'));
    const vistos = {};
    filas.forEach(f => ((f.datos && f.datos.facturas) || []).forEach(fc => { if (fc.anulada) return; (fc.items || []).forEach(i => { const t = tipoCons(i.desc, i.cod); if (!t) return;
      vistos[(fc.cedula || '') + '|' + t] = 1;
      out.lista.push({ t, paciente: fc.paciente, documento: fc.cedula, hora: fc.hora, factura: fc.nro, tarifa: fc.tarifa, forma: String(fc.forma || '').replace(/\s*\(.*\)/, ''), valor: Number(i.valor) || 0, quien: f.nombre, fuente: 'Manager' }); }); }));
    (at && at.data || []).filter(a => todos || esMio(a.registrado_por, nom)).forEach(a => { if (!(a.items && a.items.length) && !(a.servicios && a.servicios.length)) out.sinTipo.push(a); });
    (at && at.data || []).filter(a => todos || esMio(a.registrado_por, nom)).forEach(a => ((a.items && a.items.length ? a.items : (a.servicios || []).map(n => ({ nombre: n })))).forEach(i => { const t = tipoCons(i.nombre); if (!t || vistos[(a.documento || '') + '|' + t]) return;
      out.lista.push({ t, paciente: a.paciente, documento: a.documento, hora: a.creado ? new Date(a.creado).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false }) : '', factura: 'Registrada en la app' + (t === 'LE' && a.nota ? ' · ' + a.nota : ''), tarifa: a.tipo_usuario, forma: a.forma_pago, valor: Number(i.precio) || 0, quien: a.registrado_por, fuente: 'App' }); }));
    out.lista.sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    out.lista.forEach(x => { out.porTipo[x.t]++; out.total++; out.valor += x.valor; });
    return out;
  }
  async function consVista(fecha, filtro) {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const fTxt = new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mover = n => { const d = new Date(fecha + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🩺</div><div><h2>Consultas: agenda y cobro</h2><p>' + esc(fTxt) + '</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="csAnt">◀ Día anterior</button><input type="date" id="csF" value="' + fecha + '" max="' + hoyISO() + '" style="max-width:180px"><button class="btn sec peq" id="csSig"' + (fecha >= hoyISO() ? ' disabled' : '') + '>Día siguiente ▶</button>' + '<button id="csAdd" style="display:none"></button></div><div id="csAgenda"></div><div id="csForm"></div><div id="csBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    $('csAdd').onclick = () => consForm(fecha, filtro);
    if (window.agUBloque) window.agUBloque($('csAgenda'), filtro === 'PS' || filtro === 'TP' ? ['psicolog'] : filtro ? ['medicina general'] : ['medicina general', 'psicolog'], fecha);
    $('csAnt').onclick = () => consVista(mover(-1), filtro); $('csSig').onclick = () => consVista(mover(1), filtro); $('csF').onchange = e => e.target.value && consVista(e.target.value, filtro);
    const tok = C.tok = (C.tok || 0) + 1;
    const r = await consultasDe(fecha), box = $('csBox'), todos = ger() && !C.vista;
    if (tok !== C.tok || !box) return; /* ya se pidió otra fecha */
    const tiles = '<div class="cz-kpis" style="margin-bottom:12px">' + TIPOS_CONS.map(t => '<div class="cz-k ' + t[3] + '" data-ico="' + t[1] + '" data-csf="' + t[0] + '" style="' + (filtro === t[0] ? 'outline:3px solid var(--v);' : '') + '"><i>' + t[1] + '</i><span>' + t[2] + '</span><b>' + r.porTipo[t[0]] + '</b><small>' + pesos(r.lista.filter(x => x.t === t[0]).reduce((a, x) => a + x.valor, 0)) + '</small></div>').join('') + '</div>';
    const grupos = TIPOS_CONS.filter(t => !filtro || filtro === t[0]).map(t => { const L = r.lista.filter(x => x.t === t[0]); if (!L.length) return '';
      return '<div class="card" style="border-left:6px solid #8a6fc4;padding:14px 16px"><h3 style="margin:0 0 8px;color:var(--v)">' + t[1] + ' ' + t[2] + ' (' + L.length + ')</h3><table><tr><th>Hora</th><th>Paciente</th><th>Tarifa</th><th>Pago</th>' + (todos ? '<th>Facturó</th>' : '') + '<th class="der">Valor</th></tr>' +
        L.map(x => '<tr><td>' + esc(x.hora || '') + '</td><td><b>' + esc(x.paciente || '') + '</b><br><span class="muted" style="font-size:12px">C.C. ' + esc(x.documento || '—') + ' · ' + esc(x.factura || '') + '</span></td><td>' + esc(x.tarifa || '') + '</td><td>' + esc(x.forma || '') + '</td>' + (todos ? '<td>' + esc(primerNombre(x.quien)) + '</td>' : '') + '<td class="der">' + pesos(x.valor) + '</td></tr>').join('') + '</table></div>'; }).join('');
    const sinT = r.sinTipo.length ? '<div class="aviso nar" style="margin-bottom:10px">⚠ ' + r.sinTipo.length + ' consulta(s) registrada(s) sin decir cuál es: ' + r.sinTipo.map(a => esc(a.paciente || '') + ' (' + esc(primerNombre(a.registrado_por)) + ')').join(', ') + '. Regístrela otra vez con «＋ Agregar consulta» y pídale a gerencia anular la anterior.</div>' : '';
    box.innerHTML = sinT + tiles + (filtro ? '<p style="margin:0 0 8px"><button class="btn sec peq" id="csTodas">Ver todas</button></p>' : '') + (grupos || '<div class="card"><p class="muted" style="margin:0">No hay consultas de estas 5 clases' + (todos ? '' : ' facturadas por usted') + ' este día.' + (fecha === hoyISO() ? ' Las de Manager aparecen cuando se saca la copia.' : '') + '</p></div>');
    box.querySelectorAll('[data-csf]').forEach(b => b.onclick = () => consVista(fecha, filtro === b.dataset.csf ? null : b.dataset.csf));
    if ($('csTodas')) $('csTodas').onclick = () => consVista(fecha, null);
  }



  /* ===== v118: MEDICAMENTOS QUE FACTURÉ (particular, TTP o convenio) =====
     Precios de Manager bodegas 9 y 10: lista 1 particular, lista 2 TTP, lista 3 convenio */
  const tipoMed = t => /TTP/i.test(t || '') ? 'TTP' : /CONVEN/i.test(t || '') ? 'CONVENIO' : 'PARTICULAR';
  async function medsDe(fecha) {
    const out = { lista: [], valor: 0 }, todos = ger() && !C.vista, nom = nombreVista();
    const [liq, at] = await Promise.all([liqDia(fecha),
      sb.from('atenciones').select('id,paciente,documento,registrado_por,tipo_usuario,forma_pago,items,valor,creado').eq('fecha', fecha).eq('seccion', 'MEDICAMENTOS').neq('estado', 'ANULADA').then(r => r, () => ({}))]);
    const filas = (liq && liq.data && liq.data.filas || []).filter(f => todos || (C.vista ? esMio(f.nombre, nom) : f.cajero !== 'GENERAL'));
    filas.forEach(f => ((f.datos && f.datos.facturas) || []).forEach(fc => { if (fc.anulada) return; const M = (fc.items || []).filter(i => i.clase && i.clase !== 'SERVICIO'); if (!M.length) return;
      out.lista.push({ paciente: fc.paciente, documento: fc.cedula, hora: fc.hora, factura: fc.nro, tipo: tipoMed(fc.tarifa), forma: String(fc.forma || '').replace(/\s*\(.*\)/, ''), meds: M.map(i => (i.cant || 1) + ' × ' + i.desc), valor: M.reduce((a, i) => a + (Number(i.valor) || 0), 0), quien: f.nombre, fuente: 'Manager' }); }));
    (at && at.data || []).filter(a => todos || esMio(a.registrado_por, nom)).forEach(a => out.lista.push({ paciente: a.paciente, documento: a.documento, hora: a.creado ? new Date(a.creado).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false }) : '', factura: 'Registrado en la app', tipo: tipoMed(a.tipo_usuario), forma: a.forma_pago, meds: (a.items || []).map(i => (i.cantidad || 1) + ' × ' + i.nombre), valor: Number(a.valor) || 0, quien: a.registrado_por, fuente: 'App' }));
    out.lista.sort((a, b) => String(a.hora).localeCompare(String(b.hora))); out.valor = out.lista.reduce((a, x) => a + x.valor, 0);
    return out;
  }
  async function medVista(fecha, filtro) {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const fTxt = new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mover = n => { const d = new Date(fecha + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">💊</div><div><h2>Medicamentos que facturé</h2><p>' + esc(fTxt) + '</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="mdAnt">◀ Día anterior</button><input type="date" id="mdF" value="' + fecha + '" max="' + hoyISO() + '" style="max-width:180px"><button class="btn sec peq" id="mdSig"' + (fecha >= hoyISO() ? ' disabled' : '') + '>Día siguiente ▶</button>' + (fecha === hoyISO() ? '<button class="btn" id="mdAdd" style="margin-left:auto">＋ Facturar medicamentos</button>' : '') + '</div><div id="mdForm"></div><div id="mdBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    $('mdAnt').onclick = () => medVista(mover(-1), filtro); $('mdSig').onclick = () => medVista(mover(1), filtro); $('mdF').onchange = e => e.target.value && medVista(e.target.value, filtro);
    if ($('mdAdd')) $('mdAdd').onclick = () => medForm(fecha);
    const r = await medsDe(fecha), box = $('mdBox'), todos = ger() && !C.vista; if (!box) return;
    const T = [['PARTICULAR', 'Particular', 'p1', '🧑'], ['TTP', 'TTP', 'p3', '💳'], ['CONVENIO', 'Convenio', 'p4', '🤝']];
    const tiles = '<div class="cz-kpis" style="margin-bottom:12px">' + T.map(t => { const L = r.lista.filter(x => x.tipo === t[0]); return '<div class="cz-k ' + t[2] + '" data-ico="' + t[3] + '" data-mdf="' + t[0] + '" style="cursor:pointer;' + (filtro === t[0] ? 'outline:3px solid var(--v);' : '') + '"><i>' + t[3] + '</i><span>' + t[1] + '</span><b>' + L.length + '</b><small>' + pesos(L.reduce((a, x) => a + x.valor, 0)) + '</small></div>'; }).join('') + '</div>';
    const V = r.lista.filter(x => !filtro || x.tipo === filtro);
    box.innerHTML = tiles + (V.length ? '<div class="card" style="border-left:6px solid #2a7fc0;padding:14px 16px"><table><tr><th>Hora</th><th>Paciente</th><th>Medicamentos</th><th>Tipo</th><th>Pago</th>' + (todos ? '<th>Facturó</th>' : '') + '<th class="der">Valor</th></tr>' +
      V.map(x => '<tr><td>' + esc(x.hora || '') + '</td><td><b>' + esc(x.paciente || '') + '</b><br><span class="muted" style="font-size:12px">C.C. ' + esc(x.documento || '—') + ' · ' + esc(x.factura || '') + '</span></td><td style="font-size:13px">' + x.meds.map(esc).join('<br>') + '</td><td>' + esc(x.tipo === 'CONVENIO' ? 'Convenio' : x.tipo === 'TTP' ? 'TTP' : 'Particular') + '</td><td>' + esc(x.forma || '') + '</td>' + (todos ? '<td>' + esc(primerNombre(x.quien)) + '</td>' : '') + '<td class="der">' + pesos(x.valor) + '</td></tr>').join('') + '</table></div>'
      : '<div class="card"><p class="muted" style="margin:0">No hay medicamentos facturados ' + (filtro ? '(' + filtro.toLowerCase() + ') ' : '') + 'este día.' + (fecha === hoyISO() ? ' Los de Manager aparecen cuando se saca la copia.' : '') + '</p></div>');
    box.querySelectorAll('[data-mdf]').forEach(b => b.onclick = () => medVista(fecha, filtro === b.dataset.mdf ? null : b.dataset.mdf));
  }
  function medForm(fecha) {
    const F = { usu: 'PARTICULAR', pago: 'EFECTIVO', L: [], R: [] }, box = $('mdForm'); $('mdAdd').style.display = 'none';
    const precio = m => (window.pxFunc && window.pxFunc(F.func, m)) || Number(F.usu === 'TTP' ? m.ttp : F.usu === 'CONVENIO' ? m.convenio : m.particular) || 0;
    box.innerHTML = '<div class="card" style="border:2px solid #2a7fc0"><h3 style="margin:0 0 10px;color:#1c5d93">＋ Facturar medicamentos</h3>' +
      '<div class="cob-p"><i>1</i>Paciente</div><div class="grid g2"><div><label>Cédula</label><input id="mfDoc" inputmode="numeric" placeholder="Solo números"></div><div><label>Nombre completo</label><input id="mfNom" placeholder="Nombre del paciente"></div></div><div id="mfInfo"></div><div id="mfResto" hidden><div class="cob-p"><i>2</i>Medicamentos</div><label>Tarifa</label><div class="chips" id="mfUsu"></div>' +
      '<label style="margin-top:10px;display:block">Buscar medicamento (nombre, código o código de barras)</label><input id="mfBus" placeholder="Ej.: acetaminofen, losartan…"><div id="mfRes" style="margin-top:6px"></div><div id="mfLb"></div>' +
      '<div id="mfLin" style="margin-top:10px"></div>' +
      '<div class="cob-p"><i>3</i>Pago</div>' + window.cobPagoHtml('mf') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="mfGuardar">🧾 Guardar, facturar e imprimir</button><button class="btn sec" id="mfCancelar">Cancelar</button></div><div id="mfMsg"></div><p class="muted" style="font-size:12px;margin:8px 0 0">Precios de Manager: lista 1 particular, lista 2 TTP, lista 3 convenio. Recuerde facturarlo también en Manager.</p></div>';
    const USU = [['PARTICULAR', 'Particular'], ['TTP', 'TTP'], ['CONVENIO', 'Convenio']];
    const lineas = () => { const tot = F.L.reduce((a, l) => a + l.cant * precio(l.m), 0);
      $('mfLin').innerHTML = F.L.length ? '<table><tr><th>Medicamento</th><th>Cant.</th><th class="der">Precio ' + esc(USU.find(u => u[0] === F.usu)[1]) + '</th><th class="der">Subtotal</th><th></th></tr>' + F.L.map((l, i) => '<tr><td>' + esc(l.m.nombre) + (precio(l.m) ? '' : ' <b style="color:#c0392b">' + (l.dep ? 'sin tarifa del depósito' : 'sin precio') + '</b>') + window.medLoteCelda(l, i) + '</td><td>' + window.presCelda(l, i, 'data-mfc') + '</td><td class="der">' + window.presPrecio(l, precio(l.m)) + '</td><td class="der">' + pesos(l.cant * precio(l.m)) + '</td><td><button class="btn sec peq" data-mfx="' + i + '">✖</button></td></tr>').join('') + '<tr><td colspan="3"><b>Total</b></td><td class="der"><b>' + pesos(tot) + '</b></td><td></td></tr></table>' : '<p class="muted" style="margin:0">Busque y toque los medicamentos para agregarlos.</p>';
      F.verPago && F.verPago(); $('mfLin').querySelectorAll('[data-mfc]').forEach(x => x.onchange = () => { F.L[+x.dataset.mfc].cant = Math.max(1, Math.round(+x.value) || 1) * (+x.dataset.pux || 1); lineas(); }); window.presEnlazar($('mfLin'), F.L, lineas); /* v414 caja/unidad: l.cant sigue en unidades */
      $('mfLin').querySelectorAll('[data-mfx]').forEach(x => x.onclick = () => { F.L.splice(+x.dataset.mfx, 1); lineas(); }); window.medLoteEnlazar($('mfLin'), F.L, lineas); }; /* v414: redibuja (antes despachaba change al input, que ahora puede estar en cajas) */
    const resultados = () => { $('mfRes').innerHTML = F.R.length ? F.R.map((m, i) => '<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #eef3f1;cursor:pointer" data-mfa="' + i + '"><div style="flex:1"><b>' + esc(m.nombre) + '</b><br><span class="muted" style="font-size:12px">' + (m.laboratorio ? '🏭 <b>' + esc(m.laboratorio) + '</b> · ' : '') + 'Cód. ' + esc(m.codigo) + ' · bodega ' + esc(m.bodega) + ' · ' + (Number(m.existen) > 0 ? Number(m.existen) + ' disponibles' : '<b style="color:#c0392b">agotado</b>') + '</span></div><span style="font-size:12.5px;text-align:right">Part. ' + window.presBusca(m, m.particular) + '<br>TTP ' + window.presBusca(m, m.ttp) + ' · Conv. ' + window.presBusca(m, m.convenio) + '</span><button class="btn peq">＋</button></div>').join('') : '';
      $('mfRes').querySelectorAll('[data-mfa]').forEach(x => x.onclick = () => { const m = F.R[+x.dataset.mfa], ya = F.L.find(l => l.m.codigo === m.codigo); if (ya) ya.cant += window.presPaso(ya); else F.L.push(Object.assign({ m }, window.presNueva(m))); $('mfBus').value = ''; F.R = []; resultados(); lineas(); }); };
    window.cobLibre($('mfLb'), { titulo: 'Medicamento o producto que no está en la lista', ej: 'Ej.: NOMBRE, CONCENTRACIÓN Y PRESENTACIÓN', texto: () => $('mfBus').value }, x => { if (F.L.some(l => l.m.nombre === x.nombre)) return false; F.L.push({ m: { codigo: null, bodega: null, nombre: x.nombre, particular: x.precio, ttp: x.precio, convenio: x.precio, manual: true }, cant: 1 }); $('mfBus').value = ''; F.R = []; resultados(); lineas(); });
    const ponUsu = k => { F.usu = k; chips('mfUsu', F.US ? USU.filter(u => u[0] !== 'TTP') : USU, F.usu, ponUsu); lineas(); };
    chips('mfUsu', USU, F.usu, ponUsu); window.cobPago('mf', F, () => F.L.reduce((a, l) => a + l.cant * precio(l.m), 0)); lineas();
    let tB = null; $('mfBus').oninput = () => { clearTimeout(tB); tB = setTimeout(async () => { const t = $('mfBus').value.trim(); if (t.length < 3) { F.R = []; return resultados(); }
      const { data, error } = await sb.rpc('med_buscar', { p_texto: t }); F.R = error ? [] : (data || []); if (F.R.length) await window.farmPres(F.R.map(m => m.codigo)); /* v414 */ if (error) $('mfRes').innerHTML = '<p class="muted">No se pudo buscar: ' + esc(error.message) + '</p>'; else resultados(); }, 350); };
    window.cobPaciente('mf', F, ponUsu, () => $('mfBus').focus());
    $('mfCancelar').onclick = () => { box.innerHTML = ''; $('mdAdd').style.display = ''; };
    $('mfGuardar').onclick = async () => {
      const doc = $('mfDoc').value.replace(/\D/g, ''), nom = $('mfNom').value.trim().replace(/\s+/g, ' ').toUpperCase();
      if (!/^\d{4,20}$/.test(doc)) return msg('mfMsg', 'Escriba la cédula (solo números).', 'mal');
      if (!F.listo) return msg('mfMsg', 'Primero complete la ficha del paciente.', 'mal');
      if (nom.length < 5) return msg('mfMsg', 'Escriba el nombre completo.', 'mal');
      if (!F.L.length) return msg('mfMsg', 'Agregue al menos un medicamento.', 'mal');
      if (F.L.some(l => !precio(l.m))) return msg('mfMsg', 'Hay medicamentos sin precio para ' + F.usu.toLowerCase() + '. Avísele a gerencia.', 'mal');
      const PG = F.leerPago(); if (PG.mal) return msg('mfMsg', PG.mal, 'mal');
      let ttpPend = false, motivo = null;
      if (F.usu === 'TTP') { const t = F.ttp; if (!t) { ttpPend = true; motivo = 'no aparece en Usuarios TTP'; } else if (String(t.estado || '').toLowerCase() !== 'activos') { ttpPend = true; motivo = 'estado ' + (t.estado || 'sin estado'); } else if (t.meses_mora) { ttpPend = true; motivo = 'en mora: ' + t.meses_mora + ' mes(es)'; } }
      const items = F.L.map(l => ({ codigo: l.m.codigo, nombre: l.m.nombre, cantidad: l.cant, precio: precio(l.m), bodega: l.m.bodega, lote: l.lote || undefined, vence: l.vence || undefined, lotes: l.lotes && l.lotes.length > 1 ? l.lotes.map(o => ({ bodega: o.bodega, lote: o.lote, vence: o.vence, cantidad: o.cant })) : undefined, manual: l.m.manual || undefined , ...window.medLoteExtra(l) })), v = items.reduce((a, i) => a + i.cantidad * i.precio, 0);
      const fila = { fecha, seccion: 'MEDICAMENTOS', documento: doc, paciente: nom, tipo_usuario: F.usu, forma_pago: PG.k, servicios: items.map(i => i.cantidad + ' × ' + i.nombre), items, valor: v,
        efectivo: PG.ef, transferencia: PG.tr, ttp_pendiente: ttpPend, ttp_motivo: motivo, nota: C.vista ? 'Registrado por gerencia' : null, registrado_por: C.vista ? C.vista.nombre : YO.nombre };
      $('mfGuardar').disabled = true; const G = await window.cobGuardar(fila, F, PG), error = G.error; $('mfGuardar').disabled = false;
      if (error) return msg('mfMsg', 'No se guardó: ' + esc(error.message), 'mal');
      window.cobAviso(G, 'Medicamentos registrados para ' + nom + ' · ' + pesos(v)); medVista(fecha);
    };
  }

  /* ===== v98: ESPECIALISTAS QUE FACTURÉ, GASTOS y dinero del día ===== */
  const ESPS = [['DERMATOLOGIA', 'Dermatología', '🧴'], ['GINECOLOGIA', 'Ginecología', '🌸'], ['MEDICINA_INTERNA', 'Medicina interna', '🫀'], ['OTORRINOLARINGOLOGIA', 'Otorrino', '👂'], ['RADIOLOGIA', 'Ecografías y radiología', '🩻'], ['MEDICINA_LABORAL', 'Medicina laboral', '👷'], ['UROLOGIA', 'Urología', '🩺'], ['PSIQUIATRIA', 'Psiquiatría y neuropsiquiatría', '🧩'], ['PEDIATRIA', 'Pediatría', '🧸'], ['ORTOPEDIA', 'Ortopedia', '🦴'], ['OFTALMOLOGIA', 'Oftalmología', '👁️'], ['NUTRICION', 'Nutrición', '🥗'], ['ESTETICA', 'Procedimientos cosméticos', '✨']], /* v183: las nuevas salen cuando se registra su especialista */ ESP_NUEVAS = { PEDIATRIA: 'Pediatría', ORTOPEDIA: 'Ortopedia y traumatología', OFTALMOLOGIA: 'Oftalmología', NUTRICION: 'Nutrición y dietética', ESTETICA: 'Medicina estética' };
  const SECX = ESPS.concat([['PROCEDIMIENTOS', 'Procedimientos', '💉']]);
  const ESP_PROPIOS = { DERMATOLOGIA: /DERMATOL|CAUTERIZ|CRIOTERAP|BIOPSIA DE PIEL|NEVUS|LESION/, GINECOLOGIA: /GINECOL|CITOLOG|COLPOSC|ECOGRAFIA (PELVICA|TRANSVAG|OBSTET)|DIU|IMPLANTE SUBDERM/, MEDICINA_INTERNA: /MEDICINA INTERNA|ESPIROMETR|ELECTROCARDIO/, OTORRINOLARINGOLOGIA: /OTORRINO|LAVADO DE OIDO|AUDIOMETR|NASOFARINGO/, RADIOLOGIA: /ECOGRAF|RADIOGRAF|DOPPLER/, MEDICINA_LABORAL: /MEDICINA (DEL TRABAJO|LABORAL)|OCUPACIONAL|EVALUACION MEDICA/, UROLOGIA: /(^|[^E])UROLOG|PROSTAT|VASECTOM|CISTOSC|UROFLUJO|CIRCUNCIS|ECOGRAFIA (DE VIAS URINARIAS|RENAL|TESTIC|ESCROT)|DOPPLER TESTIC/, PSIQUIATRIA: /PSIQUIATR/, PEDIATRIA: /PEDIATR/, ORTOPEDIA: /ORTOPED|INFILTRA|YESO|FERULA/, OFTALMOLOGIA: /OFTALMOL/, NUTRICION: /NUTRICI/, ESTETICA: /ESTETIC|FACIAL|MASAJE|LASER|PEEL/ };
  async function misAtHoy() {
    const { data } = await sb.from('atenciones').select('id,seccion,paciente,documento,servicios,valor,efectivo,transferencia,forma_pago,tipo_usuario,registrado_por,creado,estado').eq('fecha', hoyISO()).neq('estado', 'ANULADA').then(r => r, () => ({}));
    const todos = ger() && !C.vista; return (data || []).filter(a => todos || esMio(a.registrado_por, nombreVista()));
  }
  async function gastosDe(fecha) {
    const { data } = await sb.from('caja').select('*').eq('fecha', fecha).eq('tipo', 'GASTO').then(r => r, () => ({}));
    const todos = ger() && !C.vista; return (data || []).filter(g => !g.anulado && (todos || esMio(g.registrado_por, nombreVista())));
  }
  async function espVista() {
    const sec = $('t-cuadros'), ACe = window.HCF ? await window.HCF.activas().catch(() => []) : []; window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">👩‍⚕️</div><div><h2>Especialistas</h2><p>Cada paciente empieza con su cita: toque la especialidad para agendar, y cuando llegue, «Atender y cobrar»</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="cz-mods" style="margin-bottom:12px">' + ESPS.filter(e => !ESP_NUEVAS[e[0]] || ACe.includes(ESP_NUEVAS[e[0]])).map(e => '<button class="cz-m a" data-ico="' + e[2] + '" data-esp="' + e[0] + '"><span class="ic">' + e[2] + '</span><b>' + esc(e[1]) + '</b><small>Agendar · confirmar · atender y cobrar</small></button>').join('') + '</div><div id="espForm"></div><div id="espBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    const ESP_AG = { DERMATOLOGIA: 'dermatolog', GINECOLOGIA: 'ginecolog', MEDICINA_INTERNA: 'medicina interna', OTORRINOLARINGOLOGIA: 'otorrino', RADIOLOGIA: 'radiolog', MEDICINA_LABORAL: 'laboral', UROLOGIA: 'urolog', PSIQUIATRIA: 'psiquiatr', PEDIATRIA: 'pediatr', ORTOPEDIA: 'ortoped', OFTALMOLOGIA: 'oftalmolog', NUTRICION: 'nutric', ESTETICA: 'estetic' };
    sec.querySelectorAll('[data-esp]').forEach(b => b.onclick = () => window.agUServicio ? window.agUServicio(ESP_AG[b.dataset.esp] || b.dataset.esp) : espForm(b.dataset.esp));
    const L = (await misAtHoy()).filter(a => ESPS.some(e => e[0] === a.seccion)); if (!$('espBox')) return;
    const tot = L.reduce((x, a) => x + (Number(a.valor) || 0), 0);
    $('espBox').innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Hoy: ' + L.length + ' · ' + pesos(tot) + '</h3>' + (L.length ? '<table><tr><th>Especialidad</th><th>Paciente</th><th>Servicios</th><th>Tipo</th><th>Pago</th><th class="der">Valor</th></tr>' +
      L.map(a => '<tr><td>' + esc((ESPS.find(e => e[0] === a.seccion) || [, a.seccion])[1]) + '</td><td><b>' + esc(a.paciente || '') + '</b><br><span class="muted" style="font-size:12px">C.C. ' + esc(a.documento || '') + '</span></td><td style="font-size:12.5px">' + esc((a.servicios || []).join(', ')) + '</td><td>' + esc(a.tipo_usuario || '') + '</td><td>' + esc(a.forma_pago || '') + '</td><td class="der">' + pesos(a.valor || 0) + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Todavía no ha atendido especialistas hoy.</p>') + '</div>';
  }
  async function espForm(seccion) {
    const E = SECX.find(e => e[0] === seccion), F = { usu: 'PARTICULAR', pago: 'EFECTIVO', sel: {} }, box = $('espForm'); window.scrollTo(0, 0);
    box.innerHTML = '<div class="card" style="border:2px solid #1c5d93"><h3 style="margin:0 0 10px;color:#1c5d93">' + E[2] + ' ' + esc(E[1]) + ' · registrar paciente</h3>' +
      '<div class="cob-p"><i>1</i>Paciente</div><div class="grid g2"><div><label>Cédula</label><input id="efDoc" inputmode="numeric" placeholder="Solo números"></div><div><label>Nombre completo</label><input id="efNom"></div></div><div id="efInfo"></div><div id="efResto" hidden><div class="cob-p"><i>2</i>Servicios</div><label>Tarifa</label><div class="chips" id="efUsu"></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:end;gap:8px;margin-top:10px"><label style="display:block">Servicios</label>' + (seccion === 'ESTETICA' || seccion === 'PROCEDIMIENTOS' ? '<button class="btn sec peq" id="efNuevo" type="button">＋ Crear procedimiento nuevo</button>' : '') + '</div><div id="efNuevoBox"></div><input id="efBus" placeholder="Buscar servicio…"><div id="efLista" style="max-height:260px;overflow:auto;margin-top:6px"></div><div id="efLb"></div><div id="efTot" style="margin-top:8px"></div>' +
      '<div class="cob-p"><i>3</i>Pago</div>' + window.cobPagoHtml('ef') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="efGuardar">🧾 Guardar, facturar e imprimir</button><button class="btn sec" id="efCancelar">Cancelar</button></div><div id="efMsg"></div></div>';
    let CAT = [];
    /* v222 · medicamentos del depósito dentro del procedimiento: el precio de la línea es cantidad × tarifa */
    const medP = m => { const v = (window.pxFunc && window.pxFunc(F.func, m)) || Number(F.usu === 'TTP' && !(F.func && !F.func.ttp_med) ? m.ttp : F.usu === 'CONVENIO' ? m.convenio : m.particular); return v > 0 ? v : null; }, medX = (m, c, p) => ({ nombre: (c > 1 ? c + ' × ' : '') + m.nombre, precio: p == null ? null : c * p, unit: p, cant: c, m });
    /* v268 · cantidad en los procedimientos (ej.: lavado de los dos oídos): cada unidad va como una línea, así se liquida y se suma bien; en la factura sale junta con su cantidad */
    F.n = {}; const nSel = x => x.m ? 1 : F.n[x.nombre] || 1, lineasSel = () => Object.values(F.sel).flatMap(x => Array.from({ length: nSel(x) }, () => x));
    const pintar = () => { const q = ($('efBus').value || '').toUpperCase();
      $('efLista').innerHTML = CAT.filter(x => !q || x.nombre.toUpperCase().indexOf(q) >= 0).slice(0, 80).map((x, i) => '<label style="display:flex;gap:8px;align-items:center;padding:5px 8px;border-bottom:1px solid #eef3f1;text-transform:none;font-weight:400;color:inherit"><input type="checkbox" data-efs="' + esc(x.nombre) + '"' + (F.sel[x.nombre] ? ' checked' : '') + ' style="width:18px;height:18px;flex:none;margin:0"><span style="flex:1">' + (x.m ? '💊 ' : x.manual ? '✍️ ' : x.propio ? '⭐ ' : '') + esc(x.nombre) + '</span>' + (F.sel[x.nombre] && !x.m ? '<span style="display:flex;align-items:center;gap:4px"><small>Cantidad</small><button type="button" class="btn sec peq" data-efn="-1" data-nom="' + esc(x.nombre) + '" aria-label="Menos">−</button><b style="min-width:22px;text-align:center;font-size:17px">' + nSel(x) + '</b><button type="button" class="btn peq" data-efn="1" data-nom="' + esc(x.nombre) + '" aria-label="Más">＋</button></span>' : '') + '<b>' + (x.precio == null ? 'sin tarifa' : pesos(x.precio * (F.sel[x.nombre] ? nSel(x) : 1))) + '</b></label>').join('') || '<p class="muted">No hay servicios de ' + esc(E[1]) + ' para ' + F.usu + '.</p>';
      $('efLista').querySelectorAll('[data-efs]').forEach(c => c.onchange = () => { const x = CAT.find(y => y.nombre === c.dataset.efs); if (c.checked) F.sel[x.nombre] = x; else { delete F.sel[x.nombre]; delete F.n[x.nombre]; } pintar(); });
      $('efLista').querySelectorAll('[data-efn]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); const k = b.dataset.nom; F.n[k] = Math.min(20, Math.max(1, (F.n[k] || 1) + Number(b.dataset.efn))); pintar(); });
      total(); };
    const total = async () => { const it = lineasSel(), cob = it.reduce((a, x) => a + (Number(x.precio) || 0), 0);
      F.verPago && F.verPago(); $('efTot').innerHTML = it.length ? '<div class="aviso info" style="margin:0">' + it.length + ' servicio(s) · <b>' + (F.usu === 'CONVENIO' ? 'Valor: ' : 'Cobrar al paciente: ') + pesos(cob) + '</b><span id="efLiq"></span></div>' : '';
      if (it.length && window.procLiqPrevia) { const L = await window.procLiqPrevia(seccion, it, F.usu); const el = $('efLiq'); if (el && L) el.innerHTML = '<br>👨‍⚕️ Se le liquida al especialista' + (L.profesional ? ' (' + esc(L.profesional) + ')' : '') + ': <b>' + pesos(L.total) + '</b>' + (L.pendientes ? ' <span style="color:#c46200">+ ' + L.pendientes + ' por definir</span>' : ''); } };
    const cargar = async () => { const { data } = await sb.from('servicios').select('nombre,precio,valor_hoja').eq('activo', true).eq('seccion', seccion).eq('tipo_usuario', window.entUsu ? window.entUsu(F) : F.usu).order('nombre').then(r => r, () => ({}));
      const RP = ESP_PROPIOS[seccion]; CAT = (data || []).filter(x => !/\[2\]\s*$/.test(x.nombre) || x.precio != null).map(x => ({ nombre: x.nombre, precio: x.precio == null ? null : (F.usu === 'TTP' && Number(x.precio) <= 1 ? 0 : Number(x.precio)), valor_hoja: x.valor_hoja, propio: !!(RP && RP.test(String(x.nombre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase())) })).sort((a, b) => (b.propio - a.propio) || a.nombre.localeCompare(b.nombre)); if (window.entCat) CAT = window.entCat(F, seccion, CAT); const M = Object.values(F.sel).filter(x => x.manual || x.m).map(x => x.m ? medX(x.m, x.cant, medP(x.m)) : x); CAT = M.concat(CAT); F.sel = {}; M.forEach(x => F.sel[x.nombre] = x); pintar(); };
    window.cobLibre($('efLb'), { titulo: 'Servicio que no está en la lista', ej: 'Ej.: CURACIÓN ESPECIAL', texto: () => $('efBus').value, med: seccion !== 'PROCEDIMIENTOS' ? null : { precio: medP, poner: (m, c, p) => { const v = Object.values(F.sel).find(x => x.m && x.m.codigo === m.codigo); if (v) { delete F.sel[v.nombre]; CAT = CAT.filter(x => x !== v); c += v.cant; } const x = medX(m, c, p); CAT = [x].concat(CAT); F.sel[x.nombre] = x; $('efBus').value = ''; pintar(); } } }, x => { if (F.sel[x.nombre]) return false; CAT = [x].concat(CAT.filter(y => y.nombre !== x.nombre)); F.sel[x.nombre] = x; $('efBus').value = ''; pintar(); });
    const ponUsu = k => { F.usu = k; chips('efUsu', F.US || USUARIOS, F.usu, ponUsu); cargar(); };
    chips('efUsu', USUARIOS, F.usu, ponUsu); window.cobPago('ef', F, () => lineasSel().reduce((a, x) => a + (Number(x.precio) || 0), 0)); $('efBus').oninput = pintar; cargar();
    window.cobPaciente('ef', F, ponUsu, () => $('efBus').focus());
    $('efCancelar').onclick = () => { box.innerHTML = ''; };
    $('efGuardar').onclick = async () => {
      const doc = $('efDoc').value.replace(/\D/g, ''), nom = $('efNom').value.trim().replace(/\s+/g, ' ').toUpperCase(), it = lineasSel();
      if (!/^\d{4,20}$/.test(doc)) return msg('efMsg', 'Escriba la cédula (solo números).', 'mal');
      if (!F.listo) return msg('efMsg', 'Primero complete la ficha del paciente.', 'mal');
      if (nom.length < 5) return msg('efMsg', 'Escriba el nombre completo.', 'mal');
      if (!it.length) return msg('efMsg', 'Marque al menos un servicio.', 'mal');
      if (it.some(x => x.precio === null)) return msg('efMsg', 'Hay un servicio sin tarifa. Avísele a gerencia.', 'mal');
      const PG = F.leerPago(); if (PG.mal) return msg('efMsg', PG.mal, 'mal');
      let ttpPend = false, motivo = null; if (F.usu === 'TTP') { const t = F.ttp; if (!t) { ttpPend = true; motivo = 'no aparece en Usuarios TTP'; } else if (String(t.estado || '').toLowerCase() !== 'activos') { ttpPend = true; motivo = 'estado ' + (t.estado || ''); } else if (t.meses_mora) { ttpPend = true; motivo = 'en mora: ' + t.meses_mora + ' mes(es)'; } }
      const v = it.reduce((a, x) => a + (Number(x.precio) || 0), 0);
      const fila = { fecha: hoyISO(), seccion, documento: doc, paciente: nom, tipo_usuario: F.usu, forma_pago: PG.k, servicios: it.map(x => x.nombre), items: it.map(x => x.m ? { codigo: x.m.codigo, nombre: x.m.nombre, cantidad: x.cant, precio: x.unit, bodega: x.m.bodega } : { manual: x.manual || undefined, nombre: x.nombre, precio: x.precio, valor_hoja: x.valor_hoja }),
        valor: v, efectivo: PG.ef, transferencia: PG.tr, ttp_pendiente: ttpPend, ttp_motivo: motivo, nota: C.vista ? 'Registrado por gerencia' : null, registrado_por: C.vista ? C.vista.nombre : YO.nombre, cita_codigo: window.CZ_CITA_PEND || null };
      if (window.procAntesDeGuardar && !(await window.procAntesDeGuardar(fila))) return;
      $('efGuardar').disabled = true; const G = await window.cobGuardar(fila, F, PG), error = G.error; $('efGuardar').disabled = false;
      if (error) return msg('efMsg', 'No se guardó: ' + esc(error.message), 'mal');
      sb.from('pacientes').upsert({ documento: doc, nombre: nom, tipo_usuario: F.usu }, { onConflict: 'documento' }).then(() => {});
      window.cobAviso(G, E[1] + ' registrada para ' + nom); if (window.czMarcarCita) window.czMarcarCita(PG.k); if (ESPS.some(e => e[0] === seccion)) espVista(); else secVista(seccion);
    };
    if ($('efNuevo')) $('efNuevo').onclick = () => { const nb = $('efNuevoBox'); if (nb.innerHTML) { nb.innerHTML = ''; return; }
      nb.innerHTML = '<div class="card" style="background:#fff8ef;border:1.5px dashed #f0b56b;margin:8px 0"><b>＋ Procedimiento nuevo de ' + esc(E[1]) + '</b><div class="grid g2" style="margin-top:6px"><div style="grid-column:1/-1"><label>Nombre del procedimiento</label><input id="enNom" placeholder="Ej.: LIMPIEZA FACIAL PROFUNDA"></div>' +
        USUARIOS.map(u => '<div><label>Precio ' + esc(u[1]) + '</label><input data-enp="' + u[0] + '" inputmode="numeric" placeholder="$ 0"></div>').join('') + '</div><button class="btn" id="enGuardar" style="margin-top:8px">Guardar procedimiento</button><div id="enMsg"></div><p class="muted" style="margin:6px 0 0;font-size:12.5px">Gerencia revisa los procedimientos nuevos y su liquidación al especialista.</p></div>';
      nb.querySelectorAll('[data-enp]').forEach(i => i.oninput = () => { const v = i.value.replace(/\D/g, ''); i.value = v ? '$ ' + Number(v).toLocaleString('es-CO') : ''; });
      $('enGuardar').onclick = async () => { const nom = $('enNom').value.trim(), pr = {}; nb.querySelectorAll('[data-enp]').forEach(i => { const v = i.value.replace(/\D/g, ''); if (v) pr[i.dataset.enp] = Number(v); });
        if (nom.length < 4) return msg('enMsg', 'Escriba el nombre.', 'mal'); if (!pr.PARTICULAR) return msg('enMsg', 'Escriba al menos el precio particular.', 'mal');
        USUARIOS.forEach(u => { if (pr[u[0]] == null) pr[u[0]] = null; });
        const { error } = await sb.rpc('servicio_crear', { p_seccion: seccion, p_nombre: nom, p_precios: pr }); if (error) return msg('enMsg', esc(error.message), 'mal');
        toast('✅ Procedimiento creado: ' + nom.toUpperCase()); nb.innerHTML = ''; cargar(); }; };
    $('efDoc').focus();
  }
  /* v102: desde la Agenda, «Atender» abre el formulario de cobro que corresponde con el paciente ya puesto; al guardar, la cita queda atendida */
  window.czAtender = async function (c) {
    const sec = (typeof ACI_MAPA !== 'undefined' && ACI_MAPA[c.especialidad]) || c.seccion || (/PSICOLOG/i.test(c.especialidad) ? 'CONSULTA' : 'PROCEDIMIENTOS');
    const doc = String(c.documento || '').replace(/\D/g, ''), nom = c.paciente || ''; window.CZ_CITA_PEND = c.codigo; const hoy = hoyISO();
    const espera = f => new Promise(ok => { let k = 0; const t = setInterval(() => { const r = f(); if (r || ++k > 40) { clearInterval(t); ok(r); } }, 100); });
    const llenar = (d, n) => { if ($(d)) { $(d).value = doc; $(n).value = nom; $(d).dispatchEvent(new Event('input')); } };
    if (sec === 'CONSULTA' || /PSICOLOG/i.test(c.especialidad)) { await consVista(hoy, null); if ($('csAdd')) $('csAdd').click(); await espera(() => $('cfDoc')); llenar('cfDoc', 'cfNom');
      const t = /PSICOLOG/i.test(c.especialidad) ? (/TERAPIA/i.test(c.motivo || '') ? 'TP' : 'PS') : (/CONTROL/i.test(c.motivo || '') ? 'CMG' : 'MG'); const b = document.querySelector('[data-cft="' + t + '"]'); if (b) setTimeout(() => b.click(), 400); }
    else if (sec === 'LABORATORIO') { await labsVista(hoy); if ($('czLAdd')) $('czLAdd').click(); await espera(() => $('lfDoc')); llenar('lfDoc', 'lfNom'); }
    else if (ESPS.some(e => e[0] === sec)) { await espVista(); await espForm(sec); await espera(() => $('efDoc')); llenar('efDoc', 'efNom'); }
    else { await secVista(SECX.some(e => e[0] === sec) ? sec : 'PROCEDIMIENTOS'); await espera(() => $('efDoc')); llenar('efDoc', 'efNom'); }
    toast('Registre el cobro de ' + nom + ': al guardar, la cita queda como atendida.', 5000);
  };
  /* v101: cuadros propios de Procedimientos y Estética */
  async function secVista(seccion) {
    const E = SECX.find(e => e[0] === seccion), sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">' + E[2] + '</div><div><h2>' + esc(E[1]) + ' que facturé</h2><p>Registre al paciente y lo que se le hizo</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div><div id="czSala"></div><div id="espForm"></div><div id="espBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros'); if (seccion === 'PROCEDIMIENTOS' && window.sumCobros) { $('czSala')._fin = () => secVista(seccion); window.sumCobros($('czSala'), $('czSala')._fin); }
    espForm(seccion);
    const L = (await misAtHoy()).filter(a => a.seccion === seccion); if (!$('espBox')) return; const tot = L.reduce((x, a) => x + (Number(a.valor) || 0), 0);
    $('espBox').innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Hoy: ' + L.length + ' · ' + pesos(tot) + '</h3>' + (L.length ? '<table><tr><th>Paciente</th><th>Servicios</th><th>Tipo</th><th>Pago</th><th class="der">Valor</th></tr>' + L.map(a => '<tr><td><b>' + esc(a.paciente || '') + '</b><br><span class="muted" style="font-size:12px">C.C. ' + esc(a.documento || '') + '</span></td><td style="font-size:12.5px">' + esc((a.servicios || []).join(', ')) + '</td><td>' + esc(a.tipo_usuario || '') + '</td><td>' + esc(a.forma_pago || '') + '</td><td class="der">' + pesos(a.valor || 0) + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Todavía no ha registrado nada hoy.</p>') + '</div>';
  }
  async function gastosVista() {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🧾</div><div><h2>Gastos</h2><p>Lo que pagué hoy con la plata de la caja</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="border:2px solid #e0620c"><h3 style="margin:0 0 10px;color:#c46200">＋ Registrar un gasto</h3><div class="grid g2"><div><label>¿En qué se gastó?</label><input id="gaDesc" placeholder="Ej.: pasajes, aseo, papelería, mensajería"></div><div><label>Valor</label><input id="gaVal" inputmode="numeric" placeholder="$ 0" style="font-size:20px;font-weight:800"></div></div>' +
      '<button class="btn" id="gaGuardar" style="margin-top:10px;background:#e0620c">Guardar gasto</button><div id="gaMsg"></div><p class="muted" style="margin:8px 0 0;font-size:12.5px">Guarde la factura o el soporte. Si hay que corregir un gasto, pídaselo a gerencia.</p></div><div id="gaBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    const inp = $('gaVal'); inp.oninput = () => { const v = inp.value.replace(/\D/g, ''); inp.value = v ? '$ ' + Number(v).toLocaleString('es-CO') : ''; };
    $('gaGuardar').onclick = async () => { const d = $('gaDesc').value.trim(), v = Number(inp.value.replace(/\D/g, ''));
      if (d.length < 3) return msg('gaMsg', 'Escriba en qué se gastó.', 'mal'); if (!v) return msg('gaMsg', 'Escriba el valor.', 'mal');
      if (!confirm('¿Registrar el gasto «' + d + '» por ' + pesos(v) + '?')) return;
      $('gaGuardar').disabled = true; const { error } = await sb.from('caja').insert({ fecha: hoyISO(), tipo: 'GASTO', descripcion: d.toUpperCase(), valor: v, registrado_por: C.vista ? C.vista.nombre : YO.nombre }); $('gaGuardar').disabled = false;
      if (error) return msg('gaMsg', 'No se guardó: ' + esc(error.message), 'mal'); toast('✅ Gasto registrado: ' + pesos(v)); gastosVista(); };
    const G = await gastosDe(hoyISO()); if (!$('gaBox')) return; const tot = G.reduce((x, g) => x + (Number(g.valor) || 0), 0);
    $('gaBox').innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Gastos de hoy: ' + G.length + ' · ' + pesos(tot) + '</h3>' + (G.length ? '<table><tr><th>Hora</th><th>Descripción</th>' + (ger() && !C.vista ? '<th>Quién</th>' : '') + '<th class="der">Valor</th></tr>' + G.map(g => '<tr><td>' + (g.creado ? new Date(g.creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '') + '</td><td>' + esc(g.descripcion || '') + '</td>' + (ger() && !C.vista ? '<td>' + esc(primerNombre(g.registrado_por)) + '</td>' : '') + '<td class="der">' + pesos(g.valor || 0) + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Sin gastos hoy.</p>') + '</div>';
  }
  /* Agregar una consulta a mano (v83): se elige una de las 4, el precio sale de la tarifa según el tipo de usuario */
  const NOMBRE_CONS = { MG: 'CONSULTA DE MEDICINA GENERAL', CMG: 'CONSULTA DE CONTROL O SEGUIMIENTO POR MEDICINA GENERAL', PS: 'CONSULTA POR PSICOLOGIA', TP: 'PSICOTERAPIA INDIVIDUAL POR PSICOLOGIA', LE: 'LECTURA DE EXÁMENES (PRESENCIAL, SIN COSTO)' };
  const entIt = (F, it) => window.entPrecio ? Object.assign(it, { precio: window.entPrecio(F, it.nombre, it.precio) }) : it;
  async function precioCons(t, usu) {
    if (t === 'LE') return { nombre: NOMBRE_CONS.LE, precio: 0, valor_hoja: 0 };
    const { data } = await sb.from('servicios').select('seccion,nombre,precio,valor_hoja').eq('activo', true).eq('nombre', NOMBRE_CONS[t]).eq('tipo_usuario', usu).then(r => r, () => ({}));
    const L = (data || []).sort((a, b) => (a.seccion === 'CONSULTA' ? -1 : 0) - (b.seccion === 'CONSULTA' ? -1 : 0));
    const x = L.find(y => y.precio != null) || L[0] || { nombre: NOMBRE_CONS[t], precio: null };
    let p = Number(x.precio); if (!isFinite(p) || x.precio == null) p = null; if (usu === 'TTP' && p !== null && p <= 1) p = 0;
    return { nombre: NOMBRE_CONS[t], precio: p, valor_hoja: x.valor_hoja || null };
  }
  function consForm(fecha, filtro) {
    const F = { usu: 'PARTICULAR', pago: 'EFECTIVO', t: null, item: null }, box = $('csForm');
    $('csAdd').style.display = 'none';
    box.innerHTML = '<div class="card" style="border:2px solid #8a6fc4"><h3 style="margin:0 0 10px;color:#6a3fb0">＋ Agregar consulta</h3>' +
      '<div class="cob-p"><i>1</i>Paciente</div><div class="grid g2"><div><label>Cédula</label><input id="cfDoc" inputmode="numeric" placeholder="Solo números"></div><div><label>Nombre completo</label><input id="cfNom" placeholder="Nombre del paciente"></div></div><div id="cfInfo"></div><div id="cfResto" hidden><div class="cob-p"><i>2</i>Consulta</div><label>Tarifa</label><div class="chips" id="cfUsu"></div>' +
      '<label style="margin-top:10px;display:block">¿Qué consulta?</label><div class="cz-kpis" id="cfTipos" style="margin-top:4px">' + TIPOS_CONS.map(t => '<div class="cz-k ' + t[3] + '" data-ico="' + t[1] + '" data-cft="' + t[0] + '"><i>' + t[1] + '</i><span>' + t[2] + '</span><small data-cfp="' + t[0] + '">—</small></div>').join('') + '</div>' +
      '<div id="cfLE" style="display:none;margin-top:10px"><label>¿Dónde se hizo los exámenes?</label><div class="chips" id="cfLeOrig"></div></div><div id="cfRes" style="margin-top:10px"></div>' +
      '<div class="cob-p"><i>3</i>Pago</div>' + window.cobPagoHtml('cf') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="cfGuardar">🧾 Guardar, facturar e imprimir</button><button class="btn sec" id="cfCancelar">Cancelar</button></div><div id="cfMsg"></div></div>';
    const precios = async () => { for (const t of TIPOS_CONS) { const it = entIt(F, await precioCons(t[0], window.entUsu ? window.entUsu(F) : F.usu)); const el = box.querySelector('[data-cfp="' + t[0] + '"]'); if (el) el.textContent = it.precio === null ? 'sin tarifa' : pesos(it.precio); if (F.t === t[0]) F.item = it; } pintarRes(); };
    const pintarRes = () => { F.verPago && F.verPago(); box.querySelectorAll('[data-cft]').forEach(b => b.style.outline = b.dataset.cft === F.t ? '4px solid #6a3fb0' : '');
      $('cfRes').innerHTML = F.item ? '<div class="aviso info" style="margin:0">Va a registrar: <b>' + esc(F.item.nombre) + '</b> · ' + (F.item.precio === null ? '<b style="color:#c0392b">sin tarifa</b>' : '<b>' + pesos(F.item.precio) + '</b>') + '</div>' : ''; };
    box.querySelectorAll('[data-cft]').forEach(b => b.onclick = async () => { F.t = b.dataset.cft; F.item = entIt(F, await precioCons(F.t, window.entUsu ? window.entUsu(F) : F.usu)); $('cfLE').style.display = F.t === 'LE' ? '' : 'none'; pintarRes(); });
    F.leOrig = null; const ponLe = k => { F.leOrig = k; chips('cfLeOrig', [['AMI', 'En AMI SALUD'], ['OTRO', 'En otro laboratorio']], F.leOrig, ponLe); }; ponLe(null);
    const ponUsu = k => { F.usu = k; chips('cfUsu', F.US || USUARIOS, F.usu, ponUsu); precios(); };
    chips('cfUsu', USUARIOS, F.usu, ponUsu); window.cobPago('cf', F, () => F.item && F.item.precio || 0);
    window.cobPaciente('cf', F, ponUsu);
    $('cfCancelar').onclick = () => { box.innerHTML = ''; $('csAdd').style.display = ''; };
    $('cfGuardar').onclick = async () => {
      const doc = $('cfDoc').value.replace(/\D/g, ''), nom = $('cfNom').value.trim().replace(/\s+/g, ' ').toUpperCase();
      if (!/^\d{4,20}$/.test(doc)) return msg('cfMsg', 'Escriba la cédula (solo números).', 'mal');
      if (!F.listo) return msg('cfMsg', 'Primero complete la ficha del paciente.', 'mal');
      if (nom.length < 5) return msg('cfMsg', 'Escriba el nombre completo.', 'mal');
      if (!F.item) return msg('cfMsg', 'Toque cuál de las 5 consultas es.', 'mal');
      if (F.t === 'LE' && !F.leOrig) return msg('cfMsg', 'Indique dónde se hizo los exámenes (en AMI SALUD o en otro laboratorio).', 'mal');
      if (F.item.precio === null) return msg('cfMsg', 'Esa consulta no tiene tarifa para ' + F.usu + '. Avísele a gerencia.', 'mal');
      const PG = F.leerPago(); if (PG.mal) return msg('cfMsg', PG.mal, 'mal');
      let ttpPend = false, motivo = null;
      if (F.usu === 'TTP') { const t = F.ttp; if (!t) { ttpPend = true; motivo = 'no aparece en Usuarios TTP'; } else if (String(t.estado || '').toLowerCase() !== 'activos') { ttpPend = true; motivo = 'estado ' + (t.estado || 'sin estado'); } else if (t.meses_mora) { ttpPend = true; motivo = 'en mora: ' + t.meses_mora + ' mes(es)'; } }
      const v = F.item.precio;
      const fila = { fecha, seccion: 'CONSULTA', documento: doc, paciente: nom, tipo_usuario: F.usu, forma_pago: PG.k, servicios: [F.item.nombre], items: [{ nombre: F.item.nombre, precio: v, valor_hoja: F.item.valor_hoja }],
        valor: v, efectivo: PG.ef, transferencia: PG.tr, ttp_pendiente: ttpPend, ttp_motivo: motivo,
        nota: [F.t === 'LE' ? (F.leOrig === 'AMI' ? 'Exámenes hechos en AMI SALUD' : 'Exámenes de otro laboratorio') : null, C.vista ? 'Registrado por gerencia' : null].filter(Boolean).join(' · ') || null, registrado_por: C.vista ? C.vista.nombre : YO.nombre, cita_codigo: window.CZ_CITA_PEND || null };
      $('cfGuardar').disabled = true;
      const G = await window.cobGuardar(fila, F, PG), error = G.error;
      $('cfGuardar').disabled = false;
      if (error) return msg('cfMsg', 'No se guardó: ' + esc(error.message), 'mal');
      window.cobAviso(G, F.item.nombre + ' registrada para ' + nom); if (window.czMarcarCita) window.czMarcarCita(PG.k);
      consVista(fecha, filtro);
    };
    precios(); $('cfDoc').focus();
  }

  /* ===== RECORRIDO DEL LABORATORIO (v80) ===== */
  const hora = t => t ? new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
  const chipF = (txt, c) => '<span style="font-size:12px;font-weight:800;color:' + c + ';background:' + c + '16;border:1px solid ' + c + '40;border-radius:20px;padding:3px 10px;white-space:nowrap">' + txt + '</span>';
  function flujoLinea(p) {
    const f = p.flujo; if (!f || (!f.enviado_en && !f.solicitud_mod && !f.autorizado_en)) return '';
    const pasos = [];
    if (f.enviado_en) pasos.push(chipF('🚀 Enviado ' + hora(f.enviado_en) + (f.enviado_por ? ' · ' + primerNombre(f.enviado_por) : ''), '#1c5d93'));
    if (f.muestra_en) pasos.push(chipF('🩸 Muestra ' + hora(f.muestra_en) + ' · ' + primerNombre(f.muestra_por), '#6a3fb0'));
    if (f.procesado_en) pasos.push(chipF('✅ Procesado ' + hora(f.procesado_en) + (f.pendientes ? ' · pendiente: ' + esc(f.pendientes) : ''), '#0f6f5c'));
    if (f.solicitud_mod) pasos.push(chipF('⏳ Pidió corregir: «' + esc(f.solicitud_mod) + '» · espera autorización de gerencia', '#c46200'));
    if (!f.enviado_en && f.autorizado_en) pasos.push(chipF('🔓 Gerencia autorizó corregir (' + hora(f.autorizado_en) + '). Corrija y vuelva a enviar.', '#0f6f5c'));
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + pasos.join('') + '</div>';
  }
  function flujoBotones(p, i) {
    const f = p.flujo || {};
    if (!f.enviado_en) return '<button class="btn peq" data-lfenv="' + i + '">🚀 Enviar comanda al laboratorio</button>';
    let h = '<span style="font-weight:800;color:#1c5d93">🔒 Comanda enviada</span> <button class="btn sec peq" data-lfcom="' + i + '">🖨️ Comanda</button>';
    if (ger() && f.solicitud_mod) h += ' <button class="btn peq" data-lfaut="' + i + '">✅ Autorizar corregir</button>';
    else if (!f.solicitud_mod && !f.procesado_en) h += ' <button class="btn sec peq" data-lfped="' + i + '">✋ Pedir autorización para modificar</button>';
    return h;
  }
  async function paso(fecha, doc, pas, texto, paciente) {
    const { error } = await sb.rpc('lab_flujo_paso', { p_fecha: fecha, p_doc: doc, p_paso: pas, p_texto: texto || null, p_paciente: paciente || null });
    if (error) { toast('No se pudo: ' + error.message, 6000); return false; } return true;
  }
  function enlazarFlujo(box, r, fecha, recargar) {
    box.querySelectorAll('[data-lfenv]').forEach(b => b.onclick = async () => { const p = r.pacientes[+b.dataset.lfenv];
      if (!confirm('¿Enviar la comanda al laboratorio con los ' + p.examenes.length + ' exámenes de ' + p.paciente + '?\n\nDespués ya no se puede modificar sin autorización de gerencia.')) return;
      if (await paso(fecha, p.documento, 'ENVIAR', C.vista ? C.vista.nombre : null, p.paciente)) { toast('🚀 Comanda enviada al laboratorio'); recargar(); } });
    box.querySelectorAll('[data-lfcom]').forEach(b => b.onclick = () => { const p = r.pacientes[+b.dataset.lfcom]; imprimirComandas(fecha, [{ f: p.flujo, L: p.examenes, paciente: p.paciente, documento: p.documento }]); });
    box.querySelectorAll('[data-lfped]').forEach(b => b.onclick = async () => { const p = r.pacientes[+b.dataset.lfped];
      const t = prompt('¿Qué hay que corregir en los exámenes de ' + p.paciente + '?'); if (!t || !t.trim()) return;
      if (await paso(fecha, p.documento, 'PEDIR', t.trim())) { toast('✋ Solicitud enviada a gerencia'); recargar(); } });
    box.querySelectorAll('[data-lfaut]').forEach(b => b.onclick = async () => { const p = r.pacientes[+b.dataset.lfaut];
      if (!confirm('¿Autorizar corregir los exámenes de ' + p.paciente + '?\nSolicitud: ' + (p.flujo.solicitud_mod || '') + '\n\nVuelve a quedar «por enviar» hasta que lo envíen otra vez.')) return;
      if (await paso(fecha, p.documento, 'AUTORIZAR')) { toast('🔓 Autorizado'); recargar(); } });
  }

  /* ===== v84 · Tubos, remisión y firmas digitales del laboratorio ===== */
  const TUBOS = [['ROJO', '#d93025'], ['LILA', '#8e44ad'], ['AMARILLO', '#e0b000'], ['AZUL', '#1e6fd9']];
  const esRem = x => x.remision === true;
  const tubosDe = L => [...new Set(L.filter(x => x.utilizo_tubo && x.tubo).map(x => x.tubo))];

  /* Recuadro para firmar con el dedo o el mouse. Devuelve la imagen (PNG) o null si cancela */
  function pedirFirma(titulo, quien) {
    return new Promise(res => {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px';
      d.innerHTML = '<div class="card" style="max-width:560px;width:100%;margin:0"><h3 style="margin:0 0 4px;color:var(--v)">✍️ ' + esc(titulo) + '</h3><p class="muted" style="margin:0 0 8px">Firma de <b>' + esc(quien || '') + '</b>. Firme con el dedo o con el mouse dentro del recuadro.</p>' +
        '<canvas id="fmC" width="520" height="200" style="width:100%;height:200px;border:2px dashed #0f6f5c;border-radius:14px;background:#fff;touch-action:none"></canvas>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="fmOk">Firmar y guardar</button><button class="btn sec" id="fmBorrar">Borrar</button><button class="btn sec" id="fmX">Cancelar</button></div><div id="fmMsg"></div></div>';
      document.body.appendChild(d);
      const c = d.querySelector('#fmC'), x = c.getContext('2d'); let pinta = false, trazos = 0;
      x.lineWidth = 2.6; x.lineCap = 'round'; x.strokeStyle = '#0b2f8a';
      const pos = e => { const r = c.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * c.width / r.width, (t.clientY - r.top) * c.height / r.height]; };
      const ini = e => { e.preventDefault(); pinta = true; trazos++; const [a, b] = pos(e); x.beginPath(); x.moveTo(a, b); };
      const mov = e => { if (!pinta) return; e.preventDefault(); const [a, b] = pos(e); x.lineTo(a, b); x.stroke(); };
      const fin = () => { pinta = false; };
      c.addEventListener('pointerdown', ini); c.addEventListener('pointermove', mov); window.addEventListener('pointerup', fin);
      d.querySelector('#fmBorrar').onclick = () => { x.clearRect(0, 0, c.width, c.height); trazos = 0; };
      d.querySelector('#fmX').onclick = () => { window.removeEventListener('pointerup', fin); d.remove(); res(null); };
      d.querySelector('#fmOk').onclick = () => { if (!trazos) { d.querySelector('#fmMsg').innerHTML = '<div class="aviso mal">Firme dentro del recuadro.</div>'; return; }
        const img = c.toDataURL('image/png'); window.removeEventListener('pointerup', fin); d.remove(); res(img); };
    });
  }

  /* Comanda: un paciente por hoja; tubos y remisión como los marcó el laboratorio; firmas si ya las hay */
  function imprimirComandas(fecha, lista) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    const e = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fec = new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const hh = t => t ? new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
    const caja = on => '<span class="cb">' + (on ? 'X' : '') + '</span>';
    const hoja = c => { const f = c.f || {}, L = c.L || [], tb = tubosDe(L);
      const firma = (img, quien, cuando, txt) => '<div>' + (img ? '<img src="' + img + '" alt="">' : '<div class="sinf"></div>') + '<b>' + e(txt) + '</b><br><small>' + e(quien || 'Nombre') + (cuando ? ' · ' + hh(cuando) : ' y hora') + '</small></div>';
      return '<section><div class="cab"><div>' + (window.amiLogo ? window.amiLogo(56) : '<b class="marca">AMI SALUD IPS</b>') + '<br><small>Carrera 4 # 6-23, Anserma, Caldas</small></div><div class="der"><b class="tit">COMANDA DE LABORATORIO</b><br><small>' + e(fec) + '</small></div></div>' +
        '<table class="dat"><tr><th>Paciente</th><td><b>' + e(c.paciente) + '</b></td><th>Cédula</th><td>' + e(c.documento) + '</td></tr><tr><th>Envió</th><td>' + e(f.enviado_por || '') + '</td><th>Hora de envío</th><td>' + hh(f.enviado_en) + '</td></tr></table>' +
        '<table><tr><th>Examen</th>' + TUBOS.map(t => '<th class="c">' + t[0].charAt(0) + t[0].slice(1).toLowerCase() + '</th>').join('') + '<th class="c">Remisión</th><th>Laboratorio</th></tr>' +
        L.map(x => '<tr><td>' + e(x.examen) + '</td>' + TUBOS.map(t => '<td class="c">' + caja(x.utilizo_tubo && x.tubo === t[0]) + '</td>').join('') + '<td class="c">' + caja(esRem(x)) + '</td><td>' + e(esRem(x) ? (x.laboratorio_ext || '') : '') + '</td></tr>').join('') + '</table>' +
        '<p class="m">Tubos usados: <b>' + (tb.length ? tb.map(t => t.charAt(0) + t.slice(1).toLowerCase()).join(', ') : '—') + '</b> · Exámenes: <b>' + L.length + '</b> · De remisión: <b>' + L.filter(esRem).length + '</b></p>' +
        '<div class="firmas">' + firma(f.firma_muestra, f.muestra_por, f.muestra_en, 'Toma de muestra') + '</div></section>'; };
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Comandas ' + e(fecha) + '</title><style>' +
      'body{font-family:system-ui,Arial,sans-serif;color:#12312b;margin:0}section{padding:16px 22px;page-break-after:always;max-width:780px;margin:auto}section:last-child{page-break-after:auto}' +
      '.cab{display:flex;justify-content:space-between;border-bottom:3px solid #0f6f5c;padding-bottom:6px;margin-bottom:8px}.marca{color:#0f6f5c;font-size:20px}.tit{font-size:16px}.der{text-align:right}' +
      'table{width:100%;border-collapse:collapse;margin:4px 0 8px}td,th{border:1px solid #b9cfc9;padding:5px 7px;font-size:13px;text-align:left}th{background:#eef6f3}.dat th{width:110px}.c{text-align:center;width:62px}' +
      '.cb{display:inline-grid;place-items:center;width:18px;height:18px;border:1.6px solid #12312b;border-radius:3px;font-weight:900;font-size:13px}.m{margin:2px 0;font-size:13px}' +
      '.firmas{display:flex;gap:30px;margin-top:22px}.firmas div{flex:1;text-align:center;font-size:13px}.firmas img{height:70px;display:block;margin:0 auto;border-bottom:1px solid #12312b;width:100%;object-fit:contain}.sinf{height:70px;border-bottom:1px solid #12312b}' +
      '@media print{section{padding:8px 4px}}</style></head><body>' + lista.map(hoja).join('') + '<script>window.onload=()=>window.print()<\/script></body></html>');
    w.document.close();
  }

  /* ===== INVENTARIO DE TUBOS (v86): existencia = último conteo + entradas − tubos gastados en comandas firmadas ===== */
  const TUBO_MIN = 20;
  const URL_REMISION = 'http://181.129.131.59/ConsultaWeb/MyLogin.aspx'; /* Enterprise · laboratorio de referencia SILVIO ALFONSO MARIN */
  async function tubosStock() {
    const [mv, fl] = await Promise.all([sb.from('lab_tubos_mov').select('*').order('creado'),
      sb.from('lab_flujo').select('fecha,documento,muestra_en,tubos_gastados').gte('fecha', '2026-12-14').not('muestra_en', 'is', null)]);
    if (mv.error) throw mv.error;
    const F = fl.data || [], docs = [...new Set(F.map(x => x.documento))];
    let ex = []; if (docs.length) { const r = await sb.from('lab_examenes').select('fecha,documento,tubo,utilizo_tubo').gte('fecha', '2026-12-14').in('documento', docs); ex = r.data || []; }
    const usos = []; F.forEach(f => { const L = ex.filter(x => x.fecha === f.fecha && x.documento === f.documento); tubosDe(L).forEach(t => { const n = Math.max(1, Number(f.tubos_gastados && f.tubos_gastados[t]) || 1); for (let k = 0; k < n; k++) usos.push({ tubo: t, cuando: f.muestra_en, fecha: f.fecha }); }); });
    const stock = {}, hoy = hoyISO(), mes = hoy.slice(0, 7), hoyU = {}, mesU = {};
    TUBOS.forEach(t => { const M = (mv.data || []).filter(m => m.tubo === t[0]); const c = [...M].reverse().find(m => m.tipo === 'CONTEO');
      const desde = c ? new Date(c.creado).getTime() : 0;
      const ent = M.filter(m => m.tipo === 'ENTRADA' && new Date(m.creado).getTime() > desde).reduce((a, m) => a + m.cantidad, 0);
      const gas = usos.filter(u => u.tubo === t[0] && new Date(u.cuando).getTime() > desde).length;
      stock[t[0]] = (c ? c.cantidad : 0) + ent - gas;
      hoyU[t[0]] = usos.filter(u => u.tubo === t[0] && u.fecha === hoy).length; mesU[t[0]] = usos.filter(u => u.tubo === t[0] && u.fecha.slice(0, 7) === mes).length; });
    return { stock, hoyU, mesU, mov: mv.data || [], usos };
  }
  async function tubosVista() {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🧪</div><div><h2>Inventario de tubos</h2><p>Lo que entra, lo que se gasta en las comandas y lo que queda</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div><div id="tbBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    const tok = C.tok = (C.tok || 0) + 1;
    let I; try { I = await tubosStock(); } catch (e) { $('tbBox').innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc(e.message || '') + '</div>'; return; }
    if (tok !== C.tok || !$('tbBox')) return;
    const nom = t => t.charAt(0) + t.slice(1).toLowerCase();
    const gerReal = YO.rol === 'GERENCIA' && !C.vista;
    const puedeContar = gerReal || !I.mov.some(m => m.tipo === 'CONTEO' && m.por !== 'Traído del 360');
    const inputs = id => '<div class="cz-kpis">' + TUBOS.map(t => '<div><label style="display:flex;align-items:center;gap:6px"><span style="width:14px;height:14px;border-radius:4px;background:' + t[1] + ';display:inline-block"></span>' + nom(t[0]) + '</label><input type="number" min="0" inputmode="numeric" data-' + id + '="' + t[0] + '" placeholder="0" style="font-size:20px;font-weight:800"></div>').join('') + '</div>';
    $('tbBox').innerHTML = '<div class="cz-kpis" style="margin-bottom:12px">' + TUBOS.map(t => { const s = I.stock[t[0]], bajo = s < TUBO_MIN;
        return '<div class="cz-k" style="background:linear-gradient(135deg,#fff,' + t[1] + '22);border:2px solid ' + t[1] + (bajo ? ';box-shadow:0 0 0 3px #c0392b55' : '') + '" data-ico="🧪"><i style="background:' + t[1] + ';color:#fff">🧪</i><span>Tubo ' + nom(t[0]) + '</span><b style="color:' + (s < 0 ? '#c0392b' : t[1]) + '">' + s + '</b><small>Hoy ' + I.hoyU[t[0]] + ' · este mes ' + I.mesU[t[0]] + (bajo ? ' · <b style="color:#c0392b">⚠ pedir más</b>' : '') + '</small></div>'; }).join('') + '</div>' +
      (I.mov.length ? '' : '<div class="aviso nar">Todavía no hay conteo inicial. Cuente los tubos que hay y regístrelos en «📋 Conteo físico»: desde ahí empieza el inventario.</div>') +
      '<div class="grid g2"><div class="card"><h3 style="margin:0 0 8px;color:var(--v)">＋ Entrada de tubos (llegó un pedido)</h3>' + inputs('tben') + '<input id="tbNotaE" placeholder="Nota (proveedor, factura…)" style="margin-top:8px"><button class="btn" id="tbGuardarE" style="margin-top:8px">Guardar entrada</button><div id="tbMsgE"></div></div>' +
      (puedeContar ? '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">📋 Conteo físico (lo que hay en realidad)</h3>' + (gerReal ? '' : '<div class="aviso nar" style="margin:0 0 8px">Este conteo se puede hacer <b>una sola vez</b>: cuente bien todos los tubos antes de guardar. Después, cualquier ajuste lo hace gerencia.</div>') + inputs('tbco') + '<input id="tbNotaC" placeholder="Nota (opcional)" style="margin-top:8px"><button class="btn sec" id="tbGuardarC" style="margin-top:8px">Guardar conteo</button><p class="muted" style="margin:6px 0 0;font-size:12.5px">Solo llene los colores que contó. Ese número queda como la existencia real desde ahora.</p><div id="tbMsgC"></div></div></div>'
        : '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">📋 Conteo físico</h3><p class="muted" style="margin:0">El conteo inicial ya se hizo. Si hay que ajustar la existencia, pídaselo a gerencia.</p><button class="btn sec peq" style="margin-top:8px" onclick="irA(\'missol\')">✋ Pedir ajuste a gerencia</button></div></div>') +
      '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Movimientos</h3>' + (I.mov.length || I.usos.length ? '<table><tr><th>Fecha</th><th>Tubo</th><th>Movimiento</th><th class="der">Cantidad</th><th>Quién / nota</th></tr>' +
        [...I.mov.map(m => ({ c: m.creado, f: m.fecha, t: m.tubo, x: m.tipo === 'ENTRADA' ? '＋ Entrada' : '📋 Conteo', n: (m.tipo === 'ENTRADA' ? '+' : '= ') + m.cantidad, q: (m.por || '') + (m.nota ? ' · ' + m.nota : '') })),
          ...Object.values(I.usos.reduce((a, u) => { const k = u.fecha + u.tubo; (a[k] = a[k] || { c: u.fecha + 'T23:59:00', f: u.fecha, t: u.tubo, x: '− Gastados en comandas', n: 0, q: '' }).n--; return a; }, {}))]
          .sort((a, b) => String(b.c).localeCompare(String(a.c))).slice(0, 60).map(m => '<tr><td>' + esc(m.f) + '</td><td>' + nom(m.t) + '</td><td>' + m.x + '</td><td class="der"><b>' + m.n + '</b></td><td>' + esc(m.q) + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Sin movimientos todavía.</p>') + '</div>';
    const guardar = async (attr, tipo, notaId, msgId) => { const filas = [];
      $('tbBox').querySelectorAll('[data-' + attr + ']').forEach(i => { if (i.value !== '' && Number(i.value) >= 0) filas.push({ tubo: i.getAttribute('data-' + attr), tipo, cantidad: Math.round(Number(i.value)), nota: $(notaId).value.trim() || null, por: C.vista ? C.vista.nombre : YO.nombre }); });
      if (!filas.length) return msg(msgId, 'Escriba al menos una cantidad.', 'mal');
      if (!confirm((tipo === 'ENTRADA' ? '¿Registrar la entrada de ' : '¿Registrar el conteo de ') + filas.map(f => f.cantidad + ' ' + f.tubo.toLowerCase()).join(', ') + '?')) return;
      const { error } = await sb.from('lab_tubos_mov').insert(filas);
      if (error) return msg(msgId, 'No se guardó: ' + esc(error.message), 'mal');
      toast(tipo === 'ENTRADA' ? '✅ Entrada registrada' : '✅ Conteo registrado'); tubosVista(); };
    $('tbGuardarE').onclick = () => guardar('tben', 'ENTRADA', 'tbNotaE', 'tbMsgE');
    if ($('tbGuardarC')) $('tbGuardarC').onclick = () => guardar('tbco', 'CONTEO', 'tbNotaC', 'tbMsgC');
  }

  /* Pantalla del laboratorio (Lina: comanda con tubos, remisión y firma · bacterióloga: resultados y firma) */
  /* v142 · qué falta procesar aquí, qué está esperando al laboratorio de remisión y qué ya quedó (desde el día 0) */
  const enPend = (f, n) => (', ' + String(f.pendientes || '') + ', ').indexOf(', ' + n + ', ') >= 0;
  /* v271 · el paciente no ha traído la muestra (orina, materia fecal…): no cuenta como pendiente de la bacterióloga */
  const sinMu = (f, n) => (f.sin_muestra || {})[n];
  function labEstado(f, L) { const own = L.filter(x => !esRem(x)), rem = L.filter(esRem), falta = x => !f.procesado_en || enPend(f, x.examen), esp = own.filter(x => falta(x) && sinMu(f, x.examen)), ownP = own.filter(x => falta(x) && !sinMu(f, x.examen)), remP = rem.filter(falta); return { fecha: f.fecha, documento: f.documento, paciente: f.paciente, own, rem, ownP, remP, esp, ok: own.length ? !ownP.length && !!f.procesado_en : !remP.length }; }
  async function labResumen() { const [a, b] = await Promise.all([sb.from('lab_flujo').select('fecha,documento,paciente,procesado_en,pendientes,sin_muestra').gte('fecha', '2026-12-14').not('enviado_en', 'is', null).order('fecha', { ascending: false }).limit(1000), sb.from('lab_examenes').select('fecha,documento,examen,remision').gte('fecha', new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10) > '2026-12-14' ? new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10) : '2026-12-14').neq('resultado', 'ANULADO').order('id', { ascending: false }).limit(1000)].map(q => q.then(r => r, () => ({})))); const E = {}; (b.data || []).forEach(x => (E[x.fecha + '|' + x.documento] = E[x.fecha + '|' + x.documento] || []).push(x)); return (a.data || []).filter(f => E[f.fecha + '|' + f.documento]).map(f => labEstado(f, E[f.fecha + '|' + f.documento])); }
  /* v142 · lista única de lo remitido a Silvio Alfonso que falta descargar y subir, de todos los días */
  async function labRem() {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros'); const tok = C.tok = (C.tok || 0) + 1;
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">📦</div><div><h2>Pendientes por descargar de Silvio Alfonso</h2><p>Todo lo remitido que falta, de todos los días</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div><div class="card" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center"><a class="btn" href="' + URL_REMISION + '" target="_blank" rel="noopener" style="text-decoration:none">📥 Abrir Enterprise</a><span class="muted" style="flex:1;min-width:220px">1. Descargue allá el PDF del paciente. 2. Aquí toque «Subir resultado» y escójalo. Al subirlo sale solo de esta lista.</span></div><div id="lrmBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    const R = (await labResumen().catch(() => [])).filter(x => x.remP.length), fs = [...new Set(R.map(x => x.fecha))].sort(), q = fs.length ? await Promise.all([sb.from('lab_flujo').select('*').in('fecha', fs).not('enviado_en', 'is', null), sb.from('lab_examenes').select('id,fecha,documento,examen,cod,remision,resultado').in('fecha', fs).neq('resultado', 'ANULADO').order('id')]) : [{}, {}];
    const box = $('lrmBox'); if (tok !== C.tok || !box) return; const err = q.find(x => x.error); if (err) { box.innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc(err.error.message) + '</div>'; return; }
    if (!R.length) { box.innerHTML = '<div class="card" style="text-align:center;padding:26px"><div style="font-size:38px">✅</div><b style="font-size:17px">No falta nada por descargar</b></div>'; return; }
    const FL = R.map(x => (q[0].data || []).find(f => f.fecha === x.fecha && f.documento === x.documento)), LL = R.map(x => (q[1].data || []).filter(e => e.fecha === x.fecha && e.documento === x.documento));
    box.innerHTML = fs.map(d => '<h3 class="cz-tit" style="margin:14px 0 8px">📅 Remitidos el ' + esc(new Date(d + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })) + (d === hoyISO() ? ' (hoy)' : '') + '</h3>' + R.map((x, i) => x.fecha !== d ? '' : '<div class="card" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;border-left:7px solid #6a3fb0;margin-bottom:10px"><div style="flex:1;min-width:240px"><b data-rpac style="font-size:16.5px">' + esc(x.paciente) + '</b><br><span class="muted">' + esc(x.documento) + '</span><div style="margin-top:6px">' + x.remP.map(e => '<div style="font-size:14px">• ' + esc(e.examen) + '</div>').join('') + '</div></div>' + (x.own.length && !(FL[i] || {}).procesado_en ? '<span class="muted" style="max-width:230px">Primero firme los exámenes que se procesan aquí; después se sube lo remitido.</span>' : '<button class="btn" data-rsub="' + i + '" style="background:#e0620c">📤 Subir resultado</button>') + '</div>').join('')).join('');
    box.querySelectorAll('[data-rsub]').forEach(b => b.onclick = async () => { const i = +b.dataset.rsub; if (FL[i] && await window.czRemisionRecibida(R[i].fecha, FL[i], LL[i])) labRem(); });
  }
  async function labDia(fecha, pest, fil) {
    fil = pest === 'resultados' ? fil || 'todos' : 'todos';
    if (YO.rol === 'LABORATORIO') { await cargarBact(); if (esBact()) pest = 'resultados'; }
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const fTxt = new Date(fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const mover = n => { const d = new Date(fecha + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🔬</div><div><h2>Laboratorio del día</h2><p>' + esc(fTxt) + '</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="ldAnt">◀ Día anterior</button><input type="date" id="ldF" value="' + fecha + '" max="' + hoyISO() + '" style="max-width:180px"><button class="btn sec peq" id="ldSig"' + (fecha >= hoyISO() ? ' disabled' : '') + '>Día siguiente ▶</button>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><button class="btn' + (pest === 'muestras' ? '' : ' sec') + ' peq" id="ldMu"' + (esBact() ? ' style="display:none"' : '') + '>🩸 Comandas y muestras</button><button class="btn' + (pest === 'resultados' ? '' : ' sec') + ' peq" id="ldRe">📄 Resultados</button></span></div><div id="ldBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    $('ldAnt').onclick = () => labDia(mover(-1), pest, fil); $('ldSig').onclick = () => labDia(mover(1), pest, fil); $('ldF').onchange = e => e.target.value && labDia(e.target.value, pest, fil);
    $('ldMu').onclick = () => labDia(fecha, 'muestras'); $('ldRe').onclick = () => labDia(fecha, 'resultados', fil);
    const tok = C.tok = (C.tok || 0) + 1;
    const [fl, ex, lc, RS] = await Promise.all([sb.from('lab_flujo').select('*').eq('fecha', fecha).not('enviado_en', 'is', null).order('enviado_en'),
      sb.from('lab_examenes').select('id,documento,paciente,examen,cod,resultado,tubo,utilizo_tubo,remision,laboratorio_ext,costo_remision,costo_estado').eq('fecha', fecha).neq('resultado', 'ANULADO').order('id'),
      sb.from('lab_costos').select('cod,costo,laboratorio').then(r => r, () => ({})), pest === 'resultados' ? labResumen().catch(() => []) : []]);
    const box = $('ldBox');
    if (tok !== C.tok || !box) return;
    if (fl.error || ex.error) { box.innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc((fl.error || ex.error).message) + '</div>'; return; }
    const F = fl.data || [], E = {}; (ex.data || []).forEach(x => (E[x.documento] = E[x.documento] || []).push(x));
    const LAB_DEF = 'SILVIO ALFONSO MARIN', COS = {}, LABS = new Set([LAB_DEF]); (lc && lc.data || []).forEach(c => { COS[String(c.cod || '').toUpperCase()] = c; if (c.laboratorio) LABS.add(c.laboratorio); });
    const costo = x => { if (!esRem(x)) return 0; if (Number(x.costo_remision)) return Number(x.costo_remision); const c = COS[String(x.cod || '').toUpperCase()] || COS[String(x.examen || '').toUpperCase().trim()]; return c ? Number(c.costo) || 0 : 0; };
    const ES = F.map(f => labEstado(f, E[f.documento] || [])), entra = (e, q) => q === 'por' ? e.ownP.length > 0 : q === 'rem' ? e.remP.length > 0 : q === 'esp' ? e.esp.length > 0 : q === 'ok' ? e.ok : true;
    const otros = /^(por|rem|esp)$/.test(fil) ? Object.entries((RS || []).filter(x => x.fecha !== fecha && entra(x, fil)).reduce((a, x) => (a[x.fecha] = (a[x.fecha] || 0) + 1, a), {})).sort() : [];
    const avisoO = otros.length ? '<div class="aviso nar" style="margin:0 0 10px">También hay de otros días: ' + otros.map(([d, n]) => '<button class="btn sec peq" data-ldotro="' + d + '" style="margin:2px 4px">' + d.split('-').reverse().slice(0, 2).join('/') + ' · ' + n + (n === 1 ? ' paciente' : ' pacientes') + '</button>').join('') + '</div>' : '';
    const enlOtros = () => box.querySelectorAll('[data-ldotro]').forEach(b => b.onclick = () => labDia(b.dataset.ldotro, pest, fil));
    if (!F.length) { box.innerHTML = avisoO + '<div class="card"><p class="muted" style="margin:0">Recepción todavía no ha enviado comandas al laboratorio este día.</p></div>'; enlOtros(); return; }
    const todosL = F.flatMap(f => E[f.documento] || []);
    const tubosDia = {}; F.forEach(f => tubosDe(E[f.documento] || []).forEach(t => tubosDia[t] = (tubosDia[t] || 0) + 1));
    const totPagar = todosL.reduce((a, x) => a + costo(x), 0);
    const cab = pest === 'muestras'
      ? '<div class="cz-kpis" style="margin-bottom:12px"><div class="cz-k p3" data-ico="🧑"><i>🧑</i><span>Comandas</span><b>' + F.length + '</b><small>' + F.filter(f => !f.muestra_en).length + ' sin firmar la muestra</small></div>' +
        '<div class="cz-k p5" data-ico="🧪"><i>🧪</i><span>Tubos del día</span><b>' + Object.values(tubosDia).reduce((a, b) => a + b, 0) + '</b><small>' + (TUBOS.filter(t => tubosDia[t[0]]).map(t => tubosDia[t[0]] + ' ' + t[0].toLowerCase()).join(' · ') || 'sin marcar') + '</small></div>' +
        '<div class="cz-k p2" data-ico="📦"><i>📦</i><span>De remisión</span><b>' + todosL.filter(esRem).length + '</b><small>A pagar al laboratorio: ' + pesos(totPagar) + '</small></div></div>'
      : '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px" role="tablist">' + [['por', '⏳ Por procesar aquí', '#c46200'], ['ok', '✅ Procesados', '#0f6f5c'], ['rem', '📦 Por descargar de remisión', '#6a3fb0'], ['esp', '🧴 Esperan la muestra', '#8a6d00'], ['todos', '🧑 Todos', '#1c5d93']].map(t => '<button role="tab" aria-selected="' + (fil === t[0]) + '" data-ldfil="' + t[0] + '" style="flex:1;min-width:150px;border:2.5px solid ' + t[2] + ';border-radius:14px;padding:10px 12px;font-size:15px;font-weight:800;cursor:pointer;background:' + (fil === t[0] ? t[2] : '#fff') + ';color:' + (fil === t[0] ? '#fff' : t[2]) + '">' + t[1] + ' · ' + ES.filter(e => entra(e, t[0])).length + '</button>').join('') + '</div>' + avisoO + '<div class="cz-kpis" style="margin-bottom:12px' + (fil === 'rem' || fil === 'todos' ? '' : ';display:none') + '">' + (function () { const nr = Object.values(E).reduce((a, L) => a + L.filter(esRem).length, 0); return '<a class="cz-k p4" data-ico="📥" href="' + URL_REMISION + '" target="_blank" rel="noopener" style="text-decoration:none;cursor:pointer" title="Abre la página del laboratorio de referencia en otra pestaña"><i>📥</i><span>Descargar laboratorios remitidos</span><b style="font-size:20px">Abrir Enterprise</b><small>' + nr + ' examen' + (nr === 1 ? '' : 'es') + ' de remisión hoy · ingrese con su usuario y clave, descargue el PDF y súbalo con «📦 Cargar resultado pendiente»</small></a>'; })() + '</div>';
    const filaMu = (f, i, x) => { if (!esBact() && !/^(LABORATORIO|GERENCIA)$/.test(YO.rol)) return ''; const m = sinMu(f, x.examen), b = (t, q, c) => '<button type="button" class="btn sec peq" data-ldsm="' + i + '" data-q="' + q + '" data-x="' + esc(x.examen) + '" style="color:' + c + ';border-color:' + c + '">' + t + '</button>';
      return '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end;margin:0 0 8px">' + (m ? '<span style="font-size:13px;font-weight:700;color:#8a6d00">🧴 No ha traído la muestra (desde el ' + new Date(m.en).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' }) + ')</span>' + b('✅ Ya la trajo', '0', '#0f6f5c') : b('🧴 No ha traído la muestra', '1', '#8a6d00')) + '</div>'; };
    const tuboBtn = (x, cerrado) => TUBOS.map(t => { const on = x.utilizo_tubo && x.tubo === t[0];
      return '<button type="button" title="Tubo ' + t[0].toLowerCase() + '" data-ldtb="' + x.id + '" data-t="' + t[0] + '"' + (cerrado ? ' disabled' : '') + ' style="width:34px;height:34px;border-radius:9px;border:2.5px solid ' + t[1] + ';background:' + (on ? t[1] : '#fff') + ';color:' + (on ? '#fff' : t[1]) + ';font-weight:900;font-size:16px;cursor:' + (cerrado ? 'default' : 'pointer') + '">' + (on ? 'X' : '') + '</button>'; }).join(' ');
    box.innerHTML = (pest === 'resultados' && window.labCatalogo && esBact() ? '<div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:10px"><button class="btn peq" style="background:#1c5d93" id="ldHi">📊 Histórico de un paciente</button><button class="btn sec peq" id="ldEj">👁 Ver un ejemplo</button><button class="btn sec peq" id="ldCat">📖 Catálogo y valores de referencia</button></div>' : '') + (pest === 'muestras' ? '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn" id="ldComTodas">🖨️ Imprimir todas las comandas (' + F.length + ')</button></div>' : '') + cab +
      (pest !== 'muestras' ? '' : '<div class="card" style="padding:8px 14px;margin-bottom:10px"><span class="muted">Tubos: </span>' + TUBOS.map(t => '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:14px;height:14px;border-radius:4px;background:' + t[1] + ';display:inline-block"></span>' + t[0].charAt(0) + t[0].slice(1).toLowerCase() + '</span>').join('') + '<span class="muted">· Si varios exámenes salen del mismo tubo, marque el mismo color: cuenta como un solo tubo.</span></div>') +
      (pest === 'resultados' && !ES.some(e => entra(e, fil)) ? '<div class="card" style="text-align:center;padding:26px"><div style="font-size:38px">' + (fil === 'ok' ? '🔬' : '✅') + '</div><b style="font-size:17px">' + ({ por: 'No falta nada por procesar aquí este día', ok: 'Todavía no hay pacientes procesados este día', rem: 'No hay exámenes esperando al laboratorio de remisión este día', esp: 'Nadie debe muestras de este día' }[fil] || 'Sin pacientes') + '</b></div>' : '') +
      F.map((f, i) => { if (!entra(ES[i], fil)) return ''; const L = E[f.documento] || [], cerrado = !!f.muestra_en, tb = tubosDe(L), soloR = L.length > 0 && L.every(esRem);
        const tabla = pest === 'muestras'
          ? '<table style="margin-top:8px"><tr><th>Examen</th><th>Tubo (marque con X)</th><th>Remisión</th><th>Laboratorio</th><th class="der">A pagar</th></tr>' + L.map(x => '<tr><td>' + esc(x.examen) + '</td><td style="white-space:nowrap">' + tuboBtn(x, !!f.procesado_en) + '</td>' +
              '<td style="text-align:center"><input type="checkbox" data-ldrm="' + x.id + '"' + (esRem(x) ? ' checked' : '') + (cerrado ? ' disabled' : '') + ' style="width:22px;height:22px"></td>' +
              '<td>' + (esRem(x) ? (cerrado ? esc(x.laboratorio_ext || '—') : '<select data-ldlab="' + x.id + '"><option value="">¿A cuál?</option>' + [...LABS].map(l => '<option' + (x.laboratorio_ext === l ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>') : '<span class="muted">Propio</span>') + '</td>' +
              '<td class="der">' + (esRem(x) ? (costo(x) ? pesos(costo(x)) : '<span class="muted">sin tarifa</span>') : '—') + '</td></tr>').join('') +
            '<tr><th>Tubos que gastó realmente: ' + (tb.length ? tb.map(t => { const c = (TUBOS.find(z => z[0] === t) || [])[1], n = Math.max(1, Number(f.tubos_gastados && f.tubos_gastados[t]) || 1); return '<span style="display:inline-flex;align-items:center;gap:4px;margin:2px 8px 2px 0;font-weight:400"><span style="background:' + c + ';color:#fff;border-radius:6px;padding:1px 8px;font-weight:700">' + t.charAt(0) + t.slice(1).toLowerCase() + '</span><select data-ldtg="' + i + '" data-t="' + t + '" style="width:auto;padding:2px 6px">' + [1, 2, 3, 4, 5].map(k => '<option' + (k === n ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></span>'; }).join('') : '—') + '</th><th colspan="3" class="der">A pagar al laboratorio</th><th class="der">' + pesos(L.reduce((a, x) => a + costo(x), 0)) + '</th></tr></table>'
          : '<div style="margin-top:8px">' + (L.some(esRem) ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px"><span style="background:#e6f4ef;color:#0f6f5c;border-radius:20px;padding:3px 10px;font-weight:700;font-size:12.5px">🔬 ' + L.filter(x => !esRem(x)).length + ' se procesan aquí</span><span style="background:#fff0db;color:#a14d00;border-radius:20px;padding:3px 10px;font-weight:700;font-size:12.5px">📦 ' + L.filter(esRem).length + ' de remisión</span></div>' : '') +
            L.map(x => { const pend = (f.pendientes || '').indexOf(x.examen) >= 0;
              return esRem(x)
              ? '<div style="display:flex;gap:10px;align-items:center;padding:6px 8px;margin:3px 0;border-radius:10px;background:#fff6ea;border:1.5px dashed #f0b56b;font-size:14px;color:#1d3a33"><input type="checkbox" data-ldpen="' + i + '" data-rem="1" value="' + esc(x.examen) + '" checked disabled style="width:18px;height:18px;flex:none;margin:0"><span style="flex:1"><b>' + esc(x.examen) + '</b><br><span style="font-size:12.5px;color:#a14d00">📦 REMISIÓN · ' + esc(x.laboratorio_ext || LAB_DEF) + ' · no va en este PDF</span></span><span style="font-size:12px;font-weight:700;color:' + (f.procesado_en && !pend ? '#0f6f5c">✅ Resultado recibido' : '#c46200">⏳ Esperando resultado') + '</span></div>'
              : '<label style="display:flex;gap:10px;align-items:center;padding:6px 8px;margin:3px 0;border-radius:10px;background:#f4faf8;border:1.5px solid #dcece6;text-transform:none;font-weight:400;font-size:14px;color:#1d3a33"><input type="checkbox" data-ldpen="' + i + '" value="' + esc(x.examen) + '"' + (f.procesado_en ? ' disabled' : '') + (pend ? ' checked' : '') + ' style="width:18px;height:18px;flex:none;margin:0"><span style="flex:1"><b>' + esc(x.examen) + '</b><br><span style="font-size:12.5px;color:#0f6f5c">🔬 Se procesa aquí</span> ' + (function () { const t = x.utilizo_tubo && TUBOS.find(z => z[0] === x.tubo); return t ? '<span style="display:inline-flex;align-items:center;gap:5px;margin-left:8px;font-size:12.5px;font-weight:700;color:#1d3a33">· Debió llegar en tubo <span style="background:' + t[1] + ';color:#fff;border-radius:6px;padding:1px 8px">' + t[0].charAt(0) + t[0].slice(1).toLowerCase() + '</span></span>' : '<span style="margin-left:8px;font-size:12.5px;color:#c46200;font-weight:700">· Lina no marcó tubo</span>'; })() + '</span><span style="font-size:12px;color:#c46200;font-weight:700;text-align:right">⏳ Marque SOLO si este examen<br>NO viene en el PDF</span></label>' + (!f.procesado_en || pend ? filaMu(f, i, x) : ''); }).join('') + '</div>';
        const acc = pest === 'muestras'
          ? '<button class="btn sec peq" data-ldcom="' + i + '">🖨️ Comanda</button>' + (f.muestra_en ? chipF('✍️ Muestra firmada ' + hora(f.muestra_en) + ' · ' + primerNombre(f.muestra_por), '#6a3fb0') : '<button class="btn peq" data-ldmu="' + i + '">✍️ Firmar toma de muestra</button>')
          : (f.procesado_en ? chipF('✅ Publicado ' + hora(f.procesado_en) + ' · ' + primerNombre(f.procesado_por), '#0f6f5c') + (f.pendientes ? ' <button class="btn peq" data-ldrr="' + i + '" style="background:#e0620c">📦 Cargar resultado pendiente</button>' : '') : (f.muestra_en ? (soloR ? '<button class="btn peq" data-ldrr="' + i + '" style="background:#e0620c">📦 Cargar resultado remitido</button>' : '<button class="btn sec peq" data-ldpr="' + i + '">📄 Cargar PDF y publicar</button>') : chipF('Falta la firma de toma de muestra', '#c46200')));
        const dig = pest === 'resultados' && window.labDigitar && (esBact() || (YO.rol === 'GERENCIA')) && L.some(x => !esRem(x)) && (!f.procesado_en || f.pendientes || (f.lectura_auto && f.lectura_auto.origen === 'DIGITADO')) ? '<button class="btn peq" style="background:#6a3fb0" data-lddg="' + i + '">🧪 ' + (f.procesado_en && !f.pendientes ? 'Ver resultados' : 'Procesar resultados') + '</button>' : '';
        return '<div class="card" style="border-left:6px solid ' + (pest === 'muestras' ? '#6a3fb0' : '#0f6f5c') + ';padding:14px 16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:16.5px">' + (i + 1) + '. ' + esc(f.paciente || '') + '</b><br><span class="muted">C.C. ' + esc(f.documento) + ' · comanda enviada ' + hora(f.enviado_en) + (f.enviado_por ? ' por ' + esc(primerNombre(f.enviado_por)) : '') + '</span></div><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="background:#1c5d93;color:#fff;border-radius:20px;padding:4px 12px;font-weight:800">' + L.length + (L.length === 1 ? ' examen' : ' exámenes') + '</span>' + dig + acc + '</span></div>' + tabla +
          (pest === 'resultados' && f.pendientes ? '<div class="aviso nar" style="margin-top:8px">⏳ Pendiente: ' + esc(f.pendientes) + '</div>' : '') + '<div data-locbox="' + esc(f.documento) + '"></div>' + '</div>'; }).join('');
    const recargar = () => labDia(fecha, pest, fil); enlOtros(); if (window.locLab) window.locLab(box, fecha, recargar); /* v305 · orden: verificar, confirmar o devolver */ box.querySelectorAll('[data-ldfil]').forEach(b => b.onclick = () => labDia(fecha, pest, b.dataset.ldfil));
    box.querySelectorAll('[data-lddg]').forEach(b => b.onclick = () => { const f = F[+b.dataset.lddg], L = E[f.documento] || []; window.labDigitar({ f, L: L.filter(x => !esRem(x)), todos: L, fecha, volver: recargar }); });
    box.querySelectorAll('[data-ldsm]').forEach(b => b.onclick = async () => { if (window.CZ_VISTA) return toast('Está mirando la pantalla de otra persona: no se cambia nada.'); const f = F[+b.dataset.ldsm], falta = b.dataset.q === '1'; b.disabled = true; const { error } = await sb.rpc('lab_sin_muestra', { p_fecha: fecha, p_doc: f.documento, p_examen: b.dataset.x, p_falta: falta }); if (error) { b.disabled = false; return toast('No se guardó: ' + error.message, 6000); } toast(falta ? '🧴 Queda en «Esperan la muestra». Ya no cuenta como pendiente.' : '✅ Vuelve a «Por procesar aquí»', 5000); recargar(); });
    if ($('ldHi')) $('ldHi').onclick = () => window.labHistorico();
    if ($('ldCat')) { $('ldCat').onclick = () => window.labCatalogo(recargar); $('ldEj').onclick = () => window.labEjemplo(recargar); }
    const lista = F.map(f => ({ f, L: E[f.documento] || [], paciente: f.paciente, documento: f.documento }));
    if ($('ldComTodas')) $('ldComTodas').onclick = () => imprimirComandas(fecha, lista);
    box.querySelectorAll('[data-ldcom]').forEach(b => b.onclick = () => imprimirComandas(fecha, [lista[+b.dataset.ldcom]]));
    const upd = async (id, cambio) => { const { error } = await sb.from('lab_examenes').update(Object.assign({ actualizado_por: YO.nombre }, cambio)).eq('id', id); if (error) { toast('No se guardó: ' + error.message, 6000); return false; } return true; };
    box.querySelectorAll('[data-ldtb]').forEach(b => b.onclick = async () => { const x = todosL.find(y => y.id === +b.dataset.ldtb); const quitar = x.utilizo_tubo && x.tubo === b.dataset.t;
      if (await upd(x.id, quitar ? { utilizo_tubo: null, tubo: null } : { utilizo_tubo: true, tubo: b.dataset.t })) recargar(); });
    box.querySelectorAll('[data-ldtg]').forEach(sl => sl.onchange = async () => { const f = F[+sl.dataset.ldtg]; const tg = Object.assign({}, f.tubos_gastados || {}); tg[sl.dataset.t] = Number(sl.value);
      const { error } = await sb.rpc('lab_tubos_gastados', { p_fecha: fecha, p_doc: f.documento, p_tubos: tg }); if (error) return toast('No se guardó: ' + error.message, 6000); toast('🧪 ' + sl.value + ' tubo(s) ' + sl.dataset.t.toLowerCase() + ' para ' + f.paciente); f.tubos_gastados = tg; });
    box.querySelectorAll('[data-ldrm]').forEach(c => c.onchange = async () => { const x = todosL.find(y => y.id === +c.dataset.ldrm); const k = COS[String(x.cod || '').toUpperCase()] || COS[String(x.examen || '').toUpperCase().trim()];
      if (await upd(x.id, c.checked ? { remision: true, laboratorio_ext: (k && k.laboratorio) || LAB_DEF, costo_remision: k && Number(k.costo) ? Number(k.costo) : null } : { remision: false, laboratorio_ext: null, costo_remision: null })) recargar(); });
    box.querySelectorAll('[data-ldlab]').forEach(s => s.onchange = async () => { const x = todosL.find(y => y.id === +s.dataset.ldlab); const c = COS[String(x.cod || '').toUpperCase()] || COS[String(x.examen || '').toUpperCase().trim()];
      if (await upd(x.id, { laboratorio_ext: s.value || null, costo_remision: c && Number(c.costo) ? Number(c.costo) : x.costo_remision })) recargar(); });
    box.querySelectorAll('[data-ldmu]').forEach(b => b.onclick = async () => { const f = F[+b.dataset.ldmu], L = E[f.documento] || [];
      const sinTubo = L.filter(x => !x.utilizo_tubo && !esRem(x)).length, sinLab = L.filter(x => esRem(x) && !x.laboratorio_ext).length;
      if (sinLab) return toast('Falta elegir el laboratorio de ' + sinLab + ' examen(es) de remisión.', 6000);
      if (sinTubo && !confirm(sinTubo + ' examen(es) no tienen tubo marcado. ¿Firmar así?')) return;
      const quien = C.vista ? C.vista.nombre : YO.nombre;
      const img = await pedirFirma('Firmar toma de muestra · ' + f.paciente, quien); if (!img) return;
      const { error } = await sb.rpc('lab_flujo_paso', { p_fecha: fecha, p_doc: f.documento, p_paso: 'MUESTRA', p_texto: C.vista ? C.vista.nombre : null, p_firma: img });
      if (error) return toast('No se pudo: ' + error.message, 6000);
      toast('✍️ Toma de muestra firmada'); recargar(); });
    box.querySelectorAll('[data-ldrr]').forEach(b => b.onclick = async () => { const f = F[+b.dataset.ldrr]; if (await window.czRemisionRecibida(fecha, f, E[f.documento] || [])) recargar(); });
    box.querySelectorAll('[data-ldpr]').forEach(b => b.onclick = async () => { const i = +b.dataset.ldpr, f = F[i];
      const pen = [...box.querySelectorAll('[data-ldpen="' + i + '"]:checked')].map(c => c.value); const remPen = (E[f.documento] || []).filter(esRem).map(x => x);
      if ((E[f.documento] || []).every(x => pen.indexOf(x.examen) >= 0)) return toast('Todos los exámenes están marcados como pendientes. Desmarque los que sí vienen en el PDF.', 8000);
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf';
      inp.onchange = async () => { const a = inp.files[0]; if (!a) return;
        if (!/pdf$/i.test(a.type) && !/\.pdf$/i.test(a.name)) return toast('El resultado debe ser un archivo PDF.');
        if (a.size > 10 * 1024 * 1024) return toast('El PDF pesa más de 10 MB.');
        toast('🔎 Leyendo el PDF y comparándolo con la comanda…', 3000);
        const L = (E[f.documento] || []).filter(x => pen.indexOf(x.examen) < 0);
        if (!L.length) return toast('Todos los exámenes quedaron marcados como pendientes, así que no hay nada que buscar en el PDF. Desmarque los que sí vienen en el PDF y vuelva a cargarlo.', 9000);
        let A; try { A = await analizarPdf(a, f, L); } catch (e) { A = { error: e.message || 'No se pudo leer', paciente: false, examenes: L.map(x => ({ examen: x.examen, ok: false })), valores: [], fuera: [], estado: 'DUDA' }; }
        const al = await sb.rpc('lab_alertas_lista').then(r => r, () => ({}));
        const alertas = ((al.data && (al.data.pendientes || []).concat(al.data.recientes || [])) || []).filter(x => String(x.documento || x.cedula || '') === String(f.documento) && String(x.fecha || '').slice(0, 10) === fecha && !/DESCART/i.test(x.estado || ''));
        if (alertas.length && A.estado === 'NORMAL') A.estado = 'REVISION';
        const ok = await revisarLectura(f, A, alertas, pen); if (!ok) return;
        const img = null; /* v96: Paula ya no firma aquí; el PDF del sistema del laboratorio trae su firma */
        const pc = await sb.from('pacientes').select('celular').eq('documento', f.documento).maybeSingle().then(r => r, () => ({}));
        const cel = String(pc && pc.data && pc.data.celular || '').replace(/\D/g, '').slice(-10);
        const ruta = f.documento + '/' + fecha + '_' + Date.now() + '.pdf';
        const up = await sb.storage.from('resultados').upload(ruta, a, { contentType: 'application/pdf', upsert: false });
        if (up.error) return toast('No se pudo subir: ' + up.error.message, 6000);
        const listos = (E[f.documento] || []).map(x => x.examen).filter(x => pen.indexOf(x) < 0), penProp = pen.filter(x => !remPen.some(r => r.examen === x));
        const exs = listos.join(', ') + (remPen.length ? ' (excepto ' + remPen.map(r => r.examen).join(', ') + ', que se remitió al laboratorio ' + [...new Set(remPen.map(r => r.laboratorio_ext || LAB_DEF))].join(', ') + '; le avisaremos cuando llegue)' : '') + (penProp.length ? ' (pendiente: ' + penProp.join(', ') + ')' : '');
        const rg = await sb.rpc('lab_pdf_registrar', { p: { documento: f.documento, paciente: f.paciente, fecha, examen: exs, ruta, bytes: a.size, celular: cel, avisar: /^3\d{9}$/.test(cel) } });
        if (rg.error) { await sb.storage.from('resultados').remove([ruta]); return toast('No se registró: ' + rg.error.message, 6000); }
        const { error } = await sb.rpc('lab_flujo_paso', { p_fecha: fecha, p_doc: f.documento, p_paso: 'PROCESADO', p_texto: pen.join(', '), p_firma: img });
        await sb.rpc('lab_lectura_guardar', { p_fecha: fecha, p_doc: f.documento, p_estado: A.estado, p_detalle: { paciente_ok: A.paciente, examenes: A.examenes, valores: A.valores.slice(0, 80), fuera: A.fuera, alertas_manager: alertas.length, pendientes: pen, archivo: a.name, revisado_por: YO.nombre } }).then(r => r, () => ({}));
        if (error) toast('El PDF quedó publicado, pero no se guardó la firma: ' + error.message, 7000);
        else toast((A.estado === 'NORMAL' ? '✅ Procesado · lectura: todo dentro de lo normal' : '✅ Procesado · lectura: requiere revisión médica') + (rg.data && rg.data.aviso ? ' · paciente avisado por WhatsApp' : ' · el paciente no tiene celular válido'), 7000);
        recargar();
      };
      inp.click(); });
  }

  /* ===== v90: resultado de una remisión (o de un pendiente) que llega después ===== */
  window.czRemisionRecibida = async function (fecha, f, L) {
    /* v127: hay exámenes con coma en el nombre, por eso no se parte la lista · v142: se escoge cuáles trae el PDF, y sirve para quien tiene todo remitido */
    const nuevo = !f.procesado_en, P = nuevo ? L.filter(esRem) : L.filter(x => enPend(f, x.examen)); if (!P.length || (nuevo && P.length !== L.length)) return toast('No hay exámenes pendientes para este paciente.');
    const X = P.length === 1 ? P : await new Promise(ok => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto'; d.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Qué trae el PDF" style="max-width:560px;width:100%;margin:0;max-height:92vh;overflow:auto"><h3 style="margin:0;color:var(--v)">📦 ¿Cuáles exámenes vienen en este PDF?</h3><p class="muted" style="margin:4px 0 8px">' + esc(f.paciente) + ' · Deje marcados solo los que llegaron. Los demás siguen pendientes.</p>' + P.map((x, i) => '<label style="display:flex;gap:10px;align-items:center;padding:8px;margin:4px 0;border-radius:10px;background:' + (esRem(x) ? '#fff6ea' : '#f4faf8') + ';text-transform:none;font-weight:400;font-size:14px;color:#1d3a33"><input type="checkbox" data-px="' + i + '"' + (esRem(x) ? ' checked' : '') + ' style="width:20px;height:20px;flex:none;margin:0"><span><b>' + esc(x.examen) + '</b><br><small>' + (esRem(x) ? '📦 Remisión' : '🔬 Se procesa aquí: use «Procesar resultados»') + '</small></span></label>').join('') + '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" data-si>Escoger el PDF</button><button class="btn sec" data-no>Cancelar</button></div><p class="muted" style="margin:8px 0 0;font-size:12.5px">Si llegaron varios PDF de este paciente, escójalos todos a la vez (tecla Ctrl): el sistema los une en uno.</p></div>'; document.body.appendChild(d); d.querySelector('[data-no]').onclick = () => { d.remove(); ok([]); }; d.querySelector('[data-si]').onclick = () => { const S = P.filter((x, i) => d.querySelector('[data-px="' + i + '"]').checked); if (!S.length) return toast('Marque al menos un examen.'); d.remove(); ok(S); }; });
    if (!X.length) return false;
    return new Promise(res => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf'; inp.multiple = true;
      inp.onchange = async () => { const FS = [...inp.files]; if (!FS.length) return res(false);
        /* v215: el laboratorio de remisión a veces manda un PDF por examen y a veces uno que ya trae lo de días anteriores: al paciente le queda uno solo */
        let a = FS[0]; const prev = await remAnteriores(fecha, f.documento);
        if (FS.length > 1) { try { for (const x of FS) { const y = await analizarPdf(x, f, []); if (!y.paciente) { toast('⛔ No se pudo comprobar que «' + x.name + '» sea de ' + f.paciente + '. Súbalo solo y revíselo.', 9000); return res(false); } } a = await unirPdf(FS); } catch (e) { toast('No se pudieron unir los PDF: ' + e.message, 7000); return res(false); } }
        if (a.size > 10 * 1024 * 1024) { toast('El PDF pesa más de 10 MB.'); return res(false); }
        let A; try { A = await analizarPdf(a, f, X); } catch (e) { A = { error: e.message, paciente: false, examenes: X.map(x => ({ examen: x.examen, ok: false })), valores: [], fuera: [], estado: 'DUDA' }; }
        A.previos = A.texto ? prev.filter(p => p.ex.length && p.ex.every(n => traeExamen(A.texto, n))) : [];
        const ok = await revisarLectura(f, A, [], []); if (!ok) return res(false);
        const img = null; /* v96: sin firma de la bacterióloga */
        const pc = await sb.from('pacientes').select('celular').eq('documento', f.documento).maybeSingle().then(r => r, () => ({}));
        const cel = String(pc && pc.data && pc.data.celular || '').replace(/\D/g, '').slice(-10);
        const ruta = f.documento + '/' + fecha + '_rem_' + Date.now() + '.pdf';
        const up = await sb.storage.from('resultados').upload(ruta, a, { contentType: 'application/pdf', upsert: false });
        if (up.error) { toast('No se pudo subir: ' + up.error.message, 6000); return res(false); }
        const rg = await sb.rpc('lab_pdf_registrar', { p: { documento: f.documento, paciente: f.paciente, fecha, examen: (A.reemplaza || []).flatMap(p => p.ex).filter(n => !X.some(x => x.examen === n)).concat(X.map(x => x.examen)).join(', ') + ' (resultado del laboratorio de remisión)', ruta, bytes: a.size, celular: cel, avisar: /^3\d{9}$/.test(cel) } });
        if (rg.error) { await sb.storage.from('resultados').remove([ruta]); toast('No se registró: ' + rg.error.message, 6000); return res(false); }
        if ((A.reemplaza || []).length) { const an = await sb.from('lab_pdf').update({ anulado: true, anulado_por: YO.nombre, anulado_motivo: 'Reemplazado: el PDF nuevo del laboratorio de remisión ya trae este resultado' }).in('id', A.reemplaza.map(p => p.id)); if (an.error) toast('Quedaron los dos PDF: ' + an.error.message, 7000); }
        if (nuevo) { const z = await sb.rpc('lab_flujo_paso', { p_fecha: fecha, p_doc: f.documento, p_paso: 'PROCESADO', p_texto: L.map(x => x.examen).join(', ') }); if (z.error) { toast('El PDF quedó publicado, pero no se cerró el pendiente: ' + z.error.message, 8000); return res(true); } }
        const { error } = await sb.rpc('lab_remision_recibida', { p_fecha: fecha, p_doc: f.documento, p_examenes: X.map(x => x.examen), p_firma: img, p_estado: A.estado });
        toast(error ? 'El PDF quedó publicado, pero no se cerró el pendiente: ' + error.message : '✅ Resultado de remisión publicado' + (rg.data && rg.data.aviso ? ' · paciente avisado por WhatsApp' : ''), 7000);
        res(true); };
      inp.oncancel = () => res(false); inp.click(); });
  };
  /* v215 */
  const REM_FIN = ' (resultado del laboratorio de remisión)';
  async function remAnteriores(fecha, doc) {
    const [q, g] = await Promise.all([sb.from('lab_pdf').select('id,examen,creado,ruta').eq('documento', doc).eq('fecha', fecha).eq('anulado', false).then(x => x, () => ({})), sb.from('lab_examenes').select('examen').eq('documento', doc).eq('fecha', fecha).then(x => x, () => ({}))]);
    const N = [...new Set(((g && g.data) || []).map(x => x.examen))].sort((x, y) => y.length - x.length);
    return ((q && q.data) || []).filter(p => /_rem_/.test(p.ruta || '')).map(p => { let t = String(p.examen || '').replace(REM_FIN, ''); const ex = []; N.forEach(n => { if (t.indexOf(n) >= 0) { ex.push(n); t = t.replace(n, ''); } }); return { id: p.id, creado: p.creado, ex: t.replace(/[,\s]/g, '') ? [] : ex }; });
  }
  /* Más estricto que la lectura normal: deben estar todas las palabras propias del examen */
  function traeExamen(T, n) { const w = sinTilde(n).replace(/\[[^\]]*\]/g, ' ').split(/[^A-Z0-9]+/).filter(x => x.length >= 4 && !VACIAS.has(x)), W = new Set(T.split(/[^A-Z0-9]+/)); return w.length > 0 && w.every(x => W.has(x)); }
  async function unirPdf(FS) {
    if (!window.PDFLib) await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js'; s.onload = ok; s.onerror = () => mal(new Error('no cargó el programa que los une')); document.head.appendChild(s); });
    const R = await PDFLib.PDFDocument.create();
    for (const x of FS) { const d = await PDFLib.PDFDocument.load(await x.arrayBuffer()); (await R.copyPages(d, d.getPageIndices())).forEach(p => R.addPage(p)); }
    return new File([await R.save()], 'resultados.pdf', { type: 'application/pdf' });
  }

  /* ===== Lectura automática del PDF (v88): verifica paciente y exámenes, y compara cada valor con su rango de referencia ===== */
  async function pdfjs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = ok; s.onerror = () => mal(new Error('No cargó el lector de PDF')); document.head.appendChild(s); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    return window.pdfjsLib;
  }
  const sinTilde = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const VACIAS = new Set(['SUERO', 'ORINA', 'OTROS', 'FLUIDO', 'DIFERENTE', 'CUALQUIER', 'MUESTRA', 'TOTAL', 'PARA', 'POR', 'CON', 'LOS', 'LAS', 'DEL', 'UNA', 'CADA', 'AUTOMATIZADO', 'SEMIAUTOMATIZADO', 'DENSIDAD', 'URINARIA']);
  async function analizarPdf(archivo, f, L) {
    const lib = await pdfjs(), doc = await lib.getDocument({ data: await archivo.arrayBuffer() }).promise, lineas = [];
    for (let p = 1; p <= Math.min(doc.numPages, 15); p++) { const pg = await doc.getPage(p), tc = await pg.getTextContent(), filas = {};
      tc.items.forEach(it => { const y = Math.round(it.transform[5] / 3) * 3; (filas[y] = filas[y] || []).push({ x: it.transform[4], s: it.str }); });
      Object.keys(filas).sort((a, b) => b - a).forEach(y => lineas.push(filas[y].sort((a, b) => a.x - b.x).map(t => t.s).join(' ').replace(/\s+/g, ' ').trim())); }
    const T = sinTilde(lineas.join('\n')), Tn = T.replace(/[^A-Z0-9]/g, '');
    const nomP = sinTilde(f.paciente).split(/\s+/).filter(w => w.length >= 3);
    /* v153: la identidad se exige. Cédula completa (no pegada a otros números), o el nombre en un mismo renglón */
    const hayTexto = Tn.length >= 40, dni = String(f.documento || '').replace(/\D/g, ''), L1 = lineas.map(sinTilde);
    const porDoc = dni.length >= 5 && new RegExp('(^|\\D)' + dni.split('').join('[.\\s]?') + '(?!\\d)').test(T);
    const nomU = [...new Set(nomP.filter(w => !/^(DEL|LOS|LAS)$/.test(w)))], enLinea = u => { const W = new Set(u.split(/[^A-Z0-9]+/)); return nomU.filter(w => W.has(w)).length; };
    const porNom = nomU.length >= 2 && L1.some(u => enLinea(u) >= Math.min(3, nomU.length));
    const paciente = hayTexto && (porDoc || porNom);
    const iP = L1.findIndex(u => /\b(PACIENTE|NOMBRES?)\b/.test(u)), dice = iP < 0 ? '' : (lineas[iP].replace(/[^A-Za-zÀ-ÿ]/g, '').length < 14 ? lineas[iP] + ' ' + (lineas[iP + 1] || '') : lineas[iP]).slice(0, 110);
    let vista = ''; try { const pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 900 / v0.width }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = Math.round(vp.height * 0.5); await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; vista = cv.toDataURL('image/jpeg', 0.8); } catch (e) { vista = ''; }
    const examenes = L.map(x => { const n = sinTilde(x.examen), sig = n.replace(/\[[^\]]*\]/g, ' ').split(/[^A-Z0-9]+/).filter(w => w.length >= 4 && !VACIAS.has(w));
      const siglas = (n.match(/\[([^\]]+)\]/g) || []).map(s => s.replace(/[\[\]]/g, '')).flatMap(s => s.split(/[-\s]+/)).filter(s => s.length >= 2);
      const hits = sig.filter(w => T.indexOf(w) >= 0).length, ok = (sig.length && hits / sig.length >= 0.5) || siglas.some(s => new RegExp('\\b' + s.replace(/[^A-Z0-9]/g, '') + '\\b').test(T));
      return { examen: x.examen, ok: !!ok }; });
    const num = s => Number(String(s).replace(/\./g, '').replace(',', '.')), num2 = s => Number(String(s).replace(',', '.'));
    const valores = [], fuera = [];
    /* el valor es el último número suelto antes del rango (no los números que hacen parte del nombre, como B12 o HBA1C) */
    const ultimo = pre => { const ns = [...pre.matchAll(/(?:^|[\s:(])(-?\d+(?:[.,]\d+)?)(?=[\s%A-Z/µ]|$)/g)].map(m => m[1]); return ns.length ? num2(ns[ns.length - 1]) : NaN; };
    /* v99: las filas de la tabla de referencia (por edad, embarazo, sexo…) no son resultados del paciente */
    const esRef = u => /\b\d+\s*(?:A|-)\s*\d+\s*(?:ANOS|MESES|DIAS|SEMANAS)\b|\bADULTOS?\b|\bEMBARAZO\b|\bTRIMESTRE\b|\bNINOS?\b|\bRECIEN NACID|\bHOMBRES?\b|\bMUJERES?\b|\bFASE\b|MENOPAUS|\bNEONATOS?\b|\bLACTANTES?\b|\bVALORES? DE REFERENCIA\b|^MIN\b|\bDESEABLE\b|\bLIMITROFE\b|\bRIESGO\b|\bOPTIMO\b/.test(u);
    /* v159: direcciones, teléfonos, fechas de impresión y número de orden no son resultados */
    const esMembrete = u => /\b(CRA|CRR?|CARRERA|CALLE|CLL|AVENIDA|TELS?|TELEFONOS?|CEL|CELULAR|WHATSAPP|NIT|DIRECCION|SEDE|ORDEN|HISTORIA)\b\.?\s*[:#]?\s*(?:N[O°º]?\.?\s*)?\(?\d/.test(u) || /@|WWW\.|\bNO\.\s*\d+\s*-\s*\d+/.test(u);
    /* v165: rangos según la hora de la toma («8:00 AM - 10:00 AM: 6 - 48»): se comparan con el resultado que está unos renglones arriba */
    const esHora = u => /\b\d{1,2}(?::\d{2})?\s*[AP]\.?\s?M\b/.test(u); let sueltoV = null;
    lineas.forEach((l, i) => { const u = sinTilde(l).replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|\b\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?/g, ' '); if (esMembrete(u)) return;
      if (esHora(u)) { const r = u.match(/(\d+(?:[.,]\d+)?)\s*(?:-|–)\s*(\d+(?:[.,]\d+)?)\s*$/); if (r && sueltoV && i - sueltoV.i <= 7) { const lo = num2(r[1]), hi = num2(r[2]), fu = hi > lo && (sueltoV.v < lo || sueltoV.v > hi), t = (sueltoV.l + ' · referencia ' + l).slice(0, 160); valores.push({ linea: t, valor: sueltoV.v, rango: lo + ' - ' + hi, fuera: fu }); if (fu) fuera.push(t); } return; }
      const q = u.match(/[A-Z]{3,}.*?\s(\d+(?:[.,]\d+)?)\s*(?:[PNMU]?G\/[MD]?L|[UM]*UI\/M?L|MG\/DL|NMOL\/L|PMOL\/L|U\/L)\b/); if (q && !/\d\s*(?:-|–)\s*\d/.test(u)) sueltoV = { v: num2(q[1]), i, l }; });
    lineas.forEach(l => { const u = sinTilde(l); let m, v; if (esHora(u) || esRef(u) || esMembrete(u) || /(?:^|\s)\.\s+\d+(?:[.,]\d+)?\s*(?:-|–)\s*\d/.test(u)) return;
      if ((m = u.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:-|–|\bA\b)\s*(\d+(?:[.,]\d+)?)\b(?!.*\d+(?:[.,]\d+)?\s*(?:-|–)\s*\d)/))) { const lo = num2(m[1]), hi = num2(m[2]); v = ultimo(u.slice(0, m.index));
        if (isFinite(v) && isFinite(lo) && isFinite(hi) && hi > lo) { const fu = v < lo || v > hi; valores.push({ linea: l.slice(0, 120), valor: v, rango: lo + ' - ' + hi, fuera: fu }); if (fu) fuera.push(l.slice(0, 120)); } }
      else if ((m = u.match(/(?:<|MENOR DE|HASTA)\s*(\d+(?:[.,]\d+)?)/))) { const hi = num2(m[1]); v = ultimo(u.slice(0, m.index)); if (isFinite(v) && isFinite(hi)) { const fu = v >= hi; valores.push({ linea: l.slice(0, 120), valor: v, rango: '< ' + hi, fuera: fu }); if (fu) fuera.push(l.slice(0, 120)); } }
      else if ((m = u.match(/(?:>|MAYOR DE)\s*(\d+(?:[.,]\d+)?)/))) { const lo = num2(m[1]); v = ultimo(u.slice(0, m.index)); if (isFinite(v) && isFinite(lo)) { const fu = v <= lo; valores.push({ linea: l.slice(0, 120), valor: v, rango: '> ' + lo, fuera: fu }); if (fu) fuera.push(l.slice(0, 120)); } }
      if (/\b(POSITIVO|REACTIVO|ANORMAL)\b/.test(u) && !/\bNO REACTIVO\b|\bNEGATIVO\b/.test(u)) fuera.push(l.slice(0, 120)); });
    void num;
    const todosEx = examenes.every(x => x.ok);
    const estado = fuera.length ? 'REVISION' : (paciente && todosEx && valores.length ? 'NORMAL' : 'DUDA');
    return { url: URL.createObjectURL(archivo), arch: archivo.name || '', archEn: archivo.lastModified || 0, paciente, texto: T, porDoc, porNom, hayTexto, dice, vista, examenes, valores, fuera, estado, lineas: lineas.length };
  }
  /* v159: busca entre los pacientes de laboratorio de los últimos 45 días de quién es el PDF (por la cédula completa) */
  async function duenoPdf(T, f) {
    try { const d = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10), q = await sb.from('lab_flujo').select('fecha,documento,paciente,procesado_en').gte('fecha', d).order('fecha', { ascending: false }).limit(1000);
      const X = (q.data || []).filter(x => { const n = String(x.documento || '').replace(/\D/g, ''); return n.length >= 6 && n !== String(f.documento).replace(/\D/g, '') && new RegExp('(^|\\D)' + n.split('').join('[.\\s]?') + '(?!\\d)').test(T); });
      if (!X.length || new Set(X.map(x => x.documento)).size > 1) return null;
      return Object.assign({ ya: !!X[0].procesado_en }, X[0]); } catch (e) { return null; }
  }
  /* Muestra a la bacterióloga lo que leyó el sistema antes de publicar */
  function revisarLectura(f, A, alertas, pen) {
    return new Promise(res => {
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto';
      const chip = (ok, t) => '<span style="display:inline-block;margin:2px 4px 2px 0;border-radius:10px;padding:3px 9px;font-size:12.5px;font-weight:700;background:' + (ok ? '#e0f5ec;color:#0f6f5c' : '#fde3e0;color:#c0392b') + '">' + (ok ? '✅ ' : '❌ ') + esc(t) + '</span>';
      const esc0 = !A.error && !A.hayTexto && !!A.vista, bloq = !A.paciente && !esc0; /* esc0: PDF escaneado, sin letras que leer */
      const est = { NORMAL: ['#0f6f5c', '✅ Todo dentro de lo normal', 'Al paciente le llega: «tus exámenes están dentro de los límites normales… ¿Deseas agendar tu cita médica?»'], REVISION: ['#c46200', '🩺 Requiere revisión médica', 'Al paciente le llega: «algunos resultados necesitan revisión médica… ¿Deseas agendar tu cita médica?» (sin decirle el resultado).'], DUDA: ['#5b6b67', '❔ El sistema no está seguro', 'Se trata como revisión médica: no se le dice al paciente que todo está normal.'] }[A.estado];
      d.innerHTML = '<div class="card" style="max-width:860px;width:100%;margin:0;max-height:94vh;overflow:auto"><h3 style="margin:0 0 6px;color:var(--v)">🔎 Revisión del PDF · ' + esc(f.paciente) + '</h3>' + (A.error ? '<div class="aviso mal">' + esc(A.error) + '</div>' : '') +
        (A.arch ? '<p style="margin:6px 0">📄 Archivo escogido: <b>' + esc(A.arch) + '</b>' + (A.archEn ? ' · guardado en este computador el ' + new Date(A.archEn).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '') + '</p>' : '') +
        '<p style="margin:6px 0"><b>Paciente:</b> ' + chip(A.paciente, A.paciente ? 'El PDF es de ' + f.paciente + (A.porDoc ? ' (coincide la cédula)' : ' (coincide el nombre)') : 'No encontré el nombre ni la cédula del paciente en el PDF') + '</p>' +
        (bloq ? '<div class="aviso mal" role="alert" style="font-size:15px"><b>⛔ Este PDF no se puede publicar.</b><br>' + (A.hayTexto ? 'No es de <b>' + esc(f.paciente) + '</b>, cédula <b>' + esc(f.documento) + '</b>.' + (A.dice ? '<br>El PDF dice: <b>' + esc(A.dice) + '</b>' : '') + '<div id="rvDue" style="margin-top:8px">Buscando de quién es…</div>' : 'No se pudo leer el archivo para comprobar de quién es. Cancele y vuelva a cargarlo.') + '</div>' : '') +
        (A.url ? '<iframe title="PDF que se va a publicar" src="' + A.url + '" style="width:100%;height:' + (bloq ? '32' : '52') + 'vh;border:2px solid #cfe0da;border-radius:10px;margin:4px 0"></iframe>' : A.vista ? '<img src="' + A.vista + '" alt="Encabezado del PDF que se va a publicar" style="width:100%;border:2px solid #cfe0da;border-radius:10px;margin:4px 0">' : '') +
        '<p style="margin:6px 0"><b>Exámenes de la comanda:</b><br>' + A.examenes.map(x => chip(x.ok, x.examen)).join('') + (pen.length ? '<br><span class="muted">Pendientes (no se buscan): ' + esc(pen.join(', ')) + '</span>' : '') + '</p>' +
        '<p style="margin:6px 0"><b>Valores leídos:</b> ' + A.valores.length + (A.fuera.length ? ' · <b style="color:#c0392b">' + A.fuera.length + ' fuera de rango o positivos</b>' : '') + (alertas.length ? ' · <b style="color:#c0392b">' + alertas.length + ' alerta(s) desde Manager</b>' : '') + '</p>' +
        (A.fuera.length ? '<div style="background:#fff5f3;border-radius:10px;padding:8px 10px;font-size:13px;max-height:140px;overflow:auto">' + A.fuera.map(l => '• ' + esc(l)).join('<br>') + '</div>' : '') +
        '<div style="margin:10px 0;padding:10px 12px;border-radius:12px;border:2px solid ' + est[0] + ';color:' + est[0] + '"><b style="font-size:16px">' + est[1] + '</b><br><span style="color:#24443c;font-size:13.5px">' + est[2] + '</span></div>' +
        (bloq ? '' : esc0 ? '<div class="aviso" style="margin:6px 0">📷 Es un PDF escaneado y el sistema no lo puede leer. Mire la imagen y escriba <b>la cédula que aparece en el PDF</b>:<br><input id="rvDoc" inputmode="numeric" autocomplete="off" placeholder="Cédula que dice el PDF" style="max-width:260px;margin-top:6px"></div>' : '') +
        (bloq ? '' : '<label style="display:flex;gap:8px;align-items:center;margin:6px 0;font-weight:700"><input type="checkbox" id="rvP"> Miré el PDF completo: el nombre es ' + esc(f.paciente) + ', cédula ' + esc(f.documento) + '</label>') +
        (!bloq && A.examenes.some(x => !x.ok) ? '<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="rvE"> Revisé: los exámenes en rojo sí están en el PDF (o los marco como pendientes)</label>' : '') +
        (!bloq && A.estado === 'REVISION' ? '<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="rvR"> Confirmo los valores alterados (verificados por la bacterióloga)</label>' : '') +
        (!bloq ? (A.previos || []).map((p, i) => '<label style="display:flex;gap:8px;align-items:center;margin:6px 0;padding:8px 10px;border-radius:10px;background:#e8f4fb;text-transform:none"><input type="checkbox" data-rvq="' + i + '" checked style="width:20px;height:20px;flex:none"> <span>📎 Este PDF también trae <b>' + esc(p.ex.join(', ')) + '</b>, que ya se había subido el ' + new Date(p.creado).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' }) + '. <b>Dejar solo este PDF completo</b> (el anterior se retira y no se imprime repetido).</span></label>').join('') : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + (bloq ? '' : '<button class="btn" id="rvOk">✅ Aprobar, publicar y avisar al paciente</button>') + '<button class="btn sec" id="rvX">Cancelar</button></div><div id="rvMsg"></div></div>';
      document.body.appendChild(d);
      if (bloq && A.hayTexto) duenoPdf(A.texto, f).then(D => { const q = d.querySelector('#rvDue'); if (!q) return;
        q.innerHTML = D ? '<div style="background:#fff;color:#14322b;border-radius:10px;padding:10px 12px;border:2px solid #0f6f5c"><b style="font-size:17px">👉 Este PDF es de ' + esc(D.paciente) + '</b><br>Cédula <b>' + esc(D.documento) + '</b> · exámenes del ' + esc(String(D.fecha).split('-').reverse().join('/')) + (D.ya ? '<br>Ojo: a ese paciente ya se le subió un resultado.' : '') + '<br><br><b>Qué hacer:</b><br>1. Toque <b>Cancelar</b>.<br>2. Busque a <b>' + esc(D.paciente) + '</b> y suba allá este PDF.<br>3. Vuelva a <b>' + esc(f.paciente) + '</b> y escoja el PDF que diga su nombre.</div>' : 'Cancele y escoja el archivo correcto: el que diga <b>' + esc(f.paciente) + '</b>.'; });
      d.querySelector('#rvX').onclick = () => { d.remove(); res(false); };
      if (!bloq) d.querySelector('#rvOk').onclick = () => { const q = id => d.querySelector(id);
        if (q('#rvDoc') && q('#rvDoc').value.replace(/\D/g, '') !== String(f.documento).replace(/\D/g, '')) return q('#rvMsg').innerHTML = '<div class="aviso mal">La cédula que escribió no es la de ' + esc(f.paciente) + '. Revise que sea el PDF correcto.</div>';
        if (q('#rvP') && !q('#rvP').checked) return q('#rvMsg').innerHTML = '<div class="aviso mal">Mire el PDF y confirme el nombre y la cédula.</div>';
        if (q('#rvE') && !q('#rvE').checked) return q('#rvMsg').innerHTML = '<div class="aviso mal">Revise los exámenes en rojo o márquelos como pendientes antes de publicar.</div>';
        if (q('#rvR') && !q('#rvR').checked) return q('#rvMsg').innerHTML = '<div class="aviso mal">Confirme los valores alterados.</div>';
        A.reemplaza = (A.previos || []).filter((p, i) => { const k = q('[data-rvq="' + i + '"]'); return k && k.checked; });
        d.remove(); res(true); };
    });
  }

  /* v153: la misma revisión para «Resultados para el paciente» */
  window.czVerificarPdf = async (archivo, f) => { let A; try { A = await analizarPdf(archivo, f, []); } catch (e) { A = { error: e.message || 'No se pudo leer', paciente: false, examenes: [], valores: [], fuera: [], estado: 'DUDA' }; } return revisarLectura(f, A, [], []); };

  /* Formulario: un paciente con todos sus exámenes de una vez. Se guarda como atención de LABORATORIO
     (entra a la caja y a la liquidación como siempre); la base crea los exámenes y, con la copia de Manager, los enlaza sin repetir. */
  /* v217 · abre «Agregar laboratorios» con lo que se cotizó otro día */
  window.czLabDe = async c => { if (!$('czLForm')) { irA('cuadros'); await labsVista(hoyISO()); } window.CZ_LAB_PRE = c.items.map(i => i.nombre); await labForm(hoyISO()); $('lfDoc').value = c.documento; $('lfDoc').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); $('czLForm').scrollIntoView({ block: 'start' }); };
  async function labForm(fecha) {
    const F = { usu: 'PARTICULAR', pago: 'EFECTIVO', items: [], cat: [] }, box = $('czLForm');
    $('czLAdd').style.display = 'none';
    box.innerHTML = '<div class="card" style="border:2px solid #3d8fc4"><h3 style="margin:0 0 10px;color:#1c5d93">＋ Agregar laboratorios de un paciente</h3>' +
      '<div class="cob-p"><i>1</i>Paciente</div><div class="grid g2"><div><label>Cédula</label><input id="lfDoc" inputmode="numeric" placeholder="Solo números"></div><div><label>Nombre completo</label><input id="lfNom" placeholder="Nombre del paciente"></div></div><div id="lfInfo"></div><div id="lfResto" hidden><div class="cob-p"><i>2</i>Exámenes</div><label>Tarifa</label><div class="chips" id="lfUsu"></div>' +
      '<label style="margin-top:8px;display:block">Buscar examen</label><input id="lfBus" placeholder="Escriba parte del nombre: glucosa, hemograma, orina…"><div id="lfRes" style="max-height:220px;overflow:auto;margin-top:6px"></div><div id="lfLb"></div>' +
      '<h4 style="margin:12px 0 6px;color:#1c5d93">Exámenes de este paciente</h4><div id="lfSel"></div><button type="button" class="btn sec peq" id="lfCot" style="margin:8px 0">💲 Viene otro día: solo imprimir la cotización</button><div id="lfOrigen"></div>' +
      '<div class="cob-p"><i>3</i>Pago</div>' + window.cobPagoHtml('lf') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="lfGuardar">🧾 Guardar, facturar e imprimir</button><button class="btn sec" id="lfCancelar">Cancelar</button></div><div id="lfMsg"></div></div>';
    const cargarCat = async () => { F.cat = await serviciosDe('LABORATORIO', window.entUsu ? window.entUsu(F) : F.usu); if (window.entCat) F.cat = window.entCat(F, 'LABORATORIO', F.cat); if (window.CZ_LAB_PRE) { const P = window.CZ_LAB_PRE; window.CZ_LAB_PRE = null; P.forEach(n => { const x = F.cat.find(c => c.nombre === n); if (x && !F.items.some(i => i.nombre === n)) F.items.push(x); }); } F.items = F.items.map(it => F.cat.find(c => c.nombre === it.nombre) || it); pintarRes(); pintarSel(); };
    const pintarSel = () => { const t = F.items.reduce((a, x) => a + (Number(x.precio) || 0), 0);
      $('lfSel').innerHTML = F.items.length ? '<table>' + F.items.map((x, i) => '<tr><td>' + esc(x.nombre) + '</td><td class="der">' + (x.precio == null ? '<b style="color:#c0392b">sin tarifa</b>' : pesos(Number(x.precio) || 0)) + '</td><td><button class="btn sec peq" data-lfq="' + i + '">✕</button></td></tr>').join('') + '<tr><th>' + F.items.length + (F.items.length === 1 ? ' examen' : ' exámenes') + '</th><th class="der">' + pesos(t) + '</th><th></th></tr></table>' : '<p class="muted" style="margin:0">Todavía no ha agregado exámenes.</p>';
      F.verPago && F.verPago(); if (F.locRefrescar) F.locRefrescar(); /* v305 · compara con la orden */ $('lfSel').querySelectorAll('[data-lfq]').forEach(b => b.onclick = () => { F.items.splice(+b.dataset.lfq, 1); pintarSel(); pintarRes(); }); };
    const pintarRes = () => { const q = norm($('lfBus').value); if (q.length < 2) { $('lfRes').innerHTML = ''; return; }
      const L = F.cat.filter(c => norm(c.nombre).indexOf(q) >= 0 && !F.items.some(i => i.nombre === c.nombre)).slice(0, 30);
      $('lfRes').innerHTML = L.length ? L.map((c, i) => '<button type="button" class="btn sec peq" style="display:flex;width:100%;justify-content:space-between;margin:3px 0;text-align:left" data-lfa="' + i + '"><span>' + esc(c.nombre) + '</span><b>' + (c.precio == null ? 'sin tarifa' : pesos(Number(c.precio) || 0)) + '</b></button>').join('') : '<p class="muted" style="margin:0">No aparece ese examen en la lista de laboratorio.</p>';
      $('lfRes').querySelectorAll('[data-lfa]').forEach(b => b.onclick = () => { F.items.push(L[+b.dataset.lfa]); $('lfBus').value = ''; $('lfRes').innerHTML = ''; pintarSel(); $('lfBus').focus(); }); };
    const ponUsu = k => { F.usu = k; chips('lfUsu', F.US || USUARIOS, F.usu, ponUsu); return cargarCat(); }; chips('lfUsu', USUARIOS, F.usu, ponUsu);
    window.cobPago('lf', F, () => F.items.reduce((a, x) => a + (Number(x.precio) || 0), 0));
    /* v305 · de dónde viene la orden (mod_labctl): del médico del 360, de afuera con foto o escaneo, o sin orden */
    if (window.locOrigenUI) window.locOrigenUI($('lfOrigen'), F, { doc: () => $('lfDoc').value.replace(/\D/g, ''), nombre: () => $('lfNom').value, items: () => F.items, cat: () => F.cat, agregar: X => { X.forEach(x => { if (!F.items.some(i => i.nombre === x.nombre)) F.items.push(x); }); pintarSel(); pintarRes(); } });
    window.cobPaciente('lf', F, ponUsu, async () => { $('lfBus').focus(); if (!window.cotAbiertas || F.items.length) return; const d = $('lfDoc').value.replace(/\D/g, ''), L = await window.cotAbiertas(d).catch(() => []), c = L.filter(x => x.items.some(i => i.sec === 'LABORATORIO'))[0]; if (!c || !$('lfInfo') || $('lfDoc').value.replace(/\D/g, '') !== d || $('lfTra')) return;
      $('lfInfo').insertAdjacentHTML('beforeend', '<div class="aviso info" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">💲 Tiene la cotización <b>' + esc(c.nro) + '</b> por ' + pesos(c.total) + '</span><button type="button" class="btn peq" id="lfTra">Traer los exámenes</button></div>'); $('lfTra').onclick = () => { c.items.filter(i => i.sec === 'LABORATORIO').forEach(i => { const x = F.cat.find(y => y.nombre === i.nombre); if (x && !F.items.some(y => y.nombre === x.nombre)) F.items.push(x); }); pintarSel(); pintarRes(); $('lfTra').parentNode.remove(); }; });
    $('lfCot').onclick = async ev => { const b = ev.currentTarget; if (!F.listo || !F.pac) return msg('lfMsg', 'Primero complete la ficha del paciente.', 'mal'); if (!F.items.length) return msg('lfMsg', 'Agregue al menos un examen.', 'mal'); const s = F.items.find(x => x.precio == null); if (s) return msg('lfMsg', '«' + esc(s.nombre) + '» no tiene tarifa.', 'mal'); b.disabled = true; const r = await window.cotGuardar({ documento: $('lfDoc').value.replace(/\D/g, ''), paciente: F.pac.nombre, celular: F.pac.celular || '', tipo_usuario: F.usu, items: F.items.map(x => ({ sec: 'LABORATORIO', nombre: x.nombre, cantidad: 1, precio: F.usu === 'TTP' && Number(x.precio) <= 1 ? 0 : Number(x.precio) })) }); if (r.error) { b.disabled = false; return msg('lfMsg', 'No se guardó: ' + esc(r.error.message || ''), 'mal'); } labsVista(fecha); };
    $('lfBus').oninput = pintarRes; window.cobLibre($('lfLb'), { titulo: 'Examen que no está en la lista', ej: 'Ej.: NOMBRE DEL EXAMEN', texto: () => $('lfBus').value }, x => { if (F.items.some(i => i.nombre === x.nombre)) return false; F.items.push(x); $('lfBus').value = ''; $('lfRes').innerHTML = ''; pintarSel(); });
    $('lfCancelar').onclick = () => { box.innerHTML = ''; $('czLAdd').style.display = ''; };
    $('lfGuardar').onclick = async () => {
      const doc = $('lfDoc').value.replace(/\D/g, ''), nom = $('lfNom').value.trim().replace(/\s+/g, ' ').toUpperCase();
      if (!/^\d{4,20}$/.test(doc)) return msg('lfMsg', 'Escriba la cédula (solo números).', 'mal');
      if (!F.listo) return msg('lfMsg', 'Primero complete la ficha del paciente.', 'mal');
      if (nom.length < 5) return msg('lfMsg', 'Escriba el nombre completo.', 'mal');
      if (!F.items.length) return msg('lfMsg', 'Agregue al menos un examen.', 'mal');
      const lv = window.locValidar ? window.locValidar(F) : ''; if (lv) return msg('lfMsg', esc(lv), 'mal'); /* v305 */
      const ya = await sb.from('lab_flujo').select('enviado_en').eq('fecha', fecha).eq('documento', doc).maybeSingle().then(r => r, () => ({}));
      if (ya && ya.data && ya.data.enviado_en && !confirm('Este paciente ya fue enviado hoy al laboratorio.\n\nSe hace una FACTURA NUEVA solo con estos exámenes y se suman a su orden en el laboratorio (no se modifica lo anterior).\n\n¿Seguir?')) return;
      const PG = F.leerPago(); if (PG.mal) return msg('lfMsg', PG.mal, 'mal');
      let ttpPend = false, motivo = null;
      if (F.usu === 'TTP') { const t = F.ttp; if (!t) { ttpPend = true; motivo = 'no aparece en Usuarios TTP'; } else if (String(t.estado || '').toLowerCase() !== 'activos') { ttpPend = true; motivo = 'estado ' + (t.estado || 'sin estado'); } else if (t.meses_mora) { ttpPend = true; motivo = 'en mora: ' + t.meses_mora + ' mes(es)'; } }
      const valor = F.items.reduce((a, x) => a + (Number(x.precio) || 0), 0);
      const fila = { fecha, seccion: 'LABORATORIO', documento: doc, paciente: nom, tipo_usuario: F.usu, forma_pago: PG.k,
        servicios: F.items.map(x => x.nombre), items: F.items.map(x => ({ manual: x.manual || undefined, nombre: x.nombre, precio: x.precio, valor_hoja: x.valor_hoja })),
        valor, efectivo: PG.ef, transferencia: PG.tr, ttp_pendiente: ttpPend, ttp_motivo: motivo,
        nota: C.vista ? 'Registrado por gerencia' : null, registrado_por: C.vista ? C.vista.nombre : YO.nombre };
      $('lfGuardar').disabled = true;
      const G = await window.cobGuardar(fila, F, PG), error = G.error;
      $('lfGuardar').disabled = false;
      if (error) return msg('lfMsg', 'No se guardó: ' + esc(error.message), 'mal');
      if (window.locGuardar && G.id) await window.locGuardar(F, G.id); /* v305 · la orden queda ligada a la atención y su factura */
      window.cobAviso(G, F.items.length + (F.items.length === 1 ? ' examen guardado' : ' exámenes guardados') + ' para ' + nom); if (window.czMarcarCita) window.czMarcarCita(PG.k);
      labsVista(fecha);
    };
    cargarCat(); $('lfDoc').focus();
  }

  async function corregir(x) {
    if (!x || !ger()) return;
    const t = prompt('Corregir la caja de ' + (x.registrado_por || '') + ' del ' + x.fecha + '.\nValor actual: ' + pesos(x.valor) + '\nEscriba el valor correcto (0 para anularla):', String(x.valor));
    if (t === null) return; const v = Number(String(t).replace(/\D/g, ''));
    const r = v ? await sb.from('caja').update({ valor: v, descripcion: 'CAJA DEL DÍA · corregida por gerencia' }).eq('id', x.id) : await sb.from('caja').delete().eq('id', x.id);
    if (r.error) return toast('No se pudo: ' + r.error.message);
    toast(v ? '✅ Caja corregida: ' + pesos(v) : 'Caja anulada'); cajaDia();
  }
  async function cajaDia() {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const fecTxt = new Date(hoyISO() + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🗃️</div><div><h2>Caja del día</h2><p>' + esc(fecTxt) + '</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div><div id="czCaja"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    const todos = ger() && !C.vista, cj = await misCajas(todos ? 31 : 60), hoy = hoyISO(), box = $('czCaja');
    const fila = x => '<tr><td>' + esc(new Date(x.fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })) + '</td>' + (todos ? '<td>' + esc(x.registrado_por || '') + '</td>' : '') + '<td class="der"><b>' + pesos(x.valor) + '</b></td>' + (todos ? '<td><button class="btn sec peq" data-czed="' + x.id + '">✏️</button></td>' : '') + '</tr>';
    if (todos) {
      const hoyL = cj.lista.filter(x => x.fecha === hoy);
      const { data: per } = await sb.from('personal').select('nombre,rol,activo').order('nombre');
      const P = (per || []).filter(p => p.activo !== false && p.rol && p.rol !== 'GERENCIA' && p.rol !== 'PENDIENTE');
      box.innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">➕ Registrar la caja de hoy de…</h3><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><select id="czPer" style="max-width:280px">' + P.map(p => '<option' + (hoyL.some(x => x.registrado_por === p.nombre) ? ' disabled' : '') + '>' + esc(p.nombre) + '</option>').join('') + '</select><input id="czValG" inputmode="numeric" placeholder="$ 0" style="max-width:180px;font-weight:800"><button class="btn" id="czGuardarG">Guardar</button></div><div id="czMsgG"></div></div>' +
        '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Cajas de hoy (' + hoyL.length + ')</h3>' + (hoyL.length ? '<table>' + hoyL.map(fila).join('') + '<tr><th>Total</th><th></th><th class="der">' + pesos(hoyL.reduce((t, x) => t + (Number(x.valor) || 0), 0)) + '</th></tr></table>' : '<p class="muted">Nadie ha registrado su caja hoy.</p>') + '</div>' +
        '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Últimos 30 días</h3>' + (cj.lista.length ? '<table><tr><th>Día</th><th>Persona</th><th class="der">Caja</th><th></th></tr>' + cj.lista.map(fila).join('') + '</table>' : '<p class="muted">Todavía no hay cajas registradas.</p>') + '</div>';
      box.querySelectorAll('[data-czed]').forEach(b => b.onclick = () => corregir(cj.lista.find(x => x.id === +b.dataset.czed)));
      const vg = $('czValG'); vg.oninput = () => { const v = vg.value.replace(/\D/g, ''); vg.value = v ? '$ ' + Number(v).toLocaleString('es-CO') : ''; };
      $('czGuardarG').onclick = async () => {
        const v = Number((vg.value || '').replace(/\D/g, '')), n = $('czPer').value;
        if (!n || !v) return msg('czMsgG', 'Elija la persona y escriba el valor.', 'mal');
        const { error } = await sb.from('caja').insert({ fecha: hoyISO(), tipo: 'BASE', descripcion: 'CAJA DEL DÍA · registrada por gerencia', valor: v, registrado_por: n });
        if (error) return msg('czMsgG', 'No se guardó: ' + error.message, 'mal');
        toast('✅ Caja de ' + n + ': ' + pesos(v)); cajaDia();
      };
      return;
    }
    const ya = cj.hoy;
    box.innerHTML = '<div class="card" style="text-align:center;padding:26px">' + (ya
        ? '<p class="muted" style="margin:0">Caja con que inicié hoy</p><div style="font-size:44px;font-weight:900;color:var(--v);margin:6px 0">' + pesos(ya.valor) + '</div>' + (ger() ? '<div style="margin-top:10px"><button class="btn sec peq" id="czCorregir">✏️ Corregir (gerencia)</button></div>' : '<p class="muted" style="margin:0">🔒 Ya quedó registrada. Si hay un error, pídale la corrección a gerencia.</p><button class="btn sec peq" style="margin-top:10px" onclick="irA(\'missol\')">✋ Pedir corrección a gerencia</button>')
        : '<p style="margin:0 0 10px;font-size:17px"><b>¿Con cuánta plata inicia su caja hoy?</b></p><input id="czValor" inputmode="numeric" placeholder="$ 0" style="font-size:30px;text-align:center;max-width:320px;font-weight:800"><div style="margin-top:12px"><button class="btn" id="czGuardar">' + (C.vista ? 'Guardar la caja de ' + esc(primerNombre(C.vista.nombre)) : 'Guardar mi caja del día') + '</button></div><p class="muted" style="margin:10px 0 0">Se registra una sola vez al día. Después solo gerencia la puede corregir.</p>' + (C.vista ? '<p class="muted"><b>Gerencia: lo que guarde aquí queda como la caja de ' + esc(primerNombre(C.vista.nombre)) + '.</b></p>' : '') + '<div id="czMsg"></div>') +
      '</div><div class="card"><h3 style="margin:0 0 8px;color:var(--v)">Mis cajas anteriores</h3>' + (cj.lista.filter(x => x.fecha !== hoy).length ? '<table>' + cj.lista.filter(x => x.fecha !== hoy).map(fila).join('') + '</table>' : '<p class="muted">Desde hoy empieza su historial de cajas.</p>') + '</div>';
    const inp = $('czValor');
    if (inp) inp.oninput = () => { const v = inp.value.replace(/\D/g, ''); inp.value = v ? '$ ' + Number(v).toLocaleString('es-CO') : ''; };
    if ($('czCorregir')) $('czCorregir').onclick = () => corregir(ya);
    if ($('czGuardar')) $('czGuardar').onclick = async () => {
      const v = Number((inp.value || '').replace(/\D/g, ''));
      if (!v) return msg('czMsg', 'Escriba el valor de su caja.', 'mal');
      if (!confirm((C.vista ? '¿Registrar la caja de hoy de ' + C.vista.nombre + ' por ' : '¿Registrar su caja de hoy por ') + pesos(v) + '?' + (ger() ? '' : ' Después solo gerencia la puede corregir.'))) return;
      $('czGuardar').disabled = true;
      const { error } = await sb.from('caja').insert({ fecha: hoyISO(), tipo: 'BASE', descripcion: C.vista ? 'CAJA DEL DÍA · registrada por gerencia' : 'CAJA DEL DÍA', valor: v, registrado_por: C.vista ? C.vista.nombre : YO.nombre });
      if (error) { $('czGuardar').disabled = false; return msg('czMsg', 'No se guardó: ' + error.message, 'mal'); }
      toast('✅ Caja del día registrada: ' + pesos(v)); cajaDia();
    };
  }


  /* ===== v97: «Registrar paciente» eliminado. Todo lo que antes abría esa pantalla (cita que asistió, ficha del paciente, TTP)
     ahora pregunta si es consulta o laboratorio y abre ese formulario con los datos del paciente ya puestos. ===== */
  (function () {
    const st = document.createElement('style'); st.textContent = '#tabs button[data-t="registrar"]{display:none!important}'; document.head.appendChild(st);
    const espera = (fn, n) => new Promise(ok => { let k = 0; const t = setInterval(() => { const r = fn(); if (r || ++k > (n || 40)) { clearInterval(t); ok(r); } }, 100); });
    async function elegir(doc, nom, nota) {
      const cod = (String(nota || '').match(/Cita\s+(\S+)/) || [])[1] || null;
      let d = $('czReg'); if (d) d.remove();
      d = document.createElement('div'); d.id = 'czReg'; d.style.cssText = 'position:fixed;inset:0;background:#0007;z-index:200;display:grid;place-items:center;padding:16px';
      d.innerHTML = '<div class="card" style="max-width:440px;width:100%"><h3 style="margin:0 0 4px;color:var(--v)">¿Qué va a registrar?</h3><p class="muted" style="margin:0 0 12px">' + esc(nom || '') + (doc ? ' · C.C. ' + esc(doc) : '') + (cod ? ' · cita ' + esc(cod) : '') + '</p>' +
        '<div class="cz-kpis"><div class="cz-k p5" data-ico="🩺" data-rg="c" style="cursor:pointer"><i>🩺</i><span>Consulta</span><b style="font-size:18px">Consultas que facturé</b></div><div class="cz-k p6" data-ico="🧪" data-rg="l" style="cursor:pointer"><i>🧪</i><span>Laboratorio</span><b style="font-size:18px">Laboratorios que facturé</b></div></div>' +
        '<button class="btn sec" style="width:100%;margin-top:10px" id="czRegX">Cancelar</button></div>';
      document.body.appendChild(d);
      $('czRegX').onclick = () => d.remove();
      d.querySelectorAll('[data-rg]').forEach(b => b.onclick = async () => { d.remove(); const hoy = hoyISO();
        irA('cuadros'); await new Promise(r => setTimeout(r, 150));
        if (b.dataset.rg === 'c') { await consVista(hoy, null); if ($('csAdd')) $('csAdd').click(); await espera(() => $('cfDoc'));
          if ($('cfDoc')) { $('cfDoc').value = doc || ''; $('cfNom').value = nom || ''; $('cfDoc').dispatchEvent(new Event('input')); } }
        else { await labsVista(hoy); if ($('czLAdd')) $('czLAdd').click(); await espera(() => $('lfDoc'));
          if ($('lfDoc')) { $('lfDoc').value = doc || ''; $('lfNom').value = nom || ''; $('lfDoc').dispatchEvent(new Event('input')); } }
        if (cod) window.CZ_CITA_PEND = cod; });
    }
    const ir0 = window.irA;
    if (typeof ir0 === 'function') window.irA = function (t) {
      if (t !== 'registrar') return ir0.apply(this, arguments);
      setTimeout(() => elegir(($('rDoc') || {}).value, ($('rNom') || {}).value, ($('rNota') || {}).value), 60);
    };
    /* Al guardar una consulta o laboratorio que venía de una cita, la cita queda como atendida */
    window.czMarcarCita = async function (pago) { const cod = window.CZ_CITA_PEND; if (!cod) return; window.CZ_CITA_PEND = null;
      try { const c = (typeof citaPor === 'function' && citaPor(cod)) || (await sb.from('citas').select('*').eq('codigo', cod).maybeSingle()).data; if (c && typeof marcarCitaAtendida === 'function') await marcarCitaAtendida(c, pago); } catch (e) {} };
  })();

  /* v120: aviso en recepción cuando el médico o especialista llama a un paciente («📢 Llamar») */
  (function avisoLlamados() {
    const arr = setInterval(() => { try { if (typeof YO === 'undefined' || !YO || !YO.rol) return; } catch (e) { return; } clearInterval(arr);
      if (/MEDICO|ESPECIALISTA|LABORATORIO|CALIDAD/.test(YO.rol)) return;
      const vistos = {};
      const sonar = () => { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35].forEach(t => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.25, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.3); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.3); }); } catch (e) {} };
      const mostrar = x => { const k = x.id + '|' + x.llamado_en; if (vistos[k]) return; vistos[k] = 1;
        if (Date.now() - new Date(x.llamado_en).getTime() > 120000) return;
        let d = document.getElementById('czLlamado'); if (!d) { d = document.createElement('div'); d.id = 'czLlamado'; d.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:99999;background:#c46200;color:#fff;border-radius:16px;padding:18px 26px;box-shadow:0 10px 40px rgba(0,0,0,.35);font-size:20px;max-width:92vw;text-align:center'; document.body.appendChild(d); }
        d.innerHTML = '📢 <b>' + esc(x.paciente || 'Paciente') + '</b>, por favor pase al <b>' + esc(x.consultorio || 'consultorio') + '</b><br><button style="margin-top:10px;background:#fff;color:#c46200;border:0;border-radius:10px;padding:8px 18px;font-weight:800;cursor:pointer" onclick="this.parentNode.remove()">Listo, ya le avisé</button>';
        sonar(); try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(String(x.paciente || '').toLowerCase().split(' ').slice(0, 3).join(' ') + ', por favor pase al ' + (x.consultorio || 'consultorio')); u.lang = 'es-CO'; speechSynthesis.speak(u); } } catch (e) {}
        try { if (window.Notification && Notification.permission === 'granted') new Notification('📢 Llamado a consultorio', { body: (x.paciente || '') + ' · ' + (x.consultorio || '') }); } catch (e) {} };
      sb.channel('llamados').on('postgres_changes', { event: 'UPDATE', schema: 'ami360', table: 'atenciones' }, ev => { const n = ev.new || {}; if (n.llamado_en && n.consultorio && /Consultorio de/i.test(n.consultorio)) mostrar(n); }).subscribe();
      try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
    }, 700);
  })();
  window.cuadrosEntrar = function () { estilos(); barra(); pintar(); };
  /* Si la app abrió antes de que cargara este archivo: poner los botones y pintar los cuadros cuando ya haya usuario */
  const arr = setInterval(() => { try { if (typeof YO === 'undefined' || !YO) return; clearInterval(arr); estilos(); barra();
    const sc = $('t-cuadros'); if (sc && !sc.classList.contains('oculto') && !sc.innerHTML.trim()) pintar(); } catch (e) {} }, 400);
  setTimeout(() => clearInterval(arr), 120000);

  /* ===== Gerencia: «Ver como…» (solo para mirar; lo que se guarde queda a nombre de gerencia) ===== */
  async function elegirVista() {
    const { data } = await sb.from('personal').select('id,nombre,rol,activo,especialidad').order('nombre');
    const L = (data || []).filter(p => p.activo !== false && p.rol && p.rol !== 'GERENCIA');
    /* v155: especialidades con historia habilitada que todavía no tienen médico registrado */
    const AC = window.HCF ? await window.HCF.activas().catch(() => []) : []; (AC || []).filter(x => !L.some(p => p.especialidad === x)).forEach(x => L.unshift({ id: 0, nombre: x.toUpperCase() + ' (muestra)', rol: 'ESPECIALISTA', especialidad: x }));
    if (!L.length) return toast('No hay personal para mostrar.');
    let d = $('czDlg'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'czDlg';
    d.style.cssText = 'position:fixed;inset:0;background:#0007;z-index:100;display:grid;place-items:center;padding:16px';
    d.innerHTML = '<div class="card" style="max-width:460px;width:100%;max-height:85vh;overflow:auto"><h3 style="margin:0 0 4px;color:var(--v)">👁 Ver la pantalla como…</h3><p class="muted" style="margin:0 0 10px">Solo para mirar. Para volver a gerencia toque «Salir de la vista».</p>' +
      L.map((p, i) => '<button class="btn sec" style="width:100%;text-align:left;margin:4px 0" data-czv="' + i + '"><b>' + esc(p.nombre) + '</b> <span class="muted">· ' + esc(p.rol.replace(/_/g, ' ')) + '</span></button>').join('') +
      '<button class="btn" style="width:100%;margin-top:8px" id="czDlgX">Cancelar</button></div>';
    document.body.appendChild(d);
    $('czDlgX').onclick = () => d.remove(); d.onclick = e => { if (e.target === d) d.remove(); };
    d.querySelectorAll('[data-czv]').forEach(b => b.onclick = () => { d.remove(); verComo(L[+b.dataset.czv]); });
  }
  function verComo(p) {
    window.CZ_VISTA = true; window.CZ_VISTA_NOMBRE = p.nombre;
    C.vista = { id: p.id, nombre: p.nombre, rol: p.rol, especialidad: p.especialidad || undefined };
    YO.rol = p.rol; /* solo en esta pantalla: la base sigue reconociendo a gerencia */
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('oculto', !puedeVer(b.dataset.t)));
    document.body.classList.add('modo-cuadros');
    const v = $('bVerComo'); if (v) v.remove();
    const ban = document.createElement('div'); ban.className = 'cz-banner'; ban.id = 'czBanner';
    ban.innerHTML = '<span>👁 VISTA COMO ' + esc(p.nombre) + ' · solo para mirar: lo que guarde queda a nombre de gerencia</span><button id="czBanX">Salir de la vista</button>';
    const old = $('czBanner'); if (old) old.remove();
    document.body.insertBefore(ban, document.body.firstChild);
    $('czBanX').onclick = () => location.reload();
    irA('cuadros');
  }
  window.czVista = () => C.vista || null;
  /* v331 · Gerencia entra a Calidad con la misma vista organizada de la jefe de Calidad (rol CALIDAD), sin depender del usuario de Erika */
  window.czVerCalidad = () => { verComo({ id: 3, nombre: 'CALIDAD', rol: 'CALIDAD' }); const b = $('czBanner'); if (b && b.querySelector('span')) b.querySelector('span').textContent = '🏅 CALIDAD · pantalla de trabajo de Calidad (gerencia). Lo que guarde queda a nombre de gerencia'; };
  window.czVerEsp = x => verComo({ id: 0, nombre: x.toUpperCase() + ' (muestra)', rol: 'ESPECIALISTA', especialidad: x });
})();