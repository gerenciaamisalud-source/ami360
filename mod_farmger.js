/* AMI SALUD 360 Nube · FARMACIA DE GERENCIA (360 v360 · SQL v358 · 29 dic 2026) · solo rol GERENCIA
   Módulo «💊 Farmacia» del Centro de mando, con la misma forma de navegar que la Cartera por proveedor:
   tarjetas Dispensación (011), Depósito (009), Famisalud (010 Comercial + ventas de la tienda y de Mercado Libre)
   y Tatamá (inventario maestro tatama_*, con Comercial e Institucional por dentro).
   Cada tarjeta: existencias y valor a costo, entradas y salidas de hoy, la semana y el mes (kardex), costo, precios, margen,
   vencimientos próximos y foto. Ficha del producto con edición (precios, costo, ubicación, datos y foto).
   Las EXISTENCIAS NO se editan aquí: solo cambian por movimientos con kardex. Cada cambio queda en fg_cambios (quién, cuándo, antes y después).
   Datos: rpc fg_panel / fg_editar / fg_foto / fg_tat_precio (la base revisa que sea gerencia). Fotos: bucket público «productos».
   Entrada: window.fgAbrir() (botón «💊 Farmacia» del Centro de mando). Usa del index: sb, YO, $, esc, toast, hoyISO. */
(function () {
  if (window.fgAbrir) return;
  const e = s => esc(String(s == null ? '' : s));
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !(window.czVista && window.czVista());
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');
  const pz = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  const n0 = v => (Math.round((Number(v) || 0) * 100) / 100).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fh = t => t ? new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '';
  const C = { v: '#12936f', a: '#d39a12', r: '#cf4a43', g: '#a3aca8' };
  const S = { d: null, vista: null, linea: 'COMERCIAL', q: '', f: 'TODOS', lim: 120, ficha: null };
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00Z') - new Date(S.d.hoy + 'T12:00:00Z')) / 864e5) : null;
  const TARJ = [
    { k: '011', ic: '🩺', t: 'Dispensación', s: 'Bodega 011 · lo que se dispensa a los pacientes' },
    { k: '009', ic: '🏬', t: 'Depósito', s: 'Bodega 009 · depósito de medicamentos' },
    { k: '010', ic: '🛍️', t: 'Famisalud', s: 'Bodega 010 Comercial · tienda en línea y Mercado Libre' },
    { k: 'TAT', ic: '🏭', t: 'Tatamá', s: 'Bodega 013 · operador logístico (comercial e institucional)' }
  ];
  const CAMPOS = [['nombre', 'Nombre del producto', 'w'], ['laboratorio', 'Laboratorio'], ['ubica', 'Ubicación'], ['barras', 'Código de barras'], ['cum', 'CUM'], ['invima', 'Registro INVIMA']];
  const PRECIOS = [['costo', 'Costo (unidad)'], ['p1', 'Precio 1 (público)'], ['p2', 'Precio 2'], ['p3', 'Precio 3']];
  const TPRE = [['contado', 'Contado'], ['d30', '30 días'], ['d60', '60 días'], ['d90', '90 días'], ['d120', '120 días'], ['precio_edwin', 'Precio gerencia']];

  function css() {
    if ($('fgCss')) return; const s = document.createElement('style'); s.id = 'fgCss';
    s.textContent =
      '#fgDlg{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--bg:#f2f4f2;position:fixed;inset:0;background:rgba(8,28,23,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);z-index:96;overflow:auto;padding:14px;color:var(--ink)}' +
      '#fgDlg .fg-w{max-width:1280px;margin:0 auto;background:var(--bg);border-radius:22px;padding:0 0 28px;min-height:calc(100vh - 28px);box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden;animation:fgIn .3s ease-out both}' +
      '@keyframes fgIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '#fgDlg :focus-visible,#fgFicha :focus-visible{outline:3px solid #7fd3ba;outline-offset:2px}' +
      '.fg-top{color:#fff;padding:22px 28px;background:radial-gradient(700px 260px at 92% -40%,rgba(255,255,255,.16),transparent 65%),linear-gradient(118deg,#0a3a31 0%,#0d5a4b 48%,#0f6f5c 100%)}' +
      '.fg-hd{display:flex;align-items:center;gap:14px;justify-content:space-between;flex-wrap:wrap}' +
      '.fg-top .fg-org{display:block;font-size:12.5px;font-weight:600;letter-spacing:.4px;color:#bfe6da}.fg-top h2{margin:2px 0 3px;font-size:26px;font-weight:750;letter-spacing:-.4px}.fg-top .fg-sub{font-size:14px;color:#e2f3ee}' +
      '.fg-bt{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}.fg-bt:hover{background:rgba(255,255,255,.2)}' +
      '.fg-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:18px}' +
      '.fg-k{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 16px}.fg-k small{display:block;font-size:12.5px;color:#cfeee4;font-weight:600}.fg-k b{display:block;font-size:24px;font-weight:750;letter-spacing:-.5px;font-variant-numeric:tabular-nums;margin-top:2px}.fg-k span{font-size:12px;color:#e2f3ee}.fg-k.r b{color:#ffd0cb}.fg-k.a b{color:#ffe7a8}' +
      '#fgCuerpo{padding:20px 28px 0}' +
      '.fg-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}' +
      '.fg-p{position:relative;display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 18px 16px 22px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.05);transition:transform .18s,box-shadow .18s;overflow:hidden}' +
      '.fg-p::before{content:"";position:absolute;left:0;top:16px;bottom:16px;width:4px;border-radius:0 4px 4px 0;background:var(--s)}' +
      '.fg-p:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(22,48,42,.05),0 14px 30px rgba(22,48,42,.1)}' +
      '.fg-ph{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}.fg-pn{font-size:17px;font-weight:750;color:var(--ink);background:none;border:0;padding:0;text-align:left;font-family:inherit;cursor:pointer}.fg-pn:hover{color:#0f6f5c;text-decoration:underline}.fg-ps{font-size:12.5px;color:var(--mut)}' +
      '.fg-pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;white-space:nowrap;border-radius:999px;padding:4px 10px 4px 8px;background:#e5f3ee;color:#0b6b52}.fg-pill i{width:8px;height:8px;border-radius:50%;background:currentColor}.fg-pill.r{background:#fbe8e6;color:#b42318}.fg-pill.a{background:#fcf1d8;color:#875800}.fg-pill.g{background:#eef0ee;color:#5d6a65}' +
      '.fg-big{font-size:30px;font-weight:780;letter-spacing:-.8px;font-variant-numeric:tabular-nums;line-height:1.1}.fg-big small{display:block;font-size:12.5px;font-weight:600;color:var(--mut);letter-spacing:0}' +
      '.fg-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12.5px;color:var(--mut)}.fg-meta b{display:block;color:var(--ink);font-size:14px;font-weight:650;font-variant-numeric:tabular-nums}' +
      '.fg-mv{display:grid;grid-template-columns:auto repeat(3,1fr);gap:4px 10px;font-size:12.5px;background:#f6f8f7;border-radius:12px;padding:8px 12px;font-variant-numeric:tabular-nums}.fg-mv b{font-weight:650}.fg-mv .h{color:var(--mut);font-weight:600}.fg-mv .in{color:#0b6b52}.fg-mv .out{color:#b42318}' +
      '.fg-pa{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px}' +
      '.fg-b1,.fg-b2{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid #0f6f5c}' +
      '.fg-b1{background:#0f6f5c;color:#fff}.fg-b1:hover{background:#0b5a4a}.fg-b2{background:#fff;color:#0d5a4b;border-color:#cfe0da}.fg-b2:hover{background:#eef6f3}.fg-b1[disabled]{opacity:.55;cursor:not-allowed}' +
      '.fg-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0 12px}' +
      '.fg-bus{flex:1 1 260px;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:0 14px}.fg-bus input{border:0;outline:0;background:transparent;font:inherit;font-size:14.5px;padding:10px 0;width:100%;color:var(--ink)}' +
      '.fg-chips{display:flex;gap:6px;flex-wrap:wrap}.fg-chip{border:1px solid #d5dfdb;background:#fff;color:var(--ink);border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:650;cursor:pointer}.fg-chip.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}.fg-chip em{font-style:normal;opacity:.75;margin-left:4px}' +
      '.fg-sec{background:#fff;border:1px solid #e5e7e3;border-radius:16px;padding:14px 16px;margin-bottom:14px}.fg-sec h4{margin:0 0 10px;font-size:15px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.fg-tw{overflow-x:auto;-webkit-overflow-scrolling:touch}.fg-t{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.fg-t th{font-size:12px;font-weight:650;color:#5d6a65;background:#f6f7f6;padding:8px;text-align:left;white-space:nowrap}.fg-t td{padding:8px;border-bottom:1px solid #f0f2f0;vertical-align:middle}.fg-t tr:last-child td{border-bottom:0}.fg-t .n{text-align:right;white-space:nowrap}.fg-t tr.rv td{color:#8a9691;text-decoration:line-through}' +
      '.fg-t tr.cl{cursor:pointer}.fg-t tr.cl:hover td{background:#f4faf7}' +
      '.fg-im{width:44px;height:44px;border-radius:10px;object-fit:cover;background:#eef2f0;display:block;border:1px solid #e5e7e3}.fg-im.no{display:grid;place-items:center;font-size:18px;color:#a3aca8}' +
      '.fg-vacio{background:#fff;border:1px dashed #cfd9d5;border-radius:18px;padding:26px;text-align:center;color:var(--mut)}' +
      '.fg-pie{font-size:12.5px;color:var(--mut);margin:18px 0 0;text-align:center;line-height:1.6}' +
      '.fg-av{background:#fff7e6;border:1px solid #f2dca8;color:#6b4a00;border-radius:12px;padding:9px 12px;font-size:13px;margin:10px 0}' +
      '#fgFicha{position:fixed;inset:0;z-index:97;display:flex;justify-content:flex-end;background:rgba(8,28,23,.45)}' +
      '#fgFicha .fg-f{width:min(920px,100%);height:100%;overflow:auto;background:#f6f8f7;box-shadow:-20px 0 60px rgba(0,0,0,.25);animation:fgDer .25s ease-out both;color:#16302a}' +
      '@keyframes fgDer{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}' +
      '.fg-fh{position:sticky;top:0;z-index:2;color:#fff;padding:18px 22px;background:linear-gradient(118deg,#0a3a31,#0d5a4b 48%,#0f6f5c)}.fg-fh h3{margin:0;font-size:20px;font-weight:750;line-height:1.25}.fg-fr{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}' +
      '.fg-fk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}.fg-fk div{background:rgba(255,255,255,.1);border-radius:12px;padding:8px 12px}.fg-fk small{display:block;font-size:11.5px;color:#cfeee4;font-weight:600}.fg-fk b{font-size:17px;font-variant-numeric:tabular-nums}' +
      '.fg-fb{padding:16px 22px 26px}' +
      '.fg-foto{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}.fg-foto img{width:180px;height:180px;object-fit:contain;background:#fff;border:1px solid #e5e7e3;border-radius:14px}.fg-foto .no{width:180px;height:180px;display:grid;place-items:center;background:#eef2f0;border-radius:14px;color:#8a9691;font-size:13px;text-align:center}' +
      '.fg-frm{display:grid;grid-template-columns:1fr 1fr;gap:10px}.fg-frm .w{grid-column:1/-1}.fg-frm label{font-size:12.5px;font-weight:700;color:#5d6a65;display:block;margin-bottom:3px}.fg-frm input,.fg-frm select{width:100%;box-sizing:border-box;font:inherit;font-size:14.5px;padding:9px 11px;border:1px solid #d5dfdb;border-radius:10px;background:#fff;color:#16302a}' +
      '.fg-frm input[readonly]{background:#f3f5f4;color:#5d6a65}.fg-frm .mg{font-size:12px;color:#5d6a65;margin-top:3px}' +
      '.fg-msg{color:#b42318;min-height:18px;font-size:13px;margin:8px 0 4px}' +
      '@media(max-width:1020px){.fg-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '@media(max-width:700px){#fgDlg{padding:0}#fgDlg .fg-w{border-radius:0;min-height:100vh;box-shadow:none}.fg-top{padding:18px 16px}.fg-top h2{font-size:21px}.fg-k b{font-size:19px}.fg-kpi{gap:8px}.fg-k{padding:10px 12px}' +
      '#fgCuerpo{padding:14px 12px 0}.fg-g{grid-template-columns:1fr;gap:12px}.fg-big{font-size:25px}.fg-fh{padding:16px}.fg-fb{padding:12px 12px 22px}.fg-fk{grid-template-columns:repeat(2,1fr)}.fg-frm{grid-template-columns:1fr}.fg-foto img,.fg-foto .no{width:130px;height:130px}.fg-t .oc{display:none}}' +
      '@media(prefers-reduced-motion:reduce){#fgDlg .fg-w,#fgFicha .fg-f{animation:none}.fg-p{transition:none}.fg-p:hover{transform:none}}';
    document.head.appendChild(s);
  }

  /* ── datos ── */
  async function cargar() {
    const { data, error } = await sb.rpc('fg_panel'); if (error) throw error;
    S.d = data;
  }
  const foto = c => { const f = (S.d.fotos || {})[c]; return f ? f[0] || f[1] : ''; };
  const fotoG = c => { const f = (S.d.fotos || {})[c]; return f ? f[1] || f[0] : ''; };
  /* stock farm: [id,bodega,codigo,nombre,lote,fvence,existen,costo,p1,p2,p3,ubica,lab,barras,cum,invima] */
  const L = r => ({ id: r[0], bodega: r[1], codigo: r[2], nombre: r[3], lote: r[4], fvence: r[5], existen: +r[6] || 0, costo: +r[7] || 0, p1: r[8], p2: r[9], p3: r[10], ubica: r[11], lab: r[12], barras: r[13], cum: r[14], invima: r[15] });
  /* stock Tatamá: [id,codigo,nombre,lote,fvence,ubic,cant,linea,costo_und,lab,und_caja,cum,invima] */
  const LT = r => ({ id: r[0], codigo: r[1], nombre: r[2], lote: r[3], fvence: r[4], ubica: r[5], existen: +r[6] || 0, linea: r[7], costo: +r[8] || 0, lab: r[9], und: r[10], cum: r[11], invima: r[12] });
  function lotes(v) {
    if (v === 'TAT') { const t = S.d.tatama; return t ? (t.stock || []).map(LT).filter(x => x.linea === S.linea) : []; }
    return (S.d.stock || []).filter(r => r[1] === v).map(L);
  }
  const lotesTat = lin => { const t = S.d.tatama; return t ? (t.stock || []).map(LT).filter(x => !lin || x.linea === lin) : []; };
  function productos(Ls) {
    const M = new Map();
    Ls.forEach(x => {
      if (!M.has(x.codigo)) M.set(x.codigo, { codigo: x.codigo, nombre: x.nombre, lab: x.lab, ubica: x.ubica, lots: [], existen: 0, valor: 0, prox: null, ref: null });
      const p = M.get(x.codigo); p.lots.push(x); p.existen += x.existen; p.valor += x.existen * x.costo;
      if (x.existen > 0 && x.fvence && (!p.prox || x.fvence < p.prox)) p.prox = x.fvence;
      if (!p.ref || x.existen > p.ref.existen) p.ref = x;
    });
    return [...M.values()].map(p => { const r = p.ref; p.costo = p.existen > 0 ? p.valor / p.existen : r.costo; p.p1 = r.p1; p.p2 = r.p2; p.p3 = r.p3; p.nombre = r.nombre || p.nombre; p.ubica = r.ubica; p.lab = r.lab; return p; });
  }
  const margen = (precio, costo) => { const p = Number(precio) || 0, c = Number(costo) || 0; return p > 0 && c > 0 ? Math.round((p - c) * 1000 / p) / 10 : null; };
  const mgTxt = m => m == null ? '—' : '<span class="fg-pill ' + (m < 10 ? 'r' : m < 20 ? 'a' : '') + '" style="padding:2px 8px">' + String(m).replace('.', ',') + ' %</span>';
  function resumen(Ls) {
    const r = { valor: 0, und: 0, prods: new Set(), venc: 0, vencV: 0, v90: 0, v90V: 0, agot: 0 };
    Ls.forEach(x => { r.valor += x.existen * x.costo; r.und += x.existen; if (x.existen > 0) r.prods.add(x.codigo); const n = dias(x.fvence);
      if (x.existen > 0 && n != null && n < 0) { r.venc++; r.vencV += x.existen * x.costo; } else if (x.existen > 0 && n != null && n <= 90) { r.v90++; r.v90V += x.existen * x.costo; } });
    r.agot = productos(Ls).filter(p => p.existen <= 0).length; r.np = r.prods.size; return r;
  }
  /* kardex: { hoy:{ENTRADA:{c,v,n},SALIDA:{}}, sem, mes } */
  function kardex(v) {
    const out = { hoy: {}, sem: {}, mes: {} };
    const src = v === 'TAT' ? ((S.d.tatama || {}).kx || []).filter(x => x.l === S.linea) : (S.d.kx || []).filter(x => x.b === v);
    src.forEach(x => { out[x.p][x.t] = { c: +x.c || 0, v: +x.v || 0, n: x.n }; });
    return out;
  }
  const mvHtml = k => { const g = (p, t) => (k[p][t] || { c: 0, v: 0 });
    return '<div class="fg-mv"><span class="h"></span><span class="h">Hoy</span><span class="h">Semana</span><span class="h">Mes</span>' +
      '<span class="h">Entró</span>' + ['hoy', 'sem', 'mes'].map(p => '<b class="in" title="' + pz(g(p, 'ENTRADA').v) + ' a costo">' + n0(g(p, 'ENTRADA').c) + '</b>').join('') +
      '<span class="h">Salió</span>' + ['hoy', 'sem', 'mes'].map(p => '<b class="out" title="' + pz(g(p, 'SALIDA').v) + ' a costo">' + n0(g(p, 'SALIDA').c) + '</b>').join('') + '</div>'; };
  function ventas() { const o = { PAGINA: {}, MERCADO_LIBRE: {} }; (S.d.ventas || []).forEach(x => { (o[x.tipo] = o[x.tipo] || {})[x.p] = { n: x.n, v: +x.v || 0 }; }); return o; }
  const precioTat = (c, lin) => (((S.d.tatama || {}).precios) || []).find(p => p.codigo === c && p.linea === lin);
  const tatPend = () => !S.d.tatama;

  /* ── vista principal: 4 tarjetas ── */
  function pintarInicio() {
    S.vista = null;
    const all = (S.d.stock || []).map(L).concat(lotesTat(null)), R = resumen(all), V = ventas(), vm = (V.PAGINA.mes || { v: 0 }).v + (V.MERCADO_LIBRE.mes || { v: 0 }).v;
    $('fgTit').textContent = '💊 Farmacia'; $('fgSub').textContent = 'Dispensación, Depósito, Famisalud y Tatamá · inventario a costo, movimientos, precios y fotos';
    $('fgKpi').innerHTML = '<div class="fg-k"><small>Inventario a costo (todo)</small><b>' + pz(R.valor) + '</b><span>' + R.np + ' productos con existencia</span></div>' +
      '<div class="fg-k r"><small>Vencido en estantería</small><b>' + pz(R.vencV) + '</b><span>' + R.venc + ' lotes vencidos con existencia</span></div>' +
      '<div class="fg-k a"><small>Vence en 90 días</small><b>' + pz(R.v90V) + '</b><span>' + R.v90 + ' lotes</span></div>' +
      '<div class="fg-k"><small>Ventas en línea del mes</small><b>' + pz(vm) + '</b><span>Tienda + Mercado Libre (facturado)</span></div>';
    $('fgVolver').textContent = '← Volver al Centro de mando';
    $('fgCuerpo').innerHTML = '<div class="fg-g">' + TARJ.map(tarjeta).join('') + '</div>' +
      '<section class="fg-sec" style="margin-top:16px"><h4>📝 Últimos cambios hechos desde gerencia</h4>' + cambiosHtml(S.d.cambios || [], 12) + '</section>' +
      '<section class="fg-sec" style="margin-top:16px" id="fgPiden"><h4>🛒 Lo que piden los médicos y no tenemos (últimos 30 días)</h4><p style="margin:4px 0;color:#667">Cargando…</p></section>' +
      '<p class="fg-pie">Valor a costo = existencia × costo de cada lote. Entró / salió = unidades en el kardex (pase el dedo o el mouse para ver el valor a costo).<br>Las existencias no se editan aquí: solo cambian con movimientos (compras, ventas, dispensación, traslados, conteos).</p>';
    enlazar($('fgCuerpo')); piden();
  }
  /* v382 · indicador para compras: fórmulas externas (no lo tenemos) y cambios a una alternativa por falta de existencia (med_formula_indicador) */
  async function piden() { const z = $('fgPiden'); if (!z) return; const { data, error } = await sb.rpc('med_formula_indicador', { p_dias: 30 }).then(x => x, x => ({ error: x })); if (!z.isConnected) return; const P = z.querySelector('p');
    if (error) { P.textContent = 'No se pudo leer: ' + err(error); return; } const R = data || []; if (!R.length) { P.textContent = 'En 30 días ningún médico formuló por fuera ni cambió por falta de existencia.'; return; }
    P.outerHTML = '<div class="fg-tw"><table class="fg-t"><tr><th>Qué pidió el médico</th><th>Pasó</th><th class="n">Veces</th><th>Último</th><th>Médicos</th></tr>' + R.slice(0, 40).map(r => '<tr><td>' + e(r.pedido) + '</td><td>' + (r.tipo === 'EXTERNA' ? '🏪 Lo compró por fuera' : '🔄 Se cambió por: ' + e(r.escogido || '')) + '</td><td class="n"><b>' + r.veces + '</b></td><td>' + e(String(r.ultimo || '').split('-').reverse().join('/')) + '</td><td>' + e(r.medicos || '') + '</td></tr>').join('') + '</table></div><p style="margin:6px 0 0;font-size:12.5px;color:#667">Sirve para pedir: lo que más se repite en «Lo compró por fuera» es lo que conviene tener.</p>';
  }
  function tarjeta(t) {
    if (t.k === 'TAT' && tatPend()) return '<article class="fg-p" style="--s:' + C.g + '"><div class="fg-ph"><div><button type="button" class="fg-pn" disabled>' + t.ic + ' ' + t.t + '</button><div class="fg-ps">' + t.s + '</div></div><span class="fg-pill g"><i></i>Pendiente de crear</span></div><p class="muted" style="margin:0">La bodega de Tatamá la está montando el módulo «Compras Tatamá». Esta tarjeta se llena sola apenas exista.</p></article>';
    const Ls = t.k === 'TAT' ? lotesTat(null) : lotes(t.k), R = resumen(Ls);
    let k; if (t.k === 'TAT') { const a = (S.d.tatama.kx || []); k = { hoy: {}, sem: {}, mes: {} }; a.forEach(x => { const o = k[x.p][x.t] = k[x.p][x.t] || { c: 0, v: 0, n: 0 }; o.c += +x.c || 0; o.v += +x.v || 0; o.n += x.n; }); } else k = kardex(t.k);
    const sem = R.venc ? 'r' : R.v90 ? 'a' : 'v';
    let extra = '';
    if (t.k === '010') { const V = ventas(), g = (x, p) => (V[x][p] || { v: 0, n: 0 }); extra = '<div class="fg-meta"><span><b>' + pz(g('PAGINA', 'mes').v) + '</b>tienda (mes)</span><span><b>' + pz(g('MERCADO_LIBRE', 'mes').v) + '</b>Mercado Libre (mes)</span><span><b>' + pendientes() + '</b>pedidos sin despachar</span></div>'; }
    if (t.k === 'TAT') { const c = lotesTat('COMERCIAL'), i = lotesTat('INSTITUCIONAL'); extra = '<div class="fg-meta"><span><b>' + pz(resumen(c).valor) + '</b>Comercial</span><span><b>' + pz(resumen(i).valor) + '</b>Institucional</span><span><b>' + ((S.d.tatama.precios || []).length) + '</b>precios en lista</span></div>'; }
    return '<article class="fg-p" style="--s:' + C[sem] + '"><div class="fg-ph"><div><button type="button" class="fg-pn" data-fgv="' + t.k + '">' + t.ic + ' ' + t.t + '</button><div class="fg-ps">' + t.s + '</div></div><span class="fg-pill ' + (sem === 'v' ? '' : sem) + '"><i></i>' + (R.venc ? R.venc + ' lotes vencidos' : R.v90 ? R.v90 + ' vencen en 90 d' : 'Al día') + '</span></div>' +
      '<div class="fg-big"><small>Inventario a costo</small>' + pz(R.valor) + '</div>' +
      '<div class="fg-meta"><span><b>' + R.np + '</b>productos con existencia</span><span><b>' + n0(R.und) + '</b>unidades</span><span><b>' + R.agot + '</b>agotados</span></div>' + extra + mvHtml(k) +
      '<div class="fg-pa"><button type="button" class="fg-b1" data-fgv="' + t.k + '">Abrir ' + t.t + '</button>' + (t.k === 'TAT' ? '<button type="button" class="fg-b2" data-fgv="TAT" data-fgl="COMERCIAL">Comercial</button><button type="button" class="fg-b2" data-fgv="TAT" data-fgl="INSTITUCIONAL">Institucional</button>' : '') + '</div></article>';
  }
  const pendientes = () => (S.d.pedidos || []).filter(x => x.estado === 'processing').reduce((s, x) => s + x.n, 0);

  /* ── vista de una tarjeta ── */
  function pintarVista(v) {
    S.vista = v; const t = TARJ.find(x => x.k === v);
    const Ls = lotes(v), R = resumen(Ls), P = productos(Ls), k = kardex(v);
    $('fgTit').textContent = t.ic + ' ' + t.t + (v === 'TAT' ? ' · ' + (S.linea === 'COMERCIAL' ? 'Comercial' : 'Institucional') : '');
    $('fgSub').textContent = t.s;
    $('fgVolver').textContent = '← Farmacia';
    $('fgKpi').innerHTML = '<div class="fg-k"><small>Inventario a costo</small><b>' + pz(R.valor) + '</b><span>' + R.np + ' productos · ' + n0(R.und) + ' unidades</span></div>' +
      '<div class="fg-k r"><small>Vencido con existencia</small><b>' + pz(R.vencV) + '</b><span>' + R.venc + ' lotes</span></div>' +
      '<div class="fg-k a"><small>Vence en 90 días</small><b>' + pz(R.v90V) + '</b><span>' + R.v90 + ' lotes</span></div>' +
      '<div class="fg-k"><small>Salió este mes (a costo)</small><b>' + pz((k.mes.SALIDA || { v: 0 }).v) + '</b><span>Entró ' + pz((k.mes.ENTRADA || { v: 0 }).v) + '</span></div>';
    const cuenta = f => P.filter(p => filtro(p, f)).length;
    let h = '';
    if (v === 'TAT') h += '<div class="fg-chips" role="group" aria-label="Línea de Tatamá" style="margin-bottom:12px">' + [['COMERCIAL', '🛒 Comercial'], ['INSTITUCIONAL', '🏥 Institucional']].map(x => '<button type="button" class="fg-chip' + (S.linea === x[0] ? ' on' : '') + '" data-fgl2="' + x[0] + '">' + x[1] + '<em>' + productos(lotesTat(x[0])).length + '</em></button>').join('') + '</div>';
    h += '<section class="fg-sec"><h4>📦 Movimientos (kardex) · unidades y valor a costo</h4>' + kxTabla(k) + '</section>';
    if (v === '010') { const V = ventas(), g = (x, p) => (V[x][p] || { v: 0, n: 0 });
      h += '<section class="fg-sec"><h4>🛒 Ventas de Famisalud en línea (facturadas en el 360)</h4><div class="fg-tw"><table class="fg-t"><tr><th>Canal</th><th class="n">Hoy</th><th class="n">Semana</th><th class="n">Mes</th></tr>' +
        [['PAGINA', 'Tienda (página)'], ['MERCADO_LIBRE', 'Mercado Libre']].map(c => '<tr><td>' + c[1] + '</td>' + ['hoy', 'sem', 'mes'].map(p => '<td class="n"><b>' + pz(g(c[0], p).v) + '</b><br><small class="muted">' + (g(c[0], p).n || 0) + ' fact.</small></td>').join('') + '</tr>').join('') + '</table></div>' +
        '<p class="muted" style="margin:8px 0 0;font-size:12.5px">Pedidos sin despachar: ' + (S.d.pedidos || []).filter(x => x.estado === 'processing').map(x => (x.canal === 'ML' ? 'Mercado Libre ' : 'Página ') + x.n + ' (' + pz(x.v) + ')').join(' · ') + '</p></section>';
    }
    if (v === '011' && window.EPS) h += '<section class="fg-sec" id="fgEps"></section>'; /* v386: la 011 vende a EPS (precios por EPS, sin particular/TTP/convenio) */
    h += '<div class="fg-bar"><label class="fg-bus"><span aria-hidden="true">🔎</span><input id="fgQ" type="search" placeholder="Buscar producto, código, laboratorio, lote…" aria-label="Buscar producto" value="' + e(S.q) + '"></label><div class="fg-chips" role="group" aria-label="Filtrar productos">' +
      [['TODOS', 'Con existencia'], ['VENCE', '⏳ Por vencer'], ['AGOT', 'Agotados'], ['SINFOTO', '📷 Sin foto'], ['MARGEN', '⚠ Margen bajo']].map(x => '<button type="button" class="fg-chip' + (S.f === x[0] ? ' on' : '') + '" data-fgf="' + x[0] + '">' + x[1] + '<em>' + cuenta(x[0]) + '</em></button>').join('') + '</div></div>';
    h += '<div id="fgLista"></div>';
    h += '<section class="fg-sec" style="margin-top:14px"><h4>🕒 Últimos movimientos</h4>' + movHtml(v, null) + '</section>';
    h += '<p class="fg-pie">Toque un producto para ver su ficha: foto, lotes, precios, kardex e historial de cambios.<br>Las existencias no se editan aquí: solo cambian con movimientos.</p>';
    $('fgCuerpo').innerHTML = h;
    lista(P); if ($('fgEps')) window.EPS.tarjeta($('fgEps'));
    $('fgQ').oninput = ev => { S.q = ev.target.value; S.lim = 120; lista(P); };
    $('fgCuerpo').querySelectorAll('[data-fgf]').forEach(b => b.onclick = () => { S.f = b.dataset.fgf; S.lim = 120; pintarVista(v); });
    $('fgCuerpo').querySelectorAll('[data-fgl2]').forEach(b => b.onclick = () => { S.linea = b.dataset.fgl2; pintarVista(v); });
    enlazar($('fgCuerpo'));
  }
  function filtro(p, f) {
    if (f === 'TODOS') return p.existen > 0;
    if (f === 'AGOT') return p.existen <= 0;
    if (f === 'VENCE') return p.existen > 0 && p.prox && dias(p.prox) <= 90;
    if (f === 'SINFOTO') return p.existen > 0 && !foto(p.codigo);
    if (f === 'MARGEN') { const t = S.vista === 'TAT' ? (precioTat(p.codigo, S.linea) || {}) : null, m = t ? margen(t.contado, t.costo_caja) : margen(p.p1, p.costo); return p.existen > 0 && m != null && m < 15; }
    return true;
  }
  /* v414 · productos por presentación (caja): precios de 009/010/011 se ven y se editan por caja; farm_stock guarda por unidad */
  const PXo = c => S.vista !== 'TAT' && window.farmPresYa ? window.farmPresYa(c) : null;
  function lista(P) {
    const q = S.q.trim().toLowerCase(), tat = S.vista === 'TAT';
    const V = P.filter(p => filtro(p, S.f)).filter(p => !q || (p.nombre + ' ' + p.codigo + ' ' + (p.lab || '') + ' ' + p.lots.map(x => x.lote).join(' ')).toLowerCase().includes(q))
      .sort((a, b) => S.f === 'VENCE' ? String(a.prox).localeCompare(String(b.prox)) : b.valor - a.valor || String(a.nombre).localeCompare(String(b.nombre)));
    const box = $('fgLista'); if (!box) return;
    if (!V.length) { box.innerHTML = '<div class="fg-vacio">' + (P.length ? 'Ningún producto con ese filtro o búsqueda.' : tat ? 'Todavía no hay existencias de Tatamá en esta línea. Entran cuando se confirma una compra en «Compras Tatamá».' : 'Esta bodega no tiene productos cargados.') + '</div>'; return; }
    const fila = p => { const f = foto(p.codigo), pr = tat ? precioTat(p.codigo, S.linea) : null, n = p.prox ? dias(p.prox) : null;
      const pre = tat ? (pr ? pz(pr.contado) + '<br><small class="muted">30 d ' + pz(pr.d30) + '</small>' : '<span class="muted">Sin lista</span>') : (PXo(p.codigo) ? (() => { const F = PXo(p.codigo).ux; return pz(p.p1 && p.p1 * F) + ' <small class="muted">' + e(PXo(p.codigo).pres.toLowerCase()) + ' x' + F + '</small><br><small class="muted">' + pz(p.p2 && p.p2 * F) + ' · ' + pz(p.p3 && p.p3 * F) + ' · und. ' + pz(p.p1) + '</small>'; })() : pz(p.p1) + '<br><small class="muted">' + pz(p.p2) + ' · ' + pz(p.p3) + '</small>');
      return '<tr class="cl" data-fgp="' + e(p.codigo) + '"><td>' + (f ? '<img class="fg-im" loading="lazy" src="' + e(f) + '" alt="">' : '<span class="fg-im no" aria-label="Sin foto">📷</span>') + '</td><td><b>' + e(p.nombre) + '</b><br><small class="muted">' + e(p.codigo) + (p.lab ? ' · ' + e(p.lab) : '') + (p.ubica ? ' · 📍 ' + e(p.ubica) : '') + '</small></td>' +
        '<td class="n"><b>' + n0(p.existen) + '</b><br><small class="muted">' + p.lots.filter(x => x.existen > 0).length + ' lote(s)</small></td><td class="n">' + pz(p.costo) + '</td><td class="n">' + pre + '</td><td class="n">' + mgTxt(tat ? margen((pr || {}).contado, (pr || {}).costo_caja) : margen(p.p1, p.costo)) + '</td>' +
        '<td class="n oc">' + pz(p.valor) + '</td><td>' + (p.prox ? '<span class="fg-pill ' + (n < 0 ? 'r' : n <= 90 ? 'a' : 'g') + '" style="padding:2px 8px">' + fd(p.prox) + '</span>' : '—') + '</td></tr>'; };
    box.innerHTML = '<div class="fg-sec" style="padding:6px 8px"><div class="fg-tw"><table class="fg-t"><tr><th></th><th>Producto</th><th class="n">Existencia</th><th class="n">Costo</th><th class="n">' + (tat ? 'Contado (caja)' : S.vista === '011' ? 'P1 · P2 · P3 (no se usan: la 011 vende a EPS, ver arriba)' : 'P1 · P2 · P3') + '</th><th class="n">Margen</th><th class="n oc">Valor a costo</th><th>Vence</th></tr>' + V.slice(0, S.lim).map(fila).join('') + '</table></div>' + (tat || !window.farmPres ? '' : ((f0 => f0.length ? (window.farmPres(f0).then(o => { if (Object.keys(o).length && $('fgLista') === box) lista(P); }), '') : '')(V.slice(0, S.lim).map(p => p.codigo).filter(c => !window.farmPresSabe(c))))) +
      (V.length > S.lim ? '<p style="text-align:center;margin:10px 0"><button type="button" class="fg-b2" id="fgMas">Ver más (' + (V.length - S.lim) + ' restantes)</button></p>' : '') + '<p class="muted" style="font-size:12px;margin:6px 8px">' + V.length + ' productos · margen = ' + (tat ? '(precio contado por caja − costo por caja) ÷ precio' : '(precio 1 − costo) ÷ precio') + '.</p></div>';
    box.querySelectorAll('[data-fgp]').forEach(r => r.onclick = () => ficha(r.dataset.fgp));
    if ($('fgMas')) $('fgMas').onclick = () => { S.lim += 200; lista(P); };
  }
  function kxTabla(k) {
    const g = (p, t) => (k[p][t] || { c: 0, v: 0, n: 0 });
    return '<div class="fg-tw"><table class="fg-t"><tr><th></th><th class="n">Hoy</th><th class="n">Semana (desde el lunes)</th><th class="n">Mes</th></tr>' +
      [['ENTRADA', '⬇️ Entró', '#0b6b52'], ['SALIDA', '⬆️ Salió', '#b42318']].map(t => '<tr><td><b style="color:' + t[2] + '">' + t[1] + '</b></td>' + ['hoy', 'sem', 'mes'].map(p => '<td class="n"><b>' + n0(g(p, t[0]).c) + ' und</b><br><small class="muted">' + pz(g(p, t[0]).v) + ' · ' + (g(p, t[0]).n || 0) + ' mov.</small></td>').join('') + '</tr>').join('') + '</table></div>';
  }
  /* mov farm: [en,bodega,codigo,nombre,lote,tipo,motivo,cantidad,antes,despues,por,origen,ref,revertido,detalle] · Tatamá: [en,ubic,codigo,nombre,lote,tipo,ubic_a,cantidad,antes,despues,por,origen,ref,linea,detalle] */
  function movHtml(v, cod) {
    let M;
    if (v === 'TAT') M = ((S.d.tatama || {}).mov || []).filter(m => m[13] === S.linea && (!cod || m[2] === cod)).map(m => ({ en: m[0], cod: m[2], nom: m[3], lote: m[4], tipo: m[5], mot: m[5] === 'UBICACION' ? (m[1] + ' → ' + m[6]) : (m[11] || ''), cant: m[7], antes: m[8], desp: m[9], por: m[10], ref: m[12], rv: false }));
    else M = (S.d.mov || []).filter(m => m[1] === v && (!cod || m[2] === cod)).map(m => ({ en: m[0], cod: m[2], nom: m[3], lote: m[4], tipo: m[5], mot: [m[6], m[11]].filter(Boolean).join(' · '), cant: m[7], antes: m[8], desp: m[9], por: m[10], ref: m[12], rv: m[13] }));
    M = M.slice(0, cod ? 40 : 30);
    if (!M.length) return '<p class="muted" style="margin:0">Sin movimientos en los últimos 60 días.</p>';
    return '<div class="fg-tw"><table class="fg-t"><tr><th>Cuándo</th>' + (cod ? '' : '<th>Producto</th>') + '<th>Lote</th><th>Tipo</th><th class="n">Cant.</th><th class="n oc">Antes → después</th><th class="oc">Motivo / ref.</th><th class="oc">Quién</th></tr>' +
      M.map(m => '<tr class="' + (m.rv ? 'rv' : '') + '"><td>' + e(fh(m.en)) + '</td>' + (cod ? '' : '<td>' + e(m.nom || m.cod) + '</td>') + '<td>' + e(m.lote || '—') + '</td><td><span class="fg-pill ' + (m.tipo === 'SALIDA' ? 'r' : m.tipo === 'ENTRADA' ? '' : 'g') + '" style="padding:2px 8px">' + e(m.tipo === 'UBICACION' ? 'Ubicación' : m.tipo === 'ENTRADA' ? 'Entrada' : m.tipo === 'SALIDA' ? 'Salida' : m.tipo) + '</span></td><td class="n"><b>' + n0(m.cant) + '</b></td><td class="n oc">' + (m.antes == null ? '' : n0(m.antes) + ' → ' + n0(m.desp)) + '</td><td class="oc"><small>' + e(m.mot) + (m.ref ? ' · ' + e(m.ref) : '') + '</small></td><td class="oc"><small>' + e(m.por || '') + '</small></td></tr>').join('') + '</table></div>';
  }
  const CAMPO_TXT = { nombre: 'Nombre', laboratorio: 'Laboratorio', ubica: 'Ubicación', barras: 'Código de barras', cum: 'CUM', invima: 'INVIMA', costo: 'Costo', p1: 'Precio 1', p2: 'Precio 2', p3: 'Precio 3', foto: 'Foto', contado: 'Tatamá contado', d30: 'Tatamá 30 d', d60: 'Tatamá 60 d', d90: 'Tatamá 90 d', d120: 'Tatamá 120 d', precio_edwin: 'Tatamá precio gerencia', nota: 'Nota' };
  const ALC = { LOTE: 'solo ese lote', BODEGA: 'todos los lotes de la bodega', TODAS: 'todas las bodegas', COMERCIAL: 'Tatamá comercial', INSTITUCIONAL: 'Tatamá institucional' };
  function cambiosHtml(Lc, max) {
    Lc = Lc.slice(0, max || 40);
    if (!Lc.length) return '<p class="muted" style="margin:0">Todavía no hay cambios registrados desde este módulo.</p>';
    const val = (c, v) => v == null || v === '' ? '<span class="muted">vacío</span>' : c.campo === 'foto' ? '<a href="' + e(v) + '" target="_blank" rel="noopener">ver</a>' : /^(costo|p\d|contado|d\d+|precio_edwin)$/.test(c.campo) && /^\d/.test(v) ? pz(v) : e(v);
    return '<div class="fg-tw"><table class="fg-t"><tr><th>Cuándo</th><th>Quién</th><th>Producto</th><th>Dato</th><th>Antes</th><th>Después</th><th class="oc">Alcance</th></tr>' +
      Lc.map(c => '<tr><td>' + e(fh(c.en)) + '</td><td><small>' + e(c.por || '') + '</small></td><td><small>' + e(c.codigo || '') + (c.bodega ? ' · ' + e(c.bodega) : '') + (c.lote ? ' · lote ' + e(c.lote) : '') + '</small></td><td>' + e(CAMPO_TXT[c.campo] || c.campo) + '</td><td>' + val(c, c.antes) + '</td><td><b>' + val(c, c.despues) + '</b></td><td class="oc"><small>' + e(ALC[c.alcance] || c.alcance || '') + '</small></td></tr>').join('') + '</table></div>';
  }

  /* ── ficha del producto ── */
  async function cambiosDe(cod) {
    const { data, error } = await sb.from('fg_cambios').select('*').eq('codigo', cod).order('en', { ascending: false }).limit(60);
    return error ? [] : (data || []);
  }
  async function ficha(cod, loteId) {
    const v = S.vista, tat = v === 'TAT', P = productos(lotes(v)), p = P.find(x => x.codigo === cod); if (!p) { cerrarFicha(); return; }
    S.ficha = cod; const PX = tat || !window.farmPres ? null : ((await window.farmPres([cod]))[cod] || null); if (S.ficha !== cod) return; /* v414 */
    let F = $('fgFicha');
    if (!F) { F = document.createElement('div'); F.id = 'fgFicha'; F.setAttribute('role', 'dialog'); F.setAttribute('aria-modal', 'true'); F.onclick = ev => { if (ev.target === F) cerrarFicha(); }; document.body.appendChild(F); }
    F.setAttribute('aria-label', 'Ficha de ' + p.nombre);
    const lots = p.lots.slice().sort((a, b) => (b.existen > 0) - (a.existen > 0) || String(a.fvence || '9999').localeCompare(String(b.fvence || '9999')));
    const sel = lots.find(x => String(x.id) === String(loteId)) || p.ref, f = fotoG(cod), pr = tat ? precioTat(cod, S.linea) : null;
    const mgF = tat ? margen((pr || {}).contado, (pr || {}).costo_caja) : margen(p.p1, p.costo);
    const otras = tat ? [] : (S.d.stock || []).map(L).filter(x => x.codigo === cod && x.bodega !== v);
    const ob = {}; otras.forEach(x => { ob[x.bodega] = (ob[x.bodega] || 0) + x.existen; });
    F.innerHTML = '<div class="fg-f"><div class="fg-fh"><div class="fg-fr"><div><small style="color:#bfe6da;font-weight:600">Ficha del producto · ' + e(TARJ.find(x => x.k === v).t) + (tat ? ' ' + (S.linea === 'COMERCIAL' ? 'comercial' : 'institucional') : ' (bodega ' + e(v) + ')') + '</small><h3>' + e(p.nombre) + '</h3><small style="color:#e2f3ee">' + e(cod) + (p.lab ? ' · ' + e(p.lab) : '') + '</small></div><button type="button" class="fg-bt" id="fgFX" aria-label="Cerrar la ficha">✖</button></div>' +
      '<div class="fg-fk"><div><small>Existencia</small><b>' + n0(p.existen) + '</b></div><div><small>Valor a costo</small><b>' + pz(p.valor) + '</b></div><div><small>Costo ' + (tat ? 'por unidad' : 'promedio') + '</small><b>' + pz(p.costo) + '</b></div><div><small>Margen ' + (tat ? 'contado' : 'P1') + '</small><b>' + (mgF == null ? '—' : String(mgF).replace('.', ',') + ' %') + '</b></div></div></div>' +
      '<div class="fg-fb">' +
      '<section class="fg-sec"><h4>📷 Foto</h4><div class="fg-foto">' + (f ? '<a href="' + e(f) + '" target="_blank" rel="noopener"><img src="' + e(f) + '" alt="Foto de ' + e(p.nombre) + '"></a>' : '<div class="no">Sin foto</div>') +
      '<div style="flex:1;min-width:200px"><p class="muted" style="margin:0 0 8px;font-size:13px">' + (f ? 'Origen: ' + e(((S.d.fotos[cod] || [])[2]) || '') + '. ' : '') + 'La foto es la misma en todas las bodegas, la página y el 360.</p><label class="fg-b2" style="cursor:pointer">📤 ' + (f ? 'Cambiar foto' : 'Subir foto') + '<input type="file" id="fgFoto" accept="image/*" style="display:none"></label><div class="fg-msg" id="fgFMsg" role="alert"></div></div></div></section>' +
      '<section class="fg-sec"><h4>🧪 Lotes y existencias <span class="fg-pill g">solo lectura</span></h4><div class="fg-tw"><table class="fg-t"><tr><th>Lote</th><th>Vence</th><th class="n">Existencia</th><th class="n">Costo</th>' + (tat ? '<th>Ubicación</th>' : '<th class="n">P1</th><th>Ubicación</th><th></th>') + '</tr>' +
      lots.map(x => { const n = dias(x.fvence); return '<tr' + (String(x.id) === String(sel.id) && !tat ? ' style="background:#eef6f3"' : '') + '><td><b>' + e(x.lote || '—') + '</b></td><td>' + (x.fvence ? '<span class="fg-pill ' + (n < 0 ? 'r' : n <= 90 ? 'a' : 'g') + '" style="padding:2px 8px">' + fd(x.fvence) + '</span>' : '—') + '</td><td class="n"><b>' + n0(x.existen) + '</b></td><td class="n">' + pz(x.costo) + '</td>' + (tat ? '<td>' + e(x.ubica || '') + '</td>' : '<td class="n">' + (PX ? pz(x.p1 && x.p1 * PX.ux) + '<br><small class="muted">und. ' + pz(x.p1) + '</small>' : pz(x.p1)) + '</td><td>' + e(x.ubica || '—') + '</td><td>' + (String(x.id) === String(sel.id) ? '<small class="muted">editando</small>' : '<button type="button" class="fg-b2" style="padding:4px 10px" data-fgsel="' + x.id + '">Editar este lote</button>') + '</td>') + '</tr>'; }).join('') + '</table></div>' +
      (Object.keys(ob).length ? '<p class="muted" style="font-size:12.5px;margin:8px 0 0">En otras bodegas: ' + Object.keys(ob).sort().map(b => b + ': ' + n0(ob[b])).join(' · ') + '</p>' : '') +
      '<div class="fg-av">Las existencias no se cambian a mano. Suben o bajan solo con movimientos: compras, ventas, dispensación, traslados y conteos, y cada uno queda en el kardex.</div></section>' +
      (tat ? tatFrm(cod, pr) : farmFrm(sel, PX)) +
      '<section class="fg-sec"><h4>📦 Kardex del producto</h4>' + movHtml(v, cod) + '</section>' +
      '<section class="fg-sec"><h4>📝 Historial de cambios</h4><div id="fgHist"><p class="muted">Cargando…</p></div></section></div></div>';
    $('fgFX').onclick = cerrarFicha;
    F.querySelectorAll('[data-fgsel]').forEach(b => b.onclick = () => ficha(cod, b.dataset.fgsel));
    $('fgFoto').onchange = () => subirFoto(cod);
    if (tat) enlazarTat(cod); else enlazarFarm(sel, PX);
    cambiosDe(cod).then(Lc => { const h = $('fgHist'); if (h && S.ficha === cod) h.innerHTML = cambiosHtml(Lc, 60); });
  }
  const fPx = (k, PX) => PX && /^p\d$/.test(k) ? PX.ux : 1; /* v414: p1/p2/p3 por caja si el producto va por presentación (el costo sigue por unidad) */
  function farmFrm(x, PX) {
    return '<section class="fg-sec"><h4>✏️ Editar producto <span class="fg-pill g">lote ' + e(x.lote || '—') + ' · bodega ' + e(x.bodega) + '</span></h4>' + (PX ? '<p class="muted" style="font-size:12.5px;margin:0 0 6px">💊 Este producto se maneja por <b>' + e(PX.pres.toLowerCase()) + ' x' + PX.ux + '</b>: los precios 1, 2 y 3 se escriben por ' + e(PX.pres.toLowerCase()) + ' y se guardan por unidad (÷ ' + PX.ux + ').</p>' : '') +
      '<div class="fg-frm">' + PRECIOS.map(c => '<div><label for="fgE_' + c[0] + '">' + c[1] + (fPx(c[0], PX) > 1 ? ' · por ' + e(PX.pres.toLowerCase()) : '') + '</label><input id="fgE_' + c[0] + '" data-fge="' + c[0] + '" inputmode="numeric" value="' + (x[c[0]] == null || x[c[0]] === '' ? '' : Math.round(Number(x[c[0]]) * fPx(c[0], PX))) + '"><div class="mg" id="fgM_' + c[0] + '"></div>' + (fPx(c[0], PX) > 1 && x[c[0]] ? '<small class="muted">und. ' + pz(x[c[0]]) + '</small>' : '') + '</div>').join('') +
      CAMPOS.map(c => '<div class="' + (c[2] || '') + '"><label for="fgE_' + c[0] + '">' + c[1] + '</label><input id="fgE_' + c[0] + '" data-fge="' + c[0] + '" value="' + e(x[c[0] === 'laboratorio' ? 'lab' : c[0]] || '') + '"></div>').join('') +
      '<div><label>Existencia</label><input readonly value="' + n0(x.existen) + ' (solo cambia por movimientos)"></div>' +
      '<div><label for="fgAlc">¿A qué se aplica el cambio?</label><select id="fgAlc"><option value="BODEGA">Todos los lotes de este producto en la bodega ' + e(x.bodega) + '</option><option value="LOTE">Solo este lote (' + e(x.lote || '—') + ')</option><option value="TODAS">Este producto en todas las bodegas</option></select></div></div>' +
      '<div class="fg-msg" id="fgEMsg" role="alert"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="fg-b1" id="fgEOk">Guardar cambios</button><span class="muted" style="font-size:12.5px;align-self:center">Queda registrado quién lo cambió, cuándo y el valor anterior.</span></div></section>';
  }
  function enlazarFarm(x, PX) {
    const mg = () => { const c = Number(String($('fgE_costo').value).replace(/\D/g, '')) || 0; ['p1', 'p2', 'p3'].forEach(k => { const m = margen((Number(String($('fgE_' + k).value).replace(/\D/g, '')) || 0) / fPx(k, PX), c); $('fgM_' + k).textContent = m == null ? '' : 'Margen ' + String(m).replace('.', ',') + ' %'; }); };
    ['costo', 'p1', 'p2', 'p3'].forEach(k => $('fgE_' + k).addEventListener('input', mg)); mg();
    $('fgEOk').onclick = async () => {
      const campos = {}, msg = $('fgEMsg');
      document.querySelectorAll('#fgFicha [data-fge]').forEach(i => {
        const k = i.dataset.fge, nv = i.value.trim(), num = ['costo', 'p1', 'p2', 'p3'].includes(k);
        const fx = fPx(k, PX), val = num ? String(nv).replace(/[^\d]/g, '') : nv, ant = num ? (x[k] == null || x[k] === '' ? '' : String(Math.round(Number(x[k]) * fx))) : String(x[k === 'laboratorio' ? 'lab' : k] || '');
        if (val !== ant) campos[k] = fx > 1 && val ? String(Math.round(Number(val) / fx * 100) / 100) : val;
      });
      if (!Object.keys(campos).length) { msg.textContent = 'No cambió nada.'; return; }
      if ('nombre' in campos && !campos.nombre) { msg.textContent = 'El nombre no puede quedar vacío.'; return; }
      const alc = $('fgAlc').value;
      const res = Object.keys(campos).map(k => (CAMPO_TXT[k] || k) + ': ' + (/^(costo|p\d)$/.test(k) && campos[k] ? (fPx(k, PX) > 1 ? pz(Number(campos[k]) * fPx(k, PX)) + ' por ' + PX.pres.toLowerCase() + ' (und. ' + pz(campos[k]) + ')' : pz(campos[k])) : (campos[k] || 'vacío'))).join(', ');
      if (!confirm('¿Guardar estos cambios?\n\n' + res + '\n\nSe aplica a: ' + ALC[alc] + '.')) return;
      $('fgEOk').disabled = true; $('fgEOk').textContent = 'Guardando…';
      const r = await sb.rpc('fg_editar', { p_id: x.id, p_campos: campos, p_alcance: alc });
      if (r.error) { msg.textContent = 'No se pudo guardar: ' + err(r.error); $('fgEOk').disabled = false; $('fgEOk').textContent = 'Guardar cambios'; return; }
      T('✔ Cambios guardados (' + r.data + (r.data === 1 ? ' dato' : ' datos') + ')', 4000);
      await refrescar(x.id);
    };
  }
  function tatFrm(cod, pr) {
    if (!pr) return '<section class="fg-sec"><h4>💲 Lista de precios Tatamá (' + (S.linea === 'COMERCIAL' ? 'comercial' : 'institucional') + ')</h4><p class="muted" style="margin:0">Este producto todavía no tiene precios sugeridos en esta línea. Se crean al confirmar la compra en «Compras Tatamá».</p></section>';
    const port = (S.d.portafolio || {})[cod];
    return '<section class="fg-sec"><h4>💲 Lista de precios Tatamá (' + (S.linea === 'COMERCIAL' ? 'comercial' : 'institucional') + ') <span class="fg-pill ' + (pr.estado === 'APROBADO' ? '' : 'a') + '">' + e(pr.estado || '') + '</span></h4>' +
      '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Precios por caja. Costo por caja ' + pz(pr.costo_caja) + ' · ' + n0(pr.und_caja || 1) + ' und por caja' + (pr.regulado ? ' · precio regulado ' + pz(pr.regulado) : '') + (pr.aprobado_por ? ' · aprobó ' + e(pr.aprobado_por) + ' el ' + e(fh(pr.aprobado_en)) : '') + '</p>' +
      '<div class="fg-frm">' + TPRE.map(c => '<div><label for="fgT_' + c[0] + '">' + c[1] + '</label><input id="fgT_' + c[0] + '" data-fgt="' + c[0] + '" inputmode="numeric" value="' + (pr[c[0]] == null ? '' : Math.round(Number(pr[c[0]]))) + '"></div>').join('') +
      '<div class="w"><label for="fgT_nota">Nota</label><input id="fgT_nota" data-fgt="nota" value="' + e(pr.nota || '') + '"></div></div>' +
      (port ? '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Portal Distribuciones Tatamá (droguerías): contado ' + pz(port.contado) + ' · 30 d ' + pz(port.d30) + ' · 60 d ' + pz(port.d60) + (port.activo ? '' : ' · inactivo') + '. Ese precio se maneja en el portal.</p>' : '') +
      '<div class="fg-msg" id="fgEMsg" role="alert"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="fg-b1" id="fgTOk">Guardar precios</button><span class="muted" style="font-size:12.5px;align-self:center">Para aprobar la lista use «Compras Tatamá». Aquí queda registrado cada cambio.</span></div></section>';
  }
  function enlazarTat(cod) {
    const b = $('fgTOk'); if (!b) return; const pr = precioTat(cod, S.linea);
    b.onclick = async () => {
      const campos = {}, msg = $('fgEMsg');
      document.querySelectorAll('#fgFicha [data-fgt]').forEach(i => { const k = i.dataset.fgt, nota = k === 'nota', val = nota ? i.value.trim() : i.value.replace(/[^\d]/g, ''), ant = nota ? String(pr.nota || '') : (pr[k] == null ? '' : String(Math.round(Number(pr[k])))); if (val !== ant) campos[k] = val; });
      if (!Object.keys(campos).length) { msg.textContent = 'No cambió nada.'; return; }
      if (!confirm('¿Guardar estos precios de Tatamá?\n\n' + Object.keys(campos).map(k => (CAMPO_TXT[k] || k) + ': ' + (k !== 'nota' && campos[k] ? pz(campos[k]) : (campos[k] || 'vacío'))).join(', '))) return;
      b.disabled = true; b.textContent = 'Guardando…';
      const r = await sb.rpc('fg_tat_precio', { p_codigo: cod, p_linea: S.linea, p_campos: campos });
      if (r.error) { msg.textContent = 'No se pudo guardar: ' + err(r.error); b.disabled = false; b.textContent = 'Guardar precios'; return; }
      T('✔ Precios de Tatamá guardados', 4000); await refrescar();
    };
  }
  const achica = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const k = Math.min(1, 1000 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(i.src); c.toBlob(b => b ? ok(b) : no(new Error('No se pudo leer la imagen')), 'image/jpeg', .88); }; i.onerror = () => no(new Error('El archivo no es una imagen')); i.src = URL.createObjectURL(f); });
  async function subirFoto(cod) {
    const a = $('fgFoto').files[0], msg = $('fgFMsg'); if (!a) return;
    msg.style.color = '#5d6a65'; msg.textContent = 'Subiendo la foto…';
    try {
      const b = await achica(a), ruta = String(cod).replace(/[^A-Za-z0-9]/g, '') + '_' + Date.now() + '.jpg';
      const u = await sb.storage.from('productos').upload(ruta, b, { contentType: 'image/jpeg' }); if (u.error) throw u.error;
      const r = await sb.rpc('fg_foto', { p_codigo: cod, p_ruta: ruta }); if (r.error) throw r.error;
      S.d.fotos[cod] = [r.data, r.data, 'SUBIDA', 'OK']; T('📷 Foto guardada', 3500); ficha(cod);
      if (S.vista) { const P = productos(lotes(S.vista)); lista(P); }
    } catch (x) { msg.style.color = '#b42318'; msg.textContent = 'No se pudo subir: ' + err(x); }
  }
  function cerrarFicha() { const F = $('fgFicha'); if (F) F.remove(); S.ficha = null; }

  async function refrescar(loteId) {
    try { await cargar(); } catch (x) { return T('No se pudo actualizar: ' + err(x), 6000); }
    const fc = S.ficha;
    if (S.vista) pintarVista(S.vista); else pintarInicio();
    if (fc && $('fgFicha')) ficha(fc, loteId);
  }
  function enlazar(r) {
    r.querySelectorAll('[data-fgv]').forEach(b => b.onclick = () => { if (b.dataset.fgl) S.linea = b.dataset.fgl; S.q = ''; S.f = 'TODOS'; S.lim = 120; pintarVista(b.dataset.fgv); const D = $('fgDlg'); if (D) D.scrollTop = 0; });
  }
  const escK = ev => { if (ev.key !== 'Escape') return; if ($('fgFicha')) cerrarFicha(); else if (S.vista) pintarInicio(); else cerrar(); };
  function cerrar() { cerrarFicha(); const D = $('fgDlg'); if (D) D.remove(); document.removeEventListener('keydown', escK); }

  window.fgAbrir = async function (vista) {
    if (!esGer()) return T('El módulo de farmacia de gerencia es solo para gerencia.');
    css(); let D = $('fgDlg');
    if (!D) { D = document.createElement('div'); D.id = 'fgDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Farmacia de gerencia'); document.body.appendChild(D); document.addEventListener('keydown', escK); }
    D.innerHTML = '<div class="fg-w"><div class="fg-top"><div class="fg-hd"><div><span class="fg-org">AMI SALUD 360 · Gerencia · Farmacia</span><h2 id="fgTit">💊 Farmacia</h2><span class="fg-sub" id="fgSub">Cargando…</span></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="fg-bt" id="fgAct">↻ Actualizar</button><button type="button" class="fg-bt" id="fgVolver">← Volver al Centro de mando</button></div></div><div class="fg-kpi" id="fgKpi"></div></div>' +
      '<div id="fgCuerpo"><p class="muted">Cargando el inventario de las bodegas…</p></div></div>';
    $('fgVolver').onclick = () => { if (S.vista) { pintarInicio(); D.scrollTop = 0; } else cerrar(); };
    $('fgAct').onclick = () => refrescar();
    try { await cargar(); } catch (x) { $('fgCuerpo').innerHTML = '<div class="aviso mal">No se pudieron leer los datos: ' + e(err(x)) + '</div>'; return; }
    if (vista) pintarVista(vista); else pintarInicio();
  };
})();
