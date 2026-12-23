/* AMI SALUD 360 Nube · CUMPLIMIENTOS Y REQUERIMIENTOS (v315 · 23 dic 2026)
   - Calidad: tarjeta «📨 Cumplimientos y requerimientos» arriba, con contador (pendientes, vencen en 7 días, respondidos).
   - Guarda todo lo que piden los entes externos (DTSC, LSP, Supersalud, MinSalud/IHCE, FOMAG, EPS, alcaldía, INVIMA,
     laboratorios de referencia…) y lo que se les respondió: solicitud, respuesta, radicado, fecha y responsable.
   - Cada cumplimiento con plazo queda ligado a su tarea de Calidad (q_tareas), así sale en el resumen diario.
   Tabla: ami360.q_cumplimientos (solo gerencia y calidad). Archivos: bucket privado «calidad», carpeta CUMP/. */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const dias = f => f ? Math.round((new Date(f + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const puede = () => { const u = yo(); return !!u && ['GERENCIA', 'CALIDAD'].indexOf(u.rol) >= 0; };
  const ESTADOS = ['PENDIENTE', 'EN CURSO', 'RESPONDIDO', 'NO APLICA'];
  const CANALES = ['CORREO', 'RADICADO', 'PORTAL', 'OFICIO', 'VISITA'];
  const S = { L: [], F: 'ABIERTOS', ent: '', cargado: false, cargando: false };

  function sem(x) {
    if (x.estado === 'RESPONDIDO') return ['verde', '✔ Respondido', '#13a37f'];
    if (x.estado === 'NO APLICA') return ['gris', '— No aplica', '#8a9a96'];
    const d = dias(x.plazo);
    if (d == null) return ['amar', 'Sin plazo', '#e3a21a'];
    if (d < 0) return ['rojo', 'Vencido hace ' + (-d) + ' d', '#d64545'];
    if (d <= 7) return ['rojo', d === 0 ? 'Vence hoy' : 'Vence en ' + d + ' d', '#d64545'];
    return ['amar', 'Vence en ' + d + ' d', '#e3a21a'];
  }
  const abierto = x => x.estado === 'PENDIENTE' || x.estado === 'EN CURSO';
  function conteo() {
    const ab = S.L.filter(abierto);
    return { pend: ab.length, prox: ab.filter(x => { const d = dias(x.plazo); return d != null && d <= 7; }).length, resp: S.L.filter(x => x.estado === 'RESPONDIDO').length };
  }
  async function cargar() {
    const { data, error } = await sb.from('q_cumplimientos').select('*').order('plazo', { ascending: true, nullsFirst: false });
    if (error) throw new Error(error.message);
    S.L = data || []; S.cargado = true;
  }
  function estilos() {
    if ($('cumCss')) return; const st = document.createElement('style'); st.id = 'cumCss';
    st.textContent = '.cum-card{display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#fff;border:1.5px solid #dfe9e6;border-left:6px solid #2e6fbd;border-radius:14px;padding:12px 14px;margin:0 0 12px;cursor:pointer}' +
      '.cum-card:hover{box-shadow:0 3px 12px #0001}.cum-card b.t{font-size:16px;color:#123f37}.cum-card small{color:#5d6f6b}.cum-n{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}' +
      '.cum-n span{font-size:12.5px;font-weight:700;border-radius:20px;padding:3px 10px;color:#fff}' +
      '.cum-dlg{position:fixed;inset:0;background:#05221ccc;z-index:1003;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:12px}' +
      '.cum-box{background:#fff;border-radius:16px;max-width:1000px;width:100%;padding:16px 18px;margin:8px 0 40px;box-shadow:0 10px 40px #0004}' +
      '.cum-f{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.cum-f button{border:1px solid #cfe0db;background:#f7faf9;border-radius:20px;padding:5px 12px;cursor:pointer;font-size:13px}.cum-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}' +
      '.cum-r{border:1.5px solid #e3ecea;border-left:6px solid var(--c);border-radius:12px;padding:10px 12px;margin:7px 0;cursor:pointer;background:#fff}.cum-r:hover{background:#f8fbfa}' +
      '.cum-r b{font-size:14.5px}.cum-r small{display:block;color:#5d6f6b;font-size:12.5px;margin-top:2px}.cum-pill{float:right;font-size:12px;font-weight:700;color:#fff;background:var(--c);border-radius:20px;padding:2px 9px;margin-left:8px}' +
      '.cum-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px 12px}.cum-g label{font-size:12.5px;color:#4a5e59;display:block}.cum-g input,.cum-g select,.cum-g textarea{width:100%;box-sizing:border-box;padding:7px 8px;border:1px solid #cfdcd8;border-radius:8px;font-size:14px}' +
      '.cum-fl{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px}.cum-fl a{font-size:13px}';
    document.head.appendChild(st);
  }
  function tarjeta() {
    const c = conteo();
    return '<div class="cum-card" data-cumcard="1" role="button" tabindex="0"><div><b class="t">📨 Cumplimientos y requerimientos</b><br><small>Lo que piden la DTSC, el LSP, MinSalud, Supersalud, EPS, alcaldía, INVIMA y laboratorios, y lo que les respondimos</small></div>' +
      '<div class="cum-n"><span style="background:#e3a21a">' + c.pend + ' pendientes</span><span style="background:' + (c.prox ? '#d64545' : '#8a9a96') + '">' + c.prox + ' vencen en 7 días</span><span style="background:#13a37f">' + c.resp + ' respondidos</span></div></div>';
  }
  /* pone la tarjeta arriba de Calidad cada vez que se pinta */
  function inyectar() {
    const s = $('t-scal'); if (!s || s.classList.contains('oculto') || !puede()) return;
    if (s.querySelector('[data-cumcard]')) return;
    if (!S.cargado) { if (!S.cargando) { S.cargando = true; cargar().catch(() => {}).finally(() => { S.cargando = false; inyectar(); }); } return; }
    estilos();
    const ancla = s.querySelector('.sq-hero') || s.querySelector('.sim-tit') || s.firstElementChild;
    const w = document.createElement('div'); w.innerHTML = tarjeta(); const el = w.firstChild;
    if (ancla && ancla.nextSibling) s.insertBefore(el, ancla.nextSibling); else s.prepend(el);
    const f = () => window.cumVista(); el.onclick = f; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  }
  const obs = new MutationObserver(() => inyectar());
  const espera = setInterval(() => { const s = $('t-scal'); if (s && typeof sb !== 'undefined') { clearInterval(espera); obs.observe(s, { childList: true, attributes: true, attributeFilter: ['class'] }); inyectar(); } }, 1200);

  function dlg(html) { cerrar(); estilos(); const d = document.createElement('div'); d.className = 'cum-dlg'; d.id = 'cumDlg'; d.innerHTML = '<div class="cum-box">' + html + '</div>'; document.body.appendChild(d); d.onclick = e => { if (e.target === d) cerrar(); }; return d; }
  function cerrar() { const d = $('cumDlg'); if (d) d.remove(); }
  function refrescarTarjeta() { document.querySelectorAll('[data-cumcard]').forEach(el => el.remove()); inyectar(); }

  window.cumVista = async function () {
    if (!puede()) return T('Solo gerencia y calidad ven los cumplimientos.');
    try { await cargar(); } catch (e) { return T('No se pudo cargar: ' + e.message, 6000); }
    const c = conteo(), ents = Array.from(new Set(S.L.map(x => x.entidad))).sort();
    let L = S.L.slice();
    if (S.F === 'ABIERTOS') L = L.filter(abierto); else if (S.F === 'PROX') L = L.filter(x => abierto(x) && dias(x.plazo) != null && dias(x.plazo) <= 7); else if (S.F !== 'TODOS') L = L.filter(x => x.estado === S.F);
    if (S.ent) L = L.filter(x => x.entidad === S.ent);
    const d = dlg('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">📨 Cumplimientos y requerimientos</h2><div style="display:flex;gap:6px"><button class="btn peq" id="cumN">+ Nuevo</button><button class="btn sec peq" id="cumX">Cerrar</button></div></div>' +
      '<p class="muted" style="margin:4px 0">' + c.pend + ' pendientes · ' + c.prox + ' vencen en 7 días o ya vencieron · ' + c.resp + ' respondidos. Cada uno guarda lo que pidieron, lo que respondimos y el radicado.</p>' +
      '<div class="cum-f">' + [['ABIERTOS', 'Por responder'], ['PROX', 'Vencen en 7 días'], ['RESPONDIDO', 'Respondidos'], ['NO APLICA', 'No aplica'], ['TODOS', 'Todos']].map(f => '<button data-f="' + f[0] + '"' + (S.F === f[0] ? ' class="on"' : '') + '>' + f[1] + '</button>').join('') +
      '<select id="cumEnt" style="border-radius:20px;padding:5px 10px;border:1px solid #cfe0db"><option value="">Todas las entidades</option>' + ents.map(e => '<option' + (e === S.ent ? ' selected' : '') + '>' + E(e) + '</option>').join('') + '</select></div>' +
      (L.length ? L.map(x => { const s = sem(x); return '<div class="cum-r" style="--c:' + s[2] + '" data-id="' + x.id + '"><span class="cum-pill">' + s[1] + '</span><b>' + E(x.asunto) + '</b><small>🏛 ' + E(x.entidad) + ' · ' + E((x.canal || '').toLowerCase()) + (x.recibido ? ' · recibido ' + fch(x.recibido) : '') + (x.plazo ? ' · plazo ' + fch(x.plazo) : '') + (x.responsable ? ' · 👤 ' + E(x.responsable) : '') + (x.estado === 'RESPONDIDO' ? ' · respondido ' + fch(x.respondido) + (x.radicado ? ' · radicado ' + E(x.radicado) : '') : '') + '</small></div>'; }).join('') : '<p class="muted">Nada por aquí.</p>'));
    $('cumX').onclick = cerrar; $('cumN').onclick = () => ficha(null);
    d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.F = b.dataset.f; window.cumVista(); });
    $('cumEnt').onchange = e => { S.ent = e.target.value; window.cumVista(); };
    d.querySelectorAll('[data-id]').forEach(el => el.onclick = () => ficha(+el.dataset.id));
  };

  async function abrirArchivo(url, ruta) {
    if (ruta) { const { data, error } = await sb.storage.from('calidad').createSignedUrl(ruta, 600); if (error) return T('No se pudo abrir: ' + error.message); return window.open(data.signedUrl, '_blank', 'noopener'); }
    if (url) window.open(url, '_blank', 'noopener');
  }
  async function subir(file, id, tipo) {
    if (file.size > 20e6) { T('El archivo pesa más de 20 MB.'); return null; }
    const ruta = 'CUMP/' + id + '/' + tipo + '_' + Date.now() + '_' + file.name.replace(/[^\w.-]/g, '_');
    T('Subiendo…'); const up = await sb.storage.from('calidad').upload(ruta, file, { contentType: file.type || 'application/octet-stream' });
    if (up.error) { T('No se pudo subir: ' + up.error.message, 6000); return null; }
    return ruta;
  }
  async function sincTarea(x) { /* deja la tarea de Calidad al día con el cumplimiento */
    if (!x.q_tarea_ref) return;
    const est = x.estado === 'RESPONDIDO' || x.estado === 'NO APLICA' ? 'CUMPLIDA' : x.estado === 'EN CURSO' ? 'EN CURSO' : 'PENDIENTE';
    const c = { estado: est, fecha_limite: x.plazo || null };
    if (est === 'CUMPLIDA') { c.hecha_en = new Date().toISOString(); c.evidencia = x.respuesta_url || (x.respuesta_ruta ? 'calidad/' + x.respuesta_ruta : null) || ('Respondido ' + (x.respondido || hoy()) + (x.radicado ? ' · radicado ' + x.radicado : '')); }
    await sb.from('q_tareas').update(c).eq('ref', x.q_tarea_ref);
  }

  function ficha(id) {
    const x = id ? S.L.find(z => z.id === id) : { estado: 'PENDIENTE', canal: 'CORREO', recibido: hoy(), cuenta_recibe: 'gerencia.amisalud@gmail.com' };
    if (!x) return;
    const i = (k, t, tipo, extra) => '<div' + (extra || '') + '><label>' + t + '</label><input id="cu_' + k + '" type="' + (tipo || 'text') + '" value="' + E(x[k] ? String(x[k]).slice(0, tipo === 'date' ? 10 : 9999) : '') + '"></div>';
    const sel = (k, t, ops) => '<div><label>' + t + '</label><select id="cu_' + k + '">' + ops.map(o => '<option' + (o === x[k] ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></div>';
    const arch = (tipo, t) => { const u = x[tipo + '_url'], r = x[tipo + '_ruta']; return '<div style="grid-column:1/-1"><label>' + t + '</label><div class="cum-fl">' + (u || r ? '<button class="btn sec peq" data-ver="' + tipo + '">📎 Ver</button>' : '<span class="muted" style="font-size:13px">Sin archivo</span>') + '<label class="btn sec peq" style="cursor:pointer">⬆ Subir archivo<input type="file" data-sube="' + tipo + '" hidden accept="application/pdf,image/*,.xlsx,.xls,.doc,.docx,.eml"></label><input id="cu_' + tipo + '_url" placeholder="o pegue el enlace (correo, Drive)" value="' + E(u || '') + '" style="flex:1;min-width:200px;padding:6px 8px;border:1px solid #cfdcd8;border-radius:8px"></div></div>'; };
    const d = dlg('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h2 style="margin:0">' + (id ? '📨 Cumplimiento' : '📨 Nuevo cumplimiento') + '</h2><button class="btn sec peq" id="cumAt">← Volver</button></div>' +
      '<div class="cum-g" style="margin-top:10px">' + i('entidad', 'Entidad que lo pide *', 'text', ' style="grid-column:1/-1"') + '<div style="grid-column:1/-1"><label>¿Qué piden? *</label><textarea id="cu_asunto" rows="2">' + E(x.asunto || '') + '</textarea></div>' +
      sel('canal', 'Llegó por', CANALES) + i('cuenta_recibe', 'Correo o lugar donde llegó') + i('recibido', 'Recibido', 'date') + i('plazo', 'Plazo para responder', 'date') + i('responsable', 'Responsable') + sel('estado', 'Estado', ESTADOS) +
      arch('solicitud', '📥 Lo que pidieron (correo, oficio o archivo)') + arch('respuesta', '📤 Lo que respondimos') +
      i('respondido', 'Fecha en que se respondió', 'date') + i('radicado', 'Número de radicado o caso') + i('q_tarea_ref', 'Tarea de Calidad ligada (código)') +
      '<div style="grid-column:1/-1"><label>Notas</label><textarea id="cu_nota" rows="3">' + E(x.nota || '') + '</textarea></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="cumG">💾 Guardar</button>' + (id && x.estado !== 'RESPONDIDO' ? '<button class="btn" id="cumR" style="background:#13a37f">✔ Marcar respondido hoy</button>' : '') + '</div>');
    const pend = {};
    $('cumAt').onclick = () => window.cumVista();
    d.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => abrirArchivo(x[b.dataset.ver + '_url'], x[b.dataset.ver + '_ruta']));
    d.querySelectorAll('[data-sube]').forEach(inp => inp.onchange = () => { const f = inp.files[0]; if (!f) return; pend[inp.dataset.sube] = f; T('📎 ' + f.name + ' listo; se sube al guardar.'); });
    const v = k => { const el = $('cu_' + k); return el ? el.value.trim() : ''; };
    async function guardar(respondidoHoy) {
      const c = { entidad: v('entidad'), asunto: v('asunto'), canal: v('canal'), cuenta_recibe: v('cuenta_recibe') || null, recibido: v('recibido') || null, plazo: v('plazo') || null, responsable: v('responsable') || null, estado: v('estado'),
        solicitud_url: v('solicitud_url') || null, respuesta_url: v('respuesta_url') || null, respondido: v('respondido') || null, radicado: v('radicado') || null, q_tarea_ref: v('q_tarea_ref') || null, nota: v('nota') || null, actualizado: new Date().toISOString(), por: (yo() || {}).nombre || null };
      if (c.entidad.length < 2 || c.asunto.length < 4) return T('Escriba la entidad y qué piden.');
      if (respondidoHoy) { c.estado = 'RESPONDIDO'; c.respondido = c.respondido || hoy(); }
      if (c.estado === 'RESPONDIDO' && !c.respondido) c.respondido = hoy();
      let fila = x;
      if (id) { const { data, error } = await sb.from('q_cumplimientos').update(c).eq('id', id).select().single(); if (error) return T('No se guardó: ' + error.message, 6000); fila = data; }
      else { const { data, error } = await sb.from('q_cumplimientos').insert(c).select().single(); if (error) return T('No se guardó: ' + error.message, 6000); fila = data; }
      const arch = {};
      for (const t of ['solicitud', 'respuesta']) if (pend[t]) { const r = await subir(pend[t], fila.id, t); if (r) arch[t + '_ruta'] = r; }
      if (Object.keys(arch).length) { const { data } = await sb.from('q_cumplimientos').update(arch).eq('id', fila.id).select().single(); if (data) fila = data; }
      if (!fila.q_tarea_ref && fila.plazo && (fila.estado === 'PENDIENTE' || fila.estado === 'EN CURSO')) { /* tarea de Calidad para que salga en el resumen diario */
        const ref = 'CUMP-' + fila.id;
        const { error } = await sb.from('q_tareas').insert({ ref, titulo: 'Responder a ' + fila.entidad + ': ' + fila.asunto.slice(0, 120), detalle: 'Cumplimiento #' + fila.id + ' (Calidad › Cumplimientos y requerimientos).', eje: 'Cumplimientos', origen: 'Cumplimientos', responsable: fila.responsable, fecha_limite: fila.plazo, prioridad: 'ALTA', estado: fila.estado === 'EN CURSO' ? 'EN CURSO' : 'PENDIENTE', por: (yo() || {}).nombre || null });
        if (!error) { const { data } = await sb.from('q_cumplimientos').update({ q_tarea_ref: ref }).eq('id', fila.id).select().single(); if (data) fila = data; }
      }
      try { await sincTarea(fila); } catch (e) {}
      T(fila.estado === 'RESPONDIDO' ? '✔ Respondido y guardado' : '✓ Guardado'); refrescarTarjeta(); window.cumVista();
    }
    $('cumG').onclick = () => guardar(false); if ($('cumR')) $('cumR').onclick = () => guardar(true);
  }
})();
