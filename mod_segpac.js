/* AMI SALUD 360 Nube · SEGURIDAD DEL PACIENTE COMPLETA (v318 · 24 dic 2026)
   Programa de Seguridad del Paciente (Política Nacional 2008, Lineamientos y paquetes instruccionales del MinSalud,
   Res. 3100/2019 · procesos prioritarios, Res. 256/2016 · indicadores). EXTIENDE lo que ya existía:
   - El reporte sigue entrando a ami360.cal_eventos (el botón de Calidad sigue igual); aquí hay además un reporte
     paso a paso para TODO el personal (anónimo opcional) desde Inicio y desde Calidad.
   - Gestión: clasificación (incidente, evento adverso prevenible / no prevenible, centinela), análisis con el
     Protocolo de Londres paso a paso y plan de acción con seguimiento (reutiliza ami360.cal_plan_mejora, ref «SP-…»).
   - Rondas de seguridad: reutiliza q_rondas / q_rondas_puntos (punto «SP-RONDA»), así cuentan en el tablero de Calidad.
   - Paquetes instruccionales y barreras (sp_paquetes, sp_barreras), adherencia por observación (sp_adherencia)
     e indicadores (los de la Res. 256 relacionados se guardan en q_mediciones con códigos «SP-…»).
   Tablas nuevas: sp_gestion, sp_paquetes, sp_barreras, sp_adherencia. Requiere mod_calbase.js. */
(function () {
  const C = window.CB; if (!C) return;
  const { E, T, hoy, fch, dias, COL, MESES } = C;
  const ID = 'spPage';
  const SERV = ['Recepción', 'Consulta médica', 'Especialistas', 'Laboratorio', 'Farmacia', 'Odontología', 'Psicología', 'Procedimientos', 'Estética', 'Otro'];
  const CATEG = [['IDENTIFICACION', 'Identificación del paciente'], ['MEDICAMENTOS', 'Medicamentos (formulación, dispensación, aplicación)'], ['MUESTRAS', 'Toma o manejo de muestras de laboratorio'], ['RESULTADOS', 'Resultados (error, demora, entrega equivocada)'], ['CAIDA', 'Caída del paciente'], ['INFECCION', 'Infección o falla de bioseguridad'], ['PROCEDIMIENTO', 'Procedimiento o consulta'], ['DOCUMENTOS', 'Historia clínica, órdenes o consentimiento'], ['COMUNICACION', 'Comunicación o información al paciente'], ['EQUIPOS', 'Equipos o dispositivos médicos'], ['OTRO', 'Otro']];
  const CLASIF = [['INCIDENTE', 'Incidente', 'Hubo una falla, pero NO causó daño al paciente (o se detectó a tiempo).'], ['INDICIO', 'Indicio de atención insegura', 'Algo que pudo causar daño: una situación de riesgo sin incidente concreto.'], ['EA_PREVENIBLE', 'Evento adverso prevenible', 'Causó daño no intencional y se pudo evitar cumpliendo los estándares.'], ['EA_NO_PREVENIBLE', 'Evento adverso no prevenible', 'Causó daño no intencional que no se podía evitar con el conocimiento actual.'], ['COMPLICACION', 'Complicación', 'Daño propio de la enfermedad o condición del paciente, no de la atención.'], ['NO_SP', 'No es un evento de seguridad', 'Se cierra sin análisis (queda la razón).']];
  const SEVER = [['SIN DAÑO', 'Sin daño'], ['LEVE', 'Leve', 'Daño menor, sin tratamiento adicional'], ['MODERADO', 'Moderado', 'Requirió tratamiento o atención adicional'], ['GRAVE', 'Grave', 'Daño permanente, hospitalización o riesgo vital'], ['MUERTE', 'Muerte']];
  const esEA = g => g && /^EA_/.test(g.clasificacion || '');
  const FACT = {
    paciente: ['Paciente', 'Condición clínica compleja o grave', 'Barreras de idioma o comunicación', 'Personalidad o factores sociales', 'No siguió las indicaciones'],
    tarea: ['Tarea y tecnología', 'No había protocolo o guía', 'El protocolo no se conocía o no se siguió', 'Equipo o insumo dañado, no disponible o mal calibrado', 'Diseño del proceso confuso', 'Resultados de pruebas no disponibles a tiempo'],
    individuo: ['Individuo (profesional)', 'Falta de conocimiento o entrenamiento', 'Cansancio, estrés o sobrecarga', 'Distracción o interrupciones', 'Exceso de confianza'],
    equipo: ['Equipo de trabajo', 'Comunicación verbal o escrita deficiente', 'Falta de supervisión o apoyo', 'Roles no claros', 'Entrega de turno incompleta'],
    ambiente: ['Ambiente', 'Personal insuficiente o mezcla de habilidades inadecuada', 'Carga de trabajo alta', 'Espacio, iluminación o ruido inadecuados', 'Instalaciones en mal estado'],
    organizacion: ['Organización y gerencia', 'Políticas o procedimientos no definidos', 'Recursos insuficientes', 'Cultura de seguridad débil', 'Prioridades de la gerencia'],
    contexto: ['Contexto institucional', 'Normas o contratos externos', 'Relación con EPS u otras entidades', 'Factores económicos']
  };
  const D = {}; let FIL = 'ABIERTOS';
  async function cargar(keys) {
    const L = {
      ev: async () => D.ev = await C.tabla('cal_eventos', 'fecha_evento desc,id desc'),
      g: async () => { D.g = await C.tabla('sp_gestion').catch(() => []); D.G = {}; D.g.forEach(x => D.G[x.evento_id] = x); },
      ac: async () => D.ac = await C.tabla('cal_plan_mejora', 'fecha_limite', q => q.like('ref', 'SP-%')).catch(() => []),
      paq: async () => D.paq = await C.tabla('sp_paquetes', 'orden'),
      bar: async () => D.bar = await C.tabla('sp_barreras', 'paquete,id'),
      adh: async () => D.adh = await C.tabla('sp_adherencia', 'fecha desc,id desc'),
      ron: async () => { const p = await sb.from('q_rondas_puntos').select('*').eq('codigo', 'SP-RONDA').maybeSingle(); D.punto = p.data || null; D.ron = D.punto ? await C.tabla('q_rondas', 'fecha desc', q => q.eq('punto_id', D.punto.id)) : []; D.ronTodas = (await sb.from('q_rondas').select('id,fecha').gte('fecha', hoy().slice(0, 7) + '-01')).data || []; },
      med: async () => D.med = await C.tabla('q_mediciones', 'periodo desc', q => q.like('indicador', 'SP-%')).catch(() => [])
    };
    await Promise.all(keys.map(k => L[k]()));
  }
  const estadoEv = e => { const g = D.G[e.id]; if (!g) return ['POR CLASIFICAR', COL.rojo]; if (g.estado === 'CERRADO') return ['CERRADO', COL.verde]; if (g.estado === 'ANALIZADO') return ['ANALIZADO · plan en curso', COL.azul]; if (g.clasificacion === 'NO_SP') return ['NO ES DE SEGURIDAD', COL.gris]; return [g.estado || 'POR ANALIZAR', COL.amar]; };
  const plazoAnalisis = (e, g) => { const base = String(e.fecha_evento || e.creado).slice(0, 10); return C.sumaDias(base, g && g.centinela ? 3 : 15); };
  const clasifTxt = k => (CLASIF.find(c => c[0] === k) || [0, '—'])[1];
  const catTxt = k => (CATEG.find(c => c[0] === k) || [0, k || '—'])[1];
  const ref = e => 'SP-EV-' + e.id;

  /* ===== reporte paso a paso para TODO el personal ===== */
  window.spReportar = function () {
    C.ficha('⚠️ Reportar un evento de seguridad', [
      { k: 'que', l: '¿Qué pasó?', t: 'area', req: true, ay: 'Cuéntelo en sus palabras. Reportar no es culpar: sirve para que no le vuelva a pasar a otro paciente.', ph: 'Ej.: se rotuló un tubo con el nombre de otro paciente; se detectó antes de procesar.' },
      { k: 'dano', l: '¿Le alcanzó a causar daño al paciente?', t: 'op', req: true, o: [['NO', 'No, se detectó a tiempo o no causó daño', 'Es un incidente'], ['SI', 'Sí, el paciente tuvo algún daño', 'Es un evento adverso'], ['RIESGO', 'No pasó nada todavía, pero vi un riesgo', 'Es un indicio de atención insegura'], ['NOSE', 'No estoy seguro']] },
      { k: 'categoria', l: '¿Con qué tiene que ver?', t: 'op', req: true, o: CATEG },
      { k: 'servicio', l: '¿En qué servicio?', t: 'op', req: true, o: SERV.map(s => [s, s]) },
      { k: 'fecha', l: '¿Cuándo pasó?', t: 'fecha', req: true, def: hoy(), max: hoy() },
      { k: 'hora', l: '¿A qué hora, más o menos? (opcional)', t: 'hora' },
      { k: 'accion', l: '¿Qué se hizo de inmediato? (opcional)', t: 'area', ph: 'Ej.: se repitió la toma, se avisó al médico…' },
      { k: 'paciente', l: 'Paciente (opcional)', t: 'texto', ay: 'Nombre o documento, si lo sabe. Solo lo ve Calidad.' },
      { k: 'anonimo', l: '¿Quiere reportar de forma anónima?', t: 'si', def: false, ay: 'Si dice que sí, su nombre no queda en el reporte.' }
    ], {}, async v => {
      const tipo = { NO: 'Incidente', SI: 'Evento adverso', RIESGO: 'Indicio de atención insegura', NOSE: 'Incidente' }[v.dano];
      const yo = C.yo() || {};
      const { error } = await sb.from('cal_eventos').insert({ tipo, servicio: v.servicio, fecha_evento: v.fecha || hoy(), que: v.que, paciente: v.paciente || null, accion: v.accion || null, anonimo: !!v.anonimo, reporto: v.anonimo ? 'Anónimo' : (yo.nombre || 'Personal'),
        extra: { categoria: v.categoria, hora: v.hora || null, dano: v.dano, via: 'paso a paso v318' } });
      if (error) throw new Error(error.message);
      T('✓ Gracias por reportar. Calidad lo analiza y le cuenta qué se mejoró.', 6000); return false;
    });
  };
  /* botón en Inicio (todo el personal) y en Calidad, sin tocar lo que ya existe */
  function botones() {
    const ini = document.getElementById('t-inicio');
    if (ini && !ini.classList.contains('oculto') && !ini.querySelector('[data-spini]') && window.YO) {
      C.estilos(); const b = document.createElement('button'); b.type = 'button'; b.className = 'cbq-c'; b.setAttribute('data-spini', '1'); b.style.cssText = '--c:#d64545;width:100%;margin:0 0 10px';
      b.innerHTML = '<span class="i">⚠️</span><span><b>¿Vio un error o un riesgo con un paciente?</b><small>Repórtelo aquí en 1 minuto. Puede ser anónimo. Reportar no es culpar.</small></span>'; b.onclick = window.spReportar; ini.prepend(b);
    }
    const cb = document.getElementById('calBtnEvento');
    if (cb && !document.querySelector('[data-spcal]')) { const b = document.createElement('button'); b.type = 'button'; b.className = cb.className || 'btn'; b.setAttribute('data-spcal', '1'); b.style.marginLeft = '6px'; b.textContent = '⚡ Reportar paso a paso'; b.onclick = window.spReportar; cb.insertAdjacentElement('afterend', b); }
  }
  setInterval(botones, 2500);

  /* ===== página principal ===== */
  window.spEntrar = async function (vista) {
    if (!C.puede()) return T('La gestión de seguridad del paciente la manejan gerencia y calidad. Para reportar use «Reportar un evento».');
    C.pagina(ID, '🛡️ Seguridad del paciente', '<p class="muted">Cargando…</p>');
    try { await (V[vista] || V.inicio)(); } catch (e) { C.pagina(ID, '🛡️ Seguridad del paciente', '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div>'); }
  };
  const V = {};
  const atras = () => V.inicio();
  function alertas() {
    const A = [];
    (D.ev || []).forEach(e => { const g = D.G[e.id]; if (g && (g.estado === 'CERRADO' || g.clasificacion === 'NO_SP')) return;
      if (!g) A.push(['rojo', 'Evento del ' + fch(e.fecha_evento) + ' sin clasificar: ' + String(e.que || '').slice(0, 90), e.id]);
      else if (g.estado !== 'ANALIZADO' && (esEA(g) || g.centinela || g.clasificacion === 'INCIDENTE')) { const l = plazoAnalisis(e, g), d = dias(l); if (d <= 5) A.push([d < 0 ? 'rojo' : 'amar', 'Análisis (Protocolo de Londres) ' + (d < 0 ? 'vencido' : 'vence en ' + d + ' día(s)') + ' · ' + clasifTxt(g.clasificacion) + ' del ' + fch(e.fecha_evento), e.id]); } });
    (D.ac || []).filter(a => a.estado !== 'CERRADA' && a.fecha_limite && dias(a.fecha_limite) < 0).forEach(a => A.push(['rojo', 'Acción vencida: ' + a.accion + ' (' + fch(a.fecha_limite) + ')', 'ac']));
    if (!(D.ron || []).some(r => String(r.fecha).slice(0, 7) === hoy().slice(0, 7))) A.push(['amar', 'Este mes no se ha hecho la ronda de seguridad del paciente.', 'ron']);
    const mes = hoy().slice(0, 7); (D.paq || []).forEach(p => { if (!(D.adh || []).some(a => a.paquete === p.codigo && String(a.fecha).slice(0, 7) === mes)) A.push(['azul', 'Adherencia de «' + p.nombre + '»: sin medición este mes.', 'adh']); });
    return A;
  }
  V.inicio = async function () {
    await cargar(['ev', 'g', 'ac', 'paq', 'bar', 'adh', 'ron']);
    const an = hoy().slice(0, 4), evA = (D.ev || []).filter(e => String(e.fecha_evento).slice(0, 4) === an), G = D.G;
    const ea = evA.filter(e => esEA(G[e.id])), eaG = ea.filter(e => G[e.id].estado === 'ANALIZADO' || G[e.id].estado === 'CERRADO');
    const porCl = (D.ev || []).filter(e => !G[e.id]).length, abiertas = (D.ac || []).filter(a => a.estado !== 'CERRADA'), venc = abiertas.filter(a => a.fecha_limite && dias(a.fecha_limite) < 0);
    const adh3 = (D.adh || []).filter(a => dias(a.fecha) >= -90), adhP = adh3.reduce((s, a) => s + (a.total || 0), 0) ? Math.round(100 * adh3.reduce((s, a) => s + (a.cumple || 0), 0) / adh3.reduce((s, a) => s + (a.total || 0), 0)) : null;
    const gest = ea.length ? Math.round(100 * eaG.length / ea.length) : (evA.length ? 100 : 0), A = alertas();
    const barOk = (D.bar || []).filter(b => b.estado === 'IMPLEMENTADA').length;
    const SEC = [['eventos', '📋', 'Eventos reportados', 'Clasificar, analizar con el Protocolo de Londres y cerrar', (D.ev || []).length + ' reportes · ' + porCl + ' sin clasificar'], ['acciones', '🛠️', 'Plan de acción', 'Acciones de mejora con responsable, fecha y seguimiento', abiertas.length + ' abiertas · ' + venc.length + ' vencidas'],
      ['rondas', '🚶', 'Rondas de seguridad', 'Recorrido mensual con lista de chequeo', (D.ron || []).length + ' rondas registradas'], ['paquetes', '📦', 'Paquetes y barreras', 'Identificación, medicamentos, muestras, caídas, manos…', (D.paq || []).length + ' paquetes · ' + barOk + '/' + (D.bar || []).length + ' barreras implementadas'],
      ['adherencia', '✅', 'Adherencia a protocolos', 'Observar y medir si se cumplen los paquetes', adhP == null ? 'Sin mediciones en 90 días' : adhP + ' % en 90 días'], ['indicadores', '📊', 'Indicadores', 'Gestión de eventos, adherencia y Res. 256', 'Año ' + an]];
    const p = C.pagina(ID, '🛡️ Seguridad del paciente', '<div class="cb-hero"><div class="cb-ring" style="--p:' + gest + '%"><div><span><b>' + gest + '%</b><small>EA gestionados</small></span></div></div><div><h2>Programa de seguridad del paciente</h2><p>' + an + ': ' + evA.length + ' reportes (' + evA.filter(e => /incidente/i.test(e.tipo)).length + ' incidentes) · ' + ea.length + ' eventos adversos clasificados, ' + eaG.length + ' analizados.</p><p style="font-size:12.5px">Reportar no es culpar: la meta es aprender y poner barreras. Cada reporte se clasifica, los eventos adversos se analizan con el Protocolo de Londres y de ahí sale el plan de acción.</p></div></div>' +
      '<div class="cb-kpi"><div><b>' + porCl + '</b><small>Reportes por clasificar</small></div><div><b>' + ea.length + '</b><small>Eventos adversos ' + an + '</small></div><div><b>' + evA.filter(e => G[e.id] && G[e.id].centinela).length + '</b><small>Eventos centinela ' + an + '</small></div><div><b>' + venc.length + '</b><small>Acciones vencidas</small></div><div><b>' + (adhP == null ? '—' : adhP + '%') + '</b><small>Adherencia (90 días)</small></div></div>' +
      '<button type="button" class="btn" data-rep style="width:100%;padding:14px;font-size:16px;background:#d64545">⚠️ Reportar un evento nuevo</button>' +
      '<div class="cb-tiles">' + SEC.map(x => '<button type="button" class="cb-tile" data-v="' + x[0] + '"><span class="i">' + x[1] + '</span><b>' + x[2] + '</b><small>' + x[3] + '</small><span class="n">' + E(x[4]) + '</span></button>').join('') + '</div>' +
      '<h3 style="margin:14px 0 4px">🔔 Pendientes (' + A.length + ')</h3>' + (A.length ? A.slice(0, 30).map(a => '<div class="cb-al ' + a[0] + '" data-al="' + a[2] + '">' + (a[0] === 'rojo' ? '⛔' : a[0] === 'azul' ? 'ℹ️' : '⚠️') + ' <span>' + E(a[1]) + '</span></div>').join('') : '<div class="cb-al verde">✔ Todo al día.</div>') +
      '<p class="muted" style="font-size:12px;margin-top:14px">Plazos internos sugeridos: clasificar en 2 días hábiles; analizar un evento adverso en 15 días y un centinela en 72 horas. Normas: Política de Seguridad del Paciente (MinSalud 2008), Guía técnica «Buenas prácticas para la seguridad del paciente», Res. 3100 de 2019 y Res. 256 de 2016.</p>');
    p.querySelector('[data-rep]').onclick = () => window.spReportar();
    p.querySelectorAll('[data-v]').forEach(b => b.onclick = () => V[b.dataset.v]());
    p.querySelectorAll('[data-al]').forEach(b => b.onclick = () => { const k = b.dataset.al; if (k === 'ac') V.acciones(); else if (k === 'ron') V.rondas(); else if (k === 'adh') V.adherencia(); else V.evento(Number(k)); });
  };

  /* ===== eventos ===== */
  V.eventos = async function () {
    await cargar(['ev', 'g']);
    const F = { ABIERTOS: 'Abiertos', SIN: 'Sin clasificar', EA: 'Eventos adversos', CERRADOS: 'Cerrados', TODOS: 'Todos' };
    const L = (D.ev || []).filter(e => { const g = D.G[e.id]; if (FIL === 'TODOS') return true; if (FIL === 'SIN') return !g; if (FIL === 'EA') return esEA(g); if (FIL === 'CERRADOS') return g && (g.estado === 'CERRADO' || g.clasificacion === 'NO_SP'); return !g || (g.estado !== 'CERRADO' && g.clasificacion !== 'NO_SP'); });
    const p = C.pagina(ID, '📋 Eventos reportados', '<div class="cb-f">' + Object.keys(F).map(k => '<button type="button" data-f="' + k + '"' + (FIL === k ? ' class="on"' : '') + '>' + F[k] + '</button>').join('') + '</div>' +
      (L.map(e => { const g = D.G[e.id], s = estadoEv(e), x = e.extra || {}; return '<div class="cb-r" style="--c:' + s[1] + '" data-e="' + e.id + '"><span class="cb-pill">' + E(s[0]) + '</span><b>' + E(g ? clasifTxt(g.clasificacion) : e.tipo) + ' · ' + E(e.servicio || '') + '</b><small>' + fch(e.fecha_evento) + (x.hora ? ' ' + E(x.hora) : '') + ' · ' + E(catTxt((g && g.categoria) || x.categoria)) + ' · reportó ' + E(e.reporto || '—') + (g && g.centinela ? ' · 🚨 CENTINELA' : '') + '</small><small>' + E(String(e.que || '').slice(0, 220)) + '</small></div>'; }).join('') || '<div class="cb-al verde">Nada en este filtro.</div>'), '<button type="button" class="btn peq" data-rep>+ Reportar</button>', atras);
    p.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { FIL = b.dataset.f; V.eventos(); });
    p.querySelectorAll('[data-e]').forEach(b => b.onclick = () => V.evento(Number(b.dataset.e)));
    p.querySelector('[data-rep]').onclick = () => window.spReportar();
  };
  V.evento = async function (id) {
    await cargar(['ev', 'g', 'ac']);
    const e = (D.ev || []).find(x => x.id === id); if (!e) return V.eventos();
    const g = D.G[id], x = e.extra || {}, L = g && g.londres || {}, acs = (D.ac || []).filter(a => a.ref === ref(e));
    const paso = !g ? 1 : (g.clasificacion === 'NO_SP' ? 4 : !g.fecha_analisis ? 2 : g.estado !== 'CERRADO' ? 3 : 4);
    const st = (n, t, s) => '<div class="cb-step" style="--c:' + (paso > n ? COL.verde : paso === n ? COL.amar : COL.gris) + '" data-paso="' + n + '"><span class="nn">' + (paso > n ? '✔' : n) + '</span><span class="tx"><b>' + t + '</b><small>' + s + '</small></span></div>';
    const fact = L.factores ? Object.keys(L.factores).filter(k => (L.factores[k] || []).length).map(k => '<li><b>' + E(FACT[k][0]) + ':</b> ' + E(L.factores[k].join('; ')) + '</li>').join('') : '';
    const p = C.pagina(ID, '📋 Evento #' + id, '<div class="cb-card"><div class="cb-ficha"><div><small>Fecha</small>' + fch(e.fecha_evento) + (x.hora ? ' · ' + E(x.hora) : '') + '</div><div><small>Servicio</small>' + E(e.servicio || '—') + '</div><div><small>Lo reportó</small>' + E(e.reporto || '—') + '</div><div><small>Tipo que marcó quien reportó</small>' + E(e.tipo || '—') + '</div><div><small>Tiene que ver con</small>' + E(catTxt(x.categoria)) + '</div><div><small>Paciente</small>' + E(e.paciente || '—') + '</div></div>' +
      '<p style="margin:10px 0 4px"><b>Qué pasó:</b> ' + E(e.que) + '</p>' + (e.accion ? '<p style="margin:4px 0"><b>Qué se hizo de inmediato:</b> ' + E(e.accion) + '</p>' : '') + '</div>' +
      st(1, 'Clasificar', g ? clasifTxt(g.clasificacion) + ' · ' + (g.severidad || '') + (g.centinela ? ' · CENTINELA' : '') + ' · responsable ' + E(g.responsable || '—') : 'Incidente, evento adverso prevenible o no, centinela y gravedad') +
      (g && g.clasificacion === 'NO_SP' ? '' : st(2, 'Analizar con el Protocolo de Londres', g && g.fecha_analisis ? 'Analizado el ' + fch(g.fecha_analisis) : 'Paso a paso: hechos, acciones inseguras, factores, barreras y lecciones' + (g ? ' · plazo ' + fch(plazoAnalisis(e, g)) : '')) +
        st(3, 'Plan de acción y seguimiento', acs.length ? acs.length + ' acciones · ' + acs.filter(a => a.estado === 'CERRADA').length + ' cerradas' : 'Qué se va a hacer, quién y para cuándo')) +
      st(4, 'Cerrar el caso', g && g.estado === 'CERRADO' ? 'Cerrado el ' + fch(g.cerrado) : 'Cuando las acciones estén hechas y se comunique lo aprendido') +
      (g && g.fecha_analisis ? '<div class="cb-card"><h3>Resumen del análisis</h3>' + (L.cronologia ? '<p><b>Hechos:</b> ' + E(L.cronologia) + '</p>' : '') + (L.inseguras ? '<p><b>Acciones inseguras:</b> ' + E(L.inseguras) + '</p>' : '') + (fact ? '<p><b>Factores contributivos:</b></p><ul>' + fact + '</ul>' : '') + (L.barreras ? '<p><b>Barreras:</b> ' + E(L.barreras) + '</p>' : '') + (g.causas ? '<p><b>Causas principales:</b> ' + E(g.causas) + '</p>' : '') + (g.lecciones ? '<p><b>Lecciones aprendidas:</b> ' + E(g.lecciones) + '</p>' : '') + '<button type="button" class="btn sec peq" data-pdf>📄 PDF del análisis</button></div>' : '') +
      (acs.length ? '<h3 style="margin:12px 0 4px">Acciones</h3>' + acs.map(a => filaAccion(a)).join('') : ''), '', () => V.eventos());
    p.querySelectorAll('[data-paso]').forEach(b => b.onclick = () => { const n = +b.dataset.paso; if (n === 1) clasificar(e); else if (n === 2) { if (!g) return T('Primero clasifíquelo.'); londres(e); } else if (n === 3) { if (!g) return T('Primero clasifíquelo.'); editarAccion({ ref: ref(e), origen: 'Seguridad del paciente · evento #' + e.id, hallazgo: String(e.que || '').slice(0, 300) }, () => V.evento(id)); } else cerrarCaso(e); });
    enlazarAcciones(p, () => V.evento(id));
    const pd = p.querySelector('[data-pdf]'); if (pd) pd.onclick = () => pdfEvento(e);
  };
  function clasificar(e) {
    const g = D.G[e.id] || {};
    C.ficha('Clasificar el evento #' + e.id, [
      { k: 'clasificacion', l: '¿Cómo se clasifica?', t: 'op', req: true, o: CLASIF, ay: 'Lea lo que pasó y escoja. Si causó daño y se pudo evitar, es prevenible.' },
      { k: 'categoria', l: '¿Con qué tiene que ver?', t: 'op', o: CATEG, def: (e.extra || {}).categoria },
      { k: 'severidad', l: '¿Qué tan grave fue el daño?', t: 'op', o: SEVER, si: v => /^EA_|COMPLICACION/.test(v.clasificacion || '') },
      { k: 'centinela', l: '¿Es un evento centinela?', t: 'si', def: false, ay: 'Centinela: muerte o daño grave inesperado (ej.: muerte, pérdida de una función, error de paciente o de sitio). Se analiza en 72 horas y se informa a la gerencia de inmediato.', si: v => /^EA_/.test(v.clasificacion || '') },
      { k: 'informado_paciente', l: '¿Se le informó al paciente o a su familia?', t: 'si', si: v => /^EA_/.test(v.clasificacion || ''), ay: 'Hablar con el paciente con honestidad es parte del programa (gestión de la comunicación).' },
      { k: 'reporte_externo', l: '¿Hay que reportarlo afuera?', t: 'op', o: [['NO APLICA', 'No aplica'], ['FARMACOVIGILANCIA', 'Farmacovigilancia (INVIMA)'], ['TECNOVIGILANCIA', 'Tecnovigilancia (INVIMA)'], ['REACTIVOVIGILANCIA', 'Reactivovigilancia (INVIMA)'], ['SIVIGILA', 'SIVIGILA'], ['EPS', 'EPS o entidad responsable']] },
      { k: 'responsable', l: '¿Quién lidera el análisis?', t: 'texto', def: (C.yo() || {}).nombre },
      { k: 'causas', l: '¿Por qué no es un evento de seguridad?', t: 'area', req: true, si: v => v.clasificacion === 'NO_SP' }
    ], g, async v => {
      const o = { id: g.id, evento_id: e.id, clasificacion: v.clasificacion, categoria: v.categoria, severidad: v.severidad || null, centinela: !!v.centinela, informado_paciente: v.informado_paciente, reporte_externo: v.reporte_externo, responsable: v.responsable, causas: v.clasificacion === 'NO_SP' ? v.causas : g.causas };
      if (v.clasificacion === 'NO_SP') { o.estado = 'CERRADO'; o.cerrado = hoy(); } else if (!g.estado || g.estado === 'CERRADO' && g.clasificacion === 'NO_SP') o.estado = 'POR ANALIZAR';
      await C.guardar('sp_gestion', o); if (v.centinela) T('🚨 Evento centinela: analícelo en 72 horas e informe a la gerencia.', 7000); V.evento(e.id);
    });
  }
  function londres(e) {
    const g = D.G[e.id], L = Object.assign({ factores: {} }, g.londres || {}), v0 = Object.assign({}, L);
    Object.keys(FACT).forEach(k => v0['f_' + k] = (L.factores || {})[k] || []);
    v0.causas = g.causas; v0.lecciones = g.lecciones; v0.fecha_analisis = g.fecha_analisis || hoy();
    const campos = [
      { k: 'equipo', l: '1. ¿Quiénes hacen el análisis?', t: 'texto', ay: 'Protocolo de Londres: un equipo pequeño (calidad, el líder del servicio y alguien que no estuvo involucrado). Escriba cargos, no culpables.' },
      { k: 'cronologia', l: '2. ¿Qué pasó, en orden?', t: 'area', req: true, ay: 'La cronología de los hechos: qué pasó primero, después y al final. Use la información del reporte, la historia clínica y entrevistas.', def: e.que },
      { k: 'inseguras', l: '3. ¿Qué acciones inseguras hubo?', t: 'area', req: true, ay: 'Acciones u omisiones del equipo de salud que se apartaron de lo seguro (ej.: no se verificó la identidad, no se rotuló frente al paciente).' }
    ];
    Object.keys(FACT).forEach(k => campos.push({ k: 'f_' + k, l: '4. Factores contributivos · ' + FACT[k][0], t: 'multi', o: FACT[k].slice(1).map(z => [z, z]), ay: 'Marque los que influyeron (puede marcar varios o ninguno). Toque «Siguiente» para continuar.' }));
    campos.push({ k: 'otros_factores', l: '4. ¿Otro factor que haya influido?', t: 'area' },
      { k: 'barreras', l: '5. ¿Qué barreras fallaron y cuáles funcionaron?', t: 'area', ay: 'Barreras: controles que evitan el daño (doble verificación, lista de chequeo, rótulo, alerta del sistema).' },
      { k: 'causas', l: '6. Conclusión: ¿cuáles fueron las causas principales?', t: 'area', req: true },
      { k: 'lecciones', l: '7. ¿Qué aprendimos?', t: 'area', req: true, ay: 'Las lecciones aprendidas se socializan con el personal (comité de seguridad, carteleras, inducción).' },
      { k: 'recomendaciones', l: '8. ¿Qué recomienda hacer? (una por renglón)', t: 'area', ay: 'Cada renglón se puede convertir en una acción del plan.' },
      { k: 'fecha_analisis', l: 'Fecha del análisis', t: 'fecha', req: true });
    C.ficha('Protocolo de Londres · evento #' + e.id, campos, v0, async v => {
      const fac = {}; Object.keys(FACT).forEach(k => fac[k] = v['f_' + k] || []);
      const lo = { equipo: v.equipo, cronologia: v.cronologia, inseguras: v.inseguras, factores: fac, otros_factores: v.otros_factores, barreras: v.barreras, recomendaciones: v.recomendaciones };
      await C.guardar('sp_gestion', { id: g.id, londres: lo, causas: v.causas, lecciones: v.lecciones, fecha_analisis: v.fecha_analisis, estado: 'ANALIZADO' });
      const rec = String(v.recomendaciones || '').split('\n').map(s => s.trim()).filter(Boolean), ya = (D.ac || []).filter(a => a.ref === ref(e)).map(a => a.accion);
      const nuevas = rec.filter(r => ya.indexOf(r) < 0);
      if (nuevas.length && confirm('¿Crear ' + nuevas.length + ' acción(es) del plan con las recomendaciones? Después les pone responsable y fecha.')) {
        for (const r of nuevas) await C.guardar('cal_plan_mejora', { origen: 'Seguridad del paciente · evento #' + e.id, ref: ref(e), hallazgo: String(v.causas || '').slice(0, 300), accion: r, estado: 'ABIERTA', avance: 0 });
      }
      V.evento(e.id);
    });
  }
  async function cerrarCaso(e) {
    const g = D.G[e.id]; if (!g) return T('Primero clasifíquelo.');
    const acs = (D.ac || []).filter(a => a.ref === ref(e)), ab = acs.filter(a => a.estado !== 'CERRADA');
    if (g.estado === 'CERRADO') { if (confirm('El caso está cerrado. ¿Reabrirlo?')) { await C.guardar('sp_gestion', { id: g.id, estado: g.fecha_analisis ? 'ANALIZADO' : 'POR ANALIZAR', cerrado: null }); V.evento(e.id); } return; }
    if ((esEA(g) || g.centinela) && !g.fecha_analisis) return T('Falta el análisis con el Protocolo de Londres.');
    if (ab.length && !confirm('Hay ' + ab.length + ' acción(es) sin cerrar. ¿Cerrar el caso de todas formas?')) return;
    await C.guardar('sp_gestion', { id: g.id, estado: 'CERRADO', cerrado: hoy() }); T('✓ Caso cerrado'); V.evento(e.id);
  }

  /* ===== plan de acción (cal_plan_mejora) ===== */
  function filaAccion(a) { const d = dias(a.fecha_limite), c = a.estado === 'CERRADA' ? COL.verde : d != null && d < 0 ? COL.rojo : COL.amar, seg = (a.seguimiento || []);
    return '<div class="cb-r" style="--c:' + c + '" data-ac="' + a.id + '"><span class="cb-pill">' + E(a.estado || 'ABIERTA') + ' · ' + (a.avance || 0) + '%</span><b>' + E(a.accion) + '</b><small>' + E(a.origen || '') + ' · ' + E(a.responsable || 'sin responsable') + ' · límite ' + fch(a.fecha_limite) + (seg.length ? ' · ' + seg.length + ' seguimiento(s), último ' + fch(seg[seg.length - 1].fecha) : '') + '</small>' + C.btnArch(a.evidencia, 'Evidencia') + '</div>'; }
  function enlazarAcciones(p, luego) { p.querySelectorAll('[data-ac]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; editarAccion((D.ac || []).find(a => a.id == b.dataset.ac), luego); }); }
  function editarAccion(a, luego) {
    a = a || {}; const seg = (a.seguimiento || []).slice();
    C.ficha(a.id ? 'Acción de mejora' : 'Nueva acción de mejora', [
      { k: 'accion', l: '¿Qué se va a hacer?', t: 'area', req: true, ay: 'Escríbala como acción concreta y medible (ej.: «Imprimir rótulos desde el 360 y rotular frente al paciente»).' },
      { k: 'responsable', l: '¿Quién la hace?', t: 'texto', req: true },
      { k: 'fecha_limite', l: '¿Para cuándo?', t: 'fecha', req: true },
      { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTA', o: [['ABIERTA', 'Abierta'], ['EN CURSO', 'En curso'], ['CERRADA', 'Cerrada (hecha y verificada)']] },
      { k: 'avance', l: 'Avance (%)', t: 'op', def: 0, o: [[0, '0 %'], [25, '25 %'], [50, '50 %'], [75, '75 %'], [100, '100 %']] },
      { k: '_seg', l: 'Seguimiento de hoy (opcional)', t: 'area', ay: 'Qué se verificó hoy. Queda con fecha en el historial de la acción.' + (seg.length ? '\n\nHistorial:\n' + seg.map(s => '• ' + fch(s.fecha) + ' — ' + s.nota + ' (' + (s.por || '') + ')').join('\n') : '') }
    ], a, async v => {
      if (v._seg) seg.push({ fecha: hoy(), nota: v._seg, por: C.quien() });
      const o = { id: a.id, origen: a.origen || 'Seguridad del paciente', ref: a.ref || 'SP-GEN', hallazgo: a.hallazgo || null, accion: v.accion, responsable: v.responsable, fecha_limite: v.fecha_limite, estado: v.estado, avance: v.estado === 'CERRADA' ? 100 : v.avance, evidencia: v.evidencia || a.evidencia || null, seguimiento: seg, cerrada_en: v.estado === 'CERRADA' ? (a.cerrada_en || new Date().toISOString()) : null };
      await C.guardar('cal_plan_mejora', o); await cargar(['ac']); (luego || V.acciones)();
    }, { pie: v => C.archivoPie('SP/ACCIONES', 'evidencia', v.evidencia), borrar: a.id ? async () => { await C.borrar('cal_plan_mejora', a.id); await cargar(['ac']); (luego || V.acciones)(); } : null });
  }
  V.acciones = async function () {
    await cargar(['ac']);
    const ab = (D.ac || []).filter(a => a.estado !== 'CERRADA'), ce = (D.ac || []).filter(a => a.estado === 'CERRADA');
    const p = C.pagina(ID, '🛠️ Plan de acción de seguridad del paciente', '<div class="cb-kpi"><div><b>' + ab.length + '</b><small>Abiertas</small></div><div><b>' + ab.filter(a => a.fecha_limite && dias(a.fecha_limite) < 0).length + '</b><small>Vencidas</small></div><div><b>' + ce.length + '</b><small>Cerradas</small></div></div>' +
      '<h3 style="margin:10px 0 4px">Abiertas</h3>' + (ab.map(filaAccion).join('') || '<div class="cb-al verde">No hay acciones abiertas.</div>') + (ce.length ? '<h3 style="margin:14px 0 4px">Cerradas</h3>' + ce.map(filaAccion).join('') : ''), '<button type="button" class="btn peq" data-na>+ Acción</button>', atras);
    enlazarAcciones(p, () => V.acciones());
    p.querySelector('[data-na]').onclick = () => editarAccion({ ref: 'SP-GEN', origen: 'Seguridad del paciente' }, () => V.acciones());
  };

  /* ===== rondas (q_rondas, punto SP-RONDA) ===== */
  V.rondas = async function () {
    await cargar(['ron']);
    if (!D.punto) return C.pagina(ID, '🚶 Rondas', '<div class="aviso mal">No está el punto de ronda «SP-RONDA».</div>', '', atras);
    const items = D.punto.checklist || [];
    const p = C.pagina(ID, '🚶 Rondas de seguridad del paciente', '<div class="cb-card"><b>Cómo se hace:</b> una vez al mes, gerencia o calidad recorre los servicios, conversa con el personal y marca la lista. Lo que no cumpla se vuelve acción del plan. Estas rondas también cuentan en «Rondas de seguridad (QR)» del tablero de Calidad.</div>' +
      '<button type="button" class="btn" data-nr style="width:100%;padding:14px;font-size:16px">🚶 Hacer la ronda ahora (' + items.length + ' puntos)</button>' +
      '<h3 style="margin:14px 0 4px">Rondas registradas (' + (D.ron || []).length + ')</h3>' + ((D.ron || []).map(r => { const pc = r.total ? Math.round(100 * r.cumple / r.total) : 0; return '<div class="cb-r" style="--c:' + (pc >= 90 ? COL.verde : pc >= 70 ? COL.amar : COL.rojo) + '"><span class="cb-pill">' + r.cumple + '/' + r.total + ' · ' + pc + '%</span><b>' + fch(r.fecha) + ' · ' + E(r.por || '') + '</b><small>' + E(Object.keys(r.respuestas || {}).filter(k => r.respuestas[k] === 'NO CUMPLE').join(' · ') || 'Todo cumple') + '</small>' + (r.hallazgos ? '<small>📝 ' + E(r.hallazgos) + '</small>' : '') + C.btnArch(r.foto, 'Foto') + '</div>'; }).join('') || '<p class="muted">Todavía no hay rondas.</p>'), '', atras);
    p.querySelector('[data-nr]').onclick = () => C.chequeo('🚶 Ronda de seguridad del paciente', 'Recorra los servicios y marque cada punto. Lo que no cumpla se puede volver acción del plan.', items, {}, async r => {
      const { data, error } = await sb.from('q_rondas').insert({ punto_id: D.punto.id, por: C.quien(), respuestas: r.respuestas, cumple: r.cumple, total: r.total, hallazgos: r.obs }).select().single();
      if (error) throw new Error(error.message);
      const malos = Object.keys(r.respuestas).filter(k => r.respuestas[k] === 'NO CUMPLE');
      if (malos.length && C.puede() && confirm('Hay ' + malos.length + ' punto(s) que no cumplen. ¿Crear una acción por cada uno en el plan?')) for (const m of malos) await C.guardar('cal_plan_mejora', { origen: 'Ronda de seguridad del ' + fch(hoy()), ref: 'SP-RONDA-' + data.id, hallazgo: m, accion: 'Corregir: ' + m, estado: 'ABIERTA', avance: 0 });
      V.rondas();
    }, { sinNA: false });
  };

  /* ===== paquetes y barreras ===== */
  V.paquetes = async function () {
    await cargar(['paq', 'bar', 'adh']);
    const p = C.pagina(ID, '📦 Paquetes instruccionales y barreras', '<p class="muted" style="font-size:13px">Paquetes del MinSalud que aplican a una IPS ambulatoria con laboratorio y droguería. Cada paquete tiene sus barreras (lo que impide que el error llegue al paciente). Las barreras sugeridas están «por verificar»: marque cuáles ya existen de verdad.</p>' +
      (D.paq || []).map(q => { const B = (D.bar || []).filter(b => b.paquete === q.codigo), A = (D.adh || []).filter(a => a.paquete === q.codigo && dias(a.fecha) >= -90), pa = A.reduce((s, a) => s + (a.total || 0), 0) ? Math.round(100 * A.reduce((s, a) => s + (a.cumple || 0), 0) / A.reduce((s, a) => s + (a.total || 0), 0)) : null;
        return '<div class="cb-card"><h3>' + E(q.nombre) + '</h3><small class="muted">' + E(q.aplica || '') + ' · ' + E(q.objetivo || '') + '</small><div class="cb-row" style="margin:6px 0"><span>Adherencia 90 días: <b>' + (pa == null ? 'sin medir' : pa + '%') + '</b></span><button type="button" class="cb-mini" data-med="' + q.codigo + '">✅ Medir adherencia</button><button type="button" class="cb-mini" data-nb="' + q.codigo + '">+ Barrera</button></div>' +
          '<details><summary class="muted" style="cursor:pointer;font-size:13px">Lista de verificación (' + (q.items || []).length + ' puntos)</summary><ol style="font-size:13px;margin:4px 0">' + (q.items || []).map(t => '<li>' + E(t) + '</li>').join('') + '</ol></details>' +
          B.map(b => '<div class="cb-r" style="--c:' + (b.estado === 'IMPLEMENTADA' ? COL.verde : b.estado === 'PARCIAL' ? COL.amar : b.estado === 'NO EXISTE' ? COL.rojo : COL.gris) + '" data-b="' + b.id + '"><span class="cb-pill">' + E(b.estado) + '</span><b>' + E(b.barrera) + '</b><small>' + E(b.tipo || '') + ' · ' + E(b.servicio || '') + (b.nota ? ' · ' + E(b.nota) : '') + '</small>' + C.btnArch(b.evidencia_ruta, 'Evidencia') + '</div>').join('') + '</div>'; }).join(''), '', atras);
    p.querySelectorAll('[data-med]').forEach(b => b.onclick = () => medir(b.dataset.med, () => V.paquetes()));
    const edB = (b, paq) => C.ficha(b && b.id ? 'Barrera de seguridad' : 'Nueva barrera', [{ k: 'barrera', l: '¿Cuál es la barrera?', t: 'area', req: true }, { k: 'tipo', l: 'Tipo', t: 'op', o: [['FÍSICA', 'Física', 'Algo que impide el error: rótulo, separación, freno'], ['ADMINISTRATIVA', 'Administrativa', 'Protocolo, lista de chequeo, doble verificación'], ['HUMANA', 'Humana', 'Conducta entrenada del personal'], ['TECNOLÓGICA', 'Tecnológica', 'Alerta o bloqueo del sistema']] }, { k: 'servicio', l: 'Servicio', t: 'texto' }, { k: 'estado', l: '¿Existe hoy en la IPS?', t: 'op', def: 'POR VERIFICAR', o: [['IMPLEMENTADA', '✔ Sí, implementada'], ['PARCIAL', 'A medias'], ['NO EXISTE', '✖ No existe'], ['POR VERIFICAR', '⏳ Por verificar']] }, { k: 'nota', l: 'Nota', t: 'area' }],
      Object.assign({ paquete: paq }, b || {}), async v => { await C.guardar('sp_barreras', { id: v.id, paquete: v.paquete, barrera: v.barrera, tipo: v.tipo, servicio: v.servicio, estado: v.estado, nota: v.nota, evidencia_ruta: v.evidencia_ruta }); V.paquetes(); }, { pie: v => C.archivoPie('SP/BARRERAS', 'evidencia_ruta', v.evidencia_ruta), borrar: b && b.id ? async () => { await C.borrar('sp_barreras', b.id); V.paquetes(); } : null });
    p.querySelectorAll('[data-nb]').forEach(b => b.onclick = () => edB(null, b.dataset.nb));
    p.querySelectorAll('[data-b]').forEach(x => x.onclick = e => { if (e.target.closest('[data-abrir]')) return; edB((D.bar || []).find(b => b.id == x.dataset.b)); });
  };

  /* ===== adherencia ===== */
  function medir(cod, luego) {
    const q = (D.paq || []).find(x => x.codigo === cod); if (!q) return;
    C.ficha('Medir adherencia · ' + q.nombre, [{ k: 'servicio', l: '¿En qué servicio observa?', t: 'op', req: true, o: SERV.map(s => [s, s]) }, { k: 'observado', l: '¿A quién observa? (cargo, no nombre)', t: 'texto', ay: 'Ej.: auxiliar de laboratorio, médico general, regente de farmacia.' }, { k: 'fecha', l: 'Fecha', t: 'fecha', def: hoy(), req: true }], {}, async v => {
      setTimeout(() => C.chequeo('✅ ' + q.nombre, 'Observe la atención y marque si se cumplió cada punto.', q.items || [], {}, async r => {
        const x = await sb.from('sp_adherencia').insert({ fecha: v.fecha, paquete: cod, servicio: v.servicio, observado: v.observado, respuestas: r.respuestas, cumple: r.cumple, total: r.total, observaciones: r.obs, por: C.quien() }); if (x.error) throw new Error(x.error.message);
        if (luego) luego();
      }), 80);
      return false;
    });
  }
  window.spMedir = cod => cargar(['paq']).then(() => cod ? medir(cod) : C.ficha('¿Qué paquete va a medir?', [{ k: 'p', l: 'Paquete instruccional', t: 'op', req: true, o: (D.paq || []).map(q => [q.codigo, q.nombre]) }], {}, async v => { setTimeout(() => medir(v.p), 80); return false; }));
  V.adherencia = async function () {
    await cargar(['paq', 'adh']);
    const an = hoy().slice(0, 4), meses = Array.from({ length: 12 }, (_, i) => an + '-' + String(i + 1).padStart(2, '0'));
    const celda = (cod, m) => { const A = (D.adh || []).filter(a => a.paquete === cod && String(a.fecha).slice(0, 7) === m), t = A.reduce((s, a) => s + (a.total || 0), 0); if (!t) return '<td style="color:#bbb">—</td>'; const pc = Math.round(100 * A.reduce((s, a) => s + (a.cumple || 0), 0) / t); return '<td style="text-align:center;font-weight:700;color:' + (pc >= 90 ? COL.verde : pc >= 80 ? COL.amar : COL.rojo) + '">' + pc + '%</td>'; };
    const p = C.pagina(ID, '✅ Adherencia a protocolos y paquetes ' + an, '<p class="muted" style="font-size:13px">Meta sugerida: 90 % o más. Mida cada paquete al menos una vez al mes observando atenciones reales (lista de chequeo). Cualquier persona del equipo puede registrar la observación.</p>' +
      '<div style="overflow:auto"><table class="cb-tabla"><tr><th>Paquete</th>' + meses.map(m => '<th>' + MESES[+m.slice(5) - 1].slice(0, 3) + '</th>').join('') + '<th></th></tr>' + (D.paq || []).map(q => '<tr><td>' + E(q.nombre) + '</td>' + meses.map(m => celda(q.codigo, m)).join('') + '<td><button type="button" class="cb-mini" data-med="' + q.codigo + '">Medir</button></td></tr>').join('') + '</table></div>' +
      '<h3 style="margin:14px 0 4px">Últimas observaciones</h3>' + ((D.adh || []).slice(0, 40).map(a => { const q = (D.paq || []).find(x => x.codigo === a.paquete) || {}, pc = a.total ? Math.round(100 * a.cumple / a.total) : 0; return '<div class="cb-r" style="--c:' + (pc >= 90 ? COL.verde : pc >= 80 ? COL.amar : COL.rojo) + '"><span class="cb-pill">' + a.cumple + '/' + a.total + ' · ' + pc + '%</span><b>' + E(q.nombre || a.paquete) + '</b><small>' + fch(a.fecha) + ' · ' + E(a.servicio || '') + ' · ' + E(a.observado || '') + ' · registró ' + E(a.por || '') + '</small>' + (a.observaciones ? '<small>📝 ' + E(a.observaciones) + '</small>' : '') + '</div>'; }).join('') || '<p class="muted">Sin observaciones todavía.</p>'), '<button type="button" class="btn peq" data-m>+ Medir</button>', atras);
    p.querySelectorAll('[data-med]').forEach(b => b.onclick = () => medir(b.dataset.med, () => V.adherencia()));
    p.querySelector('[data-m]').onclick = () => C.ficha('¿Qué paquete va a medir?', [{ k: 'p', l: 'Paquete instruccional', t: 'op', req: true, o: (D.paq || []).map(q => [q.codigo, q.nombre]) }], {}, async v => { setTimeout(() => medir(v.p, () => V.adherencia()), 80); return false; });
  };

  /* ===== indicadores ===== */
  const IND = [
    { c: 'SP-GEST', n: 'Proporción de eventos adversos gestionados (analizados)', f: 'Eventos adversos analizados / eventos adversos clasificados × 100', meta: 100, auto: true },
    { c: 'SP-OPOR', n: 'Oportunidad del análisis de eventos adversos', f: 'Eventos adversos analizados dentro del plazo (15 días; centinela 72 h) / eventos adversos analizados × 100', meta: 90, auto: true },
    { c: 'SP-ACC', n: 'Cumplimiento del plan de acción', f: 'Acciones cerradas / acciones con fecha límite cumplida × 100', meta: 90, auto: true },
    { c: 'SP-ADH', n: 'Adherencia a los paquetes instruccionales', f: 'Puntos cumplidos / puntos observados × 100', meta: 90, auto: true },
    { c: 'SP-MED', n: 'Proporción de eventos adversos relacionados con medicamentos', f: 'Eventos adversos de medicamentos / total de eventos adversos × 100', meta: null, auto: true },
    { c: 'SP-CAIDA-CE', n: 'Res. 256 · Tasa de caídas de pacientes en consulta externa', f: 'Caídas en consulta externa / total de personas atendidas en consulta externa × 1.000', meta: 0, den: true, k: 1000, filtro: e => e.categoria === 'CAIDA' && !/laboratorio/i.test(e.servicio || '') },
    { c: 'SP-CAIDA-AD', n: 'Res. 256 · Tasa de caídas en servicios de apoyo diagnóstico (laboratorio)', f: 'Caídas en laboratorio / total de personas atendidas en laboratorio × 1.000', meta: 0, den: true, k: 1000, filtro: e => e.categoria === 'CAIDA' && /laboratorio/i.test(e.servicio || '') }
  ];
  function calc(per) {
    const evs = (D.ev || []).filter(e => String(e.fecha_evento).slice(0, 7) === per).map(e => Object.assign({}, e, { g: D.G[e.id], categoria: (D.G[e.id] && D.G[e.id].categoria) || (e.extra || {}).categoria }));
    const ea = evs.filter(e => esEA(e.g)), an = ea.filter(e => e.g.fecha_analisis), opor = an.filter(e => e.g.fecha_analisis <= plazoAnalisis(e, e.g));
    const fin = per + '-31', acV = (D.ac || []).filter(a => a.fecha_limite && a.fecha_limite.slice(0, 7) === per), acC = acV.filter(a => a.estado === 'CERRADA');
    const ad = (D.adh || []).filter(a => String(a.fecha).slice(0, 7) === per), at = ad.reduce((s, a) => s + (a.total || 0), 0), ac = ad.reduce((s, a) => s + (a.cumple || 0), 0);
    const r = { 'SP-GEST': [an.length, ea.length], 'SP-OPOR': [opor.length, an.length], 'SP-ACC': [acC.length, acV.length], 'SP-ADH': [ac, at], 'SP-MED': [ea.filter(e => e.categoria === 'MEDICAMENTOS').length, ea.length] };
    IND.filter(i => i.den).forEach(i => { const m = (D.med || []).find(x => x.indicador === i.c && x.periodo === per); r[i.c] = [evs.filter(i.filtro).length, m ? Number(m.denominador) : null, m]; });
    void fin; return r;
  }
  V.indicadores = async function () {
    await cargar(['ev', 'g', 'ac', 'adh', 'med']);
    const an = hoy().slice(0, 4), meses = Array.from({ length: Number(hoy().slice(5, 7)) }, (_, i) => an + '-' + String(i + 1).padStart(2, '0')), R = {};
    meses.forEach(m => R[m] = calc(m));
    const val = (i, x) => { if (!x || !x[1]) return null; return Math.round(x[0] / x[1] * (i.k || 100) * 10) / 10; };
    const p = C.pagina(ID, '📊 Indicadores de seguridad del paciente ' + an, '<p class="muted" style="font-size:13px">Se calculan solos con los reportes, análisis, acciones y observaciones. Para las tasas de la Res. 256 escriba cuántas personas se atendieron en el mes (toque la celda) y quedan guardadas en las mediciones de Calidad (q_mediciones).</p>' +
      '<div style="overflow:auto"><table class="cb-tabla"><tr><th>Indicador</th><th>Meta</th>' + meses.map(m => '<th>' + MESES[+m.slice(5) - 1].slice(0, 3) + '</th>').join('') + '</tr>' +
      IND.map(i => '<tr><td><b>' + E(i.n) + '</b><br><small class="muted">' + E(i.f) + '</small></td><td>' + (i.meta == null ? '—' : (i.den ? i.meta : i.meta + '%')) + '</td>' + meses.map(m => { const x = R[m][i.c], v = val(i, x); const ok = v == null ? null : i.den ? v <= i.meta : i.meta == null ? null : v >= i.meta;
        return '<td style="text-align:center' + (i.den ? ';cursor:pointer' : '') + '"' + (i.den ? ' data-den="' + i.c + '" data-per="' + m + '"' : '') + '><b style="color:' + (ok == null ? '#555' : ok ? COL.verde : COL.rojo) + '">' + (v == null ? '—' : v + (i.den ? '' : '%')) + '</b><br><small class="muted">' + (x ? x[0] + '/' + (x[1] == null ? '?' : x[1]) : '') + '</small></td>'; }).join('') + '</tr>').join('') + '</table></div>', '<button type="button" class="btn sec peq" data-pdf>📄 PDF</button>', atras);
    p.querySelectorAll('[data-den]').forEach(td => td.onclick = () => { const i = IND.find(x => x.c === td.dataset.den), per = td.dataset.per, x = R[per][i.c];
      C.ficha(i.n + ' · ' + per, [{ k: 'den', l: '¿Cuántas personas se atendieron en ' + (/AD$/.test(i.c) ? 'laboratorio' : 'consulta externa') + ' en ' + MESES[+per.slice(5) - 1] + '?', t: 'num', req: true, ay: 'Sale del informe de atenciones del mes (RIPS o Informes del 360). Caídas registradas este mes: ' + x[0] + '.' }], { den: x[1] }, async v => {
        const o = { indicador: i.c, periodo: per, numerador: x[0], denominador: v.den, resultado: v.den ? Math.round(x[0] / v.den * i.k * 100) / 100 : 0, fuente: 'Seguridad del paciente (360)', por: C.quien() };
        const r = x[2] ? await sb.from('q_mediciones').update(o).eq('id', x[2].id) : await sb.from('q_mediciones').insert(o); if (r.error) throw new Error(r.error.message); V.indicadores(); }); });
    p.querySelector('[data-pdf]').onclick = async () => { const P = await C.pdf('Indicadores de seguridad del paciente ' + an, 'Programa de seguridad del paciente'); P.tabla(['Indicador', 'Meta'].concat(meses.map(m => MESES[+m.slice(5) - 1].slice(0, 3))), IND.map(i => [i.n, i.meta == null ? '—' : String(i.meta)].concat(meses.map(m => { const v = val(i, R[m][i.c]); return v == null ? '—' : String(v); })))); P.guardar('Indicadores_seguridad_paciente_' + an + '.pdf'); };
  };

  async function pdfEvento(e) {
    const g = D.G[e.id], L = g.londres || {}, P = await C.pdf('Análisis de evento de seguridad #' + e.id, 'Protocolo de Londres · ' + clasifTxt(g.clasificacion));
    P.txt('Fecha del evento: ' + fch(e.fecha_evento) + ' · Servicio: ' + (e.servicio || '') + ' · Clasificación: ' + clasifTxt(g.clasificacion) + (g.severidad ? ' · Gravedad: ' + g.severidad : '') + (g.centinela ? ' · EVENTO CENTINELA' : ''), 9.5, true);
    P.txt('Qué pasó: ' + (e.que || '')); if (L.equipo) P.txt('Equipo de análisis: ' + L.equipo); P.txt('1. Cronología: ' + (L.cronologia || ''), 9.5); P.txt('2. Acciones inseguras: ' + (L.inseguras || ''));
    P.txt('3. Factores contributivos:', 10, true); Object.keys(FACT).forEach(k => { const f = (L.factores || {})[k] || []; if (f.length) P.txt('• ' + FACT[k][0] + ': ' + f.join('; ')); }); if (L.otros_factores) P.txt('• Otros: ' + L.otros_factores);
    if (L.barreras) P.txt('4. Barreras: ' + L.barreras); P.txt('5. Causas principales: ' + (g.causas || '')); P.txt('6. Lecciones aprendidas: ' + (g.lecciones || ''));
    const acs = (D.ac || []).filter(a => a.ref === ref(e)); if (acs.length) P.tabla(['Acción', 'Responsable', 'Fecha límite', 'Estado'], acs.map(a => [a.accion, a.responsable || '', fch(a.fecha_limite), (a.estado || '') + ' ' + (a.avance || 0) + '%']));
    P.txt('Análisis realizado el ' + fch(g.fecha_analisis) + ' · Responsable: ' + (g.responsable || ''), 8.5, false, [90, 90, 90]);
    P.guardar('Analisis_evento_' + e.id + '.pdf');
  }

  C.tile({ k: 'sp', orden: 1, ico: '🛡️', t: 'Seguridad del paciente', sub: 'Eventos, Protocolo de Londres, rondas, paquetes y adherencia', color: '#d64545', fn: () => window.spEntrar(),
    cuenta: async () => { const [a, b] = await Promise.all([sb.from('cal_eventos').select('id', { count: 'exact', head: true }), sb.from('sp_gestion').select('id', { count: 'exact', head: true })]); const n = Math.max(0, (a.count || 0) - (b.count || 0)); return n ? n + ' por clasificar' : 'Al día'; } });
})();
