/* AMI SALUD 360 Nube · CENTRO DE MANDO: PROCESOS, ÓRDENES Y AUTOMATIZACIONES (v354, 29 dic 2026) · solo rol GERENCIA
   - Tarjeta «🧭 Órdenes y procesos» en Mi espacio (arriba de «Mis accesos»). Es la memoria de trabajo de gerencia:
     · Procesos: agrupados por estado (primero ESPERA EDWIN), vencidos en rojo, cambiar estado, editar siguiente paso, agregar.
     · Órdenes: órdenes permanentes de gerencia por área; agregar, editar y desactivar (nunca se borran).
     · Automatizaciones: horario, si depende del PC, última corrida y nota; en rojo los «HUECO» y las fallas (solo lectura).
   - Base: ami360.cm_procesos, ami360.cm_ordenes, ami360.cm_automatizaciones (RLS: solo es_gerencia()).
   - Cada cambio guarda actualizado = ahora. No borra filas.
   - Aparte del «Centro de mando de gerencia» de pantalla completa (mod_mando.js · cmAbrir), que sigue igual. */
(function () {
  if (window.cmpTarjeta) return;
  const E = s => (typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA' && !(window.czVista && window.czVista());
  const aviso = (t, ms) => (typeof toast === 'function' ? toast(t, ms) : console.log(t));
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10));
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const fh = s => s ? new Date(s).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
  const ahora = () => new Date().toISOString();
  const ESTADOS = ['ESPERA EDWIN', 'EN CURSO', 'ESPERA TERCERO', 'PROGRAMADO', 'CUMPLIDO', 'CANCELADO'];
  const EST = {
    'ESPERA EDWIN': ['🙋 Espera de usted', '#9a4b00', '#fff1e0'], 'EN CURSO': ['⚙️ En curso', '#1c5d93', '#e6f0fa'],
    'ESPERA TERCERO': ['⏳ Espera de un tercero', '#5b4a9e', '#efeafd'], 'PROGRAMADO': ['🗓️ Programado', '#0f6f5c', '#e0f5ec'],
    'CUMPLIDO': ['✅ Cumplido', '#2e7d32', '#eaf6ea'], 'CANCELADO': ['🚫 Cancelado', '#777', '#f1f1f1']
  };
  const CERRADO = { CUMPLIDO: 1, CANCELADO: 1 };
  let D = null, tab = 'proc', editP = 0, editO = 0, nuevoP = false, nuevoO = false, verCerr = {}, verInact = false, cargando = false;

  function css() {
    if (document.getElementById('cmpCss')) return;
    const s = document.createElement('style'); s.id = 'cmpCss';
    s.textContent = '#cmpGer .cmp-tabs{display:flex;gap:6px;margin:10px 0 4px;overflow-x:auto}#cmpGer .cmp-tabs button{flex:1;min-width:0;border:1px solid var(--v);background:#fff;color:var(--v);border-radius:12px;padding:8px 4px;font-weight:700;font-size:13.5px;line-height:1.2;cursor:pointer;white-space:normal}' +
      '#cmpGer .cmp-tabs button.on{background:var(--v);color:#fff}#cmpGer .cmp-tabs small{font-weight:600;opacity:.85}' +
      '#cmpGer .cmp-g{margin-top:12px}#cmpGer .cmp-gt{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:800;font-size:14px;border-radius:10px;padding:6px 10px;cursor:default}#cmpGer .cmp-gt.tg{cursor:pointer}' +
      '#cmpGer .cmp-it{border:1px solid #e3ebe8;border-left:6px solid var(--v);border-radius:12px;padding:10px 12px;margin-top:8px;background:#fff;font-size:14.5px;line-height:1.4}' +
      '#cmpGer .cmp-it.venc{border-left-color:var(--r);background:#fff6f5}#cmpGer .cmp-it.mal{border-left-color:var(--r);background:#fff6f5}#cmpGer .cmp-it.off{opacity:.6;border-left-color:#bbb}' +
      '#cmpGer .cmp-it b.t{color:#18322c;font-size:15px}#cmpGer .cmp-meta{color:var(--g);font-size:12.5px;margin-top:3px}#cmpGer .cmp-sig{margin-top:5px}' +
      '#cmpGer .cmp-chip{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;margin-right:4px}' +
      '#cmpGer .cmp-b{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#cmpGer .cmp-b select{width:auto;padding:6px 8px;border-radius:10px;font-size:13px}' +
      '#cmpGer .cmp-f{display:grid;gap:6px;margin-top:8px}#cmpGer .cmp-f label{font-size:12.5px;color:var(--g);font-weight:700}' +
      '#cmpGer .cmp-f input,#cmpGer .cmp-f select,#cmpGer .cmp-f textarea{width:100%;box-sizing:border-box;font:inherit;font-size:15px;border-radius:10px;border:1px solid #cfd8d4;padding:8px}#cmpGer .cmp-f textarea{min-height:64px}' +
      '#cmpGer .cmp-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}';
    document.head.appendChild(s);
  }

  async function cargar() {
    const [p, o, a] = await Promise.all([
      sb.from('cm_procesos').select('*').order('fecha_objetivo', { ascending: true, nullsFirst: false }).order('id'),
      sb.from('cm_ordenes').select('*').order('area').order('id'),
      sb.from('cm_automatizaciones').select('*').order('nombre')]);
    const err = [p, o, a].find(r => r.error); if (err) throw new Error(err.error.message);
    D = { proc: p.data || [], ord: o.data || [], aut: a.data || [] };
  }

  const vencido = x => !CERRADO[x.estado] && x.fecha_objetivo && String(x.fecha_objetivo).slice(0, 10) < hoy();
  const malAut = x => /^\s*HUECO/i.test(x.nota || '') || /fall|error|fail|^\s*mal|rojo/i.test(x.ultimo_estado || '');
  const areas = () => [...new Set(D.proc.map(x => x.area).concat(D.ord.map(x => x.area)).filter(Boolean))].sort();
  const opcAreas = () => '<datalist id="cmpAreas">' + areas().map(a => '<option value="' + E(a) + '">').join('') + '</datalist>';

  /* ---------- Procesos ---------- */
  function formProc(x) {
    x = x || {};
    return '<div class="cmp-f">' +
      (x.id ? '' : '<label>Área<input data-f="area" list="cmpAreas" maxlength="80" placeholder="Ej.: Calidad, Farmacia, Mercado Libre" value="' + E(x.area) + '"></label>' +
        '<label>Proceso<input data-f="proceso" maxlength="300" placeholder="¿Qué se está haciendo?" value="' + E(x.proceso) + '"></label>' +
        '<label>Estado<select data-f="estado">' + ESTADOS.map(k => '<option value="' + k + '"' + ((x.estado || 'EN CURSO') === k ? ' selected' : '') + '>' + EST[k][0] + '</option>').join('') + '</select></label>') +
      '<label>Siguiente paso<textarea data-f="siguiente_paso" maxlength="1000">' + E(x.siguiente_paso) + '</textarea></label>' +
      '<label>Responsable<input data-f="responsable" maxlength="120" placeholder="Ej.: Claude, Edwin, Erika" value="' + E(x.responsable) + '"></label>' +
      '<label>Fecha objetivo<input type="date" data-f="fecha_objetivo" value="' + E(x.fecha_objetivo ? String(x.fecha_objetivo).slice(0, 10) : '') + '"></label>' +
      '<label>Nota<textarea data-f="nota" maxlength="1500">' + E(x.nota) + '</textarea></label>' +
      '<div class="cmp-b"><button class="btn peq" data-gp>💾 Guardar</button><button class="btn sec peq" data-cp>Cancelar</button></div></div>';
  }
  function itemProc(x) {
    const v = vencido(x), e = EST[x.estado] || [x.estado, '#555', '#eee'];
    return '<div class="cmp-it' + (v ? ' venc' : '') + '" data-p="' + x.id + '">' +
      '<div><span class="cmp-chip" style="color:#18322c;background:#eef3f1">' + E(x.area || 'Sin área') + '</span>' + (v ? '<span class="cmp-chip" style="color:#fff;background:var(--r)">⏰ Vencido</span>' : '') + '</div>' +
      '<b class="t">' + E(x.proceso) + '</b>' +
      (x.siguiente_paso ? '<div class="cmp-sig">➡️ ' + E(x.siguiente_paso) + '</div>' : '') +
      (x.nota ? '<div class="cmp-meta">📝 ' + E(x.nota) + '</div>' : '') +
      '<div class="cmp-meta">' + [x.responsable ? '👤 ' + E(x.responsable) : '', x.fecha_objetivo ? '📅 ' + fd(x.fecha_objetivo) : '', 'Actualizado ' + fh(x.actualizado || x.creado)].filter(Boolean).join(' · ') + '</div>' +
      (editP === x.id ? formProc(x) :
        '<div class="cmp-b"><select data-est aria-label="Cambiar estado">' + ESTADOS.map(k => '<option value="' + k + '"' + (x.estado === k ? ' selected' : '') + '>' + EST[k][0] + '</option>').join('') + '</select>' +
        '<button class="btn sec peq" data-ep>✏️ Editar</button></div>') + '</div>';
  }
  function pintaProc() {
    const abiertos = D.proc.filter(x => !CERRADO[x.estado]).length, venc = D.proc.filter(vencido).length;
    let h = '<div class="cmp-top"><span class="muted" style="font-size:13px">' + abiertos + ' abiertos' + (venc ? ' · <b style="color:var(--r)">' + venc + ' vencidos</b>' : '') + '</span>' +
      (nuevoP ? '' : '<button class="btn peq" id="cmpNP">+ Agregar proceso</button>') + '</div>';
    if (nuevoP) h += '<div class="cmp-it" data-p="0"><b class="t">Nuevo proceso</b>' + formProc(null) + '</div>';
    ESTADOS.concat([...new Set(D.proc.map(x => x.estado))].filter(k => ESTADOS.indexOf(k) < 0)).forEach(k => {
      const L = D.proc.filter(x => x.estado === k).sort((a, b) => (vencido(b) - vencido(a)) || String(a.fecha_objetivo || '9999').localeCompare(String(b.fecha_objetivo || '9999')));
      if (!L.length) return;
      const e = EST[k] || [k, '#555', '#eee'], cerr = !!CERRADO[k], ver = !cerr || verCerr[k];
      h += '<div class="cmp-g"><div class="cmp-gt' + (cerr ? ' tg' : '') + '" data-g="' + E(k) + '" style="color:' + e[1] + ';background:' + e[2] + '"><span>' + e[0] + ' (' + L.length + ')</span>' + (cerr ? '<span>' + (ver ? '▲ Ocultar' : '▼ Ver') + '</span>' : '') + '</div>' +
        (ver ? L.map(itemProc).join('') : '') + '</div>';
    });
    if (!D.proc.length && !nuevoP) h += '<p class="muted">Todavía no hay procesos registrados.</p>';
    return h;
  }
  const leeForm = box => { const o = {}; box.querySelectorAll('[data-f]').forEach(i => { const v = i.value.trim(); o[i.dataset.f] = v === '' ? null : v; }); return o; };
  async function guardaProc(id, box) {
    const o = leeForm(box); o.actualizado = ahora();
    if (!id) {
      if (!o.area || !o.proceso) return aviso('Escriba el área y el proceso.');
      const { data, error } = await sb.from('cm_procesos').insert(o).select().single();
      if (error) return aviso('No se guardó: ' + error.message);
      D.proc.push(data); nuevoP = false; aviso('💾 Proceso agregado');
    } else {
      const { data, error } = await sb.from('cm_procesos').update(o).eq('id', id).select().single();
      if (error) return aviso('No se guardó: ' + error.message);
      Object.assign(D.proc.find(x => x.id === id), data || o); editP = 0; aviso('💾 Proceso actualizado');
    }
    pinta();
  }

  /* ---------- Órdenes ---------- */
  function formOrd(x) {
    x = x || {};
    return '<div class="cmp-f">' +
      '<label>Área<input data-f="area" list="cmpAreas" maxlength="80" value="' + E(x.area) + '"></label>' +
      '<label>Orden<textarea data-f="orden" maxlength="3000" placeholder="Lo que usted ordena que se haga siempre">' + E(x.orden) + '</textarea></label>' +
      '<label>Dada el<input type="date" data-f="dada_en" value="' + E(x.dada_en ? String(x.dada_en).slice(0, 10) : (x.id ? '' : hoy())) + '"></label>' +
      '<label>Fuente<input data-f="fuente" maxlength="200" placeholder="Ej.: chat con Claude, reunión, WhatsApp" value="' + E(x.fuente) + '"></label>' +
      '<div class="cmp-b"><button class="btn peq" data-go>💾 Guardar</button><button class="btn sec peq" data-co>Cancelar</button></div></div>';
  }
  function itemOrd(x) {
    const off = x.activa === false;
    return '<div class="cmp-it' + (off ? ' off' : '') + '" data-o="' + x.id + '">' +
      '<div style="white-space:pre-wrap">' + (off ? '<span class="cmp-chip" style="color:#fff;background:#999">Inactiva</span>' : '') + E(x.orden) + '</div>' +
      '<div class="cmp-meta">' + [x.dada_en ? '📅 ' + fd(x.dada_en) : '', x.fuente ? '🗂️ ' + E(x.fuente) : '', x.reemplaza ? '↩️ Reemplaza la orden #' + E(x.reemplaza) : '', 'Actualizada ' + fh(x.actualizado || x.creado)].filter(Boolean).join(' · ') + '</div>' +
      (editO === x.id ? formOrd(x) :
        '<div class="cmp-b"><button class="btn sec peq" data-eo>✏️ Editar</button>' +
        (off ? '<button class="btn sec peq" data-ao>↺ Activar de nuevo</button>' : '<button class="btn sec peq" data-do>⏸️ Desactivar</button>') + '</div>') + '</div>';
  }
  function pintaOrd() {
    const act = D.ord.filter(x => x.activa !== false), inac = D.ord.length - act.length, L = verInact ? D.ord : act;
    let h = '<div class="cmp-top"><span class="muted" style="font-size:13px">' + act.length + ' activas' + (inac ? ' · <a href="#" id="cmpVI">' + (verInact ? 'ocultar' : 'ver') + ' ' + inac + ' inactivas</a>' : '') + '</span>' +
      (nuevoO ? '' : '<button class="btn peq" id="cmpNO">+ Agregar orden</button>') + '</div>';
    if (nuevoO) h += '<div class="cmp-it" data-o="0"><b class="t">Nueva orden</b>' + formOrd(null) + '</div>';
    [...new Set(L.map(x => x.area || 'Sin área'))].sort().forEach(a => {
      const G = L.filter(x => (x.area || 'Sin área') === a);
      h += '<div class="cmp-g"><div class="cmp-gt" style="color:var(--v);background:#e8f3ef"><span>📌 ' + E(a) + ' (' + G.length + ')</span></div>' + G.map(itemOrd).join('') + '</div>';
    });
    if (!L.length && !nuevoO) h += '<p class="muted">Todavía no hay órdenes registradas.</p>';
    return h;
  }
  async function guardaOrd(id, box, cambio) {
    const o = cambio || leeForm(box); o.actualizado = ahora();
    if (!cambio && (!o.area || !o.orden)) return aviso('Escriba el área y la orden.');
    if (!id) {
      o.activa = true;
      const { data, error } = await sb.from('cm_ordenes').insert(o).select().single();
      if (error) return aviso('No se guardó: ' + error.message);
      D.ord.push(data); nuevoO = false; aviso('💾 Orden agregada');
    } else {
      const { data, error } = await sb.from('cm_ordenes').update(o).eq('id', id).select().single();
      if (error) return aviso('No se guardó: ' + error.message);
      Object.assign(D.ord.find(x => x.id === id), data || o); editO = 0;
      aviso(cambio ? (cambio.activa ? '↺ Orden activada' : '⏸️ Orden desactivada') : '💾 Orden actualizada');
    }
    pinta();
  }

  /* ---------- Automatizaciones (solo lectura) ---------- */
  function pintaAut() {
    const L = D.aut.slice().sort((a, b) => (malAut(b) - malAut(a)) || ((b.activa !== false) - (a.activa !== false)) || String(a.nombre || '').localeCompare(String(b.nombre || '')));
    const malas = L.filter(malAut).length;
    let h = '<div class="cmp-top"><span class="muted" style="font-size:13px">' + L.length + ' automatizaciones' + (malas ? ' · <b style="color:var(--r)">' + malas + ' con hueco o falla</b>' : '') + '</span></div>';
    h += L.map(x => {
      const m = malAut(x), off = x.activa === false;
      return '<div class="cmp-it' + (m ? ' mal' : off ? ' off' : '') + '">' +
        '<div>' + (m ? '<span class="cmp-chip" style="color:#fff;background:var(--r)">⚠️ Revisar</span>' : '') + (off ? '<span class="cmp-chip" style="color:#fff;background:#999">Inactiva</span>' : '') +
        (x.depende_pc ? '<span class="cmp-chip" style="color:#9a4b00;background:#fff1e0">💻 Depende del PC</span>' : '<span class="cmp-chip" style="color:#1c5d93;background:#e6f0fa">☁️ En la nube</span>') +
        (x.tipo ? '<span class="cmp-chip" style="color:#18322c;background:#eef3f1">' + E(x.tipo) + '</span>' : '') + '</div>' +
        '<b class="t">' + E(x.nombre || x.id) + '</b>' +
        (x.que_hace ? '<div class="cmp-sig">' + E(x.que_hace) + '</div>' : '') +
        '<div class="cmp-meta">' + ['🕒 ' + E(x.horario || 'Sin horario'), 'Última corrida: ' + (x.ultima_corrida ? fh(x.ultima_corrida) : 'sin registro') + (x.ultimo_estado ? ' (' + E(x.ultimo_estado) + ')' : '')].join(' · ') + '</div>' +
        (x.nota ? '<div class="cmp-meta" style="' + (m ? 'color:var(--r);font-weight:700' : '') + '">📝 ' + E(x.nota) + '</div>' : '') + '</div>';
    }).join('');
    if (!L.length) h += '<p class="muted">Todavía no hay automatizaciones registradas.</p>';
    return h;
  }

  /* ---------- Tarjeta ---------- */
  function pinta() {
    const card = document.getElementById('cmpGer'); if (!card || !D) return;
    const nEsp = D.proc.filter(x => x.estado === 'ESPERA EDWIN').length, nV = D.proc.filter(vencido).length, nA = D.aut.filter(malAut).length;
    const bt = (k, t, n, rojo) => '<button data-tab="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + t + (n ? ' <small style="' + (rojo && tab !== k ? 'color:var(--r)' : '') + '">(' + n + ')</small>' : '') + '</button>';
    card.innerHTML = '<div class="cmp-top"><h3 style="margin:0;color:var(--v)">🧭 Órdenes y procesos</h3><button class="btn sec peq" id="cmpRec">🔄 Actualizar</button></div>' +
      '<p class="muted" style="margin:4px 0 0;font-size:13px">Lo que está en curso, sus órdenes permanentes y las tareas automáticas.' + (nEsp ? ' <b style="color:#9a4b00">' + nEsp + ' esperan respuesta suya.</b>' : '') + '</p>' +
      '<div class="cmp-tabs" role="tablist">' + bt('proc', '📋 Procesos', nEsp + nV, nV > 0) + bt('ord', '📌 Órdenes', D.ord.filter(x => x.activa !== false).length) + bt('aut', '🤖 Automati&shy;zaciones', nA, true) + '</div>' +
      opcAreas() + '<div id="cmpCuerpo">' + (tab === 'proc' ? pintaProc() : tab === 'ord' ? pintaOrd() : pintaAut()) + '</div>';
    enlaza(card);
  }

  function enlaza(card) {
    const q = s => card.querySelector(s);
    card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pinta(); });
    q('#cmpRec').onclick = () => tarjeta(true);
    if (q('#cmpNP')) q('#cmpNP').onclick = () => { nuevoP = true; editP = 0; pinta(); };
    if (q('#cmpNO')) q('#cmpNO').onclick = () => { nuevoO = true; editO = 0; pinta(); };
    if (q('#cmpVI')) q('#cmpVI').onclick = ev => { ev.preventDefault(); verInact = !verInact; pinta(); };
    card.querySelectorAll('.cmp-gt.tg').forEach(g => g.onclick = () => { verCerr[g.dataset.g] = !verCerr[g.dataset.g]; pinta(); });
    card.querySelectorAll('[data-p]').forEach(box => {
      const id = +box.dataset.p, b = s => box.querySelector(s);
      if (b('[data-est]')) b('[data-est]').onchange = async ev => {
        const est = ev.target.value, x = D.proc.find(p => p.id === id); if (!x || est === x.estado) return;
        const { data, error } = await sb.from('cm_procesos').update({ estado: est, actualizado: ahora() }).eq('id', id).select().single();
        if (error) { ev.target.value = x.estado; return aviso('No se guardó: ' + error.message); }
        Object.assign(x, data || { estado: est }); aviso('Estado: ' + (EST[est] || [est])[0]); pinta();
      };
      if (b('[data-ep]')) b('[data-ep]').onclick = () => { editP = id; nuevoP = false; pinta(); };
      if (b('[data-gp]')) b('[data-gp]').onclick = () => guardaProc(id, box);
      if (b('[data-cp]')) b('[data-cp]').onclick = () => { editP = 0; nuevoP = false; pinta(); };
    });
    card.querySelectorAll('[data-o]').forEach(box => {
      const id = +box.dataset.o, b = s => box.querySelector(s);
      if (b('[data-eo]')) b('[data-eo]').onclick = () => { editO = id; nuevoO = false; pinta(); };
      if (b('[data-go]')) b('[data-go]').onclick = () => guardaOrd(id, box);
      if (b('[data-co]')) b('[data-co]').onclick = () => { editO = 0; nuevoO = false; pinta(); };
      if (b('[data-do]')) b('[data-do]').onclick = () => { if (confirm('¿Desactivar esta orden? No se borra: queda guardada como inactiva.')) guardaOrd(id, box, { activa: false }); };
      if (b('[data-ao]')) b('[data-ao]').onclick = () => guardaOrd(id, box, { activa: true });
    });
  }

  async function tarjeta(forzar) {
    if (!ger() || cargando) return; const sec = document.getElementById('t-mi'); if (!sec) return; css();
    let card = document.getElementById('cmpGer');
    if (!card) {
      card = document.createElement('div'); card.id = 'cmpGer'; card.className = 'card';
      const ref = document.getElementById('miTuto'); if (ref && ref.parentNode === sec) sec.insertBefore(card, ref.nextSibling); else sec.appendChild(card);
    }
    if (forzar) { editP = editO = 0; nuevoP = nuevoO = false; }
    if (D && !forzar) { pinta(); }
    else if (!D) card.innerHTML = '<h3 style="margin:0;color:var(--v)">🧭 Órdenes y procesos</h3><p class="muted" style="margin:4px 0 0">Cargando…</p>';
    if (editP || editO || nuevoP || nuevoO) return; /* no pisar lo que se está escribiendo */
    cargando = true;
    try { await cargar(); pinta(); } catch (e) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">🧭 Órdenes y procesos</h3><p class="muted">No se pudo cargar: ' + E(e.message) + '</p>'; }
    finally { cargando = false; }
  }
  window.cmpTarjeta = tarjeta;

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__cmp) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { tarjeta(); } catch (e) {} return r; }; window.cargarMi.__cmp = 1; clearInterval(espera); }
  }, 300);
})();
