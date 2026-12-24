/* AMI SALUD 360 Nube · MANTENIMIENTO LOCATIVO Y PLAN ANUAL DE EQUIPOS (v318 · 24 dic 2026)
   Res. 3100/2019, estándares de infraestructura y dotación: plan anual con cronograma, órdenes de trabajo y soportes.
   NO duplica: los equipos biomédicos y sus fechas salen de eq_equipos/eq_eventos (módulo Equipos biomédicos) y el cronograma
   de infraestructura 2027 ya cargado sale de q_documentos (id 13) y de sus tareas q_tareas INF27-*.
   Nuevo: mto_plan (otras actividades del plan: extintores, tanques, fumigación, eléctrico, aires…) y mto_ordenes (órdenes de trabajo
   con foto de antes y después; las puede abrir servicios generales). */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, sumaMeses, MESES, COL } = OB;
    const ESC = ['SERVICIOS GENERALES'];
    const CATS = [['EXTINTORES', '🧯 Extintores', 'Recarga anual y revisión mensual'], ['TANQUES', '💧 Tanques de agua', 'Lavado y desinfección cada 6 meses'], ['FUMIGACION', '🪳 Control de plagas', 'Según el contrato (trimestral o semestral)'], ['ELECTRICO', '⚡ Red eléctrica y planta', 'Revisión anual de tableros y tomas'], ['AIRES', '❄️ Aires y ventilación', 'Limpieza de filtros'], ['LOCATIVO', '🏠 Locativo', 'Pintura, puertas, techos, baños'], ['METROLOGIA', '📏 Metrología', 'Termohigrómetros, básculas, tensiómetros'], ['OTRO', '🔧 Otro', '']];
    const SUG = [['EXTINTORES', 'Recarga anual de extintores', 1], ['EXTINTORES', 'Inspección mensual de extintores (presión, sello, ubicación)', 0], ['TANQUES', 'Lavado y desinfección de tanques (1.er semestre)', 3], ['TANQUES', 'Lavado y desinfección de tanques (2.º semestre)', 9], ['FUMIGACION', 'Control integrado de plagas', 2], ['ELECTRICO', 'Revisión de tableros eléctricos y polo a tierra', 5], ['AIRES', 'Limpieza de filtros de aires acondicionados', 4], ['METROLOGIA', 'Calibración de termohigrómetros', 6]];
    const D = {};
    async function cargar() {
      const [e, ev, inf, doc, p, o] = await Promise.all([OB.tablaSuave('eq_equipos', 'nombre'), OB.tablaSuave('eq_eventos', 'fecha desc'), OB.tablaSuave('q_tareas', 'fecha_limite', q => q.like('ref', 'INF27-%')), OB.tablaSuave('q_documentos', null, q => q.eq('id', 13)), OB.tablaSuave('mto_plan', 'anio,mes,id'), OB.tablaSuave('mto_ordenes', 'fecha desc')]);
      Object.assign(D, { e: e.filter(x => x.estado !== 'DADO DE BAJA'), ev, inf, doc: doc[0], p, o });
    }
    /* fechas de mantenimiento/calibración de cada equipo que caen en el año Y */
    function equiposAnio(Y) {
      const L = [];
      D.e.forEach(x => {
        const add = (tipo, prox, ult, freq) => {
          const fechas = new Set(); if (prox && prox.slice(0, 4) == Y) fechas.add(prox);
          if (freq && (ult || prox)) { let f = ult || prox, k = 0; while (k++ < 300 && f.slice(0, 4) <= String(Y)) { if (f.slice(0, 4) == Y) fechas.add(f); f = sumaMeses(f, freq); } }
          fechas.forEach(f => { const re = tipo === 'CAL' ? /calib/i : /mant/i, hecho = D.ev.some(v => v.equipo_id === x.id && re.test(v.tipo || '') && String(v.fecha).slice(0, 7) === f.slice(0, 7)) || (ult && ult.slice(0, 7) === f.slice(0, 7) && dias(ult) <= 0); L.push({ eq: x, tipo, fecha: f, hecho }); });
        };
        add('MANT', x.proximo_mant, x.ultimo_mant, x.frecuencia_mant);
        if (x.requiere_calibracion) add('CAL', x.proxima_calib, x.ultima_calib, x.frecuencia_calib);
      });
      return L.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }
    function cumplimiento(Y) {
      const hoyS = hoy(), E1 = equiposAnio(Y).filter(x => x.fecha <= hoyS), I = D.inf.filter(t => t.fecha_limite && t.fecha_limite.slice(0, 4) == Y && t.fecha_limite <= hoyS), P = D.p.filter(p => p.anio == Y && p.mes && (Y + '-' + String(p.mes).padStart(2, '0') + '-28') <= hoyS);
      const tot = E1.length + I.length + P.length, ok = E1.filter(x => x.hecho).length + I.filter(t => t.estado === 'CUMPLIDA').length + P.filter(p => p.estado === 'EJECUTADA').length;
      return { tot, ok, pct: tot ? Math.round(100 * ok / tot) : null };
    }
    function resumen() {
      return cargar().then(() => {
        const Y = Number(hoy().slice(0, 4)), al = [];
        equiposAnio(Y).concat(equiposAnio(Y + 1)).filter(x => !x.hecho && dias(x.fecha) <= 15 && dias(x.fecha) >= -60).slice(0, 6).forEach(x => al.push({ c: dias(x.fecha) < 0 ? 'rojo' : 'amar', t: (x.tipo === 'CAL' ? 'Calibración' : 'Mantenimiento') + ' de ' + x.eq.nombre + ' ' + (dias(x.fecha) < 0 ? 'atrasado (' : '(') + fch(x.fecha) + ')', vista: 'plan' }));
        D.inf.filter(t => t.estado !== 'CUMPLIDA' && t.fecha_limite && dias(t.fecha_limite) < 0).slice(0, 4).forEach(t => al.push({ c: 'amar', t: 'Locativo atrasado: ' + t.titulo, vista: 'plan' }));
        const oa = D.o.filter(o => o.estado !== 'CERRADA'); if (oa.length) al.push({ c: oa.some(o => o.prioridad === 'ALTA') ? 'rojo' : 'amar', t: oa.length + ' órdenes de trabajo abiertas', vista: 'ordenes' });
        if (!D.p.some(p => p.anio == Y || p.anio == Y + 1)) al.push({ c: 'info', t: 'Agregue al plan anual extintores, tanques, fumigación y red eléctrica', vista: 'plan' });
        const r = al.filter(x => x.c === 'rojo').length, C = cumplimiento(Y);
        return { txt: (C.pct == null ? '' : C.pct + '% del plan · ') + (r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día'), c: r ? COL.rojo : al.filter(a => a.c !== 'info').length ? COL.amar : COL.verde, alertas: al };
      });
    }
    function edPlan(p, Y) {
      if (!OB.escribe()) return T('Solo gerencia y calidad editan el plan.');
      OB.ficha(p ? p.actividad : 'Actividad del plan ' + Y, [{ k: 'categoria', l: '¿De qué es?', t: 'op', req: true, o: CATS }, { k: 'actividad', l: 'Actividad', t: 'texto', req: true }, { k: 'mes', l: 'Mes programado', t: 'lista', req: true, o: MESES.map((m, i) => [i + 1, m]) }, { k: 'frecuencia', l: 'Frecuencia', t: 'op', def: 'ANUAL', o: [['MENSUAL', 'Mensual'], ['TRIMESTRAL', 'Trimestral'], ['SEMESTRAL', 'Semestral'], ['ANUAL', 'Anual'], ['UNICA', 'Una sola vez']] }, { k: 'proveedor', l: 'Proveedor o quién lo hace', t: 'texto' }, { k: 'responsable', l: 'Responsable en la IPS', t: 'texto' },
        { k: 'estado', l: 'Estado', t: 'op', def: 'PROGRAMADA', o: [['PROGRAMADA', 'Programada'], ['EJECUTADA', 'Ejecutada'], ['NO SE HIZO', 'No se hizo']] }, { k: 'fecha_ejecucion', l: 'Fecha en que se hizo', t: 'fecha', def: hoy(), si: v => v.estado === 'EJECUTADA' }, { k: 'nota', l: 'Nota', t: 'area' }],
        p || { anio: Y }, async v => { v.anio = v.anio || Y; v.mes = Number(v.mes); await OB.guardar('mto_plan', v); OB.refrescar(); }, { pie: v => OB.archivoPie('MTO/PLAN', 'evidencia_ruta', v.evidencia_ruta, 'Certificado, factura o foto'), borrar: p ? async v => { await OB.borrar('mto_plan', v.id); OB.refrescar(); } : null });
    }
    function edOrden(o) {
      if (!OB.escribe(ESC)) return T('Solo gerencia, calidad y servicios generales.');
      OB.ficha(o ? 'Orden de trabajo #' + o.id : 'Nueva orden de trabajo', [{ k: 'descripcion', l: '¿Qué está dañado o qué hay que hacer?', t: 'area', req: true }, { k: 'area', l: '¿Dónde?', t: 'texto', ph: 'Consultorio 1, baño de pacientes, laboratorio…' }, { k: 'equipo_id', l: '¿Es un equipo biomédico? (opcional)', t: 'lista', o: D.e.map(e => [e.id, e.nombre + (e.codigo ? ' · ' + e.codigo : '')]) }, { k: 'tipo', l: 'Tipo', t: 'op', def: 'CORRECTIVO', o: [['CORRECTIVO', 'Correctivo (se dañó)'], ['PREVENTIVO', 'Preventivo (programado)'], ['MEJORA', 'Mejora o adecuación']] }, { k: 'prioridad', l: 'Prioridad', t: 'op', def: 'MEDIA', o: [['ALTA', 'Alta: afecta la atención o la seguridad'], ['MEDIA', 'Media'], ['BAJA', 'Baja']] }, { k: 'fecha', l: 'Fecha de la solicitud', t: 'fecha', def: hoy() }, { k: 'asignado', l: '¿Quién lo arregla?', t: 'texto' },
        { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTA', o: [['ABIERTA', 'Abierta'], ['EN PROCESO', 'En proceso'], ['CERRADA', 'Cerrada (ya quedó)']] }, { k: 'trabajo', l: '¿Qué se hizo?', t: 'area', si: v => v.estado === 'CERRADA' }, { k: 'fecha_cierre', l: 'Fecha de cierre', t: 'fecha', def: hoy(), si: v => v.estado === 'CERRADA' }, { k: 'costo', l: 'Costo (opcional)', t: 'num', si: v => v.estado === 'CERRADA' }, { k: 'recibido_por', l: '¿Quién recibió a satisfacción?', t: 'texto', si: v => v.estado === 'CERRADA' }],
        o || {}, async v => { v.equipo_id = v.equipo_id ? Number(v.equipo_id) : null; await OB.guardar('mto_ordenes', v); OB.refrescar(); }, { pie: v => OB.archivoPie('MTO/ORDENES', 'antes_ruta', v.antes_ruta, 'Foto de antes') + OB.archivoPie('MTO/ORDENES', 'despues_ruta', v.despues_ruta, 'Foto de después o soporte'), borrar: o && OB.escribe() ? async v => { await OB.borrar('mto_ordenes', v.id); OB.refrescar(); } : null });
    }
    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const Y = Number(hoy().slice(0, 4)), C = cumplimiento(Y), C2 = cumplimiento(Y + 1), oa = D.o.filter(o => o.estado !== 'CERRADA');
      s.innerHTML = OB.marco('🛠 Mantenimiento y plan anual',
        '<p class="muted" style="margin-top:0">Un solo cronograma: equipos biomédicos (del módulo Equipos), infraestructura (cronograma 2027 ya cargado) y las demás actividades. Las órdenes de trabajo las puede abrir servicios generales.</p>' +
        '<div class="ob-kpi"><div><b>' + (C.pct == null ? '—' : C.pct + '%') + '</b><small>Cumplimiento del plan ' + Y + ' (' + C.ok + '/' + C.tot + ')</small></div><div><b>' + equiposAnio(Y + 1).length + '</b><small>Mantenimientos y calibraciones ' + (Y + 1) + '</small></div><div><b>' + D.inf.length + '</b><small>Actividades locativas 2027</small></div><div><b style="color:' + (oa.length ? COL.amar : COL.verde) + '">' + oa.length + '</b><small>Órdenes abiertas</small></div></div>' +
        '<div class="ob-f"><button data-ir="mto:plan:' + (hoy().slice(5, 7) === '12' ? Y + 1 : Y) + '">📅 Plan anual</button><button data-ir="mto:ordenes">🧰 Órdenes de trabajo</button>' + (window.eqVista ? '<button data-eq>🩺 Equipos biomédicos</button>' : '') + (OB.escribe(ESC) ? '<button data-no>+ Orden de trabajo</button>' : '') + '</div>' +
        (D.doc ? '<div class="ob-r" style="--c:' + COL.azul + ';cursor:default"><b>📁 ' + E(D.doc.nombre) + '</b><small>En Calidad › Papeles de la empresa · vence ' + fch(D.doc.vence) + ' ' + OB.btnArch(D.doc.ruta || D.doc.url, 'Ver cronograma') + '</small></div>' : '') +
        '<h3 class="ob-sec">⏳ Lo próximo (60 días)</h3>' + proximo(60));
      const eq = s.querySelector('[data-eq]'); if (eq) eq.onclick = () => { try { window.eqVista(); } catch (e) { T('Abra Equipos biomédicos desde Calidad.'); } };
      const no = s.querySelector('[data-no]'); if (no) no.onclick = () => edOrden(null);
    };
    function items(Y) {
      const L = [];
      equiposAnio(Y).forEach(x => L.push({ f: x.fecha, m: +x.fecha.slice(5, 7), t: (x.tipo === 'CAL' ? '📏 Calibración: ' : '🩺 Mantenimiento: ') + x.eq.nombre, sub: x.eq.proveedor_mant || x.eq.proveedor || '', ok: x.hecho, src: 'eq' }));
      D.inf.filter(t => t.fecha_limite && t.fecha_limite.slice(0, 4) == Y).forEach(t => L.push({ f: t.fecha_limite, m: +t.fecha_limite.slice(5, 7), t: '🏠 ' + t.titulo, sub: t.responsable || 'Cronograma de infraestructura', ok: t.estado === 'CUMPLIDA', src: 'inf' }));
      D.p.filter(p => p.anio == Y).forEach(p => L.push({ f: Y + '-' + String(p.mes || 12).padStart(2, '0') + '-28', m: p.mes || 12, t: ((CATS.find(c => c[0] === p.categoria) || ['', '🔧'])[1].split(' ')[0]) + ' ' + p.actividad, sub: [p.proveedor, p.frecuencia].filter(Boolean).join(' · '), ok: p.estado === 'EJECUTADA', no: p.estado === 'NO SE HIZO', src: 'p', id: p.id }));
      return L.sort((a, b) => a.f.localeCompare(b.f));
    }
    function chip(x) { const c = x.ok ? COL.verde : x.no ? COL.gris : dias(x.f) < 0 ? COL.rojo : dias(x.f) <= 15 ? COL.amar : COL.azul; return '<span class="ob-chip" style="--c:' + c + '"' + (x.src === 'p' ? ' data-p="' + x.id + '"' : '') + '>' + (x.ok ? '✔ ' : '') + E(x.t) + (x.sub ? '<br><small class="muted">' + E(x.sub) + '</small>' : '') + '</span>'; }
    function proximo(n) { const Y = Number(hoy().slice(0, 4)), L = items(Y).concat(items(Y + 1)).filter(x => !x.ok && !x.no && dias(x.f) <= n && dias(x.f) >= -90); return L.length ? L.map(x => '<div class="ob-r" style="--c:' + (dias(x.f) < 0 ? COL.rojo : COL.amar) + ';cursor:default"><span class="ob-pill">' + fch(x.f) + '</span><b>' + E(x.t) + '</b><small>' + E(x.sub) + '</small></div>').join('') : '<p class="muted">Nada pendiente en los próximos ' + n + ' días.</p>'; }
    V.plan = async function (s, arg) {
      await cargar();
      const Y = arg ? +arg : Number(hoy().slice(0, 4)), L = items(Y);
      s.innerHTML = OB.marco('📅 Plan anual de mantenimiento ' + Y, '<div class="ob-f ob-noprint"><button data-ir="mto:plan:' + (Y - 1) + '">⬅ ' + (Y - 1) + '</button><button class="on">' + Y + '</button><button data-ir="mto:plan:' + (Y + 1) + '">' + (Y + 1) + ' ➡</button>' + (OB.escribe() ? '<button data-np>+ Actividad</button><button data-sug>✨ Agregar las básicas (extintores, tanques, plagas…)</button>' : '') + '<button data-imp>🖨 Imprimir</button></div>' +
        '<p class="muted">🩺 equipos biomédicos (se registran en su módulo) · 🏠 infraestructura (tareas INF27) · demás actividades: tóquelas para marcarlas ejecutadas con su soporte.</p>' +
        '<div class="ob-cal">' + MESES.map((m, i) => { const M = L.filter(x => x.m === i + 1); return '<div class="ob-mes"><h4>' + m + ' <small class="muted">(' + M.length + ')</small></h4>' + (M.length ? M.map(chip).join('') : '<small class="muted">—</small>') + '</div>'; }).join('') + '</div>');
      const np = s.querySelector('[data-np]'); if (np) np.onclick = () => edPlan(null, Y);
      const sg = s.querySelector('[data-sug]'); if (sg) sg.onclick = async () => { const nuevos = SUG.filter(x => !D.p.some(p => p.anio == Y && p.actividad === x[1])); if (!nuevos.length) return T('Ya están todas.'); if (!confirm('Se agregarán ' + nuevos.length + ' actividades básicas al plan ' + Y + ' como «programadas». Luego ajuste el mes y el proveedor.')) return; const r = await sb.from('mto_plan').insert(nuevos.map(x => ({ anio: Y, categoria: x[0], actividad: x[1], mes: x[2] || null, frecuencia: x[2] === 0 ? 'MENSUAL' : /semestre/.test(x[1]) ? 'SEMESTRAL' : 'ANUAL', estado: 'PROGRAMADA', por: OB.quien() }))); if (r.error) return T('No se pudo: ' + r.error.message); T('✓ Agregadas'); OB.refrescar(); };
      s.querySelector('[data-imp]').onclick = () => window.print();
      s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => edPlan(D.p.find(p => p.id == b.dataset.p), Y));
    };
    V.ordenes = async function (s) {
      await cargar();
      const L = D.o.slice().sort((a, b) => (a.estado === 'CERRADA') - (b.estado === 'CERRADA'));
      s.innerHTML = OB.marco('🧰 Órdenes de trabajo (' + L.length + ')', (OB.escribe(ESC) ? '<button class="btn" data-no>+ Orden de trabajo</button>' : '') +
        (L.length ? L.map(o => { const c = o.estado === 'CERRADA' ? COL.verde : o.prioridad === 'ALTA' ? COL.rojo : COL.amar, eq = D.e.find(e => e.id === o.equipo_id); return '<div class="ob-r" style="--c:' + c + '" data-o="' + o.id + '"><span class="ob-pill">' + E(o.estado) + ' · ' + E(o.prioridad || '') + '</span><b>#' + o.id + ' · ' + E(String(o.descripcion).slice(0, 100)) + '</b><small>' + fch(o.fecha) + ' · ' + E([o.area, eq ? eq.nombre : '', o.tipo, o.asignado ? '👤 ' + o.asignado : ''].filter(Boolean).join(' · ')) + (o.fecha_cierre ? ' · cerrada ' + fch(o.fecha_cierre) : '') + '</small>' + OB.btnArch(o.antes_ruta, 'Antes') + OB.btnArch(o.despues_ruta, 'Después') + '</div>'; }).join('') : '<div class="ob-al info" style="cursor:default">Sin órdenes de trabajo.</div>'));
      const no = s.querySelector('[data-no]'); if (no) no.onclick = () => edOrden(null);
      s.querySelectorAll('[data-o]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; edOrden(D.o.find(o => o.id == b.dataset.o)); });
    };
    OB.mod({ id: 'mto', orden: 8, ico: '🛠', nom: 'Mantenimiento y plan anual', corto: 'Mantenimiento', desc: 'Cronograma de equipos e infraestructura, órdenes de trabajo', roles: ['SERVICIOS GENERALES'], resumen, vistas: V });
  }
})();
