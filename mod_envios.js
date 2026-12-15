/* AMI SALUD 360 Nube · PAPELES PARA IMPRIMIR (v132 · 15 dic 2026)
   El profesional firma y manda a recepción la historia, la fórmula y las órdenes; llega como mensaje al canal «Recepción».
   La historia no viaja en el mensaje: recepción solo puede abrir lo que le enviaron, por 3 días, y queda registrado quién imprimió.
   Base: hc_envios, rpc hc_enviar y hc_envio_abrir. */
(function () {
  const N = { hc: ['🖨', 'Historia clínica'], formula: ['💊', 'Fórmula'], ordenes: ['🧾', 'Órdenes'] }, REC = /^(ATENCION|RECEPCION|ADMINISTRATIVO|ADMINISTRATIVO_TTP|GERENCIA)$/;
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
    '<div style="font-size:12px;margin-top:5px;color:' + (falta(v) ? '#c46200' : '#0f6f5c') + '">' + v.tipos.map(t => { const u = ult(v, t); return u ? '✅ ' + N[t][1] + ': ' + hora(u.en) + ', ' + esc(cap(u.por)) : '⏳ ' + N[t][1] + ' sin imprimir'; }).join(' · ') + '</div>';
  window.envEnlazar = (caja, listo) => caja.querySelectorAll('[data-envp]').forEach(b => b.onclick = async () => { b.disabled = true; const ok = await window.hcImprimirEnvio(+b.dataset.envp, b.dataset.t); b.disabled = false; if (ok) { await window.envContar(); listo && listo(); } });
  /* Ventana del profesional */
  window.envMandar = function (h, recien) {
    const c = h.contenido || {}, hay = { hc: true, formula: (c.formula || []).some(x => x.medicamento), ordenes: (c.ordenes || []).some(x => x.descripcion) }, D = document.createElement('div');
    D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:95;display:grid;place-items:center;padding:14px';
    D.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Enviar a recepción" style="max-width:480px;width:100%;margin:0"><h3 style="margin:0 0 4px;color:var(--v)">📨 Enviar a recepción para imprimir</h3><p class="muted" style="margin:0 0 10px">' + (recien ? '✍️ Historia firmada. ' : '') + 'A las compañeras les llega el aviso y le entregan los papeles a <b>' + esc(h.paciente || 'el paciente') + '</b>.</p>' +
      Object.keys(N).map(t => '<label style="display:flex;gap:10px;align-items:center;padding:9px 11px;margin:5px 0;border:1.5px solid #dcece6;border-radius:12px;text-transform:none;font-size:15px;color:#1d3a33;' + (hay[t] ? 'cursor:pointer' : 'opacity:.5') + '"><input type="checkbox" value="' + t + '"' + (hay[t] ? ' checked' : ' disabled') + ' style="width:20px;height:20px;flex:none;margin:0">' + N[t][0] + ' ' + N[t][1] + (hay[t] ? '' : ' <span class="muted" style="margin-left:auto;font-size:12.5px">no se hizo</span>') + '</label>').join('') +
      '<input data-n maxlength="300" placeholder="Nota para recepción (opcional)" style="width:100%;box-sizing:border-box;margin-top:6px"><div data-m></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-g>📨 Enviar a recepción</button><button class="btn sec" data-x>' + (recien ? 'Ahora no' : 'Cerrar') + '</button></div></div>';
    document.body.appendChild(D); const q = s => D.querySelector(s); q('[data-x]').onclick = () => D.remove();
    return new Promise(fin => { q('[data-x]').onclick = () => { D.remove(); fin(false); };
      q('[data-g]').onclick = async () => { const t = [...D.querySelectorAll('input[type=checkbox]:checked')].map(x => x.value); if (!t.length) return q('[data-m]').innerHTML = '<div class="aviso mal" style="margin-top:8px">Marque al menos un documento.</div>';
        if (h.demo) { toast('Es un ejemplo: no se envía nada. Con un paciente real le llega a recepción.', 6000); D.remove(); return fin(false); }
        q('[data-g]').disabled = true; const { error } = await sb.rpc('hc_enviar', { p_historia: h.id, p_tipos: t, p_nota: q('[data-n]').value }).then(x => x, e => ({ error: e }));
        if (error) { q('[data-g]').disabled = false; return q('[data-m]').innerHTML = '<div class="aviso mal" style="margin-top:8px">No se envió: ' + esc(error.message) + '</div>'; }
        toast('📨 Enviado a recepción'); D.remove(); fin(true); }; });
  };
  /* Estado en la historia firmada */
  window.envEstado = async function (caja, id) { if (!caja || !id) return; const { data } = await sb.from('hc_envios').select('*').eq('historia_id', id).order('creado', { ascending: false }).limit(3); if (caja.isConnected) caja.innerHTML = (data || []).map(v => '<div style="margin-top:8px;font-size:13px">📨 Enviado a recepción a las ' + hora(v.creado) + ' · ' + v.tipos.map(t => { const u = ult(v, t); return N[t][1] + (u ? ' ✅ ' + esc(cap(u.por)) + ' ' + hora(u.en) : ' ⏳'); }).join(' · ') + '</div>').join(''); };
  /* Cuadro de recepción */
  window.envVista = async function () {
    const s = $('t-cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    s.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🖨️</div><div><h2>Papeles para imprimir</h2><p>Lo que mandan los especialistas para entregarle al paciente</p></div><button class="cz-salir" id="evV">⬅ Mis cuadros</button></div><div id="evB"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('evV').onclick = () => irA('cuadros');
    const pinta = async () => { let L; try { L = await leer(); } catch (e) { if ($('evB')) $('evB').innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc(e.message) + '</div>'; return; } const b = $('evB'); if (!b) return; window.envFalta = L.filter(falta).length; L.sort((x, y) => (falta(y) ? 1 : 0) - (falta(x) ? 1 : 0));
      b.innerHTML = L.length ? L.map(v => '<div class="card" style="border-left:6px solid ' + (falta(v) ? '#e0620c' : '#0f6f5c') + ';padding:14px 16px"><b style="font-size:16.5px">' + esc(v.paciente || '') + '</b><br><span class="muted">C.C. ' + esc(v.documento) + ' · ' + esc(v.especialidad || '') + ' · lo mandó ' + esc(v.de_nombre || '') + ' el ' + new Date(v.creado).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + ' a las ' + hora(v.creado) + '</span>' + (v.nota ? '<div style="margin-top:5px">📝 ' + esc(v.nota) + '</div>' : '') + window.envBotones(v) + '</div>').join('') : '<div class="card"><p class="muted" style="margin:0">No hay papeles por imprimir. Cuando un especialista mande algo, aparece aquí y suena el aviso.</p></div>'; window.envEnlazar(b, pinta); };
    window.envRefrescar = () => { if ($('evB')) pinta(); }; pinta();
  };
})();
