/* AMI SALUD 360 Nube · TABLERO DE GERENCIA + BÚSQUEDA GLOBAL (v43, 11 dic 2026)
   - Lo urgente del día con semáforos: citas sin gestionar (espera y responsable), liquidación, farmacia, TTP (mora y recaudo),
     PQRS, encuesta de satisfacción, tareas atrasadas y avisos de citas nuevas. Cada tarjeta lleva al módulo.
   - También se muestra arriba en «Inicio» para gerencia.
   - Búsqueda global en el encabezado (paciente, cédula o celular) para todo el personal.
   Datos: funciones ger_tablero, citas_sin_gestionar, ger_notif_leer y buscar_global (la base revisa los permisos).
   Usa del index: sb, YO, $, esc, pesos, toast, irA, hoyISO. */
(function () {
  const TB = { d: null, t: null };
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const n = v => Number(v) || 0;
  const horas = h => { h = n(h); return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? String(Math.round(h * 10) / 10).replace('.', ',') + ' h' : Math.round(h / 24) + ' días'; };
  const fec = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const CSS = `.tbm .tb-hero{background:linear-gradient(135deg,#123c33,#0f6f5c 60%,#13a37f);color:#fff;border-radius:18px;padding:16px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.tbm .tb-hero h2{margin:0;font-size:21px}.tbm .tb-hero p{margin:3px 0 0;opacity:.9}
.tb-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-bottom:12px}
.tb-c{background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 1px 4px #0001;border-top:6px solid var(--s,#95a5a6);cursor:pointer;transition:transform .12s,box-shadow .12s;text-align:left;font:inherit;color:inherit;border-left:0;border-right:0;border-bottom:0}
.tb-c:hover{transform:translateY(-2px);box-shadow:0 6px 16px #0002}
.tb-c h4{margin:0 0 4px;font-size:14px;color:#4a5f5a;display:flex;justify-content:space-between;gap:6px}.tb-c b.big{display:block;font-size:30px;line-height:1.1;color:var(--s)}
.tb-c .det{font-size:12.5px;color:#4a5f5a;margin-top:4px;line-height:1.45}.tb-sem{font-size:12px;font-weight:800;color:var(--s)}
.tb-l{background:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 1px 4px #0001;margin-bottom:12px}.tb-l h3{margin:0 0 8px;color:var(--v);font-size:16px}
.tb-f{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid #eef2f1;padding:6px 0;font-size:13.5px;align-items:center}.tb-f:last-child{border-bottom:0}
.tb-p{display:inline-block;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:800;background:#eef6f3;color:#0f6f5c;margin-left:4px}.tb-p.r{background:#fdecea;color:#c0392b}.tb-p.n{background:#fef5e7;color:#b9770e}
#gBusc{position:relative;flex:0 1 330px}#gBusc input{width:100%;border:0;border-radius:10px;padding:7px 10px;font:inherit;font-size:14px;background:#ffffffe6;color:#18322c}
#gRes{position:absolute;right:0;top:40px;width:min(440px,92vw);max-height:70vh;overflow:auto;background:#fff;color:#18322c;border-radius:14px;box-shadow:0 12px 32px #0004;padding:8px 10px;z-index:50}
#gRes h5{margin:8px 0 4px;color:#0f6f5c;font-size:12.5px;text-transform:uppercase;letter-spacing:.04em}#gRes .it{padding:6px 4px;border-bottom:1px solid #eef2f1;font-size:13.5px;cursor:pointer}#gRes .it:hover{background:#f4f8f7}
@media(max-width:700px){#gBusc{flex:1 1 120px}.tb-c b.big{font-size:26px}}`;
  function estilos() { if ($('tbCss')) return; const s = document.createElement('style'); s.id = 'tbCss'; s.textContent = CSS; document.head.appendChild(s); }
  const SEM = { r: ['#c0392b', '🔴 Actuar hoy'], n: ['#d68910', '🟠 Revisar'], v: ['#13a37f', '🟢 Bien'], g: ['#95a5a6', '⚪ Sin datos'] };

  function tarjetas(d) {
    const C = [];
    const ci = d.citas || {}, lq = d.liquidacion || {}, fa = d.farmacia || {}, tt = d.ttp || {}, pq = d.pqrs || {}, en = d.encuesta || {}, ta = d.tareas || {}, av = d.avisos || {};
    const sinG = n(ci.por_llamar) + n(ci.por_confirmar), mayor = (ci.lista || [])[0];
    C.push({ ir: 'citas', t: '🗓️ Citas sin gestionar (+2 h)', v: sinG, s: sinG ? (sinG >= 5 || (mayor && mayor.horas >= 24) ? 'r' : 'n') : 'v',
      det: n(ci.por_llamar) + ' por llamar · ' + n(ci.por_confirmar) + ' por confirmar' + (mayor ? '<br>La más vieja: ' + esc(mayor.paciente) + ' · ' + horas(mayor.horas) : '') + '<br>Nuevas hoy: ' + n(ci.nuevas_hoy) + ' · fecha pendiente: ' + n(ci.fecha_pendiente) });
    C.push({ ir: 'liquida', t: '🧾 Liquidación', v: n(lq.dias_sin_liquidar), s: lq.error ? 'g' : (n(lq.avisos) || n(lq.modificadas) || n(lq.dias_sin_liquidar) > 3 ? 'r' : n(lq.dias_sin_liquidar) ? 'n' : 'v'),
      det: 'días sin liquidar (14 días)' + (lq.primer_pendiente ? ' desde ' + fec(lq.primer_pendiente) : '') + '<br>' + n(lq.avisos) + ' aviso(s) de cambios · ' + n(lq.alertas_7d) + ' alertas (7 días)<br>Pagos TTP sin cajero (7 días): ' + n(lq.ttp_sin_cajero_7d) });
    C.push({ ir: 'farmacia', t: '💊 Farmacia', v: n(fa.vencidos), s: fa.error ? 'g' : (n(fa.vencidos) ? 'r' : n(fa.por_vencer_30) || n(fa.agotados) ? 'n' : 'v'),
      det: 'lotes vencidos con existencia' + (n(fa.vencidos_valor) ? ' (' + pesos(fa.vencidos_valor) + ' al costo)' : '') + '<br>Por vencer: ' + n(fa.por_vencer_30) + ' en 30 días · ' + n(fa.por_vencer_90) + ' en 90<br>Agotados con venta: ' + n(fa.agotados) + ' · bajo reorden: ' + n(fa.bajo_reorden) });
    const varR = n(tt.recaudo_mes_ant) ? Math.round((n(tt.recaudo_mes) - n(tt.recaudo_mes_ant)) * 100 / n(tt.recaudo_mes_ant)) : null;
    C.push({ ir: 'ttp', t: '💳 Tarjeta TTP', v: n(tt.en_mora), s: tt.error ? 'g' : (n(tt.mora_2) ? 'r' : n(tt.en_mora) ? 'n' : 'v'),
      det: 'titulares en mora (' + n(tt.mora_2) + ' con 2 o más meses)<br>Recaudo del mes: <b>' + pesos(tt.recaudo_mes) + '</b> (' + n(tt.pagos_mes) + ' pagos)' + (varR != null ? ' · ' + (varR >= 0 ? '▲ ' : '▼ ') + Math.abs(varR) + '% vs. mes anterior' : '') + '<br>Hoy: ' + pesos(tt.recaudo_hoy) });
    C.push({ ir: 'calidad', t: '🗣 PQRS y quejas', v: n(pq.abiertas), s: pq.error ? 'g' : (n(pq.vencidas) ? 'r' : n(pq.quejas) || n(pq.por_vencer) ? 'n' : 'v'),
      det: 'abiertas · ' + n(pq.quejas) + ' quejas/reclamos<br>Vencidas: ' + n(pq.vencidas) + ' · vencen en 3 días: ' + n(pq.por_vencer) });
    C.push({ ir: 'seguimiento', t: '⭐ Encuesta de satisfacción (30 días)', v: en.satisfechos != null ? String(en.satisfechos).replace('.', ',') + '%' : '—', s: en.error || !n(en.n) ? 'g' : (n(en.satisfechos) < 85 || n(en.malas) ? (n(en.satisfechos) < 75 ? 'r' : 'n') : 'v'),
      det: 'satisfechos (4 o 5) · ' + n(en.n) + ' encuesta(s)<br>Promedio: ' + (en.promedio != null ? String(en.promedio).replace('.', ',') : '—') + ' / 5 · calificaciones malas: ' + n(en.malas) });
    C.push({ ir: 'tareas', t: '✅ Tareas del personal', v: n(ta.atrasadas), s: ta.error ? 'g' : (n(ta.atrasadas) ? 'r' : n(ta.vencen_hoy) ? 'n' : 'v'),
      det: 'atrasadas · ' + n(ta.abiertas) + ' abiertas · vencen hoy: ' + n(ta.vencen_hoy) });
    C.push({ ir: 'tablero', ancla: 'tbAvisos', t: '🔔 Avisos de citas nuevas', v: n(av.no_leidos), s: n(av.no_leidos) ? 'n' : 'v', det: 'sin leer (web, asistente y portal) y resumen diario de las 7:00 p. m.' });
    return C;
  }
  function htmlTarjetas(d) {
    return '<div class="tb-g">' + tarjetas(d).map(c => '<button class="tb-c" data-tbir="' + c.ir + '"' + (c.ancla ? ' data-tban="' + c.ancla + '"' : '') + ' style="--s:' + SEM[c.s][0] + '"><h4><span>' + c.t + '</span><span class="tb-sem">' + SEM[c.s][1] + '</span></h4><b class="big">' + esc(c.v) + '</b><div class="det">' + c.det + '</div></button>').join('') + '</div>';
  }
  function enlazar(raiz) {
    raiz.querySelectorAll('[data-tbir]').forEach(b => b.onclick = () => {
      const t = b.dataset.tbir;
      if (t === 'citas' && window.AG) { AG.vista = 'bandeja'; AG.filtro = 'LLAMAR'; AG.fuente = ''; AG.esp = ''; AG.q = ''; }
      if (b.dataset.tban) { if (!$('t-tablero').classList.contains('oculto')) { const a = $(b.dataset.tban); if (a) a.scrollIntoView({ behavior: 'smooth' }); return; } }
      irA(t);
    });
  }
  async function datos() {
    const { data, error } = await sb.rpc('ger_tablero');
    if (error) throw error;
    TB.d = data;
    const rojos = tarjetas(data).filter(c => c.s === 'r').length, bd = $('tbBadge'); if (bd) { bd.textContent = rojos; bd.classList.toggle('oculto', !rojos); }
    return data;
  }

  window.tbCargar = async function () {
    estilos(); const s = $('t-tablero'); s.classList.add('tbm');
    s.innerHTML = '<div class="tb-hero"><div><h2>🚦 Tablero de gerencia</h2><p id="tbSub">Lo urgente del día, con semáforo. Toque una tarjeta para ir al módulo.</p></div><button class="btn peq" style="background:#fff;color:var(--v)" id="tbRec">🔄 Actualizar</button></div><div id="tbCuerpo"><p class="muted">Cargando…</p></div>';
    $('tbRec').onclick = () => window.tbCargar();
    let d; try { d = await datos(); } catch (e) { $('tbCuerpo').innerHTML = '<div class="aviso mal">No se pudo cargar el tablero: ' + esc(e.message || e) + '</div>'; return; }
    $('tbSub').textContent = 'Lo urgente del día, con semáforo · actualizado ' + String(d.generado || '').slice(11) + '. Toque una tarjeta para ir al módulo.';
    const ci = d.citas || {}, L = ci.lista || [], ta = (d.tareas || {}).lista_atrasadas || [], av = (d.avisos || {}).ultimos || [];
    let h = htmlTarjetas(d);
    h += '<div class="grid g2"><div class="tb-l"><h3>⏱ Citas sin gestionar (web, asistente y portal)</h3>' + (L.length ? L.slice(0, 25).map(c => '<div class="tb-f"><span><b>' + esc(c.paciente) + '</b> · ' + esc(c.especialidad) + '<br><span class="muted" style="font-size:12px">' + esc(c.origen || '') + (c.celular ? ' · ' + esc(c.celular) : '') + '</span></span><span style="text-align:right;white-space:nowrap"><span class="tb-p ' + (c.horas >= 24 ? 'r' : 'n') + '">' + (c.grupo === 'POR LLAMAR' ? '📞' : '⏳') + ' ' + horas(c.horas) + '</span><br><span class="muted" style="font-size:12px">' + (c.responsable ? '👤 ' + esc(c.responsable) : '👤 sin responsable') + '</span></span></div>').join('') : '<p class="muted" style="margin:0">Ninguna con más de 2 horas. ¡Bien!</p>') +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Gestionaron hoy: ' + ((ci.gestionadas_hoy || []).map(g => esc(g.quien) + ' (' + g.n + ')').join(', ') || 'nadie todavía') + '</p></div>' +
      '<div class="tb-l"><h3>⏰ Tareas atrasadas</h3>' + (ta.length ? ta.map(t => '<div class="tb-f"><span><b>' + esc(t.titulo) + '</b><br><span class="muted" style="font-size:12px">👤 ' + esc(t.responsable) + '</span></span><span class="tb-p r">venció ' + fec(t.fecha_limite) + '</span></div>').join('') : '<p class="muted" style="margin:0">Sin tareas atrasadas.</p>') + '<button class="btn sec peq" style="margin-top:8px" onclick="irA(\'tareas\')">Abrir tablero de tareas</button></div></div>';
    h += '<div class="tb-l" id="tbAvisos"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">🔔 Avisos de gerencia</h3>' + (av.some(a => !a.leida) ? '<button class="btn sec peq" id="tbLeerTodo">Marcar todos como leídos</button>' : '') + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0 8px">Cada cita nueva de la página web, la asistente o el portal queda aquí al instante; a las 7:00 p. m. llega el resumen del día con las citas sin gestionar y quién las gestionó. (El envío por correo a gerencia.amisalud@gmail.com queda en cola hasta instalar el envío de correo.)</p>' +
      (av.length ? av.map(a => '<div class="tb-f" style="' + (a.leida ? 'opacity:.6' : '') + '"><span><b>' + esc(a.titulo) + '</b><br><span class="muted" style="font-size:12px;white-space:pre-line">' + esc(a.detalle || '') + '</span></span><span style="text-align:right;white-space:nowrap;font-size:12px">' + new Date(a.creado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + (a.leida ? '' : '<br><a href="#" data-tbl="' + a.id + '">Leído</a>') + '</span></div>').join('') : '<p class="muted" style="margin:0">Sin avisos todavía.</p>') + '</div>';
    $('tbCuerpo').innerHTML = h; enlazar($('tbCuerpo'));
    if ($('tbLeerTodo')) $('tbLeerTodo').onclick = async () => { const { error } = await sb.rpc('ger_notif_leer', { p_id: null }); if (error) return toast('No se pudo: ' + error.message); window.tbCargar(); };
    $('tbCuerpo').querySelectorAll('[data-tbl]').forEach(a => a.onclick = async ev => { ev.preventDefault(); await sb.rpc('ger_notif_leer', { p_id: +a.dataset.tbl }); window.tbCargar(); });
  };
  /* Resumen arriba en «Inicio» (solo gerencia) */
  window.tbMini = async function () {
    const box = $('iUrgente'); if (!box) return; if (!ger()) { box.innerHTML = ''; return; }
    estilos();
    try { const d = await datos(); box.innerHTML = (window.scVisita ? '<button id="tbVisita" style="width:100%;border:0;border-radius:18px;padding:16px 18px;margin:4px 0 12px;background:linear-gradient(135deg,#0d5e74,#13a37f);color:#fff;text-align:left;cursor:pointer;font:inherit;display:flex;gap:14px;align-items:center"><span style="font-size:34px">🧾</span><span><b style="font-size:19px">Visita de habilitación</b><br><small style="opacity:.92;font-size:13px">La lista que revisa el verificador: servicios, papeles, estándares, plan de mejora, PAMEC, comités e indicadores</small></span></button>' : '') + '<div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 8px"><h3 style="margin:0;color:var(--v)">🚦 Lo urgente de hoy</h3><button class="btn sec peq" onclick="irA(\'tablero\')">Ver tablero completo</button></div>' + htmlTarjetas(d); enlazar(box); if ($('tbVisita')) $('tbVisita').onclick = () => window.scVisita(); }
    catch (e) { box.innerHTML = ''; }
  };

  /* ---------- Búsqueda global en el encabezado ---------- */
  function buscador() {
    const hd = document.querySelector('.contenido header'); if (!hd || $('gBusc')) return;
    estilos();
    hd.insertAdjacentHTML('beforeend', '<div id="gBusc"><input id="gQ" type="search" placeholder="🔎 Paciente, cédula o celular" autocomplete="off" aria-label="Búsqueda global"><div id="gRes" class="oculto"></div></div>');
    let tq = null;
    $('gQ').oninput = () => { clearTimeout(tq); tq = setTimeout(buscar, 350); };
    $('gQ').onkeydown = e => { if (e.key === 'Escape') { $('gRes').classList.add('oculto'); $('gQ').blur(); } };
    document.addEventListener('click', e => { if (!e.target.closest('#gBusc')) { const r = $('gRes'); if (r) r.classList.add('oculto'); } });
  }
  async function buscar() {
    const q = $('gQ').value.trim(), r = $('gRes');
    if (q.replace(/\D/g, '').length < 5 && q.length < 3) { r.classList.add('oculto'); return; }
    r.classList.remove('oculto'); r.innerHTML = '<p class="muted" style="margin:6px 0">Buscando…</p>';
    const { data, error } = await sb.rpc('buscar_global', { p_q: q });
    if (error) { r.innerHTML = '<p class="muted">No se pudo buscar: ' + esc(error.message) + '</p>'; return; }
    const P = data.pacientes || [], C = data.citas || [], T = data.ttp || [], A = data.atenciones || [];
    if (!P.length && !C.length && !T.length && !A.length) { r.innerHTML = '<p class="muted" style="margin:6px 0">Sin resultados para «' + esc(q) + '».</p>'; return; }
    let h = '';
    if (P.length) h += '<h5>🧑‍⚕️ Pacientes</h5>' + P.map(p => '<div class="it" data-gp="' + esc(p.documento) + '"><b>' + esc(p.nombre) + '</b> · ' + esc(p.documento) + (p.celular ? ' · 📱 ' + esc(p.celular) : '') + '</div>').join('');
    if (C.length) h += '<h5>🗓️ Citas</h5>' + C.map(c => '<div class="it" data-gc="' + esc(c.documento || c.celular || c.paciente) + '"><b>' + esc(c.paciente) + '</b> · ' + esc(c.especialidad) + '<br><span class="muted" style="font-size:12px">' + (c.fecha ? fec(c.fecha) + ' ' + esc(c.hora || '') : 'sin fecha') + ' · ' + esc(c.estado || '') + ' · ' + esc(c.origen || '') + '</span></div>').join('');
    if (T.length) h += '<h5>💳 Tarjeta TTP</h5>' + T.map(t => '<div class="it" data-gp="' + esc(t.documento) + '"><b>' + esc(t.nombre) + '</b> · ' + esc(t.documento) + '<br><span class="muted" style="font-size:12px">' + (t.beneficiario ? 'Beneficiario de ' + esc(t.doc_cotizante || '') : 'Titular') + ' · ' + esc(t.estado || '') + (n(t.meses_mora) ? ' · <b style="color:#c0392b">' + t.meses_mora + ' mes(es) en mora</b>' : '') + '</span></div>').join('');
    if (A.length) h += '<h5>🧾 Atenciones (app)</h5>' + A.map(a => '<div class="it" data-gp="' + esc(a.documento) + '">' + fec(a.fecha) + ' · <b>' + esc(a.paciente) + '</b> · ' + esc(a.seccion || '') + ' · ' + esc(a.tipo_usuario || '') + '</div>').join('');
    r.innerHTML = h;
    r.querySelectorAll('[data-gp]').forEach(x => x.onclick = () => { r.classList.add('oculto'); if (typeof puedeVer === 'function' && !puedeVer('pacientes')) return toast('Su cargo no tiene la pantalla de pacientes.'); irA('pacientes'); const i = $('pBuscar'); if (i) { i.value = x.dataset.gp; i.dispatchEvent(new Event('input')); } });
    r.querySelectorAll('[data-gc]').forEach(x => x.onclick = () => { r.classList.add('oculto'); if (window.AG) { AG.vista = 'bandeja'; AG.q = x.dataset.gc; AG.fuente = ''; AG.esp = ''; } irA('citas'); });
  }
  const espera = setInterval(() => {
    if (typeof YO !== 'undefined' && YO) {
      clearInterval(espera); buscador();
      if (ger()) { datos().catch(() => {}); TB.t = setInterval(() => { if (!document.hidden) datos().catch(() => {}); }, 5 * 60e3); }
      const t = $('t-tablero'); if (t && !t.classList.contains('oculto')) window.tbCargar();
    }
  }, 1200);
})();
