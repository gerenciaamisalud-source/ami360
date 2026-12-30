/* AMI SALUD 360 Nube · PANEL DE PRECIOS EN LA RECEPCIÓN TATAMÁ · SOLO GERENCIA (v369 · 29 dic 2026; v386 reglas nuevas; v392 existencias, verificación, Dr. Juan Pablo y «Procesar producto»)
   v386 (órdenes de Edwin 29 dic 2026): Tatamá institucional 20/23/25/27/30 % sobre costo; Tatamá comercial y portal = el drogista gana 40/38/36/34/32 % del PVP
   (PVP = particular de la 010, nunca más que el PMV; piso costo × 1,30); bodega 011 = EPS (un precio por EPS según su plazo, o negociado), sin particular/TTP/convenio;
   ningún canal pasa del precio máximo regulado (PMV por presentación, hacia abajo a la centena). Porcentajes en precios_margen_min y precios_eps_plazos.
   En cada línea (plegable, cerrado por defecto): costo por presentación y por unidad mínima; Tatamá institucional y comercial por plazo; portal de droguerías;
   particular / TTP / convenio del depósito (009) y de Famisalud (010); página y Mercado Libre (editables: van a la cola y los sube precios-sync);
   márgenes en color, referencia de mercado de Mercado Libre (mín / mediana / máx) con semáforo y tope regulado.
   «¿Subir también este inventario a Mercado Libre y a la página?» por producto. Estado de cada envío: ⏳ Subiendo / ✅ Subido / ⚠️ Novedad (+ «Resuelto»).
   «💲 Precios revisados» por línea: sin eso, sin novedades resueltas y sin verificación física no se confirma el ingreso (candado también en la base).
   Nadie distinto de gerencia lo ve; el acta y la firma de la regente no llevan precios.
   Base: rpc tatama_panel_precios, tatama_panel_guardar, tatama_linea_precios_ok, tatama_linea_online, tatama_cola_compra, precios_cola_resolver;
   Edge Function precios-sync (referencia de mercado y sincronización). Aquí no hay datos ni claves. */
(function () {
  if (window.TatPanel) return;
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $p = v => v == null || v === '' || isNaN(v) ? '—' : '$' + Math.round(Number(v)).toLocaleString('es-CO');
  const num = v => { const x = Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return x > 0 ? x : null; };
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const PL = [['contado', 'Contado', 15], ['d30', '30 d', 17], ['d60', '60 d', 19], ['d90', '90 d', 21], ['d120', '120 d', 23]];
  const MIN = { p1: 25, p2: 15, p3: 15, web: 25, ml: 35, com_piso: 30, eps_alerta: 15 }; /* margen mínimo por canal (%): se reemplaza con la tabla precios_margen_min */
  const DROG = { contado: 40, d30: 38, d60: 36, d90: 34, d120: 32 }; /* v386: % que gana el drogista sobre el PVP (canales drog_* de precios_margen_min) */
  const usaMargenes = m => { if (!m) return; PL.forEach(x => { if (m[x[0]] != null) x[2] = Number(m[x[0]]); if (m['drog_' + x[0]] != null) DROG[x[0]] = Number(m['drog_' + x[0]]); }); Object.keys(MIN).forEach(k => { if (m[k] != null) MIN[k] = Number(m[k]); }); };
  const EPSC = {}; /* v386: datos de EPS por producto (rpc eps_panel) */
  const ICO = { PENDIENTE: '⏳ Subiendo', APLICADO: '✅ Subido', ERROR: '⚠️ Novedad' };
  const CAN = { PAGINA: 'Precio página', ML: 'Precio Mercado Libre', ML_STOCK: 'Existencia Mercado Libre', PAGINA_STOCK: 'Existencia página' };
  const st = document.createElement('style');
  st.textContent = '.tpP{margin-top:8px;border:1px solid #d6e0ea;border-radius:12px;background:#f7f9fc}.tpHd{padding:7px 10px;font-weight:700;color:#24415e;font-size:13px}.tpIn{padding:0 10px 10px}' +
    '.tpP table{width:100%;border-collapse:collapse;margin-top:6px;background:#fff;border-radius:8px;overflow:hidden}.tpP td,.tpP th{border-bottom:1px solid #edf1f5;padding:4px 5px;font-size:12px;text-align:right;vertical-align:top;text-transform:none}.tpP th{background:#eef3f8;color:#3c5a75;font-weight:700}.tpP th:first-child,.tpP td:first-child{text-align:left;white-space:nowrap}' +
    '.tpP input{width:84px;padding:4px 5px;font-size:13px;text-align:right;margin:0}.tpP small{display:block;font-size:10.5px;color:#6b7f92}.tpOk{color:#0f8a63!important;font-weight:700}.tpMal{color:#c0392b!important;font-weight:700}.tpRef{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12.5px;color:#34506b}' +
    '.tpSem{border-radius:999px;padding:0 7px;font-size:10.5px;font-weight:700;display:inline-block;margin-top:2px}.tpS1{background:#e0ebff;color:#1d4fd7}.tpS2{background:#dcf5ea;color:#0f7a57}.tpS3{background:#ffeedd;color:#b05a00}.tpQ{border:1px solid #e3eaf1;border-radius:10px;padding:6px 8px;margin-top:6px;background:#fff;font-size:12.5px}.tpChip{display:inline-block;border-radius:999px;padding:1px 8px;margin-left:6px;font-size:11.5px;font-weight:700}.tmProc>*:not(.tmTop):not([data-pp]){display:none!important}';
  document.head.appendChild(st);

  const sem = (v, r) => { if (!v || !r || !r.mediana) return ''; const d = (v - r.mediana) / r.mediana; return d < -0.25 ? '<span class="tpSem tpS1">muy por debajo</span>' : d > 0.15 ? '<span class="tpSem tpS3">por encima</span>' : '<span class="tpSem tpS2">bien</span>'; };
  const pct = (v, c) => v && c ? (v - c) / c * 100 : null;
  const mg = (v, c, min) => { const m = pct(v, c); return m == null ? '' : '<small class="' + (m < min ? 'tpMal' : 'tpOk') + '">' + (m >= 0 ? '+' : '') + m.toFixed(0) + '%</small>'; };
  function base(l) { const cc = Number(l.costo_caja || 0) * (1 + Number(l.iva_pct || 0) / 100), cont = Number(l.und_min_caja) || null, ux = Number(l.und_caja) || 1; return { cc, cont, ux, cu: cont ? cc / cont : null, cv: cc / ux, um: (l.unidad_min || 'und.').toLowerCase() }; }

  /* Resumen de una línea en una frase: «Margen ok · ML ↓ 12 % vs mercado» */
  function resumen(l, P, cola) {
    const b = base(l), r = P.ref, T0 = P.tat || {}, malos = [];
    PL.forEach(([c, n, mi]) => ['INSTITUCIONAL', 'COMERCIAL'].forEach(k => { const v = num((T0[k] || {})[c]); if (v && pct(v, b.cc) < mi) malos.push(k[0] + ' ' + n); }));
    (P.stock || []).forEach(s => ['p1', 'p2', 'p3'].forEach(k => { const v = num(s[k]); if (v && pct(v, b.cv) < MIN[k]) malos.push(s.bodega + ' ' + k); }));
    const ml = r && num(r.propio), t = [malos.length ? '<span class="tpMal">Margen bajo: ' + malos.slice(0, 3).join(', ') + (malos.length > 3 ? '…' : '') + '</span>' : '<span class="tpOk">Margen ok</span>'];
    if (ml && r.mediana) { const d = Math.round((ml - r.mediana) / r.mediana * 100); t.push('ML ' + (d < 0 ? '↓ ' : '↑ ') + Math.abs(d) + ' % vs mercado'); } else if (!r) t.push('sin referencia de mercado');
    const pend = cola.filter(q => q.estado !== 'APLICADO' && !q.resuelto).length; if (pend) t.push('<span class="tpMal">' + pend + ' por resolver</span>');
    return t.join(' · ');
  }

  /* v392 · reglas de Edwin (29 dic 2026): existencias y verificación de gerencia por bodega/canal, 011 = costo + 40 % por plazo (60/90/120 iguales mientras se define),
     regulados: particular = PMV, convenio = PMV − 5 %, TTP se deja si ya es menor; Dr. Juan Pablo = particular − 20 % (nunca menos que TTP ni que el costo, editable);
     página = particular de la 009; Mercado Libre = neto (después de comisión y envío) ≥ particular de la 009, nunca sobre el PMV, bajas máx. 5 %;
     «⚙️ Procesar producto»: guarda todos los canales, crea en 009/010/011 lo que falte, enlaza página/ML, sube si está en «Sí», y queda ⏳ Procesando hasta que todo se confirme. */
  const EXC = {}; /* existencias, verificaciones y precio del doctor por producto (rpc tatama_panel_extra) */
  const c100 = v => Math.ceil(v / 100) * 100, f100 = v => Math.floor(v / 100) * 100;
  const jpCalc = (p1, p2, cv) => { if (!p1) return null; let v = Math.max(c100(p1 * 0.8), Number(p2) || 0, c100(cv || 0)); return Math.min(v, p1); };
  const fch = f => f ? new Date(f).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }) : '';

  function render(z, l, P, o, Q, ctx) {
    P = P || {}; usaMargenes(ctx.PP && ctx.PP._margenes); const b = base(l), r = P.ref || null, ed = o.estado === 'BORRADOR', reg = P.regulado && Number(P.regulado.precio_max) ? f100(Number(P.regulado.precio_max)) : null;
    const Tt = P.tat || {}, por = P.portal || null, S = P.stock || [], cola = (Q || []).filter(q => q.codigo === l.codigo), web = P.web, ml = P.ml, pres = (l.presentacion || 'caja').toLowerCase(), regV = reg ? reg / b.ux : null;
    const X = EXC[l.codigo];
    if (!X && !ctx['ex_' + l.codigo]) { ctx['ex_' + l.codigo] = 1; rpc('tatama_panel_extra', { p_codigos: [l.codigo] }).then(d => { EXC[l.codigo] = (d && d[l.codigo]) || { exist: {}, verif: {} }; render(z, l, P, o, Q, ctx); }).catch(x => { EXC[l.codigo] = { exist: {}, verif: {} }; T('Existencias: ' + x.message, 6000); }); }
    const EXI = (X && X.exist) || {}, VER = (X && X.verif) || {};
    /* v395 · tras «Procesar»: tarjeta cerrada con «✅ Procesado», existencias por canal (fuente real) y «reabrir» */
    if (l.precios_guardado_en == null && ctx.PP && ctx.PP._proc && ctx.PP._proc[l.id]) l.precios_guardado_en = ctx.PP._proc[l.id];
    const hecho = l.precios_ok || l.precios_guardado_en; ctx.abierto = ctx.abierto || {};
    if (hecho && !ctx.abierto[l.id]) {
      const cola0 = (Q || []).filter(q => q.codigo === l.codigo), pend0 = cola0.filter(q => q.estado !== 'APLICADO' && !q.resuelto), nov0 = cola0.filter(q => q.estado === 'ERROR' && !q.resuelto), r0 = P.ref || {}, ml0 = P.ml || {};
      const conf = o.estado !== 'BORRADOR', b0 = base(l), hora = r0.consultado ? new Date(r0.consultado).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      const qd = c => cola0.filter(q => q.canal === c).sort((a, b) => b.id - a.id)[0];
      const fila0 = (nom, n, porq) => '<div style="display:flex;justify-content:space-between;gap:8px;border-top:1px solid #eef2f6;padding:3px 0"><span>' + nom + '</span><span style="text-align:right"><b>' + (n == null ? '…' : n) + '</b>' + (porq ? ' <small style="display:inline;color:#6b7f92">· ' + porq + '</small>' : '') + '</span></div>';
      const ex = k => X ? Number(EXI[k]) || 0 : null, v0 = k => VER[k] ? ' ✔' : '';
      const rec = Number(l.recibidas) || 0, why013 = (n, ln) => n ? '' : conf ? 'sin unidades de esta línea en Tatamá' : (l.linea === ln && rec ? '<b style="color:#8a5a00">recibidas ' + rec + ' · pendientes de confirmar el ingreso</b> (falta la firma de la recepción técnica y «Confirmar ingreso»)' : 'aún no se ha confirmado el ingreso de la recepción');
      const whyB = (k, n) => n ? '' : 'se llena al remitir desde Tatamá';
      const qW = qd('PAGINA_STOCK'), qM = qd('ML_STOCK'), wS = r0.web_stock, mS = r0.propio_stock, est = r0.propio_estado || ml0.estado || '';
      const wTxt = qW && qW.estado === 'PENDIENTE' ? 'confirmando (va ' + (qW.nuevo != null ? qW.nuevo : '…') + ')' : qW && qW.estado === 'ERROR' && !qW.resuelto ? '⚠️ ' + (qW.detalle || 'novedad') : (wS != null ? (Number(wS) ? 'publicado' : 'publicado sin existencia') : (P.web ? 'el 360 todavía no escribe en la página (falta el permiso de escritura de WooCommerce); lo que muestra la tienda es su número viejo' : 'no existe en la página'));
      const mTxt = qM && qM.estado === 'PENDIENTE' ? 'confirmando (va ' + (qM.nuevo != null ? qM.nuevo : '…') + ')' : qM && qM.estado === 'ERROR' && !qM.resuelto ? '⚠️ ' + (qM.detalle || 'novedad') : (est === 'paused' ? 'publicación pausada' + (r0.propio_sub === 'out_of_stock' || !Number(mS) ? ' por falta de stock' : '') : est === 'active' ? 'activa' : P.ml ? (est || 'sin dato todavía') : 'no existe en Mercado Libre');
      const so0 = l.subir_online;
      z.innerHTML = '<div class="tpP"><div class="tpHd" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">💲 <button class="btn peq" disabled style="background:#0f8a63;opacity:1">' + (l.precios_ok ? '✅ Procesado' : nov0.length ? '✅ Procesado · ⚠️ ' + nov0.length + ' novedad(es)' : '✅ Procesado · confirmando página/ML…') + '</button>' +
        (l.precios_ok ? '<span class="tpChip" style="background:#e0ebff;color:#1d4fd7">✍️ Listo para firmar</span>' : '') + '<a href="#" data-reab style="font-size:11.5px;font-weight:500">reabrir</a></div><div class="tpIn">' +
        /* v399 · ruta: Procesado → Enviado a firma → Firmado → Ingresado → Publicado */
        (() => { const fe = o.firma_estado, firmado = fe === 'FIRMADA', enviado = !!fe, ingr = o.estado !== 'BORRADOR', mlOk = qM && qM.estado === 'APLICADO', pgK = qW && qW.estado === 'ERROR' && /clave|permiso/i.test(qW.detalle || '');
          const p = (ok, t) => '<span style="display:inline-block;padding:1px 7px;border-radius:999px;margin:2px 2px 0 0;font-size:11px;font-weight:700;background:' + (ok ? '#dcf5ea;color:#0f7a57' : '#eef3f8;color:#6b7f92') + '">' + (ok ? '✔ ' : '') + t + '</span>';
          const wa = enviado && !firmado ? '<a target="_blank" rel="noopener" style="font-size:11.5px;margin-left:6px" href="https://wa.me/573147696098?text=' + encodeURIComponent('Hola Danelly, la recepción técnica ' + (o.nro || '') + ' ya está lista para su firma en el 360 (Mi espacio › Recepciones técnicas por firmar). Si algo no cuadra, márquelo con «Corrección». Gracias.') + '">📲 Avisar a Danelly por WhatsApp</a>' : '';
          return '<div style="margin:2px 0 4px">' + p(true, 'Procesado') + p(enviado, 'Enviado a firma') + p(firmado, 'Firmado') + p(ingr, 'Ingresado') + (so0 === false ? p(false, 'No se publica (solo bodegas)') : p(mlOk, 'Publicado ML') + p(false, pgK || !qW ? 'Página: falta clave WooCommerce' : 'Página')) + wa + '</div>'; })() +
        (ed ? '<div style="font-size:12px;margin:2px 0 4px"><b>¿Subir a Mercado Libre y a la página?</b> <label style="display:inline-flex;gap:3px;margin:0 6px;text-transform:none"><input type="radio" name="so2' + l.id + '" value="1"' + (so0 === true ? ' checked' : '') + '> Sí</label><label style="display:inline-flex;gap:3px;text-transform:none"><input type="radio" name="so2' + l.id + '" value="0"' + (so0 !== true ? ' checked' : '') + '> No</label> <small style="display:inline">(se cambia sin reabrir; los precios quedan como están)</small></div>' : '') +
        '<div class="tpQ"><b>Existencias tras procesar</b>' + (hora ? ' <small style="display:inline">· página/ML consultado ' + e(hora) + '</small>' : '') +
        fila0('🏥 Tatamá institucional (013)' + v0('INSTITUCIONAL'), ex('INSTITUCIONAL'), why013(ex('INSTITUCIONAL'), 'INSTITUCIONAL')) + fila0('🛍️ Tatamá comercial (013) · portal' + v0('COMERCIAL'), ex('COMERCIAL'), why013(ex('COMERCIAL'), 'COMERCIAL')) +
        ['009', '010', '011'].map(k => fila0({ '009': 'Bodega 009 · Depósito', '010': 'Bodega 010 · Famisalud', '011': 'Bodega 011 · Dispensación' }[k] + v0(k), ex(k), whyB(k, ex(k)))).join('') +
        fila0('🌐 Página', so0 === false ? '—' : (wS != null ? Number(wS) : qW && qW.nuevo != null ? qW.nuevo : '—'), so0 === false ? 'no se sube (solo bodegas físicas)' : wTxt) +
        fila0('🛒 Mercado Libre', so0 === false ? '—' : (mS != null ? Number(mS) : qM && qM.nuevo != null ? qM.nuevo : '—'), so0 === false ? 'no se sube (solo bodegas físicas)' : mTxt) +
        /* v401 · Resumen por canal para gerencia: existencia y precios en cada vitrina + enlaces */
        (() => { const pend = !conf && rec ? rec : 0, pI = l.linea === 'INSTITUCIONAL' ? pend : 0, pC = l.linea !== 'INSTITUCIONAL' ? pend : 0;
          const TP = window.__TPS || (window.__TPS = {}); if (!(l.codigo in TP)) { TP[l.codigo] = null; rpc('tat_portal_stock', { p_codigos: [l.codigo] }).then(d => { TP[l.codigo] = (d && d[l.codigo]) || {}; render(z, l, P, o, Q, ctx); }).catch(() => { TP[l.codigo] = {}; }); }
          const tp = TP[l.codigo], nI = tp ? (Number(tp.hay_inst) || 0) + pI : null, nC = tp ? (Number(tp.hay) || 0) + pC : null;
          const pr = t => t ? PL.map(x => t[x[0]] != null ? x[1] + ' ' + $p(t[x[0]]) : '').filter(Boolean).join(' · ') : '';
          const ok = (b, t) => b ? '<span class="tpOk">🔗 ' + t + '</span>' : '<span class="tpMal">⛓️‍💥 ' + t + ' sin enlazar</span>';
          const row = (ic, nom, n, precio, extra) => '<tr><td style="text-align:left">' + ic + ' ' + nom + '</td><td><b>' + (n == null ? '…' : n) + '</b></td><td style="text-align:left;font-size:11.5px">' + (precio || '—') + '</td><td style="text-align:left;font-size:11px">' + (extra || '') + '</td></tr>';
          return '<div class="tpQ" style="margin-bottom:6px"><b>📊 Resumen por canal (gerencia)</b><div style="overflow:auto"><table><tr><th style="text-align:left">Canal</th><th>Stock</th><th style="text-align:left">Precio por ' + e(pres) + '</th><th style="text-align:left">Enlace / estado</th></tr>' +
            row('🌐', 'Página (farmaciaamisalud.com)', so0 === false ? '—' : (wS != null ? Number(wS) : qW && qW.nuevo != null ? qW.nuevo : '—'), P.web && P.web.precio ? $p(P.web.precio) : '', ok(!!P.web, 'página') + (qW && qW.estado === 'APLICADO' ? ' · ✔ sincronizado' : '')) +
            row('🛒', 'Mercado Libre', so0 === false ? '—' : (mS != null ? Number(mS) : qM && qM.nuevo != null ? qM.nuevo : '—'), r0.propio ? $p(r0.propio) : '', ok(!!P.ml, 'ML') + (est ? ' · ' + e(est) : '')) +
            row('🏛️', 'Tatamá página institucional (instituciones)', nI, pr(Tt.INSTITUCIONAL), (tp ? ok(tp.en_inst, 'portal institucional') + ' · ' : '') + 'bodega 009 + 013 institucional' + (pI ? ' + ' + pI + ' por confirmar ingreso' : '')) +
            row('🏪', 'Tatamá página comercial (droguerías)', nC, pr(por), (tp ? ok(tp.en_portal, 'portal droguerías') + ' · ' : '') + 'bodega 010 · lotes de Tatamá comercial ya remitidos' + (pC ? ' + ' + pC + ' por confirmar ingreso' : '')) +
            '</table></div></div>'; })() +
        (l.linea === 'INSTITUCIONAL' && so0 ? '<small style="color:#3c5a75;margin-top:3px">Línea INSTITUCIONAL (va al depósito) marcada «Sí»: por orden de gerencia también se publica; la existencia en línea suma estas cajas a la comercial (010 + Tatamá comercial).</small>' : '') +
        (nov0.length ? '<div style="margin-top:4px">' + nov0.map(q => '<div class="tpMal" style="font-size:12px">⚠️ ' + (CAN[q.canal] || e(q.canal)) + ': ' + e(q.detalle || '') + ' <input data-rq="' + q.id + '" placeholder="¿Qué se hizo?" style="width:140px;text-align:left"> <button class="btn peq" data-rs="' + q.id + '">Resuelto</button></div>').join('') + '</div>' : '') +
        '<small style="margin-top:4px">Precios aprobados por gerencia' + (l.precios_ok_por ? ' (' + e(l.precios_ok_por) + ')' : '') + '. ' + (l.precios_ok ? 'Solo falta la firma de la recepción técnica.' : 'Se actualiza solo cuando la página y Mercado Libre confirmen.') + '</small></div></div></div>';
      z.querySelectorAll('[name="so2' + l.id + '"]').forEach(ra => ra.onchange = async () => { const si = ra.value === '1'; try { await rpc('tatama_linea_online', { p_id: l.id, p_si: si }); l.subir_online = si; T(si ? 'Se publicará en ML/página al ingresar a Tatamá' : 'Solo bodegas físicas'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
      z.querySelector('[data-reab]').onclick = ev => { ev.preventDefault(); ctx.abierto[l.id] = 1; const c = z.closest('.tmL'); if (c) c.classList.remove('tmProc'); render(z, l, P, o, Q, ctx); };
      z.querySelectorAll('[data-rs]').forEach(bt => bt.onclick = async () => { const n = z.querySelector('[data-rq="' + bt.dataset.rs + '"]').value; try { await rpc('precios_cola_resolver', { p_id: +bt.dataset.rs, p_nota: n }); T('✔ Novedad resuelta'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
      if (pend0.length && !ctx['poll_' + l.codigo] && (ctx['polln_' + l.codigo] || 0) < 20) { ctx['poll_' + l.codigo] = 1; ctx['polln_' + l.codigo] = (ctx['polln_' + l.codigo] || 0) + 1; setTimeout(() => { ctx['poll_' + l.codigo] = 0; delete EXC[l.codigo]; delete ctx['ex_' + l.codigo]; window.TatPanel.sync(); window.TatPanel.referencia(l).catch(() => {}).finally(() => ctx.recargar()); }, 20000); }
      return;
    }
    /* Existencias + verificación de gerencia (✔ Verificado = candado para el personal) */
    const exCell = can => { const k = can === 'PORTAL' ? 'COMERCIAL' : can, n = Number(EXI[k]) || 0, v = VER[k], farm = /^0/.test(k);
      const um = b.cont ? (farm ? n * b.cont / b.ux : n * b.cont) : null, cj = farm && b.ux > 1 ? n / b.ux : null;
      const nota = k === 'COMERCIAL' ? '<small>compartido: comercial · portal · Famisalud</small>' : k === 'INSTITUCIONAL' ? (n > 0 ? '<small style="color:#b05a00;font-weight:700">pasa a 009</small>' : '<small>no comparte</small>') : k === '010' ? '<small>comparte con Tatamá comercial (' + (Number(EXI.COMERCIAL) || 0) + ')</small>' : '';
      const ver = v ? '<small class="tpOk">✔ Verificado ' + Number(v.cantidad) + ' · ' + e(v.tipo === 'CONTEO' ? 'conteo ' : '') + e(String(v.por || '').split(' ')[0]) + ' ' + fch(v.en) + '</small>' + (v.esperado != null && Number(v.esperado) !== n ? '<small class="tpMal">⚠ no cuadra: esperado ' + Number(v.esperado) + '</small>' : '') + '<button class="btn sec peq" data-vre="' + k + '" style="padding:0 6px;font-size:10.5px">Reabrir</button>'
        : X ? '<div style="display:flex;gap:3px;align-items:center;margin-top:2px"><input data-vq="' + can + '" value="' + n + '" inputmode="numeric" style="width:46px;font-size:11.5px"><button class="btn peq" data-vok="' + can + '" title="Solo gerencia: desde aquí nadie más mueve este inventario a mano" style="padding:1px 6px;font-size:11px">✔ Verificar</button></div>' : '';
      return '<td style="text-align:left;min-width:118px"><b>' + (X ? n : '…') + '</b> <small style="display:inline">' + (farm ? 'und.' : e(pres)) + '</small>' + (cj != null ? '<small>' + (Math.round(cj * 100) / 100) + ' ' + e(pres) + '</small>' : '') + (um != null ? '<small>' + Math.round(um) + ' ' + e(b.um) + '</small>' : '') + nota + ver + '</td>'; };

    /* PVP de referencia para el drogista: particular de la 010 (por presentación), nunca más que el PMV */
    const s010 = S.find(s => s.bodega === '010') || (P.previos || []).find(s => s.bodega === '010'), pvp0 = s010 && num(s010.p1) ? num(s010.p1) * b.ux : null, pvp = pvp0 && reg ? Math.min(pvp0, reg) : pvp0, piso = c100(b.cc * (1 + MIN.com_piso / 100));
    const comSug = c => { if (!pvp) return { v: reg ? Math.min(piso, reg) : piso, aviso: '<small class="tpMal" style="color:#b05a00!important">sin PVP de referencia</small>' }; let v = f100(pvp * (1 - DROG[c] / 100)), aviso = '';
      if (piso > v) { v = piso; aviso = piso > pvp ? '<small class="tpMal">no rentable para drogista</small>' : '<small style="color:#b05a00;font-weight:700">margen del drogista bajo</small>'; } if (v > pvp) v = pvp; if (reg && v > reg) v = reg; return { v, aviso }; };
    const fila = (k, nom, vals) => '<tr data-fila="' + k + '"><td><b>' + nom + '</b>' + (k !== 'INSTITUCIONAL' ? '<small>' + (pvp ? 'PVP ref. ' + $p(pvp) + (pvp0 > pvp ? ' (tope PMV)' : '') : 'sin PVP en la 010') + '</small>' : '') + '</td>' + exCell(k) + PL.map(([c, , mi]) => { const v = vals ? num(vals[c]) : null, cs = k === 'INSTITUCIONAL' ? null : comSug(c), sug0 = cs ? cs.v : c100(b.cc * (1 + mi / 100)), sug = reg ? Math.min(sug0, reg) : sug0, x = v || sug, dg = !cs || !pvp ? null : (pvp - x) / pvp * 100;
      return '<td><input data-c="' + c + '" inputmode="numeric" value="' + (v || '') + '" placeholder="' + sug + '">' + mg(x, b.cc, cs ? MIN.com_piso : mi) + (b.cont ? '<small>' + $p(x / b.cont) + '/' + e(b.um) + '</small>' : '') + (dg != null ? '<small class="' + (dg < DROG[c] - 0.5 ? 'tpMal' : 'tpOk') + '" style="' + (dg < DROG[c] - 0.5 && dg >= 0 ? 'color:#b05a00!important' : '') + '">drogista gana ' + dg.toFixed(0) + '%</small>' : '') + (cs && !v ? cs.aviso : '') + (reg ? '<small class="' + (x > reg ? 'tpMal' : '') + '">' + (x > reg ? '⛔ ' : '') + 'tope ' + $p(reg) + '</small>' : '') + '</td>'; }).join('') + '</tr>';

    /* Bodegas 009 / 010: Particular · Convenio · TTP · Dr. Juan Pablo (con la regla de regulados) */
    const prev = P.previos || [], BN = { '009': 'Bodega 009 · Depósito', '011': 'Bodega 011 · Dispensación', '010': 'Bodega 010 · Famisalud' };
    const faltan = ['009', '010', '011'].filter(b0 => !S.some(s => s.bodega === b0));
    const regla = (v0) => { const v = { p1: num(v0.p1), p2: num(v0.p2), p3: num(v0.p3) }; if (!regV) return v; const p1 = f100(regV), p3 = f100(regV * 0.95); return { p1, p3, p2: v.p2 && v.p2 <= p3 ? v.p2 : p3 }; };
    const filaB = b0 => { const s = S.find(x => x.bodega === b0), pv = s || Object.assign({}, prev.find(x => x.bodega === b0) || prev[0] || {}), v = regla(pv), nuevo = !s;
      const cambia = k => regV && num(pv[k]) !== v[k] ? '<small style="color:#b05a00;font-weight:700">regla PMV (antes ' + $p(num(pv[k])) + ')</small>' : '';
      const jpM = X && X.jp_manual ? Number(X.jp_manual) : null, jpC = jpCalc(v.p1, v.p2, b.cv), jpV = jpM || jpC;
      const celda = (k, n) => '<td><small>' + n + '</small><input ' + (nuevo ? 'data-ppv' : 'data-p') + '="' + k + '" inputmode="numeric" value="' + (v[k] || '') + '">' + mg(v[k], b.cv, MIN[k]) + (r ? sem(v[k] && v[k] * b.ux, r) : '') + cambia(k) + (regV && v[k] > regV ? '<small class="tpMal">⛔ tope ' + $p(regV) + '</small>' : '') + '</td>';
      return '<tr ' + (nuevo ? 'data-prev="' + b0 + '"' : 'data-bod="' + s.id + '"') + '><td><b>' + BN[b0] + '</b>' + (nuevo ? '<small class="tpMal">no creado: «Procesar» lo crea</small>' + (pv.fuente ? '<small>precio anterior: ' + e(pv.fuente) + '</small>' : '') : '<small>por und. de venta' + (b.ux > 1 ? ' (1/' + b.ux + ' ' + e(pres) + ')' : '') + '</small>') + '</td>' + exCell(b0) +
        celda('p1', 'Particular') + celda('p3', 'Convenio') + celda('p2', 'TTP') +
        '<td><small>Dr. Juan Pablo</small>' + (b0 === '009' ? '<input data-jp data-jpc="' + (jpC || '') + '" data-jpm="' + (jpM || '') + '" inputmode="numeric" value="' + (jpV || '') + '">' : '<b>' + $p(jpCalc(v.p1, v.p2, b.cv)) + '</b>') + '<small>' + (jpM && b0 === '009' ? '<b>a mano</b>' : 'particular − 20 %') + (jpV && v.p2 && jpV <= v.p2 ? ' · tope TTP' : '') + '</small>' + mg(b0 === '009' ? jpV : jpCalc(v.p1, v.p2, b.cv), b.cv, 0) + '</td></tr>'; };
    const bodTab = '<table><tr><th>Bodegas</th><th style="text-align:left">Existencias</th><th>Particular</th><th>Convenio</th><th>TTP</th><th>Dr. Juan Pablo</th></tr>' + filaB('009') + filaB('010') + '</table>';

    /* Bodega 011 · Dispensación = EPS: costo + % del plazo (hoy 40 % a todo), nunca sobre el PMV; negociados por EPS */
    const ED = EPSC[l.codigo], cl = ED ? ED.clientes.filter(c => c.activa && !c.generica) : [], pzo = ED ? ED.plazos : [], pr0 = ED && ED.productos[l.codigo], s011 = S.find(s => s.bodega === '011');
    const epsRegla = d => { const pc = pzo.find(x => x.dias === d), m = pc ? Number(pc.margen_pct) : 40; let v = c100(b.cv * (1 + m / 100)), lim = false; if (regV && v > regV) { v = Math.floor(regV); lim = true; } return { v, m, lim }; };
    const pzs = pzo.length ? pzo.map(x => x.dias) : [30, 60, 90, 120];
    const epsTab = !ED ? '<table><tr><td class="muted">Cargando precios de EPS…</td></tr></table>' : '<table data-eps><tr><th>Bodega 011 · Dispensación (EPS)</th><th style="text-align:left">Existencias</th>' + pzs.map(d => { const g = epsRegla(d); return '<th>' + d + ' días<small>' + g.m + '% sobre costo</small></th>'; }).join('') + '</tr>' +
      '<tr><td><b>Precio EPS por regla</b><small>' + (s011 ? 'creado en la 011' : '<span class="tpMal">no creado: «Procesar» lo crea</span>') + ' · costo ' + $p(b.cv) + (b.ux > 1 ? '/und.' : '/' + e(pres)) + '</small></td>' + exCell('011') +
      pzs.map(d => { const g = epsRegla(d); return '<td><b>' + $p(g.v) + '</b><small>por ' + (b.ux > 1 ? 'und. de venta' : e(pres)) + '</small>' + (b.ux > 1 ? '<small>' + $p(g.v * b.ux) + '/' + e(pres) + '</small>' : '') + (b.cont ? '<small>' + $p(g.v * b.ux / b.cont) + '/' + e(b.um) + '</small>' : '') + (g.lim ? '<small class="tpMal">limitado por PMV</small>' : '') + '</td>'; }).join('') + '</tr>' +
      cl.map(c => { const x = pr0 && pr0.eps && pr0.eps[c.id], neg = x && x.fuente === 'NEGOCIADO', rg = epsRegla(c.plazo_dias), val = neg ? num(x.precio) : null, vv = val || rg.v;
        return '<tr><td><b>' + e(c.nombre) + '</b><small>' + c.plazo_dias + ' días · ' + (neg ? 'negociado' : 'por regla') + '</small></td><td></td><td colspan="' + pzs.length + '" style="text-align:left"><input data-eps-id="' + c.id + '" data-eps-neg="' + (val || '') + '" inputmode="numeric" value="' + (val || '') + '" placeholder="' + rg.v + '"> <small style="display:inline">vacío = regla (' + $p(rg.v) + ')' + (vv < b.cv ? ' · <span class="tpMal">por debajo del costo</span>' : '') + (regV && vv > regV ? ' · <span class="tpMal">⛔ tope ' + $p(regV) + '</span>' : '') + '</small></td></tr>'; }).join('') +
      '<tr><td colspan="' + (pzs.length + 2) + '" style="text-align:left"><small>Regla: costo × (1 + % del plazo), centena hacia arriba; los regulados nunca pasan del PMV. Las EPS, los plazos y los % se cambian en Centro de mando › Farmacia › Dispensación.</small></td></tr></table>';
    if (!ED && !ctx['eps_' + l.codigo]) { ctx['eps_' + l.codigo] = 1; rpc('eps_panel', { p_codigos: [l.codigo] }).then(d => { EPSC[l.codigo] = d; render(z, l, P, o, Q, ctx); }).catch(x => { EPSC[l.codigo] = { clientes: [], plazos: [], productos: {} }; T('Precios EPS: ' + x.message, 6000); }); }

    /* En línea: página = particular de la 009 · Mercado Libre = neto ≥ particular de la 009 */
    const p009 = (() => { const s = S.find(x => x.bodega === '009'), pv = s || prev.find(x => x.bodega === '009') || prev[0] || {}; return regla(pv).p1; })(), p009c = p009 ? p009 * b.ux : null;
    const EST = { active: 'Activa', paused: 'Pausada', closed: 'Cerrada', under_review: 'En revisión', inactive: 'Inactiva' }, SUB = { out_of_stock: 'por falta de stock', waiting_for_patch: 'esperando corrección', forbidden: 'bloqueada por ML', held: 'retenida por ML', freezed: 'congelada por ML', suspended: 'suspendida' };
    const est0 = (r && r.propio_estado) || (ml && ml.estado) || '', mlEst = est0 ? (EST[est0] || est0) + (r && r.propio_sub ? ' ' + (SUB[r.propio_sub] || '(' + r.propio_sub + ')') : (est0 === 'paused' ? ' manualmente' : '')) : '';
    const mlP = r && num(r.propio), com = r && Number(r.comision) || 0, fijo = r && Number(r.cargo_fijo) || 0, env = r && Number(r.envio) || 0, tasa = mlP && com ? com / mlP : 0.16;
    const netoDe = v => v ? Math.round(v * (1 - tasa) - fijo - env) : null;
    let mlSug = mlP, mlNota = '';
    if (p009c && (!mlP || netoDe(mlP) < p009c)) { let x = c100((p009c + fijo + env) / (1 - tasa)); if (reg && x > reg) { x = reg; mlNota = 'tope PMV'; } mlSug = x; mlNota = mlNota || 'sube para que el neto cubra el particular'; }
    if (mlP && p009c && netoDe(mlP) >= p009c && reg && mlP > reg) { mlSug = reg; mlNota = 'baja al PMV'; }
    if (mlP && mlSug && mlSug < mlP * 0.95 && !(reg && mlP > reg)) { mlSug = c100(mlP * 0.95); mlNota = 'baja máx. 5 % por vez'; }
    const mlTxt = ml ? '<small>' + e(mlEst) + (mlP ? ' · hoy <b>' + $p(mlP) + '</b> → neto <b>' + $p(netoDe(mlP)) + '</b>' + (r.neto_estimado ? ' (estimado)' : '') + '<br>comisión ' + $p(com) + (fijo ? ' + cargo fijo ' + $p(fijo) : '') + ' + envío ' + $p(env) : ' · toque «Consultar» para traer el precio') + '</small>' : '';
    const enl = (k, x) => '<div style="margin-top:2px"><small>' + (x ? (x.conf ? 'Enlace ' + e(x.conf) + ': ' : '') + e(x.nombre || x.id) + (x.estado && x.estado !== 'active' ? ' · <span class="tpMal">' + e(x.estado) + '</span>' : '') : '<span class="tpMal">sin enlace</span>') + '</small><button class="btn sec peq" data-enl="' + k + '" style="padding:1px 7px;font-size:11px">🔗 Enlazar</button></div>';
    const webV = p009c || (web && num(web.precio)) || '';
    const ext = '<tr><td><b>Página</b>' + enl('web', web) + (r && r.web_stock != null ? '<small>exist. ' + r.web_stock + '</small>' : '') + '</td><td><input data-x="web" inputmode="numeric" value="' + webV + '"><small>= particular 009' + (web && num(web.precio) && num(web.precio) !== webV ? ' · hoy ' + $p(web.precio) : '') + '</small>' + mg(webV, b.cc, MIN.web) + (r ? sem(webV, r) : '') + '</td>' +
      '<td style="text-align:left"><b>Mercado Libre</b>' + enl('ml', ml) + mlTxt + (r && r.propio_stock != null ? '<small>exist. ' + r.propio_stock + '</small>' : '') + '</td><td><input data-x="ml" inputmode="numeric" value="' + (mlSug || '') + '">' + (mlSug ? '<small>queda neto <b>' + $p(netoDe(mlSug)) + '</b>' + (p009c ? (netoDe(mlSug) >= p009c ? ' <span class="tpOk">≥ ' + $p(p009c) + '</span>' : ' <span class="tpMal">&lt; ' + $p(p009c) + '</span>') : '') + '</small>' : '') + (mlNota ? '<small style="color:#b05a00;font-weight:700">' + e(mlNota) + '</small>' : '') + (reg ? '<small class="' + (mlSug > reg ? 'tpMal' : '') + '">tope ' + $p(reg) + '</small>' : '') + '</td></tr>';

    const RG = P.regulado, topU = RG ? (b.cont ? Number(RG.precio_max) / b.cont : Number(RG.precio_max_unidad) || null) : null;
    const regTxt = RG ? '<div class="tpQ" style="border-color:#f0b4ab;background:#fff5f3"><b class="tpMal">💊 REGULADO · PMV ' + $p(RG.precio_max) + '/' + e(pres) + (topU ? ' (' + $p(topU) + '/' + e(b.um) + ')' : '') + (RG.circular ? ' · ' + e(RG.circular) : '') + '</b><small>Regla: particular de 009 y 010 = PMV (' + $p(reg) + ' por ' + e(pres) + (b.ux > 1 ? ', ' + $p(regV) + ' por und.' : '') + '); convenio = PMV − 5 %; TTP se deja si ya es menor; EPS, página y Mercado Libre nunca pasan del PMV · CUM ' + e(RG.cum || '') + '</small></div>' : '';
    const cp = Number(P.costo_prev) || null, cpTxt = cp && Math.abs(cp - b.cv) > 1 ? ' · <span class="' + (b.cv > cp ? 'tpMal' : 'tpOk') + '">costo anterior ' + $p(cp) + ' → nuevo ' + $p(b.cv) + ' (' + (b.cv >= cp ? '+' : '') + Math.round((b.cv - cp) / cp * 100) + ' %)</span>' : '';
    const inst = l.linea === 'INSTITUCIONAL', so = l.subir_online, proc = !l.precios_ok && l.precios_guardado_en;
    const pend = cola.filter(q => q.estado !== 'APLICADO' && !q.resuelto), novs = cola.filter(q => q.estado === 'ERROR' && !q.resuelto);
    const chip = l.precios_ok ? '<span class="tpChip" style="background:#dcf5ea;color:#0f7a57">✅ Procesado</span>' : proc ? '<span class="tpChip" style="background:#fff3d6;color:#8a5a00">⏳ Procesando' + (novs.length ? ' · ' + novs.length + ' novedad(es)' : pend.length ? ' · ' + pend.length + ' por confirmar' : '') + '</span>' : '<span class="tpChip" style="background:#fde8e6;color:#b42318">sin procesar</span>';
    z.innerHTML = '<div class="tpP"><div class="tpHd">💲 Precios (solo gerencia) ' + chip + ' ' + (RG ? '<span class="tpChip" style="background:#fde8e6;color:#b42318">💊 REGULADO · PMV ' + $p(RG.precio_max) + '</span> ' : '<span class="tpChip" style="background:#eef3f8;color:#3c5a75" title="Verificado en la lista oficial de precios regulados (datos.gov.co / SISMED)">No regulado</span> ') + '<span style="font-weight:500;font-size:12px">· ' + resumen(l, P, cola) + '</span></div><div class="tpIn">' +
      regTxt + '<div class="tpRef">Costo ' + e(pres) + ' <b>' + $p(b.cc) + '</b>' + cpTxt + (b.cont ? ' · por ' + e(b.um) + ' <b>' + $p(b.cu) + '</b>' : ' · <span class="tpMal">falta el contenido</span>') + (b.ux > 1 ? ' · por und. de venta <b>' + $p(b.cv) + '</b>' : '') + (reg ? ' · tope regulado <b>' + $p(reg) + '</b>' : '') + '</div>' +
      '<div class="tpRef" style="margin-top:3px">' + (r && r.mediana ? '🔎 Mercado Libre (' + (r.n || 0) + ' vendedores, ' + new Date(r.consultado).toLocaleDateString('es-CO') + '): mín <b>' + $p(r.minimo) + '</b> · mediana <b>' + $p(r.mediana) + '</b> · máx <b>' + $p(r.maximo) + '</b>' : '<span>🔎 ' + (r && r.nota ? e(r.nota) + ' · ' : 'Sin referencia de otros vendedores todavía · ') + 'referencia propia: página <b>' + $p(web && web.precio) + '</b> · ML <b>' + $p(r && r.propio) + '</b></span>') + ' <button class="btn sec peq" data-ref style="padding:2px 8px">Consultar</button></div>' +
      '<div style="overflow:auto"><table><tr><th>Por ' + e(pres) + '</th><th style="text-align:left">Existencias</th>' + PL.map(p => '<th>' + p[1] + '</th>').join('') + '</tr>' + fila('INSTITUCIONAL', '🏥 Tatamá institucional', Tt.INSTITUCIONAL) + fila('COMERCIAL', '🛍️ Tatamá comercial', Tt.COMERCIAL) + fila('PORTAL', '🏪 Portal droguerías', por) + '</table>' +
      bodTab + epsTab + '<small style="display:block;margin-top:4px">ℹ️ «Procesar» no verifica existencias. Las unidades recibidas entran solas a Tatamá 013 (institucional o comercial, con su lote, por kardex) al confirmar el ingreso, aunque el producto esté verificado en 0; luego se remiten a 009/010/011. «✔ Verificar» solo bloquea ajustes, traslados y conteos manuales del personal; recepciones, ventas y remisiones siguen moviendo el inventario y cada verificación queda en el kardex como «✔ VERIFICADO».</small>' + (faltan.length && ed ? '<div style="text-align:right;margin-top:4px"><button class="btn sec peq" data-crear>➕ Crear ya en ' + faltan.join(', ') + ' (también lo hace «Procesar»)</button></div>' : '') + '<table><tr><th colspan="4">En línea (precio por ' + e(pres) + ')</th></tr>' + ext + '</table></div>' +
      '<div class="tpQ"><b>¿Subir también este inventario a Mercado Libre y a la página?</b> <label style="display:inline-flex;gap:4px;margin:0 8px;text-transform:none"><input type="radio" name="so' + l.id + '" value="1"' + (so === true ? ' checked' : '') + (ed ? '' : ' disabled') + '> Sí</label><label style="display:inline-flex;gap:4px;text-transform:none"><input type="radio" name="so' + l.id + '" value="0"' + (so === false || (so == null && inst) ? ' checked' : '') + (ed ? '' : ' disabled') + '> No, solo bodegas físicas</label>' + (so == null && !inst ? ' <span class="tpMal">sin marcar</span>' : '') + '</div>' +
      (cola.length ? '<div class="tpQ"><b>Estado por canal</b>' + cola.map(q => '<div style="border-top:1px solid #eef2f6;padding:4px 0">' + (q.resuelto && q.estado !== 'APLICADO' ? '☑️ Resuelto' : q.estado === 'APLICADO' ? '✅ Hecho' : q.estado === 'ERROR' ? '⚠️ Novedad' : '⏳ Procesando') + ' · ' + (CAN[q.canal] || e(String(q.canal).replace('BODEGA_', 'Bodega ').replace('TATAMA_', 'Tatamá ').toLowerCase())) + (q.ref && !/^\d{6,}|^MCO/.test(q.ref) ? ' ' + e(q.ref) : '') + (q.nuevo != null ? ' → <b>' + (/STOCK/.test(q.canal) ? q.nuevo : $p(q.nuevo)) + '</b>' : '') + (q.detalle && q.estado !== 'APLICADO' ? '<small>' + e(q.detalle) + '</small>' : '') +
        (q.resuelto ? (q.resuelto_nota ? '<small>✔ ' + e(q.resuelto_nota) + '</small>' : '') : q.estado === 'ERROR' ? '<div style="display:flex;gap:6px;margin-top:3px"><input data-rq="' + q.id + '" placeholder="¿Qué se hizo?" style="flex:1;width:auto;text-align:left"><button class="btn peq" data-rs="' + q.id + '">Resuelto</button></div>' : '') + '</div>').join('') + '</div>' : '') +
      (ed ? '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><button class="btn peq" data-gp style="background:#24415e">⚙️ Procesar producto</button>' + (l.precios_ok ? '<b class="tpOk">✅ Procesado</b>' : '<span class="muted" style="font-size:12px">Al pulsar, gerencia aprueba los precios: se guardan en todos los canales, se crea en 009/010/011 lo que falte, se enlaza página/ML y se sube si está en «Sí». Queda ⏳ Procesando hasta que cada canal confirme; con novedades no pasa a la firma.</span>') + '</div>' : '') + '</div></div>';
    const q = s => z.querySelector(s);
    if (!r && !ctx.consultado[l.codigo] && (ctx.enCurso || 0) < 2) { ctx.consultado[l.codigo] = 1; ctx.enCurso = (ctx.enCurso || 0) + 1; window.TatPanel.referencia(l).then(() => ctx.recargar()).catch(() => {}).finally(() => { ctx.enCurso--; }); }
    z.querySelectorAll('[data-enl]').forEach(bt => bt.onclick = async () => { const k = bt.dataset.enl, q0 = prompt('Buscar en ' + (k === 'web' ? 'la página' : 'Mercado Libre') + ' (nombre, código MCO, id o código de barras). Deje vacío para quitar el enlace:', String(l.descripcion || '').split(' ').slice(0, 2).join(' ')); if (q0 === null) return;
      try { if (!q0.trim()) { await rpc('prod_enlazar', { p_codigo: l.codigo, p_canal: k, p_id: null }); T('Enlace quitado'); return ctx.recargar(); }
        const L2 = await rpc('prod_buscar_canal', { p_canal: k, p_q: q0.trim() }); if (!L2.length) return T('No encontré nada con eso.', 5000);
        const box = document.createElement('div'); box.className = 'tpQ'; box.innerHTML = '<b>Escoja ' + (k === 'web' ? 'el producto de la página' : 'la publicación de Mercado Libre') + ':</b>' + L2.map(x => '<div style="display:flex;gap:6px;align-items:center;border-top:1px solid #eef2f6;padding:3px 0"><span style="flex:1">' + e(x.nombre) + ' <small>' + e(x.id) + (x.precio ? ' · ' + $p(x.precio) : '') + (x.estado ? ' · ' + e(x.estado) : '') + '</small></span><button class="btn peq" data-pick="' + e(x.id) + '">Enlazar</button></div>').join('') + '<button class="btn sec peq" data-cx style="margin-top:4px">Cancelar</button>';
        bt.closest('td').appendChild(box); box.querySelector('[data-cx]').onclick = () => box.remove();
        box.querySelectorAll('[data-pick]').forEach(pb => pb.onclick = async () => { try { await rpc('prod_enlazar', { p_codigo: l.codigo, p_canal: k, p_id: pb.dataset.pick }); T('🔗 Enlazado'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
      } catch (x) { T(x.message, 6000); } });
    q('[data-ref]').onclick = async ev => { const bt = ev.target; bt.disabled = true; bt.textContent = 'Consultando…'; try { await window.TatPanel.referencia(l); ctx.recargar(); } catch (x) { T(x.message, 8000); bt.disabled = false; bt.textContent = 'Consultar'; } };
    z.querySelectorAll('[data-rs]').forEach(bt => bt.onclick = async () => { const n = z.querySelector('[data-rq="' + bt.dataset.rs + '"]').value; try { await rpc('precios_cola_resolver', { p_id: +bt.dataset.rs, p_nota: n }); T('✔ Novedad resuelta'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
    /* Verificación de existencias (solo gerencia; funciona también con la recepción ya confirmada) */
    const reEx = () => { delete EXC[l.codigo]; delete ctx['ex_' + l.codigo]; render(z, l, P, o, Q, ctx); };
    z.querySelectorAll('[data-vok]').forEach(bt => bt.onclick = async () => { const can = bt.dataset.vok, v = Number(String(z.querySelector('[data-vq="' + can + '"]').value).replace(/[^\d.]/g, '')); if (isNaN(v)) return T('Escriba la cantidad (puede ser 0)');
      if (!confirm('¿Verificar ' + v + ' en ' + can + '? Desde ahora el personal no podrá ajustar, trasladar ni recontar este producto ahí; solo gerencia.')) return; bt.disabled = true;
      try { await rpc('inv_ger_verificar', { p_codigo: l.codigo, p_bodega: can, p_cantidad: v, p_nota: 'Panel de precios · recepción ' + (o.nro || o.id) }); T('✔ Verificado: ' + can + ' = ' + v); reEx(); } catch (x) { bt.disabled = false; T(x.message, 7000); } });
    z.querySelectorAll('[data-vre]').forEach(bt => bt.onclick = async () => { if (!confirm('¿Reabrir la verificación de ' + bt.dataset.vre + '? El personal podrá volver a contarlo.')) return; try { await rpc('inv_ger_reabrir', { p_codigo: l.codigo, p_bodega: bt.dataset.vre }); T('Reabierta'); reEx(); } catch (x) { T(x.message, 7000); } });
    if (!ed) return;
    z.querySelectorAll('[name="so' + l.id + '"]').forEach(ra => ra.onchange = async () => {
      const si = ra.value === '1';
      if (si && inst && !confirm('Regla: las cajas de uso institucional no se venden en la farmacia ni en Mercado Libre. ¿Seguro?')) { ctx.recargar(); return; }
      try { await rpc('tatama_linea_online', { p_id: l.id, p_si: si }); l.subir_online = si; T(si ? '⏳ Existencia en cola para Mercado Libre y la página' : 'Solo bodegas físicas'); if (si) window.TatPanel.sync(); ctx.recargar(); } catch (x) { T(x.message, 6000); }
    });
    const cr = q('[data-crear]'); if (cr) cr.onclick = async () => { cr.disabled = true; try { const n2 = await rpc('tatama_crear_bodegas', { p_linea: l.id }); T('➕ Creado en ' + n2 + ' bodega(s), sin existencias.', 6000); ctx.recargar(); } catch (x) { cr.disabled = false; T(x.message, 7000); } };
    q('[data-gp]').onclick = async ev => {
      const bt = ev.target, p = { codigo: l.codigo, nombre: l.descripcion, compra_id: o.id, costo_caja: Math.round(b.cc), und_caja: b.ux, costo_und: Math.round(b.cv), tat: {}, stock: [] };
      ['INSTITUCIONAL', 'COMERCIAL', 'PORTAL'].forEach(k => { const f = z.querySelector('[data-fila="' + k + '"]'), m = {}; f.querySelectorAll('[data-c]').forEach(i => { m[i.dataset.c] = num(i.value) || num(i.placeholder); }); if (k === 'PORTAL') p.portal = m; else p.tat[k] = m; });
      z.querySelectorAll('[data-bod]').forEach(f => { const m = { id: +f.dataset.bod }; f.querySelectorAll('[data-p]').forEach(i => { if (num(i.value)) m[i.dataset.p] = num(i.value); }); p.stock.push(m); });
      p.previos = []; z.querySelectorAll('[data-prev]').forEach(f => { const m = { bodega: f.dataset.prev }; f.querySelectorAll('[data-ppv]').forEach(i => { if (num(i.value)) m[i.dataset.ppv] = num(i.value); }); if (m.p1 || m.p2 || m.p3) p.previos.push(m); });
      if (faltan.includes('011') && !p.previos.some(m => m.bodega === '011')) { const m9 = p.previos.find(m => m.bodega === '009') || p.stock[0]; if (m9) p.previos.push({ bodega: '011', p1: m9.p1, p2: m9.p2, p3: m9.p3 }); }
      p.cum = l.cum || null; p.contenido = b.cont;
      const w = num(q('[data-x="web"]').value), m = num(q('[data-x="ml"]').value); if (w && web && w !== num(web.precio)) p.web = w; if (m && ml && m !== num(r && r.propio)) p.ml = m;
      const todos = [].concat(...Object.values(p.tat).map(Object.values), Object.values(p.portal), [p.web, p.ml]).filter(Boolean);
      const bodV = [].concat(...p.stock.map(m => [m.p1, m.p2, m.p3]), ...p.previos.map(m => [m.p1, m.p2, m.p3])).filter(Boolean);
      const epsN = [...z.querySelectorAll('[data-eps-id]')].map(i => ({ id: +i.dataset.epsId, v: num(i.value), antes: num(i.dataset.epsNeg) }));
      if (reg && todos.some(v => v > reg)) return T('⛔ Precio regulado: ningún precio por ' + pres + ' puede pasar de ' + $p(reg) + ' (PMV). No se procesó.', 8000);
      if (regV && (bodV.some(v => v > regV) || epsN.some(x => x.v > regV))) return T('⛔ Precio regulado: ningún precio de bodega ni de EPS puede pasar de ' + $p(regV) + ' por und. de venta (PMV). No se procesó.', 8000);
      const jpI = q('[data-jp]'), jpv = jpI ? num(jpI.value) : null, jpc = jpI ? num(jpI.dataset.jpc) : null, jpm = jpI ? num(jpI.dataset.jpm) : null;
      bt.disabled = true; bt.textContent = '⏳ Procesando…'; const nov = [], hecho = [];
      const paso = async (nom, fn) => { try { await fn(); hecho.push(nom); } catch (x) { nov.push(nom + ': ' + x.message); } };
      try {
        const r2 = await rpc('tatama_panel_guardar', { p }); hecho.push('precios (' + r2.cambios + ' cambio(s))');
        if (faltan.length) await paso('crear en ' + faltan.join('/'), () => rpc('tatama_crear_bodegas', { p_linea: l.id }));
        if (b.cv > 0) await paso('precios EPS 011', async () => { await rpc('eps_recalcular', { p_codigo: l.codigo, p_costo: Math.round(b.cv * 100) / 100, p_contenido: b.cont ? b.cont / b.ux : null }); for (const x of epsN) if (x.v !== x.antes) await rpc('eps_negociado_guardar', { p_eps: x.id, p_codigo: l.codigo, p_precio: x.v || null, p_precio_um: null, p_nota: 'Panel de recepción Tatamá' }); });
        if (jpI && (jpv !== jpm) && !(jpm == null && jpv === jpc)) await paso('precio Dr. Juan Pablo', () => rpc('precios_jp_poner', { p_codigo: l.codigo, p_precio: jpv && jpv !== jpc ? jpv : null }));
        for (const [k, x] of [['web', web], ['ml', ml]]) if (x && x.id && x.conf) await paso('enlace ' + (k === 'web' ? 'página' : 'Mercado Libre'), () => rpc('prod_enlazar', { p_codigo: l.codigo, p_canal: k, p_id: x.id }));
        /* v397: la existencia a página/ML ya quedó en cola al marcar «Sí»; aquí no se vuelve a encolar (antes se duplicaba y se cancelaba) */
        const ok2 = nov.length ? false : await rpc('tatama_marcar_guardado', { p_compra: o.id, p_codigo: l.codigo }); if (!nov.length) l.precios_guardado_en = l.precios_guardado_en || new Date().toISOString();
        if (r2.en_cola || so === true) window.TatPanel.sync();
        delete EPSC[l.codigo]; delete ctx['eps_' + l.codigo]; delete EXC[l.codigo]; delete ctx['ex_' + l.codigo]; if (!nov.length) { delete ctx.abierto[l.id]; ctx['polln_' + l.codigo] = 0; }
        T((ok2 ? '✅ ' : '⏳ ') + (l.descripcion || '').slice(0, 36) + ': ' + (ok2 ? 'procesado' : nov.length ? 'quedó con novedad, corríjala y vuelva a procesar (no pasa a la firma)' : 'procesando (falta que página/ML confirmen)') + (nov.length ? ' · ⚠️ ' + nov.join(' · ') : ''), nov.length ? 12000 : 6000);
        await ctx.recargar(); if (ctx.repintar) ctx.repintar();
      } catch (x) { bt.disabled = false; bt.textContent = '⚙️ Procesar producto'; T(x.message, 9000); }
    };
  }

  const llamar = async (accion, extra) => { const { data, error } = await sb.functions.invoke('precios-sync', { body: Object.assign({ accion }, extra || {}) }); if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (z) {} throw new Error(m); } if (data && data.ok === false) throw new Error(data.error || 'No se pudo'); return data; };
  window.TatPanel = {
    render,
    referencia: l => llamar('referencia', { codigo: l.codigo, q: String(l.descripcion || '').replace(/\s+/g, ' ').trim() }),
    sync: () => llamar('sincronizar').catch(() => {}),
    faltan(L, Q) { const ac = L.filter(l => l.estado === 'ACEPTADO' && Number(l.recibidas) > 0); return { ver: ac.filter(l => !l.verificado), pre: ac.filter(l => !l.precios_ok), nov: (Q || []).filter(q => q.estado !== 'APLICADO' && !q.resuelto) }; }
  };
})();
