/* AMI SALUD 360 Nube · MIS ATENCIONES Y MI LIQUIDACIÓN (especialistas) + RESUMEN MENSUAL (gerencia) · v62 · 12 dic 2026
   - Especialista enlazado: tarjeta en Mi espacio con el mes, pacientes atendidos, días, lo que se le liquida (nunca precios de la clínica) y PDF.
   - Gerencia: tarjeta «🩺 Especialistas del mes» con resumen, detalle, planilla del mes, enlace de cada funcionario con su nombre de profesional y Excel.
   Base: mis_atenciones_esp, ger_esp_resumen, ger_esp_detalle, ger_esp_enlazar. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const mesTxt = m => new Date(String(m).slice(0, 7) + '-15T12:00:00').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const hoyMes = () => new Date().toISOString().slice(0, 7);
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const SECS = () => (typeof SECCIONES !== 'undefined' ? SECCIONES : []).filter(s => ['CONSULTA', 'LABORATORIO', 'MEDICAMENTOS'].indexOf(s[0]) < 0);
  let MES = hoyMes();

  function selMes(id) { const o = []; const d = new Date(); for (let i = 0; i < 12; i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 15); const v = x.toISOString().slice(0, 7); o.push('<option value="' + v + '"' + (v === MES ? ' selected' : '') + '>' + mesTxt(v) + '</option>'); } return '<select id="' + id + '" style="width:auto">' + o.join('') + '</select>'; }
  function tarjeta(id) { const sec = document.getElementById('t-mi'); if (!sec) return null; let c = document.getElementById(id); if (!c) { c = document.createElement('div'); c.id = id; c.className = 'card'; sec.appendChild(c); } return c; }
  function tabla(F) {
    return '<div style="overflow:auto;margin-top:8px"><table><tr><th>Fecha</th><th>Paciente</th><th>Procedimiento</th><th class="der">Se le liquida</th></tr>' +
      F.map(f => '<tr><td>' + fec(f.fecha) + '</td><td>' + E(f.paciente) + '</td><td style="font-size:12.5px">' + E(f.servicio) + '</td><td class="der">' + (f.estado === 'PENDIENTE' ? '<span style="color:#b9770e;font-weight:700">Por definir</span>' : '<b>' + $$(f.liquida || 0) + '</b>') + '</td></tr>').join('') + '</table></div>';
  }
  function pdf(nombre, r, F) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para descargar el PDF.');
    w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Liquidación ' + E(nombre) + ' ' + mesTxt(MES) + '</title><style>body{font:13px Arial;margin:28px;color:#18322c}h1{color:#0f6f5c;font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border-bottom:1px solid #dfe9e6;padding:6px;text-align:left}th{background:#eefaf5}.der{text-align:right}.k{display:inline-block;margin:10px 18px 0 0}.k b{display:block;font-size:18px;color:#0f6f5c}</style></head><body>' +
      '<h1>AMI SALUD I.P.S. S.A.S. · Atenciones y liquidación del especialista</h1><p>NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas</p><p><b>' + E(nombre) + '</b> · ' + mesTxt(MES) + '</p>' +
      '<div class="k">Pacientes<b>' + r.pacientes + '</b></div><div class="k">Atenciones<b>' + r.atenciones + '</b></div><div class="k">Días<b>' + r.dias + '</b></div><div class="k">Total a liquidar<b>' + $$(r.total) + '</b></div>' +
      tabla(F).replace('overflow:auto;', '') + (r.pendientes ? '<p>⚠️ ' + r.pendientes + ' atención(es) con valor por definir por gerencia.</p>' : '') + '<p style="margin-top:20px;color:#6b7f7a">Generado el ' + new Date().toLocaleString('es-CO') + ' desde AMI SALUD 360.</p><script>print()<\/script></body></html>');
    w.document.close();
  }

  /* ---------- Especialista ---------- */
  async function mia() {
    const { data: r, error } = await sb.rpc('mis_atenciones_esp', { p_mes: MES + '-01' });
    if (error || !r || !r.vinculado) { const c = document.getElementById('elMia'); if (c) c.remove(); return; }
    const c = tarjeta('elMia'); if (!c) return; const F = r.filas || [];
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">💵 Mis atenciones y mi liquidación</h3><span>' + selMes('elMes') + ' <button class="btn sec peq" id="elPdf">⬇ PDF</button></span></div>' +
      '<div class="grid g3" style="margin-top:10px;text-align:center"><div class="card" style="margin:0;padding:10px"><small class="muted">Pacientes</small><div style="font-size:24px;font-weight:800">' + r.pacientes + '</div></div><div class="card" style="margin:0;padding:10px"><small class="muted">Días que vino</small><div style="font-size:24px;font-weight:800">' + r.dias + '</div></div><div class="card" style="margin:0;padding:10px"><small class="muted">Total a liquidar</small><div style="font-size:24px;font-weight:800;color:var(--v)">' + $$(r.total) + '</div></div></div>' +
      (r.pendientes ? '<div class="aviso nar" style="margin-top:8px">' + r.pendientes + ' atención(es) con valor por definir: gerencia las completa.</div>' : '') +
      (F.length ? tabla(F) : '<p class="muted" style="margin:10px 0 0">No hay atenciones registradas en ' + mesTxt(MES) + '.</p>');
    document.getElementById('elMes').onchange = e => { MES = e.target.value; mia(); };
    document.getElementById('elPdf').onclick = () => pdf(r.nombre, r, F);
  }

  /* ---------- Gerencia ---------- */
  async function resumen() {
    const c = tarjeta('elGer'); if (!c) return;
    c.innerHTML = '<h3 style="margin:0;color:var(--v)">🩺 Especialistas del mes</h3><p class="muted">Cargando…</p>';
    const { data: r, error } = await sb.rpc('ger_esp_resumen', { p_mes: MES + '-01' });
    if (error) { c.innerHTML = '<h3 style="margin:0;color:var(--v)">🩺 Especialistas del mes</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const L = r.especialistas || [], tot = L.reduce((s, x) => s + (+x.total || 0), 0);
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">🩺 Especialistas del mes</h3><span>' + selMes('egMes') + ' <button class="btn sec peq" id="egCsv">⬇ Excel</button> <button class="btn sec peq" id="egEnl">🔗 Enlazar especialista</button></span></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0">Pacientes atendidos y lo que se le liquida a cada uno según las atenciones registradas y sus tarifas. Total del mes: <b>' + $$(tot) + '</b>.</p>' +
      (L.length ? '<div style="overflow:auto"><table><tr><th>Especialista</th><th>Contrato</th><th class="der">Días</th><th class="der">Pacientes</th><th class="der">A liquidar</th><th>Planilla del mes</th><th></th></tr>' +
        L.map(x => '<tr><td><b>' + E(x.nombre) + '</b><br><small class="muted">' + E(x.cargo || x.rol || '') + '</small></td><td style="font-size:12.5px">' + E((x.modalidad || '—').replace(/_/g, ' ').toLowerCase()) + '</td><td class="der">' + x.dias + '</td><td class="der">' + x.pacientes + '</td><td class="der"><b>' + $$(x.total) + '</b>' + (x.pendientes ? '<br><small style="color:#b9770e">' + x.pendientes + ' por definir</small>' : '') + '</td><td>' + (x.modalidad === 'PRESTACION_SERVICIOS' ? (x.planilla_mes ? '✅ Subida' : '<span style="color:#c0392b;font-weight:700">Falta</span>') : '<span class="muted">No aplica</span>') + '</td><td style="white-space:nowrap"><button class="btn sec peq" data-egv="' + x.id + '">Ver</button> <button class="btn sec peq" data-ege="' + x.id + '">Enlace</button></td></tr>' +
          '<tr class="oculto" id="egD' + x.id + '"><td colspan="7"></td></tr>').join('') + '</table></div>'
        : '<p class="muted">Todavía no hay especialistas enlazados. Cuando se registren y les dé módulos, toque «Enlazar especialista».</p>') +
      ((r.sin_enlazar || []).length ? '<p class="muted" style="font-size:12.5px;margin-top:8px">Profesionales que aparecen en la agenda o en las atenciones y no están enlazados: ' + r.sin_enlazar.map(E).join(', ') + '.</p>' : '');
    document.getElementById('egMes').onchange = e => { MES = e.target.value; resumen(); };
    document.getElementById('egCsv').onclick = () => { const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; const csv = '﻿' + ['Especialista;Cargo;Contrato;Días;Pacientes;Atenciones;A liquidar;Por definir;Planilla del mes'].concat(L.map(x => [x.nombre, x.cargo || '', x.modalidad || '', x.dias, x.pacientes, x.atenciones, Math.round(x.total), x.pendientes, x.modalidad === 'PRESTACION_SERVICIOS' ? (x.planilla_mes ? 'Sí' : 'Falta') : 'No aplica'].map(q).join(';'))).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'Especialistas_' + MES + '.csv'; a.click(); };
    document.getElementById('egEnl').onclick = () => enlazar(null, r.sin_enlazar || []);
    c.querySelectorAll('[data-ege]').forEach(b => b.onclick = () => enlazar(L.find(x => x.id === +b.dataset.ege), r.sin_enlazar || []));
    c.querySelectorAll('[data-egv]').forEach(b => b.onclick = async () => { const tr = document.getElementById('egD' + b.dataset.egv); if (!tr.classList.contains('oculto')) return tr.classList.add('oculto'); tr.classList.remove('oculto'); tr.firstChild.innerHTML = 'Cargando…'; const { data: F, error: e2 } = await sb.rpc('ger_esp_detalle', { p_personal: +b.dataset.egv, p_mes: MES + '-01' }); tr.firstChild.innerHTML = e2 ? E(e2.message) : (F && F.length ? tabla(F) : '<span class="muted">Sin atenciones este mes.</span>'); });
  }
  async function enlazar(x, sinEnl) {
    const { data: P } = await sb.from('personal').select('id,nombre,rol,esp_profesionales,esp_secciones').eq('activo', true).order('nombre');
    const L = (P || []).filter(p => p.rol !== 'PENDIENTE' || true);
    const v = document.getElementById('egDlg'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="egDlg" style="position:fixed;inset:0;background:#0008;z-index:1002;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto"><div class="card" style="max-width:560px;width:100%;margin-top:30px">' +
      '<h3 style="margin:0 0 6px;color:var(--v)">🔗 Enlazar especialista</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Diga con qué nombre aparece en la agenda y en las atenciones, y qué secciones atiende. Así ve solo lo suyo.</p>' +
      '<label>Funcionario</label><select id="egP">' + L.map(p => '<option value="' + p.id + '"' + (x && x.id === p.id ? ' selected' : '') + '>' + E(p.nombre) + ' · ' + E(p.rol) + '</option>').join('') + '</select>' +
      '<label style="margin-top:8px">Nombre(s) como profesional (separados por coma)</label><input id="egN" list="egNL" placeholder="Ej.: Dr. Juan Pablo Cárdenas"><datalist id="egNL">' + sinEnl.map(n => '<option>' + E(n) + '</option>').join('') + '</datalist>' +
      '<label style="margin-top:8px">Secciones que atiende (para atenciones sin nombre de profesional)</label><div id="egS" style="display:flex;flex-wrap:wrap;gap:6px 14px">' + SECS().map(s => '<label style="display:flex;gap:6px;align-items:center;text-transform:none;font-weight:600;font-size:13.5px;color:var(--t)"><input type="checkbox" value="' + s[0] + '">' + E(s[1]) + '</label>').join('') + '</div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn sec" id="egNo">Cerrar</button><button class="btn" id="egOk">Guardar</button></div></div></div>');
    const pinta = () => { const p = L.find(q => q.id === +document.getElementById('egP').value) || {}; document.getElementById('egN').value = (p.esp_profesionales || []).join(', '); document.querySelectorAll('#egS input').forEach(i => i.checked = (p.esp_secciones || []).indexOf(i.value) >= 0); };
    document.getElementById('egP').onchange = pinta; pinta();
    document.getElementById('egNo').onclick = () => document.getElementById('egDlg').remove();
    document.getElementById('egOk').onclick = async () => {
      const { error } = await sb.rpc('ger_esp_enlazar', { p_personal: +document.getElementById('egP').value, p_profesionales: document.getElementById('egN').value.split(',').map(s => s.trim()).filter(Boolean), p_secciones: [...document.querySelectorAll('#egS input:checked')].map(i => i.value) });
      if (error) return toast('No se guardó: ' + error.message);
      toast('✓ Enlazado'); document.getElementById('egDlg').remove(); resumen();
    };
  }

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__el) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { if (ger()) resumen(); else mia(); } catch (e) {} return r; }; window.cargarMi.__el = 1; clearInterval(espera); }
  }, 300);
})();
