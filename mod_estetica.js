/* AMI SALUD 360 Nube · ESTÉTICA: MINI HISTORIA DE LA BACTERIÓLOGA (v287 · 22 dic 2026)
   Pedido por Edwin: cuando recepción factura una limpieza facial (profunda o superficial), un masaje u otro procedimiento de la sección
   ESTÉTICA (menos las consultas de medicina estética, que son del médico), la paciente le aparece a la bacterióloga en su pantalla.
   Ella abre la mini historia: valoración de la piel, qué le hizo y cómo, productos que le aplicó, reacciones, recomendaciones y control.
   Al firmar queda con su nombre y su firma; solo se corrige el mismo día. Se imprime con el formato de las historias (logo de AMI SALUD).
   Gerencia ve todas (cuadro «Estética» y pestaña en Historias clínicas). La cita de «Limpieza facial y masajes» queda a nombre de ella.
   Base: tabla est_historias (RLS: cada quien las suyas, gerencia todas), rpc est_pendientes, meta «est_cargos» (texto bajo la firma). */
(function () {
  const ESP = 'Estética', AGENDA = 'Limpieza facial y masajes', S = { tab: 'pend', L: [], H: [], rec: null };
  const e = x => esc(String(x == null ? '' : x)), vac = v => !String(v == null ? '' : v).trim();
  const fe = f => String(f || '').slice(0, 10).split('-').reverse().join('/'), fh = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const tit = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  const hoyB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const vista = () => !!(window.czVista && window.czVista());
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const rol = () => String((vista() && window.czVista().rol) || (typeof YO !== 'undefined' && YO && YO.rol) || '');
  const N_PROD = 10, kt = (f, c) => 'prod~' + f + '~' + c, PC = ['Producto', 'Cantidad u observación'];

  /* ═════════ Formato para imprimir (usa la misma página de las historias) ═════════ */
  const c = (k, t, tp, o) => ({ k, t, tp: tp || 't', o });
  const PIEL = ['Normal', 'Seca', 'Grasa', 'Mixta', 'Sensible', 'Deshidratada'], FOTO = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  function registrar() {
    const H = window.HCF; if (!H || !H.F) return false; if (H.F[ESP]) return true;
    H.F[ESP] = { i: '💆', col: '#b0487a', cups: ['', ''], serv: null, n: 'PROCEDIMIENTOS COSMÉTICOS (DERIVADOS DE DERMATOLOGÍA)', dx: '',
      rot: { motivo: 'Procedimiento realizado', examen_fisico: 'Qué se le hizo (técnica y pasos)', recomendaciones: 'Recomendaciones al paciente' },
      g: [{ t: 'Valoración antes del procedimiento', pos: 'ant', items: [c('piel', 'Tipo de piel', 's', PIEL), c('fototipo', 'Fototipo (Fitzpatrick)', 's', FOTO), c('hallazgos', 'Cómo encontré la piel', 'a'), c('alergias', 'Alergias o contraindicaciones'), c('embarazo', '¿Embarazo o lactancia?', 's', ['No', 'Sí', 'No aplica']), c('tratamientos', 'Medicamentos o tratamientos que usa en la piel')] },
        { t: 'Detalles del procedimiento', pos: 'ef', items: [c('duracion', 'Duración (minutos)'), c('consent', 'Consentimiento informado', 's', ['Firmado', 'No firmado', 'No aplica']), { k: 'prod', t: 'Productos aplicados', filas: Array.from({ length: N_PROD }, (_, i) => String(i + 1)), cols: PC.map(x => [x]) }] },
        { t: 'Reacciones y observaciones', pos: 'plan', items: [c('reaccion', '¿Hubo reacción o evento adverso?', 's', ['No', 'Sí']), c('reaccion_cual', 'Cuál y qué se hizo', 'a'), c('observ', 'Observaciones', 'a')] }] };
    const l0 = H.lista; H.lista = () => l0().filter(k => k !== ESP); return true;
  }
  if (!registrar()) { const t0 = setInterval(() => { if (registrar()) clearInterval(t0); }, 500); }

  /* Qué se le hace en cada procedimiento: texto de partida que ella corrige */
  const PLANT = [
    [/LIMPIEZA FACIAL PROFUNDA/i, 'Previo lavado de manos y uso de guantes. Desmaquillado y limpieza con gel limpiador. Exfoliación. Vapor (ozono) por 8 a 10 minutos. Extracción manual de comedones con técnica aséptica. Alta frecuencia. Tónico. Mascarilla según tipo de piel por 15 minutos. Hidratante y protector solar.'],
    [/LIMPIEZA FACIAL SUPERFICIAL/i, 'Previo lavado de manos y uso de guantes. Desmaquillado y limpieza con gel limpiador. Exfoliación suave. Tónico. Mascarilla según tipo de piel. Hidratante y protector solar.'],
    [/MASAJE/i, 'Paciente en camilla, posición cómoda. Aceite o crema de masaje. Masaje relajante con maniobras de effleurage, amasamiento y fricción en espalda, cuello y hombros. Retiro del producto.']];
  const RECO = 'Usar protector solar todos los días y volver a aplicarlo cada 3 horas. No maquillarse en las próximas 12 horas. No exponerse al sol ni a calor fuerte por 48 horas. No manipular ni tocar las lesiones. Lavar la cara con jabón suave dos veces al día e hidratar. Consultar si aparece enrojecimiento que no cede, ardor fuerte o ampollas.';

  /* ═════════ Datos ═════════ */
  let CARGOS = null; async function cargos() { if (CARGOS) return CARGOS; const { data } = await sb.from('meta').select('valor').eq('clave', 'est_cargos').maybeSingle().then(r => r, () => ({})); return CARGOS = (data && data.valor) || {}; }
  let BACT = null; async function esBact() { if (BACT === null) { const { data } = await sb.from('meta').select('valor').eq('clave', 'lab_bacteriologas').maybeSingle().then(r => r, () => ({})); BACT = new Set(((data && data.valor && data.valor.ids) || []).map(Number)); } const id = vista() ? window.czVista().id : (YO && YO.id); return BACT.has(Number(id)); }
  const desde = () => { const d = new Date(hoyB() + 'T12:00:00'); d.setDate(d.getDate() - 7); return d.toISOString().slice(0, 10); };
  async function pendientes() { const { data, error } = await sb.rpc('est_pendientes', { p_desde: desde() }); if (error) throw error; return data || []; }
  async function citasHoy() { const { data } = await sb.from('citas').select('codigo,paciente,documento,hora,estado,profesional').eq('especialidad', AGENDA).eq('fecha', hoyB()).order('hora').then(r => r, () => ({})); return (data || []).filter(x => !/CANCEL|REASIGN/i.test(x.estado || '')); }

  /* ═════════ Cuadro y botón en la pantalla ═════════ */
  window.estKpi = async function () {
    if (!(await esBact())) return ''; let L = []; try { L = await pendientes(); } catch (x) { return ''; }
    const P = L.filter(x => !x.estado || x.estado === 'BORRADOR'), noms = P.slice(0, 4).map(x => '<b>' + e(tit(String(x.paciente || '').split(/\s+/).slice(0, 2).join(' '))) + '</b>: ' + e(tit((x.procs || []).join(', ')))).join(' · ');
    return '<div class="cz-k ' + (P.length ? 'p2' : 'p5') + '" data-ico="💆" data-czest="1" style="cursor:pointer"><i>💆</i><span>Procedimientos cosméticos (dermatología): pacientes por atender</span><b>' + (P.length ? P.length + ' paciente' + (P.length === 1 ? '' : 's') : 'Nadie en espera ✅') + '</b><small>' + (P.length ? noms : 'Cuando recepción facture una limpieza facial o un masaje, la paciente aparece aquí') + '</small></div>';
  };
  window.estBoton = function () {
    const r = rol(); if (!/^(LABORATORIO|GERENCIA)$/.test(r)) return '';
    const b = '<button class="cz-m m" data-ico="💆" data-czest="1"><span class="ic">💆</span><b>Procedimientos cosméticos</b><small>' + (r === 'GERENCIA' ? 'Mini historias de limpiezas faciales y masajes' : 'Mini historia de limpiezas faciales y masajes') + '</small></button>';
    if (r === 'GERENCIA') return b; if (BACT !== null) return BACT.has(Number(vista() ? window.czVista().id : YO.id)) ? b : '';
    esBact().then(si => { const x = document.getElementById('estSlot'); if (x) x.outerHTML = si ? b : ''; }); return '<span id="estSlot"></span>';
  };
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-czest]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); window.estVista(); }, true);

  /* ═════════ Pantalla ═════════ */
  function pantalla(html) { const sec = $('t-cuadros'); if (sec.classList.contains('oculto')) irA('cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros'); sec.innerHTML = html; return sec; }
  const CSS = '.esT{display:flex;gap:6px;flex-wrap:wrap}.esT button{border:1px solid #e3c4d5;background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}.esT button.on{background:#b0487a;color:#fff;border-color:#b0487a}' +
    '.esR{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid #f1e4eb}.esR:first-of-type{border-top:0}.esI{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:#f8e9f0;font-size:22px}' +
    '.esF{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px 12px}.esF label{display:block;font-size:12.5px;color:#5b4552;margin-bottom:2px;font-weight:600}.esF .w{grid-column:1/-1}.esF textarea{width:100%;min-height:74px}.esF select,.esF input{width:100%}' +
    '.esG{border:1px solid #ecd3e0;border-radius:14px;margin:12px 0;overflow:hidden;background:#fff}.esG>h4{margin:0;background:#fbf1f6;color:#8e2f60;padding:9px 13px;font-size:14.5px}.esG>div{padding:11px 13px}' +
    '.esPr td{padding:3px}.esPr input{width:100%}.esMic{border:0;background:#f4e3ec;border-radius:8px;padding:2px 8px;cursor:pointer;font-size:13px;margin-left:6px}.esMic.on{background:#c0392b;color:#fff}.esBar{position:sticky;bottom:0;background:#fffffff0;padding:10px 0;display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid #eee;z-index:3}';
  { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

  window.estVista = async function (tab) {
    S.tab = tab || S.tab; detener();
    const G = ger(), tabs = [['pend', '⏳ Por atender'], ['mias', G ? '📂 Todas las mini historias' : '📂 Mis mini historias']];
    const s = pantalla('<div class="cz-hero" style="background:linear-gradient(120deg,#7d2a56,#b0487a 55%,#e08bb3)"><div style="font-size:40px">💆</div><div><h2>Procedimiento cosmético · derivado de dermatología</h2><p>Limpiezas faciales, masajes y demás procedimientos de estética que factura recepción.</p></div><button class="cz-salir" id="esV">⬅ Mis cuadros</button></div>' +
      '<div class="card esT" style="padding:10px">' + tabs.map(t => '<button data-t="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div id="esB"><div class="card"><p class="muted">Cargando…</p></div></div>');
    $('esV').onclick = () => irA('cuadros'); s.querySelectorAll('.esT button').forEach(b => b.onclick = () => window.estVista(b.dataset.t));
    try { if (S.tab === 'pend') await verPend(); else await window.estArchivo($('esB')); } catch (x) { if ($('esB')) $('esB').innerHTML = '<div class="aviso mal">No se pudo cargar: ' + e(x.message) + '</div>'; }
  };

  async function verPend() {
    const [L, C] = await Promise.all([pendientes(), citasHoy()]); S.L = L; if (!$('esB')) return;
    const P = L.filter(x => !x.estado || x.estado === 'BORRADOR'), F = L.filter(x => x.estado === 'FIRMADA'), docs = new Set(L.filter(x => x.fecha === hoyB()).map(x => x.documento));
    const CS = C.filter(x => !docs.has(x.documento)), puede = (await esBact()) || ger();
    const fila = (x, i) => '<div class="esR"><span class="esI">' + (x.estado === 'FIRMADA' ? '✅' : x.estado ? '📝' : '💆') + '</span><div style="flex:1;min-width:210px"><b>' + e(x.paciente) + '</b> <span class="muted">' + e(x.documento) + '</span><br><span style="font-size:13.5px">' + e(tit((x.procs || []).join(' + '))) + '</span><br><span class="muted" style="font-size:12.5px">Facturado ' + (x.fecha === hoyB() ? 'hoy' : 'el ' + fe(x.fecha)) + ' · ' + e(x.tipo_usuario || '') + (x.registrado_por ? ' · por ' + e(tit(x.registrado_por)) : '') + (x.profesional ? ' · atendió ' + e(tit(x.profesional)) : '') + '</span></div>' +
      (x.estado === 'FIRMADA' ? (x.mia || ger() ? '<button class="btn sec peq" data-ab="' + i + '">Abrir</button>' : '<span class="chip">Firmada</span>') : puede && (!x.hid || x.mia) ? '<button class="btn peq" data-ab="' + i + '">' + (x.hid ? '✏️ Seguir llenando' : '📝 Atender y llenar') + '</button>' : '<span class="chip">En curso</span>') + '</div>';
    $('esB').innerHTML = '<div class="card"><h3 style="margin:0 0 6px;color:#8e2f60">⏳ Por atender (' + P.length + ')</h3>' + (P.length ? P.map(x => fila(x, L.indexOf(x))).join('') : '<p class="muted" style="margin:0">No hay pacientes de estética facturados sin mini historia en los últimos 7 días.</p>') + '</div>' +
      (CS.length ? '<div class="card"><h3 style="margin:0 0 6px;color:#8e2f60">🗓️ Agendadas hoy en «' + AGENDA + '» (aún sin facturar)</h3>' + CS.map(x => '<div class="esR"><span class="esI">🗓️</span><div style="flex:1"><b>' + e(x.paciente) + '</b> <span class="muted">' + e(x.documento || '') + '</span><br><span class="muted" style="font-size:13px">' + e(String(x.hora || '').slice(0, 5)) + ' · ' + e(x.estado || '') + ' · ' + e(tit(x.profesional || '')) + '</span></div></div>').join('') + '<p class="muted" style="margin:6px 0 0;font-size:12.5px">Cuando recepción la facture, pasa a «Por atender».</p></div>' : '') +
      (F.length ? '<div class="card"><h3 style="margin:0 0 6px;color:#0f6f5c">✅ Atendidas (' + F.length + ')</h3>' + F.map(x => fila(x, L.indexOf(x))).join('') + '</div>' : '') +
      (puede ? '' : '<div class="aviso">Solo la bacterióloga (o gerencia) puede llenar estas mini historias.</div>');
    $('esB').querySelectorAll('[data-ab]').forEach(b => b.onclick = () => abrirPend(S.L[+b.dataset.ab]));
  }

  async function abrirPend(x) {
    if (x.hid) { const { data, error } = await sb.from('est_historias').select('*').eq('id', x.hid).maybeSingle(); if (error || !data) return toast('No pude abrir la historia' + (error ? ': ' + error.message : ''), 6000); return form(data); }
    const procs = (x.procs || []).map(tit), tx = (x.procs || []).map(p => (PLANT.find(r => r[0].test(p)) || [0, ''])[1]).filter(Boolean);
    form({ id: null, atencion_id: x.atencion_id, cita_codigo: x.cita_codigo, fecha_atencion: x.fecha, documento: x.documento, paciente: x.paciente, procedimiento: procs.join(' + '), estado: 'BORRADOR',
      contenido: { motivo: procs.join(' + '), examen_fisico: [...new Set(tx)].join('\n\n'), recomendaciones: /LIMPIEZA/i.test(procs.join(' ')) ? RECO : '', control: '', esp: { modo: 'proc' } } });
  }

  /* ═════════ La mini historia ═════════ */
  let ACT = null;
  async function form(h) {
    detener(); ACT = h; const cc = h.contenido = h.contenido || {}; cc.esp = cc.esp || { modo: 'proc' }; const d = cc.esp;
    const mia = !h.id || Number(h.profesional_id) === Number(YO && YO.id), hoy = !h.fecha || h.fecha === hoyB(), ro = vista() || !mia || !hoy;
    const { data: P } = await sb.from('pacientes').select('*').eq('documento', h.documento).maybeSingle().then(r => r, () => ({}));
    const p = P || {}, edad = p.fecha_nac ? Math.floor((Date.now() - new Date(p.fecha_nac + 'T12:00:00')) / 31557600000) + ' años' : '—';
    const sel = (k, t, O) => '<div><label>' + t + '</label><select data-k="' + k + '"' + (ro ? ' disabled' : '') + '><option value=""></option>' + O.map(o => '<option' + (o === (d[k] || '') ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select></div>';
    const inp = (k, t, ph) => '<div><label>' + t + '</label><input data-k="' + k + '" value="' + e(d[k] || '') + '"' + (ph ? ' placeholder="' + e(ph) + '"' : '') + (ro ? ' readonly' : '') + '></div>';
    const area = (k, t, v, ph) => '<div class="w"><label>' + t + (ro ? '' : '<button type="button" class="esMic" data-mic="' + k + '" title="Dictar en esta casilla">🎙️ Dictar</button>') + '</label><textarea data-k="' + k + '"' + (ph ? ' placeholder="' + e(ph) + '"' : '') + (ro ? ' readonly' : '') + '>' + e(v) + '</textarea></div>';
    const filas = Array.from({ length: N_PROD }, (_, i) => String(i + 1)).filter((f, i) => i < 4 || !vac(d[kt(f, PC[0])]) || !vac(d[kt(f, PC[1])]));
    const prod = f => '<tr data-f="' + f + '"><td style="width:28px;color:#8e2f60;font-weight:700">' + f + '</td><td><input data-k="' + kt(f, PC[0]) + '" value="' + e(d[kt(f, PC[0])] || '') + '" placeholder="Producto (marca o nombre)"' + (ro ? ' readonly' : '') + '></td><td><input data-k="' + kt(f, PC[1]) + '" value="' + e(d[kt(f, PC[1])] || '') + '" placeholder="Cantidad, zona o cómo lo aplicó"' + (ro ? ' readonly' : '') + '></td></tr>';
    const est = h.estado === 'FIRMADA' ? '<span class="chip" style="background:#e2f5ee;color:#0f6f5c">✍️ Firmada ' + e(fh(h.firmada_en)) + ' por ' + e(tit(h.profesional)) + '</span>' : '<span class="chip" style="background:#fff4e0;color:#a85400">📝 Borrador</span>';
    pantalla('<div class="cz-hero" style="background:linear-gradient(120deg,#7d2a56,#b0487a 55%,#e08bb3)"><div style="font-size:40px">💆</div><div><h2>' + e(tit(h.paciente)) + '</h2><p>' + e(h.procedimiento) + ' · mini historia del procedimiento</p></div><button class="cz-salir" id="esV">⬅ Volver</button></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><b>' + e(p.nombre || h.paciente) + '</b> · ' + e((p.tipo_doc || 'CC') + ' ' + h.documento) + ' · ' + e(edad) + (p.sexo ? ' · ' + e({ M: 'Femenino', H: 'Masculino' }[p.sexo] || p.sexo) : '') + (p.celular ? ' · 📱 ' + e(p.celular) : '') + '<br><span class="muted" style="font-size:13px">Facturado ' + e(fe(h.fecha_atencion || h.fecha || hoyB())) + (h.id ? ' · EST-' + String(h.id).padStart(6, '0') : '') + '</span></div>' + est + '</div>' +
      (ro && !vista() && mia && !hoy ? '<div class="aviso" style="margin-top:8px">Solo se puede corregir el mismo día. Esta queda como está.</div>' : '') + (!mia ? '<div class="aviso" style="margin-top:8px">La hizo ' + e(tit(h.profesional)) + '. Usted solo la puede ver.</div>' : '') + '<div id="esCons"></div></div>' +
      '<div class="esG"><h4>1. Procedimiento</h4><div class="esF"><div class="w"><label>Procedimiento realizado</label><input data-c="motivo" value="' + e(cc.motivo || h.procedimiento) + '"' + (ro ? ' readonly' : '') + '></div>' + inp('duracion', 'Duración (minutos)', 'Ej.: 60') + sel('consent', 'Consentimiento informado', ['Firmado', 'No firmado', 'No aplica']) + '</div></div>' +
      '<div class="esG"><h4>2. Valoración antes del procedimiento</h4><div class="esF">' + sel('piel', 'Tipo de piel', PIEL) + sel('fototipo', 'Fototipo (Fitzpatrick)', FOTO) + sel('embarazo', '¿Embarazo o lactancia?', ['No', 'Sí', 'No aplica']) + inp('alergias', 'Alergias o contraindicaciones', 'Niega / cuáles') + area('hallazgos', 'Cómo encontré la piel', d.hallazgos || '', 'Ej.: comedones abiertos en zona T, poros dilatados, leve deshidratación en mejillas…') + inp('tratamientos', 'Medicamentos o tratamientos que usa en la piel', 'Ej.: ácido retinoico, isotretinoína, ninguno') + '</div></div>' +
      '<div class="esG"><h4>3. Qué le hice y cómo lo hice</h4><div class="esF">' + area('c:examen_fisico', 'Pasos y técnica', cc.examen_fisico || '', 'Describa paso a paso lo que le hizo') + '</div></div>' +
      '<div class="esG"><h4>4. Qué le apliqué</h4><div><table class="esPr" style="width:100%"><tr><th></th><th style="text-align:left">Producto</th><th style="text-align:left">Cantidad u observación</th></tr><tbody id="esPrB">' + filas.map(prod).join('') + '</tbody></table>' + (ro ? '' : '<button type="button" class="btn sec peq" id="esMas" style="margin-top:6px">＋ Otro producto</button>') + '</div></div>' +
      '<div class="esG"><h4>5. Reacciones, recomendaciones y control</h4><div class="esF">' + sel('reaccion', '¿Hubo reacción o evento adverso?', ['No', 'Sí']) + '<div class="w" id="esRc"' + (d.reaccion === 'Sí' ? '' : ' style="display:none"') + '><label>Cuál y qué se hizo</label><textarea data-k="reaccion_cual"' + (ro ? ' readonly' : '') + '>' + e(d.reaccion_cual || '') + '</textarea></div>' +
      area('c:recomendaciones', 'Recomendaciones que le di a la paciente', cc.recomendaciones || '') + area('observ', 'Observaciones', d.observ || '') + '<div><label>Próximo control sugerido</label><input data-c="control" value="' + e(cc.control || '') + '" placeholder="Ej.: en 30 días"' + (ro ? ' readonly' : '') + '><div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap">' + (ro ? '' : ['En 15 días', 'En 30 días', 'En 2 meses', 'No necesita'].map(t => '<button type="button" class="hcChip btn sec peq" data-ctl="' + t + '">' + t + '</button>').join('')) + '</div></div></div></div>' +
      '<div class="esBar">' + (ro ? '' : (h.estado === 'FIRMADA' ? '' : '<button class="btn sec" id="esG">💾 Guardar borrador</button>') + '<button class="btn" id="esF">' + (h.estado === 'FIRMADA' ? '✍️ Guardar la corrección y firmar' : '✍️ Guardar y firmar') + '</button>') + (h.id ? '<button class="btn sec" id="esP">🖨 Imprimir / PDF</button>' : '') + (!ro && h.id && h.estado !== 'FIRMADA' ? '<button class="btn sec" id="esX" style="margin-left:auto">🗑 Borrar borrador</button>' : '') + '<span class="muted" id="esMsg" style="align-self:center;font-size:13px"></span></div>');
    $('esV').onclick = () => { detener(); window.estVista(); };
    const s = $('t-cuadros');
    if (!ro) {
      s.querySelectorAll('[data-ctl]').forEach(b => b.onclick = () => { s.querySelector('[data-c="control"]').value = b.dataset.ctl; });
      s.querySelector('[data-k="reaccion"]').onchange = ev => { $('esRc').style.display = ev.target.value === 'Sí' ? '' : 'none'; };
      $('esMas').onclick = () => { const B = $('esPrB'), n = B.children.length; if (n >= N_PROD) return toast('Máximo ' + N_PROD + ' productos.'); B.insertAdjacentHTML('beforeend', prod(String(n + 1))); };
      s.querySelectorAll('[data-mic]').forEach(b => b.onclick = () => dictar(b, s.querySelector('[data-k="' + b.dataset.mic + '"]')));
      if ($('esG')) $('esG').onclick = () => guardar(false); $('esF').onclick = () => guardar(true); if ($('esX')) $('esX').onclick = borrar;
    }
    if ($('esP')) $('esP').onclick = () => imprimir(ACT);
    consent(h, ro);
  }

  function leer() {
    const h = ACT, s = $('t-cuadros'), cc = h.contenido, d = cc.esp = Object.assign({}, cc.esp, { modo: 'proc' });
    s.querySelectorAll('[data-k]').forEach(x => { const k = x.dataset.k; if (k.startsWith('c:')) cc[k.slice(2)] = x.value.trim(); else d[k] = x.value.trim(); });
    s.querySelectorAll('[data-c]').forEach(x => { cc[x.dataset.c] = x.value.trim(); });
    if (d.reaccion !== 'Sí') d.reaccion_cual = '';
    Object.keys(d).forEach(k => { if (vac(d[k]) && k !== 'modo') delete d[k]; });
    return h;
  }
  async function guardar(firmar) {
    detener(); const h = leer(), cc = h.contenido, d = cc.esp, msg = $('esMsg');
    if (firmar) {
      const falta = [];
      if (vac(cc.motivo)) falta.push('el procedimiento'); if (vac(d.piel)) falta.push('el tipo de piel'); if (vac(cc.examen_fisico)) falta.push('qué le hizo y cómo');
      if (!Object.keys(d).some(k => /^prod~/.test(k) && /Producto$/.test(k))) falta.push('al menos un producto aplicado'); if (vac(d.reaccion)) falta.push('si hubo reacción'); if (d.reaccion === 'Sí' && vac(d.reaccion_cual)) falta.push('cuál fue la reacción');
      if (falta.length) return toast('Antes de firmar falta: ' + falta.join(', ') + '.', 7000);
      if (!confirm('¿Revisó toda la mini historia de ' + tit(h.paciente) + '?\n\nQueda firmada con su nombre y su firma. Solo se puede corregir hoy.')) return;
    }
    const fila = { procedimiento: cc.motivo || h.procedimiento, contenido: cc, estado: firmar ? 'FIRMADA' : (h.estado === 'FIRMADA' ? 'FIRMADA' : 'BORRADOR') };
    if (msg) msg.textContent = 'Guardando…';
    const r = h.id ? await sb.from('est_historias').update(fila).eq('id', h.id).select().single()
      : await sb.from('est_historias').insert(Object.assign(fila, { atencion_id: h.atencion_id || null, cita_codigo: h.cita_codigo || null, fecha_atencion: h.fecha_atencion || null, documento: h.documento, paciente: h.paciente, profesional_id: YO.id, profesional: YO.nombre })).select().single();
    if (r.error) { if (msg) msg.textContent = ''; return toast('No se guardó: ' + (/duplicate|unique/i.test(r.error.message) ? 'esta atención ya tiene mini historia (actualice la lista).' : r.error.message), 8000); }
    ACT = r.data; toast(firmar || fila.estado === 'FIRMADA' ? '✍️ Mini historia firmada' : '💾 Borrador guardado');
    if (fila.estado === 'FIRMADA' && !r.data.firma_img && window.firmaMia && confirm('La historia quedó firmada electrónicamente, pero usted todavía no tiene la firma guardada en el sistema.\n\n¿Quiere guardarla ahora? (después toque otra vez «Guardar y firmar» para que salga estampada)')) window.firmaMia();
    form(ACT);
  }
  async function borrar() { if (!ACT || !ACT.id || !confirm('¿Borrar este borrador? La paciente vuelve a quedar «por atender».')) return; const { error } = await sb.from('est_historias').delete().eq('id', ACT.id); if (error) return toast('No se borró: ' + error.message, 6000); toast('Borrador borrado'); window.estVista('pend'); }

  /* Consentimiento: se muestra si recepción ya lo cargó; no bloquea la atención */
  async function consent(h, ro) {
    const z = $('esCons'); if (!z) return; const { data, error } = await sb.rpc('cons_historia', { p_documento: h.documento }).then(x => x, y => ({ error: y }));
    if (error || !Array.isArray(data)) return; const dia = h.fecha_atencion || h.fecha || hoyB(), L = data.filter(x => x.fecha >= dia);
    if (!L.length) { z.innerHTML = '<div class="aviso" style="margin-top:8px;font-size:13.5px">📝 No hay consentimiento informado cargado de hoy para esta paciente. Si el procedimiento lo pide, recepción lo hace firmar y lo escanea.</div>'; return; }
    z.innerHTML = L.map(x => x.estado === 'CARGADO' ? '<div class="aviso ok" style="margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>📝 Consentimiento ' + ((x.firmante || {}).autoriza === false ? '<b>NO autorizado</b>' : 'firmado') + ': <b>' + e(x.procedimiento) + '</b> · ' + e(fe(x.fecha)) + '</span>' + (x.ruta && window.consVer ? '<button type="button" class="btn sec peq" data-csv="' + e(x.ruta) + '">👁 Ver</button>' : '') + '</div>' : '<div class="aviso nar" style="margin-top:8px">📝 ' + e(x.procedimiento) + ': ' + (x.estado === 'FIRMADO' ? 'la paciente firmó en papel; recepción lo está escaneando.' : x.estado === 'NO_APLICA' ? 'recepción marcó que no aplica.' : 'todavía no lo ha firmado en recepción.') + '</div>').join('');
    z.querySelectorAll('[data-csv]').forEach(b => b.onclick = () => window.consVer(b.dataset.csv));
    const s = !ro && document.querySelector('#t-cuadros [data-k="consent"]'); if (s && !s.value && L.some(x => x.estado === 'CARGADO' && (x.firmante || {}).autoriza !== false)) s.value = 'Firmado';
  }

  /* ═════════ Dictado (mismo micrófono de Chrome que el resto del 360) ═════════ */
  function detener() { if (S.rec) { const r = S.rec; S.rec = null; try { r.stop(); } catch (x) {} } }
  function dictar(btn, ta) {
    if (!ta) return; if (S.rec) { const r = S.rec, mio = r._b === btn; detener(); if (mio) return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return toast('Este navegador no permite dictar. Use Google Chrome.');
    const r = new R(); r.lang = 'es-CO'; r.continuous = true; r.interimResults = true; r._b = btn; S.rec = r; const base = ta.value.trim(); let nuevo = ''; btn.classList.add('on'); btn.textContent = '⏹ Terminar'; toast('🎙️ Hable con normalidad. Toque «Terminar» al acabar.');
    r.onresult = v => { let i = '', f = ''; for (let k = v.resultIndex; k < v.results.length; k++) { const t = v.results[k][0].transcript; if (v.results[k].isFinal) f += t; else i += t; } if (f) nuevo = (nuevo + ' ' + (window.dicSigue ? window.dicSigue((base + ' ' + nuevo).trim(), f) : f.trim())).trim(); ta.value = [base, nuevo, i].filter(Boolean).join(' '); };
    r.onerror = v => { if (/not-allowed/.test(v.error)) { toast('Permita el micrófono en Chrome (candado de la barra de direcciones).'); S.rec = null; } };
    r.onend = () => { if (S.rec === r) { try { r.start(); } catch (x) {} return; } btn.classList.remove('on'); btn.textContent = '🎙️ Dictar'; ta.value = [base, nuevo].filter(Boolean).join(' '); };
    try { r.start(); } catch (x) {}
  }

  /* ═════════ Imprimir: misma hoja de las historias (logo, datos del paciente, firma) ═════════ */
  async function imprimir(h) {
    if (!h || !h.id) return; if (!window.hcImprimirEn || !registrar()) return toast('Actualice la página (F5) para imprimir.');
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    const C = await cargos(), cargo = C[String(h.profesional_id)] || C.todos || 'Procedimientos estéticos', folio = 'EST-' + String(h.id).padStart(6, '0');
    let html = ''; const falsa = { document: { write: x => { html += x; }, close: () => {} } };
    const x = { id: h.id, documento: h.documento, paciente: h.paciente, especialidad: ESP, estado: h.estado, firmada_en: h.firmada_en, creado: h.creado, huella: h.huella, firma_img: h.firma_img, profesional: h.profesional, profesional_id: null, notas: [], contenido: Object.assign({ diagnosticos: [], ordenes: [], formula: [] }, h.contenido || {}) };
    try { await window.hcImprimirEn(x, 'hc', falsa); } catch (z) { w.close(); return toast('No se pudo armar la hoja: ' + z.message, 6000); }
    if (!html) { w.close(); return toast('No se pudo armar la hoja. Actualice la página (F5).'); }
    html = html.split('HC-' + String(h.id).padStart(6, '0')).join(folio).split('Informe de procedimiento · ' + ESP).join('Historia de procedimiento estético')
      .split('</b><br>' + esc(ESP)).join('</b><br>' + esc(cargo)).split('Elaborado con apoyo de dictado por voz e inteligencia artificial; revisado y firmado por el profesional tratante.').join('Diligenciado y firmado por quien realizó el procedimiento.').split('<h3>Incapacidad y control</h3>').join('<h3>Próximo control</h3>');
    w.document.write(html); w.document.close();
  }
  window.estImprimir = imprimir;

  /* ═════════ Archivo (la bacterióloga: las suyas · gerencia: todas) ═════════ */
  window.estArchivo = async function (box) {
    if (!box) return; box.innerHTML = '<div class="card"><div class="esF"><div><label for="esQ">Paciente o documento</label><input id="esQ" placeholder="Nombre o cédula"></div><div><label for="esD">Desde</label><input type="date" id="esD"></div><div><label for="esH">Hasta</label><input type="date" id="esH"></div></div></div><div class="card" id="esL"><p class="muted">Cargando…</p></div>';
    let t; ['esQ', 'esD', 'esH'].forEach(i => $(i).addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 300); })); buscar();
  };
  let tk = 0;
  async function buscar() {
    const n = ++tk, q = $('esQ').value.trim().replace(/[,()%*\\]/g, ' '), num = q.replace(/\D/g, ''); let s = sb.from('est_historias').select('*').order('creado', { ascending: false }).limit(150);
    if (q) s = num.length >= 5 && num.length === q.replace(/[.\s]/g, '').length ? s.eq('documento', num) : s.ilike('paciente', '%' + q + '%');
    if ($('esD').value) s = s.gte('fecha', $('esD').value); if ($('esH').value) s = s.lte('fecha', $('esH').value);
    const { data, error } = await s; if (n !== tk || !$('esL')) return; if (error) return $('esL').innerHTML = '<div class="aviso mal">No pude traer las mini historias: ' + e(error.message) + '</div>';
    const L = S.H = data || [];
    $('esL').innerHTML = L.length ? '<b>' + L.length + (L.length === 1 ? ' mini historia' : ' mini historias') + '</b>' + L.map((h, i) => '<div class="esR"><span class="esI">💆</span><div style="flex:1;min-width:220px"><b>' + e(h.paciente) + '</b> <span class="muted">' + e(h.documento) + '</span><br><span style="font-size:13.5px">' + e(h.procedimiento) + '</span><br><span class="muted" style="font-size:12.5px">' + e(tit(h.profesional)) + ' · ' + e(fh(h.firmada_en || h.creado)) + ' · EST-' + String(h.id).padStart(6, '0') + '</span></div><span class="chip" style="' + (h.estado === 'FIRMADA' ? 'background:#e2f5ee;color:#0f6f5c">✍️ Firmada' : 'background:#fff4e0;color:#a85400">📝 Borrador') + '</span><button class="btn sec peq" data-v="' + i + '">Abrir</button><button class="btn peq" data-p="' + i + '">🖨 Imprimir</button></div>').join('')
      : '<p style="margin:0"><b>' + (q || $('esD').value || $('esH').value ? 'No hay mini historias con esos datos.' : 'Todavía no hay mini historias de estética.') + '</b><br><span class="muted">Se crean cuando la bacterióloga atiende a una paciente que recepción facturó como procedimiento cosmético.</span></p>';
    $('esL').querySelectorAll('[data-v]').forEach(b => b.onclick = () => form(S.H[+b.dataset.v])); $('esL').querySelectorAll('[data-p]').forEach(b => b.onclick = () => imprimir(S.H[+b.dataset.p]));
  }
})();
