/* AMI SALUD 360 Nube · ACTAS DE COMITÉS CON FIRMA DE CADA INTEGRANTE (v326 · 24 dic 2026)
   - Gerencia/Calidad revisa el borrador (lo puede ajustar) y lo envía a firma.
   - A cada integrante le sale «✍️ Acta por firmar» en Mi espacio / Inicio; abre el acta completa, la lee
     (el botón de firmar se activa solo después de abrirla y bajar hasta el final) y firma con su firma guardada
     o dibujándola; puede firmar «con observación».
   - Cada firma queda con fecha y hora reales y se pinta en la MISMA acta («3 de 5 firmas»). Cuando firman todos,
     la base deja el acta FIRMADA, la pasa a las actas del comité (q_actas), mueve la última/próxima reunión y
     convierte los compromisos en tareas de Calidad. Se descarga en PDF con todas las firmas (formato institucional).
   v330: «📂 Mis actas» (rpc acta_mis_actas) para consultar en solo lectura las actas propias, firmadas o en firma.
   Base: acta_firma, acta_firmantes (RLS: gerencia y calidad; los demás solo por rpc acta_mis_pendientes, acta_ver,
   acta_firmar, que verifican que cada quien firme por sí mismo). Aquí no hay datos personales ni firmas. */
(function () {
  if (window.AF) return;
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const ger = () => { const r = (yo() || {}).rol; return r === 'GERENCIA' || r === 'CALIDAD'; };
  const vista = () => !!window.CZ_VISTA;
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const hora = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const lin = t => E(t || '').replace(/\n/g, '<br>');
  const EST = { 'BORRADOR': ['#6f58b0', '📝 Borrador'], 'EN FIRMA': ['#e3a21a', '✍️ En firma'], 'FIRMADA': ['#13a37f', '✔ Firmada'], 'ANULADA': ['#9aaba7', 'Anulada'] };
  const INST = { n: 'AMI SALUD I.P.S. S.A.S.', nit: '901.164.275-0', dir: 'Carrera 4 # 6-23, Anserma, Caldas', tel: '311 362 0668 · 606 347 0173' };

  const CSS = '.afD{position:fixed;inset:0;background:#05221ccc;z-index:95;display:flex;align-items:flex-start;justify-content:center;padding:12px;overflow:auto}.afD>.card{max-width:860px;width:100%;margin:0}' +
    '.afH{color:#18322c;font-size:14px;line-height:1.45}.afH h1{font-size:18px;color:#0f6f5c;margin:6px 0 2px}.afH h2{font-size:14.5px;color:#0f6f5c;margin:14px 0 4px;border-bottom:1px solid #cfe0db;padding-bottom:2px}.afH p{margin:3px 0}.afH ul,.afH ol{margin:3px 0 3px 20px;padding:0}.afH li{margin:2px 0}' +
    '.afH table{border-collapse:collapse;width:100%;margin:4px 0}.afH td,.afH th{border:1px solid #c9d8d3;padding:4px 6px;font-size:13px;text-align:left;vertical-align:top;text-transform:none}.afH th{background:#eef6f3;color:#0f6f5c}' +
    '.afMem{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0f6f5c;padding-bottom:6px;margin-bottom:8px}.afMem img{height:50px}.afMem .t{flex:1;font-size:12px}.afMem .t b{font-size:15px;color:#0f6f5c;display:block}.afMem .u{font-size:10px;letter-spacing:.12em;color:#0f6f5c;border:1px solid #0f6f5c;border-radius:4px;padding:3px 6px}' +
    '.afNota{background:#fff8e6;border:1px solid #f0d58a;border-radius:10px;padding:8px 10px;font-size:13px;margin:6px 0}.afFir{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:6px}.afFir>div{border:1px solid #cfe0db;border-radius:10px;padding:6px 8px;text-align:center;font-size:12px;break-inside:avoid}' +
    '.afFir .im{height:70px;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid #333;margin-bottom:4px}.afFir img{max-height:68px;max-width:100%}.afFir .pend{color:#b7791f;font-weight:700}.afFir .ok{color:#0f6f5c}' +
    '.afPill{position:fixed;left:12px;bottom:12px;z-index:80;background:#e3a21a;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-weight:700;box-shadow:0 6px 18px #0004;cursor:pointer;font-size:14px}' +
    '.afRow{border:1px solid #d7e6e1;border-left:6px solid var(--c);border-radius:12px;padding:10px 12px;margin:8px 0;background:#fff}.afRow b{font-size:15px}.afBar{height:8px;border-radius:9px;background:#e6efec;overflow:hidden;margin:6px 0}.afBar i{display:block;height:100%;background:#13a37f}' +
    '.afBtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.afK{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.afK>div{flex:1;min-width:120px;border:1px solid #d7e6e1;border-radius:12px;padding:8px 10px;background:#fff}.afK b{display:block;font-size:22px}.afK small{color:#5b706b}.afPl{background:var(--c);color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}.afCv{width:100%;height:170px;border:2px dashed #0f6f5c;border-radius:14px;background:#fff;touch-action:none;display:block}';
  document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');

  function dialogo(html) {
    const v = document.getElementById('afDlg'); if (v) v.remove();
    const D = document.createElement('div'); D.id = 'afDlg'; D.className = 'afD';
    D.innerHTML = '<div class="card" role="dialog" aria-modal="true">' + html + '</div>'; document.body.appendChild(D);
    D.addEventListener('click', e => { if (e.target === D) D.remove(); });
    return D;
  }

  /* El acta armada: la misma en pantalla y en el PDF */
  function hoja(a, pdf) {
    const c = a.contenido || {}, F = a.firmantes || [], n = F.filter(f => f.firmado_en).length;
    const logo = pdf ? (window.AMI_LOGO || 'logo_ami.png') : (window.AMI_LOGO || 'logo_ami.png');
    const li = L => (L || []).length ? '<ul>' + L.map(x => '<li>' + lin(x) + '</li>').join('') + '</ul>' : '<p>—</p>';
    const est = a.estado === 'FIRMADA' ? 'FIRMADA por todos los integrantes' + (a.firmada_en ? ' (' + hora(a.firmada_en) + ')' : '') : a.estado === 'EN FIRMA' ? 'EN FIRMA · ' + n + ' de ' + F.length + ' firmas' : a.estado === 'BORRADOR' ? 'BORRADOR para revisión de gerencia (todavía no se ha enviado a firma)' : a.estado;
    return '<div class="afH"><div class="afMem"><img src="' + E(logo) + '" alt="" onerror="this.style.display=\'none\'"><div class="t"><b>' + INST.n + '</b>NIT ' + INST.nit + ' · Sistema de Gestión de Calidad · Comités</div><span class="u">USO INSTITUCIONAL</span></div>' +
      '<h1>' + E(a.comite) + '</h1><p><b>' + E(a.titulo || ('Acta N.º ' + (a.numero || ''))) + '</b></p>' +
      '<p>Fecha de elaboración: <b>' + fch(a.fecha) + '</b> · Periodo que se pone al día: <b>' + E(a.periodo || '—') + '</b> · Estado: <b>' + E(est) + '</b></p>' +
      '<div class="afNota">' + lin(c.modalidad) + '</div>' +
      (c.tipo === 'INSTRUCCION' ? (() => { const S = c.secciones || [], k = S.length; /* v432 · instrucciones de gerencia: secciones libres */
        return S.map((x, i) => '<h2>' + (i + 1) + '. ' + E(x.titulo) + '</h2>' + (x.texto ? '<p>' + lin(x.texto) + '</p>' : '') + ((x.items || []).length ? '<ol>' + x.items.map(y => '<li>' + lin(y) + '</li>').join('') + '</ol>' : '')).join('') +
          '<h2>' + (k + 1) + '. Compromisos y responsables</h2>' + ((c.compromisos || []).length ? '<table><tr><th>#</th><th>Compromiso</th><th>Responsable</th><th>Fecha límite</th></tr>' + c.compromisos.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + E(x.que) + '</td><td>' + E(x.responsable) + '</td><td>' + fch(x.fecha) + '</td></tr>').join('') + '</table>' : '<p>—</p>') +
          (c.declaracion ? '<div class="afNota" style="margin-top:10px"><b>' + lin(c.declaracion) + '</b></div>' : '') +
          '<h2>' + (k + 2) + '. Firmas (' + n + ' de ' + F.length + ')</h2><div class="afFir">' + F.map(f => '<div><div class="im">' + (f.firma ? '<img alt="Firma" src="' + E(f.firma) + '">' : '') + '</div><b>' + E(f.nombre) + '</b><br>' + E(f.cargo || '') + '<br>' + (f.firmado_en ? '<span class="ok">Firmó el ' + hora(f.firmado_en) + '</span>' + (f.observacion ? '<br><b>Observación:</b> ' + E(f.observacion) : '') : '<span class="pend">Pendiente de firma</span>') + '</div>').join('') + '</div></div>'; })() : '') +
      (c.tipo === 'INSTRUCCION' ? '' : '<h2>1. Objetivo</h2><p>' + lin(c.objetivo) + '</p>' +
      '<h2>2. Motivo de la sesión</h2><p>' + lin(c.motivo) + '</p>' +
      '<h2>3. Orden del día</h2><ol>' + (c.orden || []).map(x => '<li>' + E(x) + '</li>').join('') + '</ol>' +
      '<h2>4. Revisión de los datos del 360</h2>' + li(c.datos) +
      '<h2>5. Seguimiento a compromisos anteriores</h2>' + li(c.seguimiento) +
      '<h2>6. Compromisos ' + (a.estado === 'FIRMADA' ? 'aprobados' : 'propuestos') + '</h2>' + ((c.compromisos || []).length ? '<table><tr><th>#</th><th>Compromiso</th><th>Responsable</th><th>Fecha límite</th></tr>' + c.compromisos.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + E(x.que) + '</td><td>' + E(x.responsable) + '</td><td>' + fch(x.fecha) + '</td></tr>').join('') + '</table>' : '<p>—</p>') +
      (c.proxima ? '<p style="margin-top:6px">' + E(c.proxima) + '</p>' : '') +
      '<h2>7. Firmas (' + n + ' de ' + F.length + ')</h2><div class="afFir">' + F.map(f => '<div><div class="im">' + (f.firma ? '<img alt="Firma" src="' + E(f.firma) + '">' : '') + '</div><b>' + E(f.nombre) + '</b><br>' + E(f.cargo || '') + (f.rol ? '<br><i>' + E(f.rol) + '</i>' : '') + '<br>' +
        (f.firmado_en ? '<span class="ok">Firmó el ' + hora(f.firmado_en) + '</span>' + (f.observacion ? '<br><b>Observación:</b> ' + E(f.observacion) : '') : '<span class="pend">Pendiente de firma</span>') + '</div>').join('') + '</div></div>');
  }

  function pdf(a) {
    const w = window.open('', '_blank'); if (!w) return T('Permita las ventanas emergentes para descargar el PDF.');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + E(a.comite + ' · ' + (a.numero || '')) + '</title><style>@page{size:letter;margin:14mm 12mm 18mm}body{font-family:Arial,Helvetica,sans-serif;margin:0}' + CSS +
      '.pie{position:fixed;bottom:0;left:0;right:0;border-top:1px solid #0f6f5c;font-size:9.5px;color:#3f5752;text-align:center;padding-top:3px}</style></head><body>' + hoja(a, true) +
      '<div class="pie">' + INST.n + ' · NIT ' + INST.nit + ' · ' + INST.dir + ' · ' + INST.tel + '</div><script>onload=()=>setTimeout(()=>print(),600)<\/script></body></html>');
    w.document.close();
  }

  async function ver(id, abrir) { const r = await sb.rpc('acta_ver', { p_id: id, p_abrir: !!abrir }); if (r.error) throw new Error(r.error.message); return r.data; }

  /* Recuadro para dibujar la firma con el dedo o el mouse */
  function lienzo(c) {
    const x = c.getContext('2d'); let pinta = false, ult = null, largo = 0; x.lineWidth = 3; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0b2f8a';
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (z) {} pinta = true; ult = pos(e); x.beginPath(); x.moveTo(...ult); };
    c.onpointermove = e => { if (!pinta) return; e.preventDefault(); const p = pos(e); largo += Math.hypot(p[0] - ult[0], p[1] - ult[1]); ult = p; x.lineTo(...p); x.stroke(); };
    c.onpointerup = c.onpointercancel = () => { pinta = false; };
    return { borrar: () => { x.clearRect(0, 0, c.width, c.height); largo = 0; }, leer: () => largo < 60 ? null : (window.firmaLimpiar ? window.firmaLimpiar(c, false) : c.toDataURL('image/png')) };
  }

  /* Ver / firmar un acta */
  async function abrir(id) {
    let a; try { a = await ver(id, true); } catch (e) { return T('No se abrió el acta: ' + e.message, 6000); }
    const mio = (a.firmantes || []).find(f => f.personal_id === a.yo), puedeFirmar = mio && !mio.firmado_en && a.estado === 'EN FIRMA' && !vista();
    const D = dialogo('<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><b style="flex:1;color:#0f6f5c">✍️ ' + E(a.comite) + '</b><button class="btn sec peq" data-pdf>📄 PDF</button><button class="btn sec peq" data-x>Cerrar</button></div>' +
      '<div data-hoja style="max-height:62vh;overflow:auto;border:1px solid #d7e6e1;border-radius:12px;padding:10px">' + hoja(a) + '</div>' +
      (puedeFirmar ? '<div data-zona style="margin-top:10px"><p class="muted" data-aviso style="margin:0 0 6px">⬇ Lea el acta completa (baje hasta las firmas) para poder firmar.</p>' +
        (mio.tiene_firma ? '<label style="display:flex;gap:6px;align-items:center;text-transform:none"><input type="radio" name="afM" value="g" checked> Firmar con mi firma guardada en el 360</label><label style="display:flex;gap:6px;align-items:center;text-transform:none"><input type="radio" name="afM" value="d"> Dibujar la firma aquí</label>' : '<p style="margin:4px 0">Usted no tiene firma guardada en el 360: dibújela aquí con el dedo o el mouse.</p>') +
        '<div data-cvz style="' + (mio.tiene_firma ? 'display:none' : '') + '"><canvas class="afCv" width="900" height="240"></canvas><div class="afBtns"><button class="btn sec peq" data-borrar>Borrar</button><label style="display:flex;gap:6px;align-items:center;text-transform:none;font-size:13px"><input type="checkbox" data-guardar> Guardarla también como mi firma del 360</label></div></div>' +
        '<label style="display:flex;gap:6px;align-items:center;margin-top:8px;text-transform:none"><input type="checkbox" data-conobs> Firmo con observación</label><textarea data-obs rows="3" maxlength="1500" placeholder="Escriba su observación" style="display:none;width:100%"></textarea>' +
        '<p data-msg style="color:#b42318;min-height:16px;font-size:13px;margin:6px 0"></p><button class="btn" data-firmar disabled>✍️ Leí el acta y la firmo</button></div>'
        : mio && mio.firmado_en ? '<div class="aviso ok" style="margin-top:8px">✔ Usted firmó esta acta el ' + hora(mio.firmado_en) + '.</div>' : a.estado === 'BORRADOR' ? '<div class="aviso info" style="margin-top:8px">Borrador: todavía no se ha enviado a firma. Gerencia lo revisa y lo envía.</div>' : ''));
    const q = s => D.querySelector(s);
    q('[data-x]').onclick = () => D.remove(); q('[data-pdf]').onclick = () => pdf(a);
    if (!puedeFirmar) return;
    const cont = q('[data-hoja]'), btn = q('[data-firmar]'), L = lienzo(q('canvas'));
    const leida = () => { if (cont.scrollTop + cont.clientHeight >= cont.scrollHeight - 30) { btn.disabled = false; q('[data-aviso]').textContent = '✔ Acta leída. Ya puede firmar.'; } };
    cont.addEventListener('scroll', leida); setTimeout(leida, 300);
    D.querySelectorAll('[name=afM]').forEach(r => r.onchange = () => { q('[data-cvz]').style.display = q('[name=afM]:checked').value === 'd' ? '' : 'none'; });
    q('[data-borrar]').onclick = () => L.borrar();
    q('[data-conobs]').onchange = e => { q('[data-obs]').style.display = e.target.checked ? '' : 'none'; };
    btn.onclick = async () => {
      const modo = mio.tiene_firma ? q('[name=afM]:checked').value : 'd', obs = q('[data-conobs]').checked ? q('[data-obs]').value.trim() : '';
      if (q('[data-conobs]').checked && !obs) return q('[data-msg]').textContent = 'Escriba la observación o quite la casilla.';
      let firma = null; if (modo === 'd') { firma = L.leer(); if (!firma) return q('[data-msg]').textContent = 'Firme dentro del recuadro.'; }
      btn.disabled = true; q('[data-msg]').textContent = '';
      const r = await sb.rpc('acta_firmar', { p_id: a.id, p_firma: firma, p_obs: obs || null });
      if (r.error) { btn.disabled = false; return q('[data-msg]').textContent = 'No se guardó: ' + r.error.message; }
      if (modo === 'd' && q('[data-guardar]').checked) { try { await sb.rpc('mi_firma_guardar', { p_id: a.yo, p_firma: firma }); } catch (e) {} }
      T(r.data && r.data.firmada ? '✔ Firmó. Con su firma el acta quedó FIRMADA por todos.' : '✔ Firma guardada. Faltan ' + (r.data ? r.data.faltan : '') + ' firmas.', 6000);
      D.remove(); avisos(); if (window.AF._refresco) window.AF._refresco();
    };
  }

  /* ---------- Avisos para cada integrante ---------- */
  let PEND = [];
  async function avisos() {
    if (!yo() || vista()) return;
    const r = await sb.rpc('acta_mis_pendientes'); if (r.error) return; PEND = r.data || [];
    let pill = document.getElementById('afPill');
    if (!PEND.length) { if (pill) pill.remove(); document.querySelectorAll('.afCard').forEach(x => x.remove()); return; }
    if (!pill) { pill = document.createElement('button'); pill.id = 'afPill'; pill.className = 'afPill'; document.body.appendChild(pill); pill.onclick = () => PEND.length === 1 ? abrir(PEND[0].id) : lista(); }
    pill.textContent = '✍️ ' + PEND.length + (PEND.length === 1 ? ' acta por firmar' : ' actas por firmar');
    pintarTarjetas();
  }
  function tarjeta() {
    return '<h3 style="margin:0 0 6px;color:#b7791f">✍️ Actas de comités por firmar (' + PEND.length + ')</h3><p class="muted" style="margin:0 0 6px">Ábrala, léala completa y fírmela. Su firma queda con la fecha y la hora.</p>' +
      PEND.map(p => '<div class="afRow" style="--c:#e3a21a;cursor:pointer" data-afab="' + p.id + '"><b>✍️ Acta por firmar: ' + E(p.comite) + '</b><br><small class="muted">' + E(p.titulo || '') + ' · ' + p.firmas + ' de ' + p.total + ' firmas</small></div>').join('');
  }
  function pintarTarjetas() {
    [['t-mi', '.mi-hero'], ['t-inicio', null]].forEach(([sid, ref]) => {
      const s = document.getElementById(sid); if (!s) return; let c = s.querySelector('.afCard');
      if (!c) { c = document.createElement('div'); c.className = 'card afCard'; c.style.cssText = 'border:2px solid #e3a21a;margin-bottom:12px'; const r = ref && s.querySelector(ref); if (r) r.insertAdjacentElement('afterend', c); else s.insertAdjacentElement('afterbegin', c); }
      c.innerHTML = tarjeta(); c.querySelectorAll('[data-afab]').forEach(b => b.onclick = () => abrir(+b.dataset.afab));
    });
  }
  function lista() { const D = dialogo(tarjeta() + '<div class="afBtns"><button class="btn sec" data-x>Cerrar</button></div>'); D.querySelector('[data-x]').onclick = () => D.remove(); D.querySelectorAll('[data-afab]').forEach(b => b.onclick = () => { D.remove(); abrir(+b.dataset.afab); }); }

  /* ---------- Panel de gerencia / calidad ---------- */
  async function panel(cont) {
    window.AF._refresco = () => panel(cont);
    cont.innerHTML = '<p class="muted">Cargando actas…</p>';
    const [a, f] = await Promise.all([sb.from('acta_firma').select('id,comite,numero,fecha,titulo,periodo,estado,enviado_en,firmada_en').neq('estado', 'ANULADA').order('id'), sb.from('acta_firmantes').select('id,acta_id,personal_id,nombre,firmado_en,abierta_en,observacion').order('orden')]);
    if (a.error) { cont.innerHTML = '<div class="aviso mal">No pude traer las actas: ' + E(a.error.message) + '</div>'; return; }
    const A = a.data || [], F = f.data || [], cuenta = e => A.filter(x => x.estado === e).length;
    cont.innerHTML = '<p class="muted" style="margin-top:0">Actas de los comités para firmar en el 360. Revise cada borrador (lo puede ajustar), y cuando esté bien, toque «📨 Enviar a firma»: a cada integrante le aparece en su pantalla para leerla y firmarla. Cuando firman todos, queda FIRMADA y cuenta para Comités y PAMEC.</p>' +
      '<div class="afK"><div><b>' + cuenta('BORRADOR') + '</b><small>Borradores por revisar</small></div><div><b style="color:#e3a21a">' + cuenta('EN FIRMA') + '</b><small>En firma</small></div><div><b style="color:#13a37f">' + cuenta('FIRMADA') + '</b><small>Firmadas</small></div></div>' +
      (A.length ? A.map(x => { const L = F.filter(z => z.acta_id === x.id), n = L.filter(z => z.firmado_en).length, e = EST[x.estado] || EST.BORRADOR, falta = L.filter(z => !z.firmado_en);
        return '<div class="afRow" style="--c:' + e[0] + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="flex:1">' + E(x.comite) + '</b><span class="ob-pill" style="--c:' + e[0] + ';float:none">' + e[1] + '</span></div>' +
          '<small class="muted">' + E(x.titulo || '') + ' · periodo: ' + E(x.periodo || '—') + ' · ' + fch(x.fecha) + '</small><div class="afBar"><i style="width:' + (L.length ? Math.round(n * 100 / L.length) : 0) + '%"></i></div><small><b>' + n + ' de ' + L.length + ' firmas</b>' +
          (x.estado === 'EN FIRMA' && falta.length ? ' · faltan: ' + falta.map(z => E(z.nombre.split(' ').slice(0, 2).join(' ')) + (z.abierta_en ? ' (ya la abrió)' : '')).join(', ') : x.estado === 'BORRADOR' ? ' · firman: ' + L.map(z => E(z.nombre.split(' ')[0])).join(', ') : '') + '</small>' +
          (L.some(z => z.observacion) ? '<br><small>💬 Con observación: ' + L.filter(z => z.observacion).map(z => E(z.nombre.split(' ')[0])).join(', ') + '</small>' : '') +
          '<div class="afBtns"><button class="btn sec peq" data-afver="' + x.id + '">👁 Ver acta</button>' + (x.estado === 'BORRADOR' && !vista() ? '<button class="btn sec peq" data-afed="' + x.id + '">✏️ Ajustar</button><button class="btn peq" data-afenv="' + x.id + '">📨 Enviar a firma</button>' : '') +
          (x.estado === 'EN FIRMA' && falta.length ? '<button class="btn sec peq" data-afrec="' + x.id + '">📲 Recordar a quien falta</button>' : '') + '<button class="btn sec peq" data-afpdf="' + x.id + '">📄 PDF</button></div></div>'; }).join('') : '<div class="aviso info">No hay actas para firma.</div>');
    cont.querySelectorAll('[data-afver]').forEach(b => b.onclick = () => abrir(+b.dataset.afver));
    cont.querySelectorAll('[data-afpdf]').forEach(b => b.onclick = async () => { try { pdf(await ver(+b.dataset.afpdf)); } catch (e) { T(e.message); } });
    cont.querySelectorAll('[data-afed]').forEach(b => b.onclick = () => editar(+b.dataset.afed));
    cont.querySelectorAll('[data-afrec]').forEach(b => b.onclick = () => recordar(+b.dataset.afrec));
    cont.querySelectorAll('[data-afenv]').forEach(b => b.onclick = async () => {
      if (b.dataset.seg !== '1') { b.dataset.seg = '1'; b.textContent = '¿Seguro? Toque otra vez para enviar'; setTimeout(() => { b.dataset.seg = ''; b.textContent = '📨 Enviar a firma'; }, 5000); return; }
      b.disabled = true; const r = await sb.rpc('acta_enviar', { p_id: +b.dataset.afenv }); if (r.error) { b.disabled = false; return T('No se envió: ' + r.error.message, 6000); }
      T('📨 Enviada a firma: ' + r.data.firmantes + ' integrantes la verán en su pantalla.', 6000); panel(cont);
    });
  }

  /* Recordatorio: arma el mensaje de WhatsApp listo; lo envía gerencia */
  async function recordar(id) {
    let a; try { a = await ver(id); } catch (e) { return T(e.message); }
    const falta = (a.firmantes || []).filter(f => !f.firmado_en);
    const txt = n => 'Hola ' + n.split(' ')[0].toLowerCase().replace(/^./, c => c.toUpperCase()) + ', tiene pendiente leer y firmar en el 360 el acta del ' + a.comite + '. Entre al 360 y toque «✍️ Acta por firmar». Gracias.';
    const D = dialogo('<h3 style="margin:0 0 6px;color:#0f6f5c">📲 Recordar · ' + E(a.comite) + '</h3><p class="muted">Toque cada nombre: se abre WhatsApp con el mensaje escrito y usted lo envía.</p>' +
      falta.map(f => { const cel = String(f.celular || '').replace(/\D/g, ''), num = cel.length === 10 ? '57' + cel : cel; return '<div class="afRow" style="--c:#e3a21a"><b>' + E(f.nombre) + '</b> ' + (f.acceso ? '' : '<small style="color:#b42318">· no tiene usuario del 360 todavía</small>') + '<div class="afBtns">' + (num ? '<a class="btn peq" target="_blank" rel="noopener" href="https://wa.me/' + num + '?text=' + encodeURIComponent(txt(f.nombre)) + '">WhatsApp</a>' : '<small class="muted">Sin celular en su perfil</small>') + '</div></div>'; }).join('') +
      '<div class="afBtns"><button class="btn sec" data-x>Cerrar</button></div>');
    D.querySelector('[data-x]').onclick = () => D.remove();
  }

  /* Ajustar el borrador antes de enviarlo */
  async function editar(id) {
    let a; try { a = await ver(id); } catch (e) { return T(e.message); }
    const c = a.contenido || {}, P = await sb.from('personal').select('id,nombre,rol').eq('activo', true).order('nombre');
    const sel = new Set((a.firmantes || []).map(f => f.personal_id));
    const D = dialogo('<h3 style="margin:0 0 6px;color:#0f6f5c">✏️ Ajustar borrador · ' + E(a.comite) + '</h3>' +
      '<label>Número del acta</label><input data-k="numero" value="' + E(a.numero || '') + '">' +
      '<label>Objetivo</label><textarea data-k="objetivo" rows="2">' + E(c.objetivo || '') + '</textarea>' +
      (c.tipo === 'INSTRUCCION' ? '<label>Contenido (## título de cada sección; cada renglón que empiece con - es un punto)</label><textarea data-k="secc" rows="18">' + E((c.secciones || []).map(x => '## ' + x.titulo + (x.texto ? '\n' + x.texto : '') + (x.items || []).map(y => '\n- ' + y).join('')).join('\n\n')) + '</textarea>' : '') +
      '<label' + (c.tipo === 'INSTRUCCION' ? ' style="display:none"' : '') + '>Datos del 360 que se revisan (uno por renglón)</label><textarea data-k="datos" rows="7">' + E((c.datos || []).join('\n')) + '</textarea>' +
      '<label>Seguimiento a compromisos anteriores (uno por renglón)</label><textarea data-k="seguimiento" rows="3">' + E((c.seguimiento || []).join('\n')) + '</textarea>' +
      '<label>Compromisos propuestos (uno por renglón: qué · responsable · AAAA-MM-DD)</label><textarea data-k="comp" rows="5">' + E((c.compromisos || []).map(x => [x.que, x.responsable, x.fecha].join(' · ')).join('\n')) + '</textarea>' +
      '<label>Quiénes firman</label><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px">' + (P.data || []).map(p => '<label style="display:flex;gap:6px;align-items:center;text-transform:none;font-size:13px"><input type="checkbox" data-pf="' + p.id + '" data-n="' + E(p.nombre) + '"' + (sel.has(p.id) ? ' checked' : '') + '> ' + E(p.nombre) + ' <small class="muted">' + E(p.rol) + '</small></label>').join('') + '</div>' +
      '<p data-msg style="color:#b42318;min-height:16px;font-size:13px"></p><div class="afBtns"><button class="btn" data-g>Guardar cambios</button><button class="btn sec" data-x>Cancelar</button></div>');
    const q = s => D.querySelector(s), v = k => q('[data-k="' + k + '"]').value, renglones = k => v(k).split('\n').map(s => s.trim()).filter(Boolean);
    q('[data-x]').onclick = () => D.remove();
    q('[data-g]').onclick = async () => {
      const comp = renglones('comp').map(z => { const p = z.split('·').map(w => w.trim()), f = (p[2] || '').match(/\d{4}-\d{2}-\d{2}/); return { que: p[0], responsable: p[1] || '', fecha: f ? f[0] : null }; });
      const nc = Object.assign({}, c, { objetivo: v('objetivo'), datos: renglones('datos'), seguimiento: renglones('seguimiento'), compromisos: comp });
      if (c.tipo === 'INSTRUCCION') { nc.secciones = v('secc').split(/\n(?=## )/).map(b => { const L = b.split('\n'), t = L.shift().replace(/^##\s*/, '').trim(), it = L.filter(x => /^\s*-\s/.test(x)).map(x => x.replace(/^\s*-\s*/, '').trim()), tx = L.filter(x => x.trim() && !/^\s*-\s/.test(x)).join('\n'); return { titulo: t, texto: tx, items: it }; }).filter(x => x.titulo); }
      if (c.tipo !== 'INSTRUCCION') nc.resumen = 'Sesión de puesta al día del ' + a.comite + ' (' + (a.periodo || '') + '), por lectura y firma en el 360. Compromisos aprobados: ' + comp.map(x => x.que + ' (' + x.responsable + ', ' + (x.fecha || 'sin fecha') + ')').join('; ') + '.';
      q('[data-g]').disabled = true;
      const r = await sb.from('acta_firma').update({ numero: v('numero'), titulo: c.tipo === 'INSTRUCCION' ? a.titulo : 'Acta N.º ' + v('numero') + ' · Sesión de puesta al día', contenido: nc, editado: new Date().toISOString() }).eq('id', id).eq('estado', 'BORRADOR');
      if (r.error) { q('[data-g]').disabled = false; return q('[data-msg]').textContent = 'No se guardó: ' + r.error.message; }
      const marc = [...D.querySelectorAll('[data-pf]:checked')].map(x => ({ id: +x.dataset.pf, n: x.dataset.n })), ids = new Set(marc.map(x => x.id));
      const quitar = (a.firmantes || []).filter(f => !ids.has(f.personal_id)).map(f => f.id), poner = marc.filter(x => !sel.has(x.id));
      if (quitar.length) await sb.from('acta_firmantes').delete().in('id', quitar).is('firmado_en', null);
      if (poner.length) await sb.from('acta_firmantes').insert(poner.map((x, i) => ({ acta_id: id, personal_id: x.id, nombre: x.n, rol_comite: 'Integrante', orden: 50 + i })));
      T('✔ Borrador ajustado'); D.remove(); if (window.AF._refresco) window.AF._refresco();
    };
  }

  /* Ventana con el panel (desde Mi espacio de gerencia) */
  function panelVentana() { const D = dialogo('<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><h3 style="margin:0;flex:1;color:#0f6f5c">✍️ Actas de comités para firma</h3><button class="btn sec peq" data-x>Cerrar</button></div><div data-p></div>'); D.querySelector('[data-x]').onclick = () => D.remove(); panel(D.querySelector('[data-p]')); }
  async function tarjetaGer() {
    if (!ger() || vista()) return; const s = document.getElementById('t-mi'); if (!s) return;
    const r = await sb.from('acta_firma').select('estado').neq('estado', 'ANULADA'); if (r.error || !(r.data || []).length) return;
    const n = e => r.data.filter(x => x.estado === e).length; let c = document.getElementById('afGer');
    if (!c) { c = document.createElement('div'); c.id = 'afGer'; c.className = 'card'; c.style.marginBottom = '12px'; const h = s.querySelector('.mi-hero'); if (h) h.insertAdjacentElement('afterend', c); else s.prepend(c); }
    c.innerHTML = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1;color:var(--v)">✍️ Actas de comités</h3><button class="btn peq" id="afGerB">Abrir</button></div><p class="muted" style="margin:4px 0 0">' + n('BORRADOR') + ' borradores por revisar · ' + n('EN FIRMA') + ' en firma · ' + n('FIRMADA') + ' firmadas</p>';
    c.querySelector('#afGerB').onclick = panelVentana;
  }

  /* v330 · «📂 Mis actas»: cada integrante consulta (solo lectura) las actas de los comités donde aparece, firmadas o en firma */
  const MIS = { n: null, t: 0 };
  async function misActas() {
    const r = await sb.rpc('acta_mis_actas'); if (r.error) return T('No se pudieron traer sus actas: ' + r.error.message, 6000);
    const L = r.data || []; MIS.n = L.length; MIS.t = Date.now();
    const D = dialogo('<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><h3 style="margin:0;flex:1;color:#0f6f5c">📂 Mis actas de comités</h3><button class="btn sec peq" data-x>Cerrar</button></div>' +
      '<p class="muted" style="margin:0 0 6px">Actas de los comités donde usted es integrante. Ábralas para consultarlas cuando quiera; aquí no se pueden modificar.</p>' +
      (L.length ? L.map(a => { const c = (EST[a.estado] || ['#9aaba7', a.estado]);
        return '<div class="afRow" style="--c:' + c[0] + '"><div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>' + E(a.comite) + '</b><br><small class="muted">' + E(a.titulo || ('Acta N.º ' + (a.numero || ''))) + ' · ' + fch(a.fecha) + '</small><br>' +
          '<span class="afPl" style="--c:' + c[0] + ';display:inline-block;margin-top:4px">' + E(c[1]) + '</span> <small class="muted">' + a.firmas + ' de ' + a.total + ' firmas</small><br>' +
          (a.mi_firma ? '<small style="color:#0f6f5c;font-weight:700">✓ Firmada por usted el ' + hora(a.mi_firma) + '</small>' : a.estado === 'EN FIRMA' ? '<small style="color:#b7791f;font-weight:700">✍️ Falta su firma</small>' : '') + '</div>' +
          '<button class="btn sec peq" data-afmv="' + a.id + '">' + (!a.mi_firma && a.estado === 'EN FIRMA' ? '✍️ Abrir y firmar' : '👁 Ver acta') + '</button></div></div>'; }).join('')
        : '<p class="muted">Todavía no tiene actas de comités a su nombre.</p>'));
    D.querySelector('[data-x]').onclick = () => D.remove();
    D.querySelectorAll('[data-afmv]').forEach(b => b.onclick = () => { D.remove(); abrir(+b.dataset.afmv); });
  }
  async function botonMisActas() {
    if (!yo() || vista()) return;
    if (MIS.n === null || Date.now() - MIS.t > 300000) { MIS.t = Date.now(); const r = await sb.rpc('acta_mis_actas'); if (r.error) return; MIS.n = (r.data || []).length; }
    [['t-mi', '.mi-hero'], ['t-cuadros', '.cz-hero'], ['t-inicio', null]].forEach(([sid, ref]) => {
      const s = document.getElementById(sid); if (!s || s.classList.contains('oculto')) return; let b = s.querySelector('.afMis');
      if (!MIS.n) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'card afMis'; b.style.cssText = 'display:flex;gap:10px;align-items:center;width:100%;text-align:left;cursor:pointer;margin:0 0 12px;border:1px solid #cfe0db;font:inherit';
        const r = ref && s.querySelector(ref); if (r) r.insertAdjacentElement('afterend', b); else s.prepend(b); b.onclick = misActas; }
      b.innerHTML = '<span style="font-size:28px">📂</span><span style="flex:1"><b style="color:#0f6f5c;font-size:16px">Mis actas</b><br><small class="muted">Consulte las ' + MIS.n + ' acta' + (MIS.n === 1 ? '' : 's') + ' de los comités donde usted es integrante</small></span><span class="btn sec peq">Abrir</span>';
    });
  }
  setInterval(() => { botonMisActas().catch(() => {}); }, 3000);

  window.AF = { abrir, panel, panelVentana, avisos, pdf, misActas, _refresco: null };

  /* Engancha Mi espacio e Inicio, y revisa al entrar y cada 5 minutos */
  const enganchar = (nom, fn) => { const o = window[nom]; if (typeof o === 'function' && !o.__af) { const w = async function () { const r = await o.apply(this, arguments); try { fn(); } catch (e) {} return r; }; w.__af = 1; window[nom] = w; } };
  let arr = false;
  const espera = setInterval(() => {
    enganchar('cargarMi', () => { avisos(); tarjetaGer(); }); enganchar('cargarInicio', avisos);
    if (!arr && yo()) { arr = true; setTimeout(() => { avisos(); tarjetaGer(); }, 1500); setInterval(avisos, 300000); }
    if (arr && window.cargarMi && window.cargarMi.__af) clearInterval(espera);
  }, 800);
})();
