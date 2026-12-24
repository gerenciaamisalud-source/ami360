/* AMI SALUD 360 Nube · CONTROL DE DOCUMENTOS · LISTADO MAESTRO (v318 · 24 dic 2026)
   Un solo listado con TODOS los documentos del sistema: manuales, procesos, procedimientos, protocolos, guías,
   instructivos, formatos, políticas, planes y programas; con código, versión, fecha, responsable, vigencia,
   estado (vigente / en revisión / obsoleto), archivo, control de cambios y alertas de revisión.
   NO duplica: se arma ENCIMA de lo que ya existe y solo lo lee:
     · prot_docs (Protocolos y manuales del 360, mod_prot.js)       → ref «prot:ID»
     · sgsst_documentos (documentos del SG-SST, mod_sgsst.js)        → ref «sgsst:ID»
     · q_documentos (papeles de la empresa: licencias, REPS…, mod_scal) → ref «papel:ID» (documentos externos)
   Lo nuevo va en: doc_maestro (documentos propios que no estaban en el 360), doc_control (responsable, vigencia
   y estado de los documentos de otros módulos, sin tocarlos) y doc_cambios (control de cambios de cualquier documento).
   Requiere mod_calbase.js. */
(function () {
  const C = window.CB; if (!C) return;
  const { E, T, hoy, fch, dias, COL } = C;
  const ID = 'docPage';
  const TIPOS = [['MANUAL', 'Manual', 'MN'], ['CARACTERIZACION', 'Proceso (caracterización)', 'CP'], ['PROCEDIMIENTO', 'Procedimiento', 'PR'], ['PROTOCOLO', 'Protocolo', 'PT'], ['GUIA', 'Guía de práctica clínica', 'GU'], ['INSTRUCTIVO', 'Instructivo', 'IN'], ['FORMATO', 'Formato o registro', 'FO'], ['POLITICA', 'Política', 'PO'], ['PLAN', 'Plan', 'PL'], ['PROGRAMA', 'Programa', 'PG'], ['REGLAMENTO', 'Reglamento', 'RG'], ['EXTERNO', 'Documento externo (norma, licencia)', 'EX'], ['OTRO', 'Otro', 'OT']];
  const PROC = [['DIR', 'Direccionamiento y gerencia'], ['CAL', 'Gestión de la calidad'], ['AU', 'Atención al usuario y PQRS'], ['CE', 'Consulta externa y especialistas'], ['PRO', 'Procedimientos'], ['LAB', 'Laboratorio clínico'], ['FAR', 'Servicio farmacéutico y droguería'], ['TH', 'Talento humano'], ['SST', 'Seguridad y salud en el trabajo'], ['AMB', 'Ambiente físico, residuos y aseo'], ['MAN', 'Mantenimiento y equipos biomédicos'], ['HC', 'Historia clínica y gestión documental'], ['FIN', 'Gestión financiera y facturación'], ['SIS', 'Sistemas de información'], ['JUR', 'Jurídica y contratación']];
  const ESTADOS = [['VIGENTE', '✔ Vigente', 'Aprobado y en uso'], ['EN REVISIÓN', '📝 En revisión', 'Se está actualizando o falta aprobarlo'], ['BORRADOR', '✏️ Borrador', 'Todavía no se aprueba'], ['OBSOLETO', '🗄️ Obsoleto', 'Ya no se usa: se conserva como histórico']];
  const tipoTxt = k => (TIPOS.find(t => t[0] === k) || [0, k || '—'])[1];
  const procTxt = k => (PROC.find(t => t[0] === k || t[1] === k) || [0, k || '—'])[1];
  let D = {}, F = { q: '', tipo: '', estado: 'ACTIVOS', origen: '', proc: '' };

  async function cargar() {
    const [dm, ctl, cam, sg, pa] = await Promise.all([C.tabla('doc_maestro', 'codigo'), C.tabla('doc_control'), C.tabla('doc_cambios', 'fecha desc,id desc'), C.tabla('sgsst_documentos').catch(() => []), C.tabla('q_documentos', 'orden').catch(() => [])]);
    let pr = []; try { pr = await C.tabla('prot_docs', 'codigo', q => q.eq('activo', true)); } catch (e) { try { const r = await sb.rpc('prot_lista'); pr = r.data || []; } catch (z) { pr = []; } }
    const K = {}; ctl.forEach(x => K[x.ref] = x); D = { ctl: K, cam };
    const L = [];
    dm.forEach(d => L.push({ ref: 'doc:' + d.id, origen: 'PROPIO', codigo: d.codigo, nombre: d.nombre, tipo: d.tipo, proceso: d.proceso, version: d.version, fecha: d.fecha_emision, revisar: d.revisar_cada_meses, prox: d.fecha_revision, responsable: d.responsable, aprobado: d.aprobado_por, estado: d.estado, archivo: d.ruta || d.drive_id || d.url, nota: d.nota, raw: d }));
    pr.forEach(d => L.push({ ref: 'prot:' + d.id, origen: 'PROTOCOLOS', codigo: d.codigo, nombre: d.titulo, tipo: d.tipo === 'MANUAL' ? 'MANUAL' : 'PROTOCOLO', proceso: null, version: d.version, fecha: d.fecha || (d.aprobado_en ? String(d.aprobado_en).slice(0, 10) : null), revisar: 24, responsable: null, aprobado: d.aprobado_por, estado: d.aprobado_en || d.aprobado_por ? 'VIGENTE' : 'EN REVISIÓN', archivoProt: d.ruta, raw: d }));
    sg.forEach(d => L.push({ ref: 'sgsst:' + d.id, origen: 'SG-SST', codigo: d.codigo, nombre: d.nombre, tipo: /POLITICA/.test(d.tipo) ? 'POLITICA' : /PLAN|PROGRAMA|CAPACITACION/.test(d.tipo) ? 'PLAN' : /REGLAMENTO/.test(d.tipo) ? 'REGLAMENTO' : /MANUAL/.test(d.tipo) ? 'MANUAL' : 'OTRO', proceso: 'SST', version: d.version, fecha: d.fecha, prox: d.vence, revisar: 12, responsable: null, estado: d.estado === 'REEMPLAZADO' ? 'OBSOLETO' : d.estado === 'POR REVISAR' ? 'EN REVISIÓN' : 'VIGENTE', archivo: d.drive_id || d.ruta || d.url, nota: d.nota, raw: d }));
    pa.forEach(d => L.push({ ref: 'papel:' + d.id, origen: 'PAPELES', codigo: null, nombre: d.nombre + (d.sede ? ' · ' + d.sede : ''), tipo: 'EXTERNO', proceso: d.grupo, version: null, fecha: d.expedido, prox: d.vence, revisar: null, responsable: null, estado: d.vence && dias(d.vence) < 0 ? 'EN REVISIÓN' : 'VIGENTE', archivo: d.ruta || d.url, nota: d.nota, raw: d }));
    /* capa de control (sin tocar el módulo de origen) */
    L.forEach(x => { const k = K[x.ref]; if (k) { if (k.proceso) x.proceso = k.proceso; if (k.responsable) x.responsable = k.responsable; if (k.revisar_cada_meses) x.revisar = k.revisar_cada_meses; if (k.proxima_revision) x.prox = k.proxima_revision; if (k.estado) x.estado = k.estado; if (k.nota) x.notaCtl = k.nota; }
      if (!x.prox && x.fecha && x.revisar) x.prox = C.sumaMeses(x.fecha, x.revisar); x.cambios = cam.filter(c => c.ref === x.ref); });
    D.L = L;
  }
  function sem(x) {
    if (x.estado === 'OBSOLETO') return ['gris', 'Obsoleto'];
    const d = dias(x.prox);
    if (d != null && d < 0) return ['rojo', 'Revisión vencida ' + fch(x.prox)];
    if (x.estado === 'EN REVISIÓN' || x.estado === 'BORRADOR') return ['amar', x.estado === 'BORRADOR' ? 'Borrador' : 'En revisión'];
    if (d != null && d <= 30) return ['amar', 'Revisar antes del ' + fch(x.prox)];
    return ['verde', 'Vigente' + (x.prox ? ' · revisar ' + fch(x.prox) : '')];
  }
  function sugerirCodigo(tipo, proc) {
    const pre = ((TIPOS.find(t => t[0] === tipo) || [])[2] || 'OT') + '-' + (proc || 'GEN') + '-';
    const n = (D.L || []).filter(x => String(x.codigo || '').indexOf(pre) === 0).map(x => parseInt(String(x.codigo).slice(pre.length), 10) || 0);
    return pre + String((n.length ? Math.max(...n) : 0) + 1).padStart(2, '0');
  }

  window.docEntrar = async function () {
    if (!C.puede(['GERENCIA', 'CALIDAD', 'SST'])) return T('El listado maestro lo manejan gerencia y calidad.');
    C.pagina(ID, '📚 Listado maestro de documentos', '<p class="muted">Cargando…</p>');
    try { await cargar(); pintar(); } catch (e) { C.pagina(ID, '📚 Listado maestro de documentos', '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div>'); }
  };
  function filtrados() {
    const q = F.q.toLowerCase();
    return D.L.filter(x => (!F.tipo || x.tipo === F.tipo) && (!F.origen || x.origen === F.origen) && (!F.proc || x.proceso === F.proc) &&
      (F.estado === 'TODOS' || (F.estado === 'ACTIVOS' ? x.estado !== 'OBSOLETO' : F.estado === 'REVISAR' ? ['rojo', 'amar'].indexOf(sem(x)[0]) >= 0 : x.estado === F.estado)) &&
      (!q || (x.nombre + ' ' + (x.codigo || '') + ' ' + (x.responsable || '')).toLowerCase().indexOf(q) >= 0))
      .sort((a, b) => String(a.codigo || 'zz' + a.nombre).localeCompare(String(b.codigo || 'zz' + b.nombre)));
  }
  function pintar() {
    const L = D.L, act = L.filter(x => x.estado !== 'OBSOLETO'), venc = act.filter(x => sem(x)[0] === 'rojo'), rev = act.filter(x => sem(x)[0] === 'amar'), sinCod = act.filter(x => !x.codigo && x.origen !== 'PAPELES'), sinResp = act.filter(x => !x.responsable && x.origen !== 'PAPELES');
    const pc = act.length ? Math.round(100 * act.filter(x => sem(x)[0] === 'verde').length / act.length) : 0, V = filtrados();
    const sel = (k, ops, todos) => '<select data-fk="' + k + '"><option value="">' + todos + '</option>' + ops.map(o => '<option value="' + E(o[0]) + '"' + (F[k] === o[0] ? ' selected' : '') + '>' + E(o[1]) + '</option>').join('') + '</select>';
    const html = '<div class="cb-hero az"><div class="cb-ring" style="--p:' + pc + '%"><div><span><b>' + pc + '%</b><small>al día</small></span></div></div><div><h2>Control de documentos</h2><p>' + act.length + ' documentos activos: ' + L.filter(x => x.origen === 'PROTOCOLOS').length + ' protocolos y manuales del 360, ' + L.filter(x => x.origen === 'SG-SST').length + ' del SG-SST, ' + L.filter(x => x.origen === 'PROPIO').length + ' registrados aquí y ' + L.filter(x => x.origen === 'PAPELES').length + ' documentos externos (papeles de la empresa).</p><p style="font-size:12.5px">Cada documento: código, versión, fecha, responsable, cada cuánto se revisa y su historia de cambios. El verificador de habilitación pide este listado (Res. 3100, procesos prioritarios).</p></div></div>' +
      '<div class="cb-kpi"><div><b style="color:' + COL.rojo + '">' + venc.length + '</b><small>Revisión vencida</small></div><div><b style="color:' + COL.amar + '">' + rev.length + '</b><small>En revisión o por vencer (30 días)</small></div><div><b>' + sinCod.length + '</b><small>Sin código</small></div><div><b>' + sinResp.length + '</b><small>Sin responsable</small></div></div>' +
      '<div class="cb-f"><input data-fq placeholder="🔎 Buscar nombre, código o responsable" value="' + E(F.q) + '" style="flex:1;min-width:200px;border-radius:20px">' +
      sel('tipo', TIPOS.map(t => [t[0], t[1]]), 'Todos los tipos') + sel('proc', PROC, 'Todos los procesos') + sel('origen', [['PROPIO', 'Registrados aquí'], ['PROTOCOLOS', 'Protocolos y manuales del 360'], ['SG-SST', 'SG-SST'], ['PAPELES', 'Papeles de la empresa']], 'Todos los orígenes') + '</div>' +
      '<div class="cb-f">' + [['ACTIVOS', 'Activos'], ['REVISAR', '⚠️ Por revisar'], ['VIGENTE', 'Vigentes'], ['EN REVISIÓN', 'En revisión'], ['BORRADOR', 'Borradores'], ['OBSOLETO', 'Obsoletos'], ['TODOS', 'Todos']].map(x => '<button type="button" data-fe="' + x[0] + '"' + (F.estado === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>' +
      '<p class="muted" style="font-size:12.5px">' + V.length + ' documento(s). Toque uno para ver su ficha, registrar un cambio o ponerle responsable y vigencia.</p>' +
      V.map(x => { const s = sem(x); return '<div class="cb-r" style="--c:' + COL[s[0]] + '" data-r="' + E(x.ref) + '"><span class="cb-pill">' + E(s[1]) + '</span><b>' + (x.codigo ? E(x.codigo) + ' · ' : '<span style="color:#d64545">sin código</span> · ') + E(x.nombre) + '</b><small>' + E(tipoTxt(x.tipo)) + ' · ' + E(procTxt(x.proceso)) + ' · versión ' + E(x.version || '—') + ' · ' + fch(x.fecha) + ' · ' + E(x.responsable || 'sin responsable') + ' · ' + E(x.origen === 'PROPIO' ? 'registrado aquí' : x.origen === 'PROTOCOLOS' ? 'Protocolos del 360' : x.origen === 'SG-SST' ? 'SG-SST' : 'Papeles de la empresa') + (x.cambios.length ? ' · ' + x.cambios.length + ' cambio(s)' : '') + '</small></div>'; }).join('');
    const p = C.pagina(ID, '📚 Listado maestro de documentos', html, '<button type="button" class="btn peq" data-nd>+ Documento</button><button type="button" class="btn sec peq" data-pdf>📄 PDF</button><button type="button" class="btn sec peq" data-csv>⬇ Excel</button>');
    const fq = p.querySelector('[data-fq]'); let tm; fq.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { F.q = fq.value; pintar(); const n = document.querySelector('#' + ID + ' [data-fq]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 350); };
    p.querySelectorAll('[data-fk]').forEach(s => s.onchange = () => { F[s.dataset.fk] = s.value; pintar(); });
    p.querySelectorAll('[data-fe]').forEach(b => b.onclick = () => { F.estado = b.dataset.fe; pintar(); });
    p.querySelectorAll('[data-r]').forEach(b => b.onclick = () => ver(b.dataset.r));
    p.querySelector('[data-nd]').onclick = () => editar(null);
    p.querySelector('[data-pdf]').onclick = () => pdfListado(V);
    p.querySelector('[data-csv]').onclick = () => csv(V);
  }
  function ver(refx) {
    const x = D.L.find(z => z.ref === refx); if (!x) return pintar(); const s = sem(x);
    const html = '<div class="cb-card"><div class="cb-row"><span class="cb-pill" style="--c:' + COL[s[0]] + ';float:none">' + E(s[1]) + '</span><b style="font-size:17px">' + E(x.codigo || 'Sin código') + ' · ' + E(x.nombre) + '</b></div>' +
      '<div class="cb-ficha" style="margin-top:8px"><div><small>Tipo</small>' + E(tipoTxt(x.tipo)) + '</div><div><small>Proceso</small>' + E(procTxt(x.proceso)) + '</div><div><small>Versión</small>' + E(x.version || '—') + '</div><div><small>Fecha de emisión o última versión</small>' + fch(x.fecha) + '</div><div><small>Se revisa cada</small>' + (x.revisar ? x.revisar + ' meses' : '—') + '</div><div><small>Próxima revisión</small>' + fch(x.prox) + '</div><div><small>Responsable</small>' + E(x.responsable || '—') + '</div><div><small>Aprobó</small>' + E(x.aprobado || '—') + '</div><div><small>Estado</small>' + E(x.estado || '—') + '</div><div><small>Dónde vive</small>' + E(x.origen === 'PROPIO' ? 'Listado maestro' : x.origen === 'PROTOCOLOS' ? 'Calidad › Protocolos y manuales' : x.origen === 'SG-SST' ? 'SG-SST › Documentos' : 'Calidad › Papeles de la empresa') + '</div></div>' +
      (x.nota ? '<p style="font-size:13px;margin:8px 0 0">📝 ' + E(x.nota) + '</p>' : '') + (x.notaCtl ? '<p style="font-size:13px;margin:4px 0 0">📝 ' + E(x.notaCtl) + '</p>' : '') +
      '<div class="cb-row" style="margin-top:10px">' + (x.archivo ? C.btnArch(x.archivo, 'Abrir el documento') : x.archivoProt ? '<button type="button" class="cb-mini" data-prot>📎 Abrir el documento</button>' : '<span class="muted" style="font-size:13px">Sin archivo enlazado</span>') +
      (x.origen === 'PROPIO' ? '<button type="button" class="btn peq" data-ed>✏️ Editar</button>' : '<button type="button" class="btn peq" data-ctl>✏️ Responsable, vigencia y estado</button>') + '<button type="button" class="btn sec peq" data-cam>🔁 Registrar un cambio o nueva versión</button>' + (x.estado !== 'OBSOLETO' ? '<button type="button" class="btn sec peq" data-obs>🗄️ Marcar obsoleto</button>' : '') + '</div>' +
      (x.origen !== 'PROPIO' ? '<p class="muted" style="font-size:12px;margin:8px 0 0">Este documento se maneja en su propio módulo; aquí solo se le agregan responsable, vigencia, estado y control de cambios, sin modificar el original.</p>' : '') + '</div>' +
      '<h3 style="margin:12px 0 4px">🔁 Control de cambios (' + x.cambios.length + ')</h3>' + (x.cambios.length ? '<div style="overflow:auto"><table class="cb-tabla"><tr><th>Fecha</th><th>Versión</th><th>Qué cambió</th><th>Por qué</th><th>Solicitó</th><th>Aprobó</th></tr>' + x.cambios.map(c => '<tr><td>' + fch(c.fecha) + '</td><td>' + E(c.version || '') + '</td><td>' + E(c.descripcion || '') + '</td><td>' + E(c.motivo || '') + '</td><td>' + E(c.solicito || '') + '</td><td>' + E(c.aprobo || '') + '</td></tr>').join('') + '</table></div>' : '<p class="muted">Sin cambios registrados.</p>');
    const p = C.pagina(ID, '📄 Ficha del documento', html, '', () => pintar());
    const b = q => p.querySelector(q);
    if (b('[data-ed]')) b('[data-ed]').onclick = () => editar(x.raw);
    if (b('[data-ctl]')) b('[data-ctl]').onclick = () => control(x);
    if (b('[data-prot]')) b('[data-prot]').onclick = async () => { const r = await sb.storage.from('protocolos').createSignedUrl(x.archivoProt, 600); if (r.error) return T('Ábralo desde Calidad › Protocolos y manuales.'); window.open(r.data.signedUrl, '_blank', 'noopener'); };
    b('[data-cam]').onclick = () => cambio(x);
    if (b('[data-obs]')) b('[data-obs]').onclick = async () => { if (!confirm('¿Marcar «' + x.nombre + '» como obsoleto? Se conserva como histórico.')) return; try { if (x.origen === 'PROPIO') await C.guardar('doc_maestro', { id: x.raw.id, estado: 'OBSOLETO' }); else await C.guardar('doc_control', { ref: x.ref, estado: 'OBSOLETO' }, { onConflict: 'ref' }); await C.guardar('doc_cambios', { ref: x.ref, version: x.version, descripcion: 'Documento marcado como obsoleto', motivo: 'Ya no se usa' }, { sinAct: true }); await cargar(); ver(x.ref); } catch (e) { T(e.message); } };
  }
  function editar(d) {
    d = d || {};
    C.ficha(d.id ? 'Editar documento' : 'Nuevo documento del sistema', [
      { k: 'tipo', l: '¿Qué tipo de documento es?', t: 'op', req: true, o: TIPOS.map(t => [t[0], t[1]]) },
      { k: 'proceso', l: '¿A qué proceso pertenece?', t: 'lista', req: true, o: PROC },
      { k: 'nombre', l: 'Nombre del documento', t: 'texto', req: true },
      { k: 'codigo', l: 'Código', t: 'texto', ay: 'Si lo deja vacío se le pone uno automático (tipo-proceso-número, ej.: PT-LAB-03).' },
      { k: 'version', l: 'Versión', t: 'texto', def: '1' },
      { k: 'fecha_emision', l: 'Fecha de emisión (o de la versión actual)', t: 'fecha', def: hoy() },
      { k: 'revisar_cada_meses', l: '¿Cada cuánto se revisa?', t: 'op', def: 12, o: [[12, 'Cada año'], [24, 'Cada 2 años'], [36, 'Cada 3 años'], [6, 'Cada 6 meses']] },
      { k: 'responsable', l: 'Responsable (cargo o persona)', t: 'texto' },
      { k: 'aprobado_por', l: '¿Quién lo aprobó?', t: 'texto' },
      { k: 'estado', l: 'Estado', t: 'op', def: 'VIGENTE', o: ESTADOS },
      { k: 'url', l: 'Enlace (Drive u otro), si no sube el archivo', t: 'texto' },
      { k: 'nota', l: 'Nota', t: 'area' }
    ], d, async v => {
      const o = Object.assign({}, v); if (!o.codigo) o.codigo = sugerirCodigo(o.tipo, o.proceso);
      o.fecha_revision = o.fecha_emision && o.revisar_cada_meses ? C.sumaMeses(o.fecha_emision, o.revisar_cada_meses) : null;
      const r = await C.guardar('doc_maestro', o);
      if (!d.id) await C.guardar('doc_cambios', { ref: 'doc:' + r.id, version: r.version, descripcion: 'Creación del documento', motivo: 'Documento nuevo en el listado maestro' }, { sinAct: true });
      await cargar(); ver('doc:' + r.id);
    }, { pie: v => C.archivoPie('DOCS', 'ruta', v.ruta), borrar: d.id ? async () => { await C.borrar('doc_maestro', d.id); await cargar(); pintar(); } : null });
  }
  function control(x) {
    const k = D.ctl[x.ref] || {};
    C.ficha('Control · ' + x.nombre, [
      { k: 'proceso', l: 'Proceso', t: 'lista', o: PROC, def: x.proceso },
      { k: 'responsable', l: 'Responsable', t: 'texto', def: x.responsable },
      { k: 'revisar_cada_meses', l: '¿Cada cuánto se revisa?', t: 'op', def: x.revisar || 12, o: [[12, 'Cada año'], [24, 'Cada 2 años'], [36, 'Cada 3 años'], [6, 'Cada 6 meses']] },
      { k: 'proxima_revision', l: 'Próxima revisión (si la quiere fijar)', t: 'fecha' },
      { k: 'estado', l: 'Estado', t: 'op', def: x.estado, o: ESTADOS },
      { k: 'nota', l: 'Nota', t: 'area' }
    ], k, async v => { await C.guardar('doc_control', Object.assign({ ref: x.ref }, v), { onConflict: 'ref' }); await cargar(); ver(x.ref); });
  }
  function cambio(x) {
    C.ficha('Registrar un cambio · ' + x.nombre, [
      { k: 'descripcion', l: '¿Qué cambió?', t: 'area', req: true },
      { k: 'motivo', l: '¿Por qué?', t: 'area', ay: 'Ej.: cambio de norma, hallazgo de auditoría, evento adverso, sugerencia del personal.' },
      { k: 'version', l: 'Nueva versión', t: 'texto', def: x.version ? String((parseFloat(x.version) || 0) + 1) : '1' },
      { k: 'fecha', l: 'Fecha del cambio', t: 'fecha', def: hoy(), req: true },
      { k: 'solicito', l: '¿Quién lo solicitó?', t: 'texto' },
      { k: 'aprobo', l: '¿Quién lo aprobó?', t: 'texto' }
    ], {}, async v => {
      await C.guardar('doc_cambios', Object.assign({ ref: x.ref }, v), { sinAct: true });
      if (x.origen === 'PROPIO') await C.guardar('doc_maestro', { id: x.raw.id, version: v.version, fecha_emision: v.fecha, aprobado_por: v.aprobo || x.raw.aprobado_por, fecha_revision: C.sumaMeses(v.fecha, x.revisar || 12), estado: 'VIGENTE' });
      else await C.guardar('doc_control', { ref: x.ref, proxima_revision: C.sumaMeses(v.fecha, x.revisar || 12) }, { onConflict: 'ref' });
      await cargar(); ver(x.ref);
    });
  }
  async function pdfListado(L) {
    const P = await C.pdf('Listado maestro de documentos', 'Corte: ' + fch(hoy()) + ' · ' + L.length + ' documentos');
    P.tabla(['Código', 'Nombre', 'Tipo', 'Proceso', 'Versión', 'Fecha', 'Próx. revisión', 'Responsable', 'Estado'], L.map(x => [x.codigo || '—', x.nombre, tipoTxt(x.tipo), procTxt(x.proceso), x.version || '—', fch(x.fecha), fch(x.prox), x.responsable || '—', x.estado || '—']));
    P.guardar('Listado_maestro_documentos_' + hoy() + '.pdf');
  }
  function csv(L) {
    const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const t = '\ufeff' + ['Código;Nombre;Tipo;Proceso;Versión;Fecha;Próxima revisión;Responsable;Aprobó;Estado;Origen'].concat(L.map(x => [x.codigo, x.nombre, tipoTxt(x.tipo), procTxt(x.proceso), x.version, x.fecha, x.prox, x.responsable, x.aprobado, x.estado, x.origen].map(q).join(';'))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = 'Listado_maestro_' + hoy() + '.csv'; a.click();
  }

  C.tile({ k: 'doc', orden: 2, ico: '📚', t: 'Listado maestro de documentos', sub: 'Código, versión, responsable, vigencia y cambios', color: '#2e6fbd', roles: ['GERENCIA', 'CALIDAD', 'SST'], fn: () => window.docEntrar(),
    cuenta: async () => { const [a, b] = await Promise.all([sb.from('doc_maestro').select('id', { count: 'exact', head: true }).neq('estado', 'OBSOLETO'), sb.from('doc_maestro').select('id', { count: 'exact', head: true }).lt('fecha_revision', hoy()).neq('estado', 'OBSOLETO')]); return (a.count || 0) + ' propios' + (b.count ? ' · ' + b.count + ' por revisar' : ''); } });
})();
