/* AMI SALUD 360 Nube · TEMPERATURA Y HUMEDAD DEL LABORATORIO · FO-LAB-06 (v89 · 14 dic 2026)
   Lina (rol LABORATORIO) registra dos veces al día: mañana (AM) y tarde (PM).
   - Al abrir la app en la mañana, lo primero es el registro AM (ventana obligatoria).
   - Desde las 3:30 p. m., si falta el de la tarde: recordatorio «Recuerde registrar la temperatura antes de cerrar el sistema»
     (se repite cada 20 minutos y también al tocar «Salir» o al cerrar la pestaña).
   - Sábados solo mañana. Domingos y festivos no hay registro.
   - El formato FO-LAB-06 del mes se arma solo, derechito, listo para imprimir o guardar en PDF.
   Tabla: ami360.lab_temperatura (fecha, turno AM|PM, temp, hum, congelador, nevera, fuera, obs, por, por_id, creado, corregido).
   Usa de index.html: sb, YO, $, esc, toast, hoyISO, irA. */
(function () {
  const LIM = {
    temp: { min: 15, max: 30, u: '°C', ico: '🌡', nom: 'Temperatura ambiente', corto: 'Temperatura' },
    hum: { min: 20, max: 85, u: '%', ico: '💧', nom: 'Humedad relativa', corto: 'Humedad' },
    congelador: { min: -25, max: -15, u: '°C', ico: '🧊', nom: 'Congelador', corto: 'Congelador' },
    nevera: { min: 2, max: 8, u: '°C', ico: '❄️', nom: 'Red de frío (nevera)', corto: 'Red de frío' }
  };
  const CAMPOS = ['temp', 'hum', 'congelador', 'nevera'];
  const FESTIVOS = new Set(['2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29', '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
    '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25']);
  const T = { bact: null, ultimoRec: 0, abierto: false, primera: true };
  const ahora = () => new Date(Date.now() - 5 * 3600e3);
  const hora = () => { const d = ahora(); return d.getUTCHours() + d.getUTCMinutes() / 60; };
  const dowDe = f => new Date(f + 'T12:00:00Z').getUTCDay();
  const habil = f => dowDe(f) !== 0 && !FESTIVOS.has(f);
  const llevaPM = f => habil(f) && dowDe(f) !== 6;
  const num = v => { if (v === null || v === undefined || String(v).trim() === '') return null; const n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const fmt = v => v === null || v === undefined ? '' : String(v).replace('.', ',');
  const fuera = (c, v) => v !== null && v !== undefined && (v < LIM[c].min || v > LIM[c].max);
  const gerReal = () => YO && YO.rol === 'GERENCIA' && !window.CZ_VISTA;
  const esc2 = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));

  async function esBact() {
    if (!T.bact) { try { const { data } = await sb.from('meta').select('valor').eq('clave', 'lab_bacteriologas').maybeSingle(); T.bact = new Set(((data && data.valor && data.valor.ids) || []).map(Number)); } catch (e) { T.bact = new Set(); } }
    return T.bact.has(Number(YO && YO.id));
  }
  /* Quien está obligado: Lina (LABORATORIO que no es bacterióloga), sin contar la vista de gerencia */
  async function obligado() { return !!(YO && YO.rol === 'LABORATORIO' && !window.CZ_VISTA && !(await esBact())); }
  async function delDia(f) { const { data, error } = await sb.from('lab_temperatura').select('*').eq('fecha', f); if (error) throw error; return data || []; }
  async function delMes(mes) {
    const ini = mes + '-01', d = new Date(ini + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1);
    const { data, error } = await sb.from('lab_temperatura').select('*').gte('fecha', ini).lt('fecha', d.toISOString().slice(0, 10)).order('fecha');
    if (error) throw error; return data || [];
  }

  function estilos() {
    if ($('tlCss')) return;
    const s = document.createElement('style'); s.id = 'tlCss';
    s.textContent = '.tl-ov{position:fixed;inset:0;background:#0b2e28cc;z-index:300;display:grid;place-items:center;padding:14px;overflow:auto}' +
      '.tl-box{background:#fff;border-radius:24px;max-width:620px;width:100%;box-shadow:0 20px 60px #0006;overflow:hidden}' +
      '.tl-hd{background:linear-gradient(120deg,#0b4f43,#13a37f 70%,#38c9a0);color:#fff;padding:18px 22px;position:relative;overflow:hidden}.tl-hd h2{margin:0;font-size:22px}.tl-hd p{margin:4px 0 0;opacity:.9}.tl-hd::after{content:"🌡";position:absolute;right:14px;bottom:-18px;font-size:90px;opacity:.18;transform:rotate(-12deg)}' +
      '.tl-bd{padding:16px 22px 20px}.tl-g{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:560px){.tl-g{grid-template-columns:1fr}}' +
      '.tl-c{border:2px solid #e3eeeb;border-radius:18px;padding:10px 12px;background:#f8fcfb}.tl-c label{display:block;font-weight:800;color:#24443c;font-size:14px}.tl-c small{color:#5b7a72}' +
      '.tl-c input{font-size:26px;font-weight:800;width:100%;border:0;background:transparent;padding:4px 0;outline:none}.tl-c.ok{border-color:#13a37f;background:#eafaf4}.tl-c.mal{border-color:#d93025;background:#fdecea}' +
      '.tl-est{font-size:13px;font-weight:700;min-height:18px}.tl-est.ok{color:#0f8a63}.tl-est.mal{color:#c0392b}' +
      '.tl-tab{width:100%;border-collapse:collapse;font-size:13px}.tl-tab th,.tl-tab td{border:1px solid #dfe9e6;padding:4px 6px;text-align:center}.tl-tab th{background:#eef6f3}.tl-tab td.mal{background:#fdecea;color:#c0392b;font-weight:800}' +
      '.tl-hoy{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:700px){.tl-hoy{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }

  /* ===== Ventana de registro ===== */
  function registrar(turno, obligatoria, alGuardar) {
    estilos(); if (T.abierto) return; T.abierto = true;
    const ov = document.createElement('div'); ov.className = 'tl-ov'; ov.id = 'tlOv';
    const puedeCerrar = !obligatoria || !!window.CZ_VISTA || (YO && YO.rol === 'GERENCIA');
    ov.innerHTML = '<div class="tl-box"><div class="tl-hd"><h2>' + (turno === 'AM' ? '☀️ Temperatura de la mañana' : '🌇 Temperatura de la tarde') + '</h2><p>Laboratorio clínico · formato FO-LAB-06 · ' + esc2(ahora().toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })) + '</p></div><div class="tl-bd">' +
      (obligatoria ? '<div class="aviso nar" style="margin:0 0 12px">Antes de empezar: registre la temperatura y la humedad del laboratorio. Toma menos de un minuto.</div>' : '') +
      '<div class="tl-g">' + CAMPOS.map(c => '<div class="tl-c" id="tlc_' + c + '"><label>' + LIM[c].ico + ' ' + LIM[c].nom + '</label><small>Rango permitido: ' + fmt(LIM[c].min) + ' a ' + fmt(LIM[c].max) + ' ' + LIM[c].u + '</small><input inputmode="decimal" id="tli_' + c + '" placeholder="' + (c === 'congelador' ? '-20' : '') + '" autocomplete="off"><div class="tl-est" id="tle_' + c + '"></div></div>').join('') + '</div>' +
      '<div id="tlObsBox" style="display:none;margin-top:12px"><label style="font-weight:800;color:#c0392b">⚠ Hay valores fuera de rango. ¿Qué hizo? (acción correctiva)</label><textarea id="tlObs" rows="2" style="width:100%" placeholder="Ej.: se ajustó el termostato y se volvió a medir a los 30 minutos"></textarea></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn" id="tlGuardar" style="flex:1;font-size:17px;padding:12px">✅ Guardar registro</button>' + (puedeCerrar ? '<button class="btn sec" id="tlCerrar">' + (obligatoria ? 'Ahora no' : 'Cancelar') + '</button>' : '') + '</div><div id="tlMsg" style="margin-top:8px"></div></div></div>';
    document.body.appendChild(ov);
    const cerrar = () => { ov.remove(); T.abierto = false; };
    if ($('tlCerrar')) $('tlCerrar').onclick = cerrar;
    const revisar = () => {
      const f = [];
      CAMPOS.forEach(c => { const v = num($('tli_' + c).value), box = $('tlc_' + c), e = $('tle_' + c);
        box.classList.remove('ok', 'mal'); e.className = 'tl-est';
        if (v === null) { e.innerHTML = ''; return; }
        if (c === 'congelador' && v > 0) { box.classList.add('mal'); e.className = 'tl-est mal'; e.innerHTML = '¿Le faltó el signo menos? <button class="btn peq sec" type="button" id="tlNeg">Cambiar a −' + fmt(v) + '</button>'; $('tlNeg').onclick = () => { $('tli_' + c).value = '-' + $('tli_' + c).value.replace(/^\+/, ''); revisar(); }; f.push(c); return; }
        if (fuera(c, v)) { box.classList.add('mal'); e.className = 'tl-est mal'; e.textContent = '✗ Fuera de rango'; f.push(c); }
        else { box.classList.add('ok'); e.className = 'tl-est ok'; e.textContent = '✓ En rango'; } });
      $('tlObsBox').style.display = f.length ? '' : 'none';
      return f;
    };
    CAMPOS.forEach(c => { $('tli_' + c).oninput = revisar; });
    setTimeout(() => { try { $('tli_temp').focus(); } catch (e) {} }, 150);
    $('tlGuardar').onclick = async () => {
      const vals = {}; CAMPOS.forEach(c => vals[c] = num($('tli_' + c).value));
      const falta = CAMPOS.filter(c => vals[c] === null);
      if (falta.length) return $('tlMsg').innerHTML = '<div class="aviso mal">Falta: ' + falta.map(c => LIM[c].corto.toLowerCase()).join(', ') + '.</div>';
      const f = revisar(), obs = ($('tlObs').value || '').trim();
      if (f.length && obs.length < 5) return $('tlMsg').innerHTML = '<div class="aviso mal">Describa qué hizo con lo que salió fuera de rango.</div>';
      $('tlGuardar').disabled = true;
      const fila = Object.assign({ fecha: hoyISO(), turno, fuera: f.length ? f.map(c => LIM[c].corto).join(', ') : null, obs: obs || null, por: (YO.nombre || '') + (window.CZ_VISTA ? ' (registrado por gerencia)' : ''), por_id: YO.id || null }, vals);
      const { error } = await sb.from('lab_temperatura').insert(fila);
      if (error) { $('tlGuardar').disabled = false; return $('tlMsg').innerHTML = '<div class="aviso mal">' + (/duplicate|unique/i.test(error.message) ? 'El registro de ' + (turno === 'AM' ? 'la mañana' : 'la tarde') + ' de hoy ya estaba guardado. Si hay que corregirlo, pídaselo a gerencia.' : 'No se guardó: ' + esc2(error.message)) + '</div>'; }
      cerrar(); toast(f.length ? '⚠ Registro guardado con valores fuera de rango' : '✅ Temperatura de ' + (turno === 'AM' ? 'la mañana' : 'la tarde') + ' registrada');
      if (alGuardar) alGuardar(); else if ($('tlBox')) vista();
    };
  }

  function recordatorio(desdeSalir) {
    estilos(); if (T.abierto) return; T.abierto = true; T.ultimoRec = Date.now();
    const ov = document.createElement('div'); ov.className = 'tl-ov';
    ov.innerHTML = '<div class="tl-box" style="max-width:460px"><div class="tl-hd" style="background:linear-gradient(120deg,#b34700,#e0620c 60%,#ffad4a)"><h2>⏰ Recuerde registrar la temperatura</h2><p>antes de cerrar el sistema</p></div><div class="tl-bd"><p style="margin:0 0 12px;font-size:16px">Falta el registro de <b>la tarde</b> (temperatura, humedad, congelador y nevera) del formato FO-LAB-06.</p>' +
      '<button class="btn" id="tlRecYa" style="width:100%;font-size:17px;padding:12px">🌇 Registrar ahora</button>' +
      '<button class="btn sec" id="tlRecLuego" style="width:100%;margin-top:8px">' + (desdeSalir ? 'Salir sin registrar' : 'Más tarde') + '</button></div></div>';
    document.body.appendChild(ov);
    $('tlRecYa').onclick = () => { ov.remove(); T.abierto = false; registrar('PM', false, desdeSalir ? null : null); };
    $('tlRecLuego').onclick = () => { ov.remove(); T.abierto = false; if (desdeSalir) { T.dejarSalir = true; const b = $('czSalir'); if (b) b.click(); } };
  }

  /* ===== Revisión automática (al abrir y cada 5 minutos) ===== */
  async function chequeo() {
    try {
      if (!(await obligado())) return;
      const f = hoyISO(); if (!habil(f) || T.abierto) return;
      const regs = await delDia(f), am = regs.some(r => r.turno === 'AM'), pm = regs.some(r => r.turno === 'PM'), h = hora();
      T.faltaPM = llevaPM(f) && h >= 12 && !pm;
      if (!am && h < 12) { T.primera = false; return registrar('AM', true); }
      if (llevaPM(f) && !pm && h >= 15.5) {
        if (T.primera) { T.primera = false; return registrar('PM', true); }
        if (Date.now() - T.ultimoRec > 20 * 60e3) return recordatorio(false);
      }
      T.primera = false;
    } catch (e) { /* sin conexión: se intenta en el siguiente ciclo */ }
  }
  /* Al tocar «Salir» o cerrar la pestaña en la tarde sin el registro PM */
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#czSalir');
    if (!b || T.dejarSalir || !T.faltaPM || window.CZ_VISTA) return;
    e.stopImmediatePropagation(); e.preventDefault(); recordatorio(true);
  }, true);
  window.addEventListener('beforeunload', e => { if (T.faltaPM && !window.CZ_VISTA && YO && YO.rol === 'LABORATORIO') { e.preventDefault(); e.returnValue = 'Recuerde registrar la temperatura antes de cerrar el sistema'; return e.returnValue; } });

  /* ===== Pantalla del cuadro «Temperatura y humedad» (laboratorio) ===== */
  async function vista(mes) {
    estilos();
    const sec = $('t-cuadros'); if (!sec) return irA('ambiente');
    if (sec.classList.contains('oculto')) { irA('cuadros'); }
    mes = mes || hoyISO().slice(0, 7);
    window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    sec.innerHTML = '<div class="cz-hero"><div style="font-size:40px">🌡</div><div><h2>Temperatura y humedad del laboratorio</h2><p>Formato FO-LAB-06 · mañana y tarde</p></div><button class="cz-salir" id="czVolver">⬅ Mis cuadros</button></div><div id="tlBox"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('czVolver').onclick = () => irA('cuadros');
    let D; try { D = await delMes(mes); } catch (e) { $('tlBox').innerHTML = '<div class="aviso mal">No se pudo leer: ' + esc2(e.message || '') + '</div>'; return; }
    const hoy = hoyISO(), R = {}; D.forEach(r => R[r.fecha + r.turno] = r);
    const tarjeta = t => { const r = R[hoy + t], lleva = t === 'AM' ? habil(hoy) : llevaPM(hoy);
      if (!lleva) return '<div class="card"><h3 style="margin:0;color:var(--v)">' + (t === 'AM' ? '☀️ Mañana' : '🌇 Tarde') + '</h3><p class="muted" style="margin:6px 0 0">Hoy no lleva este registro.</p></div>';
      if (!r) return '<div class="card" style="border:2px dashed #e0620c"><h3 style="margin:0;color:#c46200">' + (t === 'AM' ? '☀️ Mañana' : '🌇 Tarde') + ' · sin registrar</h3><button class="btn" style="margin-top:10px;width:100%" data-tlreg="' + t + '">Registrar ' + (t === 'AM' ? 'la mañana' : 'la tarde') + '</button></div>';
      return '<div class="card" style="border:2px solid ' + (r.fuera ? '#d93025' : '#13a37f') + '"><h3 style="margin:0;color:' + (r.fuera ? '#c0392b' : 'var(--v)') + '">' + (t === 'AM' ? '☀️ Mañana' : '🌇 Tarde') + ' · ' + (r.fuera ? '⚠ fuera de rango' : '✓ registrada') + '</h3><p style="margin:6px 0 0;font-size:15px">' + CAMPOS.map(c => LIM[c].ico + ' <b' + (fuera(c, r[c]) ? ' style="color:#c0392b"' : '') + '>' + fmt(r[c]) + LIM[c].u + '</b>').join(' &nbsp; ') + '</p><p class="muted" style="margin:4px 0 0;font-size:12.5px">' + esc2(r.por || '') + (r.creado ? ' · ' + new Date(r.creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '') + (r.obs ? ' · Acción: ' + esc2(r.obs) : '') + '</p></div>'; };
    const meses = []; { const d = new Date(hoy.slice(0, 7) + '-01T12:00:00Z'); for (let i = 0; i < 12; i++) { meses.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() - 1); } }
    const nomMes = m => new Date(m + '-01T12:00:00Z').toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    const dias = diasHabiles(mes);
    $('tlBox').innerHTML = (mes === hoy.slice(0, 7) ? '<div class="tl-hoy" style="margin-bottom:12px">' + tarjeta('AM') + tarjeta('PM') + '</div>' : '') +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:end"><div><h3 style="margin:0;color:var(--v)">📋 Formato FO-LAB-06 · ' + esc2(nomMes(mes)) + '</h3><p class="muted" style="margin:4px 0 0">En rojo lo que salió fuera de rango.</p></div><div style="display:flex;gap:8px;align-items:end"><select id="tlMes">' + meses.map(m => '<option value="' + m + '"' + (m === mes ? ' selected' : '') + '>' + esc2(nomMes(m)) + '</option>').join('') + '</select><button class="btn" id="tlImp">🖨️ Imprimir / PDF</button></div></div>' +
      '<div style="overflow:auto;margin-top:10px"><table class="tl-tab"><tr><th rowspan="2">Día</th>' + CAMPOS.map(c => '<th colspan="2">' + LIM[c].ico + ' ' + LIM[c].corto + ' <span class="muted" style="font-weight:400">(' + fmt(LIM[c].min) + ' a ' + fmt(LIM[c].max) + ')</span></th>').join('') + '<th rowspan="2">Responsable</th>' + (gerReal() ? '<th rowspan="2"></th>' : '') + '</tr><tr>' + CAMPOS.map(() => '<th>AM</th><th>PM</th>').join('') + '</tr>' +
      dias.map(f => { const a = R[f + 'AM'], p = R[f + 'PM'];
        return '<tr><td><b>' + Number(f.slice(8)) + '</b> <span class="muted">' + ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][dowDe(f)] + '</span></td>' + CAMPOS.map(c => ['AM', 'PM'].map(t => { const r = t === 'AM' ? a : p, v = r ? r[c] : null; return '<td' + (fuera(c, v) ? ' class="mal"' : '') + '>' + (v === null || v === undefined ? (t === 'PM' && !llevaPM(f) ? '<span class="muted">—</span>' : '') : fmt(v)) + '</td>'; }).join('')).join('') +
          '<td style="text-align:left;font-size:12px">' + esc2(responsables(a, p)) + '</td>' + (gerReal() ? '<td>' + [a, p].filter(Boolean).map(r => '<button class="btn sec peq" data-tled="' + r.fecha + '|' + r.turno + '">✏️ ' + r.turno + '</button>').join(' ') + '</td>' : '') + '</tr>'; }).join('') + '</table></div></div>';
    $('tlBox').querySelectorAll('[data-tlreg]').forEach(b => b.onclick = () => registrar(b.dataset.tlreg, false));
    $('tlMes').onchange = () => vista($('tlMes').value);
    $('tlImp').onclick = () => imprimir(mes, D);
    $('tlBox').querySelectorAll('[data-tled]').forEach(b => b.onclick = () => corregir(R[b.dataset.tled.replace('|', '')], mes));
  }
  function diasHabiles(mes) { const out = [], d = new Date(mes + '-01T12:00:00Z'); while (d.toISOString().slice(0, 7) === mes) { const f = d.toISOString().slice(0, 10); if (habil(f)) out.push(f); d.setUTCDate(d.getUTCDate() + 1); } return out; }
  function responsables(a, p) { const n = [a, p].filter(Boolean).map(r => String(r.por || '').replace(/\s*\(traído del formato en papel\)/i, '')); return [...new Set(n)].join(' / '); }

  async function corregir(r, mes) {
    if (!r || !gerReal()) return;
    const nv = {}; for (const c of CAMPOS) { const v = prompt(LIM[c].nom + ' (' + r.turno + ' del ' + r.fecha + ')', fmt(r[c])); if (v === null) return; nv[c] = num(v); }
    const f = CAMPOS.filter(c => fuera(c, nv[c]));
    const { error } = await sb.from('lab_temperatura').update(Object.assign(nv, { fuera: f.length ? f.map(c => LIM[c].corto).join(', ') : null, corregido: 'Corregido por ' + YO.nombre + ' el ' + new Date().toLocaleString('es-CO') })).eq('fecha', r.fecha).eq('turno', r.turno);
    if (error) return toast('No se corrigió: ' + error.message); toast('✅ Corregido'); vista(mes);
  }

  /* ===== Formato FO-LAB-06 para imprimir (hoja carta horizontal) ===== */
  function grafica(c, dias, R) {
    const L = LIM[c], W = 330, H = 150, pl = 30, pr = 8, pt = 18, pb = 22;
    const vals = dias.flatMap(f => ['AM', 'PM'].map(t => R[f + t] && R[f + t][c])).filter(v => v !== null && v !== undefined).map(Number);
    let lo = Math.min(L.min, ...vals), hi = Math.max(L.max, ...vals); const pad = (hi - lo) * .15 || 2; lo -= pad; hi += pad;
    const x = i => pl + (dias.length < 2 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (dias.length - 1)), y = v => pt + (hi - v) * (H - pt - pb) / (hi - lo);
    const serie = (t, col) => { let d = '', pts = ''; dias.forEach((f, i) => { const r = R[f + t], v = r && r[c]; if (v === null || v === undefined) return; d += (d ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pts += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.4" fill="' + (fuera(c, Number(v)) ? '#d93025' : col) + '"/>'; }); return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="1.6"/>' + pts; };
    const lin = (v, t) => '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#d93025" stroke-dasharray="4 3" stroke-width="1"/><text x="' + (W - pr) + '" y="' + (y(v) - 2) + '" font-size="8" text-anchor="end" fill="#d93025">' + t + ' ' + fmt(v) + '</text>';
    const ticks = [lo, (lo + hi) / 2, hi].map(v => '<text x="' + (pl - 3) + '" y="' + (y(v) + 3) + '" font-size="8" text-anchor="end" fill="#555">' + Math.round(v) + '</text>').join('');
    const xl = dias.map((f, i) => i % Math.ceil(dias.length / 13 || 1) === 0 ? '<text x="' + x(i) + '" y="' + (H - 8) + '" font-size="8" text-anchor="middle" fill="#555">' + Number(f.slice(8)) + '</text>' : '').join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" xmlns="http://www.w3.org/2000/svg"><text x="' + (W / 2) + '" y="11" font-size="10" font-weight="700" text-anchor="middle">' + L.nom.toUpperCase() + ' (' + L.u + ')</text><rect x="' + pl + '" y="' + pt + '" width="' + (W - pl - pr) + '" height="' + (H - pt - pb) + '" fill="#fafafa" stroke="#ccc"/>' + ticks + xl + lin(L.max, 'Máx') + lin(L.min, 'Mín') + serie('AM', '#1d5fa8') + serie('PM', '#e0620c') + '</svg>';
  }
  function imprimir(mes, D) {
    const R = {}; D.forEach(r => R[r.fecha + r.turno] = r);
    const dias = diasHabiles(mes).filter(f => f <= hoyISO() || R[f + 'AM'] || R[f + 'PM']);
    const nomMes = new Date(mes + '-01T12:00:00Z').toLocaleDateString('es-CO', { timeZone: 'UTC', month: 'long', year: 'numeric' }).toUpperCase();
    const hr = r => r && r.creado && !/papel/i.test(r.por || '') ? new Date(r.creado).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
    const analisis = (c, a, p) => { const vs = [a && a[c], p && p[c]].filter(v => v !== null && v !== undefined).map(Number); if (!vs.length) return ''; return vs.some(v => fuera(c, v)) ? '<b style="color:#c0392b">No aceptable</b>' : 'Aceptable'; };
    const filas = dias.map(f => { const a = R[f + 'AM'], p = R[f + 'PM'];
      return '<tr><td><b>' + Number(f.slice(8)) + '</b></td><td>' + (hr(a) || (a ? 'AM' : '')) + '</td><td>' + (hr(p) || (p ? 'PM' : '')) + '</td>' +
        CAMPOS.map(c => '<td class="r">' + fmt(LIM[c].min) + '</td><td class="r">' + fmt(LIM[c].max) + '</td>' + ['AM', 'PM'].map(t => { const r = t === 'AM' ? a : p, v = r ? r[c] : null; return '<td class="v' + (fuera(c, v) ? ' mal' : '') + '">' + fmt(v) + '</td>'; }).join('') + '<td>' + analisis(c, a, p) + '</td>').join('') +
        '<td class="resp">' + esc2(responsables(a, p)) + '</td></tr>'; }).join('');
    const obs = D.filter(r => r.obs || r.corregido).map(r => '<li><b>' + r.fecha + ' ' + r.turno + ':</b> ' + esc2([r.fuera ? 'Fuera de rango: ' + r.fuera : '', r.obs ? 'Acción: ' + r.obs : '', r.corregido || ''].filter(Boolean).join(' · ')) + '</li>').join('');
    const html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>FO-LAB-06 Control de temperatura y humedad ' + nomMes + '</title><style>@page{size:letter landscape;margin:9mm}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;font-size:9.5px}' +
      '.enc{display:grid;grid-template-columns:1.2fr 2fr 1fr;border:1.5px solid #333;margin-bottom:6px}.enc>div{padding:5px 8px;border-right:1px solid #333}.enc>div:last-child{border:0}.enc b{display:block}' +
      'table{width:100%;border-collapse:collapse}th,td{border:1px solid #555;padding:2px 3px;text-align:center}th{background:#e6f2ee;font-size:8.5px}td.r{color:#666;font-size:8.5px}td.v{font-weight:700;font-size:10.5px}td.mal{background:#fde2df;color:#b00}td.resp{font-size:8px;text-align:left}' +
      '.gr{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;page-break-inside:avoid}.ley{font-size:8.5px;margin-top:4px}.ley span{display:inline-block;width:10px;height:3px;vertical-align:middle;margin:0 3px 0 10px}.firmas{display:grid;grid-template-columns:1fr 1fr 1fr;gap:30px;margin-top:22px}.firmas div{border-top:1px solid #333;text-align:center;padding-top:3px}' +
      '.bar{position:fixed;top:8px;right:8px}@media print{.bar{display:none}}</style></head><body><div class="bar"><button onclick="print()" style="font-size:14px;padding:8px 14px">🖨️ Imprimir / Guardar PDF</button></div>' +
      '<div class="enc"><div><b>AMI SALUD I.P.S. S.A.S.</b>NIT 901.164.275-0<br>Anserma, Caldas</div><div style="text-align:center"><b style="font-size:13px">FORMATO CONTROL TEMPERATURA Y HUMEDAD</b>PROCESO: LABORATORIO CLÍNICO · MES: ' + nomMes + '</div><div><b>Código: FO-LAB-06</b>Versión 1 · 08-2025</div></div>' +
      '<table><tr><th rowspan="2">FECHA<br>(DÍAS HÁBILES)</th><th colspan="2">HORA</th>' +
      '<th colspan="5">ÁREA DE ALMACENAMIENTO A TEMPERATURA AMBIENTE · TEMPERATURA (°C)</th><th colspan="5">HUMEDAD RELATIVA (%)</th><th colspan="5">CONGELADOR (°C)</th><th colspan="5">RED DE FRÍO · NEVERA (°C)</th><th rowspan="2">RESPONSABLES</th></tr><tr><th>AM</th><th>PM</th>' +
      CAMPOS.map(() => '<th>RMIN</th><th>RMAX</th><th>AM</th><th>PM</th><th>ANÁLISIS</th>').join('') + '</tr>' + filas + '</table>' +
      '<div class="ley">Convenciones: RMIN / RMAX = rango permitido · Análisis: «Aceptable» si los valores del día están dentro del rango.<span style="background:#1d5fa8"></span>AM<span style="background:#e0620c"></span>PM<span style="background:#d93025;height:1px"></span>límites permitidos</div>' +
      '<div class="gr">' + CAMPOS.map(c => '<div>' + grafica(c, dias, R) + '</div>').join('') + '</div>' +
      (obs ? '<div style="margin-top:6px"><b>Observaciones y acciones correctivas:</b><ul style="margin:2px 0 0 16px;padding:0">' + obs + '</ul></div>' : '') +
      '<div class="firmas"><div>Responsable del registro</div><div>Bacterióloga</div><div>Revisó (Calidad / Gerencia)</div></div>' +
      '<p style="font-size:8px;color:#666;margin-top:6px">Generado desde AMI SALUD 360 el ' + new Date().toLocaleString('es-CO') + '.</p></body></html>';
    const w = window.open('', '_blank'); if (!w) return toast('El navegador bloqueó la ventana: permita las ventanas emergentes.');
    w.document.open(); w.document.write(html); w.document.close();
  }

  window.tlVista = vista;
  window.tlRegistrar = registrar;
  window.tlImprimir = async mes => imprimir(mes, await delMes(mes));
  window.tlEstadoHoy = async () => { const f = hoyISO(), r = await delDia(f); return { habil: habil(f), llevaPM: llevaPM(f), am: r.find(x => x.turno === 'AM') || null, pm: r.find(x => x.turno === 'PM') || null }; };

  /* Arranque: cuando ya hay usuario, revisar y luego cada 5 minutos */
  const arr = setInterval(() => { if (typeof YO === 'undefined' || !YO || !YO.rol) return; clearInterval(arr); setTimeout(chequeo, 1500); setInterval(chequeo, 5 * 60e3); }, 500);
})();
