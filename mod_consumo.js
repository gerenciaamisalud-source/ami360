/* AMI SALUD 360 Nube · SALIDA DE INSUMOS PARA LA CLÍNICA · CONSUMO INTERNO (v430 · 30 dic 2026 · orden de gerencia, cm_ordenes 132)
   Lo que sale de la farmacia para el gasto propio de la clínica (algodón, guantes, jeringas, pañitos, toma de muestras…):
   NO se factura, pero queda la salida con producto, lote, cantidad, funcionario que lo recibió, servicio, quién lo entregó,
   fecha y nota; descuenta el inventario por lote (FEFO, con kardex) y gerencia lo ve valorizado a costo.
   - Farmacia (María Danelly, Jessica): cuadro «🏥 Salida de insumos para la clínica» en los cuadros de Farmacia (se agrega solo
     envolviendo window.farmTop; no toca mod_farm2.js).
   - Gerencia: tarjeta en Mi espacio (envuelve cargarMi, igual que mod_cmproc.js) con «Registrar salida» y «📊 Consumo de la clínica»:
     gasto por mes, servicio, funcionario y producto; cada cuántos días pide cada servicio y alertas de consumo fuera de lo normal.
   - También queda window.farmExtra.consumo por si luego se agrega como pestaña de Farmacia.
   Base (SQL v430): rpc consumo_registrar, consumo_anular, consumo_listar, consumo_reporte, consumo_personal; búsqueda con farm_inventario.
   Usa de index.html: sb, YO, esc, pesos, toast, hoyISO. */
(function () {
  if (window.consumoVista) return;
  const e = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const $p = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(Number(v) || 0).toLocaleString('es-CO'));
  const T = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10));
  const fe = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const n0 = v => (Number(v) || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const enVista = () => !!(window.czVista && window.czVista());
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA' && !enVista();
  const puede = () => ger() || !!(window.farmPersona && window.farmPersona());
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'ci-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const mesTxt = m => { const [a, b] = String(m).split('-'); return ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+b - 1] + ' ' + a; };
  const BOD = { '009': '009 Depósito', '010': '010 Comercial', '011': '011 Dispensación' };
  const SERV = [['CONSULTA', 'Consulta'], ['LABORATORIO', 'Toma de muestras / laboratorio'], ['PROCEDIMIENTOS', 'Procedimientos'], ['CITOLOGIAS', 'Citologías'], ['ENFERMERIA', 'Enfermería'], ['ASEO', 'Aseo'], ['ADMINISTRACION', 'Administración'], ['OTRO', 'Otro']];
  const servTxt = k => (SERV.find(s => s[0] === k) || [k, k])[1];

  /* Estado */
  const C = { tab: 'reg', per: null, carrito: [], res: [], t: null, n: 0, mes: hoy().slice(0, 7), lista: null, rep: null, desde: null, hasta: null, uid: uid() };

  function css() {
    if (document.getElementById('ciCss')) return;
    const s = document.createElement('style'); s.id = 'ciCss';
    s.textContent = '.ci-fondo{position:fixed;inset:0;background:#05221ccc;z-index:9000;overflow:auto;padding:14px}.ci-caja{max-width:1100px;margin:0 auto;background:var(--fondo,#f4f8f7);border-radius:22px;padding:14px}' +
      '.ci-hero{background:linear-gradient(135deg,#0b4f43,#0f6f5c 55%,#13a37f);color:#fff;border-radius:18px;padding:16px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.ci-hero h2{margin:0;font-size:22px}.ci-hero p{margin:2px 0 0;opacity:.9;font-size:13.5px}.ci-hero .ci-x{margin-left:auto;background:#ffffff22;color:#fff;border:1px solid #ffffff66;border-radius:12px;padding:8px 14px;font-weight:700;cursor:pointer}' +
      '.ci-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.ci-tabs button{border:1px solid #c9d8d4;background:#fff;border-radius:20px;padding:8px 13px;font-weight:700;cursor:pointer;font-size:13.5px}.ci-tabs button.on{background:var(--v,#0f6f5c);color:#fff;border-color:var(--v,#0f6f5c)}' +
      '.ci-res{max-height:300px;overflow:auto;border:1px solid #dfe7e4;border-radius:10px;margin-top:6px;background:#fff}.ci-res .ci-p{padding:8px 10px;border-bottom:1px solid #eef3f1;font-size:13.5px}.ci-res .ci-l{display:inline-block;margin:4px 6px 0 0;border:1px solid #c9d8d4;border-radius:10px;padding:3px 9px;cursor:pointer;background:#f6fbf9;font-size:12.5px}.ci-res .ci-l:hover{background:#e0f5ec}.ci-res .ci-l.ven{opacity:.5;cursor:not-allowed;text-decoration:line-through}.ci-res .ci-l.fefo{background:#0f6f5c;color:#fff;border-color:#0f6f5c}' +
      '.ci-t{overflow-x:auto}.ci-t table{width:100%;border-collapse:collapse}.ci-t td,.ci-t th{padding:6px 7px;border-bottom:1px solid #e6eeeb;text-align:left;font-size:13px;vertical-align:top}.ci-t th{font-size:12px;color:#456;background:#f6faf9}.ci-t .n{text-align:right;white-space:nowrap}.ci-t input{width:80px}' +
      '.ci-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.ci-k div{background:#fff;border:1px solid var(--b,#dfe7e4);border-radius:14px;padding:10px 12px}.ci-k b{display:block;font-size:21px;color:#18322c}.ci-k span{font-size:12px;color:#5b6f6a;font-weight:600}.ci-k .r b{color:#a3261c}' +
      '.ci-bar{display:flex;align-items:center;gap:8px;min-width:160px}.ci-bar i{display:block;height:12px;border-radius:0 4px 4px 0;background:#0f6f5c;min-width:2px}.ci-bar span{font-size:12.5px;color:#18322c;white-space:nowrap}' +
      '.ci-an{opacity:.55}.ci-an td{text-decoration:line-through}.ci-an td.ci-mot{text-decoration:none}.ci-pill{display:inline-block;border-radius:10px;padding:1px 8px;font-size:11.5px;font-weight:700;background:#eef2f1;color:#456}.ci-pill.r{background:#fde3e0;color:#a3261c}' +
      '@media(max-width:640px){.ci-fondo{padding:4px}.ci-caja{padding:8px;border-radius:14px}.ci-tabs button{flex:1 1 45%}}';
    document.head.appendChild(s);
  }

  /* ═════════ Ventana completa ═════════ */
  window.consumoVista = function (tab) {
    if (!puede()) return T('Solo farmacia y gerencia registran salidas de insumos para la clínica.');
    css(); C.tab = tab === 'rep' && ger() ? 'rep' : tab === 'lista' ? 'lista' : 'reg';
    let d = document.getElementById('ciFondo'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'ciFondo'; d.className = 'ci-fondo';
    d.innerHTML = '<div class="ci-caja"><div class="ci-hero"><div style="font-size:34px">🏥</div><div><h2>Insumos para la clínica</h2><p>Lo que sale de la farmacia para el gasto de la clínica: no se factura, sí descuenta inventario.</p></div><button class="ci-x" data-x>⬅ Volver</button></div>' +
      '<div class="ci-tabs" id="ciTabs"></div><div id="ciCuerpo"></div></div>';
    document.body.appendChild(d);
    d.querySelector('[data-x]').onclick = () => d.remove();
    pintaTabs(); pinta(document.getElementById('ciCuerpo'));
  };
  function pintaTabs() {
    const b = document.getElementById('ciTabs'); if (!b) return;
    const L = [['reg', '🏥 Registrar salida'], ['lista', '📋 Salidas del mes']].concat(ger() ? [['rep', '📊 Consumo de la clínica']] : []);
    b.innerHTML = L.map(t => '<button data-t="' + t[0] + '" class="' + (t[0] === C.tab ? 'on' : '') + '">' + t[1] + '</button>').join('');
    b.querySelectorAll('button').forEach(x => x.onclick = () => { C.tab = x.dataset.t; pintaTabs(); pinta(document.getElementById('ciCuerpo')); });
  }
  async function pinta(c) {
    if (!c) return;
    try { if (C.tab === 'rep') return await informe(c); if (C.tab === 'lista') return await lista(c); return await registrar(c); }
    catch (x) { c.innerHTML = '<div class="aviso mal">No se pudo cargar: ' + e(x.message) + '</div>'; }
  }
  /* Para usarlo como pestaña de Farmacia si algún día se agrega a la lista de mod_farmacia.js */
  (window.farmExtra = window.farmExtra || {}).consumo = async c => { css(); C.tab = C.tab === 'rep' && !ger() ? 'reg' : C.tab; c.innerHTML = '<div class="ci-tabs" id="ciTabs"></div><div id="ciCuerpo"></div>'; pintaTabs(); await pinta(document.getElementById('ciCuerpo')); };

  /* ═════════ Registrar salida ═════════ */
  async function registrar(c) {
    if (!C.per) { try { C.per = await rpc('consumo_personal'); } catch (x) { C.per = []; } }
    const yo = typeof YO !== 'undefined' && YO ? YO.nombre : '';
    c.innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">🏥 Salida de insumos para la clínica</h3><p class="muted" style="font-size:13px;margin:0 0 10px">Para guantes, algodón, jeringas, pañitos, insumos de toma de muestras y todo lo que la clínica gasta. No se cobra: queda a nombre de quien lo recibe y del servicio, y se descuenta del inventario por lote (primero lo que vence antes).</p>' +
      '<div class="grid g3"><div><label>Fecha de entrega</label><input type="date" id="ciF" value="' + hoy() + '" max="' + hoy() + '"></div>' +
      '<div><label>Servicio</label><select id="ciS"><option value="">— Escoja —</option>' + SERV.map(s => '<option value="' + s[0] + '">' + e(s[1]) + '</option>').join('') + '</select></div>' +
      '<div id="ciSOb" style="display:none"><label>¿Cuál servicio?</label><input id="ciSO" maxlength="120" autocomplete="off"></div>' +
      '<div><label>Funcionario que lo recibe</label><select id="ciP"><option value="">— Escoja —</option>' + (C.per || []).map(p => '<option value="' + e(p.id) + '">' + e(p.nombre) + (p.rol ? ' · ' + e(String(p.rol).toLowerCase()) : '') + '</option>').join('') + '<option value="OTRO">✍️ No está en la lista: escribirlo</option></select></div>' +
      '<div id="ciPOb" style="display:none"><label>Nombre de quien lo recibe</label><input id="ciPO" maxlength="120" autocomplete="off"></div>' +
      '<div><label>Entrega</label><input value="' + e(yo) + '" disabled></div></div>' +
      '<div class="grid g4" style="margin-top:10px;align-items:end"><div style="grid-column:span 3"><label>Buscar producto (nombre, código o código de barras con la pistola)</label><input id="ciQ" placeholder="Ej.: algodón, guantes, jeringa 5 ml, 7702…" autocomplete="off"></div>' +
      '<div><label>Bodega</label><select id="ciB"><option value="">009, 010 y 011</option>' + Object.keys(BOD).map(k => '<option value="' + k + '">' + BOD[k] + '</option>').join('') + '</select></div></div>' +
      '<div id="ciR"></div><div id="ciCar" style="margin-top:10px"></div>' +
      '<label style="margin-top:8px">Nota (opcional)</label><input id="ciN" maxlength="400" placeholder="Ej.: para la jornada de citologías del sábado">' +
      '<div id="ciMsg"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn sec" id="ciLim">Limpiar</button><button class="btn" id="ciOk">💾 Registrar salida</button></div></div>';
    const $c = id => c.querySelector('#' + id);
    $c('ciS').onchange = () => { $c('ciSOb').style.display = $c('ciS').value === 'OTRO' ? '' : 'none'; };
    $c('ciP').onchange = () => { $c('ciPOb').style.display = $c('ciP').value === 'OTRO' ? '' : 'none'; };
    $c('ciQ').oninput = () => { clearTimeout(C.t); C.t = setTimeout(() => buscar(c), 350); };
    $c('ciQ').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(C.t); buscar(c, true); } };
    $c('ciB').onchange = () => buscar(c);
    $c('ciLim').onclick = () => { C.carrito = []; C.uid = uid(); registrar(c); };
    $c('ciOk').onclick = () => guardar(c);
    carrito(c);
  }

  async function buscar(c, enter) {
    const q = (c.querySelector('#ciQ').value || '').trim(), b = c.querySelector('#ciB').value, box = c.querySelector('#ciR'), t = ++C.n;
    if (q.length < 3) { box.innerHTML = ''; return; }
    box.innerHTML = '<p class="muted" style="margin:6px 0">Buscando…</p>';
    let r; try { r = await rpc('farm_inventario', { p_q: q, p_bodega: b, p_limite: 120 }); } catch (x) { if (t === C.n) box.innerHTML = '<div class="aviso mal">' + e(x.message) + '</div>'; return; }
    if (t !== C.n) return;
    const F = (r && r.filas || []).filter(x => BOD[String(x.bodega).padStart(3, '0')] && Number(x.existen) > 0);
    const G = [], idx = {};
    F.forEach(x => { const bo = String(x.bodega).padStart(3, '0'), k = bo + '|' + x.codigo; if (!(k in idx)) { idx[k] = G.length; G.push({ bodega: bo, codigo: x.codigo, nombre: x.nombre, barras: x.barras, lotes: [] }); } G[idx[k]].lotes.push(x); });
    G.forEach(g => g.lotes.sort((a, z) => String(a.fvence || '9999').localeCompare(String(z.fvence || '9999'))));
    C.res = G;
    if (!G.length) { box.innerHTML = '<div class="aviso nar" style="margin-top:6px">No hay existencia de «' + e(q) + '» en las bodegas 009, 010 u 011.</div>'; return; }
    const venc = l => l.fvence && String(l.fvence).slice(0, 10) < hoy();
    box.innerHTML = '<div class="ci-res">' + G.map((g, i) => { const tot = g.lotes.filter(l => !venc(l)).reduce((s, l) => s + (Number(l.existen) || 0), 0);
      return '<div class="ci-p"><b>' + e(g.nombre) + '</b> <span class="muted" style="font-size:12px">' + e(g.codigo) + (g.barras ? ' · ' + e(g.barras) : '') + ' · ' + e(BOD[g.bodega]) + ' · hay ' + n0(tot) + '</span><br>' +
        (tot > 0 ? '<span class="ci-l fefo" data-g="' + i + '" data-l="F" title="El sistema reparte desde el lote que vence primero">⚡ Automático (vence primero)</span>' : '') +
        g.lotes.map((l, j) => '<span class="ci-l' + (venc(l) ? ' ven' : '') + '" data-g="' + i + '" data-l="' + j + '" title="' + (venc(l) ? 'VENCIDO: no se entrega' : 'Sacar de este lote') + '">Lote ' + e(l.lote || 'sin lote') + ' · vence ' + (fe(l.fvence) || '—') + ' · ' + n0(l.existen) + '</span>').join('') + '</div>'; }).join('') + '</div>';
    box.querySelectorAll('.ci-l').forEach(s => s.onclick = () => {
      if (s.classList.contains('ven')) return T('Ese lote está vencido: no se entrega. Apártelo.');
      const g = C.res[+s.dataset.g], fefo = s.dataset.l === 'F', l = fefo ? null : g.lotes[+s.dataset.l];
      const max = fefo ? g.lotes.filter(x => !venc(x)).reduce((a, x) => a + (Number(x.existen) || 0), 0) : Number(l.existen) || 0;
      const k = g.bodega + '|' + g.codigo + '|' + (fefo ? '*' : (l.lote || '')), ya = C.carrito.find(x => x.k === k);
      if (ya) ya.cantidad = Math.min(max, (Number(ya.cantidad) || 0) + 1);
      else C.carrito.push({ k, bodega: g.bodega, codigo: g.codigo, nombre: g.nombre, lote: fefo ? null : (l.lote || ''), fvence: fefo ? null : l.fvence, max, cantidad: 1 });
      carrito(c); c.querySelector('#ciQ').value = ''; box.innerHTML = ''; c.querySelector('#ciQ').focus();
    });
    if (enter && G.length === 1 && /^\d{8,14}$/.test(q)) { const f = box.querySelector('.ci-l.fefo'); if (f) f.click(); } /* pistola: un solo producto → entra de una vez */
  }

  function carrito(c) {
    const b = c.querySelector('#ciCar'); if (!b) return;
    if (!C.carrito.length) { b.innerHTML = '<p class="muted" style="margin:4px 0;font-size:13px">Busque y toque el producto o el lote para agregarlo.</p>'; return; }
    b.innerHTML = '<div class="ci-t"><table><tr><th>Producto</th><th>Bodega</th><th>Lote</th><th class="n">Hay</th><th class="n">Cantidad</th><th></th></tr>' +
      C.carrito.map((x, i) => '<tr><td>' + e(x.nombre) + '<br><small class="muted">' + e(x.codigo) + '</small></td><td>' + e(BOD[x.bodega] || x.bodega) + '</td><td>' + (x.lote == null ? '⚡ Automático' : e(x.lote || 'sin lote') + (x.fvence ? '<br><small class="muted">vence ' + fe(x.fvence) + '</small>' : '')) + '</td><td class="n">' + n0(x.max) + '</td>' +
        '<td class="n"><input data-q="' + i + '" inputmode="decimal" value="' + e(x.cantidad) + '"></td><td><button class="btn sec peq" data-del="' + i + '" title="Quitar">✕</button></td></tr>').join('') + '</table></div>';
    b.querySelectorAll('[data-q]').forEach(i => i.oninput = () => { C.carrito[+i.dataset.q].cantidad = String(i.value).replace(',', '.'); });
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = () => { C.carrito.splice(+x.dataset.del, 1); carrito(c); });
  }

  async function guardar(c) {
    const $c = id => c.querySelector('#' + id), m = (t, k) => { $c('ciMsg').innerHTML = t ? '<div class="aviso ' + (k || 'mal') + '" style="margin-top:8px">' + t + '</div>' : ''; };
    const serv = $c('ciS').value, so = $c('ciSO').value.trim(), pv = $c('ciP').value, po = $c('ciPO').value.trim(), fecha = $c('ciF').value || hoy();
    if (!serv) return m('Escoja el servicio.');
    if (serv === 'OTRO' && so.length < 3) return m('Escriba para qué servicio.');
    if (!pv) return m('Escoja a qué funcionario se le entregó.');
    if (pv === 'OTRO' && po.length < 3) return m('Escriba el nombre de quien lo recibió.');
    if (!C.carrito.length) return m('Agregue al menos un producto.');
    for (const x of C.carrito) { const q = Number(x.cantidad); if (!(q > 0)) return m('Escriba la cantidad de ' + e(x.nombre) + '.'); if (q > x.max) return m('De ' + e(x.nombre) + ' solo hay ' + n0(x.max) + '.'); }
    const pNom = pv === 'OTRO' ? po : ((C.per || []).find(p => String(p.id) === pv) || {}).nombre;
    if (!confirm('¿Registrar la salida para ' + servTxt(serv) + ', entregada a ' + pNom + '?\n\n' + C.carrito.map(x => '• ' + n0(x.cantidad) + ' · ' + x.nombre).join('\n') + '\n\nSe descuenta del inventario.')) return;
    const p = { uid: C.uid, fecha, servicio: serv, servicio_detalle: serv === 'OTRO' ? so : null, funcionario_id: pv === 'OTRO' ? null : Number(pv), funcionario: pv === 'OTRO' ? po : null, nota: $c('ciN').value.trim() || null,
      lineas: C.carrito.map(x => Object.assign({ bodega: x.bodega, codigo: x.codigo, cantidad: Number(x.cantidad) }, x.lote == null ? {} : { lote: x.lote })) };
    const btn = $c('ciOk'); btn.disabled = true; btn.textContent = 'Guardando…';
    try {
      await rpc('consumo_registrar', { p });
      T('✅ Salida registrada y descontada del inventario', 5000);
      C.carrito = []; C.uid = uid(); C.lista = null; C.rep = null; registrar(c);
    } catch (x) { btn.disabled = false; btn.textContent = '💾 Registrar salida'; m(e(x.message)); }
  }

  /* ═════════ Salidas del mes ═════════ */
  async function lista(c) {
    const [a, b] = C.mes.split('-').map(Number), desde = C.mes + '-01', ult = new Date(a, b, 0).getDate(), hasta = C.mes + '-' + String(ult).padStart(2, '0');
    c.innerHTML = '<div class="card"><div style="display:flex;gap:10px;align-items:end;flex-wrap:wrap"><div><label>Mes</label><input type="month" id="ciM" value="' + C.mes + '" max="' + hoy().slice(0, 7) + '"></div>' +
      '<button class="btn sec peq" id="ciXls">⬇ Excel</button></div><div id="ciL" style="margin-top:10px"><p class="muted">Cargando…</p></div></div>';
    c.querySelector('#ciM').onchange = ev => { if (ev.target.value) { C.mes = ev.target.value; lista(c); } };
    const L = await rpc('consumo_listar', { p_desde: desde, p_hasta: hasta }), g = ger(), box = c.querySelector('#ciL');
    c.querySelector('#ciXls').onclick = () => {
      if (!window.amiExcel) return T('Abra una vez Farmacia para poder exportar a Excel.');
      const filas = []; L.forEach(s => s.lineas.forEach(l => filas.push({ nro: s.nro, fecha: fe(s.fecha), estado: s.estado, servicio: servTxt(s.servicio) + (s.servicio_detalle ? ' (' + s.servicio_detalle + ')' : ''), funcionario: s.funcionario, entrego: s.entrego, bodega: l.bodega, codigo: l.codigo, nombre: l.nombre, lote: l.lote, cantidad: Number(l.cantidad), costo_unit: l.costo_unit == null ? '' : Number(l.costo_unit), costo_total: l.costo_total == null ? '' : Number(l.costo_total), nota: s.nota || '' })));
      window.amiExcel('insumos_clinica_' + C.mes, [['nro', 'Salida'], ['fecha', 'Fecha'], ['estado', 'Estado'], ['servicio', 'Servicio'], ['funcionario', 'Recibió'], ['entrego', 'Entregó'], ['bodega', 'Bodega'], ['codigo', 'Código'], ['nombre', 'Producto'], ['lote', 'Lote'], ['cantidad', 'Cantidad']].concat(g ? [['costo_unit', 'Costo unitario'], ['costo_total', 'Costo total']] : []).concat([['nota', 'Nota']]), filas);
    };
    if (!L.length) { box.innerHTML = '<p class="muted">No hay salidas de insumos registradas en ' + mesTxt(C.mes) + '.</p>'; return; }
    const act = L.filter(s => s.estado === 'ACTIVA');
    box.innerHTML = '<p class="muted" style="margin:0 0 6px">' + act.length + ' salida(s) activa(s)' + (L.length > act.length ? ' · ' + (L.length - act.length) + ' anulada(s)' : '') + (g ? ' · total a costo <b>' + $p(act.reduce((s, x) => s + Number(x.total_costo || 0), 0)) + '</b>' : '') + '</p>' +
      '<div class="ci-t"><table><tr><th>Salida</th><th>Fecha</th><th>Servicio</th><th>Recibió</th><th>Productos</th>' + (g ? '<th class="n">Costo</th>' : '') + '<th>Entregó</th><th></th></tr>' +
      L.map(s => '<tr class="' + (s.estado === 'ANULADA' ? 'ci-an' : '') + '"><td><b>' + e(s.nro) + '</b></td><td>' + fe(s.fecha) + '</td><td>' + e(servTxt(s.servicio)) + (s.servicio_detalle ? '<br><small class="muted">' + e(s.servicio_detalle) + '</small>' : '') + '</td><td>' + e(s.funcionario) + '</td>' +
        '<td style="min-width:220px">' + s.lineas.map(l => n0(l.cantidad) + ' · ' + e(l.nombre) + ' <small class="muted">(lote ' + e(l.lote || '—') + ', ' + e(l.bodega) + ')</small>').join('<br>') + (s.nota ? '<br><small class="muted">📝 ' + e(s.nota) + '</small>' : '') + '</td>' +
        (g ? '<td class="n">' + $p(s.total_costo) + '</td>' : '') + '<td style="font-size:12.5px">' + e(s.entrego || '') + '</td>' +
        '<td class="ci-mot">' + (s.estado === 'ACTIVA' ? '<button class="btn sec peq" data-an="' + s.id + '" data-nro="' + e(s.nro) + '">Anular</button>' : '<span class="ci-pill r">ANULADA</span><br><small>' + e(s.anulada_motivo || '') + ' · ' + e(s.anulada_por || '') + '</small>') + '</td></tr>').join('') + '</table></div>';
    box.querySelectorAll('[data-an]').forEach(x => x.onclick = async () => {
      const mot = (prompt('¿Por qué se anula la salida ' + x.dataset.nro + '?\nLos productos vuelven al inventario.') || '').trim(); if (!mot) return;
      if (mot.length < 5) return T('Escriba el motivo completo.');
      x.disabled = true;
      try { const r = await rpc('consumo_anular', { p_id: Number(x.dataset.an), p_motivo: mot }); T('Salida ' + r.nro + ' anulada · ' + r.lotes_devueltos + ' lote(s) devueltos al inventario', 5000); C.rep = null; lista(c); }
      catch (z) { x.disabled = false; T(z.message, 7000); }
    });
  }

  /* ═════════ Informe de gerencia: «📊 Consumo de la clínica» ═════════ */
  const barras = (L, campo, etq) => { const mx = Math.max(1, ...L.map(x => Number(x[campo]) || 0)); return L.map(x => '<tr><td>' + etq(x) + '</td><td><div class="ci-bar" title="' + e(String(etq(x)).replace(/<[^>]+>/g, '')) + ': ' + $p(x[campo]) + '"><i style="width:' + Math.round((Number(x[campo]) || 0) / mx * 180) + 'px"></i><span>' + $p(x[campo]) + '</span></div></td><td class="n">' + n0(x.salidas) + '</td></tr>').join(''); };
  async function informe(c) {
    if (!ger()) { c.innerHTML = '<div class="aviso mal">El informe es solo para gerencia.</div>'; return; }
    const h = C.hasta || hoy(), d0 = new Date(h.slice(0, 7) + '-01T12:00:00'); d0.setMonth(d0.getMonth() - 5);
    const d = C.desde || d0.toISOString().slice(0, 10);
    c.innerHTML = '<div class="card"><div style="display:flex;gap:10px;align-items:end;flex-wrap:wrap"><div><label>Desde</label><input type="date" id="ciD" value="' + d + '"></div><div><label>Hasta</label><input type="date" id="ciH" value="' + h + '" max="' + hoy() + '"></div><button class="btn sec peq" id="ciVer">Ver</button><button class="btn sec peq" id="ciXr">⬇ Excel por producto</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Todo a costo, solo salidas activas. Las alertas comparan el mes de la fecha «Hasta» con el promedio de los 3 meses anteriores.</p></div><div id="ciRep"><p class="muted">Calculando…</p></div>';
    c.querySelector('#ciVer').onclick = () => { C.desde = c.querySelector('#ciD').value || null; C.hasta = c.querySelector('#ciH').value || null; C.rep = null; informe(c); };
    if (!C.rep) C.rep = await rpc('consumo_reporte', { p_desde: d, p_hasta: h });
    const R = C.rep, t = R.totales || {}, A = R.alertas || [], box = c.querySelector('#ciRep');
    c.querySelector('#ciXr').onclick = () => window.amiExcel ? window.amiExcel('consumo_clinica_productos_' + R.desde + '_' + R.hasta, [['codigo', 'Código'], ['nombre', 'Producto'], ['cantidad', 'Cantidad'], ['costo', 'Costo'], ['salidas', 'Salidas']], (R.por_producto || []).map(x => Object.assign({}, x, { cantidad: Number(x.cantidad), costo: Math.round(Number(x.costo)), salidas: Number(x.salidas) }))) : T('Abra una vez Farmacia para poder exportar a Excel.');
    if (!Number(t.salidas)) { box.innerHTML = '<div class="card"><p class="muted">No hay salidas de insumos entre ' + fe(R.desde) + ' y ' + fe(R.hasta) + '.</p></div>' + alertasHtml(A, R); return; }
    const meses = (R.por_mes || []).length || 1;
    const F = R.frecuencia || [];
    box.innerHTML = '<div class="ci-k"><div><b>' + $p(t.costo) + '</b><span>Gasto en insumos · ' + fe(R.desde) + ' a ' + fe(R.hasta) + '</span></div><div><b>' + $p(Number(t.costo) / meses) + '</b><span>Promedio por mes (' + meses + ' mes' + (meses > 1 ? 'es' : '') + ' con salidas)</span></div>' +
      '<div><b>' + n0(t.salidas) + '</b><span>Salidas</span></div><div><b>' + n0(t.productos) + '</b><span>Productos distintos</span></div><div class="' + (A.length ? 'r' : '') + '"><b>' + (A.length ? '⚠ ' + A.length : '✅ 0') + '</b><span>Alertas de consumo (' + mesTxt(String(R.mes_alerta).slice(0, 7)) + ')</span></div></div>' +
      alertasHtml(A, R) +
      '<div class="grid g2"><div class="card ci-t"><h3 style="margin:0 0 6px;color:var(--v)">📅 Por mes</h3><table><tr><th>Mes</th><th>Gasto</th><th class="n">Salidas</th></tr>' + barras(R.por_mes || [], 'costo', x => mesTxt(x.mes)) + '</table></div>' +
      '<div class="card ci-t"><h3 style="margin:0 0 6px;color:var(--v)">🩺 Por servicio</h3><table><tr><th>Servicio</th><th>Gasto</th><th class="n">Salidas</th></tr>' + barras(R.por_servicio || [], 'costo', x => e(servTxt(x.servicio))) + '</table></div></div>' +
      '<div class="grid g2"><div class="card ci-t"><h3 style="margin:0 0 6px;color:var(--v)">👤 Por funcionario</h3><table><tr><th>Recibió</th><th>Gasto</th><th class="n">Salidas</th></tr>' + barras(R.por_funcionario || [], 'costo', x => e(x.funcionario)) + '</table></div>' +
      '<div class="card ci-t"><h3 style="margin:0 0 6px;color:var(--v)">📦 Por producto</h3><table><tr><th>Producto</th><th class="n">Cantidad</th><th class="n">Gasto</th></tr>' + (R.por_producto || []).slice(0, 40).map(x => '<tr><td>' + e(x.nombre) + '<br><small class="muted">' + e(x.codigo) + '</small></td><td class="n">' + n0(x.cantidad) + '</td><td class="n">' + $p(x.costo) + '</td></tr>').join('') + ((R.por_producto || []).length > 40 ? '<tr><td colspan="3" class="muted">… y ' + ((R.por_producto || []).length - 40) + ' más (ver Excel)</td></tr>' : '') + '</table></div></div>' +
      '<div class="card ci-t"><h3 style="margin:0 0 4px;color:var(--v)">⏱️ Cada cuántos días pide cada servicio y cuánto le dura</h3><p class="muted" style="font-size:12.5px;margin:0 0 6px">«Le dura» = lo que se entrega cada vez dividido por lo que gasta al día (calculado entre la primera y la última entrega). Con una sola entrega todavía no se puede calcular.</p>' +
      '<table><tr><th>Servicio</th><th>Producto</th><th class="n">Entregas</th><th class="n">Cada cuántos días</th><th class="n">Cantidad por entrega</th><th class="n">Gasta al día</th><th class="n">Le dura</th><th>Última</th><th>Próxima (aprox.)</th></tr>' +
      F.map(x => { const dura = x.por_dia > 0 ? Number(x.cant_por_entrega) / Number(x.por_dia) : null, prox = x.dias_entre ? new Date(new Date(x.ultima + 'T12:00:00').getTime() + Number(x.dias_entre) * 864e5).toISOString().slice(0, 10) : null;
        return '<tr><td>' + e(servTxt(x.servicio)) + '</td><td>' + e(x.nombre) + '</td><td class="n">' + n0(x.entregas) + '</td><td class="n">' + (x.dias_entre != null ? n0(x.dias_entre) + ' d' : '—') + '</td><td class="n">' + n0(x.cant_por_entrega) + '</td><td class="n">' + (x.por_dia != null ? n0(x.por_dia) : '—') + '</td><td class="n">' + (dura != null ? n0(Math.round(dura * 10) / 10) + ' d' : '—') + '</td><td>' + fe(x.ultima) + '</td><td>' + (prox ? fe(prox) : '—') + '</td></tr>'; }).join('') + '</table></div>';
  }
  function alertasHtml(A, R) {
    if (!A.length) return '<div class="aviso info" style="margin-bottom:12px">✅ Sin consumos fuera de lo normal en ' + mesTxt(String(R.mes_alerta).slice(0, 7)) + ' (comparado con el promedio de los 3 meses anteriores).</div>';
    return '<div class="card ci-t" style="border:2px solid #f0b8b0"><h3 style="margin:0 0 4px;color:#a3261c">⚠ Consumo fuera de lo normal · ' + mesTxt(String(R.mes_alerta).slice(0, 7)) + '</h3><p class="muted" style="font-size:12.5px;margin:0 0 6px">Más de 1,5 veces el promedio mensual de los 3 meses anteriores, o producto que antes no se pedía. «Todos» = toda la clínica junta.</p>' +
      '<table><tr><th>Servicio</th><th>Producto</th><th class="n">Este mes</th><th class="n">Promedio 3 meses</th><th class="n">Veces</th><th class="n">Gasto del mes</th></tr>' +
      A.map(x => '<tr><td>' + (x.servicio === 'TODOS' ? '<b>Todos</b>' : e(servTxt(x.servicio))) + '</td><td>' + e(x.nombre) + '</td><td class="n"><b>' + n0(x.mes_cant) + '</b></td><td class="n">' + n0(x.prom3_cant) + '</td><td class="n">' + (x.nuevo ? '<span class="ci-pill">nuevo</span>' : '<span class="ci-pill r">⚠ ' + n0(x.veces) + '×</span>') + '</td><td class="n">' + $p(x.mes_costo) + '</td></tr>').join('') + '</table></div>';
  }

  /* ═════════ Enganches (sin tocar otros archivos) ═════════ */
  // 1) Cuadro en «💊 Farmacia» de María Danelly y Jessica: se agrega al final de los cuadros que pinta window.farmTop (mod_farm2.js).
  function cuadroFarm(z) {
    if (!z || !puede()) return; const k = z.querySelector('.cz-kpis'); if (!k || k.querySelector('[data-cons]')) return;
    const n = k.children.length, d = document.createElement('div');
    d.className = 'cz-k p' + (n % 6 + 1); d.dataset.ico = '🏥'; d.dataset.cons = 'reg'; d.tabIndex = 0;
    d.innerHTML = '<i>🏥</i><span>Salida de insumos para la clínica</span><b id="fp_consumo" style="font-size:22px">Entrar</b><small>Consumo interno · descuenta inventario</small>';
    k.appendChild(d);
    rpc('consumo_listar', { p_desde: hoy().slice(0, 7) + '-01', p_hasta: hoy() }).then(L => { const b = document.getElementById('fp_consumo'); if (b) b.textContent = L.filter(s => s.estado === 'ACTIVA').length + ' este mes'; }, () => {});
  }
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-cons]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); window.consumoVista(b.dataset.cons); }, true);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; const b = ev.target.closest && ev.target.closest('[data-cons]'); if (b) { ev.preventDefault(); window.consumoVista(b.dataset.cons); } });

  // 2) Tarjeta de gerencia en Mi espacio (debajo de «Órdenes y procesos» si está)
  let cargando = false;
  async function tarjetaGer() {
    if (!ger() || cargando) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('ciGer');
    if (!card) { card = document.createElement('div'); card.id = 'ciGer'; card.className = 'card'; const ref = document.getElementById('cmpGer') || document.getElementById('miTuto'); if (ref && ref.parentNode === sec) sec.insertBefore(card, ref.nextSibling); else sec.appendChild(card); }
    card.innerHTML = '<h3 style="margin:0;color:var(--v)">🏥 Insumos para la clínica</h3><p class="muted" style="margin:4px 0 8px" id="ciGerT">Cargando…</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec peq" data-cons="reg">🏥 Registrar salida</button><button class="btn sec peq" data-cons="lista">📋 Salidas del mes</button><button class="btn peq" data-cons="rep">📊 Consumo de la clínica</button></div>';
    cargando = true;
    try {
      const R = await rpc('consumo_reporte', { p_desde: hoy().slice(0, 7) + '-01', p_hasta: hoy() }), t = R.totales || {}, A = R.alertas || [], el = document.getElementById('ciGerT');
      if (el) el.innerHTML = 'Este mes: <b>' + $p(t.costo) + '</b> a costo en ' + n0(t.salidas) + ' salida(s)' + (A.length ? ' · <b style="color:#a3261c">⚠ ' + A.length + ' consumo(s) fuera de lo normal</b>' : ' · sin alertas');
    } catch (x) { const el = document.getElementById('ciGerT'); if (el) el.textContent = 'Todavía no está activo en la base (falta aplicar el SQL v430) o no se pudo cargar: ' + x.message; }
    finally { cargando = false; }
  }
  window.consumoTarjeta = tarjetaGer;

  // Envolturas: se esperan farmTop (mod_farm2.js) y cargarMi (index.html), igual que hace mod_cmproc.js
  const envolver = (nombre, marca, despues) => { const o = window[nombre]; if (typeof o !== 'function' || o[marca]) return !!(o && o[marca]); const f = async function () { const r = await o.apply(this, arguments); try { despues.apply(this, arguments); } catch (x) {} return r; }; Object.assign(f, o); f[marca] = 1; window[nombre] = f; return true; };
  let intentos = 0;
  const espera = setInterval(() => {
    const a = envolver('farmTop', '__ci', z => cuadroFarm(z)), b = envolver('cargarMi', '__ci', () => tarjetaGer());
    if ((a && b) || ++intentos > 200) clearInterval(espera);
  }, 300);
})();
