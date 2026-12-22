/* AMI SALUD 360 Nube · FICHA DEL PACIENTE (15 dic 2026)
   Al escribir la cédula: si existe, trae los datos; si no, ofrece «➕ Paciente nuevo».
   Cita por teléfono: basta documento, nombre y celular. Al marcar «Llegó» o cobrar, la ficha debe estar completa.
   Se guarda en ami360.pacientes (una cédula = una ficha). Usa de index.html: sb, YO, $, esc, toast. */
(function () {
  const DOCS = [['CC', 'Cédula de ciudadanía'], ['TI', 'Tarjeta de identidad'], ['RC', 'Registro civil'], ['CE', 'Cédula de extranjería'], ['PA', 'Pasaporte'], ['PT', 'Permiso por protección temporal'], ['CN', 'Certificado de nacido vivo'], ['SC', 'Salvoconducto'], ['AS', 'Adulto sin identificación'], ['MS', 'Menor sin identificación']];
  const AFIL = [['CONTRIBUTIVO_COTIZANTE', 'Contributivo · cotizante'], ['CONTRIBUTIVO_BENEFICIARIO', 'Contributivo · beneficiario'], ['SUBSIDIADO', 'Subsidiado'], ['ESPECIAL', 'Régimen especial o de excepción (magisterio, fuerzas militares, policía…)'], ['PREPAGADA', 'Medicina prepagada o plan complementario'], ['SIN_AFILIACION', 'Sin afiliación']];
  const CIVIL = ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Divorciado(a)', 'Viudo(a)'].map(x => [x, x]);
  const ETNIA = [['99', 'Ninguna de las anteriores'], ['1', 'Indígena'], ['2', 'ROM (gitano)'], ['3', 'Raizal (San Andrés y Providencia)'], ['4', 'Palenquero de San Basilio'], ['5', 'Negro(a), mulato(a), afrocolombiano(a) o afrodescendiente'], ['6', 'Otra etnia']];
  const DISCAP = [['08', 'Sin discapacidad'], ['01', 'Física'], ['02', 'Visual'], ['03', 'Auditiva'], ['04', 'Intelectual'], ['05', 'Psicosocial (mental)'], ['06', 'Sordoceguera'], ['07', 'Múltiple']];
  const PAREN = ['Madre', 'Padre', 'Hijo(a)', 'Esposo(a) o compañero(a)', 'Hermano(a)', 'Abuelo(a)', 'Otro familiar', 'Amigo(a)', 'Cuidador(a)'].map(x => [x, x]);
  const num = v => String(v || '').replace(/\D/g, ''), cel10 = v => num(v).slice(-10);
  const may = v => String(v || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const edad = f => { if (!f) return null; const [a, m, d] = f.split('-').map(Number), [A, M, D] = hoy().split('-').map(Number); return A - a - (M < m || (M === m && D < d) ? 1 : 0); };
  const nombreDe = p => may([p.nombre1, p.nombre2, p.apellido1, p.apellido2].filter(Boolean).join(' '));
  const correoOk = c => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c || '');

  /* Lo que falta para que la ficha esté completa */
  function faltan(p) {
    const f = [], q = (ok, t) => { if (!ok) f.push(t); }; p = p || {};
    q(p.tipo_doc, 'tipo de documento'); q(p.nombre1, 'primer nombre'); q(p.apellido1, 'primer apellido');
    q(p.fecha_nac && p.fecha_nac <= hoy() && edad(p.fecha_nac) <= 120, 'fecha de nacimiento'); q(/^[HMI]$/.test(p.sexo || ''), 'sexo'); q(p.estado_civil, 'estado civil'); q(p.ocupacion, 'ocupación'); q(p.etnia, 'pertenencia étnica'); q(p.discapacidad, 'discapacidad');
    q(/^3\d{9}$/.test(cel10(p.celular)), 'WhatsApp'); q(!p.contacto2_tel || /^\d{7,12}$/.test(num(p.contacto2_tel)), 'otro teléfono (revise el número)'); q(p.sin_correo || correoOk(p.correo), 'correo (o marque «No tiene»)'); q(p.direccion, 'dirección'); q(p.municipio, 'municipio');
    q(p.afiliacion, 'tipo de afiliación'); q(p.afiliacion === 'SIN_AFILIACION' || p.eps, 'EPS o aseguradora');
    q(p.sin_acompanante || (p.acomp_nombre && num(p.acomp_tel).length >= 7), 'acompañante (o marque «Viene solo»)');
    const menor = p.fecha_nac && edad(p.fecha_nac) < 18;
    if (menor) q(p.resp_nombre && num(p.resp_tel).length >= 7 && p.resp_parentesco, 'responsable del menor');
    else if (p.resp_nombre) q(num(p.resp_tel).length >= 7 && p.resp_parentesco, 'teléfono y parentesco del responsable');
    q(p.autoriza_datos, 'autorización de tratamiento de datos');
    return f;
  }
  /* Lo que ya está en Manager llena los espacios vacíos de la ficha; quien atiende lo revisa y completa */
  async function deManager(doc) { try { const { data } = await sb.rpc('pac_manager', { p_doc: doc }); return data || null; } catch (e) { return null; } }
  const mezclar = (a, b) => { const o = Object.assign({}, a || {}); if (b) Object.keys(b).forEach(k => { if ((o[k] === undefined || o[k] === null || o[k] === '') && !(k === 'correo' && o.sin_correo)) { o[k] = b[k]; o._mgr = true; } }); return o; };
  async function traer(doc) { const { data, error } = await sb.from('pacientes').select('*').eq('documento', doc).maybeSingle(); if (error) throw error; return data; }

  function ficha(doc, ini, alGuardar, exigir) {
    const p = Object.assign({ documento: doc, tipo_doc: 'CC', municipio: 'Anserma, Caldas' }, ini || {}), nuevo = !p.id; if (!p.pais_origen) p.pais_origen = '170';
    const partes = may(p.nombre).split(' ').filter(Boolean);
    const sug = !p.nombre1 && partes.length ? (partes.length >= 4 ? [partes[0], partes.slice(1, -2).join(' '), partes.at(-2), partes.at(-1)] : partes.length === 3 ? [partes[0], '', partes[1], partes[2]] : [partes[0], '', partes[1] || '', '']) : null;
    if (sug) [p.nombre1, p.nombre2, p.apellido1, p.apellido2] = sug;
    const v = document.createElement('div'); v.id = 'pacVel'; v.className = 'pac-vel';
    const op = (L, s) => '<option value="">Escoja…</option>' + L.map(x => '<option value="' + esc(x[0]) + '"' + (String(s || '') === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('');
    const inp = (k, t, o) => '<div><label for="pa_' + k + '">' + t + '</label><input id="pa_' + k + '" data-k="' + k + '" value="' + esc(p[k] || '') + '" ' + (o || '') + '></div>';
    const sel = (k, t, L) => '<div><label for="pa_' + k + '">' + t + '</label><select id="pa_' + k + '" data-k="' + k + '">' + op(L, p[k]) + '</select></div>';
    const chk = (k, t) => '<label class="pac-chk"><input type="checkbox" data-k="' + k + '"' + (p[k] ? ' checked' : '') + '> ' + t + '</label>';
    const R = '<i class="pac-r">*</i>';
    v.innerHTML = '<div class="pac-caja" role="dialog" aria-modal="true" aria-label="Ficha del paciente"><div class="pac-cab"><div><b>' + (nuevo ? '➕ Paciente nuevo' : '🧑‍⚕️ Completar ficha') + '</b><small>' + (exigir ? 'El paciente ya llegó: complete la ficha para poder atenderlo' : !nuevo ? 'Primero actualice los datos del paciente; después lo agenda' : 'Para una cita por teléfono basta documento, nombre y celular') + '</small></div><button type="button" class="pac-x" aria-label="Cerrar">✕</button></div>' +
      (p.ttpAviso || '') +
      '<div class="pac-cuerpo"><h4>1 · Identificación</h4><div class="grid g2">' + sel('tipo_doc', 'Tipo de documento ' + R, DOCS) + inp('documento', 'Número ' + R, (nuevo ? '' : 'disabled ') + 'inputmode="numeric"') +
        inp('nombre1', 'Primer nombre ' + R) + inp('nombre2', 'Segundo nombre') + inp('apellido1', 'Primer apellido ' + R) + inp('apellido2', 'Segundo apellido') +
        '<div><label for="pa_fecha_nac">Fecha de nacimiento ' + R + ' <span id="paEdad" class="pac-edad"></span></label><input type="date" id="pa_fecha_nac" data-k="fecha_nac" max="' + hoy() + '" value="' + esc(p.fecha_nac || '') + '"></div>' + sel('sexo', 'Sexo ' + R, [['M', 'Mujer'], ['H', 'Hombre'], ['I', 'Indeterminado o intersexual']]) +
        sel('estado_civil', 'Estado civil ' + R, CIVIL) + inp('ocupacion', 'Ocupación ' + R, 'placeholder="Ej.: ama de casa, agricultor, estudiante"') + sel('etnia', 'Pertenencia étnica ' + R + ' <small>(la pide el Ministerio)</small>', ETNIA) + sel('discapacidad', 'Discapacidad ' + R + ' <small>(la pide el Ministerio)</small>', DISCAP) + '</div>' + (p._mgr ? '<div class="aviso info" style="margin-top:8px">📋 Traje los datos que ya teníamos en Manager. <b>Confírmelos con el paciente</b> y complete lo que falta.</div>' : '') + (sug ? '<div class="aviso nar" style="margin-top:8px">Separé el nombre automáticamente. Revise que nombres y apellidos estén bien.</div>' : '') +
      '<h4>2 · Contacto</h4><div class="grid g2">' + '<div><label for="pa_celular">WhatsApp ' + R + '</label><input id="pa_celular" data-k="celular" inputmode="numeric" maxlength="14" value="' + esc(p.celular || '') + '"><button type="button" class="pac-mas" id="paMas">＋ Agregar otro contacto</button></div><div><label for="pa_correo">Correo ' + R + '</label><input id="pa_correo" data-k="correo" type="email" value="' + esc(p.correo || '') + '">' + chk('sin_correo', 'No tiene correo') + '</div>' + '<div class="pac-otro" id="paOtro"><div class="grid g2">' + inp('contacto2_tel', 'Otro teléfono', 'inputmode="numeric" maxlength="14"') + inp('contacto2_de', '¿De quién es?', 'placeholder="Ej.: del paciente, la hija, la casa"') + '</div><button type="button" class="pac-mas" id="paMenos">✕ Quitar este contacto</button></div>' + inp('direccion', 'Dirección o vereda ' + R) + inp('municipio', 'Municipio ' + R, 'list="paMun"') + sel('zona', 'Zona (la pide el RIPS)', [['02', 'Urbana (pueblo o ciudad)'], ['01', 'Rural (vereda, corregimiento o finca)']]) + sel('pais_origen', 'País de nacimiento', [['170', 'Colombia'], ['862', 'Venezuela'], ['218', 'Ecuador'], ['604', 'Perú'], ['840', 'Estados Unidos'], ['724', 'España']]) + '</div><datalist id="paMun">' + ['Anserma, Caldas', 'Risaralda, Caldas', 'San José, Caldas', 'Belalcázar, Caldas', 'Viterbo, Caldas', 'Riosucio, Caldas', 'Supía, Caldas', 'Neira, Caldas', 'Filadelfia, Caldas', 'Manizales, Caldas', 'Guática, Risaralda', 'Quinchía, Risaralda', 'Belén de Umbría, Risaralda', 'Mistrató, Risaralda', 'Apía, Risaralda', 'La Virginia, Risaralda', 'Pereira, Risaralda'].map(x => '<option>' + x + '</option>').join('') + '</datalist>' +
      '<h4>3 · Afiliación en salud</h4><div class="grid g2">' + sel('afiliacion', 'Tipo de afiliación ' + R, AFIL) + inp('eps', 'EPS o aseguradora ' + R, 'list="paEps"') + '</div><datalist id="paEps">' + ['Nueva EPS', 'Salud Total', 'Sura', 'Sanitas', 'Coosalud', 'SOS', 'FOMAG (magisterio)', 'Sanidad Policía', 'Sanidad Militar', 'Asmet Salud'].map(x => '<option>' + x + '</option>').join('') + '</datalist>' +
      '<h4>4 · Acompañante y responsable</h4>' + chk('sin_acompanante', 'Viene solo') + '<div class="grid g2" id="paAcomp">' + inp('acomp_nombre', 'Nombre del acompañante') + inp('acomp_tel', 'Teléfono del acompañante', 'inputmode="numeric"') + '</div><div class="grid g3" style="margin-top:10px">' + inp('resp_nombre', 'Responsable <span id="paMenor"></span>') + inp('resp_tel', 'Teléfono', 'inputmode="numeric"') + sel('resp_parentesco', 'Parentesco', PAREN) + '</div>' +
      '<h4>5 · Autorización</h4>' + chk('autoriza_datos', 'El paciente (o su responsable) autorizó el tratamiento de sus datos personales y de salud por AMI SALUD IPS ' + R) +
      '</div><div class="pac-pie"><div id="paFalta"></div><div class="pac-bot">' + (exigir ? '' : '<button type="button" class="btn sec" id="paBasico">Guardar solo lo básico</button>') + '<button type="button" class="btn" id="paTodo">Guardar ficha completa</button></div><div id="paMsg"></div></div></div>';
    document.body.appendChild(v);
    const q = s => v.querySelector(s), leer = () => { const o = {}; v.querySelectorAll('[data-k]').forEach(i => { const k = i.dataset.k; o[k] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); o.documento = /^(PA|CE|PT|SC|AS|MS|CN)$/.test(o.tipo_doc) ? o.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase() : num(o.documento); ['nombre1', 'nombre2', 'apellido1', 'apellido2', 'acomp_nombre', 'resp_nombre'].forEach(k => o[k] = may(o[k])); o.celular = cel10(o.celular); o.contacto2_tel = num(o.contacto2_tel); if (!o.contacto2_tel) o.contacto2_de = ''; o.correo = o.sin_correo ? '' : o.correo.toLowerCase(); if (o.sin_acompanante) { o.acomp_nombre = ''; o.acomp_tel = ''; } return o; };
    const pinta = () => { const o = leer(), f = faltan(o), e = edad(o.fecha_nac); q('#paEdad').textContent = e !== null && e >= 0 && e <= 120 ? '· ' + e + ' años' : ''; q('#paMenor').innerHTML = e !== null && e < 18 && e >= 0 ? R + ' (es menor de edad)' : '(si aplica)';
      q('#pa_correo').disabled = o.sin_correo; q('#paAcomp').style.display = o.sin_acompanante ? 'none' : ''; q('#pa_eps').disabled = o.afiliacion === 'SIN_AFILIACION';
      q('#paFalta').innerHTML = f.length ? '<span class="pac-f">Faltan ' + f.length + ': ' + esc(f.slice(0, 4).join(', ')) + (f.length > 4 ? '…' : '') + '</span>' : '<span class="pac-ok">✔ Ficha completa</span>'; q('#paTodo').disabled = !!f.length; };
    const otro = on => { q('#paOtro').style.display = on ? '' : 'none'; q('#paMas').style.display = on ? 'none' : ''; }; otro(!!p.contacto2_tel);
    q('#paMas').onclick = () => { otro(true); q('#pa_contacto2_tel').focus(); }; q('#paMenos').onclick = () => { q('#pa_contacto2_tel').value = ''; q('#pa_contacto2_de').value = ''; otro(false); pinta(); };
    v.addEventListener('input', pinta); v.addEventListener('change', pinta); pinta();
    const cerrar = () => { document.removeEventListener('keydown', esq); v.remove(); }, esq = e => { if (e.key === 'Escape') cerrar(); }; document.addEventListener('keydown', esq); q('.pac-x').onclick = cerrar;
    const mal = t => q('#paMsg').innerHTML = '<div class="aviso mal">' + esc(t) + '</div>';
    const guardar = async completo => {
      const o = leer(); if (o.documento.length < 4) return mal('Escriba el número de documento.'); if (!o.nombre1 || !o.apellido1) return mal('Escriba al menos el primer nombre y el primer apellido.'); if (!/^3\d{9}$/.test(o.celular)) return mal('El WhatsApp es obligatorio: 10 números y empieza por 3.'); if (o.contacto2_tel && !/^\d{7,12}$/.test(o.contacto2_tel)) return mal('Revise el otro teléfono: debe tener entre 7 y 12 números.'); if (!completo && o.correo && !correoOk(o.correo)) return mal('Revise el correo o marque «No tiene correo».');
      const bs = v.querySelectorAll('.pac-bot button'); bs.forEach(b => b.disabled = true);
      try {
        if (nuevo) { const ya = await traer(o.documento); if (ya) { bs.forEach(b => b.disabled = false); pinta(); return mal('Ya existe una ficha con ese documento: ' + ya.nombre + '. Cierre y búsquelo por la cédula.'); } }
        const fila = Object.assign({}, o, { nombre: nombreDe(o), ficha_completa: !faltan(o).length, actualizado_por: YO.nombre }); Object.keys(fila).forEach(k => { if (fila[k] === '') fila[k] = null; });
        if (o.autoriza_datos && !p.autoriza_datos) { fila.autoriza_en = new Date().toISOString(); fila.autoriza_registro = YO.nombre; }
        const r = nuevo ? await sb.from('pacientes').insert(fila).select().single() : await sb.from('pacientes').update(fila).eq('documento', p.documento).select().single(); if (r.error) throw r.error;
        cerrar(); toast('✔ ' + fila.nombre + (fila.ficha_completa ? ' · ficha completa' : ' · guardado, falta completar')); alGuardar && alGuardar(r.data || fila);
      } catch (e) { bs.forEach(b => b.disabled = false); pinta(); mal('No se guardó: ' + (e.message || e)); } };
    if (q('#paBasico')) q('#paBasico').onclick = () => guardar(false); q('#paTodo').onclick = () => guardar(true);
    q(p.nombre1 ? '#pa_fecha_nac' : '#pa_nombre1').focus();
  }

  /* Aviso debajo de la cédula, al agendar */
  let tk = 0;
  window.pacRevisar = async function (doc, box, poner) {
    const t = ++tk; if (!box) return; box.innerHTML = ''; if (String(doc).length < 5) return;
    await new Promise(r => setTimeout(r, 350)); if (t !== tk) return;
    let p, tt, mg; try { [p, mg, tt] = await Promise.all([traer(doc), deManager(doc), sb.from('ttp').select('nombre,telefono,direccion').eq('documento', doc).maybeSingle().then(r => r.data)]); } catch (e) { box.innerHTML = '<div class="aviso mal">No pude consultar la base de pacientes. Revise el internet.</div>'; return; }
    if (t !== tk) return; const f = p ? faltan(p) : null, ttB = tt ? { nombre: tt.nombre, celular: cel10(tt.telefono), direccion: tt.direccion } : null;
    box.dataset.doc = doc; box.dataset.ok = p && (!f.length || box.dataset.rev === doc) ? '1' : '';
    const abrir = () => ficha(doc, mezclar(mezclar(p, mg), ttB), d => { box.dataset.rev = doc; poner && poner(d); window.pacRevisar(doc, box, poner); });
    box.innerHTML = !p ? '<div class="aviso nar pac-av"><span>' + (mg || tt ? '📋 <b>' + esc((mg || tt).nombre || '') + '</b> ya es paciente' + (tt ? ' y usuario TTP' : '') + ', pero falta actualizar su ficha.' : '🆕 <b>Paciente nuevo</b>: no está en la base de pacientes.') + '</span><button type="button" class="btn peq">' + (mg || tt ? '📝 Actualizar datos' : '➕ Paciente nuevo') + '</button></div>'
      : f.length ? '<div class="aviso nar pac-av"><span>🧑‍⚕️ <b>' + esc(p.nombre) + '</b> · a la ficha le faltan ' + f.length + ' datos.</span><button type="button" class="btn peq">Completar</button></div>' : '<div class="aviso ok">✔ <b>' + esc(p.nombre) + '</b> · ficha completa' + (edad(p.fecha_nac) !== null ? ' · ' + edad(p.fecha_nac) + ' años' : '') + '</div>';
    const b = box.querySelector('button'); if (b) b.onclick = abrir;
    /* Ya es paciente y le faltan datos: se abre la ficha de una vez para actualizarla antes de agendar */
    if ((p ? f.length : mg || tt) && box.dataset.rev !== doc && box.dataset.auto !== doc && !document.getElementById('pacVel')) { box.dataset.auto = doc; poner && poner(mezclar(mezclar(p, mg), ttB)); abrir(); }
  };
  /* Antes de «Llegó» o «Atender y cobrar»: si falta algo, abre la ficha y sigue al completarla */
  window.pacExigir = async function (c, seguir) {
    let p; const doc = String(c.documento || '').trim(); if (!doc) { toast('La cita no tiene documento. Corríjala primero.'); return; }
    try { p = await traer(doc); } catch (e) { toast('No pude consultar la ficha. Siga con la atención y complétela después.', 6000); return seguir(); } /* sin conexión no se frena la atención */
    if (p && !faltan(p).length) return seguir();
    ficha(doc, mezclar(mezclar(p, await deManager(doc)), { nombre: c.paciente, celular: c.celular }), () => seguir(), true);
  };
  window.pacFicha = ficha; window.pacFaltan = faltan;
  const css = document.createElement('style'); css.textContent = '.pac-vel{position:fixed;inset:0;background:#0b2a2499;z-index:60;display:grid;place-items:center;padding:14px}.pac-caja{background:#fff;border-radius:18px;width:min(820px,100%);max-height:calc(100dvh - 28px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px #0005}.pac-cab{background:linear-gradient(90deg,var(--v),var(--v2));color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.pac-cab b{font-size:20px;display:block}.pac-cab small{font-size:13px}.pac-x{background:#ffffff26;color:#fff;border:0;border-radius:10px;width:38px;height:38px;font-size:17px;cursor:pointer}.pac-cuerpo{padding:6px 18px 16px;overflow:auto}.pac-cuerpo h4{margin:16px 0 8px;color:var(--v);font-size:15px;border-bottom:1px solid var(--b);padding-bottom:5px}.pac-chk{display:flex!important;gap:8px;align-items:flex-start;text-transform:none!important;font-weight:500!important;font-size:14px!important;color:var(--t)!important;margin:7px 0}.pac-chk input{width:18px!important;height:18px;flex:none;margin:0}.pac-mas{background:none;border:0;color:var(--v);font:inherit;font-weight:700;font-size:14px;padding:8px 0;cursor:pointer}.pac-otro{grid-column:1/-1;background:#f3f9f7;border-radius:12px;padding:12px 12px 4px}.pac-r{color:#c0392b;font-style:normal}.pac-edad{color:var(--v2);font-weight:800;text-transform:none}.pac-pie{border-top:1px solid var(--b);padding:12px 18px;background:#f7fbfa}.pac-bot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:8px}.pac-f{color:#8a5200;font-size:13.5px;font-weight:600}.pac-ok{color:#0f8a63;font-weight:800}.pac-av{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}'; document.head.appendChild(css);
})();
