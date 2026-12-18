/* AMI SALUD 360 Nube · Módulo NÓMINA (solo gerencia) (11 dic 2026)
   - Empleados (base: hoja «AMI SALUD · Talento Humano y Nómina»), salario mínimo + bonificación no salarial para que reciban libre el valor acordado.
   - Descuento de su parte de seguridad social (salud 4 % + pensión 4 %). Contratistas: honorarios, pagan su planilla.
   - Novedades (incapacidades, permisos, horas extra, anticipos…), deudas del personal que NO se descuentan sin autorización de gerencia.
   - Desprendible del mes por empleado (sin «recibido conforme»): cada quien ve solo el suyo en «Mi espacio». No se envía a nadie.
   Usa del index: sb, YO, $, esc, toast, hoyISO, pesos, msg. */
(function () {
  /* Parámetros 2026 (hoja «Parámetros»): actualizar en enero con el nuevo decreto */
  const P = { smmlv: 1750905, aux: 249095, horasMes: 180, salud: 0.04, pension: 0.04, hed: 1.25, hen: 1.75, rn: 0.35, df: 0.9 };
  const NOM = { per: null, E: [], N: [], D: [], PERS: [], DESP: [], vista: 'liq' };
  const TIPOS = {
    'Incapacidad (días)': 'info', 'Licencia remunerada (días)': 'info', 'Vacaciones (días)': 'info', 'Permiso remunerado (horas)': 'info',
    'Licencia no remunerada (días)': 'resta_dias', 'Ausencia injustificada (días)': 'resta_dias', 'Permiso no remunerado (horas)': 'resta_horas',
    'Horas extra diurnas': 'hed', 'Horas extra nocturnas': 'hen', 'Recargo nocturno (horas)': 'rn', 'Dominical o festivo (horas)': 'df',
    'Otro devengo': 'dev', 'Prima de servicios (pagada en nómina)': 'dev', 'Vacaciones compensadas en dinero (pagadas)': 'dev',
    'Anticipo entregado': 'desc', 'Otro descuento': 'desc',
    'Prima de servicios (pendiente)': 'pend', 'Deuda de AMI SALUD con el empleado': 'pend', 'Vacaciones pendientes (días)': 'pend', 'Vacaciones compensadas en dinero (pendiente)': 'pend'
  };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const perTxt = p => /^\d{4}-\d{2}$/.test(p) ? MESES[+p.slice(5) - 1] + ' de ' + p.slice(0, 4) : p;
  const $$ = n => '$' + Math.round(+n || 0).toLocaleString('es-CO');
  const r0 = n => Math.round(+n || 0);
  const CSS = `.nmm .nm-hero{background:linear-gradient(135deg,#1b4f72,#13a37f);color:#fff;border-radius:18px;padding:18px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.nmm .nm-hero h2{margin:0}.nmm .nm-hero p{margin:4px 0 0;opacity:.92}.nmm .nm-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.nmm .nm-tabs button{border:1px solid #cfe3dd;background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}.nmm .nm-tabs button.on{background:#1b4f72;color:#fff;border-color:#1b4f72}
.nmm table td,.nmm table th{font-size:13px}.nmm .nm-scroll{overflow:auto}.nmm .nm-pend{background:#fef5e7;border-radius:10px;padding:8px 10px;margin:6px 0;font-size:13px}
.nmm .nm-dd{border-left:5px solid var(--s);background:#fff;border-radius:12px;padding:10px 12px;margin:8px 0;box-shadow:0 1px 3px #0001}`;
  function base() {
    const s = $('t-nomina'); if (!s || s.dataset.ok) return; s.dataset.ok = '1'; s.classList.add('nmm');
    document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');
    const h = hoyISO(); NOM.per = h.slice(0, 7);
    s.innerHTML = '<div class="nm-hero"><div><h2>💰 Nómina</h2><p>Salario mínimo + bonificación no salarial para que cada quien reciba libre lo acordado. Las deudas del personal solo se descuentan si gerencia lo autoriza.</p></div>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label style="color:#fff;margin:0">Periodo</label><input type="month" id="nmPer" value="' + NOM.per + '" style="width:auto;background:#fff"></div></div>' +
      '<div class="nm-tabs" id="nmTabs"></div><div id="nmCuerpo"></div>';
    $('nmPer').onchange = e => { NOM.per = e.target.value || NOM.per; cargar(); };
  }
  function tabs() {
    const T = [['liq', '🧮 Liquidación del mes'], ['nov', '📝 Novedades'], ['deu', '💊 Deudas del personal'], ['emp', '👥 Empleados'], ['desp', '🧾 Desprendibles']];
    $('nmTabs').innerHTML = T.map(t => '<button data-nmv="' + t[0] + '" class="' + (NOM.vista === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('');
    document.querySelectorAll('[data-nmv]').forEach(b => b.onclick = () => { NOM.vista = b.dataset.nmv; pintar(); });
  }
  async function cargar() {
    $('nmCuerpo').innerHTML = '<p class="muted">Cargando…</p>';
    const [e, n, d, p, ds] = await Promise.all([sb.from('nom_empleados').select('*').order('id'), sb.from('nom_novedades').select('*').order('fecha', { ascending: false }).limit(1000), sb.from('nom_deudas').select('*').order('fecha', { ascending: false }).limit(500),
      sb.from('personal').select('id,nombre,rol,activo').eq('activo', true).order('nombre'), sb.from('desprendibles').select('id,personal_id,empleado_id,periodo,neto,creado').eq('periodo', NOM.per)]);
    NOM.AUT = {}; try { const { data } = await sb.from('nom_autoriza').select('id,deuda_id,cuotas,valor_cuota,desde').eq('vigente', true).limit(1000); (data || []).forEach(a => { NOM.AUT[a.deuda_id] = a; }); } catch (x) {}
    if (e.error) { $('nmCuerpo').innerHTML = '<div class="aviso mal">Solo gerencia puede ver la nómina. (' + esc(e.error.message) + ')</div>'; return; }
    NOM.E = e.data || []; NOM.N = n.data || []; NOM.D = d.data || []; NOM.PERS = p.data || []; NOM.DESP = ds.data || [];
    pintar();
  }
  function pintar() { tabs(); ({ liq: pLiq, nov: pNov, deu: pDeu, emp: pEmp, desp: pDesp })[NOM.vista](); }
  window.nomCargar = () => { base(); cargar(); };

  /* ---------- Cálculo ---------- */
  const saldo = d => Math.max(0, (+d.valor || 0) - (+d.abonado || 0));
  function liquidar(e, per) {
    const nov = NOM.N.filter(x => x.empleado === e.id && x.periodo === per), suma = t => nov.filter(x => TIPOS[x.tipo] === t).reduce((s, x) => s + (+x.cantidad || 0), 0), sumaV = t => nov.filter(x => TIPOS[x.tipo] === t);
    const medio = /medio/i.test(e.jornada || ''), horasMes = medio ? P.horasMes / 2 : P.horasMes, horasDia = horasMes / 30;
    const deudas = NOM.D.filter(d => d.empleado === e.id && d.estado === 'PENDIENTE' && d.autorizado && d.autorizado_periodo === per && saldo(d) > 0).map(d => ({ d, v: Math.min(+d.cuota || saldo(d), saldo(d)) }));
    const lin = [];
    let dev = 0, ded = 0;
    if (e.vinculacion === 'SERVICIOS') {
      const hon = +e.honorarios || 0; lin.push({ c: 'Honorarios del mes', t: 'dev', v: hon }); dev += hon;
      sumaV('dev').forEach(x => { lin.push({ c: x.tipo + (x.nota ? ' · ' + x.nota : ''), t: 'dev', v: +x.valor || 0 }); dev += +x.valor || 0; });
      sumaV('desc').forEach(x => { lin.push({ c: x.tipo + (x.nota ? ' · ' + x.nota : ''), t: 'ded', v: +x.valor || 0 }); ded += +x.valor || 0; });
      deudas.forEach(z => { lin.push({ c: 'Descuento autorizado · ' + z.d.concepto, t: 'ded', v: z.v }); ded += z.v; });
      lin.push({ c: /sin planilla|no se (le )?paga/i.test(e.cotizante || '') ? 'Valor libre acordado: AMI SALUD ya no le paga seguridad social por planilla' : 'Contratista: paga su propia seguridad social (planilla)', t: 'info' });
    } else {
      const diasMenos = suma('resta_dias') + suma('resta_horas') / horasDia, dias = Math.max(0, Math.round((30 - diasMenos) * 100) / 100);
      const sal = +e.salario || 0, hora = sal / horasMes, basico = r0(sal * dias / 30), bono = r0((+e.bonificacion || 0) * dias / 30), aux = e.aux_transporte ? r0(P.aux * dias / 30) : 0;
      lin.push({ c: 'Salario básico (' + dias + ' días)', t: 'dev', v: basico }); dev += basico;
      if (aux) { lin.push({ c: 'Auxilio de transporte', t: 'dev', v: aux }); dev += aux; }
      if (bono) { lin.push({ c: 'Bonificación no salarial', t: 'dev', v: bono }); dev += bono; }
      let extras = 0;
      [['hed', P.hed, 'Horas extra diurnas'], ['hen', P.hen, 'Horas extra nocturnas'], ['rn', P.rn, 'Recargo nocturno'], ['df', P.df, 'Recargo dominical o festivo']].forEach(([k, f, n]) => { const h = suma(k); if (h) { const v = r0(h * hora * f); extras += v; lin.push({ c: n + ' (' + h + ' h)', t: 'dev', v }); } });
      dev += extras;
      sumaV('dev').forEach(x => { lin.push({ c: x.tipo + (x.nota ? ' · ' + x.nota : ''), t: 'dev', v: +x.valor || 0 }); dev += +x.valor || 0; });
      const ibc = basico + extras, s = r0(ibc * P.salud), pe = r0(ibc * P.pension), fs = ibc >= 4 * P.smmlv ? r0(ibc * 0.01) : 0;
      lin.push({ c: 'Salud (4 %)', t: 'ded', v: s }); lin.push({ c: 'Pensión (4 %)', t: 'ded', v: pe }); ded += s + pe;
      if (fs) { lin.push({ c: 'Fondo de solidaridad pensional (1 %)', t: 'ded', v: fs }); ded += fs; }
      sumaV('desc').forEach(x => { lin.push({ c: x.tipo + (x.nota ? ' · ' + x.nota : ''), t: 'ded', v: +x.valor || 0 }); ded += +x.valor || 0; });
      deudas.forEach(z => { lin.push({ c: 'Descuento autorizado · ' + z.d.concepto, t: 'ded', v: z.v }); ded += z.v; });
      nov.filter(x => TIPOS[x.tipo] === 'info' || TIPOS[x.tipo] === 'resta_dias' || TIPOS[x.tipo] === 'resta_horas').forEach(x => lin.push({ c: x.tipo + ': ' + (x.cantidad || '') + (x.nota ? ' · ' + x.nota : ''), t: 'info' }));
    }
    const sinAut = NOM.D.filter(d => d.empleado === e.id && d.estado === 'PENDIENTE' && saldo(d) > 0 && !(d.autorizado && d.autorizado_periodo === per));
    return { e, lin, dev: r0(dev), ded: r0(ded), neto: r0(dev - ded), sinAut, nov };
  }

  /* ---------- Liquidación ---------- */
  function pLiq() {
    const A = NOM.E.filter(e => e.activo), L = A.map(e => liquidar(e, NOM.per));
    const lab = L.filter(x => x.e.vinculacion === 'LABORAL'), ser = L.filter(x => x.e.vinculacion === 'SERVICIOS');
    const tot = a => a.reduce((s, x) => s + x.neto, 0);
    const fila = x => { const ya = NOM.DESP.some(d => d.empleado_id === x.e.id); const libre = x.e.libre_acordado ? +x.e.libre_acordado : null, dif = libre != null && x.e.vinculacion === 'LABORAL' ? x.neto - libre : 0;
      return '<tr><td><b>' + esc(x.e.nombre) + '</b><br><span class="muted">' + esc(x.e.cargo || '') + '</span></td><td class="der">' + $$(x.dev) + '</td><td class="der">' + $$(x.ded) + '</td><td class="der"><b>' + $$(x.neto) + '</b>' + (libre != null && x.e.vinculacion === 'LABORAL' ? '<br><span class="muted" style="font-size:11px">acordado ' + $$(libre) + (Math.abs(dif) > 1 ? ' · <b style="color:' + (dif < 0 ? '#c0392b' : '#b9770e') + '">' + (dif > 0 ? '+' : '') + $$(dif).replace('$-', '-$') + '</b>' : ' ✔') + '</span>' : '') + '</td>' +
        '<td>' + (x.sinAut.length ? '<span class="est PENDIENTE" title="No se descuentan sin su autorización">💊 ' + x.sinAut.length + ' deuda(s) sin autorizar · ' + $$(x.sinAut.reduce((s, d) => s + saldo(d), 0)) + '</span> ' : '') + (ya ? '<span class="est COPIADA">🧾 generado</span>' : '') + '</td><td><button class="btn sec peq" data-nmver="' + x.e.id + '">Ver desprendible</button></td></tr>'; };
    $('nmCuerpo').innerHTML = '<div class="kpis">' + [['👥', 'Empleados (laboral)', lab.length], ['🤝', 'Contratistas', ser.length], ['💵', 'Neto nómina laboral', $$(tot(lab))], ['💵', 'Neto contratistas', $$(tot(ser))]].map(k => '<div class="kpi2"><i>' + k[0] + '</i><span>' + k[1] + '</span><b>' + k[2] + '</b></div>').join('') + '</div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">🧮 Liquidación de ' + perTxt(NOM.per) + '</h3><button class="btn" id="nmGen">🧾 Generar desprendibles de ' + perTxt(NOM.per) + '</button></div>' +
      '<p class="muted" style="font-size:13px;margin:6px 0">Laboral: salario (mínimo) + bonificación no salarial − salud 4 % − pensión 4 % = valor libre acordado. Las novedades del mes (horas extra, licencias no remuneradas, anticipos) ajustan el valor. Generar no envía nada: cada quien lo ve en «Mi espacio».</p>' +
      '<h4 style="margin:10px 0 4px">Empleados con contrato laboral</h4><div class="nm-scroll"><table><tr><th>Empleado</th><th class="der">Devengado</th><th class="der">Deducciones</th><th class="der">Neto a pagar</th><th>Alertas</th><th></th></tr>' + lab.map(fila).join('') + '</table></div>' +
      '<h4 style="margin:14px 0 4px">Contratistas (prestación de servicios)</h4><div class="nm-scroll"><table><tr><th>Contratista</th><th class="der">Honorarios y otros</th><th class="der">Descuentos</th><th class="der">Neto</th><th>Alertas</th><th></th></tr>' + ser.map(fila).join('') + '</table></div></div>' +
      pendientes();
    document.querySelectorAll('[data-nmver]').forEach(b => b.onclick = () => { const x = liquidar(NOM.E.find(e => e.id === b.dataset.nmver), NOM.per); imprimir(armarDesp(x), false); });
    $('nmGen').onclick = generar;
  }
  function pendientes() {
    const L = NOM.N.filter(x => TIPOS[x.tipo] === 'pend');
    if (!L.length) return '';
    return '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">📌 Pendientes con el personal (no entran solos a la nómina)</h3><p class="muted" style="font-size:13px;margin:0 0 6px">Primas, vacaciones y deudas de AMI SALUD con empleados. Cuando se paguen dentro de la nómina, regístrelo como novedad «Prima de servicios (pagada en nómina)» u «Otro devengo».</p>' +
      L.map(x => { const e = NOM.E.find(y => y.id === x.empleado) || {}; return '<div class="nm-pend"><b>' + esc(e.nombre || x.empleado) + '</b> · ' + esc(x.tipo) + (x.valor ? ' · <b>' + $$(x.valor) + '</b>' : '') + (x.cantidad ? ' · ' + x.cantidad + (/días/.test(x.tipo) ? ' días' : '') : '') + ' <span class="muted">(' + esc(perTxt(String(x.periodo))) + ')</span>' + (x.nota ? '<br><span class="muted">' + esc(x.nota) + '</span>' : '') + '</div>'; }).join('') + '</div>';
  }
  function armarDesp(x) {
    return { periodo: NOM.per, devengado: x.dev, deducciones: x.ded, neto: x.neto,
      detalle: { empleado: x.e.nombre, documento: x.e.documento, cargo: x.e.cargo, vinculacion: x.e.vinculacion, salario: x.e.vinculacion === 'LABORAL' ? +x.e.salario : null, honorarios: x.e.vinculacion === 'SERVICIOS' ? +x.e.honorarios : null, eps: x.e.eps, pension: x.e.pension,
        lineas: x.lin.map(l => ({ concepto: l.c, tipo: l.t, valor: l.v == null ? null : r0(l.v) })), generado: new Date().toISOString(), por: YO.nombre } };
  }
  async function generar() {
    const A = NOM.E.filter(e => e.activo), L = A.map(e => liquidar(e, NOM.per));
    const sinU = A.filter(e => !e.personal_id).map(e => e.nombre.split(' ')[0]);
    if (!confirm('¿Generar los desprendibles de ' + perTxt(NOM.per) + ' para ' + A.length + ' personas?\n\n• Si ya existían para este mes, se reemplazan.\n• No se envía nada a nadie: cada quien lo ve en «Mi espacio».' + (sinU.length ? '\n• ' + sinU.length + ' aún no tienen usuario en la app (' + sinU.join(', ') + '): lo verán cuando gerencia les cree el acceso y los enlace en «Empleados».' : ''))) return;
    $('nmGen').disabled = true;
    const ids = A.map(e => e.id), pids = A.map(e => e.personal_id).filter(Boolean);
    let r = await sb.from('desprendibles').delete().eq('periodo', NOM.per).in('empleado_id', ids);
    if (!r.error && pids.length) r = await sb.from('desprendibles').delete().eq('periodo', NOM.per).in('personal_id', pids);
    if (r.error) { $('nmGen').disabled = false; return toast('No se pudo: ' + r.error.message); }
    const filas = L.map(x => Object.assign(armarDesp(x), { empleado_id: x.e.id, personal_id: x.e.personal_id || null }));
    const { error } = await sb.from('desprendibles').insert(filas);
    $('nmGen').disabled = false;
    if (error) return toast('No se generaron: ' + error.message);
    sb.from('bitacora').insert({ usuario: YO.nombre, accion: 'NOMINA DESPRENDIBLES ' + NOM.per, tabla: 'desprendibles', registro: String(filas.length) });
    toast('✔ ' + filas.length + ' desprendibles de ' + perTxt(NOM.per) + ' generados. No se envió nada.', 6000); cargar();
  }

  /* ---------- Novedades ---------- */
  function pNov() {
    const L = NOM.N.filter(x => x.periodo === NOM.per), act = NOM.E.filter(e => e.activo);
    $('nmCuerpo').innerHTML = '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">📝 Registrar novedad de ' + perTxt(NOM.per) + '</h3><div class="grid g3"><div><label>Empleado</label><select id="nvE">' + act.map(e => '<option value="' + e.id + '">' + esc(e.nombre) + '</option>').join('') + '</select></div>' +
      '<div><label>Tipo</label><select id="nvT">' + Object.keys(TIPOS).map(t => '<option>' + t + '</option>').join('') + '</select></div><div><label>Fecha</label><input type="date" id="nvF" value="' + hoyISO() + '"></div>' +
      '<div><label>Cantidad (días u horas)</label><input type="number" step="0.5" min="0" id="nvC"></div><div><label>Valor ($)</label><input type="number" min="0" id="nvV"></div><div><label>Nota</label><input id="nvN" maxlength="300" placeholder="Ej.: incapacidad N.º, motivo"></div></div>' +
      '<p class="muted" id="nvAyuda" style="font-size:12px;margin:6px 0 0"></p><div style="margin-top:8px"><button class="btn" id="nvOk">Guardar novedad</button></div><div id="nvMsg"></div></div>' +
      '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">Novedades de ' + perTxt(NOM.per) + ' (' + L.length + ')</h3>' + (L.length ? '<div class="nm-scroll"><table><tr><th>Fecha</th><th>Empleado</th><th>Tipo</th><th class="der">Cant.</th><th class="der">Valor</th><th>Nota</th><th></th></tr>' + L.map(x => '<tr><td>' + esc(String(x.fecha || '').split('-').reverse().join('/')) + '</td><td>' + esc((NOM.E.find(e => e.id === x.empleado) || {}).nombre || x.empleado) + '</td><td>' + esc(x.tipo) + '</td><td class="der">' + (x.cantidad == null ? '' : x.cantidad) + '</td><td class="der">' + (x.valor == null ? '' : $$(x.valor)) + '</td><td class="muted">' + esc(x.nota || '') + '</td><td><button class="btn sec peq" data-nvb="' + x.id + '">Quitar</button></td></tr>').join('') + '</table></div>' : '<p class="muted">Sin novedades este mes.</p>') + '</div>';
    const ayuda = () => { const t = TIPOS[$('nvT').value]; $('nvAyuda').textContent = { info: 'Solo informativa: no cambia el valor (se paga normal) y queda en el desprendible.', resta_dias: 'Descuenta esos días del salario y la bonificación.', resta_horas: 'Descuenta esas horas del salario.', hed: 'Se paga cada hora × 1,25.', hen: 'Se paga cada hora × 1,75.', rn: 'Recargo del 35 % por hora.', df: 'Recargo del 90 % por hora.', dev: 'Se suma al pago (escriba el valor).', desc: 'Se descuenta del pago (escriba el valor).', pend: 'Queda como pendiente con el empleado; no entra sola a la nómina.' }[t] || ''; };
    $('nvT').onchange = ayuda; ayuda();
    $('nvOk').onclick = async () => {
      const t = $('nvT').value, k = TIPOS[t], c = $('nvC').value === '' ? null : +$('nvC').value, v = $('nvV').value === '' ? null : +$('nvV').value;
      if (['dev', 'desc'].indexOf(k) >= 0 && !v) return msg('nvMsg', 'Escriba el valor.', 'mal');
      if (['resta_dias', 'resta_horas', 'hed', 'hen', 'rn', 'df'].indexOf(k) >= 0 && !c) return msg('nvMsg', 'Escriba la cantidad.', 'mal');
      const { error } = await sb.from('nom_novedades').insert({ periodo: NOM.per, fecha: $('nvF').value || null, empleado: $('nvE').value, tipo: t, cantidad: c, valor: v, nota: $('nvN').value.trim() || null, por: YO.nombre, origen: 'APP' });
      if (error) return msg('nvMsg', 'No se guardó: ' + esc(error.message), 'mal'); toast('✔ Novedad guardada'); cargar();
    };
    document.querySelectorAll('[data-nvb]').forEach(b => b.onclick = async () => { if (!confirm('¿Quitar esta novedad?')) return; await sb.from('nom_novedades').delete().eq('id', b.dataset.nvb); cargar(); });
  }

  /* ---------- Deudas del personal ---------- */
  function pDeu() {
    const act = NOM.E.filter(e => e.activo), P0 = NOM.D.filter(d => d.estado === 'PENDIENTE' && saldo(d) > 0), H = NOM.D.filter(d => !(d.estado === 'PENDIENTE' && saldo(d) > 0));
    const nom = id => (NOM.E.find(e => e.id === id) || {}).nombre || id;
    $('nmCuerpo').innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">💊 Deudas del personal (medicamentos, procedimientos, préstamos)</h3><p class="muted" style="font-size:13px;margin:0 0 8px"><b>Nada se descuenta de la nómina sin su autorización.</b> Para descontar, toque «Autorizar descuento» y diga cuánto y en qué mes.</p>' +
      '<div class="grid g3"><div><label>Empleado</label><select id="dvE">' + act.map(e => '<option value="' + e.id + '">' + esc(e.nombre) + '</option>').join('') + '</select></div><div><label>Tipo</label><select id="dvT">' + ['Medicamentos', 'Procedimientos', 'Laboratorio', 'Préstamo', 'Anticipo', 'Otro'].map(t => '<option>' + t + '</option>').join('') + '</select></div><div><label>Valor</label><input type="number" min="1" id="dvV"></div>' +
      '<div style="grid-column:span 2"><label>Concepto</label><input id="dvC" maxlength="200" placeholder="Ej.: Losartán 50 mg x 30, factura 1234"></div><div><label>Fecha</label><input type="date" id="dvF" value="' + hoyISO() + '"></div></div><div style="margin-top:8px"><button class="btn" id="dvOk">Registrar deuda</button></div><div id="dvMsg"></div></div>' +
      '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">Pendientes (' + P0.length + ' · ' + $$(P0.reduce((s, d) => s + saldo(d), 0)) + ')</h3>' + (P0.length ? P0.map(d => '<div class="nm-dd" style="--s:' + (d.autorizado ? '#13a37f' : '#e08a1e') + '"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + esc(nom(d.empleado)) + '</b><b>' + $$(saldo(d)) + '</b></div><div class="muted" style="font-size:13px">' + esc(d.tipo) + ' · ' + esc(d.concepto) + ' · ' + esc(String(d.fecha).split('-').reverse().join('/')) + (+d.abonado ? ' · abonado ' + $$(d.abonado) + ' de ' + $$(d.valor) : '') + '</div>' +
        '<div style="font-size:13px;margin-top:4px">' + (d.autorizado ? '✅ Autorizado: descontar <b>' + $$(d.cuota || saldo(d)) + '</b> en ' + esc(perTxt(d.autorizado_periodo || '')) + ' (' + esc(d.autorizado_por || '') + ')' : '⏸ <b>Sin autorización:</b> no se descuenta') + '<br>' + (NOM.AUT[d.id] ? '✍️ <b style="color:#13a37f">Firmada por la persona:</b> ' + NOM.AUT[d.id].cuotas + ' cuota(s) de ' + $$(NOM.AUT[d.id].valor_cuota) + ' desde ' + esc(perTxt(NOM.AUT[d.id].desde)) + ' <button class="btn sec peq" data-dvf="' + d.id + '">Ver firma</button>' : '✍️ <b style="color:#c0392b">Falta la firma de la persona</b>') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + (d.autorizado ? '<button class="btn sec peq" data-dvq="' + d.id + '">Quitar autorización</button><button class="btn peq" data-dvd="' + d.id + '">✓ Ya se descontó en nómina</button>' : '<button class="btn peq" data-dva="' + d.id + '">Autorizar descuento</button>') + '<button class="btn sec peq" data-dvab="' + d.id + '">Registrar abono (pagó aparte)</button><button class="btn sec peq" data-dvx="' + d.id + '">Anular</button></div></div>').join('') : '<p class="muted">Nadie debe nada.</p>') + '</div>' +
      (H.length ? '<div class="card"><h3 style="margin:0 0 6px;color:var(--v)">Historial</h3><table><tr><th>Empleado</th><th>Concepto</th><th class="der">Valor</th><th>Estado</th></tr>' + H.slice(0, 50).map(d => '<tr><td>' + esc(nom(d.empleado)) + '</td><td>' + esc(d.concepto) + '</td><td class="der">' + $$(d.valor) + '</td><td>' + esc(d.estado) + '</td></tr>').join('') + '</table></div>' : '');
    const D = id => NOM.D.find(d => d.id == id);
    $('dvOk').onclick = async () => { const v = +$('dvV').value, c = $('dvC').value.trim(); if (!v || c.length < 3) return msg('dvMsg', 'Escriba el valor y el concepto.', 'mal');
      const { error } = await sb.from('nom_deudas').insert({ empleado: $('dvE').value, tipo: $('dvT').value, valor: v, concepto: c, fecha: $('dvF').value || hoyISO(), por: YO.nombre }); if (error) return msg('dvMsg', 'No se guardó: ' + esc(error.message), 'mal'); toast('✔ Deuda registrada (no se descuenta hasta que la autorice)'); cargar(); };
    document.querySelectorAll('[data-dva]').forEach(b => b.onclick = async () => { const d = D(b.dataset.dva), au = NOM.AUT[d.id], em = NOM.E.find(e => e.id === d.empleado) || {}; if (!au && !confirm('La persona todavía NO ha firmado la autorización de este descuento. La ley pide su firma para cada crédito. ¿Seguir de todas formas?')) return; const cu = prompt('¿Cuánto descontar de la nómina de ' + perTxt(NOM.per) + '? (saldo ' + $$(saldo(d)) + ')', String(r0(au ? Math.min(saldo(d), +au.valor_cuota) : saldo(d)))); if (cu === null) return; const v = Math.min(saldo(d), +String(cu).replace(/\D/g, '') || 0); if (!v) return; const ya = NOM.D.filter(z => z.empleado === d.empleado && z.id !== d.id && z.estado === 'PENDIENTE' && z.autorizado && z.autorizado_periodo === NOM.per).reduce((s, z) => s + Math.min(+z.cuota || saldo(z), saldo(z)), 0); if (em.vinculacion !== 'SERVICIOS' && v + ya > (+em.bonificacion || 0) && !confirm('Ojo: los descuentos de este mes (' + $$(v + ya) + ') pasan de la bonificación (' + $$(em.bonificacion) + ') y tocarían el salario mínimo. ¿Seguir de todas formas?')) return;
      const { error } = await sb.from('nom_deudas').update({ autorizado: true, cuota: v, autorizado_periodo: NOM.per, autorizado_por: YO.nombre, autorizado_en: new Date().toISOString() }).eq('id', d.id); toast(error ? 'No se pudo: ' + error.message : '✔ Autorizado: se descuentan ' + $$(v) + ' en ' + perTxt(NOM.per)); cargar(); });
    document.querySelectorAll('[data-dvf]').forEach(b => b.onclick = () => window.autAbrir && window.autAbrir(+b.dataset.dvf));
    document.querySelectorAll('[data-dvq]').forEach(b => b.onclick = async () => { await sb.from('nom_deudas').update({ autorizado: false, cuota: null, autorizado_periodo: null }).eq('id', b.dataset.dvq); cargar(); });
    document.querySelectorAll('[data-dvd]').forEach(b => b.onclick = async () => { const d = D(b.dataset.dvd), v = Math.min(saldo(d), +d.cuota || saldo(d)), ab = (+d.abonado || 0) + v;
      if (!confirm('¿Confirmar que en la nómina de ' + perTxt(d.autorizado_periodo || NOM.per) + ' se descontaron ' + $$(v) + '?')) return;
      await sb.from('nom_deudas').update({ abonado: ab, autorizado: false, cuota: null, autorizado_periodo: null, estado: ab >= +d.valor ? 'PAGADA' : 'PENDIENTE', nota: ((d.nota ? d.nota + ' | ' : '') + 'Descontado ' + $$(v) + ' en nómina ' + (d.autorizado_periodo || NOM.per)).slice(0, 900) }).eq('id', d.id); cargar(); });
    document.querySelectorAll('[data-dvab]').forEach(b => b.onclick = async () => { const d = D(b.dataset.dvab), x = prompt('¿Cuánto abonó (pagó aparte, no por nómina)?', ''); if (!x) return; const v = Math.min(saldo(d), +String(x).replace(/\D/g, '') || 0); if (!v) return; const ab = (+d.abonado || 0) + v;
      await sb.from('nom_deudas').update({ abonado: ab, estado: ab >= +d.valor ? 'PAGADA' : 'PENDIENTE', nota: ((d.nota ? d.nota + ' | ' : '') + 'Abono ' + $$(v) + ' ' + hoyISO()).slice(0, 900) }).eq('id', d.id); cargar(); });
    document.querySelectorAll('[data-dvx]').forEach(b => b.onclick = async () => { if (!confirm('¿Anular esta deuda?')) return; await sb.from('nom_deudas').update({ estado: 'ANULADA', autorizado: false }).eq('id', b.dataset.dvx); cargar(); });
  }

  /* ---------- Empleados ---------- */
  function pEmp() {
    $('nmCuerpo').innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">👥 Empleados y contratistas</h3><button class="btn sec peq" id="emN">+ Agregar</button></div><p class="muted" style="font-size:13px;margin:6px 0">Base cargada de la hoja «Talento Humano y Nómina» (11 dic 2026). «Usuario de la app» enlaza a la persona para que vea su desprendible en «Mi espacio».</p>' +
      '<div class="nm-scroll"><table><tr><th>ID</th><th>Nombre</th><th>Vinculación</th><th class="der">Salario / honorarios</th><th class="der">Bonificación</th><th class="der">Libre acordado</th><th>Usuario de la app</th><th></th></tr>' + NOM.E.map(e => '<tr' + (e.activo ? '' : ' style="opacity:.5"') + '><td>' + esc(e.id) + '</td><td><b>' + esc(e.nombre) + '</b>' + (e.activo ? '' : ' <span style="background:#fdecea;color:#c0392b;border-radius:8px;padding:1px 7px;font-size:11px;font-weight:800">RETIRADO(A)</span>') + '<br><span class="muted">' + esc(e.cargo || '') + (e.jornada ? ' · ' + esc(e.jornada) : '') + '</span></td><td>' + (e.vinculacion === 'LABORAL' ? 'Laboral' : 'Servicios') + '</td><td class="der">' + $$(e.vinculacion === 'LABORAL' ? e.salario : e.honorarios) + '</td><td class="der">' + (e.vinculacion === 'LABORAL' ? $$(e.bonificacion) : '—') + '</td><td class="der">' + (e.libre_acordado ? $$(e.libre_acordado) : '—') + '</td><td>' + esc((NOM.PERS.find(p => p.id === e.personal_id) || {}).nombre || '—') + '</td><td><button class="btn sec peq" data-eme="' + esc(e.id) + '">Editar</button></td></tr>').join('') + '</table></div><div id="emForm"></div></div>';
    $('emN').onclick = () => formEmp(null);
    document.querySelectorAll('[data-eme]').forEach(b => b.onclick = () => formEmp(NOM.E.find(e => e.id === b.dataset.eme)));
  }
  function formEmp(e) {
    const nuevo = !e; e = e || { vinculacion: 'LABORAL', salario: P.smmlv, bonificacion: 0, honorarios: 0, activo: true, jornada: 'Tiempo completo' };
    const sig = 'E' + ('00' + (Math.max(0, ...NOM.E.map(x => +String(x.id).replace(/\D/g, '') || 0)) + 1)).slice(-3);
    $('emForm').innerHTML = '<div class="card" style="background:#f6faf9;margin-top:10px"><div class="grid g3"><div><label>ID</label><input id="efI" value="' + esc(e.id || sig) + '"' + (nuevo ? '' : ' disabled') + '></div><div style="grid-column:span 2"><label>Nombre completo</label><input id="efN" value="' + esc(e.nombre || '') + '"></div>' +
      '<div><label>Documento</label><input id="efD" value="' + esc(e.documento || '') + '"></div><div><label>Cargo</label><input id="efC" value="' + esc(e.cargo || '') + '"></div><div><label>Vinculación</label><select id="efV"><option value="LABORAL"' + (e.vinculacion === 'LABORAL' ? ' selected' : '') + '>Laboral (contrato de trabajo)</option><option value="SERVICIOS"' + (e.vinculacion === 'SERVICIOS' ? ' selected' : '') + '>Prestación de servicios</option></select></div>' +
      '<div><label>Jornada</label><input id="efJ" value="' + esc(e.jornada || '') + '" placeholder="Tiempo completo / Medio tiempo"></div><div><label>Salario básico</label><input type="number" id="efS" value="' + (+e.salario || 0) + '"></div><div><label>Valor libre acordado</label><input type="number" id="efL" value="' + (e.libre_acordado == null ? '' : +e.libre_acordado) + '"></div>' +
      '<div><label>Bonificación no salarial</label><div style="display:flex;gap:6px"><input type="number" id="efB" value="' + (+e.bonificacion || 0) + '"><button class="btn sec peq" id="efCalc" type="button" title="Libre acordado − (salario − 8 %)">Calcular</button></div></div><div><label>Honorarios (contratistas)</label><input type="number" id="efH" value="' + (+e.honorarios || 0) + '"></div>' +
      '<div><label>Usuario de la app</label><select id="efP"><option value="">— Sin usuario —</option>' + NOM.PERS.map(p => '<option value="' + p.id + '"' + (p.id === e.personal_id ? ' selected' : '') + '>' + esc(p.nombre) + ' · ' + esc(p.rol) + '</option>').join('') + '</select></div>' +
      '<div><label>EPS</label><input id="efEps" value="' + esc(e.eps || '') + '"></div><div><label>Fondo de pensión</label><input id="efPen" value="' + esc(e.pension || '') + '"></div><div><label style="text-transform:none;display:flex;gap:6px;align-items:center;margin-top:24px"><input type="checkbox" id="efAux" style="width:auto"' + (e.aux_transporte ? ' checked' : '') + '> Auxilio de transporte</label><label style="text-transform:none;display:flex;gap:6px;align-items:center"><input type="checkbox" id="efA" style="width:auto"' + (e.activo ? ' checked' : '') + '> Activo</label></div></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="efOk">Guardar</button><button class="btn sec" id="efX">Cerrar</button></div><div id="efMsg"></div></div>';
    $('efX').onclick = () => $('emForm').innerHTML = '';
    $('efCalc').onclick = () => { const s = +$('efS').value || 0, l = +$('efL').value || 0; if (!l) return toast('Escriba el valor libre acordado.'); $('efB').value = Math.max(0, r0(l - s * (1 - P.salud - P.pension))); };
    $('efOk').onclick = async () => {
      const r = { nombre: $('efN').value.trim().toUpperCase(), documento: $('efD').value.trim() || null, cargo: $('efC').value.trim() || null, vinculacion: $('efV').value, jornada: $('efJ').value.trim() || null, salario: +$('efS').value || 0, libre_acordado: $('efL').value === '' ? null : +$('efL').value, bonificacion: +$('efB').value || 0, honorarios: +$('efH').value || 0,
        personal_id: $('efP').value ? +$('efP').value : null, eps: $('efEps').value.trim() || null, pension: $('efPen').value.trim() || null, aux_transporte: $('efAux').checked, activo: $('efA').checked, actualizado: new Date().toISOString() };
      if (r.nombre.length < 3) return msg('efMsg', 'Escriba el nombre.', 'mal');
      if (r.vinculacion === 'LABORAL' && r.salario < P.smmlv * (/medio/i.test(r.jornada || '') ? 0.5 : 1) - 1) return msg('efMsg', 'El salario no puede ser menor al mínimo (' + $$(P.smmlv) + (/medio/i.test(r.jornada || '') ? ' / 2 en medio tiempo' : '') + ').', 'mal');
      const { error } = nuevo ? await sb.from('nom_empleados').insert(Object.assign(r, { id: $('efI').value.trim().toUpperCase() })) : await sb.from('nom_empleados').update(r).eq('id', e.id);
      if (error) return msg('efMsg', 'No se guardó: ' + esc(error.message), 'mal'); toast('✔ Guardado'); cargar();
    };
  }

  /* ---------- Desprendibles generados ---------- */
  async function pDesp() {
    const { data } = await sb.from('desprendibles').select('*').order('periodo', { ascending: false }).limit(300);
    const L = data || [], pers = [...new Set(L.map(d => d.periodo))];
    $('nmCuerpo').innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">🧾 Desprendibles generados</h3><p class="muted" style="font-size:13px;margin:0 0 8px">Cada persona ve solo los suyos en «Mi espacio» (los protege la base de datos). No se envían por ningún medio.</p>' +
      (pers.length ? pers.map(p => '<h4 style="margin:10px 0 4px">' + esc(perTxt(p)) + '</h4><table><tr><th>Persona</th><th class="der">Neto</th><th>Ve en Mi espacio</th><th></th></tr>' + L.filter(d => d.periodo === p).map(d => '<tr><td>' + esc((d.detalle && d.detalle.empleado) || d.empleado_id || '') + '</td><td class="der">' + $$(d.neto) + '</td><td>' + (d.personal_id ? '✔ Sí' : '<span class="muted">sin usuario</span>') + '</td><td><button class="btn sec peq" data-dpv="' + d.id + '">Ver / imprimir</button></td></tr>').join('') + '</table>').join('') : '<p class="muted">Aún no se han generado desprendibles.</p>') + '</div>';
    document.querySelectorAll('[data-dpv]').forEach(b => b.onclick = () => imprimir(L.find(d => d.id == b.dataset.dpv), true));
  }

  /* ---------- Desprendible imprimible (sin «recibido conforme») ---------- */
  function htmlDesp(d) {
    const x = d.detalle || {}, L = Array.isArray(x.lineas) ? x.lineas : (Array.isArray(d.detalle) ? d.detalle : []);
    const dev = L.filter(l => l.tipo === 'dev'), ded = L.filter(l => l.tipo === 'ded'), inf = L.filter(l => l.tipo === 'info');
    const tab = (t, a) => '<h3>' + t + '</h3><table>' + a.map(l => '<tr><td>' + esc(l.concepto) + '</td><td class="d">' + $$(l.valor) + '</td></tr>').join('') + '</table>';
    const logo = location.origin + location.pathname.replace(/[^/]*$/, '') + 'icono-192.png';
    return '<div class="dp"><div class="cab"><img src="' + logo + '" alt=""><div><b>AMI SALUD I.P.S. S.A.S.</b><br>NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas</div><div class="r">USO INSTITUCIONAL<br><b>' + (x.vinculacion === 'SERVICIOS' ? 'Liquidación de honorarios' : 'Desprendible de nómina') + '</b><br>' + esc(perTxt(d.periodo)) + '</div></div>' +
      '<table class="dat"><tr><th>Nombre</th><td>' + esc(x.empleado || '') + '</td><th>Documento</th><td>' + esc(x.documento || '—') + '</td></tr><tr><th>Cargo</th><td>' + esc(x.cargo || '') + '</td><th>' + (x.vinculacion === 'SERVICIOS' ? 'Honorarios' : 'Salario básico') + '</th><td>' + $$(x.vinculacion === 'SERVICIOS' ? x.honorarios : x.salario) + '</td></tr>' + (x.vinculacion === 'SERVICIOS' ? '' : '<tr><th>EPS</th><td>' + esc(x.eps || '—') + '</td><th>Pensión</th><td>' + esc(x.pension || '—') + '</td></tr>') + '</table>' +
      tab('Devengado', dev) + '<p class="t">Total devengado: <b>' + $$(d.devengado) + '</b></p>' + tab('Deducciones', ded) + '<p class="t">Total deducciones: <b>' + $$(d.deducciones) + '</b></p>' +
      '<div class="neto">NETO A PAGAR: ' + $$(d.neto) + '</div>' + (inf.length ? '<h3>Novedades del mes</h3><ul>' + inf.map(l => '<li>' + esc(l.concepto) + '</li>').join('') + '</ul>' : '') +
      '<p class="pie">Generado por AMI SALUD 360 el ' + esc(String(x.generado || d.creado || '').slice(0, 10).split('-').reverse().join('/')) + '. Gerencia: Edwin Rivera Pérez · 350 344 2907 · 322 906 5743 · amisaludips.com</p></div>';
  }
  const CSS_DP = 'body{font-family:system-ui,Arial;color:#18322c;margin:0;padding:18px}.dp{max-width:720px;margin:auto}.cab{display:flex;gap:12px;align-items:center;border-bottom:3px solid #0f6f5c;padding-bottom:8px}.cab img{width:54px;height:54px}.cab .r{margin-left:auto;text-align:right;font-size:13px;color:#0f6f5c}table{width:100%;border-collapse:collapse;margin:6px 0}td,th{padding:5px 6px;border-bottom:1px solid #e3ecea;font-size:13px;text-align:left}.dat th{color:#5b6f6a;width:18%}.d{text-align:right}h3{margin:14px 0 2px;color:#0f6f5c;font-size:15px}.t{text-align:right;margin:2px 0;font-size:13px}.neto{background:#0f6f5c;color:#fff;font-size:20px;font-weight:800;padding:10px 14px;border-radius:10px;text-align:right;margin-top:12px}ul{font-size:13px;margin:4px 0;padding-left:18px}.pie{font-size:11px;color:#6b7f7a;margin-top:18px;text-align:center}';
  function imprimir(d, guardado) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para ver el desprendible.');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Desprendible ' + esc(perTxt(d.periodo)) + '</title><style>' + CSS_DP + '</style></head><body>' + (guardado ? '' : '<p style="background:#fef5e7;padding:8px;border-radius:8px;font-size:13px">Vista previa (aún no generado ni visible para el empleado).</p>') + htmlDesp(d) + '<p style="text-align:center"><button onclick="print()" style="padding:10px 18px;border:0;border-radius:10px;background:#0f6f5c;color:#fff;font-weight:700">Imprimir o guardar PDF</button></p></body></html>');
    w.document.close();
  }
  window.nomImprimirDesp = imprimir;

  /* «Mi espacio»: cada quien ve sus desprendibles y los abre/imprime (la base solo le entrega los suyos) */
  const ponerMi = setInterval(() => {
    if (typeof miDesprendibles !== 'function') return; clearInterval(ponerMi);
    window.miDesprendibles = async function () {
      const { data } = await sb.from('desprendibles').select('id,periodo,devengado,deducciones,neto,detalle,creado').eq('personal_id', YO.id).order('periodo', { ascending: false }).limit(12);
      const L = data || []; $('miDespCard').classList.toggle('oculto', !L.length); if (!L.length) return;
      $('miDesp').innerHTML = '<table><tr><th>Periodo</th><th class="der">Neto</th><th></th></tr>' + L.map(x => '<tr><td>' + esc(perTxt(x.periodo)) + '</td><td class="der"><b>' + $$(x.neto) + '</b></td><td><button class="btn sec peq" data-mid="' + x.id + '">Ver</button></td></tr>').join('') + '</table>';
      document.querySelectorAll('[data-mid]').forEach(b => b.onclick = () => imprimir(L.find(x => x.id == b.dataset.mid), true));
    };
  }, 500);
})();
