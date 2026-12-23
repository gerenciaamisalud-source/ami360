/* AMI SALUD 360 Nube · TALENTO HUMANO PERSONA POR PERSONA (v314 · 23 dic 2026)
   - Calidad > Talento humano: primero la lista del personal con semáforo; al tocar una persona, su lista de chequeo
     de habilitación (documentos, vinculación, cursos, salud) con soporte, vencimiento, aprobar, N/A y «Pedir lo que falta».
   - Mi espacio: «Mis documentos de habilitación» (lo que falta, subir soporte → queda en revisión) y «Certificado laboral».
   - Regla de gerencia: a nadie se le bloquea el acceso por documentos. Solo el certificado NO se descarga si no está al día.
   - La firma del gerente NO está en este repositorio: la entrega la base (ami360.th_certificado) solo cuando corresponde.
   Tablas: ami360.th_req_cat, th_personas, th_req, th_certificados. RPC: th_lista, th_ficha, th_mi, th_req_subir, th_req_set, th_certificado. */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const fch = d => d ? new Date(d + (String(d).length === 10 ? 'T12:00:00' : '')).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const VINC = { LABORAL: 'Laboral', CONTRATISTA_EVENTO: 'Contratista por evento', SIN_CONTRATO: 'Sin contrato formal' };
  const EST = { CUMPLE: ['✔ Al día', '#13a37f', '#e8f7f1'], VENCIDO: ['⛔ Vencido', '#c0392b', '#fdecea'], FALTA: ['✖ Falta', '#d64545', '#fdecea'], REVISAR: ['⏳ En revisión', '#b7791f', '#fff7e6'], NA: ['— No aplica', '#7b8b87', '#f1f4f3'] };
  const GRUPOS = ['Documentos', 'Vinculación', 'Cursos', 'Salud'];
  const S = { L: [], F: 'TODOS', cargando: false };
  const pct = r => r && r.total ? Math.round(100 * r.cumple / r.total) : 0;
  const sem = r => !r || !r.total ? 'gris' : (r.vencido || (r.falta && pct(r) < 60)) ? 'rojo' : (r.falta || r.revisar || r.por_vencer) ? 'amar' : 'verde';
  const COL = { verde: '#13a37f', amar: '#e3a21a', rojo: '#d64545', gris: '#b8c6c2' };
  const enVista = () => !!window.CZ_VISTA;

  function estilos() {
    if ($('thpCss')) return; const st = document.createElement('style'); st.id = 'thpCss';
    st.textContent = '.thp-dlg{position:fixed;inset:0;background:#05221ccc;z-index:1003;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:12px}' +
      '.thp-box{background:#fff;border-radius:16px;max-width:1000px;width:100%;padding:16px 18px;margin:8px 0 40px;box-shadow:0 10px 40px #0004}' +
      '.thp-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:10px}' +
      '.thp-c{border:1.5px solid #dfe9e6;border-left:6px solid var(--c);border-radius:12px;padding:10px 12px;cursor:pointer;background:#fff}.thp-c:hover{box-shadow:0 3px 12px #0001}' +
      '.thp-c b{display:block;font-size:14.5px}.thp-c small{color:#5d6f6b;display:block;font-size:12px;margin-top:2px}' +
      '.thp-bar{height:7px;background:#eef3f1;border-radius:9px;margin-top:7px;overflow:hidden}.thp-bar i{display:block;height:100%;background:var(--c)}' +
      '.thp-f{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.thp-f button{border:1.5px solid #cfe3dd;background:#fff;border-radius:20px;padding:5px 11px;font-size:13px;cursor:pointer}.thp-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}' +
      '.thp-r{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;border-bottom:1px solid #edf2f0;padding:8px 2px}.thp-r .n{font-weight:700;font-size:14px}.thp-r .s{font-size:12.5px;color:#5d6f6b}' +
      '.thp-e{font-size:12px;font-weight:700;border-radius:20px;padding:3px 9px;white-space:nowrap}' +
      '.thp-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}.thp-ac button,.thp-ac label{font-size:12.5px;border:1.5px solid #cfe3dd;background:#fff;border-radius:8px;padding:4px 9px;cursor:pointer}' +
      '.thp-ac .pri{background:#0f6f5c;color:#fff;border-color:#0f6f5c}.thp-gt{margin:14px 0 2px;color:#0f6f5c;font-size:15px}';
    document.head.appendChild(st);
  }
  async function rpc(f, a) { const { data, error } = await sb.rpc(f, a || {}); if (error) throw new Error(error.message); return data; }
  async function cargar() { S.L = (await rpc('th_lista')) || []; return S.L; }
  const cerrar = () => { const d = $('thpDlg'); if (d) d.remove(); };
  function dlg(html) { estilos(); cerrar(); document.body.insertAdjacentHTML('beforeend', '<div class="thp-dlg" id="thpDlg"><div class="thp-box">' + html + '</div></div>'); $('thpDlg').onclick = e => { if (e.target.id === 'thpDlg') cerrar(); }; return $('thpDlg'); }
  function totales(L) { const t = L.reduce((a, p) => { a.total += p.r.total; a.cumple += p.r.cumple; return a; }, { total: 0, cumple: 0 }); return { ...t, p: t.total ? Math.round(100 * t.cumple / t.total) : 0, aldia: L.filter(p => p.r.total && !p.r.falta && !p.r.vencido && !p.r.revisar).length }; }

  /* ---------- Calidad: renglón dentro de «Talento humano» ---------- */
  window.thpBotonCalidad = () => {
    estilos();
    if (!S.L.length && !S.cargando) { S.cargando = true; cargar().then(() => { S.cargando = false; document.querySelectorAll('[data-thpcal]').forEach(el => el.outerHTML = window.thpBotonCalidad()); }, () => { S.cargando = false; }); }
    const t = totales(S.L);
    return '<div class="ha-tk amar" data-thpcal="1" style="border:2px solid #0f6f5c33"><span class="ha-ck">👥</span><div class="ha-tt"><b>Personal de la clínica · persona por persona</b> · qué tiene y qué le falta a cada uno para habilitación' +
      '<small>' + (S.L.length ? S.L.length + ' personas · ' + t.p + ' % de los requisitos al día · ' + t.aldia + ' completos' : 'cargando el personal…') + '</small>' +
      (S.L.length ? '<div class="thp-g" style="margin-top:6px">' + S.L.map(p => tarjeta(p)).join('') + '</div>' : '') +
      '<div class="ha-ac" style="margin-top:8px"><button class="btn peq" onclick="thpVista()">👥 Abrir la lista del personal</button></div>' +
      '<p class="muted" style="font-size:12px;margin:8px 0 0">Abajo siguen los criterios del estándar (cursos obligatorios y demás).</p></div></div>';
  };
  function tarjeta(p) {
    const r = p.r, c = COL[sem(r)];
    return '<div class="thp-c" style="--c:' + c + '" onclick="thpFicha(' + p.id + ')"><b>' + E(p.nombre) + '</b><small>' + E(p.cargo || '') + '</small><small>' + E(VINC[p.vinculacion] || p.vinculacion) + ' · <b style="display:inline;font-size:12px;color:' + c + '">' + pct(r) + ' %</b>' +
      (r.falta ? ' · faltan ' + r.falta : '') + (r.vencido ? ' · ' + r.vencido + ' vencido' + (r.vencido > 1 ? 's' : '') : '') + (r.revisar ? ' · ⏳ ' + r.revisar + ' por revisar' : '') + (r.por_vencer ? ' · ⏰ ' + r.por_vencer + ' vence pronto' : '') + '</small><div class="thp-bar"><i style="width:' + pct(r) + '%"></i></div></div>';
  }

  /* ---------- Lista del personal ---------- */
  window.thpVista = async function () {
    dlg('<p class="muted">Cargando el personal…</p>');
    try { await cargar(); } catch (x) { $('thpDlg').querySelector('.thp-box').innerHTML = '<div class="aviso nar">No pude traer el personal: ' + E(x.message) + '</div><button class="btn sec" onclick="document.getElementById(\'thpDlg\').remove()">Cerrar</button>'; return; }
    pintarLista();
  };
  function pintarLista() {
    const L = S.L, t = totales(L), F = { TODOS: ['Todos', () => true], FALTA: ['Les falta algo', p => p.r.falta > 0], VENC: ['Vencidos', p => p.r.vencido > 0], REV: ['Por revisar', p => p.r.revisar > 0], OK: ['Completos', p => p.r.total && !p.r.falta && !p.r.vencido && !p.r.revisar] };
    const V = L.filter(F[S.F][1]);
    const d = dlg('<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="margin:0;color:#0f6f5c">👥 Personal de la clínica</h2><button class="btn sec peq" id="thpX">Cerrar</button></div>' +
      '<p class="muted" style="margin:4px 0">' + L.length + ' personas · <b>' + t.p + ' %</b> de los requisitos al día (' + t.cumple + ' de ' + t.total + ') · ' + t.aldia + ' completos. Toque una persona para ver qué tiene y qué le falta.</p>' +
      '<div class="thp-f">' + Object.keys(F).map(k => '<button data-f="' + k + '" class="' + (S.F === k ? 'on' : '') + '">' + F[k][0] + ' (' + L.filter(F[k][1]).length + ')</button>').join('') + '</div>' +
      '<div class="thp-g">' + (V.map(tarjeta).join('') || '<p class="muted">Nadie en este filtro. 🎉</p>') + '</div>');
    $('thpX').onclick = cerrar;
    d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.F = b.dataset.f; pintarLista(); });
  }

  /* ---------- Ficha de una persona (gerencia) ---------- */
  window.thpFicha = async function (id) {
    dlg('<p class="muted">Cargando…</p>');
    let F; try { F = await rpc('th_ficha', { p_persona: id }); } catch (x) { return T('No se pudo abrir: ' + x.message, 6000); }
    const P = F.persona, R = F.req || [], r = F.r, lim = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const pend = R.filter(q => ['FALTA', 'VENCIDO'].indexOf(q.estado) >= 0);
    const fila = q => { const e = EST[q.estado] || EST.FALTA, pv = q.estado === 'CUMPLE' && q.vence && q.vence <= lim;
      return '<div class="thp-r"><div><div class="n">' + E(q.nombre) + '</div><div class="s">' + [q.nota ? E(q.nota) : '', q.vence ? (pv ? '⏰ ' : '📅 ') + 'Vence ' + fch(q.vence) : '', q.por ? 'por ' + E(q.por) : ''].filter(Boolean).join(' · ') + '</div>' +
        '<div class="thp-ac">' + (q.url ? '<button data-url="' + E(q.url) + '">📄 Ver soporte</button>' : '') + (q.ruta ? '<button data-ruta="' + E(q.ruta) + '">📎 Ver lo que subió</button>' : '') +
        (enVista() ? '' : (q.estado === 'REVISAR' ? '<button class="pri" data-ok="' + q.id + '">✔ Aprobar</button><button data-no="' + q.id + '">✖ Rechazar</button>' : '') +
        '<label>⬆️ ' + (q.url || q.ruta ? 'Reemplazar' : 'Subir') + ' soporte<input type="file" hidden accept="application/pdf,image/*" data-up="' + q.id + '"></label>' +
        (q.estado !== 'CUMPLE' ? '<button data-cu="' + q.id + '">✔ Cumple</button>' : '') + (q.estado !== 'NA' ? '<button data-na="' + q.id + '">— No aplica</button>' : '<button data-fa="' + q.id + '">Sí aplica</button>') +
        (q.vence_aplica ? '<label>📅 Vence <input type="date" data-ve="' + q.id + '" value="' + (q.vence || '') + '" style="font-size:12px;padding:1px 4px"></label>' : '')) + '</div></div>' +
        '<span class="thp-e" style="color:' + (pv ? '#b7791f' : e[1]) + ';background:' + (pv ? '#fff7e6' : e[2]) + '">' + (pv ? '⏰ Vence pronto' : e[0]) + '</span></div>'; };
    const d = dlg('<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="thpAt">← Lista del personal</button><button class="btn sec peq" id="thpX">Cerrar</button></div>' +
      '<h2 style="margin:8px 0 0;color:#0f6f5c">' + E(P.nombre) + '</h2><p class="muted" style="margin:2px 0">' + E(P.cargo || '') + ' · ' + E(VINC[P.vinculacion] || P.vinculacion) + ' · <b style="color:' + COL[sem(r)] + '">' + pct(r) + ' % al día</b>' +
      (r.falta ? ' · faltan ' + r.falta : '') + (r.vencido ? ' · ' + r.vencido + ' vencidos' : '') + (r.revisar ? ' · ' + r.revisar + ' por revisar' : '') + '</p>' +
      '<div class="thp-ac">' + (P.carpeta ? '<button data-url="' + E(P.carpeta) + '">📁 Carpeta de hoja de vida</button>' : '') + (pend.length ? '<button class="pri" id="thpWa">📲 Pedir lo que falta por WhatsApp</button>' : '') + (enVista() ? '' : '<button id="thpCert">📜 Certificado laboral</button>') + '</div>' +
      GRUPOS.map(g => { const L = R.filter(q => q.grupo === g); return L.length ? '<h3 class="thp-gt">' + g + '</h3>' + L.map(fila).join('') : ''; }).join(''));
    $('thpX').onclick = cerrar; $('thpAt').onclick = () => window.thpVista();
    if ($('thpWa')) $('thpWa').onclick = () => { const cel = String(P.celular || '').replace(/\D/g, ''); const txt = 'Hola ' + P.nombre.split(' ')[0] + ', de parte de gerencia de AMI SALUD IPS. Para tener al día su hoja de vida de habilitación nos falta:\n' + pend.map(q => '• ' + q.nombre + (q.estado === 'VENCIDO' ? ' (vencido)' : '')).join('\n') + '\n\nPuede subirlo usted mismo en el 360: Mi espacio → «Mis documentos de habilitación». Gracias.'; window.open('https://wa.me/' + (cel.length === 10 ? '57' + cel : cel) + '?text=' + encodeURIComponent(txt), '_blank', 'noopener'); if (!cel) T('No tiene celular registrado en su perfil: escoja el chat en WhatsApp.', 6000); };
    if ($('thpCert')) $('thpCert').onclick = () => certDlg(P.id, true);
    enlaces(d, () => window.thpFicha(id));
  }
  function enlaces(d, otra, mio) {
    d.querySelectorAll('[data-url]').forEach(b => b.onclick = () => window.open(b.dataset.url, '_blank', 'noopener'));
    d.querySelectorAll('[data-ruta]').forEach(b => b.onclick = async () => { const { data, error } = await sb.storage.from('th_docs').createSignedUrl(b.dataset.ruta, 300); if (error) return T('No se pudo abrir: ' + error.message); window.open(data.signedUrl, '_blank', 'noopener'); });
    const set = async (id, est, extra) => { try { await rpc('th_req_set', Object.assign({ p_id: +id, p_estado: est }, extra || {})); T('✔ Guardado'); S.L = []; otra(); } catch (x) { T(x.message, 6000); } };
    const vence = id => { const i = d.querySelector('[data-ve="' + id + '"]'); return i && i.value ? i.value : null; };
    d.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => set(b.dataset.ok, 'CUMPLE', { p_vence: vence(b.dataset.ok), p_nota: 'Aprobado por gerencia ' + fch(hoy()) }));
    d.querySelectorAll('[data-no]').forEach(b => b.onclick = () => { const m = prompt('¿Por qué se rechaza? (se le muestra a la persona)'); if (m == null) return; set(b.dataset.no, 'FALTA', { p_vence: vence(b.dataset.no), p_nota: 'Rechazado: ' + m }); });
    d.querySelectorAll('[data-cu]').forEach(b => b.onclick = () => set(b.dataset.cu, 'CUMPLE', { p_vence: vence(b.dataset.cu) }));
    d.querySelectorAll('[data-na]').forEach(b => b.onclick = () => set(b.dataset.na, 'NA', { p_vence: null, p_nota: 'No aplica para su cargo' }));
    d.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => set(b.dataset.fa, 'FALTA', { p_vence: null }));
    d.querySelectorAll('[data-ve]').forEach(i => i.onchange = () => { const est = (i.closest('.thp-r').querySelector('.thp-e') || {}).textContent || ''; set(i.dataset.ve, /Vencido|Vence pronto|Al día/.test(est) ? 'CUMPLE' : null, { p_vence: i.value || null }); });
    d.querySelectorAll('[data-up]').forEach(i => i.onchange = () => subir(i, otra, mio));
  }
  async function subir(i, otra, mio) {
    const f = i.files[0]; i.value = ''; if (!f) return; if (f.size > 15e6) return T('Ese archivo pesa demasiado (máximo 15 MB).');
    if (enVista()) return T('Está mirando la pantalla de otra persona: no se sube nada.');
    const ext = (f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
    const ger = !mio && YO && ['GERENCIA', 'CALIDAD'].indexOf(YO.rol) >= 0;
    const ruta = (ger ? 'hab/' + i.dataset.up : YO.id) + '/hab_' + i.dataset.up + '_' + Date.now() + '.' + ext;
    T('Subiendo…'); const u = await sb.storage.from('th_docs').upload(ruta, f, { contentType: f.type || 'application/pdf' });
    if (u.error) return T('No subió: ' + u.error.message, 7000);
    try { await rpc('th_req_subir', { p_id: +i.dataset.up, p_ruta: ruta, p_nombre: f.name }); T(ger ? '✔ Soporte guardado' : '✔ Recibido. Gerencia lo revisa y queda al día.', 6000); S.L = []; otra(); } catch (x) { T(x.message, 7000); }
  }

  /* ---------- Mi espacio ---------- */
  async function mia() {
    const sec = $('t-mi'); if (!sec) return; let c = $('thpMia');
    const vista = window.czVista && window.czVista(); let F;
    try { F = await rpc('th_mi', { p_personal: vista && vista.id ? vista.id : null }); } catch (x) { if (c) c.remove(); return; }
    if (!F) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'thpMia'; c.className = 'card'; const ext = $('miExtras'); if (ext) ext.before(c); else sec.appendChild(c); }
    estilos();
    const R = F.req.filter(q => q.estado !== 'NA'), r = F.r, mal = R.filter(q => ['FALTA', 'VENCIDO', 'REVISAR'].indexOf(q.estado) >= 0), ok = !mal.length;
    const fila = q => { const e = EST[q.estado] || EST.FALTA; return '<div class="thp-r"><div><div class="n">' + E(q.nombre) + '</div><div class="s">' + [q.nota && q.estado !== 'CUMPLE' ? E(q.nota) : '', q.vence ? 'Vence ' + fch(q.vence) : ''].filter(Boolean).join(' · ') + '</div>' +
      (q.estado !== 'CUMPLE' && !enVista() ? '<div class="thp-ac"><label class="pri">📷 Subir PDF o foto<input type="file" hidden accept="application/pdf,image/*" capture="environment" data-up="' + q.id + '"></label></div>' : '') + '</div><span class="thp-e" style="color:' + e[1] + ';background:' + e[2] + '">' + e[0] + '</span></div>'; };
    c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">🗂️ Mis documentos de habilitación</h3><span class="mi-chip" style="background:' + (ok ? '#e8f7f1' : '#fdecea') + ';color:' + (ok ? '#13a37f' : '#c0392b') + '">' + (ok ? '✔ Todo al día' : mal.length + ' pendiente' + (mal.length > 1 ? 's' : '')) + '</span></div>' +
      '<p class="muted" style="margin:6px 0">' + (ok ? 'Tiene todos sus documentos al día. ¡Gracias!' : 'Suba aquí lo que le falta (PDF o foto). Gerencia lo revisa y queda al día. Puede seguir trabajando normal mientras tanto.') + '</p>' +
      (mal.length ? '<div style="border:1.5px solid #f3c4c0;border-radius:12px;padding:4px 10px;background:#fffafa">' + mal.map(fila).join('') + '</div>' : '') +
      '<details style="margin-top:8px"><summary class="muted" style="cursor:pointer">Ver todos mis requisitos (' + R.length + ')</summary>' + R.filter(q => mal.indexOf(q) < 0).map(fila).join('') + '</details>' +
      '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #edf2f0;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="color:var(--v)">📜 Certificado laboral</b>' +
      (ok ? '<button class="btn peq" id="thpMiCert">⬇ Descargar mi certificado</button>' : '<span class="muted" style="font-size:13px">Se habilita cuando tenga todos los documentos al día.</span>') + '</div>';
    enlaces(c, () => mia(), true);
    if ($('thpMiCert')) $('thpMiCert').onclick = () => enVista() ? T('Está mirando la pantalla de otra persona.') : certDlg(null, false);
  }
  const espera = setInterval(() => { if (typeof window.cargarMi === 'function' && !window.cargarMi.__thp) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { mia(); } catch (e) {} return r; }; window.cargarMi.__thp = 1; clearInterval(espera); } }, 900);

  /* ---------- Certificado ---------- */
  function certDlg(persona, ger) {
    const d = dlg('<h2 style="margin:0;color:#0f6f5c">📜 Certificado laboral</h2><p class="muted">Sale en papel membreteado de la clínica, firmado por el representante legal, con un código de verificación.</p>' +
      '<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="thpSal"> Incluir salario u honorarios</label>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn sec" id="thpCn">Cancelar</button><button class="btn" id="thpGo">⬇ Generar PDF</button></div>');
    $('thpCn').onclick = cerrar;
    $('thpGo').onclick = async () => {
      const b = $('thpGo'); b.disabled = true; b.textContent = 'Generando…';
      let c; try { c = await rpc('th_certificado', { p_con_salario: $('thpSal').checked, p_persona: persona }); } catch (x) { b.disabled = false; b.textContent = '⬇ Generar PDF'; return T(x.message, 7000); }
      if (!c.ok) { d.querySelector('.thp-box').innerHTML = '<h2 style="margin:0;color:#c0392b">Aún no se puede descargar</h2><p>Para descargar el certificado debe tener todos sus documentos al día. Le falta:</p><ul>' + c.pendientes.map(x => '<li>' + E(x) + '</li>').join('') + '</ul><p class="muted">Súbalos en «Mis documentos de habilitación». Cuando gerencia los apruebe, se habilita.</p><button class="btn" onclick="document.getElementById(\'thpDlg\').remove()">Entendido</button>'; return; }
      try { await pdf(c); cerrar(); if (ger && c.pendientes && c.pendientes.length) T('Generado por gerencia. Ojo: la persona tiene ' + c.pendientes.length + ' documentos pendientes.', 7000); } catch (x) { b.disabled = false; b.textContent = '⬇ Generar PDF'; T('No se pudo armar el PDF: ' + x.message, 7000); }
    };
  }
  const carga = u => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => mal(new Error('No cargó el generador de PDF')); document.head.appendChild(s); });
  const lim = t => String(t == null ? '' : t).replace(/[–—−]/g, '-').replace(/[“”]/g, '"').replace(/[^\n\x20-\xFF]/g, '');
  const pesos = n => '$ ' + Math.round(+n).toLocaleString('es-CO');
  async function pdf(c) {
    if (!window.jspdf) await carga('lib_jspdf.js?v=133');
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', compress: true }), W = 215.9, H = 279.4, m = 22, A = W - 2 * m, G = [15, 111, 92], N = [27, 42, 40];
    const hoyL = new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' });
    d.setProperties({ title: c.tipo, author: 'AMI SALUD I.P.S. S.A.S.' });
    d.setTextColor(120).setFont('helvetica', 'bold').setFontSize(8).text('USO INSTITUCIONAL', W - m, 9, { align: 'right' });
    if (window.AMI_LOGO) { const q = d.getImageProperties(window.AMI_LOGO); d.addImage(window.AMI_LOGO, 'PNG', m, 12, 24 * q.width / q.height, 24, 'logo', 'FAST'); }
    d.setTextColor(...N).setFont('helvetica', 'bold').setFontSize(12).text('AMI SALUD I.P.S. S.A.S.', W - m, 20, { align: 'right' });
    d.setFont('helvetica', 'normal').setFontSize(9).text(['NIT 901.164.275-0', 'Habilitación REPS 1704202639-01', 'Anserma, Caldas'], W - m, 25, { align: 'right' });
    d.setDrawColor(...G).setLineWidth(.8).line(m, 40, W - m, 40);
    d.setTextColor(...G).setFont('helvetica', 'bold').setFontSize(15).text(lim(c.tipo.toUpperCase()), W / 2, 56, { align: 'center' });
    d.setTextColor(...N).setFont('helvetica', 'bold').setFontSize(11).text('EL SUSCRITO REPRESENTANTE LEGAL DE AMI SALUD I.P.S. S.A.S.', W / 2, 68, { align: 'center' }).text(c.vinculacion === 'CONTRATISTA_EVENTO' ? 'CERTIFICA QUE:' : 'HACE CONSTAR QUE:', W / 2, 75, { align: 'center' });
    const ced = c.cedula ? ', identificado(a) con cédula de ciudadanía No. ' + Number(String(c.cedula).replace(/\D/g, '')).toLocaleString('es-CO') : '';
    let txt = c.vinculacion === 'CONTRATISTA_EVENTO'
      ? lim(c.nombre).toUpperCase() + ced + ', presta sus servicios profesionales a AMI SALUD I.P.S. S.A.S. como contratista independiente, bajo la modalidad de contratación por evento, en el área de ' + lim(c.cargo || 'servicios de salud') + '. Esta relación es de naturaleza civil y no genera vínculo laboral.'
      : lim(c.nombre).toUpperCase() + ced + ', labora en AMI SALUD I.P.S. S.A.S. mediante contrato de trabajo, desempeñando el cargo de ' + lim(c.cargo || 'colaborador(a)') + (c.jornada ? ', con jornada ' + lim(String(c.jornada).toLowerCase()) : '') + '.';
    if (c.salario) txt += ' Devenga un salario mensual de ' + pesos(c.salario) + (c.bonificacion ? ' más una bonificación no salarial de ' + pesos(c.bonificacion) : '') + '.';
    else if (c.honorarios) txt += ' Sus honorarios de referencia son de ' + pesos(c.honorarios) + ' mensuales, según los eventos atendidos.';
    d.setFont('helvetica', 'normal').setFontSize(11.5); const L = d.splitTextToSize(txt, A); d.text(L, m, 90, { lineHeightFactor: 1.6 });
    let y = 90 + L.length * 11.5 * 1.6 * .3528 + 8;
    const L2 = d.splitTextToSize('La presente certificación se expide a solicitud del interesado(a), en Anserma, Caldas, el ' + hoyL + '.', A); d.text(L2, m, y, { lineHeightFactor: 1.6 }); y += L2.length * 11.5 * 1.6 * .3528 + 22;
    if (c.firma) { const q = d.getImageProperties(c.firma); d.addImage(c.firma, 'PNG', m, y - 4, 60, 60 * q.height / q.width, 'firma', 'FAST'); y += 60 * q.height / q.width - 2; }
    d.setDrawColor(...N).setLineWidth(.3).line(m, y, m + 75, y); d.setFont('helvetica', 'bold').setFontSize(11).text('EDWIN RIVERA PÉREZ', m, y + 5); d.setFont('helvetica', 'normal').setFontSize(10).text(['Representante legal', 'AMI SALUD I.P.S. S.A.S.'], m, y + 10);
    d.setFontSize(9).setTextColor(90).text('Código de verificación: ' + c.codigo + ' · Puede confirmarlo con gerencia de AMI SALUD IPS.', m, H - 30);
    d.setDrawColor(...G).setLineWidth(.6).line(m, H - 24, W - m, H - 24);
    d.setTextColor(...N).setFontSize(8.5).text('Carrera 4 # 6-23, Anserma, Caldas · Citas por WhatsApp 311 362 0668 · Llamadas 24 horas 606 347 0173 · amisaludips.com', W / 2, H - 18, { align: 'center' });
    d.save((c.vinculacion === 'CONTRATISTA_EVENTO' ? 'Certificacion_servicios_' : 'Certificado_laboral_') + lim(c.nombre).replace(/[^A-Za-z0-9]+/g, '_') + '_' + hoy() + '.pdf');
  }
})();
