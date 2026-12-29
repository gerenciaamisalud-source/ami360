/* AMI SALUD 360 Nube · MENSAJERÍA INTERNA (v43, 11 dic 2026)
   - Canales por área (Todos, Recepción, Laboratorio, Farmacia, Calidad, Gerencia) y mensajes directos entre usuarios.
   - Contador de no leídos en el menú, enlace opcional (https), marcar leído al abrir, aviso en pantalla y notificación del navegador (si la persona lo permite).
   - «📣 Comunicados» de gerencia (los mismos de «Mi espacio») dentro de la mensajería.
   - Seguridad en la base (RLS): cada quien ve solo sus canales y sus mensajes directos; gerencia ve todo. Solo personal interno: nada sale a pacientes.
   Usa del index: sb, YO, $, esc, toast, irA. */
(function () {
  const M = { conv: null, R: null, P: [], L: [], canalRT: null, t: null, vistos: {} };
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const hora = t => { const d = new Date(t), h = new Date(); return d.toDateString() === h.toDateString() ? d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  const enlaces = t => esc(t).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
  const CSS = `.msm{display:grid;grid-template-columns:280px 1fr;gap:12px;min-height:calc(100vh - 120px)}
.msm .ms-l{background:#fff;border-radius:16px;box-shadow:0 1px 4px #0001;padding:10px;overflow:auto;max-height:calc(100vh - 120px)}
.msm .ms-l h4{margin:10px 6px 4px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#6b7f7a}
.msm .ms-i{display:flex;justify-content:space-between;gap:6px;align-items:center;width:100%;border:0;background:none;border-radius:10px;padding:8px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.msm .ms-i:hover{background:#f2f7f5}.msm .ms-i.on{background:#e3f3ee}.msm .ms-i small{display:block;color:#6b7f7a;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px}
.msm .ms-n{background:#c0392b;color:#fff;border-radius:999px;padding:1px 7px;font-size:11.5px;font-weight:800}
.msm .ms-c{background:#fff;border-radius:16px;box-shadow:0 1px 4px #0001;display:flex;flex-direction:column;max-height:calc(100vh - 120px)}
.msm .ms-cab{padding:12px 14px;border-bottom:1px solid #eef2f1;display:flex;justify-content:space-between;gap:8px;align-items:center}.msm .ms-cab h3{margin:0;color:var(--v);font-size:16px}
.msm .ms-hist{flex:1;overflow:auto;padding:12px 14px;background:#f7faf9}
.msm .ms-m{max-width:78%;margin:6px 0;padding:8px 11px;border-radius:14px;background:#fff;box-shadow:0 1px 2px #0001;font-size:14px;line-height:1.4;word-wrap:break-word}
.msm .ms-m.yo{margin-left:auto;background:#dff3ec}.msm .ms-m b{font-size:12px;color:#0f6f5c;display:block}.msm .ms-m small{display:block;font-size:11px;color:#6b7f7a;margin-top:3px;text-align:right}
.msm .ms-f{display:flex;gap:6px;padding:10px;border-top:1px solid #eef2f1;flex-wrap:wrap}.msm .ms-f textarea{flex:1;min-width:200px;resize:vertical;min-height:42px;max-height:160px}
.msm .ms-com{background:#fff;border-left:5px solid #e87a1e;border-radius:12px;padding:10px 12px;margin:8px 0;box-shadow:0 1px 2px #0001}.msm .ms-com p{margin:4px 0;white-space:pre-line}
@media(max-width:860px){.msm{grid-template-columns:1fr}.msm .ms-l{max-height:none}.msm.chat .ms-l{display:none}.msm:not(.chat) .ms-c{display:none}}`;
  function estilos() { if ($('msCss')) return; const s = document.createElement('style'); s.id = 'msCss'; s.textContent = CSS; document.head.appendChild(s); }

  async function resumen() {
    const { data, error } = await sb.rpc('msg_resumen'); if (error || !data) return null;
    M.R = data;
    const nl = (data.canales || []).reduce((s, c) => s + (+c.no_leidos || 0), 0) + (data.directos || []).reduce((s, c) => s + (+c.no_leidos || 0), 0);
    const b = $('msgBadge'); if (b) { b.textContent = nl; b.classList.toggle('oculto', !nl); }
    const mb = $('miMsgN'); if (mb) mb.textContent = nl ? nl + ' sin leer' : 'al día';
    return data;
  }
  function lista() {
    const R = M.R || { canales: [], directos: [] };
    const it = (conv, ico, nombre, sub, nl) => '<button class="ms-i' + (M.conv === conv ? ' on' : '') + '" data-conv="' + esc(conv) + '"><span>' + ico + ' <b>' + esc(nombre) + '</b><small>' + esc(sub || '') + '</small></span>' + (nl ? '<span class="ms-n">' + nl + '</span>' : '') + '</button>';
    let h = '<h4>Gerencia</h4>' + it('com', '📣', 'Comunicados', 'Avisos de gerencia para todo el equipo', 0);
    h += '<h4>Canales</h4>' + (R.canales || []).map(c => it('c:' + c.id, c.icono || '#', c.nombre, c.ultimo ? c.ultimo.de.split(' ')[0] + ': ' + c.ultimo.texto : 'Sin mensajes', +c.no_leidos)).join('');
    h += '<h4 style="display:flex;justify-content:space-between;align-items:center">Directos <a href="#" id="msNuevoD" style="text-transform:none;font-size:12.5px">+ Nuevo</a></h4>' +
      ((R.directos || []).length ? R.directos.map(d => it('d:' + d.id, '👤', d.nombre || 'Persona', d.ultimo, +d.no_leidos)).join('') : '<p class="muted" style="font-size:12.5px;margin:4px 8px">Toque «+ Nuevo» para escribirle a un compañero.</p>');
    $('mjLista').innerHTML = h;
    $('mjLista').querySelectorAll('[data-conv]').forEach(b => b.onclick = () => abrir(b.dataset.conv));
    $('msNuevoD').onclick = async e => { e.preventDefault(); await nuevoDirecto(); };
  }
  async function nuevoDirecto() {
    if (!M.P.length) { const { data } = await sb.rpc('msg_personas'); M.P = data || []; }
    const v = $('msDlg'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="msDlg" style="position:fixed;inset:0;background:#0008;z-index:1000;display:flex;align-items:center;justify-content:center;padding:14px"><div class="card" style="max-width:420px;width:100%;max-height:80vh;overflow:auto"><h3 style="margin:0 0 8px;color:var(--v)">Escribirle a…</h3>' +
      M.P.map(p => '<button class="ms-i" data-dp="' + p.id + '" style="display:block;width:100%;border:0;background:none;text-align:left;padding:8px;border-radius:10px;cursor:pointer;font:inherit">👤 <b>' + esc(p.nombre) + '</b> <span class="muted" style="font-size:12px">' + esc(p.rol || '') + '</span></button>').join('') +
      '<div style="text-align:right;margin-top:8px"><button class="btn sec" id="msDlgX">Cerrar</button></div></div></div>');
    $('msDlgX').onclick = () => $('msDlg').remove();
    document.querySelectorAll('[data-dp]').forEach(b => b.onclick = () => { $('msDlg').remove(); abrir('d:' + b.dataset.dp); });
  }
  async function abrir(conv) {
    M.conv = conv; $('t-mensajes').querySelector('.msm').classList.add('chat'); lista();
    const cab = $('mjCab'), hist = $('mjHist'), form = $('mjForm');
    if (conv === 'com') {
      cab.innerHTML = '<button class="btn sec peq" id="msAtras">◀</button><h3>📣 Comunicados de gerencia</h3>' + (ger() ? '<button class="btn peq" id="msComN">+ Publicar</button>' : '<span></span>');
      form.innerHTML = ''; hist.innerHTML = '<p class="muted">Cargando…</p>';
      const { data } = await sb.from('comunicados').select('id,creado,titulo,cuerpo,importante,vence,autor').eq('activo', true).order('creado', { ascending: false }).limit(30);
      const h = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10), L = (data || []).filter(c => !c.vence || c.vence >= h);
      hist.innerHTML = L.length ? L.map(c => '<div class="ms-com"><b>' + (c.importante ? '📌 ' : '') + esc(c.titulo) + '</b><p>' + enlaces(c.cuerpo) + '</p><small class="muted">' + esc(c.autor || 'Gerencia') + ' · ' + hora(c.creado) + '</small></div>').join('') : '<p class="muted">No hay comunicados vigentes.</p>';
      if ($('msComN')) $('msComN').onclick = () => { irA('mi'); setTimeout(() => { const b = $('miComNuevo'); if (b) b.click(); }, 400); };
      $('msAtras').onclick = atras; return;
    }
    const esD = conv.startsWith('d:'), id = conv.slice(2);
    let titulo = '';
    if (esD) { if (!M.P.length) { const { data } = await sb.rpc('msg_personas'); M.P = data || []; } const p = M.P.find(x => String(x.id) === id) || (M.R.directos || []).find(x => String(x.id) === id) || {}; titulo = '👤 ' + (p.nombre || 'Persona'); }
    else { const c = (M.R.canales || []).find(x => x.id === id) || {}; titulo = (c.icono || '#') + ' ' + (c.nombre || id); }
    cab.innerHTML = '<button class="btn sec peq" id="msAtras">◀</button><h3>' + esc(titulo) + '</h3><span class="muted" style="font-size:12px">' + (esD ? 'Mensaje directo' : 'Canal del área') + '</span>';
    $('msAtras').onclick = atras;
    const esCl = conv === 'c:CLAUDE'; M.foto = null;
    form.innerHTML = (esCl ? '<div class="aviso info" style="flex:1 1 100%;margin:0 0 6px;font-size:13px">🤖 Escríbale a Claude qué necesita cambiar en el 360 y suba una <b>foto o pantallazo</b> de dónde es. Claude se lo pasa a gerencia y, si lo autoriza, lo hace.</div>' : '') + '<textarea id="msTxt" maxlength="2000" placeholder="' + (esCl ? 'Toque 🎤 Grabar y cuéntele a Claude, o escriba (también puede pegar un pantallazo con Ctrl+V): En Laboratorio, la casilla de… no me deja…' : 'Escriba o toque 🎤 Grabar y hable (Enter envía)') + '"></textarea><input id="msLink" placeholder="Enlace https:// (opcional)" style="flex:0 1 180px"><button type="button" class="btn sec" id="msMic" title="Grabar: hable y se va escribiendo" style="white-space:nowrap">🎤 Grabar</button><label class="btn sec" style="cursor:pointer;white-space:nowrap" title="Subir foto">📷 Foto<input type="file" id="msFoto" accept="image/*" style="display:none"></label><button class="btn" id="msEnv">Enviar</button><span id="msFotoTxt" class="muted" style="flex:1 1 100%;font-size:12.5px"></span>';
    /* v391 · Fotos: también se pueden pegar (Ctrl+V de un pantallazo) o arrastrar; se achican antes de subir (fotos de celular pesadas)
       y se envían de una vez con lo que esté escrito, para que no se pierdan si la pantalla se recarga. */
    const subirFoto = async f => {
      if (!f || !/^image\//.test(f.type || 'image/')) return toast('Eso no es una imagen.');
      $('msFotoTxt').textContent = '⏳ Subiendo foto…';
      try {
        let blob = f, ext = ((f.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        if (f.size > 1.2e6 || !/jpe?g|png|webp/.test(ext)) { try { const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); const j = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); if (j) { blob = j; ext = 'jpg'; } } catch (x) { /* si el navegador no la puede leer, se sube tal cual */ } }
        if (blob.size > 8e6) { $('msFotoTxt').textContent = ''; return toast('La foto pesa mucho (máx. 8 MB).'); }
        const ruta = M.R.yo + '/' + Date.now() + '.' + ext;
        const { error } = await sb.storage.from('mensajes').upload(ruta, blob, { contentType: blob.type || 'image/jpeg' });
        if (error) { $('msFotoTxt').textContent = '⚠️ No subió la foto: ' + error.message; return toast('No subió la foto: ' + error.message); }
        M.foto = ruta; $('msFotoTxt').textContent = '📷 Enviando foto…'; await enviar();
      } catch (e) { $('msFotoTxt').textContent = '⚠️ No subió la foto: ' + (e.message || e); toast('No subió la foto. Revise el internet e intente otra vez.'); }
    };
    $('msFoto').onchange = async () => { const f = $('msFoto').files[0]; $('msFoto').value = ''; if (f) await subirFoto(f); };
    $('msTxt').onpaste = e => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(x => x.kind === 'file' && /^image\//.test(x.type)); if (it) { e.preventDefault(); subirFoto(it.getAsFile()); } };
    form.ondragover = e => e.preventDefault(); form.ondrop = e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); subirFoto(f); } };
    $('msMic').onclick = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition, bt = $('msMic'), ta = $('msTxt'); if (!SR) return toast('Para grabar use Google Chrome.');
      if (M.rec) { try { M.rec.stop(); } catch (e) {} return; }
      const r = new SR(); r.lang = 'es-CO'; r.continuous = true; r.interimResults = true; const base = ta.value ? ta.value.replace(/\s*$/, ' ') : ''; let fin = '';
      r.onresult = e => { let tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else tmp += t; } let x = (base + fin + tmp).replace(/\s+/g, ' ').trimStart(); if (window.dicNum) { try { x = window.dicNum(x); } catch (z) {} } ta.value = x.charAt(0).toUpperCase() + x.slice(1); };
      r.onerror = e => { if (e.error === 'not-allowed') toast('Permita el micrófono en Chrome para grabar.'); };
      r.onend = () => { M.rec = null; bt.textContent = '🎤 Grabar'; bt.style.background = ''; bt.style.color = ''; ta.value = ta.value.trim(); };
      try { r.start(); M.rec = r; bt.textContent = '⏹ Parar'; bt.style.background = '#c0392b'; bt.style.color = '#fff'; } catch (e) { toast('No se pudo iniciar el micrófono.'); } };
    $('msEnv').onclick = enviar;
    $('msTxt').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };
    await historial(); pedirPermiso();
  }
  function atras() { M.conv = null; $('t-mensajes').querySelector('.msm').classList.remove('chat'); lista(); }
  async function historial() {
    const conv = M.conv; if (!conv || conv === 'com') return;
    const id = conv.slice(2), yo = M.R && M.R.yo;
    let q = sb.from('msg_mensajes').select('*').order('creado', { ascending: false }).limit(200);
    q = conv.startsWith('c:') ? q.eq('canal', id) : q.or('and(de.eq.' + yo + ',para.eq.' + (+id) + '),and(de.eq.' + (+id) + ',para.eq.' + yo + ')');
    const { data, error } = await q;
    if (M.conv !== conv) return;
    const hist = $('mjHist');
    if (error) { hist.innerHTML = '<div class="aviso mal">No se pudieron cargar: ' + esc(error.message) + '</div>'; return; }
    const L = (data || []).reverse(); M.L = L; L.forEach(m => M.vistos[m.id] = 1);
    const EV = {}, idsE = L.map(m => m.envio).filter(Boolean); if (idsE.length && window.envLeer) { try { (await window.envLeer(idsE)).forEach(v => EV[v.id] = v); } catch (e) {} if (M.conv !== conv) return; }
    hist.innerHTML = L.length ? L.map(m => '<div class="ms-m' + (m.de === yo ? ' yo' : '') + '">' + (m.de === yo ? '' : '<b>' + esc(m.de_nombre) + '</b>') + enlaces(m.texto) + (m.envio && EV[m.envio] ? window.envBotones(EV[m.envio]) : '') + (m.enlace && m.enlace.startsWith('sb:mensajes/') ? '<br><img data-sbf="' + esc(m.enlace.slice(12)) + '" alt="foto" style="max-width:260px;max-height:260px;border-radius:10px;margin-top:6px;cursor:zoom-in;background:#eef2f1;min-height:60px">' : m.enlace ? '<br>🔗 <a href="' + esc(m.enlace) + '" target="_blank" rel="noopener">' + esc(m.enlace.slice(0, 60)) + '</a>' : '') + '<small>' + hora(m.creado) + '</small></div>').join('') : '<p class="muted">Aún no hay mensajes. ¡Escriba el primero!</p>';
    if (window.envEnlazar) window.envEnlazar(hist, historial);
    hist.querySelectorAll('img[data-sbf]').forEach(async im => { try { const { data } = await sb.storage.from('mensajes').createSignedUrl(im.dataset.sbf, 3600); if (data && data.signedUrl) { im.src = data.signedUrl; im.onclick = () => window.open(data.signedUrl, '_blank'); } } catch (x) {} });
    hist.scrollTop = hist.scrollHeight;
    await sb.rpc('msg_leido', { p_conv: conv }); resumen().then(() => { if (!$('t-mensajes').classList.contains('oculto')) lista(); });
  }
  async function enviar() {
    if (M.rec) { try { M.rec.stop(); } catch (e) {} }
    let t = $('msTxt').value.trim(); const l = $('msLink').value.trim(), conv = M.conv; if (!t && M.foto) t = '📷 (foto)'; if (!t) return;
    if (l && !/^https:\/\//.test(l)) return toast('El enlace debe empezar por https://');
    const fila = { de: M.R.yo, de_nombre: YO.nombre, texto: t, enlace: M.foto ? 'sb:mensajes/' + M.foto : (l || null) };
    if (conv.startsWith('c:')) fila.canal = conv.slice(2); else fila.para = +conv.slice(2);
    $('msEnv').disabled = true;
    const { error } = await sb.from('msg_mensajes').insert(fila);
    $('msEnv').disabled = false;
    if (error) { if ($('msFotoTxt') && M.foto) $('msFotoTxt').textContent = '📷 Foto lista, pero no se envió: toque Enviar otra vez.'; return toast('No se envió: ' + error.message); }
    $('msTxt').value = ''; $('msLink').value = ''; M.foto = null; if ($('msFotoTxt')) $('msFotoTxt').textContent = ''; historial();
  }
  function pedirPermiso() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} }
  /* Mensaje nuevo (tiempo real): aviso en pantalla + notificación del navegador si la app no está a la vista */
  function llego(m) {
    if (!m || M.vistos[m.id]) return; M.vistos[m.id] = 1;
    const yo = M.R && M.R.yo; if (m.de === yo) return;
    const conv = m.canal ? 'c:' + m.canal : 'd:' + m.de, abierto = !$('t-mensajes').classList.contains('oculto') && M.conv === conv && !document.hidden;
    if (m.envio && window.envRecibe && window.envRecibe()) { window.envContar(); window.envRefrescar && window.envRefrescar(); }
    if (m.envio && typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') { resumen(); return; } /* v253 · los papeles para imprimir solo avisan a Julieth y Adriana */
    if (m.suministro && window.sumLlego) window.sumLlego();
    if (abierto) { historial(); return; }
    const donde = m.canal ? ((M.R && (M.R.canales || []).find(c => c.id === m.canal)) || {}).nombre || m.canal : 'mensaje directo';
    resumen().then(() => { if (!$('t-mensajes').classList.contains('oculto')) lista(); });
    if (m.canal && !(M.R && (M.R.canales || []).some(c => c.id === m.canal))) return;
    avisar('💬 ' + m.de_nombre.split(' ')[0] + ' (' + donde + ')', m.texto, conv, !!m.envio, m.suministro);
  }
  function avisar(tit, txt, conv, fijo, sum) {
    const v = $('msAviso'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="msAviso" style="position:fixed;right:14px;bottom:14px;z-index:1100;background:#0f6f5c;color:#fff;border-radius:14px;padding:12px 14px;max-width:320px;box-shadow:0 10px 26px #0005;cursor:pointer"><b>' + esc(tit) + '</b><div style="font-size:13.5px;margin-top:3px;opacity:.95">' + esc(String(txt).slice(0, 140)) + '</div><small style="opacity:.8">Toque para abrir</small></div>');
    $('msAviso').onclick = () => { $('msAviso').remove(); if (sum && window.sumVista) { irA('cuadros'); return setTimeout(() => window.sumVista(), 300); } if (fijo && window.envRecibe && window.envRecibe()) { irA('cuadros'); return setTimeout(() => window.envVista(), 300); } irA('mensajes'); setTimeout(() => abrir(conv), 300); };
    if (fijo || sum) { $('msAviso').style.background = '#e0620c'; try { const A = new (window.AudioContext || window.webkitAudioContext)(); [0, .28].forEach((t, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = i ? 1046 : 784; g.gain.value = .12; o.connect(g); g.connect(A.destination); o.start(A.currentTime + t); o.stop(A.currentTime + t + .22); }); } catch (e) {} }
    else { const este = $('msAviso'); setTimeout(() => este.remove(), 9000); }
    try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { const n = new Notification(tit, { body: String(txt).slice(0, 140), icon: 'icono-192.png', tag: 'ami360-msg' }); n.onclick = () => { window.focus(); irA('mensajes'); abrir(conv); n.close(); }; } } catch (e) {}
  }
  function tiempoReal() {
    if (M.canalRT) return;
    try { M.canalRT = sb.channel('ms-mensajes').on('postgres_changes', { event: 'INSERT', schema: 'ami360', table: 'msg_mensajes' }, p => llego(p.new)).subscribe(); } catch (e) {}
    // Respaldo por si el tiempo real se cae: revisa cada minuto
    M.t = setInterval(async () => { if (document.hidden) return; const antes = JSON.stringify((M.R && M.R.canales || []).map(c => c.no_leidos)) + JSON.stringify((M.R && M.R.directos || []).map(c => c.no_leidos)); await resumen(); const despues = JSON.stringify((M.R.canales || []).map(c => c.no_leidos)) + JSON.stringify((M.R.directos || []).map(c => c.no_leidos)); if (antes !== despues && !$('t-mensajes').classList.contains('oculto')) { lista(); if (M.conv) historial(); } }, 60e3);
  }

  window.msgEntrar = async function () {
    estilos(); const s = $('t-mensajes');
    if (!s.dataset.ok) { s.dataset.ok = '1'; s.innerHTML = '<div class="msm"><div class="ms-l" id="mjLista"><p class="muted">Cargando…</p></div><div class="ms-c"><div class="ms-cab" id="mjCab"><h3>💬 Mensajes</h3></div><div class="ms-hist" id="mjHist"><p class="muted">Escoja un canal o una persona a la izquierda.</p></div><div class="ms-f" id="mjForm"></div></div></div>'; }
    const r = await resumen().catch(() => null); if (!r && !M.R) { $('mjLista').innerHTML = '<div class="aviso nar">No pude traer los mensajes. Revise el internet.</div><button class="btn sec peq" id="mjRe">🔄 Intentar otra vez</button>'; $('mjRe').onclick = window.msgEntrar; return; } lista(); if (M.conv) historial();
  };
  /* Tarjeta en «Mi espacio» */
  window.msgMiTarjeta = function () {
    setTimeout(() => resumen().catch(() => {}), 50);
    return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0;color:var(--v)">💬 Mensajes del equipo</h3><span class="mi-chip" id="miMsgN" style="background:#eef6f3;color:var(--v)">…</span></div><p class="muted" style="margin:6px 0 8px">Canales por área, mensajes directos y comunicados de gerencia.</p><button class="btn peq" onclick="irA(\'mensajes\')">Abrir mensajes</button></div>';
  };
  const espera = setInterval(() => { if (typeof YO !== 'undefined' && YO) { clearInterval(espera); resumen().catch(() => {}); tiempoReal(); const t = $('t-mensajes'); if (t && !t.classList.contains('oculto')) window.msgEntrar(); } }, 1300);
})();
