/* AMI SALUD 360 Nube · RECEPCIONES TÉCNICAS POR FIRMAR DE LA REGENTE (v363 · 29 dic 2026; v365: contenido y unidad mínima en el acta; v371: soportes 📎 en el acta)
   Orden de gerencia: toda recepción técnica de Compras Tatamá sale firmada por la regente de farmacia.
   - Al confirmar el ingreso a 013, la base deja el acta «PENDIENTE FIRMA REGENTE» (no frena el ingreso ni la remisión).
   - A la regente le sale en Mi espacio / Inicio «✍️ Recepciones técnicas por firmar»: ve el acta SIN PRECIOS
     (productos, presentación, cantidades, lotes, vencimientos, INVIMA, novedades, quién revisó), escribe una observación
     si quiere y firma con su firma guardada en el 360 o dibujándola. Queda FIRMADA con fecha y hora y gerencia recibe el aviso.
   - window.RTF.acta(o) arma la misma acta para imprimir desde Compras Tatamá (con «Pendiente de firma» si falta).
   Base: rpc tatama_rt_mias, tatama_rt_firmar (verifican que firme solo la regente asignada). Aquí no hay datos ni firmas. */
(function () {
  if (window.RTF) return;
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const vista = () => !!window.CZ_VISTA;
  const fe = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const hora = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const n0 = v => (Number(v) || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const EST = { ACEPTADO: '✅ Aceptado', CUARENTENA: '🟡 Cuarentena', RECHAZADO: '⛔ Devuelto' };
  /* «10 Frasco(s) × 1 und.» */
  const cant = l => n0(l.recibidas) + ' ' + E(l.presentacion || 'Caja') + '(s)' + (Number(l.und_min_caja) ? ' de ' + n0(l.und_min_caja) + ' ' + E(l.unidad_min || 'und.') + ' = ' + n0(Number(l.recibidas) * Number(l.und_min_caja)) + ' ' + E(l.unidad_min || 'und.') : '') + ' · se vende × ' + n0(l.und_caja || 1);

  const CSS = '.rtD{position:fixed;inset:0;background:#05221ccc;z-index:95;display:flex;align-items:flex-start;justify-content:center;padding:12px;overflow:auto}.rtD>.card{max-width:980px;width:100%;margin:0}' +
    '.rtH{color:#18322c;font-size:13.5px;line-height:1.4}.rtH h2{font-size:15px;color:#0f6f5c;margin:12px 0 4px;border-bottom:1px solid #cfe0db}.rtH table{border-collapse:collapse;width:100%}.rtH td,.rtH th{border:1px solid #c9d8d3;padding:4px 5px;font-size:12px;text-align:left;vertical-align:top;text-transform:none}.rtH th{background:#eef6f3;color:#0f6f5c}' +
    '.rtF{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px}.rtF>div{border:1px solid #cfe0db;border-radius:10px;padding:6px 10px;text-align:center;font-size:12px;min-width:220px}.rtF .im{height:72px;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid #333;margin-bottom:4px}.rtF img{max-height:70px;max-width:100%}.rtF .pend{color:#b7791f;font-weight:700}' +
    '.rtCv{width:100%;max-width:560px;height:150px;border:2px dashed #9cc3b8;border-radius:10px;background:#fff;touch-action:none;display:block}.rtRow{border:1px solid #d7e6e1;border-left:6px solid #e3a21a;border-radius:12px;padding:10px 12px;margin:8px 0;background:#fff;cursor:pointer}.rtRow.ok{border-left-color:#13a37f}';
  document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');

  const CK = [['emp_primario', 'Empaque primario'], ['emp_secundario', 'Empaque secundario'], ['rotulado', 'Rotulado'], ['coincide_factura', 'Coincide con factura'], ['vida_util', 'Vida útil'], ['invima_vigente', 'INVIMA vigente'], ['aspecto', 'Aspecto'], ['certificado', 'Certificado de análisis']];
  const norma = l => { const c = l.checklist || {}, nc = CK.filter(k => c[k[0]] === 'NC'), n = CK.filter(k => c[k[0]]).length; return E(l.almacenamiento || '—') + (l.temp_llegada != null ? ' · ' + E(l.temp_llegada) + ' °C' + (l.cadena_frio_ok ? ' (cadena de frío verificada)' : '') : '') + '<br><small>' + (n ? CK.map(k => k[1] + ': ' + (c[k[0]] || '—')).join(' · ') : 'sin lista de chequeo') + '</small>' + (nc.length ? '<br><b style="color:#b42318">No conforme: ' + nc.map(k => k[1]).join(', ') + '</b>' : '') + (l.control_especial ? '<br><b>Control especial</b> ' + E(Object.values(l.ce_datos || {}).filter(Boolean).join(' · ')) : '') + (l.dm_esteril ? '<br>DM: ' + E(l.dm_esteril) + (l.dm_fecha_ester ? ' · esterilizado ' + fe(l.dm_fecha_ester) : '') : ''); };
  /* El acta (sin precios). Sirve en pantalla y para imprimir. */
  function acta(o, links) {
    const L = o.lineas || [], fir = o.firma_estado === 'FIRMADA', SP = o.soportes || [];
    return '<div class="rtH"><p><b>Acta de recepción técnica ' + E(o.nro) + '</b> · Compras Tatamá (bodega 013)<br><b>Proveedor:</b> ' + E(o.proveedor) + (o.nit ? ' · NIT ' + E(o.nit) : '') + '<br><b>Factura:</b> ' + E(o.factura) + (o.fecha ? ' del ' + fe(o.fecha) : '') +
      '<br><b>Ingresó a 013:</b> ' + (o.recibido_en ? hora(o.recibido_en) : 'todavía en borrador') + (o.recibido_por ? ' · ' + E(o.recibido_por) : '') + '<br><b>Revisó contra lo físico:</b> ' + E(o.reviso || '—') + (o.llegada_en ? '<br><b>Llegada:</b> ' + hora(o.llegada_en) : '') + (o.transportador ? ' · <b>Transportador:</b> ' + E(o.transportador) : '') + (o.temp_vehiculo != null ? ' · <b>Temp. vehículo:</b> ' + E(o.temp_vehiculo) + ' °C' : '') + (o.recibio ? '<br><b>Recibió:</b> ' + E(o.recibio) : '') + '</p><p style="font-size:11px">Recepción técnica según Res. 1403 de 2007, Dec. 780 de 2016, Res. 3100 de 2019' + ((o.lineas || []).some(l => l.riesgo && l.riesgo !== 'No aplica') ? ', Dec. 4725 de 2005' : '') + ((o.lineas || []).some(l => l.control_especial) ? ', Res. 1478 de 2006' : '') + '. C = conforme, NC = no conforme, N/A = no aplica.</p>' +
      '<h2>Productos recibidos (' + L.length + ')</h2><table><tr><th>#</th><th>Producto</th><th>Línea</th><th>CUM · IUM · ATC · riesgo</th><th>INVIMA (vence registro)</th><th>Lote</th><th>Vence</th><th>Presentación · cantidad que llegó</th><th>Norma (almacenamiento · chequeo)</th><th>Estado / novedad</th></tr>' +
      L.map(l => '<tr><td>' + E(l.n) + '</td><td>' + (l.principio ? '<b>' + E([[l.principio, l.concentracion].filter(Boolean).join(' '), l.marca].filter(Boolean).join(' · ')) + '</b><br><small>' + E(l.descripcion) + '</small>' : E(l.descripcion)) + (l.laboratorio ? '<br><small>' + E(l.laboratorio) + '</small>' : '') + '</td><td>' + E(l.linea) + '</td><td>' + E(l.cum || '—') + '<br><small>IUM ' + E(l.ium || 'No registra') + ' · ATC ' + E(l.atc || '—') + ' · riesgo ' + E(l.riesgo || 'No aplica') + '</small></td><td>' + E(l.invima) + (l.invima_vence || l.invima_estado ? '<br><small' + ((/venc|cancel/i.test(l.invima_estado || '') || (l.invima_vence && l.invima_vence < new Date().toISOString().slice(0, 10))) ? ' style="color:#b42318;font-weight:700"' : '') + '>' + (l.invima_vence ? 'vence ' + fe(l.invima_vence) : '') + (l.invima_estado ? ' · ' + E(l.invima_estado) : '') + '</small>' : '') + '</td><td>' + E(l.lote) + '</td><td>' + fe(l.vence) + '</td><td>' + cant(l) + '</td><td>' + norma(l) + '</td><td>' + (EST[l.estado] || E(l.estado)) + (l.novedad ? ': ' + E(l.novedad) : '') + '</td></tr>').join('') + '</table>' +
      (o.observaciones ? '<p><b>Observaciones de la recepción:</b> ' + E(o.observaciones) + '</p>' : '') +
      (SP.length ? '<h2>Soportes (' + SP.length + ')</h2><ul style="margin:2px 0 2px 18px;padding:0">' + SP.map(x => { const ln = x.linea_id ? L.find(l => l.id === x.linea_id) : null; return '<li>' + (links && links[x.path] ? '<a href="' + E(links[x.path]) + '" target="_blank">' + E(x.nombre) + '</a>' : '<a href="#" data-sopr="' + E(x.path) + '">' + E(x.nombre) + '</a>') + (ln ? ' <small>(producto ' + E(ln.n) + ')</small>' : '') + '</li>'; }).join('') + '</ul>' : '') +
      '<h2>Firma de la regente de farmacia</h2><div class="rtF"><div><div class="im">' + (fir && o.firma_regente ? '<img alt="Firma" src="' + E(o.firma_regente) + '">' : '') + '</div><b>' + E(o.regente_nombre || 'Regente de farmacia') + '</b><br>' + E(o.firma_cargo || 'Regente de farmacia') + '<br>' +
      (fir ? 'Firmó el ' + hora(o.firmado_en) + (o.firma_obs ? '<br><b>Observación:</b> ' + E(o.firma_obs) : '') : '<span class="pend">Pendiente de firma</span>') + '</div></div></div>';
  }
  async function imprimir(o) {
    const w = window.open('', '_blank'); if (!w) return T('Permita las ventanas emergentes para imprimir.');
    let links = {}; try { if (!o.soportes && o.id) { const r = await sb.rpc('tatama_soportes_ver', { p_compra: o.id }); o = Object.assign({}, o, { soportes: r.data || [] }); }
      const P = (o.soportes || []).map(x => x.path); if (P.length) { const r2 = await sb.storage.from('farmacia_soportes').createSignedUrls(P, 3600); (r2.data || []).forEach(x => { if (x.signedUrl) links[x.path] = x.signedUrl; }); } } catch (z) {}
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Acta de recepción ' + E(o.nro) + '</title><style>body{font-family:system-ui,Arial;margin:22px;color:#18322c}h1{color:#0f6f5c;font-size:19px;margin:0 0 2px}' + CSS + '</style></head><body><h1>AMI SALUD I.P.S. S.A.S. · Acta de recepción técnica</h1><p style="font-size:12px;margin:0 0 8px">NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas · USO INSTITUCIONAL</p>' + acta(o, links) + (Object.keys(links).length ? '<p style="font-size:10px;color:#777">Los enlaces de los soportes valen 1 hora.</p>' : '') + '<script>window.onload=()=>print()<\/script></body></html>');
    w.document.close();
  }

  function dialogo(html) {
    const v = document.getElementById('rtDlg'); if (v) v.remove();
    const D = document.createElement('div'); D.id = 'rtDlg'; D.className = 'rtD'; D.innerHTML = '<div class="card" role="dialog" aria-modal="true">' + html + '</div>'; document.body.appendChild(D);
    D.addEventListener('click', e => { if (e.target === D) D.remove(); }); return D;
  }
  function lienzo(c) {
    const x = c.getContext('2d'); let pinta = false, ult = null, largo = 0;
    const ajusta = () => { const r = c.getBoundingClientRect(); if (!r.width) return; c.width = Math.round(r.width * 2); c.height = Math.round(r.height * 2); x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#0b2f8a'; largo = 0; };
    setTimeout(ajusta, 30);
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (z) {} pinta = true; ult = pos(e); x.beginPath(); x.moveTo(...ult); };
    c.onpointermove = e => { if (!pinta) return; e.preventDefault(); const p = pos(e); largo += Math.hypot(p[0] - ult[0], p[1] - ult[1]); ult = p; x.lineTo(...p); x.stroke(); };
    c.onpointerup = c.onpointercancel = () => { pinta = false; };
    return { ajusta, borrar: () => { x.clearRect(0, 0, c.width, c.height); largo = 0; }, leer: () => largo < 60 ? null : (window.firmaLimpiar ? window.firmaLimpiar(c, false) : c.toDataURL('image/png')) };
  }

  let M = { actas: [], tiene_firma: false, yo: null };
  const pend = () => M.actas.filter(a => a.firma_estado === 'PENDIENTE FIRMA REGENTE');

  function abrir(id) {
    const o = M.actas.find(a => a.id === id); if (!o) return;
    const puede = o.firma_estado === 'PENDIENTE FIRMA REGENTE' && !vista();
    const D = dialogo('<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;color:#0f6f5c;flex:1">✍️ Recepción técnica ' + E(o.nro) + '</h3><button class="btn sec peq" data-pr>🖨 Imprimir</button><button class="btn sec peq" data-x>Cerrar</button></div>' +
      '<div style="max-height:52vh;overflow:auto;border:1px solid #d7e6e1;border-radius:10px;padding:8px;margin-top:8px">' + acta(o) + '</div>' +
      (puede ? '<div style="margin-top:10px">' +
        (M.tiene_firma ? '<label style="display:flex;gap:6px;align-items:center;text-transform:none"><input type="radio" name="rtM" value="g" checked> Firmar con mi firma guardada en el 360</label><label style="display:flex;gap:6px;align-items:center;text-transform:none"><input type="radio" name="rtM" value="d"> Dibujar la firma aquí</label>' : '<p style="margin:4px 0">Usted no tiene firma guardada en el 360: dibújela aquí con el dedo o el mouse.</p>') +
        '<div data-cvz style="' + (M.tiene_firma ? 'display:none' : '') + '"><canvas class="rtCv"></canvas><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px"><button class="btn sec peq" data-borrar>Borrar</button><label style="display:flex;gap:6px;align-items:center;text-transform:none;font-size:13px"><input type="checkbox" data-guardar checked> Guardarla también como mi firma del 360</label></div></div>' +
        /* v399 · corrección por línea: queda registrada y le llega a gerencia; con correcciones abiertas el ingreso espera a gerencia */
        '<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700">✏️ ¿Algo no cuadra? Registrar una corrección</summary><div style="display:grid;gap:6px;margin-top:6px">' +
        '<select data-cl>' + (o.lineas || []).map(l => '<option value="' + E(l.id) + '">' + E(l.n) + '. ' + E(l.marca || l.descripcion || l.codigo) + ' · lote ' + E(l.lote || '-') + '</option>').join('') + '</select>' +
        '<select data-cc><option>Cantidad</option><option>Lote</option><option>Vencimiento</option><option>Estado</option><option>Otro</option></select>' +
        '<input data-cv maxlength="120" placeholder="Valor correcto (ej.: 28 cajas, lote S21394, 30/10/2031)"><input data-cn maxlength="500" placeholder="Qué pasó (opcional)">' +
        '<button type="button" class="btn sec" data-cok>Registrar corrección (le llega a gerencia)</button><small data-cmsg style="color:#0f6f5c"></small></div></details>' +
        (!o.recibido_en ? '<p style="font-size:12.5px;margin:6px 0;color:#34506b">Al firmar, el ingreso a Tatamá 013 se confirma solo (queda en el kardex con su nombre). Si registró correcciones, el ingreso espera a que gerencia las revise.</p>' : '') +
        '<label style="margin-top:8px">Observación (opcional)</label><input data-obs maxlength="1500" placeholder="Ej.: llegó una caja golpeada, lotes verificados, etc.">' +
        '<p data-msg style="color:#b42318;min-height:16px;font-size:13px;margin:6px 0"></p><button class="btn" data-firmar style="background:#0f6f5c">✍️ Revisé el acta y la firmo como regente</button></div>'
        : '<div class="aviso ok" style="margin-top:8px">✔ Firmada el ' + hora(o.firmado_en) + '.</div>'));
    const q = s => D.querySelector(s);
    q('[data-x]').onclick = () => D.remove(); q('[data-pr]').onclick = () => imprimir(o);
    D.querySelectorAll('[data-sopr]').forEach(a => a.onclick = async ev => { ev.preventDefault(); const r = await sb.storage.from('farmacia_soportes').createSignedUrl(a.dataset.sopr, 600); if (r.error) return T(r.error.message); window.open(r.data.signedUrl, '_blank'); });
    if (!puede) return;
    const L = lienzo(q('canvas'));
    D.querySelectorAll('[name=rtM]').forEach(r => r.onchange = () => { const d = q('[name=rtM]:checked').value === 'd'; q('[data-cvz]').style.display = d ? '' : 'none'; if (d) setTimeout(L.ajusta, 20); });
    q('[data-borrar]').onclick = () => L.borrar();
    const cok = q('[data-cok]'); if (cok) cok.onclick = async () => { const v = q('[data-cv]').value.trim(), n = q('[data-cn]').value.trim(); if (!v && !n) return q('[data-cmsg]').textContent = 'Escriba el valor correcto o qué pasó.'; cok.disabled = true;
      const r = await sb.rpc('tatama_rt_correccion', { p_compra: o.id, p_linea: +q('[data-cl]').value, p_campo: q('[data-cc]').value, p_valor: v || null, p_nota: n || null }); cok.disabled = false;
      q('[data-cmsg]').textContent = r.error ? 'No se guardó: ' + r.error.message : '✔ Corrección registrada; gerencia ya tiene el aviso.'; if (!r.error) { q('[data-cv]').value = ''; q('[data-cn]').value = ''; } };
    q('[data-firmar]').onclick = async () => {
      const modo = M.tiene_firma ? q('[name=rtM]:checked').value : 'd'; let firma = null;
      if (modo === 'd') { firma = L.leer(); if (!firma) return q('[data-msg]').textContent = 'Firme dentro del recuadro.'; }
      const b = q('[data-firmar]'); b.disabled = true; q('[data-msg]').textContent = '';
      const r = await sb.rpc('tatama_rt_firmar', { p_id: o.id, p_firma: firma, p_obs: q('[data-obs]').value.trim() || null });
      if (r.error) { b.disabled = false; return q('[data-msg]').textContent = 'No se guardó: ' + r.error.message; }
      if (modo === 'd' && q('[data-guardar]').checked && M.yo) { try { await sb.rpc('mi_firma_guardar', { p_id: M.yo, p_firma: firma }); } catch (e) {} }
      T('✔ Acta ' + o.nro + ' FIRMADA. Gerencia ya recibió el aviso.' + (r.data && r.data.ingreso ? ' Ingreso a Tatamá: ' + r.data.ingreso + '.' : ''), 8000); D.remove(); avisos();
    };
  }

  function tarjeta() {
    const P = pend(), F = M.actas.filter(a => a.firma_estado === 'FIRMADA').slice(0, 5);
    return '<h3 style="margin:0 0 6px;color:#b7791f">✍️ Recepciones técnicas por firmar (' + P.length + ')</h3><p class="muted" style="margin:0 0 6px">Como regente de farmacia, revise cada acta de recepción (productos, lotes, vencimientos, INVIMA y novedades) y fírmela. Queda con fecha y hora.</p>' +
      P.map(a => '<div class="rtRow" data-rtab="' + a.id + '"><b>✍️ ' + E(a.nro) + ' · ' + E(a.proveedor) + ' ' + E(a.factura) + '</b><br><small class="muted">' + (a.lineas || []).length + ' productos · ingresó ' + hora(a.recibido_en) + ' · revisó ' + E(a.reviso || '—') + '</small></div>').join('') +
      (F.length ? '<details style="margin-top:6px"><summary class="muted" style="cursor:pointer">Firmadas recientes (' + F.length + ')</summary>' + F.map(a => '<div class="rtRow ok" data-rtab="' + a.id + '"><b>✔ ' + E(a.nro) + ' · ' + E(a.proveedor) + ' ' + E(a.factura) + '</b><br><small class="muted">Firmada ' + hora(a.firmado_en) + '</small></div>').join('') + '</details>' : '');
  }
  function pintar() {
    [['t-mi', '.mi-hero'], ['t-inicio', null]].forEach(([sid, ref]) => {
      const s = document.getElementById(sid); if (!s) return; let c = s.querySelector('.rtCard');
      if (!pend().length) { if (c) c.remove(); return; }
      if (!c) { c = document.createElement('div'); c.className = 'card rtCard'; c.style.cssText = 'border:2px solid #e3a21a;margin-bottom:12px'; const r = ref && s.querySelector(ref); if (r) r.insertAdjacentElement('afterend', c); else s.insertAdjacentElement('afterbegin', c); }
      c.innerHTML = tarjeta(); c.querySelectorAll('[data-rtab]').forEach(b => b.onclick = () => abrir(+b.dataset.rtab));
    });
  }
  async function avisos() {
    if (!yo() || vista() || !window.sb) return;
    const r = await sb.rpc('tatama_rt_mias'); if (r.error || !r.data || Array.isArray(r.data)) return;
    M = { actas: r.data.actas || [], tiene_firma: !!r.data.tiene_firma, yo: r.data.yo }; pintar();
  }

  window.RTF = { acta, imprimir, avisos, cant };

  const enganchar = (nom, fn) => { const o = window[nom]; if (typeof o === 'function' && !o.__rtf) { const w = async function () { const r = await o.apply(this, arguments); try { fn(); } catch (e) {} return r; }; w.__rtf = 1; Object.keys(o).forEach(k => { if (k !== '__rtf') try { w[k] = o[k]; } catch (e) {} }); window[nom] = w; } };
  let arr = false;
  const espera = setInterval(() => {
    enganchar('cargarMi', avisos); enganchar('cargarInicio', avisos);
    if (!arr && yo()) { arr = true; setTimeout(avisos, 2000); setInterval(avisos, 300000); }
    if (arr && window.cargarMi && window.cargarMi.__rtf) clearInterval(espera);
  }, 800);
})();
