/* AMI SALUD 360 Nube · Módulo de FARMACIA (11 dic 2026)
   Inventario por bodegas 009/010/011/013 desde el espejo de Manager, alertas, faltantes, incidencias SISCAATS,
   temperatura y humedad (enlace al módulo «ambiente») y ventas del día por vendedora (solo gerencia).
   Usa de index.html: sb, YO, $, esc, pesos, toast, hoyISO, irA. Todo queda protegido en la base (funciones farm_*). */
(function () {
  const BOD = { '009': '009 Depósito', '010': '010 Comercial', '011': '011 Dispensación', '013': '013 Tatamá institucional' };
  const F = { vista: 'inv', inv: [], meta: null, al: null, inc: [], tipos: [], cfg: null, t: null, ventas: null };
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const num = n => (Number(n) || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const ger = () => YO && YO.rol === 'GERENCIA';

  function estilos() {
    if (document.getElementById('farmCss')) return;
    const s = document.createElement('style'); s.id = 'farmCss';
    s.textContent = '.fm-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.fm-tabs button{border:1px solid #c9d8d4;background:#fff;border-radius:20px;padding:8px 13px;font-weight:700;cursor:pointer;font-size:13.5px}.fm-tabs button.on{background:var(--v);color:#fff;border-color:var(--v)}' +
      '.fm-t{overflow-x:auto}.fm-t table td,.fm-t table th{white-space:nowrap}.fm-t td.n,.fm-t th.n{text-align:right}.fm-r{background:#fde3e0}.fm-a{background:#fff3dd}.fm-y{background:#fffbe6}' +
      '.fm-pill{display:inline-block;border-radius:10px;padding:1px 8px;font-size:12px;font-weight:700}.fm-pill.r{background:#fde3e0;color:#c0392b}.fm-pill.a{background:#fff3dd;color:#8a5200}.fm-pill.v{background:#e0f5ec;color:#0f6f5c}.fm-pill.g{background:#eef2f1;color:#456}' +
      '.fm-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px}.fm-k div{background:#fff;border:1px solid var(--b);border-radius:14px;padding:10px 12px}.fm-k b{display:block;font-size:21px;color:var(--v)}.fm-k span{font-size:12px;color:var(--g);font-weight:600}.fm-k .r b{color:#c0392b}.fm-k .a b{color:#b36200}' +
      '@media(max-width:640px){.fm-tabs button{flex:1 1 45%;padding:9px 6px}.fm-t table td,.fm-t table th{font-size:12.5px;padding:6px 4px}}';
    document.head.appendChild(s);
  }

  /* v370 (29 dic 2026, orden de Edwin: «lo que sobra porque ya lo tenemos en lo nuevo, elimínalo»). Interruptor REVERSIBLE de lo que ya cubre
     «🏭 Compras y bodega Tatamá»: lista en meta clave «farm_ocultas» (jsonb). Para volver a mostrar todo: update ami360.meta set valor = '[]' where clave = 'farm_ocultas'.
     Claves: pestañas por su código (p. ej. 'rt', 'oc', 'repartir') y partes: 'rt-recibir' (recibir pedido / subir factura en el depósito),
     'oc-recibir' (botón «Llegó, recibir» de la orden), 'oc-visto' (visto bueno de gerencia de la orden: ahora es el panel de precios de Tatamá). Nada se borra. */
  const OCULTAS_DEF = ['rt-recibir', 'oc-recibir', 'oc-visto'];
  let ocCarga = null;
  window.farmOculto = k => (Array.isArray(window.FARM_OCULTAS) ? window.FARM_OCULTAS : OCULTAS_DEF).indexOf(k) >= 0;
  window.farmOcultasCargar = () => ocCarga || (ocCarga = sb.from('meta').select('valor').eq('clave', 'farm_ocultas').maybeSingle().then(r => { const v = r && r.data && r.data.valor; if (Array.isArray(v)) window.FARM_OCULTAS = v; }, () => {}));

  function marco() {
    const sec = $('t-farmacia'); if (!sec) return;
    const cr = !!(window.credPuede && window.credPuede()), clave = YO.rol + '|' + cr + '|' + (window.farmPersona && window.farmPersona()) + '|' + JSON.stringify(window.FARM_OCULTAS || ''); if (sec.dataset.fm === clave) return; sec.dataset.fm = clave;
    let vistas = [['fact', '🧾 Facturar'], ['pagina', '🌐 Pedidos de la página'], ['pml', '🛍️ Pedidos de Mercado Libre'], ['inv', '📦 Inventario']].concat(window.jpPuede && window.jpPuede() ? [['conteo', '📋 Conteo y verificación']].concat(ger() ? [['repartir', '🔁 Repartir a bodegas']] : []) : [], (ger() ? [['tatama', '🏭 Compras y bodega Tatamá']] : []), [['al', '🚨 Alertas'], ['falt', '🛒 Faltantes'], ['oc', '📄 Órdenes de compra'], ['rt', '📥 Recepción técnica y carpeta'], ['invima', '🛡️ INVIMA'], ['fv', '🔬 Farmacovigilancia'], ['inc', '📋 Incidentes'], ['amb', '🌡 Temperatura']], cr ? [['cred', '💳 Créditos'], ['fiado', '👥 Fiado al personal']] : [], window.jpPuede && window.jpPuede() ? [['pjp', '🩺 Dr. Juan Pablo']] : [], [['cli', '⭐ Clientes y ahorro TTP'], ['ven', '💰 Ventas del día']]);
    vistas = vistas.filter(v => !window.farmOculto(v[0])).map(v => v[0] === 'rt' && window.farmOculto('rt-recibir') ? ['rt', '🗂️ Carpeta de recepciones'] : v);
    sec.innerHTML = '<div class="card" style="background:linear-gradient(135deg,#0f6f5c,#13a37f);color:#fff;border:0"><h2 style="margin:0">💊 Farmacia</h2><p style="margin:4px 0 0;opacity:.9" id="fmCarga">Inventario por bodegas 009, 010, 011 y 013 tomado de Manager.</p></div>' +
      '<div class="fm-tabs" id="fmTabs">' + vistas.filter(v => v[0] !== 'ven' || ger()).map(v => '<button data-v="' + v[0] + '">' + v[1] + '</button>').join('') + '</div><div id="fmCuerpo"></div>';
    sec.querySelectorAll('#fmTabs button').forEach(b => b.onclick = () => { F.vista = b.dataset.v; pintar(); });
  }

  async function rpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw new Error(error.message); return data; }

  function cargaTxt() {
    const m = F.meta || (F.al && F.al.meta);
    $('fmCarga').textContent = 'Inventario por bodegas 009, 010, 011 y 013 tomado de Manager' + (m && m.carga ? ' · recalculado ' + m.carga : '') + '. Existencias de la última copia de Manager; «vendidos» es lo facturado en el 360 desde esa copia.';
  }

  async function pintar() {
    document.querySelectorAll('#fmTabs button').forEach(b => b.classList.toggle('on', b.dataset.v === F.vista));
    const c = $('fmCuerpo');
    try {
      if (window.farmExtra && window.farmExtra[F.vista]) return await window.farmExtra[F.vista](c);
      if (F.vista === 'inv') return pintarInv(c);
      if (F.vista === 'al') return await pintarAlertas(c);
      if (F.vista === 'falt') return await pintarFaltantes(c);
      if (F.vista === 'inc') return await pintarInc(c);
      if (F.vista === 'amb') return await pintarAmb(c);
      if (F.vista === 'ven') return await pintarVentas(c);
    } catch (e) { c.innerHTML = '<div class="aviso mal">No se pudo cargar: ' + esc(e.message) + '</div>'; }
  }

  /* ---------- Inventario ---------- */
  function pintarInv(c) {
    if (!$('fmQ')) {
      c.innerHTML = '<div class="card"><div class="grid g4" style="align-items:end"><div style="grid-column:span 2"><label>Buscar por nombre, código de barras, CUM, código o lote</label><input id="fmQ" placeholder="Ej.: acetaminofen, 7703153001377, 46000-4" autocomplete="off"></div>' +
        '<div><label>Bodega</label><select id="fmB"><option value="">Todas</option>' + Object.keys(BOD).map(k => '<option value="' + k + '">' + BOD[k] + '</option>').join('') + '</select></div>' +
        '<div style="display:flex;gap:6px"><button class="btn sec peq" id="fmXls">⬇ Excel</button>' + (ger() ? '<button class="btn sec peq" id="fmRef" title="Recalcular desde la copia de Manager">↻</button>' : '') + '</div></div>' +
        '<p class="muted" style="margin:8px 0 0;font-size:12.5px">Precios: lista 1 particular · lista 2 TTP · lista 3 convenio (solo bodegas 009 y 010).' + (ger() ? ' El costo solo lo ve gerencia.' : '') + '</p></div><div id="fmInvRes"></div>';
      $('fmQ').oninput = () => { clearTimeout(F.t); F.t = setTimeout(buscarInv, 300); };
      $('fmB').onchange = buscarInv;
      $('fmXls').onclick = () => excel('inventario_farmacia_' + hoyISO(), colsInv(), F.inv);
      if ($('fmRef')) $('fmRef').onclick = async () => { $('fmRef').disabled = true; try { const r = await rpc('farm_refrescar'); toast('Inventario recalculado: ' + r.lotes + ' lotes'); F.al = null; buscarInv(); } catch (e) { toast(e.message); } $('fmRef').disabled = false; };
    }
    buscarInv();
  }
  function colsInv() {
    const c = [['bodega', 'Bodega'], ['codigo', 'Código'], ['nombre', 'Producto'], ['laboratorio', 'Laboratorio'], ['barras', 'Cód. barras'], ['cum', 'CUM'], ['invima', 'INVIMA'], ['lote', 'Lote'], ['fvence', 'Vence'], ['existen', 'Existencia']];
    if (ger()) c.push(['costo', 'Costo']);
    return c.concat([['p1', 'Lista 1 particular'], ['p2', 'Lista 2 TTP'], ['p3', 'Lista 3 convenio'], ['ubica', 'Ubicación']]);
  }
  async function buscarInv() {
    const q = ($('fmQ').value || '').trim(), b = $('fmB').value, box = $('fmInvRes');
    box.innerHTML = '<p class="muted">Buscando…</p>';
    const r = await rpc('farm_inventario', { p_q: q, p_bodega: b, p_limite: q ? 400 : 150 });
    F.inv = r.filas || []; F.meta = r.meta; cargaTxt();
    if (!F.inv.length) { box.innerHTML = '<div class="card"><p class="muted">' + (q ? 'No hay resultados para «' + esc(q) + '».' : 'No hay inventario cargado todavía.') + '</p></div>'; return; }
    /* Una fila por producto y bodega; los lotes van en lista desplegable (v280) */
    const G = [], idx = {};
    F.inv.forEach(x => { const k = x.bodega + '|' + x.codigo; if (!(k in idx)) { idx[k] = G.length; G.push({ bodega: x.bodega, codigo: x.codigo, nombre: x.nombre, cum: x.cum, barras: x.barras, laboratorio: x.laboratorio, costo: x.costo, p1: x.p1, p2: x.p2, p3: x.p3, vendido: x.vendido, lotes: [] }); } G[idx[k]].lotes.push(x); });
    G.forEach(g => { g.lotes.sort((a, b) => String(a.fvence || '9999').localeCompare(String(b.fvence || '9999'))); g.total = g.lotes.reduce((s, l) => s + (Number(l.existen) || 0), 0); g.sel = (g.lotes.find(l => Number(l.existen) > 0) || g.lotes[0]); });
    F.grupos = G; if (window.farmPres) await window.farmPres(G.map(g => g.codigo)).catch(() => null); /* v414: precios por caja de los productos por presentación */
    const pF = (g, v) => { const p = /^0(09|10|11)$/.test(g.bodega) && window.farmPresYa(g.codigo); return v == null ? '—' : p ? pesos(Math.round(v * p.ux)) + '<br><small class="muted">' + esc(p.pres.toLowerCase()) + ' x' + p.ux + ' · und. ' + pesos(v) + '</small>' : pesos(v); };
    const clD = d => d == null ? '' : d < 0 ? 'fm-r' : d <= 30 ? 'fm-a' : d <= 90 ? 'fm-y' : '';
    const venceTxt = l => fec(l.fvence) + (l.dias != null && l.dias < 0 ? ' · VENCIDO' : l.dias != null && l.dias <= 90 ? ' · ' + l.dias + ' d' : '');
    box.innerHTML = '<div class="card fm-t"><p class="muted" style="margin:0 0 6px">' + G.length + ' producto(s) · ' + F.inv.length + ' lote(s)' + (q ? '' : ' · escriba para buscar en todo el inventario') + '</p><table><tr><th>Producto</th><th>Bodega</th><th>Lote</th><th>Vence</th><th class="n">Exist. lote</th><th class="n">Total</th>' + (ger() ? '<th class="n">Costo</th>' : '') + '<th class="n">L1 Part.</th><th class="n">L2 TTP</th><th class="n">L3 Conv.</th><th></th></tr>' +
      G.map((g, i) => { const s = g.sel, disp = g.total - (Number(g.vendido) || 0);
        const optL = g.lotes.map((l, j) => '<option value="' + j + '"' + (l === s ? ' selected' : '') + '>' + esc(l.lote || 'sin lote') + ' (' + num(l.existen) + ')</option>').join('');
        const optV = g.lotes.map((l, j) => '<option value="' + j + '"' + (l === s ? ' selected' : '') + '>' + venceTxt(l) + '</option>').join('');
        return '<tr data-g="' + i + '" class="' + clD(s.dias) + '"><td style="white-space:normal;min-width:240px"><span class="ftL">' + window.fotoMed(g.codigo) + '<span class="fmFi" title="Toque para ver la ficha completa" style="cursor:pointer"><b style="text-decoration:underline dotted #13a37f">' + esc(g.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(g.codigo) + (g.cum ? ' · CUM ' + esc(g.cum) : '') + (g.barras ? ' · ' + esc(g.barras) : '') + (g.laboratorio ? ' · ' + esc(g.laboratorio) : '') + '</span></span></span></td><td>' + esc(BOD[g.bodega] || g.bodega) + '</td>' +
          '<td><select class="fmLote" style="min-width:120px">' + optL + '</select></td><td><select class="fmVen" style="min-width:120px">' + optV + '</select></td><td class="n fmEx"><b>' + num(s.existen) + '</b></td>' +
          '<td class="n"><b>' + num(g.total) + '</b>' + (g.vendido ? '<br><small style="color:#c46200">−' + num(g.vendido) + ' apartados (pedidos ML/página)</small><br><small>Disponible <b>' + num(disp) + '</b></small>' : '') + '</td>' +
          (ger() ? '<td class="n">' + (g.costo != null ? pesos(g.costo) : '') + '</td>' : '') + '<td class="n">' + pF(g, g.p1) + '</td><td class="n">' + pF(g, g.p2) + '</td><td class="n">' + pF(g, g.p3) + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sec peq fmFc" title="Ver toda la ficha: códigos, lotes, CUM, INVIMA, ATC, fotos">📇 Ficha</button> <button class="btn sec peq fmEd" title="Agregar o sacar cajas">✏️ Editar</button> <button class="btn sec peq fmKx" title="Ver entradas y salidas">📒 Kardex</button></td></tr>'; }).join('') + '</table></div>';
    box.querySelectorAll('tr[data-g]').forEach(tr => {
      const g = G[+tr.dataset.g], sl = tr.querySelector('.fmLote'), sv = tr.querySelector('.fmVen');
      const cambia = j => { g.sel = g.lotes[j]; sl.value = j; sv.value = j; tr.querySelector('.fmEx').innerHTML = '<b>' + num(g.sel.existen) + '</b>'; tr.className = clD(g.sel.dias); };
      sl.onchange = () => cambia(+sl.value); sv.onchange = () => cambia(+sv.value);
      tr.querySelector('.fmEd').onclick = () => editarLote(g);
      tr.querySelector('.fmKx').onclick = () => verKardex(g.codigo, g.nombre);
      const fi = () => window.farmFicha ? window.farmFicha(g.codigo, g.nombre) : toast('Recargue la página para ver la ficha'); /* v326 */
      tr.querySelector('.fmFc').onclick = fi; tr.querySelector('.fmFi').onclick = fi;
    });
  }

  /* ---------- Editar existencias por lote (queda en el Kardex) ---------- */
  const MOTIVOS = { ENTRADA: ['Recepción técnica (compra)', 'Lote que faltaba en el sistema', 'Sobrante en conteo físico', 'Devolución de cliente', 'Traslado desde otra bodega', 'Otro'], SALIDA: ['Faltante en conteo físico', 'Avería o daño', 'Vencido (baja)', 'Devolución a proveedor', 'Traslado a otra bodega', 'Otro'] };
  function dlg(html) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto'; d.innerHTML = '<div class="card" style="max-width:760px;width:100%;margin:0;max-height:92vh;overflow:auto">' + html + '</div>'; d.onclick = e => { if (e.target === d) d.remove(); }; document.body.appendChild(d); return d; }
  function editarLote(g) {
    const d = dlg('<h3 style="margin:0 0 4px;color:var(--v)">✏️ Ajustar existencias</h3><p class="muted" style="margin:0 0 10px">' + esc(g.nombre) + ' · ' + esc(BOD[g.bodega] || g.bodega) + '</p>' +
      '<div class="grid g2"><div><label>Movimiento</label><select id="ajT"><option value="ENTRADA">➕ Entrada (agregar cajas)</option><option value="SALIDA">➖ Salida (sacar cajas)</option></select></div>' +
      '<div><label>Lote</label><select id="ajL">' + g.lotes.map((l, j) => '<option value="' + j + '"' + (l === g.sel ? ' selected' : '') + '>' + esc(l.lote || 'sin lote') + ' · vence ' + fec(l.fvence) + ' · hay ' + num(l.existen) + '</option>').join('') + '<option value="N">+ Lote nuevo…</option></select></div>' +
      '<div id="ajNL" style="display:none"><label>Número de lote nuevo</label><input id="ajLn" autocomplete="off"></div><div id="ajNV" style="display:none"><label>Vence</label><input type="date" id="ajV"></div>' +
      '<div><label>Cantidad (cajas)</label><input id="ajC" inputmode="numeric" placeholder="Ej.: 2"></div><div><label>Motivo</label><select id="ajM"></select></div>' +
      '<div style="grid-column:1/-1"><label>Detalle (factura, acta, quién avisó…)</label><input id="ajD" autocomplete="off"></div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Queda registrado en el Kardex con su nombre, la hora y el motivo.</p><div id="ajMsg"></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="ajG">Guardar movimiento</button><button class="btn sec" id="ajX">Cancelar</button></div>');
    const motivos = () => { d.querySelector('#ajM').innerHTML = MOTIVOS[d.querySelector('#ajT').value].map(m => '<option>' + m + '</option>').join(''); const nuevo = d.querySelector('#ajL').value === 'N'; d.querySelector('#ajNL').style.display = d.querySelector('#ajNV').style.display = nuevo ? '' : 'none'; };
    d.querySelector('#ajT').onchange = motivos; d.querySelector('#ajL').onchange = motivos; motivos();
    d.querySelector('#ajX').onclick = () => d.remove();
    d.querySelector('#ajG').onclick = async () => {
      const t = d.querySelector('#ajT').value, li = d.querySelector('#ajL').value, nuevo = li === 'N', l = nuevo ? null : g.lotes[+li];
      const cant = Number(String(d.querySelector('#ajC').value).replace(',', '.')), mot = d.querySelector('#ajM').value, det = d.querySelector('#ajD').value.trim();
      const lote = nuevo ? d.querySelector('#ajLn').value.trim() : l.lote, ven = nuevo ? d.querySelector('#ajV').value : null;
      if (!(cant > 0)) return msg('ajMsg', 'Escriba la cantidad.', 'mal');
      if (nuevo && (!lote || !ven)) return msg('ajMsg', 'Escriba el lote nuevo y su vencimiento.', 'mal');
      if (nuevo && t === 'SALIDA') return msg('ajMsg', 'Para sacar cajas escoja un lote que exista.', 'mal');
      if (mot === 'Otro' && det.length < 3) return msg('ajMsg', 'Con «Otro» escriba el detalle.', 'mal');
      if (!confirm((t === 'ENTRADA' ? 'Agregar ' : 'Sacar ') + cant + ' del lote ' + lote + '?')) return;
      d.querySelector('#ajG').disabled = true;
      try { const r = await rpc('farm_ajustar', { p_bodega: g.bodega, p_codigo: g.codigo, p_lote: lote, p_fvence: ven || null, p_tipo: t, p_cantidad: cant, p_motivo: mot, p_detalle: det || null }); toast('Listo: lote ' + r.lote + ' pasó de ' + num(r.antes) + ' a ' + num(r.despues)); d.remove(); buscarInv(); }
      catch (e) { d.querySelector('#ajG').disabled = false; msg('ajMsg', esc(e.message), 'mal'); }
    };
  }

  /* ---------- Kardex del producto ---------- */
  async function verKardex(codigo, nombre) {
    const d = dlg('<p class="muted">Cargando el Kardex…</p>');
    try {
      const r = await rpc('farm_kardex', { p_codigo: codigo }), M = r.movs || [], c = d.firstChild;
      const lotes = (r.lotes || []).map(l => esc(BOD[l.bodega] || l.bodega) + ' · lote ' + esc(l.lote || '-') + ' · vence ' + fec(l.fvence) + ' · <b>' + num(l.existen) + '</b>').join('<br>');
      const clase = { VENTA: 'r', AJUSTE: 'a', CONTEO: 'g', ENTRADA: 'v', TRASLADO: 'g', VERIFICADO: 'v' }; /* v393: ✔ VERIFICADO es renglón informativo, no mueve saldo */
      c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><div><h3 style="margin:0;color:var(--v)">📒 Kardex</h3><p class="muted" style="margin:2px 0 0">' + esc(nombre || r.nombre || codigo) + ' · ' + esc(codigo) + '</p></div><div style="display:flex;gap:6px"><button class="btn sec peq" id="kxX">⬇ Excel</button><button class="btn sec peq" id="kxC">✕</button></div></div>' +
        (window.fichaCabecera ? window.fichaCabecera(codigo, nombre || r.nombre) : '') + /* v326: foto del producto en el Kardex */
        '<div class="aviso info" style="margin:10px 0;font-size:13px">' + (lotes || 'Sin lotes') + '</div>' +
        '<div class="fm-t"><table><tr><th>Fecha y hora</th><th>Movimiento</th><th>Documento</th><th>Detalle / motivo</th><th>Bodega · lote</th><th class="n">Entra</th><th class="n">Sale</th><th>Quién</th></tr>' +
        (M.length ? M.map(m => '<tr><td>' + esc(new Date(m.en).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' })) + '</td><td><span class="fm-pill ' + (clase[m.clase] || 'g') + '">' + esc(m.doc_tipo) + '</span></td><td>' + esc(m.doc || '') + '</td><td style="white-space:normal;min-width:160px">' + esc(m.detalle || '') + '</td><td>' + esc([m.bodega, m.lote].filter(Boolean).join(' · ')) + '</td><td class="n">' + (m.ent != null ? '<b style="color:#0f6f5c">+' + num(m.ent) + '</b>' : '') + '</td><td class="n">' + (m.sal != null ? '<b style="color:#c0392b">−' + num(m.sal) + '</b>' : '') + '</td><td style="font-size:12.5px">' + esc(m.por || '') + '</td></tr>').join('') : '<tr><td colspan="8" class="muted">Sin movimientos registrados.</td></tr>') + '</table></div>';
      if (window.fotosCargar && !window.fotoDato(codigo)) window.fotosCargar().then(() => { const h = c.querySelector('.ft.g.sin'); const f = window.fotoDato(codigo); if (h && f && f.url && !f.duda) h.outerHTML = window.fotoMed(codigo, 'g'); });
      c.querySelector('#kxC').onclick = () => d.remove();
      c.querySelector('#kxX').onclick = () => excel('kardex_' + codigo + '_' + hoyISO(), [['en', 'Fecha'], ['doc_tipo', 'Movimiento'], ['doc', 'Documento'], ['detalle', 'Detalle'], ['bodega', 'Bodega'], ['lote', 'Lote'], ['ent', 'Entra'], ['sal', 'Sale'], ['por', 'Quién']], M);
    } catch (e) { d.firstChild.innerHTML = '<div class="aviso mal">' + esc(e.message) + '</div>'; }
  }
  window.farmKardex = verKardex;

  /* ---------- Alertas ---------- */
  async function alertas(forzar) { if (!F.al || forzar) F.al = await rpc('farm_alertas'); cargaTxt(); return F.al; }
  async function pintarAlertas(c) {
    c.innerHTML = '<p class="muted">Cargando alertas…</p>';
    const a = await alertas(), k = a.kpis || {};
    const V = a.vencimientos || [], grupo = r => V.filter(x => x.rango === r);
    const filaV = x => '<tr class="' + (x.rango === 'VENCIDO' ? 'fm-r' : x.rango === '30' ? 'fm-a' : '') + '"><td style="white-space:normal;min-width:200px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.codigo) + (x.cum ? ' · CUM ' + esc(x.cum) : '') + '</span></td><td>' + esc(BOD[x.bodega] || x.bodega) + '</td><td>' + esc(x.lote) + '</td><td>' + fec(x.fvence) + '</td><td class="n">' + (x.dias < 0 ? 'hace ' + (-x.dias) : x.dias) + ' d</td><td class="n">' + num(x.existen) + '</td>' + (ger() ? '<td class="n">' + pesos(x.valor_costo) + '</td>' : '') + '</tr>';
    const tablaV = (L, t) => '<div class="card fm-t"><h3 style="margin:0 0 8px;color:var(--v)">' + t + ' <span class="muted" style="font-weight:400">(' + L.length + ')</span></h3>' + (L.length ? '<table><tr><th>Producto</th><th>Bodega</th><th>Lote</th><th>Vence</th><th class="n">Días</th><th class="n">Exist.</th>' + (ger() ? '<th class="n">Valor costo</th>' : '') + '</tr>' + L.map(filaV).join('') + '</table>' : '<p class="muted">Ninguno.</p>') + '</div>';
    const filaR = x => '<tr><td style="white-space:normal;min-width:200px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.codigo) + (x.ult_venta ? ' · última venta ' + fec(x.ult_venta) : '') + '</span></td><td class="n">' + num(x.cant90) + '</td><td class="n">' + num(x.prom_dia) + '</td><td class="n">' + num(x.existen_total) + '</td><td class="n">' + x.reorden + '</td><td class="n"><b>' + x.sugerido + '</b></td></tr>';
    const tablaR = (L, t) => '<div class="card fm-t"><h3 style="margin:0 0 8px;color:var(--v)">' + t + ' <span class="muted" style="font-weight:400">(' + L.length + ')</span></h3>' + (L.length ? '<table><tr><th>Producto</th><th class="n">Vendido 90 d</th><th class="n">Prom./día</th><th class="n">Existencia</th><th class="n">Punto reorden</th><th class="n">Pedir</th></tr>' + L.map(filaR).join('') + '</table>' : '<p class="muted">Ninguno.</p>') + '</div>';
    c.innerHTML = '<div class="fm-k"><div class="' + (k.vencidos ? 'r' : '') + '"><span>⛔ Lotes vencidos con existencia</span><b>' + (k.vencidos || 0) + '</b></div><div class="' + (k.v30 ? 'a' : '') + '"><span>⏳ Vencen en 30 días</span><b>' + (k.v30 || 0) + '</b></div><div><span>Vencen en 31–60 días</span><b>' + (k.v60 || 0) + '</b></div><div><span>Vencen en 61–90 días</span><b>' + (k.v90 || 0) + '</b></div><div class="' + (k.agotados ? 'r' : '') + '"><span>🚫 Agotados que se venden</span><b>' + (k.agotados || 0) + '</b></div><div class="' + (k.bajos ? 'a' : '') + '"><span>📉 Stock bajo</span><b>' + (k.bajos || 0) + '</b></div><div><span>Productos / lotes</span><b>' + (k.productos || 0) + ' / ' + (k.lotes || 0) + '</b></div>' + (ger() && k.valor_costo != null ? '<div><span>Inventario a costo</span><b>' + pesos(k.valor_costo) + '</b></div>' : '') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn sec peq" id="fmXlsV">⬇ Excel vencimientos</button><button class="btn sec peq" id="fmXlsT">⬇ Excel más vendidos</button></div>' +
      (grupo('VENCIDO').length ? '<div class="aviso mal">⛔ Hay ' + grupo('VENCIDO').length + ' lote(s) vencidos con existencia: sepárelos, márquelos «NO DISPENSAR» y registre la baja.</div>' : '') +
      tablaV(grupo('VENCIDO'), '⛔ Vencidos') + tablaV(grupo('30'), '⏳ Vencen en 30 días o menos') + tablaV(grupo('60'), 'Vencen entre 31 y 60 días') + tablaV(grupo('90'), 'Vencen entre 61 y 90 días') +
      tablaR(a.agotados || [], '🚫 Agotados (se vendieron en los últimos 90 días y no hay existencia)') + tablaR(a.bajos || [], '📉 Stock bajo (en o por debajo del punto de reorden)') +
      '<div class="card fm-t"><h3 style="margin:0 0 8px;color:var(--v)">🏆 Más vendidos · últimos 90 días</h3><table><tr><th>#</th><th>Producto</th><th class="n">Unidades</th><th class="n">Días con venta</th><th class="n">Prom./día</th><th class="n">Existencia</th></tr>' + (a.top || []).map((x, i) => '<tr><td>' + (i + 1) + '</td><td style="white-space:normal;min-width:200px">' + esc(x.nombre) + '</td><td class="n"><b>' + num(x.cant90) + '</b></td><td class="n">' + x.dias_venta + '</td><td class="n">' + num(x.prom_dia) + '</td><td class="n">' + num(x.existen_total) + '</td></tr>').join('') + '</table>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Punto de reorden sugerido = promedio diario de venta × 22 días (15 de entrega + 7 de seguridad). Cantidad a pedir = 45 días de venta − existencia (bodegas 009, 010 y 011).</p></div>';
    $('fmXlsV').onclick = () => excel('vencimientos_' + hoyISO(), [['rango', 'Rango'], ['bodega', 'Bodega'], ['codigo', 'Código'], ['nombre', 'Producto'], ['cum', 'CUM'], ['lote', 'Lote'], ['fvence', 'Vence'], ['dias', 'Días'], ['existen', 'Existencia']].concat(ger() ? [['valor_costo', 'Valor a costo']] : []), V);
    $('fmXlsT').onclick = () => excel('mas_vendidos_' + hoyISO(), [['codigo', 'Código'], ['nombre', 'Producto'], ['cant90', 'Unidades 90 días'], ['dias_venta', 'Días con venta'], ['prom_dia', 'Promedio diario'], ['existen_total', 'Existencia']], a.top || []);
  }

  async function pintarFaltantes(c) {
    c.innerHTML = '<p class="muted">Cargando…</p>';
    const a = await alertas();
    const L = (a.agotados || []).map(x => Object.assign({ estado: 'AGOTADO' }, x)).concat((a.bajos || []).map(x => Object.assign({ estado: 'BAJO' }, x)));
    c.innerHTML = '<div class="card fm-t"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><h3 style="margin:0;color:var(--v)">🛒 Lista de faltantes para comprar</h3><p class="muted" style="margin:4px 0 0">Agotados y con stock bajo, con la cantidad sugerida según las ventas de los últimos 90 días.</p></div><div style="display:flex;gap:6px"><button class="btn sec peq" id="fmXlsF">⬇ Excel</button><button class="btn sec peq" id="fmImpF">🖨 Imprimir</button></div></div>' +
      (L.length ? '<table style="margin-top:10px"><tr><th>Estado</th><th>Producto</th><th class="n">Existencia</th><th class="n">Vendido 90 d</th><th class="n">Pedir</th><th>Incidencia</th></tr>' + L.map((x, i) => '<tr><td><span class="fm-pill ' + (x.estado === 'AGOTADO' ? 'r' : 'a') + '">' + x.estado + '</span></td><td style="white-space:normal;min-width:200px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.codigo) + '</span></td><td class="n">' + num(x.existen_total) + '</td><td class="n">' + num(x.cant90) + '</td><td class="n"><b>' + x.sugerido + '</b></td><td><button class="btn sec peq" data-inc="' + i + '">+ Registrar</button></td></tr>').join('') + '</table>' : '<p class="muted">No hay faltantes según las ventas de los últimos 90 días.</p>') + '</div>';
    $('fmXlsF').onclick = () => excel('faltantes_' + hoyISO(), [['estado', 'Estado'], ['codigo', 'Código'], ['nombre', 'Producto'], ['existen_total', 'Existencia'], ['cant90', 'Vendido 90 días'], ['prom_dia', 'Promedio diario'], ['reorden', 'Punto de reorden'], ['sugerido', 'Cantidad a pedir']], L);
    $('fmImpF').onclick = () => imprimir('Faltantes para comprar · ' + fec(hoyISO()), '<table><tr><th>Estado</th><th>Código</th><th>Producto</th><th>Exist.</th><th>Pedir</th></tr>' + L.map(x => '<tr><td>' + x.estado + '</td><td>' + esc(x.codigo) + '</td><td>' + esc(x.nombre) + '</td><td>' + num(x.existen_total) + '</td><td><b>' + x.sugerido + '</b></td></tr>').join('') + '</table>');
    c.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const x = L[+b.dataset.inc]; F.vista = 'inc'; F.pre = { codigo: x.codigo, producto: x.nombre }; pintar(); });
  }

  /* ---------- Incidencias SISCAATS ---------- */
  async function pintarInc(c) {
    if (!F.cfg) { const { data } = await sb.from('meta').select('valor').eq('clave', 'siscaats').maybeSingle(); F.cfg = (data && data.valor) || { tipos: [] }; F.tipos = F.cfg.tipos || []; }
    const { data, error } = await sb.from('farm_incidencias').select('*').order('fecha', { ascending: false }).order('id', { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    F.inc = data || [];
    const tipoTxt = k => (F.tipos.find(t => t.k === k) || { t: k }).t;
    const pre = F.pre || {}; F.pre = null;
    c.innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">📋 Incidencias de abastecimiento · base SISCAATS</h3><p class="muted" style="margin:0 0 10px;font-size:13px">Resolución 1763 de 2026. Registre cada vez que un medicamento no se consiga, llegue incompleto o tarde. Formato provisional: se ajusta cuando se conozca el formato oficial (capacitación del 14 de diciembre).</p>' +
      '<div class="grid g3"><div><label>Fecha</label><input type="date" id="fiF" value="' + hoyISO() + '" max="' + hoyISO() + '"></div><div style="grid-column:span 2"><label>Producto (buscar en inventario)</label><input id="fiP" list="fiPL" placeholder="Nombre del medicamento" value="' + esc(pre.producto || '') + '"><datalist id="fiPL"></datalist></div>' +
      '<div><label>Código Manager</label><input id="fiC" value="' + esc(pre.codigo || '') + '"></div><div><label>CUM</label><input id="fiCum"></div><div><label>Presentación</label><input id="fiPres"></div>' +
      '<div><label>Tipo de incidencia</label><select id="fiT">' + F.tipos.map(t => '<option value="' + esc(t.k) + '">' + esc(t.t) + '</option>').join('') + '</select></div><div><label>Proveedor</label><input id="fiProv"></div><div><label>Laboratorio</label><input id="fiLab"></div>' +
      '<div><label>Cantidad pedida</label><input id="fiCp" inputmode="decimal"></div><div><label>Cantidad recibida</label><input id="fiCr" inputmode="decimal"></div><div></div>' +
      '<div style="grid-column:1/-1"><label>Qué pasó</label><textarea id="fiD" rows="2"></textarea></div><div style="grid-column:1/-1"><label>Acciones tomadas (alternativa, otro proveedor, aviso al médico/paciente…)</label><textarea id="fiA" rows="2"></textarea></div></div>' +
      '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="fiG">Guardar incidencia</button><button class="btn sec" id="fiX">⬇ Excel para SISCAATS</button></div><div id="fiMsg"></div></div>' +
      '<div class="card fm-t"><h3 style="margin:0 0 8px;color:var(--v)">Registradas <span class="muted" style="font-weight:400">(' + F.inc.length + ')</span></h3>' + (F.inc.length ? '<table><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th>Proveedor</th><th>Acciones</th><th>Estado</th><th>Registró</th>' + (ger() ? '<th></th>' : '') + '</tr>' + F.inc.map(x => '<tr><td>' + fec(x.fecha) + '</td><td style="white-space:normal;min-width:180px"><b>' + esc(x.producto) + '</b><br><span class="muted" style="font-size:12px">' + esc([x.codigo, x.cum && 'CUM ' + x.cum].filter(Boolean).join(' · ')) + '</span></td><td>' + esc(tipoTxt(x.tipo)) + '</td><td>' + esc(x.proveedor || '') + '</td><td style="white-space:normal;min-width:180px;font-size:13px">' + esc(x.acciones || '') + '</td><td><span class="fm-pill ' + (x.estado === 'CERRADA' ? 'v' : 'a') + '">' + esc(x.estado) + '</span>' + (x.reportado_siscaats ? ' <span class="fm-pill g">Reportada</span>' : '') + '</td><td style="font-size:12.5px">' + esc(x.registrado_por || '') + '</td>' + (ger() ? '<td><select data-est="' + x.id + '"><option value="">Cambiar…</option><option value="EN_GESTION">En gestión</option><option value="CERRADA">Cerrar</option><option value="REP">Marcar reportada</option><option value="DEL">Borrar</option></select></td>' : '') + '</tr>').join('') + '</table>' : '<p class="muted">Aún no hay incidencias registradas.</p>') + '</div>';
    $('fiP').oninput = () => { clearTimeout(F.t); F.t = setTimeout(async () => { const q = $('fiP').value.trim(); if (q.length < 3) return; try { const r = await rpc('farm_inventario', { p_q: q, p_bodega: '', p_limite: 30 }); const vis = {}; $('fiPL').innerHTML = (r.filas || []).filter(x => !vis[x.codigo] && (vis[x.codigo] = 1)).map(x => '<option value="' + esc(x.nombre) + '" data-c="' + esc(x.codigo) + '" data-cum="' + esc(x.cum || '') + '">').join(''); const m = (r.filas || []).find(x => x.nombre === q); if (m) { $('fiC').value = m.codigo; $('fiCum').value = m.cum || ''; $('fiLab').value = m.laboratorio || ''; } } catch (e) {} }, 300); };
    $('fiG').onclick = async () => {
      const reg = { fecha: $('fiF').value, producto: $('fiP').value.trim(), codigo: $('fiC').value.trim() || null, cum: $('fiCum').value.trim() || null, presentacion: $('fiPres').value.trim() || null, tipo: $('fiT').value, proveedor: $('fiProv').value.trim() || null, laboratorio: $('fiLab').value.trim() || null, cantidad_pedida: $('fiCp').value ? Number($('fiCp').value.replace(',', '.')) : null, cantidad_recibida: $('fiCr').value ? Number($('fiCr').value.replace(',', '.')) : null, descripcion: $('fiD').value.trim() || null, acciones: $('fiA').value.trim() || null, registrado_por: YO.nombre, registrado_auth: YO.auth_id };
      if (reg.producto.length < 3) return msg('fiMsg', 'Escriba el producto.', 'mal');
      $('fiG').disabled = true; const { error } = await sb.from('farm_incidencias').insert(reg); $('fiG').disabled = false;
      if (error) return msg('fiMsg', 'No se pudo guardar: ' + esc(error.message), 'mal');
      toast('Incidencia registrada'); pintarInc(c);
    };
    $('fiX').onclick = () => { const cols = (F.cfg.columnas_exportacion || ['fecha', 'producto', 'tipo']).map(k => [k, k.replace(/_/g, ' ').toUpperCase()]); excel('SISCAATS_incidencias_' + hoyISO(), cols, F.inc.map(x => Object.assign({}, x, { tipo: tipoTxt(x.tipo), reportado_siscaats: x.reportado_siscaats ? 'SÍ' : 'NO' }))); };
    c.querySelectorAll('[data-est]').forEach(s => s.onchange = async () => {
      const id = +s.dataset.est, v = s.value; if (!v) return; let r;
      if (v === 'DEL') { if (!confirm('¿Borrar esta incidencia? No se puede deshacer.')) { s.value = ''; return; } r = await sb.from('farm_incidencias').delete().eq('id', id); }
      else if (v === 'REP') r = await sb.from('farm_incidencias').update({ reportado_siscaats: true, fecha_reporte: hoyISO() }).eq('id', id);
      else r = await sb.from('farm_incidencias').update({ estado: v, fecha_cierre: v === 'CERRADA' ? hoyISO() : null }).eq('id', id);
      if (r.error) toast(r.error.message); pintarInc(c);
    });
  }

  /* ---------- Temperatura y humedad (módulo «ambiente») ---------- */
  async function pintarAmb(c) {
    const h = hoyISO();
    const { data, error } = await sb.from('amb_registros').select('fecha,hora,turno,temp,hr,nev,fuera,resp').eq('sede', 'FARMACIA_IPS').gte('fecha', new Date(Date.now() - 5 * 3600e3 - 6 * 864e5).toISOString().slice(0, 10)).order('fecha', { ascending: false }).order('hora', { ascending: false });
    if (error) throw new Error(error.message);
    const L = data || [], hoy = L.filter(x => x.fecha === h), am = hoy.find(x => x.turno === 'AM'), pm = hoy.find(x => x.turno === 'PM');
    const est = (x, t) => '<div class="' + (x ? (x.fuera ? 'a' : '') : 'r') + '"><span>' + t + '</span><b>' + (x ? esc(x.hora) + ' · ' + x.temp + ' °C / ' + x.hr + ' %' : 'Falta') + '</b></div>';
    c.innerHTML = '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">🌡 Temperatura y humedad · Farmacia IPS</h3><p class="muted" style="margin:0 0 10px">Dos registros al día (mañana y tarde). Rango: 15–30 °C, humedad 35–70 %, nevera 2–8 °C.</p>' +
      '<div class="fm-k">' + est(am, 'Mañana (AM)') + est(pm, 'Tarde (PM)') + '</div>' + (typeof puedeVer === 'function' && puedeVer('ambiente') ? '<button class="btn" id="fmAmb">Registrar ahora</button>' : '<p class="muted">Su cargo no tiene acceso al registro.</p>') + '</div>' +
      '<div class="card fm-t"><h3 style="margin:0 0 8px;color:var(--v)">Últimos 7 días</h3>' + (L.length ? '<table><tr><th>Fecha</th><th>Turno</th><th>Hora</th><th class="n">Temp.</th><th class="n">Humedad</th><th class="n">Nevera</th><th>Fuera de rango</th><th>Responsable</th></tr>' + L.map(x => '<tr class="' + (x.fuera ? 'fm-a' : '') + '"><td>' + fec(x.fecha) + '</td><td>' + esc(x.turno || '') + '</td><td>' + esc(x.hora) + '</td><td class="n">' + x.temp + ' °C</td><td class="n">' + x.hr + ' %</td><td class="n">' + (x.nev != null ? x.nev + ' °C' : '') + '</td><td>' + esc(x.fuera || '') + '</td><td>' + esc(x.resp || '') + '</td></tr>').join('') + '</table>' : '<p class="muted">Sin registros en los últimos 7 días.</p>') + '</div>';
    if ($('fmAmb')) $('fmAmb').onclick = () => irA('ambiente');
  }

  /* ---------- Ventas del día por vendedora (gerencia) ---------- */
  async function pintarVentas(c) {
    if (!ger()) { c.innerHTML = '<div class="aviso info">Solo gerencia.</div>'; return; }
    const f = F.fv || new Date(Date.now() - 5 * 3600e3 - 864e5).toISOString().slice(0, 10);
    c.innerHTML = '<div class="card"><div class="grid g3" style="align-items:end"><div><label>Día</label><input type="date" id="fvF" value="' + f + '" max="' + hoyISO() + '"></div><div></div><div><button class="btn sec peq" id="fvX">⬇ Excel</button></div></div><div id="fvRes" style="margin-top:10px"><p class="muted">Cargando…</p></div></div>';
    $('fvF').onchange = () => { F.fv = $('fvF').value; pintarVentas(c); };
    const r = await rpc('farm_ventas_dia', { p_fecha: f }); const L = r.filas || [];
    const tot = k => L.reduce((s, x) => s + (Number(x[k]) || 0), 0);
    $('fvRes').innerHTML = '<p class="muted" style="margin:0 0 8px;font-size:12.5px">Datos de Manager hasta ' + esc(String(r.corte || '').replace('T', ' ').slice(0, 16)) + '. FVE = facturas de la IPS (cajero según pagodet). ING = Famisalud (no entran a la caja).</p>' +
      (L.length ? '<div class="fm-t"><table><tr><th>Vendedora</th><th>Tipo</th><th class="n">Facturas</th><th class="n">Medicamentos</th><th class="n">Servicios médicos</th><th class="n">Total</th></tr>' + L.map(x => '<tr><td><b>' + esc(x.vendedora) + '</b></td><td>' + x.tipo + '</td><td class="n">' + x.facturas + '</td><td class="n">' + pesos(x.medicamentos) + '</td><td class="n">' + pesos(x.servicios) + '</td><td class="n"><b>' + pesos(x.total) + '</b></td></tr>').join('') + '<tr><th colspan="2">Total</th><th class="n">' + tot('facturas') + '</th><th class="n">' + pesos(tot('medicamentos')) + '</th><th class="n">' + pesos(tot('servicios')) + '</th><th class="n">' + pesos(tot('total')) + '</th></tr></table></div>' : '<p class="muted">Sin ventas registradas en Manager para ese día.</p>');
    $('fvX').onclick = () => excel('ventas_farmacia_' + f, [['vendedora', 'Vendedora'], ['tipo', 'Tipo'], ['facturas', 'Facturas'], ['medicamentos', 'Medicamentos'], ['servicios', 'Servicios médicos'], ['total', 'Total']], L);
  }

  /* ---------- Utilidades: Excel (.xls que abre Excel) e impresión ---------- */
  function excel(nombre, cols, filas) {
    const h = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><tr>' + cols.map(c => '<th style="background:#0f6f5c;color:#fff">' + esc(c[1]) + '</th>').join('') + '</tr>' +
      (filas || []).map(f => '<tr>' + cols.map(c => { const v = f[c[0]]; return '<td' + (typeof v === 'number' ? ' style="mso-number-format:0"' : ' style="mso-number-format:\\@"') + '>' + esc(v == null ? '' : v) + '</td>'; }).join('') + '</tr>').join('') + '</table></body></html>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + h], { type: 'application/vnd.ms-excel' })); a.download = nombre + '.xls'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function imprimir(titulo, cuerpo) {
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>body{font-family:system-ui,Arial;margin:24px;color:#18322c}h1{color:#0f6f5c;font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{border-bottom:1px solid #ddd;padding:5px;text-align:left;font-size:12px}</style></head><body><h1>AMI SALUD IPS · ' + esc(titulo) + '</h1><p style="font-size:12px">NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas</p>' + cuerpo + '<script>window.onload=()=>print()<\/script></body></html>'); w.document.close();
  }
  window.amiExcel = window.amiExcel || excel; window.amiImprimir = window.amiImprimir || imprimir;


  /* v281 · Ordenar listas (inventario, faltantes, alertas, compras…) en orden alfabético */
  function ordenTabla(tb) {
    if (tb.dataset.ord) return; const hs = [...tb.querySelectorAll('tr:first-child th')]; const ci = hs.findIndex(h => /producto/i.test(h.textContent)); if (ci < 0) return;
    const filas = () => [...tb.querySelectorAll('tr')].filter(r => !r.querySelector('th') && r.children.length > ci); if (filas().length < 3) return;
    tb.dataset.ord = 1; const orig = filas(); let modo = 'AZ'; try { modo = localStorage.getItem('amiOrdenLista') || 'AZ'; } catch (x) {}
    const w = document.createElement('div'); w.style.cssText = 'display:flex;gap:8px;align-items:center;margin:0 0 6px'; w.innerHTML = '<label style="margin:0;font-size:13px">Ordenar</label><select style="width:auto;padding:4px 8px;font-size:13px"><option value="AZ">Alfabético A → Z</option><option value="ZA">Alfabético Z → A</option><option value="X">Como viene</option></select>';
    tb.parentNode.insertBefore(w, tb); const sel = w.querySelector('select'); sel.value = modo;
    const txt = r => { const c = r.children[ci], b = c && (c.querySelector('b') || c); return (b ? b.textContent : '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); };
    const pon = () => { const L = sel.value === 'X' ? orig.slice() : filas().sort((a, b) => txt(a).localeCompare(txt(b), 'es') * (sel.value === 'ZA' ? -1 : 1)); const pie = [...tb.querySelectorAll('tr')].filter(r => r.querySelector('th') && r !== tb.querySelector('tr')); const cuerpo = L[0] ? L[0].parentNode : tb; L.forEach(r => cuerpo.appendChild(r)); pie.forEach(r => r.parentNode.appendChild(r)); };
    sel.onchange = () => { try { localStorage.setItem('amiOrdenLista', sel.value); } catch (x) {} pon(); }; if (sel.value !== 'X') pon();
  }
  let ordT; new MutationObserver(() => { clearTimeout(ordT); ordT = setTimeout(() => { const c = document.getElementById('fmCuerpo'); if (c) c.querySelectorAll('table').forEach(ordenTabla); }, 120); }).observe(document.body, { childList: true, subtree: true });
  window.farmAbrir = v => { F.vista = v; irA('farmacia'); };
  window.farmEntrar = async function () { estilos(); await window.farmOcultasCargar(); marco(); if (!document.querySelector('#fmTabs button[data-v="' + F.vista + '"]')) F.vista = 'inv'; pintar(); };
  /* Si la pestaña ya estaba abierta antes de que cargara este archivo */
  setTimeout(() => { const el = document.getElementById('t-farmacia'); if (el && !el.classList.contains('oculto') && typeof YO !== 'undefined' && YO) window.farmEntrar(); }, 0);
})();
