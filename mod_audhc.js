/* AMI SALUD 360 Nube · v308 · 🔎 AUDITORÍA DE HISTORIAS CLÍNICAS (dentro de Calidad → Los 7 estándares → Historia clínica y registros)
   Saca una muestra aleatoria estratificada por servicio y profesional (función ami360.q_audhc_crear), evalúa sola una lista de chequeo
   de 13 ítems con los campos de la historia (Manager y 360), deja que la auditora ajuste cada ítem a mano y calcula la adherencia
   por ítem, por profesional y por servicio (ami360.q_audhc_recalcular). Informe imprimible / PDF desde el navegador.
   Tablas: q_auditorias_hc (encabezado, resultados, hallazgos, acciones, estado BORRADOR/APROBADA) y q_auditorias_hc_det (una fila por historia).
   La evidencia queda en q_evidencias con ref H16 (Historias clínicas completas y legibles). Usa del index: sb, YO, $, esc, toast, tpModal, hoyISO.
   Expone: window.audhcAbrir(), window.audhcVer(id), window.audhcUltimas (lista corta para el renglón de Calidad). */
(function () {
  const IT = [
    ['ident', 'Identificación', 'Identificación completa del paciente'], ['fecha', 'Fecha y hora', 'Fecha y hora de la atención'],
    ['motivo', 'Motivo', 'Motivo de consulta'], ['ea', 'Enf. actual', 'Enfermedad actual'], ['antec', 'Antecedentes', 'Antecedentes'],
    ['examen', 'Examen y SV', 'Examen físico y signos vitales'], ['dx', 'Dx CIE-10', 'Diagnóstico CIE-10'], ['plan', 'Plan y conducta', 'Plan y conducta'],
    ['formula', 'Fórmula', 'Fórmula médica (si aplica)'], ['firma', 'Firma y registro', 'Firma del profesional con nombre y registro'],
    ['consent', 'Consentimiento', 'Consentimiento informado (cuando aplica)'], ['legible', 'Legible', 'Registro legible (en sistema)'], ['blancos', 'Sin blancos', 'Sin espacios en blanco ni correcciones']];
  const EST = { C: ['✓', 'Cumple', '#13a37f'], P: ['½', 'Parcial', '#e3a21a'], N: ['✗', 'No cumple', '#d64545'], NA: ['NA', 'No aplica', '#8a9a96'], '': ['?', 'Por verificar', '#2e6fbd'] };
  const CICLO = ['C', 'P', 'N', 'NA', ''];
  const A = { lista: [], cab: null, det: [], cfg: null };
  const puede = () => typeof YO !== 'undefined' && YO && ['GERENCIA', 'CALIDAD'].indexOf(YO.rol) >= 0;
  const fmt = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const semC = p => p == null ? '#8a9a96' : p >= 90 ? '#13a37f' : p >= 60 ? '#e3a21a' : '#d64545';
  const pc = p => p == null ? '—' : (Math.round(p * 10) / 10).toString().replace('.', ',') + ' %';
  const ini = n => String(n || '').trim().split(/\s+/).map(x => x[0] || '').join('').toUpperCase().slice(0, 4);
  const CSS = `.ah h2{margin:0 0 4px;color:#0f6f5c}.ah .ah-p{font-size:13px;color:#4a5f5a;margin:2px 0 10px}
.ah .ah-f{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;background:#f4faf8;border:1px solid #d8e6e2;border-radius:14px;padding:10px;margin-bottom:12px}
.ah .ah-f label{display:flex;flex-direction:column;font-size:12px;color:#3f5752;gap:3px}.ah .ah-f input{font:inherit;font-size:15px;padding:7px 8px;border:1px solid #cfe0db;border-radius:9px;width:110px}
.ah .ah-b{border:0;border-radius:10px;padding:9px 14px;font-weight:700;cursor:pointer;background:#0f6f5c;color:#fff;font-size:14px}.ah .ah-b.sec{background:#effaf6;color:#0f6f5c;border:1px solid #13a37f}.ah .ah-b:disabled{opacity:.6}
.ah .ah-l{display:flex;gap:10px;align-items:center;border:1px solid #e3ecea;border-left:7px solid var(--c);border-radius:14px;padding:10px 12px;margin:6px 0;background:#fff}
.ah .ah-l .t{flex:1;min-width:0}.ah .ah-l b{font-size:15px}.ah .ah-l small{display:block;color:#5b6f6a;font-size:12.5px}.ah .ah-pc{font-size:22px;font-weight:800;color:var(--c);white-space:nowrap}
.ah .ah-pill{display:inline-block;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:700;color:#fff;background:var(--c)}
.ah .ah-top{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0 12px}.ah .ah-top>div{flex:1;min-width:130px;border-radius:14px;padding:10px 12px;color:#fff;background:var(--c)}.ah .ah-top b{font-size:28px;display:block;line-height:1.1}.ah .ah-top small{font-size:12px}
.ah table{border-collapse:collapse;width:100%;margin:4px 0 12px}.ah td,.ah th{border-bottom:1px solid #e3ecea;padding:5px 6px;font-size:13px;text-align:left;vertical-align:middle}.ah th{color:#3f5752;font-size:12px}
.ah .ah-bar{height:8px;background:#e6efed;border-radius:8px;overflow:hidden;min-width:60px}.ah .ah-bar i{display:block;height:100%;border-radius:8px}
.ah h3{margin:14px 0 6px;font-size:15px;color:#18322c}.ah textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13.5px;border:1px solid #cfe0db;border-radius:10px;padding:8px;min-height:90px}
.ah .ah-h{border:1px solid #e3ecea;border-radius:14px;padding:9px 10px;margin:7px 0;background:#fff}.ah .ah-h p{margin:0 0 6px;font-size:13.5px}.ah .ah-h p small{color:#5b6f6a}
.ah .ah-ch{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:5px}.ah .ah-c{display:flex;align-items:center;gap:5px;border:1px solid var(--c);border-radius:9px;padding:5px 7px;background:#fff;font-size:12px;cursor:pointer;text-align:left;color:#18322c;font-family:inherit}
.ah .ah-c i{font-style:normal;font-weight:800;color:#fff;background:var(--c);border-radius:6px;min-width:22px;text-align:center;padding:1px 3px;font-size:11.5px}.ah .ah-c.aj{box-shadow:inset 0 0 0 2px #2e6fbd55}.ah .ah-c:disabled{cursor:default}
.ah .ah-h input{width:100%;box-sizing:border-box;font:inherit;font-size:13px;border:1px solid #e3ecea;border-radius:8px;padding:5px 7px;margin-top:6px}
.ah .ah-ley{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;color:#3f5752;margin:4px 0 8px}.ah .ah-ley span{display:inline-flex;gap:4px;align-items:center}.ah .ah-ley i{font-style:normal;color:#fff;border-radius:5px;padding:0 5px;font-weight:800}
.ah .ah-ac{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
@media(max-width:700px){.ah .ah-ch{grid-template-columns:repeat(2,minmax(0,1fr))}.ah .ah-top b{font-size:24px}.ah td,.ah th{font-size:12px;padding:4px}.ah .ah-f input{width:90px}}`;
  function css() { if (!document.querySelector('style.ah-css')) document.head.insertAdjacentHTML('beforeend', '<style class="ah-css">' + CSS + '</style>'); }
  async function cfg() {
    if (A.cfg) return A.cfg;
    try { const r = await sb.from('meta').select('valor').eq('clave', 'q_config').maybeSingle(); let v = r && r.data && r.data.valor; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = {}; } } A.cfg = v || {}; } catch (e) { A.cfg = {}; }
    return A.cfg;
  }
  async function cargarLista() {
    const { data, error } = await sb.from('q_auditorias_hc').select('id,creado,anio,tamano,universo,estado,pct_global,por,aprobado_por').order('creado', { ascending: false }).limit(30);
    if (error) throw error; A.lista = data || []; window.audhcUltimas = A.lista.slice(0, 5); return A.lista;
  }
  /* ---------- lista de auditorías ---------- */
  async function abrir() {
    css(); tpModal('<div class="ah"><p class="ah-p">Cargando auditorías…</p></div>', 860);
    try { await cargarLista(); } catch (e) { $('tpModalC').innerHTML = '<div class="ah"><div class="aviso nar">No se pudieron cargar las auditorías: ' + esc(e.message || e) + '</div></div>'; return; }
    const y = new Date().getFullYear();
    $('tpModalC').innerHTML = '<div class="ah"><h2>🔎 Auditoría de historias clínicas</h2><p class="ah-p">Muestra aleatoria estratificada por servicio y profesional. El sistema evalúa solo 13 ítems con los campos de cada historia; usted revisa y ajusta cada ítem tocándolo. Queda el informe para imprimir y la evidencia del criterio H16.</p>' +
      (puede() ? '<div class="ah-f"><label>Año<input type="number" id="ahAnio" value="' + y + '" min="2018" max="' + y + '"></label><label>Tamaño de la muestra<input type="number" id="ahN" value="30" min="5" max="300"></label><button class="ah-b" id="ahNueva">🎲 Sacar muestra y evaluar</button></div>' : '') +
      '<h3>Auditorías hechas</h3>' + (A.lista.map(a => '<div class="ah-l" style="--c:' + semC(a.pct_global) + '"><div class="t"><b>N.º ' + a.id + ' · ' + a.anio + '</b> <span class="ah-pill" style="--c:' + (a.estado === 'APROBADA' ? '#13a37f' : '#2e6fbd') + '">' + esc(a.estado) + '</span><small>' + (a.tamano || 0) + ' historias de ' + (a.universo || 0) + ' · ' + fmt(a.creado) + (a.por ? ' · ' + esc(a.por) : '') + '</small></div><span class="ah-pc">' + pc(a.pct_global) + '</span><button class="ah-b sec" data-ahver="' + a.id + '">Abrir</button></div>').join('') || '<p class="ah-p">Todavía no hay auditorías.</p>') + '</div>';
    const C = $('tpModalC');
    C.querySelectorAll('[data-ahver]').forEach(b => b.onclick = () => ver(+b.dataset.ahver));
    const bn = $('ahNueva'); if (bn) bn.onclick = async () => {
      const anio = +$('ahAnio').value || y, n = Math.max(5, Math.min(300, +$('ahN').value || 30));
      if (!confirm('Se sacará una muestra aleatoria de ' + n + ' historias del ' + anio + ' y se evaluará sola. Queda en BORRADOR para su revisión. ¿Seguir?')) return;
      bn.disabled = true; bn.textContent = 'Evaluando…';
      const { data, error } = await sb.rpc('q_audhc_crear', { p_anio: anio, p_n: n, p_por: YO.nombre });
      if (error) { bn.disabled = false; bn.textContent = '🎲 Sacar muestra y evaluar'; return toast('No se pudo crear: ' + error.message); }
      toast('✓ Auditoría N.º ' + data + ' creada en borrador'); ver(+data);
    };
  }
  /* ---------- una auditoría ---------- */
  async function cargarUna(id) {
    const [c, d] = await Promise.all([sb.from('q_auditorias_hc').select('*').eq('id', id).maybeSingle(), sb.from('q_auditorias_hc_det').select('*').eq('auditoria_id', id).order('servicio').order('profesional').order('fecha')]);
    if (c.error) throw c.error; if (d.error) throw d.error; if (!c.data) throw new Error('No existe la auditoría N.º ' + id);
    A.cab = c.data; A.det = d.data || [];
  }
  async function ver(id) {
    css(); if ($('tpModal').classList.contains('oculto')) tpModal('<div class="ah"><p class="ah-p">Cargando…</p></div>', 860);
    try { await cargarUna(id); } catch (e) { $('tpModalC').innerHTML = '<div class="ah"><div class="aviso nar">' + esc(e.message || e) + '</div></div>'; return; }
    pintarUna();
  }
  function tabla(L, cab) { return '<table><tr>' + cab.map(h => '<th>' + h + '</th>').join('') + '</tr>' + L.join('') + '</table>'; }
  const barra = p => '<div class="ah-bar"><i style="width:' + (p == null ? 0 : Math.max(2, p)) + '%;background:' + semC(p) + '"></i></div>';
  function pintarUna() {
    const a = A.cab, R = a.resultados || {}, ed = puede() && a.estado !== 'APROBADA', y = $('tpModal').scrollTop || 0;
    const items = (R.items || []);
    const peor = items.filter(i => i.pct != null).slice().sort((x, z) => x.pct - z.pct).slice(0, 3);
    let h = '<div class="ah"><div class="ah-ac" style="justify-content:space-between"><button class="ah-b sec" id="ahVolver">← Todas las auditorías</button><span><button class="ah-b sec" id="ahImp">🖨️ Informe (PDF)</button>' + (ed ? ' <button class="ah-b" id="ahApr">✔ Aprobar</button>' : '') + '</span></div>' +
      '<h2>Auditoría de historias clínicas N.º ' + a.id + ' · ' + a.anio + '</h2><p class="ah-p"><span class="ah-pill" style="--c:' + (a.estado === 'APROBADA' ? '#13a37f' : '#2e6fbd') + '">' + esc(a.estado) + '</span> · creada ' + fmt(a.creado) + ' · ' + (a.tamano || A.det.length) + ' historias de ' + (a.universo || '—') + ' · criterio ' + esc(a.criterio_ref || 'H16') + (a.aprobado_por ? ' · aprobó ' + esc(a.aprobado_por) + ' ' + fmt(a.aprobado_en) : '') + '</p>' +
      '<div class="ah-top"><div style="--c:' + semC(R.global) + '"><b>' + pc(R.global) + '</b><small>adherencia global (meta 90 %)</small></div><div style="--c:#2e6fbd"><b>' + (R.n || A.det.length) + '</b><small>historias auditadas</small></div><div style="--c:' + (R.por_verificar ? '#e3a21a' : '#13a37f') + '"><b>' + (R.por_verificar || 0) + '</b><small>ítems por verificar a mano</small></div></div>' +
      (peor.length ? '<p class="ah-p">Ítems más bajos: ' + peor.map(i => '<b>' + esc(i.titulo) + '</b> ' + pc(i.pct)).join(' · ') + '</p>' : '') +
      '<h3>Resultado por ítem</h3>' + tabla(items.map(i => '<tr><td>' + esc(i.titulo) + '</td><td>' + i.c + '</td><td>' + i.p + '</td><td>' + i.n + '</td><td>' + (i.na + i.pv) + '</td><td style="min-width:90px">' + barra(i.pct) + '</td><td><b style="color:' + semC(i.pct) + '">' + pc(i.pct) + '</b></td></tr>'), ['Ítem', '✓', '½', '✗', 'NA/?', '', '%']) +
      '<h3>Por profesional</h3>' + tabla((R.prof || []).map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + x.n + '</td><td style="min-width:90px">' + barra(x.pct) + '</td><td><b style="color:' + semC(x.pct) + '">' + pc(x.pct) + '</b></td></tr>'), ['Profesional', 'Historias', '', '%']) +
      '<h3>Por servicio</h3>' + tabla((R.serv || []).map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + x.n + '</td><td style="min-width:90px">' + barra(x.pct) + '</td><td><b style="color:' + semC(x.pct) + '">' + pc(x.pct) + '</b></td></tr>'), ['Servicio', 'Historias', '', '%']) +
      '<h3>Hallazgos</h3>' + (ed ? '<textarea id="ahHal">' + esc(a.hallazgos || '') + '</textarea>' : '<p class="ah-p" style="white-space:pre-line">' + esc(a.hallazgos || '—') + '</p>') +
      '<h3>Acciones de mejora</h3>' + (ed ? '<textarea id="ahAcc">' + esc(a.acciones || '') + '</textarea><div class="ah-ac"><button class="ah-b" id="ahGuar">💾 Guardar hallazgos y acciones</button><button class="ah-b sec" id="ahAuto">↺ Volver a los automáticos</button></div>' : '<p class="ah-p" style="white-space:pre-line">' + esc(a.acciones || '—') + '</p>') +
      '<h3>Historias de la muestra (' + A.det.length + ')</h3><p class="ah-p">' + (ed ? 'Toque un ítem para cambiarlo: cumple → parcial → no cumple → no aplica → por verificar. El borde azul marca lo que usted ajustó.' : 'Auditoría aprobada: solo lectura.') + '</p>' +
      '<div class="ah-ley">' + CICLO.map(k => '<span><i style="background:' + EST[k][2] + '">' + EST[k][0] + '</i>' + EST[k][1] + '</span>').join('') + '</div>' +
      A.det.map((d, n) => '<div class="ah-h" data-det="' + d.id + '"><p><b>' + (n + 1) + '. ' + esc(d.paciente || 'Paciente') + '</b> <small>· ' + fmt(d.fecha) + ' · ' + esc(d.profesional || '') + ' · ' + esc(d.servicio || '') + ' · ' + esc(d.fuente || '') + ' ' + esc(d.ref_id || '') + '</small></p><div class="ah-ch">' +
        IT.map(([k, cor, lar]) => { const v = d.items && d.items[k] != null ? d.items[k] : '', e = EST[v] || EST[''], aj = d.auto && (d.auto[k] == null ? '' : d.auto[k]) !== v;
          return '<button class="ah-c' + (aj ? ' aj' : '') + '" style="--c:' + e[2] + '" data-k="' + k + '" title="' + esc(lar) + ': ' + e[1] + '"' + (ed ? '' : ' disabled') + '><i>' + e[0] + '</i>' + esc(cor) + '</button>'; }).join('') +
        '</div>' + (ed ? '<input data-nota placeholder="Nota de la auditora (opcional)" value="' + esc(d.nota || '') + '" maxlength="400">' : (d.nota ? '<p class="ah-p">📝 ' + esc(d.nota) + '</p>' : '')) + '</div>').join('') + '</div>';
    const C = $('tpModalC'); C.innerHTML = h;
    if (y) $('tpModal').scrollTop = y;
    $('ahVolver').onclick = abrir; $('ahImp').onclick = informe;
    const ap = $('ahApr'); if (ap) ap.onclick = async () => {
      if (!confirm('¿Aprobar la auditoría N.º ' + a.id + '? Después ya no se pueden cambiar los ítems.')) return;
      const { error } = await sb.from('q_auditorias_hc').update({ estado: 'APROBADA', aprobado_por: YO.nombre, aprobado_en: new Date().toISOString() }).eq('id', a.id);
      if (error) return toast('No se guardó: ' + error.message); await sb.rpc('q_audhc_recalcular', { p_id: a.id }); toast('✓ Auditoría aprobada'); ver(a.id);
    };
    const g = $('ahGuar'); if (g) g.onclick = async () => {
      const { error } = await sb.from('q_auditorias_hc').update({ hallazgos: $('ahHal').value.trim(), acciones: $('ahAcc').value.trim(), editado: true, actualizado: new Date().toISOString() }).eq('id', a.id);
      if (error) return toast('No se guardó: ' + error.message); a.hallazgos = $('ahHal').value.trim(); a.acciones = $('ahAcc').value.trim(); a.editado = true; toast('✓ Guardado');
    };
    const au = $('ahAuto'); if (au) au.onclick = async () => {
      if (!confirm('Se reemplazan los hallazgos y acciones por los que arma el sistema con los resultados. ¿Seguir?')) return;
      const { error } = await sb.from('q_auditorias_hc').update({ editado: false }).eq('id', a.id); if (error) return toast('No se guardó: ' + error.message);
      await sb.rpc('q_audhc_recalcular', { p_id: a.id }); ver(a.id);
    };
    if (!ed) return;
    C.querySelectorAll('.ah-h').forEach(box => {
      const d = A.det.find(x => String(x.id) === box.dataset.det); if (!d) return;
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
        const k = b.dataset.k, v = d.items && d.items[k] != null ? d.items[k] : '', nv = CICLO[(CICLO.indexOf(v) + 1) % CICLO.length];
        const items = Object.assign({}, d.items || {}); items[k] = nv === '' ? null : nv;
        b.disabled = true;
        const { error } = await sb.from('q_auditorias_hc_det').update({ items, ajustado_por: YO.nombre, ajustado_en: new Date().toISOString() }).eq('id', d.id);
        if (error) { b.disabled = false; return toast('No se guardó: ' + error.message); }
        d.items = items;
        const r = await sb.rpc('q_audhc_recalcular', { p_id: a.id }); if (!r.error && r.data) a.resultados = r.data;
        if (!a.editado) { const x = await sb.from('q_auditorias_hc').select('hallazgos,acciones,pct_global').eq('id', a.id).maybeSingle(); if (x.data) Object.assign(a, x.data); }
        pintarUna();
      });
      const nt = box.querySelector('[data-nota]'); if (nt) nt.onchange = async () => { const { error } = await sb.from('q_auditorias_hc_det').update({ nota: nt.value.trim() || null }).eq('id', d.id); if (error) return toast('No se guardó: ' + error.message); d.nota = nt.value.trim(); toast('✓ Nota guardada'); };
    });
  }
  /* ---------- informe imprimible (formato membreteado) ---------- */
  async function informe() {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes.');
    const a = A.cab, R = a.resultados || {}, c = await cfg(), logo = new URL('logo_ami.png', location.href).href;
    const inst = c.institucion || 'AMI SALUD I.P.S. S.A.S.', nit = c.nit || '901.164.275-0', dir = c.direccion || 'Carrera 4 # 6-23, Anserma, Caldas', tel = c.telefono || '311 362 0668 · 606 347 0173';
    const serv = {}; A.det.forEach(d => { serv[d.servicio] = (serv[d.servicio] || 0) + 1; });
    const mk = v => { const e = EST[v == null ? '' : v] || EST['']; return '<span style="color:' + e[2] + ';font-weight:700">' + e[0] + '</span>'; };
    const lineas = t => esc(t || '—').replace(/\n/g, '<br>');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe de auditoría de historias clínicas N.º ' + a.id + '</title><style>@page{size:letter;margin:14mm 12mm 18mm}body{font-family:Arial,Helvetica,sans-serif;color:#18322c;font-size:12px;margin:0}' +
      '.mem{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0f6f5c;padding-bottom:6px;margin-bottom:10px}.mem img{height:54px}.mem .t{flex:1}.mem .t b{font-size:15px;color:#0f6f5c;display:block}.mem .u{font-size:10px;letter-spacing:.12em;color:#0f6f5c;border:1px solid #0f6f5c;border-radius:4px;padding:3px 6px}' +
      'h1{font-size:17px;color:#0f6f5c;margin:6px 0 2px}h2{font-size:13.5px;color:#0f6f5c;margin:14px 0 4px;border-bottom:1px solid #cfe0db;padding-bottom:2px}p{margin:3px 0;line-height:1.4}table{border-collapse:collapse;width:100%;margin:4px 0}td,th{border:1px solid #bbb;padding:3px 5px;font-size:11px;text-align:left;vertical-align:top}th{background:#eef6f3}' +
      '.k{display:flex;gap:10px;margin:8px 0}.k div{flex:1;border:1px solid #cfe0db;border-radius:8px;padding:6px 8px}.k b{font-size:20px;display:block}.bor{color:#2e6fbd;font-weight:700}.pie{position:fixed;bottom:0;left:0;right:0;border-top:1px solid #0f6f5c;font-size:9.5px;color:#3f5752;text-align:center;padding-top:3px}.fir{display:flex;gap:40px;margin-top:34px}.fir div{flex:1;border-top:1px solid #333;padding-top:4px;font-size:11px}' +
      '.det td{font-size:10px;text-align:center}.det td:first-child,.det td:nth-child(2){text-align:left}</style></head><body>' +
      '<div class="mem"><img src="' + logo + '" alt="" onerror="this.style.display=\'none\'"><div class="t"><b>' + esc(inst) + '</b>NIT ' + esc(nit) + ' · Sistema de Gestión de Calidad</div><span class="u">USO INSTITUCIONAL</span></div>' +
      '<h1>Informe de auditoría de historias clínicas N.º ' + a.id + ' · año ' + a.anio + '</h1><p>Fecha del informe: ' + fmt(hoyISO()) + ' · Estado: <span class="bor">' + esc(a.estado) + (a.estado === 'BORRADOR' ? ' (pendiente de revisión por la líder de calidad)' : '') + '</span> · Criterio: ' + esc(a.criterio_ref || 'H16') + ' · Auditora: ' + esc(a.auditor || 'Calidad') + '</p>' +
      '<h2>1. Objetivo</h2><p>' + lineas(a.objetivo) + '</p><h2>2. Alcance</h2><p>' + lineas(a.alcance) + '</p>' +
      '<h2>3. Metodología y muestra</h2><p>' + lineas(a.metodologia) + '</p><p>Tamaño de la muestra: <b>' + (a.tamano || A.det.length) + '</b> historias de un universo de <b>' + (a.universo || '—') + '</b>. Distribución: ' + Object.keys(serv).map(s => esc(s) + ' ' + serv[s]).join(' · ') + '.</p>' +
      '<h2>4. Resultados</h2><div class="k"><div><b style="color:' + semC(R.global) + '">' + pc(R.global) + '</b>Adherencia global (meta ≥ 90 %)</div><div><b>' + (R.n || A.det.length) + '</b>Historias auditadas</div><div><b>' + (R.por_verificar || 0) + '</b>Ítems por verificar</div></div>' +
      '<table><tr><th>#</th><th>Ítem de la lista de chequeo</th><th>Cumple</th><th>Parcial</th><th>No cumple</th><th>No aplica / por verificar</th><th>Adherencia</th></tr>' + (R.items || []).map((i, n) => '<tr><td>' + (n + 1) + '</td><td>' + esc(i.titulo) + '</td><td>' + i.c + '</td><td>' + i.p + '</td><td>' + i.n + '</td><td>' + (i.na + i.pv) + '</td><td><b style="color:' + semC(i.pct) + '">' + pc(i.pct) + '</b></td></tr>').join('') + '</table>' +
      '<table style="margin-top:8px"><tr><th>Profesional</th><th>Historias</th><th>Adherencia</th></tr>' + (R.prof || []).map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + x.n + '</td><td>' + pc(x.pct) + '</td></tr>').join('') + '</table>' +
      '<table style="margin-top:8px"><tr><th>Servicio</th><th>Historias</th><th>Adherencia</th></tr>' + (R.serv || []).map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + x.n + '</td><td>' + pc(x.pct) + '</td></tr>').join('') + '</table>' +
      '<h2>5. Detalle de la muestra</h2><table class="det"><tr><th>#</th><th>Historia · profesional</th>' + IT.map(([k, cor]) => '<th style="font-size:9px">' + esc(cor) + '</th>').join('') + '</tr>' +
      A.det.map((d, n) => '<tr><td>' + (n + 1) + '</td><td>' + esc(d.fuente) + ' ' + esc(d.ref_id) + ' · ' + fmt(d.fecha) + ' · pac. ' + esc(ini(d.paciente)) + '<br>' + esc(d.profesional || '') + '</td>' + IT.map(([k]) => '<td>' + mk(d.items ? d.items[k] : null) + '</td>').join('') + '</tr>').join('') + '</table><p style="font-size:10px">✓ cumple · ½ parcial · ✗ no cumple · NA no aplica · ? por verificar. Pacientes con iniciales por confidencialidad.</p>' +
      '<h2>6. Hallazgos</h2><p>' + lineas(a.hallazgos) + '</p><h2>7. Acciones de mejora</h2><p>' + lineas(a.acciones) + '</p>' +
      '<p style="margin-top:8px">Seguimiento: las acciones quedan en el plan de mejora del 360 (Calidad → Plan de mejora) y se verifican en la siguiente auditoría.</p>' +
      '<div class="fir"><div>Elaboró: ' + esc(a.auditor || 'Líder de calidad') + '<br>Jefe de calidad</div><div>Revisó y aprobó: ' + esc(a.aprobado_por || '') + '<br>Representante legal</div></div>' +
      '<div class="pie">' + esc(inst) + ' · NIT ' + esc(nit) + ' · ' + esc(dir) + ' · ' + esc(tel) + '</div><script>onload=()=>setTimeout(()=>print(),600)<\/script></body></html>');
    w.document.close();
  }
  window.audhcAbrir = abrir;
  window.audhcVer = ver;
  window.audhcInforme = async function (id) { await cargarUna(id); return informe(); };
  /* enlace de la evidencia: ?audhc=N abre la auditoría apenas inicie sesión alguien de gerencia o calidad */
  const q = new URLSearchParams(location.search).get('audhc');
  if (q && /^\d+$/.test(q)) { let n = 0; const t = setInterval(() => { n++; if (n > 600) return clearInterval(t); if (typeof YO !== 'undefined' && YO && YO.rol && YO.rol !== 'PENDIENTE') { clearInterval(t); try { history.replaceState(null, '', location.pathname); } catch (e) {} if (puede()) ver(+q); } }, 1000); }
})();
