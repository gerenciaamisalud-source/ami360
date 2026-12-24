/* AMI SALUD 360 Nube · ATENCIÓN AL USUARIO Y PARTICIPACIÓN SOCIAL (v318 · 24 dic 2026)
   Res. 2063/2017 (Política de Participación Social en Salud, 5 ejes); Decreto 780/2016 (alianzas o asociaciones de usuarios);
   Ley 1755/2015 (PQRS: 15 días hábiles). Completa el SIAU sin duplicar el PQRS: lee ami360.pqrs (buzón ya existente, se maneja en «Calidad»)
   y las encuestas. Tablas nuevas: au_grupos (asociación/alianza), au_reuniones (actas), au_plan (plan anual por ejes), au_socializacion
   (constancias: derechos y deberes, apertura del buzón, rendición de cuentas). */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, sumaMeses, COL } = OB;
    const EJES = [['1. Fortalecimiento institucional', 'Recursos, capacitación del personal y espacios para la participación'], ['2. Empoderamiento de la ciudadanía', 'Formar a los usuarios en derechos, deberes y en cómo participar'], ['3. Impulso a la cultura de la salud', 'Educación en salud, autocuidado y prevención con la comunidad'], ['4. Control social en salud', 'Veedurías, rendición de cuentas y seguimiento por los usuarios'], ['5. Gestión y garantía en salud con participación en las decisiones', 'Que la voz del usuario (PQRS, encuesta, asociación) cambie decisiones']];
    const TEMAS = [['Derechos y deberes de los pacientes', 'Carta de derechos y deberes socializada (Res. 4343/2012)'], ['Apertura del buzón de sugerencias', 'Acta de apertura del buzón con testigos'], ['Rendición de cuentas a los usuarios', 'Informe de gestión presentado a la comunidad'], ['Socialización de PQRS e informe de satisfacción', 'Resultados del trimestre a la asociación de usuarios'], ['Política de participación social', 'Dar a conocer la PPSS y cómo participar'], ['Otro', '']];
    const D = {};
    async function cargar() {
      const [g, r, p, so, pq, en] = await Promise.all([OB.tablaSuave('au_grupos', 'id'), OB.tablaSuave('au_reuniones', 'fecha desc'), OB.tablaSuave('au_plan', 'anio desc,fecha'), OB.tablaSuave('au_socializacion', 'fecha desc'),
        OB.tablaSuave('pqrs', 'creado desc', q => q.gte('creado', (Number(hoy().slice(0, 4)) - 1) + '-01-01')), sb.from('encuestas_satisfaccion').select('id', { count: 'exact', head: true }).gte('fecha', hoy().slice(0, 4) + '-01-01').then(x => x.count || 0, () => 0)]);
      Object.assign(D, { g, r, p, so, pq, en });
    }
    const trim = f => { const d = String(f || '').slice(0, 10); return d ? d.slice(0, 4) + '-T' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1) : ''; };
    function pqrsTrim(t) {
      const L = D.pq.filter(x => trim(x.creado) === t), resp = L.filter(x => x.respondida_en), aTiempo = resp.filter(x => !x.vence || String(x.respondida_en).slice(0, 10) <= x.vence);
      const ab = L.filter(x => !x.respondida_en && ['CERRADA', 'RESPONDIDA'].indexOf(x.estado) < 0), venc = ab.filter(x => x.vence && dias(x.vence) < 0);
      const tipos = {}; L.forEach(x => tipos[x.tipo || 'Sin tipo'] = (tipos[x.tipo || 'Sin tipo'] || 0) + 1);
      return { n: L.length, resp: resp.length, aTiempo: aTiempo.length, ab: ab.length, venc: venc.length, tipos, pct: resp.length ? Math.round(100 * aTiempo.length / resp.length) : null };
    }
    function asoc() { return D.g.find(x => /ASOCIACI/i.test(x.tipo)) || D.g[0]; }
    function proxReunion(g) { const R = D.r.filter(r => r.grupo_id === g.id); const u = R[0]; return { u, p: u ? sumaMeses(u.fecha, g.periodicidad_meses || 3) : null }; }

    function resumen() {
      return cargar().then(() => {
        const a = asoc(), al = [], Y = hoy().slice(0, 4);
        if (!a || a.estado === 'POR CONFORMAR') al.push({ c: 'rojo', t: 'Falta conformar la asociación (o alianza) de usuarios con su acta (Decreto 780/2016).' });
        else { const x = proxReunion(a); if (!x.u || dias(x.p) < 0) al.push({ c: 'amar', t: 'Reunión de la asociación de usuarios pendiente' + (x.p ? ' (tocaba ' + fch(x.p) + ')' : '') }); if (a.vigente_hasta && dias(a.vigente_hasta) < 30) al.push({ c: dias(a.vigente_hasta) < 0 ? 'rojo' : 'amar', t: 'El periodo de la asociación de usuarios vence el ' + fch(a.vigente_hasta) }); }
        if (!D.p.some(p => String(p.anio) === Y || String(p.anio) === String(+Y + 1))) al.push({ c: 'amar', t: 'Falta el plan anual de participación social (5 ejes de la Res. 2063/2017).', vista: 'plan' });
        if (!D.so.some(x => /Derechos/i.test(x.tema) && x.fecha >= Y + '-01-01')) al.push({ c: 'amar', t: 'No hay constancia este año de la socialización de derechos y deberes.', vista: 'social' });
        const pv = D.pq.filter(x => !x.respondida_en && x.vence && dias(x.vence) < 0 && ['CERRADA', 'RESPONDIDA'].indexOf(x.estado) < 0).length; if (pv) al.push({ c: 'rojo', t: pv + ' PQRS vencidas sin respuesta (15 días hábiles, Ley 1755/2015)', vista: 'pqrs' });
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }

    function edGrupo(g) {
      OB.ficha(g ? (g.nombre || g.tipo) : 'Asociación o alianza de usuarios', [
        { k: 'tipo', l: '¿Qué es?', t: 'op', req: true, o: [['ASOCIACION DE USUARIOS', 'Asociación de usuarios', 'Usuarios de la IPS organizados (Decreto 780/2016)'], ['ALIANZA DE USUARIOS', 'Alianza de usuarios', 'Unión con usuarios de otras instituciones'], ['OTRO', 'Otro espacio de participación', 'Veeduría, comité de ética con usuarios, COPACOS…']] },
        { k: 'nombre', l: 'Nombre', t: 'texto', def: 'Asociación de Usuarios AMI SALUD IPS' },
        { k: 'estado', l: 'Estado', t: 'op', def: 'POR CONFORMAR', o: [['POR CONFORMAR', 'Por conformar'], ['CONFORMADA', 'Conformada y activa'], ['VENCIDA', 'Periodo vencido']] },
        { k: 'conformada', l: 'Fecha del acta de conformación', t: 'fecha', si: v => v.estado !== 'POR CONFORMAR' },
        { k: 'vigente_hasta', l: '¿Hasta cuándo va el periodo?', t: 'fecha', ay: 'Según los estatutos (normalmente 2 años).', si: v => v.estado !== 'POR CONFORMAR', def: v => v.conformada ? sumaMeses(v.conformada, 24) : null },
        { k: 'periodicidad_meses', l: '¿Cada cuánto se reúnen?', t: 'op', def: 3, o: [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses']] },
        { k: 'integrantes', l: 'Integrantes (uno por renglón: nombre · cargo)', t: 'area', ay: 'Ej.: Presidente, secretario, vocales y el representante de la IPS.' },
        { k: 'nota', l: 'Nota', t: 'area' }
      ], g || {}, async v => { await OB.guardar('au_grupos', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PARTSOC/GRUPOS', 'acta_ruta', v.acta_ruta, 'Acta de conformación y estatutos'), borrar: g ? async v => { await OB.borrar('au_grupos', v.id); OB.refrescar(); } : null });
    }
    function edReunion(gid, r) {
      OB.ficha('Reunión y acta', [{ k: 'fecha', l: 'Fecha de la reunión', t: 'fecha', req: true, def: hoy() }, { k: 'tipo', l: 'Tipo', t: 'op', def: 'ORDINARIA', o: [['ORDINARIA', 'Ordinaria'], ['EXTRAORDINARIA', 'Extraordinaria']] }, { k: 'asistentes', l: '¿Cuántas personas asistieron?', t: 'num' }, { k: 'temas', l: 'Temas tratados', t: 'area', def: 'Lectura del acta anterior\nInforme de PQRS y satisfacción del trimestre\nPropuestas de los usuarios\nCompromisos' }, { k: 'compromisos', l: 'Compromisos (uno por renglón)', t: 'area' }],
        r || { grupo_id: gid }, async v => { v.grupo_id = gid; await OB.guardar('au_reuniones', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PARTSOC/ACTAS', 'acta_ruta', v.acta_ruta, 'Acta firmada y lista de asistencia'), borrar: r ? async v => { await OB.borrar('au_reuniones', v.id); OB.refrescar(); } : null });
    }

    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const Y = hoy().slice(0, 4), a = asoc(), tA = trim(hoy()), P = pqrsTrim(tA), plan = D.p.filter(p => String(p.anio) === Y), hechas = plan.filter(p => p.estado === 'CUMPLIDA').length;
      const gr = D.g.map(g => { const x = proxReunion(g), col = g.estado === 'POR CONFORMAR' ? COL.rojo : !x.u || dias(x.p) < 0 ? COL.amar : COL.verde, R = D.r.filter(r => r.grupo_id === g.id);
        return '<div class="card" style="border-left:6px solid ' + col + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:17px;flex:1">' + E(g.nombre || g.tipo) + '</b><span class="ob-pill" style="--c:' + col + ';float:none">' + E(g.estado) + '</span></div>' +
          '<small class="muted">' + (g.conformada ? 'Conformada ' + fch(g.conformada) + ' · periodo hasta ' + fch(g.vigente_hasta) + ' · ' : '') + 'Reunión cada ' + (g.periodicidad_meses || 3) + ' mes(es) · ' + (x.u ? 'última ' + fch(x.u.fecha) + ' · próxima ' + fch(x.p) : 'sin actas') + '</small>' +
          (g.integrantes ? '<p style="font-size:13.5px;margin:6px 0;white-space:pre-line">' + E(g.integrantes) + '</p>' : '') + OB.btnArch(g.acta_ruta, 'Acta de conformación') +
          (OB.escribe() ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn peq" data-reu="' + g.id + '">+ Reunión y acta</button><button class="btn sec peq" data-eg="' + g.id + '">✏️ Datos e integrantes</button></div>' : '') +
          R.slice(0, 5).map(r => '<div class="ob-r" style="--c:' + COL.azul + '" data-r="' + r.id + '"><b>' + fch(r.fecha) + ' · ' + E(r.tipo || '') + (r.asistentes ? ' · ' + r.asistentes + ' asistentes' : '') + '</b><small>' + E(String(r.temas || '').replace(/\n/g, ' · ').slice(0, 140)) + '</small>' + OB.btnArch(r.acta_ruta, 'Acta') + '</div>').join('') + '</div>'; }).join('');
      s.innerHTML = OB.marco('🤝 Atención al usuario y participación social',
        '<p class="muted" style="margin-top:0">SIAU completo: asociación de usuarios con sus actas, plan anual de participación social (Res. 2063/2017), constancias de socialización e informe trimestral de PQRS. El buzón PQRS sigue en «Calidad».</p>' +
        '<div class="ob-kpi"><div><b style="color:' + (a && a.estado === 'CONFORMADA' ? COL.verde : COL.rojo) + '">' + E(a ? a.estado : 'NO EXISTE') + '</b><small>Asociación de usuarios</small></div><div><b>' + hechas + ' / ' + plan.length + '</b><small>Plan de participación ' + Y + '</small></div><div><b>' + D.so.filter(x => x.fecha >= Y + '-01-01').length + '</b><small>Socializaciones ' + Y + '</small></div><div><b>' + P.n + '</b><small>PQRS del trimestre · ' + (P.pct == null ? '—' : P.pct + '% a tiempo') + '</small></div><div><b>' + D.en + '</b><small>Encuestas ' + Y + '</small></div></div>' +
        '<div class="ob-f"><button data-ir="partsoc:plan">🗓 Plan anual (5 ejes)</button><button data-ir="partsoc:social">📣 Socializaciones y constancias</button><button data-ir="partsoc:pqrs">📊 Informe trimestral de PQRS</button><button data-irmenu="calidad">📮 Ir al buzón PQRS</button></div>' +
        '<h3 class="ob-sec">👥 Asociación y espacios de participación</h3>' + (gr || '<div class="ob-al rojo" style="cursor:default">⛔ No hay asociación de usuarios registrada. Toque «+ Asociación» para dejar el acta de conformación.</div>') +
        (OB.escribe() ? '<button class="btn" data-ng>+ Asociación o alianza</button>' : ''));
      const ng = s.querySelector('[data-ng]'); if (ng) ng.onclick = () => edGrupo(null);
      s.querySelectorAll('[data-eg]').forEach(b => b.onclick = () => edGrupo(D.g.find(g => g.id == b.dataset.eg)));
      s.querySelectorAll('[data-reu]').forEach(b => b.onclick = () => edReunion(+b.dataset.reu));
      s.querySelectorAll('[data-r]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]') || !OB.escribe()) return; const r = D.r.find(x => x.id == b.dataset.r); edReunion(r.grupo_id, r); });
    };
    V.plan = async function (s) {
      await cargar();
      const anios = [...new Set(D.p.map(p => p.anio).concat([Number(hoy().slice(0, 4)), Number(hoy().slice(0, 4)) + 1]))].sort();
      const Y = OB.S.arg ? +OB.S.arg : (hoy().slice(5, 7) === '12' ? Number(hoy().slice(0, 4)) + 1 : Number(hoy().slice(0, 4)));
      const L = D.p.filter(p => p.anio === Y);
      s.innerHTML = OB.marco('🗓 Plan de participación social ' + Y,
        '<div class="ob-f">' + anios.map(y => '<button data-ir="partsoc:plan:' + y + '"' + (y === Y ? ' class="on"' : '') + '>' + y + '</button>').join('') + (OB.escribe() ? '<button data-na>+ Actividad</button>' : '') + '<button data-imp>🖨 Imprimir</button></div>' +
        '<p class="muted">Res. 2063/2017: el plan se organiza en 5 ejes. Ponga al menos una actividad por eje, con responsable y fecha; al cumplirla, suba la evidencia.</p>' +
        EJES.map(ej => { const A = L.filter(p => p.eje === ej[0]); return '<h3 class="ob-sec">' + E(ej[0]) + ' <small class="muted">' + E(ej[1]) + '</small></h3>' + (A.length ? A.map(p => { const sm = OB.sem(p.fecha, p.estado === 'CUMPLIDA'); return '<div class="ob-r" style="--c:' + (p.estado === 'NO SE HIZO' ? COL.gris : sm[0]) + '" data-p="' + p.id + '"><span class="ob-pill">' + E(p.estado === 'CUMPLIDA' ? '✔ Cumplida' : p.estado === 'NO SE HIZO' ? 'No se hizo' : sm[1]) + '</span><b>' + E(p.actividad) + '</b><small>' + fch(p.fecha) + ' · 👤 ' + E(p.responsable || '—') + '</small>' + OB.btnArch(p.evidencia_ruta, 'Evidencia') + '</div>'; }).join('') : '<p class="muted" style="margin:2px 0 8px">Sin actividades en este eje.</p>'); }).join(''));
      const ed = p => OB.ficha(p ? 'Actividad del plan' : 'Nueva actividad del plan', [{ k: 'eje', l: '¿En qué eje va?', t: 'op', req: true, o: EJES.map(e => [e[0], e[0], e[1]]) }, { k: 'actividad', l: '¿Qué se va a hacer?', t: 'area', req: true }, { k: 'responsable', l: 'Responsable', t: 'texto' }, { k: 'fecha', l: 'Fecha programada', t: 'fecha', req: true }, { k: 'estado', l: 'Estado', t: 'op', def: 'PROGRAMADA', o: [['PROGRAMADA', 'Programada'], ['CUMPLIDA', 'Cumplida'], ['NO SE HIZO', 'No se hizo']] }, { k: 'nota', l: 'Nota', t: 'area' }],
        p || { anio: Y }, async v => { v.anio = Y; await OB.guardar('au_plan', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PARTSOC/PLAN', 'evidencia_ruta', v.evidencia_ruta, 'Evidencia (fotos, lista de asistencia)'), borrar: p ? async v => { await OB.borrar('au_plan', v.id); OB.refrescar(); } : null });
      const na = s.querySelector('[data-na]'); if (na) na.onclick = () => ed(null);
      s.querySelector('[data-imp]').onclick = () => window.print();
      s.querySelectorAll('[data-p]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]') || !OB.escribe()) return; ed(D.p.find(p => p.id == b.dataset.p)); });
    };
    V.social = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('📣 Socializaciones y constancias', '<p class="muted">Cada vez que se socializan los derechos y deberes, se abre el buzón o se rinde cuentas, deje aquí la constancia con la lista de asistencia o el acta.</p>' + (OB.escribe() ? '<button class="btn" data-ns>+ Constancia</button>' : '') +
        '<div class="ob-kpi">' + TEMAS.slice(0, 4).map(t => { const u = D.so.find(x => x.tema === t[0]); return '<div><b style="font-size:15px">' + (u ? fch(u.fecha) : '—') + '</b><small>' + E(t[0]) + '</small></div>'; }).join('') + '</div>' +
        (D.so.length ? D.so.map(x => '<div class="ob-r" style="--c:' + COL.verde + '" data-s="' + x.id + '"><span class="ob-pill">' + fch(x.fecha) + '</span><b>' + E(x.tema) + '</b><small>' + E([x.lugar, x.dirigido, x.asistentes ? x.asistentes + ' asistentes' : ''].filter(Boolean).join(' · ')) + '</small>' + OB.btnArch(x.evidencia_ruta, 'Constancia') + '</div>').join('') : '<div class="ob-al info" style="cursor:default">Sin constancias todavía.</div>'));
      const ed = x => OB.ficha('Constancia de socialización', [{ k: 'tema', l: '¿Qué se socializó?', t: 'op', req: true, o: TEMAS }, { k: 'fecha', l: 'Fecha', t: 'fecha', req: true, def: hoy() }, { k: 'dirigido', l: '¿A quién?', t: 'op', o: [['Pacientes en sala de espera', 'Pacientes en sala de espera'], ['Asociación de usuarios', 'Asociación de usuarios'], ['Personal de la IPS', 'Personal de la IPS'], ['Comunidad', 'Comunidad']] }, { k: 'lugar', l: 'Lugar o medio', t: 'texto', def: 'Sala de espera AMI SALUD' }, { k: 'asistentes', l: 'Número de asistentes', t: 'num' }, { k: 'nota', l: 'Nota', t: 'area' }],
        x || {}, async v => { await OB.guardar('au_socializacion', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PARTSOC/SOCIAL', 'evidencia_ruta', v.evidencia_ruta, 'Lista de asistencia, acta o foto'), borrar: x ? async v => { await OB.borrar('au_socializacion', v.id); OB.refrescar(); } : null });
      const ns = s.querySelector('[data-ns]'); if (ns) ns.onclick = () => ed(null);
      s.querySelectorAll('[data-s]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]') || !OB.escribe()) return; ed(D.so.find(x => x.id == b.dataset.s)); });
    };
    V.pqrs = async function (s) {
      await cargar();
      const Y = Number(hoy().slice(0, 4)), ts = [Y - 1, Y].flatMap(y => [1, 2, 3, 4].map(q => y + '-T' + q)).filter(t => t <= trim(hoy())).reverse().slice(0, 5);
      s.innerHTML = OB.marco('📊 Informe trimestral de PQRS', '<p class="muted">Sale solo del buzón PQRS del 360. Sirve para la reunión con la asociación de usuarios y para el comité. Plazo legal de respuesta: 15 días hábiles (Ley 1755/2015).</p><button class="btn sec peq ob-noprint" data-imp>🖨 Imprimir</button>' +
        '<table class="ob-tabla" style="margin-top:8px"><tr><th>Trimestre</th><th>Recibidas</th><th>Respondidas</th><th>A tiempo</th><th>% a tiempo</th><th>Abiertas</th><th>Vencidas</th><th>Por tipo</th></tr>' +
        ts.map(t => { const P = pqrsTrim(t); return '<tr><td>' + t + '</td><td>' + P.n + '</td><td>' + P.resp + '</td><td>' + P.aTiempo + '</td><td>' + (P.pct == null ? '—' : P.pct + '%') + '</td><td>' + P.ab + '</td><td style="color:' + (P.venc ? COL.rojo : 'inherit') + '">' + P.venc + '</td><td style="text-align:left">' + Object.keys(P.tipos).map(k => E(k) + ': ' + P.tipos[k]).join(' · ') + '</td></tr>'; }).join('') + '</table>' +
        '<p class="muted" style="font-size:12px">Las respuestas y el cierre de cada PQRS se hacen en «Calidad › PQRS». Las encuestas de satisfacción siguen en su módulo.</p>');
      s.querySelector('[data-imp]').onclick = () => window.print();
    };

    OB.mod({ id: 'partsoc', orden: 2, ico: '🤝', nom: 'Participación social y SIAU', corto: 'Participación social', desc: 'Asociación de usuarios, actas, plan de los 5 ejes, PQRS', resumen, vistas: V });
  }
})();
