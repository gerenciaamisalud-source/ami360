/* AMI SALUD 360 Nube · PAMEC DE PUNTA A PUNTA (v318 · 24 dic 2026)
   Decreto 780/2016 (Parte 5, Título 1, Cap. 4 · auditoría para el mejoramiento de la calidad), Pautas de auditoría y
   Guías básicas del MinSalud (ruta crítica de 9 pasos), Circular Supersalud 012/2016 (los 10 criterios que reporta la DTSC).
   Ciclo anual: autoevaluación → selección → priorización (riesgo × costo × volumen) → calidad esperada → medición inicial →
   plan de acción → ejecución → evaluación (indicadores y auditorías internas) → aprendizaje organizacional → ciclo siguiente.
   Trae importado (para revisar) el PAMEC vigente «marzo 2026 - febrero 2027» del Drive: documento PL-CAL-36 y matriz
   «RUTA PAMEC» FO-PAMEC-52 (25 prácticas de atención al usuario con fortalezas y oportunidades; sin avances inventados).
   REUTILIZA: cal_plan_mejora (acciones, ref «PAMEC-<id>»), q_mediciones (indicadores, código «PAMEC-<id>») y q_pamec
   (los 9 pasos del cuadro de Calidad: solo se actualizan si usted lo pide).
   Tablas nuevas: pamec_ciclos, pamec_items, pamec_auditorias, pamec_aprendizaje. Requiere mod_calbase.js. */
(function () {
  const C = window.CB; if (!C) return;
  const { E, T, hoy, fch, dias, COL, MESES } = C;
  const ID = 'pamPage';
  const D = {}; let CIC = null;
  async function cargar() {
    D.cic = await C.tabla('pamec_ciclos', 'desde desc');
    if (!CIC || !D.cic.some(c => c.id === CIC)) CIC = (D.cic.find(c => c.estado !== 'CERRADO') || D.cic[0] || {}).id || null;
    const [it, au, ap, ac, md, qp] = await Promise.all([C.tabla('pamec_items', 'orden,id', q => q.eq('ciclo_id', CIC || 0)), C.tabla('pamec_auditorias', 'fecha_plan', q => q.eq('ciclo_id', CIC || 0)), C.tabla('pamec_aprendizaje', 'id', q => q.eq('ciclo_id', CIC || 0)),
      C.tabla('cal_plan_mejora', 'fecha_limite', q => q.like('ref', 'PAMEC-%')).catch(() => []), C.tabla('q_mediciones', 'periodo', q => q.like('indicador', 'PAMEC-%')).catch(() => []), C.tabla('q_pamec', 'paso').catch(() => [])]);
    Object.assign(D, { it, au, ap, md, qp }); D.c = D.cic.find(c => c.id === CIC) || null;
    const ids = new Set(it.map(i => 'PAMEC-' + i.id)); D.ac = ac.filter(a => ids.has(a.ref));
  }
  const tot = i => (i.r && i.c && i.v) ? i.r * i.c * i.v : null;
  const sel = () => D.it.filter(i => i.seleccionado), pri = () => D.it.filter(i => i.priorizado);
  const acDe = i => D.ac.filter(a => a.ref === 'PAMEC-' + i.id), mdDe = i => D.md.filter(m => m.indicador === 'PAMEC-' + i.id);
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  function pasos() {
    const S = sel(), P = pri(), A = D.ac, rev = D.it.filter(i => i.estado !== 'IMPORTADO - REVISAR');
    const s = [
      { n: 1, t: 'Autoevaluación', d: 'Fortalezas y oportunidades de mejora de cada estándar o práctica', p: D.it.length ? pct(rev.filter(i => i.oportunidad || i.fortaleza).length, D.it.length) : 0, x: D.it.length + ' prácticas · ' + rev.length + ' revisadas', v: 'auto' },
      { n: 2, t: 'Selección de procesos a mejorar', d: 'Qué procesos tienen oportunidades de mejora', p: D.it.length ? (S.length ? 100 : 0) : 0, x: S.length + ' seleccionados', v: 'prio' },
      { n: 3, t: 'Priorización', d: 'Matriz riesgo × costo × volumen (1 a 5 cada uno)', p: S.length ? pct(S.filter(i => tot(i)).length, S.length) * (P.length ? 1 : .8) | 0 : 0, x: S.filter(i => tot(i)).length + ' calificados · ' + P.length + ' priorizados', v: 'prio' },
      { n: 4, t: 'Definición de la calidad esperada', d: 'Meta e indicador de cada proceso priorizado', p: P.length ? pct(P.filter(i => i.calidad_esperada && i.indicador && i.meta != null).length, P.length) : 0, x: P.filter(i => i.meta != null).length + ' de ' + P.length + ' con meta', v: 'esper' },
      { n: 5, t: 'Medición inicial del desempeño', d: 'Calidad observada: línea de base antes de mejorar', p: P.length ? pct(P.filter(i => i.linea_base != null).length, P.length) : 0, x: P.filter(i => i.linea_base != null).length + ' con medición inicial', v: 'esper' },
      { n: 6, t: 'Plan de acción', d: 'Qué, cómo, quién y cuándo para cerrar la brecha', p: P.length ? pct(P.filter(i => acDe(i).length).length, P.length) : 0, x: A.length + ' acciones', v: 'plan' },
      { n: 7, t: 'Ejecución del plan', d: 'Hacer las acciones y dejar evidencia', p: A.length ? pct(A.filter(a => a.estado === 'CERRADA').length, A.length) : 0, x: A.filter(a => a.estado === 'CERRADA').length + ' de ' + A.length + ' cerradas', v: 'plan' },
      { n: 8, t: 'Evaluación del mejoramiento', d: 'Indicadores contra la meta y auditorías internas', p: P.length ? Math.round((pct(P.filter(i => mdDe(i).length || i.medicion_final != null).length, P.length) + (D.au.length ? pct(D.au.filter(a => a.fecha_real).length, D.au.length) : 0)) / 2) : 0, x: D.au.filter(a => a.fecha_real).length + '/' + D.au.length + ' auditorías · ' + D.md.filter(m => P.some(i => m.indicador === 'PAMEC-' + i.id)).length + ' mediciones', v: 'eval' },
      { n: 9, t: 'Aprendizaje organizacional', d: 'Estandarizar lo que funcionó y preparar el ciclo siguiente', p: D.ap.length ? (D.c && D.c.estado === 'CERRADO' ? 100 : 60) : 0, x: D.ap.length + ' iniciativas documentadas', v: 'apre' }];
    return s;
  }
  /* los 10 criterios que la DTSC reporta a la Supersalud (Circular 012 de 2016) */
  function sns(S) {
    const P = pri(), A = D.ac;
    return [['¿Realizó autoevaluación?', S[0].p >= 80], ['¿Seleccionó procesos a mejorar?', sel().length > 0], ['¿Priorizó los procesos a mejorar?', P.length > 0 && S[2].p >= 80], ['¿Definió la calidad esperada para todos los procesos priorizados?', P.length > 0 && S[3].p === 100], ['¿Definió la calidad observada para todos los procesos priorizados?', P.length > 0 && S[4].p === 100],
      ['¿Formuló planes de mejoramiento para todos los procesos priorizados?', P.length > 0 && S[5].p === 100], ['¿Implementó los planes de mejoramiento?', A.length > 0 && A.some(a => a.estado === 'CERRADA' || (a.avance || 0) > 0)], ['¿Implementó indicadores de resultado para medir la gestión?', P.length > 0 && P.every(i => mdDe(i).length)], ['¿Evaluó la ejecución de los planes de mejoramiento?', A.some(a => (a.seguimiento || []).length) || D.au.some(a => a.fecha_real)], ['¿Realizó aprendizaje organizacional?', D.ap.length > 0]];
  }
  window.pamEntrar = async function (v) {
    if (!C.puede()) return T('El PAMEC lo manejan gerencia y calidad.');
    C.pagina(ID, '🔁 PAMEC', '<p class="muted">Cargando…</p>');
    try { await cargar(); await (V[v] || V.inicio)(); } catch (e) { C.pagina(ID, '🔁 PAMEC', '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div>'); }
  };
  const V = {}; const atras = () => V.inicio();
  V.inicio = async function () {
    if (!D.c) { const p = C.pagina(ID, '🔁 PAMEC de punta a punta', '<div class="cb-card">No hay ciclos de PAMEC. Cree el primero.</div>', '<button type="button" class="btn peq" data-nc>+ Ciclo</button>'); p.querySelector('[data-nc]').onclick = () => ciclo(null); return; }
    const S = pasos(), avg = Math.round(S.reduce((s, x) => s + x.p, 0) / S.length), N = sns(S), si = N.filter(x => x[1]).length, c = D.c, dR = dias(c.reporte_sns);
    const sigP = S.find(x => x.p < 100);
    const p = C.pagina(ID, '🔁 PAMEC de punta a punta', '<div class="cb-hero na"><div class="cb-ring" style="--p:' + avg + '%"><div><span><b>' + avg + '%</b><small>ruta crítica</small></span></div></div><div><h2>' + E(c.nombre) + '</h2><p>' + fch(c.desde) + ' a ' + fch(c.hasta) + ' · enfoque: ' + E(c.enfoque || '—') + ' · ' + E(c.estado) + '</p><p style="font-size:12.5px">' + (sigP ? 'Siga con el paso ' + sigP.n + ': ' + sigP.t + '.' : 'Ruta completa.') + (c.reporte_sns ? ' Reporte a la Supersalud: ' + fch(c.reporte_sns) + (dR != null ? (dR < 0 ? ' (vencido)' : ' (faltan ' + dR + ' días)') : '') + '.' : '') + '</p></div></div>' +
      (c.importado ? '<div class="cb-al amar" data-cic>⚠️ <span><b>Importado del Drive, por revisar.</b> ' + E(c.nota || '') + '</span></div>' : '') +
      '<div class="cb-f"><span>Ciclo:</span>' + D.cic.map(x => '<button type="button" data-ci="' + x.id + '"' + (x.id === CIC ? ' class="on"' : '') + '>' + E(x.nombre) + '</button>').join('') + '<button type="button" data-cic>✏️ Datos del ciclo</button><button type="button" data-nc>+ Ciclo nuevo</button></div>' +
      '<h3 style="margin:12px 0 4px">Ruta crítica (toque un paso)</h3>' + S.map(x => '<div class="cb-step" style="--c:' + (x.p >= 100 ? COL.verde : x.p > 0 ? COL.amar : COL.gris) + '" data-v="' + x.v + '"><span class="nn">' + (x.p >= 100 ? '✔' : x.n) + '</span><span class="tx"><b>' + x.n + '. ' + x.t + '</b><small>' + x.d + ' · ' + E(x.x) + '</small><div class="cb-bar" style="--c:' + (x.p >= 100 ? COL.verde : COL.amar) + ';margin-top:5px"><i style="width:' + x.p + '%"></i></div></span><b style="font-size:18px;color:#123f37">' + x.p + '%</b></div>').join('') +
      '<div class="cb-card"><h3>📋 Lista de chequeo de la DTSC (Circular 012 de 2016): ' + si + ' de 10 en SÍ</h3><p class="muted" style="font-size:12.5px;margin:0 0 6px">Así lo vería hoy el verificador, calculado con lo que hay en este módulo.</p>' + N.map((x, k) => '<div class="cb-chk"><span class="t">' + (k + 1) + '. ' + E(x[0]) + '</span><span class="b"><button type="button" class="' + (x[1] ? 'si' : 'no') + '" style="cursor:default">' + (x[1] ? 'SÍ' : 'NO') + '</button></span></div>').join('') + '</div>' +
      '<div class="cb-row" style="margin-top:8px"><button type="button" class="btn sec peq" data-q>↪ Copiar el avance a los 9 pasos de Calidad</button><button type="button" class="btn sec peq" data-pdf>📄 Informe del ciclo (PDF)</button>' + (c.documento_drive ? C.btnArch(c.documento_drive, 'Documento PAMEC') : '') + (c.matriz_drive ? C.btnArch(c.matriz_drive, 'Matriz RUTA PAMEC') : '') + '</div>');
    p.querySelectorAll('[data-v]').forEach(b => b.onclick = () => V[b.dataset.v]());
    p.querySelectorAll('[data-ci]').forEach(b => b.onclick = async () => { CIC = +b.dataset.ci; await cargar(); V.inicio(); });
    p.querySelectorAll('[data-cic]').forEach(b => b.onclick = () => ciclo(D.c));
    p.querySelector('[data-nc]').onclick = () => ciclo(null);
    p.querySelector('[data-q]').onclick = async () => { if (!D.qp.length) return T('No hay pasos en Calidad (q_pamec).'); if (!confirm('¿Actualizar el avance de los 9 pasos del cuadro «PAMEC» de Calidad con lo calculado aquí? Hoy allá dice: ' + D.qp.map(q => q.paso + ':' + (q.avance || 0) + '%').join(', '))) return;
      for (const q of D.qp) { const x = S.find(s => s.n === q.paso); if (!x) continue; const r = await sb.from('q_pamec').update({ avance: x.p, estado: x.p >= 100 ? 'TERMINADO' : x.p > 0 ? 'EN CURSO' : 'PENDIENTE', actualizo: C.quien(), fecha: hoy() }).eq('paso', q.paso); if (r.error) return T('No se guardó: ' + r.error.message); }
      T('✓ Avance copiado a Calidad'); await cargar(); };
    p.querySelector('[data-pdf]').onclick = informe;
  };
  function ciclo(c) {
    const nuevo = !c; c = c || { desde: hoy().slice(0, 7) + '-01', estado: 'EN CURSO' };
    C.ficha(nuevo ? 'Nuevo ciclo de PAMEC' : 'Datos del ciclo', [
      { k: 'nombre', l: 'Nombre del ciclo', t: 'texto', req: true, def: v => 'PAMEC ' + String(v.desde || hoy()).slice(0, 4) },
      { k: 'desde', l: 'Desde', t: 'fecha', req: true }, { k: 'hasta', l: 'Hasta', t: 'fecha', req: true, def: v => v.desde ? C.sumaDias(C.sumaMeses(v.desde, 12), -1) : null },
      { k: 'enfoque', l: 'Enfoque', t: 'op', o: [['Atención al usuario (con seguridad del paciente)', 'Atención al usuario (con seguridad del paciente)'], ['Seguridad del paciente', 'Seguridad del paciente'], ['Estándares de habilitación', 'Estándares de habilitación'], ['Acreditación', 'Acreditación (más adelante)'], ['Procesos prioritarios', 'Procesos prioritarios']] },
      { k: 'alcance', l: 'Alcance (qué cubre y en qué sedes)', t: 'area' },
      { k: 'reporte_sns', l: 'Fecha del reporte a la Supersalud', t: 'fecha', ay: 'El avance del PAMEC se reporta cada año (en este ciclo: febrero de 2027).' },
      { k: 'estado', l: 'Estado', t: 'op', o: [['EN CURSO', 'En curso'], ['CERRADO', 'Cerrado']] },
      { k: 'documento_drive', l: 'Documento PAMEC (ID o enlace de Drive)', t: 'texto' },
      { k: 'nota', l: 'Nota', t: 'area' },
      { k: 'importado', l: '¿Ya revisó todo lo importado?', t: 'op', si: v => !!c.importado, o: [[true, 'Todavía no'], [false, 'Sí, ya lo revisé']] }
    ], c, async v => {
      const copiar = nuevo && D.c && confirm('¿Pasar al ciclo nuevo las oportunidades que no alcanzaron la meta en «' + D.c.nombre + '»?');
      const r = await C.guardar('pamec_ciclos', v);
      if (copiar) { for (const i of D.it.filter(i => !(i.meta != null && i.medicion_final != null && Number(i.medicion_final) >= Number(i.meta)))) await C.guardar('pamec_items', { ciclo_id: r.id, grupo: i.grupo, item: i.item, fortaleza: i.fortaleza, oportunidad: i.oportunidad, sede: i.sede, servicio: i.servicio, seleccionado: i.seleccionado, estado: 'POR REVISAR', orden: i.orden, calidad_esperada: i.calidad_esperada, indicador: i.indicador, meta: i.meta, linea_base: i.medicion_final != null ? i.medicion_final : i.linea_base }); }
      CIC = r.id; await cargar(); V.inicio();
    });
  }

  /* ===== 1. autoevaluación ===== */
  V.auto = async function () {
    let g = '', html = '<p class="muted" style="font-size:13px">Por cada estándar o práctica: qué se hace bien (fortaleza) y qué hay que mejorar (oportunidad). Redáctela como acción: «Establecer indicadores de…», no «No hay indicadores». Lo importado está marcado «por revisar».</p>';
    D.it.forEach(i => { if (i.grupo !== g) { g = i.grupo; html += '<h3 style="margin:12px 0 4px">' + E(g || 'Sin proceso') + '</h3>'; }
      html += '<div class="cb-r" style="--c:' + (i.estado === 'IMPORTADO - REVISAR' ? COL.amar : COL.verde) + '" data-i="' + i.id + '"><span class="cb-pill">' + E(i.estado === 'IMPORTADO - REVISAR' ? 'Importado · revisar' : 'Revisado') + '</span><b>' + E(i.item) + '</b><small>✅ ' + E(String(i.fortaleza || '—').slice(0, 160)) + '</small><small>🔧 ' + E(String(i.oportunidad || '—').slice(0, 220)) + '</small><small>' + E(i.servicio || '') + '</small></div>'; });
    const p = C.pagina(ID, '1️⃣ Autoevaluación', html || '<p class="muted">Sin prácticas.</p>', '<button type="button" class="btn peq" data-n>+ Práctica o estándar</button>', atras);
    p.querySelectorAll('[data-i]').forEach(b => b.onclick = () => item(D.it.find(i => i.id == b.dataset.i), () => V.auto()));
    p.querySelector('[data-n]').onclick = () => item({ ciclo_id: CIC }, () => V.auto());
  };
  function item(i, luego) {
    const grupos = Array.from(new Set(D.it.map(x => x.grupo).filter(Boolean)));
    C.ficha(i.id ? 'Práctica o estándar' : 'Nueva práctica o estándar', [
      { k: 'grupo', l: 'Proceso o grupo de estándares', t: 'texto', req: true, ay: 'Ya existen: ' + (grupos.join(', ') || '—') },
      { k: 'item', l: 'Estándar o práctica que se evalúa', t: 'area', req: true },
      { k: 'fortaleza', l: 'Fortalezas (lo que se hace bien)', t: 'area' },
      { k: 'oportunidad', l: 'Oportunidades de mejora', t: 'area', req: true, ay: 'Redáctelas como acción a lograr.' },
      { k: 'servicio', l: 'Servicio o sede donde aplica', t: 'texto' },
      { k: 'seleccionado', l: '¿Se selecciona para mejorar en este ciclo?', t: 'si', def: true },
      { k: 'estado', l: 'Estado de la revisión', t: 'op', def: 'REVISADO', o: [['REVISADO', '✔ Revisado'], ['IMPORTADO - REVISAR', '⏳ Por revisar']] }
    ], i, async v => { v.ciclo_id = v.ciclo_id || CIC; await C.guardar('pamec_items', v); await cargar(); luego(); }, { borrar: i.id ? async () => { await C.borrar('pamec_items', i.id); await cargar(); luego(); } : null });
  }

  /* ===== 2 y 3. selección y priorización ===== */
  V.prio = async function () {
    const L = D.it.slice().sort((a, b) => (tot(b) || 0) - (tot(a) || 0));
    const html = '<div class="cb-card" style="font-size:13px"><b>Matriz de priorización</b> (Pautas de auditoría): califique de 1 a 5 el <b>riesgo</b> (para el paciente y la IPS si no se mejora), el <b>costo</b> (lo que cuesta no mejorarlo) y el <b>volumen</b> (a cuántos usuarios afecta). Total = riesgo × costo × volumen (máximo 125). Se priorizan los de mayor puntaje. <br><small class="muted">Nota: en la matriz importada del Excel los tres valores se sumaban; aquí se multiplican, como dice la guía. Solo «Admisión» traía calificación.</small></div>' +
      '<div style="overflow:auto"><table class="cb-tabla"><tr><th>Práctica</th><th>Sel.</th><th>R</th><th>C</th><th>V</th><th>Total</th><th>Priorizar</th></tr>' + L.map(i => '<tr data-i="' + i.id + '" style="cursor:pointer"><td><small class="muted">' + E(i.grupo || '') + '</small><br>' + E(i.item) + '</td><td>' + (i.seleccionado ? '✔' : '—') + '</td><td>' + (i.r || '—') + '</td><td>' + (i.c || '—') + '</td><td>' + (i.v || '—') + '</td><td><b style="color:' + (tot(i) >= 64 ? COL.rojo : tot(i) >= 27 ? COL.amar : '#555') + '">' + (tot(i) || '—') + '</b></td><td>' + (i.priorizado ? '<b style="color:' + COL.verde + '">✔ Sí</b>' : i.priorizado === false ? 'No' : '—') + '</td></tr>').join('') + '</table></div>';
    const p = C.pagina(ID, '2️⃣ 3️⃣ Selección y priorización', html, '<button type="button" class="btn peq" data-rap>⚡ Calificar una por una</button>', atras);
    p.querySelectorAll('[data-i]').forEach(r => r.onclick = () => califica(D.it.find(i => i.id == r.dataset.i)));
    p.querySelector('[data-rap]').onclick = () => { const cola = D.it.filter(i => i.seleccionado && !tot(i)); if (!cola.length) return T('Todas las seleccionadas ya están calificadas.'); const sig = k => k < cola.length ? califica(cola[k], () => sig(k + 1)) : V.prio(); sig(0); };
  };
  function califica(i, luego) {
    const esc = (k, n) => ({ k, l: n, t: 'op', req: true, o: [[1, '1 · Ninguno / leve'], [2, '2'], [3, '3 · Medio / moderado'], [4, '4'], [5, '5 · Alto']] });
    C.ficha('Priorizar: ' + String(i.item).slice(0, 70), [{ k: 'seleccionado', l: '¿Se selecciona para mejorar?', t: 'si', def: true, ay: 'Oportunidad: ' + String(i.oportunidad || '—').slice(0, 400) }, Object.assign(esc('r', 'Riesgo'), { si: v => v.seleccionado, ay: '¿Qué tan grave es para el paciente y la IPS si no se mejora?' }), Object.assign(esc('c', 'Costo'), { si: v => v.seleccionado, ay: '¿Cuánto le cuesta a la IPS no mejorarlo (reprocesos, glosas, quejas, sanciones)?' }), Object.assign(esc('v', 'Volumen'), { si: v => v.seleccionado, ay: '¿A cuántos usuarios o atenciones afecta?' }), { k: 'priorizado', l: '¿Queda priorizado?', t: 'si', si: v => v.seleccionado, def: v => v.r && v.c && v.v ? v.r * v.c * v.v >= 27 : null, ay: 'Sugerencia: total de 27 o más (3 × 3 × 3).' }],
      i, async v => { await C.guardar('pamec_items', { id: i.id, seleccionado: v.seleccionado, r: v.r, c: v.c, v: v.v, priorizado: v.seleccionado ? v.priorizado : false, estado: i.estado === 'IMPORTADO - REVISAR' ? 'REVISADO' : i.estado }); await cargar(); (luego || V.prio)(); });
  }

  /* ===== 4 y 5. calidad esperada y medición inicial ===== */
  V.esper = async function () {
    const P = pri();
    const html = '<p class="muted" style="font-size:13px">Para cada proceso priorizado: a dónde quiere llegar (calidad esperada), con qué indicador lo mide, la meta y la medición inicial (calidad observada). Criterio del PAMEC vigente: 100 % estándar · 80 a 99 % aceptable · menos de 80 % deficiente.</p>' +
      (P.map(i => '<div class="cb-r" style="--c:' + (i.meta != null && i.linea_base != null ? COL.verde : COL.amar) + '" data-i="' + i.id + '"><span class="cb-pill">' + (i.meta != null ? 'Meta ' + i.meta + '%' : 'Sin meta') + ' · ' + (i.linea_base != null ? 'inicial ' + i.linea_base + '%' : 'sin medición') + '</span><b>' + E(i.item) + '</b><small>🎯 ' + E(i.calidad_esperada || '—') + '</small><small>📏 ' + E(i.indicador || '—') + '</small></div>').join('') || '<div class="cb-al amar">Primero priorice procesos (paso 3).</div>');
    const p = C.pagina(ID, '4️⃣ 5️⃣ Calidad esperada y medición inicial', html, '', atras);
    p.querySelectorAll('[data-i]').forEach(b => b.onclick = () => esperada(D.it.find(i => i.id == b.dataset.i)));
  };
  function esperada(i) {
    C.ficha('Calidad esperada · ' + String(i.item).slice(0, 60), [
      { k: 'calidad_esperada', l: '¿A dónde quiere llegar?', t: 'area', req: true, ay: 'Ej.: «El 100 % de los usuarios se identifica con nombre completo y documento antes de la atención».' },
      { k: 'indicador', l: 'Indicador (numerador / denominador)', t: 'area', req: true, ay: 'Ej.: usuarios identificados correctamente / usuarios observados × 100.' },
      { k: 'meta', l: 'Meta (%)', t: 'num', req: true, def: 100 },
      { k: 'linea_base', l: 'Medición inicial (%)', t: 'num', ay: 'Mida antes de empezar las acciones (auditoría, lista de chequeo o datos del 360).' }
    ], i, async v => { await C.guardar('pamec_items', { id: i.id, calidad_esperada: v.calidad_esperada, indicador: v.indicador, meta: v.meta, linea_base: v.linea_base }); await cargar(); V.esper(); });
  }

  /* ===== 6 y 7. plan de acción y ejecución (cal_plan_mejora) ===== */
  V.plan = async function () {
    const P = pri();
    const fa = a => { const d = dias(a.fecha_limite), c = a.estado === 'CERRADA' ? COL.verde : d != null && d < 0 ? COL.rojo : COL.amar, s = a.seguimiento || []; return '<div class="cb-r" style="--c:' + c + '" data-a="' + a.id + '"><span class="cb-pill">' + E(a.estado || 'ABIERTA') + ' · ' + (a.avance || 0) + '%</span><b>' + E(a.accion) + '</b><small>' + E(a.responsable || 'sin responsable') + ' · ' + fch(a.fecha_limite) + (s.length ? ' · ' + s.length + ' seguimiento(s)' : '') + '</small>' + C.btnArch(a.evidencia, 'Evidencia') + '</div>'; };
    const html = '<p class="muted" style="font-size:13px">Plan de acción (qué, cómo, quién, cuándo, dónde y por qué) por cada proceso priorizado. Las acciones quedan en el plan de mejoramiento de Calidad, con seguimiento y evidencia.</p>' +
      (P.map(i => '<div class="cb-card"><h3>' + E(i.item) + '</h3><small class="muted">🎯 ' + E(i.calidad_esperada || 'sin calidad esperada') + '</small>' + acDe(i).map(fa).join('') + '<button type="button" class="cb-mini" data-n="' + i.id + '">+ Acción</button></div>').join('') || '<div class="cb-al amar">Primero priorice procesos (paso 3).</div>');
    const p = C.pagina(ID, '6️⃣ 7️⃣ Plan de acción y ejecución', html, '', atras);
    p.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const i = D.it.find(x => x.id == b.dataset.n); accion({ ref: 'PAMEC-' + i.id, origen: 'PAMEC · ' + (D.c.nombre || ''), hallazgo: String(i.oportunidad || '').slice(0, 300) }); });
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; accion(D.ac.find(a => a.id == b.dataset.a)); });
  };
  function accion(a) {
    const seg = (a.seguimiento || []).slice();
    C.ficha(a.id ? 'Acción del PAMEC' : 'Nueva acción del PAMEC', [
      { k: 'accion', l: '¿Qué se va a hacer y cómo?', t: 'area', req: true }, { k: 'responsable', l: '¿Quién?', t: 'texto', req: true }, { k: 'fecha_limite', l: '¿Cuándo?', t: 'fecha', req: true },
      { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTA', o: [['ABIERTA', 'Abierta'], ['EN CURSO', 'En curso'], ['CERRADA', 'Cerrada (hecha y verificada)']] }, { k: 'avance', l: 'Avance', t: 'op', def: 0, o: [[0, '0 %'], [25, '25 %'], [50, '50 %'], [75, '75 %'], [100, '100 %']] },
      { k: '_seg', l: 'Seguimiento de hoy (opcional)', t: 'area', ay: seg.length ? 'Historial:\n' + seg.map(s => '• ' + fch(s.fecha) + ' — ' + s.nota).join('\n') : 'Queda con fecha en el historial (evaluación del mejoramiento).' }
    ], a, async v => { if (v._seg) seg.push({ fecha: hoy(), nota: v._seg, por: C.quien() });
      await C.guardar('cal_plan_mejora', { id: a.id, ref: a.ref, origen: a.origen, hallazgo: a.hallazgo, accion: v.accion, responsable: v.responsable, fecha_limite: v.fecha_limite, estado: v.estado, avance: v.estado === 'CERRADA' ? 100 : v.avance, evidencia: v.evidencia || a.evidencia || null, seguimiento: seg, cerrada_en: v.estado === 'CERRADA' ? (a.cerrada_en || new Date().toISOString()) : null });
      await cargar(); V.plan(); }, { pie: v => C.archivoPie('PAMEC/ACCIONES', 'evidencia', v.evidencia), borrar: a.id ? async () => { await C.borrar('cal_plan_mejora', a.id); await cargar(); V.plan(); } : null });
  }

  /* ===== 8. evaluación: indicadores mensuales y auditorías internas ===== */
  V.eval = async function () {
    const P = pri(), m0 = String(D.c.desde).slice(0, 7), per = []; let m = m0; while (m <= String(D.c.hasta).slice(0, 7) && per.length < 24) { per.push(m); m = C.sumaMeses(m + '-01', 1).slice(0, 7); }
    const cel = (i, pe) => { const x = mdDe(i).find(z => z.periodo === pe); if (!x) return '<td data-m="' + i.id + '" data-p="' + pe + '" style="color:#bbb;cursor:pointer;text-align:center">+</td>'; const r = Number(x.resultado), c = i.meta != null ? (r >= i.meta ? COL.verde : r >= 80 ? COL.amar : COL.rojo) : '#555'; return '<td data-m="' + i.id + '" data-p="' + pe + '" style="cursor:pointer;text-align:center;font-weight:700;color:' + c + '">' + r + '%</td>'; };
    const html = '<h3 style="margin:6px 0 4px">📏 Indicadores por mes (toque una celda)</h3>' + (P.length ? '<div style="overflow:auto"><table class="cb-tabla"><tr><th>Proceso priorizado</th><th>Meta</th><th>Inicial</th>' + per.map(x => '<th>' + MESES[+x.slice(5) - 1].slice(0, 3) + ' ' + x.slice(2, 4) + '</th>').join('') + '<th>Final</th></tr>' + P.map(i => '<tr><td>' + E(String(i.item).slice(0, 80)) + '</td><td>' + (i.meta != null ? i.meta + '%' : '—') + '</td><td>' + (i.linea_base != null ? i.linea_base + '%' : '—') + '</td>' + per.map(pe => cel(i, pe)).join('') + '<td data-fin="' + i.id + '" style="cursor:pointer;font-weight:700">' + (i.medicion_final != null ? i.medicion_final + '%' : '+') + '</td></tr>').join('') + '</table></div>' : '<div class="cb-al amar">Primero priorice procesos y defina la calidad esperada.</div>') +
      '<h3 style="margin:14px 0 4px">🔎 Plan de auditorías internas (calidad observada)</h3><p class="muted" style="font-size:12.5px;margin:0">La DTSC pide el listado de auditorías planeadas y el informe de las realizadas.</p>' + (D.au.map(a => '<div class="cb-r" style="--c:' + (a.fecha_real ? COL.verde : a.fecha_plan && dias(a.fecha_plan) < 0 ? COL.rojo : COL.amar) + '" data-au="' + a.id + '"><span class="cb-pill">' + (a.fecha_real ? 'Realizada ' + fch(a.fecha_real) : 'Planeada ' + fch(a.fecha_plan)) + '</span><b>' + E(a.tema) + '</b><small>' + E(a.alcance || '') + ' · ' + E(a.responsable || '') + '</small>' + (a.hallazgos ? '<small>📝 ' + E(a.hallazgos) + '</small>' : '') + C.btnArch(a.informe_ruta, 'Informe') + '</div>').join('') || '<p class="muted">Sin auditorías planeadas.</p>');
    const p = C.pagina(ID, '8️⃣ Evaluación del mejoramiento', html, '<button type="button" class="btn peq" data-na>+ Auditoría</button>', atras);
    p.querySelectorAll('[data-m]').forEach(td => td.onclick = () => { const i = D.it.find(x => x.id == td.dataset.m), pe = td.dataset.p, x = mdDe(i).find(z => z.periodo === pe);
      C.ficha('Medición ' + MESES[+pe.slice(5) - 1] + ' ' + pe.slice(0, 4), [{ k: 'numerador', l: 'Numerador', t: 'num', req: true, ay: i.indicador || '' }, { k: 'denominador', l: 'Denominador', t: 'num', req: true }], x || {}, async v => { const o = { indicador: 'PAMEC-' + i.id, periodo: pe, numerador: v.numerador, denominador: v.denominador, resultado: v.denominador ? Math.round(v.numerador / v.denominador * 1000) / 10 : 0, fuente: 'PAMEC (360)', por: C.quien() }; const r = x ? await sb.from('q_mediciones').update(o).eq('id', x.id) : await sb.from('q_mediciones').insert(o); if (r.error) throw new Error(r.error.message); await cargar(); V.eval(); }); });
    p.querySelectorAll('[data-fin]').forEach(td => td.onclick = () => { const i = D.it.find(x => x.id == td.dataset.fin); C.ficha('Medición final', [{ k: 'medicion_final', l: 'Resultado final del ciclo (%)', t: 'num', req: true }], i, async v => { await C.guardar('pamec_items', { id: i.id, medicion_final: v.medicion_final }); await cargar(); V.eval(); }); });
    const edA = a => C.ficha(a && a.id ? 'Auditoría interna' : 'Nueva auditoría interna', [{ k: 'tema', l: '¿Qué se audita?', t: 'texto', req: true }, { k: 'alcance', l: 'Alcance (proceso, servicio, muestra)', t: 'area' }, { k: 'responsable', l: 'Auditor responsable', t: 'texto' }, { k: 'fecha_plan', l: 'Fecha planeada', t: 'fecha', req: true }, { k: 'fecha_real', l: 'Fecha en que se hizo', t: 'fecha' }, { k: 'hallazgos', l: 'Hallazgos y oportunidades de mejora', t: 'area' }],
      Object.assign({ ciclo_id: CIC }, a || {}), async v => { v.estado = v.fecha_real ? 'REALIZADA' : 'PROGRAMADA'; await C.guardar('pamec_auditorias', v); await cargar(); V.eval(); }, { pie: v => C.archivoPie('PAMEC/AUDITORIAS', 'informe_ruta', v.informe_ruta), borrar: a && a.id ? async () => { await C.borrar('pamec_auditorias', a.id); await cargar(); V.eval(); } : null });
    p.querySelector('[data-na]').onclick = () => edA(null);
    p.querySelectorAll('[data-au]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; edA(D.au.find(a => a.id == b.dataset.au)); });
  };

  /* ===== 9. aprendizaje organizacional ===== */
  V.apre = async function () {
    const html = '<p class="muted" style="font-size:13px">Al final del ciclo: qué iniciativas funcionaron, qué resultados dieron y cómo se estandarizaron (protocolo, formato o capacitación). Con esto se cierra el ciclo y se arma el siguiente.</p>' +
      (D.ap.map(a => '<div class="cb-r" style="--c:' + COL.verde + '" data-ap="' + a.id + '"><b>' + E(a.iniciativa) + '</b><small>Práctica: ' + E(a.practica || '—') + ' · inicial ' + E(a.medicion_inicial || '—') + ' · resultado: ' + E(a.resultados || '—') + '</small><small>💡 ' + E(a.aprendizaje || '') + (a.estandarizado_en ? ' · estandarizado en ' + E(a.estandarizado_en) : '') + '</small></div>').join('') || '<p class="muted">Sin iniciativas documentadas.</p>') +
      '<div class="cb-row" style="margin-top:10px">' + (D.c.estado !== 'CERRADO' ? '<button type="button" class="btn sec peq" data-cerrar>🔒 Cerrar el ciclo</button>' : '<span class="muted">Ciclo cerrado.</span>') + '<button type="button" class="btn sec peq" data-sig>➡ Crear el ciclo siguiente</button></div>';
    const p = C.pagina(ID, '9️⃣ Aprendizaje organizacional', html, '<button type="button" class="btn peq" data-n>+ Iniciativa</button>', atras);
    const ed = a => C.ficha('Iniciativa implementada', [{ k: 'practica', l: 'Práctica o proceso impactado', t: 'lista', o: pri().map(i => [String(i.item).slice(0, 120), String(i.item).slice(0, 120)]).concat([['Otro', 'Otro']]) }, { k: 'medicion_inicial', l: 'Medición inicial', t: 'texto' }, { k: 'iniciativa', l: 'Nombre de la iniciativa', t: 'texto', req: true }, { k: 'objetivo', l: 'Objetivo', t: 'area' }, { k: 'descripcion', l: 'Descripción', t: 'area' }, { k: 'resultados', l: 'Resultados obtenidos', t: 'area' }, { k: 'aprendizaje', l: 'Aprendizaje organizacional', t: 'area', req: true }, { k: 'estandarizado_en', l: '¿Dónde quedó estandarizado? (protocolo, formato, capacitación)', t: 'texto' }, { k: 'fecha_cierre', l: 'Fecha de cierre', t: 'fecha' }],
      Object.assign({ ciclo_id: CIC }, a || {}), async v => { await C.guardar('pamec_aprendizaje', v); await cargar(); V.apre(); }, { borrar: a && a.id ? async () => { await C.borrar('pamec_aprendizaje', a.id); await cargar(); V.apre(); } : null });
    p.querySelector('[data-n]').onclick = () => ed(null);
    p.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => ed(D.ap.find(a => a.id == b.dataset.ap)));
    if (p.querySelector('[data-cerrar]')) p.querySelector('[data-cerrar]').onclick = async () => { if (!D.ap.length && !confirm('No hay aprendizaje documentado. ¿Cerrar igual?')) return; await C.guardar('pamec_ciclos', { id: CIC, estado: 'CERRADO' }); await cargar(); V.apre(); };
    p.querySelector('[data-sig]').onclick = () => ciclo(null);
  };

  async function informe() {
    const c = D.c, S = pasos(), N = sns(S), P = await C.pdf('Informe del PAMEC', c.nombre + ' · ' + fch(c.desde) + ' a ' + fch(c.hasta));
    P.txt('Enfoque: ' + (c.enfoque || '') + '. ' + (c.alcance || ''), 9.5); if (c.equipo && c.equipo.length) P.txt('Equipo: ' + c.equipo.map(x => x.nombre + ' (' + x.cargo + ')').join(', '));
    P.txt('Ruta crítica', 11, true); P.tabla(['Paso', 'Avance', 'Detalle'], S.map(x => [x.n + '. ' + x.t, x.p + '%', x.x]));
    P.txt('Lista de chequeo DTSC (Circular 012/2016)', 11, true); P.tabla(['Criterio', 'Resultado'], N.map(x => [x[0], x[1] ? 'SÍ' : 'NO']));
    const Pr = pri(); if (Pr.length) { P.txt('Procesos priorizados, calidad esperada y resultados', 11, true); P.tabla(['Práctica', 'R×C×V', 'Meta', 'Inicial', 'Final', 'Acciones'], Pr.map(i => [String(i.item).slice(0, 90), tot(i) || '', i.meta != null ? i.meta + '%' : '', i.linea_base != null ? i.linea_base + '%' : '', i.medicion_final != null ? i.medicion_final + '%' : '', acDe(i).filter(a => a.estado === 'CERRADA').length + '/' + acDe(i).length])); }
    if (D.ac.length) { P.txt('Plan de acción', 11, true); P.tabla(['Acción', 'Responsable', 'Fecha', 'Estado'], D.ac.map(a => [a.accion, a.responsable || '', fch(a.fecha_limite), (a.estado || '') + ' ' + (a.avance || 0) + '%'])); }
    if (D.au.length) { P.txt('Auditorías internas', 11, true); P.tabla(['Tema', 'Planeada', 'Realizada', 'Hallazgos'], D.au.map(a => [a.tema, fch(a.fecha_plan), fch(a.fecha_real), a.hallazgos || ''])); }
    if (D.ap.length) { P.txt('Aprendizaje organizacional', 11, true); P.tabla(['Iniciativa', 'Resultados', 'Aprendizaje'], D.ap.map(a => [a.iniciativa, a.resultados || '', a.aprendizaje || ''])); }
    if (c.importado) P.txt('Nota: este ciclo fue importado del Drive y está por revisar. ' + (c.nota || ''), 8.5, false, [120, 60, 0]);
    P.guardar('Informe_PAMEC_' + String(c.desde).slice(0, 7) + '.pdf');
  }

  C.tile({ k: 'pamec', orden: 4, ico: '🔁', t: 'PAMEC de punta a punta', sub: 'Autoevaluación, priorización, plan, indicadores y aprendizaje', color: '#c56a12', fn: () => window.pamEntrar(),
    cuenta: async () => { const r = await sb.from('pamec_ciclos').select('nombre,reporte_sns,importado').neq('estado', 'CERRADO').order('desde', { ascending: false }).limit(1); const c = (r.data || [])[0]; if (!c) return 'Sin ciclo'; const d = dias(c.reporte_sns); return (c.importado ? 'Importado, por revisar' : 'En curso') + (d != null && d >= 0 ? ' · reporte en ' + d + ' d' : ''); } });
})();
