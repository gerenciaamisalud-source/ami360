/* AMI SALUD 360 Nube · TABLERO DE TAREAS (v43, 11 dic 2026)
   - Gerencia asigna tareas (título, descripción, responsable, prioridad, fecha límite) y ve el tablero por estado y por persona,
     con el cumplimiento de cada quien (% a tiempo) y las atrasadas resaltadas (también en el tablero de gerencia).
   - Cada usuario ve las suyas (aquí y en «Mi espacio»), cambia el estado, deja comentarios y evidencia por enlace.
   - Seguridad en la base (RLS): cada quien solo ve sus tareas; gerencia ve y edita todo.
   Usa del index: sb, YO, $, esc, toast, hoyISO, irA. */
(function () {
  const T = { L: [], P: [], C: [], vista: 'tablero', quien: '' };
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const fec = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const atrasada = t => ['PENDIENTE', 'EN CURSO'].indexOf(t.estado) >= 0 && t.fecha_limite && t.fecha_limite < hoyISO();
  const PRI = { URGENTE: ['#c0392b', '🔥'], ALTA: ['#e67e22', '⬆'], MEDIA: ['#2e86c1', '•'], BAJA: ['#7f8c8d', '⬇'] };
  const COL = [['PENDIENTE', '📝 Pendientes', '#d68910'], ['EN CURSO', '🔧 En curso', '#2e86c1'], ['ATRASADA', '⏰ Atrasadas', '#c0392b'], ['HECHA', '✅ Hechas', '#13a37f']];
  const CSS = `.tam .ta-hero{background:linear-gradient(135deg,#4a235a,#1b4f72 60%,#13a37f);color:#fff;border-radius:18px;padding:16px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.tam .ta-hero h2{margin:0;font-size:21px}.tam .ta-hero p{margin:3px 0 0;opacity:.9}
.tam .ta-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.tam .ta-tabs button{border:1px solid #cfe3dd;background:#fff;border-radius:999px;padding:7px 13px;font-weight:700;cursor:pointer}.tam .ta-tabs button.on{background:#1b4f72;color:#fff;border-color:#1b4f72}
.tam .ta-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.tam .ta-col{background:#f3f6f5;border-radius:14px;padding:8px;min-height:120px}.tam .ta-col h4{margin:2px 4px 8px;font-size:14px;display:flex;justify-content:space-between}
.ta-t{background:#fff;border-radius:12px;padding:9px 11px;margin-bottom:8px;box-shadow:0 1px 3px #0001;border-left:5px solid var(--p);cursor:pointer}.ta-t.atr{background:#fff5f4;outline:1px solid #f5b7b1}
.ta-t b{display:block;font-size:14px}.ta-t .m{font-size:12px;color:#5b6f6a;margin-top:3px}.ta-pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:800;background:#eef6f3;color:#0f6f5c;margin-right:3px}.ta-pill.r{background:#fdecea;color:#c0392b}
#taDlg{position:fixed;inset:0;background:#0008;z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto}#taDlg .card{max-width:560px;width:100%;margin:20px 0}
.ta-co{border-left:3px solid #cfe3dd;padding:4px 8px;margin:6px 0;font-size:13px}.ta-co small{color:#6b7f7a}
#taOjo{display:flex;align-items:center;gap:14px;width:100%;text-align:left;margin:12px 0 4px;padding:14px 18px;border:0;border-radius:16px;background:#d68910;color:#fff;font:inherit;cursor:pointer;box-shadow:0 4px 14px #0002}#taOjo.urg{background:#c0392b;animation:taOj 1.6s ease-in-out infinite}
#taOjo i{font-style:normal;font-size:34px;line-height:1}#taOjo span{flex:1;min-width:0}#taOjo b{display:block;font-size:18px}#taOjo em{font-style:normal;font-size:15px;overflow-wrap:anywhere}#taOjo strong{background:#fff;color:#a3261c;border-radius:10px;padding:8px 14px;white-space:nowrap}
@keyframes taOj{50%{box-shadow:0 0 0 7px #c0392b44}}@media(prefers-reduced-motion:reduce){#taOjo.urg{animation:none}}
@media(max-width:900px){.tam .ta-cols{grid-template-columns:1fr}}`;
  /* v158: a quién pertenece la pantalla (en «Ver como» es la persona que se está mirando) */
  const quien = () => (window.czVista && window.czVista()) || YO || {};
  const esMia = t => { const q = quien(); return !!t && ((q.id && t.responsable_id === q.id) || (!!q.nombre && t.responsable === q.nombre)); };
  function estilos() { if ($('taCss')) return; const s = document.createElement('style'); s.id = 'taCss'; s.textContent = CSS; document.head.appendChild(s); }
  async function cargar() {
    const [a, p] = await Promise.all([sb.from('tareas').select('*').order('fecha_limite', { ascending: true, nullsFirst: false }).order('creado', { ascending: false }).limit(500),
      ger() && !T.P.length ? sb.rpc('msg_personas') : Promise.resolve({ data: T.P })]);
    if (a.error) throw a.error;
    T.L = a.data || []; T.P = (p && p.data) || T.P;
    if (ger() && YO && !T.P.some(x => x.nombre === YO.nombre)) { /* gerencia también puede asignarse tareas */ const { data } = await sb.from('personal').select('id,nombre,rol').eq('auth_id', (await sb.auth.getUser()).data.user.id).maybeSingle(); if (data) T.P = [data].concat(T.P); }
    const mias = T.L.filter(t => !ger() || (YO && t.responsable === YO.nombre)).filter(t => ['PENDIENTE', 'EN CURSO'].indexOf(t.estado) >= 0), atr = mias.filter(atrasada).length;
    const b = $('tarBadge'); if (b) { b.textContent = mias.length; b.classList.toggle('oculto', !mias.length); b.style.background = atr ? '#c0392b' : ''; }
  }
  function tarjeta(t) {
    const at = atrasada(t), p = PRI[t.prioridad] || PRI.MEDIA;
    return '<div class="ta-t' + (at ? ' atr' : '') + '" style="--p:' + p[0] + '" data-tat="' + t.id + '"><b>' + p[1] + ' ' + esc(t.titulo) + '</b><div class="m">👤 ' + esc(t.responsable) + (t.fecha_limite ? ' · 📅 ' + fec(t.fecha_limite) : '') + '</div><div style="margin-top:4px">' +
      (at ? '<span class="ta-pill r">Atrasada</span>' : '') + '<span class="ta-pill" style="color:' + p[0] + '">' + esc(t.prioridad) + '</span>' + (t.evidencia ? '<span class="ta-pill">🔗 Evidencia</span>' : '') + '</div></div>';
  }
  function pintar() {
    const s = $('taCuerpo'); if (!s) return;
    const tabs = ger() ? [['tablero', '🗂 Tablero'], ['persona', '👥 Por persona'], ['cumpl', '📊 Cumplimiento']] : [['tablero', '🗂 Mis tareas']];
    $('taTabs').innerHTML = tabs.map(x => '<button data-tav="' + x[0] + '" class="' + (T.vista === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') +
      (ger() ? '<select id="taQuien" style="width:auto;margin-left:auto"><option value="">Todas las personas</option>' + [...new Set(T.L.map(t => t.responsable))].sort().map(n => '<option' + (T.quien === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' : '');
    document.querySelectorAll('[data-tav]').forEach(b => b.onclick = () => { T.vista = b.dataset.tav; pintar(); });
    if ($('taQuien')) $('taQuien').onchange = e => { T.quien = e.target.value; pintar(); };
    const L = T.L.filter(t => t.estado !== 'CANCELADA' && (!T.quien || t.responsable === T.quien));
    if (T.vista === 'tablero') {
      const hace30 = new Date(Date.now() - 30 * 864e5).toISOString();
      const grupo = t => atrasada(t) ? 'ATRASADA' : t.estado;
      s.innerHTML = '<div class="ta-cols">' + COL.map(c => { const X = L.filter(t => grupo(t) === c[0] && (c[0] !== 'HECHA' || String(t.hecha_en || t.actualizado) >= hace30));
        return '<div class="ta-col"><h4 style="color:' + c[2] + '"><span>' + c[1] + '</span><span>' + X.length + '</span></h4>' + (X.map(tarjeta).join('') || '<p class="muted" style="font-size:12.5px;margin:4px">Nada aquí.</p>') + '</div>'; }).join('') + '</div>' +
        (L.length ? '' : '<p class="muted">' + (ger() ? 'Aún no hay tareas. Toque «+ Nueva tarea».' : 'No tiene tareas escritas por gerencia.') + '</p>');
    } else if (T.vista === 'persona') {
      const por = {}; L.forEach(t => (por[t.responsable] = por[t.responsable] || []).push(t));
      s.innerHTML = Object.keys(por).sort().map(n => { const X = por[n], ab = X.filter(t => ['PENDIENTE', 'EN CURSO'].indexOf(t.estado) >= 0), at = ab.filter(atrasada);
        return '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">👤 ' + esc(n) + ' <span class="muted" style="font-size:13px;font-weight:400">' + ab.length + ' abiertas' + (at.length ? ' · <b style="color:#c0392b">' + at.length + ' atrasadas</b>' : '') + '</span></h3><div class="ta-cols" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">' + ab.map(tarjeta).join('') + '</div>' + (ab.length ? '' : '<p class="muted" style="margin:0">Sin tareas abiertas.</p>') + '</div>'; }).join('') || '<p class="muted">Sin tareas.</p>';
    } else {
      s.innerHTML = '<div class="card"><p class="muted">Cargando cumplimiento…</p></div>';
      sb.rpc('tareas_cumplimiento').then(({ data, error }) => {
        if (error) { s.innerHTML = '<div class="aviso mal">' + esc(error.message) + '</div>'; return; }
        const D = data || [];
        s.innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">📊 Cumplimiento por persona</h3><table><tr><th>Persona</th><th class="der">Asignadas</th><th class="der">Hechas</th><th class="der">A tiempo</th><th class="der">% a tiempo</th><th class="der">Abiertas</th><th class="der">Atrasadas</th></tr>' +
          D.map(x => { const pct = x.hechas ? Math.round(x.a_tiempo * 100 / x.hechas) : null; return '<tr><td><b>' + esc(x.responsable) + '</b></td><td class="der">' + x.total + '</td><td class="der">' + x.hechas + '</td><td class="der">' + x.a_tiempo + '</td><td class="der"><b style="color:' + (pct == null ? '#7f8c8d' : pct >= 85 ? '#13a37f' : pct >= 60 ? '#d68910' : '#c0392b') + '">' + (pct == null ? '—' : pct + '%') + '</b></td><td class="der">' + x.abiertas + '</td><td class="der">' + (x.atrasadas ? '<b style="color:#c0392b">' + x.atrasadas + '</b>' : 0) + '</td></tr>'; }).join('') +
          '</table>' + (D.length ? '' : '<p class="muted">Aún no hay tareas.</p>') + '<p class="muted" style="font-size:12.5px">% a tiempo = tareas hechas antes o el día de la fecha límite, sobre las hechas.</p></div>';
      });
    }
    s.querySelectorAll('[data-tat]').forEach(x => x.onclick = () => ver(T.L.find(t => t.id === +x.dataset.tat)));
  }
  async function ver(t) {
    if (!t) return;
    if (t.autoriza_deuda && window.autAbrir) { const l = $('taDlg'); if (l) l.remove(); return window.autAbrir(t.autoriza_deuda, async () => { try { await cargar(); pintar(); window.tarCuadro(); } catch (e) {} }); }
    const { data: co } = await sb.from('tareas_coment').select('*').eq('tarea_id', t.id).order('creado');
    const v = $('taDlg'); if (v) v.remove();
    const p = PRI[t.prioridad] || PRI.MEDIA, at = atrasada(t), mia = esMia(t);
    document.body.insertAdjacentHTML('beforeend', '<div id="taDlg" class="tam"><div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><h3 style="margin:0;color:var(--v)">' + p[1] + ' ' + esc(t.titulo) + '</h3>' + (ger() ? '<button class="btn sec peq" id="taEdit">Editar</button>' : '') + '</div>' + (window.ayudaAbrir && t.estado !== 'HECHA' ? '<button class="btn" id="taIA" style="margin:8px 0;width:100%;background:#1c5d93">🤖 Resolver con la IA</button>' : '') +
      '<p class="muted" style="margin:4px 0 8px">👤 ' + esc(t.responsable) + ' · prioridad <b style="color:' + p[0] + '">' + esc(t.prioridad) + '</b>' + (t.fecha_limite ? ' · límite <b' + (at ? ' style="color:#c0392b"' : '') + '>' + fec(t.fecha_limite) + (at ? ' (atrasada)' : '') + '</b>' : '') + ' · asignó ' + esc(t.creada_por || 'gerencia') + '</p>' +
      (t.descripcion ? '<p style="white-space:pre-line;margin:0 0 8px">' + esc(t.descripcion) + '</p>' : '') + (t.evidencia ? '<p style="margin:0 0 8px">🔗 Evidencia: <a href="' + esc(t.evidencia) + '" target="_blank" rel="noopener">' + esc(t.evidencia.slice(0, 70)) + '</a></p>' : '') +
      ((ger() || mia) ? '<div class="grid g2" style="align-items:end"><div><label>Estado</label><select id="taEst">' + ['PENDIENTE', 'EN CURSO', 'HECHA'].concat(ger() ? ['CANCELADA'] : []).map(e => '<option' + (t.estado === e ? ' selected' : '') + '>' + e + '</option>').join('') + '</select></div><div><label>Evidencia (enlace https, opcional)</label><input id="taEv" placeholder="https://drive.google.com/…"></div></div><div style="text-align:right;margin-top:6px"><button class="btn peq" id="taGuardar">Guardar estado</button></div>' : '') +
      '<h4 style="margin:12px 0 4px;color:var(--v)">💬 Comentarios</h4><div id="taCos">' + ((co || []).map(c => '<div class="ta-co"><b>' + esc(c.autor) + '</b> <small>' + new Date(c.creado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + '</small><br>' + esc(c.texto) + (c.enlace ? ' · <a href="' + esc(c.enlace) + '" target="_blank" rel="noopener">enlace</a>' : '') + '</div>').join('') || '<p class="muted" style="margin:0">Sin comentarios.</p>') + '</div>' +
      ((ger() || mia) ? '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input id="taCoT" maxlength="1500" placeholder="Escriba un comentario" style="flex:1;min-width:180px"><input id="taCoL" placeholder="Enlace https (opcional)" style="flex:0 1 180px"><button class="btn sec peq" id="taCoOk">Comentar</button></div>' : '') +
      '<div style="text-align:right;margin-top:12px"><button class="btn sec" id="taX">Cerrar</button></div></div></div>');
    $('taX').onclick = () => $('taDlg').remove();
    if ($('taIA')) $('taIA').onclick = () => window.ayudaAbrir('Ayúdeme a resolver esta tarea que me asignaron: ' + t.titulo + (t.descripcion ? '. ' + String(t.descripcion).slice(0, 500) : ''));
    if ($('taEdit')) $('taEdit').onclick = () => { $('taDlg').remove(); form(t); };
    if ($('taGuardar')) $('taGuardar').onclick = async () => {
      const ev = $('taEv').value.trim(); if (ev && !/^https:\/\//.test(ev)) return toast('La evidencia debe ser un enlace https://');
      const { error } = await sb.rpc('tarea_actualizar', { p_id: t.id, p_estado: $('taEst').value, p_evidencia: ev || null });
      if (error) return toast('No se guardó: ' + error.message); toast('✓ Tarea actualizada'); $('taDlg').remove(); await cargar(); pintar(); miExtras(); window.tarCuadro();
    };
    if ($('taCoOk')) $('taCoOk').onclick = async () => {
      const tx = $('taCoT').value.trim(), l = $('taCoL').value.trim(); if (!tx) return; if (l && !/^https:\/\//.test(l)) return toast('El enlace debe empezar por https://');
      const { data: yo } = await sb.rpc('msg_yo');
      const { error } = await sb.from('tareas_coment').insert({ tarea_id: t.id, autor_id: yo, autor: YO.nombre, texto: tx, enlace: l || null });
      if (error) return toast('No se guardó: ' + error.message); ver(t);
    };
  }
  async function form(t) {
    if (!ger()) return;
    if (!T.P.length) { const { data } = await sb.rpc('msg_personas'); T.P = data || []; }
    const v = $('taDlg'); if (v) v.remove(); t = t || {};
    document.body.insertAdjacentHTML('beforeend', '<div id="taDlg" class="tam"><div class="card"><h3 style="margin:0 0 8px;color:var(--v)">' + (t.id ? 'Editar tarea' : '+ Nueva tarea') + '</h3>' +
      '<label>Título</label><input id="tfT" maxlength="160" value="' + esc(t.titulo || '') + '"><label>Descripción</label><textarea id="tfD" rows="3" maxlength="3000" style="width:100%">' + esc(t.descripcion || '') + '</textarea>' +
      '<div class="grid g3"><div><label>Responsable</label><select id="tfR">' + (t.id ? '' : '<option value="">— Escoja a quién —</option>') + T.P.map(p => '<option value="' + p.id + '"' + (t.responsable_id === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('') + '</select></div>' +
      '<div><label>Prioridad</label><select id="tfP">' + ['BAJA', 'MEDIA', 'ALTA', 'URGENTE'].map(x => '<option' + ((t.prioridad || 'MEDIA') === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
      '<div><label>Fecha límite</label><input type="date" id="tfF" value="' + (t.fecha_limite || '') + '"></div></div><div id="tfMsg"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">' + (t.id ? '<button class="btn sec" id="tfDel" style="margin-right:auto">Cancelar tarea</button>' : '') + '<button class="btn sec" id="tfNo">Cerrar</button><button class="btn" id="tfOk">Guardar</button></div></div></div>');
    $('tfNo').onclick = () => $('taDlg').remove();
    if ($('tfDel')) $('tfDel').onclick = async () => { if (!confirm('¿Cancelar esta tarea? Queda en el historial como cancelada.')) return; const { error } = await sb.rpc('tarea_actualizar', { p_id: t.id, p_estado: 'CANCELADA', p_evidencia: null }); if (error) return toast(error.message); $('taDlg').remove(); await cargar(); pintar(); };
    $('tfOk').onclick = async () => {
      const ti = $('tfT').value.trim(); if (ti.length < 3) return toast('Escriba el título.');
      const rid = +$('tfR').value, rp = T.P.find(p => p.id === rid); if (!rp) return toast('Escoja a quién le asigna la tarea.');
      const fila = { titulo: ti, descripcion: $('tfD').value.trim() || null, responsable_id: rid, responsable: rp ? rp.nombre : '', prioridad: $('tfP').value, fecha_limite: $('tfF').value || null, actualizado: new Date().toISOString() };
      $('tfOk').disabled = true;
      const r = t.id ? await sb.from('tareas').update(fila).eq('id', t.id) : await sb.from('tareas').insert(Object.assign({ creada_por: YO.nombre }, fila));
      $('tfOk').disabled = false;
      if (r.error) return toast('No se guardó: ' + r.error.message);
      toast(t.id ? '✓ Tarea actualizada' : '✓ Tarea asignada a ' + (rp ? rp.nombre : '')); $('taDlg').remove(); await cargar(); pintar();
    };
  }
  window.tarEntrar = async function () {
    estilos(); const s = $('t-tareas'); s.classList.add('tam');
    if (!s.dataset.ok) { s.dataset.ok = '1'; s.innerHTML = '<div class="ta-hero"><div><h2>✅ ' + (ger() ? 'Tablero de tareas' : 'Mis tareas') + '</h2><p>' + (ger() ? 'Asigne tareas a cada persona y vea quién cumple a tiempo. Las atrasadas salen en rojo y en el tablero de gerencia.' : 'Las tareas que le asignó gerencia. Cambie el estado, comente y deje la evidencia por enlace.') + '</p></div>' + (ger() ? '<button class="btn peq" style="background:#fff;color:#1b4f72" id="taNueva">+ Nueva tarea</button>' : '') + '</div><div class="ta-tabs" id="taTabs"></div><div id="taCuerpo"><p class="muted">Cargando…</p></div>';
      if ($('taNueva')) $('taNueva').onclick = () => form(null); }
    try { await cargar(); pintar(); } catch (e) { $('taCuerpo').innerHTML = '<div class="aviso mal">No se pudieron cargar las tareas: ' + esc(e.message || e) + '</div>'; }
  };
  /* «Mi espacio»: mis tareas + mensajes */
  window.miExtras = async function () {
    const box = $('miExtras'); if (!box) return; estilos();
    try { await cargar(); } catch (e) {}
    const mias = T.L.filter(t => YO && t.responsable === YO.nombre && ['PENDIENTE', 'EN CURSO'].indexOf(t.estado) >= 0);
    box.innerHTML = '<div class="card tam"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0;color:var(--v)">✅ Mis tareas</h3><button class="btn sec peq" onclick="irA(\'tareas\')">Ver todas</button></div>' +
      (mias.length ? '<div style="margin-top:8px">' + mias.slice(0, 5).map(tarjeta).join('') + '</div>' : '<p class="muted" style="margin:8px 0 0">Gerencia no le ha escrito tareas. Las del sistema están en «Ver todas».</p>') + '</div>' + (window.msgMiTarjeta ? msgMiTarjeta() : '');
    box.querySelectorAll('[data-tat]').forEach(x => x.onclick = () => ver(T.L.find(t => t.id === +x.dataset.tat)));
  };
  /* v158: cuadro «Tareas que me asignó gerencia» de primero en la pantalla de cada persona, y aviso cuando le llega una nueva */
  async function abiertas() {
    const q = quien(); if (!q.nombre) return [];
    const r = await sb.from('tareas').select('*').in('estado', ['PENDIENTE', 'EN CURSO']).order('fecha_limite', { ascending: true, nullsFirst: false }).limit(300);
    if (r.error) throw r.error; return (r.data || []).filter(esMia);
  }
  const visto = t => { try { const k = 'ta_vistas', v = JSON.parse(localStorage.getItem(k) || '[]'); if (v.indexOf(t.id) >= 0) return true; localStorage.setItem(k, JSON.stringify(v.concat(t.id).slice(-200))); } catch (e) {} return false; };
  window.tarCuadro = async function () {
    const k = $('czKpis'); if (!k) return; let L; try { L = await abiertas(); } catch (e) { return; }
    ['taCz', 'taOjo'].forEach(x => { const o = $(x); if (o) o.remove(); }); if (!$('czKpis') || !L.length) return; estilos();
    const atr = L.filter(atrasada).length, t = L[0], d = document.createElement('div');
    d.id = 'taCz'; d.className = 'cz-k p5'; d.dataset.ico = '📌'; d.style.outline = '3px solid #c0392b';
    d.innerHTML = '<i>📌</i><span>Tareas que me asignó gerencia</span><b>' + L.length + ' por hacer</b><small>' + L.slice(0, 2).map(x => (PRI[x.prioridad] || PRI.MEDIA)[1] + ' ' + esc(x.titulo) + (x.fecha_limite ? ' · ' + (x.fecha_limite === hoyISO() ? 'para hoy' : fec(x.fecha_limite)) : '')).join('<br>') + (L.length > 2 ? '<br>y ' + (L.length - 2) + ' más' : '') + (atr ? '<br><b style="color:#c0392b">' + atr + ' atrasada' + (atr > 1 ? 's' : '') + '</b>' : '') + '</small>';
    d.onclick = () => L.length === 1 ? (estilos(), ver(t)) : lista(L);
    $('czKpis').prepend(d);
    /* alerta pegada al saludo */
    const h = document.querySelector('.cz-hero'); if (!h) return;
    const u = L.find(x => x.prioridad === 'URGENTE') || L.find(atrasada) || t, urg = u.prioridad === 'URGENTE' || atrasada(u), o = document.createElement('button');
    o.id = 'taOjo'; o.type = 'button'; o.className = urg ? 'urg' : '';
    o.innerHTML = '<i>👁️</i><span><b>' + (urg ? '¡OJO! TAREA DE GERENCIA URGENTE' : 'TAREA DE GERENCIA') + '</b><em>' + esc(u.titulo) + (u.fecha_limite ? ' · ' + (u.fecha_limite === hoyISO() ? 'para hoy' : (atrasada(u) ? 'venció el ' : 'para el ') + fec(u.fecha_limite)) : '') + (L.length > 1 ? ' · y ' + (L.length - 1) + ' más' : '') + '</em></span><strong>Ver tarea</strong>';
    o.onclick = () => L.length === 1 ? ver(t) : lista(L);
    h.insertAdjacentElement('afterend', o);
  };
  function lista(L) {
    estilos(); const v = $('taDlg'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="taDlg" class="tam"><div class="card"><h3 style="margin:0 0 8px;color:var(--v)">📌 Tareas que me asignó gerencia</h3>' + L.map(tarjeta).join('') + '<div style="text-align:right;margin-top:8px"><button class="btn sec" id="taX">Cerrar</button></div></div></div>');
    $('taX').onclick = () => $('taDlg').remove();
    $('taDlg').querySelectorAll('[data-tat]').forEach(x => x.onclick = () => ver(L.find(t => t.id === +x.dataset.tat)));
  }
  async function vigilar() {
    if (document.hidden || typeof YO === 'undefined' || !YO || (window.czVista && window.czVista())) return;
    let L; try { L = await abiertas(); } catch (e) { return; }
    window.tarCuadro();
    const n = L.filter(t => t.creada_por !== YO.nombre && !visto(t)); if (!n.length || $('taAviso')) return;
    estilos();
    document.body.insertAdjacentHTML('beforeend', '<div id="taAviso" style="position:fixed;right:16px;bottom:16px;z-index:900;max-width:340px;background:#fff;border-left:6px solid #c0392b;border-radius:14px;box-shadow:0 8px 30px #0004;padding:14px 16px"><b>📌 Gerencia le asignó ' + (n.length === 1 ? 'una tarea' : n.length + ' tareas') + '</b><div style="margin:6px 0 10px">' + n.slice(0, 3).map(t => esc(t.titulo)).join('<br>') + '</div><button class="btn peq" id="taAvV">Ver</button> <button class="btn sec peq" id="taAvX">Después</button></div>');
    $('taAvX').onclick = () => $('taAviso').remove();
    $('taAvV').onclick = () => { $('taAviso').remove(); n.length === 1 ? ver(n[0]) : lista(n); };
  }
  setInterval(vigilar, 60000); setTimeout(vigilar, 6000);
  const espera = setInterval(() => { if (typeof YO !== 'undefined' && YO) { clearInterval(espera); cargar().catch(() => {}); const t = $('t-tareas'); if (t && !t.classList.contains('oculto')) window.tarEntrar(); } }, 1400);
})();
