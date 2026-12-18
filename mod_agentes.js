/* AMI SALUD 360 Nube · AGENTES (v216 · 18 dic 2026)
   Estructura: Gerencia → Claude (coordinador) → un agente por área. Cada agente revisa la base cada 10 minutos, anota lo que encuentra
   y lo cierra solo cuando se arregla. No escribe a clientes ni al personal ni cambia datos: solo avisa a gerencia.
   Base: agentes, agente_hallazgos; rpc agentes_ver, agentes_correr, agente_descartar. Solo gerencia. */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA' && !window.CZ_VISTA;
  const N = { ROJO: ['#c0392b', 'Urgente'], NARANJA: ['#b45f00', 'Por atender'], INFO: ['#4d635d', 'Para saber'] }, PROX = ['360', 'Citas', 'Manager', 'Correos', 'Publicidad'];
  let D = null, SEL = null, ERR = '';
  const hace = t => { if (!t) return 'todavía no ha corrido'; const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 2 ? 'revisó hace un momento' : m < 60 ? 'revisó hace ' + m + ' min' : 'revisó hace ' + Math.round(m / 60) + ' h'; };
  document.head.insertAdjacentHTML('beforeend', '<style>.agR{display:flex;flex-direction:column;align-items:center}.agN{background:#fff;border:2px solid #cfe3dd;border-radius:16px;padding:12px 16px;text-align:center;color:#17324d}.agN b{display:block;font-size:17px}.agN small{color:#4d635d;font-size:13.5px}.agL{width:2px;height:20px;background:#9cc7bb}.agF{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;width:100%;border-top:2px solid #9cc7bb;padding-top:16px}button.agN{width:100%;cursor:pointer;font:inherit;text-transform:none;min-height:132px}button.agN:hover,button.agN[aria-pressed=true]{border-color:#0f6f5c;background:#f1f8f6}.agN i{font-style:normal;font-size:26px;display:block}.agN .agC{display:block;margin-top:6px;font-weight:800;font-size:15px}.agH{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:12px 2px;border-top:1px solid #e1ece8}.agH p{margin:2px 0 0;font-size:14px;color:#3d544d}.agH .agQ{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}@media(max-width:640px){.agH{grid-template-columns:1fr}.agH .agQ{justify-content:flex-start}}</style>');

  /* El menú y la pantalla se arman desde aquí */
  function montar() {
    if (document.getElementById('t-agentes') || typeof TITULOS === 'undefined') return;
    TITULOS.agentes = 'Agentes';
    const b = document.querySelector('#tabs [data-t="tablero"]'), s = document.getElementById('t-th'); if (!b || !s) return;
    const n = document.createElement('button'); n.dataset.t = 'agentes'; n.className = 'gerencia oculto'; n.innerHTML = '<span class="ico">🤖</span>Agentes <span class="badge oculto" id="agBadge">0</span>'; n.onclick = () => irA('agentes'); b.after(n);
    const x = document.createElement('section'); x.id = 't-agentes'; x.className = 'oculto'; s.before(x);
    const o = window.irA; window.irA = function (t) { if (t === 'agentes' && !ger()) t = 'mi'; const r = o.call(this, t); if (t === 'agentes') window.agEntrar(); return r; };
  }
  async function traer() { const { data, error } = await sb.rpc('agentes_ver'); ERR = error ? error.message : ''; if (!error) D = data; return D; }
  const de = id => D.hallazgos.filter(h => h.agente === id), urg = L => L.filter(h => h.nivel === 'ROJO').length;
  function medalla() { const n = D ? urg(D.hallazgos) : 0, b = document.getElementById('agBadge'); if (b) { b.textContent = n; b.classList.toggle('oculto', !n); b.closest('button').classList.toggle('oculto', !ger()); } }

  function pintar() {
    const s = document.getElementById('t-agentes'); if (!s) return;
    if (!D) { s.innerHTML = '<div class="card"><p class="muted">' + (ERR ? 'No se pudo abrir: ' + E(ERR) : 'Cargando…') + '</p></div>'; return; }
    const U = urg(D.hallazgos), L = SEL ? de(SEL) : D.hallazgos, A = SEL && D.agentes.find(a => a.id === SEL), H = D.historias || {};
    s.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div><h2 style="margin:0;color:var(--v)">🤖 Agentes</h2><p class="muted" style="margin:4px 0 0">Revisan solos cada 10 minutos, de día y de noche. Avisan aquí; no le escriben a nadie ni cambian datos.</p></div><button class="btn sec" id="agYa">↻ Revisar ahora</button></div>' +
      '<div class="agR"><div class="agN"><b>Edwin · Gerencia</b><small>Decide y aprueba</small></div><div class="agL"></div><div class="agN"><b>Claude · Coordinador</b><small>' + (U ? U + (U === 1 ? ' asunto urgente' : ' asuntos urgentes') : 'Nada urgente') + ' · ' + D.hallazgos.length + ' en total</small></div><div class="agL"></div><div class="agF">' +
      D.agentes.map(a => { const l = de(a.id), u = urg(l), c = a.error ? '#c0392b' : u ? N.ROJO[0] : l.length ? N.NARANJA[0] : '#0f6f5c'; return '<button class="agN" data-ag="' + a.id + '" aria-pressed="' + (SEL === a.id) + '"><i aria-hidden="true">' + E(a.icono) + '</i><b>' + E(a.nombre) + '</b><span class="agC" style="color:' + c + '">' + (a.error ? 'Tuvo una falla' : E(a.resumen || 'Sin revisar')) + '</span><small>' + hace(a.ultimo_en) + '</small></button>'; }).join('') + '</div></div>' +
      '<p class="muted" style="margin:14px 0 0">Siguen: ' + PROX.join(', ') + '.</p></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">' + (A ? E(A.icono + ' ' + A.nombre) : 'Todo lo que encontraron') + '</h3>' + (A ? '<button class="btn sec peq" id="agTodo">Ver todos</button>' : '') + '</div>' +
      (A ? '<p class="muted" style="margin:4px 0 8px">Vigila: ' + E(A.vigila) + '<br>Lo resuelve: ' + E(A.cargo) + (A.hoy ? ' · Hoy se arreglaron ' + A.hoy : '') + (A.id === 'HC' && H.n ? ' · ' + H.ok + ' de ' + H.n + ' historias firmadas en 30 días están completas' : '') + '</p>' : '') +
      (A && A.error ? '<div class="aviso mal">Este agente no pudo terminar: ' + E(A.error) + '</div>' : '') +
      (L.length ? L.map(h => { const a = D.agentes.find(z => z.id === h.agente) || {}; return '<div class="agH"><div><span style="color:' + N[h.nivel][0] + ';font-weight:800;font-size:13px">' + N[h.nivel][1] + (SEL ? '' : ' · ' + E(a.nombre)) + '</span><br><b>' + E(h.titulo) + '</b><p>' + E(h.detalle || '') + '</p><p>Lo resuelve: <b>' + E(h.responsable || '—') + '</b></p></div><div class="agQ"><button class="btn sec peq" data-no="' + h.id + '">No aplica</button></div></div>'; }).join('') : '<div class="aviso info">✅ Todo al día.</div>') + '</div>';
    s.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { SEL = SEL === b.dataset.ag ? null : b.dataset.ag; pintar(); });
    const t = document.getElementById('agTodo'); if (t) t.onclick = () => { SEL = null; pintar(); };
    document.getElementById('agYa').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Revisando…'; const r = await sb.rpc('agentes_correr'); if (r.error) toast('No se pudo: ' + r.error.message, 6000); await traer(); pintar(); medalla(); };
    s.querySelectorAll('[data-no]').forEach(b => b.onclick = () => { const c = b.closest('.agH'); if (c.querySelector('[data-mo]')) return; c.insertAdjacentHTML('beforeend', '<div style="grid-column:1/-1"><label>¿Por qué no aplica? No vuelve a salir.</label><input data-mo maxlength="300"><button class="btn peq" data-ok style="margin-top:6px">Quitarlo</button></div>'); const i = c.querySelector('[data-mo]'); i.focus(); c.querySelector('[data-ok]').onclick = async () => { const r = await sb.rpc('agente_descartar', { p_id: +b.dataset.no, p_motivo: i.value }); if (r.error) return toast(r.error.message, 5000); await traer(); pintar(); medalla(); }; });
  }
  window.agEntrar = async () => { pintar(); await traer(); pintar(); medalla(); };

  montar();
  const t = setInterval(async () => { montar(); if (typeof YO === 'undefined' || !YO || !YO.rol) return; clearInterval(t); if (!ger()) return; await traer(); medalla(); setInterval(async () => { if (document.hidden) return; await traer(); medalla(); const s = document.getElementById('t-agentes'); if (s && !s.classList.contains('oculto') && !s.querySelector('[data-mo]')) pintar(); }, 300000); }, 1500);
})();
