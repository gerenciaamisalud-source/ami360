/* AMI SALUD 360 Nube · CORREOS INSTITUCIONALES @amisaludips.com (v339 · 28 dic 2026) · solo rol GERENCIA
   Bandeja moderna por buzón (gerencia, facturación, laboratorio, farmacia, atención al usuario) dentro de «Mi espacio».
   Datos: tablas ami360.correo_buzones / correo_mensajes / correo_borradores / correo_config (RLS: solo gerencia)
   y la Edge Function «correo-inst» (IMAP/SMTP de Hostinger; las claves viven SOLO en los secretos de Supabase).
   Las respuestas que prepara Claude quedan en borrador hasta que gerencia las aprueba; el autoenvío arranca apagado.
   Entradas: window.coAbrir() · cuadro «📧 Correos institucionales» en Mi espacio.
   Usa del index: sb, YO, $, esc, toast. No toca otros módulos. */
(function () {
  if (window.coAbrir) return;
  const e = s => esc(String(s == null ? '' : s));
  const enVista = () => !!(window.czVista && window.czVista());
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !enVista();
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const FN = 'correo-inst';
  const ET = {
    proveedor_factura: ['🧾', 'Proveedor / factura', '#875800', '#fcf1d8'],
    paciente_pqrs: ['🩺', 'Paciente / PQRS', '#0b6b52', '#e5f3ee'],
    entidad_publica: ['🏛️', 'Entidad pública', '#1d4ed8', '#e7eefc'],
    banco: ['🏦', 'Banco', '#5b3fb0', '#efe9fb'],
    publicidad_spam: ['📣', 'Publicidad / spam', '#5d6a65', '#eef1ef'],
    otro: ['✉️', 'Otro', '#41524c', '#f1f4f2']
  };
  const EG = { pendiente: ['Sin gestionar', '#b42318', '#fbe8e6'], respondido: ['Respondido', '#0b6b52', '#e5f3ee'], archivado: ['Archivado', '#5d6a65', '#eef1ef'] };
  const S = { buz: [], cfg: { autoenvio: false, ia_activa: true }, est: null, L: [], B: [], tab: 'todos', f: '', q: '', sel: null, cargando: false };
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');
  const pill = (t, c, b) => '<span class="co-p" style="color:' + c + ';background:' + b + '">' + t + '</span>';
  const etq = k => { const x = ET[k] || ET.otro; return pill(x[0] + ' ' + x[1], x[2], x[3]); };
  const egp = k => { const x = EG[k] || EG.pendiente; return pill(x[0], x[1], x[2]); };
  const ini = m => String(m.de_nombre || m.de_correo || '?').replace(/["']/g, '').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const colorDe = s => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return 'hsl(' + h + ',45%,42%)'; };
  const cuando = f => { if (!f) return ''; const d = new Date(f), h = new Date(), ay = new Date(Date.now() - 864e5);
    if (d.toDateString() === h.toDateString()) return d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === ay.toDateString()) return 'Ayer';
    return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + (d.getFullYear() !== h.getFullYear() ? ' ' + d.getFullYear() : ''); };
  const listo = b => { const x = S.est && (S.est.buzones || []).find(z => z.clave === b.clave); return x ? x.configurado : b.estado === 'OK'; };
  const fnc = async (body) => { const { data, error } = await sb.functions.invoke(FN, { body }); if (error) throw new Error((data && data.error) || error.message || 'Sin respuesta de la función de correos'); if (!data || data.ok === false) throw new Error((data && data.error) || 'Sin respuesta'); return data; };

  function css() {
    if ($('coCss')) return; const s = document.createElement('style'); s.id = 'coCss';
    s.textContent =
      '#coDlg{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--bg:#f2f4f2;--acc:#0f6f5c;position:fixed;inset:0;background:rgba(8,28,23,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);z-index:95;overflow:auto;padding:14px;color:var(--ink)}' +
      '#coDlg .co-w{max-width:1320px;margin:0 auto;background:var(--bg);border-radius:22px;padding:0 0 24px;min-height:calc(100vh - 28px);box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden;animation:coIn .3s ease-out both}' +
      '@keyframes coIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '#coDlg :focus-visible{outline:3px solid #7fd3ba;outline-offset:2px}' +
      '.co-top{color:#fff;padding:20px 26px 18px;background:radial-gradient(700px 260px at 92% -40%,rgba(255,255,255,.16),transparent 65%),linear-gradient(118deg,#0a3a31 0%,#0d5a4b 48%,#0f6f5c 100%)}' +
      '.co-hd{display:flex;align-items:center;gap:16px;justify-content:space-between;flex-wrap:wrap}' +
      '.co-id{display:flex;align-items:center;gap:14px;min-width:0}.co-logo{flex:0 0 auto;width:54px;height:54px;border-radius:15px;background:#fff;display:grid;place-items:center;font-size:28px;box-shadow:0 6px 18px rgba(0,0,0,.18)}' +
      '.co-top small{display:block;font-size:12.5px;font-weight:600;letter-spacing:.4px;color:#bfe6da}.co-top h2{margin:2px 0 2px;font-size:24px;font-weight:750;letter-spacing:-.4px;color:#fff}.co-top .co-sub{font-size:13.5px;color:#e2f3ee}' +
      '.co-acc{display:flex;gap:8px;flex-wrap:wrap}.co-bt{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:9px 15px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}' +
      '.co-bt:hover{background:rgba(255,255,255,.2)}.co-bt.pri{background:#fff;color:#0d5a4b;border-color:#fff}.co-bt[disabled]{opacity:.55;cursor:wait}' +
      '.co-kp{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}.co-kp span{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:7px 12px;font-size:13px;color:#e2f3ee}.co-kp b{color:#fff;font-size:16px;margin-right:4px}' +
      '#coCuerpo{padding:18px 24px 0}' +
      '.co-c{background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px 18px;margin-bottom:16px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.04)}' +
      '.co-c h3{margin:0 0 10px;font-size:16px;font-weight:700;display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:var(--ink)}.co-hi{width:32px;height:32px;border-radius:10px;background:#e8f3ef;display:grid;place-items:center;font-size:16px;font-style:normal}' +
      '.co-n{font-style:normal;font-size:12px;font-weight:700;color:#0b6b52;background:#e5f3ee;border-radius:999px;padding:3px 9px}.co-n.r{color:#b42318;background:#fbe8e6}' +
      '.co-p{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap}' +
      '.co-rq{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px}' +
      '.co-rqi{display:flex;flex-direction:column;gap:6px;text-align:left;font:inherit;color:inherit;background:#fbfcfb;border:1px solid var(--line);border-left:4px solid #cf4a43;border-radius:14px;padding:11px 13px;cursor:pointer;transition:box-shadow .15s,transform .15s}' +
      '.co-rqi:hover{transform:translateY(-2px);box-shadow:0 10px 22px rgba(22,48,42,.08)}.co-rqi.bo{border-left-color:#d39a12}.co-rqi b{font-size:14px}.co-rqi em{font-style:normal;font-size:12.5px;color:var(--mut);line-height:1.45}' +
      '.co-tabs{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:thin}' +
      '.co-tab{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;font-weight:650;color:var(--ink);cursor:pointer}' +
      '.co-tab.on{background:var(--acc);border-color:var(--acc);color:#fff}.co-tab i{font-style:normal;font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 8px;background:#e5f3ee;color:#0b6b52}.co-tab.on i{background:rgba(255,255,255,.22);color:#fff}.co-tab i.pe{background:#fcf1d8;color:#875800}' +
      '.co-fil{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.co-ch{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 11px;font:inherit;font-size:12.5px;font-weight:650;color:var(--mut);cursor:pointer}.co-ch.on{border-color:var(--acc);color:var(--acc);background:#e8f3ef}' +
      '.co-fil input{flex:1 1 200px;min-width:160px;border:1px solid var(--line);border-radius:999px;padding:7px 14px;font:inherit;font-size:13.5px;background:#fff}' +
      '.co-sp{display:grid;grid-template-columns:minmax(320px,430px) 1fr;gap:16px;align-items:start}' +
      '.co-li{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;max-height:calc(100vh - 250px);min-height:380px;overflow-y:auto}' +
      '.co-it{display:grid;grid-template-columns:40px 1fr auto;gap:10px;width:100%;text-align:left;font:inherit;color:inherit;background:#fff;border:0;border-bottom:1px solid #eef0ee;padding:12px 14px;cursor:pointer;position:relative}' +
      '.co-it:hover{background:#f7faf9}.co-it.on{background:#e8f3ef}.co-it.nl::before{content:"";position:absolute;left:5px;top:50%;width:7px;height:7px;margin-top:-3px;border-radius:50%;background:#13a37f}' +
      '.co-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:750;font-size:14px}' +
      '.co-it .de{font-size:14px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.co-it.nl .de,.co-it.nl .as{font-weight:750}.co-it .as{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--ink)}' +
      '.co-it .rs{font-size:12.5px;color:var(--mut);margin-top:3px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.co-it .rs b{color:#0f6f5c;font-weight:700}' +
      '.co-it .mt{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}.co-it .fe{font-size:12px;color:var(--mut);white-space:nowrap;text-align:right}.co-it .fe .imp{display:block;color:#cf4a43;font-size:15px;margin-top:4px}' +
      '.co-rd{background:#fff;border:1px solid var(--line);border-radius:18px;min-height:380px;padding:20px 22px}' +
      '.co-rd h2{margin:0 0 8px;font-size:21px;line-height:1.3;color:var(--ink);letter-spacing:-.2px}.co-rd .co-meta{display:flex;gap:12px;align-items:center;margin:12px 0;flex-wrap:wrap}.co-rd .co-meta b{font-size:14.5px}.co-rd .co-meta small{color:var(--mut);font-size:12.5px;display:block}' +
      '.co-ia{background:linear-gradient(90deg,#eef8f4,#f7fbf9);border:1px solid #cfe7dd;border-radius:12px;padding:10px 12px;font-size:13.5px;margin:10px 0;color:#14473b}' +
      '.co-tb{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0;padding:10px 0;border-top:1px solid #eef0ee;border-bottom:1px solid #eef0ee}' +
      '.co-b{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:13.5px;font-weight:650;color:var(--ink);cursor:pointer}.co-b:hover{border-color:#b9cdc6;background:#f7faf9}.co-b.pri{background:var(--acc);border-color:var(--acc);color:#fff}.co-b.pri:hover{background:#0c5c4c}.co-b.roj{color:#b42318}' +
      '.co-tb select.co-b{width:auto;max-width:100%;padding:8px 10px}' +
      '.co-bd{font-size:14px;line-height:1.6;white-space:pre-wrap;word-break:break-word;color:#1f3a33}.co-bd iframe{width:100%;min-height:420px;border:0;background:#fff}' +
      '.co-adj{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.co-adj button{border:1px solid var(--line);background:#f7faf9;border-radius:10px;padding:6px 10px;font:inherit;font-size:12.5px;cursor:pointer}' +
      '.co-vac{display:grid;place-items:center;text-align:center;color:var(--mut);min-height:320px;font-size:14px}.co-vac i{font-size:44px;font-style:normal;display:block;margin-bottom:6px}' +
      '.co-pe{border:1px dashed #e0b44c;background:#fffaf0;border-radius:16px;padding:16px 18px}.co-pe h4{margin:0 0 6px;font-size:16px;color:#875800}.co-pe ol{margin:8px 0 0;padding-left:20px;font-size:13.5px;line-height:1.7}.co-pe code{background:#fff;border:1px solid #f0dca8;border-radius:6px;padding:1px 6px;font-size:12.5px}' +
      '.co-volver{display:none}' +
      '.co-modal{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--acc:#0f6f5c;position:fixed;inset:0;z-index:97;background:rgba(8,28,23,.55);display:grid;place-items:center;padding:14px}.co-mc{background:#fff;border-radius:18px;width:min(760px,100%);max-height:calc(100vh - 28px);overflow:auto;padding:18px 20px;box-shadow:0 30px 80px rgba(0,0,0,.35);color:#16302a}' +
      '.co-mc h3{margin:0 0 12px;font-size:18px}.co-mc label{display:block;font-size:12.5px;font-weight:700;color:#5d6a65;margin:10px 0 4px}.co-mc input,.co-mc select,.co-mc textarea{width:100%;box-sizing:border-box;border:1px solid #d7dfdb;border-radius:10px;padding:9px 11px;font:inherit;font-size:14px}' +
      '.co-mc textarea{min-height:200px;resize:vertical;line-height:1.5}.co-fir{white-space:pre-wrap;font-size:12.5px;color:#5d6a65;background:#f7faf9;border:1px solid #e5e7e3;border-radius:10px;padding:8px 10px;margin-top:8px}' +
      '.co-pie{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}.co-sw{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #eef0ee}.co-sw input{width:20px!important;height:20px;margin-top:2px}' +
      '.co-mia .co-bz{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}' +
      '@media(max-width:900px){#coDlg{padding:0}#coDlg .co-w{border-radius:0;min-height:100vh}.co-top{padding:16px}.co-top h2{font-size:20px}#coCuerpo{padding:14px 12px 0}' +
      '.co-sp{grid-template-columns:1fr}.co-li{max-height:none;min-height:0}.co-sp.ver .co-li{display:none}.co-sp:not(.ver) .co-rd{display:none}.co-volver{display:inline-flex}.co-kp{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}.co-kp span{flex:0 0 auto}.co-rq{grid-auto-flow:column;grid-auto-columns:86%;grid-template-columns:none;overflow-x:auto;padding-bottom:4px}.co-rd{padding:16px}.co-rd h2{font-size:18px}.co-bt span{display:none}.co-bt{padding:9px 12px}}';
    document.head.appendChild(s);
  }

  /* ---------- datos ---------- */
  async function cargar() {
    const [b, c, m, d] = await Promise.all([
      sb.from('correo_buzones').select('*').order('orden'),
      sb.from('correo_config').select('*').eq('id', 1).maybeSingle(),
      sb.from('correo_mensajes').select('id,buzon,de_nombre,de_correo,asunto,fecha,leido,etiqueta,importante,resumen_ia,resumen_origen,estado_gestion,tiene_adjuntos,extracto').eq('en_servidor', true).order('fecha', { ascending: false }).limit(400),
      sb.from('correo_borradores').select('*').in('estado', ['BORRADOR', 'APROBADO', 'ERROR']).order('creado', { ascending: false }).limit(50)
    ]);
    if (b.error) throw b.error;
    S.buz = b.data || []; S.cfg = c.data || S.cfg; S.L = m.data || []; S.B = d.data || [];
    if (!S.est) fnc({ accion: 'estado' }).then(x => { S.est = x; pintar(); }).catch(() => {});
  }
  const noLeidos = k => S.L.filter(m => !m.leido && (k === 'todos' || m.buzon === k)).length;
  const requiere = () => S.L.filter(m => m.importante && m.estado_gestion === 'pendiente');
  const porAprobar = () => S.B.filter(d => d.estado === 'BORRADOR' || d.estado === 'ERROR');

  /* ---------- pantalla ---------- */
  window.coAbrir = async function (id) {
    if (!esGer()) return T('Los correos institucionales son solo para gerencia.');
    css(); let d = $('coDlg'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'coDlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Correos institucionales');
    d.innerHTML = '<div class="co-w"><div class="co-top"><div class="co-hd"><div class="co-id"><div class="co-logo" aria-hidden="true">📧</div><div><small>AMI SALUD I.P.S. S.A.S. · solo gerencia</small><h2>Correos institucionales</h2><div class="co-sub">@amisaludips.com · gerencia, facturación, laboratorio, farmacia y atención al usuario</div></div></div>' +
      '<div class="co-acc"><button class="co-bt pri" id="coNuevo">✍️ <span>Redactar</span></button><button class="co-bt" id="coSync">↻ <span>Sincronizar</span></button><button class="co-bt" id="coAju">⚙️ <span>Ajustes</span></button><button class="co-bt" id="coX" aria-label="Cerrar">✕</button></div></div>' +
      '<div class="co-kp" id="coKp"></div></div><div id="coCuerpo"><p class="muted">Cargando correos…</p></div></div>';
    document.body.appendChild(d);
    $('coX').onclick = () => d.remove(); d.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !document.querySelector('.co-modal')) d.remove(); });
    $('coNuevo').onclick = () => redactar({}); $('coSync').onclick = sincronizar; $('coAju').onclick = ajustes;
    try { await cargar(); } catch (x) { $('coCuerpo').innerHTML = '<div class="co-c"><b>No se pudieron cargar los correos.</b><p class="muted">' + e(err(x)) + '</p></div>'; return; }
    if (id) { const m = S.L.find(z => z.id === +id); if (m) { S.tab = 'todos'; S.sel = m.id; } }
    pintar(); if (S.sel) abrir(S.sel);
  };

  function pintar() {
    if (!$('coCuerpo')) return;
    const ult = S.buz.map(b => b.ultimo_sync).filter(Boolean).sort().pop(), rq = requiere(), pa = porAprobar();
    $('coKp').innerHTML = '<span><b>' + noLeidos('todos') + '</b>sin leer</span><span><b>' + rq.length + '</b>requieren gerencia</span><span><b>' + pa.length + '</b>borradores por aprobar</span>' +
      '<span><b>' + S.buz.filter(listo).length + '/' + (S.buz.length || 5) + '</b>buzones conectados</span><span>' + (ult ? 'Última sincronización: ' + new Date(ult).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Aún sin sincronizar') + ' · cada 10 min</span>' +
      '<span>Autoenvío: <b style="font-size:13px">' + (S.cfg.autoenvio ? 'ENCENDIDO' : 'apagado') + '</b></span>';
    const rqH = rq.slice(0, 8).map(m => '<button class="co-rqi" data-co-ab="' + m.id + '"><span style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + etq(m.etiqueta) + pill(e(m.buzon), '#41524c', '#f1f4f2') + '<small class="muted" style="margin-left:auto">' + cuando(m.fecha) + '</small></span><b>' + e(m.asunto) + '</b><em>' + e(m.de_nombre || m.de_correo) + ' · ' + e(m.resumen_ia || m.extracto || '') + '</em></button>').join('') +
      pa.slice(0, 6).map(dd => '<button class="co-rqi bo" data-co-bo="' + dd.id + '"><span style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + pill(dd.origen === 'claude' ? '🤖 Borrador de Claude' : '✍️ Borrador', '#875800', '#fcf1d8') + (dd.estado === 'ERROR' ? pill('No salió', '#b42318', '#fbe8e6') : '') + pill(e(dd.buzon), '#41524c', '#f1f4f2') + '</span><b>' + e(dd.asunto || '(sin asunto)') + '</b><em>Para ' + e(dd.para) + ' · ' + e(String(dd.cuerpo || '').slice(0, 120)) + '</em></button>').join('');
    const tabs = [{ clave: 'todos', nombre: 'Todos' }].concat(S.buz).map(b => { const ok = b.clave === 'todos' || listo(b), n = noLeidos(b.clave);
      return '<button class="co-tab' + (S.tab === b.clave ? ' on' : '') + '" data-co-tab="' + b.clave + '">' + (b.clave === 'todos' ? '📥 Todos' : e(b.direccion.split('@')[0])) + (ok ? (n ? '<i>' + n + '</i>' : '') : '<i class="pe">sin clave</i>') + '</button>'; }).join('');
    const F = [['', 'Todos'], ['pend', 'Sin gestionar']].concat(Object.keys(ET).filter(k => k !== 'otro').map(k => [k, ET[k][0] + ' ' + ET[k][1]]));
    const bz = S.buz.find(b => b.clave === S.tab);
    $('coCuerpo').innerHTML =
      '<div class="co-c"><h3><i class="co-hi">🚩</i>Lo que requiere gerencia<em class="co-n' + (rq.length + pa.length ? ' r' : '') + '">' + (rq.length + pa.length) + '</em><small class="muted" style="font-weight:500;font-size:12.5px">Correos importantes sin gestionar y respuestas esperando su aprobación</small></h3>' +
      (rqH ? '<div class="co-rq">' + rqH + '</div>' : '<p class="muted" style="margin:0">Nada pendiente. Cuando llegue algo de una entidad, un paciente o un cobro, aparece aquí.</p>') + '</div>' +
      '<div class="co-tabs" role="tablist">' + tabs + '</div>' +
      (bz && !listo(bz) ? pendiente(bz) : S.tab === 'todos' && S.buz.length && !S.buz.some(listo) && !S.L.length ? pendiente(S.buz[0]) :
        '<div class="co-fil">' + F.map(x => '<button class="co-ch' + (S.f === x[0] ? ' on' : '') + '" data-co-f="' + x[0] + '">' + x[1] + '</button>').join('') + '<input id="coQ" type="search" placeholder="Buscar por remitente o asunto" value="' + e(S.q) + '"></div>' +
        '<div class="co-sp' + (S.sel ? ' ver' : '') + '" id="coSp"><div class="co-li" id="coLi">' + lista() + '</div><div class="co-rd" id="coRd">' + (S.sel ? '<p class="muted">Abriendo…</p>' : '<div class="co-vac"><div><i>📬</i>Escoja un correo para leerlo.<br><small>El resumen y la etiqueta los sugiere la IA; usted los puede cambiar.</small></div></div>') + '</div></div>');
    $('coCuerpo').querySelectorAll('[data-co-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.coTab; S.sel = null; pintar(); });
    $('coCuerpo').querySelectorAll('[data-co-f]').forEach(b => b.onclick = () => { S.f = b.dataset.coF; repintarLista(); $('coCuerpo').querySelectorAll('[data-co-f]').forEach(z => z.classList.toggle('on', z.dataset.coF === S.f)); });
    $('coCuerpo').querySelectorAll('[data-co-ab]').forEach(b => b.onclick = () => { S.tab = 'todos'; S.sel = +b.dataset.coAb; pintar(); abrir(S.sel); });
    $('coCuerpo').querySelectorAll('[data-co-bo]').forEach(b => b.onclick = () => revisarBorrador(S.B.find(z => z.id === +b.dataset.coBo)));
    if ($('coQ')) $('coQ').oninput = ev => { S.q = ev.target.value; repintarLista(); };
    enlazarLista();
    if (S.sel && $('coRd') && $('coRd').dataset.id !== String(S.sel)) pintarLector(S.L.find(m => m.id === S.sel), null);
  }
  function filtrados() {
    const q = S.q.trim().toLowerCase();
    return S.L.filter(m => (S.tab === 'todos' || m.buzon === S.tab) && (!S.f || (S.f === 'pend' ? m.estado_gestion === 'pendiente' : m.etiqueta === S.f)) &&
      (!q || (String(m.de_nombre || '') + ' ' + String(m.de_correo || '') + ' ' + String(m.asunto || '')).toLowerCase().indexOf(q) >= 0));
  }
  function lista() {
    const L = filtrados();
    if (!L.length) return '<div class="co-vac"><div><i>🗂️</i>' + (S.L.length ? 'No hay correos con ese filtro.' : 'Todavía no han llegado correos a los buzones conectados.') + '</div></div>';
    return L.map(m => '<button class="co-it' + (m.leido ? '' : ' nl') + (S.sel === m.id ? ' on' : '') + '" data-co-m="' + m.id + '"><span class="co-av" style="background:' + colorDe(m.de_correo) + '">' + e(ini(m)) + '</span>' +
      '<span style="min-width:0"><div class="de">' + e(m.de_nombre || m.de_correo) + '</div><div class="as">' + (m.tiene_adjuntos ? '📎 ' : '') + e(m.asunto) + '</div>' +
      '<div class="rs">' + (m.resumen_ia ? '<b>' + (m.resumen_origen === 'ia' ? '✨ ' : '') + '</b>' + e(m.resumen_ia) : e(m.extracto || '')) + '</div>' +
      '<div class="mt">' + etq(m.etiqueta) + (m.estado_gestion !== 'pendiente' ? egp(m.estado_gestion) : '') + (S.tab === 'todos' ? pill(e(m.buzon), '#41524c', '#f1f4f2') : '') + '</div></span>' +
      '<span class="fe">' + cuando(m.fecha) + (m.importante && m.estado_gestion === 'pendiente' ? '<span class="imp" title="Requiere gerencia">●</span>' : '') + '</span></button>').join('');
  }
  function repintarLista() { if ($('coLi')) { $('coLi').innerHTML = lista(); enlazarLista(); } }
  function enlazarLista() { if ($('coLi')) $('coLi').querySelectorAll('[data-co-m]').forEach(b => b.onclick = () => { S.sel = +b.dataset.coM; $('coSp').classList.add('ver'); $('coLi').querySelectorAll('.co-it').forEach(z => z.classList.toggle('on', z === b)); abrir(S.sel); if (innerWidth < 900) { const r = $('coRd'); if (r) r.scrollIntoView({ block: 'start' }); } }); }

  function pendiente(b) {
    const K = 'MAIL_' + b.clave.toUpperCase();
    return '<div class="co-c"><div class="co-pe"><h4>⏳ Pendiente de crear el buzón / poner la clave</h4><p style="margin:0;font-size:14px"><b>' + e(b.direccion) + '</b> todavía no está conectado' + (b.estado === 'ERROR' && b.ultimo_error ? '. Último error: <span style="color:#b42318">' + e(b.ultimo_error) + '</span>' : '.') + '</p><ol>' +
      '<li>Entre a <b>hpanel.hostinger.com</b> con la cuenta de gerencia › <b>Correos</b> › <b>amisaludips.com</b> › <b>Administrar</b>.</li>' +
      '<li>Toque <b>Crear cuenta de correo</b>: nombre <code>' + e(b.direccion.split('@')[0]) + '</code>, una clave segura (12 o más caracteres) y <b>Crear</b>. Guarde la clave en Gerencia › Claves.</li>' +
      '<li>En <b>supabase.com</b> › proyecto ami-salud-360 › <b>Edge Functions</b> › <b>Secrets</b> › <b>Add new secret</b>, cree dos secretos:<br><code>' + K + '_USER</code> = <code>' + e(b.direccion) + '</code><br><code>' + K + '_PASS</code> = la clave del paso 2.</li>' +
      '<li>Vuelva aquí y toque <b>↻ Sincronizar</b>. La pestaña queda con su contador de no leídos. Si sale error de clave, revise que la copió igual.</li></ol>' +
      '<p class="muted" style="margin:10px 0 0;font-size:12.5px">Servidores de Hostinger: entrada imap.hostinger.com (993, SSL) · salida smtp.hostinger.com (465, SSL). La clave nunca se guarda en el 360 ni en las tablas.</p></div></div>';
  }

  /* ---------- lector ---------- */
  function pintarLector(m, full) {
    const rd = $('coRd'); if (!rd || !m) return; rd.dataset.id = m.id;
    const bz = S.buz.find(b => b.clave === m.buzon) || {};
    rd.innerHTML = '<button class="co-b co-volver" id="coVolver" style="margin-bottom:10px">← Volver a la bandeja</button>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + etq(m.etiqueta) + egp(m.estado_gestion) + pill('📥 ' + e(bz.direccion || m.buzon), '#41524c', '#f1f4f2') + (m.importante ? pill('🚩 Requiere gerencia', '#b42318', '#fbe8e6') : '') + '</div>' +
      '<h2 style="margin-top:10px">' + e(m.asunto) + '</h2>' +
      '<div class="co-meta"><span class="co-av" style="background:' + colorDe(m.de_correo) + '">' + e(ini(m)) + '</span><div><b>' + e(m.de_nombre || m.de_correo) + '</b><small>' + e(m.de_correo || '') + ' · ' + new Date(m.fecha).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + (full && full.para ? ' · para ' + e(full.para) : '') + '</small></div></div>' +
      (m.resumen_ia ? '<div class="co-ia">' + (m.resumen_origen === 'ia' ? '✨ <b>Resumen IA:</b> ' : '📝 <b>Resumen:</b> ') + e(m.resumen_ia) + '</div>' : '') +
      '<div class="co-tb"><button class="co-b pri" id="coRes">↩️ Responder</button><button class="co-b" id="coRe">↪️ Reenviar</button><button class="co-b" id="coArc">🗄️ Archivar</button><button class="co-b" id="coLei">' + (m.leido ? '✉️ Marcar no leído' : '✅ Marcar leído') + '</button>' +
      (m.estado_gestion === 'pendiente' ? '<button class="co-b" id="coGes">✔️ Ya lo gestioné</button>' : '') +
      '<select id="coEt" class="co-b" title="Cambiar etiqueta" aria-label="Cambiar etiqueta">' + Object.keys(ET).map(k => '<option value="' + k + '"' + (k === m.etiqueta ? ' selected' : '') + '>' + ET[k][0] + ' ' + ET[k][1] + '</option>').join('') + '</select></div>' +
      '<div class="co-adj" id="coAdj"></div><div class="co-bd" id="coBd">' + (full && full.texto ? e(full.texto) : '<span class="muted">Cargando el mensaje…</span>') + '</div>';
    $('coVolver').onclick = () => { S.sel = null; $('coSp').classList.remove('ver'); };
    $('coRes').onclick = () => redactar({ responder: m, full });
    $('coRe').onclick = () => redactar({ reenviar: m, full });
    $('coArc').onclick = () => accion(m, 'archivar');
    $('coLei').onclick = () => accion(m, m.leido ? 'no_leido' : 'leido');
    if ($('coGes')) $('coGes').onclick = async () => { const { error } = await sb.from('correo_mensajes').update({ estado_gestion: 'respondido', gestionado_por: (YO && YO.nombre) || 'gerencia', gestionado_en: new Date().toISOString() }).eq('id', m.id); if (error) return T('No se guardó: ' + err(error)); m.estado_gestion = 'respondido'; T('✓ Marcado como gestionado.'); pintar(); };
    $('coEt').onchange = async ev => { const v = ev.target.value; const { error } = await sb.from('correo_mensajes').update({ etiqueta: v, importante: v === 'publicidad_spam' ? false : m.importante }).eq('id', m.id); if (error) return T('No se guardó: ' + err(error)); m.etiqueta = v; if (v === 'publicidad_spam') m.importante = false; T('✓ Etiqueta cambiada.'); repintarLista(); };
  }
  async function abrir(id) {
    const m = S.L.find(z => z.id === id); if (!m) return;
    const { data: c } = await sb.from('correo_mensajes').select('texto,para,cc,adjuntos,responder_a,message_id').eq('id', id).maybeSingle();
    const full = Object.assign({}, c || {}); pintarLector(m, full);
    const bz = S.buz.find(b => b.clave === m.buzon); if (bz && !listo(bz)) return;
    try {
      const r = await fnc({ accion: 'leer', id }); const x = r.mensaje; if (S.sel !== id) return;
      full.texto = x.texto || full.texto; full.html = x.html; full.adjuntos = x.adjuntos; full.de = x.de;
      if (!m.leido) { m.leido = true; const b = S.buz.find(z => z.clave === m.buzon); repintarLista(); if (b) pintarKp(); if ($('coLei')) $('coLei').textContent = '✉️ Marcar no leído'; }
      cuerpo(m, full);
    } catch (x) { if ($('coBd') && S.sel === id) { if (!full.texto) $('coBd').innerHTML = '<span class="muted">No se pudo traer el mensaje del servidor: ' + e(err(x)) + '</span>'; else $('coBd').insertAdjacentHTML('afterbegin', '<div class="muted" style="font-size:12px;margin-bottom:6px">Mostrando la copia guardada (' + e(err(x)) + ').</div>'); } }
  }
  function pintarKp() { const k = $('coKp'); if (k && k.firstChild) k.firstChild.innerHTML = '<b>' + noLeidos('todos') + '</b>sin leer'; }
  function cuerpo(m, full) {
    const bd = $('coBd'); if (!bd) return;
    const adj = (full.adjuntos || []).filter(a => !a.inline);
    $('coAdj').innerHTML = adj.map(a => '<button data-co-adj="' + a.idx + '">📎 ' + e(a.nombre) + ' <span class="muted">' + Math.max(1, Math.round((a.tam || 0) / 1024)) + ' KB</span></button>').join('');
    $('coAdj').querySelectorAll('[data-co-adj]').forEach(b => b.onclick = () => bajar(m.id, +b.dataset.coAdj));
    if (full.html) {
      // El HTML del correo va aislado: sin scripts, sin formularios y sin cargar nada del 360.
      const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox'); f.setAttribute('referrerpolicy', 'no-referrer'); f.title = 'Contenido del correo';
      f.srcdoc = '<!doctype html><meta charset="utf-8"><base target="_blank"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f3a33;margin:0;word-break:break-word}img{max-width:100%;height:auto}</style>' + full.html;
      bd.innerHTML = ''; bd.style.whiteSpace = 'normal'; bd.appendChild(f);
      f.onload = () => { try { f.style.height = Math.min(4000, Math.max(300, f.contentDocument.body.scrollHeight + 30)) + 'px'; } catch (x) {} };
    } else bd.textContent = full.texto || '(Mensaje sin texto)';
  }
  async function bajar(id, idx) {
    T('Descargando el adjunto…');
    try { const r = await fnc({ accion: 'adjunto', id, idx }); const bin = atob(r.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: r.tipo || 'application/octet-stream' })); a.download = r.nombre || 'adjunto'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (x) { T('No se pudo descargar: ' + err(x), 6000); }
  }
  async function accion(m, a) {
    const bz = S.buz.find(b => b.clave === m.buzon);
    try {
      if (bz && listo(bz)) await fnc(a === 'archivar' ? { accion: 'archivar', id: m.id } : { accion: 'marcar', id: m.id, leido: a === 'leido' });
      else { const { error } = await sb.from('correo_mensajes').update(a === 'archivar' ? { estado_gestion: 'archivado' } : { leido: a === 'leido' }).eq('id', m.id); if (error) throw error; }
      if (a === 'archivar') { S.L = S.L.filter(z => z.id !== m.id); S.sel = null; T('🗄️ Archivado en el servidor.'); pintar(); return; }
      m.leido = a === 'leido'; T(m.leido ? '✓ Marcado como leído.' : '✓ Marcado como no leído.'); pintarLector(m, null); abrir(m.id); repintarLista(); pintarKp();
    } catch (x) { T('No se pudo: ' + err(x), 6000); }
  }

  /* ---------- redactar / responder / reenviar / borradores ---------- */
  const firmaTxt = b => (b && b.firma && b.firma.trim()) || ('—\n' + ((b && b.nombre) || 'AMI SALUD IPS') + '\nAMI SALUD I.P.S. S.A.S. · NIT 901.164.275-0\nCarrera 4 # 6-23, Anserma, Caldas\nWhatsApp 311 362 0668 · Llamadas 24 horas 606 347 0173\n' + ((b && b.direccion) || '') + ' · amisaludips.com');
  function modal(html) { const w = document.createElement('div'); w.className = 'co-modal'; w.innerHTML = '<div class="co-mc" role="dialog">' + html + '</div>'; document.body.appendChild(w); w.onclick = ev => { if (ev.target === w) w.remove(); }; return w; }
  function redactar(o) {
    const ok = S.buz.filter(listo), org = o.responder || o.reenviar, full = o.full || {}, d = o.borrador || null;
    const buzon = d ? d.buzon : org ? org.buzon : (ok[0] || S.buz[0] || {}).clave;
    const cita = org ? '\n\n\n— El ' + new Date(org.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ', ' + (org.de_nombre || org.de_correo) + ' escribió:\n' + String(full.texto || org.extracto || '').split('\n').slice(0, 40).map(l => '> ' + l).join('\n') : '';
    const asunto = d ? d.asunto : o.responder ? (/^re:/i.test(org.asunto) ? org.asunto : 'Re: ' + org.asunto) : o.reenviar ? (/^(rv|fwd?):/i.test(org.asunto) ? org.asunto : 'RV: ' + org.asunto) : '';
    const para = d ? d.para : o.responder ? (full.responder_a || org.de_correo || '') : '';
    const tit = d ? (d.origen === 'claude' ? '🤖 Borrador preparado por Claude' : '✍️ Borrador') : o.responder ? '↩️ Responder' : o.reenviar ? '↪️ Reenviar' : '✍️ Nuevo correo';
    const w = modal('<h3>' + tit + '</h3>' + (d && d.origen === 'claude' ? '<p class="muted" style="margin:-6px 0 6px;font-size:13px">Revíselo y corríjalo si hace falta. Solo sale cuando usted toque «Aprobar y enviar».</p>' : '') + (d && d.error ? '<p style="color:#b42318;font-size:13px;margin:0">No salió la vez pasada: ' + e(d.error) + '</p>' : '') +
      '<label for="coDe">Desde</label><select id="coDe">' + S.buz.map(b => '<option value="' + b.clave + '"' + (b.clave === buzon ? ' selected' : '') + (listo(b) ? '' : ' disabled') + '>' + e(b.nombre) + ' · ' + e(b.direccion) + (listo(b) ? '' : ' (sin clave)') + '</option>').join('') + '</select>' +
      '<label for="coPara">Para</label><input id="coPara" type="text" inputmode="email" autocomplete="off" placeholder="correo@ejemplo.com (varios separados por coma)" value="' + e(para) + '">' +
      '<label for="coCc">CC (opcional)</label><input id="coCc" type="text" autocomplete="off" value="' + e(d ? d.cc || '' : '') + '">' +
      '<label for="coAs">Asunto</label><input id="coAs" type="text" maxlength="250" value="' + e(asunto) + '">' +
      '<label for="coTx">Mensaje</label><textarea id="coTx" placeholder="Escriba aquí…">' + e(d ? d.cuerpo : cita) + '</textarea>' +
      (o.reenviar && org.tiene_adjuntos ? '<label style="display:flex;gap:8px;align-items:center;font-weight:600;color:#16302a"><input type="checkbox" id="coConAdj" checked style="width:18px;height:18px"> Incluir los adjuntos del correo original</label>' : '') +
      '<div class="co-fir" id="coFir"></div>' +
      (ok.length ? '' : '<p style="color:#875800;font-size:13px">Ningún buzón tiene clave todavía: puede guardar el borrador, pero no enviarlo.</p>') +
      '<div class="co-pie">' + (d ? '<button class="co-b roj" id="coDesc">🗑️ Descartar</button>' : '') + '<button class="co-b" id="coCan">Cancelar</button><button class="co-b" id="coGuar">💾 Guardar borrador</button><button class="co-b pri" id="coEnv"' + (ok.length ? '' : ' disabled') + '>' + (d ? '✅ Aprobar y enviar' : '📤 Enviar') + '</button></div>');
    const fir = () => { $('coFir').textContent = firmaTxt(S.buz.find(b => b.clave === $('coDe').value)); }; fir(); $('coDe').onchange = fir;
    const tx = $('coTx'); tx.focus(); try { tx.setSelectionRange(0, 0); } catch (x) {}
    const datos = () => ({ buzon: $('coDe').value, para: $('coPara').value.trim(), cc: $('coCc').value.trim(), asunto: $('coAs').value.trim(), cuerpo: $('coTx').value });
    $('coCan').onclick = () => w.remove();
    if ($('coDesc')) $('coDesc').onclick = async () => { if (!confirm('¿Descartar este borrador? No se envía.')) return; const { error } = await sb.from('correo_borradores').update({ estado: 'DESCARTADO' }).eq('id', d.id); if (error) return T('No se pudo: ' + err(error)); w.remove(); T('Borrador descartado.'); await cargar(); pintar(); };
    $('coGuar').onclick = async () => { const x = datos(); if (!x.para) return T('Escriba el destinatario.');
      const r = d ? await sb.from('correo_borradores').update(Object.assign(x, { estado: 'BORRADOR', error: null })).eq('id', d.id) : await sb.from('correo_borradores').insert(Object.assign(x, { origen: 'gerencia', estado: 'BORRADOR', en_respuesta_a: o.responder ? org.id : null, reenviar_de: o.reenviar ? org.id : null }));
      if (r.error) return T('No se guardó: ' + err(r.error)); w.remove(); T('💾 Borrador guardado.'); await cargar(); pintar(); };
    $('coEnv').onclick = async () => { const x = datos(); if (!x.para) return T('Escriba el destinatario.'); if (!x.cuerpo.trim()) return T('Escriba el mensaje.');
      const b = $('coEnv'); b.disabled = true; b.textContent = 'Enviando…';
      try {
        if (d) await fnc({ accion: 'enviar_borrador', id: d.id, cambios: x });
        else await fnc(Object.assign({ accion: 'enviar', en_respuesta_a: o.responder ? org.id : null, reenviar_de: o.reenviar ? org.id : null, con_adjuntos: !!($('coConAdj') && $('coConAdj').checked) }, x));
        w.remove(); T('📤 Enviado desde ' + x.buzon + '@amisaludips.com.'); if (o.responder) org.estado_gestion = 'respondido'; await cargar(); pintar();
      } catch (z) { b.disabled = false; b.textContent = d ? '✅ Aprobar y enviar' : '📤 Enviar'; T('No se envió: ' + err(z), 7000); }
    };
  }
  async function revisarBorrador(d) { if (!d) return; let org = null; if (d.en_respuesta_a) org = S.L.find(m => m.id === d.en_respuesta_a) || null; redactar({ borrador: d, responder: null, full: {}, _org: org }); }

  async function sincronizar() {
    const b = $('coSync'); if (b.disabled) return; b.disabled = true; b.innerHTML = '↻ <span>Sincronizando…</span>';
    try { const r = await fnc({ accion: 'sync' }); const n = (r.resultado || []).reduce((s, x) => s + (x.nuevos || 0), 0), mal = (r.resultado || []).filter(x => x.estado === 'ERROR'), sin = (r.resultado || []).filter(x => x.estado === 'SIN_CLAVE').length;
      T((n ? '📥 ' + n + ' correo' + (n > 1 ? 's' : '') + ' nuevo' + (n > 1 ? 's' : '') + '. ' : 'Sin correos nuevos. ') + (mal.length ? '⚠️ Error en ' + mal.map(x => x.buzon).join(', ') + '. ' : '') + (sin ? sin + ' buzón(es) sin clave.' : ''), 6000);
      S.est = null; await cargar(); pintar();
    } catch (x) { T('No se pudo sincronizar: ' + err(x), 7000); }
    b.disabled = false; b.innerHTML = '↻ <span>Sincronizar</span>';
  }
  function ajustes() {
    const w = modal('<h3>⚙️ Ajustes de correos institucionales</h3>' +
      '<div class="co-sw"><input type="checkbox" id="coAuto"' + (S.cfg.autoenvio ? ' checked' : '') + '><div><b>Autoenvío de respuestas de Claude</b><br><span class="muted" style="font-size:13px">Apagado: todo lo que prepare Claude queda en borrador hasta que usted lo apruebe (recomendado). Encendido: el cron envía solo los borradores de Claude cada 10 minutos.</span></div></div>' +
      '<div class="co-sw"><input type="checkbox" id="coIa"' + (S.cfg.ia_activa !== false ? ' checked' : '') + '><div><b>Resumen y etiqueta con IA</b><br><span class="muted" style="font-size:13px">Usa la clave de IA que ya tienen las funciones del 360. Si se apaga, se clasifican por reglas sencillas.</span></div></div>' +
      '<h4 style="margin:14px 0 4px">Buzones y firmas</h4>' + S.buz.map(b => '<details style="border:1px solid #e5e7e3;border-radius:12px;padding:8px 12px;margin:6px 0"><summary style="cursor:pointer"><b>' + e(b.direccion) + '</b> ' + (listo(b) ? (b.estado === 'ERROR' ? pill('Error', '#b42318', '#fbe8e6') : pill('Conectado', '#0b6b52', '#e5f3ee')) : pill('Sin clave', '#875800', '#fcf1d8')) + '</summary>' +
        (b.ultimo_error ? '<p style="color:#b42318;font-size:12.5px">' + e(b.ultimo_error) + '</p>' : '') + '<label>Nombre que ve quien recibe</label><input data-co-nom="' + b.clave + '" value="' + e(b.nombre) + '"><label>Firma (vacía = firma institucional por defecto)</label><textarea data-co-fir="' + b.clave + '" style="min-height:110px" placeholder="' + e(firmaTxt(Object.assign({}, b, { firma: '' }))) + '">' + e(b.firma || '') + '</textarea></details>').join('') +
      '<div class="co-pie"><button class="co-b" id="coAjC">Cerrar</button><button class="co-b pri" id="coAjG">Guardar</button></div>');
    $('coAjC').onclick = () => w.remove();
    $('coAjG').onclick = async () => {
      const auto = $('coAuto').checked; if (auto && !S.cfg.autoenvio && !confirm('Con el autoenvío encendido, las respuestas de Claude salen sin su aprobación. ¿Encenderlo?')) return;
      const r = await sb.from('correo_config').update({ autoenvio: auto, ia_activa: $('coIa').checked, actualizado: new Date().toISOString() }).eq('id', 1); if (r.error) return T('No se guardó: ' + err(r.error));
      for (const b of S.buz) { const n = w.querySelector('[data-co-nom="' + b.clave + '"]').value.trim(), f = w.querySelector('[data-co-fir="' + b.clave + '"]').value.trim();
        if (n !== b.nombre || f !== (b.firma || '')) { const x = await sb.from('correo_buzones').update({ nombre: n || b.nombre, firma: f || null }).eq('clave', b.clave); if (x.error) return T('No se guardó la firma: ' + err(x.error)); } }
      w.remove(); T('✓ Ajustes guardados.'); await cargar(); pintar();
    };
  }

  /* ---------- cuadro en «Mi espacio» ---------- */
  async function mia() {
    const sec = $('t-mi'); if (!sec) return; let c = $('coMia');
    if (!esGer()) { if (c) c.remove(); return; }
    try { await cargar(); } catch (x) { if (c) c.remove(); return; }
    css();
    if (!c) { c = document.createElement('div'); c.id = 'coMia'; c.className = 'card co-mia'; const ext = $('miExtras'); if (ext) ext.before(c); else sec.appendChild(c); }
    const rq = requiere(), pa = porAprobar(), nl = noLeidos('todos'), con = S.buz.filter(listo).length;
    c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📧 Correos institucionales</h3><button class="btn peq" id="coMiaAb">Abrir bandeja</button></div>' +
      '<p class="muted" style="margin:6px 0 0">' + (con ? nl + ' sin leer · ' + (rq.length + pa.length) + ' requieren gerencia' + (pa.length ? ' (' + pa.length + ' borrador' + (pa.length > 1 ? 'es' : '') + ' por aprobar)' : '') : 'Pendiente de crear los buzones en Hostinger y poner las claves. Toque «Abrir bandeja» para ver los pasos.') + '</p>' +
      '<div class="co-bz">' + S.buz.map(b => { const n = noLeidos(b.clave); return listo(b) ? pill('📥 ' + e(b.direccion.split('@')[0]) + (n ? ' · ' + n : ''), '#0b6b52', '#e5f3ee') : pill('⏳ ' + e(b.direccion.split('@')[0]) + ' · sin clave', '#875800', '#fcf1d8'); }).join('') + '</div>' +
      (rq.length ? '<div style="font-size:13px;line-height:1.6">' + rq.slice(0, 3).map(m => '🚩 <a href="#" data-co-mi="' + m.id + '" style="color:var(--t)"><b>' + e(m.de_nombre || m.de_correo) + '</b> · ' + e(m.asunto) + '</a>').join('<br>') + '</div>' : '');
    $('coMiaAb').onclick = () => window.coAbrir();
    c.querySelectorAll('[data-co-mi]').forEach(a => a.onclick = ev => { ev.preventDefault(); window.coAbrir(+a.dataset.coMi); });
  }
  window.coMia = mia;
  const espera = setInterval(() => { if (typeof window.cargarMi === 'function' && !window.cargarMi.__co) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { mia(); } catch (x) {} return r; }; window.cargarMi.__co = 1; clearInterval(espera); } }, 900);
})();
