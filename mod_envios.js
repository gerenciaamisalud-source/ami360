/* AMI SALUD 360 Nube · PAPELES PARA IMPRIMIR (v132 · 15 dic 2026)
   El profesional firma y manda a recepción la historia, la fórmula y las órdenes; llega como mensaje al canal «Recepción».
   La historia no viaja en el mensaje: recepción solo puede abrir lo que le enviaron, por 3 días, y queda registrado quién imprimió.
   Base: hc_envios, rpc hc_enviar y hc_envio_abrir. */
(function () {
  const N = Object.assign({ formula: ['💊', 'Fórmula'], ordenes: ['🧾', 'Órdenes'], incapacidad: ['📄', 'Incapacidad'] }, window.hgNombre || {}, { hc: ['🖨', 'Historia clínica'] }), REC = /^(ATENCION|RECEPCION|ADMINISTRATIVO|ADMINISTRATIVO_TTP|GERENCIA)$/;
  const hora = t => new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }), corto = n => String(n || '').split(' ')[0], cap = n => { const x = corto(n).toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
  const rol = () => { const v = window.czVista && window.czVista(); return String((v ? v.rol : typeof YO !== 'undefined' && YO && YO.rol) || ''); };
  const ult = (v, t) => (v.impresos || []).filter(x => x.tipo === t).slice(-1)[0], falta = v => v.tipos.filter(t => !ult(v, t)).length;
  window.envRecibe = () => REC.test(rol());
  window.envFalta = 0;
  async function leer(ids) { let q = sb.from('hc_envios').select('*'); q = ids ? q.in('id', ids) : q.gte('creado', new Date(Date.now() - 3 * 864e5).toISOString()).order('creado', { ascending: false }).limit(100); const { data, error } = await q; if (error) throw error; return data || []; }
  window.envContar = async () => { try { window.envFalta = (await leer()).filter(falta).length; } catch (e) {} return window.envFalta; };
  window.envLeer = leer;
  /* Botones de impresión de un envío (para el mensaje y para el cuadro) */
  window.envBotones = v => '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px">' + v.tipos.map(t => { const u = ult(v, t); return window.envRecibe() ? '<button class="btn' + (u ? ' sec' : '') + ' peq" data-envp="' + v.id + '" data-t="' + t + '">' + N[t][0] + ' ' + (u ? 'Reimprimir ' + N[t][1].toLowerCase() : 'Imprimir ' + N[t][1].toLowerCase()) + '</button>' : '<span style="background:#e6f4ef;color:#0f6f5c;border-radius:20px;padding:3px 10px;font-weight:700;font-size:12.5px">' + N[t][0] + ' ' + N[t][1] + '</span>'; }).join('') + '</div>' +
    '<div style="font-size:12px;margin-top:5px;color:' + (falta(v) ? '#c46200' : '#0f6f5c') + '">' + v.tipos.map(t => { const u = ult(v, t); return u ? '✅ ' + N[t][1] + ': ' + hora(u.en) + ', ' + esc(cap(u.por)) : '⏳ ' + N[t][1] + ' sin imprimir'; }).join(' · ') + '</div>' + (window.feBoton ? window.feBoton(v) : '');
  window.envEnlazar = (caja, listo) => { if (window.feEnlazar) window.feEnlazar(caja, listo); caja.querySelectorAll('[data-envp]').forEach(b => b.onclick = async () => { b.disabled = true; const ok = await window.hcImprimirEnvio(+b.dataset.envp, b.dataset.t); b.disabled = false; if (ok) { await window.envContar(); listo && listo(); } }); };
  /* Ventana del profesional */
  window.envMandar = function (h, recien) {
    const c = h.contenido || {}, T = Object.keys(N).filter(t => t !== 'aptitud' || /laboral/i.test(h.especialidad || '')), hay = Object.fromEntries(T.map(t => [t, !!(window.hcHayDoc && window.hcHayDoc[t](c))])), ya = {}, D = document.createElement('div');
    D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:95;display:grid;place-items:center;padding:14px';
    return new Promise(fin => {
      const cerrar = () => { D.remove(); fin(Object.keys(ya).length > 0); };
      const mandar = async (L, b) => { if (h.demo) { L.forEach(t => ya[t] = 1); toast('Ejemplo: no se envía de verdad. Con un paciente real le llega a recepción.', 5000); return pinta(); } D.querySelectorAll('button').forEach(x => x.disabled = true); b.textContent = 'Enviando…';
        const n = D.querySelector('[data-n]').value, { error } = await sb.rpc('hc_enviar', { p_historia: h.id, p_tipos: L, p_nota: n }).then(x => x, e => ({ error: e })); if (error) { pinta(n); D.querySelector('[data-m]').innerHTML = '<div class="aviso mal" style="margin-top:8px">No se envió: ' + esc(error.message) + '</div>'; return; } L.forEach(t => ya[t] = 1); toast('📨 ' + L.map(t => N[t][1]).join(' y ') + ': enviado a recepción'); pinta(); };
      const pinta = nota => { const P = T.filter(t => t !== 'hc' && hay[t] && !ya[t]);
        D.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Enviar a recepción" style="max-width:520px;width:100%;margin:0;max-height:94vh;overflow:auto"><h3 style="margin:0 0 4px;color:var(--v)">📨 Enviar a recepción para imprimir</h3><p class="muted" style="margin:0 0 10px">' + (recien ? '✍️ Historia firmada. ' : '') + 'Mande solo lo que necesita <b>' + esc(h.paciente || 'el paciente') + '</b>, uno por uno.</p>' +
          T.map(t => '<div style="display:flex;gap:10px;align-items:center;padding:8px 11px;margin:6px 0;border:1.5px solid ' + (ya[t] ? '#0f6f5c' : '#dcece6') + ';border-radius:12px;background:' + (ya[t] ? '#eefaf5' : '#fff') + (hay[t] ? '' : ';opacity:.5') + '"><span style="flex:1;font-size:15.5px;color:#1d3a33">' + N[t][0] + ' <b>' + N[t][1] + '</b>' + (t === 'hc' && hay[t] && !ya[t] ? '<br><span class="muted" style="font-size:12px">Solo si el paciente la pide</span>' : '') + '</span>' + (!hay[t] ? '<span class="muted" style="font-size:13px">No se hizo</span>' : ya[t] ? '<b style="color:#0f6f5c">✅ Enviado</b>' : '<button class="btn' + (t === 'hc' ? ' sec' : '') + ' peq" data-u="' + t + '">📨 Enviar</button>') + '</div>').join('') +
          '<input data-n maxlength="300" placeholder="Nota para recepción (opcional)" style="width:100%;box-sizing:border-box;margin-top:6px"><div data-m></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' + (P.length > 1 ? '<button class="btn" data-todo style="background:#e0620c">📨 Enviar ' + esc(P.map(t => N[t][1].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1').replace(/ e (?!i)/, ' y ')) + '</button>' : '') + '<button class="btn sec" data-x>' + (Object.keys(ya).length ? 'Listo' : recien ? 'Ahora no' : 'Cerrar') + '</button></div></div>';
        if (nota) D.querySelector('[data-n]').value = nota; D.querySelector('[data-x]').onclick = cerrar; D.querySelectorAll('[data-u]').forEach(b => b.onclick = () => mandar([b.dataset.u], b)); const a = D.querySelector('[data-todo]'); if (a) a.onclick = () => mandar(P, a); };
      pinta(); document.body.appendChild(D); });
  };
  /* Estado en la historia firmada */
  window.envEstado = async function (caja, id) { if (!caja || !id) return; const { data } = await sb.from('hc_envios').select('*').eq('historia_id', id).order('creado', { ascending: false }).limit(8); if (caja.isConnected) caja.innerHTML = (data || []).map(v => '<div style="margin-top:8px;font-size:13px">📨 Enviado a recepción a las ' + hora(v.creado) + ' · ' + v.tipos.map(t => { const u = ult(v, t); return N[t][1] + (u ? ' ✅ ' + esc(cap(u.por)) + ' ' + hora(u.en) : ' ⏳'); }).join(' · ') + '</div>').join(''); };
  /* Cuadro de recepción */
  window.envVista = async function () {
    const s = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    s.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🖨️</div><div><h2>Papeles para imprimir y facturar</h2><p>Imprima lo que mandó el médico y toque «Facturar»: la factura ya sale armada</p></div><button class="cz-salir" id="evV">⬅ Mis cuadros</button></div><div id="evB"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('evV').onclick = () => irA('cuadros');
    const pinta = async () => { let L; try { L = await leer(); } catch (e) { if ($('evB')) $('evB').innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc(e.message) + '</div>'; return; } const b = $('evB'); if (!b) return; window.envFalta = L.filter(falta).length; L.sort((x, y) => (falta(y) ? 1 : 0) - (falta(x) ? 1 : 0));
      b.innerHTML = L.length ? L.map(v => '<div class="card" style="border-left:6px solid ' + (falta(v) ? '#e0620c' : '#0f6f5c') + ';padding:14px 16px"><b style="font-size:16.5px">' + esc(v.paciente || '') + '</b><br><span class="muted">C.C. ' + esc(v.documento) + ' · ' + esc(v.especialidad || '') + ' · lo mandó ' + esc(v.de_nombre || '') + ' el ' + new Date(v.creado).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + ' a las ' + hora(v.creado) + '</span>' + (v.nota ? '<div style="margin-top:5px">📝 ' + esc(v.nota) + '</div>' : '') + window.envBotones(v) + '</div>').join('') : '<div class="card"><p class="muted" style="margin:0">No hay papeles por imprimir. Cuando un especialista mande algo, aparece aquí y suena el aviso.</p></div>'; window.envEnlazar(b, pinta); };
    window.envRefrescar = () => { if ($('evB')) pinta(); }; pinta();
  };
})();
