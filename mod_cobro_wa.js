/* AMI SALUD 360 Nube · COBRO TTP POR WHATSAPP CON REVISIÓN DE GERENCIA · v68 · 12 dic 2026
   Gerencia prepara el lote (facturas del mes ya generadas o recordatorios a atrasados), se manda pruebas a su celular
   y solo al tocar «Aprobar y enviar» salen a los usuarios por la línea oficial 311 (de a 30 cada 10 minutos, 8 a. m. a 6 p. m.).
   Base: ttp_envio_preparar, ttp_envio_lotes, ttp_envio_prueba, ttp_envio_aprobar, ttp_envio_quitar, tabla ttp_envios. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const msjFac = x => 'Hola ' + (String(x.nombre || '').split(' ')[0] || '') + ', le saludamos de AMI SALUD IPS. Su Tarjeta TTP (Tarjeta de Tarifa Preferencial) tiene un valor a pagar de ' + $$(x.valor) + ' por ' + (x.concepto || 'su cuota') + '. Puede pagar en la clínica o en línea con su documento en amisaludips.com, opción Acceso, Usuarios TTP. Si ya pagó, por favor ignore este mensaje.';
  /* 28 dic 2026: recordatorio de fin de año aprobado por gerencia (plantilla de Meta recordatorio_ttp_fiestas, en avisos-wa) */
  const msjRec = x => 'Hola ' + (String(x.nombre || '').split(' ')[0] || '') + ' 🎄, le saludamos con cariño de AMI SALUD de Anserma, Caldas.\n\nEn estas fechas tan especiales queremos agradecerle por hacer parte de la familia de la Tarjeta TTP. Gracias a cada usuario que está al día, podemos seguir ofreciendo consultas, laboratorio y medicamentos con descuento a todos los del pueblo.\n\nLe recordamos con aprecio que tiene un saldo pendiente de ' + $$(x.valor) + '. Ponerse al día le permite seguir disfrutando, junto con su familia, de los beneficios de su tarjeta.\n\nPuede pagar en la clínica o en línea con su cédula en amisaludips.com › Acceso › Usuarios TTP.\nSi ya pagó, por favor ignore este mensaje.\n\n¡Feliz Navidad y próspero 2027! 💚';
  const msj = x => (x.tipo === 'RECORDATORIO' ? msjRec(x) : msjFac(x));

  function tarjeta() { const sec = document.getElementById('t-mi'); if (!sec) return null; let c = document.getElementById('cwCard'); if (!c) { c = document.createElement('div'); c.id = 'cwCard'; c.className = 'card'; sec.appendChild(c); } return c; }

  async function pintar() {
    if (!ger()) return;
    const c = tarjeta(); if (!c) return;
    const { data: r, error } = await sb.rpc('ttp_envio_lotes');
    if (error) { c.innerHTML = '<h3 style="margin:0;color:var(--v)">📨 Cobro TTP por WhatsApp</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const L = r.lotes || [];
    c.innerHTML = '<h3 style="margin:0;color:var(--v)">📨 Cobro TTP por WhatsApp (con su revisión)</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">1) Prepare el lote. 2) Toque «Enviarme prueba»: le llegan 3 mensajes de muestra a su celular (' + E(r.celular_prueba ? '*** ' + String(r.celular_prueba).slice(-4) : 'sin celular') + '). 3) Si todo está bien, «Aprobar y enviar»: salen por la línea 311 de a 30 cada 10 minutos, de 8 a. m. a 6 p. m. Nada sale sin su aprobación. Las facturas del mes se generan primero en Usuarios TTP › Facturación.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn peq" id="cwFac">🧾 Preparar facturas del mes</button><button class="btn sec peq" id="cwRec">⏰ Preparar recordatorios a atrasados</button></div>' +
      (L.length ? '<div style="overflow:auto;margin-top:10px"><table><tr><th>Lote</th><th>Mensajes</th><th class="der">Valor</th><th>Estado</th><th></th></tr>' +
        L.map(l => '<tr><td><b>' + (l.tipo === 'FACTURA' ? '🧾 Facturas' : '⏰ Recordatorios') + '</b><br><small class="muted">' + E(l.lote.slice(0, 16)) + '</small></td><td>' + l.n + '</td><td class="der">' + $$(l.valor || 0) + '</td><td style="font-size:12px">' +
          (l.preparados ? '📝 ' + l.preparados + ' por aprobar<br>' : '') + (l.aprobados ? '⏳ ' + l.aprobados + ' en cola<br>' : '') + (l.enviados ? '✅ ' + l.enviados + ' enviados<br>' : '') + (l.errores ? '⚠️ ' + l.errores + ' con error' : '') + '</td><td style="white-space:nowrap">' +
          '<button class="btn sec peq" data-cwver="' + E(l.lote) + '">Ver</button> ' + (l.preparados ? '<button class="btn sec peq" data-cwpru="' + E(l.lote) + '">📲 Enviarme prueba</button> <button class="btn peq" data-cwapr="' + E(l.lote) + '" data-n="' + l.preparados + '" data-v="' + (l.valor || 0) + '">✅ Aprobar y enviar</button>' : '') + '</td></tr>').join('') + '</table></div>' : '<p class="muted" style="margin-top:10px">Todavía no hay lotes.</p>') +
      '<div id="cwDet"></div>';
    const prep = async t => { const { data: x, error: e } = await sb.rpc('ttp_envio_preparar', { p_tipo: t }); if (e) return toast(e.message, 6000); toast(x.n ? '✓ Lote preparado con ' + x.n + ' mensajes. Revíselo y envíese la prueba.' : 'No hay a quién enviar' + (t === 'FACTURA' ? ' (¿ya generó las facturas del mes?)' : ' (o ya se les recordó esta semana).'), 6000); pintar(); };
    document.getElementById('cwFac').onclick = () => prep('FACTURA');
    document.getElementById('cwRec').onclick = () => prep('RECORDATORIO');
    c.querySelectorAll('[data-cwver]').forEach(b => b.onclick = () => detalle(b.dataset.cwver));
    c.querySelectorAll('[data-cwpru]').forEach(b => b.onclick = async () => { b.disabled = true; const { data: x, error: e } = await sb.rpc('ttp_envio_prueba', { p_lote: b.dataset.cwpru }); b.disabled = false; if (e) return toast(e.message, 6000); toast('📲 ' + x.n + ' mensajes de prueba enviados a su celular ' + x.celular + '. Revíselos en WhatsApp.', 7000); });
    c.querySelectorAll('[data-cwapr]').forEach(b => b.onclick = async () => {
      if (!confirm('¿Aprobar y enviar ' + b.dataset.n + ' mensajes de cobro por WhatsApp a los usuarios TTP, por ' + $$(+b.dataset.v) + ' en total?\n\nSalen por la línea 311 de a 30 cada 10 minutos (8 a. m. a 6 p. m.).')) return;
      const { data: x, error: e } = await sb.rpc('ttp_envio_aprobar', { p_lote: b.dataset.cwapr }); if (e) return toast(e.message, 6000); toast('✅ ' + x.n + ' mensajes aprobados: empiezan a salir en los próximos minutos.', 6000); pintar(); });
  }

  async function detalle(lote) {
    const d = document.getElementById('cwDet');
    const { data: F, error } = await sb.from('ttp_envios').select('id,tipo,nombre,cotizante,celular,valor,concepto,estado,error,enviado_en').eq('lote', lote).order('nombre');
    if (error) return toast(error.message);
    d.innerHTML = '<h4 style="margin:14px 0 4px">' + E(lote) + '</h4>' + (F[0] ? '<div class="aviso info" style="font-size:12.5px"><b>Así le llega a ' + E(F[0].nombre) + ':</b><br>' + E(msj(F[0])).replace(/\n/g, '<br>') + (F[0].tipo === 'RECORDATORIO' ? '' : '<br><i>Dudas: nuestra asistente 311 362 0668</i>') + '</div>' : '') +
      '<div style="overflow:auto"><table><tr><th>Usuario</th><th>Celular</th><th class="der">Valor</th><th>Concepto</th><th>Estado</th><th></th></tr>' +
      F.map(x => '<tr' + (x.estado === 'QUITADO' ? ' style="opacity:.45"' : '') + '><td>' + E(x.nombre) + '<br><small class="muted">' + E(x.cotizante) + '</small></td><td>' + E(x.celular) + '</td><td class="der">' + $$(x.valor) + '</td><td style="font-size:12px">' + E(x.concepto) + '</td><td style="font-size:12px">' + E(x.estado) + (x.error ? '<br><small style="color:var(--r)">' + E(String(x.error).slice(0, 80)) + '</small>' : '') + '</td><td>' + (['PREPARADO', 'APROBADO', 'ERROR'].indexOf(x.estado) >= 0 ? '<button class="btn sec peq" data-cwq="' + x.id + '">Quitar</button>' : '') + '</td></tr>').join('') + '</table></div>';
    d.querySelectorAll('[data-cwq]').forEach(b => b.onclick = async () => { const { error: e } = await sb.rpc('ttp_envio_quitar', { p_id: +b.dataset.cwq }); if (e) return toast(e.message); detalle(lote); pintar(); });
  }

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__cw) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { pintar(); } catch (e) {} return r; }; window.cargarMi.__cw = 1; clearInterval(espera); }
  }, 300);
})();
