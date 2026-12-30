/* AMI SALUD 360 Nube · CARTERA POR PROVEEDOR (v336 · 28 dic 2026 · 336b 29 dic: lo del mes siguiente no es deuda de hoy) · solo rol GERENCIA
   Cuentas por pagar «modulito por modulito»: una tarjeta por proveedor (saldo, facturas abiertas, próximo vencimiento, semáforo,
   barra pagado vs. pendiente), ficha del proveedor (facturas, historial de abonos, línea de tiempo) y registro de abonos.
   Un abono SOLO se registra aquí: la transferencia la hace gerencia en el banco. Abono por proveedor = se reparte de la factura más
   antigua a la más nueva y se muestra el reparto antes de guardar. «Deshacer» en los primeros 10 minutos; después, anular con motivo.
   Nunca se borra nada: los abonos anulados quedan en el historial.
   Datos: rpc cxp_cartera / cxp_abonar / cxp_anular (la base revisa que sea gerencia) · tabla cxp (saldo vigente) + cxp_abonos.
   Soportes: bucket privado cxp_soportes (solo gerencia). Entrada: window.cxpAbrir() (tarjeta «Cartera (pagos)» del Centro de mando).
   Usa del index: sb, YO, $, esc, pesos, toast, hoyISO. */
(function () {
  if (window.cxpAbrir) return;
  const e = s => esc(String(s == null ? '' : s));
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !(window.czVista && window.czVista());
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');
  const num = v => Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0;
  const pz = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fc = f => f ? new Date(String(f).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
  const fh = t => t ? new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const MEDIOS = [['TRANSFERENCIA', 'Transferencia'], ['EFECTIVO', 'Efectivo'], ['OTRO', 'Otro']];
  const medioTxt = m => (MEDIOS.find(x => x[0] === m) || [m, m])[1];
  const C = { v: '#12936f', a: '#d39a12', r: '#cf4a43', g: '#a3aca8' };
  const S = { d: null, hoy: null, f: 'TODOS', q: '', prov: null };

  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00Z') - new Date(S.hoy + 'T12:00:00Z')) / 864e5) : null;
  const abierta = x => Number(x.saldo) > 0 && !x.pagada_en;
  /* cuota periódica (arriendo, cuota de la casa: factura «AAAA-MM» o «Cuota AAAA-MM») de un mes que todavía no llega:
     no es deuda de hoy (regla de Edwin, 28 dic 2026). Igual que ami360.cxp_es_futuro en la base. Se puede abonar igual. */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const futuro = x => abierta(x) && !!x.vence && /^(Cuota )?\d{4}-\d{2}$/.test(String(x.factura || '').trim()) && String(x.vence).slice(0, 7) > S.hoy.slice(0, 7);
  const mesTxt = f => MESES[Number(String(f).slice(5, 7)) - 1] || '';
  /* estado de una factura: [clase, texto] */
  function estFac(x) {
    if (!abierta(x)) return ['v', 'Pagada'];
    const n = dias(x.vence);
    if (n == null) return ['g', 'Sin fecha de vencimiento'];
    if (futuro(x)) return ['g', 'Se causa en ' + mesTxt(x.vence) + ' · aún no es deuda'];
    if (n < 0) return ['r', 'Vencida hace ' + (-n) + ' d'];
    if (n === 0) return ['a', 'Vence hoy'];
    if (n <= 7) return ['a', 'Vence en ' + n + (n === 1 ? ' día' : ' días')];
    return ['v', 'Al día · faltan ' + n + ' d'];
  }
  /* agrupa las facturas por proveedor */
  function proveedores() {
    const M = new Map(), mes = S.hoy.slice(0, 7);
    (S.d.facturas || []).forEach(x => {
      const k = x.acreedor || 'Sin nombre';
      if (!M.has(k)) M.set(k, { nombre: k, fac: [], ab: [], saldo: 0, abonado: 0, abiertas: 0, vencido: 0, semana: 0, nVenc: 0, prox: null, masVieja: null, pagMes: 0, futuro: 0, nFut: 0 });
      const p = M.get(k); p.fac.push(x); p.abonado += Number(x.abonado || 0);
      if (abierta(x)) {
        const s = Number(x.saldo), n = dias(x.vence);
        p.saldo += s; p.abiertas++;
        if (futuro(x)) { p.futuro += s; p.nFut++; return; }
        if (n != null && n < 0) { p.vencido += s; p.nVenc++; if (!p.masVieja || x.vence < p.masVieja) p.masVieja = x.vence; }
        else if (n != null && n <= 7) p.semana += s;
        if (x.vence && n >= 0 && (!p.prox || x.vence < p.prox)) p.prox = x.vence;
      }
    });
    (S.d.abonos || []).forEach(a => { const p = M.get(a.acreedor); if (!p) return; p.ab.push(a); if (a.estado === 'ACTIVO' && String(a.fecha).slice(0, 7) === mes) p.pagMes += Number(a.valor); });
    const L = [...M.values()];
    L.forEach(p => {
      p.hoy = p.saldo - p.futuro;
      p.sem = !p.abiertas ? 'p' : p.nVenc ? 'r' : p.semana ? 'a' : p.abiertas === p.nFut ? 'f' : 'v';
      p.fac.sort(ordenFac);
    });
    const peso = { r: 0, a: 1, v: 2, f: 3, p: 4 };
    L.sort((a, b) => peso[a.sem] - peso[b.sem] ||
      (a.sem === 'r' ? String(a.masVieja).localeCompare(String(b.masVieja)) || b.vencido - a.vencido : 0) ||
      String(a.prox || '9999').localeCompare(String(b.prox || '9999')) || b.saldo - a.saldo || a.nombre.localeCompare(b.nombre));
    return L;
  }
  /* de la más antigua a la más nueva (las sin fecha al final) */
  const ordenFac = (a, b) => (abierta(b) - abierta(a)) || String(a.vence || '9999').localeCompare(String(b.vence || '9999')) || a.id - b.id;
  const SEMT = { r: 'Vencida', a: 'Vence esta semana', v: 'Al día', f: 'Próximo mes', p: 'Pagado' };
  const SEMC = { r: 'r', a: 'a', v: 'v', f: 'g', p: 'v' };

  function css() {
    if ($('cxCss')) return; const s = document.createElement('style'); s.id = 'cxCss';
    s.textContent =
      '#cxDlg{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--bg:#f2f4f2;--acc:#0f6f5c;position:fixed;inset:0;background:rgba(8,28,23,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);z-index:96;overflow:auto;padding:14px;color:var(--ink)}' +
      '#cxDlg .cx-w{max-width:1280px;margin:0 auto;background:var(--bg);border-radius:22px;padding:0 0 28px;min-height:calc(100vh - 28px);box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden;animation:cxIn .3s ease-out both}' +
      '@keyframes cxIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '#cxDlg :focus-visible,#cxFicha :focus-visible,#cxFrm :focus-visible{outline:3px solid #7fd3ba;outline-offset:2px}' +
      '.cx-top{position:relative;color:#fff;padding:22px 28px 22px;background:radial-gradient(700px 260px at 92% -40%,rgba(255,255,255,.16),transparent 65%),linear-gradient(118deg,#0a3a31 0%,#0d5a4b 48%,#0f6f5c 100%)}' +
      '.cx-hd{display:flex;align-items:center;gap:14px;justify-content:space-between;flex-wrap:wrap}' +
      '.cx-top .cx-org{display:block;font-size:12.5px;font-weight:600;letter-spacing:.4px;color:#bfe6da}.cx-top h2{margin:2px 0 3px;font-size:26px;font-weight:750;letter-spacing:-.4px}.cx-top .cx-sub{font-size:14px;color:#e2f3ee}' +
      '.cx-bt{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}.cx-bt:hover{background:rgba(255,255,255,.2)}' +
      '.cx-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:18px}' +
      '.cx-k{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 16px}.cx-k small{display:block;font-size:12.5px;color:#cfeee4;font-weight:600}.cx-k b{display:block;font-size:24px;font-weight:750;letter-spacing:-.5px;font-variant-numeric:tabular-nums;margin-top:2px}.cx-k span{font-size:12px;color:#e2f3ee}' +
      '.cx-k.r b{color:#ffd0cb}.cx-k.a b{color:#ffe7a8}' +
      '#cxCuerpo{padding:20px 28px 0}' +
      '.cx-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:16px}' +
      '.cx-bus{flex:1 1 260px;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:0 14px}.cx-bus input{border:0;outline:0;background:transparent;font:inherit;font-size:14.5px;padding:10px 0;width:100%;color:var(--ink)}' +
      '.cx-chips{display:flex;gap:6px;flex-wrap:wrap}.cx-chip{border:1px solid #d5dfdb;background:#fff;color:var(--ink);border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:650;cursor:pointer}.cx-chip.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}.cx-chip em{font-style:normal;opacity:.75;margin-left:4px}' +
      '.cx-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}' +
      '.cx-p{position:relative;display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 18px 16px 22px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.05);transition:transform .18s,box-shadow .18s;overflow:hidden}' +
      '.cx-p::before{content:"";position:absolute;left:0;top:16px;bottom:16px;width:4px;border-radius:0 4px 4px 0;background:var(--s)}' +
      '.cx-p:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(22,48,42,.05),0 14px 30px rgba(22,48,42,.1)}' +
      '.cx-ph{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}.cx-pn{font-size:15px;font-weight:700;line-height:1.3;color:var(--ink);background:none;border:0;padding:0;text-align:left;font-family:inherit;cursor:pointer}.cx-pn:hover{color:#0f6f5c;text-decoration:underline}' +
      '.cx-pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;white-space:nowrap;border-radius:999px;padding:4px 10px 4px 8px;background:#e5f3ee;color:#0b6b52}.cx-pill i{width:8px;height:8px;border-radius:50%;background:currentColor}.cx-pill.r{background:#fbe8e6;color:#b42318}.cx-pill.a{background:#fcf1d8;color:#875800}.cx-pill.g{background:#eef1ef;color:#55615c}' +
      '.cx-big{font-size:28px;font-weight:750;letter-spacing:-.6px;font-variant-numeric:tabular-nums;line-height:1.1}.cx-big small{display:block;font-size:12.5px;font-weight:600;color:var(--mut);letter-spacing:0;margin-bottom:2px}' +
      '.cx-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;color:var(--mut)}.cx-meta b{display:block;color:var(--ink);font-size:14px;font-weight:650}' +
      '.cx-mb{height:8px;border-radius:99px;background:#f0e5d0;overflow:hidden;display:flex}.cx-mb i{display:block;height:100%;background:#12936f;border-radius:99px}' +
      '.cx-mbl{display:flex;justify-content:space-between;font-size:12px;color:var(--mut);margin-top:-4px}' +
      '.cx-pa{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px}' +
      '.cx-b1,.cx-b2{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid #0f6f5c}' +
      '.cx-b1{background:#0f6f5c;color:#fff}.cx-b1:hover{background:#0b5a4a}.cx-b2{background:#fff;color:#0d5a4b;border-color:#cfe0da}.cx-b2:hover{background:#eef6f3}.cx-b1[disabled]{opacity:.55;cursor:not-allowed}' +
      '.cx-b3{background:none;border:0;color:#b42318;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:4px 6px;text-decoration:underline}' +
      '.cx-vacio{background:#fff;border:1px dashed #cfd9d5;border-radius:18px;padding:26px;text-align:center;color:var(--mut)}' +
      '.cx-pie{font-size:12.5px;color:var(--mut);margin:18px 0 0;text-align:center;line-height:1.6}' +
      /* ficha lateral */
      '#cxFicha{position:fixed;inset:0;z-index:97;display:flex;justify-content:flex-end;background:rgba(8,28,23,.45)}' +
      '#cxFicha .cx-f{width:min(900px,100%);height:100%;overflow:auto;background:#f6f8f7;box-shadow:-20px 0 60px rgba(0,0,0,.25);animation:cxDer .25s ease-out both;color:#16302a}' +
      '@keyframes cxDer{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}' +
      '.cx-fh{position:sticky;top:0;z-index:2;color:#fff;padding:18px 22px;background:linear-gradient(118deg,#0a3a31,#0d5a4b 48%,#0f6f5c)}.cx-fh h3{margin:0;font-size:20px;font-weight:750;line-height:1.25}.cx-fh .cx-fr{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}' +
      '.cx-fk{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}.cx-fk div{background:rgba(255,255,255,.1);border-radius:12px;padding:8px 12px}.cx-fk small{display:block;font-size:11.5px;color:#cfeee4;font-weight:600}.cx-fk b{font-size:17px;font-variant-numeric:tabular-nums}' +
      '.cx-fb{padding:16px 22px 26px}.cx-sec{background:#fff;border:1px solid #e5e7e3;border-radius:16px;padding:14px 16px;margin-bottom:14px}.cx-sec h4{margin:0 0 10px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.cx-tw{overflow-x:auto;-webkit-overflow-scrolling:touch}.cx-t{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.cx-t th{font-size:12px;font-weight:650;color:#5d6a65;background:#f6f7f6;padding:8px;text-align:left;white-space:nowrap}.cx-t td{padding:9px 8px;border-bottom:1px solid #f0f2f0;vertical-align:middle}.cx-t tr:last-child td{border-bottom:0}.cx-t .n{text-align:right;white-space:nowrap}.cx-t .cx-pill{white-space:nowrap}.cx-t tr.anu td{color:#8a9691;text-decoration:line-through}.cx-t tr.anu td.nt{text-decoration:none}' +
      '.cx-tl{list-style:none;margin:0;padding:0 0 0 6px}.cx-tl li{position:relative;padding:0 0 14px 22px;border-left:2px solid #e3e9e6;font-size:13.5px;line-height:1.45}.cx-tl li:last-child{border-left-color:transparent;padding-bottom:0}.cx-tl li::before{content:"";position:absolute;left:-7px;top:3px;width:12px;height:12px;border-radius:50%;background:var(--s);box-shadow:0 0 0 3px #fff}.cx-tl small{display:block;color:#5d6a65;font-size:12px}' +
      '.cx-cards{display:none}' +
      /* formulario de abono */
      '#cxFrm{position:fixed;inset:0;z-index:98;background:rgba(0,0,0,.5);display:grid;place-items:center;padding:10px}' +
      '#cxFrm .cx-m{background:#fff;border-radius:18px;max-width:600px;width:100%;max-height:94vh;overflow:auto;padding:18px 20px;color:#16302a;box-shadow:0 30px 80px rgba(0,0,0,.35)}' +
      '#cxFrm h3{margin:0 0 4px;font-size:18px}#cxFrm .cx-sb{color:#5d6a65;font-size:13px;margin:0 0 12px}' +
      '.cx-frm{display:grid;grid-template-columns:1fr 1fr;gap:10px}.cx-frm .w{grid-column:1/-1}.cx-frm label{font-size:12.5px;font-weight:700;color:#5d6a65;display:block;margin-bottom:3px}.cx-frm input,.cx-frm select,.cx-frm textarea{width:100%;box-sizing:border-box;font:inherit;font-size:14.5px;padding:9px 11px;border:1px solid #d5dfdb;border-radius:10px;background:#fff;color:#16302a}' +
      '.cx-frm input.val{font-size:22px;font-weight:750;font-variant-numeric:tabular-nums}' +
      '.cx-rep{background:#f6f8f7;border:1px solid #e5e7e3;border-radius:12px;padding:10px 12px;margin-top:10px}.cx-rep b{font-size:13.5px}' +
      '.cx-av{background:#fff7e6;border:1px solid #f2dca8;color:#6b4a00;border-radius:12px;padding:9px 12px;font-size:13px;margin-top:10px}' +
      '.cx-msg{color:#b42318;min-height:18px;font-size:13px;margin:8px 0 4px}' +
      '.cx-toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:10060;background:#18322c;color:#fff;border-radius:14px;padding:12px 14px 12px 18px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:94vw;font-size:14px}.cx-toast button{background:#fff;color:#0d5a4b;border:0;border-radius:999px;padding:7px 13px;font:inherit;font-weight:750;cursor:pointer;white-space:nowrap}' +
      '@media(max-width:1020px){.cx-g{grid-template-columns:repeat(2,minmax(0,1fr))}.cx-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '@media(max-width:640px){#cxDlg{padding:0}#cxDlg .cx-w{border-radius:0;min-height:100vh;box-shadow:none}.cx-top{padding:18px 16px}.cx-top h2{font-size:21px}.cx-k b{font-size:20px}.cx-kpi{gap:8px}.cx-k{padding:10px 12px}' +
      '#cxCuerpo{padding:14px 12px 0}.cx-g{grid-template-columns:1fr;gap:12px}.cx-p{padding:16px 14px 14px 20px}.cx-big{font-size:26px}.cx-fh{padding:16px}.cx-fb{padding:12px 12px 22px}.cx-fk b{font-size:15px}' +
      '.cx-frm{grid-template-columns:1fr}.cx-tw.fac{display:none}.cx-cards{display:block}' +
      '.cx-fc{border:1px solid #eef0ee;border-radius:12px;padding:10px 12px;margin-bottom:8px}.cx-fc .r1{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.cx-fc .r2{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px;color:#5d6a65;margin:8px 0}.cx-fc .r2 b{display:block;color:#16302a;font-size:13.5px;font-variant-numeric:tabular-nums}}' +
      '@media(prefers-reduced-motion:reduce){#cxDlg .cx-w,#cxFicha .cx-f{animation:none}.cx-p{transition:none}.cx-p:hover{transform:none}}';
    document.head.appendChild(s);
  }

  async function cargar() {
    const { data, error } = await sb.rpc('cxp_cartera'); if (error) throw error;
    S.d = data || { facturas: [], abonos: [] }; S.hoy = (data && data.hoy) || hoyISO();
  }
  function totales(L) {
    const t = { total: 0, vencido: 0, semana: 0, mes: 0, n: 0, nv: 0, ns: 0, futuro: 0, nf: 0 };
    L.forEach(p => { t.total += p.hoy; t.futuro += p.futuro; t.nf += p.nFut; t.vencido += p.vencido; t.semana += p.semana; t.mes += p.pagMes; t.n += p.abiertas - p.nFut; if (p.sem === 'r') t.nv++; if (p.sem === 'a') t.ns++; });
    return t;
  }

  /* ── vista principal ── */
  function pintar() {
    const L = proveedores(), t = totales(L);
    const K = $('cxKpi'); if (K) K.innerHTML =
      '<div class="cx-k"><small>Total por pagar</small><b>' + pz(t.total) + '</b><span>' + t.n + ' facturas abiertas · ' + L.filter(p => p.abiertas > p.nFut).length + ' proveedores' + (t.futuro ? '<br>Aparte, ' + pz(t.futuro) + ' del próximo mes (aún no es deuda)' : '') + '</span></div>' +
      '<div class="cx-k r"><small>Vencido</small><b>' + pz(t.vencido) + '</b><span>' + t.nv + (t.nv === 1 ? ' proveedor' : ' proveedores') + ' en rojo</span></div>' +
      '<div class="cx-k a"><small>Vence esta semana</small><b>' + pz(t.semana) + '</b><span>De hoy a 7 días</span></div>' +
      '<div class="cx-k"><small>Pagado este mes</small><b>' + pz(t.mes) + '</b><span>Abonos registrados en el 360</span></div>';
    const q = S.q.trim().toLowerCase();
    const cuenta = f => L.filter(p => f === 'TODOS' || (f === 'VENC' && p.sem === 'r') || (f === 'SEM' && p.sem === 'a') || (f === 'DIA' && (p.sem === 'v' || p.sem === 'f' || p.sem === 'p'))).length;
    const V = L.filter(p => S.f === 'TODOS' || (S.f === 'VENC' && p.sem === 'r') || (S.f === 'SEM' && p.sem === 'a') || (S.f === 'DIA' && (p.sem === 'v' || p.sem === 'f' || p.sem === 'p')))
      .filter(p => !q || (p.nombre + ' ' + p.fac.map(x => x.factura).join(' ')).toLowerCase().includes(q));
    const ch = $('cxChips'); if (ch) ch.innerHTML = [['TODOS', 'Todos'], ['VENC', '🔴 Vencidos'], ['SEM', '🟡 Esta semana'], ['DIA', '🟢 Al día']].map(x => '<button type="button" class="cx-chip' + (S.f === x[0] ? ' on' : '') + '" data-cxf="' + x[0] + '" aria-pressed="' + (S.f === x[0]) + '">' + x[1] + '<em>' + cuenta(x[0]) + '</em></button>').join('');
    const G = $('cxGrid'); if (!G) return;
    G.innerHTML = V.length ? '<div class="cx-g">' + V.map(tarjeta).join('') + '</div>' : '<div class="cx-vacio">' + (L.length ? 'Ningún proveedor con ese filtro o búsqueda.' : 'No hay cuentas por pagar cargadas en el 360.') + '</div>';
    enlazar(G); if (ch) ch.querySelectorAll('[data-cxf]').forEach(b => b.onclick = () => { S.f = b.dataset.cxf; pintar(); });
  }
  function tarjeta(p) {
    const tot = p.saldo + p.abonado, pct = tot > 0 ? Math.round(p.abonado * 100 / tot) : (p.abiertas ? 0 : 100);
    const n = p.masVieja ? dias(p.masVieja) : null;
    const dp = p.prox ? dias(p.prox) : null;
    const pf = p.fac.filter(futuro).map(x => String(x.vence)).sort()[0];
    const prox = (!p.nVenc && !p.prox && pf) ? '<b>' + fc(pf) + '</b>se causa en ' + mesTxt(pf) + ' · aún no es deuda' : p.nVenc ? '<b style="color:#b42318">' + fc(p.masVieja) + '</b>la más vieja venció hace ' + (-n) + ' días'
      : p.prox ? '<b>' + fc(p.prox) + '</b>próximo vencimiento · ' + (dp === 0 ? 'hoy' : 'en ' + dp + (dp === 1 ? ' día' : ' días'))
        : '<b>' + (p.abiertas ? 'Sin fecha' : '—') + '</b>' + (p.abiertas ? 'falta la fecha de vencimiento' : 'nada por pagar');
    const id = encodeURIComponent(p.nombre);
    return '<article class="cx-p" style="--s:' + C[SEMC[p.sem]] + '"><div class="cx-ph"><button type="button" class="cx-pn" data-cxv="' + id + '">' + e(p.nombre) + '</button><span class="cx-pill ' + SEMC[p.sem] + '"><i></i>' + SEMT[p.sem] + '</span></div>' +
      '<div class="cx-big"><small>Saldo por pagar hoy</small>' + pz(p.hoy) + (p.futuro ? '<small style="margin-top:4px">+ ' + pz(p.futuro) + ' que se causa el próximo mes</small>' : '') + '</div>' +
      '<div class="cx-meta"><span><b>' + p.abiertas + (p.abiertas === 1 ? ' factura' : ' facturas') + '</b>abiertas' + (p.nVenc ? ' · ' + p.nVenc + (p.nVenc === 1 ? ' vencida' : ' vencidas') : '') + '</span><span>' + prox + '</span></div>' +
      '<div class="cx-mb" role="img" aria-label="Pagado ' + pct + ' por ciento"><i style="width:' + pct + '%"></i></div><div class="cx-mbl"><span>Pagado ' + pz(p.abonado) + '</span><span>Pendiente ' + pz(p.saldo) + '</span></div>' +
      '<div class="cx-pa"><button type="button" class="cx-b1" data-cxa="' + id + '"' + (p.abiertas ? '' : ' disabled') + '>💸 Registrar abono</button><button type="button" class="cx-b2" data-cxv="' + id + '">Ver ficha</button></div></article>';
  }

  /* ── ficha del proveedor ── */
  function ficha(nombre) {
    S.prov = nombre; const p = proveedores().find(x => x.nombre === nombre); if (!p) { cerrarFicha(); return; }
    let F = $('cxFicha');
    if (!F) { F = document.createElement('div'); F.id = 'cxFicha'; F.setAttribute('role', 'dialog'); F.setAttribute('aria-modal', 'true'); F.onclick = ev => { if (ev.target === F) cerrarFicha(); }; document.body.appendChild(F); }
    F.setAttribute('aria-label', 'Ficha de ' + nombre);
    const fila = x => { const s = estFac(x), val = Number(x.saldo) + Number(x.abonado || 0);
      return '<tr><td><b>' + e(x.factura || '—') + '</b>' + (x.nota && !/^Hoja de cartera$/i.test(x.nota) ? '<br><small class="muted">' + e(x.nota) + '</small>' : '') + '</td><td>' + fd(x.vence) + '</td><td class="n">' + pz(val) + '</td><td class="n">' + pz(x.abonado) + '</td><td class="n"><b>' + pz(x.saldo) + '</b></td><td><span class="cx-pill ' + s[0] + '"><i></i>' + e(s[1]) + '</span></td><td>' + (abierta(x) ? '<button type="button" class="cx-b2" data-cxaf="' + x.id + '">💸 Abonar</button>' : '') + '</td></tr>'; };
    const tarj = x => { const s = estFac(x), val = Number(x.saldo) + Number(x.abonado || 0);
      return '<div class="cx-fc"><div class="r1"><b>' + e(x.factura || '—') + '</b><span class="cx-pill ' + s[0] + '"><i></i>' + e(s[1]) + '</span></div><div class="r2"><span>Valor<b>' + pz(val) + '</b></span><span>Abonado<b>' + pz(x.abonado) + '</b></span><span>Saldo<b>' + pz(x.saldo) + '</b></span></div><div class="r1"><small class="muted">Vence ' + fd(x.vence) + '</small>' + (abierta(x) ? '<button type="button" class="cx-b2" data-cxaf="' + x.id + '">💸 Abonar</button>' : '') + '</div></div>'; };
    const ab = p.ab.slice().sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    const filaAb = a => '<tr class="' + (a.estado === 'ANULADO' ? 'anu' : '') + '"><td>' + fd(a.fecha) + '</td><td>' + e(a.factura || '—') + '</td><td class="n"><b>' + pz(a.valor) + '</b></td><td>' + e(medioTxt(a.medio)) + '</td><td>' + e(a.referencia || '—') + (a.nota ? '<br><small>' + e(a.nota) + '</small>' : '') + '</td><td class="nt">' + (a.soporte ? '<button type="button" class="cx-b2" style="padding:5px 10px" data-cxs="' + e(a.soporte) + '">📎 Ver</button>' : '—') + '</td><td class="nt"><small>' + e(a.registrado_por || '—') + '<br>' + e(fh(a.creado)) + '</small>' + (a.es_prueba ? '<br><span class="cx-pill g">Prueba</span>' : '') + '</td><td class="nt">' +
      (a.estado === 'ANULADO' ? '<span class="cx-pill g" title="' + e(a.motivo_anula || '') + '">Anulado</span><br><small>' + e(a.motivo_anula || '') + '</small>'
        : a.deshacer ? '<button type="button" class="cx-b3" data-cxd="' + e(a.lote) + '">↶ Deshacer</button>' : '<button type="button" class="cx-b3" data-cxn="' + a.id + '">Anular</button>') + '</td></tr>';
    const accAb = a => a.estado === 'ANULADO' ? '<span class="cx-pill g"><i></i>Anulado</span>' : a.deshacer ? '<button type="button" class="cx-b3" data-cxd="' + e(a.lote) + '">↶ Deshacer</button>' : '<button type="button" class="cx-b3" data-cxn="' + a.id + '">Anular</button>';
    const tarjAb = a => '<div class="cx-fc"' + (a.estado === 'ANULADO' ? ' style="opacity:.7"' : '') + '><div class="r1"><b' + (a.estado === 'ANULADO' ? ' style="text-decoration:line-through"' : '') + '>' + pz(a.valor) + ' · ' + e(a.factura || '—') + '</b>' + accAb(a) + '</div><div class="r2"><span>Fecha<b>' + fd(a.fecha) + '</b></span><span>Medio<b>' + e(medioTxt(a.medio)) + '</b></span><span>Soporte<b>' + (a.soporte ? '<button type="button" class="cx-b2" style="padding:3px 9px" data-cxs="' + e(a.soporte) + '">📎 Ver</button>' : '—') + '</b></span></div><small class="muted">' + e(a.referencia || 'Sin referencia') + (a.nota ? ' · ' + e(a.nota) : '') + '<br>Registró ' + e(a.registrado_por || '—') + ' · ' + e(fh(a.creado)) + (a.estado === 'ANULADO' ? '<br>Motivo: ' + e(a.motivo_anula || '') : '') + (a.es_prueba ? ' · prueba' : '') + '</small></div>';
    /* línea de tiempo: abonos + vencimientos */
    const ev = [];
    p.fac.forEach(x => { if (x.vence) ev.push({ f: x.vence, s: !abierta(x) ? 'v' : futuro(x) ? 'g' : dias(x.vence) < 0 ? 'r' : dias(x.vence) <= 7 ? 'a' : 'g', t: (dias(x.vence) < 0 ? 'Venció ' : 'Vence ') + 'la factura ' + e(x.factura || '') + (abierta(x) ? ' · saldo ' + pz(x.saldo) : ' · pagada') }); });
    ab.forEach(a => ev.push({ f: a.fecha, s: a.estado === 'ANULADO' ? 'g' : 'v', t: (a.estado === 'ANULADO' ? 'Abono anulado' : 'Abono') + ' de ' + pz(a.valor) + ' a ' + e(a.factura || '') + ' (' + e(medioTxt(a.medio)) + ')', sub: a.estado === 'ANULADO' ? 'Motivo: ' + e(a.motivo_anula || '') : 'Registró ' + e(a.registrado_por || '—') }));
    ev.sort((a, b) => String(b.f).localeCompare(String(a.f)));
    const hoyI = ev.findIndex(x => String(x.f) <= S.hoy);
    const tl = ev.map((x, i) => (i === hoyI ? '<li style="--s:#0f6f5c"><b>Hoy · ' + fc(S.hoy) + '</b></li>' : '') + '<li style="--s:' + C[x.s] + '"><small>' + fc(x.f) + '</small>' + x.t + (x.sub ? '<small>' + x.sub + '</small>' : '') + '</li>').join('') + (hoyI < 0 && ev.length ? '<li style="--s:#0f6f5c"><b>Hoy · ' + fc(S.hoy) + '</b></li>' : '');
    F.innerHTML = '<div class="cx-f"><div class="cx-fh"><div class="cx-fr"><div><small style="color:#bfe6da;font-weight:600">Ficha del proveedor</small><h3>' + e(p.nombre) + '</h3></div><button type="button" class="cx-bt" id="cxFX" aria-label="Cerrar la ficha">✖</button></div>' +
      '<div class="cx-fk"><div><small>Saldo de hoy' + (p.futuro ? ' (+ ' + pz(p.futuro) + ' del próximo mes)' : '') + '</small><b>' + pz(p.hoy) + '</b></div><div><small>Vencido</small><b>' + pz(p.vencido) + '</b></div><div><small>Abonado en el 360</small><b>' + pz(p.abonado) + '</b></div></div>' +
      '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="cx-b1" style="background:#fff;color:#0d5a4b;border-color:#fff" data-cxa="' + encodeURIComponent(p.nombre) + '"' + (p.abiertas ? '' : ' disabled') + '>💸 Registrar abono al proveedor</button><span class="cx-pill ' + SEMC[p.sem] + '" style="align-self:center"><i></i>' + SEMT[p.sem] + '</span></div></div>' +
      '<div class="cx-fb"><section class="cx-sec"><h4>🧾 Facturas <span class="cx-pill g">' + p.abiertas + ' abiertas</span></h4>' +
      '<div class="cx-tw fac"><table class="cx-t"><tr><th>Factura</th><th>Vence</th><th class="n">Valor</th><th class="n">Abonado</th><th class="n">Saldo</th><th>Estado</th><th></th></tr>' + p.fac.map(fila).join('') + '</table></div>' +
      '<div class="cx-cards">' + p.fac.map(tarj).join('') + '</div><p class="muted" style="font-size:12px;margin:8px 0 0">Valor = saldo + abonos registrados en el 360. La cartera cargada no trae la fecha de emisión de cada factura.</p></section>' +
      '<section class="cx-sec"><h4>💵 Historial de abonos <span class="cx-pill g">' + (n => n + (n === 1 ? ' activo' : ' activos'))(ab.filter(a => a.estado === 'ACTIVO').length) + '</span></h4>' + (ab.length ? '<div class="cx-tw fac"><table class="cx-t"><tr><th>Fecha</th><th>Factura</th><th class="n">Valor</th><th>Medio</th><th>Referencia</th><th>Soporte</th><th>Registró</th><th></th></tr>' + ab.map(filaAb).join('') + '</table></div><div class="cx-cards">' + ab.map(tarjAb).join('') + '</div>' : '<p class="muted" style="margin:0">Todavía no hay abonos registrados en el 360 para este proveedor.</p>') + '</section>' +
      '<section class="cx-sec"><h4>🕒 Línea de tiempo</h4>' + (ev.length ? '<ul class="cx-tl">' + tl + '</ul>' : '<p class="muted" style="margin:0">Sin movimientos.</p>') + '</section></div></div>';
    $('cxFX').onclick = cerrarFicha; enlazar(F);
    const b = $('cxFX'); if (b && !F.dataset.ab) { F.dataset.ab = '1'; setTimeout(() => b.focus(), 50); }
  }
  function cerrarFicha() { const F = $('cxFicha'); if (F) F.remove(); S.prov = null; }

  /* ── registrar abono ── */
  function repartir(fac, valor) { /* de la más antigua a la más nueva */
    const out = []; let r = valor;
    fac.filter(abierta).sort(ordenFac).forEach(x => { if (r <= 0) return; const v = Math.min(r, Number(x.saldo)); out.push({ x, v }); r -= v; });
    return { out, sobra: r };
  }
  function abonar(nombre, facId) {
    const p = proveedores().find(x => x.nombre === nombre); if (!p) return;
    const una = facId ? p.fac.find(x => x.id === facId) : null;
    const tope = una ? Number(una.saldo) : p.saldo;
    const D = document.createElement('div'); D.id = 'cxFrm'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-modal', 'true'); D.setAttribute('aria-label', 'Registrar abono');
    D.innerHTML = '<div class="cx-m"><h3>💸 Registrar abono</h3><p class="cx-sb">' + e(p.nombre) + (una ? ' · factura <b>' + e(una.factura) + '</b> (saldo ' + pz(una.saldo) + ')' : ' · se aplica a la factura más antigua primero (saldo total ' + pz(p.saldo) + ')') + '</p>' +
      '<div class="cx-frm"><div class="w"><label for="cxV">Valor del abono</label><input id="cxV" class="val" inputmode="numeric" autocomplete="off" placeholder="$0"></div>' +
      '<div><label for="cxFe">Fecha</label><input id="cxFe" type="date" value="' + e(S.hoy) + '" max="' + e(S.hoy) + '"></div>' +
      '<div><label for="cxMe">Medio</label><select id="cxMe">' + MEDIOS.map(m => '<option value="' + m[0] + '">' + m[1] + '</option>').join('') + '</select></div>' +
      '<div class="w"><label for="cxRe">Referencia / banco</label><input id="cxRe" placeholder="Ej.: Bancolombia, comprobante 123456"></div>' +
      '<div class="w"><label for="cxNo">Nota (opcional)</label><input id="cxNo"></div>' +
      '<div class="w"><label for="cxSo">Comprobante (foto o PDF, opcional)</label><input id="cxSo" type="file" accept="image/*,application/pdf"></div></div>' +
      '<div id="cxRep" class="cx-rep" style="display:none"></div>' +
      '<div class="cx-av">Esto solo <b>registra</b> el abono en el 360 y baja el saldo. La transferencia se hace en el banco.</div>' +
      '<div class="cx-msg" id="cxMsg" role="alert"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="cx-b1" id="cxOk">Guardar abono</button><button type="button" class="cx-b2" id="cxNo2">Cancelar</button>' + (una ? '' : '<button type="button" class="cx-b2" id="cxTodo">Pagar todo (' + pz(p.saldo) + ')</button>') + '</div></div>';
    document.body.appendChild(D);
    const iv = $('cxV'), rep = $('cxRep');
    const plan = () => { const v = num(iv.value); if (una) return { out: v ? [{ x: una, v: Math.min(v, tope) }] : [], sobra: Math.max(0, v - tope) }; return repartir(p.fac, v); };
    const ver = () => {
      const v = num(iv.value); iv.value = v ? pz(v) : '';
      const P = plan(); $('cxMsg').textContent = P.sobra > 0 ? 'El valor supera el saldo (' + pz(tope) + ').' : '';
      if (!v) { rep.style.display = 'none'; return; }
      rep.style.display = ''; rep.innerHTML = '<b>Así queda repartido</b><div class="cx-tw"><table class="cx-t" style="margin-top:6px"><tr><th>Factura</th><th class="n">Abono</th><th class="n">Saldo queda</th></tr>' + P.out.map(o => '<tr><td>' + e(o.x.factura) + '<br><small class="muted">vence ' + fd(o.x.vence) + '</small></td><td class="n"><b>' + pz(o.v) + '</b></td><td class="n">' + (Number(o.x.saldo) - o.v <= 0 ? '<span class="cx-pill"><i></i>Pagada</span>' : pz(Number(o.x.saldo) - o.v)) + '</td></tr>').join('') + '</table></div>';
    };
    iv.oninput = ver; iv.focus();
    if ($('cxTodo')) $('cxTodo').onclick = () => { iv.value = String(Math.round(p.saldo)); ver(); };
    const cerrar = () => { D.remove(); document.removeEventListener('keydown', esc2); };
    const esc2 = ev => { if (ev.key === 'Escape') cerrar(); }; document.addEventListener('keydown', esc2);
    $('cxNo2').onclick = cerrar;
    $('cxOk').onclick = async () => {
      const v = num(iv.value), P = plan(), msg = $('cxMsg');
      if (!v) { msg.textContent = 'Escriba el valor del abono.'; iv.focus(); return; }
      if (P.sobra > 0) { msg.textContent = 'El valor supera el saldo (' + pz(tope) + ').'; return; }
      const fe = $('cxFe').value; if (!fe) { msg.textContent = 'Falta la fecha.'; return; }
      $('cxOk').disabled = true; $('cxOk').textContent = 'Guardando…';
      try {
        let ruta = null; const f = $('cxSo').files[0];
        if (f) {
          if (f.size > 10 * 1024 * 1024) throw new Error('El comprobante pesa más de 10 MB');
          ruta = fe.slice(0, 7) + '/' + p.nombre.normalize('NFD').replace(/[^\w]+/g, '_').slice(0, 40) + '/' + Date.now() + '_' + f.name.normalize('NFD').replace(/[^\w.]+/g, '_').slice(-60);
          const u = await sb.storage.from('cxp_soportes').upload(ruta, f, { contentType: f.type || 'application/octet-stream', upsert: false });
          if (u.error) throw u.error;
        }
        const r = await sb.rpc('cxp_abonar', { p_items: P.out.map(o => ({ cxp_id: o.x.id, valor: o.v })), p_fecha: fe, p_medio: $('cxMe').value, p_ref: $('cxRe').value.trim() || null, p_nota: $('cxNo').value.trim() || null, p_soporte: ruta, p_prueba: false });
        if (r.error) throw r.error;
        cerrar(); await refrescar();
        toastDeshacer('✔ Abono de ' + pz(v) + ' registrado' + (P.out.length > 1 ? ' en ' + P.out.length + ' facturas' : ''), r.data && r.data.lote);
      } catch (x) { msg.textContent = 'No se pudo guardar: ' + err(x); $('cxOk').disabled = false; $('cxOk').textContent = 'Guardar abono'; }
    };
  }
  function toastDeshacer(txt, lote) {
    const o = document.querySelector('.cx-toast'); if (o) o.remove();
    const d = document.createElement('div'); d.className = 'cx-toast'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>' + e(txt) + '</span>' + (lote ? '<button type="button">↶ Deshacer</button>' : '');
    document.body.appendChild(d); const t = setTimeout(() => d.remove(), 12000);
    const b = d.querySelector('button'); if (b) b.onclick = async () => { clearTimeout(t); d.remove(); await deshacer(lote); };
  }
  async function deshacer(lote) {
    const r = await sb.rpc('cxp_anular', { p_lote: lote, p_id: null, p_motivo: null });
    if (r.error) return T('No se pudo deshacer: ' + err(r.error), 6000);
    T('↶ Abono deshecho. El saldo volvió a quedar como estaba.', 5000); await refrescar();
  }
  function anular(id) {
    const a = (S.d.abonos || []).find(x => x.id === id); if (!a) return;
    const D = document.createElement('div'); D.id = 'cxFrm'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-modal', 'true');
    D.innerHTML = '<div class="cx-m"><h3>Anular abono</h3><p class="cx-sb">' + e(a.acreedor) + ' · ' + e(a.factura) + ' · <b>' + pz(a.valor) + '</b> del ' + fd(a.fecha) + '</p>' +
      '<div class="cx-frm"><div class="w"><label for="cxMo">Motivo de la anulación</label><textarea id="cxMo" rows="3" placeholder="Ej.: se registró dos veces"></textarea></div></div>' +
      '<div class="cx-av">El abono no se borra: queda en el historial como anulado y el saldo de la factura vuelve a subir.</div><div class="cx-msg" id="cxMsg" role="alert"></div>' +
      '<div style="display:flex;gap:8px"><button type="button" class="cx-b1" id="cxOk" style="background:#b42318;border-color:#b42318">Anular abono</button><button type="button" class="cx-b2" id="cxNo2">Cancelar</button></div></div>';
    document.body.appendChild(D); $('cxMo').focus();
    $('cxNo2').onclick = () => D.remove();
    $('cxOk').onclick = async () => {
      const m = $('cxMo').value.trim(); if (m.length < 4) { $('cxMsg').textContent = 'Escriba el motivo.'; return; }
      $('cxOk').disabled = true;
      const r = await sb.rpc('cxp_anular', { p_lote: a.lote, p_id: a.id, p_motivo: m });
      if (r.error) { $('cxMsg').textContent = 'No se pudo anular: ' + err(r.error); $('cxOk').disabled = false; return; }
      D.remove(); T('Abono anulado. El saldo se actualizó.', 4500); await refrescar();
    };
  }
  async function verSoporte(ruta) {
    const r = await sb.storage.from('cxp_soportes').createSignedUrl(ruta, 300);
    if (r.error) return T('No se pudo abrir el comprobante: ' + err(r.error)); window.open(r.data.signedUrl, '_blank', 'noopener');
  }

  async function refrescar() {
    try { await cargar(); } catch (x) { return T('No se pudo actualizar la cartera: ' + err(x), 6000); }
    pintar(); if (S.prov && $('cxFicha')) ficha(S.prov);
    if (window.cmInvalidar) window.cmInvalidar();
  }
  function enlazar(r) {
    const nom = b => decodeURIComponent(b);
    r.querySelectorAll('[data-cxv]').forEach(b => b.onclick = () => ficha(nom(b.dataset.cxv)));
    r.querySelectorAll('[data-cxa]').forEach(b => b.onclick = () => abonar(nom(b.dataset.cxa), null));
    r.querySelectorAll('[data-cxaf]').forEach(b => b.onclick = () => abonar(S.prov, +b.dataset.cxaf));
    r.querySelectorAll('[data-cxd]').forEach(b => b.onclick = () => deshacer(b.dataset.cxd));
    r.querySelectorAll('[data-cxn]').forEach(b => b.onclick = () => anular(+b.dataset.cxn));
    r.querySelectorAll('[data-cxs]').forEach(b => b.onclick = () => verSoporte(b.dataset.cxs));
  }
  const escK = ev => { if (ev.key !== 'Escape' || $('cxFrm')) return; if ($('cxFicha')) cerrarFicha(); else cerrar(); };
  function cerrar() {
    cerrarFicha(); const D = $('cxDlg'); if (D) D.remove(); document.removeEventListener('keydown', escK);
    if (window.cmInvalidar && $('cmDlg') && window.cmAbrir) window.cmAbrir(true); /* refresca la tarjeta del Centro de mando */
  }

  window.cxpAbrir = async function (proveedor) {
    if (!esGer()) return T('La cartera de proveedores es solo para gerencia.');
    css(); let D = $('cxDlg');
    if (!D) { D = document.createElement('div'); D.id = 'cxDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Cartera por proveedor'); document.body.appendChild(D); document.addEventListener('keydown', escK); }
    D.innerHTML = '<div class="cx-w"><div class="cx-top"><div class="cx-hd"><div><span class="cx-org">AMI SALUD 360 · Gerencia · Cuentas por pagar</span><h2>💳 Cartera por proveedor</h2><span class="cx-sub" id="cxSub">Cargando…</span></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="cx-bt" id="cxAct">↻ Actualizar</button><button type="button" class="cx-bt" id="cxX">← Volver al Centro de mando</button></div></div><div class="cx-kpi" id="cxKpi"></div></div>' +
      '<div id="cxCuerpo"><div class="cx-bar"><label class="cx-bus"><span aria-hidden="true">🔎</span><input id="cxQ" type="search" placeholder="Buscar proveedor o factura…" aria-label="Buscar proveedor o factura" value="' + e(S.q) + '"></label><div class="cx-chips" id="cxChips" role="group" aria-label="Filtrar proveedores"></div></div>' +
      '<div id="cxGrid"><p class="muted">Cargando la cartera…</p></div>' +
      '<p class="cx-pie">🔴 Vencida · 🟡 vence en 7 días o menos · 🟢 al día. Ordenado por urgencia.<br>Registrar un abono aquí no hace la transferencia: solo la anota y baja el saldo. Los abonos no se borran; se deshacen (primeros 10 minutos) o se anulan con motivo.</p></div></div>';
    $('cxX').onclick = cerrar; $('cxAct').onclick = () => refrescar();
    $('cxQ').oninput = ev => { S.q = ev.target.value; pintar(); };
    try { await cargar(); } catch (x) { $('cxGrid').innerHTML = '<div class="cx-vacio">No se pudo leer la cartera: ' + e(err(x)) + '</div>'; return; }
    const sub = $('cxSub'); if (sub) sub.textContent = 'Saldos al ' + fc(S.hoy) + (S.d.actualizado ? ' · última actualización de la cartera: ' + fh(S.d.actualizado) : '');
    pintar(); if (proveedor) ficha(proveedor);
  };
})();
