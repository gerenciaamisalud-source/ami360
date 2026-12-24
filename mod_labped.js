/* AMI SALUD 360 Nube · PEDIDOS E INVENTARIO DEL LABORATORIO (v329 · 24 dic 2026) · bacterióloga (rol LABORATORIO) y gerencia
   1. Catálogo de insumos (lab_insumos): nombre, presentación, unidad, proveedor habitual, stock mínimo, costo de referencia, activo.
   2. Pedidos (lab_pedidos + lab_pedido_items): la bacterióloga los monta viendo la existencia de cada insumo.
      BORRADOR → POR APROBAR → APROBADO / RECHAZADO → RECIBIDO / RECIBIDO PARCIAL. Solo gerencia aprueba (también lo frena la base).
      Al aprobar queda el texto del pedido para copiar, WhatsApp (wa.me) o correo (mailto). NO se envía solo.
   3. Recepción: por ítem cantidad real, lote, vencimiento y factura, con foto opcional (bucket «mensajes», carpeta lab_pedidos/<id>/).
      La rpc lab_ped_recibir crea las ENTRADAS del kardex.
   4. Inventario (lab_inventario_mov, vista lab_inv_saldo): entradas, salidas por consumo con motivo, ajustes, saldo inicial / conteo
      físico (también pegando la planilla de Excel). Alertas: bajo el mínimo y vencimiento a menos de 60 días.
   Cada cambio queda con fecha y quién (disparadores lp_tg_*). Gerencia ve «Pedidos de laboratorio por aprobar» en Alertas.
   PENDIENTE (fase 2): descuento automático por examen y paso de la factura recibida a la cartera de proveedores.
   Entradas: window.lpVista(pestaña) · window.lpBoton(rol) (cuadro de Mi pantalla). Usa del index: sb, YO, $, esc, toast, pesos, hoyISO. */
(function () {
  const e = s => esc(String(s == null ? '' : s));
  const ROLES = /^(LABORATORIO|GERENCIA)$/;
  const enVista = () => !!(window.czVista && window.czVista());
  const puede = () => !!(typeof YO !== 'undefined' && YO && ROLES.test(YO.rol)) && !enVista();
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !enVista();
  const n0 = v => (Number(v) || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fh = f => f ? new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const pn = s => String(s || '').trim().split(/\s+/).slice(0, 2).join(' ');
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00Z') - new Date(hoyISO() + 'T12:00:00Z')) / 864e5) : null;
  const EST = { 'BORRADOR': ['#5b6b67', '📝'], 'POR APROBAR': ['#c46200', '⏳'], 'APROBADO': ['#1c5d93', '✅'], 'RECHAZADO': ['#a3261c', '✖'], 'RECIBIDO': ['#0f8a63', '📦'], 'RECIBIDO PARCIAL': ['#8a6d00', '📦'] };
  const chip = (t, c) => '<span class="lp-chip" style="color:' + c + ';background:' + c + '16;border-color:' + c + '40">' + t + '</span>';
  const estChip = s => chip((EST[s] || ['#555', ''])[1] + ' ' + e(s), (EST[s] || ['#555'])[0]);
  const MOTIVOS = ['Uso en exámenes', 'Control de calidad', 'Vencido', 'Dañado o contaminado', 'Otro'];
  const S = { tab: 'ped', ins: [], sal: [], peds: [], filtro: 'ABIERTOS', q: '' };
  const err = x => { const m = (x && x.message) || String(x || ''); return m.replace(/^.*?ERROR:\s*/, ''); };

  function css() {
    if ($('lpCss')) return; const s = document.createElement('style'); s.id = 'lpCss';
    s.textContent = '#lpDlg{position:fixed;inset:0;background:#05221ccc;z-index:96;overflow:auto;padding:10px}#lpDlg .lp-w{max-width:1000px;margin:0 auto;background:#f6fbf9;border-radius:18px;padding:14px 14px 28px;min-height:calc(100vh - 20px)}' +
      '.lp-top{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;background:linear-gradient(135deg,#0b5c4b,#13a37f);color:#fff;border-radius:14px;padding:12px 14px;margin-bottom:10px}.lp-top h2{margin:0;font-size:21px}.lp-top small{display:block;opacity:.9}' +
      '.lp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.lp-tabs button{border:2px solid #c9d8d4;background:#fff;border-radius:12px;padding:9px 13px;font-weight:800;font-size:14.5px;cursor:pointer;color:#1d3a33}.lp-tabs button.on{background:#0b5c4b;border-color:#0b5c4b;color:#fff}' +
      '.lp-c{background:#fff;border:1px solid var(--b,#dde7e4);border-left:6px solid #c9d8d4;border-radius:14px;padding:12px;margin-bottom:10px}.lp-c.bajo{border-left-color:#e0620c}.lp-c.ok{border-left-color:#0f8a63}.lp-c.mal{border-left-color:#c0392b}' +
      '.lp-chip{font-size:12px;font-weight:800;border:1px solid;border-radius:20px;padding:3px 10px;white-space:nowrap;display:inline-block}' +
      '.lp-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}.lp-g label{font-size:12.5px;font-weight:700;color:#46615a;display:block}.lp-g input,.lp-g select,.lp-g textarea,.lp-it input,.lp-it select{width:100%;box-sizing:border-box}' +
      '.lp-it{display:grid;grid-template-columns:2.4fr .8fr .9fr 1.3fr auto;gap:6px;align-items:center;padding:7px 0;border-top:1px solid #eef3f1}.lp-it small{color:#46615a}.lp-rc{grid-template-columns:2fr .8fr 1fr 1fr 1fr}' +
      '.lp-bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.lp-bt .btn{margin:0;width:auto}.lp-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:10px}.lp-k div{background:#fff;border:1px solid #dde7e4;border-radius:12px;padding:10px}.lp-k b{display:block;font-size:22px;color:#0b5c4b}.lp-k span{font-size:12.5px;color:#46615a}' +
      '.lp-lt{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.lp-lt span{background:#f1f6f4;border-radius:8px;padding:4px 8px;font-size:13px}.lp-lt span.v{background:#fdecea;color:#a3261c;font-weight:700}.lp-lt span.p{background:#fff4e0;color:#8a5a00;font-weight:700}' +
      '.lp-tx{white-space:pre-wrap;background:#f1f6f4;border:1px dashed #9fc5b9;border-radius:10px;padding:10px;font-size:14px}.lp-mv{display:grid;grid-template-columns:1fr 2fr .8fr 1.6fr;gap:6px;padding:6px 0;border-top:1px solid #eef3f1;font-size:13.5px}' +
      '@media(max-width:640px){#lpDlg{padding:0}#lpDlg .lp-w{border-radius:0;min-height:100vh;padding:10px 8px 30px}.lp-top h2{font-size:18px}.lp-it,.lp-rc{grid-template-columns:1fr 1fr}.lp-it>:first-child,.lp-rc>:first-child{grid-column:1/-1}.lp-bt .btn{flex:1 1 100%}.lp-mv{grid-template-columns:1fr 1fr}}';
    document.head.appendChild(s);
  }
  const escK = ev => { if (ev.key === 'Escape') cerrar(); };
  function cerrar() { const D = $('lpDlg'); if (D) D.remove(); document.removeEventListener('keydown', escK); if (window.czRepintar) try { window.czRepintar(); } catch (x) {} }
  function dlg() { css(); let D = $('lpDlg'); if (!D) { D = document.createElement('div'); D.id = 'lpDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Pedidos e inventario del laboratorio'); document.body.appendChild(D); document.addEventListener('keydown', escK); } return D; }

  /* ── datos ── */
  async function cargar() {
    const [a, b, c] = await Promise.all([sb.from('lab_insumos').select('*').order('nombre'), sb.from('lab_inv_saldo').select('*'), sb.from('lab_pedidos').select('*, lab_pedido_items(*)').order('id', { ascending: false }).limit(200)]);
    if (a.error) throw a.error; if (b.error) throw b.error; if (c.error) throw c.error;
    S.ins = a.data || []; S.sal = b.data || []; S.peds = c.data || [];
  }
  const insDe = id => S.ins.find(x => x.id === id) || { nombre: '¿insumo #' + id + '?' };
  const lotes = id => S.sal.filter(x => x.insumo_id === id && Number(x.saldo) !== 0).sort((a, b) => String(a.vence || '9999').localeCompare(String(b.vence || '9999')));
  const exist = id => S.sal.filter(x => x.insumo_id === id).reduce((a, x) => a + (Number(x.saldo) || 0), 0);
  const bajo = i => i.activo !== false && Number(i.stock_min) > 0 && exist(i.id) < Number(i.stock_min);
  const porVencer = i => lotes(i.id).filter(l => Number(l.saldo) > 0 && l.vence && dias(l.vence) <= 60);
  const nomIns = i => i.nombre + (i.presentacion ? ' · ' + i.presentacion : '');

  /* ── entrada ── */
  window.lpVista = async function (tab) {
    if (!puede()) return toast('Pedidos e inventario del laboratorio: solo la bacterióloga y gerencia.');
    if (tab) S.tab = tab; const D = dlg(); D.innerHTML = '<div class="lp-w"><p class="muted">Cargando…</p></div>';
    try { await cargar(); } catch (x) { D.innerHTML = '<div class="lp-w"><div class="aviso mal">No se pudo cargar: ' + e(err(x)) + '</div><button class="btn sec" onclick="document.getElementById(\'lpDlg\').remove()">Cerrar</button></div>'; return; }
    pintar();
  };
  function pintar() {
    const D = $('lpDlg'); if (!D) return;
    const nb = S.ins.filter(bajo).length, nv = S.ins.filter(i => porVencer(i).length).length, np = S.peds.filter(p => p.estado === 'POR APROBAR').length;
    const T = [['ped', '🛒 Pedidos' + (np ? ' (' + np + ' por aprobar)' : '')], ['inv', '📦 Inventario' + (nb + nv ? ' ⚠' + (nb + nv) : '')], ['cat', '🧪 Insumos (' + S.ins.filter(i => i.activo !== false).length + ')'], ['mov', '📜 Movimientos']];
    D.innerHTML = '<div class="lp-w"><div class="lp-top"><div><h2>🧪 Pedidos e inventario del laboratorio</h2><small>' + (esGer() ? 'Gerencia aprueba los pedidos' : 'Monte el pedido, gerencia lo aprueba y al llegar lo recibe aquí') + '</small></div><button class="btn sec peq" id="lpX" style="margin:0;width:auto">✖ Cerrar</button></div>' +
      '<div class="lp-tabs">' + T.map(t => '<button type="button" data-lpt="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div id="lpB"></div></div>';
    $('lpX').onclick = cerrar; D.querySelectorAll('[data-lpt]').forEach(b => b.onclick = () => { S.tab = b.dataset.lpt; pintar(); });
    ({ ped: vPedidos, inv: vInventario, cat: vCatalogo, mov: vMovs })[S.tab]();
  }
  const recargar = async () => { try { await cargar(); } catch (x) { toast('No se pudo recargar: ' + err(x), 6000); } pintar(); };

  /* ═════ PEDIDOS ═════ */
  function vPedidos() {
    const B = $('lpB'), F = [['ABIERTOS', 'Abiertos'], ['TODOS', 'Todos'], ['RECIBIDOS', 'Recibidos']];
    const L = S.peds.filter(p => S.filtro === 'TODOS' ? 1 : S.filtro === 'RECIBIDOS' ? p.estado === 'RECIBIDO' : p.estado !== 'RECIBIDO');
    B.innerHTML = '<div class="lp-bt" style="margin:0 0 10px"><button class="btn" id="lpNuevo">＋ Montar pedido nuevo</button>' + F.map(f => '<button type="button" class="chip' + (S.filtro === f[0] ? ' on' : '') + '" data-lpf="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>' +
      (L.length ? L.map(p => { const it = p.lab_pedido_items || [], tot = it.reduce((a, x) => a + (Number(x.cantidad) || 0) * (Number(x.costo_unit) || 0), 0);
        return '<div class="lp-c ' + (p.estado === 'POR APROBAR' ? 'bajo' : p.estado === 'RECIBIDO' ? 'ok' : p.estado === 'RECHAZADO' ? 'mal' : '') + '" style="cursor:pointer" data-lpp="' + p.id + '"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b style="font-size:16px">Pedido LAB-' + p.id + ' · ' + e(p.proveedor) + '</b>' + estChip(p.estado) + '</div>' +
          '<small class="muted">' + it.length + ' insumo' + (it.length === 1 ? '' : 's') + (tot ? ' · aprox. ' + pesos(tot) : '') + ' · ' + (p.forma_pago === 'CONTADO' ? 'contado' : 'crédito') + ' · montado por ' + e(pn(p.creado_por)) + ' el ' + e(fh(p.creado)) + (p.decidido_por ? ' · ' + (p.estado === 'RECHAZADO' ? 'rechazado' : 'aprobado') + ' por ' + e(pn(p.decidido_por)) : '') + '</small></div>'; }).join('') : '<p class="muted">No hay pedidos ' + (S.filtro === 'ABIERTOS' ? 'abiertos' : '') + '. Toque «＋ Montar pedido nuevo».</p>');
    $('lpNuevo').onclick = () => editor(null); B.querySelectorAll('[data-lpf]').forEach(b => b.onclick = () => { S.filtro = b.dataset.lpf; vPedidos(); });
    B.querySelectorAll('[data-lpp]').forEach(c => c.onclick = () => { const p = S.peds.find(x => x.id === +c.dataset.lpp); if (/^(BORRADOR|RECHAZADO)$/.test(p.estado)) editor(p); else ver(p); });
  }

  /* Editor de pedido (BORRADOR o RECHAZADO) */
  function editor(p) {
    const B = $('lpB'), provs = [...new Set(S.ins.map(i => i.proveedor).filter(Boolean).concat(S.peds.map(x => x.proveedor)))].sort();
    const IT = (p ? p.lab_pedido_items || [] : []).map(x => ({ insumo_id: x.insumo_id, cantidad: x.cantidad, costo_unit: x.costo_unit }));
    const act = S.ins.filter(i => i.activo !== false);
    B.innerHTML = '<div class="lp-c"><h3 style="margin:0 0 8px;color:var(--v)">' + (p && p.id ? 'Pedido LAB-' + p.id + ' ' + estChip(p.estado) : '🛒 Pedido nuevo') + '</h3>' +
      (p && p.estado === 'RECHAZADO' && p.nota_gerencia ? '<div class="aviso mal">Gerencia lo rechazó: ' + e(p.nota_gerencia) + '. Corríjalo y vuelva a enviarlo.</div>' : '') +
      '<div class="lp-g"><div><label for="lpProv">Proveedor *</label><input id="lpProv" list="lpProvL" value="' + e(p ? p.proveedor : '') + '" placeholder="Ej.: Diagnostilab"><datalist id="lpProvL">' + provs.map(v => '<option value="' + e(v) + '">').join('') + '</datalist></div>' +
      '<div><label for="lpCont">WhatsApp o correo del proveedor</label><input id="lpCont" value="' + e(p ? p.contacto || '' : '') + '" placeholder="Celular o correo (opcional)"></div>' +
      '<div><label for="lpPago">Forma de pago</label><select id="lpPago"><option value="CREDITO">Crédito</option><option value="CONTADO">Contado</option></select></div></div>' +
      '<div class="lp-g" style="margin-top:8px"><div style="grid-column:1/-1"><label for="lpNota">Nota</label><textarea id="lpNota" rows="2" placeholder="Algo que deba saber gerencia o el proveedor">' + e(p ? p.nota || '' : '') + '</textarea></div></div>' +
      '<h4 style="margin:12px 0 4px;color:var(--v)">Insumos del pedido</h4><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><select id="lpAdd" style="flex:1;min-width:220px"><option value="">＋ Agregar insumo…</option>' +
      act.map(i => '<option value="' + i.id + '">' + e(nomIns(i)) + ' · hay ' + n0(exist(i.id)) + (bajo(i) ? ' ⚠ bajo' : '') + '</option>').join('') + '</select><button type="button" class="btn sec peq" id="lpBajos" style="margin:0;width:auto">⚠ Agregar los que están bajos</button><button type="button" class="btn sec peq" id="lpInsN" style="margin:0;width:auto">＋ Insumo que no está</button></div>' +
      '<div id="lpIts"></div><div id="lpMsg"></div><div class="lp-bt"><button class="btn" id="lpEnv">📤 Enviar a gerencia para aprobar</button><button class="btn sec" id="lpGua">💾 Guardar borrador</button>' + (p && p.id ? '<button class="btn sec" id="lpDel" style="color:#a3261c;border-color:#a3261c">🗑 Borrar pedido</button>' : '') + '<button class="btn sec" id="lpVol">← Volver</button></div></div>';
    if (p) $('lpPago').value = p.forma_pago || 'CREDITO';
    const pinta = () => {
      $('lpIts').innerHTML = IT.length ? IT.map((x, k) => { const i = insDe(x.insumo_id), h = exist(x.insumo_id);
        return '<div class="lp-it"><div><b>' + e(nomIns(i)) + '</b><br><small>Hay <b style="color:' + (bajo(i) ? '#c0392b' : '#0b5c4b') + '">' + n0(h) + '</b> ' + e(i.unidad || '') + (Number(i.stock_min) ? ' · mínimo ' + n0(i.stock_min) : '') + '</small></div>' +
          '<div><label style="font-size:11px">Cantidad</label><input type="number" min="0" step="any" inputmode="decimal" data-k="' + k + '" data-c="cantidad" value="' + e(x.cantidad || '') + '"></div>' +
          '<div><label style="font-size:11px">Costo unit.</label><input type="number" min="0" step="any" inputmode="decimal" data-k="' + k + '" data-c="costo_unit" value="' + e(x.costo_unit == null ? '' : x.costo_unit) + '"></div>' +
          '<div><small>' + (x.cantidad && x.costo_unit ? pesos(x.cantidad * x.costo_unit) : '') + '</small></div><button type="button" class="btn sec peq" data-q="' + k + '" style="margin:0;width:auto" aria-label="Quitar">✖</button></div>'; }).join('') +
        '<p style="text-align:right;margin:6px 0 0"><b>Total aprox.: ' + pesos(IT.reduce((a, x) => a + (Number(x.cantidad) || 0) * (Number(x.costo_unit) || 0), 0)) + '</b></p>' : '<p class="muted">Agregue los insumos con la lista de arriba.</p>';
      $('lpIts').querySelectorAll('input[data-k]').forEach(n => n.onchange = () => { IT[+n.dataset.k][n.dataset.c] = n.value === '' ? null : Number(n.value); pinta(); });
      $('lpIts').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { IT.splice(+b.dataset.q, 1); pinta(); });
    };
    const agrega = id => { const i = insDe(id); if (IT.some(x => x.insumo_id === id)) return toast('Ya está en el pedido.'); IT.push({ insumo_id: id, cantidad: bajo(i) ? Math.max(1, Number(i.stock_min) - exist(id)) : null, costo_unit: i.costo_ref == null ? null : Number(i.costo_ref) }); if (!$('lpProv').value && i.proveedor) $('lpProv').value = i.proveedor; pinta(); };
    $('lpAdd').onchange = () => { const v = +$('lpAdd').value; $('lpAdd').value = ''; if (v) agrega(v); };
    $('lpBajos').onclick = () => { const L = act.filter(i => bajo(i) && !IT.some(x => x.insumo_id === i.id) && (!$('lpProv').value.trim() || !i.proveedor || i.proveedor.toLowerCase() === $('lpProv').value.trim().toLowerCase())); if (!L.length) return toast('No hay insumos bajos por agregar' + ($('lpProv').value ? ' de ese proveedor' : '') + '.'); L.forEach(i => agrega(i.id)); };
    $('lpInsN').onclick = () => fichaInsumo(null, () => editor(Object.assign({}, p || {}, { proveedor: $('lpProv') ? $('lpProv').value : '', contacto: $('lpCont') ? $('lpCont').value : '', nota: $('lpNota') ? $('lpNota').value : '', forma_pago: $('lpPago') ? $('lpPago').value : 'CREDITO', lab_pedido_items: IT })));
    $('lpVol').onclick = () => vPedidos();
    const guardar = async enviar => {
      const prov = $('lpProv').value.trim(); if (!prov) return msgL('Escriba el proveedor.');
      if (!IT.length) return msgL('Agregue al menos un insumo.'); const m = IT.find(x => !(Number(x.cantidad) > 0)); if (m) return msgL('Falta la cantidad de «' + e(insDe(m.insumo_id).nombre) + '».');
      const fila = { proveedor: prov, contacto: $('lpCont').value.trim() || null, forma_pago: $('lpPago').value, nota: $('lpNota').value.trim() || null };
      [$('lpEnv'), $('lpGua')].forEach(b => b.disabled = true);
      try {
        let id = p && p.id;
        if (id) { const r = await sb.from('lab_pedidos').update(fila).eq('id', id); if (r.error) throw r.error; const d = await sb.from('lab_pedido_items').delete().eq('pedido_id', id); if (d.error) throw d.error; }
        else { const r = await sb.from('lab_pedidos').insert(fila).select('id').single(); if (r.error) throw r.error; id = r.data.id; }
        const r2 = await sb.from('lab_pedido_items').insert(IT.map(x => ({ pedido_id: id, insumo_id: x.insumo_id, cantidad: Number(x.cantidad), costo_unit: x.costo_unit == null ? null : Number(x.costo_unit) }))); if (r2.error) throw r2.error;
        if (enviar) { const r3 = await sb.from('lab_pedidos').update({ estado: 'POR APROBAR' }).eq('id', id); if (r3.error) throw r3.error; }
        toast(enviar ? '📤 Pedido LAB-' + id + ' enviado a gerencia para aprobar' : '💾 Borrador guardado'); S.filtro = 'ABIERTOS'; await recargar();
      } catch (x) { [$('lpEnv'), $('lpGua')].forEach(b => b && (b.disabled = false)); msgL('No se guardó: ' + e(err(x))); }
    };
    $('lpEnv').onclick = () => guardar(true); $('lpGua').onclick = () => guardar(false);
    if ($('lpDel')) $('lpDel').onclick = async () => { if (!confirm('¿Borrar el pedido LAB-' + p.id + '? Esto no se puede deshacer.')) return; const r = await sb.from('lab_pedidos').delete().eq('id', p.id).select('id'); if (r.error || !(r.data || []).length) return msgL('No se borró' + (r.error ? ': ' + e(err(r.error)) : ' (solo se borran los borradores).')); toast('🗑 Pedido borrado'); await recargar(); };
    pinta();
  }
  const msgL = t => { const m = $('lpMsg'); if (m) m.innerHTML = '<div class="aviso mal">' + t + '</div>'; else toast(String(t).replace(/<[^>]+>/g, ''), 6000); };

  /* Texto del pedido para el proveedor */
  function textoPedido(p) {
    const it = p.lab_pedido_items || [];
    return 'Buen día, ' + p.proveedor + '.\nAMI SALUD IPS (Anserma, Caldas) les solicita el siguiente pedido de insumos de laboratorio:\n\n' +
      it.map((x, k) => { const i = insDe(x.insumo_id); return (k + 1) + '. ' + i.nombre + (i.presentacion ? ' (' + i.presentacion + ')' : '') + ': ' + n0(x.cantidad) + ' ' + String(i.unidad || 'und').toLowerCase(); }).join('\n') +
      '\n\nForma de pago: ' + (p.forma_pago === 'CONTADO' ? 'contado' : 'crédito') + '.' + (p.nota ? '\nNota: ' + p.nota : '') + '\nPedido N.° LAB-' + p.id + '.\n\nPor favor confírmennos la fecha de entrega. ¡Gracias!';
  }
  /* Ver pedido (por aprobar, aprobado, recibido) */
  function ver(p) {
    const B = $('lpB'), it = p.lab_pedido_items || [], tot = it.reduce((a, x) => a + (Number(x.cantidad) || 0) * (Number(x.costo_unit) || 0), 0);
    const tel = String(p.contacto || '').replace(/\D/g, ''), mail = /@/.test(p.contacto || '') ? String(p.contacto).trim() : '', tx = textoPedido(p);
    const wa = 'https://wa.me/' + (tel.length === 10 ? '57' + tel : tel) + '?text=' + encodeURIComponent(tx);
    const recibir = /^(APROBADO|RECIBIDO PARCIAL)$/.test(p.estado);
    B.innerHTML = '<div class="lp-c"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">Pedido LAB-' + p.id + ' · ' + e(p.proveedor) + '</h3>' + estChip(p.estado) + '</div>' +
      '<p class="muted" style="margin:4px 0 8px">' + (p.forma_pago === 'CONTADO' ? 'Contado' : 'Crédito') + (p.contacto ? ' · ' + e(p.contacto) : '') + (p.factura ? ' · factura ' + e(p.factura) : '') + (p.nota ? '<br>Nota: ' + e(p.nota) : '') + (p.nota_gerencia ? '<br>Gerencia: ' + e(p.nota_gerencia) : '') + '</p>' +
      it.map(x => { const i = insDe(x.insumo_id); return '<div class="lp-it" style="grid-template-columns:2.4fr 1fr 1fr 1.3fr"><div><b>' + e(nomIns(i)) + '</b><br><small>Hay ' + n0(exist(x.insumo_id)) + (Number(i.stock_min) ? ' · mínimo ' + n0(i.stock_min) : '') + '</small></div><div>Pide <b>' + n0(x.cantidad) + '</b></div><div>' + (x.costo_unit != null ? pesos(x.costo_unit) + ' c/u' : '') + '</div><div>' + (x.cant_recibida != null ? 'Llegó <b>' + n0(x.cant_recibida) + '</b>' + (x.lote ? ' · lote ' + e(x.lote) : '') + (x.vence ? ' · vence ' + fd(x.vence) : '') : '') + '</div></div>'; }).join('') +
      (tot ? '<p style="text-align:right;margin:6px 0 0"><b>Total aprox.: ' + pesos(tot) + '</b></p>' : '') +
      (p.foto ? '<p><button class="btn sec peq" id="lpFoto" style="width:auto;margin:0">📎 Ver foto de la factura</button></p>' : '') +
      (p.estado === 'POR APROBAR' && esGer() ? '<div class="lp-bt"><button class="btn" id="lpOk">✅ Aprobar pedido</button><button class="btn sec" id="lpNo" style="color:#a3261c;border-color:#a3261c">✖ Rechazar</button></div>' : p.estado === 'POR APROBAR' ? '<div class="aviso info">⏳ Esperando la aprobación de gerencia.</div>' : '') +
      (/^(APROBADO|RECIBIDO PARCIAL|RECIBIDO)$/.test(p.estado) ? '<h4 style="margin:12px 0 4px;color:var(--v)">Texto del pedido para el proveedor</h4><div class="lp-tx">' + e(tx) + '</div><div class="lp-bt"><button class="btn sec" id="lpCop">📋 Copiar texto</button>' + (tel.length >= 10 ? '<a class="btn sec" target="_blank" rel="noopener" href="' + e(wa) + '">💬 Abrir en WhatsApp</a>' : '') + (mail ? '<a class="btn sec" href="mailto:' + e(mail) + '?subject=' + encodeURIComponent('Pedido LAB-' + p.id + ' · AMI SALUD IPS') + '&body=' + encodeURIComponent(tx) + '">✉️ Abrir correo</a>' : '') + '</div><p class="muted" style="font-size:12.5px;margin:4px 0 0">El 360 no lo envía solo: cópielo o ábralo en WhatsApp o en el correo y usted lo envía.</p>' : '') +
      (recibir ? '<div class="lp-bt"><button class="btn" id="lpRec">📦 Registrar la llegada de la mercancía</button></div>' : '') +
      (p.estado === 'POR APROBAR' ? '<div class="lp-bt"><button class="btn sec" id="lpBor">↩️ Devolver a borrador para corregir</button></div>' : '') +
      '<h4 style="margin:12px 0 4px;color:var(--v)">Historial</h4>' + (p.hist || []).map(h => '<div style="font-size:13px">• ' + e(fh(h.f)) + ' · <b>' + e(h.a) + '</b> · ' + e(pn(h.por)) + (h.n ? ' · ' + e(h.n) : '') + '</div>').join('') + (p.recibido_en ? '<div style="font-size:13px">• ' + e(fh(p.recibido_en)) + ' · <b>recepción</b> · ' + e(pn(p.recibido_por)) + '</div>' : '') +
      '<div class="lp-bt"><button class="btn sec" id="lpVol">← Volver</button>' + (esGer() && p.estado !== 'RECIBIDO' && p.estado !== 'RECIBIDO PARCIAL' ? '<button class="btn sec" id="lpDel" style="color:#a3261c;border-color:#a3261c">🗑 Borrar (gerencia)</button>' : '') + '</div></div>';
    $('lpVol').onclick = () => vPedidos();
    const dec = async (ok) => { let nota = ''; if (!ok) { nota = (prompt('¿Por qué lo rechaza? (se le muestra a la bacterióloga)', '') || '').trim(); if (!nota) return; } const r = await sb.from('lab_pedidos').update({ estado: ok ? 'APROBADO' : 'RECHAZADO', nota_gerencia: nota || null }).eq('id', p.id); if (r.error) return toast('No se pudo: ' + err(r.error), 7000); toast(ok ? '✅ Pedido aprobado: ya puede copiar el texto para el proveedor' : '✖ Pedido rechazado'); await cargar(); pintar(); const q = S.peds.find(x => x.id === p.id); if (q && ok) ver(q); };
    if ($('lpOk')) $('lpOk').onclick = () => dec(true); if ($('lpNo')) $('lpNo').onclick = () => dec(false);
    if ($('lpBor')) $('lpBor').onclick = async () => { const r = await sb.from('lab_pedidos').update({ estado: 'BORRADOR' }).eq('id', p.id); if (r.error) return toast('No se pudo: ' + err(r.error), 7000); await recargar(); };
    if ($('lpCop')) $('lpCop').onclick = async () => { try { await navigator.clipboard.writeText(tx); toast('📋 Texto copiado'); } catch (x) { prompt('Copie el texto:', tx); } };
    if ($('lpRec')) $('lpRec').onclick = () => recepcion(p);
    if ($('lpFoto')) $('lpFoto').onclick = async () => { try { const { data, error } = await sb.storage.from('mensajes').createSignedUrl(String(p.foto).replace(/^sb:mensajes\//, ''), 3600); if (error) throw error; window.open(data.signedUrl, '_blank', 'noopener'); } catch (x) { toast('No se pudo abrir la foto: ' + err(x), 6000); } };
    if ($('lpDel')) $('lpDel').onclick = async () => { if (!confirm('¿Borrar el pedido LAB-' + p.id + '? Esto no se puede deshacer.')) return; const r = await sb.from('lab_pedidos').delete().eq('id', p.id).select('id'); if (r.error || !(r.data || []).length) return toast('No se borró' + (r.error ? ': ' + err(r.error) : ''), 6000); toast('🗑 Pedido borrado'); await recargar(); };
  }

  /* Recepción de la mercancía */
  function achicar(f) {
    return new Promise(ok => { if (!/^image\//.test(f.type) || f.size < 900000) return ok(f); const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { const k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => ok(b && b.size < f.size ? new File([b], 'factura.jpg', { type: 'image/jpeg' }) : f), 'image/jpeg', .85); };
      im.onerror = () => { URL.revokeObjectURL(u); ok(f); }; im.src = u; });
  }
  function recepcion(p) {
    const B = $('lpB'), it = (p.lab_pedido_items || []).filter(x => (Number(x.cant_recibida) || 0) < Number(x.cantidad));
    B.innerHTML = '<div class="lp-c"><h3 style="margin:0 0 4px;color:var(--v)">📦 Llegada del pedido LAB-' + p.id + ' · ' + e(p.proveedor) + '</h3><p class="muted" style="margin:0 0 8px">Escriba lo que llegó DE VERDAD (cuente las cajas), con el lote y el vencimiento de cada insumo. Lo que no llegó déjelo en 0: el pedido queda «recibido parcial».</p>' +
      '<div class="lp-g"><div><label for="lpFac">N.° de factura *</label><input id="lpFac" value="' + e(p.factura || '') + '" placeholder="Ej.: SJO00137110"></div><div><label for="lpFot">Foto de la factura (opcional)</label><input type="file" id="lpFot" accept="image/*,application/pdf" capture="environment"></div></div>' +
      it.map(x => { const i = insDe(x.insumo_id), falta = Number(x.cantidad) - (Number(x.cant_recibida) || 0);
        return '<div class="lp-it lp-rc" data-it="' + x.id + '"><div><b>' + e(nomIns(i)) + '</b><br><small>Pedido ' + n0(x.cantidad) + (x.cant_recibida ? ' · ya llegó ' + n0(x.cant_recibida) : '') + '</small></div>' +
          '<div><label style="font-size:11px">Llegó</label><input type="number" min="0" step="any" inputmode="decimal" data-c="cant" value="' + falta + '"></div><div><label style="font-size:11px">Lote</label><input data-c="lote" autocomplete="off"></div>' +
          '<div><label style="font-size:11px">Vence</label><input type="date" data-c="vence"></div><div><label style="font-size:11px">Costo unit.</label><input type="number" min="0" step="any" inputmode="decimal" data-c="costo" value="' + e(x.costo_unit == null ? '' : x.costo_unit) + '"></div></div>'; }).join('') +
      '<div id="lpMsg"></div><div class="lp-bt"><button class="btn" id="lpRecOk">✅ Guardar la llegada (entra al inventario)</button><button class="btn sec" id="lpVol">← Volver</button></div></div>';
    $('lpVol').onclick = () => ver(p);
    $('lpRecOk').onclick = async () => {
      const fac = $('lpFac').value.trim(); if (!fac) return msgL('Escriba el número de la factura.');
      const L = [...B.querySelectorAll('[data-it]')].map(r => { const g = c => r.querySelector('[data-c="' + c + '"]').value.trim(); return { id: +r.dataset.it, cant: Number(g('cant')) || 0, lote: g('lote').toUpperCase(), vence: g('vence'), costo: g('costo') }; });
      if (!L.some(x => x.cant > 0)) return msgL('No escribió ninguna cantidad recibida.');
      const sinL = L.find(x => x.cant > 0 && (!x.lote || !x.vence)); if (sinL && !confirm('Hay insumos sin lote o sin vencimiento. Es mejor copiarlos de la caja. ¿Guardar así?')) return;
      const b = $('lpRecOk'); b.disabled = true; let foto = null;
      try {
        const f = $('lpFot').files[0];
        if (f) { if (f.size > 12e6) throw new Error('La foto pesa más de 12 MB.'); const pdf = /pdf$/i.test(f.type), bl = pdf ? f : await achicar(f), ruta = 'lab_pedidos/' + p.id + '/factura_' + Date.now() + (pdf ? '.pdf' : '.jpg');
          const up = await sb.storage.from('mensajes').upload(ruta, bl, { contentType: pdf ? 'application/pdf' : (bl.type || 'image/jpeg'), upsert: false }); if (up.error) throw up.error; foto = 'sb:mensajes/' + ruta; }
        const { data, error } = await sb.rpc('lab_ped_recibir', { p_id: p.id, p_items: L, p_factura: fac, p_foto: foto }); if (error) throw error;
        toast(data === 'RECIBIDO' ? '📦 Pedido recibido completo: ya está en el inventario' : '📦 Recibido parcial: lo que llegó ya está en el inventario', 6000); S.tab = 'ped'; await recargar();
      } catch (x) { b.disabled = false; msgL('No se guardó: ' + e(err(x))); }
    };
  }

  /* ═════ INVENTARIO ═════ */
  function vInventario() {
    const B = $('lpB'), act = S.ins.filter(i => i.activo !== false), q = S.q.toLowerCase();
    const L = act.filter(i => !q || nomIns(i).toLowerCase().includes(q)).sort((a, b) => (bajo(b) + (porVencer(b).length ? 1 : 0)) - (bajo(a) + (porVencer(a).length ? 1 : 0)) || a.nombre.localeCompare(b.nombre));
    const val = S.sal.reduce((a, s) => a + Math.max(0, Number(s.saldo) || 0) * (Number(insDe(s.insumo_id).costo_ref) || 0), 0);
    B.innerHTML = '<div class="lp-k"><div><b>' + act.length + '</b><span>insumos activos</span></div><div><b style="color:#e0620c">' + act.filter(bajo).length + '</b><span>bajo el mínimo</span></div><div><b style="color:#c0392b">' + act.filter(i => porVencer(i).length).length + '</b><span>con lotes que vencen en 60 días o menos</span></div><div><b>' + pesos(val) + '</b><span>valor aprox. (costo de referencia)</span></div></div>' +
      '<div class="lp-bt" style="margin:0 0 10px"><button class="btn" id="lpCon">➖ Registrar consumo / salida</button><button class="btn sec" id="lpIni">📋 Saldo inicial / conteo físico</button><button class="btn sec" id="lpAju">⚖️ Ajuste</button></div>' +
      '<input id="lpQ" placeholder="Buscar insumo…" value="' + e(S.q) + '" style="width:100%;box-sizing:border-box;margin-bottom:8px">' +
      (L.length ? L.map(i => { const h = exist(i.id), pv = porVencer(i), b = bajo(i), lt = lotes(i.id);
        return '<div class="lp-c ' + (b || pv.length ? (pv.some(l => dias(l.vence) < 0) ? 'mal' : 'bajo') : 'ok') + '"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + e(nomIns(i)) + '</b><span><b style="font-size:20px">' + n0(h) + '</b> ' + e(String(i.unidad || '').toLowerCase()) + '</span></div>' +
          '<small class="muted">' + (Number(i.stock_min) ? 'Mínimo ' + n0(i.stock_min) : 'Sin mínimo definido') + (i.proveedor ? ' · ' + e(i.proveedor) : '') + '</small> ' + (b ? chip('⚠ Bajo el mínimo: pedir', '#e0620c') : '') + (pv.length ? ' ' + chip('⏰ ' + pv.length + ' lote' + (pv.length > 1 ? 's' : '') + ' por vencer', '#c0392b') : '') +
          (lt.length ? '<div class="lp-lt">' + lt.map(l => { const d = dias(l.vence); return '<span class="' + (d != null && d < 0 ? 'v' : d != null && d <= 60 ? 'p' : '') + '">Lote ' + e(l.lote || 'sin lote') + ' · ' + n0(l.saldo) + ' · vence ' + fd(l.vence) + (d != null && d < 0 ? ' (VENCIDO)' : d != null && d <= 60 ? ' (' + d + ' días)' : '') + '</span>'; }).join('') + '</div>' : '') + '</div>'; }).join('') : '<p class="muted">' + (act.length ? 'Nada coincide con la búsqueda.' : 'Todavía no hay insumos. Cárguelos con «📋 Saldo inicial / conteo físico» (puede pegar la planilla de Excel) o en la pestaña «🧪 Insumos».') + '</p>');
    let t; $('lpQ').oninput = () => { clearTimeout(t); t = setTimeout(() => { S.q = $('lpQ').value; vInventario(); const n = $('lpQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); };
    $('lpCon').onclick = () => movimiento('SALIDA'); $('lpAju').onclick = () => movimiento('AJUSTE'); $('lpIni').onclick = conteo;
  }
  function movimiento(tipo) {
    const B = $('lpB'), act = S.ins.filter(i => i.activo !== false); if (!act.length) return toast('Primero cree los insumos.');
    B.innerHTML = '<div class="lp-c"><h3 style="margin:0 0 8px;color:var(--v)">' + (tipo === 'SALIDA' ? '➖ Consumo / salida de insumos' : '⚖️ Ajuste de inventario') + '</h3>' + (tipo === 'AJUSTE' ? '<p class="muted" style="margin:0 0 8px">Para corregir un error. Cantidad positiva suma, negativa resta. El motivo es obligatorio.</p>' : '') +
      '<div class="lp-g"><div style="grid-column:1/-1"><label for="lmIns">Insumo *</label><select id="lmIns"><option value="">Escoja…</option>' + act.map(i => '<option value="' + i.id + '">' + e(nomIns(i)) + ' · hay ' + n0(exist(i.id)) + '</option>').join('') + '</select></div>' +
      '<div><label for="lmLot">Lote</label><select id="lmLot"></select></div><div><label for="lmCan">Cantidad *</label><input id="lmCan" type="number" step="any" inputmode="decimal"' + (tipo === 'SALIDA' ? ' min="0"' : '') + '></div>' +
      '<div><label for="lmMot">Motivo *</label>' + (tipo === 'SALIDA' ? '<select id="lmMot">' + MOTIVOS.map(m => '<option>' + m + '</option>').join('') + '</select>' : '<input id="lmMot" placeholder="Ej.: error al digitar la entrada">') + '</div><div><label for="lmDet">Detalle</label><input id="lmDet" placeholder="Opcional"></div></div>' +
      '<div id="lpMsg"></div><div class="lp-bt"><button class="btn" id="lmOk">Guardar</button><button class="btn sec" id="lpVol">← Volver</button></div></div>';
    const lots = () => { const id = +$('lmIns').value, L = id ? lotes(id) : []; $('lmLot').innerHTML = (L.length ? L.map(l => '<option value="' + e(l.lote) + '" data-v="' + e(l.vence || '') + '">' + e(l.lote || 'sin lote') + ' · hay ' + n0(l.saldo) + ' · vence ' + fd(l.vence) + '</option>').join('') : '<option value="">Sin lote</option>'); };
    $('lmIns').onchange = lots; lots(); $('lpVol').onclick = () => vInventario();
    $('lmOk').onclick = async () => {
      const id = +$('lmIns').value, c = Number($('lmCan').value), op = $('lmLot').selectedOptions[0], lote = op ? op.value : '', mot = ($('lmMot').value.trim() + ($('lmDet').value.trim() ? ': ' + $('lmDet').value.trim() : '')).trim();
      if (!id) return msgL('Escoja el insumo.'); if (!c || (tipo === 'SALIDA' && c < 0)) return msgL('Escriba la cantidad.'); if (!mot) return msgL('Escriba el motivo.');
      const s = S.sal.find(x => x.insumo_id === id && x.lote === lote), hay = s ? Number(s.saldo) : 0;
      if (tipo === 'SALIDA' && c > hay && !confirm('En el sistema solo hay ' + n0(hay) + ' de ese lote. ¿Registrar la salida de ' + n0(c) + ' igual?')) return;
      const b = $('lmOk'); b.disabled = true;
      const r = await sb.from('lab_inventario_mov').insert({ insumo_id: id, tipo, cantidad: c, lote: lote || null, vence: (op && op.dataset.v) || null, motivo: mot, costo_unit: insDe(id).costo_ref == null ? null : Number(insDe(id).costo_ref) });
      if (r.error) { b.disabled = false; return msgL('No se guardó: ' + e(err(r.error))); }
      toast('✅ Movimiento guardado'); await recargar();
    };
  }
  /* Saldo inicial / conteo físico: fila a fila o pegando de Excel (insumo, lote, vence, cantidad, costo) */
  const num = v => { let s = String(v == null ? '' : v).replace(/[$\s]/g, ''); if (!s) return null; if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = Number(s); return isFinite(n) ? n : null; };
  const fecha = v => { const s = String(v || '').trim(); let m; if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'); if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/))) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); if ((m = s.match(/^(\d{1,2})[\/.-](\d{4})$/))) { const d = new Date(Date.UTC(+m[2], +m[1], 0)); return d.toISOString().slice(0, 10); } return null; };
  function conteo() {
    const B = $('lpB'); const R = [{ ins: '', lote: '', vence: '', cant: '', costo: '' }];
    B.innerHTML = '<div class="lp-c"><h3 style="margin:0 0 4px;color:var(--v)">📋 Saldo inicial / conteo físico</h3><p class="muted" style="margin:0 0 8px">Cuente lo que hay en el laboratorio, lote por lote. Si el insumo/lote ya tiene saldo, el 360 hace solo el ajuste por la diferencia; si no, lo carga como saldo inicial. Si el insumo no existe, se crea.</p>' +
      '<details style="margin-bottom:8px"><summary style="cursor:pointer;font-weight:800;color:var(--v)">📥 Pegar la planilla desde Excel</summary><p class="muted" style="font-size:13px;margin:6px 0">Columnas en este orden: <b>Insumo · Lote · Vence (dd/mm/aaaa) · Cantidad · Costo unitario</b>. Copie las filas en Excel (sin títulos o con títulos, da igual) y péguelas aquí.</p><textarea id="lcPeg" rows="5" style="width:100%;box-sizing:border-box" placeholder="Insumo&#9;Lote&#9;Vence&#9;Cantidad&#9;Costo"></textarea><button type="button" class="btn sec peq" id="lcPegOk" style="width:auto;margin:4px 0 0">Pasar a la lista</button></details>' +
      '<datalist id="lcInsL">' + S.ins.map(i => '<option value="' + e(i.nombre) + '">').join('') + '</datalist><div id="lcFs"></div><button type="button" class="btn sec peq" id="lcMas" style="width:auto;margin:6px 0 0">＋ Otra fila</button><div id="lpMsg"></div><div class="lp-bt"><button class="btn" id="lcOk">✅ Guardar el conteo</button><button class="btn sec" id="lpVol">← Volver</button></div></div>';
    const lee = () => $('lcFs').querySelectorAll('[data-r]').forEach(r => { const k = +r.dataset.r; ['ins', 'lote', 'vence', 'cant', 'costo'].forEach(c => R[k][c] = r.querySelector('[data-c="' + c + '"]').value); });
    const pinta = () => { $('lcFs').innerHTML = R.map((x, k) => '<div class="lp-it" data-r="' + k + '" style="grid-template-columns:2.2fr 1fr 1.1fr .8fr .9fr auto"><input data-c="ins" list="lcInsL" placeholder="Insumo" value="' + e(x.ins) + '"><input data-c="lote" placeholder="Lote" value="' + e(x.lote) + '"><input data-c="vence" type="date" value="' + e(x.vence) + '"><input data-c="cant" type="number" step="any" min="0" inputmode="decimal" placeholder="Cant." value="' + e(x.cant) + '"><input data-c="costo" type="number" step="any" min="0" inputmode="decimal" placeholder="Costo" value="' + e(x.costo) + '"><button type="button" class="btn sec peq" data-q="' + k + '" style="margin:0;width:auto" aria-label="Quitar">✖</button></div>').join('');
      $('lcFs').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { lee(); R.splice(+b.dataset.q, 1); if (!R.length) R.push({ ins: '', lote: '', vence: '', cant: '', costo: '' }); pinta(); }); };
    $('lcMas').onclick = () => { lee(); R.push({ ins: '', lote: '', vence: '', cant: '', costo: '' }); pinta(); };
    $('lcPegOk').onclick = () => { lee(); const filas = $('lcPeg').value.split(/\r?\n/).map(l => l.split('\t')).filter(c => c[0] && c[0].trim() && num(c[3]) != null); if (!filas.length) return toast('No encontré filas con insumo y cantidad. Revise el orden de las columnas.', 6000);
      for (let k = R.length - 1; k >= 0; k--) if (!R[k].ins.trim()) R.splice(k, 1);
      filas.forEach(c => R.push({ ins: c[0].trim(), lote: (c[1] || '').trim().toUpperCase(), vence: fecha(c[2]) || '', cant: num(c[3]), costo: num(c[4]) == null ? '' : num(c[4]) })); $('lcPeg').value = ''; pinta(); toast('📥 ' + filas.length + ' filas pasadas a la lista: revíselas y guarde.'); };
    $('lpVol').onclick = () => vInventario();
    $('lcOk').onclick = async () => {
      lee(); const F = R.filter(x => String(x.ins).trim() && String(x.cant) !== ''); if (!F.length) return msgL('No hay filas para guardar.');
      const nuevos = [...new Set(F.map(x => x.ins.trim()).filter(n => !S.ins.some(i => i.nombre.toLowerCase() === n.toLowerCase())))];
      if (nuevos.length && !confirm('Se van a crear ' + nuevos.length + ' insumo(s) nuevo(s): ' + nuevos.slice(0, 8).join(', ') + (nuevos.length > 8 ? '…' : '') + '. ¿Seguir?')) return;
      const b = $('lcOk'); b.disabled = true;
      try {
        if (nuevos.length) { const r = await sb.from('lab_insumos').insert(nuevos.map(n => { const f = F.find(x => x.ins.trim().toLowerCase() === n.toLowerCase()); return { nombre: n.toUpperCase(), costo_ref: f && f.costo !== '' ? Number(f.costo) : null }; })).select('*'); if (r.error) throw r.error; S.ins = S.ins.concat(r.data || []); }
        const M = []; let iguales = 0;
        F.forEach(x => { const i = S.ins.find(z => z.nombre.toLowerCase() === x.ins.trim().toLowerCase()), lote = String(x.lote || '').trim().toUpperCase(), c = Number(x.cant) || 0, s = S.sal.find(z => z.insumo_id === i.id && z.lote === lote);
          const base = { insumo_id: i.id, lote: lote || null, vence: x.vence || null, costo_unit: x.costo === '' || x.costo == null ? (i.costo_ref == null ? null : Number(i.costo_ref)) : Number(x.costo) };
          if (!s) { if (c > 0) M.push(Object.assign(base, { tipo: 'INICIAL', cantidad: c, motivo: 'Saldo inicial / conteo físico' })); }
          else { const d = Math.round((c - Number(s.saldo)) * 1000) / 1000; if (d) M.push(Object.assign(base, { tipo: 'AJUSTE', cantidad: d, motivo: 'Conteo físico: había ' + n0(s.saldo) + ', se contó ' + n0(c) })); else iguales++; } });
        if (M.length) { const r = await sb.from('lab_inventario_mov').insert(M); if (r.error) throw r.error; }
        toast('✅ Conteo guardado: ' + M.length + ' movimiento(s)' + (iguales ? ' · ' + iguales + ' ya cuadraban' : ''), 6000); S.tab = 'inv'; await recargar();
      } catch (x) { b.disabled = false; msgL('No se guardó: ' + e(err(x))); }
    };
    pinta();
  }

  /* ═════ CATÁLOGO ═════ */
  function vCatalogo() {
    const B = $('lpB'), q = S.q.toLowerCase(), L = S.ins.filter(i => !q || nomIns(i).toLowerCase().includes(q));
    B.innerHTML = '<div class="lp-bt" style="margin:0 0 10px"><button class="btn" id="lcN">＋ Insumo nuevo</button></div><input id="lpQ" placeholder="Buscar insumo…" value="' + e(S.q) + '" style="width:100%;box-sizing:border-box;margin-bottom:8px">' +
      (L.length ? L.map(i => '<div class="lp-c' + (i.activo === false ? '' : ' ok') + '" style="cursor:pointer' + (i.activo === false ? ';opacity:.6' : '') + '" data-li="' + i.id + '"><b>' + e(nomIns(i)) + '</b>' + (i.activo === false ? ' ' + chip('inactivo', '#5b6b67') : '') + '<br><small class="muted">' + e(i.unidad || '') + ' · mínimo ' + n0(i.stock_min) + (i.costo_ref != null ? ' · ' + pesos(i.costo_ref) : '') + (i.proveedor ? ' · ' + e(i.proveedor) : '') + ' · hay ' + n0(exist(i.id)) + (i.actualizado_por || i.creado_por ? ' · último cambio: ' + e(pn(i.actualizado_por || i.creado_por)) + ' ' + e(fh(i.actualizado || i.creado)) : '') + '</small></div>').join('') : '<p class="muted">El catálogo está vacío. Cree los insumos uno a uno o cárguelos de una vez con «📋 Saldo inicial / conteo físico» en Inventario.</p>');
    $('lcN').onclick = () => fichaInsumo(null, () => vCatalogo());
    let t; $('lpQ').oninput = () => { clearTimeout(t); t = setTimeout(() => { S.q = $('lpQ').value; vCatalogo(); const n = $('lpQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); };
    B.querySelectorAll('[data-li]').forEach(c => c.onclick = () => fichaInsumo(S.ins.find(i => i.id === +c.dataset.li), () => vCatalogo()));
  }
  function fichaInsumo(i, volver) {
    const B = $('lpB'), U = ['UNIDAD', 'CAJA', 'KIT', 'FRASCO', 'PAQUETE', 'ROLLO', 'LITRO', 'ML', 'GALÓN', 'TUBO', 'BOLSA'];
    B.innerHTML = '<div class="lp-c"><h3 style="margin:0 0 8px;color:var(--v)">' + (i ? '✏️ ' + e(i.nombre) : '＋ Insumo nuevo') + '</h3><div class="lp-g">' +
      '<div style="grid-column:1/-1"><label for="liNom">Nombre *</label><input id="liNom" value="' + e(i ? i.nombre : '') + '" placeholder="Ej.: REACTIVO GLUCOSA"></div>' +
      '<div><label for="liPre">Presentación</label><input id="liPre" value="' + e(i ? i.presentacion || '' : '') + '" placeholder="Ej.: kit x 500 pruebas"></div>' +
      '<div><label for="liUni">Unidad</label><select id="liUni">' + U.map(u => '<option>' + u + '</option>').join('') + '</select></div>' +
      '<div><label for="liPro">Proveedor habitual</label><input id="liPro" value="' + e(i ? i.proveedor || '' : '') + '"></div>' +
      '<div><label for="liMin">Stock mínimo</label><input id="liMin" type="number" step="any" min="0" inputmode="decimal" value="' + e(i ? i.stock_min || 0 : 0) + '"></div>' +
      '<div><label for="liCos">Costo de referencia</label><input id="liCos" type="number" step="any" min="0" inputmode="decimal" value="' + e(i && i.costo_ref != null ? i.costo_ref : '') + '"></div>' +
      '<div><label for="liAct">Estado</label><select id="liAct"><option value="1">Activo</option><option value="0">Inactivo (ya no se usa)</option></select></div></div>' +
      '<div id="lpMsg"></div><div class="lp-bt"><button class="btn" id="liOk">Guardar</button><button class="btn sec" id="lpVol">← Volver</button></div></div>';
    $('liUni').value = i && U.includes(i.unidad) ? i.unidad : 'UNIDAD'; $('liAct').value = i && i.activo === false ? '0' : '1'; $('lpVol').onclick = volver;
    $('liOk').onclick = async () => {
      const nom = $('liNom').value.trim().toUpperCase(); if (!nom) return msgL('Escriba el nombre.');
      if (S.ins.some(x => x.nombre.toLowerCase() === nom.toLowerCase() && (!i || x.id !== i.id))) return msgL('Ya existe un insumo con ese nombre.');
      const f = { nombre: nom, presentacion: $('liPre').value.trim() || null, unidad: $('liUni').value, proveedor: $('liPro').value.trim() || null, stock_min: Number($('liMin').value) || 0, costo_ref: $('liCos').value === '' ? null : Number($('liCos').value), activo: $('liAct').value === '1' };
      const r = i ? await sb.from('lab_insumos').update(f).eq('id', i.id).select('*').single() : await sb.from('lab_insumos').insert(f).select('*').single();
      if (r.error) return msgL('No se guardó: ' + e(err(r.error)));
      toast('✅ Insumo guardado'); if (i) Object.assign(i, r.data); else S.ins.push(r.data); S.ins.sort((a, b) => a.nombre.localeCompare(b.nombre)); volver();
    };
  }

  /* ═════ MOVIMIENTOS (kardex) ═════ */
  async function vMovs() {
    const B = $('lpB'); B.innerHTML = '<div class="lp-g" style="margin-bottom:8px"><div><label for="lvIns">Insumo</label><select id="lvIns"><option value="">Todos</option>' + S.ins.map(i => '<option value="' + i.id + '">' + e(nomIns(i)) + '</option>').join('') + '</select></div></div><div id="lvL"><p class="muted">Cargando…</p></div>';
    const carga = async () => { let q = sb.from('lab_inventario_mov').select('*').order('id', { ascending: false }).limit(300); if ($('lvIns').value) q = q.eq('insumo_id', +$('lvIns').value); const { data, error } = await q; if (!$('lvL')) return; if (error) { $('lvL').innerHTML = '<div class="aviso mal">' + e(err(error)) + '</div>'; return; }
      const T = { ENTRADA: ['#0f8a63', '⬆ Entrada'], INICIAL: ['#1c5d93', '📋 Inicial'], SALIDA: ['#a3261c', '⬇ Salida'], AJUSTE: ['#8a6d00', '⚖ Ajuste'] };
      $('lvL').innerHTML = (data || []).length ? '<div class="lp-c">' + data.map(m => '<div class="lp-mv"><div>' + e(fh(m.fecha)) + '<br>' + chip(T[m.tipo][1], T[m.tipo][0]) + '</div><div><b>' + e(insDe(m.insumo_id).nombre) + '</b><br><small>' + (m.lote ? 'Lote ' + e(m.lote) : 'Sin lote') + (m.vence ? ' · vence ' + fd(m.vence) : '') + (m.factura ? ' · fact. ' + e(m.factura) : '') + '</small></div><div style="font-weight:800;color:' + (Number(m.cantidad) < 0 ? '#a3261c' : '#0f8a63') + '">' + (Number(m.cantidad) > 0 ? '+' : '') + n0(m.cantidad) + '</div><div><small>' + e(m.motivo || '') + '<br>' + e(pn(m.por)) + '</small></div></div>').join('') + '</div>' : '<p class="muted">Sin movimientos todavía.</p>'; };
    $('lvIns').onchange = carga; await carga();
  }

  /* ═════ ENTRADAS EN MI PANTALLA Y ALERTAS DE GERENCIA ═════ */
  const contar = async () => { const r = await sb.from('lab_pedidos').select('id', { count: 'exact', head: true }).eq('estado', 'POR APROBAR').then(x => x, () => ({})); return (r && r.count) || 0; };
  window.lpPorAprobar = contar;
  window.lpBoton = rol => {
    rol = String(rol || (YO && YO.rol) || ''); if (!ROLES.test(rol) || !puede()) return '';
    setTimeout(async () => { const bd = document.querySelector('[data-czlp] .bd'), sm = document.querySelector('[data-czlp] small'); if (!bd) return; try {
      if (YO.rol === 'GERENCIA') { const n = await contar(); bd.textContent = n || ''; bd.style.display = n ? '' : 'none'; if (n && sm) sm.textContent = n + ' pedido' + (n > 1 ? 's' : '') + ' de laboratorio por aprobar'; }
      else { await cargar(); const b = S.ins.filter(bajo).length, v = S.ins.filter(i => porVencer(i).length).length, ap = S.peds.filter(p => p.estado === 'APROBADO').length; bd.textContent = (b + v) || ''; bd.style.display = b + v ? '' : 'none'; if (sm && (b || v || ap)) sm.textContent = [b ? '⚠ ' + b + ' bajo el mínimo' : '', v ? '⏰ ' + v + ' por vencer' : '', ap ? '✅ ' + ap + ' aprobado' + (ap > 1 ? 's' : '') + ' por pedir/recibir' : ''].filter(Boolean).join(' · '); }
    } catch (x) {} }, 900);
    return '<button class="cz-m a" data-ico="🛒" data-czlp="1" onclick="lpVista()"><span class="bd" style="display:none"></span><span class="ic">🛒</span><b>Pedidos e inventario del laboratorio</b><small>Montar pedidos, recibir la mercancía, consumos y existencias</small></button>';
  };
  /* Aviso en «Alertas inteligentes» del inicio de gerencia */
  let obs = null, pon = false;
  async function avisoGerencia() {
    const box = $('iAlertas'); if (!box || pon || !esGer()) return; if ($('lpAlerta')) return;
    pon = true; try { const n = await contar(); if (n && !$('lpAlerta')) { const d = document.createElement('div'); d.className = 'alerta nar'; d.id = 'lpAlerta'; d.style.cursor = 'pointer'; d.innerHTML = '<span style="font-size:20px">🛒</span><div><b>Pedidos de laboratorio por aprobar: ' + n + '</b><span class="muted">Revíselos y apruébelos o recházelos.</span></div>'; d.onclick = () => window.lpVista('ped'); const p = box.querySelector('p.muted'); if (p && /Todo en orden/.test(p.textContent)) p.remove(); box.prepend(d); } } finally { pon = false; }
  }
  const arranca = setInterval(() => {
    if (typeof YO === 'undefined' || !YO || !$('iAlertas')) return; clearInterval(arranca); if (YO.rol !== 'GERENCIA') return;
    obs = new MutationObserver(() => { if (!$('lpAlerta')) avisoGerencia(); }); obs.observe($('iAlertas'), { childList: true }); avisoGerencia();
  }, 1500);
})();
