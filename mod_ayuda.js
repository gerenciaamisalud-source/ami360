/* AMI SALUD 360 Nube · AYUDA CON INTELIGENCIA ARTIFICIAL (v251 · 19 dic 2026)
   Una pestaña pequeña «🤖 Ayuda» en el borde derecho de todas las pantallas y para todos los cargos. Solo habla del 360:
   cómo se hace, dónde se mira, lo propio de cada quien y qué hacer cuando algo falla. Recoge sola los últimos errores del equipo,
   arregla lo seguro (sesión, versión, núcleo TTP que no sale) y lo demás lo deja como caso para soporte.
   Las cédulas y los números largos no salen del 360: viajan tapados (DOC1) y solo la base los destapa.
   Función ayuda-ia; rpc ayuda_quien, ayuda_datos, ayuda_arreglar, ayuda_caso, ayuda_falla, ayuda_util. */
(function () {
  if (new URLSearchParams(location.search).get('pantalla')) return;
  const A = { msgs: [], docs: [], ocupado: false, err: [], rec: null, ver: '', vieja: false };
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const G = id => document.getElementById(id), dentro = () => typeof YO !== 'undefined' && YO && YO.id;
  const tapa = t => String(t || '').replace(/\b\d{6,}\b/g, '#');

  /* ═════════ Errores: se guardan los últimos y los del sistema se anotan solos ═════════ */
  const ULT = {};
  function error(que, codigo, mensaje, grave) {
    const m = tapa(mensaje).slice(0, 260); A.err.unshift({ hora: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }), en: donde(), que, codigo: String(codigo || ''), mensaje: m }); A.err = A.err.slice(0, 8);
    const k = que + codigo + m; if (!grave || !dentro() || (ULT[k] && Date.now() - ULT[k] < 600000)) return; ULT[k] = Date.now();
    try { Promise.resolve(sb.rpc('ayuda_falla', { p_que: que, p_codigo: String(codigo || ''), p_mensaje: m, p_modulo: donde(), p_version: A.ver })).catch(() => {}); } catch (x) {}
    punto(true);
  }
  /* v257 · si hay una ventana abierta encima, la ayuda sabe cuál es */
  function ventana() { const V = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"],#mcF,#taDlg')].filter(x => x.id !== 'ayPan' && x.offsetParent !== null || x.id === 'mcF' || x.id === 'taDlg').pop(), h = V && V.querySelector('h2,h3'); return h ? ' · ventana «' + h.textContent.trim().slice(0, 50) + '»' : ''; }
  function donde() { const t = G('hTitulo'), h = document.querySelector('#t-cuadros:not(.oculto) h2'); return tapa((t && t.firstChild && t.firstChild.textContent || '').trim() + (h && document.body.classList.contains('fuera-cuadros') && !/MEDICO|ESPECIALISTA/.test(dentro() ? YO.rol : '') ? ' · ' + h.textContent.trim() : '') + (/MEDICO|ESPECIALISTA/.test(dentro() ? YO.rol : '') ? '' : ventana())).slice(0, 140); }
  const f0 = window.fetch; window.fetch = async function (u, o) {
    const url = String(u && u.url || u || ''), mio = url.includes('.supabase.co/'), no = /ayuda_|ayuda-ia|\/auth\/v1\//.test(url); let r;
    try { r = await f0.apply(this, arguments); } catch (x) { if (mio && !no && x.name !== 'AbortError') error('Sin conexión con el 360', 'red', x.message, false); throw x; }
    if (mio && !no && r.status >= 400) { r.clone().text().then(t => { let j = {}; try { j = JSON.parse(t) || {}; } catch (x) {} const p = url.split('.supabase.co/')[1].split('?')[0], arch = /^storage\/v1\/object\//.test(p);
        const que = arch ? (/\/sign\//.test(p) ? 'Abrir un archivo' : 'Subir un archivo') + ' · ' + p.replace(/^storage\/v1\/object\/(sign\/|upload\/sign\/)?/, '').split('/')[0] : /^functions/.test(p) ? 'Función ' + p.split('/').pop() : ((o && o.method) || 'GET') + ' ' + p.replace('rest/v1/', '');
        const cod = j.code || j.statusCode || r.status; error(que, cod, j.message || j.error || t, r.status >= 500 || (arch && /row-level|denied|policy/i.test(t)) || /^(42|PGRST20)/.test(String(cod))); }).catch(() => {}); }
    return r;
  };
  addEventListener('error', ev => { if (ev.message && !/ResizeObserver|Script error/.test(ev.message)) error('La pantalla', 'js', ev.message + ' · ' + String(ev.filename || '').split('/').pop().split('?')[0] + ':' + ev.lineno, false); });
  addEventListener('unhandledrejection', ev => { const m = ev.reason && (ev.reason.message || ev.reason); if (m && !/aborted|Failed to fetch/i.test(String(m))) error('La pantalla', 'js', String(m), false); });

  /* ═════════ Pantalla ═════════ */
  const CSS = '#ayBot{position:fixed;right:0;top:46%;z-index:9690;background:#1c5d93;color:#fff;border:0;border-radius:14px 0 0 14px;padding:12px 7px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;writing-mode:vertical-rl;box-shadow:0 4px 14px #0004}#ayBot:hover,#ayBot:focus-visible{padding-right:12px}#ayBot.ojo::after{content:"";position:absolute;left:-5px;top:-5px;width:14px;height:14px;border-radius:50%;background:#c0392b;border:2px solid #fff}body.ay-ab #ayBot{display:none}' +
    '#ayPan{position:fixed;right:0;top:0;bottom:0;width:min(430px,100vw);z-index:9700;background:#f4f8fb;box-shadow:-8px 0 30px #0003;display:flex;flex-direction:column;font-size:15px}#ayPan header{background:#1c5d93;color:#fff;padding:12px 14px;display:flex;gap:8px;align-items:center}#ayPan header b{font-size:17px;flex:1}#ayPan header button{background:#ffffff26;color:#fff;border:0;border-radius:10px;min-width:44px;min-height:44px;font-size:15px;font-weight:700;cursor:pointer;padding:0 10px}' +
    '#ayChat{flex:1;overflow:auto;padding:12px;overscroll-behavior:contain}.ayM{border-radius:14px;padding:10px 12px;margin:0 0 10px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;color:#1d3340}.ayM.yo{background:#d8ecfb;margin-left:34px}.ayM.ia{background:#fff;border:1px solid #d5e2ec;margin-right:10px}.ayM .btn{margin:8px 6px 0 0}.ayU{font-size:13px;color:#4c6272;margin:-4px 0 12px}.ayU button{border:1px solid #bcd0df;background:#fff;border-radius:10px;padding:8px 12px;cursor:pointer;font:inherit}' +
    '.ayS{display:flex;flex-direction:column;gap:7px}.ayS button{text-align:left;border:1px solid #bcd6ea;background:#fff;border-radius:12px;padding:11px 12px;font:inherit;cursor:pointer;color:#17425f}.ayS button.mal{border-color:#e2a59d;background:#fff3f1;color:#8c2317;font-weight:700}#ayPie{display:flex;gap:7px;padding:10px;background:#fff;border-top:1px solid #d5e2ec;align-items:flex-end;padding-bottom:calc(10px + env(safe-area-inset-bottom))}#ayPie textarea{flex:1;min-width:0;min-height:46px;max-height:130px;font:inherit;font-size:16px;border:1px solid #a9c3d5;border-radius:12px;padding:10px;resize:none;box-sizing:border-box}#ayPie button{min-width:46px;min-height:46px;font-size:18px;margin:0}@media print{#ayBot,#ayPan{display:none!important}}';
  const punto = si => { const b = G('ayBot'); if (b) b.classList.toggle('ojo', !!si); };
  function montar() {
    const esta = G('ayBot'); if (!dentro()) { if (esta) esta.remove(); if (G('ayPan')) cerrar(); return; } if (esta) return;
    if (!G('ayCss')) { const s = document.createElement('style'); s.id = 'ayCss'; s.textContent = CSS; document.head.appendChild(s); }
    const b = document.createElement('button'); b.id = 'ayBot'; b.type = 'button'; b.textContent = '🤖 Ayuda'; b.setAttribute('aria-label', 'Ayuda del 360'); b.onclick = abrir; document.body.appendChild(b);
  }
  /* Los cuadros que tiene esta persona: nombre → a dónde lleva */
  function cuadros() {
    const M = new Map(); document.querySelectorAll('#t-cuadros .cz-k[data-ico], #t-cuadros .cz-m[data-ico]').forEach(x => { const t = x.classList.contains('cz-m') ? x.querySelector('b') : x.querySelector('span'), n = t && t.textContent.trim(); if (n && !M.has(n)) M.set(n, () => x.click()); });
    document.querySelectorAll('#tabs button').forEach(x => { const k = x.dataset.t, n = k && typeof TITULOS !== 'undefined' && TITULOS[k]; if (n && !M.has(n) && puedeVer(k)) M.set(n, () => irA(k)); });
    A.cu = [...new Set((A.cu || []).concat([...M.keys()]))]; return M;
  }
  function cifras() { const med = /^(MEDICO|ESPECIALISTA)$/.test(YO.rol), L = [...document.querySelectorAll('#t-cuadros .cz-k')].map(x => { const g = q => (x.querySelector(q) || {}).textContent || ''; return g('span') + ': ' + g('b') + (med ? '' : ' (' + g('small') + ')'); }); if (L.length) A.ci = tapa(L.join('\n')).slice(0, 2400); return A.ci || ''; }
  async function version() { try { const n = ((await (await f0('sw.js?x=' + Date.now(), { cache: 'no-store' })).text()).match(/ami360-v(\d+)/) || [])[1]; if (!A.ver) A.ver = n || ''; A.vieja = !!(n && A.ver && +n > +A.ver); } catch (x) {} }
  const SUG = () => { const r = YO.rol; return (r === 'GERENCIA' ? ['¿Qué debe la clínica esta semana?', '¿Cómo miro la liquidación de una persona?'] : /MEDICO|ESPECIALISTA/.test(r) ? ['¿Cómo mando la fórmula y las órdenes a recepción?', '¿Dónde veo los resultados del paciente?', '¿Dónde veo mi liquidación?'] : r === 'LABORATORIO' ? ['¿Cómo subo un resultado?', '¿Cómo imprimo una remisión?'] : ['¿Qué vendí hoy?', '¿Cuánto debo entregar hoy?', '¿Cómo hago una cotización?', '¿Cómo subo un consentimiento?']).concat('¿Qué tengo pendiente?'); };
  function pintar() {
    const z = G('ayChat'); if (!z) return; const er = A.err[0];
    z.innerHTML = (A.msgs.length ? '' : '<div class="ayM ia">Hola, ' + E(String(YO.nombre || '').split(' ')[0].toLowerCase().replace(/^./, c => c.toUpperCase())) + '. Pregúnteme lo que quiera del 360: cómo se hace, dónde se mira o qué hacer si algo no funciona.</div><div class="ayS">' + (er ? '<button type="button" class="mal" data-s="Me salió este problema: ' + E(er.que) + '. ¿Qué hago?">⚠️ Acaba de fallar algo (' + E(er.que) + '). Ayúdeme</button>' : '') + SUG().map(s => '<button type="button" data-s="' + E(s) + '">' + E(s) + '</button>').join('') + '<button type="button" class="mal" data-s="Algo no me funciona">🛠️ Algo no me funciona</button></div>') +
      A.msgs.map((m, i) => '<div class="ayM ' + (m.rol === 'yo' ? 'yo' : 'ia') + '">' + E(m.texto).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + (m.ac || []).map((a, j) => a.tipo === 'abrir' ? '<br><button type="button" class="btn peq" data-a="' + i + '-' + j + '">Abrir «' + E(a.cuadro) + '»</button>' : a.tipo === 'actualizar' ? '<br><button type="button" class="btn peq" data-a="' + i + '-' + j + '">🔄 Actualizar ahora (guarde antes)</button>' : '').join('') + '</div>' + (m.id && !m.u ? '<div class="ayU">¿Le sirvió? <button type="button" data-u="' + i + '-1">👍 Sí</button> <button type="button" data-u="' + i + '-0">👎 No</button></div>' : '')).join('') + (A.ocupado ? '<div class="ayM ia" role="status">Un momento, estoy mirando…</div>' : '');
    z.scrollTop = A.msgs.length ? z.scrollHeight : 0;
    z.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (b.dataset.s === 'Algo no me funciona') { const t = G('ayTx'); t.placeholder = 'Cuénteme: ¿qué estaba haciendo y qué pasó?'; return t.focus(); } preguntar(b.dataset.s); });
    z.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.a.split('-'); hacer(A.msgs[i].ac[j]); });
    z.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const [i, s] = b.dataset.u.split('-'), m = A.msgs[i]; m.u = 1; sb.rpc('ayuda_util', { p_id: m.id, p_si: s === '1' }).then(() => {}, () => {}); if (s === '0') A.msgs.push({ rol: 'ia', texto: 'Cuénteme qué faltó. Si quiere que lo revise soporte, escríbalo y toque «🛠️ Reportar» arriba.' }); pintar(); });
  }
  async function hacer(a) {
    if (a.tipo === 'actualizar') { try { const K = await caches.keys(); await Promise.all(K.map(k => caches.delete(k))); } catch (x) {} return location.reload(); }
    if (a.tipo === 'sesion') { try { await sb.auth.refreshSession(); } catch (x) {} return; }
    if (a.tipo === 'abrir') { const va = () => { const c = cuadros().get(a.cuadro); if (c) { c(); return true; } }; cerrar(); const mc = G('mcF'); if (mc) mc.remove(); if (va()) return; irA(document.body.classList.contains('modo-cuadros') ? 'cuadros' : 'inicio'); for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 350)); if (va()) return; } toast('Toque el cuadro «' + a.cuadro + '».'); }
  }
  async function preguntar(q) {
    q = String(q || '').trim(); if (!q || A.ocupado) return; if (!navigator.onLine) return toast('No hay internet en este equipo. Revise el wifi.', 6000);
    /* tapar documentos y números largos antes de salir */
    const t = q.replace(/\$\s?[\d.]+|\b\d{1,3}(?:[.\s]\d{3}){2,3}\b|\b\d{6,11}\b/g, m => { if (m[0] === '$') return m; const d = m.replace(/\D/g, ''); let i = A.docs.indexOf(d); if (i < 0) { if (A.docs.length >= 8) return '(número)'; i = A.docs.push(d) - 1; } return 'DOC' + (i + 1); });
    const previos = A.msgs.filter(m => m.env).map(m => ({ rol: m.rol, texto: m.env })); A.msgs.push({ rol: 'yo', texto: q, env: t }); A.ocupado = true; pintar(); await version(); cuadros();
    try {
      const { data, error: er } = await sb.functions.invoke('ayuda-ia', { body: { pregunta: t, historial: previos, docs: A.docs, modulo: donde(), cuadros: A.cu || [], cifras: cifras(), errores: A.err, version: A.ver, vieja: A.vieja } });
      if (er || !data || !data.ok) throw Error(data && data.error || 'No pude conectarme');
      A.msgs.push({ rol: 'ia', texto: data.respuesta.replace(/\bDOC(\d)\b/g, (m, n) => A.docs[n - 1] || m), env: data.respuesta, ac: data.acciones, id: data.id }); (data.acciones || []).filter(a => a.tipo === 'sesion').forEach(hacer); if ((data.acciones || []).some(a => a.tipo === 'tareas') && window.misTareasRefrescar) window.misTareasRefrescar();
    } catch (x) { A.msgs.push({ rol: 'ia', texto: '⚠️ ' + x.message + '. Intente otra vez; si es urgente, escriba qué pasó y toque «🛠️ Reportar» arriba.' }); }
    A.ocupado = false; pintar();
  }
  async function reportar() {
    const t = G('ayTx').value.trim(); if (t.length < 8) { G('ayTx').placeholder = 'Escriba aquí qué estaba haciendo y qué pasó, y toque otra vez «🛠️ Reportar».'; return G('ayTx').focus(); }
    G('ayRe').disabled = true; await version(); const { data, error: er } = await sb.rpc('ayuda_caso', { p_titulo: tapa(t).slice(0, 90), p_detalle: tapa(t), p_modulo: donde(), p_errores: A.err, p_version: A.ver }).then(x => x, e => ({ error: e })); if (G('ayRe')) G('ayRe').disabled = false; if (er) return toast('No se pudo reportar: ' + er.message, 7000);
    G('ayTx').value = ''; A.msgs.push({ rol: 'yo', texto: t }, { rol: 'ia', texto: '✅ Quedó el caso **#' + data + '** con los errores de este equipo. Lo ven gerencia y soporte.' }); pintar();
  }
  function cerrar() { const p = G('ayPan'); if (p) p.remove(); document.body.classList.remove('ay-ab'); if (A.rec) { try { A.rec.abort(); } catch (x) {} A.rec = null; } }
  function abrir() {
    if (G('ayPan')) return; if (A.de !== YO.id) { A.de = YO.id; A.msgs = []; A.docs = []; A.cu = []; A.ci = ''; }
    const d = document.createElement('aside'); d.id = 'ayPan'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Ayuda del 360');
    d.innerHTML = '<header><b>🤖 Ayuda del 360</b><button type="button" id="ayRe">🛠️ Reportar</button><button type="button" id="ayNu" title="Empezar de nuevo" aria-label="Empezar de nuevo">↺</button><button type="button" id="ayX" aria-label="Cerrar">✕</button></header><div id="ayChat" aria-live="polite"></div><div id="ayPie"><textarea id="ayTx" rows="1" aria-label="Escriba su pregunta" placeholder="Escriba o hable su pregunta"></textarea><button type="button" class="btn sec" id="ayMi" aria-label="Hablar">🎙️</button><button type="button" class="btn" id="ayOk" aria-label="Enviar">➤</button></div>';
    document.body.appendChild(d); document.body.classList.add('ay-ab'); punto(false); const t = G('ayTx'), va = () => { const q = t.value; if (A.ocupado) return; t.value = ''; preguntar(q); };
    G('ayX').onclick = cerrar; G('ayOk').onclick = va; G('ayRe').onclick = reportar; G('ayNu').onclick = () => { A.msgs = []; A.docs = []; pintar(); };
    d.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') cerrar(); else if (ev.target === t && ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); va(); } };
    G('ayMi').onclick = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Para hablar use Google Chrome.'); if (A.rec) { A.rec.stop(); return; } const r = A.rec = new SR(); r.lang = 'es-CO'; r.interimResults = true; G('ayMi').textContent = '🔴'; r.onresult = ev => { let s = ''; for (const x of ev.results) s += x[0].transcript; t.value = s; }; r.onend = () => { if (A.rec !== r) return; A.rec = null; if (!G('ayMi')) return; G('ayMi').textContent = '🎙️'; if (t.value.trim()) va(); }; try { r.start(); } catch (x) { A.rec = null; G('ayMi').textContent = '🎙️'; } };
    pintar(); if (matchMedia('(pointer:fine)').matches) t.focus();
  }
  window.ayudaAbrir = q => { abrir(); if (q) { A.msgs = []; A.docs = []; preguntar(q); } };
  setInterval(montar, 1500); montar(); version();
})();
