/* AMI SALUD 360 Nube · CENTRO DE MANDO DE GERENCIA (v330 · 28 dic 2026; v334 rediseño visual ejecutivo; v335 cuadro de satisfacción del usuario; v344 cuadro de reportes obligatorios) · solo rol GERENCIA
   Una sola pantalla para manejar la clínica: 6 botones de semáforo (pacientes, caja, cartera, calidad, farmacia, ventas en línea y TTP),
   calendario de obligaciones (ger_obligaciones), pendientes de gerencia (ger_pendientes), tareas del personal, firmas de actas
   y el manual de gerencia (rutina diaria, semanal y mensual).
   Datos: rpc ger_mando (la base revisa que sea gerencia) y tablas ger_obligaciones / ger_pendientes (RLS: solo gerencia).
   Entradas: window.cmAbrir() · primer cuadro en «Inicio» de gerencia · botón arriba del menú lateral.
   Usa del index: sb, YO, $, esc, pesos, toast, hoyISO, irA. No usa nada de Manager Clinic. */
(function () {
  if (window.cmAbrir) return;
  const e = s => esc(String(s == null ? '' : s));
  const enVista = () => !!(window.czVista && window.czVista());
  const esGer = () => !!(typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') && !enVista();
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const fd = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—';
  const fl = f => f ? new Date(String(f).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00Z') - new Date(hoyISO() + 'T12:00:00Z')) / 864e5) : null;
  const horaBog = () => new Date(Date.now() - 5 * 3600e3).getUTCHours();
  const ymd = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  const sumar = (f, frec) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00Z'); if (frec === 'diaria') d.setUTCDate(d.getUTCDate() + 1); else if (frec === 'mensual') d.setUTCMonth(d.getUTCMonth() + 1); else if (frec === 'trimestral') d.setUTCMonth(d.getUTCMonth() + 3); else if (frec === 'anual') d.setUTCFullYear(d.getUTCFullYear() + 1); return ymd(d); };
  const COL = { v: '#12936f', a: '#d39a12', r: '#cf4a43', g: '#a3aca8' };
  const SEMT = { v: 'Bien', a: 'Revisar', r: 'Actuar hoy', g: 'Sin datos' };
  /* v334 · encabezado de sección: icono en recuadro + título (+ contador) y, a la derecha, los mismos botones de siempre */
  const hd = (ic, tit, n) => '<span class="cm-h"><i class="cm-hi" aria-hidden="true">' + ic + '</i><span>' + tit + '</span>' + (n != null ? '<em class="cm-n">' + n + '</em>' : '') + '</span>';
  const tw = h => '<div class="cm-tw">' + h + '</div>';
  const FRECS = ['mensual', 'trimestral', 'anual', 'única', 'diaria'];
  const S = { d: null, t: 0, abierto: null, obl: [], pen: [], fPen: 'ABIERTOS', fResp: '' };
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');

  function css() {
    if ($('cmCss')) return; const s = document.createElement('style'); s.id = 'cmCss';
    s.textContent =
      /* v334 · rediseño visual ejecutivo: tokens propios del Centro de mando (no tocan el resto del 360) */
      '#cmDlg{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--bg:#f2f4f2;--acc:#0f6f5c;--acc2:#13a37f;--tv:#0b6b52;--ta:#875800;--tr:#b42318;--bv:#e5f3ee;--ba:#fcf1d8;--br:#fbe8e6;' +
      'position:fixed;inset:0;background:rgba(8,28,23,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);z-index:95;overflow:auto;padding:14px;color:var(--ink)}' +
      '#cmDlg .cm-w{max-width:1280px;margin:0 auto;background:var(--bg);border-radius:22px;padding:0 0 28px;min-height:calc(100vh - 28px);box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden;animation:cmIn .35s ease-out both}' +
      '@keyframes cmIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
      '#cmDlg :focus-visible{outline:3px solid #7fd3ba;outline-offset:2px}' +
      /* encabezado tipo panel ejecutivo */
      '.cm-top{position:relative;color:#fff;padding:22px 28px 20px;background:radial-gradient(700px 260px at 92% -40%,rgba(255,255,255,.16),transparent 65%),linear-gradient(118deg,#0a3a31 0%,#0d5a4b 48%,#0f6f5c 100%)}' +
      '.cm-top::after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.25),transparent)}' +
      '.cm-hd{display:flex;align-items:center;gap:18px;justify-content:space-between;flex-wrap:wrap}' +
      '.cm-id{display:flex;align-items:center;gap:16px;min-width:0}' +
      '.cm-logo{flex:0 0 auto;width:62px;height:62px;border-radius:16px;background:#fff;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.18)}.cm-logo img{width:50px;height:auto;display:block}' +
      '.cm-top .cm-org{display:block;font-size:12.5px;font-weight:600;letter-spacing:.4px;color:#bfe6da}' +
      '.cm-top h2{margin:2px 0 3px;font-size:26px;line-height:1.15;font-weight:750;letter-spacing:-.4px}' +
      '.cm-top .cm-sal{display:block;font-size:14px;color:#e2f3ee}' +
      '.cm-acc{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '.cm-top .cm-bt{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-size:14px;font-weight:650;cursor:pointer;text-decoration:none;transition:background .15s,border-color .15s}' +
      '.cm-top .cm-bt:hover{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.6)}' +
      '.cm-top .cm-bt.pri{background:#fff;color:#0d5a4b;border-color:#fff}.cm-top .cm-bt.pri:hover{background:#e9f6f2}' +
      /* pulso: reparto de los 6 semáforos */
      '.cm-pulso{margin-top:18px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}' +
      '.cm-barra{flex:1 1 260px;display:flex;gap:4px;height:8px;min-width:200px}.cm-barra i{display:block;border-radius:99px;transition:flex-grow .6s ease}' +
      '.cm-ley{display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;color:#e2f3ee}.cm-ley span{display:inline-flex;align-items:center;gap:7px}.cm-ley b{color:#fff;font-size:15px}.cm-ley i{width:9px;height:9px;border-radius:50%;display:inline-block}' +
      '#cmCuerpo{padding:22px 28px 0}' +
      /* tarjetas KPI (los 6 semáforos) */
      '.cm-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:18px}' +
      '.cm-b{position:relative;display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 20px 16px 22px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.05);cursor:pointer;text-align:left;font:inherit;color:inherit;overflow:hidden;transition:transform .18s ease,box-shadow .18s ease,border-color .18s}' +
      '.cm-b::before{content:"";position:absolute;left:0;top:16px;bottom:16px;width:4px;border-radius:0 4px 4px 0;background:var(--s)}' +
      '.cm-b:hover{transform:translateY(-3px);box-shadow:0 2px 4px rgba(22,48,42,.05),0 14px 30px rgba(22,48,42,.1);border-color:#d3dbd7}' +
      '.cm-b.on{border-color:var(--acc);box-shadow:0 0 0 3px rgba(15,111,92,.16),0 14px 30px rgba(22,48,42,.1)}' +
      '.cm-bh{display:flex;align-items:center;gap:10px;margin-bottom:12px}' +
      '.cm-ic{flex:0 0 36px;width:36px;height:36px;border-radius:11px;background:#eef3f1;display:grid;place-items:center;font-size:18px}' +
      '.cm-bn{flex:1;font-size:14.5px;font-weight:650;color:var(--ink);line-height:1.25}' +
      '.cm-b .sem,.cm-sm{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;white-space:nowrap;border-radius:999px;padding:4px 10px 4px 8px;background:#eef1ef;color:#55615c}' +
      '.cm-b .sem i,.cm-sm i{width:8px;height:8px;border-radius:50%;background:var(--s)}' +
      '.s-v .sem{background:var(--bv);color:var(--tv)}.s-a .sem{background:var(--ba);color:var(--ta)}.s-r .sem{background:var(--br);color:var(--tr)}' +
      '.cm-b .big{display:flex;align-items:baseline;gap:8px;font-size:34px;line-height:1.05;font-weight:750;letter-spacing:-.8px;color:var(--ink);font-variant-numeric:tabular-nums}' +
      '.cm-b .big small{font-size:15px;font-weight:600;letter-spacing:0;color:var(--mut)}' +
      '.cm-b .det{font-size:13px;color:var(--mut);margin-top:12px;padding-top:12px;border-top:1px solid #eef0ee;line-height:1.6}.cm-b .det b{color:var(--ink)}' +
      '.cm-b .cm-ver{margin-top:auto;padding-top:10px;font-size:12.5px;font-weight:700;color:var(--acc)}' +
      /* secciones */
      '.cm-sec{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}.cm-sec .cm-full{grid-column:1/-1}' +
      '.cm-c{background:#fff;border:1px solid var(--line,#e5e7e3);border-radius:18px;padding:18px 20px;margin-bottom:18px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.04)}.cm-sec .cm-c{margin-bottom:0}' +
      '#cmDet{border-color:#cfe0da;animation:cmIn .25s ease-out both}' +
      '.cm-c h3{margin:0 0 12px;color:var(--ink,#16302a);font-size:16.5px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:8px 10px;flex-wrap:wrap;letter-spacing:-.15px}' +
      '.cm-h{flex:1 1 auto;display:inline-flex;align-items:center;gap:10px;min-width:0}' +
      '.cm-hi{flex:0 0 34px;width:34px;height:34px;border-radius:10px;background:#e8f3ef;display:grid;place-items:center;font-size:17px;font-style:normal}' +
      '.cm-n{font-style:normal;font-size:12px;font-weight:700;color:var(--tv,#0b6b52);background:#e5f3ee;border-radius:999px;padding:3px 9px;white-space:nowrap}' +
      '.cm-c h4{font-size:13.5px;font-weight:700;color:var(--mut,#5d6a65)}' +
      '.cm-f{display:flex;justify-content:space-between;gap:10px 14px;border-top:1px solid #eef0ee;padding:12px 4px;align-items:center;font-size:14px;line-height:1.45}.cm-f:first-of-type{border-top:0}' +
      '.cm-f small{color:var(--mut,#5d6a65);font-size:12.5px}.cm-sec .cm-f{flex-wrap:wrap}.cm-sec .cm-f>span:first-child{flex:1 1 250px;min-width:0}.cm-sec .cm-f>span:last-child:not(:first-child){margin-left:auto}.cm-f b{font-weight:650}' +
      '.cm-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--s);margin-right:12px;flex:0 0 10px;box-shadow:0 0 0 4px #f1f3f1}' +
      '.cm-p{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;background:#e5f3ee;color:#0b6b52;margin:2px 4px 2px 0;white-space:nowrap}.cm-p.r{background:#fbe8e6;color:#b42318}.cm-p.a{background:#fcf1d8;color:#875800}' +
      '.cm-tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -4px}' +
      '.cm-t{width:100%;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}.cm-t th{font-size:12.5px;font-weight:650;text-transform:none;color:var(--mut,#5d6a65);background:#f6f7f6;padding:9px 10px;border-bottom:1px solid #e9ece9}.cm-t th:first-child{border-radius:10px 0 0 10px}.cm-t th:last-child{border-radius:0 10px 10px 0}' +
      '.cm-t td{padding:10px;border-bottom:1px solid #f0f2f0;text-align:left;vertical-align:middle}.cm-t tr:last-child td{border-bottom:0}.cm-t td.n,.cm-t th.n{text-align:right}' +
      /* botones dentro del Centro de mando */
      '#cmDlg .cm-c .btn.peq,#cmFrm .btn.peq{background:#fff;color:#0d5a4b;border:1px solid #cfe0da;border-radius:999px;padding:6px 13px;font-size:13px;font-weight:650;transition:background .15s,border-color .15s}' +
      '#cmDlg .cm-c .btn.peq:hover{background:#eef6f3;border-color:#9fc9bb}' +
      '#cmDlg .cm-c .btn.peq[data-cmoh],#cmDlg .cm-c .btn.peq[data-cmph],#cmDlg #cmOblN,#cmDlg #cmPenN{background:#0f6f5c;color:#fff;border-color:#0f6f5c}#cmDlg .cm-c .btn.peq[data-cmoh]:hover,#cmDlg .cm-c .btn.peq[data-cmph]:hover,#cmDlg #cmOblN:hover,#cmDlg #cmPenN:hover{background:#0b5a4a}' +
      '#cmDlg .cm-c a.btn.peq.cm-wa{background:#1f8f4f;color:#fff;border-color:#1f8f4f;text-decoration:none;white-space:nowrap}#cmDlg .cm-c a.btn.peq.cm-wa:hover{background:#18763f}' +
      '#cmDlg .chips{align-items:center;gap:6px}#cmDlg .chip{border-radius:999px;padding:6px 13px;font-size:13px;color:var(--ink)}#cmDlg .chip.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}' +
      '#cmDlg .aviso{border-radius:12px}' +
      '.cm-frm{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.cm-frm label{font-size:12.5px;font-weight:700;color:#5d6a65;display:block}.cm-frm input,.cm-frm select,.cm-frm textarea{width:100%;box-sizing:border-box}' +
      '.cm-man{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.cm-man div{background:#f6f8f7;border:1px solid #eaeeec;border-radius:14px;padding:14px 16px}.cm-man b{color:#0d5a4b;font-size:14.5px}.cm-man ul{margin:8px 0 0;padding-left:18px;font-size:14px;line-height:1.6;color:#33473f}' +
      '.cm-pie{text-align:center;font-size:12.5px;color:var(--mut);margin:22px 0 0}' +
      '#cmIni{width:100%;border:0;border-radius:20px;padding:16px 18px;margin:0 0 12px;cursor:pointer;color:#fff;text-align:left;font:inherit;background:linear-gradient(118deg,#0a3a31,#0d5a4b 48%,#0f6f5c);box-shadow:0 10px 26px #0f6f5c33;display:flex;gap:14px;align-items:center;flex-wrap:wrap}#cmIni .i{font-size:40px}#cmIni b{font-size:20px;display:block}#cmIni small{opacity:.92;font-size:13.5px}#cmIni .sm{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}#cmIni .sm span{background:#ffffff26;border-radius:20px;padding:4px 10px;font-weight:800;font-size:13px}' +
      '#cmNav{display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px 8px;border:0;border-radius:12px;padding:10px 12px;background:linear-gradient(135deg,#0d5a4b,#0f6f5c);color:#fff;font-weight:800;cursor:pointer;font-size:14.5px;text-align:left}' +
      '@media(max-width:1020px){.cm-g{grid-template-columns:repeat(2,minmax(0,1fr))}.cm-sec{grid-template-columns:1fr}.cm-man{grid-template-columns:1fr 1fr}}' +
      '@media(max-width:640px){#cmDlg{padding:0}#cmDlg .cm-w{border-radius:0;min-height:100vh;box-shadow:none}' +
      '.cm-top{padding:18px 16px 16px}.cm-logo{width:50px;height:50px;border-radius:13px}.cm-logo img{width:40px}.cm-top h2{font-size:21px}.cm-id{gap:12px}.cm-acc{width:100%}.cm-top .cm-bt{padding:8px 12px;font-size:13px}.cm-top .cm-bt.pri{flex:1 1 100%;justify-content:center}' +
      '.cm-pulso{margin-top:14px;gap:10px}.cm-ley{gap:12px;font-size:12.5px}' +
      '#cmCuerpo{padding:16px 12px 0}.cm-g{grid-template-columns:1fr;gap:12px;margin-bottom:14px}.cm-sec{gap:14px}.cm-c{padding:16px 14px;margin-bottom:14px}.cm-b{padding:16px 16px 14px 20px}.cm-b .big{font-size:30px}' +
      '.cm-f{flex-wrap:wrap}.cm-f>span:last-child{justify-content:flex-start!important;padding-left:22px;margin-left:0!important}.cm-f>span:last-child>small{flex:1 1 100%;order:-1}.cm-man{grid-template-columns:1fr}}' +
      '@media(prefers-reduced-motion:reduce){#cmDlg .cm-w,#cmDet{animation:none}.cm-b,.cm-barra i{transition:none}.cm-b:hover{transform:none}}';
    document.head.appendChild(s);
  }
  const escK = ev => { if (ev.key === 'Escape' && !$('cmFrm')) cerrar(); };
  function cerrar() { const D = $('cmDlg'); if (D) D.remove(); document.removeEventListener('keydown', escK); }
  function ir(t) { cerrar(); try { irA(t); } catch (x) {} }

  async function datos(forzar) {
    if (!forzar && S.d && Date.now() - S.t < 60000) return S.d;
    const { data, error } = await sb.rpc('ger_mando'); if (error) throw error;
    S.d = data; S.t = Date.now(); return data;
  }

  /* ── semáforos de los 6 botones ── */
  function botones(d) {
    const p = d.pacientes || {}, c = d.caja || {}, ca = d.cartera || {}, q = d.calidad || {}, f = d.farmacia || {}, t = d.ttp || {};
    const tarde = horaBog() >= 12, nDia = tarde ? p.hoy : p.ult_n, fDia = tarde ? 'hoy' : 'el ' + fd(p.ult_fecha);
    const pct = q.aplica ? Math.round(q.cumple * 1000 / q.aplica) / 10 : null;
    const actasPend = (q.actas || []).filter(a => (a.faltan || []).length).length, firmasPend = (q.actas || []).reduce((s, a) => s + (a.faltan || []).length, 0);
    const caja = c.personas || [], cajaTot = caja.reduce((s, x) => s + Number(x.base || 0) + Number(x.efectivo || 0) - Number(x.gastos || 0), 0);
    return [
      { k: 'pac', t: '🧑‍⚕️ Pacientes', s: (p.sin_gestionar_2h > 0 || Number(nDia || 0) < 15) ? 'r' : p.sin_gestionar ? 'a' : 'v', v: (p.hoy || 0) + ' hoy',
        det: 'Atenciones de ayer: ' + (p.ayer || 0) + (p.ult_fecha ? ' · último día con atención (' + fd(p.ult_fecha) + '): ' + p.ult_n : '') + '<br>Citas de la página nuevas hoy: ' + (p.web_hoy || 0) + '<br>Citas sin gestionar: <b>' + (p.sin_gestionar || 0) + '</b> (' + (p.sin_gestionar_2h || 0) + ' con más de 2 horas)' + (Number(nDia || 0) < 15 ? '<br>⚠ Menos de 15 atenciones ' + e(fDia) : '') },
      { k: 'caja', t: '💵 Caja', s: (c.dias || []).length ? 'r' : 'v', v: (c.dias || []).length ? (c.dias.length + (c.dias.length === 1 ? ' día sin cuadrar' : ' días sin cuadrar')) : 'Al día',
        det: ((c.dias || []).length ? 'Desde el ' + fd(c.dias[0].fecha) + ' · ' : '') + caja.length + ' persona(s) con base' + '<br>Plata que debe haber en cajas: <b>' + pesos(cajaTot) + '</b><br>(base + efectivo − gastos desde la última base)' },
      ca.hay ? { k: 'car', t: '💳 Cartera (pagos)', s: ca.vencidas ? 'r' : ca.vence7 ? 'a' : 'v', v: pesos(ca.valor7),
        det: 'Vencidas: <b>' + (ca.vencidas || 0) + '</b> · vencen en 7 días: ' + (ca.vence7 || 0) + '<br>Total por pagar: ' + pesos(ca.total) + ' (' + (ca.abiertas || 0) + ' facturas)<br>Datos del ' + fd(ca.actualizado) + (dias(ca.actualizado) < -3 ? ' · ⚠ desactualizada' : '') , ver: 'Ver por proveedor y registrar abonos' }
        : { k: 'car', t: '💳 Cartera (pagos)', s: 'g', v: 'Sin datos', det: 'No hay cuentas por pagar cargadas en el 360.<br><u>Toque para cargar la cartera</u>' },
      { k: 'cal', t: '🏅 Calidad', s: (pct != null && pct < 60) || q.tareas_vencidas ? 'r' : (actasPend || (pct != null && pct < 85)) ? 'a' : 'v', v: pct == null ? '—' : String(pct).replace('.', ',') + ' %',
        det: 'Cumple ' + (q.cumple || 0) + ' de ' + (q.aplica || 0) + ' criterios que aplican<br>Actas en firma: <b>' + actasPend + '</b> (' + firmasPend + ' firmas pendientes)<br>Tareas de Calidad vencidas: <b>' + (q.tareas_vencidas || 0) + '</b>' },
      { k: 'far', t: '💊 Farmacia', s: (f.vencidos || f.pedidos24) ? 'r' : (f.vence60 || f.agotados) ? 'a' : 'v', v: (f.vencidos || 0) + ' vencidos',
        det: 'Lotes que vencen en 60 días: ' + (f.vence60 || 0) + '<br>Productos agotados: ' + (f.agotados || 0) + '<br>Pedidos sin despachar (+24 h): <b>' + (f.pedidos24 || 0) + '</b> (' + (f.pedidos24_ml || 0) + ' de Mercado Libre)', ver: 'Abrir Farmacia: Dispensación, Depósito, Famisalud y Tatamá' },
      { k: 'ttp', t: '🛒 Ventas en línea y TTP', s: (t.retirados_mes > t.nuevos_mes) ? 'r' : t.mora ? 'a' : 'v', v: (t.activos || 0) + ' activos',
        det: 'Cotizantes en mora: <b>' + (t.mora || 0) + '</b> · bloqueados: ' + (t.bloqueados || 0) + '<br>Nuevos este mes: ' + (t.nuevos_mes || 0) + ' · retirados: ' + (t.retirados_mes || 0) + '<br>Pedidos en línea sin despachar: ' + (f.pedidos24 || 0) }
    ];
  }

  /* ── detalle de cada botón ── */
  function detalle(k, d) {
    const p = d.pacientes || {}, c = d.caja || {}, ca = d.cartera || {}, q = d.calidad || {}, f = d.farmacia || {}, t = d.ttp || {};
    const bt = (t2, ir2) => '<button class="btn peq" data-cmir="' + ir2 + '">' + t2 + '</button>';
    if (k === 'pac') return '<h3>' + hd('🧑‍⚕️', 'Citas por gestionar') + bt('Ir a la agenda de citas', 'citas') + '</h3>' + ((p.lista || []).length ? tw('<table class="cm-t"><tr><th>Paciente</th><th>Servicio</th><th>Llegó por</th><th>Esperando</th></tr>' + p.lista.map(x => '<tr><td>' + e(x.paciente) + '</td><td>' + e(x.especialidad) + '</td><td>' + e(x.origen) + '</td><td><span class="cm-p ' + (x.horas > 2 ? 'r' : '') + '">' + e(x.horas > 48 ? Math.round(x.horas / 24) + ' días' : String(x.horas).replace('.', ',') + ' h') + '</span></td></tr>').join('') + '</table>') : '<p class="muted">No hay citas por gestionar. 👏</p>') +
      '<p class="muted" style="margin:8px 0 0">Atenciones: hoy ' + (p.hoy || 0) + ' · ayer ' + (p.ayer || 0) + '. La meta es 15 o más atenciones por día.</p>';
    if (k === 'caja') return '<h3>' + hd('💵', 'Caja: cuadre y bases') + bt('Ir a la liquidación diaria', 'liquida') + '</h3>' +
      ((c.dias || []).length ? '<div class="aviso mal"><b>Días sin cuadrar:</b> ' + c.dias.map(x => fd(x.fecha) + ' (' + x.personas.map(n => e(String(n).split(' ')[0])).join(', ') + ')').join(' · ') + '</div>' : '<div class="aviso ok">No hay días sin cuadrar.</div>') +
      tw('<table class="cm-t"><tr><th>Persona</th><th>Última base</th><th class="n">Base</th><th class="n">+ Efectivo</th><th class="n">− Gastos</th><th class="n">= Debe tener</th></tr>' + (c.personas || []).map(x => '<tr><td>' + e(x.nombre) + '</td><td>' + fd(x.desde) + '</td><td class="n">' + pesos(x.base) + '</td><td class="n">' + pesos(x.efectivo) + '</td><td class="n">' + pesos(x.gastos) + '</td><td class="n"><b>' + pesos(Number(x.base || 0) + Number(x.efectivo || 0) - Number(x.gastos || 0)) + '</b></td></tr>').join('') + '</table>') +
      '<p class="muted" style="margin:8px 0 0">Efectivo = facturas emitidas del 360 + pagos TTP en efectivo de cada persona desde su última base.</p>';
    if (k === 'car') return ca.hay ? '<h3>' + hd('💳', 'Pagos vencidos y de los próximos 7 días') + bt('Ir a cartera', 'cartera') + '</h3>' + tw('<table class="cm-t"><tr><th>Proveedor</th><th>Factura</th><th>Vence</th><th class="n">Saldo</th></tr>' + (ca.lista || []).map(x => '<tr><td>' + e(x.acreedor) + '</td><td>' + e(x.factura) + '</td><td><span class="cm-p ' + (dias(x.vence) < 0 ? 'r' : 'a') + '">' + fd(x.vence) + '</span></td><td class="n">' + pesos(x.saldo) + '</td></tr>').join('') + '</table>') + '<p class="muted" style="margin:8px 0 0">Datos actualizados el ' + fd(ca.actualizado) + '. Cada abono que se haga debe quedar registrado de inmediato.</p>'
      : '<h3>' + hd('💳', 'Cartera') + '</h3><p>No hay cuentas por pagar cargadas en el 360. ' + bt('Cargar la cartera', 'cartera') + '</p>';
    if (k === 'cal') return '<h3>' + hd('🏅', 'Calidad') + bt('Ir a Sistema de calidad', 'scal') + ' ' + bt('Actas de comités', 'oblig') + '</h3>' + actasHtml(q.actas) +
      '<h4 style="margin:12px 0 4px">Tareas de Calidad vencidas (' + (q.tareas_vencidas || 0) + ')</h4>' + ((q.tareas_lista || []).length ? q.tareas_lista.map(x => '<div class="cm-f"><span>' + e(x.titulo) + '<br><small>' + e(x.responsable || 'Sin responsable') + '</small></span><span class="cm-p r">' + fd(x.vence) + '</span></div>').join('') + ((q.tareas_vencidas || 0) > q.tareas_lista.length ? '<p class="muted">… y ' + (q.tareas_vencidas - q.tareas_lista.length) + ' más en Sistema de calidad.</p>' : '') : '<p class="muted">Ninguna vencida.</p>');
    if (k === 'far') return '<h3>' + hd('💊', 'Farmacia') + bt('Ir a farmacia', 'farmacia') + '</h3><h4 style="margin:4px 0 8px">Vencidos y por vencer (60 días)</h4>' + ((f.lista_venc || []).length ? tw('<table class="cm-t"><tr><th>Producto</th><th>Lote</th><th>Vence</th><th class="n">Existencia</th></tr>' + f.lista_venc.map(x => '<tr><td>' + e(x.nombre) + '</td><td>' + e(x.lote) + '</td><td><span class="cm-p ' + (dias(x.vence) < 0 ? 'r' : 'a') + '">' + fd(x.vence) + '</span></td><td class="n">' + e(x.existen) + '</td></tr>').join('') + '</table>') : '<p class="muted">Nada vencido ni por vencer.</p>') +
      '<h4 style="margin:12px 0 4px">Agotados (' + (f.agotados || 0) + ')</h4><p style="margin:0">' + ((f.lista_agot || []).map(n => '<span class="cm-p a">' + e(n) + '</span>').join('') || '<span class="muted">Ninguno.</span>') + '</p>' +
      '<h4 style="margin:12px 0 4px">Pedidos de la página y Mercado Libre sin despachar (+24 h)</h4>' + ((f.pedidos_lista || []).length ? f.pedidos_lista.map(x => '<div class="cm-f"><span>Pedido ' + e(x.numero) + ' · ' + (x.canal === 'ML' ? 'Mercado Libre' : 'Página') + '</span><span>' + fd(x.fecha) + ' · ' + pesos(x.total) + '</span></div>').join('') : '<p class="muted">Ninguno.</p>');
    if (k === 'ttp') return '<h3>' + hd('🛒', 'Ventas en línea y TTP') + bt('Ir a usuarios TTP', 'ttp') + ' ' + bt('Pagos TTP en línea', 'pagosl') + '</h3><div class="cm-g">' + [['Cotizantes activos', t.activos], ['En mora', t.mora], ['Bloqueados', t.bloqueados], ['Nuevos este mes', t.nuevos_mes], ['Retirados este mes', t.retirados_mes], ['Pedidos en línea sin despachar', f.pedidos24]].map(x => '<div class="cm-c" style="margin:0;box-shadow:none;background:#f8faf9"><small class="muted">' + x[0] + '</small><b style="display:block;font-size:26px;color:#16302a;font-variant-numeric:tabular-nums;letter-spacing:-.5px">' + (x[1] || 0) + '</b></div>').join('') + '</div>';
    return '';
  }
  function actasHtml(L) {
    L = L || [];
    if (!L.length) return '<p class="muted">No hay actas esperando firmas.</p>';
    return L.map(a => '<div class="cm-f"><span><b>' + e(a.comite) + '</b> · ' + e(a.titulo || '') + '<br><small>Enviada el ' + fd(a.enviado || a.fecha) + ' · ' + a.firmadas + ' de ' + a.total + ' firmas</small><br>' + ((a.faltan || []).map(n => '<span class="cm-p a">✍️ ' + e(n) + '</span>').join('') || '<span class="cm-p">Todas firmadas</span>') + '</span></div>').join('');
  }

  /* firmas pendientes por persona, con recordatorio por WhatsApp (lo envía gerencia; queda la fecha en acta_firmantes.recordado_en) */
  const waNum = c => { let n = String(c || '').replace(/\D/g, ''); if (n.length === 10) n = '57' + n; return n.length >= 11 ? n : ''; };
  const waTxt = (nom, n) => 'Hola ' + String(nom || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase()) + ', tiene ' + n + (n === 1 ? ' acta' : ' actas') + ' de comités por firmar en el 360. Por favor entre a su pantalla, toque «✍️ Acta por firmar», léala completa y fírmela. Gracias. Gerencia AMI SALUD IPS';
  function firmasPersonas(L) {
    L = L || [];
    if (!L.length) return '<p class="muted">Nadie tiene firmas pendientes. 👏</p>';
    return L.map(p => '<div class="cm-f"><span><b>' + e(p.nombre) + '</b><br><small>' + p.n + (p.n === 1 ? ' acta por firmar' : ' actas por firmar') + (p.recordado ? ' · recordado el ' + e(new Date(p.recordado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' })) : '') + (waNum(p.celular) ? '' : ' · sin celular registrado') + '</small></span>' +
      '<a class="btn peq cm-wa" target="_blank" rel="noopener" data-cmwa="' + p.personal_id + '" href="https://wa.me/' + waNum(p.celular) + '?text=' + encodeURIComponent(waTxt(p.nombre, p.n)) + '">📲 Recordar por WhatsApp</a></div>').join('');
  }
  const firHead = () => '<h3>' + hd('✍️', 'Firmas pendientes de actas') + '<button class="btn peq" data-cmir="oblig">Ir a actas de comités</button></h3>';
  async function recordado(id) {
    const r = await sb.rpc('acta_recordar', { p_personal: id }); if (r.error) return T('No se pudo anotar el recordatorio: ' + err(r.error));
    const L = ((S.d || {}).calidad || {}).firmas_personas || [], p = L.find(x => x.personal_id === id); if (p) p.recordado = new Date().toISOString();
    T('📲 Recordatorio anotado (' + r.data + ' acta' + (r.data === 1 ? '' : 's') + ')'); if ($('cmFir')) { const h = $('cmFir'); h.innerHTML = firHead() + firmasPersonas(L) + '<h4 style="margin:16px 0 4px">Por acta</h4>' + actasHtml(((S.d || {}).calidad || {}).actas); enlazar(h); }
  }

  /* ── calendario de obligaciones ── */
  function semObl(o) {
    if (o.estado === 'HECHO') return ['v', '✔ Hecho'];
    if (!o.proximo_vence) return ['a', 'Confirmar fecha'];
    const n = dias(o.proximo_vence), av = o.aviso_dias == null ? 5 : o.aviso_dias;
    if (n < 0) return ['r', 'Vencida hace ' + (-n) + ' d'];
    if (n === 0) return ['r', 'Vence hoy'];
    if (n <= av) return ['a', 'Vence en ' + n + ' d'];
    return ['v', 'Faltan ' + n + ' d'];
  }
  function oblHtml() {
    const L = S.obl.slice().sort((a, b) => (a.estado === 'HECHO') - (b.estado === 'HECHO') || String(a.proximo_vence || '9999').localeCompare(String(b.proximo_vence || '9999')));
    return '<h3>' + hd('📅', 'Calendario de obligaciones', L.filter(o => o.estado !== 'HECHO').length + ' por hacer') + '<button class="btn peq" id="cmOblN">＋ Agregar</button></h3>' + (L.length ? L.map(o => { const s = semObl(o);
      return '<div class="cm-f" style="--s:' + COL[s[0]] + '"><span style="display:flex;align-items:flex-start"><i class="cm-dot" style="margin-top:4px"></i><span><b>' + e(o.nombre) + '</b><br><small>' + e([o.entidad, o.frecuencia, o.responsable].filter(Boolean).join(' · ')) + (o.ultima_vez ? ' · última vez ' + fd(o.ultima_vez) : '') + '</small>' + (o.nota ? '<br><small>📝 ' + e(o.nota) + '</small>' : '') + (o.enlace && /^https:\/\//.test(o.enlace) ? '<br><small><a href="' + e(o.enlace) + '" target="_blank" rel="noopener">Abrir enlace</a></small>' : '') + '</span></span>' +
        '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="cm-p ' + (s[0] === 'r' ? 'r' : s[0] === 'a' ? 'a' : '') + '">' + e(s[1]) + '</span><small>' + (o.proximo_vence ? fl(o.proximo_vence) : '') + '</small>' + (o.estado !== 'HECHO' ? '<button class="btn peq" data-cmoh="' + o.id + '">✔ Hecho</button>' : '') + '<button class="btn sec peq" data-cmoe="' + o.id + '">✏️</button></span></div>'; }).join('') : '<p class="muted">No hay obligaciones registradas.</p>');
  }
  async function oblHecho(id) {
    const o = S.obl.find(x => x.id === id); if (!o) return;
    const h = hoyISO(), upd = { ultima_vez: h, actualizado: new Date().toISOString() };
    if (['mensual', 'trimestral', 'anual', 'diaria'].indexOf(o.frecuencia) < 0) upd.estado = 'HECHO';
    else { let n = o.proximo_vence || h; do { n = sumar(n, o.frecuencia); } while (n <= h); upd.proximo_vence = n; upd.estado = 'PENDIENTE'; }
    const { error } = await sb.from('ger_obligaciones').update(upd).eq('id', id);
    if (error) return T('No se pudo guardar: ' + err(error));
    T(upd.estado === 'HECHO' ? '✔ Marcada como hecha' : '✔ Hecha. Próximo vencimiento: ' + fd(upd.proximo_vence), 5000); await recargarListas();
  }
  function formulario(titulo, campos, val, guardar) {
    const D = document.createElement('div'); D.id = 'cmFrm'; D.setAttribute('role', 'dialog'); D.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:97;display:grid;place-items:center;padding:10px';
    D.innerHTML = '<div class="cm-c" style="max-width:620px;width:100%;max-height:92vh;overflow:auto;margin:0"><h3>' + e(titulo) + '</h3><div class="cm-frm">' + campos.map(c => '<div' + (c.ancho ? ' style="grid-column:1/-1"' : '') + '><label for="cmF_' + c.k + '">' + e(c.l) + '</label>' +
      (c.op ? '<select id="cmF_' + c.k + '">' + c.op.map(o => '<option' + (String(val[c.k] == null ? c.def || '' : val[c.k]) === String(o) ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>'
        : c.area ? '<textarea id="cmF_' + c.k + '" rows="3">' + e(val[c.k] || '') + '</textarea>'
          : '<input id="cmF_' + c.k + '" type="' + (c.t || 'text') + '" value="' + e(val[c.k] == null ? (c.def == null ? '' : c.def) : val[c.k]) + '"' + (c.t === 'number' ? ' min="0"' : '') + '>') + '</div>').join('') + '</div>' +
      '<div id="cmFMsg" style="color:#b42318;min-height:18px;font-size:13px;margin-top:6px"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="cmFOk">Guardar</button><button class="btn sec" id="cmFNo">Cancelar</button></div></div>';
    document.body.appendChild(D);
    $('cmFNo').onclick = () => D.remove();
    $('cmFOk').onclick = async () => {
      const v = {}; campos.forEach(c => { let x = $('cmF_' + c.k).value.trim(); if (c.t === 'number') x = x === '' ? null : Number(x); if (x === '') x = null; v[c.k] = x; });
      const req = campos.find(c => c.req && !v[c.k]); if (req) { $('cmFMsg').textContent = 'Falta: ' + req.l; return; }
      $('cmFOk').disabled = true;
      try { await guardar(v); D.remove(); } catch (x) { $('cmFMsg').textContent = 'No se pudo guardar: ' + err(x); $('cmFOk').disabled = false; }
    };
  }
  function oblEditar(id) {
    const o = id ? S.obl.find(x => x.id === id) : {};
    formulario(id ? 'Editar obligación' : 'Nueva obligación', [
      { k: 'nombre', l: 'Qué hay que hacer', req: 1, ancho: 1 }, { k: 'categoria', l: 'Categoría (impuestos, reportes…)' }, { k: 'entidad', l: 'Entidad' },
      { k: 'frecuencia', l: 'Cada cuánto', op: FRECS, def: 'mensual' }, { k: 'proximo_vence', l: 'Próximo vencimiento', t: 'date' },
      { k: 'aviso_dias', l: 'Avisar con cuántos días', t: 'number', def: 5 }, { k: 'responsable', l: 'Responsable' },
      { k: 'estado', l: 'Estado', op: ['PENDIENTE', 'HECHO'], def: 'PENDIENTE' }, { k: 'ultima_vez', l: 'Última vez que se hizo', t: 'date' },
      { k: 'enlace', l: 'Enlace (opcional, https://…)', ancho: 1 }, { k: 'nota', l: 'Nota', area: 1, ancho: 1 }], o || {}, async v => {
      if (v.aviso_dias == null) v.aviso_dias = 5; v.actualizado = new Date().toISOString();
      const r = id ? await sb.from('ger_obligaciones').update(v).eq('id', id) : await sb.from('ger_obligaciones').insert(v);
      if (r.error) throw r.error; T('✔ Guardada'); await recargarListas();
    });
  }

  /* ── pendientes de gerencia ── */
  function penHtml() {
    const resp = [...new Set(S.pen.map(x => x.responsable || 'Sin responsable'))].sort();
    let L = S.pen.filter(x => S.fPen === 'TODOS' ? true : S.fPen === 'HECHOS' ? x.estado === 'HECHO' : x.estado !== 'HECHO');
    if (S.fResp) L = L.filter(x => (x.responsable || 'Sin responsable') === S.fResp);
    L.sort((a, b) => (a.estado === 'HECHO') - (b.estado === 'HECHO') || (a.prioridad || 9) - (b.prioridad || 9) || String(a.vence || '9999').localeCompare(String(b.vence || '9999')) || a.id - b.id);
    const abiertos = S.pen.filter(x => x.estado !== 'HECHO').length;
    return '<h3>' + hd('📌', 'Pendientes de gerencia', abiertos + (abiertos === 1 ? ' abierto' : ' abiertos')) + '<button class="btn peq" id="cmPenN">＋ Agregar</button></h3>' +
      '<div class="chips" style="margin-bottom:10px">' + [['ABIERTOS', 'Abiertos'], ['HECHOS', 'Hechos'], ['TODOS', 'Todos']].map(x => '<button class="chip' + (S.fPen === x[0] ? ' on' : '') + '" data-cmpf="' + x[0] + '">' + x[1] + '</button>').join('') +
      '<select id="cmPenR" style="width:auto;padding:6px 12px;border-radius:999px;font-size:13px"><option value="">Todos los responsables</option>' + resp.map(r => '<option' + (S.fResp === r ? ' selected' : '') + '>' + e(r) + '</option>').join('') + '</select></div>' +
      (L.length ? L.map(x => { const n = dias(x.vence), cl = x.estado === 'HECHO' ? 'v' : (n != null && n < 0) || x.prioridad === 1 ? 'r' : x.estado === 'EN CURSO' || (n != null && n <= 3) ? 'a' : 'v';
        return '<div class="cm-f" style="--s:' + COL[cl] + '"><span style="display:flex;align-items:flex-start"><i class="cm-dot" style="margin-top:4px"></i><span><b' + (x.estado === 'HECHO' ? ' style="text-decoration:line-through;color:#6b7f7a"' : '') + '>' + e(x.titulo) + '</b><br><small>' + e(x.responsable || 'Sin responsable') + ' · prioridad ' + (x.prioridad || '—') + (x.vence ? ' · vence ' + fd(x.vence) : '') + (x.hecho_en ? ' · hecho el ' + fd(x.hecho_en) : '') + '</small>' + (x.detalle ? '<br><small>📝 ' + e(x.detalle) + '</small>' : '') + '</span></span>' +
          '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="cm-p ' + (x.estado === 'EN CURSO' ? 'a' : '') + '">' + e(x.estado) + '</span>' + (x.estado === 'PENDIENTE' ? '<button class="btn sec peq" data-cmpc="' + x.id + '">▶ En curso</button>' : '') + (x.estado !== 'HECHO' ? '<button class="btn peq" data-cmph="' + x.id + '">✔ Hecho</button>' : '') + '<button class="btn sec peq" data-cmpe="' + x.id + '">✏️</button></span></div>'; }).join('') : '<p class="muted">Nada en esta lista.</p>');
  }
  async function penEstado(id, est) {
    const { error } = await sb.from('ger_pendientes').update({ estado: est, hecho_en: est === 'HECHO' ? new Date().toISOString() : null }).eq('id', id);
    if (error) return T('No se pudo guardar: ' + err(error));
    T(est === 'HECHO' ? '✔ Pendiente cumplido' : '▶ Quedó en curso'); await recargarListas();
  }
  function penEditar(id) {
    const o = id ? S.pen.find(x => x.id === id) : {};
    formulario(id ? 'Editar pendiente' : 'Nuevo pendiente', [
      { k: 'titulo', l: 'Qué hay que hacer', req: 1, ancho: 1 }, { k: 'responsable', l: 'Responsable' },
      { k: 'prioridad', l: 'Prioridad (1 alta, 2 media, 3 baja)', op: [1, 2, 3], def: 2 }, { k: 'vence', l: 'Para cuándo', t: 'date' },
      { k: 'estado', l: 'Estado', op: ['PENDIENTE', 'EN CURSO', 'HECHO'], def: 'PENDIENTE' }, { k: 'origen', l: 'De dónde salió' },
      { k: 'detalle', l: 'Detalle', area: 1, ancho: 1 }], o || {}, async v => {
      v.prioridad = Number(v.prioridad) || 2; v.hecho_en = v.estado === 'HECHO' ? (o && o.hecho_en) || new Date().toISOString() : null;
      const r = id ? await sb.from('ger_pendientes').update(v).eq('id', id) : await sb.from('ger_pendientes').insert(v);
      if (r.error) throw r.error; T('✔ Guardado'); await recargarListas();
    });
  }

  /* ── tareas del personal ── */
  function tareasHtml(L) {
    L = L || [];
    return '<h3>' + hd('✅', 'Tareas del personal') + '<button class="btn peq" data-cmir="tareas">Ir a tareas</button></h3>' + (L.length ? tw('<table class="cm-t"><tr><th>Responsable</th><th class="n">Abiertas</th><th class="n">Vencidas</th><th class="n">Para hoy</th></tr>' + L.map(x => '<tr><td>' + e(x.responsable) + '</td><td class="n">' + x.abiertas + '</td><td class="n">' + (x.vencidas ? '<span class="cm-p r">' + x.vencidas + '</span>' : '0') + '</td><td class="n">' + (x.hoy ? '<span class="cm-p a">' + x.hoy + '</span>' : '0') + '</td></tr>').join('') + '</table>') : '<p class="muted">El personal no tiene tareas abiertas.</p>');
  }
  const MANUAL = '<h3>' + hd('📘', 'Manual de gerencia: la clínica se maneja con estos botones') + '</h3><div class="cm-man">' +
    '<div><b>☀️ Todos los días (15 minutos)</b><ul><li>Leer el auditor y el resumen del día.</li><li>Aprobar el cuadre de ayer y entregar las bases.</li><li>Asignar las citas por gestionar.</li><li>Resolver solo lo que está en rojo.</li></ul></div>' +
    '<div><b>📅 Cada semana (lunes)</b><ul><li>Pagos de la semana.</li><li>Captación de pacientes por canal y publicidad.</li><li>Tareas del personal.</li><li>Mercado Libre y la página.</li></ul></div>' +
    '<div><b>🗓️ Cada mes (primer lunes)</b><ul><li>Resultados por negocio.</li><li>Nómina, PILA e impuestos.</li><li>Informe de Calidad y comités.</li><li>Usuarios TTP.</li><li>Máximo tres decisiones.</li></ul></div></div>';

  async function recargarListas() {
    const [o, p] = await Promise.all([sb.from('ger_obligaciones').select('*').order('proximo_vence', { ascending: true, nullsFirst: false }), sb.from('ger_pendientes').select('*').order('prioridad').order('id')]);
    if (o.error) throw o.error; if (p.error) throw p.error;
    S.obl = o.data || []; S.pen = p.data || [];
    if ($('cmObl')) { $('cmObl').innerHTML = oblHtml(); enlazar($('cmObl')); }
    if ($('cmPen')) { $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); }
  }
  function enlazar(r) {
    r.querySelectorAll('[data-cmir]').forEach(b => b.onclick = () => ir(b.dataset.cmir));
    r.querySelectorAll('[data-cmwa]').forEach(a => a.onclick = () => { setTimeout(() => recordado(+a.dataset.cmwa), 300); });
    r.querySelectorAll('[data-cmoh]').forEach(b => b.onclick = () => oblHecho(+b.dataset.cmoh));
    r.querySelectorAll('[data-cmoe]').forEach(b => b.onclick = () => oblEditar(+b.dataset.cmoe));
    r.querySelectorAll('[data-cmph]').forEach(b => b.onclick = () => penEstado(+b.dataset.cmph, 'HECHO'));
    r.querySelectorAll('[data-cmpc]').forEach(b => b.onclick = () => penEstado(+b.dataset.cmpc, 'EN CURSO'));
    r.querySelectorAll('[data-cmpe]').forEach(b => b.onclick = () => penEditar(+b.dataset.cmpe));
    r.querySelectorAll('[data-cmpf]').forEach(b => b.onclick = () => { S.fPen = b.dataset.cmpf; $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); });
    const sr = r.querySelector('#cmPenR'); if (sr) sr.onchange = () => { S.fResp = sr.value; $('cmPen').innerHTML = penHtml(); enlazar($('cmPen')); };
    const on = r.querySelector('#cmOblN'); if (on) on.onclick = () => oblEditar(null);
    const pn = r.querySelector('#cmPenN'); if (pn) pn.onclick = () => penEditar(null);
  }

  /* v335 · satisfacción del usuario (Res. 256/2016): satisfacción global (p2 ≥ 4) y recomendaría (p3 ≥ 4) del mes, más la encuesta posatención de hoy */
  async function satCargar() {
    const box = $('cmSat'); if (!box) return;
    try {
      const [ind, env, conf] = await Promise.all([sb.rpc('encuesta_indicadores'), sb.from('encuesta_envios').select('estado,documento').eq('fecha', hoyISO()), sb.from('encuesta_conf').select('activo').eq('id', 1).maybeSingle()]);
      if (ind.error) throw ind.error;
      const E = (ind.data || []).slice().sort((x, y) => String(y.mes).localeCompare(String(x.mes))), m = E[0] || null, pct = v => v == null || v === '' ? '—' : String(Math.round(Number(v) * 10) / 10).replace('.', ',') + ' %';
      const H = ((env && env.data) || []).filter(x => !/^PRUEBA/.test(String(x.documento || '')) && x.estado !== 'NO_ENVIAR'), resp = H.filter(x => x.estado === 'RESPONDIDA').length, env2 = H.filter(x => ['ENVIADO', 'RESPONDIDA'].includes(x.estado)).length;
      const auto = !!(conf && conf.data && conf.data.activo), col = v => v == null ? 'g' : Number(v) >= 90 ? 'v' : Number(v) >= 80 ? 'a' : 'r';
      const kp = (t, v, s) => '<div class="cm-c" style="margin:0;box-shadow:none;background:#f8faf9"><small class="muted">' + t + '</small><b style="display:block;font-size:26px;color:' + COL[col(v)] + '">' + pct(v) + '</b><small class="muted">' + s + '</small></div>';
      box.innerHTML = '<h3>' + hd('⭐', 'Satisfacción del usuario') + '<button class="btn peq" data-cmir="scal">Ver en Calidad</button></h3>' +
        (m ? '<div class="cm-g" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:10px">' + kp('Satisfacción global · ' + e(m.mes), m.satisfaccion_global_pct, (m.encuestas || 0) + ' encuestas · meta 90 %') + kp('Recomendaría la IPS · ' + e(m.mes), m.recomendaria_pct, 'Res. 256/2016') + '</div>' : '<p class="muted">Todavía no hay encuestas en el periodo.</p>') +
        '<p style="margin:0">Encuesta posatención de hoy: <b>' + H.length + '</b> paciente(s) · ' + env2 + ' enviada(s) · ' + resp + ' respondida(s)</p>' +
        '<p class="muted" style="margin:6px 0 0">' + (auto ? 'Envío automático por WhatsApp (311) encendido: sale sola 30 minutos después de firmar la historia.' : '⚠ Envío automático apagado: solo sale si recepción la manda con un toque. Gerencia la enciende cuando apruebe la prueba.') + '</p>';
      enlazar(box);
    } catch (x) { box.innerHTML = '<h3>' + hd('⭐', 'Satisfacción del usuario') + '</h3><p class="muted">No se pudo leer la encuesta: ' + e(err(x)) + '</p>'; }
  }
  /* v344 · reportes obligatorios: vencidos sin soporte y los que vencen en 15, 10 y 3 días (mod_repobl.js) */
  async function repCargar() {
    const box = $('cmRep'); if (!box) return;
    if (!window.roHtmlMando) { box.innerHTML = '<h3>' + hd('📑', 'Reportes obligatorios') + '</h3><p class="muted">El módulo de reportes no cargó.</p>'; return; }
    try { const r = await window.roHtmlMando(); box.innerHTML = '<h3>' + hd('📑', 'Reportes obligatorios', r.n ? (r.rojo ? r.rojo + ' en rojo · ' : '') + r.n + ' con aviso' : 'al día') + '<button class="btn peq" id="cmRepAb">Abrir reportes</button></h3>' + r.html; $('cmRepAb').onclick = () => window.roAbrir(); if (window.roEnlazar) window.roEnlazar(box); }
    catch (x) { box.innerHTML = '<h3>' + hd('📑', 'Reportes obligatorios') + '</h3><p class="muted">No se pudieron leer: ' + e(err(x)) + '</p>'; }
  }
  window.cmInvalidar = () => { S.t = 0; }; /* v336 · la cartera por proveedor avisa cuando registra o anula un abono */
  window.cmAbrir = async function (forzar) {
    if (!esGer()) return T('El Centro de mando es solo para gerencia.');
    css(); let D = $('cmDlg');
    if (!D) { D = document.createElement('div'); D.id = 'cmDlg'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-label', 'Centro de mando de gerencia'); document.body.appendChild(D); document.addEventListener('keydown', escK); }
    const hb = horaBog(), nom = String((YO && YO.nombre) || '').trim().split(/\s+/)[0], nomC = nom ? ', ' + nom.toLowerCase().replace(/^./, c => c.toUpperCase()) : '';
    D.innerHTML = '<div class="cm-w"><div class="cm-top"><div class="cm-hd"><div class="cm-id"><span class="cm-logo"><img src="logo_ami.png" alt="AMI SALUD IPS"></span><div><span class="cm-org">AMI SALUD 360 · Gerencia</span><h2>🧭 Centro de mando de gerencia</h2><span class="cm-sal">' + (hb < 12 ? 'Buenos días' : hb < 19 ? 'Buenas tardes' : 'Buenas noches') + e(nomC) + ' · ' + e(new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' })) + '</span></div></div>' +
      '<div class="cm-acc"><a class="cm-bt pri" target="_blank" rel="noopener" href="https://web.sispro.gov.co/" title="Portal SISPRO / PISIS del Ministerio de Salud (la clave la escribe gerencia)">🏛️ Ingresar a SISPRO</a><button class="cm-bt" id="cmAct">↻ Actualizar</button><button class="cm-bt" id="cmX" aria-label="Cerrar el Centro de mando">✖ Cerrar</button></div></div>' +
      '<div class="cm-pulso" id="cmPulso" aria-live="polite"><div class="cm-barra"><i style="flex:1;background:rgba(255,255,255,.18)"></i></div><div class="cm-ley"><span>Leyendo los semáforos…</span></div></div></div><div id="cmCuerpo"><p class="muted">Cargando…</p></div></div>';
    $('cmX').onclick = cerrar; $('cmAct').onclick = () => window.cmAbrir(true);
    let d; try { d = await datos(forzar); } catch (x) { $('cmCuerpo').innerHTML = '<div class="aviso mal">No se pudieron leer los datos: ' + e(err(x)) + '</div>'; return; }
    if (!$('cmCuerpo')) return;
    const B = botones(d);
    const cnt = k => B.filter(x => x.s === k).length, PL = $('cmPulso');
    if (PL) PL.innerHTML = '<div class="cm-barra" role="img" aria-label="' + cnt('r') + ' para actuar hoy, ' + cnt('a') + ' por revisar, ' + cnt('v') + ' bien">' + ['r', 'a', 'v', 'g'].filter(k => cnt(k)).map(k => '<i style="flex:' + cnt(k) + ';background:' + COL[k] + '"></i>').join('') + '</div>' +
      '<div class="cm-ley"><span><i style="background:' + COL.r + '"></i><b>' + cnt('r') + '</b> para actuar hoy</span><span><i style="background:' + COL.a + '"></i><b>' + cnt('a') + '</b> por revisar</span><span><i style="background:' + COL.v + '"></i><b>' + cnt('v') + '</b> bien</span>' + (cnt('g') ? '<span><i style="background:' + COL.g + '"></i><b>' + cnt('g') + '</b> sin datos</span>' : '') + '</div>';
    const big = v => { const m = String(v).match(/^(\$?[\d.,]+)\s*(.*)$/); return m ? e(m[1]) + (m[2] ? '<small>' + e(m[2]) + '</small>' : '') : e(v); };
    $('cmCuerpo').innerHTML = '<div class="cm-g">' + B.map(b => { const i = b.t.indexOf(' '), ic = b.t.slice(0, i), nm = b.t.slice(i + 1);
      return '<button class="cm-b s-' + b.s + '" data-cmb="' + b.k + '" style="--s:' + COL[b.s] + '"><span class="cm-bh"><span class="cm-ic" aria-hidden="true">' + ic + '</span><span class="cm-bn">' + nm + '</span><span class="sem"><i></i>' + SEMT[b.s] + '</span></span><b class="big">' + big(b.v) + '</b><span class="det" style="display:block">' + b.det + '</span><span class="cm-ver">' + (b.ver || 'Ver detalle') + '</span></button>'; }).join('') + '</div>' +
      '<div class="cm-c" id="cmDet" style="display:none"></div>' +
      '<div class="cm-sec">' +
      '<div class="cm-c cm-full" id="cmRep"><p class="muted">Cargando reportes obligatorios…</p></div>' + /* v344 · agente de reportes (mod_repobl.js) */
      '<div class="cm-c" id="cmObl"><p class="muted">Cargando obligaciones…</p></div>' +
      '<div class="cm-c" id="cmPen"><p class="muted">Cargando pendientes…</p></div>' +
      '<div class="cm-c" id="cmFir">' + firHead() + firmasPersonas((d.calidad || {}).firmas_personas) + '<h4 style="margin:16px 0 4px">Por acta</h4>' + actasHtml((d.calidad || {}).actas) + '</div>' +
      '<div class="cm-c" id="cmTar">' + tareasHtml(d.tareas) + '</div>' +
      '<div class="cm-c" id="cmSat"><p class="muted">Cargando satisfacción del usuario…</p></div>' +
      '<div class="cm-c cm-full" id="cmMan">' + MANUAL + '</div>' +
      '</div>' +
      '<p class="cm-pie">Datos calculados a las ' + e(new Date(d.calculado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })) + ' · Verde: bien · Amarillo: revisar · Rojo: actuar hoy</p>';
    enlazar($('cmCuerpo'));
    $('cmCuerpo').querySelectorAll('[data-cmb]').forEach(b => b.onclick = () => {
      const k = b.dataset.cmb, det = $('cmDet');
      if (k === 'car') { if (window.cxpAbrir) return window.cxpAbrir(); if (!(d.cartera || {}).hay) return ir('cartera'); } /* v336 · cartera por proveedor (mod_cxp.js) */
      if (k === 'far' && window.fgAbrir) return window.fgAbrir(); /* v358 · módulo Farmacia de gerencia (mod_farmger.js) */
      if (S.abierto === k) { S.abierto = null; det.style.display = 'none'; b.classList.remove('on'); return; }
      S.abierto = k; $('cmCuerpo').querySelectorAll('[data-cmb]').forEach(x => x.classList.toggle('on', x === b));
      det.innerHTML = detalle(k, d); det.style.display = ''; enlazar(det); if (det.scrollIntoView) det.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    S.abierto = null;
    satCargar(); repCargar();
    try { await recargarListas(); } catch (x) { if ($('cmObl')) $('cmObl').innerHTML = '<div class="aviso mal">No se pudieron leer las obligaciones y pendientes: ' + e(err(x)) + '</div>'; }
  };

  /* ── primer cuadro en «Inicio» de gerencia y botón arriba del menú ── */
  async function cuadroInicio() {
    if (!esGer()) { const v = $('cmIni'); if (v) v.remove(); const n = $('cmNav'); if (n) n.remove(); return; }
    css();
    const tabs = $('tabs'); if (tabs && !$('cmNav')) { const n = document.createElement('button'); n.id = 'cmNav'; n.type = 'button'; n.innerHTML = '🧭 Centro de mando'; n.onclick = () => window.cmAbrir(); tabs.parentNode.insertBefore(n, tabs); }
    const ini = $('t-inicio'); if (!ini || ini.classList.contains('oculto')) return;
    let b = $('cmIni');
    if (!b) { b = document.createElement('button'); b.id = 'cmIni'; b.type = 'button'; b.onclick = () => window.cmAbrir(); b.innerHTML = '<span class="i">🧭</span><span><b>Centro de mando de gerencia</b><small>Pacientes, caja, cartera, calidad, farmacia, TTP, obligaciones y pendientes en una sola pantalla.</small></span><span class="sm" id="cmIniSm"><span>Cargando…</span></span>'; }
    if (ini.firstElementChild !== b) ini.insertAdjacentElement('afterbegin', b);
    if (b.dataset.t && Date.now() - Number(b.dataset.t) < 60000) return;
    b.dataset.t = String(Date.now());
    try {
      const d = await datos(), B = botones(d), n = s => B.filter(x => x.s === s).length;
      const sm = $('cmIniSm'); if (sm) sm.innerHTML = '<span>🔴 ' + n('r') + ' en rojo</span><span>🟡 ' + n('a') + '</span><span>🟢 ' + n('v') + '</span>';
    } catch (x) { const sm = $('cmIniSm'); if (sm) sm.innerHTML = '<span>Toque para abrir</span>'; }
  }
  setInterval(cuadroInicio, 2000);
})();
