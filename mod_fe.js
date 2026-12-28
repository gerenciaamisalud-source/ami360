/* AMI SALUD 360 Nube · FACTURA ELECTRÓNICA (v289 · 22 dic 2026; v338 · 28 dic 2026 FEV salud + RIPS al MUV)
   Botón «Factura electrónica» en las facturas del 360 (Facturas del día y al terminar de facturar en cualquier cuadro).
   El personal NO escoge el prefijo: el sistema lo decide por los renglones.
     · AMI: hay al menos un servicio de la clínica (consulta, procedimiento, laboratorio, estética…), solo o mezclado con medicamentos.
     · FAR: todo es de farmacia (renglones con código de producto).
     · TAT (Tatamá): todavía no se usa.
   No aplica a: ING, Mercado Libre y página (se siguen haciendo a mano), convenios, anuladas y facturas en cero.
   Va por la Edge Function «afacturar» (Afacturar → DIAN). Una venta con CUFE queda bloqueada: no se factura dos veces.
   Para probar sin gastar: localStorage.fe_amb = 'pruebas' (ambiente SETT de la DIAN, no vale como factura).
   v302 (23 dic): sus funciones globales se llaman dianBoton/dianAbrir. Antes se llamaban feBoton/feAbrir y pisaban las de mod_facenvio.js
   (Facturar / Cotización de lo que manda el médico), por eso recepción dejó de ver esos botones. */
/* v338 (28 dic 2026): FEV DEL SECTOR SALUD + RIPS automático al MUV.
   La Edge Function decide con los interruptores de ami360.rips_config ('fev_salud' y 'muv_afacturar', por ambiente) si la factura AMI sale
   como FEV de salud (Res. 948/2026). Si la respuesta trae muv_auto, aquí se genera el RIPS de la venta (mod_rips.js) y se manda a validar
   al MUV por Afacturar (acción 'rips'); el CUV queda en fe_documentos y, en producción, en rips_facturas. Si el RIPS tiene errores no se
   bloquea la factura: queda para corregir en el módulo RIPS. Con los interruptores apagados todo funciona igual que antes.
   Solo pruebas: localStorage.fe_fn_pruebas = 'afacturar-salud-pruebas' usa la copia de pruebas de la función (nunca en producción). */
(function () {
  const AMB = () => (localStorage.getItem('fe_amb') === 'pruebas' ? 'pruebas' : 'produccion');
  const FN = amb => (amb === 'pruebas' && /^afacturar[\w-]*$/.test(localStorage.getItem('fe_fn_pruebas') || '') ? localStorage.getItem('fe_fn_pruebas') : 'afacturar');
  /* RIPS → MUV (por Afacturar) después de una FEV de salud aceptada. Devuelve HTML corto con el resultado. */
  async function ripsAuto(f, r, amb) {
    if (!r || !r.muv_auto || !r.id || typeof window.ripsProcesar !== 'function') return '';
    let o; try { o = await window.ripsProcesar(f.id, amb === 'produccion'); } catch (e) { return '<div class="aviso nar" style="margin-top:8px">RIPS: no lo pude generar (' + esc(e.message || e) + '). Gerencia lo revisa en el módulo RIPS.</div>'; }
    if (!o || o.estado === 'NO_APLICA') return '<p class="muted" style="font-size:12px;margin-top:8px">RIPS: no aplica para esta venta.</p>';
    if (o.estado !== 'LISTO' || !o.rips) return '<div class="aviso nar" style="margin-top:8px">RIPS con ' + (o.n_errores || 0) + ' error(es): no se mandó al Ministerio. Gerencia lo corrige en el módulo RIPS y lo reenvía.</div>';
    let m; try { const x = await sb.functions.invoke(FN(amb), { body: { accion: 'rips', ambiente: amb, fe_id: r.id, rips: o.rips } }); m = x.data || { ok: false, error: (x.error && x.error.message) || 'Sin respuesta' }; } catch (e) { m = { ok: false, error: String(e.message || e) }; }
    if (m.ok && m.cuv) return '<div class="aviso ok" style="margin-top:8px">✅ RIPS validado por el Ministerio (MUV)<br><small style="word-break:break-all">CUV: ' + esc(m.cuv) + '</small></div>';
    if (m.estado === 'SIN_SUSCRIPCION') return '<div class="aviso nar" style="margin-top:8px">RIPS: Afacturar no tiene activa la validación FEV-RIPS en el plan. Avise a gerencia.</div>';
    return '<div class="aviso nar" style="margin-top:8px">RIPS no validado: ' + esc([m.error, m.descripcion, (m.errores || []).join(' · ')].filter(Boolean).join(' · ') || 'sin detalle') + '. Queda en el módulo RIPS para corregir.</div>';
  }
  const no = f => f.estado && f.estado !== 'EMITIDA' ? 'anulada' : ['MERCADO_LIBRE', 'PAGINA'].includes(f.tipo) ? 'manual' : f.doc === 'ING' ? 'ing' : f.entidad_id ? 'convenio' : !(Number(f.total) > 0) ? 'cero' : '';
  const pre = f => { const I = f.items || []; return !I.length || I.some(i => !i.codigo) ? 'AMI' : 'FAR'; };
  const NOM = { AMI: 'AMI · Clínica', FAR: 'FAR · Farmacia' };
  window.fePrefijo = f => (no(f) ? null : pre(f));

  /* Botón o insignia dentro de una tarjeta de factura */
  window.dianBoton = function (f, el) {
    if (!el) return; const p = window.fePrefijo(f);
    if (f.fe_cufe) { el.innerHTML = '<span class="est COPIADA" title="CUFE ' + esc(f.fe_cufe) + '">⚡ ' + esc(f.fe_numero) + ' · aceptada DIAN</span>' + (f.fe_pdf ? ' <a class="btn sec peq" href="' + esc(f.fe_pdf) + '" target="_blank" rel="noopener">📄 Ver PDF</a>' : ''); return; }
    if (!p) { el.innerHTML = f.tipo === 'MERCADO_LIBRE' || f.tipo === 'PAGINA' ? '<span class="muted" style="font-size:12px">Factura electrónica: a mano (ING hasta que reciba)</span>' : ''; return; }
    el.innerHTML = '<button class="btn peq fxB">⚡ Factura electrónica → ' + p + '</button>' + (AMB() === 'pruebas' ? ' <span class="fxP">PRUEBAS</span>' : '');
    el.querySelector('button').onclick = () => window.dianAbrir(f, () => window.dianBoton(f, el));
  };

  /* Ventana: muestra a qué prefijo va, confirma, envía y muestra el resultado */
  window.dianAbrir = async function (f, listo) {
    const amb = AMB(), D = document.createElement('div'); D.className = 'fxO'; D.innerHTML = '<div class="card fxV" role="dialog" aria-label="Factura electrónica"><div id="fxC"><p class="muted">Revisando la venta…</p></div></div>'; document.body.appendChild(D);
    const cerrar = () => { D.remove(); listo && listo(); }, C = () => D.querySelector('#fxC');
    D.onclick = e => { if (e.target === D && !D._env) cerrar(); };
    const fin = (h, t) => { C().innerHTML = h + '<button class="btn sec" id="fxX" style="width:100%;margin-top:12px">' + (t || 'Cerrar') + '</button>'; D.querySelector('#fxX').onclick = cerrar; };
    let v; try { const r = await sb.rpc('fe_previa', { p_fac_id: f.id }); if (r.error) throw r.error; v = r.data; } catch (e) { return fin('<div class="aviso mal">No pude revisar la venta: ' + esc(e.message || e) + '</div>'); }
    if (!D.isConnected) return;
    if (v.fe_cufe) { Object.assign(f, { fe_cufe: v.fe_cufe, fe_numero: v.fe_numero, fe_pdf: v.fe_pdf }); return fin('<div class="aviso ok">Esta venta ya tiene factura electrónica <b>' + esc(v.fe_numero) + '</b>.</div>' + (v.fe_pdf ? '<a class="btn" style="width:100%;margin-top:8px" href="' + esc(v.fe_pdf) + '" target="_blank" rel="noopener">📄 Ver PDF</a>' : '')); }
    if (!v.aplica) return fin('<div class="aviso nar">' + esc(v.motivo || 'Esta venta no lleva factura electrónica.') + '</div>');
    if (v.enviando && amb === 'produccion') return fin('<div class="aviso mal">Esta venta ya se envió y quedó sin respuesta clara. Avise a gerencia para revisarla en Afacturar antes de repetir.</div>');
    const d = v.datos || {}, doc = String(v.documento || '').replace(/\D/g, ''), cf = doc.length < 5;
    const I = (v.items || []).filter(i => Number(i.precio) > 0);
    C().innerHTML = '<h3 style="margin:0 0 6px;color:var(--v)">⚡ Factura electrónica</h3>' + (amb === 'pruebas' ? '<div class="aviso nar" style="margin-bottom:8px">MODO PRUEBAS (SETT): no vale ante la DIAN.</div>' : '') +
      '<div class="fxPre"><span>Va con prefijo</span><b>' + esc(v.prefijo) + '</b><small>' + (v.prefijo === 'AMI' ? 'Clínica: tiene servicios de salud' : 'Farmacia: solo medicamentos y productos') + '</small></div>' +
      '<p style="margin:8px 0 4px"><b>Venta:</b> ' + esc(v.nro) + ' · <b>' + pesos(v.total) + '</b></p><p style="margin:0 0 4px"><b>Cliente:</b> ' + (cf ? 'Consumidor final' : esc(v.paciente) + ' · ' + esc((d.tipo_doc || 'CC') + ' ' + doc)) + (d.correo ? ' · ' + esc(d.correo) : '') + '</p>' +
      '<div class="fxI">' + I.map(i => '<div><span>' + (i.codigo ? '💊 ' : '🩺 ') + esc(i.nombre) + ' × ' + Number(i.cantidad) + '</span><b>' + pesos(i.cantidad * i.precio) + '</b></div>').join('') + '</div>' +
      (v.ultimo && v.ultimo.estado === 'RECHAZADA' && v.ultimo.ambiente === amb ? '<div class="aviso nar" style="margin-top:8px">El intento anterior (' + esc(v.ultimo.factura) + ') fue rechazado: ' + esc(v.ultimo.motivo || '') + '</div>' : '') +
      '<button class="btn" id="fxGo" style="width:100%;margin-top:12px;font-size:17px;padding:13px">Enviar a la DIAN como ' + esc(v.prefijo) + '</button><button class="btn sec" id="fxNo" style="width:100%;margin-top:8px">Ahora no</button>';
    D.querySelector('#fxNo').onclick = cerrar;
    D.querySelector('#fxGo').onclick = async () => {
      D._env = 1; C().innerHTML = '<p style="text-align:center;font-size:17px">⏳ Enviando a la DIAN…<br><small class="muted">Puede tardar hasta un minuto. No cierre esta ventana.</small></p>';
      let r; try { const x = await sb.functions.invoke(FN(amb), { body: { ambiente: amb, fac_id: f.id } }); r = x.data || { ok: false, error: (x.error && x.error.message) || 'Sin respuesta' }; } catch (e) { r = { ok: false, error: String(e.message || e) }; }
      D._env = 0; if (!D.isConnected) return;
      if (r.ok) {
        if (amb === 'produccion') Object.assign(f, { fe_cufe: r.cufe, fe_numero: r.factura, fe_pdf: r.pdf });
        toast('✅ Factura electrónica ' + r.factura + ' aceptada', 6000);
        const ok = '<div class="aviso ok" style="font-size:16px">✅ Factura electrónica <b style="font-size:22px">' + esc(r.factura) + '</b><br>Estado: <b>aceptada por la DIAN</b>' + (amb === 'pruebas' ? ' (pruebas)' : '') + (r.fev_salud ? '<br><small>FEV del sector salud (Res. 948/2026)</small>' : '') + '</div><p class="muted" style="font-size:12px;word-break:break-all">CUFE: ' + esc(r.cufe || '') + '</p>' + (r.pdf ? '<a class="btn" style="width:100%" href="' + esc(r.pdf) + '" target="_blank" rel="noopener">📄 Ver PDF</a>' : '');
        if (!r.muv_auto) return fin(ok, 'Listo');
        C().innerHTML = ok + '<p class="muted" style="text-align:center;margin-top:8px">⏳ Enviando el RIPS al Ministerio (MUV)…</p>'; D._env = 1;
        const rh = await ripsAuto(f, r, amb); D._env = 0; if (!D.isConnected) return;
        return fin(ok + rh, 'Listo');
      }
      const mot = [r.error, r.descripcion, Array.isArray(r.dian) ? r.dian.join(' · ') : r.dian, (r.errores || []).join(' · ')].filter(Boolean).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' · ');
      fin('<div class="aviso mal"><b>❌ La factura electrónica no salió' + (r.factura ? ' (' + esc(r.factura) + ', ' + esc(String(r.estado || '').toLowerCase()) + ')' : '') + '.</b><br>' + esc(mot || 'Intente de nuevo.') + '</div><p class="muted" style="font-size:13px">La venta NO quedó facturada electrónicamente. Si no entiende el motivo, tómele foto y envíesela a gerencia.</p>');
    };
  };

  /* Al terminar una factura en cualquier cuadro (todas imprimen con facImprimir), ofrecer la electrónica */
  const enganchar = () => {
    const o = window.facImprimir; if (!o || o.__fe) return false;
    const n = function (f, w, tira) { const r = o.apply(this, arguments); try { if (f && f.id && !f.fe_cufe && window.fePrefijo(f) && f.creado && Date.now() - new Date(f.creado).getTime() < 120000) setTimeout(() => window.dianAbrir(f), 900); } catch (e) {} return r; };
    n.__fe = 1; window.facImprimir = n; return true;
  };
  if (!enganchar()) { const t = setInterval(() => { if (enganchar()) clearInterval(t); }, 500); setTimeout(() => clearInterval(t), 20000); }

  const css = document.createElement('style'); css.textContent = '.fxO{position:fixed;inset:0;background:#05221ccc;z-index:95;display:grid;place-items:center;padding:12px}.fxV{width:min(480px,100%);max-height:92vh;overflow:auto;margin:0}.fxPre{display:grid;grid-template-columns:auto 1fr;gap:0 12px;align-items:center;background:#e0f5ec;border:2px solid var(--v);border-radius:14px;padding:10px 14px}.fxPre span{grid-column:1/-1;font-size:13px;color:#456}.fxPre b{font-size:34px;color:var(--v);letter-spacing:.04em}.fxPre small{color:#345}.fxI{border:1px solid var(--b);border-radius:10px;max-height:200px;overflow:auto;margin-top:6px}.fxI div{display:flex;justify-content:space-between;gap:10px;padding:6px 10px;border-bottom:1px solid #eef3f1;font-size:14px}.fxP{background:#ffe2b0;color:#7a4300;font-size:11px;border-radius:20px;padding:2px 8px;font-weight:700}.fxB{background:#0f6f5c}'; document.head.appendChild(css);
})();
