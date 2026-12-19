/* AMI SALUD 360 Nube · LIQUIDACIÓN DIARIA AUTOMÁTICA (11 dic 2026)
   Por trabajadora y por día: factura por factura (Manager · pagodet), forma de pago (360 viejo / nube), pagos TTP, base, gastos,
   cuenta final y cruces. Gerencia ve todas y marca LIQUIDADO; cada trabajadora ve solo la suya.
   Usa de index.html: sb, YO, $, esc, pesos, toast, hoyISO, msg. El cálculo y los permisos están en la base (funciones liq_*). */
(function () {
  const L = { fecha: null, d: null, abiertos: {} };
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const ger = () => YO && YO.rol === 'GERENCIA';
  const ayer = () => new Date(Date.now() - 5 * 3600e3 - 864e5).toISOString().slice(0, 10);
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const diaTxt = f => { const d = new Date(f + 'T12:00:00'); return DIAS[d.getDay()] + ' ' + fec(f); };

  function estilos() {
    if (document.getElementById('liqCss')) return;
    const s = document.createElement('style'); s.id = 'liqCss';
    s.textContent = '.lq-dias{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.lq-dias button{border:1px solid #c9d8d4;background:#fff;border-radius:12px;padding:6px 10px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}.lq-dias button.on{border-color:var(--v);box-shadow:0 0 0 2px var(--v) inset}.lq-dias button.ok{background:#e0f5ec;color:#0f6f5c}.lq-dias button.mod{background:#fff3dd;color:#8a5200}' +
      '.lq-card{border-left:6px solid #c9d8d4}.lq-card.LIQUIDADO{border-left-color:#13a37f;background:#f3fbf7}.lq-card.MODIFICADO{border-left-color:#e87a1e;background:#fffaf2}' +
      '.lq-cab{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;cursor:pointer}.lq-cab h3{margin:0;color:var(--v)}.lq-est{border-radius:12px;padding:3px 10px;font-size:12.5px;font-weight:800}.lq-est.LIQUIDADO{background:#13a37f;color:#fff}.lq-est.PENDIENTE{background:#eef2f1;color:#456}.lq-est.MODIFICADO{background:#e87a1e;color:#fff}' +
      '.lq-cuenta{display:grid;grid-template-columns:1fr auto;gap:2px 16px;max-width:520px;font-size:15px;margin:8px 0}.lq-cuenta .r{text-align:right;font-variant-numeric:tabular-nums}.lq-cuenta .tot{font-weight:800;font-size:19px;color:var(--v);border-top:2px solid var(--v);padding-top:4px}.lq-cuenta .m{color:#c0392b}' +
      '.lq-t{overflow-x:auto}.lq-t td.n,.lq-t th.n{text-align:right;white-space:nowrap}.lq-t td{font-size:13.5px}.lq-al{display:inline-block;background:#fde3e0;color:#c0392b;border-radius:8px;padding:1px 7px;font-size:11.5px;font-weight:700;margin:2px 2px 0 0}.lq-ok{display:inline-block;background:#e0f5ec;color:#0f6f5c;border-radius:8px;padding:1px 7px;font-size:11.5px;font-weight:700}' +
      '.lq-it{font-size:12px;color:var(--g)}.lq-sec{margin:14px 0 6px;color:var(--v);font-size:15px}.lq-res td,.lq-res th{white-space:nowrap}.lq-btns{display:flex;gap:6px;flex-wrap:wrap}' +
      '@media(max-width:640px){.lq-cuenta{font-size:14px}.lq-t td,.lq-t th{font-size:12px;padding:5px 3px}.lq-cab h3{font-size:16px}}';
    document.head.appendChild(s);
  }

  function marco() {
    const sec = $('t-liquida'); if (!sec || sec.dataset.lq === '1') return; sec.dataset.lq = '1';
    sec.innerHTML = '<div class="card" style="background:linear-gradient(135deg,#0f5d5e,#1d8a7a);color:#fff;border:0"><h2 style="margin:0">🧾 ' + (ger() ? 'Liquidación diaria del personal' : 'Mi liquidación diaria') + '</h2><p style="margin:4px 0 0;opacity:.9">Se calcula sola: factura por factura, forma de pago, pagos TTP, base, gastos y lo que hay que entregar.' + (ger() ? '' : ' Solo usted ve la suya.') + '</p></div>' +
      '<div class="card"><div class="grid g3" style="align-items:end"><div><label>Día</label><input type="date" id="lqF" max="' + hoyISO() + '"></div><div class="lq-btns"><button class="btn sec peq" id="lqAnt">◀ Día anterior</button><button class="btn sec peq" id="lqSig">Día siguiente ▶</button></div><div class="lq-btns"><button class="btn sec peq" id="lqRec">↻ Recalcular</button></div></div><div class="lq-dias" id="lqDias" style="margin-top:10px"></div><div id="lqCopia"></div></div>' +
      '<div id="lqAvisos"></div><div id="lqResumen"></div><div id="lqLista"></div>';
    $('lqF').onchange = () => cargar($('lqF').value);
    $('lqAnt').onclick = () => cargar(mover(-1)); $('lqSig').onclick = () => { const f = mover(1); if (f <= hoyISO()) cargar(f); };
    $('lqRec').onclick = () => cargar(L.fecha, true);
  }
  const mover = n => { const d = new Date(L.fecha + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  async function cargar(f, recalcular) {
    L.fecha = f || L.fecha || ayer(); $('lqF').value = L.fecha;
    $('lqLista').innerHTML = '<div class="card"><p class="muted">Calculando la liquidación del ' + diaTxt(L.fecha) + '…</p></div>'; $('lqResumen').innerHTML = '';
    const { data, error } = await sb.rpc('liq_dia', { p_fecha: L.fecha, p_recalcular: !!recalcular });
    if (error) { $('lqLista').innerHTML = '<div class="aviso mal">No se pudo cargar: ' + esc(error.message) + '</div>'; return; }
    L.d = data; pintar();
  }

  function pintar() {
    const d = L.d, filas = d.filas || [];
    // Días recientes
    $('lqDias').innerHTML = (d.dias || []).map(x => '<button data-f="' + x.fecha + '" class="' + (x.fecha === L.fecha ? 'on ' : '') + (x.mod ? 'mod' : x.liq && x.liq === x.n ? 'ok' : '') + '">' + diaTxt(x.fecha) + (x.liq === x.n ? ' ✔' : x.mod ? ' ⚠' : '') + '</button>').join('');
    $('lqDias').querySelectorAll('button').forEach(b => b.onclick = () => cargar(b.dataset.f));
    // Copia de Manager usada
    const corte = String(d.corte_manager || '').replace('T', ' ').slice(0, 16), cf = d.carga && d.carga.copia_fecha ? fec(d.carga.copia_fecha) + ' ' + String(d.carga.copia_fecha).slice(11, 16) : ''; /* la hora de la copia viene en hora local */
    const incompleta = corte && L.fecha >= corte.slice(0, 10);
    $('lqCopia').innerHTML = d.fuente === '360' ? '<div class="aviso info" style="margin-bottom:0">🧾 Calculada con las facturas del 360.' + (d.calculo && d.calculo.ok === false ? ' <b>Error al calcular:</b> ' + esc(d.calculo.error || '') : '') + '</div>' : '<div class="aviso ' + (incompleta ? 'nar' : 'info') + '" style="margin-bottom:0">📥 Copia de Manager usada' + (cf ? ': ' + esc(cf) : '') + ' · facturas hasta ' + esc(corte) + '.' + (incompleta ? ' <b>La liquidación de este día está incompleta</b> hasta la próxima copia de Manager.' : '') + (d.calculo && d.calculo.ok === false ? ' <b>Error al calcular:</b> ' + esc(d.calculo.error || '') : '') + '</div>';
    // Avisos a gerencia
    const av = d.avisos || [];
    $('lqAvisos').innerHTML = ger() && av.length ? '<div class="card" style="border-left:6px solid #e87a1e"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;color:#b35c00">⚠ Días ya liquidados que cambiaron (' + av.length + ')</h3><button class="btn sec peq" id="lqAvTodos">Marcar todos como vistos</button></div>' + av.map(a => '<div class="aviso nar" style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span>' + esc(a.detalle) + ' <span class="muted">(' + new Date(a.creado).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + ')</span></span><span class="lq-btns"><button class="btn sec peq" data-ir="' + a.fecha + '">Ver</button><button class="btn sec peq" data-av="' + a.id + '">Visto</button></span></div>').join('') + '</div>' : '';
    if ($('lqAvTodos')) $('lqAvTodos').onclick = async () => { await sb.rpc('liq_aviso_visto', { p_id: null }); cargar(L.fecha); };
    $('lqAvisos').querySelectorAll('[data-av]').forEach(b => b.onclick = async () => { await sb.rpc('liq_aviso_visto', { p_id: +b.dataset.av }); cargar(L.fecha); });
    $('lqAvisos').querySelectorAll('[data-ir]').forEach(b => b.onclick = () => cargar(b.dataset.ir));
    // Pagos TTP del día: siempre visibles (los del 360 viejo sin cajero quedan para asignar)
    { const T = [].concat(...filas.map(f => ((f.datos && f.datos.ttp) || []).map(x => Object.assign({ quien: f.cajero === 'GENERAL' ? '' : f.nombre }, x)))), sinC = T.filter(x => !x.quien), tot = T.reduce((s, x) => s + (Number(x.valor) || 0), 0);
      $('lqAvisos').insertAdjacentHTML('beforeend', '<div class="aviso ' + (sinC.length && ger() ? 'nar' : 'info') + '" style="margin-top:8px">💳 <b>Pagos TTP del día: ' + T.length + '</b> · ' + pesos(tot) +
        (T.length ? ' · ' + (T.length - sinC.length) + ' cargado(s) a quien los registró' + (sinC.length ? ' · <b>' + sinC.length + ' sin cajero</b> (360 viejo o sin usuario): ' + (ger() ? 'ábralos en «Sin cajero» y use «Asignar a…».' : 'gerencia los asigna.') : '') : ' · no hay pagos TTP registrados este día.') + '</div>'); }
    // Resumen (gerencia)
    if (ger() && filas.length) {
      const S = k => filas.reduce((s, f) => s + (Number(f.resumen[k]) || 0), 0);
      $('lqResumen').innerHTML = '<div class="card lq-t"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">Resumen del ' + diaTxt(L.fecha) + '</h3><div class="lq-btns"><button class="btn sec peq" id="lqXlsT">⬇ Excel del día</button><button class="btn sec peq" id="lqPdfT">🖨 PDF del día</button></div></div><table class="lq-res" style="margin-top:8px"><tr><th>Trabajadora</th><th class="n">FVE</th><th class="n">Total FVE</th><th class="n">Efectivo a entregar</th><th class="n">Transferencias</th><th class="n">TTP</th><th class="n">Gastos</th><th class="n">ING Famisalud</th><th class="n">Alertas</th><th>Estado</th></tr>' +
        filas.map(f => { const r = f.resumen; return '<tr><td><a href="#" data-ver="' + esc(f.cajero) + '"><b>' + esc(f.nombre) + '</b></a></td><td class="n">' + (r.facturas_fve || 0) + '</td><td class="n">' + pesos(r.total_fve) + '</td><td class="n"><b>' + pesos(r.efectivo_entregar) + '</b></td><td class="n">' + pesos(r.transferencias) + '</td><td class="n">' + pesos((r.ttp_efectivo || 0) + (r.ttp_transferencia || 0)) + '</td><td class="n">' + pesos(r.gastos) + '</td><td class="n">' + pesos(r.ing_total) + '</td><td class="n">' + (r.alertas ? '<span class="lq-al">' + r.alertas + '</span>' : '<span class="lq-ok">0</span>') + '</td><td><span class="lq-est ' + f.estado + '">' + f.estado + '</span></td></tr>'; }).join('') +
        '<tr><th>Total</th><th class="n">' + S('facturas_fve') + '</th><th class="n">' + pesos(S('total_fve')) + '</th><th class="n">' + pesos(S('efectivo_entregar')) + '</th><th class="n">' + pesos(S('transferencias')) + '</th><th class="n">' + pesos(S('ttp_efectivo') + S('ttp_transferencia')) + '</th><th class="n">' + pesos(S('gastos')) + '</th><th class="n">' + pesos(S('ing_total')) + '</th><th class="n">' + S('alertas') + '</th><th></th></tr></table></div>';
      $('lqResumen').querySelectorAll('[data-ver]').forEach(a => a.onclick = e => { e.preventDefault(); L.abiertos[a.dataset.ver] = true; pintarLista(); const el = document.getElementById('lq-' + a.dataset.ver.replace(/\W/g, '_')); if (el) el.scrollIntoView({ behavior: 'smooth' }); });
      $('lqXlsT').onclick = () => excelDia(filas); $('lqPdfT').onclick = () => pdf(filas);
    } else $('lqResumen').innerHTML = '';
    pintarLista();
  }

  function pintarLista() {
    const filas = L.d.filas || [];
    if (!filas.length) { $('lqLista').innerHTML = '<div class="card"><p class="muted">' + (ger() ? 'No hay movimientos para este día.' : 'No tiene facturas registradas este día.') + '</p></div>'; return; }
    if (!ger() && filas.length === 1) L.abiertos[filas[0].cajero] = true;
    $('lqLista').innerHTML = filas.map(tarjeta).join('');
    filas.forEach(f => enlazar(f));
  }

  function cuenta(r) {
    return '<div class="lq-cuenta"><span>FVE cobradas en efectivo</span><span class="r">' + pesos(r.efectivo_fve) + '</span>' +
      '<span>+ Pagos TTP en efectivo</span><span class="r">' + pesos(r.ttp_efectivo) + '</span>' +
      (Number(r.propios_efectivo) ? '<span>+ Procedimientos propios en efectivo (no Manager)</span><span class="r">' + pesos(r.propios_efectivo) + '</span>' : '') +
      (Number(r.abonos_efectivo) ? '<span>+ Pagos de créditos en efectivo</span><span class="r">' + pesos(r.abonos_efectivo) + '</span>' : '') +
      (r.entradas ? '<span>+ Entradas / ajustes</span><span class="r">' + pesos(r.entradas) + '</span>' : '') +
      '<span class="m">− Gastos pagados de la caja</span><span class="r m">' + pesos(r.gastos) + '</span>' +
      '<span class="tot">Efectivo a entregar</span><span class="r tot">' + pesos(r.efectivo_entregar) + '</span>' +
      '<span>Base de caja (aparte)</span><span class="r">' + pesos(r.base) + '</span>' +
      '<span><b>Total en caja con base</b></span><span class="r"><b>' + pesos(r.total_caja) + '</b></span>' +
      '<span class="muted">Transferencias (no se entregan en efectivo)</span><span class="r muted">' + pesos(r.transferencias) + '</span>' +
      (Number(r.abonos_transferencia) ? '<span class="muted">· de esas, pagos de créditos</span><span class="r muted">' + pesos(r.abonos_transferencia) + '</span>' : '') +
      (r.credito ? '<span class="muted">Facturas a crédito</span><span class="r muted">' + pesos(r.credito) + '</span>' : '') + '</div>';
  }

  function tarjeta(f) {
    const r = f.resumen || {}, D = f.datos || {}, id = 'lq-' + f.cajero.replace(/\W/g, '_'), ab = !!L.abiertos[f.cajero], gen = f.cajero === 'GENERAL';
    const items = it => (it || []).map(i => esc(i.desc) + (Number(i.cant) > 1 ? ' ×' + Number(i.cant) : '') + ' ' + pesos(i.valor)).join(' · ');
    const fac = D.facturas || [], ing = D.ing || [], ttp = D.ttp || [], mov = D.movimientos || [], sm = D.sin_manager || [];
    const cajeros = (L.d.cajeros || []).map(c => '<option value="' + esc(c.usuario) + '">' + esc(c.nombre) + '</option>').join('');
    const asignar = ref => ger() ? '<select data-asg="' + esc(ref) + '" style="max-width:150px"><option value="">' + (gen ? 'Asignar a…' : 'Mover a…') + '</option>' + (gen ? '' : '<option value="GENERAL">Sin cajero</option>') + cajeros + '</select>' : '';
    let h = '<div class="card lq-card ' + f.estado + '" id="' + id + '"><div class="lq-cab" data-tog="' + esc(f.cajero) + '"><div><h3>' + esc(f.nombre) + ' <span class="muted" style="font-weight:400;font-size:13px">' + (gen ? '' : 'usuario Manager: ' + esc(f.cajero)) + '</span></h3><span class="muted" style="font-size:13px">' + diaTxt(L.fecha) + ' · ' + (r.facturas_fve || 0) + ' FVE · ' + (r.ing_n || 0) + ' ING · ' + (r.ttp_n || 0) + ' pagos TTP' + (r.alertas ? ' · <b style="color:#c0392b">' + r.alertas + ' alerta(s)</b>' : '') + '</span></div>' +
      '<div style="text-align:right">' + (gen ? '' : '<div style="font-size:12px;color:var(--g)">Efectivo a entregar</div><div style="font-size:22px;font-weight:800;color:var(--v)">' + pesos(r.efectivo_entregar) + '</div>') + '<span class="lq-est ' + f.estado + '">' + (f.estado === 'LIQUIDADO' ? '✔ LIQUIDADO' : f.estado === 'MODIFICADO' ? '⚠ CAMBIÓ DESPUÉS DE LIQUIDAR' : 'PENDIENTE') + '</span></div></div>';
    if (!ab) return h + '<p style="margin:8px 0 0"><a href="#" data-tog2="' + esc(f.cajero) + '">Ver detalle ▾</a></p></div>';
    if (f.estado !== 'PENDIENTE' && f.liquidado_por) h += '<p class="muted" style="font-size:12.5px;margin:6px 0 0">Liquidado por ' + esc(f.liquidado_por) + ' el ' + new Date(f.liquidado_en).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + (f.estado === 'MODIFICADO' && f.resumen_liquidado ? ' · al liquidar, efectivo a entregar era ' + pesos(f.resumen_liquidado.efectivo_entregar) : '') + (f.nota ? ' · Nota: ' + esc(f.nota) : '') + '</p>';
    if (!gen) h += '<h4 class="lq-sec">💵 Cuenta final</h4>' + cuenta(r);
    // Facturas
    if (fac.length) h += '<h4 class="lq-sec">🧾 Facturas una por una (' + fac.length + ')</h4><div class="lq-t"><table><tr><th>Hora</th><th>Factura</th><th>Paciente y de qué</th><th>Tarifa</th><th class="n">Total</th><th>Pago</th><th class="n">Efectivo</th><th class="n">Transf.</th></tr>' +
      fac.map(x => '<tr' + (x.anulada ? ' style="opacity:.55;text-decoration:line-through"' : '') + '><td>' + esc(x.hora) + '</td><td><b>' + esc(x.nro) + '</b><br><span class="lq-it">' + esc(x.tipo) + '</span></td><td style="min-width:220px"><b>' + esc(x.paciente) + '</b> <span class="lq-it">' + esc(x.cedula) + '</span><br><span class="lq-it">' + items(x.items) + '</span>' + ((x.alertas || []).length ? '<br>' + x.alertas.map(a => '<span class="lq-al">' + esc(a) + '</span>').join('') : '') + '</td><td>' + esc(x.tarifa || '') + '</td><td class="n"><b>' + pesos(x.total) + '</b>' + (x.descuento > 0 ? '<br><span class="lq-it">dcto ' + pesos(x.descuento) + '</span>' : '') + '</td><td>' + esc(x.forma) + (x.fuente_pago ? '<br><span class="lq-it">según ' + esc(x.fuente_pago) + '</span>' : '') + '</td><td class="n">' + pesos(x.efectivo) + '</td><td class="n">' + pesos(x.transferencia) + '</td></tr>').join('') + '</table></div>';
    // ING
    if (ing.length) h += '<h4 class="lq-sec">🏪 ING · Famisalud (no entran en la caja) · ' + pesos(r.ing_total) + '</h4><div class="lq-t"><table><tr><th>Hora</th><th>Factura</th><th>Cliente y de qué</th><th class="n">Total</th></tr>' + ing.map(x => '<tr' + (x.anulada ? ' style="opacity:.55;text-decoration:line-through"' : '') + '><td>' + esc(x.hora) + '</td><td>' + esc(x.nro) + '</td><td style="min-width:220px"><b>' + esc(x.paciente) + '</b> <span class="lq-it">' + esc(x.cedula) + '</span><br><span class="lq-it">' + items(x.items) + '</span></td><td class="n">' + pesos(x.total) + '</td></tr>').join('') + '</table></div>';
    // TTP
    const prop = D.propios || [];
    if (prop.length) h += '<h4 class="lq-sec">🧴 Procedimientos propios cobrados en la app (no están en Manager) (' + prop.length + ')</h4><div class="lq-t"><table><tr><th>Paciente</th><th>Procedimientos</th><th class="n">Efectivo</th><th class="n">Transf.</th><th>Registró</th></tr>' + prop.map(x => '<tr><td>' + esc(x.paciente) + ' <span class="lq-it">' + esc(x.cedula || '') + '</span></td><td>' + esc((x.items || []).map(i => i.nombre).join(', ')) + '</td><td class="n">' + pesos(x.efectivo) + '</td><td class="n">' + pesos(x.transferencia) + '</td><td>' + esc(x.registrado_por || '') + '</td></tr>').join('') + '</table></div>';
    h += '<h4 class="lq-sec">💳 Pagos TTP registrados (' + ttp.length + ')</h4>' + (ttp.length ? '<div class="lq-t"><table><tr><th>Recibo</th><th>Titular</th><th>Medio</th><th class="n">Efectivo</th><th class="n">Transf.</th><th>Origen</th><th></th></tr>' + ttp.map(x => '<tr><td>' + esc(x.recibo || '') + '</td><td>' + esc(x.nombre) + ' <span class="lq-it">' + esc(x.cotizante) + '</span></td><td>' + esc(x.medio) + '</td><td class="n">' + pesos(x.efectivo) + '</td><td class="n">' + pesos(x.transferencia) + '</td><td class="lq-it">' + esc(x.origen) + (x.registrado_por ? ' · ' + esc(x.registrado_por) : '') + '</td><td>' + asignar(x.ref) + '</td></tr>').join('') + '</table></div>' : '<p class="muted" style="margin:0">Ninguno.</p>');
    // Base y gastos
    h += '<h4 class="lq-sec">📒 Base, gastos, entradas y pagos de créditos (' + mov.length + ')</h4>' + (mov.length ? '<div class="lq-t"><table><tr><th>Tipo</th><th>Descripción</th><th class="n">Valor</th><th>Origen</th><th></th></tr>' + mov.map(x => '<tr><td><b>' + esc(x.tipo) + '</b></td><td>' + esc(x.descripcion) + '</td><td class="n">' + pesos(x.valor) + '</td><td class="lq-it">' + esc(x.origen === 'app' ? 'esta pantalla' : x.origen === '360' ? '360 viejo' : 'nube') + (x.registrado_por ? ' · ' + esc(x.registrado_por) : '') + '</td><td>' + (x.mov_id && ger() ? '<button class="btn sec peq" data-del="' + x.mov_id + '">Quitar</button>' : x.mov_id ? '' : asignar(x.ref)) + '</td></tr>').join('') + '</table></div>' : '<p class="muted" style="margin:0">Ninguno.</p>');
    if (!gen && !ger()) h += '<div class="aviso info" style="margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>🔒 Su liquidación es solo para consultar. Si algo no cuadra, pídale la corrección a gerencia.</span><button class="btn sec peq" onclick="irA(\'missol\')">✋ Pedir corrección a gerencia</button></div>';
    if (!gen && ger()) h += '<div class="grid g4" style="align-items:end;margin-top:8px"><div><label>Agregar</label><select data-mt="' + esc(f.cajero) + '"><option value="GASTO">Gasto</option><option value="BASE">Base</option><option value="ENTRADA">Entrada</option>' + (ger() ? '<option value="AJUSTE">Ajuste (+/−)</option>' : '') + '</select></div><div style="grid-column:span 2"><label>Descripción (qué y a quién)</label><input data-md="' + esc(f.cajero) + '" maxlength="200" placeholder="Ej.: desayuno jornada de ginecología · Panadería X"></div><div><label>Valor</label><input data-mv="' + esc(f.cajero) + '" inputmode="numeric" placeholder="$"></div></div><div style="margin-top:6px"><button class="btn sec peq" data-madd="' + esc(f.cajero) + '">+ Agregar movimiento</button></div>';
    // Cruce inverso
    if (sm.length) h += '<h4 class="lq-sec">🔎 Registrado en el 360/nube y NO en Manager (' + sm.length + ')</h4><div class="lq-t"><table><tr><th>Origen</th><th>Paciente</th><th>Servicio</th><th>Tipo</th><th>Pago</th><th class="n">Valor</th></tr>' + sm.map(x => '<tr><td>' + esc(x.origen) + '</td><td><b>' + esc(x.paciente) + '</b> <span class="lq-it">' + esc(x.documento) + '</span></td><td>' + esc(x.servicio) + ' <span class="lq-it">' + esc(x.detalle || '') + '</span></td><td>' + esc(x.tipo || '') + '</td><td>' + esc(x.pago || '') + '</td><td class="n">' + pesos(x.valor) + (Number(x.valor) === 0 ? ' <span class="lq-al">sin precio</span>' : '') + '</td></tr>').join('') + '</table></div>';
    // Cruces resumidos
    const alertas = []; fac.forEach(x => (x.alertas || []).forEach(a => alertas.push(a.split(':')[0])));
    const cuenta2 = {}; alertas.forEach(a => cuenta2[a] = (cuenta2[a] || 0) + 1);
    if (Object.keys(cuenta2).length) h += '<h4 class="lq-sec">⚠ Cruces y alertas</h4><div>' + Object.keys(cuenta2).map(k => '<span class="lq-al" style="font-size:12.5px">' + esc(k) + ': ' + cuenta2[k] + '</span>').join(' ') + '</div>';
    // Acciones
    h += '<div class="lq-btns" style="margin-top:14px">' + (ger() && !gen ? (f.estado === 'LIQUIDADO' ? '<button class="btn sec" data-desm="' + esc(f.cajero) + '">Quitar LIQUIDADO</button>' : '<button class="btn" style="background:#13a37f" data-liq="' + esc(f.cajero) + '">✔ Marcar LIQUIDADO</button>') : '') + '<button class="btn sec peq" data-xls="' + esc(f.cajero) + '">⬇ Excel</button><button class="btn sec peq" data-pdf="' + esc(f.cajero) + '">🖨 PDF</button><a href="#" class="muted" style="align-self:center;font-size:13px" data-tog2="' + esc(f.cajero) + '">Ocultar detalle ▴</a></div>';
    return h + '</div>';
  }

  function enlazar(f) {
    const box = document.getElementById('lq-' + f.cajero.replace(/\W/g, '_')); if (!box) return;
    const tog = () => { L.abiertos[f.cajero] = !L.abiertos[f.cajero]; pintarLista(); };
    box.querySelectorAll('[data-tog]').forEach(e => e.onclick = ev => { if (ev.target.closest('select,button,a,input')) return; tog(); });
    box.querySelectorAll('[data-tog2]').forEach(e => e.onclick = ev => { ev.preventDefault(); tog(); });
    box.querySelectorAll('[data-liq]').forEach(b => b.onclick = async () => { const nota = prompt('Nota opcional para esta liquidación (puede dejarla vacía):', '') ; if (nota === null) return; const { error } = await sb.rpc('liq_marcar', { p_fecha: L.fecha, p_cajero: f.cajero, p_liquidado: true, p_nota: nota || null }); if (error) return toast(error.message); toast('Marcado LIQUIDADO'); cargar(L.fecha); });
    box.querySelectorAll('[data-desm]').forEach(b => b.onclick = async () => { if (!confirm('¿Quitar la marca de LIQUIDADO de ' + f.nombre + '?')) return; const { error } = await sb.rpc('liq_marcar', { p_fecha: L.fecha, p_cajero: f.cajero, p_liquidado: false }); if (error) return toast(error.message); cargar(L.fecha); });
    box.querySelectorAll('[data-asg]').forEach(s => s.onchange = async () => { if (!s.value) return; const { error } = await sb.rpc('liq_asignar_ref', { p_fecha: L.fecha, p_ref: s.dataset.asg, p_cajero: s.value }); if (error) return toast(error.message); toast('Asignado'); cargar(L.fecha); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('¿Quitar este movimiento?')) return; const { error } = await sb.rpc('liq_mov_borrar', { p_id: +b.dataset.del }); if (error) return toast(error.message); cargar(L.fecha); });
    box.querySelectorAll('[data-madd]').forEach(b => b.onclick = async () => {
      const t = box.querySelector('[data-mt]').value, ds = box.querySelector('[data-md]').value.trim(), v = Number(String(box.querySelector('[data-mv]').value).replace(/[^0-9-]/g, ''));
      if (ds.length < 3) return toast('Escriba la descripción del movimiento.'); if (!v) return toast('Escriba el valor.');
      b.disabled = true; const { error } = await sb.rpc('liq_mov_agregar', { p_fecha: L.fecha, p_cajero: f.cajero, p_tipo: t, p_desc: ds, p_valor: v }); b.disabled = false;
      if (error) return toast(error.message); toast('Movimiento agregado'); cargar(L.fecha);
    });
    box.querySelectorAll('[data-xls]').forEach(b => b.onclick = () => excelDia([f]));
    box.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => pdf([f]));
  }

  /* ---------- Exportar ---------- */
  function filasPlanas(f) {
    const D = f.datos || {}, r = f.resumen || {}, out = [];
    const it = x => (x.items || []).map(i => i.desc + (Number(i.cant) > 1 ? ' x' + Number(i.cant) : '') + ' $' + Math.round(i.valor)).join(' | ');
    (D.facturas || []).forEach(x => out.push({ trabajadora: f.nombre, seccion: 'FACTURA ' + x.tipo, hora: x.hora, numero: x.nro, paciente: x.paciente, documento: x.cedula, detalle: it(x), tarifa: x.tarifa, forma: x.forma, total: Number(x.total) || 0, efectivo: Number(x.efectivo) || 0, transferencia: Number(x.transferencia) || 0, alertas: (x.alertas || []).join(' · ') }));
    (D.ing || []).forEach(x => out.push({ trabajadora: f.nombre, seccion: 'ING FAMISALUD (no entra a caja)', hora: x.hora, numero: x.nro, paciente: x.paciente, documento: x.cedula, detalle: it(x), total: Number(x.total) || 0 }));
    (D.ttp || []).forEach(x => out.push({ trabajadora: f.nombre, seccion: 'PAGO TTP', numero: x.recibo, paciente: x.nombre, documento: x.cotizante, forma: x.medio, total: Number(x.valor) || 0, efectivo: Number(x.efectivo) || 0, transferencia: Number(x.transferencia) || 0, detalle: x.origen }));
    (D.movimientos || []).forEach(x => out.push({ trabajadora: f.nombre, seccion: x.tipo, detalle: x.descripcion, total: Number(x.valor) || 0 }));
    (D.sin_manager || []).forEach(x => out.push({ trabajadora: f.nombre, seccion: 'EN 360/NUBE Y NO EN MANAGER', paciente: x.paciente, documento: x.documento, detalle: x.servicio + ' ' + (x.detalle || ''), forma: x.pago, total: Number(x.valor) || 0 }));
    if (f.cajero !== 'GENERAL') [['FVE en efectivo', r.efectivo_fve], ['+ TTP en efectivo', r.ttp_efectivo], ['+ Pagos de créditos en efectivo', r.abonos_efectivo], ['+ Entradas', r.entradas], ['- Gastos', r.gastos], ['= EFECTIVO A ENTREGAR', r.efectivo_entregar], ['Base (aparte)', r.base], ['Total en caja con base', r.total_caja], ['Transferencias', r.transferencias]].forEach(c => out.push({ trabajadora: f.nombre, seccion: 'CUENTA FINAL', detalle: c[0], total: Number(c[1]) || 0 }));
    out.push({ trabajadora: f.nombre, seccion: 'ESTADO', detalle: f.estado + (f.liquidado_por ? ' por ' + f.liquidado_por : '') });
    return out;
  }
  function excelDia(filas) {
    const cols = [['trabajadora', 'Trabajadora'], ['seccion', 'Sección'], ['hora', 'Hora'], ['numero', 'Número'], ['paciente', 'Paciente / cliente'], ['documento', 'Documento'], ['detalle', 'De qué / descripción'], ['tarifa', 'Tarifa'], ['forma', 'Forma de pago'], ['total', 'Valor'], ['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['alertas', 'Alertas']];
    const data = [].concat(...filas.map(filasPlanas));
    (window.amiExcel || (() => toast('Exportación no disponible')))('liquidacion_' + L.fecha + (filas.length === 1 ? '_' + filas[0].cajero.replace(/\W/g, '') : ''), cols, data);
  }
  function pdf(filas) {
    const cuerpo = filas.map(f => {
      const tmp = document.createElement('div'); const ab = L.abiertos[f.cajero]; L.abiertos[f.cajero] = true; tmp.innerHTML = tarjeta(f); L.abiertos[f.cajero] = ab;
      tmp.querySelectorAll('select,button,input,[data-tog2],.grid').forEach(e => e.remove());
      return '<div style="page-break-after:always">' + tmp.innerHTML + '</div>';
    }).join('');
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Liquidación ' + fec(L.fecha) + '</title><style>body{font-family:system-ui,Arial;margin:18px;color:#18322c}h1{color:#0f6f5c;font-size:19px;margin:0}h3{margin:6px 0;color:#0f6f5c}h4{margin:12px 0 4px;color:#0f6f5c}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:4px;text-align:left;font-size:11.5px;vertical-align:top}.n{text-align:right}.lq-it,.muted{color:#6b7f7a;font-size:11px}.lq-al{color:#c0392b;font-weight:700;font-size:10.5px;margin-right:4px}.lq-cuenta{display:grid;grid-template-columns:1fr auto;gap:2px 16px;max-width:460px;font-size:13px}.lq-cuenta .r{text-align:right}.lq-cuenta .tot{font-weight:800;font-size:15px;border-top:2px solid #0f6f5c}.lq-cab{display:flex;justify-content:space-between}.lq-est{font-weight:800}</style></head><body><h1>AMI SALUD IPS · Liquidación diaria · ' + diaTxt(L.fecha) + '</h1><p style="font-size:11px">NIT 901.164.275-0 · Generado ' + new Date().toLocaleString('es-CO') + ' · Fuente: Manager (copia hasta ' + esc(String(L.d.corte_manager || '').replace('T', ' ').slice(0, 16)) + '), 360 viejo y nube</p>' + cuerpo + '<script>window.onload=()=>print()<\/script></body></html>');
    w.document.close();
  }

  window.liqEntrar = function () { estilos(); marco(); const fIr = window.LIQ_FECHA_IR; window.LIQ_FECHA_IR = null; cargar(fIr || L.fecha || ayer()); };
  /* Si la pestaña ya estaba abierta antes de que cargara este archivo */
  setTimeout(() => { const el = document.getElementById('t-liquida'); if (el && !el.classList.contains('oculto') && typeof YO !== 'undefined' && YO) window.liqEntrar(); }, 0);
})();
