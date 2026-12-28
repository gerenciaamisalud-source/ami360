/* AMI SALUD 360 Nube · TABLERO DE SATISFACCIÓN DEL USUARIO (v342, 28 dic 2026)
   Res. 256/2016: % satisfacción global = respuestas 4–5 en experiencia global ÷ total que la respondió;
   % recomendaría = respuestas 4–5 (probablemente sí / definitivamente sí) ÷ total. Meta 90 %.
   Por mes, por servicio (área) y por profesional; tasa de respuesta; clics en reseña de Google y en agendar;
   comentarios negativos con su alerta/PQRS. Datos: rpc encuesta_tablero (solo personal).
   Se pinta dentro de Calidad (#cqSat) y se puede abrir desde el Centro de mando: window.satTablero(el). */
(function () {
  const e = x => esc(String(x == null ? '' : x));
  const pct = v => v == null || v === '' ? '—' : String(Math.round(Number(v) * 10) / 10).replace('.', ',') + ' %';
  const sem = v => v == null ? '#a3aca8' : Number(v) >= 90 ? '#12936f' : Number(v) >= 80 ? '#d39a12' : '#cf4a43';
  const chip = v => '<b style="color:' + sem(v) + '">' + pct(v) + '</b>';
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mes = m => { const [a, b] = String(m).split('-'); return (MES[+b - 1] || b) + ' ' + a; };
  const tabla = (tit, col, L) => L.length ? '<h4 style="margin:14px 0 4px">' + tit + '</h4><div style="overflow:auto"><table><tr><th>' + col + '</th><th class="der">Encuestas</th><th class="der">Satisfacción global</th><th class="der">Recomendaría</th><th class="der">Calificaciones 1–2</th></tr>' +
    L.map(x => '<tr><td>' + e(x[0]) + '</td><td class="der">' + e(x[1].n) + '</td><td class="der">' + chip(x[1].sat) + '</td><td class="der">' + chip(x[1].rec) + '</td><td class="der">' + (+x[1].bajas ? '<b style="color:#c0392b">' + x[1].bajas + '</b>' : 0) + '</td></tr>').join('') + '</table></div>' : '';
  window.satTablero = async function (el) {
    if (!el) return;
    el.innerHTML = '<p class="muted">Cargando satisfacción del usuario…</p>';
    const { data: d, error } = await sb.rpc('encuesta_tablero');
    if (error) { el.innerHTML = '<p class="muted">No se pudo leer el tablero de satisfacción: ' + e(error.message) + '</p>'; return; }
    const T = d.total || {}, R = d.respuesta || {}, tasa = R.enviadas ? Math.round(R.respondidas * 1000 / R.enviadas) / 10 : null;
    const kp = (t, v, s, c) => '<div style="flex:1 1 150px;background:#f8faf9;border:1px solid #e3ecea;border-radius:14px;padding:12px 14px"><small class="muted">' + t + '</small><b style="display:block;font-size:26px;color:' + (c || sem(v)) + '">' + (typeof v === 'string' ? v : pct(v)) + '</b><small class="muted">' + s + '</small></div>';
    el.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📊 Satisfacción del usuario · Res. 256/2016</h3><span class="muted" style="font-size:13px">Últimos 12 meses · meta 90 % · fórmula: respuestas 4–5 ÷ total</span></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0">' +
      kp('Satisfacción global', T.sat, (T.n || 0) + ' encuestas') + kp('Recomendaría la IPS', T.rec, 'Probablemente / definitivamente sí') +
      kp('Tasa de respuesta', tasa, (R.respondidas || 0) + ' de ' + (R.enviadas || 0) + ' enviadas', '#16302a') +
      kp('Calificaciones 1–2', String(T.bajas || 0), 'Cada una abre alerta y PQRS', +T.bajas ? '#cf4a43' : '#12936f') +
      kp('Clics', String((R.clic_resena || 0) + ' / ' + (R.clic_agendar || 0)), 'reseña en Google / agendar', '#1a73e8') + '</div>' +
      tabla('Por mes', 'Mes', (d.por_mes || []).slice().reverse().map(x => [mes(x.mes) + (x.enviadas ? ' · ' + (x.respondidas || 0) + '/' + x.enviadas + ' respondidas' : ''), x])) +
      tabla('Por servicio', 'Servicio', (d.por_area || []).map(x => [x.area, x])) +
      tabla('Por profesional', 'Profesional', (d.por_profesional || []).map(x => [x.profesional, x])) +
      ((d.negativos || []).length ? '<h4 style="margin:14px 0 4px">🔴 Calificaciones bajas y comentarios negativos</h4>' + d.negativos.map(x => '<div style="padding:7px 0;border-bottom:1px solid #e3ecea;font-size:13px"><b>' + e(String(x.fecha).split('-').reverse().join('/')) + '</b> · ' + e(x.paciente) + ' · ' + e(x.area || '') + (x.profesional ? ' · ' + e(x.profesional) : '') + ' · global ' + e(x.p2 == null ? '-' : x.p2) + ', recomendaría ' + e(x.p3 == null ? '-' : x.p3) + (x.alerta_pqrs ? ' · <b>PQRS n.º ' + e(x.alerta_pqrs) + '</b>' : '') + (x.comentarios ? '<br><i>' + e(String(x.comentarios).slice(0, 260)) + '</i>' : '') + '</div>').join('') : '<p class="muted" style="margin-top:10px">Sin calificaciones bajas en el periodo. 💚</p>') +
      '<p class="muted" style="font-size:12px;margin:10px 0 0">Monitoreo: tarea mensual «Revisar indicadores de satisfacción del usuario» (Gerencia / Calidad) en el calendario de obligaciones. Las encuestas tardías (atenciones del 18 al 24 dic enviadas el 28 dic) cuentan con la fecha real de atención.</p>';
  };
})();
