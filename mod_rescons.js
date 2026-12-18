/* AMI SALUD 360 Nube · RESULTADOS LABORATORIO PARA ATENCIÓN AL USUARIO (v127 · 15 dic 2026)
   Todo PDF que la bacterióloga marca «Procesado» queda aquí. Se busca por cédula o nombre y se imprime
   cuando el paciente no pudo descargarlo. Solo lectura: no se puede cambiar ni anular desde esta pantalla.
   v127: también los de remisión que llegan después, lo que todavía falta, y el mismo cuadro en Pacientes, Laboratorio,
   «Laboratorios que facturé» y la historia clínica (resBoton, resBloque).
   Base: tabla lab_pdf, lab_flujo, lab_pdf_descargas y bucket privado «resultados» (enlace que vence en 5 minutos). */
(function () {
  const fe = f => String(f || '').slice(0, 10).split('-').reverse().join('/');
  window.resConteo = async () => { const r = await sb.from('lab_pdf').select('id', { count: 'exact', head: true }).gte('creado', hoyISO() + 'T05:00:00Z').eq('anulado', false).then(x => x, () => ({})); return (r && r.count || 0) + ' de hoy'; };
  async function traer(q) {
    let s = sb.from('lab_pdf').select('id,documento,paciente,examen,fecha,celular,subido_por,creado,avisado_en').eq('anulado', false).order('fecha', { ascending: false }).order('id', { ascending: false }).limit(100);
    const doc = q.replace(/[.\s]/g, ''), lim = q.replace(/[%,()*_]/g, ' ').trim();
    if (!q) s = s.gte('creado', new Date(Date.now() - 7 * 864e5).toISOString()); else if (/^\d+$/.test(doc)) s = s.eq('documento', doc); else s = s.ilike('paciente', '%' + lim.replace(/\s+/g, '%') + '%');
    const { data, error } = await s; if (error) throw error; const L = data || [];
    if (L.length) { const d = await sb.from('lab_pdf_descargas').select('pdf_id').in('pdf_id', L.map(x => x.id)).then(x => x, () => ({})); const n = {}; (d.data || []).forEach(x => n[x.pdf_id] = 1); L.forEach(x => x.desc = n[x.id]); }
    return L;
  }
  /* Lo que todavía no está: comandas sin procesar y exámenes de remisión que no han llegado */
  async function faltan(q) {
    const doc = q.replace(/[.\s]/g, ''), lim = q.replace(/[%,()*_]/g, ' ').trim(); if (!lim) return [];
    let s = sb.from('lab_flujo').select('fecha,documento,paciente,procesado_en,muestra_en,pendientes').gte('fecha', '2026-12-14').not('enviado_en', 'is', null).or('procesado_en.is.null,pendientes.not.is.null').order('fecha', { ascending: false }).limit(50);
    s = /^\d+$/.test(doc) ? s.eq('documento', doc) : s.ilike('paciente', '%' + lim.replace(/\s+/g, '%') + '%');
    const r = await s.then(x => x, () => ({})); return r.data || [];
  }
  const pintaFaltan = F => !F.length ? '' : '<div class="aviso nar" style="margin-top:10px"><b>⏳ Todavía falta</b>' + F.map(f => '<div style="margin-top:4px">' + esc(f.paciente || '') + ' · ' + fe(f.fecha) + ': ' + (f.procesado_en ? esc(f.pendientes) + ' <b>(no ha llegado)</b>' : f.muestra_en ? 'en proceso en el laboratorio' : 'falta tomar la muestra') + '</div>').join('') + '</div>';
  const fila = x => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid #eef3f1"><div style="flex:1;min-width:230px"><b>' + esc(x.paciente || '') + '</b><br><span class="muted" style="font-size:13px">C.C. ' + esc(x.documento || '') + ' · ' + fe(x.fecha) + ' · ' + (/laboratorio de remisi/i.test(x.examen || '') ? '<b style="color:#a14d00">📦 Remisión</b> · ' : '') + esc(x.examen || '') + '<br>' + (x.desc ? '✅ Ya lo descargó' : '⏳ No lo ha descargado') + (x.avisado_en ? ' · avisado por WhatsApp' : ' · sin aviso') + (x.subido_por ? ' · procesó ' + esc(x.subido_por) : '') + '</span></div><button class="btn" data-rcp="' + x.id + '">🖨 Imprimir</button><button class="btn sec" data-rcv="' + x.id + '">👁 Ver</button></div>';
  const enlaza = box => { box.querySelectorAll('[data-rcp]').forEach(b => b.onclick = () => abrir(+b.dataset.rcp, true, b)); box.querySelectorAll('[data-rcv]').forEach(b => b.onclick = () => abrir(+b.dataset.rcv, false, b)); };
  /* Resultados de un solo paciente dentro de cualquier pantalla */
  window.resBloque = async function (box, doc, vacio) {
    if (!box) return 0; doc = String(doc || '').replace(/[.\s]/g, ''); if (!doc) return 0; box.innerHTML = '<p class="muted" style="margin:0">Buscando resultados…</p>';
    let L, F; try { [L, F] = await Promise.all([traer(doc), faltan(doc)]); } catch (e) { box.innerHTML = '<div class="aviso mal">No se pudo buscar: ' + esc(e.message || e) + '</div>'; return 0; }
    box.innerHTML = (L.length ? L.map(fila).join('') : (F.length || vacio === '' ? '' : '<p class="muted" style="margin:0">' + esc(vacio || 'No hay resultados publicados en la app para este paciente.') + '</p>')) + pintaFaltan(F); enlaza(box); return L.length;
  };
  window.resBoton = (doc, nom) => doc ? '<button class="btn sec peq" data-respac="' + esc(doc) + '" data-nom="' + esc(nom || '') + '">📄 Resultados</button>' : '';
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-respac]'); if (!b) return;
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#0f2f2899;z-index:80;display:flex;align-items:center;justify-content:center;padding:14px';
    d.innerHTML = '<div class="card" role="dialog" aria-modal="true" style="max-width:720px;width:100%;max-height:86vh;overflow:auto;margin:0"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3 style="margin:0;color:var(--v)">📄 Resultados · ' + esc(b.dataset.nom || b.dataset.respac) + '</h3><button class="btn sec peq" data-x="1">✖ Cerrar</button></div><div data-c="1" style="margin-top:10px"></div></div>';
    const fin = () => { d.remove(); document.removeEventListener('keydown', tec); }, tec = e => { if (e.key === 'Escape') fin(); }; document.addEventListener('keydown', tec);
    d.onclick = e => { if (e.target === d || e.target.dataset.x) fin(); }; document.body.appendChild(d); window.resBloque(d.querySelector('[data-c]'), b.dataset.respac); });
  /* v152 · resultados reservados (VIH): recepción los imprime uno por uno, dice quién lo recibe y queda el registro */
  const reservados = q => sb.rpc('lab_reservado_lista', { p_q: q }).then(x => x.error ? [] : x.data || [], () => []);
  const pintaRv = L => !L.length ? '' : '<div class="card" style="border-left:6px solid #6a3fb0"><h3 style="margin:0 0 4px;color:#6a3fb0">🔐 Resultados reservados (' + L.length + ')</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Solo se entregan al propio paciente, en privado y en sobre cerrado. No se mandan por WhatsApp. Cada impresión queda registrada.</p>' + L.map(x => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid #eef3f1"><div style="flex:1;min-width:230px"><b>' + esc(x.paciente || '') + '</b><br><span class="muted" style="font-size:13px">C.C. ' + esc(x.documento || '') + ' · ' + fe(x.fecha) + ' · Examen reservado<br>' + (x.veces ? '🖨 Impreso ' + x.veces + (x.veces === 1 ? ' vez' : ' veces') + ' · ' + esc(x.ultimo_por || '') : '⏳ No se ha impreso') + '</span></div><button class="btn" style="background:#6a3fb0" data-rrv="' + x.id + '" data-n="' + esc(x.paciente || '') + '">🔐 Imprimir</button></div>').join('') + '</div>';
  function entregar(id, nom, listo) {
    const D = document.createElement('div'); D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:95;display:grid;place-items:center;padding:14px';
    D.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Imprimir resultado reservado" style="max-width:480px;width:100%;margin:0"><h3 style="margin:0 0 6px;color:#6a3fb0">🔐 Imprimir resultado reservado</h3><p style="margin:0 0 8px"><b>' + esc(nom) + '</b></p><p class="muted" style="margin:0 0 10px">Entréguelo en sobre cerrado, sin leerlo en voz alta ni comentarlo. Si el paciente tiene dudas, páselo con el médico o la bacterióloga.</p><label style="display:flex;gap:8px;align-items:center;text-transform:none;font-size:15px"><input type="checkbox" data-ok style="width:20px;height:20px;margin:0;flex:none">El paciente está aquí y ya le revisé la cédula</label><div style="display:flex;gap:8px;margin-top:14px"><button class="btn" data-s disabled>🖨 Imprimir</button><button class="btn sec" data-x>Cancelar</button></div></div>';
    document.body.appendChild(D); const s = D.querySelector('[data-s]'), k = D.querySelector('[data-ok]'); k.onchange = () => s.disabled = !k.checked; k.focus(); D.querySelector('[data-x]').onclick = () => D.remove();
    s.onclick = async () => { const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.'); s.disabled = true;
      try { const { data, error } = await sb.rpc('lab_reservado_abrir', { p_id: id, p_recibe: 'El propio paciente, con cédula revisada' }); if (error) throw error; w.location = URL.createObjectURL(await window.labReservadoPdf(data)); setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 1500); D.remove(); if (listo) listo(); }
      catch (e) { w.close(); s.disabled = false; toast('No se pudo imprimir: ' + (e.message || e), 7000); } };
  }
  const enlazaRv = (box, listo) => box.querySelectorAll('[data-rrv]').forEach(b => b.onclick = () => entregar(+b.dataset.rrv, b.dataset.n, listo));
  async function abrir(id, imprimir, b) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    b.disabled = true; try {
      const { data: r, error } = await sb.from('lab_pdf').select('ruta').eq('id', id).single(); if (error) throw error;
      const { data: u, error: e2 } = await sb.storage.from('resultados').createSignedUrl(r.ruta, 300); if (e2) throw e2;
      if (!imprimir) { w.location = u.signedUrl; return; }
      const f = await fetch(u.signedUrl); if (!f.ok) throw new Error('no se pudo descargar'); const url = URL.createObjectURL(new Blob([await f.arrayBuffer()], { type: 'application/pdf' }));
      w.location = url; setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 1500);
    } catch (e) { w.close(); toast('No se pudo abrir el resultado: ' + (e.message || e), 6000); } finally { b.disabled = false; }
  }
  /* v206 · la bacterióloga mira el PDF completo, tal como le llega al paciente, y lo aprueba antes de publicarlo */
  window.pdfAprobar = (blob, f) => new Promise(fin => {
    const u = URL.createObjectURL(blob), D = document.createElement('div'); D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9100;display:grid;place-items:center;padding:8px';
    D.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Aprobar resultado" style="max-width:900px;width:100%;margin:0;height:95vh;display:flex;flex-direction:column"><h3 style="margin:0 0 4px;color:var(--v)">🔎 Revise antes de publicar: así le llega al paciente</h3><p style="margin:0 0 8px">Debe ser de <b>' + esc(f.paciente || '') + '</b>, cédula <b>' + esc(f.documento || '') + '</b>.</p><iframe title="Resultado" src="' + u + '" style="flex:1;width:100%;border:2px solid #cfe0da;border-radius:10px"></iframe><label style="display:flex;gap:10px;align-items:center;margin:10px 0 8px;font-weight:700;text-transform:none;letter-spacing:0;font-size:15px;color:#14322b"><input type="checkbox" data-ok style="width:21px;height:21px;margin:0;flex:none">Revisé el nombre, la cédula y los resultados: son de este paciente</label><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-s disabled>✅ Aprobar y publicar</button><button class="btn sec" data-x>✏️ No, volver a corregir</button></div></div>';
    document.body.appendChild(D); const q = s => D.querySelector(s), ya = v => { D.remove(); URL.revokeObjectURL(u); fin(v); }; q('[data-ok]').onchange = x => { q('[data-s]').disabled = !x.target.checked; }; q('[data-s]').onclick = () => ya(true); q('[data-x]').onclick = () => ya(false);
  });
  window.resConsulta = async function () {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">📄</div><div><h2>Resultados laboratorio</h2><p>Busque al paciente e imprímale sus exámenes</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card"><label for="rcQ">Cédula o nombre del paciente</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="rcQ" style="flex:1;min-width:220px;font-size:18px" placeholder="Ej.: 24383642"><button class="btn" id="rcB">🔎 Buscar</button></div><p class="muted" style="margin:8px 0 0;font-size:13px">Antes de entregar, pida el documento. Si lo reclama otra persona, pida la autorización del paciente y copia de la cédula.</p></div><div id="rcBox"></div>';
    $('czVolver').onclick = () => irA('cuadros'); let tk = 0;
    const ir = async () => { const t = ++tk, q = $('rcQ').value.trim(), box = $('rcBox'); box.innerHTML = '<div class="card"><p class="muted" style="margin:0">Buscando…</p></div>';
      let L, F, K; try { [L, F, K] = await Promise.all([traer(q), faltan(q), reservados(q)]); } catch (e) { if (t === tk) box.innerHTML = '<div class="aviso mal">No se pudo buscar: ' + esc(e.message || e) + '</div>'; return; } if (t !== tk || !$('rcBox')) return;
      box.innerHTML = pintaRv(K) + '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">' + (q ? L.length + ' resultado' + (L.length === 1 ? '' : 's') : 'Procesados en los últimos 7 días (' + L.length + ')') + '</h3>' + (L.length ? L.map(fila).join('') : '<p class="muted" style="margin:0">' + (q ? 'No hay resultados procesados para «' + esc(q) + '». ' + (F.length || K.length ? '' : 'Revise la cédula o pregunte en el laboratorio si ya están listos.') : 'Todavía no hay resultados procesados.') + '</p>') + '</div>' + pintaFaltan(F);
      enlaza(box); enlazaRv(box, ir); };
    $('rcB').onclick = ir; $('rcQ').onkeydown = e => { if (e.key === 'Enter') ir(); }; $('rcQ').focus(); ir();
  };
})();
