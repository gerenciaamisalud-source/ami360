/* AMI SALUD 360 Nube · RIPS (v351 · 28 dic 2026: en el RIPS de la clínica van consultas y procedimientos; los productos sin procedimiento en la factura son venta de farmacia y no van;
   los insumos y dispositivos sin CUM (marca prod_tipo_rips = INSUMO) van en «otros servicios» tipo 01 con el código propio del 360; los medicamentos aplicados en un
   procedimiento siguen yendo como medicamentos mientras rips_config · med_clinica = INCLUIR (EXCLUIR los saca).
   Antes: v350 · 28 dic 2026: concentración, unidad, forma farmacéutica y unidad mínima de dispensación salen del catálogo med_codigos.rips_*; generación automática de las FEV de salud sin RIPS para que el servidor las envíe al MUV)
   Antes: v332 · 28 dic 2026: estructura del Documento Técnico 1 versión 003 del 15 jul 2026 · CIE-11, codigoVIDA, registroSIRAS,
   vrDispensacion en otros servicios; todos los campos salen en el JSON (null o 0 si no hay dato, num. 1.7); aviso de ventas sin factura electrónica)
   Antes: v318 · 24 dic 2026
   RIPS como soporte de la factura electrónica de venta (FEV) en salud · Resolución 948 de 2026 (derogó la 2275 de 2023, la 558 y la 1884 de 2024).
   Desde el 1 jun 2026 las reglas del Mecanismo Único de Validación (MUV) que antes solo avisaban ahora RECHAZAN; desde el 1 jul 2026 rigen los
   cambios de estructura (Documentos Técnicos 1 y 2 del micrositio FEV-RIPS). Sin CUV el pagador (EPS, FOMAG, aseguradora) no recibe la factura.
   Qué hace:
     · Bandeja de las facturas electrónicas (prefijos AMI y FAR) con su estado: pendiente · con errores · listo · enviado · validado con CUV · rechazado · no aplica.
     · Arma el JSON del RIPS por factura con lo que ya está en el 360 (factura, atenciones, historia firmada, ficha del paciente, CUPS y CUM).
     · Validador local previo (art. 9): estructura, códigos de las tablas SISPRO, coherencias edad/sexo/CUPS/CIE-10 y que los valores cuadren con la factura.
       Cada error sale en palabras simples con cómo arreglarlo.
     · Descarga del JSON (uno o el lote del mes), carga del resultado del MUV (CUV o errores) y envío por API si gerencia lo activa.
   Envío: MANUAL (por defecto) · API_LOCAL (Docker FEV-RIPS en el PC de la oficina; la clave se escribe en el momento y no se guarda)
          · API_NUBE (Edge Function «rips_muv» con secretos de Supabase; código en edge_rips_muv.ts).
   Base: ami360.rips_facturas, rips_eventos, rips_config, rips_ref_codigos; rpc rips_bandeja, rips_insumos, rips_codigos.
   RLS: ven gerencia, administrativo y calidad; escriben gerencia y administrativo; configuración solo gerencia. Nada para anon.
   No modifica facturas ni atenciones. Aquí no hay datos de pacientes: todo sale de la base. */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const P$ = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const rol = () => ((window.czVista && window.czVista()) || yo() || {}).rol || '';
  const puedeVer = () => /^(GERENCIA|ADMINISTRATIVO|CALIDAD)$/.test(rol());
  const puedeEsc = () => /^(GERENCIA|ADMINISTRATIVO)$/.test(rol());
  const esGer = () => rol() === 'GERENCIA';
  const quien = () => window.CZ_VISTA_NOMBRE || (yo() || {}).nombre || 'usuario';
  const fch = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; };

  const EST = {
    PENDIENTE: ['Pendiente', '#9a5b00', '#fff3dd', '⏳'], CON_ERRORES: ['Con errores', '#b3261e', '#fde3e0', '🔴'], LISTO: ['Listo', '#0f6f5c', '#e0f5ec', '🟢'],
    ENVIADO: ['Enviado', '#1d5fa8', '#eef6ff', '📤'], VALIDADO: ['Validado con CUV', '#0b5d3b', '#c9f0dc', '✅'], RECHAZADO: ['Rechazado', '#8c1d18', '#f9d2cd', '⛔'],
    NO_APLICA: ['No aplica', '#555', '#eee', '➖']
  };
  const pill = e => { const x = EST[e] || EST.PENDIENTE; return '<span class="rpP" style="color:' + x[1] + ';background:' + x[2] + '">' + x[3] + ' ' + x[0] + '</span>'; };

  /* Campos oficiales del Documento Técnico 1 (Res. 948/2026). Lo que no esté aquí ni en «campos_extra» se quita antes de descargar o enviar. */
  const CAMPOS = {
    T: ['numDocumentoIdObligado', 'numFactura', 'tipoNota', 'numNota', 'usuarios'],
    U: ['tipoDocumentoIdentificacion', 'numDocumentoIdentificacion', 'tipoUsuario', 'fechaNacimiento', 'codSexo', 'codPaisResidencia', 'codMunicipioResidencia', 'codZonaTerritorialResidencia', 'incapacidad', 'consecutivo', 'codPaisOrigen', 'registroSIRAS', 'servicios'],
    consultas: ['codPrestador', 'fechaInicioAtencion', 'numAutorizacion', 'codConsulta', 'modalidadGrupoServicioTecSal', 'grupoServicios', 'codServicio', 'finalidadTecnologiaSalud', 'causaMotivoAtencion', 'codDiagnosticoPrincipal', 'codDiagnosticoPrincipalCIE11', 'nomCodDiagnosticoPrincipalCIE11', 'codDiagnosticoRelacionado1', 'codDiagnosticoRelacionado1CIE11', 'nomCodDiagnosticoRelacionado1CIE11', 'codDiagnosticoRelacionado2', 'codDiagnosticoRelacionado2CIE11', 'nomCodDiagnosticoRelacionado2CIE11', 'codDiagnosticoRelacionado3', 'codDiagnosticoRelacionado3CIE11', 'nomCodDiagnosticoRelacionado3CIE11', 'tipoDiagnosticoPrincipal', 'tipoDocumentoIdentificacion', 'numDocumentoIdentificacion', 'vrServicio', 'conceptoRecaudo', 'valorPagoModerador', 'numFEVPagoModerador', 'codigoVIDA', 'consecutivo'],
    procedimientos: ['codPrestador', 'fechaInicioAtencion', 'idMIPRES', 'numAutorizacion', 'codProcedimiento', 'viaIngresoServicioSalud', 'modalidadGrupoServicioTecSal', 'grupoServicios', 'codServicio', 'finalidadTecnologiaSalud', 'tipoDocumentoIdentificacion', 'numDocumentoIdentificacion', 'codDiagnosticoPrincipal', 'codDiagnosticoPrincipalCIE11', 'nomCodDiagnosticoPrincipalCIE11', 'codDiagnosticoRelacionado', 'codDiagnosticoRelacionadoCIE11', 'nomCodDiagnosticoRelacionadoCIE11', 'codComplicacion', 'codComplicacionCIE11', 'nomCodComplicacionCIE11', 'vrServicio', 'conceptoRecaudo', 'valorPagoModerador', 'numFEVPagoModerador', 'codigoVIDA', 'consecutivo'],
    /* Doc. Técnico 1 v003: en medicamentos ya no va numAutorizacion (se eliminó desde el 1 jun 2026) */
    medicamentos: ['codPrestador', 'idMIPRES', 'fechaDispensAdmon', 'codDiagnosticoPrincipal', 'codDiagnosticoPrincipalCIE11', 'nomCodDiagnosticoPrincipalCIE11', 'codDiagnosticoRelacionado', 'codDiagnosticoRelacionadoCIE11', 'nomCodDiagnosticoRelacionadoCIE11', 'tipoMedicamento', 'codTecnologiaSalud', 'nomTecnologiaSalud', 'concentracionMedicamento', 'unidadMedida', 'formaFarmaceutica', 'unidadMinDispensa', 'cantidadMedicamento', 'diasTratamiento', 'tipoDocumentoIdentificacion', 'numDocumentoIdentificacion', 'vrUnitMedicamento', 'vrDispensacion', 'vrServicio', 'conceptoRecaudo', 'valorPagoModerador', 'numFEVPagoModerador', 'codigoVIDA', 'consecutivo'],
    otrosServicios: ['codPrestador', 'numAutorizacion', 'idMIPRES', 'fechaSuministroTecnologia', 'tipoOS', 'codTecnologiaSalud', 'nomTecnologiaSalud', 'cantidadOS', 'tipoDocumentoIdentificacion', 'numDocumentoIdentificacion', 'vrUnitOS', 'vrDispensacion', 'vrServicio', 'conceptoRecaudo', 'valorPagoModerador', 'numFEVPagoModerador', 'codigoVIDA', 'consecutivo']
  };
  /* Campos numéricos (tipo N): si no hay dato van en 0, no en null (num. 1.4 y 1.7 del Doc. Técnico 1) */
  const NUMERICOS = new Set(['consecutivo', 'codServicio', 'vrServicio', 'valorPagoModerador', 'vrUnitMedicamento', 'vrDispensacion', 'vrUnitOS', 'cantidadMedicamento', 'cantidadOS', 'diasTratamiento', 'concentracionMedicamento', 'unidadMedida', 'unidadMinDispensa']);
  /* Campos CIE-11 y Código VIDA: van siempre en el JSON; quedan en null mientras la historia no los capture (transición) */
  const CIE11 = k => /CIE11$/.test(k);
  /* Pueden ir en null */
  const NULOS = new Set(['tipoNota', 'numNota', 'numAutorizacion', 'idMIPRES', 'codDiagnosticoRelacionado', 'codDiagnosticoRelacionado1', 'codDiagnosticoRelacionado2', 'codDiagnosticoRelacionado3', 'codComplicacion', 'numFEVPagoModerador', 'vrDispensacion', 'diasTratamiento', 'registroSIRAS', 'codigoVIDA']);
  const puedeNull = (k, sec) => NULOS.has(k) || CIE11(k) || (sec === 'medicamentos' && /^(tipoDocumentoIdentificacion|numDocumentoIdentificacion)$/.test(k));
  const REF_CAMPO = {
    tipoDocumentoIdentificacion: 'TipoIdPISIS', tipoUsuario: 'RIPSTipoUsuarioVersion2', codSexo: 'Sexo', codZonaTerritorialResidencia: 'ZonaVersion2', incapacidad: 'LstSiNo',
    modalidadGrupoServicioTecSal: 'ModalidadAtencion', grupoServicios: 'GrupoServicios', finalidadTecnologiaSalud: 'RIPSFinalidadConsultaVersion2', causaMotivoAtencion: 'RIPSCausaExternaVersion2',
    tipoDiagnosticoPrincipal: 'RIPSTipoDiagnosticoPrincipalVersion2', conceptoRecaudo: 'conceptoRecaudo', viaIngresoServicioSalud: 'ViaIngresoUsuario', tipoMedicamento: 'TipoMedicamentoPOSVersion2', tipoOS: 'TipoOtrosServicios'
  };
  const NOMBRE = {
    tipoDocumentoIdentificacion: 'tipo de documento', numDocumentoIdentificacion: 'número de documento', tipoUsuario: 'tipo de usuario', fechaNacimiento: 'fecha de nacimiento', codSexo: 'sexo',
    codPaisResidencia: 'país de residencia', codMunicipioResidencia: 'municipio de residencia', codZonaTerritorialResidencia: 'zona (urbana o rural)', incapacidad: 'incapacidad (sí/no)', codPaisOrigen: 'país de origen',
    codPrestador: 'código del prestador', fechaInicioAtencion: 'fecha y hora de la atención', codConsulta: 'código CUPS de la consulta', codProcedimiento: 'código CUPS del examen o procedimiento',
    modalidadGrupoServicioTecSal: 'modalidad', grupoServicios: 'grupo de servicio', codServicio: 'código del servicio habilitado', finalidadTecnologiaSalud: 'finalidad', causaMotivoAtencion: 'causa de la atención',
    codDiagnosticoPrincipal: 'diagnóstico principal (CIE-10)', tipoDiagnosticoPrincipal: 'tipo de diagnóstico', vrServicio: 'valor del servicio', conceptoRecaudo: 'concepto de recaudo', valorPagoModerador: 'valor de copago o cuota',
    viaIngresoServicioSalud: 'vía de ingreso', fechaDispensAdmon: 'fecha de entrega del medicamento', tipoMedicamento: 'tipo de medicamento', codTecnologiaSalud: 'código CUM del medicamento', nomTecnologiaSalud: 'nombre del medicamento',
    concentracionMedicamento: 'concentración', unidadMedida: 'unidad de medida', formaFarmaceutica: 'forma farmacéutica', unidadMinDispensa: 'unidad mínima de dispensación', cantidadMedicamento: 'cantidad', vrUnitMedicamento: 'valor unitario', consecutivo: 'consecutivo',
    fechaSuministroTecnologia: 'fecha de uso del insumo', tipoOS: 'tipo de otro servicio', cantidadOS: 'cantidad', vrUnitOS: 'valor unitario'
  };
  const SEC_TXT = { consultas: 'Consulta', procedimientos: 'Examen o procedimiento', medicamentos: 'Medicamento', otrosServicios: 'Otro servicio', urgencias: 'Urgencias', hospitalizacion: 'Hospitalización', recienNacidos: 'Recién nacido' };

  /* Cómo arreglar cada dato que falta (dónde se corrige en el 360) */
  const ARREGLO = {
    tipoDocumentoIdentificacion: 'Complete el tipo de documento en la ficha del paciente (Pacientes → ficha).',
    fechaNacimiento: 'Complete la fecha de nacimiento en la ficha del paciente.', codSexo: 'Complete el sexo en la ficha del paciente.',
    codMunicipioResidencia: 'Escoja el municipio de residencia de la lista en la ficha del paciente.', codZonaTerritorialResidencia: 'Marque zona urbana o rural en la ficha del paciente.',
    codConsulta: 'La historia debe quedar en una especialidad habilitada; si es otra, avise a gerencia.', codProcedimiento: 'Fije el código CUPS del servicio en Historias → «Códigos CUPS que faltan».',
    codDiagnosticoPrincipal: 'El profesional debe poner el diagnóstico CIE-10 en la historia antes de firmar.', numDocumentoIdentificacion: 'Falta la cédula del profesional que atendió (historia firmada o resultado firmado).',
    finalidadTecnologiaSalud: 'Revise la finalidad en el cuadro RIPS de la historia.', causaMotivoAtencion: 'Revise la causa de la atención en el cuadro RIPS de la historia.',
    tipoDiagnosticoPrincipal: 'Marque en la historia si el diagnóstico es impresión, confirmado nuevo o confirmado repetido.',
    codTecnologiaSalud: 'Asigne el código CUM del producto en Farmacia (códigos de medicamentos).',
    concentracionMedicamento: 'Complete en el catálogo del producto la concentración, la unidad y la forma farmacéutica según el CUM del INVIMA.',
    unidadMedida: 'Complete en el catálogo del producto la unidad de medida (tabla UMM de SISPRO).', formaFarmaceutica: 'Complete en el catálogo del producto la forma farmacéutica (tabla FFM).',
    unidadMinDispensa: 'Complete en el catálogo del producto la unidad mínima de dispensación (tabla UPR).'
  };

  let REF = null, CIE = null, DIV = null, CFG = null, S = { mes: hoy().slice(0, 7), filtro: '', lista: [] }, CLAVE_MEM = null;

  async function refs() {
    if (!REF) { const { data, error } = await sb.from('rips_ref_codigos').select('tabla,codigo,nombre').limit(2000); if (error) throw new Error(error.message); REF = {}; (data || []).forEach(r => { (REF[r.tabla] = REF[r.tabla] || {})[r.codigo] = r.nombre; }); }
    if (!CIE) { try { CIE = new Set((await (await fetch('cie10.json')).json()).map(x => x[0])); } catch (e) { CIE = null; } }
    if (!DIV) { try { DIV = new Set((await (await fetch('divipola.json')).json()).map(x => x[0])); } catch (e) { DIV = null; } }
    if (!CFG) { const { data } = await sb.from('rips_config').select('clave,valor'); CFG = { nit: '901164275', cod_prestador: '170420263901', modo_envio: 'MANUAL', api_local_url: 'https://localhost:9443', far_particular: 'NO_APLICA', med_clinica: 'INCLUIR', campos_extra: [] }; (data || []).forEach(r => { CFG[r.clave] = r.valor; }); }
  }

  /* ───────── Generador ───────── */
  const NOSALUD = /^(TARJETA|USUARIO ADIC|CERTIFICADO|DOMICILIO|ENVIO|ENVÍO|PAPELER|FOTOCOPIA)/;
  const esConsulta = n => /^(CONSULTA|CONTROL)\b/.test(n);
  const grupoDe = (n, cups, sec) => /ECOGRAF|ULTRASONO|DOPPLER|RADIOGRAF/.test(n) ? 'IMAGEN' : (String(cups || '').startsWith('90') || sec === 'LABORATORIO') ? 'LABORATORIO' : 'PROCEDIMIENTO';
  const fh = s => { if (!s) return null; const t = String(s); if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(t)) return t; const d = new Date(t); if (isNaN(d)) return t.slice(0, 10) + ' 08:00'; return new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' '); };
  const edadAnios = (nac, f) => { if (!nac || !f) return null; const a = new Date(String(nac).slice(0, 10) + 'T12:00:00'), b = new Date(String(f).slice(0, 10) + 'T12:00:00'); let y = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--; return y; };
  const tipoUsuario = (ent, P) => { if (!ent) return '12'; const c = ent.clase || ''; if (c === 'PREPAGADA') return '11'; if (c === 'ASEGURADORA') return '09'; if (c === 'EPS' || c === 'PUBLICA') return { CONTRIBUTIVO_COTIZANTE: '01', CONTRIBUTIVO_BENEFICIARIO: '02', SUBSIDIADO: '04', SIN_AFILIACION: '05', ESPECIAL: '06' }[(P || {}).afiliacion] || null; return '12'; };
  const sexo = P => { const s = String((P || {}).sexo || ''); if (window.HCF && HCF.hombre && HCF.hombre(P)) return 'M'; if (window.HCF && HCF.mujer && HCF.mujer(P)) return 'F'; if (/^h|^masc/i.test(s)) return 'M'; if (/^f|^fem|^m$/i.test(s)) return 'F'; if (/^i/i.test(s)) return 'I'; return null; };
  const dane = P => { const m = (P || {}).municipio_cod || (P || {}).municipio; if (!m) return null; if (/^\d{5}$/.test(String(m))) return String(m); return (window.HCF && HCF.dane ? HCF.dane(m) : '') || null; };

  function generar(I) {
    const f = I.factura || {}, P = I.paciente || {}, ent = I.entidad, prob = [], cfg = CFG;
    const pref = (f.fe_numero || '').slice(0, 3), items = (f.items || []).filter(i => Number(i.precio) * Number(i.cantidad || 1) > 0 || Number(i.precio) > 0);
    const ctx = { factura: f, entidad: ent, paciente: P, particular: !ent, total: Number(f.total) || 0, nosalud: [], farmacia: [] };
    if (pref === 'FAR' && !ent && cfg.far_particular !== 'GENERAR') return { noAplica: 'Venta de droguería a un particular (sin EPS ni pagador): no se reporta RIPS. Gerencia puede cambiar este criterio en Configuración.', ctx };
    const at = I.atenciones || [], hc = I.historias || [], cit = I.citas || [];
    const cod = (cfg.cod_prestador || '170420263901') + '', nit = (cfg.nit || '901164275') + '';
    const fAt = sec => at.find(a => a.seccion === sec && a.estado !== 'ANULADA') || at[0] || {};
    const horaF = fh((at[0] || {}).hora || f.creado);
    const recaudo = { conceptoRecaudo: '05', valorPagoModerador: 0, numFEVPagoModerador: null };
    const U = {
      tipoDocumentoIdentificacion: P.tipo_doc || f.tipo_doc || null, numDocumentoIdentificacion: P.documento || f.documento || null, tipoUsuario: tipoUsuario(ent, P), fechaNacimiento: P.fecha_nac || null,
      codSexo: sexo(P), codPaisResidencia: '170', codMunicipioResidencia: dane(P), codZonaTerritorialResidencia: P.zona || null, incapacidad: '02', consecutivo: 1, codPaisOrigen: P.pais_origen || '170', servicios: {}
    };
    if (!I.paciente) prob.push({ n: 'error', c: 'L-PAC', campo: 'usuario', m: 'El paciente de la factura no tiene ficha en el 360.', a: 'Créele la ficha en Pacientes con el mismo documento de la factura.' });
    const Z = k => (U.servicios[k] = U.servicios[k] || []);
    /* v351 · ¿la factura tiene un procedimiento hecho en la clínica? (renglón de servicio que no es consulta, o atención de la sección PROCEDIMIENTOS).
       Solo así los medicamentos e insumos de la factura se aplicaron en la clínica; si no, son venta de farmacia y no van en el RIPS. */
    const srv = items.filter(i => !i.codigo && !NOSALUD.test(String(i.nombre || '').toUpperCase().trim()));
    ctx.enClinica = at.some(a => /PROCED|INYECT|ENFERM/i.test(a.seccion || '') && a.estado !== 'ANULADA') || srv.some(i => !esConsulta(String(i.nombre || '').toUpperCase().trim()) && grupoDe(String(i.nombre || '').toUpperCase(), (I.cups || {})[String(i.nombre || '').toUpperCase().trim()], '') === 'PROCEDIMIENTO');
    { const h = hc.find(x => !/ecograf|radiolog/i.test(x.especialidad || '')), d = h && ((h.contenido || {}).diagnosticos || []).find(z => z && z.cie10); ctx.dxProc = d ? String(d.cie10).toUpperCase().replace(/\./g, '') : null; ctx.profProc = (h && h.profesional_cedula) || null; }
    const usados = new Set();
    items.forEach(it => {
      const n = String(it.nombre || '').toUpperCase().trim(), cant = Number(it.cantidad) || 1, vr = Math.round(Number(it.precio) * cant);
      if (NOSALUD.test(n)) { ctx.nosalud.push({ n, vr }); return; }
      if (it.codigo) { /* v351 · producto de inventario: se mira la marca del catálogo (prod_tipo_rips) */
        const m = (I.cum || {})[it.codigo] || {}, t = ((I.tipos || {})[it.codigo] || {}).tipo || (m.cum ? 'MEDICAMENTO' : 'DUDA'), a = fAt(ctx.enClinica ? 'PROCEDIMIENTOS' : 'MEDICAMENTOS');
        /* Sin procedimiento de la clínica en la factura = venta de farmacia: no va en el RIPS de la clínica (decisión de gerencia, 28-dic-2026) */
        /* (las facturas FAR a un pagador siguen como antes: son dispensación y sí llevan sus medicamentos) */
        if (pref !== 'FAR' && (!ctx.enClinica || t === 'OTRO' || (t === 'MEDICAMENTO' && cfg.med_clinica === 'EXCLUIR'))) { ctx.farmacia.push({ n, vr, t }); return; }
        if (t === 'INSUMO') { /* dispositivo médico o insumo sin CUM usado en el procedimiento: «otros servicios», tipo 01 (Res. 2275/2023 · Doc. Técnico 1) */
          Z('otrosServicios').push(Object.assign({ codPrestador: cod, numAutorizacion: null, idMIPRES: null, fechaSuministroTecnologia: fh(a.hora) || horaF, tipoOS: '01',
            /* S06: sin código UDI/IDM se usa el código propio del facturador (código del producto en el 360) */ codTecnologiaSalud: String(it.codigo), nomTecnologiaSalud: String(it.nombre || '').trim().slice(0, 60) || null,
            cantidadOS: cant, tipoDocumentoIdentificacion: 'CC', numDocumentoIdentificacion: ctx.profProc || null, vrUnitOS: Math.round(Number(it.precio) || 0), vrServicio: vr }, recaudo, { consecutivo: Z('otrosServicios').length + 1, vrDispensacion: null, _nombre: n }));
          return;
        }
        if (t !== 'MEDICAMENTO') prob.push({ n: 'error', c: 'L-TIPO', campo: 'medicamentos', m: '«' + n.toLowerCase() + '»: el producto no está marcado como medicamento ni como insumo en el catálogo.', a: 'Gerencia: márquelo en la lista de productos (prod_tipo_rips) como MEDICAMENTO o INSUMO y vuelva a «Revisar».' });
        /* medicamento aplicado en la clínica dentro de un procedimiento (rips_config · med_clinica = INCLUIR) */
        Z('medicamentos').push(Object.assign({ codPrestador: cod, numAutorizacion: null, idMIPRES: null, fechaDispensAdmon: fh(a.hora) || horaF, codDiagnosticoPrincipal: ctx.dxProc || null, codDiagnosticoRelacionado: null, tipoMedicamento: '01',
          codTecnologiaSalud: m.cum || null, nomTecnologiaSalud: String(it.nombre || '').trim() || null, /* v350: del catálogo (med_codigos.rips_*, cruce INVIMA + IUM SISPRO) */ concentracionMedicamento: m.conc != null ? Number(m.conc) : null, unidadMedida: m.umm ? Number(m.umm) : null, formaFarmaceutica: m.ffm || null, unidadMinDispensa: m.upr ? Number(m.upr) : null,
          cantidadMedicamento: cant, diasTratamiento: null, tipoDocumentoIdentificacion: null, numDocumentoIdentificacion: null, vrUnitMedicamento: Math.round(Number(it.precio) || 0), vrServicio: vr }, recaudo, { consecutivo: Z('medicamentos').length + 1, vrDispensacion: null, _nombre: n }));
        if (m.duda) prob.push({ n: 'aviso', c: 'L-CUM', campo: 'medicamentos', m: '«' + n.toLowerCase() + '»: el código CUM quedó con duda (' + m.duda + ').', a: 'Revise el CUM del producto en Farmacia.' });
        return;
      }
      if (esConsulta(n)) { /* consulta: sale de la historia firmada */
        const a = at.find(x => x.seccion === 'CONSULTA' && !usados.has('a' + x.id)) || fAt('CONSULTA'); usados.add('a' + a.id);
        const h = hc.find(x => !usados.has('h' + x.id) && a.cita_codigo && x.cita_codigo === a.cita_codigo) || hc.find(x => !usados.has('h' + x.id) && !x.cita_codigo) || hc.find(x => !usados.has('h' + x.id));
        if (h) usados.add('h' + h.id);
        let r = null; try { r = h && window.HCF && HCF.rips ? HCF.rips(h, P, cit.find(c => c.codigo === a.cita_codigo) || a, vr) : null; } catch (e) { r = null; }
        if (r) {
          if (r.incapacidad === '01') U.incapacidad = '01';
          (r.servicios.consultas || []).forEach(c => { Z('consultas').push(Object.assign(c, recaudo, { vrServicio: vr, consecutivo: Z('consultas').length + 1 })); });
          (r.servicios.procedimientos || []).forEach(p => { Z('procedimientos').push(Object.assign(p, recaudo, { consecutivo: Z('procedimientos').length + 1 })); });
          if (!(r.servicios.consultas || []).length && !(r.servicios.procedimientos || []).length) prob.push({ n: 'error', c: 'L-HC', campo: 'consultas', m: '«' + n.toLowerCase() + '»: la historia no generó registro RIPS.', a: 'Revise que la historia sea de una especialidad habilitada y esté completa.' });
        } else {
          Z('consultas').push(Object.assign({ codPrestador: cod, fechaInicioAtencion: fh(a.hora) || horaF, numAutorizacion: null, codConsulta: null, modalidadGrupoServicioTecSal: '01', grupoServicios: '01', codServicio: null,
            finalidadTecnologiaSalud: null, causaMotivoAtencion: null, codDiagnosticoPrincipal: null, codDiagnosticoRelacionado1: null, codDiagnosticoRelacionado2: null, codDiagnosticoRelacionado3: null, tipoDiagnosticoPrincipal: null,
            tipoDocumentoIdentificacion: 'CC', numDocumentoIdentificacion: null, vrServicio: vr }, recaudo, { consecutivo: Z('consultas').length + 1 }));
          prob.push({ n: 'error', c: 'L-HC', campo: 'consultas', m: '«' + n.toLowerCase() + '»: no hay historia clínica FIRMADA de esa atención.', a: 'El profesional debe terminar y firmar la historia; luego vuelva a «Revisar».' });
        }
        return;
      }
      /* examen, imagen o procedimiento */
      const cups = (I.cups || {})[n] || null, a = fAt(/LAB/.test(n) ? 'LABORATORIO' : (at[0] || {}).seccion), g = grupoDe(n, cups, a.seccion);
      const hDia = hc.find(x => g === 'IMAGEN' ? /ecograf|radiolog/i.test(x.especialidad || '') : !/ecograf|radiolog/i.test(x.especialidad || ''));
      const dx = hDia && ((hDia.contenido || {}).diagnosticos || []).find(d => d && d.cie10);
      const prof = g === 'LABORATORIO' ? I.lab_cc : hDia && hDia.profesional_cedula;
      /* un servicio del 360 puede agrupar varios CUPS («903815+903816…»): va un registro por código y el valor en el primero */
      String(cups || '').split('+').map(x => x.trim()).filter((x, k, A) => x || A.length === 1).forEach((cu, k) => Z('procedimientos').push(Object.assign({ codPrestador: cod, fechaInicioAtencion: fh(a.hora) || horaF, idMIPRES: null, numAutorizacion: null, codProcedimiento: cu || null,
        viaIngresoServicioSalud: hDia ? '02' : '01', modalidadGrupoServicioTecSal: '01', grupoServicios: g === 'PROCEDIMIENTO' ? '01' : '02', codServicio: g === 'IMAGEN' ? 745 : g === 'LABORATORIO' ? 706 : 328,
        finalidadTecnologiaSalud: g === 'PROCEDIMIENTO' ? '16' : '15', tipoDocumentoIdentificacion: 'CC', numDocumentoIdentificacion: prof || null,
        codDiagnosticoPrincipal: dx ? String(dx.cie10).toUpperCase().replace(/\./g, '') : (g === 'IMAGEN' ? 'Z016' : g === 'LABORATORIO' ? 'Z017' : null), codDiagnosticoRelacionado: null, codComplicacion: null, vrServicio: k ? 0 : vr }, recaudo, { consecutivo: Z('procedimientos').length + 1, _nombre: n })));
      if (!cups) prob.push({ n: 'error', c: 'L-CUPS', campo: 'procedimientos', m: '«' + n.toLowerCase() + '» no tiene código CUPS.', a: ARREGLO.codProcedimiento });
    });
    /* Lo de farmacia no va en el RIPS; pero si quedó cobrado en la factura electrónica de la clínica, el RIPS no sumaría lo mismo que la FEV y el MUV lo rechaza:
       por eso queda como error (no se envía ni se reintenta) hasta que se haga la nota crédito y se facture aparte con prefijo FAR. */
    if (ctx.farmacia.length) prob.push({ n: 'error', c: 'RVG08', campo: 'factura', m: 'Van fuera del RIPS de la clínica (venta de farmacia' + (cfg.med_clinica === 'EXCLUIR' ? ' o medicamento excluido por gerencia' : '') + '): ' + ctx.farmacia.map(z => z.n.toLowerCase().slice(0, 40)).join(', ') + ' · ' + P$(ctx.farmacia.reduce((q, z) => q + z.vr, 0)) + '. Como están cobrados en esta factura electrónica, el RIPS no suma lo mismo que la factura.', a: 'Haga nota crédito por esos productos y factúrelos aparte por farmacia (prefijo FAR); después vuelva a «Revisar».' });
    if (ctx.nosalud.length) prob.push({ n: 'error', c: 'RVG08', campo: 'factura', m: 'La factura incluye cosas que no son servicios de salud (' + ctx.nosalud.map(x => x.n.toLowerCase()).join(', ') + ') y no van en el RIPS; por eso el valor no cuadra.', a: 'Facture esos conceptos en una factura aparte (o con nota crédito) para que el RIPS cuadre con la FEV.' });
    Object.keys(U.servicios).forEach(k => { if (!U.servicios[k].length) delete U.servicios[k]; });
    const rips = { numDocumentoIdObligado: nit, numFactura: f.fe_numero || null, tipoNota: null, numNota: null, usuarios: [U] };
    return { rips, prob, ctx };
  }

  /* Deja solo los campos oficiales (y los que gerencia agregue en campos_extra) */
  function limpiar(r) {
    const X = new Set([].concat(CFG.campos_extra || [])), keep = (o, L) => { const z = {}; L.forEach(k => { z[k] = k in o && o[k] !== undefined && o[k] !== '' ? o[k] : (NUMERICOS.has(k) ? 0 : null); }); [...X].forEach(k => { if (k in o && !(k in z)) z[k] = o[k]; }); return z; };
    const o = keep(r, CAMPOS.T); o.usuarios = (r.usuarios || []).map(u => { const v = keep(u, CAMPOS.U); if (v.incapacidad === '01' || v.incapacidad === '02') v.incapacidad = v.incapacidad === '01' ? 'SI' : 'NO'; /* MUV/Afacturar piden SI/NO (Teleinte 28-dic-2026) */ v.servicios = {}; Object.keys(u.servicios || {}).forEach(s => { if (CAMPOS[s]) v.servicios[s] = u.servicios[s].map(x => keep(x, CAMPOS[s])); }); return v; });
    return o;
  }

  /* ───────── Validador local (art. 9 Res. 948/2026) ───────── */
  async function validar(G) {
    const L = (G.prob || []).slice(), r = G.rips, ctx = G.ctx, f = ctx.factura, ff = String(f.fe_en || f.fecha || '').slice(0, 10) || hoy();
    const add = (n, c, campo, m, a) => L.push({ n, c, campo, m, a: a || ARREGLO[campo.split('.').pop()] || '' });
    if (!r.numFactura) add('error', 'RVG01', 'numFactura', 'La factura no tiene número de factura electrónica.', 'Primero emita la factura electrónica (botón ⚡) y luego genere el RIPS.');
    if (String(r.numDocumentoIdObligado) !== '901164275') add('error', 'RVC001', 'numDocumentoIdObligado', 'El NIT del facturador no es el de AMI SALUD (901164275).', 'Gerencia: revise el NIT en Configuración.');
    const todos = [], cupsCod = new Set();
    (r.usuarios || []).forEach((u, ui) => {
      const pre = 'Paciente: ';
      CAMPOS.U.filter(k => k !== 'servicios').forEach(k => { const v = u[k]; if ((v == null || v === '') && !NULOS.has(k) && !(/^codMunicipioResidencia|^codZonaTerritorialResidencia/.test(k) && u.codPaisResidencia !== '170')) add('error', 'RVC-U', 'usuario.' + k, pre + 'falta ' + (NOMBRE[k] || k) + '.'); else if (REF_CAMPO[k] && v != null && REF && REF[REF_CAMPO[k]] && !REF[REF_CAMPO[k]][String(v)]) add('error', 'RVC-T', 'usuario.' + k, pre + 'el código «' + v + '» de ' + (NOMBRE[k] || k) + ' no está en la tabla oficial.'); });
      if (u.codMunicipioResidencia && DIV && !DIV.has(String(u.codMunicipioResidencia))) add('error', 'RVC-T', 'usuario.codMunicipioResidencia', pre + 'el municipio «' + u.codMunicipioResidencia + '» no existe en la DIVIPOLA.');
      if (u.fechaNacimiento && String(u.fechaNacimiento) > hoy()) add('error', 'RVC006', 'usuario.fechaNacimiento', pre + 'la fecha de nacimiento está en el futuro.');
      const ed = edadAnios(u.fechaNacimiento, ff), td = u.tipoDocumentoIdentificacion;
      if (ed != null && td) {
        if (td === 'CC' && ed < 18) add('error', 'RVC007', 'usuario.tipoDocumentoIdentificacion', pre + 'tiene ' + ed + ' años y figura con cédula de ciudadanía.', 'Corrija el tipo de documento (TI o RC) o la fecha de nacimiento en la ficha.');
        if (td === 'TI' && (ed < 7 || ed >= 18)) add('error', 'RVC007', 'usuario.tipoDocumentoIdentificacion', pre + 'tiene ' + ed + ' años y figura con tarjeta de identidad.', 'Corrija el tipo de documento o la fecha de nacimiento en la ficha.');
        if (td === 'RC' && ed >= 18) add('error', 'RVC007', 'usuario.tipoDocumentoIdentificacion', pre + 'tiene ' + ed + ' años y figura con registro civil.', 'Corrija el tipo de documento en la ficha.');
        if (td === 'RC' && ed >= 7 && ed < 18) add('aviso', 'RVC007', 'usuario.tipoDocumentoIdentificacion', pre + 'tiene ' + ed + ' años y figura con registro civil; a esa edad suele ser tarjeta de identidad.', 'Verifique el documento del paciente.');
      }
      /* U12 registroSIRAS: obligatorio con tipo de usuario 10 o 14 (rechazo desde el 1 sep 2026); en los demás va null */
      if (/^(10|14)$/.test(String(u.tipoUsuario || '')) && !u.registroSIRAS) add('error', 'RVC-U12', 'usuario.registroSIRAS', pre + 'el tipo de usuario ' + u.tipoUsuario + ' exige el número de registro SIRAS (accidente de tránsito o evento catastrófico).', 'Pida el registro SIRAS del evento y anótelo antes de reenviar.');
      if (ctx.particular && u.tipoUsuario && u.tipoUsuario !== '12') add('error', 'RVC017', 'usuario.tipoUsuario', pre + 'la factura es particular pero el tipo de usuario no es «12 Particular».');
      if (!ctx.particular && u.tipoUsuario === '12') add('aviso', 'RVC017', 'usuario.tipoUsuario', pre + 'la factura va a un pagador pero el usuario figura como particular.', 'Complete el régimen de afiliación en la ficha del paciente.');
      if (!ctx.particular && !u.tipoUsuario) add('error', 'RVC-U', 'usuario.tipoUsuario', pre + 'falta el régimen de afiliación (contributivo, subsidiado…) para saber el tipo de usuario.', 'Complete la afiliación en la ficha del paciente.');
      const SX = u.codSexo, dia = {};
      Object.keys(u.servicios || {}).forEach(sec => (u.servicios[sec] || []).forEach((s, i) => {
        const et = (SEC_TXT[sec] || sec) + ' ' + (i + 1) + (s._nombre ? ' («' + s._nombre.toLowerCase().slice(0, 40) + '»)' : '') + ': ';
        (CAMPOS[sec] || []).forEach(k => {
          const v = s[k];
          if ((v == null || v === '') && !puedeNull(k, sec)) { if (!L.some(x => x.c === 'L-HC' && sec === 'consultas') || !/^(codConsulta|codServicio|finalidad|causa|codDiagnosticoPrincipal|tipoDiagnosticoPrincipal|numDocumentoIdentificacion)/.test(k)) add('error', 'RVC-S', sec + '.' + k, et + 'falta ' + (NOMBRE[k] || k) + '.'); return; }
          if (REF_CAMPO[k] && v != null && REF && REF[REF_CAMPO[k]] && !REF[REF_CAMPO[k]][String(v)]) add('error', 'RVC-T', sec + '.' + k, et + 'el código «' + v + '» de ' + (NOMBRE[k] || k) + ' no está en la tabla oficial.');
        });
        if (s.codPrestador && !/^1704202639\d{2}$/.test(String(s.codPrestador))) add('error', 'RVC011', sec + '.codPrestador', et + 'el código del prestador no corresponde a la habilitación de AMI SALUD (1704202639 + sede).', 'Gerencia: revise el código en Configuración.');
        const fa = s.fechaInicioAtencion || s.fechaDispensAdmon || s.fechaSuministroTecnologia;
        if (fa && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(fa)) add('error', 'RVC-F', sec + '.fecha', et + 'la fecha debe ir como AAAA-MM-DD HH:MM.');
        if (fa && fa.slice(0, 10) > hoy()) add('error', 'RVC013', sec + '.fecha', et + 'la fecha de atención está en el futuro.');
        if (fa && fa.slice(0, 10) > ff) add('error', 'RVC014', sec + '.fecha', et + 'la atención es posterior a la fecha de la factura.', 'Revise la fecha de la atención o vuelva a facturar.');
        if (fa && u.fechaNacimiento && fa.slice(0, 10) < String(u.fechaNacimiento).slice(0, 10)) add('error', 'RVC079', sec + '.fecha', et + 'la atención es anterior al nacimiento del paciente.');
        ['vrServicio', 'valorPagoModerador', 'vrUnitMedicamento'].forEach(k => { if (k in s && s[k] != null && (isNaN(Number(s[k])) || Number(s[k]) < 0)) add('error', 'RVC-V', sec + '.' + k, et + 'el valor debe ser un número igual o mayor que cero.'); });
        if (s.conceptoRecaudo === '05' && Number(s.valorPagoModerador) > 0) add('error', 'RVG09', sec + '.valorPagoModerador', et + 'tiene valor de copago/cuota pero el concepto es «No aplica».');
        if (ctx.particular && /^0[1-3]$/.test(String(s.conceptoRecaudo || ''))) add('error', 'RVC084', sec + '.conceptoRecaudo', et + 'un particular no paga copago ni cuota moderadora.');
        const cu = s.codConsulta || s.codProcedimiento; if (cu) { cupsCod.add(String(cu)); todos.push({ cu: String(cu), et, sec }); if (!/^\d{6}$/.test(String(cu)) && !/^[0-9A-Z]{6}$/.test(String(cu))) add('error', 'RVC096', sec + '.cups', et + 'el código CUPS «' + cu + '» no tiene 6 caracteres.'); const k = cu + '|' + String(fa || '').slice(0, 10); if (sec === 'consultas' && dia[k]) add('aviso', 'RVC018', sec + '.cups', et + 'la misma consulta (' + cu + ') aparece dos veces el mismo día.'); dia[k] = 1; }
        const dxs = ['codDiagnosticoPrincipal', 'codDiagnosticoRelacionado', 'codDiagnosticoRelacionado1', 'codDiagnosticoRelacionado2', 'codDiagnosticoRelacionado3', 'codComplicacion'].filter(k => s[k]);
        dxs.forEach(k => { const d = String(s[k]).toUpperCase(); if (!/^[A-Z]\d{2}[0-9X]$/.test(d)) add('error', 'RVC-D', sec + '.' + k, et + 'el diagnóstico «' + d + '» debe tener 4 caracteres (letra + 3).'); else if (CIE && !CIE.has(d)) add('error', 'RVC-D', sec + '.' + k, et + 'el diagnóstico «' + d + '» no está en la CIE-10 oficial.', 'El profesional debe escoger el diagnóstico de la lista CIE-10.'); });
        Object.keys(s).filter(k => /^cod.*CIE11$/.test(k) && s[k]).forEach(k => { if (!s['nom' + k[0].toUpperCase() + k.slice(1)]) add('error', 'RVC-CIE11', sec + '.' + k, et + 'tiene código CIE-11 pero le falta el nombre del diagnóstico CIE-11.', 'Escoja el diagnóstico CIE-11 desde la lista para que se llene el nombre.'); });
        const rel = ['codDiagnosticoRelacionado', 'codDiagnosticoRelacionado1', 'codDiagnosticoRelacionado2', 'codDiagnosticoRelacionado3'].map(k => s[k]).filter(Boolean);
        if (s.codDiagnosticoPrincipal && rel.includes(s.codDiagnosticoPrincipal)) add('error', 'RVC086', sec + '.codDiagnosticoRelacionado', et + 'un diagnóstico relacionado repite el principal.', 'Quite el diagnóstico repetido en la historia.');
        if (new Set(rel).size !== rel.length) add('error', 'RVC087', sec + '.codDiagnosticoRelacionado', et + 'hay diagnósticos relacionados repetidos.', 'Quite el diagnóstico repetido en la historia.');
        const dp = String(s.codDiagnosticoPrincipal || '');
        if (/^R/.test(dp) && sec === 'consultas') add('aviso', 'RVC032', sec + '.codDiagnosticoPrincipal', et + 'el diagnóstico principal es un síntoma (capítulo R); el Ministerio prefiere un diagnóstico definido.');
        /* sexo y edad vs diagnóstico (RVC028) y vs CUPS (RVC016) */
        const soloF = /^(O|N7\d|N8\d|N9[0-8]|C5[1-8]|D06|D2[5-8]|Z3[2-7]|Z39|Z014|Z124|R87)/, soloM = /^(C6[0-3]|N4\d|N5[01]|D29|D40|Z125|R86)/;
        dxs.forEach(k => { const d = String(s[k]).toUpperCase(); if (SX === 'M' && soloF.test(d)) add('error', 'RVC028', sec + '.' + k, et + 'el diagnóstico ' + d + ' es solo para mujeres y el paciente figura como hombre.', 'Revise el sexo en la ficha o el diagnóstico en la historia.'); if (SX === 'F' && soloM.test(d)) add('error', 'RVC028', sec + '.' + k, et + 'el diagnóstico ' + d + ' es solo para hombres y la paciente figura como mujer.', 'Revise el sexo en la ficha o el diagnóstico en la historia.'); if (/^P/.test(d) && ed != null && ed >= 1) add('aviso', 'RVC028', sec + '.' + k, et + 'el diagnóstico ' + d + ' es perinatal y el paciente tiene ' + ed + ' años.'); if (d === 'Z001' && ed != null && ed >= 18) add('aviso', 'RVC028', sec + '.' + k, et + 'Z001 es control de niño sano y el paciente es adulto.'); });
        const nom = String(s._nombre || ''), cuS = String(cu || '');
        if (SX === 'M' && (/CITOLOG|COLPOSC|MAMOGRAF|TRANSVAGINAL|OBSTETRIC|PAPANICOLAOU/.test(nom) || /^8902[5]0|^8903[5]0/.test(cuS))) add('error', 'RVC016', sec + '.cups', et + 'el servicio es solo para mujeres y el paciente figura como hombre.', 'Revise el sexo en la ficha del paciente.');
        if (SX === 'F' && /PROSTAT|\bPSA\b/.test(nom)) add('error', 'RVC016', sec + '.cups', et + 'el servicio es solo para hombres y la paciente figura como mujer.', 'Revise el sexo en la ficha del paciente.');
        if (sec === 'medicamentos' && s.codTecnologiaSalud && !/^\d{1,12}-\d{1,3}$/.test(String(s.codTecnologiaSalud)) && !/^\d{15,20}$/.test(String(s.codTecnologiaSalud))) add('aviso', 'RVC055', 'medicamentos.codTecnologiaSalud', et + 'el código «' + s.codTecnologiaSalud + '» no tiene forma de CUM (expediente-consecutivo) ni de IUM.', ARREGLO.codTecnologiaSalud);
      }));
      ['consultas', 'procedimientos', 'medicamentos', 'otrosServicios'].forEach(sec => (u.servicios[sec] || []).forEach((s, i) => { if (s.consecutivo !== i + 1) add('error', 'RVC-S', sec + '.consecutivo', (SEC_TXT[sec] || sec) + ' ' + (i + 1) + ': el consecutivo debe ir en orden (1, 2, 3…).'); }));
      if (u.consecutivo !== ui + 1) add('error', 'RVC-U', 'usuario.consecutivo', 'El consecutivo del paciente debe ser ' + (ui + 1) + '.');
      if (!Object.keys(u.servicios || {}).length) add('error', 'RVC-S', 'servicios', 'El RIPS no tiene ningún servicio.', 'Revise que la factura tenga consultas, exámenes o medicamentos.');
    });
    if ((r.usuarios || []).some(u => Object.values(u.servicios || {}).some(A => A.some(s => !s.codigoVIDA)))) add('aviso', 'L-V2', 'version2', 'Los campos CIE-11 y Código VIDA salen en null: la historia del 360 todavía no los captura y el Código VIDA lo asigna el Ministerio cuando entre en operación la interoperabilidad (IHCE).', 'No bloquea por ahora. Cuando el Ministerio los vuelva obligatorios, se activan en la historia clínica.');
    /* CUPS que existen en la tabla oficial */
    if (cupsCod.size) { try { const ok = new Set(await rpc('rips_codigos', { p_cups: [...cupsCod] })); todos.forEach(t => { if (/^\d{6}$/.test(t.cu) && !ok.has(t.cu)) add('error', 'RVC096', t.sec + '.cups', t.et + 'el código CUPS ' + t.cu + ' no está en la lista oficial vigente (Res. 2706 de 2025).', ARREGLO.codProcedimiento); }); } catch (e) { add('aviso', 'L-RED', 'cups', 'No pude revisar los CUPS contra la lista oficial: ' + e.message); } }
    /* RVG08: la suma de los servicios debe ser igual al valor de la factura */
    let suma = 0; (r.usuarios || []).forEach(u => Object.values(u.servicios || {}).forEach(A => A.forEach(s => { suma += Number(s.vrServicio) || 0; })));
    G.valor = suma;
    const farm = (ctx.farmacia || []).reduce((q, z) => q + z.vr, 0);
    if (Math.abs(suma - (ctx.total - farm)) > 1 && !ctx.nosalud.length) add('error', 'RVG08', 'factura', 'Los servicios suman ' + P$(suma) + ' y la factura electrónica dice ' + P$(ctx.total) + (farm ? ' (sin lo de farmacia: ' + P$(ctx.total - farm) + ')' : '') + '.', 'Revise los valores: el RIPS debe sumar exactamente lo mismo que la factura (si hay descuento, debe estar en el precio de cada servicio).');
    const u = {}; L.forEach(x => { const k = x.n + '|' + x.c + '|' + x.m; u[k] = u[k] || x; });
    return Object.values(u);
  }

  /* ───────── Procesar una factura (generar + validar; guardar si se pide) ───────── */
  async function procesar(fac_id, guardar) {
    await refs();
    const I = await rpc('rips_insumos', { p_fac_id: fac_id }), reg = I.registro;
    const G = generar(I), f = I.factura || {};
    const base = { fac_id, fe_numero: f.fe_numero, fecha: String(f.fe_en || f.fecha || '').slice(0, 10) || null, prefijo: (f.fe_numero || '').slice(0, 3), pagador: I.entidad ? (I.entidad.nombre || 'Pagador') : 'PARTICULAR', total: f.total, actualizado: new Date().toISOString() };
    let out;
    if (G.noAplica) out = Object.assign(base, { estado: 'NO_APLICA', rips: null, errores: [], n_errores: 0, n_avisos: 0, nota: G.noAplica });
    else {
      const errs = await validar(G), ne = errs.filter(x => x.n === 'error').length, na = errs.length - ne;
      out = Object.assign(base, { estado: ne ? 'CON_ERRORES' : 'LISTO', rips: limpiar(G.rips), errores: errs, n_errores: ne, n_avisos: na, valor_rips: G.valor, generado_en: new Date().toISOString(), generado_por: quien(), nota: I.entidad ? null : 'Factura particular: el art. 8 de la Res. 948 pide el RIPS de todas las atenciones con factura electrónica, así que también se valida en el MUV (sugerido: a más tardar en los 5 primeros días del mes siguiente). No hay a quién radicar, entonces el CUV no es requisito de cobro, pero sí queda como soporte.' });
    }
    out._I = { xml: (I.fe || {}).xml || null };
    if (guardar && puedeEsc()) {
      if (reg && /^(ENVIADO|VALIDADO)$/.test(reg.estado)) { out.estado = reg.estado; out._bloq = true; return out; }
      const fila = Object.assign({}, out); delete fila._I; delete fila._bloq;
      const { error } = await sb.from('rips_facturas').upsert(fila, { onConflict: 'fac_id' }); if (error) throw new Error(error.message);
      await sb.from('rips_eventos').insert({ fac_id, por: quien(), accion: 'GENERAR', detalle: { estado: out.estado, errores: out.n_errores, avisos: out.n_avisos } });
    }
    return out;
  }
  window.ripsProcesar = procesar;
  /* v350 · Genera solo (sin enviar) el RIPS de las FEV de salud que quedaron sin generar; el servidor lo manda al MUV cada 10 min (afacturar · rips_pendientes).
     Lo hace cualquier sesión abierta de gerencia o administrativo, máximo una vez cada 9 minutos por navegador. No toca las ENVIADO ni VALIDADO. */
  async function barrer() {
    try {
      if (!puedeEsc() || typeof sb === 'undefined') return;
      const k = 'rips_barrido_v350', t = +localStorage.getItem(k) || 0; if (Date.now() - t < 9 * 60e3) return; localStorage.setItem(k, String(Date.now()));
      const L = await rpc('rips_sin_generar');
      for (const id of (L || [])) { try { await procesar(Number(id), true); } catch (e) { console.warn('RIPS automático', id, e); } }
    } catch (e) { /* sin conexión: se intenta en la próxima vuelta */ }
  }
  setTimeout(barrer, 90e3); setInterval(barrer, 10 * 60e3);
  /* Prueba en modo lectura: no guarda nada, devuelve solo conteos */
  window.ripsProbar = async ids => { const R = { facturas: 0, listas: 0, con_errores: 0, no_aplica: 0, por_codigo: {} }; for (const id of ids) { const o = await procesar(id, false); R.facturas++; if (o.estado === 'NO_APLICA') R.no_aplica++; else if (o.n_errores) R.con_errores++; else R.listas++; (o.errores || []).forEach(x => { const k = x.n + ' ' + x.c + ' · ' + (x.campo || ''); R.por_codigo[k] = (R.por_codigo[k] || 0) + 1; }); } return R; };

  /* ───────── Días hábiles para radicar (art. 15: 22 días hábiles desde la FEV) ───────── */
  const FEST = new Set(['2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
    '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25']);
  const habiles = (desde, hasta) => { let n = 0; const d = new Date(desde + 'T12:00:00'), h = new Date(hasta + 'T12:00:00'); while (d < h) { d.setDate(d.getDate() + 1); const s = d.toISOString().slice(0, 10), w = d.getDay(); if (w && w !== 6 && !FEST.has(s)) n++; } return n; };

  /* ───────── Descargas ───────── */
  const bajar = (nombre, obj) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

  /* ───────── Resultado del MUV (archivo o texto pegado) ───────── */
  function leerMUV(txt) {
    let j = null; try { j = JSON.parse(txt); } catch (e) { const m = String(txt).trim(); if (/^[0-9a-f]{64,}$/i.test(m)) return { cuv: m, ok: true, errores: [] }; return null; }
    const g = (o, ks) => { for (const k of ks) { const f = Object.keys(o || {}).find(x => x.toLowerCase() === k.toLowerCase()); if (f && o[f] != null && o[f] !== '') return o[f]; } return null; };
    const cuv = g(j, ['CodigoUnicoValidacion', 'codigoUnicoValidacion', 'CUV']), st = g(j, ['ResultState', 'resultState']), proc = g(j, ['ProcesoId', 'procesoId']);
    const R = (g(j, ['ResultadosValidacion', 'resultadosValidacion']) || []).map(x => ({ n: /RECHAZ/i.test(g(x, ['Clase', 'clase']) || '') ? 'error' : 'aviso', c: g(x, ['Codigo', 'codigo']) || 'MUV', campo: g(x, ['PathFuente', 'pathFuente']) || '', m: (g(x, ['Descripcion', 'descripcion']) || '') + (g(x, ['Observaciones', 'observaciones']) ? ' · ' + g(x, ['Observaciones', 'observaciones']) : ''), a: 'Corrija el dato que señala el Ministerio, vuelva a «Revisar» y reenvíe.' }));
    const ok = !!cuv && st !== false && !R.some(x => x.n === 'error');
    return { cuv, ok, proceso: proc, errores: R, crudo: j };
  }
  async function guardarMUV(fac_id, res, modo) {
    const est = res.ok ? 'VALIDADO' : 'RECHAZADO';
    const fila = { estado: est, cuv: res.cuv || null, muv_proceso: res.proceso ? String(res.proceso) : null, muv_respuesta: res.crudo || { cuv: res.cuv }, muv_modo: modo, validado_en: res.ok ? new Date().toISOString() : null, actualizado: new Date().toISOString() };
    if (!res.ok) { fila.errores = res.errores; fila.n_errores = res.errores.filter(x => x.n === 'error').length; fila.n_avisos = res.errores.length - fila.n_errores; }
    const { error } = await sb.from('rips_facturas').update(fila).eq('fac_id', fac_id); if (error) throw new Error(error.message);
    await sb.from('rips_eventos').insert({ fac_id, por: quien(), accion: 'RESULTADO_MUV', detalle: { estado: est, cuv: !!res.cuv, modo } });
    return est;
  }

  /* ───────── Envío por API (solo si gerencia lo activó) ───────── */
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  async function xmlDe(o) { if (o._xmlTxt) return o._xmlTxt; const u = o._I && o._I.xml; if (u) { try { const r = await fetch(u); if (r.ok) { const t = await r.text(); if (/^\s*</.test(t)) return t; } } catch (e) { } } return null; }
  async function enviarAPI(o, xml) {
    const modo = CFG.modo_envio, cuerpo = { rips: o.rips, xmlFevFile: b64(xml) };
    if (modo === 'AFACTURAR') { const x = await sb.functions.invoke('afacturar', { body: { accion: 'rips', fac_id: o.fac_id, rips: o.rips } }); if (x.error) throw new Error(x.error.message || 'Sin respuesta de afacturar'); const d = x.data || {}; if (d.error && !d.estado) throw new Error(d.error); return { CodigoUnicoValidacion: d.cuv || null, ResultState: !!d.ok, ProcesoId: d.factura || null, ResultadosValidacion: (d.errores || []).concat(d.ok ? [] : [d.descripcion || d.estado || 'Rechazado']).filter(Boolean).map(t => ({ Clase: 'RECHAZADO', Codigo: 'MUV', Descripcion: String(t) })) }; }
    if (modo === 'API_NUBE') { const x = await sb.functions.invoke('rips_muv', { body: { endpoint: 'CargarFevRips', rips: o.rips, xml_b64: cuerpo.xmlFevFile } }); if (x.error) throw new Error(x.error.message || 'Sin respuesta de rips_muv'); return x.data; }
    if (modo === 'API_LOCAL') {
      const base = String(CFG.api_local_url || 'https://localhost:9443').replace(/\/$/, '');
      if (!CLAVE_MEM) throw new Error('Falta iniciar sesión SISPRO');
      const l = await fetch(base + '/api/Auth/LoginSISPRO', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ persona: { identificacion: { tipo: CLAVE_MEM.tipo, numero: CLAVE_MEM.numero } }, clave: CLAVE_MEM.clave, nit: CLAVE_MEM.nit }) });
      const lj = await l.json().catch(() => ({})); const tk = lj.token || lj.Token || lj.access_token || lj.accessToken || (Object.entries(lj).find(([k, v]) => /token/i.test(k) && typeof v === 'string') || [])[1];
      if (!l.ok || !tk) throw new Error('El MUV no aceptó el inicio de sesión (' + l.status + ').');
      const r = await fetch(base + '/api/PaquetesFevRips/CargarFevRips', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify(cuerpo) });
      return await r.json();
    }
    throw new Error('El envío por API no está activado (modo MANUAL).');
  }

  /* ───────── Pantalla ───────── */
  const CSS = '<style>#t-rips .rpG{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px}#t-rips .rpK{background:#fff;border:1px solid var(--b);border-radius:14px;padding:12px 14px;cursor:pointer;border-top:4px solid var(--k)}#t-rips .rpK small{display:block;color:var(--g);font-size:12.5px}#t-rips .rpK b{font-size:28px;color:var(--k)}#t-rips .rpK.on{box-shadow:0 0 0 2px var(--k)}#t-rips .rpP{font-size:12px;font-weight:700;border-radius:20px;padding:3px 9px;white-space:nowrap}#t-rips .rpR{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-bottom:1px solid #eef3f1}#t-rips .rpR:last-child{border-bottom:0}#t-rips .rpR .q{flex:1;min-width:220px}#t-rips .rpTabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}#t-rips .rpTabs button.on{background:var(--v);color:#fff}.rpO{position:fixed;inset:0;background:#0007;z-index:9000;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:20px 10px}.rpV{max-width:760px;width:100%}.rpE{padding:8px 10px;border-radius:10px;margin:6px 0;font-size:14px}.rpE.error{background:#fde3e0}.rpE.aviso{background:#fff3dd}.rpE small{display:block;color:#555;margin-top:3px}.rpJ{background:#0f1f1b;color:#cfe;font-size:12px;max-height:340px;overflow:auto;padding:10px;border-radius:10px;white-space:pre-wrap}</style>';

  window.ripsEntrar = function () {
    const box = $('t-rips'); if (!box) return;
    if (!puedeVer()) { box.innerHTML = '<div class="card"><div class="aviso nar">El módulo RIPS es para gerencia, administrativo y calidad.</div></div>'; return; }
    box.innerHTML = CSS + '<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><div style="flex:1;min-width:240px"><h3 style="margin:0;color:var(--v)">🧾 RIPS · soporte de la factura electrónica</h3><p class="muted" style="margin:4px 0 0">Resolución 948 de 2026 · sin CUV del Ministerio la EPS no recibe la factura · 22 días hábiles para radicar.</p></div>' +
      '<div><label for="rpMes">Mes</label><input type="month" id="rpMes" value="' + S.mes + '"></div>' +
      (puedeEsc() ? '<button class="btn" id="rpTodo">🔎 Revisar pendientes</button><button class="btn sec" id="rpLote">⬇ Lote del mes</button>' : '') + (esGer() ? '<button class="btn sec" id="rpCfg">⚙ Configuración</button>' : '') + '<button class="btn sec" id="rpAyu">❓ Cómo funciona</button></div><div id="rpK"></div><div id="rpL" class="card"><p class="muted">Cargando…</p></div>';
    $('rpMes').onchange = () => { S.mes = $('rpMes').value; cargar(); };
    if ($('rpTodo')) $('rpTodo').onclick = revisarTodas; if ($('rpLote')) $('rpLote').onclick = lote; if ($('rpCfg')) $('rpCfg').onclick = config; $('rpAyu').onclick = ayuda;
    cargar();
  };

  async function cargar() {
    const [a, b] = S.mes.split('-').map(Number), fin = new Date(Date.UTC(a, b, 0)).toISOString().slice(0, 10);
    try { S.lista = await rpc('rips_bandeja', { p_desde: S.mes + '-01', p_hasta: fin }); } catch (e) { if ($('rpL')) $('rpL').innerHTML = '<div class="aviso mal">' + E(e.message) + '</div>'; return; }
    /* v332 · ventas del mes sin factura electrónica: sin FEV no hay RIPS (art. 8 Res. 948/2026) */
    S.sinFE = null; try { const q = await sb.from('fac_prueba').select('id', { count: 'exact', head: true }).gte('fecha', S.mes + '-01').lte('fecha', fin + 'T23:59:59').eq('tipo', 'FEV').is('fe_numero', null).neq('estado', 'ANULADA'); if (!q.error) S.sinFE = q.count; } catch (e) { }
    pintar();
  }

  function pintar() {
    if (!$('rpK')) return;
    const L = S.lista || [], c = k => L.filter(x => x.estado === k).length;
    const K = [['', 'Facturas electrónicas', L.length, '#1c5d93'], ['PENDIENTE', 'Sin RIPS', c('PENDIENTE'), '#9a5b00'], ['CON_ERRORES', 'Con errores', c('CON_ERRORES'), '#b3261e'], ['LISTO', 'Listos', c('LISTO'), '#0f6f5c'], ['ENVIADO', 'Enviados', c('ENVIADO'), '#1d5fa8'], ['VALIDADO', 'Validados con CUV', c('VALIDADO'), '#0b5d3b'], ['RECHAZADO', 'Rechazados', c('RECHAZADO'), '#8c1d18'], ['NO_APLICA', 'No aplica', c('NO_APLICA'), '#777']];
    $('rpK').innerHTML = (S.sinFE ? '<div class="aviso nar" style="margin-bottom:10px">⚠ Hay <b>' + S.sinFE + '</b> factura(s) del 360 de este mes sin factura electrónica emitida ante la DIAN. Sin factura electrónica no se puede armar el RIPS: emítala desde Caja o Facturación (botón ⚡) y luego vuelva a «Revisar pendientes». Las ventas que no son servicios de salud no llevan RIPS.</div>' : '') + '<div class="rpG">' + K.map(k => '<div class="rpK' + (S.filtro === k[0] ? ' on' : '') + '" style="--k:' + k[3] + '" data-f="' + k[0] + '"><small>' + k[1] + '</small><b>' + k[2] + '</b></div>').join('') + '</div>';
    $('rpK').querySelectorAll('[data-f]').forEach(d => d.onclick = () => { S.filtro = d.dataset.f; pintar(); });
    const V = L.filter(x => !S.filtro || x.estado === S.filtro);
    $('rpL').innerHTML = V.length ? V.map((x, i) => {
      const pag = x.entidad ? E(x.entidad) : 'Particular', dh = x.entidad && !/VALIDADO|NO_APLICA/.test(x.estado) ? 22 - habiles(String(x.fecha).slice(0, 10), hoy()) : null;
      return '<div class="rpR">' + pill(x.estado) + '<div class="q"><b>' + E(x.fe_numero) + '</b> <span class="muted">· ' + fch(x.fecha) + ' · ' + E(x.paciente || '') + '</span><br><span style="font-size:13px">' + pag + ' · <b>' + P$(x.total) + '</b>' +
        (x.n_errores ? ' · <span style="color:#b3261e">' + x.n_errores + ' error(es)</span>' : '') + (x.n_avisos ? ' · <span style="color:#9a5b00">' + x.n_avisos + ' aviso(s)</span>' : '') + (x.cuv ? ' · CUV ' + E(String(x.cuv).slice(0, 12)) + '…' : '') +
        (dh != null ? ' · <span style="color:' + (dh <= 5 ? '#b3261e' : '#555') + '">' + (dh >= 0 ? 'quedan ' + dh + ' días hábiles para radicar' : 'venció el plazo de radicación (anular y reexpedir)') + '</span>' : '') + '</span></div>' +
        '<button class="btn sec peq" data-a="' + i + '">' + (x.estado === 'PENDIENTE' ? 'Revisar' : 'Abrir') + '</button></div>';
    }).join('') : '<p class="muted" style="margin:0">' + (L.length ? 'Nada en este filtro.' : 'No hay facturas electrónicas en este mes.') + '</p>';
    $('rpL').querySelectorAll('[data-a]').forEach(b => b.onclick = () => abrir(V[b.dataset.a]));
  }

  async function revisarTodas() {
    const P = (S.lista || []).filter(x => /PENDIENTE|CON_ERRORES/.test(x.estado)); if (!P.length) return T('No hay facturas pendientes en este mes.');
    const b = $('rpTodo'); b.disabled = true; let n = 0, er = 0;
    for (const x of P) { b.textContent = '⏳ ' + (++n) + ' de ' + P.length; try { await procesar(x.fac_id, true); } catch (e) { er++; } }
    b.disabled = false; b.textContent = '🔎 Revisar pendientes'; T('Revisadas ' + P.length + ' factura(s)' + (er ? ' · ' + er + ' no se pudieron revisar' : ''), 5000); cargar();
  }

  async function lote() {
    const { data, error } = await sb.from('rips_facturas').select('fe_numero,rips,estado').in('fac_id', (S.lista || []).filter(x => /LISTO|ENVIADO|VALIDADO/.test(x.estado)).map(x => x.fac_id));
    if (error) return T(error.message); if (!(data || []).length) return T('No hay RIPS listos en este mes. Primero «Revisar pendientes».');
    bajar('RIPS_AMI_SALUD_' + S.mes + '_lote.json', { nota: 'Lote de consulta interna. El MUV recibe un JSON por factura (descárguelos uno por uno desde cada factura).', mes: S.mes, facturas: data.map(d => d.rips) });
  }

  function modal(html) { const D = document.createElement('div'); D.className = 'rpO'; D.innerHTML = '<div class="card rpV" role="dialog">' + html + '</div>'; document.body.appendChild(D); D.onclick = e => { if (e.target === D) D.remove(); }; return D; }

  async function abrir(x) {
    const D = modal('<p class="muted">Revisando la factura ' + E(x.fe_numero) + '…</p>'), V = D.querySelector('.rpV');
    let o; try {
      if (x.estado === 'PENDIENTE' || x.estado === 'CON_ERRORES') o = await procesar(x.fac_id, puedeEsc());
      else { const { data, error } = await sb.from('rips_facturas').select('*').eq('fac_id', x.fac_id).maybeSingle(); if (error) throw new Error(error.message); o = data || await procesar(x.fac_id, false); }
    } catch (e) { V.innerHTML = '<div class="aviso mal">No pude armar el RIPS: ' + E(e.message) + '</div><button class="btn sec" onclick="this.closest(\'.rpO\').remove()">Cerrar</button>'; return; }
    const errs = o.errores || [], ne = errs.filter(z => z.n === 'error'), na = errs.filter(z => z.n !== 'error'), u = ((o.rips || {}).usuarios || [])[0] || { servicios: {} };
    const cuenta = Object.keys(u.servicios || {}).map(k => (u.servicios[k] || []).length + ' ' + (SEC_TXT[k] || k).toLowerCase() + (u.servicios[k].length > 1 ? 's' : '')).join(' · ');
    const modo = (CFG || {}).modo_envio || 'MANUAL';
    V.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0;color:var(--v)">RIPS de la factura ' + E(x.fe_numero) + '</h3>' + pill(o.estado) + '</div>' +
      '<p class="muted" style="margin:6px 0">' + E(x.paciente || '') + ' · ' + (x.entidad ? E(x.entidad) : 'Particular') + ' · factura ' + P$(x.total) + (o.valor_rips != null ? ' · RIPS ' + P$(o.valor_rips) : '') + (cuenta ? ' · ' + cuenta : '') + '</p>' +
      (o.nota ? '<div class="aviso info">' + E(o.nota) + '</div>' : '') + (o._bloq ? '<div class="aviso nar">Esta factura ya fue enviada o validada; no se regeneró. Si el Ministerio la rechazó, cargue el resultado.</div>' : '') +
      (o.cuv ? '<div class="aviso ok">✅ CUV: <b style="word-break:break-all">' + E(o.cuv) + '</b></div>' : '') +
      (ne.length ? '<h4 style="margin:12px 0 4px;color:#b3261e">🔴 Hay que corregir (' + ne.length + ')</h4>' + ne.map(z => '<div class="rpE error"><b>' + E(z.m) + '</b>' + (z.a ? '<small>👉 ' + E(z.a) + '</small>' : '') + '<small style="color:#999">Regla ' + E(z.c) + '</small></div>').join('') : (o.estado !== 'NO_APLICA' ? '<div class="aviso ok">Pasó el validador local: no hay errores que bloqueen el envío.</div>' : '')) +
      (na.length ? '<h4 style="margin:12px 0 4px;color:#9a5b00">🟡 Para revisar (no bloquean) (' + na.length + ')</h4>' + na.map(z => '<div class="rpE aviso">' + E(z.m) + (z.a ? '<small>👉 ' + E(z.a) + '</small>' : '') + '</div>').join('') : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">' +
      (o.rips ? '<button class="btn sec" id="rpJ">⬇ Descargar JSON</button><button class="btn sec" id="rpVer">👁 Ver JSON</button>' : '') +
      (puedeEsc() && o.rips && !/VALIDADO/.test(o.estado) ? '<button class="btn sec" id="rpRe">🔄 Revisar otra vez</button>' : '') +
      (puedeEsc() && o.estado === 'LISTO' && modo !== 'MANUAL' ? '<button class="btn" id="rpEnv">📤 Enviar al MUV</button>' : '') +
      (puedeEsc() && o.estado === 'LISTO' && modo === 'MANUAL' ? '<button class="btn" id="rpMar">📤 Ya lo subí al MUV</button>' : '') +
      (puedeEsc() && /LISTO|ENVIADO|RECHAZADO/.test(o.estado) ? '<button class="btn sec" id="rpRes">📥 Cargar resultado del MUV</button>' : '') +
      '<button class="btn sec" id="rpX">Cerrar</button></div><div id="rpExtra"></div>';
    const cerrar = () => { D.remove(); cargar(); };
    V.querySelector('#rpX').onclick = cerrar;
    if (V.querySelector('#rpJ')) V.querySelector('#rpJ').onclick = () => bajar(x.fe_numero + '.json', o.rips);
    if (V.querySelector('#rpVer')) V.querySelector('#rpVer').onclick = () => { $('rpExtra').innerHTML = '<pre class="rpJ">' + E(JSON.stringify(o.rips, null, 2)) + '</pre>'; };
    if (V.querySelector('#rpRe')) V.querySelector('#rpRe').onclick = async () => { if (/ENVIADO|RECHAZADO/.test(o.estado)) { const { error } = await sb.from('rips_facturas').update({ estado: 'PENDIENTE' }).eq('fac_id', x.fac_id); if (error) return T(error.message); } D.remove(); abrir(Object.assign({}, x, { estado: 'PENDIENTE' })); };
    if (V.querySelector('#rpMar')) V.querySelector('#rpMar').onclick = async () => { const { error } = await sb.from('rips_facturas').update({ estado: 'ENVIADO', enviado_en: new Date().toISOString(), enviado_por: quien(), muv_modo: 'MANUAL' }).eq('fac_id', x.fac_id); if (error) return T(error.message); await sb.from('rips_eventos').insert({ fac_id: x.fac_id, por: quien(), accion: 'ENVIADO_MANUAL' }); T('Marcado como enviado. Cuando el MUV responda, cargue el resultado.'); cerrar(); };
    if (V.querySelector('#rpRes')) V.querySelector('#rpRes').onclick = () => {
      $('rpExtra').innerHTML = '<div class="card" style="margin-top:10px"><p style="margin:0 0 6px">Suba el archivo de respuesta del MUV (JSON) o pegue aquí el resultado o el CUV:</p><input type="file" id="rpF" accept=".json,.txt"><textarea id="rpT" rows="4" style="width:100%;margin-top:6px" placeholder="Pegue el JSON de respuesta o el CUV"></textarea><button class="btn" id="rpG" style="margin-top:6px">Guardar resultado</button></div>';
      $('rpF').onchange = async () => { const fl = $('rpF').files[0]; if (fl) $('rpT').value = await fl.text(); };
      $('rpG').onclick = async () => { const r = leerMUV($('rpT').value); if (!r) return T('No entendí la respuesta. Pegue el JSON completo del MUV o el CUV.'); try { const est = await guardarMUV(x.fac_id, r, 'MANUAL'); T(est === 'VALIDADO' ? '✅ Validado con CUV' : '⛔ Rechazado: revise los errores', 5000); cerrar(); } catch (e) { T(e.message); } };
    };
    if (V.querySelector('#rpEnv')) V.querySelector('#rpEnv').onclick = async () => {
      const ex = $('rpExtra'); let xml = await xmlDe(o);
      const paso2 = async () => {
        if (modo === 'API_LOCAL' && !CLAVE_MEM) {
          ex.innerHTML = '<div class="card" style="margin-top:10px"><p style="margin:0 0 6px"><b>Inicio de sesión SISPRO</b> (la clave no se guarda; se olvida al cerrar el 360).</p><div class="grid g4"><div><label>Tipo doc.</label><select id="rpTd"><option>CC</option><option>CE</option></select></div><div><label>Número</label><input id="rpNd"></div><div><label>Clave SISPRO</label><input id="rpCl" type="password" autocomplete="off"></div><div><label>NIT</label><input id="rpNt" value="' + E(CFG.nit || '') + '"></div></div><button class="btn" id="rpGo" style="margin-top:8px">Enviar</button></div>';
          $('rpGo').onclick = () => { CLAVE_MEM = { tipo: $('rpTd').value, numero: $('rpNd').value.trim(), clave: $('rpCl').value, nit: $('rpNt').value.trim() }; paso2(); }; return;
        }
        ex.innerHTML = '<p class="muted">⏳ Enviando al MUV…</p>';
        try { const resp = await enviarAPI(o, xml); await sb.from('rips_facturas').update({ estado: 'ENVIADO', enviado_en: new Date().toISOString(), enviado_por: quien(), muv_modo: modo }).eq('fac_id', x.fac_id); const r = leerMUV(JSON.stringify(resp)); if (r) { const est = await guardarMUV(x.fac_id, r, modo); T(est === 'VALIDADO' ? '✅ Validado con CUV' : '⛔ Rechazado: revise los errores', 6000); } cerrar(); }
        catch (e) { if (/sesi[oó]n|login|401/i.test(e.message)) CLAVE_MEM = null; ex.innerHTML = '<div class="aviso mal">No se pudo enviar: ' + E(e.message) + '</div>'; }
      };
      if (!xml && modo !== 'AFACTURAR') { ex.innerHTML = '<div class="card" style="margin-top:10px"><p style="margin:0 0 6px">No pude traer el XML de la factura electrónica. Escoja el archivo XML (AttachedDocument) que entregó la DIAN/Afacturar:</p><input type="file" id="rpX2" accept=".xml"></div>'; $('rpX2').onchange = async () => { const fl = $('rpX2').files[0]; if (!fl) return; xml = await fl.text(); o._xmlTxt = xml; paso2(); }; return; }
      paso2();
    };
  }

  async function config() {
    await refs(); const c = CFG;
    const D = modal('<h3 style="margin:0 0 8px;color:var(--v)">⚙ Configuración del RIPS (solo gerencia)</h3>' +
      '<div class="grid g2"><div><label>NIT del facturador</label><input id="cfNit" value="' + E(c.nit) + '"></div><div><label>Código de prestador (REPS + sede)</label><input id="cfCod" value="' + E(c.cod_prestador) + '"></div>' +
      '<div><label>Forma de envío al MUV</label><select id="cfModo">' + [['MANUAL', 'Manual: descargo el JSON y lo subo al aplicativo'], ['AFACTURAR', 'Afacturar (FEV-RIPS en la nube, recomendado)'], ['API_LOCAL', 'API Docker en el PC de la oficina'], ['API_NUBE', 'API por Edge Function (secretos de Supabase)']].map(o => '<option value="' + o[0] + '"' + (c.modo_envio === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '<div><label>Dirección del Docker FEV-RIPS</label><input id="cfUrl" value="' + E(c.api_local_url) + '"></div>' +
      '<div><label>Ventas de droguería (FAR) sin pagador</label><select id="cfFar"><option value="NO_APLICA"' + (c.far_particular !== 'GENERAR' ? ' selected' : '') + '>No se reportan (no aplica)</option><option value="GENERAR"' + (c.far_particular === 'GENERAR' ? ' selected' : '') + '>Generar RIPS también</option></select></div>' +
      '<div><label>Campos extra a conservar (separados por coma)</label><input id="cfExt" value="' + E((c.campos_extra || []).join(', ')) + '" placeholder="p. ej. codDiagnosticoPrincipalCIE11"></div></div>' +
      '<div class="aviso info" style="margin-top:10px"><b>Aquí no se guardan claves.</b> Para la API por Edge Function, las credenciales SISPRO van como secretos de Supabase (MUV_URL, MUV_TIPO_DOC, MUV_DOC, MUV_CLAVE, MUV_NIT). Para el Docker local, la clave se escribe al enviar y no se guarda.</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="cfG">Guardar</button><button class="btn sec" id="cfX">Cerrar</button></div>');
    D.querySelector('#cfX').onclick = () => D.remove();
    D.querySelector('#cfG').onclick = async () => {
      const V = { nit: $('cfNit').value.replace(/\D/g, ''), cod_prestador: $('cfCod').value.replace(/\D/g, ''), modo_envio: $('cfModo').value, api_local_url: $('cfUrl').value.trim(), far_particular: $('cfFar').value, campos_extra: $('cfExt').value.split(',').map(s => s.trim()).filter(Boolean) };
      if (!/^\d{12}$/.test(V.cod_prestador)) return T('El código de prestador debe tener 12 dígitos (10 del REPS + 2 de la sede).');
      const { error } = await sb.from('rips_config').upsert(Object.entries(V).map(([clave, valor]) => ({ clave, valor, actualizado: new Date().toISOString(), por: quien() })), { onConflict: 'clave' });
      if (error) return T(error.message); CFG = null; await refs(); T('Configuración guardada'); D.remove();
    };
  }

  function ayuda() {
    const D = modal('<h3 style="margin:0 0 8px;color:var(--v)">❓ Cómo funciona el RIPS</h3><ol style="line-height:1.65;padding-left:20px;margin:0">' +
      '<li>Cada factura electrónica de la clínica (AMI) que va a una EPS, el FOMAG u otro pagador necesita su <b>RIPS en JSON</b> validado por el Ministerio. Sin el <b>CUV</b> el pagador no la recibe.</li>' +
      '<li>Pulse <b>«Revisar pendientes»</b>: el 360 arma el RIPS con la factura, la historia firmada y la ficha del paciente, y lo revisa con las reglas del Ministerio.</li>' +
      '<li>Si sale <b>🔴 con errores</b>, abra la factura: cada error dice qué falta y dónde se arregla (ficha, historia, CUPS, CUM). Corrija y pulse «Revisar otra vez».</li>' +
      '<li>Cuando quede <b>🟢 listo</b>: descargue el JSON y súbalo con el XML de la factura al aplicativo FEV-RIPS del Ministerio (o envíelo por API si gerencia lo activó). Márquelo como enviado.</li>' +
      '<li>Cargue la respuesta del MUV: si trae <b>CUV</b> queda ✅ validado y ya puede radicar ante el pagador (máximo <b>22 días hábiles</b> desde la factura). Si fue rechazado, corrija y reenvíe.</li>' +
      '<li>Facturas <b>particulares</b> (hoy casi todo AMI SALUD): también llevan RIPS y se validan en el MUV con tipo de usuario 12; no se radican a nadie. Las ventas de droguería a particulares no llevan RIPS (criterio de gerencia en Configuración).</li>' +
      '<li><b>Sin factura electrónica no hay RIPS.</b> El tablero avisa cuántas ventas de servicios de salud del mes quedaron sin factura electrónica: hay que emitirla (botón ⚡) para que el RIPS se pueda armar.</li></ol>' +
      '<p class="muted" style="margin-top:10px">Norma: Res. 948 de 2026 (rige desde el 14 may 2026; reglas de rechazo desde el 1 jun y estructura nueva desde el 1 jul 2026). Estructura del Documento Técnico 1 versión 003 (15 jul 2026): ya salen los campos CIE-11, Código VIDA y registro SIRAS (en null mientras no apliquen).</p><button class="btn sec" id="ayX">Cerrar</button>');
    D.querySelector('#ayX').onclick = () => D.remove();
  }
})();
