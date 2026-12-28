/* AMI SALUD 360 Nube · Módulo TABLERO DE CALIDAD (11 dic 2026) · para la jefe de calidad (rol CALIDAD) y gerencia
   - Indicadores de la Resolución 256 de 2016: satisfacción global, recomendaría, oportunidad de citas por especialidad
     (días entre la solicitud y la cita, calculado desde las citas), PQRS y eventos adversos. Gráficas mensuales y Excel.
   - Encuesta de satisfacción integrada, plan de mejora, recordatorios de obligaciones y documentos del programa (Drive).
   Usa del index: sb, YO, $, esc, toast, hoyISO, cargarOblig, obPeriodo, obEstado, htmlOblig, enlazarOblig, OB, Chart. */
(function () {
  const CQ = { datos: null, enc: [], plan: [], docs: [], graf: [], filtroPlan: 'ABIERTAS' };
  const PAL = ['#13a37f', '#2e6fbd', '#e08a1e', '#8e5bb5'];
  const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const mesTxt = m => MES[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
  const edita = () => YO && ['GERENCIA', 'CALIDAD'].indexOf(YO.rol) >= 0;
  const OBL_CAL = ['RES256', 'PAMEC', 'AUTOEVAL', 'HAB_VIG', 'TECNO_TRIM_AMI', 'REACTIVO_TRIM_AMI', 'FARMACO_AMI', 'RESIDUOS', 'INVIMA_ALERTAS', 'TEMP_AMI'];
  const META = { sat: 90, rec: 90, opMG: 3, opEsp: 15, pqrsTiempo: 100 };
  const CSS = `.cqm .cq-hero{background:linear-gradient(135deg,#0d5e74,#13a37f);color:#fff;border-radius:18px;padding:18px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.cqm .cq-hero h2{margin:0}.cqm .cq-hero p{margin:4px 0 0;opacity:.92}
.cqm .cq-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin-bottom:12px}
.cqm .cq-t{background:#fff;border-radius:16px;padding:14px;box-shadow:0 1px 4px #0001;border-top:5px solid var(--s)}
.cqm .cq-t span{font-size:13px;color:#4a5f5a;display:block}.cqm .cq-t b{font-size:30px;color:#18322c;display:block;line-height:1.2}
.cqm .cq-t small{color:#5b6f6a;display:block;font-size:12px}.cqm .cq-t .sem{font-weight:700;font-size:12px}
.cqm .cq-g{position:relative;height:260px}.cqm details.que summary{cursor:pointer;color:#0f6f5c;font-size:13px;font-weight:600}
.cqm .cq-pm{border-left:5px solid var(--s);background:#fff;border-radius:12px;padding:10px 12px;margin:8px 0;box-shadow:0 1px 3px #0001}
.cqm .cq-bar{height:8px;background:#e8f0ee;border-radius:9px;overflow:hidden;margin-top:6px}.cqm .cq-bar i{display:block;height:100%;background:#13a37f}
.cqm .cq-doc{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #e3ecea}
.cqm table td,.cqm table th{font-size:13px}
@media(max-width:760px){.cqm .cq-g{height:220px}.cqm .cq-t b{font-size:26px}}`;
  function base() {
    const s = $('t-tcal'); if (!s || s.dataset.ok) return; s.dataset.ok = '1'; s.classList.add('cqm');
    document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');
    s.innerHTML = '<div class="cq-hero"><div><h2>📊 Tablero de calidad</h2><p>Indicadores de la Resolución 256 de 2016, mes a mes. Verde: cumple la meta · naranja: cerca · rojo: hay que actuar.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><select id="cqDesde" style="width:auto;background:#fff"><option value="12">Últimos 12 meses</option><option value="6">Últimos 6 meses</option><option value="24">Últimos 24 meses</option></select><button class="btn peq" style="background:#fff;color:var(--v)" id="cqXls">⬇️ Exportar a Excel</button></div></div>' +
      '<div class="cq-k" id="cqK"></div>' +
      '<div class="grid g2"><div class="card"><h3 style="margin:0 0 4px;color:var(--v)">⭐ Satisfacción y recomendación por mes</h3><p class="muted" style="margin:0 0 6px;font-size:13px">% de usuarios que califican 4 o 5 en la encuesta. Meta: ' + META.sat + '% o más.</p><div class="cq-g"><canvas id="cqG1"></canvas></div></div>' +
      '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">⏱ Oportunidad de la cita por especialidad</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Promedio de días entre la solicitud (o la fecha que pidió el usuario) y la cita.</p><div class="cq-g"><canvas id="cqG2"></canvas></div></div></div>' +
      '<div class="grid g2"><div class="card"><h3 style="margin:0 0 4px;color:var(--v)">🗣 PQRS por mes</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Quejas, reclamos y denuncias frente al resto (peticiones, sugerencias, felicitaciones).</p><div class="cq-g"><canvas id="cqG3"></canvas></div></div>' +
      '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">⚠️ Eventos de seguridad del paciente</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Reportar incidentes es bueno: muestra cultura de seguridad. Lo importante es gestionarlos.</p><div class="cq-g"><canvas id="cqG4"></canvas></div></div></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📋 Ficha de indicadores (Res. 256) por mes</h3><span class="muted" style="font-size:13px">También en el Excel</span></div><div id="cqTabla" style="overflow:auto;margin-top:8px"></div></div>' +
      '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">⏱ Oportunidad por especialidad (detalle)</h3><div id="cqOp" style="overflow:auto"></div></div>' +
      '<div class="card" id="cqSat"></div>' +
      '<div class="grid g2"><div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">⭐ Encuesta de satisfacción</h3><button class="btn sec peq" id="cqEncLink">🔗 Copiar enlace de la encuesta</button></div><div id="cqEnc"></div></div>' +
      '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">🔔 Recordatorios de calidad</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Obligaciones del programa: Res. 256, PAMEC, habilitación, vigilancia, residuos, alertas INVIMA.</p><div id="cqObl"></div></div></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">🛠 Plan de mejora</h3><div style="display:flex;gap:6px;flex-wrap:wrap"><div class="chips" id="cqPmF"></div>' + (edita() ? '<button class="btn peq" id="cqPmN">+ Nueva acción</button>' : '') + '</div></div><p class="muted" style="margin:4px 0 0;font-size:13px">Cada hallazgo (indicador bajo, PQRS, evento, auditoría) se convierte en una acción con responsable, fecha y estado.</p><div id="cqPmForm"></div><div id="cqPm"></div></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📁 Documentos del programa de calidad</h3>' + (edita() ? '<button class="btn sec peq" id="cqDocN">+ Agregar documento</button>' : '') + '</div><p class="muted" style="margin:4px 0 0;font-size:13px">Enlaces al Drive de Calidad. Toque el nombre para abrirlo.</p><div id="cqDocForm"></div><div id="cqDocs"></div></div>';
    $('cqDesde').onchange = cargar; $('cqXls').onclick = exportar;
    $('cqEncLink').onclick = () => { const u = location.origin + location.pathname.replace(/[^/]*$/, '') + 'encuesta.html'; navigator.clipboard.writeText(u).then(() => toast('Enlace copiado: ' + u), () => prompt('Copie el enlace:', u)); };
    if ($('cqPmN')) $('cqPmN').onclick = () => formPlan(null);
    if ($('cqDocN')) $('cqDocN').onclick = () => formDoc(null);
  }
  function desde() { const n = +$('cqDesde').value || 12, h = hoyISO(); const d = new Date(Date.UTC(+h.slice(0, 4), +h.slice(5, 7) - 1 - (n - 1), 1)); return d.toISOString().slice(0, 10); }
  async function cargar() {
    $('cqK').innerHTML = '<p class="muted">Calculando indicadores…</p>';
    const ini = desde();
    const [t, e, p, d, com] = await Promise.all([sb.rpc('cal_tablero', { p_desde: ini }), sb.rpc('encuesta_indicadores'), sb.from('cal_plan_mejora').select('*').order('fecha_limite', { ascending: true, nullsFirst: false }).limit(500), sb.from('cal_documentos').select('*').order('categoria').order('titulo'),
      sb.from('encuestas_satisfaccion').select('fecha,paciente,p2_experiencia_global,p3_recomendaria,comentarios').not('comentarios', 'is', null).order('fecha', { ascending: false }).limit(8)]);
    if (t.error) { $('cqK').innerHTML = '<div class="aviso mal">No se pudo leer el tablero: ' + esc(t.error.message) + '</div>'; return; }
    CQ.datos = t.data || {}; CQ.enc = (e.data || []).filter(x => x.mes >= ini.slice(0, 7)).sort((a, b) => a.mes.localeCompare(b.mes)); CQ.plan = p.data || []; CQ.docs = d.data || []; CQ.com = com.data || [];
    pintar();
  }
  const meses = () => { const out = [], ini = desde(); let y = +ini.slice(0, 4), m = +ini.slice(5, 7); const fin = hoyISO().slice(0, 7); while ((y + '-' + ('0' + m).slice(-2)) <= fin) { out.push(y + '-' + ('0' + m).slice(-2)); m++; if (m > 12) { m = 1; y++; } } return out; };
  const pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : null;
  function sem(v, meta, menorMejor) { if (v == null) return ['#95a5a6', '⚪ Sin datos']; const ok = menorMejor ? v <= meta : v >= meta, cerca = menorMejor ? v <= meta * 1.5 : v >= meta - 10; return ok ? ['#13a37f', '🟢 Cumple'] : cerca ? ['#e08a1e', '🟠 Cerca de la meta'] : ['#c0392b', '🔴 Actuar']; }
  function resumen() {
    const D = CQ.datos, E = CQ.enc, O = D.oportunidad || [], P = D.pqrs || [], V = D.eventos || [];
    const nEnc = E.reduce((s, x) => s + (+x.encuestas || 0), 0);
    const sat = nEnc ? Math.round(E.reduce((s, x) => s + (+x.satisfaccion_global_pct || 0) * (+x.encuestas || 0), 0) / nEnc * 10) / 10 : null;
    const rec = nEnc ? Math.round(E.reduce((s, x) => s + (+x.recomendaria_pct || 0) * (+x.encuestas || 0), 0) / nEnc * 10) / 10 : null;
    const porEsp = {}; O.forEach(o => { const k = o.especialidad; porEsp[k] = porEsp[k] || { c: 0, d: 0 }; porEsp[k].c += +o.citas; porEsp[k].d += +o.dias; });
    const mg = porEsp['Medicina general'], opMG = mg && mg.c ? Math.round(mg.d / mg.c * 100) / 100 : null;
    const pq = P.reduce((s, x) => ({ t: s.t + +x.total, q: s.q + +x.quejas, r: s.r + +x.respondidas, at: s.at + +x.a_tiempo, v: s.v + +x.vencidas }), { t: 0, q: 0, r: 0, at: 0, v: 0 });
    const ev = V.reduce((s, x) => ({ t: s.t + +x.total, a: s.a + +x.adversos, g: s.g + +x.graves, ge: s.ge + +x.gestionados }), { t: 0, a: 0, g: 0, ge: 0 });
    const hoy = hoyISO(), pmVenc = CQ.plan.filter(x => ['PENDIENTE', 'EN CURSO'].indexOf(x.estado) >= 0 && x.fecha_limite && x.fecha_limite < hoy).length, pmAb = CQ.plan.filter(x => ['PENDIENTE', 'EN CURSO'].indexOf(x.estado) >= 0).length;
    return { nEnc, sat, rec, porEsp, opMG, pq, ev, pmVenc, pmAb };
  }
  function pintar() {
    const R = resumen(), M = meses();
    const tiles = [
      ['⭐ Satisfacción global', R.sat == null ? '—' : R.sat + '%', R.nEnc + ' encuestas · meta ' + META.sat + '%', sem(R.sat, META.sat), 'Proporción de usuarios que califican su experiencia global como buena o muy buena (4 o 5). Res. 256, indicador de experiencia de la atención.'],
      ['👍 Recomendaría la IPS', R.rec == null ? '—' : R.rec + '%', 'meta ' + META.rec + '%', sem(R.rec, META.rec), 'Proporción de usuarios que recomendarían la IPS a familiares y amigos (respuestas 4 o 5).'],
      ['⏱ Oportunidad medicina general', R.opMG == null ? '—' : R.opMG + ' días', 'meta ≤ ' + META.opMG + ' días', sem(R.opMG, META.opMG, true), 'Tiempo promedio de espera para la asignación de cita de medicina general: días entre la solicitud y la fecha de la cita. Se calcula solo, desde la agenda.'],
      ['🗣 PQRS respondidas a tiempo', R.pq.r ? pct(R.pq.at, R.pq.r) + '%' : '—', R.pq.t + ' PQRS · ' + R.pq.q + ' quejas · ' + R.pq.v + ' vencidas', R.pq.v ? ['#c0392b', '🔴 Hay vencidas'] : sem(R.pq.r ? pct(R.pq.at, R.pq.r) : null, META.pqrsTiempo), 'Plazo legal de respuesta: 15 días hábiles (Ley 1755 de 2015). Quejas y reclamos alimentan el plan de mejora.'],
      ['⚠️ Eventos adversos', String(R.ev.a), R.ev.t + ' reportes · ' + R.ev.g + ' graves · ' + R.ev.ge + ' gestionados', R.ev.g ? ['#c0392b', '🔴 Hubo eventos graves'] : R.ev.t && R.ev.ge < R.ev.t ? ['#e08a1e', '🟠 Falta gestionar'] : ['#13a37f', '🟢 Bajo control'], 'Eventos adversos reportados en el periodo. La meta no es cero reportes: es analizar el 100 % y aprender de ellos (programa de seguridad del paciente).'],
      ['🛠 Plan de mejora', String(R.pmAb), R.pmVenc + ' vencida(s) · ' + CQ.plan.filter(x => x.estado === 'CUMPLIDA').length + ' cumplidas', R.pmVenc ? ['#c0392b', '🔴 Acciones vencidas'] : ['#13a37f', '🟢 Al día'], 'Acciones abiertas del plan de mejora. Una acción vencida es un compromiso sin cumplir.']
    ];
    $('cqK').innerHTML = tiles.map(t => '<div class="cq-t" style="--s:' + t[3][0] + '"><span>' + t[0] + '</span><b>' + esc(t[1]) + '</b><small>' + esc(t[2]) + '</small><div class="sem" style="color:' + t[3][0] + '">' + t[3][1] + '</div><details class="que"><summary>¿Qué mide?</summary><small>' + esc(t[4]) + '</small></details></div>').join('');
    graficas(M, R);
    tabla(M, R); oportunidad(M); encuesta(); obligaciones(); plan(); docs();
  }
  function graficas(M, R) {
    CQ.graf.forEach(g => { try { g.destroy(); } catch (e) {} }); CQ.graf = [];
    if (typeof Chart === 'undefined') return;
    const E = {}; CQ.enc.forEach(x => E[x.mes] = x);
    const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } } }, scales: { x: { grid: { display: false } }, y: { grid: { color: '#eef2f1' }, beginAtZero: true } } };
    const lab = M.map(mesTxt);
    CQ.graf.push(new Chart($('cqG1'), { type: 'line', data: { labels: lab, datasets: [
      { label: 'Satisfacción global %', data: M.map(m => E[m] ? +E[m].satisfaccion_global_pct : null), borderColor: PAL[0], backgroundColor: PAL[0], borderWidth: 2, pointRadius: 4, spanGaps: true },
      { label: 'Recomendaría %', data: M.map(m => E[m] ? +E[m].recomendaria_pct : null), borderColor: PAL[1], backgroundColor: PAL[1], borderWidth: 2, pointRadius: 4, pointStyle: 'rectRot', spanGaps: true },
      { label: 'Meta ' + META.sat + '%', data: M.map(() => META.sat), borderColor: '#9aa9a5', borderDash: [5, 4], borderWidth: 1, pointRadius: 0 }] },
      options: Object.assign({}, base, { scales: { x: base.scales.x, y: { min: 0, max: 100, grid: { color: '#eef2f1' }, ticks: { callback: v => v + '%' } } } }) }));
    const esps = Object.keys(R.porEsp).filter(k => R.porEsp[k].c).sort((a, b) => R.porEsp[b].c - R.porEsp[a].c).slice(0, 10);
    CQ.graf.push(new Chart($('cqG2'), { type: 'bar', data: { labels: esps, datasets: [{ label: 'Días promedio', data: esps.map(k => Math.round(R.porEsp[k].d / R.porEsp[k].c * 10) / 10), backgroundColor: PAL[1], borderRadius: 4, maxBarThickness: 26 }] },
      options: Object.assign({}, base, { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.raw + ' días · ' + R.porEsp[c.label].c + ' citas' } } }, scales: { x: { beginAtZero: true, grid: { color: '#eef2f1' } }, y: { grid: { display: false } } } }) }));
    const P = {}; (CQ.datos.pqrs || []).forEach(x => P[x.mes] = x);
    CQ.graf.push(new Chart($('cqG3'), { type: 'bar', data: { labels: lab, datasets: [
      { label: 'Quejas, reclamos y denuncias', data: M.map(m => P[m] ? +P[m].quejas : 0), backgroundColor: PAL[2], borderRadius: 4, stack: 'p' },
      { label: 'Peticiones, sugerencias y felicitaciones', data: M.map(m => P[m] ? +P[m].total - +P[m].quejas : 0), backgroundColor: PAL[0], borderRadius: 4, stack: 'p' }] },
      options: Object.assign({}, base, { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef2f1' } } } }) }));
    const V = {}; (CQ.datos.eventos || []).forEach(x => V[x.mes] = x);
    CQ.graf.push(new Chart($('cqG4'), { type: 'bar', data: { labels: lab, datasets: [
      { label: 'Incidentes', data: M.map(m => V[m] ? +V[m].incidentes : 0), backgroundColor: PAL[1], borderRadius: 4, stack: 'e' },
      { label: 'Eventos adversos', data: M.map(m => V[m] ? +V[m].adversos : 0), backgroundColor: PAL[3], borderRadius: 4, stack: 'e' }] },
      options: Object.assign({}, base, { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef2f1' } } } }) }));
  }
  function filasFicha(M) {
    const E = {}, P = {}, V = {}, C = {}, O = {}; CQ.enc.forEach(x => E[x.mes] = x); (CQ.datos.pqrs || []).forEach(x => P[x.mes] = x); (CQ.datos.eventos || []).forEach(x => V[x.mes] = x); (CQ.datos.citas || []).forEach(x => C[x.mes] = x);
    (CQ.datos.oportunidad || []).filter(o => o.especialidad === 'Medicina general').forEach(o => O[o.mes] = o);
    return M.map(m => ({ mes: m, encuestas: E[m] ? +E[m].encuestas : 0, satisfaccion: E[m] ? +E[m].satisfaccion_global_pct : null, recomendaria: E[m] ? +E[m].recomendaria_pct : null,
      op_mg: O[m] ? +O[m].promedio : null, citas: C[m] ? +C[m].total : 0, atendidas: C[m] ? +C[m].atendidas : 0, no_asistio: C[m] ? +C[m].no_asistio : 0, inasistencia: C[m] && (+C[m].atendidas + +C[m].no_asistio) ? pct(+C[m].no_asistio, +C[m].atendidas + +C[m].no_asistio) : null,
      pqrs: P[m] ? +P[m].total : 0, quejas: P[m] ? +P[m].quejas : 0, a_tiempo: P[m] && +P[m].respondidas ? pct(+P[m].a_tiempo, +P[m].respondidas) : null, eventos: V[m] ? +V[m].total : 0, adversos: V[m] ? +V[m].adversos : 0 }));
  }
  const v = (x, suf) => x == null ? '—' : x + (suf || '');
  function tabla(M) {
    const F = filasFicha(M);
    $('cqTabla').innerHTML = '<table><tr><th>Mes</th><th class="der">Encuestas</th><th class="der">Satisfacción</th><th class="der">Recomendaría</th><th class="der">Oport. med. general</th><th class="der">Citas</th><th class="der">Inasistencia</th><th class="der">PQRS</th><th class="der">Quejas</th><th class="der">PQRS a tiempo</th><th class="der">Eventos</th><th class="der">Adversos</th></tr>' +
      F.slice().reverse().map(f => '<tr><td><b>' + mesTxt(f.mes) + '</b></td><td class="der">' + f.encuestas + '</td><td class="der">' + v(f.satisfaccion, '%') + '</td><td class="der">' + v(f.recomendaria, '%') + '</td><td class="der">' + v(f.op_mg, ' d') + '</td><td class="der">' + f.citas + '</td><td class="der">' + v(f.inasistencia, '%') + '</td><td class="der">' + f.pqrs + '</td><td class="der">' + f.quejas + '</td><td class="der">' + v(f.a_tiempo, '%') + '</td><td class="der">' + f.eventos + '</td><td class="der">' + f.adversos + '</td></tr>').join('') + '</table>' +
      '<p class="muted" style="font-size:12px;margin:6px 0 0">Las citas se cuentan desde la agenda de la nube (empezó en diciembre de 2026); para meses anteriores use Manager. Satisfacción: encuestas 2024–2026 importadas y las nuevas.</p>';
  }
  function oportunidad(M) {
    const O = CQ.datos.oportunidad || [], esps = [...new Set(O.map(o => o.especialidad))].sort(), ult = M.slice(-6);
    const idx = {}; O.forEach(o => idx[o.especialidad + '|' + o.mes] = o);
    $('cqOp').innerHTML = esps.length ? '<table><tr><th>Especialidad</th>' + ult.map(m => '<th class="der">' + mesTxt(m) + '</th>').join('') + '<th class="der">Periodo</th></tr>' + esps.map(e => { const r = O.filter(o => o.especialidad === e), c = r.reduce((s, x) => s + +x.citas, 0), d = r.reduce((s, x) => s + +x.dias, 0);
      return '<tr><td>' + esc(e) + '</td>' + ult.map(m => { const o = idx[e + '|' + m]; return '<td class="der">' + (o ? o.promedio + ' d <span class="muted">(' + o.citas + ')</span>' : '—') + '</td>'; }).join('') + '<td class="der"><b>' + (c ? (Math.round(d / c * 100) / 100) + ' d' : '—') + '</b> <span class="muted">' + c + ' citas</span></td></tr>'; }).join('') + '</table>' : '<p class="muted">Aún no hay citas con fecha en el periodo.</p>';
  }
  function encuesta() {
    if (window.satTablero && $('cqSat')) window.satTablero($('cqSat')); /* v342 · tablero Res. 256 por mes, servicio y profesional */
    const E = CQ.enc.slice().reverse().slice(0, 6), C = CQ.com || [];
    $('cqEnc').innerHTML = (E.length ? '<table><tr><th>Mes</th><th class="der">Encuestas</th><th class="der">Satisfacción</th><th class="der">Recomendaría</th><th class="der">Bajas (≤3)</th></tr>' + E.map(x => '<tr><td>' + mesTxt(x.mes) + '</td><td class="der">' + x.encuestas + '</td><td class="der">' + v(x.satisfaccion_global_pct, '%') + '</td><td class="der">' + v(x.recomendaria_pct, '%') + '</td><td class="der">' + (+x.bajas ? '<b style="color:#c0392b">' + x.bajas + '</b>' : 0) + '</td></tr>').join('') + '</table>' : '<p class="muted">Sin encuestas en el periodo.</p>') +
      (C.length ? '<h4 style="margin:12px 0 4px">💬 Últimos comentarios</h4>' + C.map(x => '<div style="padding:6px 0;border-bottom:1px solid #e3ecea;font-size:13px"><b>' + (Math.min(x.p2_experiencia_global || 5, x.p3_recomendaria || 5) <= 3 ? '🔴' : '🟢') + ' ' + esc(String(x.fecha).split('-').reverse().join('/')) + '</b> · ' + esc(String(x.comentarios).slice(0, 220)) + '</div>').join('') : '');
  }
  async function obligaciones() {
    try {
      await cargarOblig();
      const L = OB.filter(o => OBL_CAL.indexOf(o.id) >= 0);
      const est = L.map(o => obEstado(o, obPeriodo(o))[0]);
      const orden = L.map((o, i) => [o, est[i] === 'ERROR' ? 0 : est[i] === 'PENDIENTE' ? 1 : 2]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      $('cqObl').innerHTML = htmlOblig(orden) || '<p class="muted">Sin obligaciones configuradas.</p>'; enlazarOblig(obligaciones);
    } catch (e) { $('cqObl').innerHTML = '<p class="muted">No se pudieron cargar los recordatorios.</p>'; }
  }
  /* ---------- Plan de mejora ---------- */
  function plan() {
    const F = { ABIERTAS: 'Abiertas', VENCIDAS: 'Vencidas', CUMPLIDA: 'Cumplidas', TODAS: 'Todas' }, hoy = hoyISO();
    $('cqPmF').innerHTML = Object.keys(F).map(k => '<button class="chip' + (CQ.filtroPlan === k ? ' on' : '') + '" data-pmf="' + k + '">' + F[k] + '</button>').join('');
    document.querySelectorAll('[data-pmf]').forEach(b => b.onclick = () => { CQ.filtroPlan = b.dataset.pmf; plan(); });
    const ab = x => ['PENDIENTE', 'EN CURSO'].indexOf(x.estado) >= 0, venc = x => ab(x) && x.fecha_limite && x.fecha_limite < hoy;
    const L = CQ.plan.filter(x => CQ.filtroPlan === 'TODAS' || (CQ.filtroPlan === 'ABIERTAS' ? ab(x) : CQ.filtroPlan === 'VENCIDAS' ? venc(x) : x.estado === CQ.filtroPlan));
    $('cqPm').innerHTML = L.length ? L.map(x => { const col = venc(x) ? '#c0392b' : x.estado === 'CUMPLIDA' ? '#13a37f' : x.estado === 'CANCELADA' ? '#95a5a6' : '#e08a1e';
      return '<div class="cq-pm" style="--s:' + col + '"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(x.accion) + '</b><span class="muted" style="font-size:12px">' + esc(x.origen) + ' · ' + (venc(x) ? '<b style="color:#c0392b">VENCIDA</b>' : esc(x.estado)) + '</span></div>' +
        '<div class="muted" style="font-size:13px">Hallazgo: ' + esc(x.hallazgo) + '</div><div style="font-size:13px">👤 ' + esc(x.responsable || 'Sin responsable') + ' · 📅 ' + (x.fecha_limite ? esc(x.fecha_limite.split('-').reverse().join('/')) : 'sin fecha') + (x.evidencia ? ' · ' + (/^https:\/\//.test(x.evidencia) ? '<a target="_blank" rel="noopener" href="' + esc(x.evidencia) + '">evidencia</a>' : esc(x.evidencia)) : '') + '</div>' +
        '<div class="cq-bar"><i style="width:' + (+x.avance || 0) + '%"></i></div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px"><span class="muted" style="font-size:12px">Avance ' + (+x.avance || 0) + '%</span>' + (edita() ? '<span><button class="btn sec peq" data-pme="' + x.id + '">Editar</button>' + (ab(x) ? ' <button class="btn peq" data-pmok="' + x.id + '">✓ Cumplida</button>' : '') + '</span>' : '') + '</div></div>'; }).join('') : '<p class="muted">Nada en esta lista.</p>';
    document.querySelectorAll('[data-pme]').forEach(b => b.onclick = () => formPlan(CQ.plan.find(x => x.id == b.dataset.pme)));
    document.querySelectorAll('[data-pmok]').forEach(b => b.onclick = async () => { const ev = prompt('Evidencia del cumplimiento (enlace del Drive o descripción):', ''); if (ev === null) return; const { error } = await sb.from('cal_plan_mejora').update({ estado: 'CUMPLIDA', avance: 100, evidencia: ev || null, cerrada_en: new Date().toISOString() }).eq('id', b.dataset.pmok); toast(error ? 'No se pudo: ' + error.message : '✔ Acción cumplida'); cargar(); });
  }
  function formPlan(x) {
    x = x || {}; const O = ['Indicador', 'PQRS', 'Evento adverso', 'Auditoría', 'Comité', 'Encuesta', 'Habilitación', 'PAMEC', 'Otro'], E = ['PENDIENTE', 'EN CURSO', 'CUMPLIDA', 'CANCELADA'];
    $('cqPmForm').innerHTML = '<div class="card" style="background:#f6faf9;margin-top:10px"><div class="grid g3"><div><label>Origen</label><select id="pmO">' + O.map(o => '<option' + (x.origen === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></div><div><label>Responsable</label><input id="pmR" value="' + esc(x.responsable || '') + '" maxlength="80"></div><div><label>Fecha límite</label><input type="date" id="pmF" value="' + esc(x.fecha_limite || '') + '"></div>' +
      '<div style="grid-column:1/-1"><label>Hallazgo (qué se encontró)</label><input id="pmH" value="' + esc(x.hallazgo || '') + '" maxlength="1000"></div><div style="grid-column:1/-1"><label>Acción de mejora (qué se va a hacer)</label><input id="pmA" value="' + esc(x.accion || '') + '" maxlength="1000"></div>' +
      '<div><label>Estado</label><select id="pmE">' + E.map(o => '<option' + ((x.estado || 'PENDIENTE') === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></div><div><label>Avance %</label><input type="number" min="0" max="100" step="10" id="pmV" value="' + (+x.avance || 0) + '"></div><div><label>Evidencia (enlace o nota)</label><input id="pmEv" value="' + esc(x.evidencia || '') + '"></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="pmG">Guardar</button><button class="btn sec" id="pmX">Cerrar</button>' + (x.id ? '<button class="btn sec" id="pmB" style="margin-left:auto">Eliminar</button>' : '') + '</div><div id="pmMsg"></div></div>';
    $('pmX').onclick = () => $('cqPmForm').innerHTML = '';
    if ($('pmB')) $('pmB').onclick = async () => { if (!confirm('¿Eliminar esta acción del plan de mejora?')) return; await sb.from('cal_plan_mejora').delete().eq('id', x.id); $('cqPmForm').innerHTML = ''; cargar(); };
    $('pmG').onclick = async () => {
      const r = { origen: $('pmO').value, responsable: $('pmR').value.trim() || null, fecha_limite: $('pmF').value || null, hallazgo: $('pmH').value.trim(), accion: $('pmA').value.trim(), estado: $('pmE').value, avance: Math.max(0, Math.min(100, +$('pmV').value || 0)), evidencia: $('pmEv').value.trim() || null };
      if (r.hallazgo.length < 3 || r.accion.length < 3) return msg('pmMsg', 'Escriba el hallazgo y la acción.', 'mal');
      if (r.estado === 'CUMPLIDA') { r.avance = 100; r.cerrada_en = new Date().toISOString(); }
      const q = x.id ? sb.from('cal_plan_mejora').update(r).eq('id', x.id) : sb.from('cal_plan_mejora').insert(Object.assign(r, { por: YO.nombre }));
      const { error } = await q; if (error) return msg('pmMsg', 'No se guardó: ' + esc(error.message), 'mal');
      $('cqPmForm').innerHTML = ''; toast('✔ Plan de mejora guardado'); cargar();
    };
  }
  /* ---------- Documentos ---------- */
  function docs() {
    const cats = [...new Set(CQ.docs.map(d => d.categoria))];
    $('cqDocs').innerHTML = cats.length ? cats.map(c => '<h4 style="margin:12px 0 2px;color:#0d5e74">' + esc(c) + '</h4>' + CQ.docs.filter(d => d.categoria === c).map(d => '<div class="cq-doc"><div>' + (d.enlace ? '<a target="_blank" rel="noopener" href="' + esc(d.enlace) + '"><b>📄 ' + esc(d.titulo) + '</b></a>' : '<b>📄 ' + esc(d.titulo) + '</b> <span class="muted" style="font-size:12px">· falta el enlace</span>') + '<br><span class="muted" style="font-size:12px">' + esc(d.codigo || '') + (d.version ? ' · versión ' + esc(d.version) : '') + (d.vigente ? '' : ' · NO VIGENTE') + '</span></div>' + (edita() ? '<button class="btn sec peq" data-dce="' + d.id + '">Editar</button>' : '') + '</div>').join('')).join('') : '<p class="muted">Sin documentos.</p>';
    document.querySelectorAll('[data-dce]').forEach(b => b.onclick = () => formDoc(CQ.docs.find(d => d.id == b.dataset.dce)));
  }
  function formDoc(d) {
    d = d || { categoria: 'Programa de calidad', vigente: true };
    $('cqDocForm').innerHTML = '<div class="card" style="background:#f6faf9;margin-top:10px"><div class="grid g2"><div><label>Categoría</label><input id="dcC" value="' + esc(d.categoria || '') + '" list="dcCats"><datalist id="dcCats">' + [...new Set(CQ.docs.map(x => x.categoria))].map(c => '<option>' + esc(c) + '</option>').join('') + '</datalist></div><div><label>Código</label><input id="dcK" value="' + esc(d.codigo || '') + '"></div>' +
      '<div style="grid-column:1/-1"><label>Nombre del documento</label><input id="dcT" value="' + esc(d.titulo || '') + '"></div><div style="grid-column:1/-1"><label>Enlace del Drive (https://…)</label><input id="dcE" value="' + esc(d.enlace || '') + '" placeholder="https://drive.google.com/…"></div>' +
      '<div><label>Versión</label><input id="dcV" value="' + esc(d.version || '') + '"></div><div><label style="text-transform:none;display:flex;gap:6px;align-items:center;margin-top:24px"><input type="checkbox" id="dcG" style="width:auto"' + (d.vigente ? ' checked' : '') + '> Vigente</label></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="dcOk">Guardar</button><button class="btn sec" id="dcX">Cerrar</button>' + (d.id ? '<button class="btn sec" id="dcB" style="margin-left:auto">Eliminar</button>' : '') + '</div><div id="dcMsg"></div></div>';
    $('dcX').onclick = () => $('cqDocForm').innerHTML = '';
    if ($('dcB')) $('dcB').onclick = async () => { if (!confirm('¿Quitar este documento de la lista? (el archivo del Drive no se toca)')) return; await sb.from('cal_documentos').delete().eq('id', d.id); $('cqDocForm').innerHTML = ''; cargar(); };
    $('dcOk').onclick = async () => {
      const r = { categoria: $('dcC').value.trim() || 'Programa de calidad', codigo: $('dcK').value.trim() || null, titulo: $('dcT').value.trim(), enlace: $('dcE').value.trim() || null, version: $('dcV').value.trim() || null, vigente: $('dcG').checked };
      if (r.titulo.length < 3) return msg('dcMsg', 'Escriba el nombre del documento.', 'mal');
      if (r.enlace && !/^https:\/\//.test(r.enlace)) return msg('dcMsg', 'El enlace debe empezar por https://', 'mal');
      const { error } = d.id ? await sb.from('cal_documentos').update(r).eq('id', d.id) : await sb.from('cal_documentos').insert(Object.assign(r, { por: YO.nombre }));
      if (error) return msg('dcMsg', 'No se guardó: ' + esc(error.message), 'mal');
      $('cqDocForm').innerHTML = ''; toast('✔ Documento guardado'); cargar();
    };
  }
  /* ---------- Excel ---------- */
  function cargarXlsx() { return window.XLSX ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
  async function exportar() {
    if (!CQ.datos) return toast('Espere a que carguen los indicadores.');
    try { await cargarXlsx(); } catch (e) { return toast('No se pudo cargar el generador de Excel. Revise el internet.'); }
    const M = meses(), wb = XLSX.utils.book_new(), add = (n, filas) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filas.length ? filas : [{ nota: 'Sin datos' }]), n);
    add('Indicadores mensuales', filasFicha(M).map(f => ({ Mes: f.mes, Encuestas: f.encuestas, 'Satisfacción global %': f.satisfaccion, 'Recomendaría %': f.recomendaria, 'Oportunidad medicina general (días)': f.op_mg, Citas: f.citas, Atendidas: f.atendidas, 'No asistió': f.no_asistio, 'Inasistencia %': f.inasistencia, PQRS: f.pqrs, Quejas: f.quejas, 'PQRS a tiempo %': f.a_tiempo, Eventos: f.eventos, 'Eventos adversos': f.adversos })));
    add('Oportunidad', (CQ.datos.oportunidad || []).map(o => ({ Mes: o.mes, Especialidad: o.especialidad, Citas: +o.citas, 'Días (numerador)': +o.dias, 'Promedio días': +o.promedio })));
    add('PQRS', (CQ.datos.pqrs || []).map(o => ({ Mes: o.mes, Total: +o.total, Quejas: +o.quejas, Felicitaciones: +o.felicitaciones, Respondidas: +o.respondidas, 'A tiempo': +o.a_tiempo, Vencidas: +o.vencidas })));
    add('Eventos', (CQ.datos.eventos || []).map(o => ({ Mes: o.mes, Total: +o.total, Incidentes: +o.incidentes, Adversos: +o.adversos, Graves: +o.graves, Gestionados: +o.gestionados })));
    add('Encuesta', CQ.enc.map(o => ({ Mes: o.mes, Encuestas: +o.encuestas, 'Satisfacción %': +o.satisfaccion_global_pct, 'Recomendaría %': +o.recomendaria_pct, 'Prom. hora cita': +o.prom_hora_cita, 'Prom. global': +o.prom_global, 'Prom. trato': +o.prom_trato, 'Prom. médico': +o.prom_medico, TTP: +o.ttp, Particulares: +o.particulares, 'Calificaciones bajas': +o.bajas })));
    add('Plan de mejora', CQ.plan.map(x => ({ Origen: x.origen, Hallazgo: x.hallazgo, Acción: x.accion, Responsable: x.responsable, 'Fecha límite': x.fecha_limite, Estado: x.estado, 'Avance %': x.avance, Evidencia: x.evidencia })));
    XLSX.writeFile(wb, 'Indicadores_calidad_AMI_SALUD_' + hoyISO() + '.xlsx');
  }
  window.cqCargar = () => { base(); cargar(); };
})();
