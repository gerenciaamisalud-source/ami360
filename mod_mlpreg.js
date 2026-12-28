/* AMI SALUD 360 Nube · PREGUNTAS DE MERCADO LIBRE (v337, 28 dic 2026)
   - Gerencia: tarjeta «🛍️ Preguntas de Mercado Libre» en Mi espacio.
   - Cada 10 minutos (6 a. m. a 9 p. m.) la función ml-preguntas trae las preguntas sin responder y la IA deja un borrador
     (firma «Droguería AMI SALUD»; sin consejo médico ni dosis; avisa si requiere fórmula; sin teléfonos ni WhatsApp;
     no promete lo que no hay en stock; no toca precios ni publicaciones).
   - Modo REVISIÓN (arranque): gerencia ve la pregunta y el borrador y da ✅ Enviar, ✏️ Editar o ❌ Descartar.
   - Interruptor AUTOMÁTICO: cuando gerencia lo activa, se envían solas las que no tienen alerta; las de reclamos,
     pedidos, contacto o dudas siempre esperan a gerencia.
   Base: ml_preguntas, ml_preg_config, ml_conexion (RLS); ml_preg_lista, ml_preg_editar, ml_preg_descartar, ml_preg_automatico. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }) : '';
  const aviso = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const fn = async body => { const { data, error } = await sb.functions.invoke('ml-preguntas', { body }); if (error && !data) throw new Error(error.message || 'Sin respuesta'); if (!data || data.ok === false) throw new Error((data && data.error) || 'Sin respuesta'); return data; };
  const EST = { BORRADOR: ['📝 Borrador listo', '#0f6f5c', '#e0f5ec'], REVISAR: ['⚠️ Revisar antes de enviar', '#9a4b00', '#fff1e0'], ERROR: ['❗ No se pudo enviar', '#b3261e', '#fde7e6'], ENVIANDO: ['⏳ Enviando', '#2d3277', '#eceefe'], ENVIADA: ['✅ Enviada', '#0f6f5c', '#e0f5ec'], RESPONDIDA_EN_ML: ['💬 Respondida en ML', '#555', '#eee'], DESCARTADA: ['❌ Descartada', '#777', '#f1f1f1'] };
  let D = null, ver = 'pend';

  function css() {
    if (document.getElementById('mlqCss')) return;
    const s = document.createElement('style'); s.id = 'mlqCss';
    s.textContent = '#mlqGer .mlq-top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}' +
      '#mlqGer .mlq-sw{display:flex;align-items:center;gap:8px;background:#f6f8fb;border:1px solid #dfe5ee;border-radius:999px;padding:6px 12px;cursor:pointer;font-weight:700}' +
      '#mlqGer .mlq-sw input{width:18px;height:18px}' +
      '#mlqGer .mlq-q{border:1px solid #e3ebe8;border-left:6px solid #0f6f5c;border-radius:12px;padding:10px 12px;margin-top:10px;background:#fff}' +
      '#mlqGer .mlq-q.r{border-left-color:#e0620c}#mlqGer .mlq-q.e{border-left-color:#b3261e}' +
      '#mlqGer .mlq-est{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}' +
      '#mlqGer .mlq-p{font-size:15.5px;margin:6px 0;background:#f7f7fb;border-radius:10px;padding:8px 10px}' +
      '#mlqGer textarea{width:100%;min-height:78px;font:inherit;font-size:14.5px;border-radius:10px;border:1px solid #cfd8d4;padding:8px}' +
      '#mlqGer textarea[readonly]{background:#f3f9f7;border-color:#e3ebe8}' +
      '#mlqGer .mlq-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}' +
      '#mlqGer .mlq-al{color:#9a4b00;font-size:13px;margin:4px 0}';
    document.head.appendChild(s);
  }

  async function cargar() { D = await rpc('ml_preg_lista', { p_todas: ver === 'todas' }); }

  function pinta(card) {
    const L = (D.preguntas || []), P = L.filter(p => ['BORRADOR', 'REVISAR', 'ERROR', 'ENVIANDO'].includes(p.estado)), H = L.filter(p => !P.includes(p));
    const fila = p => {
      const e = EST[p.estado] || [p.estado, '#555', '#eee'], abierta = ['BORRADOR', 'REVISAR', 'ERROR'].includes(p.estado);
      return '<div class="mlq-q' + (p.estado === 'REVISAR' ? ' r' : p.estado === 'ERROR' ? ' e' : '') + '" data-id="' + p.id + '">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span><span class="mlq-est" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span> <small class="muted">' + fh(p.fecha_pregunta) + '</small></span>' +
        (p.item_link ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + E(p.item_link) + '">🛍️ Ver publicación</a>' : '') + '</div>' +
        '<div style="margin-top:6px"><b>' + E(p.item_titulo || p.item_id || 'Publicación') + '</b>' + (p.item_precio != null ? ' · ' + $$(p.item_precio) : '') + '<br><small class="muted">Stock en ML: <b>' + (p.item_stock_ml ?? '—') + '</b> · En el 360: <b>' + (p.stock_360 != null ? Math.floor(p.stock_360) : 'no encontrado') + '</b>' + (p.producto_360 ? ' (' + E(p.producto_360) + ')' : '') + (p.item_envio ? ' · ' + E(p.item_envio) : '') + '</small></div>' +
        '<div class="mlq-p">❓ ' + E(p.pregunta) + '</div>' +
        (p.alerta ? '<div class="mlq-al">⚠️ ' + E(p.alerta) + '</div>' : '') + (p.error ? '<div class="mlq-al" style="color:#b3261e">' + E(p.error) + '</div>' : '') +
        (abierta ? '<label style="font-size:13px" class="muted">Respuesta (borrador de la IA)</label><textarea readonly maxlength="2000" data-t>' + E(p.borrador || '') + '</textarea>' +
          '<div class="mlq-b"><button class="btn peq" data-env>✅ Enviar</button><button class="btn sec peq" data-edi>✏️ Editar</button><button class="btn sec peq" data-gua hidden>💾 Guardar cambio</button><button class="btn sec peq" data-red>✨ Redactar de nuevo</button><button class="btn sec peq" data-des style="color:#b3261e">❌ Descartar</button></div><div data-m></div>'
          : '<div style="font-size:14px;margin-top:4px">💬 ' + E(p.respuesta_final || p.borrador || '') + '</div><small class="muted">' + E([p.enviada_por && ('Envió ' + p.enviada_por + (p.modo_envio === 'AUTOMATICO' ? ' (automático)' : '')), p.cerrada_por, fh(p.enviada_en || p.actualizado)].filter(Boolean).join(' · ')) + '</small>') +
        '</div>';
    };
    card.innerHTML = '<div class="mlq-top"><h3 style="margin:0;color:var(--v)">🛍️ Preguntas de Mercado Libre</h3>' +
      '<label class="mlq-sw" title="Si está activo, las respuestas sin alerta se envían solas"><input type="checkbox" id="mlqAuto"' + (D.automatico ? ' checked' : '') + (D.conectado ? '' : ' disabled') + '> ' + (D.automatico ? '🤖 AUTOMÁTICO' : '👀 REVISIÓN') + '</label></div>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0 6px">' + (D.automatico ? 'Las respuestas sin alerta se envían solas. Las que tienen ⚠️ esperan a gerencia.' : 'Nada se envía sin que usted lo apruebe. La IA deja el borrador; usted da ✅ Enviar, ✏️ Editar o ❌ Descartar.') +
      ' Se revisa cada 10 minutos de 6 a. m. a 9 p. m.' + (D.cambiado_en ? ' Modo cambiado por ' + E(D.cambiado_por || '') + ' el ' + fh(D.cambiado_en) + '.' : '') + '</p>' +
      (D.conectado ? '<p style="margin:0 0 6px;font-size:13px">🔗 Conectado' + (D.cuenta ? ' con <b>' + E(D.cuenta) + '</b>' : '') + '</p>'
        : '<div class="aviso info" style="margin:6px 0"><b>Falta conectar la cuenta de Mercado Libre.</b> Toque «🔗 Conectar Mercado Libre», entre con la cuenta de la farmacia y autorice la app «AMI SALUD 360 Pedidos». Antes, la clave secreta de la app debe estar guardada en Supabase (ML_CLIENT_SECRET).</div>') +
      '<div class="mlq-b" style="margin:0 0 4px"><button class="btn peq" id="mlqSync">🔄 Revisar ahora</button>' + (D.conectado ? '' : '<button class="btn peq" id="mlqCon" style="background:#2d3277">🔗 Conectar Mercado Libre</button>') +
      '<button class="btn sec peq" id="mlqVer">' + (ver === 'todas' ? 'Ver solo recientes' : 'Ver historial completo') + '</button></div>' +
      (D.ultima_sync ? '<small class="muted">Última revisión: ' + fh(D.ultima_sync) + ' · ' + E(D.ultimo_resultado || '') + '</small>' : '') +
      '<div id="mlqMsg"></div>' +
      (P.length ? P.map(fila).join('') : '<p style="margin:10px 0 0">🎉 No hay preguntas pendientes.</p>') +
      (H.length ? '<details style="margin-top:10px"><summary style="cursor:pointer"><b>Respondidas y cerradas</b> (' + H.length + ')</summary>' + H.map(fila).join('') + '</details>' : '');
    enlaza(card);
  }

  function enlaza(card) {
    const msg = (t, c) => { const m = card.querySelector('#mlqMsg'); if (m) m.innerHTML = t ? '<div class="aviso ' + (c || 'info') + '" style="margin:6px 0">' + t + '</div>' : ''; };
    card.querySelector('#mlqVer').onclick = () => { ver = ver === 'todas' ? 'pend' : 'todas'; tarjeta(); };
    card.querySelector('#mlqSync').onclick = async ev => { ev.target.disabled = true; ev.target.textContent = '⏳ Revisando…'; try { const r = await fn({ accion: 'sincronizar' }); aviso('✅ ' + r.sin_responder + ' sin responder · ' + r.nuevas + ' borrador(es) nuevo(s)' + (r.enviadas ? ' · ' + r.enviadas + ' enviada(s)' : ''), 5000); tarjeta(); } catch (e) { ev.target.disabled = false; ev.target.textContent = '🔄 Revisar ahora'; msg(E(e.message), 'mal'); } };
    const con = card.querySelector('#mlqCon');
    if (con) con.onclick = async () => { const w = window.open('', '_blank'); try { const r = await fn({ accion: 'conectar' }); if (r.falta_clave) { w && w.close(); return msg('Falta guardar la clave secreta de la app (ML_CLIENT_SECRET) en Supabase › Edge Functions › Secrets. Además, en la app de Mercado Libre la URL de redirección debe ser:<br><code>' + E(r.redirect) + '</code>', 'mal'); } if (w) w.location = r.url; else location.href = r.url; msg('Se abrió Mercado Libre en otra pestaña. Autorice y luego toque «🔄 Revisar ahora».'); } catch (e) { w && w.close(); msg(E(e.message), 'mal'); } };
    const au = card.querySelector('#mlqAuto');
    au.onchange = async () => {
      const on = au.checked;
      if (on && !confirm('¿Activar el modo AUTOMÁTICO?\n\nLas respuestas que la IA redacte sin alertas se publicarán solas en Mercado Libre. Las de reclamos, pedidos o dudas siguen esperando su aprobación.')) { au.checked = false; return; }
      au.disabled = true; try { await rpc('ml_preg_automatico', { p_on: on }); aviso(on ? '🤖 Modo AUTOMÁTICO activado' : '👀 Modo REVISIÓN: nada se envía sin su aprobación', 4500); } catch (e) { au.checked = !on; msg(E(e.message), 'mal'); } tarjeta();
    };
    card.querySelectorAll('.mlq-q[data-id]').forEach(box => {
      const id = Number(box.dataset.id), t = box.querySelector('[data-t]'), m = box.querySelector('[data-m]'), b = k => box.querySelector('[data-' + k + ']');
      if (!t) return;
      const mal = x => { m.innerHTML = '<div class="aviso mal" style="margin:6px 0">' + E(x) + '</div>'; };
      b('edi').onclick = () => { t.readOnly = false; t.focus(); b('edi').hidden = true; b('gua').hidden = false; };
      b('gua').onclick = async () => { b('gua').disabled = true; try { await rpc('ml_preg_editar', { p_id: id, p_texto: t.value }); t.readOnly = true; b('gua').hidden = true; b('edi').hidden = false; aviso('💾 Respuesta guardada. Todavía no se ha enviado.'); } catch (e) { mal(e.message); } b('gua').disabled = false; };
      b('des').onclick = async () => { if (b('des').dataset.ok !== '1') { b('des').dataset.ok = '1'; b('des').textContent = '¿Seguro? Toque otra vez para descartar'; return; } b('des').disabled = true; try { await rpc('ml_preg_descartar', { p_id: id }); aviso('❌ Descartada. No se le responde en Mercado Libre desde el 360.'); tarjeta(); } catch (e) { b('des').disabled = false; mal(e.message); } };
      b('red').onclick = async () => { b('red').disabled = true; b('red').textContent = '⏳ Redactando…'; try { const r = await fn({ accion: 'redactar', id }); t.value = r.borrador || ''; aviso('✨ Borrador nuevo listo.'); tarjeta(); } catch (e) { b('red').disabled = false; b('red').textContent = '✨ Redactar de nuevo'; mal(e.message); } };
      b('env').onclick = async () => {
        if (b('env').dataset.ok !== '1') { b('env').dataset.ok = '1'; b('env').textContent = '¿Publicar en Mercado Libre? Toque otra vez'; b('env').style.background = '#c46200'; return; }
        b('env').disabled = true; b('env').textContent = '⏳ Enviando…';
        try { await fn({ accion: 'enviar', id, texto: t.value }); aviso('✅ Respuesta publicada en Mercado Libre.', 4500); tarjeta(); } catch (e) { b('env').disabled = false; b('env').dataset.ok = ''; b('env').style.background = ''; b('env').textContent = '✅ Enviar'; mal(e.message); }
      };
    });
  }

  async function tarjeta() {
    if (!ger()) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('mlqGer'); if (!card) { card = document.createElement('div'); card.id = 'mlqGer'; card.className = 'card'; sec.appendChild(card); }
    if (!D) card.innerHTML = '<h3 style="margin:0;color:var(--v)">🛍️ Preguntas de Mercado Libre</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    try { await cargar(); pinta(card); } catch (e) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">🛍️ Preguntas de Mercado Libre</h3><p class="muted">' + E(e.message) + '</p>'; }
  }
  window.mlPreguntasTarjeta = tarjeta;

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__mlq) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { tarjeta(); } catch (e) {} return r; }; window.cargarMi.__mlq = 1; clearInterval(espera); }
  }, 300);
})();
