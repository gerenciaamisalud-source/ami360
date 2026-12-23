/* AMI SALUD 360 Nube · 🩺 EQUIPOS BIOMÉDICOS (v307 · 23 dic 2026)
   Para la visita de habilitación (Res. 3100/2019, estándar Dotación): cada equipo con su hoja de vida, su foto,
   su mantenimiento y su calibración, y la lista clara de lo que le falta.
   · Lista con semáforo: verde (mantenimiento y calibración al día con soporte), ámbar (vence en 30 días o falta foto o
     un dato), rojo (vencido o sin soporte del año). Filtro por servicio, «solo pendientes» y buscador. Conteo «X de N completos».
   · Ficha: foto grande y «📷 Tomar foto del equipo» (cámara del celular), abrir la hoja de vida (Drive), «Registrar
     mantenimiento» / «Registrar calibración» (fecha, proveedor, foto o PDF del certificado o enlace de Drive), historial y
     «Le falta: …» con los campos para completar.
   · Pueden editar: LABORATORIO (Lina), CALIDAD (Erika) y GERENCIA (lo frena también la base: ami360.eq_puede()).
   Base: ami360.eq_equipos, ami360.eq_eventos, vista ami360.eq_equipos_v (faltantes y semáforo). Al registrar un evento,
   el disparador eq_tg_evento pone la fecha, la próxima y el soporte en el equipo. Fotos y certificados: bucket «mensajes»,
   carpeta equipos/<id>/.
   Entradas: window.eqVista() · window.eqBoton(rol) (cuadro del inicio) · window.eqBotonCalidad() (renglón Dotación de Calidad)
   · enlace directo …/ami360/#equipos.
   Usa del index: sb, YO, $, esc, toast. */
(function () {
  const e = s => esc(String(s == null ? '' : s));
  const ROLES = /^(LABORATORIO|CALIDAD|GERENCIA)$/;
  const rolVisto = () => String((window.czVistaRol && window.czVistaRol()) || (YO && YO.rol) || '');
  const puede = () => !!(YO && ROLES.test(YO.rol)) && !(window.czVista && window.czVista());
  const SEM = { VERDE: ['#13a37f', '🟢', 'Al día'], AMBAR: ['#d99a0b', '🟡', 'Por completar'], ROJO: ['#c0392b', '🔴', 'Vencido o sin soporte'], GRIS: ['#8a9a96', '⚪', 'Dado de baja'] };
  const RIESGOS = ['I', 'IIA', 'IIB', 'III'];
  const ESTADOS = ['OPERATIVO', 'FUERA DE SERVICIO', 'DADO DE BAJA'];
  const PROV_DEF = 'ALFAMEDICAS SOLUCIONES HOSPITALARIAS SAS';
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fh = f => f ? new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10));
  const S = { L: [], ev: {}, urls: {}, serv: 'TODOS', pend: false, q: '', tok: 0 };

  /* ── archivos (bucket «mensajes», carpeta equipos/<id>/) ── */
  const ruta = r => String(r || '').replace(/^sb:mensajes\//, '');
  async function urlDe(r) {
    if (/^https?:/.test(r)) return r; if (S.urls[r]) return S.urls[r];
    const { data, error } = await sb.storage.from('mensajes').createSignedUrl(ruta(r), 3600); if (error) throw error; return (S.urls[r] = data.signedUrl);
  }
  async function urlsDe(L) { /* firma de una vez las fotos de la lista */
    const f = L.filter(r => r && !/^https?:/.test(r) && !S.urls[r]); if (!f.length) return;
    try { const { data } = await sb.storage.from('mensajes').createSignedUrls(f.map(ruta), 3600); (data || []).forEach((x, i) => { if (x && x.signedUrl) S.urls[f[i]] = x.signedUrl; }); } catch (x) { /* se intenta una por una al abrir */ }
  }
  const abrir = async r => { const w = window.open('', '_blank'); try { const u = await urlDe(r); if (w) w.location = u; else location.href = u; } catch (x) { if (w) w.close(); toast('No se pudo abrir: ' + (x.message || x), 6000); } };
  function achicar(f, max) {
    return new Promise(ok => { if (!/^image\//.test(f.type) || f.size < 700000) return ok(f); const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { const k = Math.min(1, (max || 1600) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => ok(b && b.size < f.size ? new File([b], 'foto.jpg', { type: 'image/jpeg' }) : f), 'image/jpeg', .85); };
      im.onerror = () => { URL.revokeObjectURL(u); ok(f); }; im.src = u; });
  }
  async function subir(f, id, pre) {
    const pdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name || '');
    if (!pdf && !/^image\//.test(f.type)) throw new Error('Debe ser una foto o un PDF.');
    if (f.size > 15e6) throw new Error('El archivo pesa más de 15 MB.');
    const b = pdf ? f : await achicar(f, pre === 'foto' ? 1600 : 2000), ext = pdf ? 'pdf' : (/png$/i.test(b.type) ? 'png' : 'jpg');
    const r = 'equipos/' + id + '/' + pre + '_' + hoy() + '_' + Date.now() + '.' + ext;
    const { error } = await sb.storage.from('mensajes').upload(r, b, { contentType: pdf ? 'application/pdf' : (b.type || 'image/jpeg'), upsert: false });
    if (error) throw new Error(error.message); return { ruta: 'sb:mensajes/' + r, tipo: pdf ? 'application/pdf' : (b.type || 'image/jpeg') };
  }

  /* ── datos ── */
  async function cargar() {
    const { data, error } = await sb.from('eq_equipos_v').select('*').order('codigo'); if (error) throw error;
    S.L = data || []; return S.L;
  }
  const completos = L => L.filter(x => x.semaforo === 'VERDE').length;
  const pendFotoDatos = L => L.filter(x => x.estado !== 'DADO DE BAJA' && (x.faltantes || []).some(f => !/^(Mantenimiento|Calibración|Reporte|Certificado)/.test(f))).length;
  window.eqContar = async () => { try { return pendFotoDatos(await cargar()); } catch (x) { return 0; } };

  /* ── estilos (una sola vez) ── */
  function css() {
    if ($('eqCss')) return; const s = document.createElement('style'); s.id = 'eqCss';
    s.textContent = '#eqDlg{position:fixed;inset:0;background:#05221ccc;z-index:96;overflow:auto;padding:10px}#eqDlg .eq-w{max-width:980px;margin:0 auto;background:#f6fbf9;border-radius:18px;padding:14px 14px 24px;min-height:calc(100vh - 20px)}' +
      '.eq-top{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.eq-top h2{margin:0;font-size:21px;color:#0f6f5c}' +
      '.eq-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:10px 0}.eq-k div{background:#fff;border:1.5px solid #dcece6;border-radius:14px;padding:8px 10px}.eq-k b{display:block;font-size:22px}.eq-k small{color:#5b6b67}' +
      '.eq-f{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.eq-f .chip{margin:0}.eq-it{display:flex;gap:10px;align-items:center;background:#fff;border:1.5px solid #dcece6;border-left:6px solid var(--c);border-radius:14px;padding:8px 10px;margin:7px 0;cursor:pointer}' +
      '.eq-it:hover{box-shadow:0 2px 10px #0f6f5c22}.eq-ft{width:58px;height:58px;flex:none;border-radius:12px;background:#eef5f2;display:grid;place-items:center;font-size:26px;overflow:hidden}.eq-ft img{width:100%;height:100%;object-fit:cover}' +
      '.eq-tx{flex:1;min-width:0}.eq-tx b{display:block;font-size:15px;color:#1d3a33}.eq-tx small{display:block;color:#5b6b67;font-size:12.5px;line-height:1.35}.eq-fa{color:#a3431b;font-weight:700}' +
      '.eq-cam{flex:none;font-size:22px;background:#0f6f5c;color:#fff;border-radius:12px;width:46px;height:46px;display:grid;place-items:center;cursor:pointer}.eq-cam input{display:none}' +
      '.eq-ficha .eq-big{width:100%;max-height:360px;object-fit:contain;border-radius:14px;background:#eef5f2;border:1.5px solid #dcece6}.eq-sin{height:180px;border-radius:14px;background:#eef5f2;border:2px dashed #b8d3ca;display:grid;place-items:center;color:#5b6b67;font-size:15px;text-align:center;padding:10px}' +
      '.eq-gr{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}.eq-gr label{font-size:12.5px;margin:0}.eq-gr input,.eq-gr select{margin:2px 0 0}.eq-fal{background:#fff6f1;border:1.5px solid #f1c6ae;border-radius:14px;padding:10px 12px;margin:10px 0}' +
      '.eq-fal li{margin:2px 0}.eq-ok{background:#e9f7f1;border:1.5px solid #b7e2d1;border-radius:14px;padding:10px 12px;margin:10px 0}.eq-h{border-top:1px solid #e1ece8;padding:7px 0;font-size:13.5px}.eq-bt{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}' +
      '.eq-bt .btn,.eq-bt label.btn{margin:0}@media(max-width:600px){#eqDlg{padding:0}#eqDlg .eq-w{border-radius:0;min-height:100vh;padding:12px 10px 30px}.eq-top h2{font-size:19px}.eq-bt .btn,.eq-bt label.btn{flex:1 1 100%;text-align:center}}';
    document.head.appendChild(s);
  }
  function dlg() { css(); let D = $('eqDlg'); if (!D) { D = document.createElement('div'); D.id = 'eqDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Equipos biomédicos'); document.body.appendChild(D); } return D; }
  const cerrar = () => { const D = $('eqDlg'); if (D) D.remove(); document.removeEventListener('keydown', esc_); if (location.hash === '#equipos') history.replaceState(null, '', location.pathname + location.search); if (window.czRepintar) window.czRepintar(); };
  function esc_(ev) { if (ev.key === 'Escape' && !$('eqFicha')) cerrar(); }

  /* ═════════ LISTA ═════════ */
  window.eqVista = async function () {
    if (!YO) return toast('Entre primero al 360.');
    const D = dlg(); document.addEventListener('keydown', esc_);
    D.innerHTML = '<div class="eq-w"><div class="eq-top"><h2>🩺 Equipos biomédicos</h2><button class="btn sec peq" id="eqX">✖ Cerrar</button></div><p class="muted" style="margin:8px 0">Cargando equipos…</p></div>';
    $('eqX').onclick = cerrar;
    try { await cargar(); } catch (x) { D.querySelector('.eq-w').insertAdjacentHTML('beforeend', '<div class="aviso mal">No se pudieron leer los equipos: ' + e(x.message || x) + '</div>'); return; }
    lista();
  };
  function filtrados() {
    const q = S.q.trim().toLowerCase();
    return S.L.filter(x => (S.serv === 'TODOS' || (x.servicio || 'Sin servicio') === S.serv) && (!S.pend || x.semaforo !== 'VERDE') &&
      (!q || [x.codigo, x.nombre, x.marca, x.modelo, x.serie, x.servicio].join(' ').toLowerCase().indexOf(q) >= 0));
  }
  function lista() {
    const D = $('eqDlg'); if (!D) return; const L = S.L, act = L.filter(x => x.estado !== 'DADO DE BAJA');
    const n = k => L.filter(x => x.semaforo === k).length, sinFoto = act.filter(x => !x.foto).length;
    const servs = [...new Set(L.map(x => x.servicio || 'Sin servicio'))].sort();
    D.innerHTML = '<div class="eq-w"><div class="eq-top"><h2>🩺 Equipos biomédicos</h2><span style="display:flex;gap:6px;flex-wrap:wrap">' + (puede() ? '<button class="btn sec peq" id="eqNuevo">＋ Equipo nuevo</button>' : '') + '<button class="btn sec peq" id="eqX">✖ Cerrar</button></span></div>' +
      '<p class="muted" style="margin:6px 0 0;font-size:13px">Visita de habilitación · estándar de Dotación. Toque un equipo para ver su ficha, tomarle la foto y completar lo que le falta.</p>' +
      '<div class="eq-k"><div style="border-color:#b7e2d1"><b style="color:#0f6f5c">' + completos(L) + ' de ' + act.length + '</b><small>completos (verde)</small></div>' +
      '<div><b style="color:#c0392b">' + n('ROJO') + '</b><small>🔴 vencidos o sin soporte</small></div><div><b style="color:#d99a0b">' + n('AMBAR') + '</b><small>🟡 por completar</small></div>' +
      '<div><b style="color:#1c5d93">' + sinFoto + '</b><small>📷 sin foto</small></div><div><b style="color:#6a3fb0">' + pendFotoDatos(L) + '</b><small>con datos o foto pendientes</small></div></div>' +
      '<div class="eq-f" id="eqServ"></div><div class="eq-f" style="align-items:center"><button type="button" class="chip' + (S.pend ? ' on' : '') + '" id="eqPend">⚠ Solo pendientes</button>' +
      '<input id="eqQ" placeholder="Buscar: nombre, marca, serie…" value="' + e(S.q) + '" style="flex:1;min-width:180px;margin:0" aria-label="Buscar equipo"></div><div id="eqLis"></div></div>';
    $('eqX').onclick = cerrar; if ($('eqNuevo')) $('eqNuevo').onclick = nuevo;
    chips('eqServ', [['TODOS', 'Todos los servicios']].concat(servs.map(s => [s, s + ' (' + L.filter(x => (x.servicio || 'Sin servicio') === s).length + ')'])), S.serv, k => { S.serv = k; pintarLis(); });
    $('eqPend').onclick = () => { S.pend = !S.pend; $('eqPend').classList.toggle('on', S.pend); pintarLis(); };
    $('eqQ').oninput = () => { S.q = $('eqQ').value; pintarLis(); };
    pintarLis();
  }
  async function pintarLis() {
    const B = $('eqLis'); if (!B) return; const F = filtrados(), tok = ++S.tok;
    B.innerHTML = F.length ? F.map(x => { const s = SEM[x.semaforo] || SEM.ROJO, fa = x.faltantes || [];
      return '<div class="eq-it" style="--c:' + s[0] + '" data-eqid="' + x.id + '" role="button" tabindex="0"><div class="eq-ft" data-eqft="' + x.id + '">' + (x.foto ? '⏳' : '🩺') + '</div>' +
        '<div class="eq-tx"><b>' + s[1] + ' ' + e(x.nombre) + ' <span class="muted" style="font-weight:600;font-size:12px">' + e(x.codigo || '') + '</span></b><small>' + e([x.marca, x.modelo].filter(Boolean).join(' · ') || 'Sin marca ni modelo') + ' · Serie: ' + e(x.serie || '—') + '</small>' +
        '<small>' + e(x.servicio || 'Sin servicio') + (x.estado !== 'OPERATIVO' ? ' · <b style="color:#c0392b">' + e(x.estado) + '</b>' : '') + ' · Mant. ' + fd(x.proximo_mant) + (x.requiere_calibracion ? ' · Calib. ' + fd(x.proxima_calib) : '') + '</small>' +
        (fa.length ? '<small class="eq-fa">Le falta: ' + e(fa.slice(0, 4).join(', ')) + (fa.length > 4 ? ' y ' + (fa.length - 4) + ' más' : '') + '</small>' : '<small style="color:#0f6f5c;font-weight:700">✔ Completo</small>') + '</div>' +
        (puede() && x.estado !== 'DADO DE BAJA' ? '<label class="eq-cam" title="' + (x.foto ? 'Cambiar la foto' : 'Tomar la foto') + '" aria-label="Tomar foto de ' + e(x.nombre) + '" data-eqcam="1">📷<input type="file" accept="image/*" capture="environment" data-eqfoto="' + x.id + '"></label>' : '') + '</div>'; }).join('')
      : '<div class="aviso ok">No hay equipos con ese filtro' + (S.pend ? ': todos los de este servicio están completos.' : '.') + '</div>';
    B.querySelectorAll('[data-eqid]').forEach(it => { it.onclick = ev => { if (ev.target.closest('[data-eqcam]')) return; ficha(+it.dataset.eqid); }; it.onkeydown = ev => { if (ev.key === 'Enter') ficha(+it.dataset.eqid); }; });
    B.querySelectorAll('[data-eqfoto]').forEach(inp => { inp.onclick = ev => ev.stopPropagation(); inp.onchange = () => fotoTomar(+inp.dataset.eqfoto, inp, () => pintarLis()); });
    await urlsDe(F.map(x => x.foto)); if (tok !== S.tok) return;
    F.forEach(x => { if (!x.foto) return; const c = B.querySelector('[data-eqft="' + x.id + '"]'); const u = S.urls[x.foto]; if (c && u) c.innerHTML = '<img alt="Foto de ' + e(x.nombre) + '" src="' + e(u) + '" loading="lazy">'; else if (c) c.textContent = '🖼'; });
  }

  /* ── foto del equipo (desde la lista o la ficha) ── */
  async function fotoTomar(id, inp, listo) {
    const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
    const x = S.L.find(z => z.id === id); if (x && x.foto && !confirm('Este equipo ya tiene foto. ¿Reemplazarla por la nueva?')) return;
    toast('⏳ Subiendo la foto…', 2500);
    try { const r = await subir(f, id, 'foto'); const { error } = await sb.from('eq_equipos').update({ foto: r.ruta }).eq('id', id); if (error) throw error;
      toast('✅ Foto guardada en el equipo'); await cargar(); if (listo) listo(); } catch (er) { toast('No se guardó la foto: ' + (er.message || er), 7000); }
  }

  /* ═════════ FICHA ═════════ */
  async function ficha(id) {
    const x = S.L.find(z => z.id === id); if (!x) return; const P = puede(), s = SEM[x.semaforo] || SEM.ROJO, fa = x.faltantes || [];
    let F = $('eqFicha'); if (!F) { F = document.createElement('div'); F.id = 'eqFicha'; F.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:97;overflow:auto;padding:10px'; document.body.appendChild(F); }
    const campo = (k, t, v, extra) => '<label>' + t + '<input data-eqc="' + k + '" value="' + e(v == null ? '' : v) + '"' + (P ? '' : ' disabled') + (extra || '') + '></label>';
    const sel = (k, t, ops, v) => '<label>' + t + '<select data-eqc="' + k + '"' + (P ? '' : ' disabled') + '>' + ops.map(o => '<option value="' + e(o[0]) + '"' + (String(v == null ? '' : v) === String(o[0]) ? ' selected' : '') + '>' + e(o[1]) + '</option>').join('') + '</select></label>';
    const servs = [...new Set(S.L.map(z => z.servicio).filter(Boolean))].sort();
    F.innerHTML = '<div class="eq-w eq-ficha" style="max-width:860px;margin:0 auto;background:#f6fbf9;border-radius:18px;padding:14px 14px 26px">' +
      '<div class="eq-top"><h2 style="color:' + s[0] + '">' + s[1] + ' ' + e(x.nombre) + '</h2><button class="btn sec peq" id="eqFx">⬅ Volver a la lista</button></div>' +
      '<p class="muted" style="margin:4px 0 10px">' + e(x.codigo || '') + ' · ' + e(x.servicio || 'Sin servicio') + ' · ' + s[2] + (x.actualizado_por ? ' · actualizó ' + e(x.actualizado_por) + ' ' + e(fh(x.actualizado)) : '') + '</p>' +
      '<div id="eqFoto">' + (x.foto ? '<img class="eq-big" id="eqImg" alt="Foto de ' + e(x.nombre) + '">' : '<div class="eq-sin">📷 Este equipo todavía no tiene foto.<br>' + (P ? 'Tómela con el botón de abajo: el equipo completo, de frente, con la placa o la serie a la vista.' : '') + '</div>') + '</div>' +
      (x.foto ? '<p class="muted" style="font-size:12px;margin:4px 0 0">Foto de ' + e(x.foto_por || '—') + ' · ' + e(fh(x.foto_en)) + '</p>' : '') +
      '<div class="eq-bt">' + (P && x.estado !== 'DADO DE BAJA' ? '<label class="btn" style="cursor:pointer">📷 ' + (x.foto ? 'Reemplazar la foto' : 'Tomar foto del equipo') + '<input type="file" id="eqFotoIn" accept="image/*" capture="environment" style="display:none"></label>' : '') +
      (x.hoja_vida_url ? '<button class="btn sec" id="eqHv">📄 Hoja de vida (FO-CAL-05)</button>' : '') + (x.carpeta_url ? '<button class="btn sec" id="eqCarp">📁 Carpeta del equipo</button>' : '') + '</div>' +
      (fa.length ? '<div class="eq-fal"><b style="color:#a3431b">Le falta (' + fa.length + '):</b><ul style="margin:4px 0 0;padding-left:20px">' + fa.map(f => '<li>' + e(f) + '</li>').join('') + '</ul>' +
        (P ? '<p class="muted" style="margin:6px 0 0;font-size:12.5px">Los datos se completan abajo en «Datos del equipo» (si el equipo no tiene serie escriba <b>NO TIENE</b>). El mantenimiento y la calibración se registran con los botones con el reporte o certificado del proveedor.</p>' : '') + '</div>'
        : '<div class="eq-ok">✔ Este equipo está completo: datos, foto, mantenimiento' + (x.requiere_calibracion ? ' y calibración' : '') + ' al día con soporte.</div>') +
      '<h3 style="margin:14px 0 6px">🔧 Mantenimiento y calibración</h3><div class="eq-gr">' +
      '<div class="card" style="margin:0;padding:10px 12px"><b>Mantenimiento preventivo</b><br>Último: <b>' + fd(x.ultimo_mant) + '</b> · Próximo: <b style="color:' + (x.proximo_mant && x.proximo_mant >= hoy() ? '#0f6f5c' : '#c0392b') + '">' + fd(x.proximo_mant) + '</b><br><span class="muted" style="font-size:12.5px">Cada ' + e(x.frecuencia_mant || '—') + ' meses' + (x.proveedor_mant ? ' · ' + e(x.proveedor_mant) : '') + '</span>' + (x.cert_mant_url ? '<br><a href="#" data-eqver="' + e(x.cert_mant_url) + '">📎 Ver soporte</a>' : '<br><span class="eq-fa" style="font-size:12.5px">Sin soporte</span>') + (P ? '<div style="margin-top:8px"><button class="btn peq" data-eqreg="MANTENIMIENTO">＋ Registrar mantenimiento</button></div>' : '') + '</div>' +
      '<div class="card" style="margin:0;padding:10px 12px"><b>Calibración</b>' + (x.requiere_calibracion ? '<br>Última: <b>' + fd(x.ultima_calib) + '</b> · Próxima: <b style="color:' + (x.proxima_calib && x.proxima_calib >= hoy() ? '#0f6f5c' : '#c0392b') + '">' + fd(x.proxima_calib) + '</b>' + (x.cert_calib_url ? '<br><a href="#" data-eqver="' + e(x.cert_calib_url) + '">📎 Ver certificado</a>' : '<br><span class="eq-fa" style="font-size:12.5px">Sin certificado</span>') : '<br><span class="muted">Según la hoja de vida no requiere calibración.</span>') + (P ? '<div style="margin-top:8px"><button class="btn peq" data-eqreg="CALIBRACION">＋ Registrar calibración</button></div>' : '') + '</div></div>' +
      (P ? '<div class="eq-bt"><button class="btn sec peq" data-eqreg="CORRECTIVO">🛠 Registrar un daño o arreglo (correctivo)</button></div>' : '') +
      (x.notas ? '<div class="aviso info" style="margin:10px 0"><b>Notas:</b> ' + e(x.notas) + '</div>' : '') +
      '<h3 style="margin:14px 0 6px">📋 Datos del equipo</h3><div class="eq-gr">' +
      campo('nombre', 'Nombre del equipo', x.nombre) + campo('marca', 'Marca', x.marca) + campo('modelo', 'Modelo', x.modelo) + campo('serie', 'Serie (o NO TIENE)', x.serie) +
      '<label>Servicio o ubicación<input data-eqc="servicio" list="eqServL" value="' + e(x.servicio || '') + '"' + (P ? '' : ' disabled') + '><datalist id="eqServL">' + servs.map(v => '<option value="' + e(v) + '">').join('') + '</datalist></label>' +
      campo('sede', 'Sede (si aplica)', x.sede) + sel('riesgo', 'Clasificación de riesgo', [['', '— Escoja —']].concat(RIESGOS.map(r => [r, 'Clase ' + r])), x.riesgo) +
      campo('invima', 'Registro INVIMA', x.invima) + sel('invima_aplica', '¿Requiere registro INVIMA?', [['true', 'Sí'], ['false', 'No aplica']], String(x.invima_aplica !== false)) +
      campo('proveedor', 'Proveedor o representante', x.proveedor) + campo('frecuencia_mant', 'Mantenimiento cada (meses)', x.frecuencia_mant, ' type="number" min="1" max="60" inputmode="numeric"') +
      sel('requiere_calibracion', '¿Requiere calibración?', [['true', 'Sí'], ['false', 'No']], String(!!x.requiere_calibracion)) + sel('estado', 'Estado', ESTADOS.map(v => [v, v.charAt(0) + v.slice(1).toLowerCase()]), x.estado) +
      '</div>' + (P ? '<div id="eqDm"></div><div class="eq-bt"><button class="btn" id="eqGuardar">💾 Guardar los datos</button></div>' : '<p class="muted">Solo laboratorio, calidad y gerencia pueden cambiar los datos.</p>') +
      '<h3 style="margin:16px 0 6px">🗂 Historial</h3><div id="eqHist"><p class="muted">Cargando…</p></div></div>';
    $('eqFx').onclick = () => { F.remove(); const D = $('eqDlg'), y = D ? D.scrollTop : 0; lista(); if ($('eqDlg')) $('eqDlg').scrollTop = y; };
    if ($('eqHv')) $('eqHv').onclick = () => window.open(x.hoja_vida_url, '_blank', 'noopener');
    if ($('eqCarp')) $('eqCarp').onclick = () => window.open(x.carpeta_url, '_blank', 'noopener');
    if (x.foto) urlDe(x.foto).then(u => { const im = $('eqImg'); if (im) { im.src = u; im.style.cursor = 'zoom-in'; im.onclick = () => window.open(u, '_blank'); } }, () => { const im = $('eqImg'); if (im) im.alt = 'No se pudo cargar la foto'; });
    if ($('eqFotoIn')) $('eqFotoIn').onchange = () => fotoTomar(id, $('eqFotoIn'), () => ficha(id));
    F.querySelectorAll('[data-eqver]').forEach(a => a.onclick = ev => { ev.preventDefault(); abrir(a.dataset.eqver); });
    F.querySelectorAll('[data-eqreg]').forEach(b => b.onclick = () => registrar(x, b.dataset.eqreg));
    if ($('eqGuardar')) $('eqGuardar').onclick = () => guardar(x);
    F.scrollTop = 0; historial(x);
  }
  async function guardar(x) {
    const F = $('eqFicha'), v = {}; F.querySelectorAll('[data-eqc]').forEach(i => { v[i.dataset.eqc] = i.value.trim(); });
    if (!v.nombre) return msg('eqDm', 'El nombre del equipo no puede quedar vacío.', 'mal');
    const c = { nombre: v.nombre, marca: v.marca || null, modelo: v.modelo || null, serie: v.serie || null, servicio: v.servicio || null, sede: v.sede || null, riesgo: v.riesgo || null,
      invima: v.invima || null, invima_aplica: v.invima_aplica !== 'false', proveedor: v.proveedor || null, frecuencia_mant: v.frecuencia_mant ? Math.max(1, Math.min(60, parseInt(v.frecuencia_mant, 10) || 12)) : null,
      requiere_calibracion: v.requiere_calibracion === 'true', estado: ESTADOS.indexOf(v.estado) >= 0 ? v.estado : 'OPERATIVO' };
    if (c.estado === 'DADO DE BAJA' && x.estado !== 'DADO DE BAJA' && !confirm('¿Dar de baja este equipo? Sigue en la lista (en gris) con su historial.')) return;
    $('eqGuardar').disabled = true; const { error } = await sb.from('eq_equipos').update(c).eq('id', x.id); $('eqGuardar').disabled = false;
    if (error) return msg('eqDm', 'No se guardó: ' + e(error.message), 'mal');
    toast('✅ Datos guardados'); await cargar(); ficha(x.id);
  }
  async function historial(x) {
    const B = $('eqHist'); if (!B) return;
    const { data, error } = await sb.from('eq_eventos').select('*').eq('equipo_id', x.id).order('fecha', { ascending: false }).order('id', { ascending: false });
    if (!$('eqHist')) return; if (error) { B.innerHTML = '<div class="aviso nar">No se pudo leer el historial: ' + e(error.message) + '</div>'; return; }
    const ic = { MANTENIMIENTO: '🔧', CALIBRACION: '📏', CORRECTIVO: '🛠' };
    B.innerHTML = (data || []).length ? data.map(h => '<div class="eq-h">' + (ic[h.tipo] || '•') + ' <b>' + fd(h.fecha) + ' · ' + e(h.tipo.charAt(0) + h.tipo.slice(1).toLowerCase()) + '</b>' + (h.proveedor ? ' · ' + e(h.proveedor) : '') +
      (h.soporte_url ? ' · <a href="#" data-eqver="' + e(h.soporte_url) + '">📎 ' + (h.soporte_tipo === 'LISTADO' ? 'listado FO-CAL-13' : 'soporte') + '</a>' : ' · <span class="eq-fa">sin soporte</span>') +
      (h.nota ? '<br><span class="muted">' + e(h.nota) + '</span>' : '') + '<br><span class="muted" style="font-size:12px">Registró ' + e(h.por || '—') + ' · ' + e(fh(h.creado)) + '</span></div>').join('') : '<p class="muted">Todavía no hay mantenimientos ni calibraciones registrados.</p>';
    B.querySelectorAll('[data-eqver]').forEach(a => a.onclick = ev => { ev.preventDefault(); abrir(a.dataset.eqver); });
  }

  /* ── registrar mantenimiento / calibración / correctivo ── */
  function registrar(x, tipo) {
    const T = { MANTENIMIENTO: ['🔧', 'Registrar mantenimiento preventivo', 'Reporte o certificado del mantenimiento'], CALIBRACION: ['📏', 'Registrar calibración', 'Certificado de calibración'], CORRECTIVO: ['🛠', 'Registrar daño o arreglo (correctivo)', 'Reporte del arreglo (si hay)'] }[tipo];
    const D = document.createElement('div'); D.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:98;display:grid;place-items:center;padding:12px;overflow:auto'; document.body.appendChild(D);
    D.innerHTML = '<div class="card" style="max-width:520px;width:100%;margin:0"><h3 style="margin:0 0 4px">' + T[0] + ' ' + T[1] + '</h3><p class="muted" style="margin:0 0 8px">' + e(x.nombre) + ' · ' + e(x.codigo || '') + ' · Serie ' + e(x.serie || '—') + '</p>' +
      '<label for="eqRf">Fecha en que se hizo</label><input type="date" id="eqRf" value="' + hoy() + '" max="' + hoy() + '">' +
      '<label for="eqRp">Proveedor o quién lo hizo</label><input id="eqRp" maxlength="120" value="' + e(tipo === 'CORRECTIVO' ? '' : (x.proveedor_mant || PROV_DEF)) + '">' +
      '<label style="margin-top:8px">' + T[2] + '</label><div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn" style="cursor:pointer;margin:0">📷 Tomar foto<input type="file" id="eqRc" accept="image/*" capture="environment" style="display:none"></label><label class="btn sec" style="cursor:pointer;margin:0">📄 Subir PDF o imagen<input type="file" id="eqRa" accept="image/*,application/pdf" style="display:none"></label></div><div id="eqRadj" class="muted" style="margin:6px 0;font-size:13px">Sin archivo.</div>' +
      '<label for="eqRu">…o pegue el enlace de Drive del certificado</label><input id="eqRu" placeholder="https://drive.google.com/…" inputmode="url">' +
      '<label for="eqRn">Nota (opcional)</label><textarea id="eqRn" rows="2" maxlength="400" placeholder="' + (tipo === 'CORRECTIVO' ? 'Qué se dañó y qué se le hizo' : 'Ej.: número de certificado o remisión') + '"></textarea><div id="eqRm"></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="eqRok">💾 Guardar</button><button class="btn sec" id="eqRno">Cancelar</button></div></div>';
    let arch = null; const tomar = inp => { const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return; arch = f; $('eqRadj').innerHTML = '✔ Listo para subir: <b>' + e(f.name || 'foto') + '</b> (' + Math.round(f.size / 1024) + ' KB)'; };
    $('eqRc').onchange = () => tomar($('eqRc')); $('eqRa').onchange = () => tomar($('eqRa'));
    $('eqRno').onclick = () => D.remove();
    $('eqRok').onclick = async () => {
      const f = $('eqRf').value, u = $('eqRu').value.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || f > hoy()) return msg('eqRm', 'Escoja la fecha (no puede ser futura).', 'mal');
      if (u && !/^https?:\/\//.test(u)) return msg('eqRm', 'El enlace debe empezar por https://', 'mal');
      if (!arch && !u && tipo !== 'CORRECTIVO' && !confirm('Sin el reporte o certificado el equipo sigue en rojo (sin soporte).\n\n¿Guardar así de todas formas?')) return;
      $('eqRok').disabled = true; msg('eqRm', '⏳ Guardando…', 'info');
      try {
        let sop = u || null, st = u ? 'ENLACE' : null; if (arch) { const r = await subir(arch, x.id, tipo.toLowerCase()); sop = r.ruta; st = /pdf/.test(r.tipo) ? 'PDF' : 'FOTO'; }
        const { error } = await sb.from('eq_eventos').insert({ equipo_id: x.id, fecha: f, tipo, proveedor: $('eqRp').value.trim() || null, soporte_url: sop, soporte_tipo: st, nota: $('eqRn').value.trim() || null, por: YO.nombre });
        if (error) throw error;
        D.remove(); toast('✅ ' + (tipo === 'CORRECTIVO' ? 'Correctivo registrado' : (tipo === 'CALIBRACION' ? 'Calibración registrada' : 'Mantenimiento registrado') + (sop ? ' con su soporte' : ': falta subir el soporte')), 5000); await cargar(); ficha(x.id);
      } catch (er) { $('eqRok').disabled = false; msg('eqRm', 'No se guardó: ' + e(er.message || er), 'mal'); }
    };
  }

  /* ── equipo nuevo ── */
  async function nuevo() {
    const nom = (prompt('Nombre del equipo nuevo (ej.: Doppler fetal):', '') || '').trim(); if (!nom) return;
    const { data, error } = await sb.from('eq_equipos').insert({ nombre: nom, frecuencia_mant: 12, actualizado_por: YO.nombre }).select('id').single();
    if (error) return toast('No se creó: ' + error.message, 7000);
    toast('✅ Equipo creado: complete sus datos y tómele la foto'); await cargar(); lista(); ficha(data.id);
  }

  /* ═════════ ENTRADAS ═════════ */
  /* cuadro del inicio (Lina, Erika y gerencia) */
  window.eqBoton = rol => {
    if (!ROLES.test(String(rol || rolVisto()))) return '';
    setTimeout(async () => { const n = await window.eqContar(), b = document.querySelector('[data-czeq] small'), bd = document.querySelector('[data-czeq] .bd');
      if (b) b.textContent = n ? n + ' pendientes de foto o datos · mantenimiento y calibración' : 'Hojas de vida, fotos, mantenimiento y calibración';
      if (bd) { bd.textContent = n || ''; bd.style.display = n ? '' : 'none'; } }, 900);
    return '<button class="cz-m a" data-ico="🩺" data-czeq="1" onclick="eqVista()"><span class="bd" style="display:none"></span><span class="ic">🩺</span><b>Equipos biomédicos</b><small>Hojas de vida, fotos, mantenimiento y calibración</small></button>';
  };
  /* renglón «Dotación» de los 7 estándares en Calidad */
  window.eqBotonCalidad = () => {
    const L = S.L, t = L.length ? completos(L) + ' de ' + L.filter(x => x.estado !== 'DADO DE BAJA').length + ' equipos completos' : 'hojas de vida, fotos, mantenimiento y calibración';
    if (!L.length && !S.cargando) { S.cargando = true; cargar().then(() => { S.cargando = false; document.querySelectorAll('[data-eqcal] small').forEach(s => { s.textContent = completos(S.L) + ' de ' + S.L.filter(x => x.estado !== 'DADO DE BAJA').length + ' equipos completos · toque para ver la lista'; }); }, () => { S.cargando = false; }); }
    return '<div class="ha-tk amar" data-eqcal="1"><span class="ha-ck">🩺</span><div class="ha-tt"><b>Equipos biomédicos</b> · lista de los equipos con su hoja de vida, foto, mantenimiento y calibración<small>' + e(t) + '</small><div class="ha-ac"><button class="btn peq" onclick="eqVista()">🩺 Abrir equipos biomédicos</button></div></div></div>';
  };
  /* enlace directo …/ami360/#equipos (las evidencias de Calidad apuntan aquí) */
  (function () { if (location.hash !== '#equipos') return; let n = 0; const t = setInterval(() => { n++; if (typeof YO !== 'undefined' && YO && YO.rol) { clearInterval(t); window.eqVista(); } else if (n > 120) clearInterval(t); }, 1000); })();
})();
