/* AMI SALUD 360 Nube · TABLERO DE GERENCIA DE LA MAÑANA (mod_tablero_dia.js) · v69 · 12 dic 2026
   Lo del día en una sola pantalla, arriba de Mi espacio (solo gerencia): citas, atenciones, laboratorio y lecturas,
   TTP (pagos, atrasados, solicitudes, cobros por aprobar), PQRS y deudas del personal. Base: ger_tablero_dia (el tablero v43 sigue usando ger_tablero). */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const tile = (ico, tit, val, sub, alerta) => '<div class="card" style="margin:0;padding:10px;' + (alerta ? 'border-left:4px solid #e67e22;' : '') + '"><small class="muted">' + ico + ' ' + tit + '</small><div style="font-size:22px;font-weight:800;' + (alerta ? 'color:#c0392b' : '') + '">' + val + '</div>' + (sub ? '<small class="muted" style="font-size:11.5px">' + sub + '</small>' : '') + '</div>';

  async function pintar() {
    if (!ger()) return;
    const sec = document.getElementById('t-mi'); if (!sec) return;
    let c = document.getElementById('tgCard'); if (!c) { c = document.createElement('div'); c.id = 'tgCard'; c.className = 'card'; sec.insertBefore(c, sec.firstChild); }
    const { data: r, error } = await sb.rpc('ger_tablero_dia');
    if (error || !r) { c.innerHTML = '<h3 style="margin:0;color:var(--v)">☀️ Resumen del día</h3><p class="muted">' + E(error ? error.message : 'Sin datos') + '</p>'; return; }
    const ci = r.citas || {}, at = r.atenciones || {}, la = r.laboratorio || {}, t = r.ttp || {}, pq = r.pqrs || {}, de = r.deudas || {};
    const pend = [];
    if (la.alterados_por_confirmar) pend.push('⚠️ ' + la.alterados_por_confirmar + ' paciente(s) con resultados alterados por confirmar (laboratorio)');
    if (la.lecturas_pendientes) pend.push('🩺 ' + la.lecturas_pendientes + ' lectura(s) de resultados por responder');
    if (t.cobros_por_aprobar) pend.push('📨 ' + t.cobros_por_aprobar + ' mensaje(s) de cobro TTP esperando su aprobación');
    if (t.afiliaciones_nuevas) pend.push('📝 ' + t.afiliaciones_nuevas + ' afiliación(es) TTP nuevas por revisar');
    if (t.por_pagar) pend.push('💳 ' + t.por_pagar + ' afiliación(es) aprobadas esperando el primer pago');
    if (t.cambios_pendientes) pend.push('🔄 ' + t.cambios_pendientes + ' solicitud(es) de cambio de usuarios TTP');
    if (ci.web_por_gestionar) pend.push('📅 ' + ci.web_por_gestionar + ' cita(s) web o de la asistente sin gestionar');
    if (ci.sin_fecha) pend.push('⏳ ' + ci.sin_fecha + ' cita(s) con fecha pendiente');
    if (pq.vencidas) pend.push('⚠️ ' + pq.vencidas + ' PQRS vencida(s)');
    if (la.sin_aviso) pend.push('📲 ' + la.sin_aviso + ' resultado(s) sin aviso por WhatsApp (se reintenta solo)');
    const esp = Object.entries(ci.por_especialidad || {}).map(([k, v]) => E(k) + ': ' + v).join(' · ');
    const espejo = r.espejo ? String(r.espejo).replace('T', ' ').slice(0, 16) : '';
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">☀️ Resumen del día · ' + new Date(r.fecha + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }) + '</h3><button class="btn sec peq" id="tgAct">↻ Actualizar</button></div>' +
      (pend.length ? '<div class="aviso nar" style="margin-top:10px"><b>Para atender hoy:</b><br>' + pend.join('<br>') + '</div>' : '<div class="aviso info" style="margin-top:10px">✅ No hay pendientes urgentes.</div>') +
      '<div class="grid g3" style="margin-top:10px;gap:8px">' +
        tile('📅', 'Citas hoy', ci.hoy || 0, (esp || 'Sin citas en la plataforma') + (ci.manana ? ' · mañana: ' + ci.manana : '')) +
        tile('🧾', 'Atenciones ayer', at.atenciones_ayer || 0, $$(at.valor_ayer || 0) + ' · mes ' + $$(at.valor_mes || 0)) +
        tile('🧪', 'Resultados publicados hoy', la.publicados_hoy || 0, (la.descargados_7d || 0) + ' descargados en 7 días') +
        tile('💳', 'Pagos TTP ayer', t.pagos_ayer || 0, $$(t.valor_ayer || 0) + ' · mes ' + $$(t.valor_mes || 0)) +
        tile('🚨', 'Usuarios TTP atrasados', t.atrasados || 0, $$(t.valor_atrasado || 0) + ' por cobrar', (t.atrasados || 0) > 0) +
        tile('🩺', 'Lecturas por responder', la.lecturas_pendientes || 0, la.lectura_mas_vieja ? 'la más vieja: ' + new Date(la.lectura_mas_vieja).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '', (la.lecturas_pendientes || 0) > 0) +
        tile('📣', 'PQRS abiertas', pq.abiertas || 0, (pq.vencidas || 0) + ' vencidas', (pq.vencidas || 0) > 0) +
        tile('👥', 'Deudas del personal', $$(de.total || 0), (de.personas || 0) + ' persona(s)') +
        tile('🔄', 'Última copia de Manager', espejo ? espejo.slice(11) : '—', espejo ? espejo.slice(0, 10).split('-').reverse().join('/') : 'sin espejo') +
      '</div>' +
      '<p class="muted" style="font-size:11.5px;margin:8px 0 0">Las atenciones y citas cuentan lo registrado en la plataforma nueva; mientras el personal siga en el 360 viejo y Manager, saldrán bajas.</p>';
    document.getElementById('tgAct').onclick = pintar;
  }

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__tg) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { pintar(); } catch (e) {} return r; }; window.cargarMi.__tg = 1; clearInterval(espera); }
  }, 300);
})();
