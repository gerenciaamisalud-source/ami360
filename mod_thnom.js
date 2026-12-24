/* AMI SALUD 360 Nube · NÓMINA EN LA FICHA DE CADA PERSONA (v328 · 24 dic 2026)
   - Talento humano > persona por persona: sección «💰 Nómina» (solo gerencia) con, mes por mes (último primero):
     lo acordado del mes, cada anticipo / abono / descuento con fecha y nota, total entregado y SALDO POR PAGAR;
     primas y vacaciones aparte; «Deudas»: lo que la persona debe y lo que la clínica le debe.
   - Mi espacio: «💰 Mi nómina», la misma vista, solo lectura y solo lo suyo.
   - Gerencia puede «➕ Registrar abono / anticipo» (queda en la base con quién lo registró) y anular lo registrado desde el 360.
   - Los datos NO están en este repositorio: los entrega la base (RPC nom_estado, security definer:
     el trabajador solo ve lo suyo, gerencia ve todo). Tablas: ami360.nom_movimientos, nom_empleados, nom_deudas.
   - Fuente: la hoja «Talento Humano y Nómina» sigue siendo la fuente principal mientras gerencia no diga otra cosa;
     sus movimientos se copian a nom_movimientos (origen 'hoja') sin duplicar (hash). */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const P = n => '$ ' + Math.round(+n || 0).toLocaleString('es-CO');
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const nomMes = k => /^\d{4}-\d{2}$/.test(k) ? MES[+k.slice(5) - 1].replace(/^./, c => c.toUpperCase()) + ' ' + k.slice(0, 4) : k;
  const INICIO = '2026-11'; // desde aquí la nómina se lleva completa (abonos verificados en la hoja)
  const esMes = k => /^\d{4}-\d{2}$/.test(k || '');
  const sigMes = k => { let [a, m] = k.split('-').map(Number); m++; if (m > 12) { m = 1; a++; } return a + '-' + String(m).padStart(2, '0'); };
  const enVista = () => !!window.CZ_VISTA;
  const yo = () => (typeof YO !== 'undefined' ? YO : null);
  const ger = () => { const y = yo(); return !!(y && y.rol === 'GERENCIA'); };

  function estilos() {
    if ($('thnCss')) return; const st = document.createElement('style'); st.id = 'thnCss';
    st.textContent = '.thn-m{border:1.5px solid #dfe9e6;border-radius:12px;margin:8px 0;overflow:hidden}.thn-h{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 12px;background:#f4faf8;cursor:pointer;flex-wrap:wrap}' +
      '.thn-h b{font-size:14.5px;color:#0f6f5c}.thn-s{font-weight:800;border-radius:20px;padding:3px 10px;font-size:13px}.thn-b{padding:6px 12px 10px}' +
      '.thn-r{display:grid;grid-template-columns:1fr auto;gap:8px;border-bottom:1px dashed #e3ece9;padding:6px 0;font-size:13.5px}.thn-r:last-child{border-bottom:0}.thn-r small{display:block;color:#5d6f6b;font-size:12px}' +
      '.thn-t{display:grid;grid-template-columns:1fr auto;gap:4px 10px;font-size:13.5px;margin-top:6px;padding-top:6px;border-top:1.5px solid #dfe9e6}.thn-t .v{text-align:right;font-weight:700}' +
      '.thn-k{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.thn-k div{flex:1;min-width:150px;border-radius:12px;padding:8px 12px;background:#f4faf8}.thn-k b{display:block;font-size:18px}.thn-k small{color:#5d6f6b}' +
      '.thn-f{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:8px}.thn-f label{font-size:12.5px;font-weight:600;display:flex;flex-direction:column;gap:3px}.thn-f input,.thn-f select{padding:6px;border:1.5px solid #cfe3dd;border-radius:8px;font-size:14px}';
    document.head.appendChild(st);
  }

  /* ---------- Cálculo: meses, aparte (primas/vacaciones), historial, deudas ---------- */
  function calcular(F) {
    const e = F.emp, M = F.mov || [], cur = hoy().slice(0, 7), mensual = +e.mensual || 0;
    const meses = {}, aparte = {}, hist = [], favor = [], dup = [];
    const mes = k => meses[k] || (meses[k] = { k, dev: mensual, extra: [], pagos: [], info: [] });
    if (e.activo && mensual > 0) for (let k = INICIO; k <= cur; k = sigMes(k)) mes(k);
    M.forEach(m => {
      if (m.clase === 'DUPLICADO') return dup.push(m);
      if (m.clase === 'DEUDA_FAVOR') return favor.push(m);
      const k = m.periodo || '';
      if (esMes(k) && k < INICIO) return hist.push(m);
      let G;
      if (esMes(k)) G = mes(k);
      else { if (m.clase === 'INFO') return hist.push(m); G = aparte[k] || (aparte[k] = { k, dev: 0, extra: [], pagos: [], info: [], aparte: 1 }); }
      if (m.clase === 'DEVENGO') { G.extra.push(m); G.dev += +m.valor || 0; }
      else if (m.clase === 'PAGO' || m.clase === 'DESCUENTO') G.pagos.push(m);
      else G.info.push(m);
    });
    const fin = G => { G.entregado = G.pagos.filter(p => p.clase === 'PAGO').reduce((a, p) => a + (+p.valor || 0), 0); G.desc = G.pagos.filter(p => p.clase === 'DESCUENTO').reduce((a, p) => a + (+p.valor || 0), 0); G.saldo = G.dev - G.entregado - G.desc; return G; };
    const LM = Object.values(meses).map(fin).sort((a, b) => b.k.localeCompare(a.k));
    const LA = Object.values(aparte).map(fin).filter(G => G.dev || G.pagos.length);
    const D = (F.deudas || []).map(d => Object.assign({}, d, { saldo: (+d.valor || 0) - (+d.abonado || 0) }));
    const porPagar = LM.concat(LA).reduce((a, G) => a + Math.max(0, G.saldo), 0);
    return { e, cur, LM, LA, hist, favor, dup, D, porPagar, debe: D.reduce((a, d) => a + d.saldo, 0), leDeben: favor.reduce((a, m) => a + (+m.valor || 0), 0) };
  }

  function filaMov(m, puedeAnular) {
    const signo = m.clase === 'DEVENGO' ? '+' : m.clase === 'INFO' ? '' : '−';
    const val = m.clase === 'INFO' ? (m.cantidad ? E(m.cantidad) + (/horas/i.test(m.tipo) ? ' h' : ' días') : '') : signo + ' ' + P(m.valor);
    return '<div class="thn-r"><div><b>' + E(m.tipo || '') + '</b>' + (m.fecha ? ' · ' + fch(m.fecha) : '') + (m.origen === '360' ? ' · <span style="color:#0f6f5c">registrado en el 360</span>' : '') +
      (m.nota ? '<small>' + E(m.nota) + '</small>' : '') + (m.por && ger() ? '<small>Registró: ' + E(m.por) + '</small>' : '') +
      (puedeAnular && m.origen === '360' ? '<small><button class="btn sec peq" data-thnx="' + m.id + '" style="margin-top:3px">Anular</button></small>' : '') + '</div>' +
      '<div style="text-align:right;font-weight:700;white-space:nowrap;color:' + (m.clase === 'DEVENGO' ? '#0f6f5c' : m.clase === 'INFO' ? '#7b8b87' : '#b03a2e') + '">' + val + '</div></div>';
  }
  function bloque(G, abierto, puedeAnular, base) {
    const ok = G.saldo <= 0, col = ok ? (G.saldo < 0 ? ['#b7791f', '#fff7e6'] : ['#13a37f', '#e8f7f1']) : ['#c0392b', '#fdecea'];
    const etq = G.saldo < 0 ? 'Entregado de más ' + P(-G.saldo) : ok ? '✔ Pagado' : 'Por pagar ' + P(G.saldo);
    const titulo = G.aparte ? (/PRIMA/i.test(G.k) ? '🎁 ' + G.k.replace('PRIMAS', 'Primas de servicios') : '🏖️ ' + (G.extra[0] && G.extra[0].tipo || 'Aparte') + ' · ' + G.k) : '📅 ' + nomMes(G.k) + (G.k === hoy().slice(0, 7) ? ' (mes en curso)' : '');
    return '<details class="thn-m"' + (abierto ? ' open' : '') + '><summary class="thn-h"><b>' + E(titulo) + '</b><span class="thn-s" style="color:' + col[0] + ';background:' + col[1] + '">' + etq + '</span></summary><div class="thn-b">' +
      (G.aparte ? '' : '<div class="thn-r"><div><b>' + E(base) + ' del mes</b></div><div style="text-align:right;font-weight:700;color:#0f6f5c">+ ' + P(G.dev - G.extra.reduce((a, m) => a + (+m.valor || 0), 0)) + '</div></div>') +
      G.extra.map(m => filaMov(m, puedeAnular)).join('') + G.pagos.map(m => filaMov(m, puedeAnular)).join('') +
      (G.pagos.length ? '' : '<p class="muted" style="margin:4px 0;font-size:13px">Sin anticipos ni abonos registrados en este periodo.</p>') +
      (G.info.length ? '<div style="margin-top:4px">' + G.info.map(m => filaMov(m)).join('') + '</div>' : '') +
      '<div class="thn-t"><span>Total ' + (G.aparte ? 'a pagar' : 'devengado') + '</span><span class="v">' + P(G.dev) + '</span><span>Total entregado</span><span class="v">' + P(G.entregado) + '</span>' +
      (G.desc ? '<span>Descuentos</span><span class="v">' + P(G.desc) + '</span>' : '') +
      '<span><b>Saldo por pagar</b></span><span class="v" style="color:' + col[0] + '">' + (G.saldo < 0 ? '−' + P(-G.saldo) : P(G.saldo)) + '</span></div></div></details>';
  }

  function html(F, o) {
    estilos();
    if (!F || !F.ok) return '<p class="muted">' + E((F && F.msg) || 'Sin datos de nómina.') + '</p>';
    const C = calcular(F), puedeAnular = o.ger && !enVista(), base = /Honorarios/.test(C.e.base) ? 'Honorarios' : 'Salario (lo que recibe libre)';
    let h = '<div class="thn-k"><div style="background:' + (C.porPagar ? '#fdecea' : '#e8f7f1') + '"><small>Saldo por pagar' + (o.mia ? 'le' : '') + '</small><b style="color:' + (C.porPagar ? '#c0392b' : '#13a37f') + '">' + P(C.porPagar) + '</b></div>' +
      '<div><small>' + E(base) + ' mensual</small><b>' + P(C.e.mensual) + '</b></div>' +
      (C.debe ? '<div style="background:#fff7e6"><small>' + (o.mia ? 'Usted debe' : 'Debe') + '</small><b style="color:#b7791f">' + P(C.debe) + '</b></div>' : '') +
      (C.leDeben ? '<div style="background:#eef6ff"><small>La clínica ' + (o.mia ? 'le' : 'le') + ' debe (años anteriores)</small><b style="color:#1d5fa8">' + P(C.leDeben) + '</b></div>' : '') + '</div>';
    if (o.ger && !enVista()) h += '<div class="thp-ac"><button class="pri" id="thnAdd">➕ Registrar abono / anticipo</button></div><div id="thnForm"></div>';
    h += C.LM.map((G, i) => bloque(G, i < 2, puedeAnular, base)).join('') || '<p class="muted">Sin meses para mostrar.</p>';
    h += C.LA.map(G => bloque(G, false, puedeAnular, base)).join('');
    h += '<h3 class="thp-gt">📒 Deudas</h3>';
    if (!C.D.length && !C.favor.length) h += '<p class="muted" style="margin:4px 0">Sin deudas registradas.</p>';
    if (C.D.length) {
      const cr = C.D.filter(d => /^CR-001/.test(d.concepto || '')), otras = C.D.filter(d => cr.indexOf(d) < 0);
      h += '<div class="thn-m"><div class="thn-h" style="cursor:default"><b>' + (o.mia ? 'Lo que usted debe' : 'Lo que debe') + '</b><span class="thn-s" style="color:#b7791f;background:#fff7e6">' + P(C.debe) + '</span></div><div class="thn-b">' +
        C.D.map(d => '<div class="thn-r"><div><b>' + E(d.concepto || d.tipo) + '</b>' + (d.fecha ? ' · ' + fch(d.fecha) : '') + '<small>' + E(d.tipo || '') + (d.abonado ? ' · abonado ' + P(d.abonado) : '') + (d.estado === 'PAGADA' ? ' · ✔ PAGADA' : d.autorizado ? ' · con descuento de nómina autorizado' : ' · sin descuento de nómina hasta autorización de gerencia') + '</small>' + (d.nota && o.ger ? '<small>' + E(d.nota) + '</small>' : '') + '</div><div style="text-align:right;font-weight:700;color:' + (d.saldo > 0 ? '#b7791f' : '#13a37f') + '">' + (d.saldo > 0 ? P(d.saldo) : '✔ Pagada<small style="display:block;font-weight:400;color:#5d6f6b">era ' + P(d.valor) + '</small>') + '</div></div>').join('') +
        (cr.length > 1 ? '<div class="thn-t"><span>CR-001 total</span><span class="v">' + P(cr.reduce((a, d) => a + (+d.valor || 0), 0)) + '</span><span>Pagado</span><span class="v">' + P(cr.reduce((a, d) => a + (+d.abonado || 0), 0)) + '</span><span><b>CR-001 pendiente</b></span><span class="v" style="color:#b7791f">' + P(cr.reduce((a, d) => a + d.saldo, 0)) + '</span>' + (otras.length ? '<span>Otras deudas</span><span class="v">' + P(otras.reduce((a, d) => a + d.saldo, 0)) + '</span>' : '') + '</div>' : '') + '</div></div>';
    }
    if (C.favor.length) h += '<div class="thn-m"><div class="thn-h" style="cursor:default"><b>Lo que la clínica ' + (o.mia ? 'le' : 'le') + ' debe</b><span class="thn-s" style="color:#1d5fa8;background:#eef6ff">' + P(C.leDeben) + '</span></div><div class="thn-b">' + C.favor.map(m => filaMov(Object.assign({}, m, { clase: 'DEVENGO' }))).join('') + '</div></div>';
    if (C.hist.length) h += '<details style="margin-top:8px"><summary class="muted" style="cursor:pointer">Historial y novedades anteriores (' + C.hist.length + ')</summary>' + C.hist.map(m => filaMov(m)).join('') + '</details>';
    if (o.ger && C.dup.length) h += '<details style="margin-top:6px"><summary class="muted" style="cursor:pointer">Filas repetidas en la hoja que NO se suman (' + C.dup.length + ')</summary>' + C.dup.map(m => filaMov(m)).join('') + '</details>';
    h += '<p class="muted" style="font-size:11.5px;margin:8px 0 0">Datos de la hoja «Talento Humano y Nómina» y de lo registrado en el 360. Si ve algo que no cuadra, avísele a gerencia.</p>';
    return h;
  }

  function enlazar(c, F, recargar) {
    c.querySelectorAll('[data-thnx]').forEach(b => b.onclick = async () => {
      const m = prompt('¿Por qué se anula este registro?'); if (m == null) return;
      const { error } = await sb.rpc('nom_anular', { p_id: +b.dataset.thnx, p_motivo: m }); if (error) return T(error.message, 6000); T('✔ Anulado'); recargar();
    });
    const add = c.querySelector('#thnAdd'); if (!add || !F || !F.ok) return;
    add.onclick = () => {
      const f = c.querySelector('#thnForm'), cur = hoy().slice(0, 7), pers = calcular(F).LM.map(G => G.k);
      if (pers.indexOf(cur) < 0) pers.unshift(cur);
      f.innerHTML = '<div class="thn-m"><div class="thn-b"><b style="color:#0f6f5c">Registrar entrega de plata a ' + E(F.emp.nombre) + '</b><div class="thn-f">' +
        '<label>Fecha<input type="date" id="thnF" value="' + hoy() + '"></label><label>Mes de nómina<select id="thnP">' + pers.map(k => '<option value="' + k + '">' + nomMes(k) + '</option>').join('') + '</select></label>' +
        '<label>Tipo<select id="thnT"><option>Anticipo entregado</option><option>Abono de nómina</option><option>Descuento</option></select></label><label>Valor<input type="number" min="1" id="thnV" placeholder="Ej. 500000"></label></div>' +
        '<label style="display:block;margin-top:8px;font-size:12.5px;font-weight:600">Nota (cómo se entregó: efectivo, transferencia, quién)<input id="thnN" style="width:100%;padding:6px;border:1.5px solid #cfe3dd;border-radius:8px"></label>' +
        '<div class="thp-ac" style="margin-top:8px"><button class="pri" id="thnOk">💾 Guardar</button><button id="thnNo">Cancelar</button></div>' +
        '<p class="muted" style="font-size:11.5px;margin:6px 0 0">Queda guardado en la base con su nombre. La hoja de Google sigue siendo la fuente principal: anótelo también allá (o pídaselo a Claude).</p></div></div>';
      f.querySelector('#thnNo').onclick = () => f.innerHTML = '';
      f.querySelector('#thnOk').onclick = async () => {
        const v = +f.querySelector('#thnV').value; if (!(v > 0)) return T('Escriba el valor.');
        const b = f.querySelector('#thnOk'); b.disabled = true;
        const { error } = await sb.rpc('nom_registrar', { p_empleado: F.emp.id, p_fecha: f.querySelector('#thnF').value || hoy(), p_periodo: f.querySelector('#thnP').value, p_tipo: f.querySelector('#thnT').value, p_valor: v, p_nota: f.querySelector('#thnN').value || '' });
        if (error) { b.disabled = false; return T('No se guardó: ' + error.message, 7000); }
        T('✔ Registrado ' + P(v)); recargar();
      };
    };
  }

  /* ---------- Ficha persona por persona (gerencia) ---------- */
  async function enFicha(id) {
    if (!ger()) return;
    const box = document.querySelector('#thpDlg .thp-box'); if (!box || box.querySelector('#thnFicha')) return;
    const c = document.createElement('div'); c.id = 'thnFicha'; c.innerHTML = '<h3 class="thp-gt">💰 Nómina</h3><p class="muted">Cargando la nómina…</p>'; box.appendChild(c);
    const { data, error } = await sb.rpc('nom_estado', { p_persona: id, p_personal: null });
    if (!document.body.contains(c)) return;
    if (error) { c.innerHTML = '<h3 class="thp-gt">💰 Nómina</h3><p class="muted">No se pudo traer la nómina: ' + E(error.message) + '</p>'; return; }
    c.innerHTML = '<h3 class="thp-gt">💰 Nómina' + (data && data.ok ? ' · ' + E(data.emp.id) : '') + '</h3>' + html(data, { ger: true });
    enlazar(c, data, () => { c.remove(); enFicha(id); });
  }
  const espF = setInterval(() => {
    if (typeof window.thpFicha === 'function' && !window.thpFicha.__thn) {
      const o = window.thpFicha; window.thpFicha = async function (id) { const r = await o.apply(this, arguments); try { await enFicha(id); } catch (e) {} return r; }; window.thpFicha.__thn = 1; clearInterval(espF);
    }
  }, 800);

  /* ---------- Mi espacio ---------- */
  async function mia() {
    const sec = $('t-mi'); if (!sec || !yo()) return;
    const vista = window.czVista && window.czVista();
    const { data, error } = await sb.rpc('nom_estado', { p_persona: null, p_personal: vista && vista.id ? vista.id : null });
    let c = $('thnMia');
    if (error || !data || !data.ok || (!(+data.emp.mensual) && !(data.mov || []).length && !(data.deudas || []).length)) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'thnMia'; c.className = 'card'; const ref = $('thpMia') || $('miExtras'); if (ref && ref.parentNode === sec) ref.after(c); else sec.appendChild(c); }
    c.innerHTML = '<h3 style="margin:0;color:var(--v)">💰 Mi nómina</h3><p class="muted" style="margin:4px 0">Lo que le corresponde cada mes, lo que se le ha entregado y lo que falta por pagarle.</p>' + html(data, { mia: true, ger: false });
  }
  const espM = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__thn) {
      const o = window.cargarMi; const w = async function () { const r = await o.apply(this, arguments); try { mia(); } catch (e) {} return r; };
      Object.keys(o).forEach(k => { w[k] = o[k]; }); w.__thn = 1; window.cargarMi = w; clearInterval(espM);
    }
  }, 900);
})();
