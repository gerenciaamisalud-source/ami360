/* AMI SALUD 360 Nube · PROTECCIÓN DE DATOS PERSONALES (v318 · 24 dic 2026)
   Ley 1581/2012 y Decreto 1377/2013 (compilado en el Decreto 1074/2015): política de tratamiento y aviso de privacidad, autorizaciones,
   registro de bases de datos (RNBD en la SIC solo si la IPS está obligada, Decreto 090/2018), consultas (10 días hábiles, prórroga de 5)
   y reclamos (15 días hábiles, prórroga de 8) de los titulares (Ley 1581, arts. 14 y 15), e incidentes de seguridad.
   Reutiliza: la autorización que ya se marca en la ficha del paciente (pacientes.autoriza_datos) y los festivos del SG-SST.
   Tablas nuevas: dp_documentos, dp_bases, dp_solicitudes, dp_incidentes (solicitudes e incidentes: solo gerencia y calidad). */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, sumaDias, COL } = OB;
    const DOCS = [['POLITICA', 'Política de tratamiento de datos personales', 'Obligatoria (Decreto 1377/2013): finalidades, derechos de los titulares, canales y responsable. Debe estar publicada (página web y sede).'], ['AVISO', 'Aviso de privacidad', 'Texto corto que se muestra cuando se recogen los datos.'], ['AUTORIZACION', 'Formato de autorización de tratamiento', 'Ya se marca en la ficha del paciente del 360; aquí va el texto aprobado.'], ['MANUAL', 'Manual interno de procedimientos y seguridad de la información', 'Quién accede, copias de seguridad, claves, borrado.'], ['CONFIDENCIALIDAD', 'Acuerdos de confidencialidad del personal', 'Cláusula en los contratos o acuerdo firmado.'], ['ENCARGADOS', 'Contratos de transmisión con encargados', 'Con quienes guardan o procesan datos por la IPS (software, nube, laboratorio de referencia).'], ['PROCEDIMIENTO', 'Procedimiento para consultas y reclamos', 'Canales, responsable y plazos legales.']];
    const TIPOS = [['CONSULTA', 'Consulta', 'Quiere saber qué datos tenemos de él/ella · 10 días hábiles'], ['RECLAMO', 'Reclamo: corregir o actualizar', '15 días hábiles'], ['SUPRESION', 'Reclamo: suprimir datos', '15 días hábiles (la historia clínica se conserva por ley)'], ['REVOCATORIA', 'Reclamo: revocar la autorización', '15 días hábiles']];
    const D = { fes: new Set() };
    async function cargar() {
      const [d, b, s, i, f, pa, pt] = await Promise.all([OB.tablaSuave('dp_documentos', 'fecha desc'), OB.tablaSuave('dp_bases', 'orden,id'), OB.tablaSuave('dp_solicitudes', 'recibido desc'), OB.tablaSuave('dp_incidentes', 'fecha desc'), OB.tablaSuave('sgsst_festivos'),
        sb.from('pacientes').select('documento', { count: 'exact', head: true }).eq('autoriza_datos', true).then(x => x.error ? null : x.count, () => null), sb.from('pacientes').select('documento', { count: 'exact', head: true }).then(x => x.error ? null : x.count, () => null)]);
      Object.assign(D, { d, b, s, i, fes: new Set(f.map(x => x.fecha)), aut: pa, pac: pt });
    }
    const habil = f => { const g = new Date(f + 'T12:00:00').getDay(); return g !== 0 && g !== 6 && !D.fes.has(f); };
    const habiles = (f, n) => { let x = f, k = 0; while (k < n) { x = sumaDias(x, 1); if (habil(x)) k++; } return x; };
    const plazo = (tipo, prorroga) => tipo === 'CONSULTA' ? 10 + (prorroga ? 5 : 0) : 15 + (prorroga ? 8 : 0);
    const abierta = x => x.estado !== 'RESPONDIDA' && x.estado !== 'CERRADA';
    const docOk = t => D.d.some(x => x.tipo === t && (x.estado === 'VIGENTE' || x.estado === 'PUBLICADA'));
    function resumen() {
      return cargar().then(() => {
        const al = [];
        if (!docOk('POLITICA')) al.push({ c: 'rojo', t: 'Falta la política de tratamiento de datos aprobada y publicada (Decreto 1377/2013)', vista: 'docs' });
        DOCS.slice(1).forEach(d => { if (!docOk(d[0])) al.push({ c: 'amar', t: 'Datos personales: falta ' + d[1].toLowerCase(), vista: 'docs' }); });
        D.s.filter(abierta).forEach(x => { const dd = dias(x.vence); if (dd != null && dd <= 3) al.push({ c: dd < 0 ? 'rojo' : 'amar', t: 'Solicitud de datos (' + x.tipo.toLowerCase() + ') ' + (dd < 0 ? 'vencida' : 'vence el ' + fch(x.vence)), vista: 'solic' }); });
        D.i.filter(x => x.estado !== 'CERRADO').forEach(x => al.push({ c: 'rojo', t: 'Incidente de seguridad de datos abierto (' + fch(x.fecha) + ')', vista: 'incid' }));
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al.slice(0, 6) };
      });
    }
    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const okD = DOCS.filter(d => docOk(d[0])).length, ab = D.s.filter(abierta);
      s.innerHTML = OB.marco('🔐 Protección de datos personales',
        '<p class="muted" style="margin-top:0">Ley 1581/2012 y Decreto 1377/2013. Los datos de salud son sensibles: requieren autorización expresa, finalidad clara y medidas de seguridad.</p>' +
        '<div class="ob-kpi"><div><b>' + okD + ' / ' + DOCS.length + '</b><small>Documentos al día</small></div><div><b>' + (D.aut == null ? '—' : D.aut + (D.pac ? ' de ' + D.pac : '')) + '</b><small>Pacientes con autorización en la ficha</small></div><div><b>' + D.b.length + '</b><small>Bases de datos registradas</small></div><div><b style="color:' + (ab.some(x => dias(x.vence) < 0) ? COL.rojo : 'inherit') + '">' + ab.length + '</b><small>Solicitudes abiertas</small></div><div><b>' + D.i.filter(x => x.estado !== 'CERRADO').length + '</b><small>Incidentes abiertos</small></div></div>' +
        '<div class="ob-f"><button data-ir="datos:docs">📁 Política y documentos</button><button data-ir="datos:bases">🗄 Bases de datos</button><button data-ir="datos:solic">📨 Consultas y reclamos</button><button data-ir="datos:incid">🚨 Incidentes</button></div>' +
        '<div class="ob-al info" style="cursor:default;display:block"><b>¿Hay que inscribirse en el RNBD de la SIC?</b> Solo si los activos totales de la IPS superan 100.000 UVT (Decreto 090/2018). Está en la Mesa de reportes como «por confirmar». Si aplica, las bases de aquí son las que se inscriben.</div>' +
        (D.pac && D.aut != null && D.aut < D.pac ? '<div class="ob-al amar" style="cursor:default">⚠️ ' + (D.pac - D.aut) + ' pacientes no tienen marcada la autorización en su ficha. Pídala en la próxima atención.</div>' : ''));
    };
    V.docs = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('📁 Política y documentos', DOCS.map(d => { const L = D.d.filter(x => x.tipo === d[0]), ok = docOk(d[0]); return '<div class="ob-r" style="--c:' + (ok ? COL.verde : d[0] === 'POLITICA' ? COL.rojo : COL.amar) + '" data-nd="' + d[0] + '"><span class="ob-pill">' + (ok ? '✔ Vigente' : L.length ? E(L[0].estado) : 'Falta') + '</span><b>' + E(d[1]) + '</b><small>' + E(d[2]) + '</small>' + L.slice(0, 3).map(x => '<small data-ed="' + x.id + '" style="cursor:pointer">• ' + E(x.titulo || d[1]) + (x.version ? ' v' + E(x.version) : '') + ' · ' + fch(x.fecha) + ' · ' + E(x.estado) + ' ' + OB.btnArch(x.archivo_ruta, 'Ver') + OB.btnArch(x.publicado_url, 'Publicado') + '</small>').join('') + '</div>'; }).join(''));
      const ed = (tipo, x) => { if (!OB.escribe()) return T('Solo gerencia y calidad.'); const d = DOCS.find(z => z[0] === tipo); OB.ficha(d[1], [{ k: 'titulo', l: 'Título', t: 'texto', def: d[1] }, { k: 'version', l: 'Versión', t: 'texto', def: '1' }, { k: 'fecha', l: 'Fecha de aprobación', t: 'fecha', def: hoy() }, { k: 'estado', l: 'Estado', t: 'op', def: 'BORRADOR', o: [['POR HACER', 'Por hacer'], ['BORRADOR', 'Borrador'], ['VIGENTE', 'Aprobado y vigente'], ['PUBLICADA', 'Aprobado y publicado']] }, { k: 'publicado_url', l: 'Enlace donde está publicado (opcional)', t: 'texto', ay: 'Ej.: la página de la política en amisaludips.com', si: v => tipo === 'POLITICA' || tipo === 'AVISO' }, { k: 'nota', l: 'Nota', t: 'area' }],
        x || { tipo }, async v => { v.tipo = tipo; await OB.guardar('dp_documentos', v); OB.refrescar(); }, { pie: v => OB.archivoPie('DATOS/DOCS', 'archivo_ruta', v.archivo_ruta, 'Documento firmado'), borrar: x ? async v => { await OB.borrar('dp_documentos', v.id); OB.refrescar(); } : null }); };
      s.querySelectorAll('[data-nd]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; const e2 = e.target.closest('[data-ed]'); ed(b.dataset.nd, e2 ? D.d.find(x => x.id == e2.dataset.ed) : null); });
    };
    V.bases = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('🗄 Bases de datos de la IPS', '<p class="muted">Inventario de las bases con datos personales: para qué se usan, de quién son, dónde están y cómo se protegen. Precargadas «por validar»: revíselas y complételas.</p>' + (OB.escribe() ? '<button class="btn" data-n>+ Base de datos</button>' : '') +
        D.b.map(b => '<div class="ob-r" style="--c:' + (b.estado === 'VALIDADA' ? COL.verde : COL.amar) + '" data-b="' + b.id + '"><span class="ob-pill">' + E(b.estado) + (b.datos_sensibles ? ' · sensibles' : '') + '</span><b>' + E(b.nombre) + '</b><small>' + E(b.finalidad || '') + '</small><small>👥 ' + E(b.titulares || '') + ' · 💾 ' + E(b.sistema || '') + ' · RNBD: ' + E(b.rnbd || '') + '</small></div>').join(''));
      const ed = b => { if (!OB.escribe()) return; OB.ficha(b ? b.nombre : 'Nueva base de datos', [{ k: 'nombre', l: 'Nombre', t: 'texto', req: true }, { k: 'finalidad', l: '¿Para qué se usan los datos?', t: 'area' }, { k: 'titulares', l: '¿De quién son los datos?', t: 'texto' }, { k: 'datos_sensibles', l: '¿Tiene datos sensibles (salud, huella, menores)?', t: 'si' }, { k: 'sistema', l: '¿Dónde se guarda?', t: 'texto' }, { k: 'responsable', l: 'Responsable del tratamiento', t: 'texto', def: 'AMI SALUD I.P.S. S.A.S.' }, { k: 'encargado', l: 'Encargado (quien la procesa por la IPS, si hay)', t: 'texto' }, { k: 'seguridad', l: 'Medidas de seguridad', t: 'area', ay: 'Claves, verificación en dos pasos, copias, permisos por cargo…' }, { k: 'rnbd', l: 'RNBD', t: 'op', def: 'POR CONFIRMAR', o: [['POR CONFIRMAR', 'Por confirmar si aplica'], ['NO OBLIGADA', 'La IPS no está obligada'], ['INSCRITA', 'Inscrita en el RNBD']] }, { k: 'estado', l: 'Estado', t: 'op', def: 'POR VALIDAR', o: [['POR VALIDAR', 'Por validar'], ['VALIDADA', 'Validada']] }],
        b || {}, async v => { await OB.guardar('dp_bases', v); OB.refrescar(); }, { borrar: b ? async v => { await OB.borrar('dp_bases', v.id); OB.refrescar(); } : null }); };
      const n = s.querySelector('[data-n]'); if (n) n.onclick = () => ed(null);
      s.querySelectorAll('[data-b]').forEach(x => x.onclick = () => ed(D.b.find(b => b.id == x.dataset.b)));
    };
    V.solic = async function (s) {
      await cargar();
      if (!OB.escribe()) { s.innerHTML = OB.marco('📨 Consultas y reclamos', '<div class="aviso info">Solo gerencia y calidad ven las solicitudes de los titulares.</div>'); return; }
      const L = D.s.slice().sort((a, b) => abierta(b) - abierta(a));
      s.innerHTML = OB.marco('📨 Consultas y reclamos de los titulares', '<p class="muted">Cuando un paciente pide saber, corregir o borrar sus datos, o revocar su autorización. El plazo se cuenta en días hábiles (sin sábados, domingos ni festivos).</p><button class="btn" data-n>+ Solicitud</button>' +
        (L.length ? L.map(x => { const sm = OB.sem(x.vence, !abierta(x), 3); return '<div class="ob-r" style="--c:' + sm[0] + '" data-s="' + x.id + '"><span class="ob-pill">' + (abierta(x) ? sm[1] : '✔ ' + E(x.estado)) + '</span><b>' + E((TIPOS.find(t => t[0] === x.tipo) || [0, x.tipo])[1]) + ' · ' + E(x.titular || '') + '</b><small>Recibida ' + fch(x.recibido) + ' · vence ' + fch(x.vence) + (x.prorroga ? ' (con prórroga)' : '') + ' · ' + E(x.canal || '') + '</small></div>'; }).join('') : '<div class="ob-al verde" style="cursor:default">✔ Sin solicitudes.</div>'));
      const ed = x => OB.ficha(x ? 'Solicitud de datos' : 'Nueva solicitud de datos', [{ k: 'tipo', l: '¿Qué pide?', t: 'op', req: true, o: TIPOS }, { k: 'recibido', l: '¿Qué día llegó?', t: 'fecha', req: true, def: hoy() }, { k: 'titular', l: 'Nombre del titular', t: 'texto', req: true }, { k: 'documento', l: 'Documento del titular', t: 'texto' }, { k: 'canal', l: '¿Por dónde llegó?', t: 'op', o: [['Correo', 'Correo'], ['Escrito en la sede', 'Escrito en la sede'], ['WhatsApp', 'WhatsApp'], ['Página web', 'Página web']] }, { k: 'detalle', l: 'Detalle de lo que pide', t: 'area' }, { k: 'prorroga', l: '¿Se informó prórroga al titular?', t: 'si', def: false, ay: 'Solo si no se alcanza a responder: hay que avisarle antes del vencimiento con el motivo.' }, { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTA', o: [['ABIERTA', 'Abierta'], ['EN TRÁMITE', 'En trámite'], ['RESPONDIDA', 'Respondida'], ['CERRADA', 'Cerrada']] }, { k: 'respuesta', l: 'Respuesta dada', t: 'area', si: v => v.estado === 'RESPONDIDA' || v.estado === 'CERRADA' }, { k: 'respondido', l: 'Fecha de respuesta', t: 'fecha', def: hoy(), si: v => v.estado === 'RESPONDIDA' || v.estado === 'CERRADA' }],
        x || {}, async v => { v.vence = habiles(v.recibido, plazo(v.tipo, v.prorroga)); await OB.guardar('dp_solicitudes', v); OB.refrescar(); }, { pie: v => (v.recibido && v.tipo ? '<div class="ob-al info" style="cursor:default">Vence el ' + fch(habiles(v.recibido, plazo(v.tipo, v.prorroga))) + ' (' + plazo(v.tipo, v.prorroga) + ' días hábiles).</div>' : '') + OB.archivoPie('DATOS/SOLICITUDES', 'archivo_ruta', v.archivo_ruta, 'Solicitud y respuesta'), borrar: x ? async v => { await OB.borrar('dp_solicitudes', v.id); OB.refrescar(); } : null });
      s.querySelector('[data-n]').onclick = () => ed(null);
      s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => ed(D.s.find(x => x.id == b.dataset.s)));
    };
    V.incid = async function (s) {
      await cargar();
      if (!OB.escribe()) { s.innerHTML = OB.marco('🚨 Incidentes', '<div class="aviso info">Solo gerencia y calidad.</div>'); return; }
      s.innerHTML = OB.marco('🚨 Incidentes de seguridad de la información', '<p class="muted">Pérdida, robo, acceso indebido o envío equivocado de datos. Si la IPS está inscrita en el RNBD, el incidente se reporta a la SIC dentro de los 15 días hábiles siguientes a conocerlo.</p><button class="btn" data-n>+ Incidente</button>' +
        (D.i.length ? D.i.map(x => '<div class="ob-r" style="--c:' + (x.estado === 'CERRADO' ? COL.verde : COL.rojo) + '" data-i="' + x.id + '"><span class="ob-pill">' + E(x.estado) + '</span><b>' + fch(x.fecha) + ' · ' + E(String(x.descripcion || '').slice(0, 90)) + '</b><small>' + E(x.datos_afectados || '') + (x.titulares_n ? ' · ' + x.titulares_n + ' titulares' : '') + (x.reportado_sic ? ' · reportado a la SIC ' + fch(x.fecha_reporte) : '') + '</small></div>').join('') : '<div class="ob-al verde" style="cursor:default">✔ Sin incidentes.</div>'));
      const ed = x => OB.ficha('Incidente de seguridad', [{ k: 'fecha', l: '¿Cuándo se supo?', t: 'fecha', req: true, def: hoy() }, { k: 'descripcion', l: '¿Qué pasó?', t: 'area', req: true }, { k: 'datos_afectados', l: '¿Qué datos se afectaron?', t: 'texto' }, { k: 'titulares_n', l: '¿Cuántas personas?', t: 'num' }, { k: 'acciones', l: '¿Qué se hizo para contenerlo y que no se repita?', t: 'area' }, { k: 'reportado_sic', l: '¿Se reportó a la SIC?', t: 'si', def: false }, { k: 'fecha_reporte', l: 'Fecha del reporte', t: 'fecha', si: v => v.reportado_sic }, { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTO', o: [['ABIERTO', 'Abierto'], ['CERRADO', 'Cerrado']] }],
        x || {}, async v => { await OB.guardar('dp_incidentes', v); OB.refrescar(); }, { borrar: x ? async v => { await OB.borrar('dp_incidentes', v.id); OB.refrescar(); } : null });
      s.querySelector('[data-n]').onclick = () => ed(null);
      s.querySelectorAll('[data-i]').forEach(b => b.onclick = () => ed(D.i.find(x => x.id == b.dataset.i)));
    };
    OB.mod({ id: 'datos', orden: 7, ico: '🔐', nom: 'Datos personales', corto: 'Datos personales', desc: 'Política, autorizaciones, bases de datos, consultas y reclamos', resumen, vistas: V });
  }
})();
