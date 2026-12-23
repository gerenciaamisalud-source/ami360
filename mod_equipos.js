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
   Usa del index: sb, YO, $, esc, toast.
   v313 (23 dic 2026) · Inventario de la clínica: sede (lista), ubicación (consultorio), estado operativo (EN USO / EN
   REPARACIÓN / FUERA DE SERVICIO / DADO DE BAJA), ¿requiere calibración? y su frecuencia, ¿requiere mantenimiento? y su
   frecuencia, próxima calibración y próximo mantenimiento calculados, valor estimado de mercado con su fuente (solo gerencia lo
   cambia; lo frena también la base), valor de compra, «📎 Subir factura de compra» y «📘 Subir manual» (foto o PDF, carpeta
   equipos/<id>/factura_* y manual_*). Vistas nuevas: «📋 Inventario de la clínica» (totales por sede y servicio, Excel) y
   «🗓️ Cronograma 2027» (imprimible con membrete). Aviso de los equipos que vencen en 30 días. Base: columnas nuevas en
   ami360.eq_equipos, disparador eq_tg_v311 y vista eq_equipos_v (sobre la copia eq_equipos_v307). */
(function () {
  const e = s => esc(String(s == null ? '' : s));
  const ROLES = /^(LABORATORIO|CALIDAD|GERENCIA)$/;
  const rolVisto = () => String((window.czVistaRol && window.czVistaRol()) || (YO && YO.rol) || '');
  const puede = () => !!(YO && ROLES.test(YO.rol)) && !(window.czVista && window.czVista());
  const SEM = { VERDE: ['#13a37f', '🟢', 'Al día'], AMBAR: ['#d99a0b', '🟡', 'Por completar'], ROJO: ['#c0392b', '🔴', 'Vencido o sin soporte'], GRIS: ['#8a9a96', '⚪', 'Fuera de servicio o dado de baja'] };
  const SEDES = ['01 · Sede principal', '02 · Farma Lab Estetics', 'Droguería · Cra 4 # 6-28 int. 1'];
  const EST_OP = ['EN USO', 'EN REPARACIÓN', 'FUERA DE SERVICIO', 'DADO DE BAJA'];
  const esGer = () => !!(YO && YO.rol === 'GERENCIA') && !(window.czVista && window.czVista());
  const inactivo = x => /^(DADO DE BAJA|FUERA DE SERVICIO)$/.test(x.estado_operativo || x.estado || '');
  const pesos = n => n == null || n === '' || isNaN(n) ? '—' : '$' + Math.round(+n).toLocaleString('es-CO');
  const proxM = x => x.prox_mantenimiento || (x.req_mantenimiento === false ? null : x.proximo_mant);
  const proxC = x => x.prox_calibracion || (x.requiere_calibracion ? x.proxima_calib : null);
  const enDias = (f, d) => { if (!f) return false; const h = hoy(), lim = new Date(new Date(h + 'T12:00:00').getTime() + d * 864e5).toISOString().slice(0, 10); return f >= h && f <= lim; };
  const vence30 = x => !inactivo(x) && (enDias(proxM(x), 30) || enDias(proxC(x), 30));
  const urlDeTexto = t => { const m = String(t || '').match(/https?:\/\/\S+/g); return m || []; };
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
  /* v311 · equipos con mantenimiento o calibración que vencen en los próximos 30 días */
  window.eqVencen30 = async () => { try { return (S.L.length ? S.L : await cargar()).filter(vence30).length; } catch (x) { return 0; } };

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
      '.eq-bt .btn,.eq-bt label.btn{margin:0}@media(max-width:600px){#eqDlg{padding:0}#eqDlg .eq-w{border-radius:0;min-height:100vh;padding:12px 10px 30px}.eq-top h2{font-size:19px}.eq-bt .btn,.eq-bt label.btn{flex:1 1 100%;text-align:center}}' +
      /* v311 · inventario */
      '.eq-tw{overflow:auto;background:#fff;border:1.5px solid #dcece6;border-radius:14px;margin:8px 0}.eq-tb{border-collapse:collapse;width:100%;font-size:12.5px}.eq-tb th,.eq-tb td{border-bottom:1px solid #e6efec;padding:6px 7px;text-align:left;vertical-align:top}' +
      '.eq-tb th{background:#eef6f3;position:sticky;top:0;color:#1d3a33;white-space:nowrap}.eq-tb td.n,.eq-tb th.n{text-align:right;white-space:nowrap}.eq-tb tr[data-eqinv]{cursor:pointer}.eq-tb tr[data-eqinv]:hover{background:#f3faf7}' +
      '.eq-tot{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px}.eq-tot table{font-size:12.5px}.eq-av{background:#fff8e6;border:1.5px solid #f1d58a;border-radius:14px;padding:8px 12px;margin:8px 0;font-size:13.5px}' +
      '.eq-val{background:#f3f0fb;border:1.5px solid #d8cdf2;border-radius:14px;padding:10px 12px;margin:10px 0}.eq-val a{word-break:break-all}' +
      '@media(max-width:600px){.eq-tb{font-size:11.5px}.eq-tb .m{display:none}}';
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
      (!q || [x.codigo, x.nombre, x.marca, x.modelo, x.serie, x.servicio, x.ubicacion, x.sede].join(' ').toLowerCase().indexOf(q) >= 0));
  }
  function lista() {
    const D = $('eqDlg'); if (!D) return; S.inv = false; const L = S.L, act = L.filter(x => x.estado !== 'DADO DE BAJA');
    const n = k => L.filter(x => x.semaforo === k).length, sinFoto = act.filter(x => !x.foto).length;
    const servs = [...new Set(L.map(x => x.servicio || 'Sin servicio'))].sort(), v30 = L.filter(vence30);
    D.innerHTML = '<div class="eq-w"><div class="eq-top"><h2>🩺 Equipos biomédicos</h2><span style="display:flex;gap:6px;flex-wrap:wrap">' + (puede() ? '<button class="btn sec peq" id="eqNuevo">＋ Equipo nuevo</button>' : '') + '<button class="btn sec peq" id="eqInv">📋 Inventario de la clínica</button><button class="btn sec peq" id="eqCron">🗓️ Cronograma 2027</button><button class="btn sec peq" id="eqX">✖ Cerrar</button></span></div>' +
      '<p class="muted" style="margin:6px 0 0;font-size:13px">Visita de habilitación · estándar de Dotación. Toque un equipo para ver su ficha, tomarle la foto y completar lo que le falta.</p>' +
      (v30.length ? '<div class="eq-av">⏰ <b>' + v30.length + ' equipo' + (v30.length > 1 ? 's' : '') + ' vence' + (v30.length > 1 ? 'n' : '') + ' en los próximos 30 días:</b> ' + v30.slice(0, 8).map(x => e(x.nombre) + ' (' + e(x.codigo || '') + ')').join(', ') + (v30.length > 8 ? ' y ' + (v30.length - 8) + ' más' : '') + '</div>' : '') +
      '<div class="eq-k"><div style="border-color:#b7e2d1"><b style="color:#0f6f5c">' + completos(L) + ' de ' + act.length + '</b><small>completos (verde)</small></div>' +
      '<div><b style="color:#c0392b">' + n('ROJO') + '</b><small>🔴 vencidos o sin soporte</small></div><div><b style="color:#d99a0b">' + n('AMBAR') + '</b><small>🟡 por completar</small></div>' +
      '<div><b style="color:#1c5d93">' + sinFoto + '</b><small>📷 sin foto</small></div><div><b style="color:#6a3fb0">' + pendFotoDatos(L) + '</b><small>con datos o foto pendientes</small></div></div>' +
      '<div class="eq-f" id="eqServ"></div><div class="eq-f" style="align-items:center"><button type="button" class="chip' + (S.pend ? ' on' : '') + '" id="eqPend">⚠ Solo pendientes</button>' +
      '<input id="eqQ" placeholder="Buscar: nombre, marca, serie…" value="' + e(S.q) + '" style="flex:1;min-width:180px;margin:0" aria-label="Buscar equipo"></div><div id="eqLis"></div></div>';
    $('eqX').onclick = cerrar; if ($('eqNuevo')) $('eqNuevo').onclick = nuevo;
    $('eqInv').onclick = inventario; $('eqCron').onclick = cronograma;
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
        '<small>' + e(x.servicio || 'Sin servicio') + (x.ubicacion ? ' · ' + e(x.ubicacion) : '') + ((x.estado_operativo || 'EN USO') !== 'EN USO' ? ' · <b style="color:#c0392b">' + e(x.estado_operativo) + '</b>' : (x.estado !== 'OPERATIVO' && !x.estado_operativo ? ' · <b style="color:#c0392b">' + e(x.estado) + '</b>' : '')) + ' · Mant. ' + fd(proxM(x)) + (x.requiere_calibracion ? ' · Calib. ' + fd(proxC(x)) : ' · sin calibración') + (x.factura_compra_url ? ' · 📎' : '') + (x.manual_url ? ' · 📘' : '') + '</small>' +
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
    const ubis = [...new Set(S.L.map(z => z.ubicacion).filter(Boolean))].sort();
    const pm = proxM(x), pc = proxC(x);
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
      '<div class="card" style="margin:0;padding:10px 12px"><b>Mantenimiento preventivo</b><br>Último: <b>' + fd(x.ultimo_mant) + '</b> · Próximo: <b style="color:' + (pm && pm >= hoy() ? (enDias(pm, 30) ? '#d99a0b' : '#0f6f5c') : '#c0392b') + '">' + fd(pm) + '</b>' + (x.req_mantenimiento === false ? ' <span class="muted">(marcado como «no requiere»)</span>' : '') + '<br><span class="muted" style="font-size:12.5px">Cada ' + e(x.frecuencia_mant || '—') + ' meses' + (x.proveedor_mant ? ' · ' + e(x.proveedor_mant) : '') + '</span>' + (x.cert_mant_url ? '<br><a href="#" data-eqver="' + e(x.cert_mant_url) + '">📎 Ver soporte</a>' : '<br><span class="eq-fa" style="font-size:12.5px">Sin soporte</span>') + (P ? '<div style="margin-top:8px"><button class="btn peq" data-eqreg="MANTENIMIENTO">＋ Registrar mantenimiento</button></div>' : '') + '</div>' +
      '<div class="card" style="margin:0;padding:10px 12px"><b>Calibración</b>' + (x.requiere_calibracion ? '<br>Última: <b>' + fd(x.ultima_calib) + '</b> · Próxima: <b style="color:' + (pc && pc >= hoy() ? (enDias(pc, 30) ? '#d99a0b' : '#0f6f5c') : '#c0392b') + '">' + fd(pc) + '</b><br><span class="muted" style="font-size:12.5px">Cada ' + e(x.frecuencia_calib || 12) + ' meses</span>' + (x.cert_calib_url ? '<br><a href="#" data-eqver="' + e(x.cert_calib_url) + '">📎 Ver certificado</a>' : '<br><span class="eq-fa" style="font-size:12.5px">Sin certificado</span>') : '<br><span class="muted">No requiere calibración (solo mantenimiento).</span>') + (P ? '<div style="margin-top:8px"><button class="btn peq" data-eqreg="CALIBRACION">＋ Registrar calibración</button></div>' : '') + '</div></div>' +
      (P ? '<div class="eq-bt"><button class="btn sec peq" data-eqreg="CORRECTIVO">🛠 Registrar un daño o arreglo (correctivo)</button></div>' : '') +
      (x.notas ? '<div class="aviso info" style="margin:10px 0"><b>Notas:</b> ' + e(x.notas) + '</div>' : '') +
      '<h3 style="margin:14px 0 6px">📋 Datos del equipo</h3><div class="eq-gr">' +
      campo('nombre', 'Nombre del equipo', x.nombre) + campo('marca', 'Marca', x.marca) + campo('modelo', 'Modelo', x.modelo) + campo('serie', 'Serie (o NO TIENE)', x.serie) +
      sel('sede', 'Sede', [['', '— Escoja —']].concat(SEDES.concat(x.sede && SEDES.indexOf(x.sede) < 0 ? [x.sede] : []).map(v => [v, v])), x.sede || '') +
      '<label>Servicio<input data-eqc="servicio" list="eqServL" value="' + e(x.servicio || '') + '"' + (P ? '' : ' disabled') + '><datalist id="eqServL">' + servs.map(v => '<option value="' + e(v) + '">').join('') + '</datalist></label>' +
      '<label>Ubicación (consultorio exacto)<input data-eqc="ubicacion" list="eqUbiL" placeholder="Ej.: Consultorio 2" value="' + e(x.ubicacion || '') + '"' + (P ? '' : ' disabled') + '><datalist id="eqUbiL">' + ubis.map(v => '<option value="' + e(v) + '">').join('') + '</datalist></label>' +
      sel('estado_operativo', 'Estado operativo', EST_OP.map(v => [v, v.charAt(0) + v.slice(1).toLowerCase()]), x.estado_operativo || (x.estado === 'OPERATIVO' ? 'EN USO' : x.estado) || 'EN USO') +
      sel('riesgo', 'Clasificación de riesgo', [['', '— Escoja —']].concat(RIESGOS.map(r => [r, 'Clase ' + r])), x.riesgo) +
      campo('invima', 'Registro INVIMA', x.invima) + sel('invima_aplica', '¿Requiere registro INVIMA?', [['true', 'Sí'], ['false', 'No aplica']], String(x.invima_aplica !== false)) +
      sel('requiere_calibracion', '¿Requiere calibración?', [['true', 'Sí'], ['false', 'No']], String(!!x.requiere_calibracion)) + campo('frecuencia_calib', 'Calibración cada (meses)', x.frecuencia_calib || 12, ' type="number" min="1" max="60" inputmode="numeric"') +
      sel('req_mantenimiento', '¿Requiere mantenimiento preventivo?', [['true', 'Sí'], ['false', 'No']], String(x.req_mantenimiento !== false)) + campo('frecuencia_mant', 'Mantenimiento cada (meses)', x.frecuencia_mant, ' type="number" min="1" max="60" inputmode="numeric"') +
      '</div>' + (x.calib_criterio ? '<p class="muted" style="font-size:12px;margin:4px 0 0">ℹ️ ' + e(x.calib_criterio) + '</p>' : '') +
      '<h3 style="margin:14px 0 6px">🧾 Proveedor, factura y manual</h3><div class="eq-gr">' + campo('proveedor', 'Proveedor o representante', x.proveedor) +
      campo('valor_compra', 'Valor de compra (lo que dice la factura)', x.valor_compra == null ? '' : Math.round(x.valor_compra), ' type="number" min="0" step="1" inputmode="numeric"') + '</div>' +
      '<div class="eq-bt">' + (x.factura_compra_url ? '<button class="btn sec" data-eqdoc="' + e(x.factura_compra_url) + '">📎 Ver factura</button>' : '<span class="muted" style="align-self:center;font-size:13px">Sin factura de compra.</span>') +
      (P ? '<label class="btn sec" style="cursor:pointer">📎 ' + (x.factura_compra_url ? 'Reemplazar factura' : 'Subir factura de compra') + '<input type="file" id="eqFacIn" accept="image/*,application/pdf" style="display:none"></label>' : '') + '</div>' +
      '<div class="eq-bt">' + (x.manual_url ? '<button class="btn sec" data-eqdoc="' + e(x.manual_url) + '">📘 Ver manual' + (x.manual_fuente === 'INTERNET' ? ' (internet)' : '') + '</button>' : '<span class="muted" style="align-self:center;font-size:13px">Sin manual.</span>') +
      (P ? '<label class="btn sec" style="cursor:pointer">📘 ' + (x.manual_url ? 'Reemplazar manual' : 'Subir manual') + '<input type="file" id="eqManIn" accept="image/*,application/pdf" style="display:none"></label>' : '') + '</div>' +
      '<div class="eq-val"><b>💲 Valor estimado de mercado:</b> ' + pesos(x.valor_estimado) + (x.valor_rango ? ' <span class="muted">(rango ' + e(x.valor_rango) + ')</span>' : '') + (x.valor_fecha ? ' <span class="muted">· ' + fd(x.valor_fecha) + '</span>' : '') +
      (x.precio_pendiente ? ' <b style="color:#a3431b">· precio pendiente</b>' : '') +
      (x.valor_fuente ? '<br><span class="muted" style="font-size:12.5px">Fuente: ' + e(String(x.valor_fuente).replace(/https?:\/\/\S+/g, '').trim()) + '</span>' + urlDeTexto(x.valor_fuente).map((u, i) => ' <a href="' + e(u) + '" target="_blank" rel="noopener">🔗 enlace' + (i ? ' ' + (i + 1) : '') + '</a>').join('') : '') +
      (esGer() ? '<div class="eq-gr" style="margin-top:6px">' + campo('valor_estimado', 'Valor estimado (solo gerencia)', x.valor_estimado == null ? '' : Math.round(x.valor_estimado), ' type="number" min="0" step="1" inputmode="numeric"') + campo('valor_fuente', 'Fuente o enlace del precio', x.valor_fuente) + '</div>' : '<br><span class="muted" style="font-size:12px">Este valor lo cambia solo gerencia.</span>') + '</div>' +
      (P ? '<div id="eqDm"></div><div class="eq-bt"><button class="btn" id="eqGuardar">💾 Guardar los datos</button></div>' : '<p class="muted">Solo laboratorio, calidad y gerencia pueden cambiar los datos.</p>') +
      '<h3 style="margin:16px 0 6px">🗂 Historial</h3><div id="eqHist"><p class="muted">Cargando…</p></div></div>';
    $('eqFx').onclick = () => { F.remove(); const D = $('eqDlg'), y = D ? D.scrollTop : 0; (S.inv ? inventario : lista)(); if ($('eqDlg')) $('eqDlg').scrollTop = y; };
    if ($('eqHv')) $('eqHv').onclick = () => window.open(x.hoja_vida_url, '_blank', 'noopener');
    if ($('eqCarp')) $('eqCarp').onclick = () => window.open(x.carpeta_url, '_blank', 'noopener');
    if (x.foto) urlDe(x.foto).then(u => { const im = $('eqImg'); if (im) { im.src = u; im.style.cursor = 'zoom-in'; im.onclick = () => window.open(u, '_blank'); } }, () => { const im = $('eqImg'); if (im) im.alt = 'No se pudo cargar la foto'; });
    if ($('eqFotoIn')) $('eqFotoIn').onchange = () => fotoTomar(id, $('eqFotoIn'), () => ficha(id));
    F.querySelectorAll('[data-eqver]').forEach(a => a.onclick = ev => { ev.preventDefault(); abrir(a.dataset.eqver); });
    F.querySelectorAll('[data-eqreg]').forEach(b => b.onclick = () => registrar(x, b.dataset.eqreg));
    if ($('eqGuardar')) $('eqGuardar').onclick = () => guardar(x);
    F.querySelectorAll('[data-eqdoc]').forEach(b => b.onclick = () => abrir(b.dataset.eqdoc));
    if ($('eqFacIn')) $('eqFacIn').onchange = () => docSubir(x, $('eqFacIn'), 'factura');
    if ($('eqManIn')) $('eqManIn').onchange = () => docSubir(x, $('eqManIn'), 'manual');
    F.scrollTop = 0; historial(x);
  }
  async function guardar(x) {
    const F = $('eqFicha'), v = {}; F.querySelectorAll('[data-eqc]').forEach(i => { v[i.dataset.eqc] = i.value.trim(); });
    if (!v.nombre) return msg('eqDm', 'El nombre del equipo no puede quedar vacío.', 'mal');
    const c = { nombre: v.nombre, marca: v.marca || null, modelo: v.modelo || null, serie: v.serie || null, servicio: v.servicio || null, sede: v.sede || null, riesgo: v.riesgo || null,
      invima: v.invima || null, invima_aplica: v.invima_aplica !== 'false', proveedor: v.proveedor || null, frecuencia_mant: v.frecuencia_mant ? Math.max(1, Math.min(60, parseInt(v.frecuencia_mant, 10) || 12)) : null,
      requiere_calibracion: v.requiere_calibracion === 'true' };
    /* v311 · estado operativo (el disparador de la base pone «estado» de v307 a juego), ubicación, frecuencias y valores */
    const mes = t => t ? Math.max(1, Math.min(60, parseInt(t, 10) || 12)) : null, num = t => t === '' || t == null ? null : Math.max(0, Math.round(+String(t).replace(/[^\d.]/g, '')) || 0);
    const eo = EST_OP.indexOf(v.estado_operativo) >= 0 ? v.estado_operativo : 'EN USO';
    Object.assign(c, { estado_operativo: eo, ubicacion: v.ubicacion || null, frecuencia_calib: mes(v.frecuencia_calib) || 12, req_mantenimiento: v.req_mantenimiento !== 'false', valor_compra: num(v.valor_compra) });
    if (esGer() && 'valor_estimado' in v) { c.valor_estimado = num(v.valor_estimado); c.valor_fuente = v.valor_fuente || null; if (c.valor_estimado !== (x.valor_estimado == null ? null : Math.round(x.valor_estimado))) c.valor_fecha = hoy(); }
    const veTiene = c.valor_estimado !== undefined ? c.valor_estimado != null : x.valor_estimado != null;
    if (veTiene) c.precio_pendiente = false;
    else if ((c.marca || '') !== (x.marca || '') || (c.modelo || '') !== (x.modelo || '')) { if (c.marca || c.modelo) c.precio_pendiente = true; }
    if (eo === 'DADO DE BAJA' && (x.estado_operativo || x.estado) !== 'DADO DE BAJA' && !confirm('¿Dar de baja este equipo? Sigue en la lista (en gris) con su historial.')) return;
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

  /* ── v311 · factura de compra y manual (foto o PDF → mensajes/equipos/<id>/factura_* o manual_*) ── */
  async function docSubir(x, inp, tipo) {
    const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
    const col = tipo === 'factura' ? 'factura_compra_url' : 'manual_url', nom = tipo === 'factura' ? 'la factura de compra' : 'el manual';
    if (x[col] && !confirm('Este equipo ya tiene ' + nom + '. ¿Reemplazarlo por el archivo nuevo?')) return;
    toast('⏳ Subiendo ' + nom + '…', 2500);
    try {
      const r = await subir(f, x.id, tipo), c = {}; c[col] = r.ruta; if (tipo === 'manual') c.manual_fuente = 'SUBIDO';
      const { error } = await sb.from('eq_equipos').update(c).eq('id', x.id); if (error) throw error;
      toast('✅ ' + (tipo === 'factura' ? 'Factura guardada. Escriba el valor de compra y guarde.' : 'Manual guardado'), 5000); await cargar(); ficha(x.id);
      if (tipo === 'factura') setTimeout(() => { const i = document.querySelector('#eqFicha [data-eqc="valor_compra"]'); if (i && !i.value) { i.focus(); i.scrollIntoView({ block: 'center' }); } }, 300);
    } catch (er) { toast('No se guardó ' + nom + ': ' + (er.message || er), 7000); }
  }

  /* ═════════ v311 · INVENTARIO DE LA CLÍNICA ═════════ */
  const inv = { sede: 'TODAS', serv: 'TODOS' };
  function filasInv() { return S.L.filter(x => (inv.sede === 'TODAS' || (x.sede || 'Sin sede') === inv.sede) && (inv.serv === 'TODOS' || (x.servicio || 'Sin servicio') === inv.serv)); }
  function totales(L, k, def) { const o = {}; L.forEach(x => { const g = x[k] || def; o[g] = o[g] || { n: 0, est: 0, com: 0 }; o[g].n++; o[g].est += +x.valor_estimado || 0; o[g].com += +x.valor_compra || 0; }); return Object.keys(o).sort().map(g => [g, o[g]]); }
  function inventario() {
    const D = $('eqDlg'); if (!D) return; S.inv = true;
    const sedes = [...new Set(S.L.map(x => x.sede || 'Sin sede'))].sort(), servs = [...new Set(S.L.map(x => x.servicio || 'Sin servicio'))].sort();
    D.innerHTML = '<div class="eq-w"><div class="eq-top"><h2>📋 Inventario de la clínica</h2><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sec peq" id="eqXls">⬇️ Descargar Excel</button><button class="btn sec peq" id="eqCron2">🗓️ Cronograma 2027</button><button class="btn sec peq" id="eqVolver">⬅ Volver a la lista</button></span></div>' +
      '<p class="muted" style="margin:6px 0 0;font-size:13px">Todos los equipos biomédicos con su sede, servicio, ubicación, estado y valor. El valor estimado es de mercado (referencia); el de compra sale de la factura. 📎 = tiene factura · 📘 = tiene manual. Toque un equipo para abrir su ficha.</p>' +
      '<div class="eq-f" id="eqInvSede"></div><div class="eq-f" id="eqInvServ"></div><div id="eqInvB"></div></div>';
    $('eqVolver').onclick = lista; $('eqXls').onclick = excel; $('eqCron2').onclick = cronograma;
    chips('eqInvSede', [['TODAS', 'Todas las sedes']].concat(sedes.map(s => [s, s])), inv.sede, k => { inv.sede = k; pintarInv(); });
    chips('eqInvServ', [['TODOS', 'Todos los servicios']].concat(servs.map(s => [s, s])), inv.serv, k => { inv.serv = k; pintarInv(); });
    pintarInv();
  }
  function pintarInv() {
    const B = $('eqInvB'); if (!B) return; const L = filasInv();
    const tEst = L.reduce((a, x) => a + (+x.valor_estimado || 0), 0), tCom = L.reduce((a, x) => a + (+x.valor_compra || 0), 0), sinV = L.filter(x => x.valor_estimado == null).length;
    const tabTot = (tit, rows) => '<div class="eq-tw" style="margin:0"><table class="eq-tb"><tr><th>' + tit + '</th><th class="n">Equipos</th><th class="n">Valor estimado</th><th class="n">Valor de compra</th></tr>' +
      rows.map(([g, o]) => '<tr><td>' + e(g) + '</td><td class="n">' + o.n + '</td><td class="n">' + pesos(o.est) + '</td><td class="n">' + (o.com ? pesos(o.com) : '—') + '</td></tr>').join('') + '</table></div>';
    B.innerHTML = '<div class="eq-k"><div><b style="color:#0f6f5c">' + L.length + '</b><small>equipos en la vista</small></div><div><b style="color:#6a3fb0">' + pesos(tEst) + '</b><small>valor estimado total</small></div><div><b style="color:#1c5d93">' + (tCom ? pesos(tCom) : '—') + '</b><small>valor de compra (con factura)</small></div>' +
      '<div><b style="color:#a3431b">' + sinV + '</b><small>sin valor estimado</small></div></div>' +
      '<div class="eq-tot">' + tabTot('Sede', totales(L, 'sede', 'Sin sede')) + tabTot('Servicio', totales(L, 'servicio', 'Sin servicio')) + '</div>' +
      '<div class="eq-tw"><table class="eq-tb"><tr><th>Código</th><th>Equipo</th><th class="m">Marca · modelo · serie</th><th class="m">Sede</th><th>Servicio</th><th class="m">Ubicación</th><th>Estado</th><th>⚑</th><th class="m">Próx. calibración</th><th class="m">Próx. mantenimiento</th><th class="n">Valor estimado</th><th class="n m">Valor compra</th></tr>' +
      L.map(x => { const s = SEM[x.semaforo] || SEM.ROJO; return '<tr data-eqinv="' + x.id + '"><td>' + e(x.codigo || '') + '</td><td><b>' + e(x.nombre) + '</b>' + (x.factura_compra_url ? ' 📎' : '') + (x.manual_url ? ' 📘' : '') + '</td><td class="m">' + e([x.marca, x.modelo].filter(Boolean).join(' · ') || '—') + '<br><span class="muted">Serie ' + e(x.serie || '—') + '</span></td>' +
        '<td class="m">' + e(x.sede || '—') + '</td><td>' + e(x.servicio || '—') + '</td><td class="m">' + e(x.ubicacion || '—') + '</td><td>' + e((x.estado_operativo || 'EN USO').toLowerCase()) + '</td><td title="' + e(s[2]) + '">' + s[1] + '</td>' +
        '<td class="m">' + (x.requiere_calibracion ? fd(proxC(x)) : 'No requiere') + '</td><td class="m">' + (x.req_mantenimiento === false ? 'No requiere' : fd(proxM(x))) + '</td><td class="n">' + pesos(x.valor_estimado) + (x.precio_pendiente ? '<br><span class="eq-fa" style="font-size:11px">pendiente</span>' : '') + '</td><td class="n m">' + (x.valor_compra != null ? pesos(x.valor_compra) : '—') + '</td></tr>'; }).join('') +
      '<tr><td colspan="10"><b>Total general</b></td><td class="n"><b>' + pesos(tEst) + '</b></td><td class="n m"><b>' + (tCom ? pesos(tCom) : '—') + '</b></td></tr></table></div>';
    B.querySelectorAll('[data-eqinv]').forEach(r => r.onclick = () => ficha(+r.dataset.eqinv));
  }
  function filasExcel() {
    return filasInv().map(x => ({ 'Código': x.codigo || '', 'Equipo': x.nombre || '', 'Marca': x.marca || '', 'Modelo': x.modelo || '', 'Serie': x.serie || '', 'Sede': x.sede || '', 'Servicio': x.servicio || '', 'Ubicación': x.ubicacion || '',
      'Estado operativo': x.estado_operativo || 'EN USO', 'Semáforo': (SEM[x.semaforo] || SEM.ROJO)[2], 'Riesgo': x.riesgo || '', 'Registro INVIMA': x.invima || '', 'Proveedor': x.proveedor || '',
      'Requiere calibración': x.requiere_calibracion ? 'Sí' : 'No', 'Próxima calibración': x.requiere_calibracion ? (proxC(x) || '') : '', 'Próximo mantenimiento': x.req_mantenimiento === false ? '' : (proxM(x) || ''),
      'Valor estimado (COP)': x.valor_estimado == null ? '' : Math.round(x.valor_estimado), 'Rango': x.valor_rango || '', 'Fuente del valor': x.valor_fuente || '', 'Valor de compra (COP)': x.valor_compra == null ? '' : Math.round(x.valor_compra),
      'Factura': x.factura_compra_url ? 'Sí' : 'No', 'Manual': x.manual_url ? 'Sí' : 'No' }));
  }
  function cargarXlsxEq() { return window.XLSX ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
  async function excel() {
    const F = filasExcel(), nom = 'Inventario_equipos_AMI_SALUD_' + hoy();
    try { await cargarXlsxEq(); const wb = XLSX.utils.book_new(), ws = XLSX.utils.json_to_sheet(F.length ? F : [{ Nota: 'Sin equipos' }]); XLSX.utils.book_append_sheet(wb, ws, 'Inventario'); XLSX.writeFile(wb, nom + '.xlsx'); toast('✅ Excel descargado'); return; } catch (x) { /* sin internet para la librería: va en CSV */ }
    const cols = Object.keys(F[0] || { Nota: '' }), q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [cols.map(q).join(';')].concat(F.map(r => cols.map(c => q(r[c])).join(';'))).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = nom + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('✅ Inventario descargado (CSV para Excel)');
  }

  /* ═════════ v311 · CRONOGRAMA DE MANTENIMIENTO Y CALIBRACIÓN 2027 (imprimible) ═════════ */
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const sumaMeses = (f, m) => { const d = new Date(f + 'T12:00:00'), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + m); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ult)); return d.toISOString().slice(0, 10); };
  function fechas2027(prox, frec, anio) { /* cada fecha del año a partir de la próxima; si ya está vencida va en enero */
    const out = [], ini = anio + '-01-01', fin = anio + '-12-31', fq = Math.max(1, +frec || 12);
    if (!prox) return [{ f: ini, venc: true, sinFecha: true }];
    let f = prox, venc = false; if (f < ini) { venc = true; out.push({ f: ini, venc: true, desde: prox }); f = sumaMeses(ini, fq); }
    let n = 0; while (f <= fin && n++ < 60) { if (f >= ini) out.push({ f, venc: false }); f = sumaMeses(f, fq); }
    return out;
  }
  function plan(anio) {
    const M = MESES.map(() => []);
    S.L.filter(x => !inactivo(x)).forEach(x => {
      if (x.req_mantenimiento !== false) fechas2027(proxM(x), x.frecuencia_mant || 12, anio).forEach(o => M[+o.f.slice(5, 7) - 1].push({ x, t: 'Mantenimiento preventivo', o }));
      if (x.requiere_calibracion) fechas2027(proxC(x), x.frecuencia_calib || 12, anio).forEach(o => M[+o.f.slice(5, 7) - 1].push({ x, t: 'Calibración', o }));
    });
    M.forEach(l => l.sort((a, b) => (a.o.f + a.x.codigo).localeCompare(b.o.f + b.x.codigo)));
    return M;
  }
  async function cfgMem() { try { const r = await sb.from('meta').select('valor').eq('clave', 'q_config').maybeSingle(); let v = r && r.data && r.data.valor; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (x) { v = {}; } } return v || {}; } catch (x) { return {}; } }
  async function cronograma() {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir el cronograma.');
    w.document.write('<p style="font-family:Arial">Preparando el cronograma…</p>');
    if (!S.L.length) { try { await cargar(); } catch (x) { w.close(); return toast('No se pudieron leer los equipos.'); } }
    const anio = 2027, M = plan(anio), c = await cfgMem(), logo = new URL('logo_ami.png', location.href).href;
    const inst = c.institucion || 'AMI SALUD I.P.S. S.A.S.', nit = c.nit || '901.164.275-0', dir = c.direccion || 'Carrera 4 # 6-23, Anserma, Caldas', tel = c.telefono || '311 362 0668 · 606 347 0173';
    const tot = M.reduce((a, l) => a + l.length, 0), nM = M.reduce((a, l) => a + l.filter(i => i.t[0] === 'M').length, 0);
    w.document.open(); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cronograma de mantenimiento y calibración ' + anio + '</title><style>@page{size:letter landscape;margin:12mm 10mm 16mm}body{font-family:Arial,Helvetica,sans-serif;color:#18322c;font-size:11.5px;margin:0}' +
      '.mem{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0f6f5c;padding-bottom:6px;margin-bottom:8px}.mem img{height:50px}.mem .t{flex:1}.mem .t b{font-size:15px;color:#0f6f5c;display:block}.mem .u{font-size:10px;letter-spacing:.12em;color:#0f6f5c;border:1px solid #0f6f5c;border-radius:4px;padding:3px 6px}' +
      'h1{font-size:16px;color:#0f6f5c;margin:4px 0 2px}h2{font-size:13px;color:#fff;background:#0f6f5c;margin:10px 0 0;padding:4px 8px;border-radius:4px 4px 0 0;page-break-after:avoid}table{border-collapse:collapse;width:100%;margin:0 0 4px}td,th{border:1px solid #bbb;padding:3px 5px;font-size:10.5px;text-align:left;vertical-align:top}th{background:#eef6f3}' +
      '.v{color:#c0392b;font-weight:700}.c{color:#6a3fb0;font-weight:700}.mt{color:#0f6f5c;font-weight:700}.pie{position:fixed;bottom:0;left:0;right:0;border-top:1px solid #0f6f5c;font-size:9px;color:#3f5752;text-align:center;padding-top:3px}.mes{page-break-inside:avoid}.fir{display:flex;gap:40px;margin-top:30px}.fir div{flex:1;border-top:1px solid #333;padding-top:4px;font-size:11px}.bar{position:sticky;top:0;background:#fff;padding:6px 0}@media print{.bar{display:none}}</style></head><body>' +
      '<div class="bar"><button onclick="print()">🖨️ Imprimir o guardar en PDF</button></div>' +
      '<div class="mem"><img src="' + logo + '" alt="" onerror="this.style.display=\'none\'"><div class="t"><b>' + esc(inst) + '</b>NIT ' + esc(nit) + ' · Sistema de Gestión de Calidad · Estándar de Dotación (Res. 3100/2019)</div><span class="u">USO INSTITUCIONAL</span></div>' +
      '<h1>Cronograma de mantenimiento preventivo y calibración de equipos biomédicos · año ' + anio + '</h1><p>Generado el ' + fd(hoy()) + ' desde AMI SALUD 360 · ' + tot + ' actividades (' + nM + ' mantenimientos y ' + (tot - nM) + ' calibraciones) para ' + S.L.filter(x => !inactivo(x)).length + ' equipos en uso. Proveedor habitual: ' + esc(PROV_DEF) + '. <span class="v">En rojo</span>: actividad vencida a 31/12/' + (anio - 1) + ', se programa en enero.</p>' +
      M.map((l, i) => '<div class="mes"><h2>' + MESES[i] + ' ' + anio + ' · ' + l.length + ' actividad' + (l.length === 1 ? '' : 'es') + '</h2>' + (l.length ? '<table><tr><th style="width:9%">Fecha</th><th style="width:7%">Código</th><th>Equipo</th><th>Marca · modelo · serie</th><th>Sede · servicio · ubicación</th><th style="width:15%">Actividad</th><th style="width:12%">Realizado (fecha y firma)</th></tr>' +
        l.map(it => '<tr><td>' + (it.o.venc ? '<span class="v">' + (it.o.sinFecha ? 'Sin fecha: programar' : 'Vencido (' + fd(it.o.desde) + ')') + '</span>' : fd(it.o.f)) + '</td><td>' + esc(it.x.codigo || '') + '</td><td>' + esc(it.x.nombre) + '</td><td>' + esc([it.x.marca, it.x.modelo].filter(Boolean).join(' · ') || '—') + ' · S/N ' + esc(it.x.serie || '—') + '</td><td>' + esc([it.x.sede, it.x.servicio, it.x.ubicacion].filter(Boolean).join(' · ')) + '</td><td class="' + (it.t[0] === 'C' ? 'c' : 'mt') + '">' + it.t + '</td><td></td></tr>').join('') + '</table>' : '<table><tr><td class="muted">Sin actividades programadas.</td></tr></table>') + '</div>').join('') +
      '<div class="fir"><div>Elaboró: Responsable de equipos biomédicos</div><div>Revisó: Jefe de calidad</div><div>Aprobó: Representante legal</div></div>' +
      '<div class="pie">' + esc(inst) + ' · NIT ' + esc(nit) + ' · ' + esc(dir) + ' · ' + esc(tel) + '</div></body></html>');
    w.document.close();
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
    setTimeout(async () => { const n = await window.eqContar(), v = S.L.filter(vence30).length /* v311 */, b = document.querySelector('[data-czeq] small'), bd = document.querySelector('[data-czeq] .bd');
      if (b) b.textContent = (v ? '⏰ ' + v + ' vence' + (v > 1 ? 'n' : '') + ' en 30 días · ' : '') + (n ? n + ' pendientes de foto o datos · mantenimiento y calibración' : 'Hojas de vida, fotos, mantenimiento y calibración');
      if (bd) { bd.textContent = n || ''; bd.style.display = n ? '' : 'none'; } }, 900);
    return '<button class="cz-m a" data-ico="🩺" data-czeq="1" onclick="eqVista()"><span class="bd" style="display:none"></span><span class="ic">🩺</span><b>Equipos biomédicos</b><small>Hojas de vida, fotos, mantenimiento y calibración</small></button>';
  };
  /* renglón «Dotación» de los 7 estándares en Calidad */
  window.eqBotonCalidad = () => {
    const L = S.L, v30 = L.filter(vence30).length, t = L.length ? completos(L) + ' de ' + L.filter(x => x.estado !== 'DADO DE BAJA').length + ' equipos completos' + (v30 ? ' · ⏰ ' + v30 + ' vence' + (v30 > 1 ? 'n' : '') + ' en 30 días' : '') : 'hojas de vida, fotos, mantenimiento y calibración';
    if (!L.length && !S.cargando) { S.cargando = true; cargar().then(() => { S.cargando = false; document.querySelectorAll('[data-eqcal] small').forEach(s => { const v = S.L.filter(vence30).length; s.textContent = completos(S.L) + ' de ' + S.L.filter(x => x.estado !== 'DADO DE BAJA').length + ' equipos completos' + (v ? ' · ⏰ ' + v + ' vence' + (v > 1 ? 'n' : '') + ' en 30 días' : '') + ' · toque para ver la lista'; }); }, () => { S.cargando = false; }); }
    return '<div class="ha-tk amar" data-eqcal="1"><span class="ha-ck">🩺</span><div class="ha-tt"><b>Equipos biomédicos</b> · lista de los equipos con su hoja de vida, foto, mantenimiento y calibración<small>' + e(t) + '</small><div class="ha-ac"><button class="btn peq" onclick="eqVista()">🩺 Abrir equipos biomédicos</button> <button class="btn sec peq" onclick="eqInventario()">📋 Inventario</button> <button class="btn sec peq" onclick="eqCronograma()">🗓️ Cronograma 2027</button></div></div></div>';
  };
  /* v311 · entradas directas al inventario y al cronograma */
  window.eqInventario = async () => { await window.eqVista(); if ($('eqDlg') && S.L.length) inventario(); };
  window.eqCronograma = () => cronograma();
  /* enlace directo …/ami360/#equipos (las evidencias de Calidad apuntan aquí) */
  (function () { if (location.hash !== '#equipos') return; let n = 0; const t = setInterval(() => { n++; if (typeof YO !== 'undefined' && YO && YO.rol) { clearInterval(t); window.eqVista(); } else if (n > 120) clearInterval(t); }, 1000); })();
})();
