/* AMI SALUD 360 Nube · DROGUERÍAS TATAMÁ (portal B2B) (v356, 29 dic 2026)
   - Gerencia: tarjeta «🏪 Droguerías Tatamá» en Mi espacio.
   - Pestañas: Solicitudes (documentos con URL firmada, revisión con IA, Aprobar / Pedir corrección / Rechazar / Suspender / Nueva clave, plazo),
     Códigos por entregar (segundo factor mientras no haya envío automático), Portafolio y precios (costo, contado, 30/60/90/120 días con mínimos
     15/17/19/21/23 % y alerta de tope regulado), Pedidos (apartados en Famisalud 010; facturar o cancelar), Vigilante de cantidades.
   - Interruptores: ventas del portal (APAGADO por defecto) y registro abierto.
   - Base: tat_portal_config, tat_droguerias, tat_documentos, tat_portafolio, tat_pedidos, tat_otp (RLS: solo GERENCIA); RPC tat_*; Edge Function «tatama».
   - Páginas públicas: tatama.html (registro) y tatama_portal.html (ingreso de droguerías). */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const aviso = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const fd = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : 'sin fecha';
  const URL_REG = 'https://farmaciaamisalud.com/tatama/', URL_REG_GH = 'https://gerenciaamisalud-source.github.io/ami360/tatama.html', URL_PORTAL = 'https://gerenciaamisalud-source.github.io/ami360/tatama_portal.html';
  const EST = { 'EN REVISIÓN': ['🕒 En revisión', '#2d3277', '#eceefe'], CUMPLE: ['✅ Cumple', '#0f6f5c', '#e0f5ec'], 'FALTA ALGO': ['⚠️ Falta algo', '#9a4b00', '#fff1e0'], RECHAZADA: ['❌ Rechazada', '#777', '#f1f1f1'], APROBADA: ['🟢 Aprobada', '#fff', '#0f6f5c'], SUSPENDIDA: ['⏸️ Suspendida', '#b3261e', '#fde7e6'] };
  const DOC = { CAMARA: 'Cámara de Comercio', RUT: 'RUT', CEDULA: 'Cédula rep. legal', SANITARIA: 'Acta sanitaria' };
  const DEST = { CUMPLE: ['✅', '#0f6f5c'], OBSERVADO: ['⚠️', '#9a4b00'], 'NO CUMPLE': ['❌', '#b3261e'], PENDIENTE: ['🕒', '#555'] };
  const PL = [[0, 'Contado'], [30, '30 días'], [60, '60 días'], [90, '90 días'], [120, '120 días']];
  let D = null, tab = 'sol', abierto = 0, abiertoP = '', filEst = 'ACTIVAS';
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const fn = async body => { const { data, error } = await sb.functions.invoke('tatama', { body }); if (!data && error) throw new Error(error.message || 'Sin respuesta'); return data || {}; };
  const wa = (cel, txt) => 'https://wa.me/57' + String(cel || '').replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(txt);

  function css() {
    if (document.getElementById('tatCss')) return;
    const s = document.createElement('style'); s.id = 'tatCss';
    s.textContent = '#tatGer .tt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#tatGer .tt-tabs button{border:1px solid #cfe1dc;background:#fff;border-radius:10px;padding:6px 10px;cursor:pointer;font:inherit;font-size:13.5px}#tatGer .tt-tabs button.on{background:#0B4A43;color:#fff;border-color:#0B4A43}' +
      '#tatGer .tt-sw{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}#tatGer .tt-sw label{display:flex;gap:6px;align-items:center;border:1px solid #e3ebe8;border-radius:12px;padding:6px 10px;font-size:13.5px;cursor:pointer}#tatGer .tt-sw input{width:18px;height:18px}' +
      '#tatGer .tt-p{border:1px solid #e3ebe8;border-left:6px solid #2d3277;border-radius:12px;padding:10px 12px;margin-top:8px;background:#fff}#tatGer .tt-p.CUMPLE,#tatGer .tt-p.APROBADA{border-left-color:#0f6f5c}#tatGer .tt-p.FALTA{border-left-color:#e0620c}#tatGer .tt-p.RECHAZADA,#tatGer .tt-p.SUSPENDIDA{border-left-color:#bbb;opacity:.8}' +
      '#tatGer .tt-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;cursor:pointer}#tatGer .tt-est{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}' +
      '#tatGer .tt-det{margin-top:8px;font-size:14px;border-top:1px dashed #dfe5ee;padding-top:8px}#tatGer .tt-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#tatGer textarea{width:100%;min-height:56px;font:inherit;font-size:14px;border-radius:10px;border:1px solid #cfd8d4;padding:8px}' +
      '#tatGer .tt-doc{border:1px solid #eef2f1;border-radius:10px;padding:8px;margin:6px 0;background:#fbfdfc}#tatGer table{width:100%;border-collapse:collapse;font-size:13px}#tatGer td,#tatGer th{padding:5px 6px;border-bottom:1px solid #eef2f1;text-align:left;vertical-align:top}' +
      '#tatGer .tt-in{width:96px;padding:5px 6px;border-radius:8px;border:1px solid #cfd8d4;font:inherit;font-size:13px}#tatGer .bajo{color:#b3261e;font-weight:800}#tatGer .ok{color:#0f6f5c}#tatGer .clave{font-size:22px;font-weight:800;letter-spacing:1px;background:#f3f7f6;border-radius:10px;padding:8px 12px;display:inline-block}';
    document.head.appendChild(s);
  }

  async function cargar() {
    const [c, d, docs, ped, otp] = await Promise.all([
      sb.from('tat_portal_config').select('*').eq('id', 1).maybeSingle(),
      sb.from('tat_droguerias').select('*').order('id', { ascending: false }),
      sb.from('tat_documentos').select('*'),
      sb.from('tat_pedidos').select('*').order('id', { ascending: false }).limit(200),
      sb.from('tat_otp').select('id,drogueria_id,codigo,celular,expira,creado,enviado_por').not('codigo', 'is', null).gt('expira', new Date().toISOString()).order('id', { ascending: false })]);
    for (const r of [c, d, docs, ped, otp]) if (r.error) throw new Error(r.error.message);
    D = { cfg: c.data || {}, drog: d.data || [], docs: docs.data || [], ped: ped.data || [], otp: otp.data || [], port: D && D.port };
  }
  const nomD = id => { const x = D.drog.find(d => d.id === id); return x ? x.nombre_drogueria : '#' + id; };

  function pinta(card) {
    const n = k => D.drog.filter(x => x.estado === k).length, pa = D.ped.filter(p => p.estado === 'APARTADO').length;
    card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏪 Droguerías Tatamá</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0">Registro público: <a href="' + URL_REG + '" target="_blank" rel="noopener">farmaciaamisalud.com/tatama</a> (también <a href="' + URL_REG_GH + '" target="_blank" rel="noopener">aquí</a>) · Portal de droguerías: <a href="' + URL_PORTAL + '" target="_blank" rel="noopener">ingresar</a>. ' +
      'El catálogo muestra solo unidades de Tatamá (línea comercial) que están físicamente en Famisalud (010); un pedido aparta de una vez y baja Famisalud y Tatamá.</p>' +
      '<div class="tt-sw"><label title="Mientras esté apagado, las droguerías ven el catálogo pero no pueden pedir"><input type="checkbox" id="ttVen"' + (D.cfg.ventas_activas ? ' checked' : '') + '> <b>Ventas del portal ' + (D.cfg.ventas_activas ? 'ENCENDIDAS' : 'APAGADAS') + '</b></label>' +
      '<label><input type="checkbox" id="ttReg"' + (D.cfg.registro_abierto ? ' checked' : '') + '> Registro de droguerías abierto</label></div>' +
      '<div style="font-size:13.5px">' + D.drog.length + ' droguerías · ' + Object.keys(EST).map(k => EST[k][0] + ' ' + n(k)).join(' · ') + ' · 🛒 ' + pa + ' pedido(s) apartado(s)' + (D.otp.length ? ' · <b style="color:#b3261e">🔐 ' + D.otp.length + ' código(s) por entregar</b>' : '') + '</div>' +
      '<div class="tt-tabs">' + [['sol', '📋 Solicitudes'], ['otp', '🔐 Códigos (' + D.otp.length + ')'], ['port', '💊 Portafolio y precios'], ['ped', '🛒 Pedidos (' + pa + ')'], ['vig', '👀 Vigilante']].map(t => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '<button id="ttRec">🔄</button></div>' +
      '<div id="ttCuerpo"></div>';
    card.querySelector('#ttVen').onchange = async e => {
      const on = e.target.checked;
      if (on && !confirm('¿Encender las VENTAS del portal Tatamá? Las droguerías aprobadas podrán hacer pedidos y se apartarán unidades de Famisalud (010).')) { e.target.checked = false; return; }
      try { await rpc('tat_config_set', { p: { ventas_activas: on } }); D.cfg.ventas_activas = on; aviso(on ? '🟢 Ventas encendidas' : '⏸️ Ventas apagadas'); pinta(card); } catch (x) { aviso('No se guardó: ' + x.message); e.target.checked = !on; }
    };
    card.querySelector('#ttReg').onchange = async e => { try { await rpc('tat_config_set', { p: { registro_abierto: e.target.checked } }); D.cfg.registro_abierto = e.target.checked; aviso('Guardado'); } catch (x) { aviso(x.message); } };
    card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pinta(card); });
    card.querySelector('#ttRec').onclick = () => tarjeta();
    const cu = card.querySelector('#ttCuerpo');
    ({ sol: pSol, otp: pOtp, port: pPort, ped: pPed, vig: pVig })[tab](cu, card);
  }

  /* ---------- Solicitudes ---------- */
  function pSol(cu, card) {
    const L = D.drog.filter(x => filEst === 'TODAS' || (filEst === 'ACTIVAS' ? !['RECHAZADA'].includes(x.estado) : x.estado === filEst));
    cu.innerHTML = '<select id="ttFil" style="width:auto;padding:6px 10px;border-radius:10px">' + [['ACTIVAS', 'Activas (sin rechazadas)'], ['TODAS', 'Todas']].concat(Object.keys(EST).map(k => [k, EST[k][0]])).map(o => '<option value="' + o[0] + '"' + (filEst === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      (L.length ? L.map(fila).join('') : '<p class="muted">Todavía no hay solicitudes con este filtro.</p>');
    cu.querySelector('#ttFil').onchange = e => { filEst = e.target.value; pinta(card); };
    cu.querySelectorAll('.tt-p[data-id]').forEach(box => enlazaSol(box, card));
  }
  function fila(x) {
    const e = EST[x.estado] || [x.estado, '#555', '#eee'], op = abierto === x.id, docs = D.docs.filter(d => d.drogueria_id === x.id);
    return '<div class="tt-p ' + E(x.estado.split(' ')[0]) + '" data-id="' + x.id + '"><div class="tt-top" data-tg><span><b>' + E(x.nombre_drogueria) + '</b><br><small class="muted">' + E(x.razon_social) + ' · NIT ' + E(x.nit) + ' · ' + E(x.municipio) + ' (' + E(x.departamento) + ') · ' + E(x.codigo || '') + ' · ' + fh(x.creado) + '</small></span>' +
      '<span class="tt-est" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span></div>' +
      (op ? '<div class="tt-det">' +
        '<div>📍 ' + E(x.direccion) + ' · 👤 Rep. legal: <b>' + E(x.rep_nombre) + '</b> (C.C. ' + E(x.rep_cedula) + ')</div>' +
        '<div>📱 <a href="https://wa.me/57' + E(x.celular) + '" target="_blank" rel="noopener">' + E(x.celular) + '</a> · ✉️ ' + E(x.correo) + ' · 💊 ' + E(x.dt_tipo || 'D.T.') + ': ' + E(x.dt_nombre) + ' (T.P. ' + E(x.dt_tarjeta) + ')</div>' +
        '<div style="margin-top:6px"><b>Revisión automática</b> ' + (x.revision_en ? '<small class="muted">· ' + fh(x.revision_en) + (x.revision_modelo ? ' · ' + E(x.revision_modelo) : '') + '</small>' : '<small class="muted">· todavía no</small>') + (x.revision_resumen ? '<br><i>' + E(x.revision_resumen) + '</i>' : '') + '</div>' +
        docs.map(d => { const z = DEST[d.revision_estado] || DEST.PENDIENTE; return '<div class="tt-doc"><b>' + z[0] + ' ' + DOC[d.tipo] + '</b> <span style="color:' + z[1] + ';font-weight:700">' + E(d.revision_estado) + '</span> <button class="btn sec peq" data-doc="' + E(d.path) + '">📄 Abrir</button>' + (d.revision_obs ? '<div class="muted" style="font-size:13px">' + E(d.revision_obs) + '</div>' : '') + '</div>'; }).join('') +
        '<div class="tt-b"><button class="btn sec peq" data-rev>🔎 Revisar con IA</button><a class="btn sec peq" target="_blank" rel="noopener" href="https://www.rues.org.co/">RUES</a><a class="btn sec peq" target="_blank" rel="noopener" href="https://muisca.dian.gov.co/WebRutMuisca/DefConsultaEstadoRUT.faces">RUT (DIAN)</a></div>' +
        '<label class="muted" style="font-size:12.5px;margin-top:8px;display:block">Plazo de pago (lista de precios)</label><select data-plazo style="width:auto;padding:6px 10px;border-radius:10px">' + PL.map(p => '<option value="' + p[0] + '"' + (+x.plazo === p[0] ? ' selected' : '') + '>' + p[1] + '</option>').join('') + '</select>' +
        '<label class="muted" style="font-size:12.5px;margin-top:8px;display:block">Notas / qué debe corregir</label><textarea data-notas maxlength="2000">' + E(x.notas || '') + '</textarea>' +
        '<div class="tt-b">' + (x.auth_id ? '<button class="btn peq" data-clave>🔑 Nueva clave</button>' + (x.estado === 'SUSPENDIDA' ? '' : '<button class="btn sec peq" data-est="SUSPENDIDA">⏸️ Suspender</button>') : '<button class="btn peq" data-apr>✅ Aprobar y crear usuario</button>') +
        '<button class="btn sec peq" data-corr>✏️ Pedir corrección</button>' + (x.estado !== 'RECHAZADA' && !x.auth_id ? '<button class="btn sec peq" data-est="RECHAZADA">❌ Rechazar</button>' : '') +
        '<button class="btn sec peq" data-gn>💾 Guardar notas y plazo</button></div><div data-res></div>' +
        (x.actualizado ? '<small class="muted">Último cambio: ' + E(x.actualizado_por || '') + ' · ' + fh(x.actualizado) + '</small>' : '') +
        '</div>' : '') + '</div>';
  }
  function enlazaSol(box, card) {
    const id = +box.dataset.id, x = D.drog.find(p => p.id === id), q = k => box.querySelector('[data-' + k + ']');
    q('tg').onclick = () => { abierto = abierto === id ? 0 : id; pinta(card); };
    if (!q('notas')) return;
    box.querySelectorAll('[data-doc]').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); const { data, error } = await sb.storage.from('tatama-docs').createSignedUrl(b.dataset.doc, 600); if (error || !data) { w && w.close(); return aviso('No se pudo abrir: ' + ((error && error.message) || '')); } if (w) w.location = data.signedUrl; else location.href = data.signedUrl; });
    q('rev').onclick = async () => { q('rev').disabled = true; q('rev').textContent = '⏳ Leyendo documentos (hasta 1 min)…'; try { const r = await fn({ accion: 'revisar', id }); if (!r.ok) throw new Error(r.error || 'No se pudo'); aviso('Revisión: ' + r.estado); await tarjeta(); } catch (e) { aviso('Revisión: ' + e.message, 6000); q('rev').disabled = false; q('rev').textContent = '🔎 Revisar con IA'; } };
    const guardar = async (estado) => { await rpc('tat_estado', { p_id: id, p_estado: estado || null, p_notas: q('notas').value, p_plazo: +q('plazo').value }); };
    q('gn').onclick = async () => { try { await guardar(null); aviso('💾 Guardado'); await tarjeta(); } catch (e) { aviso(e.message); } };
    box.querySelectorAll('[data-est]').forEach(b => b.onclick = async () => { const est = b.dataset.est; if (!confirm('¿Marcar ' + x.nombre_drogueria + ' como ' + est + '?')) return; try { await guardar(est); aviso('Estado: ' + est); await tarjeta(); } catch (e) { aviso(e.message); } });
    q('corr').onclick = async () => {
      const t = q('notas').value.trim(); if (t.length < 5) { q('notas').focus(); return aviso('Escriba en «Notas» qué debe corregir la droguería.'); }
      try { await guardar('FALTA ALGO'); } catch (e) { return aviso(e.message); }
      const msg = 'Hola, le escribimos de Distribuciones Tatamá sobre el registro ' + (x.codigo || '') + ' de ' + x.nombre_drogueria + '. Para continuar necesitamos: ' + t + '. Puede responder este mensaje con el documento. Gracias.';
      q('res').innerHTML = '<div class="aviso info" style="margin-top:8px">Quedó en «Falta algo». Mensaje listo: <a class="btn peq" target="_blank" rel="noopener" href="' + wa(x.celular, msg) + '">📲 Enviar por WhatsApp</a></div>';
    };
    const entregar = (r, titulo) => {
      const msg = 'Hola, ' + r.nombre + '. Su droguería quedó ' + (titulo === 'nueva' ? 'con una clave nueva' : 'APROBADA') + ' en el portal de Distribuciones Tatamá.\nIngrese en: ' + URL_PORTAL + '\nUsuario: ' + r.correo + '\nClave temporal: ' + r.clave + '\nAl entrar le pediremos cambiarla y un código de seguridad al celular registrado.';
      q('res').innerHTML = '<div class="aviso ok" style="margin-top:8px"><b>' + (titulo === 'nueva' ? 'Clave nueva' : 'Usuario creado') + '</b> · usuario <b>' + E(r.correo) + '</b><br>Clave temporal (se muestra solo esta vez): <span class="clave">' + E(r.clave) + '</span><br><a class="btn peq" style="margin-top:6px" target="_blank" rel="noopener" href="' + wa(r.celular, msg) + '">📲 Enviar usuario y clave por WhatsApp</a></div>';
    };
    if (q('apr')) q('apr').onclick = async () => {
      if (!confirm('¿Aprobar ' + x.nombre_drogueria + ' y crearle usuario en el portal Tatamá?')) return;
      try { let r = await fn({ accion: 'aprobar', id }); if (r.pide_forzar) { if (!confirm(r.error)) return; r = await fn({ accion: 'aprobar', id, forzar: true }); } if (!r.ok) throw new Error(r.error); x.estado = 'APROBADA'; x.auth_id = 'x'; entregar(r); aviso('✅ Aprobada'); }
      catch (e) { aviso('No se aprobó: ' + e.message, 6000); }
    };
    if (q('clave')) q('clave').onclick = async () => { if (!confirm('¿Ponerle una clave temporal nueva a ' + x.nombre_drogueria + '?')) return; try { const r = await fn({ accion: 'nueva_clave', id }); if (!r.ok) throw new Error(r.error); entregar(r, 'nueva'); } catch (e) { aviso(e.message); } };
  }

  /* ---------- Códigos ---------- */
  function pOtp(cu) {
    cu.innerHTML = '<p class="muted" style="font-size:12.5px">Mientras no esté activo el envío automático (WhatsApp de Meta o SMS), el código que pide la droguería al ingresar aparece aquí. Vence a los 15 minutos. Entréguelo solo al celular registrado.</p>' +
      (D.otp.length ? '<table><tr><th>Droguería</th><th>Celular</th><th>Código</th><th>Vence</th><th></th></tr>' + D.otp.map(o => { const d = D.drog.find(z => z.id === o.drogueria_id) || {}; return '<tr><td>' + E(d.nombre_drogueria || '') + '</td><td>' + E(o.celular) + '</td><td><b style="font-size:18px;letter-spacing:2px">' + E(o.codigo) + '</b></td><td>' + fh(o.expira) + (o.enviado_por ? '<br><small style="color:#0f6f5c">✔ enviado por ' + E(o.enviado_por) + '</small>' : '') + '</td><td><a class="btn peq" target="_blank" rel="noopener" href="' + wa(o.celular, 'Distribuciones Tatamá: su código de ingreso es ' + o.codigo + '. Vence en 15 minutos. No lo comparta.') + '">📲 Enviar</a></td></tr>'; }).join('') + '</table>' : '<p class="muted">No hay códigos pendientes.</p>');
  }

  /* ---------- Portafolio y precios ---------- */
  async function pPort(cu, card) {
    cu.innerHTML = '<p class="muted">Cargando portafolio…</p>';
    try { D.port = await rpc('tat_portafolio_lista'); } catch (e) { cu.innerHTML = '<div class="aviso mal">' + E(e.message) + '</div>'; return; }
    let topes = {}; try { const I = D.port.filter(p => p.precio_contado > 0).map(p => ({ codigo: p.codigo, nombre: p.nombre, precio: +p.precio_contado })); if (I.length) (await rpc('med_topes_de', { p_items: I, p_usu: 'CONVENIO' }) || []).forEach(t => { topes[t.codigo] = t; }); } catch (e) { /* sin topes */ }
    const pc = (v, c) => v && c ? Math.round((v / c - 1) * 100) + ' %' : '';
    cu.innerHTML = '<p class="muted" style="font-size:12.5px">Precios mayoristas de Tatamá, aparte de los de la farmacia, la tienda y Mercado Libre (esos no se tocan). Mínimo sobre el costo: contado 15 %, 30 días 17 %, 60 días 19 %, 90 días 21 %, 120 días 23 %. ' +
      'Canal: <b>Tatamá comercial</b> · ubicación física: <b>Famisalud (010)</b>. Foto 500×500 (bucket «tatama-fotos» o la foto actualizada de la tienda); sin foto sale «Foto próximamente».</p>' +
      '<div class="tt-b"><input id="ttNuevo" placeholder="Código del producto en el 360" style="max-width:230px"><button class="btn peq" id="ttAdd">＋ Agregar al portafolio</button></div>' +
      (D.port.length ? D.port.map(p => {
        const op = abiertoP === p.codigo, tp = topes[p.codigo];
        const celda = (k, mk) => { const v = p[k], mn = p[mk]; return '<td><input class="tt-in" data-k="' + k + '" type="number" min="0" value="' + (v ?? '') + '"><br><small class="' + (v && v < mn ? 'bajo' : 'muted') + '">mín. ' + $$(mn) + (v ? ' · ' + pc(v, p.costo) : '') + '</small></td>'; };
        return '<div class="tt-p ' + (p.activo ? 'CUMPLE' : 'RECHAZADA') + '" data-cod="' + E(p.codigo) + '"><div class="tt-top" data-tgp><span style="display:flex;gap:10px;align-items:center">' + (p.foto_url ? '<img src="' + E(p.foto_url) + '" alt="" style="width:46px;height:46px;object-fit:cover;border-radius:8px">' : '<span title="Falta foto" style="width:46px;height:46px;border-radius:8px;background:#fff1e0;display:grid;place-items:center;font-size:11px;color:#9a4b00">falta<br>foto</span>') +
          '<span><b>' + E(p.nombre || p.codigo) + '</b><br><small class="muted">' + E(p.codigo) + ' · ' + E(p.laboratorio || '') + ' · CUM ' + E(p.cum || '—') + ' · ' + E(p.canal) + ' · ' + E(p.ubicacion) + '</small></span></span>' +
          '<span style="text-align:right"><b>' + $$(p.precio_contado) + '</b> <small class="muted">contado</small><br><small>Portal: <b>' + (+p.hay_portal || 0) + '</b> · 010 físico ' + (+p.hay_010_fisico || 0) + ' · Tatamá total ' + (+p.tatama_total || 0) + (p.apartado > 0 ? ' · apartado ' + p.apartado : '') + '</small>' + (tp ? '<br><small class="bajo">⚖️ Tope regulado ' + $$(tp.tope) + '</small>' : '') + (p.precio_contado < p.min_contado ? '<br><small class="bajo">Por debajo del mínimo</small>' : '') + '</span></div>' +
          (op ? '<div class="tt-det"><table><tr><th>Costo</th><th>Contado</th><th>30 días</th><th>60 días</th><th>90 días</th><th>120 días</th><th>Mín. pedido</th></tr><tr>' +
            '<td><input class="tt-in" data-k="costo" type="number" min="0" value="' + (p.costo ?? '') + '"></td>' + celda('precio_contado', 'min_contado') + celda('precio_30', 'min_30') + celda('precio_60', 'min_60') + celda('precio_90', 'min_90') + celda('precio_120', 'min_120') +
            '<td><input class="tt-in" data-k="minimo" type="number" min="1" value="' + (p.minimo || 1) + '"></td></tr></table>' +
            (p.sugerido ? '<div class="muted" style="font-size:12.5px">Sugerido por Compras Tatamá (por caja, ' + E(p.sugerido.estado || '') + '): costo ' + $$(p.sugerido.costo_caja) + ' · contado ' + $$(p.sugerido.contado) + ' · 30 d ' + $$(p.sugerido.d30) + ' · 60 d ' + $$(p.sugerido.d60) + ' · 90 d ' + $$(p.sugerido.d90) + ' · 120 d ' + $$(p.sugerido.d120) + '</div>' : '') +
            (tp ? '<div class="aviso mal" style="margin-top:6px">⚖️ El precio de contado pasa del tope regulado (' + $$(tp.tope) + '). Revíselo antes de vender a instituciones.</div>' : '') +
            '<label class="muted" style="font-size:12.5px;display:block;margin-top:6px">Foto (URL 500×500)</label><input data-k="foto_url" value="' + E(p.foto_url || '') + '" placeholder="https://…">' +
            '<div class="tt-b"><input type="file" accept="image/jpeg,image/png,image/webp" data-subir style="max-width:260px"><small class="muted" style="align-self:center">o suba la foto aquí (máx. 2 MB)</small></div>' +
            '<label class="muted" style="font-size:12.5px;display:block;margin-top:6px">Descripción corta para el catálogo</label><textarea data-k="descripcion" maxlength="400">' + E(p.descripcion || '') + '</textarea>' +
            '<div class="tt-b"><button class="btn peq" data-gp>💾 Guardar precios</button><button class="btn sec peq" data-act>' + (p.activo ? '⏸️ Quitar del catálogo' : '▶️ Volver a mostrar') + '</button></div>' +
            '<div style="margin-top:8px"><b>Lotes que ve el portal (Famisalud 010)</b><br><small>' + ((p.lotes_010 || []).map(l => 'Lote ' + E(l.lote) + ' · vence ' + fd(l.vence) + ' · ' + l.hay + ' und').join('<br>') || 'Ninguno') + '</small></div>' +
            '<div style="margin-top:8px"><b>Movimientos de Tatamá (compras, remisiones, ventas)</b><br><small>' + ((p.movimientos || []).map(m => fh(m.fecha) + ' · ' + E(m.tipo) + ' ' + m.cant + ' · lote ' + E(m.lote) + ' · ' + E(m.ubic || '') + (m.a ? ' → ' + E(m.a) : '') + ' · ' + E(m.origen || '') + ' ' + E(m.ref || '')).join('<br>') || 'Sin movimientos todavía') + '</small></div>' +
            '</div>' : '') + '</div>';
      }).join('') : '<p class="muted">El portafolio está vacío. Agregue los productos comerciales que va a ofrecer (por código del 360).</p>');
    cu.querySelector('#ttAdd').onclick = async () => {
      const c = cu.querySelector('#ttNuevo').value.trim(); if (!c) return;
      const costo = prompt('Costo por unidad de venta de «' + c + '» (sin puntos):'); if (!costo) return;
      const sug = Math.ceil(+costo * 1.15 / 100) * 100, pr = prompt('Precio de contado (mínimo ' + $$(Math.ceil(+costo * 1.15)) + '):', sug); if (!pr) return;
      try { await rpc('tat_portafolio_set', { p: { codigo: c, costo: +costo, precio_contado: +pr } }); abiertoP = c; aviso('Agregado'); pPort(cu, card); } catch (e) { aviso(e.message, 6000); }
    };
    cu.querySelectorAll('.tt-p[data-cod]').forEach(box => {
      const c = box.dataset.cod, p = D.port.find(z => z.codigo === c);
      box.querySelector('[data-tgp]').onclick = () => { abiertoP = abiertoP === c ? '' : c; pPort(cu, card); };
      if (!box.querySelector('[data-gp]')) return;
      const val = k => { const i = box.querySelector('[data-k="' + k + '"]'); return i ? i.value.trim() : null; };
      box.querySelector('[data-gp]').onclick = async () => {
        const o = { codigo: c }; ['costo', 'precio_contado', 'precio_30', 'precio_60', 'precio_90', 'precio_120', 'minimo', 'foto_url', 'descripcion'].forEach(k => { o[k] = val(k); });
        try { await rpc('tat_portafolio_set', { p: o }); aviso('💾 Precios guardados'); pPort(cu, card); } catch (e) { aviso(e.message, 7000); }
      };
      box.querySelector('[data-act]').onclick = async () => { try { await rpc('tat_portafolio_set', { p: { codigo: c, activo: !p.activo } }); pPort(cu, card); } catch (e) { aviso(e.message); } };
      box.querySelector('[data-subir]').onchange = async ev => {
        const f = ev.target.files[0]; if (!f) return; if (f.size > 2 * 1024 * 1024) return aviso('Máximo 2 MB');
        const ruta = 'portafolio/' + c.replace(/[^\w-]/g, '_') + '-' + Date.now() + '.' + (f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg');
        const { error } = await sb.storage.from('tatama-fotos').upload(ruta, f, { contentType: f.type, upsert: true }); if (error) return aviso('No se subió: ' + error.message);
        const url = sb.storage.from('tatama-fotos').getPublicUrl(ruta).data.publicUrl;
        try { await rpc('tat_portafolio_set', { p: { codigo: c, foto_url: url } }); aviso('📷 Foto guardada'); pPort(cu, card); } catch (e) { aviso(e.message); }
      };
    });
  }

  /* ---------- Pedidos ---------- */
  function pPed(cu, card) {
    const EP = { APARTADO: ['🛒 Apartado', '#9a4b00', '#fff1e0'], FACTURADO: ['🧾 Facturado', '#0f6f5c', '#e0f5ec'], DESPACHADO: ['🚚 Despachado', '#fff', '#0f6f5c'], CANCELADO: ['❌ Cancelado', '#777', '#f1f1f1'] };
    cu.innerHTML = '<p class="muted" style="font-size:12.5px">Cada pedido aparta de una vez en Famisalud (010) y en los libros de Tatamá. Al facturar, esa salida queda como la venta de Tatamá; «Facturar» emite la factura electrónica con el prefijo <b>TAT</b> en Afacturar (o escriba un número si ya la hizo a mano). Cancelar devuelve las unidades.</p>' +
      (D.ped.length ? D.ped.map(p => { const e = EP[p.estado] || [p.estado, '#555', '#eee'], d = D.drog.find(z => z.id === p.drogueria_id) || {};
        return '<div class="tt-p ' + (p.estado === 'CANCELADO' ? 'RECHAZADA' : p.estado === 'APARTADO' ? 'FALTA' : 'CUMPLE') + '" data-pid="' + p.id + '"><div class="tt-top"><span><b>' + E(p.codigo) + '</b> · ' + E(d.nombre_drogueria || '') + ' <small class="muted">(' + E(d.municipio || '') + ', NIT ' + E(d.nit || '') + ') · ' + fh(p.creado) + ' · ' + (p.plazo ? p.plazo + ' días' : 'contado') + '</small></span><span class="tt-est" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span></div>' +
          '<div class="tt-det"><table><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th><th>Lotes</th></tr>' + (p.items || []).map(i => '<tr><td>' + E(i.nombre) + '</td><td>' + i.cant + '</td><td>' + $$(i.precio) + '</td><td>' + $$(i.subtotal) + '</td><td><small>' + (i.lotes || []).map(l => E(l.lote) + ' (' + fd(l.vence) + ') × ' + l.cant).join('<br>') + '</small></td></tr>').join('') + '<tr><td colspan="3"><b>Total</b></td><td><b>' + $$(p.total) + '</b></td><td></td></tr></table>' +
          (p.notas_cliente ? '<div>💬 ' + E(p.notas_cliente) + '</div>' : '') + (p.notas ? '<div class="muted" style="font-size:12.5px">' + E(p.notas) + '</div>' : '') +
          '<div class="tt-b">' + (p.estado === 'APARTADO' ? '<input data-fe placeholder="N.º a mano (vacío = electrónica TAT)" style="max-width:230px"><button class="btn peq" data-fac>🧾 Facturar</button><button class="btn sec peq" data-can>❌ Cancelar</button>' : '') +
          (p.estado === 'FACTURADO' ? '<input data-fe placeholder="N.º factura TAT" value="' + E(p.factura_electronica || '') + '" style="max-width:200px"><button class="btn sec peq" data-gfe>💾 Guardar factura</button><button class="btn peq" data-des>🚚 Despachado</button>' : '') +
          (d.celular ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(d.celular, 'Hola, ' + (d.nombre_drogueria || '') + '. Le escribimos de Distribuciones Tatamá sobre su pedido ' + p.codigo + ' por ' + $$(p.total) + '.') + '">📲 WhatsApp</a>' : '') + '</div></div></div>'; }).join('') : '<p class="muted">Todavía no hay pedidos.</p>');
    cu.querySelectorAll('[data-pid]').forEach(box => {
      const id = +box.dataset.pid, q = k => box.querySelector('[data-' + k + ']');
      // v362: sin número escrito = factura electrónica TAT con Afacturar (función «afacturar», tat_pedido); si la DIAN la acepta, la función marca el pedido.
      //       Con número escrito a mano = como antes (tat_pedido_facturar con ese número).
      if (q('fac')) q('fac').onclick = async () => {
        const man = (q('fe').value || '').trim();
        if (!confirm(man ? '¿Marcar este pedido como facturado con la factura ' + man + '?' : '¿Emitir la factura electrónica TAT ante la DIAN (Afacturar) y marcar el pedido como facturado?')) return;
        const bt = q('fac'); bt.disabled = true;
        try {
          if (man) { await rpc('tat_pedido_facturar', { p_id: id, p_factura: man }); aviso('🧾 Facturado'); }
          else {
            aviso('Enviando a la DIAN…', 8000);
            const { data, error } = await sb.functions.invoke('afacturar', { body: { tat_pedido: id, ambiente: 'produccion' } });
            const r = data || {}; if (!data && error) throw new Error(error.message || 'Sin respuesta');
            if (r.ok) { aviso('🧾 Factura ' + r.factura + ' aceptada por la DIAN' + (r.tat && r.tat.ok === false ? ' · ⚠️ ' + r.tat.error : ''), 9000); if (r.pdf) window.open(r.pdf, '_blank', 'noopener'); }
            else throw new Error(r.error || ((r.factura ? r.factura + ' ' : '') + (r.estado || 'ERROR') + ': ' + (r.descripcion || '') + ' ' + (r.errores || []).join(' · ')));
          }
          tarjeta();
        } catch (e) { aviso(e.message, 9000); bt.disabled = false; }
      };
      if (q('can')) q('can').onclick = async () => { const m = prompt('Motivo de la cancelación:'); if (!m) return; try { await rpc('tat_pedido_cancelar', { p_id: id, p_motivo: m }); aviso('Cancelado: las unidades volvieron a Famisalud'); tarjeta(); } catch (e) { aviso(e.message); } };
      if (q('gfe')) q('gfe').onclick = async () => { try { await rpc('tat_pedido_nota', { p_id: id, p_estado: null, p_notas: null, p_factura: q('fe').value }); aviso('💾 Guardado'); tarjeta(); } catch (e) { aviso(e.message); } };
      if (q('des')) q('des').onclick = async () => { try { await rpc('tat_pedido_nota', { p_id: id, p_estado: 'DESPACHADO', p_notas: null, p_factura: q('fe') ? q('fe').value : null }); aviso('🚚 Despachado'); tarjeta(); } catch (e) { aviso(e.message); } };
    });
  }

  /* ---------- Vigilante ---------- */
  async function pVig(cu) {
    cu.innerHTML = '<p class="muted">Revisando cantidades…</p>';
    try {
      const r = await rpc('tat_vigilante', { p_avisar: false });
      cu.innerHTML = '<p class="muted" style="font-size:12.5px">Compara lo que muestra el portal con la existencia física de Famisalud (010) y con los libros de Tatamá, revisa pedidos descuadrados, ventas sin existencia de productos del portafolio y precios por debajo del mínimo. Revisado ' + fh(r.revisado) + '.</p>' +
        (r.ok ? '<div class="aviso ok">✅ Todo cuadra.</div>' : '<div class="aviso mal">⚠️ ' + r.hallazgos.length + ' cosa(s) por revisar</div><table>' + r.hallazgos.map(h => '<tr><td><b>' + E(h.tipo) + '</b></td><td>' + E(Object.entries(h).filter(([k]) => k !== 'tipo').map(([k, v]) => k + ': ' + v).join(' · ')) + '</td></tr>').join('') + '</table>');
    } catch (e) { cu.innerHTML = '<div class="aviso mal">' + E(e.message) + '</div>'; }
  }

  async function tarjeta() {
    if (!ger()) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('tatGer'); if (!card) { card = document.createElement('div'); card.id = 'tatGer'; card.className = 'card'; sec.appendChild(card); }
    if (!D) card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏪 Droguerías Tatamá</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    try { await cargar(); pinta(card); } catch (e) { card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏪 Droguerías Tatamá</h3><p class="muted">' + E(e.message) + '</p>'; }
  }
  window.tatPortalTarjeta = tarjeta;

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__tat) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { tarjeta(); } catch (e) {} return r; }; window.cargarMi.__tat = 1; clearInterval(espera); }
  }, 300);
})();
