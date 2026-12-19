/* AMI SALUD 360 Nube · PROCEDIMIENTOS PROPIOS y LIQUIDACIÓN AL ESPECIALISTA (v43, 11 dic 2026)
   - Procedimientos que NO están en Manager (p. ej. Línea estética): atención y gerencia los crean (código AMI-, CUPS opcional,
     precio particular / TTP / convenio, profesional y cuánto se le liquida). Quedan «Propio (no está en Manager)» y «POR REVISAR».
     Gerencia aprueba, corrige, desactiva, borra (si no se ha usado) o enlaza con el de Manager cuando lo creen allá.
   - Salen al registrar atenciones (mismo catálogo) y en la agenda (especialidad nueva si hace falta).
   - Al registrar una atención de especialista (Manager o propio) sin tarifa de liquidación, la app pregunta
     «¿Cuánto se le liquida al especialista por este procedimiento?» (valor fijo o %) y la guarda para la próxima vez;
     si se deja en blanco, la atención queda «liquidación especialista PENDIENTE» para que gerencia la complete.
   - Liquidación de especialistas (app nube) por rango de fechas, con pendientes resaltados.
   Seguridad en la base: funciones proc_* (atención crea; solo gerencia edita lo aprobado, aprueba o borra).
   Usa del index: sb, YO, $, esc, pesos, toast, hoyISO, SECCIONES, ACI_MAPA, CACHE_SERV. */
(function () {
  const P = { vista: 'cat', L: [], R: [], ESP: [] };
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const crea = () => typeof YO !== 'undefined' && YO && YO.rol && ['PENDIENTE', 'SERVICIOS GENERALES'].indexOf(YO.rol) < 0; /* v57: todos los que manejan módulos */
  const SEC_ESP = ['RADIOLOGIA', 'DERMATOLOGIA', 'GINECOLOGIA', 'MEDICINA_INTERNA', 'OTORRINOLARINGOLOGIA', 'MEDICINA_LABORAL', 'UROLOGIA', 'PSIQUIATRIA', 'PEDIATRIA', 'ORTOPEDIA', 'OFTALMOLOGIA', 'NUTRICION', 'ESTETICA'];
  const secTxt = s => ((typeof SECCIONES !== 'undefined' && SECCIONES.find(x => x[0] === s)) || [s, s])[1];
  const n = v => Number(v) || 0;
  const reglaTxt = r => !r ? 'sin definir' : r.tipo === 'NO' ? 'no se le liquida' : r.tipo === 'PORC' ? n(r.valor) + ' %' : pesos(r.valor);
  const CSS = `.prm .pr-hero{background:linear-gradient(135deg,#6c3483,#a569bd 55%,#13a37f);color:#fff;border-radius:18px;padding:16px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.prm .pr-hero h2{margin:0;font-size:21px}.prm .pr-hero p{margin:3px 0 0;opacity:.92}.prm .pr-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.prm .pr-tabs button{border:1px solid #d7c6e2;background:#fff;border-radius:999px;padding:7px 13px;font-weight:700;cursor:pointer}.prm .pr-tabs button.on{background:#6c3483;color:#fff;border-color:#6c3483}
.pr-pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11.5px;font-weight:800;background:#f4ecf7;color:#6c3483;margin:1px 3px 1px 0}.pr-pill.r{background:#fdecea;color:#c0392b}.pr-pill.v{background:#e8f8f0;color:#0f6f5c}.pr-pill.n{background:#fef5e7;color:#b9770e}
#prDlg{position:fixed;inset:0;background:#0008;z-index:1001;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto}#prDlg .card{max-width:620px;width:100%;margin:20px 0}`;
  function estilos() { if ($('prCss')) return; const s = document.createElement('style'); s.id = 'prCss'; s.textContent = CSS; document.head.appendChild(s); }
  async function cargar() {
    const [a, b, e] = await Promise.all([sb.from('servicios').select('*').eq('propio', true).order('creado_en', { ascending: false }).limit(2000),
      sb.from('proc_liq').select('*').order('definido_en', { ascending: false }).limit(2000), sb.from('especialidades').select('nombre,profesional').eq('activa', true).order('nombre')]);
    const por = {}; (a.data || []).forEach(s => { const k = s.codigo || s.nombre; (por[k] = por[k] || { codigo: s.codigo, filas: [] }).filas.push(s); });
    P.L = Object.values(por).map(g => { const p = g.filas.find(x => x.tipo_usuario === 'PARTICULAR') || g.filas[0]; return Object.assign({}, p, { ttp: (g.filas.find(x => x.tipo_usuario === 'TTP') || {}).precio, conv: (g.filas.find(x => x.tipo_usuario === 'CONVENIO') || {}).precio }); });
    P.R = b.data || []; P.ESP = e.data || [];
    const pend = P.L.filter(x => x.estado_rev === 'POR REVISAR').length + P.R.filter(r => !r.revisado).length, bd = $('prBadge');
    if (bd) { bd.textContent = pend; bd.classList.toggle('oculto', !(pend && ger())); }
  }
  /* v111: la tarifa puede depender del tipo de usuario (PARTICULAR, TTP, CONVENIO); '' = para todos */
  const tipoLiq = t => /TTP/i.test(t || '') ? 'TTP' : /CONVEN|EPS/i.test(t || '') ? 'CONVENIO' : 'PARTICULAR';
  const regla = (sec, nom, prof, tu) => { const T = tipoLiq(tu), ok = r => r.seccion === sec && r.nombre === nom, tp = r => (r.tipo_usuario || '') === T, td = r => !(r.tipo_usuario || '');
    return P.R.find(r => ok(r) && r.profesional === (prof || '') && tp(r)) || P.R.find(r => ok(r) && r.profesional === '' && tp(r)) || P.R.find(r => ok(r) && r.profesional === (prof || '') && td(r)) || P.R.find(r => ok(r) && r.profesional === '' && td(r)); };

  function pintar() {
    const T = [['cat', '🧴 Procedimientos propios'], ['tar', '💵 Tarifas del especialista'], ['liq', '👩‍⚕️ Liquidación de especialistas (app)']].concat(ger() ? [['lab', '⚗ Liquidación del laboratorio']] : []);
    $('prTabs').innerHTML = T.map(t => '<button data-prv="' + t[0] + '" class="' + (P.vista === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('');
    document.querySelectorAll('[data-prv]').forEach(b => b.onclick = () => { P.vista = b.dataset.prv; pintar(); });
    ({ cat: pCat, tar: pTar, liq: pLiq, lab: pLab })[P.vista]();
  }
  function pCat() {
    const L = P.L;
    $('prCuerpo').innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">🧴 Procedimientos propios (no están en Manager)</h3>' + (crea() ? '<button class="btn peq" id="prNuevo">+ Crear procedimiento</button>' : '') + '</div>' +
      '<p class="muted" style="font-size:13px;margin:6px 0">Los procedimientos de la app son los de Manager. Cree aquí solo los que no existan allá (p. ej. limpieza facial, masajes reductores, depilación láser, Hollywood Peeling). Salen al registrar la atención y entran a la liquidación de quien los cobró y del especialista.</p>' +
      (L.length ? '<div style="overflow:auto"><table><tr><th>Código</th><th>Procedimiento</th><th class="der">Particular</th><th class="der">TTP</th><th class="der">Convenio</th><th>Profesional · liquidación</th><th>Estado</th><th></th></tr>' + L.map(p => {
        const r = regla(p.seccion, p.nombre, p.profesional);
        return '<tr' + (p.activo ? '' : ' style="opacity:.55"') + '><td><b>' + esc(p.codigo || '') + '</b>' + (p.cups ? '<br><span class="muted" style="font-size:11px">CUPS ' + esc(p.cups) + '</span>' : '') + '</td><td><b>' + esc(p.nombre) + '</b><br><span class="pr-pill">Propio (no está en Manager)</span><span class="muted" style="font-size:12px">' + esc(secTxt(p.seccion)) + (p.especialidad ? ' · ' + esc(p.especialidad) : '') + '</span></td>' +
          '<td class="der">' + pesos(p.precio) + '</td><td class="der">' + pesos(p.ttp) + '</td><td class="der">' + pesos(p.conv) + '</td><td>' + esc(p.profesional || '—') + '<br><span class="muted" style="font-size:12px">' + reglaTxt(r) + '</span></td>' +
          '<td>' + (p.estado_rev === 'POR REVISAR' ? '<span class="pr-pill n">Por revisar</span>' : p.estado_rev === 'APROBADO' ? '<span class="pr-pill v">Aprobado</span>' : '<span class="pr-pill">' + esc(p.estado_rev) + '</span>') + (p.activo ? '' : '<span class="pr-pill r">Inactivo</span>') + '<br><span class="muted" style="font-size:11px">' + esc(p.creado_por || '') + '</span></td>' +
          '<td style="white-space:nowrap">' + ((ger() || (p.estado_rev === 'POR REVISAR' && YO && p.creado_por === YO.nombre)) ? '<button class="btn sec peq" data-pre="' + esc(p.codigo) + '">Editar</button> ' : '') +
          (ger() ? (p.estado_rev === 'POR REVISAR' ? '<button class="btn peq" data-prg="APROBAR|' + esc(p.codigo) + '">Aprobar</button> ' : '') + '<button class="btn sec peq" data-prg="' + (p.activo ? 'DESACTIVAR' : 'ACTIVAR') + '|' + esc(p.codigo) + '">' + (p.activo ? 'Desactivar' : 'Activar') + '</button> <button class="btn sec peq" data-prg="ENLAZAR|' + esc(p.codigo) + '">Enlazar a Manager</button> <button class="btn sec peq" data-prg="BORRAR|' + esc(p.codigo) + '">Borrar</button>' : '') + '</td></tr>';
      }).join('') + '</table></div>' : '<p class="muted">Aún no hay procedimientos propios.</p>') + '</div>';
    if ($('prNuevo')) $('prNuevo').onclick = () => form(null);
    document.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => form(P.L.find(p => p.codigo === b.dataset.pre)));
    document.querySelectorAll('[data-prg]').forEach(b => b.onclick = async () => {
      const [acc, cod] = b.dataset.prg.split('|'); let val = null;
      if (acc === 'ENLAZAR') { val = prompt('Nombre EXACTO del procedimiento en Manager (como sale al registrar la atención). El propio quedará inactivo para que no se duplique:', ''); if (!val) return; }
      if (acc === 'BORRAR' && !confirm('¿Borrar el procedimiento ' + cod + '? Solo se puede si nunca se ha usado; si ya se usó, desactívelo.')) return;
      const { error } = await sb.rpc('proc_gerencia', { p_codigo: cod, p_accion: acc, p_valor: val });
      if (error) return toast('No se pudo: ' + error.message); toast('✓ Listo'); limpiarCache(); await cargar(); pintar();
    });
  }
  function form(p) {
    if (!crea()) return;
    const v = $('prDlg'); if (v) v.remove(); p = p || {}; const nuevo = !p.codigo, r = p.codigo ? regla(p.seccion, p.nombre, p.profesional) : null;
    const secs = (typeof SECCIONES !== 'undefined' ? SECCIONES : [['PROCEDIMIENTOS', 'Procedimientos']]).filter(s => s[0] !== 'CONSULTA');
    document.body.insertAdjacentHTML('beforeend', '<div id="prDlg" class="prm"><div class="card"><h3 style="margin:0 0 6px;color:var(--v)">' + (nuevo ? '✍️ Agregar a mano (no está en Manager)' : 'Editar ' + esc(p.codigo)) + '</h3>' +
      '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Para procedimientos, servicios o medicamentos que no estén en Manager. Antes, búsquelo en la lista: si ya existe, use ese. Gerencia lo cuadra después con el CUPS o el código de Manager. ' + (ger() ? '' : 'Queda «por revisar» hasta que gerencia lo apruebe.') + '</p>' +
      '<label>Nombre del procedimiento, servicio o medicamento</label><input id="pfN" maxlength="120" value="' + esc(p.nombre || '') + '"' + (nuevo ? '' : ' disabled') + ' placeholder="Ej.: LIMPIEZA FACIAL PROFUNDA · DICLOFENACO AMPOLLA 75 MG">' +
      '<div class="grid g3"><div><label>Sección donde se registra</label><select id="pfS"' + (nuevo ? '' : ' disabled') + '>' + secs.map(s => '<option value="' + s[0] + '"' + ((p.seccion || 'PROCEDIMIENTOS') === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>').join('') + '</select></div>' +
      '<div><label>Especialidad / línea (agenda)</label><input id="pfE" list="pfEL" value="' + esc(p.especialidad || '') + '" placeholder="Ej.: Línea estética"><datalist id="pfEL">' + P.ESP.map(e => '<option>' + esc(e.nombre) + '</option>').join('') + '<option>Línea estética</option></datalist></div>' +
      '<div><label>Profesional que lo hace</label><input id="pfP" value="' + esc(p.profesional || '') + '"></div></div>' +
      '<div class="grid g3"><div><label>Código interno</label><input id="pfC" value="' + esc(p.codigo || '') + '" placeholder="AMI-0001 (automático)"' + (nuevo ? '' : ' disabled') + '></div><div><label>CUPS (opcional)</label><input id="pfCu" value="' + esc(p.cups || '') + '"></div><div></div></div>' +
      '<div class="grid g3"><div><label>Valor cobrado particular</label><input id="pfPP" inputmode="numeric" value="' + (p.precio ? Math.round(p.precio) : '') + '"></div><div><label>Valor cobrado TTP</label><input id="pfPT" inputmode="numeric" value="' + (p.ttp && p.ttp !== p.precio ? Math.round(p.ttp) : '') + '" placeholder="igual al particular"></div><div><label>Valor cobrado convenio</label><input id="pfPC" inputmode="numeric" value="' + (p.conv && p.conv !== p.precio ? Math.round(p.conv) : '') + '" placeholder="igual al particular"></div></div>' +
      (nuevo ? '<label style="margin-top:8px">Valor pagado al profesional (obligatorio)</label><div class="grid g3"><div><select id="pfLT"><option value="">— Escoja —</option><option value="FIJO">Valor fijo en pesos</option><option value="PORC">Porcentaje del valor cobrado</option><option value="NO">No se le paga a nadie (medicamento, insumo o lo hace la clínica)</option></select></div><div><input id="pfLV" inputmode="decimal" placeholder="Valor $ o %"></div><div></div></div>' : '<p class="muted" style="font-size:12.5px">Liquidación al especialista: ' + reglaTxt(r) + ' (se cambia en «Tarifas del especialista»).</p>') +
      '<div id="pfMsg"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn sec" id="pfNo">Cerrar</button><button class="btn" id="pfOk">Guardar</button></div></div></div>');
    $('pfNo').onclick = () => $('prDlg').remove();
    $('pfOk').onclick = async () => {
      const d = { nombre: $('pfN').value, seccion: $('pfS').value, especialidad: $('pfE').value, profesional: $('pfP').value, codigo: $('pfC').value, cups: $('pfCu').value, precio: $('pfPP').value, precio_ttp: $('pfPT').value, precio_convenio: $('pfPC').value };
      if (nuevo) { d.liq_tipo = $('pfLT').value; d.liq_valor = $('pfLV').value; if (!d.liq_tipo && !ger()) return msg('pfMsg', 'Escoja cuánto se le paga al profesional (o «No se le paga a nadie»).', 'mal'); if ((d.liq_tipo === 'FIJO' || d.liq_tipo === 'PORC') && !n(d.liq_valor)) return msg('pfMsg', 'Escriba el valor o el porcentaje que se le paga al profesional.', 'mal'); if ((d.liq_tipo === 'FIJO' || d.liq_tipo === 'PORC') && !String(d.profesional || '').trim()) return msg('pfMsg', 'Escriba el nombre del profesional que lo hace.', 'mal'); }
      $('pfOk').disabled = true;
      const { data, error } = nuevo ? await sb.rpc('proc_crear', { p: d }) : await sb.rpc('proc_editar', { p_codigo: p.codigo, p: d });
      $('pfOk').disabled = false;
      if (error) return msg('pfMsg', esc(error.message), 'mal');
      toast(nuevo ? '✓ ' + (data && data.codigo) + ' agregado' + (ger() ? '' : ' · gerencia lo cuadra con el CUPS') : '✓ Guardado'); $('prDlg').remove(); limpiarCache(); if (typeof p.__cb === 'function') { try { await p.__cb(Object.assign({}, d, data || {})); } catch (e) {} } if ($('prCuerpo')) { await cargar(); pintar(); }
    };
  }
  /* v57: abrir «Agregar a mano» desde Registrar paciente u otra pantalla */
  window.procNuevo = function (pre, cb) { form(Object.assign({}, pre || {}, { codigo: '', __cb: cb })); };
  function limpiarCache() { try { if (typeof CACHE_SERV !== 'undefined') Object.keys(CACHE_SERV).forEach(k => delete CACHE_SERV[k]); } catch (e) {} }
  function pTar() {
    const R = P.R;
    $('prCuerpo').innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">💵 Cuánto se le liquida al especialista por procedimiento</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Se define al registrar la atención (si falta) o aquí. Quien la definió y cuándo queda guardado; gerencia la revisa o la corrige.</p>' +
      (ger() ? '<button class="btn sec peq" id="prTN">+ Definir tarifa</button>' : '') +
      (R.length ? '<div style="overflow:auto;margin-top:8px"><table><tr><th>Procedimiento</th><th>Profesional</th><th>Liquidación</th><th>Definió</th><th>Revisión</th><th></th></tr>' + R.map(r => '<tr><td><b>' + esc(r.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(secTxt(r.seccion)) + '</span></td><td>' + esc(r.profesional || 'Cualquiera') + '</td><td><b>' + reglaTxt(r) + '</b></td><td style="font-size:12.5px">' + esc(r.definido_por || '') + '<br><span class="muted">' + new Date(r.definido_en).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + '</span></td>' +
        '<td>' + (r.revisado ? '<span class="pr-pill v">Revisada · ' + esc(String(r.revisado_por || '').split(' ')[0]) + '</span>' : '<span class="pr-pill n">Por revisar</span>') + '</td><td style="white-space:nowrap">' + (ger() ? (r.revisado ? '' : '<button class="btn peq" data-prok="' + r.id + '">Revisada</button> ') + '<button class="btn sec peq" data-prc="' + r.id + '">Corregir</button>' : '') + '</td></tr>').join('') + '</table></div>' : '<p class="muted">Aún no hay tarifas definidas.</p>') + '</div>';
    document.querySelectorAll('[data-prok]').forEach(b => b.onclick = async () => { const { error } = await sb.rpc('proc_liq_revisar', { p_id: +b.dataset.prok }); if (error) return toast(error.message); await cargar(); pintar(); });
    document.querySelectorAll('[data-prc]').forEach(b => b.onclick = () => { const r = P.R.find(x => x.id === +b.dataset.prc); dlgTarifa([{ seccion: r.seccion, nombre: r.nombre, profesional: r.profesional, precio: null }], true).then(async () => { await cargar(); pintar(); }); });
    if ($('prTN')) $('prTN').onclick = () => { const nom = prompt('Nombre exacto del procedimiento (como sale al registrar):', ''); if (!nom) return; const sec = prompt('Sección (DERMATOLOGIA, GINECOLOGIA, RADIOLOGIA, PROCEDIMIENTOS…):', 'DERMATOLOGIA'); if (!sec) return; dlgTarifa([{ seccion: sec.toUpperCase(), nombre: nom.toUpperCase(), profesional: prompt('Profesional (vacío = cualquiera):', '') || '', precio: null }], true).then(async () => { await cargar(); pintar(); }); };
  }
  async function pLiq() {
    const h = hoyISO(), d0 = P.desde || h.slice(0, 8) + '01', d1 = P.hasta || h;
    $('prCuerpo').innerHTML = '<div class="card"><div class="grid g4" style="align-items:end"><div><label>Desde</label><input type="date" id="plD" value="' + d0 + '"></div><div><label>Hasta</label><input type="date" id="plH" value="' + d1 + '"></div><div><button class="btn peq" id="plVer">Ver</button></div><div>' + (ger() ? '<button class="btn sec peq" id="plRec">Completar pendientes con las tarifas</button>' : '') + '</div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 0">Atenciones registradas en la app nube con liquidación al especialista. Las <b>PENDIENTES</b> no tenían tarifa: defínala en «Tarifas del especialista» y toque «Completar pendientes». (La liquidación de especialistas del 360 viejo sigue en la pantalla «Especialistas».)</p></div><div id="plRes"><p class="muted">Cargando…</p></div>';
    $('plVer').onclick = () => { P.desde = $('plD').value; P.hasta = $('plH').value; pLiq(); };
    if ($('plRec')) $('plRec').onclick = async () => { const { data, error } = await sb.rpc('proc_recalcular', { p_desde: $('plD').value, p_hasta: $('plH').value }); if (error) return toast(error.message); toast('✓ Completadas: ' + ((data && data.completados) || 0)); pLiq(); };
    const { data, error } = await sb.from('atenciones').select('id,fecha,paciente,documento,seccion,tipo_usuario,liq_esp,liq_esp_pendiente,registrado_por,estado').gte('fecha', d0).lte('fecha', d1).neq('liq_esp', '[]').limit(3000);
    if (error) { $('plRes').innerHTML = '<div class="aviso mal">' + esc(error.message) + '</div>'; return; }
    const filas = []; (data || []).filter(a => a.estado !== 'ANULADA').forEach(a => (a.liq_esp || []).forEach(it => filas.push(Object.assign({ fecha: a.fecha, paciente: a.paciente, tipo_usuario: a.tipo_usuario }, it))));
    const por = {}; filas.forEach(f => { const k = (f.profesional || 'Sin profesional') + ' · ' + secTxt(f.seccion); (por[k] = por[k] || []).push(f); });
    $('plRes').innerHTML = Object.keys(por).sort().map(k => { const X = por[k], tot = X.reduce((s, f) => s + n(f.liquida), 0), pend = X.filter(f => f.estado === 'PENDIENTE');
      return '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">👩‍⚕️ ' + esc(k) + ' · ' + pesos(tot) + (pend.length ? ' <span class="pr-pill r">' + pend.length + ' PENDIENTE(S)</span>' : '') + '</h3><div style="overflow:auto"><table><tr><th>Fecha</th><th>Paciente</th><th>Procedimiento</th><th class="der">Cobrado</th><th>Tarifa</th><th class="der">Se le liquida</th></tr>' +
        X.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).map(f => '<tr' + (f.estado === 'PENDIENTE' ? ' style="background:#fff5f4"' : '') + '><td>' + esc(String(f.fecha).slice(5).split('-').reverse().join('/')) + '</td><td>' + esc(f.paciente) + ' <span class="muted" style="font-size:11px">' + esc(f.tipo_usuario || '') + '</span></td><td>' + esc(f.nombre) + '</td><td class="der">' + pesos(f.precio) + '</td><td>' + (f.estado === 'PENDIENTE' ? '<span class="pr-pill r">PENDIENTE</span>' : reglaTxt({ tipo: f.tipo, valor: f.regla })) + '</td><td class="der"><b>' + (f.estado === 'PENDIENTE' ? '—' : pesos(f.liquida)) + '</b></td></tr>').join('') + '</table></div></div>'; }).join('') || '<div class="card"><p class="muted" style="margin:0">No hay atenciones con liquidación al especialista en estas fechas.</p></div>';
  }

  /* Liquidación del laboratorio (gerencia): exámenes facturados en Manager con su costo de remisión; los PENDIENTES se completan aquí y quedan guardados */
  async function pLab() {
    const h = hoyISO(), d0 = P.ldesde || h, d1 = P.lhasta || h;
    $('prCuerpo').innerHTML = '<div class="card"><div class="grid g4" style="align-items:end"><div><label>Desde</label><input type="date" id="lbD" value="' + d0 + '"></div><div><label>Hasta</label><input type="date" id="lbH" value="' + d1 + '"></div><div><button class="btn peq" id="lbVer">Ver</button></div><div><button class="btn sec peq" id="lbTraer">Traer de Manager ahora</button></div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 0">Los exámenes de laboratorio facturados en Manager pasan solos a la pantalla de Laboratorio con cada copia del espejo. El costo de remisión (lo que se le paga al laboratorio externo) sale de lo que ya se definió; si no hay, queda <b>PENDIENTE</b>: escríbalo aquí y queda guardado para los siguientes del mismo examen.</p></div><div id="lbRes"><p class="muted">Cargando…</p></div>';
    $('lbVer').onclick = () => { P.ldesde = $('lbD').value; P.lhasta = $('lbH').value; pLab(); };
    $('lbTraer').onclick = async () => { const { data, error } = await sb.rpc('lab_desde_manager', { p_desde: $('lbD').value }); if (error) return toast(error.message); toast('✓ Nuevos: ' + data.nuevos + ' · enlazados: ' + data.enlazados); pLab(); };
    const { data, error } = await sb.from('lab_examenes').select('id,fecha,paciente,documento,examen,cod,factura,cajero,valor,costo_remision,costo_estado,costo_por,laboratorio_ext,origen,resultado').gte('fecha', d0).lte('fecha', d1).neq('resultado', 'ANULADO').order('fecha').order('id').limit(3000);
    if (error) { $('lbRes').innerHTML = '<div class="aviso mal">' + esc(error.message) + '</div>'; return; }
    const L = data || [], pend = L.filter(x => x.costo_estado !== 'OK'), tot = L.reduce((s, x) => s + n(x.costo_remision), 0), cob = L.reduce((s, x) => s + n(x.valor), 0);
    const porLab = {}; L.filter(x => x.costo_estado === 'OK').forEach(x => { const k = x.laboratorio_ext || 'Sin laboratorio'; porLab[k] = (porLab[k] || 0) + n(x.costo_remision); });
    $('lbRes').innerHTML = '<div class="card"><b>' + L.length + ' examen(es)</b> · cobrado ' + pesos(cob) + ' · costo de remisión ' + pesos(tot) + (pend.length ? ' · <span class="pr-pill r">' + pend.length + ' PENDIENTE(S)</span>' : ' · <span class="pr-pill v">sin pendientes</span>') +
      '<br><span class="muted" style="font-size:12.5px">' + Object.keys(porLab).map(k => esc(k) + ': ' + pesos(porLab[k])).join(' · ') + '</span></div>' +
      '<div class="card" style="overflow:auto"><table><tr><th>Fecha</th><th>Paciente</th><th>Examen</th><th>Factura · cajero</th><th class="der">Cobrado</th><th>Costo de remisión</th></tr>' + L.map(x => '<tr' + (x.costo_estado !== 'OK' ? ' style="background:#fff5f4"' : '') + '><td>' + esc(String(x.fecha).slice(5).split('-').reverse().join('/')) + '</td><td>' + esc(x.paciente || '') + '<br><span class="muted" style="font-size:11px">' + esc(x.documento || '') + '</span></td><td>' + esc(x.examen) + '<br><span class="muted" style="font-size:11px">' + esc(x.cod || '') + ' · ' + esc(x.origen) + '</span></td><td style="font-size:12.5px">' + esc(x.factura || '—') + '<br>' + esc(x.cajero || '') + '</td><td class="der">' + pesos(x.valor) + '</td>' +
        '<td>' + (x.costo_estado === 'OK' ? '<b>' + pesos(x.costo_remision) + '</b> <span class="muted" style="font-size:11px">' + esc(x.laboratorio_ext || '') + '</span>' : '<div style="display:flex;gap:4px;flex-wrap:wrap"><input id="lc' + x.id + '" inputmode="numeric" placeholder="$ costo" style="width:90px"><input id="ll' + x.id + '" placeholder="Laboratorio" style="width:110px"><button class="btn peq" data-lbc="' + x.id + '">Guardar</button></div>') + '</td></tr>').join('') + '</table>' + (L.length ? '' : '<p class="muted">Sin exámenes en estas fechas.</p>') + '</div>';
    document.querySelectorAll('[data-lbc]').forEach(b => b.onclick = async () => { const id = +b.dataset.lbc, c = n(String($('lc' + id).value).replace(/\D/g, '')); if (!c && $('lc' + id).value.trim() !== '0') return toast('Escriba el costo.');
      const { data, error } = await sb.rpc('lab_costo_fijar', { p_id: id, p_costo: c, p_laboratorio: $('ll' + id).value.trim() || null, p_guardar: true }); if (error) return toast(error.message); toast('✓ Guardado' + (data && data.otros_completados ? ' · también se completaron ' + data.otros_completados + ' iguales' : '')); pLab(); });
  }

  /* Diálogo: ¿cuánto se le liquida al especialista? (uno o varios procedimientos) → resuelve {clave: regla|null} */
  function dlgTarifa(items, corregir) {
    return new Promise(res => {
      const v = $('prDlg'); if (v) v.remove(); estilos();
      document.body.insertAdjacentHTML('beforeend', '<div id="prDlg" class="prm"><div class="card"><h3 style="margin:0 0 4px;color:var(--v)">💵 ¿Cuánto se le liquida al especialista por este procedimiento?</h3><p class="muted" style="font-size:13px;margin:0 0 8px">' + (corregir ? 'Corrección de gerencia.' : 'Queda guardado para la próxima vez. Si no lo sabe, déjelo en «Dejar pendiente»: gerencia lo completa.') + '</p>' +
        items.map((it, i) => '<div style="border:1px solid #eadff0;border-radius:12px;padding:8px 10px;margin:6px 0"><b>' + esc(it.nombre) + '</b> <span class="muted" style="font-size:12px">' + esc(secTxt(it.seccion)) + (it.precio != null ? ' · cobrado ' + pesos(it.precio) : '') + '</span>' +
          '<div class="grid g3" style="align-items:end;margin-top:4px"><div><label>Profesional</label><input id="dtP' + i + '" value="' + esc(it.profesional || '') + '"></div><div><label>Cómo</label><select id="dtT' + i + '"><option value="">Dejar pendiente</option><option value="FIJO">Valor fijo ($)</option><option value="PORC">Porcentaje (%)</option><option value="NO">No se le liquida</option></select></div><div><label>Valor</label><input id="dtV' + i + '" inputmode="decimal" placeholder="$ o %"></div></div></div>').join('') +
        '<div id="dtMsg"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn sec" id="dtNo">Volver</button><button class="btn" id="dtOk">Guardar y continuar</button></div></div></div>');
      $('dtNo').onclick = () => { $('prDlg').remove(); res(null); };
      $('dtOk').onclick = async () => {
        const out = [];
        for (let i = 0; i < items.length; i++) {
          const t = $('dtT' + i).value, val = n(String($('dtV' + i).value).replace(',', '.')), prof = $('dtP' + i).value.trim();
          if ((t === 'FIJO' || t === 'PORC') && !val) return msg('dtMsg', 'Escriba el valor de «' + esc(items[i].nombre) + '» o déjelo pendiente.', 'mal');
          if (t === 'PORC' && val > 100) return msg('dtMsg', 'El porcentaje no puede pasar de 100.', 'mal');
          out.push({ it: items[i], t, val, prof });
        }
        $('dtOk').disabled = true;
        for (const o of out) {
          o.it.profesional = o.prof;
          if (!o.t) continue;
          const { error } = await sb.rpc('proc_liq_fijar', { p_seccion: o.it.seccion, p_nombre: o.it.nombre, p_profesional: o.prof, p_tipo: o.t, p_valor: o.val });
          if (error) { $('dtOk').disabled = false; return msg('dtMsg', esc(o.it.nombre) + ': ' + esc(error.message), 'mal'); }
          P.R.push({ seccion: o.it.seccion, nombre: o.it.nombre, profesional: o.prof, tipo: o.t, valor: o.val });
        }
        $('prDlg').remove(); res(out);
      };
    });
  }

  /* Gancho al registrar una atención (index.html → bGuardar). Devuelve false si la persona tocó «Volver». */
  /* v120: vista previa de lo que se le liquida al especialista, antes de guardar el cobro */
  window.procLiqPrevia = async function (seccion, items, tipo) {
    try { const noms = [...new Set(items.map(i => i.nombre))]; if (!noms.length || SEC_ESP.indexOf(seccion) < 0) return null;
      const [{ data: R }, { data: E }] = await Promise.all([sb.from('proc_liq').select('*').in('nombre', noms), sb.from('especialidades').select('nombre,profesional').eq('activa', true)]);
      P.R = P.R.filter(r => noms.indexOf(r.nombre) < 0).concat(R || []);
      const espDeSec = Object.keys(typeof ACI_MAPA !== 'undefined' ? ACI_MAPA : {}).find(k => ACI_MAPA[k] === seccion), prof = ((E || []).find(e => e.nombre === espDeSec) || {}).profesional || '';
      let tot = 0, pend = 0; items.forEach(it => { const r = regla(seccion, it.nombre, prof, tipo); if (!r) pend++; else tot += r.tipo === 'FIJO' ? n(r.valor) : r.tipo === 'PORC' ? Math.round(n(it.precio) * n(r.valor) / 100) : 0; });
      return { total: tot, pendientes: pend, profesional: prof };
    } catch (e) { return null; } };
  window.procAntesDeGuardar = async function (fila) {
    try {
      const items = fila.items || []; if (!items.length) return true;
      const noms = [...new Set(items.map(i => i.nombre))];
      const [{ data: S }, { data: R }, { data: E }] = await Promise.all([sb.from('servicios').select('nombre,seccion,propio,liquida_esp,profesional,especialidad').in('nombre', noms).eq('tipo_usuario', 'PARTICULAR'),
        sb.from('proc_liq').select('*').in('nombre', noms), sb.from('especialidades').select('nombre,profesional').eq('activa', true)]);
      P.R = P.R.filter(r => noms.indexOf(r.nombre) < 0).concat(R || []);
      const espDeSec = Object.keys(typeof ACI_MAPA !== 'undefined' ? ACI_MAPA : {}).find(k => ACI_MAPA[k] === fila.seccion);
      const profSec = ((E || []).find(e => e.nombre === espDeSec) || {}).profesional || '';
      const aplica = items.map(it => { const s = (S || []).find(x => x.nombre === it.nombre && x.seccion === fila.seccion) || (S || []).find(x => x.nombre === it.nombre) || {};
        const usa = SEC_ESP.indexOf(fila.seccion) >= 0 || (s.propio && s.liquida_esp) || (!!s.propio && !!regla(fila.seccion, it.nombre, s.profesional));
        return usa ? { nombre: it.nombre, seccion: fila.seccion, precio: n(it.precio), profesional: s.profesional || profSec || '' } : null; }).filter(Boolean);
      if (!aplica.length) return true;
      const faltan = aplica.filter((a, i) => aplica.findIndex(z => z.nombre === a.nombre) === i && !regla(a.seccion, a.nombre, a.profesional, fila.tipo_usuario));
      if (faltan.length) { const r = await dlgTarifa(faltan, false); if (r === null) return false; }
      let pend = false;
      fila.liq_esp = aplica.map(a => { const r = regla(a.seccion, a.nombre, a.profesional, fila.tipo_usuario);
        if (!r) { pend = true; return Object.assign({}, a, { estado: 'PENDIENTE', liquida: null }); }
        return Object.assign({}, a, { tipo: r.tipo, regla: n(r.valor), estado: 'OK', liquida: r.tipo === 'FIJO' ? n(r.valor) : r.tipo === 'PORC' ? Math.round(a.precio * n(r.valor) / 100) : 0 }); });
      fila.liq_esp_pendiente = pend;
      if (pend) toast('⚠️ Liquidación del especialista PENDIENTE: gerencia la completa.', 5000);
      return true;
    } catch (e) { console.warn('procAntesDeGuardar', e); return true; }
  };

  window.procEntrar = async function () {
    estilos(); const s = $('t-procs'); s.classList.add('prm');
    if (!s.dataset.ok) { s.dataset.ok = '1'; s.innerHTML = '<div class="pr-hero"><div><h2>🧴 Procedimientos y liquidación al especialista</h2><p>Procedimientos propios que no están en Manager y cuánto se le liquida al especialista por cada procedimiento.</p></div></div><div class="pr-tabs" id="prTabs"></div><div id="prCuerpo"><p class="muted">Cargando…</p></div>'; }
    try { await cargar(); pintar(); } catch (e) { $('prCuerpo').innerHTML = '<div class="aviso mal">' + esc(e.message || e) + '</div>'; }
  };
  const espera = setInterval(() => { if (typeof YO !== 'undefined' && YO) { clearInterval(espera); if (ger()) cargar().catch(() => {}); const t = $('t-procs'); if (t && !t.classList.contains('oculto')) window.procEntrar(); } }, 1600);
})();
