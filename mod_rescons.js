/* AMI SALUD 360 Nube · RESULTADOS LABORATORIO PARA ATENCIÓN AL USUARIO (v125 · 15 dic 2026)
   Todo PDF que la bacterióloga marca «Procesado» queda aquí. Se busca por cédula o nombre y se imprime
   cuando el paciente no pudo descargarlo. Solo lectura: no se puede cambiar ni anular desde esta pantalla.
   Base: tabla lab_pdf, lab_pdf_descargas y bucket privado «resultados» (enlace que vence en 5 minutos). */
(function () {
  const fe = f => String(f || '').slice(0, 10).split('-').reverse().join('/');
  window.resConteo = async () => { const r = await sb.from('lab_pdf').select('id', { count: 'exact', head: true }).eq('fecha', hoyISO()).eq('anulado', false).then(x => x, () => ({})); return (r && r.count || 0) + ' de hoy'; };
  async function traer(q) {
    let s = sb.from('lab_pdf').select('id,documento,paciente,examen,fecha,celular,subido_por,creado,avisado_en').eq('anulado', false).order('fecha', { ascending: false }).order('id', { ascending: false }).limit(100);
    const doc = q.replace(/[.\s]/g, ''), lim = q.replace(/[%,()*_]/g, ' ').trim();
    if (!q) s = s.gte('fecha', new Date(Date.now() - 5 * 3600e3 - 7 * 864e5).toISOString().slice(0, 10)); else if (/^\d+$/.test(doc)) s = s.eq('documento', doc); else s = s.ilike('paciente', '%' + lim.replace(/\s+/g, '%') + '%');
    const { data, error } = await s; if (error) throw error; const L = data || [];
    if (L.length) { const d = await sb.from('lab_pdf_descargas').select('pdf_id').in('pdf_id', L.map(x => x.id)).then(x => x, () => ({})); const n = {}; (d.data || []).forEach(x => n[x.pdf_id] = 1); L.forEach(x => x.desc = n[x.id]); }
    return L;
  }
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
  window.resConsulta = async function () {
    const sec = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">📄</div><div><h2>Resultados laboratorio</h2><p>Busque al paciente e imprímale sus exámenes</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card"><label for="rcQ">Cédula o nombre del paciente</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="rcQ" style="flex:1;min-width:220px;font-size:18px" placeholder="Ej.: 24383642"><button class="btn" id="rcB">🔎 Buscar</button></div><p class="muted" style="margin:8px 0 0;font-size:13px">Antes de entregar, pida el documento. Si lo reclama otra persona, pida la autorización del paciente y copia de la cédula.</p></div><div id="rcBox"></div>';
    $('czVolver').onclick = () => irA('cuadros'); let tk = 0;
    const ir = async () => { const t = ++tk, q = $('rcQ').value.trim(), box = $('rcBox'); box.innerHTML = '<div class="card"><p class="muted" style="margin:0">Buscando…</p></div>';
      let L; try { L = await traer(q); } catch (e) { if (t === tk) box.innerHTML = '<div class="aviso mal">No se pudo buscar: ' + esc(e.message || e) + '</div>'; return; } if (t !== tk || !$('rcBox')) return;
      box.innerHTML = '<div class="card"><h3 style="margin:0 0 8px;color:var(--v)">' + (q ? L.length + ' resultado' + (L.length === 1 ? '' : 's') : 'Procesados en los últimos 7 días (' + L.length + ')') + '</h3>' + (L.length ? L.map(x => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid #eef3f1"><div style="flex:1;min-width:230px"><b>' + esc(x.paciente || '') + '</b><br><span class="muted" style="font-size:13px">C.C. ' + esc(x.documento || '') + ' · ' + fe(x.fecha) + ' · ' + esc(x.examen || '') + '<br>' + (x.desc ? '✅ Ya lo descargó' : '⏳ No lo ha descargado') + (x.avisado_en ? ' · avisado por WhatsApp' : ' · sin aviso') + (x.subido_por ? ' · procesó ' + esc(x.subido_por) : '') + '</span></div><button class="btn" data-rcp="' + x.id + '">🖨 Imprimir</button><button class="btn sec" data-rcv="' + x.id + '">👁 Ver</button></div>').join('') : '<p class="muted" style="margin:0">' + (q ? 'No hay resultados procesados para «' + esc(q) + '». Revise la cédula o pregunte en el laboratorio si ya están listos.' : 'Todavía no hay resultados procesados.') + '</p>') + '</div>';
      box.querySelectorAll('[data-rcp]').forEach(b => b.onclick = () => abrir(+b.dataset.rcp, true, b)); box.querySelectorAll('[data-rcv]').forEach(b => b.onclick = () => abrir(+b.dataset.rcv, false, b)); };
    $('rcB').onclick = ir; $('rcQ').onkeydown = e => { if (e.key === 'Enter') ir(); }; $('rcQ').focus(); ir();
  };
})();
