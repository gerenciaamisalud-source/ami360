/* AMI SALUD 360 Nube · RESULTADOS PARA EL PACIENTE (reemplaza el FTP de Manager) · v64 · 12 dic 2026
   En «Laboratorio»: lista del día con los pacientes que tienen exámenes en Manager (espejo). Al tocar «📤 Procesado» se sube el PDF,
   queda publicado en amisaludips.com → Acceso → Mis resultados y al paciente le llega el aviso por WhatsApp.
   Base: lab_pendientes, lab_pdf_registrar, tabla lab_pdf, bucket privado «resultados». */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date().toISOString().slice(0, 10));
  let FECHA = null;

  async function subir(doc, nombre, examen, celular, fecha, archivo) {
    if (!archivo) return;
    if (!/pdf$/i.test(archivo.type) && !/\.pdf$/i.test(archivo.name)) return toast('El resultado debe ser un archivo PDF.');
    if (archivo.size > 10 * 1024 * 1024) return toast('El PDF pesa más de 10 MB.');
    const cel = String(celular || '').replace(/\D/g, '').slice(-10);
    if (!/^3\d{9}$/.test(cel) && !confirm('Este paciente no tiene un celular válido: el resultado queda publicado pero NO le llega el aviso ni podrá pedir el código.\n\n¿Publicarlo así?')) return;
    if (typeof window.czVerificarPdf !== 'function') return toast('Falta cargar la revisión del PDF. Actualice la página (F5) y vuelva a intentar.', 7000);
    if (!(await window.czVerificarPdf(archivo, { documento: doc, paciente: nombre }))) return;
    const ruta = doc + '/' + fecha + '_' + Date.now() + '.pdf';
    const up = await sb.storage.from('resultados').upload(ruta, archivo, { contentType: 'application/pdf', upsert: false });
    if (up.error) return toast('No se pudo subir: ' + up.error.message, 6000);
    const { data, error } = await sb.rpc('lab_pdf_registrar', { p: { documento: doc, paciente: nombre, fecha, examen, ruta, bytes: archivo.size, celular: cel, avisar: true } });
    if (error) { await sb.storage.from('resultados').remove([ruta]); return toast('No se registró: ' + error.message, 6000); }
    toast(data && data.aviso ? '✅ Publicado y avisado por WhatsApp' : '✅ Publicado (sin aviso por WhatsApp)', 5000);
    pintar();
  }
  function pedirArchivo(cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf'; i.onchange = () => cb(i.files[0]); i.click(); }

  async function pintar() {
    const sec = document.getElementById('t-lab'); if (!sec) return;
    let c = document.getElementById('rsCard'); if (!c) { c = document.createElement('div'); c.id = 'rsCard'; c.className = 'card'; sec.prepend(c); }
    FECHA = FECHA || hoy();
    c.innerHTML = '<h3 style="margin:0;color:var(--v)">📤 Resultados para el paciente</h3><p class="muted">Cargando…</p>';
    const [{ data: r, error }, { data: P }] = await Promise.all([sb.rpc('lab_pendientes', { p_fecha: FECHA }), sb.from('lab_pdf').select('id,documento,paciente,examen,fecha,celular,subido_por,creado,anulado,avisado_en,aviso_intentos').eq('fecha', FECHA).order('id', { ascending: false }).limit(300)]);
    if (error) { c.innerHTML = '<h3 style="margin:0;color:var(--v)">📤 Resultados para el paciente</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const pub = (P || []).filter(x => !x.anulado), ids = pub.map(x => x.id);
    let desc = {}; if (ids.length) { const { data: D } = await sb.from('lab_pdf_descargas').select('pdf_id').in('pdf_id', ids); (D || []).forEach(d => desc[d.pdf_id] = (desc[d.pdf_id] || 0) + 1); }
    const L = (r && r.pacientes) || [];
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">📤 Resultados para el paciente</h3><span><input type="date" id="rsF" value="' + FECHA + '" style="width:auto"> <button class="btn sec peq" id="rsMan">+ Subir para otro paciente</button></span></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">Pacientes con exámenes en Manager ese día. Cuando el resultado esté listo, toque <b>«📤 Procesado»</b> y escoja el PDF: queda publicado en amisaludips.com → Acceso → <b>Mis resultados</b> y al paciente le llega el aviso por WhatsApp. Revise el celular antes de publicar.' +
      (r && r.espejo ? ' <br>Último resultado digitado en Manager (según la última copia): ' + E(String(r.espejo).replace('T', ' ').slice(0, 16)) + '.' : '') + '</p>' +
      (L.length ? '<div style="overflow:auto"><table><tr><th>Hora</th><th>Paciente</th><th>Exámenes</th><th>Celular para el aviso</th><th></th></tr>' +
        L.map((x, i) => '<tr><td>' + E(x.hora || '') + '</td><td><b>' + E(x.paciente) + '</b><br><small class="muted">' + E(x.documento) + ' · ' + E(x.entidad || '') + '</small></td><td style="font-size:12px;max-width:280px">' + E((x.examenes || []).join(', ')) + '</td>' +
          '<td><input data-rscel="' + i + '" value="' + E(x.celular || '') + '" inputmode="tel" maxlength="14" placeholder="3xx xxx xxxx" style="width:130px"></td>' +
          '<td style="white-space:nowrap">' + (x.pdfs ? '<span style="color:#0f6f5c;font-weight:800">✅ Procesado (' + x.pdfs + ')</span> <button class="btn sec peq" data-rsup="' + i + '">+ Otro PDF</button>' : '<button class="btn peq" data-rsup="' + i + '">📤 Procesado</button>') + '</td></tr>').join('') + '</table></div>'
        : '<p class="muted">No hay exámenes en Manager para esa fecha' + (r && r.espejo ? '' : ' (el espejo de Manager no tiene datos)') + '.</p>') +
      (pub.length ? '<h4 style="margin:14px 0 4px">Publicados ese día (' + pub.length + ')</h4><div style="overflow:auto"><table><tr><th>Paciente</th><th>Examen</th><th>Aviso a</th><th>Descargas</th><th>Subió</th><th></th></tr>' +
        pub.map(x => '<tr><td>' + E(x.paciente) + '<br><small class="muted">' + E(x.documento) + '</small></td><td style="font-size:12px">' + E(x.examen) + '</td><td>' + E(x.celular || '—') + '<br><small>' + (x.avisado_en ? '✅ Avisado' : (x.celular ? '⏳ Aviso pendiente (se reintenta solo)' : '⚠️ Sin celular')) + '</small></td><td>' + (desc[x.id] ? '✅ ' + desc[x.id] : '<span class="muted">Aún no</span>') + '</td><td style="font-size:12px">' + E(x.subido_por || '') + '</td><td><button class="btn sec peq" data-rsver="' + x.id + '">Ver</button> <button class="btn sec peq" data-rsan="' + x.id + '">Anular</button></td></tr>').join('') + '</table></div>' : '');
    document.getElementById('rsF').onchange = e => { FECHA = e.target.value || hoy(); pintar(); };
    c.querySelectorAll('[data-rsup]').forEach(b => b.onclick = () => { const x = L[+b.dataset.rsup], cel = c.querySelector('[data-rscel="' + b.dataset.rsup + '"]').value; const nom = (x.examenes || []).filter(e => e && !/^\d+$/.test(e)); pedirArchivo(f => subir(x.documento, x.paciente, nom.join(', ').slice(0, 300) || 'Resultados de laboratorio', cel, FECHA, f)); });
    c.querySelectorAll('[data-rsver]').forEach(b => b.onclick = async () => { const p = pub.find(y => y.id === +b.dataset.rsver); const { data: row } = await sb.from('lab_pdf').select('ruta').eq('id', p.id).single(); const { data: u, error: e2 } = await sb.storage.from('resultados').createSignedUrl(row.ruta, 300); if (e2) return toast(e2.message); window.open(u.signedUrl, '_blank', 'noopener'); });
    c.querySelectorAll('[data-rsan]').forEach(b => b.onclick = async () => { const mot = prompt('¿Por qué se anula? (el paciente deja de verlo)', 'PDF equivocado'); if (mot === null) return; const { error: e3 } = await sb.from('lab_pdf').update({ anulado: true, anulado_por: YO.nombre, anulado_motivo: mot }).eq('id', +b.dataset.rsan); if (e3) return toast(e3.message); toast('Anulado'); pintar(); });
    document.getElementById('rsMan').onclick = () => {
      const doc = (prompt('Documento del paciente:', '') || '').replace(/[^0-9A-Za-z]/g, ''); if (doc.length < 4) return;
      const nom = (prompt('Nombre completo del paciente:', '') || '').trim(); if (nom.length < 5) return;
      const ex = (prompt('Examen o resultado:', 'Resultados de laboratorio') || 'Resultados de laboratorio').trim();
      const cel = prompt('Celular para el aviso (WhatsApp):', '') || '';
      pedirArchivo(f => subir(doc, nom, ex, cel, FECHA, f));
    };
  }

  const espera = setInterval(() => {
    if (typeof window.irA === 'function' && !window.irA.__rs) { const o = window.irA; window.irA = function (t) { const r = o.apply(this, arguments); if (t === 'lab') setTimeout(pintar, 300); return r; }; window.irA.__rs = 1; clearInterval(espera); }
  }, 400);
})();
