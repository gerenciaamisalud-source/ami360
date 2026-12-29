/* AMI SALUD 360 · Historia clínica dictada con IA (v108, piloto urología 15 dic 2026)
   El médico dicta; el navegador convierte la voz en texto; la IA (función hc-ia) lo ordena en la historia;
   el médico revisa, corrige y firma. Firmada = cerrada (solo notas aclaratorias). */
(function () {
  const H = { recF: null, esp: null, fecha: null, h: null, cita: null, pac: null, rec: null, dictando: false, enviado: 0, guardarT: null, iaT: null, ocupado: false, previas: [] };
  const IPS = { nombre: 'AMI SALUD I.P.S. S.A.S.', nit: '901.164.275-0', reps: '1704202639-01', dir: 'Carrera 4 # 6-23, Anserma, Caldas', tel: '350 344 2907 · 322 906 5743' };
  const LOGO = window.amiLogo ? window.amiLogo(66) : '';
  const vista = () => (window.czVista && window.czVista()) || null;
  const quien = () => vista() || YO || {};
  const vacio = () => ({ motivo: '', enfermedad_actual: '', antecedentes: { personales: '', quirurgicos: '', farmacologicos: '', alergicos: '', familiares: '', toxicos: '', otros: '' }, revision_sistemas: '', signos_vitales: { ta: '', fc: '', fr: '', temp: '', sat: '', peso: '', talla: '', imc: '' }, examen_fisico: '', paraclinicos: '', escalas: '', analisis: '', diagnosticos: [], plan: '', ordenes: [], formula: [], recomendaciones: '', incapacidad: '', control: '', alertas: [], esp: {}, rips: {} });
  const edad = f => { if (!f) return ''; const n = new Date(f + 'T12:00:00'), h = new Date(); let a = h.getFullYear() - n.getFullYear(); if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--; return a >= 0 ? a + ' años' : ''; };
  const fTxt = f => new Date(f + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  const fh = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const nrm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  async function miEspecialidad() {
    const p = quien(); if (H.esp && H.espId === p.id) return H.esp; H.espId = p.id; H.esp = null;
    if (p.especialidad) return (H.esp = p.especialidad);
    const { data } = await sb.from('personal').select('especialidad,rol').eq('id', p.id).maybeSingle();
    H.esp = (data && data.especialidad) || (data && data.rol === 'MEDICO' ? 'Medicina general' : null); return H.esp;
  }
  /* v166 · un médico puede tener varias especialidades (p. ej. otorrino y medicina laboral): la historia sale de la cita */
  async function misEsps() { const p = quien(), una = await miEspecialidad(); if (!p.id) return una ? [una] : []; if (H.espsId === p.id && H.esps) return H.esps; const { data } = await sb.from('personal').select('especialidades').eq('id', p.id).maybeSingle().then(x => x, () => ({})); H.espsId = p.id; return H.esps = [...new Set([una].concat((data && data.especialidades) || []).filter(Boolean))]; }
  window.hcMisEsps = misEsps;
  const escogeEsp = (E, t) => E.length < 2 ? Promise.resolve(E[0]) : new Promise(ok => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px'; d.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Escoger la historia" style="max-width:430px;width:100%;margin:0"><h3 style="margin:0 0 10px;color:var(--v)">' + t + '</h3>' + E.map((x, i) => '<button class="btn" data-i="' + i + '" style="display:block;width:100%;margin:6px 0;font-size:17px;padding:13px">' + window.HCF.de(x).i + ' ' + esc(x) + '</button>').join('') + '<button class="btn sec" data-x style="margin-top:6px">Cancelar</button></div>'; document.body.appendChild(d); d.querySelector('[data-x]').onclick = () => { d.remove(); ok(null); }; d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { d.remove(); ok(E[+b.dataset.i]); }); });
  function pantalla(html) { const sec = $('t-cuadros'); if (sec.classList.contains('oculto')) irA('cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros'); sec.innerHTML = html; return sec; }

  /* ───── Lista de pacientes del día ───── */
  async function lista() {
    const E = await misEsps(), esp = E[0]; H.fecha = H.fecha || hoyISO();
    if (H.fecha === hoyISO() && esp) { const { data } = await sb.from('citas').select('fecha,estado').in('especialidad', E).gte('fecha', hoyISO()).order('fecha').limit(100); const fs = (data || []).filter(c => !/CANCEL|REASIGN|PENDIENTE/i.test(c.estado)).map(c => c.fecha); if (fs.length && !fs.includes(hoyISO())) H.fecha = fs[0]; }
    const f = H.fecha, mover = n => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); H.fecha = d.toISOString().slice(0, 10); lista(); };
    pantalla('<div class="cz-hero"><div style="font-size:40px">🩺</div><div><h2>Mis pacientes · ' + esc(E.join(' y ') || 'Consulta') + '</h2><p>Toque «Historia» y dicte: la IA escribe por usted. Usted revisa y firma.</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="hcAnt">◀</button><input type="date" id="hcF" value="' + f + '" style="max-width:170px"><button class="btn sec peq" id="hcSig">▶</button><button class="btn sec peq" id="hcHoy">Hoy</button><b style="text-transform:capitalize;color:var(--v)">' + esc(fTxt(f)) + '</b>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><input id="hcDoc" placeholder="Cédula (paciente sin cita)" style="max-width:210px"><button class="btn sec" id="hcBus">Abrir historia</button></span>' + (esp ? '<button class="btn sec" id="hcPrac">🎓 Practicar con un ejemplo</button>' : '') + '</div><div id="hcBox"><div class="card"><p class="muted">Cargando…</p></div></div>');
    if ($('hcPrac')) $('hcPrac').onclick = async () => { const x = await escogeEsp(E, '🎓 ¿Cuál historia quiere practicar?'); if (x) window.hcDemo(x); }; $('czVolver').onclick = () => irA('cuadros'); $('hcAnt').onclick = () => mover(-1); $('hcSig').onclick = () => mover(1); $('hcHoy').onclick = () => { H.fecha = hoyISO(); lista(); }; $('hcF').onchange = e => { if (e.target.value) { H.fecha = e.target.value; lista(); } };
    $('hcBus').onclick = async () => { const d = $('hcDoc').value.replace(/\D/g, ''); if (d.length < 5) return toast('Escriba la cédula'); const x = await escogeEsp(E, '¿Cuál historia va a abrir?'); if (E.length > 1 && !x) return; H.aCuadros = false; abrir({ documento: d, especialidad: x }); };
    let q = sb.from('citas').select('*').eq('fecha', f).order('hora'); if (esp) q = q.in('especialidad', E);
    const { data } = await q; const L = (data || []).filter(c => !/CANCEL|REASIGN|PENDIENTE/i.test(c.estado)).sort((a, b) => minDe(a.hora) - minDe(b.hora));
    const cods = L.map(c => c.codigo), { data: hs } = cods.length ? await sb.from('historias').select('id,cita_codigo,estado').in('cita_codigo', cods) : { data: [] };
    const est = c => { const h = (hs || []).find(x => x.cita_codigo === c.codigo); return h ? (h.estado === 'FIRMADA' ? '<span class="chip on" style="background:#0f6f5c;color:#fff">✍️ Firmada</span>' : '<span class="chip" style="background:#fff4e0;color:#c46200">📝 En borrador</span>') : ''; };
    $('hcBox').innerHTML = '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">' + L.length + ' paciente' + (L.length === 1 ? '' : 's') + '</h3>' + (L.length ? L.map(c =>
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:9px 0;border-top:1px solid #eef3f1"><b style="min-width:84px;color:#1d3a33">' + esc(c.hora || '') + '</b><div style="flex:1;min-width:200px"><b>' + esc(c.paciente || '') + '</b> ' + (E.length > 1 ? chEsp(c.especialidad) + ' ' : '') + est(c) + (c.asistencia === 'LLEGÓ' ? ' <span class="chip" style="background:#efe6fb;color:#6a3fb0">🚪 En sala</span>' : '') + (c.estado === 'ATENDIDA' ? ' <span class="chip" style="background:#e2f5ee;color:#0f6f5c">💵 Cobrada</span>' : '') +
      '<br><span class="muted" style="font-size:12.5px">C.C. ' + esc(c.documento || '') + ' · ' + esc(c.tipo_usuario || '') + (c.motivo ? ' · ' + esc(c.motivo) : '') + '</span></div><button class="btn" data-hc="' + esc(c.codigo) + '">📝 Historia</button></div>').join('') : '<p class="muted" style="margin:0">No hay pacientes agendados este día.</p>') + '</div>';
    $('hcBox').querySelectorAll('[data-hc]').forEach(b => b.onclick = () => { H.aCuadros = false; abrir(L.find(c => c.codigo === b.dataset.hc)); });
  }

  /* ───── Abrir la historia de un paciente ───── */
  async function abrir(cita) {
    detener(); H.cita = cita.codigo ? cita : null; H.enviado = 0;
    const doc = String(cita.documento || '').trim();
    const [p, prev] = await Promise.all([sb.from('pacientes').select('*').eq('documento', doc).maybeSingle(), sb.from('historias').select('*').eq('documento', doc).order('creado', { ascending: false }).limit(30)]);
    H.pac = Object.assign({ documento: doc, nombre: cita.paciente || '' }, p.data || {}); if (!H.pac.nombre && p.data) H.pac.nombre = p.data.nombre;
    /* En la ficha el sexo va con código RIPS (M = Mujer, H = Hombre): aquí se escribe completo para que nadie lea «M» como masculino */
    H.pac.sexo = { M: 'Femenino', H: 'Masculino', I: 'Indeterminado' }[H.pac.sexo] || H.pac.sexo || ''; H.pac.eapb = H.pac.eps || H.pac.eapb || '';
    const todas = prev.data || [];
    H.h = (H.cita && todas.find(h => h.cita_codigo === H.cita.codigo)) || todas.find(h => h.estado === 'BORRADOR' && h.profesional_id === YO.id && new Date(h.creado).toLocaleDateString('en-CA') === hoyISO() && (!H.cita || !h.cita_codigo) && (!cita.especialidad || !h.especialidad || h.especialidad === cita.especialidad)) || null;
    H.previas = todas.filter(h => h.estado === 'FIRMADA' && (!H.h || h.id !== H.h.id));
    if (cita.hid) H.h = todas.find(h => h.id === cita.hid) || H.h;
    let nueva = false; if (!H.h) { const es = (H.cita && H.cita.especialidad) || cita.especialidad || H.esp || ''; if (window.HCF && !(await window.HCF.activas()).includes(es)) return toast('🔒 La historia clínica de ' + (es || 'esta especialidad') + ' todavía no está habilitada.', 6000); H.h = { contenido: vacio(), transcripcion: '', estado: 'BORRADOR' }; nueva = true; }
    H.h.contenido = Object.assign(vacio(), H.h.contenido || {});
    H.h.especialidad = H.h.especialidad || (H.cita && H.cita.especialidad) || cita.especialidad || H.esp || ''; /* el formato sale de la especialidad de la cita */
    /* v299 · control o lectura de exámenes: control breve unido a la historia anterior (mod_hc_control.js) */
    let madre = null; if (nueva && window.hcCtrl && !cita.hid) { H.h.documento = doc; madre = await window.hcCtrl.decidir(H.cita || cita, H.h, H.previas); if (madre === 'cancel') return; delete H.h.documento; }
    if (window.HCF && H.h.estado !== 'FIRMADA') window.HCF.iniciar(H.h.contenido, H.h.especialidad, !!madre || /control|seguimiento/i.test((H.cita && (H.cita.motivo + ' ' + (H.cita.servicio || ''))) || '') || H.previas.some(x => x.especialidad === H.h.especialidad));
    if (madre) window.hcCtrl.armar(H.h.contenido, madre);
    if (window.lbfTraer) await window.lbfTraer(H.h, H.cita, doc); if (window.orlNueva) window.orlNueva(H.h, H.h.especialidad); if (window.psiManager) await window.psiManager(H.h, doc, H.previas); if (window.psiNueva) window.psiNueva(H.h, H.previas);
    H.enviado = (H.h.transcripcion || '').length;
    pintar();
  }

  /* v151 · el IMC se calcula solo con el peso y la talla */
  function imcAuto() { const s = H.h.contenido.signos_vitales, n = v => parseFloat(String(v || '').replace(',', '.')), p = n(s.peso); let t = n(s.talla); if (t > 0 && t < 3) t *= 100; if (!(p > 0) || !(t > 30)) return; s.imc = (p / Math.pow(t / 100, 2)).toLocaleString('es-CO', { maximumFractionDigits: 1 }); const x = document.querySelector('[data-k="signos_vitales.imc"]'); if (x) x.value = s.imc; }
  /* v135 · incapacidad como documento aparte (Decreto 1427 de 2022): días, fechas, origen y prórroga */
  const ORI = ['Enfermedad general', 'Accidente de trabajo', 'Enfermedad laboral', 'Accidente de tránsito'];
  const incHasta = i => { if (!i || !Number(i.dias) || !i.desde) return ''; const d = new Date(i.desde + 'T12:00:00'); d.setDate(d.getDate() + Number(i.dias) - 1); return d.toISOString().slice(0, 10); }, fd = x => String(x || '').split('-').reverse().join('/');
  const hayDoc = { hc: () => true, formula: c => (c.formula || []).some(x => x.medicamento), ordenes: c => (c.ordenes || []).some(x => x.descripcion), incapacidad: c => !!(c.incap && Number(c.incap.dias) > 0) }; Object.assign(hayDoc, window.hgHay || {}); window.hcHayDoc = hayDoc;
  /* v254 · psicología y nutrición no formulan medicamentos, no ordenan líquidos ni dan incapacidad médica (la base también lo impide) */
  const sinMed = x => /^(psicolog|nutric)/i.test(String(x && x.especialidad !== undefined ? x.especialidad : x || '')); window.hcSinMed = sinMed;
  function incapHTML(c, ro) { const i = c.incap || {}, d = ro ? ' disabled' : ''; return '<label class="hcL">Incapacidad médica <span class="muted" style="font-weight:400">(deje los días vacíos si no requiere)</span></label><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px"><div><label style="font-size:11.5px;color:#56736b">Días</label><input type="number" min="1" max="180" data-k="incap.dias" value="' + esc(i.dias || '') + '"' + d + '></div><div><label style="font-size:11.5px;color:#56736b">Desde</label><input type="date" data-k="incap.desde" id="hcInD" value="' + esc(i.desde || '') + '"' + d + '></div><div><label style="font-size:11.5px;color:#56736b">Origen</label><select data-k="incap.origen" id="hcInO" style="width:100%"' + d + '>' + ORI.map(o => '<option' + (i.origen === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></div><div><label style="font-size:11.5px;color:#56736b">¿Prórroga?</label><select data-k="incap.prorroga" style="width:100%"' + d + '><option>No</option><option' + (i.prorroga === 'Sí' ? ' selected' : '') + '>Sí</option></select></div></div><div class="muted" id="hcInT" style="font-size:12.5px;margin-top:3px">' + (incHasta(i) ? 'Hasta el ' + fd(incHasta(i)) : '') + '</div>'; }
  function incapCambio() { const c = H.h.contenido, i = c.incap = c.incap || {}; if (Number(i.dias) > 0) { i.dias = String(Math.floor(Number(i.dias))); if (!i.desde) { i.desde = hoyISO(); if ($('hcInD')) $('hcInD').value = i.desde; } i.origen = i.origen || ORI[0]; i.prorroga = i.prorroga || 'No'; c.incapacidad = i.dias + (i.dias === '1' ? ' día' : ' días') + ', del ' + fd(i.desde) + ' al ' + fd(incHasta(i)) + ' · ' + i.origen + (i.prorroga === 'Sí' ? ' · Prórroga' : ''); } else { i.dias = ''; c.incapacidad = 'No requiere.'; }
    const t = $('hcInT'); if (t) t.innerHTML = incHasta(i) ? 'Hasta el ' + fd(incHasta(i)) + (Number(i.dias) > 30 ? ' · <b style="color:#c46200">Son más de 30 días: verifique</b>' : '') : ''; const x = document.querySelector('[data-k="incapacidad"]'); if (x) x.value = c.incapacidad; }

  function pintar() {
    const h = H.h, c = h.contenido, CT = !!(c.control_de && window.hcCtrl), firm = h.estado === 'FIRMADA', P = H.pac, ro = firm ? ' readonly' : '', HF = window.HCF, fmt = HF.de(h.especialidad, c), lleno = v => Array.isArray(v) ? v.some(x => Object.values(x || {}).some(Boolean)) : v && typeof v === 'object' ? Object.values(v).some(x => String(x || '').trim()) : !!String(v || '').trim(), no = k => (fmt.oculta || []).includes(k) && !lleno(c[k]), /* si una casilla oculta trae datos, se muestra: nadie firma lo que no ve */ mgG = !!(window.hgPanel && window.hgEs(h.especialidad)), rot = (k, t) => (fmt.rot || {})[k] || t, bl = (k, x) => no(k) ? '' : x;
    const mic = k => firm ? '' : ' <button type="button" class="hcMicF" data-mic="' + k + '" title="Dictar en esta casilla">🎙️</button>';
    const ta = (k, t, r, v) => no(k) ? '' : '<label class="hcL">' + rot(k, t) + mic(k) + '</label><textarea data-k="' + k + '" rows="' + r + '"' + ro + '>' + esc(v || '') + '</textarea>';
    const sv = [['ta', 'TA (mmHg)'], ['fc', 'FC (lpm)'], ['fr', 'FR (rpm)'], ['temp', 'T (°C)'], ['sat', 'SatO₂ (%)'], ['peso', 'Peso (kg)'], ['talla', 'Talla (cm)'], ['imc', 'IMC']];
    const ant = [['personales', 'Patológicos'], ['quirurgicos', 'Quirúrgicos'], ['farmacologicos', 'Farmacológicos'], ['alergicos', 'Alérgicos'], ['familiares', 'Familiares'], ['toxicos', 'Tóxicos'], ['otros', 'Otros']];
    pantalla('<style>.hcL{display:block;font-weight:700;color:#0f6f5c;margin:10px 0 3px;font-size:13px}.hcG textarea,.hcG input{width:100%;box-sizing:border-box;font-size:14.5px}.hcG textarea{resize:vertical}.hcSV{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.hcSV label{font-size:11.5px;color:#56736b}.hcT{width:100%;border-collapse:collapse}.hcT td{padding:2px}.hcT input{font-size:13.5px}#hcMic{width:112px;height:112px;border-radius:50%;border:0;font-size:44px;cursor:pointer;background:linear-gradient(135deg,#0f6f5c,#1fbf8f);color:#fff;box-shadow:0 8px 24px rgba(15,111,92,.35)}#hcMic.on{background:linear-gradient(135deg,#c0392b,#e8664f);animation:hcP 1.2s infinite}@keyframes hcP{50%{box-shadow:0 0 0 16px rgba(192,57,43,.15)}}#hcMain .hcMicF{border:0;background:#e2f5ee;border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:14px;margin-left:6px;vertical-align:middle}#hcMain .hcMicF.on{background:#c0392b;animation:hcP 1.2s infinite}.hcTab{border:0;background:#eef3f1;padding:7px 10px;border-radius:10px;cursor:pointer;font-weight:700;color:#1d3a33}.hcTab.on{background:#0f6f5c;color:#fff}.hcMsg{padding:7px 10px;border-radius:12px;margin:5px 0;font-size:13.5px;white-space:pre-wrap}.hcMsg.yo{background:#e2f5ee;margin-left:24px}.hcMsg.ia{background:#f4f1fb;margin-right:12px}.hcChip{border:1px solid #cfe7e2;background:#fff;border-radius:14px;padding:4px 9px;font-size:12px;cursor:pointer;margin:2px}.hcCalc label{font-size:12px;color:#56736b;display:block;margin-top:4px}.hcCalc select,.hcCalc input{width:100%;box-sizing:border-box}.hcRes{background:#e2f5ee;border-radius:10px;padding:8px;margin-top:6px;font-weight:700}.hcAl{background:#fff4e0;border-left:5px solid #e0620c;padding:6px 10px;border-radius:8px;font-size:13px;margin:4px 0}</style>' +
      '<div class="cz-hero"><div style="font-size:40px">' + fmt.i + '</div><div><h2>' + esc(P.nombre || 'Paciente') + '</h2><p><b>' + esc(h.especialidad || 'Consulta') + '</b> · ' + esc(P.tipo_doc || 'CC') + ' ' + esc(P.documento) + (P.fecha_nac ? ' · ' + edad(P.fecha_nac) : '') + (P.sexo ? ' · ' + esc(P.sexo) : '') + (P.eapb ? ' · ' + esc(P.eapb) : '') + (H.cita ? ' · Cita ' + esc(H.cita.hora || '') + ' · ' + esc(H.cita.tipo_usuario || '') : ' · Sin cita') + '</p></div><button class="cz-salir" id="hcVolver">' + (H.volver ? '⬅ Volver' : H.aCuadros ? (YO && YO.rol === 'GERENCIA' || h.demo ? '⬅ Mis cuadros' : '⬅ Tus pacientes') : '⬅ Mi agenda') + '</button></div>' +
      (window.hlBanda ? window.hlBanda(h, c, firm) : '') +
      (firm ? '<div class="card" style="border-left:6px solid #0f6f5c"><b>✍️ Historia firmada el ' + esc(fh(h.firmada_en)) + '</b> por ' + esc(h.profesional || '') + '. Ya no se puede modificar; si necesita corregir algo, agregue una nota aclaratoria abajo.<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-imp="hc">🖨 Historia clínica</button>' + (!h.demo && h.profesional_id === YO.id && window.hcFormulaNueva && !sinMed(h) ? '<button class="btn" style="background:#e0620c" onclick="hcFormulaNueva(\'' + esc(h.documento) + '\')">💊 Nueva fórmula</button>' : '') + (c.formula && c.formula.length ? '<button class="btn sec" data-imp="formula">💊 Fórmula</button>' : '') + (c.ordenes && c.ordenes.length ? '<button class="btn sec" data-imp="ordenes">🧾 Órdenes</button>' : '') + (hayDoc.incapacidad(c) ? '<button class="btn sec" data-imp="incapacidad">📄 Incapacidad</button>' : '') + Object.keys(window.hgNombre || {}).filter(t => hayDoc[t](c)).map(t => '<button class="btn sec" data-imp="' + t + '">' + window.hgNombre[t].join(' ') + '</button>').join('') + '<button class="btn" id="hcEnv" style="background:#e0620c">📨 Enviar a recepción para imprimir</button></div><div id="hcEnvE"></div><div id="ecoPub"></div></div>' :
      '<div class="card" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><button id="hcMic" title="Dictar">🎙️</button><div style="flex:1;min-width:240px"><b id="hcEst" style="font-size:17px;color:#1d3a33">Toque el micrófono y hable con normalidad</b><p class="muted" style="margin:4px 0 0">Puede dictar todo seguido: motivo, enfermedad actual, antecedentes, ' + (sinMed(h) ? 'lo trabajado, diagnóstico y plan' : 'examen, diagnóstico, plan y fórmula') + '. La IA lo va ordenando en las casillas; usted corrige lo que quiera y al final firma.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn sec peq" id="hcIA">✨ Organizar ahora</button><button class="btn sec peq" id="hcVerD">📜 Ver lo dictado</button></div></div></div>' +
      '<div class="card" id="hcDictBox" style="display:none"><label class="hcL">Lo dictado (puede corregirlo)</label><textarea id="hcDict" rows="5" style="width:100%;box-sizing:border-box">' + esc(h.transcripcion || '') + '</textarea><div id="hcInt" class="muted" style="font-style:italic;min-height:18px"></div></div>') +
      '<div id="hcYa"></div><div id="hcAlertas"></div>' +
      '<div id="hcMain" style="display:grid;grid-template-columns:minmax(0,2fr) minmax(280px,1fr);gap:12px;align-items:start"><div class="card hcG" id="hcForm">' + (!CT && window.orlArriba ? window.orlArriba(h, firm) : '') + (CT ? window.hcCtrl.form(h, c, firm, { mic, ro, sv, sinMed: sinMed(h), incap: fmt.noRips || sinMed(h) ? '' : incapHTML(c, ro) }) : 
      ta('motivo', 'Motivo de consulta', 2, c.motivo) + ta('enfermedad_actual', 'Enfermedad actual', 5, c.enfermedad_actual) +
      bl('antecedentes', '<label class="hcL">Antecedentes</label><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + ant.map(a => '<div><label style="font-size:11.5px;color:#56736b">' + a[1] + mic('antecedentes.' + a[0]) + '</label><textarea data-k="antecedentes.' + a[0] + '" rows="2"' + ro + '>' + esc(c.antecedentes[a[0]] || '') + '</textarea></div>').join('') + '</div>') + HF.seccion(h.especialidad, 'ant', c.esp, firm) +
      ta('revision_sistemas', 'Revisión por sistemas', 2, c.revision_sistemas) +
      bl('signos_vitales', '<label class="hcL">Signos vitales</label><div class="hcSV">' + sv.map(s => '<div><label>' + s[1] + '</label><input data-k="signos_vitales.' + s[0] + '" value="' + esc(c.signos_vitales[s[0]] || '') + '"' + ro + '></div>').join('') + '</div>') +
      (window.orlExamen ? window.orlExamen(h, firm) : '') + ta('examen_fisico', 'Examen físico', 4, c.examen_fisico) + (window.orlProcs ? window.orlProcs(h, firm) : '') + HF.seccion(h.especialidad, 'ef', c.esp, firm) + ta('paraclinicos', 'Paraclínicos (resultados que trae)', 3, c.paraclinicos) + ta('escalas', 'Escalas y calculadoras (se llenan desde «🧮 Calculadoras»)', 2, c.escalas) + ta('analisis', 'Análisis', 4, c.analisis) +
      '<label class="hcL">Diagnósticos (CIE-10)</label><div id="hcFq" style="margin:2px 0 6px"></div><div id="hcDx"></div>' + HF.seccion(h.especialidad, 'plan', c.esp, firm) + '<div id="hcSum"></div>' + ta('plan', 'Plan / conducta', 4, c.plan) +
      bl('ordenes', '<label class="hcL">' + (/^psicolog/i.test(h.especialidad || '') ? 'Remisiones y órdenes de terapia' : 'Órdenes (exámenes, imágenes, procedimientos, remisiones)') + '</label>') + '<div id="hcOr"' + (no('ordenes') ? ' style="display:none"' : '') + '></div>' +
      bl('formula', '<label class="hcL">Fórmula médica</label>') + '<div id="hcFo"' + (no('formula') ? ' style="display:none"' : '') + '></div>' + ta('recomendaciones', 'Recomendaciones al paciente', 3, c.recomendaciones) +
      (fmt.noRips || sinMed(h) ? '' : incapHTML(c, ro)) + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + (sinMed(h) ? '' : '<div>' + ta('incapacidad', 'Incapacidad (texto que sale en la historia)', 1, c.incapacidad) + '</div>') + '<div>' + ta('control', 'Control', 1, c.control) + '</div></div>') + (window.hgDocs && !fmt.noRips ? window.hgDocs(h, firm) : '') + HF.ripsHTML(h.especialidad, c, firm) + (window.proximaHTML ? window.proximaHTML(h.especialidad, firm) : '') + (firm ? '' : '<div id="hcRev"></div>') +
      (firm ? '' : '<div style="position:sticky;bottom:8px;z-index:6;display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px;padding:10px 12px;background:#fff;border:1px solid #dcece6;border-radius:14px;box-shadow:0 6px 24px #0002"><button class="btn sec peq" type="button" onclick="document.getElementById(\'hcVolver\').click()">⬅ Volver</button><button class="btn peq" id="hcGuardar" style="background:#1c5d93">💾 Guardar</button><button class="btn sec peq" data-bor="hc">👁 Ver ' + (fmt.noRips ? 'informe' : 'historia') + '</button>' + (fmt.noRips ? '' : (sinMed(h) ? '' : '<button class="btn sec peq" data-bor="formula">💊 Ver fórmula</button>') + '<button class="btn sec peq" data-bor="ordenes">🧾 Ver órdenes</button>' + (sinMed(h) ? '' : '<button class="btn sec peq" data-bor="incapacidad">📄 Ver incapacidad</button>')) + (window.hgNombre && !fmt.noRips ? '<select id="hcOtro" style="width:auto;font-size:13px;padding:6px 8px"><option value="">Ver otro papel…</option>' + Object.keys(window.hgNombre).filter(t => (t !== 'aptitud' || /laboral/i.test(h.especialidad || '')) && (t !== 'procedimiento' || window.orlEs && window.orlEs(h.especialidad))).map(t => '<option value="' + t + '">' + window.hgNombre[t][1] + '</option>').join('') + '</select>' : '') + '<button class="btn peq" id="hcFirmar" style="background:#e0620c" title="Firma y entrega">' + (fmt.noRips ? '✍️ Firmar y publicar el informe' : '📨 Firmar y enviar a recepción') + '</button><span id="hcGuard" class="muted" style="font-size:13px"></span></div>') + '</div>' +
      '<div><div class="card" style="padding:10px"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' + (mgG ? '<button class="hcTab on" data-tab="gen">🧭 Guía clínica</button>' : '') + '<button class="hcTab' + (mgG ? '' : ' on') + '" data-tab="ia">🤖 Asistente</button><button class="hcTab" data-tab="calc">🧮 Calculadoras</button><button class="hcTab" data-tab="prev">📂 Anteriores <span id="hcNAnt">(' + H.previas.length + ')</span></button></div>' +
      (mgG ? '<div data-pan="gen">' + window.hgPanel() + '</div>' : '') + '<div data-pan="ia"' + (mgG ? ' style="display:none"' : '') + '>' + (window.hcAsistenteHTML ? window.hcAsistenteHTML() : '') + '</div><div data-pan="calc" style="display:none">' + (window.hcCalcHTML ? window.hcCalcHTML() : '') + '</div><div data-pan="prev" style="display:none">' + (H.previas.length ? (window.hcCtrl ? window.hcCtrl.anteriores(H.previas, fh) : H.previas.map(x => '<div style="padding:6px 0;border-top:1px solid #eef3f1;cursor:pointer" data-prev="' + x.id + '"><b>' + esc(fh(x.firmada_en || x.creado)) + '</b> · ' + esc(x.especialidad || '') + '<br><span class="muted" style="font-size:12.5px">' + esc(((x.contenido && x.contenido.diagnosticos) || []).map(d => (d.cie10 ? d.cie10 + ' ' : '') + d.descripcion).join('; ') || (x.contenido && x.contenido.motivo) || '') + '</span></div>').join('')) : '<p class="muted" style="margin:0 0 6px">Es la primera historia de este paciente en la app.</p>') + '<div id="hcLab"></div><div id="hcAnt"></div></div>' + '</div>' +
      (firm ? '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">Notas aclaratorias</h3><div id="hcNotas"><p class="muted">Cargando…</p></div><textarea id="hcNota" rows="3" style="width:100%;box-sizing:border-box" placeholder="Escriba la aclaración…"></textarea><button class="btn sec peq" id="hcNotaG" style="margin-top:6px">Agregar nota</button></div>' : '') + '</div></div>');
    if (CT && $('hcForm')) $('hcForm')._ct = 1; /* la historia corta (cajones) no aplica al control breve */
    $('hcVolver').onclick = () => { detener(); if (H.volver) { const v = H.volver; H.volver = null; v(); } else if (H.aCuadros) { H.aCuadros = false; irA('cuadros'); } else lista(); };
    window.hcDxUI($('hcDx'), c.diagnosticos = c.diagnosticos || [], programarGuardar, firm);
    if (window.dsmEnlazar) window.dsmEnlazar({ c, firm, guardar: programarGuardar, dx: () => window.hcDxUI($('hcDx'), c.diagnosticos, programarGuardar, firm) });
    if (window.hcOrUI) window.hcOrUI($('hcOr'), c.ordenes = c.ordenes || [], () => { programarGuardar(); revision(); }, firm, h.especialidad); else filas('hcOr', 'ordenes', [['tipo', 'Tipo', '120px'], ['descripcion', 'Descripción', '']]);
    window.hcFoUI($('hcFo'), c.formula = c.formula || [], programarGuardar, firm, () => window.hcCtx());
    if (CT) window.hcCtrl.enlazar(h, c, firm, { guardar: programarGuardar, revisar: revision });
    if (window.orlEnlazar) window.orlEnlazar(h, firm, programarGuardar);
    if (mgG) window.hgEnlazar({ h, P, previas: H.previas, firm, guardar: programarGuardar, revisar: revision }); alertas(); revision(); if (window.proximaEnlazar) window.proximaEnlazar(h, P, H.cita, firm, programarGuardar); if (window.sumEnHistoria) window.sumEnHistoria($('hcSum'), h, P);
    if (!firm) HF.frecuentes($('hcFq'), h.especialidad, x => { const L = c.diagnosticos; if (L.some(d => d.cie10 === x.cie10)) return toast('Ese diagnóstico ya está.'); const v = L.find(d => !d.cie10 && !d.descripcion); if (v) Object.assign(v, x); else L.push(Object.assign({ tipo: L.some(d => d.tipo === 'principal') ? 'relacionado' : 'principal', estado: 'impresion' }, x)); window.hcDxUI($('hcDx'), L, programarGuardar, firm); programarGuardar(); });
    document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('[data-pan]').forEach(x => x.style.display = x.dataset.pan === b.dataset.tab ? '' : 'none'); });
    if (window.labMedico && !h.demo) window.labMedico($('hcLab'), P.documento);
    if (window.hcAnteriores) window.hcAnteriores($('hcAnt'), P.documento, (x, f, o) => { const n = H.previas.length + x + f + o, s = $('hcNAnt'); if (s) s.textContent = '(' + n + ')';
      const z = $('hcYa'); if (z && n) { z.innerHTML = '<div class="card" style="padding:9px 14px;border-left:6px solid #13a37f;cursor:pointer">📂 <b>Ya ha venido a AMI SALUD:</b> ' + [[H.previas.length, 'historia(s)'], [x, 'día(s) con exámenes'], [f, 'fórmula(s)'], [o, 'consulta(s) u orden(es)']].filter(q => q[0]).map(q => q[0] + ' ' + q[1]).join(' · ') + '. <u>Ver</u></div>'; z.firstChild.onclick = () => { const b = document.querySelector('[data-tab="prev"]'); b.click(); b.scrollIntoView({ behavior: 'smooth', block: 'center' }); }; } }, h.demo ? h.antDemo : null);
    if (window.hcAsistenteEnlazar) window.hcAsistenteEnlazar(); if (window.hcCalcEnlazar) window.hcCalcEnlazar();
    document.querySelectorAll('[data-mic]').forEach(b => b.onclick = () => micCampo(b));
    document.querySelectorAll('[data-prev]').forEach(b => b.onclick = () => imprimir('hc', H.previas.find(x => String(x.id) === b.dataset.prev)));
    document.querySelectorAll('[data-imp]').forEach(b => b.onclick = () => imprimir(b.dataset.imp, H.h));
    if (window.ecoEs && window.ecoEs(h.especialidad)) firm ? window.ecoEstado($('ecoPub'), h, P) : setTimeout(window.ecoTraer, 50);
    if (firm) { window.envEstado($('hcEnvE'), h.id); $('hcEnv').onclick = async () => { if (await window.envMandar(h)) window.envEstado($('hcEnvE'), h.id); }; notas(); $('hcNotaG').onclick = guardarNota; return; }
    $('hcForm').addEventListener('input', e => { const k = e.target.dataset.k; if (k) { fijar(k, e.target.value); if (k.startsWith('incap.')) incapCambio(); if (/^signos_vitales\.(peso|talla)$/.test(k)) imcAuto(); programarGuardar(); } });
    $('hcMic').onclick = () => H.dictando ? detener(true) : dictar();
    $('hcIA').onclick = () => organizar(true);
    $('hcVerD').onclick = () => { const b = $('hcDictBox'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
    $('hcDict').addEventListener('input', () => { H.h.transcripcion = $('hcDict').value; if (H.enviado > H.h.transcripcion.length) H.enviado = H.h.transcripcion.length; programarGuardar(); });
    $('hcFirmar').onclick = firmar; if (window.lbfBanda) window.lbfBanda(H.h, H.cita, H.pac);
    $('hcGuardar').onclick = async () => { if (h.demo) return toast('Es un ejemplo: no se guarda. Con un paciente real sí queda guardada.', 5000); const b = $('hcGuardar'); b.disabled = true; clearTimeout(H.guardarT); const ok = await guardar(); if ($('hcGuardar')) $('hcGuardar').disabled = false; toast(ok ? '💾 Historia guardada. Puede seguir después; falta firmarla.' : 'No se guardó. Mire el aviso junto a los botones.', 5000); };
    if ($('hcOtro')) $('hcOtro').onchange = x => { const t = x.target.value; x.target.value = ''; if (!t) return; if (!hayDoc[t](H.h.contenido)) return toast('Todavía está sin llenar: ' + window.hgNombre[t][1].toLowerCase() + '.', 5000); clearTimeout(H.guardarT); guardar(); imprimir(t, h); };
    document.querySelectorAll('[data-bor]').forEach(b => b.onclick = () => { const t = b.dataset.bor; if (!hayDoc[t](H.h.contenido)) return toast({ formula: 'Todavía no hay medicamentos en la fórmula.', ordenes: 'Todavía no hay órdenes en esta historia.', incapacidad: 'Todavía no hay incapacidad: escriba los días en «Incapacidad médica».' }[t], 5000); clearTimeout(H.guardarT); guardar(); imprimir(t, h); });
  }
  window.hcRevisarYa = () => revision();
  /* v263 · en los controles: trae de la última consulta firmada de la misma especialidad lo que no cambia, solo en lo que está vacío y solo si el médico lo toca */
  const prevDe = () => { const h = H.h; if (!h || h.demo || h.estado === 'FIRMADA' || /laboral/i.test(h.especialidad || '')) return null; const p = (H.previas || []).find(x => x.especialidad === h.especialidad && x.contenido && !x.mgr); if (!p) return null;
    const c = h.contenido, q = p.contenido, hay = v => !!String(v || '').trim(), F = [], dx = L => (L || []).filter(x => hay(x.descripcion) || hay(x.cie10));
    Object.keys(q.antecedentes || {}).forEach(k => { if (hay(q.antecedentes[k]) && !hay((c.antecedentes || {})[k])) F.push(() => { c.antecedentes = c.antecedentes || {}; c.antecedentes[k] = q.antecedentes[k]; }); });
    if (!dx(c.diagnosticos).length && dx(q.diagnosticos).length) F.push(() => { c.diagnosticos = dx(q.diagnosticos).map(x => Object.assign({}, x)); });
    if (!hay(c.motivo) && F.length) F.push(() => { c.motivo = 'Control'; });
    return F.length ? { p, F } : null; };
  const prevBtn = () => { const x = H.h && H.h.contenido && H.h.contenido.control_de ? null : prevDe(), cv = window.hcCtrl ? window.hcCtrl.botonConvertir(H.h, H.previas) : ''; return cv + (x ? '<button class="btn" type="button" style="margin:8px 0" onclick="window.hcTraerPrev()">↩ Es un control: traer antecedentes y diagnóstico de la consulta del ' + esc(fh(x.p.firmada_en || x.p.creado)) + '</button>' : ''); };
  window.hcTraerPrev = () => { const x = prevDe(); if (!x) return; x.F.forEach(f => f()); pintar(); programarGuardar(); toast('↩ Listo. Revise que siga igual y complete lo de hoy.', 6000); };
  function revision() { const b = $('hcRev'); if (b && H.h) b.innerHTML = prevBtn() + window.HCF.revisionHTML(window.HCF.revisar(H.h, H.pac || {}, H.cita)); const q = $('hcCups'); if (q) q.innerHTML = window.HCF.cupsLinea(H.h.especialidad, H.h.contenido); }
  function fijar(k, v) { const p = k.split('.'); if (p.length === 2) (H.h.contenido[p[0]] = H.h.contenido[p[0]] || {})[p[1]] = v; else H.h.contenido[k] = v; }
  function filas(id, campo, cols) {
    const box = $(id), firm = H.h.estado === 'FIRMADA', L = H.h.contenido[campo] = H.h.contenido[campo] || [];
    const dib = () => { box.innerHTML = '<table class="hcT">' + L.map((r, i) => '<tr>' + cols.map(c => '<td style="width:' + (c[2] || 'auto') + '"><input data-i="' + i + '" data-c="' + c[0] + '" placeholder="' + c[1] + '" value="' + esc(r[c[0]] || '') + '"' + (firm ? ' readonly' : '') + '></td>').join('') + (firm ? '' : '<td style="width:28px"><button class="btn sec peq" data-x="' + i + '" title="Quitar">✖</button></td>') + '</tr>').join('') + '</table>' + (firm ? (L.length ? '' : '<p class="muted" style="margin:0">—</p>') : '<button class="btn sec peq" data-mas="1">＋ Agregar</button>');
      box.querySelectorAll('input').forEach(x => x.oninput = () => { L[x.dataset.i][x.dataset.c] = x.value; programarGuardar(); });
      box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { L.splice(Number(b.dataset.x), 1); dib(); programarGuardar(); });
      const m = box.querySelector('[data-mas]'); if (m) m.onclick = () => { const o = {}; cols.forEach(c => o[c[0]] = ''); L.push(o); dib(); }; };
    dib();
  }
  function alertas() { const a = (H.h.contenido.alertas || []).filter(Boolean); const b = $('hcAlertas'); if (b) b.innerHTML = prevBtn() + (a.length && H.h.estado !== 'FIRMADA' ? '<div class="card" style="padding:8px 12px">' + a.map(x => '<div class="hcAl">⚠ ' + esc(x) + '</div>').join('') + '</div>' : ''); }

  /* ───── Dictado por voz (Chrome) ───── */
  function dictar() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('Este navegador no permite dictar. Use Google Chrome.');
    $('hcDictBox').style.display = '';
    const r = H.rec = new SR(); r.lang = 'es-CO'; r.continuous = true; r.interimResults = true;
    r.onresult = e => { let fin = '', inter = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else inter += t; }
      if (fin) { const d = $('hcDict'); H.h.transcripcion = ((d.value ? d.value.replace(/\s+$/, '') + ' ' : '') + (window.dicSigue ? window.dicSigue(d.value, fin) : fin.trim())); d.value = H.h.transcripcion; d.scrollTop = d.scrollHeight; programarGuardar();
        clearTimeout(H.iaT); H.iaT = setTimeout(() => organizar(false), 6000); }
      $('hcInt').textContent = inter; };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('Chrome no tiene permiso para usar el micrófono. Toque el candado de la barra de direcciones y permita el micrófono.'); detener(); } };
    r.onend = () => { if (H.dictando) { try { r.start(); } catch (x) {} } };
    try { r.start(); } catch (x) {} H.dictando = true; $('hcMic').classList.add('on'); $('hcMic').textContent = '⏸'; $('hcEst').textContent = '🔴 Escuchando… hable con normalidad';
  }
  function detener(organizarYa) { H.dictando = false; if (H.rec) { try { H.rec.onend = null; H.rec.stop(); } catch (x) {} H.rec = null; } const m = $('hcMic'); if (m) { m.classList.remove('on'); m.textContent = '🎙️'; $('hcEst').textContent = 'Dictado en pausa. Toque el micrófono para seguir.'; } if (organizarYa) organizar(true); }

  /* ───── Micrófono de cada casilla: lo dictado cae en esa casilla y la IA pule la redacción ───── */
  function micCampo(btn) {
    const k = btn.dataset.mic, ta = document.querySelector('[data-k="' + k + '"]'); if (!ta) return;
    if (H.recF) { const prev = H.recF; H.recF = null; try { prev.stop(); } catch (x) {} if (prev._btn === btn) return; }
    if (H.dictando) detener();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Este navegador no permite dictar. Use Google Chrome.');
    const r = new SR(); r.lang = 'es-CO'; r.continuous = true; r.interimResults = true; r._btn = btn; H.recF = r; let nuevo = '';
    const base = ta.value.replace(/\s+$/, ''); btn.classList.add('on'); toast('🎙️ Dictando en «' + (btn.parentNode.textContent || '').replace('🎙️', '').trim() + '». Toque otra vez para terminar.');
    r.onresult = e => { let fin = '', inter = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else inter += t; }
      if (fin) nuevo = (nuevo + ' ' + (window.dicSigue ? window.dicSigue((base + ' ' + nuevo).trim(), fin) : fin.trim())).trim(); ta.value = (base ? base + ' ' : '') + nuevo + (inter ? ' ' + inter : ''); };
    r.onerror = e => { if (/not-allowed/.test(e.error)) { toast('Permita el micrófono en Chrome (candado de la barra de direcciones).'); H.recF = null; btn.classList.remove('on'); } };
    r.onend = async () => { if (H.recF === r) { try { r.start(); } catch (x) {} return; } btn.classList.remove('on');
      ta.value = (base ? base + ' ' : '') + nuevo; fijar(k, ta.value); programarGuardar();
      if (!nuevo || H.h.demo) return;
      try { const { data } = await sb.functions.invoke('hc-ia', { body: { modo: 'campo', campo: k, texto: ta.value, especialidad: H.esp } }); if (data && data.ok && data.texto) { ta.value = data.texto; fijar(k, ta.value); programarGuardar(); toast('✨ Redacción revisada por la IA'); } } catch (x) {} };
    try { r.start(); } catch (x) {}
  }

  /* ───── La IA ordena lo nuevo que se dictó ───── */
  async function organizar(forzar) {
    const t = H.h.transcripcion || '', nuevo = t.slice(H.enviado).trim();
    if (!nuevo) { if (forzar) toast('No hay dictado nuevo para organizar.'); return; }
    if (H.ocupado) { clearTimeout(H.iaT); H.iaT = setTimeout(() => organizar(forzar), 2500); return; }
    if (!forzar && nuevo.length < 60) return;
    H.ocupado = true; const hasta = t.length, est = $('hcEst'), antes = est && est.textContent; if (est) est.textContent = '✨ La IA está organizando la historia…';
    try {
      /* v143 · la IA también recibe las casillas de la especialidad; lo que el profesional escribió a mano no se pisa */
      const CS = H.h.contenido.control_de ? [] : window.HCF.casillas ? window.HCF.casillas(H.h.especialidad || H.esp, H.h.contenido) : [], E0 = H.h.contenido.esp || {}, foto = {}; Object.keys(H.h.contenido).forEach(k => foto[k] = JSON.stringify(H.h.contenido[k])); const antesIA = Object.assign({}, E0); if (H.iaDe !== (H.h.id || H.pac.documento)) { H.iaDe = H.h.id || H.pac.documento; H.iaEsp = {}; }
      const P = H.pac, { data, error } = await sb.functions.invoke('hc-ia', { body: { cuadros: CS.map((x, i) => Object.assign({ id: 'c' + i, t: x.t }, x.o ? { op: x.o } : x.tp === 'd' ? { fecha: 1 } : {}, E0[x.k] ? { v: E0[x.k] } : {})), texto: nuevo, especialidad: H.h.especialidad || H.esp, paciente: { edad: edad(P.fecha_nac), sexo: P.sexo || '', nombre: P.nombre || '' }, actual: H.h.contenido } });
      if (error || !data || !data.ok) throw new Error((data && data.error) || (error && error.message) || 'sin respuesta');
      const n = Object.assign(vacio(), data.hc || {}); n.esp = H.h.contenido.esp || {}; Object.keys(foto).forEach(k => { if (k !== 'esp' && k !== 'alertas' && JSON.stringify(H.h.contenido[k]) !== foto[k]) n[k] = H.h.contenido[k]; });
      Object.entries(data.cuadros || {}).forEach(([id, val]) => { const x = CS[+String(id).slice(1)]; let v = String(val == null ? '' : val).trim(); if (!x || !v) return; if (x.o) { v = x.o.find(o => o.toLowerCase() === v.toLowerCase()); if (!v) return; } if (x.tp === 'd' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return; const ya = n.esp[x.k]; if (ya && ya !== H.iaEsp[x.k]) return; if ((ya || '') !== (antesIA[x.k] || '')) return; n.esp[x.k] = v; H.iaEsp[x.k] = v; });
      n.rips = H.h.contenido.rips || {}; n.formato = H.h.contenido.formato; if ((n.esp || {}).modo === 'sesion') { n.motivo = H.h.contenido.motivo; if (!(n.diagnosticos || []).some(x => x.descripcion)) n.diagnosticos = H.h.contenido.diagnosticos; } ['procs', '_orl', '_psi', 'tipo_hc', 'control_de', 'control_raiz', 'ctrl_prev', 'ctrl', 'mapa_lect'].forEach(k => { if (H.h.contenido[k]) n[k] = H.h.contenido[k]; }); if (H.h.contenido.docs) n.docs = H.h.contenido.docs; if (H.h.contenido.guia) n.guia = H.h.contenido.guia; if (H.h.contenido.proxima) n.proxima = H.h.contenido.proxima; if (H.h.contenido.incap) n.incap = H.h.contenido.incap; { const m = String(n.incapacidad || '').match(/(\d{1,3})\s*(?:\([^)]*\)\s*)?d[ií]as?/i); if (m && Number(m[1]) > 0 && !(n.incap && n.incap.dias)) n.incap = Object.assign({}, n.incap, { dias: m[1], desde: (n.incap && n.incap.desde) || hoyISO(), origen: (n.incap && n.incap.origen) || ORI[0], prorroga: (n.incap && n.incap.prorroga) || 'No' }); } n.antecedentes = Object.assign(vacio().antecedentes, n.antecedentes || {}); n.signos_vitales = Object.assign(vacio().signos_vitales, n.signos_vitales || {});
      ['diagnosticos', 'ordenes', 'formula'].forEach(k => n[k] = (n[k] || []).filter(x => Object.values(x || {}).some(v => v && !/\|/.test(v))));
      H.h.contenido = n; H.enviado = hasta; const pos = window.scrollY, dict = H.dictando; pintarConservando(); window.scrollTo(0, pos); if (dict && !H.rec) dictar();
      guardar();
    } catch (e) { toast('No se pudo organizar con la IA: ' + e.message); if (est) est.textContent = antes; }
    finally { H.ocupado = false; }
  }
  function pintarConservando() { const dict = H.dictando, rec = H.rec; H.rec = null; H.dictando = false; pintar(); if (dict) { H.rec = rec; H.dictando = true; const m = $('hcMic'); m.classList.add('on'); m.textContent = '⏸'; $('hcEst').textContent = '🔴 Escuchando… (la IA ya organizó lo anterior)'; $('hcDictBox').style.display = ''; } }

  /* ───── Guardar borrador ───── */
  function programarGuardar() { clearTimeout(H.revT); H.revT = setTimeout(revision, 350); clearTimeout(H.guardarT); H.guardarT = setTimeout(guardar, 1800); const g = $('hcGuard'); if (g) g.textContent = H.h && H.h.demo ? 'Ejemplo: no se guarda' : 'Guardando…'; }
  /* v134 · un guardado a la vez: evita que el botón y el guardado automático creen dos historias */
  function guardar() { return H.colaG = (H.colaG || Promise.resolve()).then(guardarYa, guardarYa); }
  async function guardarYa() {
    const h = H.h; if (!h || h.estado === 'FIRMADA' || h.demo) return;
    const fila = { contenido: h.contenido, transcripcion: h.transcripcion || '' };
    let r;
    if (h.id) r = await sb.from('historias').update(fila).eq('id', h.id).select().single();
    else r = await sb.from('historias').insert(Object.assign(fila, { cita_codigo: H.cita ? H.cita.codigo : null, documento: H.pac.documento, paciente: H.pac.nombre || '', especialidad: h.especialidad || H.esp || '', profesional_id: YO.id, profesional: YO.nombre, registro_profesional: YO.registro_profesional || null })).select().single();
    const g = $('hcGuard');
    if (r.error) { if (g) g.textContent = '⚠ No se guardó: ' + r.error.message; return false; }
    h.id = r.data.id; ['documento', 'paciente', 'especialidad', 'profesional_id', 'profesional', 'registro_profesional', 'cita_codigo', 'creado'].forEach(k => { if (!h[k] && r.data[k]) h[k] = r.data[k]; }); if (g) g.textContent = '✅ Guardado ' + new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); return true;
  }

  /* Datos del profesional para el pie de los formatos: cédula, registro y si ya tiene firma */
  const PROF = {};
  async function prof(id) { if (!id) return null; if (PROF[id]) return PROF[id]; const r = await sb.rpc('hc_prof', { p_id: id }).then(x => x, () => ({})); return r.data ? PROF[id] = r.data : null; }
  /* ───── Firmar ───── */
  async function firmar() {
    const R = window.HCF.revisar(H.h, H.pac || {}, H.cita); revision();
    if (R.falta.length) { const b = R.falta.length === 1 && /pr[óo]xima cita|nueva cita|con quién/i.test(R.falta[0]) && $('pxCaja') || $('hcRev'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Antes de firmar falta: ' + R.falta.slice(0, 3).join(' · ') + (R.falta.length > 3 ? ' y ' + (R.falta.length - 3) + ' más' : ''), 6000); }
    if (H.h.demo) { toast('Es un ejemplo: no se firma. Así escoge qué mandar a recepción:', 5000); return window.envMandar(Object.assign({ paciente: H.pac.nombre }, H.h)); }
    if (!confirm('¿Revisó toda la historia de ' + (H.pac.nombre || 'este paciente') + '?\n\nAl firmar queda cerrada con su nombre y no se puede modificar (solo agregar notas aclaratorias). ' + (window.ecoEs && window.ecoEs(H.h.especialidad) ? 'El informe queda publicado para que el paciente lo descargue.' : 'Enseguida le manda a recepción solo lo que el paciente necesita.'))) return;
    /* v129: la firma del profesional va estampada; si aún no la ha registrado, se le pide una sola vez */
    if (!H.h.demo && window.firmaVentana && !vista()) { const pr = await prof(YO.id); if (pr && !pr.tiene_firma) { const f = await window.firmaVentana(YO.id, YO.nombre); if (!f && !confirm('Todavía no hay firma guardada. ¿Firmar solo con la firma electrónica (nombre, cédula y código)?')) return; delete PROF[YO.id]; } }
    const ECO = window.ecoEs && window.ecoEs(H.h.especialidad); if (ECO && !(await window.ecoAntesDeFirmar())) return;
    detener(); clearTimeout(H.guardarT); await guardar(); if (!H.h.id) return;
    const { data, error } = await sb.from('historias').update({ estado: 'FIRMADA' }).eq('id', H.h.id).select().single();
    if (error) return toast('No se pudo firmar: ' + error.message);
    H.h = data; toast('✍️ Historia firmada'); pintar(); if (window.proximaAlFirmar) await window.proximaAlFirmar(H.h); if (window.hcCtrl) await window.hcCtrl.alFirmar(H.h); if (ECO) { await window.ecoPublicar(H.h, H.pac, $('ecoPub')); return; } if (window.lboFirmada) await window.lboFirmada(H.h); if (window.envMandar) { if (await window.envMandar(H.h, true)) window.envEstado($('hcEnvE'), H.h.id); } else imprimir('hc', H.h);
  }
  async function notas() { const { data } = await sb.from('historias_notas').select('*').eq('historia_id', H.h.id).order('creado'); const b = $('hcNotas'); if (b) b.innerHTML = (data || []).length ? data.map(n => '<div style="padding:5px 0;border-top:1px solid #eef3f1"><b>' + esc(fh(n.creado)) + '</b> · ' + esc(n.por || '') + '<br>' + esc(n.texto) + '</div>').join('') : '<p class="muted" style="margin:0">Sin notas.</p>'; }
  window.hcRefrescaNotas = () => { if ($('hcNotas')) notas(); };
  async function guardarNota() { const t = $('hcNota').value.trim(); if (!t) return; const { error } = await sb.from('historias_notas').insert({ historia_id: H.h.id, texto: t, por: YO.nombre, por_id: YO.id }); if (error) return toast('No se guardó: ' + error.message); $('hcNota').value = ''; notas(); }

  /* ───── Impresión: historia, fórmula y órdenes ───── */
  async function imprimir(tipo, h, w0) {
    const w = w0 || window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    const pf = h.notas ? {} : h.demo ? h.prof || { cedula: '0000000000' } : await prof(h.profesional_id || (h.id ? null : quien().id)) || {};
    if (h === H.h && !h.documento && H.pac) { h.documento = H.pac.documento; h.paciente = h.paciente || H.pac.nombre; }
    let P = H.pac && H.pac.documento === h.documento ? H.pac : null; if (!P) { const { data } = await sb.from('pacientes').select('*').eq('documento', h.documento).maybeSingle(); P = Object.assign({ nombre: h.paciente, documento: h.documento }, data || {}); P.sexo = { M: 'Femenino', H: 'Masculino', I: 'Indeterminado' }[P.sexo] || P.sexo || ''; P.eapb = P.eps || P.eapb || ''; }
    const c = Object.assign(vacio(), h.contenido || {});
    const e = x => esc(String(x || '')), sec = (t, v) => String(v || '').trim() ? '<h3>' + t + '</h3><p>' + e(v).replace(/\n/g, '<br>') + '</p>' : '';
    const dx = (c.diagnosticos || []).filter(d => d.descripcion);
    let titulo = { hc: window.HCF.de(h.especialidad).noRips ? 'Informe de imagen diagnóstica' : (c.esp || {}).modo === 'proc' ? 'Informe de procedimiento · ' + (h.especialidad || '') : 'Historia clínica · ' + (h.especialidad || 'Consulta'), formula: 'Fórmula médica · ' + (h.especialidad || ''), ordenes: (/^psicolog/i.test(h.especialidad || '') ? 'Órdenes y remisiones · ' : 'Órdenes médicas · ') + (h.especialidad || ''), incapacidad: 'Certificado de incapacidad médica' }[tipo] || (window.hgTitulo || {})[tipo];
    let cuerpo = ''; if (tipo === 'hc' && c.control_de && window.hcCtrl && !h.proceso) titulo = window.hcCtrl.titulo(h, c);
    if (tipo === 'hc' && h.proceso) { /* v255 · todo el proceso seguido, sesión por sesión, cada una con su fecha y quién la firmó */
      const ids = h.proceso.filter(x => !x.mgr).map(x => x.id).filter(Boolean), { data: nts } = ids.length ? await sb.from('historias_notas').select('*').in('historia_id', ids).order('creado') : { data: [] };
      cuerpo = h.proceso.map((x, i) => '<div style="margin-top:' + (i ? 16 : 8) + 'px;padding:5px 10px;border-radius:7px;background:#5b4aa8;color:#fff;font-weight:700;font-size:12px;break-after:avoid">' + (i + 1) + '. ' + (((x.contenido || {}).esp || {}).modo === 'sesion' ? 'Sesión de seguimiento' : 'Valoración') + ' · ' + e(x.mgr ? x.dia : fh(x.firmada_en || x.creado)) + '</div>' + (x.mgr ? x.mgr.map(s => sec(e(s[0]), s[1])).join('') : window.HCF.cuerpoHC(Object.assign({}, x, { contenido: Object.assign(vacio(), x.contenido || {}) }))) + (nts || []).filter(n => n.historia_id === x.id).map(n => '<p><b>Nota aclaratoria ' + e(fh(n.creado)) + ' · ' + e(n.por) + ':</b> ' + e(n.texto).replace(/\n/g, '<br>') + '</p>').join('') + '<p style="font-size:9px;color:#41524f;margin-top:4px">' + (x.mgr ? 'Registrada en el sistema anterior (Manager) por ' : 'Firmada electrónicamente por ') + e(x.profesional) + ' el ' + e(x.mgr ? x.dia : fh(x.firmada_en || x.creado)) + (x.id && !x.mgr ? ' · HC-' + String(x.id).padStart(6, '0') : '') + '</p>').join(''); }
    else if (tipo === 'hc') { cuerpo = c.control_de && window.hcCtrl ? window.hcCtrl.cuerpo(h, c) : window.HCF.cuerpoHC(Object.assign({}, h, { contenido: c }));
      if (h.id && h.estado === 'FIRMADA') { const { data } = h.notas ? { data: h.notas } : await sb.from('historias_notas').select('*').eq('historia_id', h.id).order('creado'); if ((data || []).length) cuerpo += '<section><h3>Notas aclaratorias</h3>' + data.map(n => '<p><b>' + e(fh(n.creado)) + ' · ' + e(n.por) + ':</b> ' + e(n.texto).replace(/\n/g, '<br>') + '</p>').join('') + '</section>'; } }
    if (tipo === 'formula') { /* v382: lo que se compra en otra farmacia va aparte y no pasa a facturación */ const FA = (c.formula || []).filter(f => f && f.medicamento), FN = FA.filter(f => !f.externo), FX = FA.filter(f => f.externo), TB = FL => '<table><tr><th>#</th><th>Medicamento</th><th>Dosis</th><th>Vía</th><th>Frecuencia</th><th>Duración</th><th>Cantidad</th></tr>' + FL.map((f, i) => { const T = window.hcFormulaTxt, n = Number(f.cantidad), le = n && window.hcLetras ? window.hcLetras(n) : '', en = T ? T.entregas(f) : '', po = f.posologia || (T ? T.posologia(f) : ''); return '<tr><td rowspan="2">' + (i + 1) + '</td><td><b>' + e(f.medicamento) + '</b></td><td>' + e(f.dosis) + '</td><td>' + e(f.via) + '</td><td>' + e(f.frecuencia) + '</td><td>' + e(f.duracion) + '</td><td><b>' + e(f.cantidad) + '</b>' + (le ? '<br>(' + le + ')' : '') + '</td></tr><tr><td colspan="6">' + (po ? '<b>Posología:</b> ' + e(po) : '') + (en ? '<br><b>Entrega:</b> ' + en + '.' : '') + (f.contraindicaciones ? '<br><b>Contraindicaciones y advertencias:</b> ' + e(f.contraindicaciones) : '') + '</td></tr>'; }).join('') + '</table>';
      cuerpo = (dx.length ? '<p><b>Diagnóstico:</b> ' + dx.map(d => e((d.cie10 ? d.cie10 + ' ' : '') + d.descripcion)).join('; ') + '</p>' : '') + (FN.length || !FX.length ? TB(FN) : '') + (FX.length ? '<h3 style="margin:14px 0 4px;color:#6a3fb0">🏪 Medicamentos para adquirir en otra farmacia</h3><p style="margin:0 0 6px;font-size:12px">FÓRMULA EXTERNA – comprar fuera de AMI SALUD: en este momento no los tenemos.</p>' + TB(FX) : '') + sec('Recomendaciones', c.recomendaciones); }
    if (tipo === 'ordenes') cuerpo = (dx.length ? '<p><b>Diagnóstico:</b> ' + dx.map(d => e((d.cie10 ? d.cie10 + ' ' : '') + d.descripcion)).join('; ') + '</p>' : '') + '<table><tr><th>#</th><th>Tipo</th><th>Descripción</th></tr>' + (c.ordenes || []).map((o, i) => '<tr><td>' + (i + 1) + '</td><td>' + e(o.tipo) + '</td><td>' + e(o.descripcion) + (/^\d{6}$/.test(o.cups || '') ? ' <span style="color:#41524f">(CUPS ' + o.cups + ')</span>' : '') + '</td></tr>').join('') + '</table>';
    if (tipo === 'incapacidad') { const i = c.incap || {}, p = dx.find(d => d.tipo === 'principal') || dx[0], le = window.hcLetras ? window.hcLetras(Number(i.dias)) : '', fila = (a, b) => '<tr><td style="width:34%"><b>' + a + '</b></td><td>' + e(b) + '</td></tr>';
      cuerpo = '<div style="border:1.5px solid #1c5d93;border-radius:10px;text-align:center;padding:9px;margin:10px 0"><div style="font-size:10px;color:#41524f">Se certifica incapacidad por</div><div style="font-size:21px;font-weight:700">' + e(i.dias) + (Number(i.dias) === 1 ? ' día' : ' días') + (le ? ' <span style="font-size:13px">(' + e(le) + ')</span>' : '') + '</div><div style="font-size:12.5px">Del <b>' + fd(i.desde) + '</b> al <b>' + fd(incHasta(i)) + '</b></div></div><table>' + fila('Diagnóstico principal (CIE-10)', p ? (p.cie10 ? p.cie10 + ' · ' : '') + p.descripcion : '—') + fila('Presunto origen', i.origen) + fila('Prórroga', i.prorroga || 'No') + fila('Modalidad de la atención', 'Consulta externa, presencial') + fila('Lugar y fecha de expedición', 'Anserma, Caldas · ' + fh(h.firmada_en || h.creado || new Date())) + '</table>'; }
    if (window.hgTitulo && window.hgTitulo[tipo]) cuerpo = window.hgCuerpo(tipo, h, c, P, dx);
    const firmada = h.estado === 'FIRMADA';
    const puesta = firmada || tipo === 'consentimiento', firma = h.mgr ? '' : '<div class="fir"' + (puesta && h.firma_img ? ' style="margin-top:2px;margin-bottom:-5px"' : '') + '><div>' + (puesta && /^data:image\/png;base64,/.test(h.firma_img || '') ? '<img alt="Firma" src="' + e(h.firma_img) + '" style="display:block;max-height:118px;max-width:' + (window.firmaAncha && window.firmaAncha(h.firma_img) ? '380px;max-height:88px;margin:0 0 3px 0' : '240px;margin:0 0 -46px 168px') + '">' : '') + '<div class="l"><b>' + e(h.profesional || pf.nombre) + '</b><br>' + e(h.especialidad) + (h.profesional_cedula || pf.cedula ? '<br>C.C. ' + e(Number(h.profesional_cedula || pf.cedula).toLocaleString('es-CO')) : '') + (h.registro_profesional || pf.registro ? '<br>' + (/^psicolog/i.test(h.especialidad || '') ? 'Tarjeta profesional: ' : 'Registro médico: ') + e(h.registro_profesional || pf.registro) : '') + '</div></div>' + (firmada ? '<div style="font-size:9px;text-align:right">Firmado electrónicamente el ' + e(fh(h.firmada_en)) + '<br>Código de verificación: ' + e(String(h.huella || '').slice(0, 16).toUpperCase()) + '</div>' : '') + '</div>';
    const html = window.HCF.pagina({ tipo, titulo, h, P, cita: H.cita, cuerpo, firma, IPS, LOGO, edad: edad(P.fecha_nac), fecha: h.mgr ? h.dia : fh(h.firmada_en || h.creado || new Date()), pie: 'Documento de la historia clínica de ' + IPS.nombre + ' (Resolución 1995 de 1999 y Ley 2015 de 2020). Elaborado con apoyo de dictado por voz e inteligencia artificial; revisado y firmado por el profesional tratante. Información confidencial, sujeta a reserva legal.' });
    w.document.write(html); w.document.close();
  }

  /* Resumen para «Mi día» del médico/especialista */
  window.hcResumen = async function () {
    const esp = await miEspecialidad(), hoy = hoyISO(); let f = hoy;
    if (esp) { const { data } = await sb.from('citas').select('fecha,estado').eq('especialidad', esp).gte('fecha', hoy).order('fecha').limit(100); const fs = (data || []).filter(c => !/CANCEL|REASIGN|PENDIENTE/i.test(c.estado)).map(c => c.fecha); if (fs.length && !fs.includes(hoy)) f = fs[0]; }
    let q = sb.from('citas').select('estado,asistencia,fecha').eq('fecha', f); if (esp) q = q.eq('especialidad', esp);
    const [c, h] = await Promise.all([q, sb.from('historias').select('estado,firmada_en,creado').eq('profesional_id', quien().id)]);
    const C2 = (c.data || []).filter(x => !/CANCEL|REASIGN|PENDIENTE/i.test(x.estado)), Hs = h.data || [];
    return { esp, esHoy: f === hoy, fechaTxt: fTxt(f), citas: C2.length, sala: f === hoy ? C2.filter(x => x.asistencia === 'LLEGÓ' && x.estado !== 'ATENDIDA').length : 0,
      firmadas: Hs.filter(x => x.estado === 'FIRMADA' && String(x.firmada_en || '').slice(0, 10) === hoy).length, borradores: Hs.filter(x => x.estado === 'BORRADOR').length };
  };

  /* «Tus pacientes»: la jornada de hoy o, si hoy no viene, la próxima; + «Mi liquidación» y «Mi próxima agenda» */
  const pes = v => '$' + Math.round(Number(v) || 0).toLocaleString('es-CO');
  const h12 = t => { const x = String(t || ''); if (/m\.?$/i.test(x.trim())) return x; const m = x.match(/(\d{1,2}):(\d{2})/); if (!m) return x; let h = +m[1]; const ap = h >= 12 ? 'p. m.' : 'a. m.'; if (h > 12) h -= 12; if (h === 0) h = 12; return h + ':' + m[2] + ' ' + ap; };
  const minDe = t => { const x = String(t || '').toLowerCase(), m = x.match(/(\d{1,2}):(\d{2})/); if (!m) return 9999; let h = +m[1]; if (/p\.?\s*m/.test(x) && h < 12) h += 12; return h * 60 + (+m[2]); };
  const chEsp = x => { const f = window.HCF.de(x); return '<span class="chip" style="background:' + f.col + '1c;color:' + f.col + ';font-weight:700">' + f.i + ' ' + esc(x) + '</span>'; };
  window.hcMiDia = async function () {
    const E = await misEsps(), esp = E[0], EQ = E.length ? E : ['-'], hoy = hoyISO(), secs = typeof ACI_MAPA !== 'undefined' ? E.map(x => ACI_MAPA[x]).filter(Boolean) : [], sec = secs[0] || '';
    const [cf, jf] = await Promise.all([sb.from('citas').select('fecha,estado').in('especialidad', EQ).gte('fecha', hoy).order('fecha').limit(200), sb.from('esp_jornadas').select('*').in('especialidad', EQ).gte('fecha', hoy).order('fecha')]);
    const fechas = [...new Set((cf.data || []).filter(c => !/CANCEL|REASIGN|PENDIENTE/i.test(c.estado)).map(c => c.fecha).concat((jf.data || []).map(j => j.fecha)))].sort();
    const f = fechas.includes(hoy) || (window.hgEs && window.hgEs(esp)) || /^Psicolog/.test(esp || '') ? hoy : (fechas[0] || hoy), esHoy = f === hoy, J = (jf.data || []).find(j => j.fecha === f);
    const { data } = await sb.from('citas').select('*').eq('fecha', f).in('especialidad', EQ);
    const L = (data || []).filter(c => !/CANCEL|REASIGN|PENDIENTE/i.test(c.estado)).sort((a, b) => minDe(a.hora) - minDe(b.hora));
    const MG = !!(window.hgEs && window.hgEs(esp)), PSI = /^Psicolog/.test(esp || ''), SU = MG || PSI, ECO = /ecograf|radiolog/i.test(esp || ''); /* v183 · médico general y psicólogo tienen sueldo: no llevan liquidación por consulta */
    /* v151 · medicina general: también los que llegaron sin cita y ya pasaron por atención al usuario */
    if ((SU || ECO) && esHoy) { const [{ data: sc }, { data: hh }] = await Promise.all([sb.from('atenciones').select('id,documento,paciente,tipo_usuario,servicios,creado,estado,cita_codigo').eq('fecha', hoy).eq('seccion', ECO ? 'RADIOLOGIA' : 'CONSULTA').is('cita_codigo', null), sb.from('historias').select('id,documento,estado,creado,cita_codigo').eq('profesional_id', quien().id).gte('creado', hoy + 'T00:00:00-05:00')]);
      (sc || []).filter(a => a.estado !== 'ANULADA' && (ECO ? /ECOGRAF|ULTRASON|DOPPLER/i : MG ? /MEDICINA GENERAL|MEDICO GENERAL/i : /PSICOLOG/i).test(JSON.stringify(a.servicios || [])) && !L.some(c => c.documento === a.documento)).forEach(a => L.push({ codigo: 'AT' + a.id, sinCita: 1, documento: a.documento, paciente: a.paciente, tipo_usuario: a.tipo_usuario, especialidad: esp, estado: 'ATENDIDA', asistencia: 'LLEGÓ', hora: new Date(a.creado).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false }), motivo: 'Llegó sin cita', hist: (hh || []).find(h => h.documento === a.documento && !h.cita_codigo) })); L.sort((a, b) => minDe(a.hora) - minDe(b.hora)); }
    const cods = L.filter(c => !c.sinCita).map(c => c.codigo);
    const [at, hs] = cods.length ? await Promise.all([sb.from('atenciones').select('cita_codigo,liq_esp,liq_esp_pendiente,tipo_usuario,estado,servicios').in('cita_codigo', cods), sb.from('historias').select('cita_codigo,estado').in('cita_codigo', cods)]) : [{ data: [] }, { data: [] }];
    H.miDia = {}; L.forEach(c => H.miDia[c.codigo] = c);
    let total = 0, porDef = 0, llegaron = 0, faltaron = 0;
    const filas = L.map(c => {
      const a = (at.data || []).find(x => x.cita_codigo === c.codigo && x.estado !== 'ANULADA'), h = c.sinCita ? c.hist : (hs.data || []).find(x => x.cita_codigo === c.codigo);
      const tipo = String((a && a.tipo_usuario) || c.tipo_usuario || 'Particular'), tc = /TTP/i.test(tipo) ? ['#e8f0ff', '#1c5d93'] : /CONVEN/i.test(tipo) ? ['#f3e8ff', '#6a3fb0'] : ['#e2f5ee', '#0f6f5c'];
      const it = a && Array.isArray(a.liq_esp) ? a.liq_esp : [], vl = it.reduce((x, y) => x + (Number(y.liquida) || 0), 0);
      const falto = !a && /NO ASIST/.test(c.estado || ''); if (falto) faltaron++; let liq; if (falto) liq = '<span class="muted">No vino: no suma</span>'; else if (!a) liq = '<span class="muted">Se calcula al cobrar</span>'; else if (a.liq_esp_pendiente || !it.length) { liq = '<span style="color:#c46200">Por definir</span>'; porDef++; } else { liq = '<b>' + pes(vl) + '</b>'; total += vl; }
      const llego = c.asistencia === 'LLEGÓ' || c.asistencia === 'ASISTIÓ' || c.estado === 'ATENDIDA'; if (llego) llegaron++;
      const est = c.estado === 'ATENDIDA' || a ? '💵 cobrado · listo para atender' : falto ? '✖ no vino' : llego ? '🚪 en sala · falta cobrar en atención al usuario' : esHoy ? '⏳ aún no llega' : '📅 agendado';
      /* v118: la historia solo se habilita cuando atención al usuario ya cobró (o registró) la consulta */
      const pago = c.estado === 'ATENDIDA' || !!a; H.pagado = H.pagado || {}; H.pagado[c.codigo] = pago;
      c.conHist = !!h; const btn = false && !h ? ['🦺 Pasa primero con Lina', 'btn sec'] : h && h.estado === 'FIRMADA' ? ['✍️ Firmada · ver', 'btn sec'] : h ? ['📝 Continuar historia', 'btn'] : pago ? [c.historia_id && window.hcCtrl && window.hcCtrl.aplica(c.especialidad) ? '🔁 Iniciar control (unido a la consulta anterior)' : '📝 Iniciar historia clínica', 'btn'] : ['🔒 Falta pasar por atención al usuario', 'btn sec'];
      return '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-top:1px solid #eef3f1;' + (llego || !esHoy ? '' : 'opacity:.75') + '"><b style="min-width:86px;color:#1d3a33">' + esc(h12(c.hora)) + '</b>' +
        '<div style="flex:1;min-width:210px"><b style="font-size:16px">' + esc(c.paciente || '') + '</b>' + (E.length > 1 ? ' ' + chEsp(c.especialidad) : '') + '<br><span class="muted" style="font-size:12.5px">C.C. ' + esc(c.documento || '') + ' · ' + est + (c.motivo ? ' · ' + esc(String(c.motivo).replace(/^WhatsApp IA · /, '').slice(0, 60)) : '') + '</span>' + (window.queViene && !c.sinCita ? window.queViene(c, a) : '') + '</div>' +
        '<span class="chip" style="background:' + tc[0] + ';color:' + tc[1] + ';font-weight:700">' + esc(/TTP/i.test(tipo) ? 'TTP' : /CONVEN/i.test(tipo) ? 'Convenio' : 'Particular') + '</span>' +
        (SU ? '' : '<div style="min-width:150px;text-align:right"><span class="muted" style="font-size:12px">Tu liquidación</span><br>' + liq + '</div>') +
        (pago && !c.sinCita && true && !(h && h.estado === 'FIRMADA') && c.estado !== 'NO ASISTIÓ' ? '<button class="btn sec" style="border-color:#e0620c;color:#c46200" onclick="window.hcLlamar(\'' + esc(c.codigo) + '\')">📢 Llamar</button>' : '') +
        (falto ? '<button class="btn sec" onclick="window.hcSiVino(\'' + esc(c.codigo) + '\')">↩ Sí vino</button></div>' : (!pago && !h && esHoy && !c.sinCita ? '<button class="btn sec" style="color:#c0392b;border-color:#e3b1ab" onclick="window.hcNoVino(\'' + esc(c.codigo) + '\')">✖ No vino</button>' : '') + '<button class="' + btn[1] + '" onclick="window.hcAbrirCod(\'' + esc(c.codigo) + '\')">' + btn[0] + '</button></div>'); }).join('');
    const titulo = (esHoy ? '🟢 Jornada de hoy' : '📅 Próxima jornada: ' + fTxt(f)) + (J ? ' · de ' + h12(String(J.desde).slice(0, 5)) + ' a ' + h12(String(J.hasta).slice(0, 5)) : '') + ' · ' + L.length + ' paciente' + (L.length === 1 ? '' : 's') + (esHoy ? ' · ' + llegaron + ' ya llegaron' : '') + (faltaron ? ' · ' + faltaron + (faltaron === 1 ? ' no vino' : ' no vinieron') : '');
    setTimeout(actHora, 400);
    const practica = MG || esHoy || !E.length ? '' : '<div class="card" style="grid-column:1/-1;margin:0;border-left:6px solid #e0620c"><h3 style="margin:0 0 4px;color:#c46200;text-transform:none">🎓 Paciente de prueba</h3><p class="muted" style="margin:0 0 8px">Para practicar antes de su jornada: dicte, llene y mire los papeles. No se guarda nada.</p><div style="display:flex;gap:8px;flex-wrap:wrap">' + E.map(x => '<button class="btn" onclick="window.hcPrueba(\'' + esc(x) + '\')">' + window.HCF.de(x).i + ' Practicar historia de ' + esc(x) + '</button>').join('') + '</div></div>';
    const lista = practica + '<div class="card" style="grid-column:1/-1;margin:0"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 4px"><h3 style="margin:0;flex:1;min-width:220px;color:var(--v);text-transform:none">' + esc(titulo) + '</h3><span class="muted" id="hcAct" style="font-size:12.5px"></span><button class="btn" id="hcRefB" type="button" onclick="window.hcRefresca()">🔄 Refrescar</button></div>' + (L.length ? filas +
      '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;border-top:2px solid #cfe7e2;padding:10px 4px 0;margin-top:4px"><span class="muted">' + (esHoy ? 'Cuando atención al usuario marque «Llegó», el paciente se resalta.' : 'Atención al usuario confirma las horas con cada paciente.') + '</span>' + (SU ? '' : '<span><b>Tu liquidación de esta jornada: ' + pes(total) + '</b>' + (porDef ? ' <span style="color:#c46200">(+ ' + porDef + ' por definir)</span>' : '') + '</span>') + '</div>'
      : '<p style="margin:4px 0">' + (SU ? 'Todavía no hay pacientes hoy. Aparecen aquí los agendados y los que atención al usuario registre sin cita.' : 'Todavía no tienes pacientes agendados. Registra abajo tu próxima jornada para que la clínica empiece a agendar.') + '</p>') + '</div>';
    /* v258 · el psicólogo no formula medicamentos: no se le muestran los que vencen */ const VC = window.vencCuadro && !(PSI && E.every(x => /^Psicolog/.test(x))) ? await window.vencCuadro().catch(() => '') : '';
    const CVM = MG && window.cvMiDia ? await window.cvMiDia(f).catch(() => '') : '';
    if (MG && window.hgDia) return CVM + lista + VC + await window.hgDia(quien()).catch(x => '<div class="aviso nar">' + esc(x.message) + '</div>');
    /* Mi liquidación del mes */
    const ini = hoy.slice(0, 8) + '01';
    const { data: AT } = sec && !SU ? await sb.from('atenciones').select('fecha,paciente,tipo_usuario,liq_esp,liq_esp_pendiente,estado').in('seccion', secs).gte('fecha', ini).neq('estado', 'ANULADA').order('fecha') : { data: [] };
    let mes = 0, pend = 0; const porDia = {};
    (AT || []).forEach(a => { const v = (Array.isArray(a.liq_esp) ? a.liq_esp : []).reduce((x, y) => x + (Number(y.liquida) || 0), 0); if (a.liq_esp_pendiente) pend++; mes += v; (porDia[a.fecha] = porDia[a.fecha] || { n: 0, v: 0 }); porDia[a.fecha].n++; porDia[a.fecha].v += v; });
    const mesTxt = new Date(hoy + 'T12:00:00').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    const liqCard = '<div class="card" style="margin:0"><h3 style="margin:0 0 6px;color:var(--v);text-transform:none">💵 Mi liquidación · ' + esc(mesTxt) + '</h3><div style="font-size:30px;font-weight:800;color:#0f6f5c">' + pes(mes) + '</div><div class="muted">' + (AT || []).length + ' paciente' + ((AT || []).length === 1 ? '' : 's') + ' atendido' + ((AT || []).length === 1 ? '' : 's') + (pend ? ' · <span style="color:#c46200">' + pend + ' por definir</span>' : '') + '</div>' +
      (Object.keys(porDia).length ? '<table style="width:100%;margin-top:8px;font-size:13px"><tr><th style="text-align:left">Día</th><th>Pacientes</th><th style="text-align:right">Valor</th></tr>' + Object.keys(porDia).map(d => '<tr><td>' + esc(fTxt(d)) + '</td><td style="text-align:center">' + porDia[d].n + '</td><td style="text-align:right">' + pes(porDia[d].v) + '</td></tr>').join('') + '</table>' : '<p class="muted" style="margin:6px 0 0">Aquí verás lo que se te liquida por cada jornada.</p>') +
      (!E.some(x => /Urolog|Psiquiat|Otorrino|laboral/i.test(x)) ? '' : '<p class="muted" style="font-size:11.5px;margin:6px 0 0">Consulta particular o convenio $120.000 · TTP $75.000 · control particular o convenio $99.200 · TTP $49.600.' + (E.includes('Otorrinolaringología') ? ' Nasolaringoscopia $250.000.' : '') + (E.includes('Medicina laboral') ? ' Examen laboral $30.000.' : '') + '</p>') + '</div>';
    /* Mi próxima agenda */
    const prox = (jf.data || []).filter((j, i, X) => X.findIndex(x => x.fecha === j.fecha) === i);
    const agCard = '<div class="card" style="margin:0"><h3 style="margin:0 0 6px;color:var(--v);text-transform:none">📅 Mi próxima agenda</h3>' +
      (prox.length ? prox.map(j => '<div style="padding:4px 0;border-bottom:1px dashed #cfe7e2"><b style="text-transform:capitalize">' + esc(fTxt(j.fecha)) + '</b> · ' + esc(h12(String(j.desde).slice(0, 5))) + ' a ' + esc(h12(String(j.hasta).slice(0, 5))) + '</div>').join('') : '<p class="muted" style="margin:0">Sin fechas registradas.</p>') +
      '<p style="margin:10px 0 4px;font-weight:700">¿Cuándo vuelves?</p><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px"><div><label style="font-size:12px">Fecha</label><input type="date" id="hcJF" min="' + hoy + '"></div><div><label style="font-size:12px">Desde</label><input type="time" id="hcJD" value="08:00" step="1200"></div><div><label style="font-size:12px">Hasta</label><input type="time" id="hcJH" value="17:00" step="1200"></div></div>' +
      '<button class="btn" style="margin-top:8px;width:100%" onclick="window.hcJornada()">✅ Registrar mi próxima jornada</button><p class="muted" style="font-size:11.5px;margin:6px 0 0">Queda de una vez en la agenda de la clínica (citas cada 20 min), en la página web y le llega el aviso a gerencia para la publicidad.</p></div>';
    return (window.lboMedico ? await window.lboMedico().catch(() => '') : '') + lista + VC + '<div style="grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px">' + (SU ? '' : liqCard) + agCard + '</div>';
  };
  /* v265 · el médico marca quién no vino y refresca su agenda sin salir; además se actualiza sola cada minuto */
  const actHora = () => { const x = $('hcAct'); if (x) x.textContent = 'Actualizada ' + new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); };
  window.hcRefresca = async function (sola) {
    const b = $('hcRefB'); if (!b || !window.czKpisYa || H.refr) return; H.refr = 1; if (!sola) { b.disabled = true; b.textContent = '⏳ Refrescando…'; }
    try { await window.czKpisYa(sola); actHora(); if (!sola) toast('🔄 Agenda al día'); } catch (e) { if (!sola) toast('No se pudo refrescar: ' + e.message, 5000); } finally { H.refr = 0; const n = $('hcRefB'); if (n) { n.disabled = false; n.textContent = '🔄 Refrescar'; } }
  };
  setInterval(() => { const b = $('hcRefB'); if (b && b.offsetParent && !document.hidden) window.hcRefresca(true); }, 60000);
  const marcaCita = async (cod, campos, cambio) => {
    const c = H.miDia && H.miDia[cod]; if (!c) return false; const [{ data: x, error }, { data: a }] = await Promise.all([sb.from('citas').select('*').eq('codigo', cod).maybeSingle(), sb.from('atenciones').select('id,estado').eq('cita_codigo', cod)]);
    if (error || !x) { toast('No se pudo leer la cita. Intente otra vez.'); return false; }
    if (x.estado === 'ATENDIDA' || (a || []).some(y => y.estado !== 'ANULADA')) { toast('Ese paciente ya pasó por caja: sí vino.', 6000); window.hcRefresca(true); return false; }
    return cambiarCita(x, campos, cambio);
  };
  window.hcNoVino = async cod => { const c = H.miDia && H.miDia[cod]; if (!c || !confirm('¿' + c.paciente + ' no vino a la cita?\n\nNo suma en la liquidación. Si llega después, toque «Sí vino».')) return;
    if (await marcaCita(cod, { estado: 'NO ASISTIÓ', asistencia: 'NO ASISTIÓ', gestion_nota: 'No vino (lo marcó el médico)', gestion_por: YO.nombre }, { estado: 'NO ASISTIÓ', asistencia: 'NO ASISTIÓ' })) { toast('✖ Marcado: no vino'); window.hcRefresca(true); } };
  window.hcSiVino = async cod => { if (await marcaCita(cod, { estado: 'AGENDADA', asistencia: null, gestion_nota: null, gestion_por: null }, { estado: 'AGENDADA', asistencia: '' })) { toast('↩ Vuelve a la agenda. Falta que pase por atención al usuario.', 5000); window.hcRefresca(true); } };
  window.hcLlamar = async function (cod) {
    const c = H.miDia && H.miDia[cod]; if (!c) return; const esp = await miEspecialidad(), sec = (typeof ACI_MAPA !== 'undefined' && ACI_MAPA[c.especialidad || esp]) || c.seccion || '';
    const { error } = await sb.rpc('llamar_paciente', { p_cita: cod, p_documento: c.documento || '', p_seccion: sec, p_consultorio: 'Consultorio de ' + (esp || 'especialista') });
    if (error) return toast('No se pudo llamar: ' + error.message, 6000);
    toast('📢 Se avisó en recepción: ' + (c.paciente || '') + ' pase al consultorio.', 5000);
  };
  window.hcJornada = async function () {
    const f = $('hcJF').value, d = $('hcJD').value, h = $('hcJH').value; if (!f) return toast('Escoja la fecha en que vuelve.');
    let error = null; for (const x of await misEsps()) { const r = await sb.rpc('esp_jornada_guardar', { p_fecha: f, p_desde: d, p_hasta: h, p_especialidad: x }); if (r.error) { error = r.error; break; } }
    if (error) return toast('No se pudo registrar: ' + error.message);
    toast('✅ Jornada registrada: ' + fTxt(f) + '. Ya se puede agendar.'); irA('cuadros');
  };
  window.hcAbrirCod = async cod => { const c = H.miDia && H.miDia[cod]; if (!c) return;
    if (false && !c.conHist) return toast('🦺 ' + (c.paciente || 'Este trabajador') + ' pasa primero con Lina. Cuando ella termine los datos le aparece arriba, en «Exámenes laborales», para valorarlo y firmar.', 7000);
    if (c.sinCita) { H.aCuadros = true; return abrir({ documento: c.documento, paciente: c.paciente, especialidad: c.especialidad, hid: c.hist && c.hist.id }); }
    if (!(H.pagado && H.pagado[cod]) && !(typeof YO !== 'undefined' && YO.rol === 'GERENCIA' && !(window.czVista && window.czVista()))) {
      const { data } = await sb.from('historias').select('id').eq('cita_codigo', cod).limit(1);
      if (!(data && data.length)) return toast('🔒 ' + (c.paciente || 'El paciente') + ' todavía no ha pasado por atención al usuario. Cuando le cobren o registren la consulta, se habilita la historia.', 6000); }
    H.aCuadros = true; abrir(c); };
  /* Ejemplo para mostrar el formato (no guarda nada) */
  window.hcDemo = function (esp) {
    esp = esp || 'Urología'; detener(); H.cita = null; H.aCuadros = true; H.esp = esp; H.previas = [];
    H.pac = { documento: '00000000', nombre: 'PACIENTE DE EJEMPLO (NO REAL)', fecha_nac: '1962-05-10', sexo: 'Masculino', celular: '300 000 0000', tipo_doc: 'CC' };
    H.h = { demo: true, antDemo: { examenes: [{ nro: '1', fecha: '2026-10-12', filas: [['*** CUADRO HEMATICO ***', '.', '', 'Min', 'Max'], ['HGB', '16.9', 'g/dL', '11.00 -', '16.50'], ['G. BLANCOS', '6.8', 'x10^3/uL', '4.00 -', '10.00'], ['ANTIGENO PROSTATICO', '3.1', 'ng/mL', '0 -', '4.0']] }], formulas: [{ fecha: '2026-08-03', filas: [['LOSARTAN 50 MG TABLETA', 'Tomar 1 Tabletas cada 12 Horas durante 30 Día (s)', '60.0']] }], ordenes: [{ fecha: '2026-08-03', filas: [['CONSULTA MEDICINA GENERAL', '', 'I10X HIPERTENSION ESENCIAL']] }] }, estado: 'BORRADOR', especialidad: esp, documento: '00000000', paciente: H.pac.nombre, profesional: 'JAIRO ALONSO GIRALDO GALVIS', creado: new Date().toISOString(),
      transcripcion: 'Paciente de 64 años que consulta porque hace 8 meses orina muchas veces en la noche, unas 4 veces, chorro débil y sensación de vaciamiento incompleto…',
      contenido: Object.assign(vacio(), { motivo: 'Dificultad para orinar y levantarse varias veces en la noche a orinar.',
        enfermedad_actual: 'Paciente masculino de 64 años con cuadro de 8 meses de evolución de nicturia (4 episodios por noche), disminución de la fuerza del chorro, goteo terminal y sensación de vaciamiento incompleto. Niega hematuria, disuria y fiebre. IPSS referido: 18 (sintomatología moderada).',
        antecedentes: { personales: 'Hipertensión arterial en tratamiento.', quirurgicos: 'Herniorrafia inguinal derecha (2015).', farmacologicos: 'Losartán 50 mg cada 12 horas.', alergicos: 'Niega.', familiares: 'Padre con cáncer de próstata a los 70 años.', toxicos: 'Exfumador, 10 paquetes/año, suspendió hace 15 años.', otros: '' },
        revision_sistemas: 'Sin otros síntomas por sistemas.', signos_vitales: { ta: '132/84', fc: '76', fr: '16', temp: '36,5', sat: '97', peso: '78', talla: '170', imc: '27,0' },
        examen_fisico: 'Abdomen blando, sin globo vesical. Genitales externos sin alteraciones. Tacto rectal: próstata aumentada de tamaño (grado II, aprox. 40 g), consistencia fibroelástica, superficie lisa, sin nódulos, no dolorosa.',
        paraclinicos: 'PSA total 3,1 ng/mL (hace 2 meses). Parcial de orina normal.', analisis: 'Paciente con síntomas del tracto urinario inferior moderados, compatibles con hiperplasia prostática benigna. Antecedente familiar de primer grado de cáncer de próstata: requiere seguimiento de PSA.',
        diagnosticos: [{ cie10: 'N40X', descripcion: 'Hiperplasia de la próstata', tipo: 'principal', estado: 'confirmado nuevo' }, { cie10: 'I10X', descripcion: 'Hipertensión esencial (primaria)', tipo: 'relacionado', estado: 'confirmado repetido' }],
        plan: 'Inicia alfa bloqueador. Ecografía de vías urinarias con medición de residuo posmiccional. Control con resultados.',
        ordenes: [{ tipo: 'imagen', descripcion: 'Ecografía de vías urinarias con residuo posmiccional' }, { tipo: 'laboratorio', descripcion: 'Antígeno prostático específico (PSA) total y libre' }],
        formula: [{ medicamento: 'Tamsulosina 0,4 mg cápsula', dosis: '1 cápsula', via: 'Oral', frecuencia: 'Cada noche', duracion: '3 meses', cantidad: '90', posologia: 'Tomar 1 cápsula por vía oral, cada noche, durante 3 meses.', contraindicaciones: 'No tomar si es alérgico a la tamsulosina o si se ha desmayado al ponerse de pie. Puede bajar la presión: levántese despacio. Avise si le van a operar de cataratas. Consulte si presenta mareo fuerte, desmayo o erección dolorosa de más de 4 horas.' }],
        recomendaciones: 'Disminuir líquidos 2 horas antes de dormir. Evitar café y alcohol en la noche. Levantarse despacio (la tamsulosina puede bajar la presión).', incapacidad: '2 días, del 15/12/2026 al 16/12/2026 · Enfermedad general', incap: { dias: '2', desde: '2026-12-15', origen: 'Enfermedad general', prorroga: 'No' }, control: 'En 1 mes con resultados.', alertas: [] }) };
    window.HCF.iniciar(H.h.contenido, esp, false); if (window.hcEjemplo) window.hcEjemplo(esp, H.h, H.pac);
    H.h.profesional = 'PROFESIONAL DE EJEMPLO'; H.h.prof = { cedula: '1000000' }; pintar();
    const al = $('hcAlertas'); if (al) { al.innerHTML = '<div class="card" style="border-left:6px solid #e0620c"><b style="color:#c46200">EJEMPLO DE FORMATO — paciente inventado, no se guarda nada.</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-dimp="hc">🖨 Ver historia impresa</button>' + (sinMed(esp) ? '' : '<button class="btn sec" data-dimp="formula">💊 Ver fórmula</button>') + '<button class="btn sec" data-dimp="ordenes">🧾 Ver órdenes</button>' + (sinMed(esp) ? '' : '<button class="btn sec" data-dimp="incapacidad">📄 Ver incapacidad</button>') + '<button class="btn" id="hcDEnv" style="background:#e0620c">📨 Enviar a recepción para imprimir</button></div></div>'; $('hcDEnv').onclick = () => window.envMandar(Object.assign({ paciente: H.pac.nombre }, H.h));
      al.querySelectorAll('[data-dimp]').forEach(b => b.onclick = () => imprimir(b.dataset.dimp, H.h)); }
  };
  /* v171 · paciente de prueba en blanco, para que el profesional practique: dicta, llena y mira los papeles. No se guarda ni se firma nada */
  window.hcPrueba = function (esp) {
    window.hcDemo(esp); Object.assign(H.pac, { nombre: 'PACIENTE DE PRUEBA (NO REAL)', fecha_nac: '1986-04-12', sexo: 'Masculino', ocupacion: 'Operario', acomp_nombre: '', sin_acompanante: true });
    Object.assign(H.h, { contenido: vacio(), transcripcion: '', paciente: H.pac.nombre, antDemo: { examenes: [], formulas: [], ordenes: [] } }); H.h.contenido.esp = {}; H.h.contenido.rips = {}; H.enviado = 0; H.iaDe = null; H.iaEsp = {}; if (quien().nombre) H.h.profesional = quien().nombre;
    window.HCF.iniciar(H.h.contenido, esp, false); if (window.orlNueva) window.orlNueva(H.h, esp); pintar(); const al = $('hcAlertas'); if (al) al.innerHTML = '<div class="card" style="border-left:6px solid #e0620c"><b style="color:#c46200">🎓 Paciente de prueba: practique tranquilo, aquí no se guarda ni se firma nada.</b></div>';
  };
  window.hcImprimirActual = t => imprimir(t || 'hc', H.h);
  /* Puente para el asistente y las calculadoras (mod_hc_ia.js) */
  window.hcGuardarYa = () => guardar();
  window.hcCtx = () => ({ h: H.h, esp: H.esp, pac: H.pac, previas: H.previas || (H.previas = []), edad: edad(H.pac && H.pac.fecha_nac) });
  window.hcAgregar = function (tipo, val) {
    if (!H.h || H.h.estado === 'FIRMADA') return; const c = H.h.contenido; if (tipo === 'formula' && sinMed(H.h)) return toast('En ' + H.h.especialidad + ' no se formulan medicamentos. Si lo necesita, haga una remisión.', 6000);
    if (Array.isArray(val) && Array.isArray(c[tipo])) { c[tipo] = c[tipo].filter(x => Object.values(x || {}).some(Boolean)); c[tipo].push(...val); }
    else if (tipo === 'formula') c.formula.push(Object.assign({ medicamento: '', dosis: '', via: '', frecuencia: '', duracion: '', cantidad: '' }, val));
    else if (tipo === 'ordenes') c.ordenes.push(Object.assign({ tipo: 'laboratorio', descripcion: '' }, val));
    else if (tipo === 'diagnosticos') c.diagnosticos.push(Object.assign({ cie10: '', descripcion: '', tipo: c.diagnosticos.length ? 'relacionado' : 'principal', estado: 'impresion' }, val));
    else c[tipo] = (String(c[tipo] || '').trim() ? String(c[tipo]).trim() + '\n' : '') + val;
    window.hcRepintar('✅ Agregado a la historia');
  };
  window.hcRepintar = function (txt) {
    const pos = window.scrollY, tab = (document.querySelector('.hcTab.on') || {}).dataset; const chat = window.hcChatEstado && window.hcChatEstado();
    pintarConservando(); window.scrollTo(0, pos); if (tab && tab.tab) { const b = document.querySelector('[data-tab="' + tab.tab + '"]'); if (b) b.click(); } if (chat && window.hcChatRestaurar) window.hcChatRestaurar(chat);
    programarGuardar(); toast(txt);
  };
  /* v132 · recepción imprime solo lo que el profesional le mandó */
  window.hcImprimirEnvio = async (id, tipo) => { const w = window.open('', '_blank'); if (!w) { toast('Permita las ventanas emergentes para imprimir.'); return false; }
    const { data, error } = await sb.rpc('hc_envio_abrir', { p_id: id, p_tipo: tipo }).then(x => x, e => ({ error: e })); if (error || !data) { w.close(); toast('No se pudo abrir: ' + (error ? error.message : 'sin datos'), 7000); return false; } await imprimir(tipo, data, w); return true; };
  window.hcImprimirEnvioH = (h, w) => imprimir('aptitud', h, w); /* v220 · certificado laboral firmado */
  window.hcImprimirDe = (h, t) => imprimir(t || 'hc', h);
  window.hcImprimirEn = (h, t, w) => imprimir(t || 'hc', h, w); /* v287 · estética: arma la hoja en otra ventana */
  window.hcVerHistoria = async (h, deCuadros) => { H.aCuadros = !!deCuadros; H.volver = deCuadros ? null : window.hcModulo; await abrir({ documento: h.documento, paciente: h.paciente, especialidad: h.especialidad, codigo: h.cita_codigo || '', hid: h.id }); if (H.h.id !== h.id) { H.h = h; H.h.contenido = Object.assign(vacio(), h.contenido || {}); pintar(); } };
  window.hcVista = lista;
  window.hcAbrir = abrir;
})();
