/* AMI SALUD 360 Nube · CONTROL DE ÓRDENES DE LABORATORIO ENTRE RECEPCIÓN Y LABORATORIO (v305 · 23 dic 2026)
   Para que los exámenes mal facturados se detecten y se corrijan (ej.: facturaron «glucosa» y era «glucosa pre y poscarga»).
   1. Recepción, al facturar laboratorios, dice de dónde viene la orden:
      · Orden de nuestro médico (360): compara lo ordenado en la historia con lo facturado y avisa si no coincide (no bloquea).
      · Orden de afuera: OBLIGATORIO «📷 Tomar foto» o «🖨️ Cargar escaneo» (imagen o PDF). Sin eso no factura los laboratorios.
      · Sin orden (el paciente lo pide por su cuenta): queda la confirmación con el nombre de quien confirma, quién facturó y cuándo.
   2. Lina (laboratorio) ve la orden junto a los exámenes facturados, marca ✔ cada examen, «Paciente confirmó los exámenes» o «↩️ Devolver a recepción».
      Una orden DEVUELTA no deja firmar la muestra, procesar ni entregar (también lo frena la base) hasta que vuelva CORREGIDA.
   3. Recepción ve «Devueltas por laboratorio» en «Laboratorios que facturé» y corrige: si la factura no ha ido a la DIAN se ajusta ahí mismo
      (con la diferencia a cobrar o el saldo a favor); si ya fue a la DIAN queda la solicitud de nota crédito + refacturación para gerencia.
   4. Calidad: devoluciones por mes, por persona y por motivo (en el Tablero de calidad) y las solicitudes de nota crédito para gerencia.
   Base: lab_orden_ctl, lab_devoluciones, lab_solicitud_nc · rpc lab_ctl_ordenado, lab_ctl_registrar, lab_ctl_verificar, lab_ctl_confirmado,
   lab_ctl_devolver, lab_ctl_corregir, lab_ctl_nc_decidir. Fotos y escaneos: bucket «mensajes», carpeta ordenes_lab/.
   Usa del index: sb, YO, $, esc, pesos, toast, msg, hoyISO, chips, serviciosDe. Ganchos en mod_cuadros (labForm, labsVista, labDia). */
(function () {
  const e = s => esc(String(s == null ? '' : s));
  const nor = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s*TARIFA PROPIA\s*/g, ' ').replace(/[^A-Z0-9]+/g, ' ').trim();
  const fh = f => f ? new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const pn = n => String(n || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());
  const vista = () => !!(window.czVista && window.czVista());
  const esLab = () => !!(YO && /^(LABORATORIO|GERENCIA)$/.test(YO.rol));
  const MOTIVOS = [['EXAMEN_EQUIVOCADO', 'Examen equivocado'], ['FALTA_EXAMEN', 'Falta un examen'], ['SOBRA_EXAMEN', 'Sobra un examen'], ['PACIENTE_EPS', 'Paciente o EPS equivocado'], ['OTRO', 'Otro']];
  const motivoTxt = k => (MOTIVOS.find(m => m[0] === k) || [k, k])[1];
  const ORIG = { MEDICO: ['🩺', 'Orden de nuestro médico (360)', '#1c5d93'], AFUERA: ['📄', 'Orden de afuera', '#6a3fb0'], PROPIA: ['🙋', 'Sin orden: lo pide el paciente', '#8a6d00'], SIN_REGISTRO: ['❔', 'Origen de la orden sin registrar', '#5b6b67'] };
  const chip = (t, c) => '<span style="font-size:12px;font-weight:800;color:' + c + ';background:' + c + '16;border:1px solid ' + c + '40;border-radius:20px;padding:3px 10px;white-space:nowrap">' + t + '</span>';
  const dlg = () => { let D = $('locDlg'); if (D) D.remove(); D = document.createElement('div'); D.id = 'locDlg'; D.setAttribute('role', 'dialog'); D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:95;display:grid;place-items:center;padding:12px'; document.body.appendChild(D); return D; };

  /* ── Archivo de la orden (foto o escaneo) ── */
  const urlDe = async ruta => { const p = String(ruta || '').replace(/^sb:mensajes\//, ''); const { data, error } = await sb.storage.from('mensajes').createSignedUrl(p, 3600); if (error) throw error; return data.signedUrl; };
  function achicar(f) { /* fotos grandes del celular: a 1800 px en JPEG; el PDF va tal cual */
    return new Promise(ok => { if (!/^image\//.test(f.type) || f.size < 900000) return ok(f); const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { const k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => ok(b && b.size < f.size ? new File([b], 'orden.jpg', { type: 'image/jpeg' }) : f), 'image/jpeg', .85); };
      im.onerror = () => { URL.revokeObjectURL(u); ok(f); }; im.src = u; });
  }
  async function subir(f, doc) {
    if (!f) return null; const pdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name || '');
    if (!pdf && !/^image\//.test(f.type)) throw new Error('Debe ser una foto o un PDF.');
    if (f.size > 12e6) throw new Error('El archivo pesa más de 12 MB.');
    const b = pdf ? f : await achicar(f), ext = pdf ? 'pdf' : (/png$/i.test(b.type) ? 'png' : 'jpg');
    const ruta = 'ordenes_lab/' + (String(doc || '').replace(/[^0-9A-Za-z]/g, '') || 'sin') + '/' + hoyISO() + '_' + Date.now() + '.' + ext;
    const { error } = await sb.storage.from('mensajes').upload(ruta, b, { contentType: pdf ? 'application/pdf' : (b.type || 'image/jpeg'), upsert: false });
    if (error) throw new Error(error.message); return { ruta: 'sb:mensajes/' + ruta, tipo: pdf ? 'application/pdf' : (b.type || 'image/jpeg') };
  }
  window.locVerOrden = async ruta => { const w = window.open('', '_blank'); try { const u = await urlDe(ruta); if (w) w.location = u; else location.href = u; } catch (x) { if (w) w.close(); toast('No se pudo abrir la orden: ' + (x.message || x), 6000); } };

  /* ═════════ 1 · RECEPCIÓN: de dónde viene la orden (dentro de «＋ Agregar laboratorios») ═════════ */
  /* Se compara por el nombre exacto de la tarifa que escogió el médico (serv); si no lo hay, por las palabras que importan:
     «glucosa» y «glucosa pre y poscarga» NO son lo mismo. */
  const RELLENO = new Set('DE DEL LA EL LOS LAS EN Y O U A CON POR PARA SUERO PLASMA SANGRE FLUIDO FLUIDOS OTRO OTROS DIFERENTE ORINA AUTOMATIZADO SEMIAUTOMATIZADO MANUAL METODO TOTAL CUANTITATIVO SEMICUANTITATIVO PRUEBA EXAMEN'.split(' '));
  const pal = t => [...new Set(nor(t).split(' ').filter(w => w && !RELLENO.has(w)))].sort().join(' ');
  const comparar = (ord, items) => { /* ord: [{descripcion, serv}] · items: [{nombre}] */
    const fac = items.map(i => ({ n: i.nombre, k: nor(i.nombre), p: pal(i.nombre) })), usados = new Set(), falta = [];
    const igual = (o, x) => (o.serv && x.k === nor(o.serv)) || x.k === nor(o.descripcion) || (!!x.p && x.p === pal(o.descripcion)) || (o.serv && !!x.p && x.p === pal(o.serv));
    ord.forEach(o => { const i = fac.findIndex((x, j) => !usados.has(j) && igual(o, x)); if (i >= 0) usados.add(i); else falta.push(o.descripcion); });
    return { falta, sobra: fac.filter((x, j) => !usados.has(j)).map(x => x.n) };
  };
  /* o: { doc(), nombre(), items(), cat(), agregar(lista) } */
  window.locOrigenUI = function (box, F, o) {
    if (!box) return; const L = F.loc = { origen: null, adj: null, ord: null, ordDoc: '', hist: null, dif: null, conf: '', acepta: false, vio: false };
    box.innerHTML = '<div class="cob-p"><i>✓</i>¿De dónde viene la orden de estos exámenes?</div><div class="chips" id="locOr"></div><div id="locDet" style="margin-top:8px"></div>';
    const doc = () => (o.doc ? o.doc() : '') || '';
    const pon = k => { L.origen = k; chips('locOr', ['MEDICO', 'AFUERA', 'PROPIA'].map(x => [x, ORIG[x][0] + ' ' + ORIG[x][1]]), k, pon); detalle(); };
    function detalle() {
      const d = $('locDet'); if (!d) return; const k = L.origen;
      if (!k) { d.innerHTML = '<p class="muted" style="margin:0;font-size:13px">Escoja una. Si la orden es de afuera hay que tomarle foto o cargar el escaneo antes de facturar.</p>'; return; }
      if (k === 'AFUERA') {
        d.innerHTML = '<div style="background:#f6f1fc;border:1.5px solid #c9b5ea;border-radius:12px;padding:10px 12px"><b>📄 Adjunte la orden del paciente (obligatorio)</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
          '<label class="btn" style="cursor:pointer;margin:0">📷 Tomar foto<input type="file" id="locCam" accept="image/*" capture="environment" style="display:none"></label>' +
          '<label class="btn sec" style="cursor:pointer;margin:0">🖨️ Cargar escaneo<input type="file" id="locEsc" accept="image/*,application/pdf" style="display:none"></label></div><div id="locAdj" style="margin-top:8px"></div>' +
          '<p class="muted" style="margin:6px 0 0;font-size:12.5px">Con la impresora de abajo: escanee la orden, guárdela en el computador (PDF o imagen) y escójala con «🖨️ Cargar escaneo». En el celular, «📷 Tomar foto» abre la cámara.</p></div>';
        const tomar = async inp => { const f = inp.files[0]; inp.value = ''; if (!f) return; $('locAdj').innerHTML = '<p class="muted" style="margin:0">⏳ Subiendo la orden…</p>';
          try { L.adj = await subir(f, doc()); } catch (x) { L.adj = null; if ($('locAdj')) $('locAdj').innerHTML = '<div class="aviso mal">No subió: ' + e(x.message || x) + '</div>'; return; } verAdj(); };
        $('locCam').onchange = () => tomar($('locCam')); $('locEsc').onchange = () => tomar($('locEsc')); verAdj(); return;
      }
      if (k === 'PROPIA') {
        if (!L.conf) L.conf = (o.nombre ? o.nombre() : '') || '';
        d.innerHTML = '<div style="background:#fffaf0;border:1.5px solid #ecd28f;border-radius:12px;padding:10px 12px"><b>🙋 El paciente pide estos exámenes por su cuenta, sin orden médica</b><div id="locLis" style="margin:6px 0;font-size:14px"></div>' +
          '<label style="display:flex;gap:8px;align-items:flex-start;text-transform:none;font-weight:600;color:#1d3a33"><input type="checkbox" id="locAc" style="width:20px;height:20px;flex:none;margin:2px 0 0"' + (L.acepta ? ' checked' : '') + '> Le leí la lista al paciente y confirma que son los exámenes que quiere hacerse.</label>' +
          '<label for="locNo" style="margin-top:6px">Nombre de quien confirma (el paciente o su acompañante)</label><input id="locNo" maxlength="120" value="' + e(L.conf) + '"><p class="muted" style="margin:4px 0 0;font-size:12.5px">Queda registrado con su nombre, quién facturó y la hora.</p></div>';
        $('locAc').onchange = () => { L.acepta = $('locAc').checked; }; $('locNo').oninput = () => { L.conf = $('locNo').value; }; lista(); return;
      }
      d.innerHTML = '<div id="locMed"><p class="muted" style="margin:0">Buscando la orden del médico en el 360…</p></div>'; medico();
    }
    function verAdj() { const b = $('locAdj'); if (!b) return; if (!L.adj) { b.innerHTML = '<div class="aviso nar" style="margin:0">Todavía no hay foto ni escaneo de la orden.</div>'; return; }
      const pdf = /pdf/.test(L.adj.tipo); b.innerHTML = '<div class="aviso ok" style="margin:0;display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + (pdf ? '<span style="font-size:30px">📄</span>' : '<img id="locMini" alt="Orden" style="max-height:90px;border-radius:8px;border:1px solid #cfe3dc">') + '<span style="flex:1">✔ Orden ' + (pdf ? 'escaneada (PDF)' : 'en foto') + ' lista. Queda pegada a la factura.</span><button type="button" class="btn sec peq" id="locVer">👁 Ver</button></div>';
      $('locVer').onclick = () => window.locVerOrden(L.adj.ruta); if (!pdf) urlDe(L.adj.ruta).then(u => { if ($('locMini')) $('locMini').src = u; }, () => {}); }
    function lista() { const b = $('locLis'); if (!b) return; const I = o.items ? o.items() : []; b.innerHTML = I.length ? I.map(i => '• ' + e(i.nombre)).join('<br>') : '<span class="muted">Agregue los exámenes arriba.</span>'; }
    async function medico() {
      const d = doc(); if (d.length < 5) { if ($('locMed')) $('locMed').innerHTML = '<div class="aviso nar">Escriba primero la cédula.</div>'; return; }
      if (!L.ord || L.ordDoc !== d) { const r = await sb.rpc('lab_ctl_ordenado', { p_doc: d }).then(x => x, x => ({ error: x })); if (L.origen !== 'MEDICO' || !$('locMed')) return;
        if (r.error) { $('locMed').innerHTML = '<div class="aviso mal">No pude leer la orden del médico: ' + e(r.error.message || '') + '</div>'; return; } L.ord = r.data || []; L.ordDoc = d; L.hist = L.ord[0] || null; }
      revisar();
    }
    function revisar() {
      const b = $('locMed'); if (!b || L.origen !== 'MEDICO') return; const h = L.hist;
      if (!h) { L.dif = null; b.innerHTML = '<div class="aviso nar">No encontré exámenes de laboratorio ordenados en el 360 para esta cédula en los últimos 90 días. Si el paciente trae una orden de papel, escoja <b>«Orden de afuera»</b> y tómele la foto.</div>'; return; }
      const I = o.items ? o.items() : [], c = comparar(h.examenes, I); L.dif = c;
      const sel = L.ord.length > 1 ? '<select id="locHi" style="width:auto;margin-left:6px">' + L.ord.map((x, i) => '<option value="' + i + '"' + (x === h ? ' selected' : '') + '>' + e(new Date(x.fecha).toLocaleDateString('es-CO')) + ' · ' + e(x.especialidad || '') + '</option>').join('') + '</select>' : '';
      const cat = o.cat ? o.cat() : [], pasables = c.falta.map(t => { const x = h.examenes.find(y => y.descripcion === t); return x && x.serv && cat.find(z => z.nombre === x.serv); }).filter(Boolean);
      b.innerHTML = '<div style="background:#eef5fb;border:1.5px solid #b9d3ea;border-radius:12px;padding:10px 12px"><b>🩺 Orden del ' + e(new Date(h.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })) + ' · ' + e(h.profesional || '') + ' (' + e(h.especialidad || '') + ')</b>' + sel +
        '<div style="margin:6px 0;font-size:14px">' + h.examenes.map(x => '• ' + e(x.descripcion)).join('<br>') + '</div>' +
        (!I.length ? '<div class="aviso info" style="margin:0">Agregue los exámenes y aquí le digo si coinciden con la orden.</div>' : !c.falta.length && !c.sobra.length ? '<div class="aviso ok" style="margin:0">✔ Lo facturado coincide con lo que ordenó el médico.</div>' :
          '<div class="aviso mal" style="margin:0"><b>⚠ Lo facturado NO coincide con la orden del médico.</b>' + (c.falta.length ? '<br>Ordenado y no facturado: <b>' + c.falta.map(e).join(', ') + '</b>' : '') + (c.sobra.length ? '<br>Facturado y no ordenado: <b>' + c.sobra.map(e).join(', ') + '</b>' : '') + '<br>Revise antes de cobrar (puede facturar así si el paciente lo pide).</div>') +
        (pasables.length && o.agregar ? '<button type="button" class="btn peq" id="locPasa" style="margin-top:8px">⬇ Agregar lo que falta de la orden (' + pasables.length + ')</button>' : '') + '</div>';
      if ($('locHi')) $('locHi').onchange = ev => { L.hist = L.ord[+ev.target.value]; revisar(); };
      if ($('locPasa')) $('locPasa').onclick = () => o.agregar(pasables);
    }
    F.locRefrescar = () => { if (L.origen === 'MEDICO') { if (L.ord && L.ordDoc === doc()) revisar(); else if ($('locMed')) medico(); } if (L.origen === 'PROPIA') lista(); };
    pon(null);
  };
  /* Antes de guardar: '' si está bien, o el texto de lo que falta. Pregunta si lo del médico no coincide */
  window.locValidar = function (F) {
    const L = F.loc; if (!L) return ''; if (!L.origen) return 'Escoja de dónde viene la orden: de nuestro médico, de afuera o sin orden.';
    if (L.origen === 'AFUERA' && !L.adj) return 'La orden es de afuera: tómele la foto («📷 Tomar foto») o cargue el escaneo («🖨️ Cargar escaneo») antes de facturar.';
    if (L.origen === 'PROPIA') { if (!L.acepta) return 'Marque que el paciente confirmó los exámenes que pide por su cuenta.'; if (String(L.conf || '').trim().length < 3) return 'Escriba el nombre de quien confirma los exámenes.'; }
    if (L.origen === 'MEDICO' && L.dif && (L.dif.falta.length || L.dif.sobra.length)) { if (!confirm('⚠ Lo facturado no coincide con la orden del médico.\n\n' + (L.dif.falta.length ? 'Ordenado y no facturado: ' + L.dif.falta.join(', ') + '\n' : '') + (L.dif.sobra.length ? 'Facturado y no ordenado: ' + L.dif.sobra.join(', ') + '\n' : '') + '\n¿Facturar así de todas formas?')) return 'Revise los exámenes contra la orden del médico.'; L.vio = true; }
    return '';
  };
  /* Después de guardar la atención: deja el registro de la orden ligado a la atención (y por ella a su factura) */
  window.locGuardar = async function (F, atencionId) {
    const L = F.loc; if (!L || !L.origen || !atencionId) return;
    const { error } = await sb.rpc('lab_ctl_registrar', { p: { atencion_id: atencionId, origen: L.origen, adjunto: L.adj ? L.adj.ruta : null, adjunto_tipo: L.adj ? L.adj.tipo : null, historia_id: L.origen === 'MEDICO' && L.hist ? L.hist.historia_id : null,
      ordenado: L.origen === 'MEDICO' && L.hist ? L.hist.examenes : null, diferencias: L.origen === 'MEDICO' ? L.dif : null, aviso_visto: !!L.vio, confirma_nombre: L.origen === 'PROPIA' ? String(L.conf || '').trim() : null } }).then(x => x, x => ({ error: x }));
    if (error) toast('⚠ Se facturó, pero no quedó registrado de dónde viene la orden: ' + (error.message || 'revise el internet') + '. Avísele a Lina.', 9000);
  };

  /* ═════════ 2 · LABORATORIO (Lina): verificar, confirmar con el paciente o devolver ═════════ */
  async function datosDia(fecha) {
    const q = x => x.then(r => { if (r.error) throw r.error; return r.data || []; });
    const [C, D, A, X] = await Promise.all([q(sb.from('lab_orden_ctl').select('*').eq('fecha', fecha)), q(sb.from('lab_devoluciones').select('*').eq('fecha', fecha).order('id', { ascending: false })),
      q(sb.from('atenciones').select('id,documento,paciente,registrado_por').eq('fecha', fecha).eq('seccion', 'LABORATORIO').neq('estado', 'ANULADA').order('id')),
      q(sb.from('lab_examenes').select('id,atencion_id,documento,examen,resultado').eq('fecha', fecha).neq('resultado', 'ANULADO').order('id'))]);
    return { C, D, A, X };
  }
  window.locLab = async function (box, fecha, recargar) {
    const cajas = [...box.querySelectorAll('[data-locbox]')]; if (!cajas.length) return;
    let R; try { R = await datosDia(fecha); } catch (x) { cajas.forEach(c => c.innerHTML = '<div class="aviso nar" style="margin-top:8px">No pude leer el control de la orden: ' + e(x.message || '') + '</div>'); return; }
    const puede = esLab() && !vista();
    cajas.forEach(caja => {
      const doc = caja.dataset.locbox, AT = R.A.filter(a => a.documento === doc); if (!AT.length) { caja.innerHTML = ''; return; }
      let devuelta = false;
      caja.innerHTML = AT.map(a => {
        const c = R.C.find(x => x.atencion_id === a.id) || { origen: 'SIN_REGISTRO', estado: 'PENDIENTE', verificados: [] }, X = R.X.filter(x => x.atencion_id === a.id), dv = R.D.filter(d => d.atencion_id === a.id), ab = dv.find(d => d.estado === 'ABIERTA'), ul = dv.find(d => d.estado === 'CORREGIDA');
        if (!X.length && !ab) return ''; if (ab) devuelta = true; const o = ORIG[c.origen] || ORIG.SIN_REGISTRO, ver = c.verificados || [], todos = X.length && X.every(x => ver.includes(x.examen));
        const est = ab ? chip('↩️ DEVUELTA a recepción', '#c0392b') : c.estado === 'VERIFICADA' ? chip('✅ Paciente confirmó ' + fh(c.pac_confirmo_en), '#0f6f5c') : c.estado === 'CORREGIDA' ? chip('✏️ CORREGIDA por recepción · verifique otra vez', '#e0620c') : chip('⏳ Por verificar con el paciente', '#c46200');
        const dif = c.diferencias || {}, hayDif = (dif.falta || []).length || (dif.sobra || []).length;
        const orden = c.origen === 'AFUERA' && c.adjunto ? (/pdf/.test(c.adjunto_tipo || '') ? '<button type="button" class="btn sec peq" data-locver="' + e(c.adjunto) + '">📄 Abrir la orden (PDF escaneado)</button>' : '<img data-locimg="' + e(c.adjunto) + '" alt="Orden de afuera" title="Toque para verla grande" style="max-width:220px;max-height:220px;border-radius:10px;border:2px solid #c9b5ea;cursor:zoom-in;background:#fff">')
          : c.origen === 'MEDICO' ? '<div style="font-size:13.5px;max-width:320px"><b>Ordenó el médico:</b> ' + ((c.ordenado || []).map(x => e(x.descripcion)).join(' · ') || '—') + (hayDif ? '<div class="aviso nar" style="margin:6px 0 0">⚠ Al facturar no coincidía' + ((dif.falta || []).length ? ' · ordenado y no facturado: ' + dif.falta.map(e).join(', ') : '') + ((dif.sobra || []).length ? ' · facturado y no ordenado: ' + dif.sobra.map(e).join(', ') : '') + (c.aviso_visto ? ' (recepción lo vio y facturó así)' : '') + '</div>' : '') + '</div>'
          : c.origen === 'PROPIA' ? '<div style="font-size:13.5px;max-width:320px">Sin orden médica · confirmó <b>' + e(c.confirma_nombre || '') + '</b> en recepción ' + e(fh(c.confirma_en)) + '</div>' : '<div class="muted" style="font-size:13px;max-width:320px">Recepción no registró de dónde viene la orden (se facturó antes de este control o desde otra pantalla). Pregúntele al paciente.</div>';
        const lis = X.map(x => '<label style="display:flex;gap:8px;align-items:center;padding:5px 8px;margin:3px 0;border-radius:9px;background:' + (ver.includes(x.examen) ? '#e6f4ef' : '#fff') + ';border:1.5px solid #dcece6;text-transform:none;font-weight:600;font-size:14px;color:#1d3a33"><input type="checkbox" data-locchk="' + a.id + '" value="' + e(x.examen) + '"' + (ver.includes(x.examen) ? ' checked' : '') + (puede && !ab ? '' : ' disabled') + ' style="width:20px;height:20px;flex:none;margin:0"> ' + e(x.examen) + '</label>').join('');
        const bot = !puede || ab ? '' : '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + (c.estado === 'VERIFICADA' ? '' : '<button type="button" class="btn peq" data-locok="' + a.id + '"' + (todos ? '' : ' style="opacity:.8"') + '>🗣 Paciente confirmó los exámenes</button>') + '<button type="button" class="btn peq" data-locdev="' + a.id + '" style="background:#c0392b">↩️ Devolver a recepción</button></div>';
        const banda = ab ? '<div class="aviso mal" style="margin:8px 0 0">↩️ <b>Devuelta a recepción</b> por ' + e(pn(ab.devolvio_nombre)) + ' ' + e(fh(ab.creado)) + ' · ' + e(motivoTxt(ab.motivo)) + (ab.nota ? ': ' + e(ab.nota) : '') + '. No tome la muestra ni procese hasta que recepción la corrija.</div>'
          : ul ? '<div class="aviso ok" style="margin:8px 0 0">✏️ Corregida por ' + e(pn(ul.corregido_por)) + ' ' + e(fh(ul.corregido_en)) + ': antes <b>' + (ul.examenes_antes || []).map(x => e(x.examen)).join(', ') + '</b> · ahora <b>' + (ul.examenes_despues || []).map(x => e(x.examen)).join(', ') + '</b>' + (ul.modo === 'SOLICITUD_GERENCIA' ? ' · la factura queda para nota crédito de gerencia' : '') + '</div>' : '';
        return '<div style="margin-top:10px;border:2px solid ' + (ab ? '#e8a39b' : '#d6e6f2') + ';border-radius:14px;padding:10px 12px;background:' + (ab ? '#fff5f4' : '#fbfdff') + '"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between"><b style="color:' + o[2] + '">' + o[0] + ' ' + o[1] + '</b><span style="display:flex;gap:6px;flex-wrap:wrap">' + est + chip('Facturó ' + pn(c.facturo_nombre || a.registrado_por), '#1c5d93') + '</span></div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px"><div style="flex:0 1 auto">' + orden + '</div><div style="flex:1;min-width:220px"><div class="muted" style="font-size:12.5px;margin-bottom:2px">Exámenes facturados · marque ✔ cada uno al revisarlo con la orden y leérselo al paciente</div>' + lis + '</div></div>' + banda + bot + '</div>';
      }).join('');
      if (devuelta) { const card = caja.closest('.card'); if (card) card.querySelectorAll('[data-ldmu],[data-ldpr],[data-ldrr],[data-lddg]').forEach(b => { b.disabled = true; b.title = 'Orden devuelta a recepción: espere la corrección'; b.style.opacity = '.45'; }); }
    });
    box.querySelectorAll('img[data-locimg]').forEach(im => { urlDe(im.dataset.locimg).then(u => { im.src = u; im.onclick = () => window.open(u, '_blank'); }, () => { im.alt = 'No se pudo cargar la foto'; }); });
    box.querySelectorAll('[data-locver]').forEach(b => b.onclick = () => window.locVerOrden(b.dataset.locver));
    box.querySelectorAll('[data-locchk]').forEach(ch => ch.onchange = async () => { ch.disabled = true; const { error } = await sb.rpc('lab_ctl_verificar', { p_atencion: +ch.dataset.locchk, p_examen: ch.value, p_ok: ch.checked }); ch.disabled = false; if (error) { ch.checked = !ch.checked; return toast('No se guardó: ' + error.message, 6000); } ch.closest('label').style.background = ch.checked ? '#e6f4ef' : '#fff'; });
    box.querySelectorAll('[data-locok]').forEach(b => b.onclick = async () => { const id = +b.dataset.locok, cs = [...box.querySelectorAll('[data-locchk="' + id + '"]')], fal = cs.filter(c => !c.checked).map(c => c.value);
      if (fal.length && !confirm('Falta marcar ✔: ' + fal.join(', ') + '.\n\n¿El paciente confirmó todos los exámenes de la lista?')) return;
      b.disabled = true; for (const c of cs.filter(c => !c.checked)) { const r = await sb.rpc('lab_ctl_verificar', { p_atencion: id, p_examen: c.value, p_ok: true }); if (r.error) { b.disabled = false; return toast('No se guardó: ' + r.error.message, 6000); } }
      const { error } = await sb.rpc('lab_ctl_confirmado', { p_atencion: id }); if (error) { b.disabled = false; return toast('No se guardó: ' + error.message, 6000); } toast('✅ El paciente confirmó sus exámenes'); if (recargar) recargar(); });
    box.querySelectorAll('[data-locdev]').forEach(b => b.onclick = () => devolver(+b.dataset.locdev, recargar));
  };
  function devolver(atencionId, listo) {
    const D = dlg();
    D.innerHTML = '<div class="card" style="max-width:520px;width:100%;margin:0"><h3 style="margin:0 0 8px;color:#c0392b">↩️ Devolver la orden a recepción</h3><p class="muted" style="margin:0 0 8px">Recepción recibe el aviso y la corrige. Mientras tanto no se toma la muestra.</p><label>Motivo</label><div class="chips" id="locMo"></div><label for="locNt" style="margin-top:8px">Nota (qué está mal y qué debe ser)</label><textarea id="locNt" maxlength="400" rows="3" placeholder="Ej.: facturaron glucosa y la orden dice glucosa pre y poscarga"></textarea><div id="locMm"></div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="locGo" style="background:#c0392b">↩️ Devolver</button><button class="btn sec" id="locNo2">Cancelar</button></div></div>';
    let mot = null; const pon = k => { mot = k; chips('locMo', MOTIVOS, k, pon); }; pon(null);
    $('locNo2').onclick = () => D.remove();
    $('locGo').onclick = async () => { const nt = $('locNt').value.trim(); if (!mot) return msg('locMm', 'Escoja el motivo.', 'mal'); if (mot === 'OTRO' && nt.length < 3) return msg('locMm', 'Escriba qué pasó.', 'mal');
      $('locGo').disabled = true; const { error } = await sb.rpc('lab_ctl_devolver', { p_atencion: atencionId, p_motivo: mot, p_nota: nt || null }); if (error) { $('locGo').disabled = false; return msg('locMm', 'No se devolvió: ' + e(error.message), 'mal'); }
      D.remove(); toast('↩️ Orden devuelta. Recepción ya tiene el aviso.', 5000); if (listo) listo(); };
  }

  /* ═════════ 3 · RECEPCIÓN: «Devueltas por laboratorio» y corregir ═════════ */
  window.locDevueltas = async function (box, recargar) {
    if (!box) return; const q = x => x.then(r => { if (r.error) throw r.error; return r.data || []; });
    let D, S; try { [D, S] = await Promise.all([q(sb.from('lab_devoluciones').select('*').eq('estado', 'ABIERTA').order('id')), q(sb.from('lab_solicitud_nc').select('*').eq('estado', 'PENDIENTE').order('id'))]); } catch (x) { box.innerHTML = ''; return; }
    if (!box.isConnected) return; if (!D.length && !S.length) { box.innerHTML = ''; return; }
    const C = D.length ? await q(sb.from('lab_orden_ctl').select('id,origen,adjunto,adjunto_tipo').in('id', D.map(d => d.ctl_id))).catch(() => []) : [], yo = YO ? YO.id : null;
    if (!box.isConnected) return;
    box.innerHTML = (D.length ? '<div class="card" style="border:2.5px solid #c0392b;background:#fff7f6"><h3 style="margin:0 0 6px;color:#c0392b">↩️ Devueltas por laboratorio (' + D.length + ')</h3><p class="muted" style="margin:0 0 8px;font-size:13px">El laboratorio no toma la muestra hasta que se corrija. Toque «✏️ Corregir».</p>' +
      D.map((d, i) => { const c = C.find(x => x.id === d.ctl_id) || {}; return '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid #f1d3cf;padding:8px 0"><div style="flex:1;min-width:230px"><b>' + e(d.paciente) + '</b> <span class="muted">C.C. ' + e(d.documento) + (d.factura_nro ? ' · ' + e(d.factura_nro) : '') + ' · ' + e(String(d.fecha || '').split('-').reverse().join('/')) + '</span>' + (d.facturo_id && d.facturo_id === yo ? ' ' + chip('La facturó usted', '#c0392b') : '') +
        '<br><b style="color:#c0392b">' + e(motivoTxt(d.motivo)) + '</b>' + (d.nota ? ': ' + e(d.nota) : '') + '<br><span class="muted" style="font-size:12.5px">Facturado: ' + (d.examenes_antes || []).map(x => e(x.examen)).join(', ') + ' · devolvió ' + e(pn(d.devolvio_nombre)) + ' ' + e(fh(d.creado)) + ' · facturó ' + e(pn(d.facturo_nombre)) + '</span></div>' +
        (c.adjunto ? '<button class="btn sec peq" data-locver="' + e(c.adjunto) + '">👁 Ver la orden</button>' : '') + '<button class="btn peq" data-loccor="' + i + '">✏️ Corregir</button></div>'; }).join('') + '</div>' : '') +
      (S.length ? '<div class="card" style="border:2px solid #e0a43a;background:#fffaf0"><h3 style="margin:0 0 6px;color:#8a4b00">🧾 Notas crédito por aprobar de gerencia (' + S.length + ')</h3>' + S.map(s => '<div style="border-top:1px solid #f0dfb8;padding:6px 0;font-size:14px"><b>' + e(s.paciente) + '</b> · factura ' + e(s.factura_nro || '—') + (s.fe_numero ? ' (DIAN ' + e(s.fe_numero) + ')' : '') + ' · antes ' + pesos(s.valor_antes) + ' · ahora ' + pesos(s.valor_despues) + ' · <b>' + (Number(s.diferencia) > 0 ? 'cobrar ' + pesos(s.diferencia) : Number(s.diferencia) < 0 ? 'saldo a favor ' + pesos(-s.diferencia) : 'sin diferencia') + '</b>' + (YO && YO.rol === 'GERENCIA' && !vista() ? ' <button class="btn peq" data-locnc="' + s.id + '" data-ok="1">✅ Aprobar</button> <button class="btn sec peq" data-locnc="' + s.id + '" data-ok="0">✖ Rechazar</button>' : ' <span class="muted">· pidió ' + e(pn(s.pedida_por)) + '</span>') + '</div>').join('') + '<p class="muted" style="margin:6px 0 0;font-size:12.5px">Aprobar no envía nada a la DIAN: la nota crédito y la factura nueva se hacen aparte en Facturación electrónica.</p></div>' : '');
    box.querySelectorAll('[data-locver]').forEach(b => b.onclick = () => window.locVerOrden(b.dataset.locver));
    box.querySelectorAll('[data-loccor]').forEach(b => b.onclick = () => corregir(D[+b.dataset.loccor], () => { if (recargar) recargar(); else window.locDevueltas(box); }));
    box.querySelectorAll('[data-locnc]').forEach(b => b.onclick = () => window.locDecidirNC(+b.dataset.locnc, b.dataset.ok === '1', () => window.locDevueltas(box, recargar)));
  };
  window.locDecidirNC = async (id, ok, listo) => { const n = prompt(ok ? '¿Aprobar la nota crédito y refacturación? Nota (opcional):' : '¿Por qué se rechaza?'); if (n === null) return; if (!ok && !n.trim()) return toast('Escriba por qué se rechaza.');
    const { error } = await sb.rpc('lab_ctl_nc_decidir', { p_id: id, p_aprobar: ok, p_nota: n.trim() || null }); if (error) return toast('No se guardó: ' + error.message, 6000); toast(ok ? '✅ Aprobada. Haga la nota crédito y la factura nueva en Facturación electrónica.' : 'Rechazada', 6000); if (listo) listo(); };
  async function corregir(d, listo) {
    if (vista()) return toast('Está mirando la pantalla de otra persona: no se cambia nada.');
    const Dg = dlg(); Dg.innerHTML = '<div class="card" style="max-width:760px;width:100%;margin:0;max-height:95vh;overflow:auto" id="locCC"><p class="muted">Abriendo…</p></div>';
    const cerrar = () => Dg.remove();
    const [a, f, ex] = await Promise.all([sb.from('atenciones').select('id,tipo_usuario,valor').eq('id', d.atencion_id).maybeSingle(), sb.from('fac_prueba').select('id,nro,fe_numero').contains('atenciones', [d.atencion_id]).eq('estado', 'EMITIDA').order('id', { ascending: false }).limit(1),
      sb.from('lab_examenes').select('examen,valor').eq('atencion_id', d.atencion_id).neq('resultado', 'ANULADO').order('id')]);
    if (!Dg.isConnected) return; if (a.error || !a.data) { $('locCC').innerHTML = '<div class="aviso mal">No pude leer la atención: ' + e((a.error && a.error.message) || 'no existe') + '</div><button class="btn sec" id="locX">Cerrar</button>'; $('locX').onclick = cerrar; return; }
    const usu = a.data.tipo_usuario || 'PARTICULAR', fac = (f.data || [])[0] || null, dian = !!(fac && fac.fe_numero), antes = Number(a.data.valor) || (d.examenes_antes || []).reduce((s, x) => s + (Number(x.valor) || 0), 0);
    const cat = (await serviciosDe('LABORATORIO', usu)).filter(x => !/\[2\]\s*$/.test(x.nombre)).map(x => ({ nombre: x.nombre, precio: x.precio == null ? null : usu === 'TTP' && Number(x.precio) <= 1 ? 0 : Number(x.precio) }));
    if (!Dg.isConnected) return;
    const L = (ex.data || []).map(x => { const c = cat.find(y => y.nombre === x.examen); return { nombre: x.examen, precio: x.valor != null ? Number(x.valor) : c ? c.precio : null }; });
    $('locCC').innerHTML = '<h3 style="margin:0 0 4px;color:var(--v)">✏️ Corregir la orden de ' + e(d.paciente) + '</h3><p class="muted" style="margin:0 0 8px">Devuelta por ' + e(pn(d.devolvio_nombre)) + ': <b>' + e(motivoTxt(d.motivo)) + '</b>' + (d.nota ? ' · ' + e(d.nota) : '') + ' · tarifa ' + e(usu) + (fac ? ' · factura ' + e(fac.nro) : '') + '</p>' +
      (dian ? '<div class="aviso nar">🧾 Esta factura ya se envió a la DIAN (' + e(fac.fe_numero) + '). <b>No se modifica.</b> Al guardar, el laboratorio recibe la orden corregida y queda la solicitud de <b>nota crédito y refacturación</b> para que gerencia la apruebe. No se envía nada a la DIAN.</div>' : '<div class="aviso info">La factura no ha ido a la DIAN: se corrige ahí mismo y queda la diferencia para cobrar o devolver.</div>') +
      '<h4 style="margin:10px 0 4px;color:#1c5d93">Exámenes correctos</h4><div id="locCL"></div><label for="locCB" style="margin-top:8px">Agregar examen</label><input id="locCB" autocomplete="off" placeholder="Ej.: glucosa pre y poscarga"><div id="locCR" style="max-height:200px;overflow:auto;margin-top:4px"></div>' +
      '<div id="locCT" style="margin-top:10px"></div><label for="locCN">Nota de la corrección (opcional)</label><input id="locCN" maxlength="300"><div id="locCM"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="locCG">✅ Guardar corrección y devolver al laboratorio</button><button class="btn sec" id="locCX">Cancelar</button></div>';
    const total = () => L.reduce((s, x) => s + (Number(x.precio) || 0), 0);
    const pinta = () => { $('locCL').innerHTML = L.length ? '<table>' + L.map((x, i) => '<tr><td>' + e(x.nombre) + '</td><td class="der">' + (x.precio == null ? '<b style="color:#c0392b">sin tarifa</b>' : pesos(x.precio)) + '</td><td><button type="button" class="btn sec peq" data-q="' + i + '" aria-label="Quitar">✖</button></td></tr>').join('') + '</table>' : '<p class="muted" style="margin:0">Agregue al menos un examen.</p>';
      $('locCL').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { L.splice(+b.dataset.q, 1); pinta(); });
      const dif = total() - antes; $('locCT').innerHTML = '<div class="aviso ' + (dif > 0 ? 'nar' : dif < 0 ? 'ok' : 'info') + '" style="font-size:15px">Antes: <b>' + pesos(antes) + '</b> · Ahora: <b>' + pesos(total()) + '</b> · ' + (dif > 0 ? '💵 <b>Cobre al paciente ' + pesos(dif) + '</b>' + (dian ? ' (cuando gerencia apruebe la refacturación)' : ' (entra como efectivo)') : dif < 0 ? '↩ <b>Saldo a favor del paciente: ' + pesos(-dif) + '</b>' + (dian ? ' (cuando gerencia apruebe la nota crédito)' : ' (devuélvaselo)') : 'Sin diferencia de plata') + '</div>'; };
    let tk; $('locCB').oninput = () => { clearTimeout(tk); tk = setTimeout(() => { const t = nor($('locCB').value); if (t.length < 2) { $('locCR').innerHTML = ''; return; } const R = cat.filter(c => nor(c.nombre).indexOf(t) >= 0 && !L.some(x => x.nombre === c.nombre)).slice(0, 25);
      $('locCR').innerHTML = R.length ? R.map((c, i) => '<button type="button" class="btn sec peq" data-a="' + i + '"' + (c.precio == null ? ' disabled' : '') + ' style="display:flex;width:100%;justify-content:space-between;margin:3px 0;text-align:left"><span>' + e(c.nombre) + '</span><b>' + (c.precio == null ? 'sin tarifa' : pesos(c.precio)) + '</b></button>').join('') : '<p class="muted" style="margin:0">No aparece en la lista de laboratorio con la tarifa ' + e(usu) + '.</p>';
      $('locCR').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { L.push(R[+b.dataset.a]); $('locCB').value = ''; $('locCR').innerHTML = ''; pinta(); }); }, 250); };
    $('locCX').onclick = cerrar; pinta(); $('locCB').focus();
    $('locCG').onclick = async () => { if (!L.length) return msg('locCM', 'Agregue al menos un examen.', 'mal'); const s = L.find(x => x.precio == null); if (s) return msg('locCM', '«' + e(s.nombre) + '» no tiene tarifa.', 'mal');
      const dif = total() - antes; if (!confirm('¿Guardar la corrección?\n\nAhora: ' + L.map(x => x.nombre).join(', ') + '\n' + (dif > 0 ? 'Cobrar al paciente: ' + pesos(dif) : dif < 0 ? 'Saldo a favor del paciente: ' + pesos(-dif) : 'Sin diferencia') + (dian ? '\n\nLa factura ya fue a la DIAN: queda la solicitud para gerencia.' : ''))) return;
      $('locCG').disabled = true; const r = await sb.rpc('lab_ctl_corregir', { p_dev: d.id, p_examenes: L.map(x => ({ nombre: x.nombre, precio: x.precio })), p_nota: $('locCN').value.trim() || null }).then(x => x, x => ({ error: x }));
      if (r.error) { $('locCG').disabled = false; return msg('locCM', 'No se guardó: ' + e(r.error.message || 'revise el internet'), 'mal'); }
      const z = r.data || {}; cerrar(); toast(z.modo === 'SOLICITUD_GERENCIA' ? '✅ Orden corregida. La factura queda para nota crédito de gerencia.' + (z.error_factura && !dian ? ' (' + z.error_factura + ')' : '') : '✅ Orden corregida. El laboratorio ya la ve como CORREGIDA.', 7000);
      if (z.modo === 'EN_FACTURA' && fac && window.facImprimir && confirm('¿Reimprimir la factura ' + fac.nro + ' corregida?')) { const w = window.open('', '_blank'); const { data } = await sb.from('fac_prueba').select('*').eq('id', fac.id).maybeSingle(); if (data) window.facImprimir(data, w); else if (w) w.close(); }
      if (listo) listo(); };
  }

  /* ═════════ 4 · CALIDAD: devoluciones por mes, persona y motivo (al final del Tablero de calidad) ═════════ */
  async function calidad() {
    const t = $('t-tcal'); if (!t || !t.dataset.ok) return; let box = $('locCal'); if (!box) { box = document.createElement('div'); box.id = 'locCal'; box.className = 'card'; t.appendChild(box); }
    const ini = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const [D, S] = await Promise.all([sb.from('lab_devoluciones').select('id,creado,fecha,motivo,facturo_nombre,devolvio_nombre,estado,corregido_en,diferencia,modo').gte('fecha', ini).order('fecha', { ascending: false }).limit(2000), sb.from('lab_solicitud_nc').select('*').order('id', { ascending: false }).limit(50)]);
    if (D.error) { box.innerHTML = '<h3 style="margin:0;color:var(--v)">↩️ Devoluciones del laboratorio</h3><div class="aviso mal">No se pudo leer: ' + e(D.error.message) + '</div>'; return; }
    const L = D.data || [], mes = x => String(x.fecha).slice(0, 7), M = [...new Set(L.map(mes))].sort().reverse(), quien = x => pn(x.facturo_nombre) || '—', per = [...new Set(L.map(quien))].sort(), hrs = x => x.corregido_en ? (new Date(x.corregido_en) - new Date(x.creado)) / 36e5 : null;
    const mesTxt = m => new Date(m + '-15T12:00:00').toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    const tabla = M.length ? '<div style="overflow:auto"><table><tr><th>Mes</th><th class="der">Devoluciones</th>' + MOTIVOS.map(m => '<th class="der">' + e(m[1]) + '</th>').join('') + '<th class="der">Corregidas</th><th class="der">Horas para corregir (prom.)</th></tr>' +
      M.map(m => { const X = L.filter(x => mes(x) === m), H = X.map(hrs).filter(h => h != null); return '<tr><td><b>' + e(mesTxt(m)) + '</b></td><td class="der"><b>' + X.length + '</b></td>' + MOTIVOS.map(k => '<td class="der">' + (X.filter(x => x.motivo === k[0]).length || '·') + '</td>').join('') + '<td class="der">' + X.filter(x => x.estado === 'CORREGIDA').length + '</td><td class="der">' + (H.length ? (H.reduce((a, b) => a + b, 0) / H.length).toFixed(1) : '—') + '</td></tr>'; }).join('') + '</table></div>' +
      '<h4 style="margin:12px 0 4px;color:var(--v)">Por persona que facturó</h4><div style="overflow:auto"><table><tr><th>Persona</th>' + M.slice(0, 6).map(m => '<th class="der">' + e(mesTxt(m)) + '</th>').join('') + '<th class="der">Total</th></tr>' + per.map(p => '<tr><td>' + e(p) + '</td>' + M.slice(0, 6).map(m => '<td class="der">' + (L.filter(x => mes(x) === m && quien(x) === p).length || '·') + '</td>').join('') + '<td class="der"><b>' + L.filter(x => quien(x) === p).length + '</b></td></tr>').join('') + '</table></div>'
      : '<p class="muted" style="margin:6px 0 0">Todavía no hay devoluciones registradas. Cada vez que el laboratorio devuelva una orden mal facturada, aparece aquí.</p>';
    const SL = S.data || [], ger = YO && YO.rol === 'GERENCIA' && !vista();
    box.innerHTML = '<h3 style="margin:0 0 4px;color:var(--v)">↩️ Devoluciones del laboratorio (exámenes mal facturados)</h3><p class="muted" style="margin:0 0 6px;font-size:13px">Órdenes que el laboratorio devolvió a recepción: por mes, por motivo y por quién facturó. Abiertas ahora: <b>' + L.filter(x => x.estado === 'ABIERTA').length + '</b>.</p>' + tabla +
      '<h4 style="margin:12px 0 4px;color:var(--v)">🧾 Notas crédito y refacturación (facturas que ya iban a la DIAN)</h4>' + (SL.length ? '<div style="overflow:auto"><table><tr><th>Fecha</th><th>Paciente</th><th>Factura</th><th class="der">Antes</th><th class="der">Ahora</th><th class="der">Diferencia</th><th>Estado</th></tr>' + SL.map(s => '<tr><td>' + e(fh(s.creado)) + '</td><td>' + e(s.paciente) + '</td><td>' + e(s.factura_nro || '—') + (s.fe_numero ? '<br><small>DIAN ' + e(s.fe_numero) + '</small>' : '') + '</td><td class="der">' + pesos(s.valor_antes) + '</td><td class="der">' + pesos(s.valor_despues) + '</td><td class="der">' + pesos(s.diferencia) + '</td><td>' + (s.estado === 'PENDIENTE' ? (ger ? '<button class="btn peq" data-locnc="' + s.id + '" data-ok="1">✅ Aprobar</button> <button class="btn sec peq" data-locnc="' + s.id + '" data-ok="0">✖</button>' : '⏳ Pendiente') : e(String(s.estado).toLowerCase()) + ' · ' + e(pn(s.decidida_por)) + (s.nota_gerencia ? '<br><small>' + e(s.nota_gerencia) + '</small>' : '')) + '</td></tr>').join('') + '</table></div><p class="muted" style="margin:6px 0 0;font-size:12.5px">Aprobar no envía nada a la DIAN: la nota crédito y la factura nueva se hacen aparte.</p>' : '<p class="muted" style="margin:0">No hay solicitudes.</p>');
    box.querySelectorAll('[data-locnc]').forEach(b => b.onclick = () => window.locDecidirNC(+b.dataset.locnc, b.dataset.ok === '1', calidad));
  }
  const espera = setInterval(() => {
    if (typeof window.cqCargar === 'function' && typeof YO !== 'undefined' && YO) {
      clearInterval(espera); const orig = window.cqCargar;
      window.cqCargar = function () { const r = orig.apply(this, arguments); setTimeout(() => calidad().catch(() => {}), 500); return r; };
      const t = $('t-tcal'); if (t && t.dataset.ok) calidad().catch(() => {});
    }
  }, 1000);
})();
