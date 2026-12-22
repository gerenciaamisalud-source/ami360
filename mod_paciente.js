/* AMI SALUD 360 Nube · FICHA DEL PACIENTE (15 dic 2026 · v288 22 dic 2026: datos obligatorios para la historia clínica electrónica)
   v288: listas sin opción vacía, municipio con código DIVIPOLA (todo el país), validación de nombres, documento, fecha y edad según el documento.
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
  /* v288 · que no entre basura: nombres solo letras (tildes, ñ, espacio y guion), textos con contenido real */
  const LET = 'A-ZÁÉÍÓÚÜÑ', reNom = new RegExp('^[' + LET + ']+([ -][' + LET + ']+)*$');
  const nomOk = s => { s = may(s); const t = s.replace(/[ -]/g, ''); return reNom.test(s) && t.length >= 2 && !/^(.)\1+$/.test(t) && !/(.)\1\1/.test(t); };
  const real = (s, n) => { const t = String(s || '').replace(/[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, ''); return t.length >= (n || 3) && !/^(.)\1+$/i.test(t) && !/^(na|nn|sd|sindato|nosabe|xx+|no|ninguno|ninguna)$/i.test(t) && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(t); };
  const telOk = (t, n) => { t = num(t); return t.length >= (n || 7) && t.length <= 12 && !/^(\d)\1+$/.test(t); };
  const ALFA = /^(PA|PT|SC|AS|MS)$/; /* pasaporte, permiso por protección temporal, salvoconducto y sin identificación: letras y números */
  function docMal(td, d) { d = String(d || ''); if (!d) return 'Escriba el número de documento'; if (ALFA.test(td)) return /^[A-Z0-9]{4,20}$/.test(d) && /\d/.test(d) ? '' : 'Solo letras y números, sin espacios ni puntos (4 a 20)';
    if (!/^\d+$/.test(d)) return 'Solo números, sin puntos ni espacios'; if (/^(\d)\1+$/.test(d)) return 'Ese número no es válido'; if (/^0/.test(d) && /^(CC|TI|RC)$/.test(td)) return 'No empieza por cero';
    const L = { CC: [4, 10], TI: [6, 11], RC: [6, 11], CE: [3, 10], CN: [6, 12] }[td] || [4, 12]; return d.length < L[0] || d.length > L[1] ? 'Debe tener entre ' + L[0] + ' y ' + L[1] + ' números' : ''; }
  function edadDoc(td, e) { if (e === null || e < 0) return ''; const a = e + (e === 1 ? ' año' : ' años');
    if (td === 'CC' && e < 18) return 'Con cédula de ciudadanía debe ser mayor de edad y tiene ' + a + ': revise la fecha o el tipo de documento';
    if (td === 'TI' && (e < 7 || e > 18)) return 'La tarjeta de identidad es de 7 a 17 años y tiene ' + a + ': revise la fecha o el tipo de documento';
    if (td === 'RC' && e >= 7) return 'El registro civil es para menores de 7 años y tiene ' + a + ': revise la fecha o el tipo de documento';
    if (td === 'CN' && e > 1) return 'El certificado de nacido vivo es para recién nacidos y tiene ' + a;
    if (td === 'AS' && e < 18) return '«Adulto sin identificación» no corresponde a ' + a; if (td === 'MS' && e >= 18) return '«Menor sin identificación» no corresponde a ' + a; return ''; }
  /* v288 · municipios con código DIVIPOLA (DANE). Caldas y Risaralda van aquí; el resto del país se carga de divipola.json */
  const nor = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const tit = s => String(s || '').toLowerCase().replace(/(^|[\s(-])([a-záéíóúüñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y|El|En)(?= )/g, m => m.toLowerCase());
  const etq = x => x[0] === '11001' ? 'Bogotá D.C.' : tit(x[1]) + ', ' + (x[0].slice(0, 2) === '88' ? 'San Andrés' : tit(x[2]));
  let MUN = [], MUNK = {};
  const ponMun = L => { MUN = L.map(x => [x[0], etq(x)]); MUNK = {}; MUN.forEach(m => { MUNK[nor(m[1])] = m; MUNK[m[0]] = m; }); };
  ponMun([["17001","MANIZALES","CALDAS"],["17013","AGUADAS","CALDAS"],["17042","ANSERMA","CALDAS"],["17050","ARANZAZU","CALDAS"],["17088","BELALCÁZAR","CALDAS"],["17174","CHINCHINÁ","CALDAS"],["17272","FILADELFIA","CALDAS"],["17380","LA DORADA","CALDAS"],["17388","LA MERCED","CALDAS"],["17433","MANZANARES","CALDAS"],["17442","MARMATO","CALDAS"],["17444","MARQUETALIA","CALDAS"],["17446","MARULANDA","CALDAS"],["17486","NEIRA","CALDAS"],["17495","NORCASIA","CALDAS"],["17513","PÁCORA","CALDAS"],["17524","PALESTINA","CALDAS"],["17541","PENSILVANIA","CALDAS"],["17614","RIOSUCIO","CALDAS"],["17616","RISARALDA","CALDAS"],["17653","SALAMINA","CALDAS"],["17662","SAMANÁ","CALDAS"],["17665","SAN JOSÉ","CALDAS"],["17777","SUPÍA","CALDAS"],["17867","VICTORIA","CALDAS"],["17873","VILLAMARÍA","CALDAS"],["17877","VITERBO","CALDAS"],["66001","PEREIRA","RISARALDA"],["66045","APÍA","RISARALDA"],["66075","BALBOA","RISARALDA"],["66088","BELÉN DE UMBRÍA","RISARALDA"],["66170","DOSQUEBRADAS","RISARALDA"],["66318","GUÁTICA","RISARALDA"],["66383","LA CELIA","RISARALDA"],["66400","LA VIRGINIA","RISARALDA"],["66440","MARSELLA","RISARALDA"],["66456","MISTRATÓ","RISARALDA"],["66572","PUEBLO RICO","RISARALDA"],["66594","QUINCHÍA","RISARALDA"],["66682","SANTA ROSA DE CABAL","RISARALDA"],["66687","SANTUARIO","RISARALDA"]]);
  let munCargando = null; const munTodo = () => munCargando || (munCargando = fetch('divipola.json?v=288').then(r => r.ok ? r.json() : Promise.reject()).then(L => { if (Array.isArray(L) && L.length > 1000) ponMun(L); return MUN; }).catch(() => { munCargando = null; return MUN; }));
  /* Busca el municipio por código, por «Municipio, Departamento» o solo por el nombre (si hay varios con ese nombre, prefiere Caldas y luego Risaralda) */
  function munDe(t) { const k = nor(t); if (!k) return null; if (MUNK[k]) return MUNK[k]; const n = nor(String(t).split(',')[0]), C = MUN.filter(m => nor(m[1].split(',')[0]) === n); return C.length === 1 ? C[0] : C.find(m => m[0].slice(0, 2) === '17') || C.find(m => m[0].slice(0, 2) === '66') || null; }
  const munCod = p => { const c = String((p || {}).municipio_cod || ''); if (/^\d{5}$/.test(c)) return c; const m = munDe((p || {}).municipio); return m ? m[0] : ''; };

  /* Lo que falta para que la ficha esté completa: [campo, qué falta, mensaje en el campo]. v288: incluye lo que pide la historia clínica electrónica */
  function fallas(p, conDoc) {
    const f = [], q = (ok, k, t, m) => { if (!ok) f.push([k, t, m || '']); }; p = p || {}; const e = edad(p.fecha_nac), td = p.tipo_doc || '';
    q(DOCS.some(x => x[0] === td), 'tipo_doc', 'tipo de documento', 'Escoja el tipo de documento');
    if (conDoc) { const dm = docMal(td, p.documento); q(!dm, 'documento', 'número de documento', dm); }
    q(nomOk(p.nombre1), 'nombre1', 'primer nombre', p.nombre1 ? 'Solo letras (con tildes o ñ), mínimo 2. Sin puntos, números ni símbolos' : 'Escriba el primer nombre');
    q(!p.nombre2 || nomOk(p.nombre2), 'nombre2', 'segundo nombre (revíselo)', 'Solo letras. Si no tiene, déjelo vacío (sin puntos)');
    q(nomOk(p.apellido1), 'apellido1', 'primer apellido', p.apellido1 ? 'Solo letras (con tildes o ñ), mínimo 2. Sin puntos, números ni símbolos' : 'Escriba el primer apellido');
    q(!p.apellido2 || nomOk(p.apellido2), 'apellido2', 'segundo apellido (revíselo)', 'Solo letras. Si no tiene, déjelo vacío (sin puntos)');
    const fOk = /^\d{4}-\d{2}-\d{2}$/.test(p.fecha_nac || '') && p.fecha_nac >= '1900-01-01' && p.fecha_nac <= hoy() && e !== null && e <= 120;
    q(fOk, 'fecha_nac', 'fecha de nacimiento', !p.fecha_nac ? 'Escriba la fecha de nacimiento' : p.fecha_nac > hoy() ? 'La fecha no puede ser futura' : 'Fecha no válida (edad máxima 120 años)');
    if (fOk && td) { const m = edadDoc(td, e); q(!m, 'tipo_doc', 'tipo de documento o fecha (no cuadran con la edad)', m); }
    q(/^[HMI]$/.test(p.sexo || ''), 'sexo', 'sexo', 'Escoja el sexo'); q(CIVIL.some(x => x[0] === p.estado_civil), 'estado_civil', 'estado civil', 'Escoja el estado civil');
    q(real(p.ocupacion, 3), 'ocupacion', 'ocupación', 'Escriba la ocupación con palabras (ej.: ama de casa, agricultor, estudiante)');
    q(ETNIA.some(x => x[0] === p.etnia), 'etnia', 'pertenencia étnica', 'Escoja la pertenencia étnica'); q(DISCAP.some(x => x[0] === p.discapacidad), 'discapacidad', 'discapacidad', 'Escoja una opción (si no tiene, «Sin discapacidad»)');
    q(/^3\d{9}$/.test(cel10(p.celular)) && !/^3(\d)\1{8}$/.test(cel10(p.celular)), 'celular', 'WhatsApp', '10 números y empieza por 3');
    q(!p.contacto2_tel || telOk(p.contacto2_tel), 'contacto2_tel', 'otro teléfono (revise el número)', 'Entre 7 y 12 números, o quite este contacto'); q(p.sin_correo || correoOk(p.correo), 'correo', 'correo (o marque «No tiene»)', 'Escriba un correo válido o marque «No tiene correo»');
    q(real(p.direccion, 3), 'direccion', 'dirección', 'Escriba la dirección o la vereda (no se aceptan puntos o rayas solas)');
    q(!!munCod(p), 'municipio', 'municipio de residencia', 'Escriba y escoja el municipio de la lista');
    q(/^0[12]$/.test(p.zona || ''), 'zona', 'zona (urbana o rural)', 'Escoja si vive en zona urbana o rural');
    q(AFIL.some(x => x[0] === p.afiliacion), 'afiliacion', 'tipo de afiliación', 'Escoja el tipo de afiliación'); q(p.afiliacion === 'SIN_AFILIACION' || real(p.eps, 3), 'eps', 'EPS o aseguradora', 'Escriba o escoja la EPS');
    q(p.sin_acompanante || (real(p.acomp_nombre, 3) && telOk(p.acomp_tel)), 'acomp_nombre', 'acompañante (o marque «Viene solo»)', 'Nombre y teléfono del acompañante, o marque «Viene solo»');
    const menor = e !== null && e >= 0 && e < 18;
    if (menor) q(real(p.resp_nombre, 3) && telOk(p.resp_tel) && p.resp_parentesco, 'resp_nombre', 'responsable del menor', 'Es menor de edad: nombre, teléfono y parentesco del responsable');
    else if (p.resp_nombre) q(telOk(p.resp_tel) && p.resp_parentesco, 'resp_nombre', 'teléfono y parentesco del responsable', 'Complete teléfono y parentesco del responsable');
    q(p.autoriza_datos, 'autoriza_datos', 'autorización de tratamiento de datos', 'Marque la autorización (es obligatoria)');
    return f;
  }
  const faltan = (p, conDoc) => [...new Set(fallas(p, conDoc).map(x => x[1]))];
  /* Lo que ya está en Manager llena los espacios vacíos de la ficha; quien atiende lo revisa y completa */
  async function deManager(doc) { try { const { data } = await sb.rpc('pac_manager', { p_doc: doc }); return data || null; } catch (e) { return null; } }
  const mezclar = (a, b) => { const o = Object.assign({}, a || {}); if (b) Object.keys(b).forEach(k => { if ((o[k] === undefined || o[k] === null || o[k] === '') && !(k === 'correo' && o.sin_correo)) { o[k] = b[k]; o._mgr = true; } }); return o; };
  async function traer(doc) { const { data, error } = await sb.from('pacientes').select('*').eq('documento', doc).maybeSingle(); if (error) throw error; return data; }

  function ficha(doc, ini, alGuardar, exigir) {
    const p = Object.assign({ documento: doc, tipo_doc: 'CC' }, ini || {}), nuevo = !p.id; munTodo().then(() => { const dl = document.getElementById('paMun'); if (dl && MUN.length > dl.options.length) dl.innerHTML = MUN.map(m => '<option value="' + esc(m[1]) + '">' + m[0] + '</option>').join(''); });
    if (!p.municipio_cod && p.municipio) { const m = munDe(p.municipio); if (m) p.municipio = m[1]; } if (!p.pais_origen) p.pais_origen = '170';
    const partes = may(p.nombre).split(' ').filter(Boolean);
    const sug = !p.nombre1 && partes.length ? (partes.length >= 4 ? [partes[0], partes.slice(1, -2).join(' '), partes.at(-2), partes.at(-1)] : partes.length === 3 ? [partes[0], '', partes[1], partes[2]] : [partes[0], '', partes[1] || '', '']) : null;
    if (sug) [p.nombre1, p.nombre2, p.apellido1, p.apellido2] = sug;
    const v = document.createElement('div'); v.id = 'pacVel'; v.className = 'pac-vel';
    const op = (L, s) => '<option value="" disabled hidden' + (L.some(x => x[0] === String(s || '')) ? '' : ' selected') + '>Escoja…</option>' + L.map(x => '<option value="' + esc(x[0]) + '"' + (String(s || '') === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('');
    const er = k => '<small class="pac-err" data-e="' + k + '"></small>';
    const inp = (k, t, o, x) => '<div><label for="pa_' + k + '">' + t + '</label><input id="pa_' + k + '" data-k="' + k + '" value="' + esc(p[k] || '') + '" ' + (o || '') + '>' + (x || '') + er(k) + '</div>';
    const sel = (k, t, L) => '<div><label for="pa_' + k + '">' + t + '</label><select id="pa_' + k + '" data-k="' + k + '">' + op(L, p[k]) + '</select>' + er(k) + '</div>';
    const chk = (k, t) => '<label class="pac-chk"><input type="checkbox" data-k="' + k + '"' + (p[k] ? ' checked' : '') + '> ' + t + '</label>';
    const R = '<i class="pac-r">*</i>';
    v.innerHTML = '<div class="pac-caja" role="dialog" aria-modal="true" aria-label="Ficha del paciente"><div class="pac-cab"><div><b>' + (nuevo ? '➕ Paciente nuevo' : '🧑‍⚕️ Completar ficha') + '</b><small>' + (exigir ? 'El paciente ya llegó: complete la ficha para poder atenderlo' : !nuevo ? 'Primero actualice los datos del paciente; después lo agenda' : 'Para una cita por teléfono basta documento, nombre y celular') + '</small></div><button type="button" class="pac-x" aria-label="Cerrar">✕</button></div>' +
      (p.ttpAviso || '') +
      '<div class="pac-cuerpo"><h4>1 · Identificación</h4><div class="grid g2">' + sel('tipo_doc', 'Tipo de documento ' + R, DOCS) + inp('documento', 'Número ' + R, (nuevo ? '' : 'disabled ') + 'inputmode="numeric"') +
        inp('nombre1', 'Primer nombre ' + R) + inp('nombre2', 'Segundo nombre') + inp('apellido1', 'Primer apellido ' + R) + inp('apellido2', 'Segundo apellido') +
        '<div><label for="pa_fecha_nac">Fecha de nacimiento ' + R + ' <span id="paEdad" class="pac-edad"></span></label><input type="date" id="pa_fecha_nac" data-k="fecha_nac" min="1900-01-01" max="' + hoy() + '" value="' + esc(p.fecha_nac || '') + '">' + er('fecha_nac') + '</div>' + sel('sexo', 'Sexo ' + R, [['M', 'Mujer'], ['H', 'Hombre'], ['I', 'Indeterminado o intersexual']]) +
        sel('estado_civil', 'Estado civil ' + R, CIVIL) + inp('ocupacion', 'Ocupación ' + R, 'placeholder="Ej.: ama de casa, agricultor, estudiante"') + sel('etnia', 'Pertenencia étnica ' + R + ' <small>(la pide el Ministerio)</small>', ETNIA) + sel('discapacidad', 'Discapacidad ' + R + ' <small>(la pide el Ministerio)</small>', DISCAP) + '</div>' + (p._mgr ? '<div class="aviso info" style="margin-top:8px">📋 Traje los datos que ya teníamos en Manager. <b>Confírmelos con el paciente</b> y complete lo que falta.</div>' : '') + (sug ? '<div class="aviso nar" style="margin-top:8px">Separé el nombre automáticamente. Revise que nombres y apellidos estén bien.</div>' : '') +
      '<h4>2 · Contacto</h4><div class="grid g2">' + '<div><label for="pa_celular">WhatsApp ' + R + '</label><input id="pa_celular" data-k="celular" inputmode="numeric" maxlength="14" value="' + esc(p.celular || '') + '">' + er('celular') + '<button type="button" class="pac-mas" id="paMas">＋ Agregar otro contacto</button></div><div><label for="pa_correo">Correo ' + R + '</label><input id="pa_correo" data-k="correo" type="email" value="' + esc(p.correo || '') + '">' + chk('sin_correo', 'No tiene correo') + er('correo') + '</div>' + '<div class="pac-otro" id="paOtro"><div class="grid g2">' + inp('contacto2_tel', 'Otro teléfono', 'inputmode="numeric" maxlength="14"') + inp('contacto2_de', '¿De quién es?', 'placeholder="Ej.: del paciente, la hija, la casa"') + '</div><button type="button" class="pac-mas" id="paMenos">✕ Quitar este contacto</button></div>' + inp('direccion', 'Dirección o vereda ' + R) + inp('municipio', 'Municipio de residencia ' + R + ' <span id="paMunCod" class="pac-edad"></span>', 'list="paMun" autocomplete="off" placeholder="Escriba y escoja de la lista (ej.: Anserma)"', '<button type="button" class="pac-mas" id="paAns">📍 Es de Anserma, Caldas</button>') + sel('zona', 'Zona ' + R + ' <small>(la pide el Ministerio)</small>', [['02', 'Urbana (pueblo o ciudad)'], ['01', 'Rural (vereda, corregimiento o finca)']]) + sel('pais_origen', 'País de nacimiento', [['170', 'Colombia'], ['862', 'Venezuela'], ['218', 'Ecuador'], ['604', 'Perú'], ['840', 'Estados Unidos'], ['724', 'España']]) + '</div><datalist id="paMun">' + MUN.map(m => '<option value="' + esc(m[1]) + '">' + m[0] + '</option>').join('') + '</datalist>' +
      '<h4>3 · Afiliación en salud</h4><div class="grid g2">' + sel('afiliacion', 'Tipo de afiliación ' + R, AFIL) + inp('eps', 'EPS o aseguradora ' + R, 'list="paEps"') + '</div><datalist id="paEps">' + ['Nueva EPS', 'Salud Total', 'Sura', 'Sanitas', 'Coosalud', 'SOS', 'FOMAG (magisterio)', 'Sanidad Policía', 'Sanidad Militar', 'Asmet Salud'].map(x => '<option>' + x + '</option>').join('') + '</datalist>' +
      '<h4>4 · Acompañante y responsable</h4>' + chk('sin_acompanante', 'Viene solo') + '<div class="grid g2" id="paAcomp">' + inp('acomp_nombre', 'Nombre del acompañante') + inp('acomp_tel', 'Teléfono del acompañante', 'inputmode="numeric"') + '</div><div class="grid g3" style="margin-top:10px">' + inp('resp_nombre', 'Responsable <span id="paMenor"></span>') + inp('resp_tel', 'Teléfono', 'inputmode="numeric"') + sel('resp_parentesco', 'Parentesco', PAREN) + '</div>' +
      '<h4>5 · Autorización</h4>' + chk('autoriza_datos', 'El paciente (o su responsable) autorizó el tratamiento de sus datos personales y de salud por AMI SALUD IPS ' + R) + er('autoriza_datos') +
      '</div><div class="pac-pie"><div id="paFalta"></div><div class="pac-bot">' + (exigir ? '' : '<button type="button" class="btn sec" id="paBasico">Guardar solo lo básico</button>') + '<button type="button" class="btn" id="paTodo">Guardar ficha completa</button></div><div id="paMsg"></div></div></div>';
    document.body.appendChild(v);
    const q = s => v.querySelector(s), leer = () => { const o = {}; v.querySelectorAll('[data-k]').forEach(i => { const k = i.dataset.k; o[k] = i.type === 'checkbox' ? i.checked : i.value.trim(); }); o.documento = nuevo ? (ALFA.test(o.tipo_doc) ? o.documento.replace(/\s/g, '').toUpperCase() : o.documento.replace(/\s/g, '')) : p.documento; { const m = munDe(o.municipio); o.municipio_cod = m ? m[0] : ''; if (m) o.municipio = m[1]; } ['nombre1', 'nombre2', 'apellido1', 'apellido2', 'acomp_nombre', 'resp_nombre'].forEach(k => o[k] = may(o[k])); o.celular = cel10(o.celular); o.contacto2_tel = num(o.contacto2_tel); if (!o.contacto2_tel) o.contacto2_de = ''; o.correo = o.sin_correo ? '' : o.correo.toLowerCase(); if (o.sin_acompanante) { o.acomp_nombre = ''; o.acomp_tel = ''; } return o; };
    const toc = new Set(); let intento = !nuevo;
    const pinta = () => { const o = leer(), F = fallas(o, nuevo), f = [...new Set(F.map(x => x[1]))], e = edad(o.fecha_nac), M = {}; F.forEach(x => { if (!M[x[0]]) M[x[0]] = x[2]; });
      v.querySelectorAll('[data-e]').forEach(s => { const k = s.dataset.e, ver = M[k] && (intento || toc.has(k)); s.textContent = ver ? '⚠ ' + M[k] : ''; const i = v.querySelector('[data-k="' + k + '"]'); if (i && i.type !== 'checkbox') i.classList.toggle('pac-mal', !!ver); });
      const mc = munDe(o.municipio); q('#paMunCod').textContent = mc ? '· DIVIPOLA ' + mc[0] : ''; q('#paAns').style.display = mc ? 'none' : ''; q('#paEdad').textContent = e !== null && e >= 0 && e <= 120 ? '· ' + e + ' años' : ''; q('#paMenor').innerHTML = e !== null && e < 18 && e >= 0 ? R + ' (es menor de edad)' : '(si aplica)';
      q('#pa_correo').disabled = o.sin_correo; q('#paAcomp').style.display = o.sin_acompanante ? 'none' : ''; q('#pa_eps').disabled = o.afiliacion === 'SIN_AFILIACION';
      q('#paFalta').innerHTML = f.length ? '<span class="pac-f">Faltan ' + f.length + ': ' + esc(f.slice(0, 4).join(', ')) + (f.length > 4 ? '…' : '') + '</span>' : '<span class="pac-ok">✔ Ficha completa</span>'; q('#paTodo').classList.toggle('sec', !!f.length); return F; };
    const otro = on => { q('#paOtro').style.display = on ? '' : 'none'; q('#paMas').style.display = on ? 'none' : ''; }; otro(!!p.contacto2_tel);
    q('#paMas').onclick = () => { otro(true); q('#pa_contacto2_tel').focus(); }; q('#paMenos').onclick = () => { q('#pa_contacto2_tel').value = ''; q('#pa_contacto2_de').value = ''; otro(false); pinta(); };
    v.addEventListener('input', pinta); v.addEventListener('change', pinta); v.addEventListener('focusout', ev => { const k = ev.target && ev.target.dataset && ev.target.dataset.k; if (k) { toc.add(k); if (k === 'acomp_tel') toc.add('acomp_nombre'); if (/^resp_/.test(k)) toc.add('resp_nombre'); if (k === 'sin_correo') toc.add('correo'); pinta(); } }); pinta();
    q('#paAns').onclick = () => { const i = q('#pa_municipio'); i.value = 'Anserma, Caldas'; toc.add('municipio'); pinta(); q('#pa_zona').focus(); };
    q('#pa_municipio').addEventListener('change', () => { const i = q('#pa_municipio'), m = munDe(i.value); if (m) i.value = m[1]; pinta(); });
    const cerrar = () => { document.removeEventListener('keydown', esq); v.remove(); }, esq = e => { if (e.key === 'Escape') cerrar(); }; document.addEventListener('keydown', esq); q('.pac-x').onclick = cerrar;
    const mal = t => q('#paMsg').innerHTML = '<div class="aviso mal">' + esc(t) + '</div>';
    const guardar = async completo => {
      const o = leer(), F = fallas(o, nuevo);
      if (completo && F.length) { intento = true; pinta(); const k = F[0][0], i = v.querySelector('[data-k="' + k + '"]') || v.querySelector('[data-e="' + k + '"]'); if (i) { i.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (i.focus) i.focus(); } return mal('Faltan ' + F.length + ' datos para la historia clínica electrónica: ' + [...new Set(F.map(x => x[1]))].join(', ') + '. Están marcados en rojo.'); }
      /* Lo básico (cita por teléfono): documento, nombres bien escritos y WhatsApp; lo que se escriba también debe estar bien */
      const B = F.filter(x => ['documento', 'nombre1', 'apellido1', 'celular'].includes(x[0]) || (['nombre2', 'apellido2', 'contacto2_tel'].includes(x[0])) || (x[0] === 'fecha_nac' && o.fecha_nac) || (x[0] === 'correo' && o.correo) || (x[0] === 'tipo_doc' && /no cuadran/.test(x[1])));
      if (!completo && B.length) { B.forEach(x => toc.add(x[0])); pinta(); return mal('Revise: ' + [...new Set(B.map(x => x[1]))].join(', ') + '.'); }
      const bs = v.querySelectorAll('.pac-bot button'); bs.forEach(b => b.disabled = true);
      try {
        if (nuevo) { const ya = await traer(o.documento); if (ya) { bs.forEach(b => b.disabled = false); pinta(); return mal('Ya existe una ficha con ese documento: ' + ya.nombre + '. Cierre y búsquelo por la cédula.'); } }
        const fila = Object.assign({}, o, { nombre: nombreDe(o), ficha_completa: !fallas(o, nuevo).length, actualizado_por: YO.nombre }); Object.keys(fila).forEach(k => { if (fila[k] === '') fila[k] = null; });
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
      : f.length ? '<div class="aviso nar pac-av"><span>🧑‍⚕️ <b>' + esc(p.nombre) + '</b> · faltan datos para la historia clínica electrónica: ' + esc(f.slice(0, 5).join(', ')) + (f.length > 5 ? '…' : '') + '</span><button type="button" class="btn peq">📝 Completar datos</button></div>' : '<div class="aviso ok">✔ <b>' + esc(p.nombre) + '</b> · ficha completa' + (edad(p.fecha_nac) !== null ? ' · ' + edad(p.fecha_nac) + ' años' : '') + '</div>';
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
  setTimeout(munTodo, 2500); window.pacFicha = ficha; window.pacFaltan = p => faltan(p); window.pacMunDe = munDe; window.pacMunCod = munCod;
  const css = document.createElement('style'); css.textContent = '.pac-vel{position:fixed;inset:0;background:#0b2a2499;z-index:60;display:grid;place-items:center;padding:14px}.pac-caja{background:#fff;border-radius:18px;width:min(820px,100%);max-height:calc(100dvh - 28px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px #0005}.pac-cab{background:linear-gradient(90deg,var(--v),var(--v2));color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.pac-cab b{font-size:20px;display:block}.pac-cab small{font-size:13px}.pac-x{background:#ffffff26;color:#fff;border:0;border-radius:10px;width:38px;height:38px;font-size:17px;cursor:pointer}.pac-cuerpo{padding:6px 18px 16px;overflow:auto}.pac-cuerpo h4{margin:16px 0 8px;color:var(--v);font-size:15px;border-bottom:1px solid var(--b);padding-bottom:5px}.pac-chk{display:flex!important;gap:8px;align-items:flex-start;text-transform:none!important;font-weight:500!important;font-size:14px!important;color:var(--t)!important;margin:7px 0}.pac-chk input{width:18px!important;height:18px;flex:none;margin:0}.pac-mas{background:none;border:0;color:var(--v);font:inherit;font-weight:700;font-size:14px;padding:8px 0;cursor:pointer}.pac-otro{grid-column:1/-1;background:#f3f9f7;border-radius:12px;padding:12px 12px 4px}.pac-r{color:#c0392b;font-style:normal}.pac-edad{color:var(--v2);font-weight:800;text-transform:none}.pac-pie{border-top:1px solid var(--b);padding:12px 18px;background:#f7fbfa}.pac-bot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:8px}.pac-f{color:#8a5200;font-size:13.5px;font-weight:600}.pac-ok{color:#0f8a63;font-weight:800}.pac-av{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.pac-err{display:block;color:#c0392b;font-size:12.5px;font-weight:600;min-height:0;margin-top:3px}.pac-err:empty{display:none}.pac-mal{border-color:#c0392b!important;background:#fff6f5!important}'; document.head.appendChild(css);
})();
