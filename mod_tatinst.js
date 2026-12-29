/* AMI SALUD 360 Nube · INSTITUCIONES TATAMÁ (portal institucional) (v400, 29 dic 2026)
   - Gerencia: tarjeta «🏥 Instituciones Tatamá» en Mi espacio.
   - Pestañas: Instituciones (documentos con URL firmada, aprobar documento por documento, estado, plazo, cupo, clave nueva),
     Pedidos (apartados del stock compartido; aprobar → alistar → facturar → despachar, pagado, cancelar), Stock compartido (009 + 013 institucional,
     apartados, precio aprobado, ocultar/mínimo), Documentos de Tatamá (los que descargan las instituciones), Vigilante.
   - Los PRECIOS no se cambian aquí: salen de «Procesar producto» (tatama_precios, línea INSTITUCIONAL).
   - Base: tat_inst_* (RLS: solo GERENCIA); RPC tat_inst_*. Página pública: tatama_inst.html. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const aviso = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const fd = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const URL_P = 'https://gerenciaamisalud-source.github.io/ami360/tatama_inst.html';
  const TIPO = { IPS: 'IPS', ESE: 'ESE', HOSPITAL: 'Hospital', CLINICA: 'Clínica', EPS: 'EPS', OPERADOR: 'Operador', FUERZA_PUBLICA: 'Fuerza Pública', OTRA: 'Otra' };
  const DOC = { RUT: 'RUT', CAMARA: 'Cámara de Comercio / acto de creación', CEDULA: 'Cédula rep. legal', HABILITACION: 'Habilitación REPS / autorización', SANITARIA: 'Concepto sanitario', DT: 'Director técnico', FRE: 'Resolución FRE (control especial)', OTRO: 'Otro' };
  const OBLIG = ['RUT', 'CAMARA', 'CEDULA', 'HABILITACION', 'SANITARIA', 'DT'];
  const EST = { 'EN REVISIÓN': ['🕒 En revisión', '#2d3277', '#eceefe'], 'FALTA ALGO': ['⚠️ Falta algo', '#9a4b00', '#fff1e0'], APROBADA: ['🟢 Aprobada', '#fff', '#0f6f5c'], RECHAZADA: ['❌ Rechazada', '#777', '#f1f1f1'], SUSPENDIDA: ['⏸️ Suspendida', '#b3261e', '#fde7e6'] };
  const DEST = { APROBADO: '✅', OBSERVADO: '⚠️', RECHAZADO: '❌', PENDIENTE: '🕒' };
  const PEST = { APARTADO: '🕒 Apartado', APROBADO: '✅ Aprobado', ALISTADO: '📦 Alistado', FACTURADO: '🧾 Facturado', DESPACHADO: '🚚 Despachado', CANCELADO: '❌ Cancelado' };
  const SIG = { APARTADO: 'APROBADO', APROBADO: 'ALISTADO', ALISTADO: 'FACTURADO', FACTURADO: 'DESPACHADO' };
  let D = null, tab = 'ins', abierto = 0, abiertoP = 0;
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const wa = (cel, txt) => 'https://wa.me/57' + String(cel || '').replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(txt);

  function css() {
    if (document.getElementById('tiCss')) return;
    const s = document.createElement('style'); s.id = 'tiCss';
    s.textContent = '#tiGer .ti-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#tiGer .ti-tabs button{border:1px solid #cfe1dc;background:#fff;border-radius:10px;padding:6px 10px;cursor:pointer;font:inherit;font-size:13.5px}#tiGer .ti-tabs button.on{background:#0B4A43;color:#fff;border-color:#0B4A43}' +
      '#tiGer .ti-sw{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}#tiGer .ti-sw label{display:flex;gap:6px;align-items:center;border:1px solid #e3ebe8;border-radius:12px;padding:6px 10px;font-size:13.5px;cursor:pointer}#tiGer .ti-sw input{width:18px;height:18px}' +
      '#tiGer .ti-p{border:1px solid #e3ebe8;border-left:6px solid #2d3277;border-radius:12px;padding:10px 12px;margin-top:8px;background:#fff}#tiGer .ti-p.APROBADA{border-left-color:#0f6f5c}#tiGer .ti-p.FALTA{border-left-color:#e0620c}#tiGer .ti-p.RECHAZADA,#tiGer .ti-p.SUSPENDIDA{border-left-color:#bbb;opacity:.85}' +
      '#tiGer .ti-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;cursor:pointer}#tiGer .ti-est{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}' +
      '#tiGer .ti-det{margin-top:8px;font-size:14px;border-top:1px dashed #dfe5ee;padding-top:8px}#tiGer .ti-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center}#tiGer textarea{width:100%;min-height:50px;font:inherit;font-size:14px;border-radius:10px;border:1px solid #cfd8d4;padding:8px}' +
      '#tiGer .ti-doc{border:1px solid #eef2f1;border-radius:10px;padding:8px;margin:6px 0;background:#fbfdfc;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}#tiGer table{width:100%;border-collapse:collapse;font-size:13px}#tiGer td,#tiGer th{padding:5px 6px;border-bottom:1px solid #eef2f1;text-align:left;vertical-align:top}' +
      '#tiGer .ti-in{width:110px;padding:5px 6px;border-radius:8px;border:1px solid #cfd8d4;font:inherit;font-size:13px}#tiGer .clave{font-size:22px;font-weight:800;letter-spacing:1px;background:#f3f7f6;border-radius:10px;padding:8px 12px;display:inline-block}';
    document.head.appendChild(s);
  }

  function pinta(card) {
    const n = k => D.instituciones.filter(x => x.estado === k).length, pa = D.pedidos.filter(p => ['APARTADO', 'APROBADO', 'ALISTADO'].includes(p.estado)).length;
    card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏥 Instituciones Tatamá</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0">Portal institucional: <a href="' + URL_P + '" target="_blank" rel="noopener">' + URL_P.replace('https://', '') + '</a>. ' +
      'Stock compartido: <b>Depósito 009 + Tatamá 013 línea institucional</b> (se venda por donde se venda, sale del mismo; FEFO por lote). Solo aparecen productos con precio Tatamá institucional aprobado en «Procesar producto».</p>' +
      '<div class="ti-sw"><label><input type="checkbox" id="tiPed"' + (D.config.pedidos_activos ? ' checked' : '') + '> <b>Pedidos en línea ' + (D.config.pedidos_activos ? 'ENCENDIDOS' : 'APAGADOS') + '</b></label>' +
      '<label><input type="checkbox" id="tiReg"' + (D.config.registro_abierto ? ' checked' : '') + '> Registro abierto</label>' +
      '<label>Pedido mínimo $ <input class="ti-in" id="tiMin" type="number" value="' + (+D.config.pedido_minimo || 0) + '"></label></div>' +
      '<div style="font-size:13.5px">' + D.instituciones.length + ' instituciones · ' + Object.keys(EST).map(k => EST[k][0] + ' ' + n(k)).join(' · ') + ' · 🛒 ' + pa + ' pedido(s) abiertos · 💊 ' + D.stock.filter(s => s.precio && s.precio.estado === 'APROBADO').length + ' producto(s) con precio</div>' +
      '<div class="ti-tabs">' + [['ins', '📋 Instituciones'], ['ped', '🛒 Pedidos (' + pa + ')'], ['stk', '📦 Stock compartido'], ['doc', '📄 Documentos de Tatamá'], ['vig', '👀 Vigilante']].map(t => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '<button id="tiRec">🔄</button></div>' +
      '<div id="tiCuerpo"></div>';
    card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pinta(card); });
    card.querySelector('#tiRec').onclick = () => tarjeta();
    const cfg = async p => { try { await rpc('tat_inst_config_set', { p }); aviso('💾 Guardado'); tarjeta(); } catch (e) { aviso(e.message); } };
    card.querySelector('#tiPed').onchange = e => cfg({ pedidos_activos: e.target.checked });
    card.querySelector('#tiReg').onchange = e => cfg({ registro_abierto: e.target.checked });
    card.querySelector('#tiMin').onchange = e => cfg({ pedido_minimo: e.target.value || 0 });
    const cu = card.querySelector('#tiCuerpo');
    ({ ins: pIns, ped: pPed, stk: pStk, doc: pDoc, vig: pVig })[tab](cu);
  }

  /* ---------- Instituciones ---------- */
  function pIns(cu) {
    if (!D.instituciones.length) { cu.innerHTML = '<p class="muted">Todavía no hay instituciones registradas. Comparta el enlace del portal.</p>'; return; }
    cu.innerHTML = D.instituciones.map(i => {
      const e = EST[i.estado] || [i.estado, '#333', '#eee'], M = Object.fromEntries((i.documentos || []).map(d => [d.tipo, d]));
      const okDocs = OBLIG.filter(t => M[t] && M[t].estado === 'APROBADO').length;
      return '<div class="ti-p ' + (i.estado === 'FALTA ALGO' ? 'FALTA' : i.estado) + '"><div class="ti-top" data-ab="' + i.id + '"><span><b>' + E(i.razon_social) + '</b> · ' + E(TIPO[i.tipo] || i.tipo) + ' · NIT ' + E(i.nit) + ' · ' + E(i.municipio) + '<br><small class="muted">' + E(i.codigo) + ' · ' + fh(i.creado) + ' · documentos obligatorios aprobados ' + okDocs + '/6' + (i.fre_ok ? ' · FRE ✅' : '') + ' · ' + (i.plazo ? i.plazo + ' días' : 'contado') + (i.cupo != null ? ' · cupo ' + $$(i.cupo) : '') + (+i.deuda ? ' · debe ' + $$(i.deuda) : '') + '</small></span><span class="ti-est" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span></div>' +
        (abierto === i.id ? '<div class="ti-det">' +
          '<div><b>Rep. legal:</b> ' + E(i.rep_nombre) + ' (CC ' + E(i.rep_cedula) + ') · <b>DT:</b> ' + E(i.dt_nombre) + ' · ' + E(i.dt_profesion || '') + ' · TP ' + E(i.dt_tarjeta) + (i.cod_habilitacion ? ' · <b>REPS</b> ' + E(i.cod_habilitacion) : '') + '</div>' +
          '<div><b>Contacto:</b> ' + E(i.contacto_nombre || '') + ' · ' + E(i.celular) + ' · ' + E(i.correo) + ' · ' + E(i.direccion) + ', ' + E(i.municipio) + ' (' + E(i.departamento) + ')</div>' +
          Object.keys(DOC).map(t => { const d = M[t]; return '<div class="ti-doc"><span>' + (d ? DEST[d.estado] : (OBLIG.includes(t) ? '⛔' : '—')) + ' <b>' + DOC[t] + '</b>' + (d ? ' <small class="muted">' + fh(d.creado) + (d.obs ? ' · ' + E(d.obs) : '') + (d.vence ? ' · vence ' + fd(d.vence) : '') + '</small>' : ' <small class="muted">' + (OBLIG.includes(t) ? 'falta' : 'no enviado') + '</small>') + '</span>' +
            (d ? '<span><button class="btn sec peq" data-ver="' + E(d.path) + '">👁 Ver</button> <button class="btn peq" data-dok="' + d.id + '">✓ Aprobar</button> <button class="btn sec peq" data-dobs="' + d.id + '">⚠️ Observar</button></span>' : '') + '</div>'; }).join('') +
          '<div class="ti-b"><label>Plazo <select class="ti-in" id="tiPl">' + [0, 30, 60, 90, 120].map(p => '<option value="' + p + '"' + (i.plazo === p ? ' selected' : '') + '>' + (p ? p + ' días' : 'Contado') + '</option>').join('') + '</select></label>' +
          '<label>Cupo $ <input class="ti-in" id="tiCu" type="number" placeholder="sin tope" value="' + (i.cupo == null ? '' : i.cupo) + '"></label><button class="btn sec peq" id="tiGPl">💾 Guardar plazo y cupo</button></div>' +
          '<textarea id="tiNo" placeholder="Nota para la institución (la ve si queda «Falta algo» o «Suspendida»)">' + E(i.notas || '') + '</textarea>' +
          '<div class="ti-b"><button class="btn peq" data-est="APROBADA">🟢 Aprobar institución</button><button class="btn sec peq" data-est="FALTA ALGO">⚠️ Pedir corrección</button><button class="btn sec peq" data-est="SUSPENDIDA">⏸️ Suspender</button><button class="btn sec peq" data-est="RECHAZADA">❌ Rechazar</button><button class="btn sec peq" id="tiClave">🔑 Clave nueva</button></div><div id="tiClaveV"></div>' +
          '</div>' : '') + '</div>';
    }).join('');
    cu.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { abierto = abierto === +b.dataset.ab ? 0 : +b.dataset.ab; pIns(cu); });
    const i = D.instituciones.find(x => x.id === abierto); if (!i) return;
    cu.querySelectorAll('[data-ver]').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); const { data, error } = await sb.storage.from('tatama-inst-docs').createSignedUrl(b.dataset.ver, 600); if (error || !data) { w && w.close(); return aviso('No se pudo abrir: ' + ((error && error.message) || '')); } if (w) w.location = data.signedUrl; else location.href = data.signedUrl; });
    cu.querySelectorAll('[data-dok]').forEach(b => b.onclick = async () => { const v = prompt('Fecha de vencimiento del documento (AAAA-MM-DD), si tiene. Déjelo vacío si no vence:', ''); if (v === null) return; try { await rpc('tat_inst_doc_revisar', { p_doc: +b.dataset.dok, p_estado: 'APROBADO', p_obs: null, p_vence: v || null }); tarjeta(); } catch (e) { aviso(e.message); } });
    cu.querySelectorAll('[data-dobs]').forEach(b => b.onclick = async () => { const o = prompt('¿Qué hay que corregir? (lo ve la institución)'); if (!o) return; try { await rpc('tat_inst_doc_revisar', { p_doc: +b.dataset.dobs, p_estado: 'OBSERVADO', p_obs: o }); tarjeta(); } catch (e) { aviso(e.message); } });
    cu.querySelector('#tiGPl').onclick = async () => { try { await rpc('tat_inst_set', { p_id: i.id, p: { plazo: cu.querySelector('#tiPl').value, cupo: cu.querySelector('#tiCu').value } }); aviso('💾 Guardado'); tarjeta(); } catch (e) { aviso(e.message); } };
    cu.querySelectorAll('[data-est]').forEach(b => b.onclick = async () => {
      const est = b.dataset.est, p = { estado: est, notas: cu.querySelector('#tiNo').value };
      try { await rpc('tat_inst_set', { p_id: i.id, p }); }
      catch (e) { if (est === 'APROBADA' && /Faltan documentos/.test(e.message) && confirm(e.message + '\n\n¿Aprobar de todas maneras?')) { try { await rpc('tat_inst_set', { p_id: i.id, p: Object.assign(p, { forzar: true }) }); } catch (x) { return aviso(x.message, 7000); } } else return aviso(e.message, 7000); }
      aviso('Listo: ' + est);
      const txt = est === 'APROBADA' ? 'Hola, le saludamos de Tatamá Institucional. ' + i.razon_social + ' quedó APROBADA. Ya puede ingresar con su NIT y su clave en ' + URL_P + ' para ver precios y hacer pedidos.' :
        est === 'FALTA ALGO' ? 'Hola, le saludamos de Tatamá Institucional. Para aprobar a ' + i.razon_social + ' nos falta: ' + (p.notas || 'revisar los documentos') + '. Puede subirlos ingresando con su NIT y su clave en ' + URL_P + ' (Mis documentos).' : '';
      if (txt) window.open(wa(i.celular, txt), '_blank', 'noopener');
      tarjeta();
    });
    cu.querySelector('#tiClave').onclick = async () => {
      if (!confirm('¿Generar una clave nueva para ' + i.razon_social + '? La anterior deja de servir.')) return;
      try { const r = await rpc('tat_inst_clave_reset', { p_id: i.id });
        cu.querySelector('#tiClaveV').innerHTML = '<p>Clave nueva (se muestra solo esta vez): <span class="clave">' + E(r.clave) + '</span> <a class="btn peq" target="_blank" rel="noopener" href="' + wa(r.celular, 'Hola, le saludamos de Tatamá Institucional. Su nueva clave de acceso al portal es ' + r.clave + ' (NIT ' + r.nit + '). Ingrese en ' + URL_P) + '">💬 Enviar por WhatsApp</a></p>';
      } catch (e) { aviso(e.message); }
    };
  }

  /* ---------- Pedidos ---------- */
  function pPed(cu) {
    if (!D.pedidos.length) { cu.innerHTML = '<p class="muted">Todavía no hay pedidos institucionales.</p>'; return; }
    cu.innerHTML = '<p class="muted" style="font-size:12.5px">Al llegar, el pedido ya quedó <b>apartado</b> (descontado) del stock compartido, con lote y bodega. Facturar y despachar NO vuelve a descontar: haga la factura TAT y anote el número aquí. Cancelar devuelve las unidades al lote y bodega de donde salieron.</p>' +
      D.pedidos.map(p => '<div class="ti-p ' + (p.estado === 'CANCELADO' ? 'RECHAZADA' : p.estado === 'DESPACHADO' ? 'APROBADA' : '') + '"><div class="ti-top" data-abp="' + p.id + '"><span><b>' + E(p.codigo) + '</b> · ' + E(p.institucion) + ' (' + E(p.municipio) + ') · <b>' + $$(p.total) + '</b> · ' + (p.plazo ? p.plazo + ' días' : 'contado') + (p.pagado ? ' · 💵 pagado' : '') + (p.prueba ? ' · PRUEBA' : '') + '<br><small class="muted">' + fh(p.creado) + (p.factura ? ' · factura ' + E(p.factura) : '') + (p.guia ? ' · guía ' + E(p.guia) : '') + '</small></span><span class="ti-est" style="background:#eef5f3">' + (PEST[p.estado] || p.estado) + '</span></div>' +
        (abiertoP === p.id ? '<div class="ti-det"><table><tr><th>Producto</th><th>Cant.</th><th>Lotes (bodega)</th><th>Valor</th></tr>' + (p.items || []).map(it => '<tr><td>' + E(it.nombre) + (it.control_especial ? ' <b style="color:#b3261e">CE</b>' : '') + '<br><small class="muted">CUM ' + E(it.cum || '') + ' · INVIMA ' + E(it.invima || '') + '</small></td><td>' + it.cant + (it.factor > 1 ? ' (' + it.unidades + ' u.)' : '') + '</td><td>' + (it.lotes || []).map(l => E(l.lote) + ' · ' + l.cant + ' · ' + (l.ubic === '009' ? 'Depósito 009' : 'Tatamá 013') + ' · vence ' + fd(l.vence)).join('<br>') + '</td><td>' + $$(it.subtotal) + '</td></tr>').join('') + '</table>' +
          (p.notas_cliente ? '<p><b>Notas de la institución:</b> ' + E(p.notas_cliente) + '</p>' : '') + (p.notas ? '<p class="muted">' + E(p.notas) + '</p>' : '') +
          (p.estado !== 'CANCELADO' ? '<div class="ti-b"><label>Factura TAT <input class="ti-in" id="tiFa" value="' + E(p.factura || '') + '"></label><label>Guía <input class="ti-in" id="tiGu" value="' + E(p.guia || '') + '"></label><label><input type="checkbox" id="tiPa"' + (p.pagado ? ' checked' : '') + '> Pagado</label><button class="btn sec peq" id="tiGP">💾 Guardar</button>' +
            (SIG[p.estado] ? '<button class="btn peq" id="tiSig">➡️ Pasar a ' + PEST[SIG[p.estado]] + '</button>' : '') +
            (['APARTADO', 'APROBADO', 'ALISTADO'].includes(p.estado) ? '<button class="btn sec peq" id="tiCan">❌ Cancelar</button>' : '') +
            '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(p.celular, 'Hola, le saludamos de Tatamá Institucional. Su pedido ' + p.codigo + ' está: ' + (PEST[p.estado] || p.estado).replace(/^\S+\s/, '') + (p.factura ? ' · factura ' + p.factura : '') + (p.guia ? ' · guía ' + p.guia : '') + '.') + '">💬 Avisar</a></div>' : '') +
          '</div>' : '') + '</div>').join('');
    cu.querySelectorAll('[data-abp]').forEach(b => b.onclick = () => { abiertoP = abiertoP === +b.dataset.abp ? 0 : +b.dataset.abp; pPed(cu); });
    const p = D.pedidos.find(x => x.id === abiertoP); if (!p || p.estado === 'CANCELADO') return;
    const datos = () => ({ factura: cu.querySelector('#tiFa').value, guia: cu.querySelector('#tiGu').value, pagado: cu.querySelector('#tiPa').checked });
    cu.querySelector('#tiGP').onclick = async () => { try { await rpc('tat_inst_pedido_estado', { p_id: p.id, p: datos() }); aviso('💾 Guardado'); tarjeta(); } catch (e) { aviso(e.message, 7000); } };
    if (cu.querySelector('#tiSig')) cu.querySelector('#tiSig').onclick = async () => { try { await rpc('tat_inst_pedido_estado', { p_id: p.id, p: Object.assign(datos(), { estado: SIG[p.estado] }) }); aviso('Listo'); tarjeta(); } catch (e) { aviso(e.message, 7000); } };
    if (cu.querySelector('#tiCan')) cu.querySelector('#tiCan').onclick = async () => { const m = prompt('Motivo de la cancelación:'); if (!m) return; try { await rpc('tat_inst_pedido_cancelar', { p_id: p.id, p_motivo: m }); aviso('Cancelado: las unidades volvieron a su lote y bodega'); tarjeta(); } catch (e) { aviso(e.message, 7000); } };
  }

  /* ---------- Stock compartido ---------- */
  function pStk(cu) {
    const L = D.stock;
    cu.innerHTML = '<p class="muted" style="font-size:12.5px"><b>Disponible institucional = Depósito 009 (vendible, ya sin apartados de ML/página) + Tatamá 013 línea institucional sin remitir.</b> Sale primero el lote que vence primero; si vencen igual, sale primero el 009. Lo que se venda o dispense en el depósito baja de una vez lo que ve el portal. Unidades = unidad de inventario del 360; «por presentación» según la lista de precios aprobada.</p>' +
      (L.length ? '<div style="overflow:auto"><table><tr><th>Producto</th><th>009</th><th>013 inst.</th><th>Disponible</th><th>Apartado</th><th>Precio contado / 30 / 60 / 90 / 120</th><th>Portal</th></tr>' + L.map(s => { const pr = s.precio || {}, aj = s.ajuste || {}; return '<tr><td><b>' + E(s.nombre) + '</b><br><small class="muted">' + E(s.codigo) + (s.factor > 1 ? ' · ' + s.factor + ' u. por presentación' : '') + '</small><br><small class="muted">' + (s.lotes || []).map(l => E(l.lote) + ' (' + l.ubic + ', ' + l.hay + ', ' + fd(l.vence) + ')').join(' · ') + '</small></td><td>' + s.en_009 + '</td><td>' + s.en_013 + '</td><td><b>' + Math.floor(s.disponible / (s.factor || 1)) + '</b></td><td>' + s.apartado + '</td><td>' + (pr.contado ? [pr.contado, pr.d30, pr.d60, pr.d90, pr.d120].map(v => v ? $$(v) : '—').join(' / ') + (pr.estado !== 'APROBADO' ? '<br><b style="color:#b3261e">' + E(pr.estado || 'sin aprobar') + '</b>' : '') + (pr.regulado ? '<br><small>tope regulado ' + $$(pr.regulado) + '</small>' : '') : '<small class="muted">sin precio</small>') + '</td>' +
        '<td><label style="font-size:12px"><input type="checkbox" data-act="' + E(s.codigo) + '"' + (aj.activo === false ? '' : ' checked') + '> visible</label><br><label style="font-size:12px">mín. <input class="ti-in" style="width:56px" type="number" min="1" data-min="' + E(s.codigo) + '" value="' + (aj.minimo || 1) + '"></label></td></tr>'; }).join('') + '</table></div>' : '<p class="muted">Todavía no hay productos con lista de precios Tatamá institucional. Se crean al «Procesar producto» en la recepción.</p>');
    cu.querySelectorAll('[data-act]').forEach(b => b.onchange = async () => { try { await rpc('tat_inst_prod_set', { p_codigo: b.dataset.act, p: { activo: b.checked } }); aviso('💾 Guardado'); } catch (e) { aviso(e.message); } });
    cu.querySelectorAll('[data-min]').forEach(b => b.onchange = async () => { try { await rpc('tat_inst_prod_set', { p_codigo: b.dataset.min, p: { minimo: b.value } }); aviso('💾 Guardado'); } catch (e) { aviso(e.message); } });
  }

  /* ---------- Documentos de Tatamá ---------- */
  function pDoc(cu) {
    const L = D.docs_tatama, u = p => sb.storage.from('tatama-inst-pub').getPublicUrl(p).data.publicUrl;
    const SUG = ['Autorización de funcionamiento / acta de visita de la Secretaría de Salud de Risaralda', 'Certificado de existencia y representación legal (Cámara de Comercio)', 'RUT de AMI SALUD I.P.S. S.A.S.', 'Inscripción ante el FRE / UAE-FNE (control especial)', 'Certificación bancaria', 'Concepto sanitario de la bodega Tatamá', 'Contrato y tarjeta profesional del director técnico'];
    cu.innerHTML = '<p class="muted" style="font-size:12.5px">Lo que suba aquí lo descargan solo las instituciones aprobadas (pestaña «Documentos de Tatamá» del portal). Los documentos de producto (ficha técnica, registro INVIMA, certificado de análisis) se ven junto al producto. No suba nada con datos personales de pacientes.</p>' +
      '<div class="ti-b"><input id="tdTit" list="tdSug" placeholder="Título del documento" style="flex:1;min-width:240px;padding:8px;border-radius:8px;border:1px solid #cfd8d4"><datalist id="tdSug">' + SUG.map(s => '<option value="' + E(s) + '">').join('') + '</datalist>' +
      '<select id="tdCod" class="ti-in" style="width:220px"><option value="">De la empresa</option>' + D.stock.map(s => '<option value="' + E(s.codigo) + '">Producto: ' + E((s.nombre || s.codigo).slice(0, 40)) + '</option>').join('') + '</select>' +
      '<label>Vence <input id="tdVe" type="date" class="ti-in" style="width:150px"></label><input id="tdFi" type="file" accept="application/pdf,image/jpeg,image/png"><button class="btn peq" id="tdSub">⬆️ Subir</button></div>' +
      (L.length ? '<table><tr><th>Documento</th><th>De</th><th>Vence</th><th>Visible</th></tr>' + L.map(d => '<tr><td><a target="_blank" rel="noopener" href="' + u(d.path) + '">' + E(d.titulo) + '</a></td><td>' + (d.codigo ? E(((D.stock.find(s => s.codigo === d.codigo) || {}).nombre) || d.codigo) : 'Empresa') + '</td><td>' + fd(d.vence) + '</td><td><input type="checkbox" data-vis="' + d.id + '"' + (d.visible ? ' checked' : '') + '></td></tr>').join('') + '</table>' : '<div class="aviso">Aún no hay documentos de Tatamá cargados. Suba los de la lista sugerida.</div>');
    cu.querySelector('#tdSub').onclick = async () => {
      const f = cu.querySelector('#tdFi').files[0], t = cu.querySelector('#tdTit').value.trim();
      if (!t) return aviso('Escriba el título'); if (!f) return aviso('Escoja el archivo');
      const ext = f.type === 'application/pdf' ? 'pdf' : f.type === 'image/png' ? 'png' : 'jpg', ruta = 'docs/' + crypto.randomUUID() + '.' + ext;
      try { const { error } = await sb.storage.from('tatama-inst-pub').upload(ruta, f, { contentType: f.type, upsert: false }); if (error) throw error;
        await rpc('tat_inst_doc_tatama_set', { p: { titulo: t, codigo: cu.querySelector('#tdCod').value, vence: cu.querySelector('#tdVe').value, path: ruta } }); aviso('📄 Documento publicado para las instituciones'); tarjeta();
      } catch (e) { aviso('No se subió: ' + e.message, 7000); }
    };
    cu.querySelectorAll('[data-vis]').forEach(b => b.onchange = async () => { try { await rpc('tat_inst_doc_tatama_set', { p: { id: +b.dataset.vis, visible: b.checked } }); aviso('💾 Guardado'); } catch (e) { aviso(e.message); } });
  }

  /* ---------- Vigilante ---------- */
  async function pVig(cu) {
    cu.innerHTML = '<p class="muted">Revisando…</p>';
    try {
      const r = await rpc('tat_inst_vigilante', { p_avisar: false });
      cu.innerHTML = '<p class="muted" style="font-size:12.5px">Revisa existencias negativas en 009/013, pedidos cuyo apartado no cuadra con el kardex, precios por encima del tope regulado y documentos de instituciones por vencer (15 días). Revisado ' + fh(r.revisado) + '.</p>' +
        (r.ok ? '<div class="aviso ok">✅ Todo cuadra.</div>' : '<div class="aviso mal">⚠️ ' + r.hallazgos.length + ' cosa(s) por revisar</div><table>' + r.hallazgos.map(h => '<tr><td><b>' + E(h.tipo) + '</b></td><td>' + E(Object.entries(h).filter(([k]) => k !== 'tipo').map(([k, v]) => k + ': ' + v).join(' · ')) + '</td></tr>').join('') + '</table>');
    } catch (e) { cu.innerHTML = '<div class="aviso mal">' + E(e.message) + '</div>'; }
  }

  async function tarjeta() {
    if (!ger()) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('tiGer'); if (!card) { card = document.createElement('div'); card.id = 'tiGer'; card.className = 'card'; sec.appendChild(card); }
    if (!D) card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏥 Instituciones Tatamá</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    try { D = await rpc('tat_inst_ger'); pinta(card); } catch (e) { card.innerHTML = '<h3 style="margin:0;color:#0B4A43">🏥 Instituciones Tatamá</h3><p class="muted">' + E(e.message) + '</p>'; }
  }
  window.tatInstTarjeta = tarjeta;

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__tati) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { tarjeta(); } catch (e) {} return r; }; window.cargarMi.__tati = 1; clearInterval(espera); }
  }, 300);
})();
