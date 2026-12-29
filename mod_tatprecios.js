/* AMI SALUD 360 Nube · PANEL DE PRECIOS EN LA RECEPCIÓN TATAMÁ · SOLO GERENCIA (v369 · 29 dic 2026)
   En cada línea (plegable, cerrado por defecto): costo por presentación y por unidad mínima; Tatamá institucional y comercial por plazo; portal de droguerías;
   particular / TTP / convenio del depósito (009) y de Famisalud (010); página y Mercado Libre (editables: van a la cola y los sube precios-sync);
   márgenes en color, referencia de mercado de Mercado Libre (mín / mediana / máx) con semáforo y tope regulado.
   «¿Subir también este inventario a Mercado Libre y a la página?» por producto. Estado de cada envío: ⏳ Subiendo / ✅ Subido / ⚠️ Novedad (+ «Resuelto»).
   «💲 Precios revisados» por línea: sin eso, sin novedades resueltas y sin verificación física no se confirma el ingreso (candado también en la base).
   Nadie distinto de gerencia lo ve; el acta y la firma de la regente no llevan precios.
   Base: rpc tatama_panel_precios, tatama_panel_guardar, tatama_linea_precios_ok, tatama_linea_online, tatama_cola_compra, precios_cola_resolver;
   Edge Function precios-sync (referencia de mercado y sincronización). Aquí no hay datos ni claves. */
(function () {
  if (window.TatPanel) return;
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $p = v => v == null || v === '' || isNaN(v) ? '—' : '$' + Math.round(Number(v)).toLocaleString('es-CO');
  const num = v => { const x = Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')); return x > 0 ? x : null; };
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const PL = [['contado', 'Contado', 15], ['d30', '30 d', 17], ['d60', '60 d', 19], ['d90', '90 d', 21], ['d120', '120 d', 23]];
  const MIN = { p1: 25, p2: 15, p3: 15, web: 25, ml: 35 }; /* margen mínimo por canal (%): se reemplaza con la tabla precios_margen_min */
  const usaMargenes = m => { if (!m) return; PL.forEach(x => { if (m[x[0]] != null) x[2] = Number(m[x[0]]); }); Object.keys(MIN).forEach(k => { if (m[k] != null) MIN[k] = Number(m[k]); }); };
  const ICO = { PENDIENTE: '⏳ Subiendo', APLICADO: '✅ Subido', ERROR: '⚠️ Novedad' };
  const CAN = { PAGINA: 'Precio página', ML: 'Precio Mercado Libre', ML_STOCK: 'Existencia Mercado Libre', PAGINA_STOCK: 'Existencia página' };
  const st = document.createElement('style');
  st.textContent = '.tpP{margin-top:8px;border:1px solid #d6e0ea;border-radius:12px;background:#f7f9fc}.tpP>summary{cursor:pointer;padding:7px 10px;font-weight:700;color:#24415e;font-size:13px;list-style:none}.tpP>summary::-webkit-details-marker{display:none}.tpP>summary:before{content:"▸ ";color:#7d93a8}.tpP[open]>summary:before{content:"▾ "}.tpIn{padding:0 10px 10px}' +
    '.tpP table{width:100%;border-collapse:collapse;margin-top:6px;background:#fff;border-radius:8px;overflow:hidden}.tpP td,.tpP th{border-bottom:1px solid #edf1f5;padding:4px 5px;font-size:12px;text-align:right;vertical-align:top;text-transform:none}.tpP th{background:#eef3f8;color:#3c5a75;font-weight:700}.tpP th:first-child,.tpP td:first-child{text-align:left;white-space:nowrap}' +
    '.tpP input{width:84px;padding:4px 5px;font-size:13px;text-align:right;margin:0}.tpP small{display:block;font-size:10.5px;color:#6b7f92}.tpOk{color:#0f8a63!important;font-weight:700}.tpMal{color:#c0392b!important;font-weight:700}.tpRef{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12.5px;color:#34506b}' +
    '.tpSem{border-radius:999px;padding:0 7px;font-size:10.5px;font-weight:700;display:inline-block;margin-top:2px}.tpS1{background:#e0ebff;color:#1d4fd7}.tpS2{background:#dcf5ea;color:#0f7a57}.tpS3{background:#ffeedd;color:#b05a00}.tpQ{border:1px solid #e3eaf1;border-radius:10px;padding:6px 8px;margin-top:6px;background:#fff;font-size:12.5px}.tpChip{display:inline-block;border-radius:999px;padding:1px 8px;margin-left:6px;font-size:11.5px;font-weight:700}';
  document.head.appendChild(st);

  const sem = (v, r) => { if (!v || !r || !r.mediana) return ''; const d = (v - r.mediana) / r.mediana; return d < -0.25 ? '<span class="tpSem tpS1">muy por debajo</span>' : d > 0.15 ? '<span class="tpSem tpS3">por encima</span>' : '<span class="tpSem tpS2">bien</span>'; };
  const pct = (v, c) => v && c ? (v - c) / c * 100 : null;
  const mg = (v, c, min) => { const m = pct(v, c); return m == null ? '' : '<small class="' + (m < min ? 'tpMal' : 'tpOk') + '">' + (m >= 0 ? '+' : '') + m.toFixed(0) + '%</small>'; };
  function base(l) { const cc = Number(l.costo_caja || 0) * (1 + Number(l.iva_pct || 0) / 100), cont = Number(l.und_min_caja) || null, ux = Number(l.und_caja) || 1; return { cc, cont, ux, cu: cont ? cc / cont : null, cv: cc / ux, um: (l.unidad_min || 'und.').toLowerCase() }; }

  /* Resumen de una línea en una frase: «Margen ok · ML ↓ 12 % vs mercado» */
  function resumen(l, P, cola) {
    const b = base(l), r = P.ref, T0 = P.tat || {}, malos = [];
    PL.forEach(([c, n, mi]) => ['INSTITUCIONAL', 'COMERCIAL'].forEach(k => { const v = num((T0[k] || {})[c]); if (v && pct(v, b.cc) < mi) malos.push(k[0] + ' ' + n); }));
    (P.stock || []).forEach(s => ['p1', 'p2', 'p3'].forEach(k => { const v = num(s[k]); if (v && pct(v, b.cv) < MIN[k]) malos.push(s.bodega + ' ' + k); }));
    const ml = r && num(r.propio), t = [malos.length ? '<span class="tpMal">Margen bajo: ' + malos.slice(0, 3).join(', ') + (malos.length > 3 ? '…' : '') + '</span>' : '<span class="tpOk">Margen ok</span>'];
    if (ml && r.mediana) { const d = Math.round((ml - r.mediana) / r.mediana * 100); t.push('ML ' + (d < 0 ? '↓ ' : '↑ ') + Math.abs(d) + ' % vs mercado'); } else if (!r) t.push('sin referencia de mercado');
    const pend = cola.filter(q => q.estado !== 'APLICADO' && !q.resuelto).length; if (pend) t.push('<span class="tpMal">' + pend + ' por resolver</span>');
    return t.join(' · ');
  }

  function render(z, l, P, o, Q, ctx) {
    P = P || {}; usaMargenes(ctx.PP && ctx.PP._margenes); const b = base(l), r = P.ref || null, ed = o.estado === 'BORRADOR', reg = P.regulado && b.cont ? Number(P.regulado.precio_max) * b.cont : null;
    const Tt = P.tat || {}, por = P.portal || null, S = P.stock || [], cola = (Q || []).filter(q => q.codigo === l.codigo), web = P.web, ml = P.ml, pres = (l.presentacion || 'caja').toLowerCase();
    const fila = (k, nom, vals) => '<tr data-fila="' + k + '"><td><b>' + nom + '</b></td>' + PL.map(([c, , mi]) => { const v = vals ? num(vals[c]) : null, sug = Math.ceil(b.cc * (1 + mi / 100) / 100) * 100, x = v || sug;
      return '<td><input data-c="' + c + '" inputmode="numeric" value="' + (v || '') + '" placeholder="' + sug + '">' + mg(x, b.cc, mi) + (b.cont ? '<small>' + $p(x / b.cont) + '/' + e(b.um) + '</small>' : '') + (reg && x > reg ? '<small class="tpMal">⚠ tope ' + $p(reg) + '</small>' : '') + '</td>'; }).join('') + '</tr>';
    const prev = P.previos || [], BN = { '009': 'Bodega 009 · Depósito', '011': 'Bodega 011 · Dispensación', '010': 'Bodega 010 · Famisalud' }, faltan = ['009', '011', '010'].filter(b0 => !S.some(s => s.bodega === b0)).map(b0 => Object.assign({ bodega: b0 }, prev.find(x => x.bodega === b0) || prev[0] || {}));
    const bodPx = faltan.map(s => '<tr data-prev="' + s.bodega + '"><td><b>' + BN[s.bodega] + '</b><small class="tpMal">no creado</small>' + (s.fuente ? '<small>sugerido: ' + e(s.fuente) + '</small>' : '') + '</td>' +
      [['p1', 'Particular'], ['p2', 'TTP'], ['p3', 'Convenio']].map(([k, n]) => '<td><small>' + n + '</small><input data-pp="' + k + '" inputmode="numeric" value="" placeholder="' + (num(s[k]) || '') + '">' + mg(num(s[k]), b.cv, MIN[k]) + (r ? sem(num(s[k]) && num(s[k]) * b.ux, r) : '') + '</td>').join('') + '</tr>').join('');
    const bod = ['009', '011', '010'].map(b0 => S.find(s => s.bodega === b0)).filter(Boolean).map(s => '<tr data-bod="' + s.id + '"><td><b>' + BN[s.bodega] + '</b><small>existencia ' + (Number(s.existen) || 0) + ' · por und. de venta' + (b.ux > 1 ? ' (1/' + b.ux + ' ' + e(pres) + ')' : '') + '</small></td>' +
      [['p1', 'Particular'], ['p2', 'TTP'], ['p3', 'Convenio']].map(([k, n]) => '<td><small>' + n + '</small><input data-p="' + k + '" inputmode="numeric" value="' + (num(s[k]) || '') + '">' + mg(num(s[k]), b.cv, MIN[k]) + (r ? sem(num(s[k]) && num(s[k]) * b.ux, r) : '') + '</td>').join('') + '</tr>').join('');
    const ext = '<tr><td><b>Página</b>' + enl('web', web) + (r && r.web_stock != null ? '<small>exist. ' + r.web_stock + '</small>' : '') + '</td><td><input data-x="web" inputmode="numeric" value="' + (web && num(web.precio) || '') + '">' + mg(web && num(web.precio), b.cc, MIN.web) + (r ? sem(web && num(web.precio), r) : '') + '</td>' +
      '<td style="text-align:left"><b>Mercado Libre</b>' + enl('ml', ml) + mlTxt + (r && r.propio_stock != null ? '<small>exist. ' + r.propio_stock + '</small>' : '') + '</td><td><input data-x="ml" inputmode="numeric" value="' + (r && num(r.propio) || '') + '">' + (neto ? '<small>margen sobre neto</small>' + mg(neto, b.cc, MIN.ml) : mg(r && num(r.propio), b.cc, MIN.ml)) + (r ? sem(r && num(r.propio), r) : '') + '</td></tr>';
    const RG = P.regulado, topU = RG ? Number(RG.precio_max) : null, topC = topU && b.cont ? topU * b.cont : null;
    const regTxt = RG ? '<div class="tpQ" style="border-color:#f0b4ab;background:#fff5f3"><b class="tpMal">⚠️ Regulado: no puede pasar de ' + $p(topU) + '/' + e(RG.unidad || b.um) + (topC ? ', ' + $p(topC) + '/' + e(pres) : ' (ponga el contenido para calcular el tope por ' + e(pres) + ')') + '</b><small>' + e(RG.circular || '') + (RG.vigencia ? ' · vigente desde ' + e(RG.vigencia) : '') + ' · en la factura sale como regulado</small></div>' : '';
    const cp = Number(P.costo_prev) || null, cpTxt = cp && Math.abs(cp - b.cv) > 1 ? ' · <span class="' + (b.cv > cp ? 'tpMal' : 'tpOk') + '">costo anterior ' + $p(cp) + ' → nuevo ' + $p(b.cv) + ' (' + (b.cv >= cp ? '+' : '') + Math.round((b.cv - cp) / cp * 100) + ' %)</span>' : '';
    const EST = { active: 'Activa', paused: 'Pausada', closed: 'Cerrada', under_review: 'En revisión', inactive: 'Inactiva' }, SUB = { out_of_stock: 'por falta de stock', waiting_for_patch: 'esperando corrección', forbidden: 'bloqueada por ML', held: 'retenida por ML', freezed: 'congelada por ML', suspended: 'suspendida' };
    const est0 = (r && r.propio_estado) || (ml && ml.estado) || '', mlEst = est0 ? (EST[est0] || est0) + (r && r.propio_sub ? ' ' + (SUB[r.propio_sub] || '(' + r.propio_sub + ')') : (est0 === 'paused' ? ' manualmente' : '')) : '';
    const neto = r && num(r.neto), mlP = r && num(r.propio);
    const mlTxt = ml ? '<small>' + e(mlEst) + (mlP ? ' · venta <b>' + $p(mlP) + '</b>' + (neto ? ' → neto <b>' + $p(neto) + '</b>' + (r.neto_estimado ? ' (estimado)' : '') + '<br>comisión ' + $p(r.comision) + (Number(r.cargo_fijo) ? ' + cargo fijo ' + $p(r.cargo_fijo) : '') + ' + envío ' + $p(r.envio) : '') : ' · toque «Consultar» para traer el precio') + '</small>' : '';
    const enl = (k, x) => '<div style="margin-top:2px"><small>' + (x ? (x.conf ? 'Enlace ' + e(x.conf) + ': ' : '') + e(x.nombre || x.id) + (x.estado && x.estado !== 'active' ? ' · <span class="tpMal">' + e(x.estado) + '</span>' : '') : '<span class="tpMal">sin enlace</span>') + '</small><button class="btn sec peq" data-enl="' + k + '" style="padding:1px 7px;font-size:11px">🔗 Enlazar</button></div>';
    const inst = l.linea === 'INSTITUCIONAL', so = l.subir_online;
    z.innerHTML = '<details class="tpP"' + (ctx.abiertos[l.id] ? ' open' : '') + '><summary>💲 Precios (solo gerencia) <span class="tpChip" style="background:' + (l.precios_ok ? '#dcf5ea;color:#0f7a57">✅ procesado' : '#fde8e6;color:#b42318">sin procesar') + '</span> <span style="font-weight:500;font-size:12px">· ' + resumen(l, P, cola) + '</span></summary><div class="tpIn">' +
      regTxt + '<div class="tpRef">Costo ' + e(pres) + ' <b>' + $p(b.cc) + '</b>' + cpTxt + (b.cont ? ' · por ' + e(b.um) + ' <b>' + $p(b.cu) + '</b>' : ' · <span class="tpMal">falta el contenido</span>') + (b.ux > 1 ? ' · por und. de venta <b>' + $p(b.cv) + '</b>' : '') + (reg ? ' · tope regulado <b>' + $p(reg) + '</b>' : '') + '</div>' +
      '<div class="tpRef" style="margin-top:3px">' + (r && r.mediana ? '🔎 Mercado Libre (' + (r.n || 0) + ' vendedores, ' + new Date(r.consultado).toLocaleDateString('es-CO') + '): mín <b>' + $p(r.minimo) + '</b> · mediana <b>' + $p(r.mediana) + '</b> · máx <b>' + $p(r.maximo) + '</b>' : '<span>🔎 ' + (r && r.nota ? e(r.nota) + ' · ' : 'Sin referencia de otros vendedores todavía · ') + 'referencia propia: página <b>' + $p(web && web.precio) + '</b> · ML <b>' + $p(r && r.propio) + '</b></span>') + ' <button class="btn sec peq" data-ref style="padding:2px 8px">Consultar</button></div>' +
      '<div style="overflow:auto"><table><tr><th>Por ' + e(pres) + '</th>' + PL.map(p => '<th>' + p[1] + '</th>').join('') + '</tr>' + fila('INSTITUCIONAL', '🏥 Tatamá institucional', Tt.INSTITUCIONAL) + fila('COMERCIAL', '🛍️ Tatamá comercial', Tt.COMERCIAL) + fila('PORTAL', '🏪 Portal droguerías', por) + '</table>' +
      '<table><tr><th>Bodegas</th><th>Particular</th><th>TTP</th><th>Convenio</th></tr>' + (bod + bodPx) + (faltan.length && ed ? '<tr><td colspan="4"><button class="btn sec peq" data-crear>➕ Crear en las otras bodegas (' + faltan.map(x => x.bodega).join(', ') + ')</button></td></tr>' : '') + '</table><table><tr><th colspan="4">En línea (precio por ' + e(pres) + ')</th></tr>' + ext + '</table></div>' +
      '<div class="tpQ"><b>¿Subir también este inventario a Mercado Libre y a la página?</b> <label style="display:inline-flex;gap:4px;margin:0 8px;text-transform:none"><input type="radio" name="so' + l.id + '" value="1"' + (so === true ? ' checked' : '') + (ed ? '' : ' disabled') + '> Sí</label><label style="display:inline-flex;gap:4px;text-transform:none"><input type="radio" name="so' + l.id + '" value="0"' + (so === false || (so == null && inst) ? ' checked' : '') + (ed ? '' : ' disabled') + '> No, solo bodegas físicas</label>' + (so == null && !inst ? ' <span class="tpMal">sin marcar</span>' : '') + '</div>' +
      (cola.length ? '<div class="tpQ"><b>Envíos a página y Mercado Libre</b>' + cola.map(q => '<div style="border-top:1px solid #eef2f6;padding:4px 0">' + (q.resuelto && q.estado !== 'APLICADO' ? '☑️ Resuelto' : ICO[q.estado]) + ' · ' + (CAN[q.canal] || e(q.canal)) + (q.nuevo != null ? ' → <b>' + (/STOCK/.test(q.canal) ? q.nuevo : $p(q.nuevo)) + '</b>' : '') + (q.detalle ? '<small>' + e(q.detalle) + '</small>' : '') +
        (q.resuelto ? (q.resuelto_nota ? '<small>✔ ' + e(q.resuelto_nota) + '</small>' : '') : q.estado === 'ERROR' ? '<div style="display:flex;gap:6px;margin-top:3px"><input data-rq="' + q.id + '" placeholder="¿Qué se hizo?" style="flex:1;width:auto;text-align:left"><button class="btn peq" data-rs="' + q.id + '">Resuelto</button></div>' : '') + '</div>').join('') + '</div>' : '') +
      (ed ? '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><button class="btn peq" data-gp style="background:#24415e">💾 Guardar precios</button>' + (l.precios_ok ? '<b class="tpOk">✅ Procesado</b>' : '<span class="muted" style="font-size:12px">Al guardar se aplica en cada canal; cuando no quede nada pendiente pasa a ✅ Procesado.</span>') + '</div>' : '') + '</div></details>';
    const q = s => z.querySelector(s), det = q('details');
    det.addEventListener('toggle', () => { ctx.abiertos[l.id] = det.open; if (det.open && !r && !ctx.consultado[l.codigo]) { ctx.consultado[l.codigo] = 1; window.TatPanel.referencia(l).then(() => ctx.recargar()).catch(() => {}); } });
    z.querySelectorAll('[data-enl]').forEach(bt => bt.onclick = async () => { const k = bt.dataset.enl, q0 = prompt('Buscar en ' + (k === 'web' ? 'la página' : 'Mercado Libre') + ' (nombre, código MCO, id o código de barras). Deje vacío para quitar el enlace:', String(l.descripcion || '').split(' ').slice(0, 2).join(' ')); if (q0 === null) return;
      try { if (!q0.trim()) { await rpc('prod_enlazar', { p_codigo: l.codigo, p_canal: k, p_id: null }); T('Enlace quitado'); return ctx.recargar(); }
        const L2 = await rpc('prod_buscar_canal', { p_canal: k, p_q: q0.trim() }); if (!L2.length) return T('No encontré nada con eso.', 5000);
        const box = document.createElement('div'); box.className = 'tpQ'; box.innerHTML = '<b>Escoja ' + (k === 'web' ? 'el producto de la página' : 'la publicación de Mercado Libre') + ':</b>' + L2.map(x => '<div style="display:flex;gap:6px;align-items:center;border-top:1px solid #eef2f6;padding:3px 0"><span style="flex:1">' + e(x.nombre) + ' <small>' + e(x.id) + (x.precio ? ' · ' + $p(x.precio) : '') + (x.estado ? ' · ' + e(x.estado) : '') + '</small></span><button class="btn peq" data-pick="' + e(x.id) + '">Enlazar</button></div>').join('') + '<button class="btn sec peq" data-cx style="margin-top:4px">Cancelar</button>';
        bt.closest('td').appendChild(box); box.querySelector('[data-cx]').onclick = () => box.remove();
        box.querySelectorAll('[data-pick]').forEach(pb => pb.onclick = async () => { try { await rpc('prod_enlazar', { p_codigo: l.codigo, p_canal: k, p_id: pb.dataset.pick }); T('🔗 Enlazado'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
      } catch (x) { T(x.message, 6000); } });
    q('[data-ref]').onclick = async ev => { const bt = ev.target; bt.disabled = true; bt.textContent = 'Consultando…'; try { await window.TatPanel.referencia(l); ctx.recargar(); } catch (x) { T(x.message, 8000); bt.disabled = false; bt.textContent = 'Consultar'; } };
    z.querySelectorAll('[data-rs]').forEach(bt => bt.onclick = async () => { const n = z.querySelector('[data-rq="' + bt.dataset.rs + '"]').value; try { await rpc('precios_cola_resolver', { p_id: +bt.dataset.rs, p_nota: n }); T('✔ Novedad resuelta'); ctx.recargar(); } catch (x) { T(x.message, 6000); } });
    if (!ed) return;
    z.querySelectorAll('[name="so' + l.id + '"]').forEach(ra => ra.onchange = async () => {
      const si = ra.value === '1';
      if (si && inst && !confirm('Regla: las cajas de uso institucional no se venden en la farmacia ni en Mercado Libre. ¿Seguro?')) { ctx.recargar(); return; }
      try { await rpc('tatama_linea_online', { p_id: l.id, p_si: si }); l.subir_online = si; T(si ? '⏳ Existencia en cola para Mercado Libre y la página' : 'Solo bodegas físicas'); if (si) window.TatPanel.sync(); ctx.recargar(); } catch (x) { T(x.message, 6000); }
    });
    const cr = q('[data-crear]'); if (cr) cr.onclick = async () => { cr.disabled = true; try { const n2 = await rpc('tatama_crear_bodegas', { p_linea: l.id }); T('➕ Creado en ' + n2 + ' bodega(s), sin existencias. Ya puede ponerle precios.', 6000); ctx.recargar(); } catch (x) { cr.disabled = false; T(x.message, 7000); } };
    q('[data-gp]').onclick = async ev => {
      const bt = ev.target, p = { codigo: l.codigo, nombre: l.descripcion, compra_id: o.id, costo_caja: Math.round(b.cc), und_caja: b.ux, costo_und: Math.round(b.cv), tat: {}, stock: [] };
      ['INSTITUCIONAL', 'COMERCIAL', 'PORTAL'].forEach(k => { const f = z.querySelector('[data-fila="' + k + '"]'), m = {}; f.querySelectorAll('[data-c]').forEach(i => { m[i.dataset.c] = num(i.value) || num(i.placeholder); }); if (k === 'PORTAL') p.portal = m; else p.tat[k] = m; });
      z.querySelectorAll('[data-bod]').forEach(f => { const m = { id: +f.dataset.bod }; f.querySelectorAll('[data-p]').forEach(i => { if (num(i.value)) m[i.dataset.p] = num(i.value); }); p.stock.push(m); });
      p.previos = []; z.querySelectorAll('[data-prev]').forEach(f => { const m = { bodega: f.dataset.prev }; f.querySelectorAll('[data-pp]').forEach(i => { if (num(i.value)) m[i.dataset.pp] = num(i.value); }); if (m.p1 || m.p2 || m.p3) p.previos.push(m); });
      p.cum = l.cum || null; p.contenido = b.cont;
      const w = num(q('[data-x="web"]').value), m = num(q('[data-x="ml"]').value); if (w && w !== num(web && web.precio)) p.web = w; if (m && m !== num(r && r.propio)) p.ml = m;
      const todos = [].concat(...Object.values(p.tat).map(Object.values), Object.values(p.portal));
      if (reg && todos.some(v => v > reg)) return T('⚠️ Precio regulado: ningún precio por ' + pres + ' puede pasar de ' + $p(reg) + '.', 8000);
      bt.disabled = true;
      try { const r2 = await rpc('tatama_panel_guardar', { p }); const ok2 = await rpc('tatama_marcar_guardado', { p_compra: o.id, p_codigo: l.codigo }); if (ok2) T('✅ ' + (l.descripcion || '').slice(0, 40) + ': procesado', 5000); else T('💾 ' + r2.cambios + ' cambio(s)' + (r2.en_cola ? ' · ' + r2.en_cola + ' a página/ML' : ''), 6000); if (r2.en_cola) window.TatPanel.sync(); ctx.recargar(); } catch (x) { bt.disabled = false; T(x.message, 8000); }
    };
  }

  const llamar = async (accion, extra) => { const { data, error } = await sb.functions.invoke('precios-sync', { body: Object.assign({ accion }, extra || {}) }); if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (z) {} throw new Error(m); } if (data && data.ok === false) throw new Error(data.error || 'No se pudo'); return data; };
  window.TatPanel = {
    render,
    referencia: l => llamar('referencia', { codigo: l.codigo, q: String(l.descripcion || '').replace(/\s+/g, ' ').trim() }),
    sync: () => llamar('sincronizar').catch(() => {}),
    faltan(L, Q) { const ac = L.filter(l => l.estado === 'ACEPTADO' && Number(l.recibidas) > 0); return { ver: ac.filter(l => !l.verificado), pre: ac.filter(l => !l.precios_ok), nov: (Q || []).filter(q => q.estado !== 'APLICADO' && !q.resuelto) }; }
  };
})();
