/* AMI SALUD 360 Nube · INDUCCIÓN, REINDUCCIÓN Y PLAN DE CAPACITACIÓN (v318 · 24 dic 2026)
   Res. 3100/2019 (talento humano: inducción, reinducción y educación continua), Decreto 1072/2015 (capacitación SST),
   Programa de seguridad del paciente (capacitación y socialización de lecciones aprendidas).
   - Plan anual de capacitación con programación por mes, asistencia, evaluación y certificados por persona.
   - Inducción de ingreso con lista de chequeo (cap_induccion_items) y reinducción anual.
   REUTILIZA: th_personas (Talento humano persona por persona) como lista del personal y lee sgsst_personas
   (inducción y reinducción SST del módulo SG-SST): no las duplica, enlaza al SG-SST para registrarlas.
   (mod_capacitacion.js es el «modo capacitación» de solo mirar y mod_cursos.js los cursos de cada módulo; no se tocan.)
   Tablas nuevas: cap_plan, cap_asistencia, cap_induccion, cap_induccion_items. Requiere mod_calbase.js. */
(function () {
  const C = window.CB; if (!C) return;
  const { E, T, hoy, fch, dias, COL, MESES } = C;
  const ID = 'capPage', ROLES = ['GERENCIA', 'CALIDAD', 'SST'];
  const EJES = [['SEGURIDAD DEL PACIENTE', 'Seguridad del paciente'], ['HUMANIZACIÓN', 'Humanización y atención al usuario'], ['CLÍNICO', 'Clínico y guías de atención'], ['SST', 'Seguridad y salud en el trabajo'], ['AMBIENTAL', 'Ambiental y residuos'], ['CALIDAD', 'Calidad, PAMEC y habilitación'], ['ADMINISTRATIVO', 'Administrativo y sistemas'], ['OTRO', 'Otro']];
  const SUGERIDOS = [
    ['Seguridad del paciente: política, reporte de eventos y lecciones aprendidas', 'SEGURIDAD DEL PACIENTE', 'Todo el personal', 2, 'Política de seguridad del paciente (MinSalud) · Res. 3100/2019'],
    ['Paquetes instruccionales: identificación correcta, higiene de manos, caídas y medicamentos', 'SEGURIDAD DEL PACIENTE', 'Personal asistencial', 2, 'Guía técnica de buenas prácticas de seguridad del paciente'],
    ['Humanización, derechos y deberes de los pacientes y manejo de PQRS', 'HUMANIZACIÓN', 'Todo el personal', 2, 'Res. 3100/2019 · Ley 1751/2015 · Ley 1755/2015'],
    ['Historia clínica, registros y consentimiento informado', 'CLÍNICO', 'Personal asistencial', 2, 'Res. 1995/1999 · Res. 3100/2019'],
    ['Bioseguridad, riesgo biológico y manejo de residuos (PGIRASA)', 'AMBIENTAL', 'Todo el personal', 2, 'Res. 591/2024 · Decreto 780/2016'],
    ['Plan de emergencias, primeros auxilios y uso de extintores', 'SST', 'Todo el personal', 2, 'Decreto 1072/2015 art. 2.2.4.6.25'],
    ['Prevención del acoso laboral y sexual, y salud mental', 'SST', 'Todo el personal', 1, 'Res. 3461/2025 · Ley 2365/2024 · Decreto 728/2025'],
    ['Protección de datos personales y confidencialidad', 'ADMINISTRATIVO', 'Todo el personal', 1, 'Ley 1581/2012 · Decreto 1377/2013'],
    ['Farmacovigilancia, tecnovigilancia y reactivovigilancia', 'CLÍNICO', 'Droguería, laboratorio y asistencial', 1, 'Res. 1403/2007 · Res. 4816/2008 · Decreto 3770/2004'],
    ['Toma, rotulado y transporte de muestras; resultados críticos', 'SEGURIDAD DEL PACIENTE', 'Laboratorio', 2, 'Res. 3100/2019 (laboratorio clínico)'],
    ['Soporte vital básico (si aplica al servicio)', 'CLÍNICO', 'Personal asistencial', 8, 'Res. 3100/2019, talento humano'],
    ['Atención integral a víctimas de violencia sexual (si aplica al servicio)', 'CLÍNICO', 'Médicos y enfermería', 4, 'Res. 459/2012'],
    ['PAMEC, indicadores y mejoramiento continuo', 'CALIDAD', 'Líderes de proceso', 1, 'Decreto 780/2016 · Res. 256/2016'],
    ['Uso del AMI SALUD 360 (módulos de cada cargo)', 'ADMINISTRATIVO', 'Todo el personal', 1, 'Procedimiento interno']];
  const D = {}; let ANIO = Number(hoy().slice(0, 4)) + (hoy().slice(5, 7) === '12' ? 1 : 0);
  async function cargar(keys) {
    const L = {
      per: async () => D.per = await C.tabla('th_personas', 'orden,nombre', q => q.eq('activo', true)).catch(() => []),
      sg: async () => D.sg = await C.tabla('sgsst_personas').catch(() => []),
      plan: async () => D.plan = await C.tabla('cap_plan', 'anio,mes,fecha,id'),
      asi: async () => D.asi = await C.tabla('cap_asistencia'),
      ind: async () => D.ind = await C.tabla('cap_induccion', 'inicio desc'),
      it: async () => D.it = await C.tabla('cap_induccion_items', 'orden', q => q.eq('activo', true))
    };
    await Promise.all(keys.map(k => L[k]()));
  }
  const nom = id => ((D.per || []).find(p => p.id === id) || {}).nombre || 'Persona #' + id;
  const sgDe = id => (D.sg || []).find(x => x.persona_id === id) || {};
  function estInd(p) {
    const L = (D.ind || []).filter(x => x.persona_id === p.id), ing = L.find(x => x.tipo === 'INDUCCION'), re = L.filter(x => x.tipo === 'REINDUCCION' && x.terminada).sort((a, b) => String(b.terminada).localeCompare(String(a.terminada)))[0];
    const ult = [ing && ing.terminada, re && re.terminada].filter(Boolean).sort().pop();
    const n = ing ? Object.keys(ing.items || {}).filter(k => (ing.items || {})[k]).length : 0, tot = (D.it || []).length;
    return { ing, re, ult, n, tot, reVence: ult ? C.sumaMeses(ult, 12) : null };
  }
  const atras = () => V.inicio();
  window.capEntrar = async function (v) {
    if (!C.puede(ROLES)) return T('La capacitación e inducción la manejan gerencia, calidad y SST.');
    C.pagina(ID, '🎓 Inducción y capacitación', '<p class="muted">Cargando…</p>');
    try { await (V[v] || V.inicio)(); } catch (e) { C.pagina(ID, '🎓 Inducción y capacitación', '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div>'); }
  };
  const V = {};
  V.inicio = async function () {
    await cargar(['per', 'sg', 'plan', 'asi', 'ind', 'it']);
    const P = (D.plan || []).filter(x => x.anio === ANIO && x.estado !== 'CANCELADA'), ej = P.filter(x => x.estado === 'EJECUTADA'), pc = P.length ? Math.round(100 * ej.length / P.length) : 0;
    const horas = ej.reduce((s, x) => s + Number(x.horas || 0), 0), ids = new Set((D.asi || []).filter(a => a.asistio && ej.some(x => x.id === a.plan_id)).map(a => a.persona_id));
    const pers = D.per || [], sinInd = pers.filter(p => !(estInd(p).ing || {}).terminada), reV = pers.filter(p => { const s = estInd(p); return s.ult && dias(s.reVence) < 0; });
    const atr = P.filter(x => x.estado === 'PROGRAMADA' && ((x.fecha && dias(x.fecha) < 0) || (!x.fecha && x.mes && (ANIO < Number(hoy().slice(0, 4)) || (ANIO === Number(hoy().slice(0, 4)) && x.mes < Number(hoy().slice(5, 7)))))));
    const A = [];
    sinInd.forEach(p => A.push(['amar', p.nombre + ': inducción de ingreso ' + (estInd(p).ing ? 'sin terminar (' + estInd(p).n + '/' + estInd(p).tot + ')' : 'sin registrar'), 'p:' + p.id]));
    reV.forEach(p => A.push(['rojo', p.nombre + ': reinducción vencida (la última fue el ' + fch(estInd(p).ult) + ')', 'p:' + p.id]));
    atr.forEach(x => A.push(['rojo', 'Capacitación atrasada: ' + x.tema + (x.fecha ? ' (' + fch(x.fecha) + ')' : ' (' + MESES[x.mes - 1] + ')'), 'a:' + x.id]));
    if (!P.length) A.push(['azul', 'Todavía no hay plan de capacitación ' + ANIO + '. Use «Plan anual» → «Agregar temas sugeridos».', 'plan']);
    const SEC = [['plan', '🗓️', 'Plan anual ' + ANIO, 'Programación por mes, asistencia y evaluación', P.length + ' actividades · ' + ej.length + ' hechas'], ['induccion', '🧭', 'Inducción y reinducción', 'Lista de chequeo de ingreso y repaso anual', sinInd.length + ' sin inducción · ' + reV.length + ' reinducción vencida'], ['personas', '👩‍⚕️', 'Por persona', 'Historial, horas y certificados', pers.length + ' personas activas']];
    const p = C.pagina(ID, '🎓 Inducción, reinducción y capacitación', '<div class="cb-hero mo"><div class="cb-ring" style="--p:' + pc + '%"><div><span><b>' + pc + '%</b><small>plan ' + ANIO + '</small></span></div></div><div><h2>Educación continua del personal</h2><p>Plan ' + ANIO + ': ' + ej.length + ' de ' + P.length + ' actividades hechas · ' + horas + ' horas · ' + ids.size + ' de ' + pers.length + ' personas capacitadas.</p><p style="font-size:12.5px">La lista del personal sale de Talento humano. La inducción SST se registra en el SG-SST y aquí se ve.</p></div></div>' +
      '<div class="cb-f"><span>Año del plan:</span>' + [ANIO - 1, ANIO, ANIO + 1].filter((y, i, a) => a.indexOf(y) === i).map(y => '<button type="button" data-an="' + y + '"' + (y === ANIO ? ' class="on"' : '') + '>' + y + '</button>').join('') + '</div>' +
      '<div class="cb-tiles">' + SEC.map(x => '<button type="button" class="cb-tile" data-v="' + x[0] + '"><span class="i">' + x[1] + '</span><b>' + x[2] + '</b><small>' + x[3] + '</small><span class="n">' + E(x[4]) + '</span></button>').join('') + '</div>' +
      '<h3 style="margin:14px 0 4px">🔔 Pendientes (' + A.length + ')</h3>' + (A.length ? A.slice(0, 40).map(a => '<div class="cb-al ' + a[0] + '" data-al="' + a[2] + '">' + (a[0] === 'rojo' ? '⛔' : a[0] === 'azul' ? 'ℹ️' : '⚠️') + ' <span>' + E(a[1]) + '</span></div>').join('') : '<div class="cb-al verde">✔ Todo al día.</div>'));
    p.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { ANIO = +b.dataset.an; V.inicio(); });
    p.querySelectorAll('[data-v]').forEach(b => b.onclick = () => V[b.dataset.v]());
    p.querySelectorAll('[data-al]').forEach(b => b.onclick = () => { const k = b.dataset.al; if (k === 'plan') V.plan(); else if (k.indexOf('p:') === 0) V.persona(+k.slice(2)); else V.actividad(+k.slice(2)); });
  };

  /* ===== plan anual ===== */
  V.plan = async function () {
    await cargar(['plan', 'asi', 'per']);
    const P = (D.plan || []).filter(x => x.anio === ANIO);
    let html = '<div class="cb-f"><span>Año:</span>' + [ANIO - 1, ANIO, ANIO + 1].map(y => '<button type="button" data-an="' + y + '"' + (y === ANIO ? ' class="on"' : '') + '>' + y + '</button>').join('') + '</div>';
    for (let m = 1; m <= 12; m++) { const L = P.filter(x => x.mes === m); html += '<h3 style="margin:12px 0 4px">' + MESES[m - 1] + ' <small class="muted">(' + L.length + ')</small></h3>' + (L.map(fila).join('') || '<p class="muted" style="margin:2px 0;font-size:13px">Nada programado.</p>'); }
    const sinMes = P.filter(x => !x.mes); if (sinMes.length) html += '<h3 style="margin:12px 0 4px">Sin mes</h3>' + sinMes.map(fila).join('');
    const p = C.pagina(ID, '🗓️ Plan de capacitación ' + ANIO, html, '<button type="button" class="btn peq" data-na>+ Actividad</button><button type="button" class="btn sec peq" data-sug>✨ Agregar temas sugeridos</button><button type="button" class="btn sec peq" data-pdf>📄 PDF</button>', atras);
    p.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { ANIO = +b.dataset.an; V.plan(); });
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => V.actividad(+b.dataset.a));
    p.querySelector('[data-na]').onclick = () => editar({ anio: ANIO });
    p.querySelector('[data-sug]').onclick = sugeridos;
    p.querySelector('[data-pdf]').onclick = () => pdfPlan(P);
  };
  function fila(x) { const a = (D.asi || []).filter(z => z.plan_id === x.id && z.asistio).length, c = x.estado === 'EJECUTADA' ? COL.verde : x.estado === 'CANCELADA' ? COL.gris : (x.fecha && dias(x.fecha) < 0) ? COL.rojo : COL.amar;
    return '<div class="cb-r" style="--c:' + c + '" data-a="' + x.id + '"><span class="cb-pill">' + E(x.estado) + (a ? ' · ' + a + ' asist.' : '') + '</span><b>' + E(x.tema) + '</b><small>' + E(x.tipo || '') + ' · ' + E(x.eje || '') + ' · ' + E(x.dirigido || '') + (x.fecha ? ' · ' + fch(x.fecha) : '') + (x.horas ? ' · ' + x.horas + ' h' : '') + (x.responsable ? ' · ' + E(x.responsable) : '') + '</small></div>'; }
  function editar(x, luego) {
    x = x || {};
    C.ficha(x.id ? 'Actividad de capacitación' : 'Nueva actividad de capacitación', [
      { k: 'tema', l: '¿Qué tema?', t: 'texto', req: true },
      { k: 'tipo', l: 'Tipo', t: 'op', def: 'CAPACITACIÓN', o: [['CAPACITACIÓN', 'Capacitación'], ['ENTRENAMIENTO', 'Entrenamiento en el puesto'], ['SOCIALIZACIÓN', 'Socialización (lecciones aprendidas, protocolos)'], ['REINDUCCIÓN', 'Reinducción grupal'], ['CURSO EXTERNO', 'Curso o certificación externa']] },
      { k: 'eje', l: 'Eje', t: 'op', o: EJES },
      { k: 'objetivo', l: 'Objetivo (opcional)', t: 'area' },
      { k: 'dirigido', l: '¿Para quién?', t: 'texto', def: 'Todo el personal' },
      { k: 'mes', l: 'Mes programado', t: 'op', req: true, o: MESES.map((m, i) => [i + 1, m]) },
      { k: 'fecha', l: 'Fecha exacta (si ya se sabe)', t: 'fecha' },
      { k: 'horas', l: 'Duración (horas)', t: 'num' },
      { k: 'modalidad', l: 'Modalidad', t: 'op', def: 'PRESENCIAL', o: [['PRESENCIAL', 'Presencial'], ['VIRTUAL', 'Virtual'], ['MIXTA', 'Mixta']] },
      { k: 'responsable', l: 'Responsable de organizarla', t: 'texto' },
      { k: 'capacitador', l: 'Capacitador (persona o entidad, ej.: ARL)', t: 'texto' },
      { k: 'evaluacion', l: '¿Lleva evaluación?', t: 'si', def: true },
      { k: 'estado', l: 'Estado', t: 'op', def: 'PROGRAMADA', o: [['PROGRAMADA', 'Programada'], ['EJECUTADA', 'Ejecutada'], ['REPROGRAMADA', 'Reprogramada'], ['CANCELADA', 'Cancelada']] },
      { k: 'nota', l: 'Nota', t: 'area' }
    ], x, async v => { v.anio = v.anio || ANIO; const r = await C.guardar('cap_plan', v); await cargar(['plan']); (luego || (() => V.actividad(r.id)))(); },
    { pie: v => C.archivoPie('CAP/SOPORTES', 'soporte_ruta', v.soporte_ruta), borrar: x.id ? async () => { await C.borrar('cap_plan', x.id); V.plan(); } : null });
  }
  function sugeridos() {
    const ya = (D.plan || []).filter(x => x.anio === ANIO).map(x => x.tema);
    const o = SUGERIDOS.filter(s => ya.indexOf(s[0]) < 0);
    if (!o.length) return T('Ya están todos los temas sugeridos en el plan ' + ANIO + '.');
    C.ficha('Temas sugeridos para el plan ' + ANIO, [{ k: 'sel', l: 'Marque los que quiere agregar', t: 'multi', req: true, o: o.map(s => [s[0], s[0], s[2] + ' · ' + s[3] + ' h · ' + s[4]]), def: o.map(s => s[0]), ay: 'Quedan «programadas» sin fecha: después les pone el mes, el responsable y quién capacita. No se marca nada como hecho.' }], {}, async v => {
      let m = 2; for (const t of v.sel) { const s = SUGERIDOS.find(z => z[0] === t); await C.guardar('cap_plan', { anio: ANIO, tema: s[0], eje: s[1], dirigido: s[2], horas: s[3], nota: 'Norma: ' + s[4], tipo: 'CAPACITACIÓN', estado: 'PROGRAMADA', mes: m, evaluacion: true }); m = m >= 11 ? 2 : m + 1; }
      T('✓ Agregados ' + v.sel.length + ' temas. Revise los meses.'); V.plan(); return false;
    });
  }
  V.actividad = async function (id) {
    await cargar(['plan', 'asi', 'per']);
    const x = (D.plan || []).find(z => z.id === id); if (!x) return V.plan();
    const A = (D.asi || []).filter(a => a.plan_id === id), asis = A.filter(a => a.asistio);
    const html = '<div class="cb-card"><b style="font-size:17px">' + E(x.tema) + '</b><div class="cb-ficha" style="margin-top:8px"><div><small>Tipo / eje</small>' + E(x.tipo || '') + ' · ' + E(x.eje || '') + '</div><div><small>Para</small>' + E(x.dirigido || '—') + '</div><div><small>Programada</small>' + (x.mes ? MESES[x.mes - 1] + ' ' + x.anio : '—') + (x.fecha ? ' · ' + fch(x.fecha) : '') + '</div><div><small>Duración</small>' + (x.horas ? x.horas + ' h' : '—') + '</div><div><small>Capacitador</small>' + E(x.capacitador || '—') + '</div><div><small>Estado</small>' + E(x.estado) + '</div></div>' + (x.objetivo ? '<p style="font-size:13px">🎯 ' + E(x.objetivo) + '</p>' : '') + (x.nota ? '<p style="font-size:13px">📝 ' + E(x.nota) + '</p>' : '') +
      '<div class="cb-row" style="margin-top:8px"><button type="button" class="btn peq" data-ed>✏️ Editar</button><button type="button" class="btn peq" data-as style="background:#6a4bb3">👥 Tomar asistencia</button>' + (x.estado !== 'EJECUTADA' ? '<button type="button" class="btn sec peq" data-ok>✔ Marcar ejecutada</button>' : '') + C.btnArch(x.soporte_ruta, 'Soporte (lista firmada, fotos)') + '</div></div>' +
      '<h3 style="margin:12px 0 4px">Asistencia (' + asis.length + ')</h3>' + (A.length ? A.map(a => '<div class="cb-r" style="--c:' + (a.asistio ? (a.aprobo === false ? COL.amar : COL.verde) : COL.gris) + '"><span class="cb-pill">' + (a.asistio ? 'Asistió' : 'No asistió') + (a.nota != null ? ' · nota ' + a.nota : '') + (a.aprobo === false ? ' · no aprobó' : '') + '</span><b>' + E(nom(a.persona_id)) + '</b>' + (a.asistio ? '<button type="button" class="cb-mini" data-cert="' + a.persona_id + '">🎓 Certificado</button>' : '') + '</div>').join('') : '<p class="muted">Sin asistencia registrada.</p>');
    const p = C.pagina(ID, '🎓 Actividad', html, '', () => V.plan());
    p.querySelector('[data-ed]').onclick = () => editar(x, () => V.actividad(id));
    if (p.querySelector('[data-ok]')) p.querySelector('[data-ok]').onclick = async () => { await C.guardar('cap_plan', { id, estado: 'EJECUTADA', fecha: x.fecha || hoy() }); V.actividad(id); };
    p.querySelector('[data-as]').onclick = () => asistencia(x);
    p.querySelectorAll('[data-cert]').forEach(b => b.onclick = () => certificado(x, +b.dataset.cert));
  };
  function asistencia(x) {
    const A = {}; (D.asi || []).filter(a => a.plan_id === x.id).forEach(a => A[a.persona_id] = Object.assign({}, a));
    const d = document.createElement('div'); d.className = 'cb-dlg'; document.body.appendChild(d); const cerrar = () => d.remove(); d.onclick = e => { if (e.target === d) cerrar(); };
    const pintar = () => { d.innerHTML = '<div class="cb-box"><div class="cb-paso"><h3 style="margin:0">👥 Asistencia · ' + E(x.tema) + '</h3><p class="ay">Toque «Asistió» a cada persona. ' + (x.evaluacion ? 'Si hubo evaluación, escriba la nota (0 a 5); 3 o más aprueba.' : '') + '</p>' +
      (D.per || []).map(p => { const a = A[p.id] || {}; return '<div class="cb-chk"><span class="t">' + E(p.nombre) + '<br><small class="muted">' + E(p.cargo || '') + '</small></span><span class="b"><button type="button" data-p="' + p.id + '" data-e="1" class="' + (a.asistio === true ? 'si' : '') + '">✓ Asistió</button><button type="button" data-p="' + p.id + '" data-e="0" class="' + (a.asistio === false ? 'no' : '') + '">✗ No</button>' + (x.evaluacion ? '<input data-n="' + p.id + '" type="number" min="0" max="5" step="0.1" placeholder="Nota" value="' + (a.nota == null ? '' : a.nota) + '" style="width:80px;padding:7px;border:1.5px solid #cfdcd8;border-radius:10px">' : '') + '</span></div>'; }).join('') +
      '<div class="cb-nav"><button type="button" class="btn sec" data-x>Cancelar</button><button type="button" class="btn" data-g>✔ Guardar asistencia</button></div></div></div>';
      d.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { leer(); const id = +b.dataset.p; A[id] = Object.assign(A[id] || {}, { asistio: b.dataset.e === '1' }); pintar(); });
      d.querySelector('[data-x]').onclick = cerrar;
      d.querySelector('[data-g]').onclick = async () => { leer(); try { for (const k of Object.keys(A)) { const a = A[k]; if (a.asistio == null) continue; const o = { plan_id: x.id, persona_id: +k, asistio: a.asistio, nota: a.nota == null || a.nota === '' ? null : Number(a.nota), por: C.quien() }; o.aprobo = o.nota == null ? null : o.nota >= 3; const r = await sb.from('cap_asistencia').upsert(o, { onConflict: 'plan_id,persona_id' }); if (r.error) throw new Error(r.error.message); }
        if (Object.values(A).some(a => a.asistio) && x.estado !== 'EJECUTADA' && confirm('¿Marcar la actividad como ejecutada?')) await C.guardar('cap_plan', { id: x.id, estado: 'EJECUTADA', fecha: x.fecha || hoy() });
        cerrar(); T('✓ Asistencia guardada'); V.actividad(x.id); } catch (e) { T('No se guardó: ' + e.message, 6000); } };
    };
    const leer = () => d.querySelectorAll('[data-n]').forEach(i => { const id = +i.dataset.n; A[id] = Object.assign(A[id] || {}, { nota: i.value === '' ? null : Number(i.value) }); });
    pintar();
  }
  async function certificado(x, pid) {
    const P = await C.pdf('Certificado de asistencia', x.anio + ' · ' + (x.eje || ''));
    P.y = 70; P.d.setFont('helvetica', 'normal').setFontSize(12).setTextColor(40); P.d.text('AMI SALUD I.P.S. S.A.S. certifica que', 108, P.y, { align: 'center' }); P.y += 14;
    P.d.setFont('helvetica', 'bold').setFontSize(20).setTextColor(15, 111, 92); P.d.text(nom(pid), 108, P.y, { align: 'center' }); P.y += 14;
    P.d.setFont('helvetica', 'normal').setFontSize(12).setTextColor(40); P.d.text('asistió y participó en la actividad de ' + String(x.tipo || 'capacitación').toLowerCase(), 108, P.y, { align: 'center' }); P.y += 10;
    P.d.setFont('helvetica', 'bold').setFontSize(14); P.d.splitTextToSize('«' + x.tema + '»', 170).forEach(l => { P.d.text(l, 108, P.y, { align: 'center' }); P.y += 7; }); P.y += 4;
    P.d.setFont('helvetica', 'normal').setFontSize(11); P.d.text((x.horas ? 'Intensidad: ' + x.horas + ' hora(s) · ' : '') + 'Fecha: ' + fch(x.fecha) + (x.capacitador ? ' · Capacitador: ' + x.capacitador : ''), 108, P.y, { align: 'center' }); P.y += 40;
    P.d.line(70, P.y, 146, P.y); P.d.setFontSize(10); P.d.text('Representante legal', 108, P.y + 5, { align: 'center' }); P.d.text('Anserma, Caldas · ' + fch(hoy()), 108, P.y + 10, { align: 'center' });
    P.guardar('Certificado_' + nom(pid).replace(/\W+/g, '_') + '_' + x.id + '.pdf');
  }
  async function pdfPlan(P0) {
    const P = await C.pdf('Plan de capacitación ' + ANIO, 'Inducción, reinducción y educación continua');
    P.tabla(['Mes', 'Tema', 'Eje', 'Para', 'Horas', 'Responsable', 'Estado'], P0.slice().sort((a, b) => (a.mes || 13) - (b.mes || 13)).map(x => [x.mes ? MESES[x.mes - 1] : '—', x.tema, x.eje || '', x.dirigido || '', x.horas || '', x.responsable || '', x.estado]));
    P.guardar('Plan_capacitacion_' + ANIO + '.pdf');
  }

  /* ===== inducción y reinducción ===== */
  V.induccion = async function () {
    await cargar(['per', 'sg', 'ind', 'it']);
    const html = '<p class="muted" style="font-size:13px">Inducción de ingreso: ' + (D.it || []).length + ' temas (administrativo, calidad, SST y puesto de trabajo). Reinducción: una vez al año. La inducción SST se registra en el SG-SST (botón abajo) y aquí se ve.</p>' +
      (D.per || []).map(p => { const s = estInd(p), sg = sgDe(p.id), c = s.ing && s.ing.terminada ? (s.ult && dias(s.reVence) < 0 ? COL.rojo : COL.verde) : s.ing ? COL.amar : COL.rojo;
        return '<div class="cb-r" style="--c:' + c + '" data-p="' + p.id + '"><span class="cb-pill">' + (s.ing && s.ing.terminada ? 'Inducción ' + fch(s.ing.terminada) : s.ing ? s.n + '/' + s.tot + ' temas' : 'Sin inducción') + '</span><b>' + E(p.nombre) + '</b><small>' + E(p.cargo || '') + ' · reinducción: ' + (s.re ? fch(s.re.terminada) : '—') + (s.ult ? ' (próxima ' + fch(s.reVence) + ')' : '') + ' · SST: ' + (sg.induccion ? 'inducción ' + fch(sg.induccion) : 'sin registrar') + (sg.reinduccion ? ', reinducción ' + fch(sg.reinduccion) : '') + '</small></div>'; }).join('') +
      '<p style="margin-top:12px"><button type="button" class="btn sec peq" data-sst>🦺 Abrir el SG-SST para registrar la inducción SST</button></p>';
    const p = C.pagina(ID, '🧭 Inducción y reinducción', html, '', atras);
    p.querySelectorAll('[data-p]').forEach(b => b.onclick = () => V.persona(+b.dataset.p));
    p.querySelector('[data-sst]').onclick = irSST;
  };
  function irSST() { C.cerrarPagina(ID); try { irA('sgsst'); } catch (e) { T('Abra «SG-SST AMI SALUD» en el menú.'); } }
  function checklist(p, tipo, reg) {
    reg = reg || { persona_id: p.id, tipo, inicio: hoy(), items: {}, responsable: C.quien() }; const it = Object.assign({}, reg.items || {}), sg = sgDe(p.id);
    const d = document.createElement('div'); d.className = 'cb-dlg'; document.body.appendChild(d); const cerrar = () => d.remove(); d.onclick = e => { if (e.target === d) cerrar(); };
    const pintar = () => { const n = (D.it || []).filter(i => it[i.codigo]).length; let g = '';
      d.innerHTML = '<div class="cb-box"><div class="cb-paso"><h3 style="margin:0">' + (tipo === 'INDUCCION' ? '🧭 Inducción de ingreso' : '🔁 Reinducción') + ' · ' + E(p.nombre) + '</h3><p class="ay">Toque cada tema cuando ya se lo hayan explicado. Queda con la fecha de hoy (puede cambiarla).</p><div class="cb-prog"><i style="width:' + Math.round(100 * n / ((D.it || []).length || 1)) + '%"></i></div>' +
        (D.it || []).map(i => { const h = (i.grupo !== g ? '<h4 style="margin:10px 0 2px;color:#6a4bb3">' + E({ ADMIN: 'Administrativo', CALIDAD: 'Calidad y seguridad del paciente', SST: 'Seguridad y salud en el trabajo', PUESTO: 'Puesto de trabajo' }[i.grupo] || i.grupo) + '</h4>' : ''); g = i.grupo;
          const sstAuto = i.codigo === 'I12' && sg.induccion; return h + '<div class="cb-chk"><span class="t">' + E(i.item) + (sstAuto ? '<br><small class="muted">En el SG-SST: inducción SST el ' + fch(sg.induccion) + '</small>' : '') + '</span><span class="b">' + (it[i.codigo] ? '<input type="date" data-f="' + i.codigo + '" value="' + E(it[i.codigo]) + '" style="padding:6px;border:1.5px solid #13a37f;border-radius:10px"><button type="button" class="no" data-q="' + i.codigo + '">✗</button>' : '<button type="button" data-h="' + i.codigo + '">✓ Hecho hoy</button>' + (sstAuto ? '<button type="button" data-s="' + i.codigo + '">Usar fecha del SG-SST</button>' : '')) + '</span></div>'; }).join('') +
        '<label style="display:block;margin-top:10px"><b>Responsable de la ' + (tipo === 'INDUCCION' ? 'inducción' : 'reinducción') + '</b></label><input data-resp value="' + E(reg.responsable || '') + '">' +
        '<div class="cb-nav"><button type="button" class="btn sec" data-x>Cancelar</button><button type="button" class="btn" data-g>✔ Guardar (' + n + ' de ' + (D.it || []).length + ')</button></div></div></div>';
      d.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { leer(); it[b.dataset.h] = hoy(); pintar(); });
      d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { leer(); it[b.dataset.s] = String(sg.induccion).slice(0, 10); pintar(); });
      d.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { leer(); delete it[b.dataset.q]; pintar(); });
      d.querySelector('[data-x]').onclick = cerrar;
      d.querySelector('[data-g]').onclick = async () => { leer(); const todos = (D.it || []).every(i => it[i.codigo]); const fs = Object.values(it).filter(Boolean).sort();
        try { await C.guardar('cap_induccion', { id: reg.id, persona_id: p.id, tipo, inicio: reg.inicio || fs[0] || hoy(), items: it, responsable: d.querySelector('[data-resp]').value || null, terminada: todos ? fs[fs.length - 1] : null }); cerrar(); T(todos ? '✓ ' + (tipo === 'INDUCCION' ? 'Inducción' : 'Reinducción') + ' terminada' : '✓ Guardado (' + fs.length + ' temas)'); V.persona(p.id); } catch (e) { T('No se guardó: ' + e.message, 6000); } };
    };
    const leer = () => d.querySelectorAll('[data-f]').forEach(i => { if (i.value) it[i.dataset.f] = i.value; });
    pintar();
  }
  V.persona = async function (pid) {
    await cargar(['per', 'sg', 'plan', 'asi', 'ind', 'it']);
    const p = (D.per || []).find(x => x.id === pid); if (!p) return V.personas();
    const s = estInd(p), sg = sgDe(pid), A = (D.asi || []).filter(a => a.persona_id === pid && a.asistio).map(a => Object.assign({ act: (D.plan || []).find(x => x.id === a.plan_id) || {} }, a)).sort((a, b) => String(b.act.fecha || '').localeCompare(String(a.act.fecha || '')));
    const horas = A.reduce((t, a) => t + Number(a.act.horas || 0), 0), res = (D.ind || []).filter(x => x.persona_id === pid && x.tipo === 'REINDUCCION');
    const html = '<div class="cb-card"><b style="font-size:17px">' + E(p.nombre) + '</b> <small class="muted">' + E(p.cargo || '') + '</small><div class="cb-kpi"><div><b>' + A.length + '</b><small>Capacitaciones</small></div><div><b>' + horas + '</b><small>Horas</small></div><div><b>' + (s.ing && s.ing.terminada ? '✔' : s.ing ? s.n + '/' + s.tot : '—') + '</b><small>Inducción de ingreso</small></div><div><b>' + (s.re ? fch(s.re.terminada) : '—') + '</b><small>Última reinducción</small></div></div>' +
      '<div class="cb-row"><button type="button" class="btn peq" data-ind>🧭 ' + (s.ing ? (s.ing.terminada ? 'Ver inducción' : 'Seguir la inducción') : 'Empezar la inducción') + '</button><button type="button" class="btn sec peq" data-re>🔁 Nueva reinducción</button>' + (s.ing && s.ing.terminada ? '<button type="button" class="btn sec peq" data-ci>🎓 Certificado de inducción</button>' : '') + '<button type="button" class="btn sec peq" data-sst>🦺 SG-SST</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">SG-SST: inducción SST ' + (sg.induccion ? fch(sg.induccion) : 'sin registrar') + ' · reinducción SST ' + (sg.reinduccion ? fch(sg.reinduccion) : 'sin registrar') + '</p></div>' +
      (res.length ? '<h3 style="margin:12px 0 4px">Reinducciones</h3>' + res.map(r => '<div class="cb-r" style="--c:' + (r.terminada ? COL.verde : COL.amar) + '" data-rr="' + r.id + '"><span class="cb-pill">' + (r.terminada ? 'Terminada' : 'En curso') + '</span><b>Reinducción ' + fch(r.terminada || r.inicio) + '</b></div>').join('') : '') +
      '<h3 style="margin:12px 0 4px">Capacitaciones recibidas</h3>' + (A.map(a => '<div class="cb-r" style="--c:' + COL.verde + '"><span class="cb-pill">' + (a.act.horas ? a.act.horas + ' h' : '') + (a.nota != null ? ' · nota ' + a.nota : '') + '</span><b>' + E(a.act.tema || '') + '</b><small>' + fch(a.act.fecha) + ' · ' + E(a.act.eje || '') + '</small><button type="button" class="cb-mini" data-cert="' + a.plan_id + '">🎓 Certificado</button></div>').join('') || '<p class="muted">Sin capacitaciones registradas.</p>');
    const pg = C.pagina(ID, '👩‍⚕️ ' + E(p.nombre), html, '<button type="button" class="btn sec peq" data-hist>📄 Historial PDF</button>', () => V.personas());
    pg.querySelector('[data-ind]').onclick = () => checklist(p, 'INDUCCION', s.ing);
    pg.querySelector('[data-re]').onclick = () => checklist(p, 'REINDUCCION', res.find(r => !r.terminada));
    pg.querySelectorAll('[data-rr]').forEach(b => b.onclick = () => checklist(p, 'REINDUCCION', res.find(r => r.id == b.dataset.rr)));
    pg.querySelector('[data-sst]').onclick = irSST;
    pg.querySelectorAll('[data-cert]').forEach(b => b.onclick = () => certificado((D.plan || []).find(x => x.id == b.dataset.cert), pid));
    if (pg.querySelector('[data-ci]')) pg.querySelector('[data-ci]').onclick = () => certificado({ id: 'ind', tipo: 'inducción institucional', tema: 'Inducción institucional de ingreso (' + s.tot + ' temas: administrativo, calidad y seguridad del paciente, SST y puesto de trabajo)', fecha: s.ing.terminada, anio: String(s.ing.terminada).slice(0, 4), eje: 'Inducción' }, pid);
    pg.querySelector('[data-hist]').onclick = async () => { const P = await C.pdf('Historial de capacitación', p.nombre + ' · ' + (p.cargo || '')); P.txt('Inducción de ingreso: ' + (s.ing && s.ing.terminada ? 'terminada el ' + fch(s.ing.terminada) : s.ing ? 'en curso (' + s.n + '/' + s.tot + ')' : 'sin registrar') + ' · Última reinducción: ' + (s.re ? fch(s.re.terminada) : '—') + ' · Inducción SST: ' + (sg.induccion ? fch(sg.induccion) : '—'), 10, true); P.tabla(['Fecha', 'Tema', 'Eje', 'Horas', 'Nota'], A.map(a => [fch(a.act.fecha), a.act.tema || '', a.act.eje || '', a.act.horas || '', a.nota == null ? '' : a.nota])); P.txt('Total: ' + A.length + ' actividades · ' + horas + ' horas', 10, true); P.guardar('Historial_capacitacion_' + p.nombre.replace(/\W+/g, '_') + '.pdf'); };
  };
  V.personas = async function () {
    await cargar(['per', 'plan', 'asi', 'ind', 'it']);
    const an = String(ANIO);
    const p = C.pagina(ID, '👩‍⚕️ Capacitación por persona', (D.per || []).map(x => { const A = (D.asi || []).filter(a => a.persona_id === x.id && a.asistio), Aa = A.filter(a => { const pl = (D.plan || []).find(z => z.id === a.plan_id); return pl && String(pl.anio) === an; }), h = Aa.reduce((t, a) => t + Number(((D.plan || []).find(z => z.id === a.plan_id) || {}).horas || 0), 0), s = estInd(x);
      return '<div class="cb-r" style="--c:' + (Aa.length ? COL.verde : COL.amar) + '" data-p="' + x.id + '"><span class="cb-pill">' + Aa.length + ' en ' + an + ' · ' + h + ' h</span><b>' + E(x.nombre) + '</b><small>' + E(x.cargo || '') + ' · inducción ' + (s.ing && s.ing.terminada ? '✔ ' + fch(s.ing.terminada) : 'pendiente') + ' · ' + A.length + ' capacitaciones en total</small></div>'; }).join('') || '<p class="muted">No hay personal activo en Talento humano.</p>', '', atras);
    p.querySelectorAll('[data-p]').forEach(b => b.onclick = () => V.persona(+b.dataset.p));
  };

  C.tile({ k: 'cap', orden: 3, ico: '🎓', t: 'Inducción y capacitación', sub: 'Plan anual, asistencia, evaluación, certificados e inducción', color: '#6a4bb3', roles: ROLES, fn: () => window.capEntrar(),
    cuenta: async () => { const y = Number(hoy().slice(0, 4)) + (hoy().slice(5, 7) === '12' ? 1 : 0); const r = await sb.from('cap_plan').select('estado').eq('anio', y); const L = r.data || []; return L.length ? 'Plan ' + y + ': ' + L.filter(x => x.estado === 'EJECUTADA').length + '/' + L.length : 'Sin plan ' + y; } });
})();
