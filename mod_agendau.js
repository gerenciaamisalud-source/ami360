/* AMI SALUD 360 Nube · AGENDA Y ATENCIÓN UNIFICADA (v102 · 14 dic 2026)
   Una sola pantalla para todos los servicios (medicina general, psicología, cada especialista, radiología, laboratorio…):
   - Arriba un botón por servicio con las citas del día; «Todos» muestra la lista general.
   - Cada cita pasa por: Agendada → Confirmó → Llegó → Atendida (cobrada). «Atender» abre el formulario de cobro
     que corresponde (consultas, laboratorios o especialistas) con el paciente ya puesto; al guardar, la cita queda atendida.
   - «Por gestionar»: solicitudes de la página, de la asistente del 311 y citas sin fecha, para llamar y agendar.
   Usa de index.html: sb, YO, $, esc, toast, hoyISO, irA, cambiarCita (si existe) y de mod_cuadros.js: czAtender. */
(function () {
  const A = { esp: [], filtro: null, fecha: null, tok: 0 };
  const hm = m => ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
  const mn = t => { const x = String(t || '').toLowerCase(), m = x.match(/(\d{1,2}):(\d{2})/); if (!m) return -1; let h = +m[1]; if (/p\.?\s*m/.test(x) && h < 12) h += 12; if (/a\.?\s*m/.test(x) && h === 12) h = 0; return h * 60 + (+m[2]); };
  const TIPOS = [['PARTICULAR', 'Particular'], ['PARTICULAR_10', 'Particular 10%'], ['TTP', 'TTP'], ['CONVENIO', 'Convenio']].filter(t => !(window.SIN_P10 && t[0] === 'PARTICULAR_10'));
  const ETQ2 = { TTP: 'TTP', PARTICULAR: 'Particular', PARTICULAR_10: 'Particular 10%', CONVENIO: 'Convenio' };
  const EST = { AGENDADA: ['⏳ Agendada', '#1c5d93'], CONFIRMADA: ['✅ Confirmó', '#0f8a63'], LLEGO: ['🚪 Llegó', '#6a3fb0'], ATENDIDA: ['💵 Atendida', '#0f6f5c'], 'NO ASISTIÓ': ['✖ No asistió', '#c0392b'], CANCELADA: ['🗑 Cancelada', '#7a7a7a'], PENDIENTE: ['📞 Por llamar', '#c46200'], 'FECHA PENDIENTE': ['📅 Fecha pendiente', '#c46200'] };
  const ICO = n => /CTEL DE VITAM/i.test(n) ? '💧' : /GENERAL/i.test(n) ? '🩺' : /PSICOL/i.test(n) ? '🧠' : /UROL/i.test(n) ? '🩺' : /RADIO|ECOGR/i.test(n) ? '🩻' : /OTORR/i.test(n) ? '👂' : /DERMA/i.test(n) ? '🧴' : /GINEC/i.test(n) ? '🌸' : /INTERNA/i.test(n) ? '🫀' : /LABORAL/i.test(n) ? '👷' : /LABORAT/i.test(n) ? '🧪' : /ORTOP/i.test(n) ? '🦴' : /PSIQUI/i.test(n) ? '💭' : /ESTÉT|ESTET/i.test(n) ? '✨' : '👩‍⚕️';
  const estado = c => c.estado === 'AGENDADA' ? (c.asistencia === 'LLEGÓ' ? 'LLEGO' : (c.confirmada_en ? 'CONFIRMADA' : 'AGENDADA')) : c.estado;
  const chip = e => { const x = EST[e] || [e, '#555']; return '<span style="background:' + x[1] + ';color:#fff;border-radius:20px;padding:2px 10px;font-size:12px;font-weight:800;white-space:nowrap">' + x[0] + '</span>'; };
  const fTxt = f => new Date(f + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  /* v166 · el mismo médico atiende dos servicios: comparten las horas para que no se crucen */
  const MISMO = [['Otorrinolaringología', 'Medicina laboral'], ['Medicina general', 'Cóctel de vitaminas']], juntos = n => MISMO.find(g => g.includes(n)) || [n];
  /* v232 · medicina laboral: recepción escoge si el trabajador pasa primero con Lina (ella toma los datos y el médico valora y firma) o directo con el médico */
  const esLab = n => /laboral/i.test(n || ''), conLina = () => false /* v252 · todos los laborales van directo con el doctor */, choca = (c, lina) => conLina(c) === !!lina, VIA = { LINA: ['🦺 Con Lina', '#8a5200', '#fff4e0'], MEDICO: ['🩺 Directo con el doctor', '#1c5d93', '#e8f1fb'] };
  const viaBtn = v => '<button type="button" class="chip" data-via="' + v + '" style="font-size:16px;padding:10px 16px">' + VIA[v][0] + '</button>';
  const viaChip = c => { const x = VIA[c.lab_via] || ['❓ ¿Lina o el doctor?', '#c0392b', '#fdecea']; return ' <button type="button" data-agc="via" data-cod="' + c.codigo + '" title="Cambiar" style="border:1.5px solid ' + x[1] + ';background:' + x[2] + ';color:' + x[1] + ';border-radius:20px;padding:3px 11px;font-size:13px;font-weight:800;cursor:pointer">' + x[0] + ' ▾</button>'; };
  function pideVia(c, sigue) {
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto';
    d.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Quién atiende el examen laboral" style="max-width:520px;width:100%;margin:0"><h3 style="margin:0 0 4px;color:var(--v)">🦺 ¿Con quién pasa ' + esc(c.paciente || '') + '?</h3><p class="muted" style="margin:0 0 12px">Examen de medicina laboral.</p><div style="display:grid;gap:10px"><button class="btn" data-v="LINA" style="text-align:left;background:#8a5200"><b style="font-size:17px">🦺 Con Lina</b><br><span style="font-weight:400">Al cobrarlo le llega a Lina. Ella llena los datos y el doctor lo valora y lo firma.</span></button><button class="btn" data-v="MEDICO" style="text-align:left"><b style="font-size:17px">🩺 Directo con el doctor</b><br><span style="font-weight:400">El doctor le hace todo el examen, en su agenda.</span></button><button class="btn sec" data-x>Cancelar</button></div></div>';
    document.body.appendChild(d); d.querySelector('[data-x]').onclick = () => d.remove();
    d.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => { const v = b.dataset.v; if (c.lab_via !== v) { d.querySelectorAll('button').forEach(x => x.disabled = true); const { error } = await sb.from('citas').update({ lab_via: v }).eq('codigo', c.codigo); if (error) { toast(error.message, 7000); d.querySelectorAll('button').forEach(x => x.disabled = false); return; } c.lab_via = v; } d.remove(); sigue(); });
  }
  const libreSab = J => !J; /* el sábado se corta a las 12 solo si ese día no tiene jornada registrada */
  async function esps() { if (A.esp.length) return A.esp; const { data } = await sb.from('especialidades').select('*').eq('activa', true).order('nombre'); A.esp = data || []; /* v213 · el cóctel lo atiende el médico general, en sus mismas horas */ const mg = A.esp.find(e => e.nombre === 'Medicina general'); if (mg && window.CV_NOMBRE && !A.esp.some(e => e.nombre === window.CV_NOMBRE)) { const i = A.esp.findIndex(e => e.nombre.localeCompare(window.CV_NOMBRE) > 0); A.esp.splice(i < 0 ? A.esp.length : i, 0, Object.assign({}, mg, { id: 'CV', nombre: window.CV_NOMBRE })); } return A.esp; }
  const nombres = () => [...new Set(A.esp.map(e => e.nombre))];
  /* v321 · «Agendar» sin fecha (asignada al profesional, fecha por establecer) ya es una cita gestionada: sale de las tareas «Por gestionar» del Inicio.
     Queda marcada gestion = 'ASIGNADA SIN FECHA' y se ve aparte en «📅 Asignadas sin fecha» para ponerle fecha cuando el especialista la dé. */
  const GSF = 'ASIGNADA SIN FECHA';
  window.AG_GSF = GSF; window.AG_PEND_OR = 'estado.eq.PENDIENTE,and(estado.eq."FECHA PENDIENTE",or(gestion.is.null,gestion.neq."' + GSF + '"))';
  async function cambiar(c, campos, cambio) {
    if (typeof cambiarCita === 'function') return cambiarCita(c, campos, cambio);
    const { error } = await sb.from('citas').update(Object.assign({}, campos, { hoja_estado: 'PENDIENTE', hoja_cambio: Object.assign({}, c.hoja_cambio || {}, cambio) })).eq('codigo', c.codigo);
    if (error) { toast('No se pudo: ' + error.message); return false; } return true;
  }

  /* v166 · cada cambio de la cita queda con quién, cuándo, qué y por qué */
  const anota = (c, que, motivo) => ({ cambios: (Array.isArray(c.cambios) ? c.cambios : []).concat([{ en: new Date().toISOString(), por: YO.nombre, que, motivo }]).slice(-30) });
  const antes = c => { if (/^Antes:/.test(c.gestion_nota || '')) return c.gestion_nota; const x = (Array.isArray(c.cambios) ? c.cambios : []).find(y => /^Salió de la agenda/.test(y.que || '')); return x && /PENDIENTE/.test(c.estado || '') ? 'Antes: ' + x.que.replace('Salió de la agenda del ', '') : ''; };
  const ultimo = c => { const x = (Array.isArray(c.cambios) ? c.cambios : []).slice(-1)[0]; return x ? '<br><span style="font-size:12.5px;color:#1c5d93">✏️ ' + esc(x.que) + ' · <b>Motivo:</b> ' + esc(x.motivo) + ' · ' + esc(String(x.por || '').split(' ')[0]) + ' ' + new Date(x.en).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }) + '</span>' : ''; };
  async function editar(c) {
    await esps(); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9000;display:grid;place-items:center;padding:14px;overflow:auto';
    const tip = String(c.tipo_usuario || '').toUpperCase().replace(' 10%', '_10').replace(' ', '_'), ns = nombres(), cs = Array.isArray(c.cambios) ? c.cambios : [];
    d.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Editar la cita" style="max-width:620px;width:100%;margin:0;max-height:94vh;overflow:auto"><h3 style="margin:0 0 4px;color:var(--v)">✏️ Editar la cita</h3><p class="muted" style="margin:0 0 10px">' + esc((c.fecha || '').split('-').reverse().join('/')) + ' · ' + esc(c.hora || '') + '. Corrija los datos o póngale esta hora a otro paciente. Para cambiar el día o la hora use «↪ Mover».</p>' +
      '<div class="grid g2"><div><label>Cédula</label><input data-e="documento" inputmode="numeric" value="' + esc(c.documento || '') + '"></div><div><label>Nombre completo</label><input data-e="paciente" value="' + esc(c.paciente || '') + '"></div><div><label>Celular (WhatsApp)</label><input data-e="celular" inputmode="numeric" value="' + esc(String(c.celular || '').replace(/\D/g, '').slice(-10)) + '"></div><div><label>Tipo de usuario</label><select data-e="tipo_usuario">' + TIPOS.map(t => '<option value="' + t[0] + '"' + (t[0] === tip ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div><div><label>Servicio</label><select data-e="especialidad">' + (ns.includes(c.especialidad) ? ns : [c.especialidad].concat(ns)).map(n => '<option' + (n === c.especialidad ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div><div><label>Motivo de la consulta</label><input data-e="motivo" value="' + esc(c.motivo || '') + '"></div></div>' +
      '<label style="margin-top:10px;display:block">¿Por qué se hace el cambio? (obligatorio)</label><input data-pq maxlength="200" placeholder="Ej.: estaba mal la cédula / el paciente cedió la cita a la esposa"><div data-m></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-g>Guardar el cambio</button><button class="btn sec" data-x>Cancelar</button></div>' +
      (cs.length ? '<h4 style="margin:14px 0 4px">Cambios anteriores</h4>' + cs.slice().reverse().map(x => '<div style="font-size:13px;border-top:1px solid #eef3f1;padding:5px 0">' + new Date(x.en).toLocaleString('es-CO') + ' · <b>' + esc(x.por) + '</b><br>' + esc(x.que) + '<br>Motivo: ' + esc(x.motivo) + '</div>').join('') : '') + '</div>';
    document.body.appendChild(d); const q = s => d.querySelector(s), mal = t => { q('[data-m]').innerHTML = '<div class="aviso mal">' + t + '</div>'; }; q('[data-x]').onclick = () => d.remove();
    q('[data-e=documento]').onchange = async ev => { const v = ev.target.value.replace(/\D/g, ''); if (v.length < 5 || v === String(c.documento || '')) return; const { data: p } = await sb.from('pacientes').select('nombre,celular').eq('documento', v).maybeSingle(); if (p) { q('[data-e=paciente]').value = p.nombre || ''; if (p.celular) q('[data-e=celular]').value = String(p.celular).replace(/\D/g, '').slice(-10); } };
    q('[data-g]').onclick = async () => { const v = k => q('[data-e=' + k + ']').value.trim(), N = { documento: v('documento').replace(/\D/g, ''), paciente: v('paciente').toUpperCase().replace(/\s+/g, ' '), celular: v('celular').replace(/\D/g, '').slice(-10), tipo_usuario: ETQ2[v('tipo_usuario')], especialidad: v('especialidad'), motivo: v('motivo') || null }, pq = q('[data-pq]').value.trim();
      if (N.documento.length < 4) return mal('Escriba la cédula.'); if (N.paciente.length < 5) return mal('Escriba nombre y apellido.'); if (!/^3\d{9}$/.test(N.celular)) return mal('El celular debe tener 10 números y empezar por 3.'); if (pq.length < 4) return mal('Escriba por qué se hace el cambio.');
      const T = { documento: 'Cédula', paciente: 'Paciente', celular: 'Celular', tipo_usuario: 'Usuario', especialidad: 'Servicio', motivo: 'Consulta' }, dif = Object.keys(N).filter(k => String(N[k] || '') !== String((k === 'celular' ? String(c.celular || '').replace(/\D/g, '').slice(-10) : c[k]) || '')); if (!dif.length) return mal('No ha cambiado ningún dato.');
      if (dif.includes('especialidad')) { N.seccion = (typeof ACI_MAPA !== 'undefined' && ACI_MAPA[N.especialidad]) || c.seccion; if (!juntos(c.especialidad).includes(N.especialidad)) { const { data } = await sb.from('citas').select('codigo,hora,estado,especialidad,lab_via').eq('fecha', c.fecha).in('especialidad', juntos(N.especialidad)); if ((data || []).some(x => choca(x, false) && x.codigo !== c.codigo && !/CANCEL|REASIGN|NO ASIST|PENDIENTE/i.test(x.estado) && mn(x.hora) === mn(c.hora))) return mal('Esa hora ya está ocupada en ' + esc(N.especialidad) + '. Use «↪ Mover».'); } }
      const que = dif.map(k => T[k] + ': ' + (c[k] || '—') + ' → ' + (N[k] || '—')).join(' · '); q('[data-g]').disabled = true;
      if (dif.includes('documento')) Object.assign(N, { confirmada_en: null, confirmada_por: null, asistencia: null });
      if (await cambiar(c, Object.assign(N, anota(c, que, pq)), { estado: c.estado, motivo: pq })) { d.remove(); toast('✔ Cita actualizada'); refrescar(); } else q('[data-g]').disabled = false; };
  }
  const refrescar = () => (A.embed ? A.embed() : vista());
  async function vista(modo) {
    A.embed = null;
    await esps(); A.fecha = A.fecha || hoyISO();
    const sec = $('t-cuadros'); if (!sec) return; if (sec.classList.contains('oculto')) irA('cuadros');
    window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    const f = A.fecha, mover = n => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); A.fecha = d.toISOString().slice(0, 10); vista(); };
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🗓️</div><div><h2>Agenda y atención</h2><p>Del agendamiento a la atención, todo en un solo lugar</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div>' +
      '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sec peq" id="agAnt">◀</button><input type="date" id="agF" value="' + f + '" style="max-width:170px"><button class="btn sec peq" id="agSig">▶</button><button class="btn sec peq" id="agHoy">Hoy</button><b style="text-transform:capitalize;color:var(--v)">' + esc(fTxt(f)) + '</b>' +
      '<span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="agNueva">＋ Agendar cita</button><button class="btn sec" id="agPend" style="border-color:#e0620c;color:#c46200">📞 Por gestionar <b id="agPendN">…</b></button></span></div>' +
      '<div id="agForm"></div><div id="agProx"></div><div id="agChips" class="cz-kpis" style="margin-bottom:10px"></div><div id="agBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    $('agAnt').onclick = () => mover(-1); $('agSig').onclick = () => mover(1); $('agHoy').onclick = () => { A.fecha = hoyISO(); vista(); }; $('agF').onchange = e => { if (e.target.value) { A.fecha = e.target.value; vista(); } };
    $('agNueva').onclick = () => form(null); $('agPend').onclick = () => pendientes();
    sb.from('citas').select('codigo', { count: 'exact', head: true }).or(window.AG_PEND_OR).then(r => { if ($('agPendN')) $('agPendN').textContent = r.count || 0; });
    if (modo === 'pend') return pendientes();
    proximas($('agProx'));
    const tok = ++A.tok;
    const { data } = await sb.from('citas').select('*').eq('fecha', f).order('hora');
    if (tok !== A.tok || !$('agBox')) return;
    const L = (data || []).filter(c => !/REASIGN|PENDIENTE/i.test(c.estado)).sort(porHora), cuenta = n => L.filter(c => c.especialidad === n && !/CANCEL/i.test(c.estado)).length;
    const res = X => { const at = X.filter(c => c.estado === 'ATENDIDA').length, no = X.filter(c => /NO ASIST/.test(c.estado)).length, ca = X.filter(c => /CANCEL/.test(c.estado)).length, pe = X.filter(c => !/ATENDIDA|NO ASIST|CANCEL/.test(c.estado)).length;
      return '✅ ' + at + ' atendida' + (at === 1 ? '' : 's') + ' · ⏳ ' + pe + ' por atender' + (no ? ' · ✖ ' + no + ' no vino' : '') + (ca ? ' · 🗑 ' + ca + ' cancelada' + (ca === 1 ? '' : 's') : ''); };
    const ns = [...new Set(nombres().concat(L.map(c => c.especialidad)))].filter(Boolean);
    $('agChips').innerHTML = '<div class="cz-k p1" data-agf="" style="cursor:pointer;' + (!A.filtro ? 'outline:3px solid var(--v)' : '') + '" data-ico="🗓️"><i>🗓️</i><span>Todos</span><b>' + L.filter(c => !/CANCEL/i.test(c.estado)).length + '</b><small>' + res(L) + '</small></div>' +
      ns.map((n, i) => '<div class="cz-k p' + ((i % 5) + 2) + '" data-agf="' + esc(n) + '" style="cursor:pointer;' + (A.filtro === n ? 'outline:3px solid var(--v)' : '') + '" data-ico="' + ICO(n) + '"><i>' + ICO(n) + '</i><span>' + esc(n) + '</span><b>' + cuenta(n) + '</b><small>' + res(L.filter(c => c.especialidad === n)) + '</small></div>').join('');
    $('agChips').querySelectorAll('[data-agf]').forEach(b => b.onclick = () => { A.filtro = b.dataset.agf || null; vista(); });
    const V = L.filter(c => !A.filtro || c.especialidad === A.filtro), grupos = {};
    V.forEach(c => (grupos[c.especialidad] = grupos[c.especialidad] || []).push(c));
    $('agBox').innerHTML = Object.keys(grupos).length ? Object.keys(grupos).map(n => '<div class="card" style="border-left:6px solid #1c5d93;padding:12px 14px"><h3 style="margin:0 0 8px;color:#1c5d93">' + ICO(n) + ' ' + esc(n) + ' <span class="muted" style="font-weight:400;font-size:14px">· ' + grupos[n].length + ' cita(s)' + (grupos[n][0].profesional ? ' · ' + esc(grupos[n][0].profesional) : '') + '</span></h3><div data-cuad="' + esc(n) + '"></div>' +
      grupos[n].map(c => fila(c)).join('') + '</div>').join('') : '<div class="card"><p class="muted" style="margin:0">No hay citas ' + (A.filtro ? 'de ' + esc(A.filtro) + ' ' : '') + 'este día. Toque «＋ Agendar cita».</p></div>';
    enlazar($('agBox'), V); cuadre(f, tok, grupos);
  }
  /* v217 · Lo que viene: cuántas citas hay cada día y cuáles puso el médico al terminar la consulta, para que recepción las vea sin cambiar de fecha */
  const h12 = t => { const m = mn(t), h = Math.floor(m / 60); return m < 0 ? String(t || '') : (h % 12 || 12) + ':' + ('0' + m % 60).slice(-2) + (h < 12 ? ' a. m.' : ' p. m.'); };
  async function proximas(box, ES) {
    if (!box) return; let q = sb.from('citas').select('codigo,fecha,hora,paciente,especialidad,profesional,estado,historia_id,registrada,asignada_por').gt('fecha', hoyISO()).in('estado', ['AGENDADA']).order('fecha').limit(400); if (ES) q = q.in('especialidad', ES);
    const { data, error } = await q; if (error || !box.isConnected) return; const L = (data || []).slice().sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : mn(a.hora) - mn(b.hora)); if (!L.length) { box.innerHTML = ''; return; }
    const F = {}; L.forEach(c => F[c.fecha] = (F[c.fecha] || 0) + 1); const dia = f => new Date(f + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }), M = L.filter(c => c.historia_id && new Date(c.registrada) > new Date(Date.now() - 3 * 864e5));
    box.innerHTML = '<div class="card" style="border-left:6px solid #0f8a63;padding:12px 14px"><b style="color:#0b5c4b;font-size:16px">📌 Próximas citas</b><div class="chips" style="margin-top:6px">' + Object.keys(F).slice(0, 12).map(f => '<button type="button" class="chip" data-pxd="' + f + '">' + esc(dia(f)) + ' · <b>' + F[f] + '</b></button>').join('') + '</div>' +
      (M.length ? '<div style="margin-top:10px"><b>🩺 Las agendó el médico</b>' + M.map(c => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:7px 0;border-top:1px solid #e1ece8;margin-top:5px"><span style="flex:1;min-width:210px"><b>' + esc(c.paciente || '') + '</b><br><span style="font-size:14px">' + esc(fTxt(c.fecha)) + ', <b>' + esc(h12(c.hora)) + '</b> · ' + esc(c.especialidad) + '</span></span><button type="button" class="btn sec peq" data-pxd="' + c.fecha + '">Ver ese día</button></div>').join('') + '</div>' : '') + '</div>';
    box.querySelectorAll('[data-pxd]').forEach(b => b.onclick = () => window.agUFecha(b.dataset.pxd));
  }
  /* Citas que el paciente ya tiene por delante, para no agendarlo dos veces */
  /* v294 · solo cuenta como «ya tiene cita» la que tiene fecha y hora reales; las solicitudes sin hora (web/asistente) no bloquean */
  const esReal = c => c && c.estado === 'AGENDADA' && !!c.fecha && !!c.hora && !/por confirmar/i.test(String(c.hora));
  const yaTiene = async (doc, menos) => { if (String(doc).length < 5) return []; const { data } = await sb.from('citas').select('codigo,fecha,hora,especialidad,profesional,estado').eq('documento', doc).in('estado', ['AGENDADA', 'FECHA PENDIENTE', 'PENDIENTE']).limit(30).then(x => x, () => ({})); return (data || []).filter(c => c.codigo !== menos && (!c.fecha || c.fecha >= hoyISO())); };
  const diceCita = c => c.especialidad + (c.fecha ? ' el ' + fTxt(c.fecha) + ' a las ' + h12(c.hora) : ', sin fecha todavía');

  /* v136 · lo que hay que cuadrarle (pagarle) al especialista ese día: suma de lo que se le liquida por cada atención ya cobrada */
  const pl = v => '$' + Math.round(Number(v) || 0).toLocaleString('es-CO');
  async function cuadre(f, tok, grupos) {
    const MP = typeof ACI_MAPA !== 'undefined' ? ACI_MAPA : {}, N = Object.keys(grupos).filter(n => MP[n] && !/^(CONSULTA|LABORATORIO)$/.test(MP[n])); if (!N.length) return;
    const { data, error } = await sb.from('atenciones').select('id,paciente,seccion,tipo_usuario,valor,liq_esp,liq_esp_pendiente,estado,cita_codigo').eq('fecha', f).in('seccion', [...new Set(N.map(n => MP[n]))]).order('id'); if (tok !== A.tok) return;
    N.forEach(n => { const z = [...document.querySelectorAll('[data-cuad]')].find(x => x.dataset.cuad === n); if (!z) return; if (error) { z.innerHTML = '<div class="aviso mal" style="margin:0 0 8px">No se pudo leer lo del especialista: ' + esc(error.message) + '</div>'; return; }
      const F = (data || []).filter(a => a.seccion === MP[n] && a.estado !== 'ANULADA').map(a => { const L = Array.isArray(a.liq_esp) ? a.liq_esp : []; return { p: a.paciente, t: ETQ2[a.tipo_usuario] || a.tipo_usuario || '', s: L.map(x => x.nombre).filter(Boolean).join(' + '), v: L.reduce((x, y) => x + (Number(y.liquida) || 0), 0), d: !!a.liq_esp_pendiente || !L.length }; });
      const tot = F.reduce((x, a) => x + a.v, 0), pd = F.filter(a => a.d).length, fal = grupos[n].filter(c => !/ATENDIDA|NO ASIST|CANCEL/.test(c.estado)).length, pr = grupos[n].map(c => c.profesional).find(Boolean);
      z.innerHTML = '<details style="background:linear-gradient(135deg,#0f6f5c,#1fa77f);color:#fff;border-radius:14px;padding:10px 14px;margin:0 0 10px"><summary style="cursor:pointer;display:flex;gap:12px;align-items:center;flex-wrap:wrap;list-style:none"><span style="font-size:26px">💰</span><span style="flex:1;min-width:190px"><b>Para cuadrarle ' + (pr ? 'a ' + esc(pr) : 'al especialista') + '</b><br><span style="font-size:13px;opacity:.95">' + F.length + (F.length === 1 ? ' paciente cobrado' : ' pacientes cobrados') + (fal ? (fal === 1 ? ' · falta 1' : ' · faltan ' + fal) + ' por cobrar' : '') + (pd ? ' · <b style="background:#e0620c;border-radius:8px;padding:1px 7px">' + pd + ' por definir</b>' : '') + '</span></span><b style="font-size:27px">' + pl(tot) + '</b><span style="font-size:12.5px;text-decoration:underline">Ver detalle</span></summary>' +
        (F.length ? '<div style="background:#fff;color:#1d3a33;border-radius:10px;margin-top:10px;padding:6px 10px;overflow-x:auto"><table style="width:100%"><tr><th>Paciente</th><th>Servicio</th><th>Usuario</th><th class="der">Se le paga</th></tr>' + F.map(a => '<tr><td>' + esc(a.p || '') + '</td><td style="font-size:13px">' + esc(a.s || '—') + '</td><td>' + esc(a.t) + '</td><td class="der"><b' + (a.d ? ' style="color:#c46200">Por definir' : '>' + pl(a.v)) + '</b></td></tr>').join('') + '<tr><th colspan="3">Total para cuadrarle</th><th class="der">' + pl(tot) + '</th></tr></table>' + (pd ? '<p style="margin:6px 0 2px;font-size:13px;color:#c46200">Lo que dice «Por definir» no está sumado: consulte con gerencia.</p>' : '') + '</div>' : '<p style="margin:8px 0 0;font-size:13px">Va sumando solo, a medida que usted cobra cada consulta.</p>') + '</details>'; });
  }
  function fila(c) {
    const e = estado(c), fin = /ATENDIDA|CANCEL|NO ASIST/.test(e), cel = String(c.celular || '').replace(/\D/g, '').slice(-10);
    return '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid #eef3f1"><b style="min-width:58px;font-size:16px;color:#1d3a33">' + esc(c.hora || '') + '</b>' +
      '<div style="flex:1;min-width:200px"><b>' + esc(c.paciente || '') + '</b> ' + chip(e)  + '<br><span class="muted" style="font-size:12.5px">C.C. ' + esc(c.documento || '') + ' · ' + esc(c.tipo_usuario || '') + (cel ? ' · ' + cel : '') + (c.motivo ? ' · ' + esc(c.motivo) : '') + (c.origen ? ' · ' + esc(c.origen) : '') + '</span>' + (window.queViene && !/CANCEL|NO ASIST/.test(e) ? window.queViene(c, null, !fin) : '') + (/NO ASIST|CANCEL/.test(e) ? '<br><span style="font-size:12.5px;color:#c0392b"><b>¿Por qué no se atendió?</b> ' + esc(c.gestion_nota || 'sin motivo anotado') + '</span>' : '') + ultimo(c) + '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (fin ? '' :
        (e === 'AGENDADA' ? '<button class="btn sec peq" data-agc="conf" data-cod="' + c.codigo + '">✅ Confirmó</button>' : '') +
        (e !== 'LLEGO' ? '<button class="btn sec peq" data-agc="llego" data-cod="' + c.codigo + '">🚪 Llegó</button>' : '') +
        (c.especialidad === window.CV_NOMBRE ? '<span class="muted" style="font-size:12.5px;max-width:230px">' + (e === 'LLEGO' ? '🩺 Está con el médico. El cobro le sale en «Procedimientos que facturé».' : 'Al llegar pasa al médico; después se cobra.') + '</span>' : '<button class="btn peq" data-agc="atender" data-cod="' + c.codigo + '">💵 Atender y cobrar</button>') +
        '<button class="btn sec peq" data-agc="editar" data-cod="' + c.codigo + '">✏️ Editar</button>' +
        '<button class="btn sec peq" data-agc="mover" data-cod="' + c.codigo + '">↪ Mover</button>' +
        '<button class="btn sec peq" data-agc="no" data-cod="' + c.codigo + '" style="color:#c0392b">✖ No vino</button>' +
        '<button class="btn sec peq" data-agc="cancel" data-cod="' + c.codigo + '" style="color:#7a7a7a">🗑</button>') +
        (esLab(c.especialidad) && c.documento && !/CANCEL|NO ASIST/.test(e) ? '<button class="btn sec peq" data-lbf="' + c.codigo + '">🦺 Datos de la empresa</button>' : '') + (fin || !c.documento ? '' : '<button class="btn sec peq" onclick="consAgenda(this)" data-cons="' + esc(JSON.stringify({ d: String(c.documento), n: c.paciente, e: c.especialidad })) + '">📝 Consentimiento</button>') +
        (cel ? '<a class="btn sec peq" target="_blank" rel="noopener" href="https://wa.me/57' + cel + '">WhatsApp</a>' : '') + '</div></div>';
  }
  function enlazar(box, L) {
    if (window.lbfPinta) window.lbfPinta(box, L);
    box.querySelectorAll('[data-agc]').forEach(b => b.onclick = async () => {
      const c = L.find(x => x.codigo === b.dataset.cod); if (!c) return; const a = b.dataset.agc, ahora = new Date().toISOString();
      if (a === 'conf') { if (await cambiar(c, { confirmada_en: ahora, confirmada_por: YO.nombre }, { confirmada: YO.nombre })) { toast('✅ Confirmada'); refrescar(); } }
      else if (a === 'llego') { const sigue = async () => { if (await cambiar(c, { asistencia: 'LLEGÓ' }, { asistencia: 'LLEGÓ' })) { toast('🚪 ' + c.paciente + ' está en sala de espera'); refrescar(); } }; const s2 = () => window.lbfExigir ? window.lbfExigir(c, sigue) : sigue(); if (window.pacExigir) window.pacExigir(c, s2); else s2(); }
      else if (a === 'via') pideVia(c, () => { toast(VIA[c.lab_via][0]); refrescar(); });
      else if (a === 'atender') { const sigue = () => { if (window.czAtender) window.czAtender(c); else toast('Actualice la página (F5).'); }, s2 = () => window.lbfExigir ? window.lbfExigir(c, sigue) : sigue(); if (window.pacExigir) window.pacExigir(c, s2); else s2(); }
      else if (a === 'no' || a === 'cancel') {
        const m = (prompt((a === 'no' ? c.paciente + ' no vino a la cita.' : '¿Cancelar la cita de ' + c.paciente + '?') + '\n¿Por qué no se atendió? (ej.: no contestó, se le olvidó, viajó, no tenía plata, el especialista no vino):', '') || '').trim();
        if (!m) { toast('Escriba por qué no se atendió para poder guardarlo.'); return; }
        const est = a === 'no' ? 'NO ASISTIÓ' : 'CANCELADA', campos = { estado: est, gestion_nota: m, gestion_por: YO.nombre }; if (a === 'no') campos.asistencia = 'NO ASISTIÓ';
        if (await cambiar(c, campos, { estado: est, motivo: m })) { toast(a === 'no' ? 'Marcada como no asistió' : 'Cita cancelada'); refrescar(); } }
      else if (a === 'editar') editar(c);
      else if (a === 'mover') form(null, c);
    });
  }

  /* Formulario: agendar una cita nueva, agendar una solicitud pendiente (c) o mover una cita */
  async function form(sol, mov) {
    await esps(); const base = sol || mov || {}, box = $('agForm'); if (!box) return; window.scrollTo(0, 0);
    const iE = Math.max(0, A.esp.findIndex(e => e.nombre === (base.especialidad || A.filtro)));
    box.innerHTML = '<div class="card" style="border:2px solid #0f6f5c"><h3 style="margin:0 0 10px;color:var(--v)">' + (mov ? '↪ Mover la cita de ' + esc(mov.paciente) : sol ? '📅 Agendar a ' + esc(sol.paciente || '') : '＋ Agendar cita') + '</h3>' +
      '<div id="anPac"></div><div id="anYa"></div><div class="grid g2"><div><label>Cédula</label><input id="anDoc" inputmode="numeric" value="' + esc(base.documento || '') + '"' + (mov ? ' disabled' : '') + '></div><div><label>Nombre completo</label><input id="anNom" value="' + esc(base.paciente || '') + '"' + (mov ? ' disabled' : '') + '></div>' +
      '<div><label>Celular (WhatsApp)</label><input id="anCel" inputmode="numeric" value="' + esc(String(base.celular || '').replace(/\D/g, '').slice(-10)) + '"></div><div><label>Tipo de usuario</label><select id="anTipo">' + TIPOS.map(t => '<option value="' + t[0] + '"' + ((base.tipo_usuario || '').toUpperCase().replace(' 10%', '_10').replace(' ', '_') === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div>' +
      '<div><label>¿Con quién? (servicio)</label><select id="anEsp">' + A.esp.map((e, i) => '<option value="' + i + '"' + (i === iE ? ' selected' : '') + '>' + ICO(e.nombre) + ' ' + esc(e.nombre) + (e.profesional ? ' · ' + esc(e.profesional) : '') + '</option>').join('') + '</select></div>' +
      '<div id="anViaB" style="grid-column:1/-1;display:none"><label>¿Con quién pasa el trabajador?</label><div class="chips">' + viaBtn('LINA') + viaBtn('MEDICO') + '</div><div class="muted" id="anViaT" style="font-size:13px;margin-top:4px"></div></div>' +
      '<div><label>Fecha</label><input type="date" id="anFecha" min="' + hoyISO() + '" value="' + (base.fecha && base.fecha >= hoyISO() ? base.fecha : base.fecha_deseada && base.fecha_deseada >= hoyISO() ? base.fecha_deseada : (A.fecha >= hoyISO() ? A.fecha : hoyISO())) + '"><label style="display:flex;gap:6px;align-items:center;text-transform:none;font-weight:400;margin-top:4px"><input type="checkbox" id="anSin" style="width:16px;height:16px"> Todavía sin fecha (el especialista no ha dado fecha)</label></div></div>' +
      '<label style="margin-top:8px;display:block">Hora</label><div id="anHoras" class="chips"></div><div class="muted" id="anInfo" style="font-size:12.5px;margin-top:4px"></div>' +
      '<label style="margin-top:8px;display:block">Motivo / nota</label><input id="anMot" value="' + esc(base.motivo || '') + '" placeholder="Ej.: control, primera vez, lectura de exámenes">' + (mov ? '<label style="margin-top:8px;display:block">¿Por qué se cambia la cita? (obligatorio)</label><input id="anPq" maxlength="200" placeholder="Ej.: el paciente pidió otra hora">' : sol && antes(sol) ? '<div class="aviso" style="margin-top:8px">🕘 ' + esc(antes(sol)) + '</div>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="anGuardar">' + (mov ? 'Mover cita' : 'Agendar') + '</button><button class="btn sec" id="anCancelar">Cancelar</button></div><div id="anMsg"></div></div>';
    let H = null, via = 'MEDICO';
    const horas = async () => { H = null; const e = A.esp[+$('anEsp').value], lab = !!e && esLab(e.nombre), lina = lab && via === 'LINA'; $('anViaB').style.display = 'none'; $('anViaB').querySelectorAll('[data-via]').forEach(b => { b.classList.toggle('on', b.dataset.via === via); b.onclick = () => { via = b.dataset.via; horas(); }; }); $('anViaT').textContent = !via ? 'Escoja una opción para ver las horas.' : lina ? 'Lina llena los datos y el doctor lo valora y lo firma. Se puede agendar cualquier día de atención.' : 'El doctor le hace todo el examen, en las horas de su jornada.'; const sin = $('anSin').checked, f = $('anFecha').value, hb = $('anHoras'); $('anFecha').disabled = sin; hb.innerHTML = '';
      if (!e) return; if (lab && !via) { $('anInfo').textContent = ''; return; } if (sin) { $('anInfo').textContent = 'Queda en «Por gestionar» con fecha pendiente; se le llama cuando haya fecha.'; return; }
      if (!f) return; const d = new Date(f + 'T12:00:00'), letra = ['D', 'L', 'M', 'X', 'J', 'V', 'S'][d.getDay()];
      if (d.getDay() === 0) { $('anInfo').textContent = 'Los domingos no se atiende.'; return; }
      const aviso = !lina && (e.dias || []).length && e.dias.indexOf(letra) < 0 ? ' Ojo: normalmente no atiende ese día (atiende: ' + e.dias.join(' ') + ').' : '';
      /* Turnos: los que tenga configurados la especialidad; si no tiene, de 7:00 a. m. a 5:00 p. m. (sábados hasta las 12:00) */
      /* v115: si el especialista registró jornada ese día, se usa su hora de inicio y fin; los sábados hasta las 12:00 */
      const { data: J } = lina ? { data: null } : await sb.from('esp_jornadas').select('desde,hasta').eq('especialidad', e.nombre).eq('fecha', f).maybeSingle();
      let tramos = lina ? [['07:00', '17:00']] : J ? [[String(J.desde).slice(0, 5), String(J.hasta).slice(0, 5)]] : e.manana_desde || e.tarde_desde ? [[e.manana_desde, e.manana_hasta], [e.tarde_desde, e.tarde_hasta]] : [['07:00', '17:00']];
      if (d.getDay() === 6 && libreSab(J)) tramos = tramos.map(([a, b]) => [a, b && mn(b) > mn('12:00') ? '12:00' : b]);
      const jor = J ? ' Jornada de ese día: ' + String(J.desde).slice(0, 5) + ' a ' + String(J.hasta).slice(0, 5) + '.' : '';
      const libres = []; tramos.forEach(([a, b]) => { if (a && b) for (let m = mn(a); m + (e.minutos_cita || 20) <= mn(b); m += (e.minutos_cita || 20)) libres.push(hm(m)); });
      const { data } = await sb.from('citas').select('hora,estado,codigo,especialidad,lab_via').eq('fecha', f).in('especialidad', juntos(e.nombre)); const oc = {}; (data || []).forEach(c => { if (choca(c, lina) && !/CANCEL|REASIGN|NO ASIST|PENDIENTE/i.test(c.estado) && (!mov || c.codigo !== mov.codigo)) oc[hm(mn(c.hora))] = 1; });
      let L = libres; if (f === hoyISO()) { const n = new Date(Date.now() - 5 * 3600e3), lim = n.getUTCHours() * 60 + n.getUTCMinutes(); L = L.filter(h => mn(h) >= lim); }
      hb.innerHTML = L.map(h => '<button type="button" class="chip" data-anh="' + h + '"' + (oc[h] ? ' disabled style="opacity:.35;text-decoration:line-through"' : '') + '>' + h + '</button>').join('') || '<span class="muted">Sin horas ese día.</span>';
      hb.querySelectorAll('[data-anh]:not([disabled])').forEach(b => b.onclick = () => { window._agYa = false; H = b.dataset.anh; hb.querySelectorAll('[data-anh]').forEach(x => x.classList.toggle('on', x === b)); });
      $('anInfo').textContent = L.filter(h => !oc[h]).length + ' horas libres · citas de ' + (e.minutos_cita || 20) + ' min.' + jor + aviso;
      if (f === hoyISO() && !mov) { const ya = document.createElement('button'); ya.type = 'button'; ya.className = 'chip'; ya.style.cssText = 'background:#fff4e0;border-color:#e0620c;color:#c46200;font-weight:700'; ya.textContent = '🚶 Llegó sin cita: atender ya';
        ya.onclick = () => { const n = new Date(Date.now() - 5 * 3600e3); H = hm(n.getUTCHours() * 60 + n.getUTCMinutes()); hb.querySelectorAll('[data-anh]').forEach(x => x.classList.remove('on')); ya.classList.add('on'); window._agYa = true; $('anInfo').textContent = 'Se agenda para ahora (' + H + ') y queda en sala de espera.'; };
        hb.prepend(ya); } };
    $('anEsp').onchange = horas; $('anFecha').onchange = horas; $('anSin').onchange = horas; horas();
    const este = (mov || sol || {}).codigo, pintaYa = async () => { const doc = $('anDoc').value.replace(/\D/g, ''), z = $('anYa'); let L = await yaTiene(doc, este); if (!z || $('anDoc').value.replace(/\D/g, '') !== doc) return; const LS = L.filter(c => !esReal(c)); L = L.filter(esReal); z.innerHTML = (L.length ? '<div class="aviso nar" style="margin-bottom:10px"><b>⚠️ Este paciente ya tiene cita:</b>' + L.map(c => '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px"><span style="flex:1;min-width:200px">' + esc(diceCita(c)) + '</span>' + (c.fecha ? '<button type="button" class="btn sec peq" data-yav="' + c.fecha + '">Ver esa cita</button>' : '') + '</div>').join('') + '</div>' : '') + (LS.length ? '<div class="aviso" style="margin-bottom:10px;background:#eef6fb;border-color:#9cc3dd">ℹ️ Tiene ' + LS.length + ' solicitud' + (LS.length === 1 ? '' : 'es') + ' sin hora (' + esc([...new Set(LS.map(c => c.especialidad || 'sin servicio'))].join(', ')) + '). Al agendar se cierran solas.</div>' : ''); z.querySelectorAll('[data-yav]').forEach(b => b.onclick = () => window.agUFecha(b.dataset.yav)); };
    if (!mov && base.documento) pintaYa();
    let auto = null; /* datos puestos solos: si cambia la cédula se borran, para no agendar con el nombre de otro */
    const pacPone = d => { auto = { doc: $('anDoc').value.replace(/\D/g, '') }; $('anNom').value = d.nombre || $('anNom').value; if (d.celular) $('anCel').value = d.celular; };
    if (!mov && base.documento && window.pacRevisar) window.pacRevisar(String(base.documento).replace(/\D/g, ''), $('anPac'), pacPone);
    $('anDoc').oninput = async () => { const doc = $('anDoc').value.replace(/\D/g, ''); if (auto && auto.doc !== doc) { $('anNom').value = ''; $('anCel').value = ''; $('anTipo').value = 'PARTICULAR'; auto = null; } if ($('anTipoAv')) $('anTipoAv').innerHTML = ''; pintaYa(); if (window.pacRevisar) window.pacRevisar(doc, $('anPac'), pacPone); if (doc.length < 5) return;
      const [t, p] = await Promise.all([sb.from('ttp').select('nombre').eq('documento', doc).maybeSingle(), sb.from('pacientes').select('nombre,celular').eq('documento', doc).maybeSingle()]);
      if ($('anDoc').value.replace(/\D/g, '') !== doc) return; if (p.data || t.data) auto = { doc };
      if (p.data) { if (!$('anNom').value) $('anNom').value = p.data.nombre; if (!$('anCel').value && p.data.celular) $('anCel').value = String(p.data.celular).replace(/\D/g, '').slice(-10); }
      if (t.data && !$('anNom').value) $('anNom').value = t.data.nombre; window.usuPoner(doc, 'anTipo'); };
    if (base.documento) window.usuPoner(base.documento, 'anTipo');
    $('anCancelar').onclick = () => { box.innerHTML = ''; };
    $('anGuardar').onclick = async () => {
      /* «Llegó sin cita: atender ya»: el paciente está presente, la ficha va completa antes de guardar */
      if (window._agYa && window.pacExigir && !window._agFichaOk) { const d0 = $('anDoc').value.replace(/\D/g, ''); if (d0.length < 4) return msg('anMsg', 'Escriba la cédula.', 'mal'); return window.pacExigir({ documento: d0, paciente: $('anNom').value, celular: $('anCel').value }, d => { window._agFichaOk = true; const b = $('anGuardar'); if (b) b.click(); window._agFichaOk = false; }); }
      const e = A.esp[+$('anEsp').value], sin = $('anSin').checked, nom = $('anNom').value.trim().toUpperCase().replace(/\s+/g, ' '), doc = $('anDoc').value.replace(/\D/g, ''), cel = $('anCel').value.replace(/\D/g, '').slice(-10);
      /* Antes de agendar, la ficha del paciente tiene que haberse creado o actualizado */
      const pb = $('anPac'); if (!mov && pb && window.pacRevisar && doc.length >= 5 && !(pb.dataset.doc === doc && pb.dataset.ok)) { const b = pb.querySelector('button'); if (pb.dataset.doc === doc && b) { msg('anMsg', 'Primero actualice la ficha del paciente.', 'nar'); return b.click(); } if (pb.dataset.doc !== doc && !/No pude consultar/.test(pb.textContent)) { msg('anMsg', 'Estoy revisando la ficha del paciente. Toque «Agendar» otra vez.', 'nar'); return window.pacRevisar(doc, pb, pacPone); } }
      const hora = sin ? 'Por confirmar' : H;
      if (!e) return msg('anMsg', 'Elija el servicio.', 'mal'); if (esLab(e.nombre) && !via) return msg('anMsg', 'Escoja si el trabajador pasa con Lina o directo con el doctor.', 'mal'); if (nom.length < 5) return msg('anMsg', 'Escriba nombre y apellido.', 'mal'); if (doc.length < 4) return msg('anMsg', 'Escriba la cédula.', 'mal'); if (!/^3\d{9}$/.test(cel)) return msg('anMsg', 'El celular es obligatorio: 10 números y empieza por 3.', 'mal');
      if (!sin && !$('anFecha').value) return msg('anMsg', 'Elija la fecha.', 'mal'); if (!sin && !hora) return msg('anMsg', 'Toque una hora libre.', 'mal');
      const pq = mov && $('anPq') ? $('anPq').value.trim() : ''; if (mov && pq.length < 4) return msg('anMsg', 'Escriba por qué se cambia la cita.', 'mal');
      if (!mov && !window._agYa && !$('anOtra')) { const R = (await yaTiene(doc, este)).filter(c => esReal(c) && juntos(e.nombre).includes(c.especialidad)); if (R.length) return msg('anMsg', '<b>Ya tiene cita de ' + esc(diceCita(R[0])).replace(/\.$/, '') + '.</b> No hay que agendarla otra vez.<label style="display:flex;gap:8px;align-items:center;margin-top:6px;text-transform:none;font-weight:400"><input type="checkbox" id="anOtraC" style="width:19px;height:19px"> Sí necesita otra cita además de esa</label>', 'nar'), $('anOtraC').onchange = x => { if (x.target.checked) { x.target.id = 'anOtra'; toast('Ahora toque «Agendar».'); } else x.target.id = 'anOtraC'; }; }
      const campos = { especialidad: e.nombre, profesional: e.profesional || null, fecha: sin ? null : $('anFecha').value, hora, celular: cel || null, tipo_usuario: ETQ2[$('anTipo').value], motivo: $('anMot').value.trim() || null, estado: sin ? 'FECHA PENDIENTE' : 'AGENDADA', seccion: (typeof ACI_MAPA !== 'undefined' && ACI_MAPA[e.nombre]) || (/PSICOL/i.test(e.nombre) ? 'CONSULTA' : 'PROCEDIMIENTOS'), asignada_por: YO.nombre, lab_via: esLab(e.nombre) ? via : null };
      if (!mov) Object.assign(campos, { gestion: sin ? GSF : 'ASIGNADA', gestion_por: YO.nombre }); /* v321 · queda gestionada: sale de «Por gestionar» */
      if (mov) Object.assign(campos, { recordada_en: null, recordada_por: null }, anota(mov, 'Movida: ' + [mov.especialidad, mov.fecha, mov.hora].filter(Boolean).join(' ') + ' → ' + [e.nombre, campos.fecha || 'sin fecha', hora].join(' '), pq));
      if (window._agYa) { campos.asistencia = 'LLEGÓ'; window._agYa = false; }
      $('anGuardar').disabled = true; let error, codigo;
      if (mov || sol) { codigo = (mov || sol).codigo; const ok = await cambiar(mov || sol, Object.assign(campos, mov ? {} : { paciente: nom, documento: doc }), { estado: campos.estado, fecha: campos.fecha, hora, por: YO.nombre }); error = ok ? null : { message: 'no se guardó' }; }
      else { const t = new Date(Date.now() - 5 * 3600e3).toISOString(); codigo = 'N' + t.slice(2, 4) + t.slice(5, 7) + t.slice(8, 10) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
        ({ error } = await sb.from('citas').insert(Object.assign(campos, { codigo, paciente: nom, documento: doc, origen: 'App Nube 360', hoja_estado: 'PENDIENTE' }))); }
      $('anGuardar').disabled = false; if (error) return msg('anMsg', 'No se guardó: ' + esc(error.message), 'mal');
      if (!mov) { /* v294 · las solicitudes sin hora del mismo paciente y servicio se cierran solas como «Ya agendada» · v321: también al agendar sin fecha */
        try { const { data: SS } = await sb.from('citas').select('*').eq('documento', doc).in('estado', ['PENDIENTE', 'FECHA PENDIENTE']).neq('codigo', codigo).limit(20);
          const cerrar = (SS || []).filter(c => juntos(e.nombre).includes(c.especialidad) && !esReal(c));
          for (const c of cerrar) await cambiar(c, { estado: 'CANCELADA', archivada_en: new Date().toISOString(), archivada_por: YO.nombre, archivada_motivo: 'Ya agendada', archivada_estado: c.estado, gestion: 'YA AGENDADA', gestion_por: YO.nombre, gestion_nota: (sin ? 'Se asignó sin fecha a ' + (e.profesional || e.nombre) : 'Se agendó ' + (campos.fecha || '') + ' ' + hora) + ' (' + codigo + ')' }, { estado: 'CANCELADA', motivo: 'Archivado: Ya agendada (' + codigo + ')' });
          if (cerrar.length) toast('📁 ' + cerrar.length + ' solicitud' + (cerrar.length === 1 ? '' : 'es') + ' sin hora cerrada' + (cerrar.length === 1 ? '' : 's') + ' como «Ya agendada»'); } catch (x) { console.warn('cerrar solicitudes', x); } }
      sb.from('pacientes').upsert({ documento: doc, nombre: nom, celular: cel || null, tipo_usuario: $('anTipo').value }, { onConflict: 'documento' }).then(() => {});
      toast('✔ ' + nom + ' · ' + e.nombre + (sin ? ' (fecha pendiente)' : ' · ' + campos.fecha.split('-').reverse().join('/') + ' ' + hora));
      if (!sin && cel && typeof TP_WA !== 'undefined' && TP_WA.cita_ttp) sb.functions.invoke('avisos-wa', { body: { accion: 'cita_programada', codigo } }).then(() => {});
      box.innerHTML = ''; if (!sin) A.fecha = campos.fecha; refrescar();
      if (esLab(e.nombre) && window.lbfFicha) window.lbfFicha({ codigo, documento: doc, paciente: nom, hora: sin ? '' : hora, especialidad: e.nombre }, null, { despues: campos.asistencia !== 'LLEGÓ', listo: refrescar });
    };
  }

  /* Solicitudes por gestionar: página web, asistente del 311 y citas sin fecha */
  async function pendientes() {
    const box = $('agBox'); if (!box) return; $('agChips').innerHTML = '';
    const [{ data }, { data: SF }] = await Promise.all([sb.from('citas').select('*').or(window.AG_PEND_OR).order('registrada', { ascending: true }).limit(200),
      sb.from('citas').select('*').eq('estado', 'FECHA PENDIENTE').eq('gestion', GSF).order('registrada', { ascending: true }).limit(300)]); /* v321 · las ya asignadas sin fecha van aparte */
    /* v169 · primero los que se van a reubicar, en el orden de la hora que tenían */
    const L = (data || []).map((c, i) => [c, antes(c) ? minHora(antes(c)) : 99999, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
    box.innerHTML = '<div class="card" style="border-left:6px solid #e0620c"><h3 style="margin:0 0 4px;color:#c46200">📞 Por gestionar (' + L.length + ')<button class="btn sec peq" id="agArchV" style="float:right">📁 Archivados <b id="agArchN"></b></button></h3><p class="muted" style="margin:0 0 8px">Llame al paciente, acuerde el día y toque «📅 Agendar». Las más antiguas van primero.</p>' +
      '<div class="aviso nar" style="margin:0 0 10px"><b>📌 Norma al confirmar citas de la página y de la asistente:</b><br>1️⃣ Pregunte: <b>«¿La cita es para Anserma, Caldas?»</b> Esta agenda es solo para Anserma. Si es de otra ciudad, toque <b>«🚫 No es de Anserma»</b> (sale de la lista y queda en «📁 Archivados»).<br>2️⃣ Pregunte: <b>«¿En qué horario prefiere la cita: mañana o tarde, y a qué hora?»</b> y agéndela en esa hora libre.</div>' +
      (L.length ? L.map(c => { const cel = String(c.celular || '').replace(/\D/g, '').slice(-10);
        return '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid #f3e6d6"><div style="flex:1;min-width:220px"><b>' + esc(c.paciente || '') + '</b> ' + chip(c.estado) + '<br><span class="muted" style="font-size:12.5px">' + ICO(c.especialidad || '') + ' ' + esc(c.especialidad || '') + ' · C.C. ' + esc(c.documento || '') + (cel ? ' · ' + cel : '') + (c.motivo ? ' · ' + esc(c.motivo) : '') + ' · ' + esc(c.origen || '') + (c.registrada ? ' · pidió el ' + new Date(c.registrada).toLocaleDateString('es-CO') : '') + (c.gestion ? ' · ' + esc(c.gestion) : '') + (antes(c) ? '<br><b style="color:#1c5d93">🕘 ' + esc(antes(c)) + '</b>' : '') + '</span></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn peq" data-agp="' + c.codigo + '">📅 Agendar</button>' + (cel ? '<a class="btn sec peq" href="tel:' + cel + '">📞 Llamar</a><a class="btn sec peq" target="_blank" rel="noopener" href="https://wa.me/57' + cel + '">WhatsApp</a>' : '') + '<button class="btn sec peq" data-agn="' + c.codigo + '">📝 Nota</button><button class="btn sec peq" data-agx="' + c.codigo + '" style="color:#c0392b">🚫 No es de Anserma</button><button class="btn sec peq" data-agarch="' + c.codigo + '" style="color:#5a5f66">📁 Archivar</button></div></div>'; }).join('') : '<p class="muted" style="margin:0">No hay solicitudes pendientes. 🎉</p>') + '</div>' +
      ((SF || []).length ? '<details class="card" style="border-left:6px solid #1c5d93"><summary style="cursor:pointer;font-weight:800;color:#1c5d93">📅 Asignadas sin fecha (' + SF.length + ') · ya gestionadas, esperan la fecha del especialista</summary><p class="muted" style="margin:6px 0">No son tareas pendientes. Cuando el especialista dé la fecha, toque «📅 Poner fecha».</p>' +
        SF.map(c => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid #e1ecf5"><div style="flex:1;min-width:220px"><b>' + esc(c.paciente || '') + '</b><br><span class="muted" style="font-size:12.5px">' + ICO(c.especialidad || '') + ' ' + esc(c.especialidad || '') + (c.profesional ? ' · ' + esc(c.profesional) : '') + ' · C.C. ' + esc(c.documento || '') + (c.gestion_por ? ' · asignó ' + esc(String(c.gestion_por).split(' ')[0]) : '') + '</span></div><button class="btn sec peq" data-agsf="' + c.codigo + '">📅 Poner fecha</button></div>').join('') + '</details>' : '');
    box.querySelectorAll('[data-agp]').forEach(b => b.onclick = () => form(L.find(x => x.codigo === b.dataset.agp)));
    box.querySelectorAll('[data-agsf]').forEach(b => b.onclick = () => form((SF || []).find(x => x.codigo === b.dataset.agsf)));
    $('agArchV').onclick = () => archivados();
    sb.from('citas').select('codigo', { count: 'exact', head: true }).not('archivada_en', 'is', null).then(r => { if ($('agArchN')) $('agArchN').textContent = r.count || 0; });
    box.querySelectorAll('[data-agx]').forEach(b => b.onclick = async () => { const c = L.find(x => x.codigo === b.dataset.agx); if (!confirm('¿' + c.paciente + ' no es de Anserma? Sale de esta lista y queda guardado en «Archivados».')) return;
      if (await archivar(c, 'No es de Anserma, Caldas (la agenda es solo para Anserma)')) pendientes(); });
    box.querySelectorAll('[data-agarch]').forEach(b => b.onclick = () => pideMotivo(b, L.find(x => x.codigo === b.dataset.agarch)));
    box.querySelectorAll('[data-agn]').forEach(b => b.onclick = async () => { const c = L.find(x => x.codigo === b.dataset.agn), n = prompt('Nota de la gestión (ej.: no contestó, llamar el lunes):', c.gestion_nota || ''); if (n === null) return;
      if (await cambiar(c, { gestion: 'Llamado · ' + new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), gestion_nota: n, gestion_por: YO.nombre }, { gestion: n })) { toast('Nota guardada'); pendientes(); } });
  }

  /* v173 · Archivar: el paciente sale de «Por gestionar» sin perder nada; se consulta y se devuelve desde «📁 Archivados» */
  const MOTARCH = ['No es de la zona', 'No contestó', 'Ya no quiere la cita', 'Solicitud repetida', 'Ya fue atendido'];
  async function archivar(c, m) {
    const ok = await cambiar(c, { estado: 'CANCELADA', archivada_en: new Date().toISOString(), archivada_por: YO.nombre, archivada_motivo: m, archivada_estado: c.estado, gestion_por: YO.nombre }, { estado: 'CANCELADA', motivo: 'Archivado: ' + m });
    if (ok) toast('📁 ' + (c.paciente || 'Paciente') + ' quedó en Archivados');
    return ok;
  }
  function pideMotivo(b, c) {
    const fila = b.parentElement.parentElement, ya = fila.querySelector('.ag-mot'); if (ya) { ya.remove(); return; }
    const d = document.createElement('div'); d.className = 'ag-mot'; d.style.cssText = 'flex:1 0 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center;background:#f5f7f8;border-radius:12px;padding:10px';
    d.innerHTML = '<b style="font-size:14px">¿Por qué lo archiva?</b>' + MOTARCH.map(m => '<button class="btn sec peq" data-mot="' + esc(m) + '">' + esc(m) + '</button>').join('') + '<button class="btn sec peq" data-mot="">Otro motivo…</button>';
    fila.appendChild(d);
    d.querySelectorAll('[data-mot]').forEach(x => x.onclick = async () => { const m = x.dataset.mot || (prompt('Escriba el motivo:', '') || '').trim(); if (!m) return; d.querySelectorAll('button').forEach(y => y.disabled = true);
      if (await archivar(c, m)) pendientes(); else d.querySelectorAll('button').forEach(y => y.disabled = false); });
  }
  async function archivados() {
    const box = $('agBox'); if (!box) return; $('agChips').innerHTML = '';
    const { data, error } = await sb.from('citas').select('*').not('archivada_en', 'is', null).order('archivada_en', { ascending: false }).limit(500);
    if (error) return toast('No se pudo abrir Archivados: ' + error.message, 6000);
    const L = data || [], sin = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    box.innerHTML = '<div class="card" style="border-left:6px solid #5a5f66"><h3 style="margin:0 0 4px">📁 Archivados (' + L.length + ')<button class="btn sec peq" id="agArchX" style="float:right">⬅ Por gestionar</button></h3><p class="muted" style="margin:0 0 8px">Aquí queda todo lo que ya se gestionó: datos, notas, motivo y quién lo archivó. Si el paciente vuelve a llamar, toque «↩ Devolver».</p>' +
      '<input id="agArchQ" placeholder="Buscar por nombre, cédula, celular, especialidad o motivo" style="width:100%;margin-bottom:6px"><div id="agArchL"></div></div>';
    $('agArchX').onclick = () => pendientes();
    const lista = () => { const q = sin($('agArchQ').value).trim(), X = L.filter(c => !q || sin([c.paciente, c.documento, c.celular, c.especialidad, c.archivada_motivo, c.motivo].join(' ')).includes(q));
      $('agArchL').innerHTML = X.length ? X.map(c => { const cel = String(c.celular || '').replace(/\D/g, '').slice(-10);
        return '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid #e6eaec"><div style="flex:1;min-width:220px"><b>' + esc(c.paciente || '') + '</b> <span style="background:#eceff1;color:#4a5157;border-radius:20px;padding:2px 10px;font-size:12.5px;font-weight:700">' + esc(c.archivada_motivo || 'Archivado') + '</span><br><span class="muted" style="font-size:12.5px">' + ICO(c.especialidad || '') + ' ' + esc(c.especialidad || '') + ' · C.C. ' + esc(c.documento || '') + (cel ? ' · ' + cel : '') + (c.motivo ? ' · ' + esc(c.motivo) : '') + ' · ' + esc(c.origen || '') + (c.registrada ? ' · pidió el ' + new Date(c.registrada).toLocaleDateString('es-CO') : '') + (c.gestion_nota ? '<br>📝 ' + esc(c.gestion_nota) : '') + '<br>📁 ' + esc(c.archivada_por || '') + ' · ' + new Date(c.archivada_en).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) + '</span></div><button class="btn sec peq" data-agdev="' + c.codigo + '">↩ Devolver</button></div>'; }).join('') : '<p class="muted" style="margin:0">' + (q ? 'No hay archivados con esa búsqueda.' : 'Todavía no hay pacientes archivados.') + '</p>';
      $('agArchL').querySelectorAll('[data-agdev]').forEach(b => b.onclick = async () => { const c = L.find(x => x.codigo === b.dataset.agdev), e = /PENDIENTE/.test(c.archivada_estado || '') ? c.archivada_estado : 'PENDIENTE'; b.disabled = true;
        if (await cambiar(c, { estado: e, archivada_en: null, archivada_por: null, archivada_motivo: null, archivada_estado: null, gestion_por: YO.nombre }, { estado: e, motivo: 'Devuelto de Archivados' })) { toast('↩ ' + (c.paciente || '') + ' volvió a «Por gestionar»'); archivados(); } else b.disabled = false; }); };
    $('agArchQ').oninput = lista; lista();
  }


  /* v116: agenda del día de un servicio, metida dentro de otra pantalla (p. ej. «Consultas»):
     se ve quién está agendado, las horas libres, se agenda, «Llegó» y «Atender y cobrar» en el mismo lugar */
  window.agUBloque = async function (box, servicios, fecha) {
    await esps(); const n = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const ES = A.esp.filter(e => servicios.some(t => n(e.nombre).includes(n(t))));
    if (!box || !ES.length) return;
    A.fecha = fecha; A.filtro = ES[0].nombre;
    const pintar = async () => {
      if (!document.body.contains(box)) { A.embed = null; return; }
      const PAR = [...new Set(ES.flatMap(e => juntos(e.nombre)))], [{ data: todas }, { data: JJ }] = await Promise.all([sb.from('citas').select('*').eq('fecha', fecha).in('especialidad', PAR), sb.from('esp_jornadas').select('especialidad,desde,hasta').eq('fecha', fecha)]), data = (todas || []).filter(c => ES.some(e => e.nombre === c.especialidad));
      const L = (data || []).filter(c => !/REASIGN|PENDIENTE/i.test(c.estado)).sort((a, b) => mn(a.hora) - mn(b.hora));
      const hoy = fecha === hoyISO(), d = new Date(fecha + 'T12:00:00');
      const libres = e => { const J = (JJ || []).find(j => j.especialidad === e.nombre), tr = J ? [[J.desde, J.hasta]] : e.manana_desde || e.tarde_desde ? [[e.manana_desde, e.manana_hasta], [e.tarde_desde, e.tarde_hasta]] : [['07:00', '17:00']], paso = e.minutos_cita || 20, oc = {}, out = [];
        (todas || []).filter(c => juntos(e.nombre).includes(c.especialidad) && choca(c, false) && !/CANCEL|NO ASIST|REASIGN|PENDIENTE/.test(c.estado)).forEach(c => { oc[hm(mn(c.hora))] = 1; });
        const ya = new Date(Date.now() - 5 * 3600e3), ahora = ya.getUTCHours() * 60 + ya.getUTCMinutes();
        tr.forEach(([a, b]) => { if (!a || !b) return; let fin = mn(b); if (d.getDay() === 6 && !J) fin = Math.min(fin, mn('12:00')); if (d.getDay() === 0) return;
          for (let t = mn(a); t + paso <= fin; t += paso) { const h = hm(t); if (!oc[h] && !(hoy && t < ahora - 10) && !out.includes(h)) out.push(h); } });
        return out; };
      box.innerHTML = '<div class="card" style="border-left:6px solid #1c5d93;padding:12px 14px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;color:#1c5d93">🗓️ Agenda ' + (hoy ? 'de hoy' : 'del día') + '</h3>' +
        (fecha >= hoyISO() ? '<span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="abNueva">＋ Agendar paciente</button>' + (hoy ? '<button class="btn sec" id="abYa" style="border-color:#e0620c;color:#c46200">🚶 Llegó sin cita: atender ya</button>' : '') + '</span>' : '') + '</div>' +
        '<div id="agForm"></div><div id="abProx" style="margin-top:10px"></div>' +
        ES.map(e => { const X = L.filter(c => c.especialidad === e.nombre), lib = fecha >= hoyISO() ? libres(e) : [];
          return '<div style="margin-top:10px"><b>' + ICO(e.nombre) + ' ' + esc(e.nombre) + '</b> <span class="muted" style="font-size:13px">· ' + X.filter(c => !/CANCEL/.test(c.estado)).length + ' cita(s)' + (e.profesional ? ' · ' + esc(e.profesional) : '') + '</span>' +
            (X.length ? X.map(c => fila(c)).join('') : '<p class="muted" style="margin:4px 0">Sin citas agendadas.</p>') +
            (lib.length ? '<div style="margin-top:6px"><span class="muted" style="font-size:12.5px">Horas libres (toque una para agendar):</span><div class="chips" style="margin-top:4px">' + lib.slice(0, 30).map(h => '<button type="button" class="chip" data-ablib="' + esc(e.nombre) + '|' + h + '">' + h + '</button>').join('') + '</div></div>' : '') + '</div>'; }).join('') + '</div>';
      enlazar(box, L); proximas(box.querySelector('#abProx'), ES.map(e => e.nombre));
      const abrir = async (esp, hora, ya) => { A.filtro = esp; await form(null); const sel = $('anEsp'); if (sel) { sel.value = String(A.esp.findIndex(e => e.nombre === esp)); sel.onchange && await sel.onchange(); }
        setTimeout(() => { if (ya) { const b = [...document.querySelectorAll('#anHoras .chip')].find(x => /sin cita/i.test(x.textContent)); b && b.click(); } else if (hora) { const b = document.querySelector('#anHoras [data-anh="' + hora + '"]'); b && b.click(); } }, 700);
        const f = $('agForm'); f && f.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      if ($('abNueva')) $('abNueva').onclick = () => abrir(ES[0].nombre);
      if ($('abYa')) $('abYa').onclick = () => abrir(ES[0].nombre, null, true);
      box.querySelectorAll('[data-ablib]').forEach(b => b.onclick = () => { const [esp, h] = b.dataset.ablib.split('|'); abrir(esp, h); });
    };
    A.embed = pintar; return pintar();
  };

  window.agUVista = vista;
  window.agUFecha = f => { A.fecha = f; A.filtro = null; return vista(); };
  /* Abre la agenda ya filtrada en un servicio (p. ej. 'urolog'): el especialista arranca siempre desde la cita */
  window.agUServicio = async function (txt) {
    await esps(); const n = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    A.filtro = nombres().find(x => n(x).includes(n(txt))) || null; A.fecha = hoyISO();
    /* Si hoy no hay citas de ese servicio, abre el próximo día que sí tenga (p. ej. la jornada de urología de mañana) */
    if (A.filtro) {
      const hoy = hoyISO(), { data } = await sb.from('citas').select('fecha,estado').eq('especialidad', A.filtro).gte('fecha', hoy).order('fecha').limit(200);
      const fs = (data || []).filter(c => !/CANCEL|REASIGN/i.test(c.estado) && c.fecha).map(c => c.fecha);
      const e = A.esp.find(x => x.nombre === A.filtro), prog = ((e && e.fechas) || []).filter(f => f >= hoy).sort();
      if (!fs.includes(hoy)) { const sig = fs[0] || prog[0]; if (sig) { A.fecha = sig; toast('Hoy no hay citas de ' + A.filtro + '. Le muestro la próxima fecha: ' + fTxt(sig)); } }
    }
    return vista();
  };
})();
