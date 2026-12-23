/* AMI SALUD 360 Nube · CONTROL BREVE UNIDO A LA HISTORIA ANTERIOR (v299 · 23 dic 2026)
   Pedido por Edwin: cuando el paciente vuelve a control o a lectura de exámenes que salieron de la consulta anterior,
   el médico no llena otra consulta externa completa: arriba ve la historia anterior (resumen) y abajo llena un control corto
   (evolución, signos vitales, lectura de cada examen que mandó, examen dirigido, análisis y conducta, diagnósticos, fórmula,
   órdenes nuevas y el próximo control). Se guarda como historia nueva con contenido.control_de = id de la historia anterior.
   El MAPA de 24 horas lo lee el mismo médico que lo ordenó: recepción sube el reporte del equipo (PDF o foto) y aparece aquí.
   Va después de mod_hc.js, mod_hc_formatos.js, mod_proxima.js y mod_citologia.js.
   Base: historias.contenido (control_de, control_raiz, ctrl_prev, ctrl, mapa_lect); tabla proc_reportes; rpc mapa_pendientes, mapa_registrar, mapa_anular, mapa_leido. */
(function () {
  const HF = window.HCF; if (!HF) return;
  const e = s => esc(String(s == null ? '' : s)), vac = v => !String(v == null ? '' : v).trim(), nrm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const fd = t => { if (!t) return ''; const s = String(t); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.split('-').reverse().join('/'); return new Date(s).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Bogota' }); };
  const quien = () => (window.czVista && window.czVista()) || (typeof YO !== 'undefined' && YO) || {};
  const NO = /psicolog|laboral|citolog|ecograf|radiolog|est[eé]tic|nutric/i;
  const aplica = esp => !!esp && !NO.test(esp) && !HF.de(esp).noRips;
  const esMapa = o => /895004/.test((o && o.cups) || '') || /MONITOREO AMBULATORIO/i.test(((o && o.descripcion) || '') + ' ' + ((o && o.serv) || '') + ' ' + ((o && o.d) || ''));
  const PISTA = /control|seguimiento|lectura|resultado/i;
  const EST = ['Normal', 'Alterado', 'Pendiente: no lo trae', 'No se lo hizo'];

  document.head.insertAdjacentHTML('beforeend', '<style>.ctAnt{border:2px solid #1c5d93;border-radius:16px;background:#f3f8fd;padding:0;margin:0 0 10px}.ctAnt>summary{list-style:none;cursor:pointer;padding:12px 14px;font-weight:800;color:#1c5d93;font-size:15.5px}.ctAnt>summary::-webkit-details-marker{display:none}.ctAnt .cB{padding:0 14px 12px;font-size:13.5px;color:#1d3a33}.ctAnt .cB p{margin:4px 0}.ctAnt .cB b{color:#14322b}.ctBt{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 0}.ctSec{border-left:5px solid #0f6f5c;background:#f5faf8;border-radius:12px;padding:8px 12px;margin:12px 0 4px}.ctSec>h4{margin:0 0 4px;color:#0f6f5c;font-size:14.5px}.ctLt{width:100%;border-collapse:collapse;font-size:13.5px}.ctLt td{padding:4px;border-top:1px solid #e3eee9;vertical-align:top}.ctLt input,.ctLt select{width:100%;box-sizing:border-box;font-size:13.5px}.ctLab{font-size:12.5px;border-top:1px dashed #cfe2db;padding:5px 0}.ctMp{border:2px solid #b3363e;border-radius:14px;padding:10px 12px;margin:10px 0;background:#fff7f7}.ctMp h4{margin:0 0 6px;color:#b3363e}.ctMp .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px}.ctMp label{font-size:11.5px;color:#56736b;display:block}.ctMp input,.ctMp select{width:100%;box-sizing:border-box}.ctDe{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.ctDe button{border:2px solid #e3c4c6;background:#fff;border-radius:12px;padding:9px 12px;font-weight:800;cursor:pointer;color:#14322b}.ctDe button.on{background:#b3363e;border-color:#b3363e;color:#fff}.ctDe button.ok.on{background:#0f6f5c;border-color:#0f6f5c}.ctCh{margin-left:14px;border-left:3px solid #9cc7e8;padding-left:8px}</style>');

  /* ═════════ Resumen que se guarda de la historia anterior ═════════ */
  function snap(m) {
    const c = m.contenido || {}, dx = (c.diagnosticos || []).filter(x => x.descripcion || x.cie10);
    return { id: m.id, fecha: m.firmada_en || m.creado, profesional: m.profesional || '', especialidad: m.especialidad || '', de_control: c.control_de || null, de_control_fecha: (c.ctrl_prev || {}).fecha || null,
      motivo: String(c.motivo || '').slice(0, 600), enfermedad_actual: String(c.enfermedad_actual || '').slice(0, 1800), analisis: String(c.analisis || '').slice(0, 1200), plan: String(c.plan || '').slice(0, 1200), control: String(c.control || '').slice(0, 400),
      sv: c.signos_vitales || {}, alergicos: (c.antecedentes || {}).alergicos || '',
      dx: dx.map(x => ({ cie10: x.cie10 || '', descripcion: x.descripcion || '', tipo: x.tipo || '', estado: x.estado || '' })),
      ordenes: (c.ordenes || []).filter(x => x.descripcion && x.tipo !== 'terapia').map(x => ({ tipo: x.tipo || '', descripcion: x.descripcion, cups: x.cups || '', serv: x.serv || '' })),
      formula: (c.formula || []).filter(x => x.medicamento).map(x => ({ medicamento: x.medicamento, posologia: x.posologia || [x.dosis, x.via, x.frecuencia, x.duracion].filter(Boolean).join(' · ') })) };
  }
  /* Arma el control nuevo con lo de la historia madre */
  function armar(c, m) {
    const s = snap(m), lect = s.ordenes.filter(o => !/remis/i.test(o.tipo)).map(o => ({ d: o.descripcion, cups: o.cups, tipo: o.tipo, res: '', est: '' }));
    c.tipo_hc = 'control'; c.control_de = m.id; c.control_raiz = ((m.contenido || {}).control_raiz) || m.id; c.ctrl_prev = s;
    c.ctrl = Object.assign({ adher: '', efectos: '', sv_just: '' }, c.ctrl || {}, { lect: (c.ctrl && c.ctrl.lect && c.ctrl.lect.length) ? c.ctrl.lect : lect });
    if (vac(c.motivo)) c.motivo = (lect.length ? 'Control y lectura de exámenes' : 'Control') + ' · consulta del ' + fd(s.fecha);
    c.antecedentes = c.antecedentes || {}; if (vac(c.antecedentes.alergicos) && !vac(s.alergicos)) c.antecedentes.alergicos = s.alergicos;
    if (!(c.diagnosticos || []).some(x => x.cie10 || x.descripcion)) c.diagnosticos = s.dx.map(x => Object.assign({}, x, { estado: x.estado === 'confirmado nuevo' ? 'confirmado repetido' : x.estado || 'impresion' }));
    c.rips = c.rips || {}; c.rips.tipo = 'control'; if (!c.rips.finalidad || c.rips.finalidad === '15') c.rips.finalidad = '16'; if (!c.rips.causa) c.rips.causa = '38';
    if (lect.some(esMapa)) c.mapa_lect = c.mapa_lect || {};
    return c;
  }
  function quitar(c) { ['tipo_hc', 'control_de', 'control_raiz', 'ctrl_prev', 'ctrl', 'mapa_lect'].forEach(k => delete c[k]); }

  /* ═════════ ¿Se abre como control? ═════════ */
  async function pistas(cita) {
    let t = [cita.motivo, cita.especialidad && /control/i.test(cita.especialidad) ? cita.especialidad : '', JSON.stringify(cita.servicios || [])].join(' ');
    try { let q = sb.from('atenciones').select('servicios,estado'); q = cita.codigo && !/^AT/.test(cita.codigo) ? q.eq('cita_codigo', cita.codigo) : /^AT\d+$/.test(cita.codigo || '') ? q.eq('id', +cita.codigo.slice(2)) : q.eq('documento', cita.documento).eq('fecha', hoyISO());
      const { data } = await q; (data || []).filter(a => a.estado !== 'ANULADA').forEach(a => t += ' ' + JSON.stringify(a.servicios || [])); } catch (x) {}
    return t;
  }
  const escoger = (L, titulo) => new Promise(ok => {
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto';
    d.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Control unido" style="max-width:560px;width:100%;margin:0"><h3 style="margin:0 0 6px;color:var(--v);text-transform:none">🔁 ' + e(titulo) + '</h3><p class="muted" style="margin:0 0 10px">Escoja la consulta a la que se une el control (no tiene que volver a llenar toda la historia), o abra una consulta completa.</p>' +
      L.map((x, i) => '<button class="btn sec" data-i="' + i + '" style="display:block;width:100%;text-align:left;margin:6px 0;padding:11px 13px;text-transform:none"><b>' + e(fd(x.firmada_en || x.creado)) + ' · ' + e(x.especialidad || '') + '</b><br><span class="muted" style="font-size:12.5px">' + e(x.profesional || '') + ' · ' + e(((x.contenido || {}).diagnosticos || []).map(d => (d.cie10 ? d.cie10 + ' ' : '') + (d.descripcion || '')).join('; ').slice(0, 140) || (x.contenido || {}).motivo || '') + '</span></button>').join('') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" data-full style="background:#1c5d93">📝 Abrir consulta completa</button><button class="btn sec" data-x>Cancelar</button></div></div>';
    document.body.appendChild(d); d.querySelector('[data-x]').onclick = () => { d.remove(); ok('cancel'); }; d.querySelector('[data-full]').onclick = () => { d.remove(); ok(null); };
    d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { d.remove(); ok(L[+b.dataset.i]); }); });
  /* Devuelve la historia madre, null (consulta completa) o 'cancel' */
  async function decidir(cita, h, previas) {
    const esp = h.especialidad; if (!aplica(esp) || h.demo) return null;
    const F = (previas || []).filter(x => x.estado === 'FIRMADA' && x.contenido && !x.mgr);
    if (cita && cita.historia_id) { let m = F.find(x => x.id === cita.historia_id); if (!m) { const { data } = await sb.from('historias').select('*').eq('id', cita.historia_id).maybeSingle().then(x => x, () => ({})); if (data && data.estado === 'FIRMADA' && data.documento === h.documento) m = data; } if (m) return m; }
    const t = await pistas(cita || {}); if (!PISTA.test(t)) return null;
    const lim = Date.now() - 365 * 864e5, yo = quien().id, mias = F.filter(x => x.especialidad === esp && new Date(x.firmada_en || x.creado).getTime() > lim).sort((a, b) => new Date(b.firmada_en || b.creado) - new Date(a.firmada_en || a.creado));
    const m = mias.find(x => x.profesional_id === yo) || mias[0]; if (m) return m;
    if (!F.length) { toast('Es un control, pero el paciente no tiene una consulta anterior firmada en el 360: se abre la consulta completa.', 7000); return null; }
    return escoger(F.slice(0, 8), 'Este paciente viene a control: ¿de cuál consulta?');
  }

  /* ═════════ Pantalla del control ═════════ */
  const resumen = (s, firm) => {
    const p = (t, v) => vac(v) ? '' : '<p><b>' + t + ':</b> ' + e(v).replace(/\n/g, '<br>') + '</p>';
    return '<details class="ctAnt" open><summary>🔗 Control unido a la historia del ' + e(fd(s.fecha)) + ' · ' + e(s.especialidad) + ' · ' + e(s.profesional) + ' ▾</summary><div class="cB">' +
      (s.de_control ? '<p class="muted">Esa historia a su vez es un control' + (s.de_control_fecha ? ' de la consulta del ' + e(fd(s.de_control_fecha)) : '') + '.</p>' : '') +
      p('Motivo', s.motivo) + p('Enfermedad actual', s.enfermedad_actual) + (s.dx.length ? '<p><b>Diagnósticos:</b> ' + s.dx.map(x => e((x.cie10 ? x.cie10 + ' ' : '') + x.descripcion) + ' <span class="muted">(' + e(x.tipo === 'principal' ? 'principal' : 'relacionado') + (x.estado ? ', ' + e(x.estado) : '') + ')</span>').join('; ') + '</p>' : '') +
      p('Análisis', s.analisis) + p('Plan', s.plan) + (s.ordenes.length ? '<p><b>Órdenes que se mandaron:</b> ' + s.ordenes.map(o => e(o.descripcion)).join(' · ') + '</p>' : '') +
      (s.formula.length ? '<p><b>Fórmula:</b> ' + s.formula.map(f => '<b>' + e(f.medicamento) + '</b>' + (f.posologia ? ' — ' + e(f.posologia) : '')).join(' · ') + '</p>' : '') + p('Control indicado', s.control) +
      '<div class="ctBt"><button type="button" class="btn sec peq" data-ctver="' + e(s.id) + '">📄 Ver la historia anterior completa</button>' + (firm ? '' : '<button type="button" class="btn sec peq" data-ctfull style="border-color:#1c5d93;color:#1c5d93">📝 Abrir consulta completa</button>') + '</div></div></details>';
  };
  /* X: { mic, ro, sv, incap, sinMed } — lo pone mod_hc.js */
  function form(h, c, firm, X) {
    const ro = X.ro || '', dis = firm ? ' disabled' : '', s = c.ctrl_prev || {}, k = c.ctrl = c.ctrl || {}, L = k.lect = k.lect || [];
    const ta = (key, t, r, v, ph) => '<label class="hcL">' + t + X.mic(key) + '</label><textarea data-k="' + key + '" rows="' + r + '"' + ro + (ph ? ' placeholder="' + e(ph) + '"' : '') + '>' + e(v || '') + '</textarea>';
    const sel = (key, O, v) => '<select data-k="' + key + '"' + dis + ' style="width:100%"><option value=""></option>' + O.map(o => '<option' + (o === v ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>';
    const an = c.antecedentes || {}, otros = ['personales', 'quirurgicos', 'farmacologicos', 'familiares', 'toxicos', 'otros'].filter(x => !vac(an[x]));
    return resumen(s, firm) +
      ta('motivo', 'Motivo del control', 1, c.motivo) +
      ta('enfermedad_actual', 'Evolución: ¿cómo ha seguido desde la consulta anterior?', 3, c.enfermedad_actual, 'Cómo se ha sentido, qué mejoró o empeoró, síntomas nuevos…') +
      '<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><div><label class="hcL">¿Toma bien el tratamiento?</label>' + sel('ctrl.adher', ['Sí', 'A veces', 'No', 'No tenía tratamiento'], k.adher) + '</div><div><label class="hcL">Efectos adversos</label><input data-k="ctrl.efectos" value="' + e(k.efectos || '') + '"' + ro + ' placeholder="Ninguno / cuáles" style="width:100%;box-sizing:border-box"></div></div>' +
      '<label class="hcL">Alergias</label><input data-k="antecedentes.alergicos" value="' + e(an.alergicos || '') + '"' + ro + ' placeholder="Niega / cuáles" style="width:100%;box-sizing:border-box">' +
      (otros.length ? '<details style="margin:6px 0"><summary class="muted" style="cursor:pointer">Otros antecedentes que quedaron escritos (' + otros.length + ')</summary>' + otros.map(x => ta('antecedentes.' + x, { personales: 'Patológicos', quirurgicos: 'Quirúrgicos', farmacologicos: 'Farmacológicos', familiares: 'Familiares', toxicos: 'Tóxicos', otros: 'Otros' }[x], 1, an[x])).join('') + '</details>' : '') +
      (vac(c.revision_sistemas) ? '' : ta('revision_sistemas', 'Revisión por sistemas', 1, c.revision_sistemas)) +
      '<label class="hcL">Signos vitales</label><div class="hcSV">' + X.sv.map(v => '<div><label>' + v[1] + '</label><input data-k="signos_vitales.' + v[0] + '" value="' + e((c.signos_vitales || {})[v[0]] || '') + '"' + ro + '></div>').join('') + '</div>' +
      '<input data-k="ctrl.sv_just" value="' + e(k.sv_just || '') + '"' + ro + ' placeholder="Si no se tomaron los signos vitales, escriba por qué" style="width:100%;box-sizing:border-box;margin-top:4px;font-size:13px">' +
      '<div class="ctSec"><h4>🧾 Lectura de exámenes de la consulta anterior</h4>' + (L.length ? '<table class="ctLt">' + L.map((o, i) => '<tr><td style="width:38%"><b>' + e(o.d) + '</b></td>' + (esMapa(o) ? '<td colspan="2" class="muted">Se lee en el cuadro del MAPA, aquí abajo ↓' + (o.est ? ' · <b>' + e(o.est) + '</b>' : '') + '</td>' : '<td><input class="ctLr" data-cl="' + i + '" data-cf="res" value="' + e(o.res || '') + '"' + ro + ' placeholder="Resultado"></td><td style="width:24%"><select class="ctLr" data-cl="' + i + '" data-cf="est"' + dis + '><option value=""></option>' + EST.map(x => '<option' + (x === o.est ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></td>') + (firm ? '' : '<td style="width:28px"><button type="button" class="btn sec peq" data-clx="' + i + '" title="Quitar">✖</button></td>') + '</tr>').join('') + '</table>' : '<p class="muted" style="margin:2px 0">En la consulta anterior no se mandaron exámenes.</p>') +
      (firm ? '' : '<button type="button" class="hcChip" data-clmas>＋ Otro examen que trae</button>') + '<div id="ctLab"></div><div id="ctMapa"></div>' + ta('paraclinicos', 'Otros resultados que trae / comentario de la lectura', 2, c.paraclinicos) + '</div>' +
      ta('examen_fisico', 'Examen físico dirigido', 2, c.examen_fisico, 'Solo lo pertinente al control') +
      ta('analisis', 'Análisis', 3, c.analisis) + ta('plan', 'Conducta', 2, c.plan) +
      '<label class="hcL">Diagnósticos (CIE-10) <span class="muted" style="font-weight:400">· vienen de la consulta anterior: confirme, cambie el estado o agregue</span></label><div id="hcFq" style="margin:2px 0 6px"></div><div id="hcDx"></div><div id="hcSum"></div>' +
      '<label class="hcL">Órdenes nuevas (exámenes, procedimientos, remisiones)</label><div id="hcOr"></div>' + (X.sinMed ? '<div id="hcFo" style="display:none"></div>' : '<label class="hcL">Fórmula médica</label><div id="hcFo"></div>') +
      ta('recomendaciones', 'Recomendaciones al paciente', 2, c.recomendaciones) + (X.incap || '') +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + (X.sinMed ? '' : '<div>' + ta('incapacidad', 'Incapacidad (texto que sale en la historia)', 1, c.incapacidad) + '</div>') + '<div>' + ta('control', 'Control', 1, c.control) + '</div></div>';
  }

  /* ═════════ MAPA (monitoreo ambulatorio de presión arterial 24 horas) ═════════ */
  const n = v => { const x = parseFloat(String(v || '').replace(',', '.')); return isFinite(x) ? x : null; };
  function mapaSug(m) {
    const T = [], a = [n(m.pas24), n(m.pad24)], d = [n(m.pasd), n(m.padd)], q = [n(m.pasn), n(m.padn)], alto = (v, s, di) => v[0] != null && v[1] != null ? (v[0] >= s || v[1] >= di) : null;
    const h24 = alto(a, 130, 80), hd = alto(d, 135, 85), hn = alto(q, 120, 70);
    if (h24 != null || hd != null || hn != null) T.push(h24 || hd || hn ? 'Promedios por encima del umbral de hipertensión' + [h24 ? ' 24 h (≥130/80)' : '', hd ? ' día (≥135/85)' : '', hn ? ' noche (≥120/70)' : ''].filter(Boolean).join(',') : 'Promedios dentro de lo normal (24 h <130/80, día <135/85, noche <120/70)');
    let pat = ''; if (d[0] && q[0] != null) { const c = (d[0] - q[0]) / d[0] * 100; pat = c < 0 ? 'Riser (sube de noche)' : c < 10 ? 'No dipper' : c <= 20 ? 'Dipper' : 'Dipper extremo'; T.push('Descenso nocturno ' + c.toFixed(1).replace('.', ',') + ' % → ' + pat); }
    return { txt: T.join('. '), pat, hta: !!(h24 || hd || hn) };
  }
  const PAT = ['Dipper', 'No dipper', 'Dipper extremo', 'Riser (sube de noche)'], CONC = ['Normal', 'Hipertensión arterial confirmada', 'Hipertensión de bata blanca', 'Hipertensión enmascarada', 'Hipertensión no controlada (en tratamiento)', 'Estudio no válido: repetir'];
  async function mapaPintar(box, h, c, firm, X) {
    if (!box) return; const M = c.mapa_lect = c.mapa_lect || {}, doc = h.documento || ((window.hcCtx && window.hcCtx().pac) || {}).documento, ro = firm ? ' readonly' : '', dis = firm ? ' disabled' : '';
    let R = []; try { const { data } = await sb.from('proc_reportes').select('id,fecha_proc,subido_en,subido_por,archivo_nombre,ruta,leido_en,leido_por,ordenado_por').eq('documento', doc).eq('anulado', false).order('subido_en', { ascending: false }).limit(6); R = data || []; } catch (x) {}
    if (!box.isConnected) return; if (!M.rep && R[0] && !firm) M.rep = R[0].id;
    const S = mapaSug(M), inp = (k, t) => '<div><label>' + t + '</label><input data-k="mapa_lect.' + k + '" value="' + e(M[k] || '') + '"' + ro + ' inputmode="numeric"></div>', sl = (k, O) => '<select data-k="mapa_lect.' + k + '"' + dis + '><option value=""></option>' + O.map(o => '<option' + (o === M[k] ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>';
    const remite = (c.ordenes || []).some(o => /interna/i.test((o.descripcion || '') + ' ' + (o.serv || '')) && /remis/i.test(o.tipo || 'remision'));
    box.innerHTML = '<div class="ctMp"><h4>❤️ MAPA · monitoreo ambulatorio de presión arterial 24 horas</h4>' +
      (R.length ? R.map(r => '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:3px 0"><button type="button" class="btn peq" data-mpv="' + r.id + '" style="background:#b3363e">📄 Ver reporte del equipo</button><span class="muted" style="font-size:12.5px">MAPA del ' + e(fd(r.fecha_proc)) + ' · subido por ' + e(r.subido_por || '') + ' el ' + e(fd(r.subido_en)) + (r.leido_en ? ' · ✅ leído por ' + e(r.leido_por || '') : '') + (R.length > 1 && !firm ? ' <label style="display:inline;font-size:12.5px"><input type="radio" name="ctMpR" data-mpr="' + r.id + '"' + (+M.rep === r.id ? ' checked' : '') + '> es el que leo</label>' : '') + '</span></div>').join('')
        : '<div class="aviso nar" style="margin:4px 0">⚠️ Recepción todavía no ha subido el reporte del MAPA. Si el paciente lo trae impreso, puede leerlo igual y anotarlo aquí.</div>') +
      '<div class="g" style="margin-top:6px">' + inp('pas24', 'PAS 24 h') + inp('pad24', 'PAD 24 h') + inp('pasd', 'PAS día') + inp('padd', 'PAD día') + inp('pasn', 'PAS noche') + inp('padn', 'PAD noche') + inp('fc', 'FC promedio') + inp('validas', '% lecturas válidas') + '</div>' +
      (S.txt ? '<div class="muted" style="font-size:12.5px;margin-top:5px">💡 ' + e(S.txt) + (S.pat && !firm && M.patron !== S.pat ? ' <button type="button" class="hcChip" data-mppat>Usar «' + e(S.pat) + '»</button>' : '') + '</div>' : '') +
      '<div class="g" style="margin-top:6px;grid-template-columns:1fr 1fr"><div><label>Patrón nocturno</label>' + sl('patron', PAT) + '</div><div><label>Conclusión</label>' + sl('concl', CONC) + '</div></div>' +
      '<label style="margin-top:6px">Lectura / comentario</label><textarea data-k="mapa_lect.texto" rows="2"' + ro + ' style="width:100%;box-sizing:border-box">' + e(M.texto || '') + '</textarea>' +
      '<div class="ctDe"><button type="button" class="ok' + (M.decision === 'NORMAL' ? ' on' : '') + '" data-mpd="NORMAL"' + dis + '>✅ Salió bien: sigue en control</button><button type="button" class="' + (M.decision === 'REMITE' ? 'on' : '') + '" data-mpd="REMITE"' + dis + '>👨‍⚕️ Remitir a medicina interna</button><button type="button" class="ok' + (M.decision === 'TRATA' ? ' on' : '') + '" data-mpd="TRATA"' + dis + '>💊 Inicia o ajusta tratamiento aquí</button></div>' +
      (M.decision === 'REMITE' ? '<div style="font-size:13px;margin-top:6px">' + (remite ? '✅ La remisión a medicina interna quedó en «Órdenes nuevas».' : '⚠️ Falta la orden de remisión.') + '</div>' : '') + '</div>';
    box.querySelectorAll('[data-mpv]').forEach(b => b.onclick = async () => { const r = R.find(x => x.id === +b.dataset.mpv); const { data: u, error } = await sb.storage.from('resultados').createSignedUrl(r.ruta, 600); if (error) return toast('No se pudo abrir: ' + error.message, 6000); window.open(u.signedUrl, '_blank', 'noopener'); });
    box.querySelectorAll('[data-mpr]').forEach(b => b.onchange = () => { M.rep = +b.dataset.mpr; X.guardar(); });
    const pp = box.querySelector('[data-mppat]'); if (pp) pp.onclick = () => { M.patron = S.pat; X.guardar(); mapaPintar(box, h, c, firm, X); };
    box.querySelectorAll('[data-mpd]').forEach(b => b.onclick = () => { M.decision = b.dataset.mpd; const L = (c.ctrl || {}).lect || [];
      L.filter(esMapa).forEach(o => { o.est = M.decision === 'NORMAL' ? 'Normal' : 'Alterado'; o.res = [M.concl, M.patron].filter(Boolean).join(' · '); });
      if (M.decision === 'REMITE') { if (!(c.ordenes || []).some(o => /interna/i.test((o.descripcion || '') + ' ' + (o.serv || '')))) { c.ordenes = (c.ordenes || []).filter(o => Object.values(o || {}).some(Boolean)); c.ordenes.push({ tipo: 'remision', descripcion: 'Valoración por Medicina interna', serv: 'Medicina interna', cups: '', externo: false, nota: 'MAPA: ' + ([M.concl, M.patron, M.pas24 && M.pad24 ? '24 h ' + M.pas24 + '/' + M.pad24 : ''].filter(Boolean).join(' · ') || 'alterado') }); }
        if (vac(c.plan)) c.plan = 'Se remite a medicina interna por resultado del MAPA.'; window.hcRepintar('👨‍⚕️ Remisión a medicina interna agregada en «Órdenes nuevas»'); }
      else { if (M.decision === 'NORMAL' && vac(c.plan)) c.plan = 'MAPA dentro de lo normal. Continúa control por medicina general.'; window.hcRepintar(M.decision === 'NORMAL' ? '✅ Anotado: el MAPA salió bien' : '💊 Anotado'); } });
  }

  /* Exámenes del laboratorio propio desde la consulta anterior, para copiarlos a la lectura */
  async function labPintar(box, c, doc, firm) {
    if (!box || firm || !doc) return; const desde = String((c.ctrl_prev || {}).fecha || '').slice(0, 10) || '2000-01-01';
    const { data } = await sb.from('lab_resultados').select('id,fecha,examen,valores,observaciones').eq('documento', doc).eq('estado', 'FIRMADO').gte('fecha', desde).order('fecha', { ascending: false }).limit(30).then(x => x, () => ({}));
    if (!(data || []).length || !box.isConnected) return;
    const txt = r => (r.valores || []).map(v => v.n + ' ' + v.v + (v.u ? ' ' + v.u : '') + (v.f === 'H' ? ' ▲' : v.f === 'L' ? ' ▼' : '')).join('; ') + (r.observaciones ? '. ' + r.observaciones : '');
    box.innerHTML = '<div style="margin-top:6px"><b style="color:#0f6f5c;font-size:13px">🧪 Resultados del laboratorio AMI SALUD desde la consulta anterior</b>' + data.map((r, i) => '<div class="ctLab"><b>' + e(r.examen) + '</b> <span class="muted">' + e(fd(r.fecha)) + '</span><br>' + e(txt(r)).slice(0, 600) + ' <button type="button" class="hcChip" data-lbc="' + i + '">⬇ Pasar a la lectura</button></div>').join('') + '</div>';
    box.querySelectorAll('[data-lbc]').forEach(b => b.onclick = () => { const r = data[+b.dataset.lbc], t = txt(r), L = c.ctrl.lect = c.ctrl.lect || [], pal = nrm(r.examen).split(/[^a-z0-9]+/).filter(w => w.length >= 5);
      const o = L.find(x => !esMapa(x) && vac(x.res) && pal.some(w => nrm(x.d).includes(w))); const alt = (r.valores || []).some(v => /[HLA]/.test(v.f || ''));
      if (o) { o.res = t; o.est = o.est || (alt ? 'Alterado' : 'Normal'); } else L.push({ d: r.examen, res: t, est: alt ? 'Alterado' : 'Normal', lab: r.id });
      window.hcRepintar('⬇ ' + r.examen + ' pasó a la lectura'); });
  }

  /* X: { guardar, revisar } */
  function enlazar(h, c, firm, X) {
    const F = $('hcForm'); if (!F) return; F._ct = 1;
    F.querySelectorAll('[data-ctver]').forEach(b => b.onclick = () => ver(+b.dataset.ctver));
    const fu = F.querySelector('[data-ctfull]'); if (fu) fu.onclick = () => { if (!confirm('¿Abrir la consulta completa?\n\nLo que ya escribió se conserva. El control deja de estar unido a la historia anterior.')) return; quitar(c); window.hcRepintar('📝 Consulta completa'); };
    if (!firm) {
      const up = ev => { const x = ev.target.closest && ev.target.closest('.ctLr'); if (!x) return; const o = (c.ctrl.lect || [])[+x.dataset.cl]; if (!o) return; o[x.dataset.cf] = x.value; X.guardar(); };
      F.addEventListener('input', up); F.addEventListener('change', up);
      F.querySelectorAll('[data-clx]').forEach(b => b.onclick = () => { c.ctrl.lect.splice(+b.dataset.clx, 1); window.hcRepintar('Quitado de la lectura'); });
      const m = F.querySelector('[data-clmas]'); if (m) m.onclick = () => { const d = (prompt('¿Qué examen trae?') || '').trim(); if (!d) return; c.ctrl.lect.push({ d, res: '', est: '' }); window.hcRepintar('＋ Agregado a la lectura'); };
      F.addEventListener('change', ev => { const k = ev.target.dataset && ev.target.dataset.k; if (k && /^mapa_lect\.(pa|fc|validas)/.test(k)) setTimeout(() => mapaPintar($('ctMapa'), Object.assign({}, h, { documento: h.documento || ((window.hcCtx && window.hcCtx().pac) || {}).documento }), c, firm, X), 60); });
    }
    const doc = h.documento || ((window.hcCtx && window.hcCtx().pac) || {}).documento;
    if (c.mapa_lect || ((c.ctrl || {}).lect || []).some(esMapa)) mapaPintar($('ctMapa'), Object.assign({}, h, { documento: doc }), c, firm, X); else if (!firm && doc) sb.from('proc_reportes').select('id').eq('documento', doc).eq('anulado', false).is('leido_en', null).limit(1).then(r => { if ((r.data || []).length) { c.mapa_lect = c.mapa_lect || {}; mapaPintar($('ctMapa'), Object.assign({}, h, { documento: doc }), c, firm, X); } }, () => {});
    labPintar($('ctLab'), c, doc, firm);
  }
  async function ver(id) { const C = window.hcCtx ? window.hcCtx() : {}; let x = (C.previas || []).find(p => p.id === id); if (!x) { const { data } = await sb.from('historias').select('*').eq('id', id).maybeSingle().then(r => r, () => ({})); x = data; } if (!x) return toast('No pude abrir la historia anterior.'); window.hcImprimirDe(x, 'hc'); }

  /* ═════════ Antes de firmar ═════════ */
  const QUITA = [/^Enfermedad actual$/, /^Examen f[ií]sico$/, /^Examen (neuropsiqui[aá]trico|mental)$/, /^Antecedentes al[eé]rgicos/, /^«¿Qué sigue con el paciente\?»$/, /^Plan o conducta$/, /^Motivo de consulta$/];
  const o0 = HF.revisar; HF.revisar = function (h) {
    const R = o0.apply(this, arguments), c = h && h.contenido; if (!c || !c.control_de || h.estado === 'FIRMADA') return R;
    const f = HF.de(h.especialidad, c); R.falta = R.falta.filter(x => !QUITA.some(r => r.test(x)) && x !== ((f.rot || {}).plan || '')); R.avisa = R.avisa.filter(x => !/análisis está vacío|signos de alarma/.test(x));
    const s = c.signos_vitales || {}, k = c.ctrl || {}, M = c.mapa_lect;
    if (vac(c.motivo)) R.falta.unshift('Motivo del control'); if (vac(c.enfermedad_actual)) R.falta.push('Evolución: cómo ha seguido');
    if ((vac(s.ta) || vac(s.fc)) && vac(k.sv_just)) R.falta.push('Signos vitales (al menos TA y FC) o escriba por qué no se tomaron');
    if (vac(c.analisis) && vac(c.plan)) R.falta.push('Análisis y conducta');
    const sin = (k.lect || []).filter(o => !esMapa(o) && vac(o.res) && vac(o.est)); if (sin.length) R.avisa.push(sin.length + (sin.length === 1 ? ' examen de la consulta anterior queda sin lectura' : ' exámenes de la consulta anterior quedan sin lectura') + ' (puede marcar «Pendiente: no lo trae»)');
    if (M) { const hay = !vac(M.pas24) || !vac(M.concl) || M.rep; if (hay && vac(M.concl)) R.falta.push('Conclusión del MAPA'); if (hay && !M.decision) R.falta.push('Decisión con el MAPA: salió bien, remitir a medicina interna o tratar aquí'); if (M.decision === 'REMITE' && !(c.ordenes || []).some(o => /interna/i.test((o.descripcion || '') + ' ' + (o.serv || '')))) R.falta.push('Orden de remisión a medicina interna'); }
    R.falta = [...new Set(R.falta)]; return R;
  };
  async function alFirmar(h) { const M = (h && h.contenido || {}).mapa_lect; if (!h || !h.id || h.demo || !M || !M.rep) return; const { error } = await sb.rpc('mapa_leido', { p_id: +M.rep, p_historia: h.id, p_lectura: M }); if (error) toast('La historia quedó firmada, pero no se marcó el MAPA como leído: ' + error.message, 8000); }

  /* ═════════ Impresión ═════════ */
  const titulo = (h, c) => 'Control / evolución del ' + fd(h.firmada_en || h.creado || new Date().toISOString()) + ' — unido a la historia del ' + fd((c.ctrl_prev || {}).fecha);
  function cuerpo(h, c) {
    const s = c.ctrl_prev || {}, k = c.ctrl || {}, M = c.mapa_lect, sec = (t, v) => vac(v) ? '' : '<section><h3>' + t + '</h3><p>' + e(v).replace(/\n/g, '<br>') + '</p></section>';
    let o = '<div style="border:1.5px solid #1c5d93;border-radius:8px;padding:6px 10px;margin:6px 0;background:#f3f8fd"><b>🔗 Control unido a la historia clínica del ' + e(fd(s.fecha)) + '</b> (HC-' + String(s.id || '').padStart(6, '0') + ') · ' + e(s.especialidad) + ' · ' + e(s.profesional) + '</div>' +
      '<section><h3>Resumen de la historia anterior</h3><div class="kv">' + (vac(s.motivo) ? '' : '<div class="w"><b>Motivo:</b> ' + e(s.motivo) + '</div>') + (s.dx && s.dx.length ? '<div class="w"><b>Diagnósticos:</b> ' + s.dx.map(x => e((x.cie10 ? x.cie10 + ' ' : '') + x.descripcion)).join('; ') + '</div>' : '') + (vac(s.plan) ? '' : '<div class="w"><b>Plan:</b> ' + e(s.plan) + '</div>') + (s.ordenes && s.ordenes.length ? '<div class="w"><b>Órdenes:</b> ' + s.ordenes.map(x => e(x.descripcion)).join(' · ') + '</div>' : '') + (s.formula && s.formula.length ? '<div class="w"><b>Fórmula:</b> ' + s.formula.map(x => e(x.medicamento)).join(' · ') + '</div>' : '') + '</div></section>' +
      sec('Motivo del control', c.motivo) + sec('Evolución', c.enfermedad_actual) + (k.adher || k.efectos ? '<section><div class="kv"><div><b>Adherencia al tratamiento:</b> ' + e(k.adher || '—') + '</div><div><b>Efectos adversos:</b> ' + e(k.efectos || '—') + '</div></div></section>' : '') +
      (vac(k.sv_just) ? '' : '<p><b>Signos vitales:</b> ' + e(k.sv_just) + '</p>');
    const L = (k.lect || []).filter(x => x.d); if (L.length) o += '<section><h3>Lectura de exámenes</h3><table class="t"><tr><th style="width:36%">Examen</th><th>Resultado</th><th style="width:18%">Interpretación</th></tr>' + L.map(x => '<tr><td class="r">' + e(x.d) + '</td><td>' + e(x.res || (esMapa(x) ? 'Ver lectura del MAPA' : '')) + '</td><td' + (x.est === 'Alterado' ? ' class="an"' : '') + '>' + e(x.est || '') + '</td></tr>').join('') + '</table></section>';
    if (M && (M.concl || M.pas24)) { const P = (a, b) => a || b ? e(a || '—') + '/' + e(b || '—') + ' mmHg' : '—';
      o += '<section><h3>Lectura del MAPA (monitoreo ambulatorio de presión arterial 24 horas · CUPS 895004)</h3><table class="t"><tr><th>24 horas</th><th>Día</th><th>Noche</th><th>FC prom.</th><th>Lecturas válidas</th></tr><tr><td>' + P(M.pas24, M.pad24) + '</td><td>' + P(M.pasd, M.padd) + '</td><td>' + P(M.pasn, M.padn) + '</td><td>' + e(M.fc || '—') + '</td><td>' + e(M.validas ? M.validas + ' %' : '—') + '</td></tr></table><div class="kv"><div><b>Patrón nocturno:</b> ' + e(M.patron || '—') + '</div><div><b>Conclusión:</b> ' + e(M.concl || '—') + '</div>' + (vac(M.texto) ? '' : '<div class="w"><b>Comentario:</b> ' + e(M.texto) + '</div>') + '<div class="w"><b>Decisión:</b> ' + e({ NORMAL: 'Resultado normal: continúa control por medicina general', REMITE: 'Se remite a medicina interna', TRATA: 'Inicia o ajusta tratamiento' }[M.decision] || '—') + '</div></div></section>'; }
    const cc = Object.assign({}, c, { motivo: '', enfermedad_actual: '' }); return o + HF.cuerpoHC(Object.assign({}, h, { contenido: cc }));
  }

  /* «Anteriores»: cada control va debajo de su historia madre */
  function anteriores(P, fh) {
    const L = (P || []).slice(), I = {}; L.forEach(x => I[x.id] = x); const raiz = x => { let r = x, n = 0; while (r && r.contenido && r.contenido.control_de && I[r.contenido.control_de] && n++ < 20) r = I[r.contenido.control_de]; return r.id; };
    const G = {}; L.forEach(x => { const r = raiz(x); (G[r] = G[r] || []).push(x); }); const t = x => new Date(x.firmada_en || x.creado).getTime();
    const orden = Object.keys(G).sort((a, b) => Math.max(...G[b].map(t)) - Math.max(...G[a].map(t)));
    const una = (x, hijo) => '<div class="' + (hijo ? 'ctCh' : '') + '" style="padding:6px 0;border-top:1px solid #eef3f1;cursor:pointer" data-prev="' + x.id + '"><b>' + (hijo ? '↳ 🔁 Control · ' : '') + esc(fh(x.firmada_en || x.creado)) + '</b> · ' + esc(x.especialidad || '') + '<br><span class="muted" style="font-size:12.5px">' + esc(((x.contenido && x.contenido.diagnosticos) || []).map(d => (d.cie10 ? d.cie10 + ' ' : '') + d.descripcion).join('; ') || (x.contenido && x.contenido.motivo) || '') + '</span></div>';
    return orden.map(r => { const g = G[r], m = I[r]; return una(m, false) + g.filter(x => x !== m).sort((a, b) => t(a) - t(b)).map(x => una(x, true)).join(''); }).join('');
  }
  /* En una consulta completa nueva: botón para volverla control unido */
  function botonConvertir(h, previas) {
    const c = h && h.contenido; if (!c || c.control_de || h.estado === 'FIRMADA' || h.demo || !aplica(h.especialidad) || !vac(c.enfermedad_actual)) return '';
    const m = (previas || []).filter(x => x.estado === 'FIRMADA' && x.contenido && !x.mgr && x.especialidad === h.especialidad).sort((a, b) => new Date(b.firmada_en || b.creado) - new Date(a.firmada_en || a.creado))[0];
    return m ? '<button class="btn" type="button" style="margin:8px 8px 8px 0;background:#1c5d93" onclick="window.hcCtrlConvertir(' + m.id + ')">🔁 Es control o lectura de exámenes: hacer control breve unido a la historia del ' + e(fd(m.firmada_en || m.creado)) + '</button>' : '';
  }
  window.hcCtrlConvertir = id => { const C = window.hcCtx ? window.hcCtx() : {}; const m = (C.previas || []).find(x => x.id === id); if (!m || !C.h) return; armar(C.h.contenido, m); window.hcRepintar('🔁 Control breve unido a la historia del ' + fd(m.firmada_en || m.creado)); };

  window.hcCtrl = { aplica, decidir, armar, quitar, form, enlazar, cuerpo, titulo, anteriores, botonConvertir, alFirmar, esMapa, mapaSug };

  /* ═════════ Recepción: «🩺 MAPA: cargar resultado» ═════════ */
  const ROL = /^(GERENCIA|ATENCION|RECEPCION|ADMINISTRATIVO|ADMINISTRATIVO_TTP|ENFERMERIA)$/;
  const puede = () => ROL.test(quien().rol || '');
  const oB = window.citBoton; window.citBoton = () => { const a = oB ? oB() : ''; if (!puede()) return a; setTimeout(mpAviso, 1300); return a + '<button class="cz-m a" data-ico="🩺" onclick="window.mapaVista()"><span class="ic">🩺</span><b>MAPA: cargar resultado</b><small id="mpAvN">Subir el reporte del monitoreo de presión de 24 horas</small></button>'; };
  async function mpAviso() { try { const { data } = await sb.rpc('mapa_pendientes', { p_dias: 60 }), L = (data || []).filter(x => !x.reporte), tarde = L.filter(x => x.dias >= 2).length, s = $('mpAvN'); if (s && L.length) s.innerHTML = '<b style="color:' + (tarde ? '#b3261e' : '#b45f06') + '">' + (tarde ? '🔴 ' + tarde + ' con 2 días o más · ' : '') + L.length + ' sin reporte</b>'; } catch (x) {} }
  const cargarLib = u => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => mal(new Error('No cargó el generador de PDF')); document.head.appendChild(s); });
  /* Una foto se vuelve PDF (el archivo de resultados solo recibe PDF) */
  async function aPdf(f) {
    if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return f; if (!/^image\//.test(f.type)) throw new Error('Suba el PDF que descarga el equipo o una foto (JPG o PNG).');
    if (!window.jspdf) await cargarLib('lib_jspdf.js?v=133'); const url = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error('No se pudo leer la foto')); r.readAsDataURL(f); });
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('La foto no se pudo abrir')); i.src = url; });
    const cv = document.createElement('canvas'), k = Math.min(1, 2000 / Math.max(img.width, img.height)); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', orientation: cv.width > cv.height ? 'landscape' : 'portrait', compress: true }), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), r = Math.min((W - 16) / cv.width, (H - 16) / cv.height);
    d.addImage(cv.toDataURL('image/jpeg', .82), 'JPEG', (W - cv.width * r) / 2, 8, cv.width * r, cv.height * r); return new File([d.output('blob')], String(f.name || 'foto').replace(/\.[^.]+$/, '') + '.pdf', { type: 'application/pdf' });
  }
  async function subir(x, f0) {
    let f; try { f = await aPdf(f0); } catch (z) { return toast(z.message, 6000); } if (f.size > 10 * 1024 * 1024) return toast('El archivo pesa más de 10 MB.', 6000);
    if (!confirm('¿Subir este reporte como el MAPA de ' + x.paciente + ' (C.C. ' + x.documento + ') del ' + fd(x.fecha) + '?\n\nQueda unido a la orden de ' + (x.medico || x.ordenado_por || 'el médico') + ' y le aparece en el control.')) return;
    const ruta = x.documento + '/' + hoyISO() + '_mapa_' + x.atencion + '_' + Date.now() + '.pdf';
    const up = await sb.storage.from('resultados').upload(ruta, f, { contentType: 'application/pdf', upsert: false }); if (up.error) return toast('No se pudo subir: ' + up.error.message, 7000);
    const { error } = await sb.rpc('mapa_registrar', { p: { atencion: x.atencion, ruta, bytes: f.size, archivo: f0.name || '' } }); if (error) { await sb.storage.from('resultados').remove([ruta]); return toast('No quedó registrado: ' + error.message, 8000); }
    toast('✅ Reporte del MAPA subido. Le aparece al médico en el control.', 6000); window.mapaVista();
  }
  window.mapaVista = async function () {
    const sec = $('t-cuadros'); if (sec.classList.contains('oculto')) irA('cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🩺</div><div><h2>MAPA: cargar resultado</h2><p>Monitoreo ambulatorio de presión arterial de 24 horas. Suba el reporte que descarga el equipo (PDF) o una foto: le aparece al médico que lo ordenó en el control del paciente.</p></div><button class="cz-salir" id="mpV">⬅ Mis cuadros</button></div><div id="mpB"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('mpV').onclick = () => irA('cuadros');
    let L; try { const { data, error } = await sb.rpc('mapa_pendientes', { p_dias: 60 }); if (error) throw error; L = data || []; } catch (z) { $('mpB').innerHTML = '<div class="aviso mal">No pude traer los MAPA: ' + e(z.message) + '</div>'; return; }
    const sin = L.filter(x => !x.reporte), con = L.filter(x => x.reporte), tarde = sin.filter(x => x.dias >= 2);
    const fila = (x, i) => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-top:1px solid #eef3f1"><div style="flex:1;min-width:230px"><b style="font-size:16px">' + e(x.paciente) + '</b> <span class="muted">C.C. ' + e(x.documento) + '</span><br><span class="muted" style="font-size:12.5px">MAPA cobrado el ' + e(fd(x.fecha)) + ' · ordenó ' + e(x.medico || x.ordenado_por || 'sin dato') + (x.control ? ' · control: ' + e(fd(x.control.fecha)) + (x.control.hora ? ' ' + e(x.control.hora) : '') : '') + '</span>' +
      (x.reporte ? '<br><span style="color:#0f6f5c;font-size:13px;font-weight:700">✅ Subido por ' + e(x.reporte.subido_por || '') + ' el ' + e(fd(x.reporte.subido_en)) + (x.reporte.leido_en ? ' · leído por ' + e(x.reporte.leido_por || 'el médico') : ' · falta que el médico lo lea') + '</span>' : x.dias >= 2 ? '<br><b style="color:#b3261e">🔴 Lleva ' + x.dias + ' días sin subir el reporte</b>' : '<br><span style="color:#b45f06;font-size:13px">⏳ Por subir</span>') + '</div>' +
      (x.reporte && x.reporte.leido_en ? '' : '<button class="btn' + (x.reporte ? ' sec' : '') + '" data-mpup="' + i + '" style="' + (x.reporte ? '' : 'background:#b3363e') + '">' + (x.reporte ? '🔁 Cambiar el archivo' : '📤 Subir reporte') + '</button>') + '</div>';
    const T = sin.concat(con); $('mpB').innerHTML = (tarde.length ? '<div class="aviso mal">🔴 ' + tarde.length + ' MAPA ' + (tarde.length === 1 ? 'lleva' : 'llevan') + ' 2 días o más sin subir el reporte: ' + tarde.map(x => e(x.paciente)).join(', ') + '.</div>' : '') +
      '<div class="card"><h3 style="margin:0 0 4px;color:var(--v);text-transform:none">Por subir · ' + sin.length + '</h3>' + (sin.length ? sin.map(x => fila(x, T.indexOf(x))).join('') : '<p class="muted" style="margin:0">No hay MAPA pendientes por subir. 👍</p>') + '</div>' +
      (con.length ? '<details class="card"><summary><b>Ya subidos (últimos 60 días) · ' + con.length + '</b></summary>' + con.map(x => fila(x, T.indexOf(x))).join('') + '</details>' : '') +
      '<p class="muted" style="font-size:12.5px">Aparecen los MAPA cobrados en los últimos 60 días («MONITOREO AMBULATORIO DE PRESION ARTERIAL 24 HORAS SISTEMICA»). Una foto se convierte sola en PDF.</p>';
    $('mpB').querySelectorAll('[data-mpup]').forEach(b => b.onclick = () => { const x = T[+b.dataset.mpup], i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/*'; i.onchange = () => i.files[0] && subir(x, i.files[0]); i.click(); });
  };
})();
