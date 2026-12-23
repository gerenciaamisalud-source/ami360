/* mod_perfil.js · Ficha personal del funcionario (foto + datos) · v48 · 12 dic 2026
   - En el primer ingreso cada funcionario debe llenar sus datos y su foto (selfie o subida).
   - La foto reemplaza las iniciales en «Mi espacio». Tocando la foto se editan los datos.
   - Gerencia ve las fichas de todo el personal y las descarga en Excel (CSV). */
(function(){
  const css = document.createElement('style');
  css.textContent = `
  .pf-fondo{position:fixed;inset:0;background:#05221ccc;backdrop-filter:blur(4px);z-index:9000;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px}
  .pf-caja{background:#fff;border-radius:22px;max-width:760px;width:100%;padding:22px;box-shadow:0 30px 80px #0007}
  .pf-caja h2{margin:0 0 4px;color:var(--v)}.pf-caja .pf-sub{color:var(--g);margin:0 0 14px}
  .pf-foto{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:#f3f9f7;border-radius:16px;padding:14px;margin-bottom:12px}
  .pf-foto .pf-img{width:110px;height:110px;border-radius:24px;background:#dfeee9 center/cover no-repeat;display:grid;place-items:center;font-size:40px;color:#0f6f5c;border:3px solid #fff;box-shadow:0 6px 18px #0002}
  .pf-g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.pf-g .pf-full{grid-column:1/-1}
  .pf-g label{display:block;font-size:12px;font-weight:800;color:var(--g);text-transform:uppercase;letter-spacing:.3px;margin:0 0 3px}
  .pf-g label i{color:#c0392b;font-style:normal}
  .pf-g input,.pf-g select{width:100%}
  .pf-sec{grid-column:1/-1;margin:8px 0 0;font-weight:900;color:var(--v);border-bottom:2px solid #e3f1ed;padding-bottom:4px}
  .pf-acc{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
  .mi-av.pf-con{background:center/cover no-repeat;color:transparent;cursor:pointer;border:3px solid #ffffff88;width:76px;height:76px;flex:0 0 76px;border-radius:22px}
  .mi-av.pf-sin{cursor:pointer;position:relative}.mi-av.pf-sin::after{content:'📷';position:absolute;right:-6px;bottom:-6px;font-size:18px;background:#fff;border-radius:50%;width:28px;height:28px;display:grid;place-items:center}
  .pf-lista{width:100%;border-collapse:collapse;font-size:13.5px}.pf-lista td,.pf-lista th{padding:6px;border-bottom:1px solid #eef3f1;text-align:left;vertical-align:middle}
  .pf-mini{width:38px;height:38px;border-radius:12px;background:#e3f1ed center/cover no-repeat;display:grid;place-items:center;font-weight:900;color:#0f6f5c;font-size:13px}
  @media(max-width:620px){.pf-g{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let PERFIL = null, FOTO_NUEVA = null, revisado = false;

  async function leer(){ const { data, error } = await sb.rpc('mi_perfil'); if (error) return null; return data && data.personal_id ? data : null; }

  function pintarAvatar(){
    const av = document.getElementById('miAv'); if (!av) return;
    av.classList.remove('pf-con', 'pf-sin');
    if (PERFIL && PERFIL.foto) { av.style.backgroundImage = 'url(' + PERFIL.foto + ')'; av.classList.add('pf-con'); av.title = 'Mis datos y mi foto'; }
    else { av.style.backgroundImage = ''; av.classList.add('pf-sin'); av.title = 'Ponga su foto'; }
    av.onclick = () => abrir(false);
  }

  function reducir(file){
    return new Promise((ok, mal) => {
      const r = new FileReader(); r.onerror = mal;
      r.onload = () => { const im = new Image(); im.onerror = mal; im.onload = () => {
        const L = 360, c = document.createElement('canvas'); c.width = L; c.height = L; const g = c.getContext('2d');
        const s = Math.min(im.width, im.height), x = (im.width - s) / 2, y = (im.height - s) / 2;
        g.drawImage(im, x, y, s, s, 0, 0, L, L); ok(c.toDataURL('image/jpeg', 0.82)); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }

  const MODAL = [['', 'Seleccione'], ['TERMINO_FIJO', 'Contrato a término fijo'], ['TERMINO_INDEFINIDO', 'Contrato a término indefinido'], ['PRESTACION_SERVICIOS', 'Contratista por evento (prestación de servicios)']];
  const MODAL_TXT = { TERMINO_FIJO: 'Término fijo', TERMINO_INDEFINIDO: 'Término indefinido', PRESTACION_SERVICIOS: 'Prestación de servicios' };
  let PLANILLA = null;
  const SANGRE = ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  const CIVIL = ['', 'Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Viudo(a)'];
  const ESTUD = ['', 'Bachiller', 'Técnico', 'Tecnólogo', 'Profesional', 'Especialización', 'Maestría'];
  const opt = (L, v) => L.map(o => '<option' + (o === (v || '') ? ' selected' : '') + ' value="' + E(o) + '">' + (o || 'Seleccione') + '</option>').join('');

  function abrir(obligatorio){
    if (document.getElementById('pfFondo')) return;
    const p = PERFIL || {}; FOTO_NUEVA = null;
    const nom = p.nombre_completo || (YO && YO.nombre) || '';
    const f = document.createElement('div'); f.id = 'pfFondo'; f.className = 'pf-fondo';
    f.innerHTML = '<div class="pf-caja">' +
      '<h2>' + (obligatorio ? '👋 Bienvenido(a): complete sus datos' : '🪪 Mis datos y mi foto') + '</h2>' +
      '<p class="pf-sub">' + (obligatorio ? 'Antes de empezar, registre su foto y sus datos personales. Los usa gerencia para talento humano, cumpleaños y emergencias. Solo usted y gerencia los ven.' : 'Mantenga sus datos al día. Solo usted y gerencia los ven. Todos los campos son obligatorios.') + '</p>' +
      '<div class="pf-foto"><div class="pf-img" id="pfImg"' + (p.foto ? ' style="background-image:url(' + p.foto + ')"' : '') + '>' + (p.foto ? '' : '👤') + '</div><div style="flex:1;min-width:220px"><b>Su foto <i style="color:#c0392b;font-style:normal">*</i></b><p class="muted" style="margin:4px 0 8px">Tómese una selfie con buena luz, de frente, o suba una foto suya.</p>' +
      '<label class="btn peq" style="display:inline-block;cursor:pointer;margin:0 6px 6px 0">📸 Tomarme una selfie<input type="file" accept="image/*" capture="user" id="pfCam" style="display:none"></label>' +
      '<label class="btn sec peq" style="display:inline-block;cursor:pointer;margin:0 0 6px">🖼️ Subir una foto<input type="file" accept="image/*" id="pfSub" style="display:none"></label></div></div>' +
      '<div class="pf-g">' +
      '<div class="pf-sec">Datos personales</div>' +
      '<div class="pf-full"><label>Nombre completo <i>*</i></label><input id="pf_nombre_completo" maxlength="120" value="' + E(nom) + '"></div>' +
      '<div><label>Cédula <i>*</i></label><input id="pf_cedula" inputmode="numeric" maxlength="20" value="' + E(p.cedula) + '"></div>' +
      '<div><label>Fecha de nacimiento <i>*</i></label><input id="pf_fecha_nac" type="date" value="' + E(p.fecha_nac) + '"></div>' +
      '<div><label>Celular <i>*</i></label><input id="pf_celular" inputmode="tel" maxlength="15" value="' + E(p.celular) + '"></div>' +
      '<div><label>Correo electrónico <i>*</i></label><input id="pf_correo_personal" type="email" maxlength="120" value="' + E(p.correo_personal || (YO && YO.correo) || '') + '"></div>' +
      '<div><label>Dirección <i>*</i></label><input id="pf_direccion" maxlength="160" value="' + E(p.direccion) + '"></div>' +
      '<div><label>Municipio <i>*</i></label><input id="pf_municipio" maxlength="60" value="' + E(p.municipio || 'Anserma') + '"></div>' +
      '<div><label>Estado civil <i>*</i></label><select id="pf_estado_civil">' + opt(CIVIL, p.estado_civil) + '</select></div>' +
      '<div><label>Número de hijos <i>*</i></label><input id="pf_hijos" type="number" min="0" max="20" value="' + E(p.hijos) + '"></div>' +
      '<div><label>Nivel de estudios <i>*</i></label><select id="pf_estudios">' + opt(ESTUD, p.estudios) + '</select></div>' +
      '<div class="pf-sec">Contrato con AMI SALUD</div>' +
      '<div><label>Cargo <i>*</i></label><input id="pf_cargo" maxlength="60" placeholder="Ej.: Auxiliar de enfermería, Médico general, Servicios generales" value="' + E(p.cargo) + '"></div>' +
      '<div><label>Modalidad de contrato <i>*</i></label><select id="pf_modalidad">' + MODAL.map(o => '<option value="' + o[0] + '"' + (o[0] === (p.modalidad || '') ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '<div id="pfPlan" class="pf-full' + (p.modalidad === 'PRESTACION_SERVICIOS' ? '' : ' oculto') + '" style="background:#fff7ec;border:1.5px dashed #f0b56b;border-radius:12px;padding:10px 12px"><b>📄 Planilla de seguridad social pagada <i style="color:#c0392b;font-style:normal">*</i></b><p class="muted" style="margin:4px 0 8px">Como contratista por prestación de servicios, suba la planilla (PILA) pagada del último mes, en PDF o foto. Queda guardada en Talento humano.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="pfPlanMes" style="max-width:200px"></select><label class="btn sec peq" style="display:inline-block;cursor:pointer;margin:0">📎 Escoger archivo<input type="file" id="pfPlanArc" accept="application/pdf,image/*" style="display:none"></label><span id="pfPlanNom" class="muted"></span></div></div>' +
      '<div class="pf-sec">Salud y seguridad social</div>' +
      '<div><label>Tipo de sangre (RH) <i>*</i></label><select id="pf_tipo_sangre">' + opt(SANGRE, p.tipo_sangre) + '</select></div>' +
      '<div><label>EPS <i>*</i></label><input id="pf_eps" maxlength="60" value="' + E(p.eps) + '"></div>' +
      '<div><label>Fondo de pensiones <i>*</i></label><input id="pf_afp" maxlength="60" value="' + E(p.afp) + '"></div>' +
      '<div class="pf-sec">En caso de emergencia avisar a</div>' +
      '<div><label>Nombre <i>*</i></label><input id="pf_emergencia_nombre" maxlength="100" value="' + E(p.emergencia_nombre) + '"></div>' +
      '<div><label>Teléfono <i>*</i></label><input id="pf_emergencia_tel" inputmode="tel" maxlength="15" value="' + E(p.emergencia_tel) + '"></div>' +
      '<div><label>Parentesco <i>*</i></label><input id="pf_emergencia_parentesco" maxlength="40" value="' + E(p.emergencia_parentesco) + '"></div>' +
      '<div class="pf-sec">Tallas para la dotación</div>' +
      '<div><label>Camisa / blusa <i>*</i></label><input id="pf_talla_camisa" maxlength="6" value="' + E(p.talla_camisa) + '"></div>' +
      '<div><label>Pantalón <i>*</i></label><input id="pf_talla_pantalon" maxlength="6" value="' + E(p.talla_pantalon) + '"></div>' +
      '<div><label>Zapatos <i>*</i></label><input id="pf_talla_zapato" maxlength="6" value="' + E(p.talla_zapato) + '"></div>' +
      '</div><div id="pfMsg" style="margin-top:8px"></div>' +
      '<div class="pf-acc">' + (obligatorio ? '<button class="btn sec" id="pfSalir">Cerrar sesión</button>' : '<button class="btn sec" id="pfCerrar">Cancelar</button>') + '<button class="btn" id="pfGuardar">Guardar mis datos</button></div></div>';
    document.body.appendChild(f);
    const tomar = async ev => { const fl = ev.target.files && ev.target.files[0]; if (!fl) return;
      try { FOTO_NUEVA = await reducir(fl); const im = document.getElementById('pfImg'); im.style.backgroundImage = 'url(' + FOTO_NUEVA + ')'; im.textContent = ''; } catch (e) { toast('No se pudo leer la foto. Intente con otra.'); } };
    document.getElementById('pfCam').onchange = tomar; document.getElementById('pfSub').onchange = tomar;
    PLANILLA = null;
    const hoy = new Date(Date.now() - 5 * 3600e3); const meses = [];
    for (let i = 1; i <= 3; i++) { const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - i, 1)); meses.push([d.toISOString().slice(0, 7), MI_MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear()]); }
    document.getElementById('pfPlanMes').innerHTML = meses.map(m => '<option value="' + m[0] + '">Mes pagado: ' + m[1] + '</option>').join('');
    document.getElementById('pf_modalidad').onchange = e => document.getElementById('pfPlan').classList.toggle('oculto', e.target.value !== 'PRESTACION_SERVICIOS');
    document.getElementById('pfPlanArc').onchange = e => { const fl = e.target.files && e.target.files[0]; if (!fl) return; if (fl.size > 8 * 1024 * 1024) { toast('El archivo pesa más de 8 MB. Tome una foto o use un PDF más liviano.'); return; } PLANILLA = fl; document.getElementById('pfPlanNom').textContent = '✓ ' + fl.name; };
    if (obligatorio) document.getElementById('pfSalir').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
    else document.getElementById('pfCerrar').onclick = () => f.remove();
    document.getElementById('pfGuardar').onclick = guardar;
  }

  async function guardar(){
    const v = id => (document.getElementById('pf_' + id) || {}).value || '';
    const m = t => { document.getElementById('pfMsg').innerHTML = '<div class="msg mal" style="color:#c0392b;font-weight:700">' + E(t) + '</div>'; };
    const d = {}; ['nombre_completo','cedula','fecha_nac','celular','correo_personal','direccion','municipio','estado_civil','hijos','estudios','tipo_sangre','eps','afp','emergencia_nombre','emergencia_tel','emergencia_parentesco','talla_camisa','talla_pantalon','talla_zapato'].forEach(k => d[k] = v(k).trim());
    if (!FOTO_NUEVA && !(PERFIL && PERFIL.foto)) return m('Falta su foto: tómese una selfie o suba una foto.');
    if (d.nombre_completo.length < 5) return m('Escriba su nombre completo.');
    if (d.cedula.replace(/\D/g, '').length < 5) return m('Escriba su número de cédula.');
    if (!d.fecha_nac) return m('Escriba su fecha de nacimiento.');
    if (d.celular.replace(/\D/g, '').length < 10) return m('Escriba su celular (10 dígitos).');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo_personal)) return m('Revise su correo electrónico.');
    if (d.direccion.length < 4) return m('Escriba su dirección.');
    if (d.emergencia_nombre.length < 3 || d.emergencia_tel.replace(/\D/g, '').length < 7) return m('Escriba a quién avisar en caso de emergencia y su teléfono.');
    const falta = [['municipio','el municipio'],['estado_civil','el estado civil'],['hijos','el número de hijos (si no tiene, escriba 0)'],['estudios','el nivel de estudios'],['tipo_sangre','el tipo de sangre'],['eps','la EPS'],['afp','el fondo de pensiones'],['emergencia_parentesco','el parentesco del contacto de emergencia'],['talla_camisa','la talla de camisa'],['talla_pantalon','la talla de pantalón'],['talla_zapato','la talla de zapatos']].find(x => !String(d[x[0]]).trim());
    if (falta) return m('Falta ' + falta[1] + '.');
    d.modalidad = v('modalidad'); d.cargo = v('cargo').trim();
    if (d.cargo.length < 3) return m('Escriba su cargo.');
    if (!d.modalidad) return m('Escoja la modalidad de contrato.');
    if (d.modalidad === 'PRESTACION_SERVICIOS' && !PLANILLA) {
      const { data: ya } = await sb.from('th_planillas').select('id').gte('subido', new Date(Date.now() - 45 * 864e5).toISOString()).limit(1);
      let pro = null; try { const r = await sb.from('meta').select('valor').eq('clave', 'planilla_prorroga').maybeSingle(); pro = r.data && r.data.valor && r.data.valor[String(YO.id)]; } catch (e) {}
      const hoyP = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
      /* v314 · la planilla ya NO impide guardar: si falta, queda como pendiente en «Mis documentos de habilitación» */
      if ((!ya || !ya.length) && !(pro && pro >= hoyP)) toast('Datos guardados. Le falta subir la planilla de seguridad social pagada del último mes: quedó en sus pendientes.', 7000);
      else if ((!ya || !ya.length) && pro) toast('Gerencia le dio plazo para subir la planilla hasta el ' + pro + '. Recuerde subirla.', 6000);
    }
    if (FOTO_NUEVA) d.foto = FOTO_NUEVA;
    const b = document.getElementById('pfGuardar'); b.disabled = true; b.textContent = 'Guardando…';
    if (d.modalidad === 'PRESTACION_SERVICIOS' && PLANILLA) {
      const per = document.getElementById('pfPlanMes').value, ext = (PLANILLA.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
      const ruta = YO.id + '/planilla_' + per + '_' + Date.now() + '.' + ext;
      const up = await sb.storage.from('th_docs').upload(ruta, PLANILLA, { contentType: PLANILLA.type || 'application/pdf', upsert: false });
      if (up.error) { b.disabled = false; b.textContent = 'Guardar mis datos'; return m('No se pudo subir la planilla: ' + up.error.message); }
      const rg = await sb.rpc('planilla_registrar', { p_periodo: per, p_ruta: ruta, p_nombre: PLANILLA.name });
      if (rg.error) { b.disabled = false; b.textContent = 'Guardar mis datos'; return m('No se registró la planilla: ' + rg.error.message); }
      PLANILLA = null;
    }
    const { data, error } = await sb.rpc('guardar_mi_perfil', { p: d });
    b.disabled = false; b.textContent = 'Guardar mis datos';
    if (error) return m('No se guardó: ' + error.message);
    PERFIL = await leer(); document.getElementById('pfFondo').remove(); pintarAvatar();
    if (YO && d.fecha_nac) { YO.cumple_mes = +d.fecha_nac.slice(5, 7); YO.cumple_dia = +d.fecha_nac.slice(8, 10); }
    toast(data ? '✓ ¡Gracias! Sus datos quedaron guardados.' : '✓ Guardado.');
    if (typeof miCumple === 'function') try { miCumple(); } catch (e) {}
  }

  /* ===== Gerencia: fichas de todo el personal ===== */
  async function fichasGerencia(){
    if (!YO || YO.rol !== 'GERENCIA') return;
    let card = document.getElementById('pfGer');
    const hero = document.querySelector('#t-mi .mi-hero'); if (!hero) return;
    if (!card) { card = document.createElement('div'); card.id = 'pfGer'; card.className = 'card'; card.style.marginBottom = '14px'; hero.insertAdjacentElement('afterend', card); }
    card.innerHTML = '<h3 style="margin:0 0 6px;color:var(--v)">🪪 Fichas del personal</h3><p class="muted" style="margin:0">Cargando…</p>';
    const { data, error } = await sb.rpc('ger_perfiles');
    if (error) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">🪪 Fichas del personal</h3><p class="muted">No se pudieron cargar: ' + E(error.message) + '</p>'; return; }
    const L = data || [], ok = L.filter(x => x.completo).length;
    const pl = {}; try { const r = await sb.rpc('ger_planillas'); (r.data || []).forEach(x => pl[x.personal_id] = x); } catch (e) {}
    const ini = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">🪪 Fichas del personal</h3><span><b>' + ok + '</b> de ' + L.length + ' completas <button class="btn sec peq" id="pfCsv">⬇ Excel</button> <button class="btn sec peq" id="pfVer">' + 'Ver lista' + '</button></span></div>' +
      '<div id="pfTabla" class="oculto" style="overflow:auto;margin-top:8px"><table class="pf-lista"><tr><th></th><th>Nombre</th><th>Cargo</th><th>Contrato</th><th>Cumpleaños</th><th>Edad</th><th>Celular</th><th>Emergencia</th><th>RH</th><th>Estado</th></tr>' +
      L.map(x => '<tr><td><div class="pf-mini" style="' + (x.foto ? 'background-image:url(' + x.foto + ');color:transparent' : '') + '">' + ini(x.nombre) + '</div></td><td><b>' + E(x.nombre_completo || x.nombre) + '</b><br><small class="muted">' + E(x.cedula ? 'C.C. ' + x.cedula : x.correo) + '</small></td><td>' + E(x.cargo || '—') + '<br><small class="muted">' + (x.rol === 'PENDIENTE' ? '<b style="color:#9a5b00">Sin módulos (registro nuevo)</b>' : 'Módulos: ' + E((x.rol || '').replace(/_/g, ' '))) + '</small></td><td>' + E(MODAL_TXT[x.modalidad] || '—') + (x.modalidad === 'PRESTACION_SERVICIOS' ? (pl[x.personal_id] ? '<br><button class="btn sec peq" data-pf-plan="' + E(pl[x.personal_id].ruta) + '">📄 Planilla ' + E(pl[x.personal_id].periodo) + '</button>' : '<br><small style="color:#c0392b;font-weight:800">Sin planilla</small>') : '') + '</td><td>' + (x.fecha_nac ? E(+x.fecha_nac.slice(8, 10) + ' de ' + MI_MESES[+x.fecha_nac.slice(5, 7) - 1]) : '—') + '</td><td>' + (x.edad == null ? '—' : x.edad) + '</td><td>' + E(x.celular || '—') + '</td><td>' + E(x.emergencia_nombre ? x.emergencia_nombre + ' · ' + (x.emergencia_tel || '') : '—') + '</td><td>' + E(x.tipo_sangre || '—') + '</td><td>' + (x.completo ? '<span style="color:#0f6f5c;font-weight:800">✓ Completa</span>' : '<span style="color:#c0392b;font-weight:800">Pendiente</span>') + '</td></tr>').join('') + '</table></div>';
    document.getElementById('pfVer').onclick = () => document.getElementById('pfTabla').classList.toggle('oculto');
    card.querySelectorAll('[data-pf-plan]').forEach(b => b.onclick = async () => { const { data: u, error } = await sb.storage.from('th_docs').createSignedUrl(b.dataset.pfPlan, 300); if (error) return toast('No se pudo abrir: ' + error.message); window.open(u.signedUrl, '_blank', 'noopener'); });
    document.getElementById('pfCsv').onclick = () => {
      const cols = [['nombre_completo','Nombre completo'],['nombre','Nombre en el sistema'],['rol','Cargo'],['cargo','Cargo'],['modalidad','Modalidad de contrato'],['cedula','Cédula'],['fecha_nac','Fecha de nacimiento'],['edad','Edad'],['celular','Celular'],['correo_personal','Correo'],['direccion','Dirección'],['municipio','Municipio'],['estado_civil','Estado civil'],['hijos','Hijos'],['estudios','Estudios'],['tipo_sangre','RH'],['eps','EPS'],['afp','Pensiones'],['emergencia_nombre','Emergencia: nombre'],['emergencia_tel','Emergencia: teléfono'],['emergencia_parentesco','Emergencia: parentesco'],['talla_camisa','Talla camisa'],['talla_pantalon','Talla pantalón'],['talla_zapato','Talla zapatos'],['completo','Ficha completa']];
      const q = s => '"' + String(s == null ? '' : s === true ? 'Sí' : s === false ? 'No' : s).replace(/"/g, '""') + '"';
      const csv = '﻿' + cols.map(c => q(c[1])).join(';') + '\n' + L.map(x => cols.map(c => q(x[c[0]])).join(';')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'Fichas_personal_AMI_SALUD_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    };
  }

  async function revisar(){
    try { if (!YO) return; } catch (e) { return; }
    PERFIL = await leer(); pintarAvatar();
    if (!revisado) { revisado = true; if (!PERFIL || !PERFIL.completo) abrir(true); }
    fichasGerencia();
  }
  const orig = window.cargarMi;
  if (typeof orig === 'function') window.cargarMi = async function(){ const r = await orig.apply(this, arguments); revisar(); return r; };
  // Primer ingreso aunque la pantalla inicial no sea «Mi espacio»
  const t = setInterval(() => { try { if (YO && YO.id) { clearInterval(t); if (!revisado) revisar(); } } catch (e) {} }, 800);
})();
