/* AMI SALUD 360 Nube · FIADOS AL PERSONAL (v58, 12 dic 2026)
   - En Farmacia, pestaña «🧾 Fiado al personal»: a quién, fecha, y qué se llevó (medicamentos del inventario de Manager o
     procedimientos del catálogo, o escrito a mano), cantidad y valor. Queda en Nómina → Deudas del personal con el detalle.
   - Nada se descuenta de la nómina sin autorización de gerencia.
   - Gerencia: tarjeta «💊 Deudas del personal» en Mi espacio (por persona: de qué, de qué fecha, quién lo registró, saldo).
   Base: fiado_personal, fiado_registrar, mis_fiados (security definer); gerencia lee nom_deudas directo. */
(function () {
  const FI = { per: null, items: [], t: null };
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const $$ = v => (typeof pesos === 'function' ? pesos(v) : '$' + Math.round(+v || 0).toLocaleString('es-CO'));
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date().toISOString().slice(0, 10));

  function css() {
    if (document.getElementById('fiCss')) return;
    const s = document.createElement('style'); s.id = 'fiCss';
    s.textContent = '.fi-res{max-height:220px;overflow:auto;border:1px solid #dfe7e4;border-radius:10px;margin-top:4px}.fi-res div{display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-bottom:1px solid #eef3f1;cursor:pointer;font-size:13.5px}.fi-res div:hover{background:#eefaf5}' +
      '.fi-tag{display:inline-block;border-radius:999px;padding:1px 7px;font-size:11px;font-weight:800;background:#e8f8f0;color:#0f6f5c;margin-right:4px}.fi-tag.p{background:#f4ecf7;color:#6c3483}.fi-it td input{width:90px}';
    document.head.appendChild(s);
  }

  /* ---------- Pestaña dentro de Farmacia ---------- */
  function boton() {
    return; /* v177: es una vista propia de Farmacia */ const tabs = document.getElementById('fmTabs'); if (!tabs || tabs.querySelector('[data-fi]')) return;
    const b = document.createElement('button'); b.dataset.fi = '1'; b.textContent = '🧾 Fiado al personal';
    b.onclick = () => { tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pintar(); };
    tabs.appendChild(b);
  }
  async function pintar() {
    css(); const c = document.getElementById('fmCuerpo'); if (!c) return;
    c.innerHTML = '<div class="card"><p class="muted">Cargando…</p></div>';
    if (!FI.per) { const { data, error } = await sb.rpc('fiado_personal'); if (error) { c.innerHTML = '<div class="card"><p class="muted">No se pudo cargar el personal: ' + E(error.message) + '</p></div>'; return; } FI.per = data || []; }
    c.innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">🧾 Fiado al personal</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Cuando un funcionario se lleva algo fiado: escoja a la persona, la fecha y lo que se llevó, con cantidad y valor. Queda en su cuenta para la nómina; nada se descuenta sin autorización de gerencia.</p>' +
      '<div class="grid g3"><div><label>Persona</label><select id="fiE"><option value="">— Escoja —</option>' + FI.per.map(p => '<option value="' + E(p.id) + '">' + E(p.nombre) + (p.cargo ? ' · ' + E(p.cargo) : '') + '</option>').join('') + '</select></div>' +
      '<div><label>Fecha en que se lo llevó</label><input type="date" id="fiF" value="' + hoy() + '" max="' + hoy() + '"></div><div></div></div>' +
      '<label style="margin-top:8px">Buscar medicamento (inventario) o procedimiento</label><input id="fiQ" placeholder="Escriba al menos 3 letras: nombre, código o código de barras" autocomplete="off"><div id="fiR" class="fi-res oculto"></div>' +
      '<div style="margin-top:6px"><button class="btn sec peq" id="fiMano">✍️ No aparece: escribirlo a mano</button></div>' +
      '<div id="fiTab" style="margin-top:10px"></div><label style="margin-top:6px">Nota (opcional)</label><input id="fiN" maxlength="300" placeholder="Ej.: factura Manager 1234, autorizado por…">' +
      '<div id="fiMsg"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn sec" id="fiLimpia">Limpiar</button><button class="btn" id="fiOk">Guardar fiado</button></div></div>' +
      '<div class="card" id="fiMios"><p class="muted" style="margin:0">Cargando lo que usted registró…</p></div>';
    tabla();
    document.getElementById('fiQ').oninput = () => { clearTimeout(FI.t); FI.t = setTimeout(buscar, 350); };
    document.getElementById('fiMano').onclick = () => { const q = document.getElementById('fiQ').value.trim(); const n = prompt('¿Qué se llevó? (nombre del medicamento o procedimiento)', q.toUpperCase()); if (!n || n.trim().length < 3) return; const t = confirm('¿Es un PROCEDIMIENTO? (Aceptar = procedimiento · Cancelar = medicamento)') ? 'Procedimiento' : 'Medicamento'; agregar({ nombre: n.trim().toUpperCase(), tipo: t, codigo: 'A MANO', valor: '' }); };
    document.getElementById('fiLimpia').onclick = () => { FI.items = []; tabla(); };
    document.getElementById('fiOk').onclick = guardar;
    mios();
  }
  window.fiaPintar = pintar;
  async function buscar() {
    const q = document.getElementById('fiQ').value.trim(), box = document.getElementById('fiR'); if (!box) return;
    if (q.length < 3) { box.classList.add('oculto'); return; }
    const L = [];
    try { const { data } = await sb.rpc('farm_inventario', { p_q: q, p_bodega: '', p_limite: 40 }); const vis = {}; ((data && data.filas) || []).forEach(x => { if (vis[x.codigo]) return; vis[x.codigo] = 1; L.push({ nombre: x.nombre, tipo: 'Medicamento', codigo: x.codigo, valor: x.p1 || '', ex: x.existen }); }); } catch (e) {}
    try { const pal = q.toUpperCase().split(/\s+/).filter(Boolean); let r = sb.from('servicios').select('nombre,seccion,precio,codigo').eq('activo', true).eq('tipo_usuario', 'PARTICULAR').neq('seccion', 'LABORATORIO'); pal.forEach(w => r = r.ilike('nombre', '%' + w + '%')); const { data } = await r.limit(20); (data || []).forEach(s => L.push({ nombre: s.nombre, tipo: s.seccion === 'MEDICAMENTOS' ? 'Medicamento' : 'Procedimiento', codigo: s.codigo || s.seccion, valor: s.precio || '' })); } catch (e) {}
    box.classList.remove('oculto');
    box.innerHTML = L.length ? L.slice(0, 50).map((x, i) => '<div data-i="' + i + '"><span><span class="fi-tag' + (x.tipo === 'Procedimiento' ? ' p' : '') + '">' + (x.tipo === 'Procedimiento' ? 'Proced.' : 'Med.') + '</span>' + E(x.nombre) + (x.ex != null ? ' <small class="muted">(' + E(x.ex) + ' und)</small>' : '') + '</span><b>' + (x.valor ? $$(x.valor) : '') + '</b></div>').join('') : '<div class="muted" style="cursor:default">No se encontró. Use «Escribirlo a mano».</div>';
    box.querySelectorAll('[data-i]').forEach(d => d.onclick = () => { agregar(L[+d.dataset.i]); box.classList.add('oculto'); document.getElementById('fiQ').value = ''; });
  }
  function agregar(x) { if (FI.items.length >= 40) return toast('Máximo 40 renglones'); FI.items.push({ nombre: x.nombre, tipo: x.tipo, codigo: x.codigo || '', cant: 1, valor: x.valor ? Math.round(+x.valor) : '' }); tabla(); }
  function tabla() {
    const t = document.getElementById('fiTab'); if (!t) return;
    if (!FI.items.length) { t.innerHTML = '<p class="muted" style="margin:0">Todavía no ha agregado nada.</p>'; return; }
    const tot = FI.items.reduce((s, x) => s + (+x.cant || 0) * (+x.valor || 0), 0);
    t.innerHTML = '<div style="overflow:auto"><table class="fi-it"><tr><th>Qué se llevó</th><th>Cant.</th><th>Valor unidad</th><th class="der">Subtotal</th><th></th></tr>' +
      FI.items.map((x, i) => '<tr><td><span class="fi-tag' + (x.tipo === 'Procedimiento' ? ' p' : '') + '">' + (x.tipo === 'Procedimiento' ? 'Proced.' : 'Med.') + '</span>' + E(x.nombre) + '</td><td><input data-c="' + i + '" inputmode="numeric" value="' + E(x.cant) + '" style="width:60px"></td><td><input data-v="' + i + '" inputmode="numeric" value="' + E(x.valor) + '" placeholder="$"></td><td class="der">' + $$((+x.cant || 0) * (+x.valor || 0)) + '</td><td><button class="btn sec peq" data-x="' + i + '">✕</button></td></tr>').join('') +
      '<tr><td colspan="3" class="der"><b>Total fiado</b></td><td class="der"><b>' + $$(tot) + '</b></td><td></td></tr></table></div>';
    t.querySelectorAll('[data-c]').forEach(inp => inp.onchange = () => { FI.items[+inp.dataset.c].cant = Math.max(1, parseFloat(inp.value) || 1); tabla(); });
    t.querySelectorAll('[data-v]').forEach(inp => inp.onchange = () => { FI.items[+inp.dataset.v].valor = Math.round(+String(inp.value).replace(/\D/g, '')) || ''; tabla(); });
    t.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { FI.items.splice(+b.dataset.x, 1); tabla(); });
  }
  async function guardar() {
    const m = (h, k) => { const d = document.getElementById('fiMsg'); if (d) d.innerHTML = '<div class="aviso ' + (k || 'nar') + '" style="margin-top:8px">' + h + '</div>'; };
    const emp = document.getElementById('fiE').value, f = document.getElementById('fiF').value;
    if (!emp) return m('Escoja a la persona.');
    if (!FI.items.length) return m('Agregue lo que se llevó.');
    const falta = FI.items.find(x => !(+x.valor > 0)); if (falta) return m('Falta el valor de «' + E(falta.nombre) + '».');
    const per = FI.per.find(p => p.id === emp), tot = FI.items.reduce((s, x) => s + x.cant * x.valor, 0);
    if (!confirm('¿Guardar fiado a ' + (per ? per.nombre : '') + ' por ' + $$(tot) + ' (fecha ' + fec(f) + ')?')) return;
    const b = document.getElementById('fiOk'); b.disabled = true;
    const { error } = await sb.rpc('fiado_registrar', { p_empleado: emp, p_fecha: f || null, p_items: FI.items, p_nota: document.getElementById('fiN').value });
    b.disabled = false;
    if (error) return m(E(error.message), 'mal');
    toast('✓ Fiado guardado en la cuenta de ' + (per ? per.nombre : 'la persona')); FI.items = []; pintar();
  }
  async function mios() {
    const c = document.getElementById('fiMios'); if (!c) return;
    const { data, error } = await sb.rpc('mis_fiados');
    if (error) { c.innerHTML = '<p class="muted" style="margin:0">' + E(error.message) + '</p>'; return; }
    const L = data || [];
    c.innerHTML = '<h4 style="margin:0 0 6px">Lo que usted registró (últimos 30 días)</h4>' + (L.length ? '<div style="overflow:auto"><table><tr><th>Fecha</th><th>Persona</th><th>Qué se llevó</th><th class="der">Valor</th><th>Estado</th></tr>' +
      L.map(x => '<tr><td>' + fec(x.fecha) + '</td><td>' + E(x.persona) + '</td><td style="font-size:12.5px">' + E(String(x.concepto).replace(/^Fiado farmacia:\s*/, '')) + '</td><td class="der">' + $$(x.valor) + '</td><td>' + E(x.estado) + '</td></tr>').join('') + '</table></div>' : '<p class="muted" style="margin:0">Nada registrado todavía.</p>');
  }

  /* ---------- Gerencia: deudas por persona en Mi espacio ---------- */
  async function tarjetaGer() {
    if (!ger()) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('fiGer'); if (!card) { card = document.createElement('div'); card.id = 'fiGer'; card.className = 'card'; sec.appendChild(card); }
    card.innerHTML = '<h3 style="margin:0;color:var(--v)">💊 Deudas del personal</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    const [{ data: D, error }, { data: Em }] = await Promise.all([sb.from('nom_deudas').select('*').eq('estado', 'PENDIENTE').order('fecha', { ascending: false }).limit(2000), sb.from('nom_empleados').select('id,nombre,cargo')]);
    if (error) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">💊 Deudas del personal</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const nom = {}; (Em || []).forEach(e => nom[e.id] = e); const por = {};
    (D || []).forEach(d => { const s = (+d.valor || 0) - (+d.abonado || 0); if (s <= 0) return; (por[d.empleado] = por[d.empleado] || { L: [], s: 0 }).L.push(d); por[d.empleado].s += s; });
    const ks = Object.keys(por).sort((a, b) => por[b].s - por[a].s), tot = ks.reduce((s, k) => s + por[k].s, 0);
    const det = d => (Array.isArray(d.items) && d.items.length ? d.items.map(i => E(i.cant) + ' × ' + E(i.nombre) + ' <span class="muted">(' + $$(i.subtotal) + ')</span>').join('<br>') : E(d.concepto));
    card.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">💊 Deudas del personal</h3><span><b>' + $$(tot) + '</b> pendiente · ' + ks.length + ' persona(s)</span></div>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0 8px">Fiados de farmacia, procedimientos y préstamos. Para descontar de la nómina se autoriza en Nómina → Deudas del personal.</p>' +
      (ks.length ? ks.map(k => '<details style="border-top:1px solid #eef3f1;padding:6px 0"><summary style="cursor:pointer"><b>' + E((nom[k] || {}).nombre || k) + '</b> <span class="muted">' + E((nom[k] || {}).cargo || '') + '</span> — <b>' + $$(por[k].s) + '</b> (' + por[k].L.length + ')</summary><div style="overflow:auto"><table><tr><th>Fecha</th><th>De qué</th><th class="der">Valor</th><th class="der">Abonado</th><th>Registró</th><th>Nómina</th></tr>' +
        por[k].L.map(d => '<tr><td>' + fec(d.fecha) + '</td><td style="font-size:12.5px">' + det(d) + (d.nota ? '<br><small class="muted">' + E(d.nota) + '</small>' : '') + '</td><td class="der">' + $$(d.valor) + '</td><td class="der">' + $$(d.abonado) + '</td><td style="font-size:12px">' + E(d.por || '') + '</td><td>' + (d.autorizado ? '<span class="fi-tag">Descuento autorizado</span>' : '<span class="muted" style="font-size:12px">Sin autorizar</span>') + '</td></tr>').join('') + '</table></div></details>').join('')
        : '<p class="muted" style="margin:0">Nadie debe nada en este momento.</p>');
  }

  const espera = setInterval(() => {
    if (typeof window.farmEntrar === 'function' && !window.farmEntrar.__fi) { const o = window.farmEntrar; window.farmEntrar = function () { const r = o.apply(this, arguments); try { boton(); } catch (e) {} return r; }; window.farmEntrar.__fi = 1; }
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__fi) { const o2 = window.cargarMi; window.cargarMi = async function () { const r = await o2.apply(this, arguments); try { tarjetaGer(); } catch (e) {} return r; }; window.cargarMi.__fi = 1; }
    if (window.farmEntrar && window.farmEntrar.__fi && window.cargarMi && window.cargarMi.__fi) clearInterval(espera);
  }, 300);
})();
