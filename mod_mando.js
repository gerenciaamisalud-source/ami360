/* AMI SALUD 360 Nube · CENTRO DE MANDO DE GERENCIA (v330 · 28 dic 2026) · solo rol GERENCIA
   Una sola pantalla para manejar la clínica: 6 botones de semáforo (pacientes, caja, cartera, calidad, farmacia, ventas en línea y TTP),
   calendario de obligaciones (ger_obligaciones), pendientes de gerencia (ger_pendientes), tareas del personal, firmas de actas
   y el manual de gerencia (rutina diaria, semanal y mensual).
   Datos: rpc ger_mando (la base revisa que sea gerencia) y tablas ger_obligaciones / ger_pendientes (RLS: solo gerencia).
   Entradas: window.cmAbrir() · primer cuadro en «Inicio» de gerencia · botón arriba del menú lateral.
   Usa del index: sb, YO, $, esc, pesos, toast, hoyISO, irA. No usa nada de Manager Clinic. */
(function () {
  if (window.cmAbrir) return;
  const e = s => esc(String(s == null ? '' : s));
  const enVista = () => !!(window.czVista && window.czVista());
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !enVista();
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fl = f => f ? new Date(String(f).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00Z') - new Date(hoyISO() + 'T12:00:00Z')) / 864e5) : null;
  const horaBog = () => new Date(Date.now() - 5 * 3600e3).getUTCHours();
  const ymd = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  const sumar = (f, frec) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00Z'); if (frec === 'diaria') d.setUTCDate(d.getUTCDate() + 1); else if (frec === 'mensual') d.setUTCMonth(d.getUTCMonth() + 1); else if (frec === 'trimestral') d.setUTCMonth(d.getUTCMonth() + 3); else if (frec === 'anual') d.setUTCFullYear(d.getUTCFullYear() + 1); return ymd(d); };
  const COL = { v: '#13a37f', a: '#e3a21a', r: '#d64545', g: '#8a9a96' };
  const SEMT = { v: '🟢 Bien', a: '🟡 Revisar', r: '🔴 Actuar hoy', g: '⚪ Sin datos' };
  const FRECS = ['mensual', 'trimestral', 'anual', 'única', 'diaria'];
  const S = { d: null, t: 0, abierto: null, obl: [], pen: [], fPen: 'ABIERTOS', fResp: '' };
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');

  function css() {
    if ($('cmCss')) return; const s = document.createElement('style'); s.id = 'cmCss';
    s.textContent = '#cmDlg{position:fixed;inset:0;background:#05221ccc;z-index:95;overflow:auto;padding:10px}#cmDlg .cm-w{max-width:1100px;margin:0 auto;background:#f6fbf9;border-radius:18px;padding:14px 14px 30px;min-height:calc(100vh - 20px)}' +
      '.cm-top{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;background:linear-gradient(135deg,#123c33,#0f6f5c 60%,#13a37f);color:#fff;border-radius:16px;padding:14px 16px;margin-bottom:12px}.cm-top h2{margin:0;font-size:22px}.cm-top small{display:block;opacity:.9}.cm-top button{border:1px solid #ffffff80;background:#ffffff1f;color:#fff;border-radius:12px;padding:8px 14px;font-weight:800;cursor:pointer}' +
      '.cm-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-bottom:12px}' +
      '.cm-b{background:#fff;border:0;border-top:7px solid var(--s);border-radius:16px;padding:12px 14px;box-shadow:0 1px 5px #0001;cursor:pointer;text-align:left;font:inherit;color:inherit;transition:transform .12s,box-shadow .12s}.cm-b:hover{transform:translateY(-2px);box-shadow:0 6px 16px #0002}.cm-b.on{outline:3px solid var(--s)}' +
      '.cm-b h4{margin:0 0 4px;font-size:15px;color:#36504a;display:flex;justify-content:space-between;gap:6px}.cm-b .sem{font-size:12px;font-weight:800;color:var(--s);white-space:nowrap}.cm-b b.big{display:block;font-size:28px;line-height:1.15;color:var(--s)}.cm-b .det{font-size:13px;color:#46615a;margin-top:4px;line-height:1.45}' +
      '.cm-c{background:#fff;border:1px solid #dde7e4;border-radius:16px;padding:12px 14px;margin-bottom:12px}.cm-c h3{margin:0 0 8px;color:#0f6f5c;font-size:17px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.cm-f{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #eef2f1;padding:8px 0;align-items:center;font-size:14px}.cm-f:last-child{border-bottom:0}.cm-f small{color:#5b6f6a}' +
      '.cm-dot{display:inline-block;width:12px;height:12px;border-radius:50%;background:var(--s);margin-right:8px;flex:0 0 12px}' +
      '.cm-p{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800;background:#eef6f3;color:#0f6f5c;margin:2px 3px 2px 0}.cm-p.r{background:#fdecea;color:#b42318}.cm-p.a{background:#fef5e7;color:#9a6200}' +
      '.cm-t{width:100%;border-collapse:collapse;font-size:13.5px}.cm-t th,.cm-t td{padding:6px;border-bottom:1px solid #eef2f1;text-align:left}.cm-t td.n{text-align:right}' +
      '.cm-frm{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.cm-frm label{font-size:12.5px;font-weight:700;color:#46615a;display:block}.cm-frm input,.cm-frm select,.cm-frm textarea{width:100%;box-sizing:border-box}' +
      '.cm-man{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}.cm-man div{background:#f1f8f5;border-radius:12px;padding:10px 12px}.cm-man b{color:#0f6f5c}.cm-man ul{margin:6px 0 0;padding-left:18px;font-size:14px;line-height:1.5}' +
      '#cmIni{width:100%;border:0;border-radius:20px;padding:16px 18px;margin:0 0 12px;cursor:pointer;color:#fff;text-align:left;font:inherit;background:linear-gradient(135deg,#123c33,#0f6f5c 55%,#13a37f);box-shadow:0 10px 26px #0f6f5c33;display:flex;gap:14px;align-items:center;flex-wrap:wrap}#cmIni .i{font-size:40px}#cmIni b{font-size:20px;display:block}#cmIni small{opacity:.92;font-size:13.5px}#cmIni .sm{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}#cmIni .sm span{background:#ffffff26;border-radius:20px;padding:4px 10px;font-weight:800;font-size:13px}' +
      '#cmNav{display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px 8px;border:0;border-radius:12px;padding:10px 12px;background:linear-gradient(135deg,#0f6f5c,#13a37f);color:#fff;font-weight:800;cursor:pointer;font-size:14.5px;text-align:left}' +
      '@media(max-width:640px){#cmDlg{padding:0}#cmDlg .cm-w{border-radius:0;min-height:100vh;padding:10px 8px 30px}.cm-g{grid-template-columns:1fr 1fr}.cm-b b.big{font-size:22px}.cm-b .det{font-size:12px}.cm-f{flex-wrap:wrap}}';
    document.head.appendChild(s);
  }
  const escK = ev => { if (ev.key === 'Escape' && !$('cmFrm')) cerrar(); };
  function cerrar() { const D = $('cmDlg'); if (D) D.remove(); document.removeEventListener('keydown', escK); }
  function ir(t) { cerrar(); try { irA(t); } catch (x) {} }

  async function datos(forzar) {
    if (!forzar && S.d && Date.now() - S.t < 60000) return S.d;
    const { data, error } = await sb.rpc('ger_mando'); if (error) throw error;
    S.d = data; S.t = Date.now(); return data;
  }

  /* ── semáforos de los 6 botones ── */
  function botones(d) {
    const p = d.pacientes || {}, c = d.caja || {}, ca = d.cartera || {}, q = d.calidad || {}, f = d.farmacia || {}, t = d.ttp || {};
    const tarde = horaBog() >= 12, nDia = tarde ? p.hoy : p.ult_n, fDia = tarde ? 'hoy' : 'el ' + fd(p.ult_fecha);
    const pct = q.aplica ? Math.round(q.cumple * 1000 / q.aplica) / 10 : null;
    const actasPend = (q.actas || []).filter(a => (a.faltan || []).length).length, firmasPend = (q.actas || []).reduce((s, a) => s + (a.faltan || []).length, 0);
    const caja = c.personas || [], cajaTot = caja.reduce((s, x) => s + Number(x.base || 0) + Number(x.efectivo || 0) - Number(x.gastos || 0), 0);
    return [
      { k: 'pac', t: '🧑‍⚕️ Pacientes', s: (p.sin_gestionar_2h > 0 || Number(nDia || 0) < 15) ? 'r' : p.sin_gestionar ? 'a' : 'v', v: (p.hoy || 0) + ' hoy',
        det: 'Atenciones de ayer: ' + (p.ayer || 0) + (p.ult_fecha ? ' · último día con atención (' + fd(p.ult_fecha) + '): ' + p.ult_n : '') + '<br>Citas de la página nuevas hoy: ' + (p.web_hoy || 0) + '<br>Citas sin gestionar: <b>' + (p.sin_gestionar || 0) + '</b> (' + (p.sin_gestionar_2h || 0) + ' con más de 2 horas)' + (Number(nDia || 0) < 15 ? '<br>⚠ Menos de 15 atenciones ' + e(fDia) : '') },
      { k: 'caja', t: '💵 Caja', s: (c.dias || []).length ? 'r' : 'v', v: (c.dias || []).length ? (c.dias.length + (c.dias.length === 1 ? ' día sin cuadrar' : ' días sin cuadrar')) : 'Al día',
        det: ((c.dias || []).length ? 'Desde el ' + fd(c.dias[0].fecha) + ' · ' : '') + caja.length + ' persona(s) con base' + '<br>Plata que debe haber en cajas: <b>' + pesos(cajaTot) + '</b><br>(base + efectivo − gastos desde la última base)' },
      ca.hay ? { k: 'car', t: '💳 Cartera (pagos)', s: ca.vencidas ? 'r' : ca.vence7 ? 'a' : 'v', v: pesos(ca.valor7),
        det: 'Vencidas: <b>' + (ca.vencidas || 0) + '</b> · vencen en 7 días: ' + (ca.vence7 || 0) + '<br>Total por pagar: ' + pesos(ca.total) + ' (' + (ca.abiertas || 0) + ' facturas)<br>Datos del ' + fd(ca.actualizado) + (dias(ca.actualizado) < -3 ? ' · ⚠ desactualizada' : '') }
        : { k: 'car', t: '💳 Cartera (pagos)', s: 'g', v: 'Sin datos', det: 'No hay cuentas por pagar cargadas en el 360.<br><u>Toque para cargar la cartera</u>' },
      { k: 'cal', t: '🏅 Calidad', s: (pct != null && pct < 60) || q.tareas_vencidas ? 'r' : (actasPend || (pct != null && pct < 85)) ? 'a' : 'v', v: pct == null ? '—' : String(pct).replace('.', ',') + ' %',
        det: 'Cumple ' + (q.cumple || 0) + ' de ' + (q.aplica || 0) + ' criterios que aplican<br>Actas en firma: <b>' + actasPend + '</b> (' + firmasPend + ' firmas pendientes)<br>Tareas de Calidad vencidas: <b>' + (q.tareas_vencidas || 0) + '</b>' },
      { k: 'far', t: '💊 Farmacia', s: (f.vencidos || f.pedidos24) ? 'r' : (f.vence60 || f.agotados) ? 'a' : 'v', v: (f.vencidos || 0) + ' vencidos',
        det: 'Lotes que vencen en 60 días: ' + (f.vence60 || 0) + '<br>Productos agotados: ' + (f.agotados || 0) + '<br>Pedidos sin despachar (+24 h): <b>' + (f.pedidos24 || 0) + '</b> (' + (f.pedidos24_ml || 0) + ' de Mercado Libre)' },
      { k: 'ttp', t: '🛒 Ventas en línea y TTP', s: (t.retirados_mes > t.nuevos_mes) ? 'r' : t.mora ? 'a' : 'v', v: (t.activos || 0) + ' activos',
        det: 'Cotizantes en mora: <b>' + (t.mora || 0) + '</b> · bloqueados: ' + (t.bloqueados || 0) + '<br>Nuevos este mes: ' + (t.nuevos_mes || 0) + ' · retirados: ' + (t.retirados_mes || 0) + '<br>Pedidos en línea sin despachar: ' + (f.pedidos24 || 0) }
    ];
  }

  /* ── detalle de cada botón ── */
  function detalle(k, d) {
    const p = d.pacientes || {}, c = d.caja || {}, ca = d.cartera || {}, q = d.calidad || {}, f = d.farmacia || {}, t = d.ttp || {};
    const bt = (t2, ir2) => '<button class="btn peq" data-cmir="' + ir2 + '">' + t2 + '</button>';
    if (k === 'pac') return '<h3>🧑‍⚕️ Citas por gestionar ' + bt('Ir a la agenda de citas', 'citas') + '</h3>' + ((p.lista || []).length ? '<table class="cm-t"><tr><th>Paciente</th><th>Servicio</th><th>Llegó por</th><th>Esperando</th></tr>' + p.lista.map(x => '<tr><td>' + e(x.paciente) + '</td><td>' + e(x.especialidad) + '</td><td>' + e(x.origen) + '</td><td><span class="cm-p ' + (x.horas > 2 ? 'r' : '') + '">' + e(x.horas > 48 ? Math.round(x.horas / 24) + ' días' : String(x.horas).replace('.', ',') + ' h') + '</span></td></tr>').join('') + '</table>' : '<p class="muted">No hay citas por gestionar. 👏</p>') +
      '<p class="muted" style="margin:8px 0 0">Atenciones: hoy ' + (p.hoy || 0) + ' · ayer ' + (p.ayer || 0) + '. La meta es 15 o más atenciones por día.</p>';
    if (k === 'caja') return '<h3>💵 Caja · cuadre y bases ' + bt('Ir a la liquidación diaria', 'liquida') + '</h3>' +
      ((c.dias || []).length ? '<div class="aviso mal"><b>Días sin cuadrar:</b> ' + c.dias.map(x => fd(x.fecha) + ' (' + x.personas.map(n => e(String(n).split(' ')[0])).join(', ') + ')').join(' · ') + '</div>' : '<div class="aviso ok">No hay días sin cuadrar.</div>') +
      '<table class="cm-t"><tr><th>Persona</th><th>Última base</th><th class="n">Base</th><th class="n">+ Efectivo</th><th class="n">− Gastos</th><th class="n">= Debe tener</th></tr>' + (c.personas || []).map(x => '<tr><td>' + e(x.nombre) + '</td><td>' + fd(x.desde) + '</td><td class="n">' + pesos(x.base) + '</td><td class="n">' + pesos(x.efectivo) + '</td><td class="n">' + pesos(x.gastos) + '</td><td class="n"><b>' + pesos(Number(x.base || 0) + Number(x.efectivo || 0) - Number(x.gastos || 0)) + '</b></td></tr>').join('') + '</table>' +
      '<p class="muted" style="margin:8px 0 0">Efectivo = facturas emitidas del 360 + pagos TTP en efectivo de cada persona desde su última base.</p>';
    if (k === 'car') return ca.hay ? '<h3>💳 Pagos vencidos y de los próximos 7 días ' + bt('Ir a cartera', 'cartera') + '</h3><table class="cm-t"><tr><th>Proveedor</th><th>Factura</th><th>Vence</th><th class="n">Saldo</th></tr>' + (ca.lista || []).map(x => '<tr><td>' + e(x.acreedor) + '</td><td>' + e(x.factura) + '</td><td><span class="cm-p ' + (dias(x.vence) < 0 ? 'r' : 'a') + '">' + fd(x.vence) + '</span></td><td class="n">' + pesos(x.saldo) + '</td></tr>').join('') + '</table><p class="muted" style="margin:8px 0 0">Datos actualizados el ' + fd(ca.actualizado) + '. Cada abono que se haga debe quedar registrado de inmediato.</p>'
      : '<h3>💳 Cartera</h3><p>No hay cuentas por pagar cargadas en el 360. ' + bt('Cargar la cartera', 'cartera') + '</p>';
    if (k === 'cal') return '<h3>🏅 Calidad ' + bt('Ir a Sistema de calidad', 'scal') + ' ' + bt('Actas de comités', 'oblig') + '</h3>' + actasHtml(q.actas) +
      '<h4 style="margin:12px 0 4px">Tareas de Calidad vencidas (' + (q.tareas_vencidas || 0) + ')</h4>' + ((q.tareas_lista || []).length ? q.tareas_lista.map(x => '<div class="cm-f"><span>' + e(x.titulo) + '<br><small>' + e(x.responsable || 'Sin responsable') + '</small></span><span class="cm-p r">' + fd(x.vence) + '</span></div>').join('') + ((q.tareas_vencidas || 0) > q.tareas_lista.length ? '<p class="muted">… y ' + (q.tareas_vencidas - q.tareas_lista.length) + ' más en Sistema de calidad.</p>' : '') : '<p class="muted">Ninguna vencida.</p>');
    if (k === 'far') return '<h3>💊 Farmacia ' + bt('Ir a farmacia', 'farmacia') + '</h3><h4 style="margin:4px 0">Vencidos y por vencer (60 días)</h4>' + ((f.lista_venc || []).length ? '<table class="cm-t"><tr><th>Producto</th><th>Lote</th><th>Vence</th><th class="n">Existencia</th></tr>' + f.lista_venc.map(x => '<tr><td>' + e(x.nombre) + '</td><td>' + e(x.lote) + '</td><td><span class="cm-p ' + (dias(x.vence) < 0 ? 'r' : 'a') + '">' + fd(x.vence) + '</span></td><td class="n">' + e(x.existen) + '</td></tr>').join('') + '</table>' : '<p class="muted">Nada vencido ni por vencer.</p>') +
      '<h4 style="margin:12px 0 4px">Agotados (' + (f.agotados || 0) + ')</h4><p style="margin:0">' + ((f.lista_agot || []).map(n => '<span class="cm-p a">' + e(n) + '</span>').join('') || '<span class="muted">Ninguno.</span>') + '</p>' +
      '<h4 style="margin:12px 0 4px">Pedidos de la página y Mercado Libre sin despachar (+24 h)</h4>' + ((f.pedidos_lista || []).length ? f.pedidos_lista.map(x => '<div class="cm-f"><span>Pedido ' + e(x.numero) + ' · ' + (x.canal === 'ML' ? 'Mercado Libre' : 'Página') + '</span><span>' + fd(x.fecha) + ' · ' + pesos(x.total) + '</span></div>').join('') : '<p class="muted">Ninguno.</p>');
    if (k === 'ttp') return '<h3>🛒 Ventas en línea y TTP ' + bt('Ir a usuarios TTP', 'ttp') + ' ' + bt('Pagos TTP en línea', 'pagosl') + '</h3><div class="cm-g">' + [['Cotizantes activos', t.activos], ['En mora', t.mora], ['Bloqueados', t.bloqueados], ['Nuevos este mes', t.nuevos_mes], ['Retirados este mes', t.retirados_mes], ['Pedidos en línea sin despachar', f.pedidos24]].map(x => '<div class="cm-c" style="margin:0"><small class="muted">' + x[0] + '</small><b style="display:block;font-size:24px;color:#0f6f5c">' + (x[1] || 0) + '</b></div>').join('') + '</div>';
    return '';
  }
  function actasHtml(L) {
    L = L || [];
    if (!L.length) return '<p class="muted">No hay actas esperando firmas.</p>';
    return L.map(a => '<div class="cm-f"><span><b>' + e(a.comite) + '</b> · ' + e(a.titulo || '') + '<br><small>Enviada el ' + fd(a.enviado || a.fecha) + ' · ' + a.firmadas + ' de ' + a.total + ' firmas</small><br>' + ((a.faltan || []).map(n => '<span class="cm-p a">✍️ ' + e(n) + '</span>').join('') || '<span class="cm-p">Todas firmadas</span>') + '</span></div>').join('');
  }

  /* firmas pendientes por persona, con recordatorio por WhatsApp (lo envía gerencia; queda la fecha en acta_firmantes.recordado_en) */
  const waNum = c => { let n = String(c || '').replace(/\D/g, ''); if (n.length === 10) n = '57' + n; return n.length >= 11 ? n : ''; };
  const waTxt = (nom, n) => 'Hola ' + String(nom || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase()) + ', tiene ' + n + (n === 1 ? ' acta' : ' actas') + ' de comités por firmar en el 360. Por favor entre a su pantalla, toque «✍️ Acta por firmar», léala completa y fírmela. Gracias. Gerencia AMI SALUD IPS';
  function firmasPersonas(L) {
    L = L || [];
    if (!L.length) return '<p class="muted">Nadie tiene firmas pendientes. 👏</p>';
    return L.map(p => '<div class="cm-f"><span><b>' + e(p.nombre) + '</b><br><small>' + p.n + (p.n === 1 ? ' acta por firmar' : ' actas por firmar') + (p.recordado ? ' · recordado el ' + e(new Date(p.recordado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })) : '') + (waNum(p.celular) ? '' : ' · sin celular registrado') + '</small></span>' +
      '<a class="btn peq" style="text-decoration:none;background:#25a35a" target="_blank" rel="noopener" data-cmwa="' + p.personal_id + '" href="https://wa.me/' + waNum(p.celular) + '?text=' + encodeURIComponent(waTxt(p.nombre, p.n)) + '">📲 Recordar por WhatsApp</a></div>').join('');
  }
  async function recordado(id) {
    const r = await sb.rpc('acta_recordar', { p_personal: id }); if (r.error) return T('No se pudo anotar el recordatorio: ' + err(r.error));
    const L = ((S.d || {}).calidad || {}).firmas_personas || [], p = L.find(x => x.personal_id === id); if (p) p.recordado = new Date().toISOString();
    T('📲 Recordatorio anotado (' + r.data + ' acta' + (r.data === 1 ? '' : 's') + ')'); if ($('cmFir')) { const h = $('cmFir'); h.innerHTML = '<h3>✍️ Firmas pendientes de actas <button class="btn peq" data-cmir="oblig">Ir a actas de comités</button></h3>' + firmasPersonas(L) + '<h4 style="margin:12px 0 4px">Por acta</h4>' + actasHtml(((S.d || {}).calidad || {}).actas); enlazar(h); }
  }

  /* ── calendario de obligaciones ── */
  function semObl(o) {
    if (o.estado === 'HECHO') return ['v', '✔ Hecho'];
    if (!o.proximo_vence) return ['a', 'Confirmar fecha'];
    const n = dias(o.proximo_vence), av = o.aviso_dias == null ? 5 : o.aviso_dias;
    if (n < 0) return ['r', 'Vencida hace ' + (-n) + ' d'];
    if (n === 0) return ['r', 'Vence hoy'];
    if (n <= av) return ['a', 'Vence en ' + n + ' d'];
    return ['v', 'Faltan ' + n + ' d'];
  }
  function oblHtml() {
    const L = S.obl.slice().sort((a, b) => (a.estado === 'HECHO') - (b.estado === 'HECHO') || String(a.proximo_vence || '9999').localeCompare(String(b.proximo_vence || '9999')));
    return '<h3>📅 Calendario de obligaciones <button class="btn peq" id="cmOblN">＋ Agregar</button></h3>' + (L.length ? L.map(o => { const s = semObl(o);
      return '<div class="cm-f" style="--s:' + COL[s[0]] + '"><span style="display:flex;align-items:flex-start"><i class="cm-dot" style="margin-top:4px"></i><span><b>' + e(o.nombre) + '</b><br><small>' + e([o.entidad, o.frecuencia, o.responsable].filter(Boolean).join(' · ')) + (o.ultima_vez ? ' · última vez ' + fd(o.ultima_vez) : '') + '</small>' + (o.nota ? '<br><small>📝 ' + e(o.nota) + '</small>' : '') + (o.enlace && /^https:\/\//.test(o.enlace) ? '<br><small><a href="' + e(o.enlace) + '" target="_blank" rel="noopener">Abrir enlace</a></small>' : '') + '</span></span>' +
        '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="cm-p ' + (s[0] === 'r' ? 'r' : s[0] === 'a' ? 'a' : '') + '">' + e(s[1]) + '</span><small>' + (o.proximo_vence ? fl(o.proximo_vence) : '') + '</small>' + (o.estado !== 'HECHO' ? '<button class="btn peq" data-cmoh="' + o.id + '">✔ Hecho</button>' : '') + '<button class="btn sec peq" data-cmoe="' + o.id + '">✏️</button></span></div>'; }).join('') : '<p class="muted">No hay obligaciones registradas.</p>');
  }
  async function oblHecho(id) {
    const o = S.obl.find(x => x.id === id); if (!o) return;
    const h = hoyISO(), upd = { ultima_vez: h, actualizado: new Date().toISOString() };
    if (['mensual', 'trimestral', 'anual', 'diaria'].indexOf(o.frecuencia) < 0) upd.estado = 'HECHO';
    else { let n = o.proximo_vence || h; do { n = sumar(n, o.frecuencia); } while (n <= h); upd.proximo_vence = n; upd.estado = 'PENDIENTE'; }
    const { error } = await sb.from('ger_obligaciones').update(upd).eq('id', id);
    if (error) return T('No se pudo guardar: ' + err(error));
    T(upd.estado === 'HECHO' ? '✔ Marcada como hecha' : '✔ Hecha. Próximo vencimiento: ' + fd(upd.proximo_vence), 5000); await recargarListas();
  }
  function formulario(titulo, campos, val, guardar) {
    const D = document.createElement('div'); D.id = 'cmFrm'; D.setAttribute('role', 'dialog'); D.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:97;display:grid;place-items:center;padding:10px';
    D.innerHTML = '<div class="cm-c" style="max-width:620px;width:100%;max-height:92vh;overflow:auto;margin:0"><h3>' + e(titulo) + '</h3><div class="cm-frm">' + campos.map(c => '<div' + (c.ancho ? ' style="grid-column:1/-1"' : '') + '><label for="cmF_' + c.k + '">' + e(c.l) + '</label>' +
      (c.op ? '<select id="cmF_' + c.k + '">' + c.op.map(o => '<option' + (String(val[c.k] == null ? c.def || '' : val[c.k]) === String(o) ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>'
        : c.area ? '<textarea id="cmF_' + c.k + '" rows="3">' + e(val[c.k] || '') + '</textarea>'
          : '<input id="cmF_' + c.k + '" type="' + (c.t || 'text') + '" value="' + e(val[c.k] == null ? (c.def == null ? '' : c.def) : val[c.k]) + '"' + (c.t === 'number' ? ' min="0"' : '') + '>') + '</div>').join('') + '</div>' +
      '<div id="cmFMsg" style="color:#b42318;min-height:18px;font-size:13px;margin-top:6px"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="cmFOk">Guardar</button><button class="btn sec" id="cmFNo">Cancelar</button></div></div>';
    document.body.appendChild(D);
    $('cmFNo').onclick = () => D.remove();
    $('cmFOk').onclick = async () => {
      const v = {}; campos.forEach(c => { let x = $('cmF_' + c.k).value.trim(); if (c.t === 'number') x = x === '' ? null : Number(x); if (x === '') x = null; v[c.k] = x; });
      const req = campos.find(c => c.req && !v[c.k]); if (req) { $('cmFMsg').textContent = 'Falta: ' + req.l; return; }
      $('cmFOk').disabled = true;
      try { await guardar(v); D.remove(); } catch (x) { $('cmFMsg').textContent = 'No se pudo guardar: ' + err(x); $('cmFOk').disabled = false; }
    };
  }
  function oblEditar(id) {
    const o = id ? S.obl.find(x => x.id === id) : {};
    formulario(id ? 'Editar obligación' : 'Nueva obligación', [
      { k: 'nombre', l: 'Qué hay que hacer', req: 1, ancho: 1 }, { k: 'categoria', l: 'Categoría (impuestos, reportes…)' }, { k: 'entidad', l: 'Entidad' },
      { k: 'frecuencia', l: 'Cada cuánto', op: FRECS, def: 'mensual' }, { k: 'proximo_vence', l: 'Próximo vencimiento', t: 'date' },
      { k: 'aviso_dias', l: 'Avisar con cuántos días', t: 'number', def: 5 }, { k: 'responsable', l: 'Responsable' },
      { k: 'estado', l: 'Estado', op: ['PENDIENTE', 'HECHO'], def: 'PENDIENTE' }, { k: 'ultima_vez', l: 'Última vez que se hizo', t: 'date' },
      { k: 'enlace', l: 'Enlace (opcional, https://…)', ancho: 1 }, { k: 'nota', l: 'Nota', area: 1, ancho: 1 }], o || {}, async v => {
      if (v.aviso_dias == null) v.aviso_dias = 5; v.actualizado = new Date().toISOString();
      const r = id ? await sb.from('ger_obligaciones').update(v).eq('id', id) : await sb.from('ger_obligaciones').insert(v);
      if (r.error) throw r.error; T('✔ Guardada'); await recargarListas();
    });
  }

  /* ── pendientes de gerencia ── */
  function penHtml() {
    const resp = [...new Set(S.pen.map(x => x.responsable || 'Sin responsable'))].sort();
    let L = S.pen.filter(x => S.fPen === 'TODOS' ? true : S.fPen === 'HECHOS' ? x.estado === 'HECHO' : x.estado !== 'HECHO');
    if (S.fResp) L = L.filter(x => (x.responsable || 'Sin responsable') === S.fResp);
    L.sort((a, b) => (a.estado === 'HECHO') - (b.estado === 'HECHO') || (a.prioridad || 9) - (b.prioridad || 9) || String(a.vence || '9999').localeCompare(String(b.vence || '9999')) || a.id - b.id);
    const abiertos = S.pen.filter(x => x.estado !== 'HECHO').length;
    return '<h3>📌 Pendientes de gerencia (' + abiertos + ' abiertos) <button class="btn peq" id="cmPenN">＋ Agregar</button></h3>' +
      '<div class="chips" style="margin-bottom:8px">' + [['ABIERTOS', 'Abiertos'], ['HECHOS', 'Hechos'], ['TODOS', 'Todos']].map(x => '<button class="chip"' + (S.fPen === x[0] ? ' style="background:#0f6f5c;color:#fff;border-color:#0f6f5c"' : '') + ' data-cmpf="' + x[0] + '">' + x[1] + '</button>').join('') +
      '<select id="cmPenR" style="width:auto;padding:6px 10px;border-radius:20px"><option value="">Todos los responsables</option>' + resp.map(r => '<option' + (S.fResp === r ? ' selected' : '') + '>' + e(r) + '</option>').join('') + '</select></div>' +
      (L.length ? L.map(x => { const n = dias(x.vence), cl = x.estado === 'HECHO' ? 'v' : (n != null && n < 0) || x.prioridad === 1 ? 'r' : x.estado === 'EN CURSO' || (n != null && n <= 3) ? 'a' : 'v';
        return '<div class="cm-f" style="--s:' + COL[cl] + '"><span style="display:flex;align-items:flex-start"><i class="cm-dot" style="margin-top:4px"></i><span><b' + (x.estado === 'HECHO' ? ' style="text-decoration:line-through;color:#6b7f7a"' : '') + '>' + e(x.titulo) + '</b><br><small>' + e(x.responsable || 'Sin responsable') + ' · prioridad ' + (x.prioridad || '—') + (x.vence ? ' · vence ' + fd(x.vence) : '') + (x.hecho_en ? ' · hecho el ' + fd(x.hecho_en) : '') + '</small>' + (x.detalle ? '<br><small>📝 ' + e(x.detalle) + '</small>' : '') + '</span></span>' +
          '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="cm-p ' + (x.estado === 'EN CURSO' ? 'a' : '') + '">' + e(x.estado) + '</span>' + (x.estado === 'PENDIENTE' ? '<button class="btn sec peq" data-cmpc="' + x.id + '">▶ En curso</button>' : '') + (x.estado !== 'HECHO' ? '<button class="btn peq" data-cmph="' + x.id + '">✔ Hecho</button>' : '') + '<button class="btn sec peq" data-cmpe="' + x.id + '">✏️</button></span></div>'; }).join('') : '<p class="muted">Nada en esta lista.</p>');
  }
  async function penEstado(id, est) {
    const { error } = await sb.from('ger_pendientes').update({ estado: est, hecho_en: est === 'HECHO' ? new Date().toISOString() : null }).eq('id', id);
    if (error) return T('No se pudo guardar: ' + err(error));
    T(est === 'HECHO' ? '✔ Pendiente cumplido' : '▶ Quedó en curso'); await recargarListas();
  }
  function penEditar(id) {
    const o = id ? S.pen.find(x => x.id === id) : {};
    formulario(id ? 'Editar pendiente' : 'Nuevo pendiente', [
      { k: 'titulo', l: 'Qué hay que hacer', req: 1, ancho: 1 }, { k: 'responsable', l: 'Responsable' },
      { k: 'prioridad', l: 'Prioridad (1 alta, 2 media, 3 baja)', op: [1, 2, 3], def: 2 }, { k: 'vence', l: 'Para cuándo', t: 'date' },
      { k: 'estado', l: 'Estado', op: ['PENDIENTE', 'EN CURSO', 'HECHO'], def: 'PENDIENTE' }, { k: 'origen', l: 'De dónde salió' },
      { k: 'detalle', l: 'Detalle', area: 1, ancho: 1 }], o || {}, async v => {
      v.prioridad = Number(v.prioridad) || 2; v.hecho_en = v.estado === 'HECHO' ? (o && o.hecho_en) || new Date().toISOString() : null;
      const r = id ? await sb.from('ger_pendientes').update(v).eq('id', id) : await sb.from('ger_pendientes').insert(v);
      if (r.error) throw r.error; T('✔ Guardado'); await recargarListas();
    });
  }

  /* ── tareas del personal ── */
  function tareasHtml(L) {
    L = L || [];
    return '<h3>✅ Tareas del personal <button class="btn peq" data-cmir="tareas">Ir a tareas</button></h3>' + (L.length ? '<table class="cm-t"><tr><th>Responsable</th><th class="n">Abiertas</th><th class="n">Vencidas</th><th class="n">Para hoy</th></tr>' + L.map(x => '<tr><td>' + e(x.responsable) + '</td><td class="n">' + x.abiertas + '</td><td class="n">' + (x.vencidas ? '<span class="cm-p r">' + x.vencidas + '</span>' : '0') + '</td><td class="n">' + (x.hoy ? '<span class="cm-p a">' + x.hoy + '</span>' : '0') + '</td></tr>').join('') + '</table>' : '<p class="muted">El personal no tiene tareas abiertas.</p>');
  }
  const MANUAL = '<h3>📘 Manual de gerencia · la clínica se maneja con estos botones</h3><div class="cm-man">' +
    '<div><b>☀️ Todos los días (15 minutos)</b><ul><li>Leer el auditor y el resumen del día.</li><li>Aprobar el cuadre de ayer y entregar las bases.</li><li>Asignar las citas por gestionar.</li><li>Resolver solo lo que está en rojo.</li></ul></div>' +
    '<div><b>📅 Cada semana (lunes)</b><ul><li>Pagos de la semana.</li><li>Captación de pacientes por canal y publicidad.</li><li>Tareas del personal.</li><li>Mercado Libre y la página.</li></ul></div>' +
    '<div><b>🗓️ Cada mes (primer lunes)</b><ul><li>Resultados por negocio.</li><li>Nómina, PILA e impuestos.</li><li>Informe de Calidad y comités.</li><li>Usuarios TTP.</li><li>Máximo tres decisiones.</li></ul></div></div>';

  async function recargarListas() {
    const [o, p] = await Promise.all([sb.from('ger_obligaciones').select('*').order('proximo_vence', { ascending: true, nullsFirst: false }), sb.from('ger_pendientes').select('*').order('prioridad').order('id')]);
    if (o.error) throw o.error; if (p.error) throw p.error;
    S.obl = o.data || []; S.pen = p.data || [];
    if ($('cmObl')) { $('cmObl').innerHTML = oblHtml(); enlazar($('cmObl')); }
    if ($('cmPen')) { $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); }
  }
  function enlazar(r) {
    r.querySelectorAll('[data-cmir]').forEach(b => b.onclick = () => ir(b.dataset.cmir));
    r.querySelectorAll('[data-cmwa]').forEach(a => a.onclick = () => { setTimeout(() => recordado(+a.dataset.cmwa), 300); });
    r.querySelectorAll('[data-cmoh]').forEach(b => b.onclick = () => oblHecho(+b.dataset.cmoh));
    r.querySelectorAll('[data-cmoe]').forEach(b => b.onclick = () => oblEditar(+b.dataset.cmoe));
    r.querySelectorAll('[data-cmph]').forEach(b => b.onclick = () => penEstado(+b.dataset.cmph, 'HECHO'));
    r.querySelectorAll('[data-cmpc]').forEach(b => b.onclick = () => penEstado(+b.dataset.cmpc, 'EN CURSO'));
    r.querySelectorAll('[data-cmpe]').forEach(b => b.onclick = () => penEditar(+b.dataset.cmpe));
    r.querySelectorAll('[data-cmpf]').forEach(b => b.onclick = () => { S.fPen = b.dataset.cmpf; $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); });
    const sr = r.querySelector('#cmPenR'); if (sr) sr.onchange = () => { S.fResp = sr.value; $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); };
    const on = r.querySelector('#cmOblN'); if (on) on.onclick = () => oblEditar(null);
    const pn = r.querySelector('#cmPenN'); if (pn) pn.onclick = () => penEditar(null);
  }

  window.cmAbrir = async function (forzar) {
    if (!esGer()) return T('El Centro de mando es solo para gerencia.');
    css(); let D = $('cmDlg');
    if (!D) { D = document.createElement('div'); D.id = 'cmDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Centro de mando de gerencia'); document.body.appendChild(D); document.addEventListener('keydown', escK); }
    D.innerHTML = '<div class="cm-w"><div class="cm-top"><div><h2>🧭 Centro de mando de gerencia</h2><small>' + e(new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + ' · verde bien, amarillo revisar, rojo actuar hoy</small></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn peq" style="text-decoration:none;background:#1d4ed8" target="_blank" rel="noopener" href="https://web.sispro.gov.co/" title="Portal SISPRO / PISIS del Ministerio de Salud (la clave la escribe gerencia)">🏛️ Ingresar a SISPRO</a><button id="cmAct">↻ Actualizar</button><button id="cmX">✖ Cerrar</button></div></div><div id="cmCuerpo"><p class="muted">Cargando…</p></div></div>';
    $('cmX').onclick = cerrar; $('cmAct').onclick = () => window.cmAbrir(true);
    let d; try { d = await datos(forzar); } catch (x) { $('cmCuerpo').innerHTML = '<div class="aviso mal">No se pudieron leer los datos: ' + e(err(x)) + '</div>'; return; }
    if (!$('cmCuerpo')) return;
    const B = botones(d);
    $('cmCuerpo').innerHTML = '<div class="cm-g">' + B.map(b => '<button class="cm-b" data-cmb="' + b.k + '" style="--s:' + COL[b.s] + '"><h4><span>' + b.t + '</span><span class="sem">' + SEMT[b.s] + '</span></h4><b class="big">' + e(b.v) + '</b><div class="det">' + b.det + '</div></button>').join('') + '</div>' +
      '<div class="cm-c" id="cmDet" style="display:none"></div>' +
      '<div class="cm-c" id="cmObl"><p class="muted">Cargando obligaciones…</p></div>' +
      '<div class="cm-c" id="cmPen"><p class="muted">Cargando pendientes…</p></div>' +
      '<div class="cm-c" id="cmTar">' + tareasHtml(d.tareas) + '</div>' +
      '<div class="cm-c" id="cmFir"><h3>✍️ Firmas pendientes de actas <button class="btn peq" data-cmir="oblig">Ir a actas de comités</button></h3>' + firmasPersonas((d.calidad || {}).firmas_personas) + '<h4 style="margin:12px 0 4px">Por acta</h4>' + actasHtml((d.calidad || {}).actas) + '</div>' +
      '<div class="cm-c" id="cmMan">' + MANUAL + '</div>' +
      '<p class="muted" style="text-align:center;font-size:12px">Datos calculados ' + e(new Date(d.calculado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })) + '</p>';
    enlazar($('cmCuerpo'));
    $('cmCuerpo').querySelectorAll('[data-cmb]').forEach(b => b.onclick = () => {
      const k = b.dataset.cmb, det = $('cmDet');
      if (k === 'car' && !(d.cartera || {}).hay) return ir('cartera');
      if (S.abierto === k) { S.abierto = null; det.style.display = 'none'; b.classList.remove('on'); return; }
      S.abierto = k; $('cmCuerpo').querySelectorAll('[data-cmb]').forEach(x => x.classList.toggle('on', x === b));
      det.innerHTML = detalle(k, d); det.style.display = ''; enlazar(det); if (det.scrollIntoView) det.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    S.abierto = null;
    try { await recargarListas(); } catch (x) { if ($('cmObl')) $('cmObl').innerHTML = '<div class="aviso mal">No se pudieron leer las obligaciones y pendientes: ' + e(err(x)) + '</div>'; }
  };

  /* ── primer cuadro en «Inicio» de gerencia y botón arriba del menú ── */
  async function cuadroInicio() {
    if (!esGer()) { const v = $('cmIni'); if (v) v.remove(); const n = $('cmNav'); if (n) n.remove(); return; }
    css();
    const tabs = $('tabs'); if (tabs && !$('cmNav')) { const n = document.createElement('button'); n.id = 'cmNav'; n.type = 'button'; n.innerHTML = '🧭 Centro de mando'; n.onclick = () => window.cmAbrir(); tabs.parentNode.insertBefore(n, tabs); }
    const ini = $('t-inicio'); if (!ini || ini.classList.contains('oculto')) return;
    let b = $('cmIni');
    if (!b) { b = document.createElement('button'); b.id = 'cmIni'; b.type = 'button'; b.onclick = () => window.cmAbrir(); b.innerHTML = '<span class="i">🧭</span><span><b>Centro de mando de gerencia</b><small>Pacientes, caja, cartera, calidad, farmacia, TTP, obligaciones y pendientes en una sola pantalla.</small></span><span class="sm" id="cmIniSm"><span>Cargando…</span></span>'; }
    if (ini.firstElementChild !== b) ini.insertAdjacentElement('afterbegin', b);
    if (b.dataset.t && Date.now() - Number(b.dataset.t) < 60000) return;
    b.dataset.t = String(Date.now());
    try {
      const d = await datos(), B = botones(d), n = s => B.filter(x => x.s === s).length;
      const sm = $('cmIniSm'); if (sm) sm.innerHTML = '<span>🔴 ' + n('r') + ' en rojo</span><span>🟡 ' + n('a') + '</span><span>🟢 ' + n('v') + '</span>';
    } catch (x) { const sm = $('cmIniSm'); if (sm) sm.innerHTML = '<span>Toque para abrir</span>'; }
  }
  setInterval(cuadroInicio, 2000);
})();
