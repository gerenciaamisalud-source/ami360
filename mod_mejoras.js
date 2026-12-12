/* AMI SALUD 360 Nube · HERRAMIENTAS DE GERENCIA (v44–v46, 12 dic 2026)
   Se agregan debajo del Tablero de gerencia, en pestañas:
   - 🔁 Pacientes que deben volver: controles de especialista (75–150 días) y laboratorios anuales, sin cita futura. Botón WhatsApp y marcar gestión.
   - 📈 Rentabilidad: ingreso por servicio (Manager) − liquidación al especialista o costo de laboratorio; ocupación de agendas.
         Desde aquí gerencia pone la tarifa del especialista que falte (queda guardada para todos).
   - 💳 Cobro TTP: titulares en mora con mensaje listo por WhatsApp (el envío automático sigue APAGADO).
   - 💊 Pedido y vencimientos: pedido sugerido valorizado por laboratorio y qué hacer con cada lote próximo a vencer.
   - 🌙 Cierre del día: vista previa del resumen de las 6 p. m. y botón de prueba.
   Datos: controles_pendientes, control_marcar, ger_rentabilidad, proc_liq_fijar, ttp_cobro_lista, ttp_cobro_marcar, farm_pedido, ger_cierre_dia.
   Usa del index: sb, YO, $, esc, pesos, toast, hoyISO. */
(function () {
  const MJ = { tab: 'vuelven', d: {} };
  const n = v => Number(v) || 0;
  const fec = f => f ? String(f).slice(0, 10).split('-').reverse().join('/') : '';
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const CSS = `.mj{margin-top:6px}.mj-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.mj-tabs button{border:1px solid #c9d8d4;background:#fff;border-radius:20px;padding:8px 13px;font-weight:700;cursor:pointer;font-size:13.5px}
.mj-tabs button.on{background:var(--v);color:#fff;border-color:var(--v)}.mj-t{overflow-x:auto}.mj-t table td,.mj-t table th{white-space:nowrap;font-size:13px}.mj-t td.n,.mj-t th.n{text-align:right}
.mj-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-bottom:10px}.mj-k div{background:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 1px 3px #0001}.mj-k span{display:block;font-size:12px;color:#4a5f5a}.mj-k b{font-size:20px;color:var(--v)}
.mj-p{display:inline-block;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:800;background:#eef6f3;color:#0f6f5c}.mj-p.r{background:#fdecea;color:#c0392b}.mj-p.a{background:#fef5e7;color:#b9770e}
.mj-bar{height:8px;border-radius:6px;background:#e6efed;overflow:hidden;min-width:80px}.mj-bar i{display:block;height:100%;background:#13a37f}`;
  function estilos() { if ($('mjCss')) return; const s = document.createElement('style'); s.id = 'mjCss'; s.textContent = CSS; document.head.appendChild(s); }
  const TABS = [['vuelven', '🔁 Pacientes que deben volver'], ['recompra', '💊 Recompra de medicamentos'], ['criticos', '🧪 Resultados críticos'], ['video', '🎥 Lectura por video'], ['semana', '🔮 Predicción de la semana'], ['paquetes', '🎁 Paquetes'], ['renta', '📈 Rentabilidad'], ['glosas', '🧾 Cuentas a entidades'], ['cobro', '💳 Cobro TTP'], ['pedido', '📦 Pedido y vencimientos'], ['cierre', '🌙 Cierre del día']];
  const SECC = t => /Radiolog/.test(t) ? 'RADIOLOGIA' : /Dermat|Est[ée]tica/.test(t) ? 'DERMATOLOGIA' : /Ginecol/.test(t) ? 'GINECOLOGIA' : /interna/.test(t) ? 'MEDICINA_INTERNA' : /Otorrino/.test(t) ? 'OTORRINOLARINGOLOGIA' : /laboral/.test(t) ? 'MEDICINA_LABORAL' : /general/.test(t) ? 'CONSULTA' : /Laboratorio/.test(t) ? 'LABORATORIO' : 'PROCEDIMIENTOS';
  const cel10 = c => String(c || '').replace(/\D/g, '').slice(-10);
  const wa = (cel, txt) => 'https://wa.me/57' + cel10(cel) + '?text=' + encodeURIComponent(txt);

  async function rpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw new Error(error.message); return data; }

  function montar() {
    if (!ger()) return;
    const s = $('t-tablero'); if (!s || $('mjRaiz')) return;
    estilos();
    s.insertAdjacentHTML('beforeend', '<div class="tb-l mj" id="mjRaiz"><h3 style="margin:0">🧰 Herramientas de gerencia</h3><p class="muted" style="margin:4px 0 0;font-size:12.5px">Para vender más y gastar menos: a quién llamar, qué deja cada servicio, a quién cobrar y qué pedir.</p><div class="mj-tabs" id="mjTabs">' +
      TABS.map(t => '<button data-mj="' + t[0] + '">' + t[1] + '</button>').join('') + '</div><div id="mjCuerpo"></div></div>');
    $('mjTabs').querySelectorAll('button').forEach(b => b.onclick = () => { MJ.tab = b.dataset.mj; pintar(); });
    pintar();
  }
  function pintar() {
    $('mjTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.mj === MJ.tab));
    const c = $('mjCuerpo'); c.innerHTML = '<p class="muted">Cargando…</p>';
    ({ vuelven, recompra, criticos, video, semana, paquetes, renta, glosas, cobro, pedido, cierre })[MJ.tab](c).catch(e => { c.innerHTML = '<div class="aviso mal">No se pudo cargar: ' + esc(e.message || e) + '</div>'; });
  }

  /* ---------- Pacientes que deben volver ---------- */
  async function vuelven(c) {
    MJ.grupo = MJ.grupo || '';
    const d = await rpc('controles_pendientes', { p_grupo: MJ.grupo, p_limite: 400 });
    if (d.ok === false) { c.innerHTML = '<div class="aviso">' + esc(d.error) + '</div>'; return; }
    const L = d.lista || [], G = d.grupos || [];
    const pend = L.filter(x => !x.estado || x.estado === 'PENDIENTE');
    c.innerHTML = '<div class="mj-k"><div><span>Por llamar</span><b>' + pend.length + '</b></div>' + G.slice(0, 5).map(g => '<div><span>' + esc(g.grupo) + '</span><b>' + g.n + '</b></div>').join('') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><select id="mjGr"><option value="">Todos los servicios</option>' + G.map(g => '<option' + (g.grupo === MJ.grupo ? ' selected' : '') + '>' + esc(g.grupo) + '</option>').join('') + '</select>' +
      '<span class="muted" style="font-size:12.5px">Pacientes que se atendieron con especialista hace 75–150 días (o laboratorios hace 11–14 meses) y no tienen cita. Datos del espejo de Manager.</span></div>' +
      '<div class="mj-t"><table><tr><th>Paciente</th><th>Servicio</th><th>Última vez</th><th class="n">Visitas</th><th>Gestión</th><th></th></tr>' +
      L.map((x, i) => {
        const txt = 'Hola ' + (String(x.nombre).split(/\s+/)[0] || '') + ', le saludamos de AMI SALUD IPS de Anserma, Caldas. ' + (x.grupo === 'Laboratorios (anual)' ? 'Ya va a cumplir un año de sus últimos exámenes de laboratorio; le recomendamos hacerse el chequeo anual.' : 'Hace ' + Math.round(x.dias / 30) + ' meses fue su consulta de ' + x.grupo + '; es buen momento para su control.') + ' Para agendar, escríbale a nuestra asistente al 311 362 0668 o llámenos las 24 horas al 606 347 0173.';
        return '<tr><td style="white-space:normal;min-width:180px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.documento) + (x.celular ? ' · 📱 ' + esc(x.celular) : ' · sin celular') + '</span></td><td style="white-space:normal;min-width:160px">' + esc(x.grupo) + '<br><span class="muted" style="font-size:11.5px">' + esc(x.servicio || '') + '</span></td><td>' + fec(x.ultima) + '<br><span class="muted" style="font-size:12px">hace ' + x.dias + ' días</span></td><td class="n">' + x.visitas + '</td><td>' +
          (x.estado && x.estado !== 'PENDIENTE' ? '<span class="mj-p' + (x.estado === 'AGENDADO' ? '' : ' a') + '">' + esc(x.estado.replace('_', ' ')) + '</span><br><span class="muted" style="font-size:11.5px">' + esc(x.gestion_por || '') + '</span>' : '<span class="mj-p r">Por llamar</span>') + '</td><td>' +
          (x.celular ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(x.celular, txt) + '" data-mjw="' + i + '">WhatsApp</a> ' : '') +
          '<select data-mjm="' + i + '"><option value="">Marcar…</option><option value="LLAMADO">Llamado</option><option value="AGENDADO">Agendado</option><option value="NO_CONTESTA">No contesta</option><option value="NO_DESEA">No desea</option></select></td></tr>';
      }).join('') + '</table></div>' + (L.length ? '' : '<p class="muted">No hay pacientes pendientes para este filtro.</p>');
    $('mjGr').onchange = e => { MJ.grupo = e.target.value; pintar(); };
    const marcar = async (x, est) => { await rpc('control_marcar', { p_doc: x.documento, p_grupo: x.grupo, p_ultima: x.ultima, p_estado: est, p_nota: null }); };
    c.querySelectorAll('[data-mjw]').forEach(a => a.addEventListener('click', () => { const x = L[+a.dataset.mjw]; if (!x.estado || x.estado === 'PENDIENTE') marcar(x, 'LLAMADO').catch(() => {}); }));
    c.querySelectorAll('[data-mjm]').forEach(s => s.onchange = async () => { if (!s.value) return; try { await marcar(L[+s.dataset.mjm], s.value); toast('✓ Gestión guardada'); pintar(); } catch (e) { toast(e.message); } });
  }


  /* ---------- Recompra de medicamentos ---------- */
  async function recompra(c) {
    const d = await rpc('farm_recompra', { p_dias: 7 });
    if (d.ok === false) { c.innerHTML = '<div class="aviso">' + esc(d.error) + '</div>'; return; }
    const L = d.lista || [];
    c.innerHTML = '<div class="mj-k"><div><span>Clientes que compran cada mes</span><b>' + n(d.clientes_fijos) + '</b></div><div><span>Se les acaba esta semana</span><b>' + L.length + '</b></div><div><span>Ya avisados</span><b>' + L.filter(x => x.estado).length + '</b></div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Pacientes que compran el mismo medicamento cada 20 a 45 días (ventas FVE de Manager). Se muestran los que deberían volver a comprar entre hace 5 días y los próximos 7.</p>' +
      '<div class="mj-t"><table><tr><th>Paciente</th><th>Medicamento</th><th class="n">Veces</th><th>Última compra</th><th>Le toca</th><th>Gestión</th><th></th></tr>' +
      L.map((x, i) => {
        const txt = 'Hola ' + (String(x.nombre).split(/\s+/)[0] || '') + ', le saludamos de la Droguería AMI SALUD de Anserma, Caldas. Por estos días se le estaría acabando su ' + String(x.producto).toLowerCase() + '. ¿Se lo dejamos listo para recoger o se lo enviamos a domicilio? Responda este mensaje o escríbale a nuestra asistente al 311 362 0668.';
        return '<tr><td style="white-space:normal;min-width:170px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.documento) + (x.celular ? ' · 📱 ' + esc(x.celular) : ' · sin celular') + '</span></td><td style="white-space:normal;min-width:200px">' + esc(x.producto) + '<br><span class="muted" style="font-size:11.5px">cada ' + x.intervalo + ' días · ' + n(x.cant_prom) + ' und · ' + pesos(x.valor_prom) + '</span></td><td class="n">' + x.veces + '</td><td>' + fec(x.ultima) + '</td><td><b>' + fec(x.proxima) + '</b></td><td>' + (x.estado ? '<span class="mj-p">' + esc(x.estado.replace('_', ' ')) + '</span>' : '<span class="mj-p a">Por avisar</span>') + '</td><td>' +
          (x.celular ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(x.celular, txt) + '" data-mjr="' + i + '">WhatsApp</a> ' : '') + '<select data-mjrs="' + i + '"><option value="">Marcar…</option><option value="PEDIDO">Lo pidió</option><option value="YA_COMPRO">Ya compró</option><option value="NO_CONTESTA">No contesta</option><option value="NO_DESEA">No desea</option></select></td></tr>';
      }).join('') + '</table></div>' + (L.length ? '' : '<p class="muted">Nadie para avisar esta semana.</p>');
    const marcar = (x, e) => rpc('recompra_marcar', { p_doc: x.documento, p_producto: x.producto, p_proxima: x.proxima, p_estado: e });
    c.querySelectorAll('[data-mjr]').forEach(a => a.addEventListener('click', () => { const x = L[+a.dataset.mjr]; if (!x.estado) marcar(x, 'AVISADO').catch(() => {}); }));
    c.querySelectorAll('[data-mjrs]').forEach(sl => sl.onchange = async () => { if (!sl.value) return; try { await marcar(L[+sl.dataset.mjrs], sl.value); toast('✓ Guardado'); pintar(); } catch (e) { toast(e.message); } });
  }

  /* ---------- Resultados críticos ---------- */
  async function criticos(c) {
    const d = await rpc('lab_criticos', { p_dias: 7 });
    if (d.ok === false) { c.innerHTML = '<div class="aviso">' + esc(d.error) + '</div>'; return; }
    const L = d.lista || [], pend = L.filter(x => !x.estado || x.estado === 'AVISADO');
    c.innerHTML = '<div class="mj-k"><div><span>Posibles críticos (7 días)</span><b>' + L.length + '</b></div><div><span>Sin gestionar</span><b style="color:' + (pend.length ? '#c0392b' : 'var(--v)') + '">' + pend.length + '</b></div></div>' +
      '<div class="aviso">Lista de apoyo para la bacterióloga y el médico: glucosa, creatinina, potasio, sodio y hemograma (hemoglobina, plaquetas, leucocitos) fuera de los límites de alarma. Cada caso se confirma con el resultado en Manager antes de llamar al paciente.</div>' +
      '<div class="mj-t"><table><tr><th>Fecha</th><th>Paciente</th><th>Examen</th><th class="n">Resultado</th><th>Por qué</th><th>Gestión</th><th></th></tr>' +
      L.map((x, i) => '<tr><td>' + fec(x.fecha) + '</td><td style="white-space:normal;min-width:160px"><b>' + esc(x.paciente || 'Sin identificar') + '</b><br><span class="muted" style="font-size:12px">' + esc(x.cedula || '') + (x.celular ? ' · 📱 ' + esc(x.celular) : '') + '</span></td><td>' + esc(x.examen) + '</td><td class="n"><b style="color:#c0392b">' + esc(String(x.resultado).replace('.', ',')) + '</b> ' + esc(x.unidad || '') + (x.maximo != null ? '<br><span class="muted" style="font-size:11px">máx. ' + esc(x.maximo) + '</span>' : '') + '</td><td style="white-space:normal;min-width:180px;font-size:12.5px">' + esc(x.motivo) + '</td><td>' + (x.estado ? '<span class="mj-p' + (x.estado === 'AVISADO' ? ' a' : '') + '">' + esc(x.estado.replace('_', ' ')) + '</span><br><span class="muted" style="font-size:11px">' + esc(x.por || '') + '</span>' : '<span class="mj-p r">Sin gestionar</span>') + '</td><td>' +
        (x.celular ? '<a class="btn sec peq" href="tel:+57' + esc(x.celular) + '">📞 Llamar</a> ' : '') + '<select data-mjk="' + i + '"><option value="">Marcar…</option><option value="LLAMADO">Llamado</option><option value="ATENDIDO">Ya lo vio el médico</option><option value="NO_CONTESTA">No contesta</option><option value="FALSO">No era crítico</option></select></td></tr>').join('') + '</table></div>' + (L.length ? '' : '<p class="muted">No hay resultados críticos en los últimos 7 días.</p>');
    c.querySelectorAll('[data-mjk]').forEach(sl => sl.onchange = async () => { if (!sl.value) return; const x = L[+sl.dataset.mjk]; const nota = sl.value === 'ATENDIDO' || sl.value === 'LLAMADO' ? prompt('Nota (opcional):') : null; try { await rpc('lab_critico_marcar', { p_clave: x.clave, p_estado: sl.value, p_nota: nota }); toast('✓ Guardado'); pintar(); } catch (e) { toast(e.message); } });
  }

  /* ---------- Lectura de resultados por videollamada ---------- */
  async function video(c) {
    const L = await rpc('lecturas_lista') || [];
    c.innerHTML = '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Para los pacientes que se hicieron los exámenes con nosotros: se crea una sala de video gratuita (Jitsi, sin instalar nada) y se le manda el enlace por WhatsApp. El médico entra al mismo enlace a la hora acordada.</p>' +
      '<div class="card"><div class="grid g2"><label>Paciente<input id="lvP" placeholder="Nombre completo"></label><label>Cédula<input id="lvD" inputmode="numeric"></label><label>Celular<input id="lvC" inputmode="tel" placeholder="3xx xxx xxxx"></label><label>Médico<input id="lvM" placeholder="Dr. Juan Pablo Cárdenas"></label><label>Fecha<input id="lvF" type="date" value="' + hoyISO() + '"></label><label>Hora<input id="lvH" type="time" value="16:00"></label></div><button class="btn" id="lvCrear" style="margin-top:8px">🎥 Crear sala y preparar WhatsApp</button><div id="lvRes"></div></div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Programadas (últimos 30 días)</h3>' + (L.length ? '<table><tr><th>Fecha</th><th>Paciente</th><th>Médico</th><th>Sala</th></tr>' + L.map(x => '<tr><td>' + fec(x.fecha) + ' ' + esc(x.hora) + '</td><td>' + esc(x.paciente) + '</td><td>' + esc(x.medico || '') + '</td><td><a href="' + esc(x.sala) + '" target="_blank" rel="noopener">Entrar</a></td></tr>').join('') + '</table>' : '<p class="muted">Aún no hay lecturas programadas.</p>') + '</div>';
    $('lvCrear').onclick = async () => {
      try {
        const r = await rpc('lectura_crear', { p: { paciente: $('lvP').value, documento: $('lvD').value, celular: $('lvC').value, medico: $('lvM').value, fecha: $('lvF').value, hora: $('lvH').value } });
        const txt = 'Hola ' + (String(r.paciente).split(/\s+/)[0] || '').replace(/^./, m => m.toUpperCase()) + ', le saludamos de AMI SALUD IPS de Anserma, Caldas. Su lectura de resultados con el médico por videollamada quedó para el ' + fec(r.fecha) + ' a las ' + r.hora + '. A esa hora entre a este enlace desde el celular (no tiene que instalar nada): ' + r.sala + ' . Tenga sus exámenes a la mano.';
        $('lvRes').innerHTML = '<div class="aviso" style="margin-top:8px">✓ Sala creada: <a href="' + esc(r.sala) + '" target="_blank" rel="noopener">' + esc(r.sala) + '</a><br>' + (r.celular ? '<a class="btn peq" style="margin-top:6px" target="_blank" rel="noopener" href="' + wa(r.celular, txt) + '">Enviar por WhatsApp</a>' : 'Sin celular: copie el enlace y envíelo.') + '</div>';
      } catch (e) { toast(e.message); }
    };
  }

  /* ---------- Predicción de la semana ---------- */
  async function semana(c) {
    const d = await rpc('prediccion_semana');
    const D = d.dias || [], A = d.agotan || [];
    const DIA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const max = Math.max(1, ...D.map(x => n(x.pacientes)));
    c.innerHTML = '<p class="muted" style="font-size:12.5px;margin:0 0 8px">' + esc(d.base || '') + ' Las citas son las que ya están en la agenda del 360.</p>' +
      '<div class="mj-t card"><table><tr><th>Día</th><th>Pacientes esperados</th><th class="n">Facturas</th><th class="n">Servicios</th><th class="n">Medicamentos</th><th class="n">Citas agendadas</th></tr>' +
      D.map(x => '<tr><td><b>' + DIA[x.dw] + ' ' + fec(x.fecha).slice(0, 5) + '</b></td><td><div class="mj-bar" style="display:inline-block;width:120px;vertical-align:middle"><i style="width:' + Math.round(n(x.pacientes) * 100 / max) + '%"></i></div> ' + n(x.pacientes) + '</td><td class="n">' + n(x.facturas) + '</td><td class="n">' + pesos(x.servicios) + '</td><td class="n">' + pesos(x.medicamentos) + '</td><td class="n">' + n(x.citas) + (x.por_esp ? '<br><span class="muted" style="font-size:11px">' + x.por_esp.map(e => esc(e.e) + ' ' + e.n).join(' · ') + '</span>' : '') + '</td></tr>').join('') +
      '<tr><th>Semana</th><th>' + D.reduce((a, x) => a + n(x.pacientes), 0) + '</th><th class="n">' + D.reduce((a, x) => a + n(x.facturas), 0) + '</th><th class="n">' + pesos(D.reduce((a, x) => a + n(x.servicios), 0)) + '</th><th class="n">' + pesos(D.reduce((a, x) => a + n(x.medicamentos), 0)) + '</th><th class="n">' + D.reduce((a, x) => a + n(x.citas), 0) + '</th></tr></table></div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Medicamentos que se agotan esta semana (' + A.length + ')</h3>' + (A.length ? '<table><tr><th>Producto</th><th class="n">Existencia</th><th class="n">Venta diaria</th><th class="n">Alcanza para</th></tr>' + A.map(x => '<tr><td style="white-space:normal;min-width:220px">' + esc(x.nombre) + '</td><td class="n">' + n(x.existen_total) + '</td><td class="n">' + String(n(x.prom_dia)).replace('.', ',') + '</td><td class="n"><span class="mj-p ' + (n(x.dias) <= 2 ? 'r' : 'a') + '">' + String(n(x.dias)).replace('.', ',') + ' días</span></td></tr>').join('') + '</table>' : '<p class="muted">Ninguno.</p>') + '</div>';
  }

  /* ---------- Paquetes sugeridos ---------- */
  async function paquetes(c) {
    const d = await rpc('paquetes_sugeridos', { p_dias: 180 });
    const L = d.lista || [];
    c.innerHTML = '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Servicios que los pacientes se hacen juntos el mismo día (últimos 6 meses). Precio sugerido = suma con 10 % de descuento, redondeado. Sirven para campañas (chequeo navideño, empresarial) y para la página, sin publicar precios en redes.</p>' +
      '<div class="mj-t"><table><tr><th>Paquete</th><th class="n">Veces juntos</th><th class="n">Por separado</th><th class="n">Precio paquete</th></tr>' +
      L.map(x => '<tr><td style="white-space:normal;min-width:280px"><b>' + esc(x.s1) + '</b><br>+ ' + esc(x.s2) + '</td><td class="n">' + x.veces + '</td><td class="n">' + pesos(x.suma) + '</td><td class="n"><b>' + pesos(x.precio_paquete) + '</b></td></tr>').join('') + '</table></div>';
  }

  /* ---------- Cuentas a entidades (antes de radicar) ---------- */
  async function glosas(c) {
    const hoy = hoyISO(), ini = MJ.gDesde || (hoy.slice(0, 8) + '01'), fin = MJ.gHasta || hoy;
    const d = await rpc('glosas_revision', { p_desde: ini, p_hasta: fin });
    if (d.ok === false) { c.innerHTML = '<div class="aviso">' + esc(d.error) + '</div>'; return; }
    const E = d.entidades || [], P = d.pendientes || [];
    c.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">Desde <input type="date" id="mjGd" value="' + ini + '"> hasta <input type="date" id="mjGh" value="' + fin + '"><button class="btn sec peq" id="mjGv">Ver</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:0 0 8px">Servicios registrados en Manager a nombre de una entidad o convenio. Antes de radicar, cada uno debe tener diagnóstico CIE-10, número de autorización y valor, y no estar repetido el mismo día.</p>' +
      '<div class="mj-t card"><table><tr><th>Entidad</th><th class="n">Servicios</th><th class="n">Pacientes</th><th class="n">Sin diagnóstico</th><th class="n">Sin autorización</th><th class="n">Repetidos</th><th class="n">Sin valor</th></tr>' +
      E.map(x => '<tr><td><b>' + esc(x.nombre) + '</b></td><td class="n">' + x.items + '</td><td class="n">' + x.pacientes + '</td><td class="n">' + (x.sin_dx ? '<span class="mj-p r">' + x.sin_dx + '</span>' : '0') + '</td><td class="n">' + (x.sin_aut ? '<span class="mj-p r">' + x.sin_aut + '</span>' : '0') + '</td><td class="n">' + (x.duplicados ? '<span class="mj-p a">' + x.duplicados + '</span>' : '0') + '</td><td class="n">' + (x.sin_valor ? '<span class="mj-p a">' + x.sin_valor + '</span>' : '0') + '</td></tr>').join('') + '</table>' + (E.length ? '' : '<p class="muted">No hay servicios a entidades en ese periodo.</p>') + '</div>' +
      (P.length ? '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Para corregir en Manager (' + P.length + ')</h3><table><tr><th>Fecha</th><th>Entidad</th><th>Paciente</th><th>Servicio</th><th>Qué falta</th></tr>' + P.map(x => '<tr><td>' + fec(x.fecha) + '<br><span class="muted" style="font-size:11px">' + esc(x.nro) + '</span></td><td>' + esc(x.nombre_entidad) + '</td><td>' + esc(x.paciente) + '<br><span class="muted" style="font-size:11px">' + esc(x.cedula) + '</span></td><td style="white-space:normal;min-width:180px">' + esc(x.servicio) + '</td><td style="white-space:normal;min-width:180px">' + (x.problemas || []).map(t => '<span class="mj-p r" style="margin:1px">' + esc(t) + '</span>').join(' ') + '</td></tr>').join('') + '</table></div>' : '');
    $('mjGv').onclick = () => { MJ.gDesde = $('mjGd').value; MJ.gHasta = $('mjGh').value; pintar(); };
  }

  /* ---------- Rentabilidad ---------- */
  async function renta(c) {
    const hoy = hoyISO(), ini = MJ.rDesde || (hoy.slice(0, 8) + '01'), fin = MJ.rHasta || hoy;
    const d = await rpc('ger_rentabilidad', { p_desde: ini, p_hasta: fin });
    if (d.ok === false) { c.innerHTML = '<div class="aviso">' + esc(d.error) + '</div>'; return; }
    const S = d.secciones || [], V = d.servicios || [], A = d.agenda || [];
    const tot = S.reduce((a, x) => a + n(x.ingreso), 0), cos = S.reduce((a, x) => a + n(x.costo_conocido), 0), sin = S.reduce((a, x) => a + n(x.ingreso_sin_tarifa), 0);
    c.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">Desde <input type="date" id="mjRd" value="' + ini + '"> hasta <input type="date" id="mjRh" value="' + fin + '"><button class="btn sec peq" id="mjRv">Ver</button><span class="muted" style="font-size:12.5px">Facturas FVE de Manager (sin medicamentos) · corte ' + fec(d.corte) + '</span></div>' +
      '<div class="mj-k"><div><span>Ingreso servicios</span><b>' + pesos(tot) + '</b></div><div><span>Liquidación / costo conocido</span><b>' + pesos(cos) + '</b></div><div><span>Ingreso sin tarifa definida</span><b style="color:#b9770e">' + pesos(sin) + '</b></div></div>' +
      (sin ? '<div class="aviso">Hay servicios sin tarifa de liquidación al especialista ni costo de laboratorio: su margen no se puede calcular todavía. Póngale la tarifa en la tabla de abajo («Fijar») y queda guardada para la liquidación.</div>' : '') +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Por área</h3><table><tr><th>Área</th><th class="n">Cant.</th><th class="n">Ingreso</th><th>Participación</th><th class="n">Costo conocido</th><th class="n">Sin tarifa</th></tr>' +
      S.map(x => '<tr><td><b>' + esc(x.seccion) + '</b></td><td class="n">' + n(x.cant) + '</td><td class="n">' + pesos(x.ingreso) + '</td><td><div class="mj-bar"><i style="width:' + (tot ? Math.round(n(x.ingreso) * 100 / tot) : 0) + '%"></i></div></td><td class="n">' + pesos(x.costo_conocido) + '</td><td class="n">' + (n(x.servicios_sin_tarifa) ? '<span class="mj-p a">' + x.servicios_sin_tarifa + ' serv.</span>' : '—') + '</td></tr>').join('') + '</table></div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Por servicio</h3><table><tr><th>Servicio</th><th>Área</th><th class="n">Cant.</th><th class="n">Ingreso</th><th class="n">Liquida / costo</th><th class="n">Le queda a la clínica</th><th></th></tr>' +
      V.map((x, i) => '<tr><td style="white-space:normal;min-width:220px">' + esc(x.servicio) + '</td><td>' + esc(x.seccion) + '</td><td class="n">' + n(x.cant) + '</td><td class="n">' + pesos(x.ingreso) + '</td><td class="n">' + (x.liquida != null ? pesos(x.liquida) + '<br><span class="muted" style="font-size:11px">' + (x.tipo === 'PORC' ? x.regla + ' %' : x.tipo === 'FIJO' ? pesos(x.regla) + ' c/u' : 'no liquida') + '</span>' : x.lab_costo != null ? pesos(x.lab_costo) + '<br><span class="muted" style="font-size:11px">remisión</span>' : '<span class="mj-p a">por definir</span>') + '</td><td class="n"><b>' + (x.margen != null ? pesos(x.margen) : '—') + '</b></td><td>' + (x.liquida == null && x.lab_costo == null ? '<button class="btn sec peq" data-mjf="' + i + '">Fijar</button>' : '') + '</td></tr>').join('') + '</table></div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Ocupación de agendas (citas del 360 en el periodo)</h3>' + (A.length ? '<table><tr><th>Especialidad</th><th class="n">Días con agenda</th><th class="n">Citas</th><th class="n">Atendidas</th><th class="n">No asistieron</th><th class="n">Canceladas</th><th>Ocupación</th></tr>' +
      A.map(x => '<tr><td><b>' + esc(x.especialidad) + '</b></td><td class="n">' + x.dias + '</td><td class="n">' + x.citas + '</td><td class="n">' + x.atendidas + '</td><td class="n">' + x.no_asistio + '</td><td class="n">' + x.canceladas + '</td><td><div class="mj-bar"><i style="width:' + Math.min(100, n(x.ocupacion)) + '%"></i></div><span style="font-size:12px">' + n(x.ocupacion) + ' %</span></td></tr>').join('') + '</table><p class="muted" style="font-size:12px;margin:6px 0 0">Ocupación = citas activas ÷ cupos del día (30 turnos de 20 min; ecografías 48 de 10 min).</p>' : '<p class="muted">Aún no hay citas del 360 en ese periodo (la agenda nueva empezó el 11 dic).</p>') + '</div>';
    $('mjRv').onclick = () => { MJ.rDesde = $('mjRd').value; MJ.rHasta = $('mjRh').value; pintar(); };
    c.querySelectorAll('[data-mjf]').forEach(b => b.onclick = async () => {
      const x = V[+b.dataset.mjf];
      const v = prompt('Liquidación al especialista para «' + x.servicio + '»\nEscriba un valor fijo por cada uno (ej. 120000), un porcentaje (ej. 40%) o 0 si no se le liquida:');
      if (v == null || !v.trim()) return;
      const porc = /%/.test(v), num = Number(v.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
      try { await rpc('proc_liq_fijar', { p_seccion: SECC(x.seccion), p_nombre: x.servicio, p_profesional: '', p_tipo: num === 0 ? 'NO' : porc ? 'PORC' : 'FIJO', p_valor: num }); toast('✓ Tarifa guardada'); pintar(); } catch (e) { toast('No se guardó: ' + e.message); }
    });
  }

  /* ---------- Cobro TTP ---------- */
  async function cobro(c) {
    const d = await rpc('ttp_cobro_lista');
    const L = d.lista || [];
    const tot = L.reduce((a, x) => a + n(x.saldo), 0);
    c.innerHTML = '<div class="mj-k"><div><span>Titulares en mora</span><b>' + L.length + '</b></div><div><span>Con 2 o más meses</span><b>' + L.filter(x => n(x.vencidos) >= 2).length + '</b></div><div><span>Saldo por cobrar</span><b>' + pesos(tot) + '</b></div></div>' +
      '<div class="aviso">El envío automático está <b>apagado</b> hasta revisar con gerencia los meses en mora (algunos figuran pagados en la hoja). Mientras tanto, cada mensaje se manda a mano con el botón WhatsApp y queda registrado.</div>' +
      '<div class="mj-t"><table><tr><th>Titular</th><th class="n">Meses vencidos</th><th class="n">Saldo</th><th>Desde</th><th>Último pago</th><th>Último cobro</th><th></th></tr>' +
      L.map((x, i) => {
        const txt = 'Hola ' + (String(x.nombre).split(/\s+/)[0] || '') + ', le saludamos de AMI SALUD IPS de Anserma, Caldas. Le recordamos que su Tarjeta de Salud TTP N.º ' + (x.entidad || x.documento) + ' tiene ' + x.vencidos + ' mes(es) pendiente(s), por un saldo de ' + pesos(x.saldo) + '. Puede pagar en la clínica o por transferencia, y consultar su estado de cuenta en el portal Mi AMI SALUD. Si ya pagó, por favor ignore este mensaje. ¡Gracias por cuidar su salud con nosotros!';
        return '<tr><td style="white-space:normal;min-width:180px"><b>' + esc(x.nombre) + '</b><br><span class="muted" style="font-size:12px">' + esc(x.documento) + (x.celular ? ' · 📱 ' + esc(x.celular) : ' · sin celular') + '</span></td><td class="n"><span class="mj-p' + (n(x.vencidos) >= 2 ? ' r' : ' a') + '">' + x.vencidos + '</span></td><td class="n">' + pesos(x.saldo) + '</td><td>' + fec(x.desde) + '</td><td>' + fec(x.ultimo_pago) + '</td><td>' + (x.ultimo_cobro ? fec(x.ultimo_cobro) : '—') + '</td><td>' + (x.celular ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(x.celular, txt) + '" data-mjc="' + i + '">WhatsApp</a>' : '') + '</td></tr>';
      }).join('') + '</table></div>' + (L.length ? '' : '<p class="muted">No hay titulares activos en mora.</p>');
    c.querySelectorAll('[data-mjc]').forEach(a => a.addEventListener('click', () => { const x = L[+a.dataset.mjc]; rpc('ttp_cobro_marcar', { p_doc: x.documento, p_saldo: n(x.saldo), p_meses: n(x.vencidos), p_canal: 'WA.ME' }).catch(() => {}); }));
  }

  /* ---------- Pedido y vencimientos ---------- */
  async function pedido(c) {
    const d = await rpc('farm_pedido');
    const P = d.lista || [], V = d.vence_plan || [];
    const labs = {}; P.forEach(x => { (labs[x.laboratorio] = labs[x.laboratorio] || []).push(x); });
    const totP = P.reduce((a, x) => a + n(x.valor), 0), totV = V.reduce((a, x) => a + n(x.valor), 0);
    c.innerHTML = '<div class="mj-k"><div><span>Productos para pedir</span><b>' + P.length + '</b></div><div><span>Valor del pedido (costo)</span><b>' + pesos(totP) + '</b></div><div><span>Lotes que vencen en 90 días</span><b>' + V.length + '</b></div><div><span>Valor en riesgo (costo)</span><b style="color:#c0392b">' + pesos(totV) + '</b></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><button class="btn sec peq" id="mjCopia">📋 Copiar pedido para el proveedor</button><button class="btn sec peq" id="mjImp">🖨 Imprimir</button></div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Pedido sugerido por laboratorio</h3><p class="muted" style="font-size:12px;margin:0 0 6px">Cantidad = 45 días de venta − existencia; solo productos en o por debajo del punto de reorden.</p>' +
      Object.keys(labs).map(l => '<h4 style="margin:10px 0 4px">' + esc(l) + ' <span class="muted" style="font-weight:400">(' + labs[l].length + ' · ' + pesos(labs[l].reduce((a, x) => a + n(x.valor), 0)) + ')</span></h4><table><tr><th>Producto</th><th>Estado</th><th class="n">Existencia</th><th class="n">Vendido 90 d</th><th class="n">Pedir</th><th class="n">Valor</th></tr>' +
        labs[l].map(x => '<tr><td style="white-space:normal;min-width:220px">' + esc(x.nombre) + ' <span class="muted" style="font-size:11.5px">' + esc(x.codigo) + '</span></td><td><span class="mj-p ' + (x.estado === 'AGOTADO' ? 'r' : 'a') + '">' + x.estado + '</span></td><td class="n">' + n(x.existen_total) + '</td><td class="n">' + n(x.cant90) + '</td><td class="n"><b>' + n(x.pedir) + '</b></td><td class="n">' + pesos(x.valor) + '</td></tr>').join('') + '</table>').join('') + (P.length ? '' : '<p class="muted">Nada por pedir según la rotación.</p>') + '</div>' +
      '<div class="mj-t card"><h3 style="margin:0 0 6px;color:var(--v)">Qué hacer con los lotes próximos a vencer</h3><table><tr><th>Producto</th><th>Lote</th><th>Vence</th><th class="n">Exist.</th><th class="n">Valor</th><th>Acción</th></tr>' +
      V.map(x => '<tr><td style="white-space:normal;min-width:200px">' + esc(x.nombre) + '<br><span class="muted" style="font-size:11.5px">' + esc(x.laboratorio || '') + '</span></td><td>' + esc(x.lote) + '</td><td>' + fec(x.fvence) + ' <span class="mj-p ' + (x.dias < 0 ? 'r' : x.dias <= 30 ? 'a' : '') + '">' + (x.dias < 0 ? 'vencido' : x.dias + ' d') + '</span></td><td class="n">' + n(x.existen) + '</td><td class="n">' + pesos(x.valor) + '</td><td style="white-space:normal;min-width:220px;font-size:12.5px">' + esc(x.accion) + '</td></tr>').join('') + '</table></div>';
    const texto = () => 'PEDIDO SUGERIDO · AMI SALUD IPS · ' + fec(hoyISO()) + '\n' + Object.keys(labs).map(l => '\n' + l + '\n' + labs[l].map(x => '- ' + x.nombre + ' (' + x.codigo + '): ' + x.pedir).join('\n')).join('\n');
    $('mjCopia').onclick = async () => { try { await navigator.clipboard.writeText(texto()); toast('✓ Pedido copiado'); } catch (e) { toast('No se pudo copiar'); } };
    $('mjImp').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes'); w.document.write('<pre style="font:13px system-ui">' + esc(texto()) + '</pre><script>window.onload=()=>print()<\/script>'); w.document.close(); };
  }

  /* ---------- Cierre del día ---------- */
  async function cierre(c) {
    const d = await rpc('ger_cierre_dia', { p_fecha: null });
    c.innerHTML = '<p class="muted" style="font-size:12.5px;margin:0 0 8px">De lunes a viernes a las 6:00 p. m. y los sábados a las 12:30 p. m. le llega este resumen al WhatsApp de gerencia (línea 311) y queda en «Avisos de gerencia».</p>' +
      '<div class="card" style="white-space:pre-line;line-height:1.6">' + esc(String(d.texto || '').split(' · ').join('\n')) + '</div>' +
      '<button class="btn sec peq" id="mjPrueba" style="margin-top:8px">📲 Enviarme ahora una prueba</button>';
    $('mjPrueba').onclick = async () => {
      if (!confirm('¿Enviar ahora el cierre del día a su WhatsApp?')) return;
      const { data: s } = await sb.auth.getSession();
      try {
        const r = await fetch(SB_URL + '/functions/v1/avisos-wa', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + (s.session && s.session.access_token) }, body: JSON.stringify({ accion: 'cierre_dia_prueba' }) });
        const j = await r.json(); toast(j.ok ? '✓ Enviado a su WhatsApp' : 'No se envió: ' + j.error);
      } catch (e) { toast('No se envió: ' + e.message); }
    };
  }

  // Se monta cada vez que se pinta el tablero
  const espera = setInterval(() => {
    if (typeof window.tbCargar === 'function' && typeof YO !== 'undefined' && YO) {
      clearInterval(espera);
      const orig = window.tbCargar;
      window.tbCargar = async function () { await orig.apply(this, arguments); montar(); };
      const t = $('t-tablero'); if (t && !t.classList.contains('oculto') && $('tbCuerpo')) montar();
    }
  }, 1000);
})();
