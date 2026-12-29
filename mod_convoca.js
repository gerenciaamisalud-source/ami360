/* AMI SALUD 360 Nube · CONVOCATORIAS LABORALES (v353, 28 dic 2026)
   - Gerencia: tarjeta «🧑‍⚕️ Convocatorias» en Mi espacio.
   - Lista de postulados de amisaludips.com/convocatorias con puntaje (60 % cuestionario + 40 % perfil), filtro por cargo y estado,
     hoja de vida y diplomas con URL firmada (bucket privado «convocatorias», 10 minutos), estado y notas.
   - Base: conv_convocatorias, conv_preguntas, conv_postulaciones (RLS: solo GERENCIA lee); conv_estado (cambiar estado y notas).
   - Cada postulación nueva avisa por el canal GERENCIA de Mensajes. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const aviso = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const EST = { NUEVO: ['🆕 Nuevo', '#2d3277', '#eceefe'], PRESELECCIONADO: ['⭐ Preseleccionado', '#0f6f5c', '#e0f5ec'], ENTREVISTA: ['🗓️ Entrevista', '#9a4b00', '#fff1e0'], DESCARTADO: ['❌ Descartado', '#777', '#f1f1f1'], CONTRATADO: ['✅ Contratado', '#fff', '#0f6f5c'] };
  const CARGO = { FARMACIA: '💊 Aux. farmacia', ENFERMERIA: '🩺 Aux. enfermería' };
  let D = null, filCargo = '', filEst = 'ACTIVOS', abierto = 0;

  function css() {
    if (document.getElementById('cvgCss')) return;
    const s = document.createElement('style'); s.id = 'cvgCss';
    s.textContent = '#cvgGer .cvg-f{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}#cvgGer .cvg-f select{width:auto;padding:6px 10px;border-radius:10px}' +
      '#cvgGer .cvg-p{border:1px solid #e3ebe8;border-left:6px solid #2d3277;border-radius:12px;padding:10px 12px;margin-top:8px;background:#fff}' +
      '#cvgGer .cvg-p.PRESELECCIONADO{border-left-color:#0f6f5c}#cvgGer .cvg-p.ENTREVISTA{border-left-color:#e0620c}#cvgGer .cvg-p.DESCARTADO{border-left-color:#bbb;opacity:.75}#cvgGer .cvg-p.CONTRATADO{border-left-color:#0f6f5c;background:#f0fbf6}' +
      '#cvgGer .cvg-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;cursor:pointer}' +
      '#cvgGer .cvg-pt{font-size:20px;font-weight:800;min-width:56px;text-align:center;border-radius:10px;padding:2px 8px}' +
      '#cvgGer .cvg-est{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}' +
      '#cvgGer .cvg-det{margin-top:8px;font-size:14px;border-top:1px dashed #dfe5ee;padding-top:8px}#cvgGer .cvg-det b{color:#18322c}' +
      '#cvgGer .cvg-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#cvgGer textarea{width:100%;min-height:60px;font:inherit;font-size:14px;border-radius:10px;border:1px solid #cfd8d4;padding:8px}';
    document.head.appendChild(s);
  }
  const color = n => n >= 75 ? ['#0f6f5c', '#e0f5ec'] : n >= 55 ? ['#9a4b00', '#fff1e0'] : ['#b3261e', '#fde7e6'];

  async function cargar() {
    const [c, p] = await Promise.all([
      sb.from('conv_convocatorias').select('id,titulo,estado,cargos,abre,cierra').order('id', { ascending: false }),
      sb.from('conv_postulaciones').select('*').order('puntaje_total', { ascending: false }).order('creado')]);
    if (c.error) throw new Error(c.error.message); if (p.error) throw new Error(p.error.message);
    D = { conv: c.data || [], post: p.data || [] };
  }

  function pinta(card) {
    const L = D.post.filter(x => (!filCargo || x.cargo === filCargo) && (filEst === 'TODOS' || (filEst === 'ACTIVOS' ? x.estado !== 'DESCARTADO' : x.estado === filEst)));
    const cuenta = k => D.post.filter(x => x.estado === k).length, abiertas = D.conv.filter(c => c.estado === 'ABIERTA');
    const fila = x => {
      const e = EST[x.estado] || [x.estado, '#555', '#eee'], co = color(+x.puntaje_total || 0), op = abierto === x.id;
      return '<div class="cvg-p ' + E(x.estado) + '" data-id="' + x.id + '"><div class="cvg-top" data-tg>' +
        '<span style="display:flex;gap:10px;align-items:center"><span class="cvg-pt" style="color:' + co[0] + ';background:' + co[1] + '">' + Math.round(+x.puntaje_total || 0) + '</span>' +
        '<span><b>' + E(x.nombre) + '</b><br><small class="muted">' + (CARGO[x.cargo] || E(x.cargo)) + ' · ' + E(x.municipio || '') + ' · ' + fh(x.creado) + '</small></span></span>' +
        '<span class="cvg-est" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span></div>' +
        (op ? '<div class="cvg-det">' +
          '<div>📝 Cuestionario: <b>' + (x.correctas ?? 0) + '/' + (x.total_preguntas ?? 0) + '</b> (' + (+x.puntaje_test || 0) + ' %) · Perfil: <b>' + (+x.puntaje_perfil || 0) + '/100</b> · Radicado ' + E(x.codigo || '') + '</div>' +
          '<div>🪪 C.C. ' + E(x.documento) + ' · 📱 <a href="https://wa.me/57' + E(x.celular) + '" target="_blank" rel="noopener">' + E(x.celular) + '</a>' + (x.correo ? ' · ✉️ ' + E(x.correo) : '') + '</div>' +
          '<div>🎓 Título: <b>' + E(x.titulo_estado || '—') + '</b>' + (x.titulo_nombre ? ' · ' + E(x.titulo_nombre) : '') + (x.institucion ? ' (' + E(x.institucion) + ')' : '') + '</div>' +
          '<div>📋 ReTHUS: <b>' + E(x.rethus_estado || '—') + '</b>' + (x.rethus_numero ? ' · ' + E(x.rethus_numero) : '') + ' · Experiencia: <b>' + (x.experiencia_meses ?? 0) + ' meses</b> · Empieza: ' + E(x.disponibilidad || '—') + (x.aspiracion ? ' · Aspira: ' + E(x.aspiracion) : '') + '</div>' +
          (x.cursos && x.cursos.length ? '<div>📚 ' + x.cursos.map(E).join(' · ') + '</div>' : '') +
          (x.experiencia ? '<div style="margin-top:4px">💼 ' + E(x.experiencia) + '</div>' : '') +
          (x.presentacion ? '<div style="margin-top:4px">💬 «' + E(x.presentacion) + '»</div>' : '') +
          '<div class="cvg-b"><button class="btn peq" data-cv>📄 Abrir hoja de vida</button>' + (x.diplomas_path ? '<button class="btn sec peq" data-dip>🎓 Diplomas</button>' : '') +
          '<a class="btn sec peq" target="_blank" rel="noopener" href="https://web.sispro.gov.co/THS/Cliente/ConsultasPublicas/ConsultaPublicaDeTHxIdentificacion.aspx">🔎 Verificar en ReTHUS</a></div>' +
          '<label style="font-size:12.5px;margin-top:8px;display:block" class="muted">Estado</label><div class="cvg-b" style="margin-top:2px">' +
          Object.keys(EST).map(k => '<button class="btn ' + (k === x.estado ? '' : 'sec ') + 'peq" data-est="' + k + '">' + EST[k][0] + '</button>').join('') + '</div>' +
          '<label style="font-size:12.5px;margin-top:8px;display:block" class="muted">Notas de gerencia</label><textarea data-notas maxlength="2000">' + E(x.notas || '') + '</textarea>' +
          '<div class="cvg-b"><button class="btn sec peq" data-gnotas>💾 Guardar notas</button>' + (x.actualizado ? '<small class="muted" style="align-self:center">Último cambio: ' + E(x.actualizado_por || '') + ' · ' + fh(x.actualizado) + '</small>' : '') + '</div>' +
          '</div>' : '') + '</div>';
    };
    card.innerHTML = '<h3 style="margin:0;color:var(--v)">🧑‍⚕️ Convocatorias laborales</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0">' + (abiertas.length ? 'Abierta: <b>' + E(abiertas[0].titulo) + '</b>. ' : 'No hay convocatorias abiertas. ') +
      'Los aspirantes se postulan en <a href="https://amisaludips.com/convocatorias/" target="_blank" rel="noopener">amisaludips.com/convocatorias</a>. Puntaje = 60 % cuestionario + 40 % perfil (título, ReTHUS, experiencia, cursos).</p>' +
      '<div style="font-size:13.5px">' + D.post.length + ' postulados · ' + Object.keys(EST).map(k => EST[k][0] + ' ' + cuenta(k)).join(' · ') + '</div>' +
      '<div class="cvg-f"><select id="cvgCar"><option value="">Todos los cargos</option><option value="FARMACIA"' + (filCargo === 'FARMACIA' ? ' selected' : '') + '>💊 Auxiliar de farmacia</option><option value="ENFERMERIA"' + (filCargo === 'ENFERMERIA' ? ' selected' : '') + '>🩺 Auxiliar de enfermería</option></select>' +
      '<select id="cvgEst">' + [['ACTIVOS', 'Activos (sin descartados)'], ['TODOS', 'Todos']].concat(Object.keys(EST).map(k => [k, EST[k][0]])).map(o => '<option value="' + o[0] + '"' + (filEst === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
      '<button class="btn sec peq" id="cvgRec">🔄 Actualizar</button></div>' +
      (L.length ? L.map(fila).join('') : '<p class="muted" style="margin:8px 0 0">Todavía no hay postulados con este filtro.</p>');
    enlaza(card);
  }

  function enlaza(card) {
    card.querySelector('#cvgCar').onchange = e => { filCargo = e.target.value; pinta(card); };
    card.querySelector('#cvgEst').onchange = e => { filEst = e.target.value; pinta(card); };
    card.querySelector('#cvgRec').onclick = () => tarjeta();
    card.querySelectorAll('.cvg-p[data-id]').forEach(box => {
      const id = +box.dataset.id, x = D.post.find(p => p.id === id), q = k => box.querySelector('[data-' + k + ']');
      q('tg').onclick = () => { abierto = abierto === id ? 0 : id; pinta(card); };
      const abrir = async ruta => { const w = window.open('', '_blank'); const { data, error } = await sb.storage.from('convocatorias').createSignedUrl(ruta, 600); if (error || !data) { w && w.close(); return aviso('No se pudo abrir el archivo: ' + ((error && error.message) || '')); } if (w) w.location = data.signedUrl; else location.href = data.signedUrl; };
      if (q('cv')) q('cv').onclick = () => abrir(x.cv_path);
      if (q('dip')) q('dip').onclick = () => abrir(x.diplomas_path);
      box.querySelectorAll('[data-est]').forEach(b => b.onclick = async () => {
        const est = b.dataset.est; if (est === x.estado) return;
        if (est === 'CONTRATADO' && !confirm('¿Marcar a ' + x.nombre + ' como CONTRATADO(A)?')) return;
        const { error } = await sb.rpc('conv_estado', { p_id: id, p_estado: est, p_notas: null });
        if (error) return aviso('No se guardó: ' + error.message); x.estado = est; x.actualizado = new Date().toISOString(); aviso('Estado: ' + EST[est][0]); pinta(card);
      });
      if (q('gnotas')) q('gnotas').onclick = async () => { const t = q('notas').value; const { error } = await sb.rpc('conv_estado', { p_id: id, p_estado: null, p_notas: t }); if (error) return aviso('No se guardó: ' + error.message); x.notas = t; aviso('💾 Notas guardadas'); };
    });
  }

  async function tarjeta() {
    if (!ger()) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('cvgGer'); if (!card) { card = document.createElement('div'); card.id = 'cvgGer'; card.className = 'card'; sec.appendChild(card); }
    if (!D) card.innerHTML = '<h3 style="margin:0;color:var(--v)">🧑‍⚕️ Convocatorias laborales</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    try { await cargar(); pinta(card); } catch (e) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">🧑‍⚕️ Convocatorias laborales</h3><p class="muted">' + E(e.message) + '</p>'; }
  }
  window.convocatoriasTarjeta = tarjeta;

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__cvg) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { tarjeta(); } catch (e) {} return r; }; window.cargarMi.__cvg = 1; clearInterval(espera); }
  }, 300);
})();
