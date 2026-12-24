/* AMI SALUD 360 Nube · Módulo AGENDA DE CITAS (11 dic 2026)
   - Bandeja única «Citas por gestionar»: página web, portada, Recepcionista IA (WhatsApp), portal TTP y recepción.
   - Agenda por especialista y día: medicina general, psicología y laboratorio de lunes a sábado; especialistas en las fechas que den.
     Todo el día: lunes a viernes de 7:00 a. m. a 5:00 p. m. y sábados de 7:00 a. m. a 12:00 m. (v43); turnos de 20 min, ecografías cada 10 min.
     «Fecha pendiente» desde la bandeja, el calendario, el portal (visitantes y TTP) si el especialista no ha dado fecha.
   - Todas las citas nuevas quedan como Particular; la clínica verifica el tipo después.
   - Confirmar → botón WhatsApp (wa.me) con día y hora; envío automático solo si gerencia lo prendió (wa_auto.cita_ttp, plantilla aprobada en Meta).
   - Recordatorio del día anterior: lista con WhatsApp uno a uno.
   Usa del index: sb, YO, $, esc, toast, hoyISO, cambiarCita, CITAS, asistio, ACI_MAPA, TP_WA, irA. */
(function () {
  const AG = { vista: 'bandeja', filtro: 'LLAMAR', fuente: '', q: '', esp: '', semana: null, L: [], ESP: [], cargando: false };
  window.AG = AG;
  const FEST = ['2026-01-01','2026-01-12','2026-03-23','2026-04-02','2026-04-03','2026-05-01','2026-05-18','2026-06-08','2026-06-15','2026-06-29','2026-07-20','2026-08-07','2026-08-17','2026-10-12','2026-11-02','2026-11-16','2026-12-08','2026-12-25',
    '2027-01-01','2027-01-11','2027-03-22','2027-03-25','2027-03-26','2027-05-01','2027-05-10','2027-05-31','2027-06-07','2027-07-05','2027-07-20','2027-08-07','2027-08-16','2027-10-18','2027-11-01','2027-11-15','2027-12-08','2027-12-25'];
  const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'], DC = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const ASISTENTE = '311 362 0668';
  const d2 = n => ('0' + n).slice(-2);
  const ymd = d => d.getUTCFullYear() + '-' + d2(d.getUTCMonth() + 1) + '-' + d2(d.getUTCDate());
  const fD = f => new Date(f + 'T12:00:00Z');
  const sumaDias = (f, n) => { const d = fD(f); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
  const dow = f => fD(f).getUTCDay();
  const fechaLarga = f => f ? DIAS[dow(f)] + ' ' + (+f.slice(8)) + ' de ' + MESES[+f.slice(5, 7) - 1] : 'fecha por confirmar';
  const fCorta = f => f ? DC[dow(f)] + ' ' + f.slice(8) + '/' + f.slice(5, 7) : '';
  const hora12 = h => { const m = String(h || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return h || ''; const H = +m[1]; return (H % 12 || 12) + ':' + m[2] + (H < 12 ? ' a. m.' : ' p. m.'); };
  const amin = t => { const p = String(t || '').split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
  const hhmm = m => d2(Math.floor(m / 60)) + ':' + d2(m % 60);
  const cel10 = v => { const d = String(v || '').replace(/\D/g, '').slice(-10); return /^3\d{9}$/.test(d) ? d : ''; };
  const nombre1 = n => { const p = String(n || '').trim().split(/\s+/)[0] || ''; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };
  const wa = (cel, txt) => 'https://wa.me/57' + cel10(cel) + (txt ? '?text=' + encodeURIComponent(txt) : '');
  const soloVer = () => YO && YO.rol === 'LABORATORIO';
  const puedeAgendar = () => YO && ['GERENCIA', 'ATENCION', 'ADMINISTRATIVO_TTP', 'RECEPCION', 'ADMINISTRATIVO', 'ENFERMERIA'].indexOf(YO.rol) >= 0;
  const esLab = n => /laborator/i.test(n || '');
  const esDiario = n => /medicina general|psicolog|laborator/i.test(n || '');
  const esEco = n => /ecograf|radiolog/i.test(n || '');

  /* Estado de la bandeja a partir de la cita */
  function grupo(c) {
    const e = String(c.estado || '').toUpperCase(), a = String(c.asistencia || '').toUpperCase();
    if (/CANCEL|REASIGN/.test(e)) return 'CANCELADA';
    if (e === 'ATENDIDA') return 'ATENDIDA';
    if (/NO ASIST/.test(e) || /NO ASIST|NO VINO|INASIST/.test(a)) return 'NOASISTIO';
    if (!c.fecha || /PENDIENTE/.test(e)) return 'LLAMAR';
    if (c.fecha < hoyISO()) return 'ASISTIO';
    if (e === 'CONFIRMADA') return 'CONFIRMADA';
    return 'CONFIRMAR';
  }
  const GR = { LLAMAR: ['📞', 'Por llamar', '#c0392b'], CONFIRMAR: ['⏳', 'Por confirmar', '#d68910'], CONFIRMADA: ['✅', 'Confirmadas', '#0f6f5c'], ASISTIO: ['❓', '¿Vino? (por cerrar)', '#7d3c98'], ATENDIDA: ['🩺', 'Atendidas', '#1f618d'], NOASISTIO: ['🚫', 'No asistió', '#5d6d7e'], CANCELADA: ['✖', 'Canceladas', '#95a5a6'] };
  function fuente(c) {
    const o = String(c.origen || '');
    if (/PORTAL TTP/i.test(o)) return ['🪪', 'Portal TTP'];
    if (/PORTAL VISITANTE/i.test(o)) return ['🙋', 'Portal (visitante)'];
    if (/WHATSAPP/i.test(o)) return ['🤖', 'Asistente IA (WhatsApp)'];
    if (/FACEBOOK/i.test(o)) return ['📘', 'Web · Facebook'];
    if (/amisaludips|web|visit|portada/i.test(o)) return ['🌐', 'Página web'];
    if (/360|recep/i.test(o)) return ['🏥', 'Recepción'];
    return ['•', o || 'Sin origen'];
  }

  /* Turnos por especialista y día */
  function turnos(espNombre, fecha) {
    if (!fecha) return { ok: false, msg: 'Escoja la fecha.' , horas: [] };
    const w = dow(fecha);
    if (w === 0) return { ok: false, msg: 'Los domingos no hay servicio.', horas: [] };
    if (FEST.indexOf(fecha) >= 0) return { ok: false, msg: 'Es festivo: no hay servicio.', horas: [] };
    const filas = AG.ESP.filter(e => e.nombre === espNombre), fechas = [].concat(...filas.map(e => e.fechas || []));
    if (!esDiario(espNombre) && fechas.indexOf(fecha) < 0) return { ok: false, msg: espNombre + ' no tiene agenda ese día. Use una de las fechas que dio el especialista' + (fechas.filter(f => f >= hoyISO()).length ? ' (' + fechas.filter(f => f >= hoyISO()).slice(0, 6).map(fCorta).join(', ') + ')' : '') + ' o deje la cita con «fecha pendiente».', horas: [] };
    const paso = esEco(espNombre) ? 10 : 20, fin = w === 6 ? 12 * 60 : 17 * 60; /* todo el día: L-V hasta 5:00 p. m., sábado hasta 12 m */
    const horas = []; for (let m = 7 * 60; m + paso <= fin; m += paso) horas.push(hhmm(m));
    return { ok: true, paso, horas };
  }
  async function horasLibres(espNombre, fecha, ignorar) {
    const t = turnos(espNombre, fecha); if (!t.ok) return t;
    const { data } = await sb.from('citas').select('codigo,hora,estado').eq('fecha', fecha).eq('especialidad', espNombre);
    const ocup = {}; (data || []).forEach(c => { if (!/CANCEL|REASIGN/i.test(c.estado || '') && c.codigo !== ignorar) ocup[String(c.hora || '').slice(0, 5)] = 1; });
    let libres = t.horas.filter(h => !ocup[h]);
    if (fecha === hoyISO()) { const n = new Date(Date.now() - 5 * 3600e3), lim = n.getUTCHours() * 60 + n.getUTCMinutes() + 10; libres = libres.filter(h => amin(h) >= lim); }
    return { ok: true, paso: t.paso, horas: libres, total: t.horas.length };
  }

  /* ---------- Carga ---------- */
  async function cargarEsp() {
    const { data } = await sb.from('especialidades').select('id,nombre,profesional,fechas,activa').eq('activa', true).order('nombre');
    AG.ESP = data || [];
  }
  async function cargar() {
    if (AG.cargando) return; AG.cargando = true;
    try {
      if (!AG.ESP.length) await cargarEsp();
      const desde = sumaDias(hoyISO(), -14);
      const [a, b] = await Promise.all([
        sb.from('citas').select('*').gte('fecha', desde).order('fecha').order('hora').limit(1000),
        sb.from('citas').select('*').is('fecha', null).not('estado', 'in', '("CANCELADA","ATENDIDA","REASIGNADA")').order('registrada', { ascending: false }).limit(400)
      ]);
      const vistos = {}; let L = (a.data || []).concat(b.data || []).filter(c => !vistos[c.codigo] && (vistos[c.codigo] = 1));
      if (soloVer()) L = L.filter(c => esLab(c.especialidad));
      AG.L = L;
      const n = L.filter(c => grupo(c) === 'LLAMAR').length, bd = $('agBadge'); if (bd) { bd.textContent = n; bd.classList.toggle('oculto', !n); }
    } finally { AG.cargando = false; }
  }

  /* ---------- Pantalla ---------- */
  const CSS = `.agm .ag-hero{background:linear-gradient(135deg,#0f6f5c,#13a37f);color:#fff;border-radius:18px;padding:18px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.agm .ag-hero h2{margin:0;font-size:22px}.agm .ag-hero p{margin:4px 0 0;opacity:.92}
.agm .ag-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.agm .ag-tabs button{border:1px solid #cfe3dd;background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer;color:#18322c}
.agm .ag-tabs button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}
.agm .ag-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-bottom:12px}
.agm .ag-k button{border:2px solid transparent;background:#fff;border-radius:14px;padding:10px 12px;text-align:left;cursor:pointer;box-shadow:0 1px 3px #0001}
.agm .ag-k button b{display:block;font-size:26px}.agm .ag-k button span{font-size:13px;color:#4a5f5a}.agm .ag-k button.on{border-color:var(--c)}
.agm .ag-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}
.agm .ag-c{background:#fff;border-radius:14px;padding:12px 14px;border-left:6px solid var(--c);box-shadow:0 1px 4px #0001}
.agm .ag-c h4{margin:0 0 2px;font-size:16px}.agm .ag-c .m{color:#5b6f6a;font-size:13px}.agm .ag-c .acc{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.agm .ag-c .acc a,.agm .ag-c .acc button{font-size:13px;padding:6px 10px}
.agm .ag-pill{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700;background:#eef6f3;color:#0f6f5c;margin:2px 4px 2px 0}
.agm .ag-pill.r{background:#fdecea;color:#c0392b}.agm .ag-pill.n{background:#fef5e7;color:#b9770e}
.agm .ag-sem{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.agm .ag-dia{background:#fff;border-radius:14px;padding:10px;min-height:120px;box-shadow:0 1px 3px #0001}
.agm .ag-dia.hoy{outline:2px solid #13a37f}.agm .ag-dia h4{margin:0 0 6px;font-size:14px;color:#0f6f5c;display:flex;justify-content:space-between}
.agm .ag-t{display:flex;gap:6px;align-items:center;border-radius:9px;padding:5px 7px;margin:3px 0;font-size:13px;background:#f4f8f7;border-left:4px solid var(--c,#cfe3dd);cursor:pointer}
.agm .ag-t.libre{background:#fff;border:1px dashed #b8d8cf;border-left:4px dashed #b8d8cf;color:#5b8f80}.agm .ag-t b{min-width:44px}
.agm .ag-cerr{color:#95a5a6;font-size:13px}
#agDlg{position:fixed;inset:0;background:#0008;z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto}
#agDlg .card{max-width:560px;width:100%;margin:20px 0}#agDlg .hrs{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;max-height:220px;overflow:auto}
#agDlg .hrs button{border:1px solid #b8d8cf;background:#fff;border-radius:9px;padding:7px 10px;cursor:pointer;font-weight:700}#agDlg .hrs button.on{background:#0f6f5c;color:#fff}
@media(max-width:900px){.agm .ag-sem{grid-template-columns:1fr}.agm .ag-dia{min-height:0}.agm .ag-lista{grid-template-columns:1fr}.agm .ag-hero h2{font-size:19px}}`;
  function base() {
    const s = $('t-citas'); if (!s || s.dataset.ok) return;
    s.dataset.ok = '1'; s.classList.add('agm');
    document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');
    s.innerHTML = '<div class="ag-hero"><div><h2>🗓️ Agenda de citas</h2><p id="agSub">Todo lo que llega (página web, asistente de WhatsApp, portal TTP y recepción) en una sola bandeja.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn peq" style="background:#fff;color:var(--v)" id="agNueva">+ Nueva cita</button><button class="btn peq" style="background:#ffffff22;border:1px solid #fff8" id="agRec">🔄 Actualizar</button></div></div>' +
      '<div class="ag-tabs" id="agTabs"></div><div id="agCuerpo"></div>';
    $('agNueva').onclick = () => dlgCita(null, {});
    $('agRec').onclick = () => entrar(true);
    if (soloVer()) { $('agNueva').classList.add('oculto'); $('agSub').textContent = 'Agenda de laboratorio: quién viene cada día y a qué hora.'; AG.vista = 'calendario'; AG.esp = 'Laboratorio clínico'; }
    try {
      sb.channel('ag-citas').on('postgres_changes', { event: '*', schema: 'ami360', table: 'citas' }, () => { clearTimeout(AG.t); AG.t = setTimeout(async () => { await cargar(); if (!$('t-citas').classList.contains('oculto')) pintar(); }, 1500); }).subscribe();
    } catch (e) {}
  }
  function tabs() {
    const T = soloVer() ? [['calendario', '🗓 Calendario'], ['bandeja', '📋 Lista']] : [['bandeja', '📥 Citas por gestionar'], ['calendario', '🗓 Calendario semanal'], ['recordar', '🔔 Recordar mañana'], ['fechas', '👩‍⚕️ Fechas de especialistas']];
    $('agTabs').innerHTML = T.map(t => '<button data-agv="' + t[0] + '" class="' + (AG.vista === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('');
    document.querySelectorAll('[data-agv]').forEach(b => b.onclick = () => { AG.vista = b.dataset.agv; pintar(); });
  }
  function pintar() { tabs(); ({ bandeja: pBandeja, calendario: pCalendario, recordar: pRecordar, fechas: pFechas })[AG.vista](); }
  async function entrar(forzar) { base(); if (forzar || !AG.L.length) { $('agCuerpo').innerHTML = '<p class="muted">Cargando citas…</p>'; await cargar(); } pintar(); }
  window.agCargar = () => entrar(true);

  /* ---------- Bandeja ---------- */
  function pBandeja() {
    const cuenta = {}; Object.keys(GR).forEach(k => cuenta[k] = 0);
    const hace7 = sumaDias(hoyISO(), -7);
    const vis = c => { const g = grupo(c); return ['ATENDIDA', 'NOASISTIO', 'CANCELADA'].indexOf(g) < 0 || !c.fecha || c.fecha >= hace7; };
    AG.L.filter(vis).forEach(c => cuenta[grupo(c)]++);
    const esps = [...new Set(AG.L.map(c => c.especialidad))].sort();
    let h = '<div class="ag-k">' + Object.keys(GR).map(k => '<button data-agf="' + k + '" class="' + (AG.filtro === k ? 'on' : '') + '" style="--c:' + GR[k][2] + '"><span>' + GR[k][0] + ' ' + GR[k][1] + '</span><b style="color:' + GR[k][2] + '">' + cuenta[k] + '</b></button>').join('') + '</div>';
    const ext = c => !/recepci|app nube|360/i.test(c.origen || ''), hoy = hoyISO(), hrs = t => (Date.now() - new Date(t)) / 36e5;
    const sg = AG.L.filter(c => ext(c) && ['LLAMAR', 'CONFIRMAR'].indexOf(grupo(c)) >= 0 && !/FECHA PENDIENTE|CONFIRMADA/i.test(c.estado || '') &&
      (respDe(c) ? (c.fecha >= hoy && hrs(tsGestion(c)) >= 2) : ((!c.fecha || c.fecha >= hoy || hrs(c.registrada) < 168) && hrs(c.registrada) >= 2)));
    if (sg.length) h += '<div class="aviso mal" style="margin:0 0 10px">⏱ <b>' + sg.length + ' cita(s) de la web, la asistente o el portal sin gestionar hace más de 2 horas</b> (' + sg.filter(c => !respDe(c)).length + ' por llamar · ' + sg.filter(c => respDe(c)).length + ' por confirmar). Gerencia recibe el resumen a las 7:00 p. m.</div>';
    h += '<div class="card" style="padding:10px 14px"><div class="grid g3" style="align-items:end"><div><label>De dónde llegó</label><select id="agFu"><option value="">Todas las fuentes</option>' + ['Página web', 'Asistente IA (WhatsApp)', 'Portal TTP', 'Portal (visitante)', 'Recepción', 'Web · Facebook'].map(x => '<option' + (AG.fuente === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
      '<div><label>Especialidad</label><select id="agEs"><option value="">Todas</option>' + esps.map(x => '<option' + (AG.esp === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>' +
      '<div><label>Buscar</label><input id="agQ" placeholder="Nombre, documento o celular" value="' + esc(AG.q) + '"></div></div>' +
      '<p class="muted" style="margin:8px 0 0;font-size:13px">' + ayuda(AG.filtro) + '</p></div>';
    const q = AG.q.trim().toUpperCase();
    const L = AG.L.filter(vis).filter(c => grupo(c) === AG.filtro && (!AG.fuente || fuente(c)[1] === AG.fuente) && (!AG.esp || c.especialidad === AG.esp) && (!q || (c.paciente + ' ' + c.documento + ' ' + c.celular).toUpperCase().includes(q)))
      .sort((a, b) => AG.filtro === 'LLAMAR' ? String(a.registrada).localeCompare(String(b.registrada)) : porHora(a, b));
    h += L.length ? '<div class="ag-lista">' + L.map(tarjeta).join('') + '</div>' : '<div class="card"><p class="muted" style="margin:0">Nada en «' + GR[AG.filtro][1] + '». ¡Bien!</p></div>';
    $('agCuerpo').innerHTML = h;
    document.querySelectorAll('[data-agf]').forEach(b => b.onclick = () => { AG.filtro = b.dataset.agf; pBandeja(); });
    $('agFu').onchange = e => { AG.fuente = e.target.value; pBandeja(); }; $('agEs').onchange = e => { AG.esp = e.target.value; pBandeja(); };
    $('agQ').oninput = e => { AG.q = e.target.value; clearTimeout(AG.tq); AG.tq = setTimeout(() => { pBandeja(); const i = $('agQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 350); };
    enlazar();
  }
  function ayuda(g) {
    return { LLAMAR: 'Solicitudes sin fecha: llame o escriba al paciente, asígnele día y hora. Si el especialista aún no da fecha, déjela en «fecha pendiente».', CONFIRMAR: 'Citas con fecha que falta confirmar con el paciente. Al confirmar sale el botón de WhatsApp con día y hora.', CONFIRMADA: 'El paciente ya confirmó. Cuando llegue, toque «Llegó · registrar».', ASISTIO: 'Citas de días pasados sin cerrar: marque si vino o no vino (sirve para los indicadores de calidad).', ATENDIDA: 'Atendidas en los últimos 7 días.', NOASISTIO: 'No vinieron (últimos 7 días). Puede escribirles para reprogramar.', CANCELADA: 'Canceladas en los últimos 7 días.' }[g] || '';
  }
  function tarjeta(c) {
    const g = grupo(c), f = fuente(c), cel = cel10(c.celular), ed = puedeAgendar();
    const fechaTxt = c.fecha ? '📅 <b>' + fCorta(c.fecha) + '</b> · ' + esc(hora12(c.hora)) : (/FECHA PENDIENTE/i.test(c.estado || '') ? '<span class="ag-pill n">Fecha pendiente: esperando al especialista</span>' : '<span class="ag-pill r">Sin fecha: por llamar</span>');
    const hace = c.registrada ? Math.max(0, Math.round((Date.now() - new Date(c.registrada)) / 864e5)) : null;
    const resp = respDe(c), desde = !/FECHA PENDIENTE/i.test(c.estado || '') && (g === 'LLAMAR' || g === 'CONFIRMAR') ? (resp ? tsGestion(c) : c.registrada) : null, horasE = desde ? (Date.now() - new Date(desde)) / 36e5 : 0;
    const quien = resp ? esc(String(resp).split(' · ')[0].split(' ').slice(0, 2).join(' ')) : '';
    const espera = desde ? '<div class="m" style="margin-top:2px">' + (horasE >= 2 ? '<span class="ag-pill r">⏱ ' + (resp ? 'Sin confirmar' : 'Sin gestionar') + ' hace ' + tEspera(horasE) + '</span>' : '<span class="ag-pill n">⏱ Hace ' + tEspera(horasE) + '</span>') + (resp ? '<span class="ag-pill">👤 ' + quien + '</span>' : '<span class="ag-pill r">👤 Sin responsable</span>') + '</div>' : (resp ? '<div class="m" style="margin-top:2px"><span class="ag-pill">👤 ' + quien + '</span></div>' : '');
    const tipo = String(c.tipo_usuario || 'Particular');
    let acc = '';
    if (cel) acc += '<a class="btn sec peq" href="tel:+57' + cel + '">📞 Llamar</a><a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(cel, txtSaludo(c)) + '">WhatsApp</a>';
    if (ed) {
      if (g === 'LLAMAR') acc += '<button class="btn peq" data-ag="asignar" data-c="' + esc(c.codigo) + '">📅 Asignar día y hora</button>' + (/FECHA PENDIENTE/i.test(c.estado || '') ? '' : '<button class="btn sec peq" data-ag="pend" data-c="' + esc(c.codigo) + '">⏸ Fecha pendiente</button>') + '<button class="btn sec peq" data-ag="cancelar" data-c="' + esc(c.codigo) + '">Cancelar</button>';
      if (g === 'CONFIRMAR') acc += '<button class="btn peq" data-ag="confirmar" data-c="' + esc(c.codigo) + '">✅ Confirmar</button><button class="btn sec peq" data-ag="asignar" data-c="' + esc(c.codigo) + '">Cambiar hora</button><button class="btn sec peq" data-ag="cancelar" data-c="' + esc(c.codigo) + '">Cancelar</button>';
      if (g === 'CONFIRMADA') acc += (cel ? '<a class="btn sec peq" target="_blank" rel="noopener" href="' + wa(cel, txtConfirma(c)) + '">📲 Reenviar confirmación</a>' : '') + (c.fecha === hoyISO() ? '<button class="btn peq" data-ag="llego" data-c="' + esc(c.codigo) + '">Llegó · registrar</button>' : '') + '<button class="btn sec peq" data-ag="asignar" data-c="' + esc(c.codigo) + '">Cambiar hora</button><button class="btn sec peq" data-ag="cancelar" data-c="' + esc(c.codigo) + '">Cancelar</button>';
      if (g === 'ASISTIO' || (g === 'CONFIRMADA' && c.fecha === hoyISO()) || (g === 'CONFIRMAR' && c.fecha === hoyISO())) acc += '<button class="btn sec peq" data-ag="atendida" data-c="' + esc(c.codigo) + '">🩺 Atendida</button><button class="btn sec peq" data-ag="noasis" data-c="' + esc(c.codigo) + '">🚫 No vino</button>';
      if (g === 'NOASISTIO' || g === 'CANCELADA') acc += '<button class="btn sec peq" data-ag="asignar" data-c="' + esc(c.codigo) + '">Reprogramar</button>';
    }
    const verif = c.tipo_verificado ? '<span class="ag-pill">✔ ' + esc(tipo) + '</span>' : (ed ? '<select data-agtipo="' + esc(c.codigo) + '" style="width:auto;padding:2px 6px;font-size:12px;display:inline-block"><option value="">' + esc(tipo) + ' · verificar tipo</option><option>Particular</option><option>Particular 10%</option><option>TTP</option><option>Convenio</option></select>' : '<span class="ag-pill n">' + esc(tipo) + ' (sin verificar)</span>');
    return '<div class="ag-c" style="--c:' + GR[g][2] + '"><div style="display:flex;justify-content:space-between;gap:8px"><h4>' + esc(c.paciente) + '</h4><span class="ag-pill" title="De dónde llegó">' + f[0] + ' ' + esc(f[1]) + '</span></div>' +
      '<div class="m"><b style="color:#18322c">' + esc(c.especialidad) + '</b>' + (c.profesional ? ' · ' + esc(c.profesional) : '') + '</div><div style="margin:4px 0">' + fechaTxt + '</div>' +
      '<div class="m">' + (c.documento ? 'Doc. ' + esc(c.documento) + ' · ' : '') + (cel ? '📱 ' + cel : '<span style="color:#c0392b">sin celular</span>') + (hace != null ? ' · pidió hace ' + (hace ? hace + ' día(s)' : 'hoy') : '') + '</div>' +
      espera + (c.fecha_deseada && !c.fecha ? '<div class="m">Fecha que desea: <b>' + fCorta(c.fecha_deseada) + '</b></div>' : '') +
      (c.motivo || c.notas ? '<div class="m" style="margin-top:3px">💬 ' + esc(String(c.motivo || c.notas).slice(0, 220)) + '</div>' : '') +
      '<div style="margin-top:4px">' + verif + (c.confirmada_por ? '<span class="ag-pill">Confirmó ' + esc(c.confirmada_por.split(' ')[0]) + '</span>' : '') + (c.recordada_en ? '<span class="ag-pill">🔔 Recordada</span>' : '') + (c.gestion === 'WHATSAPP ENVIADO' ? '<span class="ag-pill">📲 WhatsApp automático enviado</span>' : '') + '</div>' +
      (acc ? '<div class="acc">' + acc + '</div>' : '') + '</div>';
  }
  const respDe = c => c.confirmada_por || c.asignada_por || c.gestion_por || '';
  /* El 360 viejo guarda «NOMBRE · DD/MM/AAAA HH:MM»: de ahí sale cuándo se gestionó */
  const tsGestion = c => { const m = String(c.asignada_por || c.gestion_por || '').match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/); return m ? m[3] + '-' + m[2] + '-' + m[1] + 'T' + m[4] + ':' + m[5] + ':00-05:00' : (c.confirmada_en || c.actualizado || c.registrada); };
  const tEspera = h => h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? (Math.round(h * 10) / 10).toString().replace('.', ',') + ' h' : Math.round(h / 24) + ' días';
  const txtSaludo = c => 'Hola ' + nombre1(c.paciente) + ', le saludamos de AMI SALUD IPS por su solicitud de cita de ' + c.especialidad + (c.fecha ? ' para el ' + fechaLarga(c.fecha) + ' a las ' + hora12(c.hora) : '') + '. ';
  const txtConfirma = c => 'Hola ' + nombre1(c.paciente) + ', su cita de ' + c.especialidad + ' en AMI SALUD IPS quedó CONFIRMADA para el ' + fechaLarga(c.fecha) + ' a las ' + hora12(c.hora) + '. Lo esperamos en la Carrera 4 # 6-23, Anserma; por favor llegue 15 minutos antes. Si necesita reprogramar, escríbale a nuestra asistente ' + ASISTENTE + '.';
  const txtRecuerda = c => 'Hola ' + nombre1(c.paciente) + ', le recordamos su cita de ' + c.especialidad + ' en AMI SALUD IPS mañana ' + fechaLarga(c.fecha) + ' a las ' + hora12(c.hora) + '. Carrera 4 # 6-23, Anserma. Por favor confírmenos su asistencia respondiendo este mensaje; si no puede venir, avísenos para darle el cupo a otro paciente.';
  const porCod = cod => AG.L.find(c => c.codigo === cod);
  function enlazar() {
    document.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => accion(b.dataset.ag, porCod(b.dataset.c)));
    document.querySelectorAll('[data-agtipo]').forEach(s => s.onchange = async () => {
      if (!s.value) return; const c = porCod(s.dataset.agtipo);
      const { error } = await sb.from('citas').update({ tipo_usuario: s.value, tipo_verificado: true }).eq('codigo', c.codigo);
      if (error) return toast('No se pudo: ' + error.message); c.tipo_usuario = s.value; c.tipo_verificado = true; toast('✔ Tipo verificado: ' + s.value); pintar();
    });
  }
  async function accion(a, c) {
    if (!c) return;
    if (a === 'asignar') return dlgCita(c, {});
    if (a === 'llego') { try { if (typeof CITAS !== 'undefined' && !CITAS.some(x => x.codigo === c.codigo)) CITAS.push(c); asistio(c.codigo); } catch (e) { toast('Abra «Registrar paciente» y escriba el documento.'); } return; }
    let campos = null, cambio = null, t = '';
    if (a === 'pend') { campos = { estado: 'FECHA PENDIENTE', fecha: null, hora: 'Por confirmar', gestion: 'ASIGNADA SIN FECHA', gestion_por: YO.nombre }; cambio = { estado: 'FECHA PENDIENTE', fecha: null, hora: 'Por confirmar' }; t = 'Quedó en «fecha pendiente».'; }
    if (a === 'cancelar') { const m = prompt('¿Por qué se cancela la cita de ' + c.paciente + '? (opcional)', ''); if (m === null) return; campos = { estado: 'CANCELADA', gestion: 'CANCELADA', gestion_por: YO.nombre, gestion_nota: m || null }; cambio = { estado: 'CANCELADA' }; t = 'Cita cancelada.'; }
    if (a === 'atendida') { campos = { estado: 'ATENDIDA', asistencia: 'ASISTIÓ' }; cambio = { estado: 'ATENDIDA', asistencia: 'ASISTIÓ' }; t = 'Marcada como atendida.'; }
    if (a === 'noasis') { campos = { estado: 'NO ASISTIÓ', asistencia: 'NO ASISTIÓ' }; cambio = { estado: 'NO ASISTIÓ', asistencia: 'NO ASISTIÓ' }; t = 'Marcada: no vino.'; }
    if (a === 'confirmar') { campos = { estado: 'CONFIRMADA', confirmada_en: new Date().toISOString(), confirmada_por: YO.nombre }; cambio = { estado: 'CONFIRMADA' }; }
    if (!campos) return;
    const ok = await cambiarCita(c, campos, cambio); if (!ok) return;
    Object.assign(c, campos);
    if (a === 'confirmar') { dlgConfirmada(c); autoWa(c); }
    else toast('✔ ' + t);
    pintar();
  }
  /* Envío automático: solo si gerencia lo prendió (plantilla cita_programada_ami aprobada en Meta) */
  function autoWa(c) {
    if (!(window.TP_WA && TP_WA.cita_ttp) || !cel10(c.celular) || !c.fecha) return;
    sb.functions.invoke('avisos-wa', { body: { accion: 'cita_programada', codigo: c.codigo } }).then(({ data }) => toast(data && data.ok ? '📲 WhatsApp automático con día y hora enviado.' : '⚠️ WhatsApp automático no enviado: ' + ((data && data.error) || ''), 6000));
  }
  function dlgConfirmada(c) {
    const cel = cel10(c.celular), v = $('agDlg'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="agDlg" class="agm"><div class="card"><h3 style="margin:0 0 6px;color:var(--v)">✅ Cita confirmada</h3><p style="margin:0 0 10px"><b>' + esc(c.paciente) + '</b> · ' + esc(c.especialidad) + '<br>' + fechaLarga(c.fecha) + ' a las ' + esc(hora12(c.hora)) + '</p>' +
      (cel ? '<a class="btn" style="display:block;text-align:center" target="_blank" rel="noopener" id="agWaOk" href="' + wa(cel, txtConfirma(c)) + '">📲 Enviar confirmación por WhatsApp</a><p class="muted" style="font-size:12px;margin:6px 0 0">Se abre WhatsApp con el mensaje listo; solo toque enviar.' + (window.TP_WA && TP_WA.cita_ttp ? ' También se envió el aviso automático.' : '') + '</p>' : '<div class="aviso nar">La cita no tiene celular: confírmele por llamada.</div>') +
      '<div style="margin-top:12px;text-align:right"><button class="btn sec" id="agDlgX">Listo</button></div></div></div>');
    $('agDlgX').onclick = () => $('agDlg').remove();
  }

  /* ---------- Nueva cita / asignar día y hora ---------- */
  async function dlgCita(c, pre) {
    if (!puedeAgendar()) return toast('Su cargo solo puede ver la agenda.');
    if (!AG.ESP.length) await cargarEsp();
    const nombres = [...new Set(AG.ESP.map(e => e.nombre))].sort();
    const v = $('agDlg'); if (v) v.remove();
    const esp = (c && c.especialidad) || pre.esp || (AG.esp && nombres.indexOf(AG.esp) >= 0 ? AG.esp : 'Medicina general');
    const fecha0 = pre.fecha || (c && c.fecha && c.fecha >= hoyISO() ? c.fecha : (c && c.fecha_deseada && c.fecha_deseada >= hoyISO() ? c.fecha_deseada : hoyISO()));
    document.body.insertAdjacentHTML('beforeend', '<div id="agDlg" class="agm"><div class="card"><h3 style="margin:0 0 4px;color:var(--v)">' + (c ? '📅 Asignar día y hora' : '+ Nueva cita') + '</h3>' +
      (c ? '<p class="muted" style="margin:0 0 8px"><b>' + esc(c.paciente) + '</b> · ' + esc(fuente(c)[1]) + (c.notas ? '<br>' + esc(String(c.notas).slice(0, 200)) : '') + '</p>' : '<p class="muted" style="margin:0 0 8px">Todas las citas se registran como <b>Particular</b>; el tipo (TTP, convenio) se verifica después en la bandeja.</p>') +
      '<div class="grid g2"><div><label>Especialidad</label><select id="dgEsp">' + nombres.map(n => '<option' + (n === esp ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>' +
      '<div><label>Fecha</label><input type="date" id="dgFecha" min="' + hoyISO() + '" value="' + fecha0 + '"><label style="text-transform:none;font-weight:600;margin-top:6px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dgPend" style="width:auto"> Fecha pendiente (el especialista no ha dado fecha)</label></div></div>' +
      '<label style="margin-top:8px">Hora</label><div id="dgInfo" class="muted" style="font-size:13px"></div><div class="hrs" id="dgHoras"></div>' +
      (c ? '' : '<div class="grid g2" style="margin-top:10px"><div><label>Documento</label><input id="dgDoc" inputmode="numeric"></div><div><label>Celular</label><input id="dgCel" inputmode="numeric" placeholder="3XX XXX XXXX"></div><div style="grid-column:1/-1"><label>Nombre y apellidos</label><input id="dgPac"></div><div style="grid-column:1/-1"><label>Motivo / nota</label><input id="dgMot" maxlength="300"></div></div>') +
      '<div id="dgMsg"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn sec" id="dgNo">Cerrar</button><button class="btn" id="dgOk">Guardar</button></div></div></div>');
    let horaSel = pre.hora || '';
    const refrescar = async () => {
      const pend = $('dgPend').checked; $('dgFecha').disabled = pend;
      if (pend) { $('dgHoras').innerHTML = ''; $('dgInfo').textContent = 'Queda en la bandeja como «fecha pendiente» hasta que el especialista dé fecha.'; return; }
      $('dgInfo').textContent = 'Buscando horas libres…';
      const r = await horasLibres($('dgEsp').value, $('dgFecha').value, c && c.codigo);
      if (!r.ok) { $('dgHoras').innerHTML = ''; $('dgInfo').innerHTML = '⚠️ ' + esc(r.msg); return; }
      if (horaSel && r.horas.indexOf(horaSel) < 0) horaSel = '';
      $('dgInfo').textContent = r.horas.length ? r.horas.length + ' turnos libres · cada ' + r.paso + ' min' : 'No quedan turnos libres ese día.';
      $('dgHoras').innerHTML = r.horas.map(h => '<button type="button" data-h="' + h + '" class="' + (h === horaSel ? 'on' : '') + '">' + hora12(h) + '</button>').join('');
      document.querySelectorAll('#dgHoras [data-h]').forEach(b => b.onclick = () => { horaSel = b.dataset.h; document.querySelectorAll('#dgHoras button').forEach(x => x.classList.toggle('on', x === b)); });
    };
    $('dgEsp').onchange = refrescar; $('dgFecha').onchange = refrescar; $('dgPend').onchange = refrescar;
    if (pre.pend) $('dgPend').checked = true;
    $('dgNo').onclick = () => $('agDlg').remove();
    if (!c) $('dgDoc').oninput = async () => {
      const doc = $('dgDoc').value.replace(/\D/g, ''); if (doc.length < 5) return;
      const { data } = await sb.from('pacientes').select('nombre,celular').eq('documento', doc).maybeSingle();
      if (data) { if (!$('dgPac').value) $('dgPac').value = data.nombre || ''; if (!$('dgCel').value && data.celular) $('dgCel').value = data.celular; }
    };
    $('dgOk').onclick = async () => {
      const pend = $('dgPend').checked, e = $('dgEsp').value, f = $('dgFecha').value;
      if (!pend && !horaSel) return msg('dgMsg', 'Escoja una hora (o marque «fecha pendiente»).', 'mal');
      const fila = AG.ESP.find(x => x.nombre === e) || {};
      $('dgOk').disabled = true;
      if (c) {
        const campos = pend ? { especialidad: e, fecha: null, hora: 'Por confirmar', estado: 'FECHA PENDIENTE', asignada_por: YO.nombre, gestion: 'ASIGNADA SIN FECHA', gestion_por: YO.nombre } : { especialidad: e, profesional: fila.profesional || c.profesional || null, fecha: f, hora: horaSel, estado: 'AGENDADA', asignada_por: YO.nombre, gestion: 'ASIGNADA', gestion_por: YO.nombre };
        const ok = await cambiarCita(c, campos, pend ? { estado: 'FECHA PENDIENTE', fecha: null, hora: 'Por confirmar' } : { estado: 'AGENDADA', fecha: f, hora: horaSel });
        $('dgOk').disabled = false; if (!ok) return;
        Object.assign(c, campos); $('agDlg').remove(); toast(pend ? '✔ Quedó con fecha pendiente.' : '✔ Cita asignada: ' + fechaLarga(f) + ' ' + hora12(horaSel) + '. Ahora confírmela con el paciente.', 6000);
        if (!pend) { AG.filtro = 'CONFIRMAR'; }
        pintar(); return;
      }
      const pac = $('dgPac').value.trim().toUpperCase().replace(/\s+/g, ' '), doc = $('dgDoc').value.replace(/\D/g, ''), cel = cel10($('dgCel').value);
      if (pac.split(' ').length < 2) { $('dgOk').disabled = false; return msg('dgMsg', 'Escriba nombre y apellido.', 'mal'); }
      if (!cel && !doc) { $('dgOk').disabled = false; return msg('dgMsg', 'Escriba al menos el celular o el documento.', 'mal'); }
      const t = new Date(Date.now() - 5 * 3600e3).toISOString(), codigo = 'N' + t.slice(2, 4) + t.slice(5, 7) + t.slice(8, 10) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      const nueva = { codigo, especialidad: e, profesional: fila.profesional || null, fecha: pend ? null : f, hora: pend ? 'Por confirmar' : horaSel, paciente: pac, documento: doc || null, celular: cel || null,
        tipo_usuario: 'Particular', tipo_verificado: false, motivo: $('dgMot').value.trim() || null, estado: pend ? 'FECHA PENDIENTE' : 'AGENDADA', gestion: pend ? 'ASIGNADA SIN FECHA' : 'ASIGNADA', gestion_por: YO.nombre, origen: 'App Nube 360',
        seccion: (typeof ACI_MAPA !== 'undefined' && ACI_MAPA[e]) || (/psicolog/i.test(e) ? 'PROCEDIMIENTOS' : 'PROCEDIMIENTOS'), asignada_por: YO.nombre, hoja_estado: 'PENDIENTE' };
      const { data, error } = await sb.from('citas').insert(nueva).select().single();
      $('dgOk').disabled = false;
      if (error) return msg('dgMsg', 'No se guardó: ' + esc(error.message), 'mal');
      if (doc) sb.from('pacientes').upsert({ documento: doc, nombre: pac, celular: cel || null }, { onConflict: 'documento' }).then(() => {});
      sb.from('bitacora').insert({ usuario: YO.nombre, accion: 'CITA NUEVA', tabla: 'citas', registro: codigo });
      AG.L.push(data || nueva); $('agDlg').remove();
      toast('✔ Cita ' + codigo + ' · ' + pac + (pend ? ' (fecha pendiente)' : ' · ' + fechaLarga(f) + ' ' + hora12(horaSel)), 6000);
      AG.filtro = pend ? 'LLAMAR' : 'CONFIRMAR'; pintar();
    };
    refrescar();
  }
  window.agNuevaCita = (esp, fecha, hora) => dlgCita(null, { esp, fecha, hora });

  /* ---------- Calendario semanal ---------- */
  async function pCalendario() {
    if (!AG.semana) { const h = hoyISO(), w = dow(h); AG.semana = sumaDias(h, w === 0 ? 1 : 1 - w); }
    const ini = AG.semana, fin = sumaDias(ini, 5), dias = [0, 1, 2, 3, 4, 5].map(i => sumaDias(ini, i));
    const nombres = [...new Set(AG.ESP.map(e => e.nombre))].sort();
    $('agCuerpo').innerHTML = '<div class="card" style="padding:10px 14px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;justify-content:space-between"><div style="display:flex;gap:6px;align-items:center"><button class="btn sec peq" id="cwAnt">◀</button><b style="min-width:180px;text-align:center">' + fCorta(ini) + ' – ' + fCorta(fin) + '</b><button class="btn sec peq" id="cwSig">▶</button><button class="btn sec peq" id="cwHoy">Hoy</button></div>' +
      '<div style="min-width:220px"><label>Especialista</label><select id="cwEsp"' + (soloVer() ? ' disabled' : '') + '><option value="">Todas (solo citas)</option>' + nombres.map(n => '<option' + (AG.esp === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div></div>' +
      (AG.esp && !esDiario(AG.esp) && puedeAgendar() ? '<div style="margin-top:8px"><button class="btn sec peq" id="cwPend">⏸ Agendar con fecha pendiente (' + esc(AG.esp) + ')</button> <span class="muted" style="font-size:12.5px">Para cuando el especialista aún no da fecha.</span></div>' : '') + '<p class="muted" style="margin:6px 0 0;font-size:13px">' + (AG.esp ? 'Toque un turno <b>libre</b> para agendar ahí. Colores: rojo por confirmar, verde confirmada, azul atendida, gris no vino.' : 'Escoja un especialista para ver sus turnos libres.') + '</p></div><div class="ag-sem" id="cwSem"><p class="muted">Cargando…</p></div>';
    $('cwAnt').onclick = () => { AG.semana = sumaDias(AG.semana, -7); pCalendario(); };
    $('cwSig').onclick = () => { AG.semana = sumaDias(AG.semana, 7); pCalendario(); };
    $('cwHoy').onclick = () => { AG.semana = null; pCalendario(); };
    $('cwEsp').onchange = e => { AG.esp = e.target.value; pCalendario(); };
    if ($('cwPend')) $('cwPend').onclick = () => dlgCita(null, { esp: AG.esp, pend: true });
    let qy = sb.from('citas').select('*').gte('fecha', ini).lte('fecha', fin).order('hora').limit(1000);
    if (AG.esp) qy = qy.eq('especialidad', AG.esp);
    const { data } = await qy;
    const C = (data || []).filter(c => !/CANCEL|REASIGN/i.test(c.estado || '') && (!soloVer() || esLab(c.especialidad)));
    const col = c => GR[grupo(c)][2];
    $('cwSem').innerHTML = dias.map(f => {
      const delDia = C.filter(c => c.fecha === f).sort((a, b) => porHora(a, b));
      let cuerpo = '';
      if (AG.esp) {
        const t = turnos(AG.esp, f);
        if (!t.ok) cuerpo = '<div class="ag-cerr">' + esc(t.msg.split('.')[0]) + '.</div>' + delDia.map(c => fila(c, col(c))).join('');
        else {
          const porH = {}; delDia.forEach(c => { porH[String(c.hora || '').slice(0, 5)] = c; });
          const ahora = new Date(Date.now() - 5 * 3600e3), lim = f === hoyISO() ? ahora.getUTCHours() * 60 + ahora.getUTCMinutes() : (f < hoyISO() ? 9999 : -1);
          cuerpo = t.horas.map(h => porH[h] ? fila(porH[h], col(porH[h])) : (amin(h) > lim && puedeAgendar() ? '<div class="ag-t libre" data-cwl="' + f + '|' + h + '"><b>' + h + '</b> + libre</div>' : '')).join('') +
            delDia.filter(c => t.horas.indexOf(String(c.hora || '').slice(0, 5)) < 0).map(c => fila(c, col(c))).join('');
        }
      } else cuerpo = delDia.length ? delDia.map(c => fila(c, col(c), true)).join('') : '<div class="ag-cerr">Sin citas.</div>';
      return '<div class="ag-dia' + (f === hoyISO() ? ' hoy' : '') + '"><h4><span>' + DC[dow(f)] + ' ' + f.slice(8) + '/' + f.slice(5, 7) + (FEST.indexOf(f) >= 0 ? ' · festivo' : '') + '</span><span class="muted">' + delDia.length + '</span></h4>' + cuerpo + '</div>';
    }).join('');
    document.querySelectorAll('[data-cwl]').forEach(b => b.onclick = () => { const [f, h] = b.dataset.cwl.split('|'); dlgCita(null, { esp: AG.esp, fecha: f, hora: h }); });
    document.querySelectorAll('[data-cwc]').forEach(b => b.onclick = () => verCita(C.find(c => c.codigo === b.dataset.cwc)));
  }
  const fila = (c, color, conEsp) => '<div class="ag-t" style="--c:' + color + '" data-cwc="' + esc(c.codigo) + '"><b>' + esc(String(c.hora || '').slice(0, 5)) + '</b><span>' + esc(String(c.paciente).split(' ').slice(0, 2).join(' ')) + (conEsp ? '<br><span class="muted" style="font-size:11px">' + esc(c.especialidad) + '</span>' : '') + '</span></div>';
  function verCita(c) {
    if (!c) return; if (!porCod(c.codigo)) AG.L.push(c);
    const v = $('agDlg'); if (v) v.remove();
    document.body.insertAdjacentHTML('beforeend', '<div id="agDlg" class="agm"><div style="max-width:420px;width:100%;margin:30px 0"><div id="agUna"></div><div style="text-align:right;margin-top:8px"><button class="btn sec" id="agDlgX" style="background:#fff">Cerrar</button></div></div></div>');
    $('agUna').innerHTML = '<div id="t-citas-tmp">' + tarjeta(porCod(c.codigo)) + '</div>';
    const caja = $('agUna'); caja.querySelectorAll('.ag-c').forEach(x => { x.style.cssText += ';background:#fff;border-radius:14px;padding:12px 14px;border-left:6px solid ' + GR[grupo(c)][2]; });
    caja.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { $('agDlg').remove(); accion(b.dataset.ag, porCod(b.dataset.c)); });
    $('agDlgX').onclick = () => $('agDlg').remove();
  }

  /* ---------- Recordar mañana ---------- */
  function pRecordar() {
    let f = sumaDias(hoyISO(), 1); while (dow(f) === 0 || FEST.indexOf(f) >= 0) f = sumaDias(f, 1);
    const L = AG.L.filter(c => c.fecha === f && ['CONFIRMAR', 'CONFIRMADA'].indexOf(grupo(c)) >= 0).sort((a, b) => porHora(a, b));
    const con = L.filter(c => cel10(c.celular)), faltan = con.filter(c => !c.recordada_en);
    $('agCuerpo').innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><h3 style="margin:0;color:var(--v)">🔔 Recordatorio de las citas del ' + fechaLarga(f) + '</h3><p class="muted" style="margin:4px 0 0">' + L.length + ' cita(s) · ' + (con.length - faltan.length) + ' recordada(s) · ' + faltan.length + ' por recordar' + (L.length - con.length ? ' · ' + (L.length - con.length) + ' sin celular (llamar)' : '') + '</p></div>' +
      (faltan.length ? '<button class="btn" id="rcSig">📲 Abrir el siguiente WhatsApp (' + faltan.length + ')</button>' : '<span class="ag-pill">✔ Todas recordadas</span>') + '</div>' +
      '<p class="muted" style="font-size:13px;margin:8px 0 0">WhatsApp no permite enviar a muchos a la vez desde la app: toque el botón, se abre el chat con el mensaje listo, envíelo y vuelva aquí para el siguiente.</p></div>' +
      (L.length ? '<div class="card"><table><tr><th>Hora</th><th>Paciente</th><th>Especialidad</th><th></th></tr>' + L.map(c => '<tr><td><b>' + esc(hora12(c.hora)) + '</b></td><td>' + esc(c.paciente) + '<br><span class="muted">' + (cel10(c.celular) || 'sin celular') + '</span></td><td>' + esc(c.especialidad) + '</td><td style="white-space:nowrap">' +
        (cel10(c.celular) ? '<a class="btn ' + (c.recordada_en ? 'sec ' : '') + 'peq" target="_blank" rel="noopener" data-rc="' + esc(c.codigo) + '" href="' + wa(c.celular, txtRecuerda(c)) + '">' + (c.recordada_en ? '✔ Recordada' : '📲 Recordar') + '</a>' : '<span class="muted">Llamar</span>') + '</td></tr>').join('') + '</table></div>' : '<div class="card"><p class="muted" style="margin:0">No hay citas pendientes para ese día.</p></div>');
    const marcar = async cod => { const c = porCod(cod); if (!c || c.recordada_en) return; c.recordada_en = new Date().toISOString(); c.recordada_por = YO.nombre; await sb.from('citas').update({ recordada_en: c.recordada_en, recordada_por: YO.nombre }).eq('codigo', cod); setTimeout(pRecordar, 400); };
    document.querySelectorAll('[data-rc]').forEach(a => a.addEventListener('click', () => marcar(a.dataset.rc)));
    if ($('rcSig')) $('rcSig').onclick = () => { const c = faltan[0]; window.open(wa(c.celular, txtRecuerda(c)), '_blank', 'noopener'); marcar(c.codigo); };
  }

  /* ---------- Fechas de especialistas ---------- */
  function pFechas() {
    const filas = AG.ESP.filter(e => !esDiario(e.nombre));
    $('agCuerpo').innerHTML = '<div class="card"><h3 style="margin:0 0 4px;color:var(--v)">👩‍⚕️ Fechas que dan los especialistas</h3><p class="muted" style="margin:0">Medicina general, psicología y laboratorio atienden de lunes a sábado. Los demás solo tienen agenda en las fechas que se ponen aquí. Todos atienden todo el día: lunes a viernes de 7:00 a. m. a 5:00 p. m. y sábados hasta las 12 m. Ecografías cada 10 min; el resto cada 20 min.</p></div>' +
      '<div class="ag-lista">' + filas.map(e => {
        const fs = (e.fechas || []).filter(f => f >= hoyISO()).sort(), esperan = AG.L.filter(c => c.especialidad === e.nombre && grupo(c) === 'LLAMAR').length;
        return '<div class="ag-c" style="--c:#13a37f"><h4>' + esc(e.nombre) + '</h4><div class="m">' + esc(e.profesional || 'Especialista') + ' · ' + (esperan ? '<b style="color:#c0392b">' + esperan + ' paciente(s) esperando fecha</b>' : 'nadie esperando') + '</div>' +
          '<div style="margin:6px 0">' + (fs.length ? fs.map(f => '<span class="ag-pill">' + fCorta(f) + (puedeAgendar() ? ' <a href="#" data-fq="' + e.id + '|' + f + '" style="color:#c0392b;text-decoration:none">✕</a>' : '') + '</span>').join('') : '<span class="muted">Sin fechas próximas</span>') + '</div>' +
          (puedeAgendar() ? '<div style="display:flex;gap:6px"><input type="date" min="' + hoyISO() + '" id="fa' + e.id + '" style="flex:1"><button class="btn peq" data-fa="' + e.id + '">Agregar fecha</button></div>' : '') +
          (esperan && puedeAgendar() ? '<div class="acc"><button class="btn sec peq" data-fver="' + esc(e.nombre) + '">Ver quiénes esperan</button></div>' : '') + '</div>';
      }).join('') + '</div>';
    const guardar = async (id, lista) => { const { error } = await sb.rpc('agenda_fijar_fechas', { p_esp: +id, p_fechas: lista }); if (error) return toast('No se pudo: ' + error.message); await cargarEsp(); pFechas(); toast('✔ Fechas guardadas'); };
    document.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => { const e = AG.ESP.find(x => x.id == b.dataset.fa), f = $('fa' + b.dataset.fa).value; if (!f) return toast('Escoja la fecha'); if (dow(f) === 0 || FEST.indexOf(f) >= 0) return toast('Ese día no hay servicio (domingo o festivo).'); guardar(e.id, (e.fechas || []).concat([f])); });
    document.querySelectorAll('[data-fq]').forEach(a => a.onclick = ev => { ev.preventDefault(); const [id, f] = a.dataset.fq.split('|'), e = AG.ESP.find(x => x.id == id); if (confirm('¿Quitar el ' + fechaLarga(f) + ' de ' + e.nombre + '?')) guardar(id, (e.fechas || []).filter(x => x !== f)); });
    document.querySelectorAll('[data-fver]').forEach(b => b.onclick = () => { AG.vista = 'bandeja'; AG.filtro = 'LLAMAR'; AG.esp = b.dataset.fver; pintar(); });
  }

  /* Contador de «por llamar» en el menú al iniciar sesión */
  const espera = setInterval(() => { if (window.YO || (typeof YO !== 'undefined' && YO)) { clearInterval(espera); if (typeof puedeVer === 'function' && puedeVer('citas')) cargar().catch(() => {}); } }, 1500);
})();
