/* AMI SALUD 360 Nube · PGIRASA E INFORME ANUAL DE RESIDUOS (v318 · 24 dic 2026)
   Res. 591/2024 (derogó la 1164/2002; la transición de 18 meses ya venció). Reutiliza el pesaje diario que ya existe
   (ami360.aseo_residuos, lo llena servicios generales en «Aseo fácil» → RH1) y agrega: documentos del plan (rh_documentos),
   certificados del gestor externo (rh_certificados), indicadores mensuales y el informe anual (rh_informes).
   El gestor externo y su contrato se llevan en «Interdependencia» (int_servicios, categoría Residuos): aquí solo se leen.
   Al marcar el informe anual como enviado queda cumplida la obligación RESIDUOS de la Mesa de reportes. */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, MESES, COL } = OB;
    const PELIG = /bio|corto|anat|quim|fárm|farm|peligr|rojo|guard/i, APROV = /^aprovech/i, NOAP = /no aprovech|ordinar|negr/i;
    const DOCS = [['PGIRASA', 'Documento PGIRASA vigente', 'El plan escrito de la IPS: diagnóstico, segregación, ruta interna, almacenamiento, gestor externo, contingencias.'], ['COMPROMISO', 'Compromiso institucional firmado por gerencia', 'Política o compromiso de la gerencia con la gestión de residuos.'], ['GRUPO', 'Grupo administrativo de gestión (acta de conformación)', 'Quiénes responden por el plan dentro de la IPS.'], ['CONTINGENCIA', 'Plan de contingencia', 'Qué hacer si falla el gestor, hay derrame, corte de agua, etc.'], ['RUTA', 'Ruta sanitaria interna y horarios', 'Plano o esquema del recorrido de los residuos.'], ['CAPACITACION', 'Capacitación del personal en residuos', 'Al menos una al año, con lista de asistencia.'], ['AUDITORIA', 'Auditoría o inspección interna del plan', 'Revisión del cumplimiento del PGIRASA.'], ['OTRO', 'Otro documento', '']];
    const D = {};
    async function cargar() {
      const desde = (Number(hoy().slice(0, 4)) - 1) + '-01-01';
      const [r, d, c, i, g] = await Promise.all([OB.tablaSuave('aseo_residuos', 'fecha', q => q.gte('fecha', desde)), OB.tablaSuave('rh_documentos', 'fecha desc'), OB.tablaSuave('rh_certificados', 'fecha desc'), OB.tablaSuave('rh_informes', 'anio desc'), OB.tablaSuave('int_servicios', 'orden', q => q.eq('categoria', 'Residuos'))]);
      D.r = r.filter(x => !x.anulado); D.d = d; D.c = c; D.i = i; D.g = g;
    }
    function porMes(Y) {
      const M = MESES.map(() => ({ tot: 0, tipos: {} })), tipos = new Set();
      D.r.filter(x => String(x.fecha).slice(0, 4) === String(Y)).forEach(x => { const m = +String(x.fecha).slice(5, 7) - 1, kg = x.kg || {}; Object.keys(kg).forEach(k => { const n = Number(kg[k]) || 0; M[m].tipos[k] = (M[m].tipos[k] || 0) + n; M[m].tot += n; tipos.add(k); }); });
      return { M, tipos: [...tipos] };
    }
    const r1 = x => Math.round(x * 10) / 10;
    function indic(tipos, tot) {
      let pe = 0, ap = 0, no = 0; Object.keys(tipos).forEach(k => { const n = tipos[k]; if (APROV.test(k) && !NOAP.test(k)) ap += n; else if (NOAP.test(k)) no += n; else if (PELIG.test(k)) pe += n; else no += n; });
      return { pe: r1(pe), ap: r1(ap), no: r1(no), pPe: tot ? Math.round(100 * pe / tot) : 0, pAp: tot ? Math.round(100 * ap / tot) : 0, pNo: tot ? Math.round(100 * no / tot) : 0 };
    }
    const docVig = t => D.d.find(x => x.tipo === t && (!x.vence || dias(x.vence) >= 0));

    function resumen() {
      return cargar().then(() => {
        const al = [], Y = Number(hoy().slice(0, 4));
        ['PGIRASA', 'COMPROMISO', 'GRUPO', 'CONTINGENCIA'].forEach(t => { if (!docVig(t)) al.push({ c: t === 'PGIRASA' ? 'rojo' : 'amar', t: 'PGIRASA: falta ' + DOCS.find(d => d[0] === t)[1].toLowerCase(), vista: 'docs' }); });
        if (!D.d.some(x => x.tipo === 'CAPACITACION' && String(x.fecha || '').slice(0, 4) === String(Y))) al.push({ c: 'amar', t: 'Residuos: no hay capacitación registrada este año', vista: 'docs' });
        const inf = D.i.find(x => x.anio === Y - 1); if (!inf || inf.estado !== 'ENVIADO') al.push({ c: dias(Y + '-01-31') < 0 ? 'rojo' : 'amar', t: 'Informe anual de residuos ' + (Y - 1) + ' sin enviar', vista: 'informe' });
        const ultCert = D.c[0]; if (!ultCert || dias(ultCert.fecha) < -45) al.push({ c: 'amar', t: 'No hay certificado del gestor de residuos en los últimos 45 días', vista: 'cert' });
        const ultPeso = D.r[D.r.length - 1]; if (!ultPeso || dias(ultPeso.fecha) < -7) al.push({ c: 'amar', t: 'No se han pesado residuos en la última semana (RH1)' });
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }

    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const Y = Number(hoy().slice(0, 4)), P = porMes(Y), tot = P.M.reduce((a, m) => a + m.tot, 0), tAll = {}; P.M.forEach(m => Object.keys(m.tipos).forEach(k => tAll[k] = (tAll[k] || 0) + m.tipos[k]));
      const I = indic(tAll, tot), okDocs = DOCS.slice(0, 7).filter(d => docVig(d[0]) || (d[0] === 'CAPACITACION' && D.d.some(x => x.tipo === d[0]))).length;
      s.innerHTML = OB.marco('♻️ PGIRASA y residuos',
        '<p class="muted" style="margin-top:0">Res. 591/2024. El pesaje diario lo registra servicios generales en «Aseo» (RH1); aquí se arma el plan, se guardan los certificados del gestor y sale el informe anual.</p>' +
        '<div class="ob-kpi"><div><b>' + r1(tot) + ' kg</b><small>Generados en ' + Y + '</small></div><div><b>' + I.pe + ' kg</b><small>Peligrosos (' + I.pPe + '%)</small></div><div><b>' + I.pAp + '%</b><small>Aprovechables</small></div><div><b>' + okDocs + ' / 7</b><small>Documentos del plan</small></div><div><b>' + D.c.length + '</b><small>Certificados del gestor</small></div></div>' +
        '<div class="ob-f"><button data-ir="pgirasa:docs">📁 Documentos del plan</button><button data-ir="pgirasa:cert">🧾 Certificados del gestor</button><button data-ir="pgirasa:indic">📊 Indicadores mensuales</button><button data-ir="pgirasa:informe">📤 Informe anual</button></div>' +
        '<h3 class="ob-sec">🚚 Gestor externo</h3>' + (D.g.length ? D.g.map(g => { const sm = OB.sem(g.fin, false, g.aviso_dias || 30); return '<div class="ob-r" style="--c:' + (g.fin ? sm[0] : COL.amar) + '" data-ir="interdep:inicio"><span class="ob-pill">' + (g.fin ? 'Contrato ' + sm[1] : E(g.estado)) + '</span><b>' + E(g.proveedor || g.servicio) + '</b><small>' + E(g.modalidad) + (g.fin ? ' · vence ' + fch(g.fin) : '') + ' · se edita en Interdependencia</small></div>'; }).join('') : '<p class="muted">Se registra en «Interdependencia».</p>') +
        '<h3 class="ob-sec">📅 Kilos por mes ' + Y + '</h3>' + tablaMeses(P));
    };
    function tablaMeses(P) {
      const tipos = P.tipos.length ? P.tipos : ['No aprovechables', 'Aprovechables', 'Biosanitarios', 'Cortopunzantes'];
      return '<div style="overflow:auto"><table class="ob-tabla"><tr><th>Mes</th>' + tipos.map(t => '<th>' + E(t) + '</th>').join('') + '<th>Total</th><th>% peligrosos</th></tr>' +
        P.M.map((m, i) => { const I = indic(m.tipos, m.tot); return '<tr><td>' + MESES[i] + '</td>' + tipos.map(t => '<td>' + (m.tipos[t] ? r1(m.tipos[t]) : '') + '</td>').join('') + '<td><b>' + (m.tot ? r1(m.tot) : '') + '</b></td><td>' + (m.tot ? I.pPe + '%' : '') + '</td></tr>'; }).join('') + '</table></div>';
    }
    V.docs = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('📁 Documentos del PGIRASA', '<p class="muted">Lo que pide el verificador. Suba la versión firmada; si tiene fecha de revisión, póngala para que avise.</p>' +
        DOCS.map(d => { const L = D.d.filter(x => x.tipo === d[0]), v = L[0], ok = d[0] === 'CAPACITACION' ? L.some(x => String(x.fecha || '').slice(0, 4) === hoy().slice(0, 4)) : !!docVig(d[0]);
          return '<div class="ob-r" style="--c:' + (ok ? COL.verde : d[0] === 'OTRO' ? COL.gris : COL.rojo) + '" data-nd="' + d[0] + '"><span class="ob-pill">' + (ok ? '✔ Al día' : d[0] === 'OTRO' ? '+ Agregar' : 'Falta') + '</span><b>' + E(d[1]) + '</b><small>' + E(d[2]) + '</small>' +
            L.slice(0, 4).map(x => '<small data-ed="' + x.id + '" style="cursor:pointer">• ' + E(x.titulo || d[1]) + ' · ' + fch(x.fecha) + (x.version ? ' · v' + E(x.version) : '') + (x.vence ? ' · revisar ' + fch(x.vence) : '') + ' ' + OB.btnArch(x.archivo_ruta, 'Ver') + '</small>').join('') + '</div>'; }).join(''));
      const ed = (tipo, x) => { if (!OB.escribe()) return T('Solo gerencia y calidad.'); const d = DOCS.find(z => z[0] === tipo) || DOCS[7]; OB.ficha(d[1], [{ k: 'titulo', l: 'Título', t: 'texto', def: d[1] }, { k: 'fecha', l: 'Fecha del documento (o de la capacitación)', t: 'fecha', req: true, def: hoy() }, { k: 'version', l: 'Versión', t: 'texto' }, { k: 'vence', l: '¿Cuándo hay que revisarlo? (opcional)', t: 'fecha' }, { k: 'nota', l: 'Nota', t: 'area', ay: tipo === 'CAPACITACION' ? 'Tema, quién dictó y cuántas personas asistieron.' : '' }],
        x || { tipo }, async v => { v.tipo = tipo; await OB.guardar('rh_documentos', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PGIRASA/DOCS', 'archivo_ruta', v.archivo_ruta, 'Documento firmado o lista de asistencia'), borrar: x ? async v => { await OB.borrar('rh_documentos', v.id); OB.refrescar(); } : null }); };
      s.querySelectorAll('[data-nd]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; const ed2 = e.target.closest('[data-ed]'); if (ed2) return ed(b.dataset.nd, D.d.find(x => x.id == ed2.dataset.ed)); ed(b.dataset.nd, null); });
    };
    V.cert = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('🧾 Certificados del gestor externo', '<p class="muted">Cada recolección del gestor debe dejar su certificado o manifiesto (recolección, tratamiento y disposición final). Súbalo aquí.</p>' + (OB.escribe() ? '<button class="btn" data-nc>+ Certificado</button>' : '') +
        (D.c.length ? D.c.map(x => '<div class="ob-r" style="--c:' + COL.verde + '" data-c="' + x.id + '"><span class="ob-pill">' + fch(x.fecha) + '</span><b>' + E(x.gestor || 'Gestor') + (x.kg ? ' · ' + x.kg + ' kg' : '') + '</b><small>' + E([x.tipo_residuo, x.numero ? 'N.º ' + x.numero : ''].filter(Boolean).join(' · ')) + '</small>' + OB.btnArch(x.archivo_ruta, 'Certificado') + '</div>').join('') : '<div class="ob-al info" style="cursor:default">Sin certificados todavía.</div>'));
      const gest = (D.g[0] && D.g[0].proveedor) || null;
      const ed = x => OB.ficha('Certificado del gestor', [{ k: 'fecha', l: 'Fecha de la recolección', t: 'fecha', req: true, def: hoy() }, { k: 'gestor', l: 'Gestor', t: 'texto', def: gest }, { k: 'tipo_residuo', l: '¿Qué se entregó?', t: 'op', def: 'Peligrosos (biosanitarios y cortopunzantes)', o: [['Peligrosos (biosanitarios y cortopunzantes)', 'Peligrosos: biosanitarios y cortopunzantes'], ['Químicos y fármacos vencidos', 'Químicos y fármacos vencidos'], ['Aprovechables', 'Aprovechables (reciclaje)'], ['Otro', 'Otro']] }, { k: 'kg', l: 'Kilos certificados', t: 'num' }, { k: 'numero', l: 'Número del certificado o manifiesto', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'area' }],
        x || {}, async v => { await OB.guardar('rh_certificados', v); OB.refrescar(); }, { pie: v => OB.archivoPie('PGIRASA/CERT', 'archivo_ruta', v.archivo_ruta, 'Certificado o manifiesto'), borrar: x ? async v => { await OB.borrar('rh_certificados', v.id); OB.refrescar(); } : null });
      const nc = s.querySelector('[data-nc]'); if (nc) nc.onclick = () => ed(null);
      s.querySelectorAll('[data-c]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]') || !OB.escribe()) return; ed(D.c.find(x => x.id == b.dataset.c)); });
    };
    V.indic = async function (s) {
      await cargar();
      const Y = OB.S.arg ? +OB.S.arg : Number(hoy().slice(0, 4)), P = porMes(Y);
      const certMes = MESES.map((m, i) => D.c.filter(x => String(x.fecha).slice(0, 7) === Y + '-' + String(i + 1).padStart(2, '0')).reduce((a, x) => a + (Number(x.kg) || 0), 0));
      s.innerHTML = OB.marco('📊 Indicadores de residuos ' + Y, '<div class="ob-f"><button data-ir="pgirasa:indic:' + (Y - 1) + '">' + (Y - 1) + '</button><button class="on">' + Y + '</button></div>' +
        '<p class="muted">Indicadores de destinación: % que va a tratamiento (peligrosos), % aprovechable y % a relleno (no aprovechables). Comparación entre lo pesado y lo que certifica el gestor.</p>' +
        '<div style="overflow:auto"><table class="ob-tabla"><tr><th>Mes</th><th>Total kg</th><th>Peligrosos kg</th><th>% tratamiento</th><th>% aprovechable</th><th>% relleno</th><th>Kg certificados</th><th>Diferencia</th></tr>' +
        P.M.map((m, i) => { const I = indic(m.tipos, m.tot), dif = certMes[i] ? r1(certMes[i] - I.pe) : null; return '<tr><td>' + MESES[i] + '</td><td>' + (m.tot ? r1(m.tot) : '') + '</td><td>' + (I.pe || '') + '</td><td>' + (m.tot ? I.pPe + '%' : '') + '</td><td>' + (m.tot ? I.pAp + '%' : '') + '</td><td>' + (m.tot ? I.pNo + '%' : '') + '</td><td>' + (certMes[i] ? r1(certMes[i]) : '') + '</td><td style="color:' + (dif != null && Math.abs(dif) > 2 ? COL.rojo : 'inherit') + '">' + (dif == null ? '' : dif) + '</td></tr>'; }).join('') + '</table></div>' +
        '<p class="muted" style="font-size:12px">Si la diferencia entre lo pesado y lo certificado es grande, revise los pesajes del RH1 o pida al gestor que corrija el certificado.</p>');
    };
    V.informe = async function (s) {
      await cargar();
      const Y = OB.S.arg ? +OB.S.arg : Number(hoy().slice(0, 4)) - 1, P = porMes(Y), tot = P.M.reduce((a, m) => a + m.tot, 0), tAll = {}; P.M.forEach(m => Object.keys(m.tipos).forEach(k => tAll[k] = (tAll[k] || 0) + m.tipos[k]));
      const I = indic(tAll, tot), inf = D.i.find(x => x.anio === Y), cert = D.c.filter(x => String(x.fecha).slice(0, 4) === String(Y));
      s.innerHTML = OB.marco('📤 Informe anual de residuos ' + Y, '<div class="ob-f ob-noprint"><button data-ir="pgirasa:informe:' + (Y - 1) + '">' + (Y - 1) + '</button><button class="on">' + Y + '</button><button data-ir="pgirasa:informe:' + (Y + 1) + '">' + (Y + 1) + '</button><button data-imp>🖨 Imprimir</button><button data-csv>⬇ Descargar CSV</button>' + (OB.escribe() ? '<button data-reg>✔ Registrar envío</button>' : '') + '</div>' +
        '<div class="ob-al ' + (inf && inf.estado === 'ENVIADO' ? 'verde' : 'amar') + '" style="cursor:default">' + (inf && inf.estado === 'ENVIADO' ? '✔ Enviado el ' + fch(inf.enviado) + ' a ' + E(inf.entidad || '') + (inf.radicado ? ' · radicado ' + E(inf.radicado) : '') + ' ' + OB.btnArch(inf.archivo_ruta, 'Soporte') : '⚠️ Sin enviar. En la Mesa de reportes vence el 31 de enero (confirme la entidad y el formato con la Secretaría de Salud o la autoridad ambiental).') + '</div>' +
        '<div class="card"><h3 style="margin-top:0">AMI SALUD I.P.S. S.A.S. · Generación de residuos ' + Y + '</h3><div class="ob-kpi"><div><b>' + r1(tot) + ' kg</b><small>Total del año</small></div><div><b>' + I.pe + ' kg</b><small>Peligrosos a tratamiento</small></div><div><b>' + I.ap + ' kg</b><small>Aprovechables</small></div><div><b>' + I.no + ' kg</b><small>No aprovechables</small></div><div><b>' + r1(cert.reduce((a, x) => a + (Number(x.kg) || 0), 0)) + ' kg</b><small>Certificados por el gestor (' + cert.length + ')</small></div></div>' + tablaMeses(P) + '</div>');
      s.querySelector('[data-imp]').onclick = () => window.print();
      s.querySelector('[data-csv]').onclick = () => { const tipos = P.tipos; const rows = [['Mes'].concat(tipos, ['Total'])].concat(P.M.map((m, i) => [MESES[i]].concat(tipos.map(t => r1(m.tipos[t] || 0)), [r1(m.tot)]))); const csv = '\ufeff' + rows.map(r => r.join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'Residuos_AMI_SALUD_' + Y + '.csv'; a.click(); };
      const reg = s.querySelector('[data-reg]'); if (reg) reg.onclick = () => OB.ficha('Envío del informe ' + Y, [{ k: 'estado', l: 'Estado', t: 'op', def: 'ENVIADO', o: [['PENDIENTE', 'Pendiente'], ['ENVIADO', 'Enviado']] }, { k: 'entidad', l: '¿A qué entidad se envió?', t: 'texto', def: 'Secretaría de Salud / autoridad ambiental (Corpocaldas)' }, { k: 'enviado', l: 'Fecha de envío', t: 'fecha', def: hoy(), si: v => v.estado === 'ENVIADO' }, { k: 'radicado', l: 'Radicado', t: 'texto', si: v => v.estado === 'ENVIADO' }, { k: 'nota', l: 'Nota', t: 'area' }],
        inf || { anio: Y }, async v => { v.anio = Y; await OB.guardar('rh_informes', v, { upsert: 'anio' });
          if (v.estado === 'ENVIADO') { const ya = await sb.from('obligaciones_cumplidas').select('id').eq('obligacion', 'RESIDUOS').eq('periodo', String(Y)).limit(1); if (!(ya.data && ya.data.length)) await sb.from('obligaciones_cumplidas').insert({ obligacion: 'RESIDUOS', periodo: String(Y), fecha: v.enviado || hoy(), registro: v.radicado || 'Informe enviado (PGIRASA)', nota: 'Desde PGIRASA', por: OB.quien() }); }
          OB.refrescar(); }, { pie: v => OB.archivoPie('PGIRASA/INFORME', 'archivo_ruta', v.archivo_ruta, 'Informe enviado y constancia') });
    };

    OB.mod({ id: 'pgirasa', orden: 3, ico: '♻️', nom: 'PGIRASA y residuos', corto: 'PGIRASA', desc: 'Plan, certificados del gestor, indicadores e informe anual', roles: ['SERVICIOS GENERALES'], resumen, vistas: V });
  }
})();
